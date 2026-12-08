# Xuất Excel đơn hàng và nhập đối chiếu — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay Xuất Excel sách đã bán bằng file đơn hàng có bộ lọc rõ ràng và nhập lại được để sửa/thêm/xóa sách ở đơn Nháp/Đang keep.

**Architecture:** Backend module `vn.memay.order` thêm export mới (sheet `Don hang` + sheet ẩn `_goc`), reader, planner (so file ↔ `_goc` ↔ DB) và service preview/confirm dùng lại `OrderDraftService` cho mọi thay đổi trong một transaction. An toàn file XLSX tách từ import sách thành `XlsxGuard` dùng chung. Frontend: component hộp xuất riêng thay popover trong danh sách đơn, trang nhập `/admin/orders/nhap-doi-chieu` theo mẫu `BookImport`.

**Tech Stack:** Spring Boot + Spring JDBC + Apache POI (có sẵn), PostgreSQL; Angular standalone + signals, Vitest.

**Spec:** [ORDER_RECONCILE.md](ORDER_RECONCILE.md) — đọc trước, kế hoạch dựa vào nó.

## Global Constraints

- Không migration, không dependency mới. Chỉ OWNER (backend kiểm, STAFF 403); route frontend đã `requireOwner`.
- Header sheet chính đúng thứ tự: `Mã dòng, Mã khách, Tên khách, Nguồn khách, Mã đơn, Trạng thái, Mã sách, Lô, Ngày bán, Thể loại, Tên sách, Số lượng, Giá bán, Trọng lượng`.
- Tên sheet: `Don hang`, `_goc` (veryHidden, protected). Ngày `dd/MM/yy`; giá `#,##0;-#,##0;"-"`; số lượng `#,##0`; text không bao giờ thành công thức.
- Nguồn khách = `<nhãn> · <giá trị>` với nhãn `TikTok, Threads, Zalo, Facebook, Instagram` theo `OrderRepository.CHANNEL`.
- Trạng thái hiển thị: `Nháp, Đang keep, Đang đóng gói, Hoàn tất`. Chỉ `DRAFT`, `KEEPING` sửa được.
- Giới hạn nhập: file ≤ 10 MiB, ≤ **2000** dòng dữ liệu (giữ biên node XML 150000 của `XlsxGuard`; spec ghi "builder đo lại" — chốt 2000, cập nhật spec §9), ≤ 10000 ký tự/ô, gate `BookImportGate`.
- Lý do tự động: `Nhập đối chiếu Excel · file xuất dd/MM HH:mm` (giờ VN). Ghi chú đơn `operation='RECONCILE_IMPORT'`, `request_id = exportId`.
- Copy lỗi tiếng Việt lấy nguyên văn từ spec §6 khi spec có câu.
- Commit trên branch `claude/order-reconcile` tạo từ `dev`; không co-author trailer; không push/merge `main`.

## Review Focus

1. Ô số/ngày Excel tự đổi kiểu sau khi mở-lưu (mã dòng thành số `1.23E+5`, ngày thành text) → vẫn đọc đúng, 0 thay đổi. Test ở Task 3.
2. Cùng một sách website xuất hiện hai dòng trong một đơn, chủ xóa một dòng → chỉ xóa đúng mã dòng đó, giữ tồn đúng. Test ở Task 5.
3. Đơn Đang keep bị giảm SL rồi thêm sách khác trong cùng file khi tồn sát nút → nhả trước giữ sau, không báo thiếu tồn giả. Test ở Task 5.
4. File có dòng trống ở giữa / dòng chỉ còn khoảng trắng → bỏ qua, không thành dòng Thêm lỗi. Test ở Task 3.
5. Hai lần xác nhận cùng file chạy song song → chỉ một lần ghi; lần kia nhận lỗi "File này đã được nhập" hoặc 429 gate, không sách trùng. Test ở Task 5.

---

### Task 1: Tách `XlsxGuard` dùng chung

