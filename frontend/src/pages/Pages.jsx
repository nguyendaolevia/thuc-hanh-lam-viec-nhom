import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { api, ROLE_HOME_PATH } from "../api";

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

export function Ui01LoginPage({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [loginName, setLoginName] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setFieldErrors({});
    setFormError("");
    setSubmitting(true);

    try {
      const user = await api.login({
        login_name: loginName.trim(),
        password,
      });
      if (onLoginSuccess) onLoginSuccess(user);
      navigate(ROLE_HOME_PATH[user.role] || "/ui-02");
    } catch (err) {
      setFieldErrors(err.fieldErrors || {});
      setFormError(err.message || "Đăng nhập không thành công");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={{ maxWidth: "420px", margin: "48px auto", padding: "0 16px" }}>
      <h1>UI-01 Đăng nhập</h1>
      {formError && (
        <div style={{ marginBottom: "16px" }}>
          <StateBlock status="error" errorTitle="Lỗi đăng nhập" errorMessage={formError} />
        </div>
      )}
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <Input
          name="login_name"
          label="Tài khoản"
          value={loginName}
          error={fieldErrors.login_name}
          onChange={(e) => setLoginName(e.target.value)}
        />
        <Input
          name="password"
          label="Mật khẩu"
          type="password"
          value={password}
          error={fieldErrors.password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" variant="primary" loading={submitting}>
          Đăng nhập
        </Button>
      </form>
    </main>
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
export const Ui05Page = () => <EmptyScreen title="UI-05 Lịch tái khám" />;
export const Ui06Page = () => <EmptyScreen title="UI-06 Gửi và theo dõi yêu cầu hỗ trợ" />;
export const Ui07Page = () => <EmptyScreen title="UI-07 Thông báo trong hệ thống" />;
export const Ui08Page = () => <EmptyScreen title="UI-08 Hồ sơ chuyên môn và lập kế hoạch" />;
export const Ui09Page = () => <EmptyScreen title="UI-09 Danh sách và thông tin hành chính bệnh nhân" />;
export const Ui10Page = () => <EmptyScreen title="UI-10 Điều phối lịch và duyệt đổi lịch" />;
export const Ui11Page = () => <EmptyScreen title="UI-11 Tiếp nhận và phản hồi yêu cầu" />;
export const Ui12Page = () => <EmptyScreen title="UI-12 Quản trị tài khoản" />;
export const Ui13Page = () => <EmptyScreen title="UI-13 Thống kê vận hành" />;
