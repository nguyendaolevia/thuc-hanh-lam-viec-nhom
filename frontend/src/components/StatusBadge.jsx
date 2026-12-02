import "./components.css";

const STATUS_MAP = {
  PENDING: { label: "Đang chờ", tone: "warn" },
  ACTIVE: { label: "Đang hiệu lực", tone: "default" },
  COMPLETED: { label: "Đã hoàn tất", tone: "default" },
  CONFIRMED: { label: "Đã xác nhận", tone: "default" },
  NO_SHOW: { label: "Không đến", tone: "warn" },
  REPLACED: { label: "Đã thay thế", tone: "default" },
  CANCELLED: { label: "Đã hủy", tone: "danger" },
  LOCKED: { label: "Đã khóa", tone: "danger" },
};

/**
 * Huy hiệu trạng thái. Truyền `status` để dùng nhãn mặc định, hoặc `label` + `tone`
 * (default | success | warn | danger | info | neutral) theo "Huy hiệu trạng thái" trong Figma.
 */
export function StatusBadge({ status, label, tone }) {
  const mapped = STATUS_MAP[status] || {
    label: status || "Chưa rõ",
    tone: "default",
  };

  return (
    <span className={`ui-badge ui-badge--${tone || mapped.tone}`}>
      {label || mapped.label}
    </span>
  );
}
