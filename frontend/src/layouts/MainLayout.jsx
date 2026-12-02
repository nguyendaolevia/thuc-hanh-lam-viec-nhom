const TOPBAR_ROLE_INFO = {
  STAFF: {
    group: "Nghiệp vụ",
    page: "Bệnh nhân",
    initials: "LM",
    name: "Lê Thị Mai",
    subtitle: "Nhân viên y tế - Khoa Tim mạch",
  },
  DOCTOR: {
    group: "Nghiệp vụ",
    page: "Bệnh nhân phụ trách",
    initials: "MĐ",
    name: "BS. Trần Minh Đức",
    subtitle: "Bác sĩ điều trị - Khoa Tim mạch",
  },
  ADMIN: {
    group: "Hệ thống",
    page: "Quản lý tài khoản",
    initials: "QA",
    name: "Nguyễn Văn An",
    subtitle: "Quản trị viên hệ thống",
  },
  PATIENT: {
    group: "Cá nhân",
    page: "Hồ sơ sức khỏe",
    initials: "NT",
    name: "Nguyễn Văn Thành",
    subtitle: "Bệnh nhân · BN-2048",
  },
};
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { SCREENS } from "../pages/Pages";
import "./layout.css";

const ROLE_OPTIONS = [
  { value: "PATIENT", label: "Bệnh nhân" },
  { value: "DOCTOR", label: "Bác sĩ" },
  { value: "STAFF", label: "Nhân viên y tế" },
  { value: "ADMIN", label: "Quản trị viên hệ thống" },
];

const ROLE_GROUP_LABELS = {
  STAFF: "NGHIỆP VỤ NHÂN VIÊN",
  DOCTOR: "CHUYÊN MÔN BÁC SĨ",
  ADMIN: "QUẢN TRỊ HỆ THỐNG",
  PATIENT: "CỔNG BỆNH NHÂN",
};

const SCREEN_SIDEBAR_META = {
  "UI-02": { label: "Tổng quan", icon: "overview", badge: 0 },
  "UI-03": { label: "Hồ sơ sau khám", icon: "records", badge: 0 },
  "UI-04": { label: "Kế hoạch chăm sóc", icon: "plan", badge: 0 },
  "UI-05": { label: "Lịch tái khám", icon: "schedule", badge: 0 },
  "UI-06": { label: "Yêu cầu hỗ trợ", icon: "support", badge: 0 },
  "UI-07": { label: "Thông báo", icon: "bell", badge: 2 },
  "UI-08": { label: "Hồ sơ chuyên môn", icon: "records", badge: 0 },
  "UI-09": { label: "Bệnh nhân", icon: "patients", badge: 0 },
  "UI-10": { label: "Điều phối lịch", icon: "schedule", badge: 0 },
  "UI-11": { label: "Yêu cầu hỗ trợ", icon: "support", badge: 4 },
  "UI-12": { label: "Quản lý tài khoản", icon: "users", badge: 0 },
  "UI-13": { label: "Thống kê", icon: "stats", badge: 0 },
};

function SidebarIcon({ name }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
    style: { flexShrink: 0 },
  };

  switch (name) {
    case "patients":
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "schedule":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4" />
          <path d="M8 2v4" />
          <path d="M3 10h18" />
          <path d="M8 14h.01" />
          <path d="M12 14h.01" />
          <path d="M16 14h.01" />
        </svg>
      );
    case "support":
      return (
        <svg {...common}>
          <path d="M22 12H2" />
          <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        </svg>
      );
    case "stats":
      return (
        <svg {...common}>
          <path d="M3 3v18h18" />
          <path d="M7 16v-4" />
          <path d="M12 16V8" />
          <path d="M17 16v-6" />
        </svg>
      );
    case "bell":
      return (
        <svg {...common}>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      );
    case "users":
      return (
        <svg {...common}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "logout":
      return (
        <svg {...common}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      );
  }
}

const ROLE_TITLE = {
  PATIENT: "Bệnh nhân",
  DOCTOR: "Bác sĩ",
  STAFF: "Nhân viên y tế",
  ADMIN: "Quản trị viên",
};

