-- V5: Dữ liệu demo bổ sung cho patient, visit, care_plan
-- Chạy sau V1 (schema), V2 (seed_data), V3 (spring_session), V4 (slot_room_overlap)
-- Tài khoản và bệnh nhân tra theo login_name / patient_code, không ghi cứng id
-- (id tự tăng phụ thuộc thứ tự chèn ở V2: admin=1, bs.an=2, bs.binh=3, nv.lan=4, nv.minh=5, bn01=6...).

-- Thêm bệnh nhân mới (bn11-bn15), chưa có tài khoản đăng nhập
INSERT INTO patient (patient_code, full_name, date_of_birth, gender, phone, email, address, department_id, created_by)
SELECT v.code, v.full_name, v.dob::date, v.gender, v.phone, v.email, v.address,
       (SELECT department_id FROM department WHERE code = v.dept),
       (SELECT user_id FROM app_user WHERE login_name = 'nv.lan')
FROM (VALUES
    ('BN00011', 'Nguyễn Thị Lan', '1988-05-20', 'FEMALE', '0912345611', 'lan.nt@example.com', '123 Lê Lợi, Q1, TP.HCM', 'NOI'),
    ('BN00012', 'Trần Văn Phúc', '1992-11-15', 'MALE', '0912345612', 'phuc.tv@example.com', '456 Nguyễn Huệ, Q1, TP.HCM', 'NOI'),
    ('BN00013', 'Lê Thị Mai', '1980-03-08', 'FEMALE', '0912345613', 'mai.lt@example.com', '789 Điện Biên Phủ, Q3, TP.HCM', 'TIM'),
    ('BN00014', 'Phạm Văn Hùng', '1975-07-22', 'MALE', '0912345614', 'hung.pv@example.com', '321 Cách Mạng Tháng 8, Q10, TP.HCM', 'TIM'),
    ('BN00015', 'Hoàng Thị Thu', '1995-12-01', 'FEMALE', '0912345615', 'thu.ht@example.com', '654 Lý Thường Kiệt, Q11, TP.HCM', 'NOI')
) AS v(code, full_name, dob, gender, phone, email, address, dept);

-- Mã ghi tay ở trên không đi qua sequence: đẩy sequence lên để bệnh nhân tạo sau không bị trùng mã
SELECT setval('patient_code_seq',
              (SELECT max(substring(patient_code FROM 3)::int) FROM patient WHERE patient_code ~ '^BN[0-9]+$'));

-- Phân công bác sĩ cho bệnh nhân mới (khoa Nội: bs.an, khoa Tim mạch: bs.binh)
INSERT INTO doctor_patient (patient_id, doctor_id, assigned_by, assigned_at)
SELECT (SELECT patient_id FROM patient WHERE patient_code = v.code),
       (SELECT user_id FROM app_user WHERE login_name = v.doctor),
       (SELECT user_id FROM app_user WHERE login_name = 'nv.lan'),
       now() - v.ago
FROM (VALUES
    ('BN00011', 'bs.an',   interval '10 days'),
    ('BN00012', 'bs.an',   interval '8 days'),
    ('BN00013', 'bs.binh', interval '7 days'),
    ('BN00014', 'bs.binh', interval '5 days'),
    ('BN00015', 'bs.an',   interval '3 days')
) AS v(code, doctor, ago);

-- Thêm lần khám cho các bệnh nhân.
-- Lần khám tạo ở DRAFT, thêm phiên bản 1 rồi mới chuyển PUBLISHED (chk_visit_published).
DO $$
DECLARE
    v_bs_an   BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bs.an');
    v_bs_binh BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bs.binh');
    v_bn01    BIGINT := (SELECT p.patient_id FROM patient p JOIN app_user u ON u.user_id = p.user_id WHERE u.login_name = 'bn01');
    v_visit   BIGINT;
