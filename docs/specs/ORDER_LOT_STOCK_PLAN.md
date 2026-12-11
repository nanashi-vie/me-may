# Lô hàng, tăng tồn nhanh và gợi ý tên sách — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chủ ghi được lô cho sách website, tăng tồn ngay khi thêm sách vào đơn, xem và lọc theo lô, và nhập tên sách ngoài bằng gợi ý.

**Architecture:** Lô vẫn là `order_items.lot_label`, chỉ bỏ ràng buộc nguồn sách. `OrderLots` là nơi duy nhất định nghĩa khi nào hai lô là một, dùng cho card, bộ lọc, gợi ý và ghép dòng Excel. Tăng tồn là hai trường của lệnh thêm dòng, chạy trong giao dịch có sẵn của `OrderMutations`. Gợi ý tên là một truy vấn đọc và một component riêng.

**Tech Stack:** Spring Boot + JDBC, Flyway, Apache POI, JUnit/AssertJ trên PostgreSQL test; Angular signals, Vitest.

**Spec:** [ORDER_LOT_STOCK.md](ORDER_LOT_STOCK.md), owner duyệt 11/12/2026. Đọc trước khi làm; plan ghi quyết định ở mức code, không chép lại quy tắc.

## Global Constraints

- Chỉ OWNER, STAFF nhận 403 ở mọi API mới. Không dependency mới. Chỉ một migration: V52.
- Lô tối đa 60 ký tự, lưu nguyên cách viết. Không cảnh báo hoặc chặn gram/giá lớn: một dòng có thể là cả thùng.
- Không gửi tham số mới thì `/orders`, `/orders/stats`, `/orders/lots`, `/orders/sales-summary` giữ kết quả cũ.
- Trường mới của lệnh ghi phải bị loại khỏi fingerprint khi null (`OrderMutations.runWithWarnings`).
- Backend viết gọn theo file đang có ở `vn.memay.order`; chữ trên giao diện là tiếng Việt, comment tiếng Anh.
- Branch `claude/order-lot-stock` từ `dev`. Commit không có trailer Co-Authored-By. Không push/merge khi owner chưa yêu cầu.
- Test backend, ở root: `bash code/backend/run-local.sh -B -ntp test -Dtest='<Tên>'`. Test frontend, ở `code/frontend`: `npx ng test --watch=false`. Dữ liệu test là dữ liệu giả.

Viết tắt đường dẫn: `BE` = `code/backend/src/main/java/vn/memay`, `BT` = `code/backend/src/test/java/vn/memay/order`, `FE` = `code/frontend/src/app/features/admin/orders`.

## Review Focus

1. Cùng tên lô nhưng gõ trên Mac/Excel ra Unicode tách dấu (NFD): vẫn là một lô ở card và bộ lọc. (Task 5)
2. Hai tab cùng tăng tồn một cuốn gần như cùng lúc: một bên thành công, bên kia nhận 409, tồn chỉ tăng một lần. (Task 3)
3. Tên lô có `%`, `_`, `+`, `&`, `#`: lọc đúng lô đó, URL tải lại vẫn đúng. (Task 5, 6)
4. Tên lô dài 60 ký tự trên card: cắt bằng dấu ba chấm, số bên phải vẫn đọc được. (Task 6)
5. Gợi ý tên trả về muộn sau khi chủ đã chọn hoặc gõ tên khác: không mở lại danh sách, không đè nội dung. (Task 8)

## File Structure

| File | Trách nhiệm |
|---|---|
| `V52__order_item_lot_any_source.sql` (mới) | Bỏ ràng buộc lô chỉ dành cho sách ngoài |
| `BE/order/OrderLots.java` (mới) | Khóa lô bằng Java và SQL, kiểm tham số lọc |
| `BE/order/OrderDraftService.java` | Lô cho cả hai nguồn; thực hiện tăng tồn khi thêm dòng |
| `BE/catalogue/BookStockService.java` | `restock` có audit riêng |
| `BE/order/OrderQueryService.java` | Lọc lô, số theo lô, danh sách lô, tên sách ngoài |
| `FE/order-item-form/title-suggest.{ts,html,scss}` (mới) | Ô Tên sách có danh sách gợi ý |
| `FE/order-day-sales/*` | Dòng lô trên 3 card |
| `FE/order-list/*` | Ô chọn lô, URL, số theo lô |

---

### Task 1: Ô Lô hàng cho sách website

**Files:**
- Create: `code/backend/src/main/resources/db/migration/V52__order_item_lot_any_source.sql`
- Modify: `BE/order/OrderDraftService.java:95-96`, `FE/order-item-form/order-item-form.{ts,html}`, comment `lotLabel` ở `FE/order-models.ts`
- Test: `BT/OrderMigrationTest.java`, `BT/OrderDraftTest.java`, `BT/OrderPickupCorrectionTest.java`, `FE/order-item-form/order-item-form.spec.ts`

