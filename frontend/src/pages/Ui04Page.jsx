import { useCallback, useEffect, useRef, useState } from "react";
import { patientCarePlanApi } from "../api";
import { todayIso } from "../api/viFormat";
import { StateBlock } from "../components/StateBlock";
import { Icon } from "./aptIcons";

const MAX_NOTE = 1000;

function formatShortDayMonth(isoDate) {
  const parts = String(isoDate || "").split("-");
  if (parts.length !== 3) return "28/10";
  return `${parts[2]}/${parts[1]}`;
}

export const Ui04Page = () => {
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [selectedDate, setSelectedDate] = useState("2026-10-28");
  const [completedIds, setCompletedIds] = useState([]);
  const [difficultyNote, setDifficultyNote] = useState("");
  const [updatedAtLabel, setUpdatedAtLabel] = useState("07:45 · 28/10/2026");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [noteError, setNoteError] = useState("");
  const [bannerMsg, setBannerMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [isWide, setIsWide] = useState(() => (typeof window !== "undefined" ? window.innerWidth >= 960 : true));
  const dirtyRef = useRef(false);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    function handleResize() { setIsWide(window.innerWidth >= 960); }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const mergePlanHistory = useCallback((planId, freshHistory) => {
    if (!Array.isArray(freshHistory)) return;
    setPlans((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        const oldVersionHistory = (p.history || []).filter((h) => h.planId && h.planId !== planId);
        const merged = [...freshHistory, ...oldVersionHistory].sort((a, b) =>
          String(b.dateIso).localeCompare(String(a.dateIso))
        );
        return { ...p, history: merged };
      })
    );
  }, []);

  const revalidateDay = useCallback(
    async (targetPlanId, targetDate, seq) => {
      if (!targetPlanId || !targetDate) return;
      try {
        const fresh = await patientCarePlanApi.refreshPlanProgress(targetPlanId, targetDate);
        if (!fresh || reqSeqRef.current !== seq) return;
        if (fresh.history) mergePlanHistory(targetPlanId, fresh.history);
        if (!dirtyRef.current) {
          setCompletedIds(fresh.completedIds);
          setDifficultyNote(fresh.difficultyNote);
          setUpdatedAtLabel(fresh.updatedAtLabel);
        }
      } catch {
        // Giữ dữ liệu cache đang hiển thị nếu làm mới nền lỗi tạm thời.
      }
    },
    [mergePlanHistory]
  );

  const fetchPlanState = useCallback(async (planId, dateIso) => {
    const seq = ++reqSeqRef.current;
    dirtyRef.current = false;
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await patientCarePlanApi.getCarePlanData(planId, dateIso);
      if (reqSeqRef.current !== seq) return;
      setPlans(Array.isArray(data.plans) ? data.plans : []);
      if (data.selectedPlanId) setSelectedPlanId(data.selectedPlanId);
      if (data.selectedDate) setSelectedDate(data.selectedDate);
      setCompletedIds(Array.isArray(data.completedIds) ? data.completedIds : []);
      setDifficultyNote(data.difficultyNote || "");
      if (data.updatedAtLabel) setUpdatedAtLabel(data.updatedAtLabel);
    } catch (err) {
      if (reqSeqRef.current !== seq) return;
      setErrorMsg(err?.message || "Không thể tải kế hoạch chăm sóc.");
    } finally {
      if (reqSeqRef.current === seq) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) fetchPlanState("", "");
    });
    return () => {
      active = false;
    };
  }, [fetchPlanState]);

  const activePlan = plans.find((p) => p.id === selectedPlanId) || plans[0] || null;
  const items = Array.isArray(activePlan?.items) ? activePlan.items : [];
  const history = Array.isArray(activePlan?.history) ? activePlan.history : [];
  const isReadOnly = Boolean(activePlan && activePlan.status !== "ACTIVE");
  const today = todayIso();
  const minDate = activePlan?.startDate || "";
  const maxDate = activePlan?.endDate && activePlan.endDate < today ? activePlan.endDate : today;

  // Khi quay lại tab từ tab/thiết bị khác, tự đồng bộ lại ghi nhận ngày đang mở nếu chưa sửa nháp (M1).
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState !== "visible") return;
      if (saving || loading || dirtyRef.current || !activePlan?.id || !selectedDate) return;
      revalidateDay(activePlan.id, selectedDate, ++reqSeqRef.current);
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [activePlan?.id, loading, revalidateDay, saving, selectedDate]);

  function applyDayOrFetch(targetPlanId, nextDate) {
    dirtyRef.current = false;
    const cached = patientCarePlanApi.getCachedDayState(targetPlanId, nextDate);
    if (cached) {
      const seq = ++reqSeqRef.current;
      setSelectedPlanId(targetPlanId);
      setSelectedDate(nextDate);
      setCompletedIds(cached.completedIds);
      setDifficultyNote(cached.difficultyNote);
      setUpdatedAtLabel(cached.updatedAtLabel);
      setErrorMsg("");
      // Hiển thị ngay từ cache rồi làm mới tiến độ của kế hoạch này ở nền để tránh đè dữ liệu giữa nhiều tab.
      revalidateDay(targetPlanId, nextDate, seq);
      return;
    }
    setSelectedPlanId(targetPlanId);
    setSelectedDate(nextDate);
    fetchPlanState(targetPlanId, nextDate);
  }

  function handlePlanChange(nextPlanId) {
    setBannerMsg("");
    setNoteError("");
    const target = plans.find((p) => p.id === nextPlanId);
    const nextDate = target?.defaultDate || selectedDate;
    applyDayOrFetch(nextPlanId, nextDate);
  }

  function handleDateChange(nextDate) {
    if (!nextDate) return;
    let bounded = nextDate;
    if (minDate && bounded < minDate) bounded = minDate;
    if (maxDate && bounded > maxDate) bounded = maxDate;
    setBannerMsg("");
    setNoteError("");
    if (activePlan?.id) {
      applyDayOrFetch(activePlan.id, bounded);
    } else {
      setSelectedDate(bounded);
    }
  }

  function handleStepDate(delta) {
    if (saving || loading) return;
    const candidate = patientCarePlanApi.shiftDate(selectedDate, delta);
    if (delta < 0 && minDate && candidate < minDate) return;
    if (delta > 0 && maxDate && candidate > maxDate) return;
    handleDateChange(candidate);
  }

  function handleHistorySelect(entry) {
    if (saving || loading || !entry) return;
    setBannerMsg("");
    setNoteError("");
    // Mục lịch sử thuộc phiên bản khác thì mở đúng phiên bản đó.
    const owner = entry.planId
      ? plans.find((p) => p.id === entry.planId)
      : entry.isOldVersion
        ? plans.find((p) => p.versionLabel === "Phiên bản 1")
        : null;
    if (owner && owner.id !== activePlan?.id) {
      applyDayOrFetch(owner.id, entry.dateIso);
      return;
    }
    handleDateChange(entry.dateIso);
  }

  function handleToggleItem(itemId) {
    if (saving || isReadOnly) return;
    dirtyRef.current = true;
    setBannerMsg("");
    setCompletedIds((prev) => (prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]));
  }

  async function handleSaveLog(e) {
    e.preventDefault();
    if (saving || !activePlan || isReadOnly) return;
    if (difficultyNote.length > MAX_NOTE) {
      setNoteError(`Ghi chú tối đa ${MAX_NOTE} ký tự.`);
      return;
    }
    const hadHistoryOnDay = history.some((h) => h.dateIso === selectedDate && (!h.planId || h.planId === activePlan.id));
    if (!hadHistoryOnDay && completedIds.length === 0 && !difficultyNote.trim()) {
      setNoteError("Vui lòng đánh dấu ít nhất một hạng mục đã làm hoặc nhập ghi chú khó khăn.");
      return;
    }
    setSaving(true);
    setErrorMsg("");
    setNoteError("");
    setBannerMsg("");
    try {
      const res = await patientCarePlanApi.saveDailyCareLog({ planId: activePlan.id, dateIso: selectedDate, completedIds, difficultyNote });
      dirtyRef.current = false;
      setCompletedIds(res.completedIds);
      setDifficultyNote(res.difficultyNote);
      setUpdatedAtLabel(res.updatedAtLabel);
      mergePlanHistory(activePlan.id, res.history);
      setBannerMsg(res.message);
    } catch (err) {
      if (err?.fieldErrors?.note) {
        setNoteError(err.fieldErrors.note);
      } else {
        setErrorMsg(err?.message || "Không thể lưu ghi nhận thực hiện kế hoạch.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading && plans.length === 0) {
    return <div style={{ padding: "24px 0" }}><StateBlock status="loading" loadingMessage="Đang tải kế hoạch chăm sóc và nhật ký ghi nhận..." /></div>;
  }

  if (errorMsg && plans.length === 0) {
    return (
      <div style={{ padding: "24px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
        <StateBlock status="error" errorTitle="Không thể tải kế hoạch chăm sóc" errorMessage={errorMsg} />
        <div><button type="button" onClick={() => fetchPlanState(selectedPlanId, selectedDate)} style={{ padding: "9px 16px", borderRadius: "var(--radius-btn, 10px)", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontWeight: 600, cursor: "pointer" }}>Thử lại</button></div>
      </div>
    );
  }

  if (!activePlan) {
    return <div style={{ padding: "24px 0" }}><StateBlock status="empty" emptyTitle="Chưa có kế hoạch chăm sóc" emptyDescription="Kế hoạch chăm sóc sau khám do bác sĩ ban hành sẽ hiển thị tại đây." /></div>;
  }

  const validCompletedCount = items.filter((it) => completedIds.includes(it.id)).length;
  const totalCount = items.length;
  const pct = totalCount > 0 ? Math.round((validCompletedCount / totalCount) * 100) : 0;
  const dayChipLabel = patientCarePlanApi.formatDayLabel(selectedDate);
  const shortDm = formatShortDayMonth(selectedDate);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "100%", boxSizing: "border-box" }}>
      <div>
        <h1 style={{ margin: "0 0 4px", fontSize: "26px", fontWeight: 700, color: "var(--ink, #1a2e2b)", lineHeight: 1.25 }}>Kế hoạch chăm sóc</h1>
        <p style={{ margin: 0, fontSize: "13.5px", color: "var(--muted, #4a5e5b)" }}>Hạng mục do bác sĩ ban hành. Bạn đánh dấu việc đã làm theo từng ngày và ghi lại khó khăn nếu có.</p>
      </div>

      {bannerMsg && <div role="status" style={{ padding: "12px 16px", borderRadius: "10px", background: "var(--accent-soft, #e3f2ef)", border: "1px solid var(--line, #dce4e2)", color: "var(--accent, #0f766e)", fontSize: "13.5px", fontWeight: 600 }}>{bannerMsg}</div>}
      {errorMsg && (
        <StateBlock
          status="error"
          errorTitle="Thông báo lỗi"
          errorMessage={errorMsg}
          onRetry={() => fetchPlanState("", "")}
        />
      )}

      <section style={{ background: "#ffffff", border: "1px solid var(--line, #dce4e2)", borderRadius: "var(--radius, 14px)", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Kế hoạch</div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
          <select id="ui04-plan-select" value={activePlan.id} disabled={saving || loading} onChange={(e) => handlePlanChange(e.target.value)} style={{ height: "40px", minWidth: "240px", flex: "0 1 320px", padding: "0 12px", borderRadius: "10px", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontSize: "13.5px", fontWeight: 600 }}>
            {plans.map((p) => (<option key={p.id} value={p.id}>{p.name} · {p.versionLabel}</option>))}
          </select>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "5px 12px",
              borderRadius: "999px",
              background: isReadOnly ? "var(--neutral-soft, #eef2f1)" : "var(--success-soft, #e7f5ec)",
              color: isReadOnly ? "var(--neutral, #4b5563)" : "var(--success, #15803d)",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: isReadOnly ? "var(--neutral, #4b5563)" : "var(--success, #15803d)" }} />
            {activePlan.statusLabel}
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px", paddingTop: "12px", borderTop: "1px solid var(--line, #dce4e2)" }}>
          <div><div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Bác sĩ phụ trách</div><div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "3px" }}>{activePlan.doctorName}</div></div>
          <div><div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Thời gian</div><div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "3px" }}>{activePlan.dateRangeLabel}</div></div>
          <div><div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Ban hành</div><div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "3px" }}>{activePlan.publishedLabel}</div></div>
          <div><div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Lần khám liên quan</div><div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "3px" }}>{activePlan.linkedVisitLabel}</div></div>
        </div>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: isWide ? "minmax(0, 1.6fr) minmax(0, 1fr)" : "minmax(0, 1fr)", gap: "18px", alignItems: "start" }}>
        <form onSubmit={handleSaveLog} style={{ background: "#ffffff", border: "1px solid var(--line, #dce4e2)", borderRadius: "var(--radius, 14px)", padding: "20px", display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <h2 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Ghi nhận theo ngày</h2>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
              <button
                type="button"
                aria-label="Ngày trước"
                disabled={saving || loading || Boolean(minDate && selectedDate <= minDate)}
                onClick={() => handleStepDate(-1)}
                style={{ width: "34px", height: "34px", borderRadius: "8px", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontWeight: 700, cursor: saving || (minDate && selectedDate <= minDate) ? "not-allowed" : "pointer", opacity: minDate && selectedDate <= minDate ? 0.45 : 1 }}
              >
                ‹
              </button>
              <label
                htmlFor="ui04-date-input"
                style={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  height: "36px",
                  padding: "0 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--line-strong, #c2d4ce)",
                  background: "#ffffff",
                  color: "var(--ink, #1a2e2b)",
                  fontSize: "13.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  overflow: "hidden",
                }}
              >
                <Icon name="calendar" size={15} />
                <span>{dayChipLabel}</span>
                <input
                  id="ui04-date-input"
                  type="date"
                  aria-label="Chọn ngày ghi nhận"
                  value={selectedDate}
                  min={minDate || undefined}
                  max={maxDate || undefined}
                  disabled={saving || loading}
                  onChange={(e) => handleDateChange(e.target.value)}
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    opacity: 0,
                    cursor: "pointer",
                  }}
                />
              </label>
              <button
                type="button"
                aria-label="Ngày kế tiếp"
                disabled={saving || loading || Boolean(maxDate && selectedDate >= maxDate)}
                onClick={() => handleStepDate(1)}
                style={{ width: "34px", height: "34px", borderRadius: "8px", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontWeight: 700, cursor: saving || (maxDate && selectedDate >= maxDate) ? "not-allowed" : "pointer", opacity: maxDate && selectedDate >= maxDate ? 0.45 : 1 }}
              >
                ›
              </button>
            </div>
          </div>

          {isReadOnly && (
            <div
              role="note"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 12px",
                borderRadius: "10px",
                background: "var(--bg-soft, #f7faf9)",
                border: "1px solid var(--line, #dce4e2)",
                fontSize: "13px",
                color: "var(--muted, #4a5e5b)",
              }}
            >
              <Icon name="lock" size={16} />
              <span>Phiên bản này đã được thay thế, chỉ xem lại được lịch sử và không thể chỉnh sửa.</span>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Hạng mục chăm sóc</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>
                <Icon name="lock" size={13} /> Nội dung do bác sĩ chỉ định
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {items.map((item, idx) => {
                const checked = completedIds.includes(item.id);
                return (
                  <label key={item.id} style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", padding: "12px 4px", borderTop: idx === 0 ? "1px solid var(--line, #dce4e2)" : "none", borderBottom: "1px solid var(--line, #dce4e2)", cursor: saving || isReadOnly ? "default" : "pointer" }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", minWidth: 0 }}>
                      <input type="checkbox" checked={checked} disabled={saving || isReadOnly} onChange={() => handleToggleItem(item.id)} style={{ width: "22px", height: "22px", marginTop: "1px", accentColor: "var(--accent, #0f766e)", flexShrink: 0, cursor: saving || isReadOnly ? "default" : "pointer" }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: "15px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>{item.title}</div>
                        <div style={{ fontSize: "13.5px", color: "var(--muted, #4a5e5b)", marginTop: "2px" }}>{item.instruction}</div>
                      </div>
                    </div>
                    <span style={{ fontSize: "13.5px", color: "var(--muted, #4a5e5b)", flexShrink: 0 }}>{item.timeLabel}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
              <label htmlFor="ui04-difficulty-note" style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Khó khăn khi thực hiện (không bắt buộc)</label>
              <span style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }} aria-live="polite">{difficultyNote.length}/{MAX_NOTE}</span>
            </div>
            <textarea
              id="ui04-difficulty-note"
              rows={3}
              maxLength={MAX_NOTE}
              placeholder="Ghi lại khó khăn khi thực hiện nếu có..."
              value={difficultyNote}
              disabled={saving || isReadOnly}
              aria-invalid={Boolean(noteError)}
              onChange={(e) => {
                dirtyRef.current = true;
                setDifficultyNote(e.target.value.slice(0, MAX_NOTE));
                setNoteError("");
                setBannerMsg("");
              }}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "10px",
                border: noteError ? "1px solid var(--danger, #b91c1c)" : "1px solid var(--line-strong, #c2d4ce)",
                background: isReadOnly ? "var(--bg, #f4f7f6)" : "#ffffff",
                color: "var(--ink, #1a2e2b)",
                fontSize: "13.5px",
                lineHeight: 1.5,
                resize: "vertical",
                boxSizing: "border-box",
              }}
            />
            {noteError && <div role="alert" className="ui-field__error" style={{ fontSize: "12px", color: "var(--danger, #b91c1c)" }}>{noteError}</div>}
            <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Ghi chú giúp bác sĩ tham khảo, không thay đổi hạng mục đã chỉ định.</div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", paddingTop: "12px", borderTop: "1px solid var(--line, #dce4e2)" }}>
            <div>
              <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Cập nhật lần cuối: {updatedAtLabel}</div>
              <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)", marginTop: "2px" }}>Ghi nhận cho ngày {shortDm} · {activePlan.versionLabel}</div>
            </div>
            {!isReadOnly && (
              <button type="submit" disabled={saving} style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "9px 16px", borderRadius: "var(--radius-btn, 10px)", border: "none", background: "var(--accent, #0f766e)", color: "var(--accent-ink, #ffffff)", fontSize: "13.5px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.65 : 1 }}>
                <Icon name="check" size={16} />
                {saving ? "Đang lưu..." : "Lưu ghi nhận"}
              </button>
            )}
          </div>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", minWidth: 0 }}>
          <section style={{ background: "var(--accent-soft, #e3f2ef)", border: "1px solid #cce5de", borderRadius: "var(--radius, 14px)", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--accent, #0f766e)" }}>Ngày {shortDm} của bạn</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "26px", fontWeight: 800, color: "var(--accent, #0f766e)" }}>{validCompletedCount}/{totalCount}</span>
              <span style={{ fontSize: "12.5px", color: "#274e46" }}>hạng mục đã đánh dấu</span>
            </div>
            <div style={{ width: "100%", height: "6px", borderRadius: "999px", background: "#cde3dd", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, height: "100%", borderRadius: "999px", background: "var(--accent, #0f766e)", transition: "width 0.2s ease" }} />
            </div>
            <div style={{ fontSize: "12px", color: "#3d625a", lineHeight: 1.45 }}>Đánh dấu là thông tin bạn tự khai và không tự đóng kế hoạch.</div>
          </section>

          <aside style={{ background: "#ffffff", border: "1px solid var(--line, #dce4e2)", borderRadius: "var(--radius, 14px)", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div>
              <h2 style={{ margin: "0 0 2px", fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Lịch sử ghi nhận</h2>
              <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Chọn ngày để xem lại bản đã lưu.</div>
            </div>
            {history.length === 0 ? (
              <StateBlock status="empty" emptyTitle="Chưa có lịch sử ghi nhận" emptyDescription="Chọn hạng mục và bấm Lưu ghi nhận để tạo bản ghi đầu tiên." />
            ) : (
              <div style={{ display: "flex", flexDirection: "column" }}>
                {history.map((entry, idx) => {
                  const isCurrent = entry.dateIso === selectedDate && (!entry.planId || entry.planId === activePlan.id);
                  return (
                    <button key={entry.id} type="button" disabled={saving} onClick={() => handleHistorySelect(entry)} style={{ textAlign: "left", padding: "11px 6px", border: "none", borderTop: idx === 0 ? "none" : "1px solid var(--line, #dce4e2)", background: isCurrent ? "var(--accent-soft, #e3f2ef)" : "transparent", borderRadius: isCurrent ? "8px" : "0px", cursor: saving ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>{entry.dateLabel}</span>
                          {entry.isOldVersion && <span style={{ padding: "1px 7px", borderRadius: "999px", background: "#eef2f6", color: "#475569", fontSize: "11px", fontWeight: 600 }}>• Bản cũ</span>}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)", marginTop: "2px" }}>{entry.completedCount}/{entry.totalCount} hạng mục · {entry.versionSubLabel}</div>
                      </div>
                      <span style={{ fontSize: "14px", color: "var(--muted, #4a5e5b)", flexShrink: 0 }}>›</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div style={{ paddingTop: "10px", borderTop: "1px solid var(--line, #dce4e2)", fontSize: "11.5px", color: "var(--muted, #4a5e5b)", lineHeight: 1.45 }}>↻ Khi bác sĩ sửa kế hoạch, phiên bản mới được tạo; ghi nhận cũ vẫn giữ theo phiên bản cũ.</div>
          </aside>
        </div>
      </div>
    </div>
  );
};
