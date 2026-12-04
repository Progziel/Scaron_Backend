import { DeviceType, LogType, User } from "@prisma/client";
import {
  getSign,
  HttpError,
  logger,
  dotenv,
  insertInverterInfo,
  getEndUserInfo,
  getGroupList,
  getDeviceBySN,
  deviceDetailFilter,
  getDataForGraph,
  createLogs,
  getHybridLine,
  getBatteryDeviceData,
  deleteDatalogger,
  insertDatalogger,
  deleteInverterInfo,
  InvertersOfPlant,
  getInverterDetailInfoBySN,
  getHybridInfoBySN,
  getHybridDetailInfoBySN,
  sum,
} from "../../imports";
import DeviceRepo from "./device.repo";
import PlantRepo from "../plant/plant.repo";
import PlantServices from "../plant/plant.services";
import AuthRepo from "../auth/auth.repo";
dotenv.config();

class DeviceService {
  // Check if device exists
  public static checkDeviceService = async (sn: any) => {
    const device = await DeviceRepo.checkDeviceRepo(sn);
    return device;
  };

  // Add device
  public static addDeviceService = async (
    deviceType: DeviceType,
    sn: string,
    plantId: string,
    user: User,
    dsn?: string,
  ) => {
    if (user && user.allowDeviceCreation === false) {
      throw HttpError.forbidden("You don't have permission to create device");
    }
    //check plant exists
    const plant = await DeviceRepo.getPlantByIdRepo(plantId);
    if (!plant) throw new HttpError("Plant does not exist", "not-found", 404);

    // Normalize SN/DSN for inverters (SEnergy stores GoodsID without hyphens)
    const normalizedSn =
      deviceType === "INVERTER" ? sn.replace(/-/g, "").trim() : sn.trim();
    const normalizedDsn = dsn
      ? deviceType === "INVERTER"
        ? dsn.replace(/-/g, "").trim()
        : dsn.trim()
      : undefined;

    // check device exists
    const device = await DeviceRepo.checkDeviceRepo(normalizedSn);
    if (device) throw new HttpError("Device already exists", "conflict", 409);

    if (deviceType === "BATTERY") {
      const date = new Date().toISOString().split("T")[0];
      const batteryResponse = await getBatteryDeviceData(normalizedSn, date);

      if (!batteryResponse || batteryResponse.code === -4001) {
        throw new HttpError(
          "Battery Serial Number not found on UZ Portal. Please ensure your WiFi stick is correctly configured and registered in the UZ Energy App/Portal first.",
          "not-found",
          404,
        );
      }
    } else {
      const memberID = process.env.MONITOR_ACCOUNT_ID as string;
      const groupAutoId = plant.AutoId || "";

      // Step 1: If a datalogger SN (dsn) is provided, bind it to the plant first
      if (normalizedDsn) {
        try {
          const dataloggerBind = await insertDatalogger(
            memberID,
            groupAutoId,
            normalizedDsn,
          );
          logger("insertDatalogger response", dataloggerBind);
        } catch (dlError: any) {
          logger("insertDatalogger warning", dlError?.message || dlError);
        }
      }

      // Step 2: Try to add/bind the inverter to the plant directly
      let bind = await insertInverterInfo(memberID, groupAutoId, normalizedSn);
      logger("insertInverterInfo (first attempt) response", bind);

      // Step 3: If binding failed, check if the inverter is already on this plant,
      //         or delete it from the account and retry binding.
      if (bind?.status === false) {
        let alreadyOnPlant = false;
        try {
          const plantInverters = await InvertersOfPlant(memberID, groupAutoId);
          alreadyOnPlant = Boolean(
            plantInverters?.AllInverterList?.some(
              (inv: any) => inv?.GoodsID === normalizedSn,
            ),
          );
        } catch (listError: any) {
          logger("InvertersOfPlant check warning", listError?.message || listError);
        }

        if (alreadyOnPlant) {
          logger(
            `Inverter ${normalizedSn} is already bound to plant ${groupAutoId} on SEnergy; proceeding to save in DB.`,
          );
        } else {
          logger(
            "Binding failed — attempting deleteInverterInfo before retry...",
          );

          const deleteResult = await deleteInverterInfo(memberID, normalizedSn);
          logger("deleteInverterInfo result", deleteResult);

          // Retry binding after deletion
          bind = await insertInverterInfo(memberID, groupAutoId, normalizedSn);
          logger("insertInverterInfo (retry after delete) response", bind);

          // If retry also fails, throw error with SEnergy's response
          if (bind?.status === false) {
            createLogs({
              userId: user.id,
              action: "Binding Device to external system",
              logType: LogType.DEVICE,
              logData: {
                deviceType: deviceType,
                sn: normalizedSn,
                plantId: plantId,
                customerId: plant.customerId,
              },
              description: `Device SN: ${normalizedSn} failed to bind to Plant: ${plant.name} by ${user.email}`,
            });
            const senergyReason =
              bind?.message ||
              bind?.msg ||
              bind?.error ||
              (typeof bind === "string" ? bind : JSON.stringify(bind));
            throw new HttpError(
              senergyReason
                ? `Inverter binding failed on SEnergy: ${senergyReason}`
                : "Inverter does not exist on main account",
              "external-api-error",
              500,
            );
          }
        }
      }
    }

    const newDevice = await DeviceRepo.addDeviceRepo(
      deviceType,
      normalizedSn,
      plantId,
      plant.customerId,
      normalizedDsn,
    );

    await createLogs({
      userId: user.id,
      action: "Add New Device",
      logType: LogType.DEVICE,
      logData: {
        deviceType: deviceType,
        sn: sn,
        plantId: plantId,
        customerId: plant.customerId,
      },
      description: `Device SN: ${sn} added to Plant: ${plant.name} by ${user.email}`,
    });

    // The endpoint acts intelligently to register both components depending on deviceType directly up above!
    return {
      ...newDevice,
      customerEmail: plant.customer.email,
    };
  };

