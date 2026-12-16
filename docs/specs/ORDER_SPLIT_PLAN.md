# Tìm sách trong đơn và tách đơn — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang chi tiết đơn có ô tìm sách; đơn Nháp/Đang keep tích chọn được sách để tách sang đơn mới cùng
khách, chuyển kèm phần tồn đang giữ và tiền đã nhận.

**Architecture:** Backend thêm `POST /orders/{id}/split` do `OrderSplitService` xử lý trong một mutation
`ORDER_SPLIT`, chuyển dòng và reservation trực tiếp, không đi qua tồn bán được. Tiền chuyển là cặp giao dịch
`TRANSFER_OUT`/`TRANSFER_IN` chung `transfer_id`, vô hiệu theo cặp. Frontend để phần tính ở hàm thuần, hộp xác nhận là
component riêng, trang chi tiết giữ trạng thái chọn và gửi qua luồng `Pending` sẵn có.

**Tech Stack:** Spring Boot JDBC, PostgreSQL/Flyway, JUnit/AssertJ (`OrderTestSupport`); Angular standalone/signals, Vitest.

**Spec:** [ORDER_SPLIT.md](ORDER_SPLIT.md) (owner duyệt 16/12/2026). Đọc cả spec trước khi làm.

## Global Constraints

- Branch `claude/order-split` tạo từ `dev`; tích hợp vào `dev`, không đụng `main`. Commit không có Co-Authored-By.
- Không thêm dependency. Chữ UI tiếng Việt đúng như spec. Dữ liệu test tổng hợp.
- Chỉ OWNER; chỉ tách đơn `DRAFT`/`KEEPING`; đơn cũ còn ít nhất một cuốn.
- Tách không đổi `book_variant.stock` lúc nào; không gọi `BookStockService.adjust`, `release`.
- Không kiểm cọc, không hỏi lý do/PIN, không kiểm lại trùng tên hoặc Flash Sale khi tách.
- Ghi chú `ORDER_SPLIT` ≤ 1000 ký tự, luôn giữ mã đơn kia và số tiền chuyển.
- Backend (V53) deploy trước frontend. Trước Task 1 kiểm `ls code/backend/src/main/resources/db/migration`
  và các branch đang mở: V53 chưa bị dùng.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (từ
  `code/frontend`): `npm test -- --include='src/app/features/admin/orders/**/*.spec.ts'`.

## Review Focus

1. Mất phản hồi rồi bấm Tách lại: cùng nội dung thì trả đúng đơn đã tạo; sửa số cuốn rồi gửi thì báo đơn đã đổi, không
   có đơn thứ hai (Task 2, Task 5).
2. Một mã MM nằm ở nhiều dòng, chỉ tách một phần của một dòng: phần giữ từng đơn khớp các dòng của nó (Task 2).
3. Đơn quá hạn keep hoặc khách đã lưu trữ: vẫn tách được, đơn mới giữ hạn cũ (Task 2).
4. Đơn cũ vốn đã thu dư: số điền sẵn không vượt tiền sách được tách (Task 5).
5. Dòng đã tích bị xóa ở tab khác: tải lại thì bỏ tích dòng đó, các dòng khác giữ (Task 5).

## File Structure

| File (backend: `code/backend/src/main/java/vn/memay/order/`) | Vai trò |
|---|---|
| `…/resources/db/migration/V53__order_transfers.sql` | Tạo mới: loại giao dịch và hai cột của cặp chuyển |
| `OrderDtos.java`, `OrderValidation.java`, `OrderRepository.java`, `OrderQueryService.java`, `OrderTrashService.java` | Kiểu dữ liệu và mọi chỗ cộng tiền |
| `OrderSplitService.java` | Tạo mới: toàn bộ quy tắc tách |
| `OrderInventory.java`, `OrderMutations.java`, `OrderController.java` | Chuyển reservation; version/audit đơn thứ hai; endpoint |
| `OrderPaymentService.java` | Chặn loại chuyển từ client; vô hiệu theo cặp |

