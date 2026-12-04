import { useCallback, useEffect, useState } from "react";
import { userApi } from "../api";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { Icon } from "./aptIcons";
import "./accounts.css";

/** "28/10 09:32" theo giờ Việt Nam. */
function formatAuditTime(iso) {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("day")}/${get("month")} ${get("hour")}:${get("minute")}`;
}

const ROLE_LABELS = {
  PATIENT: "Bệnh nhân",
  DOCTOR: "Bác sĩ",
  STAFF: "Nhân viên y tế",
  ADMIN: "Quản trị viên",
};

const AUDIT_ACTIONS = {
  USER_CREATE: ["Cấp", "Cấp tài khoản mới"],
  USER_LOCK: ["Khóa", "Thu hồi phiên đang mở"],
  USER_UNLOCK: ["Mở khóa", "Khôi phục quyền đăng nhập"],
  USER_RESET_PASSWORD: ["Đặt lại mật khẩu", "Buộc đổi ở lần đăng nhập sau"],
};

const ACCOUNT_LIMIT = 6;
const AUDIT_LIMIT = 6;

function AccountStatusPill({ account }) {
  const isLocked = account?.isActive === false;
  const isPendingChange = !isLocked && Boolean(account?.mustChangePassword);
  if (isLocked) {
    return <span className="acc-pill acc-pill--locked">• Đã khóa</span>;
  }
  if (isPendingChange) {
    return <span className="acc-pill acc-pill--pending">• Chờ đổi mật khẩu</span>;
  }
  return <span className="acc-pill acc-pill--active">• Hoạt động</span>;
}

export function Ui12Page() {
  const [accounts, setAccounts] = useState([]);
  const [totalAccounts, setTotalAccounts] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [actionReason, setActionReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null); // { type: "lock"|"unlock"|"reset", account, reason }

  const [departments, setDepartments] = useState([]);
  const [newUsername, setNewUsername] = useState("");
  const [newRole, setNewRole] = useState("PATIENT");
  const [newDepartmentId, setNewDepartmentId] = useState("");
  const [profileCode, setProfileCode] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [createErrors, setCreateErrors] = useState({});
  const [createErrorMsg, setCreateErrorMsg] = useState("");
  const [createSuccessMsg, setCreateSuccessMsg] = useState("");
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [profileLookup, setProfileLookup] = useState({ status: "idle", data: null, message: "" });

  const [auditLogs, setAuditLogs] = useState([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditStatus, setAuditStatus] = useState("loading");
  const [auditError, setAuditError] = useState("");

  // Debounce từ khóa tìm kiếm để tự động lọc sau khi dừng gõ.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  const loadAccounts = useCallback(
    async (targetPage = page, preferredId = "") => {
      setLoadingList(true);
      setListError("");
      try {
        const isActiveParam =
          statusFilter === "ACTIVE" ? true : statusFilter === "LOCKED" ? false : "";
        const res = await userApi.list({
          role: roleFilter,
          keyword: debouncedKeyword,
          isActive: isActiveParam,
          page: targetPage,
          limit: ACCOUNT_LIMIT,
        });

        const items = Array.isArray(res?.items) ? res.items : [];
        const total = typeof res?.total === "number" ? res.total : items.length;

        setAccounts(items);
        setTotalAccounts(total);

        setSelectedAccountId((prevId) => {
          if (items.length === 0) return "";
          const targetId = preferredId || prevId;
          const found = items.find((a) => a.id === targetId) || items[0];
          return found.id;
        });
      } catch (err) {
        setListError(err?.message || "Không thể tải danh sách tài khoản");
        setAccounts([]);
        setTotalAccounts(0);
      } finally {
        setLoadingList(false);
      }
    },
    [roleFilter, statusFilter, debouncedKeyword, page]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAccounts(page, "");
    });
    return () => {
      active = false;
    };
  }, [loadAccounts, page]);

  useEffect(() => {
    userApi
      .departments()
      .then((list) => setDepartments(Array.isArray(list) ? list : []))
      .catch(() => setDepartments([]));
  }, []);

  const loadAuditLogs = useCallback(async (targetPage = auditPage) => {
    setAuditStatus("loading");
    setAuditError("");
    try {
      const res = await userApi.auditLogs({ page: targetPage, limit: AUDIT_LIMIT });
      const rows = (res?.items || []).map((log) => {
        const [verb, sub] = AUDIT_ACTIONS[log.action] || [log.action, ""];
        return {
          id: log.id,
          timeText: formatAuditTime(log.at),
          actor: log.actorName || "Hệ thống",
          actionTitle: `${verb} ${log.targetUsername || ""}`.trim(),
          actionSub: [sub, log.targetProfileCode].filter(Boolean).join(" · "),
          reason: log.reason || "—",
        };
      });
      setAuditLogs(rows);
      setAuditTotal(typeof res?.total === "number" ? res.total : rows.length);
      setAuditStatus(rows.length > 0 ? "ready" : "empty");
    } catch (err) {
      setAuditLogs([]);
      setAuditTotal(0);
      setAuditError(err?.message || "Không thể tải lịch sử quản trị");
      setAuditStatus("error");
    }
  }, [auditPage]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAuditLogs(auditPage);
    });
    return () => {
      active = false;
    };
  }, [loadAuditLogs, auditPage]);

  // Đóng hộp thoại xác nhận khi nhấn Escape.
  useEffect(() => {
    if (!confirmDialog) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !submittingAction) setConfirmDialog(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirmDialog, submittingAction]);

  // Đối chiếu mã hồ sơ với máy chủ khi người dùng ngừng gõ.
  useEffect(() => {
    const code = profileCode.trim();
    if (!code) {
      const clearTimer = setTimeout(() => {
        setProfileLookup({ status: "idle", data: null, message: "" });
      }, 0);
      return () => clearTimeout(clearTimer);
    }
    let alive = true;
    const timer = setTimeout(async () => {
      setProfileLookup({ status: "loading", data: null, message: "" });
      try {
        const data = await userApi.lookupProfile({ role: newRole, code });
        if (alive) setProfileLookup({ status: "ok", data, message: "" });
      } catch (err) {
        if (alive) {
          setProfileLookup({
            status: "error",
            data: null,
            message: err?.message || "Không đối chiếu được mã hồ sơ",
          });
        }
      }
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [profileCode, newRole]);

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) || null;
  const needsDepartment = newRole === "STAFF" || newRole === "DOCTOR";

  function requestToggleLock() {
    if (!selectedAccount || submittingAction) return;
    setActionError("");
    setActionSuccess("");
    const reason = actionReason.trim();
    if (!reason) {
      setActionError("Vui lòng nhập lý do thao tác (bắt buộc khi khóa hoặc mở khóa).");
      return;
    }
    if (reason.length > 255) {
      setActionError("Lý do tối đa 255 ký tự.");
      return;
    }
    setConfirmDialog({
      type: selectedAccount.isActive === false ? "unlock" : "lock",
      account: selectedAccount,
      reason,
    });
  }

  function requestResetPassword() {
    if (!selectedAccount || submittingAction) return;
    setActionError("");
    setActionSuccess("");
    const reason = actionReason.trim();
    if (reason.length > 255) {
      setActionError("Lý do tối đa 255 ký tự.");
      return;
    }
    setConfirmDialog({
      type: "reset",
      account: selectedAccount,
      reason,
    });
  }

  async function executeConfirmedAction() {
    if (!confirmDialog || submittingAction) return;
    const { type, account, reason } = confirmDialog;
    setSubmittingAction(true);
    setActionError("");
    setActionSuccess("");
    try {
      if (type === "reset") {
        const res = await userApi.resetPassword(account.id, { reason });
        const tempPass = res?.temporaryPassword;
        setActionSuccess(
          `Đã cấp mật khẩu tạm một lần cho ${account.username}: ${tempPass} (buộc đổi ở lần đăng nhập sau).`
        );
      } else {
        const nextActive = type === "unlock";
        await userApi.updateStatus(account.id, {
          isActive: nextActive,
          reason,
        });
        setActionSuccess(
          nextActive
            ? `Đã mở khóa tài khoản ${account.username}. Phiên cũ không tự khôi phục, người dùng đăng nhập lại.`
            : `Đã khóa tài khoản ${account.username} và thu hồi phiên cũ.`
        );
      }
      setConfirmDialog(null);
      setActionReason("");
      setAuditPage(1);
      loadAuditLogs(1);
      await loadAccounts(page, account.id);
    } catch (err) {
      setConfirmDialog(null);
      setActionError(err?.message || "Không thể thực hiện thao tác trên tài khoản");
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleCreateAccount(e) {
    e.preventDefault();
    if (submittingCreate) return;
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
    if (needsDepartment && !newDepartmentId) {
      nextErrors.departmentId = "Vui lòng chọn khoa công tác";
    }
    const cleanPhone = contactPhone.trim().replace(/\s+/g, "");
    if (cleanPhone && !/^0\d{9}$/.test(cleanPhone)) {
      nextErrors.phone = "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0";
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
        phone: cleanPhone || undefined,
        departmentId: needsDepartment ? newDepartmentId : undefined,
      });
      setAuditPage(1);
      loadAuditLogs(1);
      setCreateSuccessMsg(
        `Đã cấp tài khoản ${created.username} (mật khẩu tạm chỉ hiển thị một lần: ${created.temporaryPassword}).`
      );
      setNewUsername("");
      setProfileCode("");
      setNewFullName("");
      setNewDepartmentId("");
      setContactPhone("");
      setCreateErrors({});
      setPage(1);
      await loadAccounts(1, created?.id || "");
    } catch (err) {
      setCreateErrors(err?.fieldErrors || {});
      setCreateErrorMsg(err?.message || "Không thể cấp tài khoản");
    } finally {
      setSubmittingCreate(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalAccounts / ACCOUNT_LIMIT));
  const startItem = totalAccounts === 0 ? 0 : (page - 1) * ACCOUNT_LIMIT + 1;
  const endItem = Math.min(totalAccounts, page * ACCOUNT_LIMIT);

  const auditTotalPages = Math.max(1, Math.ceil(auditTotal / AUDIT_LIMIT));

  return (
    <div className="acc-page">
      <div className="acc-head">
        <h1>Quản trị tài khoản</h1>
        <p>Cấp tài khoản, gắn hồ sơ đã có và quản lý trạng thái. Màn hình này không hiển thị nội dung chuyên môn.</p>
      </div>

      <div className="acc-grid">
        <div className="acc-col">
          <section className="acc-card">
            <div style={{ marginBottom: "14px" }}>
              <h2 className="acc-card__title">Danh sách tài khoản</h2>
              <p className="acc-card__sub">{totalAccounts} tài khoản</p>
            </div>

            <div className="acc-filters">
              <div className="acc-field">
                <label htmlFor="ui12-search">Tìm kiếm</label>
                <div className="acc-search-wrap">
                  <input
                    id="ui12-search"
                    type="text"
                    className="acc-input acc-input--search"
                    placeholder="Tên đăng nhập hoặc mã hồ sơ..."
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value);
                      setPage(1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        setPage(1);
                        setDebouncedKeyword(keyword.trim());
                      }
                    }}
                  />
                  <span className="acc-search-icon">
                    <Icon name="search" size={16} />
                  </span>
                </div>
              </div>

              <div className="acc-field">
                <label htmlFor="ui12-role-filter">Vai trò</label>
                <select
                  id="ui12-role-filter"
                  className="acc-select"
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  <option value="PATIENT">Bệnh nhân</option>
                  <option value="DOCTOR">Bác sĩ</option>
                  <option value="STAFF">Nhân viên y tế</option>
                  <option value="ADMIN">Quản trị viên</option>
                </select>
              </div>

              <div className="acc-field">
                <label htmlFor="ui12-status-filter">Trạng thái</label>
                <select
                  id="ui12-status-filter"
                  className="acc-select"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="LOCKED">Đã khóa</option>
                </select>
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
              <StateBlock
                status="empty"
                emptyTitle="Không có tài khoản phù hợp"
                emptyDescription="Thử đổi từ khóa tìm kiếm, vai trò hoặc trạng thái để xem tài khoản khác."
              />
            ) : (
              <div className="acc-table-wrap">
                <table className="acc-table">
                  <thead>
                    <tr>
                      <th>Tên đăng nhập</th>
                      <th>Vai trò</th>
                      <th>Hồ sơ liên kết</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((acc) => {
                      const isSelected = acc.id === selectedAccountId;
                      return (
                        <tr
                          key={acc.id}
                          className={`acc-row ${isSelected ? "is-selected" : ""}`}
                          onClick={() => {
                            setSelectedAccountId(acc.id);
                            setActionError("");
                            setActionSuccess("");
                          }}
                        >
                          <td>
                            <div style={{ fontWeight: 600 }}>{acc.username}</div>
                            <div style={{ fontSize: "12px", color: "var(--muted)" }}>{acc.fullName}</div>
                          </td>
                          <td>
                            <div>{ROLE_LABELS[acc.role] || acc.role}</div>
                            {acc.departmentName && (
                              <div style={{ fontSize: "11.5px", color: "var(--muted)" }}>{acc.departmentName}</div>
                            )}
                          </td>
                          <td>{acc.profileCode || acc.id}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <AccountStatusPill account={acc} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {totalAccounts > 0 && !listError && (
              <div className="acc-pager">
                <div>
                  Hiển thị {startItem}–{endItem} trên {totalAccounts} tài khoản
                </div>
                <div className="acc-pager__btns">
                  <button
                    type="button"
                    className="acc-btn acc-btn--secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <Icon name="chevronLeft" size={15} /> Trước
                  </button>
                  <button
                    type="button"
                    className="acc-btn acc-btn--secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Sau <Icon name="chevronRight" size={15} />
                  </button>
                </div>
              </div>
            )}
          </section>

          {selectedAccount && (
            <section className="acc-card" aria-label="Thao tác tài khoản đang chọn">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <div style={{ fontWeight: 700, fontSize: "16px", color: "var(--ink)" }}>
                  {selectedAccount.username}
                </div>
                <AccountStatusPill account={selectedAccount} />
              </div>
              <div style={{ fontSize: "12.5px", color: "var(--muted)", marginBottom: "14px" }}>
                {[
                  selectedAccount.fullName,
                  ROLE_LABELS[selectedAccount.role] || selectedAccount.role,
                  selectedAccount.departmentName,
                  selectedAccount.profileCode || selectedAccount.id,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", marginBottom: "6px" }}>
                <label htmlFor="ui12-action-reason" style={{ fontWeight: 600, color: "var(--ink)" }}>
                  Lý do thao tác
                </label>
                <span style={{ color: "var(--muted)" }}>Bắt buộc khi khóa/mở khóa</span>
              </div>

              <div className="acc-action-row">
                <input
                  id="ui12-action-reason"
                  type="text"
                  maxLength={255}
                  className="acc-input"
                  placeholder="Quên mật khẩu tại quầy"
                  value={actionReason}
                  disabled={submittingAction}
                  onChange={(e) => {
                    setActionReason(e.target.value);
                    setActionError("");
                  }}
                />
                <button
                  type="button"
                  className="acc-btn acc-btn--danger"
                  disabled={submittingAction}
                  onClick={requestToggleLock}
                >
                  <Icon name={selectedAccount.isActive === false ? "unlock" : "lock"} size={15} />
                  {selectedAccount.isActive === false ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                </button>
                <button
                  type="button"
                  className="acc-btn acc-btn--secondary"
                  disabled={submittingAction}
                  onClick={requestResetPassword}
                >
                  <Icon name="key" size={15} />
                  Đặt lại mật khẩu
                </button>
              </div>

              {actionError && (
                <div role="alert" className="acc-error ui-field__error" style={{ marginTop: "8px" }}>
                  {actionError}
                </div>
              )}
              {actionSuccess && (
                <div role="status" className="acc-success" style={{ marginTop: "8px" }}>
                  {actionSuccess}
                </div>
              )}

              <div className="acc-note" style={{ marginTop: "10px" }}>
                <Icon name="shield" size={15} />
                <span>
                  Mỗi thao tác cần xác nhận. Khóa hoặc đặt lại làm phiên cũ mất hiệu lực ngay; không thể khóa quản trị viên hoạt động cuối cùng.
                </span>
              </div>
            </section>
          )}

          <section className="acc-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
              <h2 className="acc-card__title" style={{ margin: 0 }}>Lịch sử quản trị</h2>
              <span style={{ fontSize: "12px", color: "var(--muted)" }}>Không lưu mật khẩu hoặc mật khẩu tạm.</span>
            </div>

            <StateBlock
              status={auditStatus}
              loadingMessage="Đang tải lịch sử quản trị..."
              emptyTitle="Chưa có lịch sử quản trị"
              emptyDescription="Các thao tác cấp tài khoản, khóa/mở khóa và đặt lại mật khẩu sẽ được ghi nhận tại đây."
              errorMessage={auditError}
              onRetry={() => loadAuditLogs(auditPage)}
            >
              <div className="acc-table-wrap">
                <table className="acc-table">
                  <thead>
                    <tr>
                      <th>Thời điểm</th>
                      <th>Người thực hiện</th>
                      <th>Hành động</th>
                      <th>Lý do</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td style={{ color: "var(--muted)", whiteSpace: "nowrap" }}>{log.timeText}</td>
                        <td style={{ whiteSpace: "nowrap" }}>{log.actor}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{log.actionTitle}</div>
                          <div style={{ fontSize: "12px", color: "var(--muted)" }}>{log.actionSub}</div>
                        </td>
                        <td>{log.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {auditTotal > AUDIT_LIMIT && (
                <div className="acc-pager">
                  <div>
                    Trang {auditPage}/{auditTotalPages} · {auditTotal} bản ghi
                  </div>
                  <div className="acc-pager__btns">
                    <button
                      type="button"
                      className="acc-btn acc-btn--secondary"
                      disabled={auditPage <= 1}
                      onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    >
                      <Icon name="chevronLeft" size={15} /> Trước
                    </button>
                    <button
                      type="button"
                      className="acc-btn acc-btn--secondary"
                      disabled={auditPage >= auditTotalPages}
                      onClick={() => setAuditPage((p) => Math.min(auditTotalPages, p + 1))}
                    >
                      Sau <Icon name="chevronRight" size={15} />
                    </button>
                  </div>
                </div>
              )}
            </StateBlock>
          </section>
        </div>

        <section className="acc-card">
          <h2 className="acc-card__title">Cấp tài khoản mới</h2>
          <p className="acc-card__sub" style={{ marginBottom: "16px" }}>
            Gắn với hồ sơ đã có. Mỗi tài khoản một vai trò.
          </p>

          {createErrorMsg && (
            <div style={{ marginBottom: "12px" }}>
              <StateBlock status="error" errorTitle="Không thể cấp tài khoản" errorMessage={createErrorMsg} />
            </div>
          )}
          {createSuccessMsg && (
            <div role="status" className="acc-success" style={{ marginBottom: "12px" }}>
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
                onChange={(e) => {
                  setNewUsername(e.target.value);
                  setCreateErrors((prev) => ({ ...prev, username: undefined }));
                }}
              />
              <div style={{ fontSize: "12px", color: "var(--muted)", marginTop: "4px" }}>
                Không trùng với tài khoản đã có.
              </div>
            </div>

            <div className="acc-field">
              <label htmlFor="ui12-new-role" style={{ fontSize: "13px", marginBottom: "6px" }}>
                Vai trò
              </label>
              <select
                id="ui12-new-role"
                className="acc-select"
                value={newRole}
                disabled={submittingCreate}
                onChange={(e) => {
                  setNewRole(e.target.value);
                  setNewDepartmentId("");
                  setCreateErrors((prev) => ({ ...prev, role: undefined, departmentId: undefined, profileCode: undefined }));
                }}
              >
                <option value="PATIENT">Bệnh nhân</option>
                <option value="DOCTOR">Bác sĩ</option>
                <option value="STAFF">Nhân viên y tế</option>
                <option value="ADMIN">Quản trị viên</option>
              </select>
            </div>

            {needsDepartment && (
              <div className="acc-field">
                <label htmlFor="ui12-department" style={{ fontSize: "13px", marginBottom: "6px" }}>
                  Khoa công tác
                </label>
                <select
                  id="ui12-department"
                  className={`acc-select ${createErrors.departmentId ? "acc-select--error" : ""}`}
                  value={newDepartmentId}
                  disabled={submittingCreate}
                  aria-invalid={Boolean(createErrors.departmentId)}
                  onChange={(e) => {
                    setNewDepartmentId(e.target.value);
                    setCreateErrors((prev) => ({ ...prev, departmentId: undefined }));
                  }}
                >
                  <option value="">Chọn khoa công tác</option>
                  {departments.map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {d.name}
                    </option>
                  ))}
                </select>
                {createErrors.departmentId && (
                  <div role="alert" className="acc-error ui-field__error" style={{ marginTop: "4px" }}>
                    {createErrors.departmentId}
                  </div>
                )}
              </div>
            )}

            <div>
              <Input
                name="profileCode"
                label="Mã hồ sơ đã có"
                placeholder={newRole === "PATIENT" ? "BN-2071" : "NV-0216"}
                value={profileCode}
                error={createErrors.profileCode}
                disabled={submittingCreate}
                onChange={(e) => {
                  setProfileCode(e.target.value);
                  setCreateErrors((prev) => ({ ...prev, profileCode: undefined }));
                }}
              />
              <div style={{ fontSize: "12px", color: "var(--muted)", marginTop: "4px" }}>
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
                  background: "var(--success-soft)",
                  color: "var(--success)",
                  fontSize: "13px",
                }}
              >
                <div style={{ fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="check" size={15} />
                  {newRole === "PATIENT" ? "Đã tìm thấy hồ sơ phù hợp" : "Mã nhân viên hợp lệ"}
                </div>
                <div style={{ color: "var(--ink)", marginTop: "2px" }}>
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
                onChange={(e) => {
                  setNewFullName(e.target.value);
                  setCreateErrors((prev) => ({ ...prev, fullName: undefined }));
                }}
              />
            )}

            <Input
              name="contactPhone"
              label="Số điện thoại liên hệ"
              placeholder="0905 778 120"
              value={contactPhone}
              error={createErrors.phone || createErrors.contactPhone}
              disabled={submittingCreate}
              onChange={(e) => {
                setContactPhone(e.target.value);
                setCreateErrors((prev) => ({ ...prev, phone: undefined, contactPhone: undefined }));
              }}
            />

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "var(--ink)" }}>
              <input type="checkbox" checked disabled readOnly />
              <span>Bắt buộc đổi mật khẩu ở lần đăng nhập đầu</span>
              <span style={{ color: "var(--muted)", marginLeft: "auto", display: "inline-flex" }}>
                <Icon name="lock" size={15} />
              </span>
            </label>

            <button
              type="submit"
              className="acc-btn acc-btn--primary"
              style={{ width: "100%" }}
              disabled={submittingCreate}
            >
              {submittingCreate ? (
                "Đang cấp tài khoản..."
              ) : (
                <>
                  <Icon name="userPlus" size={16} />
                  <span>Kiểm tra và cấp tài khoản</span>
                </>
              )}
            </button>

            <div className="acc-note">
              <Icon name="info" size={15} />
              <span>Mật khẩu tạm chỉ hiển thị một lần khi cấp, không xuất hiện trong danh sách hay nhật ký.</span>
            </div>
          </form>
        </section>
      </div>

      {confirmDialog && (
        <div
          className="acc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ui12-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingAction) setConfirmDialog(null);
          }}
        >
          <div className="acc-modal">
            <h3 id="ui12-confirm-title">
              {confirmDialog.type === "lock"
                ? "Xác nhận khóa tài khoản"
                : confirmDialog.type === "unlock"
                  ? "Xác nhận mở khóa tài khoản"
                  : "Xác nhận đặt lại mật khẩu"}
            </h3>
            <p>
              {confirmDialog.type === "lock" && (
                <>
                  Khóa tài khoản <strong>{confirmDialog.account.username}</strong> ({confirmDialog.account.fullName})? Mọi phiên đăng nhập hiện hành của tài khoản này sẽ bị thu hồi ngay.
                </>
              )}
              {confirmDialog.type === "unlock" && (
                <>
                  Mở khóa tài khoản <strong>{confirmDialog.account.username}</strong> ({confirmDialog.account.fullName})? Phiên cũ không tự khôi phục, người dùng cần đăng nhập lại.
                </>
              )}
              {confirmDialog.type === "reset" && (
                <>
                  Đặt lại mật khẩu cho <strong>{confirmDialog.account.username}</strong> ({confirmDialog.account.fullName})? Hệ thống sẽ cấp mật khẩu tạm dùng một lần, thu hồi phiên cũ và buộc đổi mật khẩu ở lần đăng nhập kế tiếp.
                </>
              )}
            </p>
            {confirmDialog.reason && (
              <p style={{ fontSize: "13px", color: "var(--ink)" }}>
                <strong>Lý do:</strong> {confirmDialog.reason}
              </p>
            )}
            <div className="acc-modal__actions">
              <button
                type="button"
                className="acc-btn acc-btn--secondary"
                disabled={submittingAction}
                onClick={() => setConfirmDialog(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className={`acc-btn ${confirmDialog.type === "lock" ? "acc-btn--danger-solid" : "acc-btn--primary"}`}
                style={{ height: "36px", fontSize: "13px" }}
                disabled={submittingAction}
                onClick={executeConfirmedAction}
              >
                {submittingAction
                  ? "Đang xử lý..."
                  : confirmDialog.type === "lock"
                    ? "Xác nhận khóa"
                    : confirmDialog.type === "unlock"
                      ? "Xác nhận mở khóa"
                      : "Xác nhận đặt lại"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