BEGIN
    -- Lần khám cho bn01 (đã có trong V2, thêm 1 lần nữa)
    INSERT INTO visit (patient_id, doctor_id, visit_date, status, created_by)
    VALUES (v_bn01, v_bs_an, CURRENT_DATE - interval '30 days', 'DRAFT', v_bs_an)
    RETURNING visit_id INTO v_visit;
    INSERT INTO visit_version (visit_id, version_no, diagnosis, allergies, summary, instructions, created_by, approved_by, approved_at)
    VALUES (v_visit, 1,
            'Tăng huyết áp độ 1',
            ARRAY['Penicillin'],
            'Huyết áp 145/95 mmHg. Đã kê đơn thuốc hạ huyết áp.',
            'Uống thuốc đúng giờ, hạn chế muối, tập thể dục nhẹ 30 phút/ngày.',
            v_bs_an, v_bs_an, now() - interval '29 days');
    UPDATE visit SET status = 'PUBLISHED', published_version_no = 1, updated_at = now() WHERE visit_id = v_visit;

    -- Lần khám cho bn11
    INSERT INTO visit (patient_id, doctor_id, visit_date, status, created_by)
    VALUES ((SELECT patient_id FROM patient WHERE patient_code = 'BN00011'), v_bs_an,
            CURRENT_DATE - interval '7 days', 'DRAFT', v_bs_an)
    RETURNING visit_id INTO v_visit;
    INSERT INTO visit_version (visit_id, version_no, diagnosis, allergies, summary, instructions, created_by, approved_by, approved_at)
    VALUES (v_visit, 1,
            'Đái tháo đường type 2',
            ARRAY[]::varchar[],
            'Đường huyết lúc đói 180 mg/dL. Bắt đầu điều trị bằng Metformin.',
            'Kiểm soát chế độ ăn, tránh đường và tinh bột tinh chế. Tập thể dục đều đặn.',
            v_bs_an, v_bs_an, now() - interval '6 days');
    UPDATE visit SET status = 'PUBLISHED', published_version_no = 1, updated_at = now() WHERE visit_id = v_visit;

    -- Lần khám cho bn13
    INSERT INTO visit (patient_id, doctor_id, visit_date, status, created_by)
    VALUES ((SELECT patient_id FROM patient WHERE patient_code = 'BN00013'), v_bs_binh,
            CURRENT_DATE - interval '5 days', 'DRAFT', v_bs_binh)
    RETURNING visit_id INTO v_visit;
    INSERT INTO visit_version (visit_id, version_no, diagnosis, allergies, summary, instructions, created_by, approved_by, approved_at)
    VALUES (v_visit, 1,
            'Viêm khớp dạng thấp',
            ARRAY['Aspirin'],
            'Đau khớp nhiều, đã kê đơn thuốc giảm đau và chống viêm.',
            'Nghỉ ngơi hợp lý, tránh vận động mạnh. Tái khám sau 2 tuần.',
            v_bs_binh, v_bs_binh, now() - interval '4 days');
    UPDATE visit SET status = 'PUBLISHED', published_version_no = 1, updated_at = now() WHERE visit_id = v_visit;
END $$;

-- Kế hoạch chăm sóc cho bn01, gắn với lần khám 30 ngày trước ở trên
INSERT INTO care_plan (patient_id, visit_id, title, status, start_date, end_date, created_by, published_by, published_at, effective_date, version_no)
SELECT p.patient_id,
       (SELECT visit_id FROM visit WHERE patient_id = p.patient_id AND visit_date = CURRENT_DATE - interval '30 days' ORDER BY visit_id DESC LIMIT 1),
       'Kế hoạch chăm sóc tăng huyết áp', 'ACTIVE', CURRENT_DATE - interval '25 days', CURRENT_DATE + interval '30 days',
       d.user_id, d.user_id, now() - interval '24 days', CURRENT_DATE - interval '24 days', 1
FROM patient p
JOIN app_user u ON u.user_id = p.user_id AND u.login_name = 'bn01'
CROSS JOIN (SELECT user_id FROM app_user WHERE login_name = 'bs.an') d;

-- Thêm hạng mục cho kế hoạch bn01
INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
(CURRVAL('care_plan_plan_id_seq'), 'Đo huyết áp', 'Đo huyết áp 2 lần/ngày: sáng và tối', 'Hằng ngày 7:00 và 20:00', 1),
(CURRVAL('care_plan_plan_id_seq'), 'Uống thuốc hạ huyết áp', 'Viên Amlodipine 5mg', 'Hằng ngày 8:00', 2),
(CURRVAL('care_plan_plan_id_seq'), 'Tập thể dục nhẹ', 'Đi bộ hoặc tập yoga 30 phút', 'Hằng ngày 6:00', 3),
(CURRVAL('care_plan_plan_id_seq'), 'Ghi nhật ký ăn uống', 'Ghi lại bữa ăn và lượng muối', 'Hằng ngày', 4);

-- Thêm ghi nhận thực hiện cho bn01 (5 ngày gần đây), do chính bn01 ghi
WITH plan_items AS (
    SELECT item_id FROM care_item WHERE plan_id = CURRVAL('care_plan_plan_id_seq')
)
INSERT INTO care_execution (item_id, exec_date, executed_at, status, note, recorded_by)
SELECT
    item_id,
    exec_date,
    exec_date + time '08:00:00',
    CASE
        WHEN random() < 0.8 THEN 'DONE'
        WHEN random() < 0.9 THEN 'PARTIAL'
        ELSE 'SKIPPED'
    END,
    CASE
        WHEN random() < 0.3 THEN 'Đã thực hiện đầy đủ'
        ELSE NULL
    END,
    (SELECT user_id FROM app_user WHERE login_name = 'bn01')
