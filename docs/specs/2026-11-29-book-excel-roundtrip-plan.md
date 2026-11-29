# Xuất Excel và nhập lại sách (V5) — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** OWNER xuất toàn bộ sách ra XLSX định dạng V5 đủ cột, sửa trong Excel, rồi nhập lại qua Import sách: dòng có mã thì cập nhật (kiểm version), dòng không mã thì tạo sách Ẩn.

**Architecture:** V5 là pipeline riêng bên cạnh V1–V4, dùng chung parser, gate, biên nhận và endpoint. Một loader `BookImportV5Snapshot` sinh giá trị ô chuẩn hóa cho mỗi sách; export ghi đúng các giá trị đó, còn import so sánh với chúng. Nhờ vậy xuất rồi nhập lại không sửa gì luôn ra 0 thay đổi. Mỗi dòng sửa đi qua `BookCommandService.update`.

**Tech Stack:** Spring Boot + Spring JDBC/JPA, Apache POI 6.0.0 (đã có), PostgreSQL/Flyway, Angular admin.

**Spec:** [2026-11-29-book-excel-roundtrip-design.md](2026-11-29-book-excel-roundtrip-design.md)

## Global Constraints

- Chỉ OWNER xuất/nhập; STAFF 403; response `Cache-Control: no-store`; không log nội dung ô.
- V5 tối đa 2000 dòng. V1–V4 giữ nguyên giới hạn (2 MiB, 100/500 dòng), fingerprint và biên nhận.
- Kiểm toàn file, còn lỗi thì chặn cả lô; preview không ghi DB; confirm là một transaction.
- Dòng bỏ khỏi file thì sách giữ nguyên. Không đổi mã, trạng thái xuất bản, publishedAt hay ảnh qua file.
- Giá trị bằng đúng giá trị đang lưu luôn được nhận. Ô đã đổi thì validate theo luật nhập hiện hành.
- Tên trùng ở dòng Sửa chỉ là cảnh báo và chỉ kiểm khi `ten_sach` đổi. Dòng Mới chặn trùng như V4.
- Giá: đổi `don_gia_kg` hoặc `trong_luong_g` mà hai giá giữ nguyên thì tính lại bằng công thức V4. Đổi giá thì giữ giá nhập.
- Không thêm dependency. Không chạy trên dữ liệu bán thật online, không tự deploy hoặc migrate online.
- Git: làm trên `dev` hoặc nhánh `claude/` tạo từ `dev`; không push `main`; commit không có dòng attribution.
- Backend test chạy theo [LOCAL](../runbooks/LOCAL.md). Nếu `me_may_test` lệch checksum Flyway thì dùng container PostgreSQL 17 tạm như DEV_LOG 29/11.

## Review Focus

- Mở file trong Excel rồi lưu: ISBN/mã có thể thành số, giá trị số thành `80000.0`, mô tả nhiều dòng thành `\r\n`. Vẫn phải ra 0 dòng Sửa (Task 2).
- Hai dòng trong file cùng mã, hoặc một dòng có mã của sách đã vào Thùng rác: lỗi đúng dòng, không ghi gì (Task 3).
- Dòng có thay đổi bị xung đột version, trong khi dòng Không đổi lại có version cũ: chỉ dòng đổi bị chặn (Task 3).
- Sách Công khai đổi thành dữ liệu không đủ để công khai (xóa thể loại, xóa giá): bị chặn, sách không bị ẩn ngầm (Task 4).
- Nhập lại đúng file vừa confirm (mất response, double click): trả biên nhận cũ, không báo xung đột (Task 4).

---

### Task 1: Schema V5, snapshot và export XLSX

**Files:**
- Modify: `code/backend/src/main/java/vn/memay/catalogue/BookImportSchema.java`
- Create: `code/backend/src/main/java/vn/memay/catalogue/BookImportV5Snapshot.java`
- Create: `code/backend/src/main/java/vn/memay/catalogue/BookImportV5Export.java`
- Modify: `code/backend/src/main/java/vn/memay/catalogue/AdminBookImportController.java`
- Modify: `code/backend/src/main/java/vn/memay/catalogue/BookImportTemplate.java` (template mặc định = V5 rỗng)
- Test: `code/backend/src/test/java/vn/memay/catalogue/BookImportV5ExportTest.java`

