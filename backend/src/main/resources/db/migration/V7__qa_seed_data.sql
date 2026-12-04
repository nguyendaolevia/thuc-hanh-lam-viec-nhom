-- V7: Dữ liệu kiểm thử đồng bộ với bộ test case QA (TestCase-THLVN.xlsx)
-- Không thay đổi tài khoản/dữ liệu mẫu cũ từ V2/V5 (admin, bs.an, bs.binh, nv.lan, nv.minh, bn01..bn10 dùng Taman@2026).
-- Bộ tài khoản QA dưới đây dùng chung mật khẩu Test@12345 (kể cả mật khẩu tạm của bn_moi).

SET TIME ZONE 'Asia/Ho_Chi_Minh';

-- ---------------------------------------------------------------- 1. Tài khoản QA (mật khẩu: Test@12345)
INSERT INTO app_user (
    login_name, password_hash, full_name, role, staff_code, department_id,
    phone, is_active, locked_reason, must_change_password, created_by
)
SELECT v.login_name,
       '$2b$10$.Ey0OKtK1KpDxTQEGdBp5uJWb6SUX3dafn3hy3mYwwbOs/rrG2uri',
       v.full_name, v.role, v.staff_code,
       (SELECT department_id FROM department WHERE code = v.dept),
       v.phone, v.is_active, v.locked_reason, v.must_change,
       (SELECT user_id FROM app_user WHERE login_name = 'admin')
FROM (VALUES
    -- Bác sĩ & nhân viên Khoa Tim mạch (nv001 và nv002 cùng khoa để test TC-4.3-05 / TC-4.3-08)
    ('bs001',          'BS. Trần Minh Đức',  'DOCTOR',  'BS003', 'TIM', '0902000001', TRUE,  NULL,                                                    FALSE),
    ('bs002',          'BS. Phạm Thu Hà',    'DOCTOR',  'BS004', 'TIM', '0902000002', TRUE,  NULL,                                                    FALSE),
    ('bs_moi',         'BS. Nguyễn Minh Quân','DOCTOR', 'BS005', 'TIM', '0902000003', TRUE,  NULL,                                                    FALSE),
    ('nv001',          'NV. Phạm Thị Lan',   'STAFF',   'NV003', 'TIM', '0902000004', TRUE,  NULL,                                                    FALSE),
    ('nv002',          'NV. Đỗ Minh Khang',  'STAFF',   'NV004', 'TIM', '0902000005', TRUE,  NULL,                                                    FALSE),
    -- Tài khoản bệnh nhân QA theo đủ trạng thái (hoạt động, bị khóa, mới cấp buộc đổi mật khẩu)
    ('bn001',          'Nguyễn Văn Thành',   'PATIENT', NULL,    NULL,  '0912345678', TRUE,  NULL,                                                    FALSE),
    ('bn_khoa',        'Trần Văn Khóa',      'PATIENT', NULL,    NULL,  '0912345679', FALSE, 'Tài khoản mẫu trạng thái bị khóa cho kiểm thử UI-01',   FALSE),
    ('bn_moi',         'Lê Thị Mới',         'PATIENT', NULL,    NULL,  '0912345680', TRUE,  NULL,                                                    TRUE),
    ('minhanh.nguyen', 'Nguyễn Minh Anh',    'PATIENT', NULL,    NULL,  '0912345681', TRUE,  NULL,                                                    FALSE),
    ('thu.hang.vo',    'Võ Thu Hằng',        'PATIENT', NULL,    NULL,  '0912345682', TRUE,  NULL,                                                    FALSE),
    ('vanbinh.le',     'Lê Văn Bình',        'PATIENT', NULL,    NULL,  '0912345683', FALSE, 'Tạm khóa phục vụ kiểm thử mở khóa tài khoản tại UI-12', FALSE)
) AS v(login_name, full_name, role, staff_code, dept, phone, is_active, locked_reason, must_change);

