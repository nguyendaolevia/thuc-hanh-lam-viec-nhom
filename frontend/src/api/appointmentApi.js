// Lịch tái khám & đổi lịch (UI-05, UI-10). Hợp đồng: docs/api.md mục 5.
// VITE_USE_MOCK=false thì gọi máy chủ thật; còn lại dùng dữ liệu giả trong bộ nhớ bên dưới.
import { requestApi, USE_MOCK, TIMEZONE } from "./client";

const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
};

const post = (path, body) => requestApi(path, { method: "POST", body: JSON.stringify(body || {}) });

// ------------------------------------------------------------------ định dạng giờ Việt Nam

const fmt = (iso, opts) =>
  iso ? new Intl.DateTimeFormat("vi-VN", { timeZone: TIMEZONE, ...opts }).format(new Date(iso)) : "";

export const formatDate = (iso) => fmt(iso, { day: "2-digit", month: "2-digit", year: "numeric" });
export const formatTime = (iso) => fmt(iso, { hour: "2-digit", minute: "2-digit", hour12: false });
export const formatWeekday = (iso) => {
  const s = fmt(iso, { weekday: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** "29/10 · 08:30" (vi-VN tự ghép ngày-tháng bằng gạch ngang, nên ghép tay). */
export const formatShort = (iso) => {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("vi-VN", { timeZone: TIMEZONE, day: "2-digit", month: "2-digit" })
    .formatToParts(new Date(iso));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("day")}/${get("month")} · ${formatTime(iso)}`;
};
/** Định dạng YYYY-MM-DD theo giờ Việt Nam từ ISO timestamp. */
export const isoDateVN = (iso) =>
  iso ? new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)) : "";
/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD (cho ô chọn ngày). */
export const todayVN = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export const APPOINTMENT_STATUS = {
  CONFIRMED: { label: "Đã xác nhận", tone: "success" },
  COMPLETED: { label: "Hoàn tất", tone: "info" },
  NO_SHOW: { label: "Không đến", tone: "warn" },
  CANCELLED: { label: "Đã hủy", tone: "danger" },
  REPLACED: { label: "Đã thay thế", tone: "neutral" },
};

export const REQUEST_STATUS = {
  PENDING: { label: "Chờ duyệt", tone: "warn" },
  APPROVED: { label: "Chấp thuận", tone: "success" },
  REJECTED: { label: "Từ chối", tone: "danger" },
};

// ------------------------------------------------------------------ dữ liệu giả (chỉ khi chạy mock)

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const mockError = (status, code, message, fieldErrors = {}) =>
  Object.assign(new Error(message), { status, code, fieldErrors });

const mock = (() => {
  const day = (offset, hh, mm = 0) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offset);
    d.setUTCHours(hh - 7, mm, 0, 0); // giờ Việt Nam -> UTC
    return d.toISOString();
  };
  const plus30 = (iso) => new Date(new Date(iso).getTime() + 30 * 60000).toISOString();
  const doctors = [
    { id: "2", fullName: "BS. Trần Minh Đức", room: "Phòng 204, khu A" },
    { id: "3", fullName: "BS. Lê Hoàng Nam", room: "Phòng 206, khu A" },
  ];
  let seq = 100;
  const slots = [];
  doctors.forEach((d) => {
    for (let o = 1; o <= 6; o += 1) {
      [8, 9, 10, 14].forEach((h) => {
        const startAt = day(o, h);
        slots.push({ id: String(seq++), doctorId: d.id, doctorName: d.fullName, startAt, endAt: plus30(startAt), location: d.room, isOpen: true });
      });
    }
  });
  const pastSlot = (o, h, d) => {
    const startAt = day(o, h);
    const s = { id: String(seq++), doctorId: d.id, doctorName: d.fullName, startAt, endAt: plus30(startAt), location: d.room, isOpen: true };
    slots.push(s);
    return s;
  };
  const appt = (id, patient, slot, status, extra = {}) => ({
    id, patientId: patient.id, patientCode: patient.code, patientName: patient.name,
    slotId: slot.id, doctorId: slot.doctorId, doctorName: slot.doctorName, departmentName: "Khoa Tim mạch",
    startAt: slot.startAt, endAt: slot.endAt, location: slot.location, status,
    statusReason: null, preparationNote: null, statusChangedAt: null, statusChangedByName: null,
    previousAppointmentId: null, replacedById: null, ...extra,
  });
  const p1 = { id: "1", code: "BN-2048", name: "Nguyễn Văn Thành" };
  const p2 = { id: "2", code: "BN-2049", name: "Trần Thị Hòa" };
  const p3 = { id: "3", code: "BN-2051", name: "Lê Văn Phúc" };
  const prep = "Nhịn ăn sáng từ 22:00 tối hôm trước để lấy máu xét nghiệm.\nMang theo sổ khám, thẻ BHYT và đơn thuốc cũ.\nCó mặt trước giờ hẹn 15 phút tại quầy tiếp đón khu A.";
  const sDone = pastSlot(-20, 8, doctors[0]);
  const sOld = pastSlot(-3, 9, doctors[0]);
  const appointments = [
    appt("11", p1, slots[0], "CONFIRMED", { preparationNote: prep, previousAppointmentId: "10" }),
    appt("10", p1, sOld, "REPLACED", { statusReason: "Đổi lịch theo đề nghị", replacedById: "11" }),
    appt("9", p1, sDone, "COMPLETED", { preparationNote: "Mang theo kết quả xét nghiệm cũ." }),
    appt("12", p2, slots[1], "CONFIRMED", { preparationNote: "Mang theo sổ khám." }),
    appt("13", p3, slots[24], "CONFIRMED"),
  ];
  const requests = [
    { id: "34", appointmentId: "12", desiredSlotId: slots[9].id, status: "PENDING", reason: "Gia đình ở xa, cần thêm thời gian sắp xếp người đưa đi khám.", createdAt: day(-1, 7, 50) },
    { id: "33", appointmentId: "13", desiredSlotId: slots[26].id, status: "PENDING", reason: "Bận công tác đột xuất.", createdAt: day(-2, 21, 15) },
    { id: "31", appointmentId: "10", desiredSlotId: slots[0].id, status: "APPROVED", reason: "Đi công tác", createdAt: day(-5, 9), decidedAt: day(-4, 14, 20), decidedByName: "Lê Thị Mai", newAppointmentId: "11" },
  ];
  const activity = [
    { id: "a1", at: day(-4, 14, 20), action: "RESCHEDULE_APPROVE", actorName: "Lê Thị Mai", reason: null, patientName: p1.name, patientCode: p1.code, startAt: slots[0].startAt },
    { id: "a2", at: day(-6, 16, 45), action: "APPOINTMENT_COMPLETED", actorName: "Nguyễn Hữu Tài", reason: null, patientName: p1.name, patientCode: p1.code, startAt: sDone.startAt },
  ];
  const taken = (slotId) => appointments.some((a) => a.slotId === slotId && ["CONFIRMED", "COMPLETED", "NO_SHOW"].includes(a.status));
  const toRequest = (r) => {
    const a = appointments.find((x) => x.id === r.appointmentId);
    const s = slots.find((x) => x.id === r.desiredSlotId);
    return {
      ...r, decisionReason: r.decisionReason || null, decidedAt: r.decidedAt || null, decidedByName: r.decidedByName || null,
      newAppointmentId: r.newAppointmentId || null, patientId: a.patientId, patientCode: a.patientCode, patientName: a.patientName,
      current: { appointmentId: a.id, startAt: a.startAt, endAt: a.endAt, location: a.location, doctorName: a.doctorName },
      desired: { slotId: s.id, startAt: s.startAt, endAt: s.endAt, location: s.location, doctorName: s.doctorName, available: !taken(s.id) && new Date(s.startAt) > new Date() },
    };
  };
  return { doctors, slots, appointments, requests, activity, taken, toRequest, me: p1, nextId: () => String(seq++) };
})();

const mockLog = (action, appt, reason = null) =>
  mock.activity.unshift({ id: mock.nextId(), at: new Date().toISOString(), action, actorName: "Lê Thị Mai", reason, patientName: appt.patientName, patientCode: appt.patientCode, startAt: appt.startAt });

// ------------------------------------------------------------------ API

export const appointmentApi = {
  // ---- nhân viên (UI-10)
  async listDoctors() {
    if (!USE_MOCK) return requestApi("/doctors");
    await delay(150);
    return mock.doctors.map(({ id, fullName }) => ({ id, fullName }));
  },

  async listSlots({ doctorId = "", date = "", available = true } = {}) {
    if (!USE_MOCK) return requestApi(`/slots${qs({ doctorId, date, available: available ? "true" : "false" })}`);
    await delay(150);
    const now = new Date();
    return mock.slots
      .filter((s) => (!doctorId || String(s.doctorId) === String(doctorId))
        && (!date || isoDateVN(s.startAt) === date)
        && (!available || (s.isOpen && new Date(s.startAt) > now && !mock.taken(s.id))))
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
      .map((s) => ({ ...s, taken: mock.taken(s.id) }));
  },

  async listAppointments({ date = "", doctorId = "", status = "", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK) return requestApi(`/appointments${qs({ date, doctorId, status, page, limit })}`);
    await delay();
    const items = mock.appointments
      .filter((a) => (!date || formatDate(a.startAt) === date.split("-").reverse().join("/"))
        && (!doctorId || a.doctorId === doctorId) && (!status || a.status === status))
      .sort((a, b) => b.startAt.localeCompare(a.startAt));
    return { items: items.slice((page - 1) * limit, page * limit), total: items.length };
  },

  async createAppointment(body) {
    if (!USE_MOCK) return post("/appointments", body);
    await delay();
    const errors = {};
    if (!body.patientId) errors.patientId = "Vui lòng chọn bệnh nhân";
    if (!body.slotId && (!body.doctorId || !body.date || !body.startTime || !body.endTime || !body.location)) {
      errors.date = "Vui lòng nhập đủ thông tin bắt buộc";
    }
    if (Object.keys(errors).length) throw mockError(400, "VALIDATION_ERROR", "Vui lòng nhập đủ thông tin bắt buộc", errors);
    let slot;
    if (body.slotId) {
      slot = mock.slots.find((s) => String(s.id) === String(body.slotId));
      if (!slot) throw mockError(400, "VALIDATION_ERROR", "Khung giờ không tồn tại", { slotId: "Khung giờ không tồn tại" });
      if (mock.taken(slot.id)) throw mockError(409, "SLOT_TAKEN", "Khung giờ đã có người đặt");
    } else {
      if (body.startTime >= body.endTime) throw mockError(400, "VALIDATION_ERROR", "Giờ kết thúc phải sau giờ bắt đầu", { endTime: "Giờ kết thúc phải sau giờ bắt đầu" });
      const doctor = mock.doctors.find((d) => d.id === body.doctorId) || mock.doctors[0];
      const startAt = new Date(`${body.date}T${body.startTime}:00+07:00`).toISOString();
      slot = { id: mock.nextId(), doctorId: doctor.id, doctorName: doctor.fullName, startAt, endAt: new Date(`${body.date}T${body.endTime}:00+07:00`).toISOString(), location: body.location, isOpen: true };
      mock.slots.push(slot);
    }
    const patient = { id: body.patientId, code: `BN-${body.patientId}`, name: body.patientLabel || "Bệnh nhân mới" };
    const a = { id: mock.nextId(), patientId: patient.id, patientCode: patient.code, patientName: patient.name, slotId: slot.id, doctorId: slot.doctorId, doctorName: slot.doctorName, departmentName: "Khoa Tim mạch", startAt: slot.startAt, endAt: slot.endAt, location: slot.location, status: "CONFIRMED", statusReason: null, preparationNote: body.preparationNote || null, statusChangedAt: null, statusChangedByName: null, previousAppointmentId: null, replacedById: null };
    mock.appointments.push(a);
    mockLog("APPOINTMENT_CREATE", a);
    return a;
  },

  async createSlot(body) {
    if (!USE_MOCK) return post("/slots", body);
    await delay();
    if (!body.doctorId || !body.date) throw mockError(400, "VALIDATION_ERROR", "Vui lòng nhập đủ thông tin bắt buộc", { doctorId: !body.doctorId ? "Vui lòng chọn bác sĩ" : undefined, date: !body.date ? "Vui lòng chọn ngày khám" : undefined });
    if (body.startTime >= body.endTime) throw mockError(400, "VALIDATION_ERROR", "Giờ kết thúc phải sau giờ bắt đầu", { endTime: "Giờ kết thúc phải sau giờ bắt đầu" });
    const doctor = mock.doctors.find((d) => d.id === body.doctorId) || mock.doctors[0];
    const startAt = new Date(`${body.date}T${body.startTime}:00+07:00`).toISOString();
    const endAt = new Date(`${body.date}T${body.endTime}:00+07:00`).toISOString();
    const slot = { id: mock.nextId(), doctorId: doctor.id, doctorName: doctor.fullName, startAt, endAt, location: body.location, isOpen: true, taken: false };
    mock.slots.push(slot);
    return slot;
  },

  async updateStatus(id, { status, reason }) {
    if (!USE_MOCK) return requestApi(`/appointments/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, reason }) });
    await delay();
    const a = mock.appointments.find((x) => x.id === id);
    if (status === "CANCELLED" && !String(reason || "").trim()) throw mockError(400, "VALIDATION_ERROR", "Vui lòng nhập lý do hủy lịch", { reason: "Vui lòng nhập lý do hủy lịch" });
    if (a.status !== "CONFIRMED") throw mockError(409, "INVALID_STATE", "Chỉ cập nhật được lịch đang ở trạng thái “Đã xác nhận”");
    Object.assign(a, { status, statusReason: reason || null, statusChangedAt: new Date().toISOString(), statusChangedByName: "Lê Thị Mai" });
    mockLog(`APPOINTMENT_${status}`, a, reason || null);
    return a;
  },

  async activity(limit = 20) {
    if (!USE_MOCK) return requestApi(`/appointments/activity?limit=${limit}`);
    await delay(150);
    return mock.activity.slice(0, limit);
  },

  async listRequests() {
    if (!USE_MOCK) return requestApi("/reschedule-requests");
    await delay();
    return mock.requests.filter((r) => r.status === "PENDING").map(mock.toRequest);
  },

  async approve(id) {
    if (!USE_MOCK) return post(`/reschedule-requests/${id}/approve`);
    await delay();
    const r = mock.requests.find((x) => x.id === id);
    if (r.status !== "PENDING") throw mockError(409, "REQUEST_ALREADY_DECIDED", "Đề nghị này đã được xử lý, vui lòng tải lại danh sách");
    if (mock.taken(r.desiredSlotId)) throw mockError(409, "SLOT_TAKEN", "Khung giờ mong muốn không còn trống. Lịch cũ được giữ nguyên, đề nghị vẫn chờ xử lý");
    const old = mock.appointments.find((x) => x.id === r.appointmentId);
    const s = mock.slots.find((x) => x.id === r.desiredSlotId);
    const n = { ...old, id: mock.nextId(), slotId: s.id, startAt: s.startAt, endAt: s.endAt, location: s.location, doctorId: s.doctorId, doctorName: s.doctorName, previousAppointmentId: old.id, replacedById: null };
    Object.assign(old, { status: "REPLACED", statusReason: "Đổi lịch theo đề nghị", replacedById: n.id });
    mock.appointments.push(n);
    Object.assign(r, { status: "APPROVED", decidedAt: new Date().toISOString(), decidedByName: "Lê Thị Mai", newAppointmentId: n.id });
    mockLog("RESCHEDULE_APPROVE", n);
    return mock.toRequest(r);
  },

  async reject(id, reason) {
    if (!USE_MOCK) return post(`/reschedule-requests/${id}/reject`, { reason });
    await delay();
    if (!String(reason || "").trim()) throw mockError(400, "VALIDATION_ERROR", "Vui lòng nhập lý do từ chối", { reason: "Vui lòng nhập lý do từ chối" });
    const r = mock.requests.find((x) => x.id === id);
    if (r.status !== "PENDING") throw mockError(409, "REQUEST_ALREADY_DECIDED", "Đề nghị này đã được xử lý, vui lòng tải lại danh sách");
    Object.assign(r, { status: "REJECTED", decisionReason: reason.trim(), decidedAt: new Date().toISOString(), decidedByName: "Lê Thị Mai" });
    mockLog("RESCHEDULE_REJECT", mock.appointments.find((x) => x.id === r.appointmentId), reason.trim());
    return mock.toRequest(r);
  },

  // ---- bệnh nhân (UI-05)
  async myAppointments() {
    if (!USE_MOCK) return requestApi("/me/appointments");
    await delay();
    return mock.appointments
      .filter((a) => a.patientId === mock.me.id)
      .sort((a, b) => b.startAt.localeCompare(a.startAt))
      .map((a) => {
        const reqs = mock.requests.filter((r) => r.appointmentId === a.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
        const mapped = reqs.map(mock.toRequest);
        return { ...a, latestRequest: mapped[0] || null, rescheduleRequests: mapped };
      });
  },

  async availableSlots(appointmentId) {
    if (!USE_MOCK) return requestApi(`/me/appointments/${appointmentId}/available-slots`);
    await delay(150);
    const a = mock.appointments.find((x) => x.id === appointmentId);
    return mock.slots
      .filter((s) => s.doctorId === a.doctorId && s.id !== a.slotId && !mock.taken(s.id) && new Date(s.startAt) > new Date())
      .sort((x, y) => x.startAt.localeCompare(y.startAt))
      .map((s) => ({ ...s, taken: false }));
  },

  async requestReschedule(appointmentId, { desiredSlotId, reason }) {
    if (!USE_MOCK) return post(`/me/appointments/${appointmentId}/reschedule-requests`, { desiredSlotId, reason });
    await delay();
    const clean = String(reason || "").trim();
    if (!desiredSlotId) throw mockError(400, "VALIDATION_ERROR", "Vui lòng chọn khung giờ mong muốn", { desiredSlotId: "Vui lòng chọn khung giờ mong muốn" });
    if (!clean) throw mockError(400, "VALIDATION_ERROR", "Vui lòng nhập lý do đổi lịch", { reason: "Vui lòng nhập lý do đổi lịch" });
    if (mock.requests.some((r) => r.appointmentId === appointmentId && r.status === "PENDING")) {
      throw mockError(409, "PENDING_REQUEST_EXISTS", "Lịch này đã có một đề nghị đổi lịch đang chờ duyệt");
    }
    const r = { id: mock.nextId(), appointmentId, desiredSlotId, status: "PENDING", reason: clean, createdAt: new Date().toISOString() };
    mock.requests.push(r);
    return mock.toRequest(r);
  },
};
