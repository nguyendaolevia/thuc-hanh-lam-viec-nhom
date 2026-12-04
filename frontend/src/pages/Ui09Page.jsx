import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { patientApi } from "../api";
import { useAuth } from "../App";
import { Input } from "../components/Input";
import { StateBlock } from "../components/StateBlock";
export function Ui09Page() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const currentUserRole = String(currentUser?.role || "STAFF").toUpperCase();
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
    if (patient.assignedByName || patient.assignedAt) {
      setAssignmentMeta(
        `Phân công gần nhất: ${patient.assignedByName || "nhân viên phụ trách"}${
          patient.assignedAtLabel ? ` lúc ${patient.assignedAtLabel}` : ""
        }. Mỗi lần đổi được lưu lịch sử.`
      );
    }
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
    const yearNum = Number(formBirthYear.trim());
    const thisYear = new Date().getFullYear();
    if (!/^\d{4}$/.test(formBirthYear.trim()) || yearNum < 1900 || yearNum > thisYear) {
      nextErrors.birthYear = "Năm sinh phải từ 1900 đến năm hiện tại";
    }
    const cleanPhone = formPhone.replace(/[\s.-]/g, "");
    if (!cleanPhone) {
      nextErrors.phone = "Vui lòng nhập số điện thoại";
    } else if (!/^0\d{9}$/.test(cleanPhone)) {
      nextErrors.phone = "SĐT phải gồm 10 chữ số, bắt đầu bằng 0";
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
        const previous = patients.find((p) => p.id === selectedPatientId);
        // Chỉ ghi lịch sử phân công khi thật sự đổi bác sĩ.
        if (formDoctorId && formDoctorId !== (previous?.assignedDoctorId || "") && patientApi.assignDoctor) {
          await patientApi.assignDoctor(selectedPatientId, { doctorId: formDoctorId });
        }
        setAssignmentMeta("Vừa cập nhật phân công bởi nhân viên phụ trách. Mỗi lần đổi được lưu lịch sử.");
        setSaveNotice("Đã lưu thông tin hành chính và phân công bác sĩ.");
        await loadPatientsAndDoctors(page, appliedQuery, appliedDoctorFilter, selectedPatientId);
      }
    } catch (err) {
      const fe = err?.fieldErrors || {};
      const mapped = {
        fullName: fe.fullName,
        birthYear: fe.dateOfBirth,
        phone: fe.phone,
        address: fe.address,
      };
      if (Object.values(mapped).some(Boolean)) {
        setFormErrors(mapped);
      } else {
        setFormErrors({ submit: err?.message || "Không thể lưu hồ sơ" });
      }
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
            Tra cứu, tạo hồ sơ hành chính và phân công bác sĩ trong khoa của bạn.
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
                              if (currentUserRole === "DOCTOR") {
                                // TC-3.1-03: bác sĩ mở hồ sơ chuyên môn của đúng bệnh nhân.
                                navigate(`/ui-08?patientId=${encodeURIComponent(p.id)}`);
                                return;
                              }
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

