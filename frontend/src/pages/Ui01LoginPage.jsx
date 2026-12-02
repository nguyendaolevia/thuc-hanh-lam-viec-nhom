import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi, patientApi, userApi, api, ROLE_HOME_PATH } from "../api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Table } from "../components/Table";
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

