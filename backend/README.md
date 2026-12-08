# Backend

Spring Boot 4.2, Java 21, PostgreSQL 16.

## Chạy

1. Ở **gốc repo**: `docker compose up -d db` (DB `taman`, user `taman`, pass `taman`, cổng 5432).
2. Trong `backend/`:

```
./mvnw spring-boot:run
```

Lần chạy đầu Flyway tự tạo bảng (`V1`), dữ liệu mẫu (`V2`) và bảng phiên (`V3`).
Muốn làm lại CSDL từ đầu: `docker compose down -v` rồi chạy lại backend.

> Nếu `spring-boot:run` báo `ClassNotFoundException` (thư mục có dấu tiếng Việt), chạy bằng jar:
> `./mvnw package -DskipTests` rồi `java -jar target/backend-0.0.1-SNAPSHOT.jar`.

- Kiểm tra: http://localhost:8080/api/v1/health
- Swagger: http://localhost:8080/api/v1/swagger-ui.html

## Tài khoản mẫu

Tất cả dùng mật khẩu thử ghi ở đầu `src/main/resources/db/migration/V2__seed_data.sql`.

| Tài khoản | Vai trò |
|---|---|
| `admin` | ADMIN |
| `bs.an`, `bs.binh` | DOCTOR |
| `nv.lan`, `nv.minh` | STAFF |
| `bn01` … `bn10` | PATIENT (bn01–05 thuộc bs.an, bn06–10 thuộc bs.binh) |

Có sẵn dữ liệu demo: bn01 có kế hoạch chăm sóc đang hiệu lực, lịch tái khám, 1 yêu cầu hỗ trợ đang chờ; bn02 có 1 đề nghị đổi lịch đang chờ duyệt.

## Test

```
./mvnw test
```

## Quy ước

- Mọi đường dẫn nằm dưới `/api/v1` (context-path). Trong `@RequestMapping` chỉ viết phần sau, ví dụ `@RequestMapping("/patients")`.
- Lỗi trả về `{ "code": "...", "message": "...", "fieldErrors": {} }`. Lỗi nghiệp vụ: `throw new ApiException(HttpStatus.CONFLICT, "MA_LOI", "Thông báo")`.
- Đăng nhập: `POST /auth/login` trả `accessToken`; các API khác gửi `Authorization: Bearer <accessToken>`.
  Token là mã phiên lưu trong bảng `spring_session` → đăng xuất, khóa tài khoản, đổi mật khẩu là hủy ngay. Không dùng cookie nên không cần CSRF.
- Lấy người đang đăng nhập: `CurrentUser.get()` (trả `AuthUser` có `userId`, `role`). Kiểm tra quyền **theo đối tượng** trong service, không chỉ theo vai trò.
- Thu hồi phiên: `SessionRevoker.revokeAll(userId)` (dùng khi khóa / đặt lại mật khẩu).
- Tài khoản có `must_change_password = true` chỉ gọi được `/auth/me`, `/auth/change-password`, `/auth/logout` (các API khác trả 403 `PASSWORD_CHANGE_REQUIRED`).
- Sửa CSDL: thêm file `V4__...sql`, **không sửa** V1–V3 đã chạy.
- Code mỗi phần để trong package riêng: `auth`, `account`, `patient`, `careplan`, `appointment`, `support`, `notification`, `stats`, `audit`.
- Bảng `user_session` trong V1 hiện **không dùng** (phiên do Spring Session quản lý).
