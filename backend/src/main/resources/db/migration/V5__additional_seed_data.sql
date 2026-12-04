-- V5: Dữ liệu demo bổ sung cho patient, visit, care_plan
-- Chạy sau V1 (schema), V2 (seed_data), V3 (spring_session), V4 (nếu có)

-- Thêm bệnh nhân mới (bn11-bn15)
INSERT INTO patient (patient_code, full_name, date_of_birth, gender, phone, email, address, department_id, created_by) VALUES
('BN00011', 'Nguyễn Thị Lan', '1988-05-20', 'FEMALE', '0912345611', 'lan.nt@example.com', '123 Lê Lợi, Q1, TP.HCM', 1, 2),
('BN00012', 'Trần Văn Phúc', '1992-11-15', 'MALE', '0912345612', 'phuc.tv@example.com', '456 Nguyễn Huệ, Q1, TP.HCM', 1, 2),
('BN00013', 'Lê Thị Mai', '1980-03-08', 'FEMALE', '0912345613', 'mai.lt@example.com', '789 Điện Biên Phủ, Q3, TP.HCM', 2, 2),
('BN00014', 'Phạm Văn Hùng', '1975-07-22', 'MALE', '0912345614', 'hung.pv@example.com', '321 Cách Mạng Tháng 8, Q10, TP.HCM', 2, 2),
('BN00015', 'Hoàng Thị Thu', '1995-12-01', 'FEMALE', '0912345615', 'thu.ht@example.com', '654 Lý Thường Kiệt, Q11, TP.HCM', 1, 2);

-- Phân công bác sĩ cho bệnh nhân mới
INSERT INTO doctor_patient (patient_id, doctor_id, assigned_by, assigned_at) VALUES
(11, 3, 2, now() - interval '10 days'),
(12, 3, 2, now() - interval '8 days'),
(13, 4, 2, now() - interval '7 days'),
(14, 4, 2, now() - interval '5 days'),
(15, 3, 2, now() - interval '3 days');

-- Thêm lần khám cho các bệnh nhân
-- Lần khám cho bn01 (đã có trong V2, thêm 1 lần nữa)
INSERT INTO visit (patient_id, doctor_id, visit_date, status, created_by) VALUES
(1, 3, CURRENT_DATE - interval '30 days', 'PUBLISHED', 3);

INSERT INTO visit_version (visit_id, version_no, diagnosis, allergies, summary, instructions, created_by, approved_by, approved_at) VALUES
(CURRVAL('visit_visit_id_seq'), 1, 
 'Tăng huyết áp độ 1', 
 ARRAY['Penicillin'], 
 'Huyết áp 145/95 mmHg. Đã kê đơn thuốc hạ huyết áp.',
 'Uống thuốc đúng giờ, hạn chế muối, tập thể dục nhẹ 30 phút/ngày.',
 3, 3, now() - interval '29 days');

UPDATE visit SET published_version_no = 1, updated_at = now() WHERE visit_id = CURRVAL('visit_visit_id_seq');

-- Lần khám cho bn11
INSERT INTO visit (patient_id, doctor_id, visit_date, status, created_by) VALUES
(11, 3, CURRENT_DATE - interval '7 days', 'PUBLISHED', 3);

INSERT INTO visit_version (visit_id, version_no, diagnosis, allergies, summary, instructions, created_by, approved_by, approved_at) VALUES
(CURRVAL('visit_visit_id_seq'), 1,
 'Đái tháo đường type 2',
 ARRAY[]::varchar[],
 'Đường huyết lúc đói 180 mg/dL. Bắt đầu điều trị bằng Metformin.',
 'Kiểm soát chế độ ăn, tránh đường và tinh bột tinh chế. Tập thể dục đều đặn.',
 3, 3, now() - interval '6 days');

UPDATE visit SET published_version_no = 1, updated_at = now() WHERE visit_id = CURRVAL('visit_visit_id_seq');

-- Lần khám cho bn13
INSERT INTO visit (patient_id, doctor_id, visit_date, status, created_by) VALUES
(13, 4, CURRENT_DATE - interval '5 days', 'PUBLISHED', 4);