FROM plan_items
CROSS JOIN generate_series(CURRENT_DATE - interval '4 days', CURRENT_DATE, interval '1 day') AS exec_date;

-- Kế hoạch chăm sóc cho bn11
INSERT INTO care_plan (patient_id, visit_id, title, status, start_date, end_date, created_by, published_by, published_at, effective_date, version_no)
SELECT p.patient_id,
       (SELECT visit_id FROM visit WHERE patient_id = p.patient_id ORDER BY created_at DESC LIMIT 1),
       'Kế hoạch kiểm soát đái tháo đường', 'ACTIVE',
       CURRENT_DATE - interval '5 days', CURRENT_DATE + interval '60 days',
       d.user_id, d.user_id, now() - interval '4 days', CURRENT_DATE - interval '4 days', 1
FROM patient p
CROSS JOIN (SELECT user_id FROM app_user WHERE login_name = 'bs.an') d
WHERE p.patient_code = 'BN00011';

INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
(CURRVAL('care_plan_plan_id_seq'), 'Đo đường huyết', 'Đo đường huyết lúc đói', 'Hằng ngày 6:30', 1),
(CURRVAL('care_plan_plan_id_seq'), 'Uống thuốc Metformin', 'Viên 500mg', 'Hằng ngày 7:00 và 19:00', 2),
(CURRVAL('care_plan_plan_id_seq'), 'Chế độ ăn kiêng', 'Tránh đường, tinh bột trắng', 'Hằng ngày', 3),
(CURRVAL('care_plan_plan_id_seq'), 'Vận động', 'Đi bộ 40 phút', 'Hằng ngày 17:00', 4);

-- Kế hoạch chăm sóc cho bn13
INSERT INTO care_plan (patient_id, visit_id, title, status, start_date, end_date, created_by, published_by, published_at, effective_date, version_no)
SELECT p.patient_id,
       (SELECT visit_id FROM visit WHERE patient_id = p.patient_id ORDER BY created_at DESC LIMIT 1),
       'Kế hoạch điều trị viêm khớp', 'ACTIVE',
       CURRENT_DATE - interval '3 days', CURRENT_DATE + interval '14 days',
       d.user_id, d.user_id, now() - interval '2 days', CURRENT_DATE - interval '2 days', 1
FROM patient p
CROSS JOIN (SELECT user_id FROM app_user WHERE login_name = 'bs.binh') d
WHERE p.patient_code = 'BN00013';

INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
(CURRVAL('care_plan_plan_id_seq'), 'Uống thuốc giảm đau', 'Ibuprofen 400mg', 'Hằng ngày 8:00, 14:00, 20:00', 1),
(CURRVAL('care_plan_plan_id_seq'), 'Chườm nóng khớp', 'Chườm 15-20 phút', 'Hằng ngày 21:00', 2),
(CURRVAL('care_plan_plan_id_seq'), 'Tập vật lý trị liệu', 'Các bài tập giãn cơ nhẹ', '3 lần/tuần', 3);

-- Thêm khung giờ khám trong tương lai (7 ngày tới), do nv.lan tạo.
-- V2 đã có khung 8:00-11:00 các ngày thứ 2-6, nên khung nào trùng giờ với khung sẵn có
-- của cùng bác sĩ hoặc cùng phòng thì bỏ qua (ex_slot_overlap, ex_slot_room_overlap);
-- ngày chạy khác nhau thì chỗ trùng khác nhau.
INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by)
SELECT n.doctor_id, n.start_at, n.start_at + interval '30 minutes', n.location, true,
       (SELECT user_id FROM app_user WHERE login_name = 'nv.lan')
