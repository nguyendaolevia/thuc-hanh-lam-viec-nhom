import { USE_MOCK, createApiError, delay, requestApi } from "./client";

/**
 * Yêu cầu hỗ trợ: UI-06 (bệnh nhân) và UI-11 (nhân viên, bác sĩ). Hợp đồng: docs/api.md mục "Yêu cầu hỗ trợ".
 * Mỗi yêu cầu: { id, code, patientId, patientCode, patientName, type, content, status, appointmentId,
 *   appointment: { startAt, location, doctorName } | null, assigneeId, assigneeName, assigneeRole,
 *   hasReply, createdAt, resolvedAt, messages?: [...], assignments?: [...] }
 */

export const SUPPORT_TYPE = {
  ADMIN: "Hành chính",
  CARE: "Chăm sóc",
  REMOTE: "Hỗ trợ ở xa",
};

export const SUPPORT_STATUS = {
  PENDING: { label: "Chờ tiếp nhận", tone: "warn" },
  IN_PROGRESS: { label: "Đang xử lý", tone: "info" },
  RESOLVED: { label: "Đã xử lý", tone: "success" },
};

export const ROLE_LABEL = {
  PATIENT: "Bệnh nhân",
  STAFF: "Nhân viên y tế",
  DOCTOR: "Bác sĩ phụ trách",
  ADMIN: "Quản trị viên",
};

const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "" && v !== "ALL") p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
};

const post = (path, body) => requestApi(path, { method: "POST", body: JSON.stringify(body || {}) });

// ------------------------------------------------------------------ dữ liệu giả (chỉ khi chạy mock)

const now = () => new Date().toISOString();
const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();

const mockUsers = {
  me: { id: "pt-1", name: "Nguyễn Văn Thành", role: "PATIENT" },
  staff: { id: "4", name: "Lê Thị Mai", role: "STAFF" },
  doctor: { id: "2", name: "BS. Trần Minh Đức", role: "DOCTOR" },
};

let mockSeq = 105;
let msgSeq = 50;
let mockRequests = [
  {
    id: "104", code: "HT000104", patientId: "1", patientCode: "BN-2048", patientName: "Nguyễn Văn Thành",
    type: "CARE", content: "Tôi có cần nhịn ăn trước khi lấy máu xét nghiệm vào buổi tái khám không?",
    status: "IN_PROGRESS", appointmentId: "2048",
    appointment: { startAt: "2026-10-29T01:30:00Z", location: "Phòng 204", doctorName: "BS. Trần Minh Đức" },
    assigneeId: "2", assigneeName: "BS. Trần Minh Đức", assigneeRole: "DOCTOR", hasReply: true,
    createdAt: ago(30), resolvedAt: null,
    messages: [
      { id: "m1", kind: "REPLY", body: "Đã tiếp nhận. Nội dung chuyên môn nên tôi chuyển cho BS. Trần Minh Đức trả lời.", authorName: "Lê Thị Mai", authorRole: "STAFF", createdAt: ago(29) },
      { id: "m2", kind: "REPLY", body: "Anh nhịn ăn từ 22:00 tối hôm trước, vẫn uống nước lọc được.", authorName: "BS. Trần Minh Đức", authorRole: "DOCTOR", createdAt: ago(24) },
    ],
    assignments: [
      { id: "a1", action: "CLAIM", fromName: null, toName: "Lê Thị Mai", toRole: "STAFF", reason: null, actedByName: "Lê Thị Mai", actedAt: ago(29) },
      { id: "a2", action: "TRANSFER", fromName: "Lê Thị Mai", toName: "BS. Trần Minh Đức", toRole: "DOCTOR", reason: "Nội dung chuyên môn", actedByName: "Lê Thị Mai", actedAt: ago(29) },
    ],
  },
  {
    id: "103", code: "HT000103", patientId: "1", patientCode: "BN-2048", patientName: "Nguyễn Văn Thành",
    type: "REMOTE", content: "Tôi ở Thanh Hóa, mong được xếp xét nghiệm và khám cùng buổi.",
    status: "PENDING", appointmentId: null, appointment: null,
    assigneeId: null, assigneeName: null, assigneeRole: null, hasReply: false,
    createdAt: ago(80), resolvedAt: null, messages: [], assignments: [],
  },
  {
    id: "98", code: "HT000098", patientId: "1", patientCode: "BN-2048", patientName: "Nguyễn Văn Thành",
    type: "ADMIN", content: "Xin cấp lại bản sao đơn thuốc lần khám trước.",
    status: "RESOLVED", appointmentId: null, appointment: null,
    assigneeId: "4", assigneeName: "Lê Thị Mai", assigneeRole: "STAFF", hasReply: true,
    createdAt: ago(240), resolvedAt: ago(230),
    messages: [{ id: "m3", kind: "REPLY", body: "Anh nhận bản sao tại quầy số 2.", authorName: "Lê Thị Mai", authorRole: "STAFF", createdAt: ago(231) }],
    assignments: [{ id: "a3", action: "CLAIM", fromName: null, toName: "Lê Thị Mai", toRole: "STAFF", reason: null, actedByName: "Lê Thị Mai", actedAt: ago(232) }],
  },
];

