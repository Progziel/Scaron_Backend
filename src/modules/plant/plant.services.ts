import { LogType, User } from "@prisma/client";
import {
  getEndUserInfo,
  getGroupList,
  getSign,
  HttpError,
  insertGroupInfo,
  logger,
  PlantInterface,
  sendMail,
  dotenv,
  getUserData,
  InvertersOfPlant,
  ModifyPlant,
  getBatteryDeviceData,
  createLogs,
  deletePlantThirdParty,
  getGroupDetail,
} from "../../imports";
import PlantRepo from "./plant.repo";
import AuthRepo from "./../auth/auth.repo";
import DeviceRepo from "../device/device.repo";
dotenv.config();

class PlantService {
  public static createPlant = async (payload: PlantInterface, user: User) => {
    if (user && user.allowPlantCreation === false) {
      throw HttpError.forbidden("You don't have permission to create plant");
    }

    const checkPlantExists = await PlantRepo.isPlantExists(payload.name);
    if (checkPlantExists) {
      throw HttpError.badRequest("Plant with this name already exists");
    }

    const getCustomer: any = await AuthRepo.findById(payload.customerId);
    if (!getCustomer) throw HttpError.notFound("Customer not found");

    const getMonitorUserSignature: any = await getSign(
      process.env.MONITOR_ACCOUNT_ID as string,
      process.env.MONITOR_ACCOUNT_PASSWORD as string,
    );

    const monitorId = process.env.MONITOR_ACCOUNT_ID as string;
    const monitorSign = getMonitorUserSignature;
    // logger("monitorSign", monitorSign);

    // Create New Plant to Inverter Cloud Platform
    const createPlantResponse: any = await insertGroupInfo(
      /* MemberID */ monitorId,
      /* GroupName */ payload.name,
      /* StartDate */ new Date().toISOString().split("T")[0],
      /* PlantType */ payload.plantType == "Grid"
        ? "1"
        : payload.plantType == "Grid_Meter"
          ? "2"
          : payload.plantType == "Hybrid"
            ? "4"
            : payload.plantType,
      /* Kwp */ payload.capacity.toString(),
      /* Price */ payload.tariff.toString(),
      /* Lng */ payload.longitude?.toString() || "0",
      /* Lat */ payload.latitude?.toString() || "0",
      /* CurrencyUnit */ payload.currency || "USD",
      /* Sign */ monitorSign,
    );

    logger("createPlantResponse", createPlantResponse);

    const plantList = await getGroupList(monitorId, monitorSign);
    logger("plantList", plantList.AllGroupList);

    let getPlant = await plantList.AllGroupList.find(
      (data: any) => data.GoodsTypeName == payload.name,
    );
    logger("getPlant", getPlant);
    logger("AutoID", getPlant.AutoID);
    // return plantList;

    const plant = await PlantRepo.createPlant({
      ...payload,
      AutoID: getPlant.AutoID,
    });
    await createLogs({
      userId: user.id,
      action: "Add New Plant",
      logType: LogType.PLANT,
      logData: {
        plantName: payload.name,
        customerId: user.id,
        customerEmail: user.email,
        plantId: plant.id,
      },
      description: `Plant: ${payload.name} created by ${user.email}`,
    });
    return plant;
  };

