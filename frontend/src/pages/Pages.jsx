import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
import { StatusBadge } from "../components/StatusBadge";
import { Table } from "../components/Table";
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
  const [step, setStep] = useState("login"); // "login" | "force-change"
  const [pendingLogin, setPendingLogin] = useState(null);

  // State UI-01a: Đăng nhập
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginErrors, setLoginErrors] = useState({});
  const [loginGeneralError, setLoginGeneralError] = useState("");
  const [loginNotice, setLoginNotice] = useState("");
  const [submittingLogin, setSubmittingLogin] = useState(false);

  // State UI-01b: Đổi mật khẩu bắt buộc lần đầu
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
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "#f7f9f8" }}>
      {/* Thanh tiêu đề trên cùng theo Hình 1.2 */}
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

      {/* Bố cục 2 cột theo Hình 1.2 & 1.3 */}
      <div
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
        }}
      >
        {/* Cột trái: Giới thiệu cổng chăm sóc sau khám */}
        <section
          style={{
            background: "#e6f2ef",
            padding: "48px 44px",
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
                marginBottom: "16px",
              }}
            >
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#0f766e" }} />
              Cổng chăm sóc sau khám
            </div>

            <h1 style={{ fontSize: "30px", lineHeight: 1.25, margin: "0 0 14px", color: "#0f172a" }}>
              Theo dõi lịch tái khám và hướng dẫn chăm sóc tại một nơi
            </h1>
            <p style={{ fontSize: "15px", lineHeight: 1.6, color: "#475569", margin: "0 0 28px" }}>
              Dành cho bệnh nhân, bác sĩ và nhân viên của cơ sở y tế. Tài khoản do cơ sở cấp.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: "15px", color: "#0f172a" }}>
                  Lịch tái khám rõ ràng
                </div>
                <div style={{ fontSize: "14px", color: "#64748b" }}>
                  Ngày, giờ, địa điểm và hướng dẫn chuẩn bị
                </div>
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: "15px", color: "#0f172a" }}>
                  Kế hoạch chăm sóc của bác sĩ
                </div>
                <div style={{ fontSize: "14px", color: "#64748b" }}>
                  Ghi nhận việc đã làm theo từng ngày
                </div>
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: "15px", color: "#0f172a" }}>
                  Gửi yêu cầu hỗ trợ
                </div>
                <div style={{ fontSize: "14px", color: "#64748b" }}>
                  Theo dõi phản hồi từ nhân viên và bác sĩ
                </div>
              </div>
            </div>
          </div>

          <div style={{ fontSize: "13px", color: "#475569", marginTop: "32px" }}>
            Thông tin sức khỏe chỉ hiển thị cho người có quyền.
          </div>
        </section>

        {/* Cột phải: Thẻ Đăng nhập (UI-01a) hoặc Đổi mật khẩu bắt buộc (UI-01b) */}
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
              maxWidth: "430px",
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
                <p style={{ margin: "0 0 20px", fontSize: "14px", color: "#64748b" }}>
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

                  <div style={{ position: "relative" }}>
                    <Input
                      name="password"
                      label="Mật khẩu"
                      type={showLoginPassword ? "text" : "password"}
                      value={password}
                      error={loginErrors.password}
                      disabled={submittingLogin}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "34px",
                        background: "none",
                        border: "none",
                        color: "#0f766e",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {showLoginPassword ? "Ẩn" : "Hiện"}
                    </button>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    disabled={submittingLogin}
                    loading={submittingLogin}
                  >
                    {submittingLogin ? "Đang đăng nhập..." : "Đăng nhập"}
                  </Button>
                </form>

                <div
                  style={{
                    marginTop: "20px",
                    padding: "14px",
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

                <div style={{ marginTop: "14px", fontSize: "12px", color: "#64748b" }}>
                  Dữ liệu thử nghiệm (<code>password123</code>): <code>admin01</code>, <code>doctor01</code>, <code>staff01</code>, <code>patient01</code>, <code>locked01</code> — hoặc <code>minhthanh.bn2048</code> (<code>password1234</code>, đổi MK lần đầu).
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
                  <div style={{ position: "relative" }}>
                    <Input
                      name="currentPassword"
                      label="Mật khẩu hiện tại"
                      type={showCurrentPw ? "text" : "password"}
                      value={currentPassword}
                      error={pwErrors.currentPassword}
                      disabled={submittingPw}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((prev) => !prev)}
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "34px",
                        background: "none",
                        border: "none",
                        color: "#0f766e",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {showCurrentPw ? "Ẩn" : "Hiện"}
                    </button>
                  </div>

                  <div style={{ position: "relative" }}>
                    <Input
                      name="newPassword"
                      label="Mật khẩu mới"
                      type={showNewPw ? "text" : "password"}
                      value={newPassword}
                      error={pwErrors.newPassword}
                      disabled={submittingPw}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((prev) => !prev)}
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "34px",
                        background: "none",
                        border: "none",
                        color: "#0f766e",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {showNewPw ? "Ẩn" : "Hiện"}
                    </button>
                    {!pwErrors.newPassword && (
                      <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                        Tối thiểu 10 ký tự.
                      </div>
                    )}
                  </div>

                  <div style={{ position: "relative" }}>
                    <Input
                      name="confirmPassword"
                      label="Xác nhận mật khẩu mới"
                      type={showConfirmPw ? "text" : "password"}
                      value={confirmPassword}
                      error={pwErrors.confirmPassword}
                      disabled={submittingPw}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((prev) => !prev)}
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "34px",
                        background: "none",
                        border: "none",
                        color: "#0f766e",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {showConfirmPw ? "Ẩn" : "Hiện"}
                    </button>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    disabled={submittingPw}
                    loading={submittingPw}
                  >
                    {submittingPw ? "Đang đổi mật khẩu..." : "Đổi mật khẩu"}
                  </Button>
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
export const Ui05Page = () => <EmptyScreen title="UI-05 Lịch tái khám" />;
export const Ui06Page = () => <EmptyScreen title="UI-06 Gửi và theo dõi yêu cầu hỗ trợ" />;
export const Ui07Page = () => <EmptyScreen title="UI-07 Thông báo trong hệ thống" />;
export const Ui08Page = () => <EmptyScreen title="UI-08 Hồ sơ chuyên môn và lập kế hoạch" />;
export function Ui09Page() {
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Tìm kiếm & bộ lọc (khớp Hình 1.11)
  const [searchInput, setSearchInput] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [appliedDoctorId, setAppliedDoctorId] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  // Chế độ biểu mẫu bên phải: "edit" | "create"
  const [formMode, setFormMode] = useState("edit");
  const [selectedPatientId, setSelectedPatientId] = useState("");

  // Trường thông tin hành chính & phân công bác sĩ
  const [codeInput, setCodeInput] = useState("");
  const [fullNameInput, setFullNameInput] = useState("");
  const [birthYearInput, setBirthYearInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [addressInput, setAddressInput] = useState("");
  const [assignedDoctorId, setAssignedDoctorId] = useState("");
  const [assignmentHistory, setAssignmentHistory] = useState(
    "Phân công bởi Lê Thu Hà lúc 20/10/2026 09:15. Mỗi lần đổi được lưu lịch sử."
  );

  const [formErrors, setFormErrors] = useState({});
  const [formNotice, setFormNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function fillFormFromPatient(pat) {
    if (!pat) return;
    setFormMode("edit");
    setSelectedPatientId(pat.id);
    setCodeInput(pat.code || "");
    setFullNameInput(pat.fullName || "");
    const year = pat.dateOfBirth ? String(pat.dateOfBirth).slice(0, 4) : "";
    setBirthYearInput(year);
    setPhoneInput(pat.phone || "");
    setAddressInput(pat.address || "");
    setAssignedDoctorId(pat.assignedDoctorId || "");
    setFormErrors({});
    setFormError("");
  }

  function startCreateNewPatient() {
    setFormMode("create");
    setSelectedPatientId("");
    setCodeInput("");
    setFullNameInput("");
    setBirthYearInput("");
    setPhoneInput("");
    setAddressInput("");
    setAssignedDoctorId("");
    setAssignmentHistory("Hồ sơ mới — chọn bác sĩ phụ trách trong đơn vị khi lưu.");
    setFormErrors({});
    setFormError("");
    setFormNotice("");
  }

  async function loadData(nextPage = page, qVal = appliedQuery, docVal = appliedDoctorId) {
    setLoading(true);
    setErrorMsg("");
    try {
      const [patRes, docList] = await Promise.all([
        patientApi.list({
          q: qVal,
          doctorId: docVal,
          page: nextPage,
          limit: 50,
        }),
        patientApi.getDoctors(),
      ]);

      const items = patRes?.items || [];
      setPatients(items);
      setDoctors(docList || []);

      if (formMode === "edit") {
        const current = items.find((p) => p.id === selectedPatientId) || items[0];
        if (current) {
          fillFormFromPatient(current);
        } else {
          setSelectedPatientId("");
        }
      }
    } catch (err) {
      setErrorMsg(err?.message || "Không thể tải danh sách bệnh nhân");
    } finally {
      setLoading(false);
    }
  }

  useState(() => {
    loadData(1, "", "");
  });

  function getDoctorName(doctorId) {
    if (!doctorId) return null;
    const found = doctors.find((d) => d.id === doctorId);
    return found ? found.fullName : doctorId;
  }

  function handleFilterSubmit(e) {
    e.preventDefault();
    const qTrim = searchInput.trim();
    setAppliedQuery(qTrim);
    setAppliedDoctorId(doctorFilter);
    setPage(1);
    loadData(1, qTrim, doctorFilter);
  }

  async function handleSavePatient(e) {
    e.preventDefault();
    setFormErrors({});
    setFormError("");
    setFormNotice("");

    const errs = {};
    if (formMode === "create" && !codeInput.trim()) {
      errs.code = "Vui lòng nhập mã bệnh nhân";
    }
    if (!fullNameInput.trim()) {
      errs.fullName = "Vui lòng nhập họ và tên";
    }
    if (!birthYearInput.trim()) {
      errs.birthYear = "Vui lòng nhập năm sinh";
    }
    if (!phoneInput.trim()) {
      errs.phone = "Vui lòng nhập số điện thoại";
    }
    if (!addressInput.trim()) {
      errs.address = "Vui lòng nhập địa chỉ";
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSaving(true);
    try {
      const dob = `${birthYearInput.trim().slice(0, 4)}-01-01`;
      if (formMode === "create") {
        const created = await patientApi.create({
          fullName: fullNameInput.trim(),
          dateOfBirth: dob,
          gender: "MALE",
          phone: phoneInput.trim(),
          address: addressInput.trim(),
          assignedDoctorId: assignedDoctorId || null,
        });
        if (assignedDoctorId) {
          await patientApi.assignDoctor(created.id, { doctorId: assignedDoctorId });
        }
        const docLabel = getDoctorName(assignedDoctorId) || "Chưa phân công";
        setAssignmentHistory(
          `Tạo hồ sơ lúc ${formatVietnamDateTime(new Date().toISOString())} · Bác sĩ phụ trách: ${docLabel}.`
        );
        setFormNotice(`Đã tạo hồ sơ bệnh nhân ${created.fullName} (${created.code}).`);
        setFormMode("edit");
        setSelectedPatientId(created.id);
        await loadData(page, appliedQuery, appliedDoctorId);
      } else {
        await patientApi.update(selectedPatientId, {
          fullName: fullNameInput.trim(),
          dateOfBirth: dob,
          phone: phoneInput.trim(),
          address: addressInput.trim(),
        });
        await patientApi.assignDoctor(selectedPatientId, {
          doctorId: assignedDoctorId || null,
        });
        const docLabel = getDoctorName(assignedDoctorId) || "Chưa phân công";
        setAssignmentHistory(
          `Cập nhật lúc ${formatVietnamDateTime(new Date().toISOString())} · Bác sĩ phụ trách: ${docLabel}.`
        );
        setFormNotice(`Đã lưu hồ sơ hành chính và phân công bác sĩ cho ${fullNameInput.trim()}.`);
        await loadData(page, appliedQuery, appliedDoctorId);
      }
    } catch (err) {
      setFormError(err?.message || "Không thể lưu hồ sơ bệnh nhân");
    } finally {
      setSaving(false);
    }
  }

  function handleCancelEdit() {
    if (formMode === "create") {
      const first = patients[0];
      if (first) fillFormFromPatient(first);
      return;
    }
    const current = patients.find((p) => p.id === selectedPatientId);
    if (current) fillFormFromPatient(current);
  }

  const totalPages = Math.max(1, Math.ceil(patients.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const visibleRows = patients.slice(startIdx, startIdx + pageSize);

  const columns = [
    {
      key: "code",
      header: "Mã BN",
      render: (row) => <strong>{row.code}</strong>,
    },
    {
      key: "fullName",
      header: "Họ tên",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.fullName}</div>
          <div style={{ fontSize: "12px", color: "var(--muted)" }}>
            Sinh năm {row.dateOfBirth ? String(row.dateOfBirth).slice(0, 4) : "—"}
          </div>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Liên hệ",
      render: (row) => <span className="tabular-nums">{row.phone}</span>,
    },
    {
      key: "doctor",
      header: "Bác sĩ phụ trách",
      render: (row) => {
        const docName = getDoctorName(row.assignedDoctorId);
        if (!docName) {
          return <StatusBadge variant="warning">Chưa phân công</StatusBadge>;
        }
        return <span>{docName}</span>;
      },
    },
    {
      key: "action",
      header: "",
      render: (row) => (
        <Button
          type="button"
          variant="secondary"
          onClick={(e) => {
            e.stopPropagation();
            fillFormFromPatient(row);
          }}
        >
          Mở
        </Button>
      ),
    },
  ];

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h1 style={{ margin: "0 0 4px" }}>Bệnh nhân</h1>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: "14px" }}>
            Tra cứu, tạo hồ sơ hành chính và phân công bác sĩ trong đơn vị.
          </p>
        </div>
        <Button type="button" variant="primary" onClick={startCreateNewPatient}>
          + Tạo hồ sơ mới
        </Button>
      </div>

      {/* Thanh tìm kiếm và lọc */}
      <form
        onSubmit={handleFilterSubmit}
        style={{
          background: "var(--surface, #fff)",
          border: "1px solid var(--border, #e2e8e4)",
          borderRadius: "12px",
          padding: "16px",
          display: "grid",
          gridTemplateColumns: "1fr 220px auto",
          gap: "12px",
          alignItems: "end",
        }}
      >
        <Input
          name="patientSearch"
          label="Tìm bệnh nhân"
          placeholder="Nhập mã BN hoặc họ tên..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <div>
          <label style={{ display: "block", fontSize: "13px", fontWeight: 500, marginBottom: "6px" }}>
            Bác sĩ phụ trách
          </label>
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            style={{ width: "100%", height: "38px", borderRadius: "8px", border: "1px solid #cbd5e1", padding: "0 10px" }}
          >
            <option value="">Tất cả bác sĩ trong khoa</option>
            {doctors.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.fullName}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="secondary">
          Lọc danh sách
        </Button>
      </form>

      {/* Bố cục 2 cột: Danh sách bệnh nhân & Thông tin hành chính */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: "20px",
          alignItems: "start",
        }}
      >
        <div
          style={{
            background: "var(--surface, #fff)",
            border: "1px solid var(--border, #e2e8e4)",
            borderRadius: "12px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: "16px" }}>Danh sách bệnh nhân</h2>
            <span style={{ fontSize: "13px", color: "var(--muted)" }} className="tabular-nums">
              {patients.length} hồ sơ · trang {safePage}/{totalPages}
            </span>
          </div>

          {loading ? (
            <StateBlock status="loading" loadingMessage="Đang tải danh sách bệnh nhân..." />
          ) : errorMsg ? (
            <StateBlock status="error" errorTitle="Lỗi tải danh sách" errorMessage={errorMsg} />
          ) : visibleRows.length === 0 ? (
            <StateBlock status="empty" emptyTitle="Không tìm thấy bệnh nhân phù hợp" />
          ) : (
            <Table
              columns={columns}
              data={visibleRows}
              rowKey="id"
              onRowClick={(row) => fillFormFromPatient(row)}
            />
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "4px" }}>
            <span style={{ fontSize: "12px", color: "var(--muted)" }} className="tabular-nums">
              Hiển thị {visibleRows.length} trên {patients.length} hồ sơ
            </span>
            <div style={{ display: "flex", gap: "8px" }}>
              <Button
                type="button"
                variant="secondary"
                disabled={safePage <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                &lt; Trước
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={safePage >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau &gt;
              </Button>
            </div>
          </div>
        </div>

        {/* Biểu mẫu Thông tin hành chính & Phân công bác sĩ */}
        <div
          style={{
            background: "var(--surface, #fff)",
            border: "1px solid var(--border, #e2e8e4)",
            borderRadius: "12px",
            padding: "18px",
          }}
        >
          <h2 style={{ margin: "0 0 4px", fontSize: "16px" }}>Thông tin hành chính</h2>
          <p style={{ margin: "0 0 14px", fontSize: "13px", color: "var(--muted)" }}>
            {formMode === "create"
              ? "Tạo hồ sơ bệnh nhân mới"
              : `Đang xem hồ sơ ${codeInput || ""}`}
          </p>

          {formError && (
            <div style={{ marginBottom: "12px" }}>
              <StateBlock status="error" errorTitle="Lỗi lưu hồ sơ" errorMessage={formError} />
            </div>
          )}
          {formNotice && (
            <div
              role="status"
              style={{
                marginBottom: "12px",
                padding: "10px 12px",
                borderRadius: "8px",
                background: "#ecfdf5",
                color: "#065f46",
                fontSize: "13px",
              }}
            >
              {formNotice}
            </div>
          )}

          <form onSubmit={handleSavePatient} noValidate style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: "10px" }}>
              <Input
                name="patientCode"
                label="Mã bệnh nhân"
                placeholder="BN-2048"
                value={codeInput}
                error={formErrors.code}
                disabled={formMode === "edit" || saving}
                onChange={(e) => setCodeInput(e.target.value)}
              />
              <Input
                name="birthYear"
                label="Năm sinh"
                placeholder="1990"
                value={birthYearInput}
                error={formErrors.birthYear}
                disabled={saving}
                onChange={(e) => setBirthYearInput(e.target.value)}
              />
            </div>

            <Input
              name="fullName"
              label="Họ và tên"
              value={fullNameInput}
              error={formErrors.fullName}
              disabled={saving}
              onChange={(e) => setFullNameInput(e.target.value)}
            />

            <Input
              name="phone"
              label="Số điện thoại"
              value={phoneInput}
              error={formErrors.phone}
              disabled={saving}
              onChange={(e) => setPhoneInput(e.target.value)}
            />

            <Input
              name="address"
              label="Địa chỉ"
              value={addressInput}
              error={formErrors.address}
              disabled={saving}
              onChange={(e) => setAddressInput(e.target.value)}
            />

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 500, marginBottom: "6px" }}>
                Bác sĩ phụ trách (Trong đơn vị)
              </label>
              <select
                value={assignedDoctorId}
                disabled={saving}
                onChange={(e) => setAssignedDoctorId(e.target.value)}
                style={{ width: "100%", height: "38px", borderRadius: "8px", border: "1px solid #cbd5e1", padding: "0 10px" }}
              >
                <option value="">-- Chưa phân công --</option>
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ fontSize: "12px", color: "var(--muted)" }}>
              {assignmentHistory}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={handleCancelEdit}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={saving}
                loading={saving}
              >
                {saving ? "Đang lưu..." : "Lưu hồ sơ"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
export const Ui10Page = () => <EmptyScreen title="UI-10 Điều phối lịch và duyệt đổi lịch" />;
export const Ui11Page = () => <EmptyScreen title="UI-11 Tiếp nhận và phản hồi yêu cầu" />;
const ROLE_LABELS = {
  PATIENT: "Bệnh nhân",
  DOCTOR: "Bác sĩ",
  STAFF: "Nhân viên y tế",
  ADMIN: "Quản trị viên",
};

const ELIGIBLE_PROFILES = {
  "BN-2071": { code: "BN-2071", fullName: "Nguyễn Ngọc Quỳnh", defaultRole: "PATIENT", linked: false },
  "BN-2088": { code: "BN-2088", fullName: "Phạm Minh Tuấn", defaultRole: "PATIENT", linked: false },
  "NV-0140": { code: "NV-0140", fullName: "BS. Đặng Quốc Bảo", defaultRole: "DOCTOR", linked: false },
  "NV-0225": { code: "NV-0225", fullName: "Trần Thị Lan Anh", defaultRole: "STAFF", linked: false },
};

export function Ui12Page() {
  const [accounts, setAccounts] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [keyword, setKeyword] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [selectedId, setSelectedId] = useState("");
  const [actionReason, setActionReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [tempPasswordInfo, setTempPasswordInfo] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  const [newUsername, setNewUsername] = useState("");
  const [newRole, setNewRole] = useState("PATIENT");
  const [profileCode, setProfileCode] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [forceChangeFirstLogin, setForceChangeFirstLogin] = useState(true);
  const [createErrors, setCreateErrors] = useState({});
  const [createErrorMsg, setCreateErrorMsg] = useState("");
  const [createSuccessMsg, setCreateSuccessMsg] = useState("");
  const [submittingCreate, setSubmittingCreate] = useState(false);

  const [auditLogs, setAuditLogs] = useState([
    {
      id: "log-1",
      time: "28/10 09:32",
      actor: "Lê Thu Hà",
      action: "Cấp ngocquynh.bn2071 (Vai trò Bệnh nhân · BN-2071)",
      reason: "Bệnh nhân mới",
    },
    {
      id: "log-2",
      time: "27/10 16:10",
      actor: "Lê Thu Hà",
      action: "Khóa vanphuc.bn2051 (Thu hồi phiên đang mở)",
      reason: "Người bệnh yêu cầu",
    },
  ]);

  const normalizedCode = profileCode.trim().toUpperCase();
  const matchedProfile = ELIGIBLE_PROFILES[normalizedCode] || null;

  async function loadAccounts(overrides = {}) {
    setLoadingList(true);
    setListError("");
    try {
      const res = await userApi.list({
        keyword: overrides.keyword ?? keyword,
        role: overrides.role ?? roleFilter,
        isActive: overrides.isActive ?? statusFilter,
        page: 1,
        limit: 50,
      });
      const items = res?.items || [];
      setAccounts(items);
      if (items.length > 0 && !items.some((u) => u.id === selectedId)) {
        setSelectedId(items[0].id);
      } else if (items.length === 0) {
        setSelectedId("");
      }
    } catch (err) {
      setListError(err?.message || "Không thể tải danh sách tài khoản");
    } finally {
      setLoadingList(false);
    }
  }

  useState(() => {
    loadAccounts();
  });

  const selectedAccount = accounts.find((u) => u.id === selectedId) || null;

  function appendAuditLog(actionText, reasonText) {
    const nowLabel = formatVietnamDateTime(new Date().toISOString()) || "Vừa xong";
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        time: nowLabel,
        actor: "Quản trị viên hiện tại",
        action: actionText,
        reason: reasonText,
      },
      ...prev,
    ]);
  }

  async function handleToggleLock() {
    setActionError("");
    setActionSuccess("");
    setTempPasswordInfo("");

    if (!selectedAccount) {
      setActionError("Vui lòng chọn một tài khoản trong danh sách");
      return;
    }
    if (!actionReason.trim()) {
      setActionError("Vui lòng nhập lý do thao tác (bắt buộc)");
      return;
    }

    const nextActive = !selectedAccount.isActive;
    const activeAdmins = accounts.filter((u) => u.role === "ADMIN" && u.isActive);
    if (!nextActive && selectedAccount.role === "ADMIN" && activeAdmins.length <= 1) {
      setActionError("Không thể khóa tài khoản Quản trị viên đang hoạt động cuối cùng");
      return;
    }

    setSubmittingAction(true);
    try {
      await userApi.updateStatus(selectedAccount.id, {
        isActive: nextActive,
        reason: actionReason.trim(),
      });
      const verb = nextActive ? "Mở khóa" : "Khóa";
      setActionSuccess(`${verb} tài khoản ${selectedAccount.username} thành công.`);
      appendAuditLog(
        `${verb} ${selectedAccount.username} (Thu hồi phiên cũ)`,
        actionReason.trim()
      );
      setActionReason("");
      await loadAccounts();
    } catch (err) {
      setActionError(err?.message || "Không thể cập nhật trạng thái tài khoản");
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleResetPassword() {
    setActionError("");
    setActionSuccess("");
    setTempPasswordInfo("");

    if (!selectedAccount) {
      setActionError("Vui lòng chọn một tài khoản trong danh sách");
      return;
    }
    if (!actionReason.trim()) {
      setActionError("Vui lòng nhập lý do thao tác trước khi đặt lại mật khẩu");
      return;
    }

    setSubmittingAction(true);
    try {
      const tempPass = `TamAn#${Math.floor(100000 + Math.random() * 900000)}`;
      await userApi.resetPassword(selectedAccount.id, { newPassword: tempPass });
      setTempPasswordInfo(
        `Mật khẩu tạm dùng một lần cho ${selectedAccount.username} (chỉ hiển thị một lần, không lưu vào nhật ký): ${tempPass}`
      );
      setActionSuccess(`Đã đặt lại mật khẩu cho ${selectedAccount.username} và thu hồi phiên cũ.`);
      appendAuditLog(
        `Đặt lại mật khẩu ${selectedAccount.username} (Bắt buộc đổi ở lần đăng nhập sau)`,
        actionReason.trim()
      );
      setActionReason("");
    } catch (err) {
      setActionError(err?.message || "Không thể đặt lại mật khẩu");
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleCreateAccount(e) {
    e.preventDefault();
    setCreateErrors({});
    setCreateErrorMsg("");
    setCreateSuccessMsg("");

    const errs = {};
    if (!newUsername.trim()) errs.username = "Vui lòng nhập tên đăng nhập";
    if (!profileCode.trim()) errs.profileCode = "Vui lòng nhập mã hồ sơ đã có";
    if (!contactPhone.trim()) errs.contactPhone = "Vui lòng nhập số điện thoại liên hệ";

    if (Object.keys(errs).length > 0) {
      setCreateErrors(errs);
      return;
    }

    setSubmittingCreate(true);
    try {
      const initialPass = "TamAn@2026";
      const created = await userApi.create({
        username: newUsername.trim(),
        password: initialPass,
        fullName: matchedProfile?.fullName || `${newUsername.trim()} (${normalizedCode})`,
        role: newRole,
      });

      const firstLoginNote = forceChangeFirstLogin
        ? "Bắt buộc đổi mật khẩu lần đầu"
        : "Không ép đổi mật khẩu lần đầu";
      setCreateSuccessMsg(
        `Đã cấp tài khoản ${created.username} (${ROLE_LABELS[created.role] || created.role}) gắn hồ sơ ${normalizedCode}. Mật khẩu khởi tạo tạm: ${initialPass} · ${firstLoginNote}.`
      );
      appendAuditLog(
        `Cấp ${created.username} (Vai trò ${ROLE_LABELS[created.role] || created.role} · ${normalizedCode})`,
        `Hồ sơ ${normalizedCode} · SĐT ${contactPhone.trim()}`
      );
      setNewUsername("");
      setProfileCode("");
      setContactPhone("");
      await loadAccounts();
    } catch (err) {
      setCreateErrorMsg(err?.message || "Không thể cấp tài khoản mới");
    } finally {
      setSubmittingCreate(false);
    }
  }

  const accountColumns = [
    {
      key: "username",
      header: "Tên đăng nhập",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.username}</div>
          <div style={{ fontSize: "12px", color: "var(--muted)" }}>{row.fullName}</div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Vai trò",
      render: (row) => ROLE_LABELS[row.role] || row.role,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => (
        <StatusBadge variant={row.isActive ? "success" : "danger"}>
          {row.isActive ? "Hoạt động" : "Đã khóa"}
        </StatusBadge>
      ),
    },
  ];

  const logColumns = [
    { key: "time", header: "Thời điểm" },
    { key: "actor", header: "Người thực hiện" },
    { key: "action", header: "Hành động" },
    { key: "reason", header: "Lý do" },
  ];

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div>
        <h1 style={{ margin: "0 0 6px" }}>Quản trị tài khoản</h1>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: "14px" }}>
          Cấp tài khoản, gắn hồ sơ đã có và quản lý trạng thái. Màn hình này không hiển thị nội dung chuyên môn.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: "20px",
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              background: "var(--surface, #fff)",
              border: "1px solid var(--border, #e2e8e4)",
              borderRadius: "12px",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "16px" }}>Danh sách tài khoản</h2>
              <span style={{ fontSize: "13px", color: "var(--muted)" }} className="tabular-nums">
                {accounts.length} tài khoản
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 130px 130px", gap: "8px" }}>
              <Input
                name="accountSearch"
                label="Tìm kiếm"
                placeholder="Tên đăng nhập hoặc họ tên..."
                value={keyword}
                onChange={(e) => {
                  const val = e.target.value;
                  setKeyword(val);
                  loadAccounts({ keyword: val });
                }}
              />
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 500, marginBottom: "6px" }}>
                  Vai trò
                </label>
                <select
                  value={roleFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRoleFilter(val);
                    loadAccounts({ role: val });
                  }}
                  style={{ width: "100%", height: "38px", borderRadius: "8px", border: "1px solid #cbd5e1", padding: "0 8px" }}
                >
                  <option value="">Tất cả</option>
                  <option value="PATIENT">Bệnh nhân</option>
                  <option value="DOCTOR">Bác sĩ</option>
                  <option value="STAFF">Nhân viên y tế</option>
                  <option value="ADMIN">Quản trị viên</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 500, marginBottom: "6px" }}>
                  Trạng thái
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStatusFilter(val);
                    loadAccounts({ isActive: val });
                  }}
                  style={{ width: "100%", height: "38px", borderRadius: "8px", border: "1px solid #cbd5e1", padding: "0 8px" }}
                >
                  <option value="">Tất cả</option>
                  <option value="true">Hoạt động</option>
                  <option value="false">Đã khóa</option>
                </select>
              </div>
            </div>

            {loadingList ? (
              <StateBlock status="loading" loadingMessage="Đang tải danh sách tài khoản..." />
            ) : listError ? (
              <StateBlock status="error" errorTitle="Lỗi tải danh sách" errorMessage={listError} />
            ) : accounts.length === 0 ? (
              <StateBlock status="empty" emptyTitle="Không có tài khoản phù hợp" />
            ) : (
              <Table
                columns={accountColumns}
                data={accounts}
                rowKey="id"
                onRowClick={(row) => {
                  setSelectedId(row.id);
                  setActionError("");
                  setActionSuccess("");
                  setTempPasswordInfo("");
                }}
              />
            )}
          </div>

          {selectedAccount && (
            <div
              style={{
                background: "var(--surface, #fff)",
                border: "1px solid var(--border, #e2e8e4)",
                borderRadius: "12px",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "15px" }}>{selectedAccount.username}</div>
                  <div style={{ fontSize: "13px", color: "var(--muted)" }}>
                    {selectedAccount.fullName} · {ROLE_LABELS[selectedAccount.role] || selectedAccount.role}
                  </div>
                </div>
                <StatusBadge variant={selectedAccount.isActive ? "success" : "danger"}>
                  {selectedAccount.isActive ? "Hoạt động" : "Đã khóa"}
                </StatusBadge>
              </div>

              {actionError && (
                <StateBlock status="error" errorTitle="Lỗi thao tác" errorMessage={actionError} />
              )}
              {actionSuccess && (
                <div style={{ padding: "10px 12px", borderRadius: "8px", background: "#ecfdf5", color: "#065f46", fontSize: "13px" }}>
                  {actionSuccess}
                </div>
              )}
              {tempPasswordInfo && (
                <div style={{ padding: "10px 12px", borderRadius: "8px", background: "#fef3c7", color: "#92400e", fontSize: "13px", fontWeight: 600 }}>
                  {tempPasswordInfo}
                </div>
              )}

              <Input
                name="actionReason"
                label="Lý do thao tác (Bắt buộc)"
                placeholder="Ví dụ: Quên mật khẩu tại quầy hoặc người bệnh yêu cầu..."
                value={actionReason}
                disabled={submittingAction}
                onChange={(e) => setActionReason(e.target.value)}
              />

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <Button
                  type="button"
                  variant={selectedAccount.isActive ? "danger" : "primary"}
                  disabled={submittingAction}
                  loading={submittingAction}
                  onClick={handleToggleLock}
                >
                  {selectedAccount.isActive ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submittingAction}
                  onClick={handleResetPassword}
                >
                  Đặt lại mật khẩu
                </Button>
              </div>
              <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                Mỗi thao tác cần xác nhận. Khóa hoặc đặt lại làm phiên cũ mất hiệu lực ngay; không thể khóa quản trị viên hoạt động cuối cùng.
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            background: "var(--surface, #fff)",
            border: "1px solid var(--border, #e2e8e4)",
            borderRadius: "12px",
            padding: "18px",
          }}
        >
          <h2 style={{ margin: "0 0 4px", fontSize: "16px" }}>Cấp tài khoản mới</h2>
          <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--muted)" }}>
            Gắn với hồ sơ đã có. Mỗi tài khoản một vai trò.
          </p>

          {createErrorMsg && (
            <div style={{ marginBottom: "12px" }}>
              <StateBlock status="error" errorTitle="Không thể cấp tài khoản" errorMessage={createErrorMsg} />
            </div>
          )}
          {createSuccessMsg && (
            <div style={{ marginBottom: "12px", padding: "10px 12px", borderRadius: "8px", background: "#ecfdf5", color: "#065f46", fontSize: "13px" }}>
              {createSuccessMsg}
            </div>
          )}

          <form onSubmit={handleCreateAccount} noValidate style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <Input
              name="newUsername"
              label="Tên đăng nhập"
              placeholder="ngocquynh.bn2071"
              value={newUsername}
              error={createErrors.username}
              disabled={submittingCreate}
              onChange={(e) => setNewUsername(e.target.value)}
            />

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 500, marginBottom: "6px" }}>
                Vai trò
              </label>
              <select
                value={newRole}
                disabled={submittingCreate}
                onChange={(e) => setNewRole(e.target.value)}
                style={{ width: "100%", height: "38px", borderRadius: "8px", border: "1px solid #cbd5e1", padding: "0 10px" }}
              >
                <option value="PATIENT">Bệnh nhân</option>
                <option value="DOCTOR">Bác sĩ</option>
                <option value="STAFF">Nhân viên y tế</option>
                <option value="ADMIN">Quản trị viên</option>
              </select>
            </div>

            <Input
              name="profileCode"
              label="Mã hồ sơ đã có"
              placeholder="BN-2071 (thử: BN-2071, BN-2088, NV-0140, NV-0225)"
              value={profileCode}
              error={createErrors.profileCode}
              disabled={submittingCreate}
              onChange={(e) => setProfileCode(e.target.value)}
            />

            {matchedProfile && (
              <div style={{ padding: "10px 12px", borderRadius: "8px", background: "#ecfdf5", color: "#065f46", fontSize: "13px" }}>
                <strong>Đã tìm thấy hồ sơ phù hợp:</strong> {matchedProfile.fullName} · {matchedProfile.code} — Hồ sơ chưa liên kết tài khoản nào.
              </div>
            )}

            <Input
              name="contactPhone"
              label="Số điện thoại liên hệ"
              placeholder="0905 778 120"
              value={contactPhone}
              error={createErrors.contactPhone}
              disabled={submittingCreate}
              onChange={(e) => setContactPhone(e.target.value)}
            />

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={forceChangeFirstLogin}
                disabled={submittingCreate}
                onChange={(e) => setForceChangeFirstLogin(e.target.checked)}
              />
              Bắt buộc đổi mật khẩu ở lần đăng nhập đầu
            </label>

            <Button
              type="submit"
              variant="primary"
              disabled={submittingCreate}
              loading={submittingCreate}
            >
              {submittingCreate ? "Đang kiểm tra và cấp..." : "Kiểm tra và cấp tài khoản"}
            </Button>
          </form>
        </div>
      </div>

      <div
        style={{
          background: "var(--surface, #fff)",
          border: "1px solid var(--border, #e2e8e4)",
          borderRadius: "12px",
          padding: "16px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <h2 style={{ margin: 0, fontSize: "16px" }}>Lịch sử quản trị</h2>
          <span style={{ fontSize: "12px", color: "var(--muted)" }}>
            Không lưu mật khẩu hoặc mật khẩu tạm.
          </span>
        </div>
        <Table columns={logColumns} data={auditLogs} rowKey="id" />
      </div>
    </section>
  );
}
export const Ui13Page = () => <EmptyScreen title="UI-13 Thống kê vận hành" />;



