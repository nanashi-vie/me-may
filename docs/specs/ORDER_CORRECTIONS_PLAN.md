# Sửa sách trong đơn đã Hoàn tất — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mọi đơn COMPLETED có mục 3 chấm "Sửa sách trong đơn": thêm/bớt/sửa nhiều dòng, một lý do, lưu một
lần; tồn website và reservation `CONSUMED` tính lại; bỏ hẳn cách sửa từng dòng của đơn Khách tự lấy.

**Architecture:** Backend thêm `POST /api/v1/admin/orders/{id}/corrections` (một mutation `ORDER_CORRECT`) do
`OrderCorrectionService` xử lý, dùng lại phần kiểm/ghi dòng của `OrderDraftService` ở chế độ "completed".
Frontend giữ danh sách dòng nháp trong trang chi tiết (hàm thuần ở `order-correction.ts`), form dòng sách có chế
độ `staged` không gọi API, hộp tóm tắt gửi một request.

**Tech Stack:** Spring Boot JDBC + JUnit/AssertJ (`OrderShippingTestSupport`); Angular standalone/signals + Vitest.

**Spec:** [ORDER_CORRECTIONS.md](ORDER_CORRECTIONS.md)

## Global Constraints

- Branch `claude/order-corrections` tạo từ `dev`; tích hợp vào `dev`, không đụng `main`. Commit không có Co-Authored-By.
- Chỉ đơn `COMPLETED` không trong Thùng rác; khác → 409 `transition_conflict`.
- Lý do bắt buộc, tối đa **300** ký tự; ít nhất một thay đổi thật; đơn còn **≥1 dòng** sau khi áp.
- Không đổi: `completed_at`, mã vận đơn, COD/snapshot lần giao, cân nặng kiện, cờ `cod_needs_review`/
  `parcel_weight_needs_review`, giao dịch tiền.
- Ghi chú đơn một dòng `ORDER_CORRECTED`, tổng ≤1000 ký tự, luôn giữ đủ lý do. Audit operation `ORDER_CORRECT`.
- Chữ UI tiếng Việt đúng như spec: "Sửa sách trong đơn", "Đang sửa sách trong đơn — thay đổi chưa được lưu",
  "Hủy", "Xong, nhập lý do", "Lý do sửa *", "Còn thu", "Cần hoàn", "Hoàn tác", "Mới", "Đã sửa".
- Dữ liệu test tổng hợp; không ghi secret/thông tin khách thật vào log.
- Markdown dự án ≤400 dòng/file.

## Review Focus

1. Hai dòng cùng mã MM trong một lần sửa (bỏ dòng cũ, thêm dòng mới cùng sách) → tồn chỉ đổi theo chênh lệch tổng, không cộng rồi trừ sai.
2. Gửi lại cùng `requestId` sau lỗi mạng → không áp hai lần (tồn không đổi lần hai).
3. Tăng số lượng sách đã vào Thùng rác → 409 `book_trashed`; bớt sách trong Thùng rác vẫn cộng tồn.
4. Sau sửa, Hoàn đơn và Mở lại (đơn J&T đủ điều kiện) chạy với số mới, không `reservation_conflict`.
5. Rời trang/đóng tab khi đang có thay đổi nháp → hỏi xác nhận; lỗi lưu không làm mất thay đổi nháp.

---

### Task 1: Backend — lệnh sửa đơn Hoàn tất

**Files:**
- Create: `code/backend/src/main/java/vn/memay/order/OrderCorrectionService.java`
- Modify: `OrderDtos.java`, `OrderController.java`, `OrderDraftService.java` (cùng thư mục)
- Test: `code/backend/src/test/java/vn/memay/order/OrderCorrectionTest.java` (extends `OrderShippingTestSupport`)

**Interfaces:**
- Produces (DTO, trong `OrderDtos`):
  `record CorrectionChange(String op,String itemId,ItemRequest line)` — `op` ∈ `ADD|UPDATE|REMOVE`; ADD có `line`, không `itemId`;
  UPDATE có cả hai; REMOVE chỉ `itemId`. `line.version/requestId/reason` bị bỏ qua.
  `record CorrectionRequest(Long version,UUID requestId,String reason,List<CorrectionChange> changes){ MutationMeta meta() }`.
