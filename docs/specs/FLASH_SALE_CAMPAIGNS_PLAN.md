# Flash Sale nhiều đợt — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay Flash Sale một đợt bằng nhiều đợt theo thời gian, có giá theo kg, chọn sách dễ nhận biết, điền sẵn giá sale vào đơn và trạng thái "Sắp mở" ở trang công khai.

**Architecture:** Backend thêm bảng `flash_sale_campaign(_item)` (V46), một `FlashSaleCampaignService` cho admin và một đoạn SQL `FlashSaleSql.RUNNING_JOIN` dùng chung cho catalogue public và tìm sách đơn hàng. Frontend viết lại màn admin `flash-sale` (dải thẻ + form), mở rộng model `FlashSale` public với `upcoming`.

**Tech Stack:** Spring Boot + Spring JDBC + Flyway (PostgreSQL 17), Angular 21 standalone + signals, Vitest qua `ng test`.

**Spec:** [FLASH_SALE_CAMPAIGNS.md](FLASH_SALE_CAMPAIGNS.md) (owner duyệt 06/12/2026). Đọc spec trước mỗi task; mục số trong plan trỏ về spec.

## Global Constraints

- Làm trên branch `dev`, commit sau mỗi task; không push, không deploy (AGENTS.md).
- Không thêm dependency backend/frontend; carousel bằng CSS `overflow-x: auto` + `scroll-snap`.
- Tiền nguyên VND 1..999999999999; tối đa **200** cuốn/đợt, tối thiểu 1; tên 1–100 ký tự.
- Hiệu lực `[starts_at, ends_at)` theo giờ database; hai đợt không giao nhau.
- Chỉ OWNER cho mọi API admin Flash Sale; STAFF 403.
- Mọi ghi kiểm `version` (409 `AdminApiException.conflict`) và `audit_event` `FLASH_SALE` với `target_id` = id đợt, action `CREATE`/`UPDATE`/`END`/`DELETE`.
- Public không bao giờ trả sách/giá của đợt chưa chạy.
- Chữ giao diện dùng nguyên văn spec (§6, §7, §9).
- Backend test chạy trên DB test riêng: `me_may_test` local đang lệch checksum V21, dùng PostgreSQL 17 tạm như DEV_LOG 06/12 (`TEST_DB_URL`/`DB_URL` trỏ `127.0.0.1:55434/me_may_test`), lệnh `code/backend/mvnw -f code/backend/pom.xml -B -ntp test -Dtest=…`. Frontend: `npm test` trong `code/frontend`.

## Review Focus

1. Sửa đợt **đang chạy** mà gửi `startsAt` khác giá trị đã lưu → 409, kể cả khi chỉ lệch giây do `datetime-local` làm tròn phút: frontend phải gửi lại đúng chuỗi `startsAt` nhận được (Task 2, 7).
2. Đợt nối tiếp (A kết thúc 20:00, B bắt đầu 20:00) hợp lệ và public chuyển đúng lúc 20:00 (Task 2, 3).
3. Trang `/flash-sale` lúc đợt vừa kết thúc mà cache còn giữ dữ liệu cũ: `/cache-policy` phải hết hạn đúng mốc của đợt (Task 3).
4. Dán mã có chữ thường, khoảng trắng thừa, dấu phẩy, dòng trống, mã trùng trong chính danh sách dán (Task 4, 6).
5. Thêm vào đơn một cuốn đang sale, rồi đổi giá về đúng giá sale sau khi đã sửa khác → nhãn quay lại; đợt kết thúc sau khi lưu → nhãn và giá giữ nguyên (Task 5).

---

### Task 1: Migration V46 và dọn test support

**Files:**
- Create: `code/backend/src/main/resources/db/migration/V46__flash_sale_campaigns.sql`
- Modify: `code/backend/src/test/java/vn/memay/support/PgTestData.java:48-58`
- Test: `code/backend/src/test/java/vn/memay/promotion/FlashSaleMigrationTest.java`

