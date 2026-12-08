# Tâm An Care: chăm sóc bệnh nhân sau khám

## Cách chạy để test

Chỉ cần cài **Docker Desktop** và mở nó lên trước.

**Bước 1.** Tải code về và vào thư mục:

```
git clone https://github.com/nguyendaolevia/thuc-hanh-lam-viec-nhom.git
cd thuc-hanh-lam-viec-nhom
```

**Bước 2.** Bật hệ thống (lần đầu mất khoảng 5 đến 10 phút):

```
docker compose up -d --build
```

**Bước 3.** Mở <https://localhost> trên trình duyệt.

Trình duyệt sẽ báo "Kết nối không riêng tư". Đây là chuyện bình thường khi chạy trên máy cá nhân: bấm **Nâng cao** rồi **Tiếp tục truy cập localhost**.

**Bước 4.** Đăng nhập bằng tài khoản ứng với màn hình cần test:

| Muốn test | Tài khoản | Mật khẩu |
|---|---|---|
| Màn bệnh nhân: UI-02 đến UI-06 | `bn001` | `Test@12345` |
| Màn bác sĩ: UI-08, UI-09, UI-11 | `bs001` | `Test@12345` |
| Màn nhân viên: UI-09, UI-10, UI-11, UI-13 | `nv001` | `Test@12345` |
| Màn quản trị: UI-12, UI-13 | `admin` | `Taman@2026` |

UI-01 (đăng nhập) và UI-07 (thông báo) dùng được với mọi tài khoản. Sau khi đăng nhập, các màn của vai trò đó nằm ở thanh bên trái.

### Tài khoản cho tình huống đặc biệt

Đều dùng mật khẩu `Test@12345`.

| Tài khoản | Dùng để test |
|---|---|
| `bn_khoa` | Đăng nhập bằng tài khoản đã bị khóa |
| `bn_moi` | Lần đầu đăng nhập phải đổi mật khẩu |
| `bs002` | Bác sĩ khác: không thấy bệnh nhân của `bs001` |
| `bs_moi` | Bác sĩ chưa có bệnh nhân nào (danh sách rỗng) |
| `nv002` | Nhân viên thứ hai cùng khoa với `nv001` |
| `thu.hang.vo` | UI-12: thử khóa tài khoản |
| `vanbinh.le` | UI-12: thử mở khóa tài khoản |

Ở UI-12, hồ sơ `BN-02471` chưa có tài khoản, dùng để thử tạo tài khoản mới.

### Tắt và làm lại từ đầu

- Tắt: `docker compose down`
- Xóa sạch dữ liệu đã nhập, quay về dữ liệu mẫu: `docker compose down -v` rồi chạy lại Bước 2.

### Gặp lỗi

| Lỗi | Cách xử lý |
|---|---|
| `failed to connect to the docker API` | Docker Desktop chưa mở. Mở lên, chờ nó báo Running rồi chạy lại. |
| `port is already allocated` hoặc `address already in use` | Máy đang có chương trình khác dùng cổng 80/443. Xem cách đổi cổng bên dưới. |
| Trang trắng, đăng nhập báo lỗi, hoặc lỗi lạ sau khi kéo code mới | `docker compose down -v` rồi chạy lại Bước 2. |

Đổi cổng (PowerShell trên Windows):

```
$env:HTTP_PORT=8081; $env:HTTPS_PORT=8443; docker compose up -d --build
```

Rồi mở <https://localhost:8443>. Trên macOS/Linux: `HTTP_PORT=8081 HTTPS_PORT=8443 docker compose up -d --build`.

## Tài liệu khác

- Mẹo test các trường hợp khó (phiên hết hạn, phân quyền, dữ liệu lớn, xem CSDL): [docs/demo.md](docs/demo.md)
- Danh sách API: [docs/api.md](docs/api.md)
- Cơ sở dữ liệu: [docs/database.md](docs/database.md)
- Chạy backend để phát triển: [backend/README.md](backend/README.md)
