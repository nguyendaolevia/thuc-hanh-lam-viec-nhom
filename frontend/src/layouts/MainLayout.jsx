import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { notificationApi, supportApi } from "../api";
import { USE_MOCK } from "../api/client";
import "./layout.css";

/*
 * Khung chung theo Figma "UI sau khi đồng bộ": mỗi vai trò một nhóm menu, đúng nhãn và thứ tự.
 * crumb = chữ ở breadcrumb khi khác nhãn menu.
 */
const NAV_BY_ROLE = {
  PATIENT: {
    group: "KHÔNG GIAN BỆNH NHÂN",
    home: "Trang chủ",
    items: [
      { code: "UI-02", label: "Tổng quan", icon: "home" },
      { code: "UI-04", label: "Kế hoạch chăm sóc", icon: "clipboard" },
      { code: "UI-05", label: "Lịch tái khám", icon: "calendar" },
      { code: "UI-06", label: "Yêu cầu hỗ trợ", icon: "message" },
      { code: "UI-03", label: "Hồ sơ của tôi", icon: "user" },
      { code: "UI-07", label: "Thông báo", icon: "bell", badge: "unread" },
    ],
  },
  DOCTOR: {
    group: "NGHIỆP VỤ BÁC SĨ",
    home: "Nghiệp vụ",
    items: [
      { code: "UI-09", label: "Bệnh nhân được giao", icon: "users" },
      { code: "UI-08", label: "Hồ sơ chuyên môn", icon: "stethoscope" },
      { code: "UI-11", label: "Yêu cầu chuyên môn", icon: "inbox", badge: "support" },
      { code: "UI-07", label: "Thông báo", icon: "bell", badge: "unread" },
    ],
  },
  STAFF: {
    group: "NGHIỆP VỤ NHÂN VIÊN",
    home: "Nghiệp vụ",
    items: [
      { code: "UI-09", label: "Bệnh nhân", icon: "users" },
      { code: "UI-10", label: "Điều phối lịch", icon: "calendarClock" },
      { code: "UI-11", label: "Yêu cầu hỗ trợ", icon: "inbox", badge: "support" },
      { code: "UI-13", label: "Thống kê", icon: "chart", crumb: "Thống kê vận hành" },
      { code: "UI-07", label: "Thông báo", icon: "bell", badge: "unread" },
    ],
  },
  ADMIN: {
    group: "QUẢN TRỊ HỆ THỐNG",
    home: "Quản trị",
    items: [
      { code: "UI-12", label: "Quản trị tài khoản", icon: "shield", crumb: "Tài khoản" },
      { code: "UI-13", label: "Thống kê vận hành", icon: "chart" },
      { code: "UI-07", label: "Thông báo", icon: "bell", badge: "unread" },
    ],
  },
};

const ROLE_TITLE = {
  PATIENT: "Bệnh nhân",
  DOCTOR: "Bác sĩ",
  STAFF: "Nhân viên y tế",
  ADMIN: "Quản trị viên",
};

const MOCK_ROLES = [
  { value: "PATIENT", label: "Bệnh nhân" },
  { value: "DOCTOR", label: "Bác sĩ" },
  { value: "STAFF", label: "Nhân viên y tế" },
  { value: "ADMIN", label: "Quản trị viên" },
];

