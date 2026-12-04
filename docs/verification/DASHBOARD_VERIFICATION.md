# Kiểm chứng dashboard Tổng quan — 03/12/2026

Contract: [thiết kế dashboard](../product/DASHBOARD.md). Branch `claude/admin-dashboard`
(từ `dev`, chưa push, chưa deploy). Bằng chứng local, dữ liệu `me_may_dev` của owner;
không phải nghiệm thu live.

## Môi trường

- Backend: `mvnw verify` chạy trên PostgreSQL 18.6 dùng một lần ở 127.0.0.1:55433 (đã dừng),
  vì `me_may_test` local lệch checksum Flyway ở V21 (lỗi môi trường có từ trước, ngoài phạm vi).
- Browser: backend local `:18080` trên `me_may_dev` (Flyway áp V44 "dashboard metrics" đạt),
  `ng serve` `:4213` với SSR origin `MEMAY_API_ORIGIN=http://127.0.0.1:18080`, Chrome 1440px.

## Kiểm tra tự động

| Lệnh (thư mục) | Kết quả |
|---|---|
| `mvnw -B -ntp verify` (`code/backend`, DB tạm như trên) | BUILD SUCCESS, 576 test, 0 lỗi, 3 skipped |
| `npm test` (`code/frontend`) | 90 file, 807 test đạt |
| `npm run build`, `npm run build:workers` | Đạt |

Phủ chính: doanh thu khi hoàn tất/hoàn đơn/mở lại/Thùng rác, ranh giới 0h giờ VN, kỳ trước cùng
số ngày, đơn Hủy không tính, gộp Sách ngoài theo tên, STAFF/anonymous bị chặn, endpoint đếm
(tăng đúng, bỏ qua sách Ẩn/không tồn tại, rate limit), lọc bot ở Worker, chỉ gửi tín hiệu ở
trình duyệt ngoài admin.

Các tình huống trọng tâm đã có test: đơn Hoàn tất rồi Hoàn đơn/Mở lại/vào Thùng rác biến
khỏi doanh thu, khách đã mua và top bán chạy; đơn hoàn tất 23:30 giờ VN thuộc đúng ngày VN;
"Tháng này" ngày 31/3 so với 1-28/2; `localStorage` bị chặn thì beacon không ném lỗi và mỗi lần
tải gửi tối đa một visit; đơn Hoàn tất chưa có `shipping_fee` vẫn tính doanh thu.

## Kiểm bằng trình duyệt (03/12)

- Trang public `/`: gửi `POST /api/v1/metrics/visit` → 204, một lần. `/sach/mm-000003`: gửi
  `POST /api/v1/metrics/book-views/MM-000003` → 204.
- OWNER `/admin` (≥1200px) hiện bố cục B: dải việc cần xử lý, 3 thẻ số, biểu đồ doanh thu có
  tooltip "Kỳ này/Kỳ trước" và đường dọc theo chuột, sparkline lượt truy cập, cột ngày bán
  đông nhất, Bán chạy và Được xem nhiều cạnh nhau. Console sạch.
- Đổi kỳ sang 30 ngày: URL thành `?ky=30-ngay`, mọi ô cập nhật.
- Đối chiếu doanh thu 04/11–03/12/2026 = 645.000đ, bằng tổng `orderTotal` của 4 đơn COMPLETED
  từ `GET /api/v1/admin/orders?group=COMPLETED&completedFrom=2026-11-04&completedTo=2026-12-03`.
- QA thấy 5 lỗi bố cục (hàng dưới chỉ 1/3 chiều rộng, hàng chật, thiếu đường dọc, đường cong
  vọt quá, biểu đồ không lấp đầy thẻ); đã sửa ở 0dcbb78 và xem lại bằng mắt.
- **Chưa kiểm**: màn STAFF trên trình duyệt (chỉ có unit test), chiều rộng < 1200px, chạy trên
  Workers (`npm run dev:workers`), và smoke trên môi trường thật.

## Hiệu năng

- `DashboardService.load` cho 366 ngày với 3000 đơn Hoàn tất / 6000 dòng ≈ 35 ms (ấm); test
  khẳng định < 2 s (mục tiêu thiết kế 500 ms). Index `order_completed_revenue` (V44) phục vụ truy vấn theo `completed_at`.
