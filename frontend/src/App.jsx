import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { MainLayout } from "./layouts/MainLayout";
import { ROLE_HOME_PATH } from "./api";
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

export default function App() {
  const [role, setRole] = useState("PATIENT");

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/ui-01" replace />} />
        <Route
          path="/ui-01"
          element={
            <Ui01LoginPage
              onLoginSuccess={(user) => {
                if (user?.role) setRole(user.role);
              }}
            />
          }
        />
        <Route
          element={
            <MainLayout
              role={role}
              onChangeRole={(nextRole) => {
                setRole(nextRole);
              }}
            />
          }
        >
          <Route path="/ui-02" element={<Ui02Page />} />
          <Route path="/ui-03" element={<Ui03Page />} />
          <Route path="/ui-04" element={<Ui04Page />} />
          <Route path="/ui-05" element={<Ui05Page />} />
          <Route path="/ui-06" element={<Ui06Page />} />
          <Route path="/ui-07" element={<Ui07Page />} />
          <Route path="/ui-08" element={<Ui08Page />} />
          <Route path="/ui-09" element={<Ui09Page />} />
          <Route path="/ui-10" element={<Ui10Page />} />
          <Route path="/ui-11" element={<Ui11Page />} />
          <Route path="/ui-12" element={<Ui12Page />} />
          <Route path="/ui-13" element={<Ui13Page />} />
          <Route path="*" element={<Navigate to={ROLE_HOME_PATH[role] || "/ui-02"} replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