**Interfaces:**
- Produces:
  - `BookImportSchema.V5_HEADERS: List<String>`. Danh sách đúng thứ tự: `ma_sach, phien_ban, trang_thai, ten_sach, isbn, nha_xuat_ban, tac_gia, ngon_ngu, the_loai, kieu_bia, dac_diem, do_tuoi, trinh_do_doc, link_video, bo_suu_tap, mo_ta_sach, trong_luong_g, don_gia_kg, gia_tu, gia_den, ton_kho, tinh_trang, ghi_chu_noi_bo, thung`.
  - `BookImportSchema.V5_EDITABLE: List<String>` = V5_HEADERS trừ 3 cột đầu.
  - `BookImportSchema.version(headers)` trả `5` cho bộ V5.
  - `BookImportSchema.V5_MAX_ROWS = 2000`.
  - `record BookImportV5Snapshot.Current(long id, String bookCode, long version, BookDtos.Publication publication, Instant publishedAt, Map<String,String> cells)`. `cells` có key theo `V5_EDITABLE` và giá trị dạng canonical:
    - enum lưu mã;
    - đa trị (tuổi, bộ sưu tập) sort rồi nối bằng `;`;
    - `dac_diem` giữ thứ tự position;
    - bộ sưu tập lưu slug;
    - null lưu `""`;
    - mô tả lưu `\n`.
  - `BookImportV5Snapshot.loadAll(): List<Current>`. Loader này lấy sách chưa xóa và sort theo `book_code`.
  - `BookImportV5Snapshot.load(Collection<String> codes): Map<String,Current>`. Loader này lấy cả sách đã xóa, có thêm cờ `deleted` để reader báo lỗi Thùng rác: thêm `boolean deleted` vào `Current`.
  - `BookImportV5Export.render(ImportOptions options): byte[]`.
  - `GET /api/v1/admin/book-imports/export` trả attachment `me-may-sach-YYYYMMDD-HHmm.xlsx` theo giờ Asia/Ho_Chi_Minh.

- [ ] **Step 1: Write the failing test** `BookImportV5ExportTest` (kế thừa `CatalogueTestSupport`)
  - `exportsEveryLiveBookWithCanonicalCells()`: tạo 2 sách (1 Công khai có 2 đặc điểm, tuổi `AGE_4_6;AGE_0_3`, 1 bộ sưu tập, ISBN `0123456789`, mô tả 2 dòng), 1 sách trong Thùng rác. Gọi export và đọc lại bằng POI:
    - sheet `Sach`, header hàng 1 bằng `V5_HEADERS`;
    - đúng 2 dòng dữ liệu, sort theo mã;
    - `isbn` là ô STRING `0123456789`;
    - `do_tuoi` hiển thị nhãn `0–3;4–6`;
    - `trang_thai` = `Công khai`;
    - `phien_ban` bằng version;
    - mô tả chứa `\n`.
  - `staffCannotExport()`: STAFF nhận 403; OWNER nhận header `Cache-Control` có `no-store`.
  - `inactiveCollectionExportsRawSlug()`: sách gắn bộ sưu tập rồi tắt bộ sưu tập; ô `bo_suu_tap` vẫn là slug.

- [ ] **Step 2: Run** `./mvnw -B -ntp -Dtest=BookImportV5ExportTest test` từ `code/backend`. Expected: FAIL (lớp chưa có).

- [ ] **Step 3: Implement**
  - Loader: nạp theo lô bằng JDBC với vài query cho toàn bộ sách (book_copy, listing, variants tổng tồn, features, age groups, collections), không gọi `queries.detail` từng cuốn. `ton_kho` = tổng tồn như `BookDetail.totalStock`.
  - Export: XSSFWorkbook, mọi ô kiểu STRING (số cũng ghi text), style `@`. Freeze hàng 1. Ba cột đầu và `trang_thai` tô nền xám. Dropdown nhãn cho `the_loai`, `kieu_bia`, `trinh_do_doc`, `tinh_trang`, áp từ hàng 2 tới hàng 2001. Mô tả wrap, rộng 50.
  - Enum được ghi bằng nhãn trong `BookImportSchema` LABELS (mã → nhãn đầu tiên); không có nhãn thì ghi mã. `trang_thai`: ARCHIVED và publishedAt null → `Chưa xuất bản`, ARCHIVED → `Ẩn`, PUBLISHED → `Công khai`.
  - Template xlsx đổi sang header V5 không dữ liệu, giữ dropdown. Template CSV cũng đổi sang header V5.

