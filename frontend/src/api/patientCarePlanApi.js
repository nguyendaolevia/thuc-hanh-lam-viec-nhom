import { USE_MOCK, delay, createApiError, requestApi } from "./client";

const initialCarePlanStore = {
  plans: [
    {
      id: "plan-bp-v2",
      name: "Theo dõi huyết áp",
      versionLabel: "Phiên bản 2",
      status: "ACTIVE",
      statusLabel: "Đã ban hành · Đang hiệu lực",
      doctorName: "BS. Trần Minh Đức",
      dateRangeLabel: "20/10/2026 – 20/11/2026",
      publishedLabel: "20/10/2026 · Phiên bản 2",
      linkedVisitLabel: "20/10/2026",
      defaultDate: "2026-10-28",
      items: [
        {
          id: "item-1",
          title: "Đo huyết áp buổi sáng",
          timeLabel: "Buổi sáng",
          instruction: "Đo trước khi ăn, ghi lại chỉ số vào sổ.",
        },
        {
          id: "item-2",
          title: "Uống thuốc huyết áp sau ăn sáng",
          timeLabel: "Buổi sáng",
          instruction: "Theo đơn bác sĩ đã kê.",
        },
        {
          id: "item-3",
          title: "Đi bộ nhẹ 20 phút",
          timeLabel: "Buổi chiều",
          instruction: "Dừng lại nếu thấy chóng mặt hoặc mệt.",
        },
        {
          id: "item-4",
          title: "Ăn nhạt, giảm muối",
          timeLabel: "Cả ngày",
          instruction: "Hạn chế đồ chiên rán, đồ muối chua.",
        },
      ],
      logsByDate: {
        "2026-10-28": {
          completedIds: ["item-1", "item-2"],
          difficultyNote: "Chiều nay trời mưa nên chưa đi bộ được, tôi sẽ đi bù vào sáng mai.",
          updatedAtLabel: "07:45 · 28/10/2026",
        },
        "2026-10-27": {
          completedIds: ["item-1", "item-2", "item-3", "item-4"],
          difficultyNote: "",
          updatedAtLabel: "20:10 · 27/10/2026",
        },
        "2026-10-26": {
          completedIds: ["item-1", "item-2", "item-4"],
          difficultyNote: "Đi bộ được 10 phút thì hơi mỏi chân.",
          updatedAtLabel: "19:30 · 26/10/2026",
        },
      },
      history: [
        {
          id: "hist-2026-10-27",
          dateIso: "2026-10-27",
          dateLabel: "27/10/2026",
          completedCount: 4,
          totalCount: 4,
          versionSubLabel: "Phiên bản 2",
          isOldVersion: false,
        },
        {
          id: "hist-2026-10-26",
          dateIso: "2026-10-26",
          dateLabel: "26/10/2026",
          completedCount: 3,
          totalCount: 4,
          versionSubLabel: "Phiên bản 2",
          isOldVersion: false,
        },
        {
          id: "hist-2026-10-19",
          dateIso: "2026-10-19",
          dateLabel: "19/10/2026",
          completedCount: 3,
          totalCount: 3,
          versionSubLabel: "Phiên bản 1",
          isOldVersion: true,
        },
      ],
    },
    {
      id: "plan-bp-v1",
      name: "Theo dõi huyết áp",
      versionLabel: "Phiên bản 1",
      status: "REPLACED",
      statusLabel: "Đã thay thế",
      doctorName: "BS. Trần Minh Đức",
      dateRangeLabel: "14/10/2026 – 19/10/2026",
      publishedLabel: "14/10/2026 · Phiên bản 1",
      linkedVisitLabel: "14/10/2026",
      defaultDate: "2026-10-19",
      items: [
        {
          id: "v1-item-1",
          title: "Đo huyết áp buổi sáng",
          timeLabel: "Buổi sáng",
          instruction: "Đo trước khi ăn, ghi lại chỉ số vào sổ.",
        },
        {
          id: "v1-item-2",
          title: "Uống thuốc huyết áp sau ăn sáng",
          timeLabel: "Buổi sáng",
          instruction: "Theo đơn bác sĩ đã kê.",
        },
        {
          id: "v1-item-3",
          title: "Ăn nhạt, giảm muối",
          timeLabel: "Cả ngày",
          instruction: "Hạn chế đồ chiên rán, đồ muối chua.",
        },
      ],
      logsByDate: {
        "2026-10-19": {
          completedIds: ["v1-item-1", "v1-item-2", "v1-item-3"],
          difficultyNote: "",
          updatedAtLabel: "18:00 · 19/10/2026",
        },
      },
      history: [
        {
          id: "v1-hist-2026-10-19",
          dateIso: "2026-10-19",
          dateLabel: "19/10/2026",
          completedCount: 3,
          totalCount: 3,
          versionSubLabel: "Phiên bản 1",
          isOldVersion: true,
        },
      ],
    },
  ],
};

let carePlanStore = structuredClone(initialCarePlanStore);

