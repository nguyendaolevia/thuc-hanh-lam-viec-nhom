import { USE_MOCK, delay, requestApi } from "./client";
import { firstClock, todayIso, viRelativeDay, viTime, viWeekdayDate, instantToIsoDate } from "./viFormat";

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

const DAY_MS = 24 * 60 * 60 * 1000;

/** Kế hoạch đã ban hành, đang hiệu lực và hôm nay nằm trong thời gian kế hoạch. */
export function isPlanRunningToday(plan, today = todayIso()) {
  return (
    plan?.status === "ACTIVE" &&
    String(plan.startDate || "") <= today &&
    (!plan.endDate || String(plan.endDate) >= today)
  );
}

/** Thứ tự sắp xếp việc chăm sóc trong ngày: giờ cụ thể HH:mm trước, sau đó theo buổi. */
function scheduleSortKey(schedule) {
  const clock = firstClock(schedule);
  if (clock) return `0_${clock}`;
  const s = String(schedule || "").toLowerCase();
  if (s.includes("sáng")) return "1_07:00";
  if (s.includes("trưa")) return "1_12:00";
  if (s.includes("chiều")) return "1_15:00";
  if (s.includes("tối")) return "1_20:00";
  return "2_23:59";
}

async function loadRealOverview() {
  // TC-2.1-13: mở Tổng quan thì tạo ngay lời nhắc lịch trong 24 giờ (máy chủ bỏ qua bản trùng).
  await requestApi("/me/reminders/sync", { method: "POST", body: JSON.stringify({}) }).catch(() => null);
  const today = todayIso();
  const [meRes, dashRes, plansRes, supportRes, unreadRes] = await Promise.allSettled([
    requestApi("/me/patient"),
    requestApi("/dashboard/patient"),
    requestApi("/care-plans?limit=50"),
    requestApi("/support-requests?limit=100"),
    requestApi("/me/notifications?status=UNREAD&page=1&limit=3"),
  ]);

  if (meRes.status === "rejected" && dashRes.status === "rejected") {
    throw meRes.reason || dashRes.reason;
  }

  const me = meRes.status === "fulfilled" ? meRes.value : null;
  const dashboard = dashRes.status === "fulfilled" ? dashRes.value : null;
  const plans = plansRes.status === "fulfilled" ? plansRes.value : null;
  const support = supportRes.status === "fulfilled" ? supportRes.value : null;
  const unread = unreadRes.status === "fulfilled" ? unreadRes.value : null;
  const partialErrors = [meRes, dashRes, plansRes, supportRes, unreadRes].filter((r) => r.status === "rejected");

  const next = (dashboard?.upcomingAppointments || [])[0] || null;
  const upcomingAppointment = next && {
    id: next.appointmentId,
    under24h: new Date(next.startAt).getTime() - Date.now() < DAY_MS,
    timeLabel: `${viTime(next.startAt)} · ${viWeekdayDate(instantToIsoDate(next.startAt))}`,
    location: [next.location, next.departmentName || me?.departmentName].filter(Boolean).join(" · "),
    doctorName: next.doctorName || "",
    prepNote: next.preparationNote ? `Trước khi đến: ${next.preparationNote}` : "",
  };

  let carePlanToday = null;
  const running = (plans?.items || []).find((p) => isPlanRunningToday(p, today));
  if (running) {
    try {
      const [plan, progress] = await Promise.all([
        requestApi(`/care-plans/${encodeURIComponent(running.planId)}`),
        requestApi(`/care-plans/${encodeURIComponent(running.planId)}/progress?fromDate=${today}&toDate=${today}`),
      ]);
      const doneIds = new Set(
        (progress?.executions || []).filter((e) => e.status === "DONE").map((e) => String(e.itemId))
      );
      const items = (plan?.items || [])
        .map((it, idx) => ({
          id: it.itemId,
          time: firstClock(it.schedule) || it.schedule || "Trong ngày",
          _sort: scheduleSortKey(it.schedule),
          _idx: idx,
          title: it.title,
          note: ["Bác sĩ chỉ định", it.description].filter(Boolean).join(" · "),
          selfRecorded: doneIds.has(String(it.itemId)),
          done: doneIds.has(String(it.itemId)),
        }))
        .sort((a, b) => a._sort.localeCompare(b._sort) || a._idx - b._idx)
        .map(({ _sort, _idx, ...rest }) => rest);
      carePlanToday = {
        planId: plan.planId,
        title: plan.title,
        version: plan.versionNo,
        doctorName: plan.publishedByName || plan.createdByName || "",
        completedCount: items.filter((it) => it.done).length,
        totalCount: items.length,
        items,
      };
    } catch {
      carePlanToday = null;
    }
  }

  const requests = support?.items || [];
  let latest = null;
  for (const r of requests) {
    for (const m of r.messages || []) {
      if (m.kind !== "PATIENT_ADDITION" && (!latest || m.createdAt > latest.message.createdAt)) {
        latest = { request: r, message: m };
      }
    }
  }

  return {
    patient: { code: me?.patientCode || "", fullName: me?.fullName || "" },
    dateLabel: viWeekdayDate(today),
    updatedAtLabel: viTime(new Date().toISOString()),
    partialWarning: partialErrors.length > 0 ? "Một số mục chưa tải đủ dữ liệu, bạn có thể nhấn Làm mới." : "",
    upcomingAppointment,
    carePlanToday,
    supportSummary: {
      waitingCount: support?.counts?.pending ?? requests.filter((r) => r.status === "PENDING").length,
      inProgressCount: support?.counts?.inProgress ?? requests.filter((r) => r.status === "IN_PROGRESS").length,
      latestReply: latest && {
        code: `#${latest.request.code}`,
        title: latest.message.kind === "INFO_REQUEST" ? "Cần bổ sung thông tin" : "Có phản hồi mới",
        excerpt: latest.message.body,
      },
    },
    notifications: {
      unreadCount: unread?.unreadCount ?? 0,
      items: (unread?.items || []).map((n) => ({
        id: n.id,
        title: n.title,
        timeLabel: viRelativeDay(n.createdAt),
        unread: !n.read,
      })),
    },
  };
}

export const patientDashboardApi = {
  async getOverview() {
    if (!USE_MOCK) {
      return loadRealOverview();
    }
    await delay(250);
    return { ...structuredClone(mockPatientOverview), updatedAtLabel: viTime(new Date().toISOString()) };
  },
};
