-- Schema CSDL cho bản MVP (PostgreSQL 14+)
-- Chạy: psql -U postgres -d care_mvp -f schema.sql
-- Ghi chú:
--  - trạng thái dùng varchar + check cho dễ map enum bên Java
--  - thời gian lưu timestamptz, múi giờ Asia/Ho_Chi_Minh
--  - row_version dùng cho @Version (optimistic lock)
--  - không xóa cứng dữ liệu nghiệp vụ, tài khoản không dùng nữa thì khóa

CREATE EXTENSION IF NOT EXISTS btree_gist;  -- cần cho EXCLUDE

SET TIME ZONE 'Asia/Ho_Chi_Minh';

-- ---------------------------------------------------------------------
-- 1. Tài khoản, phiên đăng nhập (YC-01, YC-02, UI-01, UI-12)
-- ---------------------------------------------------------------------
CREATE TABLE department (
    department_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(20)  NOT NULL UNIQUE,
    name            VARCHAR(150) NOT NULL
);

CREATE TABLE app_user (
    user_id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    login_name           VARCHAR(50)  NOT NULL,
    password_hash        VARCHAR(255) NOT NULL,  -- bcrypt
    full_name            VARCHAR(150) NOT NULL,
    role                 VARCHAR(10)  NOT NULL
                         CHECK (role IN ('PATIENT', 'DOCTOR', 'STAFF', 'ADMIN')),
    staff_code           VARCHAR(20)  UNIQUE,  -- mã nhân viên, bệnh nhân để null
    department_id        BIGINT REFERENCES department(department_id),
    phone                VARCHAR(20),
    email                VARCHAR(150),
    is_active            BOOLEAN      NOT NULL DEFAULT TRUE,
    locked_reason        VARCHAR(255),
    must_change_password BOOLEAN      NOT NULL DEFAULT TRUE,  -- cấp mới / reset thì bắt đổi mật khẩu
    password_changed_at  TIMESTAMPTZ,
    last_login_at        TIMESTAMPTZ,
    created_by           BIGINT REFERENCES app_user(user_id),
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    row_version          INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT chk_user_lock_reason CHECK (is_active OR locked_reason IS NOT NULL)
);
-- login không phân biệt hoa thường
CREATE UNIQUE INDEX uq_app_user_login_name ON app_user (lower(login_name));
CREATE INDEX ix_app_user_role ON app_user (role, is_active);

-- lưu session ở server để logout / khóa tài khoản là hủy được ngay, chỉ lưu hash token
CREATE TABLE user_session (
    session_id      UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         BIGINT       NOT NULL REFERENCES app_user(user_id),
    token_hash      VARCHAR(128) NOT NULL UNIQUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at      TIMESTAMPTZ  NOT NULL,
    revoked_at      TIMESTAMPTZ,
    revoke_reason   VARCHAR(30)
                    CHECK (revoke_reason IN ('LOGOUT', 'PASSWORD_CHANGED', 'PASSWORD_RESET', 'ACCOUNT_LOCKED', 'EXPIRED')),
    user_agent      VARCHAR(255),
    ip_address      INET
);
CREATE INDEX ix_user_session_active ON user_session (user_id) WHERE revoked_at IS NULL;

-- ---------------------------------------------------------------------
-- 2. Bệnh nhân và phân công bác sĩ (YC-03, UI-08)
-- ---------------------------------------------------------------------
CREATE SEQUENCE patient_code_seq START 1;

