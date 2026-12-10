# Nhập lại đơn theo mã DH — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Nhập lại" so file Excel thẳng với đơn đang có trên web theo mã `DH-…`, nhận sửa Ngày bán và các cột khác, và bỏ hẳn cơ chế `_goc`.

**Architecture:** `OrderSheetReader` đọc file thành dòng chữ chuẩn hóa, không đụng database. `OrderLineMatcher` (thuần, không Spring) ghép dòng file với dòng của một đơn. `OrderImportPlanner` đọc đơn trên web và dựng preview; `OrderImportService` khóa đơn, lập lại kế hoạch, so fingerprint rồi ghi qua `OrderDraftService`.

**Tech Stack:** Spring Boot + JDBC, Apache POI, JUnit/AssertJ trên PostgreSQL test; Angular signals, Vitest.

**Spec:** [ORDER_IMPORT_BY_CODE.md](ORDER_IMPORT_BY_CODE.md). Đọc trước khi làm; plan không chép lại bảng cột ở §5 và danh sách lỗi ở §6.

## Global Constraints

- Chỉ OWNER; `.xlsx` ≤ 10 MiB, ≤ 2000 dòng dữ liệu; giữ `XlsxGuard`, `BookImportGate`, `no-store`.
- Không migration, không dependency mới. `OrderDraftService` chỉ sửa ở Task 0.
- Chỉ ghi đơn `DRAFT` và `KEEPING`. Không xóa dòng nào chủ không tích.
- Ô trống = giữ giá trị web. Ngày theo `OrderValidation.ZONE`.
- Không còn chuỗi `_goc`, `already_imported`, `alreadyImported`, `exportId` trong `code/*/src` ngoài test tương thích file cũ.
- Dữ liệu test là dữ liệu giả. Commit không có trailer Co-Authored-By.
- Branch `claude/order-import-dh` tạo từ `dev` (đã gồm `b021e12`). Không push hoặc merge khi owner chưa yêu cầu.
- Test backend, chạy ở root: `bash code/backend/run-local.sh -B -ntp test -Dtest='<Tên>'`. Test frontend, chạy ở `code/frontend`: `npx ng test --watch=false`.

## Review Focus

1. Sách ngoài có tên trùng một sách trong kho (kho thêm sau): chỉ sửa Ngày bán vẫn phải nhập được, không ra `manual_match_confirmation_required`. (Task 0, 3)
2. Nhập xong, sửa ngược trên web, rồi nhập lại cùng file: phải áp dụng lại, không ra `idempotency_conflict`. (Task 3)
3. Dòng có Mã dòng nhưng web đã xóa dòng đó: không tự thêm lại, hiện thành dòng phải tích. (Task 1, 3)
4. Dòng file bị lỗi nhưng đã ghép được với sách trên web: sách đó không được hiện trong danh sách "Web có, file không có". (Task 3)
5. Công thức chưa có kết quả lưu sẵn: báo lỗi dòng, không hiểu thành 0đ. (Task 2)

---

### Task 0: Sách ngoài trùng tên sách web chỉ cần ô tích

**Files:**
- Modify: `OrderDraftService.java` (nhánh `MANUAL` của `writeItem`), `CatalogMatchService.java` (`confirm`), `OrderDtos.java`, `OrderRepository.java` (`items`), `OrderImportService.java` (`add`), cùng thư mục `code/backend/src/main/java/vn/memay/order/`
- Modify: `code/frontend/src/app/features/admin/orders/order-models.ts`, `order-item-form/order-item-form.{ts,html}`
- Test: `OrderDraftTest.java`, `OrderApiTest.java`, `order-item-form.spec.ts`

**Interfaces:**
- Produces: `MatchConfirmation(String normalizedTitle,String fingerprint)`; `OrderItem` không còn `manualMatchOverrideReason`; `CatalogMatchService.confirm(String title,MatchConfirmation c)` trả fingerprint khi có trùng hẳn, `null` khi không trùng. Cột `manual_match_override_reason` không còn được đọc hoặc ghi.

