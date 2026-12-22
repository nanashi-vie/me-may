# Combo sách thay Bộ sưu tập — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tiệm tạo, nhân bản và xuất bản combo `CB-…` từ các mã MM; khách xem combo trên web; bán combo qua đơn nội
bộ với tồn trừ đúng một lần; Bộ sưu tập được gỡ, dữ liệu cũ giữ lại.

**Architecture:** Package mới `vn.memay.combo` giữ combo; khả dụng luôn tính từ tồn gộp, không lưu. Đơn hàng thêm
combo thành N dòng CATALOG qua luồng dòng đơn sẵn có, chỉ gắn thêm `combo_id`. Ảnh đi qua luồng banner đang chạy.
Frontend có màn admin, nguồn Combo trong hộp Thêm sách, và hai trang khách.

**Tech Stack:** Spring Boot JDBC, PostgreSQL/Flyway, JUnit/AssertJ; Angular 21 standalone/signals, Vitest; Worker.

**Spec:** [COMBO.md](COMBO.md) (owner duyệt 19/12/2026). Đọc cả spec trước khi làm.

## Global Constraints

- Branch `claude/combo` từ `dev` đã cập nhật; tích hợp vào `dev`, không đụng `main`. Commit không có Co-Authored-By.
- Kiểm 21/12/2026: V55 đã dùng cho `order_lots`, nên combo là V56. `dev-ui` (worktree `../me-may-ui`) có header
  public mới chưa vào `dev`: Task 8–9 chỉ sửa menu trong `public-layout` sau khi hỏi owner nhánh đó đã gộp chưa.
- Không thêm dependency, không sửa `code/image-worker`. V56 chỉ thêm; không xóa bảng `collection*`.
- Trạng thái DB `HIDDEN`/`PUBLISHED`/`RETIRED`, nhãn Ẩn/Xuất bản/Lưu trữ. Không có `DRAFT`.
- Mỗi mã MM chiếm 1 cuốn; 2–50 sách, 1–8 ảnh khi xuất bản; giá nguyên VND `1..999999999999`.
- Tồn chỉ đổi qua `BookStockService`/`OrderInventory`. Combo không giữ, không trừ tồn.
- Trang khách không có chữ Còn hàng/Hết hàng, không `%` tiết kiệm, không `availability` trong JSON-LD.
- OWNER ghi, STAFF chỉ xem. Chữ admin tiếng Việt; trang khách có đủ `vi` và `en-US` trong `core/i18n`.
- Không chặn giá/trọng lượng lớn trên dòng đơn: một dòng có thể là cả thùng sách.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (từ
  `code/frontend`): `npm test -- --include='<glob>'`.

## Review Focus

1. Mất mạng khi bấm Lưu rồi bấm lại: không có hai combo giống nhau (Task 3, Task 6).
2. Tách đơn có dòng combo, cả dòng lẫn một phần: đơn mới vẫn gắn combo, combo vẫn Đã bán (Task 4).
3. Combo đang xuất bản đã hết sách, chủ sửa lỗi chính tả: lưu được, không bị đòi còn tồn (Task 3).
4. Combo bị đổi sách ở tab khác sau khi mở hộp Thêm sách: báo `combo_changed`, đơn không đổi (Task 4, Task 7).
5. Sửa và lưu một cuốn sách cũ, hoặc nhập lại Excel cũ: mapping Bộ sưu tập trong DB còn nguyên (Task 9).

## File Structure

| Backend (`code/backend/src/main/java/vn/memay/`) | Vai trò |
|---|---|
| `…/resources/db/migration/V56__combos.sql` | Bảng combo, `order_items.combo_id`, `hero_banner_upload.purpose` |
| `combo/ComboDtos.java`, `combo/ComboPricing.java` | Kiểu dữ liệu; tính tiết kiệm và chia giá (hàm thuần) |
| `combo/ComboQueryService.java` | Đọc cho admin: danh sách, chi tiết, sách đang chọn, picker; SQL khả dụng/đã bán |
| `combo/ComboService.java`, `combo/ComboController.java` | Ghi combo, validation, audit; API admin |
| `combo/PublicComboService.java`, `combo/PublicComboController.java` | API khách |
| `media/HeroBannerMedia.java`, `media/HeroBannerController.java` | Thêm `purpose`, upload và đọc ảnh combo |
| `order/OrderComboService.java` | Thêm combo vào đơn |

