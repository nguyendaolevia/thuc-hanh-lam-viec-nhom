# Tài liệu API — Tuần 1 (và danh sách API Tuần 2–3)

Quy ước chung:
- Base URL: `/api/v1`
- Header xác thực (trừ login): `Authorization: Bearer <token>` — token là mã phiên lưu ở máy chủ (Postgres), hết hạn sau 30 phút không dùng
- Định dạng phản hồi lỗi chuẩn: `{ "code": "ERROR_CODE", "message": "Mô tả lỗi", "fieldErrors": { "tenTruong": "lỗi" } }`
- Id trả về dạng chuỗi
- Tài khoản đang bị buộc đổi mật khẩu gọi API khác `/auth/me`, `/auth/change-password`, `/auth/logout` → `403` (`PASSWORD_CHANGE_REQUIRED`)
- Kiểm tra máy chủ: `GET /health` → `{ "status": "OK", "db": "UP" }` (không cần đăng nhập)

---

## 1. Xác thực & Tài khoản (`UI-01`)

### `POST /auth/login` — Đăng nhập
- **Dữ liệu gửi:** `{ "username": "string", "password": "string" }`
- **Dữ liệu nhận (200):** `{ "accessToken": "string", "role": "PATIENT | DOCTOR | STAFF | ADMIN", "mustChangePassword": false, "user": { "id": "string", "username": "string", "fullName": "string" } }`
- **Lỗi có thể gặp:** `400` (`VALIDATION_ERROR`), `401` (`INVALID_CREDENTIALS`), `423` (`ACCOUNT_LOCKED`)

### `POST /auth/logout` — Đăng xuất
- **Dữ liệu gửi:** `{}` (hoặc refresh token nếu có)
- **Dữ liệu nhận (200):** `{ "message": "Logged out" }`
- **Lỗi có thể gặp:** `401` (`UNAUTHORIZED`)

### `GET /auth/me` — Xem tài khoản đang đăng nhập
- **Dữ liệu gửi:** Không có body (cần Bearer token)
- **Dữ liệu nhận (200):** `{ "id": "string", "username": "string", "fullName": "string", "role": "string", "mustChangePassword": false }`
- **Lỗi có thể gặp:** `401` (`UNAUTHORIZED`)

### `POST /auth/change-password` — Đổi mật khẩu
- **Dữ liệu gửi:** `{ "currentPassword": "string", "newPassword": "string" }`
- **Dữ liệu nhận (200):** `{ "message": "Password updated" }`
- **Quy tắc mật khẩu:** tối thiểu 10 ký tự, có cả chữ và số. Đổi xong thì các máy khác đang đăng nhập bị đăng xuất, máy hiện tại giữ nguyên.
- **Lỗi có thể gặp:** `400` (`WEAK_PASSWORD` / `SAME_PASSWORD`), `401` (`WRONG_PASSWORD`)

---

## 2. Quản lý tài khoản & Phân quyền (`UI-12`)

Chỉ quản trị viên, trừ `GET /users?role=DOCTOR` (nhân viên / bác sĩ dùng cho ô chọn bác sĩ, chỉ trả bác sĩ đang hoạt động cùng khoa, không có `profileCode`, `phone`).
Mật khẩu tạm do máy chủ sinh, chỉ trả **một lần** trong phản hồi, không lưu ở danh sách hay nhật ký.

### `GET /users` — Danh sách tài khoản
- **Query:** `?role=PATIENT|DOCTOR|STAFF|ADMIN&keyword=&isActive=true|false&page=1&limit=20` (`keyword` khớp tên đăng nhập, họ tên, mã hồ sơ; gõ `BN-00002` hay `BN00002` đều được)
- **200:** `{ "items": [ { "id", "username", "fullName", "role", "isActive", "departmentName", "profileCode", "phone", "mustChangePassword", "lockedReason", "lastLoginAt" } ], "total": 0 }`
- **Lỗi:** `401`, `403` (`FORBIDDEN`)

### `GET /users/profile-lookup?role=&code=` — Đối chiếu mã hồ sơ trước khi cấp
- Bệnh nhân: mã bệnh nhân đã có (`BN00001`). Bác sĩ / nhân viên / quản trị: mã nhân viên mới (`NV0128`).
- **200 (bệnh nhân):** `{ "patientId", "profileCode", "fullName", "phone", "role", "departmentId" }` · **200 (nhân viên):** `{ "profileCode", "role" }`
- **Lỗi:** `400` (`PROFILE_ROLE_MISMATCH` — mã bệnh nhân mà chọn vai trò bác sĩ, hoặc ngược lại), `404` (`PROFILE_NOT_FOUND`), `409` (`PROFILE_ALREADY_LINKED`)

