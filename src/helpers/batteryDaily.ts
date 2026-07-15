// Shared daily-aggregation logic for battery data.
//
// Both the nightly cron (src/cron/replicating.ts) and the one-off backfill
// script (src/scripts/backfillBatteryDailyData.ts) use these helpers, so the
// numbers a back-filled day gets are identical to what the cron would have
// stored on that night.

import { prisma } from "../prisma_client";
import { fetchAllBatteryDayRecords, normalizeBatteryRecord } from "./thirdParty";

export interface BatteryDailyAggregate {
  chargeEnergy: number;
  dischargeEnergy: number;
  avgSoc: number;
  current: number;
  voltage: number;
  power: number;
  rawData: any;
}

type AvgMetric = "soc" | "current" | "voltage" | "power";
type MaxMetric = "charge" | "discharge";

/**
 * Fetches every reading a battery logged on `dateStr` (YYYY-MM-DD) and reduces
 * them to one daily row:
 *  - soc / current / voltage / power → mean across the day's readings.
 *  - charge / discharge → the max of the cumulative daily counter (its
 *    end-of-day total; averaging or summing it would be wrong).
 * Returns null when the battery logged nothing for that day.
 */
export async function computeBatteryDailyAggregate(
  sn: string,
  dateStr: string,
): Promise<BatteryDailyAggregate | null> {
  const dayRecords = await fetchAllBatteryDayRecords(sn, dateStr);
  if (dayRecords.length === 0) return null;

  // Canonicalise key casing so metric parsing is immune to UZ flipping case.
  const records = dayRecords.map((r: any) => normalizeBatteryRecord(r));
  const isHighVoltage = records[0]?.faultStatus !== undefined;

  // Extract a single metric from one record (canonical keys post-normalize).
  const metricOf = (
    r: any,
    key: AvgMetric | MaxMetric,
  ): number | null => {
    let raw: any;
    if (key === "soc") raw = isHighVoltage ? r?.soc : r?.SOC_1;
    else if (key === "current") raw = isHighVoltage ? r?.current : (r?.A_1 ?? r?.M_A_TOTAL_1);
    else if (key === "voltage") raw = isHighVoltage ? r?.voltage : (r?.V_TOTAL_1 ?? r?.M_V_TOTAL_1);
    else if (key === "power") raw = isHighVoltage ? r?.power : (r?.POWER_1 ?? r?.M_POWER_1);
    else if (key === "charge") raw = isHighVoltage ? r?.batteryChg : r?.CH_TODAY;
    else raw = isHighVoltage ? r?.batteryDischg : r?.DH_TODAY; // discharge
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : null;
  };

  const validValues = (key: AvgMetric | MaxMetric): number[] =>
    records
      .map((r: any) => metricOf(r, key))
      .filter((v: number | null): v is number => v !== null);

  // Mean of a metric across the day, ignoring missing/invalid readings.
  const avgOf = (key: AvgMetric): number => {
    const vals = validValues(key);
    if (vals.length === 0) return 0;
    return vals.reduce((a: number, b: number) => a + b, 0) / vals.length;
  };

  // CH_TODAY / DH_TODAY are cumulative daily counters that only grow through
  // the day, so the day's total is the maximum reading.
  const maxOf = (key: MaxMetric): number => {
    const vals = validValues(key);
    if (vals.length === 0) return 0;
    return Math.max(...vals);
  };

  return {
    avgSoc: avgOf("soc"),
    current: avgOf("current"),
    voltage: avgOf("voltage"),
    power: avgOf("power"),
    chargeEnergy: maxOf("charge"),
    dischargeEnergy: maxOf("discharge"),
    // Keep the newest reading (records are oldest → newest) for reference.
    rawData: records[records.length - 1],
  };
}

/**
 * Computes the daily aggregate for one battery/day and upserts it into
 * batteryDailyData (one row per sn+date). Returns true when a row was written,
 * false when the battery had no data for that day.
 */
export async function syncBatteryDailyData(
  sn: string,
  dateStr: string,
): Promise<boolean> {
  const aggregate = await computeBatteryDailyAggregate(sn, dateStr);
  if (!aggregate) return false;

  await prisma.batteryDailyData.upsert({
    where: { sn_date: { sn, date: new Date(dateStr) } },
    update: { ...aggregate },
    create: { sn, date: new Date(dateStr), ...aggregate },
  });
  return true;
}