| Frontend (`code/frontend/src/app/`) | Vai trò |
|---|---|
| `features/admin/combos/combo-api.ts`, `combo-model.ts` | Gọi API; kiểu, tính tiền, cảnh báo mô tả |
| `features/admin/combos/combo-list/`, `combo-editor/`, `combo-images/` | Danh sách; form tạo/sửa/nhân bản; ảnh |
| `features/admin/orders/order-item-form/order-combo-form.ts` | Phần Combo trong hộp Thêm sách |
| `features/combo/combo-url.ts`, `combo-card/`, `combo-list-page/`, `combo-detail-page/` | Trang khách |

---

### Task 1: V56 và phép tính giá

**Files:**
- Create: `V56__combos.sql`, `combo/ComboPricing.java`
- Modify: `code/backend/src/test/java/vn/memay/support/PgTestData.java`
- Test: `combo/ComboMigrationTest.java`, `combo/ComboPricingTest.java`

**Interfaces — Produces:**
- Bảng theo spec §4.1: `combo_code_seq`, `combo` (có `request_id`), `combo_item`, `combo_image`, `combo_topic`,
  `combo_age_group`; index `combo_item(book_copy_id)`, `order_items(combo_id)`;
  `CHECK(combo_id IS NULL OR source_type='CATALOG')` trên `order_items`.
- `ComboPricing.reference(List<Long> refs): Long` — tổng, `null` nếu rỗng hoặc có phần tử `null`.
- `ComboPricing.saving(Long reference, Long price): Long` — `null` nếu thiếu số hoặc kết quả ≤ 0.
- `ComboPricing.split(long price, List<Long> refs): List<Long>` — chia theo tỉ lệ, làm tròn xuống, phần dư vào dòng
  cuối; có `null` hoặc tổng bằng 0 thì chia đều. Nhân bằng `BigInteger`.

- [ ] **Step 1: Viết test**

```java
@Test void savingMatchesTheSpecExample(){
  assertThat(ComboPricing.saving(400_000L,350_000L)).isEqualTo(50_000L);
  assertThat(ComboPricing.saving(350_000L,350_000L)).isNull();
  assertThat(ComboPricing.reference(Arrays.asList(100_000L,null))).isNull();
}
@Test void splitAlwaysAddsUpToTheComboPrice(){
  assertThat(ComboPricing.split(350_000L,List.of(100_000L,300_000L))).containsExactly(87_500L,262_500L);
  assertThat(ComboPricing.split(250_000L,List.of(1L,1L,1L))).containsExactly(83_333L,83_333L,83_334L);
  assertThat(ComboPricing.split(100L,Arrays.asList(null,5L,5L))).containsExactly(33L,33L,34L);
}
```

  `ComboMigrationTest`: hai dòng `combo_item` cùng `(combo_id, book_copy_id)` bị chặn; dòng đơn `MANUAL` có
  `combo_id` bị chặn; upload banner chèn không nêu `purpose` có giá trị `BANNER`.
- [ ] **Step 2: Chạy `-Dtest='Combo*Test'`.** Expected: FAIL, thiếu `ComboPricing` và bảng.
- [ ] **Step 3: Viết V56 và `ComboPricing`.** `PgTestData.clean`: xóa `combo_image` trước `hero_banner_upload`
  (trong `to_regclass`); thêm `combo_item, combo_topic, combo_age_group, combo` ngay sau `order_items, orders`.
  `combo.source_combo_id` tự tham chiếu nên một câu `DELETE FROM combo` là đủ.
- [ ] **Step 4: Chạy lại, thêm `OrderMigrationTest,HeroBannerMediaTest`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(combo): add V56 schema and price maths`

### Task 2: Ảnh combo qua luồng banner

**Files:**
- Modify: `media/HeroBannerMedia.java`, `media/HeroBannerController.java`, `catalogue/HeroBannerService.java`
- Test: `media/ComboImageMediaTest.java` (khung theo `HeroBannerMediaTest`)

**Interfaces — Produces:**
- `HeroBannerMedia.Purpose {BANNER, COMBO}`; `upload(AdminUser, UUID requestKey, InputStream, Purpose)`; bản 3 tham
  số cũ gọi `BANNER`.
- `HeroBannerMedia.attached(UUID mediaId, int size, String format): Content` — đọc ảnh đang có trong `combo_image`;
  **không** kiểm quyền, nơi gọi phải kiểm; không có → 404 `combo_image_not_found`.
- `POST /api/v1/admin/combos/uploads`, `GET /api/v1/admin/combos/uploads/{id}` và `…/{id}/content`: cùng body, mã
  trả về và lỗi như `/hero-banners/uploads`; `previewUrl` trỏ về đường dẫn combos. Chỉ OWNER.

- [ ] **Step 1: Viết test**
  - `comboUploadIsReadyAfterTheWorkerAndPrivate`: 202 → chạy worker như test banner → `READY`; khách tải
    `/api/v1/hero-banners/{id}/content` nhận 404; STAFF upload nhận 403.
  - `bannerCannotUseAComboImage`: PUT cấu hình banner với id ảnh combo → 409 `banner_not_available`.
  - `cleanupKeepsAttachedComboImages`: hai ảnh cùng quá hạn, một ảnh nằm trong `combo_image`; sau `cleanup()` chỉ
    ảnh kia mất.
  - `attachedImagesDoNotFillTheDraftLimit`: 30 ảnh combo đã gắn (`expires_at='infinity'`) vẫn upload được ảnh mới.
- [ ] **Step 2: Chạy `-Dtest=ComboImageMediaTest`.** Expected: FAIL, 404 ở endpoint upload.
- [ ] **Step 3: Cài đặt.** Đếm nháp theo từng `purpose` và bỏ dòng `expires_at='infinity'`; `cleanup` thêm
  `not exists` với `combo_image`; `HeroBannerService.save` thêm `u.purpose='BANNER'`. Giữ `input_key` `banners/…` và
  recipe `hero-v1`, nên worker và `ImageJobService` không đổi.
- [ ] **Step 4: Chạy `-Dtest='ComboImageMediaTest,HeroBanner*Test'`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(combo): reuse the banner image pipeline for combos`

