# Mẹo test các trường hợp khó

Cách bật hệ thống và tài khoản đăng nhập: xem [README.md](../README.md) ở gốc repo. File này chỉ ghi thêm những test case cần thao tác riêng.

## Dữ liệu mẫu có sẵn

- `bn001` là bệnh nhân `BN-2048` (Nguyễn Văn Thành): có lịch khám Phòng 204, kế hoạch chăm sóc bản 1 (đã thay) và bản 2 (đang dùng), thông báo và yêu cầu hỗ trợ.
- `bs001` phụ trách `BN-2048`, `BN-2050`. `bs002` phụ trách `BN-3001`.
- `BN-2050` có đề nghị đổi lịch đang chờ duyệt và yêu cầu hỗ trợ `#YC-104`.
- `BN-2101` cố ý chưa có, dùng để thử thêm bệnh nhân mới.
- Ngày lịch hẹn và kế hoạch tính theo ngày bật hệ thống lần đầu, nên luôn có lịch sắp tới.

Cần thử hai khoa khác nhau thì dùng bộ tài khoản cũ, mật khẩu `Taman@2026`: `bs.an`, `nv.lan` (Khoa Nội) và `bs.binh`, `nv.minh` (Khoa Tim mạch); bệnh nhân `bn01` đến `bn05` thuộc `bs.an`, `bn06` đến `bn10` thuộc `bs.binh`.

## Các test case cần thao tác riêng

**TC-N-08 (HTTPS).** Gõ `http://localhost` sẽ tự chuyển sang `https://`. Muốn trình duyệt hiện ổ khóa thay vì cảnh báo, cài [mkcert](https://github.com/FiloSottile/mkcert) rồi chạy ở gốc repo:

```bash
mkcert -install
mkcert -cert-file deploy/certs/cert.pem -key-file deploy/certs/key.pem localhost 127.0.0.1
docker compose restart web
```


**TC-N-04 (tải dữ liệu lớn: 1.000 lịch hẹn & 500 yêu cầu hỗ trợ).** Nạp thêm dữ liệu tải lớn bằng lệnh sau rồi kiểm tra phân trang/lọc trên `UI-10`, `UI-11`, `UI-13`:

```bash
docker cp docs/seed_load_test.sql taman_db:/tmp/seed_load_test.sql
docker exec taman_db psql -U taman -d taman -f /tmp/seed_load_test.sql
```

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

**TC-1.1-10 (mất kết nối).** Trong DevTools → Network chọn "Offline" rồi bấm Đăng nhập, hoặc tắt backend: `docker compose stop backend`.

**TC-1.2-01, TC-E-06 (tài khoản phải đổi mật khẩu).** Đăng nhập `admin`, vào UI-12, chọn tài khoản cần thử → "Đặt lại mật khẩu". Mật khẩu tạm chỉ hiện một lần trên màn hình.
