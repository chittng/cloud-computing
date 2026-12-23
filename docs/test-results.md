# Kết quả kiểm thử

Xem thêm [kết quả kiểm thử tải API bằng k6](./load-test.md).

## Sao lưu và khôi phục MySQL trên OrbStack

**Đạt ngày 23/12/2026 với MySQL 8.4.13.** Nhóm chạy [script sao lưu](../scripts/mysql.sh)
trên database ứng dụng và khôi phục vào dự án Compose riêng `cc-restore-20261223025505-10625`.
MySQL của bản phục hồi dùng volume riêng và cổng `127.0.0.1:32770`.

| Nội dung kiểm tra | Bản gốc | Bản khôi phục | Đối chiếu            |
| ----------------- | ------- | ------------- | -------------------- |
| Tài khoản         | 3       | 3             | Khớp toàn bộ bản ghi |
| Công việc         | 2       | 2             | Khớp toàn bộ bản ghi |
| Migration         | 3       | 3             | Khớp toàn bộ bản ghi |
| Cột của ba bảng   | 17      | 17            | Khớp định nghĩa      |
| Ràng buộc         | 8       | 8             | Khớp tên và loại     |

Script xuất lại SQL từ bản khôi phục, sắp xếp dữ liệu theo khóa chính và so sánh với
bản đã lưu. Khi so sánh định nghĩa cột, script bỏ qua phần khai báo `CHARACTER SET utf8mb4`
dư thừa trước `COLLATE utf8mb4_...`. Các dòng dữ liệu được so sánh nguyên vẹn.
Nhóm cũng truy vấn trực tiếp hai database để đối chiếu bản ghi, cột, chỉ mục và ràng buộc.

Lệnh `verify` đã khôi phục thành công lần nữa và tự dọn môi trường tạm. Các trường hợp
tệp rỗng, sai định dạng gzip, bị cắt ngắn và nội dung giải nén rỗng đều bị từ chối
trước khi tạo container. Xem [cách chạy lại](./operations.md#sao-lưu-và-khôi-phục-mysql).

## T4 — Dữ liệu sau khi tạo lại container

**Đạt trên OrbStack ngày 23/12/2026, phiên bản `9081c7f`.** Cả ba container được tạo lại
và MySQL tiếp tục dùng volume `cloud-computing_mysql_data` tại `/var/lib/mysql`.
Nhóm cần chạy lại T4 trên AWS sau khi triển khai.

| Nội dung                           | Trước          | Sau            |
| ---------------------------------- | -------------- | -------------- |
| ID container ứng dụng              | `3355758b7140` | `70503bd4ebf8` |
| ID container MySQL                 | `549b617e3c81` | `be65509be9ff` |
| ID container migration             | `5556e2783a61` | `c77edecfea30` |
| Tài khoản / công việc / migration  | 3 / 2 / 3      | 3 / 2 / 3      |
| Công việc hiển thị cho Alice / Bob | 1 / 1          | 1 / 1          |
| Trang chủ và `/health`             | HTTP 200       | HTTP 200       |

Nhóm sắp xếp toàn bộ bản ghi của từng bảng theo ID, tính SHA-256 trên dữ liệu JSON
và đối chiếu hai lần đo. Kết quả trùng khớp cho cả `users`, `tasks` và `migrations`.
Cả hai tài khoản mẫu đều đăng nhập được và nhận lại đúng danh sách công việc qua API.
Trong quá trình kiểm tra, nhóm không chạy lại seed.

Để kiểm tra nhanh trên máy cá nhân, ghi lại danh sách công việc và ID các container
trước khi chạy lệnh tạo lại. Ứng dụng sẽ tạm ngắt trong lúc khởi động.

```sh
docker compose ps -a
docker compose up -d --force-recreate --wait --wait-timeout 180
docker compose ps -a
curl -fsS http://localhost:3000/health
```

Đăng nhập lại và đối chiếu danh sách công việc. Giữ nguyên volume MySQL trong suốt bài kiểm tra.

## Kiểm tra mã nguồn và kiểm thử tự động

Ngày 23/12/2026, nhóm kiểm tra phiên bản `2406e03` trong Docker trên OrbStack với Node.js
`24.22.1` và pnpm `12.16.1`. Môi trường kiểm thử dùng đủ 112 tệp Git theo dõi, gồm mã nguồn,
cấu hình và các tệp kiểm thử mà image production loại bỏ.

| Kiểm tra             | Lệnh trong Docker                                      | Kết quả                   |
| -------------------- | ------------------------------------------------------ | ------------------------- |
| Định dạng            | `pnpm format:check`                                    | 106 tệp đúng định dạng    |
| Lint                 | `pnpm lint`                                            | 85 tệp, 0 lỗi, 0 cảnh báo |
| TypeScript API       | `pnpm --filter @cloud-computing/api exec tsc --noEmit` | Đạt                       |
| TypeScript giao diện | `pnpm typecheck:web`                                   | Đạt                       |
| Unit test API        | `pnpm test`                                            | 20/20 đạt                 |
| Kiểm thử giao diện   | `pnpm test`                                            | 18/18 đạt                 |

Một lần chạy `pnpm test` kiểm tra cả hai ứng dụng. Các ca API bao gồm xác thực, cấu hình
và ghi log HTTP. Giao diện có 10 ca kiểm tra đăng ký, đăng nhập và phiên người dùng, cùng
8 ca kiểm tra quản lý công việc. Các ca giao diện dùng jsdom và API giả lập. Bộ kiểm thử
E2E với MySQL chạy riêng bằng `pnpm test:e2e`.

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
