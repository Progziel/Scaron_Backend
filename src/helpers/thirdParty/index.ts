import axios, { AxiosResponse } from "axios";
import qs from "qs";
import FormData from "form-data";
import dotenv from "dotenv";
import { logger } from "../../utils";
import {
  checkPending,
  clearPending,
  formatWait,
  setPending,
} from "../../utils/modbus-pending";
dotenv.config();

interface ApiResponse {
  [key: string]: any;
}

// ✅ Config
const CLOUD_BASEURL = process.env.CLOUD_BASEURL as string;
const UZ_BASE_URL = "https://eu.uzenergy-portal.com"; // or https://www.uzenergy-portal.com

// Function to get operation signature
export const getOperationSignature = async (
  MemberID: string,
  Password: string,
): Promise<ApiResponse> => {
  const data = qs.stringify({
    MemberID: process.env.SERVICE_ACCOUNT_ID as string,
    Password: process.env.SERVICE_ACCOUNT_PASS as string,
  });

  const config = {
    method: "post",
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getOperationSign`,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    data: data,
  };
  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching operation signature:", error);
    throw error; // Re-throw the error to allow for handling upstream
  }
};

// New function to register monitor user
export const registerMonitorUser = async (
  MemberID: string,
  Password: string,
  Confirm: string,
): Promise<ApiResponse> => {
  // First, get the operation signature
  const signatureResponse = await getOperationSignature(
    process.env.SERVICE_ACCOUNT_ID as string,
    process.env.SERVICE_ACCOUNT_PASS as string,
  );
  const data = new FormData();
  data.append("OSSMemberID", process.env.SERVICE_ACCOUNT_ID as string);
  data.append("Sign", signatureResponse);
  data.append("MemberID", MemberID);
  data.append("Password", Password);
  data.append("Confirm", Confirm);

  const config = {
    method: "post",
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/registerMemberInfo`,
    headers: {
      ...data.getHeaders(), // Add the necessary FormData headers
    },
    data: data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error registering monitor user:", error);
    throw error; // Re-throw the error to allow for handling upstream
  }
};

export const getEndUserInfo = async (): Promise<ApiResponse> => {
  const signatureResponse = await getOperationSignature(
    process.env.SERVICE_ACCOUNT_ID as string,
    process.env.SERVICE_ACCOUNT_PASS as string,
  );

  const data = qs.stringify({
    MemberID: process.env.SERVICE_ACCOUNT_ID as string,
    Sign: signatureResponse,
  });

  const config = {
    method: "post",
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getEndUserInfo`,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    data: data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching end user info:", error);
    throw error;
  }
};

// Get plant List of a User
export const getGroupList = async (
  MemberID: string,
  Sign: string,
  inputValue: string = "", // optional or empty string by default
): Promise<ApiResponse> => {
  const data = qs.stringify({
    inputValue: inputValue,
    MemberID: MemberID,
    Sign: Sign,
  });

  const config = {
    method: "post",
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getGroupList`,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    data: data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching group list:", error);
    throw error;
  }
};

// Function to insert group info
export const insertGroupInfo = async (
  MemberID: string,
  GroupName: string,
  StartDate: string,
  PlantType: string,
  Kwp: string,
  Price: string,
  Lng: string,
  Lat: string,
  CurrencyUnit: string,
  Sign: string,
): Promise<ApiResponse> => {
  const data = qs.stringify({
    MemberID: process.env.MONITOR_ACCOUNT_ID as string,
    GroupName,
    StartDate,
    PlantType,
    Kwp,
    Price,
    Lng,
    Lat,
    CurrencyUnit,
    Sign,
  });

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/insertGroupInfo`,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error inserting group info:", error);
    throw error;
  }
};

// Function to get Sign (authentication signature)
export const getSign = async (
  MemberID: string,
  Password: string,
): Promise<ApiResponse> => {
  const data = qs.stringify({
    MemberID,
    Password,
  });
  // logger("data", MemberID, Password);
  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getSign`,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    // logger("response", response.data);
    return response.data;
  } catch (error) {
    console.error("Error fetching sign:", error);
    throw error;
  }
};

// Get Inverter List of a Plant
// Function to get group detail list
export const inverterListOfPlant = async (
  MemberID: string,
  GroupAutoID: string,
  Sign: string,
): Promise<ApiResponse> => {
  const data = new FormData();
  data.append("MemberID", MemberID);
  data.append("GroupAutoID", GroupAutoID);
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getGroupDetailList`,
    headers: {
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching group detail list:", error);
    throw error;
  }
};

// Get Inverter List of a Plant
// Function to get group detail list (using multipart/form-data)
export const InvertersOfPlant = async (
  MemberID: string,
  GroupAutoID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("MemberID", MemberID);
  data.append("GroupAutoID", GroupAutoID);
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getGroupDetailList`,
    headers: {
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching group detail list:", error);
    throw error;
  }
};

// Modify Plant Details
// Function to update group info
export const ModifyPlant = async (
  GroupName: string,
  MemberID: string,
  PlantType: string,
  Price: string,
  CurrencyUnit: string,
  Kwp: string,
  GroupAutoID: string,
  Lng: string,
  Lat: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("GroupName", GroupName);
  data.append("MemberID", MemberID);
  data.append("PlantType", PlantType);
  data.append("Price", Price);
  data.append("CurrencyUnit", CurrencyUnit);
  data.append("Kwp", Kwp);
  data.append("Sign", Sign);
  data.append("GroupAutoID", GroupAutoID);
  data.append("Lng", Lng);
  data.append("Lat", Lat);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/updateGroupInfo`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error updating group info:", error);
    throw error;
  }
};

// Add device in to Plant
// Function to insert inverter info
export const insertInverterInfo = async (
  MemberID: string,
  GroupAutoID: string,
  GoodsID: string,
): Promise<ApiResponse> => {
  console.log("============inside inverter inffooo========================");
  logger("\n\n\n Hitting Openapi/insertInverterInfo endpoint \n\n");
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("MemberID", MemberID);
  data.append("GroupAutoID", GroupAutoID);
  data.append("GoodsID", GoodsID);
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/insertInverterInfo`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    logger(config);
    logger("response Test Insert inverter", response.data);
    return response.data;
  } catch (error) {
    console.error("Error inserting inverter info:", error);
    throw error;
  }
};

// Power Station Add Datalogger
export const insertDatalogger = async (
  MemberID: string,
  GroupAutoID: string,
  DataloggerID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("MemberID", MemberID);
  data.append("GroupAutoID", GroupAutoID);
  data.append("DataloggerID", DataloggerID);
  data.append("Sign", Sign);

  console.log(
    "hahaha zd",
    "MemberID" + MemberID,
    "GroupAutoID" + GroupAutoID,
    "DataloggerID" + DataloggerID,
    "Sign" + Sign,
  );
  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/insertDatalogger`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    logger("insertDatalogger response", response.data);
    return response.data;
  } catch (error) {
    console.error("Error inserting datalogger:", error);
    throw error;
  }
};

// Get Device By Sn
// Function to get inverter detail
export const getDeviceBySN = async (
  GoodsID: string,
  MemberID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("GoodsID", GoodsID);
  data.append("MemberID", MemberID);
  data.append("Sign", Sign);
  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getInverterDetail`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching inverter detail:", error);
    throw error;
  }
};

export const getInverterDetailInfoBySN = async (
  GoodsID: string,
  MemberID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("GoodsID", GoodsID);
  data.append("MemberID", MemberID);
  data.append("Sign", Sign);
  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/inverterDetailInfo`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching inverter detail:", error);
    throw error;
  }
};

export const getHybridInfoBySN = async (
  GoodsID: string,
  MemberID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("GoodsID", GoodsID);
  data.append("MemberID", MemberID);
  data.append("Sign", Sign);
  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/hybridInfo`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching inverter detail:", error);
    throw error;
  }
};

export const getHybridDetailInfoBySN = async (
  GoodsID: string,
  MemberID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("GoodsID", GoodsID);
  data.append("MemberID", MemberID);
  data.append("Sign", Sign);
  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/hybridDetailInfo`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching inverter detail:", error);
    throw error;
  }
};

// Function to get hybrid detail info
export const getDataForGraph = async (
  GoodsID: string,
  MemberID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("GoodsID", GoodsID);
  data.append("MemberID", MemberID);
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/hybridDetailInfo`,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    // logger("response.data", response.data);
    return response.data;
  } catch (error) {
    console.error("Error fetching hybrid detail info:", error);
    throw error;
  }
};

// Get Alarms or Alerts  of a inverter
// Function to get log info
export const plantsAlertById = async (
  GroupAutoID: string,
  MemberID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  // logger("data \n", {GroupAutoID,MemberID,Sign});
  const data = new FormData();
  data.append("GroupAutoID", GroupAutoID);
  data.append("MemberID", MemberID);
  data.append("selectType", 1);
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getLogInfo`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching log info:", error);
    throw error;
  }
};

export const inverterAlertById = async (
  GroupAutoID: string,
  MemberID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  // logger("data \n", {GroupAutoID,MemberID,Sign});
  const data = new FormData();
  data.append("GroupAutoID", GroupAutoID);
  data.append("MemberID", MemberID);
  data.append("selectType", 2);
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getLogInfo`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching log info:", error);
    throw error;
  }
};

