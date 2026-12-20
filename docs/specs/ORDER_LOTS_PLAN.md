# Danh sách Lô hàng có quản lý — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dòng sách chỉ nhận lô có trong danh sách; chủ tạo lô có chủ ý, đổi tên, và xóa lô sai bằng cách gộp vào lô đúng.

**Architecture:** Bảng `order_lot` là danh sách lô; `order_items.lot_label` vẫn giữ tên nên lọc, card và Excel đọc như cũ.
`OrderLotService` là nơi duy nhất tra, tạo, đổi tên, gộp. Frontend thay `datalist` bằng ô chọn `LotPicker` và thêm hộp `LotManager`.

**Tech Stack:** Spring Boot JDBC, PostgreSQL/Flyway, JUnit/AssertJ (`OrderTestSupport`); Angular standalone/signals, Vitest.

**Spec:** [ORDER_LOTS.md](ORDER_LOTS.md) (owner duyệt 20/12/2026). Đọc cả spec trước khi làm.

## Global Constraints

- Branch `claude/order-lots` tạo từ `dev`; tích hợp vào `dev`, không đụng `main`. Commit không có Co-Authored-By.
- `docs/` đang có thay đổi COMBO/VISUAL_SEARCH của việc khác chưa commit: không đưa vào commit của việc này.
- Không thêm dependency. Chữ UI tiếng Việt đúng như spec. Dữ liệu test tổng hợp.
- Chỉ OWNER; STAFF nhận 403. Tên lô 1–60 ký tự sau khi bỏ khoảng trắng hai đầu.
- Gộp, đổi tên không đổi tiền, tồn, ngày bán, `checked_at`, version đơn.
- Migration chỉ thêm, không sửa `order_items`. Trước Task 1 kiểm `ls code/backend/src/main/resources/db/migration` và
  branch đang mở; kế hoạch này ghi V55, nếu đã bị dùng thì lấy số trống kế tiếp ở mọi chỗ.
- Backend deploy trước frontend. `GET /orders/lots` giữ dạng `string[]`.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (từ
  `code/frontend`): `npm test -- --include='src/app/features/admin/orders/**/*.spec.ts'`.

## Review Focus

1. Đơn đang lưu dở (chưa commit) mang lô sai đúng lúc chủ gộp lô đó: sau cùng không dòng nào còn tên sai (Task 3).
2. Tách một phần dòng sách trong lúc gộp: dòng mới ở đơn mới cũng mang lô đúng (Task 3).
3. Danh sách lô tải lỗi: ô Lô hàng vẫn cho lưu tên đang có, server là nơi kiểm, không khóa cả form (Task 5).
4. Gõ tên lô bằng bộ gõ tiếng Việt rồi Enter khi chữ chưa chốt: nhận đúng lô đầy đủ, không báo lô lạ (Task 5).
5. Mất phản hồi khi gộp rồi bấm lại: báo lô không còn và tải lại danh sách, không gộp nhầm lô khác (Task 6).

## File Structure

| File | Vai trò |
|---|---|
| `…/db/migration/V55__order_lots.sql` | Tạo mới: bảng và nạp lô đang dùng |
| `order/OrderLots.java` | Thêm `similarKey` cạnh `key` |
| `order/OrderLotService.java` | Tạo mới: tra, tạo, đổi tên, gộp/xóa, khóa |
| `order/OrderLotController.java` | Tạo mới: `/orders/lots/manage`, tạo, sửa, xóa |
| `order/OrderDraftService.java`, `OrderCorrectionService.java`, `OrderSplitService.java` | Ghi dòng qua danh sách lô |
| `order/OrderImportPlanner.java`, `OrderImportService.java` | Kiểm lô trong Excel |
| `audit/AuditService.java` | Thêm `recordLot` |
| `orders/order-item-form/lot-picker.{ts,html,spec.ts}` | Tạo mới: ô chọn lô |
| `orders/lot-manager/lot-manager.{ts,html,scss,spec.ts}` | Tạo mới: hộp Quản lý lô |

Backend ở `code/backend/src/main/java/vn/memay/`, frontend ở `code/frontend/src/app/features/admin/`.