**Files:**
- Create: `code/backend/src/main/java/vn/memay/catalogue/XlsxGuard.java`
- Modify: `code/backend/src/main/java/vn/memay/catalogue/BookImportXlsxReader.java` (static block, `preflight`, kiểm package trong `read`, `parse`, `bad`, `limit`)
- Test: `code/backend/src/test/java/vn/memay/catalogue/XlsxGuardTest.java`

**Interfaces:**
- Produces: `public final class XlsxGuard { public static OPCPackage open(Path file) throws Exception; public static void parse(InputStream in, DefaultHandler h) throws Exception; }` — `open` chạy preflight (ZIP, 60 MiB, 150000 node, 20000 shared strings/styles, 10000 ký tự) rồi mở `OPCPackage` READ và từ chối macro/OLE/liên kết ngoài; lỗi ném `BookImportException.file(422,"xlsx_invalid",…)` / `(413,"xlsx_limit",…)` với **đúng** message hiện tại.

- [ ] **Step 1:** Tạo branch `git switch -c claude/order-reconcile dev`; commit spec + plan + chỉ mục đang local (`docs(order): spec and plan for order excel reconcile`).
- [ ] **Step 2:** Viết `XlsxGuardTest`: `rejectsMacroWorkbook` (part `vbaProject.bin` → 422 `xlsx_invalid`), `rejectsExternalLink` (422), `opensPlainWorkbook` (POI tạo 1 sheet → `open` trả package có 1 sheet).
- [ ] **Step 3:** Chạy `bash code/backend/run-local.sh -B -ntp test -Dtest=XlsxGuardTest` (từ repo root) → FAIL (class chưa có).
- [ ] **Step 4:** Chuyển nguyên logic sang `XlsxGuard`; `BookImportXlsxReader.read` gọi `XlsxGuard.open` và `XlsxGuard.parse`. Không đổi hành vi.
- [ ] **Step 5:** Chạy `... test -Dtest='XlsxGuardTest,BookImport*Test'` → PASS toàn bộ.
- [ ] **Step 6:** Commit `refactor(import): share xlsx safety checks`.

### Task 2: Export mới thay `OrderSalesExport`

**Files:**
- Create: `code/backend/src/main/java/vn/memay/order/OrderExcelFormat.java`, `OrderExcelExport.java`
- Delete: `OrderSalesExport.java`; rename test `OrderSalesExportTest` → `OrderExcelExportTest` (giữ các case còn đúng, sửa header/cột)
- Modify: `OrderController.java:23-27` (endpoint `sales-export`)

**Interfaces:**
- Produces:
  - `final class OrderExcelFormat` — `VERSION=1`, `MAIN="Don hang"`, `BASE="_goc"`, `HEADERS` (Global Constraints), `STATUS_LABELS: Map<Status,String>`, `CHANNEL_LABELS: Map<String,String>`;
    `record Line(long itemId,String customerCode,String orderCode,Status status,String bookCode,String lot,LocalDate soldOn,String category,String title,long quantity,long unitPrice,Long weight)`;
    `record Meta(int version,UUID exportId,Instant exportedAt,String filter)`;
    `static String hash(Meta m,List<Line> lines)` — SHA-256 hex của serialization cố định (mọi trường, `|` phân cách, null = chuỗi rỗng, theo thứ tự lines).
  - `record ExportFilter(LocalDate from,LocalDate to,Long customerId,Set<Status> statuses)` (from/to null = Tất cả) trong `OrderExcelExport`.
  - `byte[] OrderExcelExport.render(ExportFilter f,AdminUser actor)`; `String OrderExcelExport.fileName(ExportFilter f,String customerCode,LocalDate today)`.
- `_goc` layout: hàng 0 = `format`, VERSION, exportId, exportedAt (ISO), filter (text mô tả), hash; mỗi hàng sau = các trường `Line` theo thứ tự record, **mọi ô text** (ngày ISO `yyyy-MM-dd`, status mã enum, weight trống khi null).