### `POST /users` — Cấp tài khoản
- **Gửi:** `{ "username", "role", "profileCode", "fullName" (bắt buộc nếu không phải bệnh nhân), "phone"?, "departmentId"? }`
- **201:** `{ "id", "username", "fullName", "role", "isActive": true, "mustChangePassword": true, "profileCode", "temporaryPassword" }`
- **Lỗi:** `400` (`VALIDATION_ERROR` + `fieldErrors`, `PROFILE_ROLE_MISMATCH`), `404` (`PROFILE_NOT_FOUND`), `409` (`USERNAME_EXISTS` / `PROFILE_ALREADY_LINKED`)

### `PATCH /users/:id/status` — Khóa / mở khóa
- **Gửi:** `{ "isActive": false, "reason": "bắt buộc, ≤255 ký tự" }`. Khóa thì mọi phiên của tài khoản đó bị thu hồi ngay.
- **200:** `{ "id", "isActive" }`
- **Lỗi:** `400` (`VALIDATION_ERROR`, `CANNOT_LOCK_SELF`), `404` (`USER_NOT_FOUND`), `409` (`LAST_ADMIN`, `STATUS_UNCHANGED`)

### `POST /users/:id/reset-password` — Đặt lại mật khẩu
- **Gửi:** `{ "reason"? }` · **200:** `{ "message", "temporaryPassword" }`. Bật bắt đổi mật khẩu, thu hồi mọi phiên.

### `GET /audit-logs?userId=&page=1&limit=20` — Lịch sử quản trị
- **200:** `{ "items": [ { "id", "at", "action": "USER_CREATE | USER_LOCK | USER_UNLOCK | USER_RESET_PASSWORD", "actorUsername", "actorName", "targetUsername", "targetProfileCode", "reason" } ], "total" }`

---

## 3. Bệnh nhân & Phân công bác sĩ (`UI-08`)

### `GET /patients` — Tìm bệnh nhân
- **Dữ liệu gửi:** Query `?q=&doctorId=&page=1&limit=20`
- **Dữ liệu nhận (200):** `{ "items": [ { "id": "string", "code": "BN001", "fullName": "string", "phone": "string", "assignedDoctorId": "string | null" } ], "total": 0 }`
- **Lỗi có thể gặp:** `401` (`UNAUTHORIZED`), `403` (`FORBIDDEN`)

### `POST /patients` — Tạo hồ sơ bệnh nhân
- **Dữ liệu gửi:** `{ "fullName": "string", "dateOfBirth": "YYYY-MM-DD", "gender": "MALE | FEMALE | OTHER", "phone": "string", "address": "string" }`
- **Dữ liệu nhận (201):** `{ "id": "string", "code": "BN002", "fullName": "string" }`
- **Lỗi có thể gặp:** `400` (`VALIDATION_ERROR`), `403` (`FORBIDDEN`), `409` (`DUPLICATE_PATIENT`)

### `PUT /patients/:id` — Sửa hồ sơ bệnh nhân
- **Dữ liệu gửi:** `{ "fullName": "string", "phone": "string", "address": "string", "notes": "string" }`
- **Dữ liệu nhận (200):** `{ "id": "string", "fullName": "string", "updatedAt": "ISO_DATE" }`
- **Lỗi có thể gặp:** `400` (`VALIDATION_ERROR`), `403` (`FORBIDDEN`), `404` (`PATIENT_NOT_FOUND`)

### `PATCH /patients/:id/assign-doctor` — Phân công bác sĩ
- **Dữ liệu gửi:** `{ "doctorId": "string" }`
- **Dữ liệu nhận (200):** `{ "patientId": "string", "doctorId": "string", "assignedAt": "ISO_DATE" }`
- **Lỗi có thể gặp:** `403` (`FORBIDDEN`), `404` (`PATIENT_NOT_FOUND` / `DOCTOR_NOT_FOUND`)

---

## 4. Hồ sơ, Kế hoạch chăm sóc & Ghi nhận thực hiện (`UI-03`, `UI-04`, `UI-09`)

### `GET /patients/:id/record` — Xem hồ sơ (`UI-03`)
- **Dữ liệu gửi:** Path param `id`
- **Dữ liệu nhận (200):** `{ "patientId": "string", "diagnosis": "string", "allergies": ["string"], "summary": "string" }`
- **Lỗi có thể gặp:** `401` (`UNAUTHORIZED`), `403` (`FORBIDDEN` — ví dụ bệnh nhân A xem hồ sơ bệnh nhân B), `404` (`NOT_FOUND`)

