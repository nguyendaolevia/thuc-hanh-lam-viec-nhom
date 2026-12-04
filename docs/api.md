# Tài liệu API — Tâm An Care

Quy ước chung:
- Base URL: `/api/v1`
- Header xác thực (trừ login và health): `Authorization: Bearer <token>` — token là mã phiên lưu ở máy chủ (PostgreSQL `SPRING_SESSION`), hết hạn sau 30 phút không dùng
- Định dạng phản hồi lỗi chuẩn: `{ "code": "ERROR_CODE", "message": "Mô tả lỗi", "fieldErrors": { "tenTruong": "lỗi" } }`
- Lỗi xung đột ràng buộc dữ liệu ở máy chủ trả `409` (`DATA_CONFLICT`); lỗi kiểm tra đầu vào trả `400` (`VALIDATION_ERROR`)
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
- **Dữ liệu gửi:** `{}`
- **Dữ liệu nhận (200):** `{ "message": "Logged out" }`
- **Lỗi có thể gặp:** `401` (`UNAUTHORIZED`)

### `GET /auth/me` — Xem tài khoản đang đăng nhập
- **Dữ liệu gửi:** Không có body (cần Bearer token)
- **Dữ liệu nhận (200):** `{ "id": "string", "username": "string", "fullName": "string", "role": "string", "mustChangePassword": false, "patientCode": "string | null", "departmentName": "string | null" }`
- **Lỗi có thể gặp:** `401` (`UNAUTHORIZED`)

### `POST /auth/change-password` — Đổi mật khẩu
- **Dữ liệu gửi:** `{ "currentPassword": "string", "newPassword": "string" }`
- **Dữ liệu nhận (200):** `{ "message": "Password updated" }`
- **Quy tắc mật khẩu:** tối thiểu 10 ký tự, có cả chữ và số (tối đa 72 byte). Đổi xong thì **toàn bộ phiên** (kể cả phiên hiện tại) bị thu hồi ngay trên máy chủ, yêu cầu đăng nhập lại bằng mật khẩu mới.
- **Lỗi có thể gặp:** `400` (`WEAK_PASSWORD` / `SAME_PASSWORD`), `401` (`WRONG_PASSWORD`)

---

## 2. Quản lý tài khoản & Phân quyền (`UI-12`)

Chỉ quản trị viên (`ADMIN`), trừ `GET /users?role=DOCTOR` (nhân viên / bác sĩ dùng khi cần danh sách bác sĩ đang hoạt động cùng khoa, không có `profileCode`, `phone`).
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
- **Gửi:** `{ "username", "role", "profileCode", "fullName" (bắt buộc nếu không phải PATIENT), "phone"?, "departmentId" (bắt buộc với STAFF và DOCTOR) }`
- **201:** `{ "id", "username", "fullName", "role", "isActive": true, "mustChangePassword": true, "profileCode", "temporaryPassword" }`
- **Lỗi:** `400` (`VALIDATION_ERROR` + `fieldErrors`, `PROFILE_ROLE_MISMATCH`), `404` (`PROFILE_NOT_FOUND`), `409` (`USERNAME_EXISTS` / `PROFILE_ALREADY_LINKED`)

### `PATCH /users/:id/status` — Khóa / mở khóa
- **Gửi:** `{ "isActive": false, "reason": "bắt buộc, ≤255 ký tự" }`. Khóa thì mọi phiên của tài khoản đó bị thu hồi ngay.
- **200:** `{ "id", "isActive" }`
- **Lỗi:** `400` (`VALIDATION_ERROR`, `CANNOT_LOCK_SELF`), `404` (`USER_NOT_FOUND`), `409` (`LAST_ADMIN`, `STATUS_UNCHANGED`)

### `POST /users/:id/reset-password` — Đặt lại mật khẩu
- **Gửi:** `{ "reason"? }` (không bắt buộc, ≤255 ký tự) · **200:** `{ "message", "temporaryPassword" }`. Bật bắt đổi mật khẩu, thu hồi mọi phiên.

### `GET /audit-logs?userId=&page=1&limit=20` — Lịch sử quản trị
- **200:** `{ "items": [ { "id", "at", "action": "USER_CREATE | USER_LOCK | USER_UNLOCK | USER_RESET_PASSWORD", "actorUsername", "actorName", "targetUsername", "targetProfileCode", "reason" } ], "total" }`

