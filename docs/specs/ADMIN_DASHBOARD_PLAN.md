# Dashboard Tổng quan admin — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay trang chào `/admin` bằng dashboard bento (bản B) cho OWNER: doanh thu/khách/đơn theo kỳ, biểu đồ, top sách, nhắc việc, lượt truy cập và lượt xem sách tự đếm.

**Architecture:** Backend thêm module `vn.memay.dashboard` gồm một API đọc OWNER tổng hợp mọi ô và hai endpoint public tăng bảng đếm theo ngày (không lưu dữ liệu người xem). Worker lọc bot và chuyển IP chỉ cho endpoint đếm. Frontend có trang dashboard lazy trong admin, biểu đồ Chart.js vẽ phía trình duyệt, beacon đếm ở layout public và trang chi tiết sách.

**Tech Stack:** Spring Boot 4 + Spring JDBC + Flyway + PostgreSQL; Angular 21 SSR trên Cloudflare Workers; Vitest; `chart.js` (dependency mới duy nhất).

**Spec:** [ADMIN_DASHBOARD.md](ADMIN_DASHBOARD.md) — đọc kèm; mục 5 là quy tắc số liệu bắt buộc.

## Global Constraints

- Mọi ngày tính theo `Asia/Ho_Chi_Minh` (`OrderValidation.ZONE`); giờ lấy từ bean `Clock`.
- Đơn/khách có `deleted_at` không rỗng không tính ở bất kỳ ô nào.
- Doanh thu đơn = tổng `unit_price_vnd × quantity` − `discount_amount` + `coalesce(shipping_fee,0)`, đơn `status='COMPLETED'`, xếp theo ngày `completed_at`.
- Không lưu IP, cookie, mã thiết bị, user agent xuống database hay log.
- API dashboard: chỉ OWNER (STAFF 403, anonymous 401), kiểm cả ở security matcher lẫn service.
- Không dùng đỏ thương hiệu `#9B1C28` trong vùng nội dung dashboard. Dữ liệu `#257DE0`, kỳ trước/cột thường `#C4C9D2`, lưới `#EAECF0`, chữ phụ `#667085`, tăng `#ECFDF3`/`#067647` ▲, giảm `#FEF3F2`/`#B42318` ▼, dải nhắc việc `#FFFAEB`/viền `#FEDF89`/số `#B54708`.
- Tiền hiển thị đủ số `42.600.000đ`; kỳ trước bằng 0 thì hiện `—` thay vì %.
- Dependency mới duy nhất: `chart.js` (pin phiên bản chính xác, không wrapper Angular).
- Markdown dự án ≤ 400 dòng; commit lên branch `dev` hoặc branch phụ từ `dev`; không push `main`.

## Review Focus

1. Đơn Hoàn tất rồi bị Hoàn đơn / Mở lại / vào Thùng rác → biến khỏi doanh thu, khách đã mua, top bán chạy của ngày cũ (Task 3).
2. Đơn hoàn tất lúc 23:30 giờ VN (16:30 UTC) → thuộc đúng ngày VN đó, không sang ngày sau (Task 3).
3. "Tháng này" ngày 31/3 → kỳ trước 1–28/2 (cắt cuối tháng), "Tháng trước" cả tháng → so cả tháng liền trước (Task 2).
4. `localStorage` bị chặn (Safari riêng tư) → beacon không ném lỗi, trang public vẫn chạy, mỗi lần tải trang gửi tối đa một visit (Task 5).
5. Đơn Hoàn tất chưa nhập phí ship (`shipping_fee` null) → vẫn tính doanh thu bằng tiền sách − giảm giá, không bị loại (Task 3).

---

### Task 1: Bảng đếm và endpoint public đếm truy cập/xem sách

**Files:**
- Create: `code/backend/src/main/resources/db/migration/V44__dashboard_metrics.sql`
- Create: `code/backend/src/main/java/vn/memay/dashboard/MetricsService.java`, `MetricsRateLimiter.java`, `PublicMetricsController.java`
- Modify: `code/backend/src/main/java/vn/memay/auth/SecurityConfiguration.java` (permit + bỏ CSRF cho `/api/v1/metrics/**`)
- Test: `code/backend/src/test/java/vn/memay/dashboard/PublicMetricsTest.java`

