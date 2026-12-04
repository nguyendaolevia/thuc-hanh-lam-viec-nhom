import { useCallback, useEffect, useState } from "react";
import { patientRecordApi } from "../api";
import { StateBlock } from "../components/StateBlock";

export const Ui03Page = () => {
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrs, setFieldErrs] = useState({});
  const [bannerMsg, setBannerMsg] = useState("");

  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [formError, setFormError] = useState("");
  const [savingContact, setSavingContact] = useState(false);

  const [selectedEncounterId, setSelectedEncounterId] = useState("");
  const [isWide, setIsWide] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 960 : true
  );

  useEffect(() => {
    function handleResize() {
      setIsWide(window.innerWidth >= 960);
    }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const loadRecord = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await patientRecordApi.getRecord();
      setRecord(data);
      setPhone(data.profile?.phone || "");
      setAddress(data.profile?.address || "");
      const firstEnc = data.approvedEncounters?.[0];
      setSelectedEncounterId(firstEnc ? firstEnc.id : "");
    } catch (err) {
      setErrorMsg(err?.message || "Không thể tải hồ sơ và lịch sử sau khám.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecord();
  }, [loadRecord]);

  function handleCancelContact() {
    setPhone(record?.profile?.phone || "");
    setAddress(record?.profile?.address || "");
    setFormError("");
    setFieldErrs({});
    setBannerMsg("");
  }

  async function handleSaveContact(e) {
    e.preventDefault();
    if (savingContact) return;
    setFormError("");
    setBannerMsg("");

    const nextErrs = {};
    const cleanPhone = String(phone || "").replace(/[\s.-]/g, "");
    if (!cleanPhone) {
      nextErrs.phone = "Vui lòng nhập số điện thoại liên hệ.";
    } else if (!/^0\d{9}$/.test(cleanPhone)) {
      nextErrs.phone = "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.";
    }
    if (!String(address || "").trim()) {
      nextErrs.address = "Vui lòng nhập địa chỉ liên hệ.";
    }
    setFieldErrs(nextErrs);
    if (Object.keys(nextErrs).length > 0) {
      return;
    }

    setSavingContact(true);
    try {
      const res = await patientRecordApi.updateContact({ phone, address });
      setRecord((prev) => (prev ? { ...prev, profile: res.profile } : prev));
      setPhone(res.profile.phone);
      setAddress(res.profile.address);
      setBannerMsg(res.message);
    } catch (err) {
      const errs = err?.fieldErrors || {};
      if (errs.phone || errs.address) {
        setFieldErrs({ phone: errs.phone, address: errs.address });
      } else {
        setFormError(err?.message || "Không thể cập nhật thông tin liên hệ.");
      }
    } finally {
      setSavingContact(false);
    }
  }

  if (loading && !record) {
    return (
      <div style={{ padding: "24px 0" }}>
        <StateBlock
          status="loading"
          loadingMessage="Đang tải hồ sơ cá nhân và lịch sử khám..."
        />
      </div>
    );
  }

  if (errorMsg && !record) {
    return (
      <div style={{ padding: "24px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
        <StateBlock
          status="error"
          errorTitle="Không thể tải hồ sơ"
          errorMessage={errorMsg}
        />
        <div>
          <button
            type="button"
            onClick={loadRecord}
            style={{
              padding: "9px 16px",
              borderRadius: "var(--radius-btn, 10px)",
              border: "1px solid var(--line-strong, #c2d4ce)",
              background: "#ffffff",
              color: "var(--ink, #1a2e2b)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const profile = record?.profile;
  const encounters = Array.isArray(record?.approvedEncounters) ? record.approvedEncounters : [];
  const activeEncounter =
    encounters.find((enc) => enc.id === selectedEncounterId) || encounters[0] || null;
  const guidanceList = Array.isArray(activeEncounter?.guidanceItems)
    ? activeEncounter.guidanceItems
    : [];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "18px",
        maxWidth: "100%",
        boxSizing: "border-box",
      }}
    >
      <div>
        <h1
          style={{
            margin: "0 0 4px",
            fontSize: "26px",
            fontWeight: 700,
            color: "var(--ink, #1a2e2b)",
            lineHeight: 1.25,
          }}
        >
          Hồ sơ của tôi
        </h1>
        <p style={{ margin: 0, fontSize: "13.5px", color: "var(--muted, #4a5e5b)" }}>
          Xem thông tin đã đối chiếu và tóm tắt lần khám đã được bác sĩ duyệt. Bạn chỉ cập nhật được thông tin liên hệ.
        </p>
      </div>

      {bannerMsg && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "10px",
            background: "var(--accent-soft, #e3f2ef)",
            border: "1px solid var(--line, #dce4e2)",
            color: "var(--accent, #0f766e)",
            fontSize: "13.5px",
            fontWeight: 600,
          }}
        >
          {bannerMsg}
        </div>
      )}

      {/* Bố cục 2 cột như Hình 1.5 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isWide ? "minmax(0, 1fr) minmax(0, 1.45fr)" : "minmax(0, 1fr)",
          gap: "18px",
          alignItems: "start",
        }}
      >
        {/* Cột trái: 1. Thông tin định danh + 2. Liên hệ */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", minWidth: 0 }}>
          <section
            style={{
              background: "#ffffff",
              border: "1px solid var(--line, #dce4e2)",
              borderRadius: "var(--radius, 14px)",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <h2 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                Thông tin định danh
              </h2>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  background: "#dcfce7",
                  color: "#15803d",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#16a34a" }} />
                {profile?.verifiedLabel || "Đã đối chiếu"}
              </span>
            </div>

            {[
              { label: "Mã bệnh nhân", value: profile?.code || "" },
              { label: "Họ và tên", value: profile?.fullName || "" },
              { label: "Năm sinh", value: profile?.birthYear || "" },
            ].map((field) => (
              <div key={field.label} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "var(--ink, #1a2e2b)",
                  }}
                >
                  <span>{field.label}</span>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </label>
                <input
                  type="text"
                  readOnly
                  value={field.value}
                  style={{
                    height: "42px",
                    padding: "0 14px",
                    borderRadius: "10px",
                    border: "1px solid #d7e2de",
                    background: "#eef3f1",
                    color: "#64748b",
                    fontSize: "14px",
                  }}
                />
              </div>
            ))}

            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "7px",
                fontSize: "12px",
                color: "#64748b",
                lineHeight: 1.45,
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#64748b"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ flexShrink: 0, marginTop: "1px" }}
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span>Thông tin sai? Vui lòng liên hệ quầy tiếp nhận để được đối chiếu lại.</span>
            </div>
          </section>

          <form
            onSubmit={handleSaveContact}
            style={{
              background: "#ffffff",
              border: "1px solid var(--line, #dce4e2)",
              borderRadius: "var(--radius, 14px)",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div>
              <h2 style={{ margin: "0 0 2px", fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                Liên hệ
              </h2>
              <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)" }}>
                Thông tin bạn được phép cập nhật.
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label htmlFor="ui03-phone" style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                  Số điện thoại
                </label>
                <span style={{ fontSize: "11.5px", color: "var(--muted, #4a5e5b)" }}>Bắt buộc</span>
              </div>
              <input
                id="ui03-phone"
                type="text"
                value={phone}
                disabled={savingContact}
                aria-invalid={Boolean(fieldErrs.phone)}
                aria-describedby={fieldErrs.phone ? "ui03-phone-error" : undefined}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setFormError("");
                  setFieldErrs((prev) => ({ ...prev, phone: undefined }));
                }}
                style={{
                  height: "40px",
                  padding: "0 12px",
                  borderRadius: "8px",
                  border: fieldErrs.phone ? "1px solid var(--danger, #b91c1c)" : "1px solid var(--line-strong, #c2d4ce)",
                  background: "#ffffff",
                  color: "var(--ink, #1a2e2b)",
                  fontSize: "13.5px",
                }}
              />
              {fieldErrs.phone && (
                <span id="ui03-phone-error" style={{ fontSize: "12px", color: "var(--danger, #b91c1c)" }}>
                  {fieldErrs.phone}
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label htmlFor="ui03-address" style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                  Địa chỉ
                </label>
                <span style={{ fontSize: "11.5px", color: "var(--muted, #4a5e5b)" }}>Bắt buộc</span>
              </div>
              <input
                id="ui03-address"
                type="text"
                value={address}
                disabled={savingContact}
                aria-invalid={Boolean(fieldErrs.address)}
                aria-describedby={fieldErrs.address ? "ui03-address-error" : undefined}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setFormError("");
                  setFieldErrs((prev) => ({ ...prev, address: undefined }));
                }}
                style={{
                  height: "40px",
                  padding: "0 12px",
                  borderRadius: "8px",
                  border: fieldErrs.address ? "1px solid var(--danger, #b91c1c)" : "1px solid var(--line-strong, #c2d4ce)",
                  background: "#ffffff",
                  color: "var(--ink, #1a2e2b)",
                  fontSize: "13.5px",
                }}
              />
              {fieldErrs.address && (
                <span id="ui03-address-error" style={{ fontSize: "12px", color: "var(--danger, #b91c1c)" }}>
                  {fieldErrs.address}
                </span>
              )}
            </div>

            {formError && (
              <div style={{ fontSize: "12.5px", color: "var(--danger, #b91c1c)", fontWeight: 500 }}>
                {formError}
              </div>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
              <button
                type="button"
                disabled={savingContact}
                onClick={handleCancelContact}
                style={{
                  padding: "9px 14px",
                  borderRadius: "var(--radius-btn, 10px)",
                  border: "1px solid var(--line-strong, #c2d4ce)",
                  background: "#ffffff",
                  color: "var(--ink, #1a2e2b)",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: savingContact ? "not-allowed" : "pointer",
                  opacity: savingContact ? 0.65 : 1,
                }}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingContact}
                style={{
                  padding: "9px 16px",
                  borderRadius: "var(--radius-btn, 10px)",
                  border: "none",
                  background: "var(--accent, #0f766e)",
                  color: "var(--accent-ink, #ffffff)",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: savingContact ? "not-allowed" : "pointer",
                  opacity: savingContact ? 0.65 : 1,
                }}
              >
                {savingContact ? "Đang lưu..." : "✓ Lưu liên hệ"}
              </button>
            </div>
          </form>
        </div>

        {/* Cột phải: 3. Lần khám + 4. Tóm tắt lần khám */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", minWidth: 0 }}>
          <section
            style={{
              background: "#ffffff",
              border: "1px solid var(--line, #dce4e2)",
              borderRadius: "var(--radius, 14px)",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div>
              <h2 style={{ margin: "0 0 2px", fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                Lần khám
              </h2>
              <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)" }}>
                Chọn một lần khám để xem bản tóm tắt đã duyệt.
              </div>
            </div>

            {encounters.length === 0 ? (
              <StateBlock
                status="empty"
                emptyTitle="Chưa có lần khám đã duyệt"
                emptyDescription="Các bản tóm tắt sau khám đã được bác sĩ duyệt sẽ hiển thị tại đây."
              />
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "13px",
                    minWidth: "440px",
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: "var(--bg, #f4f7f6)",
                        color: "var(--muted, #4a5e5b)",
                        textAlign: "left",
                        borderBottom: "1px solid var(--line, #dce4e2)",
                      }}
                    >
                      <th style={{ padding: "9px 12px", fontWeight: 600 }}>Ngày khám</th>
                      <th style={{ padding: "9px 12px", fontWeight: 600 }}>Bác sĩ</th>
                      <th style={{ padding: "9px 12px", fontWeight: 600 }}>Khoa</th>
                      <th style={{ padding: "9px 12px", fontWeight: 600 }}>Tình trạng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {encounters.map((enc) => {
                      const isSelected = activeEncounter?.id === enc.id;
                      return (
                        <tr
                          key={enc.id}
                          onClick={() => setSelectedEncounterId(enc.id)}
                          style={{
                            cursor: "pointer",
                            background: isSelected ? "var(--accent-soft, #e3f2ef)" : "#ffffff",
                            borderBottom: "1px solid var(--line, #dce4e2)",
                          }}
                        >
                          <td style={{ padding: "11px 12px", fontWeight: 600, color: "var(--ink, #1a2e2b)" }}>
                            {enc.visitDateLabel}
                          </td>
                          <td style={{ padding: "11px 12px", color: "var(--ink, #1a2e2b)" }}>
                            {enc.doctorName}
                          </td>
                          <td style={{ padding: "11px 12px", color: "var(--muted, #4a5e5b)" }}>
                            {enc.department}
                          </td>
                          <td style={{ padding: "11px 12px" }}>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "2px 9px",
                                borderRadius: "999px",
                                background: "#dcfce7",
                                color: "#15803d",
                                fontSize: "11.5px",
                                fontWeight: 600,
                              }}
                            >
                              • {enc.statusLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section
            style={{
              background: "#ffffff",
              border: "1px solid var(--line, #dce4e2)",
              borderRadius: "var(--radius, 14px)",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            {!activeEncounter ? (
              <StateBlock
                status="empty"
                emptyTitle="Chưa chọn lần khám"
                emptyDescription="Chọn một lần khám ở bảng trên để xem chi tiết tóm tắt."
              />
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
                  <div>
                    <h2 style={{ margin: "0 0 2px", fontSize: "17px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                      Tóm tắt lần khám {activeEncounter.visitDateLabel}
                    </h2>
                    <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)" }}>
                      {activeEncounter.doctorName} · Khoa {activeEncounter.department}
                    </div>
                  </div>
                  <span
                    style={{
                      padding: "3px 10px",
                      borderRadius: "999px",
                      background: "var(--info-soft, #e0f2fe)",
                      color: "var(--info, #0369a1)",
                      fontSize: "12px",
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    • {activeEncounter.versionLabel}
                  </span>
                </div>

                <div>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginBottom: "4px" }}>
                    Tóm tắt
                  </div>
                  <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink, #1a2e2b)", lineHeight: 1.55 }}>
                    {activeEncounter.summary}
                  </p>
                </div>

                <div>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)", marginBottom: "6px" }}>
                    Hướng dẫn sau khám
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                    {guidanceList.map((line, i) => (
                      <div key={i} style={{ fontSize: "13px", color: "var(--ink, #1a2e2b)", lineHeight: 1.45 }}>
                        <span style={{ color: "var(--accent, #0f766e)", fontWeight: 700, marginRight: "6px" }}>
                          ✓
                        </span>
                        {line}
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: "10px",
                    paddingTop: "12px",
                    borderTop: "1px solid var(--line, #dce4e2)",
                    fontSize: "12px",
                  }}
                >
                  <div>
                    <div style={{ color: "var(--muted, #4a5e5b)" }}>Người duyệt</div>
                    <div style={{ fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "2px" }}>
                      {activeEncounter.approvedBy}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: "var(--muted, #4a5e5b)" }}>Thời điểm duyệt</div>
                    <div style={{ fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "2px" }}>
                      {activeEncounter.approvedAt}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: "var(--muted, #4a5e5b)" }}>Phiên bản</div>
                    <div style={{ fontWeight: 700, color: "var(--ink, #1a2e2b)", marginTop: "2px" }}>
                      {activeEncounter.versionNote}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: "12px", color: "var(--muted, #4a5e5b)" }}>
                  Nội dung chuyên môn chỉ bác sĩ được sửa. Bản cũ được lưu đầy đủ theo từng phiên bản; hệ thống chưa hỗ trợ tải tệp đính kèm.
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};


