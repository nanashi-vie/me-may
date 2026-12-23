# Tách sách sang đơn đã có — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hộp Tách đơn chuyển được sách, phần giữ tồn và tiền sang một đơn Nháp/Đang keep đã có của cùng khách.

**Architecture:** `POST /orders/{id}/split` nhận thêm `targetOrderId`/`targetVersion`; `OrderSplitService` dùng chung một luồng cho
đơn mới và đơn có sẵn, khóa hai đơn theo ID trước khi ghi. `OrderInventory.moveHeld` chuyển theo chênh lệch. Frontend thêm
component `OrderSplitTarget` tự tải đơn của khách và trả lựa chọn cho `OrderSplitDialog`; trang chi tiết chỉ gửi yêu cầu.

**Tech Stack:** Spring Boot JDBC, PostgreSQL, JUnit/AssertJ (`OrderShippingTestSupport`); Angular standalone/signals, Vitest.

**Spec:** [ORDER_SPLIT_EXISTING.md](ORDER_SPLIT_EXISTING.md) (owner duyệt 23/12/2026).

## Global Constraints

- Branch `claude/order-split-existing` từ `dev`. Không đụng `main`. Commit không có Co-Authored-By. Gộp/push `dev` khi owner đồng ý.
- Không migration, không thêm dependency. Chữ UI đúng như spec. Dữ liệu test tổng hợp.
- Chuyển sách không đổi `book_variant.stock`; không gọi `BookStockService.adjust` hay `release`.
- Thứ tự khóa: khách → hai đơn theo ID → lô → sách theo ID.
- Test backend (root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (`code/frontend`):
  `npm test -- --include='src/app/features/admin/orders/**/*.spec.ts'`.

## Review Focus

1. Đơn nhận đã có sẵn đúng mã đang chuyển: phần giữ cộng dồn, hủy từng đơn trả đúng tồn (Task 1).
2. Mất phản hồi rồi bấm lại với đơn nhận khác: là yêu cầu mới, không tái dùng `requestId` (Task 3).
3. Đổi đơn nhận nhanh: chi tiết của đơn chọn trước về muộn không ghi đè đơn chọn sau (Task 2).
4. Đơn nhận vừa bị sửa: hộp giữ số đã gõ, lấy version mới, lần bấm sau gửi được (Task 2, 3).
5. Hai máy chuyển ngược chiều nhau cùng lúc: không deadlock, tổng sách và tồn không đổi (Task 1).

### Task 1: Backend chuyển sang đơn có sẵn

**Files:** Modify `code/backend/src/main/java/vn/memay/order/{OrderDtos,OrderMutations,OrderInventory,OrderSplitService,OrderController}.java`;
Create test `code/backend/src/test/java/vn/memay/order/OrderSplitExistingTest.java`; Modify test `OrderSplitApiTest.java`, `OrderDraftHoldTest.java`.

**Interfaces — Produces:**
- `SplitRequest(Long version,UUID requestId,List<SplitItem> items,Long transferAmount,String targetOrderId,Long targetVersion)`, giữ constructor 4 tham số.
- `OrderMutations.runWithWarnings(actor,op,orderId,meta,payload,Runnable lockFirst,Supplier<WriteResult>)`.
- Kết quả có đơn nhận sẵn: `createdOrder == null`. Lỗi `409 target_changed` với `fieldErrors.targetOrderId`.

- [ ] Viết test `OrderSplitExistingTest` (mỗi dòng một test):
  - `addsTheForgottenBookToTheOrderSplitBefore`: tách rồi chuyển tiếp; số đơn không tăng, tồn không đổi, `held` cộng dồn, dòng riêng, `createdOrder` null, hai version +1.
  - `keepsTheTargetsOwnDatesFeeAndRecipient`; `movesMoneyAgainAndVoidsOnePairOnly`; `movesBetweenDraftAndKeep`.
  - `cancellingEitherOrderReturnsItsOwnCopies`; `asksToReviewATypedWeight`.
  - `refusesAShortBookIntoAKeep` → 409 `stock_conflict`/`items`.
  - `refusesATargetThatChanged`: khác khách, READY_TO_SHIP, COMPLETED, CANCELLED, Thùng rác, không tồn tại, lệch version → 409 `target_changed`; hai đơn không đổi.
  - `refusesAHalfTarget`: trùng đơn nguồn, thiếu version, thiếu mã, mã sai → 400.
  - `replayMovesOnce`; `oppositeMovesAtOnceDoNotDeadlock`; `auditsAndNotesBothOrders`.
  - `OrderDraftHoldTest.splitNeverLeavesMoreHeldThanListed`: Nháp 3 cuốn giữ 2, chuyển 2 → giữ 1 và 1.
  - `OrderSplitApiTest`: gửi `targetOrderId`/`targetVersion` qua HTTP, `targetVersion` là chữ → 400, STAFF 403.
- [ ] Chạy, thấy lỗi vì chưa nhận đơn đích.
- [ ] Code. `moveHeld(from,to)`: với mỗi mã đơn cũ giữ `h`, để lại `min(h, còn trên đơn cũ)`, phần dư cộng vào phần đơn nhận đang giữ.
- [ ] Chạy lại cùng `OrderSplitTest`, `OrderTransferVoidTest`, `OrderMutation*`: đạt. Commit.

### Task 2: Chọn đơn nhận trong hộp

**Files:** Create `code/frontend/src/app/features/admin/orders/order-detail/order-split-target.{ts,html,scss,spec.ts}`; Modify
`order-split.ts`, `order-split.spec.ts`, `order-models.ts`, `order-values.ts`, `order-detail/order-split-dialog.{ts,html,scss,spec.ts}`.

**Interfaces — Produces:**
- `type SplitChoice = 'NEW' | OrderDetail | null`; `splitPreview(order,lines,transfer,target?: OrderDetail)`; `splitTargets(orders,currentId)`;
  `targetBlock(order,short): string`; `sameRecipient(a,b): boolean`; `SplitLine.short?: boolean`.
- `OrderSplitTarget`: input `order`, `short`, `busy`; output `choice: SplitChoice`; method `reload()`.
- `SplitDraft = {items, transferAmount, target?: {id, orderCode, version}}`.

- [ ] Test hàm thuần, rồi test component: ẩn khi không có đơn khác và báo `'NEW'`; không chọn sẵn khi có; khóa kèm lý do; nhãn
  Quá hạn; lỗi tải có Thử lại và vẫn chọn được Đơn mới; phản hồi muộn bị bỏ; `reload()` giữ đơn còn chọn được, bỏ đơn không còn.
- [ ] Test hộp: tiêu đề, nút, cột phải, cảnh báo địa chỉ, giữ số đã gõ khi đổi đơn, `save` kèm `target`, `targetOrderId` bị từ chối thì tải lại.
- [ ] Code, chạy test, commit.

### Task 3: Nối vào trang chi tiết

**Files:** Modify `order-detail/order-detail.{ts,html,spec.ts}`, `order-api.spec.ts`.

**Interfaces — Consumes:** `SplitDraft.target` từ Task 2, API từ Task 1.

- [ ] Test: nút đổi tên "Tách đơn"; body có `targetOrderId`/`targetVersion`; xong hiện "Đã chuyển 1 cuốn sang DH-…" và "Mở đơn";
  thử lại cùng đơn nhận dùng lại `requestId`, đổi đơn nhận thì mã mới; `target_changed` giữ hộp.
- [ ] Code, chạy test, commit.

### Task 4: Kiểm toàn bộ và bàn giao

- [ ] Root `bash code/backend/run-local.sh -B -ntp verify`; `code/frontend`: `npm test`, `npm run build`, `npm run build:workers`.
- [ ] Trình duyệt local theo 14 tiêu chí của spec, dữ liệu giả.
- [ ] Gộp contract vào ORDER_ITEMS §9.2, ORDER_PAYMENTS, ORDERS, DECISIONS; ghi VERIFICATION, PROGRESS, DEV_LOG; kiểm link và 400 dòng.