**Interfaces:**
- Produces: bảng `site_visit_daily(day DATE PRIMARY KEY, visits BIGINT NOT NULL)`, `book_view_daily(day DATE, book_copy_id BIGINT REFERENCES book_copy(id), views BIGINT NOT NULL, PRIMARY KEY(day, book_copy_id))`; index `order_completed_revenue ON orders(completed_at) WHERE status='COMPLETED' AND deleted_at IS NULL`.
- Produces: `POST /api/v1/metrics/visit` → 204; `POST /api/v1/metrics/book-views/{bookCode}` → 204 (luôn 204, kể cả mã lạ, sách không `PUBLISHED`, bị giới hạn).
- Produces: `MetricsService.recordVisit(String clientKey)`, `MetricsService.recordBookView(String bookCode, String clientKey)`; `MetricsRateLimiter.allow(String clientKey): boolean`.

- [ ] **Step 1: Viết test thất bại** trong `PublicMetricsTest extends CatalogueTestSupport` (dùng `AdminHttpClient` không đăng nhập, `send("POST", path, null, false)`):
  - `visitCountsOncePerCallWithoutLogin`: 2 lần POST visit → 204, `select visits from site_visit_daily where day=<hôm nay VN>` = 2.
  - `bookViewCountsOnlyPublishedBooks`: POST với mã sách PUBLISHED → views = 1; mã không tồn tại và mã sách Ẩn → 204, không có dòng.
  - `noCsrfTokenNeeded`: POST không header `X-CSRF-TOKEN` → 204 (không phải 403).
  - `rateLimitStopsCountingButStill204`: 61 POST visit cùng header `CF-Connecting-IP: 203.0.113.9` trong một phút → tất cả 204, `visits` = 60.
  - `storesNoViewerData`: `information_schema.columns` của hai bảng chỉ gồm `day, visits` và `day, book_copy_id, views`.
- [ ] **Step 2: Chạy test, xác nhận thất bại.** Từ root: `bash code/backend/run-local.sh -B -ntp verify -Dtest=PublicMetricsTest` → FAIL (404/không có bảng).
- [ ] **Step 3: Migration V44** với hai bảng và index ở Interfaces.
- [ ] **Step 4: `MetricsRateLimiter`**: tối đa **60 tín hiệu/phút/clientKey**, cửa sổ phút cố định, map trong bộ nhớ xóa khi sang phút mới, tối đa 10.000 key (vượt thì từ chối key mới). Không log key.
- [ ] **Step 5: `MetricsService`**: upsert `INSERT … ON CONFLICT (…) DO UPDATE SET n = n + 1`; ngày = `LocalDate.now(clock.withZone(ZONE))`; book view chỉ ghi khi `book_copy.book_code=?` join `listing.publication_status='PUBLISHED'` và `book_copy.deleted_at IS NULL`.
- [ ] **Step 6: `PublicMetricsController`**: clientKey = header `CF-Connecting-IP` nếu có, ngược lại `request.getRemoteAddr()`; trả `ResponseEntity.noContent()`.
- [ ] **Step 7: Security**: thêm `requestMatchers(HttpMethod.POST, "/api/v1/metrics/**").permitAll()` và `.csrf(c -> c.ignoringRequestMatchers("/api/v1/metrics/**"))` vào chain chính.
- [ ] **Step 8: Chạy lại test** → PASS; chạy cả `OrderAccessTest` và test auth hiện có để chắc security không hỏng.
- [ ] **Step 9: Commit** `feat(dashboard): count public visits and book views per day`.

### Task 2: Tính kỳ và kỳ so sánh

**Files:**
- Create: `code/backend/src/main/java/vn/memay/dashboard/DashboardPeriod.java`
- Test: `code/backend/src/test/java/vn/memay/dashboard/DashboardPeriodTest.java` (unit, không cần Spring)