- Produces (HTTP): `POST /api/v1/admin/orders/{id}/corrections` body `CorrectionRequest` → `MutationResult`.
  Lỗi từng thay đổi: field key `changes[<index>].<field>` (index theo mảng request).
- Produces: `OrderCorrectionService.correct(long id, CorrectionRequest r, AdminUser actor): MutationResult`.
- Produces (package-private trong `OrderDraftService`): `long writeCompletedLine(long id, Long itemId, ItemRequest r, AdminUser actor)`
  trả id dòng; và `restock(...)` đổi từ private sang package-private, giữ chữ ký.

- [ ] **Step 1: Viết test đỏ `OrderCorrectionTest`** — helper `completedJnt()` (dựa theo `OrderPickupCorrectionTest.handOver`
  nhưng provider `JNT` có mã vận đơn) và `completedPickup()`; helper `correct(id, reason, CorrectionChange...)`. Test:
  - `removingALineReturnsItsStockAndShrinksTheConsumedReservation`: đơn 2 cuốn A → REMOVE dòng A còn dòng B; tồn A +qty,
    reservation A biến mất, B giữ nguyên; `completedAt`, `trackingCode`, payments không đổi; status COMPLETED.
  - `reducingQuantityReturnsOnlyTheDifference`: A x2 → UPDATE quantity 1 → tồn A +1, reservation A = 1.
  - `addingAWebsiteBookTakesStockAndIsMarkedChecked`: ADD sách C còn tồn → tồn C −1, reservation C=1 CONSUMED, dòng mới `checkedAt` ≠ null.
  - `addingWithoutStockIsRefusedAndChangesNothing`: C tồn 0 → 409 `stock_conflict`, fieldErrors có `changes[0].quantity`; đơn, tồn, version y nguyên.
  - `quickRestockLetsASoldOutBookBeAdded`: C tồn 0, ADD kèm `addStock=1, expectedStock=0, expectedReserved=<hiện tại>` → lưu được, tồn C cuối = 0; sai expected → 409 `stock_changed`.
  - `swapInOneSaveWritesOneNote`: REMOVE A + ADD B → một note `ORDER_CORRECTED` chứa lý do, "Bỏ" và "Thêm".
  - `sameBookRemovedAndAddedMovesOnlyTheNetStock` (Review Focus 1): REMOVE dòng A x1 + ADD A x1 giá khác → tồn A không đổi.
  - `sameRequestIdAppliesOnce` (RF 2): gọi lại cùng request → cùng kết quả, tồn đổi một lần.
  - `trashedBook` (RF 3): A vào Thùng rác → REMOVE A cộng tồn được; UPDATE tăng A → 409 `book_trashed`.
  - `returnAndReopenStillMatchAfterCorrection` (RF 4): sau bớt 1 cuốn, lệnh Hoàn đơn (`POST /{id}/return`, service tương ứng trong `OrderShippingService`) chạy đạt; đơn J&T
    đủ điều kiện Mở lại → reopen đạt.
  - `refusals`: lý do rỗng/301 ký tự → 400 `reason`; `changes` rỗng hoặc UPDATE không đổi gì → 400 `reason`
    ("Chưa có thông tin nào thay đổi"); REMOVE mọi dòng → 400 `changes`; cùng `itemId` hai lần → 400 `changes`;
    itemId lạ → 404; đơn KEEPING/CANCELLED → 409 `transition_conflict`; version cũ → 409 `version_conflict`.
  - `pickupOrderCanChangeQuantityToo`: đơn PICKUP COMPLETED, UPDATE quantity 1→2 (đủ tồn) → tồn −1, dòng được đánh dấu đối chiếu.
  - `updatedPriceDropsFlashSaleLink`: dòng có `flashSaleCampaignId`, đổi giá → link null; giữ giá → giữ link.
