# Sách bán trong ngày + V50 — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dải 3 card Sách bán / Tổng tiền sách bán / Khối lượng theo Ngày bán trên `/admin/orders`,
lọc và sắp đơn theo ngày thêm sách, và V50 bỏ hẳn Giảm giá đơn cũ.

**Architecture:** Backend thêm `GET /orders/sales-summary` và tham số `soldFrom/soldTo`, sort
`sold_desc/asc` trong `OrderQueryService`; V50 xóa `orders.discount_amount` có chốt chặn. Frontend
thêm component `order-day-sales` tự tải theo khoảng ngày, và loại ngày `SOLD` trong danh sách đơn.

**Tech Stack:** Spring Boot + Spring JDBC + Flyway (PostgreSQL), Angular signals + Vitest.

**Spec:** [ORDER_DAY_SALES.md](ORDER_DAY_SALES.md) — đọc cùng plan.

## Global Constraints

- Branch tích hợp `dev`; làm trên branch phụ `claude/order-day-sales` tạo từ `dev`. Không push,
  không merge `main`, không deploy. Commit không có dòng attribution/Co-Authored-By.
- Chỉ `OWNER` dùng API đơn (`access.requireOwner(actor,false)`); `STAFF` 403.
- Trạng thái được cộng: `DRAFT`, `KEEPING`, `READY_TO_SHIP`, `COMPLETED`; bỏ `CANCELLED` (gồm Đã
  hoàn đơn) và `deleted_at is not null`.
- Ngày theo `Asia/Ho_Chi_Minh` (`ZONE`, `db.clock`); định dạng tham số `yyyy-MM-dd`.
- Tiêu đề card tiền đúng chữ owner: **"Tổng tiền sách bán hôm nay"**, không dòng chú thích.
- Không thêm dependency. Markdown dự án ≤ 400 dòng/file.
- Backend test: `bash code/backend/run-local.sh -B -ntp clean verify` (DB `me_may_test`). Một lớp:
  `bash code/backend/run-local.sh -B -ntp -Dtest=<Class> -Dsurefire.failIfNoSpecifiedTests=false verify`.
- Frontend test: `npm --prefix code/frontend test -- --watch=false [file]`; build:
  `npm --prefix code/frontend run build`.

## Review Focus

- Đơn keep có dòng hôm qua và hôm nay: card hôm nay chỉ cộng dòng hôm nay, `orders` đếm 1.
- Gần nửa đêm: 23:30 VN (16:30Z) vẫn là "hôm nay" VN; 00:30 VN (17:30Z hôm trước) là ngày mới.
- Đang lọc Tạo đơn Hôm qua: card vẫn là hôm nay, không theo khoảng Tạo đơn.
- Dòng thiếu gram chỉ ở `booksMissingWeight`, không làm `weightGrams` thành null.
- Đơn chưa có dòng sách nào khi sắp `sold_*`: nằm cuối cả hai chiều.

---

### Task 1: V50 bỏ Giảm giá đơn

**Files:**
- Create: `code/backend/src/main/resources/db/migration/V50__drop_order_discount.sql`
- Modify: `order/OrderDtos.java` (`OrderDetail`, `UpdateRequest`), `OrderController.java` (`INTEGERS`),
  `OrderDraftService.java:28-37`, `OrderValidation.java:15-37`, `OrderRepository.java:20-22`,
  `OrderQueryService.java:33`, `OrderMutations.java:81`, `audit/AuditService.java:60`,
  `dashboard/DashboardService.java:38` (gốc `code/backend/src/main/java/vn/memay/`)
- Modify: `code/frontend/src/app/features/admin/orders/order-models.ts:183`, `order-bill.spec.ts`
  (bỏ `discountAmount`, test 10.000đ giảm giá đổi thành không có trường), `dashboard-page.html:178`
- Test: `OrderMigrationTest.java`, `DashboardServiceTest.java:53,78`, `OrderValidationTest.java`,
  các test backend còn `discount` (`git grep -n discount -- code/backend/src/test`)

