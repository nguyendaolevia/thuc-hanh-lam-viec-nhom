// UI-05 · Lịch tái khám và đề nghị đổi lịch (bệnh nhân). Thiết kế: Figma "UI-05 · Lịch tái khám và đề nghị đổi lịch".
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  appointmentApi,
  APPOINTMENT_STATUS,
  REQUEST_STATUS,
  formatDate,
  formatShort,
  formatTime,
  formatWeekday,
} from "../api";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Icon } from "./aptIcons";
import "./appointments.css";

const MAX_REASON = 500;

const slotLabel = (s) => `${formatWeekday(s.startAt)}, ${formatDate(s.startAt)} · ${formatTime(s.startAt)}`;

/** Lý do không gửi được đề nghị cho lịch đang chọn; null nếu gửi được. */
function blockedReason(appt) {
  if (!appt) return "Chọn một lịch ở bảng bên trái.";
  if (appt.status !== "CONFIRMED") {
    return `Lịch này đang ở trạng thái “${APPOINTMENT_STATUS[appt.status]?.label || appt.status}”, không đổi được.`;
  }
  if (new Date(appt.startAt) <= new Date()) return "Lịch này đã tới giờ khám, không đổi được nữa.";
  if (appt.latestRequest?.status === "PENDING") {
    return `Bạn đã gửi đề nghị đổi sang ${formatShort(appt.latestRequest.desired.startAt)}, đang chờ nhân viên duyệt. Mỗi lịch chỉ có một đề nghị đang chờ.`;
  }
  return null;
}