---

### Task 1: Bảng lô, tra và tạo lô

**Files:** Create `V55__order_lots.sql`, `OrderLotService.java`; Modify `OrderLots.java`, `OrderDtos.java`, `OrderQueryService.java`
(`lots`), `AuditService.java`; Test: create `OrderLotServiceTest.java`, modify `OrderMigrationTest.java`, `OrderLotsTest.java`,
`OrderListApiTest.java`, `support/OrderTestSupport.java`, `support/PgTestData.java`.

**Interfaces — Produces:**
- `static String OrderLots.similarKey(String label)`
- `record LotRow(String id,String name,long books,Instant lastUsedAt)` trong `OrderDtos`
- `OrderLotService`: `List<String> names(boolean all)`, `List<LotRow> list(AdminUser)`,
  `LotRow create(String name,boolean confirmSimilar,AdminUser)`, `Optional<String> find(String label)` (tên chuẩn theo `key`),
  `void hold()`
- `OrderLotService.SimilarLotException extends AdminApiException` (409 `lot_similar`, field `String similar`)
- `AuditService.recordLot(AdminUser actor,long lotId,String action,Map<String,Object> before,Map<String,Object> after)`
- Test helper `protected void lots(String... names)` trong `OrderTestSupport`; `@BeforeEach` gọi `lots("L")`

- [ ] **Step 1: Viết test migration** `OrderMigrationTest.v55SeedsOneLotPerKeyWithItsLatestSpelling`: migrate tới 54; thêm dòng
  `Lô A` (cũ), `lô  a` (mới hơn), `T7 - 2026`, `T7- 2026`, một dòng `null`; một trong các đơn đã vào Thùng rác; migrate tới 55.

```java
assertThat(jdbc.queryForList("select name from order_lot order by name collate \"C\"",String.class))
 .containsExactlyInAnyOrder("lô  a","T7 - 2026","T7- 2026");
assertThat(jdbc.queryForList("select lot_label from order_items order by id",String.class)).isEqualTo(before);
// key trong bảng phải đúng bằng OrderLots.key(name)
for(var r:jdbc.queryForList("select name,key from order_lot"))assertThat(r.get("key")).isEqualTo(OrderLots.key((String)r.get("name")));
```

- [ ] **Step 2: Viết test `OrderLotsTest.similarKeyIgnoresSpacingAndPunctuation`**

```java
for(String s:new String[]{"T7- 2026","t7-2026","Lô T7 2026","T7–2026"})assertThat(OrderLots.similarKey(s)).as(s).isEqualTo(OrderLots.similarKey("T7 - 2026"));
assertThat(OrderLots.similarKey("Lô Á")).isNotEqualTo(OrderLots.similarKey("Lô A"));
assertThat(OrderLots.similarKey("T8 - 2026")).isNotEqualTo(OrderLots.similarKey("T7 - 2026"));
assertThat(OrderLots.similarKey("Lông vũ")).isNotEqualTo(OrderLots.similarKey("ng vũ"));
assertThat(OrderLots.similarKey("--")).isEqualTo(OrderLots.key("--")); // chỉ có dấu câu thì so bằng key
```

- [ ] **Step 3: Viết `OrderLotServiceTest`**

```java
@Test void createKeepsOneLotPerKey(){var a=service.create("  T7 - 2026 ",false,owner);assertThat(a.name()).isEqualTo("T7 - 2026");
 assertThat(service.create("t7  - 2026",false,owner).id()).isEqualTo(a.id());}
@Test void createAsksAboutANearlyIdenticalName(){service.create("T7 - 2026",false,owner);
 assertThatThrownBy(()->service.create("T7-2026",false,owner)).isInstanceOfSatisfying(OrderLotService.SimilarLotException.class,e->{assertThat(e.error).isEqualTo("lot_similar");assertThat(e.similar).isEqualTo("T7 - 2026");});
 assertThat(service.create("T7-2026",true,owner).name()).isEqualTo("T7-2026");}
@Test void createRefusesBlankAndLongNames() // "", "  ", 61 ký tự → 400 fieldErrors chỉ có "name"
@Test void namesAreNewestUsedFirstAndAnUnusedLotCountsFromItsCreation()
@Test void listCountsCopiesOfEveryOrderIncludingCancelledAndTrashed() // books = tổng quantity
@Test void staffCannotCreate() // 403
```

