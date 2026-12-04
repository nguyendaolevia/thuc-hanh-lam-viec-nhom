// UI-01 Đăng nhập và đổi mật khẩu lần đầu — theo Figma "UI sau khi đồng bộ".
import { useState } from "react";
import { authApi } from "../api";
import { Icon } from "./aptIcons";
import "./login.css";

const FEATURES = [
  { icon: "calendar", title: "Lịch tái khám rõ ràng", desc: "Ngày, giờ, địa điểm và hướng dẫn chuẩn bị" },
  { icon: "clipboard", title: "Kế hoạch chăm sóc của bác sĩ", desc: "Ghi nhận việc đã làm theo từng ngày" },
  { icon: "message", title: "Gửi yêu cầu hỗ trợ", desc: "Theo dõi phản hồi từ nhân viên và bác sĩ" },
];

/** Lỗi máy chủ trả về cho form đổi mật khẩu → gắn vào đúng ô. */
const PW_FIELD_BY_CODE = {
  WRONG_PASSWORD: "currentPassword",
  SAME_PASSWORD: "newPassword",
  WEAK_PASSWORD: "newPassword",
};

function PasswordField({ id, label, value, error, hint, disabled, autoComplete, onChange }) {
  const [visible, setVisible] = useState(false);
  const describedBy = error || hint ? `${id}-msg` : undefined;
  return (
    <div className="lg-field">
      <label htmlFor={id}>{label}</label>
      <div className="lg-control">
        <input
          id={id}
          className="lg-input lg-input--pw"
          type={visible ? "text" : "password"}
          value={value}
          disabled={disabled}
          autoComplete={autoComplete}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="lg-eye"
          aria-label={visible ? `Ẩn ${label.toLowerCase()}` : `Hiện ${label.toLowerCase()}`}
          aria-pressed={visible}
          disabled={disabled}
          onClick={() => setVisible((v) => !v)}
        >
          <Icon name={visible ? "eye" : "eyeOff"} size={18} />
        </button>
      </div>
      {error ? (
        <p id={describedBy} className="lg-error">{error}</p>
      ) : hint ? (
        <p id={describedBy} className="lg-hint">{hint}</p>
      ) : null}
    </div>
  );
}

function Box({ tone, icon, title, children, role }) {
  return (
    <div className={`lg-box lg-box--${tone}`} role={role}>
      <Icon name={icon} size={18} />
      <div>
        {title && <strong>{title}</strong>}
        {children}
      </div>
    </div>
  );
}

