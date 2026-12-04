import { USE_MOCK, delay, createApiError, requestApi } from "./client";
import { birthYear, instantToIsoDate, todayIso, viDate } from "./viFormat";

const initialDoctorWorkspace = {
  patient: {
    code: "BN-2048",
    fullName: "Nguyễn Văn Thành",
    birthYear: 1968,
    department: "Khoa Tim mạch",
    phone: "0912 345 678",
    doctorName: "BS. Trần Minh Đức",
  },
  encounters: [
    {
      id: "enc-2026-10-28",
      label: "28/10/2026 · Bản nháp",
      visitDate: "2026-10-28",
      status: "DRAFT",
      summary: "Huyết áp 128/82 mmHg, ổn định so với lần trước. Không đau ngực, không khó thở.",
      guidance: "Tiếp tục thuốc theo đơn, đo huyết áp mỗi sáng. Đề xuất tái khám sau 2 tuần.",
    },
    {
      id: "enc-2026-10-14",
      label: "14/10/2026 · Đã duyệt",
      visitDate: "2026-10-14",
      status: "APPROVED",
      summary: "Huyết áp 130/85 mmHg, đáp ứng tốt với phác đồ hiện tại.",
      guidance: "Đo huyết áp buổi sáng trước khi ăn, ăn giảm muối, đi bộ nhẹ 20 phút mỗi ngày.",
    },
  ],
  planDraft: {
    nextVersion: 3,
    name: "Theo dõi huyết áp",
    startDate: "2026-10-28",
    endDate: "2026-11-28",
    linkedVisitLabel: "28/10/2026",
    items: [
      { id: "item-1", content: "Đo huyết áp buổi sáng, ghi lại chỉ số", timeOfDay: "Buổi sáng" },
      { id: "item-2", content: "Uống thuốc huyết áp sau ăn sáng", timeOfDay: "Buổi sáng" },
      { id: "item-3", content: "Đi bộ nhẹ 20 phút", timeOfDay: "Buổi chiều" },
      { id: "item-4", content: "", timeOfDay: "Cả ngày" },
    ],
  },
  planVersions: [
    {
      id: "ver-2",
      title: "Phiên bản 2",
      meta: "Ban hành 20/10/2026 · BS. Trần Minh Đức",
      status: "ACTIVE",
      statusLabel: "Đang hiệu lực",
    },
    {
      id: "ver-1",
      title: "Phiên bản 1",
      meta: "Ban hành 14/10/2026 · Lý do sửa: thêm đi bộ",
      status: "REPLACED",
      statusLabel: "Đã thay thế",
    },
  ],
  patientLogs: [
    {
      id: "log-1",
      title: "27/10/2026 · 3/3 hạng mục",
      note: "",
    },
    {
      id: "log-2",
      title: "26/10/2026 · 2/3 hạng mục",
      note: "“Chiều mưa nên chưa đi bộ được.”",
    },
  ],
};

let store = structuredClone(initialDoctorWorkspace);

// ---------------------------------------------------------------- API thật
// Ngữ cảnh bệnh nhân đang mở, để lưu kế hoạch đúng bệnh nhân và đúng chuỗi phiên bản.
const realContext = { patientId: null, draftPlanId: null, activePlanId: null };

const TIME_OF_DAY = ["Buổi sáng", "Buổi chiều", "Cả ngày"];

function encounterLabel(visitDate, status) {
  return `${viDate(visitDate)} · ${status === "APPROVED" ? "Đã duyệt" : "Bản nháp"}`;
}

async function loadEncounters(patientId) {
  const list = await requestApi(`/visits?patientId=${encodeURIComponent(patientId)}&limit=50`);
  const details = await Promise.all(
    (list?.items || []).map((v) => requestApi(`/visits/${encodeURIComponent(v.visitId)}`))
  );
  return details.map((visit) => {
    const latest = (visit.versions || [])[0] || {};
    const status = latest.isDraft === false ? "APPROVED" : "DRAFT";
    return {
      id: visit.visitId,
      label: encounterLabel(visit.visitDate, status),
      visitDate: visit.visitDate,
      status,
      summary: latest.summary || "",
      guidance: latest.instructions || "",
      versionNo: latest.versionNo || 1,
    };
  });
}

async function loadPlans(patientId) {
  const list = await requestApi(`/care-plans?patientId=${encodeURIComponent(patientId)}&limit=50`);
  const summaries = list?.items || [];
  const plans = await Promise.all(summaries.map((p) => requestApi(`/care-plans/${encodeURIComponent(p.planId)}`)));
  const published = plans
    .filter((p) => p.status !== "DRAFT")
    .sort((a, b) => String(b.publishedAt || "").localeCompare(String(a.publishedAt || "")));
  const draft = plans.find((p) => p.status === "DRAFT") || null;
  const active = published.find((p) => p.status === "ACTIVE") || null;
  return { draft, active, published };
}

