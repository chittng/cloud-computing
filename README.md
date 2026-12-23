# Cloud Computing — Quản lý công việc cá nhân

[![CI](https://github.com/chittng/cloud-computing/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chittng/cloud-computing/actions/workflows/ci.yml)

Mỗi người dùng có một danh sách công việc riêng. Sau khi đăng nhập, bạn có thể tạo và
chỉnh sửa công việc, đặt hạn, đánh dấu hoàn thành, lọc theo trạng thái hoặc xóa công việc.

**Thành viên nhóm** · [@chittng](https://github.com/chittng) · [@huyntrang23](https://github.com/huyntrang23) · [@nylh6](https://github.com/nylh6) · [@trnam41](https://github.com/trnam41) · [@nguyen182](https://github.com/nguyen182)

## Kiến trúc và công nghệ

Nhóm chọn **Amazon EC2** để chạy ứng dụng và **Amazon RDS for MySQL** để lưu dữ liệu.
Sơ đồ mô tả phương án triển khai AWS. Nhóm đã kiểm thử bằng Docker trên máy cá nhân
và chưa xác nhận bản triển khai AWS của phiên bản này.

```mermaid
flowchart LR
    web["Trình duyệt · React"]
    subgraph aws["AWS · VPC"]
        subgraph ec2["Amazon EC2"]
            proxy["Reverse proxy"]
            app["Docker · NestJS"]
            migrate["TypeORM migration"]
            proxy -->|HTTP 3000| app
        end
        db[("Amazon RDS · MySQL 8.4")]
        app -->|TypeORM · 3306| db
        migrate -->|Cập nhật bảng| db
    end
    web <-->|HTTPS 443| proxy
```

NestJS phục vụ giao diện React và API trên cùng một cổng, xác thực người dùng bằng JWT.
Trên máy cá nhân, Compose chạy MySQL trong container `database` và lưu dữ liệu trong
volume `mysql_data`. Trên AWS, ứng dụng và lệnh migration cùng kết nối đến RDS.

## Chạy bằng Docker Compose

Mở Docker Desktop hoặc OrbStack. Nếu đã có mã nguồn, mở Terminal trong thư mục chứa
[compose.yaml](./compose.yaml). Nếu chưa, tải dự án bằng Git.

```sh
git clone https://github.com/chittng/cloud-computing.git
cd cloud-computing
```

### Biến môi trường

Nếu chưa có `.env`, chạy `cp -n .env.example .env`. Giữ các giá trị mặc định trong
[.env.example](./.env.example) và đặt **ba giá trị riêng biệt** cho
`MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` và `JWT_SECRET`. Có thể chạy `openssl rand -hex 32`
riêng cho từng giá trị. Không đưa `.env` lên Git.

<details>
<summary>Tra cứu 10 biến môi trường và giá trị mặc định</summary>

| Biến                           | Cấu hình                                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| `MYSQL_PASSWORD`               | Mật khẩu của ứng dụng khi kết nối MySQL                                                  |
| `MYSQL_ROOT_PASSWORD`          | Mật khẩu quản trị khi khởi tạo MySQL                                                     |
| `JWT_SECRET`                   | Khóa bí mật dùng để ký token                                                             |
| `PORT`                         | Cổng web trên máy cá nhân, mặc định `3000`                                               |
| `MYSQL_HOST`, `MYSQL_PORT`     | Mặc định `127.0.0.1:3306` trên máy cá nhân. Trong Compose, ứng dụng dùng `database:3306` |
| `MYSQL_DATABASE`, `MYSQL_USER` | Mặc định `cloud_computing` và `cloud_app`                                                |
| `JWT_EXPIRES_IN`               | Thời hạn token, mặc định 3600 giây                                                       |
| `SEED_PASSWORD`                | Tùy chọn, 8–72 byte khi tạo [dữ liệu mẫu](./docs/operations.md#tạo-dữ-liệu-mẫu)          |

</details>

### Khởi động trên máy cá nhân

```sh
docker compose up -d --wait
docker compose ps -a
```

Mở **[localhost:3000](http://localhost:3000)** để đăng ký và đăng nhập. Nếu đổi `PORT`,
dùng cổng tương ứng. Khi khởi động thành công, `database` và `app` hiển thị `healthy`,
còn `migrate` hiển thị `Exited (0)`.

Dùng `docker compose down` để dừng hệ thống và giữ dữ liệu. Thêm `--volumes`
sẽ **xóa cả dữ liệu MySQL**.

## Build Docker image

Lần đầu chạy, Compose tự build nếu máy chưa có image. Để build riêng từ
[Dockerfile](./Dockerfile) và kiểm tra tag phiên bản, chạy hai lệnh sau.

```sh
docker compose build app
docker image inspect cloud-computing:1.0.1 --format '{{.Id}}'
```

`app` và `migrate` dùng chung image. Sau khi sửa mã nguồn, chạy
`docker compose up -d --build --wait` để build và khởi động lại trong một bước.

## Triển khai lên AWS

**Không chạy `docker compose up` trên EC2 để kết nối RDS.** Cấu hình Compose của dự án
luôn trỏ tới `database:3306`. Các bước dưới dùng Docker trực tiếp trên một EC2 mới.
Ví dụ sử dụng Ubuntu, tên miền riêng và Caddy để phục vụ HTTPS.

<details>
<summary>Hướng dẫn triển khai từ EC2 và RDS đến URL công khai</summary>

1. **Chuẩn bị EC2.** Chọn region, đặt cảnh báo ngân sách và gắn thẻ tài nguyên của nhóm.
   Tạo EC2 có IP công khai. Trong [security group](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/creating-security-group.html),
   cho phép HTTP/HTTPS trên cổng 80 và 443, giới hạn SSH theo IP quản trị.
   Giữ cổng 3000 và 3306 đóng với Internet.
2. **Tạo [RDS MySQL 8.4](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Tutorials.WebServerDB.CreateDBInstance.html)**
   trong cùng VPC, chọn `Public access = No`, đặt tên database ban đầu là `cloud_computing`.
   Chỉ cho phép TCP 3306 từ security group của EC2. Ghi lại endpoint RDS.
3. **Chuẩn bị máy chủ.** Kết nối SSH vào EC2, cài Git, MySQL client và
   [Docker Engine](https://docs.docker.com/engine/install/ubuntu/). Dùng MySQL client
   kết nối đến RDS bằng tài khoản quản trị để tạo hai tài khoản riêng. Trong phạm vi
   `cloud_computing`, cấp quyền đọc và ghi dữ liệu cho cả hai tài khoản. Chỉ tài khoản
   migration cần thêm quyền tạo, sửa bảng và tạo khóa ngoại. Clone repo như trên rồi
   chạy các lệnh dưới đây từ thư mục gốc với quyền dùng Docker.

```sh
docker build -t cloud-computing:1.0.1 .
touch "$HOME/app.env" "$HOME/migrate.env"
chmod 600 "$HOME/app.env" "$HOME/migrate.env"
```

4. **Cấu hình kết nối.** Điền từng dòng theo dạng
   `TÊN_BIẾN=giá_trị` trong cả hai tệp. Dùng `MYSQL_HOST` là endpoint RDS, `MYSQL_PORT=3306`,
   `MYSQL_DATABASE=cloud_computing`, `PORT=3000` và cùng một `JWT_SECRET` mới.
   Dùng `MYSQL_USER` và `MYSQL_PASSWORD` của ứng dụng trong `app.env`, của tài khoản
   migration trong `migrate.env`. Bỏ `MYSQL_ROOT_PASSWORD` ở cả hai tệp.
   [Cấu hình TypeORM](./apps/api/src/database/database-options.ts) hiện chưa bật TLS tới MySQL.
   Nếu RDS [yêu cầu TLS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/mysql-ssl-connections.require-ssl.html),
   cần bổ sung cấu hình xác minh chứng chỉ cho cả ứng dụng và migration trước khi chạy.
5. **Cập nhật bảng và chạy ứng dụng.** Chỉ khởi động ứng dụng khi migration thành công.

```sh
docker run --rm --env-file "$HOME/migrate.env" cloud-computing:1.0.1 \
  node node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js &&
docker run -d --name task-app --restart unless-stopped \
  --env-file "$HOME/app.env" -p 127.0.0.1:3000:3000 cloud-computing:1.0.1 &&
curl --retry 10 --retry-delay 2 --retry-connrefused -fsS http://127.0.0.1:3000/health
```

6. **Công khai ứng dụng.** Trỏ bản ghi DNS loại A tới IP công khai của EC2. Cài
   [Caddy](https://caddyserver.com/docs/install) trên máy chủ. Trong `/etc/caddy/Caddyfile`,
   thay `tasks.example.org` bằng tên miền của nhóm rồi chạy `sudo systemctl reload caddy`.
   Mở [HTTPS](https://caddyserver.com/docs/quick-starts/https) từ một mạng khác để kiểm tra trang chủ và `/health`.

```text
tasks.example.org {
    reverse_proxy 127.0.0.1:3000
}
```

</details>

## Kiểm thử và xem log

Đăng ký, đăng nhập, tạo một công việc rồi sửa hạn, đánh dấu hoàn thành và lọc theo
trạng thái. Khởi động lại ứng dụng bằng `docker compose restart app` trên máy cá nhân
hoặc `docker restart task-app` trên EC2. Đợi ứng dụng sẵn sàng và tải lại trang
để xác nhận công việc vẫn còn. Thử xóa công việc và kiểm tra giao diện từ chối tiêu đề trống.

```sh
curl -fsS http://localhost:3000/health
curl -i http://localhost:3000/api/tasks
docker compose logs --tail 50 app
```

`/health` trả về HTTP 200 và trạng thái database `up`. Lệnh thứ hai cố ý bỏ qua JWT
để tạo lỗi 401. Tìm giá trị `X-Request-Id` trong trường `requestId` của log.
Dùng `docker compose logs -f app` để xem liên tục hoặc `docker compose logs migrate`
nếu cập nhật bảng thất bại. Khi kiểm tra từ Internet, thay `http://localhost:3000`
bằng URL công khai. Trên EC2, dùng `docker logs --tail 50 task-app` và đối chiếu
[CPUUtilization](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/viewing_metrics_with_cloudwatch.html)
của đúng instance trên CloudWatch.

## Dọn tài nguyên AWS sau khi chấm

1. Kiểm tra đúng tài khoản, region và thẻ dự án. Lưu minh chứng và sao lưu dữ liệu cần giữ
   ngoài EC2. Gỡ bản ghi DNS của ứng dụng và dừng container bằng `docker stop task-app`.
2. Trong **RDS → Databases**, chọn đúng database rồi chọn
   [Delete](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_DeleteInstance.html).
   Kiểm tra lựa chọn snapshot cuối và thời hạn giữ bản sao lưu trước khi xác nhận.
3. Trong **EC2 → Instances**, chọn máy của nhóm rồi chọn
   [Terminate](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/terminating-instances.html).
   Thao tác này không thể hoàn tác.
4. Giải phóng Elastic IP nếu có. Rà soát ổ EBS, snapshot, bản sao lưu, log và security group
   còn lại. Chỉ xóa tài nguyên riêng của dự án khi không cần giữ nữa. Kiểm tra lại chi phí
   trong AWS Billing.

## Tài liệu

| Chủ đề     | Hướng dẫn                                                                                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thiết kế   | [ERD và luồng dữ liệu](./docs/data-flow.md) · [API và xác thực](./docs/api.md)                                                                                                               |
| Vận hành   | [Dữ liệu mẫu](./docs/operations.md#tạo-dữ-liệu-mẫu) · [Tra log](./docs/operations.md#tìm-một-yêu-cầu-trong-log-t7) · [Sao lưu và khôi phục](./docs/operations.md#sao-lưu-và-khôi-phục-mysql) |
| Phát triển | [Cấu hình và chạy mã nguồn](./docs/development.md) · [CI và Docker image](./docs/development.md#kiểm-thử-và-build-tự-động)                                                                   |
| Kiểm thử   | [Kết quả trên máy cá nhân](./docs/test-results.md) · [Kiểm thử tải bằng k6](./docs/load-test.md) · [Hồ sơ cũ](./docs/archive/)                                                               |

Nhóm theo dõi công việc trên Plane trong dự án **Điện toán đám mây**.
