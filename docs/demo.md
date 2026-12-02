# Chạy bản demo

Bản demo chạy cả ba phần bằng Docker: PostgreSQL, backend (Spring Boot), frontend (nginx, gọi API thật). Trình duyệt chỉ nói chuyện với nginx qua HTTPS; nginx chuyển `/api/` sang backend.

## 1. Bật

```bash
docker compose --profile demo up -d --build
```

Lần đầu mất vài phút (tải thư viện Maven và npm). Xong thì mở <https://localhost>. Gõ `http://localhost` cũng tự chuyển sang `https://`.

Cổng 80 hoặc 443 đang bận thì đổi cổng:

```bash
HTTP_PORT=8081 HTTPS_PORT=8443 docker compose --profile demo up -d --build
```

Tắt: `docker compose --profile demo down`. Thêm `-v` để xóa sạch dữ liệu; lần bật sau Flyway tạo lại bảng và dữ liệu mẫu (lịch hẹn tính theo ngày chạy).

Máy dev vẫn làm như cũ: `docker compose up -d` chỉ bật PostgreSQL, backend và frontend chạy tay.

## 2. Chứng chỉ HTTPS (TC-N-08)

Chưa có chứng chỉ thì nginx tự tạo chứng chỉ tự ký vào `deploy/certs/`. Trình duyệt sẽ cảnh báo vì chứng chỉ này không được tin cậy.

Để có ổ khóa và không cảnh báo, tạo chứng chỉ bằng [mkcert](https://github.com/FiloSottile/mkcert) trên máy chạy demo:

```bash
mkcert -install
mkcert -cert-file deploy/certs/cert.pem -key-file deploy/certs/key.pem localhost 127.0.0.1
docker compose --profile demo restart web
```

Triển khai lên máy chủ có tên miền thì đặt chứng chỉ thật (ví dụ Let's Encrypt) vào `deploy/certs/` với đúng hai tên file trên. Thư mục này nằm trong `.gitignore`, không đẩy khóa lên GitHub.

## 3. Tài khoản mẫu

Mọi tài khoản mẫu dùng chung mật khẩu `Taman@2026` (xem đầu file `backend/src/main/resources/db/migration/V2__seed_data.sql`).

| Vai trò | Tài khoản |
| --- | --- |
| Quản trị viên | `admin` |
| Bác sĩ | `bs.an`, `bs.binh` |
| Nhân viên y tế | `nv.lan`, `nv.minh` |
| Bệnh nhân | `bn01` … `bn10` (bn01–05 do bs.an phụ trách, bn06–10 do bs.binh) |

## 4. Hỗ trợ các test case cần nhóm phát triển

**TC-N-05 (máy chủ kiểm tra quyền).** Đăng nhập `bn01`, mở DevTools → Console, lấy token bằng `localStorage.getItem("taman_access_token")`, rồi gọi API của nhân viên:

```js
const t = localStorage.getItem("taman_access_token");
await fetch("/api/v1/reschedule-requests/1/approve", {
  method: "POST",
  headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" },
  body: "{}",
}).then((r) => r.status); // mong đợi 403
```

Danh sách API ở `docs/api.md`; Swagger ở <https://localhost/api/v1/swagger-ui.html>.

**TC-N-06, TC-N-09 (xem cơ sở dữ liệu).**

```bash
docker exec -it taman_db psql -U taman -d taman
```

```sql
-- mật khẩu chỉ là chuỗi băm bcrypt ($2a$ / $2b$)
select login_name, password_hash from app_user;
-- nhật ký quản trị: không có cột hay nội dung mật khẩu
select action, entity_type, entity_id, reason, created_at from audit_log order by created_at desc limit 20;
-- lịch đã hủy vẫn còn, chỉ đổi trạng thái
select appointment_id, status, status_reason from appointment where status in ('CANCELLED', 'REPLACED');
```

**TC-1.1-09, TC-C-06 (phiên hết hạn).** Phiên tự hết sau 30 phút không thao tác. Muốn thử ngay: đang ở màn hình nào đó, mở DevTools → Console và hủy phiên phía máy chủ (token vẫn nằm trong trình duyệt):

```js
const t = localStorage.getItem("taman_access_token");
await fetch("/api/v1/auth/logout", { method: "POST", headers: { Authorization: "Bearer " + t } });
```

Rồi bấm nút lưu/gửi trên màn hình. Mong đợi: về màn Đăng nhập với lời nhắn "Phiên đăng nhập đã hết hạn", dữ liệu không được lưu.

**TC-1.1-10 (mất kết nối).** Trong DevTools → Network chọn "Offline" rồi bấm Đăng nhập, hoặc tắt backend: `docker compose --profile demo stop backend`.

**TC-1.2-01, TC-E-06 (tài khoản phải đổi mật khẩu).** Đăng nhập `admin`, vào UI-12, chọn tài khoản cần thử → "Đặt lại mật khẩu". Mật khẩu tạm chỉ hiện một lần trên màn hình.
