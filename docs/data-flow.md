# Dữ liệu của ứng dụng quản lý công việc

React chạy trong trình duyệt và gửi yêu cầu HTTP tới NestJS. NestJS xác thực người dùng,
kiểm tra dữ liệu đầu vào và dùng TypeORM để đọc hoặc ghi dữ liệu trong MySQL 8.4.
Trong bản production, NestJS cũng phục vụ các tệp giao diện React.

## Quan hệ giữa tài khoản và công việc

![Một tài khoản có thể có từ 0 đến nhiều công việc. Mỗi công việc thuộc đúng một tài khoản.](./diagrams/erd.svg)

Một tài khoản mới có thể chưa có công việc nào. Khi người dùng tạo công việc đầu tiên,
NestJS ghi ID của tài khoản vào `tasks.user_id`. Khóa ngoại này tham chiếu `users.id`.
Nếu một bản ghi trong `users` bị xóa, MySQL tự xóa các công việc liên quan theo
`ON DELETE CASCADE`.

- `users.email` là duy nhất. Khi đăng ký, NestJS lưu bản băm bcrypt vào `users.password`.
- `tasks.title` phải có nội dung. `tasks.status` mặc định là `pending` và chỉ nhận
  `pending` hoặc `completed`.
- `display_name`, `description` và `due_date` có thể nhận `NULL`. Hai bảng đều có ID tự tăng.

Sơ đồ mô tả hai bảng nghiệp vụ sau khi chạy các [migration](../apps/api/src/database/migrations/).
TypeORM dùng bảng riêng `migrations` để ghi lại những thay đổi cấu trúc đã áp dụng.

## Từ đăng nhập đến khi thấy công việc mới

![React đăng nhập, gửi yêu cầu tạo công việc kèm JWT và tải lại danh sách qua NestJS.](./diagrams/data-flow.svg)

Sơ đồ trên tập trung vào ba yêu cầu thành công và gộp các truy vấn MySQL của từng bước.

1. **Đăng nhập.** NestJS tìm tài khoản theo email và dùng bcrypt để đối chiếu mật khẩu.
   Khi thông tin khớp, API trả về JWT, thời hạn và thông tin tài khoản. React lưu phiên
   trong `sessionStorage` hoặc `localStorage` nếu người dùng chọn ghi nhớ đăng nhập.
2. **Tạo công việc.** React gửi dữ liệu công việc trong phần thân yêu cầu và JWT trong
   header `Authorization`. NestJS xác minh chữ ký, thời hạn và đối chiếu ID cùng email
   với bảng `users`. API lấy ID chủ sở hữu từ trường `sub` của JWT. Nếu trình duyệt tự
   gửi thêm `userId` trong dữ liệu công việc, API trả về HTTP 400.
3. **Cập nhật danh sách.** Sau khi thêm, sửa hoặc xóa thành công, React Query yêu cầu
   tải lại danh sách đang hiển thị. NestJS chỉ lấy công việc của tài khoản hiện tại,
   sắp theo hạn tăng dần và đưa công việc chưa có hạn xuống cuối. Khi người dùng đổi
   tab trạng thái, React lọc danh sách đã tải ngay trong trình duyệt.

Khi xem, sửa hoặc xóa một công việc cụ thể, NestJS kiểm tra cả ID công việc và ID chủ
sở hữu. Nếu ID thuộc về người khác, API trả về HTTP 404 như khi công việc không tồn tại.

## Đối chiếu với mã nguồn

- **React** — [Gửi yêu cầu HTTP](../apps/web/src/lib/api.ts), [lưu phiên](../apps/web/src/features/auth/session.ts) và [tải lại danh sách](../apps/web/src/features/tasks/queries.ts).
- **NestJS** — [Đăng nhập](../apps/api/src/auth/auth.service.ts), [kiểm tra JWT](../apps/api/src/auth/auth.guard.ts) và [xử lý công việc](../apps/api/src/tasks/tasks.service.ts).
- **API** — [Đường dẫn, dữ liệu đầu vào và mã phản hồi](./api.md).
