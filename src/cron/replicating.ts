import cron from "node-cron";
import {
  getBatteryDeviceData,
  getDeviceBySN,
  getEndUserSummaryInfo,
  logger,
  plantsAlertById,
  inverterAlertById,
  prisma,
} from "../imports";
import NotificationServices from "../modules/notification/notification.services";
import AuthRepo from "../modules/auth/auth.repo";

// for running on every minute
// cron.schedule("* * * * *", async () => { }

// Runs every 5 minutes (server time)
// cron.schedule("*/5 * * * *", async () => {

// for pulling data from third party Runs every day at midnight (server time)
cron.schedule("0 0 * * *", async () => {
  // cron.schedule("* * * * *", async () => {
  logger(
    "=======================[CRON] Pulling data from third party...=======================\n",
  );

  try {
    const endUserSummaryInfo = await getEndUserSummaryInfo();

    if (!endUserSummaryInfo?.length) {
      logger("[CRON] No data received");
      return;
    }

    // Process all items in parallel for speed
    const results = await Promise.allSettled(
      endUserSummaryInfo.map(async (item: any) => {
        // Skip invalid items
        if (!item?.MemberID || !item?.Sign) return;

        const getUser = await AuthRepo.findByEmail(item.MemberID);
        if (!getUser) {
          logger(`[CRON] User not found: ${item.MemberID}`);
          return;
        }

        const payload = {
          MemberStateCount: Array.isArray(item.MemberStateCount)
            ? item.MemberStateCount
            : JSON.parse(item.MemberStateCount),
          currentPower: item.CurrentPac ?? 0,
          todayGeneration: item.EToday ?? 0,
          totalGeneration: item.ETotal ?? 0,
          Kwp: item.Kwp ?? null,
          CreateTime: item.CreateTime ? new Date(item.CreateTime) : null,
          Sign: item.Sign,
        };

        return prisma.thirdPartyUserData.create({
          data: { MemberID: getUser.email, ...payload },
        });
      }),
    );

    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;
    logger(`[CRON] Completed: ${succeeded} succeeded, ${failed} failed`);
  } catch (err) {
    logger("[CRON] Error replicating data:", err);
  }
});

// for pulling data from third party for Inverters running on every day at midnight
cron.schedule("0 0 * * *", async () => {
  logger(
    "=======================[CRON] Pulling data from third party...=======================\n",
  );

  // get Device List from our database
  const deviceList = await prisma.device.findMany({
    include: { customer: true },
  });

  // Use Promise.all to await all device detail fetches and insertions
  const insertResults = await Promise.allSettled(
    deviceList.map(async (device: any) => {
      try {
        // Defensive: Ensure device.sn and device.customer exist before proceeding
        if (!device?.sn || !device?.customer?.email) {
          logger("Device or customer data missing, skipping.", { device });
          return;
        }
        const deviceDetails = await getDeviceBySN(
          device.sn,
          device.customer.email,
        );
        // logger("Device Details:", deviceDetails);

        // Defensive: Ensure deviceDetails and deviceDetails.sn exist before inserting
        if (!deviceDetails?.GoodsID) {
          logger("No sn found in deviceDetails, skipping DB insert.", {
            deviceDetails,
          });
          return;
        }

        // Safely parse fields or fallback to 0 if not a valid number
        const safeParse = (num: any) => {
          const parsed = parseFloat(num);
          return isNaN(parsed) ? 0 : parsed;
        };

        await prisma.thirdPartyDeviceData.create({
          data: {
            AutoID: deviceDetails?.AutoID ?? "0",
            sn: deviceDetails.GoodsID,
            status:
              deviceDetails?.Light === 1
                ? "ONLINE"
                : deviceDetails?.Light === 2
                  ? "FAULT"
                  : deviceDetails?.Light === 3
                    ? "STANDBY"
                    : deviceDetails?.Light === 4
                      ? "OFFLINE"
                      : "UNKNOWN",
            currentPower: safeParse(deviceDetails.CurrPac),
            todayGeneration: safeParse(deviceDetails.EToday),
            totalGeneration: safeParse(deviceDetails.ETotal),
            generationTime: safeParse(deviceDetails.Htotal),
            DataTime: deviceDetails.DataTime
              ? new Date(deviceDetails.DataTime)
              : new Date(),
          },
        });
      } catch (err: any) {
        logger("[CRON] Error processing device for thirdPartyDeviceData:", {
          device,
          error: err?.message || err,
        });
      }
    }),
  );

  const succeeded = insertResults.filter(
    (r) => r.status === "fulfilled",
  ).length;
  const failed = insertResults.filter((r) => r.status === "rejected").length;
  logger(
    `[CRON] thirdPartyDeviceData insert: ${succeeded} succeeded, ${failed} failed`,
  );
});

