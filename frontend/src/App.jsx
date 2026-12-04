import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AuthContext, useAuth } from "./context/AuthContext";
import { MainLayout } from "./layouts/MainLayout";
import { authApi, ROLE_HOME_PATH, setAccessToken, SESSION_EVENT } from "./api";
import { SCREENS } from "./pages/Pages";
import { Button } from "./components/Button";
import { StateBlock } from "./components/StateBlock";
import {
  Ui01LoginPage,
  Ui02Page,
  Ui03Page,
  Ui04Page,
  Ui05Page,
  Ui06Page,
  Ui07Page,
  Ui08Page,
  Ui09Page,
  Ui10Page,
  Ui11Page,
  Ui12Page,
  Ui13Page,
} from "./pages/Pages";

const ROLE_LABEL = {
  PATIENT: "Bệnh nhân",
  DOCTOR: "Bác sĩ",
  STAFF: "Nhân viên y tế",
  ADMIN: "Quản trị viên",
};

const homeOf = (user) => ROLE_HOME_PATH[user?.role] || "/ui-02";

function ForbiddenView({ currentRole }) {
  const homePath = ROLE_HOME_PATH[currentRole] || "/ui-02";
  return (
    <section style={{ maxWidth: "520px", margin: "32px auto" }}>
      <StateBlock
        status="error"
        errorTitle="Không có quyền truy cập"
        errorMessage={`Tài khoản ${ROLE_LABEL[currentRole] || currentRole} không có quyền truy cập trang này.`}
      />
      <div style={{ marginTop: "16px" }}>
        <Link to={homePath}>
          <Button type="button" variant="primary">
            Về trang phù hợp với vai trò
          </Button>
        </Link>
      </div>
    </section>
  );
}

function ProtectedRoute({ allowedRoles, children }) {
  const { currentUser, loadingAuth } = useAuth();

  if (loadingAuth) {
    return (
      <div style={{ padding: "48px 16px", maxWidth: "480px", margin: "0 auto" }}>
        <StateBlock
          status="loading"
          loadingMessage="Đang kiểm tra phiên đăng nhập..."
        />
      </div>
    );
  }

  if (!currentUser || currentUser.mustChangePassword) {
    // Chưa đăng nhập, hoặc còn phải đổi mật khẩu: UI-01 lo cả hai.
    return <Navigate to="/ui-01" replace />;
  }

  if (
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(currentUser.role)
  ) {
    return <ForbiddenView currentRole={currentUser.role} />;
  }

  return children;
}

function AppRoutes() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [sessionNotice, setSessionNotice] = useState("");

  const refreshMe = useCallback(async () => {
    setLoadingAuth(true);
    try {
      const me = await authApi.me();
      setCurrentUser(me);
      return me;
    } catch {
      setCurrentUser(null);
      return null;
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) refreshMe();
    });
    return () => {
      active = false;
    };
  }, [refreshMe]);

  // Máy chủ báo phiên hết hạn / bị thu hồi, hoặc tài khoản phải đổi mật khẩu → về UI-01.
  useEffect(() => {
    function onSession(event) {
      if (event.detail?.reason === "password") {
        refreshMe().then(() => navigate("/ui-01", { replace: true }));
        return;
      }
      setSessionNotice("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.");
      setCurrentUser(null);
      navigate("/ui-01", { replace: true });
    }
    window.addEventListener(SESSION_EVENT, onSession);
    return () => window.removeEventListener(SESSION_EVENT, onSession);
  }, [navigate, refreshMe]);

  async function handleLoginSuccess(loginPayload) {
    if (loginPayload?.accessToken) {
      setAccessToken(loginPayload.accessToken);
    }
    setSessionNotice("");
    const me = await refreshMe();
    if (!me) {
      throw new Error("Không tải được thông tin tài khoản. Vui lòng thử lại.");
    }
    // Còn phải đổi mật khẩu thì ở lại UI-01, màn này tự chuyển sang bước đổi mật khẩu.
    if (!me.mustChangePassword) {
      navigate(homeOf(me), { replace: true });
    }
  }

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch {
      setAccessToken(null);
    }
    setSessionNotice("");
    setCurrentUser(null);
    navigate("/ui-01", { replace: true });
  }

  async function handleQuickSwitchMockRole(nextRole) {
    const tokenMap = {
      PATIENT: "mock-token-patient-01",
      DOCTOR: "mock-token-doctor-01",
      STAFF: "mock-token-staff-01",
      ADMIN: "mock-token-admin-01",
    };
    setAccessToken(tokenMap[nextRole] || null);
    const me = await refreshMe();
    if (me) {
      navigate(ROLE_HOME_PATH[me.role] || "/ui-02", { replace: true });
    }
  }

  const getRolesFor = (code) => SCREENS.find((s) => s.code === code)?.roles || [];

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loadingAuth,
        refreshMe,
        handleLogout,
        handleQuickSwitchMockRole,
      }}
    >
      <Routes>
        <Route
          path="/"
          element={
            <Navigate
              to={currentUser ? ROLE_HOME_PATH[currentUser.role] || "/ui-02" : "/ui-01"}
              replace
            />
          }
        />
        <Route
          path="/ui-01"
          element={
            currentUser && !currentUser.mustChangePassword ? (
              <Navigate to={homeOf(currentUser)} replace />
            ) : (
              <Ui01LoginPage
                onLoginSuccess={handleLoginSuccess}
                sessionNotice={sessionNotice}
                forceChangeUser={currentUser?.mustChangePassword ? currentUser : null}
                onPasswordChanged={() => {
                  setSessionNotice("");
                  setCurrentUser(null);
                }}
                onSwitchAccount={handleLogout}
              />
            )
          }
        />

        <Route
          element={
            <ProtectedRoute>
              <MainLayout
                currentUser={currentUser}
                onLogout={handleLogout}
                onChangeRole={handleQuickSwitchMockRole}
              />
            </ProtectedRoute>
          }
        >
          <Route
            path="/ui-02"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-02")}>
                <Ui02Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-03"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-03")}>
                <Ui03Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-04"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-04")}>
                <Ui04Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-05"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-05")}>
                <Ui05Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-06"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-06")}>
                <Ui06Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-07"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-07")}>
                <Ui07Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-08"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-08")}>
                <Ui08Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-09"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-09")}>
                <Ui09Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-10"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-10")}>
                <Ui10Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-11"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-11")}>
                <Ui11Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-12"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-12")}>
                <Ui12Page />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ui-13"
            element={
              <ProtectedRoute allowedRoles={getRolesFor("UI-13")}>
                <Ui13Page />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route
          path="*"
          element={
            <Navigate
              to={currentUser ? ROLE_HOME_PATH[currentUser.role] || "/ui-02" : "/ui-01"}
              replace
            />
          }
        />
      </Routes>
    </AuthContext.Provider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
