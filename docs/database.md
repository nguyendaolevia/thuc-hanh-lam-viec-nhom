# Thiết kế cơ sở dữ liệu — bản lõi 8 tuần

- **CSDL:** PostgreSQL 14+ (cần extension `btree_gist`, có sẵn trong bản cài chuẩn).
- **Script tạo bảng:** [`schema.sql`](schema.sql) — chạy một lần trên CSDL trống.
- **Nguồn yêu cầu:** Chương I (YC-01…YC-09, QT-01…QT-09, UI-01…UI-13) và [`api.md`](api.md).
- **Phạm vi:** chỉ bản lõi. Người thân/ủy quyền (MR-02), tệp xét nghiệm (MR-05), SMS/email (MR-06), nhắc thuốc (MR-03) **không** có bảng.

## 1. Quy ước chung

| Quy ước | Cách làm | Lý do |
|---|---|---|
| Tên | `snake_case`, số ít (`patient`, `appointment`) | Khớp mục "Thực thể" của Chương I |
| Khóa chính | `BIGINT GENERATED ALWAYS AS IDENTITY` | API trả `id` dạng chuỗi, backend tự đổi |
| Mã hiển thị | `patient_code` = `BN00001`, `request_code` = `HT000001` (sinh từ sequence) | API dùng `code: "BN001"` |
| Trạng thái | `VARCHAR` + `CHECK`, giá trị tiếng Anh viết hoa | Map thẳng sang `enum` Java với `@Enumerated(STRING)` |
| Thời gian | `TIMESTAMPTZ`; ngày thuần dùng `DATE`; múi giờ `Asia/Ho_Chi_Minh` | QT-09 |
| Chống ghi đè | Cột `row_version` → `@Version` trong JPA | Hai nhân viên cùng duyệt/nhận (YC-05, 06, 08) |
| Không xóa | FK để mặc định `RESTRICT`; tài khoản khóa bằng `is_active = false` | QT-08 |
| Lịch sử | Nội dung: bảng phiên bản (`visit_version`, `care_plan`, `care_execution_history`). Ai làm gì: `audit_log` | QT-08, UI-12 |
| Cùng bệnh nhân | Bảng con trỏ tới lần khám/lịch hẹn dùng **FK ghép** `(id, patient_id)` | CSDL tự từ chối nối dữ liệu bệnh nhân A vào B |

## 2. Sơ đồ quan hệ

```mermaid
erDiagram
    department ||--o{ app_user : "thuộc"
    app_user ||--o{ user_session : "có phiên"
    app_user |o--o| patient : "TK bệnh nhân 1:1"
    patient ||--o{ doctor_patient : "phân công"
    app_user ||--o{ doctor_patient : "bác sĩ"

    patient ||--o{ visit : "lần khám"
    visit ||--|{ visit_version : "phiên bản tóm tắt"
    visit ||--o{ care_plan : "kế hoạch"
    care_plan ||--|{ care_item : "hạng mục"
    care_item ||--o{ care_execution : "ghi nhận theo ngày"
    care_execution ||--o{ care_execution_history : "bản cũ khi sửa"

    app_user ||--o{ appointment_slot : "khung của bác sĩ"
    appointment_slot ||--o{ appointment : "giữ chỗ"
    patient ||--o{ appointment : "lịch hẹn"
    appointment |o--o| appointment : "thay thế lịch cũ"
    appointment ||--o{ reschedule_request : "đề nghị đổi"
    appointment_slot ||--o{ reschedule_request : "khung mong muốn"

    patient ||--o{ support_request : "yêu cầu"
    support_request ||--o{ support_message : "trao đổi"
    support_request ||--o{ support_assignment_log : "nhận/chuyển"

    app_user ||--o{ notification : "người nhận"
    app_user ||--o{ audit_log : "người thao tác"
```

## 3. Danh sách bảng

### 3.1 Tài khoản & phiên — YC-01, YC-02 (UI-01, UI-12)