  // Helper function to fetch BATTERY devices
  private static fetchBatteryDevices = async (userIdsList: any[]) => {
    let deviceList = await DeviceRepo.getDeviceListByUserIdRepo(
      userIdsList.map((child: any) => child.id),
    );

    let deviceData = await PlantServices.getBatteriesOfPlant(
      "",
      deviceList.map((device: any) => device.plant.AutoId),
    );

    return deviceData;
  };

  // Helper function to fetch INVERTER devices
  private static fetchInverterDevices = async (userIdsList: any[]) => {
    // Get all INVERTER devices from our database
    let dbDeviceList = await DeviceRepo.getDeviceListByUserIdAndTypeRepo(
      userIdsList.map((child: any) => child.id),
      "INVERTER",
    );

    // Group devices by plant AutoId and customer email to minimize API calls
    const plantDeviceMap = new Map<string, { devices: any[]; email: string }>();
    dbDeviceList.forEach((device: any) => {
      const key = `${device.plant.AutoId}_${device.customer.email}`;
      if (!plantDeviceMap.has(key)) {
        plantDeviceMap.set(key, {
          devices: [],
          email: device.customer.email,
        });
      }
      plantDeviceMap.get(key)!.devices.push(device);
    });

    // Fetch inverter data from third-party API for each unique plant
    let thirdPartyDataList = await Promise.all(
      Array.from(plantDeviceMap.entries()).map(
        async ([key, { devices, email }]) => {
          const plantAutoId = devices[0].plant.AutoId;
          const inverterData = await PlantServices.getDeviceListOfPlantService(
            plantAutoId,
            "INVERTER",
            email,
          );
          return inverterData || [];
        },
      ),
    );

    // Create a map of third-party data by GoodsID (SN) for quick lookup
    const thirdPartyDataMap = new Map<string, any>();
    thirdPartyDataList.flat().forEach((inv: any) => {
      if (inv.GoodsID) {
        thirdPartyDataMap.set(inv.GoodsID, inv);
      }
    });

    // Merge DB devices with third-party data
    // Include ALL devices from DB, enriching with third-party data where available
    return dbDeviceList.map((dbDevice: any) => {
      const thirdPartyData = thirdPartyDataMap.get(dbDevice.sn);
      if (thirdPartyData) {
        // Use third-party data if available
        return thirdPartyData;
      } else {
        // Fallback to DB device with default values if third-party data not available
        return {
          currentPower: 0,
          AutoID: dbDevice.plant?.AutoId || "",
          status: "OFFLINE",
          GoodsID: dbDevice.sn,
          ModelName: "",
          GoodsName: dbDevice.sn,
          todayYield: "0 kWh",
          totalYield: "0 kWh",
          generationTime: "",
          DataTime: "",
          capacity: "0 kWh",
          deviceType: "INVERTER",
          customerEmail: dbDevice.customer?.email || "",
          customerName: dbDevice.customer?.fullName || "",
          address: dbDevice.plant?.address || "",
        };
      }
    });
  };

  // Get All devices for home page
  public static getAllDeviceListService = async (
    userId: string,
    deviceType: DeviceType | "All",
    status: string,
    page: number,
    pageSize: number,
    search: string,
  ) => {
    let getUser = await AuthRepo.findById(userId);
    if (!getUser) {
      throw HttpError.notFound("User not found");
    }
    //======================================= Get user list from recursive function =======================================
    // 1️ Get all child recursively
    let userIdsList: any = await PlantRepo.getChildrenRecursively(userId, "");
    userIdsList.push({
      id: getUser.id,
      email: getUser.email,
      role: getUser.role,
    });
    let flatDevicesList: any[] = [];
    let ForCount: any[] = [];

    // Handle different device types
    if (deviceType === "BATTERY") {
      // Fetch only BATTERY devices
      flatDevicesList = await this.fetchBatteryDevices(userIdsList);
      ForCount = flatDevicesList;
    } else if (deviceType === "INVERTER") {
      // Fetch only INVERTER devices
      flatDevicesList = await this.fetchInverterDevices(userIdsList);
      ForCount = flatDevicesList;
    } else if (deviceType === "All") {
      // Fetch both BATTERY and INVERTER devices
      const [batteryDevices, inverterDevices] = await Promise.all([
        this.fetchBatteryDevices(userIdsList),
        this.fetchInverterDevices(userIdsList),
      ]);
      // Combine both device types
      flatDevicesList = [...batteryDevices, ...inverterDevices];
      ForCount = flatDevicesList;
    } else {
      // Handle other device types (fallback to old method)
      //======================================= Get There customers list =======================================
      // 2 Build email list
      const memberIds = userIdsList.map((child: any) => child.email);

      // 3️ Fetch all monitoring users once
      const monitorUsers = await getEndUserInfo();
      // 4 Filter only users present in both lists
      const validMonitorUsers = monitorUsers.filter((u: any) =>
        memberIds.includes(u.MemberID),
      );
      //======================================= Get there plants list with their devices =======================================
      // 5 Get Our DB Plants lists
      let plantsWithDevices = await PlantRepo.getAllPlants(
        "",
        validMonitorUsers.map((u: any) => u.MemberID),
      );

      // ====================================== Get there device list for each plant From Third party =======================================
      let devicesList = await Promise.all(
        plantsWithDevices.map((plant: any) =>
          PlantServices.getDeviceListOfPlantService(
            plant.AutoId,
            deviceType,
            plant.customer.email,
          ),
        ),
      );

      flatDevicesList = devicesList.flat();
      ForCount = devicesList.flat();
    }

    // Apply search filter if provided
    if (search) {
      flatDevicesList = flatDevicesList.filter((device: any) =>
        device.GoodsID?.toLowerCase().includes(search.toLowerCase()),
      );
    }

    // Apply status filter if provided
    const validStatuses = ["OFFLINE", "STANDBY", "FAULT", "ONLINE"];
    if (status && validStatuses.includes(status)) {
      flatDevicesList = flatDevicesList.filter(
        (device: any) => device.status === status,
      );
    }

    // Calculate pagination
    const validPage = Math.max(page, 1);
    const skip = (validPage - 1) * pageSize;
    const total = flatDevicesList.length;
    const paginatedResults = flatDevicesList.slice(skip, skip + pageSize);

    // Return the response in the desired format
    return {
      devices: paginatedResults,
      currentPage: validPage,
      pageSize,
      total,
      recordsCount: ForCount.length,
      totalPages: Math.ceil(total / pageSize),
      online: ForCount.filter((device: any) => device.status === "ONLINE")
        .length,
      offline: ForCount.filter((device: any) => device.status === "OFFLINE")
        .length,
      fault: ForCount.filter((device: any) => device.status === "FAULT").length,
      standby: ForCount.filter((device: any) => device.status === "STANDBY")
        .length,
    };
  };

