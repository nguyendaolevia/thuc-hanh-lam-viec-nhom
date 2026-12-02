import { USE_MOCK, delay, createApiError, requestApi } from "./client";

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

export const doctorCareApi = {
  async getWorkspace(patientCode = "BN-2048") {
    if (!USE_MOCK) {
      return requestApi(`/doctor/patients/${encodeURIComponent(patientCode)}/workspace`, {
        method: "GET",
      });
    }
    await delay(250);
    return structuredClone(store);
  },

  async saveSummary({ encounterId, visitDate, summary, guidance, approve = false }) {
    if (!USE_MOCK) {
      return requestApi(`/doctor/encounters/${encodeURIComponent(encounterId)}/summary`, {
        method: approve ? "POST" : "PUT",
        body: JSON.stringify({ visitDate, summary, guidance, approve }),
      });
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

  async saveCarePlan({ name, startDate, endDate, items, publish = false }) {
    if (!USE_MOCK) {
      return requestApi("/doctor/care-plans", {
        method: publish ? "POST" : "PUT",
        body: JSON.stringify({ name, startDate, endDate, items, publish }),
      });
    }
    await delay(350);

    const hasEmpty = items.some((it) => !String(it.content || "").trim());
    if (hasEmpty) {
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