**Interfaces:**
- Produces: `POST/PATCH …/items` nhận `lotLabel` cho `CATALOG` và `MANUAL`; trống = xóa lô.

- [ ] **Step 1: Viết test backend.** Thay phần cuối của `outsideBookLot…RefusedForWebsiteBooks` (đổi tên test, bỏ "RefusedForWebsiteBooks"), thêm:
```java
// OrderMigrationTest: migrate 51, thêm một dòng MANUAL có lô, migrate 52
@Test void v52AllowsLotsOnWebsiteBooksAndKeepsOldOnes() // lô cũ giữ nguyên; gán lot_label cho dòng CATALOG được; category_id cho CATALOG vẫn DataIntegrityViolationException
// OrderDraftTest
@Test void websiteBookKeepsItsOwnLotPerLine() // stock 2; hai dòng cùng MM, lô "Lô 3" và " Lô 5 " -> containsExactly("Lô 3","Lô 5"); sửa giá kèm "Lô 3" -> vẫn "Lô 3"; sửa với "" -> null
// OrderPickupCorrectionTest
@Test void websiteLineLotCanBeCorrected() // PICKUP + COMPLETED, dòng CATALOG, "Lô 3" -> "Lô 5": lưu được, ghi chú ITEM_CORRECTED chứa "Lô hàng Lô 3 → Lô 5"
```
- [ ] **Step 2: Chạy** `-Dtest='OrderMigrationTest,OrderDraftTest,OrderPickupCorrectionTest'`. Expected: các test mới FAIL.
- [ ] **Step 3: Sửa backend.** V52 chỉ có `ALTER TABLE order_items DROP CONSTRAINT order_items_lot_manual_check;`. `writeItem`: `lot=text(r.lotLabel(),"lotLabel",60,false)` cho cả hai nguồn, xóa dòng ném lỗi "Lô hàng chỉ dành cho sách ngoài". Chạy lại, Expected: PASS.
- [ ] **Step 4: Viết test frontend.** Test cũ "has no lot box for website books" đổi thành test đầu; test lô sách ngoài đang gán thẳng `c.model.sourceType='MANUAL'` phải gọi thêm `c.sourceChanged()`.
```ts
it('offers an empty lot box for website books and sends what was typed') // open(withLots): model.lotLabel ''; input[name=lot] có list order-lots; '  Lô 12 ' -> saved lotLabel 'Lô 12'
it('gives each source its own lot') // MANUAL -> 'Lô Mỹ 11'; về CATALOG -> ''; lại MANUAL -> 'Lô Mỹ 11'
it('keeps the typed lot when an outside book turns into a suggested website book') // lot 'Lô 9', pickSuggestion(book) -> 'Lô 9'
it('keeps the lot of a saved website line when another field changes') // item CATALOG lotLabel 'Lô 3', đổi giá -> saved lotLabel 'Lô 3'
```
- [ ] **Step 5: Chạy test frontend.** Expected: test mới FAIL.
- [ ] **Step 6: Sửa form.** Field riêng `private manualLot=''`. `open` dòng mới: `lotLabel=''`, `manualLot=lastLot(order)`. `sourceChanged`: sang CATALOG thì `manualLot=lotLabel; lotLabel=''`; sang MANUAL thì `lotLabel=manualLot`. `pickSuggestion`: gán `manualLot=lotLabel`, không đổi `lotLabel`. `submit` gửi `lotLabel.trim()||null` cho cả hai nguồn. HTML: bỏ `@if` quanh ô Lô hàng và bỏ `<span aria-hidden="true">` giữ chỗ.
- [ ] **Step 7: Chạy lại** test frontend. Expected: PASS. Commit: `feat(order): record the lot of website books per order line`

---

### Task 2: Cột Lô hàng trong file Excel

**Files:**
- Create: `BE/order/OrderLots.java`
- Modify: `BE/order/{OrderExcelFormat,OrderExcelExport,OrderSheetReader,OrderLineMatcher,OrderImportPlanner,OrderImportService}.java`, `FE/order-import/order-import.ts:20,173`, `FE/order-values.ts`
- Test: `BT/{OrderExcelExportTest,OrderSheetReaderTest,OrderLineMatcherTest,OrderImportPlannerTest,OrderImportServiceTest}.java`, `FE/order-import/order-import.spec.ts`, `BT/OrderLotsTest.java` (mới)

**Interfaces:**
- Consumes: Task 1.
- Produces: `static String OrderLots.key(String label)` (null/trống → `""`; NFD, hạ chữ thường theo `Locale.ROOT`, gộp khoảng trắng, trim). `OrderLineMatcher.Web(long itemId,String bookCode,String title,long unitPrice,LocalDate soldOn,String lot)` và `Row(int row,Long itemId,String bookCode,String title,Long unitPrice,LocalDate soldOn,String lot)`. Frontend `lotName(label: string): string` và `lotKey(label: string): string` ở `order-values.ts`.

