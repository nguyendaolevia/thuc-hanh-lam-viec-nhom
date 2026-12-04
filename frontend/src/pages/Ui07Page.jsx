import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { notificationApi } from "../api";
import { StateBlock } from "../components/StateBlock";
import { Icon } from "./aptIcons";
import "./appointments.css";
import "./notifications.css";

/** Các màn khác (thanh bên, chuông) nghe sự kiện này để cập nhật số chưa đọc. */
export const NOTIFICATIONS_CHANGED = "taman:notifications-changed";

const TYPE_LABEL = {
  APPOINTMENT_REMINDER: "Nhắc tái khám",
  APPOINTMENT_CREATED: "Lịch tái khám",
  APPOINTMENT_CHANGED: "Thay đổi lịch",
  RESCHEDULE_RESULT: "Kết quả đổi lịch",
  SUPPORT_REPLY: "Yêu cầu hỗ trợ",
  CARE_PLAN_PUBLISHED: "Kế hoạch chăm sóc",
};

const TYPE_ICON = {
  SUPPORT_REPLY: "message",
  CARE_PLAN_PUBLISHED: "clipboard",
};

function when(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Đường dẫn "Xem chi tiết" theo nguồn thông báo và vai trò người xem. */
function detailPath(item, role) {
  if (item.sourceType === "SUPPORT_REQUEST" && item.sourceId) {
    const screen = role === "PATIENT" ? "/ui-06" : "/ui-11";
    return `${screen}?requestId=${encodeURIComponent(item.sourceId)}`;
  }
  if (item.sourceType === "CARE_PLAN") {
    return "/ui-04";
  }
  if (item.appointmentId) {
    return `/ui-05?appointmentId=${encodeURIComponent(item.appointmentId)}`;
  }
  return null;
}

export const Ui07Page = () => {
  const { currentUser } = useAuth();
  const role = currentUser?.role;
  const [filter, setFilter] = useState("ALL"); // "ALL" | "UNREAD"
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ all: 0, unread: 0 });
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const applyList = useCallback((res, nextFilter) => {
    setItems(res?.items || []);
    setCounts((prev) => ({
      all: nextFilter === "ALL" ? Number(res?.total) || 0 : prev.all,
      unread: typeof res?.unreadCount === "number" ? res.unreadCount : prev.unread,
    }));
  }, []);

  const load = useCallback(
    async (nextFilter, { sync = false } = {}) => {
      setLoadError("");
      try {
        // Bệnh nhân: mở màn hoặc "Làm mới" thì máy chủ tạo nhắc lịch 24 giờ (bỏ qua bản trùng).
        const res = sync
          ? await notificationApi.refreshNotifications({ isPatient: role === "PATIENT", status: nextFilter })
          : await notificationApi.listNotifications({ status: nextFilter, page: 1, limit: 50 });
        if (nextFilter === "UNREAD") {
          // Cần tổng "Tất cả" cho nhãn tab dù đang lọc Chưa đọc.
          const all = await notificationApi.listNotifications({ status: "ALL", page: 1, limit: 1 });
          setCounts((prev) => ({ ...prev, all: Number(all?.total) || prev.all }));
        }
        applyList(res, nextFilter);
        setStatus("ready");
        window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
      } catch (err) {
        setLoadError(err?.message || "Không tải được danh sách thông báo.");
        setStatus((prev) => (prev === "ready" ? "ready" : "error"));
      }
    },
    [applyList, role]
  );

  useEffect(() => {
    if (!role) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) load("ALL", { sync: true });
    });
    return () => {
      active = false;
    };
  }, [load, role]);

  function changeFilter(next) {
    if (next === filter) return;
    setFilter(next);
    setStatus((prev) => (prev === "error" ? "loading" : prev));
    load(next);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setActionError("");
    await load(filter, { sync: true });
    setRefreshing(false);
  }

  async function handleMarkRead(id) {
    setBusyId(id);
    setActionError("");
    try {
      const updated = await notificationApi.markNotificationRead(id);
      setItems((prev) => {
        const mapped = prev.map((item) => (item.id === id ? { ...item, ...updated, read: true } : item));
        return filter === "UNREAD" ? mapped.filter((item) => !item.read) : mapped;
      });
      setCounts((prev) => ({ ...prev, unread: Math.max(0, prev.unread - 1) }));
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch (err) {
      setActionError(err?.message || "Không thể đánh dấu đã đọc. Vui lòng thử lại.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="apt-page">
      <div className="apt-head">
        <div>
          <h1>Thông báo</h1>
          <p>
            Nhắc lịch trong 24 giờ trước hẹn và kết quả xử lý. Thông báo chỉ hiển thị trên web, không gửi SMS hoặc
            email.
          </p>
        </div>
        <button
          type="button"
          className="apt-btn apt-btn--secondary"
          onClick={handleRefresh}
          disabled={refreshing || status === "loading"}
        >
          <Icon name="refresh" size={16} />
          {refreshing ? "Đang làm mới..." : "Làm mới"}
        </button>
      </div>

      <section className="apt-card nt-card" aria-label="Danh sách thông báo">
        <div className="nt-toolbar">
          <div className="nt-tabs" role="tablist" aria-label="Lọc thông báo">
            {[
              ["ALL", `Tất cả (${counts.all})`],
              ["UNREAD", `Chưa đọc (${counts.unread})`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={`nt-tab ${filter === value ? "is-active" : ""}`}
                onClick={() => changeFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="nt-order">Mới nhất trước</span>
        </div>

        {(loadError && status === "ready") || actionError ? (
          <div className="nt-alert" role="alert">
            <Icon name="alert" size={16} />
            <span>{actionError || loadError}</span>
          </div>
        ) : null}

        {status === "loading" && (
          <div className="nt-pad">
            <StateBlock status="loading" />
          </div>
        )}

        {status === "error" && (
          <div className="nt-pad">
            <StateBlock
              status="error"
              errorTitle="Không tải được thông báo"
              errorMessage={loadError}
              onRetry={() => load(filter)}
            />
          </div>
        )}

        {status === "ready" && items.length === 0 && (
          <div className="nt-pad">
            <StateBlock
              status="empty"
              emptyTitle={filter === "UNREAD" ? "Không có thông báo chưa đọc" : "Chưa có thông báo"}
              emptyDescription={
                filter === "UNREAD"
                  ? "Bạn đã đọc hết thông báo. Chọn “Tất cả” để xem lại."
                  : "Nhắc lịch và kết quả xử lý sẽ hiện ở đây."
              }
            />
          </div>
        )}

        {status === "ready" && items.length > 0 && (
          <ul className="nt-list">
            {items.map((item) => {
              const path = item.expired ? null : detailPath(item, role);
              const currentPath =
                item.expired && item.currentAppointmentId != null
                  ? `/ui-05?appointmentId=${encodeURIComponent(item.currentAppointmentId)}`
                  : null;
              const icon = TYPE_ICON[item.type] || (item.type === "RESCHEDULE_RESULT" ? "calendarClock" : "calendar");
              return (
                <li key={item.id} className={`nt-item ${item.read ? "is-read" : "is-unread"}`}>
                  <span className="nt-dot" aria-hidden="true" />
                  <span className="nt-icon" aria-hidden="true">
                    <Icon name={icon} size={18} />
                  </span>
                  <div className="nt-body">
                    <div className="nt-type">
                      {TYPE_LABEL[item.type] || "Thông báo"}
                      {item.expired && <span className="nt-expired">Hết hiệu lực</span>}
                      {!item.read && <span className="sr-only">, chưa đọc</span>}
                    </div>
                    <p className="nt-title">{item.title}</p>
                    {item.expired && (
                      <p className="nt-sub">
                        {currentPath
                          ? "Lịch này đã được thay thế, không mở như lịch hiện hành."
                          : "Lịch này đã hủy hoặc được thay thế."}
                      </p>
                    )}
                  </div>
                  <div className="nt-side">
                    <time className="nt-time" dateTime={item.createdAt}>
                      {when(item.createdAt)}
                    </time>
                    {path && (
                      <Link className="nt-link" to={path}>
                        <Icon name="arrowRight" size={16} />
                        Xem chi tiết
                      </Link>
                    )}
                    {currentPath && (
                      <Link className="nt-link" to={currentPath}>
                        <Icon name="arrowRight" size={16} />
                        Xem lịch hiện hành
                      </Link>
                    )}
                    {item.read ? (
                      <span className="nt-read" title={item.readAt ? `Đọc lúc ${when(item.readAt)}` : undefined}>
                        Đã đọc
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="apt-btn apt-btn--secondary apt-btn--sm"
                        disabled={busyId === item.id}
                        onClick={() => handleMarkRead(item.id)}
                      >
                        <Icon name="check" size={16} />
                        {busyId === item.id ? "Đang lưu..." : "Đã đọc"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="nt-foot">
          <Icon name="info" size={16} />
          Đánh dấu đã đọc chỉ lưu thời điểm đọc, không có nghĩa là đã xác nhận đến khám. Làm mới trang không tạo nhắc
          trùng.
        </p>
      </section>
    </div>
  );
};
