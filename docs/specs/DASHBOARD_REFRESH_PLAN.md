# Làm mới card và biểu đồ Tổng quan — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đổi hàng card, card doanh thu, thêm biểu đồ Truy cập & xem sách và link card theo spec đã duyệt 04/12.

**Architecture:** Mở rộng `GET /api/v1/admin/dashboard` (thêm `books`, thay `visitSeries` bằng
`trafficSeries`), viết lại `shortMoney`, thêm component `TrafficChart` (Chart.js cột + đường),
dựng lại template `dashboard-page` theo bố cục hướng 1. Không thêm dependency.

**Tech Stack:** Spring Boot 4 + Spring JDBC + PostgreSQL (backend), Angular 21 + Chart.js 4.6.2 + Vitest (frontend).

**Spec:** [DASHBOARD_REFRESH.md](DASHBOARD_REFRESH.md) trên nền [DASHBOARD.md](../product/DASHBOARD.md).

## Global Constraints

- Giờ `Asia/Ho_Chi_Minh` cho mọi mốc ngày; đơn/khách/sách trong Thùng rác (`deleted_at`) không tính.
- Dashboard chỉ OWNER (kiểm ở service, `OrderMutations.requireOwner(actor,false)`); STAFF vẫn thấy `Overview`.
- Mọi số trong **một** response; không endpoint mới; không dependency mới (icon là SVG nội tuyến).
- `chart-setup.ts` là nơi duy nhất import runtime `chart.js`; chart chỉ tạo ở trình duyệt qua token `CREATE_CHART`; tắt animation khi `prefers-reduced-motion`; mỗi biểu đồ có bảng số ẩn.
- Màu: dữ liệu `#257DE0`, đường xem sách `#F79009`, kỳ trước `#C4C9D2`, lưới `#EAECF0`, chữ phụ `#667085`; tăng `#ECFDF3`/`#067647` ▲, giảm `#FEF3F2`/`#B42318` ▼; không dùng `#9B1C28` trong vùng nội dung.
- Card nền: truy cập `#EFF6FF`/`#D1E9FF`, mã sách `#F4F3FF`/`#E4E1FF`, khách `#F0FDF9`/`#CCFBEF`, đơn `#FEF6EE`/`#FDEAD7`.
- Ô %: làm tròn số nguyên, `▲`/`▼`, kỳ trước 0 → `—` (hàm `percentChange` hiện có).
- Viết gọn tiền theo bảng spec §5; số đếm giữ `Intl.NumberFormat('vi-VN')`.
- Commit kiểu conventional, **không** trailer Co-Authored-By/attribution. Không push, không merge.
- Backend test cần PostgreSQL: `me_may_test` local lệch checksum V21, dùng PostgreSQL tạm ở 127.0.0.1:55433 như [DASHBOARD_VERIFICATION](../verification/DASHBOARD_VERIFICATION.md), dừng sau khi chạy, không in credential.

## Review Focus

1. Doanh thu ≥ 1 tỷ (ví dụ `12.345.000.000`) trong cột số 180px: phải không tràn/không xuống dòng xấu (Task 4, test chuỗi `12tỷ3` + kiểm trình duyệt).
2. Làm tròn đẩy bậc: `999.600 → 1tr`, `999.960.000 → 1tỷ`, `9.960.000 → 10tr` (Task 2).
3. Kỳ > 92 ngày: chuỗi traffic gộp tuần đúng như doanh thu, nhãn tooltip "Tuần từ …" (Task 1, Task 3).
4. Bấm card Lượt truy cập khi URL là `?ky=tuy-chon&tu=…&den=…`: cuộn tới biểu đồ, kỳ giữ nguyên (Task 4).
5. Sách Xuất bản nhưng hết hàng, hoặc còn hàng nhưng Lưu trữ, hoặc trong Thùng rác: không tính vào mã đang bán (Task 1).

---

### Task 1: Backend — mã sách đang bán và chuỗi truy cập/xem sách

