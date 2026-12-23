# Cloud Computing — Quản lý công việc cá nhân

[![CI](https://github.com/chittng/cloud-computing/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chittng/cloud-computing/actions/workflows/ci.yml)

Mỗi người dùng có một danh sách công việc riêng. Sau khi đăng nhập, bạn có thể tạo và
chỉnh sửa công việc, đặt hạn, đánh dấu hoàn thành, lọc theo trạng thái hoặc xóa công việc.

[React](./apps/web/src/) hiển thị giao diện, [NestJS](./apps/api/src/) xử lý API và
[TypeORM](./apps/api/src/database/) kết nối với MySQL 8.4.

## Chạy bằng Docker Compose

Mở Docker Desktop hoặc OrbStack rồi chạy các lệnh trong thư mục chứa [compose.yaml](./compose.yaml).
Docker chạy toàn bộ ứng dụng nên bạn không cần cài Node.js, pnpm hay MySQL trên máy.

### 1. Thiết lập lần đầu

Nếu đã cấu hình `.env`, chuyển sang bước 2. Nếu chưa, sao chép [tệp mẫu](./.env.example).

```sh
cp -n .env.example .env
```

Trong `.env`, điền ba giá trị khác nhau cho `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` và
`JWT_SECRET`. Có thể chạy `openssl rand -hex 32` riêng cho từng giá trị. Giữ `.env` trên
máy cá nhân và không đưa tệp này lên Git.

### 2. Khởi động

```sh
docker compose up -d --wait
```

Mở **[localhost:3000](http://localhost:3000)** để đăng ký và đăng nhập.
Trang [/health](http://localhost:3000/health) trả về `"status": "ok"` khi ứng dụng
kết nối được với MySQL. Nếu đã đổi `PORT`, thay `3000` bằng cổng tương ứng.

## Lệnh thường dùng

| Mục đích                           | Lệnh                                  |
| ---------------------------------- | ------------------------------------- |
| Xem trạng thái các dịch vụ         | `docker compose ps -a`                |
| Chạy lại sau khi cập nhật mã nguồn | `docker compose up -d --build --wait` |
| Theo dõi log ứng dụng              | `docker compose logs -f app`          |
| Dừng hệ thống và giữ dữ liệu       | `docker compose down`                 |

Khi [các dịch vụ](./docs/operations.md#các-dịch-vụ) khởi động thành công, `database` và
`app` hiển thị `healthy`. Dịch vụ `migrate` kết thúc với `Exited (0)` sau khi cập nhật cấu trúc bảng.

Thêm `--volumes` vào lệnh `docker compose down` sẽ **xóa cả dữ liệu MySQL**.

## Tài liệu

| Chủ đề     | Hướng dẫn                                                                                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thiết kế   | [ERD và luồng dữ liệu](./docs/data-flow.md) · [API và xác thực](./docs/api.md)                                                                                                               |
| Vận hành   | [Dữ liệu mẫu](./docs/operations.md#tạo-dữ-liệu-mẫu) · [Tra log](./docs/operations.md#tìm-một-yêu-cầu-trong-log-t7) · [Sao lưu và khôi phục](./docs/operations.md#sao-lưu-và-khôi-phục-mysql) |
| Phát triển | [Cấu hình và chạy mã nguồn](./docs/development.md) · [CI và Docker image](./docs/development.md#kiểm-thử-và-build-tự-động)                                                                   |
| Kiểm thử   | [Kết quả trên máy cá nhân](./docs/test-results.md) · [Kiểm thử tải bằng k6](./docs/load-test.md) · [Hồ sơ cũ](./docs/archive/)                                                               |

Nhóm theo dõi công việc trên Plane trong dự án **Điện toán đám mây**.