**Interfaces:**
- Produces: `record DashboardPeriod(LocalDate from, LocalDate to, LocalDate previousFrom, LocalDate previousTo, boolean weekly)`; `static DashboardPeriod resolve(LocalDate from, LocalDate to, LocalDate today)`. Ném `AdminApiException.field("range", …)` khi thiếu, `to<from`, `to>today` hoặc dài hơn 366 ngày.

- [ ] **Step 1: Viết test thất bại**:
  - `monthToDateComparesSameDaysLastMonth`: (2026-12-01, 2026-12-03, today 2026-12-03) → previous 2026-11-01..2026-11-03.
  - `monthToDateClampsShortPreviousMonth`: (2027-03-01, 2027-03-31, today 2027-03-31) → previous 2027-02-01..2027-02-28.
  - `fullPreviousMonthComparesWholeMonthBefore`: (2026-11-01, 2026-11-30, today 2026-12-03) → previous 2026-10-01..2026-10-31.
  - `customRangeComparesEqualLengthBefore`: (2026-11-24, 2026-11-30) → previous 2026-11-17..2026-11-23.
  - `weeklyOnlyAbove92Days`: 92 ngày → `weekly=false`; 93 ngày → `true`.
  - `rejectsFutureReversedAndTooLong`: to > today, to < from, 367 ngày → `AdminApiException` field `range`.
- [ ] **Step 2: Chạy** `… verify -Dtest=DashboardPeriodTest` → FAIL.
- [ ] **Step 3: Cài `resolve`**: nếu `from` là ngày 1 và `to` cùng tháng → kỳ trước bắt đầu ngày 1 tháng trước; nếu `to` là ngày cuối tháng thì kỳ trước là cả tháng trước, ngược lại kết thúc ở `min(to.minusMonths(1), cuối tháng trước)`. Trường hợp khác: cùng số ngày ngay trước `from`.
- [ ] **Step 4: Chạy** → PASS.
- [ ] **Step 5: Commit** `feat(dashboard): resolve period and comparison range`.

### Task 3: API tổng hợp dashboard cho OWNER

**Files:**
- Create: `code/backend/src/main/java/vn/memay/dashboard/DashboardDtos.java`, `DashboardService.java`, `AdminDashboardController.java`
- Modify: `SecurityConfiguration.java` (thêm `/api/v1/admin/dashboard` vào matcher `hasRole("OWNER")` cạnh orders)
- Test: `code/backend/src/test/java/vn/memay/dashboard/DashboardServiceTest.java` (extends `OrderTestSupport`), `DashboardAccessTest.java`

**Interfaces:**
- Consumes: `DashboardPeriod.resolve` (Task 2); bảng đếm (Task 1); `OrderMutations.requireOwner(actor,false)`; `OrderQueryService.stats(OrderFilter, AdminUser)` cho nhắc việc.
- Produces: `GET /api/v1/admin/dashboard?from=yyyy-MM-dd&to=yyyy-MM-dd` → `Dashboard`:
  ```java
  record Metric(long value, long previous, long today) {}
  record Point(LocalDate date, long value, long previous) {}   // date = ngày đầu ô (ngày hoặc thứ Hai của tuần)
  record TopSeller(String bookCode, String bookCopyId, String title, boolean outside, String coverUrl, long quantity, long revenue) {}
  record TopViewed(String bookCode, String bookCopyId, String title, String coverUrl, long views) {}
  record Todo(long keepAttention, long keepOverdue, long readyToShip) {}
  record Dashboard(LocalDate from, LocalDate to, LocalDate previousFrom, LocalDate previousTo, boolean weekly,
    Metric revenue, Metric customers, Metric orders, Metric visits,
    List<Point> revenueSeries, List<Point> visitSeries, List<Long> weekdayBooks /*7 phần tử, T2→CN*/,
    List<TopSeller> topSelling, List<TopViewed> topViewed, Todo todo, LocalDate countingSince /*ngày nhỏ nhất của site_visit_daily, null nếu trống*/) {}
  ```
  `coverUrl` = `/api/v1/admin/books/{bookCopyId}/media/FRONT/content` khi có ảnh FRONT `ACTIVE`, ngược lại null (như `CatalogMatchService`).

