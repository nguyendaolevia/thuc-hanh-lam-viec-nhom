import { USE_MOCK, createApiError, delay, requestApi } from "./client";

/**
 * UI-06 Gửi và theo dõi yêu cầu hỗ trợ (phía bệnh nhân).
 * Backend chưa có: chế độ dữ liệu giả chạy được ngay. Đường dẫn API thật:
 * - POST /support-requests theo docs/api.md mục "Yêu cầu hỗ trợ" của Thư;
 * - GET /support-requests và POST /support-requests/:id/supplements đặt tạm theo cùng kiểu,
 *   Thư chốt lại khi làm backend rồi sửa ở đây và trong docs/api.md.
 * Mỗi yêu cầu: { id, appointmentId, category, subject, content, status, createdAt, supplements: [{ id, content, createdAt }] }
 */

const RESOLVED = new Set(["RESOLVED", "COMPLETED"]);

let mockRequests = [
  {
    id: "104",
    appointmentId: "2048",
    category: "MEDICAL",
    subject: "Hướng dẫn nhịn ăn trước khi lấy máu",
    content: "Tôi cần nhịn ăn bao lâu trước buổi tái khám sáng mai?",
    status: "IN_PROGRESS",
    createdAt: "2026-10-27T08:10:00Z",
    supplements: [],
  },
  {
    id: "101",
    appointmentId: "2031",
    category: "ADMINISTRATIVE",
    subject: "Xin bản sao đơn thuốc",
    content: "Tôi làm mất đơn thuốc lần khám trước, xin cấp lại bản sao.",
    status: "RESOLVED",
    createdAt: "2026-10-12T02:30:00Z",
    supplements: [
      { id: "s1", content: "Tôi gửi thêm số hồ sơ BN-2048.", createdAt: "2026-10-12T03:00:00Z" },
    ],
  },
];

let mockSeq = 105;
const copy = (r) => ({ ...r, supplements: r.supplements.map((s) => ({ ...s })) });

export const supportApi = {
  /** Yêu cầu của bệnh nhân đang đăng nhập, mới nhất trước → { items } */
  async listSupportRequests() {
    if (!USE_MOCK) {
      return requestApi("/support-requests");
    }
    await delay();
    return { items: mockRequests.map(copy) };
  },

  /** { appointmentId, category, subject, content } → yêu cầu vừa tạo */
  async createSupportRequest({ appointmentId, category, subject, content }) {
    if (!USE_MOCK) {
      return requestApi("/support-requests", {
        method: "POST",
        body: JSON.stringify({ appointmentId, category, subject, content }),
      });
    }
    await delay();
    if (!String(content || "").trim()) {
      throw createApiError(400, "VALIDATION_ERROR", "Vui lòng nhập nội dung yêu cầu", {
        content: "Vui lòng nhập nội dung yêu cầu",
      });
    }
    const created = {
      id: String(mockSeq++),
      appointmentId: appointmentId || null,
      category,
      subject,
      content,
      status: "PENDING",
      createdAt: new Date().toISOString(),
      supplements: [],
    };
    mockRequests = [created, ...mockRequests];
    return copy(created);
  },

  /** Gửi bổ sung cho yêu cầu chưa xử lý xong. { content } → yêu cầu sau khi cập nhật */
  async addSupplement(requestId, { content }) {
    if (!USE_MOCK) {
      return requestApi(`/support-requests/${encodeURIComponent(requestId)}/supplements`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
    }
    await delay();
    const found = mockRequests.find((r) => r.id === String(requestId));
    if (!found) {
      throw createApiError(404, "SUPPORT_REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu hỗ trợ");
    }
    if (RESOLVED.has(found.status)) {
      throw createApiError(409, "INVALID_STATE", "Yêu cầu đã xử lý, không thể gửi bổ sung");
    }
    const updated = {
      ...found,
      supplements: [
        ...found.supplements,
        { id: `s${Date.now()}`, content, createdAt: new Date().toISOString() },
      ],
    };
    mockRequests = mockRequests.map((r) => (r.id === updated.id ? updated : r));
    return copy(updated);
  },
};
