CREATE EXTENSION IF NOT EXISTS pgcrypto;

SET TIME ZONE 'Asia/Ho_Chi_Minh';

-- ---------------------------------------------------------------------
-- 1. Khoa phòng
-- ---------------------------------------------------------------------
INSERT INTO khoa_phong (ma_khoa_phong, ten_khoa_phong) VALUES
('KHOA_NOI', 'Khoa Nội tổng hợp'),
('KHOA_TIM', 'Khoa Tim mạch - Huyết áp');

-- ---------------------------------------------------------------------
-- 2. Tài khoản người dùng (1 Admin, 2 Bác sĩ, 2 Nhân viên, 10 Bệnh nhân)
--    Mật khẩu tất cả tài khoản đều là: 123456 (tự động mã hóa BCrypt)
-- ---------------------------------------------------------------------
INSERT INTO nguoi_dung (
    ten_dang_nhap, mat_khau, ho_ten, vai_tro, ma_nhan_vien,
    khoa_phong_id, so_dien_thoai, email, dang_hoat_dong, bat_buoc_doi_mat_khau, nguoi_tao_id
) VALUES
-- ID 1: 1 Quản trị viên
('admin',    crypt('123456', gen_salt('bf', 10)), 'Quản trị hệ thống',    'ADMIN',   'NV-AD01', NULL, '0901000001', 'admin@taman.vn',    TRUE, FALSE, NULL),

-- ID 2 - 3: 2 Bác sĩ
('bs.minh',  crypt('123456', gen_salt('bf', 10)), 'BS. Nguyễn Văn Minh',  'DOCTOR',  'NV-BS01', 1,    '0901000002', 'bs.minh@taman.vn',  TRUE, FALSE, 1),
('bs.lan',   crypt('123456', gen_salt('bf', 10)), 'BS. Trần Thị Ngọc Lan', 'DOCTOR',  'NV-BS02', 2,    '0901000003', 'bs.lan@taman.vn',   TRUE, FALSE, 1),

-- ID 4 - 5: 2 Nhân viên điều phối / CSKH
('nv.huong', crypt('123456', gen_salt('bf', 10)), 'Lê Thị Thu Hương',     'STAFF',   'NV-CS01', 1,    '0901000004', 'nv.huong@taman.vn', TRUE, FALSE, 1),
('nv.tuan',  crypt('123456', gen_salt('bf', 10)), 'Phạm Quốc Tuấn',       'STAFF',   'NV-CS02', 2,    '0901000005', 'nv.tuan@taman.vn',  TRUE, FALSE, 1),

-- ID 6 - 15: 10 Tài khoản bệnh nhân
('bn01',     crypt('123456', gen_salt('bf', 10)), 'Nguyễn Hoàng Anh',     'PATIENT', NULL,      NULL, '0912000001', 'bn01@gmail.com',    TRUE, FALSE, 4),
('bn02',     crypt('123456', gen_salt('bf', 10)), 'Trần Minh Bảo',        'PATIENT', NULL,      NULL, '0912000002', 'bn02@gmail.com',    TRUE, FALSE, 4),
('bn03',     crypt('123456', gen_salt('bf', 10)), 'Lê Thị Cẩm Vân',       'PATIENT', NULL,      NULL, '0912000003', 'bn03@gmail.com',    TRUE, FALSE, 4),
('bn04',     crypt('123456', gen_salt('bf', 10)), 'Phạm Đức Dũng',        'PATIENT', NULL,      NULL, '0912000004', 'bn04@gmail.com',    TRUE, FALSE, 4),
('bn05',     crypt('123456', gen_salt('bf', 10)), 'Hoàng Thị Mai',        'PATIENT', NULL,      NULL, '0912000005', 'bn05@gmail.com',    TRUE, FALSE, 4),
('bn06',     crypt('123456', gen_salt('bf', 10)), 'Vũ Quang Huy',         'PATIENT', NULL,      NULL, '0912000006', 'bn06@gmail.com',    TRUE, FALSE, 5),
('bn07',     crypt('123456', gen_salt('bf', 10)), 'Đặng Thu Hà',          'PATIENT', NULL,      NULL, '0912000007', 'bn07@gmail.com',    TRUE, FALSE, 5),
('bn08',     crypt('123456', gen_salt('bf', 10)), 'Bùi Thanh Tùng',       'PATIENT', NULL,      NULL, '0912000008', 'bn08@gmail.com',    TRUE, FALSE, 5),
('bn09',     crypt('123456', gen_salt('bf', 10)), 'Đỗ Ngọc Ánh',          'PATIENT', NULL,      NULL, '0912000009', 'bn09@gmail.com',    TRUE, FALSE, 5),
('bn10',     crypt('123456', gen_salt('bf', 10)), 'Ngô Văn Khánh',        'PATIENT', NULL,      NULL, '0912000010', 'bn10@gmail.com',    TRUE, FALSE, 5);