const clone = (r) => structuredClone(r);
const findMock = (id) => {
  const r = mockRequests.find((x) => x.id === String(id));
  if (!r) throw createApiError(404, "SUPPORT_NOT_FOUND", "Không tìm thấy yêu cầu hỗ trợ");
  return r;
};
const requireText = (content, field = "content", msg = "Vui lòng nhập nội dung") => {
  if (!String(content || "").trim()) throw createApiError(400, "VALIDATION_ERROR", msg, { [field]: msg });
};
const requireOpen = (r) => {
  if (r.status === "RESOLVED") throw createApiError(409, "INVALID_STATE", "Yêu cầu đã xử lý, chỉ xem lịch sử");
};
const addMessage = (r, kind, body, author) => {
  r.messages.push({ id: `m${msgSeq++}`, kind, body: body.trim(), authorName: author.name, authorRole: author.role, createdAt: now() });
};
const claimMock = (r, user) => {
  if (!r.assigneeId) {
    Object.assign(r, { assigneeId: user.id, assigneeName: user.name, assigneeRole: user.role, status: "IN_PROGRESS" });
    r.assignments.push({ id: `a${msgSeq++}`, action: "CLAIM", fromName: null, toName: user.name, toRole: user.role, reason: null, actedByName: user.name, actedAt: now() });
  }
};

// ------------------------------------------------------------------ API