  // Get Device By Id
  public static getDeviceBySnService = async (user: any, sn: string) => {
    const device: any = await DeviceRepo.getDeviceByIdRepo(sn);
    if (!device) throw new HttpError("Device not found", "not found", 404);

    // Get Device From third party based on type
    let deviceDetails: any;
    if (device.deviceType === "BATTERY") {
      const batteryData = await PlantServices.getBatteriesOfPlant(
        process.env.MONITOR_ACCOUNT_ID as string,
        [device.plant.AutoId],
      );
      deviceDetails =
        batteryData.find((b: any) => b.AutoID === device.sn) || {}; // GoodsID === device.sn
    } else {
      // Inverter Logic Here
      const [deviceData, detail, hybridInfo, hybridDetailInfo] =
        await Promise.all([
          getDeviceBySN(device.sn, process.env.MONITOR_ACCOUNT_ID as string),
          getInverterDetailInfoBySN(
            device.sn,
            process.env.MONITOR_ACCOUNT_ID as string,
          ),
          getHybridInfoBySN(
            device.sn,
            process.env.MONITOR_ACCOUNT_ID as string,
          ),
          getHybridDetailInfoBySN(
            device.sn,
            process.env.MONITOR_ACCOUNT_ID as string,
          ),
        ]);

      deviceDetails = {
        ...{
          ...deviceData,
          totalYield: `${((deviceData.ETotal || 0) / 1000).toFixed(2)} kWh`,
          todayYield: `${((deviceData.EToday || 0) / 1000).toFixed(2)} kWh`,
        },
        detail,
        hybridInfo,
        hybridDetailInfo,
      };
    }

    console.log("deviceDetails 0001: ", { ...deviceDetails, ...device });
    console.log(
      "deviceDetails 2221: ",
      deviceDetailFilter({ ...deviceDetails, ...device }),
    );

    return deviceDetailFilter({ ...device, ...deviceDetails });
  };