- [ ] **Step 4: Chạy** `-Dtest='OrderMigrationTest,OrderLotsTest,OrderLotServiceTest'`. Expected: FAIL (chưa có bảng, lớp).
- [ ] **Step 5: Viết `V55__order_lots.sql`**

```sql
CREATE TABLE order_lot (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 name VARCHAR(60) NOT NULL CHECK (btrim(name) <> ''),
 key TEXT NOT NULL UNIQUE CHECK (key <> ''),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 created_by BIGINT REFERENCES admin_user(id)
);
-- Same expression as OrderLots.sql.
INSERT INTO order_lot(name,key,created_at)
SELECT (array_agg(lot_label ORDER BY added_at DESC,id DESC))[1],k,min(added_at)
FROM (SELECT *,btrim(regexp_replace(replace(lower(normalize(lot_label,NFD)),'Đ','đ'),'[\s\u00A0]+',' ','g')) k
      FROM order_items WHERE lot_label IS NOT NULL) l
WHERE k <> '' GROUP BY k;
```

- [ ] **Step 6: Viết code.** `similarKey`: từ `key`, bỏ tiền tố `lô` khi không có chữ theo sau, rồi bỏ mọi ký tự không phải
  `\p{L}\p{N}\p{M}`; rỗng thì trả `key`. `create`: kiểm quyền, `text(name,"name",60,true)`, cùng key thì trả lô cũ, so
  `similarKey` với mọi lô khi chưa xác nhận, `insert … on conflict(key) do nothing`, audit `LOT_CREATE`. `hold()`:
  `select pg_advisory_xact_lock_shared(hashtext('memay.order-lots'))`. `names`/`list` xếp theo
  `coalesce(max(added_at) của dòng cùng key, created_at) desc, id desc`; `names(false)` lấy 10, `names(true)` không giới hạn.
  `recordLot` ghi `audit_event` với `target_type='ORDER_LOT'`, version 0, không gọi `publicCache.changed()`.
- [ ] **Step 7:** `OrderQueryService.lots` gọi `names(all)` sau kiểm quyền. Thêm `order_lot` vào danh sách xóa của `PgTestData.clean` (sau
  `order_items`). Sửa test `lots` cũ trong `OrderListApiTest` để nạp lô bằng `lots(...)`.
- [ ] **Step 8: Chạy** `-Dtest='OrderMigrationTest,OrderLotsTest,OrderLotServiceTest,OrderListApiTest'`. Expected: PASS.
- [ ] **Step 9: Commit** `feat(orders): keep an official list of lots`

### Task 2: Dòng sách chỉ nhận lô trong danh sách

**Files:** Modify `OrderLotService.java`, `OrderDraftService.java` (`writeLine`, `updateCompletedMeta`), `OrderCorrectionService.java`,
`OrderSplitService.java`; Test: `OrderDraftTest.java`, `OrderCorrectionTest.java` và các test gọi service với lô khác `L`.

**Interfaces — Consumes:** `find`, `hold`, `lots(...)`. **Produces:** `String OrderLotService.require(String label)`: gọi `hold()`, kiểm
`text(label,"lotLabel",60,true)`, trả tên chuẩn; không có → 400 `lotLabel` "Chưa có lô này. Bấm Tạo lô mới hoặc chọn lô có sẵn."

- [ ] **Step 1: Viết test trong `OrderDraftTest`**

```java
@Test void aLineOnlyTakesALotFromTheListAndStoresItsListedName(){lots("T7 - 2026");long id=draft();
 lotRefused(()->add(id,0,"T7- 2026"));assertThat(orders.require(id,false).items()).isEmpty();
 add(id,0,"t7  - 2026");assertThat(orders.require(id,false).items().getFirst().lotLabel()).isEqualTo("T7 - 2026");}
@Test void editingALineAlsoChecksTheLot() // updateItem với lô lạ → lotRefused, dòng giữ nguyên
```

  `add(id,version,lot)` là helper mới gọi `drafts.addItem` với sách ngoài 1000đ, SL 1, 100 g.
