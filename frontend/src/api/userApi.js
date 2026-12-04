// UI-12 Quản trị tài khoản — hợp đồng: docs/api.md mục 2
import {
  USE_MOCK,
  delay,
  createApiError,
  getAccessToken,
  requestApi,
  mockAccounts,
  mockPatients,
} from "./client";

const makeTempPassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  while (!/[A-Z]/.test(out) || !/[a-z]/.test(out) || !/\d/.test(out)) {
    out = Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  }
  return out;
};

const mockAuditLogs = [];
const mockAudit = (action, target, reason) => {
  mockAuditLogs.unshift({
    id: `log-${Date.now()}`,
    at: new Date().toISOString(),
    action,
    actorUsername: "admin",
    actorName: "Lê Thu Hà",
    targetUsername: target.username,
    targetProfileCode: target.profileCode || null,
    reason: reason || null,
  });
};

const normCode = (c) => String(c || "").replace(/-/g, "").toUpperCase();

export const userApi = {
  async list({ role = "", keyword = "", status = "", isActive = "", page = 1, limit = 20 } = {}) {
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
        (!status || u.status === status) &&
        (isActive === "" || String(u.isActive) === String(isActive));
      const matchKw =
        !kw ||
        String(u.username || "").toLowerCase().includes(kw) ||
        String(u.fullName || "").toLowerCase().includes(kw) ||
        normCode(u.profileCode).includes(normCode(kw));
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
      mustChangePassword: Boolean(u.mustChangePassword) || u.status === "PENDING_PASSWORD",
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
    if (mockAccounts.some((u) => normCode(u.profileCode) === normCode(code))) {
      throw createApiError(409, "PROFILE_ALREADY_LINKED", `Hồ sơ ${code} đã được liên kết với tài khoản khác`);
    }
    if (role === "PATIENT") {
      const patient = mockPatients.find((pt) => normCode(pt.code) === normCode(code));
      if (!patient) throw createApiError(404, "PROFILE_NOT_FOUND", `Không tìm thấy hồ sơ có mã ${code}`);
      return { profileCode: patient.code, fullName: patient.fullName, phone: patient.phone, role };
    }
    return { profileCode: String(code).toUpperCase(), role };
  },

  /** Danh mục khoa (GET /departments) cho UI-12 cấp tài khoản nhân viên / bác sĩ. */
  async departments() {
    if (!USE_MOCK) {
      return requestApi("/departments", { method: "GET" });
    }
    await delay(100);
    return [
      { id: "1", code: "NOI", name: "Khoa Nội tổng quát" },
      { id: "2", code: "TIM", name: "Khoa Tim mạch" },
      { id: "3", code: "NOI_TIET", name: "Khoa Nội tiết" },
    ];
  },

  /** Máy chủ sinh mật khẩu tạm, trả về một lần trong `temporaryPassword`. */
  async create({ username, role, profileCode, fullName, phone, departmentId }) {
    if (!USE_MOCK) {
      return requestApi("/users", {
        method: "POST",
        body: JSON.stringify({
          username,
          role,
          profileCode,
          fullName,
          phone,
          departmentId: departmentId || undefined,
        }),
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
      status: "PENDING_PASSWORD",
      mustChangePassword: true,
      profileCode: profile.profileCode,
      phone,
      isActive: true,
      token: `mock-token-${Date.now()}`,
    };
    mockAccounts.unshift(newAcc);
    mockAudit("USER_CREATE", newAcc, `Cấp tài khoản ${role}, hồ sơ ${newAcc.profileCode}`);

    return {
      id: newAcc.id,
      username: newAcc.username,
      fullName: newAcc.fullName,
      role: newAcc.role,
      status: newAcc.status,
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
    const nextActive = Boolean(isActive);
    if (!nextActive && target.token === getAccessToken()) {
      throw createApiError(400, "CANNOT_LOCK_SELF", "Không thể tự khóa tài khoản đang đăng nhập");
    }
    if (!nextActive && target.role === "ADMIN" && target.isActive !== false) {
      const activeAdmins = mockAccounts.filter((u) => u.role === "ADMIN" && u.isActive !== false).length;
      if (activeAdmins <= 1) {
        throw createApiError(409, "LAST_ADMIN", "Phải luôn còn ít nhất một quản trị viên đang hoạt động");
      }
    }

    target.isActive = nextActive;
    target.status = nextActive ? "ACTIVE" : "LOCKED";
    target.lockReason = nextActive ? "" : reason;
    mockAudit(nextActive ? "USER_UNLOCK" : "USER_LOCK", target, reason);
    return { id: target.id, status: target.status, isActive: target.isActive };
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
    target.status = "PENDING_PASSWORD";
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
    return { items: mockAuditLogs.slice((page - 1) * limit, page * limit), total: mockAuditLogs.length };
  },
};