- [ ] **Step 4: Run** lại test. Expected: PASS. Chạy thêm `-Dtest='BookImportTemplateTest'` và cập nhật kỳ vọng header V4 → V5 trong test đó.

- [ ] **Step 5: Commit** `feat(import): export all books as V5 workbook`

### Task 2: Đọc file V5 và nâng giới hạn

**Files:**
- Modify: `BookImportParser.java`, `BookImportXlsxReader.java`, `BookImportValidator.java`, `BookImportDtos.java`, `AdminBookImportController.java` (giới hạn bytes)
- Create: `code/backend/src/main/java/vn/memay/catalogue/BookImportV5Reader.java`
- Test: `code/backend/src/test/java/vn/memay/catalogue/BookImportV5ReaderTest.java`

**Interfaces:**
- Consumes: `V5_HEADERS`, `V5_MAX_ROWS`.
- Produces:
  - `record V5Row(String sheet, int row, String bookCode, Long version, Map<String,String> cells)`. Ở đây `cells` là ô V5_EDITABLE đã chuẩn hóa về dạng canonical như `Current.cells`: trim, nhãn → mã (không phân biệt hoa thường), đa trị sort, `\r\n` → `\n`, số dạng `80000.0`/`80000` → `80000`.
  - `BookImportV5Reader.read(List<CellRow>): V5Read(List<V5Row> rows, List<ImportIssue> issues)`. Reader này chỉ kiểm cấu trúc: mã dạng MM, `phien_ban` số nguyên ≥ 0, mã trùng trong file, dòng mới có `phien_ban` thì lỗi. Nó không validate nghiệp vụ, vì việc đó cần so với DB (Task 3).
  - Đổi giới hạn:
    - `BookImportSchema.MAX_UPLOAD_BYTES = 10 MiB` cho upload. Sau khi nhận diện header, V1–V4 vẫn bị chặn ở 2 MiB.
    - XLSX: `MAX_XML` = 60 MiB, giới hạn ô 20000 → 60000.
    - CSV: giới hạn dòng theo version (V5 = 2000).
  - Builder ghi số đo file xuất thật vào BOOK_IMPORT_VERIFICATION. Nếu file 700 sách vượt 1/3 giới hạn thì báo lại, không âm thầm nâng.

- [ ] **Step 1: Write the failing tests** `BookImportV5ReaderTest` (unit, không DB)
  - `normalizesExcelRoundTripArtifacts()`: các ô `"80000.0"`, ISBN `"123456789.0"`, mô tả `"a\r\nb"`, `" Picture Book "`, tuổi `"4-6; 0–3"` lần lượt thành `80000`, `123456789`, `a\nb`, `PICTURE_BOOK`, `AGE_0_3;AGE_4_6`.
  - Lưu ý ISBN: chỉ bỏ `.0` khi ô gốc là số. Ô text giữ nguyên.
  - `rejectsDuplicateCodesAndVersionOnNewRow()`: hai dòng mã `MM-0001` thì có issue `ma_sach/duplicate` ở cả hai dòng. Dòng không mã mà có `phien_ban` thì có issue `phien_ban/invalid`.
  - `parserAcceptsV5UpTo2000RowsAndRejects2001()`: dùng CSV, kỳ vọng 413 `row_limit` ở 2001 dòng.
  - `v4FileStillLimitedTo2MiB()`: file V4 3 MiB nhận 413.
  - Xem định dạng mã thật trong `BookCodeGenerator` để viết regex và fixture đúng.

- [ ] **Step 2: Run** `-Dtest=BookImportV5ReaderTest,BookImportParserTest`. Expected: FAIL.

- [ ] **Step 3: Implement.** `BookImportValidator.normalize` nhận version 5 rồi trả về document đánh dấu V5. Phần so sánh nằm ở Task 3; giữ nhánh V1–V4 không đổi byte nào. `XlsxReader` phải giữ được ô số dạng text. Nếu reader cần biết ô gốc là số, thêm cờ này vào `CellRow` dưới dạng tập cột số, bằng một constructor phụ.