- Chunk `dashboard-page` (build browser): trước 16,60 kB raw / 5,12 kB transfer; sau thêm
  `chart.js@4.6.2` 198,17 kB raw / 60,08 kB transfer. Initial bundle không đổi cấu trúc
  (387,57 kB / 107,02 kB); public không tải Chart.js.

## Tiêu chí thiết kế đã đạt

- Số khớp tổng "Tổng đơn" tab Hoàn tất; STAFF không thấy tiền; không lưu IP hay dữ liệu người xem.
- Tín hiệu đếm không chặn trang public; lỗi bị bỏ qua im lặng.
- Một dependency mới (`chart.js`), chỉ nằm trong chunk admin.

Rollout: [V44 và smoke](../runbooks/ROLLOUT_CHECKS.md#dashboard-tổng-quan-và-số-đếm-0312-v44).

## Làm mới 04/12

Contract: [DASHBOARD](../product/DASHBOARD.md) mục 3, 4, 5.8, 5.9, 6. Branch `claude/dashboard-refresh`
(từ `dev` @ b287a1d), commit `44e5b1c` (backend `books`, `trafficSeries`), `1106ae1` (số tiền viết gọn),
`0739def` (biểu đồ Truy cập & xem sách), `6778602` và `62a8cc7` (card, bố cục, link card, vòng sửa).
Chưa push, chưa deploy.

### Kiểm tra tự động

| Lệnh (thư mục) | Kết quả |
|---|---|
| `mvnw -B -ntp verify` (`code/backend`, PostgreSQL 18 dùng một lần ở 127.0.0.1:55433, đã xóa) | BUILD SUCCESS, 580 test, 0 lỗi, 3 skipped |
| `npm test` (`code/frontend`) | 91 file, 815 test đạt (lần đầu chạy song song với Maven có 1 test `how-to-buy-dialog` rớt do tải máy, không liên quan; chạy lại riêng đạt) |
| `npm run build`, `npm run build:workers` | Đạt |

Test mới: lượt xem sách theo ngày/tuần và mã đang bán/mã mới (ranh giới 0h giờ VN, kỳ bắt
đầu ngày 1 so cùng số ngày đầu tháng trước); bảng viết gọn mục 5.8 (gồm `999.600 → 1tr`);
card đúng thứ tự, màu, đích link; biểu đồ mới có legend, bảng ẩn và tooltip.

### Trình duyệt thật (controller, `me_may_dev`, OWNER local)

- 1440px: hàng card Lượt truy cập, Mã sách đang bán, Khách, Đơn hàng; rồi Tổng doanh thu 2/3 +
  Ngày bán đông nhất; Truy cập & xem sách 2/3 + Được xem nhiều; Bán chạy cả hàng. Màu card đúng
  kiểu A; rê chuột nổi nhẹ và hiện `↗`; Tab vào card có viền focus.
- Link: `/admin/sach`, `/admin/customers`, `/admin/orders`; card visits tới `/admin?ky=30-ngay#truy-cap`,
  cuộn và focus `#truy-cap`, giữ kỳ đang chọn. Khối số doanh thu tới `/admin/orders`.
- Tổng doanh thu hiện `645k`; kỳ trước bằng 0 nên dòng "so với" ẩn, ô % là `—`.
- Kỳ tùy chọn 01/06–04/12 (gộp tuần): tooltip "Tuần từ 30/11/2026"; legend và tooltip biểu đồ
  truy cập liệt kê Lượt truy cập trước Lượt xem sách (sửa sau QA, 62a8cc7).
- 1024px: card 2 cột, biểu đồ xếp dọc; 860px: tên sách ở Bán chạy 321–331px, không tràn.
- Console sạch (chỉ 401 trước khi đăng nhập).
- Số ≥ 1 tỷ ở 1440px: thay bằng JS tổng `999tỷ9`, cột 180px vừa khít (scrollWidth 180 =
  clientWidth 180), không tràn.
- **Chưa kiểm**: màn STAFF, Workers runtime, môi trường thật.

### Chunk dashboard (build browser)

Trước làm mới (`b287a1d`, `dev`): 200,41 kB raw / 60,61 kB transfer. Sau (`c068147`, đầu branch): 218,17 kB /
64,95 kB (+17,76 kB raw, +4,34 kB transfer; không thêm dependency, không đổi initial bundle).
