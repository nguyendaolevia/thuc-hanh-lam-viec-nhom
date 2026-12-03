import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi, patientApi, userApi, api, ROLE_HOME_PATH } from "../api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Table } from "../components/Table";
function EmptyScreen({ title }) {
  return (
    <section>
      <h1>{title}</h1>
    </section>
  );
}

export const Ui07Page = () => <EmptyScreen title="UI-07 Thông báo trong hệ thống" />;
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { notificationApi } from "../api";
import { Button } from "../components/Button";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";

export const Ui07Page = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL"); // "ALL" | "UNREAD"
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function loadNotifications(nextStatus = statusFilter) {
    setLoading(true);
    setError("");
    try {
      const res = await notificationApi.listNotifications({
        status: nextStatus,
        page: 1,
        limit: 20,
      });
      setItems(res?.items || []);
      if (typeof res?.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
      } else {
        const countRes = await notificationApi.getUnreadCount();
        if (typeof countRes?.unreadCount === "number") {
          setUnreadCount(countRes.unreadCount);
        }
      }
    } catch (err) {
      setError(err?.message || "Không tải được danh sách thông báo.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications(statusFilter);
  }, [statusFilter]);

  async function handleMarkRead(id) {
    setBusyId(id);
    setError("");
    try {
      const updated = await notificationApi.markNotificationRead(id);
      setItems((prev) => {
        const mapped = prev.map((item) =>
          item.id === id ? { ...item, ...updated, read: true } : item
        );
        return statusFilter === "UNREAD" ? mapped.filter((item) => !item.read) : mapped;
      });
      const countRes = await notificationApi.getUnreadCount();
      if (typeof countRes?.unreadCount === "number") {
        setUnreadCount(countRes.unreadCount);
      }
    } catch (err) {
      setError(err?.message || "Không thể đánh dấu thông báo đã đọc.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError("");
    try {
      await notificationApi.refreshNotifications({
        isPatient: true,
        status: statusFilter,
        page: 1,
        limit: 20,
      });
      await loadNotifications(statusFilter);
    } catch (err) {
      setError(err?.message || "Không thể làm mới thông báo.");
    } finally {
      setRefreshing(false);
    }
  }

  function handleOpenDetail(item) {
    if (item.sourceType === "SUPPORT_REQUEST" && item.sourceId) {
      navigate(`/support-requests/${item.sourceId}`);
      return;
    }
    if (item.appointmentId) {
      navigate(`/ui-05?appointmentId=${encodeURIComponent(item.appointmentId)}`);
    }
  }

  return (
    <section className="w-full max-w-full overflow-x-hidden space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>UI-07 Thông báo trong hệ thống ({unreadCount} chưa đọc)</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            disabled={loading || refreshing}
            onClick={() =>
              setStatusFilter((prev) => (prev === "UNREAD" ? "ALL" : "UNREAD"))
            }
          >
            {statusFilter === "UNREAD" ? "Hiện tất cả" : "Lọc: Chưa đọc"}
          </Button>
          <Button type="button" disabled={loading || refreshing} onClick={handleRefresh}>
            {refreshing ? "Đang làm mới..." : "Làm mới"}
          </Button>
        </div>
      </div>

      {error && <StateBlock type="error" message={error} />}

      {loading ? (
        <StateBlock type="loading" message="Đang tải danh sách thông báo..." />
      ) : items.length === 0 ? (
        <StateBlock type="empty" message="Không có thông báo nào." />
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const canOpenDetail =
              (item.sourceType === "SUPPORT_REQUEST" && item.sourceId) ||
              Boolean(item.appointmentId);

            return (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-2 border p-3 rounded"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className={item.read ? "font-medium" : "font-bold"}>
                      {item.title}
                    </strong>
                    {!item.read && <StatusBadge status="UNREAD" label="Chưa đọc" />}
                    {item.expired && (
                      <StatusBadge status="EXPIRED" label="Hết hiệu lực" />
                    )}
                  </div>
                  <p className="text-xs break-words">{item.createdAt}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {canOpenDetail && (
                      <button
                        type="button"
                        className="underline text-sm"
                        onClick={() => handleOpenDetail(item)}
                      >
                        Xem chi tiết
                      </button>
                    )}
                    {item.currentAppointmentId != null && (
                      <button
                        type="button"
                        className="underline text-sm"
                        onClick={() =>
                          navigate(
                            `/ui-05?appointmentId=${encodeURIComponent(
                              item.currentAppointmentId
                            )}`
                          )
                        }
                      >
                        Xem lịch hiện hành
                      </button>
                    )}
                  </div>
                </div>

                {!item.read && (
                  <Button
                    type="button"
                    disabled={busyId === item.id || refreshing}
                    onClick={() => handleMarkRead(item.id)}
                  >
                    {busyId === item.id ? "Đang cập nhật..." : "Đánh dấu đã đọc"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
```[cite: 1, 8, 11, 15, 16, 17]

---