function LoginForm({ onLoginSuccess, notice, onClearNotice }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setFailure("");
    onClearNotice?.();

    const next = {};
    if (!username.trim()) next.username = "Vui lòng nhập tài khoản";
    if (!password.trim()) next.password = "Vui lòng nhập mật khẩu";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      const result = await authApi.login({ username: username.trim(), password });
      await onLoginSuccess(result);
    } catch (err) {
      // Giữ mật khẩu khi lỗi mạng để người dùng thử lại dễ dàng; chỉ xóa khi sai thông tin/tài khoản bị khóa.
      if (err?.status !== 0) {
        setPassword("");
      }
      setFailure(err?.message || "Không thể đăng nhập. Vui lòng thử lại.");
      setSubmitting(false);
    }
  }

  return (
    <>
      <h2>Đăng nhập</h2>
      <p className="lg-card__sub">Dùng tài khoản do cơ sở y tế cấp cho bạn.</p>

      {notice && !failure && (
        <Box tone={notice.tone} icon={notice.tone === "success" ? "check" : "info"} role="status">
          {notice.text}
        </Box>
      )}
      {failure && (
        <Box tone="error" icon="alert" title="Không thể đăng nhập" role="alert">
          {failure}
        </Box>
      )}

      <form className="lg-form" onSubmit={handleSubmit} noValidate>
        <div className="lg-field">
          <label htmlFor="login-username">Tài khoản</label>
          <input
            id="login-username"
            className="lg-input"
            value={username}
            disabled={submitting}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={errors.username ? "true" : undefined}
            aria-describedby={errors.username ? "login-username-msg" : undefined}
            onChange={(e) => {
              setUsername(e.target.value);
              if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
              if (failure) setFailure("");
            }}
          />
          {errors.username && <p id="login-username-msg" className="lg-error">{errors.username}</p>}
        </div>

        <PasswordField
          id="login-password"
          label="Mật khẩu"
          value={password}
          error={errors.password}
          disabled={submitting}
          autoComplete="current-password"
          onChange={(val) => {
            setPassword(val);
            if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            if (failure) setFailure("");
          }}
        />

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "-6px" }}>
          <button
            type="button"
            className="lg-link"
            style={{ fontSize: "13.5px" }}
            aria-expanded={showForgotHelp}
            onClick={() => setShowForgotHelp((v) => !v)}
          >
            Quên mật khẩu?
          </button>
        </div>

        <button type="submit" className="lg-submit" disabled={submitting}>
          <Icon name="arrowRight" size={18} />
          {submitting ? "Đang đăng nhập…" : "Đăng nhập"}
        </button>
      </form>

      {showForgotHelp ? (
        <Box tone="info" icon="info" title="Hướng dẫn cấp lại mật khẩu" role="status">
          Vui lòng liên hệ quầy tiếp nhận tại cơ sở y tế hoặc gọi Hotline 1900 1234 để được xác minh danh tính và cấp mật khẩu tạm mới.
        </Box>
      ) : (
        <Box tone="info" icon="info" title="Chưa có tài khoản hoặc quên mật khẩu?">
          Vui lòng liên hệ quầy tiếp nhận hoặc gọi 1900 1234. Hệ thống không hỗ trợ tự đăng ký.
        </Box>
      )}
    </>
  );
}

function ChangePasswordForm({ username, onPasswordChanged, onSwitchAccount }) {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (failure) setFailure("");
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setFailure("");

    const next = {};
    if (!form.currentPassword) next.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
    if (!form.newPassword) next.newPassword = "Vui lòng nhập mật khẩu mới";
    else if (form.newPassword.length < 10) next.newPassword = "Mật khẩu mới cần tối thiểu 10 ký tự.";
    else if (!/\p{L}/u.test(form.newPassword) || !/\d/.test(form.newPassword)) {
      next.newPassword = "Mật khẩu mới cần có cả chữ và số.";
    }
    if (!form.confirmPassword) next.confirmPassword = "Vui lòng nhập lại mật khẩu mới";
    else if (form.newPassword && form.confirmPassword !== form.newPassword) {
      next.confirmPassword = "Mật khẩu xác nhận chưa khớp.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      await authApi.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      // Backend đã thu hồi toàn bộ phiên và authApi.changePassword đã xóa token cục bộ; chuyển thẳng về form đăng nhập.
      onPasswordChanged();
    } catch (err) {
      const field = PW_FIELD_BY_CODE[err?.code];
      if (field) {
        setErrors({ [field]: err.message });
      } else if (err?.fieldErrors && Object.keys(err.fieldErrors).length) {
        setErrors(err.fieldErrors);
      } else {
        setFailure(err?.message || "Không thể đổi mật khẩu. Vui lòng thử lại.");
      }
      setSubmitting(false);
    }
  }

  return (
    <>
      <h2>Đổi mật khẩu</h2>
      <p className="lg-card__sub">Tài khoản: {username}</p>

      <Box tone="warn" icon="lock">
        Tài khoản vừa được cấp hoặc đặt lại. Bạn cần đổi mật khẩu trước khi tiếp tục.
      </Box>
      {failure && (
        <Box tone="error" icon="alert" title="Không thể đổi mật khẩu" role="alert">
          {failure}
        </Box>
      )}

      <form className="lg-form" onSubmit={handleSubmit} noValidate>
        <PasswordField
          id="current-password"
          label="Mật khẩu hiện tại"
          value={form.currentPassword}
          error={errors.currentPassword}
          disabled={submitting}
          autoComplete="current-password"
          onChange={set("currentPassword")}
        />
        <PasswordField
          id="new-password"
          label="Mật khẩu mới"
          value={form.newPassword}
          error={errors.newPassword}
          hint="Tối thiểu 10 ký tự, có cả chữ và số."
          disabled={submitting}
          autoComplete="new-password"
          onChange={set("newPassword")}
        />
        <PasswordField
          id="confirm-password"
          label="Xác nhận mật khẩu mới"
          value={form.confirmPassword}
          error={errors.confirmPassword}
          disabled={submitting}
          autoComplete="new-password"
          onChange={set("confirmPassword")}
        />

        <button type="submit" className="lg-submit" disabled={submitting}>
          <Icon name="check" size={18} />
          {submitting ? "Đang đổi mật khẩu…" : "Đổi mật khẩu"}
        </button>
      </form>

      <p className="lg-foot">
        Sau khi đổi thành công, bạn cần đăng nhập lại.{" "}
        <button type="button" className="lg-link" onClick={onSwitchAccount} disabled={submitting}>
          Dùng tài khoản khác
        </button>
      </p>
    </>
  );
}

