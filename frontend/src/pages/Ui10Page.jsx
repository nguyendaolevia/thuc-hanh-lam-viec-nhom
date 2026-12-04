// UI-10 · Điều phối lịch và duyệt đổi lịch (nhân viên y tế). Thiết kế: Figma "UI-10 · Điều phối lịch và duyệt đổi lịch".
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { patientApi } from "../api";
import {
  appointmentApi,
  APPOINTMENT_STATUS,
  REQUEST_STATUS,
  formatDate,
  formatShort,
  formatTime,
  isoDateVN,
  todayVN,
} from "../api";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Icon } from "./aptIcons";
import "./appointments.css";

const PAGE_SIZE = 10;

const ACTION_LABEL = {
  SLOT_CREATE: "Tạo khung giờ",
  APPOINTMENT_CREATE: "Tạo lịch tái khám",
  APPOINTMENT_COMPLETED: "Cập nhật trạng thái: Hoàn tất",
  APPOINTMENT_NO_SHOW: "Cập nhật trạng thái: Không đến",
  APPOINTMENT_CANCELLED: "Hủy lịch",
  RESCHEDULE_REQUEST: "Bệnh nhân gửi đề nghị đổi lịch",
  RESCHEDULE_APPROVE: "Chấp thuận đổi lịch",
  RESCHEDULE_REJECT: "Từ chối đổi lịch",
};

const requestCode = (id) => `#DL-${String(id).padStart(3, "0")}`;

const EMPTY_FORM = {
  slotId: "",
  doctorId: "",
  date: "",
  startTime: "",
  endTime: "",
  location: "",
  patientId: "",
  preparationNote: "",
};

function StatusMenu({ appointment, onPick }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const pick = (status) => {
    setOpen(false);
    onPick(appointment, status);
  };

  return (
    <div className="apt-menu" ref={ref}>
      <button
        type="button"
        className="apt-btn apt-btn--secondary apt-btn--sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="chevronDown" size={16} /> Cập nhật
      </button>
      {open && (
        <div className="apt-menu__list" role="menu">
          <button type="button" role="menuitem" onClick={() => pick("COMPLETED")}>Hoàn tất</button>
          <button type="button" role="menuitem" onClick={() => pick("NO_SHOW")}>Không đến</button>
          <button type="button" role="menuitem" className="is-danger" onClick={() => pick("CANCELLED")}>
            Hủy lịch
          </button>
        </div>
      )}
    </div>
  );
}