function toPlanVersions(published) {
  return published.map((p) => ({
    id: p.planId,
    title: `Phiên bản ${p.versionNo}`,
    meta: [
      `Ban hành ${viDate(instantToIsoDate(p.publishedAt))}`,
      p.changeReason ? `Lý do sửa: ${p.changeReason}` : p.publishedByName,
    ]
      .filter(Boolean)
      .join(" · "),
    status: p.status === "ACTIVE" ? "ACTIVE" : "REPLACED",
    statusLabel: p.status === "ACTIVE" ? "Đang hiệu lực" : "Đã thay thế",
  }));
}

async function loadPatientLogs(published) {
  const all = await Promise.all(
    published.map(async (plan) => {
      const progress = await requestApi(`/care-plans/${encodeURIComponent(plan.planId)}/progress`);
      const byDate = new Map();
      for (const e of progress?.executions || []) {
        const entry = byDate.get(e.execDate) || { done: 0, note: "" };
        if (e.status === "DONE") entry.done += 1;
        if (e.note && !entry.note) entry.note = e.note;
        byDate.set(e.execDate, entry);
      }
      return [...byDate.entries()].map(([date, entry]) => ({
        id: `log-${plan.planId}-${date}`,
        date,
        title: `${viDate(date)} · ${entry.done}/${(plan.items || []).length} hạng mục · Phiên bản ${plan.versionNo}`,
        note: entry.note ? `“${entry.note}”` : "",
      }));
    })
  );
  return all
    .flat()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14);
}

function toDraftForm(source, nextVersion, linkedVisitLabel) {
  const items = (source?.items || []).map((it) => ({
    id: String(it.itemId),
    content: it.title || "",
    timeOfDay: TIME_OF_DAY.includes(it.schedule) ? it.schedule : "Cả ngày",
  }));
  return {
    nextVersion,
    name: source?.title || "",
    startDate: source?.startDate || todayIso(),
    endDate: source?.endDate || "",
    linkedVisitLabel,
    items: items.length > 0 ? items : [{ id: `item-${Date.now()}`, content: "", timeOfDay: "Buổi sáng" }],
  };
}

async function resolvePatientId(ref) {
  if (/^\d+$/.test(String(ref || ""))) return String(ref);
  const query = ref ? `?keyword=${encodeURIComponent(ref)}&limit=1` : "?limit=1";
  const list = await requestApi(`/patients${query}`);
  const first = (list?.items || [])[0];
  if (!first) {
    throw createApiError(404, "PATIENT_NOT_FOUND", "Bạn chưa được phân công bệnh nhân nào.");
  }
  return String(first.patientId);
}

async function loadRealWorkspace(patientRef) {
  const patientId = await resolvePatientId(patientRef);
  const [patient, encounters, plans] = await Promise.all([
    requestApi(`/patients/${encodeURIComponent(patientId)}`),
    loadEncounters(patientId),
    loadPlans(patientId),
  ]);
  realContext.patientId = patientId;
  realContext.draftPlanId = plans.draft?.planId || null;
  realContext.activePlanId = plans.active?.planId || null;
  const nextVersion = plans.draft?.versionNo || (plans.active ? plans.active.versionNo + 1 : 1);
  const linked = encounters[0] ? viDate(encounters[0].visitDate) : "Chưa có lần khám";
  return {
    patient: {
      id: patientId,
      code: patient.patientCode,
      fullName: patient.fullName,
      birthYear: birthYear(patient.dateOfBirth),
      department: patient.departmentName || "Chưa phân khoa",
      phone: patient.phone || "",
      doctorName: patient.currentDoctor?.doctorName || "",
    },
    encounters,
    planDraft: toDraftForm(plans.draft || plans.active, nextVersion, linked),
    planVersions: toPlanVersions(plans.published),
    patientLogs: await loadPatientLogs(plans.published),
  };
}