- [ ] **Step 1: Viết test thất bại** (`DashboardServiceTest`, đặt `Clock` cố định ở 2026-12-03 10:00 VN theo cách các test đơn khác làm; tạo đơn bằng `draft()`, `manual(...)`, cập nhật `status/completed_at/shipping_fee/discount_amount` bằng `jdbc`):
  - `revenueIsCompletedOrderTotalByCompletedDay`: đơn A (2 × 100.000, giảm 10.000, ship 30.000) hoàn tất 2026-12-02 → `revenue.value`=220.000 cho kỳ 12-01..12-03; `revenueSeries` ngày 12-02 = 220.000.
  - `missingShippingFeeStillCounts`: ship null → doanh thu = tiền sách − giảm giá.
  - `returnedReopenedTrashedDisappear`: 3 đơn hoàn tất trong kỳ rồi lần lượt đổi `CANCELLED` (+ `order_returns`), `KEEPING`, `deleted_at` → doanh thu 0, `customers.value` 0, `topSelling` rỗng.
  - `vietnamDayBoundary`: `completed_at = 2026-12-01T16:30:00Z` (23:30 VN ngày 1/12) → nằm ở điểm 2026-12-01, không ở 12-02.
  - `todayAndPrevious`: đơn hoàn tất hôm nay và đơn hoàn tất 2026-11-02 → `revenue.today` đúng, `revenue.previous` = đơn 11-02 (kỳ 12-01..12-03).
  - `customersAreDistinctBuyersTodayIsNewProfiles`: 1 khách 2 đơn hoàn tất → `customers.value`=1; 2 hồ sơ khách tạo hôm nay (1 trong Thùng rác) → `customers.today`=1.
  - `ordersExcludeCancelledIncludeDraft`: Nháp + Đang keep + Đã hủy tạo trong kỳ → `orders.value`=2.
  - `weekdayUsesAddedAtLast8Weeks`: dòng 3 cuốn `added_at` thứ Sáu tuần này, dòng ngoài 56 ngày, dòng thuộc đơn Đã hủy → `weekdayBooks.get(4)`=3, tổng 3.
  - `topSellingGroupsWebsiteByCodeOutsideByTitle`: hai dòng MANUAL "  Cá  voi " và "cá voi" + 1 dòng CATALOG → nhóm ngoài quantity gộp, `outside=true`, `coverUrl` null; xếp theo quantity rồi revenue; tối đa 5.
  - `topViewedOnlyPublished` và `visitsSumAndSeries`: chèn `site_visit_daily`/`book_view_daily` trực tiếp → tổng/điểm đúng; sách chuyển Ẩn không xuất hiện.
  - `todoCountsKeepWarningsAndReadyToShip`: dựa trên `OrderStats` (soon+due+overdue, overdue, readyToShip).
  - `matchesOrderListTotal`: tổng `revenue.value` = tổng `totals().orderTotal()` (ship null → `goodsTotal`) của `OrderQueryService.list` lọc COMPLETED cùng khoảng `completedFrom/To`.
  - `DashboardAccessTest.ownerOnly`: STAFF GET → 403, anonymous → 401, OWNER → 200; tham số sai → 400 field `range`.