- [ ] **Step 1: Viết test.** Sửa các test cũ đang truyền hoặc kiểm lý do, thêm:
```java
// OrderDraftTest
@Test void exactTitleNeedsOnlyConfirmation() // không confirmation -> ManualMatchException; có title+fingerprint -> lưu, manual_match_evidence = fingerprint
@Test void sameTitleEditNeverAsksAgain() // dòng MANUAL "Alpha"; đổi title một book_copy thành "Alpha"; updateItem chỉ đổi soldOn, confirmation null -> lưu được
@Test void sameTitleEditSurvivesCatalogueVersionChange() // đã xác nhận, tăng book_copy.version, đổi giá dòng -> lưu được, evidence giữ nguyên
@Test void renameToExactTitleStillAsks()
// OrderApiTest
@Test void oldClientSendingReasonIsAccepted() // matchConfirmation có thêm "reason" -> 2xx
```
```ts
it('an exact title needs only the tick') // không có textarea[name=overrideReason]; tích -> valid; matchConfirmation = { normalizedTitle: 'sach cuoi', fingerprint: 'fp' }
it('editing without renaming does not ask') // api.matches không được gọi, không có ô tích, valid() true
it('renaming an existing line to an exact title asks for the tick')
```
- [ ] **Step 2: Chạy** `-Dtest='OrderDraftTest,OrderApiTest'` và test frontend. Các test mới FAIL.
- [ ] **Step 3: Sửa backend.** Giữ nguyên tên (`old!=null&&title.equals(old.titleSnapshot())`) thì bỏ qua `match.confirm` và giữ evidence cũ; thêm mới hoặc đổi tên thì phải qua `confirm`. `OrderController.decode` từ chối trường lạ, nên đánh dấu `@JsonIgnoreProperties("reason")` trên `MatchConfirmation` để tab web cũ còn gửi lý do không bị 400.
- [ ] **Step 4: Sửa frontend.** Bỏ `overrideReason` và textarea; giữ câu "Tên trùng với sách trên website. Chọn sách có sẵn hoặc xác nhận đây là sách khác." và ô tích "Đã kiểm tra và xác nhận đây là sách ngoài". Tên bằng `item.titleSnapshot` thì không gọi `matches`.
- [ ] **Step 5: Chạy lại, PASS. Commit** `feat(order): confirm duplicate outside book with a tick only`.

### Task 1: Ghép dòng file với dòng của đơn

**Files:**
- Create: `code/backend/src/main/java/vn/memay/order/OrderLineMatcher.java`
- Test: `code/backend/src/test/java/vn/memay/order/OrderLineMatcherTest.java` (JUnit thuần, không Spring)

**Interfaces:**
- Consumes: `TitleMatch.normalize`, `TitleMatch.score`, `TitleMatch.THRESHOLD`.
- Produces:
```java
final class OrderLineMatcher {
 record Web(long itemId,String bookCode,String title,long unitPrice,LocalDate soldOn){}
 /** itemId, unitPrice, soldOn là null khi file không có hoặc không đọc được. */
 record Row(int row,Long itemId,String bookCode,String title,Long unitPrice,LocalDate soldOn){}
 enum By{ITEM_ID,BOOK_CODE,TITLE}
 record Pair(Web web,By by){}
 /** pairs: theo số dòng Excel; similar: dòng chưa ghép -> sách gần giống chưa ghép; extras: sách web không có dòng nào. */
 record Result(Map<Integer,Pair> pairs,Map<Integer,Web> similar,List<Web> extras){}
 static Result match(List<Web> web,List<Row> rows)
}
```