CREATE TABLE patient (
    patient_id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_code    VARCHAR(20)  NOT NULL UNIQUE
                    DEFAULT ('BN' || lpad(nextval('patient_code_seq')::text, 5, '0')),
    full_name       VARCHAR(150) NOT NULL,
    date_of_birth   DATE         NOT NULL,
    gender          VARCHAR(10)  NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
    phone           VARCHAR(20),
    email           VARCHAR(150),
    address         VARCHAR(255),
    admin_notes     TEXT,  -- ghi chú hành chính
    user_id         BIGINT UNIQUE REFERENCES app_user(user_id),  -- 1 tài khoản bệnh nhân - 1 hồ sơ
    department_id   BIGINT REFERENCES department(department_id),
    created_by      BIGINT       NOT NULL REFERENCES app_user(user_id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    row_version     INTEGER      NOT NULL DEFAULT 0
);
CREATE INDEX ix_patient_name  ON patient (lower(full_name));
CREATE INDEX ix_patient_phone ON patient (phone);

-- mỗi bệnh nhân chỉ có 1 bác sĩ đang phụ trách (ended_at null)
CREATE TABLE doctor_patient (
    assignment_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id      BIGINT      NOT NULL REFERENCES patient(patient_id),
    doctor_id       BIGINT      NOT NULL REFERENCES app_user(user_id),
    assigned_by     BIGINT      NOT NULL REFERENCES app_user(user_id),
    assigned_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at        TIMESTAMPTZ,
    end_reason      VARCHAR(255),
    CONSTRAINT chk_dp_end CHECK (ended_at IS NULL OR ended_at >= assigned_at)
);
CREATE UNIQUE INDEX uq_doctor_patient_current ON doctor_patient (patient_id) WHERE ended_at IS NULL;
CREATE INDEX ix_doctor_patient_doctor ON doctor_patient (doctor_id) WHERE ended_at IS NULL;

-- ---------------------------------------------------------------------
-- 3. Lần khám và tóm tắt có phiên bản (YC-03, UI-03, UI-09)
-- ---------------------------------------------------------------------
CREATE TABLE visit (
    visit_id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id            BIGINT      NOT NULL REFERENCES patient(patient_id),
    doctor_id             BIGINT      NOT NULL REFERENCES app_user(user_id),
    appointment_id        BIGINT,  -- fk thêm ở dưới, sau bảng appointment
    visit_date            DATE        NOT NULL,
    status                VARCHAR(10) NOT NULL DEFAULT 'DRAFT'
                          CHECK (status IN ('DRAFT', 'PUBLISHED')),
    -- bản đang hiển thị cho bệnh nhân, phải là bản đã duyệt (xem trigger bên dưới)
    published_version_no  INTEGER,
    created_by            BIGINT      NOT NULL REFERENCES app_user(user_id),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    row_version           INTEGER     NOT NULL DEFAULT 0,
    CONSTRAINT chk_visit_published CHECK (status = 'DRAFT' OR published_version_no IS NOT NULL),
    -- để bảng con làm fk (visit_id, patient_id)
    CONSTRAINT uq_visit_patient UNIQUE (visit_id, patient_id)
);
CREATE INDEX ix_visit_patient ON visit (patient_id, visit_date DESC);
CREATE INDEX ix_visit_doctor  ON visit (doctor_id, visit_date DESC);

-- bản nháp thì sửa trực tiếp, bản đã duyệt muốn sửa thì thêm version mới
-- mỗi lần khám tối đa 1 bản nháp
CREATE TABLE visit_version (
    visit_version_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    visit_id         BIGINT      NOT NULL REFERENCES visit(visit_id),
    version_no       INTEGER     NOT NULL,
    diagnosis        TEXT,
    allergies        TEXT[]      NOT NULL DEFAULT '{}',
    summary          TEXT,
    instructions     TEXT,  -- hướng dẫn sau khám
    change_reason    VARCHAR(255),  -- từ version 2 phải có lý do
    created_by       BIGINT      NOT NULL REFERENCES app_user(user_id),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    approved_by      BIGINT REFERENCES app_user(user_id),
    approved_at      TIMESTAMPTZ,
    UNIQUE (visit_id, version_no),
    CONSTRAINT chk_vv_reason   CHECK (version_no = 1 OR change_reason IS NOT NULL),
    CONSTRAINT chk_vv_approved CHECK ((approved_by IS NULL) = (approved_at IS NULL))
);
CREATE UNIQUE INDEX uq_visit_version_one_draft ON visit_version (visit_id) WHERE approved_at IS NULL;

ALTER TABLE visit
    ADD CONSTRAINT fk_visit_published_version
    FOREIGN KEY (visit_id, published_version_no) REFERENCES visit_version (visit_id, version_no);

-- chặn publish bản chưa duyệt
CREATE FUNCTION check_visit_published_approved() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.published_version_no IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM visit_version
         WHERE visit_id = NEW.visit_id
           AND version_no = NEW.published_version_no
           AND approved_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Phiên bản % của lần khám % chưa được duyệt', NEW.published_version_no, NEW.visit_id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_visit_published_approved
    BEFORE INSERT OR UPDATE OF published_version_no ON visit
    FOR EACH ROW EXECUTE FUNCTION check_visit_published_approved();

-- ---------------------------------------------------------------------
-- 4. Kế hoạch chăm sóc, hạng mục, ghi nhận (YC-04, UI-04, UI-09)
--    mỗi version kế hoạch là 1 dòng, root_plan_id trỏ về version 1
-- ---------------------------------------------------------------------
CREATE TABLE care_plan (
    plan_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- null ở version 1
    root_plan_id     BIGINT      REFERENCES care_plan(plan_id),
    version_no       INTEGER     NOT NULL DEFAULT 1,
    patient_id       BIGINT      NOT NULL,
    visit_id         BIGINT      NOT NULL,
    title            VARCHAR(200) NOT NULL,
    status           VARCHAR(12) NOT NULL DEFAULT 'DRAFT'
                     CHECK (status IN ('DRAFT', 'ACTIVE', 'COMPLETED', 'SUPERSEDED')),
    start_date       DATE        NOT NULL,
    end_date         DATE,
    effective_date   DATE,  -- ngày hiệu lực khi ban hành
    change_reason    VARCHAR(255),
    created_by       BIGINT      NOT NULL REFERENCES app_user(user_id),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_by     BIGINT REFERENCES app_user(user_id),
    published_at     TIMESTAMPTZ,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    row_version      INTEGER     NOT NULL DEFAULT 0,
    CONSTRAINT chk_plan_dates     CHECK (end_date IS NULL OR end_date >= start_date),
    CONSTRAINT chk_plan_published CHECK (status = 'DRAFT' OR published_at IS NOT NULL),
    CONSTRAINT chk_plan_reason    CHECK (version_no = 1 OR change_reason IS NOT NULL),
    CONSTRAINT chk_plan_root      CHECK ((root_plan_id IS NULL) = (version_no = 1)),
    -- kế hoạch phải cùng bệnh nhân với lần khám
    CONSTRAINT fk_plan_visit_patient FOREIGN KEY (visit_id, patient_id)
        REFERENCES visit (visit_id, patient_id)
);
CREATE UNIQUE INDEX uq_care_plan_version ON care_plan (COALESCE(root_plan_id, plan_id), version_no);
-- mỗi kế hoạch chỉ 1 version ACTIVE
-- lúc ban hành: update bản cũ thành SUPERSEDED trước rồi mới active bản mới
CREATE UNIQUE INDEX uq_care_plan_active ON care_plan (COALESCE(root_plan_id, plan_id)) WHERE status = 'ACTIVE';
CREATE INDEX ix_care_plan_patient ON care_plan (patient_id, status);
CREATE INDEX ix_care_plan_visit   ON care_plan (visit_id);

-- root_plan_id phải là version 1 của cùng bệnh nhân
CREATE FUNCTION check_care_plan_root() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.root_plan_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM care_plan
         WHERE plan_id = NEW.root_plan_id
           AND root_plan_id IS NULL
           AND patient_id = NEW.patient_id
    ) THEN
        RAISE EXCEPTION 'root_plan_id % phải là phiên bản 1 của cùng bệnh nhân', NEW.root_plan_id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_care_plan_root
    BEFORE INSERT OR UPDATE OF root_plan_id, patient_id ON care_plan
    FOR EACH ROW EXECUTE FUNCTION check_care_plan_root();