**`app_user`** — mọi tài khoản, mỗi tài khoản đúng **một** vai trò.

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `user_id` | bigint PK | |
| `login_name` | varchar(50) | Duy nhất, không phân biệt hoa thường |
| `password_hash` | varchar(255) | bcrypt/argon2. Không bao giờ lưu mật khẩu thô hay mật khẩu tạm |
| `full_name` | varchar(150) | |
| `role` | varchar | `PATIENT` · `DOCTOR` · `STAFF` · `ADMIN` |
| `staff_code` | varchar(20) | Mã nhân viên, duy nhất, NULL với bệnh nhân |
| `department_id` | FK → `department` | Phạm vi thống kê/phân công của nhân viên |
| `is_active`, `locked_reason` | bool, varchar | Khóa phải có lý do |
| `must_change_password` | bool | `true` khi cấp mới / đặt lại → UI-01 bắt đổi |
| `last_login_at`, `password_changed_at` | timestamptz | |
| `created_by`, `created_at`, `updated_at`, `row_version` | | |

**`user_session`** — phiên đăng nhập lưu ở server để thu hồi được ngay khi đăng xuất, đổi mật khẩu, đặt lại hoặc bị khóa (YC-01). Chỉ lưu `token_hash`. Khi khóa/đặt lại: `UPDATE user_session SET revoked_at = now() WHERE user_id = ? AND revoked_at IS NULL`.

**`department`** — đơn vị/khoa (mã, tên). Bản lõi có thể chỉ có 1 dòng.

### 3.2 Bệnh nhân & phân công — YC-03 (UI-08)

**`patient`** — hồ sơ hành chính.

| Cột | Ghi chú |
|---|---|
| `patient_code` | Duy nhất, tự sinh `BN00001` |
| `full_name`, `date_of_birth`, `gender` (`MALE/FEMALE/OTHER`), `phone`, `email`, `address` | Khớp body `POST /patients` |
| `admin_notes` | Ghi chú hành chính (`notes` trong `PUT /patients/:id`). Không chứa nội dung khám |
| `user_id` | FK `UNIQUE` → `app_user`: tài khoản bệnh nhân ↔ hồ sơ là 1:1. NULL khi chưa cấp tài khoản |

**`doctor_patient`** — lịch sử phân công. Index duy nhất có điều kiện bảo đảm mỗi bệnh nhân chỉ có **một** bác sĩ hiện hành (`ended_at IS NULL`). Phân công lại = đóng dòng cũ + thêm dòng mới, cùng một giao dịch. `assignedDoctorId` trong API lấy từ dòng hiện hành.

### 3.3 Lần khám & tóm tắt — YC-03 (UI-03, UI-09)

- **`visit`**: bệnh nhân, bác sĩ, ngày khám, lịch hẹn liên quan (nếu có, FK ghép bắt buộc là lịch của chính bệnh nhân đó), `status` `DRAFT → PUBLISHED`, `published_version_no` = bản bệnh nhân đang xem.
  - `published_version_no` có FK tới `visit_version (visit_id, version_no)`. Trigger `trg_visit_published_approved` chặn việc trỏ tới bản chưa duyệt.
  - Không lưu "phiên bản hiện tại" trong cột riêng; lấy bằng `max(version_no)` để không bị lệch.
- **`visit_version`**: nội dung thật (`diagnosis`, `allergies text[]`, `summary`, `instructions`).
  - **Bản chưa duyệt sửa tại chỗ**, mỗi lần khám có tối đa **một** bản chưa duyệt (`uq_visit_version_one_draft`).
  - Sửa bản đã duyệt thì thêm phiên bản mới, **bắt buộc** có `change_reason`.
  - Thứ tự duyệt: set `approved_by/approved_at` cho phiên bản → cập nhật `visit.published_version_no` + `status = 'PUBLISHED'`, cùng một transaction.
- `GET /patients/:id/record` lấy `visit_version` có `version_no = visit.published_version_no` của lần khám mới nhất. Bệnh nhân **không bao giờ** thấy bản `DRAFT`.

