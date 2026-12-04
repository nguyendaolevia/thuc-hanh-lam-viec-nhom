import { USE_MOCK, createApiError, delay, requestApi } from "./client";

/**
 * UI-13 Thống kê vận hành. GET /stats/operations?fromDate&toDate&status
 * → { fromDate, toDate, status, scope: { type, name },
 *     appointments: { total, completed, confirmed, noShow, cancelled, replaced },
 *     support: { created, resolved },
 *     rows: [{ date, appointments, completed, confirmed, noShow, cancelled, replaced, supportCreated, supportResolved }],
 *     totals: { ...cùng khóa với rows } }
 * Chỉ số đếm, không có dữ liệu bệnh nhân.
 */

const KEYS = ["appointments", "completed", "confirmed", "noShow", "cancelled", "replaced", "supportCreated", "supportResolved"];

function mockOperations({ fromDate, toDate, status }) {
  const rows = [];
  const start = new Date(`${fromDate}T00:00:00Z`);
  const end = new Date(`${toDate}T00:00:00Z`);
  for (let d = new Date(end); d >= start; d.setUTCDate(d.getUTCDate() - 1)) {
    const seed = d.getUTCDate();
    if (d.getUTCFullYear() < 2026) continue;
    const r = {
      date: d.toISOString().slice(0, 10),
      completed: seed % 5 + 4,
      confirmed: seed % 3,
      noShow: seed % 4 === 0 ? 1 : 0,
      cancelled: seed % 3 === 1 ? 1 : 0,
      replaced: seed % 6 === 0 ? 1 : 0,
      supportCreated: seed % 4 + 2,
      supportResolved: seed % 3 + 2,
    };
    if (status && status !== "ALL") {
      const map = { COMPLETED: "completed", CONFIRMED: "confirmed", NO_SHOW: "noShow", CANCELLED: "cancelled", REPLACED: "replaced" };
      ["completed", "confirmed", "noShow", "cancelled", "replaced"].forEach((k) => { if (k !== map[status]) r[k] = 0; });
    }
    r.appointments = r.completed + r.confirmed + r.noShow + r.cancelled + r.replaced;
    rows.push(r);
  }
  const totals = Object.fromEntries(KEYS.map((k) => [k, rows.reduce((s, r) => s + r[k], 0)]));
  return {
    fromDate, toDate, status: status || "ALL",
    scope: { type: "DEPARTMENT", name: "Khoa Tim mạch" },
    appointments: {
      total: totals.appointments, completed: totals.completed, confirmed: totals.confirmed,
      noShow: totals.noShow, cancelled: totals.cancelled, replaced: totals.replaced,
    },
    support: { created: totals.supportCreated, resolved: totals.supportResolved },
    rows,
    totals,
  };
}

export const statsApi = {
  async getOperations({ fromDate, toDate, status = "ALL" }) {
    if (!USE_MOCK) {
      const p = new URLSearchParams({ fromDate: fromDate || "", toDate: toDate || "" });
      if (status && status !== "ALL") p.set("status", status);
      return requestApi(`/stats/operations?${p.toString()}`);
    }
    await delay();
    if (!fromDate || !toDate) {
      throw createApiError(400, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", {
        ...(fromDate ? {} : { fromDate: "Vui lòng chọn Từ ngày" }),
        ...(toDate ? {} : { toDate: "Vui lòng chọn Đến ngày" }),
      });
    }
    if (toDate < fromDate) {
      throw createApiError(400, "INVALID_RANGE", "Khoảng ngày không hợp lệ: Đến ngày phải sau hoặc bằng Từ ngày", {
        toDate: "Đến ngày phải sau hoặc bằng Từ ngày",
      });
    }
    return mockOperations({ fromDate, toDate, status });
  },
};
