const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";
const TOKEN_STORAGE_KEY = "taman_access_token";

export const TIMEZONE = "Asia/Ho_Chi_Minh";

export function formatVietnamDateTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: TIMEZONE,
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export const ROLE_HOME_PATH = {
  PATIENT: "/ui-02",
  DOCTOR: "/ui-09",
  STAFF: "/ui-09",
  ADMIN: "/ui-12",
};

const delay = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

const createApiError = (status, code, message, fieldErrors = {}) => {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  err.fieldErrors = fieldErrors;
  return err;
};

export function getAccessToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAccessToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function requestApi(path, options = {}) {
  const token = getAccessToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw createApiError(
      response.status,
      payload?.code || `HTTP_${response.status}`,
      payload?.message || "Lỗi gọi máy chủ",
      payload?.fieldErrors || {}
    );
  }

  return payload;
}

// --- DỮ LIỆU GIẢ KHỚP docs/api.md ---
let mockAccounts = [

  {
    id: "usr-1",
    username: "patient01",
    password: "password123",
    fullName: "Trần Thị Cẩm Giang",
    role: "PATIENT",
    isActive: true,
    mustChangePassword: false,
    token: "mock-token-patient-01",
  },
  {
    id: "usr-new-1",
    username: "minhthanh.bn2048",
    password: "password1234",
    fullName: "Nguyễn Văn Thành",
    role: "PATIENT",
    isActive: true,
    mustChangePassword: true,
    token: "mock-token-new-01",
  },
  {
    id: "usr-2",
    username: "doctor01",
    password: "password123",
    fullName: "BS. Trần Minh Đức",
    role: "DOCTOR",
    isActive: true,
    token: "mock-token-doctor-01",
  },
  {
    id: "usr-3",
    username: "doctor02",
    password: "password123",
    fullName: "BS. Lê Hoàng Nam",
    role: "DOCTOR",
    isActive: true,
    token: "mock-token-doctor-02",
  },
  {
    id: "usr-4",
    username: "staff01",
    password: "password123",
    fullName: "Lê Thu Hà",
    role: "STAFF",
    isActive: true,
    token: "mock-token-staff-01",
  },
  {
    id: "usr-5",
    username: "admin01",
    password: "password123",
    fullName: "Nguyễn Quản Trị",
    role: "ADMIN",
    isActive: true,
    token: "mock-token-admin-01",
  },
  {
    id: "usr-6",
    username: "locked01",
    password: "password123",
    fullName: "Tài Khoản Bị Khóa",
    role: "STAFF",
    isActive: false,
    token: "mock-token-locked-01",
  },
  {
    id: "usr-8",
    username: "user_8",
    password: "123456",
    fullName: "Người dùng mẫu 8",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2068",
    lockReason: "",
    token: "mock-token-8",
  },
  {
    id: "usr-9",
    username: "user_9",
    password: "123456",
    fullName: "Người dùng mẫu 9",
    role: "DOCTOR",
    status: "LOCKED",
    profileCode: "NV-109",
    lockReason: "",
    token: "mock-token-9",
  },
  {
    id: "usr-10",
    username: "user_10",
    password: "123456",
    fullName: "Người dùng mẫu 10",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-110",
    lockReason: "",
    token: "mock-token-10",
  },
  {
    id: "usr-11",
    username: "user_11",
    password: "123456",
    fullName: "Người dùng mẫu 11",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-111",
    lockReason: "",
    token: "mock-token-11",
  },
  {
    id: "usr-12",
    username: "user_12",
    password: "123456",
    fullName: "Người dùng mẫu 12",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2072",
    lockReason: "",
    token: "mock-token-12",
  },
  {
    id: "usr-13",
    username: "user_13",
    password: "123456",
    fullName: "Người dùng mẫu 13",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-113",
    lockReason: "",
    token: "mock-token-13",
  },
  {
    id: "usr-14",
    username: "user_14",
    password: "123456",
    fullName: "Người dùng mẫu 14",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-114",
    lockReason: "",
    token: "mock-token-14",
  },
  {
    id: "usr-15",
    username: "user_15",
    password: "123456",
    fullName: "Người dùng mẫu 15",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-115",
    lockReason: "",
    token: "mock-token-15",
  },
  {
    id: "usr-16",
    username: "user_16",
    password: "123456",
    fullName: "Người dùng mẫu 16",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2076",
    lockReason: "",
    token: "mock-token-16",
  },
  {
    id: "usr-17",
    username: "user_17",
    password: "123456",
    fullName: "Người dùng mẫu 17",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-117",
    lockReason: "",
    token: "mock-token-17",
  },
  {
    id: "usr-18",
    username: "user_18",
    password: "123456",
    fullName: "Người dùng mẫu 18",
    role: "STAFF",
    status: "LOCKED",
    profileCode: "NV-118",
    lockReason: "",
    token: "mock-token-18",
  },
  {
    id: "usr-19",
    username: "user_19",
    password: "123456",
    fullName: "Người dùng mẫu 19",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-119",
    lockReason: "",
    token: "mock-token-19",
  },
  {
    id: "usr-20",
    username: "user_20",
    password: "123456",
    fullName: "Người dùng mẫu 20",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2080",
    lockReason: "",
    token: "mock-token-20",
  },
  {
    id: "usr-21",
    username: "user_21",
    password: "123456",
    fullName: "Người dùng mẫu 21",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-121",
    lockReason: "",
    token: "mock-token-21",
  },
  {
    id: "usr-22",
    username: "user_22",
    password: "123456",
    fullName: "Người dùng mẫu 22",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-122",
    lockReason: "",
    token: "mock-token-22",
  },
  {
    id: "usr-23",
    username: "user_23",
    password: "123456",
    fullName: "Người dùng mẫu 23",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-123",
    lockReason: "",
    token: "mock-token-23",
  },
  {
    id: "usr-24",
    username: "user_24",
    password: "123456",
    fullName: "Người dùng mẫu 24",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2084",
    lockReason: "",
    token: "mock-token-24",
  },
  {
    id: "usr-25",
    username: "user_25",
    password: "123456",
    fullName: "Người dùng mẫu 25",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-125",
    lockReason: "",
    token: "mock-token-25",
  },
  {
    id: "usr-26",
    username: "user_26",
    password: "123456",
    fullName: "Người dùng mẫu 26",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-126",
    lockReason: "",
    token: "mock-token-26",
  },
  {
    id: "usr-27",
    username: "user_27",
    password: "123456",
    fullName: "Người dùng mẫu 27",
    role: "ADMIN",
    status: "LOCKED",
    profileCode: "NV-127",
    lockReason: "",
    token: "mock-token-27",
  },
  {
    id: "usr-28",
    username: "user_28",
    password: "123456",
    fullName: "Người dùng mẫu 28",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2088",
    lockReason: "",
    token: "mock-token-28",
  },
  {
    id: "usr-29",
    username: "user_29",
    password: "123456",
    fullName: "Người dùng mẫu 29",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-129",
    lockReason: "",
    token: "mock-token-29",
  },
  {
    id: "usr-30",
    username: "user_30",
    password: "123456",
    fullName: "Người dùng mẫu 30",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-130",
    lockReason: "",
    token: "mock-token-30",
  },
  {
    id: "usr-31",
    username: "user_31",
    password: "123456",
    fullName: "Người dùng mẫu 31",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-131",
    lockReason: "",
    token: "mock-token-31",
  },
  {
    id: "usr-32",
    username: "user_32",
    password: "123456",
    fullName: "Người dùng mẫu 32",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2092",
    lockReason: "",
    token: "mock-token-32",
  },
  {
    id: "usr-33",
    username: "user_33",
    password: "123456",
    fullName: "Người dùng mẫu 33",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-133",
    lockReason: "",
    token: "mock-token-33",
  },
  {
    id: "usr-34",
    username: "user_34",
    password: "123456",
    fullName: "Người dùng mẫu 34",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-134",
    lockReason: "",
    token: "mock-token-34",
  },
  {
    id: "usr-35",
    username: "user_35",
    password: "123456",
    fullName: "Người dùng mẫu 35",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-135",
    lockReason: "",
    token: "mock-token-35",
  },
  {
    id: "usr-36",
    username: "user_36",
    password: "123456",
    fullName: "Người dùng mẫu 36",
    role: "PATIENT",
    status: "LOCKED",
    profileCode: "BN-2096",
    lockReason: "",
    token: "mock-token-36",
  },
  {
    id: "usr-37",
    username: "user_37",
    password: "123456",
    fullName: "Người dùng mẫu 37",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-137",
    lockReason: "",
    token: "mock-token-37",
  },
  {
    id: "usr-38",
    username: "user_38",
    password: "123456",
    fullName: "Người dùng mẫu 38",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-138",
    lockReason: "",
    token: "mock-token-38",
  },
  {
    id: "usr-39",
    username: "user_39",
    password: "123456",
    fullName: "Người dùng mẫu 39",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-139",
    lockReason: "",
    token: "mock-token-39",
  },
  {
    id: "usr-40",
    username: "user_40",
    password: "123456",
    fullName: "Người dùng mẫu 40",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2100",
    lockReason: "",
    token: "mock-token-40",
  },
  {
    id: "usr-41",
    username: "user_41",
    password: "123456",
    fullName: "Người dùng mẫu 41",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-141",
    lockReason: "",
    token: "mock-token-41",
  },
  {
    id: "usr-42",
    username: "user_42",
    password: "123456",
    fullName: "Người dùng mẫu 42",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-142",
    lockReason: "",
    token: "mock-token-42",
  },
  {
    id: "usr-43",
    username: "user_43",
    password: "123456",
    fullName: "Người dùng mẫu 43",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-143",
    lockReason: "",
    token: "mock-token-43",
  },
  {
    id: "usr-44",
    username: "user_44",
    password: "123456",
    fullName: "Người dùng mẫu 44",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2104",
    lockReason: "",
    token: "mock-token-44",
  },
  {
    id: "usr-45",
    username: "user_45",
    password: "123456",
    fullName: "Người dùng mẫu 45",
    role: "DOCTOR",
    status: "LOCKED",
    profileCode: "NV-145",
    lockReason: "",
    token: "mock-token-45",
  },
  {
    id: "usr-46",
    username: "user_46",
    password: "123456",
    fullName: "Người dùng mẫu 46",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-146",
    lockReason: "",
    token: "mock-token-46",
  },
  {
    id: "usr-47",
    username: "user_47",
    password: "123456",
    fullName: "Người dùng mẫu 47",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-147",
    lockReason: "",
    token: "mock-token-47",
  },
  {
    id: "usr-48",
    username: "user_48",
    password: "123456",
    fullName: "Người dùng mẫu 48",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2108",
    lockReason: "",
    token: "mock-token-48",
  },
  {
    id: "usr-49",
    username: "user_49",
    password: "123456",
    fullName: "Người dùng mẫu 49",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-149",
    lockReason: "",
    token: "mock-token-49",
  },
  {
    id: "usr-50",
    username: "user_50",
    password: "123456",
    fullName: "Người dùng mẫu 50",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-150",
    lockReason: "",
    token: "mock-token-50",
  },
  {
    id: "usr-51",
    username: "user_51",
    password: "123456",
    fullName: "Người dùng mẫu 51",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-151",
    lockReason: "",
    token: "mock-token-51",
  },
  {
    id: "usr-52",
    username: "user_52",
    password: "123456",
    fullName: "Người dùng mẫu 52",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2112",
    lockReason: "",
    token: "mock-token-52",
  },
  {
    id: "usr-53",
    username: "user_53",
    password: "123456",
    fullName: "Người dùng mẫu 53",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-153",
    lockReason: "",
    token: "mock-token-53",
  },
  {
    id: "usr-54",
    username: "user_54",
    password: "123456",
    fullName: "Người dùng mẫu 54",
    role: "STAFF",
    status: "LOCKED",
    profileCode: "NV-154",
    lockReason: "",
    token: "mock-token-54",
  },
  {
    id: "usr-55",
    username: "user_55",
    password: "123456",
    fullName: "Người dùng mẫu 55",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-155",
    lockReason: "",
    token: "mock-token-55",
  },
  {
    id: "usr-56",
    username: "user_56",
    password: "123456",
    fullName: "Người dùng mẫu 56",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2116",
    lockReason: "",
    token: "mock-token-56",
  },
  {
    id: "usr-57",
    username: "user_57",
    password: "123456",
    fullName: "Người dùng mẫu 57",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-157",
    lockReason: "",
    token: "mock-token-57",
  },
  {
    id: "usr-58",
    username: "user_58",
    password: "123456",
    fullName: "Người dùng mẫu 58",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-158",
    lockReason: "",
    token: "mock-token-58",
  },
  {
    id: "usr-59",
    username: "user_59",
    password: "123456",
    fullName: "Người dùng mẫu 59",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-159",
    lockReason: "",
    token: "mock-token-59",
  },
  {
    id: "usr-60",
    username: "user_60",
    password: "123456",
    fullName: "Người dùng mẫu 60",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2120",
    lockReason: "",
    token: "mock-token-60",
  },
  {
    id: "usr-61",
    username: "user_61",
    password: "123456",
    fullName: "Người dùng mẫu 61",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-161",
    lockReason: "",
    token: "mock-token-61",
  },
  {
    id: "usr-62",
    username: "user_62",
    password: "123456",
    fullName: "Người dùng mẫu 62",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-162",
    lockReason: "",
    token: "mock-token-62",
  },
  {
    id: "usr-63",
    username: "user_63",
    password: "123456",
    fullName: "Người dùng mẫu 63",
    role: "ADMIN",
    status: "LOCKED",
    profileCode: "NV-163",
    lockReason: "",
    token: "mock-token-63",
  },
  {
    id: "usr-64",
    username: "user_64",
    password: "123456",
    fullName: "Người dùng mẫu 64",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2124",
    lockReason: "",
    token: "mock-token-64",
  },
  {
    id: "usr-65",
    username: "user_65",
    password: "123456",
    fullName: "Người dùng mẫu 65",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-165",
    lockReason: "",
    token: "mock-token-65",
  },
  {
    id: "usr-66",
    username: "user_66",
    password: "123456",
    fullName: "Người dùng mẫu 66",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-166",
    lockReason: "",
    token: "mock-token-66",
  },
  {
    id: "usr-67",
    username: "user_67",
    password: "123456",
    fullName: "Người dùng mẫu 67",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-167",
    lockReason: "",
    token: "mock-token-67",
  },
  {
    id: "usr-68",
    username: "user_68",
    password: "123456",
    fullName: "Người dùng mẫu 68",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2128",
    lockReason: "",
    token: "mock-token-68",
  },
  {
    id: "usr-69",
    username: "user_69",
    password: "123456",
    fullName: "Người dùng mẫu 69",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-169",
    lockReason: "",
    token: "mock-token-69",
  },
  {
    id: "usr-70",
    username: "user_70",
    password: "123456",
    fullName: "Người dùng mẫu 70",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-170",
    lockReason: "",
    token: "mock-token-70",
  },
  {
    id: "usr-71",
    username: "user_71",
    password: "123456",
    fullName: "Người dùng mẫu 71",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-171",
    lockReason: "",
    token: "mock-token-71",
  },
  {
    id: "usr-72",
    username: "user_72",
    password: "123456",
    fullName: "Người dùng mẫu 72",
    role: "PATIENT",
    status: "LOCKED",
    profileCode: "BN-2132",
    lockReason: "",
    token: "mock-token-72",
  },
  {
    id: "usr-73",
    username: "user_73",
    password: "123456",
    fullName: "Người dùng mẫu 73",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-173",
    lockReason: "",
    token: "mock-token-73",
  },
  {
    id: "usr-74",
    username: "user_74",
    password: "123456",
    fullName: "Người dùng mẫu 74",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-174",
    lockReason: "",
    token: "mock-token-74",
  },
  {
    id: "usr-75",
    username: "user_75",
    password: "123456",
    fullName: "Người dùng mẫu 75",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-175",
    lockReason: "",
    token: "mock-token-75",
  },
  {
    id: "usr-76",
    username: "user_76",
    password: "123456",
    fullName: "Người dùng mẫu 76",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2136",
    lockReason: "",
    token: "mock-token-76",
  },
  {
    id: "usr-77",
    username: "user_77",
    password: "123456",
    fullName: "Người dùng mẫu 77",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-177",
    lockReason: "",
    token: "mock-token-77",
  },
  {
    id: "usr-78",
    username: "user_78",
    password: "123456",
    fullName: "Người dùng mẫu 78",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-178",
    lockReason: "",
    token: "mock-token-78",
  },
  {
    id: "usr-79",
    username: "user_79",
    password: "123456",
    fullName: "Người dùng mẫu 79",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-179",
    lockReason: "",
    token: "mock-token-79",
  },
  {
    id: "usr-80",
    username: "user_80",
    password: "123456",
    fullName: "Người dùng mẫu 80",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2140",
    lockReason: "",
    token: "mock-token-80",
  },
  {
    id: "usr-81",
    username: "user_81",
    password: "123456",
    fullName: "Người dùng mẫu 81",
    role: "DOCTOR",
    status: "LOCKED",
    profileCode: "NV-181",
    lockReason: "",
    token: "mock-token-81",
  },
  {
    id: "usr-82",
    username: "user_82",
    password: "123456",
    fullName: "Người dùng mẫu 82",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-182",
    lockReason: "",
    token: "mock-token-82",
  },
  {
    id: "usr-83",
    username: "user_83",
    password: "123456",
    fullName: "Người dùng mẫu 83",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-183",
    lockReason: "",
    token: "mock-token-83",
  },
  {
    id: "usr-84",
    username: "user_84",
    password: "123456",
    fullName: "Người dùng mẫu 84",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2144",
    lockReason: "",
    token: "mock-token-84",
  },
  {
    id: "usr-85",
    username: "user_85",
    password: "123456",
    fullName: "Người dùng mẫu 85",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-185",
    lockReason: "",
    token: "mock-token-85",
  },
  {
    id: "usr-86",
    username: "user_86",
    password: "123456",
    fullName: "Người dùng mẫu 86",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-186",
    lockReason: "",
    token: "mock-token-86",
  },
  {
    id: "usr-87",
    username: "user_87",
    password: "123456",
    fullName: "Người dùng mẫu 87",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-187",
    lockReason: "",
    token: "mock-token-87",
  },
  {
    id: "usr-88",
    username: "user_88",
    password: "123456",
    fullName: "Người dùng mẫu 88",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2148",
    lockReason: "",
    token: "mock-token-88",
  },
  {
    id: "usr-89",
    username: "user_89",
    password: "123456",
    fullName: "Người dùng mẫu 89",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-189",
    lockReason: "",
    token: "mock-token-89",
  },
  {
    id: "usr-90",
    username: "user_90",
    password: "123456",
    fullName: "Người dùng mẫu 90",
    role: "STAFF",
    status: "LOCKED",
    profileCode: "NV-190",
    lockReason: "",
    token: "mock-token-90",
  },
  {
    id: "usr-91",
    username: "user_91",
    password: "123456",
    fullName: "Người dùng mẫu 91",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-191",
    lockReason: "",
    token: "mock-token-91",
  },
  {
    id: "usr-92",
    username: "user_92",
    password: "123456",
    fullName: "Người dùng mẫu 92",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2152",
    lockReason: "",
    token: "mock-token-92",
  },
  {
    id: "usr-93",
    username: "user_93",
    password: "123456",
    fullName: "Người dùng mẫu 93",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-193",
    lockReason: "",
    token: "mock-token-93",
  },
  {
    id: "usr-94",
    username: "user_94",
    password: "123456",
    fullName: "Người dùng mẫu 94",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-194",
    lockReason: "",
    token: "mock-token-94",
  },
  {
    id: "usr-95",
    username: "user_95",
    password: "123456",
    fullName: "Người dùng mẫu 95",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-195",
    lockReason: "",
    token: "mock-token-95",
  },
  {
    id: "usr-96",
    username: "user_96",
    password: "123456",
    fullName: "Người dùng mẫu 96",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2156",
    lockReason: "",
    token: "mock-token-96",
  },
  {
    id: "usr-97",
    username: "user_97",
    password: "123456",
    fullName: "Người dùng mẫu 97",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-197",
    lockReason: "",
    token: "mock-token-97",
  },
  {
    id: "usr-98",
    username: "user_98",
    password: "123456",
    fullName: "Người dùng mẫu 98",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-198",
    lockReason: "",
    token: "mock-token-98",
  },
  {
    id: "usr-99",
    username: "user_99",
    password: "123456",
    fullName: "Người dùng mẫu 99",
    role: "ADMIN",
    status: "LOCKED",
    profileCode: "NV-199",
    lockReason: "",
    token: "mock-token-99",
  },
  {
    id: "usr-100",
    username: "user_100",
    password: "123456",
    fullName: "Người dùng mẫu 100",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2160",
    lockReason: "",
    token: "mock-token-100",
  },
  {
    id: "usr-101",
    username: "user_101",
    password: "123456",
    fullName: "Người dùng mẫu 101",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-201",
    lockReason: "",
    token: "mock-token-101",
  },
  {
    id: "usr-102",
    username: "user_102",
    password: "123456",
    fullName: "Người dùng mẫu 102",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-202",
    lockReason: "",
    token: "mock-token-102",
  },
  {
    id: "usr-103",
    username: "user_103",
    password: "123456",
    fullName: "Người dùng mẫu 103",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-203",
    lockReason: "",
    token: "mock-token-103",
  },
  {
    id: "usr-104",
    username: "user_104",
    password: "123456",
    fullName: "Người dùng mẫu 104",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2164",
    lockReason: "",
    token: "mock-token-104",
  },
  {
    id: "usr-105",
    username: "user_105",
    password: "123456",
    fullName: "Người dùng mẫu 105",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-205",
    lockReason: "",
    token: "mock-token-105",
  },
  {
    id: "usr-106",
    username: "user_106",
    password: "123456",
    fullName: "Người dùng mẫu 106",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-206",
    lockReason: "",
    token: "mock-token-106",
  },
  {
    id: "usr-107",
    username: "user_107",
    password: "123456",
    fullName: "Người dùng mẫu 107",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-207",
    lockReason: "",
    token: "mock-token-107",
  },
  {
    id: "usr-108",
    username: "user_108",
    password: "123456",
    fullName: "Người dùng mẫu 108",
    role: "PATIENT",
    status: "LOCKED",
    profileCode: "BN-2168",
    lockReason: "",
    token: "mock-token-108",
  },
  {
    id: "usr-109",
    username: "user_109",
    password: "123456",
    fullName: "Người dùng mẫu 109",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-209",
    lockReason: "",
    token: "mock-token-109",
  },
  {
    id: "usr-110",
    username: "user_110",
    password: "123456",
    fullName: "Người dùng mẫu 110",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-210",
    lockReason: "",
    token: "mock-token-110",
  },
  {
    id: "usr-111",
    username: "user_111",
    password: "123456",
    fullName: "Người dùng mẫu 111",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-211",
    lockReason: "",
    token: "mock-token-111",
  },
  {
    id: "usr-112",
    username: "user_112",
    password: "123456",
    fullName: "Người dùng mẫu 112",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2172",
    lockReason: "",
    token: "mock-token-112",
  },
  {
    id: "usr-113",
    username: "user_113",
    password: "123456",
    fullName: "Người dùng mẫu 113",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-213",
    lockReason: "",
    token: "mock-token-113",
  },
  {
    id: "usr-114",
    username: "user_114",
    password: "123456",
    fullName: "Người dùng mẫu 114",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-214",
    lockReason: "",
    token: "mock-token-114",
  },
  {
    id: "usr-115",
    username: "user_115",
    password: "123456",
    fullName: "Người dùng mẫu 115",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-215",
    lockReason: "",
    token: "mock-token-115",
  },
  {
    id: "usr-116",
    username: "user_116",
    password: "123456",
    fullName: "Người dùng mẫu 116",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2176",
    lockReason: "",
    token: "mock-token-116",
  },
  {
    id: "usr-117",
    username: "user_117",
    password: "123456",
    fullName: "Người dùng mẫu 117",
    role: "DOCTOR",
    status: "LOCKED",
    profileCode: "NV-217",
    lockReason: "",
    token: "mock-token-117",
  },
  {
    id: "usr-118",
    username: "user_118",
    password: "123456",
    fullName: "Người dùng mẫu 118",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-218",
    lockReason: "",
    token: "mock-token-118",
  },
  {
    id: "usr-119",
    username: "user_119",
    password: "123456",
    fullName: "Người dùng mẫu 119",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-219",
    lockReason: "",
    token: "mock-token-119",
  },
  {
    id: "usr-120",
    username: "user_120",
    password: "123456",
    fullName: "Người dùng mẫu 120",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2180",
    lockReason: "",
    token: "mock-token-120",
  },
  {
    id: "usr-121",
    username: "user_121",
    password: "123456",
    fullName: "Người dùng mẫu 121",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-221",
    lockReason: "",
    token: "mock-token-121",
  },
  {
    id: "usr-122",
    username: "user_122",
    password: "123456",
    fullName: "Người dùng mẫu 122",
    role: "STAFF",
    status: "ACTIVE",
    profileCode: "NV-222",
    lockReason: "",
    token: "mock-token-122",
  },
  {
    id: "usr-123",
    username: "user_123",
    password: "123456",
    fullName: "Người dùng mẫu 123",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-223",
    lockReason: "",
    token: "mock-token-123",
  },
  {
    id: "usr-124",
    username: "user_124",
    password: "123456",
    fullName: "Người dùng mẫu 124",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2184",
    lockReason: "",
    token: "mock-token-124",
  },
  {
    id: "usr-125",
    username: "user_125",
    password: "123456",
    fullName: "Người dùng mẫu 125",
    role: "DOCTOR",
    status: "ACTIVE",
    profileCode: "NV-225",
    lockReason: "",
    token: "mock-token-125",
  },
  {
    id: "usr-126",
    username: "user_126",
    password: "123456",
    fullName: "Người dùng mẫu 126",
    role: "STAFF",
    status: "LOCKED",
    profileCode: "NV-226",
    lockReason: "",
    token: "mock-token-126",
  },
  {
    id: "usr-127",
    username: "user_127",
    password: "123456",
    fullName: "Người dùng mẫu 127",
    role: "ADMIN",
    status: "ACTIVE",
    profileCode: "NV-227",
    lockReason: "",
    token: "mock-token-127",
  },
  {
    id: "usr-128",
    username: "user_128",
    password: "123456",
    fullName: "Người dùng mẫu 128",
    role: "PATIENT",
    status: "ACTIVE",
    profileCode: "BN-2188",
    lockReason: "",
    token: "mock-token-128",
  }
];