**Interfaces:**
- Produces: `OrderValidation.totals(List<ItemValue> items, Long shipping, List<PaymentValue> payments)`
  và `aggregate(long subtotal, Long shipping, long paid, Long weight)`; `Totals.goodsTotal == subtotal`.

- [ ] **Step 1: Test chốt chặn migration.** Trong `OrderMigrationTest` thêm
  `v50DropsDiscountColumn`: sau Flyway, `information_schema.columns` không có
  `orders.discount_amount`. Thêm `v50RefusesWhenAnyOrderHasDiscount`: dùng Flyway `target("49")`
  trên schema riêng (theo cách lớp này dựng schema), chèn đơn `discount_amount=1000` (kể cả
  `deleted_at` khác null), `migrate()` lên 50 ném `FlywayException` có `discount_amount`, cột còn.
- [ ] **Step 2: Chạy, xác nhận đỏ** (`-Dtest=OrderMigrationTest`): cột còn tồn tại.
- [ ] **Step 3: Viết V50.**

```sql
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM orders WHERE discount_amount <> 0) THEN
    RAISE EXCEPTION 'V50: orders.discount_amount <> 0 exists; fix those orders before dropping the column';
  END IF;
END $$;
ALTER TABLE orders DROP COLUMN discount_amount;
```

- [ ] **Step 4: Bỏ discount trong code** theo danh sách Files; `ORDER_REVENUE` =
  `"(i.goods + coalesce(o.shipping_fee, 0))"`; câu Tổng quan thành
  "Doanh thu dòng không gồm phí ship."; test Dashboard bỏ `discount_amount=10000` và sửa số mong
  đợi (+10000). Thêm `OrderApiTest.updateRejectsDiscountAmount`: PATCH đơn Nháp với
  `discountAmount` → 400.
- [ ] **Step 5: Xanh** `clean verify` toàn backend; frontend `npm test` + `build`.
- [ ] **Step 6: Commit** `feat(order): V50 drops the legacy order discount`.

### Task 2: Lọc, sắp đơn theo ngày thêm sách (backend)

**Files:**
- Modify: `order/OrderDtos.java` (`OrderFilter`, `OrderSummary`), `OrderController.java` (`filter`),
  `OrderQueryService.java` (`AGGREGATES`, `where`, `sortOrder`, `list`)
- Test: `order/OrderListApiTest.java`

**Interfaces:**
- Produces: `OrderFilter(..., String completedTo, String soldFrom, String soldTo, String keepWarning, …, String sort)`
  (giữ các constructor phụ cũ, truyền `null`); `OrderSummary.lastSoldOn` (`LocalDate`, JSON
  `"yyyy-MM-dd"` hoặc `null`); query `soldFrom`, `soldTo`, `sort=sold_desc|sold_asc`.

- [ ] **Step 1: Test đỏ** trong `OrderListApiTest` (đặt `sold_on` bằng `update order_items set sold_on=?`):
  - `soldRangeListsOrdersWithAnyLineInRange`: đơn A dòng 2026-12-08 + 2026-12-09, đơn B chỉ
    12-08 → `?soldFrom=2026-12-09&soldTo=2026-12-09` chỉ có A; `/stats` cùng tham số đếm theo đó.
  - `soldRangeRejectsMixedOrReversedDates`: `soldFrom`+`createdFrom` → 400; `soldFrom` > `soldTo`
    → 400 `field=soldFrom`; `soldFrom=09-12-2026` → 400.
  - `sortsBySoldDateNullsLast`: A max 12-09, B max 12-07, C không có dòng → `sold_desc` = A,B,C;
    `sold_asc` = B,A,C; `sort=sold_x` → 400.
  - `allTabDefaultsToSoldDescWhenFilteringSold`: tab ALL, lọc sold, không `sort` → thứ tự như
    `sold_desc`.
  - `summaryCarriesLastSoldOn`: item có `lastSoldOn` = `"2026-12-09"`; đơn trống → `null`.