- [ ] **Step 2: Chạy** `… verify -Dtest='Dashboard*Test'` → FAIL.
- [ ] **Step 3: Cài `DashboardService.load(LocalDate from, LocalDate to, AdminUser actor): Dashboard`**: `requireOwner(actor,false)` trước tiên; mỗi ô một truy vấn SQL đọc trong `@Transactional(readOnly=true)`; biên ngày = `day.atStartOfDay(ZONE)`; gộp tuần (`weekly`) theo `date_trunc('week', … at time zone 'Asia/Ho_Chi_Minh')`; `previous` của `Point` căn theo chỉ số ngày/tuần thứ N của kỳ trước; khóa nhóm top bán chạy `coalesce(book_code_snapshot, 'M:' || lower(regexp_replace(btrim(title_snapshot), '\s+', ' ', 'g')))`, tên sách website lấy `book_copy.title` hiện tại (fallback snapshot), sách ngoài lấy `min(title_snapshot)`.
- [ ] **Step 4: Controller** parse ngày như `OrderController.day(...)` (sai → 400 `range`).
- [ ] **Step 5: Chạy** → PASS; đo thời gian `load` cho kỳ 366 ngày trên DB test, ghi vào DEV_LOG (mục tiêu < 500 ms).
- [ ] **Step 6: Commit** `feat(dashboard): owner overview API`.

### Task 4: Worker lọc bot và chuyển IP cho endpoint đếm

**Files:**
- Modify: `code/frontend/src/worker-runtime.ts` (nhánh proxy `/api`, khoảng dòng 153–161)
- Test: `code/frontend/src/worker-runtime.spec.ts`

**Interfaces:**
- Produces: request `POST /api/v1/metrics/*` có UA khớp `/bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse/i` (hoặc UA rỗng) → Worker trả 204, không gọi origin. Ngược lại proxy như cũ và thêm `cf-connecting-ip` **chỉ** cho đường dẫn bắt đầu `/api/v1/metrics/`.

- [ ] **Step 1: Viết test thất bại**: `metrics beacon from a bot is answered locally` (fetch mock không được gọi, status 204); `metrics beacon forwards cf-connecting-ip`; `other api calls never forward cf-connecting-ip or user-agent`.
- [ ] **Step 2: Chạy** từ `code/frontend`: `npx ng test --watch=false --include src/worker-runtime.spec.ts` → FAIL.
- [ ] **Step 3: Cài** trong nhánh proxy hiện có.
- [ ] **Step 4: Chạy** → PASS.
- [ ] **Step 5: Commit** `feat(worker): filter bot metric beacons and forward client ip only for metrics`.

### Task 5: Beacon đếm phía trình duyệt

**Files:**
- Create: `code/frontend/src/app/core/metrics/metrics-beacon.ts`, `metrics-beacon.spec.ts`
- Modify: `code/frontend/src/app/layouts/public-layout/public-layout.ts` (trong `afterNextRender` hiện có, dòng ~93), `code/frontend/src/app/features/catalogue/book-detail/book-detail.ts` (`accept()`, dòng ~575)

**Interfaces:**
- Consumes: `POST /api/v1/metrics/visit`, `/api/v1/metrics/book-views/{bookCode}` (Task 1); `PUBLIC_API_ORIGIN`; `BackendStatus.outage`; `shopDay()` từ `shared/date-presets`.
- Produces: `@Injectable({providedIn:'root'}) class MetricsBeacon { visit(): void; bookView(bookCode: string): void }`.

- [ ] **Step 1: Viết test thất bại** (`metrics-beacon.spec.ts`, mock `navigator.sendBeacon`):
  - `sends one visit per shop day`: gọi `visit()` 3 lần → 1 beacon; đổi ngày (fake time) → thêm 1.
  - `sends one view per book per day`: `bookView('MM0001')` ×2 + `bookView('MM0002')` → 2 beacon, URL đúng `encodeURIComponent`.
  - `does nothing on the server`: `PLATFORM_ID='server'` → 0 beacon.
  - `does nothing during outage`: `BackendStatus.outage()` khác null → 0 beacon.
  - `survives blocked storage`: `localStorage.getItem` ném lỗi → không ném, gửi tối đa 1 visit mỗi instance.
  - `falls back to fetch keepalive` khi không có `sendBeacon`; lỗi mạng bị nuốt.