- [ ] **Step 1: Test** `OrderExcelExportTest`:
  - `exportsAllColumnsSortedByCustomerThenOrder`: hai khách, khách A có 2 đơn → header đúng 14 cột; thứ tự dòng tên khách A→Z, mã khách, mã đơn, ngày bán, id dòng; `Mã dòng` là text bằng `order_items.id`; `Trạng thái` = `Đang keep`; `Mã sách` = `book_code_snapshot`.
  - `includesDraftWhenTicked` / `respectsStatusSet`: Nháp có khi `statuses` gồm DRAFT, không có khi bỏ; CANCELLED/Thùng rác không bao giờ.
  - `allDatesIgnoresRange`: from/to null xuất dòng ngày bán 2020.
  - `customerFilter`: chỉ dòng của `customerId`.
  - `customerChannelLabel`: khách có `zalo_name='embechuche'` và `facebook_name` → `Zalo · embechuche`; không kênh → trống.
  - `baselineSheetIsVeryHiddenAndHashMatches`: sheet `_goc` `SheetVisibility.VERY_HIDDEN`, protected; `OrderExcelFormat.hash` tính lại từ nội dung bằng ô hash.
  - Giữ: `zeroPriceShowsDashAndFormulaLikeTextStaysText`, `quantityAndMissingWeightAreExported`, file rỗng chỉ có header, STAFF 403.
  - `rejectsBadFilters`: `statuses` rỗng/`CANCELLED` → `AdminApiException` field `statuses`; ngược ngày/quá 366 ngày → field `range` (message cũ).
- [ ] **Step 2:** Chạy `-Dtest=OrderExcelExportTest` → FAIL.
- [ ] **Step 3:** Cài đặt. SQL mở rộng câu cũ: thêm `oi.id, o.order_code, o.customer_code_snapshot, o.status, oi.book_code_snapshot`, `left join customer c` + `OrderRepository.CHANNEL`; `o.status = any(?)`; điều kiện ngày chỉ khi from/to khác null; `o.customer_id=?` khi có. Cột xám (`Mã dòng`…`Trọng lượng` trừ `Số lượng`, `Giá bán`; dòng không phải DRAFT/KEEPING xám toàn dòng), freeze hàng 1. `exportId = UUID.randomUUID()`, `exportedAt = db.clock.instant()`.
- [ ] **Step 4:** Controller: `GET /orders/sales-export?from&to&all&customerId&statuses` (`statuses` dạng `DRAFT,KEEPING,READY_TO_SHIP,COMPLETED`; `all=true` cùng from/to → 400 `invalid_request`). Tên file `me-may-don-hang-YYYYMMDD-YYYYMMDD.xlsx` / `me-may-don-hang-tat-ca.xlsx`, thêm `-KH-000110` khi lọc khách; giữ `no-store`.
- [ ] **Step 5:** Chạy `-Dtest='OrderExcelExportTest,OrderAccessTest'` → PASS.
- [ ] **Step 6:** Commit `feat(order): excel export with filters and baseline sheet`.

### Task 3: Đọc file nhập (`OrderImportReader`)

**Files:**
- Create: `code/backend/src/main/java/vn/memay/order/OrderImportReader.java`
- Test: `code/backend/src/test/java/vn/memay/order/OrderImportReaderTest.java`

**Interfaces:**
- Consumes: `XlsxGuard.open`, `OrderExcelFormat` (Task 1, 2); `BookImportDtos.ImportIssue`, `BookImportException`.
- Produces:
  - `record FileRow(int row,String itemId,String orderCode,String bookCode,String lot,String soldOn,String category,String title,String quantity,String unitPrice,String weight,Map<String,String> raw)` — giá trị đã trim; số nguyên chuẩn hóa bỏ `.0`; ngày Excel (số serial hoặc text `dd/MM/yy`, `dd/MM/yyyy`, `yyyy-MM-dd`) → ISO; `raw` giữ cột chỉ xem để kiểm đổi.
  - `record Parsed(OrderExcelFormat.Meta meta,List<OrderExcelFormat.Line> baseline,List<FileRow> rows,List<ImportIssue> issues)`.
  - `Parsed OrderImportReader.read(byte[] bytes)`; dùng POI `XSSFWorkbook` trên package đã qua `XlsxGuard.open`.