- [ ] **Step 1: Viết test.** Sửa test cũ theo tên cột mới; `catalogLineKeepsTitleLotAndCategory` đổi như dưới.
```java
// OrderLotsTest
@Test void keyIgnoresCaseSpacesAndUnicodeForm() // "LÔ A", "Lô  a ", NFD của "Lô A" cùng key; "Lô Á", "A" khác; "ĐỢT 1" = "đợt 1"; null -> ""
// OrderExcelExportTest: HEADERS có "Lô hàng" ở vị trí 7
@Test void lotCellIsOpenForWebsiteBooksUntilTheOrderIsLocked() // CATALOG: KEEPING ô trắng, COMPLETED ô xám
// OrderSheetReaderTest
@Test void readsBothLotHeadersAndPrefersTheNewOne() // chỉ "Lô" -> đọc được; có cả hai, "Lô" đứng trước -> lấy "Lô hàng"; "Ghi chú" không đọc
// OrderLineMatcherTest
@Test void sameBookPairsByPriceThenLotThenDate() // ba ca: giá thắng lô+ngày; lô thắng ngày; lô so bằng OrderLots.key; một bên trống không cộng điểm
// OrderImportPlannerTest
@Test void catalogLineTakesLotButKeepsTitleAndCategory() // đổi lô và tên -> một Change với diff("lot",null,"Lô 2"); warning "Dòng 2: Tên sách và Thể loại của sách MM giữ theo kho sách."
@Test void newWebsiteLineTakesLotFromFile() // add(...,bookCode,null,"Lô 4",...) -> change.lot() "Lô 4", không có warning; lô 61 ký tự -> issue cột "Lô hàng"
// OrderImportServiceTest
@Test void saleDateChangeKeepsWebsiteLot() // dòng CATALOG lô "Lô 3", chỉ sửa Ngày bán -> confirm -> lot_label vẫn "Lô 3"
@Test void websiteLotImportsOnceThenIsUnchanged() // sửa lô -> confirm -> xuất lại rồi preview: orders rỗng
```
```ts
// order-import.spec.ts
it('shows the lot of a new website book') // dòng ADD CATALOG lô 'T11' -> bắt đầu bằng 'Alpha · MM-000001 · Lô T11 ×1 '
// lotName: 'Lô A' -> 'Lô A'; 'lô a' -> 'lô a'; 'T11' -> 'Lô T11'; lotKey('LÔ  A') === lotKey('lô a')
```
- [ ] **Step 2: Chạy** `-Dtest='OrderLotsTest,OrderExcelExportTest,OrderSheetReaderTest,OrderLineMatcherTest,OrderImportPlannerTest,OrderImportServiceTest'` và test frontend. Expected: test mới FAIL.
- [ ] **Step 3: Sửa.**
  - `OrderExcelFormat.HEADERS`: `"Lô"` → `"Lô hàng"`. `OrderSheetReader.header`: sau khi quét hàng tiêu đề, nếu chưa có `"Lô hàng"` thì nhận ô chuẩn hóa bằng `"Lô"`. `OrderImportService.COLUMNS` và mọi issue cột `"Lô"` → `"Lô hàng"`.
  - `OrderExcelExport`: cột 7 dùng `open` thay cho `text`.
  - `take` của matcher: điểm giá 4, lô 2, ngày 1; lô chỉ tính khi cả hai không trống.
  - `existing`: xét lô ngoài khối `line.manual()`. `added`: lấy và kiểm độ dài lô cho cả hai nguồn. `keptByCatalogue` chỉ còn khi tên hoặc thể loại khác, đổi câu như test.
  - `OrderImportService.update`: luôn gửi `c.lot()`.
  - `order-import.ts`: nhãn `'Lô hàng'`; tên dòng của cả hai nguồn thêm `' · '+lotName(c.lot)` khi có lô.
- [ ] **Step 4: Chạy lại.** Expected: PASS. Commit: `feat(order): export and re-import the lot of website books`

---

### Task 3: Tăng tồn cùng lúc thêm dòng (backend)

**Files:**
- Modify: `BE/catalogue/BookStockService.java`, `BE/order/{OrderDtos,OrderDraftService,OrderMutations,OrderController}.java`
- Test: `BT/OrderRestockTest.java` (mới, extends `OrderTestSupport`), `BT/OrderApiTest.java`

