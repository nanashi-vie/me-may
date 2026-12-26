package vn.memay.order;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.*;
import org.springframework.stereotype.Component;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.catalogue.BookImportException;
import vn.memay.catalogue.XlsxGuard;
import java.math.BigDecimal;
import java.nio.file.*;
import java.time.LocalDate;
import java.time.format.*;
import java.util.*;
import java.util.regex.Pattern;
/** Reads an order Excel file, exported or the owner's own, by column name into normalized text. No database access. */
@Component
public class OrderSheetReader {
 static final int MAX_ROWS=2000;
 private static final int HEADER_ROWS=10;
 private static final Pattern ORDER_CODE=Pattern.compile("[DĐ]H[\\s-]*(\\d+)");
 private static final List<DateTimeFormatter> DATES=List.of(DateTimeFormatter.ofPattern("d/M/uu"),DateTimeFormatter.ofPattern("d/M/uuuu"),DateTimeFormatter.ISO_LOCAL_DATE).stream().map(f->f.withResolverStyle(ResolverStyle.STRICT)).toList();
 /** Trimmed text, "" when empty or without a column; whole numbers without ".0", soldOn as yyyy-MM-dd when readable. broken = a formula without a usable result, reported in issues. */
 public record FileRow(int row,String itemId,String customerCode,String customerName,String orderCode,String bookCode,String lot,String soldOn,String category,String title,String quantity,String unitPrice,String weight,boolean broken){}
 public record Parsed(String sheet,List<FileRow> rows,List<ImportIssue> issues){}
 private static final List<String> IDENTITY=List.of("Mã dòng","Mã đơn","Mã sách","Tên sách");
 /** Shown in the export for the owner, never imported, so a broken formula there costs nothing. */
 private static final Set<String> NOT_READ=Set.of("Nguồn khách","Trạng thái",OrderExcelFormat.COMBO);
 /** No column name is near this long; a longer text is data and not worth normalizing. */
 private static final int MAX_HEADER=100;
 private record Table(XSSFSheet sheet,int header,Map<String,Integer> columns){}
 public Parsed read(byte[] bytes){
  Path file=null;
  try{
   file=Files.createTempFile("memay-order-import-",".xlsx");Files.write(file,bytes);
   try(var pkg=XlsxGuard.open(file);var wb=new XSSFWorkbook(pkg)){return rows(table(wb));}
  }catch(BookImportException e){throw e;}
  catch(Exception e){throw BookImportException.file(422,"order_import_invalid","Không đọc được file Excel. Mở bằng Excel, lưu lại dạng .xlsx rồi thử lại.");}
  finally{if(file!=null)try{Files.deleteIfExists(file);}catch(Exception ignored){}}
 }
 private static Parsed rows(Table t){
  var rows=new ArrayList<FileRow>();var issues=new ArrayList<ImportIssue>();String sheet=t.sheet().getSheetName();
  for(int i=t.header()+1;i<=t.sheet().getLastRowNum();i++){
   var row=t.sheet().getRow(i);if(row==null)continue;
   var v=new HashMap<String,String>();var broken=new ArrayList<ImportIssue>();int number=i+1;
   t.columns().forEach((name,c)->{
    var cell=row.getCell(c);
    if(NOT_READ.contains(name))return;
    if(unusable(cell)){broken.add(new ImportIssue(sheet,number,name,"formula","Công thức chưa có kết quả. Mở file bằng Excel, lưu lại rồi nhập."));v.put(name,"");}
    else v.put(name,value(cell,name));
   });
   if(broken.stream().noneMatch(b->IDENTITY.contains(b.column()))&&IDENTITY.stream().allMatch(h->v.getOrDefault(h,"").isEmpty()))continue; // blank or the owner's own total row
   if(rows.size()>=MAX_ROWS)throw BookImportException.file(413,"order_import_limit","Tối đa "+MAX_ROWS+" dòng dữ liệu.");
   issues.addAll(broken);
   rows.add(new FileRow(number,get(v,"Mã dòng"),get(v,"Mã khách"),get(v,"Tên khách"),orderCode(get(v,"Mã đơn")),get(v,"Mã sách"),get(v,OrderExcelFormat.LOT),get(v,"Ngày bán"),get(v,"Thể loại"),get(v,"Tên sách"),get(v,"Số lượng"),get(v,"Giá bán"),get(v,"Trọng lượng"),!broken.isEmpty()));
  }
  return new Parsed(sheet,List.copyOf(rows),List.copyOf(issues));
 }
 private static String get(Map<String,String> v,String header){return v.getOrDefault(header,"");}
 /** The "Don hang" sheet, or else the first visible sheet that has the needed columns. */
 private static Table table(XSSFWorkbook wb){
  var main=wb.getSheet(OrderExcelFormat.MAIN);
  if(main!=null){var t=header(main);if(t!=null)return t;}
  else for(int i=0;i<wb.getNumberOfSheets();i++)if(wb.getSheetVisibility(i)==SheetVisibility.VISIBLE){var t=header(wb.getSheetAt(i));if(t!=null)return t;}
  throw BookImportException.file(422,"order_import_invalid","Không tìm thấy cột Mã đơn và cột Tên sách (hoặc Mã sách, Mã dòng) trong "+HEADER_ROWS+" hàng đầu.");
 }
 private static Table header(XSSFSheet sheet){
  for(int i=0;i<HEADER_ROWS;i++){
   var row=sheet.getRow(i);if(row==null)continue;
   var columns=new LinkedHashMap<String,Integer>();Integer oldLot=null;
   for(var cell:row)if(cell.getCellType()==CellType.STRING){
    String raw=cell.getStringCellValue();if(raw.length()>MAX_HEADER)continue;
    String text=TitleMatch.normalize(raw);
    for(String h:OrderExcelFormat.HEADERS)if(TitleMatch.normalize(h).equals(text))columns.putIfAbsent(h,cell.getColumnIndex());
    if(oldLot==null&&TitleMatch.normalize(OrderExcelFormat.OLD_LOT).equals(text))oldLot=cell.getColumnIndex();
   }
   if(oldLot!=null)columns.putIfAbsent(OrderExcelFormat.LOT,oldLot);
   if(columns.containsKey("Mã đơn")&&(columns.containsKey("Tên sách")||columns.containsKey("Mã sách")||columns.containsKey("Mã dòng")))return new Table(sheet,i,columns);
  }
  return null;
 }
 /** DH-000035 from DH-000035, ĐH-35, dh 35; anything else comes back trimmed and in upper case. */
 static String orderCode(String raw){
  String text=java.text.Normalizer.normalize(raw.trim(),java.text.Normalizer.Form.NFC).toUpperCase(Locale.ROOT);var m=ORDER_CODE.matcher(text);
  return m.matches()?"DH-"+"0".repeat(Math.max(0,6-m.group(1).length()))+m.group(1):text;
 }
 /** POI reads a formula that was never calculated as 0, so check that Excel stored a result. */
 private static boolean unusable(XSSFCell cell){
  return cell!=null&&(cell.getCellType()==CellType.ERROR||cell.getCellType()==CellType.FORMULA&&(!cell.getCTCell().isSetV()||cell.getCachedFormulaResultType()==CellType.ERROR));
 }
 private static String value(XSSFCell cell,String header){
  if(cell==null)return "";
  var type=cell.getCellType()==CellType.FORMULA?cell.getCachedFormulaResultType():cell.getCellType();
  String v=switch(type){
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
}