  // Get Flow Diagram By Sn
  public static getFlowDiagramService = async (user: any, sn: string) => {
    const device: any = await DeviceRepo.getDeviceByIdRepo(sn);
    if (!device) throw new HttpError("Device not found", "not found", 404);

    if (device.deviceType === "BATTERY") {
      const { normalizeBatteryRecord } = await import(
        "../../helpers/thirdParty"
      );

      // sort = -1 (descending) so records[0] is the newest reading, instead of
      // relying on paging order to land on the latest record.
      let batteryData = await getBatteryDeviceData(
        device.sn,
        new Date().toISOString().split("T")[0],
        1,
        1,
        -1,
      );
      logger("batteryData", batteryData);

      // Extract the most recent record and canonicalise its key casing so the
      // reads below are immune to UZ flipping UPPER/lower case.
      const records = batteryData?.result?.records;
      const record =
        records && records.length > 0
          ? normalizeBatteryRecord(records[0])
          : undefined;

      // Map battery data based on whether it's Low Voltage or High Voltage battery
      const batteryPower =
        record?.power !== undefined
          ? parseFloat(record.power) || 0 // High Voltage Battery
          : parseFloat(record?.POWER_1 || record?.power_1 || 0); // Low Voltage Battery

      const dischargeEnergy =
        record?.batteryDischg !== undefined
          ? parseFloat(record.batteryDischg) || 0
          : parseFloat(record?.DH_TODAY || record?.dh_TODAY || 0);

      const chargeEnergy =
        record?.batteryChg !== undefined
          ? parseFloat(record.batteryChg) || 0
          : parseFloat(record?.CH_TODAY || record?.ch_TODAY || 0);

      const soc =
        record?.soc !== undefined
          ? parseFloat(record.soc) || 0
          : parseFloat(record?.SOC_1 || record?.soc_1 || 0);

      return {
        nodes: {
          Battery: Math.abs(batteryPower),
          // We can optionally attach a central node so the battery has something to connect to visually on the frontend
          Inverter: Math.abs(batteryPower),
        },
        meta: {
          batteryDirection: batteryPower > 0 ? "charge" : "discharge", // Adjust based on your positive/negative convention
          SOC: soc,
          ChargeEnergy: chargeEnergy,
          DischargeEnergy: dischargeEnergy,
        },
        deviceType: device?.deviceType,
      };
    }
    // Get Device From third party
    const deviceDetails = await getDataForGraph(
      device.sn,
      process.env.MONITOR_ACCOUNT_ID as string,
    );

    // logger("deviceDetailsFromTP", deviceDetails);

    // Check if Generator Port is enabled (Register 0x2122 / 8482)
    // Read register 2122 to check if generator is enabled
    let isGeneratorEnabled = false;
    try {
      const { readInverterModbusRegisters } =
        await import("../../helpers/thirdParty");
      const generatorPortData = await readInverterModbusRegisters(
        device.sn,
        device.customer.email,
        ["2122"], // 0x2122 = GEN Port register
      );

      // Check if Generator Port register value is 1 (Generator mode)
      // const genPortValue = generatorPortData?.data?.["Generator Setting"]?.["GEN Port"]?.value;
      const genPortValue = 1;
      isGeneratorEnabled = genPortValue === 1;

      logger(
        `🔌 Generator Port Check for ${device.sn}: ${
          isGeneratorEnabled
            ? "ENABLED (value=1)"
            : "DISABLED (value=" + genPortValue + ")"
        }`,
      );
    } catch (error) {
      logger("⚠️ Could not read Generator Port register, assuming disabled");
      isGeneratorEnabled = false;
    }

    const batteryPower =
      parseFloat(deviceDetails?.fromPbat || 0) -
      parseFloat(deviceDetails?.toPbat || 0);

    // Build energy flow object
    // const energyFlow: any = {
    //   // Solar (sum of all MPPT inputs)
    //   PV: sum(deviceDetails?.ACDCInfo?.Pdc),

    //   // Grid (sum of both phases)
    //   Grid: sum(deviceDetails?.gridCurrpac),

    //   // Battery (discharge - charge)
    //   Battery:
    //     parseFloat(deviceDetails?.fromPbat || 0) -
    //     parseFloat(deviceDetails?.toPbat || 0) +
    //     " - SOC: " +
    //     parseFloat(deviceDetails?.SOC || 0) +
    //     "%",

    //   // Load (total consumption across phases)
    //   LoadConsumed: sum(deviceDetails?.loadCurrpac),

    //   // Optional but useful
    //   // SOC: parseFloat(deviceDetails?.SOC || 0),

    //   deviceType: device?.deviceType,
    // };

    const energyFlow: any = {
      nodes: {
        PV: sum(deviceDetails?.ACDCInfo?.Pdc),

        Grid: sum(deviceDetails?.gridCurrpac),

        Battery: Math.abs(batteryPower),

        Load: sum(deviceDetails?.loadCurrpac),

        // Generator: sum(deviceDetails?.genCurrpac),

        EPS: sum(deviceDetails?.epsCurrpac),

        Inverter: sum(deviceDetails?.ACDCInfo?.Pac),
      },

      meta: {
        batteryDirection: batteryPower > 0 ? "discharge" : "charge",
        gridDirection:
          sum(deviceDetails?.gridCurrpac) > 0 ? "import" : "export",
        SOC: parseFloat(deviceDetails?.SOC || 0),
      },

      deviceType: device?.deviceType,
    };

    // Generator (only if enabled)
    if (isGeneratorEnabled) {
      energyFlow.nodes.Generator = sum(deviceDetails?.genCurrpac);
    }

    // Return filtered and mapped data
    return energyFlow;
  };

  // Upload Firmware
  public static uploadFirmwareService = async (data: any) => {
    const upload = await DeviceRepo.uploadFirmwareRepo(data);

    // Log firmware upload
    await createLogs({
      userId: data.userId,
      action: "Upload Firmware",
      logType: LogType.FIRMWARE,
      description: `Firmware ${data.name} (v${data.version}) uploaded for ${data.deviceType}`,
      logData: {
        firmwareName: data.name,
        firmwareVersion: data.version,
        deviceType: data.deviceType,
        url: data.url,
      },
    });

    return upload;
  };

  // Get Firmware List
  public static getFirmwareListService = async (userId: string) => {
    const firmwareList = await DeviceRepo.getFirmwareListRepo(userId);
    return firmwareList;
  };

  // delete device
  public static deleteDeviceService = async (userId: string, sn: string) => {
    const checkDevice = await DeviceRepo.checkDeviceRepo(sn);
    if (!checkDevice) throw new HttpError("Device not found", "not found", 404);

    // Call external API to delete datalogger
    const memberID = process.env.MONITOR_ACCOUNT_ID as string;
    const GoodsID = checkDevice.plant?.AutoId;
    // User requested to use DSN (Datalogger SN) for DataloggerID parameter
    // Fallback to SN if DSN is not available
    // const dataloggerID = checkDevice.dsn || sn;

    // console.log("memberId", memberID);
    // console.log("groupAutoID", groupAutoID);
    if (checkDevice.deviceType !== "BATTERY") {
      if (memberID && sn) {
        try {
          const result = await deleteInverterInfo(memberID, sn);
          if (result && result.status === false) {
            throw new Error(`External API returned status: ${result.status}`);
          }
          logger("Datalogger deleted from external system", result);
        } catch (error: any) {
          logger("Error deleting datalogger from external system:", error);
          throw new HttpError(
            `Failed to delete device from Power Station: ${error.message}`,
            "external-api-error",
            500,
          );
        }
      } else {
        try {
          const result = await deleteInverterInfo(memberID, sn);
          if (result && result.status === false) {
            throw new Error(`External API returned status: ${result.status}`);
          }
          logger("Datalogger deleted from external system", result);
        } catch (error: any) {
          logger("Error deleting datalogger from external system:", error);
          throw new HttpError(
            `Failed to delete device from Power Station: ${error.message}`,
            "external-api-error",
            500,
          );
        }
      }
    }
    const device = await DeviceRepo.deleteDeviceRepo(userId, sn);

    // Log device deletion
    await createLogs({
      userId: userId,
      action: "Delete Device",
      logType: LogType.DEVICE,
      description: `Device ${sn} was deleted`,
      logData: {
        deviceSn: sn,
        deviceType: checkDevice.deviceType,
      },
    });

    return device;
  };