// For pulling data from third party for Batteries running every day right before midnight
cron.schedule("01 23 * * *", async () => {
  logger("=======================[CRON] Pulling battery data for daily logging =======================\n");
  try {
    const batteries = await prisma.device.findMany({
      where: { deviceType: "BATTERY" },
      include: { customer: true }
    });
    
    if (!batteries.length) {
      logger("[CRON] No batteries found for logging.");
      return;
    }

    const todayDate = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const insertResults = await Promise.allSettled(
      batteries.map(async (battery: any) => {
        try {
          if (!battery?.sn || !battery?.customer?.email) return;

          const batteryData = await getBatteryDeviceData(battery.sn, todayDate, 1, 10);
          
          if (!batteryData || !batteryData.result || !batteryData.result.records || batteryData.result.records.length === 0) {
            return;
          }

          const record = batteryData.result.records[0]; // Most recent record

          // Parse normalized metrics depending on Low or High voltage structure
          const isHighVoltage = record?.faultStatus !== undefined;
          
          const chargeEnergy = isHighVoltage 
            ? parseFloat(record?.batteryChg || "0") 
            : parseFloat(record?.CH_TODAY || record?.ch_TODAY || "0");
            
          const dischargeEnergy = isHighVoltage 
            ? parseFloat(record?.batteryDischg || "0") 
            : parseFloat(record?.DH_TODAY || record?.dh_TODAY || "0");
            
          const avgSoc = isHighVoltage 
            ? parseFloat(record?.soc || "0") 
            : parseFloat(record?.SOC_1 || record?.soc_1 || "0");

          const current = isHighVoltage
            ? parseFloat(record?.current || "0")
            : parseFloat(record?.A_1 || record?.a_1 || "0") || parseFloat(record?.M_A_TOTAL_1 || "0");

          const voltage = isHighVoltage
            ? parseFloat(record?.voltage || "0")
            : parseFloat(record?.V_TOTAL_1 || "0") || parseFloat(record?.M_V_TOTAL_1 || "0");

          const power = isHighVoltage
            ? parseFloat(record?.power || "0")
            : parseFloat(record?.POWER_1 || record?.power_1 || "0") || parseFloat(record?.M_POWER_1 || "0");

          // We use upsert so we only ever have 1 record per sn/date combination securely stored
          await prisma.batteryDailyData.upsert({
            where: {
              sn_date: {
                sn: battery.sn,
                date: new Date(todayDate)
              }
            },
            update: {
              chargeEnergy,
              dischargeEnergy,
              avgSoc,
              current,
              voltage,
              power,
              rawData: record
            },
            create: {
              sn: battery.sn,
              date: new Date(todayDate),
              chargeEnergy,
              dischargeEnergy,
              avgSoc,
              current,
              voltage,
              power,
              rawData: record
            }
          });
        } catch (err: any) {
             logger("[CRON] Daily battery upsert error:", err?.message || err);
        }
      })
    );

    const succeeded = insertResults.filter((r) => r.status === "fulfilled").length;
    const failed = insertResults.filter((r) => r.status === "rejected").length;
    logger(`[CRON] BatteryDailyData insert/update: ${succeeded} succeeded, ${failed} failed`);
  } catch(err: any) {
    logger("[CRON] outer loop Error:", err);
  }
});


// Concurrency guards — prevent overlapping cycles
let isInverterAlarmRunning = false;
let isBatteryFaultRunning = false;

