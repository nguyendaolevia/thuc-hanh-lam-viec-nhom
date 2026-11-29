import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { MainLayout } from "./layouts/MainLayout";
import { authApi, ROLE_HOME_PATH, setAccessToken } from "./api";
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

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

function ForbiddenView({ currentRole }) {
  const homePath = ROLE_HOME_PATH[currentRole] || "/ui-02";
  return (
    <section style={{ maxWidth: "520px", margin: "32px auto" }}>
      <StateBlock
        status="error"
        errorTitle="403 — Không có quyền truy cập"
        errorMessage={`Tài khoản có vai trò ${currentRole} không có quyền truy cập màn hình này.`}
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
          loadingMessage="Đang kiểm tra phiên đăng nhập qua /auth/me..."
        />
      </div>
    );
  }

  if (!currentUser) {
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
    refreshMe();
  }, [refreshMe]);

  async function handleLoginSuccess(loginPayload) {
    if (loginPayload?.accessToken) {
      setAccessToken(loginPayload.accessToken);
    }
    const me = await refreshMe();
    const targetRole = me?.role || loginPayload?.role || "PATIENT";
    navigate(ROLE_HOME_PATH[targetRole] || "/ui-02", { replace: true });
  }

  async function handleLogout() {
    await authApi.logout();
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
          element={<Ui01LoginPage onLoginSuccess={handleLoginSuccess} />}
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