export async function getBatteryDeviceData(
  sn: string,
  date: string,
  pageNo = 1,
  pageSize = 10,
  sort = 1, // 1 -> Ascending, -1 -> Descending
) {
  const sign = process.env.UZ_SIGN || "";
  const headers = {
    "Content-Type": "application/json",
    "X-Uz-Sign": sign,
  };

  const url = `${UZ_BASE_URL}/boot/want/ots/search/${sn}/${date}?pageNo=${pageNo}&pageSize=${pageSize}&sort=${sort}`;

  try {
    const response = await axios.get(url, { headers });
    logger("✅ BatteriesFromTP:", response.data);
    return response.data;
  } catch (error: any) {
    logger(
      "❌ Error fetching battery data:",
      error.response?.data || error.message,
    );
  }
}

/**
 * UZ battery records arrive with inconsistent key casing — the provider
 * flips fields between UPPER_CASE and lower_case without notice
 * (e.g. "SOC_1" ⇄ "soc_1", "power" ⇄ "POWER"). The Flutter models expect the
 * exact casing documented in UZ_OpenApi (Low Voltage = UPPER_CASE,
 * High Voltage = camelCase), so we canonicalise every incoming key back to
 * the documented form. Only KEYS are corrected — values are passed through
 * untouched so the payload stays identical to what the frontend already parses.
 */
const UZ_CANONICAL_KEYS: string[] = [
  // Shared
  "sn",
  "time",
  // Low Voltage Battery
  "A_1",
  "BATT_SN",
  "CAP_1",
  "CH_TODAY",
  "CREATE_AT",
  "CYCLE_1",
  "DH_TODAY",
  "FAULT_1",
  "FAULT_2",
  "FAULT_3",
  "FAULT_4",
  "FAULT_5",
  "FAULT_6",
  "MAX_DOD",
  "M_A_TOTAL_1",
  "M_POWER_1",
  "M_SOC_1",
  "M_STATUS_1",
  "M_V_TOTAL_1",
  "POWER_1",
  "SOC_1",
  "SOH_1",
  "S_PROT_1",
  "T1",
  "T2",
  "T3",
  "T4",
  "T5",
  "T_ENV",
  "V_1",
  "V_2",
  "V_3",
  "V_4",
  "V_5",
  "V_6",
  "V_7",
  "V_8",
  "V_9",
  "V_10",
  "V_11",
  "V_12",
  "V_13",
  "V_14",
  "V_15",
  "V_16",
  "V_STATE_1",
  "V_STATE_2",
  "V_STATE_3",
  "V_STATE_4",
  "V_STATE_5",
  "V_STATE_6",
  "V_STATE_7",
  "V_STATE_8",
  "V_STATE_9",
  "V_STATE_10",
  "V_STATE_11",
  "V_STATE_12",
  "V_STATE_13",
  "V_STATE_14",
  "V_STATE_15",
  "V_STATE_16",
  "V_TOTAL_1",
  // High Voltage Battery
  "avgTemp",
  "batteryChg",
  "batteryDischg",
  "bcmuHardware",
  "bcmuSoftware",
  "bmuHardware",
  "bmuSoftware",
  "bootVer",
  "chgContactorStatus",
  "ctlBoxVer",
  "current",
  "cycleCount",
  "deviceType",
  "dischgRelayStatus",
  "faultStatus",
  "moduleStatus1",
  "pack",
  "power",
  "prechgRelayStatus",
  "soc",
  "soh",
  "voltage",
  "alarmLevel1",
  "alarmLevel2",
  "alarmLevel3",
  "highestAlarmLevel",
  // Nested "pack" object keys (High Voltage)
  "volt",
  "temp",
];

// lowercased key -> canonical documented key
const UZ_CANONICAL_LOOKUP: Record<string, string> = UZ_CANONICAL_KEYS.reduce(
  (acc, key) => {
    acc[key.toLowerCase()] = key;
    return acc;
  },
  {} as Record<string, string>,
);

/**
 * Recursively remaps a UZ record's keys to their documented canonical casing.
 * Unknown keys are preserved as-is so nothing UZ adds in future is dropped.
 */
export function normalizeBatteryRecord(record: any): any {
  if (Array.isArray(record)) {
    return record.map((item) => normalizeBatteryRecord(item));
  }
  if (record && typeof record === "object") {
    const normalized: Record<string, any> = {};
    for (const [key, value] of Object.entries(record)) {
      const canonicalKey = UZ_CANONICAL_LOOKUP[key.toLowerCase()] ?? key;
      // Recurse into nested objects/arrays (e.g. High Voltage "pack" array)
      normalized[canonicalKey] =
        value && typeof value === "object"
          ? normalizeBatteryRecord(value)
          : value;
    }
    return normalized;
  }
  return record;
}

/**
 * Fetches EVERY reading a battery logged on a given day by paging through all
 * result pages (UZ returns them paginated, so a single page can silently drop
 * the rest of the day's data). Records come back RAW (not normalized) in
 * chronological order (oldest → newest). Returns [] on failure / no data.
 */
export async function fetchAllBatteryDayRecords(
  sn: string,
  date: string,
  pageSize = 288, // proven-safe page size for the UZ API
  maxPages = 50, // runaway guard (=> up to 14,400 readings/day)
): Promise<any[]> {
  const SORT_ASC = 1; // ascending => oldest → newest

  // First page also reports how many pages the day spans.
  const first = await getBatteryDeviceData(sn, date, 1, pageSize, SORT_ASC);
  const firstRecords = first?.result?.records;
  if (!Array.isArray(firstRecords) || firstRecords.length === 0) return [];

  let all: any[] = [...firstRecords];
  // UZ's `result.pages` is unreliable (returns 0 / under-reports), so derive the
  // page count from `result.total`, which is accurate.
  const totalRecords = Number(first.result.total) || firstRecords.length;
  const totalPages = Math.min(
    Math.max(Math.ceil(totalRecords / pageSize), 1),
    maxPages,
  );

  if (totalPages > 1) {
    const remainingPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        getBatteryDeviceData(sn, date, i + 2, pageSize, SORT_ASC),
      ),
    );
    for (const page of remainingPages) {
      if (Array.isArray(page?.result?.records)) {
        all = all.concat(page.result.records);
      }
    }
  }

  return all;
}

