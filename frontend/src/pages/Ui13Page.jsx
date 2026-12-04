// UI-13 · Thống kê vận hành (quản trị viên, nhân viên y tế). Thiết kế: Figma "UI-13 · Thống kê vận hành".
import { useCallback, useEffect, useState } from "react";
import { APPOINTMENT_STATUS, statsApi, todayVN } from "../api";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Icon } from "./aptIcons";
import "./appointments.css";
import "./support.css";

const shiftDate = (ymd, days) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const viDay = (ymd) => ymd.split("-").reverse().join("/");

const APPT_CARDS = [
  ["total", "Tổng trong kỳ", "default"],
  ["completed", APPOINTMENT_STATUS.COMPLETED.label, "info"],
  ["confirmed", APPOINTMENT_STATUS.CONFIRMED.label, "success"],
  ["noShow", APPOINTMENT_STATUS.NO_SHOW.label, "warn"],
  ["cancelled", APPOINTMENT_STATUS.CANCELLED.label, "danger"],
  ["replaced", APPOINTMENT_STATUS.REPLACED.label, "neutral"],
];

const COLS = [
  ["appointments", "Lịch (ngày hẹn)"],
  ["completed", "Hoàn tất"],
  ["noShow", "Không đến"],
  ["cancelled", "Đã hủy"],
  ["supportCreated", "YC tạo (ngày tạo)"],
  ["supportResolved", "YC hoàn tất (ngày xử lý)"],
];

/** Kỳ ngắn (≤ 31 ngày) thì liệt kê đủ từng ngày, kể cả ngày không có bản ghi. */
function tableRows(res) {
  if (!res) return [];
  const byDate = new Map(res.rows.map((r) => [r.date, r]));
  const span = (new Date(res.toDate) - new Date(res.fromDate)) / 864e5;
  if (span > 30) return res.rows;
  const out = [];
  for (let d = res.toDate; d >= res.fromDate; d = shiftDate(d, -1)) {
    out.push(byDate.get(d) || Object.fromEntries([["date", d], ...COLS.map(([k]) => [k, 0])]));
  }
  return out;
}

