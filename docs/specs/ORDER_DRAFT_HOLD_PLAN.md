# Đơn Nháp trừ tồn ngay — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sách website vào đơn Nháp được trừ tồn ngay, trả lại khi bỏ ra, và đơn Nháp cũ được trừ khi deploy.

**Architecture:** Đơn Nháp dùng chung `order_reservation` ACTIVE với Đang keep. `OrderInventory.syncDraft` thay `checkDraft`:
bắt buộc đủ với mã đang thêm/tăng, thử giữ với mã khác. `V54` trừ tồn cho đơn Nháp có sẵn. API thêm cờ `stockShort` trên
dòng sách để giao diện hiện nhãn.

**Tech Stack:** Spring Boot JDBC, PostgreSQL/Flyway, JUnit/AssertJ (`OrderTestSupport`); Angular signals, Vitest.

**Spec:** [ORDER_DRAFT_HOLD.md](ORDER_DRAFT_HOLD.md).

## Global Constraints

- Làm trên branch `claude/draft-hold` từ `dev`; không đụng `main`. Commit không có Co-Authored-By.
- Không thêm dependency. Nhãn đúng chữ "Thiếu tồn". Dữ liệu test tổng hợp.
- Khóa đơn trước, rồi `book_copy` theo id tăng dần. Một mã giữ đủ hoặc không giữ cuốn nào.
- Backend (V54) deploy trước frontend. Trước Task 2 kiểm V54 chưa bị dùng.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Frontend (từ `code/frontend`):
  `npx ng test --watch=false --include='src/app/features/admin/orders/**/*.spec.ts'`.

## Review Focus

1. Hai đơn Nháp cùng thêm cuốn cuối cùng lúc: đúng một đơn được (Task 1).
2. Tách một phần mã đang Thiếu tồn: không đơn nào tự có phần giữ từ hư không (Task 1).
3. Giảm số lượng của mã Thiếu tồn mà vẫn chưa đủ: lưu được, không 409 (Task 1).
4. Khôi phục đơn khi sách đã bán hoặc sách nằm trong Thùng rác: đơn về được, mã đó Thiếu tồn (Task 1).
5. Hai đơn Nháp cũ cùng ghi một cuốn khi chạy V54: đơn tạo trước giữ, không âm tồn (Task 2).

### Task 1: Backend giữ tồn cho đơn Nháp

**Files:**
- Modify: `code/backend/src/main/java/vn/memay/order/{OrderInventory,OrderDraftService,OrderSplitService,OrderTrashService,OrderRepository,OrderDtos}.java`,
  `code/backend/src/main/java/vn/memay/common/RecordTrash.java`
- Test: `code/backend/src/test/java/vn/memay/order/OrderDraftHoldTest.java` (mới); sửa các test đang khẳng định Nháp không trừ tồn
  (`OrderDraftTest`, `OrderImportServiceTest`, test tách/Thùng rác nếu đỏ)

**Interfaces (Produces):**
- `void OrderInventory.syncDraft(long id, Long requiredBook, AdminUser actor)`: khóa mọi mã của đơn; trả phần dư; phần thiếu thì
  trừ nếu đủ tồn và sách không ở Thùng rác; không đủ: ném `stock_conflict`/`book_trashed` nếu là `requiredBook`, còn lại bỏ qua.
- `OrderItem.stockShort` (boolean, trường cuối): đơn `DRAFT`, dòng website, và không có reservation ACTIVE của (đơn, mã).
- `protected void RecordTrash.changed(AdminUser actor, long id, boolean trashed)`: mặc định không làm gì, gọi sau khi đổi `deleted_at`,
  cùng transaction.

- [ ] **Step 1: Viết test đỏ** trong `OrderDraftHoldTest`, mỗi test kiểm cả tồn còn bán lẫn reservation:
  - `addingTakesTheCopyAtOnce`: tồn 2, thêm 1 → còn 1, giữ ACTIVE 1; tăng lên 3 → `stock_conflict`, vẫn 1/1.
  - `twoDraftsRaceForTheLastCopy`: theo mẫu `OrderStockConcurrencyTest`, đúng một thành công, tồn 0.
  - `reducingRemovingAndCancellingGiveCopiesBackOnce`: tồn về đúng số đầu sau từng thao tác.
  - `keepAndFinalizeDoNotTakeTwice`: thêm 1 từ tồn 2 → keep → còn 1; đường chốt bill thẳng từ Nháp cũng vậy.
  - `trashReleasesAndRestoreHoldsAgain`: xóa → tồn trả; khôi phục → trừ lại; nếu tồn đã về 0 hoặc sách ở Thùng rác → đơn về,
    `stockShort=true`.
  - `shortBookStaysEditable`: mã Thiếu tồn: thêm sách ngoài được; giảm 3→2 khi còn 1 được, vẫn `stockShort`; keep → `stock_conflict`;
    tăng tồn rồi sửa dòng khác → `stockShort=false`, tồn bị trừ.
  - `splitMovesHeldCopies`: giữ 2, tách 1 → mỗi đơn ACTIVE 1, tồn không đổi; mã Thiếu tồn tách → cả hai không có reservation ACTIVE.
  - `quickRestockCountsOnlyUnheldLines`: đơn đã giữ 1, tồn 0, thêm 1 với `addStock=1` → đạt, tồn 0, giữ 2.