- [ ] **Step 2: Chạy, thấy đỏ** — `bash code/backend/run-local.sh -q test -Dtest=OrderCorrectionTest` (từ root) → FAIL biên dịch (chưa có `CorrectionRequest`).
- [ ] **Step 3: DTO + endpoint** — thêm hai record; controller `@PostMapping("/{id}/corrections")` dùng `decode(body,CorrectionRequest.class)`;
  `strict()` thêm `"op"` vào `TEXTS`, đệ quy vào mảng `changes` (≤200 phần tử, field `changes`) và object `line` của từng phần tử.
- [ ] **Step 4: `writeCompletedLine`** — tách từ `writeItem` bằng cờ chế độ thay cho `correcting` cũ: bỏ `editable()`, không kiểm/giữ tồn,
  không `inventory.sync/checkDraft`, không `refresh()`, không ghi note, không bắt `reason`; số lượng được đổi; gram bắt buộc;
  CATALOG: dòng mới lấy snapshot từ `match.catalog(book)` (dòng cũ giữ snapshot, cho cả sách trong Thùng rác), không
  gán chiến dịch flash sale cho dòng mới, dòng cũ giữ chiến dịch chỉ khi giá không đổi; MANUAL giữ kiểm trùng tên/evidence như cũ;
  không đụng `checked_at` (task này đặt dấu sau). Không nhận `addStock` ở đây.
- [ ] **Step 5: `OrderCorrectionService.correct`** trong `mutations.run(actor,"ORDER_CORRECT",id,r.meta(),r,…)`:
  1. `db.require(id,false)`, `transition(status==COMPLETED)`; `reason=text(…,"reason",300,true)`; kiểm danh sách (rỗng, trùng itemId, op sai).
  2. `before=inventory.desired(id)`, lưu bản `OrderItem` cũ theo id.
  3. Áp từng thay đổi theo thứ tự; bọc `AdminApiException` có fieldErrors để đổi key thành `changes[i].<field>`.
  4. Không còn dòng → field `changes` "Đơn phải còn ít nhất một cuốn. Bỏ hết sách thì dùng Hoàn đơn".
  5. `after=inventory.desired(id)`; `stock.lockAll(union)`; mỗi thay đổi có `addStock` → `draft.restock(id,line,actor,candidate, after−before của sách đó)`.
  6. Mỗi sách `delta=before−after≠0` → `stock.adjust(book,delta,actor)`; bắt `stock_conflict`/`book_trashed` và ném lại cùng mã 409 kèm
     field `changes[i].quantity` = "Không đủ tồn <mã MM> (còn N cuốn)" / "<mã MM> đang trong Thùng rác" (i = thay đổi đầu tiên chạm sách đó).
  7. Reservation: upsert `(order_id,book_copy_id)` = `after` với state `CONSUMED`; xóa dòng `CONSUMED` của sách không còn trong `after`.
  8. Đánh dấu đối chiếu (`checked_at=now, checked_by=actor`) cho dòng ADD và dòng UPDATE có quantity tăng.
  9. Không có thay đổi thật nào (so bản cũ/mới, gồm quantity) → field `reason` "Chưa có thông tin nào thay đổi".
  10. Note `ORDER_CORRECTED`: `"Lý do: <reason>. " + các mục nối "; "` — `Thêm <tên> x<sl> <giá>`, `Bỏ <tên> x<sl>`,
      `<tên>: <field> cũ → mới` (dùng lại `changes(old,new)` và thêm "Số lượng"); quá 1000 ký tự thì cắt phần danh sách, thêm "…".
- [ ] **Step 6: Chạy xanh** — cùng lệnh Step 2 → PASS toàn bộ.
- [ ] **Step 7: Commit** — `git commit -m "feat(order): correct books on completed orders in one save"`.

### Task 2: Backend — gỡ cách sửa từng dòng cũ

**Files:** Modify `OrderDraftService.java`; Delete `code/backend/src/test/java/vn/memay/order/OrderPickupCorrectionTest.java`; Test `OrderCorrectionTest.java`.

**Interfaces:** Consumes Task 1. Produces: `PATCH /{id}/items/{itemId}` trên COMPLETED → 409 `transition_conflict` (mọi provider).

