# Vận hành ứng dụng bằng Docker Compose

[Khởi động ứng dụng](../README.md#chạy-bằng-docker-compose) trước khi làm theo các bước dưới đây.
Chạy lệnh từ thư mục chứa [compose.yaml](../compose.yaml).

## Các dịch vụ

Khi chưa có image ứng dụng, Compose build từ [Dockerfile](../Dockerfile). Hai dịch vụ
`app` và `migrate` dùng chung image này. Để chỉ build image, chạy `docker compose build app`.

| Dịch vụ    | Nhiệm vụ                                                         | Trạng thái khi khởi động thành công |
| ---------- | ---------------------------------------------------------------- | ----------------------------------- |
| `database` | Chạy MySQL 8.4 và lưu dữ liệu trong volume `mysql_data`          | `healthy`                           |
| `migrate`  | Cập nhật cấu trúc bảng khi MySQL sẵn sàng rồi thoát              | `Exited (0)`                        |
| `app`      | Phục vụ giao diện React và API NestJS sau khi migration hoàn tất | `healthy`                           |

Dùng `docker compose ps -a` để xem cả ba dịch vụ. Nếu `migrate` thoát với mã khác 0,
xem lỗi bằng `docker compose logs migrate`. Hai dịch vụ `database` và `app` dùng chính sách
tự khởi động lại `unless-stopped`.

MySQL chỉ dùng mật khẩu trong `.env` để tạo tài khoản khi khởi tạo dữ liệu lần đầu.
Sửa mật khẩu trong `.env` không cập nhật tài khoản MySQL đã có trong volume.

## Tạo dữ liệu mẫu

Đặt `SEED_PASSWORD` dài từ 8 đến 72 byte trong `.env`. Chạy lại Compose để dịch vụ
`app` nhận biến môi trường mới, sau đó tạo dữ liệu mẫu.

```sh
docker compose up -d --wait
docker compose exec app node dist/database/seed.js
```

Đăng nhập bằng `alice.seed@example.test` hoặc `bob.seed@example.test` với mật khẩu
`SEED_PASSWORD` lúc tạo tài khoản. Mỗi tài khoản mới có một công việc. Lệnh tạo dữ liệu
bỏ qua tài khoản đã tồn tại, kể cả khi bạn đã đổi `SEED_PASSWORD` hoặc xóa công việc mẫu.

## Tìm một yêu cầu trong log (T7)

Nếu đã đổi `PORT`, thay `3000` bằng cổng đang dùng.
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

## Sao lưu và khôi phục MySQL

Chạy từ thư mục gốc bằng Bash trên macOS hoặc Linux. Với dịch vụ `database` đang chạy,
tạo bản sao lưu rồi kiểm tra khả năng khôi phục bằng [scripts/mysql.sh](../scripts/mysql.sh).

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
