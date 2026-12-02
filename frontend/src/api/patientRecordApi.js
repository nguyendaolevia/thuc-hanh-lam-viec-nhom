import { USE_MOCK, delay, createApiError, requestApi } from "./client";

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

export const patientRecordApi = {
  async getRecord() {
    if (!USE_MOCK) {
      return requestApi("/patient/record", { method: "GET" });
    }
    await delay(250);
    return structuredClone(recordStore);
  },

  async updateContact({ phone, address }) {
    if (!USE_MOCK) {
      return requestApi("/patient/record/contact", {
        method: "PUT",
        body: JSON.stringify({ phone, address }),
      });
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
