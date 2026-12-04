import { USE_MOCK, delay, createApiError, requestApi } from "./client";
import { todayIso, viDate, viDateTime, viTime, instantToIsoDate } from "./viFormat";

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

// ---------------------------------------------------------------- API thật
// Mỗi phiên bản kế hoạch là một bản ghi riêng (planId riêng); bản cũ có trạng thái SUPERSEDED.

const PLAN_STATUS_LABEL = {
  ACTIVE: "Đã ban hành · Đang hiệu lực",
  SUPERSEDED: "Đã thay thế",
};

function clampDate(dateIso, plan) {
  const today = todayIso();
  let d = dateIso || today;
  if (plan.endDate && d > plan.endDate) d = plan.endDate;
  if (d < plan.startDate) d = plan.startDate;
  return d;
}

function buildHistory(plan, executions) {
  const byDate = new Map();
  for (const e of executions || []) {
    const entry = byDate.get(e.execDate) || { done: 0 };
    if (e.status === "DONE") entry.done += 1;
    byDate.set(e.execDate, entry);
  }
  const old = plan.status !== "ACTIVE";
  return [...byDate.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateIso, entry]) => ({
      id: `hist-${plan.planId}-${dateIso}`,
      planId: plan.planId,
      dateIso,
      dateLabel: viDate(dateIso),
      completedCount: entry.done,
      totalCount: (plan.items || []).length,
      versionSubLabel: `Phiên bản ${plan.versionNo}`,
      isOldVersion: old,
    }));
}

function dayState(executions, dateIso) {
  const rows = (executions || []).filter((e) => e.execDate === dateIso);
  if (rows.length === 0) {
    return { completedIds: [], difficultyNote: "", updatedAtLabel: `Chưa lưu · ${viDate(dateIso)}` };
  }
  const latest = rows.reduce((a, b) => (a.executedAt > b.executedAt ? a : b));
  return {
    completedIds: rows.filter((e) => e.status === "DONE").map((e) => String(e.itemId)),
    difficultyNote: rows.find((e) => e.note)?.note || "",
    updatedAtLabel: `${viTime(latest.executedAt)} · ${viDate(instantToIsoDate(latest.executedAt))}`,
  };
}

const realExecutionsCache = new Map();
const realPlanMetaCache = new Map();

async function loadRealCarePlans(planId, dateIso) {
  const list = await requestApi("/care-plans?limit=50");
  const summaries = (list?.items || []).filter((p) => p.status !== "DRAFT");
  realExecutionsCache.clear();
  realPlanMetaCache.clear();
  if (summaries.length === 0) {
    return { plans: [], selectedPlanId: "", selectedDate: "", completedIds: [], difficultyNote: "", updatedAtLabel: "" };
  }
  const details = await Promise.all(
    summaries.map(async (summary) => {
      const plan = await requestApi(`/care-plans/${encodeURIComponent(summary.planId)}`);
      const progress = await requestApi(`/care-plans/${encodeURIComponent(summary.planId)}/progress`);
      return { plan, executions: progress?.executions || [] };
    })
  );
  // Kế hoạch đang hiệu lực đứng trước, rồi mới tới bản đã thay thế (mới trước cũ).
  details.sort((a, b) =>
    a.plan.status === b.plan.status
      ? String(b.plan.publishedAt || "").localeCompare(String(a.plan.publishedAt || ""))
      : a.plan.status === "ACTIVE" ? -1 : 1
  );
  const plans = details.map(({ plan, executions }) => {
    realExecutionsCache.set(String(plan.planId), executions);
    realPlanMetaCache.set(String(plan.planId), plan);
    const defaultDate = clampDate(todayIso(), plan);
    const rootKey = String(plan.rootPlanId || plan.planId);
    return {
      id: plan.planId,
      rootKey,
      name: plan.title,
      versionLabel: `Phiên bản ${plan.versionNo}`,
      status: plan.status === "ACTIVE" ? "ACTIVE" : "REPLACED",
      statusLabel: PLAN_STATUS_LABEL[plan.status] || plan.status,
      doctorName: plan.publishedByName || plan.createdByName || "",
      dateRangeLabel: `${viDate(plan.startDate)} – ${plan.endDate ? viDate(plan.endDate) : "chưa định"}`,
      publishedLabel: `${viDate(instantToIsoDate(plan.publishedAt))} · Phiên bản ${plan.versionNo}`,
      linkedVisitLabel: plan.visitDate ? viDate(plan.visitDate) : plan.visitId ? "Đã gắn lần khám" : "—",
      defaultDate,
      startDate: plan.startDate,
      endDate: plan.endDate,
      items: (plan.items || []).map((it) => ({
        id: String(it.itemId),
        title: it.title,
        timeLabel: it.schedule || "",
        instruction: it.description || "",
      })),
      ownHistory: buildHistory(plan, executions),
      executions,
    };
  });
  // Gộp lịch sử các phiên bản cùng chuỗi kế hoạch (TC-2.3-05) để bệnh nhân thấy các bản cũ ngay cột phải.
  const historyByRoot = new Map();
  for (const p of plans) {
    const list = historyByRoot.get(p.rootKey) || [];
    list.push(...p.ownHistory);
    historyByRoot.set(p.rootKey, list);
  }
  for (const list of historyByRoot.values()) {
    list.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  }
  const plansWithHistory = plans.map(({ ownHistory, executions, ...rest }) => ({
    ...rest,
    history: rest.status === "ACTIVE" ? historyByRoot.get(rest.rootKey) || ownHistory : ownHistory,
    executions,
  }));
  const selected = plansWithHistory.find((p) => p.id === String(planId)) || plansWithHistory[0];
  const selectedDate = clampDate(dateIso || selected.defaultDate, selected);
  const state = dayState(selected.executions, selectedDate);
  return {
    plans: plansWithHistory.map(({ executions: _executions, ...rest }) => rest),
    selectedPlanId: selected.id,
    selectedDate,
    ...state,
  };
}

