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

### `GET /users` — Danh sách tài khoản
- **Dữ liệu gửi:** Query `?role=&keyword=&page=1&limit=20`
- **Dữ liệu nhận (200):** `{ "items": [ { "id": "string", "username": "string", "fullName": "string", "role": "string", "isActive": true } ], "total": 0 }`
- **Lỗi có thể gặp:** `401` (`UNAUTHORIZED`), `403` (`FORBIDDEN`)

### `POST /users` — Cấp tài khoản
- **Dữ liệu gửi:** `{ "username": "string", "password": "string", "fullName": "string", "role": "PATIENT | DOCTOR | STAFF | ADMIN" }`
- **Dữ liệu nhận (201):** `{ "id": "string", "username": "string", "role": "string", "isActive": true }`
- **Lỗi có thể gặp:** `400` (`VALIDATION_ERROR`), `403` (`FORBIDDEN`), `409` (`USERNAME_EXISTS`)

### `PATCH /users/:id/status` — Khóa / mở khóa tài khoản
- **Dữ liệu gửi:** `{ "isActive": false }`
- **Dữ liệu nhận (200):** `{ "id": "string", "isActive": false }`
- **Lỗi có thể gặp:** `400` (`CANNOT_LOCK_SELF`), `403` (`FORBIDDEN`), `404` (`USER_NOT_FOUND`)

### `POST /users/:id/reset-password` — Đặt lại mật khẩu
- **Dữ liệu gửi:** `{ "newPassword": "string" }`
- **Dữ liệu nhận (200):** `{ "message": "Password reset successfully" }`
- **Lỗi có thể gặp:** `403` (`FORBIDDEN`), `404` (`USER_NOT_FOUND`)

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

## 5. Đề xuất API Tuần 2–3 (chờ Nguyên & Giang xác nhận)
- `GET /appointments` & `POST /appointments` — Đặt lịch và nhắc lịch tái khám (`UI-05`).
- `GET /patients/:id/executions` — Lịch sử tuân thủ / thực hiện kế hoạch theo thời gian.
- `GET /reports/adherence` — Thống kê tỷ lệ tái khám và tuân thủ chăm sóc cho quản lý/bác sĩ.