- [ ] **Step 1: Test đỏ** `patchOnACompletedOrderIsRefused` trong `OrderCorrectionTest`: đơn PICKUP COMPLETED, `drafts.updateItem` → 409 `transition_conflict`.
- [ ] **Step 2: Chạy** `-Dtest=OrderCorrectionTest#patchOnACompletedOrderIsRefused` → FAIL (đang cho sửa).
- [ ] **Step 3:** Xóa `correctable()`, nhánh `correcting`, `CORRECTION_REASON_MAX` nếu chỉ còn Task 1 dùng (chuyển hằng 300 sang `OrderCorrectionService`);
  xóa `OrderPickupCorrectionTest` (hành vi đã có trong `OrderCorrectionTest`).
- [ ] **Step 4: Toàn bộ backend** — `bash code/backend/run-local.sh -B -ntp test` (root) → 0 lỗi (3 bỏ qua có sẵn).
- [ ] **Step 5: Commit** — `refactor(order): drop the per-line pickup correction`.

### Task 3: Frontend — model, API và hàm thuần cho dòng nháp

**Files:** Create `code/frontend/src/app/features/admin/orders/order-correction.ts`, `order-correction.spec.ts`;
Modify `order-models.ts`, `order-api.ts`, `order-api.spec.ts`.

**Interfaces:**
- Produces (`order-models.ts`): `export type ItemDraft = Omit<ItemWrite,'version'|'requestId'|'reason'>`;
  `export type CorrectionChange = {op:'ADD';line:ItemDraft} | {op:'UPDATE';itemId:string;line:ItemDraft} | {op:'REMOVE';itemId:string}`;
  `export interface CorrectionWrite extends MutationMeta {reason:string;changes:CorrectionChange[]}`.
- Produces (`order-api.ts`): `correct(id:string, body:CorrectionWrite): Observable<MutationResult>` → `POST …/orders/{id}/corrections`.
- Produces (`order-correction.ts`):
  `interface CorrectionRow {key:string; original:OrderItem|null; line:ItemDraft|null; view:OrderItem}` (line null = đã xóa; key = id dòng cũ hoặc `new-<n>`);
  `startRows(d:OrderDetail):CorrectionRow[]`; `stageAdd(rows,line,view)`, `stageUpdate(rows,key,line,view)`, `stageRemove(rows,key)`
  (dòng mới: bỏ hẳn; dòng cũ: line=null), `undoRemove(rows,key)` — đều trả mảng mới;
  `rowState(row):'same'|'added'|'updated'|'removed'`; `changesOf(rows):CorrectionChange[]` (thứ tự REMOVE, UPDATE, ADD; UPDATE chỉ khi khác);
  `stockNeed(rows,bookId,exceptKey:string|null,quantity:number):number` = số cuốn vượt số đơn đã giữ trước khi sửa;
  `correctionSummary(d,rows):{lines:string[]; stock:{bookCode:string;title:string;delta:number}[]; totalBefore:number; totalAfter:number; due:number}`
  (`totalBefore = orderTotal ?? goodsTotal`, `due = totalAfter − paidAmount`, âm = Cần hoàn).

- [ ] **Step 1: Test đỏ** `order-correction.spec.ts`: stage add/update/remove/undo; xóa dòng mới bỏ hẳn; `changesOf` bỏ UPDATE không đổi;
  `stockNeed` với dòng cũ A x1 + dòng mới A x2 → 2, ngoại trừ chính dòng đang sửa; summary: bỏ A 100.000đ của đơn 300.000đ đã nhận 300.000đ →
  totalAfter 200.000, due −100.000, stock `[{bookCode A, delta:+1}]`. `order-api.spec.ts`: `correct` POST đúng URL/body.
- [ ] **Step 2: Chạy** `npx ng test --watch=false --include='**/order-correction.spec.ts' --include='**/order-api.spec.ts'` (`code/frontend`) → FAIL.
- [ ] **Step 3:** Cài đặt các hàm/kiểu trên; form dòng dùng `ItemDraft` từ `order-models` thay type cục bộ.
- [ ] **Step 4:** Chạy lại → PASS. **Step 5: Commit** `feat(order): staged correction rows and API`.

