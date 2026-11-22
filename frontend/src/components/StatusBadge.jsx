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

export function StatusBadge({ status }) {
  const mapped = STATUS_MAP[status] || {
    label: status || "Chưa rõ",
    tone: "default",
  };

  return (
    <span className={`ui-badge ui-badge--${mapped.tone}`}>
      {mapped.label}
    </span>
  );
}