  public static getAllPlants = async (
    userId: string,
    status?: string,
    page: number = 1,
    pageSize: number = 10,
    search?: string,
    startCapacity: number = 0,
    endCapacity: number = 0,
    latitude: number = 0,
    longitude: number = 0,
  ) => {
    let getUser = await AuthRepo.findById(userId);
    if (!getUser) {
      throw HttpError.notFound("User not found");
    }

    const isAdmin = getUser.role === "ADMIN";
    let memberIds: string[] | null = null;

    if (!isAdmin) {
      // 1️ Get all child installers recursively for non-admins
      let userIdsList: any[] = await PlantRepo.getChildrenRecursively(
        userId,
        null,
      );
      userIdsList.push({
        id: getUser.id,
        email: getUser.email,
        role: getUser.role,
      });
      logger("userIdsList", userIdsList);

      // 2 Build installer email list
      memberIds = userIdsList.map((child: any) => child.email);
      logger("memberIds", memberIds);
    }

    const getMonitorUserSignature: any = await getSign(
      process.env.MONITOR_ACCOUNT_ID as string,
      process.env.MONITOR_ACCOUNT_PASSWORD as string,
    );

    // 3️ Fetch all plants from central monitor account
    const monitorId = process.env.MONITOR_ACCOUNT_ID as string;
    const monitorSign = getMonitorUserSignature;

    const monitorPlantsResponse = await getGroupList(monitorId, monitorSign);
    const plantList = monitorPlantsResponse?.AllGroupList || [];

    // 4️ Our DB Plants lists
    let plants = await PlantRepo.getAllPlants(
      userId,
      memberIds,
      startCapacity,
      endCapacity,
      latitude,
      longitude,
    );

    // console.log("DBPlants", plants);

    const getCommonPlants: any = plantList
      .map((tpPlant: any) => {
        const matchingDbPlant = plants.find(
          (dbPlant: any) => dbPlant.AutoId === tpPlant.AutoID,
        );
        return matchingDbPlant ? { ...tpPlant, ...matchingDbPlant } : null;
      })
      .filter((plant: any) => plant !== null);

    const list = getCommonPlants.map((plant: any) => {
      return {
        id: plant?.id,
        plantProfile: plant?.plantProfile || "",
        name: plant?.name || "",
        todayYield: `${Number(plant?.EToday) / 1000 || 0} kWh`,
        totalYield: `${Number(plant?.ETotal) / 1000 || 0} kWh`,
        capacity: `${Number(plant?.GoodsKWP) || 0} kWp`,
        address: plant?.address || "",
        currentPower: plant?.CurrPac || 0,
        AutoID: plant?.AutoID || "0",
        CustomerEmail: plant?.customer.email || "",
        customerName: plant?.customer.fullName || "",
        status:
          plant?.Light === 1
            ? "ONLINE"
            : plant?.Light == 2
              ? "FAULT"
              : plant?.Light == 3
                ? "STANDBY"
                : plant?.Light == 4
                  ? "OFFLINE"
                  : "UNKNOWN",
      };
    });

    console.log("commonPlants", list);

    // Sort And Filter the Plants
    let plantListWithDbInfo = list;

    if (search && search.trim() !== "") {
      plantListWithDbInfo = plantListWithDbInfo.filter(
        (plant: any) =>
          plant.name && plant.name.toLowerCase().includes(search.toLowerCase()),
      );
    }

    const validStatuses = ["OFFLINE", "STANDBY", "FAULT", "ONLINE"];

    if (status && validStatuses.includes(status)) {
      let newData = plantListWithDbInfo.filter(
        (plant: any) => plant.status === status,
      );
      // Ensure valid page number (minimum 1)
      const validPage = Math.max(page, 1);

      // Calculate skip and take for slicing the array
      const skip = (validPage - 1) * pageSize;
      const take = pageSize;

      // Get the total number of items in the array
      const total = newData.length;

      // Slice the array to get the paginated items
      const paginatedResults = newData.slice(skip, skip + take);

      // Return the response in the desired format
      return {
        plants: paginatedResults, // Paginated plant list
        currentPage: validPage,
        pageSize,
        total,
        recordsCount: list.length,
        totalPages: Math.ceil(total / pageSize),
        online: list.filter((plant: any) => plant.status === "ONLINE").length,
        offline: list.filter((plant: any) => plant.status === "OFFLINE").length,
        standby: list.filter((plant: any) => plant.status === "STANDBY").length,
        fault: list.filter((plant: any) => plant.status === "FAULT").length,
      };
    }

    // Ensure valid page number (minimum 1)
    const validPage = Math.max(page, 1);

    // Calculate skip and take for slicing the array
    const skip = (validPage - 1) * pageSize;
    const take = pageSize;

    // Get the total number of items in the array
    const total = plantListWithDbInfo.length;

    // Slice the array to get the paginated items
    const paginatedResults = plantListWithDbInfo.slice(skip, skip + take);

    // Return the response in the desired format
    return {
      plants: paginatedResults, // Paginated plant list
      currentPage: validPage,
      pageSize,
      total,
      recordsCount: list.length,
      totalPages: Math.ceil(total / pageSize),
      online: list.filter((plant: any) => plant.status === "ONLINE").length,
      offline: list.filter((plant: any) => plant.status === "OFFLINE").length,
      standby: list.filter((plant: any) => plant.status === "STANDBY").length,
      fault: list.filter((plant: any) => plant.status === "FAULT").length,
    };
    // return plantListWithDbInfo;
  };

