import "./components.css";

export function Button({
  children,
  variant = "primary",
  type = "button",
  disabled = false,
  loading = false,
  onClick,
}) {
  const variantClass =
    variant === "secondary" ? "ui-btn--secondary" : "ui-btn--primary";

  return (
    <button
      type={type}
      className={`ui-btn ${variantClass}`}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading ? "Đang xử lý..." : children}
    </button>
  );
}
