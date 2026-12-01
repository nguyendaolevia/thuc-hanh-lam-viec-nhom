const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";
const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";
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

// 2. Quản lý tài khoản & Phân quyền (UI-12)
export const userApi = {
  async list({ role = "", keyword = "", isActive = "", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      if (role) params.set("role", role);
      if (keyword) params.set("keyword", keyword);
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
        u.fullName.toLowerCase().includes(kw);
      return matchRole && matchStatus && matchKw;
    });

    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      role: u.role,
      isActive: u.isActive,
    }));

    return { items, total: filtered.length };
  },

  async create({ username, password, fullName, role }) {
    if (!USE_MOCK) {
      return requestApi("/users", {
        method: "POST",
        body: JSON.stringify({ username, password, fullName, role }),
      });
    }

    await delay(350);
    const exists = mockAccounts.some(
      (u) => u.username.toLowerCase() === String(username || "").trim().toLowerCase()
    );
    if (exists) {
      throw createApiError(409, "USERNAME_EXISTS", "Tên đăng nhập đã tồn tại");
    }

    const newAcc = {
      id: `usr-${Date.now()}`,
      username: username.trim(),
      password: password || "password123",
      fullName: fullName.trim(),
      role,
      isActive: true,
      token: `mock-token-${Date.now()}`,
    };
    mockAccounts = [newAcc, ...mockAccounts];

    return {
      id: newAcc.id,
      username: newAcc.username,
      role: newAcc.role,
      isActive: newAcc.isActive,
    };
  },

  async updateStatus(id, { isActive, reason = "" }) {
    if (!USE_MOCK) {
      return requestApi(`/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      });
    }

    await delay(300);
    const target = mockAccounts.find((u) => u.id === id);
    if (!target) {
      throw createApiError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản");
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
    return {
      id: target.id,
      isActive: target.isActive,
    };
  },

  async resetPassword(id, { newPassword }) {
    if (!USE_MOCK) {
      return requestApi(`/users/${id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ newPassword }),
      });
    }

    await delay(300);
    const target = mockAccounts.find((u) => u.id === id);
    if (!target) {
      throw createApiError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản");
    }

    target.password = newPassword;
    return { message: "Password reset successfully" };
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