// Function to delete group info
export const deletePlantThirdParty = async (
  MemberID: string,
  GroupAutoID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );

  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("MemberID", MemberID);
  data.append("GroupAutoID", GroupAutoID);
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/deleteGroupInfo`,
    headers: {
      "Content-Type": "multipart/form-data",
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error deleting group info:", error);
    throw error;
  }
};

/** ==================== MODBUS REGISTER READING ==================== */

/**
 * SOLARMAN BUSINESS — UI-MATCHED MODBUS REGISTER MAP
 * Sections named EXACTLY like the Solarman Business "Batch Command" left sidebar:
 *
 *   1. ON / OFF enable
 *   2. Basic Setting
 *   3. Regulation code
 *   4. Grid Parameter
 *   5. Inverter Parameter
 *   6. Power Limit Setting
 *   7. work mode
 *   8. Three-stage time-based control
 *   9. Battery Configuration
 *  10. GEN
 *  11. Six-stage time-based control  → ❌ NOT in protocol doc v1.3.3 (see SKIPPED list)
 *  12. Other Setting
 *
 * Only registers visible in the Solarman UI panels are included here.
 * Source: Senergy_Modbus_Protocol-V1_3_3.pdf + Paramètres_Solarman_Business.pdf screenshots
 */

const div = (k: number) => (v: number | string | null) =>
  v == null ? null : Number(v) / k;

const fHz = div(100); // 0.01 Hz → Hz
const fV = div(10); // 0.1 V → V
const fPct1000 = div(1000); // 0.001 → cosφ

/** High byte = hour, Low byte = minute → "HH:MM" */
const fHHMM = (v: number | string | null) =>
  v == null
    ? null
    : `${String((Number(v) >> 8) & 0xff).padStart(2, "0")}:${String(
        Number(v) & 0xff,
      ).padStart(2, "0")}`;

export type RegType = "U16" | "S16" | "U32" | "S32" | "string";

export interface ModbusRegisterMap {
  reg: string; // hex address without 0x, e.g. "5101"
  section: string; // EXACT Solarman UI sidebar section name
  field: string; // UI label (protocol name in note if different)
  type?: RegType;
  words?: number; // register count (U32 = 2)
  decode?: (v: number | string | null) => number | string | null;
  unit?: string;
  rw?: "R" | "RW";
  options?: Record<string, string>;
  range?: { min: number; max: number };
  note?: string;
}

/**
 * MODBUS REGISTER MAP
 * Maps register addresses to their corresponding fields with decoding functions
 */
// export const MODBUS_REGISTER_MAP: ModbusRegisterMap[] = [
//   // ───────────────────────────────────────
//   // Runtime Data
//   // ───────────────────────────────────────
//   {
//     reg: "0001",
//     section: "Runtime Data",
//     field: "PV1 Voltage",
//     decode: fV,
//     unit: "V",
//     rw: "R",
//   },
//   {
//     reg: "0002",
//     section: "Runtime Data",
//     field: "PV1 Current",
//     decode: div(10),
//     unit: "A",
//     rw: "R",
//   },
//   {
//     reg: "0003",
//     section: "Runtime Data",
//     field: "PV1 Power",
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "0005",
//     section: "Runtime Data",
//     field: "PV2 Voltage",
//     decode: fV,
//     unit: "V",
//     rw: "R",
//   },
//   {
//     reg: "0006",
//     section: "Runtime Data",
//     field: "PV2 Current",
//     decode: div(10),
//     unit: "A",
//     rw: "R",
//   },
//   {
//     reg: "0007",
//     section: "Runtime Data",
//     field: "PV2 Power",
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "000F",
//     section: "Runtime Data",
//     field: "Grid Voltage",
//     decode: fV,
//     unit: "V",
//     rw: "R",
//   },
//   {
//     reg: "0010",
//     section: "Runtime Data",
//     field: "Grid Current",
//     decode: div(10),
//     unit: "A",
//     rw: "R",
//   },
//   {
//     reg: "0011",
//     section: "Runtime Data",
//     field: "Grid Frequency",
//     decode: fHz,
//     unit: "Hz",
//     rw: "R",
//   },
//   {
//     reg: "0013",
//     section: "Runtime Data",
//     field: "Grid Power",
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "001B",
//     section: "Runtime Data",
//     field: "Battery Voltage",
//     decode: fV,
//     unit: "V",
//     rw: "R",
//   },
//   {
//     reg: "001C",
//     section: "Runtime Data",
//     field: "Battery Current",
//     decode: div(10),
//     unit: "A",
//     rw: "R",
//   },
//   {
//     reg: "001D",
//     section: "Runtime Data",
//     field: "Battery Power",
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "001E",
//     section: "Runtime Data",
//     field: "Battery SOC",
//     unit: "%",
//     rw: "R",
//     range: { min: 0, max: 100 },
//   },
//   {
//     reg: "0025",
//     section: "Runtime Data",
//     field: "Load Power",
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "003D",
//     section: "Runtime Data",
//     field: "Inverter Temperature",
//     decode: div(10),
//     unit: "°C",
//     rw: "R",
//   },
//   {
//     reg: "0054",
//     section: "Runtime Data",
//     field: "Total Energy (Today)",
//     decode: div(100),
//     unit: "kWh",
//     rw: "R",
//   },
//   {
//     reg: "0056",
//     section: "Runtime Data",
//     field: "Total Energy (Lifetime)",
//     decode: div(10),
//     unit: "kWh",
//     rw: "R",
//   },

//   // ───────────────────────────────────────
//   // Battery Settings
//   // ───────────────────────────────────────
//   {
//     reg: "2110",
//     section: "Battery Setting",
//     field: "Battery type",
//     unit: "enum",
//     rw: "RW",
//     options: {
//       "0": "Unavailable",
//       "1": "Lead-Acid battery",
//       "2": "PYLON Lithium-ion",
//       "3": "Dyness Lithium-ion",
//       "4": "Aobo Lithium-ion",
//       "5": "UZ Lithium-ion",
//       "10": "PYLON Force H1",
//       "130": "UZ-HV",
//       "133": "Dyness-HV",
//       // more types may exist in newer firmware
//     },
//   },
//   {
//     reg: "21B6",
//     section: "Battery Setting",
//     field: "Battery capacity",
//     unit: "Ah",
//     rw: "RW",
//     range: { min: 0, max: 65535 },
//   },
//   {
//     reg: "21B4",
//     section: "Battery Setting",
//     field: "Batt charge efficiency",
//     unit: "%",
//     rw: "RW",
//     range: { min: 0, max: 100 },
//   },
//   {
//     reg: "21BD",
//     section: "Battery Setting",
//     field: "Tempco",
//     unit: "mV/°C",
//     rw: "RW",
//     range: { min: 0, max: 5 },
//   },

//   // ───────────────────────────────────────
//   // Generator Settings
//   // ───────────────────────────────────────
//   {
//     reg: "2122",
//     section: "Generator Setting",
//     field: "GEN Port",
//     unit: "enum",
//     rw: "RW",
//     options: {
//       "0": "Disable",
//       "1": "Generator",
//       "2": "Smart Load",
//       "3": "Inverter Input",
//     },
//   },
//   {
//     reg: "2156",
//     section: "Generator Setting",
//     field: "Generator Dry force ON/OFF",
//     unit: "enum",
//     rw: "RW",
//     options: {
//       "0": "Auto",
//       "1": "On",
//       "2": "Off",
//     },
//   },
//   {
//     reg: "2157",
//     section: "Generator Setting",
//     field: "Start When SOC Below",
//     unit: "%",
//     rw: "RW",
//     range: { min: 0, max: 100 },
//   },
//   {
//     reg: "2158",
//     section: "Generator Setting",
//     field: "Stop When SOC Reaches",
//     unit: "%",
//     rw: "RW",
//     range: { min: 0, max: 100 },
//   },
//   {
//     reg: "2159",
//     section: "Generator Setting",
//     field: "Start Time (Manual Mode)",
//     unit: "time",
//     rw: "RW",
//     // usually encoded as HHMM (high byte hour, low byte minute)
//   },
//   {
//     reg: "215A",
//     section: "Generator Setting",
//     field: "Run Duration (Manual Start)",
//     unit: "min",
//     rw: "RW",
//     range: { min: 0, max: 65535 },
//   },
//   {
//     reg: "215B",
//     section: "Generator Setting",
//     field: "Power Output",
//     decode: div(10),
//     unit: "kW",
//     rw: "RW",
//   },
//   {
//     reg: "215C",
//     section: "Generator Setting",
//     field: "Voltage Output",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "215D",
//     section: "Generator Setting",
//     field: "Capacity",
//     decode: div(10),
//     unit: "kWh",
//     rw: "RW",
//   },
//   {
//     reg: "215E",
//     section: "Generator Setting",
//     field: "Frequency",
//     decode: fHz,
//     unit: "Hz",
//     rw: "RW",
//   },

//   // ───────────────────────────────────────
//   // Generator Runtime Data
//   // ───────────────────────────────────────
//   {
//     reg: "136A",
//     section: "Generator Runtime",
//     field: "L1 phase voltage",
//     decode: fV,
//     unit: "V",
//     rw: "R",
//   },
//   {
//     reg: "136B",
//     section: "Generator Runtime",
//     field: "L1 phase current",
//     decode: div(100),
//     unit: "A",
//     rw: "R",
//   },
//   {
//     reg: "136D",
//     section: "Generator Runtime",
//     field: "L1 phase power",
//     decode: (v) => (v as number) / 10, // corrected from fV → power is 0.1W
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "136F",
//     section: "Generator Runtime",
//     field: "L2 phase voltage",
//     decode: fV,
//     unit: "V",
//     rw: "R",
//   },
//   {
//     reg: "1370",
//     section: "Generator Runtime",
//     field: "L2 phase current",
//     decode: div(100),
//     unit: "A",
//     rw: "R",
//   },
//   {
//     reg: "1372",
//     section: "Generator Runtime",
//     field: "L2 phase power",
//     decode: (v) => (v as number) / 10,
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "1374",
//     section: "Generator Runtime",
//     field: "L3 phase voltage",
//     decode: fV,
//     unit: "V",
//     rw: "R",
//   },
//   {
//     reg: "1375",
//     section: "Generator Runtime",
//     field: "L3 phase current",
//     decode: div(100),
//     unit: "A",
//     rw: "R",
//   },
//   {
//     reg: "1377",
//     section: "Generator Runtime",
//     field: "L3 phase power",
//     decode: (v) => (v as number) / 10,
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "1379",
//     section: "Generator Runtime",
//     field: "Generator frequency",
//     decode: fHz,
//     unit: "Hz",
//     rw: "R",
//   },
//   {
//     reg: "137A",
//     section: "Generator Runtime",
//     field: "Generator today energy",
//     decode: div(100),
//     unit: "kWh",
//     rw: "R",
//   },
//   {
//     reg: "137C",
//     section: "Generator Runtime",
//     field: "Generator total energy",
//     decode: div(100),
//     unit: "kWh",
//     rw: "R",
//   },

//   // Generator Phase Sums
//   {
//     reg: "13C4",
//     section: "Generator Summary",
//     field: "Phase L1 watt sum",
//     decode: (v) => (v as number) / 10,
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "13C6",
//     section: "Generator Summary",
//     field: "Phase L2 watt sum",
//     decode: (v) => (v as number) / 10,
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "13C8",
//     section: "Generator Summary",
//     field: "Phase L3 watt sum",
//     decode: (v) => (v as number) / 10,
//     unit: "W",
//     rw: "R",
//   },
//   {
//     reg: "13CA",
//     section: "Generator Summary",
//     field: "Phase L1 apparent power sum",
//     decode: (v) => (v as number) / 10,
//     unit: "VA",
//     rw: "R",
//   },
//   {
//     reg: "13CC",
//     section: "Generator Summary",
//     field: "Phase L2 apparent power sum",
//     decode: (v) => (v as number) / 10,
//     unit: "VA",
//     rw: "R",
//   },
//   {
//     reg: "13CE",
//     section: "Generator Summary",
//     field: "Phase L3 apparent power sum",
//     decode: (v) => (v as number) / 10,
//     unit: "VA",
//     rw: "R",
//   },
//   {
//     reg: "13D0",
//     section: "Generator Summary",
//     field: "Generator today energy sum",
//     decode: div(100),
//     unit: "kWh",
//     rw: "R",
//   },
//   {
//     reg: "13D2",
//     section: "Generator Summary",
//     field: "Generator total energy sum",
//     decode: div(100),
//     unit: "kWh",
//     rw: "R",
//   },

//   // ───────────────────────────────────────
//   // Network Settings
//   // ───────────────────────────────────────
//   {
//     reg: "3060",
//     section: "Network Setting",
//     field: "SSID",
//     unit: "string",
//     rw: "RW",
//   },
//   {
//     reg: "3070",
//     section: "Network Setting",
//     field: "Wi-Fi password",
//     unit: "string",
//     rw: "RW",
//   },

//   // ───────────────────────────────────────
//   // Grid Settings / Protection
//   // ───────────────────────────────────────
//   {
//     reg: "5101",
//     section: "Grid Settings",
//     field: "Standard Code",
//     unit: "enum",
//     rw: "RW",
//     // Most common values from PDF appendix 4.6 (partial list)
//     options: {
//       "0": "VDE-AR-N 4105 (Germany)",
//       "1": "G98 (UK)",
//       "2": "G99 (UK)",
//       "15": "EN50549-1 Ireland",
//       "48": "EN50549-1 Ireland (alternative)",
//       // ... up to 89 possible values in firmware
//       "90": "Custom / Other",
//     },
//   },
//   {
//     reg: "5000",
//     section: "Grid Settings",
//     field: "First Connect Delay Time(s)",
//     unit: "s",
//     rw: "RW",
//     range: { min: 10, max: 600 },
//   },
//   {
//     reg: "5001",
//     section: "Grid Settings",
//     field: "Reconnect Delay Time (s)",
//     unit: "s",
//     rw: "RW",
//     range: { min: 10, max: 900 },
//   },
//   {
//     reg: "502E",
//     section: "Grid Settings",
//     field: "First Connect Power Gradient(%/min)",
//     unit: "%/min",
//     rw: "RW",
//     range: { min: 1, max: 100 },
//   },
//   {
//     reg: "5019",
//     section: "Grid Settings",
//     field: "Reconnect Power Gradient(%/min)",
//     unit: "%/min",
//     rw: "RW",
//     range: { min: 1, max: 100 },
//   },

//   // Level 1 Protection
//   {
//     reg: "5002",
//     section: "Grid Settings",
//     field: "Frequency High Loss Level_1(Hz)",
//     decode: fHz,
//     unit: "Hz",
//     rw: "RW",
//     // range depends on grid code (50 Hz: ~50.2–52.0, 60 Hz: ~60.2–62.0)
//   },
//   {
//     reg: "5003",
//     section: "Grid Settings",
//     field: "Frequency Low Loss Level_1(Hz)",
//     decode: fHz,
//     unit: "Hz",
//     rw: "RW",
//   },
//   {
//     reg: "5004",
//     section: "Grid Settings",
//     field: "Voltage High Loss Level_1(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "5005",
//     section: "Grid Settings",
//     field: "Voltage Low Loss Level_1(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "5006",
//     section: "Grid Settings",
//     field: "Frequency High Loss Time Level_1(ms)",
//     unit: "ms",
//     rw: "RW",
//   },
//   {
//     reg: "5007",
//     section: "Grid Settings",
//     field: "Frequency Low Loss Time Level_1(ms)",
//     unit: "ms",
//     rw: "RW",
//   },
//   {
//     reg: "5008",
//     section: "Grid Settings",
//     field: "Voltage High Loss Time Level_1(ms)",
//     unit: "ms",
//     rw: "RW",
//   },
//   {
//     reg: "5009",
//     section: "Grid Settings",
//     field: "Voltage Low Loss Time Level_1(ms)",
//     unit: "ms",
//     rw: "RW",
//   },

//   // Level 2 Protection (similar ranges, usually stricter)
//   {
//     reg: "500A",
//     section: "Grid Settings",
//     field: "Frequency High Loss Level_2(Hz)",
//     decode: fHz,
//     unit: "Hz",
//     rw: "RW",
//   },
//   {
//     reg: "500B",
//     section: "Grid Settings",
//     field: "Frequency Low Loss Level_2(Hz)",
//     decode: fHz,
//     unit: "Hz",
//     rw: "RW",
//   },
//   {
//     reg: "500C",
//     section: "Grid Settings",
//     field: "Voltage High Loss Level_2(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "500D",
//     section: "Grid Settings",
//     field: "Voltage Low Loss Level_2(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "500E",
//     section: "Grid Settings",
//     field: "Frequency High Loss Time Level_2(ms)",
//     unit: "ms",
//     rw: "RW",
//   },
//   {
//     reg: "500F",
//     section: "Grid Settings",
//     field: "Frequency Low Loss Time Level_2(ms)",
//     unit: "ms",
//     rw: "RW",
//   },
//   {
//     reg: "5010",
//     section: "Grid Settings",
//     field: "Voltage High Loss Time Level_2(ms)",
//     unit: "ms",
//     rw: "RW",
//   },
//   {
//     reg: "5011",
//     section: "Grid Settings",
//     field: "Voltage Low Loss Time Level_2(ms)",
//     unit: "ms",
//     rw: "RW",
//   },

//   // Grid Connection Limits
//   {
//     reg: "507B",
//     section: "Grid Settings",
//     field: "Grid First Connection Voltage Low Limit(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "507A",
//     section: "Grid Settings",
//     field: "Grid First Connection Voltage High Limit(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "5013",
//     section: "Grid Settings",
//     field: "Grid First Connection Frequency Low Limit(Hz)",
//     decode: fHz,
//     unit: "Hz",
//     rw: "RW",
//   },
//   {
//     reg: "5012",
//     section: "Grid Settings",
//     field: "Grid First Connection Frequency High Limit(Hz)",
//     decode: fHz,
//     unit: "Hz",
//     rw: "RW",
//   },
//   {
//     reg: "5028",
//     section: "Grid Settings",
//     field: "Grid Reconnection Voltage Low Limit(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "5027",
//     section: "Grid Settings",
//     field: "Grid Reconnection Voltage High Limit(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },

//   // Derating Toggles
//   {
//     reg: "5080",
//     section: "Grid Settings",
//     field: "Under Frequency Derating (toggle)",
//     unit: "bool",
//     rw: "RW",
//     options: {
//       "0": "Disabled",
//       "1": "Enabled",
//     },
//   },
//   {
//     reg: "501E",
//     section: "Grid Settings",
//     field: "Over Voltage Derating (toggle)",
//     unit: "V-derate point",
//     rw: "RW",
//     decode: fV,
//   },

//   // Feature Settings
//   {
//     reg: "5064",
//     section: "Feature Setting",
//     field: "HVRT Triggering Threshold(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "5063",
//     section: "Feature Setting",
//     field: "LVRT Triggering Threshold(V)",
//     decode: fV,
//     unit: "V",
//     rw: "RW",
//   },
//   {
//     reg: "5104",
//     section: "Feature Setting",
//     field: "Derated Power(%)",
//     unit: "%",
//     rw: "RW",
//     range: { min: 0, max: 110 },
//   },
//   {
//     reg: "510E",
//     section: "Feature Setting",
//     field: "Island Detection (toggle)",
//     unit: "bool",
//     rw: "RW",
//     options: {
//       "0": "Disabled",
//       "1": "Enabled",
//     },
//   },
//   {
//     reg: "5115",
//     section: "Feature Setting",
//     field: "Terminal Resistor (toggle)",
//     unit: "bool",
//     rw: "RW",
//     options: {
//       "0": "Disabled",
//       "1": "Enabled",
//     },
//   },

//   // Advanced Settings
//   {
//     reg: "3005",
//     section: "Advance Setting",
//     field: "Power control",
//     unit: "W derate set",
//     rw: "RW",
//   },
//   {
//     reg: "30B5",
//     section: "Advance Setting",
//     field: "Meter location",
//     unit: "enum",
//     rw: "RW",
//     options: {
//       "0": "CT on Grid (Meter on Grid)",
//       "1": "CT on Load (Meter on Load)",
//     },
//   },
//   {
//     reg: "30B9",
//     section: "Advance Setting",
//     field: "Maximum feed in grid power(W)",
//     unit: "W (U32)",
//     rw: "RW",
//   },
//   {
//     reg: "5033",
//     section: "Advance Setting",
//     field: "Reactive power control setting time (s)",
//     unit: "s",
//     rw: "RW",
//     range: { min: 0, max: 120 },
//   },
//   {
//     reg: "5030",
//     section: "Advance Setting",
//     field: "Reactive power control mode",
//     unit: "enum",
//     rw: "RW",
//     options: {
//       "0": "Pure active power",
//       "1": "cosφ = const.",
//       "2": "Q = const.",
//       "3": "cosφ(P)",
//       "4": "Q(U)",
//       "5": "AUTO P(U) (TW CNS15382)",
//       "9": "Q(P) Curve",
//       // other values may exist
//     },
//   },
//   {
//     reg: "5031",
//     section: "Advance Setting",
//     field: "cosφ",
//     unit: "×1000",
//     rw: "RW",
//     decode: div(1000),
//     range: { min: -1000, max: 1000 },
//   },
//   {
//     reg: "2100",
//     section: "Advance Setting",
//     field: "Hybrid work mode",
//     unit: "enum",
//     rw: "RW",
//     options: {
//       "0": "Self used mode",
//       "1": "Feed-in priority mode",
//       "2": "Reserved",
//       "3": "Back-up mode",
//     },
//   },
//   {
//     reg: "1A44",
//     section: "Advance Setting",
//     field: "Grid Voltage type (Nominal Voltage)",
//     unit: "V",
//     rw: "R",
//     decode: fV,
//   },
// ];

export const MODBUS_REGISTER_MAP: ModbusRegisterMap[] = [
  // ═══════════════════════════════════════════════════════
  // 1. ON / OFF enable
  // ═══════════════════════════════════════════════════════
  {
    reg: "6001",
    section: "ON / OFF enable",
    field: "ON / OFF enable",
    type: "U16",
    rw: "RW",
    options: { "0": "ON (power on)", "1": "OFF (shut down)" },
  },
  // ═══════════════════════════════════════════════════════
  // 2. Basic Setting
  // ═══════════════════════════════════════════════════════
  {
    reg: "5000",
    section: "Basic Setting",
    field: "First Connect Delay Time",
    type: "U16",
    unit: "s",
    rw: "RW",
    range: { min: 10, max: 600 },
    note: "UI shows 300s",
  },
  {
    reg: "5001",
    section: "Basic Setting",
    field: "Reconnect Delay Time",
    type: "U16",
    unit: "s",
    rw: "RW",
    range: { min: 10, max: 900 },
    note: "UI shows 300s",
  },
  {
    reg: "1A44",
    section: "Basic Setting",
    field: "Nominal voltage",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "R",
    note: "READ ONLY in protocol. UI shows 120V. Writable off-grid equivalent: 0x211D",
  },
  {
    reg: "1A45",
    section: "Basic Setting",
    field: "Nominal frequency",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "R",
    note: "READ ONLY in protocol. UI shows 60Hz. Writable off-grid equivalent: 0x211E",
  },
  {
    reg: "211D",
    section: "Basic Setting",
    field: "Nominal output voltage (writable, off-grid)",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    range: { min: 0, max: 9999 },
    note: "200/220/230/240. Likely what Solarman writes for 'Nominal voltage'",
  },
  {
    reg: "211E",
    section: "Basic Setting",
    field: "Nominal output frequency (writable, off-grid)",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    range: { min: 4000, max: 7000 },
    note: "50/60Hz",
  },
  // ═══════════════════════════════════════════════════════
  // 3. Regulation code
  // ═══════════════════════════════════════════════════════
  {
    reg: "5101",
    section: "Regulation code",
    field: "Regulation code",
    type: "U16",
    rw: "RW",
    range: { min: 0, max: 90 },
    note: "UI shows 'US (Americas IEEE1547)' = 18 (0x0012)",
    options: {
      "0": "0xFFFF Register Address",
      "1": "AU — AS/NZS 4777.2 Region B",
      "2": "DE — VDE 0126-1-1/A1",
      "3": "TW — TW GRID",
      "4": "DE — VDE-AR-N 4105:2011",
      "5": "JP — JETGR0002-1-2.0",
      "6": "IT — CEI 0-21",
      "7": "SE — EIFS-2",
      "8": "UK — G98 Type A",
      "9": "UL — UL1741 SA (US)",
      "10": "TH — PEA",
      "11": "SE — SWEDEN GRID 2007",
      "12": "NL — EN50549-1 2019",
      "13": "TH — MEA",
      "14": "CN — NB/T 32004",
      "15": "IN — IEC61727",
      "16": "AU — AS/NZS 4777.2 Region A",
      "17": "NZ — AS/NZS 4777.2 New Zealand",
      "18": "US — IEEE1547 (Americas)",
      "19": "UA — VDE-AR-N 4105",
      "20": "TW — CNS 15382:2018",
      "21": "DE — VDE0126-1-1/08.13",
      "22": "BR — ABNT NBR16149 2013",
      "23": "CZ — Czech EN 50160",
      "24": "UK — G99 Type A",
      "25": "PT — EN50549-1",
      "26": "ES — Spain RD1699 / RD413",
      "27": "ES — Spain RD661 / PO12.2",
      "28": "IT — CEI 0-21 ACEA",
      "29": "DE — VDE-AR-N 4105:2018",
      "30": "BR — IEC61727",
      "31": "EU — EN50549-1:2019",
      "32": "BE — C10/11 LV",
      "33": "PL — EN50438 2013",
      "34": "DE — VDE4110:2018",
      "35": "EU — EN50549-2:2019",
      "36": "IT — CEI 0-16",
      "37": "ZA — NRS097-2-1",
      "38": "GR — VDE0126_Continent",
      "39": "GR — VDE0126_Islands",
      "40": "JO — IRR-DCC MV",
      "41": "ES — UNE206007 / UNE206006",
      "42": "AU — AS/NZS 4777.2 Region C",
      "43": "UK — G99 Type B",
      "44": "JO — IRR-TIC",
      "45": "CZ — Czech EN50549-1",
      "46": "AT — TOR Type A",
      "47": "CY — Cyprus 2019",
      "48": "MX — IEEE1547:2014",
      "49": "CL — Chile BT",
      "50": "FR — UTE C15-712-1",
      "51": "CH — NA/EEA A2",
      "52": "CH — NA/EEA B2",
      "53": "FR — UTE C15-712-1 Island 50Hz",
      "54": "FR — UTE C15-712-1 Island 60Hz",
      "55": "FI — VJV Type A",
      "56": "FI — VJV Type B",
      "57": "NO — EN50549-1",
      "58": "PL — NC RFG Type A",
      "59": "PL — NC RFG Type B",
      "60": "BE — C10/11 MV",
      "61": "AT — TOR Type B",
      "62": "IL — IS 4777",
      "63": "DK1 — West Denmark Type A & B LV",
      "64": "DK1 — West Denmark Type B MV",
      "65": "DK2 — East Denmark Type A & B LV",
      "66": "DK2 — East Denmark Type B MV",
      "67": "CL — Chile MT HD",
      "68": "CL — Chile MT LD",
      "69": "ES — NTs_A_2_1_UNE217002/RD647",
      "70": "ES — NTs_B_2_1_UNE217002/RD647",
      "71": "AU — AS/NZS 4777.2 Vector",
      "72": "IRL — Ireland EN50549-1",
      "73": "UK — Northern Ireland G99 Type A - NI",
      "74": "ES — NTs_A_1_1_UNE217002_RD647",
      "75": "ES — NTs_B_1_1_UNE217002_RD647",
      "76": "KOR — SPS-SGSF-025-4-1972",
      "77": "UK — Northern Ireland G98 Type A - NI",
      "78": "UK — Northern Ireland G99 Type B - NI",
      "79": "RO — Romania EN50549-1",
      "80": "SRB — Serbia EN50549-1",
      "81": "BG — Bulgaria EN50549-1",
      "82": "BR — Ord.140/515",
      "83": "KOR — KS C 8565",
      "84": "FI — SFS-EN 50549-1",
      "85": "FI — SFS-EN 50549-2",
      "86": "GR — RFG Type A Main",
      "87": "GR — RFG Type A Islands",
      "88": "GR — RFG Type B Main",
      "89": "EE — Estonia EN50549-1",
      "90": "IT — CEI 0-16 TERNA",
    },
  },
  // ═══════════════════════════════════════════════════════
  // 4. Grid Parameter
  // ═══════════════════════════════════════════════════════
  {
    reg: "5002",
    section: "Grid Parameter",
    field: "Grid Frequency Upper Limit Level 1",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    note: "UI: 61.20Hz. 60Hz: [6001,6600], 50Hz: [5001,5500]",
  },
  {
    reg: "5003",
    section: "Grid Parameter",
    field: "Grid Frequency Lower Limit Level 1",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    note: "UI: 58.50Hz. 60Hz: [5500,5999], 50Hz: [4500,4999]",
  },
  {
    reg: "5004",
    section: "Grid Parameter",
    field: "Grid Voltage Upper Limit Level 1",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 132.0V. [1, 1.5] * nominal voltage",
  },
  {
    reg: "5005",
    section: "Grid Parameter",
    field: "Grid Voltage Lower Limit Level 1",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 105.6V. [0.1, 1] * nominal voltage",
  },
  {
    reg: "5006",
    section: "Grid Parameter",
    field: "Over frequency switch-off time Level 1",
    type: "U16",
    unit: "ms",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 37594ms",
  },
  {
    reg: "5007",
    section: "Grid Parameter",
    field: "Under frequency switch-off time Level 1",
    type: "U16",
    unit: "ms",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 37594ms",
  },
  {
    reg: "5008",
    section: "Grid Parameter",
    field: "Over voltage switch-off time Level 1",
    type: "U16",
    unit: "ms",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 13000ms",
  },
  {
    reg: "5009",
    section: "Grid Parameter",
    field: "Under voltage switch-off time Level 1",
    type: "U16",
    unit: "ms",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 21000ms",
  },
  {
    reg: "500A",
    section: "Grid Parameter",
    field: "Grid Frequency Upper Limit Level 2",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    note: "UI: 62.00Hz",
  },
  {
    reg: "500B",
    section: "Grid Parameter",
    field: "Grid Frequency Lower Limit Level 2",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    note: "UI: 56.50Hz",
  },
  {
    reg: "500C",
    section: "Grid Parameter",
    field: "Grid Voltage Upper Limit Level 2",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 144.0V",
  },
  {
    reg: "500D",
    section: "Grid Parameter",
    field: "Grid Voltage Lower Limit Level 2",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "[0, 1] * nominal voltage",
  },
  {
    reg: "500E",
    section: "Grid Parameter",
    field: "Over frequency switch-off time Level 2",
    type: "U16",
    unit: "ms",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 160ms",
  },
  {
    reg: "500F",
    section: "Grid Parameter",
    field: "Under frequency switch-off time Level 2",
    type: "U16",
    unit: "ms",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 160ms",
  },
  {
    reg: "5010",
    section: "Grid Parameter",
    field: "Over voltage switch-off time Level 2",
    type: "U16",
    unit: "ms",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 160ms",
  },
  {
    reg: "5011",
    section: "Grid Parameter",
    field: "Under voltage switch-off time Level 2",
    type: "U16",
    unit: "ms",
    rw: "RW",
    range: { min: 0, max: 65535 },
  },
  {
    reg: "5019",
    section: "Grid Parameter",
    field: "Reconnect soft output power percent",
    type: "U16",
    unit: "%/min",
    rw: "RW",
    range: { min: 1, max: 100 },
    note: "UI: 20 %/min",
  },
  {
    reg: "5029",
    section: "Grid Parameter",
    field: "First connect soft start output power percent",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 1, max: 100 },
    note: "UI: 20 %/min",
  },
  {
    reg: "507A",
    section: "Grid Parameter",
    field: "Grid First Connection Voltage High Limit",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 126.0V. [1, 1.5] * Vnom",
  },
  {
    reg: "507B",
    section: "Grid Parameter",
    field: "Grid First Connection Voltage Low Limit",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 110.0V. [0, 1] * Vnom",
  },
  {
    reg: "5078",
    section: "Grid Parameter",
    field: "Grid First Connection Frequency High Limit",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    note: "UI: 60.10Hz",
  },
  {
    reg: "5079",
    section: "Grid Parameter",
    field: "Grid First Connection Frequency Low Limit",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    note: "UI: 59.50Hz",
  },
  {
    reg: "5027",
    section: "Grid Parameter",
    field: "Grid Reconnection Voltage High Limit",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 126.0V. [1, 1.5] * Vnom",
  },
  {
    reg: "5028",
    section: "Grid Parameter",
    field: "Grid Reconnection Voltage Low Limit",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 110.0V. [0, 1] * Vnom",
  },
  {
    reg: "5012",
    section: "Grid Parameter",
    field: "Grid Reconnection Frequency High Limit",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    note: "UI: 60.10Hz. Protocol name: 'Grid Frequency High Level 1 back'",
  },
  {
    reg: "5013",
    section: "Grid Parameter",
    field: "Grid Reconnection Frequency Low Limit",
    type: "U16",
    decode: fHz,
    unit: "Hz",
    rw: "RW",
    note: "UI: 59.50Hz. Protocol name: 'Grid Frequency Low Level 1 back'",
  },
  // ═══════════════════════════════════════════════════════
  // 5. Inverter Parameter
  // ═══════════════════════════════════════════════════════
  {
    reg: "501B",
    section: "Inverter Parameter",
    field: "Insulation resistance",
    type: "U16",
    unit: "kΩ",
    rw: "RW",
    range: { min: 10, max: 5000 },
    note: "UI: 100 kΩ",
  },
  {
    reg: "5031",
    section: "Inverter Parameter",
    field: "Power factor",
    type: "S16",
    decode: fPct1000,
    unit: "cosφ",
    rw: "RW",
    note: "UI: 1.000. [-1000,-800] ∪ [800,1000] ×0.001",
  },
  {
    reg: "5104",
    section: "Inverter Parameter",
    field: "Maximum active power",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 110 },
    note: "UI: 110%. Protocol name: 'Derating Watt Percent'",
  },
  {
    reg: "510E",
    section: "Inverter Parameter",
    field: "Islanding detection",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Enable",
  },
  {
    reg: "5115",
    section: "Inverter Parameter",
    field: "Terminal resistor",
    type: "U16",
    rw: "RW",
    options: { "0": "Open (Disable)", "1": "Close (Enable)" },
    note: "UI: Disable. 3-phase only. Protocol name: 'Adjust Resistance'",
  },
  {
    reg: "5117",
    section: "Inverter Parameter",
    field: "Insulation resistor detection",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Disable",
  },
  {
    reg: "5118",
    section: "Inverter Parameter",
    field: "Ground current detection",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Disable",
  },
  {
    reg: "5017",
    section: "Inverter Parameter",
    field: "Set overfrequency and overload enable (LFSM-O)",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "⚠ Tentative mapping — protocol name 'Over Frequency Derating Function (LFSM-O)'. Verify with read test",
  },
  {
    reg: "5080",
    section: "Inverter Parameter",
    field: "Under frequency Function (LFSM-U)",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Disable",
  },
  {
    reg: "511D",
    section: "Inverter Parameter",
    field: "Grid high voltage load de-rating function",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Disable. Relation with 0x501E",
  },
  {
    reg: "5112",
    section: "Inverter Parameter",
    field: "Grid fault ride through function",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Enable. 3-phase only. Protocol name: 'Low voltage through detection'",
  },
  {
    reg: "5064",
    section: "Inverter Parameter",
    field: "HVRT Triggering Threshold",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 132.0V. [1.1, 1.5] * Vnom",
  },
  {
    reg: "5063",
    section: "Inverter Parameter",
    field: "LVRT Triggering Threshold",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    note: "UI: 105.6V. [0.1, 0.9] * Vnom",
  },
  // ═══════════════════════════════════════════════════════
  // 6. Power Limit Setting
  // ═══════════════════════════════════════════════════════
  {
    reg: "30B0",
    section: "Power Limit Setting",
    field: "Digital meter modbus address",
    type: "U16",
    rw: "RW",
    range: { min: 1, max: 255 },
    note: "UI: 1 (default)",
  },
  {
    reg: "30B2",
    section: "Power Limit Setting",
    field: "Digital meter power direction",
    type: "U16",
    rw: "RW",
    options: {
      "0": "From the grid side to the inverter",
      "1": "From the inverter to the grid",
    },
    note: "Protocol name: 'Power flow direction'",
  },
  {
    reg: "30B3",
    section: "Power Limit Setting",
    field: "Power limit function",
    type: "U16",
    rw: "RW",
    options: {
      "0": "Disable",
      "1": "Power limit by external device",
      "2": "Power limit by PVI external CT sensor",
      "3": "Power limit by digital meter",
    },
    note: "UI: 'Power limit by PVI external CT sensor' = 2",
  },
  {
    reg: "30B5",
    section: "Power Limit Setting",
    field: "CT position",
    type: "U16",
    rw: "RW",
    options: {
      "0": "CT on Grid (Meter on Grid)",
      "1": "CT on Load (Meter on Load)",
    },
    note: "UI: CT on Grid",
  },
  {
    reg: "30B9",
    section: "Power Limit Setting",
    field: "Maximum feed in to grid power",
    type: "U32",
    words: 2,
    unit: "W",
    rw: "RW",
    note: "UI: 10000W. [0, Pnom]",
  },
  {
    reg: "2125",
    section: "Power Limit Setting",
    field: "Power grid maximum allowable consumption",
    type: "U16",
    unit: "W",
    rw: "RW",
    range: { min: 0, max: 9000 },
    note: "UI: 100W. Protocol name: 'Maximum Input power from Grid'",
  },
  {
    reg: "211D",
    section: "Power Limit Setting",
    field: "Nominal output voltage",
    type: "U16",
    decode: fV,
    unit: "V",
    rw: "RW",
    range: { min: 0, max: 9999 },
    note: "UI: 120V dropdown. Same register as Basic Setting entry",
  },
  // ═══════════════════════════════════════════════════════
  // 7. work mode
  // ═══════════════════════════════════════════════════════
  {
    reg: "2100",
    section: "work mode",
    field: "work mode",
    type: "U16",
    rw: "RW",
    options: {
      "0": "Self used mode",
      "1": "Feed-in priority mode",
      "2": "Reserved",
      "3": "Back-up mode",
    },
    note: "UI: Self used mode",
  },
  // ═══════════════════════════════════════════════════════
  // 8. Three-stage time-based control
  // ═══════════════════════════════════════════════════════
  {
    reg: "214C",
    section: "Three-stage time-based control",
    field: "Time-based control Enable",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Disable",
  },
  {
    reg: "2124",
    section: "Three-stage time-based control",
    field: "Capacity Mode",
    type: "U16",
    rw: "RW",
    options: { "0": "SOC (%)", "1": "Battery voltage (V)" },
    note: "UI: SOC(%). Shared with Battery Configuration panel",
  },
  // ── Stage 1 ──
  {
    reg: "2101",
    section: "Three-stage time-based control",
    field: "Once/weekly 1",
    type: "U16",
    rw: "RW",
    options: { "0": "Once", "1": "Every day" },
    note: "UI: Once",
  },
  {
    reg: "2102",
    section: "Three-stage time-based control",
    field: "Charge start time 1",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
    note: "HiByte=Hour[0,23], LoByte=Min[0,59]. UI: 00:00",
  },
  {
    reg: "2103",
    section: "Three-stage time-based control",
    field: "Charge end time 1",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "2168",
    section: "Three-stage time-based control",
    field: "Charge power in time 1 (High Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
    note: "UI: 10000W. [0, Pnom]. Write High+Low pair 0x2168/0x2169",
  },
  {
    reg: "2169",
    section: "Three-stage time-based control",
    field: "Charge power in time 1 (Low Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "216A",
    section: "Three-stage time-based control",
    field: "Charge end SOC in time 1",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 100%",
  },
  {
    reg: "2104",
    section: "Three-stage time-based control",
    field: "Discharge start time 1",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "2105",
    section: "Three-stage time-based control",
    field: "Discharge end time 1",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "216C",
    section: "Three-stage time-based control",
    field: "Discharge power in time 1 (High Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
    note: "UI: 10000W",
  },
  {
    reg: "216D",
    section: "Three-stage time-based control",
    field: "Discharge power in time 1 (Low Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "216E",
    section: "Three-stage time-based control",
    field: "Discharge end SOC in time 1",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 10%",
  },
  // ── Stage 2 ──
  {
    reg: "2106",
    section: "Three-stage time-based control",
    field: "Once/weekly 2",
    type: "U16",
    rw: "RW",
    options: { "0": "Once", "1": "Every day" },
  },
  {
    reg: "2107",
    section: "Three-stage time-based control",
    field: "Charge start time 2",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "2108",
    section: "Three-stage time-based control",
    field: "Charge end time 2",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "2170",
    section: "Three-stage time-based control",
    field: "Charge power in time 2 (High Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "2171",
    section: "Three-stage time-based control",
    field: "Charge power in time 2 (Low Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "2172",
    section: "Three-stage time-based control",
    field: "Charge end SOC in time 2",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
  },
  {
    reg: "2109",
    section: "Three-stage time-based control",
    field: "Discharge start time 2",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "210A",
    section: "Three-stage time-based control",
    field: "Discharge end time 2",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "2174",
    section: "Three-stage time-based control",
    field: "Discharge power in time 2 (High Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "2175",
    section: "Three-stage time-based control",
    field: "Discharge power in time 2 (Low Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "2176",
    section: "Three-stage time-based control",
    field: "Discharge end SOC in time 2",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
  },
  // ── Stage 3 ──
  {
    reg: "210B",
    section: "Three-stage time-based control",
    field: "Once/weekly 3",
    type: "U16",
    rw: "RW",
    options: { "0": "Once", "1": "Every day" },
  },
  {
    reg: "210C",
    section: "Three-stage time-based control",
    field: "Charge start time 3",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "210D",
    section: "Three-stage time-based control",
    field: "Charge end time 3",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "2178",
    section: "Three-stage time-based control",
    field: "Charge power in time 3 (High Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "2179",
    section: "Three-stage time-based control",
    field: "Charge power in time 3 (Low Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "217A",
    section: "Three-stage time-based control",
    field: "Charge end SOC in time 3",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
  },
  {
    reg: "210E",
    section: "Three-stage time-based control",
    field: "Discharge start time 3",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "210F",
    section: "Three-stage time-based control",
    field: "Discharge end time 3",
    type: "U16",
    decode: fHHMM,
    unit: "HH:MM",
    rw: "RW",
  },
  {
    reg: "217C",
    section: "Three-stage time-based control",
    field: "Discharge power in time 3 (High Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "217D",
    section: "Three-stage time-based control",
    field: "Discharge power in time 3 (Low Word)",
    type: "U16",
    unit: "W",
    rw: "RW",
  },
  {
    reg: "217E",
    section: "Three-stage time-based control",
    field: "Discharge end SOC in time 3",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
  },
  // ═══════════════════════════════════════════════════════
  // 9. Battery Configuration
  // ═══════════════════════════════════════════════════════
  {
    reg: "2124",
    section: "Battery Configuration",
    field: "Capacity Mode",
    type: "U16",
    rw: "RW",
    options: { "0": "SOC (%)", "1": "Battery voltage (V)" },
    note: "UI: SOC(%)",
  },
  {
    reg: "2110",
    section: "Battery Configuration",
    field: "Battery selection",
    type: "U16",
    rw: "RW",
    range: { min: 0, max: 133 },
    options: {
      "0": "Unavailable",
      "1": "Lead-Acid battery",
      "2": "PYLON Lithium-ion",
      "3": "Dyness Lithium-ion",
      "4": "Aobo Lithium-ion",
      "5": "UZ Lithium-ion",
      "10": "PYLON Force H1",
      "22": "Midea battery",
      "130": "UZ-HV",
      "133": "Dyness-HV",
    },
  },
  {
    reg: "2119",
    section: "Battery Configuration",
    field: "Capacity of charge end (%)",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 100%",
  },
  {
    reg: "211B",
    section: "Battery Configuration",
    field: "Capacity of discharge end (%)",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 20%",
  },
  {
    reg: "211F",
    section: "Battery Configuration",
    field: "Off-grid start-up battery capacity (%)",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 10%",
  },
  {
    reg: "2144",
    section: "Battery Configuration",
    field: "Force Charge Start SOC (%)",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 10%",
  },
  {
    reg: "2145",
    section: "Battery Configuration",
    field: "Force Charge End SOC (%)",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 15%",
  },
  {
    reg: "2117",
    section: "Battery Configuration",
    field: "Capacity of grid charge end (%)",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 100%",
  },
  // ═══════════════════════════════════════════════════════
  // 10. GEN
  // ═══════════════════════════════════════════════════════
  {
    reg: "2122",
    section: "GEN",
    field: "GEN Port",
    type: "U16",
    rw: "RW",
    options: {
      "0": "Disable",
      "1": "Generator Input",
      "2": "Smart Load",
      "3": "Inverter Input",
    },
    note: "UI: Generator Input",
  },
  {
    reg: "2126",
    section: "GEN",
    field: "Maximum GEN charge power (W) (Low word)",
    type: "U16",
    unit: "W",
    rw: "RW",
    range: { min: 0, max: 6000 },
    note: "UI: 8000W shown (doc range [0,6000] — firmware may allow more)",
  },
  {
    reg: "2127",
    section: "GEN",
    field: "Maximum input power from Generator (Low word)",
    type: "U16",
    unit: "W",
    rw: "RW",
    range: { min: 0, max: 9000 },
    note: "UI: 8000W",
  },
  {
    reg: "2129",
    section: "GEN",
    field: "Generator start SOC (%)",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 60%",
  },
  {
    reg: "212A",
    section: "GEN",
    field: "Generator end SOC (%)",
    type: "U16",
    unit: "%",
    rw: "RW",
    range: { min: 0, max: 100 },
    note: "UI: 80%",
  },
  {
    reg: "2136",
    section: "GEN",
    field: "Generator Max Runtime (Min)",
    type: "U16",
    unit: "min",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 0",
  },
  {
    reg: "2137",
    section: "GEN",
    field: "Generator Down time (Min)",
    type: "U16",
    unit: "min",
    rw: "RW",
    range: { min: 0, max: 65535 },
    note: "UI: 0",
  },
  {
    reg: "2151",
    section: "GEN",
    field: "Generator Run Cycle",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Weekly cycle", "2": "Month cycle" },
    note: "UI: Disable",
  },
  {
    reg: "2156",
    section: "GEN",
    field: "Generator Dry force ON/OFF",
    type: "U16",
    rw: "RW",
    options: { "0": "Auto", "1": "On", "2": "Off" },
    note: "UI: On",
  },
  {
    reg: "218A",
    section: "GEN",
    field: "GEN peak shaving function",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Disable",
  },
  // ═══════════════════════════════════════════════════════
  // 11. Six-stage time-based control
  // ═══════════════════════════════════════════════════════
  // ❌ NO MATCHING REGISTERS in Modbus Protocol v1.3.3.
  // UI fields (Time-based control 1–6, Cycle, Operating day Sun–Mon checkboxes,
  // Once control date, per-stage Charge/Discharge start-end time + power) are
  // NOT defined in this protocol version. Only three-stage (0x2101–0x210F,
  // 0x2168–0x217F) exists. Needs a newer protocol doc / vendor extension.

  // ═══════════════════════════════════════════════════════
  // 12. Other Setting
  // ═══════════════════════════════════════════════════════
  {
    reg: "2143",
    section: "Other Setting",
    field: "Parallel Mode function",
    type: "U16",
    rw: "RW",
    options: { "0": "Disable", "1": "Enable" },
    note: "UI: Disable",
  },
];
/** Get unique list of all register addresses */
const getRegisterList = (): string[] => {
  return [...new Set(MODBUS_REGISTER_MAP.map((m) => m.reg))];
};

export const initiateRemoteParameterRead = async (
  GoodsID: string,
  MemberID: string,
  registerList: string[],
  callbackUrl: string,
): Promise<{ status: string }> => {
  const Sign = await getSign(
    MemberID,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );

  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = new FormData();
  data.append("GoodsID", GoodsID);
  data.append("MemberID", MemberID);
  data.append("ModbusArr", JSON.stringify(registerList));
  data.append("url", callbackUrl); // Callback URL for results
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/readRemoteSetting`,
    headers: {
      ...data.getHeaders(),
    },
    data,
    timeout: 30000,
  };

  try {
    const response: AxiosResponse<{ status: string }> =
      await axios.request(config);

    console.log("📤 Remote Read Command Sent:", {
      GoodsID,
      MemberID,
      RegistersRequested: registerList.length,
      CallbackURL: callbackUrl,
      Status: response.data.status,
    });

    return response.data;
  } catch (error: any) {
    console.error(
      "Error initiating remote parameter read:",
      error?.response?.data || error.message,
    );
    throw error;
  }
};