**Interfaces:**
- Produces: `ItemRequest` thêm ở cuối `Long addStock,Long expectedStock`; giữ constructor 13 tham số hiện có làm constructor phụ. `public void BookStockService.restock(long id,long expected,long add,AdminUser actor)`: tồn khác `expected` → `AdminApiException(409,"stock_changed")`, còn lại tăng tồn, audit action `ORDER_RESTOCK`.

- [ ] **Step 1: Viết test.** Helper `add(order, book, qty, addStock, expectedStock)` đọc version đơn hiện tại; `stock(book)` là tổng `book_variant.stock`.
```java
@Test void keepingOrderTakesTheRestockedCopy() // tồn 0, KEEPING, add(1,+1,0): stock 0, reservation ACTIVE 1, một dòng
@Test void draftOrderLeavesTheCopyOnSale() // tồn 0, DRAFT, add(1,+1,0): stock 1, availability AVAILABLE; xóa dòng -> stock vẫn 1
@Test void addsExactlyTheShortage() // DRAFT tồn 1, đã có dòng 1 cuốn, thêm 3 -> cần +3; KEEPING tồn 1, đã giữ 2, thêm 3 -> cần +2; gửi số khác -> 400 addStock
@Test void changedStockRefusesAndWritesNothing() // expectedStock 0 nhưng tồn 1 -> 409 stock_changed; tồn, số dòng, version đơn không đổi
@Test void failureAfterRestockRollsBack() // KEEPING, sách thiếu gram và request không có gram -> 400 unitWeightGrams; stock vẫn 0
@Test void sameRequestRestocksOnce() // gọi addItem hai lần cùng requestId -> tồn và dòng như một lần
@Test void twoTabsRestockingTheSameBookHaveOneWinner() // hai đơn DRAFT, CyclicBarrier như OrderStockConcurrencyTest; một thành công, một stock_changed; stock 1
@Test void hiddenBookStaysHidden() // listing ARCHIVED -> vẫn ARCHIVED
@Test void writesOwnAuditAndOrderNote() // audit BOOK action ORDER_RESTOCK trước 0 sau 1; order_action_notes operation ORDER_RESTOCK, reason "Tăng tồn nhanh MM-…: 0 → 1"
@Test void refusesRestockWhereItDoesNotBelong() // chỉ một trường, addStock 0, expectedStock -1, MANUAL, updateItem -> 400 addStock
// OrderApiTest
@Test void restockFieldsMustBeIntegers() // "addStock":"1" -> 400 field addStock
```
- [ ] **Step 2: Chạy** `-Dtest='OrderRestockTest,OrderApiTest'`. Expected: FAIL vì chưa có trường.
- [ ] **Step 3: Sửa.**
  - `restock`: `@Transactional(propagation=MANDATORY)`, `requireActiveOwner`, khóa sách, so tồn, kiểm `stockLimit` (409 `stock_capacity_conflict`), ghi qua `write(...)` với action mới.
  - `writeItem`, đầu hàm: kiểm cặp trường theo test cuối. Trong nhánh CATALOG, sau `stock.lockAll(locks)`: tính `needed = quantity + (DRAFT ? desired.getOrDefault(book,0) : 0) − tồn`. Tồn khác `expectedStock` → 409 trước; rồi `addStock != needed` → 400; rồi `restock` và `db.note(id,"ORDER_RESTOCK",…)`.
  - `OrderMutations`: bỏ `addStock`, `expectedStock` khỏi map khi null. `OrderController.INTEGERS`: thêm hai tên.
- [ ] **Step 4: Chạy lại**, thêm `OrderMutationTest,OrderStockConcurrencyTest,OrderKeepTest`. Expected: PASS. Commit: `feat(order): restock a website book while adding it to an order`

---

### Task 4: Nút tăng tồn trong form thêm sách

**Files:**
- Modify: `FE/order-models.ts` (`ItemWrite`), `FE/order-values.ts` (`orderError`), `FE/order-item-form/order-item-form.{ts,html,scss}`, `FE/order-detail/order-detail.ts` (nhánh `error` của `retry`)
- Test: `FE/order-item-form/order-item-form.spec.ts`, `FE/order-detail/order-detail.spec.ts`

**Interfaces:**
- Consumes: hai trường ở Task 3.
- Produces: `ItemWrite.addStock?: number | null; expectedStock?: number | null`. Trên `OrderItemForm`: `shortage(): number`, `restocking(): boolean`, `toggleRestock(): void`, `stockChanged(): void`.

