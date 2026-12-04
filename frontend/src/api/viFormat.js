import { TIMEZONE } from "./client";

/**
 * Định dạng ngày giờ kiểu Việt Nam theo giờ Asia/Ho_Chi_Minh cho các adapter API thật.
 * Ngày dạng "YYYY-MM-DD" (LocalDate) không đổi múi giờ; thời điểm ISO (Instant) đổi sang giờ Việt Nam.
 */

const WEEKDAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

function vnParts(instant) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const get = (type) => parts.find((p) => p.type === type)?.value || "";
  return { y: get("year"), m: get("month"), d: get("day"), hh: get("hour"), mm: get("minute") };
}

/** Hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function todayIso() {
  const { y, m, d } = vnParts(Date.now());
  return `${y}-${m}-${d}`;
}

/** "2026-10-28" → "28/10/2026" */
export function viDate(isoDate) {
  const [y, m, d] = String(isoDate || "").slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : "";
}

/** "2026-10-28" → "Thứ Tư, 28/10/2026" */
export function viWeekdayDate(isoDate) {
  const [y, m, d] = String(isoDate || "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const wd = WEEKDAYS[new Date(y, m - 1, d).getDay()];
  return `${wd}, ${viDate(isoDate)}`;
}

/** Thời điểm ISO → ngày YYYY-MM-DD theo giờ Việt Nam. */
export function instantToIsoDate(instant) {
  if (!instant) return "";
  const { y, m, d } = vnParts(instant);
  return `${y}-${m}-${d}`;
}

/** Thời điểm ISO → "08:30" */
export function viTime(instant) {
  if (!instant) return "";
  const { hh, mm } = vnParts(instant);
  return `${hh}:${mm}`;
}

/** Thời điểm ISO → "28/10/2026 · 16:05" */
export function viDateTime(instant) {
  if (!instant) return "";
  return `${viDate(instantToIsoDate(instant))} · ${viTime(instant)}`;
}

/** Thời điểm ISO → "10:30" nếu hôm nay, "Hôm qua", hoặc "27/10/2026" */
export function viRelativeDay(instant) {
  if (!instant) return "";
  const day = instantToIsoDate(instant);
  const today = todayIso();
  if (day === today) return viTime(instant);
  const [y, m, d] = today.split("-").map(Number);
  const yesterday = new Date(y, m - 1, d - 1);
  const yIso = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(
    yesterday.getDate()
  ).padStart(2, "0")}`;
  return day === yIso ? "Hôm qua" : viDate(day);
}

/** Năm sinh từ "1968-05-12" */
export function birthYear(isoDate) {
  const y = Number(String(isoDate || "").slice(0, 4));
  return Number.isFinite(y) && y > 0 ? y : null;
}

/** Lấy giờ "07:00" đầu tiên trong chuỗi lịch "Hằng ngày 7:00 và 20:00" */
export function firstClock(text) {
  const match = String(text || "").match(/(\d{1,2})[:h](\d{2})/);
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : "";
}