function formatIsoToViDate(isoDate) {
  const parts = String(isoDate || "").split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate || "28/10/2026";
}

function formatDayChip(isoDate) {
  const parts = String(isoDate || "").split("-");
  if (parts.length !== 3) return "Thứ Tư, 28/10/2026";
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const weekdays = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const wd = weekdays[dt.getDay()] || "Thứ Tư";
  return `${wd}, ${parts[2]}/${parts[1]}/${parts[0]}`;
}

function shiftIsoDate(isoDate, deltaDays) {
  const parts = String(isoDate || "2026-10-28").split("-");
  if (parts.length !== 3) return "2026-10-28";
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const patientCarePlanApi = {
  async getCarePlanData(planId, dateIso) {
    if (!USE_MOCK) {
      const qs = new URLSearchParams();
      if (planId) qs.set("planId", planId);
      if (dateIso) qs.set("date", dateIso);
      const query = qs.toString() ? `?${qs.toString()}` : "";
      return requestApi(`/patient/care-plans${query}`, { method: "GET" });
    }
    await delay(220);

    let activePlan = carePlanStore.plans.find((p) => p.id === planId) || carePlanStore.plans[0];
    let chosenDate = dateIso || activePlan?.defaultDate || "2026-10-28";

    if (!planId && dateIso === "2026-10-19") {
      const v1Plan = carePlanStore.plans.find((p) => p.versionLabel === "Phiên bản 1");
      if (v1Plan) {
        activePlan = v1Plan;
      }
    }

    if (!activePlan) {
      return {
        plans: [],
        selectedPlanId: "",
        selectedDate: "",
        completedIds: [],
        difficultyNote: "",
        updatedAtLabel: "",
      };
    }

    const dayLog = activePlan.logsByDate?.[chosenDate] || {
      completedIds: [],
      difficultyNote: "",
      updatedAtLabel: `Chưa lưu · ${formatIsoToViDate(chosenDate)}`,
    };

    return {
      plans: carePlanStore.plans.map((p) => ({
        id: p.id,
        name: p.name,
        versionLabel: p.versionLabel,
        status: p.status,
        statusLabel: p.statusLabel,
        doctorName: p.doctorName,
        dateRangeLabel: p.dateRangeLabel,
        publishedLabel: p.publishedLabel,
        linkedVisitLabel: p.linkedVisitLabel,
        defaultDate: p.defaultDate,
        items: structuredClone(p.items),
        history: structuredClone(p.history),
      })),
      selectedPlanId: activePlan.id,
      selectedDate: chosenDate,
      completedIds: [...(dayLog.completedIds || [])],
      difficultyNote: dayLog.difficultyNote || "",
      updatedAtLabel: dayLog.updatedAtLabel || `Chưa lưu · ${formatIsoToViDate(chosenDate)}`,
    };
  },

  shiftDate: shiftIsoDate,
  formatDayLabel: formatDayChip,

  async saveDailyCareLog({ planId, dateIso, completedIds, difficultyNote }) {
    if (!USE_MOCK) {
      return requestApi("/patient/care-plans/logs", {
        method: "POST",
        body: JSON.stringify({ planId, date: dateIso, completedIds, difficultyNote }),
      });
    }
    await delay(280);

    const plan = carePlanStore.plans.find((p) => p.id === planId);
    if (!plan) {
      throw createApiError(404, "PLAN_NOT_FOUND", "Không tìm thấy kế hoạch chăm sóc.");
    }
    if (!dateIso) {
      throw createApiError(400, "INVALID_DATE", "Vui lòng chọn ngày ghi nhận.");
    }

    const validIds = plan.items
      .map((it) => it.id)
      .filter((id) => Array.isArray(completedIds) && completedIds.includes(id));
    const cleanNote = String(difficultyNote || "").trim();
    const dateLabel = formatIsoToViDate(dateIso);
    const updatedAtLabel = `Vừa lưu · ${dateLabel}`;

    plan.logsByDate[dateIso] = {
      completedIds: validIds,
      difficultyNote: cleanNote,
      updatedAtLabel,
    };

    const totalCount = plan.items.length;
    const completedCount = validIds.length;
    const isOldVersion = plan.status === "REPLACED";

    const existingIdx = plan.history.findIndex((h) => h.dateIso === dateIso);
    const nextEntry = {
      id: `hist-${plan.id}-${dateIso}`,
      dateIso,
      dateLabel,
      completedCount,
      totalCount,
      versionSubLabel: plan.versionLabel,
      isOldVersion,
    };

    if (existingIdx >= 0) {
      plan.history[existingIdx] = nextEntry;
    } else {
      plan.history.unshift(nextEntry);
    }
    plan.history.sort((a, b) => String(b.dateIso).localeCompare(String(a.dateIso)));

    return {
      message: `Đã lưu ghi nhận ngày ${dateLabel} (${completedCount}/${totalCount} hạng mục).`,
      completedIds: [...validIds],
      difficultyNote: cleanNote,
      updatedAtLabel,
      history: structuredClone(plan.history),
    };
  },
};