- [ ] **Step 1: Viết test.**
```ts
it('offers exactly the missing copies') // stock 0, SL 1 -> 'Có thêm 1 cuốn, tăng tồn 0 → 1'; stock 1, SL 3 -> 'Có thêm 2 cuốn, tăng tồn 1 → 3'; stock 3, SL 1 -> không có nút
it('counts the same book already in a draft but not in a kept order') // đơn có dòng bookCopyId '6' SL 1, stock 1, SL 1: DRAFT thiếu 1, KEEPING thiếu 0
it('sends the restock only after it was confirmed') // chưa bấm -> addStock null, expectedStock null; đã bấm -> 1 và 0; aria-pressed 'true', chữ 'Sẽ tăng tồn 0 → 1 khi thêm vào đơn · Bỏ'
it('forgets the confirmation when the quantity or the book changes') // 1 -> 2 -> 1: restocking() false; changeBook -> false
it('warns about copies kept for orders') // reservedQuantity 1 -> 'Đang giữ 1 cuốn cho đơn keep. Chỉ tăng khi có thêm cuốn ngoài số này.'; 0 -> không có
it('has no restock for outside books or when editing a line')
it('reads the new stock after a refusal and keeps the typing') // stockChanged(): api.catalog('MM-000006') trả stock 1 -> chosen().stock 1, restocking() false, giá/SL/lô giữ nguyên
// order-detail.spec.ts
it('asks the form to re-read stock when adding fails on stock') // itemAdd + 409 stock_changed và stock_conflict -> gọi stockChanged một lần; itemUpdate + stock_conflict -> không gọi
```
- [ ] **Step 2: Chạy test frontend.** Expected: FAIL.
- [ ] **Step 3: Sửa.**
  - `shortage()` = 0 khi đang sửa dòng, không phải CATALOG, chưa chọn sách hoặc SL sai; còn lại theo spec §3.1, không âm.
  - Xác nhận lưu `{ bookId, add, expectedStock }`; `restocking()` chỉ đúng khi cả ba còn khớp `chosen()` và `shortage()`. Xóa xác nhận ở `(ngModelChange)` của SL, `choose`, `pickSuggestion`, `changeBook`, `sourceChanged`, `open`.
  - Nút nằm trong `.picked`, dưới `summary`. Không chặn nút "Thêm vào đơn" khi chưa xác nhận: server vẫn là bên quyết định.
  - `stockChanged()`: gọi `api.catalog(bookCode)`, lấy đúng `id`, chỉ `chosen.set(fresh)` nếu vẫn là cuốn đó; lỗi tải thì giữ số cũ.
  - `orderError`: `stock_changed: 'Tồn vừa thay đổi. Kiểm tra số mới rồi xác nhận lại.'`
- [ ] **Step 4: Chạy lại.** Expected: PASS. Commit: `feat(order): confirm extra copies inside the add-book form`

---

### Task 5: Lọc và cộng số theo lô (backend)

**Files:**
- Modify: `BE/order/{OrderLots,OrderDtos,OrderQueryService,OrderController}.java`
- Test: `BT/OrderListApiTest.java`, `BT/OrderSalesSummaryApiTest.java`, `BT/OrderLotsTest.java`; `BT/OrderDraftTest.java` đổi `recentLots(owner)` thành `lots(false,owner)`

**Interfaces:**
- Consumes: `OrderLots.key` (Task 2).
- Produces:
  - `static String OrderLots.sql(String expr)`: biểu thức cho kết quả bằng `key(...)`: `btrim(regexp_replace(replace(lower(normalize(<expr>,NFD)),'Đ','đ'),'\s+',' ','g'))`.
  - `OrderFilter` thêm ở cuối `String lot,Boolean noLot`; hai constructor phụ hiện có truyền null.
  - `LotSales(String label,long books,long bookAmountVnd,long weightGrams,long booksMissingWeight)`; `SalesSummary` thêm ở cuối `boolean allDates,List<LotSales> lots`.
  - `salesSummary(String soldFrom,String soldTo,boolean all,String lot,Boolean noLot,AdminUser actor)`; `lots(boolean all,AdminUser actor)` thay `recentLots(actor)`.
  - Query string: `lot`, `noLot=true`, `all=true` đúng spec §4.4.

