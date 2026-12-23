# Phát triển và kiểm thử

Để chạy toàn bộ hệ thống bằng Docker, xem [README](../README.md).
Các lệnh pnpm dưới đây dành cho người chạy mã nguồn trực tiếp từ thư mục gốc của repo.

## Cấu trúc dự án

Hai ứng dụng dùng chung một [pnpm workspace](../pnpm-workspace.yaml).

- [API NestJS](../apps/api/src/) gồm các module xác thực, tài khoản, công việc và trạng thái
  dịch vụ. Thư mục [database](../apps/api/src/database/) chứa cấu hình TypeORM, migration và dữ liệu mẫu.
- Giao diện React gồm [các chức năng chính](../apps/web/src/features/) và
  [các thành phần giao diện dùng chung](../apps/web/src/components/ui/).
- Nhóm dùng [kiểm thử E2E](../apps/api/test/) để kiểm tra API với MySQL và
  [kịch bản k6](../tests/load/) để kiểm thử tải.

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

## Kiểm thử và build tự động

[Workflow CI](../.github/workflows/ci.yml) chạy trên GitHub Actions khi có pull request
vào `main`, khi push lên `main` hoặc khi đẩy tag phiên bản dạng `v1.0.0`.
Bạn cũng có thể chọn **Run workflow** trong [trang CI](https://github.com/chittng/cloud-computing/actions/workflows/ci.yml).

1. Kiểm tra định dạng, lint và TypeScript của cả hai ứng dụng.
2. Chạy unit test, kiểm thử giao diện và E2E với MySQL tạm trên máy chạy CI.
3. Build image production, khởi động hệ thống bằng Docker Compose rồi kiểm tra trang chủ và `/health`.

Sau khi các bước trên thành công, bản push hoặc lần chạy thủ công lưu image trong mục
**Artifacts** của lần chạy trong 7 ngày. Image có tag `sha-<12 ký tự đầu của commit>`
hoặc giữ nguyên tag phiên bản khi đẩy tag Git. Pull request chỉ chạy kiểm thử và build.

Tải artifact, giải nén tệp ZIP rồi chạy lệnh sau trong thư mục chứa tệp `.tar.gz`
để nạp image vào Docker và xem tag. Workflow này chưa triển khai lên AWS.

```sh
docker image load -i cloud-computing.tar.gz
docker image ls cloud-computing
```
