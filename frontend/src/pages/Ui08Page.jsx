import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { doctorCareApi } from "../api";
import { useAuth } from "../context/AuthContext";
import { StateBlock } from "../components/StateBlock";
import { viDate } from "../api/viFormat";
import { Icon } from "./aptIcons";
import "./doctor-care.css";

const TIME_SLOTS = ["Buổi sáng", "Buổi chiều", "Cả ngày"];

export function Ui08Page() {
  const { currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  // Mở từ danh sách bệnh nhân (UI-09): /ui-08?patientId=…
  const patientRef = searchParams.get("patientId") || "";
  const [summaryError, setSummaryError] = useState("");
  const [nameError, setNameError] = useState("");
  const [dateError, setDateError] = useState("");
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [bannerMsg, setBannerMsg] = useState("");

  const [selectedEncounterId, setSelectedEncounterId] = useState("");

  const [visitDate, setVisitDate] = useState("");
  const [summaryText, setSummaryText] = useState("");
  const [guidanceText, setGuidanceText] = useState("");
  const [summaryStatus, setSummaryStatus] = useState("DRAFT");
  const [summaryAction, setSummaryAction] = useState("");

  const [planName, setPlanName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [creatingVisit, setCreatingVisit] = useState(false);
  const [nextVersion, setNextVersion] = useState(1);
  const [items, setItems] = useState([]);
  const [itemErrors, setItemErrors] = useState({});
  const [planError, setPlanError] = useState("");
  const [planAction, setPlanAction] = useState("");

  const [planVersions, setPlanVersions] = useState([]);
  const [patientLogs, setPatientLogs] = useState([]);

  const applyEncounterToForm = useCallback((enc) => {
    if (!enc) return;
    setSelectedEncounterId(enc.id);
    setVisitDate(enc.visitDate || "");
    setSummaryText(enc.summary || "");
    setGuidanceText(enc.guidance || "");
    setSummaryStatus(enc.status || "DRAFT");
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      // Không có ?patientId thì mở bệnh nhân đầu tiên được giao cho bác sĩ.
      const data = await doctorCareApi.getWorkspace(patientRef);
      setWorkspace(data);
      const firstEnc = data.encounters?.[0];
      if (firstEnc) {
        applyEncounterToForm(firstEnc);
      } else {
        setSelectedEncounterId("");
        setVisitDate("");
        setSummaryText("");
        setGuidanceText("");
        setSummaryStatus("DRAFT");
      }
      setPlanName(data.planDraft?.name || "");
      setStartDate(data.planDraft?.startDate || "");
      setEndDate(data.planDraft?.endDate || "");
      setNextVersion(data.planDraft?.nextVersion || 1);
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
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadWorkspace();
    });
    return () => {
      active = false;
    };
  }, [loadWorkspace]);

  async function handleCreateEncounter() {
    if (creatingVisit) return;
    setCreatingVisit(true);
    setErrorMsg("");
    setBannerMsg("");
    setSummaryError("");
    try {
      const res = await doctorCareApi.createEncounter();
      setWorkspace((prev) => (prev ? { ...prev, encounters: res.encounters } : prev));
      applyEncounterToForm(res.encounters.find((e) => e.id === res.encounterId) || res.encounters[0]);
      setBannerMsg("Đã tạo lần khám hôm nay. Nhập tóm tắt rồi lưu nháp hoặc duyệt.");
    } catch (err) {
      setErrorMsg(err?.message || "Không tạo được lần khám mới.");
    } finally {
      setCreatingVisit(false);
    }
  }

  function handleSelectEncounter(id) {
    const found = workspace?.encounters?.find((e) => e.id === id);
    if (found) {
      applyEncounterToForm(found);
      setSummaryError("");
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
      if (err?.fieldErrors?.summary) {
        setSummaryError(err.fieldErrors.summary);
      } else {
        setErrorMsg(err?.message || "Không thể lưu tóm tắt lần khám.");
      }
    } finally {
      setSummaryAction("");
    }
  }

  function handleAddItem() {
    setItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}-${prev.length + 1}`, content: "", timeOfDay: "Cả ngày" },
    ]);
    setPlanError("");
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
    setPlanError("");
  }

  async function handleSavePlan(publish) {
    if (planAction) return;
    setPlanError("");
    setNameError("");
    setDateError("");
    setItemErrors({});
    setBannerMsg("");

    // Kiểm tra ngày kết thúc ở cả lưu nháp lẫn ban hành (TC-3.3-02).
    let hasError = false;
    const summaryMessages = [];

    if (endDate && startDate && endDate < startDate) {
      const msg = "Ngày kết thúc không được trước ngày bắt đầu.";
      setDateError(msg);
      summaryMessages.push(msg);
      hasError = true;
    }

    if (publish) {
      if (!String(planName || "").trim()) {
        const msg = "Vui lòng nhập tên kế hoạch.";
        setNameError(msg);
        summaryMessages.push(msg);
        hasError = true;
      }
      if (!startDate) {
        summaryMessages.push("Vui lòng chọn ngày bắt đầu.");
        hasError = true;
      }
      if (items.length === 0) {
        summaryMessages.push("Kế hoạch cần ít nhất 1 hạng mục chăm sóc.");
        hasError = true;
      } else {
        const nextErrs = {};
        for (const it of items) {
          if (!String(it.content || "").trim()) {
            nextErrs[it.id] = "Không được để trống hạng mục.";
          }
        }
        if (Object.keys(nextErrs).length > 0) {
          setItemErrors(nextErrs);
          summaryMessages.push("Vui lòng nhập nội dung cho tất cả hạng mục chăm sóc.");
          hasError = true;
        }
      }
    }

    if (hasError) {
      if (summaryMessages.length > 0) {
        setPlanError(summaryMessages.join(" "));
      }
      return;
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
      setPlanName(res.planDraft.name);
      setStartDate(res.planDraft.startDate);
      setEndDate(res.planDraft.endDate);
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
        setPlanError(err.message || "Không được để trống hạng mục.");
      } else if (err?.fieldErrors && Object.keys(err.fieldErrors).length) {
        const fe = err.fieldErrors;
        if (fe.title) setNameError(fe.title);
        if (fe.endDate) setDateError(fe.endDate);
        const rest = [fe.title, fe.items, fe.endDate, fe.startDate, fe.visitId].filter(Boolean);
        setPlanError(rest.length ? rest.join(" ") : err?.message || "Không thể xử lý kế hoạch chăm sóc.");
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
          onRetry={loadWorkspace}
        />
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

  const isBusy = Boolean(summaryAction || planAction || creatingVisit);
  const selectedEncounter = (workspace?.encounters || []).find((e) => e.id === selectedEncounterId);
  const linkedVisitLabel = selectedEncounter ? viDate(selectedEncounter.visitDate) : "Chưa có lần khám";
  const hasEncounter = Boolean(selectedEncounter);

  return (
    <div className="dc-page">
      <div className="dc-head">
        <h1>Hồ sơ chuyên môn và lập kế hoạch</h1>
        <p>Duyệt tóm tắt sau khám và ban hành kế hoạch chăm sóc cho bệnh nhân được giao.</p>
      </div>

      {bannerMsg && (
        <div className="dc-banner" role="status">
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

      <section aria-label="Bệnh nhân đang thao tác" className="dc-context">
        <div className="dc-patient">
          <div className="dc-avatar">{initials}</div>
          <div style={{ minWidth: 0 }}>
            <div className="dc-patient__name">
              {patient?.code} · {patient?.fullName} · {patient?.birthYear}
            </div>
            <div className="dc-patient__meta">
              {patient?.department} · SĐT {patient?.phone} · Chỉ đọc
            </div>
          </div>
        </div>

        <div className="dc-encounter">
          <label htmlFor="ui08-encounter-select">Lần khám</label>
          <div className="dc-encounter__row">
            <select
              id="ui08-encounter-select"
              className="dc-select"
              style={{ width: "auto", minWidth: "185px" }}
              value={selectedEncounterId}
              disabled={isBusy || !hasEncounter}
              onChange={(e) => handleSelectEncounter(e.target.value)}
            >
              {!hasEncounter && <option value="">Chưa có lần khám</option>}
              {(workspace?.encounters || []).map((enc) => (
                <option key={enc.id} value={enc.id}>
                  {enc.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="dc-btn dc-btn--accent-outline"
              onClick={handleCreateEncounter}
              disabled={isBusy}
            >
              <Icon name="plus" size={16} />
              {creatingVisit ? "Đang tạo..." : "Lần khám mới"}
            </button>
          </div>
        </div>
      </section>

      <div className="dc-grid">
        <div className="dc-main">
          <section className="dc-card">
            <div className="dc-card__head">
              <div>
                <h2>Tóm tắt lần khám</h2>
                <div className="dc-card__sub">
                  {summaryStatus === "APPROVED"
                    ? "Bản tóm tắt đã duyệt và hiển thị cho bệnh nhân."
                    : "Bản nháp chưa hiển thị cho bệnh nhân."}
                </div>
              </div>
              <span className={`dc-pill ${summaryStatus === "APPROVED" ? "dc-pill--success" : "dc-pill--warn"}`}>
                • {summaryStatus === "APPROVED" ? "Đã duyệt" : "Bản nháp"}
              </span>
            </div>

            <div className="dc-row-2">
              <div className="dc-field">
                <label htmlFor="ui08-visit-date">Ngày khám</label>
                <input
                  id="ui08-visit-date"
                  type="date"
                  className="dc-input"
                  value={visitDate}
                  readOnly
                  aria-readonly="true"
                />
              </div>

              <div className="dc-field">
                <label htmlFor="ui08-doctor">
                  Bác sĩ <Icon name="lock" size={13} />
                </label>
                <input
                  id="ui08-doctor"
                  type="text"
                  className="dc-input"
                  readOnly
                  value={doctorDisplay}
                />
              </div>
            </div>

            <div className="dc-field">
              <label htmlFor="ui08-summary">Tóm tắt</label>
              <textarea
                id="ui08-summary"
                rows={3}
                className={`dc-textarea ${summaryError ? "dc-textarea--error" : ""}`}
                value={summaryText}
                disabled={isBusy}
                aria-invalid={Boolean(summaryError)}
                aria-describedby={summaryError ? "ui08-summary-error" : undefined}
                onChange={(e) => {
                  setSummaryText(e.target.value);
                  setSummaryError("");
                }}
              />
              {summaryError && (
                <span id="ui08-summary-error" role="alert" className="dc-error ui-field__error">
                  {summaryError}
                </span>
              )}
            </div>

            <div className="dc-field">
              <label htmlFor="ui08-guidance">Hướng dẫn và đề xuất tái khám</label>
              <textarea
                id="ui08-guidance"
                rows={2}
                className="dc-textarea"
                value={guidanceText}
                disabled={isBusy}
                onChange={(e) => setGuidanceText(e.target.value)}
              />
            </div>

            <div className="dc-actions">
              <button
                type="button"
                className="dc-btn dc-btn--secondary"
                disabled={isBusy}
                onClick={() => handleSaveSummary(false)}
              >
                {summaryAction === "draft" ? "Đang lưu..." : "Lưu nháp"}
              </button>

              <button
                type="button"
                className="dc-btn dc-btn--primary"
                disabled={isBusy}
                onClick={() => handleSaveSummary(true)}
              >
                <Icon name="check" size={16} />
                {summaryAction === "approve" ? "Đang duyệt..." : "Duyệt tóm tắt"}
              </button>
            </div>
          </section>

          <section className="dc-card">
            <div className="dc-card__head">
              <div>
                <h2>Kế hoạch chăm sóc</h2>
                <div className="dc-card__sub">Sửa kế hoạch đã ban hành sẽ tạo phiên bản mới.</div>
              </div>
              <span className="dc-pill dc-pill--neutral">
                • Phiên bản {nextVersion} · Nháp
              </span>
            </div>

            <div className="dc-field">
              <label htmlFor="ui08-plan-name">Tên kế hoạch</label>
              <input
                id="ui08-plan-name"
                type="text"
                maxLength={200}
                className={`dc-input ${nameError ? "dc-input--error" : ""}`}
                value={planName}
                disabled={isBusy}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? "ui08-plan-name-error" : undefined}
                onChange={(e) => {
                  setPlanName(e.target.value);
                  setNameError("");
                  setPlanError("");
                }}
              />
              {nameError && (
                <span id="ui08-plan-name-error" role="alert" className="dc-error ui-field__error">
                  {nameError}
                </span>
              )}
            </div>

            <div className="dc-row-3">
              <div className="dc-field">
                <label htmlFor="ui08-start-date">Ngày bắt đầu</label>
                <input
                  id="ui08-start-date"
                  type="date"
                  className="dc-input"
                  value={startDate}
                  disabled={isBusy}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDateError("");
                    setPlanError("");
                  }}
                />
              </div>

              <div className="dc-field">
                <label htmlFor="ui08-end-date">Ngày kết thúc</label>
                <input
                  id="ui08-end-date"
                  type="date"
                  className={`dc-input ${dateError ? "dc-input--error" : ""}`}
                  value={endDate}
                  disabled={isBusy}
                  aria-invalid={Boolean(dateError)}
                  aria-describedby={dateError ? "ui08-end-date-error" : undefined}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setDateError("");
                    setPlanError("");
                  }}
                />
                {dateError && (
                  <span id="ui08-end-date-error" role="alert" className="dc-error ui-field__error">
                    {dateError}
                  </span>
                )}
              </div>

              <div className="dc-field">
                <label htmlFor="ui08-linked-visit">
                  Lần khám liên quan <Icon name="lock" size={13} />
                </label>
                <input
                  id="ui08-linked-visit"
                  type="text"
                  className="dc-input"
                  readOnly
                  value={linkedVisitLabel}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                <span style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink)" }}>
                  Hạng mục chăm sóc
                </span>
                <button
                  type="button"
                  className="dc-btn dc-btn--link"
                  disabled={isBusy}
                  onClick={handleAddItem}
                >
                  <Icon name="plus" size={15} /> Thêm hạng mục
                </button>
              </div>

              {items.length > 0 && (
                <div className="dc-items-head">
                  <span />
                  <span>Nội dung</span>
                  <span>Thời điểm</span>
                  <span />
                </div>
              )}

              {items.map((it, idx) => {
                const errText = itemErrors[it.id];
                return (
                  <div key={it.id} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div className="dc-item-row">
                      <span className="dc-item-num">{idx + 1}</span>
                      <input
                        type="text"
                        className={`dc-input ${errText ? "dc-input--error" : ""}`}
                        style={{ height: "38px", fontSize: "13px" }}
                        placeholder="Nhập nội dung hạng mục..."
                        aria-label={`Nội dung hạng mục ${idx + 1}`}
                        aria-invalid={Boolean(errText)}
                        value={it.content}
                        disabled={isBusy}
                        onChange={(e) => handleItemChange(it.id, "content", e.target.value)}
                      />
                      <select
                        className="dc-select dc-item-slot"
                        style={{ height: "38px", padding: "0 8px", fontSize: "13px" }}
                        aria-label={`Thời điểm hạng mục ${idx + 1}`}
                        value={it.timeOfDay}
                        disabled={isBusy}
                        onChange={(e) => handleItemChange(it.id, "timeOfDay", e.target.value)}
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="dc-item-remove"
                        aria-label={`Xóa hạng mục ${idx + 1}`}
                        disabled={isBusy}
                        onClick={() => handleRemoveItem(it.id)}
                      >
                        <Icon name="x" size={15} />
                      </button>
                    </div>
                    {errText && (
                      <div role="alert" className="dc-error dc-item-error ui-field__error">
                        {errText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {planError && (
              <div role="alert" className="dc-error ui-field__error" style={{ fontSize: "12.5px" }}>
                {planError}
              </div>
            )}

            <div className="dc-plan-foot">
              <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                {nextVersion <= 1
                  ? "Ban hành sẽ tạo Phiên bản 1 và hiển thị ngay cho bệnh nhân."
                  : `Ban hành sẽ tạo Phiên bản ${nextVersion}; phiên bản ${nextVersion - 1} vẫn được lưu trong lịch sử.`}
              </span>
              <div className="dc-actions">
                <button
                  type="button"
                  className="dc-btn dc-btn--secondary"
                  disabled={isBusy}
                  onClick={() => handleSavePlan(false)}
                >
                  {planAction === "draft" ? "Đang lưu..." : "Lưu nháp"}
                </button>
                <button
                  type="button"
                  className="dc-btn dc-btn--primary"
                  disabled={isBusy}
                  onClick={() => handleSavePlan(true)}
                >
                  <Icon name="send" size={16} />
                  {planAction === "publish" ? "Đang ban hành..." : "Ban hành kế hoạch"}
                </button>
              </div>
            </div>
          </section>
        </div>

        <aside className="dc-card">
          <h2 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "var(--ink)" }}>
            Lịch sử và ghi nhận
          </h2>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="dc-side-label">PHIÊN BẢN KẾ HOẠCH</div>
            {planVersions.length === 0 ? (
              <StateBlock
                status="empty"
                emptyTitle="Chưa có phiên bản ban hành"
                emptyDescription="Khi bạn ban hành kế hoạch chăm sóc, lịch sử các phiên bản sẽ hiện tại đây."
              />
            ) : (
              planVersions.map((ver) => (
                <div key={ver.id} className="dc-version-item">
                  <div>
                    <div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink)" }}>
                      {ver.title}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--muted)", marginTop: "2px" }}>
                      {ver.meta}
                    </div>
                  </div>
                  <span className={`dc-pill ${ver.status === "ACTIVE" ? "dc-pill--success" : "dc-pill--neutral"}`}>
                    • {ver.statusLabel}
                  </span>
                </div>
              ))
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="dc-side-label">GHI NHẬN CỦA BỆNH NHÂN</div>
            {patientLogs.length === 0 ? (
              <StateBlock
                status="empty"
                emptyTitle="Chưa có ghi nhận thực hiện"
                emptyDescription="Tiến độ bệnh nhân tự đánh dấu theo ngày sẽ hiển thị tại đây."
              />
            ) : (
              patientLogs.map((log) => (
                <div key={log.id} className="dc-log-item">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink)" }}>
                      {log.title}
                    </span>
                    <span className="dc-pill dc-pill--info" style={{ fontSize: "11px" }}>
                      • Bệnh nhân tự ghi
                    </span>
                  </div>
                  {log.note && (
                    <div style={{ fontSize: "12px", color: "var(--muted)", fontStyle: "italic" }}>
                      {log.note}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="dc-note">
            <Icon name="info" size={16} />
            <span>Ghi nhận do bệnh nhân tự khai, không phải kết luận về việc tuân thủ điều trị.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
