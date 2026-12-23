# Cloud Computing — Quản lý công việc cá nhân

[![CI](https://github.com/chittng/cloud-computing/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chittng/cloud-computing/actions/workflows/ci.yml)

Ứng dụng cho phép mỗi người đăng ký, đăng nhập, tạo và quản lý công việc riêng.
Bạn có thể đặt hạn hoàn thành, chỉnh sửa mô tả, đánh dấu hoàn thành và lọc danh sách theo trạng thái.

## Chạy bằng Docker Compose

Mở Docker hoặc OrbStack rồi chạy các lệnh dưới đây từ thư mục chứa [compose.yaml](./compose.yaml).
Docker sẽ build cả giao diện React và máy chủ NestJS. Bạn không cần cài Node.js, pnpm hay MySQL trên máy.

### Thiết lập lần đầu

Nếu đã có `.env`, hãy giữ nguyên file đó. Nếu chưa có, sao chép [cấu hình mẫu](./.env.example).

```sh
cp -n .env.example .env
```

Mở `.env` và điền ba giá trị riêng biệt cho `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` và
`JWT_SECRET`. Bạn có thể chạy `openssl rand -hex 32` một lần cho mỗi giá trị.
Nếu muốn tạo dữ liệu mẫu, điền thêm `SEED_PASSWORD` dài từ 8 đến 72 byte.
Giữ các giá trị này trên máy cá nhân và không đưa `.env` lên Git.

### Khởi động

```sh
docker compose up -d --wait
```

Mở [ứng dụng](http://localhost:3000) để đăng ký tài khoản. Kiểm tra kết nối MySQL tại
[/health](http://localhost:3000/health). Nếu đã đổi `PORT`, dùng cổng tương ứng trong cả hai URL.

Khi chưa có image ứng dụng trên máy, Compose build một lần từ [Dockerfile](./Dockerfile).
Hai dịch vụ `app` và `migrate` dùng chung image này. Để chỉ build image, chạy
`docker compose build app`.

Compose khởi động MySQL (`database`), cập nhật cấu trúc dữ liệu (`migrate`) rồi chạy
ứng dụng (`app`). Khi thành công, `migrate` hiển thị `Exited (0)`, còn `database` và
`app` hiển thị `healthy`. Hai dịch vụ này có chính sách tự khởi động lại `unless-stopped`.

### Các lệnh thường dùng

| Mục đích                                    | Lệnh                                                 |
| ------------------------------------------- | ---------------------------------------------------- |
| Xem trạng thái cả ba container              | `docker compose ps -a`                               |
| Build lại và chạy sau khi cập nhật mã nguồn | `docker compose up -d --build --wait`                |
| Tạo tài khoản và công việc mẫu              | `docker compose exec app node dist/database/seed.js` |
| Theo dõi log ứng dụng                       | `docker compose logs -f app`                         |
| Xem lỗi khi cập nhật cơ sở dữ liệu          | `docker compose logs migrate`                        |
| Dừng ứng dụng và giữ dữ liệu                | `docker compose down`                                |

Hai tài khoản mẫu là `alice.seed@example.test` và `bob.seed@example.test`. Mật khẩu được
lấy từ `SEED_PASSWORD` khi tạo tài khoản. Chạy lại lệnh sẽ bỏ qua tài khoản đã tồn tại.

**Lưu ý về dữ liệu.** MySQL lưu dữ liệu trong volume `mysql_data`. Đổi mật khẩu trong
`.env` không đổi mật khẩu của tài khoản MySQL đã được tạo. Lệnh `docker compose down --volumes`
sẽ xóa cả volume và dữ liệu.

## Kiểm thử và build tự động

[Workflow CI](./.github/workflows/ci.yml) chạy trên GitHub Actions khi có pull request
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

## Kiểm thử tải bằng k6

Khởi động ứng dụng và tạo dữ liệu mẫu theo hướng dẫn trên. Mỗi tài khoản mẫu cần có
ít nhất một công việc và đăng nhập được bằng `SEED_PASSWORD`. Trong khi đo, giữ nguyên
dữ liệu của hai tài khoản này.

```sh
docker compose run --rm --no-deps -T k6
```

[Kịch bản k6](./tests/load/tasks.js) chạy trong mạng Docker nội bộ, lần lượt mô phỏng
1, 10 và 25 người dùng ảo xem và lọc công việc. Mỗi mức kéo dài 20 giây. Kết quả
hiển thị trong Terminal sau khoảng 75 giây. Container k6 tự xóa khi chạy xong.
Lệnh khởi động ứng dụng hằng ngày không chạy k6.

Xem [kết quả và phân tích kiểm thử tải](./docs/load-test.md).

## Sao lưu và khôi phục MySQL

Chạy từ thư mục gốc bằng Bash trên macOS hoặc Linux. Với dịch vụ `database` đang chạy,
tạo bản sao lưu rồi kiểm tra khả năng khôi phục bằng [scripts/mysql.sh](./scripts/mysql.sh).

```sh
backup=$(./scripts/mysql.sh backup)
echo "$backup"
./scripts/mysql.sh verify "$backup"
```

Lệnh `backup` dùng `mysqldump` trong container và tạo tệp `.sql.gz` trong `backups/`.
Lệnh `verify` khởi tạo MySQL trên volume riêng, nạp dữ liệu, xuất lại SQL và so sánh
với bản sao lưu. Khi thấy `Verified`, kiểm tra số bản ghi của ba bảng. Script tự dọn
môi trường kiểm tra, giữ nguyên tệp sao lưu và database của ứng dụng.

Để **giữ lại database đã khôi phục**, chạy lệnh sau trong cùng cửa sổ Terminal.
Nếu mở Terminal mới, thay `"$backup"` bằng đường dẫn tệp đã lưu.

```sh
./scripts/mysql.sh restore "$backup"
```

Sau khi đối chiếu thành công, script in tên dự án `cc-restore-...` và cổng MySQL trên
`127.0.0.1`. Bản phục hồi dùng thông tin kết nối từ `.env` hiện tại. Ứng dụng vẫn dùng
database gốc. Khi muốn xóa bản phục hồi, thay `TEN_DU_AN_KHOI_PHUC` bằng đúng tên
`cc-restore-...` vừa nhận và kiểm tra tên trước khi chạy.

```sh
docker compose -p TEN_DU_AN_KHOI_PHUC down --volumes
```

Tệp sao lưu chứa dữ liệu cá nhân và bản băm mật khẩu. Tệp được nén nhưng chưa mã hóa.
Chỉ khôi phục tệp tin cậy do script tạo. Không tải tệp lên GitHub hoặc đính kèm báo cáo.

## Tìm một yêu cầu trong log (T7)

Gọi API danh sách công việc khi chưa đăng nhập để tạo một lỗi HTTP 401 có thể kiểm tra lại.

```sh
curl -i http://localhost:3000/api/tasks
```

Sao chép giá trị của header `X-Request-Id` trong phản hồi. Thay `MA_YEU_CAU` bằng giá trị đó
để tìm đúng dòng log của yêu cầu vừa gửi.

```sh
docker compose logs --no-log-prefix app | grep -F 'MA_YEU_CAU'
```

Dòng JSON tương ứng có `method` là `GET`, `route` là `/api/tasks`, `statusCode` là `401`
và `level` là `warn`. Trường `durationMs` cho biết thời gian xử lý tính bằng mili giây.
Lỗi máy chủ có mức `error`. Khi chụp minh chứng, giữ lại mã yêu cầu trong cả phản hồi và log.

## Cấu trúc dự án

Hai ứng dụng dùng chung một [pnpm workspace](./pnpm-workspace.yaml).
Trong bản build production, NestJS phục vụ cả giao diện React và API trên cùng một cổng.

| Đường dẫn                                                    | Nội dung                                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| [apps/api/src/](./apps/api/src/)                             | Các module NestJS xử lý tài khoản, xác thực, công việc và trạng thái dịch vụ |
| [apps/api/src/database/](./apps/api/src/database/)           | Cấu hình TypeORM, migration và dữ liệu mẫu cho MySQL 8.4                     |
| [apps/api/test/](./apps/api/test/)                           | Kiểm thử toàn bộ API với MySQL                                               |
| [apps/web/src/features/](./apps/web/src/features/)           | Giao diện đăng nhập, đăng ký và quản lý công việc                            |
| [apps/web/src/components/ui/](./apps/web/src/components/ui/) | Các thành phần giao diện dùng chung                                          |
| [Dockerfile](./Dockerfile)                                   | Quy trình build và đóng gói ứng dụng                                         |
| [compose.yaml](./compose.yaml)                               | Cấu hình MySQL, migration và ứng dụng trên máy cá nhân                       |
| [tests/load/](./tests/load/)                                 | Kịch bản kiểm thử tải API bằng k6                                            |
| [docs/](./docs/)                                             | Tài liệu kỹ thuật và hồ sơ kiểm thử                                          |

## Tài liệu

- [Sơ đồ quan hệ dữ liệu (ERD) và luồng dữ liệu giữa React, NestJS và MySQL](./docs/data-flow.md)
- [API và xác thực](./docs/api.md)
- [Phát triển, cấu hình và kiểm thử](./docs/development.md)
- [Kết quả kiểm thử trên máy cá nhân, gồm T4 về lưu trữ dữ liệu](./docs/test-results.md)
- [Hồ sơ kiểm thử các phiên bản cũ](./docs/archive/) — một số lệnh và đường dẫn đã thay đổi.

Nhóm theo dõi công việc trên Plane trong dự án **Điện toán đám mây**.