### 3.4 Kế hoạch chăm sóc — YC-04 (UI-04, UI-09)

- **`care_plan`**: mỗi **phiên bản** là một dòng.
  - `root_plan_id` gom các phiên bản của cùng một kế hoạch: NULL ở phiên bản 1, từ phiên bản 2 **luôn trỏ về phiên bản 1** của cùng bệnh nhân. CHECK `chk_plan_root` và trigger `trg_care_plan_root` bảo đảm điều này.
  - FK ghép `(visit_id, patient_id)`: kế hoạch và lần khám phải cùng bệnh nhân.
  - Trạng thái `DRAFT → ACTIVE → COMPLETED`; khi ban hành bản mới, bản cũ chuyển `SUPERSEDED`. Mỗi chuỗi chỉ có một bản `ACTIVE` (index duy nhất), nên phải **UPDATE bản cũ sang `SUPERSEDED` trước**, rồi mới đặt bản mới `ACTIVE`, trong cùng transaction.
  - Kiểm tra `end_date >= start_date`.
- **`care_item`**: hạng mục thuộc đúng một phiên bản. Ban hành phiên bản mới thì **sao chép** hạng mục (`copied_from_item_id`), nên ghi nhận cũ vẫn trỏ đúng hạng mục của phiên bản cũ.
- **`care_execution`**: ghi nhận tự khai của bệnh nhân.
  - **Không có cột `patient_id`**: bệnh nhân lấy qua `care_item → care_plan.patient_id`, để không có cách nào lệch.
  - `UNIQUE (item_id, exec_date)`: ghi lại cùng ngày thì chép dòng hiện tại sang **`care_execution_history`** rồi `UPDATE`, cùng một transaction.
  - Trạng thái `DONE/SKIPPED/PARTIAL` khớp API.

```sql
-- Ghi nhận của một bệnh nhân (UI-04, bác sĩ xem ở UI-09)
SELECT e.* FROM care_execution e
JOIN care_item i ON i.item_id = e.item_id
JOIN care_plan p ON p.plan_id = i.plan_id
WHERE p.patient_id = :patient_id AND e.exec_date BETWEEN :from AND :to;
```

### 3.5 Khung & lịch hẹn — YC-05 (UI-05, UI-10)

- **`appointment_slot`**: khung giờ của bác sĩ. Ràng buộc `EXCLUDE` chặn hai khung chồng giờ của cùng bác sĩ, **kể cả khung đã đóng**.
  - `is_open = false` nghĩa là ngừng nhận lịch **mới**; lịch đã đặt vẫn giữ. Muốn nhận lại thì mở lại khung cũ, không tạo khung mới chồng lên.
  - Đặt lịch: `SELECT ... FROM appointment_slot WHERE slot_id = :id FOR UPDATE`, kiểm tra `is_open` và giờ ở tương lai, rồi mới `INSERT appointment`. Đóng khung cũng `UPDATE` cùng dòng đó, nên hai thao tác sẽ lần lượt chứ không chen nhau.
- **`appointment`**: lịch của bệnh nhân trong một khung. `doctor_id`, `start_at`, `end_at` được **chép từ khung** lúc tạo để CSDL tự chặn trùng giờ.
  - FK ghép `fk_appt_slot_copy (slot_id, doctor_id, start_at, end_at)` bắt các giá trị này luôn khớp khung. Khung đã có lịch thì **không sửa giờ được**; muốn đổi giờ thì làm theo luồng đổi lịch.
  - `previous_appointment_id` có FK ghép cùng `patient_id`: lịch thay thế phải là của cùng bệnh nhân.
  - Trạng thái: `CONFIRMED → COMPLETED / NO_SHOW / CANCELLED / REPLACED`. `NO_SHOW`, `CANCELLED` bắt buộc `status_reason`.
  - **QT-03 do CSDL bảo đảm**, không cần tự khóa bảng:
    - `uq_appointment_slot_taken`: một khung chỉ giữ một lịch (lịch hủy/thay thế trả chỗ). Hai nhân viên cùng đặt một khung → người sau nhận lỗi unique → API trả `409 SLOT_TAKEN`.
    - `ex_appt_patient_overlap`: một bệnh nhân không có hai lịch `CONFIRMED` trùng giờ.
  - `previous_appointment_id`: lịch mới trỏ về lịch bị thay thế (chuỗi truy vết).

