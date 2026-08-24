/**
 * One-off backfill for batteryDailyData.
 *
 * Populates historical daily rows so the /getBatteryHistoricalGraph endpoint
 * shows a real curve for past days instead of zeros. It reuses the exact same
 * aggregation the nightly cron uses, so back-filled days match what the cron
 * would have written.
 *
 * Usage:
 *   npm run backfill:battery -- <startDate> <endDate> [sn]
 *
 *   <startDate>, <endDate>  inclusive range, "YYYY-MM-DD" (UTC calendar days)
 *   [sn]                    optional — backfill a single battery; omit for all
 *
 * Examples:
 *   npm run backfill:battery -- 2026-06-01 2026-06-30
 *   npm run backfill:battery -- 2026-07-01 2026-07-15 BZ2010302306020133
 */

import "dotenv/config";
import { prisma } from "../prisma_client";
import { syncBatteryDailyData } from "../helpers/batteryDaily";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Build the inclusive list of YYYY-MM-DD strings from start → end (UTC).
function dateRange(startStr: string, endStr: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${startStr}T00:00:00Z`);
  const end = new Date(`${endStr}T00:00:00Z`);
  while (cursor.getTime() <= end.getTime()) {
    dates.push(cursor.toISOString().split("T")[0]);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

async function main() {
  const [startArg, endArg, snArg] = process.argv.slice(2);

  if (!startArg || !endArg || !DATE_RE.test(startArg) || !DATE_RE.test(endArg)) {
    console.error(
      "Usage: npm run backfill:battery -- <startDate:YYYY-MM-DD> <endDate:YYYY-MM-DD> [sn]",
    );
    process.exit(1);
  }
  if (new Date(`${startArg}T00:00:00Z`) > new Date(`${endArg}T00:00:00Z`)) {
    console.error("startDate must be on or before endDate.");
    process.exit(1);
  }

  const dates = dateRange(startArg, endArg);

  const batteries = snArg
    ? [{ sn: snArg }]
    : await prisma.device.findMany({
        where: { deviceType: "BATTERY" },
        select: { sn: true },
      });

  if (!batteries.length) {
    console.error("No batteries found to backfill.");
    await prisma.$disconnect();
    process.exit(1);
  }

  console.log(
    `Backfilling ${batteries.length} battery(ies) across ${dates.length} day(s): ${startArg} → ${endArg}`,
  );

  let stored = 0;
  let empty = 0;
  let errored = 0;

  for (const date of dates) {
    for (const battery of batteries) {
      try {
        const ok = await syncBatteryDailyData(battery.sn, date);
        if (ok) {
          stored++;
          console.log(`  ✅ ${date}  ${battery.sn}  stored`);
        } else {
          empty++;
          console.log(`  ⚪ ${date}  ${battery.sn}  no data`);
        }
      } catch (err: any) {
        errored++;
        console.error(`  ❌ ${date}  ${battery.sn}  ${err?.message || err}`);
      }
    }
  }

  console.log(
    `\nDone. stored=${stored}  no-data=${empty}  errors=${errored}`,
  );
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("Backfill failed:", err);
  await prisma.$disconnect();
  process.exit(1);
});