export const supportApi = {
  /** Danh sách theo quyền. Bệnh nhân: của mình (kèm messages). Nhân viên: theo khoa. Bác sĩ: chuyển cho mình. */
  async listSupportRequests({ type, status, assigneeId, page = 1, limit = 10 } = {}) {
    if (!USE_MOCK) return requestApi(`/support-requests${qs({ type, status, assigneeId, page, limit })}`);
    await delay();
    let items = mockRequests.slice();
    if (type && type !== "ALL") items = items.filter((r) => r.type === type);
    if (status === "OPEN") items = items.filter((r) => r.status !== "RESOLVED");
    else if (status && status !== "ALL") items = items.filter((r) => r.status === status);
    if (assigneeId && assigneeId !== "ALL") items = items.filter((r) => r.assigneeId === String(assigneeId));
    const total = items.length;
    const start = (page - 1) * limit;
    return {
      items: items.slice(start, start + limit).map(clone),
      total,
      page,
      limit,
      counts: {
        pending: mockRequests.filter((r) => r.status === "PENDING").length,
        inProgress: mockRequests.filter((r) => r.status === "IN_PROGRESS").length,
      },
    };
  },

  /** Chi tiết kèm messages và assignments (lịch sử nhận, chuyển). */
  async getSupportRequest(id) {
    if (!USE_MOCK) return requestApi(`/support-requests/${encodeURIComponent(id)}`);
    await delay(150);
    return clone(findMock(id));
  },

  /** Người có thể chọn ở ô "Chuyển cho" và bộ lọc "Người nhận" → [{ id, fullName, role, departmentName }] */
  async listAssignees() {
    if (!USE_MOCK) return requestApi("/support-requests/assignees");
    await delay(100);
    return [
      { id: mockUsers.staff.id, fullName: mockUsers.staff.name, role: "STAFF", departmentName: "Khoa Tim mạch" },
      { id: mockUsers.doctor.id, fullName: mockUsers.doctor.name, role: "DOCTOR", departmentName: "Khoa Tim mạch" },
    ];
  },

  /** { type: ADMIN|CARE|REMOTE, content, appointmentId? } → yêu cầu vừa tạo (Chờ tiếp nhận) */
  async createSupportRequest({ type, content, appointmentId }) {
    if (!USE_MOCK) {
      return post("/support-requests", { type, content, appointmentId: appointmentId || null });
    }
    await delay();
    const fieldErrors = {};
    if (!SUPPORT_TYPE[type]) fieldErrors.type = "Vui lòng chọn loại yêu cầu";
    if (!String(content || "").trim()) fieldErrors.content = "Vui lòng nhập nội dung yêu cầu";
    if (Object.keys(fieldErrors).length) throw createApiError(400, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", fieldErrors);
    const created = {
      id: String(mockSeq), code: `HT${String(mockSeq++).padStart(6, "0")}`, patientId: "1",
      patientCode: "BN-2048", patientName: mockUsers.me.name, type, content: content.trim(), status: "PENDING",
      appointmentId: appointmentId || null, appointment: null, assigneeId: null, assigneeName: null,
      assigneeRole: null, hasReply: false, createdAt: now(), resolvedAt: null, messages: [], assignments: [],
    };
    mockRequests = [created, ...mockRequests];
    return clone(created);
  },

  /** Bệnh nhân gửi bổ sung khi yêu cầu chưa xử lý xong. */
  async addSupplement(id, { content }) {
    if (!USE_MOCK) return post(`/support-requests/${encodeURIComponent(id)}/supplements`, { content });
    await delay();
    requireText(content, "content", "Vui lòng nhập nội dung bổ sung");
    const r = findMock(id);
    requireOpen(r);
    addMessage(r, "PATIENT_ADDITION", content, mockUsers.me);
    return clone(r);
  },

  /** Nhân viên nhận xử lý. */
  async claim(id) {
    if (!USE_MOCK) return post(`/support-requests/${encodeURIComponent(id)}/claim`);
    await delay();
    const r = findMock(id);
    requireOpen(r);
    claimMock(r, mockUsers.staff);
    return clone(r);
  },

  /** Chuyển người phụ trách: { toUserId, reason } (lý do bắt buộc). */
  async transfer(id, { toUserId, reason }) {
    if (!USE_MOCK) return post(`/support-requests/${encodeURIComponent(id)}/transfer`, { toUserId, reason });
    await delay();
    const fieldErrors = {};
    if (!toUserId) fieldErrors.toUserId = "Vui lòng chọn người nhận";
    if (!String(reason || "").trim()) fieldErrors.reason = "Vui lòng nhập lý do chuyển";
    if (Object.keys(fieldErrors).length) throw createApiError(400, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", fieldErrors);
    const r = findMock(id);
    requireOpen(r);
    const to = [mockUsers.staff, mockUsers.doctor].find((u) => u.id === String(toUserId)) || mockUsers.doctor;
    r.assignments.push({ id: `a${msgSeq++}`, action: "TRANSFER", fromName: r.assigneeName, toName: to.name, toRole: to.role, reason: reason.trim(), actedByName: mockUsers.staff.name, actedAt: now() });
    Object.assign(r, { assigneeId: to.id, assigneeName: to.name, assigneeRole: to.role, status: "IN_PROGRESS" });
    return clone(r);
  },

  /** Gửi phản hồi cho bệnh nhân (tự nhận nếu chưa ai nhận). */
  async reply(id, { content }) {
    if (!USE_MOCK) return post(`/support-requests/${encodeURIComponent(id)}/replies`, { content });
    await delay();
    requireText(content, "content", "Vui lòng nhập nội dung phản hồi");
    const r = findMock(id);
    requireOpen(r);
    claimMock(r, mockUsers.staff);
    addMessage(r, "REPLY", content, mockUsers.staff);
    r.hasReply = true;
    return clone(r);
  },

  /** Yêu cầu bệnh nhân bổ sung thông tin. */
  async requestInfo(id, { content }) {
    if (!USE_MOCK) return post(`/support-requests/${encodeURIComponent(id)}/info-requests`, { content });
    await delay();
    requireText(content, "content", "Vui lòng nhập nội dung cần bổ sung");
    const r = findMock(id);
    requireOpen(r);
    claimMock(r, mockUsers.staff);
    addMessage(r, "INFO_REQUEST", content, mockUsers.staff);
    return clone(r);
  },

  /** Hoàn tất: cần có người phụ trách và ít nhất một phản hồi. */
  async complete(id) {
    if (!USE_MOCK) return post(`/support-requests/${encodeURIComponent(id)}/complete`);
    await delay();
    const r = findMock(id);
    requireOpen(r);
    if (!r.assigneeId) throw createApiError(409, "NO_ASSIGNEE", "Yêu cầu chưa có người phụ trách");
    if (!r.hasReply) throw createApiError(409, "NO_REPLY", "Cần gửi phản hồi trước khi hoàn tất");
    Object.assign(r, { status: "RESOLVED", resolvedAt: now() });
    return clone(r);
  },
};