export function Ui10Page() {
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [patientQuery, setPatientQuery] = useState("");
  const [patientsError, setPatientsError] = useState("");
  const [freeSlots, setFreeSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  // ----- bảng lịch hẹn
  const [filters, setFilters] = useState({ date: "", doctorId: "", status: "" });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ status: "loading", items: [], total: 0, error: "" });
  const [cancelling, setCancelling] = useState(null); // { id, reason, error }
  const [rowBusy, setRowBusy] = useState("");

  // ----- đề nghị đổi lịch
  const [requests, setRequests] = useState({ status: "loading", items: [], error: "" });
  const [selectedReqId, setSelectedReqId] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [deciding, setDeciding] = useState("");

  // ----- form tạo khung + lịch
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState("");
  const formRef = useRef(null);

  const [activity, setActivity] = useState({ status: "loading", items: [], error: "" });
  const [flash, setFlash] = useState(null);

  const loadList = useCallback(async () => {
    setList((s) => ({ ...s, status: "loading" }));
    try {
      const data = await appointmentApi.listAppointments({ ...applied, page, limit: PAGE_SIZE });
      setList({ status: data.items.length ? "ready" : "empty", items: data.items, total: data.total, error: "" });
    } catch (e) {
      setList({ status: "error", items: [], total: 0, error: e.message });
    }
  }, [applied, page]);

  const loadRequests = useCallback(async () => {
    try {
      const items = await appointmentApi.listRequests();
      setRequests({ status: items.length ? "ready" : "empty", items, error: "" });
      setSelectedReqId((cur) => (items.some((r) => r.id === cur) ? cur : items[0]?.id || ""));
    } catch (e) {
      setRequests({ status: "error", items: [], error: e.message });
    }
  }, []);

  const loadActivity = useCallback(async () => {
    try {
      const items = await appointmentApi.activity(8);
      setActivity({ status: items.length ? "ready" : "empty", items, error: "" });
    } catch (e) {
      setActivity({ status: "error", items: [], error: e.message });
    }
  }, []);

  const loadFreeSlots = useCallback(async (doctorId = "", date = "") => {
    setSlotsLoading(true);
    try {
      const items = await appointmentApi.listSlots({ doctorId, date, available: true });
      setFreeSlots(Array.isArray(items) ? items : []);
    } catch {
      setFreeSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    appointmentApi
      .listDoctors()
      .then((list) => {
        if (active) setDoctors(list);
      })
      .catch(() => {
        if (active) setDoctors([]);
      });
    Promise.resolve().then(() => {
      if (!active) return;
      loadRequests();
      loadActivity();
    });
    return () => {
      active = false;
    };
  }, [loadRequests, loadActivity]);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      patientApi
        .list({ q: patientQuery.trim(), limit: 100 })
        .then((d) => {
          if (alive) {
            setPatients(d.items || []);
            setPatientsError("");
          }
        })
        .catch(() => {
          if (alive) setPatientsError("Chưa tải được danh sách bệnh nhân");
        });
    }, patientQuery ? 250 : 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [patientQuery]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadFreeSlots(form.doctorId, form.date);
    });
    return () => {
      active = false;
    };
  }, [form.doctorId, form.date, loadFreeSlots]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadList();
    });
    return () => {
      active = false;
    };
  }, [loadList]);

  const refreshAll = () => {
    loadList();
    loadRequests();
    loadActivity();
    loadFreeSlots(form.doctorId, form.date);
  };

  const say = (text, tone = "ok") => setFlash({ text, tone });

  // ------------------------------------------------------------------ cập nhật trạng thái
  const applyStatus = async (appointment, status, reason = "") => {
    setRowBusy(appointment.id);
    try {
      await appointmentApi.updateStatus(appointment.id, { status, reason });
      setCancelling(null);
      say(`Đã cập nhật lịch ${appointment.patientCode} sang “${APPOINTMENT_STATUS[status].label}”.`);
      loadList();
      loadActivity();
    } catch (e) {
      if (status === "CANCELLED") {
        setCancelling((c) => ({ ...c, error: e.fieldErrors?.reason || e.message }));
      } else {
        say(e.message, "error");
      }
    } finally {
      setRowBusy("");
    }
  };

  const onPickStatus = (appointment, status) => {
    if (status === "CANCELLED") {
      setCancelling({ id: appointment.id, reason: "", error: "" });
      return;
    }
    applyStatus(appointment, status);
  };

  const confirmCancel = (appointment) => {
    if (!cancelling.reason.trim()) {
      setCancelling((c) => ({ ...c, error: "Vui lòng nhập lý do hủy lịch" }));
      return;
    }
    applyStatus(appointment, "CANCELLED", cancelling.reason.trim());
  };

  // ------------------------------------------------------------------ duyệt / từ chối
  const selectedReq = requests.items.find((r) => r.id === selectedReqId);

  const decide = async (kind) => {
    if (!selectedReq || deciding) return;
    if (kind === "reject" && !rejectReason.trim()) {
      setRejectError("Vui lòng nhập lý do từ chối");
      return;
    }
    setDeciding(kind);
    setRejectError("");
    try {
      if (kind === "approve") {
        await appointmentApi.approve(selectedReq.id);
        say(`Đã chấp thuận ${requestCode(selectedReq.id)}. Lịch mới ${formatShort(selectedReq.desired.startAt)} đã được tạo.`);
      } else {
        await appointmentApi.reject(selectedReq.id, rejectReason.trim());
        say(`Đã từ chối ${requestCode(selectedReq.id)}. Lịch cũ giữ nguyên.`);
      }
      setRejectReason("");
      refreshAll();
    } catch (e) {
      if (e.fieldErrors?.reason) setRejectError(e.fieldErrors.reason);
      else say(e.message, "error");
      if (e.code === "REQUEST_ALREADY_DECIDED") loadRequests();
    } finally {
      setDeciding("");
    }
  };

  // ------------------------------------------------------------------ tạo khung / lịch
  const setField = (name) => (e) => {
    const val = e.target.value;
    setForm((f) => {
      const next = { ...f, [name]: val };
      if (name === "doctorId" || name === "date") {
        next.slotId = "";
      }
      return next;
    });
    setFormErrors((errs) => ({ ...errs, [name]: undefined, slotId: undefined }));
  };

  const handleSelectFreeSlot = (e) => {
    const pickedId = e.target.value;
    if (!pickedId) {
      setForm((f) => ({ ...f, slotId: "" }));
      setFormErrors((errs) => ({ ...errs, slotId: undefined }));
      return;
    }
    const found = freeSlots.find((s) => String(s.id) === pickedId);
    if (!found) return;
    setForm((f) => ({
      ...f,
      slotId: String(found.id),
      doctorId: String(found.doctorId),
      date: isoDateVN(found.startAt),
      startTime: formatTime(found.startAt),
      endTime: formatTime(found.endAt),
      location: found.location || "",
    }));
    setFormErrors((errs) => ({
      ...errs,
      slotId: undefined,
      doctorId: undefined,
      date: undefined,
      startTime: undefined,
      endTime: undefined,
      location: undefined,
    }));
  };

  const validate = (withPatient) => {
    const errs = {};
    if (withPatient && form.slotId) {
      if (!form.patientId) errs.patientId = "Vui lòng chọn bệnh nhân";
      setFormErrors(errs);
      return Object.keys(errs).length === 0;
    }
    if (!form.doctorId) errs.doctorId = "Vui lòng chọn bác sĩ";
    if (!form.date) errs.date = "Vui lòng chọn ngày khám";
    else if (form.date < todayVN()) errs.date = "Ngày phải từ hôm nay trở đi";
    if (!form.startTime) errs.startTime = "Vui lòng nhập giờ bắt đầu";
    if (!form.endTime) errs.endTime = "Vui lòng nhập giờ kết thúc";
    if (form.startTime && form.endTime && form.endTime <= form.startTime) {
      errs.endTime = "Giờ kết thúc phải sau giờ bắt đầu";
    }
    if (!form.location.trim()) errs.location = "Vui lòng nhập địa điểm";
    if (withPatient && !form.patientId) errs.patientId = "Vui lòng chọn bệnh nhân";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (withPatient) => {
    if (saving) return;
    if (!validate(withPatient)) return;
    setSaving(withPatient ? "appointment" : "slot");
    const slot = {
      doctorId: form.doctorId,
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      location: form.location.trim(),
    };
    try {
      if (withPatient) {
        const patient = patients.find((p) => String(p.id) === form.patientId);
        // Dùng slotId đã chọn, hoặc ghép khung trống khớp hoàn toàn bác sĩ/ngày/giờ/phòng để tránh 409 SLOT_OVERLAP (TC-4.2-07).
        const matchedSlotId =
          form.slotId ||
          freeSlots.find(
            (s) =>
              String(s.doctorId) === String(form.doctorId) &&
              isoDateVN(s.startAt) === form.date &&
              formatTime(s.startAt) === form.startTime &&
              formatTime(s.endAt) === form.endTime &&
              String(s.location || "").trim().toLowerCase() === slot.location.toLowerCase()
          )?.id ||
          "";
        const payload = matchedSlotId
          ? {
              slotId: String(matchedSlotId),
              patientId: form.patientId,
              patientLabel: patient?.fullName,
              preparationNote: form.preparationNote,
            }
          : {
              ...slot,
              patientId: form.patientId,
              patientLabel: patient?.fullName,
              preparationNote: form.preparationNote,
            };
        const created = await appointmentApi.createAppointment(payload);
        say(`Đã tạo lịch ${formatShort(created.startAt)} cho ${created.patientName}.`);
        setForm((f) => ({ ...EMPTY_FORM, doctorId: f.doctorId, date: f.date, location: f.location }));
      } else {
        const createdSlot = await appointmentApi.createSlot(slot);
        say(`Đã tạo khung ${formatDate(`${form.date}T${form.startTime}:00+07:00`)} · ${form.startTime}–${form.endTime}.`);
        setForm((f) => ({
          ...EMPTY_FORM,
          doctorId: f.doctorId,
          date: f.date,
          location: f.location,
          slotId: createdSlot?.id ? String(createdSlot.id) : "",
          startTime: createdSlot?.startAt ? formatTime(createdSlot.startAt) : "",
          endTime: createdSlot?.endAt ? formatTime(createdSlot.endAt) : "",
        }));
      }
      setFormErrors({});
      loadList();
      loadActivity();
      loadFreeSlots(form.doctorId, form.date);
    } catch (e) {
      setFormErrors(e.fieldErrors || {});
      say(e.message, "error");
    } finally {
      setSaving("");
    }
  };

  const totalPages = Math.max(1, Math.ceil(list.total / PAGE_SIZE));
  const err = (name) => formErrors[name];

  return (
    <div className="apt-page">
      <div className="apt-head">
        <div>
          <h1>Điều phối lịch tái khám</h1>
          <p>Quản lý khung tiếp nhận, lập lịch đầu và xử lý đề nghị đổi lịch của bệnh nhân.</p>
        </div>
        <button
          type="button"
          className="apt-btn apt-btn--primary"
          onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
        >
          <Icon name="plus" /> Tạo khung và lịch
        </button>
      </div>

      {flash && (
        <div className={`apt-flash ${flash.tone === "error" ? "apt-flash--error" : ""}`} role="status">
          {flash.text}
        </div>
      )}

      {/* (1) Bảng lịch hẹn */}
      <section className="apt-card" aria-labelledby="apt-list-title">
        <h2 id="apt-list-title" className="apt-card__title" style={{ marginBottom: 16 }}>
          Lịch hẹn
        </h2>
        <form
          className="apt-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setApplied(filters);
          }}
        >
          <div className="apt-field">
            <label htmlFor="f-date">Ngày hẹn</label>
            <input id="f-date" type="date" className="apt-input" value={filters.date}
              onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
          </div>
          <div className="apt-field">
            <label htmlFor="f-doctor">Bác sĩ</label>
            <select id="f-doctor" className="apt-select" value={filters.doctorId}
              onChange={(e) => setFilters({ ...filters, doctorId: e.target.value })}>
              <option value="">Tất cả bác sĩ</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
            </select>
          </div>
          <div className="apt-field">
            <label htmlFor="f-status">Trạng thái lịch</label>
            <select id="f-status" className="apt-select" value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">Tất cả trạng thái</option>
              {Object.entries(APPOINTMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <button type="submit" className="apt-btn apt-btn--secondary">Lọc</button>
        </form>

        <StateBlock
          status={list.status}
          emptyTitle="Không có lịch phù hợp"
          emptyDescription="Đổi ngày, bác sĩ hoặc trạng thái để xem lịch khác."
          errorMessage={list.error}
          onRetry={loadList}
        >
          <div className="apt-table-wrap">
            <table className="apt-table">
              <thead>
                <tr>
                  <th>Giờ</th>
                  <th>Bệnh nhân</th>
                  <th>Bác sĩ</th>
                  <th>Địa điểm</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((a) => {
                  const st = APPOINTMENT_STATUS[a.status] || { label: a.status, tone: "neutral" };
                  const isCancelling = cancelling?.id === a.id;
                  return (
                    <Fragment key={a.id}>
                      <tr>
                        <td>
                          <span className="apt-cell-main">{formatTime(a.startAt)}</span>
                          <span className="apt-cell-sub">{formatDate(a.startAt)}</span>
                        </td>
                        <td>
                          {a.patientName}
                          <span className="apt-cell-sub">{a.patientCode}</span>
                        </td>
                        <td>{a.doctorName}</td>
                        <td>{a.location}</td>
                        <td>
                          <StatusBadge label={st.label} tone={st.tone} />
                          {a.statusReason && a.status !== "CONFIRMED" && (
                            <span className="apt-cell-sub">{a.statusReason}</span>
                          )}
                        </td>
                        <td>
                          {a.status === "CONFIRMED" ? (
                            rowBusy === a.id ? <span className="apt-cell-sub">Đang cập nhật…</span>
                              : <StatusMenu appointment={a} onPick={onPickStatus} />
                          ) : (
                            <span className="apt-cell-sub">{a.statusChangedByName || "—"}</span>
                          )}
                        </td>
                      </tr>
                      {isCancelling && (
                        <tr>
                          <td colSpan={6}>
                            <div className="apt-inline">
                              <div className="apt-field">
                                <label htmlFor={`cancel-${a.id}`}>Lý do hủy lịch {a.patientCode}</label>
                                <input id={`cancel-${a.id}`} className="apt-input" autoFocus
                                  value={cancelling.reason} maxLength={255}
                                  aria-invalid={Boolean(cancelling.error)}
                                  placeholder="Ví dụ: Bác sĩ nghỉ đột xuất"
                                  onChange={(e) => setCancelling({ ...cancelling, reason: e.target.value, error: "" })} />
                                {cancelling.error && <p className="apt-error">{cancelling.error}</p>}
                              </div>
                              <div className="apt-actions" style={{ marginTop: 26 }}>
                                <button type="button" className="apt-btn apt-btn--secondary"
                                  onClick={() => setCancelling(null)}>Thôi</button>
                                <button type="button" className="apt-btn apt-btn--danger"
                                  disabled={rowBusy === a.id} onClick={() => confirmCancel(a)}>
                                  <Icon name="x" /> Xác nhận hủy
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          {list.total > PAGE_SIZE && (
            <div className="apt-pager">
              <span>
                Hiển thị {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, list.total)} trên {list.total} lịch
              </span>
              <div className="apt-actions">
                <button type="button" className="apt-btn apt-btn--secondary apt-btn--sm" disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}><Icon name="chevronLeft" size={16} /> Trước</button>
                <button type="button" className="apt-btn apt-btn--secondary apt-btn--sm" disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}>Sau <Icon name="chevronRight" size={16} /></button>
              </div>
            </div>
          )}
        </StateBlock>
        <p className="apt-note">
          <Icon name="info" size={16} />
          “Hoàn tất”, “Không đến”, “Đã hủy” chọn từ nút Cập nhật; hủy cần ghi lý do. Không đưa lịch đã hoàn tất về “Đã xác nhận”.
        </p>
      </section>

      <div className="apt-grid">
        <div className="apt-col">
          {/* (2) Tạo khung và lịch đầu */}
          <section className="apt-card" ref={formRef} aria-labelledby="apt-form-title">
            <div className="apt-card__head">
              <div>
                <h2 id="apt-form-title" className="apt-card__title">Tạo khung và lịch đầu</h2>
                <p className="apt-card__sub">Mỗi khung của một bác sĩ chỉ nhận một bệnh nhân.</p>
              </div>
            </div>
            <form className="apt-form" noValidate onSubmit={(e) => { e.preventDefault(); submit(true); }}>
              <div className="apt-row">
                <div className="apt-field">
                  <label htmlFor="c-doctor">Bác sĩ</label>
                  <select id="c-doctor" className="apt-select" value={form.doctorId} onChange={setField("doctorId")}
                    aria-invalid={Boolean(err("doctorId"))}>
                    <option value="">Chọn bác sĩ</option>
                    {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
                  </select>
                  {err("doctorId") && <p className="apt-error">{err("doctorId")}</p>}
                </div>
                <div className="apt-field">
                  <label htmlFor="c-date">Ngày</label>
                  <input id="c-date" type="date" className="apt-input" min={todayVN()} value={form.date}
                    onChange={setField("date")} aria-invalid={Boolean(err("date"))} />
                  {err("date") && <p className="apt-error">{err("date")}</p>}
                </div>
              </div>
              <div className="apt-field">
                <label htmlFor="c-slot">Khung giờ trống có sẵn</label>
                <select id="c-slot" className="apt-select" value={form.slotId} onChange={handleSelectFreeSlot}
                  aria-invalid={Boolean(err("slotId"))}>
                  <option value="">
                    {slotsLoading
                      ? "Đang tải khung giờ trống…"
                      : freeSlots.length
                        ? `— Tạo khung giờ mới (hoặc chọn ${freeSlots.length} khung trống) —`
                        : "— Chưa có khung trống khớp bộ lọc, tạo khung mới bên dưới —"}
                  </option>
                  {freeSlots.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {formatDate(s.startAt)} · {formatTime(s.startAt)}–{formatTime(s.endAt)} · {s.doctorName} · {s.location}
                    </option>
                  ))}
                </select>
                {err("slotId") ? <p className="apt-error">{err("slotId")}</p>
                  : <p className="apt-hint">Chọn khung trống đã mở để đặt lịch ngay, hoặc để trống để tạo khung mới.</p>}
              </div>
              <div className="apt-row apt-row--3">
                <div className="apt-field">
                  <label htmlFor="c-start">Bắt đầu</label>
                  <input id="c-start" type="time" className="apt-input" value={form.startTime}
                    disabled={Boolean(form.slotId)} onChange={setField("startTime")} aria-invalid={Boolean(err("startTime"))} />
                  {err("startTime") && <p className="apt-error">{err("startTime")}</p>}
                </div>
                <div className="apt-field">
                  <label htmlFor="c-end">Kết thúc</label>
                  <input id="c-end" type="time" className="apt-input" value={form.endTime}
                    disabled={Boolean(form.slotId)} onChange={setField("endTime")} aria-invalid={Boolean(err("endTime"))} />
                  {err("endTime") && <p className="apt-error">{err("endTime")}</p>}
                </div>
                <div className="apt-field">
                  <label htmlFor="c-loc">Địa điểm</label>
                  <input id="c-loc" className="apt-input" value={form.location} maxLength={150}
                    disabled={Boolean(form.slotId)} placeholder="Phòng 204, khu A" onChange={setField("location")}
                    aria-invalid={Boolean(err("location"))} />
                  {err("location") && <p className="apt-error">{err("location")}</p>}
                </div>
              </div>
              <div className="apt-field">
                <label htmlFor="c-patient">Bệnh nhân</label>
                <input
                  id="c-patient-search"
                  type="search"
                  className="apt-input"
                  value={patientQuery}
                  placeholder="Tìm nhanh theo mã BN, tên hoặc SĐT…"
                  aria-label="Tìm nhanh bệnh nhân"
                  onChange={(e) => setPatientQuery(e.target.value)}
                  style={{ marginBottom: 6 }}
                />
                <select id="c-patient" className="apt-select" value={form.patientId} onChange={setField("patientId")}
                  aria-invalid={Boolean(err("patientId"))}>
                  <option value="">Chọn bệnh nhân</option>
                  {patients.map((p) => (
                    <option key={p.id} value={String(p.id)}>{p.code} · {p.fullName}</option>
                  ))}
                </select>
                {err("patientId") ? <p className="apt-error">{err("patientId")}</p>
                  : <p className="apt-hint">{patientsError || "Để trống nếu chỉ tạo khung tiếp nhận."}</p>}
              </div>
              <div className="apt-field">
                <label htmlFor="c-prep">Hướng dẫn chuẩn bị</label>
                <textarea id="c-prep" className="apt-textarea" value={form.preparationNote} maxLength={2000}
                  placeholder="Mỗi dòng một lưu ý, ví dụ: Nhịn ăn sáng để lấy máu xét nghiệm."
                  onChange={setField("preparationNote")} />
              </div>
              <div className="apt-actions">
                <button type="button" className="apt-btn apt-btn--secondary" disabled={Boolean(saving) || Boolean(form.slotId)}
                  onClick={() => submit(false)}>
                  {saving === "slot" ? "Đang tạo…" : "Chỉ tạo khung"}
                </button>
                <button type="submit" className="apt-btn apt-btn--primary" disabled={Boolean(saving)}>
                  <Icon name="check" /> {saving === "appointment" ? "Đang tạo…" : "Tạo lịch"}
                </button>
              </div>
            </form>
          </section>

          {/* (5) Kết quả và lịch sử */}
          <section className="apt-card" aria-labelledby="apt-act-title">
            <div className="apt-card__head">
              <div>
                <h2 id="apt-act-title" className="apt-card__title">Kết quả và lịch sử</h2>
                <p className="apt-card__sub">Thao tác gần đây trên lịch, kèm người xử lý và lý do.</p>
              </div>
            </div>
            <StateBlock
              status={activity.status}
              emptyTitle="Chưa có thao tác nào"
              emptyDescription="Khi tạo lịch, cập nhật trạng thái hay duyệt đổi lịch, thao tác sẽ hiện ở đây."
              errorMessage={activity.error}
              onRetry={loadActivity}
            >
              <ul className="apt-timeline">
                {activity.items.map((x) => (
                  <li key={x.id}>
                    <div>
                      <span className="apt-timeline__when">{formatShort(x.at)}</span>
                      <span className="apt-timeline__who">{x.actorName || "Hệ thống"}</span>
                    </div>
                    <div>
                      <span className="apt-timeline__what">{ACTION_LABEL[x.action] || x.action}</span>
                      <span className="apt-timeline__detail">
                        {[x.patientCode, x.patientName, x.startAt && formatShort(x.startAt)].filter(Boolean).join(" · ")}
                        {x.reason ? `. Lý do: ${x.reason}` : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </StateBlock>
          </section>
        </div>

        {/* (3)(4) Đề nghị đổi lịch */}
        <section className="apt-card" aria-labelledby="apt-req-title">
          <div className="apt-card__head">
            <div>
              <h2 id="apt-req-title" className="apt-card__title">Đề nghị đổi lịch</h2>
              <p className="apt-card__sub">
                {requests.status === "ready" ? `${requests.items.length} đề nghị chờ duyệt` : "Chỉ hiện đề nghị đang chờ duyệt"}
              </p>
            </div>
          </div>
          <StateBlock
            status={requests.status}
            emptyTitle="Không có đề nghị chờ duyệt"
            emptyDescription="Đề nghị mới của bệnh nhân sẽ hiện ở đây."
            errorMessage={requests.error}
            onRetry={loadRequests}
          >
            <div className="apt-form">
              <ul className="apt-list">
                {requests.items.map((r) => (
                  <li key={r.id}>
                    <button type="button" className={`apt-req ${r.id === selectedReqId ? "is-selected" : ""}`}
                      aria-pressed={r.id === selectedReqId}
                      onClick={() => { setSelectedReqId(r.id); setRejectReason(""); setRejectError(""); }}>
                      <span>
                        <span className="apt-req__title">{requestCode(r.id)} · {r.patientName} · {r.patientCode}</span>
                        <span className="apt-req__meta">Gửi {formatShort(r.createdAt)}</span>
                      </span>
                      <StatusBadge label={REQUEST_STATUS.PENDING.label} tone="warn" />
                    </button>
                  </li>
                ))}
              </ul>

              {selectedReq && (
                <>
                  <div className="apt-compare">
                    <div className="apt-box">
                      <span className="apt-box__label">Lịch hiện tại</span>
                      <span className="apt-box__value">{formatShort(selectedReq.current.startAt)}</span>
                      <span className="apt-cell-sub">{selectedReq.current.doctorName} · {selectedReq.current.location}</span>
                    </div>
                    <Icon name="arrowRight" />
                    <div className="apt-box apt-box--accent">
                      <span className="apt-box__label">Khung mong muốn</span>
                      <span className="apt-box__value">{formatShort(selectedReq.desired.startAt)}</span>
                      <span className="apt-cell-sub">{selectedReq.desired.doctorName} · {selectedReq.desired.location}</span>
                    </div>
                  </div>
                  {!selectedReq.desired.available && (
                    <p className="apt-error">Khung mong muốn đã có người đặt hoặc đã qua. Nên từ chối kèm lý do.</p>
                  )}
                  <div className="apt-box apt-box--warn">
                    <span className="apt-box__label">Lý do của bệnh nhân</span>
                    {selectedReq.reason}
                  </div>
                  <div className="apt-field">
                    <label htmlFor="reject-reason">Lý do từ chối</label>
                    <textarea id="reject-reason" className="apt-textarea" value={rejectReason} maxLength={500}
                      placeholder="Nhập lý do nếu từ chối…" aria-invalid={Boolean(rejectError)}
                      onChange={(e) => { setRejectReason(e.target.value); setRejectError(""); }} />
                    {rejectError ? <p className="apt-error">{rejectError}</p> : <p className="apt-hint">Bắt buộc khi từ chối.</p>}
                  </div>
                  <div className="apt-actions apt-actions--fill">
                    <button type="button" className="apt-btn apt-btn--danger" disabled={Boolean(deciding)}
                      onClick={() => decide("reject")}>
                      <Icon name="x" /> {deciding === "reject" ? "Đang gửi…" : "Từ chối"}
                    </button>
                    <button type="button" className="apt-btn apt-btn--primary" disabled={Boolean(deciding)}
                      onClick={() => decide("approve")}>
                      <Icon name="check" /> {deciding === "approve" ? "Đang duyệt…" : "Chấp thuận"}
                    </button>
                  </div>
                  <p className="apt-note">
                    <Icon name="shield" size={16} />
                    Khi chấp thuận, hệ thống kiểm tra lại chỗ trống và lịch trùng của bệnh nhân trong cùng giao dịch.
                  </p>
                </>
              )}
            </div>
          </StateBlock>
        </section>
      </div>
    </div>
  );
}