- [ ] **Step 4: Run** lại cả `BookImport*Test` (unit). Expected: PASS, test V1–V4 không đổi.

- [ ] **Step 5: Commit** `feat(import): read V5 rows with Excel round-trip normalization`

### Task 3: So sánh với DB, phân loại dòng và preview

**Files:**
- Create: `code/backend/src/main/java/vn/memay/catalogue/BookImportV5Plan.java`
- Modify: `BookImportDtos.java`, `BookImportService.java`, `BookImportFingerprint.java`
- Test: `code/backend/src/test/java/vn/memay/catalogue/BookImportV5PreviewIntegrationTest.java`

**Interfaces:**
- Consumes: `V5Row`, `BookImportV5Snapshot.load`.
- Produces:
  - `enum V5Kind { NEW, UPDATE, UNCHANGED }`.
  - `record V5Change(String column, String before, String after)`, giá trị ở dạng hiển thị (nhãn).
  - `record V5Item(V5Kind kind, int row, String bookId, String bookCode, String title, boolean published, List<V5Change> changes, List<String> warnings)`.
  - `ImportDocument` thêm component cuối `List<V5Item> items`, null với V1–V4. Constructor cũ giữ nguyên chữ ký.
  - `BookImportV5Plan.build(ImportDocument v5, boolean lock): V5Result(List<V5Item> items, List<ImportIssue> issues, Map<Integer,PlannedWrite> writes)`.
  - `record PlannedWrite(long id, long version, BookWrite write, BookEntryInput.Options options)` dành cho dòng UPDATE. Dòng NEW dùng `ImportGroup` như V4.
  - `BookImportFingerprint.digestV5(List<V5Row>)`: SHA-256 trên `[5, rows sort theo (bookCode null cuối, nội dung)]`, gồm `phien_ban`.

- Quy tắc trong `build`:
  - Mã không tồn tại → `ma_sach/not_found`. Sách đã xóa → `ma_sach/trashed`.
  - Ô bằng `Current.cells` thì dùng giá trị đang lưu, không validate. Không ô nào khác thì là UNCHANGED, không kiểm version.
  - Có ô khác và `phien_ban != version` → `phien_ban/conflict`, message: `Cuốn này đã thay đổi sau lúc xuất (sửa trên web hoặc có đơn). Xóa dòng này hoặc xuất lại.`
  - Ô đổi được validate bằng luật nhập: `BookValidation.writeErrors`, enum/số như V4, `dac_diem` qua `BookFeatureStore.validate(codes, previous)`, bộ sưu tập theo slug active (slug đang gắn thì cho giữ dù inactive), `thung` qua `BookStorageBoxes`.
  - `ten_sach` đổi và trùng sách khác (so sánh `lower(trim)` như V4, loại chính nó) → thêm warning, không thêm issue.
  - Giá tính lại theo Global Constraints. Dùng `BookImportValidator.withCalculatedPrices`, đổi thành package-private static.
  - Dòng NEW đi qua đúng luồng V4 (validation và trùng tên chặn), rồi áp thêm `ton_kho`, `dac_diem`, `thung`, `ghi_chu_noi_bo`, `tinh_trang`, `ngon_ngu`.
- Preview: `BookImportService.preview` với V5 gọi `build(false)`, gắn `items` và `issues` vào document. Receipt tìm theo `digestV5` trước khi build, như V4.

- [ ] **Step 1: Write the failing tests** `BookImportV5PreviewIntegrationTest`
  - `exportThenImportUnchangedIsAllUnchanged()`: seed 3 sách đủ loại trường (có 1 sách bộ sưu tập inactive, 1 sách mã tình trạng legacy). Xuất qua endpoint rồi preview nguyên bytes: 0 issue, 3 UNCHANGED, `book_copy`/`audit_event` không đổi.
  - `reportsChangedCellsBeforeAndAfter()`: sửa `the_loai` và `link_video` ở 1 dòng. Kết quả có 1 UPDATE với 2 `V5Change` (`the_loai`: `Picture Book` → `Chapter`), các dòng khác UNCHANGED.
  - `conflictOnlyBlocksChangedStaleRows()`: xuất xong thì đổi tồn cuốn A qua API rồi sửa cuốn A và B trong file. Kết quả có issue `phien_ban/conflict` ở dòng A. Lần thứ hai chỉ đổi tồn cuốn C (không sửa C trong file): 0 issue.
  - `unknownTrashedAndDuplicateTitleRules()`: mã lạ → `not_found`; mã trong Thùng rác → `trashed`; đổi tên thành tên sách khác → warning, không issue; dòng mới trùng tên → issue `ten_sach/duplicate`.
  - `recomputesPricesWhenUnitChangesAlone()`: đổi `don_gia_kg` thành 80000 với trọng lượng 450 → change giá 36000/42000. Đổi cả giá thì giữ giá nhập.