  // Read Modbus registers from inverter
  public static readModbusRegistersService = async (
    sn: string,
    registerList: string[],
  ) => {
    try {
      const { readInverterModbusRegisters } =
        await import("../../helpers/thirdParty");

      const data = await readInverterModbusRegisters(
        sn,
        process.env.MONITOR_ACCOUNT_ID as string, // Use email instead of memberId parameter
        registerList,
      );

      // Check if we got any data
      if (!data || Object.keys(data.data || {}).length === 0) {
        logger("Warning: Third-party API returned empty data for device:", sn);
      }

      return data;
    } catch (error: any) {
      logger("Error reading Modbus registers:", error);
      throw new HttpError(
        error.message || "Failed to read Modbus registers",
        "internal-server-error",
        500,
      );
    }
  };

  // Write Modbus registers to inverter
  public static writeModbusRegistersService = async (
    sn: string,
    memberId: string,
    registerValues: Record<string, string | number>,
    user: User,
  ) => {
    try {
      const { writeInverterModbusRegisters } =
        await import("../../helpers/thirdParty");
      const data = await writeInverterModbusRegisters(
        sn,
        registerValues,
      );
      await createLogs({
        userId: user.id,
        logType: LogType.MODBUS_WRITE_REGISTERS,
        logData: {
          sn: sn,
          memberId: memberId,
          registerValues: registerValues,
          user: user,
        },
        action: "MODBUS_WRITE_REGISTERS",
        description: `Modbus registers written to ${sn} by ${
          user.email
        } with values ${JSON.stringify(registerValues)}`,
      });
      return data;
    } catch (error: any) {
      logger("Error writing Modbus registers:", error);
      throw new HttpError(
        error.message || "Failed to write Modbus registers",
        "internal-server-error",
        500,
      );
    }
  };

  // Get Modbus register map
  public static getModbusRegisterMapService = async () => {
    try {
      const { MODBUS_REGISTER_MAP } = await import("../../helpers/thirdParty");

      // Same shape as the read endpoint: { section: { field: {...} } }
      const grouped: Record<string, Record<string, any>> = {};

      for (const m of MODBUS_REGISTER_MAP) {
        if (!grouped[m.section]) grouped[m.section] = {};

        grouped[m.section][m.field] = {
          value: null, // no device data yet — schema only
          unit: m.unit ?? "",
          reg: m.reg,
          rw: m.rw ?? "RW",
          raw: null,
          ...(m.options ? { options: m.options } : {}),
          ...(m.range ? { range: m.range } : {}),
        };
      }

      return {
        totalRegisters: MODBUS_REGISTER_MAP.length,
        sections: Object.keys(grouped), // sidebar order
        data: grouped,
      };
    } catch (error: any) {
      logger("Error getting Modbus register map:", error);
      throw new HttpError(
        "Failed to get Modbus register map",
        "internal-server-error",
        500,
      );
    }
  };

  // Process Modbus write callback from vendor
  public static processModbusWriteCallbackService = async (data: {
    serialNumber: string;
    operation: string;
    modbusData: any;
    timestamp: string;
  }) => {
    try {
      logger("📥 Processing Modbus Write Callback:", data);

      // Parse the modbus data if it's a string
      const modbusInfo =
        typeof data.modbusData === "string"
          ? JSON.parse(data.modbusData)
          : data.modbusData;

      // Check if operation was successful
      // modbusInfo format: {"5000":"1","5001":"1"} where 1=success, 2=fail
      const results: Record<string, boolean> = {};
      for (const [reg, status] of Object.entries(modbusInfo)) {
        results[reg] = status === "1" || status === 1;
      }

      const allSuccess = Object.values(results).every((r) => r === true);
      const allFailed = Object.values(results).every((r) => r === false);

      // Log the result
      // await createLogs({
      //   userId: "6abbc6f1-40c3-4f6e-9903-bbc29c870788",
      //   action: "MODBUS_WRITE_RESULT",
      //   description: `Modbus write ${allSuccess ? "succeeded" : allFailed ? "failed" : "partially succeeded"} for ${data.serialNumber}. Registers: ${JSON.stringify(results)}`,
      // });

      logger(allSuccess ? "✅" : "⚠️", "Modbus Write Results:", {
        serialNumber: data.serialNumber,
        timestamp: data.timestamp,
        results,
        allSuccess,
      });

      // TODO: Emit socket event to notify frontend
      // io.emit('modbus:write:result', { serialNumber: data.serialNumber, results, timestamp: data.timestamp });

      return { success: allSuccess, results };
    } catch (error: any) {
      logger("❌ Error processing Modbus write callback:", error);
      // Don't throw - we still need to return "success" to vendor
      return { success: false, error: error.message };
    }
  };

  // Process Modbus read callback from vendor
  public static processModbusReadCallbackService = async (data: any) => {
    try {
      logger("📥 Processing Modbus Read Callback:", {
        ...data,
        modbusData: "Possibly large dataset - check logs if needed",
      });

      // TODO: Save this fresh data to DB or emit via WebSocket so frontend can update live
      // For now, we just log ensuring the connection works

      return { success: true };
    } catch (error: any) {
      logger("❌ Error processing Modbus read callback:", error);
      return { success: false, error: error.message };
    }
  };