/**
 * Read Modbus registers from inverter
 * @param GoodsID - Serial number of the inverter
 * @param MemberID - Member ID for authentication
 * @param registerList - Optional custom list of registers to read (default: all from MAP)
 * @returns Grouped register data with decoded values
 */
export const readInverterModbusRegisters = async (
  GoodsID: string,
  MemberID: string,
  registerList: string[],
): Promise<ApiResponse> => {
  const Sign = await getSign(
    MemberID,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const regs = registerList.length ? registerList : getRegisterList();

  const data = new FormData();
  data.append("MemberID", process.env.MONITOR_ACCOUNT_ID as string);
  data.append("GoodsID", GoodsID);
  data.append("ModbusArr", JSON.stringify(regs));
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getInverterSeting`,
    headers: {
      ...data.getHeaders(),
    },
    data,
    timeout: 30000,
  };

  try {
    const response: AxiosResponse<any[]> = await axios.request(config);

    let rows: any[] = [];
    const rawData = response.data;

    if (Array.isArray(rawData)) {
      rows = rawData;
    } else if (typeof rawData === "object" && rawData !== null) {
      rows = [rawData];
    } else {
      rows = [];
    }

    // Build raw register map from response
    const rawMap: Record<string, number | string | null> = {};

    for (const r of rows) {
      // Check if response format is { "Modbus": "5002", "Value": "5150" }
      if (r.Modbus || r.modbus) {
        const key = String(r.Modbus ?? r.modbus ?? "")
          .replace(/^0x/i, "")
          .toUpperCase();
        rawMap[key] = r.Value ?? r.value ?? null;
      }
      // Check if response format is { "5002": "5150", "5004": "2640" }
      else {
        for (const [regKey, regValue] of Object.entries(r)) {
          const normalizedKey = regKey.replace(/^0x/i, "").toUpperCase();
          rawMap[normalizedKey] = regValue as any;
        }
      }
    }

    // Build grouped and normalized payload
    const grouped: Record<string, any> = {};
    for (const m of MODBUS_REGISTER_MAP) {
      const rawVal = rawMap[m.reg.toUpperCase()] ?? null;
      let pretty = m.decode
        ? m.decode(Number(rawVal))
        : rawVal === null
          ? null
          : Number(rawVal);

      // Map enum values if options exist
      if (pretty !== null && m.options) {
        const strVal = String(pretty);
        if (m.options[strVal]) {
          pretty = m.options[strVal];
        }
      }

      if (!grouped[m.section]) {
        grouped[m.section] = {};
      }

      grouped[m.section][m.field] = {
        value: pretty,
        unit: m.unit ?? "",
        reg: m.reg,
        rw: m.rw ?? "RW",
        raw: rawVal,
        options: m.options,
        range: m.range,
      };
    }

    return {
      serial: GoodsID,
      // registersRequested: regsToRead,
      data: grouped,
      // raw: rawMap,
    };
  } catch (error: any) {
    logger(
      "❌ Error fetching inverter settings:",
      error?.response?.data || error.message,
    );
    throw error;
  }
};

/**
 * Write Modbus registers to inverter
 * @param GoodsID - Serial number of the inverter
 * @param MemberID - Member ID for authentication
 * @param registerValues - Object with register addresses as keys and values to write
 * @param callbackUrl - Optional callback URL for command result (defaults to configured URL)
 * @returns API response (command is sent, result comes via callback)
 */
export const writeInverterModbusRegisters = async (
  GoodsID: string,
  registerValues: Record<string, string | number>,
): Promise<ApiResponse> => {
  // ── GUARD: is a previous command still in flight for this device? ──
  const blocked = checkPending(GoodsID);
  if (blocked) {
    logger(
      `⛔ Write rejected for ${GoodsID} — previous command [${blocked.cmd.registers.join(", ")}] still pending`,
    );
    return {
      status: false,
      code: "COMMAND_PENDING",
      message: `Inverter busy — previous command still running. Retry in ${formatWait(blocked.waitSec)}.`,
      pendingRegisters: blocked.cmd.registers,
      retryAfterSec: blocked.waitSec,
    };
  }

  const Sign = await getSign(
    process.env.MONITOR_ACCOUNT_ID as string,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const callbackBase = "https://www.sacron-backend.devstagearea.com";
  if (!callbackBase) throw new Error("MODBUS_CALLBACK_URL is not set");
  const url = `${callbackBase.replace(/\/+$/, "")}/api/modbus/callback`;

  const data = new FormData();
  data.append("GoodsID", GoodsID);
  data.append("MemberID", process.env.MONITOR_ACCOUNT_ID as string);
  data.append("ModbusArr", JSON.stringify(registerValues));
  data.append("url", url);
  data.append("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/setRemoteSetting`,
    headers: { ...data.getHeaders() },
    data,
    timeout: 50000,
  };

  const registers = Object.keys(registerValues);

  // Lock BEFORE the call — prevents a race if two requests land together
  setPending(GoodsID, registers, "write");

  try {
    const response: AxiosResponse<any> = await axios.request(config);

    // ── Solarman rejected the command ──
    if (response?.data?.status !== true) {
      clearPending(GoodsID); // nothing is actually queued, so unlock
      return {
        status: false,
        code: "SENERGY_REJECTED",
        message:
          "SENERGY rejected the command. The inverter may be offline, or a " +
          "previous command is still unresolved on their side.",
        registersAttempted: registers,
        raw: response.data,
      };
    }

    // ── Queued successfully — lock stays until callback arrives ──
    return {
      status: true,
      message:
        "Write command queued. The inverter will apply it and the result " +
        "will arrive at the callback URL within 60–600 seconds.",
      callbackUrl: url,
      registersWritten: registers,
    };
  } catch (error: any) {
    clearPending(GoodsID); // network/HTTP failure → nothing queued → unlock
    logger(
      "❌ Error writing inverter Modbus registers:",
      error?.response?.data || error?.message,
    );
    throw error;
  }
};

