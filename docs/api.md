# API và xác thực

Khi chạy bằng Docker Compose, địa chỉ mặc định là `http://localhost:3000`.
Gửi dữ liệu dạng JSON với header `Content-Type: application/json`.

## Tài khoản

| Phương thức | Đường dẫn            | Chức năng                                                                |
| ----------- | -------------------- | ------------------------------------------------------------------------ |
| POST        | `/api/auth/register` | Tạo tài khoản bằng email và mật khẩu, có thể thêm `displayName`          |
| POST        | `/api/auth/login`    | Trả về `accessToken`, `expiresIn` tính bằng giây và thông tin người dùng |

Mật khẩu đăng ký phải dài từ 8 đến 72 byte UTF-8. Khi đăng nhập, API cũng từ chối mật khẩu
vượt quá 72 byte. Máy chủ dùng bcrypt để băm mật khẩu.

Sau khi đăng nhập, gửi JWT trong header `Authorization: Bearer <accessToken>` khi gọi các
API công việc. API trả về HTTP 401 nếu token thiếu, sai định dạng, hết hạn hoặc tài khoản
tương ứng đã bị xóa.

## Công việc

Mỗi tài khoản chỉ truy cập được công việc của mình. Máy chủ xác định chủ sở hữu từ JWT.
Nếu gửi thêm `userId` khi tạo hoặc sửa công việc, API trả về HTTP 400. Khi xem, sửa hoặc
xóa công việc của người khác, API trả về HTTP 404.

| Phương thức | Đường dẫn        | Chức năng                                                           |
| ----------- | ---------------- | ------------------------------------------------------------------- |
| GET         | `/api/tasks`     | Liệt kê công việc theo hạn tăng dần, công việc chưa có hạn xếp cuối |
| POST        | `/api/tasks`     | Tạo công việc với `title` bắt buộc                                  |
| GET         | `/api/tasks/:id` | Xem một công việc                                                   |
| PATCH       | `/api/tasks/:id` | Cập nhật `title`, `description`, `dueDate` hoặc `status`            |
| DELETE      | `/api/tasks/:id` | Xóa công việc                                                       |

Dùng `GET /api/tasks?status=pending` để xem công việc chưa hoàn thành hoặc
`GET /api/tasks?status=completed` để xem công việc đã hoàn thành.
Ngày hết hạn có dạng `YYYY-MM-DD`. Khi cập nhật, bỏ qua trường cần giữ nguyên.
Gửi `null` để xóa mô tả hoặc hạn hoàn thành. Trường `title` và `status` không nhận `null`.

Máy chủ kiểm tra dữ liệu theo [DTO tài khoản](../apps/api/src/auth/dto/) và
[DTO công việc](../apps/api/src/tasks/dto/). Lỗi xác thực dữ liệu có dạng
`{ statusCode, message, error }`.

## Trạng thái dịch vụ

`GET /health` không yêu cầu đăng nhập. Khi ứng dụng đang chạy, endpoint trả về
HTTP 200 nếu MySQL phản hồi và HTTP 503 nếu kiểm tra kết nối thất bại.