- Lỗi cấu trúc (ném `BookImportException.file(422,…)`): thiếu sheet `Don hang`/`_goc`; header khác `HEADERS`; `format`/VERSION sai; hash lệch → message `File gốc bị sửa, hãy xuất lại`. Ô công thức ở sheet chính → issue theo dòng. > 2000 dòng → 413 `Tối đa 2000 dòng dữ liệu.`.

- [ ] **Step 1: Test** (file dựng từ `OrderExcelExport.render` rồi sửa bằng POI):
  - `roundTripReadsBaselineAndRows`: số baseline = số dòng, mọi `FileRow` khớp `Line` tương ứng.
  - `numericItemIdAndDateTextAreNormalized`: ghi `Mã dòng` thành ô số, `Ngày bán` thành text `08/12/26` → giá trị chuẩn hóa như gốc. (Review Focus 1)
  - `blankRowsSkipped`: dòng trống/khoảng trắng giữa bảng không thành `FileRow`. (Review Focus 4)
  - `tamperedBaselineRejected`: sửa một ô `_goc` → 422 với message trên.
  - `wrongHeaderRejected`, `formulaCellIsRowIssue`, `tooManyRows` (2001 dòng → 413).
- [ ] **Step 2:** Chạy `-Dtest=OrderImportReaderTest` → FAIL.
- [ ] **Step 3:** Cài đặt `read`.
- [ ] **Step 4:** Chạy lại → PASS.
- [ ] **Step 5:** Commit `feat(order): read reconcile import file`.

### Task 4: So sánh và kiểm (`OrderImportPlanner`)

**Files:**
- Create: `code/backend/src/main/java/vn/memay/order/OrderImportPlanner.java`, `OrderImportDtos.java`
- Test: `code/backend/src/test/java/vn/memay/order/OrderImportPlannerTest.java`

**Interfaces:**
- Consumes: `OrderImportReader.Parsed`; `OrderRepository.require`, `CatalogMatchService.match`.
- Produces (`OrderImportDtos`):
  - `enum Kind{ADD,UPDATE,REMOVE}`;
  - `record Change(Kind kind,int row,Long itemId,String sourceType,String bookCopyId,String bookCode,String title,String lot,String categoryCode,LocalDate soldOn,Long weight,long quantity,long unitPrice,Long beforeQuantity,Long beforePrice,List<String> warnings)`;
  - `record OrderPlan(long orderId,String orderCode,String customerCode,String customerName,String customerChannel,Status status,List<Change> changes,int unchanged)`;
  - `record Preview(UUID exportId,Instant exportedAt,List<OrderPlan> orders,List<ImportIssue> issues,int totalIssues,boolean alreadyImported,String fingerprint)` — `fingerprint` = SHA-256 của exportId + danh sách change chuẩn hóa; null khi có issue hoặc `alreadyImported`.
  - `Preview OrderImportPlanner.plan(OrderImportReader.Parsed p)` — chỉ đọc; dùng lại trong confirm.
- Quy tắc: đúng bảng phân loại + danh sách lỗi spec §6 (cột `ImportIssue.column` = tên header). Xung đột so dòng DB (`order_items` theo id) với `Line` gốc trên các trường của `Line`; không đọc `orders.version`. `alreadyImported` = `exists(select 1 from order_action_notes where operation='RECONCILE_IMPORT' and request_id=?)`. Category nhập khớp `category.name` hoặc `code` không phân biệt hoa thường. Sách ngoài trùng tên website: `CatalogMatchService.match(title)` có `exact` → warning `Trùng tên sách trên web (MM-…); ghi Mã sách nếu là sách này.`. Giá website khác giá hiện tại → warning.

