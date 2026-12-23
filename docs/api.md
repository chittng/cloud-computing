# API và xác thực

Khi chạy bằng Docker Compose, địa chỉ mặc định là `http://localhost:3000`.
Gửi dữ liệu dạng JSON với header `Content-Type: application/json`.

## Tài khoản

| Phương thức | Đường dẫn            | Chức năng                                                                |
| ----------- | -------------------- | ------------------------------------------------------------------------ |
| POST        | `/api/auth/register` | Tạo tài khoản bằng email và mật khẩu, có thể thêm `displayName`          |
| POST        | `/api/auth/login`    | Trả về `accessToken`, `expiresIn` tính bằng giây và thông tin người dùng |

Máy chủ dùng bcrypt để băm mật khẩu. Sau khi đăng nhập, gửi JWT trong header
`Authorization: Bearer <accessToken>` khi gọi các API công việc.

## Công việc

Mỗi tài khoản chỉ truy cập được công việc của mình.

| Phương thức | Đường dẫn        | Chức năng                                                           |
| ----------- | ---------------- | ------------------------------------------------------------------- |
| GET         | `/api/tasks`     | Liệt kê công việc theo hạn tăng dần, công việc chưa có hạn xếp cuối |
| POST        | `/api/tasks`     | Tạo công việc với `title` bắt buộc                                  |
| GET         | `/api/tasks/:id` | Xem một công việc                                                   |
| PATCH       | `/api/tasks/:id` | Cập nhật `title`, `description`, `dueDate` hoặc `status`            |
| DELETE      | `/api/tasks/:id` | Xóa công việc                                                       |

Dùng `GET /api/tasks?status=pending` để xem công việc chưa hoàn thành hoặc
`GET /api/tasks?status=completed` để xem công việc đã hoàn thành.
Ngày hết hạn có dạng `YYYY-MM-DD`.

Máy chủ kiểm tra dữ liệu theo [DTO tài khoản](../apps/api/src/auth/dto/) và
[DTO công việc](../apps/api/src/tasks/dto/). Lỗi xác thực dữ liệu có dạng
`{ statusCode, message, error }`.

## Trạng thái dịch vụ

`GET /health` không yêu cầu đăng nhập. Khi ứng dụng đang chạy, endpoint trả về
HTTP 200 nếu MySQL phản hồi và HTTP 503 nếu kiểm tra kết nối thất bại.
