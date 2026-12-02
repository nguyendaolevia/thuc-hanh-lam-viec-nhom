-- Dữ liệu mẫu cho demo (chỉ dùng máy dev / demo, không dùng thật)
-- Mọi tài khoản mẫu dùng chung mật khẩu thử: Taman@2026
--   admin                       ADMIN
--   bs.an, bs.binh              DOCTOR
--   nv.lan, nv.minh             STAFF
--   bn01 ... bn10               PATIENT  (bn01-05 do bs.an phụ trách, bn06-10 do bs.binh)
-- Ngày giờ tính theo lúc chạy migration: muốn có lịch mới thì `docker compose down -v` rồi chạy lại backend.

SET TIME ZONE 'Asia/Ho_Chi_Minh';

INSERT INTO department (code, name) VALUES
    ('NOI', 'Khoa Nội tổng quát'),
    ('TIM', 'Khoa Tim mạch');

-- ---------------------------------------------------------------- tài khoản
INSERT INTO app_user (login_name, password_hash, full_name, role, staff_code, department_id, must_change_password)
VALUES ('admin', '$2b$10$d4OwZ7akNIZWPXAu2redGuBHSmUYqcggUyiv8GhDi50NBQNm58fQW', 'Quản trị hệ thống', 'ADMIN', 'QT001', NULL, FALSE);

INSERT INTO app_user (login_name, password_hash, full_name, role, staff_code, department_id, phone, must_change_password, created_by)
SELECT v.login_name, '$2b$10$d4OwZ7akNIZWPXAu2redGuBHSmUYqcggUyiv8GhDi50NBQNm58fQW', v.full_name, v.role, v.staff_code,
       (SELECT department_id FROM department WHERE code = v.dept), v.phone, FALSE,
       (SELECT user_id FROM app_user WHERE login_name = 'admin')
FROM (VALUES
    ('bs.an',   'BS. Nguyễn Văn An',   'DOCTOR', 'BS001', 'NOI', '0901000001'),
    ('bs.binh', 'BS. Trần Thị Bình',   'DOCTOR', 'BS002', 'TIM', '0901000002'),
    ('nv.lan',  'Lê Thị Lan',          'STAFF',  'NV001', 'NOI', '0901000003'),
    ('nv.minh', 'Phạm Văn Minh',       'STAFF',  'NV002', 'TIM', '0901000004')
) AS v(login_name, full_name, role, staff_code, dept, phone);

INSERT INTO app_user (login_name, password_hash, full_name, role, phone, must_change_password, created_by)
SELECT v.login_name, '$2b$10$d4OwZ7akNIZWPXAu2redGuBHSmUYqcggUyiv8GhDi50NBQNm58fQW', v.full_name, 'PATIENT', v.phone, FALSE,
       (SELECT user_id FROM app_user WHERE login_name = 'admin')
FROM (VALUES
    ('bn01', 'Hoàng Văn Hùng',     '0912000001'),
    ('bn02', 'Ngô Thị Mai',        '0912000002'),
    ('bn03', 'Đặng Quốc Bảo',      '0912000003'),
    ('bn04', 'Vũ Thị Hạnh',        '0912000004'),
    ('bn05', 'Bùi Minh Tuấn',      '0912000005'),
    ('bn06', 'Đỗ Thị Thu',         '0912000006'),
    ('bn07', 'Lý Văn Phúc',        '0912000007'),
    ('bn08', 'Trịnh Thị Ngọc',     '0912000008'),
    ('bn09', 'Phan Đức Long',      '0912000009'),
    ('bn10', 'Mai Thị Hoa',        '0912000010')
) AS v(login_name, full_name, phone);

-- ---------------------------------------------------------------- hồ sơ bệnh nhân
INSERT INTO patient (full_name, date_of_birth, gender, phone, address, user_id, department_id, created_by)
SELECT u.full_name, v.dob::date, v.gender, u.phone, v.address, u.user_id,
       (SELECT department_id FROM department WHERE code = v.dept),
       (SELECT user_id FROM app_user WHERE login_name = 'nv.lan')