### Task 3: API quản trị combo

**Files:**
- Create: `combo/ComboDtos.java`, `ComboQueryService.java`, `ComboService.java`, `ComboController.java`
- Modify: `audit/AuditService.java` (FIELDS), `catalogue/BookTrashService.java`
- Test: `combo/ComboAdminApiTest.java`, `combo/ComboStockTest.java`, thêm ca vào `catalogue/BookTrashApiTest.java`

**Interfaces:**
- Consumes: Task 1, Task 2; `FlashSaleSql`, `BookAccess.requireOwner`, `BookValidation.AGES`, `BookDtos.Page`.
- Produces (`ComboDtos`):
  - `Status {HIDDEN, PUBLISHED, RETIRED}`; `Blocker(String bookCode, String title, String reason)` với reason
    `OUT_OF_STOCK`/`TRASHED`.
  - `ComboSummary(String id, String code, String name, String coverUrl, int itemCount, Long priceVnd, Status status,
    boolean inStock, List<Blocker> blockers, boolean sold, long version, Instant createdAt)`
  - `ComboBook(String bookCopyId, String bookCode, String title, String coverUrl, Long priceMinVnd, Long priceMaxVnd,
    Long salePriceVnd, Long referenceVnd, Long weightG, long stock, String publication, boolean trashed,
    List<String> sharedWith)`
  - `ComboDetail(` các trường của summary, `String description, List<String> topicIds, List<String> ageGroups,
    List<ComboBook> books, List<Image> images, Long referenceVnd, Long savingVnd, String sourceComboId,
    String sourceComboCode, Instant updatedAt)`; `Image(String id, String url)`
  - `ComboWrite(Long version, UUID requestId, String name, String description, Long priceVnd, List<String> topicIds,
    List<String> ageGroups, List<String> bookCopyIds, List<UUID> mediaIds, Status status, String sourceComboId)`
- Produces (`ComboQueryService`): hằng SQL `IN_STOCK` và `SOLD`, alias `c` = combo;
  `detail(long id, AdminUser)`, `books(List<Long> ids, Long excludeComboId, AdminUser)`.
- Endpoint theo spec §7.1, trừ `/picker` (Task 4).

- [ ] **Step 1: Viết test**
  - `createPublishAndRead`: 5 sách, 3 ảnh, giá 350000, `PUBLISHED` → 201, mã khớp `CB-\d{6}`, sách và ảnh đúng thứ tự.
  - `publishNeedsEverything`: lần lượt thiếu giá, 1 sách, 51 sách, 0 ảnh, trùng sách, sách còn 0, sách trong Thùng
    rác → 400 đúng field `priceVnd`/`bookCopyIds`/`mediaIds`. `HIDDEN` chỉ có tên → 201.
  - `resendingTheSameRequestCreatesOneCombo`: gửi lại `requestId` → 409 `combo_already_saved`, `fieldErrors.id` là
    id combo đã có; bảng có một dòng.
  - `duplicateLeavesTheSourceAlone`: tạo với `sourceComboId`; combo nguồn cùng `version`, sách, ảnh; nguồn không tồn
    tại → 400 field `sourceComboId`.
  - `soldOutPublishedComboStillTakesTextEdits`: sách về 0, PUT đổi tên khi đang `PUBLISHED` → 200; thêm một sách còn 0
    → 400.
  - `soldComboLocksItsBooks`: chèn dòng đơn có `combo_id`; đổi hoặc đảo thứ tự sách → 409 `combo_items_locked`; đổi
    giá → 200; đơn `CANCELLED` hoặc vào Thùng rác → đổi sách được.
  - `stockDrivesInStock`: tồn 1→0→1 đổi `inStock` và `blockers`; tồn 1 nằm trong hai combo xuất bản → `sharedWith`
    của mỗi bên có mã bên kia; tồn 2 thì rỗng.
  - `staleVersionIs409`, `staffReadsButCannotWrite` (GET 200, ghi 403), `listFilters` (tìm bỏ dấu, theo mã, trạng
    thái, `stock=IN|OUT`, mới nhất trước).
  - `BookTrashApiTest.purgeRefusesABookInACombo`: dọn tay → 409 `book_in_combo`; `purgeExpired` bỏ qua sách đó và vẫn
    dọn sách khác.
