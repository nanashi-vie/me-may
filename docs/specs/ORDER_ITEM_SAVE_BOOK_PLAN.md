# Lưu Sách ngoài vào danh sách sách — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khi thêm Sách ngoài vào đơn Nháp/Đang keep, chủ tích một ô để tạo luôn một mã MM Chưa xuất bản, tồn 0.

**Architecture:** `POST /orders/{id}/items` nhận `saveToCatalogue`; `OrderDraftService.addItem` ghi dòng rồi gọi
`BookCommandService` tạo sách trong cùng transaction `ITEM_ADD`, trả mã sách trong `MutationResult`. Frontend thêm ô tích ở hộp Thêm sách.

**Tech Stack:** Spring Boot JDBC/JPA, PostgreSQL, JUnit/AssertJ (`OrderTestSupport`); Angular standalone/signals, Vitest.

**Spec:** [ORDER_ITEM_SAVE_BOOK.md](ORDER_ITEM_SAVE_BOOK.md) (owner duyệt 20/12/2026). Đọc cả spec trước khi làm.

## Global Constraints

- Làm sau [ORDER_LOTS_PLAN](ORDER_LOTS_PLAN.md). Branch `claude/order-save-book` tạo từ `dev` đã có Lô hàng; tích hợp vào `dev`, không
  đụng `main`. Commit không có Co-Authored-By. Không đưa thay đổi docs của COMBO/VISUAL_SEARCH vào commit.
- Không migration, không dependency. Chữ UI tiếng Việt đúng như spec. Chỉ OWNER.
- Ô tích mặc định tắt, tắt lại sau mỗi cuốn. Dòng đơn luôn là `MANUAL`, không giữ/trừ/hoàn tồn.
- Không cảnh báo khối lượng hay giá lớn: một dòng có thể là cả thùng sách.
- Backend deploy trước frontend (backend cũ từ chối field lạ).
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (từ
  `code/frontend`): `npm test -- --include='src/app/features/admin/orders/**/*.spec.ts'`.

## Review Focus

1. Tích ô rồi tên mới bị phát hiện trùng hẳn (kết quả kiểm về sau): ô tự tắt và khóa, chủ vẫn thêm được vào đơn (Task 2).
2. Tích ô, đổi sang Sách website rồi thêm: không gửi `saveToCatalogue` (Task 2).
3. Mất phản hồi rồi thử lại: trả đúng mã đã tạo, chỉ có một sách (Task 1, Task 2).
4. Hai tab cùng lưu một tên mới: một tab tạo sách, tab kia bị từ chối và đơn của tab đó không đổi (Task 1).
5. Kiểm trùng tên bị lỗi mạng: vẫn tích được, server kiểm lại và báo rõ (Task 1, Task 2).

## File Structure

| File | Vai trò |
|---|---|
| `order/OrderDtos.java`, `OrderController.java`, `OrderMutations.java` | Field mới của request, kết quả, fingerprint |
| `order/OrderDraftService.java` | Kiểm điều kiện và gọi tạo sách |
| `catalogue/BookCommandService.java`, `audit/AuditService.java` | Tạo sách từ dòng đơn, ghi nguồn |
| `orders/order-item-form/*`, `orders/order-detail/order-detail.ts`, `orders/order-models.ts` | Ô tích và câu báo đã lưu |

Backend ở `code/backend/src/main/java/vn/memay/`, frontend ở `code/frontend/src/app/features/admin/`.

---

### Task 1: Backend tạo sách cùng lúc với dòng đơn

**Files:** Modify `OrderDtos.java`, `OrderController.java` (`FLAGS`), `OrderMutations.java`, `OrderDraftService.java`,
`BookCommandService.java`, `AuditService.java` (`FIELDS` thêm `orderCode`); Test: create `OrderSaveBookTest.java`, modify `OrderApiTest.java`.

**Interfaces — Consumes:** `OrderLotService.require` (tên lô chuẩn đã ghi vào dòng). **Produces:**
- `ItemRequest` thêm component cuối `Boolean saveToCatalogue`; giữ các constructor hiện có, mặc định null
- `record CreatedBook(String id,String bookCode)`; `MutationResult` và `OrderMutations.WriteResult` thêm component cuối
  `CreatedBook createdBook`, `@JsonInclude(NON_NULL)` ở `MutationResult`, giữ các constructor hiện có