- [ ] **Step 2: Chạy** `npx ng test --watch=false --include src/app/core/metrics/metrics-beacon.spec.ts` → FAIL.
- [ ] **Step 3: Cài**: khóa `localStorage` `memay.metrics.visit.v1` (giá trị ngày) và `memay.metrics.views.v1` (`{day, codes[]}`, reset khi đổi ngày, tối đa 500 mã); body rỗng.
- [ ] **Step 4: Nối**: `PublicLayout` gọi `beacon.visit()` trong `afterNextRender`; `BookDetail.accept()` gọi `beacon.bookView(b.bookCode)` khi `!this.server && b`. Thêm assert vào `public-layout.spec.ts` và `book-detail.spec.ts` rằng beacon được gọi (mock `MetricsBeacon`).
- [ ] **Step 5: Chạy** ba spec liên quan → PASS.
- [ ] **Step 6: Commit** `feat(public): count visits and book views from the browser`.

### Task 6: Trang dashboard (dữ liệu, kỳ, ô số, nhắc việc, bảng top)

**Files:**
- Create trong `code/frontend/src/app/features/admin/dashboard/`: `dashboard-models.ts`, `dashboard-api.ts`, `dashboard-period.ts` (+ `.spec.ts`), `dashboard-page.ts/.html/.scss` (+ `.spec.ts`)
- Modify: `code/frontend/src/app/app.routes.ts` dòng ~140–143 (route `''` của admin → `DashboardPage`); giữ `overview.ts` để STAFF dùng.

**Interfaces:**
- Consumes: `GET /api/v1/admin/dashboard` (Task 3) qua `AdminHttp.get<Dashboard>('/dashboard', params)`; `AuthService.user()` (`role`).
- Produces: `dashboard-models.ts` khớp record Task 3 (ngày là `string` yyyy-MM-dd); `periodFromQuery(params, now): {key, from, to}` với `ky` ∈ `thang-nay` (mặc định), `thang-truoc`, `7-ngay`, `30-ngay`, `tuy-chon` (+ `tu`, `den`); giá trị lạ → `thang-nay`. `7-ngay`/`30-ngay` tính cả hôm nay.

- [ ] **Step 1: Viết test thất bại** `dashboard-period.spec.ts`: mặc định → 2026-12-01..2026-12-03; `thang-truoc` → 2026-11-01..2026-11-30; `7-ngay` → 2026-11-27..2026-12-03; `tuy-chon` thiếu `den` → `thang-nay`.
- [ ] **Step 2: Viết test thất bại** `dashboard-page.spec.ts` (mock `DashboardApi`): STAFF thấy thẻ chào và không gọi API; OWNER thấy 3 thẻ số với `42.600.000đ`, `▲ 12%`, `Hôm nay 2.100.000đ`; kỳ trước 0 → `—`; dải nhắc việc "5 đơn keep cần chú ý (2 quá hạn)" link `/admin/orders?nhom=dang-keep` và "8 đơn đang đóng gói" link `/admin/orders?nhom=dang-dong-goi`; đổi kỳ cập nhật `queryParams`; API lỗi → mỗi ô hiện "Không tải được — Thử lại"; `countingSince` null → ô truy cập ghi "Bắt đầu đếm từ khi triển khai"; dòng top bán chạy website link `/admin/sach/{bookCopyId}`, sách ngoài có nhãn "Sách ngoài".
- [ ] **Step 3: Chạy** hai spec → FAIL.
- [ ] **Step 4: Cài** trang theo bố cục B (spec mục 4) và màu ở Global Constraints; định dạng tiền dùng formatter đang dùng ở danh sách đơn; lưới CSS `grid` 3 cột ≥1200px, 2 cột ≥768px, 1 cột dưới đó; khung xám khi đang tải. Chỗ biểu đồ để `<div>` placeholder có class `chart-slot` (Task 7 lấp).
- [ ] **Step 5: Chạy** → PASS; `npm run build` → không lỗi budget.
- [ ] **Step 6: Commit** `feat(admin): overview dashboard page`.

### Task 7: Biểu đồ Chart.js

**Files:**
- Modify: `code/frontend/package.json`, `package-lock.json` (`npm install chart.js@<bản mới nhất> --save-exact`)
- Create trong `dashboard/`: `chart-setup.ts`, `revenue-chart.ts`, `weekday-chart.ts`, `visit-sparkline.ts` (+ `charts.spec.ts`)
- Modify: `dashboard-page.html` (thay `chart-slot`)