let mockPatients = [

  {
    id: "pat-1",
    code: "BN-2048",
    fullName: "Nguyễn Văn Thành",
    dateOfBirth: "1968-01-01",
    gender: "MALE",
    phone: "0912 345 678",
    address: "28 Nguyễn Văn Cừ, Long Biên, Hà Nội",
    notes: "Theo dõi huyết áp định kỳ",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-2",
    code: "BN-2049",
    fullName: "Trần Thị Hòa",
    dateOfBirth: "1975-06-15",
    gender: "FEMALE",
    phone: "0987 654 321",
    address: "15 Quang Trung, Hoàn Kiếm, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-3",
    code: "BN-2051",
    fullName: "Lê Văn Phúc",
    dateOfBirth: "1959-03-20",
    gender: "MALE",
    phone: "0903 112 233",
    address: "09 Giải Phóng, Hai Bà Trưng, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-4",
    code: "BN-2054",
    fullName: "Phạm Thị Lan",
    dateOfBirth: "1990-08-10",
    gender: "FEMALE",
    phone: "0938 445 566",
    address: "64 Láng Hạ, Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-5",
    code: "BN-2055",
    fullName: "Đỗ Minh Khang",
    dateOfBirth: "2001-12-02",
    gender: "MALE",
    phone: "0977 210 450",
    address: "22 Cầu Giấy, Cầu Giấy, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-6",
    code: "BN-2061",
    fullName: "Phan Đức Trang",
    dateOfBirth: "1961-07-13",
    gender: "MALE",
    phone: "0991 235 538",
    address: "16 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-7",
    code: "BN-2062",
    fullName: "Vũ Thị Hà",
    dateOfBirth: "1962-08-15",
    gender: "FEMALE",
    phone: "0991 235 711",
    address: "17 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-8",
    code: "BN-2063",
    fullName: "Đặng Thanh Thảo",
    dateOfBirth: "1963-09-17",
    gender: "MALE",
    phone: "0991 235 884",
    address: "18 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-9",
    code: "BN-2064",
    fullName: "Bùi Thu Dũng",
    dateOfBirth: "1964-10-19",
    gender: "FEMALE",
    phone: "0991 236 057",
    address: "19 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-10",
    code: "BN-2065",
    fullName: "Nguyễn Văn Quân",
    dateOfBirth: "1965-11-21",
    gender: "MALE",
    phone: "0991 236 230",
    address: "20 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-11",
    code: "BN-2066",
    fullName: "Trần Ngọc Châu",
    dateOfBirth: "1966-12-23",
    gender: "FEMALE",
    phone: "0991 236 403",
    address: "21 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-12",
    code: "BN-2067",
    fullName: "Lê Anh Phương",
    dateOfBirth: "1967-01-25",
    gender: "MALE",
    phone: "0991 236 576",
    address: "22 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-13",
    code: "BN-2068",
    fullName: "Phạm Hải Bình",
    dateOfBirth: "1968-02-27",
    gender: "FEMALE",
    phone: "0991 236 749",
    address: "23 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-14",
    code: "BN-2069",
    fullName: "Hoàng Minh Nam",
    dateOfBirth: "1969-03-01",
    gender: "MALE",
    phone: "0991 236 922",
    address: "24 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-15",
    code: "BN-2070",
    fullName: "Huỳnh Quốc An",
    dateOfBirth: "1970-04-03",
    gender: "FEMALE",
    phone: "0991 237 095",
    address: "25 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-16",
    code: "BN-2071",
    fullName: "Phan Đức Linh",
    dateOfBirth: "1971-05-05",
    gender: "MALE",
    phone: "0991 237 268",
    address: "26 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-17",
    code: "BN-2072",
    fullName: "Vũ Thị Việt",
    dateOfBirth: "1972-06-07",
    gender: "FEMALE",
    phone: "0991 237 441",
    address: "27 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-18",
    code: "BN-2073",
    fullName: "Đặng Thanh Lan",
    dateOfBirth: "1973-07-09",
    gender: "MALE",
    phone: "0991 237 614",
    address: "28 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-19",
    code: "BN-2074",
    fullName: "Bùi Thu Tuấn",
    dateOfBirth: "1974-08-11",
    gender: "FEMALE",
    phone: "0991 237 787",
    address: "29 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-20",
    code: "BN-2075",
    fullName: "Nguyễn Văn Hùng",
    dateOfBirth: "1975-09-13",
    gender: "MALE",
    phone: "0991 237 960",
    address: "30 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-21",
    code: "BN-2076",
    fullName: "Trần Ngọc Trang",
    dateOfBirth: "1976-10-15",
    gender: "FEMALE",
    phone: "0991 238 133",
    address: "31 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-22",
    code: "BN-2077",
    fullName: "Lê Anh Hà",
    dateOfBirth: "1977-11-17",
    gender: "MALE",
    phone: "0991 238 306",
    address: "32 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-23",
    code: "BN-2078",
    fullName: "Phạm Hải Thảo",
    dateOfBirth: "1978-12-19",
    gender: "FEMALE",
    phone: "0991 238 479",
    address: "33 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-24",
    code: "BN-2079",
    fullName: "Hoàng Minh Dũng",
    dateOfBirth: "1979-01-21",
    gender: "MALE",
    phone: "0991 238 652",
    address: "34 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-25",
    code: "BN-2080",
    fullName: "Huỳnh Quốc Quân",
    dateOfBirth: "1980-02-23",
    gender: "FEMALE",
    phone: "0991 238 825",
    address: "35 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-26",
    code: "BN-2081",
    fullName: "Phan Đức Châu",
    dateOfBirth: "1981-03-25",
    gender: "MALE",
    phone: "0991 238 998",
    address: "36 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-27",
    code: "BN-2082",
    fullName: "Vũ Thị Phương",
    dateOfBirth: "1982-04-27",
    gender: "FEMALE",
    phone: "0991 239 171",
    address: "37 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-28",
    code: "BN-2083",
    fullName: "Đặng Thanh Bình",
    dateOfBirth: "1983-05-01",
    gender: "MALE",
    phone: "0991 239 344",
    address: "38 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-29",
    code: "BN-2084",
    fullName: "Bùi Thu Nam",
    dateOfBirth: "1984-06-03",
    gender: "FEMALE",
    phone: "0991 239 517",
    address: "39 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-30",
    code: "BN-2085",
    fullName: "Nguyễn Văn An",
    dateOfBirth: "1985-07-05",
    gender: "MALE",
    phone: "0991 239 690",
    address: "40 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-31",
    code: "BN-2086",
    fullName: "Trần Ngọc Linh",
    dateOfBirth: "1986-08-07",
    gender: "FEMALE",
    phone: "0991 239 863",
    address: "41 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-32",
    code: "BN-2087",
    fullName: "Lê Anh Việt",
    dateOfBirth: "1987-09-09",
    gender: "MALE",
    phone: "0991 240 036",
    address: "42 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-33",
    code: "BN-2088",
    fullName: "Phạm Hải Lan",
    dateOfBirth: "1988-10-11",
    gender: "FEMALE",
    phone: "0991 240 209",
    address: "43 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-34",
    code: "BN-2089",
    fullName: "Hoàng Minh Tuấn",
    dateOfBirth: "1989-11-13",
    gender: "MALE",
    phone: "0991 240 382",
    address: "44 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-35",
    code: "BN-2090",
    fullName: "Huỳnh Quốc Hùng",
    dateOfBirth: "1990-12-15",
    gender: "FEMALE",
    phone: "0991 240 555",
    address: "45 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-36",
    code: "BN-2091",
    fullName: "Phan Đức Trang",
    dateOfBirth: "1991-01-17",
    gender: "MALE",
    phone: "0991 240 728",
    address: "46 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-37",
    code: "BN-2092",
    fullName: "Vũ Thị Hà",
    dateOfBirth: "1992-02-19",
    gender: "FEMALE",
    phone: "0991 240 901",
    address: "47 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-38",
    code: "BN-2093",
    fullName: "Đặng Thanh Thảo",
    dateOfBirth: "1993-03-21",
    gender: "MALE",
    phone: "0991 241 074",
    address: "48 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-39",
    code: "BN-2094",
    fullName: "Bùi Thu Dũng",
    dateOfBirth: "1994-04-23",
    gender: "FEMALE",
    phone: "0991 241 247",
    address: "49 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-40",
    code: "BN-2095",
    fullName: "Nguyễn Văn Quân",
    dateOfBirth: "1995-05-25",
    gender: "MALE",
    phone: "0991 241 420",
    address: "50 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-41",
    code: "BN-2096",
    fullName: "Trần Ngọc Châu",
    dateOfBirth: "1996-06-27",
    gender: "FEMALE",
    phone: "0991 241 593",
    address: "51 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-42",
    code: "BN-2097",
    fullName: "Lê Anh Phương",
    dateOfBirth: "1997-07-01",
    gender: "MALE",
    phone: "0991 241 766",
    address: "52 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-43",
    code: "BN-2098",
    fullName: "Phạm Hải Bình",
    dateOfBirth: "1998-08-03",
    gender: "FEMALE",
    phone: "0991 241 939",
    address: "53 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-44",
    code: "BN-2099",
    fullName: "Hoàng Minh Nam",
    dateOfBirth: "1999-09-05",
    gender: "MALE",
    phone: "0991 242 112",
    address: "54 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-45",
    code: "BN-2100",
    fullName: "Huỳnh Quốc An",
    dateOfBirth: "2000-10-07",
    gender: "FEMALE",
    phone: "0991 242 285",
    address: "55 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  },
  {
    id: "pat-46",
    code: "BN-2101",
    fullName: "Phan Đức Linh",
    dateOfBirth: "1955-11-09",
    gender: "MALE",
    phone: "0991 242 458",
    address: "56 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-3",
  },
  {
    id: "pat-47",
    code: "BN-2102",
    fullName: "Vũ Thị Việt",
    dateOfBirth: "1956-12-11",
    gender: "FEMALE",
    phone: "0991 242 631",
    address: "57 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: null,
  },
  {
    id: "pat-48",
    code: "BN-2103",
    fullName: "Đặng Thanh Lan",
    dateOfBirth: "1957-01-13",
    gender: "MALE",
    phone: "0991 242 804",
    address: "58 Đống Đa, Hà Nội",
    notes: "",
    assignedDoctorId: "usr-2",
  }
];

// 1. Xác thực & Tài khoản (UI-01)
export const authApi = {
  async login({ username, password }) {
    if (!USE_MOCK) {
      const data = await requestApi("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      if (data?.accessToken) setAccessToken(data.accessToken);
      return data;
    }

    await delay(400);
    const cleanUser = String(username || "").trim().toLowerCase();
    const acc = mockAccounts.find((u) => u.username.toLowerCase() === cleanUser);

    if (!acc || acc.password !== password) {
      throw createApiError(
        401,
        "INVALID_CREDENTIALS",
        "Tên đăng nhập hoặc mật khẩu không chính xác"
      );
    }
    if (!acc.isActive) {
      throw createApiError(
        423,
        "ACCOUNT_LOCKED",
        "Tài khoản đang bị khóa, vui lòng liên hệ quản trị viên"
      );
    }

    setAccessToken(acc.token);
    return {
      accessToken: acc.token,
      role: acc.role,
      mustChangePassword: Boolean(acc.mustChangePassword),
      user: {
        id: acc.id,
        username: acc.username,
        fullName: acc.fullName,
      },
    };
  },

  async logout() {
    if (!USE_MOCK) {
      try {
        return await requestApi("/auth/logout", {
          method: "POST",
          body: JSON.stringify({}),
        });
      } finally {
        setAccessToken(null);
      }
    }

    await delay(200);
    setAccessToken(null);
    return { message: "Logged out" };
  },

  async me() {
    if (!USE_MOCK) {
      return requestApi("/auth/me", { method: "GET" });
    }

    await delay(250);
    const token = getAccessToken();
    const acc = mockAccounts.find((u) => u.token === token);
    if (!acc || !acc.isActive) {
      throw createApiError(401, "UNAUTHORIZED", "Chưa đăng nhập");
    }

    return {
      id: acc.id,
      username: acc.username,
      fullName: acc.fullName,
      role: acc.role,
    };
  },

  async changePassword({ currentPassword, newPassword }) {
    if (!USE_MOCK) {
      return requestApi("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    }

    await delay(350);
    const token = getAccessToken();
    const acc = mockAccounts.find((u) => u.token === token);
    if (!acc) {
      throw createApiError(401, "UNAUTHORIZED", "Chưa đăng nhập");
    }
    if (acc.password !== currentPassword) {
      throw createApiError(401, "WRONG_PASSWORD", "Mật khẩu hiện tại không đúng");
    }
    if (currentPassword === newPassword) {
      throw createApiError(
        400,
        "SAME_PASSWORD",
        "Mật khẩu mới phải khác mật khẩu hiện tại"
      );
    }
    if (!newPassword || newPassword.length < 10) {
      throw createApiError(
        400,
        "WEAK_PASSWORD",
        "Mật khẩu mới cần tối thiểu 10 ký tự"
      );
    }

    acc.password = newPassword;
    acc.mustChangePassword = false;
    return { message: "Password updated" };
  },
};

// 2. Quản lý tài khoản & Phân quyền (UI-12) — hợp đồng: docs/api.md mục 2
const makeTempPassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  while (!/[A-Z]/.test(out) || !/[a-z]/.test(out) || !/\d/.test(out)) {
    out = Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  }
  return out;
};
let mockAuditLogs = [];
const mockAudit = (action, target, reason) => {
  mockAuditLogs = [
    {
      id: `log-${Date.now()}`,
      at: new Date().toISOString(),
      action,
      actorUsername: "admin",
      actorName: "Lê Thu Hà",
      targetUsername: target.username,
      targetProfileCode: target.profileCode || null,
      reason: reason || null,
    },
    ...mockAuditLogs,
  ];
};
const normCode = (c) => String(c || "").replace(/-/g, "").toUpperCase();

export const userApi = {
  async list({ role = "", keyword = "", isActive = "", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      if (role) params.set("role", role);
      if (keyword) params.set("keyword", keyword);
      if (isActive !== "") params.set("isActive", String(isActive));
      params.set("page", String(page));
      params.set("limit", String(limit));
      return requestApi(`/users?${params.toString()}`, { method: "GET" });
    }

    await delay(300);
    const kw = String(keyword || "").trim().toLowerCase();
    const filtered = mockAccounts.filter((u) => {
      const matchRole = !role || u.role === role;
      const matchStatus =
        isActive === "" || String(u.isActive) === String(isActive);
      const matchKw =
        !kw ||
        u.username.toLowerCase().includes(kw) ||
        u.fullName.toLowerCase().includes(kw) ||
        normCode(u.profileCode).includes(normCode(kw));
      return matchRole && matchStatus && matchKw;
    });

    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      role: u.role,
      isActive: u.isActive,
      mustChangePassword: Boolean(u.mustChangePassword),
      profileCode: u.profileCode || null,
    }));

    return { items, total: filtered.length };
  },

  /** Đối chiếu mã hồ sơ trước khi cấp. */
  async lookupProfile({ role, code }) {
    if (!USE_MOCK) {
      const params = new URLSearchParams({ role, code });
      return requestApi(`/users/profile-lookup?${params.toString()}`, { method: "GET" });
    }

    await delay(200);
    const isPatientCode = normCode(code).startsWith("BN");
    if ((role === "PATIENT") !== isPatientCode) {
      throw createApiError(400, "PROFILE_ROLE_MISMATCH", "Mã hồ sơ không khớp với vai trò đã chọn");
    }
    const linked = mockAccounts.find((u) => normCode(u.profileCode) === normCode(code));
    if (linked) {
      throw createApiError(409, "PROFILE_ALREADY_LINKED", `Hồ sơ ${code} đã được liên kết với tài khoản khác`);
    }
    if (role === "PATIENT") {
      const patient = mockPatients.find((pt) => normCode(pt.code) === normCode(code));
      if (!patient) throw createApiError(404, "PROFILE_NOT_FOUND", `Không tìm thấy hồ sơ có mã ${code}`);
      return { profileCode: patient.code, fullName: patient.fullName, phone: patient.phone, role };
    }
    return { profileCode: code.toUpperCase(), role };
  },

  /** Máy chủ sinh mật khẩu tạm, trả về một lần trong `temporaryPassword`. */
  async create({ username, role, profileCode, fullName, phone }) {
    if (!USE_MOCK) {
      return requestApi("/users", {
        method: "POST",
        body: JSON.stringify({ username, role, profileCode, fullName, phone }),
      });
    }

    await delay(350);
    const exists = mockAccounts.some(
      (u) => u.username.toLowerCase() === String(username || "").trim().toLowerCase()
    );
    if (exists) {
      throw createApiError(409, "USERNAME_EXISTS", "Tên đăng nhập đã tồn tại", { username: "Tên đăng nhập đã tồn tại" });
    }
    const profile = await userApi.lookupProfile({ role, code: profileCode });

    const temporaryPassword = makeTempPassword();
    const newAcc = {
      id: `usr-${Date.now()}`,
      username: username.trim(),
      password: temporaryPassword,
      fullName: profile.fullName || String(fullName || "").trim(),
      role,
      isActive: true,
      mustChangePassword: true,
      profileCode: profile.profileCode,
      token: `mock-token-${Date.now()}`,
    };
    mockAccounts = [newAcc, ...mockAccounts];
    mockAudit("USER_CREATE", newAcc, `Cấp tài khoản ${role}, hồ sơ ${newAcc.profileCode}`);

    return {
      id: newAcc.id,
      username: newAcc.username,
      fullName: newAcc.fullName,
      role: newAcc.role,
      isActive: true,
      mustChangePassword: true,
      profileCode: newAcc.profileCode,
      temporaryPassword,
    };
  },

  async updateStatus(id, { isActive, reason = "" }) {
    if (!USE_MOCK) {
      return requestApi(`/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive, reason }),
      });
    }

    await delay(300);
    const target = mockAccounts.find((u) => u.id === id);
    if (!target) {
      throw createApiError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản");
    }
    if (!String(reason).trim()) {
      throw createApiError(400, "VALIDATION_ERROR", "Vui lòng nhập lý do", { reason: "Vui lòng nhập lý do" });
    }
    const currentToken = getAccessToken();
    if (!isActive && target.token === currentToken) {
      throw createApiError(
        400,
        "CANNOT_LOCK_SELF",
        "Không thể tự khóa tài khoản đang đăng nhập"
      );
    }

    target.isActive = Boolean(isActive);
    target.lockReason = !isActive ? reason : "";
    mockAudit(isActive ? "USER_UNLOCK" : "USER_LOCK", target, reason);
    return {
      id: target.id,
      isActive: target.isActive,
    };
  },

  async resetPassword(id, { reason = "" } = {}) {
    if (!USE_MOCK) {
      return requestApi(`/users/${id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
    }

    await delay(300);
    const target = mockAccounts.find((u) => u.id === id);
    if (!target) {
      throw createApiError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản");
    }

    const temporaryPassword = makeTempPassword();
    target.password = temporaryPassword;
    target.mustChangePassword = true;
    mockAudit("USER_RESET_PASSWORD", target, reason);
    return { message: "Đã đặt lại mật khẩu", temporaryPassword };
  },

  /** Lịch sử quản trị (không chứa mật khẩu). */
  async auditLogs({ userId = "", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK) {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (userId) params.set("userId", userId);
      return requestApi(`/audit-logs?${params.toString()}`, { method: "GET" });
    }

    await delay(150);
    const items = mockAuditLogs.filter((l) => !userId || l.targetUsername === userId);
    return { items: items.slice((page - 1) * limit, page * limit), total: items.length };
  },
};

// 3. Bệnh nhân & Phân công bác sĩ (UI-08)
export const patientApi = {
  async getDoctors() {
    if (!USE_MOCK) {
      const data = await requestApi("/users?role=DOCTOR&page=1&limit=100", {
        method: "GET",
      });
      return data?.items || [];
    }

    await delay(200);
    return mockAccounts
      .filter((u) => u.role === "DOCTOR" && u.isActive)
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        username: u.username,
      }));
  },

  async list({ q = "", doctorId = "", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (doctorId) params.set("doctorId", doctorId);
      params.set("page", String(page));
      params.set("limit", String(limit));
      return requestApi(`/patients?${params.toString()}`, { method: "GET" });
    }

    await delay(300);
    const query = String(q || "").trim().toLowerCase();
    const filtered = mockPatients.filter((p) => {
      const matchDoc = !doctorId || p.assignedDoctorId === doctorId;
      const matchQuery =
        !query ||
        p.code.toLowerCase().includes(query) ||
        p.fullName.toLowerCase().includes(query);
      return matchDoc && matchQuery;
    });

    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map((p) => ({
      id: p.id,
      code: p.code,
      fullName: p.fullName,
      dateOfBirth: p.dateOfBirth,
      gender: p.gender,
      phone: p.phone,
      address: p.address,
      notes: p.notes || "",
      assignedDoctorId: p.assignedDoctorId ?? null,
    }));

    return { items, total: filtered.length };
  },

  async create({ fullName, dateOfBirth, gender, phone, address, assignedDoctorId = null }) {
    if (!USE_MOCK) {
      return requestApi("/patients", {
        method: "POST",
        body: JSON.stringify({ fullName, dateOfBirth, gender, phone, address }),
      });
    }

    await delay(350);
    const nextNum = String(mockPatients.length + 1).padStart(3, "0");
    const created = {
      id: `pat-${Date.now()}`,
      code: `BN${nextNum}`,
      fullName: fullName.trim(),
      dateOfBirth,
      gender,
      phone: phone.trim(),
      address: address.trim(),
      notes: "",
      assignedDoctorId: assignedDoctorId || null,
    };
    mockPatients = [created, ...mockPatients];

    return {
      id: created.id,
      code: created.code,
      fullName: created.fullName,
    };
  },

  async update(id, { fullName, phone, address, notes = "", dateOfBirth, gender }) {
    if (!USE_MOCK) {
      return requestApi(`/patients/${id}`, {
        method: "PUT",
        body: JSON.stringify({ fullName, phone, address, notes }),
      });
    }

    await delay(350);
    const target = mockPatients.find((p) => p.id === id);
    if (!target) {
      throw createApiError(404, "PATIENT_NOT_FOUND", "Không tìm thấy bệnh nhân");
    }

    target.fullName = fullName.trim();
    target.phone = phone.trim();
    target.address = address.trim();
    target.notes = notes;
    if (dateOfBirth) target.dateOfBirth = dateOfBirth;
    if (gender) target.gender = gender;

    return {
      id: target.id,
      fullName: target.fullName,
      updatedAt: new Date().toISOString(),
    };
  },

  async assignDoctor(id, { doctorId }) {
    if (!USE_MOCK) {
      return requestApi(`/patients/${id}/assign-doctor`, {
        method: "PATCH",
        body: JSON.stringify({ doctorId }),
      });
    }

    await delay(300);
    const target = mockPatients.find((p) => p.id === id);
    if (!target) {
      throw createApiError(404, "PATIENT_NOT_FOUND", "Không tìm thấy bệnh nhân");
    }

    target.assignedDoctorId = doctorId || null;
    return {
      patientId: target.id,
      doctorId: target.assignedDoctorId,
      assignedAt: new Date().toISOString(),
    };
  },
};

export const api = {
  ...authApi,
  ...userApi,
  ...patientApi,
  async getHealth() {
    return {
      status: "OK",
      timezone: TIMEZONE,
      checked_at: new Date().toISOString(),
    };
  },
};