- [ ] **Step 2:** Thêm vào `OrderCorrectionTest`: `correctionWithAnUnknownLotChangesNothing` → `fieldErrors` chỉ có khóa
  `changes[0].lotLabel`, đơn và tồn giữ nguyên.
- [ ] **Step 3: Chạy** `-Dtest='OrderDraftTest,OrderCorrectionTest'`. Expected: test mới FAIL (lô lạ vẫn lưu).
- [ ] **Step 4: Viết code.** `writeLine` và `updateCompletedMeta` thay `text(...,"lotLabel",...)` bằng `lots.require(...)`.
  `correct` và `split` gọi `lots.hold()` ở dòng đầu của lambda, trước khi xóa, chép hoặc sửa dòng nào.
- [ ] **Step 5:** Chạy `-Dtest='vn.memay.order.*Test'`; test nào fail vì lô chưa có thì thêm `lots("…")` đúng tên test dùng,
  không nới quy tắc. `outsideBookLotIsTrimmedRequiredAndSuggested` cần `lots("Lô Mỹ 11/26")`. Test Excel để Task 4 nếu chỉ khác
  thông báo. Expected: PASS, trừ ca Excel ghi rõ.
- [ ] **Step 6: Commit** `feat(orders): accept only listed lots on book lines`

### Task 3: Đổi tên, gộp và xóa lô

**Files:** Modify `OrderLotService.java`, `OrderDtos.java`; Create `OrderLotController.java`; Test: `OrderLotServiceTest.java`, create
`OrderLotApiTest.java`.

**Interfaces — Produces:**
- `record LotChange(String from,String to,long books)`; `to` là null khi xóa lô trống
- `LotChange rename(long id,String name,boolean confirmSimilar,AdminUser)`
- `LotChange delete(long id,Long expectedBooks,String mergeIntoId,AdminUser)`
- API dưới `/api/v1/admin/orders/lots`: `GET /manage` → `LotRow[]`; `POST` `{name,confirmSimilar}` → `LotRow`; `PUT /{id}`
  `{name,confirmSimilar}` → `LotChange`; `DELETE /{id}` `{expectedBooks,mergeIntoId}` → `LotChange`
- Lỗi: 404 `lot_not_found` (lô nguồn hoặc đích); 409 `lot_similar` kèm `similar`; 409 `lot_exists` (đổi sang tên của lô khác);
  409 `lot_changed` (số cuốn khác `expectedBooks`); 409 `lot_in_use` (còn sách mà thiếu `mergeIntoId`); 400 `mergeIntoId` khi gộp vào chính nó

- [ ] **Step 1: Viết test gộp**

```java
@Test void mergeMovesEveryLineAndLeavesMoneyStockAndVersionsAlone()
// Lô sai có dòng ở đơn Nháp (website), Hoàn tất, Đã hủy và Thùng rác; một dòng viết "t7-  2026".
// delete(sai, tổng cuốn, idĐúng): mọi dòng mang "T7 - 2026"; lô sai mất khỏi names(true); LotChange đúng from/to/books.
// So trước/sau: orders.version, orders.updated_at, sum(stock), unit_price_vnd, sold_on, checked_at không đổi.
// sales-summary theo lô đúng = tổng hai lô trước khi gộp (books, bookAmountVnd, weightGrams).
// audit_event có ORDER_LOT/LOT_MERGE với from, to, lines, books.
@Test void emptyLotIsDeletedAndAUsedLotNeedsATarget()
@Test void deleteAsksAgainWhenTheCountMoved()      // expectedBooks cũ → lot_changed, dữ liệu nguyên
@Test void renameMovesEveryLineAndCanFixSpellingOnly() // "t7"→"T7"; sang tên lô khác → lot_exists; gần giống lô khác → lot_similar
@Test void secondMergeOfTheSameLotIsNotFound()     // gửi lại sau khi mất phản hồi → 404, lô đích giữ nguyên
```

