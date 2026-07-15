import { Router } from "express";
import {
  getV1000Line,
  Response,
  Request,
  plantsAlertById,
  getHybridLine,
  getBatteryDeviceData,
} from "../imports";

const router = Router();

router.post(
  "/redirection/getV1000Line",
  async (req: Request, res: Response): Promise<any> => {
    try {
      console.log("getVLine");
      const response = await getV1000Line(
        process.env.MONITOR_ACCOUNT_ID as string,
        req.body.GroupAutoID,
        req.body.Type,
        req.body.date,
      );
      return res.status(200).json(response);
    } catch (error: any) {
      console.error("Error fetching V1000 Line data:", error);
      return res.status(500).json(error.message);
    }
  },
);

router.post(
  "/redirection/getLogInfo",
  async (req: Request, res: Response): Promise<any> => {
    try {
      const response = await plantsAlertById(
        req.body.GoodsID,
        req.body.MemberID,
      );
      return res.status(200).json(response);
    } catch (error: any) {
      console.error("Error fetching Log Info:", error);
      return res.status(500).json(error.message);
    }
  },
);

router.post(
  "/redirection/getHybridLine",
  async (req: Request, res: Response): Promise<any> => {
    try {
      const response = await getHybridLine(
        req.body.GoodsID,
        process.env.MONITOR_ACCOUNT_ID as string,
        req.body.Type,
        req.body.date,
      );

      return res.status(200).json(response);
    } catch (error: any) {
      console.error("Error fetching Hybrid Line:", error);
      return res.status(500).json(error.message);
    }
  },
);

router.post(
  "/redirection/getBatteryDeviceData",
  async (req: Request, res: Response): Promise<any> => {
    try {
      const { sn, date, pageNo = 1, pageSize = 288, sort = -1 } = req.body;
      const response = await getBatteryDeviceData(sn, date, pageNo, pageSize, sort);

      // Standardize graph data to ensure consistency across High and Low voltage models
      if (response?.result?.records && Array.isArray(response.result.records)) {
        response.result.records = response.result.records.map((record: any) => {
          const power =
            parseFloat(
              record.POWER_1 || record.power_1 || record.power || "0",
            ) || 0;

          // Calculate average temperature
          let tempSum = 0;
          let tempCount = 0;
          for (let i = 1; i <= 6; i++) {
            if (record[`TEMP_${i}`] !== undefined) {
              tempSum += parseFloat(record[`TEMP_${i}`]);
              tempCount++;
            } else if (record[`t${i}`] !== undefined) {
              // Handle UZ lowercase keys like 't1', 't2'
              tempSum += parseFloat(record[`t${i}`]);
              tempCount++;
            } else if (record[`temp_${i}`] !== undefined) {
              tempSum += parseFloat(record[`temp_${i}`]);
              tempCount++;
            }
          }
          const avgTemp = record.avgTemp
            ? parseFloat(record.avgTemp)
            : tempCount > 0
              ? tempSum / tempCount
              : 0;

          return {
            ...record,
            SOC:
              parseFloat(record.SOC_1 || record.soc_1 || record.soc || "0") ||
              0,
            CurrentPower: power,
            Power: power,
            Charge: power > 0 ? power : 0,
            Discharge: power < 0 ? Math.abs(power) : 0,
            Voltage:
              parseFloat(
                record.U_1 ||
                  record.u_1 ||
                  record.VOLT_1 ||
                  record.volt_1 ||
                  record.volt ||
                  record.v_TOTAL_1 ||
                  "0",
              ) || 0,
            AvgTemp: parseFloat(avgTemp.toFixed(2)),
          };
        });
      }

      return res.status(200).json(response);
    } catch (error: any) {
      console.error("Error fetching Battery Device Data:", error);
      return res.status(500).json(error.message);
    }
  },
);

export default router;