-- ---------------------------------------------------------------- 2. Hồ sơ bệnh nhân QA
-- Không tạo trước BN-2101 (Trần Thị Hoa) vì test case UI-09 / TC-E-05 sẽ tạo mới hồ sơ này.
-- BN-02471 (Nguyễn Thị Quỳnh) để user_id = NULL để test cấp tài khoản quynh.nguyen tại UI-12.
INSERT INTO patient (
    patient_code, full_name, date_of_birth, gender, phone, email, address,
    user_id, department_id, created_by
)
SELECT v.code, v.full_name, v.dob::date, v.gender, v.phone, v.email, v.address,
       (SELECT user_id FROM app_user WHERE login_name = v.login_name),
       (SELECT department_id FROM department WHERE code = v.dept),
       (SELECT user_id FROM app_user WHERE login_name = 'nv001')
FROM (VALUES
    ('BN-2048',  'Nguyễn Văn Thành', '1961-04-15', 'MALE',   '0912345678', 'thanh.nv@example.com', '128 Nguyễn Đình Chiểu, Quận 3, TP.HCM', 'bn001',          'TIM'),
    ('BN-2049',  'Trần Văn Khóa',    '1970-06-10', 'MALE',   '0912345679', NULL,                   'Quận 1, TP.HCM',                        'bn_khoa',        'TIM'),
    ('BN-2050',  'Nguyễn Văn An',    '1965-09-20', 'MALE',   '0912345690', 'an.nv@example.com',    '45 Pasteur, Quận 1, TP.HCM',            NULL,             'TIM'),
    ('BN-2051',  'Lê Thị Mới',       '1984-02-18', 'FEMALE', '0912345680', NULL,                   'Quận Bình Thạnh, TP.HCM',               'bn_moi',         'TIM'),
    ('BN-3001',  'Phạm Văn Khác',    '1973-11-05', 'MALE',   '0912345691', NULL,                   'Quận Phú Nhuận, TP.HCM',                NULL,             'TIM'),
    ('BN-02468', 'Nguyễn Minh Anh',  '1989-07-12', 'FEMALE', '0912345681', 'anh.nm@example.com',   'Quận 3, TP.HCM',                        'minhanh.nguyen', 'TIM'),
    ('BN-02471', 'Nguyễn Thị Quỳnh', '1991-03-22', 'FEMALE', '0912345692', 'quynh.nt@example.com', 'Quận 10, TP.HCM',                       NULL,             'TIM'),
    ('BN-02472', 'Võ Thu Hằng',      '1986-08-30', 'FEMALE', '0912345682', NULL,                   'Quận 5, TP.HCM',                        'thu.hang.vo',    'TIM'),
    ('BN-02473', 'Lê Văn Bình',      '1978-12-03', 'MALE',   '0912345683', NULL,                   'Quận Tân Bình, TP.HCM',                 'vanbinh.le',     'TIM')
) AS v(code, full_name, dob, gender, phone, email, address, login_name, dept);

-- ---------------------------------------------------------------- 3. Phân công bác sĩ (bs_moi cố ý không có bệnh nhân nào)
INSERT INTO doctor_patient (patient_id, doctor_id, assigned_by, assigned_at)
SELECT (SELECT patient_id FROM patient WHERE patient_code = v.code),
       (SELECT user_id FROM app_user WHERE login_name = v.doctor),
       (SELECT user_id FROM app_user WHERE login_name = 'nv001'),
       now() - interval '12 days'
FROM (VALUES
    ('BN-2048',  'bs001'),
    ('BN-2049',  'bs001'),
    ('BN-2050',  'bs001'),
    ('BN-2051',  'bs001'),
    ('BN-02468', 'bs001'),
    ('BN-02471', 'bs001'),
    ('BN-02472', 'bs001'),
    ('BN-02473', 'bs001'),
    ('BN-3001',  'bs002')
) AS v(code, doctor);