- [ ] **Step 1: Viết test.** `w(id,code,title,price,day)` và `r(row,id,code,title,price,day)` là hàm dựng ngắn trong test; `D1`, `D2` là hai ngày khác nhau.
```java
@Test void itemIdWinsOverTitle(){ // hai cuốn cùng tên, file đảo thứ tự
 var m=match(List.of(w(1,null,"Alpha",1000,D1),w(2,null,"Alpha",1000,D1)),List.of(r(5,2L,null,"Alpha",1000L,D1),r(6,1L,null,"Alpha",1000L,D1)));
 assertThat(m.pairs().get(5).web().itemId()).isEqualTo(2);assertThat(m.pairs().get(6).web().itemId()).isEqualTo(1);assertThat(m.extras()).isEmpty();}
@Test void itemIdRowsAreMatchedBeforeTitleRows(){ // dòng không mã đứng trước không được lấy mất cuốn của dòng có mã
 var m=match(List.of(w(1,null,"Alpha",1000,D1),w(2,null,"Alpha",1000,D1)),List.of(r(5,null,null,"Alpha",1000L,D1),r(6,1L,null,"Alpha",1000L,D1)));
 assertThat(m.pairs().get(5).web().itemId()).isEqualTo(2);assertThat(m.pairs().get(6).by()).isEqualTo(By.ITEM_ID);}
@Test void bookCodeThenTitle(){
 var m=match(List.of(w(1,"MM-000001","Alpha",1000,D1),w(2,null,"Béta!",1000,D1)),List.of(r(5,null,"mm-000001",null,null,null),r(6,null,null,"beta",null,null)));
 assertThat(m.pairs().get(5).by()).isEqualTo(By.BOOK_CODE);assertThat(m.pairs().get(6).by()).isEqualTo(By.TITLE);}
@Test void sameTitlePrefersPriceThenDateThenOldest(){
 var web=List.of(w(1,null,"Alpha",1000,D1),w(2,null,"Alpha",2000,D1),w(3,null,"Alpha",2000,D2));
 assertThat(match(web,List.of(r(5,null,null,"Alpha",2000L,D2))).pairs().get(5).web().itemId()).isEqualTo(3);
 assertThat(match(web,List.of(r(5,null,null,"Alpha",2000L,null))).pairs().get(5).web().itemId()).isEqualTo(2);
 assertThat(match(web,List.of(r(5,null,null,"Alpha",null,null))).pairs().get(5).web().itemId()).isEqualTo(1);}
@Test void nearTitleIsSimilarNotPaired(){
 var m=match(List.of(w(1,null,"World History atlas",1000,D1)),List.of(r(5,null,null,"History atlas",1000L,D1)));
 assertThat(m.pairs()).isEmpty();assertThat(m.similar().get(5).itemId()).isEqualTo(1);assertThat(m.extras()).extracting(Web::itemId).containsExactly(1L);}
@Test void unknownItemIdFallsBackToTitleOrStaysUnpaired(){
 var web=List.of(w(1,null,"Alpha",1000,D1));
 assertThat(match(web,List.of(r(5,99L,null,"Alpha",null,null))).pairs().get(5).by()).isEqualTo(By.TITLE);
 assertThat(match(web,List.of(r(5,99L,null,"Zzz",null,null))).pairs()).isEmpty();}
```
- [ ] **Step 2: Chạy `-Dtest='OrderLineMatcherTest'`.** Phải FAIL vì chưa có class.
- [ ] **Step 3: Viết `match`.** Ba lượt cho cả đơn: Mã dòng, Mã sách (không phân biệt hoa/thường), tên chuẩn hóa. Tên rỗng không bao giờ ghép. Lượt 2 và 3 dùng cùng thứ tự ưu tiên giá, ngày, `itemId`. `similar` lấy điểm cao nhất ≥ `THRESHOLD` trong các cuốn còn lại.
- [ ] **Step 4: Chạy lại.** PASS 6 test.
- [ ] **Step 5: Commit** `feat(order): match excel rows to order lines`.

### Task 2: Đọc sheet theo tên cột

**Files:**
- Create: `code/backend/src/main/java/vn/memay/order/OrderSheetReader.java`
- Test: `code/backend/src/test/java/vn/memay/order/OrderSheetReaderTest.java`

**Interfaces:**
- Consumes: `OrderExcelFormat.MAIN`, `OrderExcelFormat.HEADERS`, `XlsxGuard`, `BookImportException`, `ImportIssue`.
- Produces:
```java
@Component public class OrderSheetReader {
 static final int MAX_ROWS=2000;
 /** Chữ đã trim, "" khi trống hoặc không có cột; orderCode đã về dạng DH-000035; soldOn là yyyy-MM-dd khi đọc được. */
 public record FileRow(int row,String itemId,String customerCode,String customerName,String orderCode,String bookCode,String lot,String soldOn,String category,String title,String quantity,String unitPrice,String weight,boolean broken){}
 public record Parsed(String sheet,List<FileRow> rows,List<ImportIssue> issues){}
 public Parsed read(byte[] bytes)
 static String orderCode(String raw)
}
```
`broken` là dòng có ô công thức lỗi; lỗi nằm trong `issues`, dòng vẫn có trong `rows` để Task 3 ghép sách.

