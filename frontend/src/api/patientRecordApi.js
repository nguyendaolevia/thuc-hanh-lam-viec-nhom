import { USE_MOCK, delay, createApiError, requestApi } from "./client";
import { birthYear, viDate, viDateTime } from "./viFormat";

const initialRecordStore = {
  profile: {
    code: "BN-2048",
    fullName: "Nguyễn Văn Thành",
    birthYear: 1968,
    verifiedLabel: "Đã đối chiếu",
    department: "Khoa Tim mạch",
    doctorName: "BS. Trần Minh Đức",
    phone: "0912 345 678",
    address: "28 Nguyễn Văn Cừ, P. Bồ Đề, Long Biên, Hà Nội",
  },
  approvedEncounters: [
    {
      id: "enc-2026-10-20",
      visitDateLabel: "20/10/2026",
      doctorName: "BS. Trần Minh Đức",
      department: "Tim mạch",
      statusLabel: "Đã duyệt",
      versionLabel: "Phiên bản 2",
      summary:
        "Huyết áp đã ổn định hơn so với lần khám trước (130/85 mmHg). Tiếp tục dùng thuốc theo đơn, theo dõi huyết áp tại nhà mỗi sáng.",
      guidanceItems: [
        "Đo huyết áp buổi sáng trước khi ăn và ghi lại kết quả.",
        "Ăn giảm muối, hạn chế đồ chiên rán.",
        "Đi bộ nhẹ 20 phút mỗi ngày nếu không chóng mặt.",
        "Đề xuất tái khám sau khoảng 10 ngày.",
      ],
      approvedBy: "BS. Trần Minh Đức",
      approvedAt: "20/10/2026 · 16:05",
      versionNote: "2 (thay bản 1 ngày 20/10)",
    },
    {
      id: "enc-2026-10-14",
      visitDateLabel: "14/10/2026",
      doctorName: "BS. Trần Minh Đức",
      department: "Tim mạch",
      statusLabel: "Đã duyệt",
      versionLabel: "Phiên bản 1",
      summary:
        "Huyết áp 136/88 mmHg, nhịp tim 74 lần/phút đều. Không đau ngực, không phù chân.",
      guidanceItems: [
        "Duy trì thuốc huyết áp buổi sáng sau ăn.",
        "Giảm muối trong khẩu phần ăn hằng ngày.",
        "Đi bộ nhẹ 20 phút mỗi ngày.",
      ],
      approvedBy: "BS. Trần Minh Đức",
      approvedAt: "14/10/2026 · 15:20",
      versionNote: "1 (bản đầu tiên)",
    },
    {
      id: "enc-2026-09-02",
      visitDateLabel: "02/09/2026",
      doctorName: "BS. Lê Hoàng Nam",
      department: "Nội tổng quát",
      statusLabel: "Đã duyệt",
      versionLabel: "Phiên bản 1",
      summary:
        "Tình trạng tổng quát ổn định, chưa ghi nhận biến chứng cấp tính. Cần theo dõi huyết áp định kỳ.",
      guidanceItems: [
        "Theo dõi huyết áp sáng và chiều trong 14 ngày.",
        "Hạn chế thực phẩm chế biến sẵn và đồ uống có cồn.",
      ],
      approvedBy: "BS. Lê Hoàng Nam",
      approvedAt: "02/09/2026 · 10:40",
      versionNote: "1 (bản đầu tiên)",
    },
  ],
};

let recordStore = structuredClone(initialRecordStore);

function toProfile(p) {
  return {
    code: p?.patientCode || "",
    fullName: p?.fullName || "",
    birthYear: birthYear(p?.dateOfBirth),
    verifiedLabel: "Đã đối chiếu",
    department: p?.departmentName || "Chưa phân khoa",
    doctorName: p?.currentDoctor?.doctorName || "Chưa phân công",
    phone: p?.phone || "",
    address: p?.address || "",
  };
}

/** UI-03 với API thật: hồ sơ của tôi + các lần khám đã công bố (chỉ phiên bản hiện hành). */
async function loadRealRecord() {
  const [me, visits] = await Promise.all([requestApi("/me/patient"), requestApi("/visits?limit=50")]);
  const details = await Promise.all(
    (visits?.items || []).map((v) => requestApi(`/visits/${encodeURIComponent(v.visitId)}`))
  );
  const approvedEncounters = details
    .map((visit) => {
      const version = (visit.versions || [])[0];
      if (!version) return null;
      const no = version.versionNo;
      return {
        id: visit.visitId,
        visitDateLabel: viDate(visit.visitDate),
        doctorName: visit.doctorName || "",
        department: String(visit.departmentName || me?.departmentName || "").replace(/^Khoa\s+/, ""),
        statusLabel: "Đã duyệt",
        versionLabel: `Phiên bản ${no}`,
        summary: version.summary || "",
        guidanceItems: String(version.instructions || "")
          .split("\n")
          .map((line) => line.replace(/^[-•*\s]+/, "").trim())
          .filter(Boolean),
        approvedBy: version.approvedByName || "",
        approvedAt: viDateTime(version.approvedAt),
        versionNote: no === 1 ? "1 (bản đầu tiên)" : `${no} (thay bản ${no - 1})`,
      };
    })
    .filter(Boolean);
  return { profile: toProfile(me), approvedEncounters };
}

export const patientRecordApi = {
  async getRecord() {
    if (!USE_MOCK) {
      return loadRealRecord();
    }
    await delay(250);
    return structuredClone(recordStore);
  },

  async updateContact({ phone, address }) {
    if (!USE_MOCK) {
      const updated = await requestApi("/me/patient/contact", {
        method: "PATCH",
        body: JSON.stringify({ phone, address }),
      });
      return { message: "Đã cập nhật thông tin liên hệ.", profile: toProfile(updated) };
    }
    await delay(300);
    const cleanPhone = String(phone || "").trim();
    const cleanAddress = String(address || "").trim();

    if (!cleanPhone) {
      throw createApiError(400, "EMPTY_PHONE", "Vui lòng nhập số điện thoại liên hệ.");
    }
    if (!cleanAddress) {
      throw createApiError(400, "EMPTY_ADDRESS", "Vui lòng nhập địa chỉ liên hệ.");
    }

    recordStore.profile = {
      ...recordStore.profile,
      phone: cleanPhone,
      address: cleanAddress,
    };

    return {
      message: "Đã cập nhật thông tin liên hệ.",
      profile: structuredClone(recordStore.profile),
    };
  },
};