- [ ] **Step 1: Test** — mỗi test dựng đơn bằng `OrderTestSupport`, xuất, sửa file, `plan`:
  - `unchangedFileHasNoChanges` (fingerprint khác null, 0 change).
  - `classifiesUpdateRemoveAdd` (một mỗi loại, before/after đúng).
  - `readOnlyStatusRowsRejected`: sửa dòng đơn `READY_TO_SHIP` → issue `Đơn DH-… chỉ để xem`.
  - `addRequiresOrderInFile`, `unknownBookCode`, `manualNeedsTitleAndWeight`, `lotOnCatalogRow`, `quantityBelowOne`, `editedReadOnlyColumn`, `duplicateItemId`, `itemIdNotInBaseline`.
  - `webEditAfterExportIsConflict`: sửa SL dòng trên web và trong file → issue `Đơn DH-… đã đổi trên web sau lúc xuất (dd/MM HH:mm). Xuất lại để đối chiếu.`
  - `bookAddedOnWebAfterExportIsUntouched`: thêm sách trên web, file xóa một dòng khác → chỉ REMOVE dòng đó, không issue. (anti-goal)
  - `paymentAfterExportIsNotConflict`: ghi `order_payments` sau lúc xuất → không issue.
  - `orderMovedToPackingOrTrash` → issue.
  - `alreadyImportedDetected`: chèn note `RECONCILE_IMPORT` với exportId → `alreadyImported=true`, fingerprint null.
  - `duplicateManualTitleWarns`.
- [ ] **Step 2:** Chạy `-Dtest=OrderImportPlannerTest` → FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy → PASS.
- [ ] **Step 5:** Commit `feat(order): plan reconcile import against baseline and web`.

### Task 5: Preview/confirm và áp thay đổi (`OrderImportService`)

**Files:**
- Create: `code/backend/src/main/java/vn/memay/order/OrderImportService.java`, `OrderImportController.java`, `OrderImportExceptionHandler.java`
- Test: `code/backend/src/test/java/vn/memay/order/OrderImportServiceTest.java`, `OrderImportApiTest.java`

**Interfaces:**
- Consumes: Task 3–4; `OrderDraftService.addItem/updateItem/removeItem`; `OrderRepository.note`; `BookImportGate`; `OrderMutations.requireOwner`.
- Produces:
  - `OrderImportDtos.Preview OrderImportService.preview(AdminUser a,byte[] file)`;
  - `OrderImportDtos.Result OrderImportService.confirm(AdminUser a,byte[] file,String fingerprint)` với `record Result(int orders,int added,int updated,int removed,List<OrderLink> links)`, `record OrderLink(String id,String orderCode)`.
  - `POST /api/v1/admin/orders/reconcile-import/preview` (multipart `file`) → 200 `Preview`; `POST .../confirm` (`file`, `fingerprint`) → 200 `Result`. `no-store`. Lỗi: `BookImportException` → status + `{error,issues,totalIssues}`; sai fingerprint 409 `fingerprint_mismatch`; file đã nhập 409 `already_imported`; gate 429 như import sách; quá cỡ 413.
- `confirm` `@Transactional`: đọc file → lấy mã đơn từ baseline → khóa các đơn đó `select … for update` theo id tăng dần → `plan` (kiểm lại cả `alreadyImported` sau khi đã khóa) → so fingerprint → theo đơn: REMOVE → UPDATE → ADD qua `OrderDraftService` (đọc `version` hiện tại trước mỗi lệnh; `requestId = UUID.nameUUIDFromBytes(exportId+":"+kind+":"+(itemId hoặc row))`; `reason` = lý do tự động; dòng sách ngoài trùng tên gửi `MatchConfirmation(normalizedTitle,fingerprint,reason)` lấy từ `CatalogMatchService.match`) → `db.note(orderId,"RECONCILE_IMPORT",reason,new MutationMeta(null,exportId),actor)`. `AdminApiException` field error → ném 422 `BookImportException` với `ImportIssue(row, header tương ứng, error)` và rollback toàn bộ.