  // Get Complete Generator Data (Settings + Runtime)
  public static getGeneratorStatusService = async (
    sn: string,
    memberId: string,
  ) => {
    try {
      const { readInverterModbusRegisters } =
        await import("../../helpers/thirdParty");

      // Read all generator-related registers
      const generatorRegisters = [
        // Settings
        "2122",
        "2156",
        "2157",
        "2158",
        "2159",
        "215A",
        "215B",
        "215C",
        "215D",
        "215E",
        // Runtime Data
        "136A",
        "136B",
        "136D",
        "136F",
        "1370",
        "1372",
        "1374",
        "1375",
        "1377",
        "1379",
        "137A",
        "137C",
        // Summary Data
        "13C4",
        "13C6",
        "13C8",
        "13CA",
        "13CC",
        "13CE",
        "13D0",
        "13D2",
      ];

      const generatorData = await readInverterModbusRegisters(
        sn,
        memberId,
        generatorRegisters,
      );

      const settings = generatorData?.data?.["Generator Setting"] || {};
      const runtime = generatorData?.data?.["Generator Runtime"] || {};
      const summary = generatorData?.data?.["Generator Summary"] || {};

      // Extract key values
      const genPort = settings?.["GEN Port"]?.value ?? 0;
      const genForce = settings?.["Generator Dry force ON/OFF"]?.value ?? 0;
      const startSOC = settings?.["Start When SOC Below"]?.value ?? 0;
      const stopSOC = settings?.["Stop When SOC Reaches"]?.value ?? 0;
      const powerOutput = settings?.["Power Output"]?.value ?? 0;
      const voltageOutput = settings?.["Voltage Output"]?.value ?? 0;
      const capacity = settings?.["Capacity"]?.value ?? 0;
      const frequency = settings?.["Frequency"]?.value ?? 0;

      const isPortGenerator = genPort === 1;
      const isNotForcedOff = genForce !== 2;
      const isEnabled = isPortGenerator && isNotForcedOff;

      return {
        enabled: isEnabled,
        basicInfo: {
          powerOutput: powerOutput,
          voltageOutput: voltageOutput,
          capacity: capacity,
          frequency: frequency,
          fuelType: "N/A", // Could be made configurable
        },
        socSetting: {
          startWhenSOCBelow: startSOC,
          stopWhenSOCReaches: stopSOC,
          startTime: settings?.["Start Time (Manual Mode)"]?.value ?? null,
          runDuration: settings?.["Run Duration (Manual Start)"]?.value ?? null,
        },
        genPort: {
          value: genPort,
          description:
            ["Disable", "Generator Input", "Smart Load", "Inverter Input"][
              genPort
            ] || "Unknown",
        },
        genForce: {
          value: genForce,
          description: ["Auto", "On", "Off"][genForce] || "Unknown",
        },
        runtime: {
          frequency: runtime?.["Generator frequency"]?.value ?? 0,
          todayEnergy: runtime?.["Generator today energy"]?.value ?? 0,
          totalEnergy: runtime?.["Generator total energy"]?.value ?? 0,
          todayRuntime: "N/A", // This could be calculated from energy/power
          phases: {
            L1: {
              voltage: runtime?.["L1 phase voltage"]?.value ?? 0,
              current: runtime?.["L1 phase current"]?.value ?? 0,
              power: runtime?.["L1 phase power"]?.value ?? 0,
            },
            L2: {
              voltage: runtime?.["L2 phase voltage"]?.value ?? 0,
              current: runtime?.["L2 phase current"]?.value ?? 0,
              power: runtime?.["L2 phase power"]?.value ?? 0,
            },
            L3: {
              voltage: runtime?.["L3 phase voltage"]?.value ?? 0,
              current: runtime?.["L3 phase current"]?.value ?? 0,
              power: runtime?.["L3 phase power"]?.value ?? 0,
            },
          },
        },
        summary: {
          phaseL1WattSum: summary?.["Phase L1 watt sum"]?.value ?? 0,
          phaseL2WattSum: summary?.["Phase L2 watt sum"]?.value ?? 0,
          phaseL3WattSum: summary?.["Phase L3 watt sum"]?.value ?? 0,
          phaseL1ApparentPowerSum:
            summary?.["Phase L1 apparent power sum"]?.value ?? 0,
          phaseL2ApparentPowerSum:
            summary?.["Phase L2 apparent power sum"]?.value ?? 0,
          phaseL3ApparentPowerSum:
            summary?.["Phase L3 apparent power sum"]?.value ?? 0,
          todayEnergySum: summary?.["Generator today energy sum"]?.value ?? 0,
          totalEnergySum: summary?.["Generator total energy sum"]?.value ?? 0,
        },
        status: isEnabled
          ? "Generator is ENABLED and operational"
          : !isPortGenerator
            ? `Generator port not configured (current: ${
                ["Disable", "Generator Input", "Smart Load", "Inverter Input"][
                  genPort
                ]
              })`
            : "Generator is forced OFF",
      };
    } catch (error: any) {
      logger("Error getting generator status:", error);
      throw new HttpError(
        "Failed to get generator status",
        "internal-server-error",
        500,
      );
    }
  };