  // Get Plant By Id
  public static getPlantByIdService = async (id: string) => {
    const plant: any = await PlantRepo.getPlantByIdRepo(id);
    if (!plant) throw HttpError.notFound("Plant not found");
    
    const filteredData = {
      ...plant,
      address: plant.address || "",
      latitude: plant.location.latitude || "",
      longitude: plant.location.longitude || "",
      plantImage:
        plant.plantImage.map((image: any) => image.file_url).filter(Boolean) ||
        [],
      customer: getUserData(plant.customer),
      installer: getUserData(plant.installer),
    };

    delete filteredData.location;
    delete filteredData.customerId;
    delete filteredData.installerId;
    delete filteredData.locationId;

    return filteredData;
  };

  private static getInvertersOfPlant = async (
    email: string,
    plantId: string,
  ) => {
    // Get plant's inverters list from our database
    const inverters = await DeviceRepo.getDeviceListByPlantAutoIdRepo(plantId);

    if (!inverters || inverters.length === 0) return [];

    const monitorId = process.env.MONITOR_ACCOUNT_ID as string;

    const InverterList: any = await InvertersOfPlant(monitorId, plantId);
    if (
      !InverterList ||
      !InverterList.AllInverterList ||
      InverterList.AllInverterList.length === 0
    ) {
      return [];
    }

    console.log("InverterList", InverterList);

    // Create a Map of SNs from our database for efficient matching and to get customer/plant info
    const inverterMap = new Map(inverters.map((inv: any) => [inv.sn, inv]));

    // Filter and map only matching records where GoodsID matches sn
    let filtered = InverterList.AllInverterList.filter((device: any) => {
      const goodsID = device?.GoodsID || "";
      return inverterMap.has(goodsID);
    }).map((device: any) => {
      // Get the database record for this inverter to access customer and plant info
      const dbInverter = inverterMap.get(device?.GoodsID || "");

      console.log("dbInverter===================CAPACITY", dbInverter);
      // Calculate capacity properly - if third-party capacity is 0, try to get from model or set reasonable default
      // const capacity = dbInverter?.plant?.capacity || 0;
      const capacity = "0";

      return {
        currentPower: String(device?.CurrPac || 0),
        AutoID: device?.AutoID || "0",
        status:
          device?.Light === 1
            ? "ONLINE"
            : device?.Light == 2
              ? "FAULT"
              : device?.Light == 3
                ? "STANDBY"
                : device?.Light == 4
                  ? "OFFLINE"
                  : "UNKNOWN",
        GoodsID: device?.GoodsID || "",
        ModelName: device?.ModelName || "",
        GoodsName: device?.GoodsName || "",
        todayYield: `${(device?.EToday || 0) / 1000} kWh`,
        totalYield: `${(device?.ETotal || 0) / 1000} kWh`,
        generationTime: device?.Htotal || "",
        DataTime: device?.DataTime || "",
        capacity: capacity,
        deviceType: "INVERTER", // Always return INVERTER type for inverters, not GRID
        customerEmail: email,
        customerName: dbInverter?.customer?.fullName || "",
        address: dbInverter?.plant?.address || "",
      };
    });
    // logger("filtered", filtered);
    return filtered;
  };