### 3.6 Đề nghị đổi lịch — YC-06 (UI-05, UI-10)

**`reschedule_request`**: lịch hiện hành, khung mong muốn, lý do, `PENDING → APPROVED / REJECTED`, người duyệt, thời điểm, `new_appointment_id`.
- Index duy nhất: mỗi lịch chỉ **một** đề nghị `PENDING` (QT-05) — bấm gửi 2 lần không tạo bản thứ hai.
- `REJECTED` bắt buộc `decision_reason`; `APPROVED` bắt buộc có `new_appointment_id`.
- Khung mong muốn **chưa** được giữ chỗ khi gửi.

**Giao dịch duyệt (QT-04)** — tất cả trong **một** transaction, lỗi ở bước nào cũng rollback hết, lịch cũ còn nguyên:

```sql
BEGIN;
-- 1. Khóa đề nghị, bảo đảm còn PENDING (người khác chưa duyệt)
SELECT ... FROM reschedule_request WHERE request_id = :id AND status = 'PENDING' FOR UPDATE;
-- 2. Lịch cũ -> REPLACED (trả chỗ khung cũ)
UPDATE appointment SET status = 'REPLACED', status_changed_by = :staff, status_changed_at = now(),
       row_version = row_version + 1
 WHERE appointment_id = :old_id AND status = 'CONFIRMED' AND row_version = :ver;
-- 3. Tạo lịch mới ở khung mong muốn (unique index tự chặn nếu khung đã có người)
INSERT INTO appointment (patient_id, slot_id, doctor_id, start_at, end_at, previous_appointment_id, created_by, ...)
VALUES (...) RETURNING appointment_id;
-- 4. Chốt đề nghị
UPDATE reschedule_request SET status = 'APPROVED', decided_by = :staff, decided_at = now(),
       new_appointment_id = :new_id WHERE request_id = :id;
-- 5. Thông báo cũ của lịch cũ hết hiệu lực + thông báo kết quả cho bệnh nhân
UPDATE notification SET is_expired = TRUE WHERE source_type = 'APPOINTMENT' AND source_id = :old_id;
INSERT INTO notification (...) VALUES (...);
-- 6. audit_log
COMMIT;
```

Bước 2 cập nhật 0 dòng hoặc bước 3 lỗi unique → rollback, API trả `409` "khung đã hết chỗ / đã có người xử lý, tải lại".

### 3.7 Yêu cầu hỗ trợ — YC-08 (UI-06, UI-11)

- **`support_request`**: mã `HT000001`, bệnh nhân, `type` `ADMIN` (hành chính) · `CARE` (chăm sóc) · `REMOTE` (hỗ trợ ở xa), nội dung, lịch liên quan (tùy chọn), `PENDING → IN_PROGRESS → RESOLVED`, người phụ trách hiện tại.
  - `related_appointment_id` có FK ghép `(related_appointment_id, patient_id)`: chỉ gắn được lịch của chính bệnh nhân gửi yêu cầu.
  - CHECK: khác `PENDING` thì phải có `assignee_id` (QT-07).
  - "Có phản hồi trước khi hoàn tất" kiểm tra ở service: phải tồn tại `support_message` loại `REPLY`.
  - Nhận xử lý đồng thời: `UPDATE ... SET assignee_id = :me, status = 'IN_PROGRESS' WHERE request_id = :id AND status = 'PENDING'` — cập nhật 0 dòng nghĩa là người khác đã nhận.