async function saveRealDay({ planId, dateIso, completedIds, difficultyNote }) {
  if (!dateIso) {
    throw createApiError(400, "INVALID_DATE", "Vui lòng chọn ngày ghi nhận.");
  }
  const result = await requestApi(
    `/care-plans/${encodeURIComponent(planId)}/days/${encodeURIComponent(dateIso)}`,
    {
      method: "PUT",
      body: JSON.stringify({
        completedItemIds: (completedIds || []).map((id) => Number(id)),
        note: String(difficultyNote || "").trim(),
      }),
    }
  );
  const [plan, progress] = await Promise.all([
    requestApi(`/care-plans/${encodeURIComponent(planId)}`),
    requestApi(`/care-plans/${encodeURIComponent(planId)}/progress`),
  ]);
  realExecutionsCache.set(String(planId), progress?.executions || []);
  if (plan) realPlanMetaCache.set(String(planId), plan);
  const state = dayState(result?.executions, dateIso);
  const total = (plan?.items || []).length;
  return {
    message: `Đã lưu ghi nhận ngày ${viDate(dateIso)} (${state.completedIds.length}/${total} hạng mục).`,
    completedIds: state.completedIds,
    difficultyNote: state.difficultyNote,
    updatedAtLabel: state.updatedAtLabel || viDateTime(new Date().toISOString()),
    history: buildHistory(plan, progress?.executions),
  };
}

export const patientCarePlanApi = {
  async getCarePlanData(planId, dateIso) {
    if (!USE_MOCK) {
      return loadRealCarePlans(planId, dateIso);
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

  getCachedDayState(planId, dateIso) {
    if (!USE_MOCK) {
      const key = String(planId || "");
      if (!realExecutionsCache.has(key)) return null;
      return dayState(realExecutionsCache.get(key), dateIso);
    }
    const activePlan = carePlanStore.plans.find((p) => p.id === planId);
    if (!activePlan) return null;
    const dayLog = activePlan.logsByDate?.[dateIso];
    return {
      completedIds: [...(dayLog?.completedIds || [])],
      difficultyNote: dayLog?.difficultyNote || "",
      updatedAtLabel: dayLog?.updatedAtLabel || `Chưa lưu · ${formatIsoToViDate(dateIso)}`,
    };
  },

  async refreshPlanProgress(planId, dateIso) {
    if (!USE_MOCK) {
      const key = String(planId || "");
      if (!key) return null;
      const progress = await requestApi(`/care-plans/${encodeURIComponent(key)}/progress`);
      const executions = progress?.executions || [];
      realExecutionsCache.set(key, executions);
      const planMeta = realPlanMetaCache.get(key);
      return {
        ...dayState(executions, dateIso),
        history: planMeta ? buildHistory(planMeta, executions) : null,
      };
    }
    return this.getCachedDayState(planId, dateIso);
  },

  shiftDate: shiftIsoDate,
  formatDayLabel: formatDayChip,

  async saveDailyCareLog({ planId, dateIso, completedIds, difficultyNote }) {
    if (!USE_MOCK) {
      return saveRealDay({ planId, dateIso, completedIds, difficultyNote });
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