**Interfaces:**
- Produces: bảng `flash_sale_campaign`, `flash_sale_campaign_item`, cột `order_items.flash_sale_campaign_id`; ràng buộc tên `flash_sale_campaign_no_overlap`.

- [ ] **Step 1: Viết test** `FlashSaleMigrationTest` (cùng kiểu `@SpringBootTest` + `TEST_DB_URL` như `AttendanceIntegrationTest`):
  - `oldSingletonTablesAreGone`: `to_regclass('flash_sale')` và `to_regclass('flash_sale_item')` là null.
  - `overlappingCampaignsAreRejectedByTheDatabase`: insert A `[10:00,20:00)`, insert B `[19:00,21:00)` → `DataIntegrityViolationException`; insert C `[20:00,22:00)` thành công.
- [ ] **Step 2: Chạy** `-Dtest=FlashSaleMigrationTest` → FAIL (bảng chưa có).
- [ ] **Step 3: Viết V46** theo spec §5: `DROP TABLE flash_sale_item, flash_sale`; tạo hai bảng (item có `position INT NOT NULL`, PK `(campaign_id, listing_id)`, FK campaign `ON DELETE CASCADE`, FK `listing(id)`); `CONSTRAINT flash_sale_campaign_no_overlap EXCLUDE USING gist (tstzrange(starts_at, ends_at, '[)') WITH &&)`; `ALTER TABLE order_items ADD COLUMN flash_sale_campaign_id BIGINT REFERENCES flash_sale_campaign(id)`. `created_by BIGINT NOT NULL REFERENCES admin_user(id)`, `created_at/updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`.
- [ ] **Step 4: Sửa `PgTestData`**: thay `flash_sale_item` bằng `flash_sale_campaign_item, flash_sale_campaign` trong danh sách xóa; bỏ khối `UPDATE flash_sale`. Thứ tự xóa: item trước campaign; `order_items` vẫn xóa trước campaign.
- [ ] **Step 5: Chạy** test Task 1 → PASS. Chưa chạy cả bộ (Task 2–5 còn tham chiếu bảng cũ).
- [ ] **Step 6: Commit** `feat(flash-sale): V46 campaign tables replace singleton`.

### Task 2: Service + API admin cho đợt

**Files:**
- Create: `code/backend/src/main/java/vn/memay/promotion/FlashSaleCampaignService.java`, `FlashSaleCampaignController.java`
- Modify: `code/backend/src/main/java/vn/memay/promotion/FlashSaleService.java` (bỏ `get`, `update`, `Item`, `Campaign`), `FlashSaleController.java` (bỏ 2 endpoint admin), `code/backend/src/main/java/vn/memay/catalogue/BookTrashService.java:119` (`flash_sale_item` → `flash_sale_campaign_item`)
- Test: `code/backend/src/test/java/vn/memay/promotion/FlashSaleCampaignApiTest.java`; xóa phần admin trong `catalogue/FlashSaleApiTest.java` (giữ test public, sửa ở Task 3); sửa `BookVariantIntegrationTest.java:56-61`, `BookCreateFinalizationTest.java:109` (`/flash-sale` → `/flash-sales`).

