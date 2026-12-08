package vn.memay.order;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.catalogue.BookImportException;
import vn.memay.catalogue.XlsxGuard;
import vn.memay.order.OrderExcelFormat.*;
import java.math.BigDecimal;
import java.nio.file.*;
import java.time.LocalDate;
import java.time.format.*;
import java.util.*;
/** Reads an order Excel file back: the hidden baseline (verified by hash) and the visible rows as normalized text. No database access. */
@Component
public class OrderImportReader {
 static final int MAX_ROWS=2000;
 private static final int WIDTH=OrderExcelFormat.HEADERS.size();
 private static final List<DateTimeFormatter> DATES=List.of(DateTimeFormatter.ofPattern("d/M/uu"),DateTimeFormatter.ofPattern("d/M/uuuu"),DateTimeFormatter.ISO_LOCAL_DATE).stream().map(f->f.withResolverStyle(ResolverStyle.STRICT)).toList();
 /** One visible data row; every value trimmed text, whole numbers without ".0", dates as yyyy-MM-dd when readable. raw is keyed by header. */
 public record FileRow(int row,String itemId,String orderCode,String bookCode,String lot,String soldOn,String category,String title,String quantity,String unitPrice,String weight,Map<String,String> raw){}
 public record Parsed(Meta meta,List<Line> baseline,List<FileRow> rows,List<ImportIssue> issues){}
 public Parsed read(byte[] bytes){
  Path file=null;
  try{
   file=Files.createTempFile("memay-order-import-",".xlsx");Files.write(file,bytes);
   try(var pkg=XlsxGuard.open(file);var wb=new XSSFWorkbook(pkg)){
    var main=wb.getSheet(OrderExcelFormat.MAIN);var base=wb.getSheet(OrderExcelFormat.BASE);
    if(main==null||base==null)bad("Không phải file xuất đơn hàng từ web. Hãy xuất lại rồi sửa trên file đó.");
    var baseline=baseline(base);var issues=new ArrayList<ImportIssue>();
    var header=main.getRow(0);
    for(int c=0;c<WIDTH;c++)if(header==null||!OrderExcelFormat.HEADERS.get(c).equals(value(header.getCell(c),null)))bad("Hàng tiêu đề phải giữ nguyên như file xuất.");
    var rows=new ArrayList<FileRow>();
    for(int r=1;r<=main.getLastRowNum();r++){
     var row=main.getRow(r);if(row==null)continue;
     var raw=new LinkedHashMap<String,String>();var rowIssues=new ArrayList<ImportIssue>();
     for(int c=0;c<WIDTH;c++){
      var cell=row.getCell(c);String h=OrderExcelFormat.HEADERS.get(c);
      if(cell!=null&&cell.getCellType()==CellType.FORMULA){rowIssues.add(new ImportIssue(OrderExcelFormat.MAIN,r+1,h,"formula","Không nhận công thức trong cột này."));raw.put(h,"");}
      else raw.put(h,value(cell,h));
     }
     if(Set.of("Mã dòng","Mã đơn","Mã sách","Tên sách").stream().allMatch(h->raw.get(h).isEmpty()))continue; // blank or the owner's own total row
     if(rows.size()>=MAX_ROWS)throw BookImportException.file(413,"order_import_limit","Tối đa "+MAX_ROWS+" dòng dữ liệu.");
     issues.addAll(rowIssues);
     rows.add(new FileRow(r+1,raw.get("Mã dòng"),raw.get("Mã đơn"),raw.get("Mã sách"),raw.get("Lô"),raw.get("Ngày bán"),raw.get("Thể loại"),raw.get("Tên sách"),raw.get("Số lượng"),raw.get("Giá bán"),raw.get("Trọng lượng"),Map.copyOf(raw)));
    }
    return new Parsed(baseline.meta(),baseline.lines(),List.copyOf(rows),List.copyOf(issues));
   }
  }catch(BookImportException e){throw e;}
  catch(Exception e){throw BookImportException.file(422,"order_import_invalid","Không đọc được file Excel. Hãy xuất lại rồi sửa trên file đó.");}
  finally{if(file!=null)try{Files.deleteIfExists(file);}catch(Exception ignored){}}
 }
 private record Baseline(Meta meta,List<Line> lines){}
 private static Baseline baseline(Sheet base){
  var head=cells(base.getRow(0));
  if(!"format".equals(head.get(0)))bad("File gốc bị sửa, hãy xuất lại.");
  if(!Integer.toString(OrderExcelFormat.VERSION).equals(head.get(1)))bad("File xuất từ phiên bản khác, hãy xuất lại.");
  try{
   var meta=new Meta(OrderExcelFormat.VERSION,UUID.fromString(head.get(2)),java.time.Instant.parse(head.get(3)),head.get(4));
   var lines=new ArrayList<Line>();for(int r=1;r<=base.getLastRowNum();r++)if(base.getRow(r)!=null)lines.add(Line.fromCells(cells(base.getRow(r))));
   if(!OrderExcelFormat.hash(meta,lines).equals(head.get(5)))bad("File gốc bị sửa, hãy xuất lại.");
   return new Baseline(meta,List.copyOf(lines));
  }catch(BookImportException e){throw e;}
  catch(RuntimeException e){bad("File gốc bị sửa, hãy xuất lại.");return null;}
 }
 private static List<String> cells(Row row){
  var out=new ArrayList<String>();
  if(row!=null)for(int c=0;c<Math.max(row.getLastCellNum(),0);c++){var cell=row.getCell(c);out.add(cell!=null&&cell.getCellType()==CellType.STRING?cell.getStringCellValue():value(cell,null));}
  while(out.size()<12)out.add(""); // other spreadsheet apps drop trailing empty cells on save
  return out;
 }
 /** Baseline cells keep their exact text (the hash covers it); visible cells: trimmed text, whole numbers without decimals, date cells (and readable date text in Ngày bán) as yyyy-MM-dd. */
 static String value(Cell cell,String header){
  if(cell==null)return "";
  String v=switch(cell.getCellType()){
   case STRING->cell.getStringCellValue().trim();
   case NUMERIC->DateUtil.isCellDateFormatted(cell)?cell.getLocalDateTimeCellValue().toLocalDate().toString():number(cell.getNumericCellValue());
   case BOOLEAN->Boolean.toString(cell.getBooleanCellValue());
   default->"";
  };
  if("Ngày bán".equals(header)&&!v.isEmpty())for(var f:DATES)try{return LocalDate.parse(v,f).toString();}catch(DateTimeParseException ignored){}
  return v;
 }
 private static String number(double d){
  if(d==Math.rint(d)&&Math.abs(d)<9e15)return Long.toString((long)d);
  return BigDecimal.valueOf(d).stripTrailingZeros().toPlainString();
 }
 private static void bad(String message){throw BookImportException.file(422,"order_import_invalid",message);}
}
