# Backend

Spring Boot 4.2, Java 21, PostgreSQL.

## Chạy

1. Bật PostgreSQL (docker-compose của Việt, hoặc Postgres cài sẵn): DB `taman`, user `taman`, pass `taman`, cổng 5432.
2. Trong thư mục `backend/`:

```
./mvnw spring-boot:run
```

Muốn đổi DB thì đặt biến môi trường `DB_URL`, `DB_USER`, `DB_PASSWORD`.

- Kiểm tra: http://localhost:8080/api/health
- Swagger: http://localhost:8080/swagger-ui.html

## Test

```
./mvnw test
```

## Quy ước

- Lỗi trả về dạng `{ "code": "...", "message": "...", "fieldErrors": {} }`.
- Mọi API dưới `/api/**` cần đăng nhập, trừ `/api/health` và `/api/auth/login`.
- Đăng nhập giữ bằng session (cookie), session lưu trong bảng `spring_session`.
- Gửi POST/PUT/PATCH/DELETE phải kèm header `X-XSRF-TOKEN` lấy từ cookie `XSRF-TOKEN`.
- Code mỗi phần để trong package riêng: `auth`, `account`, `patient`, `careplan`, `appointment`, `support`, `notification`, `stats`, `audit`.