- `BookDetail BookCommandService.createFromOrder(AdminUser actor,String title,String categoryCode,Long weightG,String note,String orderCode)`

- [ ] **Step 1: Viết `OrderSaveBookTest`** (`add(id,version,save,title,category,quantity)` là helper gọi `drafts.addItem`, lô `L`, 250 g)

```java
@Test void savesTheLineAndOneUnpublishedBookTogether(){long id=draft();var r=add(id,0,true,"Totoro","PICTURE_BOOK",5);
 var b=queries.detail(Long.parseLong(r.createdBook().id()),owner);
 assertThat(b.bookCode()).isEqualTo(r.createdBook().bookCode()).startsWith("MM-");
 assertThat(b.title()).isEqualTo("Totoro");assertThat(b.categoryCode()).isEqualTo("PICTURE_BOOK");assertThat(b.weightG()).isEqualTo(250L);
 assertThat(b.conditionNote()).isEqualTo("Lô hàng: L");assertThat(b.publication()).isEqualTo(Publication.ARCHIVED);assertThat(b.publishedAt()).isNull();
 assertThat(b.totalStock()).isZero();assertThat(b.priceMinVnd()).isNull();assertThat(b.priceMaxVnd()).isNull();
 assertThat(orders.require(id,false).items()).singleElement().satisfies(i->{assertThat(i.sourceType()).isEqualTo("MANUAL");assertThat(i.bookCopyId()).isNull();assertThat(i.quantity()).isEqualTo(5);});}
@Test void worksOnAKeptOrderAndWithoutACategory()
@Test void createsNoBookUnlessAsked()                       // null và false → createdBook null, số book_copy không đổi
@Test void sameRequestAgainReturnsTheSameBook()             // cùng requestId → cùng bookCode, đúng 1 book_copy
@Test void aBookWithTheSameTitleIsRefusedAndTheOrderStaysAsItWas()
 // sách web "Alpha"; tên "  alpha! " kèm matchConfirmation hợp lệ → 400 saveToCatalogue "Đã có sách trùng tên trên website.", không có dòng
@Test void aRefusedLineLeavesNoBook()                       // lô lạ hoặc giá sai → không sách
@Test void onlyANewOutsideLineCanBeSaved()                  // CATALOG, updateItem, corrections ADD → 400 saveToCatalogue (corrections: changes[0].saveToCatalogue)
@Test void removingTheLineOrCancellingKeepsTheBook()        // tồn vẫn 0
@Test void twoOrdersSavingOneTitleMakeOneBook()             // hai luồng theo mẫu OrderStockConcurrencyTest: một thành công, một 400 hoặc 409 manual_match; 1 sách, 1 dòng
@Test void theBookHistoryNamesTheOrder()                    // audit CREATE after_data: source=ORDER, orderCode=DH-…
```

- [ ] **Step 2:** Thêm vào `OrderApiTest`: gửi `saveToCatalogue:true` trả `createdBook.bookCode`; `"yes"` → 400 `saveToCatalogue`;
  cùng `requestId` gửi lần đầu không có field, lần sau `saveToCatalogue:false` → trả kết quả cũ, không `idempotency_conflict`.
- [ ] **Step 3: Chạy** `-Dtest='OrderSaveBookTest,OrderApiTest'`. Expected: FAIL.
- [ ] **Step 4: Viết code.**
  - `OrderMutations`: bỏ khóa `saveToCatalogue` khỏi fingerprint khi null hoặc false; chép `createdBook` vào kết quả và receipt.
  - `OrderDraftService`: `writeLine` từ chối `true` khi sửa dòng, `completed` hoặc nguồn `CATALOG`. `addItem` chuyển sang
    `runWithWarnings`; ghi dòng xong thì lấy `pg_advisory_xact_lock(hashtext('memay.book-import.titles'))`, gọi `match.match(title)`, có
    kết quả `exact` → 400, ngược lại gọi `createFromOrder` với giá trị vừa ghi ở dòng và `"Lô hàng: "+lô`.
  - `createFromOrder`: `access.requireOwner`, dựng `BookWrite` chỉ có tên, thể loại, gram, ghi chú và một
    `VariantWrite(null,null,0L)`, gọi `createAggregate(actor,write,null,true,null)`, audit `CREATE` như `createImported` với
    `source=ORDER`, `orderCode`.
