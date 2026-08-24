import { Router } from "express";
import {
  getV1000Line,
  Response,
  Request,
  plantsAlertById,
  getHybridLine,
  getBatteryDeviceData,
  normalizeBatteryRecord,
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

      // This is live chart data — make sure no proxy/CDN/client HTTP layer
      // serves a cached copy, so the app always gets the freshest response.
      res.set("Cache-Control", "no-store, no-cache, must-revalidate");
      res.set("Pragma", "no-cache");
      res.set("Expires", "0");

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
      const { sn, date } = req.body;

      // This endpoint powers the full-day battery curve, so we must return the
      // ENTIRE day's readings in chronological order — never just the first
      // page. A battery that logs more frequently than every 5 min produces
      // more than one page, and fetching only page 1 (ascending) would drop the
      // most recent readings, so the evening/night part of the curve would be
      // missing. We therefore page through the whole day and concatenate.
      const PAGE_SIZE = 288; // proven-safe page size for the UZ API
      const MAX_PAGES = 50; // runaway guard (=> up to 14,400 readings/day)
      const SORT_ASC = 1; // 1 = ascending => oldest → newest (chronological)

      // First page also reports how many pages the day spans.
      const response = await getBatteryDeviceData(sn, date, 1, PAGE_SIZE, SORT_ASC);

      // Standardize graph data to ensure consistency across High and Low voltage models
      if (response?.result?.records && Array.isArray(response.result.records)) {
        // Collect every remaining page (in order) so no readings are dropped.
        // NOTE: UZ's `result.pages` is unreliable (returns 0, or under-reports
        // by one), so we derive the page count from `result.total`, which is
        // accurate. Falling back to the page-1 length only if total is missing.
        let allRecords: any[] = [...response.result.records];
        const totalRecords = Number(response.result.total) || allRecords.length;
        const totalPages = Math.min(
          Math.max(Math.ceil(totalRecords / PAGE_SIZE), 1),
          MAX_PAGES,
        );

        if (totalPages > 1) {
          const remainingPages = await Promise.all(
            Array.from({ length: totalPages - 1 }, (_, i) =>
              getBatteryDeviceData(sn, date, i + 2, PAGE_SIZE, SORT_ASC),
            ),
          );
          for (const page of remainingPages) {
            if (Array.isArray(page?.result?.records)) {
              allRecords = allRecords.concat(page.result.records);
            }
          }
        }

        const standardizedRecords = allRecords.map((record: any) => {
          // Derive the standardized fields from a case-canonicalised copy so
          // UZ flipping UPPER/lower case can't zero-out SOC/Power/Voltage. The
          // original `record` is still spread as-is, so the passthrough payload
          // (and its key casing) stays exactly what the client already parses.
          const n = normalizeBatteryRecord(record);

          const power =
            parseFloat(n.POWER_1 || n.power || "0") || 0;

          // Calculate average temperature (Low Voltage cell temps T1..T5)
          let tempSum = 0;
          let tempCount = 0;
          for (let i = 1; i <= 6; i++) {
            if (n[`T${i}`] !== undefined) {
              tempSum += parseFloat(n[`T${i}`]);
              tempCount++;
            }
          }
          const avgTemp = n.avgTemp
            ? parseFloat(n.avgTemp)
            : tempCount > 0
              ? tempSum / tempCount
              : 0;

          return {
            ...record,
            SOC: parseFloat(n.SOC_1 || n.soc || "0") || 0,
            CurrentPower: power,
            Power: power,
            Charge: power > 0 ? power : 0,
            Discharge: power < 0 ? Math.abs(power) : 0,
            Voltage: parseFloat(n.V_TOTAL_1 || n.voltage || "0") || 0,
            AvgTemp: parseFloat(avgTemp.toFixed(2)),
          };
        });

        // Return the full day in one response. Keys are unchanged; only the
        // paging meta is made consistent with the aggregated record set so the
        // client still sees the same response shape it already parses.
        response.result.records = standardizedRecords;
        response.result.total = Number(response.result.total) || standardizedRecords.length;
        response.result.size = standardizedRecords.length;
        response.result.current = 1;
        response.result.pages = 1;
      }

      return res.status(200).json(response);
    } catch (error: any) {
      console.error("Error fetching Battery Device Data:", error);
      return res.status(500).json(error.message);
    }
  },
);

export default router;
