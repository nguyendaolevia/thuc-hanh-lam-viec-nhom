const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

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

export async function requestApi(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const err = new Error(payload?.message || "Lỗi gọi máy chủ");
    err.code = payload?.code || `HTTP_${response.status}`;
    err.fieldErrors = payload?.fieldErrors || {};
    err.status = response.status;
    throw err;
  }

  return payload;
}

export const ROLE_HOME_PATH = {
  PATIENT: "/ui-02",
  DOCTOR: "/ui-09",
  STAFF: "/ui-09",
  ADMIN: "/ui-12",
};

export const api = {
  async getHealth() {
    return {
      status: "OK",
      timezone: TIMEZONE,
      checked_at: "2026-11-22T08:17:00.000Z",
    };
  },

  async login({ login_name, password }) {
    const fieldErrors = {};
    if (!login_name) fieldErrors.login_name = "Vui lòng nhập tài khoản";
    if (!password) fieldErrors.password = "Vui lòng nhập mật khẩu";

    if (Object.keys(fieldErrors).length > 0) {
      const err = new Error("Vui lòng kiểm tra lại thông tin đăng nhập");
      err.code = "VALIDATION_ERROR";
      err.fieldErrors = fieldErrors;
      throw err;
    }

    const mustChangePassword = login_name.toLowerCase().startsWith("moi_");

    return {
      user_id: "USR-2048",
      login_name,
      full_name: "Trần Thị Cẩm Giang",
      role: "PATIENT",
      must_change_password: mustChangePassword,
      logged_in_at: new Date().toISOString(),
    };
  },

  async changePassword({ current_password, new_password, confirm_password }) {
    const fieldErrors = {};
    if (!current_password) fieldErrors.current_password = "Vui lòng nhập mật khẩu hiện tại";
    if (!new_password || new_password.length < 10) {
      fieldErrors.new_password = "Mật khẩu mới cần tối thiểu 10 ký tự";
    }
    if (new_password !== confirm_password) {
      fieldErrors.confirm_password = "Mật khẩu xác nhận chưa khớp";
    }

    if (Object.keys(fieldErrors).length > 0) {
      const err = new Error("Thông tin đổi mật khẩu chưa hợp lệ");
      err.code = "VALIDATION_ERROR";
      err.fieldErrors = fieldErrors;
      throw err;
    }

    return {
      updated: true,
      require_relogin: true,
      updated_at: new Date().toISOString(),
    };
  },

  async getCurrentSession() {
    return {
      authenticated: true,
      user: {
        user_id: "USR-2048",
        full_name: "Trần Thị Cẩm Giang",
        role: "PATIENT",
      },
    };
  },
};