- **`support_message`**: dòng thời gian trao đổi. `kind`: `REPLY` (phản hồi xử lý), `INFO_REQUEST` (xin bổ sung), `PATIENT_ADDITION` (bệnh nhân bổ sung).
- **`support_assignment_log`**: mỗi lần nhận (`CLAIM`) / chuyển (`TRANSFER`, bắt buộc lý do).

### 3.8 Thông báo — YC-07 (UI-02, UI-07)

**`notification`**: người nhận, loại, đối tượng nguồn (`source_type` + `source_id` + `source_version`), `milestone` (vd `T-24H`), `is_expired`, `read_at`.
- Khóa duy nhất `(recipient_id, type, source_type, source_id, source_version, milestone)` = QT-06. Khi mở/làm mới trang, backend chạy `INSERT ... ON CONFLICT DO NOTHING` cho các lịch `CONFIRMED` trong 24 giờ tới → làm mới bao nhiêu lần cũng không nhắc trùng.
- `source_id` là khóa "mềm" (không có FK vì trỏ nhiều bảng); khi mở thông báo phải kiểm tra quyền lại.
- `title` không chứa chẩn đoán hay nội dung lâm sàng.

### 3.9 Nhật ký — QT-08 (UI-12)

**`audit_log`**: ai (`actor_id`), làm gì (`action`), trên đối tượng nào (`entity_type`, `entity_id`), lý do, `old_data`/`new_data` (JSONB), thời điểm. Backend ghi trong **cùng** giao dịch với thao tác chính. Cấm đưa `password_hash`, mật khẩu tạm, token vào JSON.

**Không chứa nội dung lâm sàng.** Quản trị viên đọc được bảng này, nên với các `entity_type` lâm sàng (`visit`, `visit_version`, `care_plan`, `care_item`, `care_execution`, `support_request`, `support_message`), CHECK `chk_audit_no_clinical_content` bắt `old_data`, `new_data`, `reason` phải NULL. Khi đó log chỉ ghi "bác sĩ X ban hành kế hoạch #12 lúc 9:00". Nội dung và lý do sửa đã nằm trong bảng phiên bản/lịch sử, vốn được phân quyền theo bệnh nhân.

UI-12 "Lịch sử quản trị" chỉ lấy `entity_type IN ('app_user', 'user_session', 'patient', 'doctor_patient')`.

Gợi ý `action`: `USER_CREATE`, `USER_LOCK`, `USER_UNLOCK`, `PASSWORD_RESET`, `ROLE_CHANGE`, `PATIENT_UPDATE`, `DOCTOR_ASSIGN`, `VISIT_PUBLISH`, `PLAN_PUBLISH`, `EXECUTION_UPDATE`, `APPT_CREATE`, `APPT_STATUS`, `RESCHEDULE_DECIDE`, `SUPPORT_CLAIM`, `SUPPORT_TRANSFER`, `SUPPORT_RESOLVE`.

### 3.10 Bảo vệ quản trị viên cuối cùng — YC-02 (UI-12)

CSDL không tự đếm được, nên service phải **khóa trước rồi mới đếm**. Nếu không khóa, hai admin khóa nhau cùng lúc sẽ cùng đếm thấy 2 người và cùng cho qua, kết quả còn 0 admin.

```sql
BEGIN;
-- Khóa tất cả admin đang hoạt động: transaction thứ hai phải chờ transaction thứ nhất xong
SELECT user_id FROM app_user WHERE role = 'ADMIN' AND is_active FOR UPDATE;
-- Nếu người bị khóa / đổi vai trò là ADMIN và số dòng trên <= 1 -> ROLLBACK, trả 400 LAST_ADMIN
UPDATE app_user SET is_active = FALSE, locked_reason = :reason, row_version = row_version + 1
 WHERE user_id = :target;
UPDATE user_session SET revoked_at = now(), revoke_reason = 'ACCOUNT_LOCKED'
 WHERE user_id = :target AND revoked_at IS NULL;
INSERT INTO audit_log (actor_id, action, entity_type, entity_id, reason) VALUES (:me, 'USER_LOCK', 'app_user', :target, :reason);
COMMIT;
```