-- ---------------------------------------------------------------------
-- 3. Hồ sơ 10 bệnh nhân (tự sinh mã BN00001 -> BN00010)
-- ---------------------------------------------------------------------
INSERT INTO benh_nhan (
    ho_ten, ngay_sinh, gioi_tinh, so_dien_thoai, email, dia_chi,
    ghi_chu_hanh_chinh, nguoi_dung_id, khoa_phong_id, nguoi_tao_id
) VALUES
('Nguyễn Hoàng Anh', '1985-04-12', 'MALE',   '0912000001', 'bn01@gmail.com', '12 Nguyễn Huệ, Quy Nhơn',    'BHYT tuyến tỉnh',         6,  1, 4),
('Trần Minh Bảo',    '1990-08-23', 'MALE',   '0912000002', 'bn02@gmail.com', '45 Lê Lợi, Quy Nhơn',        'Khám định kỳ hàng tháng',  7,  1, 4),
('Lê Thị Cẩm Vân',   '1978-11-05', 'FEMALE', '0912000003', 'bn03@gmail.com', '88 Trần Phú, Quy Nhơn',      'Tiền sử tiểu đường type 2', 8,  1, 4),
('Phạm Đức Dũng',    '1995-02-19', 'MALE',   '0912000004', 'bn04@gmail.com', '102 Hùng Vương, Quy Nhơn',   NULL,                       9,  1, 4),
('Hoàng Thị Mai',    '1988-07-30', 'FEMALE', '0912000005', 'bn05@gmail.com', '19 Tây Sơn, Quy Nhơn',       'Dị ứng Penicillin',        10, 1, 4),
('Vũ Quang Huy',     '1972-12-14', 'MALE',   '0912000006', 'bn06@gmail.com', '56 An Dương Vương, Quy Nhơn', 'Theo dõi tăng huyết áp',   11, 2, 5),
('Đặng Thu Hà',      '1983-03-27', 'FEMALE', '0912000007', 'bn07@gmail.com', '74 Xuân Diệu, Quy Nhơn',     NULL,                       12, 2, 5),
('Bùi Thanh Tùng',   '1969-09-09', 'MALE',   '0912000008', 'bn08@gmail.com', '210 Nguyễn Thái Học, QN',    'Cần nhắc lịch trước 24h',  13, 2, 5),
('Đỗ Ngọc Ánh',      '1998-06-15', 'FEMALE', '0912000009', 'bn09@gmail.com', '33 Phan Bội Châu, Quy Nhơn', NULL,                       14, 2, 5),
('Ngô Văn Khánh',    '1980-10-01', 'MALE',   '0912000010', 'bn10@gmail.com', '67 Hai Bà Trưng, Quy Nhơn',  'Hậu phẫu tim mạch',        15, 2, 5);

-- ---------------------------------------------------------------------
-- 4. Phân công bác sĩ phụ trách cho 10 bệnh nhân
--    BN 1..5 -> BS. Minh (ID 2) | BN 6..10 -> BS. Lan (ID 3)
-- ---------------------------------------------------------------------
INSERT INTO phan_cong_bac_si (benh_nhan_id, bac_si_id, nguoi_phan_cong_id) VALUES
(1,  2, 4), (2,  2, 4), (3,  2, 4), (4,  2, 4), (5,  2, 4),
(6,  3, 5), (7,  3, 5), (8,  3, 5), (9,  3, 5), (10, 3, 5);

-- ---------------------------------------------------------------------
-- 5. Khung giờ khám trong 2 tuần tới (12 khung giờ không trùng lặp)
-- ---------------------------------------------------------------------
WITH moc_ngay AS (
    SELECT date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh' AS hom_nay
)
INSERT INTO khung_gio_kham (bac_si_id, bat_dau_luc, ket_thuc_luc, dia_diem, dang_mo, nguoi_tao_id)
SELECT bac_si_id, hom_nay + bat_dau, hom_nay + ket_thuc, dia_diem, TRUE, nguoi_tao_id
FROM moc_ngay, (VALUES
    -- 6 khung giờ của BS. Minh (ID 2) từ ngày +1 đến ngày +12
    (2, INTERVAL '1 day 08:00',   INTERVAL '1 day 08:30',   'Phòng khám 101 - Tầng 1', 4),
    (2, INTERVAL '1 day 09:00',   INTERVAL '1 day 09:30',   'Phòng khám 101 - Tầng 1', 4),
    (2, INTERVAL '3 days 10:00',  INTERVAL '3 days 10:30',  'Phòng khám 101 - Tầng 1', 4),
    (2, INTERVAL '5 days 14:00',  INTERVAL '5 days 14:30',  'Phòng khám 102 - Tầng 1', 4),
    (2, INTERVAL '8 days 08:30',  INTERVAL '8 days 09:00',  'Phòng khám 101 - Tầng 1', 4),
    (2, INTERVAL '12 days 15:00', INTERVAL '12 days 15:30', 'Phòng khám 101 - Tầng 1', 4),

    -- 6 khung giờ của BS. Lan (ID 3) từ ngày +1 đến ngày +13
    (3, INTERVAL '1 day 08:00',   INTERVAL '1 day 08:30',   'Phòng khám 201 - Tầng 2', 5),
    (3, INTERVAL '2 days 09:00',  INTERVAL '2 days 09:30',  'Phòng khám 201 - Tầng 2', 5),
    (3, INTERVAL '4 days 10:30',  INTERVAL '4 days 11:00',  'Phòng khám 201 - Tầng 2', 5),
    (3, INTERVAL '6 days 14:30',  INTERVAL '6 days 15:00',  'Phòng khám 202 - Tầng 2', 5),
    (3, INTERVAL '10 days 09:00', INTERVAL '10 days 09:30', 'Phòng khám 201 - Tầng 2', 5),
    (3, INTERVAL '13 days 16:00', INTERVAL '13 days 16:30', 'Phòng khám 201 - Tầng 2', 5)
) AS ds(bac_si_id, bat_dau, ket_thuc, dia_diem, nguoi_tao_id);

