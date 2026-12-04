import "./components.css";

const VARIANT_CLASSES = {
  primary: "ui-btn--primary",
  secondary: "ui-btn--secondary",
  danger: "ui-btn--danger",
  text: "ui-btn--text",
};

export function Button({
  children,
  variant = "primary",
  type = "button",
  disabled = false,
  loading = false,
  onClick,
  ...rest
}) {
  const variantClass = VARIANT_CLASSES[variant] || "ui-btn--primary";

  return (
    <button
      type={type}
      className={`ui-btn ${variantClass}`}
      disabled={disabled || loading}
      onClick={onClick}
      {...rest}
    >
      {loading ? "Đang xử lý..." : children}
    </button>
  );
}