| File (frontend: `code/frontend/src/app/features/admin/orders/`) | Vai trò |
|---|---|
| `order-item-search.ts` + spec | Tạo mới: khớp từ khóa với một dòng |
| `order-split.ts` + spec | Tạo mới: dòng tách, số tiền gợi ý, số sau tách, mã đơn trong ghi chú |
| `order-detail/order-split-dialog.{ts,html,scss,spec.ts}` | Tạo mới: hộp xác nhận |
| `order-detail/order-detail.{ts,html,scss,spec.ts}` | Ô tìm, ô tích, thanh chọn, thông báo, lịch sử tiền |
| `order-models.ts`, `order-api.ts`, `order-values.ts` | Kiểu, gọi API, lời lỗi |

---

### Task 1: V53 và mọi phép cộng tiền hiểu giao dịch chuyển

**Files:**
- Create: `V53__order_transfers.sql`; Test: `order/OrderTransferTotalsTest.java`
- Modify: `OrderDtos.java`, `OrderValidation.java`, `OrderRepository.java`, `OrderQueryService.java:21`,
  `OrderTrashService.java:17`, `OrderPaymentService.java`; Test: `OrderMigrationTest.java`, `OrderPaymentProofApiTest.java`

**Interfaces — Produces:**
- `enum PaymentType {DEPOSIT,REFUND,TRANSFER_IN,TRANSFER_OUT}` với `boolean outgoing()` (REFUND, TRANSFER_OUT) và
  `boolean transfer()` (hai loại TRANSFER).
- `OrderPayment` thêm thành phần cuối `String transferOrderCode` (null với giao dịch thường).
- Bảng `order_payments`: `transfer_id UUID`, `transfer_order_code VARCHAR(24)`.

- [ ] **Step 1: Viết test migration** `v53AddsTransferPairs` trong `OrderMigrationTest` (mẫu như
  `v39MergesPaymentsAndClosesUnsuccessful`: target 52, chèn một DEPOSIT, target 53), kiểm:
  - dòng DEPOSIT cũ còn nguyên, `transfer_id` và `transfer_order_code` null;
  - chèn `TRANSFER_OUT` đủ hai cột thì được; thiếu một trong hai cột thì `DataIntegrityViolationException`;
  - chèn DEPOSIT có `transfer_id`, hoặc `TRANSFER_IN` có đủ bốn cột `proof_*`, đều bị từ chối;
  - hai dòng `TRANSFER_OUT` cùng `transfer_id` bị từ chối.
- [ ] **Step 2: Viết `OrderTransferTotalsTest extends OrderTestSupport`** với helper chèn thẳng một dòng
  chuyển bằng JDBC (`transfer(long order, String type, long amount, UUID pair, String peerCode)`):

```java
@Test void transfersCountInDetailListAndTrash(){
 long from=draft(),to=draft();manual(from,700000,1,250);manual(to,500000,1,250);
 deposit(from,0,1200000);var pair=UUID.randomUUID();
 transfer(from,"TRANSFER_OUT",500000,pair,code(to));transfer(to,"TRANSFER_IN",500000,pair,code(from));
 assertThat(orders.require(from,false).totals().paidAmount()).isEqualTo(700000);
 assertThat(orders.require(to,false).totals().paidAmount()).isEqualTo(500000);
 assertThat(listed(from).totals().paidAmount()).isEqualTo(700000); // OrderQueryService.list
 assertThat(listed(to).totals().paidAmount()).isEqualTo(500000);
 assertThat(orders.require(to,false).payments().getFirst().transferOrderCode()).isEqualTo(code(from));
}
@Test void cancelledOrderWhoseMoneyMovedOutIsTrashable(){ /* đơn CANCELLED, DEPOSIT 500000 + TRANSFER_OUT 500000 → listed(id).trashable() true;
  đơn CANCELLED chỉ có TRANSFER_IN 500000 → false; đơn DRAFT có TRANSFER_IN → false */ }
```

- [ ] **Step 3: Viết test API** `transferCannotBePostedByHand` trong `OrderPaymentProofApiTest`: gửi part `payment` với
  `transactionType` lần lượt `TRANSFER_IN`, `TRANSFER_OUT` kèm ảnh → 400, `fieldErrors.transactionType` có mặt,
  `order_payments` rỗng, `proofFiles()` bằng 0.
