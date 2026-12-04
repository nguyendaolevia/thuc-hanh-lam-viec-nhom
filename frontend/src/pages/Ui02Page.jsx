import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { patientDashboardApi } from "../api";
import { useAuth } from "../context/AuthContext";
import { StateBlock } from "../components/StateBlock";
import { Icon } from "./aptIcons";

export function Ui02Page() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isWide, setIsWide] = useState(() => (typeof window !== "undefined" ? window.innerWidth >= 960 : true));

  useEffect(() => {
    function handleResize() {
      setIsWide(window.innerWidth >= 960);
    }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const loadOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg("");
    try {
      const res = await patientDashboardApi.getOverview();
      setData(res);
    } catch (err) {
      setErrorMsg(err?.message || "Không thể tải dữ liệu tổng quan bệnh nhân.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOverview(false);
    });
    return () => {
      active = false;
    };
  }, [loadOverview]);

  const patientName =
    currentUser?.fullName && currentUser.fullName !== "Bệnh nhân"
      ? currentUser.fullName
      : data?.patient?.fullName || "Nguyễn Văn Thành";
  const patientCode = data?.patient?.code || currentUser?.patientCode || "";

  if (loading && !data) {
    return (
      <div style={{ padding: "24px 0" }}>
        <StateBlock
          status="loading"
          loadingMessage="Đang tải thông tin tổng quan chăm sóc sau khám..."
        />
      </div>
    );
  }

  if (errorMsg && !data) {
    return (
      <div style={{ padding: "24px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
        <StateBlock
          status="error"
          errorTitle="Không thể tải trang Tổng quan"
          errorMessage={errorMsg}
        />
        <div>
          <button
            type="button"
            onClick={() => loadOverview(false)}
            style={{
              padding: "9px 16px",
              borderRadius: "8px",
              border: "1px solid var(--line, #dce4e2)",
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

  const appt = data?.upcomingAppointment;
  const care = data?.carePlanToday;
  const support = data?.supportSummary;
  const noti = data?.notifications;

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
      {/* Tiêu đề chào & nút Làm mới */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "12px",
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
            Xin chào, {patientName}
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: "14px",
              color: "var(--muted, #4a5e5b)",
            }}
          >
            {patientCode ? `Mã BN: ${patientCode} · ` : ""}
            {data?.dateLabel || "Thứ Tư, 28/10/2026"} · Thông tin dưới đây chỉ thuộc hồ sơ của bạn.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {data?.updatedAtLabel && (
            <span style={{ fontSize: "12.5px", color: "var(--muted)" }}>
              Cập nhật lúc {data.updatedAtLabel}
            </span>
          )}
          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadOverview(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "7px",
              padding: "8px 14px",
              borderRadius: "9px",
              border: "1px solid var(--line, #dce4e2)",
              background: "#ffffff",
              color: "var(--ink, #1a2e2b)",
              fontSize: "13.5px",
              fontWeight: 600,
              cursor: refreshing ? "not-allowed" : "pointer",
              opacity: refreshing ? 0.65 : 1,
            }}
          >
            <Icon name="refresh" size={14} />
            <span>{refreshing ? "Đang làm mới..." : "Làm mới"}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <StateBlock
          status="error"
          errorTitle="Cập nhật dữ liệu chưa thành công"
          errorMessage={errorMsg}
          onRetry={() => loadOverview(true)}
        />
      )}

      {!errorMsg && data?.partialWarning && (
        <div
          role="status"
          style={{
            padding: "10px 14px",
            borderRadius: "10px",
            background: "var(--warn-soft)",
            color: "var(--warn)",
            fontSize: "13px",
            fontWeight: 500,
          }}
        >
          {data.partialWarning}
        </div>
      )}

      {/* Thẻ 1: LỊCH TÁI KHÁM SẮP TỚI */}
      {appt ? (
        <section
          style={{
            background: "var(--accent, #0f766e)",
            color: "#ffffff",
            borderRadius: "14px",
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
                <span
                  style={{
                    fontSize: "11.5px",
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: "#d1e5df",
                  }}
                >
                  LỊCH TÁI KHÁM SẮP TỚI
                </span>
                {appt.under24h && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "2px 10px",
                      borderRadius: "999px",
                      background: "#fef3c7",
                      color: "#b45309",
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                  >
                    <span
                      style={{
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        background: "#d97706",
                      }}
                    />
                    Còn dưới 24 giờ
                  </span>
                )}
              </div>

              <div
                style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  lineHeight: 1.25,
                  wordBreak: "break-word",
                }}
              >
                {appt.timeLabel}
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "16px",
                  fontSize: "13.5px",
                  color: "#e2ece9",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  {appt.location}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
                    <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
                    <circle cx="20" cy="10" r="2" />
                  </svg>
                  {appt.doctorName}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/ui-05")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 16px",
                borderRadius: "9px",
                border: "none",
                background: "#ffffff",
                color: "var(--ink, #1a2e2b)",
                fontSize: "13.5px",
                fontWeight: 600,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <Icon name="arrowRight" size={16} />
              <span>Xem lịch tái khám</span>
            </button>
          </div>

          {appt.prepNote && (
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "8px",
                padding: "10px 14px",
                borderRadius: "9px",
                background: "rgba(255, 255, 255, 0.12)",
                fontSize: "13.5px",
                color: "#f0f7f4",
                lineHeight: 1.45,
              }}
            >
              <Icon name="info" size={16} />
              <span>{appt.prepNote}</span>
            </div>
          )}
        </section>
      ) : (
        <StateBlock
          status="empty"
          emptyTitle="Chưa có lịch tái khám sắp tới"
          emptyDescription="Khi nhân viên y tế lập lịch hẹn tái khám mới, thông tin sẽ hiển thị tại đây."
        />
      )}

      {/* Lưới 2 cột theo tỷ lệ Figma (~60/40 trên desktop, 1 cột trên màn hẹp) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isWide ? "minmax(0, 1.45fr) minmax(0, 1fr)" : "minmax(0, 1fr)",
          gap: "18px",
          alignItems: "start",
        }}
      >
        {/* Khối 2: Việc chăm sóc hôm nay */}
        <section
          style={{
            background: "#ffffff",
            border: "1px solid var(--line, #dce4e2)",
            borderRadius: "14px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: "8px",
            }}
          >
            <div>
              <h2
                style={{
                  margin: "0 0 2px",
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "var(--ink, #1a2e2b)",
                }}
              >
                Việc chăm sóc hôm nay
              </h2>
              {care && (
                <div style={{ fontSize: "13px", color: "var(--muted, #4a5e5b)" }}>
                  Kế hoạch “{care.title}” · Phiên bản {care.version} · {care.doctorName}
                </div>
              )}
            </div>

            {care && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  background: "var(--accent-soft, #e3f2ef)",
                  color: "var(--accent, #0f766e)",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "50%",
                    background: "var(--accent, #0f766e)",
                  }}
                />
                {care.completedCount}/{care.totalCount} đã ghi nhận
              </span>
            )}
          </div>

          {!care || !Array.isArray(care.items) || care.items.length === 0 ? (
            <StateBlock
              status="empty"
              emptyTitle="Chưa có kế hoạch chăm sóc hiệu lực"
              emptyDescription="Bác sĩ phụ trách sẽ ban hành kế hoạch chăm sóc sau buổi khám."
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {care.items.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    padding: "13px 0",
                    borderTop: "1px solid var(--line, #dce4e2)",
                    borderBottom:
                      idx === care.items.length - 1
                        ? "1px solid var(--line, #dce4e2)"
                        : "none",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", minWidth: 0, flex: "1 1 210px" }}>
                    <span
                      style={{
                        fontSize: "13px",
                        fontWeight: 600,
                        color: "var(--muted, #4a5e5b)",
                        minWidth: "68px",
                        flexShrink: 0,
                        whiteSpace: "nowrap",
                        paddingTop: "2px",
                      }}
                    >
                      {item.time}
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: "14px",
                          fontWeight: 600,
                          color: "var(--ink, #1a2e2b)",
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: "12.5px",
                          color: "#6b7d7a",
                          marginTop: "2px",
                        }}
                      >
                        {item.note}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                    {item.selfRecorded && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "3px 9px",
                          borderRadius: "999px",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                          fontSize: "11.5px",
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#2563eb" }} />
                        Bạn tự ghi
                      </span>
                    )}
                    {item.done ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "3px 9px",
                          borderRadius: "999px",
                          background: "var(--success-bg, #ecfdf5)",
                          color: "var(--success-text, #15803d)",
                          fontSize: "11.5px",
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#16a34a" }} />
                        Đã ghi nhận
                      </span>
                    ) : (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "3px 9px",
                          borderRadius: "999px",
                          background: "#eef3f1",
                          color: "var(--muted, #4a5e5b)",
                          fontSize: "11.5px",
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#6b7d7a" }} />
                        Chưa ghi nhận
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ fontSize: "12px", color: "#6b7d7a" }}>
            “Bạn tự ghi” là thông tin bạn tự khai, không thay cho đánh giá của bác sĩ.
          </div>

          <div>
            <button
              type="button"
              onClick={() => navigate("/ui-04")}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                color: "var(--accent, #0f766e)",
                fontSize: "13.5px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span>→</span>
              <span>Mở kế hoạch và ghi nhận</span>
            </button>
          </div>
        </section>

        {/* Cột phải: Yêu cầu hỗ trợ + Thông báo */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {/* Khối 3: Yêu cầu hỗ trợ */}
          <section
            style={{
              background: "#ffffff",
              border: "1px solid var(--line, #dce4e2)",
              borderRadius: "14px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              boxSizing: "border-box",
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: "17px",
                fontWeight: 700,
                color: "var(--ink, #1a2e2b)",
              }}
            >
              Yêu cầu hỗ trợ
            </h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
              }}
            >
              <div
                style={{
                  background: "#eef3f1",
                  borderRadius: "10px",
                  padding: "12px 14px",
                }}
              >
                <div style={{ fontSize: "22px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                  {support?.waitingCount ?? 0}
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)" }}>
                  Chờ tiếp nhận
                </div>
              </div>

              <div
                style={{
                  background: "#eef3f1",
                  borderRadius: "10px",
                  padding: "12px 14px",
                }}
              >
                <div style={{ fontSize: "22px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                  {support?.inProgressCount ?? 0}
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)" }}>
                  Đang xử lý
                </div>
              </div>
            </div>

            {support?.latestReply && (
              <div
                style={{
                  borderLeft: "3px solid var(--accent, #0f766e)",
                  paddingLeft: "10px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "2px",
                }}
              >
                <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink, #1a2e2b)" }}>
                  {support.latestReply.code} · {support.latestReply.title}
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--muted, #4a5e5b)", lineHeight: 1.4 }}>
                  {support.latestReply.excerpt}
                </div>
              </div>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "14px" }}>
              <button
                type="button"
                onClick={() => navigate("/ui-06")}
                style={{
                  padding: "9px 14px",
                  borderRadius: "8px",
                  border: "none",
                  background: "var(--accent, #0f766e)",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                + Gửi yêu cầu mới
              </button>

              <button
                type="button"
                onClick={() => navigate("/ui-06")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "var(--accent, #0f766e)",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Xem tất cả
              </button>
            </div>
          </section>

          {/* Khối 4: Thông báo */}
          <section
            style={{
              background: "#ffffff",
              border: "1px solid var(--line, #dce4e2)",
              borderRadius: "14px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "var(--ink, #1a2e2b)",
                }}
              >
                Thông báo
              </h2>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "3px 10px",
                  borderRadius: "999px",
                  background: "var(--accent-soft, #e3f2ef)",
                  color: "var(--accent, #0f766e)",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "50%",
                    background: "var(--accent, #0f766e)",
                  }}
                />
                {noti?.unreadCount ?? 0} chưa đọc
              </span>
            </div>

            {!noti || !Array.isArray(noti.items) || noti.items.length === 0 ? (
              <StateBlock
                status="empty"
                emptyTitle="Không có thông báo mới"
                emptyDescription="Bạn chưa có thông báo nhắc lịch hoặc phản hồi mới."
              />
            ) : (
              <div style={{ display: "flex", flexDirection: "column" }}>
                {noti.items.map((item, idx) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "10px 0",
                      borderTop: idx === 0 ? "none" : "1px solid var(--line, #dce4e2)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      {item.unread && (
                        <span
                          style={{
                            width: "6px",
                            height: "6px",
                            borderRadius: "50%",
                            background: "var(--accent, #0f766e)",
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "var(--ink, #1a2e2b)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.title}
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: "12px",
                        color: "#6b7d7a",
                        flexShrink: 0,
                      }}
                    >
                      {item.timeLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div>
              <button
                type="button"
                onClick={() => navigate("/ui-07")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "var(--accent, #0f766e)",
                  fontSize: "13.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>→</span>
                <span>Tất cả thông báo</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