FROM (
    SELECT (SELECT user_id FROM app_user WHERE login_name = v.doctor) AS doctor_id,
           (CURRENT_DATE + v.day_offset + v.start_time)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh' AS start_at,
           v.location
    FROM (VALUES
    -- Bác sĩ An
    ('bs.an',   interval '1 day',  time '08:00:00', 'Phòng khám 101'),
    ('bs.an',   interval '1 day',  time '09:00:00', 'Phòng khám 101'),
    ('bs.an',   interval '1 day',  time '10:00:00', 'Phòng khám 101'),
    ('bs.an',   interval '2 days', time '08:00:00', 'Phòng khám 101'),
    ('bs.an',   interval '2 days', time '09:00:00', 'Phòng khám 101'),
    ('bs.an',   interval '3 days', time '14:00:00', 'Phòng khám 101'),
    ('bs.an',   interval '3 days', time '15:00:00', 'Phòng khám 101'),
    -- Bác sĩ Bình
    ('bs.binh', interval '1 day',  time '08:00:00', 'Phòng khám 102'),
    ('bs.binh', interval '1 day',  time '09:00:00', 'Phòng khám 102'),
    ('bs.binh', interval '2 days', time '10:00:00', 'Phòng khám 102'),
    ('bs.binh', interval '2 days', time '11:00:00', 'Phòng khám 102'),
    ('bs.binh', interval '4 days', time '08:00:00', 'Phòng khám 102')
    ) AS v(doctor, day_offset, start_time, location)
) AS n
WHERE NOT EXISTS (
    SELECT 1 FROM appointment_slot s
    WHERE (s.doctor_id = n.doctor_id OR lower(s.location) = lower(n.location))
      AND tstzrange(s.start_at, s.end_at) && tstzrange(n.start_at, n.start_at + interval '30 minutes')
);

-- Đặt một số lịch tái khám vào khung của bác sĩ đúng giờ đó (khung V2 hoặc khung vừa tạo).
-- Khung đã có người đặt, hoặc bệnh nhân đã có lịch trùng giờ, thì bỏ qua.
INSERT INTO appointment (patient_id, slot_id, doctor_id, start_at, end_at, status, preparation_note, created_by)
SELECT v.patient_id, s.slot_id, s.doctor_id, s.start_at, s.end_at, 'CONFIRMED', v.note,
       (SELECT user_id FROM app_user WHERE login_name = 'nv.lan')
FROM (VALUES
    -- bn01 có lịch ngày mai
    ((SELECT p.patient_id FROM patient p JOIN app_user u ON u.user_id = p.user_id WHERE u.login_name = 'bn01'),
     'bs.an', interval '1 day', time '08:00:00', 'Nhịn ăn sáng, mang theo sổ theo dõi huyết áp'),
    -- bn11 có lịch 2 ngày nữa
    ((SELECT patient_id FROM patient WHERE patient_code = 'BN00011'),
     'bs.an', interval '2 days', time '09:00:00', 'Nhịn ăn 8 tiếng trước khi đến để xét nghiệm đường huyết'),
    -- bn13 có lịch 4 ngày nữa
    ((SELECT patient_id FROM patient WHERE patient_code = 'BN00013'),
     'bs.binh', interval '4 days', time '08:00:00', 'Mang theo kết quả X-quang khớp')
) AS v(patient_id, doctor, day_offset, start_time, note)
JOIN appointment_slot s
  ON s.doctor_id = (SELECT user_id FROM app_user WHERE login_name = v.doctor)
 AND s.start_at = (CURRENT_DATE + v.day_offset + v.start_time)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'
WHERE NOT EXISTS (SELECT 1 FROM appointment a WHERE a.slot_id = s.slot_id AND a.status IN ('CONFIRMED', 'COMPLETED', 'NO_SHOW'))
  AND NOT EXISTS (
    SELECT 1 FROM appointment a
    WHERE a.patient_id = v.patient_id AND a.status = 'CONFIRMED'
      AND tstzrange(a.start_at, a.end_at) && tstzrange(s.start_at, s.end_at)
);

-- Thêm thông báo cho bn01 (bn11-bn15 chưa có tài khoản nên không có thông báo).
-- Tiêu đề không ghi nội dung khám (tên bệnh, thuốc...).
INSERT INTO notification (recipient_id, type, title, source_type, source_id, milestone, created_at)
SELECT u.user_id, v.type, v.title, v.source_type, v.source_id, v.milestone, now() - v.ago
FROM app_user u
CROSS JOIN (VALUES
    ('APPOINTMENT_REMINDER', 'Nhắc lịch tái khám vào ngày mai lúc 8:00', 'APPOINTMENT',
     (SELECT a.appointment_id FROM appointment a JOIN patient p ON p.patient_id = a.patient_id
       JOIN app_user pu ON pu.user_id = p.user_id
      WHERE pu.login_name = 'bn01' AND a.start_at > now() ORDER BY a.start_at LIMIT 1),
     'T-24H', interval '2 hours'),
    ('CARE_PLAN_PUBLISHED', 'Bác sĩ đã ban hành kế hoạch chăm sóc mới', 'CARE_PLAN',
     (SELECT c.plan_id FROM care_plan c JOIN patient p ON p.patient_id = c.patient_id
       JOIN app_user pu ON pu.user_id = p.user_id
      WHERE pu.login_name = 'bn01' AND c.title = 'Kế hoạch chăm sóc tăng huyết áp' LIMIT 1),
     '', interval '24 days')
) AS v(type, title, source_type, source_id, milestone, ago)
WHERE u.login_name = 'bn01'
ON CONFLICT ON CONSTRAINT uq_notification_dedupe DO NOTHING;