- [ ] **Step 4: Chạy** `-Dtest='OrderMigrationTest,OrderTransferTotalsTest,OrderPaymentProofApiTest'`. Expected: FAIL (chưa có V53, chưa có kiểu).
- [ ] **Step 5: Viết V53:** thay `order_payments_transaction_type_check` bằng bốn loại; thêm hai cột; CHECK
  `(transaction_type IN ('TRANSFER_IN','TRANSFER_OUT')) = (transfer_id IS NOT NULL)`, CHECK
  `(transfer_id IS NULL) = (transfer_order_code IS NULL)`, CHECK `transfer_id IS NULL OR proof_key IS NULL`;
  `CREATE UNIQUE INDEX order_payment_transfer ON order_payments(transfer_id,transaction_type) WHERE transfer_id IS NOT NULL`.
  Không khóa ngoại tới đơn kia, ghi lý do trong comment SQL.
- [ ] **Step 6: Sửa các phép cộng:** `OrderValidation.totals` dùng `p.type().outgoing()`; SQL ở `AGGREGATES` và `HELD`
  thay `transaction_type='REFUND'` bằng `transaction_type in ('REFUND','TRANSFER_OUT')`; `OrderRepository.payments`
  đọc `transfer_order_code`. `OrderPaymentService.record` từ chối `transfer()` bằng
  `AdminApiException.field("transactionType","Chọn loại giao dịch")` trước khi lưu ảnh.
- [ ] **Step 7: Chạy lại lệnh Step 4** cộng `OrderPaymentTest,OrderTrashApiTest,OrderListApiTest,OrderValidationTest`. Expected: PASS.
- [ ] **Step 8: Commit** `feat(order): store money transfers between two orders`, gồm spec, plan và `docs/README.md`.

---

### Task 2: API tách đơn

**Files:**
- Create: `OrderSplitService.java`; Test: `order/OrderSplitTest.java`, `order/OrderSplitApiTest.java`
- Modify: `OrderDtos.java`, `OrderInventory.java`, `OrderMutations.java`, `OrderController.java`

**Interfaces:**
- Consumes: Task 1 (`PaymentType`, hai cột transfer); `OrderDraftService.refresh(long,boolean,boolean)`,
  `OrderInventory.verify(long,String)`, `OrderRepository.note(...)`, `BookStockService.lockAll(List<Long>)`.
- Produces:
  - `record SplitItem(String itemId,Long quantity)`; `record SplitRequest(Long version,UUID requestId,List<SplitItem> items,Long transferAmount)` có `meta()`.
  - `record CreatedOrder(String id,String orderCode)`; `MutationResult` thêm thành phần cuối
    `@JsonInclude(NON_NULL) CreatedOrder createdOrder`, giữ các constructor hiện có; `WriteResult` thêm trường tương ứng.
  - `OrderSplitService.split(long id,SplitRequest r,AdminUser actor): MutationResult`.
  - `OrderInventory.moveHeld(long from,long to): void` — ghi lại reservation hai đơn theo dòng hiện có, không chạm tồn.
  - `OrderMutations.touchOther(AdminUser actor,String operation,OrderDetail before,long id): void` — tăng version một
    lần và ghi audit cho đơn thứ hai trong cùng transaction; `before` null nghĩa là đơn vừa tạo. Task 3 dùng lại.

- [ ] **Step 1: Viết `OrderSplitTest`** (`FixedClock` như `OrderKeepTest`). Tên test và điều phải đúng:

