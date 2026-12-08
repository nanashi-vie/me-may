package vn.memay.order;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.order.OrderExcelExport.ExportFilter;
import vn.memay.order.OrderImportDtos.*;
import vn.memay.support.OrderTestSupport;
import java.util.*;
import java.util.function.Consumer;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderExcelExportTest.*;
class OrderImportPlannerTest extends OrderTestSupport {
 @Autowired OrderExcelExport export;@Autowired OrderImportReader reader;@Autowired OrderImportPlanner planner;@Autowired OrderDraftService drafts;
 long line(long order,String title,long price,long qty){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),"MANUAL",null,title,price,qty,250L,null,null,DAY.toString(),"L",null),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 String code(long order){return jdbc.queryForObject("select order_code from orders where id=?",String.class,order);}
 byte[] exported(){return export.render(new ExportFilter(FROM,TO,null,ALL),owner);}
 Preview plan(byte[] file){return planner.plan(reader.read(file));}
 Preview plan(byte[] file,Consumer<Sheet> change){return plan(OrderImportReaderTest.edit(file,wb->change.accept(wb.getSheet(OrderExcelFormat.MAIN))));}
 static void add(Sheet s,int row,String order,String book,String title,String lot,String category,Object qty,Object price,Object weight){
  var r=s.createRow(row);r.createCell(4).setCellValue(order);if(book!=null)r.createCell(6).setCellValue(book);if(lot!=null)r.createCell(7).setCellValue(lot);
  if(category!=null)r.createCell(9).setCellValue(category);if(title!=null)r.createCell(10).setCellValue(title);
  Object[] values={qty,price,weight};
  for(int i=0;i<3;i++)if(values[i]!=null){var c=r.createCell(11+i);if(values[i] instanceof Number n)c.setCellValue(n.doubleValue());else c.setCellValue(values[i].toString());}
 }
 static List<String> messages(Preview p){return p.issues().stream().map(ImportIssue::message).toList();}
 static List<Change> changes(Preview p){return p.orders().stream().flatMap(o->o.changes().stream()).toList();}
 @Test void unchangedFileHasNoChanges(){
  long o=draft();line(o,"Alpha",1000,1);
  var p=plan(exported());
  assertThat(p.issues()).isEmpty();assertThat(p.orders()).isEmpty();assertThat(p.fingerprint()).isNotNull();assertThat(p.alreadyImported()).isFalse();
 }
 @Test void classifiesUpdateRemoveAdd(){
  long o=draft();long a=line(o,"Alpha",1000,1);long b=line(o,"Beta",2000,1);line(o,"Gamma",3000,1);status(o,"KEEPING");
  var p=plan(exported(),s->{s.getRow(1).getCell(11).setCellValue(2);s.getRow(1).getCell(12).setCellValue(900);s.removeRow(s.getRow(2));add(s,10,code(o),null,"Outside","Lô 2","Picture book",1,60000,300);});
  assertThat(p.issues()).isEmpty();assertThat(p.orders()).singleElement().satisfies(op->{assertThat(op.orderCode()).isEqualTo(code(o));assertThat(op.unchanged()).isEqualTo(1);assertThat(op.status()).isEqualTo(OrderDtos.Status.KEEPING);});
  var c=changes(p);assertThat(c).extracting(Change::kind).containsExactly(Kind.REMOVE,Kind.UPDATE,Kind.ADD);
  assertThat(c.get(0).itemId()).isEqualTo(b);assertThat(c.get(0).title()).isEqualTo("Beta");
  assertThat(c.get(1).itemId()).isEqualTo(a);assertThat(c.get(1).beforeQuantity()).isEqualTo(1);assertThat(c.get(1).quantity()).isEqualTo(2);assertThat(c.get(1).beforePrice()).isEqualTo(1000);assertThat(c.get(1).unitPrice()).isEqualTo(900);
  var add=c.get(2);assertThat(add.sourceType()).isEqualTo("MANUAL");assertThat(add.title()).isEqualTo("Outside");assertThat(add.categoryCode()).isEqualTo("PICTURE_BOOK");assertThat(add.lot()).isEqualTo("Lô 2");assertThat(add.weight()).isEqualTo(300);assertThat(add.row()).isEqualTo(11);
  assertThat(p.fingerprint()).isNotNull();
 }
 @Test void catalogAddUsesBookWeight(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);
  String bookCode=jdbc.queryForObject("select book_code from book_copy where id=?",String.class,Long.parseLong(web.id()));
  var p=plan(exported(),s->add(s,5,code(o),bookCode,null,null,null,1,90000,null));
  assertThat(p.issues()).isEmpty();var add=changes(p).getFirst();assertThat(add.sourceType()).isEqualTo("CATALOG");assertThat(add.bookCopyId()).isEqualTo(web.id());assertThat(add.weight()).isEqualTo(jdbc.queryForObject("select weight_g from book_copy where id=?",Long.class,Long.parseLong(web.id())));
 }
 @Test void readOnlyStatusRowsRejected(){
  long o=draft();line(o,"Alpha",1000,1);status(o,"READY_TO_SHIP");
  assertThat(messages(plan(exported(),s->s.getRow(1).getCell(11).setCellValue(3)))).containsExactly("Đơn "+code(o)+" chỉ để xem.");
  assertThat(messages(plan(exported(),s->s.removeRow(s.getRow(1))))).containsExactly("Đơn "+code(o)+" chỉ để xem.");
  assertThat(messages(plan(exported(),s->add(s,5,code(o),null,"X",null,null,1,1,1)))).containsExactly("Đơn "+code(o)+" chỉ để xem.");
 }
 @Test void addRowValidation(){
  long o=draft();line(o,"Alpha",1000,1);String c=code(o);
  assertThat(messages(plan(exported(),s->add(s,5,"",null,"X",null,null,1,1,1)))).containsExactly("Nhập Mã đơn cho dòng thêm mới.");
  assertThat(messages(plan(exported(),s->add(s,5,"DH-999999",null,"X",null,null,1,1,1)))).containsExactly("Mã đơn không có trong file xuất; chỉ thêm sách vào đơn đã có trong file.");
  assertThat(messages(plan(exported(),s->add(s,5,c,"MM-999999",null,null,null,1,1,null)))).containsExactly("Không tìm thấy sách có mã này.");
  assertThat(messages(plan(exported(),s->add(s,5,c,null,null,null,null,1,1,1)))).containsExactly("Nhập Tên sách cho sách ngoài.");
  assertThat(messages(plan(exported(),s->add(s,5,c,null,"X",null,null,1,1,null)))).containsExactly("Nhập Trọng lượng cho sách ngoài.");
  assertThat(messages(plan(exported(),s->add(s,5,c,null,"X",null,"Không có",1,1,1)))).containsExactly("Chọn thể loại trong danh sách.");
  assertThat(messages(plan(exported(),s->add(s,5,c,null,"X",null,null,0,1,1)))).containsExactly("Số lượng phải là số nguyên từ 1.");
  assertThat(messages(plan(exported(),s->add(s,5,c,null,"X",null,null,1,"1,5",1)))).containsExactly("Giá bán phải là số nguyên từ 0.");
 }
 @Test void lotOrCategoryOnCatalogRowRejected(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);
  String bookCode=jdbc.queryForObject("select book_code from book_copy where id=?",String.class,Long.parseLong(web.id()));
  assertThat(messages(plan(exported(),s->add(s,5,code(o),bookCode,null,"Lô",null,1,1,null)))).containsExactly("Lô và Thể loại chỉ dành cho sách ngoài.");
 }
 @Test void editedReadOnlyColumnDuplicateOrUnknownItemId(){
  long o=draft();long a=line(o,"Alpha",1000,1);line(o,"Beta",1000,1);
  assertThat(messages(plan(exported(),s->s.getRow(1).getCell(10).setCellValue("Alpha 2")))).containsExactly("Cột này không sửa được ở dòng có sẵn. Sửa trên web, hoặc xóa dòng rồi thêm dòng mới.");
  assertThat(messages(plan(exported(),s->s.getRow(2).getCell(0).setCellValue(Long.toString(a))))).contains("Mã dòng bị lặp.");
  assertThat(messages(plan(exported(),s->s.getRow(2).getCell(0).setCellValue("123456789")))).contains("Mã dòng không có trong file xuất.");
 }
 @Test void spacesAroundStoredTextAreNotChanges(){
  long o=draft();long a=line(o,"Alpha",1000,1);jdbc.update("update order_items set title_snapshot=' Alpha  ',lot_label='L ' where id=?",a);
  var p=plan(exported());assertThat(p.issues()).isEmpty();assertThat(p.orders()).isEmpty();
 }
 @Test void editedOrderCodeOnExistingRowIsRejected(){
  long o=draft();line(o,"Alpha",1000,1);long other=draft();line(other,"Beta",1000,1);
  assertThat(messages(plan(exported(),s->s.getRow(1).getCell(4).setCellValue(code(other))))).containsExactly("Cột này không sửa được ở dòng có sẵn. Sửa trên web, hoặc xóa dòng rồi thêm dòng mới.");
 }
 @Test void webEditAfterExportIsConflict(){
  long o=draft();long a=line(o,"Alpha",1000,1);var file=exported();
  jdbc.update("update order_items set quantity=5 where id=?",a);
  var p=plan(file,s->s.getRow(1).getCell(12).setCellValue(800));
  assertThat(messages(p)).singleElement().asString().startsWith("Đơn "+code(o)+" đã đổi trên web sau lúc xuất (").endsWith("). Xuất lại để đối chiếu.");
  assertThat(p.fingerprint()).isNull();
 }
 @Test void bookAddedOnWebAfterExportIsUntouched(){
  long o=draft();line(o,"Alpha",1000,1);long b=line(o,"Beta",1000,1);var file=exported();
  line(o,"Added on web",1000,1);
  var p=plan(file,s->s.removeRow(s.getRow(2)));
  assertThat(p.issues()).isEmpty();assertThat(changes(p)).singleElement().satisfies(c->{assertThat(c.kind()).isEqualTo(Kind.REMOVE);assertThat(c.itemId()).isEqualTo(b);});
 }
 @Test void paymentOrOtherLineChangeAfterExportIsNotConflict(){
  long o=draft();long a=line(o,"Alpha",1000,1);line(o,"Beta",1000,1);var file=exported();
  jdbc.update("update orders set version=version+5,discount_amount=0 where id=?",o);jdbc.update("update order_items set quantity=4 where id=?",a);
  assertThat(plan(file,s->s.getRow(2).getCell(11).setCellValue(2)).issues()).isEmpty();
 }
 @Test void orderMovedToPackingOrTrashIsConflict(){
  long o=draft();line(o,"Alpha",1000,1);var file=exported();
  status(o,"READY_TO_SHIP");assertThat(messages(plan(file,s->s.getRow(1).getCell(11).setCellValue(2)))).singleElement().asString().contains("đã đổi trên web sau lúc xuất");
  status(o,"DRAFT");jdbc.update("update orders set deleted_at=current_timestamp where id=?",o);
  assertThat(messages(plan(file,s->s.getRow(1).getCell(11).setCellValue(2)))).singleElement().asString().contains("đã đổi trên web sau lúc xuất");
 }
 @Test void alreadyImportedDetected(){
  long o=draft();line(o,"Alpha",1000,1);var file=exported();
  var exportId=reader.read(file).meta().exportId();
  jdbc.update("insert into order_action_notes(order_id,operation,reason,order_version,request_id,actor_id) values(?,'RECONCILE_IMPORT','x',1,?,?)",o,exportId,owner.getId());
  var p=plan(file,s->s.getRow(1).getCell(11).setCellValue(2));
  assertThat(p.alreadyImported()).isTrue();assertThat(p.fingerprint()).isNull();
 }
 @Test void duplicateManualTitleWarns(){
  var web=ready();long o=draft();line(o,"Alpha",1000,1);
  String title=jdbc.queryForObject("select title from book_copy where id=?",String.class,Long.parseLong(web.id()));
  var p=plan(exported(),s->add(s,5,code(o),null,title,null,null,1,1000,200));
  assertThat(p.issues()).isEmpty();assertThat(changes(p).getFirst().warnings()).singleElement().asString().startsWith("Trùng tên sách trên web (MM-");
 }
 @Test void fingerprintChangesWithContent(){
  long o=draft();line(o,"Alpha",1000,1);var file=exported();
  var p1=plan(file,s->s.getRow(1).getCell(11).setCellValue(2));var p2=plan(file,s->s.getRow(1).getCell(11).setCellValue(3));var p3=plan(file,s->s.getRow(1).getCell(11).setCellValue(2));
  assertThat(p1.fingerprint()).isNotEqualTo(p2.fingerprint()).isEqualTo(p3.fingerprint());
 }
 private void status(long id,String s){jdbc.update("update orders set status=? where id=?",s,id);}
}