### `GET /patients/:id/care-plan` — Xem kế hoạch chăm sóc (`UI-04`)
- **Dữ liệu gửi:** Path param `id`
- **Dữ liệu nhận (200):** `{ "planId": "string", "patientId": "string", "status": "DRAFT | ACTIVE | COMPLETED", "items": [ { "id": "string", "title": "string", "schedule": "string", "completed": false } ] }`
- **Lỗi có thể gặp:** `401` (`UNAUTHORIZED`), `403` (`FORBIDDEN`), `404` (`PLAN_NOT_FOUND`)

### `POST /patients/:id/care-plan/publish` — Ban hành kế hoạch (`UI-08`)
- **Dữ liệu gửi:** `{ "planId": "string", "effectiveDate": "YYYY-MM-DD" }`
- **Dữ liệu nhận (200):** `{ "planId": "string", "status": "ACTIVE", "publishedAt": "ISO_DATE" }`
- **Lỗi có thể gặp:** `400` (`EMPTY_PLAN` / `INVALID_STATE`), `403` (`FORBIDDEN`), `404` (`PLAN_NOT_FOUND`)

### `POST /care-plan-items/:itemId/executions` — Ghi nhận thực hiện (`UI-04`)
- **Dữ liệu gửi:** `{ "executedAt": "ISO_DATE", "status": "DONE | SKIPPED | PARTIAL", "note": "string" }`
- - **Dữ liệu nhận (201):** `{ "executionId": "string", "itemId": "string", "status": "DONE" }`
- **Lỗi có thể gặp:** `400` (`INVALID_STATUS`), `403` (`FORBIDDEN`), `404` (`ITEM_NOT_FOUND`)

---

## 5. Lịch tái khám & Đổi lịch (`UI-05`, `UI-10`)

Giờ gửi lên là giờ Việt Nam (`date` = `YYYY-MM-DD`, `startTime`/`endTime` = `HH:mm`); giờ trả về là ISO UTC (`startAt`), frontend tự đổi sang Asia/Ho_Chi_Minh.
Trạng thái lịch: `CONFIRMED` (Đã xác nhận), `COMPLETED` (Hoàn tất), `NO_SHOW` (Không đến), `CANCELLED` (Đã hủy), `REPLACED` (Đã thay thế).

**Lịch hẹn** (dùng chung): `{ "id", "patientId", "patientCode", "patientName", "slotId", "doctorId", "doctorName", "departmentName", "startAt", "endAt", "location", "status", "statusReason", "preparationNote", "statusChangedAt", "statusChangedByName", "previousAppointmentId", "replacedById" }`

**Đề nghị đổi lịch:** `{ "id", "status": "PENDING|APPROVED|REJECTED", "reason", "decisionReason", "createdAt", "decidedAt", "decidedByName", "newAppointmentId", "patientId", "patientCode", "patientName", "current": { "appointmentId", "startAt", "endAt", "location", "doctorName" }, "desired": { "slotId", "startAt", "endAt", "location", "doctorName", "available" } }`

### Nhân viên y tế (UI-10) — chỉ thấy bệnh nhân cùng khoa; bác sĩ được xem khung / lịch của mình
- `GET /slots?doctorId=&date=&available=true` → `[ { "id", "doctorId", "doctorName", "startAt", "endAt", "location", "isOpen", "taken" } ]`
- `POST /slots` `{ "doctorId", "date", "startTime", "endTime", "location" }` → `201` khung. Lỗi: `400` (thiếu trường, ngày đã qua, giờ sai dạng, giờ kết thúc ≤ giờ bắt đầu), `409` `SLOT_OVERLAP` (trùng khung của bác sĩ) / `ROOM_BUSY` (phòng đã có khung trùng giờ)
- `GET /appointments?date=&doctorId=&status=&patientId=&page=1&limit=20` → `{ "items": [lịch hẹn], "total" }`
- `POST /appointments` → `201` lịch hẹn. Gửi `{ "patientId", "slotId", "preparationNote" }` để dùng khung có sẵn, **hoặc** `{ "patientId", "doctorId", "date", "startTime", "endTime", "location", "preparationNote" }` để tạo khung + lịch cùng lúc. Lỗi: `400`, `409` `SLOT_TAKEN` / `PATIENT_CONFLICT` / `SLOT_OVERLAP` / `ROOM_BUSY`
- `PATCH /appointments/:id/status` `{ "status": "COMPLETED|NO_SHOW|CANCELLED", "reason" }` (hủy bắt buộc lý do) → lịch hẹn. Lỗi: `409` `INVALID_STATE` (chỉ đổi được lịch `CONFIRMED`)
- `GET /appointments/activity?limit=50` → `[ { "id", "at", "action", "reason", "actorName", "entityType", "entityId", "patientName", "patientCode", "startAt" } ]` (khối "Kết quả và lịch sử")
- `GET /reschedule-requests?status=PENDING` → `[đề nghị]` (mặc định chỉ đề nghị chờ duyệt)
- `POST /reschedule-requests/:id/approve` → đề nghị. Một giao dịch: lịch cũ `REPLACED`, tạo lịch mới `CONFIRMED`, báo cho bệnh nhân. Lỗi: `409` `REQUEST_ALREADY_DECIDED` (người khác vừa xử lý) / `SLOT_TAKEN` / `PATIENT_CONFLICT`; khi lỗi thì không có gì thay đổi
- `POST /reschedule-requests/:id/reject` `{ "reason" }` (bắt buộc, ≤500) → đề nghị

