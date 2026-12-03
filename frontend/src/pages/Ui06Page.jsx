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

export const Ui06Page = () => <EmptyScreen title="UI-06 Gửi và theo dõi yêu cầu hỗ trợ" />;
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supportApi } from "../api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Table } from "../components/Table";

const RESOLVED_STATUSES = new Set(["RESOLVED", "COMPLETED", "DONE"]);

export const Ui06Page = () => {
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  // Form gửi yêu cầu hỗ trợ (có gắn lịch liên quan)
  const [appointmentId, setAppointmentId] = useState("");
  const [category, setCategory] = useState("MEDICAL");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");

  // Form gửi bổ sung cho yêu cầu đang chọn
  const [supplementText, setSupplementText] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const selectedRequest =
    requests.find((r) => String(r.id) === String(selectedId)) ||
    requests[0] ||
    null;

  const isResolved = RESOLVED_STATUSES.has(
    String(selectedRequest?.status || "").toUpperCase()
  );

  async function loadRequests(preferredId = selectedId) {
    setLoading(true);
    setError("");
    try {
      const data = await supportApi.listSupportRequests();
      const list = Array.isArray(data) ? data : data?.items || [];
      setRequests(list);

      if (list.length === 0) {
        setSelectedId(null);
      } else if (
        preferredId != null &&
        list.some((r) => String(r.id) === String(preferredId))
      ) {
        setSelectedId(preferredId);
      } else {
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
    setSuccessMsg("");

    if (!String(appointmentId).trim() || !String(content).trim()) {
      setError("Vui lòng nhập mã lịch liên quan và nội dung yêu cầu hỗ trợ.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const created = await supportApi.createSupportRequest({
        appointmentId: String(appointmentId).trim(),
        category,
        subject: String(subject).trim() || "Yêu cầu hỗ trợ",
        content: String(content).trim(),
      });
      setAppointmentId("");
      setSubject("");
      setContent("");
      setSuccessMsg("Đã gửi yêu cầu hỗ trợ thành công.");
      await loadRequests(created?.id ?? selectedId);
    } catch (err) {
      // Giữ nguyên dữ liệu đang nhập để người dùng không bị mất
      setError(err?.message || "Gửi yêu cầu hỗ trợ thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendSupplement(e) {
    e.preventDefault();
    setSuccessMsg("");

    if (!selectedRequest) {
      setError("Vui lòng chọn một yêu cầu hỗ trợ để gửi bổ sung.");
      return;
    }
    if (isResolved) {
      setError("Yêu cầu đã xử lý, không thể gửi bổ sung.");
      return;
    }
    if (!String(supplementText).trim()) {
      setError("Vui lòng nhập nội dung bổ sung.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await supportApi.addSupplement(selectedRequest.id, {
        content: String(supplementText).trim(),
      });
      setSupplementText("");
      setSuccessMsg("Đã gửi bổ sung cho yêu cầu hỗ trợ.");
      await loadRequests(selectedRequest.id);
    } catch (err) {
      // Giữ nguyên supplementText để người dùng sửa lại hoặc thử gửi lại
      setError(err?.message || "Gửi bổ sung thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  const tableRows = requests.map((r) => ({
    id: r.id,
    appointmentId: r.appointmentId || "-",
    subject: r.subject || "Yêu cầu hỗ trợ",
    status: <StatusBadge status={r.status} />,
    createdAt: r.createdAt || "-",
  }));

  return (
    <section className="w-full max-w-full overflow-x-hidden space-y-4 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold break-words">
          UI-06 Gửi và theo dõi yêu cầu hỗ trợ
        </h1>
        <Button
          type="button"
          disabled={submitting}
          onClick={() => navigate(-1)}
        >
          Quay lại
        </Button>
      </div>

      {error && <StateBlock type="error" message={error} />}
      {successMsg && (
        <div role="status" className="text-sm break-words">
          {successMsg}
        </div>
      )}

      {/* Tạo yêu cầu hỗ trợ mới có gắn lịch liên quan */}
      <form onSubmit={handleCreateRequest} className="space-y-2 border rounded p-3">
        <h2 className="text-base font-medium">Gửi yêu cầu hỗ trợ mới</h2>
        <Input
          placeholder="Mã lịch liên quan (appointmentId)"
          value={appointmentId}
          disabled={submitting}
          onChange={(e) => setAppointmentId(e.target.value)}
        />
        <div className="space-y-1">
          <label htmlFor="ui06-category" className="text-sm block">
            Loại yêu cầu
          </label>
          <select
            id="ui06-category"
            className="w-full border rounded p-2 text-sm bg-transparent"
            value={category}
            disabled={submitting}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="MEDICAL">Chuyên môn / Khám chữa bệnh</option>
            <option value="ADMINISTRATIVE">Hành chính / Lịch hẹn</option>
            <option value="OTHER">Khác</option>
          </select>
        </div>
        <Input
          placeholder="Tiêu đề yêu cầu hỗ trợ"
          value={subject}
          disabled={submitting}
          onChange={(e) => setSubject(e.target.value)}
        />
        <Input
          placeholder="Nội dung chi tiết cần hỗ trợ"
          value={content}
          disabled={submitting}
          onChange={(e) => setContent(e.target.value)}
        />
        <Button type="submit" disabled={submitting}>
          {submitting ? "Đang gửi..." : "Gửi yêu cầu"}
        </Button>
      </form>

      {/* Danh sách yêu cầu hỗ trợ */}
      <div className="space-y-2 border rounded p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-medium">Danh sách yêu cầu hỗ trợ</h2>
          <Button
            type="button"
            disabled={loading || submitting}
            onClick={() => loadRequests(selectedId)}
          >
            {loading ? "Đang tải..." : "Tải lại"}
          </Button>
        </div>

        {loading ? (
          <StateBlock type="loading" message="Đang tải danh sách yêu cầu..." />
        ) : requests.length === 0 ? (
          <StateBlock type="empty" message="Chưa có yêu cầu hỗ trợ nào." />
        ) : (
          <div className="w-full overflow-x-auto">
            <Table
              rows={tableRows}
              onRowClick={(row) => {
                setSelectedId(row.id);
                setError("");
                setSuccessMsg("");
              }}
            />
          </div>
        )}
      </div>

      {/* Chi tiết yêu cầu + lịch sử bổ sung + form gửi bổ sung */}
      {!loading && selectedRequest && (
        <div className="space-y-3 border rounded p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold break-words">
              Chi tiết yêu cầu #{selectedRequest.id}
            </h2>
            <StatusBadge status={selectedRequest.status} />
          </div>

          <p className="text-sm break-words">
            <strong>Lịch liên quan:</strong> {selectedRequest.appointmentId || "Không có"}
          </p>
          <p className="text-sm break-words">
            <strong>Tiêu đề:</strong> {selectedRequest.subject || "Yêu cầu hỗ trợ"}
          </p>
          <p className="text-sm break-words">{selectedRequest.content}</p>

          <div className="space-y-1">
            <h3 className="text-sm font-medium">Nội dung bổ sung</h3>
            {(selectedRequest.supplements || []).length === 0 ? (
              <p className="text-xs">Chưa có nội dung bổ sung nào.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {selectedRequest.supplements.map((sup, idx) => (
                  <li key={sup.id || idx} className="border-l-2 pl-2 break-words">
                    <p>{sup.content}</p>
                    {sup.createdAt && <span className="text-xs">{sup.createdAt}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>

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
            <p className="text-xs">
              Yêu cầu đã xử lý — không thể phản hồi, chuyển tiếp hoặc gửi bổ sung thêm.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
```[cite: 1, 7]