- [ ] **Step 1: Viết test.** Hàm dùng chung cho các task sau: `static byte[] file(String sheet,int headerRow,List<String> headers,Object[]... rows)` (headerRow đếm từ 0; `LocalDate` ghi thành ô ngày, số thành ô số, `null` bỏ ô) và chuyển `static byte[] edit(byte[],Consumer<XSSFWorkbook>)` từ `OrderImportReaderTest` sang đây.
```java
@Test void readsOwnSheetByHeaderNameInAnyOrder(){
 var p=reader.read(file("So keep",2,List.of("Tên sách","Gía bán","MÃ ĐƠN","Ngày bán","Ghi chú"),new Object[]{"Alpha",45000,"ĐH-35",DAY,"x"}));
 assertThat(p.issues()).isEmpty();var r=p.rows().getFirst();
 assertThat(r.row()).isEqualTo(4);assertThat(r.orderCode()).isEqualTo("DH-000035");assertThat(r.unitPrice()).isEqualTo("45000");assertThat(r.soldOn()).isEqualTo(DAY.toString());assertThat(r.quantity()).isEmpty();assertThat(r.itemId()).isEmpty();}
@ParameterizedTest @CsvSource({"DH-000035,DH-000035","ĐH-000035,DH-000035","đh-35,DH-000035","dh 35,DH-000035","DH-1234567,DH-1234567","X1,X1"})
void normalizesOrderCode(String raw,String expected){assertThat(OrderSheetReader.orderCode(raw)).isEqualTo(expected);}
@Test void exportedFileStillReads() // file từ OrderExcelExport: rows đủ, issues rỗng, sheet "Don hang"
@Test void textDatesAndNumericIds() // "15/11/26","15/11/2026","2026-11-15" -> DAY; Mã dòng dạng số -> chữ không ".0"
@Test void cachedFormulaIsRead() // đặt công thức 2*102 rồi evaluate -> "204", không issue
@Test void formulaWithoutCachedValueOrWithErrorIsRowIssue() // setCellFormula không evaluate; và 1/0 đã evaluate
 // mỗi trường hợp: broken=true, đúng một issue, message "Công thức chưa có kết quả. Mở file bằng Excel, lưu lại rồi nhập."
@Test void blankTotalRowsExtraColumnsAndSheetsIgnored()
@Test void missingHeaderRejected()
 // thiếu Mã đơn, hoặc có Mã đơn nhưng thiếu cả Mã dòng/Mã sách/Tên sách, hoặc tiêu đề ở hàng 11:
 // 422 order_import_invalid "Không tìm thấy cột Mã đơn và cột Tên sách (hoặc Mã sách, Mã dòng) trong 10 hàng đầu."
@Test void tooManyRowsRejected() // 2001 dòng: 413 "Tối đa 2000 dòng dữ liệu."
@Test void notAnXlsxRejected()
```
- [ ] **Step 2: Chạy `-Dtest='OrderSheetReaderTest'`.** FAIL vì chưa có class.
- [ ] **Step 3: Viết `OrderSheetReader`.** So tiêu đề bằng `TitleMatch.normalize`; hai cột trùng tên lấy cột đầu. Chỉ xét sheet đang hiện. Công thức chưa tính: `((XSSFCell)cell).getCTCell().isSetV()` là false (POI trả 0 nếu đọc thẳng). Giữ định dạng ngày và số như `OrderImportReader.value`. Công thức ở cột không dùng thì bỏ qua.
- [ ] **Step 4: Chạy lại.** PASS.
- [ ] **Step 5: Commit** `feat(order): read order excel by column name`.

### Task 3: Preview và xác nhận theo mã DH

**Files:**
- Modify: `OrderImportDtos.java`, `OrderImportPlanner.java`, `OrderImportService.java`, `OrderImportController.java` (cùng thư mục `code/backend/src/main/java/vn/memay/order/`)
- Delete: `OrderImportReader.java`, `OrderImportReaderTest.java`
- Test: viết lại `OrderImportPlannerTest.java`, `OrderImportServiceTest.java`

**Interfaces:**
- Consumes: Task 1, Task 2.
- Produces (JSON cho Task 5 dùng đúng các tên này):
```java
public enum Kind{ADD,UPDATE}
/** field: soldOn, quantity, unitPrice, weight, title, lot, category. Ngày là yyyy-MM-dd, số là chữ số, category là tên thể loại, null khi trống. */
public record FieldDiff(String field,String before,String after){}
/** Giá trị là giá trị SAU khi nhập. optional = phải tích mới thêm (chỉ ADD). diffs rỗng với ADD. */
public record Change(Kind kind,int row,Long itemId,String sourceType,String bookCopyId,String bookCode,String title,String lot,String categoryCode,LocalDate soldOn,Long weight,long quantity,long unitPrice,List<FieldDiff> diffs,boolean optional,List<String> warnings){}
public record Extra(long itemId,String bookCode,String title,LocalDate soldOn,long quantity,long unitPrice){}
public record OrderPlan(long orderId,String orderCode,long version,String customerCode,String customerName,String customerChannel,Status status,List<Change> changes,List<Extra> extras,int unchanged,List<String> warnings){}
public record Preview(List<OrderPlan> orders,List<ImportIssue> issues,int totalIssues,String fingerprint){}
// Result, OrderLink giữ nguyên.
Preview OrderImportPlanner.plan(OrderSheetReader.Parsed p)
Result OrderImportService.confirm(AdminUser actor,byte[] file,String fingerprint,List<Long> removeItemIds,List<Integer> addRows)
// Controller confirm: @RequestParam(required=false) List<Long> removeItemIds, List<Integer> addRows; null = rỗng.
```

