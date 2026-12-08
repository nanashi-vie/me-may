package vn.memay.order;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.catalogue.BookImportException;
import vn.memay.order.OrderExcelExport.ExportFilter;
import vn.memay.support.OrderTestSupport;
import java.io.*;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Consumer;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderExcelExportTest.*;
class OrderImportReaderTest extends OrderTestSupport {
 @Autowired OrderExcelExport export;@Autowired OrderImportReader reader;@Autowired OrderDraftService drafts;
 private long line(long order,String title,long price,long qty){
  long v=jdbc.queryForObject("select version from orders where id=?",Long.class,order);
  drafts.addItem(order,new OrderDtos.ItemRequest(v,UUID.randomUUID(),"MANUAL",null,title,price,qty,250L,null,null,DAY.toString(),"L",null),owner);
  return jdbc.queryForObject("select max(id) from order_items where order_id=?",Long.class,order);
 }
 private byte[] exported(){return export.render(new ExportFilter(FROM,TO,null,ALL),owner);}
 static byte[] edit(byte[] file,Consumer<XSSFWorkbook> change){
  try(var wb=new XSSFWorkbook(new ByteArrayInputStream(file));var out=new ByteArrayOutputStream()){change.accept(wb);wb.write(out);return out.toByteArray();}
  catch(IOException e){throw new UncheckedIOException(e);}
 }
 private static Sheet main(XSSFWorkbook wb){return wb.getSheet(OrderExcelFormat.MAIN);}
 private static void issue(Throwable e,int status,String message){
  assertThat(e).isInstanceOf(BookImportException.class);var b=(BookImportException)e;assertThat(b.status).isEqualTo(status);assertThat(b.issues.getFirst().message()).isEqualTo(message);
 }
 @Test void roundTripReadsBaselineAndRows(){
  long o=draft();long a=line(o,"Alpha",1000,2);line(o,"Beta",2000,1);
  var p=reader.read(exported());
  assertThat(p.issues()).isEmpty();assertThat(p.baseline()).hasSize(2);assertThat(p.rows()).hasSize(2);
  var r=p.rows().getFirst();assertThat(r.row()).isEqualTo(2);assertThat(r.itemId()).isEqualTo(Long.toString(a));
  assertThat(r.title()).isEqualTo("Alpha");assertThat(r.quantity()).isEqualTo("2");assertThat(r.unitPrice()).isEqualTo("1000");assertThat(r.weight()).isEqualTo("250");
  assertThat(r.soldOn()).isEqualTo(DAY.toString());assertThat(r.lot()).isEqualTo("L");assertThat(r.orderCode()).isEqualTo(p.baseline().getFirst().orderCode());
  assertThat(p.baseline().getFirst().itemId()).isEqualTo(a);assertThat(p.meta().version()).isEqualTo(OrderExcelFormat.VERSION);
 }
 @Test void numericItemIdAndTextDateAreNormalized(){
  long o=draft();long a=line(o,"Alpha",1000,1);
  var file=edit(exported(),wb->{var row=main(wb).getRow(1);row.getCell(0).setCellValue((double)a);row.getCell(8).setCellValue("15/11/26");row.getCell(11).setCellValue("3");});
  var r=reader.read(file).rows().getFirst();
  assertThat(r.itemId()).isEqualTo(Long.toString(a));assertThat(r.soldOn()).isEqualTo(DAY.toString());assertThat(r.quantity()).isEqualTo("3");
  var r2=reader.read(edit(exported(),wb->main(wb).getRow(1).getCell(8).setCellValue("2026-11-15"))).rows().getFirst();assertThat(r2.soldOn()).isEqualTo(DAY.toString());
  var r3=reader.read(edit(exported(),wb->main(wb).getRow(1).getCell(8).setCellValue("15/11/2026"))).rows().getFirst();assertThat(r3.soldOn()).isEqualTo(DAY.toString());
 }
 @Test void blankAndTotalRowsSkipped(){
  long o=draft();line(o,"Alpha",1000,1);
  var file=edit(exported(),wb->{var s=main(wb);s.createRow(2).createCell(0).setCellValue("   ");var added=s.createRow(3);added.createCell(4).setCellValue("DH-X");added.createCell(10).setCellValue("New");
   var total=s.createRow(5);total.createCell(12).setCellFormula("SUM(M2:M4)");total.createCell(11).setCellValue("Tổng");});
  var p=reader.read(file);
  assertThat(p.rows()).extracting(OrderImportReader.FileRow::row).containsExactly(2,4);assertThat(p.issues()).isEmpty();
 }
 @Test void extraColumnsAndSheetsAreIgnored(){
  long o=draft();line(o,"Alpha",1000,2);
  var file=edit(exported(),wb->{var r=main(wb).getRow(1);r.createCell(14).setCellFormula("L2*M2");r.createCell(15).setCellValue("ghi chú");wb.createSheet("Tinh tien").createRow(0).createCell(0).setCellFormula("1+1");});
  var p=reader.read(file);assertThat(p.issues()).isEmpty();assertThat(p.rows()).hasSize(1);
 }
 @Test void formulaInsideDataColumnsIsRowIssue(){
  long o=draft();line(o,"Alpha",1000,2);
  var p=reader.read(edit(exported(),wb->main(wb).getRow(1).getCell(11).setCellFormula("1+1")));
  assertThat(p.issues()).singleElement().satisfies(i->{assertThat(i.row()).isEqualTo(2);assertThat(i.column()).isEqualTo("Số lượng");assertThat(i.message()).isEqualTo("Không nhận công thức trong cột này.");});
 }
 @Test void baselineRowWithDroppedTrailingEmptyCellStillReads(){
  long o=draft();long a=line(o,"Alpha",1000,1);jdbc.update("update order_items set unit_weight_grams=null where id=?",a);
  var file=edit(exported(),wb->{var r=wb.getSheet(OrderExcelFormat.BASE).getRow(1);r.removeCell(r.getCell(11));});
  var p=reader.read(file);assertThat(p.baseline()).singleElement().satisfies(l->assertThat(l.weight()).isNull());
 }
 @Test void baselineKeepsSurroundingSpacesForTheHash(){
  long o=draft();long a=line(o,"Alpha",1000,1);jdbc.update("update order_items set title_snapshot=' Alpha  ' where id=?",a);
  var p=reader.read(exported());assertThat(p.baseline().getFirst().title()).isEqualTo(" Alpha  ");assertThat(p.rows().getFirst().title()).isEqualTo("Alpha");
 }
 @Test void tamperedBaselineRejected(){
  long o=draft();line(o,"Alpha",1000,2);
  var file=edit(exported(),wb->wb.getSheet(OrderExcelFormat.BASE).getRow(1).getCell(9).setCellValue("5"));
  assertThatThrownBy(()->reader.read(file)).satisfies(e->issue(e,422,"File gốc bị sửa, hãy xuất lại."));
  var broken=edit(exported(),wb->wb.getSheet(OrderExcelFormat.BASE).getRow(1).getCell(3).setCellValue("SHIPPED"));
  assertThatThrownBy(()->reader.read(broken)).satisfies(e->issue(e,422,"File gốc bị sửa, hãy xuất lại."));
 }
 @Test void missingSheetsWrongHeaderOrVersionRejected(){
  var noBase=edit(exported(),wb->wb.removeSheetAt(wb.getSheetIndex(OrderExcelFormat.BASE)));
  assertThatThrownBy(()->reader.read(noBase)).satisfies(e->issue(e,422,"Không phải file xuất đơn hàng từ web. Hãy xuất lại rồi sửa trên file đó."));
  var header=edit(exported(),wb->main(wb).getRow(0).getCell(11).setCellValue("SL"));
  assertThatThrownBy(()->reader.read(header)).satisfies(e->issue(e,422,"Hàng tiêu đề phải giữ nguyên như file xuất."));
  var version=edit(exported(),wb->wb.getSheet(OrderExcelFormat.BASE).getRow(0).getCell(1).setCellValue("9"));
  assertThatThrownBy(()->reader.read(version)).satisfies(e->issue(e,422,"File xuất từ phiên bản khác, hãy xuất lại."));
  assertThatThrownBy(()->reader.read("not a zip".getBytes())).isInstanceOf(BookImportException.class);
 }
 @Test void tooManyRows(){
  var file=edit(exported(),wb->{var s=main(wb);for(int i=1;i<=OrderImportReader.MAX_ROWS+1;i++){var r=s.createRow(i);r.createCell(4).setCellValue("DH-1");r.createCell(10).setCellValue("B"+i);}});
  assertThatThrownBy(()->reader.read(file)).satisfies(e->issue(e,413,"Tối đa 2000 dòng dữ liệu."));
 }
}
