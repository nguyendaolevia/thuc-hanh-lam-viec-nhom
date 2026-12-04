-- Script nạp dữ liệu tải lớn phục vụ kiểm thử TC-N-04 (1.000 lịch hẹn + 500 yêu cầu hỗ trợ)
-- Toàn bộ dữ liệu gắn vào Khoa Tim mạch (bs001 / nv001) để QA đăng nhập nv001 thấy trọn 1.000+ lịch và 500+ yêu cầu.
-- Chạy tay trên môi trường QA khi cần kiểm tra hiệu năng phân trang / lọc dữ liệu lớn (an toàn UTF-8 trên mọi HĐH):
--   docker cp docs/seed_load_test.sql taman_db:/tmp/seed_load_test.sql
--   docker exec taman_db psql -U taman -d taman -f /tmp/seed_load_test.sql
-- An toàn khi chạy lặp lại (idempotent theo nhãn phòng 'PK-999-LOAD').

SET TIME ZONE 'Asia/Ho_Chi_Minh';

DO $$
DECLARE
    v_bs001    BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'bs001');
    v_nv001    BIGINT := (SELECT user_id FROM app_user WHERE login_name = 'nv001');
    v_tim_dept BIGINT := (SELECT department_id FROM department WHERE code = 'TIM');
    v_patients BIGINT[];
    v_pcount   INT;
    v_existing INT;
BEGIN
    SELECT count(*) INTO v_existing
    FROM appointment_slot
    WHERE location = 'PK-999-LOAD';

    IF v_existing > 0 THEN
        RAISE NOTICE 'Dữ liệu tải lớn TC-N-04 đã tồn tại (% khung giờ), bỏ qua.', v_existing;
        RETURN;
    END IF;

    SELECT array_agg(p.patient_id ORDER BY p.patient_id)
      INTO v_patients
      FROM patient p
     WHERE p.department_id = v_tim_dept;

    v_pcount := array_length(v_patients, 1);
    IF v_pcount IS NULL OR v_pcount = 0 THEN
        RAISE EXCEPTION 'Không tìm thấy bệnh nhân Khoa Tim mạch để nạp dữ liệu tải lớn';
    END IF;

    -- 1.000 khung giờ 15 phút liên tiếp bắt đầu sau 30 ngày (không trùng lịch demo) + 1.000 lịch hẹn thuộc Khoa Tim mạch
    WITH created_slots AS (
        INSERT INTO appointment_slot (doctor_id, start_at, end_at, location, is_open, created_by)
        SELECT v_bs001,
               ((CURRENT_DATE + 30)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') + (n * interval '15 minutes'),
               ((CURRENT_DATE + 30)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') + ((n + 1) * interval '15 minutes'),
               'PK-999-LOAD',
               TRUE,
               v_nv001
        FROM generate_series(0, 999) AS n
        RETURNING slot_id, doctor_id, start_at, end_at
    ),
    numbered AS (
        SELECT slot_id, doctor_id, start_at, end_at,
               row_number() OVER (ORDER BY start_at) - 1 AS idx
        FROM created_slots
    )
    INSERT INTO appointment (patient_id, slot_id, doctor_id, start_at, end_at, status, preparation_note, created_by)
    SELECT v_patients[(idx % v_pcount) + 1],
           slot_id,
           doctor_id,
           start_at,
           end_at,
           CASE WHEN idx % 5 = 0 THEN 'COMPLETED' ELSE 'CONFIRMED' END,
           'Dữ liệu tải lớn TC-N-04 #' || (idx + 1),
           v_nv001
    FROM numbered;

    -- 500 yêu cầu hỗ trợ thuộc Khoa Tim mạch, phân bổ qua các trạng thái PENDING / IN_PROGRESS / RESOLVED
    INSERT INTO support_request (
        patient_id, type, content, status, assignee_id, created_by, resolved_by, resolved_at, created_at
    )
    SELECT v_patients[(n % v_pcount) + 1],
           CASE n % 3 WHEN 0 THEN 'CARE' WHEN 1 THEN 'ADMIN' ELSE 'REMOTE' END,
           'Yêu cầu hỗ trợ kiểm thử tải lớn TC-N-04 #' || (n + 1),
           CASE WHEN n % 3 = 0 THEN 'PENDING' WHEN n % 3 = 1 THEN 'IN_PROGRESS' ELSE 'RESOLVED' END,
           CASE WHEN n % 3 = 0 THEN NULL ELSE v_nv001 END,
           v_nv001,
           CASE WHEN n % 3 = 2 THEN v_nv001 ELSE NULL END,
           CASE WHEN n % 3 = 2 THEN now() - ((n % 14) * interval '1 hour') ELSE NULL END,
           now() - ((n % 30) * interval '2 hours')
    FROM generate_series(0, 499) AS n;

    RAISE NOTICE 'Đã nạp xong 1.000 lịch hẹn và 500 yêu cầu hỗ trợ Khoa Tim mạch phục vụ TC-N-04.';
END $$;