- [ ] **Step 1: Viết test.** Gán lô bằng `update order_items set lot_label=?`.
```java
// OrderLotsTest, có database
@Test void sqlAndJavaAgree() // mọi nhãn ở keyIgnoresCase…, cộng "100%_+&#", tab giữa chữ: select OrderLots.sql("cast(? as text)") = key(nhãn)
// OrderSalesSummaryApiTest
@Test void splitsEveryFigureByLotAndAddsUp() // "Lô A" 2 cuốn, "LÔ  a" 1, NFD "Lô A" 1, "Lô B" 3, không lô 5 (có dòng thiếu gram): 3 phần tử, thứ tự A(4), B(3), null cuối dù nhiều cuốn nhất; tổng 4 cột bằng số lớn; label là cách viết của dòng thêm mới nhất
@Test void countsOneLotOnOneDayOrOnAllDates() // lot=Lô A -> hôm nay; lot=Lô A&all=true -> cả ngày cũ, allDates true, soldFrom/soldTo null; lots rỗng; đơn CANCELLED không tính
@Test void countsLinesWithoutLot() // noLot=true
@Test void withoutNewParametersNothingChanges() // hôm nay, allDates false, các số như trước
@Test void refusesContradictions() // all=true kèm soldFrom -> 400 soldFrom; lot kèm noLot -> 400 lot; lot 61 ký tự -> 400 lot
// OrderListApiTest
@Test void filtersOrdersAndTabCountsByLot() // "lô a" tìm ra "Lô A"; không ra "Lô Á" hay "A"; noLot ra đơn có ít nhất một dòng thiếu lô; stats theo lô
@Test void lotAndSaleDateMustBeOnTheSameLine() // đơn có dòng Lô A hôm qua + dòng Lô B hôm nay: lot=Lô A&soldFrom=hôm nay -> không ra
@Test void matchedItemsAreTheBooksOfThatLot() // đơn 3 dòng, 1 dòng Lô A -> matchedItems đúng 1
@Test void lotNamesWithSymbolsMatchExactly() // "T7 100%_+&#" (URL-encode) chỉ ra đúng đơn đó
@Test void listsLotsOncePerKeyNewestFirst() // mặc định 10; all=true đủ 12 lô; "Lô A"/"lô a" một phần tử theo cách viết mới nhất
@Test void staffCannotUseLotQueries() // 403
```
- [ ] **Step 2: Chạy** `-Dtest='OrderLotsTest,OrderSalesSummaryApiTest,OrderListApiTest'`. Expected: FAIL.
- [ ] **Step 3: Sửa.**
  - `where`: gom điều kiện `soldFrom/To` và lô vào **một** `exists(select 1 from order_items si …)`. `matchedItems` nhận thêm lô và chạy khi có từ tìm, ngày bán hoặc lô. `stats` phải truyền lại `lot`, `noLot` trong `OrderFilter` nó dựng.
  - `salesSummary`: giữ câu tổng hiện có, thêm điều kiện lô; câu thứ hai `group by` khóa lô, `order by (khóa is null), books desc, amount desc, khóa`, nhãn lấy `array_agg(lot_label order by added_at desc,id desc)`. Hai câu chạy trong một `@Transactional(readOnly=true, isolation=REPEATABLE_READ)` để các dòng luôn cộng bằng tổng.
  - `lots`: gộp theo khóa, sắp theo lần dùng mới nhất, `limit` 10 hoặc 500.
- [ ] **Step 4: Chạy lại**, thêm `OrderDraftTest,DashboardServiceTest`. Expected: PASS. Commit: `feat(order): filter orders and split day sales by lot`

---

### Task 6: Lô trên 3 card và trong Bộ lọc (frontend)

**Files:**
- Modify: `FE/order-models.ts`, `FE/order-api.ts`, `FE/order-day-sales/order-day-sales.{ts,html,scss}`, `FE/order-list/order-groups.ts`, `FE/order-list/order-list.{ts,html,scss}`
- Test: `FE/order-day-sales/order-day-sales.spec.ts`, `FE/order-list/order-groups.spec.ts`, `FE/order-list/order-list.spec.ts`

**Interfaces:**
- Consumes: API ở Task 5; `lotName`, `lotKey` (Task 2).
- Produces:
  - `type LotPick = { lot: string } | { noLot: true }`; `OrderFilter` thêm `lot?: string; noLot?: '' | 'true'`; hàm `lotOf(f: OrderFilter): LotPick | null` ở `order-groups.ts`.
  - `OrderApi.salesSummary(from: string, to: string, lot: LotPick | null)`: có lô mà không có ngày thì gửi `all=true`. `OrderApi.lots(all = false)`.
  - `OrderDaySales`: input `lot: LotPick | null`; output `pick: DayRange` giữ nguyên, thêm output `pickLot: { range: DayRange; lot: LotPick }`.

