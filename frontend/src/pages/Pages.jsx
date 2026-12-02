import { useEffect, useState } from "react";
import { authApi, patientApi, userApi, api, ROLE_HOME_PATH } from "../api";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Table } from "../components/Table";

export const SCREENS = [
  { code: "UI-01", path: "/ui-01", navLabel: "UI-01 Đăng nhập", title: "UI-01 Đăng nhập", roles: ["PATIENT", "DOCTOR", "STAFF", "ADMIN"] },
  { code: "UI-02", path: "/ui-02", navLabel: "UI-02 Tổng quan", title: "UI-02 Tổng quan bệnh nhân", roles: ["PATIENT"] },
  { code: "UI-03", path: "/ui-03", navLabel: "UI-03 Hồ sơ sau khám", title: "UI-03 Hồ sơ và lịch sử sau khám", roles: ["PATIENT"] },
  { code: "UI-04", path: "/ui-04", navLabel: "UI-04 Kế hoạch chăm sóc", title: "UI-04 Kế hoạch chăm sóc", roles: ["PATIENT"] },
  { code: "UI-05", path: "/ui-05", navLabel: "UI-05 Lịch tái khám", title: "UI-05 Lịch tái khám", roles: ["PATIENT"] },
  { code: "UI-06", path: "/ui-06", navLabel: "UI-06 Yêu cầu hỗ trợ", title: "UI-06 Gửi và theo dõi yêu cầu hỗ trợ", roles: ["PATIENT"] },
  { code: "UI-07", path: "/ui-07", navLabel: "UI-07 Thông báo", title: "UI-07 Thông báo trong hệ thống", roles: ["PATIENT", "DOCTOR", "STAFF", "ADMIN"] },
  { code: "UI-08", path: "/ui-08", navLabel: "UI-08 Hồ sơ chuyên môn", title: "UI-08 Hồ sơ chuyên môn và lập kế hoạch", roles: ["DOCTOR"] },
  { code: "UI-09", path: "/ui-09", navLabel: "UI-09 Danh sách bệnh nhân", title: "UI-09 Danh sách và thông tin hành chính bệnh nhân", roles: ["DOCTOR", "STAFF"] },
  { code: "UI-10", path: "/ui-10", navLabel: "UI-10 Điều phối lịch", title: "UI-10 Điều phối lịch và duyệt đổi lịch", roles: ["STAFF"] },
  { code: "UI-11", path: "/ui-11", navLabel: "UI-11 Tiếp nhận yêu cầu", title: "UI-11 Tiếp nhận và phản hồi yêu cầu", roles: ["DOCTOR", "STAFF"] },
  { code: "UI-12", path: "/ui-12", navLabel: "UI-12 Quản trị tài khoản", title: "UI-12 Quản trị tài khoản", roles: ["ADMIN"] },
  { code: "UI-13", path: "/ui-13", navLabel: "UI-13 Thống kê vận hành", title: "UI-13 Thống kê vận hành", roles: ["STAFF", "ADMIN"] },
];

function FeatureItem({ icon, title, desc }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
      <div
        style={{
          width: "38px",
          height: "38px",
          borderRadius: "10px",
          background: "#ffffff",
          border: "1px solid #d1e5df",
          color: "#0f766e",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "16px",
          fontWeight: 700,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ fontWeight: 600, fontSize: "15px", color: "#0f172a", lineHeight: 1.35 }}>
          {title}
        </div>
        <div style={{ fontSize: "13.5px", color: "#64748b", marginTop: "2px", lineHeight: 1.4 }}>
          {desc}
        </div>
      </div>
    </div>
  );
}

function EyeIcon({ visible }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
      <circle cx="12" cy="12" r="3" />
      {!visible && <line x1="3" y1="21" x2="21" y2="3" />}
    </svg>
  );
}