### Bệnh nhân (UI-05, UI-02)
- `GET /me/appointments` → `[ lịch hẹn + "latestRequest": đề nghị | null ]`, mới nhất trước
- `GET /me/appointments/:id/available-slots` → khung trống trong tương lai của bác sĩ đang phụ trách
- `POST /me/appointments/:id/reschedule-requests` `{ "desiredSlotId", "reason" }` (lý do 1–500 ký tự sau khi bỏ khoảng trắng) → `201` đề nghị. Lỗi: `400`, `409` `PENDING_REQUEST_EXISTS` / `INVALID_STATE`
- `POST /me/reminders/sync` → `{ "created": 0 }`. Gọi khi mở Tổng quan / Thông báo để có ngay lời nhắc lịch trong 24 giờ (máy chủ cũng tự chạy 5 phút một lần)

### Thông báo do module lịch tạo (Thư hiển thị ở UI-07)
| `type` | `source_type` / `source_id` | Khi nào |
|---|---|---|
| `APPOINTMENT_CREATED` | `APPOINTMENT` / id lịch | Nhân viên lập lịch |
| `APPOINTMENT_REMINDER` (`milestone` = `T-24H`) | `APPOINTMENT` / id lịch | Lịch còn dưới 24 giờ |
| `APPOINTMENT_CHANGED` | `APPOINTMENT` / id lịch | Lịch bị hủy |
| `RESCHEDULE_RESULT` | `RESCHEDULE_REQUEST` / id đề nghị | Chấp thuận / từ chối |

Lịch bị thay thế hoặc hủy thì mọi thông báo của lịch đó có `is_expired = true`, hiện nhãn "Hết hiệu lực". Liên kết "Xem lịch hiện hành": dùng `currentAppointmentId` trong API thông báo bên dưới.

### Thông báo (UI-07, mọi vai trò)
Chỉ thấy và đánh dấu thông báo gửi cho chính mình. Mỗi thông báo:
```json
{ "id": "32", "type": "APPOINTMENT_REMINDER", "title": "Nhắc lịch tái khám lúc 08:00 04/12/2026 tại Phòng khám 101",
  "sourceType": "APPOINTMENT", "sourceId": "1", "appointmentId": "1",
  "expired": true, "currentAppointmentId": "8",
  "read": false, "readAt": null, "createdAt": "2026-12-03T01:00:25Z" }
```
- `appointmentId`: lịch mà "Xem chi tiết" mở ở UI-05 (đề nghị đổi lịch đã chấp thuận thì là lịch mới). `null` nếu thông báo không gắn lịch; khi đó `sourceType` `SUPPORT_REQUEST` mở yêu cầu `sourceId`, `CARE_PLAN` mở UI-04.
- `expired: true` → nhãn "Hết hiệu lực". `currentAppointmentId` là lịch đang có hiệu lực thay cho lịch cũ (đi hết chuỗi đổi lịch), `null` nếu lịch bị hủy chứ không đổi.
- `GET /me/notifications?status=ALL|UNREAD&page=1&limit=20` → `{ "items": [...], "total", "unreadCount" }`, mới nhất trước. `status` khác hai giá trị trên → `400 VALIDATION_ERROR`
- `GET /me/notifications/unread-count` → `{ "unreadCount": 2 }` (số trên chuông)
- `POST /me/notifications/:id/read` → thông báo sau khi cập nhật. Đã đọc rồi thì giữ nguyên `readAt` lần đầu. Không phải của mình hoặc không tồn tại → `404 NOTIFICATION_NOT_FOUND`
- Nút "Làm mới" của bệnh nhân: gọi `POST /me/reminders/sync` rồi tải lại danh sách; gọi nhiều lần không sinh thông báo trùng. Frontend: `notificationApi.refreshNotifications({ isPatient })`.

