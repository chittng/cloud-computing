# Kiểm thử tải API công việc

**Cả ba mức tải đều đạt tiêu chí của nhóm.** Trong 2.763 lượt đọc danh sách, k6 không
ghi nhận lỗi HTTP hay sai lệch dữ liệu. Ở mức 25 người dùng ảo, 95% yêu cầu hoàn thành
trong khoảng 28,67 ms hoặc nhanh hơn.

| Người dùng ảo | Yêu cầu | Yêu cầu/giây | Trung vị | p95      | p99      | Lỗi HTTP |
| ------------- | ------- | ------------ | -------- | -------- | -------- | -------- |
| 1             | 78      | 3,90         | 7,39 ms  | 9,48 ms  | 12,90 ms | 0        |
| 10            | 771     | 38,55        | 8,19 ms  | 17,43 ms | 48,84 ms | 0        |
| 25            | 1.914   | 95,70        | 7,57 ms  | 28,67 ms | 65,35 ms | 0        |

[Đầu ra k6](./evidence/k6-local.txt) · [Kịch bản](../tests/load/tasks.js) · [Cách chạy](#chạy-k6-bằng-docker-compose)

## Phân tích

Từ 1 lên 25 người dùng ảo, thông lượng tăng khoảng 24,5 lần. Thời gian phản hồi trung vị
vẫn gần 8 ms, nhưng p95 tăng từ 9,48 lên 28,67 ms và p99 tăng từ 12,90 lên 65,35 ms.
Như vậy, khi tăng tải, nhóm yêu cầu chậm nhất bị ảnh hưởng rõ hơn so với đa số yêu cầu.
Ở mức 25 người dùng ảo, yêu cầu đọc chậm nhất mất 112,25 ms.

Mỗi người dùng ảo chờ 250 ms sau mỗi lần gọi, nên ngay cả khi API phản hồi tức thì,
25 người dùng ảo cũng chỉ gửi được khoảng 100 yêu cầu/giây. Kết quả 95,70 yêu cầu/giây
gần giới hạn của **kịch bản này**. Chưa thể kết luận hệ thống đạt công suất tối đa.

Phép đo chỉ bao gồm API đọc trên mạng Docker nội bộ với hai tài khoản dùng chung và hai
công việc. Để đánh giá bản triển khai AWS, cần đo lại qua HTTPS với dữ liệu lớn hơn,
nhiều tài khoản độc lập và theo dõi CPU, bộ nhớ cùng số kết nối MySQL trong lúc chạy.

## Phương pháp

- **Môi trường** — Ngày 23/12/2026, Docker trên OrbStack có 4 CPU và khoảng 7,8 GiB RAM.
  k6 1.6.1, ứng dụng NestJS và MySQL 8.4 chạy trên cùng máy. API dùng mã nguồn tại `b47c43d`.
- **Dữ liệu** — Alice có một công việc chưa hoàn thành, Bob có một công việc đã hoàn thành.
  k6 đăng nhập mỗi tài khoản một lần rồi đọc danh sách gốc để đối chiếu. Bốn yêu cầu
  chuẩn bị này không tính vào bảng kết quả.
- **Tải** — Mỗi đợt giữ cố định 1, 10 hoặc 25 người dùng ảo trong 20 giây.
  Các đợt bắt đầu ở giây 0, 25 và 50. k6 cho phép tối đa 5 giây để hoàn tất vòng lặp cuối.
  Mỗi người dùng ảo gửi một yêu cầu rồi chờ 250 ms trước lượt tiếp theo.
- **Phạm vi** — Kịch bản luân phiên giữa hai tài khoản và ba cách gọi `GET /api/tasks` gồm
  xem tất cả, lọc `pending` và lọc `completed`. Mỗi phản hồi cần có mã HTTP 200,
  đúng số lượng, ID và trạng thái công việc so với dữ liệu lúc bắt đầu.
- **Tiêu chí do nhóm chọn** — Mỗi đợt phải có yêu cầu phát sinh, không có lỗi HTTP,
  p95 dưới 500 ms và tất cả kiểm tra nội dung phải đạt.

## Cách đọc kết quả

Thông lượng trong bảng bằng số yêu cầu chia cho 20 giây của từng đợt. Tốc độ chung
do k6 in ở cuối báo cáo còn tính cả thời gian chuẩn bị, thời gian giữa các đợt và
các yêu cầu đăng nhập.

Log ứng dụng ghi nhận 2.765 lần đọc danh sách và 2 lần đăng nhập thành công. Tổng cộng
2.767 yêu cầu, khớp với k6 khi tính cả bốn yêu cầu chuẩn bị.

## Chạy k6 bằng Docker Compose

Khởi động ứng dụng và [tạo dữ liệu mẫu](./operations.md#tạo-dữ-liệu-mẫu).
Cả hai tài khoản mẫu cần đăng nhập được bằng `SEED_PASSWORD` và mỗi tài khoản cần có
ít nhất một công việc. Giữ nguyên dữ liệu trong lúc đo.

```sh
docker compose run --rm --no-deps -T k6
```

Lệnh này chạy k6 trong mạng Docker nội bộ. Kết quả hiển thị trong Terminal sau khoảng
75 giây, sau đó Docker tự xóa container k6. Lệnh khởi động ứng dụng hằng ngày bỏ qua k6.
