-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "user";

-- CreateEnum
CREATE TYPE "public"."DeviceType" AS ENUM ('BATTERY', 'INVERTER');

-- CreateEnum
CREATE TYPE "public"."DeviceStatus" AS ENUM ('ONLINE', 'OFFLINE', 'FAULT', 'STANDBY', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "public"."PlantType" AS ENUM ('Grid', 'Grid_Meter', 'Hybrid');

-- CreateEnum
CREATE TYPE "user"."Role" AS ENUM ('ADMIN', 'SUB_ADMIN', 'DISTRIBUTOR', 'INSTALLER', 'CUSTOMER');

-- CreateEnum
CREATE TYPE "user"."VerificationStatus" AS ENUM ('VERIFIED', 'NOT_VERIFIED');

-- CreateEnum
CREATE TYPE "user"."LogType" AS ENUM ('MODBUS_WRITE_REGISTERS', 'USER', 'DEVICE', 'PLANT', 'FIRMWARE', 'NOTIFICATION');

-- CreateTable
CREATE TABLE "public"."Device" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "customerId" TEXT NOT NULL,
    "plantId" TEXT NOT NULL,
    "sn" TEXT NOT NULL,
    "dsn" TEXT NOT NULL DEFAULT '',
    "deviceType" "public"."DeviceType" NOT NULL,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user"."Firmware" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "deviceType" "public"."DeviceType" NOT NULL,
    "url" TEXT NOT NULL,
    "releaseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releaseNote" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Firmware_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ThirdPartyDeviceData" (
    "id" SERIAL NOT NULL,
    "AutoID" TEXT NOT NULL,
    "sn" TEXT NOT NULL,
    "status" "public"."DeviceStatus" NOT NULL,
    "currentPower" DOUBLE PRECISION NOT NULL,
    "todayGeneration" DOUBLE PRECISION NOT NULL,
    "totalGeneration" DOUBLE PRECISION NOT NULL,
    "generationTime" DOUBLE PRECISION NOT NULL,
    "DataTime" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ThirdPartyDeviceData_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BatteryDailyData" (
    "id" SERIAL NOT NULL,
    "sn" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "chargeEnergy" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dischargeEnergy" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgSoc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "current" DOUBLE PRECISION DEFAULT 0,
    "voltage" DOUBLE PRECISION DEFAULT 0,
    "power" DOUBLE PRECISION DEFAULT 0,
    "rawData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BatteryDailyData_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Location" (
    "id" SERIAL NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Plant" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "customerId" TEXT NOT NULL,
    "installerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "plantType" "public"."PlantType" NOT NULL,
    "capacity" INTEGER NOT NULL,
    "region" TEXT NOT NULL,
    "locationId" INTEGER NOT NULL,
    "tariff" DOUBLE PRECISION NOT NULL,
    "timeZone" TEXT,
    "address" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "installationDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gridConnectionType" TEXT,
    "gridConnectionDate" TIMESTAMP(3),
    "notes" TEXT,
    "imagesNotes" TEXT,
    "plantProfile" TEXT,
    "AutoId" TEXT NOT NULL,

    CONSTRAINT "Plant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Media" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "file_url" TEXT NOT NULL,
    "plantId" TEXT NOT NULL,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user"."User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "phoneNumber" TEXT NOT NULL,
    "role" "user"."Role" NOT NULL,
    "IsActive" BOOLEAN NOT NULL DEFAULT true,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locationId" INTEGER,
    "fullName" TEXT NOT NULL,
    "address" TEXT,
    "fcmToken" TEXT,
    "imageUrl" TEXT,
    "TFA_enabled" BOOLEAN NOT NULL DEFAULT false,
    "language" TEXT NOT NULL,
    "allowPlantCreation" BOOLEAN NOT NULL DEFAULT true,
    "allowUserCreation" BOOLEAN NOT NULL DEFAULT true,
    "allowDeviceCreation" BOOLEAN NOT NULL DEFAULT true,
    "allowDeviceAlerts" BOOLEAN NOT NULL DEFAULT true,
    "allowFirmwareAlerts" BOOLEAN NOT NULL DEFAULT true,
    "allowLoginAlerts" BOOLEAN NOT NULL DEFAULT true,
    "parentId" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user"."UserVerification" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "resetOtp" INTEGER,
    "resetOtpExpiresAt" TIMESTAMP(3),
    "isEmailVerified" "user"."VerificationStatus" NOT NULL DEFAULT 'NOT_VERIFIED',
    "refreshToken" TEXT[],

    CONSTRAINT "UserVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user"."ActivityLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "logType" "user"."LogType" NOT NULL DEFAULT 'USER',
    "logData" JSONB,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user"."Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user"."ThirdPartyUserData" (
    "id" SERIAL NOT NULL,
    "MemberID" TEXT NOT NULL,
    "MemberStateCount" INTEGER[],
    "currentPower" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "todayGeneration" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalGeneration" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "Kwp" DOUBLE PRECISION,
    "CreateTime" TIMESTAMP(3),
    "Sign" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ThirdPartyUserData_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Device_sn_key" ON "public"."Device"("sn");

-- CreateIndex
CREATE UNIQUE INDEX "Firmware_version_key" ON "user"."Firmware"("version");

-- CreateIndex
CREATE INDEX "ThirdPartyDeviceData_AutoID_idx" ON "public"."ThirdPartyDeviceData"("AutoID");

-- CreateIndex
CREATE INDEX "ThirdPartyDeviceData_sn_idx" ON "public"."ThirdPartyDeviceData"("sn");

-- CreateIndex
CREATE INDEX "BatteryDailyData_sn_idx" ON "public"."BatteryDailyData"("sn");

-- CreateIndex
CREATE UNIQUE INDEX "BatteryDailyData_sn_date_key" ON "public"."BatteryDailyData"("sn", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Plant_name_key" ON "public"."Plant"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Plant_locationId_key" ON "public"."Plant"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "Plant_AutoId_key" ON "public"."Plant"("AutoId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "user"."User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_locationId_key" ON "user"."User"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "UserVerification_userId_key" ON "user"."UserVerification"("userId");

-- CreateIndex
CREATE INDEX "ThirdPartyUserData_MemberID_idx" ON "user"."ThirdPartyUserData"("MemberID");

-- CreateIndex
CREATE INDEX "ThirdPartyUserData_Sign_idx" ON "user"."ThirdPartyUserData"("Sign");

-- AddForeignKey
ALTER TABLE "public"."Device" ADD CONSTRAINT "Device_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "user"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Device" ADD CONSTRAINT "Device_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "public"."Plant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user"."Firmware" ADD CONSTRAINT "Firmware_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ThirdPartyDeviceData" ADD CONSTRAINT "ThirdPartyDeviceData_sn_fkey" FOREIGN KEY ("sn") REFERENCES "public"."Device"("sn") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BatteryDailyData" ADD CONSTRAINT "BatteryDailyData_sn_fkey" FOREIGN KEY ("sn") REFERENCES "public"."Device"("sn") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Plant" ADD CONSTRAINT "Plant_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "user"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Plant" ADD CONSTRAINT "Plant_installerId_fkey" FOREIGN KEY ("installerId") REFERENCES "user"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Plant" ADD CONSTRAINT "Plant_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "public"."Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Media" ADD CONSTRAINT "Media_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "public"."Plant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user"."User" ADD CONSTRAINT "User_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "public"."Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user"."User" ADD CONSTRAINT "User_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "user"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user"."UserVerification" ADD CONSTRAINT "UserVerification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user"."ActivityLog" ADD CONSTRAINT "ActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user"."Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user"."ThirdPartyUserData" ADD CONSTRAINT "ThirdPartyUserData_MemberID_fkey" FOREIGN KEY ("MemberID") REFERENCES "user"."User"("email") ON DELETE CASCADE ON UPDATE CASCADE;
