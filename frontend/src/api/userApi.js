import { USE_MOCK, delay, createApiError, getAccessToken, requestApi, mockAccounts } from "./client";

export const userApi = {
  async list({ role = "", keyword = "", status = "", isActive = "", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      if (role) params.set("role", role);
      if (keyword) params.set("keyword", keyword);
      if (status) params.set("status", status);
      params.set("page", String(page));
      params.set("limit", String(limit));
      return requestApi(`/users?${params.toString()}`, { method: "GET" });
    }

    await delay(300);
    const kw = String(keyword || "").trim().toLowerCase();
    const filtered = mockAccounts.filter((u) => {
      const matchRole = !role || u.role === role;
      const matchStatus =
        (!status || u.status === status) &&
        (isActive === "" || String(u.isActive) === String(isActive));
      const matchKw =
        !kw ||
        String(u.username || "").toLowerCase().includes(kw) ||
        String(u.fullName || "").toLowerCase().includes(kw) ||
        String(u.profileCode || "").toLowerCase().includes(kw);
      return matchRole && matchStatus && matchKw;
    });

    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      role: u.role,
      status: u.status || (u.isActive === false ? "LOCKED" : "ACTIVE"),
      profileCode: u.profileCode || u.id,
      isActive: u.isActive,
    }));

    return { items, total: filtered.length };
  },

  async create({ username, password, fullName, role, profileCode = "", phone = "" }) {
    if (!USE_MOCK) {
      return requestApi("/users", {
        method: "POST",
        body: JSON.stringify({ username, password, fullName, role, profileCode, phone }),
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
      fullName: (fullName || profileCode || username).trim(),
      role,
      status: "PENDING_PASSWORD",
      profileCode: profileCode || `usr-${Date.now()}`,
      phone,
      isActive: true,
      token: `mock-token-${Date.now()}`,
    };
    mockAccounts.unshift(newAcc);

    return {
      id: newAcc.id,
      username: newAcc.username,
      role: newAcc.role,
      status: newAcc.status,
      isActive: newAcc.isActive,
    };
  },

  async updateStatus(id, { isActive, status = "", reason = "" }) {
    if (!USE_MOCK) {
      return requestApi(`/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive, status, reason }),
      });
    }

    await delay(300);
    const target = mockAccounts.find((u) => u.id === id);
    if (!target) {
      throw createApiError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản");
    }
    const nextActive = status ? status !== "LOCKED" : Boolean(isActive);
    const currentToken = getAccessToken();
    if (!nextActive && target.token === currentToken) {
      throw createApiError(
        400,
        "CANNOT_LOCK_SELF",
        "Không thể tự khóa tài khoản đang đăng nhập"
      );
    }

    target.isActive = nextActive;
    target.status = status || (nextActive ? "ACTIVE" : "LOCKED");
    target.lockReason = !nextActive ? reason : "";
    return {
      id: target.id,
      status: target.status,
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
    target.status = "PENDING_PASSWORD";
    return { message: "Password reset successfully" };
  },
};