- [ ] **Step 2: Chạy, xác nhận đỏ.**
- [ ] **Step 3: Cài đặt.** `AGGREGATES` lateral thêm `max(sold_on) last_sold`. `where`: dùng chung
  `date(...)`; lẫn với created/completed → `AdminApiException.field("soldFrom","Chỉ lọc theo một loại ngày")`
  (sửa thông điệp lẫn created/completed hiện có thành câu này luôn); điều kiện
  `exists(select 1 from order_items si where si.order_id=o.id and si.sold_on>=? / <=?)`.
  `sortOrder`: `sold_desc` → `"i.last_sold desc nulls last,o.id desc"`, `sold_asc` →
  `"i.last_sold asc nulls last,o.id asc"`. `list`: `bySold` giống `byHandover` → tab ALL mặc định
  `sold_desc`. `/stats` gọi `where` với `OrderFilter` mang `soldFrom/To`.
- [ ] **Step 4: Xanh** `-Dtest=OrderListApiTest`, rồi `clean verify`.
- [ ] **Step 5: Commit** `feat(order): filter and sort orders by book sale date`.

### Task 3: `GET /orders/sales-summary` (backend)

**Files:**
- Modify: `order/OrderDtos.java`, `OrderController.java`, `OrderQueryService.java`
- Test: create `code/backend/src/test/java/vn/memay/order/OrderSalesSummaryApiTest.java`
  (`extends OrderTestSupport`, như `OrderListApiTest`)

**Interfaces:**
- Produces: `record SalesSummary(LocalDate soldFrom, LocalDate soldTo, long books, long orders, long bookAmountVnd, long weightGrams, long booksMissingWeight)`;
  `OrderQueryService.salesSummary(String soldFrom, String soldTo, AdminUser actor)`;
  `@GetMapping("/sales-summary")` với `@RequestParam(required=false)`.

- [ ] **Step 1: Test đỏ:**
  - `countsLinesInRangeAcrossStatuses`: 4 đơn DRAFT/KEEPING/READY_TO_SHIP/COMPLETED mỗi đơn 1 dòng
    giá 50.000 × 2, 300 g, ngày 12-09; thêm CANCELLED, đơn hoàn (`returned()`), đơn trong Thùng rác
    → `books=8, orders=4, bookAmountVnd=400000, weightGrams=2400, booksMissingWeight=0`.
  - `keepOrderCountsOnlyTodaysLines`: đơn KEEPING dòng 12-08 (×3) + 12-09 (×1) → ngày 12-09:
    `books=1, orders=1`.
  - `missingWeightIsCountedSeparately`: dòng `unit_weight_grams` null ×2 → `booksMissingWeight=2`,
    `weightGrams` chỉ của dòng có gram.
  - `defaultsToVietnamToday`: clock test đặt `2026-12-09T16:30:00Z` (23:30 VN) → `soldFrom`/`soldTo`
    = `"2026-12-09"`; `2026-12-09T17:30:00Z` → `"2026-12-10"` (dùng cách đặt clock của
    `DashboardServiceTest.vietnamDayBoundary`).
  - `emptyRangeReturnsZeros`, `oneSidedRange` (chỉ `soldTo` → `soldFrom=null`),
    `rejectsBadDates` (sai định dạng, ngược → 400 `field=soldFrom`), `staffIsForbidden` (403).
- [ ] **Step 2: Chạy, xác nhận đỏ.**
- [ ] **Step 3: Cài đặt** một câu SQL: `select coalesce(sum(i.quantity),0), count(distinct o.id),
  coalesce(sum(i.unit_price_vnd::numeric*i.quantity),0), coalesce(sum(i.unit_weight_grams::numeric*i.quantity)
  filter(where i.unit_weight_grams is not null),0), coalesce(sum(i.quantity) filter(where
  i.unit_weight_grams is null),0) from order_items i join orders o on o.id=i.order_id where
  o.deleted_at is null and o.status in (…4…)` + điều kiện ngày; đổi numeric sang long bằng
  `checked(...)` có sẵn. Thiếu cả hai ngày → hôm nay VN.
- [ ] **Step 4: Xanh** lớp mới, rồi `clean verify`.
- [ ] **Step 5: Commit** `feat(order): day sales summary endpoint`.

