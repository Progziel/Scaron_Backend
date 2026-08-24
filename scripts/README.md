# Device Deletion Script

## Overview
Safe script to delete **OFFLINE devices only** by serial number.

## Safety Features ✅
- ✅ **Only deletes OFFLINE devices** - Online devices are automatically skipped
- ✅ **Verification before deletion** - Shows device status, customer, and plant info
- ✅ **Requires confirmation** - Asks for user confirmation before deleting
- ✅ **Detailed logging** - Shows exactly what will be deleted and why
- ✅ **Error handling** - Continues even if individual deletions fail

---

## Usage

### Option 1: Run directly with Node.js
```bash
node scripts/deleteOfflineDevices.js
```

### Option 2: Run with npm script
First, add this to your `package.json` scripts section:
```json
"scripts": {
  "delete-offline-devices": "node scripts/deleteOfflineDevices.js"
}
```

Then run:
```bash
npm run delete-offline-devices
```

---

## What the Script Does

### Step 1: Check Device Status
For each serial number in the list:
1. Finds the device in the database
2. Gets the latest device status from `ThirdPartyDeviceData`
3. Shows device information:
   - Device Type (BATTERY/INVERTER)
   - Customer email
   - Plant name
   - Current status

### Step 2: Filter Devices
- **OFFLINE devices** → Will be deleted ✅
- **ONLINE devices** → Skipped (protected) ❌
- **FAULT devices** → Skipped ❌
- **STANDBY devices** → Skipped ❌
- **Devices not found** → Skipped ❌

### Step 3: Show Summary
Displays:
- Devices that will be deleted (OFFLINE only)
- Devices that will be skipped (with reasons)

### Step 4: Ask Confirmation
Prompts: `Are you sure you want to DELETE X OFFLINE device(s)? (yes/no):`

### Step 5: Delete Devices
- Deletes each confirmed OFFLINE device
- Shows progress for each deletion
- Cascade deletes related records automatically

### Step 6: Final Report
Shows:
- Successfully deleted devices
- Failed deletions (if any)

---

## Example Output

```
============================================================
   OFFLINE DEVICE DELETION SCRIPT
============================================================

Total devices to check: 4

Step 1: Checking device statuses...


Checking device: 112145454554PH
  Device Type: INVERTER
  Customer: user@example.com
  Plant: Test Plant
  Status: OFFLINE
  ✅ Device is OFFLINE - Will be deleted

Checking device: 6556565656556+6
  Device Type: INVERTER
  Customer: user@example.com
  Plant: Test Plant
  Status: ONLINE
  ❌ Device is ONLINE - SKIPPING (Only OFFLINE devices are deleted)

============================================================
   SUMMARY
============================================================

Devices to DELETE: 1
  - 112145454554PH (OFFLINE) - user@example.com

Devices SKIPPED: 1
  - 6556565656556+6: Device is ONLINE (not OFFLINE)

============================================================

⚠️  Are you sure you want to DELETE 1 OFFLINE device(s)? (yes/no): yes

============================================================
   DELETING DEVICES
============================================================

Deleting device: 112145454554PH...
  ✅ Successfully deleted 112145454554PH

============================================================
   FINAL RESULTS
============================================================

✅ Successfully deleted: 1 device(s)
  - 112145454554PH

✅ Script completed!
```

---

## Customizing Serial Numbers

To delete different devices, edit the `DEVICE_SERIAL_NUMBERS` array in the script:

```javascript
const DEVICE_SERIAL_NUMBERS = [
  "112145454554PH",
  "6556565656556+6",
  "M32547-192525D2P",
  "245445454525256",
  // Add more serial numbers here
];
```

---

## Current Serial Numbers (From Image)

The script is configured to check these devices:
1. `112145454554PH`
2. `6556565656556+6`
3. `M32547-192525D2P`
4. `245445454525256`

**Note:** The last digit of the 4th serial number might be cut off in the image. Please verify and update if needed.

---

## Safety Guarantees

### ✅ What the Script WILL Do:
- Delete devices that are **OFFLINE**
- Ask for confirmation before deletion
- Show detailed information about each device
- Skip devices that are not OFFLINE
- Handle errors gracefully

### ❌ What the Script WILL NOT Do:
- Delete ONLINE devices
- Delete devices without confirmation
- Delete devices with unknown status (without asking)
- Continue if you say "no" to confirmation

---

## Database Impact

When a device is deleted:
- ✅ `Device` record deleted
- ✅ Related `ThirdPartyDeviceData` records deleted (cascade)
- ✅ Other related records deleted (cascade)

**Note:** Cascade deletion is handled automatically by Prisma based on your schema.

---

## Troubleshooting

### No devices deleted?
Check:
1. Are the serial numbers correct?
2. Are the devices actually OFFLINE?
3. Do the devices exist in the database?

### Device status shows as "UNKNOWN"?
- The script will ask if you want to delete it anyway
- This happens when there's no data in `ThirdPartyDeviceData`

### "Device not found in database"?
- The serial number might be incorrect
- The device might have been already deleted
- Check the exact serial number in the database

---

## Running in Production

### Before running:
1. ✅ Backup your database
2. ✅ Verify serial numbers are correct
3. ✅ Make sure you have the correct environment variables
4. ✅ Test with a small batch first

### Command:
```bash
# Make sure you're in the correct environment
NODE_ENV=production node scripts/deleteOfflineDevices.js
```

---

## Modifying the Script

### To add more serial numbers:
Edit line ~15 in `deleteOfflineDevices.js`:
```javascript
const DEVICE_SERIAL_NUMBERS = [
  "112145454554PH",
  "YOUR_NEW_SN_HERE",
  // ...
];
```

### To delete devices with different status:
Edit line ~129 in `deleteOfflineDevices.js`:
```javascript
// Change from:
if (status === "OFFLINE") {

// To (example - delete FAULT devices):
if (status === "FAULT") {
```

**⚠️ Warning:** Be very careful when modifying deletion logic!

---

## Support

If you encounter issues:
1. Check the error message in the output
2. Verify your database connection
3. Check that Prisma is properly configured
4. Review the device data in the database

---

## Files

- `deleteOfflineDevices.js` - Main script (JavaScript)
- `deleteOfflineDevices.ts` - TypeScript version (if using ts-node)
- `README.md` - This file