function PasswordField({
  id,
  name,
  label,
  value,
  error,
  hint,
  disabled,
  showPassword,
  onToggleShow,
  onChange,
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <label
        htmlFor={id}
        style={{ fontSize: "14px", fontWeight: 500, color: "#0f172a" }}
      >
        {label}
      </label>

      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        <input
          id={id}
          name={name}
          type={showPassword ? "text" : "password"}
          value={value}
          disabled={disabled}
          onChange={onChange}
          style={{
            width: "100%",
            height: "42px",
            padding: "0 42px 0 12px",
            borderRadius: "8px",
            border: error ? "1px solid #dc2626" : "1px solid #cbd5e1",
            background: disabled ? "#f8fafc" : "#ffffff",
            color: "#0f172a",
            fontSize: "14px",
            outline: "none",
            boxSizing: "border-box",
          }}
        />
        <button
          type="button"
          aria-label={showPassword ? `Ẩn ${label.toLowerCase()}` : `Hiện ${label.toLowerCase()}`}
          disabled={disabled}
          onClick={onToggleShow}
          style={{
            position: "absolute",
            right: "10px",
            top: "50%",
            transform: "translateY(-50%)",
            width: "28px",
            height: "28px",
            background: "none",
            border: "none",
            color: "#64748b",
            cursor: disabled ? "not-allowed" : "pointer",
            padding: 0,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <EyeIcon visible={showPassword} />
        </button>
      </div>

      {error ? (
        <div style={{ fontSize: "12.5px", color: "#dc2626" }}>{error}</div>
      ) : hint ? (
        <div style={{ fontSize: "12.5px", color: "#64748b" }}>{hint}</div>
      ) : null}
    </div>
  );
}

const primaryBtnStyle = {
  width: "100%",
  height: "44px",
  borderRadius: "8px",
  border: "none",
  background: "#0f766e",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
};

export function Ui01LoginPage({ onLoginSuccess }) {
  const [step, setStep] = useState("login");
  const [pendingLogin, setPendingLogin] = useState(null);

  const [username, setUsername] = useState("minhthanh.bn2048");
  const [password, setPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginErrors, setLoginErrors] = useState({});
  const [loginGeneralError, setLoginGeneralError] = useState("");
  const [loginNotice, setLoginNotice] = useState("");
  const [submittingLogin, setSubmittingLogin] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwErrors, setPwErrors] = useState({});
  const [pwGeneralError, setPwGeneralError] = useState("");
  const [submittingPw, setSubmittingPw] = useState(false);

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setLoginErrors({});
    setLoginGeneralError("");
    setLoginNotice("");

    const nextErrors = {};
    if (!username.trim()) {
      nextErrors.username = "Vui lòng nhập tên tài khoản";
    }
    if (!password.trim()) {
      nextErrors.password = "Vui lòng nhập mật khẩu";
    }

    if (Object.keys(nextErrors).length > 0) {
      setLoginErrors(nextErrors);
      return;
    }

    setSubmittingLogin(true);
    try {
      const result = await authApi.login({
        username: username.trim(),
        password,
      });

      if (result?.mustChangePassword) {
        setPendingLogin({
          username: username.trim(),
          result,
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPwErrors({});
        setPwGeneralError("");
        setStep("force-change");
        return;
      }

      if (onLoginSuccess) {
        await onLoginSuccess(result);
      }
    } catch (err) {
      setLoginGeneralError(
        err?.message || "Tên đăng nhập hoặc mật khẩu không chính xác"
      );
    } finally {
      setSubmittingLogin(false);
    }
  }

  async function handleChangePasswordSubmit(e) {
    e.preventDefault();
    setPwErrors({});
    setPwGeneralError("");

    const nextErrors = {};
    if (!currentPassword.trim()) {
      nextErrors.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
    }
    if (!newPassword.trim()) {
      nextErrors.newPassword = "Vui lòng nhập mật khẩu mới";
    } else if (newPassword.length < 10) {
      nextErrors.newPassword = "Mật khẩu mới cần tối thiểu 10 ký tự";
    }
    if (!confirmPassword.trim()) {
      nextErrors.confirmPassword = "Vui lòng xác nhận mật khẩu mới";
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = "Mật khẩu xác nhận chưa khớp.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setPwErrors(nextErrors);
      return;
    }

    setSubmittingPw(true);
    try {
      await authApi.changePassword({
        currentPassword,
        newPassword,
      });
      await authApi.logout();
      setPendingLogin(null);
      setPassword("");
      setStep("login");
      setLoginNotice("Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.");
    } catch (err) {
      setPwGeneralError(err?.message || "Không thể đổi mật khẩu");
    } finally {
      setSubmittingPw(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "#f4f7f6" }}>
      <header
        style={{
          height: "64px",
          padding: "0 28px",
          background: "#ffffff",
          borderBottom: "1px solid #e2e8e4",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "#0f766e",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              fontSize: "20px",
            }}
          >
            +
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: "15px", color: "#0f172a" }}>Tâm An Care</div>
            <div style={{ fontSize: "12px", color: "#64748b" }}>Chăm sóc sau khám</div>
          </div>
        </div>
        <div style={{ fontSize: "14px", color: "#0f766e", fontWeight: 500 }}>
          Cần hỗ trợ? Gọi 1900 1234
        </div>
      </header>

      <div
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
        }}
      >
        <section
          style={{
            background: "#e4f1ed",
            padding: "48px 52px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ maxWidth: "460px", margin: "auto 0" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "13px",
                fontWeight: 600,
                color: "#0f766e",
                marginBottom: "14px",
              }}
            >
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#0f766e" }} />
              Cổng chăm sóc sau khám
            </div>

            <h1 style={{ fontSize: "32px", lineHeight: 1.25, margin: "0 0 14px", color: "#0f172a" }}>
              Theo dõi lịch tái khám và hướng dẫn chăm sóc tại một nơi
            </h1>
            <p style={{ fontSize: "15px", lineHeight: 1.55, color: "#475569", margin: "0 0 28px" }}>
              Dành cho bệnh nhân, bác sĩ và nhân viên của cơ sở y tế. Tài khoản do cơ sở cấp.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <FeatureItem
                icon="📅"
                title="Lịch tái khám rõ ràng"
                desc="Ngày, giờ, địa điểm và hướng dẫn chuẩn bị"
              />
              <FeatureItem
                icon="📋"
                title="Kế hoạch chăm sóc của bác sĩ"
                desc="Ghi nhận việc đã làm theo từng ngày"
              />
              <FeatureItem
                icon="💬"
                title="Gửi yêu cầu hỗ trợ"
                desc="Theo dõi phản hồi từ nhân viên và bác sĩ"
              />
            </div>
          </div>

          <div style={{ fontSize: "13px", color: "#475569", marginTop: "32px" }}>
            ✓ Thông tin sức khỏe chỉ hiển thị cho người có quyền.
          </div>
        </section>

        <main
          style={{
            padding: "40px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "440px",
              background: "#ffffff",
              border: "1px solid #e2e8e4",
              borderRadius: "16px",
              padding: "32px 28px",
              boxShadow: "0 4px 20px rgba(15, 23, 42, 0.04)",
            }}
          >
            {step === "login" ? (
              <>
                <h2 style={{ margin: "0 0 6px", fontSize: "24px", color: "#0f172a" }}>
                  Đăng nhập
                </h2>
                <p style={{ margin: "0 0 22px", fontSize: "14px", color: "#64748b" }}>
                  Dùng tài khoản do cơ sở y tế cấp cho bạn.
                </p>

                {loginNotice && (
                  <div
                    role="status"
                    style={{
                      marginBottom: "16px",
                      padding: "12px",
                      borderRadius: "8px",
                      background: "#ecfdf5",
                      color: "#065f46",
                      fontSize: "14px",
                    }}
                  >
                    {loginNotice}
                  </div>
                )}

                {loginGeneralError && (
                  <div style={{ marginBottom: "16px" }}>
                    <StateBlock
                      status="error"
                      errorTitle="Không thể đăng nhập"
                      errorMessage={loginGeneralError}
                    />
                  </div>
                )}

                <form
                  onSubmit={handleLoginSubmit}
                  noValidate
                  style={{ display: "flex", flexDirection: "column", gap: "16px" }}
                >
                  <Input
                    name="username"
                    label="Tài khoản"
                    placeholder="minhthanh.bn2048"
                    value={username}
                    error={loginErrors.username}
                    disabled={submittingLogin}
                    onChange={(e) => setUsername(e.target.value)}
                  />

                  <PasswordField
                    id="login-password"
                    name="password"
                    label="Mật khẩu"
                    value={password}
                    error={loginErrors.password}
                    disabled={submittingLogin}
                    showPassword={showLoginPassword}
                    onToggleShow={() => setShowLoginPassword((prev) => !prev)}
                    onChange={(e) => setPassword(e.target.value)}
                  />

                  <button
                    type="submit"
                    disabled={submittingLogin}
                    style={{
                      ...primaryBtnStyle,
                      opacity: submittingLogin ? 0.7 : 1,
                    }}
                  >
                    <span>→</span>
                    <span>{submittingLogin ? "Đang đăng nhập..." : "Đăng nhập"}</span>
                  </button>
                </form>

                <div
                  style={{
                    marginTop: "20px",
                    padding: "14px 16px",
                    borderRadius: "10px",
                    background: "#eff6ff",
                    color: "#1e3a8a",
                    fontSize: "13px",
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: "4px" }}>
                    Chưa có tài khoản hoặc quên mật khẩu?
                  </div>
                  <div>
                    Vui lòng liên hệ quầy tiếp nhận hoặc gọi 1900 1234. Hệ thống không hỗ trợ tự đăng ký.
                  </div>
                </div>
              </>
            ) : (
              <>
                <h2 style={{ margin: "0 0 4px", fontSize: "24px", color: "#0f172a" }}>
                  Đổi mật khẩu
                </h2>
                <p style={{ margin: "0 0 16px", fontSize: "14px", color: "#64748b" }}>
                  Tài khoản: <strong>{pendingLogin?.username}</strong>
                </p>

                <div
                  style={{
                    marginBottom: "16px",
                    padding: "12px 14px",
                    borderRadius: "10px",
                    background: "#fef3c7",
                    color: "#92400e",
                    fontSize: "13px",
                    lineHeight: 1.5,
                  }}
                >
                  Tài khoản vừa được cấp hoặc đặt lại. Bạn cần đổi mật khẩu trước khi tiếp tục.
                </div>

                {pwGeneralError && (
                  <div style={{ marginBottom: "16px" }}>
                    <StateBlock
                      status="error"
                      errorTitle="Không thể đổi mật khẩu"
                      errorMessage={pwGeneralError}
                    />
                  </div>
                )}

                <form
                  onSubmit={handleChangePasswordSubmit}
                  noValidate
                  style={{ display: "flex", flexDirection: "column", gap: "14px" }}
                >
                  <PasswordField
                    id="current-password"
                    name="currentPassword"
                    label="Mật khẩu hiện tại"
                    value={currentPassword}
                    error={pwErrors.currentPassword}
                    disabled={submittingPw}
                    showPassword={showCurrentPw}
                    onToggleShow={() => setShowCurrentPw((prev) => !prev)}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />

                  <PasswordField
                    id="new-password"
                    name="newPassword"
                    label="Mật khẩu mới"
                    value={newPassword}
                    error={pwErrors.newPassword}
                    hint="Tối thiểu 10 ký tự."
                    disabled={submittingPw}
                    showPassword={showNewPw}
                    onToggleShow={() => setShowNewPw((prev) => !prev)}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />

                  <PasswordField
                    id="confirm-password"
                    name="confirmPassword"
                    label="Xác nhận mật khẩu mới"
                    value={confirmPassword}
                    error={pwErrors.confirmPassword}
                    disabled={submittingPw}
                    showPassword={showConfirmPw}
                    onToggleShow={() => setShowConfirmPw((prev) => !prev)}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />

                  <button
                    type="submit"
                    disabled={submittingPw}
                    style={{
                      ...primaryBtnStyle,
                      opacity: submittingPw ? 0.7 : 1,
                    }}
                  >
                    <span>✓</span>
                    <span>{submittingPw ? "Đang đổi mật khẩu..." : "Đổi mật khẩu"}</span>
                  </button>
                </form>

                <p style={{ margin: "14px 0 0", textAlign: "center", fontSize: "13px", color: "#64748b" }}>
                  Sau khi đổi thành công, bạn cần đăng nhập lại.
                </p>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
function EmptyScreen({ title }) {
  return (
    <section>
      <h1>{title}</h1>
    </section>
  );
}

export const Ui02Page = () => <EmptyScreen title="UI-02 Tổng quan bệnh nhân" />;
export const Ui03Page = () => <EmptyScreen title="UI-03 Hồ sơ và lịch sử sau khám" />;
export const Ui04Page = () => <EmptyScreen title="UI-04 Kế hoạch chăm sóc" />;
export { Ui05Page } from "./Ui05Page";
export const Ui06Page = () => <EmptyScreen title="UI-06 Gửi và theo dõi yêu cầu hỗ trợ" />;
export const Ui07Page = () => <EmptyScreen title="UI-07 Thông báo trong hệ thống" />;
export const Ui08Page = () => <EmptyScreen title="UI-08 Hồ sơ chuyên môn và lập kế hoạch" />;
export function Ui09Page() {
  const [currentUserRole, setCurrentUserRole] = useState("STAFF");
  const [patients, setPatients] = useState([]);
  const [totalPatients, setTotalPatients] = useState(0);
  const [doctors, setDoctors] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [appliedDoctorFilter, setAppliedDoctorFilter] = useState("");
  const [page, setPage] = useState(1);
  const limit = 5;

  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formBirthYear, setFormBirthYear] = useState("");
  const [formFullName, setFormFullName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formDoctorId, setFormDoctorId] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [assignmentMeta, setAssignmentMeta] = useState(
    "Phân công bởi nhân viên phụ trách. Mỗi lần đổi được lưu lịch sử."
  );
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [savingForm, setSavingForm] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");

  function fillFormFromPatient(patient) {
    if (!patient) {
      setSelectedPatientId("");
      setFormCode("");
      setFormBirthYear("");
      setFormFullName("");
      setFormPhone("");
      setFormAddress("");
      setFormDoctorId("");
      setFormNotes("");
      setFormErrors({});
      return;
    }
    const year = patient.dateOfBirth ? String(patient.dateOfBirth).slice(0, 4) : "";
    setSelectedPatientId(patient.id);
    setFormCode(patient.code || "");
    setFormBirthYear(year);
    setFormFullName(patient.fullName || "");
    setFormPhone(patient.phone || "");
    setFormAddress(patient.address || "");
    setFormDoctorId(patient.assignedDoctorId || "");
    setFormNotes(patient.notes || "");
    setFormErrors({});
  }

  async function loadPatientsAndDoctors(nextPage = page, qVal = appliedQuery, docVal = appliedDoctorFilter, preferredId = "") {
    setLoadingList(true);
    setListError("");
    try {
      const [listRes, docRes] = await Promise.all([
        patientApi.list({
          q: qVal,
          doctorId: docVal,
          page: nextPage,
          limit,
        }),
        patientApi.getDoctors ? patientApi.getDoctors() : Promise.resolve([]),
      ]);

      const items = Array.isArray(listRes?.items) ? listRes.items : [];
      const total = typeof listRes?.total === "number" ? listRes.total : items.length;
      const docList = Array.isArray(docRes) ? docRes : Array.isArray(docRes?.items) ? docRes.items : [];

      setPatients(items);
      setTotalPatients(total);
      setDoctors(docList);

      if (!isCreatingNew && items.length > 0) {
        const targetId = preferredId || selectedPatientId;
        const found = items.find((p) => p.id === targetId) || items[0];
        fillFormFromPatient(found);
      } else if (!isCreatingNew && items.length === 0) {
        fillFormFromPatient(null);
      }
    } catch (err) {
      setListError(err?.message || "Không thể tải danh sách bệnh nhân");
      setPatients([]);
      setTotalPatients(0);
    } finally {
      setLoadingList(false);
    }
  }

  useState(() => {
    const meFn = authApi?.me || api?.me;
    if (typeof meFn === "function") {
      Promise.resolve(meFn())
        .then((u) => {
          const r = u?.role || u?.user?.role;
          if (r) setCurrentUserRole(String(r).toUpperCase());
        })
        .catch(() => {});
    }
    loadPatientsAndDoctors(1, "", "", "");
  });

  function getDoctorName(doctorId) {
    if (!doctorId) return "";
    const doc = doctors.find((d) => d.id === doctorId);
    return doc ? doc.fullName : doctorId;
  }

  function handleFilterSubmit(e) {
    e.preventDefault();
    const qTrim = searchInput.trim();
    setIsCreatingNew(false);
    setAppliedQuery(qTrim);
    setAppliedDoctorFilter(doctorFilter);
    setPage(1);
    loadPatientsAndDoctors(1, qTrim, doctorFilter, "");
  }

  function handleStartCreate() {
    setIsCreatingNew(true);
    setSelectedPatientId("");
    setFormCode("Tự cấp khi lưu");
    setFormBirthYear("");
    setFormFullName("");
    setFormPhone("");
    setFormAddress("");
    setFormDoctorId("");
    setFormNotes("");
    setFormErrors({});
    setSaveNotice("");
  }

  function handleCancelForm() {
    setIsCreatingNew(false);
    setSaveNotice("");
    const current = patients.find((p) => p.id === selectedPatientId) || patients[0] || null;
    fillFormFromPatient(current);
  }

  async function handleSaveForm(e) {
    e.preventDefault();
    setSaveNotice("");
    const nextErrors = {};
    if (!formFullName.trim()) {
      nextErrors.fullName = "Vui lòng nhập họ và tên";
    }
    if (!formBirthYear.trim() || !/^\d{4}$/.test(formBirthYear.trim())) {
      nextErrors.birthYear = "Năm sinh gồm 4 chữ số";
    }
    if (!formPhone.trim()) {
      nextErrors.phone = "Vui lòng nhập số điện thoại";
    }
    if (!formAddress.trim()) {
      nextErrors.address = "Vui lòng nhập địa chỉ";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    setSavingForm(true);
    try {
      const dob = `${formBirthYear.trim()}-01-01`;
      if (isCreatingNew) {
        const created = await patientApi.create({
          fullName: formFullName.trim(),
          dateOfBirth: dob,
          gender: "OTHER",
          phone: formPhone.trim(),
          address: formAddress.trim(),
          assignedDoctorId: formDoctorId || null,
        });
        if (created?.id && formDoctorId && patientApi.assignDoctor) {
          await patientApi.assignDoctor(created.id, { doctorId: formDoctorId });
        }
        setIsCreatingNew(false);
        setAssignmentMeta("Vừa phân công bởi nhân viên phụ trách. Mỗi lần đổi được lưu lịch sử.");
        setSaveNotice("Đã tạo hồ sơ bệnh nhân mới.");
        await loadPatientsAndDoctors(page, appliedQuery, appliedDoctorFilter, created?.id || "");
      } else if (selectedPatientId) {
        await patientApi.update(selectedPatientId, {
          fullName: formFullName.trim(),
          dateOfBirth: dob,
          phone: formPhone.trim(),
          address: formAddress.trim(),
          notes: formNotes,
        });
        if (patientApi.assignDoctor) {
          await patientApi.assignDoctor(selectedPatientId, {
            doctorId: formDoctorId || null,
          });
        }
        setAssignmentMeta("Vừa cập nhật phân công bởi nhân viên phụ trách. Mỗi lần đổi được lưu lịch sử.");
        setSaveNotice("Đã lưu thông tin hành chính và phân công bác sĩ.");
        await loadPatientsAndDoctors(page, appliedQuery, appliedDoctorFilter, selectedPatientId);
      }
    } catch (err) {
      setFormErrors({ submit: err?.message || "Không thể lưu hồ sơ" });
    } finally {
      setSavingForm(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalPatients / limit));
  const startItem = totalPatients === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(totalPatients, page * limit);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: "24px", color: "#0f172a" }}>Bệnh nhân</h1>
          <p style={{ margin: 0, fontSize: "14px", color: "#64748b" }}>
            Tra cứu, tạo hồ sơ hành chính và phân công bác sĩ trong Khoa Tim mạch.
          </p>
        </div>

        {currentUserRole !== "DOCTOR" && (
          <button
            type="button"
            onClick={handleStartCreate}
            style={{
              height: "38px",
              padding: "0 16px",
              borderRadius: "8px",
              border: "none",
              background: "#0f766e",
              color: "#ffffff",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>+</span>
            <span>Tạo hồ sơ mới</span>
          </button>
        )}
      </div>

      <form
        onSubmit={handleFilterSubmit}
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8e4",
          borderRadius: "12px",
          padding: "16px 18px",
          display: "grid",
          gridTemplateColumns: "1.6fr 1fr auto",
          gap: "14px",
          alignItems: "end",
        }}
      >
        <div>
          <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: "#0f172a", marginBottom: "6px" }}>
            Tìm bệnh nhân
          </label>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <input
              type="text"
              placeholder="Nhập mã BN hoặc họ tên..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              style={{
                width: "100%",
                height: "38px",
                padding: "0 36px 0 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "14px",
                boxSizing: "border-box",
              }}
            />
            <span
              style={{
                position: "absolute",
                right: "12px",
                top: "50%",
                transform: "translateY(-50%)",
                display: "flex",
                alignItems: "center",
                pointerEvents: "none",
                color: "#94a3b8",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </span>
          </div>
        </div>

        <div>
          <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: "#0f172a", marginBottom: "6px" }}>
            Bác sĩ phụ trách
          </label>
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            style={{
              width: "100%",
              height: "38px",
              padding: "0 10px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              fontSize: "14px",
            }}
          >
            <option value="">Tất cả bác sĩ trong khoa</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          style={{
            height: "38px",
            padding: "0 16px",
            borderRadius: "8px",
            border: "1px solid #cbd5e1",
            background: "#ffffff",
            color: "#0f172a",
            fontSize: "14px",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          Lọc danh sách
        </button>
      </form>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.45fr 1fr",
          gap: "18px",
          alignItems: "start",
        }}
      >
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8e4",
            borderRadius: "12px",
            padding: "18px",
          }}
        >
          <div style={{ marginBottom: "14px" }}>
            <h2 style={{ margin: "0 0 2px", fontSize: "17px", color: "#0f172a" }}>
              Danh sách bệnh nhân
            </h2>
            <div style={{ fontSize: "13px", color: "#64748b" }}>
              {totalPatients} hồ sơ · trang {page}/{totalPages} · phân trang theo quyền
            </div>
          </div>

          {loadingList ? (
            <StateBlock status="loading" loadingMessage="Đang tải danh sách bệnh nhân..." />
          ) : listError ? (
            <StateBlock
              status="error"
              errorTitle="Lỗi tải danh sách"
              errorMessage={listError}
              onRetry={() => loadPatientsAndDoctors(page, appliedQuery, appliedDoctorFilter, selectedPatientId)}
            />
          ) : patients.length === 0 ? (
            <StateBlock status="empty" emptyTitle="Chưa có hồ sơ bệnh nhân phù hợp" />
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #e2e8e4", color: "#64748b", textAlign: "left" }}>
                    <th style={{ padding: "10px 8px", fontWeight: 600 }}>Mã BN</th>
                    <th style={{ padding: "10px 8px", fontWeight: 600 }}>Họ tên</th>
                    <th style={{ padding: "10px 8px", fontWeight: 600 }}>Liên hệ</th>
                    <th style={{ padding: "10px 8px", fontWeight: 600 }}>Bác sĩ phụ trách</th>
                    <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p) => {
                    const isSelected = !isCreatingNew && p.id === selectedPatientId;
                    const birthYear = p.dateOfBirth ? String(p.dateOfBirth).slice(0, 4) : "";
                    const docName = getDoctorName(p.assignedDoctorId);

                    return (
                      <tr
                        key={p.id}
                        style={{
                          background: isSelected ? "#eef7f4" : "transparent",
                          borderBottom: "1px solid #f1f5f9",
                        }}
                      >
                        <td style={{ padding: "12px 8px", fontWeight: 600, color: "#0f172a", whiteSpace: "nowrap" }}>
                          {p.code}
                        </td>
                        <td style={{ padding: "12px 8px" }}>
                          <div style={{ fontWeight: 600, color: "#0f172a" }}>{p.fullName}</div>
                          {birthYear && (
                            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                              Sinh năm {birthYear}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "12px 8px", color: "#334155", whiteSpace: "nowrap" }}>
                          {p.phone}
                        </td>
                        <td style={{ padding: "12px 8px" }}>
                          {docName ? (
                            <span style={{ color: "#0f172a" }}>{docName}</span>
                          ) : (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "3px 10px",
                                borderRadius: "999px",
                                background: "#fef3c7",
                                color: "#b45309",
                                fontSize: "12px",
                                fontWeight: 600,
                              }}
                            >
                              • Chưa phân công
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "12px 8px", textAlign: "right" }}>
                          <button
                            type="button"
                            onClick={() => {
                              setIsCreatingNew(false);
                              setSaveNotice("");
                              fillFormFromPatient(p);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              color: "#0f766e",
                              fontWeight: 600,
                              cursor: "pointer",
                              fontSize: "13px",
                            }}
                          >
                            Mở
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div
            style={{
              marginTop: "14px",
              paddingTop: "12px",
              borderTop: "1px solid #f1f5f9",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              fontSize: "13px",
              color: "#64748b",
            }}
          >
            <div>
              Hiển thị {startItem}–{endItem} trên {totalPatients} hồ sơ
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  const next = page - 1;
                  setPage(next);
                  loadPatientsAndDoctors(next, appliedQuery, appliedDoctorFilter, selectedPatientId);
                }}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: page <= 1 ? "#94a3b8" : "#0f172a",
                  cursor: page <= 1 ? "not-allowed" : "pointer",
                }}
              >
                {'< Trước'}
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  loadPatientsAndDoctors(next, appliedQuery, appliedDoctorFilter, selectedPatientId);
                }}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: page >= totalPages ? "#94a3b8" : "#0f172a",
                  cursor: page >= totalPages ? "not-allowed" : "pointer",
                }}
              >
                {'Sau >'}
              </button>
            </div>
          </div>

          <div
            style={{
              marginTop: "12px",
              padding: "10px 12px",
              borderRadius: "8px",
              background: "#f8fafc",
              color: "#64748b",
              fontSize: "12.5px",
            }}
          >
            ⓘ Bác sĩ đăng nhập chỉ thấy bệnh nhân được giao và mở hồ sơ chuyên môn (UI-09), không thấy biểu mẫu hành chính.
          </div>
        </div>

        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8e4",
            borderRadius: "12px",
            padding: "18px",
          }}
        >
          <h2 style={{ margin: "0 0 2px", fontSize: "17px", color: "#0f172a" }}>
            Thông tin hành chính
          </h2>
          <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "16px" }}>
            {isCreatingNew
              ? "Tạo hồ sơ bệnh nhân mới"
              : formCode
                ? `Đang xem hồ sơ ${formCode}`
                : "Chọn một hồ sơ bệnh nhân để xem"}
          </div>

          {saveNotice && (
            <div
              style={{
                marginBottom: "14px",
                padding: "10px 12px",
                borderRadius: "8px",
                background: "#ecfdf5",
                color: "#065f46",
                fontSize: "13px",
              }}
            >
              {saveNotice}
            </div>
          )}

          {formErrors.submit && (
            <div style={{ marginBottom: "14px" }}>
              <StateBlock status="error" errorTitle="Lỗi lưu hồ sơ" errorMessage={formErrors.submit} />
            </div>
          )}

          {currentUserRole === "DOCTOR" ? (
            <div
              style={{
                padding: "12px",
                borderRadius: "8px",
                background: "#f8fafc",
                color: "#475569",
                fontSize: "13px",
              }}
            >
              Hồ sơ {formCode || ""} · {formFullName || ""} ({formBirthYear || ""}). Vai trò Bác sĩ chỉ xem hồ sơ được giao và mở hồ sơ chuyên môn, không chỉnh sửa biểu mẫu hành chính.
            </div>
          ) : (
            <form onSubmit={handleSaveForm} noValidate style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "12px" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "6px" }}>
                    <label style={{ fontWeight: 600, color: "#0f172a" }}>Mã bệnh nhân</label>
                    <span style={{ color: "#94a3b8", fontSize: "12px" }}>Duy nhất</span>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={formCode}
                    style={{
                      width: "100%",
                      height: "38px",
                      padding: "0 12px",
                      borderRadius: "8px",
                      border: "1px solid #e2e8e4",
                      background: "#f8fafc",
                      color: "#334155",
                      fontSize: "14px",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: "#0f172a", marginBottom: "6px" }}>
                    Năm sinh
                  </label>
                  <input
                    type="text"
                    value={formBirthYear}
                    onChange={(e) => setFormBirthYear(e.target.value)}
                    style={{
                      width: "100%",
                      height: "38px",
                      padding: "0 12px",
                      borderRadius: "8px",
                      border: formErrors.birthYear ? "1px solid #dc2626" : "1px solid #cbd5e1",
                      fontSize: "14px",
                      boxSizing: "border-box",
                    }}
                  />
                  {formErrors.birthYear && (
                    <div style={{ fontSize: "12px", color: "#dc2626", marginTop: "4px" }}>{formErrors.birthYear}</div>
                  )}
                </div>
              </div>

              <Input
                name="fullName"
                label="Họ và tên"
                value={formFullName}
                error={formErrors.fullName}
                disabled={savingForm}
                onChange={(e) => setFormFullName(e.target.value)}
              />

              <Input
                name="phone"
                label="Số điện thoại"
                value={formPhone}
                error={formErrors.phone}
                disabled={savingForm}
                onChange={(e) => setFormPhone(e.target.value)}
              />

              <Input
                name="address"
                label="Địa chỉ"
                value={formAddress}
                error={formErrors.address}
                disabled={savingForm}
                onChange={(e) => setFormAddress(e.target.value)}
              />

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "6px" }}>
                  <label style={{ fontWeight: 600, color: "#0f172a" }}>Bác sĩ phụ trách</label>
                  <span style={{ color: "#94a3b8", fontSize: "12px" }}>Trong đơn vị</span>
                </div>
                <select
                  value={formDoctorId}
                  disabled={savingForm}
                  onChange={(e) => setFormDoctorId(e.target.value)}
                  style={{
                    width: "100%",
                    height: "38px",
                    padding: "0 10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    fontSize: "14px",
                  }}
                >
                  <option value="">Chưa phân công</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ fontSize: "12.5px", color: "#64748b" }}>
                ↻ {assignmentMeta}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", paddingTop: "6px" }}>
                <button
                  type="button"
                  disabled={savingForm}
                  onClick={handleCancelForm}
                  style={{
                    height: "38px",
                    padding: "0 16px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#334155",
                    fontSize: "14px",
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  style={{
                    height: "38px",
                    padding: "0 16px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#0f766e",
                    color: "#ffffff",
                    fontSize: "14px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {savingForm ? "Đang lưu..." : "✓ Lưu hồ sơ"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/** "28/10 09:32" theo giờ Việt Nam. */
function formatAuditTime(iso) {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("day")}/${get("month")} ${get("hour")}:${get("minute")}`;
}

export function Ui12Page() {
  const [accounts, setAccounts] = useState([]);
  const [totalAccounts, setTotalAccounts] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const limit = 6;

  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [actionReason, setActionReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  const [newUsername, setNewUsername] = useState("");
  const [newRole, setNewRole] = useState("PATIENT");
  const [profileCode, setProfileCode] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [createErrors, setCreateErrors] = useState({});
  const [createErrorMsg, setCreateErrorMsg] = useState("");
  const [createSuccessMsg, setCreateSuccessMsg] = useState("");
  const [submittingCreate, setSubmittingCreate] = useState(false);

  const [auditLogs, setAuditLogs] = useState([]);
  const [newFullName, setNewFullName] = useState("");
  const [profileLookup, setProfileLookup] = useState({ status: "idle", data: null, message: "" });

  const roleLabels = {
    PATIENT: "Bệnh nhân",
    DOCTOR: "Bác sĩ",
    STAFF: "Nhân viên y tế",
    ADMIN: "Quản trị viên",
  };

  async function loadAccounts(nextPage = page, preferredId = "") {
    setLoadingList(true);
    setListError("");
    try {
      const isActiveParam =
        statusFilter === "ACTIVE" ? true : statusFilter === "LOCKED" ? false : "";
      const res = await userApi.list({
        role: roleFilter,
        keyword: keyword.trim(),
        isActive: isActiveParam,
        page: nextPage,
        limit,
      });

      const items = Array.isArray(res?.items) ? res.items : [];
      const total = typeof res?.total === "number" ? res.total : items.length;

      setAccounts(items);
      setTotalAccounts(total);

      if (items.length > 0) {
        const targetId = preferredId || selectedAccountId;
        const found = items.find((a) => a.id === targetId) || items[0];
        setSelectedAccountId(found.id);
      } else {
        setSelectedAccountId("");
      }
    } catch (err) {
      setListError(err?.message || "Không thể tải danh sách tài khoản");
      setAccounts([]);
      setTotalAccounts(0);
    } finally {
      setLoadingList(false);
    }
  }

  useState(() => {
    loadAccounts(1, "");
  });

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) || null;

  const AUDIT_ACTIONS = {
    USER_CREATE: ["Cấp", "Cấp tài khoản mới"],
    USER_LOCK: ["Khóa", "Thu hồi phiên đang mở"],
    USER_UNLOCK: ["Mở khóa", "Khôi phục quyền đăng nhập"],
    USER_RESET_PASSWORD: ["Đặt lại mật khẩu", "Buộc đổi ở lần đăng nhập sau"],
  };

  async function loadAuditLogs() {
    try {
      const res = await userApi.auditLogs({ limit: 5 });
      setAuditLogs(
        (res?.items || []).map((log) => {
          const [verb, sub] = AUDIT_ACTIONS[log.action] || [log.action, ""];
          return {
            id: log.id,
            timeText: formatAuditTime(log.at),
            actor: log.actorName || "Hệ thống",
            actionTitle: `${verb} ${log.targetUsername || ""}`.trim(),
            actionSub: [sub, log.targetProfileCode].filter(Boolean).join(" · "),
            reason: log.reason || "—",
          };
        })
      );
    } catch {
      setAuditLogs([]);
    }
  }

  useEffect(() => {
    loadAuditLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đối chiếu mã hồ sơ với máy chủ khi người dùng ngừng gõ
  useEffect(() => {
    const code = profileCode.trim();
    if (!code) {
      setProfileLookup({ status: "idle", data: null, message: "" });
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      setProfileLookup({ status: "loading", data: null, message: "" });
      try {
        const data = await userApi.lookupProfile({ role: newRole, code });
        if (alive) setProfileLookup({ status: "ok", data, message: "" });
      } catch (err) {
        if (alive) setProfileLookup({ status: "error", data: null, message: err?.message || "Không đối chiếu được mã hồ sơ" });
      }
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [profileCode, newRole]);

  async function handleToggleLock() {
    if (!selectedAccount) return;
    setActionError("");
    setActionSuccess("");
    if (!actionReason.trim()) {
      setActionError("Vui lòng nhập lý do thao tác (bắt buộc).");
      return;
    }

    setSubmittingAction(true);
    try {
      const nextActive = !selectedAccount.isActive;
      await userApi.updateStatus(selectedAccount.id, {
        isActive: nextActive,
        reason: actionReason.trim(),
      });
      loadAuditLogs();
      setActionSuccess(
        nextActive
          ? `Đã mở khóa tài khoản ${selectedAccount.username}. Phiên cũ không tự khôi phục, người dùng đăng nhập lại.`
          : `Đã khóa tài khoản ${selectedAccount.username} và thu hồi phiên cũ.`
      );
      setActionReason("");
      await loadAccounts(page, selectedAccount.id);
    } catch (err) {
      setActionError(err?.message || "Không thể cập nhật trạng thái tài khoản");
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleResetPassword() {
    if (!selectedAccount) return;
    setActionError("");
    setActionSuccess("");
    if (!actionReason.trim()) {
      setActionError("Vui lòng nhập lý do thao tác (bắt buộc).");
      return;
    }

    setSubmittingAction(true);
    try {
      const res = await userApi.resetPassword(selectedAccount.id, { reason: actionReason.trim() });
      const tempPass = res?.temporaryPassword;
      loadAuditLogs();
      setActionSuccess(
        `Đã cấp mật khẩu tạm một lần cho ${selectedAccount.username}: ${tempPass} (buộc đổi ở lần đăng nhập sau).`
      );
      setActionReason("");
      await loadAccounts(page, selectedAccount.id);
    } catch (err) {
      setActionError(err?.message || "Không thể đặt lại mật khẩu");
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleCreateAccount(e) {
    e.preventDefault();
    setCreateErrorMsg("");
    setCreateSuccessMsg("");
    const nextErrors = {};
    if (!newUsername.trim()) {
      nextErrors.username = "Vui lòng nhập tên đăng nhập";
    }
    if (!profileCode.trim()) {
      nextErrors.profileCode = "Vui lòng nhập mã hồ sơ đã có";
    } else if (profileLookup.status === "error") {
      nextErrors.profileCode = profileLookup.message;
    }
    if (newRole !== "PATIENT" && !newFullName.trim()) {
      nextErrors.fullName = "Vui lòng nhập họ tên";
    }

    if (Object.keys(nextErrors).length > 0) {
      setCreateErrors(nextErrors);
      return;
    }

    setSubmittingCreate(true);
    try {
      const created = await userApi.create({
        username: newUsername.trim(),
        role: newRole,
        profileCode: profileCode.trim(),
        fullName: newRole === "PATIENT" ? undefined : newFullName.trim(),
        phone: contactPhone.trim() || undefined,
      });
      loadAuditLogs();
      setCreateSuccessMsg(
        `Đã cấp tài khoản ${created.username} (mật khẩu tạm chỉ hiển thị một lần: ${created.temporaryPassword}).`
      );
      setNewUsername("");
      setProfileCode("");
      setNewFullName("");
      setContactPhone("");
      setCreateErrors({});
      await loadAccounts(1, created?.id || "");
    } catch (err) {
      setCreateErrors(err?.fieldErrors || {});
      setCreateErrorMsg(err?.message || "Không thể cấp tài khoản");
    } finally {
      setSubmittingCreate(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalAccounts / limit));
  const startItem = totalAccounts === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(totalAccounts, page * limit);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div>
        <h1 style={{ margin: "0 0 4px", fontSize: "24px", color: "#0f172a" }}>Quản trị tài khoản</h1>
        <p style={{ margin: 0, fontSize: "14px", color: "#64748b" }}>
          Cấp tài khoản, gắn hồ sơ đã có và quản lý trạng thái. Màn hình này không hiển thị nội dung chuyên môn.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.45fr 1fr",
          gap: "18px",
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8e4",
              borderRadius: "12px",
              padding: "18px",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h2 style={{ margin: "0 0 2px", fontSize: "17px", color: "#0f172a" }}>
                Danh sách tài khoản
              </h2>
              <div style={{ fontSize: "13px", color: "#64748b" }}>
                {totalAccounts} tài khoản
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr 1fr", gap: "12px", alignItems: "end" }}>
<div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }}>
                  Tìm kiếm
                </label>
                <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <input
                    type="text"
                    placeholder="Tên đăng nhập hoặc mã hồ sơ..."
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value);
                      setPage(1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") loadAccounts(1, "");
                    }}
                    style={{
                      width: "100%",
                      height: "36px",
                      padding: "0 36px 0 12px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      fontSize: "13.5px",
                      boxSizing: "border-box",
                    }}
                  />
                    <span
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        display: "flex",
                        alignItems: "center",
                        pointerEvents: "none",
                        color: "#94a3b8",
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.35-4.35" />
                      </svg>
                    </span>
                </div>
              </div>
<div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }}>
                    Vai trò
                  </label>
                  <select
                    value={roleFilter}
                    onChange={(e) => {
                      setRoleFilter(e.target.value);
                      setPage(1);
                    }}
                    style={{
                      width: "100%",
                      height: "36px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      fontSize: "13.5px",
                    }}
                  >
                    <option value="">Tất cả</option>
                    <option value="PATIENT">Bệnh nhân</option>
                    <option value="DOCTOR">Bác sĩ</option>
                    <option value="STAFF">Nhân viên y tế</option>
                    <option value="ADMIN">Quản trị viên</option>
                  </select>
                </div>
<div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }}>
                    Trạng thái
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    style={{
                      width: "100%",
                      height: "36px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      fontSize: "13.5px",
                    }}
                  >
                    <option value="">Tất cả</option>
                    <option value="ACTIVE">Hoạt động</option>
                    <option value="LOCKED">Đã khóa</option>
                  </select>
                </div>
              </div>
            </div>

            {loadingList ? (
              <StateBlock status="loading" loadingMessage="Đang tải danh sách tài khoản..." />
            ) : listError ? (
              <StateBlock
                status="error"
                errorTitle="Lỗi tải danh sách"
                errorMessage={listError}
                onRetry={() => loadAccounts(page, selectedAccountId)}
              />
            ) : accounts.length === 0 ? (
              <StateBlock status="empty" emptyTitle="Không có tài khoản phù hợp" />
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #e2e8e4", color: "#64748b", textAlign: "left" }}>
                      <th style={{ padding: "8px", fontWeight: 600 }}>Tên đăng nhập</th>
                      <th style={{ padding: "8px", fontWeight: 600 }}>Vai trò</th>
                      <th style={{ padding: "8px", fontWeight: 600 }}>Hồ sơ liên kết</th>
                      <th style={{ padding: "8px", fontWeight: 600 }}>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((acc) => {
                      const isSelected = acc.id === selectedAccountId;
                      const isLocked = acc.isActive === false;
                      const isPendingChange = !isLocked && acc.mustChangePassword;

                      return (
                        <tr
                          key={acc.id}
                          onClick={() => {
                            setSelectedAccountId(acc.id);
                            setActionError("");
                            setActionSuccess("");
                          }}
                          style={{
                            cursor: "pointer",
                            background: isSelected ? "#eef7f4" : "transparent",
                            borderBottom: "1px solid #f1f5f9",
                          }}
                        >
                          <td style={{ padding: "10px 8px" }}>
                            <div style={{ fontWeight: 600, color: "#0f172a" }}>{acc.username}</div>
                            <div style={{ fontSize: "12px", color: "#64748b" }}>{acc.fullName}</div>
                          </td>
                          <td style={{ padding: "10px 8px", color: "#334155" }}>
                            {roleLabels[acc.role] || acc.role}
                          </td>
                          <td style={{ padding: "10px 8px", color: "#334155" }}>
                            {acc.profileCode || acc.id}
                          </td>
                          <td style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>
                            {isLocked ? (
                              <span
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: "999px",
                                  background: "#fee2e2",
                                  color: "#b91c1c",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                }}
                              >
                                • Đã khóa
                              </span>
                            ) : isPendingChange ? (
                              <span
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: "999px",
                                  background: "#ffedd5",
                                  color: "#c2410c",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                }}
                              >
                                • Chờ đổi mật khẩu
                              </span>
                            ) : (
                              <span
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: "999px",
                                  background: "#dcfce7",
                                  color: "#15803d",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                }}
                              >
                                • Hoạt động
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div
              style={{
                marginTop: "12px",
                paddingTop: "10px",
                borderTop: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "12.5px",
                color: "#64748b",
              }}
            >
              <div>
                Hiển thị {startItem}–{endItem} trên {totalAccounts} tài khoản
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    const next = page - 1;
                    setPage(next);
                    loadAccounts(next, selectedAccountId);
                  }}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    cursor: page <= 1 ? "not-allowed" : "pointer",
                  }}
                >
                  {'< Trước'}
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    const next = page + 1;
                    setPage(next);
                    loadAccounts(next, selectedAccountId);
                  }}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    cursor: page >= totalPages ? "not-allowed" : "pointer",
                  }}
                >
                  {'Sau >'}
                </button>
              </div>
            </div>
          </div>

          {selectedAccount && (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8e4",
                borderRadius: "12px",
                padding: "18px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                <div style={{ fontWeight: 700, fontSize: "16px", color: "#0f172a" }}>
                  {selectedAccount.username}
                </div>
                <span
                  style={{
                    padding: "3px 10px",
                    borderRadius: "999px",
                    background: selectedAccount.isActive === false ? "#fee2e2" : "#dcfce7",
                    color: selectedAccount.isActive === false ? "#b91c1c" : "#15803d",
                    fontSize: "12px",
                    fontWeight: 600,
                  }}
                >
                  • {selectedAccount.isActive === false ? "Đã khóa" : "Hoạt động"}
                </span>
              </div>
              <div style={{ fontSize: "12.5px", color: "#64748b", marginBottom: "14px" }}>
                {selectedAccount.fullName} · {roleLabels[selectedAccount.role] || selectedAccount.role} · {selectedAccount.profileCode || selectedAccount.id}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", marginBottom: "6px" }}>
                <label style={{ fontWeight: 600, color: "#0f172a" }}>Lý do thao tác</label>
                <span style={{ color: "#94a3b8" }}>Bắt buộc</span>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <input
                  type="text"
                  placeholder="Quên mật khẩu tại quầy"
                  value={actionReason}
                  disabled={submittingAction}
                  onChange={(e) => setActionReason(e.target.value)}
                  style={{
                    flex: "1 1 200px",
                    height: "36px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "13.5px",
                  }}
                />
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={handleToggleLock}
                  style={{
                    height: "36px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #fca5a5",
                    background: "#ffffff",
                    color: "#dc2626",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  🔒 {selectedAccount.isActive === false ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                </button>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={handleResetPassword}
                  style={{
                    height: "36px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#0f172a",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  🔑 Đặt lại mật khẩu
                </button>
              </div>

              {actionError && (
                <div style={{ fontSize: "12.5px", color: "#dc2626", marginTop: "8px" }}>{actionError}</div>
              )}
              {actionSuccess && (
                <div style={{ fontSize: "12.5px", color: "#065f46", marginTop: "8px" }}>{actionSuccess}</div>
              )}

              <div style={{ fontSize: "12px", color: "#64748b", marginTop: "10px" }}>
                ✓ Mỗi thao tác cần xác nhận. Khóa hoặc đặt lại làm phiên cũ mất hiệu lực ngay; không thể khóa quản trị viên hoạt động cuối cùng.
              </div>
            </div>
          )}

          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8e4",
              borderRadius: "12px",
              padding: "18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "12px" }}>
              <h2 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>Lịch sử quản trị</h2>
              <span style={{ fontSize: "12px", color: "#64748b" }}>Không lưu mật khẩu hoặc mật khẩu tạm.</span>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #e2e8e4", color: "#64748b", textAlign: "left" }}>
                    <th style={{ padding: "8px", fontWeight: 600 }}>Thời điểm</th>
                    <th style={{ padding: "8px", fontWeight: 600 }}>Người thực hiện</th>
                    <th style={{ padding: "8px", fontWeight: 600 }}>Hành động</th>
                    <th style={{ padding: "8px", fontWeight: 600 }}>Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "10px 8px", color: "#475569", whiteSpace: "nowrap" }}>{log.timeText}</td>
                      <td style={{ padding: "10px 8px", color: "#334155", whiteSpace: "nowrap" }}>{log.actor}</td>
                      <td style={{ padding: "10px 8px" }}>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>{log.actionTitle}</div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>{log.actionSub}</div>
                      </td>
                      <td style={{ padding: "10px 8px", color: "#334155" }}>{log.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8e4",
            borderRadius: "12px",
            padding: "18px",
          }}
        >
          <h2 style={{ margin: "0 0 2px", fontSize: "17px", color: "#0f172a" }}>Cấp tài khoản mới</h2>
          <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748b" }}>
            Gắn với hồ sơ đã có. Mỗi tài khoản một vai trò.
          </p>

          {createErrorMsg && (
            <div style={{ marginBottom: "12px" }}>
              <StateBlock status="error" errorTitle="Không thể cấp tài khoản" errorMessage={createErrorMsg} />
            </div>
          )}
          {createSuccessMsg && (
            <div
              style={{
                marginBottom: "12px",
                padding: "10px 12px",
                borderRadius: "8px",
                background: "#ecfdf5",
                color: "#065f46",
                fontSize: "13px",
              }}
            >
              {createSuccessMsg}
            </div>
          )}

          <form onSubmit={handleCreateAccount} noValidate style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div>
              <Input
                name="newUsername"
                label="Tên đăng nhập"
                placeholder="ngocquynh.bn2071"
                value={newUsername}
                error={createErrors.username}
                disabled={submittingCreate}
                onChange={(e) => setNewUsername(e.target.value)}
              />
              <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                Không trùng với tài khoản đã có.
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: "#0f172a", marginBottom: "6px" }}>
                Vai trò
              </label>
              <select
                value={newRole}
                disabled={submittingCreate}
                onChange={(e) => setNewRole(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  padding: "0 10px",
                  fontSize: "14px",
                }}
              >
                <option value="PATIENT">Bệnh nhân</option>
                <option value="DOCTOR">Bác sĩ</option>
                <option value="STAFF">Nhân viên y tế</option>
                <option value="ADMIN">Quản trị viên</option>
              </select>
            </div>

            <div>
              <Input
                name="profileCode"
                label="Mã hồ sơ đã có"
                placeholder="BN-2071"
                value={profileCode}
                error={createErrors.profileCode}
                disabled={submittingCreate}
                onChange={(e) => setProfileCode(e.target.value)}
              />
              <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                Mã do nhân viên đối chiếu trước khi cấp.
              </div>
            </div>

            {profileLookup.status === "loading" && (
              <div style={{ fontSize: "13px", color: "var(--muted)" }}>Đang đối chiếu mã hồ sơ…</div>
            )}
            {profileLookup.status === "ok" && (
              <div
                role="status"
                style={{
                  padding: "10px 12px",
                  borderRadius: "8px",
                  background: "var(--success-soft, #e7f5ec)",
                  color: "var(--success, #15803d)",
                  fontSize: "13px",
                }}
              >
                <div style={{ fontWeight: 600 }}>✓ {newRole === "PATIENT" ? "Đã tìm thấy hồ sơ phù hợp" : "Mã nhân viên hợp lệ"}</div>
                <div style={{ color: "var(--ink)" }}>
                  {profileLookup.data?.fullName ? `${profileLookup.data.fullName} · ` : ""}
                  {profileLookup.data?.profileCode}
                </div>
                <div style={{ color: "var(--muted)" }}>
                  {newRole === "PATIENT" ? "Hồ sơ chưa liên kết tài khoản nào" : "Chưa có tài khoản nào dùng mã này"}
                </div>
              </div>
            )}
            {profileLookup.status === "error" && (
              <div
                role="alert"
                style={{
                  padding: "10px 12px",
                  borderRadius: "8px",
                  background: "var(--danger-soft)",
                  color: "var(--danger)",
                  fontSize: "13px",
                }}
              >
                {profileLookup.message}
              </div>
            )}

            {newRole !== "PATIENT" && (
              <Input
                name="newFullName"
                label="Họ tên"
                placeholder="BS. Trần Minh Đức"
                value={newFullName}
                error={createErrors.fullName}
                disabled={submittingCreate}
                onChange={(e) => setNewFullName(e.target.value)}
              />
            )}

            <Input
              name="contactPhone"
              label="Số điện thoại liên hệ"
              placeholder="0905 778 120"
              value={contactPhone}
              disabled={submittingCreate}
              onChange={(e) => setContactPhone(e.target.value)}
            />

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#0f172a", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked
                disabled
                readOnly
              />
              <span>Bắt buộc đổi mật khẩu ở lần đăng nhập đầu</span>
              <span style={{ color: "#94a3b8", marginLeft: "auto" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
            </label>

            <button
              type="submit"
              disabled={submittingCreate}
              style={{
                width: "100%",
                height: "40px",
                borderRadius: "8px",
                border: "none",
                background: "#0f766e",
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {submittingCreate ? (
                "Đang cấp tài khoản..."
              ) : (
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <line x1="19" y1="8" x2="19" y2="14" />
                    <line x1="22" y1="11" x2="16" y2="11" />
                  </svg>
                  <span>Kiểm tra và cấp tài khoản</span>
                </span>
              )}
            </button>

            <div style={{ fontSize: "12px", color: "#64748b", lineHeight: 1.45 }}>
              ⓘ Mật khẩu tạm chỉ hiển thị một lần khi cấp, không xuất hiện trong danh sách hay nhật ký.
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
export { Ui10Page } from "./Ui10Page";

export function Ui11Page() {
  return <EmptyScreen title="Tiếp nhận yêu cầu hỗ trợ" />;
}

export function Ui13Page() {
  return <EmptyScreen title="Thống kê vận hành" />;
}