// Periodically check Inverter Alarms (every 45s)
setInterval(async () => {
  if (isInverterAlarmRunning) {
    logger("[CRON] Inverter alarm cycle still running, skipping this tick.");
    return;
  }
  isInverterAlarmRunning = true;
  try {
  logger(
    "=======================[CRON] Checking Plant/Inverter Alarms =======================\n",
  );

  const Plants = await prisma.plant.findMany({
    include: { customer: true, installer: true },
  });

  if (!Plants.length) {
    logger("[CRON] No plants found in the database. Skipping alarm check.");
    return;
  }

  logger(`[CRON] Analyzing ${Plants.length} plants for third-party alerts...`);

  let alarms = await Promise.all(
    Plants.map(async (plant: any) => {
      const [alarmsOfPlant, alarmsOfInverter] = await Promise.all([
        plantsAlertById(plant.AutoId, process.env.MONITOR_ACCOUNT_ID as string),
        inverterAlertById(plant.AutoId, process.env.MONITOR_ACCOUNT_ID as string),
      ]);

      let combinedAlarms: any[] = [];
      if (alarmsOfPlant?.total_error_num > 0 && Array.isArray(alarmsOfPlant.infoerror)) {
        combinedAlarms = combinedAlarms.concat(alarmsOfPlant.infoerror);
      }
      if (alarmsOfInverter?.total_error_num > 0 && Array.isArray(alarmsOfInverter.infoerror)) {
        combinedAlarms = combinedAlarms.concat(alarmsOfInverter.infoerror);
      }

      return combinedAlarms.length > 0 ? combinedAlarms : null;
    }),
  );

  let flattenedAlarms: any[] = alarms.filter(Boolean).flat();

  if (flattenedAlarms.length > 0) {
    logger(`[CRON] Total of ${flattenedAlarms.length} active alarms across all plants evaluating for notification criteria.`);
  }

  const cycleStartTime = new Date();
  let triggeredCount = 0;

  for (const alarm of flattenedAlarms) {
    const alarmTime = new Date(`${alarm.Time.replace(" ", "T")}`);
    const diffSeconds = (cycleStartTime.getTime() - alarmTime.getTime()) / 1000;

    // Trigger notification if the alarm occurred within the last 45 seconds
    if (diffSeconds >= 0 && diffSeconds <= 45) {
      logger(
        `[CRON] Triggering Notification: Device ${alarm.GoodsID} mapped to Error ${alarm.ErrorCode} at ${alarm.Time}`,
      );

      const user = await AuthRepo.findByEmail(alarm.MemberID);

      // We need the plant to notify the installer. Find the plant based on GoodsID (SN) or AutoId.
      let plant = null;
      if (alarm.GoodsID) {
        const device = await prisma.device.findUnique({
          where: { sn: alarm.GoodsID },
          include: { plant: { include: { installer: true } } }
        });
        plant = device?.plant;
      }

      if (user) {
        await NotificationServices.sendPushNotificationService(
          "Device Alarm Notification",
          `Device ${alarm.GoodsName || alarm.GoodsID || "Unknown"} (${alarm.ModelName || "Unknown"}) returned Error Code ${alarm.ErrorCode || alarm.status}. Please check device.`,
          user.id,
          "DEVICE"
        );
        triggeredCount++;
      }

      // Notify installer if available
      if (plant?.installer?.id) {
        await NotificationServices.sendPushNotificationService(
          "Device Alarm Notification",
          `Device ${alarm.GoodsName || alarm.GoodsID || "Unknown"} (${alarm.ModelName || "Unknown"}) at plant ${plant.name} returned Error Code ${alarm.ErrorCode || alarm.status}.`,
          plant.installer.id,
          "DEVICE"
        );
        triggeredCount++;
      }
    }
  }

  if (triggeredCount > 0) {
    logger(`[CRON] Cycle completed. Dispatched ${triggeredCount} push notification(s) for fresh alarms.`);
  } else {
    logger(`[CRON] Cycle completed. No fresh alarms within the 45s window.`);
  }
  } catch (err: any) {
    logger("[CRON] Error in inverter alarm check:", err?.message || err);
  } finally {
    isInverterAlarmRunning = false;
  }
}, 45 * 1000);