export function Ui13Page() {
  const today = todayVN();
  const [form, setForm] = useState({ fromDate: shiftDate(today, -6), toDate: today, status: "ALL" });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ status: "loading", data: null, error: "" });
  const [rangeError, setRangeError] = useState("");

  const load = useCallback(async (q) => {
    setState((s) => ({ status: "loading", data: s.data, error: "" }));
    try {
      const data = await statsApi.getOperations(q);
      setState({ status: "ready", data, error: "" });
    } catch (err) {
      if (err?.status === 400) {
        // Lỗi bộ lọc: giữ nguyên số liệu đang hiển thị.
        setErrors(err.fieldErrors || {});
        setRangeError(err.message);
        setState((s) => ({ status: s.data ? "ready" : "error", data: s.data, error: err.message }));
        return;
      }
      setState({ status: "error", data: null, error: err?.message || "Không tải được số liệu thống kê." });
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) load({ fromDate: shiftDate(todayVN(), -6), toDate: todayVN(), status: "ALL" });
    });
    return () => {
      active = false;
    };
  }, [load]);

  function apply(e) {
    e.preventDefault();
    const next = {};
    if (!form.fromDate) next.fromDate = "Vui lòng chọn Từ ngày";
    if (!form.toDate) next.toDate = "Vui lòng chọn Đến ngày";
    if (!next.fromDate && !next.toDate && form.toDate < form.fromDate) {
      next.toDate = "Đến ngày phải sau hoặc bằng Từ ngày";
      setRangeError("Khoảng ngày không hợp lệ. Số liệu bên dưới vẫn là của kỳ trước.");
    } else {
      setRangeError("");
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    load(form);
  }

  const res = state.data;
  const rows = tableRows(res);
  const empty = res && res.appointments.total === 0 && res.support.created === 0 && res.support.resolved === 0;
  const busy = state.status === "loading";

  return (
    <div className="apt-page">
      <div className="apt-head">
        <div>
          <h1>Thống kê vận hành</h1>
          <p>Số đếm và bảng dùng cùng bộ lọc. Không chứa nội dung bệnh án và không mở được hồ sơ từ đây.</p>
        </div>
        {res?.scope && <span className="st-scope">● Phạm vi: {res.scope.name}</span>}
      </div>

      {/* (1) Bộ lọc */}
      <section className="apt-card" aria-label="Bộ lọc thống kê">
        <form className="st-filters" noValidate onSubmit={apply}>
          <div className="apt-field">
            <label htmlFor="st-from">Từ ngày</label>
            <input id="st-from" type="date" className="apt-input" value={form.fromDate}
              aria-invalid={Boolean(errors.fromDate)}
              onChange={(e) => { setForm({ ...form, fromDate: e.target.value }); setErrors({ ...errors, fromDate: undefined }); }} />
            {errors.fromDate && <p className="apt-error">{errors.fromDate}</p>}
          </div>
          <div className="apt-field">
            <label htmlFor="st-to">Đến ngày</label>
            <input id="st-to" type="date" className="apt-input" value={form.toDate}
              aria-invalid={Boolean(errors.toDate)}
              onChange={(e) => { setForm({ ...form, toDate: e.target.value }); setErrors({ ...errors, toDate: undefined }); }} />
            {errors.toDate && <p className="apt-error">{errors.toDate}</p>}
          </div>
          <div className="apt-field">
            <label htmlFor="st-status">Trạng thái lịch</label>
            <select id="st-status" className="apt-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ALL">Tất cả trạng thái</option>
              {Object.entries(APPOINTMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <button type="submit" className="apt-btn apt-btn--primary" disabled={busy}>
            {busy ? "Đang tải…" : "Áp dụng"}
          </button>
        </form>
        {rangeError && <p className="apt-error" role="alert" style={{ marginTop: "var(--space-3)" }}>{rangeError}</p>}
      </section>

      <StateBlock
        status={state.status === "loading" && !res ? "loading" : state.status === "error" ? "error" : "ready"}
        errorTitle="Không tải được số liệu"
        errorMessage={`${state.error || "Lỗi kết nối máy chủ."} Số liệu không được thay bằng 0.`}
        onRetry={() => load(form)}
      >
        {res && (
          <>
            {empty && (
              <div className="apt-box apt-box--info" role="status">
                <Icon name="info" />
                <span>Không có lịch hẹn hay yêu cầu hỗ trợ nào trong kỳ {viDay(res.fromDate)} – {viDay(res.toDate)}.</span>
              </div>
            )}

            {/* (2) Lịch tái khám */}
            <section className="apt-card" aria-labelledby="st-appt">
              <div className="apt-card__head">
                <div>
                  <h2 id="st-appt" className="apt-card__title">Lịch tái khám</h2>
                  <p className="apt-card__sub">Đếm theo ngày hẹn · đơn vị: lịch</p>
                </div>
              </div>
              <div className="st-cards">
                {APPT_CARDS.map(([k, label, tone]) => (
                  <div key={k} className={`st-card ${k === "total" ? "st-card--accent" : ""}`}>
                    <span className="st-card__num">{res.appointments[k]}</span>
                    <StatusBadge label={label} tone={tone} />
                  </div>
                ))}
              </div>
            </section>

            {/* (3) Yêu cầu hỗ trợ */}
            <section className="apt-card" aria-labelledby="st-sup">
              <div className="apt-card__head">
                <div>
                  <h2 id="st-sup" className="apt-card__title">Yêu cầu hỗ trợ</h2>
                  <p className="apt-card__sub">Hai chỉ số riêng, không cộng lẫn · đơn vị: yêu cầu</p>
                </div>
              </div>
              <div className="st-cards st-cards--2">
                <div className="st-card st-card--row">
                  <span className="st-card__num">{res.support.created}</span>
                  <div>
                    <div className="st-card__title">Yêu cầu tạo trong kỳ</div>
                    <div className="st-card__sub">Đếm theo ngày tạo yêu cầu</div>
                  </div>
                </div>
                <div className="st-card st-card--row">
                  <span className="st-card__num">{res.support.resolved}</span>
                  <div>
                    <div className="st-card__title">Yêu cầu hoàn tất trong kỳ</div>
                    <div className="st-card__sub">Đếm theo ngày xử lý xong</div>
                  </div>
                </div>
              </div>
            </section>

            {/* (4) Bảng tổng hợp theo ngày */}
            <section className="apt-card" aria-labelledby="st-table">
              <div className="apt-card__head">
                <div>
                  <h2 id="st-table" className="apt-card__title">Bảng tổng hợp theo ngày</h2>
                  <p className="apt-card__sub">Dùng cùng bộ lọc với các số đếm phía trên.</p>
                </div>
              </div>
              <div className="apt-table-wrap">
                <table className="apt-table st-table">
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      {COLS.map(([k, label]) => <th key={k} className="num">{label}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.date}>
                        <td>{viDay(r.date)}</td>
                        {COLS.map(([k]) => <td key={k} className="num">{r[k]}</td>)}
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr><td colSpan={COLS.length + 1}>Không có dữ liệu trong kỳ.</td></tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Tổng trong kỳ</td>
                      {COLS.map(([k]) => <td key={k} className="num">{res.totals[k]}</td>)}
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="st-note">
                <Icon name="info" size={14} />
                Lịch đếm theo ngày hẹn; yêu cầu tạo đếm theo ngày tạo, yêu cầu hoàn tất đếm theo ngày xử lý xong.
                Không có bản ghi thì hiển thị 0 kèm thông báo rỗng; lỗi máy chủ hiển thị nút thử lại, không thay bằng số 0.
              </p>
            </section>
          </>
        )}
      </StateBlock>
    </div>
  );
}
