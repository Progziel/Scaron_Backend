export interface PlantInterface {
  name: string;
  capacity: number;
  region: string;
  latitude: number;
  longitude: number;
  tariff: number;
  plantType: "Grid" | "Grid_Meter" | "Hybrid";
  timeZone?: string | null;
  address: string;
  currency?: string;
  installationDate?: string;
  gridConnectionType?: string | null;
  gridConnectionDate?: string | null;
  notes?: string | null;
  imagesNotes?: string | null;
  plantImage?: string[];
  plantProfile: string;
  customerId: string;
  installerId: string;
  AutoID?: string;
}

export const deviceDetailFilter = (details: any) => {
  let mappedDetail: any = details?.detail ? { ...details.detail } : {};

  if (details?.detail) {
    if (mappedDetail.Currpac !== undefined) {
      mappedDetail["Inverter current power"] = mappedDetail.Currpac;
      delete mappedDetail.Currpac;
    }
    if (mappedDetail.Tntc !== undefined) {
      mappedDetail["Inverter temperature"] = mappedDetail.Tntc;
      delete mappedDetail.Tntc;
    }
    if (mappedDetail.MDSPVersion !== undefined) {
      mappedDetail["Inverter Master DSP version"] = mappedDetail.MDSPVersion;
      delete mappedDetail.MDSPVersion;
    }
    if (mappedDetail.SDSPVersion !== undefined) {
      mappedDetail["Inverter Slave DSP version"] = mappedDetail.SDSPVersion;
      delete mappedDetail.SDSPVersion;
    }
    if (mappedDetail.CSBVersion !== undefined) {
      mappedDetail["Inverter CSB version"] = mappedDetail.CSBVersion;
      delete mappedDetail.CSBVersion;
    }

    if (mappedDetail.ACDCInfo) {
      let mappedACDC: any = { ...mappedDetail.ACDCInfo };
      if (mappedACDC.Pac !== undefined) {
        mappedACDC["Output power"] = mappedACDC.Pac;
        delete mappedACDC.Pac;
      }
      if (mappedACDC.Vac !== undefined) {
        mappedACDC["Output voltage"] = mappedACDC.Vac;
        delete mappedACDC.Vac;
      }
      if (mappedACDC.Iac !== undefined) {
        mappedACDC["Output current"] = mappedACDC.Iac;
        delete mappedACDC.Iac;
      }
      if (mappedACDC.Fac !== undefined) {
        mappedACDC["Frequency"] = mappedACDC.Fac;
        delete mappedACDC.Fac;
      }
      if (mappedACDC.Pdc !== undefined) {
        mappedACDC["Input power"] = mappedACDC.Pdc;
        delete mappedACDC.Pdc;
      }
      if (mappedACDC.Vdc !== undefined) {
        mappedACDC["Input voltage"] = mappedACDC.Vdc;
        delete mappedACDC.Vdc;
      }
      if (mappedACDC.Idc !== undefined) {
        mappedACDC["Input current"] = mappedACDC.Idc; // Docs say Input voltage, but it is conceptually current. Will use Input current
        delete mappedACDC.Idc;
      }

      mappedDetail["Inverter ACDC data"] = mappedACDC;
      delete mappedDetail.ACDCInfo;
    }
  }

  let mappedHybridInfo: any = details?.hybridInfo
    ? { ...details.hybridInfo }
    : undefined;

  if (mappedHybridInfo) {
    // === Hybrid Inverter Map ===
    if (mappedHybridInfo.mode !== undefined) {
      mappedHybridInfo["flow mode"] = mappedHybridInfo.mode;
      delete mappedHybridInfo.mode;
    }
    if (mappedHybridInfo.Operatingmode !== undefined) {
      mappedHybridInfo["working mode"] = mappedHybridInfo.Operatingmode;
      delete mappedHybridInfo.Operatingmode;
    }
    if (mappedHybridInfo.Dailyself_userate !== undefined) {
      mappedHybridInfo["Self-consumption"] = mappedHybridInfo.Dailyself_userate;
      delete mappedHybridInfo.Dailyself_userate;
    }
    if (mappedHybridInfo.Dailyself_sufficiencyrate !== undefined) {
      mappedHybridInfo["Self-sufficiency"] =
        mappedHybridInfo.Dailyself_sufficiencyrate;
      delete mappedHybridInfo.Dailyself_sufficiencyrate;
    }
    if (mappedHybridInfo.capacity !== undefined) {
      mappedHybridInfo["Battery capacity"] = mappedHybridInfo.capacity;
      delete mappedHybridInfo.capacity;
    }
    if (mappedHybridInfo.BMS_version !== undefined) {
      mappedHybridInfo["BMS firmware version"] = mappedHybridInfo.BMS_version;
      delete mappedHybridInfo.BMS_version;
    }
    if (mappedHybridInfo.volt !== undefined) {
      mappedHybridInfo["Voltage"] = mappedHybridInfo.volt;
      delete mappedHybridInfo.volt;
    }
    if (mappedHybridInfo.cur !== undefined) {
      mappedHybridInfo["Current"] = mappedHybridInfo.cur;
      delete mappedHybridInfo.cur;
    }
    if (mappedHybridInfo.fromPbat !== undefined) {
      mappedHybridInfo["Discharging Power"] = mappedHybridInfo.fromPbat;
      delete mappedHybridInfo.fromPbat;
    }
    if (mappedHybridInfo.toPbat !== undefined) {
      mappedHybridInfo["Charging Power"] = mappedHybridInfo.toPbat;
      delete mappedHybridInfo.toPbat;
    }
    // SOC and SOH retain their keys, but re-assigning for clarity
    if (mappedHybridInfo.SOC !== undefined) {
      mappedHybridInfo["SOC"] = mappedHybridInfo.SOC;
    }
    if (mappedHybridInfo.SOH !== undefined) {
      mappedHybridInfo["SOH"] = mappedHybridInfo.SOH;
    }
    if (mappedHybridInfo.BMS_temp !== undefined) {
      mappedHybridInfo["Battery temperature"] = mappedHybridInfo.BMS_temp;
      delete mappedHybridInfo.BMS_temp;
    }
    if (mappedHybridInfo.Batterynum !== undefined) {
      mappedHybridInfo["Battery nums"] = mappedHybridInfo.Batterynum;
      delete mappedHybridInfo.Batterynum;
    }
    if (mappedHybridInfo.batChrg !== undefined) {
      mappedHybridInfo["Daily Charge Energy"] = mappedHybridInfo.batChrg;
      delete mappedHybridInfo.batChrg;
    }
    if (mappedHybridInfo.batDischrg !== undefined) {
      mappedHybridInfo["Daily Discharge Energy"] = mappedHybridInfo.batDischrg;
      delete mappedHybridInfo.batDischrg;
    }
    if (mappedHybridInfo.Etotal_batChrg !== undefined) {
      mappedHybridInfo["Total Charge Energy"] = mappedHybridInfo.Etotal_batChrg;
      delete mappedHybridInfo.Etotal_batChrg;
    }
    if (mappedHybridInfo.Etotal_batDischrg !== undefined) {
      mappedHybridInfo["Total Discharge Energy"] =
        mappedHybridInfo.Etotal_batDischrg;
      delete mappedHybridInfo.Etotal_batDischrg;
    }
  }

  let mappedHybridDetail: any = details?.hybridDetailInfo
    ? { ...details.hybridDetailInfo }
    : undefined;

  if (mappedHybridDetail) {
    if (mappedHybridDetail.Currpac !== undefined) {
      mappedHybridDetail["Inverter current power"] = mappedHybridDetail.Currpac;
      delete mappedHybridDetail.Currpac;
    }
    if (mappedHybridDetail.Tntc !== undefined) {
      mappedHybridDetail["Inverter temperature"] = mappedHybridDetail.Tntc;
      delete mappedHybridDetail.Tntc;
    }
    if (mappedHybridDetail.MDSPVersion !== undefined) {
      mappedHybridDetail["Inverter Master DSP version"] =
        mappedHybridDetail.MDSPVersion;
      delete mappedHybridDetail.MDSPVersion;
    }
    if (mappedHybridDetail.SDSPVersion !== undefined) {
      mappedHybridDetail["Inverter Slave DSP version"] =
        mappedHybridDetail.SDSPVersion;
      delete mappedHybridDetail.SDSPVersion;
    }
    if (mappedHybridDetail.DCDCVersion !== undefined) {
      mappedHybridDetail["Inverter DCDC version"] =
        mappedHybridDetail.DCDCVersion;
      delete mappedHybridDetail.DCDCVersion;
    }
    if (mappedHybridDetail.CSBVersion !== undefined) {
      mappedHybridDetail["Inverter CSB version"] =
        mappedHybridDetail.CSBVersion;
      delete mappedHybridDetail.CSBVersion;
    }

    if (mappedHybridDetail.gridVac !== undefined) {
      mappedHybridDetail["Grid voltage"] = mappedHybridDetail.gridVac;
      delete mappedHybridDetail.gridVac;
    }
    if (mappedHybridDetail.gridIac !== undefined) {
      mappedHybridDetail["Grid current"] = mappedHybridDetail.gridIac;
      delete mappedHybridDetail.gridIac;
    }
    if (mappedHybridDetail.gridFac !== undefined) {
      mappedHybridDetail["Grid frequency"] = mappedHybridDetail.gridFac;
      delete mappedHybridDetail.gridFac;
    }
    if (mappedHybridDetail.gridCurrpac !== undefined) {
      mappedHybridDetail["Grid power"] = mappedHybridDetail.gridCurrpac;
      delete mappedHybridDetail.gridCurrpac;
    }

    if (mappedHybridDetail.loadVac !== undefined) {
      mappedHybridDetail["Load voltage"] = mappedHybridDetail.loadVac;
      delete mappedHybridDetail.loadVac;
    }
    if (mappedHybridDetail.loadIac !== undefined) {
      mappedHybridDetail["Load current"] = mappedHybridDetail.loadIac;
      delete mappedHybridDetail.loadIac;
    }
    if (mappedHybridDetail.loadFac !== undefined) {
      mappedHybridDetail["Load frequency"] = mappedHybridDetail.loadFac;
      delete mappedHybridDetail.loadFac;
    }
    if (mappedHybridDetail.loadCurrpac !== undefined) {
      mappedHybridDetail["Load power"] = mappedHybridDetail.loadCurrpac;
      delete mappedHybridDetail.loadCurrpac;
    }

    if (mappedHybridDetail.epsVac !== undefined) {
      mappedHybridDetail["Eps voltage"] = mappedHybridDetail.epsVac;
      delete mappedHybridDetail.epsVac;
    }
    if (mappedHybridDetail.epsIac !== undefined) {
      mappedHybridDetail["Eps current"] = mappedHybridDetail.epsIac;
      delete mappedHybridDetail.epsIac;
    }
    if (mappedHybridDetail.epsFac !== undefined) {
      mappedHybridDetail["Eps frequency"] = mappedHybridDetail.epsFac;
      delete mappedHybridDetail.epsFac;
    }
    if (mappedHybridDetail.epsCurrpac !== undefined) {
      mappedHybridDetail["Eps power"] = mappedHybridDetail.epsCurrpac;
      delete mappedHybridDetail.epsCurrpac;
    }

    if (mappedHybridDetail.genVac !== undefined) {
      mappedHybridDetail["Gen voltage"] = mappedHybridDetail.genVac;
      delete mappedHybridDetail.genVac;
    }
    if (mappedHybridDetail.genIac !== undefined) {
      mappedHybridDetail["Gen current"] = mappedHybridDetail.genIac;
      delete mappedHybridDetail.genIac;
    }
    if (mappedHybridDetail.genFac !== undefined) {
      mappedHybridDetail["Gen frequency"] = mappedHybridDetail.genFac;
      delete mappedHybridDetail.genFac;
    }
    if (mappedHybridDetail.genCurrpac !== undefined) {
      mappedHybridDetail["Gen power"] = mappedHybridDetail.genCurrpac;
      delete mappedHybridDetail.genCurrpac;
    }

    if (mappedHybridDetail.coupleVac !== undefined) {
      mappedHybridDetail["Couple voltage"] = mappedHybridDetail.coupleVac;
      delete mappedHybridDetail.coupleVac;
    }
    if (mappedHybridDetail.coupleIac !== undefined) {
      mappedHybridDetail["Couple current"] = mappedHybridDetail.coupleIac;
      delete mappedHybridDetail.coupleIac;
    }
    if (mappedHybridDetail.coupleFac !== undefined) {
      mappedHybridDetail["Couple frequency"] = mappedHybridDetail.coupleFac;
      delete mappedHybridDetail.coupleFac;
    }
    if (mappedHybridDetail.coupleCurrpac !== undefined) {
      mappedHybridDetail["Couple power"] = mappedHybridDetail.coupleCurrpac;
      delete mappedHybridDetail.coupleCurrpac;
    }

    if (mappedHybridDetail.brand !== undefined) {
      mappedHybridDetail["Battery brand"] = mappedHybridDetail.brand;
      delete mappedHybridDetail.brand;
    }
    if (mappedHybridDetail.volt !== undefined) {
      mappedHybridDetail["Battery voltage"] = mappedHybridDetail.volt;
      delete mappedHybridDetail.volt;
    }
    if (mappedHybridDetail.cur !== undefined) {
      mappedHybridDetail["Battery current"] = mappedHybridDetail.cur;
      delete mappedHybridDetail.cur;
    }
    if (mappedHybridDetail.fromPbat !== undefined) {
      mappedHybridDetail["Battery discharg power"] =
        mappedHybridDetail.fromPbat;
      delete mappedHybridDetail.fromPbat;
    }
    if (mappedHybridDetail.toPbat !== undefined) {
      mappedHybridDetail["Battery charg power"] = mappedHybridDetail.toPbat;
      delete mappedHybridDetail.toPbat;
    }
    if (mappedHybridDetail.SOC !== undefined) {
      mappedHybridDetail["Battery SOC"] = mappedHybridDetail.SOC;
      delete mappedHybridDetail.SOC;
    }

    if (mappedHybridDetail.ACDCInfo) {
      let mappedACDC: any = { ...mappedHybridDetail.ACDCInfo };
      if (mappedACDC.Pac !== undefined) {
        mappedACDC["Output power"] = mappedACDC.Pac;
        delete mappedACDC.Pac;
      }
      if (mappedACDC.Vac !== undefined) {
        mappedACDC["Output voltage"] = mappedACDC.Vac;
        delete mappedACDC.Vac;
      }
      if (mappedACDC.Iac !== undefined) {
        mappedACDC["Output current"] = mappedACDC.Iac;
        delete mappedACDC.Iac;
      }
      if (mappedACDC.Fac !== undefined) {
        mappedACDC["Frequency"] = mappedACDC.Fac;
        delete mappedACDC.Fac;
      }
      if (mappedACDC.Pdc !== undefined) {
        mappedACDC["Input power"] = mappedACDC.Pdc;
        delete mappedACDC.Pdc;
      }
      if (mappedACDC.Vdc !== undefined) {
        mappedACDC["Input voltage"] = mappedACDC.Vdc;
        delete mappedACDC.Vdc;
      }
      if (mappedACDC.Idc !== undefined) {
        mappedACDC["Input current"] = mappedACDC.Idc;
        delete mappedACDC.Idc;
      }

      mappedHybridDetail["Inverter ACDC data"] = mappedACDC;
      delete mappedHybridDetail.ACDCInfo;
    }
  }

  return {
    deviceName: details?.GoodsName,
    plantName: details?.plant?.name,
    plantType: details?.plant?.plantType,
    plantLat: details?.plant?.location?.latitude,
    plantLong: details?.plant?.location?.longitude,
    plantRegion: details?.plant?.region,
    customerName: details?.customer?.fullName,
    customerPhone: details?.customer?.phoneNumber,
    customerEmail: details?.customer?.email,
    installerName: details?.plant?.installer?.fullName,
    installerPhone: details?.plant?.installer?.phoneNumber,
    installerEmail: details?.plant?.installer?.email,
    deviceType: details?.deviceType,
    sn: details?.sn,
    plantId: details?.plantId,
    customerId: details?.customerId,
    currentPower: details?.CurrPac || 0,
    AutoID: details?.AutoID || "0",
    status:
      details?.Light === 1
        ? "ONLINE"
        : details?.Light == 2
          ? "FAULT"
          : details?.Light == 3
            ? "STANDBY"
            : details?.Light == 4
              ? "OFFLINE"
              : "UNKNOWN",
    todayYield: details?.todayYield || "0 kWh",
    totalYield: details?.totalYield || "0 kWh",
    generationTime: details?.Htotal || "",
    detail: mappedDetail,
    hybridInfo: mappedHybridInfo,
    hybridDetailInfo: mappedHybridDetail,
    ...(details?.deviceType === "BATTERY" && {
      soc: details?.soc,
      soh: details?.soh,
      cycles: details?.cycles,
      highestAlarmLevel: details?.highestAlarmLevel,
      version: details?.version,
      cellVoltages: details?.cellVoltages,
      temperatures: details?.temperatures,
      mStatus: details?.mStatus,
      faultStatus: details?.faultStatus,
    }),
  };
};