---

## 3. Danh mục, Hồ sơ bệnh nhân & Phân công bác sĩ (`UI-09`, `UI-03`)

### Danh mục dùng chung
- `GET /departments` — `ADMIN`, `STAFF`, `DOCTOR`: danh mục khoa `[ { "id", "code", "name" } ]`.
- `GET /doctors?departmentId=` — `ADMIN`, `STAFF`, `DOCTOR`: danh sách bác sĩ đang hoạt động `[ { "id", "fullName", "departmentId", "departmentName" } ]`. Với `STAFF` có khoa, máy chủ luôn khóa cứng theo khoa của nhân viên (không thể vượt khoa qua tham số).

### Quản lý hồ sơ bệnh nhân (`UI-09`)
- `GET /patients?keyword=&doctorId=&departmentId=&page=1&limit=20` — `STAFF` (chỉ bệnh nhân trong khoa mình), `DOCTOR` (chỉ bệnh nhân đang được phân công). `keyword` tìm theo họ tên, SĐT và mã bệnh nhân không phân biệt dấu `-` (`BN-00001` hay `BN00001`).
  - **200:** `{ "items": [ { "patientId", "patientCode", "fullName", "dateOfBirth", "gender", "phone", "email", "address", "departmentId", "departmentName", "adminNotes", "doctorId", "doctorName", "assignedAt", "assignedByName" } ], "total", "page", "limit" }`
- `GET /patients/:id` — `STAFF` (cùng khoa), `DOCTOR` (được phân công), `PATIENT` (chỉ hồ sơ của chính mình; không trả `adminNotes`).
- `POST /patients` — `STAFF`: tạo hồ sơ bệnh nhân mới.
  - **Gửi:** `{ "patientCode"? (tùy chọn, mẫu `[A-Z0-9\-]{3,20}`, để trống hệ thống tự sinh), "fullName", "dateOfBirth": "YYYY-MM-DD", "gender": "MALE | FEMALE | OTHER", "phone"?, "email"?, "address"?, "departmentId"?, "adminNotes"?, "doctorId"? (tùy chọn, phân công bác sĩ cùng khoa ngay trong cùng giao dịch) }`
  - **201:** chi tiết hồ sơ bệnh nhân vừa tạo.
  - **Lỗi:** `400` (`VALIDATION_ERROR` — sai định dạng SĐT, năm sinh, bác sĩ khác khoa), `409` (`DUPLICATE_PATIENT` — trùng `patientCode`), `403` (`FORBIDDEN` — gửi khoa khác với khoa của nhân viên).
- `PATCH /patients/:id` — `STAFF` (cùng khoa): cập nhật thông tin hành chính (đồng bộ SĐT sang `app_user.phone` nếu đã liên kết tài khoản).
  - **Gửi:** `{ "fullName"?, "dateOfBirth"?, "gender"?, "phone"?, "email"?, "address"?, "departmentId"?, "adminNotes"? }`
- `POST /patients/:id/assign-doctor` — `STAFF` (cùng khoa): phân công bác sĩ phụ trách trong cùng khoa.
  - **Gửi:** `{ "doctorId": number, "reason"? }` → **200:** chi tiết hồ sơ bệnh nhân sau phân công.

### Bệnh nhân tự xem / sửa liên hệ (`UI-03`)
- `GET /me/patient` — `PATIENT`: hồ sơ của bệnh nhân đang đăng nhập (`patientCode`, `fullName`, `dateOfBirth`, `departmentName`, `currentDoctor`, `phone`, `address`...).
- `PATCH /me/patient/contact` — `PATIENT`: `{ "phone", "address" }` (cả hai bắt buộc; SĐT 10 chữ số bắt đầu bằng `0`, tự chuẩn hóa và đồng bộ `app_user.phone`).

---

## 4. Tổng quan bệnh nhân, Lần khám & Kế hoạch chăm sóc (`UI-02`, `UI-03`, `UI-04`, `UI-08`)

> **Phân quyền lâm sàng:** Mọi API `/visits/**` và `/care-plans/**` chỉ dành cho `DOCTOR` (chỉ bệnh nhân đang được phân công) và `PATIENT` (chỉ dữ liệu đã công bố / ban hành của chính mình). `STAFF` và `ADMIN` bị chặn với `403 FORBIDDEN`.