INSERT INTO visit_version (visit_id, version_no, diagnosis, allergies, summary, instructions, created_by, approved_by, approved_at) VALUES
(CURRVAL('visit_visit_id_seq'), 1,
 'Viêm khớp dạng thấp',
 ARRAY['Aspirin'],
 'Đau khớp nhiều, đã kê đơn thuốc giảm đau và chống viêm.',
 'Nghỉ ngơi hợp lý, tránh vận động mạnh. Tái khám sau 2 tuần.',
 4, 4, now() - interval '4 days');

UPDATE visit SET published_version_no = 1, updated_at = now() WHERE visit_id = CURRVAL('visit_visit_id_seq');

-- Thêm kế hoạch chăm sóc cho bn01 (visit_id = 1 từ V2, nếu có)
-- Giả sử visit_id = 1 đã tồn tại từ V2
INSERT INTO care_plan (patient_id, visit_id, title, status, start_date, end_date, created_by, published_by, published_at, effective_date, version_no) VALUES
(1, 1, 'Kế hoạch chăm sóc tăng huyết áp', 'ACTIVE', CURRENT_DATE - interval '25 days', CURRENT_DATE + interval '30 days', 3, 3, now() - interval '24 days', CURRENT_DATE - interval '24 days', 1);

-- Thêm hạng mục cho kế hoạch bn01
INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
(CURRVAL('care_plan_plan_id_seq'), 'Đo huyết áp', 'Đo huyết áp 2 lần/ngày: sáng và tối', 'Hằng ngày 7:00 và 20:00', 1),
(CURRVAL('care_plan_plan_id_seq'), 'Uống thuốc hạ huyết áp', 'Viên Amlodipine 5mg', 'Hằng ngày 8:00', 2),
(CURRVAL('care_plan_plan_id_seq'), 'Tập thể dục nhẹ', 'Đi bộ hoặc tập yoga 30 phút', 'Hằng ngày 6:00', 3),
(CURRVAL('care_plan_plan_id_seq'), 'Ghi nhật ký ăn uống', 'Ghi lại bữa ăn và lượng muối', 'Hằng ngày', 4);

-- Thêm ghi nhận thực hiện cho bn01 (5 ngày gần đây)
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
    11  -- user_id của bn01
FROM plan_items
CROSS JOIN generate_series(CURRENT_DATE - interval '4 days', CURRENT_DATE, interval '1 day') AS exec_date;

-- Kế hoạch chăm sóc cho bn11
INSERT INTO care_plan (patient_id, visit_id, title, status, start_date, end_date, created_by, published_by, published_at, effective_date, version_no) VALUES
(11, (SELECT visit_id FROM visit WHERE patient_id = 11 ORDER BY created_at DESC LIMIT 1), 
 'Kế hoạch kiểm soát đái tháo đường', 'ACTIVE', 
 CURRENT_DATE - interval '5 days', CURRENT_DATE + interval '60 days', 
 3, 3, now() - interval '4 days', CURRENT_DATE - interval '4 days', 1);

INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
(CURRVAL('care_plan_plan_id_seq'), 'Đo đường huyết', 'Đo đường huyết lúc đói', 'Hằng ngày 6:30', 1),
(CURRVAL('care_plan_plan_id_seq'), 'Uống thuốc Metformin', 'Viên 500mg', 'Hằng ngày 7:00 và 19:00', 2),
(CURRVAL('care_plan_plan_id_seq'), 'Chế độ ăn kiêng', 'Tránh đường, tinh bột trắng', 'Hằng ngày', 3),
(CURRVAL('care_plan_plan_id_seq'), 'Vận động', 'Đi bộ 40 phút', 'Hằng ngày 17:00', 4);

-- Kế hoạch chăm sóc cho bn13
INSERT INTO care_plan (patient_id, visit_id, title, status, start_date, end_date, created_by, published_by, published_at, effective_date, version_no) VALUES
(13, (SELECT visit_id FROM visit WHERE patient_id = 13 ORDER BY created_at DESC LIMIT 1),
 'Kế hoạch điều trị viêm khớp', 'ACTIVE',
 CURRENT_DATE - interval '3 days', CURRENT_DATE + interval '14 days',
 4, 4, now() - interval '2 days', CURRENT_DATE - interval '2 days', 1);