- [ ] **Step 1: Test** `OrderImportServiceTest`:
  - `confirmAppliesAllKindsAndNotes`: sau confirm đơn khớp file; `order_action_notes` có `RECONCILE_IMPORT` + `ITEM_REMOVE` với lý do tự động; tồn giữ chỗ của đơn KEEPING đúng.
  - `removesOnlyTheExportedDuplicateLine` (Review Focus 2).
  - `reduceThenAddWithTightStock` (Review Focus 3): tồn sách A = 1, đơn Đang keep giữ 1 cuốn A ở dòng X; file xóa dòng X và thêm dòng mới `MM-…` của A SL 1 → thành công (nhả trước, giữ sau).
  - `failureRollsBackEverything`: dòng thêm cuối thiếu tồn → 422, không đơn nào đổi.
  - `secondConfirmSameFileIsAlreadyImported`, kể cả file chỉ có dòng Thêm.
  - `concurrentConfirmWritesOnce` (Review Focus 5): hai thread confirm cùng file → đúng một thành công, DB không có sách trùng.
  - `fingerprintMismatch409`.
- [ ] **Step 2:** `OrderImportApiTest`: STAFF 403 cả hai endpoint; preview `no-store`; multipart thiếu `file` 400; file > 10 MiB 413.
- [ ] **Step 3:** Chạy `-Dtest='OrderImport*Test'` → FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy `-Dtest='OrderImport*Test,Order*Test,BookImport*Test'` → PASS.
- [ ] **Step 6:** Commit `feat(order): confirm reconcile import atomically`.

### Task 6: Hộp Xuất Excel (frontend)

**Files:**
- Create: `code/frontend/src/app/features/admin/orders/order-export/order-export.ts|.html|.scss|.spec.ts`
- Modify: `order-api.ts:30-35` (`salesExport` → `excelExport(q: ExcelExportQuery)`), `order-models.ts` (type), `order-list/order-list.ts|.html` (bỏ state/handler popover cũ dòng 153-157, 416-460 và khối `.sales-export-wrap`, dùng component mới; thêm link **Nhập lại**)

**Interfaces:**
- Produces: `type ExcelExportQuery = { from?: string; to?: string; all?: boolean; customerId?: string; statuses: OrderStatus[] }`; `OrderApi.excelExport(q)` → `downloadResponse('/orders/sales-export', params)` (`statuses` nối bằng dấu phẩy).
- `<app-order-export [customerId]="filter().customerId" [customerName]="customerName()">` — tự mở/đóng, focus, Esc, bấm ngoài như popover cũ.
- Copy: tiêu đề `Lọc theo Ngày bán (mặc định là ngày thêm sách vào đơn)`; chip `Hôm nay`, `Hôm qua`, `7 ngày`, `Tất cả`; `Khách:` `Tất cả` / `Đang lọc: <tên>`; `Đơn:` 4 ô tích; ghi chú `Sách của đơn Nháp và Đang keep sửa được trong file rồi Nhập lại.`; nút `Hủy`, `Tải file`.

- [ ] **Step 1: Test** `order-export.spec.ts`: chip Hôm nay/Hôm qua/7 ngày điền đúng Từ/Đến theo `shared/date-presets` (giờ VN); sửa tay bỏ chip; `Tất cả` ẩn ngày và gửi `all=true`; có `customerId` thì mặc định `Đang lọc` và gửi `customerId`; bỏ hết ô trạng thái → nút Tải disabled; ngược ngày → lỗi `Từ ngày phải trước hoặc bằng Đến ngày`, không gọi API; mặc định gửi đủ 4 trạng thái.
- [ ] **Step 2:** Sửa `order-list.spec.ts` / `order-api.spec.ts` theo API mới.
- [ ] **Step 3:** Chạy `npm --prefix code/frontend test -- --watch=false src/app/features/admin/orders` → FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy lại → PASS; `npm --prefix code/frontend run build` sạch.
- [ ] **Step 6:** Commit `feat(order): export dialog with date presets, customer and status`.

