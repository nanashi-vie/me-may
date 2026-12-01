# Xuất Excel sách đã bán — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** OWNER chọn khoảng ngày bán ở trang Quản lý đơn hàng và tải về một file `.xlsx`, mỗi dòng là một dòng sách đã bán.

**Architecture:** Service mới `OrderSalesExport` trong `vn.memay.order` đọc bằng một câu SQL JDBC và dựng workbook bằng Apache POI (đã có, dùng như `BookImportV5Export`). Endpoint `GET /api/v1/admin/orders/sales-export` trả byte[] giống `AdminBookImportController.export`. Frontend thêm nút + popover ngày ở `order-list`, tải file như `book-list.exportExcel()`.

**Tech Stack:** Spring Boot + Spring JDBC + Apache POI; Angular standalone + signals; JUnit/AssertJ; Vitest.

**Spec:** [ORDER_ITEMS mục 6](../product/ORDER_ITEMS.md#6-xuất-excel-sách-đã-bán-owner-duyệt-01122026)

## Global Constraints

- Chỉ OWNER: backend gọi `access.requireOwner(actor, false)` như `recentLots`; nút chỉ hiện khi `owner()`.
- Tham số `from`, `to` dạng `yyyy-MM-dd` (ngày giờ Việt Nam), bắt buộc; sai định dạng, `from > to`, hoặc quá 366 ngày tính cả hai đầu → 400 field `range`.
- Lọc `oi.sold_on BETWEEN from AND to`, `o.status IN ('KEEPING','READY_TO_SHIP','COMPLETED')`, `o.deleted_at IS NULL`.
- Tiêu đề cột đúng thứ tự và chữ: `Lô`, `Ngày bán`, `Tên khách`, `Thể loại`, `Tên sách`, `Số lượng`, `Giá bán`, `Trọng lượng`.
- Giá trị:
  - Lô = `lot_label`, sách website để trống.
  - Ngày bán là ô kiểu ngày, định dạng `dd/MM/yy`.
  - Tên khách = `customer_name_snapshot`.
  - Thể loại = tên `category` theo `oi.category_id`, nếu không có thì theo `book_copy.category_id`; không có thì trống.
  - Tên sách = `title_snapshot`.
  - Số lượng = `quantity` (kiểu số).
  - Giá bán = `unit_price_vnd`, kiểu số, định dạng `#,##0;-#,##0;"-"` (giá 0 hiện "-").
  - Trọng lượng = `unit_weight_grams`, kiểu số; null thì để ô trống.
- Thứ tự: `customer_name_snapshot` (so sánh không phân biệt hoa thường), `customer_code_snapshot`, `sold_on`, `oi.id`.
- Một sheet tên `Sách đã bán`, dòng tiêu đề in đậm và cố định (freeze pane 0,1). Không có dòng dữ liệu vẫn trả file có tiêu đề.
- Response: `Cache-Control: no-store`, content type xlsx, `Content-Disposition: attachment; filename="me-may-sach-da-ban-YYYYMMDD-YYYYMMDD.xlsx"` (from-to).
- Không thêm dependency, không migration.

## Review Focus

- Đơn trong Thùng rác, đơn Nháp và đơn Hủy/Hoàn không bao giờ xuất hiện trong file, kể cả khi ngày bán nằm trong khoảng.
- Hai khách trùng tên không bị trộn dòng (tách theo mã khách).
- Tên sách hoặc tên khách bắt đầu bằng `=`, `+`, `-`, `@` phải được ghi thành ô chữ, Excel không chạy như công thức.
- Khoảng ngày lớn (366 ngày, vài nghìn dòng) xuất trong vài giây, không tải toàn bộ đơn vào bộ nhớ ngoài các dòng cần.
- Người không phải OWNER: 403, và không thấy nút.

---

### Task 1: Backend — service và endpoint xuất

**Files:**
- Create: `code/backend/src/main/java/vn/memay/order/OrderSalesExport.java`
- Modify: `code/backend/src/main/java/vn/memay/order/OrderController.java` (thêm `@GetMapping("/sales-export")` trước các route `/{id}`)
- Test: `code/backend/src/test/java/vn/memay/order/OrderSalesExportTest.java` (dùng `OrderTestSupport`, như `OrderDraftTest`)

**Interfaces:**
- Produces: `byte[] OrderSalesExport.render(LocalDate from, LocalDate to, AdminUser actor)`; route `GET /api/v1/admin/orders/sales-export?from=&to=`.

- [ ] **Step 1: Test hỏng** trong `OrderSalesExportTest`. Dữ liệu dựng bằng service đơn có sẵn và `jdbc.update` để đặt status, `sold_on` và `deleted_at`. Đọc lại file bằng `XSSFWorkbook`.
  - `exportsSoldLinesInRangeSortedByCustomer`:
    - Có hai khách tên "B Khách" và "a Khách", mỗi khách một đơn KEEPING hoặc COMPLETED.
    - Có một dòng sách ngoài có lô "Lô 1" và thể loại PICTURE_BOOK, và một dòng sách website có thể loại sách gốc.
    - Kiểm tra hàng tiêu đề đúng 8 chữ.
    - Dòng 1 thuộc "a Khách".
    - Ô Lô là "Lô 1"; ô Lô của dòng sách website trống.
    - Ô Thể loại là "Picture book".
    - Ô Ngày bán là kiểu ngày có format `dd/MM/yy`.
    - Ô Số lượng và ô Giá bán là kiểu số.
  - `excludesDraftCancelledTrashedAndOutOfRange`:
    - Có một đơn DRAFT, một đơn CANCELLED, một đơn có `deleted_at`, và một dòng sách có `sold_on` ngoài khoảng.
    - Kiểm tra không dòng nào trong số đó xuất hiện. Khi khoảng ngày rỗng, file chỉ có dòng tiêu đề.
  - `zeroPriceShowsDashAndFormulaLikeTextStaysText`:
    - Dòng sách giá 0 có format giá chứa `"-"`.
    - Tên sách `=1+1` nằm trong ô kiểu STRING.
  - `rejectsBadRangeAndNonOwner`:
    - `from > to` trả 400, field `range`.
    - 367 ngày trả 400; 366 ngày thì xuất được.
    - Người dùng STAFF trả 403. Xem `OrderAccessTest` để biết cách kiểm quyền.
  - Thêm một test API kiểm header: `Cache-Control` chứa `no-store`, và filename là `me-may-sach-da-ban-20261101-20261130.xlsx`. Viết theo mẫu MockMvc trong `OrderApiTest`.
- [ ] **Step 2: Chạy** `./mvnw -q test -Dtest=OrderSalesExportTest` (trong `code/backend`). Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt.**
  - Viết một câu SQL `select ... from order_items oi join orders o ... left join book_copy b ... left join category c on c.id=coalesce(oi.category_id,b.category_id)`, `order by lower(o.customer_name_snapshot), o.customer_code_snapshot, oi.sold_on, oi.id`.
  - Dùng `XSSFWorkbook` với `RowCallbackHandler` để ghi từng dòng, không dựng List.
  - Ô chữ ghi bằng `setCellValue(String)`. Không bao giờ dùng `setCellFormula`.
  - Controller kiểm `from`/`to` và tạo tên file giống `AdminBookImportController.export`.
- [ ] **Step 4: Chạy** `./mvnw -q test -Dtest='Order*Test'`. Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(orders): export sold books by sale date`

### Task 2: Frontend — nút Xuất Excel và chọn ngày

**Files:**
- Modify: `code/frontend/src/app/features/admin/orders/order-api.ts`: thêm `salesExport(from: string, to: string)`, gọi `this.http.downloadResponse('/orders/sales-export', params)` như `BookImportApi.exportAll`.
- Modify: `order-list/order-list.ts`, `.html`, `.scss`, `.spec.ts`

**Interfaces:**
- Consumes: route Task 1. Dùng `shopDay()` từ `shared/date-presets` làm mặc định cho cả hai ngày.

- [ ] **Step 1: Test hỏng** trong `order-list.spec.ts`:
  - Người dùng STAFF không thấy nút "Xuất Excel".
  - Người dùng OWNER bấm "Xuất Excel" thì mở một khung có hai ô `type="date"` (Từ ngày, Đến ngày), cả hai mặc định là `shopDay()`.
  - Bấm "Tải file" gọi `salesExport(from, to)` và tạo link tải theo tên file trong `Content-Disposition`.
  - Khi Từ ngày sau Đến ngày: hiện "Từ ngày phải trước hoặc bằng Đến ngày", không gọi API.
  - Lỗi 400 hiện thông báo từ server. Lỗi 403 hiện "Chỉ chủ tiệm được xuất Excel.". Các lỗi khác hiện "Không xuất được file. Vui lòng thử lại.".
  - Trong lúc đang tải, nút bị khóa.
- [ ] **Step 2: Cài đặt.**
  - Đặt nút cạnh "+ Tạo đơn hàng".
  - Khung chọn ngày là popover nhỏ. Esc và nút "Hủy" đóng khung và trả focus về nút.
  - Phần tải file viết lại theo `book-list.exportExcel()` (busy, epoch, blob, link, revoke). Không tách helper dùng chung trong task này.
- [ ] **Step 3: Chạy** `npm test` và `npm run build` (trong `code/frontend`). Kết quả mong đợi: PASS, 0 warning.
- [ ] **Step 4: Commit** `feat(orders): download sold books as Excel`

### Task 3: Kiểm chứng và tài liệu

- [ ] Chạy backend `./mvnw -q verify`, frontend full test và build, ghi lại số liệu.
- [ ] Đo thời gian xuất 366 ngày trên dữ liệu tổng hợp khoảng 3000 dòng, ghi lại thời gian.
- [ ] Browser QA local bằng tài khoản OWNER (controller làm): xuất khoảng ngày có dữ liệu, mở file bằng POI hoặc Excel nếu có, kiểm tra cột, thứ tự và lô/thể loại.
- [ ] Cập nhật ORDER_VERIFICATION, PROGRESS, DEV_LOG, mục API trong ORDERS.md (chỉ một dòng route, giữ file ≤ 400 dòng).
- [ ] Gỡ đăng ký plan ở `docs/README.md` và xóa file plan này.
- [ ] Commit `docs(orders): record sold books export`
