import { USE_MOCK, delay, createApiError, requestApi, mockAccounts, mockPatients } from "./client";
import { viDateTime } from "./viFormat";

/** Bản ghi /patients của máy chủ → dạng UI-09 dùng. */
function toRow(p) {
  return {
    id: p.patientId,
    code: p.patientCode,
    fullName: p.fullName,
    dateOfBirth: p.dateOfBirth,
    gender: p.gender,
    phone: p.phone || "",
    address: p.address || "",
    notes: p.adminNotes || "",
    assignedDoctorId: p.doctorId || p.currentDoctor?.doctorId || null,
    assignedDoctorName: p.doctorName || p.currentDoctor?.doctorName || "",
    assignedAt: p.assignedAt || p.currentDoctor?.assignedAt || null,
    assignedAtLabel: viDateTime(p.assignedAt || p.currentDoctor?.assignedAt),
    assignedByName: p.assignedByName || p.currentDoctor?.assignedByName || "",
  };
}

export const patientApi = {
  async getDoctors() {
    if (!USE_MOCK) {
      // Nhân viên chỉ thấy bác sĩ trong khoa của mình (máy chủ tự lọc).
      return requestApi("/doctors");
    }

    await delay(200);
    return mockAccounts
      .filter((u) => u.role === "DOCTOR" && u.isActive !== false)
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        username: u.username,
      }));
  },

  async list({ q = "", doctorId = "", page = 1, limit = 20 } = {}) {
    if (!USE_MOCK) {
      const params = new URLSearchParams();
      if (q) params.set("keyword", q);
      if (doctorId) params.set("doctorId", doctorId);
      params.set("page", String(page));
      params.set("limit", String(limit));
      const data = await requestApi(`/patients?${params.toString()}`, { method: "GET" });
      return { items: (data?.items || []).map(toRow), total: data?.total ?? 0 };
    }

    await delay(300);
    const query = String(q || "").trim().toLowerCase();
    const filtered = mockPatients.filter((p) => {
      const matchDoc = !doctorId || p.assignedDoctorId === doctorId;
      const matchQuery =
        !query ||
        String(p.code || "").toLowerCase().includes(query) ||
        String(p.fullName || "").toLowerCase().includes(query);
      return matchDoc && matchQuery;
    });

    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map((p) => ({
      id: p.id,
      code: p.code,
      fullName: p.fullName,
      dateOfBirth: p.dateOfBirth,
      gender: p.gender,
      phone: p.phone,
      address: p.address,
      notes: p.notes || "",
      assignedDoctorId: p.assignedDoctorId ?? null,
    }));

    return { items, total: filtered.length };
  },

  /** patientCode để trống thì máy chủ tự cấp; assignedDoctorId có thì phân công luôn trong cùng giao dịch. */
  async create({ patientCode = null, fullName, dateOfBirth, gender, phone, address, assignedDoctorId = null }) {
    if (!USE_MOCK) {
      const created = await requestApi("/patients", {
        method: "POST",
        body: JSON.stringify({
          patientCode,
          fullName,
          dateOfBirth,
          gender,
          phone,
          address,
          doctorId: assignedDoctorId ? Number(assignedDoctorId) : null,
        }),
      });
      return toRow(created);
    }

    await delay(350);
    const code = patientCode ? String(patientCode).trim().toUpperCase() : "";
    if (code && mockPatients.some((p) => String(p.code).toUpperCase() === code)) {
      throw createApiError(400, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", { patientCode: "Mã bệnh nhân đã tồn tại" });
    }
    const nextNum = String(mockPatients.length + 1).padStart(3, "0");
    const created = {
      id: `pat-${Date.now()}`,
      code: code || `BN${nextNum}`,
      fullName: fullName.trim(),
      dateOfBirth,
      gender,
      phone: phone.trim(),
      address: address.trim(),
      notes: "",
      assignedDoctorId: assignedDoctorId || null,
    };
    mockPatients.unshift(created);

    return {
      id: created.id,
      code: created.code,
      fullName: created.fullName,
    };
  },

  async update(id, { fullName, phone, address, notes = "", dateOfBirth, gender }) {
    if (!USE_MOCK) {
      const updated = await requestApi(`/patients/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ fullName, dateOfBirth, phone, address, adminNotes: notes }),
      });
      return toRow(updated);
    }

    await delay(350);
    const target = mockPatients.find((p) => p.id === id);
    if (!target) {
      throw createApiError(404, "PATIENT_NOT_FOUND", "Không tìm thấy bệnh nhân");
    }

    target.fullName = fullName.trim();
    target.phone = phone.trim();
    target.address = address.trim();
    target.notes = notes;
    if (dateOfBirth) target.dateOfBirth = dateOfBirth;
    if (gender) target.gender = gender;

    return {
      id: target.id,
      fullName: target.fullName,
      updatedAt: new Date().toISOString(),
    };
  },

  async assignDoctor(id, { doctorId }) {
    if (!USE_MOCK) {
      const updated = await requestApi(`/patients/${encodeURIComponent(id)}/assign-doctor`, {
        method: "POST",
        body: JSON.stringify({ doctorId: Number(doctorId), reason: "Nhân viên phân công tại màn hình Bệnh nhân" }),
      });
      return toRow(updated);
    }

    await delay(300);
    const target = mockPatients.find((p) => p.id === id);
    if (!target) {
      throw createApiError(404, "PATIENT_NOT_FOUND", "Không tìm thấy bệnh nhân");
    }

    target.assignedDoctorId = doctorId || null;
    return {
      patientId: target.id,
      doctorId: target.assignedDoctorId,
      assignedAt: new Date().toISOString(),
    };
  },
};