### Tổng quan bệnh nhân (`UI-02`)
- `GET /dashboard/patient` — `PATIENT`: trả `{ "upcomingAppointments", "todayProgress", "pendingSupportRequests", "recentNotifications", "unreadNotifications" }`. (Các API thống kê / dashboard cũ không dùng như `/dashboard/staff`, `/stats/overview`, ... đã được gỡ bỏ.)

### Lần khám & Tóm tắt sau khám (`UI-03`, `UI-08`)
- `GET /visits?patientId=&status=&page=1&limit=20` — `DOCTOR` (lọc theo `doctor_patient`), `PATIENT` (chỉ lần khám `PUBLISHED` của mình).
- `POST /visits` — `DOCTOR`: tạo lần khám mới (bác sĩ luôn là người đang đăng nhập).
  - **Gửi:** `{ "patientId": number, "visitDate": "YYYY-MM-DD", "appointmentId"? }` → **201:** chi tiết lần khám kèm phiên bản nháp `versionNo = 1`.
- `GET /visits/:id` — `DOCTOR`, `PATIENT`: chi tiết lần khám kèm `departmentName` (theo khoa bác sĩ khám) và danh sách `versions` (bệnh nhân chỉ thấy phiên bản đang công bố).
- `PATCH /visits/:id/versions` — `DOCTOR`: cập nhật bản nháp `{ "versionNo", "diagnosis"?, "allergies"?, "summary"?, "instructions"? }`.
- `PATCH /visits/:id/versions/approve` — `DOCTOR`: duyệt phiên bản `{ "versionNo" }` (bắt buộc `summary` không trống, trả `400` `fieldErrors.summary` nếu trống).
- `PATCH /visits/:id/publish` — `DOCTOR`: công bố phiên bản đã duyệt `{ "versionNo" }` cho bệnh nhân xem ở UI-03.
- `POST /visits/:id/new-version` — `DOCTOR`: tạo phiên bản nháp mới `{ "changeReason"? }` (nếu đã có bản nháp chưa duyệt thì trả lại chính bản nháp đó, không sinh lỗi trùng).

### Kế hoạch chăm sóc & Ghi nhận thực hiện (`UI-04`, `UI-08`)
- `GET /care-plans?patientId=&status=&page=1&limit=20` — `DOCTOR` (bệnh nhân được phân công), `PATIENT` (chỉ bản khác `DRAFT` của chính mình).
- `GET /care-plans/:id` — `DOCTOR`, `PATIENT`: chi tiết kế hoạch kèm `rootPlanId`, `visitDate`, và danh sách `items`.
- `POST /care-plans` — `DOCTOR`: tạo kế hoạch bản nháp `{ "patientId", "visitId", "title"? (bản nháp cho phép trống), "startDate", "endDate"?, "items"? }`.
- `PATCH /care-plans/:id` — `DOCTOR`: cập nhật bản nháp `{ "title"?, "startDate"?, "endDate"?, "items"? }` (kiểm tra `endDate >= startDate`, `title <= 200`).
- `POST /care-plans/:id/publish` — `DOCTOR`: ban hành kế hoạch (`ACTIVE`, chuyển bản cũ cùng chuỗi sang `SUPERSEDED`, gửi thông báo `CARE_PLAN` cho bệnh nhân). Bắt buộc `title` không trống và có ít nhất 1 hạng mục chăm sóc (`400` kèm `fieldErrors.title` / `fieldErrors.items`).
- `POST /care-plans/:id/new-version` — `DOCTOR`: tạo phiên bản nháp mới `{ "changeReason"? }` từ kế hoạch đang hiệu lực (trả lại bản nháp đang có nếu bấm lại).
- `GET /care-plans/:id/progress?fromDate=&toDate=` — `DOCTOR`, `PATIENT`: lịch sử ghi nhận thực hiện theo ngày.
- `PUT /care-plans/:id/days/:date` — `PATIENT`: ghi nhận toàn bộ trạng thái trong 1 ngày `{ "completedItemIds": [number], "note"? (≤1000 ký tự) }`. Chặn ngày tương lai, ngày ngoài hiệu lực hoặc kế hoạch không còn `ACTIVE` (`409 PLAN_NOT_ACTIVE`).
- `POST /care-plans/items/:itemId/executions` — `PATIENT`: ghi nhận từng hạng mục `{ "execDate": "YYYY-MM-DD", "status": "DONE | SKIPPED | PARTIAL", "note"? }`.