-- Thêm một vài yêu cầu hỗ trợ demo (nv.lan tạo hộ bệnh nhân)
INSERT INTO support_request (patient_id, type, content, status, assignee_id, created_by)
SELECT (SELECT patient_id FROM patient WHERE patient_code = v.code), v.type, v.content, v.status,
       (SELECT user_id FROM app_user WHERE login_name = v.assignee),
       (SELECT user_id FROM app_user WHERE login_name = 'nv.lan')
FROM (VALUES
    ('BN00011', 'CARE',  'Tôi cần hướng dẫn thêm về cách đo đường huyết tại nhà', 'PENDING',     NULL),
    ('BN00013', 'ADMIN', 'Xin chuyển lịch khám sang buổi chiều được không ạ?',    'IN_PROGRESS', 'nv.minh')
) AS v(code, type, content, status, assignee);

-- Thêm phản hồi cho yêu cầu hỗ trợ IN_PROGRESS (nv.minh, khoa Tim mạch, đang phụ trách)
INSERT INTO support_message (request_id, author_id, kind, body, created_at)
SELECT r.request_id, (SELECT user_id FROM app_user WHERE login_name = 'nv.minh'), 'REPLY',
       'Chúng tôi sẽ kiểm tra khung giờ buổi chiều và phản hồi lại trong hôm nay.', now() - interval '1 hour'
FROM support_request r JOIN patient p ON p.patient_id = r.patient_id
WHERE p.patient_code = 'BN00013' AND r.type = 'ADMIN';

-- Thêm log phân công yêu cầu hỗ trợ
INSERT INTO support_assignment_log (request_id, action, from_user_id, to_user_id, acted_by, acted_at)
SELECT r.request_id, 'CLAIM', NULL, m.user_id, m.user_id, now() - interval '2 hours'
FROM support_request r
JOIN patient p ON p.patient_id = r.patient_id
CROSS JOIN (SELECT user_id FROM app_user WHERE login_name = 'nv.minh') m
WHERE p.patient_code = 'BN00013' AND r.type = 'ADMIN';

-- Ghi audit log cho các thao tác quan trọng.
-- Với visit / care_plan, reason phải để NULL (chk_audit_no_clinical_content).
INSERT INTO audit_log (actor_id, action, entity_type, entity_id, reason, created_at)
SELECT (SELECT user_id FROM app_user WHERE login_name = 'nv.lan'), 'PATIENT_CREATE', 'patient', p.patient_id, NULL, now() - v.ago
FROM (VALUES ('BN00011', interval '10 days'), ('BN00012', interval '8 days'), ('BN00013', interval '7 days')) AS v(code, ago)
JOIN patient p ON p.patient_code = v.code;

INSERT INTO audit_log (actor_id, action, entity_type, entity_id, reason, created_at)
SELECT d.user_id, v.action, v.entity_type, v.entity_id, NULL, now() - v.ago
FROM (SELECT user_id FROM app_user WHERE login_name = 'bs.an') d
CROSS JOIN (
    SELECT p.patient_id AS bn01 FROM patient p JOIN app_user u ON u.user_id = p.user_id WHERE u.login_name = 'bn01'
) b
CROSS JOIN LATERAL (VALUES
    ('VISIT_CREATE',  'visit',     (SELECT visit_id FROM visit WHERE patient_id = b.bn01 AND visit_date = CURRENT_DATE - interval '30 days' ORDER BY visit_id DESC LIMIT 1), interval '30 days'),
    ('VISIT_PUBLISH', 'visit',     (SELECT visit_id FROM visit WHERE patient_id = b.bn01 AND visit_date = CURRENT_DATE - interval '30 days' ORDER BY visit_id DESC LIMIT 1), interval '29 days'),
    ('PLAN_CREATE',   'care_plan', (SELECT plan_id FROM care_plan WHERE patient_id = b.bn01 AND title = 'Kế hoạch chăm sóc tăng huyết áp' LIMIT 1), interval '25 days'),
    ('PLAN_PUBLISH',  'care_plan', (SELECT plan_id FROM care_plan WHERE patient_id = b.bn01 AND title = 'Kế hoạch chăm sóc tăng huyết áp' LIMIT 1), interval '24 days')
) AS v(action, entity_type, entity_id, ago);
