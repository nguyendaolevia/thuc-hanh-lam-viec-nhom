// UI-06 · Gửi và theo dõi yêu cầu hỗ trợ (bệnh nhân). Thiết kế: Figma "UI-06 · Yêu cầu hỗ trợ".
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  appointmentApi,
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
import "./appointments.css";
import "./support.css";

const MAX_CONTENT = 2000;

const apptLabel = (a) =>
  `${formatDate(a.startAt)} · ${formatTime(a.startAt)}${a.location ? ` · ${a.location}` : ""}${a.status === "COMPLETED" ? " (Đã hoàn tất)" : ""}`;

export function EmergencyAlert() {
  return (
    <div className="sup-alert" role="alert">
      <Icon name="alert" size={20} />
      <div>
        <strong>Đây không phải kênh cấp cứu</strong>
        Khi có dấu hiệu nguy hiểm như đau ngực, khó thở, ngất, hãy gọi 115 hoặc đến cơ sở y tế gần nhất.
        Yêu cầu không được phản hồi ngay lập tức.
      </div>
    </div>
  );
}

export function Ui06Page() {
  const [searchParams] = useSearchParams();
  const queryRequestId = searchParams.get("requestId") || "";
  const [data, setData] = useState({ status: "loading", items: [], error: "" });
  const [selectedId, setSelectedId] = useState("");
  const [appointments, setAppointments] = useState([]);

  const [type, setType] = useState("");
  const [appointmentId, setAppointmentId] = useState("");
  const [content, setContent] = useState("");
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);

  const [supplement, setSupplement] = useState("");
  const [supError, setSupError] = useState("");
  const [supSending, setSupSending] = useState(false);

  const [flash, setFlash] = useState(null);

  const load = useCallback(async (preferId) => {
    setData((d) => ({ ...d, status: d.items.length ? d.status : "loading", error: "" }));
    try {
      const res = await supportApi.listSupportRequests({ limit: 50 });
      const items = res?.items || [];
      setData({ status: items.length ? "ready" : "empty", items, error: "" });
      setSelectedId((cur) => {
        const want = preferId || queryRequestId || cur;
        return items.some((r) => String(r.id) === String(want)) ? String(want) : items[0]?.id || "";
      });
    } catch (err) {
      setData({ status: "error", items: [], error: err?.message || "Không tải được yêu cầu hỗ trợ." });
    }
  }, [queryRequestId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) load(queryRequestId);
    });
    appointmentApi
      .myAppointments()
      .then((list) => {
        if (active) setAppointments((list || []).filter((a) => a.status === "CONFIRMED" || a.status === "COMPLETED"));
      })
      .catch(() => {
        if (active) setAppointments([]);
      });
    return () => {
      active = false;
    };
  }, [load, queryRequestId]);

  function selectRequest(id) {
    setSelectedId(id);
    setSupplement("");
    setSupError("");
    setFlash(null);
  }

  const selected = data.items.find((r) => r.id === selectedId) || null;
  const resolved = selected?.status === "RESOLVED";

  async function submit(e) {
    e.preventDefault();
    if (sending) return;
    setFlash(null);
    const next = {};
    if (!type) next.type = "Vui lòng chọn loại yêu cầu";
    if (!content.trim()) next.content = "Vui lòng nhập nội dung yêu cầu";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSending(true);
    try {
      const created = await supportApi.createSupportRequest({ type, content: content.trim(), appointmentId: appointmentId || null });
      setType("");
      setAppointmentId("");
      setContent("");
      setFlash({ tone: "ok", text: `Đã gửi yêu cầu #${created.code || created.id}. Trạng thái: Chờ tiếp nhận.` });
      await load(created.id);
    } catch (err) {
      // Giữ nguyên nội dung đang soạn để gửi lại.
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      setFlash({ tone: "error", text: err?.message || "Gửi yêu cầu không thành công. Nội dung đang soạn vẫn được giữ lại." });
    } finally {
      setSending(false);
    }
  }

  async function sendSupplement() {
    if (!selected || supSending) return;
    if (!supplement.trim()) {
      setSupError("Vui lòng nhập nội dung bổ sung");
      return;
    }
    setSupSending(true);
    setSupError("");
    try {
      await supportApi.addSupplement(selected.id, { content: supplement.trim() });
      setSupplement("");
      setFlash({ tone: "ok", text: "Đã gửi thông tin bổ sung." });
      await load(selected.id);
    } catch (err) {
      setSupError(err?.fieldErrors?.content || err?.message || "Gửi bổ sung không thành công.");
    } finally {
      setSupSending(false);
    }
  }

  const relatedLabel = (r) => (r.appointment?.startAt ? `Lịch liên quan ${formatDate(r.appointment.startAt)} ${formatTime(r.appointment.startAt)}` : "Không gắn lịch");

  return (
    <div className="apt-page">
      <div className="apt-head">
        <div>
          <h1>Yêu cầu hỗ trợ</h1>
          <p>Gửi câu hỏi hành chính, chăm sóc hoặc nhu cầu hỗ trợ khi ở xa. Nhân viên và bác sĩ sẽ phản hồi tại đây.</p>
        </div>
      </div>

      <EmergencyAlert />

      {flash && (
        <div className={`apt-flash ${flash.tone === "error" ? "apt-flash--error" : ""}`} role="status">
          {flash.text}
        </div>
      )}

      <div className="apt-grid">
        <div className="apt-col">
          {/* (1) Yêu cầu của tôi */}
          <section className="apt-card" aria-labelledby="mine-title">
            <div className="apt-card__head">
              <div>
                <h2 id="mine-title" className="apt-card__title">Yêu cầu của tôi</h2>
                <p className="apt-card__sub">
                  {data.status === "ready" ? `${data.items.length} yêu cầu · ` : ""}chỉ hiển thị yêu cầu của bạn
                </p>
              </div>
            </div>
            <StateBlock
              status={data.status}
              emptyTitle="Bạn chưa có yêu cầu hỗ trợ nào"
              emptyDescription="Dùng khung “Gửi yêu cầu mới” bên cạnh để đặt câu hỏi cho nhân viên và bác sĩ."
              errorMessage={data.error}
              onRetry={() => load()}
            >
              <div className="apt-table-wrap">
                <table className="apt-table">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Loại</th>
                      <th>Thời gian gửi</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((r) => {
                      const st = SUPPORT_STATUS[r.status] || { label: r.status, tone: "neutral" };
                      const isSel = r.id === selectedId;
                      return (
                        <tr
                          key={r.id}
                          className={`is-clickable ${isSel ? "is-selected" : ""}`}
                          aria-selected={isSel}
                          tabIndex={0}
                          onClick={() => selectRequest(r.id)}
                          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), selectRequest(r.id))}
                        >
                          <td><span className="apt-cell-main">#{r.code}</span></td>
                          <td>{SUPPORT_TYPE[r.type] || r.type}</td>
                          <td>{formatDate(r.createdAt)} · {formatTime(r.createdAt)}</td>
                          <td><StatusBadge label={st.label} tone={st.tone} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </StateBlock>
          </section>

          {/* (4) Trao đổi */}
          {selected && (
            <section className="apt-card" aria-labelledby="thread-title">
              <div className="apt-card__head">
                <div>
                  <h2 id="thread-title" className="apt-card__title">Trao đổi · #{selected.code}</h2>
                  <p className="apt-card__sub">{SUPPORT_TYPE[selected.type] || selected.type} · {relatedLabel(selected)}</p>
                </div>
                <StatusBadge {...(SUPPORT_STATUS[selected.status] || { label: selected.status, tone: "neutral" })} />
              </div>

              <div className="sup-thread">
                <div className="sup-msg sup-msg--mine">
                  <div className="sup-msg__head">
                    <span className="sup-msg__who">Bạn</span>
                    <span className="sup-msg__role">Bệnh nhân</span>
                    <span className="sup-msg__when">{formatShort(selected.createdAt)}</span>
                  </div>
                  <p className="sup-msg__body">{selected.content}</p>
                </div>
                {(selected.messages || []).map((m) => {
                  const mine = m.authorRole === "PATIENT";
                  return (
                    <div key={m.id} className={`sup-msg ${mine ? "sup-msg--mine" : m.kind === "INFO_REQUEST" ? "sup-msg--ask" : ""}`}>
                      <div className="sup-msg__head">
                        <span className="sup-msg__who">{mine ? "Bạn" : m.authorName}</span>
                        <span className="sup-msg__role">
                          {mine ? "Bổ sung thông tin" : ROLE_LABEL[m.authorRole] || ""}
                          {m.kind === "INFO_REQUEST" ? " · Cần bạn bổ sung" : ""}
                        </span>
                        <span className="sup-msg__when">{formatShort(m.createdAt)}</span>
                      </div>
                      <p className="sup-msg__body">{m.body}</p>
                    </div>
                  );
                })}
                {(selected.messages || []).length === 0 && (
                  <p className="apt-hint">Chưa có phản hồi. Nhân viên sẽ trả lời trong giờ làm việc.</p>
                )}
              </div>

              {resolved ? (
                <div className="apt-box apt-box--info" style={{ marginTop: "var(--space-4)" }} role="note">
                  <Icon name="lock" />
                  <span>Yêu cầu đã xử lý xong, chỉ xem lại được lịch sử. Cần hỏi thêm, hãy gửi yêu cầu mới.</span>
                </div>
              ) : (
                <div className="apt-field" style={{ marginTop: "var(--space-4)" }}>
                  <label htmlFor="sup-add">Bổ sung thông tin</label>
                  <textarea
                    id="sup-add"
                    className="apt-textarea"
                    placeholder="Nhập thêm thông tin nếu cần…"
                    value={supplement}
                    maxLength={MAX_CONTENT}
                    aria-invalid={Boolean(supError)}
                    onChange={(e) => { setSupplement(e.target.value); setSupError(""); }}
                  />
                  {supError && <p className="apt-error">{supError}</p>}
                  <div className="apt-actions" style={{ justifyContent: "flex-end" }}>
                    <button type="button" className="apt-btn apt-btn--secondary" disabled={supSending} onClick={sendSupplement}>
                      <Icon name="send" /> {supSending ? "Đang gửi…" : "Gửi bổ sung"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* (2)(3) Gửi yêu cầu mới */}
        <section className="apt-card" aria-labelledby="new-title">
          <div className="apt-card__head">
            <h2 id="new-title" className="apt-card__title">Gửi yêu cầu mới</h2>
          </div>
          <form className="apt-form" noValidate onSubmit={submit}>
            <div className="apt-field">
              <label htmlFor="sup-type">Loại yêu cầu</label>
              <select
                id="sup-type"
                className="apt-select"
                value={type}
                aria-invalid={Boolean(errors.type)}
                onChange={(e) => { setType(e.target.value); setErrors({ ...errors, type: undefined }); }}
              >
                <option value="">Chọn loại yêu cầu</option>
                {Object.entries(SUPPORT_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {errors.type ? <p className="apt-error">{errors.type}</p> : <p className="apt-hint">Hành chính · Chăm sóc · Hỗ trợ ở xa</p>}
            </div>

            <div className="apt-field">
              <span style={{ display: "flex" }}>
                <label htmlFor="sup-appt">Lịch liên quan</label>
                <span className="apt-counter">Không bắt buộc</span>
              </span>
              <select
                id="sup-appt"
                className="apt-select"
                value={appointmentId}
                aria-invalid={Boolean(errors.appointmentId)}
                onChange={(e) => { setAppointmentId(e.target.value); setErrors({ ...errors, appointmentId: undefined }); }}
              >
                <option value="">{appointments.length ? "Không gắn lịch" : "Bạn chưa có lịch khám phù hợp"}</option>
                {appointments.map((a) => <option key={a.id} value={a.id}>{apptLabel(a)}</option>)}
              </select>
              {errors.appointmentId && <p className="apt-error">{errors.appointmentId}</p>}
            </div>

            <div className="apt-field">
              <span style={{ display: "flex" }}>
                <label htmlFor="sup-content">Nội dung</label>
                <span className="apt-counter" aria-live="polite">{content.length}/{MAX_CONTENT}</span>
              </span>
              <textarea
                id="sup-content"
                className="apt-textarea"
                value={content}
                maxLength={MAX_CONTENT}
                aria-invalid={Boolean(errors.content)}
                onChange={(e) => { setContent(e.target.value.slice(0, MAX_CONTENT)); setErrors({ ...errors, content: undefined }); }}
              />
              {errors.content ? <p className="apt-error">{errors.content}</p>
                : <p className="apt-hint">Bắt buộc. Không nhập mật khẩu hoặc số thẻ ngân hàng.</p>}
            </div>

            <button type="submit" className="apt-btn apt-btn--primary" disabled={sending}>
              <Icon name="send" /> {sending ? "Đang gửi…" : "Gửi yêu cầu"}
            </button>
            <div className="apt-box apt-box--info">
              <Icon name="info" />
              <span>Sau khi gửi, bạn nhận mã yêu cầu và trạng thái “Chờ tiếp nhận”. Nếu gửi lỗi, nội dung đang soạn được giữ lại.</span>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