- [ ] **Step 2: Viết test đồng thời** theo mẫu luồng của `OrderStockConcurrencyTest` (hai transaction thật):

```java
@Test void aLineStillBeingSavedIsMovedToo()  // tx A addItem lô sai chưa commit; B gọi delete→gộp phải chờ; A commit; B xong
@Test void aSplitStillBeingSavedIsMovedToo() // tx A split một phần dòng lô sai; kết quả như trên cho cả hai đơn
// cả hai: select count(*) from order_items where lot_label='T7- 2026' bằng 0, không có deadlock
```

- [ ] **Step 3: Viết `OrderLotApiTest`**: đủ bốn endpoint; `lot_similar` trả `similar`; STAFF 403 cho cả bốn; field lạ hoặc
  `name` không phải chữ → 400.
- [ ] **Step 4: Chạy** `-Dtest='OrderLotServiceTest,OrderLotApiTest'`. Expected: FAIL.
- [ ] **Step 5: Viết code.** `rename`/`delete` là `@Transactional`, lấy
  `pg_advisory_xact_lock(hashtext('memay.order-lots'))` trước khi đọc lô; sửa dòng bằng một
  `update order_items set lot_label=? where <OrderLots.sql("lot_label")>=?`. Khóa advisory này thay cho khóa từng lô để dòng đang
  lưu, tách đơn và gộp không khóa chéo nhau. Audit `LOT_RENAME`, `LOT_MERGE`, `LOT_DELETE`.
- [ ] **Step 6: Chạy** `-Dtest='OrderLotServiceTest,OrderLotApiTest,OrderSplitTest,OrderSalesSummaryApiTest'`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(orders): rename lots and merge a mistyped one into the right lot`

### Task 4: Nhập lại Excel theo danh sách lô

**Files:** Modify `OrderImportPlanner.java` (`Draft.existing`, `Draft.added`), `OrderImportService.java` (`confirm`); Test:
`OrderImportPlannerTest.java`, `OrderImportServiceTest.java`.

**Interfaces — Consumes:** `find`, `hold`. Planner đọc danh sách lô một lần cho mỗi lượt `plan(Parsed)`.

- [ ] **Step 1: Viết test planner**

```java
@Test void anUnknownLotSkipsOnlyThatRow()
// issue cột "Lô hàng": "Chưa có lô \"Lô lạ\", tạo trong Quản lý lô."; dòng khác của cùng đơn vẫn thành Change.
// Áp cho: sửa dòng Nháp, sửa dòng Hoàn tất, dòng thêm mới.
@Test void aLotSpelledAnotherWayIsNotAChange()   // web "T7 - 2026", file "t7  - 2026" → unchanged
@Test void theListedNameIsWhatGetsSaved()        // file "lô mới", danh sách "Lô Mới" → Change.lot() = "Lô Mới"
```

- [ ] **Step 2:** `OrderImportServiceTest.aLotMergedAfterThePreviewAsksToCheckAgain`: preview có lô X, gộp X vào Y, confirm bằng
  fingerprint cũ → 409 `fingerprint_mismatch`, không dòng nào đổi.
- [ ] **Step 3: Chạy** `-Dtest='OrderImportPlannerTest,OrderImportServiceTest'`. Expected: FAIL.
- [ ] **Step 4: Viết code.** `confirm` gọi `lots.hold()` ngay sau `lock(...)`, trước `planner.plan`. Ô trống vẫn giữ lô trên
  web. Nạp lô bằng `lots(...)` cho test cũ dùng lô khác `L`.
- [ ] **Step 5: Chạy** lại lệnh Step 3, rồi `-Dtest='vn.memay.order.*Test'`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(orders): check lots of an Excel import against the list`

### Task 5: Ô chọn lô trong hộp Thêm/Sửa sách

**Files:** Create `lot-picker.ts`, `lot-picker.html`, `lot-picker.spec.ts`; Modify `order-item-form.{ts,html,scss,spec.ts}`, `order-api.ts`,
`order-models.ts`, `order-api.spec.ts`, `order-detail/order-detail.{ts,spec.ts}`.

