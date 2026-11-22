import { NavLink, Outlet, Link } from "react-router-dom";
import { SCREENS } from "../pages/Pages";
import "./layout.css";

const ROLE_OPTIONS = [
  { value: "PATIENT", label: "Bệnh nhân" },
  { value: "DOCTOR", label: "Bác sĩ" },
  { value: "STAFF", label: "Nhân viên y tế" },
  { value: "ADMIN", label: "Quản trị viên hệ thống" },
];

export function MainLayout({ role, onChangeRole }) {
  const visibleScreens = SCREENS.filter(
    (item) => item.code !== "UI-01" && item.roles.includes(role)
  );

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Điều hướng chính">
        <div>
          <div className="sidebar__brand">Tâm An Care</div>
          <nav className="sidebar__nav">
            {visibleScreens.map((screen) => (
              <NavLink
                key={screen.code}
                to={screen.path}
                title={screen.navLabel}
                className={({ isActive }) =>
                  `sidebar__link ${isActive ? "sidebar__link--active" : ""}`
                }
              >
                {screen.navLabel}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar__footer">
          {role === "PATIENT" && (
            <p style={{ margin: 0, fontSize: "14px", color: "var(--muted)" }}>
              Yêu cầu hỗ trợ không phải kênh cấp cứu. Khi khẩn cấp, hãy gọi 115.
            </p>
          )}
          <div style={{ fontSize: "14px", fontWeight: 600 }}>
            Trần Thị Cẩm Giang
          </div>
          <div style={{ fontSize: "14px", color: "var(--muted)" }} className="tabular-nums">
            Vai trò: {role}
          </div>
          <Link
            to="/ui-01"
            style={{ fontSize: "14px", color: "var(--accent)", fontWeight: 600 }}
          >
            Đăng xuất
          </Link>
        </div>
      </aside>

      <div className="app-main-col">
        <header className="topbar">
          <div style={{ fontSize: "14px", color: "var(--muted)" }}>
            Múi giờ: Asia/Ho_Chi_Minh
          </div>
          <div className="topbar__role-switcher">
            <label htmlFor="mock-role-select">Đổi vai trò giả:</label>
            <select
              id="mock-role-select"
              className="topbar__select"
              value={role}
              onChange={(e) => onChangeRole(e.target.value)}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="content-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