FROM (VALUES
    ('bn01', '1958-03-12', 'MALE',   'Quận 3, TP.HCM',        'NOI'),
    ('bn02', '1962-07-25', 'FEMALE', 'Quận 10, TP.HCM',       'NOI'),
    ('bn03', '1975-11-02', 'MALE',   'Thủ Đức, TP.HCM',       'NOI'),
    ('bn04', '1980-01-30', 'FEMALE', 'Biên Hòa, Đồng Nai',    'NOI'),
    ('bn05', '1990-05-18', 'MALE',   'Dĩ An, Bình Dương',     'NOI'),
    ('bn06', '1955-09-09', 'FEMALE', 'Quận 5, TP.HCM',        'TIM'),
    ('bn07', '1968-12-21', 'MALE',   'Tân An, Long An',       'TIM'),
    ('bn08', '1972-04-14', 'FEMALE', 'Quận 7, TP.HCM',        'TIM'),
    ('bn09', '1985-08-08', 'MALE',   'Mỹ Tho, Tiền Giang',    'TIM'),
    ('bn10', '1993-02-27', 'FEMALE', 'Gò Vấp, TP.HCM',        'TIM')
) AS v(login_name, dob, gender, address, dept)
JOIN app_user u ON u.login_name = v.login_name
ORDER BY v.login_name;

-- ---------------------------------------------------------------- phân công bác sĩ
INSERT INTO doctor_patient (patient_id, doctor_id, assigned_by)
SELECT p.patient_id,
       (SELECT user_id FROM app_user WHERE login_name = CASE WHEN u.login_name <= 'bn05' THEN 'bs.an' ELSE 'bs.binh' END),
       (SELECT user_id FROM app_user WHERE login_name = 'nv.lan')
FROM patient p JOIN app_user u ON u.user_id = p.user_id;

-- ---------------------------------------------------------------- khung giờ 14 ngày tới
-- Thứ 2 - thứ 6, 8:00 - 11:00, mỗi khung 30 phút, mỗi bác sĩ một phòng
INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, created_by)
SELECT d.user_id,
       (day + t)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
       (day + t + interval '30 minutes')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
       CASE d.login_name WHEN 'bs.an' THEN 'Phòng khám 101' ELSE 'Phòng khám 205' END,
       (SELECT user_id FROM app_user WHERE login_name = 'nv.lan')
FROM app_user d
CROSS JOIN LATERAL (SELECT current_date + n AS day FROM generate_series(1, 14) AS n) AS days
CROSS JOIN LATERAL (SELECT interval '8 hours' + k * interval '30 minutes' AS t FROM generate_series(0, 5) AS k) AS times
WHERE d.role = 'DOCTOR'
  AND extract(isodow FROM day) < 6;

-- ---------------------------------------------------------------- dữ liệu cho 3 hành trình demo
DO $$
DECLARE
    v_admin   BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'admin');
    v_bs_an   BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bs.an');
    v_nv_lan  BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'nv.lan');
    v_bn01_u  BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bn01');
    v_bn01    BIGINT := (SELECT p.patient_id FROM patient p JOIN app_user u ON u.user_id = p.user_id WHERE u.login_name = 'bn01');
    v_bn02    BIGINT := (SELECT p.patient_id FROM patient p JOIN app_user u ON u.user_id = p.user_id WHERE u.login_name = 'bn02');
    v_bn02_u  BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bn02');
    v_visit   BIGINT;
    v_plan    BIGINT;
    v_slot    appointment_slot%ROWTYPE;
    v_slot2   BIGINT;
    v_appt1   BIGINT;
    v_appt2   BIGINT;