- [ ] **Step 2: Chạy `-Dtest='ComboAdminApiTest,ComboStockTest,BookTrashApiTest'`.** Expected: FAIL 404.
- [ ] **Step 3: Cài đặt theo các quy tắc sau**
  - Ghi: `@Transactional`, `requireOwner`, `select … from combo where id=? for update`, so `version`, rồi mới kiểm
    `SOLD`. Không khóa `book_copy` ở đây.
  - `sharedWith` là mã các combo `PUBLISHED` khác chứa sách, chỉ điền khi `stock < số combo đó + 1`.
  - Ảnh nhận khi `purpose='COMBO'`, job `READY`, chưa hết hạn, do người này tải hoặc đang ở chính combo; sai → 409
    `combo_image_unavailable`. Gắn thì `expires_at='infinity'`; bỏ ra thì `+24 giờ`.
  - `published_at` chỉ đặt ở lần xuất bản đầu. Chủ đề mới chọn phải đang bật.
  - Audit `targetType="COMBO"`, action `COMBO_CREATE`/`COMBO_UPDATE`/`COMBO_STATUS`/`COMBO_MEDIA`. Thêm vào FIELDS:
    `code`, `priceVnd`, `status`, `bookCopyIds`, `mediaIds`, `sourceComboId`. `record` đã tự làm mới cache khách.
- [ ] **Step 4: Chạy lại.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(combo): admin API with stock-derived availability`

### Task 4: Bán combo trong đơn

**Files:**
- Create: `order/OrderComboService.java`; Test: `order/OrderComboTest.java`
- Modify: `order/OrderDraftService.java`, `OrderSplitService.java`, `OrderRepository.java`, `OrderDtos.java`,
  `OrderController.java`, `OrderExcelFormat.java`, `OrderExcelExport.java`, `OrderSheetReader.java`,
  `combo/ComboController.java`, `combo/ComboQueryService.java`

**Interfaces:**
- Consumes: `ComboPricing.split`, `ComboQueryService.books`.
- Produces:
  - `POST /api/v1/admin/orders/{id}/items/combo` nhận `ComboItemsRequest(Long version, UUID requestId, String comboId,
    List<ComboLine> items, String soldOn, String lotLabel)`, `ComboLine(String bookCopyId, Long unitPriceVnd,
    Long unitWeightGrams)`; trả `MutationResult`; mutation `COMBO_ADD`.
  - `OrderItem` thêm hai thành phần cuối `String comboId, String comboCode`; các constructor ngắn truyền `null`.
  - `GET /api/v1/admin/combos/picker?q` → tối đa 20 `ComboPick(String id, String code, String name, Long priceVnd,
    Status status, List<ComboPickBook> books)`; `ComboPickBook(ComboBook book, long unitPriceVnd)`.

- [ ] **Step 1: Viết test**
  - `addsOneLinePerBookAndTakesStockOnce`: combo 5 sách, đơn Nháp → 5 dòng `quantity=1`, đúng `combo_id`, tổng bằng
    giá combo, tồn mỗi mã giảm 1; gửi lại cùng `requestId` không đổi gì.
  - `oneMissingBookAddsNothing`: một mã còn 0 → 409 `stock_conflict`, `fieldErrors` nêu mã MM; số dòng, tồn và
    `version` đơn không đổi. Mã trong Thùng rác cũng 409 `stock_conflict`.
  - `changedOrRetiredComboIsRefused`: tập sách gửi khác combo → 409 `combo_changed`; `RETIRED` → 409 `combo_retired`.
  - `keepOrderNeedsWeight`: đơn Đang keep, sách thiếu gram → 400 field `items[1].unitWeightGrams`; nhập gram thì được.
  - `splitKeepsTheCombo`: tách cả dòng, và tách một phần dòng combo có `quantity=2` → đơn mới có `combo_id`.
  - `cancelReturnsStockAndUnlocks`: hủy đơn → tồn trả đủ, combo hết `sold`.
  - `neverCountsAsFlashSale`: giá dòng trùng giá sale đang chạy → `flash_sale_campaign_id` là null.
  - `excelHasComboCodeAndReimports`: cột cuối `Mã combo` có `CB-…`; nhập lại file vừa xuất không báo thay đổi.
- [ ] **Step 2: Chạy `-Dtest=OrderComboTest`.** Expected: FAIL 404.
- [ ] **Step 3: Cài đặt.** Trong `mutations.run`: `lots.hold()` trước mọi khóa khác (như `OrderSplitService`) → kiểm đơn Nháp/Đang keep → khóa combo `for share` → so tập sách →
  `stock.lockAll` hợp của sách trong đơn và trong combo → ghi từng dòng qua
  `long OrderDraftService.writeComboLine(long orderId, ItemRequest r, long comboId, AdminUser actor)` (gọi đường
  `writeLine` sẵn có, rồi đặt `combo_id` và xóa `flash_sale_campaign_id`). Đổi lỗi từng dòng thành `items[n].…` như
  `OrderCorrectionService.prefixed`. Thêm `combo_id` vào câu `insert … select` của `OrderSplitService`. Thêm
  `Mã combo` vào cuối `HEADERS` và vào `NOT_READ`. `comboId` thêm vào `TEXTS` của `OrderController`.
- [ ] **Step 4: Chạy `-Dtest='Order*Test,Combo*Test'`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(order): sell a combo through order lines`

