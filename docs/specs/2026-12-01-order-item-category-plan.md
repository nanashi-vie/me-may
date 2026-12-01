# Thể loại sách ngoài trong đơn — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dòng Sách ngoài trong đơn lưu được một thể loại thuộc danh mục web, nhập bằng ô gõ-để-lọc trong hộp Thêm/Sửa sách.

**Architecture:** Thêm `order_items.category_id` (V43), đi qua đúng đường `lotLabel` đang dùng (ItemRequest → OrderDraftService → OrderRepository → OrderItem → audit/fingerprint). Frontend thêm một combobox nhỏ trong `order-item-form`, hàm lọc thuần tách file riêng.

**Tech Stack:** Spring Boot + Spring JDBC + Flyway, Angular standalone (signals, ngModel), Vitest, JUnit/AssertJ.

**Spec:** [ORDER_ITEMS mục 5](../product/ORDER_ITEMS.md#5-thể-loại-sách-ngoài-owner-duyệt-01122026)

## Global Constraints

- API dùng `categoryCode` (mã như `PICTURE_BOOK`), không lộ id số; DB lưu `category_id`.
- Chỉ Sách ngoài (MANUAL). CATALOG gửi `categoryCode` khác rỗng → 400 field `categoryCode`; mã không tồn tại → 400 field `categoryCode`. Rỗng/null → NULL.
- Không bắt buộc. Dòng cũ giữ NULL, không backfill.
- Request không có `categoryCode` giữ fingerprint idempotency cũ (bỏ key khi null, như `soldOn`/`lotLabel`).
- Không thêm dependency. Không đổi API `/taxonomy`.
- Chuỗi giao diện tiếng Việt: nhãn "Thể loại", placeholder "Không bắt buộc", lỗi "Chọn thể loại trong danh sách".

## Review Focus

- Sửa dòng Sách ngoài không gửi `categoryCode` (client cũ): thể loại bị xóa thành NULL — chấp nhận giống `lotLabel` hiện tại; frontend mới luôn gửi giá trị đang có.
- Gõ xong rồi blur mà không chọn: chữ khớp đúng một nhãn (không dấu, không phân biệt hoa thường) thì tự nhận; còn lại hiện lỗi và khóa Lưu.
- Danh sách thể loại tải lỗi: ô vẫn hiện, form vẫn lưu được khi để trống.
- Chọn gợi ý sang Sách website rồi quay lại Sách ngoài: thể loại được khôi phục.
- Dòng Sách ngoài cũ (NULL) mở Sửa: ô trống, không tự điền thể loại dòng khác.

---

### Task 1: Backend — lưu, kiểm tra và trả thể loại

**Files:**
- Create: `code/backend/src/main/resources/db/migration/V43__order_item_category.sql`
- Modify: `code/backend/src/main/java/vn/memay/order/OrderDtos.java` (`OrderItem`, `ItemRequest`)
- Modify: `code/backend/src/main/java/vn/memay/order/OrderDraftService.java:74-79`
- Modify: `code/backend/src/main/java/vn/memay/order/OrderRepository.java:28`
- Modify: `code/backend/src/main/java/vn/memay/order/OrderMutations.java:27-29,63`
- Test: `code/backend/src/test/java/vn/memay/order/OrderDraftTest.java`

**Interfaces:**
- Produces: `OrderItem` thêm cuối `String categoryCode, String categoryName`; `ItemRequest` thêm cuối `String categoryCode`. Giữ các constructor phụ cũ (truyền null cho trường mới) để test/caller cũ không đổi.

- [ ] **Step 1: Migration V43**

```sql
ALTER TABLE order_items ADD COLUMN category_id BIGINT REFERENCES category(id);
ALTER TABLE order_items ADD CONSTRAINT order_items_category_manual_check CHECK(category_id IS NULL OR source_type='MANUAL');
```

- [ ] **Step 2: Viết test hỏng** `outsideBookCategoryIsOptionalValidatedAndRefusedForWebsiteBooks` trong `OrderDraftTest`:
  - add MANUAL với `categoryCode="PICTURE_BOOK"` → item có `categoryCode()=="PICTURE_BOOK"`, `categoryName()=="Picture book"`.
  - update cùng dòng với `categoryCode=""` → `categoryCode()` null.
  - add MANUAL với `"NO_SUCH"` → `AdminApiException` status 400, field `categoryCode`.
  - add CATALOG (`ready()`) với `"BOARD_BOOK"` → 400.
  - Fingerprint: gọi `run` hai lần cùng requestId với ItemRequest không có categoryCode thì lần hai trả cùng kết quả (không 409) — nếu `OrderDraftTest` đã có test idempotency cho item thì chỉ cần nó còn xanh.

- [ ] **Step 3: Chạy** `./mvnw -q test -Dtest=OrderDraftTest` (trong `code/backend`) → FAIL (constructor/cột chưa có).

- [ ] **Step 4: Cài đặt**
  - `OrderDraftService`: sau dòng tính `lot`, resolve `Long category`: MANUAL + mã khác rỗng → `select id from category where code=?`, không có → `AdminApiException.field("categoryCode","Chọn thể loại trong danh sách")`; CATALOG + mã khác rỗng → `field("categoryCode","Thể loại chỉ dành cho sách ngoài")`. Thêm `category_id` vào câu insert và update.
  - `OrderRepository.items`: `left join category c on c.id=i.category_id`, đọc `c.code`, `c.name`.
  - `OrderMutations.run`: thêm `if(map.get("categoryCode")==null)map.remove("categoryCode");`; `snapshot` thêm `String.valueOf(i.categoryCode())` vào cuối list `orderItems`.

- [ ] **Step 5: Chạy** `./mvnw -q test -Dtest='Order*Test'` → PASS.

- [ ] **Step 6: Commit** `feat(orders): store category for outside books`

### Task 2: Frontend — ô Thể loại gõ-để-lọc và hiển thị

**Files:**
- Create: `code/frontend/src/app/features/admin/orders/order-item-form/category-match.ts` + `category-match.spec.ts`
- Modify: `order-models.ts` (OrderItem: `categoryCode: string | null; categoryName: string | null`; item request: `categoryCode?: string | null`)
- Modify: `order-item-form/order-item-form.ts`, `.html`, `.spec.ts`, scss nếu cần
- Modify: `order-detail/order-detail.html` (dòng phụ `'Sách ngoài · ' + categoryName` khi có)

**Interfaces:**
- Consumes: `BookApi.taxonomy()` (`features/admin/books/book-api.ts`, có cache) → `Taxonomy.categories: TaxonomyOption[]` (`code`, `label`).
- Produces: `matchCategories(options: TaxonomyOption[], query: string): TaxonomyOption[]`.

- [ ] **Step 1: Test hỏng `category-match.spec.ts`**: với 9 thể loại seed,
  - `''` → cả 9 theo thứ tự gốc; `'pic'` → [Picture book]; `'bb'` → [Board book] (khớp chữ đầu các từ); `'lich'` → [Lịch sử]; `'LỊCH'` → [Lịch sử]; `'kinh th'` → [Kinh Thánh]; `'zzz'` → [].
  - Quy tắc: chuẩn hóa NFD bỏ dấu, `đ→d`, thường; khớp khi mọi từ của query là phần đầu của một từ trong nhãn (`-`/`&` coi như khoảng trắng), HOẶC query không có khoảng trắng và là phần đầu của chuỗi chữ cái đầu các từ.
- [ ] **Step 2: Chạy** `npx vitest run src/app/features/admin/orders/order-item-form/category-match.spec.ts` (trong `code/frontend`, dùng lệnh test hiện hành nếu khác) → FAIL; cài `category-match.ts`; chạy lại → PASS.
- [ ] **Step 3: Test hỏng trong `order-item-form.spec.ts`** (mock `BookApi.taxonomy` trả 3 thể loại):
  - Sách ngoài mới điền sẵn `categoryCode` của dòng MANUAL thêm gần nhất (dùng cùng tiêu chí `lastLot`); dòng NULL cũ mở Sửa thì trống.
  - Gõ `pic`, chọn mục → lưu gửi `categoryCode: 'PICTURE_BOOK'`; gõ `zzz` rồi blur → hiện "Chọn thể loại trong danh sách", không gọi lưu.
  - Sách website không có ô (`input[name="category"]` null) và gửi `categoryCode: null`.
  - `pickSuggestion` xóa thể loại; quay lại Sách ngoài khôi phục.
- [ ] **Step 4: Cài đặt** combobox trong form: `<input name="category" role="combobox" aria-expanded aria-controls aria-autocomplete="list">` + `<ul role="listbox">` hiện khi focus; ↑/↓ chọn, Enter chọn, Esc đóng; `mousedown.preventDefault` trên mục để blur không cắt click. Model giữ `categoryCode` và chữ đang gõ riêng; blur: chữ rỗng → null, khớp đúng một nhãn → nhận, còn lại → lỗi. Thêm `categoryCode` vào `manualDraft` và payload (MANUAL ? code : null). Đặt ô trong lưới cùng Trọng lượng/Lô, không làm vỡ bố cục 5:5 hiện có (thêm một hàng nếu cần).
- [ ] **Step 5: Chạy** test orders + `npm run build` (trong `code/frontend`) → PASS, 0 warning.
- [ ] **Step 6: Commit** `feat(orders): pick a category for outside books`

### Task 3: Tài liệu và kiểm chứng

- [ ] Backend `./mvnw -q verify`, frontend toàn bộ test + build → ghi số liệu.
- [ ] Browser QA local (OWNER): thêm Sách ngoài, gõ `bb`, lưu, thấy "Sách ngoài · Board book" trong bảng; sửa xóa thể loại.
- [ ] Cập nhật ORDER_VERIFICATION, DATA (cột mới), PROGRESS, DEV_LOG; gỡ đăng ký plan trong `docs/README.md` và xóa file plan này.
- [ ] Commit `docs(orders): record outside book category`
