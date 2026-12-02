import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi, patientApi, userApi, api, ROLE_HOME_PATH } from "../api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Table } from "../components/Table";

/** "28/10 09:32" theo giờ Việt Nam. */
function formatAuditTime(iso) {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("day")}/${get("month")} ${get("hour")}:${get("minute")}`;
}

export function Ui12Page() {
  const [accounts, setAccounts] = useState([]);
  const [totalAccounts, setTotalAccounts] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const limit = 6;

  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [actionReason, setActionReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  const [newUsername, setNewUsername] = useState("");
  const [newRole, setNewRole] = useState("PATIENT");
  const [profileCode, setProfileCode] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [createErrors, setCreateErrors] = useState({});
  const [createErrorMsg, setCreateErrorMsg] = useState("");
  const [createSuccessMsg, setCreateSuccessMsg] = useState("");
  const [submittingCreate, setSubmittingCreate] = useState(false);

  const [auditLogs, setAuditLogs] = useState([]);
  const [newFullName, setNewFullName] = useState("");
  const [profileLookup, setProfileLookup] = useState({ status: "idle", data: null, message: "" });

  const roleLabels = {
    PATIENT: "Bệnh nhân",
    DOCTOR: "Bác sĩ",
    STAFF: "Nhân viên y tế",
    ADMIN: "Quản trị viên",
  };

  async function loadAccounts(nextPage = page, preferredId = "") {
    setLoadingList(true);
    setListError("");
    try {
      const isActiveParam =
        statusFilter === "ACTIVE" ? true : statusFilter === "LOCKED" ? false : "";
      const res = await userApi.list({
        role: roleFilter,
        keyword: keyword.trim(),
        isActive: isActiveParam,
        page: nextPage,
        limit,
      });

      const items = Array.isArray(res?.items) ? res.items : [];
      const total = typeof res?.total === "number" ? res.total : items.length;

      setAccounts(items);
      setTotalAccounts(total);

      if (items.length > 0) {
        const targetId = preferredId || selectedAccountId;
        const found = items.find((a) => a.id === targetId) || items[0];
        setSelectedAccountId(found.id);
      } else {
        setSelectedAccountId("");
      }
    } catch (err) {
      setListError(err?.message || "Không thể tải danh sách tài khoản");
      setAccounts([]);
      setTotalAccounts(0);
    } finally {
      setLoadingList(false);
    }
  }

  useState(() => {
    loadAccounts(1, "");
  });

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) || null;

  const AUDIT_ACTIONS = {
    USER_CREATE: ["Cấp", "Cấp tài khoản mới"],
    USER_LOCK: ["Khóa", "Thu hồi phiên đang mở"],
    USER_UNLOCK: ["Mở khóa", "Khôi phục quyền đăng nhập"],
    USER_RESET_PASSWORD: ["Đặt lại mật khẩu", "Buộc đổi ở lần đăng nhập sau"],
  };

  async function loadAuditLogs() {
    try {
      const res = await userApi.auditLogs({ limit: 5 });
      setAuditLogs(
        (res?.items || []).map((log) => {
          const [verb, sub] = AUDIT_ACTIONS[log.action] || [log.action, ""];
          return {
            id: log.id,
            timeText: formatAuditTime(log.at),
            actor: log.actorName || "Hệ thống",
            actionTitle: `${verb} ${log.targetUsername || ""}`.trim(),
            actionSub: [sub, log.targetProfileCode].filter(Boolean).join(" · "),
            reason: log.reason || "—",
          };
        })
      );
    } catch {
      setAuditLogs([]);
    }
  }

  useEffect(() => {
    loadAuditLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đối chiếu mã hồ sơ với máy chủ khi người dùng ngừng gõ
  useEffect(() => {
    const code = profileCode.trim();
    if (!code) {
      setProfileLookup({ status: "idle", data: null, message: "" });
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      setProfileLookup({ status: "loading", data: null, message: "" });
      try {
        const data = await userApi.lookupProfile({ role: newRole, code });
        if (alive) setProfileLookup({ status: "ok", data, message: "" });
      } catch (err) {
        if (alive) setProfileLookup({ status: "error", data: null, message: err?.message || "Không đối chiếu được mã hồ sơ" });
      }
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [profileCode, newRole]);

  async function handleToggleLock() {
    if (!selectedAccount) return;
    setActionError("");
    setActionSuccess("");
    if (!actionReason.trim()) {
      setActionError("Vui lòng nhập lý do thao tác (bắt buộc).");
      return;
    }

    setSubmittingAction(true);
    try {
      const nextActive = !selectedAccount.isActive;
      await userApi.updateStatus(selectedAccount.id, {
        isActive: nextActive,
        reason: actionReason.trim(),
      });
      loadAuditLogs();
      setActionSuccess(
        nextActive
          ? `Đã mở khóa tài khoản ${selectedAccount.username}. Phiên cũ không tự khôi phục, người dùng đăng nhập lại.`
          : `Đã khóa tài khoản ${selectedAccount.username} và thu hồi phiên cũ.`
      );
      setActionReason("");
      await loadAccounts(page, selectedAccount.id);
    } catch (err) {
      setActionError(err?.message || "Không thể cập nhật trạng thái tài khoản");
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleResetPassword() {
    if (!selectedAccount) return;
    setActionError("");
    setActionSuccess("");
    if (!actionReason.trim()) {
      setActionError("Vui lòng nhập lý do thao tác (bắt buộc).");
      return;
    }

    setSubmittingAction(true);
    try {
      const res = await userApi.resetPassword(selectedAccount.id, { reason: actionReason.trim() });
      const tempPass = res?.temporaryPassword;
      loadAuditLogs();
      setActionSuccess(
        `Đã cấp mật khẩu tạm một lần cho ${selectedAccount.username}: ${tempPass} (buộc đổi ở lần đăng nhập sau).`
      );
      setActionReason("");
      await loadAccounts(page, selectedAccount.id);
    } catch (err) {
      setActionError(err?.message || "Không thể đặt lại mật khẩu");
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleCreateAccount(e) {
    e.preventDefault();
    setCreateErrorMsg("");
    setCreateSuccessMsg("");
    const nextErrors = {};
    if (!newUsername.trim()) {
      nextErrors.username = "Vui lòng nhập tên đăng nhập";
    }
    if (!profileCode.trim()) {
      nextErrors.profileCode = "Vui lòng nhập mã hồ sơ đã có";
    } else if (profileLookup.status === "error") {
      nextErrors.profileCode = profileLookup.message;
    }
    if (newRole !== "PATIENT" && !newFullName.trim()) {
      nextErrors.fullName = "Vui lòng nhập họ tên";
    }

    if (Object.keys(nextErrors).length > 0) {
      setCreateErrors(nextErrors);
      return;
    }

    setSubmittingCreate(true);
    try {
      const created = await userApi.create({
        username: newUsername.trim(),
        role: newRole,
        profileCode: profileCode.trim(),
        fullName: newRole === "PATIENT" ? undefined : newFullName.trim(),
        phone: contactPhone.trim() || undefined,
      });
      loadAuditLogs();
      setCreateSuccessMsg(
        `Đã cấp tài khoản ${created.username} (mật khẩu tạm chỉ hiển thị một lần: ${created.temporaryPassword}).`
      );
      setNewUsername("");
      setProfileCode("");
      setNewFullName("");
      setContactPhone("");
      setCreateErrors({});
      await loadAccounts(1, created?.id || "");
    } catch (err) {
      setCreateErrors(err?.fieldErrors || {});
      setCreateErrorMsg(err?.message || "Không thể cấp tài khoản");
    } finally {
      setSubmittingCreate(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalAccounts / limit));
  const startItem = totalAccounts === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(totalAccounts, page * limit);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div>
        <h1 style={{ margin: "0 0 4px", fontSize: "24px", color: "#0f172a" }}>Quản trị tài khoản</h1>
        <p style={{ margin: 0, fontSize: "14px", color: "#64748b" }}>
          Cấp tài khoản, gắn hồ sơ đã có và quản lý trạng thái. Màn hình này không hiển thị nội dung chuyên môn.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.45fr 1fr",
          gap: "18px",
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8e4",
              borderRadius: "12px",
              padding: "18px",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h2 style={{ margin: "0 0 2px", fontSize: "17px", color: "#0f172a" }}>
                Danh sách tài khoản
              </h2>
              <div style={{ fontSize: "13px", color: "#64748b" }}>
                {totalAccounts} tài khoản
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr 1fr", gap: "12px", alignItems: "end" }}>
<div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }}>
                  Tìm kiếm
                </label>
                <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <input
                    type="text"
                    placeholder="Tên đăng nhập hoặc mã hồ sơ..."
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value);
                      setPage(1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") loadAccounts(1, "");
                    }}
                    style={{
                      width: "100%",
                      height: "36px",
                      padding: "0 36px 0 12px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      fontSize: "13.5px",
                      boxSizing: "border-box",
                    }}
                  />
                    <span
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        display: "flex",
                        alignItems: "center",
                        pointerEvents: "none",
                        color: "#94a3b8",
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.35-4.35" />
                      </svg>
                    </span>
                </div>
              </div>
<div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }}>
                    Vai trò
                  </label>
                  <select
                    value={roleFilter}
                    onChange={(e) => {
                      setRoleFilter(e.target.value);
                      setPage(1);
                    }}
                    style={{
                      width: "100%",
                      height: "36px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      fontSize: "13.5px",
                    }}
                  >
                    <option value="">Tất cả</option>
                    <option value="PATIENT">Bệnh nhân</option>
                    <option value="DOCTOR">Bác sĩ</option>
                    <option value="STAFF">Nhân viên y tế</option>
                    <option value="ADMIN">Quản trị viên</option>
                  </select>
                </div>
<div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }}>
                    Trạng thái
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    style={{
                      width: "100%",
                      height: "36px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      fontSize: "13.5px",
                    }}
                  >
                    <option value="">Tất cả</option>
                    <option value="ACTIVE">Hoạt động</option>
                    <option value="LOCKED">Đã khóa</option>
                  </select>
                </div>
              </div>
            </div>

            {loadingList ? (
              <StateBlock status="loading" loadingMessage="Đang tải danh sách tài khoản..." />
            ) : listError ? (
              <StateBlock
                status="error"
                errorTitle="Lỗi tải danh sách"
                errorMessage={listError}
                onRetry={() => loadAccounts(page, selectedAccountId)}
              />
            ) : accounts.length === 0 ? (
              <StateBlock status="empty" emptyTitle="Không có tài khoản phù hợp" />
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #e2e8e4", color: "#64748b", textAlign: "left" }}>
                      <th style={{ padding: "8px", fontWeight: 600 }}>Tên đăng nhập</th>
                      <th style={{ padding: "8px", fontWeight: 600 }}>Vai trò</th>
                      <th style={{ padding: "8px", fontWeight: 600 }}>Hồ sơ liên kết</th>
                      <th style={{ padding: "8px", fontWeight: 600 }}>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((acc) => {
                      const isSelected = acc.id === selectedAccountId;
                      const isLocked = acc.isActive === false;
                      const isPendingChange = !isLocked && acc.mustChangePassword;

                      return (
                        <tr
                          key={acc.id}
                          onClick={() => {
                            setSelectedAccountId(acc.id);
                            setActionError("");
                            setActionSuccess("");
                          }}
                          style={{
                            cursor: "pointer",
                            background: isSelected ? "#eef7f4" : "transparent",
                            borderBottom: "1px solid #f1f5f9",
                          }}
                        >
                          <td style={{ padding: "10px 8px" }}>
                            <div style={{ fontWeight: 600, color: "#0f172a" }}>{acc.username}</div>
                            <div style={{ fontSize: "12px", color: "#64748b" }}>{acc.fullName}</div>
                          </td>
                          <td style={{ padding: "10px 8px", color: "#334155" }}>
                            {roleLabels[acc.role] || acc.role}
                          </td>
                          <td style={{ padding: "10px 8px", color: "#334155" }}>
                            {acc.profileCode || acc.id}
                          </td>
                          <td style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>
                            {isLocked ? (
                              <span
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: "999px",
                                  background: "#fee2e2",
                                  color: "#b91c1c",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                }}
                              >
                                • Đã khóa
                              </span>
                            ) : isPendingChange ? (
                              <span
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: "999px",
                                  background: "#ffedd5",
                                  color: "#c2410c",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                }}
                              >
                                • Chờ đổi mật khẩu
                              </span>
                            ) : (
                              <span
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: "999px",
                                  background: "#dcfce7",
                                  color: "#15803d",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                }}
                              >
                                • Hoạt động
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div
              style={{
                marginTop: "12px",
                paddingTop: "10px",
                borderTop: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "12.5px",
                color: "#64748b",
              }}
            >
              <div>
                Hiển thị {startItem}–{endItem} trên {totalAccounts} tài khoản
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    const next = page - 1;
                    setPage(next);
                    loadAccounts(next, selectedAccountId);
                  }}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    cursor: page <= 1 ? "not-allowed" : "pointer",
                  }}
                >
                  {'< Trước'}
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    const next = page + 1;
                    setPage(next);
                    loadAccounts(next, selectedAccountId);
                  }}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    cursor: page >= totalPages ? "not-allowed" : "pointer",
                  }}
                >
                  {'Sau >'}
                </button>
              </div>
            </div>
          </div>

          {selectedAccount && (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8e4",
                borderRadius: "12px",
                padding: "18px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                <div style={{ fontWeight: 700, fontSize: "16px", color: "#0f172a" }}>
                  {selectedAccount.username}
                </div>
                <span
                  style={{
                    padding: "3px 10px",
                    borderRadius: "999px",
                    background: selectedAccount.isActive === false ? "#fee2e2" : "#dcfce7",
                    color: selectedAccount.isActive === false ? "#b91c1c" : "#15803d",
                    fontSize: "12px",
                    fontWeight: 600,
                  }}
                >
                  • {selectedAccount.isActive === false ? "Đã khóa" : "Hoạt động"}
                </span>
              </div>
              <div style={{ fontSize: "12.5px", color: "#64748b", marginBottom: "14px" }}>
                {selectedAccount.fullName} · {roleLabels[selectedAccount.role] || selectedAccount.role} · {selectedAccount.profileCode || selectedAccount.id}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", marginBottom: "6px" }}>
                <label style={{ fontWeight: 600, color: "#0f172a" }}>Lý do thao tác</label>
                <span style={{ color: "#94a3b8" }}>Bắt buộc</span>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <input
                  type="text"
                  placeholder="Quên mật khẩu tại quầy"
                  value={actionReason}
                  disabled={submittingAction}
                  onChange={(e) => setActionReason(e.target.value)}
                  style={{
                    flex: "1 1 200px",
                    height: "36px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "13.5px",
                  }}
                />
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={handleToggleLock}
                  style={{
                    height: "36px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #fca5a5",
                    background: "#ffffff",
                    color: "#dc2626",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  🔒 {selectedAccount.isActive === false ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                </button>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={handleResetPassword}
                  style={{
                    height: "36px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#0f172a",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  🔑 Đặt lại mật khẩu
                </button>
              </div>

              {actionError && (
                <div style={{ fontSize: "12.5px", color: "#dc2626", marginTop: "8px" }}>{actionError}</div>
              )}
              {actionSuccess && (
                <div style={{ fontSize: "12.5px", color: "#065f46", marginTop: "8px" }}>{actionSuccess}</div>
              )}

              <div style={{ fontSize: "12px", color: "#64748b", marginTop: "10px" }}>
                ✓ Mỗi thao tác cần xác nhận. Khóa hoặc đặt lại làm phiên cũ mất hiệu lực ngay; không thể khóa quản trị viên hoạt động cuối cùng.
              </div>
            </div>
          )}

          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8e4",
              borderRadius: "12px",
              padding: "18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "12px" }}>
              <h2 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>Lịch sử quản trị</h2>
              <span style={{ fontSize: "12px", color: "#64748b" }}>Không lưu mật khẩu hoặc mật khẩu tạm.</span>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #e2e8e4", color: "#64748b", textAlign: "left" }}>
                    <th style={{ padding: "8px", fontWeight: 600 }}>Thời điểm</th>
                    <th style={{ padding: "8px", fontWeight: 600 }}>Người thực hiện</th>
                    <th style={{ padding: "8px", fontWeight: 600 }}>Hành động</th>
                    <th style={{ padding: "8px", fontWeight: 600 }}>Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "10px 8px", color: "#475569", whiteSpace: "nowrap" }}>{log.timeText}</td>
                      <td style={{ padding: "10px 8px", color: "#334155", whiteSpace: "nowrap" }}>{log.actor}</td>
                      <td style={{ padding: "10px 8px" }}>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>{log.actionTitle}</div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>{log.actionSub}</div>
                      </td>
                      <td style={{ padding: "10px 8px", color: "#334155" }}>{log.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8e4",
            borderRadius: "12px",
            padding: "18px",
          }}
        >
          <h2 style={{ margin: "0 0 2px", fontSize: "17px", color: "#0f172a" }}>Cấp tài khoản mới</h2>
          <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748b" }}>
            Gắn với hồ sơ đã có. Mỗi tài khoản một vai trò.
          </p>

          {createErrorMsg && (
            <div style={{ marginBottom: "12px" }}>
              <StateBlock status="error" errorTitle="Không thể cấp tài khoản" errorMessage={createErrorMsg} />
            </div>
          )}
          {createSuccessMsg && (
            <div
              style={{
                marginBottom: "12px",
                padding: "10px 12px",
                borderRadius: "8px",
                background: "#ecfdf5",
                color: "#065f46",
                fontSize: "13px",
              }}
            >
              {createSuccessMsg}
            </div>
          )}

          <form onSubmit={handleCreateAccount} noValidate style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div>
              <Input
                name="newUsername"
                label="Tên đăng nhập"
                placeholder="ngocquynh.bn2071"
                value={newUsername}
                error={createErrors.username}
                disabled={submittingCreate}
                onChange={(e) => setNewUsername(e.target.value)}
              />
              <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                Không trùng với tài khoản đã có.
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: "#0f172a", marginBottom: "6px" }}>
                Vai trò
              </label>
              <select
                value={newRole}
                disabled={submittingCreate}
                onChange={(e) => setNewRole(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  padding: "0 10px",
                  fontSize: "14px",
                }}
              >
                <option value="PATIENT">Bệnh nhân</option>
                <option value="DOCTOR">Bác sĩ</option>
                <option value="STAFF">Nhân viên y tế</option>
                <option value="ADMIN">Quản trị viên</option>
              </select>
            </div>

            <div>
              <Input
                name="profileCode"
                label="Mã hồ sơ đã có"
                placeholder="BN-2071"
                value={profileCode}
                error={createErrors.profileCode}
                disabled={submittingCreate}
                onChange={(e) => setProfileCode(e.target.value)}
              />
              <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                Mã do nhân viên đối chiếu trước khi cấp.
              </div>
            </div>

            {profileLookup.status === "loading" && (
              <div style={{ fontSize: "13px", color: "var(--muted)" }}>Đang đối chiếu mã hồ sơ…</div>
            )}
            {profileLookup.status === "ok" && (
              <div
                role="status"
                style={{
                  padding: "10px 12px",
                  borderRadius: "8px",
                  background: "var(--success-soft, #e7f5ec)",
                  color: "var(--success, #15803d)",
                  fontSize: "13px",
                }}
              >
                <div style={{ fontWeight: 600 }}>✓ {newRole === "PATIENT" ? "Đã tìm thấy hồ sơ phù hợp" : "Mã nhân viên hợp lệ"}</div>
                <div style={{ color: "var(--ink)" }}>
                  {profileLookup.data?.fullName ? `${profileLookup.data.fullName} · ` : ""}
                  {profileLookup.data?.profileCode}
                </div>
                <div style={{ color: "var(--muted)" }}>
                  {newRole === "PATIENT" ? "Hồ sơ chưa liên kết tài khoản nào" : "Chưa có tài khoản nào dùng mã này"}
                </div>
              </div>
            )}
            {profileLookup.status === "error" && (
              <div
                role="alert"
                style={{
                  padding: "10px 12px",
                  borderRadius: "8px",
                  background: "var(--danger-soft)",
                  color: "var(--danger)",
                  fontSize: "13px",
                }}
              >
                {profileLookup.message}
              </div>
            )}

            {newRole !== "PATIENT" && (
              <Input
                name="newFullName"
                label="Họ tên"
                placeholder="BS. Trần Minh Đức"
                value={newFullName}
                error={createErrors.fullName}
                disabled={submittingCreate}
                onChange={(e) => setNewFullName(e.target.value)}
              />
            )}

            <Input
              name="contactPhone"
              label="Số điện thoại liên hệ"
              placeholder="0905 778 120"
              value={contactPhone}
              disabled={submittingCreate}
              onChange={(e) => setContactPhone(e.target.value)}
            />

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#0f172a", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked
                disabled
                readOnly
              />
              <span>Bắt buộc đổi mật khẩu ở lần đăng nhập đầu</span>
              <span style={{ color: "#94a3b8", marginLeft: "auto" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
            </label>

            <button
              type="submit"
              disabled={submittingCreate}
              style={{
                width: "100%",
                height: "40px",
                borderRadius: "8px",
                border: "none",
                background: "#0f766e",
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {submittingCreate ? (
                "Đang cấp tài khoản..."
              ) : (
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <line x1="19" y1="8" x2="19" y2="14" />
                    <line x1="22" y1="11" x2="16" y2="11" />
                  </svg>
                  <span>Kiểm tra và cấp tài khoản</span>
                </span>
              )}
            </button>

            <div style={{ fontSize: "12px", color: "#64748b", lineHeight: 1.45 }}>
              ⓘ Mật khẩu tạm chỉ hiển thị một lần khi cấp, không xuất hiện trong danh sách hay nhật ký.
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