### Task 5: API khách

**Files:**
- Create: `combo/PublicComboService.java`, `combo/PublicComboController.java`; Test: `combo/PublicComboApiTest.java`
- Modify: `catalogue/PublicCatalogueDtos.java`, `PublicCatalogueService.java`, `PublicCatalogueController.java`,
  `auth/SecurityConfiguration.java`

**Interfaces:**
- Consumes: `ComboQueryService.IN_STOCK`, `ComboPricing`, `PublicCatalogueService.bySlugs`, `BookUrls.slug`,
  `HeroBannerMedia.attached`.
- Produces:
  - `ComboImage(String id, String src, String srcset, int width, int height)`
  - `ComboCard(String code, String urlSlug, String name, int itemCount, long priceVnd, Long referenceVnd,
    Long savingVnd, ComboImage cover)`
  - `ComboPage(ComboCard combo, String description, List<ComboImage> images, List<ComboPageBook> books,
    List<ComboCard> related)`
  - `ComboPageBook(String title, String bookCode, String urlSlug, Long priceMinVnd, Long priceMaxVnd,
    Long salePriceVnd, Media cover)`; sách Ẩn chỉ có `title`, còn lại null.
  - `GET /api/v1/combos?page` (20/trang), `GET /api/v1/combos/{code}` (không phân biệt hoa thường),
    `GET /api/v1/combos/{code}/images/{mediaId}/content?size&format`.
  - `RelatedBooks` thêm `List<ComboCard> combos`; `PublicComboService.containing(long bookCopyId)`.

- [ ] **Step 1: Viết test**
  - `listShowsOnlyCompletePublishedCombos`: loại combo Ẩn, Lưu trữ và đã hết; xuất bản sau đứng trước.
  - `soldOutPageStaysOpen`: combo xuất bản đã hết → 200; Ẩn và Lưu trữ → 404, ảnh của chúng cũng 404.
  - `hiddenBookShowsOnlyItsTitle`; `responseHasNoInternalFields`: JSON không chứa `version`, `stock`, `blockers`,
    `sold`, `createdBy`, `sourceComboId`, `availability`.
  - `bookPageListsItsCombos`: sách A có combo; sách B cùng tên không có; tồn một thành phần về 0 thì hết.
  - `sitemapHasCombos`: có `/combo-sach` và `/combo-sach/<tên>-cb-000001`, cả combo xuất bản đã hết.
  - `savingFollowsTheShownPrice`: 400000/350000 → `savingVnd=50000`; có sale làm tổng xuống dưới giá combo → null.
- [ ] **Step 2: Chạy `-Dtest=PublicComboApiTest`.** Expected: FAIL 401.
- [ ] **Step 3: Cài đặt.** `SecurityConfiguration`: cho GET `/api/v1/combos`, `/api/v1/combos/**`; `publicBanner` nhận
  thêm `/api/v1/combos/<mã>/images/<uuid>/content` để giữ `Cache-Control: public, max-age=86400, immutable`. Combo
  liên quan: tối đa 6, chung ít nhất một chủ đề, còn đủ sách, không gồm chính nó.
