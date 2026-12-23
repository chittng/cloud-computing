# Phát triển và kiểm thử

Để chạy toàn bộ hệ thống bằng Docker, xem [README](../README.md).
Các lệnh pnpm dưới đây dành cho người chạy mã nguồn trực tiếp từ thư mục gốc của repo.

## Cấu hình

Xem [.env.example](../.env.example) để biết giá trị mặc định. Biến môi trường đã đặt
trong shell được ưu tiên hơn giá trị cùng tên trong `.env`.

| Biến                           | Ý nghĩa                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| `PORT`                         | Cổng HTTP trên máy cá nhân, mặc định là 3000                       |
| `MYSQL_HOST`, `MYSQL_PORT`     | Địa chỉ MySQL khi chạy API trực tiếp, mặc định là `127.0.0.1:3306` |
| `MYSQL_DATABASE`               | Tên cơ sở dữ liệu                                                  |
| `MYSQL_USER`, `MYSQL_PASSWORD` | Tài khoản MySQL của ứng dụng                                       |
| `MYSQL_ROOT_PASSWORD`          | Mật khẩu quản trị để khởi tạo MySQL                                |
| `JWT_SECRET`                   | Khóa ký token                                                      |
| `JWT_EXPIRES_IN`               | Thời hạn token tính bằng giây, mặc định là 3600                    |
| `SEED_PASSWORD`                | Mật khẩu của tài khoản mẫu khi chạy seed                           |

Trong mạng Compose, `app` và `migrate` kết nối tới `database:3306`.
Compose chỉ mở cổng MySQL trên địa chỉ `127.0.0.1` của máy cá nhân.

## Chạy mã nguồn trực tiếp

Dùng Node.js và pnpm theo mục `devEngines` trong [package.json](../package.json).
Chuẩn bị `.env` theo README. Nếu đang chạy cả hệ thống bằng Compose, dùng
`docker compose down` trước để giải phóng cổng ứng dụng.

```sh
pnpm install --frozen-lockfile
docker compose up -d --wait database
pnpm db:migrate
pnpm build
pnpm start
```

Khi cần tự cập nhật giao diện và API trong lúc sửa mã, dừng `pnpm start` rồi chạy
`pnpm dev` và `pnpm dev:web` trong hai cửa sổ Terminal. Vite phục vụ giao diện tại
<http://localhost:5173> và chuyển tiếp `/api`, `/health` đến cổng 3000.

Các lệnh ở thư mục gốc gọi script tương ứng của từng ứng dụng. Để chạy riêng một
script, dùng `pnpm --filter <tên-gói> <script>` với `@cloud-computing/api` hoặc
`@cloud-computing/web`.

## Cơ sở dữ liệu

TypeORM quản lý cấu trúc bảng bằng [migration](../apps/api/src/database/migrations/).
Ứng dụng tắt đồng bộ schema tự động. Compose chạy migration qua dịch vụ `migrate`.
Khi chạy API trực tiếp, dùng `pnpm db:migrate` sau mỗi lần cập nhật schema.
MySQL cần dùng UTC, đã được cấu hình trong [compose.yaml](../compose.yaml).

| Lệnh              | Chức năng                                       |
| ----------------- | ----------------------------------------------- |
| `pnpm db:migrate` | Áp dụng các migration còn thiếu                 |
| `pnpm db:revert`  | Hoàn tác migration gần nhất, có thể mất dữ liệu |
| `pnpm db:seed`    | Tạo các tài khoản mẫu còn thiếu                 |

## Kiểm thử

| Lệnh                 | Chức năng                              |
| -------------------- | -------------------------------------- |
| `pnpm test`          | Chạy Vitest cho cả hai ứng dụng        |
| `pnpm typecheck:web` | Kiểm tra kiểu TypeScript của giao diện |
| `pnpm lint`          | Kiểm tra mã bằng Oxlint                |
| `pnpm format:check`  | Kiểm tra định dạng bằng Oxfmt          |
| `pnpm test:e2e`      | Kiểm thử API với MySQL riêng           |

**Kiểm thử E2E xóa các bản ghi trong bảng người dùng và công việc trước mỗi ca kiểm thử.**
Tạo `.env.test` từ `.env.example`, điền đầy đủ giá trị bắt buộc, đặt
`MYSQL_DATABASE=cloud_computing_test` và chọn một cổng trống cho `MYSQL_PORT`,
ví dụ `3307`. Dùng `MYSQL_HOST=127.0.0.1` và chỉ kết nối đến MySQL dành riêng cho kiểm thử.

```sh
docker compose -p cloud-db-test --env-file .env.test up -d --wait database
pnpm test:e2e
docker compose -p cloud-db-test --env-file .env.test down --volumes
```

Vitest đọc `.env.test` và bộ kiểm thử tự chạy migration. Lệnh cuối xóa volume
của dự án kiểm thử `cloud-db-test`.