  // Control Generator
  public static controlGeneratorService = async (
    sn: string,
    memberId: string,
    mode: number, // 0: Auto, 1: On, 2: Off
    user: User,
  ) => {
    try {
      const { writeInverterModbusRegisters } =
        await import("../../helpers/thirdParty");

      // Write to Generator Dry force ON/OFF register (2156)
      const result = await writeInverterModbusRegisters(sn, {
        "2156": mode,
      });

      // Log the action
      await createLogs({
        userId: user.id,
        action: "GENERATOR_CONTROL",
        logType: LogType.MODBUS_WRITE_REGISTERS,
        description: `Generator control set to ${
          ["Auto", "On", "Off"][mode]
        } for device ${sn}`,
        logData: {
          sn,
          memberId,
          register: "2156",
          mode,
          modeDescription: ["Auto", "On", "Off"][mode],
        },
      });

      return {
        ...result,
        mode,
        modeDescription: ["Auto", "On", "Off"][mode],
        message: `Generator ${
          ["Auto", "On", "Off"][mode]
        } command sent. Result will arrive via callback.`,
      };
    } catch (error: any) {
      logger("Error controlling generator:", error);
      throw new HttpError(
        "Failed to control generator",
        "internal-server-error",
        500,
      );
    }
  };

  // Update Generator Settings (SOC, Power, etc.)
  public static updateGeneratorSettingsService = async (
    sn: string,
    memberId: string,
    settings: {
      startWhenSOCBelow?: number;
      stopWhenSOCReaches?: number;
      startTime?: string;
      runDuration?: number;
      powerOutput?: number;
      voltageOutput?: number;
      capacity?: number;
      frequency?: number;
    },
    user: User,
  ) => {
    try {
      const { writeInverterModbusRegisters } =
        await import("../../helpers/thirdParty");

      // Build register values object
      const registerValues: Record<string, number | string> = {};

      if (settings.startWhenSOCBelow !== undefined) {
        registerValues["2157"] = settings.startWhenSOCBelow;
      }
      if (settings.stopWhenSOCReaches !== undefined) {
        registerValues["2158"] = settings.stopWhenSOCReaches;
      }
      if (settings.startTime !== undefined) {
        registerValues["2159"] = settings.startTime;
      }
      if (settings.runDuration !== undefined) {
        registerValues["215A"] = settings.runDuration;
      }
      if (settings.powerOutput !== undefined) {
        // Convert kW to raw (multiply by 10)
        registerValues["215B"] = Math.round(settings.powerOutput * 10);
      }
      if (settings.voltageOutput !== undefined) {
        // Convert V to raw (multiply by 10)
        registerValues["215C"] = Math.round(settings.voltageOutput * 10);
      }
      if (settings.capacity !== undefined) {
        // Convert kWh to raw (multiply by 10)
        registerValues["215D"] = Math.round(settings.capacity * 10);
      }
      if (settings.frequency !== undefined) {
        // Convert Hz to raw (multiply by 100)
        registerValues["215E"] = Math.round(settings.frequency * 100);
      }

      if (Object.keys(registerValues).length === 0) {
        throw new Error("No settings provided to update");
      }

      const result = await writeInverterModbusRegisters(
        sn,
        registerValues,
      );

      // Log the action
      await createLogs({
        userId: user.id,
        action: "GENERATOR_SETTINGS_UPDATE",
        logType: LogType.MODBUS_WRITE_REGISTERS,
        description: `Generator settings updated for device ${sn}`,
        logData: {
          sn,
          memberId,
          settings,
          registers: registerValues,
        },
      });

      return {
        ...result,
        updatedSettings: settings,
        message:
          "Generator settings update command sent. Result will arrive via callback.",
      };
    } catch (error: any) {
      logger("Error updating generator settings:", error);
      throw new HttpError(
        "Failed to update generator settings",
        "internal-server-error",
        500,
      );
    }
  };

  // Get SN List
  public static getSnListService = async (userId: string) => {
    let child = await AuthRepo.getChildrenRecursively(userId, "CUSTOMER");
    let customerIds = child.map((child: any) => child.id) || [];
    customerIds.push(userId);
    let Devices = await DeviceRepo.getSnListRepo(customerIds);
    return Devices;
  };

  // Device Report
  public static deviceReportService = async (
    sn: string,
    type: string,
    date: string,
    user: User,
  ) => {
    let device = await DeviceRepo.getDeviceByIdRepo(sn);
    if (!device) throw new HttpError("Device not found", "not found", 404);
    let reportData = await getHybridLine(
      device.sn,
      process.env.MONITOR_ACCOUNT_ID as string,
      type,
      date,
    );
    if (!reportData)
      throw new HttpError("No report data found", "not found", 404);
    return reportData.map((item: any) => ({
      ...item,
      sn: device!.sn,
    }));
  };

  // get device overview
  public static deviceOverviewService = async (sn: string) => {
    let device = await DeviceRepo.getDeviceByIdRepo(sn);
    if (!device) throw new HttpError("Device not found", "not found", 404);

    // Get device details from third party based on type
    let deviceDetails: any;
    if (device.deviceType === "BATTERY") {
      const batteryData = await PlantServices.getBatteriesOfPlant(
        device.customer.email,
        [device.plant.AutoId],
      );
      deviceDetails =
        batteryData.find((b: any) => b.AutoID === device!.sn) || {};
    } else {
      deviceDetails = await getDeviceBySN(device.sn, device.customer.email);
    }

    // Fetch weather data if plant location is available
    let weatherData = null;
    if (device.plant?.location?.latitude && device.plant?.location?.longitude) {
      const { getCurrentWeather } = await import("../../helpers/weather");
      weatherData = await getCurrentWeather(
        device.plant.location.latitude,
        device.plant.location.longitude,
      );
    }

    // Filter and format the response
    let filteredData = {
      deviceId: device.id,
      deviceName: deviceDetails.GoodsName || deviceDetails.deviceName || "",
      serialNumber: deviceDetails.GoodsID || device.sn,
      deviceType: device.deviceType,
      status: deviceDetails.Light !== undefined ? deviceDetails.Light : 4, // Default to 4 (OFFLINE)
      currentPower: parseFloat(
        deviceDetails.currentPower || deviceDetails.CurrPac || "0",
      ),
      todayGeneration: parseFloat(
        deviceDetails.todayYield || deviceDetails.EToday || "0",
      ),
      totalGeneration: parseFloat(
        deviceDetails.totalYield || deviceDetails.ETotal || "0",
      ),
      totalHours: parseFloat(
        deviceDetails.totalHours || deviceDetails.Htotal || "0",
      ),
      lastUpdate: deviceDetails.DataTime || null,
      plant: {
        id: device.plant?.id,
        name: device.plant?.name,
        autoId: device.plant?.AutoId,
      },
      weather: weatherData || {},
      soc: deviceDetails.soc || 0,
    };

    return filteredData;
  };