**Files:**
- Modify: `code/backend/src/main/java/vn/memay/dashboard/DashboardDtos.java`
- Modify: `code/backend/src/main/java/vn/memay/dashboard/DashboardService.java`
- Test: `code/backend/src/test/java/vn/memay/dashboard/DashboardServiceTest.java`

**Interfaces — Produces (JSON field names Task 3/4 dùng):**
- `record Books(long selling, long added, long addedPrevious)`; field `books` trong `Dashboard`.
- `record TrafficPoint(LocalDate date, long visits, long bookViews)`; field `trafficSeries` (List) **thay** `visitSeries`. Thứ tự field trong `Dashboard`: giữ cũ, `books` đặt sau `visits`, `trafficSeries` đúng chỗ `visitSeries`.

- [ ] **Step 1: Viết test lỗi** trong `DashboardServiceTest`:
  - `booksSellingCountsPublishedAvailableOnly`: tạo 5 sách — PUBLISHED+AVAILABLE, PUBLISHED+SOLD, ARCHIVED+AVAILABLE, PUBLISHED+AVAILABLE nhưng `deleted_at` có giá trị, PUBLISHED+AVAILABLE thứ hai → `books.selling == 2`.
  - `booksAddedCountsCreatedInPeriodAndPrevious`: `book_copy.created_at` ở 2026-11-30T17:30Z (= 01/12 giờ VN, trong kỳ 01–03/12), 2026-11-30T16:30Z (= 30/11 VN, kỳ trước), một sách tạo trong kỳ nhưng trong Thùng rác → `added == 1`, `addedPrevious == 1`.
  - `trafficSeriesSumsVisitsAndBookViewsPerDay`: `site_visit_daily` 01/12=5, 02/12=3; `book_view_daily` 01/12 hai sách 4+6, 03/12 một sách 2; kỳ 01–03/12 → `[(01/12,5,10),(02/12,3,0),(03/12,0,2)]`.
  - `trafficSeriesBucketsWeeklyForLongPeriods`: kỳ 120 ngày → điểm đầu có `date` là thứ Hai, tổng visits/bookViews của các ô bằng tổng dữ liệu đã chèn.
- [ ] **Step 2: Chạy, xác nhận FAIL** — `./mvnw -B -ntp -Dtest=DashboardServiceTest test` (trong `code/backend`, DB tạm): lỗi biên dịch/thiếu `books`, `trafficSeries`.
- [ ] **Step 3: Cài đặt** — trong `DashboardService.load`: `selling` = `count(*) from book_copy b join listing l on l.book_copy_id=b.id where l.publication_status='PUBLISHED' and b.availability='AVAILABLE' and b.deleted_at is null`; `added(from,to)` = `count(*) from book_copy where deleted_at is null and created_at >= start(from) and created_at < end(to)`; `bookViewsByDay(from,to)` = `select day, sum(views) from book_view_daily where day between ? and ? group by day`; `trafficSeries` dùng `buckets(...)` hiện có cho cả hai map của kỳ này rồi ghép theo key. Bỏ chuỗi truy cập kỳ trước; giữ `Metric visits` và `countingSince`.
- [ ] **Step 4: Chạy lại** test trên + `DashboardAccessTest` → PASS. Rồi `./mvnw -B -ntp verify` → BUILD SUCCESS.
- [ ] **Step 5: Commit** `feat(dashboard): selling book codes and traffic series in dashboard api`

### Task 2: Frontend — viết gọn số tiền

**Files:**
- Modify: `code/frontend/src/app/features/admin/dashboard/chart-options.ts` (`shortMoney`)
- Test: `code/frontend/src/app/features/admin/dashboard/chart-options.spec.ts` (tạo mới)

**Interfaces — Produces:** `shortMoney(value: number): string` (giữ tên, Task 3/4 dùng cho trục và cột số).