  public static getBatteriesOfPlant = async (
    email: string,
    plantId: string[],
  ) => {
    const BatteryList: any = await PlantRepo.BatteriesOfPlant(email, plantId);

    const deviceList = await Promise.all(
      BatteryList.map(async (item: any) => {
        const sn = item.sn;
        const date = new Date().toISOString().split("T")[0];
        const deviceData = await getBatteryDeviceData(sn, date, 1, 10, -1);
        return { ...deviceData, sn, ...item };
      }),
    );

    const filtered = deviceList
      // .filter((device: any) => device && device.result && device.result.records && device.result.records.length > 0)
      .map((device: any) => {
        const records = device?.result?.records;
        const record = records && records.length > 0 ? records[0] : undefined;

        console.log("record", record);

        // Determine status based on battery type (Low Voltage or High Voltage)
        let status = "OFFLINE"; // Default to OFFLINE if no records found for today
        let Light = 4; // Default to 4 (OFFLINE)

        if (record) {
          status = "ONLINE";
          // Check if it's a Low Voltage Battery (has M_STATUS_1 field)
          if (record.M_STATUS_1 != undefined) {
            status = "OFFLINE";
            const mStatus = parseInt(record.M_STATUS_1) || 0;
            // Check for faults first (FAULT_1 through FAULT_6)
            const hasFault =
              (parseInt(record.FAULT_1) || 0) !== 0 ||
              (parseInt(record.FAULT_2) || 0) !== 0 ||
              (parseInt(record.FAULT_3) || 0) !== 0 ||
              (parseInt(record.FAULT_4) || 0) !== 0 ||
              (parseInt(record.FAULT_5) || 0) !== 0 ||
              (parseInt(record.FAULT_6) || 0) !== 0;

            if (hasFault || mStatus === 2) {
              status = "FAULT";
              Light = 2;
            } else if (mStatus === 1) {
              status = "ONLINE";
              Light = 1;
            } else if (mStatus === 3) {
              status = "STANDBY";
              Light = 3;
            } else if (mStatus === 4) {
              status = "OFFLINE";
              Light = 4;
            } else {
              // If we have a record for today but M_STATUS_1 is weird,
              // check if the record is very recent (within 15 mins)
              // Handle potential record.time format issues
              const recordDate = record.time ? new Date(record.time) : null;
              const recordTime =
                recordDate && !isNaN(recordDate.getTime())
                  ? recordDate.getTime()
                  : 0;
              const currentTime = new Date().getTime();
              if (recordTime > 0 && currentTime - recordTime < 15 * 60 * 1000) {
                status = "ONLINE";
                Light = 1;
              } else {
                status = "OFFLINE";
                Light = 4;
              }
            }
          }
          // Check if it's a High Voltage Battery (has faultStatus field)
          else if (record.faultStatus !== undefined) {
            console.log("else block");
            const faultStatus = parseInt(record.faultStatus) || -1;
            // For High Voltage: 0 = normal
            if (faultStatus === 0) {
              // Check recency
              const recordDate = record.time ? new Date(record.time) : null;
              const recordTime =
                recordDate && !isNaN(recordDate.getTime())
                  ? recordDate.getTime()
                  : 0;
              const currentTime = new Date().getTime();
              if (recordTime > 0 && currentTime - recordTime < 15 * 60 * 1000) {
                status = "ONLINE";
                Light = 1;
              } else {
                status = "OFFLINE";
                Light = 4;
              }
            } else {
              status = "FAULT";
              Light = 2;
            }
          }
        }

        // Extract power - Low Voltage uses POWER_1, High Voltage uses power
        const currentPower =
          parseFloat(record?.POWER_1 || record?.power || "0") || 0;

        // Extract capacity - Low Voltage uses CAP_1, High Voltage might not have direct capacity
        // const capacity = parseFloat(record?.CAP_1 || record?.cap_1 || "0") || 0;
        const capacity =
          record?.cap_1 && record?.m_V_TOTAL_1
            ? (parseFloat(record.cap_1) * parseFloat(record.m_V_TOTAL_1)) / 1000
            : 0;

        // Extract today yield - Low Voltage uses CH_TODAY (charge) and DH_TODAY (discharge), High Voltage uses batteryChg and batteryDischarge (Already in kWh)
        // const todayYield =
        //   parseFloat(record?.CH_TODAY || record?.batteryChg || "0") || 0;
        const todayYield =
          parseFloat(record?.ch_TODAY ?? record?.dh_TODAY ?? "0") ||
          parseFloat(record?.batteryChg || "0") ||
          0;

        // Extract total yield - cumulative values
        // const totalYield =
        //   parseFloat(record?.M_A_TOTAL_1 || record?.batteryChg || "0") || 0;
        const totalYield =
          record?.batteryChg !== undefined
            ? parseFloat(record.batteryChg).toFixed(2)
            : (parseFloat(record?.ch_TODAY || "0") +
              parseFloat(record?.dh_TODAY || "0")).toFixed(2);

        // Extract SOC - Low Voltage uses SOC_1, High Voltage uses soc
        const soc =
          parseFloat(record?.SOC_1 || record?.soc_1 || record?.soc || "0") || 0;

        // --- Advanced Metrics ---
        // State of Health & Cycles
        const soh =
          parseFloat(record?.SOH_1 || record?.soh_1 || record?.soh || "0") || 0;
        const cycles = parseInt(record?.CYCLE_1 || "0") || 0;

        // Firmware and Alarms
        const highestAlarmLevel =
          parseInt(record?.highestAlarmLevel || "0") || 0;
        const version = record?.version || "";
        const mStatus =
          record?.M_STATUS_1 !== undefined
            ? parseInt(record?.M_STATUS_1)
            : null;
        const faultStatus =
          record?.faultStatus !== undefined
            ? parseInt(record?.faultStatus)
            : null;

        // Extract Cell Voltages (V_1 to V_16)
        const cellVoltages: number[] = [];
        for (let i = 1; i <= 16; i++) {
          const v = record?.[`V_${i}`];
          if (v !== undefined) cellVoltages.push(parseFloat(v));
        }

        // Extract Temperatures (TEMP_1 to TEMP_6)
        const temperatures: number[] = [];
        for (let i = 1; i <= 6; i++) {
          const t = record?.[`TEMP_${i}`];
          if (t !== undefined) temperatures.push(parseFloat(t));
        }

        return {
          currentPower,
          AutoID: device?.sn || "",
          status,
          Light,
          GoodsID: device?.sn || "0",
          ModelName: device?.ModelName || "",
          GoodsName: device?.GoodsName || "",
          todayYield: `${todayYield} kWh`,
          totalYield: `${totalYield} kWh`,
          generationTime: record?.time || "",
          DataTime: record?.time || "",
          capacity: `${capacity} kWh`,
          deviceType: "BATTERY",
          customerEmail: email,
          customerName: device?.customer?.fullName || "",
          address: device?.plant?.address || "",
          soc,
          // Advanced metrics appended here
          soh,
          cycles,
          highestAlarmLevel,
          version,
          mStatus,
          faultStatus,
          cellVoltages,
          temperatures,
        };
      });

    return filtered;
  };