---

## 5. Lịch tái khám & Đổi lịch (`UI-05`, `UI-10`)

Giờ gửi lên là giờ Việt Nam (`date` = `YYYY-MM-DD`, `startTime`/`endTime` = `HH:mm`); giờ trả về là ISO UTC (`startAt`), frontend tự đổi sang `Asia/Ho_Chi_Minh`.
Trạng thái lịch: `CONFIRMED` (Đã xác nhận), `COMPLETED` (Hoàn tất), `NO_SHOW` (Không đến), `CANCELLED` (Đã hủy), `REPLACED` (Đã thay thế).

**Lịch hẹn:** `{ "id", "patientId", "patientCode", "patientName", "slotId", "doctorId", "doctorName", "departmentName", "startAt", "endAt", "location", "status", "statusReason", "preparationNote", "statusChangedAt", "statusChangedByName", "previousAppointmentId", "replacedById" }`

**Đề nghị đổi lịch:** `{ "id", "status": "PENDING|APPROVED|REJECTED", "reason", "decisionReason", "createdAt", "decidedAt", "decidedByName", "newAppointmentId", "patientId", "patientCode", "patientName", "current": { "appointmentId", "startAt", "endAt", "location", "doctorName" }, "desired": { "slotId", "startAt", "endAt", "location", "doctorName", "available" } }`

### Nhân viên y tế (`UI-10`) — chỉ thao tác trên bệnh nhân và bác sĩ cùng khoa; bác sĩ được xem khung / lịch của mình
- `GET /slots?doctorId=&date=&available=true` → `[ { "id", "doctorId", "doctorName", "startAt", "endAt", "location", "isOpen", "taken" } ]`
- `POST /slots` `{ "doctorId", "date", "startTime", "endTime", "location" }` → `201` khung. Lỗi: `400` (thiếu trường, ngày đã qua, giờ sai dạng, giờ kết thúc ≤ giờ bắt đầu, bác sĩ ngoài khoa), `409` `SLOT_OVERLAP` / `ROOM_BUSY`
- `GET /appointments?date=&doctorId=&status=&patientId=&page=1&limit=20` → `{ "items": [lịch hẹn], "total" }`
- `POST /appointments` → `201` lịch hẹn. Gửi `{ "patientId", "slotId", "preparationNote" }` để dùng khung có sẵn (kiểm tra bác sĩ của khung thuộc cùng khoa), **hoặc** `{ "patientId", "doctorId", "date", "startTime", "endTime", "location", "preparationNote" }` để tạo khung + lịch cùng lúc. Lỗi: `400`, `409` `SLOT_TAKEN` / `PATIENT_CONFLICT` / `SLOT_OVERLAP` / `ROOM_BUSY`
- `PATCH /appointments/:id/status` `{ "status": "COMPLETED|NO_SHOW|CANCELLED", "reason" }` (hủy bắt buộc lý do) → lịch hẹn. Lỗi: `409` `INVALID_STATE` (chỉ đổi được lịch `CONFIRMED`)
- `GET /appointments/activity?limit=50` → `[ { "id", "at", "action", "reason", "actorName", "entityType", "entityId", "patientName", "patientCode", "startAt" } ]` (lọc theo khoa của nhân viên, kể cả `SLOT_CREATE`)
- `GET /reschedule-requests?status=PENDING` → `[đề nghị]` (mặc định chỉ đề nghị chờ duyệt trong khoa)
- `POST /reschedule-requests/:id/approve` → đề nghị. Một giao dịch: lịch cũ `REPLACED`, tạo lịch mới `CONFIRMED`, đánh dấu hết hiệu lực thông báo cũ và báo cho bệnh nhân. Lỗi: `409` `REQUEST_ALREADY_DECIDED` / `SLOT_TAKEN` / `PATIENT_CONFLICT`
- `POST /reschedule-requests/:id/reject` `{ "reason" }` (bắt buộc, ≤500) → đề nghị