-- ---------------------------------------------------------------- 4. Lần khám, kế hoạch chăm sóc (v1 cũ + v2 hiệu lực), khung giờ, lịch hẹn & yêu cầu hỗ trợ
DO $$
DECLARE
    v_bs001     BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bs001');
    v_bs002     BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bs002');
    v_nv001     BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'nv001');
    v_bn001_u   BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bn001');
    v_p2048     BIGINT := (SELECT patient_id FROM patient WHERE patient_code = 'BN-2048');
    v_p2050     BIGINT := (SELECT patient_id FROM patient WHERE patient_code = 'BN-2050');
    v_visit     BIGINT;
    v_plan_v1   BIGINT;
    v_plan_v2   BIGINT;
    v_slot_past1 BIGINT;
    v_slot_past2 BIGINT;
    v_slot_a1   BIGINT;
    v_slot_a2   BIGINT;
    v_slot_free BIGINT;
    v_appt_2048 BIGINT;
    v_appt_2050 BIGINT;
    v_sr_104    BIGINT;
BEGIN
    -- Lần khám đã duyệt của BN-2048 (bn001)
    INSERT INTO visit (patient_id, doctor_id, visit_date, status, created_by)
    VALUES (v_p2048, v_bs001, CURRENT_DATE - 3, 'DRAFT', v_bs001)
    RETURNING visit_id INTO v_visit;

    INSERT INTO visit_version (
        visit_id, version_no, diagnosis, allergies, summary, instructions,
        created_by, approved_by, approved_at
    )
    VALUES (
        v_visit, 1,
        'Tăng huyết áp nguyên phát độ 1',
        ARRAY['Penicillin'],
        'Huyết áp tại phòng khám 146/92 mmHg, nhịp tim đều 74 lần/phút, chưa ghi nhận tổn thương cơ quan đích.',
        'Đo huyết áp sáng và tối mỗi ngày, uống thuốc đúng giờ, giảm mặn và đi bộ nhẹ 30 phút/ngày.',
        v_bs001, v_bs001, now() - interval '3 days'
    );

    UPDATE visit
       SET status = 'PUBLISHED', published_version_no = 1, updated_at = now()
     WHERE visit_id = v_visit;

    -- Kế hoạch chăm sóc chuỗi 2 phiên bản cho BN-2048 (v1 Đã thay thế + v2 Đang hiệu lực, 3 hạng mục)
    INSERT INTO care_plan (
        root_plan_id, version_no, patient_id, visit_id, title, status,
        start_date, end_date, effective_date, created_by, published_by, published_at
    )
    VALUES (
        NULL, 1, v_p2048, v_visit, 'Theo dõi huyết áp sau khám', 'SUPERSEDED',
        CURRENT_DATE - 10, CURRENT_DATE + 4, CURRENT_DATE - 10,
        v_bs001, v_bs001, now() - interval '10 days'
    )
    RETURNING plan_id INTO v_plan_v1;

    INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
        (v_plan_v1, 'Đo huyết áp buổi sáng', 'Ngồi nghỉ 5 phút trước khi đo',       'Hằng ngày 07:00', 1),
        (v_plan_v1, 'Uống thuốc hạ áp',      'Amlodipine 5mg sau ăn sáng',          'Hằng ngày 08:00', 2);

    INSERT INTO care_execution (item_id, exec_date, executed_at, status, note, recorded_by)
    SELECT i.item_id, CURRENT_DATE - 8, (CURRENT_DATE - 8 + time '08:15:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
           'DONE', 'Đã đo huyết áp 142/88 mmHg', v_bn001_u
    FROM care_item i WHERE i.plan_id = v_plan_v1;

    INSERT INTO care_plan (
        root_plan_id, version_no, patient_id, visit_id, title, status,
        start_date, end_date, effective_date, change_reason, created_by, published_by, published_at
    )
    VALUES (
        v_plan_v1, 2, v_p2048, v_visit, 'Theo dõi huyết áp sau khám', 'ACTIVE',
        CURRENT_DATE - 3, CURRENT_DATE + 11, CURRENT_DATE - 3,
        'Bổ sung đo huyết áp buổi tối và theo dõi vận động nhẹ',
        v_bs001, v_bs001, now() - interval '3 days'
    )
    RETURNING plan_id INTO v_plan_v2;

    INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
        (v_plan_v2, 'Đo huyết áp sáng và tối', 'Ngồi nghỉ 5 phút trước khi đo và ghi lại chỉ số', 'Hằng ngày 07:00 & 20:00', 1),
        (v_plan_v2, 'Uống thuốc hạ huyết áp',  'Amlodipine 5mg, 1 viên sau ăn sáng',               'Hằng ngày 08:00',         2),
        (v_plan_v2, 'Đi bộ nhẹ 30 phút',       'Đi bộ chậm, dừng ngay nếu thấy chóng mặt',         'Hằng ngày 17:30',         3);

    INSERT INTO care_execution (item_id, exec_date, executed_at, status, note, recorded_by)
    SELECT i.item_id, CURRENT_DATE - 1, (CURRENT_DATE - 1 + time '08:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
           'DONE', 'Huyết áp ổn định 135/85 mmHg', v_bn001_u
    FROM care_item i WHERE i.plan_id = v_plan_v2;

    -- Khung giờ quá khứ cho UI-13 có đủ số liệu Hoàn tất / Đã hủy
    INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by)
    VALUES (
        v_bs001,
        (CURRENT_DATE - 3 + time '08:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        (CURRENT_DATE - 3 + time '08:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        'Phòng khám 204', FALSE, v_nv001
    )
    RETURNING slot_id INTO v_slot_past1;

    INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by)
    VALUES (
        v_bs001,
        (CURRENT_DATE - 2 + time '09:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        (CURRENT_DATE - 2 + time '09:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        'Phòng khám 204', FALSE, v_nv001
    )
    RETURNING slot_id INTO v_slot_past2;

    INSERT INTO appointment (
        patient_id, slot_id, doctor_id, start_at, end_at, status, preparation_note,
        created_by, status_changed_by, status_changed_at
    )
    SELECT v_p2048, s.slot_id, s.doctor_id, s.start_at, s.end_at, 'COMPLETED',
           'Tái khám kiểm tra huyết áp định kỳ.', v_nv001, v_nv001, now() - interval '3 days'
    FROM appointment_slot s WHERE s.slot_id = v_slot_past1;

    INSERT INTO appointment (
        patient_id, slot_id, doctor_id, start_at, end_at, status, status_reason,
        created_by, status_changed_by, status_changed_at
    )
    SELECT v_p2050, s.slot_id, s.doctor_id, s.start_at, s.end_at, 'CANCELLED',
           'Bệnh nhân báo bận công tác đột xuất', v_nv001, v_nv001, now() - interval '2 days'
    FROM appointment_slot s WHERE s.slot_id = v_slot_past2;

    -- Khung giờ tương lai của BS. Trần Minh Đức (Phòng khám 204) và BS. Phạm Thu Hà (Phòng khám 206)
    INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by)
    VALUES (
        v_bs001,
        (CURRENT_DATE + 2 + time '08:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        (CURRENT_DATE + 2 + time '08:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        'Phòng khám 204', TRUE, v_nv001
    )
    RETURNING slot_id INTO v_slot_a1;

    INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by)
    VALUES (
        v_bs001,
        (CURRENT_DATE + 3 + time '09:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        (CURRENT_DATE + 3 + time '09:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        'Phòng khám 204', TRUE, v_nv001
    )
    RETURNING slot_id INTO v_slot_a2;

    INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by)
    VALUES (
        v_bs001,
        (CURRENT_DATE + 5 + time '14:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        (CURRENT_DATE + 5 + time '14:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',
        'Phòng khám 204', TRUE, v_nv001
    )
    RETURNING slot_id INTO v_slot_free;

    INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by)
    VALUES
        (v_bs001, (CURRENT_DATE + 6  + time '08:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', (CURRENT_DATE + 6  + time '08:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'Phòng khám 204', TRUE, v_nv001),
        (v_bs001, (CURRENT_DATE + 7  + time '09:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', (CURRENT_DATE + 7  + time '09:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'Phòng khám 204', TRUE, v_nv001),
        (v_bs001, (CURRENT_DATE + 9  + time '14:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', (CURRENT_DATE + 9  + time '14:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'Phòng khám 204', TRUE, v_nv001),
        (v_bs001, (CURRENT_DATE + 11 + time '09:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', (CURRENT_DATE + 11 + time '09:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'Phòng khám 204', TRUE, v_nv001),
        (v_bs001, (CURRENT_DATE + 13 + time '14:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', (CURRENT_DATE + 13 + time '14:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'Phòng khám 204', TRUE, v_nv001),
        (v_bs002, (CURRENT_DATE + 4  + time '08:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', (CURRENT_DATE + 4  + time '09:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'Phòng khám 206', TRUE, v_nv001),
        (v_bs002, (CURRENT_DATE + 8  + time '14:00:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', (CURRENT_DATE + 8  + time '14:30:00')::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'Phòng khám 206', TRUE, v_nv001);

    -- Lịch hẹn xác nhận của BN-2048 (bn001) và BN-2050 + đề nghị đổi lịch chờ duyệt (cho nv001 & nv002 test TC-4.3-05/08)
    INSERT INTO appointment (patient_id, slot_id, doctor_id, start_at, end_at, status, preparation_note, created_by)
    SELECT v_p2048, s.slot_id, s.doctor_id, s.start_at, s.end_at, 'CONFIRMED',
           'Nhịn ăn sáng trước khi lấy máu, mang theo sổ đo huyết áp.', v_nv001
    FROM appointment_slot s WHERE s.slot_id = v_slot_a1
    RETURNING appointment_id INTO v_appt_2048;

    INSERT INTO appointment (patient_id, slot_id, doctor_id, start_at, end_at, status, preparation_note, created_by)
    SELECT v_p2050, s.slot_id, s.doctor_id, s.start_at, s.end_at, 'CONFIRMED',
           'Mang theo đơn thuốc hiện đang dùng.', v_nv001
    FROM appointment_slot s WHERE s.slot_id = v_slot_a2
    RETURNING appointment_id INTO v_appt_2050;

    INSERT INTO reschedule_request (appointment_id, desired_slot_id, reason, created_by)
    VALUES (v_appt_2050, v_slot_free, 'Bận việc gia đình buổi sáng, xin chuyển sang buổi chiều', v_nv001);

    -- Yêu cầu hỗ trợ #YC-104 (BN-2050, loại CARE, Đang xử lý) và 1 yêu cầu của bn001
    INSERT INTO support_request (request_code, patient_id, type, content, status, assignee_id, created_by)
    VALUES ('YC-104', v_p2050, 'CARE',
            'Sau khi uống thuốc huyết áp buổi sáng thấy hơi choáng nhẹ, nhờ tư vấn cách theo dõi tại nhà.',
            'IN_PROGRESS', v_nv001, v_nv001)
    RETURNING request_id INTO v_sr_104;

    INSERT INTO support_message (request_id, author_id, kind, body, created_at)
    VALUES (v_sr_104, v_nv001, 'REPLY',
            'Đã tiếp nhận yêu cầu. Bác sĩ khuyến nghị đo huyết áp lúc choáng và gửi lại chỉ số trong hôm nay.',
            now() - interval '2 hours');

    INSERT INTO support_assignment_log (request_id, action, from_user_id, to_user_id, acted_by, acted_at)
    VALUES (v_sr_104, 'CLAIM', NULL, v_nv001, v_nv001, now() - interval '3 hours');

    INSERT INTO support_request (patient_id, type, content, related_appointment_id, status, created_by)
    VALUES (v_p2048, 'CARE',
            'Nhờ bác sĩ hướng dẫn thêm về việc đo huyết áp trước hay sau khi uống thuốc buổi sáng.',
            v_appt_2048, 'PENDING', v_bn001_u);

    -- Thông báo trong web cho bn001 (UI-02 / UI-07)
    INSERT INTO notification (recipient_id, type, title, source_type, source_id, milestone, created_at)
    VALUES
        (v_bn001_u, 'CARE_PLAN_PUBLISHED', 'Bác sĩ đã ban hành kế hoạch chăm sóc mới', 'CARE_PLAN',   v_plan_v2,   '', now() - interval '3 days'),
        (v_bn001_u, 'APPOINTMENT_CREATED', 'Bạn có lịch tái khám mới với BS. Trần Minh Đức', 'APPOINTMENT', v_appt_2048, '', now() - interval '1 day')
    ON CONFLICT ON CONSTRAINT uq_notification_dedupe DO NOTHING;
END $$;