### Task 4: Frontend — form dòng sách chế độ `staged`, gỡ `correcting`

**Files:** Modify `order-item-form/order-item-form.ts/.html/.spec.ts`, `order-values.ts` (+spec nếu có test `correctable`).

**Interfaces:**
- Consumes Task 3 (`CorrectionRow`, `stockNeed`, `ItemDraft`).
- Produces: `open(order:OrderDetail, item:OrderItem|null=null, staged:CorrectionRow[]|null=null)`; `staged()` boolean;
  `preview(): Pick<OrderItem,'titleSnapshot'|'bookCodeSnapshot'|'coverUrl'|'categoryName'|'listingId'>` cho dòng vừa nhập.

- [ ] **Step 1: Test đỏ** trong `order-item-form.spec.ts`: ở staged mode với đơn COMPLETED — form hợp lệ không cần lý do và không hiện ô lý do;
  số lượng sửa được; dòng cũ không đổi gì → không hợp lệ; dòng cũ đổi quantity → hợp lệ; sách website hết tồn khi tăng quantity dòng cũ →
  hiện tăng tồn nhanh với `addStock = stockNeed − stock` và emit đủ `addStock/expectedStock/expectedReserved`; `preview()` trả tên/mã/bìa
  của sách đã chọn. Mở form không staged trên đơn COMPLETED → không ghi được (đã gỡ `correcting`).
- [ ] **Step 2: Chạy** `--include='**/order-item-form.spec.ts'` → FAIL.
- [ ] **Step 3:** Thay `correcting()`/`correctedTotal()`/`correctable` bằng `staged`; `writable()` = DRAFT/KEEPING hoặc staged; `valid()` bỏ kiểm
  "dòng còn trong order.items" khi staged; `changed()` thêm quantity; `shortage()` khi staged = `max(0, stockNeed(rows,book.id,item?.id??null,qty) − book.stock)`
  cho cả dòng cũ; khi staged và đang sửa dòng CATALOG, kết quả tìm có `id === item.bookCopyId` thì đặt `chosen`; xóa khối Tổng cũ → mới và nhãn
  "Lý do sửa" khỏi template; xóa `correctable` khỏi `order-values.ts`.
- [ ] **Step 4:** Chạy lại → PASS. **Step 5: Commit** `feat(order): item form stages lines for a correction`.

### Task 5: Frontend — chế độ sửa trên trang đơn và hộp tóm tắt

**Files:** Create `order-detail/order-correction-dialog.ts/.html/.scss/.spec.ts`; Modify `order-detail/order-detail.ts/.html/.scss/.spec.ts`,
`order-detail/order-detail-view.ts/.spec.ts`.

**Interfaces:**
- Consumes Task 3, 4.
- Produces: `HeaderAction` thêm `'correct'`, `ACTION_LABELS.correct = 'Sửa sách trong đơn'`; `menuActions` thêm `'correct'` cho mọi COMPLETED (sau `tracking`).
- Produces: `OrderCorrectionDialog` inputs `summary`, `busy`, `error`, `fieldErrors`; outputs `save(reason:string)`, `cancel()`; ô lý do maxlength 300.

- [ ] **Step 1: Test đỏ**: `order-detail-view.spec` — COMPLETED (PICKUP và JNT) có `correct`, CANCELLED không có. `order-correction-dialog.spec` —
  hiện danh sách thay đổi, dòng tồn "+1"/"−1", Tổng cũ → mới, "Cần hoàn"/"Còn thu"; Lưu khóa khi lý do rỗng; emit lý do đã trim.
  `order-detail.spec` — chọn "Sửa sách trong đơn" hiện banner, bảng dùng dòng nháp (Mới/Đã sửa/gạch ngang + Hoàn tác), Hoàn đơn/menu/
  Nhận cọc/Hoàn tiền/Đối chiếu ẩn; "Xong, nhập lý do" khóa khi chưa có thay đổi; Lưu gọi `api.correct` với `changesOf` + reason + version +
  requestId; thành công → thoát chế độ, tải lại; lỗi 409 `stock_conflict` → vẫn ở chế độ sửa, giữ dòng nháp, hộp hiện lỗi và fieldErrors;
  `version_conflict` → báo phải tải lại; Hủy có thay đổi → `confirm`; `dirty()` true khi có dòng nháp (RF 5); đơn COMPLETED không còn nút Sửa trên dòng.
