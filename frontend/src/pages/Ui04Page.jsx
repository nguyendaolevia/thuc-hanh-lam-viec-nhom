import { useCallback, useEffect, useState } from "react";
import { patientCarePlanApi } from "../api";
import { StateBlock } from "../components/StateBlock";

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
  const [updatedAtLabel, setUpdatedAtLabel] = useState("07:45 Â· 28/10/2026");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [bannerMsg, setBannerMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [isWide, setIsWide] = useState(() => (typeof window !== "undefined" ? window.innerWidth >= 960 : true));

  useEffect(() => {
    function handleResize() { setIsWide(window.innerWidth >= 960); }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const fetchPlanState = useCallback(async (planId, dateIso) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await patientCarePlanApi.getCarePlanData(planId, dateIso);
      setPlans(Array.isArray(data.plans) ? data.plans : []);
      if (data.selectedPlanId) setSelectedPlanId(data.selectedPlanId);
      if (data.selectedDate) setSelectedDate(data.selectedDate);
      setCompletedIds(Array.isArray(data.completedIds) ? data.completedIds : []);
      setDifficultyNote(data.difficultyNote || "");
      if (data.updatedAtLabel) setUpdatedAtLabel(data.updatedAtLabel);
    } catch (err) {
      setErrorMsg(err?.message || "KhÃ´ng thá»ƒ táº£i káº¿ hoáº¡ch chÄƒm sÃ³c.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPlanState("", ""); }, [fetchPlanState]);

  const activePlan = plans.find((p) => p.id === selectedPlanId) || plans[0] || null;
  const items = Array.isArray(activePlan?.items) ? activePlan.items : [];
  const history = Array.isArray(activePlan?.history) ? activePlan.history : [];

  function handlePlanChange(nextPlanId) {
    setBannerMsg("");
    const target = plans.find((p) => p.id === nextPlanId);
    const nextDate = target?.defaultDate || selectedDate;
    setSelectedPlanId(nextPlanId);
    fetchPlanState(nextPlanId, nextDate);
  }

  function handleDateChange(nextDate) {
    if (!nextDate) return;
    setBannerMsg("");
    setSelectedDate(nextDate);
    if (activePlan?.id) fetchPlanState(activePlan.id, nextDate);
  }

  function handleStepDate(delta) {
    if (saving || loading) return;
    handleDateChange(patientCarePlanApi.shiftDate(selectedDate, delta));
  }

  function handleHistorySelect(entry) {
    if (saving || loading || !entry) return;
    setBannerMsg("");
    if (entry.isOldVersion) {
      const v1 = plans.find((p) => p.versionLabel === "PhiÃªn báº£n 1");
      if (v1) { setSelectedPlanId(v1.id); setSelectedDate(entry.dateIso); fetchPlanState(v1.id, entry.dateIso); return; }
    }
    handleDateChange(entry.dateIso);
  }

  function handleToggleItem(itemId) {
    if (saving) return;
    setBannerMsg("");
    setCompletedIds((prev) => (prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]));
  }

  async function handleSaveLog(e) {
    e.preventDefault();
    if (saving || !activePlan) return;
    setSaving(true);
    setErrorMsg("");
    setBannerMsg("");
    try {
      const res = await patientCarePlanApi.saveDailyCareLog({ planId: activePlan.id, dateIso: selectedDate, completedIds, difficultyNote });
      setCompletedIds(res.completedIds);
      setDifficultyNote(res.difficultyNote);
      setUpdatedAtLabel(res.updatedAtLabel);
      setPlans((prev) => prev.map((p) => (p.id === activePlan.id ? { ...p, history: res.history } : p)));
      setBannerMsg(res.message);
    } catch (err) {
      setErrorMsg(err?.message || "KhÃ´ng thá»ƒ lÆ°u ghi nháº­n thá»±c hiá»‡n káº¿ hoáº¡ch.");
    } finally {
      setSaving(false);
    }
  }

  if (loading && plans.length === 0) {
    return <div style={{ padding: "24px 0" }}><StateBlock status="loading" loadingMessage="Äang táº£i káº¿ hoáº¡ch chÄƒm sÃ³c vÃ  nháº­t kÃ½ ghi nháº­n..." /></div>;
  }

  if (errorMsg && plans.length === 0) {
    return (
      <div style={{ padding: "24px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
        <StateBlock status="error" errorTitle="KhÃ´ng thá»ƒ táº£i káº¿ hoáº¡ch chÄƒm sÃ³c" errorMessage={errorMsg} />
        <div><button type="button" onClick={() => fetchPlanState(selectedPlanId, selectedDate)} style={{ padding: "9px 16px", borderRadius: "var(--radius-btn, 10px)", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontWeight: 600, cursor: "pointer" }}>Thá»­ láº¡i</button></div>
      </div>
    );
  }

  if (!activePlan) {
    return <div style={{ padding: "24px 0" }}><StateBlock status="empty" emptyTitle="ChÆ°a cÃ³ káº¿ hoáº¡ch chÄƒm sÃ³c" emptyMessage="Káº¿ hoáº¡ch chÄƒm sÃ³c sau khÃ¡m do bÃ¡c sÄ© ban hÃ nh sáº½ hiá»ƒn thá»‹ táº¡i Ä‘Ã¢y." /></div>;
  }

  const validCompletedCount = items.filter((it) => completedIds.includes(it.id)).length;
  const totalCount = items.length;
  const pct = totalCount > 0 ? Math.round((validCompletedCount / totalCount) * 100) : 0;
  const dayChipLabel = patientCarePlanApi.formatDayLabel(selectedDate);
  const shortDm = formatShortDayMonth(selectedDate);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "100%", boxSizing: "border-box" }}>
      <div>
        <h1 style={{ margin: "0 0 4px", fontSize: "26px", fontWeight: 700, color: "var(--ink, #1a2e2b)", lineHeight: 1.25 }}>Káº¿ hoáº¡ch chÄƒm sÃ³c</h1>
        <p style={{ margin: 0, fontSize: "13.5px", color: "var(--muted, #4a5e5b)" }}>Háº¡ng má»¥c do bÃ¡c sÄ© ban hÃ nh. Báº¡n Ä‘Ã¡nh dáº¥u viá»‡c Ä‘Ã£ lÃ m theo tá»«ng ngÃ y vÃ  ghi láº¡i khÃ³ khÄƒn náº¿u cÃ³.</p>
      </div>

      {bannerMsg && <div style={{ padding: "12px 16px", borderRadius: "10px", background: "var(--accent-soft, #e3f2ef)", border: "1px solid var(--line, #dce4e2)", color: "var(--accent, #0f766e)", fontSize: "13.5px", fontWeight: 600 }}>{bannerMsg}</div>}
      {errorMsg && <StateBlock status="error" errorTitle="ThÃ´ng bÃ¡o lá»—i" errorMessage={errorMsg} />}

      <section style={{ background: "#ffffff", border: "1px solid var(--line, #dce4e2)", borderRadius: "var(--radius, 14px)", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Káº¿ hoáº¡ch</div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
          <select id="ui04-plan-select" value={activePlan.id} disabled={saving || loading} onChange={(e) => handlePlanChange(e.target.value)} style={{ height: "40px", minWidth: "240px", flex: "0 1 320px", padding: "0 12px", borderRadius: "10px", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontSize: "13.5px", fontWeight: 600 }}>
            {plans.map((p) => (<option key={p.id} value={p.id}>{p.name} Â· {p.versionLabel}</option>))}
          </select>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "5px 12px", borderRadius: "999px", background: "#dcfce7", color: "#15803d", fontSize: "12px", fontWeight: 600 }}>
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#16a34a" }} />
            {activePlan.statusLabel}
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px", paddingTop: "12px", borderTop: "1px solid var(--line, #dce4e2)" }}>
          <div><div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>BÃ¡c sÄ© phá»¥ trÃ¡ch</div><div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "3px" }}>{activePlan.doctorName}</div></div>
          <div><div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Thá»i gian</div><div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "3px" }}>{activePlan.dateRangeLabel}</div></div>
          <div><div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Ban hÃ nh</div><div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "3px" }}>{activePlan.publishedLabel}</div></div>
          <div><div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Láº§n khÃ¡m liÃªn quan</div><div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "3px" }}>{activePlan.linkedVisitLabel}</div></div>
        </div>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: isWide ? "minmax(0, 1.6fr) minmax(0, 1fr)" : "minmax(0, 1fr)", gap: "18px", alignItems: "start" }}>
        <form onSubmit={handleSaveLog} style={{ background: "#ffffff", border: "1px solid var(--line, #dce4e2)", borderRadius: "var(--radius, 14px)", padding: "20px", display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <h2 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Ghi nháº­n theo ngÃ y</h2>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
              <button type="button" aria-label="NgÃ y trÆ°á»›c" disabled={saving || loading} onClick={() => handleStepDate(-1)} style={{ width: "34px", height: "34px", borderRadius: "8px", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>â€¹</button>
              <label htmlFor="ui04-date-input" style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "34px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontSize: "12.5px", fontWeight: 600, cursor: "pointer" }}>
                <span>{dayChipLabel}</span>
                <input id="ui04-date-input" type="date" value={selectedDate} disabled={saving || loading} onChange={(e) => handleDateChange(e.target.value)} style={{ border: "none", background: "transparent", color: "var(--muted, #4a5e5b)", fontSize: "12px", width: "118px" }} />
              </label>
              <button type="button" aria-label="NgÃ y káº¿ tiáº¿p" disabled={saving || loading} onClick={() => handleStepDate(1)} style={{ width: "34px", height: "34px", borderRadius: "8px", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>â€º</button>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Háº¡ng má»¥c chÄƒm sÃ³c</span>
              <span style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>ðŸ”’ Ná»™i dung do bÃ¡c sÄ© chá»‰ Ä‘á»‹nh</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {items.map((item, idx) => {
                const checked = completedIds.includes(item.id);
                return (
                  <label key={item.id} style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", padding: "12px 4px", borderTop: idx === 0 ? "1px solid var(--line, #dce4e2)" : "none", borderBottom: "1px solid var(--line, #dce4e2)", cursor: saving ? "not-allowed" : "pointer" }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", minWidth: 0 }}>
                      <input type="checkbox" checked={checked} disabled={saving} onChange={() => handleToggleItem(item.id)} style={{ width: "16px", height: "16px", marginTop: "3px", accentColor: "var(--accent, #0f766e)", flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>{item.title}</div>
                        <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)", marginTop: "2px" }}>{item.instruction}</div>
                      </div>
                    </div>
                    <span style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)", flexShrink: 0 }}>{item.timeLabel}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <label htmlFor="ui04-difficulty-note" style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>KhÃ³ khÄƒn khi thá»±c hiá»‡n (khÃ´ng báº¯t buá»™c)</label>
            <textarea id="ui04-difficulty-note" rows={3} placeholder="Ghi láº¡i khÃ³ khÄƒn khi thá»±c hiá»‡n náº¿u cÃ³..." value={difficultyNote} disabled={saving} onChange={(e) => { setDifficultyNote(e.target.value); setBannerMsg(""); }} style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid var(--line-strong, #c2d4ce)", background: "#ffffff", color: "var(--ink, #1a2e2b)", fontSize: "13px", lineHeight: 1.5, resize: "vertical", boxSizing: "border-box" }} />
            <div style={{ fontSize: "11.5px", color: "var(--muted, #4a5e5b)" }}>Ghi chÃº giÃºp bÃ¡c sÄ© tham kháº£o, khÃ´ng thay Ä‘á»•i háº¡ng má»¥c Ä‘Ã£ chá»‰ Ä‘á»‹nh.</div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", paddingTop: "12px", borderTop: "1px solid var(--line, #dce4e2)" }}>
            <div>
              <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Cáº­p nháº­t láº§n cuá»‘i: {updatedAtLabel}</div>
              <div style={{ fontSize: "11.5px", color: "var(--muted, #4a5e5b)", marginTop: "2px" }}>Ghi nháº­n cho ngÃ y {shortDm} Â· {activePlan.versionLabel}</div>
            </div>
            <button type="submit" disabled={saving} style={{ padding: "9px 16px", borderRadius: "var(--radius-btn, 10px)", border: "none", background: "var(--accent, #0f766e)", color: "var(--accent-ink, #ffffff)", fontSize: "13px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.65 : 1 }}>{saving ? "Äang lÆ°u..." : "âœ“ LÆ°u ghi nháº­n"}</button>
          </div>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", minWidth: 0 }}>
          <section style={{ background: "var(--accent-soft, #e3f2ef)", border: "1px solid #cce5de", borderRadius: "var(--radius, 14px)", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--accent, #0f766e)" }}>NgÃ y {shortDm} cá»§a báº¡n</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "26px", fontWeight: 800, color: "var(--accent, #0f766e)" }}>{validCompletedCount}/{totalCount}</span>
              <span style={{ fontSize: "12.5px", color: "#274e46" }}>háº¡ng má»¥c Ä‘Ã£ Ä‘Ã¡nh dáº¥u</span>
            </div>
            <div style={{ width: "100%", height: "6px", borderRadius: "999px", background: "#cde3dd", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, height: "100%", borderRadius: "999px", background: "var(--accent, #0f766e)", transition: "width 0.2s ease" }} />
            </div>
            <div style={{ fontSize: "12px", color: "#3d625a", lineHeight: 1.45 }}>ÄÃ¡nh dáº¥u lÃ  thÃ´ng tin báº¡n tá»± khai vÃ  khÃ´ng tá»± Ä‘Ã³ng káº¿ hoáº¡ch.</div>
          </section>

          <aside style={{ background: "#ffffff", border: "1px solid var(--line, #dce4e2)", borderRadius: "var(--radius, 14px)", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div>
              <h2 style={{ margin: "0 0 2px", fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>Lá»‹ch sá»­ ghi nháº­n</h2>
              <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>Chá»n ngÃ y Ä‘á»ƒ xem láº¡i báº£n Ä‘Ã£ lÆ°u.</div>
            </div>
            {history.length === 0 ? (
              <StateBlock status="empty" emptyTitle="ChÆ°a cÃ³ lá»‹ch sá»­ ghi nháº­n" emptyMessage="Chá»n háº¡ng má»¥c vÃ  báº¥m LÆ°u ghi nháº­n Ä‘á»ƒ táº¡o báº£n ghi Ä‘áº§u tiÃªn." />
            ) : (
              <div style={{ display: "flex", flexDirection: "column" }}>
                {history.map((entry, idx) => {
                  const isCurrent = entry.dateIso === selectedDate;
                  return (
                    <button key={entry.id} type="button" disabled={saving} onClick={() => handleHistorySelect(entry)} style={{ textAlign: "left", padding: "11px 6px", border: "none", borderTop: idx === 0 ? "none" : "1px solid var(--line, #dce4e2)", background: isCurrent ? "var(--accent-soft, #e3f2ef)" : "transparent", borderRadius: isCurrent ? "8px" : "0px", cursor: saving ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>{entry.dateLabel}</span>
                          {entry.isOldVersion && <span style={{ padding: "1px 7px", borderRadius: "999px", background: "#eef2f6", color: "#475569", fontSize: "11px", fontWeight: 600 }}>â€¢ Báº£n cÅ©</span>}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)", marginTop: "2px" }}>{entry.completedCount}/{entry.totalCount} háº¡ng má»¥c Â· {entry.versionSubLabel}</div>
                      </div>
                      <span style={{ fontSize: "14px", color: "var(--muted, #4a5e5b)", flexShrink: 0 }}>â€º</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div style={{ paddingTop: "10px", borderTop: "1px solid var(--line, #dce4e2)", fontSize: "11.5px", color: "var(--muted, #4a5e5b)", lineHeight: 1.45 }}>â†» Khi bÃ¡c sÄ© sá»­a káº¿ hoáº¡ch, phiÃªn báº£n má»›i Ä‘Æ°á»£c táº¡o; ghi nháº­n cÅ© váº«n giá»¯ theo phiÃªn báº£n cÅ©.</div>
          </aside>
        </div>
      </div>
    </div>
  );
};
