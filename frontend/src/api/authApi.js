import { USE_MOCK, delay, createApiError, getAccessToken, setAccessToken, requestApi, mockAccounts } from "./client";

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
    if (acc.isActive === false || acc.status === "LOCKED") {
      throw createApiError(
        423,
        "ACCOUNT_LOCKED",
        "Tài khoản đang bị khóa. Vui lòng liên hệ quầy tiếp nhận hoặc Hotline 1900 1234"
      );
    }

    setAccessToken(acc.token);
    return {
      accessToken: acc.token,
      role: acc.role,
      mustChangePassword: Boolean(acc.mustChangePassword || acc.status === "PENDING_PASSWORD"),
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
    if (!acc || acc.isActive === false || acc.status === "LOCKED") {
      throw createApiError(401, "UNAUTHORIZED", "Chưa đăng nhập");
    }

    return {
      id: acc.id,
      username: acc.username,
      fullName: acc.fullName,
      role: acc.role,
      mustChangePassword: Boolean(acc.mustChangePassword || acc.status === "PENDING_PASSWORD"),
      patientCode: acc.role === "PATIENT" ? acc.patientCode || "BN-2048" : null,
      departmentName: acc.role === "DOCTOR" || acc.role === "STAFF" ? acc.departmentName || "Khoa Tim mạch" : null,
    };
  },

  async changePassword({ currentPassword, newPassword }) {
    if (!USE_MOCK) {
      const data = await requestApi("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      // Backend đã thu hồi toàn bộ phiên sau đổi mật khẩu; xóa token cục bộ luôn, không gọi lại /auth/logout.
      setAccessToken(null);
      return data;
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
    if (acc.status === "PENDING_PASSWORD") acc.status = "ACTIVE";
    setAccessToken(null);
    return { message: "Password updated" };
  },
};
