import { USE_MOCK, delay, requestApi } from "./client";

const mockPatientOverview = {
  patient: {
    code: "BN-2048",
    fullName: "Nguyễn Văn Thành",
  },
  dateLabel: "Thứ Tư, 28/10/2026",
  upcomingAppointment: {
    id: "apt-2048-1",
    under24h: true,
    timeLabel: "8:30 · Thứ Năm, 29/10/2026",
    location: "Phòng 204, tầng 2, khu A · Khoa Tim mạch",
    doctorName: "BS. Trần Minh Đức",
    prepNote: "Trước khi đến: nhịn ăn sáng để lấy máu xét nghiệm, mang theo sổ khám và đơn thuốc cũ.",
  },
  carePlanToday: {
    title: "Theo dõi huyết áp",
    version: 2,
    doctorName: "BS. Trần Minh Đức",
    completedCount: 2,
    totalCount: 3,
    items: [
      {
        id: "care-1",
        time: "07:00",
        title: "Đo huyết áp buổi sáng",
        note: "Bác sĩ chỉ định · Ghi chỉ số vào sổ theo dõi",
        selfRecorded: true,
        done: true,
      },
      {
        id: "care-2",
        time: "08:00",
        title: "Uống thuốc huyết áp sau ăn sáng",
        note: "Bác sĩ chỉ định · Theo đơn bác sĩ đã kê",
        selfRecorded: true,
        done: true,
      },
      {
        id: "care-3",
        time: "17:30",
        title: "Đi bộ nhẹ 20 phút",
        note: "Bác sĩ chỉ định · Dừng lại nếu thấy chóng mặt",
        selfRecorded: false,
        done: false,
      },
    ],
  },
  supportSummary: {
    waitingCount: 1,
    inProgressCount: 1,
    latestReply: {
      code: "#YC-104",
      title: "Có phản hồi mới",
      excerpt: "Nhân viên đã trả lời về hướng dẫn nhịn ăn trước khi lấy máu.",
    },
  },
  notifications: {
    unreadCount: 3,
    items: [
      { id: "noti-1", title: "Nhắc lịch tái khám ngày 29/10", timeLabel: "10:30", unread: true },
      { id: "noti-2", title: "Đề nghị đổi lịch đã được chấp thuận", timeLabel: "Hôm qua", unread: true },
      { id: "noti-3", title: "Có phản hồi cho yêu cầu #YC-104", timeLabel: "Hôm qua", unread: true },
    ],
  },
};

export const patientDashboardApi = {
  async getOverview() {
    if (!USE_MOCK) {
      return requestApi("/patient/overview", { method: "GET" });
    }
    await delay(250);
    return structuredClone(mockPatientOverview);
  },
};