  // get battery historical graph
  public static getBatteryHistoricalGraphService = async (
    sn: string,
    period: string, // "monthly" or "yearly"
    dateStr: string, // "YYYY-MM" or "YYYY"
  ) => {
    const device = await DeviceRepo.getDeviceByIdRepo(sn);
    if (!device) throw new HttpError("Device not found", "not found", 404);

    const { prisma } = await import("../../imports");

    if (period === "monthly") {
      // Expect dateStr like 2026-04
      const [year, month] = dateStr.split("-").map(Number);
      const startDate = new Date(Date.UTC(year, month - 1, 1));
      const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

      const records = await prisma.batteryDailyData.findMany({
        where: {
          sn: sn,
          date: { gte: startDate, lte: endDate },
        },
        orderBy: { date: "asc" },
      });

      // Group by day to ensure all days of month exist
      const daysInMonth = endDate.getUTCDate();
      let result = [];
      for (let day = 1; day <= daysInMonth; day++) {
        const dayStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const record = records.find((r) =>
          r.date.toISOString().startsWith(dayStr),
        );
        result.push({
          date: dayStr,
          charge: record?.chargeEnergy || 0,
          discharge: record?.dischargeEnergy || 0,
          soc: record?.avgSoc || 0,
          current: record?.current || 0,
          voltage: record?.voltage || 0,
          power: record?.power || 0,
        });
      }
      return result;
    } else if (period === "yearly") {
      // Expect dateStr like 2026
      const year = parseInt(dateStr);
      const startDate = new Date(Date.UTC(year, 0, 1));
      const endDate = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));

      const records = await prisma.batteryDailyData.findMany({
        where: {
          sn: sn,
          date: { gte: startDate, lte: endDate },
        },
      });

      let result = [];
      for (let month = 1; month <= 12; month++) {
        const monthStr = `${year}-${String(month).padStart(2, "0")}`;
        const monthRecords = records.filter(
          (r) => r.date.getUTCMonth() === month - 1,
        );

        const sumCharge = monthRecords.reduce(
          (sum: number, r: any) => sum + r.chargeEnergy,
          0,
        );
        const sumDischarge = monthRecords.reduce(
          (sum: number, r: any) => sum + r.dischargeEnergy,
          0,
        );
        const avgSoc = monthRecords.length
          ? monthRecords.reduce((sum: number, r: any) => sum + r.avgSoc, 0) /
            monthRecords.length
          : 0;
        const avgCurrent = monthRecords.length
          ? monthRecords.reduce((sum: number, r: any) => sum + r.current, 0) /
            monthRecords.length
          : 0;
        const avgVoltage = monthRecords.length
          ? monthRecords.reduce((sum: number, r: any) => sum + r.voltage, 0) /
            monthRecords.length
          : 0;
        const avgPower = monthRecords.length
          ? monthRecords.reduce((sum: number, r: any) => sum + r.power, 0) /
            monthRecords.length
          : 0;

        result.push({
          month: monthStr,
          chargeDailySum: sumCharge,
          dischargeDailySum: sumDischarge,
          avgSoc: parseFloat(avgSoc.toFixed(2)),
          avgCurrent: parseFloat(avgCurrent.toFixed(2)),
          avgVoltage: parseFloat(avgVoltage.toFixed(2)),
          avgPower: parseFloat(avgPower.toFixed(2)),
        });
      }
      return result;
    }

    throw new HttpError(
      "Invalid period. Must be 'monthly' or 'yearly'",
      "bad request",
      400,
    );
  };

  // get raw battery details
  public static getBatteryDetailService = async (sn: string) => {
    const { getBatteryDeviceData, normalizeBatteryRecord } = await import(
      "../../helpers/thirdParty"
    );

    // Fetch the single most recent record. sort = -1 (descending) makes UZ
    // return the newest reading first, so records[0] is always the latest.
    const fetchLatestRecord = async (date: string) => {
      const batteryData = await getBatteryDeviceData(sn, date, 1, 1, -1);
      const records = batteryData?.result?.records;
      return Array.isArray(records) && records.length > 0 ? records[0] : null;
    };

    // UZ groups data per calendar day. Near the UTC day boundary (or if the
    // battery hasn't reported yet today) today's bucket can be empty, so fall
    // back to yesterday to still return the most recent actual reading.
    const toDateString = (d: Date) => d.toISOString().split("T")[0];
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);

    const latestRecord =
      (await fetchLatestRecord(toDateString(today))) ??
      (await fetchLatestRecord(toDateString(yesterday)));

    if (!latestRecord) {
      return null;
    }

    // UZ flips key casing unpredictably — canonicalise so the frontend always
    // receives the documented field names (payload shape stays identical).
    return normalizeBatteryRecord(latestRecord);
  };
}
export default DeviceService;