- [ ] **Step 1: Test lỗi** `shortMoney follows the spec table`: `0→'0đ'`, `500→'500đ'`, `850000→'850k'`, `1500→'2k'`, `999600→'1tr'`, `8410000→'8tr4'`, `8000000→'8tr'`, `80450000→'80tr5'`, `9960000→'10tr'`, `125000000→'125tr'`, `999960000→'1tỷ'`, `1230000000→'1tỷ2'`, `12345000000→'12tỷ3'`.
- [ ] **Step 2: Chạy** `npx ng test --include=src/app/features/admin/dashboard/chart-options.spec.ts` (trong `code/frontend`) → FAIL.
- [ ] **Step 3: Cài đặt** — làm tròn theo bậc (nghìn / 100 nghìn / 100 triệu) bằng số nguyên, nếu kết quả chạm bậc trên thì chuyển bậc; phần lẻ một chữ số viết liền sau đơn vị, bỏ khi là 0. Sửa assertion trục cũ trong `charts.spec.ts` (`'1,2tr'` → `'1tr2'`).
- [ ] **Step 4: Chạy** spec mới + `charts.spec.ts` → PASS.
- [ ] **Step 5: Commit** `feat(dashboard): compact money format 8tr4 / 1tỷ2`

### Task 3: Frontend — models và biểu đồ Truy cập & xem sách

**Files:**
- Modify: `dashboard-models.ts`, `chart-options.ts` (thêm hằng `ORANGE = '#F79009'` nếu chưa có)
- Create: `code/frontend/src/app/features/admin/dashboard/traffic-chart.ts`
- Delete: `visit-sparkline.ts` (và test sparkline trong `charts.spec.ts`)
- Modify: `dashboard-page.ts`/`.html` chỉ ở mức thay `<app-visit-sparkline>` bằng `<app-traffic-chart>` để build xanh (bố cục làm ở Task 4)
- Test: `charts.spec.ts`

**Interfaces:**
- Consumes: JSON Task 1 — `books: { selling; added; addedPrevious }`, `trafficSeries: { date; visits; bookViews }[]`, bỏ `visitSeries`.
- Produces: `TrafficPoint`, `Books` trong models; `<app-traffic-chart [points]="TrafficPoint[]" [weekly]="boolean" />`.

- [ ] **Step 1: Test lỗi** trong `charts.spec.ts` (dùng `CREATE_CHART` giả như các test hiện có):
  - `traffic config: blue visit bars and orange monotone book-view line on one y axis` — dataset 0 `type:'bar'` màu `#257DE0` label `'Lượt truy cập'`, dataset 1 `type:'line'` màu `#F79009`, `cubicInterpolationMode:'monotone'`, label `'Lượt xem sách'`; `options.scales` chỉ có `x`, `y`; legend hiển thị.
  - `traffic renders a hidden table` — mỗi điểm một hàng: ngày, lượt truy cập, lượt xem sách.
  - `weekly traffic labels the tooltip by week` — tiêu đề tooltip bắt đầu `'Tuần từ '`.
- [ ] **Step 2: Chạy** `npx ng test --include=src/app/features/admin/dashboard/charts.spec.ts` → FAIL.
- [ ] **Step 3: Cài đặt** `TrafficChart` theo mẫu `revenue-chart.ts` (afterNextRender, destroy, update khi input đổi, reduced motion, crosshair dùng lại nếu tách được không tốn). Đăng ký `Legend` trong `chart-setup.ts`.
- [ ] **Step 4: Chạy** toàn bộ `npm test` + `npm run build` → PASS.
- [ ] **Step 5: Commit** `feat(dashboard): traffic chart for visits and book views`

### Task 4: Frontend — hàng card A, card doanh thu, bố cục hướng 1, link card

**Files:**
- Modify: `dashboard-page.ts`, `dashboard-page.html`, `dashboard-page.scss`, `revenue-chart.ts` (nếu cần cho cột số bên trái)
- Test: `dashboard-page.spec.ts`

**Interfaces — Consumes:** `shortMoney` (Task 2), `Books`/`TrafficPoint`/`<app-traffic-chart>` (Task 3), `percentChange` hiện có.