**Interfaces (package `vn.memay.promotion`):**
- `record BookInfo(String bookCopyId, String bookCode, String title, String coverUrl, Long weightG, Long priceMinVnd, Long priceMaxVnd, String publication, String availability)` — `coverUrl` cùng dạng đơn hàng `/api/v1/admin/books/{id}/media/FRONT/content` hoặc null.
- `record CampaignItem(BookInfo book, long salePriceVnd, boolean priceOverridden)`
- `record CampaignSummary(long id, String name, Instant startsAt, Instant endsAt, String state, int bookCount, Long pricePerKgVnd, long version)` — `state` ∈ `UPCOMING|RUNNING|ENDED` theo `current_timestamp`.
- `record CampaignDetail(CampaignSummary summary, List<CampaignItem> items)`
- `record ItemWrite(String bookCode, Long salePriceVnd, Boolean priceOverridden)`
- `record CampaignWrite(Long version, String name, Instant startsAt, Instant endsAt, Long pricePerKgVnd, List<ItemWrite> items)` (`version` bỏ qua khi tạo)
- `FlashSaleCampaignService`: `List<CampaignSummary> list()`, `CampaignDetail get(long id)`, `CampaignDetail create(AdminUser, CampaignWrite)`, `CampaignDetail update(AdminUser, long id, CampaignWrite)`, `CampaignDetail end(AdminUser, long id, long version)`, `void delete(AdminUser, long id, long version)`.
- Controller `/api/v1/admin/flash-sales`: `GET ""`, `GET /{id}`, `POST ""` (201), `PUT /{id}`, `POST /{id}/end` body `{version}`, `DELETE /{id}?version=` (204). Actor qua `AdminActorResolver`; `access.requireOwner(actor)` như service cũ.
- Mã lỗi: field `name`, `startsAt`, `endsAt`, `items`, `items[i].bookCode`, `items[i].salePriceVnd`; trạng thái sai → `AdminApiException(409, "campaign_state")`; không tìm thấy → 404 `not_found`.

- [ ] **Step 1: Viết test** `FlashSaleCampaignApiTest` (dùng `CatalogueTestSupport`, sách PUBLISHED/AVAILABLE giá từ 10000, `weight_g` 450). Mỗi test một hành vi:
  - `createsListsAndReadsCampaignWithBookInfo`: POST tên "Flash Sale 12/12", `[now+1h, now+3h)`, `pricePerKgVnd` 80000, 1 item 6000 → 201; GET list có `state` `UPCOMING`, `bookCount` 1; GET detail item có `book.title`, `book.weightG` 450, `priceOverridden` false; audit `CREATE` 1 dòng.
  - `rejectsOverlapWithNamedMessageButAllowsBackToBack`: A `[t, t+2h)`; B `[t+1h, t+3h)` → 400 field `startsAt`, message chứa tên A; C `[t+2h, t+4h)` → 201.
  - `validatesItems`: 201 cuốn → `items`; mã trùng (khác hoa/thường) → `items[1].bookCode`; mã không có → `items[0].bookCode`; sale ≥ giá từ, sách ẩn, sách SOLD → `items[0].salePriceVnd`/`bookCode`; 0 cuốn → `items`; tên trống/101 ký tự → `name`.
  - `runningCampaignKeepsStartAndCannotBeDeleted`: đợt `[now-1h, now+1h)`; PUT đổi tên + giá → 200; PUT `startsAt` khác → 409 `campaign_state`; PUT `endsAt` ≤ now → `endsAt`; DELETE → 409; POST end → 200, `state` `ENDED`, audit `END`.
  - `endedCampaignIsReadOnlyAndUpcomingCanBeDeleted`: đợt đã kết thúc PUT/end/DELETE → 409; đợt sắp diễn ra DELETE → 204, items bị xóa theo, audit `DELETE`.
  - `staleVersionAndStaffAreRejected`: version cũ → 409 không thêm audit; STAFF GET/POST → 403.
  - `createWithPastStartRunsImmediately`: `[now-5m, now+1h)` → 201, `state` `RUNNING`.