- [ ] **Step 4: Chạy thêm `-Dtest='PublicCatalogueApiTest,SecurityConfigurationTest,BookUrlsTest'`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(combo): public combo API and sitemap`

### Task 6: Màn quản trị combo

**Files:**
- Create: `features/admin/combos/` gồm `combo-api.ts`, `combo-model.ts`, `combo-list/`, `combo-editor/`,
  `combo-images/`, mỗi phần kèm spec
- Modify: `app.routes.ts`, `layouts/admin-layout/admin-layout.html`

**Interfaces:**
- Consumes: API Task 2, Task 3; `GET /admin/orders/catalog` để tìm sách; `TopicApi`, `VndInput`, `Pagination`,
  `Toast`, `AdminHttp`.
- Produces: `ComboApi`; `comboTotals(books: ComboBook[], price: number | null)` trả
  `{reference, saving, percent}`; `descriptionWarning(text: string, sourceTitles: string[]): string | null`.
- Route: `combo` (OWNER, STAFF), `combo/moi` (`requireOwner`), `combo/:id`; hai route sau có
  `canDeactivate: [pendingBookChanges]`. Menu "Combo sách" hiện cho cả hai vai trò.

- [ ] **Step 1: Viết test**
  - `comboTotals` 400000/350000 → saving 50000, percent 12.5; một sách thiếu giá → cả ba null.
  - `descriptionWarning('Bộ 5 cuốn về biển', [])` và mô tả chứa tên sách nguồn → có chữ; mô tả thường → null.
  - `combo/moi?nguon=7`: tên, mô tả, chủ đề, độ tuổi đã điền; sách, ảnh, giá trống; chưa có request ghi nào; "Chọn lại
    sách còn bán" chỉ thêm sách `stock ≥ 1` không trong Thùng rác; lưu gửi `sourceComboId: '7'`.
  - Lưu bị mất phản hồi rồi bấm lại: cùng `requestId`; nhận `combo_already_saved` thì hiện "Combo đã được lưu ở lần
    trước" và link mở combo đó.
  - Combo `sold`: ẩn nút thêm/xóa/kéo sách, hiện "Combo đã có trong đơn. Muốn đổi sách thì Nhân bản."; giá vẫn sửa.
  - Ảnh: file sai loại hoặc quá 10 MiB báo lỗi, không gửi; tối đa 8; "Đặt làm ảnh đại diện" đưa lên đầu; đang tải
    thì khóa nút lưu; một ảnh lỗi không làm mất các ảnh khác.
  - STAFF mở `combo/:id`: form chỉ đọc. Danh sách: hết sách hiện "Hết: MM-000101".
- [ ] **Step 2: Chạy `--include='src/app/features/admin/combos/**/*.spec.ts'`.** Expected: FAIL, thiếu module.
- [ ] **Step 3: Cài đặt.** `combo-images` theo cách gửi và theo dõi job của `hero-banner-editor.ts` (gửi, chờ
  `READY`, thử lại). Kéo thả theo `topic-list.html`, kèm nút lên/xuống cho bàn phím. Mỗi lần đổi sách gọi
  `/admin/combos/books` để lấy còn bán và `sharedWith`. Nút 5:5: "Lưu (Ẩn)" | "Lưu và xuất bản"; combo đang xuất bản
  chỉ có "Lưu". Nhân bản có ở cả danh sách và trang sửa.
- [ ] **Step 4: Chạy lại rồi `npx ng build`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(admin): manage and duplicate combos`

### Task 7: Nguồn Combo trong hộp Thêm sách

**Files:**
- Create: `features/admin/orders/order-item-form/order-combo-form.{ts,html,scss,spec.ts}`
- Modify: `order-item-form.{ts,html,spec.ts}`, `order-detail/order-detail.{ts,html,spec.ts}`, `order-api.ts`,
  `order-models.ts`, `order-values.ts`

**Interfaces:**
- Consumes: API Task 4; `LotPicker` (`order-item-form/lot-picker.ts`) để chọn Lô hàng như dòng thường.
- Produces: `OrderComboForm` với input `lots`, `lotLabel`, `soldOn`, `keeping`, `locked`; output
  `saved: ComboItemsWrite` (chưa có `version`, `requestId`). `Pending.kind` thêm `'comboAdd'`.