```java
@Test void movesWholeAndPartialLinesWithTheirHeldStock()
// Đang keep; mã A ở hai dòng (SL 2 và SL 3, giá khác nhau), một dòng sách ngoài. Tách 1 cuốn của dòng SL 3 và cả dòng sách ngoài.
// stock và version của sách trước == sau; reservation ACTIVE: đơn cũ A=4, đơn mới A=1; verify("ACTIVE") đạt ở cả hai.
// Dòng tách cả giữ nguyên id. Dòng tách một phần: giá, gram, soldOn, lotLabel, categoryCode, flashSaleCampaignId, addedAt,
// checkedAt, created_by, manual_match_evidence bằng dòng gốc.
@Test void newOrderCopiesCustomerRecipientAndKeepDates()
// customerId và 3 snapshot khách, người nhận, SĐT, địa chỉ, shippingProvider, keepStartedAt, keepUntil, keepExtensionCount bằng đơn cũ;
// status KEEPING; shippingFee, customerPaymentMode, trackingCode, declaredValue null; codAmount 0; codNeedsReview true; createdAt = giờ đồng hồ test.
@Test void movesMoneySoBothOrdersStayPaid()
// 1.200.000 trả đủ, tách 500.000, transferAmount 500000 → paidAmount 700000/500000; một TRANSFER_OUT và một TRANSFER_IN
// cùng transfer_id, transferOrderCode trỏ chéo; không có deposit_required.
@Test void depositOnlyOrderSplitsWithoutMovingMoney()     // cọc 100.000, transferAmount 0 → không có giao dịch TRANSFER; đơn mới KEEPING
@Test void draftSplitMovesLinesWithoutReservations()
@Test void overdueKeepAndArchivedCustomerCanStillSplit()  // keepUntil quá khứ được chép; customer.status='ARCHIVED'
@Test void cancellingEachOrderReturnsOnlyItsOwnCopies()   // hủy đơn mới: stock +1; hủy đơn cũ: stock cộng phần còn lại
@Test void recalculatesWeightAndAsksForReview()
// đơn không nhập cân tay: parcelWeightGrams = tổng gram từng đơn; nhập tay: giữ số, parcelWeightNeedsReview true; COD đơn cũ needsReview true, shippingFee đơn cũ giữ
@Test void notesNameTheOtherOrderAndStayShort()
// 60 dòng tên 300 ký tự: cả hai ghi chú ORDER_SPLIT ≤ 1000, bắt đầu "Tách sang <mã mới>" / "Tách từ <mã cũ>", có "Chuyển 500.000đ"
@Test void replayReturnsTheSameNewOrder()
// gọi hai lần cùng request: kết quả bằng nhau, createdOrder.id không đổi, chỉ thêm 1 đơn; khác nội dung cùng requestId → idempotency_conflict;
// requestId mới với version cũ → version_conflict
@Test void refusesBadRequestsAndChangesNothing()
// items rỗng/null, trùng itemId, tách hết mọi cuốn → 400 items; quantity 0 hoặc > SL → 400 items[0].quantity;
// transferAmount null, -1, paid+1 → 400 transferAmount; itemId đơn khác → 404; READY_TO_SHIP/COMPLETED/CANCELLED → transition_conflict.
// Sau mỗi lần: số đơn, dòng, reservation, giao dịch và version đơn cũ không đổi.
@Test void auditsBothOrders()                              // audit_event có ORDER_SPLIT cho cả hai id; version đơn cũ +1, đơn mới là 1
@Test void twoSplitsAtOnceLetOneWin()                      // CyclicBarrier, cùng version: 1 thành công, 1 version_conflict; tổng SL các dòng không đổi
@Test void bothOrdersFinishIndependently()
// chốt, đối chiếu, bàn giao đơn mới bằng OrderShippingService rồi Hoàn đơn nhập 1 cuốn: reservation và trạng thái đơn cũ không đổi
```

- [ ] **Step 2: Viết `OrderSplitApiTest`** với `AdminHttpClient`: OWNER 200 và JSON có `createdOrder.orderCode`; `staff@catalogue.test`
  403; chưa đăng nhập 401; `transferAmount` là chuỗi hoặc số lẻ → 400 `transferAmount`; `quantity` là `1.5` → 400;
  một lệnh khác (thêm sách) trả JSON **không** có khóa `createdOrder`.
- [ ] **Step 3: Chạy** `-Dtest='OrderSplitTest,OrderSplitApiTest'`. Expected: FAIL (chưa có lớp/endpoint).
- [ ] **Step 4: Viết phần dùng chung:** `MutationResult`/`WriteResult`, `touchOther`, `moveHeld`. `moveHeld` upsert như `sync`
  (SL 0 → `RELEASED`) nhưng không gọi `adjust`; từ chối dòng `CONSUMED` bằng `transition_conflict`.