**Interfaces — Produces:**
- `interface LotRow { id: string; name: string; books: number; lastUsedAt: string | null }`, `interface LotChange { from: string; to: string | null; books: number }`
- `OrderApi`: `lotRows(): Observable<LotRow[]>`, `createLot(name: string, confirmSimilar = false): Observable<LotRow>`,
  `renameLot(id, name, confirmSimilar = false): Observable<LotChange>`, `deleteLot(id, expectedBooks: number, mergeIntoId: string | null): Observable<LotChange>`
- `LotPicker` (`app-lot-picker`): input `value: string`, `lots: string[] | null` (null = chưa tải được); output `valueChange: string`,
  `created: string`; input DOM `name="lot"`
- `OrderItemForm.lots: signal<string[] | null>`, `lotUnknown(): boolean`, `reloadLots(): void`

- [ ] **Step 1: Viết `lot-picker.spec.ts`**

```ts
it('lists every lot on focus and filters without accents') // "my" → chỉ "Lô Mỹ 11"
it('picks with arrows and Enter, and Escape closes the list before the dialog')
it('offers to create a name that is not listed') // gõ "T9" → dòng cuối '+ Tạo lô mới "T9"', chọn → createLot('T9', false)
it('asks before creating a nearly identical lot')
// createLot trả 409 {error:'lot_similar', similar:'T7 - 2026'} → 'Đã có T7 - 2026, dùng lô này?' với hai nút
// 'Dùng T7 - 2026' → valueChange 'T7 - 2026'; 'Vẫn tạo lô mới' → createLot(name, true)
it('never offers to create a name that only differs in case or spaces') // "lô  mỹ 11"
it('keeps the typed name and shows the error when creating fails')
```

- [ ] **Step 2: Sửa/thêm test ở `order-item-form.spec.ts`**: `api.lots` được gọi với `true`; bỏ kỳ vọng `datalist`.

```ts
it('cannot save a lot that is not on the list') // 'Lô lạ' → submit không emit; ô báo 'Chọn lô có sẵn hoặc bấm Tạo lô mới'
it('can save once the new lot was created')     // created 'Lô lạ' → lots() có nó, submit emit lotLabel 'Lô lạ'
it('leaves the check to the server when the list did not load') // lots lỗi → lots() null, submit emit
it('takes the lot still being composed by a Vietnamese keyboard') // mẫu 'sunhi' hiện có, thêm 'sunhi' vào danh sách
it('keeps the lot for the next book')           // Thêm và nhập tiếp
```

  Các test cũ gán `lotLabel` ngoài danh sách: bổ sung tên đó vào `lots` của `setup()`.
  Thêm ở `order-detail.spec.ts`: lưu dòng bị 400 `fieldErrors.lotLabel` (lô vừa bị gộp ở tab khác) → hộp hiện đúng câu của
  server, giữ nội dung đang nhập và gọi lại `api.lots(true)`.
- [ ] **Step 3: Chạy** test frontend của đơn hàng. Expected: FAIL.
- [ ] **Step 4: Viết code.** `LotPicker` theo mẫu `TitleSuggest` (combobox, `mousedown` chặn blur, bỏ qua `isComposing`, dùng lại
  `reveal`, `.category-box`), lọc bằng `fold` của `category-match.ts`: mỗi từ gõ nằm trong tên lô. Không tô sẵn dòng đầu; Enter khi
  không tô gì thì gửi form như cũ. So tên bằng `lotKey`. `lotUnknown()`: `lots()` khác null, ô có chữ, không lô nào cùng `lotKey`;
  `valid()` thêm `!lotUnknown()`. Nút tạo lô là `type="button"`, khóa khi đang gửi.
- [ ] **Step 5: Chạy** lại test. Expected: PASS.
- [ ] **Step 6: Commit** `feat(admin): pick lots from the list and create one on purpose`

### Task 6: Hộp Quản lý lô

**Files:** Create `lot-manager/lot-manager.{ts,html,scss,spec.ts}`; Modify `order-list/order-list.{ts,html,spec.ts}`.