- [ ] **Step 1: Viết lại test planner.** Giữ các hàm `line`, `add`, `code`, `exported`, `plan`, `changes`, `messages`, `status`. Mỗi `line(...)` có lô "L", 250 g, ngày `DAY`.
```java
@Test void saleDateOnly(){
 long o=draft();long a=line(o,"Alpha",1000,1);line(o,"Beta",1000,1);status(o,"KEEPING");
 var p=plan(exported(),s->s.getRow(1).getCell(8).setCellValue(DAY.minusDays(3)));
 assertThat(p.issues()).isEmpty();assertThat(p.orders()).singleElement().satisfies(op->{assertThat(op.unchanged()).isEqualTo(1);assertThat(op.extras()).isEmpty();});
 assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.kind()).isEqualTo(Kind.UPDATE);assertThat(c.itemId()).isEqualTo(a);assertThat(c.diffs()).containsExactly(new FieldDiff("soldOn",DAY.toString(),DAY.minusDays(3).toString()));});}
@Test void unchangedFileHasNoOrders()
@Test void everyManualColumnIsAccepted() // sửa lô, ngày, thể loại "Picture book", tên, SL, giá, gram trên một dòng -> 7 FieldDiff
@Test void blankCellsKeepWebValues() // xóa ô lô, ngày, thể loại, SL, giá, gram -> orders rỗng
@Test void ownSheetMatchesByTitle(){ // chỉ có Mã đơn, Tên sách, Ngày bán, Giá bán
 long o=draft();line(o,"Alpha",1000,2);
 var p=plan(OrderSheetReaderTest.file("So keep",0,List.of("Mã đơn","Tên sách","Ngày bán","Giá bán"),new Object[]{code(o),"ALPHA",DAY,900}));
 assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.diffs()).containsExactly(new FieldDiff("unitPrice","1000","900"));assertThat(c.quantity()).isEqualTo(2);assertThat(c.title()).isEqualTo("Alpha");});}
@Test void lineMissingFromFileIsExtraNotRemoval() // xóa dòng Beta -> changes rỗng, extras đúng Beta
@Test void orderAbsentFromFileIsUntouched() // hai đơn, file chỉ còn một -> không có orderCode của đơn kia
@Test void nearTitleAddIsOptional() // "World History atlas" trên web, thêm "History atlas" -> ADD optional, warning "Có thể là \"World History atlas\" đã có trong đơn."
@Test void lineDeletedOnWebIsOptionalAdd() // xuất, xóa dòng khỏi order_items, nhập -> ADD optional, warning "Dòng này đã bị xóa trên web. Tích nếu muốn thêm lại."
@Test void newRowDefaults() // ADD thiếu SL và ngày -> quantity 1, soldOn hôm nay, optional=false
@Test void catalogLineKeepsTitleLotCategory() // sửa tên, lô ở dòng MM -> không có change, order.warnings có "Dòng 2: Tên sách, Lô và Thể loại của sách MM giữ theo kho sách."
@Test void unknownCategoryWarnsAndKeeps() // "Pic mới" -> warning "Dòng 2: Không có thể loại \"Pic mới\", giữ thể loại trên web."
@Test void customerCodeMismatchSkipsRowButNotExtra(){
 long o=draft();line(o,"Alpha",1000,1);line(o,"Beta",1000,1);
 var p=plan(exported(),s->{s.getRow(1).getCell(1).setCellValue("KH-999999");s.getRow(1).getCell(12).setCellValue(5);s.getRow(2).getCell(12).setCellValue(7);});
 assertThat(messages(p)).containsExactly("Mã khách không phải khách của đơn "+code(o)+".");
 assertThat(changes(p)).singleElement().satisfies(c->assertThat(c.title()).isEqualTo("Beta"));
 assertThat(p.orders().getFirst().extras()).isEmpty();assertThat(p.fingerprint()).isNotNull();}
@Test void customerNameMismatchOnlyWarns() // không có cột Mã khách; order.warnings có "Tên khách trong file là \"X\"."; tên trùng customerName hoặc giá trị kênh thì không cảnh báo
@Test void badRowsAreSkippedWithReason()
 // mỗi dòng một lỗi, dòng tốt vẫn ra change: "Đơn DH-999999 không tồn tại."; "Nhập Mã đơn."; "Mã dòng bị lặp.";
 // "Mã dòng thuộc đơn khác."; "Số lượng phải là số nguyên từ 1."; "Giá bán phải là số nguyên từ 0.";
 // "Trọng lượng phải là số nguyên từ 1."; "Ngày bán không hợp lệ."; "Ngày bán không được sau hôm nay.";
 // "Không tìm thấy sách có mã này."; "Không đổi được Mã sách của dòng có sẵn."; "Nhập Giá bán cho dòng thêm mới.";
 // "Nhập Tên sách cho sách ngoài."; "Nhập Trọng lượng cho sách ngoài."
@Test void cancelledOrTrashedOrderIsSkipped() // "Đơn … đã hủy, đã hoàn hoặc trong Thùng rác."
@Test void packingAndCompletedAreReadOnly() // sửa giá -> issue "Đơn … đang ở trạng thái Đang đóng gói, chỉ để xem."; không sửa -> không issue; không có extras
@Test void staleFileShowsCurrentWebValue() // xuất, đổi giá web 1000->1500, nhập -> diff ("unitPrice","1500","1000")
@Test void fingerprintCoversVersionAndExtras() // tăng orders.version, hoặc thêm dòng web -> fingerprint đổi; cùng trạng thái -> giống
```
- [ ] **Step 2: Viết lại test service.** Giữ các test tồn kho và đồng thời hiện có, đổi "xóa dòng trong file" thành truyền `removeItemIds`. Thêm:
```java
@Test void dateOnlyEditKeepsStockMoneyAndChecks() // KEEPING, checked_at có sẵn; sau nhập: sold_on mới, reserved, checked_at, cod_needs_review không đổi
@Test void dateOnlyEditWorksWhenTitleEqualsCatalogueBook() // tạo dòng MANUAL tên "Alpha", rồi đổi title một book_copy đã có thành "Alpha", sửa ngày -> thành công, sourceType vẫn MANUAL
@Test void sameFileTwiceThenEditedAgain() // lần 2 preview không có change, dòng ADD không lặp; sửa thêm trên cùng file -> nhập được
@Test void revertOnWebThenReimportAppliesAgain() // giá 1000->900 bằng file, updateItem về 1000, nhập lại cùng file -> 900
@Test void extrasStayUnlessTicked() // không truyền: còn nguyên; truyền id: mất đúng dòng và nhả tồn
@Test void optionalAddNeedsTick() // không truyền addRows: không thêm; truyền số dòng: thêm
@Test void selectionOutsidePreviewIs400() // removeItemIds id của đơn khác; addRows dòng không optional -> 400 "invalid_selection"
@Test void nothingSelectedIs400() // chỉ có extras, không tích gì -> 400 "nothing_to_import"
@Test void badRowDoesNotBlockOthers()
@Test void webChangeBetweenPreviewAndConfirmIs409() // "fingerprint_mismatch", "Đơn hoặc file vừa thay đổi. Kiểm tra lại trước khi nhập."
@Test void noteHasConfirmTime() // RECONCILE_IMPORT, reason bắt đầu "Nhập Excel theo mã đơn · "
```
`confirm` trong test là `imports.confirm(owner,file,preview.fingerprint(),List.of(),List.of())`. Test API thêm một lần gửi `removeItemIds` qua form và kiểm STAFF 403.
- [ ] **Step 3: Chạy `-Dtest='OrderImport*Test'`.** FAIL ở bước biên dịch vì DTO mới chưa có.
- [ ] **Step 4: Viết planner.** Lấy dòng web bằng SQL của `lines()` hiện có nhưng theo `order_id`, kèm `o.version` và `category.code`. Ghép trước, kiểm lỗi sau, để dòng lỗi vẫn giữ chỗ cuốn đã ghép. Tên chỉ đổi khi `By.ITEM_ID` và `MANUAL`. Cảnh báo của dòng không có thay đổi đưa lên `OrderPlan.warnings`. Giữ cảnh báo "Trùng tên sách trên web" và "Giá khác giá hiện tại" cho ADD. Chỉ trả đơn có change, extra hoặc warning; sắp theo tên khách như cũ. Fingerprint là SHA-256 của JSON `orders` + `issues`.
- [ ] **Step 5: Viết service và controller.** `confirm`: khóa đơn theo mã trong file, plan lại, so fingerprint, kiểm hai danh sách tích, rồi ghi theo 3 pha hiện có (xóa và giảm SL, sửa khác, thêm). `request` sinh từ fingerprint + loại + itemId/row. Dòng `MANUAL` thêm mới hoặc đổi tên thì tạo `MatchConfirmation` khi `match.match(title)` có kết quả `exact`, và preview có cảnh báo "Trùng tên sách trên web"; giữ nguyên tên thì Task 0 đã cho qua. Mọi `UPDATE` truyền đủ `soldOn`, `lot`, `categoryCode`, `weight`.
- [ ] **Step 6: Xóa `OrderImportReader` và test của nó.** Chạy lại `-Dtest='OrderImport*Test,OrderSheetReaderTest,OrderLineMatcherTest'`. PASS.
- [ ] **Step 7: Commit** `feat(order): re-import excel against live orders by order code`.