- [ ] **Step 5: Viết `OrderSplitService.split`** trong `mutations.runWithWarnings(actor,"ORDER_SPLIT",id,…)`, theo đúng thứ tự:
  1. kiểm trạng thái, dòng, số lượng, còn ≥ 1 cuốn, tiền (`number(transferAmount,"transferAmount",0,paidAmount)`);
  2. Đang keep: `stock.lockAll` mọi mã của đơn cũ rồi `inventory.verify(id,"ACTIVE")`;
  3. `insert into orders(…) select … from orders where id=?` với đúng các cột chép ở spec §5.1 cộng `required_deposit_vnd`;
     không gọi `customer()` vì hàm đó chặn khách đã lưu trữ;
  4. dòng tách cả: `update order_items set order_id`; tách một phần: `insert … select` đổi `order_id`, `quantity`, rồi giảm dòng gốc;
  5. Đang keep: `moveHeld`, rồi `verify` cả hai đơn;
  6. `transferAmount > 0`: chèn cặp giao dịch, `occurred_at`/`created_at` là `db.clock`;
  7. ghi chú hai đơn, `refresh(…,true,true)` hai đơn, `touchOther(actor,"ORDER_SPLIT",null,newId)`.
- [ ] **Step 6: Nối endpoint** `@PostMapping("/{id}/split")`; thêm `transferAmount` vào `INTEGERS`.
- [ ] **Step 7: Chạy lại Step 3** cộng `OrderMutationTest,OrderKeepTest,OrderCorrectionTest,OrderImportServiceTest,OrderSalesSummaryApiTest`. Expected: PASS.
- [ ] **Step 8: Commit** `feat(order): split chosen books into a new order for the same customer`.

---

### Task 3: Vô hiệu khoản chuyển theo cặp

**Files:** Modify `OrderPaymentService.java`, `OrderMutations.java`; Test: `order/OrderTransferVoidTest.java`

**Interfaces:**
- Consumes: `OrderMutations.touchOther`, `OrderSplitService.split`.
- Produces: overload `OrderMutations.run(AdminUser,String,Long,MutationMeta,Object,Runnable lockFirst,LongSupplier)`;
  `lockFirst` chạy sau khi kiểm receipt và trước khi khóa đơn. Lỗi 409 `transfer_locked` với
  `fieldErrors.transfer[0]` là câu cho người dùng.

- [ ] **Step 1: Viết test:**

```java
@Test void voidingEitherSideVoidsBoth()
// chạy từ phía đơn cũ rồi (dữ liệu khác) từ phía đơn mới: cả hai dòng voidedAt, cùng voidReason; paidAmount về 1.200.000 và 0;
// version mỗi đơn +1; codNeedsReview true ở đơn chưa bàn giao; audit PAYMENT_VOID ở cả hai
@Test void refusesWhenTheReceivingOrderAlreadyRefunded()
// đơn mới hoàn 1đ → 409 transfer_locked, câu lỗi chứa mã đơn mới; không dòng nào bị vô hiệu
@Test void refusesWhenTheOtherOrderIsTrashedOrGone()       // deleted_at khác null; và dòng kia đã bị xóa vĩnh viễn
@Test void secondVoidIsRefused()                           // transition_conflict
@Test void voidingFromBothSidesAtOnceAppliesOnce()         // CyclicBarrier, mỗi luồng một đơn: đúng 1 thành công, luồng kia 409, không deadlock
```

- [ ] **Step 2: Chạy** `-Dtest=OrderTransferVoidTest`. Expected: FAIL (chỉ một phía bị vô hiệu).
- [ ] **Step 3: Sửa `voidPayment`:** `lockFirst` khóa `select id from orders where id in (các đơn cùng transfer_id) order by id for update`,
  chỉ khi giao dịch là chuyển. Kiểm đơn kia còn, đơn nhận `paidAmount >= amount`, rồi vô hiệu theo `transfer_id`, gọi
  `reviewCod` hai đơn và `touchOther(actor,"PAYMENT_VOID",before,otherId)`. Câu lỗi:
  "Đơn DH-… đã hoàn tiền nên không đủ để trả lại khoản chuyển này." / "Đơn DH-… đang ở Thùng rác hoặc đã xóa."