- [ ] **Step 1: Viết test.**
```ts
// order-day-sales.spec.ts
it('lists lots in the same order on every card') // A 10, B 6, null 3 -> card 1 ['Lô A 10','Lô B 6','Chưa có lô 3'], card 2 tiền, card 3 khối lượng
it('shows three lots, then all of them on every card at once') // 5 lô + null: 3 dòng + 'Xem thêm 2 lô' + 'Chưa có lô'; bấm ở card 2 -> cả 3 card đủ 5
it('shows no lots when none was recorded') // lots chỉ có label null, hoặc rỗng
it('names the lot and the days it counted') // 'Sách bán Lô A · hôm nay'; allDates -> 'Sách bán Lô A · tất cả các ngày'; noLot -> 'Sách bán chưa có lô · hôm nay'; 'T11' -> 'Sách bán Lô T11 · …'
it('keeps the old title until the numbers of the new lot arrive')
it('hands over the lot with the days of the card, outside the card button') // pickLot; button.day-card không chứa button nào
// order-groups.spec.ts
it('round-trips a lot through the URL') // 'T7 100%_+&#' giữ nguyên; noLot=true thắng khi có cả hai; lô 61 ký tự bị bỏ
// order-list.spec.ts
it('filters by a lot clicked on a card') // tab Tất cả, soldFrom/soldTo của card, lot; giữ q
it('adds a lot from the filter row without touching tab, dates or search')
it('offers every lot and keeps one from the URL that differs in spelling') // lots(true) gọi khi mở Bộ lọc; URL 'lô a', danh sách 'Lô A' -> option 'Lô A' được chọn; lô không có trong danh sách -> thêm làm option
it('clears lot and book-added days from the card and from Xóa lọc')
it('counts all dates for a lot without a book-added range') // lot + createdFrom -> salesSummary('', '', { lot: 'Lô A' })
it('marks the filter button while a lot is active')
```
- [ ] **Step 2: Chạy test frontend.** Expected: FAIL. Test cũ gọi `salesSummary('', '')` đổi thành `('', '', null)`.
- [ ] **Step 3: Sửa card.** Mỗi card thành `div.day-card-box` (giữ viền, vạch xanh, trạng thái nhấn) chứa một lớp `div.day-card-body`, trong đó là `button.day-card` như cũ và `ul.card-lots` bên cạnh; mỗi dòng một `button`. Một signal `expanded` chung. Lưu `{ summary, lot }` cùng lúc khi nhận phản hồi để tiêu đề luôn khớp số. `lots` có thể thiếu khi backend cũ: coi như rỗng.
- [ ] **Step 4: SCSS.** `.day-card-box` là container (`container-type: inline-size`); `.day-card-body` xếp ngang từ 340px, phần lô ở bên phải (tối đa 55% chiều rộng), hẹp hơn thì xuống dưới. Tên lô `text-overflow: ellipsis` và có `title`; số không co.
- [ ] **Step 5: Sửa danh sách.** `active` của card = có `soldRange()` hoặc `lotOf(filter())`; bấm card khi đang active xóa cả hai, `clearFilters` cũng vậy. Các nút Hôm nay/Hôm qua và đổi loại ngày giữ lô. Chấm báo và nút Xóa lọc hiện khi có ngày **hoặc** lô; URL có lô thì không tự mở Bộ lọc. Ô chọn dùng `lotKey` để khớp.
- [ ] **Step 6: Chạy lại.** Expected: PASS. Commit: `feat(order): show and filter day sales by lot`

---

### Task 7: API tên sách ngoài đã nhập

**Files:**
- Modify: `BE/order/{CatalogMatchService,OrderQueryService,OrderController,OrderDtos}.java`
- Test: `BT/OrderManualTitlesApiTest.java` (mới)

**Interfaces:**
- Produces: `GET /orders/manual-titles?q=` → `List<ManualTitle>`; `ManualTitle(String title,long unitPriceVnd,Long unitWeightGrams,String categoryCode,String categoryName,String lotLabel)`; `OrderQueryService.manualTitles(String q,AdminUser actor)`.

- [ ] **Step 1: Viết test.**
```java
@Test void emptyQueryGivesTenNewestTitles() // 12 tên -> 10, mới nhất trước
@Test void oneRowPerTitleWithItsLatestLine() // "Bé Học Chữ" 50.000 rồi "be hoc chu!" 45.000 -> một dòng, title/giá/gram/lô/thể loại của lần sau
@Test void everyTypedWordStartsATitleWord() // "hoc ch" và "ch hoc" ra "Bé Học Chữ"; "oc" không ra; "100%" không ra mọi tên
@Test void skipsWebsiteBooksAndTrashedOrdersButKeepsCancelledOnes()
@Test void onlyPunctuationGivesNothing() // q="???" -> []
@Test void guardsLengthAndRole() // 301 ký tự -> 400 q; STAFF 403
```
- [ ] **Step 2: Chạy** `-Dtest='OrderManualTitlesApiTest'`. Expected: FAIL 404.
- [ ] **Step 3: Sửa.** Biến hằng `TITLE` của `CatalogMatchService` thành `static String titleSql(String column)` (hai tham số `translate` giữ nguyên) để dùng chung, không viết lại chuẩn hóa. Truy vấn: CTE tên đã chuẩn hóa → `distinct on (n) … order by n,added_at desc,id desc` → lọc mỗi từ bằng `' '||n like '% <từ>%'` → `order by added_at desc,id desc limit 10`. Từ lấy từ `TitleMatch.normalize(q)`, tối đa 12.
- [ ] **Step 4: Chạy lại**, thêm `OrderCatalogMatchTest,TitleMatchTest`. Expected: PASS. Commit: `feat(order): list outside book titles entered before`

