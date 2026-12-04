import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { doctorCareApi } from "../api";
import { useAuth } from "../App";
import { StateBlock } from "../components/StateBlock";

const TIME_SLOTS = ["Buổi sáng", "Buổi chiều", "Cả ngày"];

export function Ui08Page() {
  const { currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  // Mở từ danh sách bệnh nhân (UI-09): /ui-08?patientId=…
  const patientRef = searchParams.get("patientId") || "";
  const [summaryError, setSummaryError] = useState("");
  const [nameError, setNameError] = useState("");
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [bannerMsg, setBannerMsg] = useState("");

  const [selectedEncounterId, setSelectedEncounterId] = useState("");

  const [visitDate, setVisitDate] = useState("2026-10-28");
  const [summaryText, setSummaryText] = useState("");
  const [guidanceText, setGuidanceText] = useState("");
  const [summaryStatus, setSummaryStatus] = useState("DRAFT");
  const [summaryAction, setSummaryAction] = useState("");

  const [planName, setPlanName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [linkedVisitLabel, setLinkedVisitLabel] = useState("");
  const [nextVersion, setNextVersion] = useState(3);
  const [items, setItems] = useState([]);
  const [itemErrors, setItemErrors] = useState({});
  const [planError, setPlanError] = useState("");
  const [planAction, setPlanAction] = useState("");

  const [planVersions, setPlanVersions] = useState([]);
  const [patientLogs, setPatientLogs] = useState([]);

  const applyEncounterToForm = useCallback((enc) => {
    if (!enc) return;
    setSelectedEncounterId(enc.id);
    setVisitDate(enc.visitDate || "2026-10-28");
    setSummaryText(enc.summary || "");
    setGuidanceText(enc.guidance || "");
    setSummaryStatus(enc.status || "DRAFT");
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await doctorCareApi.getWorkspace(patientRef || "BN-2048");
      setWorkspace(data);
      const firstEnc = data.encounters?.[0];
      if (firstEnc) {
        applyEncounterToForm(firstEnc);
      }
      setPlanName(data.planDraft?.name || "");
      setStartDate(data.planDraft?.startDate || "");
      setEndDate(data.planDraft?.endDate || "");
      setLinkedVisitLabel(data.planDraft?.linkedVisitLabel || "");
      setNextVersion(data.planDraft?.nextVersion || 3);
      setItems(Array.isArray(data.planDraft?.items) ? data.planDraft.items : []);
      setPlanVersions(Array.isArray(data.planVersions) ? data.planVersions : []);
      setPatientLogs(Array.isArray(data.patientLogs) ? data.patientLogs : []);
    } catch (err) {
      setErrorMsg(err?.message || "Không thể tải hồ sơ chuyên môn của bệnh nhân.");
    } finally {
      setLoading(false);
    }
  }, [applyEncounterToForm, patientRef]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  function handleSelectEncounter(id) {
    const found = workspace?.encounters?.find((e) => e.id === id);
    if (found) {
      applyEncounterToForm(found);
      setBannerMsg("");
    }
  }

  async function handleSaveSummary(approve) {
    if (summaryAction) return;
    setSummaryError("");
    if (approve && !String(summaryText || "").trim()) {
      setSummaryError("Không được để trống Tóm tắt lâm sàng.");
      return;
    }
    setSummaryAction(approve ? "approve" : "draft");
    setBannerMsg("");
    setErrorMsg("");
    try {
      const res = await doctorCareApi.saveSummary({
        encounterId: selectedEncounterId,
        visitDate,
        summary: summaryText,
        guidance: guidanceText,
        approve,
      });
      setSummaryStatus(res.status);
      setWorkspace((prev) => (prev ? { ...prev, encounters: res.encounters } : prev));
      if (res.planVersions) setPlanVersions(res.planVersions);
      setBannerMsg(res.message);
    } catch (err) {
      setErrorMsg(err?.message || "Không thể lưu tóm tắt lần khám.");
    } finally {
      setSummaryAction("");
    }
  }

  function handleAddItem() {
    setItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}-${prev.length + 1}`, content: "", timeOfDay: "Cả ngày" },
    ]);
  }

  function handleItemChange(id, field, value) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));
    if (field === "content") {
      setItemErrors((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setPlanError("");
    }
  }

  function handleRemoveItem(id) {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setItemErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function handleSavePlan(publish) {
    if (planAction) return;
    setPlanError("");
    setNameError("");
    setBannerMsg("");

    if (publish) {
      if (!String(planName || "").trim()) {
        setNameError("Vui lòng nhập Tên kế hoạch.");
        return;
      }
      if (items.length === 0) {
        setPlanError("Kế hoạch cần ít nhất 1 hạng mục chăm sóc.");
        return;
      }
      if (!startDate) {
        setPlanError("Vui lòng chọn Ngày bắt đầu.");
        return;
      }
      const nextErrs = {};
      for (const it of items) {
        if (!String(it.content || "").trim()) {
          nextErrs[it.id] = "Không được để trống hạng mục.";
        }
      }
      if (Object.keys(nextErrs).length > 0) {
        setItemErrors(nextErrs);
        return;
      }
      if (endDate && startDate && endDate < startDate) {
        setPlanError("Ngày kết thúc không được trước ngày bắt đầu.");
        return;
      }
    }

    setPlanAction(publish ? "publish" : "draft");
    try {
      const res = await doctorCareApi.saveCarePlan({
        name: planName,
        startDate,
        endDate,
        items,
        publish,
        visitId: selectedEncounterId,
      });
      setPlanVersions(res.planVersions);
      setNextVersion(res.planDraft.nextVersion);
      setItems(res.planDraft.items);
      if (res.patientLogs) setPatientLogs(res.patientLogs);
      setItemErrors({});
      setBannerMsg(res.message);
    } catch (err) {
      if (err?.code === "EMPTY_CARE_ITEM") {
        const nextErrs = {};
        for (const it of items) {
          if (!String(it.content || "").trim()) {
            nextErrs[it.id] = err.message || "Không được để trống hạng mục.";
          }
        }
        setItemErrors(nextErrs);
      } else {
        setPlanError(err?.message || "Không thể xử lý kế hoạch chăm sóc.");
      }
    } finally {
      setPlanAction("");
    }
  }

  if (loading && !workspace) {
    return (
      <div style={{ padding: "24px 0" }}>
        <StateBlock
          status="loading"
          loadingMessage="Đang tải hồ sơ chuyên môn và kế hoạch chăm sóc..."
        />
      </div>
    );
  }

  if (errorMsg && !workspace) {
    return (
      <div style={{ padding: "24px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
        <StateBlock
          status="error"
          errorTitle="Không thể tải hồ sơ chuyên môn"
          errorMessage={errorMsg}
        />
        <div>
          <button
            type="button"
            onClick={loadWorkspace}
            style={{
              padding: "9px 16px",
              borderRadius: "var(--radius-btn, 10px)",
              border: "1px solid var(--line-strong, #c2d4ce)",
              background: "#ffffff",
              color: "var(--ink, #1a2e2b)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const patient = workspace?.patient;
  const doctorDisplay =
    currentUser?.role === "DOCTOR" && currentUser?.fullName
      ? currentUser.fullName
      : patient?.doctorName || "BS. Trần Minh Đức";
  const initials = (patient?.fullName || "NT")
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const isBusy = Boolean(summaryAction || planAction);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "18px",
        maxWidth: "100%",
        boxSizing: "border-box",
      }}
    >
      <div>
        <h1
          style={{
            margin: "0 0 4px",
            fontSize: "26px",
            fontWeight: 700,
            color: "var(--ink, #1a2e2b)",
            lineHeight: 1.25,
          }}
        >
          Hồ sơ chuyên môn và lập kế hoạch
        </h1>
        <p style={{ margin: 0, fontSize: "13.5px", color: "var(--muted, #4a5e5b)" }}>
          Duyệt tóm tắt sau khám và ban hành kế hoạch chăm sóc cho bệnh nhân được giao.
        </p>
      </div>

      {bannerMsg && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "10px",
            background: "var(--accent-soft, #e3f2ef)",
            border: "1px solid var(--line, #dce4e2)",
            color: "var(--accent, #0f766e)",
            fontSize: "13.5px",
            fontWeight: 600,
          }}
        >
          {bannerMsg}
        </div>
      )}

      {errorMsg && (
        <StateBlock
          status="error"
          errorTitle="Thông báo lỗi"
          errorMessage={errorMsg}
        />
      )}

      <section
        style={{
          background: "#ffffff",
          border: "1px solid var(--line, #dce4e2)",
          borderRadius: "var(--radius, 14px)",
          padding: "16px 20px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
          <div
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "50%",
              background: "var(--accent-soft, #e3f2ef)",
              color: "var(--accent, #0f766e)",
              fontWeight: 700,
              fontSize: "14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: "16px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
              {patient?.code} · {patient?.fullName} · {patient?.birthYear}
            </div>
            <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)" }}>
              {patient?.department} · SĐT {patient?.phone} · Chỉ đọc
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "200px" }}>
          <label
            htmlFor="ui08-encounter-select"
            style={{ fontSize: "12px", fontWeight: 600, color: "var(--muted, #4a5e5b)" }}
          >
            Lần khám
          </label>
          <select
            id="ui08-encounter-select"
            value={selectedEncounterId}
            disabled={isBusy}
            onChange={(e) => handleSelectEncounter(e.target.value)}
            style={{
              height: "38px",
              padding: "0 12px",
              borderRadius: "8px",
              border: "1px solid var(--line-strong, #c2d4ce)",
              background: "#ffffff",
              color: "var(--ink, #1a2e2b)",
              fontSize: "13.5px",
              fontWeight: 500,
            }}
          >
            {(workspace?.encounters || []).map((enc) => (
              <option key={enc.id} value={enc.id}>
                {enc.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))",
          gap: "18px",
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", minWidth: 0 }}>
          <section
            style={{
              background: "#ffffff",
              border: "1px solid var(--line, #dce4e2)",
              borderRadius: "var(--radius, 14px)",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
              <div>
                <h2 style={{ margin: "0 0 2px", fontSize: "18px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                  Tóm tắt lần khám
                </h2>
                <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)" }}>
                  {summaryStatus === "APPROVED"
                    ? "Bản tóm tắt đã duyệt và hiển thị cho bệnh nhân."
                    : "Bản nháp chưa hiển thị cho bệnh nhân."}
                </div>
              </div>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: "999px",
                  background: summaryStatus === "APPROVED" ? "#dcfce7" : "var(--warn-soft, #fef3c7)",
                  color: summaryStatus === "APPROVED" ? "#15803d" : "var(--warn, #b45309)",
                  fontSize: "12px",
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                • {summaryStatus === "APPROVED" ? "Đã duyệt" : "Bản nháp"}
              </span>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label htmlFor="ui08-visit-date" style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                  Ngày khám
                </label>
                <input
                  id="ui08-visit-date"
                  type="date"
                  value={visitDate}
                  disabled={isBusy}
                  onChange={(e) => setVisitDate(e.target.value)}
                  style={{
                    height: "40px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--line-strong, #c2d4ce)",
                    background: "#ffffff",
                    color: "var(--ink, #1a2e2b)",
                    fontSize: "13.5px",
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                  Bác sĩ 🔒
                </label>
                <input
                  type="text"
                  readOnly
                  value={doctorDisplay}
                  style={{
                    height: "40px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--line, #dce4e2)",
                    background: "var(--bg, #f4f7f6)",
                    color: "var(--muted, #4a5e5b)",
                    fontSize: "13.5px",
                  }}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              <label htmlFor="ui08-summary" style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                Tóm tắt
              </label>
              <textarea
                id="ui08-summary"
                rows={3}
                value={summaryText}
                disabled={isBusy}
                aria-invalid={Boolean(summaryError)}
                aria-describedby={summaryError ? "ui08-summary-error" : undefined}
                onChange={(e) => {
                  setSummaryText(e.target.value);
                  setSummaryError("");
                }}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: summaryError ? "1px solid var(--danger, #b91c1c)" : "1px solid var(--line-strong, #c2d4ce)",
                  background: "#ffffff",
                  color: "var(--ink, #1a2e2b)",
                  fontSize: "13.5px",
                  lineHeight: 1.45,
                  resize: "vertical",
                }}
              />
              {summaryError && (
                <span id="ui08-summary-error" style={{ fontSize: "12px", color: "var(--danger, #b91c1c)" }}>
                  {summaryError}
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              <label htmlFor="ui08-guidance" style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                Hướng dẫn và đề xuất tái khám
              </label>
              <textarea
                id="ui08-guidance"
                rows={2}
                value={guidanceText}
                disabled={isBusy}
                onChange={(e) => setGuidanceText(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--line-strong, #c2d4ce)",
                  background: "#ffffff",
                  color: "var(--ink, #1a2e2b)",
                  fontSize: "13.5px",
                  lineHeight: 1.45,
                  resize: "vertical",
                }}
              />
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "10px" }}>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleSaveSummary(false)}
                style={{
                  padding: "9px 16px",
                  borderRadius: "var(--radius-btn, 10px)",
                  border: "1px solid var(--line-strong, #c2d4ce)",
                  background: "#ffffff",
                  color: "var(--ink, #1a2e2b)",
                  fontSize: "13.5px",
                  fontWeight: 600,
                  cursor: isBusy ? "not-allowed" : "pointer",
                  opacity: isBusy ? 0.65 : 1,
                }}
              >
                {summaryAction === "draft" ? "Đang lưu..." : "Lưu nháp"}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleSaveSummary(true)}
                style={{
                  padding: "9px 16px",
                  borderRadius: "var(--radius-btn, 10px)",
                  border: "none",
                  background: "var(--accent, #0f766e)",
                  color: "var(--accent-ink, #ffffff)",
                  fontSize: "13.5px",
                  fontWeight: 600,
                  cursor: isBusy ? "not-allowed" : "pointer",
                  opacity: isBusy ? 0.65 : 1,
                }}
              >
                {summaryAction === "approve" ? "Đang duyệt..." : "✓ Duyệt tóm tắt"}
              </button>
            </div>
          </section>

          <section
            style={{
              background: "#ffffff",
              border: "1px solid var(--line, #dce4e2)",
              borderRadius: "var(--radius, 14px)",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
              <div>
                <h2 style={{ margin: "0 0 2px", fontSize: "18px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                  Kế hoạch chăm sóc
                </h2>
                <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)" }}>
                  Sửa kế hoạch đã ban hành sẽ tạo phiên bản mới.
                </div>
              </div>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: "999px",
                  background: "var(--bg, #f4f7f6)",
                  border: "1px solid var(--line, #dce4e2)",
                  color: "var(--muted, #4a5e5b)",
                  fontSize: "12px",
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                • Phiên bản {nextVersion} · Nháp
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              <label htmlFor="ui08-plan-name" style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                Tên kế hoạch
              </label>
              <input
                id="ui08-plan-name"
                type="text"
                value={planName}
                disabled={isBusy}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? "ui08-plan-name-error" : undefined}
                onChange={(e) => {
                  setPlanName(e.target.value);
                  setNameError("");
                }}
                style={{
                  height: "40px",
                  padding: "0 12px",
                  borderRadius: "8px",
                  border: nameError ? "1px solid var(--danger, #b91c1c)" : "1px solid var(--line-strong, #c2d4ce)",
                  background: "#ffffff",
                  color: "var(--ink, #1a2e2b)",
                  fontSize: "13.5px",
                }}
              />
              {nameError && (
                <span id="ui08-plan-name-error" style={{ fontSize: "12px", color: "var(--danger, #b91c1c)" }}>
                  {nameError}
                </span>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label htmlFor="ui08-start-date" style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                  Ngày bắt đầu
                </label>
                <input
                  id="ui08-start-date"
                  type="date"
                  value={startDate}
                  disabled={isBusy}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={{
                    height: "40px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--line-strong, #c2d4ce)",
                    background: "#ffffff",
                    color: "var(--ink, #1a2e2b)",
                    fontSize: "13.5px",
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label htmlFor="ui08-end-date" style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                  Ngày kết thúc
                </label>
                <input
                  id="ui08-end-date"
                  type="date"
                  value={endDate}
                  disabled={isBusy}
                  onChange={(e) => setEndDate(e.target.value)}
                  style={{
                    height: "40px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--line-strong, #c2d4ce)",
                    background: "#ffffff",
                    color: "var(--ink, #1a2e2b)",
                    fontSize: "13.5px",
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                  Lần khám liên quan 🔒
                </label>
                <input
                  type="text"
                  readOnly
                  value={linkedVisitLabel}
                  style={{
                    height: "40px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--line, #dce4e2)",
                    background: "var(--bg, #f4f7f6)",
                    color: "var(--muted, #4a5e5b)",
                    fontSize: "13.5px",
                  }}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                <span style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                  Hạng mục chăm sóc
                </span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleAddItem}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "var(--accent, #0f766e)",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: isBusy ? "not-allowed" : "pointer",
                  }}
                >
                  + Thêm hạng mục
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "24px 1fr 130px 32px",
                  gap: "8px",
                  fontSize: "12px",
                  color: "var(--muted, #4a5e5b)",
                }}
              >
                <span />
                <span>Nội dung</span>
                <span>Thời điểm</span>
                <span />
              </div>

              {items.map((it, idx) => {
                const errText = itemErrors[it.id];
                return (
                  <div key={it.id} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "24px 1fr 130px 32px",
                        gap: "8px",
                        alignItems: "center",
                      }}
                    >
                      <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--muted, #4a5e5b)", textAlign: "center" }}>
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        placeholder="Nhập nội dung hạng mục..."
                        value={it.content}
                        disabled={isBusy}
                        onChange={(e) => handleItemChange(it.id, "content", e.target.value)}
                        style={{
                          height: "38px",
                          padding: "0 12px",
                          borderRadius: "8px",
                          border: errText
                            ? "1.5px solid var(--danger, #b91c1c)"
                            : "1px solid var(--line-strong, #c2d4ce)",
                          background: "#ffffff",
                          color: "var(--ink, #1a2e2b)",
                          fontSize: "13px",
                          minWidth: 0,
                        }}
                      />
                      <select
                        value={it.timeOfDay}
                        disabled={isBusy}
                        onChange={(e) => handleItemChange(it.id, "timeOfDay", e.target.value)}
                        style={{
                          height: "38px",
                          padding: "0 8px",
                          borderRadius: "8px",
                          border: "1px solid var(--line-strong, #c2d4ce)",
                          background: "#ffffff",
                          color: "var(--ink, #1a2e2b)",
                          fontSize: "13px",
                        }}
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label={`Xóa hạng mục ${idx + 1}`}
                        disabled={isBusy}
                        onClick={() => handleRemoveItem(it.id)}
                        style={{
                          height: "38px",
                          width: "32px",
                          borderRadius: "8px",
                          border: "1px solid var(--line, #dce4e2)",
                          background: "#ffffff",
                          color: "var(--muted, #4a5e5b)",
                          cursor: isBusy ? "not-allowed" : "pointer",
                        }}
                      >
                        ×
                      </button>
                    </div>
                    {errText && (
                      <div style={{ paddingLeft: "32px", fontSize: "12px", color: "var(--danger, #b91c1c)", fontWeight: 500 }}>
                        {errText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {planError && (
              <div style={{ fontSize: "12.5px", color: "var(--danger, #b91c1c)", fontWeight: 500 }}>
                {planError}
              </div>
            )}

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                paddingTop: "10px",
                borderTop: "1px solid var(--line, #dce4e2)",
              }}
            >
              <span style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>
                Ban hành sẽ tạo phiên bản {nextVersion}; phiên bản {Math.max(1, nextVersion - 1)} vẫn được lưu trong lịch sử.
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSavePlan(false)}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "var(--radius-btn, 10px)",
                    border: "1px solid var(--line-strong, #c2d4ce)",
                    background: "#ffffff",
                    color: "var(--ink, #1a2e2b)",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    cursor: isBusy ? "not-allowed" : "pointer",
                    opacity: isBusy ? 0.65 : 1,
                  }}
                >
                  {planAction === "draft" ? "Đang lưu..." : "Lưu nháp"}
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSavePlan(true)}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "var(--radius-btn, 10px)",
                    border: "none",
                    background: "var(--accent, #0f766e)",
                    color: "var(--accent-ink, #ffffff)",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    cursor: isBusy ? "not-allowed" : "pointer",
                    opacity: isBusy ? 0.65 : 1,
                  }}
                >
                  {planAction === "publish" ? "Đang ban hành..." : "✈ Ban hành kế hoạch"}
                </button>
              </div>
            </div>
          </section>
        </div>

        <aside
          style={{
            background: "#ffffff",
            border: "1px solid var(--line, #dce4e2)",
            borderRadius: "var(--radius, 14px)",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
            Lịch sử và ghi nhận
          </h2>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.05em", color: "var(--muted, #4a5e5b)" }}>
              PHIÊN BẢN KẾ HOẠCH
            </div>
            {planVersions.map((ver) => (
              <div
                key={ver.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "var(--bg, #f4f7f6)",
                  border: "1px solid var(--line, #dce4e2)",
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <div>
                  <div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                    {ver.title}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)", marginTop: "2px" }}>
                    {ver.meta}
                  </div>
                </div>
                <span
                  style={{
                    padding: "2px 8px",
                    borderRadius: "999px",
                    background: ver.status === "ACTIVE" ? "#dcfce7" : "#e5e7eb",
                    color: ver.status === "ACTIVE" ? "#15803d" : "#4b5563",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    flexShrink: 0,
                  }}
                >
                  • {ver.statusLabel}
                </span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.05em", color: "var(--muted, #4a5e5b)" }}>
              GHI NHẬN CỦA BỆNH NHÂN
            </div>
            {patientLogs.map((log) => (
              <div
                key={log.id}
                style={{
                  padding: "10px 0",
                  borderTop: "1px solid var(--line, #dce4e2)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                  <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                    {log.title}
                  </span>
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: "999px",
                      background: "#eff6ff",
                      color: "#1d4ed8",
                      fontSize: "11px",
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    • Bệnh nhân tự ghi
                  </span>
                </div>
                {log.note && (
                  <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)", fontStyle: "italic" }}>
                    {log.note}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div
            style={{
              padding: "10px 12px",
              borderRadius: "10px",
              background: "var(--bg, #f4f7f6)",
              border: "1px solid var(--line, #dce4e2)",
              fontSize: "12px",
              color: "var(--muted, #4a5e5b)",
              lineHeight: 1.45,
            }}
          >
            ⓘ Ghi nhận do bệnh nhân tự khai, không phải kết luận về việc tuân thủ điều trị.
          </div>
        </aside>
      </div>
    </div>
  );
}


