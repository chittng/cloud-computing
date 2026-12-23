# Kết quả kiểm thử

## Migration và dữ liệu mẫu trên máy cá nhân

Ngày 23/12/2026, nhóm kiểm tra phiên bản `b5652f7` bằng Docker Compose trên OrbStack,
với MySQL 8.4.13 và volume đã có dữ liệu. Các kết quả dưới đây chỉ áp dụng cho môi trường
local. Nhóm cần kiểm tra lại trên AWS khi triển khai.

### Cơ sở dữ liệu

TypeORM xác nhận cả ba [migration](../apps/api/src/database/migrations/) đã được áp dụng.

- `InitialSchema1793577600000` tạo bảng `users` và `tasks`. Đã kiểm tra ràng buộc email duy nhất,
  khóa ngoại từ công việc tới chủ sở hữu và ràng buộc trạng thái.
- `UnicodeCollation1793836800000` đặt collation mặc định thành `utf8mb4_unicode_ci`.
  Cột `tasks.status` dùng `utf8mb4_bin`.
- `RenamePassword1793836860000` đổi tên cột `users.password_hash` thành `users.password`.
  Mật khẩu của cả hai tài khoản mẫu đều được lưu dưới dạng bản băm bcrypt.

Khi chạy lại migration, TypeORM không tìm thấy thay đổi nào cần áp dụng.

### Tài khoản và công việc mẫu

Lần chạy [seed](../apps/api/src/database/seed.ts) đầu tiên thêm hai tài khoản và hai công việc.
Dữ liệu có từ trước vẫn nguyên vẹn. Sau lần chạy thứ hai, toàn bộ bản ghi trong hai bảng
giữ nguyên, kể cả ID và bản băm mật khẩu.

| Tài khoản                 | Đăng nhập | Chưa hoàn thành | Đã hoàn thành | Xem công việc của người kia |
| ------------------------- | --------- | --------------- | ------------- | --------------------------- |
| `alice.seed@example.test` | HTTP 200  | 1               | 0             | HTTP 404                    |
| `bob.seed@example.test`   | HTTP 200  | 0               | 1             | HTTP 404                    |

### Cách kiểm tra lại

Với ứng dụng [đang chạy bằng Docker Compose](../README.md), kiểm tra ba dòng có dấu
`[X]` rồi chạy lệnh tạo dữ liệu mẫu hai lần.

```sh
docker compose exec app node node_modules/typeorm/cli.js migration:show -d dist/database/data-source.js
docker compose exec app node dist/database/seed.js
docker compose exec app node dist/database/seed.js
```

Đăng nhập lần lượt bằng hai email trên với mật khẩu `SEED_PASSWORD` lúc tạo tài khoản.
Đối chiếu hai bộ lọc trạng thái với bảng kết quả. Dùng [API công việc](./api.md) để
kiểm tra quyền truy cập bằng ID công việc của tài khoản còn lại.

Nếu đã sửa hoặc xóa công việc mẫu, số lượng có thể khác bảng trên. Lệnh seed bỏ qua
tài khoản đã có, kể cả khi tài khoản đó không còn công việc.
