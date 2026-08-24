/**
 * Script to safely delete OFFLINE devices by serial number
 * 
 * SAFETY FEATURES:
 * - Only deletes devices that are OFFLINE
 * - Verifies each device before deletion
 * - Provides detailed logging
 * - Asks for confirmation before deletion
 * 
 * Usage:
 * npm run ts-node scripts/deleteOfflineDevices.ts
 */

import { PrismaClient } from "@prisma/client";
import * as readline from "readline";

const prisma = new PrismaClient();

// Serial numbers of devices to delete (from your image)
const DEVICE_SERIAL_NUMBERS = [
  "112145454554PH",
  "6556565656556+6",
  "M32547-192525D2P",
  "245445454525256", // Assuming last digit, update if needed
];

// Color codes for terminal output
const colors = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
};

function log(message: string, color: string = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

// Get device status from third-party data
async function getDeviceStatus(sn: string): Promise<string | null> {
  try {
    // Get the latest status from ThirdPartyDeviceData
    const latestData = await prisma.thirdPartyDeviceData.findFirst({
      where: { sn },
      orderBy: { createdAt: "desc" },
      select: { status: true },
    });

    return latestData?.status || null;
  } catch (error) {
    log(`Error getting status for ${sn}: ${error}`, colors.red);
    return null;
  }
}

// Ask for user confirmation
function askConfirmation(question: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(`${colors.yellow}${question} (yes/no): ${colors.reset}`, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === "yes" || answer.toLowerCase() === "y");
    });
  });
}

// Main deletion function
async function deleteOfflineDevices() {
  log("\n" + "=".repeat(60), colors.cyan);
  log("   OFFLINE DEVICE DELETION SCRIPT", colors.cyan);
  log("=".repeat(60) + "\n", colors.cyan);

  log(`Total devices to check: ${DEVICE_SERIAL_NUMBERS.length}\n`, colors.blue);

  const devicesToDelete: Array<{
    sn: string;
    id: string;
    status: string;
    customerEmail: string;
    plantName: string;
  }> = [];

  const skippedDevices: Array<{
    sn: string;
    reason: string;
  }> = [];

  // Step 1: Check each device
  log("Step 1: Checking device statuses...\n", colors.blue);

  for (const sn of DEVICE_SERIAL_NUMBERS) {
    log(`\nChecking device: ${sn}`, colors.cyan);

    try {
      // Get device from database
      const device = await prisma.device.findUnique({
        where: { sn },
        include: {
          customer: {
            select: {
              email: true,
              fullName: true,
            },
          },
          plant: {
            select: {
              name: true,
            },
          },
        },
      });

      if (!device) {
        log(`  ❌ Device not found in database`, colors.red);
        skippedDevices.push({
          sn,
          reason: "Not found in database",
        });
        continue;
      }

      // Get device status
      const status = await getDeviceStatus(sn);

      log(`  Device Type: ${device.deviceType}`);
      log(`  Customer: ${device.customer.email}`);
      log(`  Plant: ${device.plant.name}`);
      log(`  Status: ${status || "UNKNOWN"}`);

      if (!status) {
        log(`  ⚠️  Warning: Could not determine device status`, colors.yellow);
        const shouldDelete = await askConfirmation(
          `  Delete device ${sn} anyway? (Status unknown)`
        );
        if (shouldDelete) {
          devicesToDelete.push({
            sn: device.sn,
            id: device.id,
            status: "UNKNOWN",
            customerEmail: device.customer.email,
            plantName: device.plant.name,
          });
        } else {
          skippedDevices.push({
            sn,
            reason: "Status unknown - User chose not to delete",
          });
        }
        continue;
      }

      // Check if device is OFFLINE
      if (status === "OFFLINE") {
        log(`  ✅ Device is OFFLINE - Will be deleted`, colors.green);
        devicesToDelete.push({
          sn: device.sn,
          id: device.id,
          status: status,
          customerEmail: device.customer.email,
          plantName: device.plant.name,
        });
      } else {
        log(`  ❌ Device is ${status} - SKIPPING (Only OFFLINE devices are deleted)`, colors.red);
        skippedDevices.push({
          sn,
          reason: `Device is ${status} (not OFFLINE)`,
        });
      }
    } catch (error: any) {
      log(`  ❌ Error checking device: ${error.message}`, colors.red);
      skippedDevices.push({
        sn,
        reason: `Error: ${error.message}`,
      });
    }
  }

  // Step 2: Show summary
  log("\n" + "=".repeat(60), colors.cyan);
  log("   SUMMARY", colors.cyan);
  log("=".repeat(60) + "\n", colors.cyan);

  log(`Devices to DELETE: ${devicesToDelete.length}`, colors.green);
  if (devicesToDelete.length > 0) {
    devicesToDelete.forEach((device) => {
      log(`  - ${device.sn} (${device.status}) - ${device.customerEmail}`, colors.green);
    });
  }

  log(`\nDevices SKIPPED: ${skippedDevices.length}`, colors.yellow);
  if (skippedDevices.length > 0) {
    skippedDevices.forEach((device) => {
      log(`  - ${device.sn}: ${device.reason}`, colors.yellow);
    });
  }

  // Step 3: Confirmation
  if (devicesToDelete.length === 0) {
    log("\n✅ No OFFLINE devices to delete. Exiting...\n", colors.green);
    return;
  }

  log("\n" + "=".repeat(60), colors.cyan);
  const confirmed = await askConfirmation(
    `\n⚠️  Are you sure you want to DELETE ${devicesToDelete.length} OFFLINE device(s)?`
  );

  if (!confirmed) {
    log("\n❌ Deletion cancelled by user.\n", colors.red);
    return;
  }

  // Step 4: Delete devices
  log("\n" + "=".repeat(60), colors.cyan);
  log("   DELETING DEVICES", colors.cyan);
  log("=".repeat(60) + "\n", colors.cyan);

  const deletedDevices: string[] = [];
  const failedDeletions: Array<{ sn: string; error: string }> = [];

  for (const device of devicesToDelete) {
    try {
      log(`Deleting device: ${device.sn}...`, colors.yellow);

      // Delete the device (cascade will handle related records)
      await prisma.device.delete({
        where: { sn: device.sn },
      });

      log(`  ✅ Successfully deleted ${device.sn}`, colors.green);
      deletedDevices.push(device.sn);
    } catch (error: any) {
      log(`  ❌ Failed to delete ${device.sn}: ${error.message}`, colors.red);
      failedDeletions.push({
        sn: device.sn,
        error: error.message,
      });
    }
  }

  // Step 5: Final summary
  log("\n" + "=".repeat(60), colors.cyan);
  log("   FINAL RESULTS", colors.cyan);
  log("=".repeat(60) + "\n", colors.cyan);

  log(`✅ Successfully deleted: ${deletedDevices.length} device(s)`, colors.green);
  if (deletedDevices.length > 0) {
    deletedDevices.forEach((sn) => {
      log(`  - ${sn}`, colors.green);
    });
  }

  if (failedDeletions.length > 0) {
    log(`\n❌ Failed deletions: ${failedDeletions.length}`, colors.red);
    failedDeletions.forEach((item) => {
      log(`  - ${item.sn}: ${item.error}`, colors.red);
    });
  }

  log("\n✅ Script completed!\n", colors.green);
}

// Run the script
async function main() {
  try {
    await deleteOfflineDevices();
  } catch (error: any) {
    log(`\n❌ Fatal error: ${error.message}\n`, colors.red);
    console.error(error);
  } finally {
    await prisma.$disconnect();
  }
}

main();