### Bệnh nhân (`UI-05`, `UI-02`)
- `GET /me/appointments` → `[ lịch hẹn + "latestRequest": đề nghị | null + "rescheduleRequests": [đề nghị] ]`, mới nhất trước
- `GET /me/appointments/:id/available-slots` → khung trống trong tương lai của bác sĩ đang phụ trách
- `POST /me/appointments/:id/reschedule-requests` `{ "desiredSlotId", "reason" }` (lý do 1–500 ký tự) → `201` đề nghị. Lỗi: `400`, `409` `PENDING_REQUEST_EXISTS` / `INVALID_STATE`
- `POST /me/reminders/sync` → `{ "created": 0 }`. Gọi khi bệnh nhân mở Tổng quan / Thông báo để tạo ngay lời nhắc lịch trong 24 giờ (máy chủ cũng tự chạy định kỳ 5 phút một lần)

---

## 6. Thông báo (`UI-07`, mọi vai trò)

Chỉ thấy và đánh dấu thông báo gửi cho chính mình. Tiêu đề không chứa nội dung lâm sàng và tự động cắt gọn tối đa 200 ký tự.

| `type` | `sourceType` / `sourceId` | Khi nào |
|---|---|---|
| `APPOINTMENT_CREATED` | `APPOINTMENT` / id lịch | Nhân viên lập lịch |
| `APPOINTMENT_REMINDER` (`milestone` = `T-24H`) | `APPOINTMENT` / id lịch | Lịch còn dưới 24 giờ |
| `APPOINTMENT_CHANGED` | `APPOINTMENT` / id lịch | Lịch bị hủy |
| `RESCHEDULE_RESULT` | `RESCHEDULE_REQUEST` / id đề nghị | Chấp thuận / từ chối |
| `SUPPORT_REPLY` / `SUPPORT_INFO_REQUEST` / `SUPPORT_ASSIGNED` | `SUPPORT_REQUEST` / id yêu cầu | Phản hồi / yêu cầu bổ sung / chuyển xử lý |
| `CARE_PLAN` | `CARE_PLAN` / id kế hoạch | Bác sĩ ban hành kế hoạch chăm sóc |

Mỗi thông báo:
```json
{
  "id": "32",
  "type": "APPOINTMENT_REMINDER",
  "title": "Nhắc lịch tái khám lúc 08:00 04/12/2026 tại Phòng khám 101",
  "sourceType": "APPOINTMENT",
  "sourceId": "1",
  "appointmentId": "1",
  "expired": true,
  "currentAppointmentId": "8",
  "read": false,
  "readAt": null,
  "createdAt": "2026-12-03T01:00:25Z"
}
```
- `appointmentId`: lịch để mở ở `UI-05?appointmentId=...` (đề nghị đổi lịch đã chấp thuận thì là lịch mới).
- `expired: true` → nhãn "Hết hiệu lực". `currentAppointmentId` là lịch cuối cùng đang hiệu lực (`CONFIRMED`/`COMPLETED`) trong chuỗi thay thế, `null` nếu lịch bị hủy.
- `GET /me/notifications?status=ALL|UNREAD&page=1&limit=20` → `{ "items": [...], "total", "unreadCount" }`, mới nhất trước.
- `GET /me/notifications/unread-count` → `{ "unreadCount": 2 }`.
- `POST /me/notifications/:id/read` → thông báo sau khi cập nhật (giữ nguyên `readAt` lần đọc đầu).

---

## 7. Yêu cầu hỗ trợ (`UI-06`, `UI-11`)

- Loại `type`: `ADMIN` (Hành chính), `CARE` (Chăm sóc), `REMOTE` (Hỗ trợ ở xa).
- Trạng thái `status`: `PENDING` (Chờ tiếp nhận) → `IN_PROGRESS` (Đang xử lý) → `RESOLVED` (Đã xử lý).
- Yêu cầu `RESOLVED` bị khóa: bổ sung, nhận, chuyển, phản hồi, hoàn tất đều trả `409 INVALID_STATE`.

Mỗi yêu cầu: `{ id, code: "HT000001", patientId, patientCode, patientName, type, content, status, appointmentId, appointment: { startAt, location, doctorName } | null, assigneeId, assigneeName, assigneeRole, hasReply, createdAt, resolvedAt }`.