  // Get Device List of Plant
  public static getDeviceListOfPlantService = async (
    plantId: string,
    type: string,
    email: string,
  ) => {
    return type === "INVERTER"
      ? await this.getInvertersOfPlant(email, plantId)
      : await this.getBatteriesOfPlant(email, [plantId]);
    // : [];
  };

  // Modify Plant
  public static updatePlantService = async (data: any, user?: User) => {
    //Get plant and Customer of that plant
    const getPlantByAutoId: any = await PlantRepo.getPlantByAutoIdRepo(
      data.AutoID,
    );

    // logger("getPlantByAutoId", getPlantByAutoId);
    if (!getPlantByAutoId) throw HttpError.notFound("Plant not found");

    const monitorId = process.env.MONITOR_ACCOUNT_ID as string;
    // Modify on third party api
    const result = await ModifyPlant(
      /*GroupName:*/ data.name,
      /*MemberID:*/ monitorId,
      /*PlantType:*/ data.plantType == "Grid"
        ? "1"
        : data.plantType == "Grid_Meter"
          ? "2"
          : data.plantType == "Hybrid"
            ? "4"
            : data.plantType,
      /*Price:*/ data.tariff,
      /*CurrencyUnit:*/ data.currency,
      /*Kwp:*/ data.capacity,
      /*GroupAutoID:*/ data.AutoID,
      /*Lng:*/ data.longitude,
      /*Lat:*/ data.latitude,
    );
    if (result.status) {
      // Modify on DB
      const plant = await PlantRepo.updatePlantRepo(data);

      // Log plant update
      if (user) {
        await createLogs({
          userId: user.id,
          action: "Update Plant",
          logType: LogType.PLANT,
          description: `Plant ${plant.name} (ID: ${plant.id}) was updated`,
          logData: {
            plantId: plant.id,
            plantName: plant.name,
            AutoID: data.AutoID,
            updatedBy: user.email,
          },
        });
      }

      return plant;
    }
    return { message: "Failed to update plant" };
  };