- [ ] **Step 2: Chạy** `-Dtest=FlashSaleCampaignApiTest` → FAIL (404).
- [ ] **Step 3: Cài service + controller.** Ghi chú cách làm: khóa đợt bằng `select … for update`; kiểm chồng giờ trước bằng `select name, starts_at, ends_at from flash_sale_campaign where id<>? and tstzrange(starts_at,ends_at,'[)') && tstzrange(?,?,'[)')`; khi sửa đợt đang chạy so `startsAt` gửi lên với giá trị đã lưu (bằng nhau chính xác). Kiểm item giống service cũ (`lower(b.book_code)=lower(?)`, PUBLISHED/AVAILABLE/`price_min_vnd` có, sale < giá từ), bỏ kiểm trạng thái sách khi đợt đã kết thúc (thực tế không sửa được). Ghi item: xóa hết rồi insert theo `position` thứ tự gửi lên. Audit dùng `audit.snapshot` (thêm `"name"`, `"pricePerKgVnd"` vào `AuditService.FIELDS` nếu thiếu) + `CampaignWrite`.
- [ ] **Step 4: Sửa test cũ** `BookVariantIntegrationTest`, `BookCreateFinalizationTest` theo API mới; xóa các test admin trong `FlashSaleApiTest` đã được thay bởi test mới.
- [ ] **Step 5: Chạy** `-Dtest='FlashSaleCampaignApiTest,BookVariantIntegrationTest,BookCreateFinalizationTest,BookTrash*'` → PASS.
- [ ] **Step 6: Commit** `feat(flash-sale): campaign admin API with schedule rules`.

### Task 3: Public dùng đợt đang chạy + `upcoming` + cache

**Files:**
- Create: `code/backend/src/main/java/vn/memay/promotion/FlashSaleSql.java`
- Modify: `code/backend/src/main/java/vn/memay/catalogue/PublicCatalogueService.java:31-36,194-195`, `promotion/FlashSaleService.java` (`active()`), `catalogue/PublicCatalogueController.java:104-116`
- Test: `code/backend/src/test/java/vn/memay/catalogue/FlashSaleApiTest.java`, `PublicCatalogueApiTest.java:63`, `order/OrderPrivacyTest.java` (giữ nguyên, chạy lại)

**Interfaces:**
- `public final class FlashSaleSql { public static final String RUNNING_JOIN; }` — `left join lateral (select c.id campaign_id, c.name campaign_name, c.ends_at, ci.sale_price_vnd from flash_sale_campaign c join flash_sale_campaign_item ci on ci.campaign_id=c.id where ci.listing_id=l.id and c.starts_at<=current_timestamp and c.ends_at>current_timestamp) fs on true`. Yêu cầu alias `l` = listing. Cột dùng: `fs.campaign_id`, `fs.campaign_name`, `fs.ends_at`, `fs.sale_price_vnd`.
- `FlashSaleService.PublicSale(Instant serverNow, Instant endsAt, List<Book> items, Upcoming upcoming)`; `record Upcoming(String name, Instant startsAt)`.

- [ ] **Step 1: Viết/sửa test** trong `FlashSaleApiTest` (tạo đợt bằng `jdbc` insert trực tiếp, không qua API):
  - `runningCampaignPricesBooksAndHidesUpcomingDetails`: đợt chạy có sách X 6000 → `/api/v1/flash-sale` `items[0].salePriceVnd` 6000, `upcoming` null; `/api/v1/books/{slug}` có sale.
  - `upcomingCampaignExposesOnlyNameAndStart`: chỉ có đợt `[now+2h, …)` → `items` rỗng, `endsAt` null, `upcoming.name`, `upcoming.startsAt` khớp; body không chứa mã sách hay giá của đợt đó.
  - `backToBackStillReportsNextCampaign`: đợt chạy kết thúc đúng lúc đợt sau bắt đầu → `upcoming` là đợt sau; có đợt chạy khác không nối tiếp → `upcoming` null.
  - `cachePolicyExpiresAtNextCampaignBoundary`: đợt bắt đầu sau 10 giây → `/cache-policy` `expiresAt` ≤ mốc đó.
  - Giữ `soldHiddenOrInvalidDiscountNeverShowsSale` (đổi phần dựng dữ liệu sang bảng mới).