- [ ] **Step 1: Test lỗi** trong `dashboard-page.spec.ts` (sửa test "three KPI tiles" cũ):
  - `shows four cards in order` — `data-tile` lần lượt `visits`, `books`, `customers`, `orders`; card books hiện `count(selling)`, ô % tính từ `{value: added, previous: addedPrevious}`, dòng `+N mã mới trong kỳ`.
  - `cards link to their pages` — books `href` kết thúc `/admin/sach`, customers `/admin/customers`, orders `/admin/orders`; không có query string.
  - `visits card scrolls to the traffic chart and keeps the period` — với URL `?ky=tuy-chon&tu=2026-11-01&den=2026-11-15`, link visits có fragment `truy-cap` và giữ `ky`, `tu`, `den`; phần tử `#truy-cap` tồn tại.
  - `revenue card shows the compact total with the full amount for assistive tech` — `8410000` → text `8tr4`, `title`/tên trợ năng chứa `8.410.000`; dòng `so với 6tr2 kỳ trước`; khi `previous=0` không có dòng "so với" và ô % là `—`; dòng `Hôm nay 0đ`; khối số là link `/admin/orders`.
  - `layout order` — thứ tự `data-tile`: revenue-chart, weekday, traffic, top-viewed, top-selling; không còn tile sparkline.
  - Giữ các test cũ: lỗi + Thử lại ở mọi ô (thêm `books`, `traffic`), skeleton, countingSince.
- [ ] **Step 2: Chạy** `npx ng test --include=src/app/features/admin/dashboard/dashboard-page.spec.ts` → FAIL.
- [ ] **Step 3: Cài đặt** theo spec §3–§4: card là `<a>` có viền focus, hover nổi nhẹ + `↗` (tắt dịch chuyển khi reduced motion), icon SVG `aria-hidden`; card doanh thu lưới `180px 1fr` (dưới ~900px xếp dọc); bố cục ≥1200px: 4 card / revenue 2/3 + weekday 1/3 / traffic 2/3 (`id="truy-cap"`) + top-viewed 1/3 / top-selling cả hàng (hiện thêm các cột mã, tên, nhãn Sách ngoài, số cuốn, doanh thu đủ số); 768–1199px card 2 cột, các hàng biểu đồ xếp dọc. Link visits dùng `routerLink` `[]` + `fragment="truy-cap"` + `queryParamsHandling="preserve"`.
- [ ] **Step 4: Chạy** `npm test` + `npm run build` → PASS; ghi kích thước chunk dashboard (raw/transfer) vào report.
- [ ] **Step 5: Commit** `feat(admin): refreshed dashboard cards, revenue card and layout`

### Task 5: Kiểm trình duyệt, tài liệu, dọn spec

**Files:** `docs/product/DASHBOARD.md`, `docs/verification/DASHBOARD_VERIFICATION.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`, xóa `docs/specs/DASHBOARD_REFRESH.md` và file plan này.

- [ ] **Step 1:** (controller) Trình duyệt thật 1440px và ~1024px với OWNER local: 4 card đúng màu/số, rê chuột + Tab qua card, card visits cuộn và giữ kỳ, tooltip hai biểu đồ, kỳ 6 tháng (gộp tuần), số doanh thu ≥ 1 tỷ không tràn (giả lập bằng JS nếu dữ liệu local nhỏ), console sạch.
- [ ] **Step 2:** Gộp spec vào `DASHBOARD.md` (mục 3, 4, 6, 7, 10; giữ ≤ 400 dòng), bằng chứng vào DASHBOARD_VERIFICATION, một checkpoint DEV_LOG, cập nhật PROGRESS; gỡ "Đang mở" ở README; xóa spec + plan; kiểm link local.
- [ ] **Step 3:** `./mvnw -B -ntp verify` (DB tạm), `npm test`, `npm run build`, `npm run build:workers` → xanh.
- [ ] **Step 4: Commit** `docs(dashboard): fold refresh into product contract`