### Task 4: Lọc, sắp `SOLD` ở danh sách đơn (frontend)

**Files:**
- Modify (gốc `code/frontend/src/app/features/admin/orders/`): `order-models.ts`, `order-api.ts`,
  `order-list/order-groups.ts`, `order-list/order-list.ts`, `order-list/order-list.html`,
  `order-list/order-day-preset.html|ts`
- Test: `order-list/order-list.spec.ts`, `order-list/order-groups.spec.ts`

**Interfaces:**
- Consumes: query `soldFrom/soldTo`, `sort=sold_*`, `OrderSummary.lastSoldOn` (Task 2).
- Produces: `OrderDateField = 'CREATED' | 'COMPLETED' | 'SOLD'`; `OrderSort` thêm
  `'sold_desc' | 'sold_asc'`; `OrderFilter.soldFrom/soldTo: string`; `OrderSummary.lastSoldOn: string | null`;
  `OrderList.soldRange: Signal<{ from: string; to: string } | null>` (khoảng khi `dateField()==='SOLD'`, ngược lại `null`).

- [ ] **Step 1: Test đỏ:**
  - `order-groups.spec`: `?soldFrom=2026-12-09&soldTo=2026-12-09` parse ra filter; đổi tab giữ
    `soldFrom/To`, bỏ `sort`.
  - `order-list.spec`: dropdown Hôm nay có mục "Thêm sách" → URL `soldFrom=soldTo=hôm nay`, chip
    `Hôm nay · Thêm sách`; Bộ lọc `Lọc theo` có "Ngày thêm sách", đổi qua lại giữ khoảng ngày;
    Xóa lọc về Ngày tạo; sort `Thêm sách` 3 nhịp `sold_desc → sold_asc → ''` bấm được ở tab Chờ
    xử lý; dòng `Thêm sách 09/12/2026` hiện khi `lastSoldOn` khác ngày tạo (VN), ẩn khi trùng hoặc
    `null`, đậm khi lọc/sắp sold; `soldRange()` null khi lọc Tạo đơn.
- [ ] **Step 2: Chạy, xác nhận đỏ.**
- [ ] **Step 3: Cài đặt** theo cách `COMPLETED` đang làm ở từng chỗ (`dateChanged`,
  `matchingPreset`, `applyPreset`, đổi `Lọc theo`, `clearFilters`, `toggleSort/sortDirection/
  sortAriaLabel` với nhãn "Ngày thêm sách"); `order-api.params` gửi `soldFrom/soldTo`. Tiêu đề
  cột `Ngày tạo / Thêm sách / Bàn giao`.
- [ ] **Step 4: Xanh** hai file spec, rồi toàn bộ `npm test`.
- [ ] **Step 5: Commit** `feat(order): filter and sort the order list by book sale date`.

### Task 5: Dải card Sách bán trong ngày (frontend)

**Files:**
- Create: `code/frontend/src/app/features/admin/orders/order-day-sales/order-day-sales.{ts,html,scss,spec.ts}`
- Modify: `order-api.ts` (`salesSummary(from: string, to: string)`), `order-models.ts`
  (`interface SalesSummary { soldFrom: string | null; soldTo: string | null; books: number; orders: number; bookAmountVnd: number; weightGrams: number; booksMissingWeight: number }`),
  `order-list/order-list.html` (đặt `<app-order-day-sales [range]="soldRange()" />` ngay trên hàng tìm)

**Interfaces:**
- Consumes: `OrderList.soldRange` (Task 4), `GET /orders/sales-summary` (Task 3).
- Produces: `OrderDaySales` input `range: { from: string; to: string } | null` (null = hôm nay).