- [ ] **Step 2: Chạy** `-Dtest=OrderDraftHoldTest`; mong đợi đỏ vì tồn chưa bị trừ.
- [ ] **Step 3: Code.** `syncDraft` thay `checkDraft` ở `writeLine` và `removeItem` (`requiredBook` chỉ khi dòng mới hoặc tăng số lượng).
  `restock`: wanted = quantity + cuốn cùng mã trong đơn − cuốn đang giữ, cho cả hai trạng thái. `moveHeld`: chỉ ghi phần giữ cho mã mà đơn
  nguồn đang giữ đủ; `verify` sau tách chỉ với Đang keep. `OrderTrashService.changed`: vào Thùng rác → `release`; khôi phục đơn Nháp →
  `syncDraft(id, null, actor)`.
- [ ] **Step 4: Chạy** `-Dtest='vn.memay.order.*Test'`; sửa test cũ theo spec, không nới khẳng định khác. Mong đợi đạt.
- [ ] **Step 5: Commit** `feat(order): take website books out of stock as soon as a draft lists them`.

### Task 2: V54 trừ tồn đơn Nháp có sẵn

**Files:** Create `code/backend/src/main/resources/db/migration/V54__hold_draft_stock.sql`; Test `OrderMigrationTest.java` (theo mẫu
schema riêng sẵn có).

- [ ] **Step 1: Viết test** `v54HoldsExistingDraftsOldestFirst`: schema ở V53, tồn 1 (chia hai `book_variant` cho một mã khác có tồn 3), hai đơn
  Nháp cùng mã, một đơn Nháp ở Thùng rác, một đơn có sách ở Thùng rác. Sau migrate: đơn cũ ACTIVE, đơn sau không; tồn 0, `availability='SOLD'`,
  version sách +1, `listing.updated_at` đổi, có một `audit_event` `ORDER_STOCK`; mã nhiều biến thể trừ từ biến thể cuối; không dòng nào âm.
- [ ] **Step 2: Chạy** `-Dtest=OrderMigrationTest`; mong đợi đỏ.
- [ ] **Step 3: Viết V54** bằng một khối `DO $$`: duyệt (đơn, mã, tổng số lượng) theo `created_at, order id, book id`, đơn `DRAFT` chưa xóa; khóa
  `book_copy`; bỏ qua khi sách đã xóa hoặc không đủ; trừ `book_variant` theo `sort_order` giảm dần như `pooledRows`; ghi reservation bằng upsert;
  `actor_id` của audit là `orders.created_by`.
- [ ] **Step 4: Chạy** lại; mong đợi đạt. **Step 5: Commit** `feat(order): hold stock for drafts that already exist`.

### Task 3: Giao diện

**Files:** Modify trong `code/frontend/src/app/features/admin/orders/`: `order-models.ts`, `order-item-form/order-item-form.{ts,html}`,
`order-detail/order-detail.{html,scss}`, `order-detail/order-detail-view.ts` và spec tương ứng.

**Interfaces:** Consumes `stockShort` từ Task 1; `OrderItem.stockShort?: boolean` (thiếu = false).

- [ ] **Step 1: Viết test đỏ:** dòng `stockShort` hiện nhãn "Thiếu tồn" ở cả bảng desktop và thẻ mobile, dòng khác không; `shortage()` ở
  đơn Nháp chỉ cộng dòng cùng mã có `stockShort`; nút chính đơn Nháp ghi "Bắt đầu keep".
- [ ] **Step 2: Chạy**, mong đợi đỏ. **Step 3: Code.** Câu chữ: hộp keep "Keep 14 ngày. Sách đã được trừ tồn từ lúc thêm vào đơn."; form thêm
  sách "Đang giữ N cuốn cho đơn khác hoặc đơn này."; nhãn dùng chung kiểu đỏ `.badge.sold-out` (chuyển sang `orders.scss`).
- [ ] **Step 4: Chạy** test đơn hàng và `npm run build`; mong đợi đạt. **Step 5: Commit** `feat(order): show which draft books are out of stock`.

### Task 4: Kiểm toàn bộ và tài liệu

- [ ] `bash code/backend/run-local.sh -B -ntp verify` và `npm test` đầy đủ.
- [ ] Trình duyệt local với đơn thử: chạy đủ ba mục Nghiệm thu của spec; dọn dữ liệu thử.
- [ ] Cập nhật `ORDERS.md` (§ trạng thái, §9), `ORDER_ITEMS.md` (§1, §7, §9), `TRASH.md`, `ROLLOUT_CHECKS.md` (mục V54), VERIFICATION, PROGRESS,
  DEV_LOG. Rollout ghi rõ: backup; chạy trước truy vấn đếm đơn Nháp Thiếu tồn; không quay lại backend cũ sau khi có đơn Nháp sửa ở bản mới,
  vì bản cũ không trả tồn khi bỏ sách khỏi đơn Nháp.
- [ ] Commit tài liệu; review toàn branch trước khi gộp `dev`.