// Function to get V1000 Line data
export const getV1000Line = async (
  MemberID: string,
  GroupAutoID: string,
  Type: string,
  date: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    MemberID,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );
  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  const data = qs.stringify({
    MemberID,
    GroupAutoID,
    Type,
    date,
    Sign,
  });

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getV1000Line`,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error fetching V1000 Line data:", error);
    throw error;
  }
};

export const getHybridLine = async (
  GoodsID: string,
  MemberID: string,
  Type: string,
  date: string,
): Promise<ApiResponse> => {
  try {
    const Sign = await getSign(
      process.env.MONITOR_ACCOUNT_ID as string,
      process.env.MONITOR_ACCOUNT_PASSWORD as string,
    );
    if (Sign.status === false) {
      throw new Error(Sign?.message || "Sign is required");
    }

    const data = new FormData();
    data.append("GoodsID", GoodsID);
    data.append("Type", Type);
    data.append("MemberID", process.env.MONITOR_ACCOUNT_ID as string);
    data.append("date", date);
    data.append("Sign", Sign);

    const config = {
      method: "post" as const,
      maxBodyLength: Infinity,
      url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getHybridLine`,
      headers: {
        "Content-Type": "multipart/form-data",
        ...data.getHeaders(),
      },
      data,
    };

    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error: any) {
    console.error("Error fetching Hybrid Line data:", error);
    throw error;
  }
};