- [ ] **Step 1: Test đỏ** (`order-day-sales.spec.ts`, HttpTestingController):
  - `range=null` → gọi `/orders/sales-summary` không tham số; tiêu đề "Sách bán hôm nay",
    "Tổng tiền sách bán hôm nay", "Khối lượng hôm nay"; `42 cuốn`, `trong 9 đơn`, `3.150.000đ`,
    `18,4 kg`.
  - Nhãn: hôm qua → "… hôm qua"; một ngày khác → "… ngày 05/12/2026"; khoảng →
    "… 01/12 – 05/12/2026"; chỉ from → "… từ 01/12/2026"; chỉ to → "… đến 05/12/2026".
  - Khối lượng: 950 → `950 g`; 18400 → `18,4 kg`; 0 → `0 g`; `booksMissingWeight=2` hiện
    "2 cuốn chưa có khối lượng", 0 thì không có dòng đó.
  - Đổi `range` cùng giá trị không gọi lại; đổi giá trị gọi lại, đang tải giữ số cũ.
  - Lỗi 500 → "Không tải được" + nút "Thử lại" gọi lại; `section[aria-label="Sách bán trong ngày"]`,
    vùng số `aria-live="polite"`.
  - Trong `order-list.spec`: đổi tab/từ khóa/trang/sort không gọi `sales-summary` lần nữa; lọc Tạo
    đơn Hôm qua vẫn gọi không tham số (hôm nay); lỗi summary không chặn danh sách; đổi phiên
    (`auth.epoch`) xóa số cũ.
- [ ] **Step 2: Chạy, xác nhận đỏ.**
- [ ] **Step 3: Cài đặt** component standalone (signals, `toObservable(range)` +
  `distinctUntilChanged` so `from|to`, `switchMap`); nhận "hôm nay/hôm qua" bằng
  `shared/date-presets`; tiền dùng formatter VND đang dùng ở bảng đơn. SCSS: 3 cột đều
  (`grid-template-columns: repeat(3, minmax(220px, 1fr))`), màn hẹp `overflow-x: auto`; card nền
  trắng, viền `#e8e6e1`, bóng mảnh như `_page-sheet.scss`; dòng thiếu gram màu cảnh báo nhẹ đã có
  trong theme admin.
- [ ] **Step 4: Xanh** `npm test` toàn bộ + `npm run build` (chỉ cho phép cảnh báo budget có sẵn).
- [ ] **Step 5: Commit** `feat(order): day sales cards above the order search`.

### Task 6: Tài liệu, kiểm trình duyệt, bàn giao

**Files:**
- Modify: `docs/product/ORDERS.md` (§4.1: card, loại ngày Thêm sách, sort, cột; bỏ công thức
  discount §tiền, câu `UNSUCCESSFUL` ở §4.1 thành "giá trị lạ → Tất cả"), `docs/product/ORDER_BILL.md:175,187`,
  `docs/product/DASHBOARD.md` §5.2, `docs/context/DATA.md` (bảng orders bỏ `discount_amount`, ghi V50),
  `docs/runbooks/ROLLOUT_CHECKS.md` (mục V50: backup DB, chạy
  `select count(*) from orders where discount_amount<>0` phải 0, deploy backend trước frontend),
  `docs/verification/ORDER_VERIFICATION.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`, `docs/README.md`
  (gỡ spec + plan khỏi chỉ mục); xóa `docs/specs/ORDER_DAY_SALES*.md` khi đã chuyển hết.

- [ ] **Step 1: Đối chiếu tay local:** tạo vài đơn hôm nay (có Nháp thiếu gram, một đơn hủy), so
  card với Xuất Excel đơn hàng cùng ngày bỏ Đã hủy/Đã hoàn đơn → khớp số cuốn, tiền, gram.
- [ ] **Step 2: Trình duyệt thật** (preview local, OWNER theo memory local login): desktop 1440 và
  375 px không tràn; Hôm nay/Hôm qua · Thêm sách đổi số card; screenshot làm bằng chứng.
- [ ] **Step 3: Gộp tài liệu** như Files, `wc -l` các markdown đã sửa ≤ 400 (trừ DEV_LOG), link
  local còn đúng, `git diff --check`.
- [ ] **Step 4: Chạy đủ** backend `clean verify`, frontend `npm test`, `build`, `build:workers`;
  ghi số test vào DEV_LOG/VERIFICATION.
- [ ] **Step 5: Commit** `docs(order): day sales and V50 handover`, rồi merge `claude/order-day-sales`
  vào `dev` local (không push).
