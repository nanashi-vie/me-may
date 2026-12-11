package vn.memay.order;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.*;
import vn.memay.catalogue.BookImportException;
import java.io.*;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Consumer;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderExcelExportTest.DAY;
class OrderSheetReaderTest {
 private static final String NO_COLUMNS="Không tìm thấy cột Mã đơn và cột Tên sách (hoặc Mã sách, Mã dòng) trong 10 hàng đầu.";
 private static final String FORMULA="Công thức chưa có kết quả. Mở file bằng Excel, lưu lại rồi nhập.";
 private static final List<String> HEADERS=OrderExcelFormat.HEADERS;
 private final OrderSheetReader reader=new OrderSheetReader();
 /** A workbook with one sheet; headerRow counts from 0 and null leaves a cell out. */
 static byte[] file(String sheet,int headerRow,List<String> headers,Object[]... rows){
  try(var wb=new XSSFWorkbook();var out=new ByteArrayOutputStream()){
   var s=wb.createSheet(sheet);var date=wb.createCellStyle();date.setDataFormat(wb.createDataFormat().getFormat("dd/MM/yy"));
   var h=s.createRow(headerRow);for(int c=0;c<headers.size();c++)h.createCell(c).setCellValue(headers.get(c));
   for(int i=0;i<rows.length;i++){
    var r=s.createRow(headerRow+1+i);
    for(int c=0;c<rows[i].length;c++)switch(rows[i][c]){
     case null->{}
     case Number n->r.createCell(c).setCellValue(n.doubleValue());
     case LocalDate d->{var cell=r.createCell(c);cell.setCellValue(d);cell.setCellStyle(date);}
     case Object o->r.createCell(c).setCellValue(o.toString());
    }
   }
   wb.write(out);return out.toByteArray();
  }catch(IOException e){throw new UncheckedIOException(e);}
 }
 static byte[] edit(byte[] file,Consumer<XSSFWorkbook> change){
  try(var wb=new XSSFWorkbook(new ByteArrayInputStream(file));var out=new ByteArrayOutputStream()){change.accept(wb);wb.write(out);return out.toByteArray();}
  catch(IOException e){throw new UncheckedIOException(e);}
 }
 /** One row in the layout of the web export. */
 private static Object[] row(Object id,String order,Object day,String title,Object qty,Object price,Object weight){return new Object[]{id,"KH-TEST","Khách","",order,"Nháp",null,"L",day,"Picture book",title,qty,price,weight};}
 private static byte[] exportLike(Object[]... rows){return file("Don hang",0,HEADERS,rows);}
 private static void issue(Throwable e,int status,String message){
  assertThat(e).isInstanceOf(BookImportException.class);var b=(BookImportException)e;assertThat(b.status).isEqualTo(status);assertThat(b.issues.getFirst().message()).isEqualTo(message);
 }
 @Test void readsOwnSheetByHeaderNameInAnyOrder(){
  var p=reader.read(file("So keep",2,List.of("Tên sách","Gía bán","MÃ ĐƠN","Ngày bán","Ghi chú"),new Object[]{"Alpha",45000,"ĐH-35",DAY,"x"}));
  assertThat(p.issues()).isEmpty();assertThat(p.sheet()).isEqualTo("So keep");var r=p.rows().getFirst();
  assertThat(r.row()).isEqualTo(4);assertThat(r.orderCode()).isEqualTo("DH-000035");assertThat(r.title()).isEqualTo("Alpha");assertThat(r.unitPrice()).isEqualTo("45000");
  assertThat(r.soldOn()).isEqualTo(DAY.toString());assertThat(r.quantity()).isEmpty();assertThat(r.itemId()).isEmpty();assertThat(r.broken()).isFalse();
 }
 @Test void readsBothLotHeadersAndPrefersTheNewOne(){
  assertThat(reader.read(file("S",0,List.of("Mã đơn","Tên sách","Lô"),new Object[]{"DH-1","A","Lô 1"})).rows().getFirst().lot()).isEqualTo("Lô 1");
  assertThat(reader.read(file("S",0,List.of("Mã đơn","Tên sách","Lô hàng"),new Object[]{"DH-1","A","Lô 2"})).rows().getFirst().lot()).isEqualTo("Lô 2");
  assertThat(reader.read(file("S",0,List.of("Mã đơn","Tên sách","Lô","Lô hàng"),new Object[]{"DH-1","A","Lô 1","Lô 2"})).rows().getFirst().lot()).isEqualTo("Lô 2");
  assertThat(reader.read(file("S",0,List.of("Mã đơn","Tên sách","Ghi chú"),new Object[]{"DH-1","A","Lô 1"})).rows().getFirst().lot()).isEmpty();
 }
 @ParameterizedTest @CsvSource({"DH-000035,DH-000035","ĐH-000035,DH-000035","đh-35,DH-000035","dh 35,DH-000035","DH35,DH-000035","DH-1234567,DH-1234567","X1,X1","DH-X,DH-X"})
 void normalizesOrderCode(String raw,String expected){assertThat(OrderSheetReader.orderCode(raw)).isEqualTo(expected);}
 @Test void webLayoutReads(){
  var p=reader.read(exportLike(row("12","DH-000001",DAY,"Alpha",2,1000,250)));
  assertThat(p.issues()).isEmpty();assertThat(p.rows()).containsExactly(new OrderSheetReader.FileRow(2,"12","KH-TEST","Khách","DH-000001","","L",DAY.toString(),"Picture book","Alpha","2","1000","250",false));
 }
 @Test void oldExportWithBaselineSheetStillReads(){
  var old=edit(exportLike(row("12","DH-000001",DAY,"Alpha",2,1000,250)),wb->{wb.createSheet("_goc").createRow(0).createCell(0).setCellValue("format");wb.setSheetVisibility(1,SheetVisibility.VERY_HIDDEN);});
  assertThat(reader.read(old).rows()).hasSize(1);
 }
 @Test void textDatesAndNumericIds(){
  var p=reader.read(exportLike(row(12,"DH-000001","15/11/26","A","3",1000,250),row(13,"DH-000001","15/11/2026","B",1,1000,250),row(14,"DH-000001","2026-11-15","C",1,1000,250),row(15,"DH-000001","mai","D",1,1.5,250)));
  assertThat(p.rows()).extracting(OrderSheetReader.FileRow::itemId).containsExactly("12","13","14","15");
  assertThat(p.rows()).extracting(OrderSheetReader.FileRow::soldOn).containsExactly(DAY.toString(),DAY.toString(),DAY.toString(),"mai");
  assertThat(p.rows().getFirst().quantity()).isEqualTo("3");assertThat(p.rows().getLast().unitPrice()).isEqualTo("1.5");
 }
 @Test void cachedFormulaIsRead(){
  var f=edit(exportLike(row("12","DH-000001",DAY,"A",1,1000,250)),wb->{wb.getSheetAt(0).getRow(1).getCell(13).setCellFormula("2*102");wb.getCreationHelper().createFormulaEvaluator().evaluateAll();});
  var p=reader.read(f);assertThat(p.issues()).isEmpty();assertThat(p.rows().getFirst().weight()).isEqualTo("204");
 }
 @Test void rowWhoseNamesAreAllBrokenFormulasIsReported(){
  var f=edit(file("S",0,List.of("Mã đơn","Tên sách","Giá bán"),new Object[]{"x","y",1000}),wb->{var r=wb.getSheetAt(0).getRow(1);for(int c=0;c<2;c++){r.removeCell(r.getCell(c));r.createCell(c).setCellFormula("NA()");}});
  var p=reader.read(f);assertThat(p.issues()).hasSize(2).allMatch(i->i.row()==2);assertThat(p.rows()).singleElement().matches(OrderSheetReader.FileRow::broken);
 }
 @Test void formulaWithoutResultOrWithErrorIsRowIssue(){
  var plain=edit(exportLike(row("12","DH-000001",DAY,"A",1,null,250)),wb->wb.getSheetAt(0).getRow(1).createCell(12).setCellFormula("2*500"));
  var error=edit(exportLike(row("12","DH-000001",DAY,"A",1,null,250)),wb->{wb.getSheetAt(0).getRow(1).createCell(12).setCellFormula("1/0");wb.getCreationHelper().createFormulaEvaluator().evaluateAll();});
  for(var f:List.of(plain,error)){
   var p=reader.read(f);assertThat(p.rows().getFirst().broken()).isTrue();
   assertThat(p.issues()).singleElement().satisfies(i->{assertThat(i.row()).isEqualTo(2);assertThat(i.column()).isEqualTo("Giá bán");assertThat(i.message()).isEqualTo(FORMULA);});
  }
 }
 @Test void blankTotalRowsExtraColumnsAndSheetsIgnored(){
  var f=edit(exportLike(row("12","DH-000001",DAY,"A",1,1000,250)),wb->{
   var s=wb.getSheetAt(0);s.getRow(1).createCell(14).setCellFormula("L2*M2");s.createRow(2).createCell(0).setCellValue("   ");
   var total=s.createRow(5);total.createCell(12).setCellFormula("SUM(M2:M4)");total.createCell(11).setCellValue("Tổng");
   wb.createSheet("Tinh tien").createRow(0).createCell(0).setCellFormula("1+1");});
  var p=reader.read(f);assertThat(p.issues()).isEmpty();assertThat(p.rows()).extracting(OrderSheetReader.FileRow::row).containsExactly(2);
 }
 @Test void missingHeaderRejected(){
  for(var f:List.of(file("S",0,List.of("Tên sách","Giá bán")),file("S",0,List.of("Mã đơn","Giá bán")),file("S",10,List.of("Mã đơn","Tên sách")),edit(file("S",0,List.of("Mã đơn","Tên sách")),wb->{wb.createSheet("X");wb.setSheetVisibility(0,SheetVisibility.HIDDEN);wb.setActiveSheet(1);})))
   assertThatThrownBy(()->reader.read(f)).satisfies(e->issue(e,422,NO_COLUMNS));
  assertThat(reader.read(file("S",9,List.of("Mã đơn","Tên sách"))).rows()).isEmpty();
 }
 @Test void tooManyRowsRejected(){
  var rows=new Object[OrderSheetReader.MAX_ROWS+1][];for(int i=0;i<rows.length;i++)rows[i]=new Object[]{"DH-1","B"+i};
  assertThatThrownBy(()->reader.read(file("S",0,List.of("Mã đơn","Tên sách"),rows))).satisfies(e->issue(e,413,"Tối đa 2000 dòng dữ liệu."));
 }
 @Test void notAnXlsxRejected(){assertThatThrownBy(()->reader.read("not a zip".getBytes())).isInstanceOf(BookImportException.class);}
}
