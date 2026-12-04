// UI-11 · Tiếp nhận và phản hồi yêu cầu hỗ trợ (nhân viên y tế, bác sĩ). Thiết kế: Figma "UI-11 · Tiếp nhận yêu cầu hỗ trợ".
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  formatDate,
  formatShort,
  formatTime,
  supportApi,
  SUPPORT_STATUS,
  SUPPORT_TYPE,
  ROLE_LABEL,
} from "../api";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Icon } from "./aptIcons";
import { EmergencyAlert } from "./Ui06Page";
import "./appointments.css";
import "./support.css";

const PAGE_SIZE = 5;
const MAX_TEXT = 2000;
const MAX_REASON = 255;

const STATUS_FILTERS = [
  ["OPEN", "Chưa hoàn tất"],
  ["ALL", "Tất cả trạng thái"],
  ["PENDING", "Chờ tiếp nhận"],
  ["IN_PROGRESS", "Đang xử lý"],
  ["RESOLVED", "Đã xử lý"],
];

const personLabel = (u) => `${u.fullName} · ${u.role === "DOCTOR" ? "Bác sĩ" : "Nhân viên"}`;

/** Gộp lịch sử nhận/chuyển và trao đổi thành một dòng thời gian. */
function historyOf(req) {
  const rows = [];
  (req.assignments || []).forEach((a) => {
    rows.push({
      key: `a${a.id}`,
      at: a.actedAt,
      text: a.action === "CLAIM"
        ? `${a.actedByName || a.toName} nhận xử lý`
        : `${a.actedByName || ""} chuyển cho ${a.toName}${a.reason ? ` (${a.reason})` : ""}`.trim(),
    });
  });
  (req.messages || []).forEach((m) => {
    const who = m.authorName || ROLE_LABEL[m.authorRole] || "";
    const verb = m.kind === "INFO_REQUEST" ? "yêu cầu bổ sung" : m.kind === "PATIENT_ADDITION" ? "bổ sung thông tin" : "phản hồi";
    rows.push({ key: `m${m.id}`, at: m.createdAt, text: `${who} ${verb}`, body: m.body });
  });
  if (req.resolvedAt) rows.push({ key: "done", at: req.resolvedAt, text: "Hoàn tất yêu cầu" });
  return rows.sort((x, y) => String(x.at).localeCompare(String(y.at)));
}