// Same For Battery Status (every 45 seconds)
setInterval(async () => {
  if (isBatteryFaultRunning) {
    logger("[CRON] Battery fault cycle still running, skipping this tick.");
    return;
  }
  isBatteryFaultRunning = true;
  try {
    logger(
      "=======================[CRON] Checking Battery Status =======================\n",
    );

    // Get all batteries from our database
    const batteries = await prisma.device.findMany({
      where: { deviceType: "BATTERY" },
      include: {
        customer: true,
        plant: {
          include: {
            installer: true,
          },
        },
      },
    });

    if (!batteries.length) {
      logger("No batteries found in the database.");
      return;
    }

    // Get battery status from third party for all batteries
    const batteryStatusResults = await Promise.allSettled(
      batteries.map(async (battery: any) => {
        try {
          if (!battery?.sn || !battery?.customer?.email) {
            logger(
              `[CRON] Battery data incomplete, skipping. SN: ${battery?.sn}`,
            );
            return null;
          }

          const batteryData = await getBatteryDeviceData(
            battery.sn,
            new Date().toISOString().split("T")[0],
            1,
            10,
          );

          if (
            !batteryData ||
            !batteryData.result ||
            !batteryData.result.records ||
            batteryData.result.records.length === 0
          ) {
            logger(`[CRON] No battery data received for SN: ${battery.sn}`);
            return null;
          }

          const record = batteryData.result.records[0];

          // Determine status and check for faults
          let status = "UNKNOWN";
          let hasFault = false;
          let faultTime = null;

          // Check if it's a Low Voltage Battery (has M_STATUS_1 field)
          if (record?.M_STATUS_1 !== undefined) {
            const mStatus = parseInt(record.M_STATUS_1) || 0;

            // Check for faults first (FAULT_1 through FAULT_6)
            hasFault =
              (parseInt(record.FAULT_1) || 0) !== 0 ||
              (parseInt(record.FAULT_2) || 0) !== 0 ||
              (parseInt(record.FAULT_3) || 0) !== 0 ||
              (parseInt(record.FAULT_4) || 0) !== 0 ||
              (parseInt(record.FAULT_5) || 0) !== 0 ||
              (parseInt(record.FAULT_6) || 0) !== 0;

            if (hasFault) {
              status = "FAULT";
            } else {
              status =
                mStatus === 1
                  ? "ONLINE"
                  : mStatus === 2
                    ? "FAULT"
                    : mStatus === 3
                      ? "STANDBY"
                      : mStatus === 4
                        ? "OFFLINE"
                        : "UNKNOWN";
              hasFault = mStatus === 2;
            }
          }
          // Check if it's a High Voltage Battery (has faultStatus field)
          else if (record?.faultStatus !== undefined) {
            const faultStatus = parseInt(record?.faultStatus) || -1;
            hasFault = faultStatus !== 0;
            status = hasFault ? "FAULT" : "ONLINE";
          }

          // Extract timestamp from record
          if (record?.time) {
            try {
              faultTime = new Date(record.time.replace(" ", "T"));
            } catch (e) {
              logger(`[CRON] Error parsing time for battery ${battery.sn}:`, e);
            }
          }

          return {
            battery,
            status,
            hasFault,
            faultTime,
            record,
            sn: battery.sn,
          };
        } catch (error: any) {
          logger(
            `[CRON] Error processing battery ${battery?.sn}:`,
            error?.message || error,
          );
          return null;
        }
      }),
    );

    // Filter successful results and check for faults within last 45 seconds
    const cycleStartTime = new Date();
    const faultBatteries = batteryStatusResults
      .filter(
        (result): result is PromiseFulfilledResult<any> =>
          result.status === "fulfilled" && result.value !== null,
      )
      .map((result) => result.value)
      .filter((batteryStatus: any) => {
        if (!batteryStatus.hasFault) {
          return false;
        }

        // If faultTime is available, check if it's within last 45 seconds
        if (batteryStatus.faultTime) {
          const diffSeconds =
            (cycleStartTime.getTime() - batteryStatus.faultTime.getTime()) /
            1000;
          return diffSeconds >= 0 && diffSeconds <= 45;
        }

        // No timestamp — skip to avoid spamming notifications every cycle
        return false;
      });

    logger(
      `[CRON] Found ${faultBatteries.length} battery(ies) with faults in the last 45 seconds.`,
    );

    // Send notifications for each battery with fault
    for (const faultBattery of faultBatteries) {
      try {
        const { battery } = faultBattery;

        if (!battery?.customer?.id) {
          logger(
            `[CRON] No customer ID found for battery ${battery?.sn}, skipping notification.`,
          );
          continue;
        }

        // Send notification to customer
        await NotificationServices.sendPushNotificationService(
          "Battery Fault Alert",
          `Battery ${battery.sn} has detected a fault. Please check the device immediately.`,
          battery.customer.id,
          "DEVICE"
        );

        logger(
          `[CRON] Notification sent to customer ${battery.customer.email} for battery ${battery.sn}`,
        );

        // Optionally send notification to installer if available
        if (battery.plant?.installer?.id) {
          await NotificationServices.sendPushNotificationService(
            "Battery Fault Alert",
            `Battery ${battery.sn} at plant ${battery.plant?.name || "Unknown"} has detected a fault.`,
            battery.plant.installer.id,
            "DEVICE"
          );
          logger(
            `[CRON] Notification sent to installer ${battery.plant.installer.email} for battery ${battery.sn}`,
          );
        }
      } catch (error: any) {
        logger(
          `[CRON] Error sending notification for battery ${faultBattery?.sn}:`,
          error?.message || error,
        );
      }
    }

    logger(`[CRON] Battery status check completed.`);
  } catch (error: any) {
    logger(`[CRON] Error in battery status check:`, error?.message || error);
  } finally {
    isBatteryFaultRunning = false;
  }
}, 45 * 1000);
