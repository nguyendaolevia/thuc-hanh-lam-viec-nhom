import "./components.css";

export function Input({
  id,
  name,
  label,
  type = "text",
  value,
  placeholder = "",
  helperText = "",
  error = "",
  required = false,
  onChange,
}) {
  const inputId = id || name;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;
  const describedBy = error ? errorId : helperText ? helperId : undefined;

  return (
    <div className="ui-field">
      {label && (
        <label htmlFor={inputId} className="ui-field__label">
          {label}
        </label>
      )}
      <input
        id={inputId}
        name={name || inputId}
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`ui-field__input ${error ? "ui-field__input--error" : ""}`}
        onChange={onChange}
      />
      {helperText && !error && (
        <p id={helperId} style={{ margin: 0, fontSize: "14px", color: "var(--muted)" }}>
          {helperText}
        </p>
      )}
      {error && (
        <p id={errorId} className="ui-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