- [ ] **Step 2: Chạy** → FAIL.
- [ ] **Step 3: Cài.** `PublicCatalogueService`: `SALE = "(fs.sale_price_vnd is not null and b.availability='AVAILABLE' and fs.sale_price_vnd<l.price_min_vnd)"`, `FROM` thay hai join cũ bằng `FlashSaleSql.RUNNING_JOIN`; `fi.sale_price_vnd` → `fs.sale_price_vnd`. `FlashSaleService.active()`: lấy đợt chạy (`starts_at<=now<ends_at`), danh sách slug như cũ nhưng từ bảng item mới (`order by ci.position`); `upcoming` = đợt có `starts_at>now` nhỏ nhất, chỉ trả khi không có đợt chạy hoặc `starts_at = ends_at` của đợt chạy. `cachePolicy`: mốc chuyển = `starts_at`/`ends_at` > now của mọi đợt.
- [ ] **Step 4: Chạy** `-Dtest='FlashSaleApiTest,PublicCatalogueApiTest,OrderPrivacyTest'` → PASS.
- [ ] **Step 5: Commit** `feat(flash-sale): public sale from running campaign with upcoming`.

### Task 4: Tra danh sách mã cho màn admin

**Files:**
- Modify: `FlashSaleCampaignService.java`, `FlashSaleCampaignController.java`
- Test: `FlashSaleCampaignApiTest.java`

**Interfaces:**
- `record BookLookup(List<BookInfo> books, List<String> notFound)`; `BookLookup books(List<String> codes)`; `POST /api/v1/admin/flash-sales/books` body `{codes: string[]}`.

- [ ] **Step 1: Test** `looksUpPastedCodesKeepingOrder`: `codes` = `[" mm-000002", "MM-000001", "MM-999999", "mm-000001"]` → `books` theo thứ tự `MM-000002, MM-000001` (bỏ trùng, không phân biệt hoa/thường, trim), `notFound` = `["MM-999999"]`; sách ẩn/hết vẫn trả về (frontend báo lỗi dòng); 201 mã → 400 field `codes`; STAFF 403.
- [ ] **Step 2: Chạy** → FAIL. **Step 3: Cài** (một query `lower(book_code) = any(?)`, bỏ sách đã xóa mềm `b.deleted_at is null`). **Step 4: Chạy** → PASS.
- [ ] **Step 5: Commit** `feat(flash-sale): look up pasted book codes`.

### Task 5: Đơn hàng — giá sale và nhãn

**Files:**
- Modify: `code/backend/src/main/java/vn/memay/order/CatalogMatchService.java:12-13`, `OrderDtos.java:24,54-55`, `OrderRepository.java:28`, `OrderDraftService.java:83-84`
- Test: `code/backend/src/test/java/vn/memay/order/OrderApiTest.java:74` (đổi dựng sale) + test mới cùng file

**Interfaces:**
- `CatalogCandidate` thêm `String flashSaleCampaignId` (sau `salePriceVnd`); `salePriceVnd` từ `FlashSaleSql.RUNNING_JOIN` với cùng điều kiện `SALE` của Task 3.
- `OrderItem` thêm `String flashSaleCampaignId, String flashSaleCampaignName` (cuối record).

- [ ] **Step 1: Test** `catalogItemRecordsRunningCampaignOnlyAtSalePrice`: sách trong đợt chạy giá 6000 → `/orders/catalog?q=` có `salePriceVnd` 6000 và `flashSaleCampaignId`; thêm dòng đơn giá 6000 → item có `flashSaleCampaignName`; sửa giá 7000 → hai field null; sửa lại 6000 → có lại; kết thúc đợt (update `ends_at`) → GET đơn vẫn giữ giá 6000 và nhãn; thêm dòng mới sau khi kết thúc → không nhãn.
- [ ] **Step 2: Chạy** `-Dtest=OrderApiTest` → FAIL.
- [ ] **Step 3: Cài.** Trong `OrderDraftService` khi `source=CATALOG`: tra `select fs.campaign_id, fs.sale_price_vnd from listing l <RUNNING_JOIN> where l.id=?`; ghi `flash_sale_campaign_id` = id khi `price == sale_price_vnd`, ngược lại null (cả insert và update). `OrderRepository.items` left join `flash_sale_campaign` lấy tên.
- [ ] **Step 4: Chạy** `-Dtest='Order*Test,TitleMatchTest'` → PASS.
- [ ] **Step 5: Chạy cả bộ backend** `verify` → 0 lỗi. **Commit** `feat(orders): flash sale price and label on catalog items`.