export const getEndUserSummaryInfo = async (
  Page: string = "1",
): Promise<ApiResponse> => {
  try {
    const Sign = await getOperationSignature(
      process.env.SERVICE_ACCOUNT_ID as string,
      process.env.SERVICE_ACCOUNT_PASS as string,
    );
    if (!Sign || !Sign.status) {
      throw new Error(Sign?.message || "Sign is required");
    }

    const data = new FormData();
    data.append("MemberID", process.env.SERVICE_ACCOUNT_ID as string);
    data.append("Page", Page);
    data.append("Sign", Sign);

    const config = {
      method: "post" as const,
      maxBodyLength: Infinity,
      url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getEndUserSummaryInfo`,
      headers: {
        "Content-Type": "multipart/form-data",
        ...data.getHeaders(),
      },
      data,
    };
    const response: AxiosResponse<ApiResponse> = await axios.request(config);

    return response?.data;
  } catch (error: any) {
    logger("Error:", error?.message || error);
    throw error;
  }
};

// Get Plant Count by Id
export const getGroupDetail = async (MemberID: string, GroupAutoID: string) => {
  try {
    const Sign = await getSign(
      process.env.MONITOR_ACCOUNT_ID as string,
      process.env.MONITOR_ACCOUNT_PASSWORD as string,
    );
    if (Sign.status === false) {
      throw new Error(Sign?.message || "Sign is required");
    }

    const data = new FormData();
    data.append("MemberID", process.env.MONITOR_ACCOUNT_ID as string);
    data.append("GroupAutoID", GroupAutoID);
    data.append("Sign", Sign);

    const config = {
      method: "post" as const,
      maxBodyLength: Infinity,
      url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/getGroupDetail`,
      headers: {
        "Content-Type": "multipart/form-data",
        ...data.getHeaders(),
      },
      data,
    };
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error: any) {
    console.error("Error fetching Group Detail:", error);
    throw error;
  }
};
// Function to delete inverter info
export const deleteInverterInfo = async (
  MemberID: string,
  GoodsID: string,
  providedSign?: any,
): Promise<ApiResponse> => {
  let Sign = providedSign;

  if (!Sign) {
    Sign = await getSign(
      process.env.MONITOR_ACCOUNT_ID as string,
      process.env.MONITOR_ACCOUNT_PASSWORD as string,
    );

    if (Sign.status === false) {
      throw new Error(Sign?.message || "Sign is required");
    }
  }

  const data = new FormData();
  data.append("MemberID", MemberID);
  data.append("GoodsID", GoodsID);
  data.append("Sign", Sign);

  let config = {
    method: "post",
    maxBodyLength: Infinity,
    url: "http://www.cloudinverter.net/dist/server/api/CodeIgniter/index.php/OpenAPI/v1/Openapi/deleteInverterInfo",
    headers: {
      ...data.getHeaders(),
    },
    data: data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error deleting inverter info:", error);
    throw error;
  }
};