### Task 7: Trang Nhập lại (frontend)

**Files:**
- Create: `code/frontend/src/app/features/admin/orders/order-import/order-import.ts|.html|.scss|.spec.ts`
- Modify: `code/frontend/src/app/app.routes.ts:23` (thêm `orders/nhap-doi-chieu` **trước** `orders/:id`, `requireOwner`, title `Nhập lại đơn hàng | Mẹ Mây`), `order-api.ts` (`reconcilePreview(file)`, `reconcileConfirm(file, fingerprint)`), `order-models.ts` (types khớp `OrderImportDtos`).

**Interfaces:**
- Consumes: endpoint Task 5; `FileUpload` (`shared/file-upload`).
- Hành vi theo `BookImport`: chọn file → `Kiểm tra file` → danh sách gom khách → đơn (dòng Xóa đỏ, đứng đầu; `~ Sửa SL a → b · Giá x → y`; `+ Thêm`; `Không đổi: N dòng`), thanh tóm tắt `Tổng: N đơn · a xóa · b sửa · c thêm (file xuất dd/MM HH:mm)`; lỗi theo dòng/cột; cảnh báo; `File không có thay đổi`; `File này đã được nhập. Xuất lại nếu cần sửa tiếp`. Có xóa → hộp xác nhận `Sẽ xóa N cuốn khỏi M đơn`. Chọn file mới xóa kết quả cũ; response cũ bị bỏ qua. Kết quả: tóm tắt + link `/admin/orders/:id`.

- [ ] **Step 1: Test** `order-import.spec.ts`: render đủ ba loại thay đổi đúng thứ tự; nút Xác nhận tắt khi có issue / 0 thay đổi / `alreadyImported`; hộp xác nhận xóa hiện đúng số; chọn file mới trong lúc preview đang chờ → kết quả cũ không áp; 409 `fingerprint_mismatch` yêu cầu kiểm lại; text ô hiển thị plain (`<b>` không thành HTML); route `orders/nhap-doi-chieu` không bị `orders/:id` nuốt.
- [ ] **Step 2:** Chạy `npm --prefix code/frontend test -- --watch=false src/app/features/admin/orders/order-import` → FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy cả thư mục orders → PASS; build sạch.
- [ ] **Step 5:** Commit `feat(order): reconcile import page`.

### Task 8: Kiểm thật, gộp tài liệu, bàn giao

**Files:**
- Modify: `docs/product/ORDER_ITEMS.md` (thay §6 bằng contract mới), `docs/product/ORDERS.md` (§1 phạm vi, giữ ≤ 400 dòng), `docs/verification/ORDER_VERIFICATION.md`, `docs/runbooks/ROLLOUT_CHECKS.md` (mục không migration, backend trước frontend), `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- Delete: `docs/specs/ORDER_RECONCILE.md`, `docs/specs/ORDER_RECONCILE_PLAN.md`

- [ ] **Step 1:** Full backend `bash code/backend/run-local.sh -B -ntp clean verify` (root, `me_may_test`) → BUILD SUCCESS; frontend `npm --prefix code/frontend test -- --watch=false` và `run build` → đạt.
- [ ] **Step 2:** Trình duyệt local (OWNER, đăng nhập theo memory reference): xuất có Nháp; Tất cả; lọc khách; mở file bằng Excel/Numbers thật, lưu, nhập → `File không có thay đổi`; sửa/xóa/thêm → màn kiểm đúng, xác nhận, mở đơn kiểm sách + ghi chú; nhập lại → `File này đã được nhập`. Chụp ảnh làm bằng chứng.
- [ ] **Step 3:** Gộp quyết định vào contract, bằng chứng vào VERIFICATION/DEV_LOG, xóa spec + plan, gỡ khỏi chỉ mục; `wc -l` ≤ 400; `git diff --check`.
- [ ] **Step 4:** Commit `docs(order): fold reconcile spec into contracts`; báo owner để review và tích hợp `dev`.