INSERT INTO care_item (plan_id, title, description, schedule, sort_order) VALUES
(CURRVAL('care_plan_plan_id_seq'), 'Uống thuốc giảm đau', 'Ibuprofen 400mg', 'Hằng ngày 8:00, 14:00, 20:00', 1),
(CURRVAL('care_plan_plan_id_seq'), 'Chườm nóng khớp', 'Chườm 15-20 phút', 'Hằng ngày 21:00', 2),
(CURRVAL('care_plan_plan_id_seq'), 'Tập vật lý trị liệu', 'Các bài tập giãn cơ nhẹ', '3 lần/tuần', 3);

-- Thêm khung giờ khám trong tương lai (7 ngày tới)
INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by) VALUES
-- Bác sĩ An (doctor_id = 3)
(3, CURRENT_DATE + interval '1 day' + time '08:00:00', CURRENT_DATE + interval '1 day' + time '08:30:00', 'Phòng khám 101', true, 2),
(3, CURRENT_DATE + interval '1 day' + time '09:00:00', CURRENT_DATE + interval '1 day' + time '09:30:00', 'Phòng khám 101', true, 2),
(3, CURRENT_DATE + interval '1 day' + time '10:00:00', CURRENT_DATE + interval '1 day' + time '10:30:00', 'Phòng khám 101', true, 2),
(3, CURRENT_DATE + interval '2 days' + time '08:00:00', CURRENT_DATE + interval '2 days' + time '08:30:00', 'Phòng khám 101', true, 2),
(3, CURRENT_DATE + interval '2 days' + time '09:00:00', CURRENT_DATE + interval '2 days' + time '09:30:00', 'Phòng khám 101', true, 2),
(3, CURRENT_DATE + interval '3 days' + time '14:00:00', CURRENT_DATE + interval '3 days' + time '14:30:00', 'Phòng khám 101', true, 2),
(3, CURRENT_DATE + interval '3 days' + time '15:00:00', CURRENT_DATE + interval '3 days' + time '15:30:00', 'Phòng khám 101', true, 2),
-- Bác sĩ Bình (doctor_id = 4)
(4, CURRENT_DATE + interval '1 day' + time '08:00:00', CURRENT_DATE + interval '1 day' + time '08:30:00', 'Phòng khám 102', true, 2),
(4, CURRENT_DATE + interval '1 day' + time '09:00:00', CURRENT_DATE + interval '1 day' + time '09:30:00', 'Phòng khám 102', true, 2),
(4, CURRENT_DATE + interval '2 days' + time '10:00:00', CURRENT_DATE + interval '2 days' + time '10:30:00', 'Phòng khám 102', true, 2),
(4, CURRENT_DATE + interval '2 days' + time '11:00:00', CURRENT_DATE + interval '2 days' + time '11:30:00', 'Phòng khám 102', true, 2),
(4, CURRENT_DATE + interval '4 days' + time '08:00:00', CURRENT_DATE + interval '4 days' + time '08:30:00', 'Phòng khám 102', true, 2);

-- Đặt một số lịch tái khám
INSERT INTO appointment (patient_id, slot_id, doctor_id, start_at, end_at, status, preparation_note, created_by) VALUES
-- bn01 có lịch ngày mai
(1, (SELECT slot_id FROM appointment_slot WHERE doctor_id = 3 AND start_at = CURRENT_DATE + interval '1 day' + time '08:00:00' LIMIT 1),
 3, CURRENT_DATE + interval '1 day' + time '08:00:00', CURRENT_DATE + interval '1 day' + time '08:30:00',
 'CONFIRMED', 'Nhịn ăn sáng, mang theo sổ theo dõi huyết áp', 2),
 
-- bn11 có lịch 2 ngày nữa
(11, (SELECT slot_id FROM appointment_slot WHERE doctor_id = 3 AND start_at = CURRENT_DATE + interval '2 days' + time '09:00:00' LIMIT 1),
 3, CURRENT_DATE + interval '2 days' + time '09:00:00', CURRENT_DATE + interval '2 days' + time '09:30:00',
 'CONFIRMED', 'Nhịn ăn 8 tiếng trước khi đến để xét nghiệm đường huyết', 2),
 