function initialsOf(fullName = "") {
  const words = fullName.replace(/^BS\.\s*/i, "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words.length > 1 ? words[0][0] : "";
  return (first + words[words.length - 1][0]).toUpperCase();
}

export function MainLayout({ currentUser, onLogout, onChangeRole }) {
  const role = currentUser?.role || "PATIENT";
  const { pathname } = useLocation();
  const fallbackInfo = TOPBAR_ROLE_INFO[role] || TOPBAR_ROLE_INFO.STAFF;
  const currentScreen = SCREENS.find((s) => s.code !== "UI-01" && pathname.startsWith(s.path));
  // Lấy tên trang và người dùng thật; chỉ dùng giá trị mẫu khi chưa có (chế độ mock cũ)
  const topbar = {
    group: fallbackInfo.group,
    page: SCREEN_SIDEBAR_META[currentScreen?.code]?.label || fallbackInfo.page,
    name: currentUser?.fullName || fallbackInfo.name,
    initials: currentUser?.fullName ? initialsOf(currentUser.fullName) : fallbackInfo.initials,
    subtitle: currentUser?.username
      ? `${ROLE_TITLE[role] || role} · ${currentUser.username}`
      : fallbackInfo.subtitle,
  };
  const roleOrder = {
    STAFF: ["UI-09", "UI-08", "UI-11", "UI-07"],
    DOCTOR: ["UI-08", "UI-09", "UI-11", "UI-07"],
  };
  const customOrder = roleOrder[role] || [];
  const visibleScreens = SCREENS
    .filter((item) => item.code !== "UI-01" && item.roles.includes(role))
    .sort((a, b) => {
      const idxA = customOrder.indexOf(a.code);
      const idxB = customOrder.indexOf(b.code);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });
  const groupLabel = ROLE_GROUP_LABELS[role] || "NGHIỆP VỤ";

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Điều hướng chính">
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "20px 16px 14px",
            }}
          >
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                backgroundColor: "var(--accent)",
                color: "var(--accent-ink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: 500,
                lineHeight: 1,
                flexShrink: 0,
              }}
            >
              +
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "15px",
                  fontWeight: 700,
                  lineHeight: 1.25,
                  color: "var(--ink)",
                }}
              >
                Tâm An Care
              </div>
              <div
                style={{
                  fontSize: "12px",
                  lineHeight: 1.3,
                  color: "var(--muted)",
                  marginTop: "2px",
                }}
              >
                Chăm sóc sau khám
              </div>
            </div>
          </div>

          <div
            style={{
              padding: "10px 18px 8px",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.05em",
              color: "var(--muted)",
            }}
          >
            {groupLabel}
          </div>

          <nav className="sidebar__nav">
            {visibleScreens.map((screen) => {
              const meta = SCREEN_SIDEBAR_META[screen.code] || {
                label: screen.navLabel,
                icon: "records",
                badge: 0,
              };

              return (
                <NavLink
                  key={screen.code}
                  to={screen.path}
                  title={meta.label}
                  className={({ isActive }) =>
                    `sidebar__link ${isActive ? "sidebar__link--active" : ""}`
                  }
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "10px",
                      minWidth: 0,
                    }}
                  >
                    <SidebarIcon name={meta.icon} />
                    <span
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {meta.label}
                    </span>
                  </span>

                  {meta.badge > 0 && (
                    <span
                      className="tabular-nums"
                      style={{
                        minWidth: "20px",
                        height: "20px",
                        padding: "0 6px",
                        borderRadius: "999px",
                        backgroundColor: "var(--accent)",
                        color: "var(--accent-ink)",
                        fontSize: "11px",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        lineHeight: 1,
                      }}
                    >
                      {meta.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div
          className="sidebar__footer"
          style={{ borderTop: "none", paddingTop: "12px", paddingBottom: "18px" }}
        >
          <button
            type="button"
            onClick={onLogout}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              width: "100%",
              background: "none",
              border: "none",
              padding: "8px 12px",
              textAlign: "left",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: 500,
              color: "var(--muted)",
              borderRadius: "var(--radius-btn)",
            }}
          >
            <SidebarIcon name="logout" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="app-main-col">
        <header
          className="topbar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 28px",
            background: "#ffffff",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#64748b" }}>
            <span>{topbar.group}</span>
            <span>{"\u003e"}</span>
            <span style={{ color: "#0f172a", fontWeight: 600 }}>
              {topbar.page}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <select
              id="mock-role-select"
              aria-label="Đổi vai trò giả"
              value={role}
              onChange={(e) => onChangeRole(e.target.value)}
              style={{
                fontSize: "12px",
                color: "#475569",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
                padding: "5px 8px",
                background: "#f8fafc",
                cursor: "pointer",
              }}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-label="Thông báo"
              style={{
                position: "relative",
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                background: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "#334155",
              }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              <span
                style={{
                  position: "absolute",
                  top: "7px",
                  right: "8px",
                  width: "7px",
                  height: "7px",
                  borderRadius: "9999px",
                  background: "#dc2626",
                }}
              />
            </button>

            <div style={{ height: "24px", width: "1px", background: "#e2e8f0" }} />

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "9999px",
                  background: "#e6f2ef",
                  color: "#0f5c4d",
                  fontWeight: 700,
                  fontSize: "13px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {topbar.initials}
              </div>
              <div style={{ lineHeight: 1.25 }}>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                  {topbar.name}
                </div>
                <div style={{ fontSize: "11px", color: "#64748b" }}>
                  {topbar.subtitle}
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="content-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}






