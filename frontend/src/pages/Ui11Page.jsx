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

export function Ui11Page() {
  return <EmptyScreen title="Tiếp nhận yêu cầu hỗ trợ" />;
}
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Table } from "../components/Table";

export const Ui06Page = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [appointmentId, setAppointmentId] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [supplementText, setSupplementText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const selectedRequest = requests.find((r) => r.id === selectedId) || requests[0] || null;
  const isResolved =
    selectedRequest?.status === "RESOLVED" || selectedRequest?.status === "COMPLETED";

  async function loadRequests() {
    setLoading(true);
    setError("");
    try {
      // Đổi sang hàm gọi API thật của nhóm trong ../api
      const data = await api.get("/support-requests");
      const list = Array.isArray(data) ? data : data?.items || [];
      setRequests(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setError(err?.message || "Không tải được danh sách yêu cầu hỗ trợ.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function handleCreateRequest(e) {
    e.preventDefault();
    if (!appointmentId.trim() || !content.trim()) {
      setError("Vui lòng chọn/nhập lịch liên quan và nội dung yêu cầu.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await api.post("/support-requests", {
        appointmentId: appointmentId.trim(),
        subject: subject.trim() || "Yêu cầu hỗ trợ",
        content: content.trim(),
      });
      setAppointmentId("");
      setSubject("");
      setContent("");
      await loadRequests();
    } catch (err) {
      setError(err?.message || "Gửi yêu cầu hỗ trợ thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendSupplement(e) {
    e.preventDefault();
    if (!selectedRequest) return;
    if (!supplementText.trim()) {
      setError("Vui lòng nhập nội dung bổ sung.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await api.post(`/support-requests/${selectedRequest.id}/supplements`, {
        content: supplementText.trim(),
      });
      setSupplementText("");
      await loadRequests();
    } catch (err) {
      setError(err?.message || "Gửi bổ sung thất bại.");
    } finally {
      setSubmitting(false);
      }
  }

  return (
    <section className="w-full max-w-full overflow-x-hidden space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>UI-06 Gửi và theo dõi yêu cầu hỗ trợ</h1>
        <Button type="button" onClick={() => navigate(-1)} disabled={submitting}>
          Quay lại
        </Button>
      </div>

      {error && <StateBlock type="error" message={error} />}

      <form onSubmit={handleCreateRequest} className="space-y-2">
        <Input
          placeholder="Mã lịch liên quan (appointmentId)"
          value={appointmentId}
          disabled={submitting}
          onChange={(e) => setAppointmentId(e.target.value)}
        />
        <Input
          placeholder="Tiêu đề yêu cầu"
          value={subject}
          disabled={submitting}
          onChange={(e) => setSubject(e.target.value)}
        />
        <Input
          placeholder="Nội dung yêu cầu hỗ trợ"
          value={content}
          disabled={submitting}
          onChange={(e) => setContent(e.target.value)}
        />
        <Button type="submit" disabled={submitting}>
          {submitting ? "Đang gửi..." : "Gửi yêu cầu hỗ trợ"}
        </Button>
      </form>

      {loading ? (
        <StateBlock type="loading" message="Đang tải danh sách yêu cầu..." />
      ) : requests.length === 0 ? (
        <StateBlock type="empty" message="Chưa có yêu cầu hỗ trợ nào." />
      ) : (
        <Table
          rows={requests.map((r) => ({
            ...r,
            statusView: <StatusBadge status={r.status} />,
          }))}
          onRowClick={(row) => setSelectedId(row.id)}
        />
      )}

      {selectedRequest && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Chi tiết yêu cầu #{selectedRequest.id}</h2>
            <StatusBadge status={selectedRequest.status} />
          </div>
          <p>{selectedRequest.content}</p>

          {!isResolved ? (
            <form onSubmit={handleSendSupplement} className="space-y-2">
              <Input
                placeholder="Nhập nội dung gửi bổ sung..."
                value={supplementText}
                disabled={submitting}
                onChange={(e) => setSupplementText(e.target.value)}
              />
              <Button type="submit" disabled={submitting}>
                {submitting ? "Đang gửi..." : "Gửi bổ sung"}
              </Button>
            </form>
          ) : (
            <p>Yêu cầu đã xử lý — không thể phản hồi hoặc chuyển tiếp thêm.</p>
          )}
        </div>
      )}
    </section>
  );
};
```[cite: 1, 7]

#### B. Khung cho `Ui07Page.jsx` (Thông báo: danh sách, lọc "Chưa đọc", đánh dấu đã đọc, số chưa đọc)
```jsx
import { useEffect, useState } from "react";
import { api } from "../api";
import { Button } from "../components/Button";
import { StateBlock } from "../components/StateBlock";

export const Ui07Page = () => {
  const [items, setItems] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  async function loadNotifications(onlyUnread = unreadOnly) {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/notifications?unreadOnly=${onlyUnread}`);
      setItems(Array.isArray(res) ? res : res?.items || []);
      if (typeof res?.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
      } else {
        const countRes = await api.get("/notifications/unread-count").catch(() => null);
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
    loadNotifications(unreadOnly);
  }, [unreadOnly]);

  async function handleMarkRead(id) {
    setBusyId(id);
    setError("");
    try {
      const res = await api.patch(`/notifications/${id}/read`);
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
      );
      if (typeof res?.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
      } else {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch (err) {
      setError(err?.message || "Không đánh dấu đã đọc được.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="w-full max-w-full overflow-x-hidden space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>UI-07 Thông báo trong hệ thống ({unreadCount} chưa đọc)</h1>
        <Button
          type="button"
          disabled={loading}
          onClick={() => setUnreadOnly((prev) => !prev)}
        >
          {unreadOnly ? "Hiện tất cả" : "Lọc: Chưa đọc"}
        </Button>
      </div>

      {error && <StateBlock type="error" message={error} />}

      {loading ? (
        <StateBlock type="loading" message="Đang tải thông báo..." />
      ) : items.length === 0 ? (
        <StateBlock type="empty" message="Không có thông báo nào." />
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <strong>{item.title || "Thông báo"}</strong>
                <p>{item.message || item.content}</p>
              </div>
              {!item.isRead && (
                <Button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => handleMarkRead(item.id)}
                >
                  {busyId === item.id ? "Đang cập nhật..." : "Đánh dấu đã đọc"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
```[cite: 1, 8]

#### C. Khung cho `Ui11Page.jsx` (Tiếp nhận yêu cầu hỗ trợ cho Nhân viên & Bác sĩ)
```jsx
import { useEffect, useState } from "react";
import { api } from "../api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";

export function Ui11Page() {
  const [role, setRole] = useState("STAFF"); // Lấy từ auth/user hiện tại nếu có ("STAFF" | "DOCTOR")
  const [requests, setRequests] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [transferUserId, setTransferUserId] = useState("");
  const [reasonText, setReasonText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const current = requests.find((r) => r.id === activeId