-- ---------------------------------------------------------------------
-- 6. Vài lịch hẹn tái khám (lấy khớp khung_gio_kham)
-- ---------------------------------------------------------------------
INSERT INTO lich_hen (
    benh_nhan_id, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
    trang_thai, ghi_chu_chuan_bi, ly_do_trang_thai, nguoi_tao_id
)
SELECT 1, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
       'CONFIRMED', 'Nhịn ăn sáng 8 tiếng để xét nghiệm đường huyết', NULL, 4
FROM khung_gio_kham WHERE khung_gio_id = 1;

INSERT INTO lich_hen (
    benh_nhan_id, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
    trang_thai, ghi_chu_chuan_bi, ly_do_trang_thai, nguoi_tao_id
)
SELECT 2, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
       'CONFIRMED', 'Mang theo đơn thuốc đang sử dụng', NULL, 4
FROM khung_gio_kham WHERE khung_gio_id = 2;

INSERT INTO lich_hen (
    benh_nhan_id, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
    trang_thai, ghi_chu_chuan_bi, ly_do_trang_thai, nguoi_tao_id
)
SELECT 6, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
       'CONFIRMED', 'Đo huyết áp tại nhà 3 ngày trước khi tái khám', NULL, 5
FROM khung_gio_kham WHERE khung_gio_id = 7;

INSERT INTO lich_hen (
    benh_nhan_id, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
    trang_thai, ghi_chu_chuan_bi, ly_do_trang_thai, nguoi_tao_id
)
SELECT 7, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
       'CONFIRMED', 'Đến sớm 15 phút để đo điện tâm đồ', NULL, 5
FROM khung_gio_kham WHERE khung_gio_id = 8;

INSERT INTO lich_hen (
    benh_nhan_id, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
    trang_thai, ghi_chu_chuan_bi, ly_do_trang_thai, nguoi_tao_id
)
SELECT 3, khung_gio_id, bac_si_id, bat_dau_luc, ket_thuc_luc,
       'CANCELLED', NULL, 'Bệnh nhân xin hủy do bận công tác đột xuất', 4
FROM khung_gio_kham WHERE khung_gio_id = 3;

-- ---------------------------------------------------------------------
-- 7. Vài yêu cầu hỗ trợ & tin nhắn phản hồi
-- ---------------------------------------------------------------------
INSERT INTO yeu_cau_ho_tro (
    benh_nhan_id, loai_yeu_cau, noi_dung, lich_hen_lien_quan_id,
    trang_thai, nguoi_xu_ly_id, nguoi_tao_id, nguoi_hoan_thanh_id, thoi_diem_hoan_thanh
) VALUES
(1, 'CARE',   'Tôi bị hơi chóng mặt sau khi uống thuốc huyết áp buổi sáng, xin hỏi có cần giảm liều không?', 1,    'PENDING',     NULL, 6,  NULL, NULL),
(2, 'ADMIN',  'Nhờ phòng khám cập nhật giúp số thẻ BHYT mới gia hạn của tôi lên hồ sơ.',                     NULL, 'IN_PROGRESS', 4,    7,  NULL, NULL),
(6, 'REMOTE', 'Xin tư vấn chế độ ăn giảm muối trong thời gian chờ tới ngày tái khám.',                      3,    'IN_PROGRESS', 3,    11, NULL, NULL),
(7, 'CARE',   'Tôi đã hết thuốc bổ sung canxi trước hẹn 2 ngày, có thể mua thêm theo toa cũ không?',        NULL, 'RESOLVED',    5,    12, 5,    now());

INSERT INTO tin_nhan_ho_tro (yeu_cau_id, nguoi_gui_id, loai_tin_nhan, noi_dung) VALUES
(2, 4, 'INFO_REQUEST', 'Chào anh Bảo, anh vui lòng gửi chụp 2 mặt thẻ BHYT mới hoặc đọc mã số thẻ để nhân viên cập nhật nhé.'),
(3, 3, 'REPLY',        'Chào anh Huy, anh hạn chế nước mắm, đồ kho mặn và duy trì đo huyết áp mỗi sáng 7h nhé.'),
(4, 5, 'REPLY',        'Chào chị Hà, bác sĩ đã xác nhận chị có thể dùng tiếp toa cũ thêm 2 ngày cho tới lịch tái khám.');