-- bn13 có lịch 4 ngày nữa
(13, (SELECT slot_id FROM appointment_slot WHERE doctor_id = 4 AND start_at = CURRENT_DATE + interval '4 days' + time '08:00:00' LIMIT 1),
 4, CURRENT_DATE + interval '4 days' + time '08:00:00', CURRENT_DATE + interval '4 days' + time '08:30:00',
 'CONFIRMED', 'Mang theo kết quả X-quang khớp', 2);

-- Thêm thông báo nhắc lịch
INSERT INTO notification (recipient_id, type, title, source_type, source_id, milestone, created_at) VALUES
-- Thông báo cho bn01 (user_id = 11)
(11, 'APPOINTMENT_REMINDER', 'Nhắc lịch tái khám vào ngày mai lúc 8:00', 'APPOINTMENT', 
 (SELECT appointment_id FROM appointment WHERE patient_id = 1 AND start_at > now() ORDER BY start_at LIMIT 1), 
 'T-24H', now() - interval '2 hours'),
 
-- Thông báo cho bn11 (cần tạo user_id cho bn11 trước hoặc bỏ qua nếu chưa có tài khoản)
-- Giả sử bn11 chưa có tài khoản, skip notification

-- Thông báo kế hoạch được ban hành cho bn01
(11, 'CARE_PLAN_PUBLISHED', 'Kế hoạch chăm sóc tăng huyết áp đã được ban hành', 'CARE_PLAN',
 (SELECT plan_id FROM care_plan WHERE patient_id = 1 AND status = 'ACTIVE' LIMIT 1),
 '', now() - interval '24 days');

-- Thêm một vài yêu cầu hỗ trợ demo
INSERT INTO support_request (patient_id, type, content, status, assignee_id, created_by) VALUES
(11, 'CARE', 'Tôi cần hướng dẫn thêm về cách đo đường huyết tại nhà', 'PENDING', NULL, 2),
(13, 'ADMIN', 'Xin chuyển lịch khám sang buổi chiều được không ạ?', 'IN_PROGRESS', 5, 2);

-- Thêm phản hồi cho yêu cầu hỗ trợ
INSERT INTO support_message (request_id, author_id, kind, body, created_at) VALUES
((SELECT request_id FROM support_request WHERE patient_id = 13 AND type = 'ADMIN' LIMIT 1),
 5, 'REPLY', 'Chúng tôi sẽ kiểm tra khung giờ buổi chiều và phản hồi lại trong hôm nay.', now() - interval '1 hour');

-- Cập nhật assignee cho yêu cầu IN_PROGRESS
UPDATE support_request 
SET assignee_id = 5 
WHERE request_id = (SELECT request_id FROM support_request WHERE patient_id = 13 AND type = 'ADMIN' LIMIT 1);

-- Thêm log phân công yêu cầu hỗ trợ
INSERT INTO support_assignment_log (request_id, action, from_user_id, to_user_id, acted_by, acted_at) VALUES
((SELECT request_id FROM support_request WHERE patient_id = 13 AND type = 'ADMIN' LIMIT 1),
 'CLAIM', NULL, 5, 5, now() - interval '2 hours');

-- Ghi audit log cho các thao tác quan trọng
INSERT INTO audit_log (actor_id, action, entity_type, entity_id, reason, created_at) VALUES
(2, 'PATIENT_CREATE', 'patient', 11, NULL, now() - interval '10 days'),
(2, 'PATIENT_CREATE', 'patient', 12, NULL, now() - interval '8 days'),
(2, 'PATIENT_CREATE', 'patient', 13, NULL, now() - interval '7 days'),
(3, 'VISIT_CREATE', 'visit', (SELECT visit_id FROM visit WHERE patient_id = 1 ORDER BY created_at DESC LIMIT 1), NULL, now() - interval '30 days'),
(3, 'VISIT_PUBLISH', 'visit', (SELECT visit_id FROM visit WHERE patient_id = 1 ORDER BY created_at DESC LIMIT 1), 'Version 1', now() - interval '29 days'),
(3, 'PLAN_CREATE', 'care_plan', (SELECT plan_id FROM care_plan WHERE patient_id = 1 LIMIT 1), NULL, now() - interval '25 days'),
(3, 'PLAN_PUBLISH', 'care_plan', (SELECT plan_id FROM care_plan WHERE patient_id = 1 LIMIT 1), NULL, now() - interval '24 days');

COMMIT;
