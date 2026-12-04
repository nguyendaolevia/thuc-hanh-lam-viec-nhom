import { Link } from "react-router-dom";
import { Button } from "./Button";
import "./components.css";

export function StateBlock({
  status = "ready",
  emptyTitle = "Chưa có dữ liệu",
  emptyDescription = "",
  emptyMessage = "",
  emptyActionLabel = "",
  emptyActionTo = "/",
  errorTitle = "Không tải được dữ liệu",
  errorMessage = "Vui lòng thử lại sau.",
  onRetry,
  children,
}) {
  if (status === "loading") {
    return (
      <div className="ui-state--loading" aria-busy="true">
        <div className="ui-skeleton ui-skeleton--title" />
        <div className="ui-skeleton" />
        <div className="ui-skeleton" />
      </div>
    );
  }

  if (status === "empty") {
    // emptyMessage là tên cũ của emptyDescription, vài màn còn dùng.
    const description = emptyDescription || emptyMessage;
    return (
      <div className="ui-state--empty">
        <h3 className="ui-state--empty__title">{emptyTitle}</h3>
        {description && <p className="ui-state--empty__desc">{description}</p>}
        {emptyActionLabel && (
          <Link to={emptyActionTo} className="ui-btn ui-btn--secondary">
            {emptyActionLabel}
          </Link>
        )}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="ui-state--error" role="alert">
        <h3 className="ui-state--error__title">{errorTitle}</h3>
        <p className="ui-state--error__desc">{errorMessage}</p>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Thử lại
          </Button>
        )}
      </div>
    );
  }

  return children;
}