- [ ] **Step 2: Run** `-Dtest=BookImportV5PreviewIntegrationTest`. Expected: FAIL.
- [ ] **Step 3: Implement** theo Interfaces.
- [ ] **Step 4: Run** lại cùng `BookImportApiTest`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(import): classify V5 rows against current books in preview`

### Task 4: Confirm, audit và biên nhận

**Files:**
- Create: `code/backend/src/main/resources/db/migration/V42__book_import_updates.sql`
- Modify: `BookImportTransaction.java`, `BookImportStore.java`, `BookCommandService.java`, `BookImportDtos.java`
- Test: `code/backend/src/test/java/vn/memay/catalogue/BookImportV5CommitIntegrationTest.java`, `BookImportMigrationTest.java`

**Interfaces:**
- Consumes: `BookImportV5Plan.build(doc, true)`, `PlannedWrite`.
- Produces:
  - Migration: `book_import_item` thêm `action VARCHAR(10) NOT NULL DEFAULT 'CREATE' CHECK (action IN ('CREATE','UPDATE'))`. Dòng UPDATE dùng `group_key` = `U` + số dòng (đúng regex sẵn có), dòng NEW dùng `R` + số dòng.
  - `ImportedBook` thêm `String action`, constructor cũ mặc định `CREATE`.
  - `BookCommandService.updateImported(AdminUser actor, PlannedWrite w, UUID batchId): BookDetail` gọi chung logic `update(...)`, media null, publishAfterSave false. Snapshot audit UPDATE có thêm `source=IMPORT` và `importBatchId`.
  - `BookImportTransaction.commitV5(AdminUser, ImportDocument): CommitResult`.

- Commit: insert batch (`on conflict(fingerprint) do nothing`, trả receipt cũ nếu đã có), khóa advisory titles như V4, rồi `build(true)`. Còn issue thì 422. Sau đó lần lượt tạo NEW và `updateImported` UPDATE theo thứ tự id. `AdminApiException` conflict hoặc validation từ `update` được đổi thành `ImportIssue` đúng dòng, rồi rollback toàn bộ.

- [ ] **Step 1: Write the failing tests** `BookImportV5CommitIntegrationTest`
  - `commitsUpdatesAndCreatesAtomically()`: file có 2 UPDATE và 1 NEW. Kết quả: 201; DB đổi đúng ô; sách mới ARCHIVED; `audit_event` có 2 UPDATE mang `source=IMPORT` và 1 CREATE; version tăng 1; UNCHANGED không tăng version.
  - `publishedBookStaysValid()`: xóa `gia_tu` của sách Công khai nhận 422 trên `gia_tu`, DB không đổi, sách vẫn Công khai.
  - `failureMidBatchRollsBackAll()`: dòng thứ 2 vi phạm validation lúc commit (đổi DB giữa preview và confirm) thì không dòng nào được ghi.
  - `retrySameFileReturnsReceipt()`: confirm lần 2 nhận 200 và cùng receipt, không báo conflict.
  - `staffForbidden()`: preview/confirm V5 với STAFF nhận 403.
  - `hiddenBookStaysHidden()`: sửa mô tả sách Ẩn có tồn > 0 → `GET /api/v1/books/{slug}` vẫn 404.
  - Thêm vào `BookImportMigrationTest`: cột `action` có default `CREATE`, các dòng cũ vẫn đọc được.
- [ ] **Step 2: Run** để thấy FAIL. **Step 3: Implement.** **Step 4: Run** `-Dtest='BookImport*Test,BookEntryContractTest'` để thấy PASS.
- [ ] **Step 5: Commit** `feat(import): commit V5 updates with audit and receipts`

### Task 5: Frontend — nút Xuất Excel và màn xem thay đổi

**Files:**
- Modify: `code/frontend/src/app/features/admin/books/book-import-api.ts`, `book-import-models.ts`, `book-list/book-list.html` và `.ts`, `book-import/book-import.html`, `.ts`, `.scss`
- Test: `book-import-api.spec.ts`, `book-import/book-import.spec.ts`, `book-list` spec hiện có

**Interfaces:**
- Consumes: `GET /book-imports/export`; `ImportDocument.items` (V5Item JSON); `ImportedBook.action`.
- Produces: `BookImportApi.exportAll(): Observable<HttpResponse<Blob>>` dùng `http.downloadResponse`.

- [ ] **Step 1: Write the failing specs**
  - `exportAll` gọi đúng URL kiểu blob.
  - `book-list`: OWNER thấy nút `Xuất Excel` cạnh `Import sách`, STAFF không thấy. Bấm thì tải với tên file lấy từ `Content-Disposition`, fallback `me-may-sach.xlsx`. Lỗi thì hiện `role="alert"`, không reload.
  - `book-import`: preview có `schemaVersion: 5` hiện tóm tắt `Mới N · Sửa N · Không đổi N` và bảng dòng UPDATE (Mã, Tên, Cột, Cũ, Mới, nhãn `Công khai`), cảnh báo trùng tên, không còn danh sách `details` V4. Nút xác nhận ghi `Xác nhận: tạo N, sửa N sách`. 0 NEW và 0 UPDATE thì disable xác nhận và báo `File không có thay đổi`.
  - Receipt V5 hiện riêng hai nhóm Đã sửa và Đã tạo.
- [ ] **Step 2: Run** `npm test -- --watch=false --include='**/book-*.spec.ts'` từ `code/frontend`. Expected: FAIL.
- [ ] **Step 3: Implement.** Bảng thay đổi đặt trong `.table-scroll`, chịu được khoảng 700 dòng. Ô dài cắt bằng CSS và có `title` đầy đủ. Giữ style admin hiện có.
- [ ] **Step 4: Run** `npm test -- --watch=false` và `npm run build`. Expected: toàn bộ PASS, build 0 cảnh báo.
- [ ] **Step 5: Commit** `feat(admin): export books and review V5 changes before import`

### Task 6: Kiểm chứng thực tế, tài liệu, dọn spec

**Files:**
- Modify: `docs/product/BOOK_IMPORT.md` (mục V5: luồng, quy tắc, API export, giới hạn đo được), `docs/context/DATA.md` (format V5 + migration V42), `docs/verification/BOOK_IMPORT_VERIFICATION.md`, `docs/runbooks/ROLLOUT_CHECKS.md` (mục V42), `docs/PROGRESS.md`, `docs/DEV_LOG.md`, `docs/README.md`
- Delete: hai file spec và plan này, sau khi đã chuyển đủ quyết định và tiêu chí.

- [ ] **Step 1:** Chạy `bash code/backend/run-local.sh -B -ntp verify`. Expected: toàn bộ test pass. Ghi số test.
- [ ] **Step 2:** Trên DB local đã có bản sao dữ liệu cỡ thật (không phải prod):
  - Xuất file, ghi kích thước file và thời gian export, preview, confirm.
  - Mở file trong Excel hoặc LibreOffice, lưu, preview lại: 0 Sửa.
  - Sửa khoảng 100 dòng rồi confirm.
  - Đếm số sách có giá trị legacy hoặc inactive.
  - Nếu DB local không có dữ liệu cỡ thật thì seed 700 sách giả và ghi rõ giới hạn đó.
- [ ] **Step 3:** Browser QA bằng `preview_start` frontend và backend local: OWNER xuất → sửa → nhập → xem thay đổi → xác nhận. STAFF không thấy nút. Chụp màn hình.
- [ ] **Step 4:** Chuyển quyết định vào BOOK_IMPORT/DATA (≤400 dòng mỗi file, tách nếu vượt), bằng chứng vào VERIFICATION, rồi xóa spec/plan và gỡ link ở README. Kiểm `wc -l` và link local.
- [ ] **Step 5: Commit** `docs(import): record V5 export round-trip contract and evidence`. Push lên `dev` khi user đồng ý.