const ICON_PATHS = {
  home: ["M3 10.5 12 3l9 7.5", "M5 9.5V21h5v-6h4v6h5V9.5"],
  clipboard: ["M9 4h6v3H9z", "M9 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3", "M9 12h6", "M9 16h4"],
  calendar: ["M4 6h16v15H4z", "M8 3v4", "M16 3v4", "M4 10h16", "M8 14h.01", "M12 14h.01", "M16 14h.01", "M8 18h.01", "M12 18h.01"],
  calendarClock: ["M20 11V6H4v15h7", "M8 3v4", "M16 3v4", "M4 10h16", "M17.5 14v3l2 1.5", "M17.5 22a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z"],
  message: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
  user: ["M20 21a8 8 0 0 0-16 0", "M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z"],
  users: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M22 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"],
  stethoscope: ["M6 3v6a5 5 0 0 0 10 0V3", "M11 14v2a5 5 0 0 0 10 0v-1", "M21 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
  inbox: ["M22 12h-6l-2 3h-4l-2-3H2", "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"],
  chart: ["M3 3v18h18", "M8 17v-5", "M13 17V8", "M18 17v-8"],
  shield: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z", "m9 12 2 2 4-4"],
  bell: ["M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9", "M10.3 21a1.94 1.94 0 0 0 3.4 0"],
  logout: ["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", "M16 17l5-5-5-5", "M21 12H9"],
  alert: ["M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z", "M12 9v4", "M12 17h.01"],
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  close: ["M18 6 6 18", "M6 6l12 12"],
  chevron: ["m9 18 6-6-6-6"],
};

function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shell-icon">
      {(ICON_PATHS[name] || ICON_PATHS.clipboard).map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

function initialsOf(fullName = "") {
  const words = fullName.replace(/^BS\.\s*/i, "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words.length > 1 ? words[0][0] : "";
  return (first + words[words.length - 1][0]).toUpperCase();
}

/** Số trên menu: thông báo chưa đọc và yêu cầu chưa hoàn tất trong hàng đợi. Lỗi thì không hiện số. */
function useNavCounts(role, pathname) {
  const [counts, setCounts] = useState({ unread: 0, support: 0 });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const hasQueue = role === "STAFF" || role === "DOCTOR";
    Promise.allSettled([
      notificationApi.getUnreadCount(),
      hasQueue ? supportApi.listSupportRequests({ status: "OPEN", page: 1, limit: 1 }) : Promise.resolve(null),
    ]).then(([unread, queue]) => {
      if (!alive) return;
      setCounts({
        unread: unread.status === "fulfilled" ? Number(unread.value?.unreadCount) || 0 : 0,
        support: queue.status === "fulfilled" && queue.value ? Number(queue.value.total) || 0 : 0,
      });
    });
    return () => {
      alive = false;
    };
  }, [role, pathname, tick]);
  useEffect(() => {
    // UI-07 đánh dấu đã đọc thì cập nhật số ngay, không chờ đổi trang.
    const bump = () => setTick((n) => n + 1);
    window.addEventListener("taman:notifications-changed", bump);
    return () => window.removeEventListener("taman:notifications-changed", bump);
  }, []);
  return counts;
}

export function MainLayout({ currentUser, onLogout, onChangeRole }) {
  const role = currentUser?.role || "PATIENT";
  const nav = NAV_BY_ROLE[role] || NAV_BY_ROLE.PATIENT;
  const { pathname } = useLocation();
  const counts = useNavCounts(role, pathname);
  const [menuOpenedPath, setMenuOpenedPath] = useState(null);
  const menuOpen = menuOpenedPath === pathname;

  const current = nav.items.find((item) => pathname.startsWith(`/${item.code.toLowerCase()}`));
  const subtitle = [ROLE_TITLE[role], role === "PATIENT" ? currentUser?.patientCode : currentUser?.departmentName]
    .filter(Boolean)
    .join(" · ");
  const unread = counts.unread;

  return (
    <div className={`app-shell ${menuOpen ? "app-shell--menu-open" : ""}`}>
      <div className="sidebar-scrim" onClick={() => setMenuOpenedPath(null)} aria-hidden="true" />
      <aside className="sidebar" id="app-sidebar" aria-label="Điều hướng chính">
        <div>
          <div className="sidebar__brand-row">
            <span className="sidebar__logo" aria-hidden="true">+</span>
            <span className="sidebar__brand-text">
              <strong>Tâm An Care</strong>
              <span>Chăm sóc sau khám</span>
            </span>
            <button type="button" className="sidebar__close" onClick={() => setMenuOpenedPath(null)} aria-label="Đóng menu">
              <Icon name="close" />
            </button>
          </div>

          <div className="sidebar__group">{nav.group}</div>

          <nav className="sidebar__nav">
            {nav.items.map((item) => {
              const value = item.badge === "unread" ? counts.unread : item.badge === "support" ? counts.support : 0;
              return (
                <NavLink
                  key={item.code}
                  to={`/${item.code.toLowerCase()}`}
                  className={({ isActive }) => `sidebar__link ${isActive ? "sidebar__link--active" : ""}`}
                >
                  <Icon name={item.icon} />
                  <span className="sidebar__label">{item.label}</span>
                  {value > 0 && (
                    <span className="sidebar__badge" aria-label={`${value} mục mới`}>
                      {value > 99 ? "99+" : value}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="sidebar__footer">
          {role === "PATIENT" && (
            <div className="sidebar__emergency" role="note">
              <Icon name="alert" />
              <span>Yêu cầu hỗ trợ không phải kênh cấp cứu. Khi khẩn cấp, hãy gọi 115.</span>
            </div>
          )}
          <button type="button" className="sidebar__logout" onClick={onLogout}>
            <Icon name="logout" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="app-main-col">
        <header className="topbar">
          <div className="topbar__left">
            <button
              type="button"
              className="topbar__menu"
              onClick={() => setMenuOpenedPath(pathname)}
              aria-label="Mở menu"
              aria-controls="app-sidebar"
              aria-expanded={menuOpen}
            >
              <Icon name="menu" />
            </button>
            <nav className="topbar__crumbs" aria-label="Vị trí hiện tại">
              <span className="topbar__crumb-home">{nav.home}</span>
              <Icon name="chevron" size={14} />
              <span className="topbar__crumb-current" aria-current="page">
                {current?.crumb || current?.label || ""}
              </span>
            </nav>
          </div>

          <div className="topbar__right">
            {USE_MOCK && onChangeRole && (
              <select
                className="topbar__mock-role"
                aria-label="Đổi vai trò (dữ liệu mẫu)"
                value={role}
                onChange={(e) => onChangeRole(e.target.value)}
              >
                {MOCK_ROLES.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            )}

            <Link
              to="/ui-07"
              className="topbar__bell"
              aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
            >
              <Icon name="bell" size={17} />
              {unread > 0 && <span className="topbar__bell-dot" />}
            </Link>

            <span className="topbar__divider" aria-hidden="true" />

            <div className="topbar__user">
              <span className="topbar__avatar" aria-hidden="true">{initialsOf(currentUser?.fullName)}</span>
              <span className="topbar__user-text">
                <strong>{currentUser?.fullName || currentUser?.username}</strong>
                <span>{subtitle}</span>
              </span>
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