async function saveRealSummary({ encounterId, summary, guidance, approve }) {
  if (!encounterId) {
    throw createApiError(400, "NO_ENCOUNTER", "Bệnh nhân chưa có lần khám để viết tóm tắt.");
  }
  const id = encodeURIComponent(encounterId);
  let visit = await requestApi(`/visits/${id}`);
  let latest = (visit.versions || [])[0];
  if (latest && latest.isDraft === false) {
    // Sửa bản đã duyệt: tạo phiên bản mới, bản cũ giữ trong lịch sử (TC-3.2-07).
    visit = await requestApi(`/visits/${id}/new-version`, {
      method: "POST",
      body: JSON.stringify({ changeReason: "Bác sĩ cập nhật tóm tắt sau khám" }),
    });
    latest = (visit.versions || [])[0];
  }
  const versionNo = latest?.versionNo || 1;
  await requestApi(`/visits/${id}/versions`, {
    method: "PATCH",
    body: JSON.stringify({
      versionNo,
      diagnosis: latest?.diagnosis || null,
      allergies: latest?.allergies || [],
      summary: String(summary || "").trim(),
      instructions: String(guidance || "").trim(),
    }),
  });
  if (approve) {
    await requestApi(`/visits/${id}/versions/approve`, { method: "PATCH", body: JSON.stringify({ versionNo }) });
    await requestApi(`/visits/${id}/publish`, { method: "PATCH", body: JSON.stringify({ versionNo }) });
  }
  const encounters = realContext.patientId ? await loadEncounters(realContext.patientId) : [];
  return {
    status: approve ? "APPROVED" : "DRAFT",
    message: approve
      ? `Đã duyệt tóm tắt Phiên bản ${versionNo} và công bố cho bệnh nhân.`
      : "Đã lưu bản nháp tóm tắt lần khám. Bệnh nhân chưa thấy bản nháp.",
    encounters,
  };
}

async function saveRealCarePlan({ name, startDate, endDate, items, publish, visitId }) {
  if (!realContext.patientId) {
    throw createApiError(400, "NO_PATIENT", "Chưa mở hồ sơ bệnh nhân.");
  }
  const cleanItems = (items || [])
    .filter((it) => publish || String(it.content || "").trim())
    .map((it, idx) => ({
      title: String(it.content || "").trim(),
      description: null,
      schedule: it.timeOfDay || "Cả ngày",
      sortOrder: idx + 1,
    }));
  if (publish && cleanItems.some((it) => !it.title)) {
    throw createApiError(400, "EMPTY_CARE_ITEM", "Không được để trống hạng mục.");
  }
  const body = {
    // Bản nháp được để trống tên (TC-3.3-04); máy chủ chặn khi ban hành.
    title: String(name || "").trim(),
    startDate,
    endDate: endDate || null,
    items: cleanItems,
  };
  let draftId = realContext.draftPlanId;
  if (draftId) {
    await requestApi(`/care-plans/${encodeURIComponent(draftId)}`, { method: "PATCH", body: JSON.stringify(body) });
  } else if (realContext.activePlanId) {
    // Sửa kế hoạch đã ban hành: tạo phiên bản mới từ bản đang hiệu lực (TC-3.3-10).
    const created = await requestApi(`/care-plans/${encodeURIComponent(realContext.activePlanId)}/new-version`, {
      method: "POST",
      body: JSON.stringify({ changeReason: "Bác sĩ cập nhật kế hoạch chăm sóc" }),
    });
    draftId = created.planId;
    realContext.draftPlanId = draftId;
    await requestApi(`/care-plans/${encodeURIComponent(draftId)}`, { method: "PATCH", body: JSON.stringify(body) });
  } else {
    const created = await requestApi("/care-plans", {
      method: "POST",
      body: JSON.stringify({ ...body, patientId: Number(realContext.patientId), visitId: visitId ? Number(visitId) : null }),
    }).catch((err) => {
      if (err?.fieldErrors?.visitId) {
        throw createApiError(400, "NO_ENCOUNTER", "Cần có lần khám trước khi lập kế hoạch. Nhấn “+ Lần khám mới”.");
      }
      throw err;
    });
    draftId = created.planId;
    realContext.draftPlanId = draftId;
  }
  let publishedNo = null;
  if (publish) {
    const published = await requestApi(`/care-plans/${encodeURIComponent(draftId)}/publish`, { method: "POST" });
    publishedNo = published.versionNo;
  }
  const plans = await loadPlans(realContext.patientId);
  realContext.draftPlanId = plans.draft?.planId || null;
  realContext.activePlanId = plans.active?.planId || null;
  const nextVersion = plans.draft?.versionNo || (plans.active ? plans.active.versionNo + 1 : 1);
  return {
    published: publish,
    message: publish
      ? `Đã ban hành Phiên bản ${publishedNo}; các phiên bản trước vẫn được lưu trong lịch sử.`
      : "Đã lưu bản nháp kế hoạch chăm sóc. Bệnh nhân chưa thấy bản nháp.",
    planDraft: toDraftForm(plans.draft || plans.active, nextVersion, ""),
    planVersions: toPlanVersions(plans.published),
    patientLogs: await loadPatientLogs(plans.published),
  };
}