export function Ui05Page() {
  const [searchParams] = useSearchParams();
  const queryApptId = searchParams.get("appointmentId") || "";
  const [data, setData] = useState({ status: "loading", items: [], error: "" });
  const [selectedId, setSelectedId] = useState("");
  const [slots, setSlots] = useState({ status: "idle", items: [] });
  const [slotsTick, setSlotsTick] = useState(0);
  const [desiredSlotId, setDesiredSlotId] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [flash, setFlash] = useState(null);

  const load = useCallback(async () => {
    setData((d) => ({ ...d, status: "loading" }));
    try {
      const items = await appointmentApi.myAppointments();
      setData({ status: items.length ? "ready" : "empty", items, error: "" });
      setSelectedId((cur) => {
        if (queryApptId && items.some((a) => String(a.id) === String(queryApptId))) {
          return String(queryApptId);
        }
        if (items.some((a) => a.id === cur)) return cur;
        const upcoming = items
          .filter((a) => a.status === "CONFIRMED")
          .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
        return (upcoming || items[0])?.id || "";
      });
    } catch (e) {
      setData({ status: "error", items: [], error: e.message });
    }
  }, [queryApptId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (queryApptId && data.items.some((a) => String(a.id) === String(queryApptId))) {
      setSelectedId(String(queryApptId));
    }
  }, [queryApptId, data.items]);

  const selected = data.items.find((a) => a.id === selectedId);
  const blocked = blockedReason(selected);

  useEffect(() => {
    setDesiredSlotId("");
    setReason("");
    setErrors({});
    if (!selected || blockedReason(selected)) {
      setSlots({ status: "idle", items: [] });
      return;
    }
    let alive = true;
    setSlots({ status: "loading", items: [] });
    appointmentApi
      .availableSlots(selected.id)
      .then((items) => alive && setSlots({ status: "ready", items }))
      .catch(() => alive && setSlots({ status: "error", items: [] }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selected?.latestRequest?.status, selected?.status, slotsTick]);

  // Kết quả đề nghị đã xử lý, mới nhất trước (giữ cả các lần từ chối trước đó theo TC-E-02)
  const results = useMemo(() => {
    const seen = new Map();
    for (const a of data.items) {
      const list = Array.isArray(a.rescheduleRequests) && a.rescheduleRequests.length > 0
        ? a.rescheduleRequests
        : a.latestRequest
          ? [a.latestRequest]
          : [];
      for (const r of list) {
        if (r && r.status !== "PENDING" && !seen.has(r.id)) {
          seen.set(r.id, r);
        }
      }
    }
    return [...seen.values()].sort((a, b) => (b.decidedAt || "").localeCompare(a.decidedAt || ""));
  }, [data.items]);

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const errs = {};
    if (!desiredSlotId) errs.desiredSlotId = "Vui lòng chọn khung giờ mong muốn";
    if (!reason.trim()) errs.reason = "Vui lòng nhập lý do đổi lịch";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSending(true);
    try {
      const r = await appointmentApi.requestReschedule(selected.id, { desiredSlotId, reason: reason.trim() });
      setFlash({ tone: "ok", text: `Đã gửi đề nghị đổi sang ${formatShort(r.desired.startAt)}. Lịch hiện tại vẫn giữ nguyên đến khi được duyệt.` });
      setReason("");
      await load();
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setFlash({ tone: "error", text: err.message });
      if (err.code === "PENDING_REQUEST_EXISTS") load();
    } finally {
      setSending(false);
    }
  };

  const prepLines = (selected?.preparationNote || "")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="apt-page">
      <div className="apt-head">
        <div>
          <h1>Lịch tái khám</h1>
          <p>Lịch do nhân viên cơ sở lập. Bạn có thể gửi đề nghị đổi lịch; lịch hiện tại vẫn giữ nguyên đến khi được duyệt.</p>
        </div>
      </div>

      {flash && (
        <div className={`apt-flash ${flash.tone === "error" ? "apt-flash--error" : ""}`} role="status">
          {flash.text}
        </div>
      )}

      <StateBlock
        status={data.status}
        emptyTitle="Bạn chưa có lịch tái khám"
        emptyDescription="Khi nhân viên cơ sở lập lịch, lịch sẽ hiện ở đây kèm hướng dẫn chuẩn bị."
        emptyActionLabel="Gửi yêu cầu hỗ trợ"
        emptyActionTo="/ui-06"
        errorMessage={data.error}
        onRetry={load}
      >
        <div className="apt-grid">
          <div className="apt-col">
            {/* (1) Danh sách lịch */}
            <section className="apt-card" aria-labelledby="mine-title">
              <div className="apt-card__head">
                <div>
                  <h2 id="mine-title" className="apt-card__title">Danh sách lịch</h2>
                  <p className="apt-card__sub">Chọn một lịch để xem hướng dẫn và đề nghị đổi.</p>
                </div>
              </div>
              <div className="apt-table-wrap">
                <table className="apt-table">
                  <thead>
                    <tr>
                      <th>Ngày giờ</th>
                      <th>Bác sĩ</th>
                      <th>Địa điểm</th>
                      <th>Trạng thái lịch</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((a) => {
                      const st = APPOINTMENT_STATUS[a.status] || { label: a.status, tone: "neutral" };
                      const isSel = a.id === selectedId;
                      return (
                        <tr
                          key={a.id}
                          className={`is-clickable ${isSel ? "is-selected" : ""} ${a.status === "REPLACED" || a.status === "CANCELLED" ? "is-muted" : ""}`}
                          aria-selected={isSel}
                          tabIndex={0}
                          onClick={() => { setSelectedId(a.id); setFlash(null); }}
                          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelectedId(a.id), setFlash(null))}
                        >
                          <td>
                            <span className="apt-cell-main">{formatDate(a.startAt)}</span>
                            <span className="apt-cell-sub">{formatTime(a.startAt)} · {formatWeekday(a.startAt)}</span>
                          </td>
                          <td>{a.doctorName}</td>
                          <td>{a.location}</td>
                          <td>
                            <StatusBadge label={st.label} tone={st.tone} />
                            {a.status === "REPLACED" && a.replacedById && (
                              <button type="button" className="apt-link"
                                onClick={(e) => { e.stopPropagation(); setSelectedId(a.replacedById); }}>
                                Xem lịch hiện hành
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* (2) Hướng dẫn chuẩn bị */}
            {selected && (
              <section className="apt-card" aria-labelledby="prep-title">
                <div className="apt-card__head">
                  <div>
                    <h2 id="prep-title" className="apt-card__title">Hướng dẫn chuẩn bị · {formatDate(selected.startAt)}</h2>
                    <p className="apt-card__sub">Do nhân viên nhập theo hướng dẫn đã được bác sĩ duyệt.</p>
                  </div>
                  <StatusBadge label="Chỉ đọc" tone="neutral" />
                </div>
                {prepLines.length ? (
                  <ul className="apt-checklist">
                    {prepLines.map((line) => (
                      <li key={line}><Icon name="check" />{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="apt-hint">Lịch này chưa có hướng dẫn chuẩn bị riêng.</p>
                )}
              </section>
            )}

            {/* (5) Kết quả đề nghị đổi lịch */}
            <section className="apt-card" aria-labelledby="result-title">
              <div className="apt-card__head">
                <div>
                  <h2 id="result-title" className="apt-card__title">Kết quả đề nghị đổi lịch</h2>
                  <p className="apt-card__sub">Trạng thái đề nghị khác với trạng thái lịch hẹn.</p>
                </div>
              </div>
              {results.length === 0 ? (
                <p className="apt-hint">Chưa có đề nghị nào được xử lý.</p>
              ) : (
                <div>
                  {results.map((r) => {
                    const st = REQUEST_STATUS[r.status];
                    return (
                      <div className="apt-result" key={r.id}>
                        <div><StatusBadge label={st.label} tone={st.tone} /></div>
                        <div>
                          <span className="apt-timeline__what">
                            Đổi từ {formatShort(r.current.startAt)} sang {formatShort(r.desired.startAt)}
                          </span>
                          <span className="apt-timeline__detail">
                            {r.status === "APPROVED"
                              ? `${r.decidedByName || "Nhân viên"} duyệt lúc ${formatShort(r.decidedAt)}. Lịch cũ chuyển sang “Đã thay thế”.`
                              : `Lý do: ${r.decisionReason}. Lịch cũ giữ nguyên hiệu lực.`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* (3)(4) Đề nghị đổi lịch */}
          <section className="apt-card" aria-labelledby="req-title">
            <div className="apt-card__head">
              <h2 id="req-title" className="apt-card__title">Đề nghị đổi lịch</h2>
            </div>
            <form className="apt-form" noValidate onSubmit={submit}>
              {selected && (
                <div className="apt-box">
                  <span className="apt-box__label">Lịch hiện tại</span>
                  <span className="apt-box__value">
                    {formatTime(selected.startAt)} · {formatDate(selected.startAt)} · {selected.doctorName}
                  </span>
                </div>
              )}

              {blocked ? (
                <div className="apt-box apt-box--info" role="note">
                  <Icon name="info" />
                  <span>{blocked}</span>
                </div>
              ) : (
                <>
                  <div className="apt-field">
                    <label htmlFor="want-slot">Khung giờ mong muốn</label>
                    <select id="want-slot" className="apt-select" value={desiredSlotId}
                      aria-invalid={Boolean(errors.desiredSlotId)}
                      disabled={slots.status !== "ready" || slots.items.length === 0}
                      onChange={(e) => { setDesiredSlotId(e.target.value); setErrors({ ...errors, desiredSlotId: undefined }); }}>
                      <option value="">
                        {slots.status === "loading" ? "Đang tải khung trống…"
                          : slots.status === "error" ? "Không tải được khung trống"
                            : slots.items.length === 0 ? "Bác sĩ chưa có khung trống"
                              : "Chọn khung giờ"}
                      </option>
                      {slots.items.map((s) => <option key={s.id} value={s.id}>{slotLabel(s)}</option>)}
                    </select>
                    {slots.status === "error" ? (
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                        <p className="apt-error" style={{ margin: 0 }}>Không tải được danh sách khung trống.</p>
                        <button type="button" className="apt-link" onClick={() => setSlotsTick((n) => n + 1)}>
                          Thử lại
                        </button>
                      </div>
                    ) : errors.desiredSlotId ? <p className="apt-error">{errors.desiredSlotId}</p>
                      : <p className="apt-hint">Chỉ hiện khung còn trống trong tương lai của bác sĩ phụ trách.</p>}
                  </div>
                  <div className="apt-field">
                    <span style={{ display: "flex" }}>
                      <label htmlFor="want-reason">Lý do đổi lịch</label>
                      <span className="apt-counter" aria-live="polite">{reason.length}/{MAX_REASON}</span>
                    </span>
                    <textarea id="want-reason" className="apt-textarea" value={reason} maxLength={MAX_REASON}
                      aria-invalid={Boolean(errors.reason)}
                      onChange={(e) => { setReason(e.target.value.slice(0, MAX_REASON)); setErrors({ ...errors, reason: undefined }); }} />
                    {errors.reason ? <p className="apt-error">{errors.reason}</p>
                      : <p className="apt-hint">Bắt buộc. Mỗi lịch chỉ có một đề nghị đang chờ duyệt.</p>}
                  </div>
                  <div className="apt-box apt-box--info">
                    <Icon name="info" />
                    <span>Khung giờ chưa được giữ chỗ khi gửi. Nếu khung hết chỗ, nhân viên sẽ báo để bạn chọn lại.</span>
                  </div>
                  <button type="submit" className="apt-btn apt-btn--primary" disabled={sending}>
                    <Icon name="send" /> {sending ? "Đang gửi…" : "Gửi đề nghị"}
                  </button>
                </>
              )}
            </form>
          </section>
        </div>
      </StateBlock>
    </div>
  );
}