### Task 6: Frontend admin — API client và model

**Files:**
- Create: `code/frontend/src/app/features/admin/flash-sale/flash-sale-api.ts`, `flash-sale-model.ts`, `flash-sale-model.spec.ts`

**Interfaces:**
- `flash-sale-api.ts`: interface `BookInfo`, `CampaignItem`, `CampaignSummary`, `CampaignDetail`, `CampaignWrite` khớp Task 2/4 (Instant → `string`); `@Injectable FlashSaleApi` với `list()`, `get(id)`, `create(w)`, `update(id, w)`, `end(id, version)`, `remove(id, version)`, `books(codes)` qua `AdminHttp` (`/flash-sales…`).
- `flash-sale-model.ts`:
  - `type CampaignState = 'UPCOMING' | 'RUNNING' | 'ENDED'`
  - `interface Row { book: BookInfo; salePriceVnd: number | null; priceOverridden: boolean }`
  - `sortCampaigns(list: CampaignSummary[]): CampaignSummary[]` — RUNNING, rồi UPCOMING theo `startsAt` tăng, rồi ENDED theo `endsAt` giảm.
  - `defaultCampaignId(list): number | null` — RUNNING, nếu không thì UPCOMING gần nhất, nếu không null.
  - `parseBookCodes(text: string): string[]` — tách theo xuống dòng/dấu phẩy/khoảng trắng, trim, viết hoa, bỏ rỗng và trùng, giữ thứ tự.
  - `suggestedPrice(pricePerKg: number | null, weightG: number | null): number | null` — dùng `calculatedBookPrices(...)?.priceMinVnd` từ `../books/book-pricing`.
  - `repriceRows(rows: Row[], pricePerKg: number | null): Row[]` — đặt `salePriceVnd = suggestedPrice` cho dòng `priceOverridden=false` khi có đơn giá; khi đơn giá null đặt mọi dòng `priceOverridden=true`, giữ giá.
  - `rowError(row: Row, state: CampaignState): string | null` — trả nguyên văn spec §6.3/§7: "Sách đang ẩn", "Sách đã hết hàng", "Chưa có giá tham khảo", "Chưa có trọng lượng — nhập giá tay" (chỉ khi `salePriceVnd` null), "Nhập giá sale", "Giá sale phải thấp hơn giá gốc"; luôn null khi `state === 'ENDED'`.
  - `discountPercent(sale: number, priceMin: number): number` — `Math.floor((1 - sale/priceMin) * 100)`.

- [ ] **Step 1: Test** `flash-sale-model.spec.ts`: `suggestedPrice(80000, 450)` = 36000, `suggestedPrice(80000, 451)` = 37000, `suggestedPrice(80000, null)` = null; `repriceRows` giữ dòng sửa tay; `parseBookCodes("mm-1, MM-2\n\nmm-1  MM-3")` = `['MM-1','MM-2','MM-3']`; `sortCampaigns`/`defaultCampaignId` với 1 RUNNING, 2 UPCOMING, 2 ENDED; `rowError` từng trường hợp; `discountPercent(6000, 10000)` = 40.
- [ ] **Step 2: Chạy** `npm test` → FAIL. **Step 3: Cài.** **Step 4: Chạy** → PASS.
- [ ] **Step 5: Commit** `feat(flash-sale): admin API client and pricing model`.

### Task 7: Frontend admin — màn dải thẻ + form

**Files:**
- Modify (viết lại): `code/frontend/src/app/features/admin/flash-sale/flash-sale.ts`, `flash-sale.html`, `flash-sale.scss`, `flash-sale.spec.ts`; `app.routes.ts:63-71` giữ nguyên (đã có `canDeactivate: [pendingBookChanges]`)