export const doctorCareApi = {
  /** patientRef: mã số bệnh nhân (patientId); để trống thì mở bệnh nhân đầu tiên được giao. */
  async getWorkspace(patientRef = "") {
    if (!USE_MOCK) {
      return loadRealWorkspace(patientRef);
    }
    await delay(250);
    return structuredClone(store);
  },

  /** Tạo lần khám hôm nay cho bệnh nhân đang mở; bác sĩ là người đăng nhập. → { encounterId, encounters } */
  async createEncounter() {
    if (!USE_MOCK) {
      if (!realContext.patientId) {
        throw createApiError(400, "NO_PATIENT", "Chưa mở hồ sơ bệnh nhân.");
      }
      const visit = await requestApi("/visits", {
        method: "POST",
        body: JSON.stringify({ patientId: Number(realContext.patientId), visitDate: todayIso() }),
      });
      return { encounterId: visit.visitId, encounters: await loadEncounters(realContext.patientId) };
    }
    await delay(250);
    const date = todayIso();
    const id = `enc-${date}-${store.encounters.length + 1}`;
    store.encounters.unshift({ id, label: encounterLabel(date, "DRAFT"), visitDate: date, status: "DRAFT", summary: "", guidance: "" });
    return { encounterId: id, encounters: structuredClone(store.encounters) };
  },

  async saveSummary({ encounterId, visitDate, summary, guidance, approve = false }) {
    if (!USE_MOCK) {
      return saveRealSummary({ encounterId, summary, guidance, approve });
    }
    await delay(300);
    const idx = store.encounters.findIndex((e) => e.id === encounterId);
    const nextStatus = approve ? "APPROVED" : "DRAFT";
    const formattedDate = String(visitDate || "2026-10-28").split("-").reverse().join("/");
    const nextLabel = `${formattedDate} · ${approve ? "Đã duyệt" : "Bản nháp"}`;

    if (idx >= 0) {
      store.encounters[idx] = {
        ...store.encounters[idx],
        visitDate,
        summary: summary.trim(),
        guidance: guidance.trim(),
        status: nextStatus,
        label: nextLabel,
      };
    }

    return {
      status: nextStatus,
      message: approve
        ? "Đã duyệt bản tóm tắt sau khám và cập nhật cho hồ sơ bệnh nhân."
        : "Đã lưu bản nháp tóm tắt lần khám.",
      encounters: structuredClone(store.encounters),
    };
  },

  async saveCarePlan({ name, startDate, endDate, items, publish = false, visitId = null }) {
    if (!USE_MOCK) {
      return saveRealCarePlan({ name, startDate, endDate, items, publish, visitId });
    }
    await delay(350);

    const hasEmpty = items.some((it) => !String(it.content || "").trim());
    if (publish && !String(name || "").trim()) {
      throw createApiError(400, "VALIDATION_ERROR", "Vui lòng nhập tên kế hoạch.", { title: "Vui lòng nhập tên kế hoạch." });
    }
    if (publish && items.length === 0) {
      throw createApiError(400, "VALIDATION_ERROR", "Kế hoạch cần ít nhất 1 hạng mục chăm sóc.", { items: "Kế hoạch cần ít nhất 1 hạng mục chăm sóc." });
    }
    if (publish && hasEmpty) {
      throw createApiError(400, "EMPTY_CARE_ITEM", "Không được để trống hạng mục.");
    }

    if (endDate && startDate && endDate < startDate) {
      throw createApiError(400, "INVALID_DATE_RANGE", "Ngày kết thúc không được trước ngày bắt đầu.");
    }

    store.planDraft = {
      ...store.planDraft,
      name: name.trim(),
      startDate,
      endDate,
      items: items.map((it) => ({ ...it, content: it.content.trim() })),
    };

    if (publish) {
      const verNum = store.planDraft.nextVersion;
      const todayLabel = "28/10/2026";
      store.planVersions = store.planVersions.map((v) =>
        v.status === "ACTIVE" ? { ...v, status: "REPLACED", statusLabel: "Đã thay thế" } : v
      );
      store.planVersions.unshift({
        id: `ver-${verNum}`,
        title: `Phiên bản ${verNum}`,
        meta: `Ban hành ${todayLabel} · ${store.patient.doctorName}`,
        status: "ACTIVE",
        statusLabel: "Đang hiệu lực",
      });
      store.planDraft.nextVersion = verNum + 1;
      store.planDraft.items = [
        ...store.planDraft.items,
        { id: `item-${Date.now()}`, content: "", timeOfDay: "Cả ngày" },
      ];
    }

    return {
      published: publish,
      message: publish
        ? `Đã ban hành Phiên bản ${store.planVersions[0]?.title?.replace("Phiên bản ", "") || ""}; các phiên bản trước vẫn được lưu trong lịch sử.`
        : "Đã lưu bản nháp kế hoạch chăm sóc.",
      planDraft: structuredClone(store.planDraft),
      planVersions: structuredClone(store.planVersions),
    };
  },
};
