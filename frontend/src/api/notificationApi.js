import { USE_MOCK, createApiError, delay, requestApi } from "./client";

/**
 * UI-07 Thông báo. Hợp đồng: docs/api.md mục "Thông báo".
 * Mỗi thông báo: { id, type, title, sourceType, sourceId, appointmentId, expired, currentAppointmentId,
 *                  read, readAt, createdAt }
 * - "Xem chi tiết": sourceType SUPPORT_REQUEST → mở yêu cầu sourceId; còn lại có appointmentId → mở lịch đó ở UI-05.
 * - expired = true → nhãn "Hết hiệu lực"; currentAppointmentId khác null → liên kết "Xem lịch hiện hành".
 */

// Dữ liệu giả theo TC-1.3-07 (5 thông báo: 2 chưa đọc, 3 đã đọc) và TC-1.3-10 (lịch 30/10 đã thay bằng 06/11).
let mockNotifications = [
  {
    id: "105",
    type: "RESCHEDULE_RESULT",
    title: "Đề nghị đổi lịch được chấp thuận. Lịch mới: 14:00 06/11/2026 tại Phòng 204, tầng 2, khu A",
    sourceType: "RESCHEDULE_REQUEST",
    sourceId: "12",
    appointmentId: "2049",
    expired: false,
    currentAppointmentId: null,
    read: false,
    readAt: null,
    createdAt: "2026-10-28T02:15:00Z",
  },
  {
    id: "104",
    type: "SUPPORT_REPLY",
    title: "Yêu cầu HT000104 đã có phản hồi",
    sourceType: "SUPPORT_REQUEST",
    sourceId: "104",
    appointmentId: null,
    expired: false,
    currentAppointmentId: null,
    read: false,
    readAt: null,
    createdAt: "2026-10-27T09:40:00Z",
  },
  {
    id: "103",
    type: "APPOINTMENT_REMINDER",
    title: "Nhắc lịch tái khám lúc 08:00 30/10/2026 tại Phòng 204, tầng 2, khu A",
    sourceType: "APPOINTMENT",
    sourceId: "2048",
    appointmentId: "2048",
    expired: true,
    currentAppointmentId: "2049",
    read: true,
    readAt: "2026-10-27T01:05:00Z",
    createdAt: "2026-10-27T01:00:00Z",
  },
  {
    id: "102",
    type: "CARE_PLAN_PUBLISHED",
    title: "Bác sĩ đã ban hành kế hoạch chăm sóc mới",
    sourceType: "CARE_PLAN",
    sourceId: "7",
    appointmentId: null,
    expired: false,
    currentAppointmentId: null,
    read: true,
    readAt: "2026-10-21T03:00:00Z",
    createdAt: "2026-10-20T08:30:00Z",
  },
  {
    id: "101",
    type: "APPOINTMENT_CREATED",
    title: "Bạn có lịch tái khám lúc 08:00 30/10/2026 tại Phòng 204, tầng 2, khu A",
    sourceType: "APPOINTMENT",
    sourceId: "2048",
    appointmentId: "2048",
    expired: true,
    currentAppointmentId: "2049",
    read: true,
    readAt: "2026-10-16T02:00:00Z",
    createdAt: "2026-10-15T07:00:00Z",
  },
];

const countUnread = () => mockNotifications.filter((n) => !n.read).length;

export const notificationApi = {
  /** status: "ALL" | "UNREAD" → { items, total, unreadCount } */
  async listNotifications({ status = "ALL", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK) {
      const params = new URLSearchParams({ status, page: String(page), limit: String(limit) });
      return requestApi(`/me/notifications?${params.toString()}`);
    }
    await delay();
    const filtered = status === "UNREAD" ? mockNotifications.filter((n) => !n.read) : mockNotifications;
    const start = (Math.max(page, 1) - 1) * limit;
    return {
      items: filtered.slice(start, start + limit).map((n) => ({ ...n })),
      total: filtered.length,
      unreadCount: countUnread(),
    };
  },

  /** Số trên biểu tượng chuông → { unreadCount } */
  async getUnreadCount() {
    if (!USE_MOCK) {
      return requestApi("/me/notifications/unread-count");
    }
    await delay(150);
    return { unreadCount: countUnread() };
  },

  /** Đã đọc rồi thì giữ nguyên thời điểm đọc lần đầu. Trả về thông báo sau khi cập nhật. */
  async markNotificationRead(id) {
    if (!USE_MOCK) {
      return requestApi(`/me/notifications/${encodeURIComponent(id)}/read`, {
        method: "POST",
        body: JSON.stringify({}),
      });
    }
    await delay(200);
    const found = mockNotifications.find((n) => n.id === String(id));
    if (!found) {
      throw createApiError(404, "NOTIFICATION_NOT_FOUND", "Không tìm thấy thông báo");
    }
    if (!found.read) {
      mockNotifications = mockNotifications.map((n) =>
        n.id === found.id ? { ...n, read: true, readAt: new Date().toISOString() } : n
      );
    }
    return { ...mockNotifications.find((n) => n.id === found.id) };
  },

  /**
   * Nút "Làm mới" / mở màn hình (TC-1.3-02, TC-1.3-11): bệnh nhân thì tạo ngay lời nhắc lịch trong 24 giờ
   * (máy chủ bỏ qua bản trùng), rồi tải lại danh sách.
   */
  async refreshNotifications({ isPatient, status = "ALL", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK && isPatient) {
      await requestApi("/me/reminders/sync", { method: "POST", body: JSON.stringify({}) });
    }
    return notificationApi.listNotifications({ status, page, limit });
  },
};