**Interfaces — Consumes:** bốn hàm lô của `OrderApi`, `lotKey`. **Produces:** `LotManager` (`app-lot-manager`): `open()`, output
`changed: LotChange | null` (null khi chỉ tạo lô).

- [ ] **Step 1: Viết `lot-manager.spec.ts`**

```ts
it('shows every lot with its copies and filters by name')
it('deletes an empty lot after one confirmation')        // deleteLot(id, 0, null)
it('makes a used lot choose where its books go')         // nút 'Gộp và xóa' khóa tới khi chọn lô đích; danh sách đích không có chính nó
it('names both lots and the copies before merging')
// 'Chuyển 3 cuốn từ "T7- 2026" sang "T7 - 2026"? Không hoàn tác được.' → deleteLot('2', 3, '1')
it('asks again with the new count when it moved')        // 409 lot_changed → tải lại, hiện số mới, chưa gộp
it('reloads and explains when the lot is already gone')  // 404 → 'Lô này không còn. Danh sách đã tải lại.'
it('points to merging when renaming to an existing lot') // 409 lot_exists → 'Đã có lô này. Dùng Xóa để gộp hai lô.'
it('sends one request however often the button is pressed')
```

- [ ] **Step 2: Thêm test `order-list.spec.ts`**: nút **Quản lý lô** cạnh Xuất Excel chỉ hiện với OWNER; `changed` với
  `{from:'T7- 2026', to:'T7 - 2026'}` khi đang lọc `T7- 2026` (kể cả khác hoa/thường) → URL lọc `T7 - 2026`; `to: null` → bỏ lọc
  lô; đang lọc lô khác → giữ lọc; mọi trường hợp tải lại danh sách, card và lựa chọn lô.
- [ ] **Step 3: Chạy** test frontend của đơn hàng. Expected: FAIL.
- [ ] **Step 4: Viết code.** `<dialog>` mở bằng `showModal`, trả focus về nút mở; mỗi lúc chỉ một dòng ở chế độ đổi tên hoặc
  xóa. Style để riêng ở `lot-manager.scss` (budget style 6 kB, `order-list.scss` đã sát). Gộp dùng `<select>` có sẵn của trình duyệt.
- [ ] **Step 5: Chạy** lại test và `npm run build`. Expected: PASS, không thêm cảnh báo budget.
- [ ] **Step 6: Commit** `feat(admin): manage, rename and merge lots`

### Task 7: Kiểm tra cuối và tài liệu

**Files:** Modify `docs/product/ORDER_ITEMS.md` (§4, §4.2, §6), `docs/context/DECISIONS.md`, `docs/context/DATA.md` nếu có mục bảng đơn,
`docs/runbooks/ROLLOUT_CHECKS.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.

- [ ] **Step 1:** `bash code/backend/run-local.sh -B -ntp verify`. Expected: BUILD SUCCESS, chỉ ca live bị bỏ qua.
- [ ] **Step 2:** `npm test` và `npm run build` ở `code/frontend`. Expected: PASS.
- [ ] **Step 3: Trình duyệt local** (OWNER local): tạo lô từ hộp Thêm sách; gõ lô lạ bị chặn; tên gần giống được hỏi; gộp hai lô
  thử và đối chiếu card theo lô trước/sau; đơn Hoàn tất và đơn khôi phục từ Thùng rác mang lô đúng; chỉ dùng bàn phím; 375 px không tràn.
- [ ] **Step 4: Tài liệu.** ORDER_ITEMS ghi quy tắc hiện hành thay câu "Chữ tự do" và "gợi ý 10 lô"; DECISIONS thêm dòng 20/12 thay
  một phần dòng 11/12; ROLLOUT_CHECKS thêm mục V55: sau migration so số lô với `count(distinct key)`, số liệu theo lô không đổi,
  backend trước frontend. Giữ mọi file ≤ 400 dòng. Chưa xóa spec/plan tới khi owner nghiệm thu.
- [ ] **Step 5: Commit** `docs(orders): record the managed lot list`