- [ ] **Step 1: Viết test**
  - Nút Combo chỉ có khi thêm mới ở đơn Nháp/Đang keep; không có khi sửa dòng hoặc sửa đơn Hoàn tất.
  - Chọn combo → giá chia sẵn hiện ở từng cuốn; tổng khác giá combo thì hiện "Tổng … / giá combo …", vẫn cho lưu.
  - Sách còn 0 → nêu mã và khóa "Thêm vào đơn"; thiếu Lô hàng → không gửi; đơn Đang keep thiếu gram → không gửi.
  - Mất phản hồi → Thử lại gửi đúng body cũ; `combo_changed` → "Combo vừa được sửa. Chọn lại combo.", giữ lô và ngày.
  - Bảng Sách trong đơn hiện chip `CB-000001`, bấm mở `/admin/combo/<id>` ở tab mới.
  - Chuyển qua lại ba nguồn giữ nguyên nội dung Sách website và Sách ngoài đang nhập.
- [ ] **Step 2: Chạy `--include='src/app/features/admin/orders/**/*.spec.ts'`.** Expected: FAIL ở ca mới.
- [ ] **Step 3: Cài đặt.** Component con thay phần thân form khi nguồn là Combo; gửi qua `sendNew` sẵn có. Không đưa
  combo vào `ItemWrite` hay chế độ sửa đơn Hoàn tất. Thêm lời lỗi `combo_changed`, `combo_retired`.
- [ ] **Step 4: Chạy lại.** Expected: PASS, ca cũ không đổi.
- [ ] **Step 5: Commit** `feat(order): pick a combo when adding books`

### Task 8: Trang khách

**Files:**
- Create: `features/combo/` gồm `combo-url.ts`, `combo-card/`, `combo-list-page/`, `combo-detail-page/`, kèm spec
- Modify: `app.routes.ts`, `catalogue/public-api.ts`, `public.models.ts`, `catalogue-state.ts`,
  `catalogue/book-detail/book-detail.{ts,html,scss,spec.ts}`, `core/i18n/messages-{layout,catalogue}.ts`,
  `layouts/public-layout/public-layout.{ts,html,spec.ts}`, `code/frontend/src/worker-runtime.{ts,spec.ts}`

**Interfaces:**
- Consumes: API Task 5.
- Produces: `comboPath(c: {urlSlug: string}): string`; `comboCodeFromParam(param: string | null): string | null` theo
  `/(cb-\d+)$/i`; `comboEnquiryText(c: ComboCard, url: string, lang: UiLang): string`.

- [ ] **Step 1: Viết test**
  - `comboCodeFromParam('sach-dong-vat-cb-000001')` → `cb-000001`; `'mm-000001'` → null.
  - Trang chi tiết: sách Ẩn là chữ, không link; ảnh `object-fit: contain`; mở combo đã hết không có chữ Hết hàng.
  - Không `%`, không `Còn hàng`/`Hết hàng` ở thẻ, danh sách, chi tiết và khối trên trang sách, cả `vi` và `en-US`.
  - Slug cũ trả 301 về slug hiện tại khi SSR; mã không có → 404; backend lỗi → 503 và `temporaryError()`.
  - JSON-LD `Product` có giá, ảnh, `BreadcrumbList`, không có `availability`.
  - Trang sách: `related.combos` rỗng thì không có khối; có thì tên, số cuốn, giá, tiết kiệm và link.
  - Menu desktop và mobile có link "Combo sách"/"Book Combos" tới `/combo-sach`, không gọi `/collections`.
  - Worker: ảnh combo giữ header cache một ngày như ảnh banner; query lạ thì `no-store`.
- [ ] **Step 2: Chạy `--include='src/app/features/{combo,catalogue}/**/*.spec.ts'`.** Expected: FAIL ở ca mới.
- [ ] **Step 3: Cài đặt.** Chi tiết dùng lại `ContactDialog` (`preparedText`), `Breadcrumb`, `Pagination` có link,
  `PageMetadata`. Xem ảnh lớn bằng `<dialog>` gốc có trước/sau và Esc; không tách lightbox 400 dòng của
  `book-detail` trong đợt này. Câu hỏi mua gồm mã CB, tên, giá combo, link. Thẻ dùng ảnh 800 WebP, `loading="lazy"`.
