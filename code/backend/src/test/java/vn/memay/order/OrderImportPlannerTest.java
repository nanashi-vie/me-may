package vn.memay.order;
import org.apache.poi.ss.usermodel.Sheet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.order.OrderExcelExport.ExportFilter;
import vn.memay.order.OrderImportDtos.*;
import vn.memay.support.OrderTestSupport;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Consumer;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderExcelExportTest.*;
class OrderImportPlannerTest extends OrderTestSupport {
 @Autowired OrderExcelExport export;@Autowired OrderSheetReader reader;@Autowired OrderImportPlanner planner;@Autowired OrderDraftService drafts;
 long line(long order,String title,long price,long qty){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),"MANUAL",null,title,price,qty,250L,null,null,DAY.toString(),"L","PICTURE_BOOK"),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 long catalogLine(long order,String bookId){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),"CATALOG",bookId,null,10000L,1L,null,null,null,DAY.toString(),"L",null),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 String code(long order){return jdbc.queryForObject("select order_code from orders where id=?",String.class,order);}
 String bookCode(String id){return jdbc.queryForObject("select book_code from book_copy where id=?",String.class,Long.parseLong(id));}
 byte[] exported(){return export.render(new ExportFilter(FROM,TO,null,ALL),owner);}
 Preview plan(byte[] file){return planner.plan(reader.read(file));}
 Preview plan(byte[] file,Consumer<Sheet> change){return plan(OrderSheetReaderTest.edit(file,wb->change.accept(wb.getSheet(OrderExcelFormat.MAIN))));}
 /** An outside row gets a category unless the test sends an empty one. */
 static void add(Sheet s,int row,String order,String book,String title,String lot,String category,Object qty,Object price,Object weight){
  if(category==null&&book==null)category="Picture book";
  var r=s.createRow(row);r.createCell(4).setCellValue(order);if(book!=null)r.createCell(6).setCellValue(book);if(lot!=null)r.createCell(7).setCellValue(lot);
  if(category!=null)r.createCell(9).setCellValue(category);if(title!=null)r.createCell(10).setCellValue(title);
  Object[] values={qty,price,weight};
  for(int i=0;i<3;i++)if(values[i]!=null){var c=r.createCell(11+i);if(values[i] instanceof Number n)c.setCellValue(n.doubleValue());else c.setCellValue(values[i].toString());}
 }
 static List<String> messages(Preview p){return p.issues().stream().map(ImportIssue::message).toList();}
 static List<Change> changes(Preview p){return p.orders().stream().flatMap(o->o.changes().stream()).toList();}
 private void status(long id,String s){jdbc.update("update orders set status=? where id=?",s,id);}
 private static FieldDiff diff(String field,Object before,Object after){return new FieldDiff(field,before==null?null:before.toString(),after==null?null:after.toString());}

 @org.junit.jupiter.api.BeforeEach void knownLots(){lots("Lô 2","Lô 4","Lô mới","Lô MM");}
 @Test void anUnknownLotSkipsOnlyThatRow(){
  String message="Chưa có lô \"Lô lạ\", tạo trong Quản lý lô.";
  for(String state:new String[]{"DRAFT","COMPLETED"}){
   long o=draft();line(o,"Alpha "+state,1000,1);line(o,"Beta "+state,1000,1);status(o,state);
   var p=plan(OrderSheetReaderTest.file("S",0,List.of("Mã đơn","Tên sách","Lô hàng"),new Object[]{code(o),"Alpha "+state,"Lô lạ"},new Object[]{code(o),"Beta "+state,"Lô 2"}));
   assertThat(p.issues()).as(state).singleElement().satisfies(i->{assertThat(i.row()).isEqualTo(2);assertThat(i.column()).isEqualTo("Lô hàng");assertThat(i.message()).isEqualTo(message);});
   assertThat(changes(p)).singleElement().satisfies(c->assertThat(c.title()).isEqualTo("Beta "+state));
  }
  long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported(),s->add(s,10,code(o),null,"Outside","Lô lạ",null,1,60000,300));
  assertThat(messages(p)).containsExactly(message);assertThat(changes(p)).isEmpty();
 }
 @Test void aLotSpelledAnotherWayIsNotAChange(){
  lots("T7 - 2026");long o=draft();long a=line(o,"Alpha",1000,1);jdbc.update("update order_items set lot_label='T7 - 2026' where id=?",a);
  var p=plan(exported(),s->s.getRow(1).getCell(7).setCellValue("t7  - 2026"));assertThat(p.issues()).isEmpty();assertThat(p.orders()).isEmpty();
 }
 @Test void theListedNameIsWhatGetsSaved(){
  long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported(),s->{s.getRow(1).getCell(7).setCellValue("LÔ  mới");add(s,10,code(o),null,"Outside","lô mới",null,1,60000,300);});
  assertThat(p.issues()).isEmpty();assertThat(changes(p)).hasSize(2).allSatisfy(c->assertThat(c.lot()).isEqualTo("Lô mới"));
 }
 @Test void saleDateOnly(){
  long o=draft();long a=line(o,"Alpha",1000,1);line(o,"Beta",1000,1);status(o,"KEEPING");
  var p=plan(exported(),s->s.getRow(1).getCell(8).setCellValue(DAY.minusDays(3)));
  assertThat(p.issues()).isEmpty();assertThat(p.orders()).singleElement().satisfies(op->{assertThat(op.orderCode()).isEqualTo(code(o));assertThat(op.unchanged()).isEqualTo(1);assertThat(op.extras()).isEmpty();assertThat(op.warnings()).isEmpty();});
  assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.kind()).isEqualTo(Kind.UPDATE);assertThat(c.itemId()).isEqualTo(a);assertThat(c.optional()).isFalse();assertThat(c.diffs()).containsExactly(diff("soldOn",DAY,DAY.minusDays(3)));});
 }
 @Test void unchangedFileHasNoOrders(){
  var web=ready();long o=draft();long a=line(o,"Alpha",1000,1);catalogLine(o,web.id());jdbc.update("update order_items set title_snapshot=' Alpha  ',lot_label='L ' where id=?",a);
  var p=plan(exported());assertThat(p.issues()).isEmpty();assertThat(p.orders()).isEmpty();assertThat(p.fingerprint()).isNotBlank();
 }
 @Test void everyManualColumnIsAccepted(){
  long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported(),s->{var r=s.getRow(1);r.getCell(7).setCellValue("Lô 2");r.getCell(8).setCellValue("14/11/26");r.getCell(9).setCellValue("board book");r.getCell(10).setCellValue("Alpha 2");r.getCell(11).setCellValue(2);r.getCell(12).setCellValue(900);r.getCell(13).setCellValue(260);});
  assertThat(p.issues()).isEmpty();
  assertThat(changes(p)).singleElement().satisfies(c->{
   assertThat(c.diffs()).containsExactlyInAnyOrder(diff("soldOn",DAY,DAY.minusDays(1)),diff("quantity",1,2),diff("unitPrice",1000,900),diff("weight",250,260),diff("title","Alpha","Alpha 2"),diff("lot","L","Lô 2"),diff("category","Picture book","Board book"));
   assertThat(c.categoryCode()).isEqualTo("BOARD_BOOK");assertThat(c.lot()).isEqualTo("Lô 2");assertThat(c.title()).isEqualTo("Alpha 2");assertThat(c.weight()).isEqualTo(260);});
 }
 @Test void blankCellsKeepWebValues(){
  long o=draft();line(o,"Alpha",1000,2);
  var p=plan(exported(),s->{for(int c:List.of(7,8,9,11,12,13))if(s.getRow(1).getCell(c)!=null)s.getRow(1).getCell(c).setBlank();});
  assertThat(p.issues()).isEmpty();assertThat(p.orders()).isEmpty();
 }
 @Test void ownSheetMatchesByTitle(){
  long o=draft();line(o,"Alpha",1000,2);
  var p=plan(OrderSheetReaderTest.file("So keep",0,List.of("Mã đơn","Tên sách","Ngày bán","Giá bán"),new Object[]{code(o),"ALPHA",DAY,900}));
  assertThat(p.issues()).isEmpty();
  assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.diffs()).containsExactly(diff("unitPrice",1000,900));assertThat(c.quantity()).isEqualTo(2);assertThat(c.title()).isEqualTo("Alpha");assertThat(c.lot()).isEqualTo("L");});
 }
 @Test void lineMissingFromFileIsExtraNotRemoval(){
  long o=draft();line(o,"Alpha",1000,1);long b=line(o,"Beta",2000,3);
  var p=plan(exported(),s->s.removeRow(s.getRow(2)));
  assertThat(changes(p)).isEmpty();assertThat(p.orders()).singleElement().satisfies(op->assertThat(op.extras()).containsExactly(new Extra(b,null,"Beta",DAY,3,2000)));
 }
 @Test void orderAbsentFromFileIsUntouched(){
  long o=draft();line(o,"Alpha",1000,1);long other=draft();line(other,"Beta",1000,1);
  var p=plan(OrderSheetReaderTest.file("S",0,List.of("Mã đơn","Tên sách","Giá bán"),new Object[]{code(o),"Alpha",5}));
  assertThat(p.orders()).extracting(OrderPlan::orderCode).containsExactly(code(o));
 }
 @Test void nearTitleAddIsOptional(){
  long o=draft();long web=line(o,"World History atlas",1000,1);
  var p=plan(OrderSheetReaderTest.file("S",0,List.of("Mã đơn","Tên sách","Giá bán","Trọng lượng","Lô hàng","Thể loại"),new Object[]{code(o),"History atlas",1000,250,"L","Picture book"}));
  assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.kind()).isEqualTo(Kind.ADD);assertThat(c.optional()).isTrue();assertThat(c.warnings()).containsExactly("Có thể là \"World History atlas\" đã có trong đơn.");});
  assertThat(p.orders().getFirst().extras()).extracting(Extra::itemId).containsExactly(web);
 }
 @Test void lineDeletedOnWebIsOptionalAdd(){
  long o=draft();line(o,"Alpha",1000,1);long gone=line(o,"Zebra",1000,1);var file=exported();jdbc.update("delete from order_items where id=?",gone);
  assertThat(changes(plan(file))).singleElement().satisfies(c->{assertThat(c.kind()).isEqualTo(Kind.ADD);assertThat(c.optional()).isTrue();assertThat(c.itemId()).isNull();assertThat(c.title()).isEqualTo("Zebra");assertThat(c.warnings()).containsExactly("Dòng này đã bị xóa trên web. Tích nếu muốn thêm lại.");});
 }
 @Test void newRowDefaults(){
  long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported(),s->add(s,10,code(o),null,"Outside","Lô 2","Picture book",null,60000,300));
  assertThat(p.issues()).isEmpty();
  assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.kind()).isEqualTo(Kind.ADD);assertThat(c.row()).isEqualTo(11);assertThat(c.optional()).isFalse();assertThat(c.sourceType()).isEqualTo("MANUAL");assertThat(c.quantity()).isEqualTo(1);assertThat(c.weight()).isEqualTo(300);assertThat(c.lot()).isEqualTo("Lô 2");assertThat(c.categoryCode()).isEqualTo("PICTURE_BOOK");assertThat(c.diffs()).isEmpty();
   assertThat(c.soldOn()).isEqualTo(orders.clock.instant().atZone(OrderValidation.ZONE).toLocalDate());});
 }
 @Test void catalogAddUsesBookWeightAndWarnsAboutPrice(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);jdbc.update("update listing set price_min_vnd=80000,price_max_vnd=80000 where book_copy_id=?",Long.parseLong(web.id()));
  var p=plan(exported(),s->add(s,5,code(o),bookCode(web.id()),null,"L",null,1,90000,null));
  assertThat(p.issues()).isEmpty();var c=changes(p).getFirst();assertThat(c.sourceType()).isEqualTo("CATALOG");assertThat(c.bookCopyId()).isEqualTo(web.id());
  assertThat(c.weight()).isEqualTo(jdbc.queryForObject("select weight_g from book_copy where id=?",Long.class,Long.parseLong(web.id())));
  assertThat(c.warnings()).singleElement().asString().startsWith("Giá khác giá hiện tại trên web (80.000đ");
 }
 @Test void duplicateManualTitleWarns(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);String title=jdbc.queryForObject("select title from book_copy where id=?",String.class,Long.parseLong(web.id()));
  assertThat(changes(plan(exported(),s->add(s,5,code(o),null,title,"L",null,1,1000,200))).getFirst().warnings()).singleElement().asString().startsWith("Trùng tên sách trên web (MM-");
  assertThat(changes(plan(exported(),s->s.getRow(1).getCell(10).setCellValue(title))).getFirst().warnings()).singleElement().asString().startsWith("Trùng tên sách trên web (MM-");
 }
 @Test void catalogLineTakesLotButKeepsTitleAndCategory(){
  var web=ready();long o=draft();catalogLine(o,web.id());
  var p=plan(exported(),s->{s.getRow(1).getCell(10).setCellValue("Other name");s.getRow(1).getCell(7).setCellValue("Lô 2");});
  assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.diffs()).containsExactly(diff("lot","L","Lô 2"));assertThat(c.lot()).isEqualTo("Lô 2");});
  assertThat(p.issues()).isEmpty();assertThat(p.orders().getFirst().warnings()).containsExactly("Dòng 2: Tên sách và Thể loại của sách MM giữ theo kho sách.");
 }
 @Test void newWebsiteLineTakesLotFromFile(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported(),s->add(s,5,code(o),bookCode(web.id()),null,"Lô 4",null,1,80000,null));
  assertThat(p.issues()).isEmpty();assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.lot()).isEqualTo("Lô 4");assertThat(c.sourceType()).isEqualTo("CATALOG");});assertThat(p.orders().getFirst().warnings()).isEmpty();
  var tooLong=plan(exported(),s->add(s,5,code(o),bookCode(web.id()),null,"x".repeat(61),null,1,80000,null));
  assertThat(tooLong.issues()).singleElement().satisfies(i->{assertThat(i.column()).isEqualTo("Lô hàng");assertThat(i.message()).isEqualTo("Lô hàng tối đa 60 ký tự.");});
 }
 private static void lotMissing(Preview p,int row){
  assertThat(p.issues()).singleElement().satisfies(i->{assertThat(i.row()).isEqualTo(row);assertThat(i.column()).isEqualTo("Lô hàng");assertThat(i.message()).isEqualTo("Nhập Lô hàng cho dòng này.");});
  assertThat(changes(p)).isEmpty();
 }
 @Test void newLineWithoutLotIsRefused(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);
  lotMissing(plan(exported(),s->add(s,5,code(o),null,"Outside",null,null,1,1000,200)),6);
  lotMissing(plan(exported(),s->add(s,5,code(o),bookCode(web.id()),null,null,null,1,80000,null)),6);
 }
 @Test void oldLineWithoutLotNeedsOneOnlyWhenTheFileChangesIt(){
  long o=draft();line(o,"Alpha",1000,1);jdbc.update("update order_items set lot_label=null where order_id=?",o);
  for(String status:List.of("DRAFT","COMPLETED")){status(o,status);
   var same=plan(exported());assertThat(same.issues()).as(status).isEmpty();assertThat(changes(same)).isEmpty();
   lotMissing(plan(exported(),s->s.getRow(1).getCell(8).setCellValue(DAY.minusDays(3))),2);
   var filled=plan(exported(),s->{s.getRow(1).getCell(8).setCellValue(DAY.minusDays(3));s.getRow(1).getCell(7).setCellValue("Lô 2");});
   assertThat(filled.issues()).isEmpty();assertThat(changes(filled)).singleElement().satisfies(c->assertThat(c.lot()).isEqualTo("Lô 2"));
  }
 }
 private static void categoryMissing(Preview p,int row,String message){
  assertThat(p.issues()).singleElement().satisfies(i->{assertThat(i.row()).isEqualTo(row);assertThat(i.column()).isEqualTo("Thể loại");assertThat(i.message()).isEqualTo(message);});assertThat(changes(p)).isEmpty();
 }
 @Test void aNewOutsideRowNeedsAKnownCategory(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);
  categoryMissing(plan(exported(),s->add(s,5,code(o),null,"Outside","L","",1,1000,200)),6,"Nhập Thể loại cho sách ngoài.");
  categoryMissing(plan(exported(),s->add(s,5,code(o),null,"Outside","L","Pic mới",1,1000,200)),6,"Không có thể loại \"Pic mới\".");
  assertThat(changes(plan(exported(),s->add(s,5,code(o),null,"Mixed box","L","khác",1,1000,200)))).singleElement().satisfies(c->assertThat(c.categoryCode()).isEqualTo("OTHER"));
  assertThat(plan(exported(),s->add(s,5,code(o),bookCode(web.id()),null,"L",null,1,1000,200)).issues()).isEmpty();
 }
 @Test void anOldOutsideLineNeedsACategoryOnlyWhenTheFileChangesIt(){
  long o=draft();long a=line(o,"Alpha",1000,1);jdbc.update("update order_items set category_id=null where id=?",a);
  var same=plan(exported());assertThat(same.issues()).isEmpty();assertThat(same.orders()).isEmpty();
  categoryMissing(plan(exported(),s->s.getRow(1).getCell(12).setCellValue(900)),2,"Nhập Thể loại cho sách ngoài.");
  categoryMissing(plan(exported(),s->{s.getRow(1).getCell(12).setCellValue(900);s.getRow(1).getCell(9).setCellValue("Pic mới");}),2,"Không có thể loại \"Pic mới\".");
  var filled=plan(exported(),s->{s.getRow(1).getCell(12).setCellValue(900);s.getRow(1).getCell(9).setCellValue("Lịch sử");});
  assertThat(filled.issues()).isEmpty();assertThat(changes(filled)).singleElement().satisfies(c->assertThat(c.categoryCode()).isEqualTo("HISTORY"));
  status(o,"COMPLETED");
  var completed=plan(exported(),s->s.getRow(1).getCell(8).setCellValue(DAY.minusDays(1)));assertThat(completed.issues()).isEmpty();assertThat(changes(completed)).hasSize(1);
 }
 @Test void unknownCategoryWarnsAndKeeps(){
  long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported(),s->s.getRow(1).getCell(9).setCellValue("Pic mới"));
  assertThat(changes(p)).isEmpty();assertThat(p.orders().getFirst().warnings()).containsExactly("Dòng 2: Không có thể loại \"Pic mới\", giữ thể loại trên web.");
 }
 @Test void customerCodeMismatchSkipsRowButNotExtra(){
  long o=draft();line(o,"Alpha",1000,1);line(o,"Beta",1000,1);
  var p=plan(exported(),s->{s.getRow(1).getCell(1).setCellValue("KH-999999");s.getRow(1).getCell(12).setCellValue(5);s.getRow(2).getCell(12).setCellValue(7);});
  assertThat(messages(p)).containsExactly("Mã khách không phải khách của đơn "+code(o)+".");
  assertThat(changes(p)).singleElement().satisfies(c->assertThat(c.title()).isEqualTo("Beta"));
  assertThat(p.orders().getFirst().extras()).isEmpty();assertThat(p.fingerprint()).isNotBlank();
 }
 @Test void customerNameMismatchOnlyWarns(){
  long o=draft();line(o,"Alpha",1000,1);jdbc.update("update customer set tiktok_id='nick-a',zalo_name='Zalo A' where id=(select customer_id from orders where id=?)",o);
  for(String known:List.of("synthetic CUSTOMER","nick-a","Zalo A",""))assertThat(named(o,known).orders().getFirst().warnings()).as(known).isEmpty();
  var p=named(o,"Someone");assertThat(p.orders().getFirst().warnings()).containsExactly("Tên khách trong file là \"Someone\".");assertThat(changes(p)).hasSize(1);
 }
 private Preview named(long o,String name){return plan(OrderSheetReaderTest.file("S",0,List.of("Mã đơn","Tên khách","Tên sách","Giá bán"),new Object[]{code(o),name,"Alpha",5}));}
 @Test void badRowsAreSkippedWithReasonAndGoodOnesStay(){
  long o=draft();line(o,"Alpha",1000,1);line(o,"Beta",1000,1);String c=code(o);
  one("Đơn DH-999999 không tồn tại.",s->add(s,5,"DH-999999",null,"X","L",null,1,1,1));
  one("Nhập Mã đơn.",s->add(s,5,"",null,"X","L",null,1,1,1));
  one("Mã dòng không hợp lệ.",s->{add(s,5,c,null,"X","L",null,1,1,1);s.getRow(5).createCell(0).setCellValue("abc");});
  one("Số lượng phải là số nguyên từ 1.",s->s.getRow(1).getCell(11).setCellValue(0));
  one("Giá bán phải là số nguyên từ 0.",s->s.getRow(1).getCell(12).setCellValue("1,5"));
  one("Trọng lượng phải là số nguyên từ 1.",s->s.getRow(1).getCell(13).setCellValue(0));
  one("Ngày bán không hợp lệ.",s->s.getRow(1).getCell(8).setCellValue("mai"));
  one("Ngày bán không được sau hôm nay.",s->s.getRow(1).getCell(8).setCellValue("2999-01-01"));
  one("Không đổi được Mã sách của dòng có sẵn.",s->s.getRow(1).getCell(6).setCellValue("MM-000001"));
  one("Không tìm thấy sách có mã này.",s->add(s,5,c,"MM-999999",null,"L",null,1,1,null));
  one("Nhập Giá bán cho dòng thêm mới.",s->add(s,5,c,null,"X","L",null,1,null,1));
  one("Nhập Tên sách cho sách ngoài.",s->{add(s,5,c,null,null,"L",null,1,1,1);});
  one("Nhập Trọng lượng cho sách ngoài.",s->add(s,5,c,null,"X","L",null,1,1,null));
  one("Lô hàng tối đa 60 ký tự.",s->s.getRow(1).getCell(7).setCellValue("x".repeat(61)));
  one("Tên sách tối đa 300 ký tự.",s->s.getRow(1).getCell(10).setCellValue("x".repeat(301)));
  one("Số lượng phải là số nguyên từ 1.",s->s.getRow(1).getCell(11).setCellValue(1000000));
 }
 /** The change under test is skipped with this reason while Beta's new price still goes through. */
 private void one(String message,Consumer<Sheet> change){
  var p=plan(exported(),s->{change.accept(s);s.getRow(2).getCell(12).setCellValue(7);});
  assertThat(messages(p)).containsExactly(message);assertThat(changes(p)).as(message).singleElement().satisfies(c->assertThat(c.title()).isEqualTo("Beta"));
  assertThat(p.orders().getFirst().extras()).as(message).isEmpty();
 }
 @Test void skippedRowsCountsRowsNotErrors(){
  long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported(),s->{s.getRow(1).getCell(11).setCellValue("abc");s.getRow(1).getCell(12).setCellValue("xyz");});
  assertThat(p.totalIssues()).isEqualTo(2);assertThat(p.skippedRows()).isEqualTo(1);
 }
 @Test void anIssueOfTheWholeFileIsNotASkippedRow(){
  var p=planner.plan(new OrderSheetReader.Parsed("S",List.of(),List.of(new vn.memay.catalogue.BookImportDtos.ImportIssue("S",null,"Mã đơn","invalid","x"),new vn.memay.catalogue.BookImportDtos.ImportIssue("S",4,"Mã đơn","invalid","x"))));
  assertThat(p.totalIssues()).isEqualTo(2);assertThat(p.skippedRows()).isEqualTo(1);
 }
 @Test void punctuationOnlyTitleFindsItsLine(){
  long o=draft();line(o,"???",1000,1);
  var p=plan(exported(),s->s.getRow(1).removeCell(s.getRow(1).getCell(0)));
  assertThat(p.orders()).isEmpty();assertThat(p.issues()).isEmpty();
 }
 @Test void brokenFormulaInColumnsNotImportedKeepsTheRow(){
  long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported(),s->{var r=s.getRow(1);for(int c:new int[]{3,5}){r.removeCell(r.getCell(c));r.createCell(c).setCellFormula("NA()");}
   s.getWorkbook().getCreationHelper().createFormulaEvaluator().evaluateAll();r.getCell(12).setCellValue(7);});
  assertThat(p.issues()).isEmpty();assertThat(changes(p)).singleElement().satisfies(c->assertThat(c.unitPrice()).isEqualTo(7));
 }
 @Test void repeatedItemIdChangesNothing(){
  long o=draft();line(o,"Alpha",1000,1);
  // The owner copied Alpha's row above the original to add a new book and left its Mã dòng in place.
  var p=plan(exported(),s->{String id=s.getRow(1).getCell(0).getStringCellValue();s.shiftRows(1,1,1);add(s,1,code(o),null,"Zeta","L",null,1,1,1);s.getRow(1).createCell(0).setCellValue(id);});
  assertThat(messages(p)).containsExactly("Mã dòng bị lặp. Sách thêm mới thì để trống Mã dòng.","Mã dòng bị lặp. Sách thêm mới thì để trống Mã dòng.");
  assertThat(p.orders()).isEmpty();
 }
 @Test void lineWhoseRowLostItsOrderCodeIsNotOfferedForRemoval(){
  long a=draft();line(a,"Alpha",1000,1);line(a,"Beta",1000,1);long b=draft();line(b,"Gamma",1000,1);
  for(String moved:List.of(code(b),"","DH-999999")){
   var p=plan(exported(),s->s.getRow(2).getCell(4).setCellValue(moved));
   assertThat(p.issues()).as(moved).hasSize(1);assertThat(p.orders()).as(moved).isEmpty();
  }
 }
 @Test void catalogAddWarnsWhenTheFileNamesAnotherBook(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);String title=jdbc.queryForObject("select title from book_copy where id=?",String.class,Long.parseLong(web.id()));
  var named=changes(plan(exported(),s->add(s,5,code(o),bookCode(web.id()),"Beta","L",null,1,10000,null)));
  assertThat(named.getFirst().warnings()).contains("Tên sách trong file là \"Beta\", khác sách có mã này.");
  var same=changes(plan(exported(),s->add(s,5,code(o),bookCode(web.id()),title.toUpperCase(Locale.ROOT),"L",null,1,10000,null)));
  assertThat(same.getFirst().warnings()).noneMatch(w->w.startsWith("Tên sách trong file"));
 }
 @Test void itemIdOfAnotherOrderIsSkipped(){
  long a=draft();line(a,"Alpha",1000,1);long b=draft();line(b,"Beta",1000,1);
  var p=plan(exported(),s->s.getRow(1).getCell(4).setCellValue(code(b)));
  assertThat(messages(p)).containsExactly("Mã dòng thuộc đơn khác.");assertThat(changes(p)).isEmpty();
 }
 @Test void cancelledOrTrashedOrderIsSkipped(){
  long o=draft();line(o,"Alpha",1000,1);var file=exported();String message="Đơn "+code(o)+" đã hủy, đã hoàn hoặc trong Thùng rác.";
  status(o,"CANCELLED");assertThat(messages(plan(file))).containsExactly(message);
  status(o,"DRAFT");jdbc.update("update orders set deleted_at=current_timestamp where id=?",o);var p=plan(file);assertThat(messages(p)).containsExactly(message);assertThat(p.orders()).isEmpty();
 }
 @Test void packingIsReadOnlyAndCompletedAllowsOnlyLotAndSoldOn(){
  var web=ready();long o=draft();long a=line(o,"Alpha",1000,1);long b=catalogLine(o,web.id());
  status(o,"READY_TO_SHIP");String packingMsg="Đơn "+code(o)+" đang ở trạng thái Đang đóng gói, chỉ để xem.";
  assertThat(plan(exported()).issues()).isEmpty();
  var packing=plan(exported(),s->{s.getRow(1).getCell(12).setCellValue(5);s.removeRow(s.getRow(2));add(s,6,code(o),null,"X","L",null,1,1,1);});
  assertThat(messages(packing)).containsExactly(packingMsg,packingMsg);assertThat(packing.orders()).isEmpty();

  status(o,"COMPLETED");String completedMsg="Đơn "+code(o)+" đã Hoàn tất, nhập Excel chỉ sửa Lô hàng và Ngày bán.";
  assertThat(plan(exported()).issues()).isEmpty();assertThat(plan(exported()).orders()).isEmpty();
  var partialUnchanged=plan(exported(),s->s.removeRow(s.getRow(2)));
  assertThat(partialUnchanged.issues()).isEmpty();assertThat(partialUnchanged.orders()).isEmpty();

  var metaOnly=plan(exported(),s->{s.getRow(1).getCell(7).setCellValue("Lô mới");s.getRow(1).getCell(8).setCellValue(DAY.minusDays(2));s.getRow(2).getCell(7).setCellValue("Lô MM");});
  assertThat(metaOnly.issues()).isEmpty();
  assertThat(metaOnly.orders()).singleElement().satisfies(op->assertThat(op.extras()).isEmpty());
  assertThat(changes(metaOnly)).satisfiesExactly(
   c->{assertThat(c.itemId()).isEqualTo(a);assertThat(c.diffs()).containsExactlyInAnyOrder(diff("lot","L","Lô mới"),diff("soldOn",DAY,DAY.minusDays(2)));},
   c->{assertThat(c.itemId()).isEqualTo(b);assertThat(c.diffs()).containsExactly(diff("lot","L","Lô MM"));});

  var mixed=plan(exported(),s->{s.getRow(1).getCell(7).setCellValue("Lô mới");s.getRow(2).getCell(12).setCellValue(5);add(s,6,code(o),null,"X","L",null,1,1,1);});
  assertThat(messages(mixed)).containsExactly(completedMsg,completedMsg);
  assertThat(changes(mixed)).singleElement().satisfies(c->{assertThat(c.itemId()).isEqualTo(a);assertThat(c.diffs()).containsExactly(diff("lot","L","Lô mới"));});
  assertThat(mixed.orders().getFirst().extras()).isEmpty();
 }
 @Test void staleFileShowsCurrentWebValue(){
  long o=draft();long a=line(o,"Alpha",1000,1);var file=exported();jdbc.update("update order_items set unit_price_vnd=1500 where id=?",a);
  assertThat(changes(plan(file))).singleElement().satisfies(c->assertThat(c.diffs()).containsExactly(diff("unitPrice",1500,1000)));
 }
 @Test void fingerprintCoversVersionAndExtras(){
  long o=draft();line(o,"Alpha",1000,1);var file=OrderSheetReaderTest.edit(exported(),wb->wb.getSheetAt(0).getRow(1).getCell(12).setCellValue(5));
  String first=plan(file).fingerprint();assertThat(plan(file).fingerprint()).isEqualTo(first);
  jdbc.update("update orders set version=version+1 where id=?",o);String second=plan(file).fingerprint();assertThat(second).isNotEqualTo(first);
  manual(o,1,1,1);assertThat(plan(file).fingerprint()).isNotEqualTo(second);
 }
}