- [ ] **Step 4: Chạy** `-Dtest='OrderTransferVoidTest,OrderPaymentTest,OrderMutationTest,OrderTrashApiTest'`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(order): void a transfer on both orders at once`.

---

### Task 4: Ô tìm sách trong đơn

**Files:** Create `order-item-search.ts`, `order-item-search.spec.ts`; Modify `order-detail.{ts,html,scss,spec.ts}`

**Interfaces — Produces:**
- `matchesItem(item: Pick<OrderItem,'titleSnapshot'|'bookCodeSnapshot'|'lotLabel'>, query: string): boolean`.
- Trong `OrderDetailPage`: `itemQuery = signal('')`, `shownItems = computed<OrderItem[]>`, `shownRows = computed<CorrectionRow[] | null>`.

- [ ] **Step 1: Test hàm thuần** với dòng `{titleSnapshot:'Đàn kiến nhỏ', bookCodeSnapshot:'MM-000762', lotLabel:'gaylord T8'}`:
  khớp `'dan kien'`, `'nho dan'`, `'762'`, `'GAYLORD đàn'`, `''`, `'  '`; không khớp `'dan meo'`; `bookCodeSnapshot`/`lotLabel` null không lỗi.
- [ ] **Step 2: Test trang:**
  - 3 dòng, gõ khớp 1: bảng còn 1 dòng, có "1/3 dòng" trong vùng `aria-live="polite"`, `.items-total` không đổi;
  - không khớp: "Không có sách khớp" và nút "Xóa tìm" trả đủ 3 dòng; Esc trong ô cũng xóa;
  - đang Đối chiếu và đang lọc: bấm dòng thứ ba gọi `checkItem` với đúng id dòng đó;
  - chế độ Sửa sách trong đơn: lọc rồi bấm Xóa thì đúng dòng đó bị gạch;
  - thêm/sửa sách xong, dòng không khớp từ khóa: `itemQuery()` về `''`, dòng được tô sáng; dòng khớp thì giữ từ khóa;
  - tải lại cùng đơn giữ từ khóa; đổi `id` trên route xóa; đơn không có sách không có ô tìm.
- [ ] **Step 3: Chạy test frontend.** Expected: FAIL.
- [ ] **Step 4: Viết code.** `matchesItem` dùng lại `fold` của `order-item-form/category-match.ts`, mỗi từ của từ khóa phải nằm trong
  tên + mã + lô đã `fold`. Hai vòng `@for` của bảng dùng `shownItems()`/`shownRows()`; tổng và số đối chiếu vẫn đọc `d.items`.
  Xóa từ khóa trong `clear()`; kiểm dòng mới trong effect `flashFor` và cuối `stageLine`.
- [ ] **Step 5: Chạy lại.** Expected: PASS. **Step 6: Commit** `feat(order): search the books of an order`.

---

### Task 5: Chọn sách và hộp tách đơn

**Files:** Create `order-split.ts`, `order-split.spec.ts`, `order-detail/order-split-dialog.{ts,html,scss,spec.ts}`;
Modify `order-models.ts`, `order-api.ts`, `order-api.spec.ts`, `order-detail.{ts,html,scss,spec.ts}`

**Interfaces:**
- Consumes: `shownItems` (Task 4); API Task 2.
- Produces:

```ts
export interface SplitWrite extends MutationMeta { items: { itemId: string; quantity: number }[]; transferAmount: number }
// MutationResult thêm: createdOrder?: { id: string; orderCode: string }
// OrderApi.split(id: string, body: SplitWrite)  → POST /orders/{id}/split
export interface SplitLine { itemId: string; title: string; unitPriceVnd: number; max: number; quantity: number }
export const splitLines = (items: OrderItem[], selected: ReadonlySet<string>): SplitLine[]   // quantity = max
export function suggestedTransfer(order: OrderDetail, lines: SplitLine[]): number            // công thức spec §4.2
export interface SplitPreview { books: number; booksLeft: number; goods: number; goodsLeft: number;
  paidNew: number; paidLeft: number; dueNew: number; dueLeft: number }                        // due < 0 = Cần hoàn