- [ ] **Step 4: Chạy lại, thêm `npm run build && npm run build:workers`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): public combo pages and book page links`

### Task 9: Gỡ Bộ sưu tập

**Files:**
- Delete: `features/admin/collections/`, `taxonomy/Collection*.java`, `taxonomy/CollectionsApiTest.java`
- Modify backend: `AdminTaxonomyController`, `TaxonomyDtos`, `PublicCatalogue{Controller,Service,Dtos}`,
  `HomeFeaturedService`, `BookCommandService.mappings`, `BookMapper`, `BookImportV5{Plan,Reader,Snapshot}`,
  `BookImportValidator`, `BookImportTransaction`, `SecurityConfiguration`
- Modify frontend: `app.routes.ts`, `book-form.ts`, `book-editor.*`, `book-import.html`, `home-featured.*`,
  `catalogue-page.*`, `public-api.ts`, `public.models.ts`, `messages-layout.ts`, `worker-runtime.ts`

- [ ] **Step 1: Viết test**
  - `savingABookKeepsOldCollectionRows`: sách có dòng `listing_collection`; PUT với `collectionIds: []` và với id lạ
    → 200, dòng cũ còn nguyên.
  - `excelIgnoresTheCollectionColumn`: file V5 và V2 có `bo_suu_tap` là giá trị không tồn tại → không lỗi, không tính
    là thay đổi; file xuất vẫn 25 cột, cột này trống.
  - `homeHasNoCollectionShelf`: collection đang bật → không kệ nào có `/bo-suu-tap/`; API ghim kệ không trả
    `COLLECTION:`.
  - Worker: `/bo-suu-tap`, `/bo-suu-tap/mua-he?x=1` → 301 `/combo-sach`. Angular: route cũ ở trang khách chuyển về
    `/combo-sach`, `/admin/bo-suu-tap` chuyển về `/admin/combo`.
- [ ] **Step 2: Chạy các test trên.** Expected: FAIL.
- [ ] **Step 3: Cài đặt.** `mappings` bỏ hẳn phần collection, gồm câu `delete from listing_collection`. Giữ
  `collectionIds` trong `BookWrite` (hình dạng và hash cũ) nhưng không dùng; `BookMapper` trả mảng rỗng. Snapshot và
  Reader V5 cho `bo_suu_tap` là `""`; Validator V1/V2 trả slug rỗng; `options.collections` rỗng. Giữ
  `listing_collection` trong `BookTrashService.purge` vì khóa ngoại. Trang import ghi: "Cột bo_suu_tap không còn dùng;
  giá trị trong cột được bỏ qua."
- [ ] **Step 4: Sửa test cũ đang đòi hành vi collection** (`TopicApiIntegrationTest`, `PublicCatalogueApiTest`,
  `BookImport*Test`, `BookCreateFinalizationTest`, `OrderPrivacyTest`, spec `catalogue-page`, `public-layout`,
  `book-editor`). Chỉ bỏ phần collection, giữ các kiểm tra khác. Kiểm còn sót:
  `grep -rniE "bo-suu-tap|collectionApi|/collections" code/frontend/src code/backend/src/main` chỉ còn redirect.
- [ ] **Step 5: Chạy full** `bash code/backend/run-local.sh -B -ntp verify` và `npm test`. Expected: PASS, 0 lỗi.
- [ ] **Step 6: Commit** `refactor: retire collections in favour of combos`

### Task 10: Kiểm chứng và bàn giao

- [ ] **Step 1:** `npm run build && npm run build:workers`; ghi số test và cảnh báo budget vào DEV_LOG.
- [ ] **Step 2: Trình duyệt local** (1440 và 375 px, login OWNER local), DB `me_may_dev`, dữ liệu thử đặt tên rõ và
  dọn sau khi xong. Đi hết chín tiêu chí spec §9; ghi từng kết quả, ca nào chưa thử thì ghi "chưa chạy".
- [ ] **Step 3: HTML SSR** của `/combo-sach/…`: title, description, `og:image`, canonical, JSON-LD, 301 slug cũ.
- [ ] **Step 4: Tài liệu.** Tạo `docs/product/COMBOS.md` từ quy tắc còn hiệu lực. Cập nhật `CATALOGUE.md`, `DATA.md`,
  `BOOK_IMPORT.md`, `DESIGN.md`, `BUSINESS.md`, `ORDER_ITEMS.md`, `HERO_BANNERS.md`, `TRASH.md`, `DECISIONS.md`,
  `MASTER_PLAN.md:85`, `docs/README.md`. Mỗi file ≤ 400 dòng.
- [ ] **Step 5: Mục V56 trong `runbooks/ROLLOUT_CHECKS.md`.** Backup DB; đếm và ghi lại bằng
  `select count(*) from collection; select count(*) from listing_collection;`; xác nhận `image_recipe` có `hero-v1`;
  deploy backend rồi frontend **ngay sau đó** (giữa hai lần, giao diện cũ mất menu và trang Bộ sưu tập); smoke: tạo
  combo Ẩn, tải một ảnh, xuất bản, mở trang khách, 301 link cũ; gửi lại sitemap. Rollback code không đảo V56.
- [ ] **Step 6:** Cập nhật PROGRESS và DEV_LOG, commit, gộp vào `dev`. Push khi owner yêu cầu.
