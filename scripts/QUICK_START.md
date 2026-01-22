# Quick Start - Delete Offline Devices

## 🚀 Run the Script

```bash
node scripts/deleteOfflineDevices.js
```

## ✅ What It Does

1. Checks if each device is **OFFLINE**
2. Shows you which devices will be deleted
3. Asks for confirmation
4. Deletes **only OFFLINE devices**

## 🛡️ Safety

- ✅ **ONLINE devices are NEVER deleted**
- ✅ **You must confirm** before deletion
- ✅ **Shows detailed info** before deleting

## 📝 Current Devices to Check

From your image:
```
112145454554PH
6556565656556+6
M32547-192525D2P
245445454525256
```

## 🔧 To Change Devices

Edit `scripts/deleteOfflineDevices.js`:

```javascript
// Line ~15
const DEVICE_SERIAL_NUMBERS = [
  "YOUR_SN_HERE",
  "ANOTHER_SN_HERE",
];
```

## ⚠️ Important

- **Backup your database first!**
- Only OFFLINE devices will be deleted
- ONLINE devices are automatically skipped

## 📋 Example Output

```
Checking device: 112145454554PH
  Status: OFFLINE
  ✅ Device is OFFLINE - Will be deleted

Checking device: 6556565656556+6
  Status: ONLINE
  ❌ Device is ONLINE - SKIPPING

Are you sure you want to DELETE 1 OFFLINE device(s)? (yes/no): yes

✅ Successfully deleted: 112145454554PH
```

## 🆘 Need Help?

See full documentation: `scripts/README.md`