- [ ] **Step 5: Chạy** `-Dtest='OrderSaveBookTest,OrderApiTest,OrderMutationTest,OrderDraftTest,OrderCorrectionTest,BookImportV3IntegrationTest'`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(orders): save an outside book to the catalogue with its order line`

### Task 2: Ô tích trong hộp Thêm sách

**Files:** Modify `order-item-form.{ts,html,scss,spec.ts}`, `order-models.ts`, `order-detail/order-detail.{ts,spec.ts}`.

**Interfaces — Consumes:** `saveToCatalogue`, `createdBook` ở Task 1. **Produces:** `ItemWrite.saveToCatalogue?: boolean`,
`MutationResult.createdBook?: { id: string; bookCode: string }`, `OrderItemForm.done(rows, book?: { bookCode: string })`,
`OrderItemForm.canSaveBook(): boolean`

- [ ] **Step 1: Viết test `order-item-form.spec.ts`**

```ts
it('offers the box only for a new outside book')        // ẩn ở Sách website, sửa dòng, sửa đơn Hoàn tất
it('sends saveToCatalogue only when ticked')            // không tích → body không có khóa này
it('clears and locks the box when the title is already on the website')
// exactMatches có sách → ô tắt, disabled, chữ 'Đã có sách trùng tên trên website'; tích xác nhận rồi vẫn submit được, không có khóa
it('keeps the box usable when the title check failed')
it('does not send it after switching to a website book')
it('unticks for the next book and names the saved one')
// Thêm và nhập tiếp → '✓ Đã thêm: Totoro · Đã lưu MM-000123 (Chưa xuất bản)', ô tắt; lô, ngày bán, thể loại giữ nguyên
```

- [ ] **Step 2: Viết test `order-detail.spec.ts`**: `createdBook` trong kết quả → toast `Đã lưu thao tác. Đã lưu MM-000123 (Chưa xuất
  bản).` khi hộp đóng; không có thì toast như cũ; lỗi 400 `fieldErrors.saveToCatalogue` → hộp hiện câu của server và giữ nội dung nhập;
  mất phản hồi rồi Thử lại → gửi đúng body và `requestId` cũ.
- [ ] **Step 3: Chạy** test frontend của đơn hàng. Expected: FAIL.
- [ ] **Step 4: Viết code.** Ô tích nằm cuối phần nhập, ngay trên thanh nút, nhãn **Lưu vào danh sách sách**, dòng phụ "Chưa xuất
  bản, tồn 0", dùng class `.check` có sẵn. `model.saveToCatalogue` tắt khi mở hộp, khi `done`, khi đổi nguồn và khi có kết quả trùng hẳn.
- [ ] **Step 5: Chạy** lại test và `npm run build`. Expected: PASS, không thêm cảnh báo budget.
- [ ] **Step 6: Commit** `feat(admin): tick to keep an outside book as an unpublished book`

### Task 3: Kiểm tra cuối và tài liệu

**Files:** Modify `docs/product/ORDER_ITEMS.md` (§1, §2, §5), `docs/product/CATALOGUE.md` (nguồn tạo sách), `docs/context/DECISIONS.md`,
`docs/runbooks/ROLLOUT_CHECKS.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.

- [ ] **Step 1:** `bash code/backend/run-local.sh -B -ntp verify`; `npm test` và `npm run build` ở `code/frontend`. Expected: PASS, chỉ ca live bị bỏ qua.
- [ ] **Step 2: Trình duyệt local** (OWNER local): thêm Sách ngoài có tích ở đơn Nháp và Đang keep; mở `/admin/sach` lọc Chưa xuất bản thấy
  mã mới đúng tên, thể loại, gram, ghi chú, tồn 0; gõ lại tên đó thì ô khóa; trang public của mã trả 404; 375 px không tràn.
- [ ] **Step 3: Tài liệu.** Sửa câu "MANUAL … Không tạo book_copy" ở ORDER_ITEMS §1 thành ngoại lệ khi tích ô; giữ mọi file ≤ 400 dòng
  (ORDER_ITEMS và CATALOGUE gần trần: sửa tại chỗ, cần thì tách theo chủ đề). Chưa xóa spec/plan tới khi owner nghiệm thu.
- [ ] **Step 4: Commit** `docs(orders): record saving outside books to the catalogue`