### Task 4: File xuất không còn `_goc`

**Files:**
- Modify: `OrderExcelExport.java`, `OrderExcelFormat.java`
- Test: `OrderExcelExportTest.java`, `OrderSheetReaderTest.java`

**Interfaces:**
- Produces: `OrderExcelFormat` chỉ còn `MAIN`, `HEADERS`, `EXPORTABLE`, `EDITABLE`, `STATUS_LABELS`, `CHANNEL_LABELS` và record `Line` không có `cells/fromCells`. `render(ExportFilter,AdminUser)` giữ chữ ký.

- [ ] **Step 1: Viết test.** Thay `baselineSheetIsVeryHiddenProtectedAndHashMatches` bằng:
```java
@Test void fileHasOnlyTheOrderSheet() // wb.getNumberOfSheets()==1, tên "Don hang"
@Test void editableCellsAreWhite()
 // MANUAL Nháp/Đang keep: trắng đúng các cột LOT,SOLD,CATEGORY,TITLE,QTY,PRICE,WEIGHT
 // CATALOG Nháp/Đang keep: trắng đúng SOLD,QTY,PRICE,WEIGHT; đơn Đang đóng gói/Hoàn tất: xám hết
```
Trong `OrderSheetReaderTest` thêm `oldExportWithBaselineSheetStillReads`: thêm sheet `_goc` ẩn (`SheetVisibility.VERY_HIDDEN`) vào file xuất, đọc ra đủ dòng và không lỗi.
- [ ] **Step 2: Chạy `-Dtest='OrderExcelExportTest,OrderSheetReaderTest'`.** Hai test mới của export FAIL.
- [ ] **Step 3: Sửa export và format**, thêm kiểu ô trắng cho ngày và chữ; ô gram trống của dòng sửa được vẫn được tạo để có màu trắng.
- [ ] **Step 4: Chạy lại, rồi chạy toàn bộ backend** `bash code/backend/run-local.sh -B -ntp test`. 0 fail.
- [ ] **Step 5: Kiểm** `grep -rnE "_goc|already_?[iI]mported|exportId" code/backend/src` chỉ còn test tương thích file cũ. **Commit** `refactor(order): drop hidden baseline sheet from order export`.