export function splitPreview(order: OrderDetail, lines: SplitLine[], transfer: number): SplitPreview
export const orderIdOfCode = (code: string): string   // 'DH-000150' → '150', mã sinh từ id ở V34; Task 6 dùng
export function splitNoteOrder(reason: string | null): { id: string; code: string } | null   // Task 6 dùng
// OrderSplitDialog: input order, items, busy, error, fieldErrors; output save: {items, transferAmount}, cancel
```

- [ ] **Step 1: Test `order-split.spec.ts`** cho `suggestedTransfer`:

| Tiền sách cũ | Tách | Đã nhận | Phí ship | Kết quả |
|---|---|---|---|---|
| 1.200.000 | 500.000 | 1.200.000 | null | 500.000 |
| 1.200.000 | 500.000 | 1.230.000 | 30.000 | 500.000 |
| 1.200.000 | 500.000 | 1.200.000 | 30.000 | 470.000 |
| 1.200.000 | 500.000 | 100.000 | null | 0 |
| 1.200.000 | 500.000 | 2.000.000 | null | 500.000 |

  `splitPreview` dòng 1: `goodsLeft 700000, paidLeft 700000, dueLeft 0, goods 500000, paidNew 500000, dueNew 0`; phí ship đơn cũ
  cộng vào `dueLeft`. `splitNoteOrder('Tách sang DH-000150: A ×1')` → `{id:'150', code:'DH-000150'}`; `'Tách từ DH-1000001: …'`
  → id `'1000001'`; ghi chú thường và null → null.
- [ ] **Step 2: Test hộp:** tiêu đề "Tách 3 cuốn sang đơn mới"; đổi số cuốn cập nhật bảng và số tiền; đã tự sửa số tiền thì đổi số cuốn
  không ghi đè; ô tiền ẩn khi `paidAmount` 0 và `save` gửi `transferAmount: 0`; số cuốn 0, lớn hơn `max` hoặc trống, tiền lớn hơn đã nhận →
  khóa "Tách đơn"; tách hết → "Đơn cũ phải còn ít nhất một cuốn."; dư hiện "Cần hoàn"; Esc phát `cancel`, `busy` thì không.
- [ ] **Step 3: Test trang và API client:**
  - ô tích chỉ ở DRAFT/KEEPING; ẩn và xóa chọn khi bật Đối chiếu; không có ở chế độ sửa đơn Hoàn tất;
  - ô tích tiêu đề chỉ chọn dòng đang hiện, có trạng thái `indeterminate`; chọn 2, tìm từ khác, chọn thêm 1 → gửi đủ 3 `itemId`, thanh ghi "(2 dòng đang ẩn)";
  - thanh ghi `Đã chọn 3 dòng · 120.000đ · 681 g`, thiếu gram ghi "Chưa đủ trọng lượng";
  - `refresh()` trả đơn thiếu một dòng đã tích: dòng đó bị bỏ, dòng khác còn;
  - bill đang sửa dở: không mở hộp, `error()` là "Lưu hoặc hoàn tác bill đang sửa trước khi tách đơn.";
  - thành công: hộp đóng, hết chọn, card hiện "Đã tách 3 cuốn sang DH-000150" với link `/admin/orders/150` "Mở đơn mới" và nút đóng, không hiện toast chung;
  - lỗi 0/500 rồi bấm lại cùng nội dung: cùng `requestId`; đổi số cuốn: `requestId` mới; đóng hộp sau lỗi thì tải lại đơn;
  - lỗi 4xx giữ hộp, dòng đã chọn và hiện lỗi; Hủy giữ dòng đã chọn, focus về "Tách sang đơn mới"; hộp đang mở thì `dirty()` là true.
- [ ] **Step 4: Chạy test frontend.** Expected: FAIL.
- [ ] **Step 5: Viết code.** Hộp theo mẫu `OrderCorrectionDialog`, ô tiền dùng `appVndInput`. Trang thêm `Pending.kind` `'split'`, gửi theo mẫu
  `saveCorrection` (so nội dung để dùng lại `requestId`). Thanh chọn theo màu `.bulk-toolbar` của trang sách. Cột mới làm
  `colspan` dòng trống tăng một; vùng bấm ô tích tối thiểu 24×24px, `aria-label` "Chọn <tên sách>". Trạng thái mới đều được xóa trong `clear()`.
- [ ] **Step 6: Chạy lại.** Expected: PASS. **Step 7: Commit** `feat(order): pick books and split them into a new order`.

---

### Task 6: Lịch sử tiền và ghi chú có link đơn kia

**Files:** Modify `order-models.ts`, `order-values.ts`, `order-detail.{ts,html,spec.ts}`

**Interfaces:** Consumes `splitNoteOrder`, `orderIdOfCode` (Task 5), lỗi `transfer_locked` (Task 3). Produces `PaymentType` thêm `'TRANSFER_IN' | 'TRANSFER_OUT'`,
`OrderPayment.transferOrderCode?: string | null`.

- [ ] **Step 1: Test:** dòng `TRANSFER_OUT` ghi "Chuyển sang DH-000150", `TRANSFER_IN` ghi "Chuyển từ DH-000149", link đúng đơn, cột ảnh "—" (không phải
  "Không có ảnh"); DEPOSIT/REFUND giữ nguyên; hộp vô hiệu khoản chuyển có câu "Khoản chuyển ở cả hai đơn sẽ bị vô hiệu: tiền trả về DH-000149.";
  lỗi `transfer_locked` hiện nguyên câu `fieldErrors.transfer[0]` một lần; ghi chú `ORDER_SPLIT` có link "Mở DH-…", ghi chú khác không có;
  hộp Nhận cọc/Hoàn tiền vẫn chỉ gửi DEPOSIT/REFUND.
- [ ] **Step 2: Chạy.** Expected: FAIL. **Step 3: Viết code**; link đơn kia dùng `orderIdOfCode`.
- [ ] **Step 4: Chạy lại.** Expected: PASS. **Step 5: Commit** `feat(order): show transfers and split links in order history`.

---

### Task 7: Kiểm toàn bộ, trình duyệt và tài liệu

**Files:** `docs/product/{ORDER_ITEMS,ORDER_PAYMENTS,ORDERS,TRASH}.md`, `docs/runbooks/ROLLOUT_CHECKS.md`,
`docs/verification/ORDER_ITEMS_VERIFICATION.md`, `docs/{README,PROGRESS,DEV_LOG}.md`

- [ ] **Step 1: Backend đầy đủ:** `bash code/backend/run-local.sh -B -ntp verify`. Expected: BUILD SUCCESS, chỉ các ca live bị bỏ qua.
- [ ] **Step 2: Frontend đầy đủ** (từ `code/frontend`): `npm test`, rồi `npm run build`. Expected: 0 lỗi; cảnh báo budget không nhiều hơn 2.
- [ ] **Step 3: Trình duyệt local** trên `me_may_dev` bằng khách/đơn giả, qua 12 mục nghiệm thu §7 của spec; riêng mục 10 và 8 phần chạy đồng thời
  dựa vào test. Kiểm thêm màn 375px và console không lỗi. Ghi số tồn trước/sau khi tách và sau khi hủy từng đơn.
- [ ] **Step 4: Gộp contract:** quy tắc tìm/tách vào ORDER_ITEMS (mục 9 mới); giao dịch chuyển vào ORDER_PAYMENTS; ORDERS đang đúng 400 dòng nên thay chữ
  tại chỗ (dòng API, `paidAmount`) và trỏ sang ORDER_ITEMS, không thêm dòng; TRASH ghi `TRANSFER_OUT` tính như tiền ra. ROLLOUT_CHECKS ghi backend V53
  trước frontend và không quay lui backend sau khi có giao dịch chuyển. Giữ spec/plan tới khi owner nghiệm thu.
- [ ] **Step 5: Kiểm tài liệu:** `wc -l` các file đã sửa ≤ 400 (trừ DEV_LOG), link local đúng, `git diff --check` sạch; cập nhật PROGRESS và DEV_LOG.
- [ ] **Step 6: Commit** `docs: record order search and split contract`, rồi review toàn branch trước khi gộp vào `dev`.