**Interfaces:**
- Consumes: `Point[]`, `weekdayBooks` (Task 3/6).
- Produces: `createChart(canvas: HTMLCanvasElement, config: ChartConfiguration): Chart` trong `chart-setup.ts` — nơi duy nhất `import` và `Chart.register(LineController, LineElement, PointElement, BarController, BarElement, CategoryScale, LinearScale, Filler, Tooltip)`. Component standalone: `<app-revenue-chart [points] [weekly]>`, `<app-weekday-chart [books]>`, `<app-visit-sparkline [points]>`.

- [ ] **Step 1: Viết test thất bại** `charts.spec.ts` (`vi.mock('./chart-setup')`): mỗi component render bảng ẩn (`.sr-only table`) đúng số dòng và giá trị; `createChart` chỉ được gọi khi platform browser; `chart.destroy()` khi component hủy; `prefers-reduced-motion: reduce` → `options.animation === false`; weekday cột lớn nhất màu `#257DE0`, còn lại `#C4C9D2`; revenue dataset 1 `#257DE0` có `fill`, dataset 2 (kỳ trước) `#C4C9D2`, tooltip `mode:'index', intersect:false`.
- [ ] **Step 2: Chạy** → FAIL.
- [ ] **Step 3: Cài đặt dependency và component**: khởi tạo trong `afterNextRender`, cập nhật khi input đổi, gradient `#257DE0` 20% → 0% theo chiều cao canvas, nhãn trục tiền rút gọn (`1,2tr`) nhưng tooltip đủ số `1.200.000đ`.
- [ ] **Step 4: Chạy** test → PASS; `npm run build` và ghi kích thước chunk dashboard trước (từ Task 6) và sau vào DEV_LOG.
- [ ] **Step 5: Commit** `feat(admin): dashboard charts with chart.js`.

### Task 8: Tài liệu, kiểm thử trình duyệt và bàn giao

**Files:**
- Modify: `docs/product/DESIGN.md` (thay dòng "Không có doanh thu/đơn hàng dashboard" bằng link spec), `docs/product/ORDER_ITEMS.md` §4 (doanh thu Tổng quan theo ngày Hoàn tất, chốt 03/12), `docs/context/DECISIONS.md` (dòng 03/12), `docs/context/SECURITY.md` (endpoint public đếm, không lưu IP), `docs/runbooks/ROLLOUT_CHECKS.md` (V44 + smoke dashboard)
- Create: `docs/verification/DASHBOARD_VERIFICATION.md`
- Modify: `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`

- [ ] **Step 1: Chạy toàn bộ**: `bash code/backend/run-local.sh -B -ntp verify`; từ `code/frontend`: `npm test`, `npm run build`, `npm run build:workers` → tất cả xanh.
- [ ] **Step 2: Kiểm trình duyệt** (backend + frontend local, OWNER theo memory đăng nhập local): bố cục B ≥1200px, đổi 5 kỳ, rê chuột biểu đồ, link nhắc việc, STAFF thấy thẻ chào; mở trang public + trang sách → `site_visit_daily`/`book_view_daily` tăng đúng một lần/ngày; SSR HTML của `/admin` không lỗi. Đối chiếu doanh thu tháng mẫu với tổng "Tổng đơn" tab Hoàn tất.
- [ ] **Step 3: Cập nhật tài liệu** theo danh sách Files; chuyển tiêu chí đã đạt vào `DASHBOARD_VERIFICATION.md`, gỡ spec/plan khỏi mục "Đang mở" của README khi mọi tiêu chí đã chuyển, rồi xóa `ADMIN_DASHBOARD_PLAN.md`.
- [ ] **Step 4: Kiểm** mọi Markdown đã sửa ≤ 400 dòng (`wc -l`), link local hợp lệ.
- [ ] **Step 5: Commit** `docs(dashboard): record decisions and verification` và push `dev` theo quy ước Git.