export function Ui11Page() {
  const { currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  const queryRequestId = searchParams.get("requestId") || "";
  const isStaff = currentUser?.role === "STAFF";

  const [filters, setFilters] = useState({ type: "ALL", status: "OPEN", assigneeId: "ALL" });
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ status: "loading", items: [], total: 0, counts: null, error: "" });
  const [selectedId, setSelectedId] = useState(() => queryRequestId);
  const [detail, setDetail] = useState({ status: "idle", data: null, error: "" });
  const [assignees, setAssignees] = useState([]);

  const [toUserId, setToUserId] = useState("");
  const [reason, setReason] = useState("");
  const [replyText, setReplyText] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState("");
  const [flash, setFlash] = useState(null);

  const loadList = useCallback(async (keepId) => {
    setList((l) => ({ ...l, status: l.items.length ? l.status : "loading", error: "" }));
    try {
      const res = await supportApi.listSupportRequests({ ...filters, page, limit: PAGE_SIZE });
      const items = res?.items || [];
      setList({ status: items.length ? "ready" : "empty", items, total: res?.total || 0, counts: res?.counts || null, error: "" });
      setSelectedId((cur) => {
        // Sau thao tác (hoàn tất, chuyển đi) hoặc mở từ liên kết thông báo ?requestId= vẫn giữ đúng yêu cầu.
        if (keepId) return keepId;
        if (queryRequestId && cur === queryRequestId) return queryRequestId;
        return items.some((r) => r.id === cur) ? cur : items[0]?.id || "";
      });
    } catch (err) {
      setList({ status: "error", items: [], total: 0, counts: null, error: err?.message || "Không tải được danh sách yêu cầu." });
    }
  }, [filters, page, queryRequestId]);

  const loadDetail = useCallback(async (id) => {
    if (!id) {
      setDetail({ status: "idle", data: null, error: "" });
      return;
    }
    setDetail((d) => ({ status: d.data?.id === id ? "ready" : "loading", data: d.data?.id === id ? d.data : null, error: "" }));
    try {
      const data = await supportApi.getSupportRequest(id);
      setDetail({ status: "ready", data, error: "" });
    } catch (err) {
      setDetail({ status: "error", data: null, error: err?.message || "Không tải được chi tiết yêu cầu." });
    }
  }, []);

  useEffect(() => {
    if (!queryRequestId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setSelectedId(queryRequestId);
    });
    return () => {
      active = false;
    };
  }, [queryRequestId]);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadList();
    });
    return () => {
      active = false;
    };
  }, [loadList]);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      loadDetail(selectedId);
      setToUserId("");
      setReason("");
      setReplyText("");
      setErrors({});
    });
    return () => {
      active = false;
    };
  }, [selectedId, loadDetail]);
  useEffect(() => {
    supportApi.listAssignees().then((r) => setAssignees(r || [])).catch(() => setAssignees([]));
  }, []);

  const setFilter = (k, v) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  };

  const req = detail.data;
  const resolved = req?.status === "RESOLVED";
  const heldByDoctor = Boolean(isStaff && req?.assigneeId && req?.assigneeRole && req.assigneeRole !== "STAFF");
  const canClaim = Boolean(isStaff && req && !resolved && !req.assigneeId);
  const canComplete = Boolean(req && !resolved && req.assigneeId && req.hasReply && !heldByDoctor);
  const totalPages = Math.max(1, Math.ceil(list.total / PAGE_SIZE));
  const from = list.total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(page * PAGE_SIZE, list.total);

  async function run(kind, action, okText) {
    if (busy) return false;
    setBusy(kind);
    setFlash(null);
    try {
      await action();
      setFlash({ tone: "ok", text: okText });
      if (kind === "transfer" && !isStaff) {
        // Bác sĩ chuyển đi thì không còn quyền xem yêu cầu này nữa.
        await loadList();
      } else {
        await Promise.all([loadList(req.id), loadDetail(req.id)]);
      }
      return true;
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length) {
        const fe = err.fieldErrors;
        setErrors({ toUserId: fe.toUserId, reason: fe.reason, content: fe.content });
      }
      setFlash({ tone: "error", text: err?.message || "Thao tác không thành công." });
      return false;
    } finally {
      setBusy("");
    }
  }

  async function doTransfer() {
    const next = {};
    if (!toUserId) next.toUserId = "Vui lòng chọn người nhận";
    if (!reason.trim()) next.reason = "Vui lòng nhập lý do chuyển";
    setErrors(next);
    if (Object.keys(next).length) return;
    const target = assignees.find((a) => a.id === toUserId);
    const ok = await run("transfer", () => supportApi.transfer(req.id, { toUserId, reason: reason.trim() }),
      `Đã chuyển #${req.code} cho ${target?.fullName || "người nhận"}.`);
    if (ok) { setToUserId(""); setReason(""); }
  }

  async function doReply(kind) {
    if (!replyText.trim()) {
      setErrors({ content: kind === "info" ? "Vui lòng nhập nội dung cần bệnh nhân bổ sung" : "Vui lòng nhập nội dung phản hồi" });
      return;
    }
    setErrors({});
    const call = kind === "info"
      ? () => supportApi.requestInfo(req.id, { content: replyText.trim() })
      : () => supportApi.reply(req.id, { content: replyText.trim() });
    const ok = await run(kind, call, kind === "info" ? "Đã gửi yêu cầu bổ sung cho bệnh nhân." : "Đã gửi phản hồi cho bệnh nhân.");
    if (ok) setReplyText("");
  }

  const transferOptions = assignees.filter((a) => a.id !== req?.assigneeId);

  return (
    <div className="apt-page">
      <div className="apt-head">
        <div>
          <h1>{isStaff ? "Tiếp nhận yêu cầu hỗ trợ" : "Yêu cầu chuyên môn được chuyển"}</h1>
          <p>
            {isStaff
              ? "Nhận xử lý hoặc chuyển bác sĩ phụ trách nội dung chuyên môn. Lịch sử nhận, chuyển và phản hồi được lưu đầy đủ."
              : "Yêu cầu được nhân viên chuyển cho bạn. Phản hồi bệnh nhân rồi hoàn tất khi đã xử lý xong."}
          </p>
        </div>
      </div>

      <EmergencyAlert />

      {flash && (
        <div className={`apt-flash ${flash.tone === "error" ? "apt-flash--error" : ""}`} role="status">
          {flash.text}
        </div>
      )}

      <div className="apt-grid sup-grid-queue">
        {/* (1) Danh sách yêu cầu */}
        <section className="apt-card" aria-labelledby="queue-title">
          <div className="apt-card__head">
            <div>
              <h2 id="queue-title" className="apt-card__title">Danh sách yêu cầu</h2>
              <p className="apt-card__sub">
                {list.counts ? `${list.counts.pending} chờ tiếp nhận · ${list.counts.inProgress} đang xử lý` : "Theo phạm vi của bạn"}
              </p>
            </div>
          </div>

          <div className={`apt-row ${isStaff ? "apt-row--3" : ""}`} style={{ marginBottom: "var(--space-4)" }}>
            <div className="apt-field">
              <label htmlFor="f-type">Loại</label>
              <select id="f-type" className="apt-select" value={filters.type} onChange={(e) => setFilter("type", e.target.value)}>
                <option value="ALL">Tất cả loại</option>
                {Object.entries(SUPPORT_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="apt-field">
              <label htmlFor="f-status">Trạng thái</label>
              <select id="f-status" className="apt-select" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
                {STATUS_FILTERS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {isStaff && (
              <div className="apt-field">
                <label htmlFor="f-assignee">Người nhận</label>
                <select id="f-assignee" className="apt-select" value={filters.assigneeId} onChange={(e) => setFilter("assigneeId", e.target.value)}>
                  <option value="ALL">Tất cả</option>
                  {assignees.map((a) => <option key={a.id} value={a.id}>{personLabel(a)}</option>)}
                </select>
              </div>
            )}
          </div>

          <StateBlock
            status={list.status}
            emptyTitle="Không có yêu cầu phù hợp"
            emptyDescription="Đổi bộ lọc để xem các yêu cầu khác."
            errorMessage={list.error}
            onRetry={() => loadList()}
          >
            <div className="apt-table-wrap">
              <table className="apt-table">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Bệnh nhân</th>
                    <th>Loại</th>
                    <th>Phụ trách</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {list.items.map((r) => {
                    const st = SUPPORT_STATUS[r.status] || { label: r.status, tone: "neutral" };
                    const isSel = r.id === selectedId;
                    return (
                      <tr
                        key={r.id}
                        className={`is-clickable ${isSel ? "is-selected" : ""}`}
                        aria-selected={isSel}
                        tabIndex={0}
                        onClick={() => setSelectedId(r.id)}
                        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelectedId(r.id))}
                      >
                        <td>
                          <span className="apt-cell-main">#{r.code}</span>
                          <span className="apt-cell-sub">{formatShort(r.createdAt)}</span>
                        </td>
                        <td>
                          <span className="apt-cell-main">{r.patientName}</span>
                          <span className="apt-cell-sub">{r.patientCode}</span>
                        </td>
                        <td>{SUPPORT_TYPE[r.type] || r.type}</td>
                        <td>{r.assigneeName || <span className="apt-cell-sub">Chưa có</span>}</td>
                        <td><StatusBadge label={st.label} tone={st.tone} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="apt-pager">
              <span>Hiển thị {from}–{to} trên {list.total} yêu cầu</span>
              <div className="apt-actions">
                <button type="button" className="apt-btn apt-btn--secondary apt-btn--sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <Icon name="chevronLeft" /> Trước
                </button>
                <button type="button" className="apt-btn apt-btn--secondary apt-btn--sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Sau <Icon name="chevronRight" />
                </button>
              </div>
            </div>
          </StateBlock>
        </section>

        {/* (2)–(5) Chi tiết */}
        <section className="apt-card" aria-labelledby="detail-title">
          {detail.status === "idle" && <p className="apt-hint">Chọn một yêu cầu ở danh sách để xem chi tiết.</p>}
          {detail.status !== "idle" && (
            <StateBlock status={detail.status} errorMessage={detail.error} onRetry={() => loadDetail(selectedId)}>
              {req && (
                <>
                  <div className="apt-card__head">
                    <div>
                      <h2 id="detail-title" className="apt-card__title">#{req.code} · {SUPPORT_TYPE[req.type] || req.type}</h2>
                      <p className="apt-card__sub">Gửi lúc {formatDate(req.createdAt)} {formatTime(req.createdAt)}</p>
                    </div>
                    <StatusBadge {...(SUPPORT_STATUS[req.status] || { label: req.status, tone: "neutral" })} />
                  </div>

                  <div className="sup-meta">
                    <div><span>Bệnh nhân</span>{req.patientName} · {req.patientCode}</div>
                    <div>
                      <span>Lịch liên quan</span>
                      {req.appointment?.startAt ? `${formatDate(req.appointment.startAt)} · ${formatTime(req.appointment.startAt)}` : "Không gắn lịch"}
                    </div>
                  </div>

                  <div className="sup-msg" style={{ marginTop: "var(--space-3)" }}>
                    <p className="sup-msg__body">{req.content}</p>
                  </div>

                  <ul className="sup-history" style={{ marginTop: "var(--space-3)" }} aria-label="Lịch sử xử lý">
                    {historyOf(req).map((h) => (
                      <li key={h.key}>
                        <Icon name="calendar" size={14} />
                        <div>
                          <span>{formatShort(h.at)} · {h.text}</span>
                          {h.body && <p className="sup-msg__body" style={{ fontSize: 13 }}>“{h.body}”</p>}
                        </div>
                      </li>
                    ))}
                    {historyOf(req).length === 0 && <li>Chưa có ai nhận xử lý.</li>}
                  </ul>

                  {/* (3) Người phụ trách */}
                  <div className="sup-section">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <h3 className="sup-section__title" style={{ margin: 0 }}>Người phụ trách</h3>
                      {canClaim && (
                        <button
                          type="button"
                          className="apt-btn apt-btn--primary apt-btn--sm"
                          disabled={Boolean(busy)}
                          onClick={() => run("claim", () => supportApi.claim(req.id), `Bạn đã nhận xử lý yêu cầu #${req.code}.`)}
                        >
                          <Icon name="check" size={15} /> {busy === "claim" ? "Đang nhận…" : "Nhận xử lý"}
                        </button>
                      )}
                    </div>
                    <div className={`sup-assignee ${req.assigneeId ? "" : "sup-assignee--none"}`}>
                      <Icon name="shield" size={16} />
                      {req.assigneeId ? `${req.assigneeName} · ${ROLE_LABEL[req.assigneeRole] || ""}` : "Chưa có người phụ trách"}
                    </div>
                    {!resolved && (
                      <>
                        <div className="apt-field">
                          <label htmlFor="to-user">Chuyển cho</label>
                          <div className="sup-transfer">
                            <select id="to-user" className="apt-select" value={toUserId}
                              aria-invalid={Boolean(errors.toUserId)}
                              onChange={(e) => { setToUserId(e.target.value); setErrors({ ...errors, toUserId: undefined }); }}>
                              <option value="">Chọn người nhận</option>
                              {transferOptions.map((a) => <option key={a.id} value={a.id}>{personLabel(a)}</option>)}
                            </select>
                            <button type="button" className="apt-btn apt-btn--secondary" disabled={Boolean(busy)} onClick={doTransfer}>
                              <Icon name="arrowRight" /> {busy === "transfer" ? "Đang chuyển…" : "Chuyển"}
                            </button>
                          </div>
                          {errors.toUserId && <p className="apt-error">{errors.toUserId}</p>}
                        </div>
                        <div className="apt-field">
                          <span style={{ display: "flex" }}>
                            <label htmlFor="to-reason">Lý do chuyển</label>
                            <span className="apt-counter" aria-live="polite">{reason.length}/{MAX_REASON}</span>
                          </span>
                          <input id="to-reason" className="apt-input" value={reason} maxLength={MAX_REASON}
                            aria-invalid={Boolean(errors.reason)}
                            onChange={(e) => { setReason(e.target.value.slice(0, MAX_REASON)); setErrors({ ...errors, reason: undefined }); }} />
                          {errors.reason && <p className="apt-error">{errors.reason}</p>}
                        </div>
                      </>
                    )}
                  </div>

                  {/* (4) Phản hồi */}
                  {!resolved && (
                    <div className="sup-section">
                      <span style={{ display: "flex", alignItems: "center" }}>
                        <label className="sup-section__title" htmlFor="reply-text" style={{ margin: 0 }}>Phản hồi cho bệnh nhân</label>
                        <span className="apt-counter" aria-live="polite">{replyText.length}/{MAX_TEXT}</span>
                      </span>
                      {heldByDoctor ? (
                        <div className="apt-box apt-box--info" role="note">
                          <Icon name="lock" size={16} />
                          <span>Yêu cầu đang do bác sĩ phụ trách. Nhân viên không thể phản hồi hoặc hoàn tất khi bác sĩ đang xử lý.</span>
                        </div>
                      ) : (
                        <>
                          <textarea id="reply-text" className="apt-textarea" value={replyText} maxLength={MAX_TEXT}
                            aria-invalid={Boolean(errors.content)}
                            onChange={(e) => { setReplyText(e.target.value.slice(0, MAX_TEXT)); setErrors({ ...errors, content: undefined }); }} />
                          {errors.content && <p className="apt-error">{errors.content}</p>}
                          <div className="apt-actions" style={{ justifyContent: "flex-end" }}>
                            <button type="button" className="apt-btn apt-btn--secondary" disabled={Boolean(busy)} onClick={() => doReply("info")}>
                              {busy === "info" ? "Đang gửi…" : "Yêu cầu bổ sung"}
                            </button>
                            <button type="button" className="apt-btn apt-btn--primary" disabled={Boolean(busy)} onClick={() => doReply("reply")}>
                              <Icon name="send" /> {busy === "reply" ? "Đang gửi…" : "Gửi phản hồi"}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* (5) Hoàn tất */}
                  <div className="sup-section">
                    <div className="sup-complete">
                      <span>
                        {resolved
                          ? `Đã hoàn tất lúc ${formatShort(req.resolvedAt)}. Yêu cầu đã xử lý chỉ xem được nội dung và lịch sử.`
                          : heldByDoctor
                            ? "Chỉ bác sĩ phụ trách (hoặc nhân viên sau khi chuyển lại về nhân viên) mới có thể hoàn tất yêu cầu này."
                            : "Chỉ hoàn tất khi đã có người nhận và phản hồi xử lý. Yêu cầu đã hoàn tất chỉ xem lịch sử."}
                      </span>
                      {!resolved && (
                        <button type="button" className="apt-btn apt-btn--secondary" disabled={!canComplete || Boolean(busy)}
                          title={canComplete ? "" : heldByDoctor ? "Yêu cầu đang giao bác sĩ" : !req.assigneeId ? "Chưa có người phụ trách" : "Cần gửi phản hồi trước"}
                          onClick={() => run("complete", () => supportApi.complete(req.id), `Đã hoàn tất #${req.code}.`)}>
                          <Icon name="check" /> {busy === "complete" ? "Đang lưu…" : "Hoàn tất"}
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </StateBlock>
          )}
        </section>
      </div>
    </div>
  );
}