/**
 * forceChangeUser: người đang đăng nhập nhưng còn phải đổi mật khẩu (máy chủ chặn mọi API khác).
 * sessionNotice: lời nhắn khi bị đưa về đây, ví dụ phiên hết hạn.
 */
export function Ui01LoginPage({
  onLoginSuccess,
  sessionNotice,
  forceChangeUser,
  onPasswordChanged,
  onSwitchAccount,
}) {
  const [changedNotice, setChangedNotice] = useState(null);
  const notice = changedNotice || (sessionNotice ? { tone: "info", text: sessionNotice } : null);

  return (
    <div className="lg">
      <header className="lg-top">
        <div className="lg-brand">
          <span className="lg-brand__mark" aria-hidden="true">
            <Icon name="plus" size={20} />
          </span>
          <div>
            <div className="lg-brand__name">Tâm An Care</div>
            <div className="lg-brand__sub">Chăm sóc sau khám</div>
          </div>
        </div>
        <a className="lg-help" href="tel:19001234">
          <Icon name="phone" size={18} />
          <span><span className="lg-help__lead">Cần hỗ trợ? </span>Gọi 1900 1234</span>
        </a>
      </header>

      <div className="lg-body">
        <section className="lg-intro">
          <div>
            <p className="lg-eyebrow">Cổng chăm sóc sau khám</p>
            <h1>Theo dõi lịch tái khám và hướng dẫn chăm sóc tại một nơi</h1>
            <p className="lg-lead">
              Dành cho bệnh nhân, bác sĩ và nhân viên của cơ sở y tế. Tài khoản do cơ sở cấp.
            </p>
            <ul className="lg-features">
              {FEATURES.map((f) => (
                <li key={f.icon}>
                  <span className="lg-features__icon" aria-hidden="true">
                    <Icon name={f.icon} size={20} />
                  </span>
                  <div>
                    <strong>{f.title}</strong>
                    <span>{f.desc}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="lg-trust">
            <Icon name="shield" size={16} />
            Thông tin sức khỏe chỉ hiển thị cho người có quyền.
          </p>
        </section>

        <main className="lg-main">
          <div className="lg-card">
            {forceChangeUser ? (
              <ChangePasswordForm
                username={forceChangeUser.username}
                onPasswordChanged={() => {
                  setChangedNotice({
                    tone: "success",
                    text: "Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.",
                  });
                  onPasswordChanged();
                }}
                onSwitchAccount={onSwitchAccount}
              />
            ) : (
              <LoginForm
                onLoginSuccess={onLoginSuccess}
                notice={notice}
                onClearNotice={() => setChangedNotice(null)}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