-- mỗi version có bộ hạng mục riêng, ra version mới thì copy sang
CREATE TABLE care_item (
    item_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plan_id          BIGINT       NOT NULL REFERENCES care_plan(plan_id),
    title            VARCHAR(200) NOT NULL CHECK (length(trim(title)) > 0),
    description      TEXT,
    schedule         VARCHAR(100) NOT NULL,  -- vd: Hằng ngày 7:00
    sort_order       INTEGER      NOT NULL DEFAULT 0,
    copied_from_item_id BIGINT REFERENCES care_item(item_id)
);
CREATE INDEX ix_care_item_plan ON care_item (plan_id, sort_order);

-- ghi nhận của bệnh nhân, mỗi hạng mục mỗi ngày 1 dòng
-- sửa lại thì copy bản cũ sang care_execution_history rồi update
-- không lưu patient_id, lấy qua care_item -> care_plan
CREATE TABLE care_execution (
    execution_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    item_id          BIGINT      NOT NULL REFERENCES care_item(item_id),
    exec_date        DATE        NOT NULL,
    executed_at      TIMESTAMPTZ NOT NULL,
    status           VARCHAR(10) NOT NULL CHECK (status IN ('DONE', 'SKIPPED', 'PARTIAL')),
    note             TEXT,  -- khó khăn bệnh nhân gặp
    recorded_by      BIGINT      NOT NULL REFERENCES app_user(user_id),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    row_version      INTEGER     NOT NULL DEFAULT 0,
    UNIQUE (item_id, exec_date)
);