### Task 5: Màn Nhập lại

**Files:**
- Modify: `code/frontend/src/app/features/admin/orders/order-models.ts`, `order-api.ts`, `order-import/order-import.{ts,html,scss}`
- Test: `order-import/order-import.spec.ts`, `order-api.spec.ts`

**Interfaces:**
- Consumes: JSON của Task 3.
- Produces: kiểu `ReconcileDiff`, `ReconcileExtra` mới; `ReconcileChange`, `ReconcileOrderPlan`, `ReconcilePreview` theo đúng tên trường Task 3; `reconcileConfirm(file: File, fingerprint: string, removeItemIds: number[], addRows: number[])` gửi mỗi giá trị bằng một `append`.

- [ ] **Step 1: Viết test**, thay các test cũ về `REMOVE`, `alreadyImported`, giờ xuất:
```ts
it('shows before and after for every changed column')
// 'Ngày bán 30/11/2026 → 18/11/2026', 'SL 1 → 2', 'Giá 45.000đ → 40.000đ', 'Trọng lượng 200g → 210g', 'Tên "A" → "B"', 'Lô (trống) → T11', 'Thể loại Board book → Picture book'
it('summary and button count ticks')
// 1 update + 1 add + 1 optional add + 1 extra + 2 issues:
// '.summary' = 'Tổng: 1 đơn · 1 sửa · 1 thêm · 0 xóa · 2 dòng bỏ qua'; nút 'Nhập 2 thay đổi, bỏ qua 2 dòng'
// tích optional và extra -> '1 sửa · 2 thêm · 1 xóa', 'Nhập 4 thay đổi, bỏ qua 2 dòng'
it('extras and optional adds start unticked') // checkbox có nhãn chứa tên sách
it('asks before removing, then sends ticked ids') // 'Sẽ xóa 1 cuốn khỏi 1 đơn'; reconcileConfirm gọi với (file, fp, [11], [7])
it('imports good rows while bad rows are listed') // có issues vẫn bấm được; tiêu đề 'Dòng bị bỏ qua'
it('no change disables the button') // 'File không có thay đổi.'; orders chỉ có extras: vẫn liệt kê, tích thì nút bật
it('shows order warnings as plain text')
it('a new file or a new check clears ticks')
```
Giữ các test preview trễ, 409, route và text thuần. Trong `order-api.spec.ts`: form có hai `removeItemIds` khi gửi `[1,2]`.
- [ ] **Step 2: Chạy test frontend.** Các test mới FAIL.
- [ ] **Step 3: Sửa component và template** theo bố cục spec §7. Tổng số cuốn xóa cộng `quantity` của extra đã tích. Ô tích là `<label><input type="checkbox">…</label>`, bấm được bằng bàn phím, vùng chạm ≥ 44px. Đoạn giới thiệu: "Web tìm đơn theo Mã đơn (DH-…) và lấy theo Excel. Ô để trống thì giữ nguyên trên web. Chỉ sửa đơn Nháp và Đang keep." Gợi ý file: "File .xlsx có cột Mã đơn · tối đa 10 MB". Sau khi nhập, nhắc số dòng đã bỏ qua.
- [ ] **Step 4: Chạy test và `npx ng build`.** Đạt. `grep -rnE "alreadyImported|exportedAt|exportId" src/app/features/admin/orders` không còn kết quả.
- [ ] **Step 5: Commit** `feat(admin): review excel changes by order before re-import`.