// Function to delete datalogger
export const deleteDatalogger = async (
  MemberID: string,
  GroupAutoID: string,
  DataloggerID: string,
): Promise<ApiResponse> => {
  const Sign = await getSign(
    MemberID,
    process.env.MONITOR_ACCOUNT_PASSWORD as string,
  );

  if (Sign.status === false) {
    throw new Error(Sign?.message || "Sign is required");
  }

  // Also hit Delete Inverter API as requested
  try {
    await deleteInverterInfo(MemberID, GroupAutoID, Sign);
  } catch (error) {
    throw new Error("Delete Inverter Info failed");
  }

  const data = new FormData();
  data.append("MemberID", MemberID);
  data.append("GroupAutoID", GroupAutoID);
  data.append("DataloggerID", DataloggerID);
  data.append("Sign", Sign);

  console.log("MemberID", MemberID);
  console.log("GroupAutoID", GroupAutoID);
  console.log("DataloggerID", DataloggerID);
  console.log("Sign", Sign);

  const config = {
    method: "post" as const,
    maxBodyLength: Infinity,
    url: `${CLOUD_BASEURL}/OpenAPI/v1/Openapi/deleteDatalogger`,
    headers: {
      ...data.getHeaders(),
    },
    data,
  };

  try {
    const response: AxiosResponse<ApiResponse> = await axios.request(config);
    return response.data;
  } catch (error) {
    console.error("Error deleting datalogger:", error);
    throw error;
  }
};
