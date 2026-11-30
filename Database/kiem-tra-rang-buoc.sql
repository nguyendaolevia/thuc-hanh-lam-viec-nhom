-- KIỂM TRA 1: TRÙNG MÃ BỆNH NHÂN
-- Bối cảnh : Trong du_lieu_mau.sql, bệnh nhân Nguyễn Hoàng Anh đã mang mã 'BN00001'.
INSERT INTO benh_nhan (
    ma_benh_nhan,
    ho_ten,
    ngay_sinh,
    gioi_tinh,
    nguoi_tao_id
) VALUES (
    'BN00001',              -- Cố tình nhập trùng mã đã tồn tại
    'Nguyễn Văn Trùng Mã',
    '1995-05-20',
    'MALE',
    4                       -- ID 4: Nhân viên Lê Thị Thu Hương
);


-- KIỂM TRA 2: GỬI 2 ĐỀ NGHỊ ĐỔI LỊCH CÙNG LÚC CHO 1 LỊCH HẸN
-- Bối cảnh : Bệnh nhân Nguyễn Hoàng Anh (tài khoản ID 6) đang có lịch hẹn ID 1.
-- Quy tắc  : Mỗi lịch hẹn chỉ được có tối đa 1 đề nghị đổi lịch đang chờ duyệt (PENDING).

-- Bước 2.1: Bệnh nhân gửi đề nghị đổi lịch lần 1 (Hợp lệ -> Chạy thành công)
INSERT INTO de_nghi_doi_lich (
    lich_hen_id,
    khung_gio_mong_muon_id,
    ly_do,
    trang_thai,
    nguoi_tao_id
) VALUES (
    1,                      -- ID 1: Lịch hẹn của bệnh nhân Nguyễn Hoàng Anh
    4,                      -- ID 4: Khung giờ muốn chuyển sang (ngày +5, 14:00)
    'Em bận việc gia đình nên xin đổi sang buổi chiều ngày +5',
    'PENDING',              -- Trạng thái: Đang chờ nhân viên duyệt
    6                       -- ID 6: Tài khoản của bệnh nhân Nguyễn Hoàng Anh
);

-- Bước 2.2: Khi đơn trên chưa được duyệt, bệnh nhân lại gửi tiếp đơn đổi lịch thứ 2
INSERT INTO de_nghi_doi_lich (
    lich_hen_id,
    khung_gio_mong_muon_id,
    ly_do,
    trang_thai,
    nguoi_tao_id
) VALUES (
    1,                      -- Vẫn là lịch hẹn ID 1
    5,                      -- ID 5: Lại đổi ý muốn chuyển sang ngày +8
    'Em đổi ý muốn chuyển sang sáng ngày +8',
    'PENDING',
    6
);

-- Bước 2.3: Chạy câu này để xóa dữ liệu nháp ở Bước 2.1 sau khi test xong
DELETE FROM de_nghi_doi_lich
WHERE lich_hen_id = 1 AND trang_thai = 'PENDING';


-- KIỂM TRA 3: ĐẶT 2 LỊCH HẸN TRÙNG GIỜ CHO CÙNG 1 BỆNH NHÂN
-- Bối cảnh : Bệnh nhân ID 1 đã có lịch khám với BS. Minh vào 08:00 - 08:30 ngày mai.
-- Thao tác : Cố tình đặt thêm một lịch khác với BS. Lan vào đúng 08:00 - 08:30 ngày mai.
INSERT INTO lich_hen (
    benh_nhan_id,
    khung_gio_id,
    bac_si_id,
    bat_dau_luc,
    ket_thuc_luc,
    trang_thai,
    nguoi_tao_id
) VALUES (
    1,                                      -- ID 1: Bệnh nhân Nguyễn Hoàng Anh (đã bận lúc 08:00 ngày mai)
    7,                                      -- ID 7: Khung giờ khám của BS. Lan
    3,                                      -- ID 3: BS. Trần Thị Ngọc Lan
    CURRENT_DATE + INTERVAL '1 day 08:00',  -- 08:00 sáng ngày mai (trùng giờ)
    CURRENT_DATE + INTERVAL '1 day 08:30',  -- 08:30 sáng ngày mai
    'CONFIRMED',
    5                                       -- ID 5: Nhân viên Phạm Quốc Tuấn
);


-- KIỂM TRA 4: TẠO 2 KHUNG GIỜ KHÁM TRÙNG NHAU CỦA CÙNG 1 BÁC SĨ
-- Bối cảnh : BS. Minh (ID 2) đã có ca khám lúc 08:00 - 08:30 ngày mai.
-- Thao tác : Cố tình mở thêm ca khám từ 08:15 - 08:45 ngày mai cho chính BS. Minh.
INSERT INTO khung_gio_kham (
    bac_si_id,
    bat_dau_luc,
    ket_thuc_luc,
    dia_diem,
    nguoi_tao_id
) VALUES (
    2,                                      -- ID 2: BS. Nguyễn Văn Minh
    CURRENT_DATE + INTERVAL '1 day 08:15',  -- 08:15 sáng ngày mai (chồng lấn 15 phút với ca 08:00-08:30)
    CURRENT_DATE + INTERVAL '1 day 08:45',  -- 08:45 sáng ngày mai
    'Phòng khám 101 - Tầng 1',
    4                                       -- ID 4: Nhân viên Lê Thị Thu Hương
);