**Interfaces:**
- Consumes: Task 6 toàn bộ; `GET /api/v1/admin/orders/catalog?q=&page=0&size=10` (kiểu `CatalogCandidate` trong `orders/order-models.ts`) cho ô tìm.
- Component giữ tên `FlashSaleEditor`, giữ `canLeave(): boolean` (guard gọi) và `beforeunload` như bản cũ; câu hỏi dùng chung "Bỏ thay đổi chưa lưu?" cho rời trang và đổi thẻ.

- [ ] **Step 1: Test** `flash-sale.spec.ts` (mock `FlashSaleApi`, `HttpTestingController` cho catalog):
  - `ordersCardsAndOpensRunningCampaign`: thẻ đầu "+ Tạo đợt mới", thứ tự RUNNING→UPCOMING→ENDED, thẻ RUNNING `aria-pressed="true"`, URL `?dot=<id>`.
  - `asksBeforeSwitchingWithUnsavedChanges`: sửa tên, bấm thẻ khác, `confirm` false → giữ thẻ cũ.
  - `pastingCodesAddsRowsAndReportsMissing`: dán 3 mã (1 không có, 1 đã có) → thông báo "Đã thêm 1 cuốn; không tìm thấy: MM-999999; đã có trong đợt: MM-000001".
  - `pricePerKgFillsAndRecalculates`: nhập 80000 → dòng 450 g = 36000; sửa tay dòng → nhãn "Sửa tay"; đổi 100000 → dòng sửa tay giữ, dòng khác 45000; "Tính lại" đưa về giá gợi ý.
  - `runningCampaignLocksStartAndOffersEnd`: input bắt đầu `disabled`, có "Kết thúc ngay", không có "Xóa đợt"; lưu gửi `startsAt` đúng chuỗi nhận được.
  - `endedCampaignIsReadOnlyAndCopies`: mọi input `disabled`, chỉ có "Sao chép thành đợt mới"; bấm → form tạo mới tên "{tên} (bản sao)", thời gian trống, giữ dòng sách.
  - `showsRowErrorsAndBlocksSave`: dòng sale ≥ giá gốc hiện "Giá sale phải thấp hơn giá gốc", nút Lưu không gọi API.
- [ ] **Step 2: Chạy** → FAIL.
- [ ] **Step 3: Cài** theo spec §6: dải thẻ `<div class="campaign-strip" role="list">` cuộn ngang `scroll-snap-type: x mandatory`, nút ‹ › chỉ hiện ở `@media (hover: hover)`; nhãn trạng thái màu xanh lá/xanh dương/xám dùng token admin; bảng dòng sách 8 cột theo §6.3; tên sách link `/admin/sach/{bookCopyId}` `target="_blank"`; gợi ý tên `Flash Sale dd/MM` theo ngày bắt đầu khi tên trống; dòng trạng thái thời gian §6.2; xác nhận "Kết thúc ngay"/"Xóa đợt" bằng `window.confirm` có tên đợt; lỗi server field `items[i].…` gắn vào dòng i.
- [ ] **Step 4: Chạy** `npm test` → PASS; `npm run build` đạt.
- [ ] **Step 5: Commit** `feat(flash-sale): campaign strip admin screen`.

### Task 8: Frontend đơn hàng — điền giá sale và nhãn

**Files:**
- Modify: `code/frontend/src/app/features/admin/orders/order-models.ts:84,210`, `order-item-form/order-item-form.ts:216-221`, `order-detail/order-detail.html` (cột tên dòng sách), spec tương ứng

- [ ] **Step 1: Test** `order-item-form.spec.ts` `prefillsSalePriceForBookOnSale`: `choose(book{salePriceVnd: 6000})` → `model.unitPriceVnd` 6000; `salePriceVnd: null` → null (giữ quy tắc cũ). `order-detail.spec.ts` `labelsFlashSaleItems`: item có `flashSaleCampaignName` → nhãn "Flash Sale" với `title` = tên đợt.
- [ ] **Step 2: Chạy** → FAIL. **Step 3: Cài** (thêm `flashSaleCampaignId`, `flashSaleCampaignName: string | null` vào model; `choose` đặt `unitPriceVnd = book.salePriceVnd`). **Step 4: Chạy** → PASS.
- [ ] **Step 5: Commit** `feat(orders): prefill flash sale price and label items`.