  // Get Data For Flow Diagram
  public static getPlantFlowDiagramService = async (plantId: string) => {
    // Get device list of plant
    const deviceList = await PlantRepo.getDevicesForFlowDiagram(plantId);
    return deviceList;
  };
  // Delete Plant
  public static deletePlantService = async (
    AutoID: string,
    CustomerEmail: string,
    user?: User,
  ) => {
    // Get plant info before deletion for logging
    const plantInfo: any = await PlantRepo.getPlantByAutoIdRepo(AutoID);

    let del = await deletePlantThirdParty(CustomerEmail, AutoID);
    if (del.status) {
      const plant = await PlantRepo.deletePlantRepo(AutoID, CustomerEmail);

      // Log plant deletion
      if (user && plantInfo) {
        await createLogs({
          userId: user.id,
          action: "Delete Plant",
          logType: LogType.PLANT,
          description: `Plant ${plantInfo.name} (ID: ${plantInfo.id}) was deleted`,
          logData: {
            plantId: plantInfo.id,
            plantName: plantInfo.name,
            AutoID,
            CustomerEmail,
            deletedBy: user.email,
          },
        });
      }

      return plant;
    }
    return { message: "Failed to delete plant" };
  };

  // Get Analytics Count - NEW OPTIMIZED VERSION
  public static getAnalyticsCountService = async (userId: string) => {
    // Use the new optimized analytics summary
    return await this.getPlantAnalyticsSummaryService(userId);
  };