- [ ] **Step 2: Chạy** `--include='**/order-detail*.spec.ts' --include='**/order-correction-dialog.spec.ts'` → FAIL.
- [ ] **Step 3:** Trong `order-detail.ts`: `correctionRows = signal<CorrectionRow[]|null>(null)`; `select('correct')` → `startRows(d)`;
  `itemSaved` khi đang sửa → `stageAdd/stageUpdate` với `view` dựng từ `line` + `itemForm.preview()`; nút Thêm/Sửa mở form với `staged` rows;
  Xóa → `stageRemove` (không hỏi lý do); Pending kind mới `'correct'` gửi `api.correct`, giữ cơ chế retry/requestId sẵn có;
  `dirty()` gồm `correctionRows()` có thay đổi; bỏ `correctable` và điều kiện `editable() || correctable()` trên nút Sửa dòng.
- [ ] **Step 4:** Chạy lại → PASS; `npx ng test --watch=false` (toàn frontend) → PASS; `npx ng build` → đạt (2 cảnh báo SCSS có sẵn).
- [ ] **Step 5: Commit** `feat(order): edit mode and summary for completed orders`.

### Task 6: Tài liệu, kiểm trình duyệt, bàn giao

**Files:** Modify `docs/product/ORDER_ITEMS.md` (thay §1.1), `docs/product/ORDERS.md` (§3 câu COMPLETED, bảng API thêm `POST /{id}/corrections`),
`docs/verification/ORDER_ITEMS_VERIFICATION.md`, `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/specs/ORDER_CORRECTIONS.md` (trạng thái), `docs/PROGRESS.md`, `docs/DEV_LOG.md`.

- [ ] **Step 1:** ORDER_ITEMS §1.1 viết lại thành "Sửa sách trong đơn đã Hoàn tất (owner duyệt 14/12/2026)" theo spec §2–§4; sửa link anchor ở ORDERS §3 và README.
- [ ] **Step 2:** ROLLOUT_CHECKS thêm mục (không migration, backend trước frontend) gồm truy vấn đếm đơn COMPLETED có reservation `CONSUMED` lệch dòng:
  so `sum(order_items.quantity)` theo `(order_id, book_copy_id)` với `order_reservation.quantity` state `CONSUMED`, chỉ báo số đơn.
- [ ] **Step 3: Trình duyệt local** (preview tools, OWNER local): đơn J&T và đơn Khách tự lấy Hoàn tất — bỏ 1 cuốn, thêm 1 cuốn, đổi A→B, tăng tồn nhanh,
  Hủy, lỗi hết tồn; kiểm tồn sách website và Tổng/Cần hoàn; 1440 và 390 px. Ghi kết quả vào VERIFICATION.
- [ ] **Step 4:** Chạy lại toàn backend + frontend + build; ghi PROGRESS/DEV_LOG; giới hạn 400 dòng và link local đạt.
- [ ] **Step 5: Commit** `docs(order): completed-order corrections contract and checks`; merge `claude/order-corrections` vào `dev` local (chưa push nếu user chưa bảo).

## Quyết định khi viết plan (agent)

- Hộp tóm tắt hiện **tồn +/− theo mã MM** thay vì "tồn cũ → mới" như spec §3: trang không có sẵn tồn hiện tại của sách bị bỏ, đọc thêm
  từng sách làm chậm và dễ lệch; số tuyệt đối vẫn thấy ở trang sách. Đổi lại được nếu owner muốn.
- Lỗi hết tồn trả 409 kèm field `changes[i].quantity` nêu mã MM và số còn, để hộp chỉ đúng sách.