### Task 9: Frontend public — "Sắp mở", dải trang chủ, tự chuyển

**Files:**
- Modify: `code/frontend/src/app/features/catalogue/public.models.ts:96-100`, `flash-sale-page/flash-sale-page.{ts,html,scss}`, `home/home-page.{ts,html,scss}`, spec tương ứng

**Interfaces:**
- `FlashSale` thêm `upcoming: { name: string; startsAt: string } | null`.
- Dùng lại `countdown`, `countdownParts` (`catalogue-state.ts`), `PublicClock`, `COMMUNITY_URL` (`home/community-dialog/community-dialog.ts`).

- [ ] **Step 1: Test** `flash-sale-page.spec.ts`: có `upcoming` → tiêu đề "Sắp mở: {tên}", dòng "Bắt đầu lúc 20:00, thứ Sáu 12/12", không có `app-book-card`, link Zalo = `COMMUNITY_URL`; không `upcoming`, không items → "Flash Sale sẽ sớm quay lại"; đồng hồ (PublicClock giả) vượt `startsAt` → gọi lại `sale()` một lần sau 1–3 giây (fake timers). `home-page.spec.ts`: `upcoming` trong 24 giờ → dải chứa "Flash Sale bắt đầu sau" link `/flash-sale`; 25 giờ → không có dải; có đợt chạy → khối cũ.
- [ ] **Step 2: Chạy** → FAIL. **Step 3: Cài** theo spec §9.2–9.4 (đếm ngược tính từ `serverNow` như trang hiện tại; lùi ngẫu nhiên 1000–3000 ms trước khi gọi lại; giữ hành vi reload khi `endsAt` qua; `prefers-reduced-motion: reduce` không có hiệu ứng nhảy số). **Step 4: Chạy** `npm test`, `npm run build`, `npm run build:workers` → đạt.
- [ ] **Step 5: Commit** `feat(flash-sale): coming-soon page and home countdown strip`.

### Task 10: Kiểm trình duyệt, gộp tài liệu, dọn spec

**Files:**
- Modify: `docs/context/MASTER_PLAN.md` (§Flash Sale bổ sung M3), `docs/context/DATA.md` (§Flash Sale M3, thêm V46), `docs/product/ORDERS.md:37`, `docs/product/DESIGN.md` (trang `/flash-sale`, dải trang chủ, màn admin), `docs/runbooks/ROLLOUT_CHECKS.md` (mục V46), `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- Delete: `docs/specs/FLASH_SALE_CAMPAIGNS.md`, `docs/specs/FLASH_SALE_CAMPAIGNS_PLAN.md` (sau khi gộp đủ)

- [ ] **Step 1: Trình duyệt** (backend 18080 trên `me_may_dev`, `ng serve` 4213, OWNER local): chạy kịch bản spec §11 "Trình duyệt thật"; chụp màn admin 1440px và 1280px, `/flash-sale` sắp mở và đang chạy ở 375px; ghi console sạch.
- [ ] **Step 2: Gộp tài liệu**: chuyển quy tắc spec §3–§10 vào các file trên (mỗi file ≤ 400 dòng, không lặp), rollout V46: backup DB, deploy backend rồi frontend, smoke, rollback không đảo V46 (bảng cũ mất là chủ ý — dữ liệu thử).
- [ ] **Step 3: Xóa spec + plan**, gỡ mục "Đang mở" ở README, sửa mọi link trỏ tới chúng (`git grep FLASH_SALE_CAMPAIGNS`).
- [ ] **Step 4: Kiểm** `wc -l` các markdown đã sửa ≤ 400 (trừ DEV_LOG); chạy lại backend `verify` và frontend `npm test` lần cuối.
- [ ] **Step 5: Commit** `docs(flash-sale): fold campaign spec into contracts`.