| Phương thức | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| GET | `/support-requests?type=&status=&assigneeId=&page=1&limit=10` | PATIENT, STAFF, DOCTOR | Bệnh nhân: của mình, kèm `messages`. Nhân viên: bệnh nhân cùng khoa. Bác sĩ: yêu cầu đang chuyển cho mình. `status=OPEN` = chưa hoàn tất. Trả `{ items, total, page, limit, counts: { pending, inProgress } }` |
| GET | `/support-requests/:id` | như trên | Thêm `messages[{ id, kind, body, authorId, authorName, authorRole, createdAt }]` và `assignments[{ id, action, fromName, toName, toRole, reason, actedByName, actedAt }]` |
| GET | `/support-requests/assignees` | STAFF, DOCTOR | Người chọn được ở "Chuyển cho" / bộ lọc "Người nhận" trong cùng khoa: `[{ id, fullName, role, departmentName }]` |
| POST | `/support-requests` | PATIENT | `{ type, content, appointmentId? }` → `201`, `PENDING`. Thiếu loại/nội dung → `400` kèm `fieldErrors` |
| POST | `/support-requests/:id/supplements` | PATIENT | `{ content }` — `kind = PATIENT_ADDITION` |
| POST | `/support-requests/:id/claim` | STAFF | Nhận xử lý → `IN_PROGRESS` |
| POST | `/support-requests/:id/transfer` | STAFF, DOCTOR | `{ toUserId, reason }` (lý do bắt buộc, ≤255 ký tự; người nhận cùng khoa); ghi lịch sử `TRANSFER` |
| POST | `/support-requests/:id/replies` | STAFF, DOCTOR | `{ content }` — tự nhận nếu chưa ai nhận; nhân viên trả lời khi bác sĩ đang giữ → `409 ASSIGNED_TO_DOCTOR`; gửi thông báo `SUPPORT_REPLY` |
| POST | `/support-requests/:id/info-requests` | STAFF, DOCTOR | `{ content }` — `kind = INFO_REQUEST`, bệnh nhân nhận thông báo cần bổ sung |
| POST | `/support-requests/:id/complete` | STAFF, DOCTOR | Cần có người phụ trách (`409 NO_ASSIGNEE`) và ít nhất một phản hồi (`409 NO_REPLY`); nhân viên hoàn tất khi bác sĩ đang giữ → `409 ASSIGNED_TO_DOCTOR` |

---

## 8. Thống kê vận hành (`UI-13`)

- `GET /stats/operations?fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD&status=` — `ADMIN` (toàn hệ thống), `STAFF` (khoa của mình). `status` là trạng thái lịch (`CONFIRMED, COMPLETED, NO_SHOW, CANCELLED, REPLACED`), bỏ trống = tất cả.
- Lịch đếm theo **ngày hẹn**; yêu cầu hỗ trợ đếm riêng theo **ngày tạo** và **ngày hoàn tất**. Chỉ số đếm, không có dữ liệu bệnh nhân hay nội dung lâm sàng.
- Trả `{ fromDate, toDate, status, scope: { type, name }, appointments: { total, completed, confirmed, noShow, cancelled, replaced }, support: { created, resolved }, rows: [{ date, appointments, completed, confirmed, noShow, cancelled, replaced, supportCreated, supportResolved }], totals }`.
- Thiếu ngày → `400 VALIDATION_ERROR` (`fieldErrors.fromDate` / `toDate`); Đến ngày trước Từ ngày → `400 INVALID_RANGE`; kỳ tối đa 366 ngày.

---

## 9. Dùng chung cho mọi module (backend)
- `AccessGuard`: `requireRole(...)`, `checkPatient(patientId)` (`403` nếu không được xem), `canAccessPatient(patientId)`, `currentPatientId()` (bệnh nhân đang đăng nhập), `departmentOf(userId)`.
- `NotificationService`: `send(...)` (chống trùng, tự cắt tiêu đề ≤200 ký tự, không ghi nội dung lâm sàng), `expireBySource(...)`, `expireRescheduleForAppointment(...)`.
- `AuditService.record(actorId, action, entityType, entityId, reason)`: không ghi mật khẩu, token hay nội dung lâm sàng.
- Flyway migrations hiện tại: `V1` → `V6`.