  // NEW: Get Plant Analytics Summary (Optimized - Fast)
  // Calculates total currentPower, todayYield, capacity, totalYield from plants
  public static getPlantAnalyticsSummaryService = async (userId: string) => {
    let getUser = await AuthRepo.findById(userId);
    if (!getUser) {
      throw HttpError.notFound("User not found");
    }

    const isAdmin = getUser.role === "ADMIN";
    let memberIds: string[] | null = null;
    let userIds: string[] | null = null;

    if (!isAdmin) {
      // Get all child users recursively
      let userIdsList: any[] = await PlantRepo.getChildrenRecursively(
        userId,
        null,
      );
      userIdsList.push({
        id: getUser.id,
        email: getUser.email,
        role: getUser.role,
      });

      // Build user search lists
      memberIds = userIdsList.map((child: any) => child.email);
      userIds = userIdsList.map((user: any) => user.id);
    }

    const Sign = await getSign(
      process.env.MONITOR_ACCOUNT_ID as string,
      process.env.MONITOR_ACCOUNT_PASSWORD as string,
    );

    // Fetch all plants from central monitor account
    const monitorId = process.env.MONITOR_ACCOUNT_ID as string;
    const monitorSign = String(Sign);

    const monitorPlantsResponse = await getGroupList(monitorId, monitorSign);
    const plantList = monitorPlantsResponse?.AllGroupList || [];

    // Get plants from database
    const dbPlants = await PlantRepo.getPlantsAnalyticsSummaryRepo(
      userIds || [],
    ); // If userIds is null, get all?
    // Wait, let's check what getPlantsAnalyticsSummaryRepo does.

    // Filter database plants to only include those that exist in third-party system
    // This ensures we don't count deleted/orphaned plants
    const validDbPlants = dbPlants.filter((dbPlant: any) => {
      return plantList.some((tpPlant: any) => {
        // Match by AutoId
        return tpPlant.AutoID === dbPlant.AutoId;
      });
    });

    // Calculate cumulative values from third-party data
    const analytics = plantList.reduce(
      (acc: any, plant: any) => {
        // Only count analytics for plants that are in our DB for this user/admin
        const isInDb = validDbPlants.some(
          (dbp: any) => dbp.AutoId === plant.AutoID,
        );
        if (isInDb) {
          acc.currentPower += plant?.CurrPac || 0; // Current power of the power station (kW)
          acc.todayGeneration += plant?.EToday || 0; // Today's power generation of the power station (kWh)
          acc.totalGeneration += plant?.ETotal || 0; // Total power generation of the power station (kWh)
        }
        return acc;
      },
      {
        currentPower: 0,
        todayGeneration: 0,
        totalGeneration: 0,
        totalKwp: 0,
      },
    );

    // Calculate total capacity from database (only from valid plants that exist in third-party)
    analytics.totalKwp = validDbPlants.reduce((sum, plant, index) => {
      const capacity = plant.capacity || 0;

      console.log(
        `[KWP CALC] index=${index}, plantId=${plant.id ?? "N/A"}, capacity=${capacity}, previousSum=${sum}`,
      );

      return sum + capacity;
    }, 0);

    return {
      currentPower: `${(analytics.currentPower || 0) / 1000} kW`,
      todayGeneration: `${(analytics.todayGeneration || 0) / 1000} kWh`,
      totalGeneration: `${(analytics.totalGeneration || 0) / 1000} kWh`,
      totalKwp: `${analytics.totalKwp || 0} kWp`,
    };
  };

  // OLD IMPLEMENTATION - COMMENTED OUT FOR REFERENCE
  // public static getAnalyticsCountService = async (userId: string) => {
  //   // Get under Users List
  //   const usersList = await AuthRepo.getChildrenRecursively(userId, "CUSTOMER");
  //   const emails = usersList.map((user: any) => user.email);
  //   // Get Analytics From third Party user table
  //   let thirdPartyData = await PlantRepo.getAnalyticsFromThirdParty(emails);
  //
  //   // Calculate cumulative values
  //   const analytics = thirdPartyData.reduce(
  //     (acc, record) => {
  //       acc.currentPower += record.currentPower || 0;
  //       acc.totalGeneration += record.totalGeneration || 0;
  //       acc.todayGeneration += record.todayGeneration || 0;
  //       acc.totalKwp += record.Kwp || 0;
  //       return acc;
  //     },
  //     {
  //       currentPower: 0,
  //       totalGeneration: 0,
  //       todayGeneration: 0,
  //       totalKwp: 0,
  //     }
  //   );
  //
  //   return analytics;
  // };

  // get plant count by id
  public static plantCountByIdService = async (plantId: string) => {
    const plant: any = await PlantRepo.getPlantById(plantId);
    if (!plant) throw HttpError.notFound("Plant not found");

    const plantCount = await getGroupDetail(plant.customer.email, plant.AutoId);

    // Fetch weather data if location is available
    let weatherData = null;
    if (plant.location && plant.location.latitude && plant.location.longitude) {
      const { getCurrentWeather } = await import("../../helpers/weather");
      weatherData = await getCurrentWeather(
        plant.location.latitude,
        plant.location.longitude,
      );
    }

    let filteredData = {
      powerGeneration: `${(plantCount.ETotal || 0) / 1000} kWh`,
      revenue: plantCount.IncomeTotal || 0,
      todayGeneration: `${(plantCount.EToday || 0) / 1000} kWh`,
      kwp: `${(plantCount.GoodsKWP || 0) / 1000} kWp`,
      unit: plantCount.unit || "",
      installationDate: plantCount.CreateDate || "",
      weather: weatherData || {},
    };
    return filteredData;
  };
}

export default PlantService;