BEGIN
    -- Hành trình 1: bn01 có lần khám đã ban hành và kế hoạch chăm sóc đang hiệu lực
    INSERT INTO visit (patient_id, doctor_id, visit_date, created_by)
    VALUES (v_bn01, v_bs_an, current_date - 7, v_bs_an)
    RETURNING visit_id INTO v_visit;

    INSERT INTO visit_version (visit_id, version_no, diagnosis, allergies, summary, instructions,
                               created_by, approved_by, approved_at)
    VALUES (v_visit, 1, 'Tăng huyết áp độ 1', ARRAY['Penicillin'],
            'Huyết áp 150/95 mmHg, nhịp tim đều. Chưa có biến chứng.',
            'Giảm muối, đi bộ 30 phút mỗi ngày, đo huyết áp sáng và tối.',
            v_bs_an, v_bs_an, now() - interval '7 days');

    UPDATE visit SET status = 'PUBLISHED', published_version_no = 1 WHERE visit_id = v_visit;

    INSERT INTO care_plan (patient_id, visit_id, title, status, start_date, end_date, effective_date,
                           created_by, published_by, published_at)
    VALUES (v_bn01, v_visit, 'Kiểm soát huyết áp 4 tuần', 'ACTIVE', current_date - 7, current_date + 21,
            current_date - 7, v_bs_an, v_bs_an, now() - interval '7 days')
    RETURNING plan_id INTO v_plan;

    INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
        (v_plan, 'Đo huyết áp',        'Ghi lại chỉ số sau khi ngồi nghỉ 5 phút', 'Hằng ngày 7:00 và 20:00', 1),
        (v_plan, 'Uống thuốc hạ áp',   'Amlodipin 5mg, 1 viên sau ăn sáng',        'Hằng ngày 8:00', 2),
        (v_plan, 'Đi bộ',              'Đi bộ nhẹ, dừng nếu chóng mặt',            'Hằng ngày 30 phút', 3);

    INSERT INTO care_execution (item_id, exec_date, executed_at, status, note, recorded_by)
    SELECT i.item_id, current_date - 1, now() - interval '1 day', 'DONE', NULL, v_bn01_u
    FROM care_item i WHERE i.plan_id = v_plan;

    -- Hành trình 2: bn01 có lịch tái khám sắp tới; bn02 có lịch và đang chờ duyệt đổi lịch
    SELECT * INTO v_slot FROM appointment_slot
     WHERE doctor_id = v_bs_an ORDER BY start_at LIMIT 1;
    INSERT INTO appointment (patient_id, slot_id, doctor_id, start_at, end_at, preparation_note, created_by)
    VALUES (v_bn01, v_slot.slot_id, v_slot.doctor_id, v_slot.start_at, v_slot.end_at,
            'Nhịn ăn sáng trước khi lấy máu. Mang theo sổ ghi huyết áp.', v_nv_lan)
    RETURNING appointment_id INTO v_appt1;

    SELECT * INTO v_slot FROM appointment_slot
     WHERE doctor_id = v_bs_an ORDER BY start_at OFFSET 1 LIMIT 1;
    INSERT INTO appointment (patient_id, slot_id, doctor_id, start_at, end_at, preparation_note, created_by)
    VALUES (v_bn02, v_slot.slot_id, v_slot.doctor_id, v_slot.start_at, v_slot.end_at,
            'Mang theo kết quả xét nghiệm cũ.', v_nv_lan)
    RETURNING appointment_id INTO v_appt2;

    SELECT slot_id INTO v_slot2 FROM appointment_slot
     WHERE doctor_id = v_bs_an ORDER BY start_at OFFSET 6 LIMIT 1;
    INSERT INTO reschedule_request (appointment_id, desired_slot_id, reason, created_by)
    VALUES (v_appt2, v_slot2, 'Bận việc gia đình buổi sáng hôm đó', v_bn02_u);

    -- Hành trình 3: bn01 có một yêu cầu hỗ trợ đang chờ tiếp nhận
    INSERT INTO support_request (patient_id, type, content, created_by)
    VALUES (v_bn01, 'CARE', 'Sáng nay đo huyết áp 160/100, có cần tăng liều thuốc không?', v_bn01_u);

    INSERT INTO notification (recipient_id, type, title, source_type, source_id)
    VALUES (v_bn01_u, 'CARE_PLAN_PUBLISHED', 'Bác sĩ đã ban hành kế hoạch chăm sóc mới', 'CARE_PLAN', v_plan),
           (v_bn01_u, 'APPOINTMENT_CREATED', 'Bạn có lịch tái khám mới', 'APPOINTMENT', v_appt1);
END $$;