-- lịch sử sửa ghi nhận, để riêng không bỏ vào audit_log vì admin đọc được audit_log
CREATE TABLE care_execution_history (
    history_id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    execution_id     BIGINT      NOT NULL REFERENCES care_execution(execution_id),
    status           VARCHAR(10) NOT NULL,
    note             TEXT,
    executed_at      TIMESTAMPTZ NOT NULL,
    recorded_by      BIGINT      NOT NULL REFERENCES app_user(user_id),
    replaced_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_care_execution_history ON care_execution_history (execution_id, replaced_at);

-- ---------------------------------------------------------------------
-- 5. Khung tiếp nhận và lịch tái khám (YC-05, UI-05, UI-10)
-- ---------------------------------------------------------------------
CREATE TABLE appointment_slot (
    slot_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doctor_id        BIGINT       NOT NULL REFERENCES app_user(user_id),
    start_at         TIMESTAMPTZ  NOT NULL,
    end_at           TIMESTAMPTZ  NOT NULL,
    location         VARCHAR(150) NOT NULL,
    -- is_open = false: không nhận lịch mới nữa nhưng khung vẫn chiếm giờ
    -- lúc đặt lịch nhớ select ... for update khung rồi check is_open
    is_open          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_by       BIGINT       NOT NULL REFERENCES app_user(user_id),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_slot_time CHECK (end_at > start_at),
    -- 1 bác sĩ không có 2 khung trùng giờ
    CONSTRAINT ex_slot_overlap EXCLUDE USING gist (
        doctor_id WITH =, tstzrange(start_at, end_at) WITH &&
    ),
    -- cho fk ghép bên appointment
    CONSTRAINT uq_slot_copy UNIQUE (slot_id, doctor_id, start_at, end_at)
);
CREATE INDEX ix_slot_doctor_time ON appointment_slot (doctor_id, start_at);

CREATE TABLE appointment (
    appointment_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id              BIGINT      NOT NULL REFERENCES patient(patient_id),
    -- doctor_id, start_at, end_at copy từ slot để check trùng giờ của bệnh nhân
    -- có fk ghép với slot nên luôn khớp
    slot_id                 BIGINT      NOT NULL,
    doctor_id               BIGINT      NOT NULL REFERENCES app_user(user_id),
    start_at                TIMESTAMPTZ NOT NULL,
    end_at                  TIMESTAMPTZ NOT NULL,
    status                  VARCHAR(10) NOT NULL DEFAULT 'CONFIRMED'
                            CHECK (status IN ('CONFIRMED', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'REPLACED')),
    preparation_note        TEXT,  -- hướng dẫn chuẩn bị
    status_reason           VARCHAR(255),
    previous_appointment_id BIGINT UNIQUE,  -- lịch cũ bị thay thế (khi đổi lịch)
    created_by              BIGINT      NOT NULL REFERENCES app_user(user_id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    status_changed_by       BIGINT REFERENCES app_user(user_id),
    status_changed_at       TIMESTAMPTZ,
    row_version             INTEGER     NOT NULL DEFAULT 0,
    CONSTRAINT chk_appt_time   CHECK (end_at > start_at),
    CONSTRAINT chk_appt_reason CHECK (status NOT IN ('NO_SHOW', 'CANCELLED') OR status_reason IS NOT NULL),
    -- bệnh nhân không có 2 lịch trùng giờ
    CONSTRAINT ex_appt_patient_overlap EXCLUDE USING gist (
        patient_id WITH =, tstzrange(start_at, end_at) WITH &&
    ) WHERE (status = 'CONFIRMED'),
    CONSTRAINT fk_appt_slot_copy FOREIGN KEY (slot_id, doctor_id, start_at, end_at)
        REFERENCES appointment_slot (slot_id, doctor_id, start_at, end_at),
    -- cho fk (appointment_id, patient_id)
    CONSTRAINT uq_appt_patient UNIQUE (appointment_id, patient_id)
);
-- lịch mới và lịch cũ phải cùng bệnh nhân
ALTER TABLE appointment
    ADD CONSTRAINT fk_appt_previous_same_patient FOREIGN KEY (previous_appointment_id, patient_id)
    REFERENCES appointment (appointment_id, patient_id);
-- 1 khung chỉ 1 lịch, hủy / thay thế thì trả chỗ
CREATE UNIQUE INDEX uq_appointment_slot_taken ON appointment (slot_id)
    WHERE status IN ('CONFIRMED', 'COMPLETED', 'NO_SHOW');
CREATE INDEX ix_appointment_patient ON appointment (patient_id, start_at DESC);
CREATE INDEX ix_appointment_stats   ON appointment (start_at, status);

ALTER TABLE visit
    ADD CONSTRAINT fk_visit_appointment FOREIGN KEY (appointment_id, patient_id)
    REFERENCES appointment (appointment_id, patient_id);

-- ---------------------------------------------------------------------
-- 6. Đề nghị đổi lịch (YC-06, UI-05, UI-10)
--    khung mong muốn chưa giữ chỗ, lúc duyệt mới check lại
-- ---------------------------------------------------------------------
CREATE TABLE reschedule_request (
    request_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    appointment_id      BIGINT       NOT NULL REFERENCES appointment(appointment_id),
    desired_slot_id     BIGINT       NOT NULL REFERENCES appointment_slot(slot_id),
    reason              VARCHAR(500) NOT NULL CHECK (length(trim(reason)) > 0),
    status              VARCHAR(10)  NOT NULL DEFAULT 'PENDING'
                        CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    decision_reason     VARCHAR(500),
    decided_by          BIGINT REFERENCES app_user(user_id),
    decided_at          TIMESTAMPTZ,
    new_appointment_id  BIGINT UNIQUE REFERENCES appointment(appointment_id),
    created_by          BIGINT       NOT NULL REFERENCES app_user(user_id),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    row_version         INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT chk_rr_decided  CHECK (status = 'PENDING' OR (decided_by IS NOT NULL AND decided_at IS NOT NULL)),
    CONSTRAINT chk_rr_rejected CHECK (status <> 'REJECTED' OR decision_reason IS NOT NULL),
    CONSTRAINT chk_rr_approved CHECK (status <> 'APPROVED' OR new_appointment_id IS NOT NULL)
);
-- mỗi lịch chỉ 1 đề nghị đang chờ
CREATE UNIQUE INDEX uq_reschedule_pending ON reschedule_request (appointment_id) WHERE status = 'PENDING';
CREATE INDEX ix_reschedule_status ON reschedule_request (status, created_at);

-- ---------------------------------------------------------------------
-- 7. Yêu cầu hỗ trợ (YC-08, UI-06, UI-11)
-- ---------------------------------------------------------------------
CREATE SEQUENCE support_code_seq START 1;

CREATE TABLE support_request (
    request_id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    request_code            VARCHAR(20) NOT NULL UNIQUE
                            DEFAULT ('HT' || lpad(nextval('support_code_seq')::text, 6, '0')),
    patient_id              BIGINT      NOT NULL REFERENCES patient(patient_id),
    type                    VARCHAR(12) NOT NULL CHECK (type IN ('ADMIN', 'CARE', 'REMOTE')),
    content                 TEXT        NOT NULL CHECK (length(trim(content)) > 0),
    related_appointment_id  BIGINT,  -- có thể null, nếu có thì phải là lịch của bệnh nhân này
    status                  VARCHAR(12) NOT NULL DEFAULT 'PENDING'
                            CHECK (status IN ('PENDING', 'IN_PROGRESS', 'RESOLVED')),
    assignee_id             BIGINT REFERENCES app_user(user_id),
    created_by              BIGINT      NOT NULL REFERENCES app_user(user_id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_by             BIGINT REFERENCES app_user(user_id),
    resolved_at             TIMESTAMPTZ,
    row_version             INTEGER     NOT NULL DEFAULT 0,
    -- phải có người nhận mới được chuyển trạng thái
    CONSTRAINT chk_sr_assignee CHECK (status = 'PENDING' OR assignee_id IS NOT NULL),
    CONSTRAINT chk_sr_resolved CHECK ((status = 'RESOLVED') = (resolved_at IS NOT NULL)),
    -- check có phản hồi trước khi RESOLVED thì làm ở service
    CONSTRAINT fk_sr_appointment_patient FOREIGN KEY (related_appointment_id, patient_id)
        REFERENCES appointment (appointment_id, patient_id)
);
CREATE INDEX ix_support_patient  ON support_request (patient_id, created_at DESC);
CREATE INDEX ix_support_queue    ON support_request (status, assignee_id, created_at);
CREATE INDEX ix_support_resolved ON support_request (resolved_at) WHERE status = 'RESOLVED';

CREATE TABLE support_message (
    message_id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    request_id      BIGINT      NOT NULL REFERENCES support_request(request_id),
    author_id       BIGINT      NOT NULL REFERENCES app_user(user_id),
    kind            VARCHAR(15) NOT NULL
                    CHECK (kind IN ('REPLY', 'INFO_REQUEST', 'PATIENT_ADDITION')),
    body            TEXT        NOT NULL CHECK (length(trim(body)) > 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_support_message_request ON support_message (request_id, created_at);

CREATE TABLE support_assignment_log (
    log_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    request_id      BIGINT      NOT NULL REFERENCES support_request(request_id),
    action          VARCHAR(10) NOT NULL CHECK (action IN ('CLAIM', 'TRANSFER')),
    from_user_id    BIGINT REFERENCES app_user(user_id),
    to_user_id      BIGINT      NOT NULL REFERENCES app_user(user_id),
    reason          VARCHAR(255),
    acted_by        BIGINT      NOT NULL REFERENCES app_user(user_id),
    acted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_sal_transfer CHECK (action <> 'TRANSFER' OR reason IS NOT NULL)
);
CREATE INDEX ix_support_assign_request ON support_assignment_log (request_id, acted_at);

-- ---------------------------------------------------------------------
-- 8. Thông báo trong web (YC-07, UI-02, UI-07)
--    unique theo người nhận + đối tượng + version + mốc nhắc để không nhắc trùng
--    title không ghi nội dung khám
-- ---------------------------------------------------------------------
CREATE TABLE notification (
    notification_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    recipient_id    BIGINT       NOT NULL REFERENCES app_user(user_id),
    type            VARCHAR(25)  NOT NULL CHECK (type IN (
                        'APPOINTMENT_REMINDER', 'APPOINTMENT_CREATED', 'APPOINTMENT_CHANGED',
                        'RESCHEDULE_RESULT', 'SUPPORT_REPLY', 'CARE_PLAN_PUBLISHED')),
    title           VARCHAR(200) NOT NULL,
    source_type     VARCHAR(20)  NOT NULL CHECK (source_type IN (
                        'APPOINTMENT', 'RESCHEDULE_REQUEST', 'SUPPORT_REQUEST', 'CARE_PLAN')),
    source_id       BIGINT       NOT NULL,
    source_version  INTEGER      NOT NULL DEFAULT 1,
    milestone       VARCHAR(20)  NOT NULL DEFAULT '',  -- vd 'T-24H', để '' nếu không phải nhắc lịch
    is_expired      BOOLEAN      NOT NULL DEFAULT FALSE,  -- lịch bị hủy / thay thế thì đánh dấu hết hiệu lực
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    read_at         TIMESTAMPTZ,
    CONSTRAINT uq_notification_dedupe UNIQUE (recipient_id, type, source_type, source_id, source_version, milestone)
);
CREATE INDEX ix_notification_inbox ON notification (recipient_id, created_at DESC);
CREATE INDEX ix_notification_unread ON notification (recipient_id) WHERE read_at IS NULL;

-- ---------------------------------------------------------------------
-- 9. Nhật ký thay đổi (QT-08, UI-12 "Lịch sử quản trị")
--    không lưu mật khẩu, token vào old_data/new_data
--    admin đọc được bảng này nên dữ liệu khám chỉ ghi id, không ghi nội dung
-- ---------------------------------------------------------------------
CREATE TABLE audit_log (
    audit_id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id        BIGINT REFERENCES app_user(user_id),  -- null nếu hệ thống tự chạy
    action          VARCHAR(40)  NOT NULL,  -- vd USER_CREATE, USER_LOCK
    entity_type     VARCHAR(30)  NOT NULL,  -- tên bảng
    entity_id       BIGINT       NOT NULL,
    reason          VARCHAR(500),
    old_data        JSONB,
    new_data        JSONB,
    ip_address      INET,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_audit_no_clinical_content CHECK (
        entity_type NOT IN ('visit', 'visit_version', 'care_plan', 'care_item', 'care_execution',
                            'support_request', 'support_message')
        OR (old_data IS NULL AND new_data IS NULL AND reason IS NULL)
    )
);
CREATE INDEX ix_audit_entity ON audit_log (entity_type, entity_id, created_at DESC);
CREATE INDEX ix_audit_actor  ON audit_log (actor_id, created_at DESC);