### Task 6: Kiểm thật và cập nhật tài liệu

**Files:**
- Modify: `docs/product/ORDER_ITEMS.md` §6, `docs/context/DECISIONS.md`, `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/verification/ORDER_VERIFICATION.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`

- [ ] **Step 1: Trình duyệt local** với dữ liệu giả trên `me_may_dev`: xuất file, sửa Ngày bán hai dòng, xóa một dòng, thêm một dòng sai mã DH; xem trước, nhập, mở đơn xem ngày mới, nhập lại cùng file ra "File không có thay đổi". Kiểm ở 1280px và 375px.
- [ ] **Step 2: Viết lại ORDER_ITEMS §6** theo spec (bỏ mọi đoạn về `_goc`), sửa đoạn "Xác nhận" sách trùng theo spec §8.1 và mô tả `order_items` ở ORDERS, thêm dòng quyết định 10/12 thay phần nhập đối chiếu 08/12, ghi bằng chứng và mục rollout: backend và frontend lên cùng đợt vì JSON đổi, **backend trước** (frontend mới không gửi lý do, backend cũ sẽ từ chối sách trùng tên).
- [ ] **Step 3: Ghi việc sau deploy** vào ROLLOUT_CHECKS: owner kiểm tra file 65 ngày, màn xem trước phải là 65 sửa, 24 đơn, 0 thêm, 0 xóa rồi mới xác nhận. Đây là tiêu chí 2 của spec, không kiểm được ở local vì Mã dòng thuộc dữ liệu thật.
- [ ] **Step 4: Chạy toàn bộ test hai phía lần cuối**, ghi số liệu vào DEV_LOG. Mỗi file tài liệu ≤ 400 dòng (trừ DEV_LOG), link local đúng.
- [ ] **Step 5: Commit** `docs(order): record excel re-import by order code`. Giữ spec và plan tới khi owner nghiệm thu.