---

### Task 8: Gợi ý trong ô Tên sách

**Files:**
- Create: `FE/order-item-form/title-suggest.{ts,html,scss,spec.ts}`
- Modify: `FE/order-item-form/order-item-form.{ts,html}`, `FE/order-api.ts`, `FE/order-models.ts`
- Test: thêm `FE/order-item-form/order-item-form.spec.ts`

**Interfaces:**
- Consumes: API Task 7.
- Produces: `interface ManualTitle` cùng trường với backend; `OrderApi.manualTitles(q: string)`; component `app-title-suggest` với input `value: string`, `suggest: boolean`, output `valueChange: string`, `picked: ManualTitle`. `OrderItemForm.titlePicked(t: ManualTitle)`, `lastPrice: number | null`.

- [ ] **Step 1: Viết test.**
```ts
// title-suggest.spec.ts (fake timers)
it('shows recent titles on focus and filters 200 ms after typing') // '' ngay khi focus; gõ 'be ho' -> một lần gọi sau 200ms
it('shows price, weight and lot of the last sale') // 'Bé Học Chữ · 45.000đ · 250 g · Lô A'; không có lô thì bỏ phần lô
it('keeps the typed title on Enter until an arrow key picks a row') // Enter không có activedescendant: không chặn phím, không emit picked; ArrowDown + Enter: picked, preventDefault
it('closes the list on Escape before the dialog') // lần 1 preventDefault + stopPropagation; lần 2 không chặn
it('ignores a late answer after picking, typing on or leaving') 
it('stays a plain box when loading fails or suggestions are off') // suggest=false: không gọi API
// order-item-form.spec.ts
it('fills title, weight and category but not price or lot') // đang có giá 50000, lô 'Lô 9', thể loại khác -> chỉ ba ô đổi; categoryCode null -> ô thể loại trống; hiện 'Lần trước: 45.000đ'; api.matches chạy với tên mới
it('drops the last price once the title is edited, the source changes or the form reopens')
it('does not suggest while editing a line')
```
- [ ] **Step 2: Chạy test frontend.** Expected: FAIL.
- [ ] **Step 3: Viết component.** Chứa cả `<label>` "Tên sách *", `input[name=title]` (`maxlength=300`, `[value]`/`(input)`, không `ngModel`) và `ul role="listbox"` ngoài label. `styleUrls` gồm `../orders.scss`, `../order-picker.scss`, `./order-item-form.scss` và file riêng, vì style của form cha không vào component con. Dòng chưa được tô sẵn (`active = -1`); chọn bằng `mousedown.preventDefault` + `click` như ô Thể loại; mỗi dòng cao tối thiểu 44px.
- [ ] **Step 4: Nối vào form** thay ô Tên sách hiện có, `suggest = !item`. `titlePicked` đặt `title`, `unitWeightGrams`, `categoryCode`, `categoryText` (nhãn từ `categories()`, thiếu thì `categoryName`), `lastPrice`, rồi gọi `titleChanged`. "Lần trước: …" nằm dưới ô Đơn giá.
- [ ] **Step 5: Chạy lại.** Expected: PASS, gồm test in đậm tiêu đề có sẵn. Commit: `feat(order): suggest outside book titles entered before`

---

### Task 9: Kiểm chứng và tài liệu

**Files:**
- Modify: `docs/product/ORDER_ITEMS.md` (§1, §4, §4.1, §6 và mục tăng tồn, gợi ý tên), `docs/context/DATA.md` (V52), `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/verification/ORDER_VERIFICATION.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`, `docs/README.md`

- [ ] **Step 1: Chạy toàn bộ:** `bash code/backend/run-local.sh -B -ntp test`, `npx ng test --watch=false`, `npx ng build`. Expected: 0 lỗi; ghi số test thật vào log.
- [ ] **Step 2: Kiểm trình duyệt local** (`me_may_dev`, đăng nhập OWNER thử, dữ liệu giả) ở màn rộng và 390px: từng dòng của spec §7, gồm bàn phím. Ghi ca nào chưa kiểm được.
- [ ] **Step 3: Kiểm Excel:** xuất, sửa lô sách website bằng một chương trình bảng tính thật, nhập lại; nhập một file có cột `Lô` cũ.
- [ ] **Step 4: Cập nhật tài liệu.** Gộp contract vào ORDER_ITEMS (≤ 400 dòng). ROLLOUT_CHECKS: V52, backend trước frontend, tải lại trang quản trị, không quay lại backend cũ sau khi đã ghi lô sách website. Giữ spec và plan tới khi owner nghiệm thu.
- [ ] **Step 5: Review cả branch**, sửa lỗi tìm được kèm test. Commit: `docs(order): record lots, quick restock and title suggestions`