---

## 6. Dùng chung cho mọi module (backend)
- `AccessGuard`: `requireRole(...)`, `checkPatient(patientId)` (403 nếu không được xem), `currentPatientId()` (bệnh nhân đang đăng nhập), `departmentOf(userId)`.
- `NotificationService.send(userId, type, title, sourceType, sourceId)`: gửi trùng tự bỏ qua; tiêu đề không ghi nội dung khám. `expireBySource(sourceType, sourceId)`.
- `AuditService.record(actorId, action, entityType, entityId, reason)`: không ghi mật khẩu, token, nội dung khám.
- Flyway đã dùng tới `V4`; người sau đặt `V5__...`, `V6__...` và báo nhóm trước khi đẩy để không trùng số.

## 7. Đề xuất khác
- `GET /patients/:id/executions` — Lịch sử tuân thủ / thực hiện kế hoạch theo thời gian.
- `GET /reports/adherence` — Thống kê tỷ lệ tái khám và tuân thủ chăm sóc cho quản lý/bác sĩ.
# API Specification — Yêu cầu hỗ trợ & Thông báo (Thư)

Quy ước chung:
- Base URL: `/api` (hoặc theo cấu hình backend của nhóm)
- Header xác thực: `Authorization: Bearer <token>`
- Vai trò người dùng: `PATIENT` (Bệnh nhân), `STAFF` (Nhân viên), `DOCTOR` (Bác sĩ), `ADMIN`

---

## A. Yêu cầu hỗ trợ (Support Requests)

### 1. Trạng thái yêu cầu hỗ trợ
- `OPEN` / `PENDING`: Mới gửi, chờ tiếp nhận
- `IN_PROGRESS`: Nhân viên/bác sĩ đang xử lý
- `WAITING_SUPPLEMENT`: Đang chờ bệnh nhân gửi bổ sung
- `RESOLVED` / `COMPLETED`: Đã xử lý / hoàn tất

**Quy tắc khóa thao tác bắt buộc:**
- Khi yêu cầu đã ở trạng thái `RESOLVED` / `COMPLETED` (hoặc đã xử lý xong):
  - **Không cho phép** phản hồi thêm (`reply`).
  - **Không cho phép** chuyển người phụ trách (`transfer`).
  - **Không cho phép** chuyển trả yêu cầu hành chính (`return-admin`).
  - Trả về HTTP `400` hoặc `409` với thông báo lỗi rõ ràng (ví dụ: `"Yêu cầu đã xử lý, không thể phản hồi hoặc chuyển tiếp"`).

---

### 2. Bệnh nhân gửi yêu cầu hỗ trợ (có gắn lịch liên quan)
- `POST /api/support-requests`
- **Role:** `PATIENT`
- **Body:**
```json
{
  "appointmentId": 102,
  "category": "MEDICAL | ADMINISTRATIVE | OTHER",
  "subject": "Thắc mắc kết quả tái khám",
  "content": "Em muốn hỏi thêm về liều thuốc sau tái khám ngày 10/12.",
  "attachments": []
}
{
  "content": "Em gửi bổ sung ảnh chụp đơn thuốc hiện tại.",
  "attachments": ["https://.../prescription.jpg"]
}
{
  "toUserId": 25,
  "reason": "Chuyển cho đồng nghiệp ca chiều xử lý tiếp"
}
{
  "content": "Bác sĩ đã xem xét, bạn duy trì liều hiện tại và theo dõi thêm 3 ngày.",
  "replyType": "GENERAL | CLINICAL"
}
{
  "note": "Vui lòng gửi thêm kết quả xét nghiệm máu gần nhất."
}
{
  "resolutionNote": "Đã tư vấn và giải đáp đầy đủ cho bệnh nhân."
}
{
  "reason": "Nội dung liên quan đến thủ tục hành chính / đổi lịch, chuyển lại bộ phận hỗ trợ."
}
{
  "items": [
    {
      "id": 501,
      "title": "Phản hồi mới từ bác sĩ",
      "message": "Yêu cầu #12 đã có phản hồi chuyên môn mới.",
      "targetType": "SUPPORT_REQUEST",
      "targetId": 12,
      "isRead": false,
      "createdAt": "2026-12-03T10:15:00Z"
    }
  ],
  "unreadCount": 3
}
{
  "unreadCount": 3
}