Áp dụng cho cả **khóa tài khoản** và **đổi vai trò** khỏi ADMIN. Riêng việc tự khóa chính mình (`CANNOT_LOCK_SELF`) thì chặn ngay trước bước này.

## 4. Thống kê — YC-09 (UI-13)

Không cần bảng riêng, đếm trực tiếp (đã có index):

```sql
-- Lịch theo NGÀY HẸN và trạng thái
SELECT (start_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay_hen, status, count(*)
FROM appointment
WHERE start_at >= :from AND start_at < :to_plus_1_day
GROUP BY 1, 2 ORDER BY 1;

-- Yêu cầu theo NGÀY TẠO
SELECT (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay_tao, count(*)
FROM support_request WHERE created_at >= :from AND created_at < :to_plus_1_day GROUP BY 1;

-- Yêu cầu hoàn tất theo NGÀY XỬ LÝ (chỉ số riêng, không cộng lẫn)
SELECT (resolved_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay_xu_ly, count(*)
FROM support_request WHERE status = 'RESOLVED' AND resolved_at >= :from AND resolved_at < :to_plus_1_day GROUP BY 1;
```

Nhân viên xem theo phạm vi: thêm `JOIN app_user d ON d.user_id = appointment.doctor_id AND d.department_id = :my_department`. Truy vấn thống kê không chọn cột bệnh án.

## 5. Phân quyền đọc dữ liệu (QT-01) — kiểm tra ở backend

| Vai trò | Được đọc |
|---|---|
| PATIENT | Chỉ dòng có `patient_id = (SELECT patient_id FROM patient WHERE user_id = :me)`; chỉ `visit`/`care_plan` đã ban hành |
| DOCTOR | Bệnh nhân có dòng `doctor_patient` hiện hành với `doctor_id = :me` |
| STAFF | Thông tin hành chính, lịch, yêu cầu trong đơn vị; **không** sửa `visit_version`, `care_plan` |
| ADMIN | `app_user`, `audit_log` (chỉ phần tài khoản, xem 3.9), thống kê; **không** đọc `visit_version`, `care_*`, `support_message` |

Mọi API có `:id` phải lọc theo điều kiện trên trong câu `WHERE`, không chỉ ẩn nút ở frontend. Sai quyền trả `403`, không trả `404` giả.

## 6. Điểm cần cả nhóm chốt với `api.md`

1. **Kế hoạch:** API có `DRAFT | ACTIVE | COMPLETED`; CSDL thêm `SUPERSEDED` cho phiên bản cũ. Đề nghị thêm vào API.
2. **Tên trường đăng nhập:** `api.md` dùng `username`, mock `frontend/src/api.js` dùng `login_name`. CSDL dùng `login_name`; API chọn một kiểu (đề nghị camelCase `username` ở JSON như `api.md`).
3. **Dị ứng (`allergies`)** đang để theo từng phiên bản tóm tắt khám. Nếu nhóm muốn là thông tin cố định của bệnh nhân thì chuyển sang bảng `patient`.
4. **Bản ghi thực hiện:** Chương I gọi `care_progress`, API gọi `executions` → CSDL dùng `care_execution` cho khớp API.
5. **Lịch hẹn và đổi lịch (Tuần 4–5)** chưa có trong `api.md` chi tiết; các bảng `appointment_slot`, `appointment`, `reschedule_request` ở trên là cơ sở để viết API.

## 7. Cách chạy

```powershell
psql -U postgres -c "CREATE DATABASE care_mvp"
psql -U postgres -d care_mvp -f docs/schema.sql
```

Với Spring Boot: đặt `spring.jpa.hibernate.ddl-auto=validate` và dùng Flyway/Liquibase với `schema.sql` làm `V1__init.sql`, tránh để Hibernate tự sinh bảng (sẽ mất các index có điều kiện và ràng buộc `EXCLUDE`).
