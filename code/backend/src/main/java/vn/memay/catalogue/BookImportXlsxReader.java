package vn.memay.catalogue;

import org.apache.poi.openxml4j.opc.*;
import org.apache.poi.xssf.eventusermodel.XSSFReader;
import org.apache.poi.xssf.model.*;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.util.XMLHelper;
import org.xml.sax.*;
import org.xml.sax.helpers.DefaultHandler;
import java.io.*;
import java.math.BigDecimal;
import java.nio.file.*;
import java.util.*;
import vn.memay.catalogue.BookImportDtos.*;

final class BookImportXlsxReader {
    List<CellRow> read(byte[] bytes) throws Exception {
        Path file=Files.createTempFile("memay-import-",".xlsx");
        try {
            Files.write(file,bytes);
            try(var pkg=XlsxGuard.open(file)) {
                var reader=new XSSFReader(pkg);var strings=reader.getSharedStringsTable();var styles=reader.getStylesTable();
                var sheets=reader.getSheetIterator();var rows=new ArrayList<CellRow>();var seen=new HashSet<String>();int cells=0;
                while(sheets.hasNext())try(var stream=sheets.next()) {
                    String name=sheets.getSheetName();
                    if(!Set.of("Sach","HuongDan").contains(name) || !seen.add(name))bad("Workbook chỉ có sheet Sach và HuongDan, không trùng tên.");
                    var handler=new SheetHandler(name,strings,styles,XlsxGuard.MAX_CELLS-cells);parse(stream,handler);cells+=handler.cellCount;
                    if(name.equals("Sach"))rows.addAll(handler.rows);
                }
                if(!seen.contains("Sach"))bad("Thiếu sheet Sach.");return List.copyOf(rows);
            }
        } finally { Files.deleteIfExists(file); }
    }
    private static void parse(InputStream in,DefaultHandler handler) throws Exception { XlsxGuard.parse(in,handler); }
    private static void bad(String message) { XlsxGuard.bad(message); }
    private static void limit(String message) { XlsxGuard.limit(message); }
    private static final class SheetHandler extends DefaultHandler {
        final String sheet;final SharedStrings strings;final StylesTable styles;final int budget;
        final List<CellRow> rows=new ArrayList<>();final List<String> headers=new ArrayList<>();
        final Map<Integer,String> values=new TreeMap<>();final List<ImportIssue> issues=new ArrayList<>();
        final Set<String> numeric=new HashSet<>();final StringBuilder text=new StringBuilder();int row,col,cellCount,style,version=1;String type;boolean formula,capture;
        SheetHandler(String sheet,SharedStrings strings,StylesTable styles,int budget) { this.sheet=sheet;this.strings=strings;this.styles=styles;this.budget=budget; }
        @Override public void startElement(String uri,String local,String q,Attributes a) {
            if(local.equals("mergeCell") && sheet.equals("Sach"))bad("Không gộp ô trong sheet Sach.");
            if(local.equals("row")) {row=Integer.parseInt(a.getValue("r"));values.clear();issues.clear();numeric.clear();}
            if(local.equals("c")) {
                if(++cellCount>budget)limit("Tối đa 60000 ô toàn workbook.");
                String ref=a.getValue("r");if(ref==null || !ref.matches("[A-Z]{1,3}"+row))bad("Địa chỉ ô không hợp lệ.");
                int n=0;for(char ch:ref.replaceAll("[0-9]","").toCharArray())n=n*26+ch-'A'+1;col=n-1;
                if(values.containsKey(col))bad("Ô bị trùng.");
                type=a.getValue("t");style=a.getValue("s")==null?0:Integer.parseInt(a.getValue("s"));formula=false;text.setLength(0);
            }
            if(local.equals("f"))formula=true;
            if(local.equals("v") || local.equals("t"))capture=true;
        }
        @Override public void characters(char[] ch,int start,int length) {
            if(capture) {text.append(ch,start,length);if(text.length()>10000)limit("Tối đa 10000 ký tự mỗi ô.");}
        }
        @Override public void endElement(String uri,String local,String q) {
            if(local.equals("v") || local.equals("t"))capture=false;
            if(local.equals("c")) {
                String value=text.toString();String problem=null;
                if(formula)problem="Không nhận công thức, kể cả công thức đã có kết quả.";
                else if("s".equals(type)) {
                    try {value=strings.getItemAt(Integer.parseInt(value)).getString();if(value.length()>10000)limit("Tối đa 10000 ký tự mỗi ô.");}
                    catch(BookImportException e){throw e;}catch(Exception e){bad("Shared string không tồn tại.");}
                } else if(!value.isBlank() && !"inlineStr".equals(type) && !"str".equals(type)) {
                    if(type!=null && !type.equals("n"))problem="Ô phải là text hoặc số nguyên hợp lệ; không date/boolean/error.";
                    else try {
                        if(styles!=null && DateUtil.isADateFormat(styles.getStyleAt(style).getDataFormat(),styles.getStyleAt(style).getDataFormatString()))throw new IllegalArgumentException();
                        long n=new BigDecimal(value).longValueExact();if(n<0 || n>9007199254740991L)throw new IllegalArgumentException();
                        if(version==5 && row>1){if(col<headers.size())numeric.add(headers.get(col));}
                        else if(row==1 || (col<headers.size() && Set.of("isbn","nhom_sach").contains(headers.get(col))))problem="Nhập ô dạng text để giữ nguyên mã và số 0 đầu.";
                        else if(col<headers.size() && !Set.of("gia_tu","gia_den","trong_luong_g","ton_kho","don_gia_kg").contains(headers.get(col)))problem="Cột này cần text.";
                        value=Long.toString(n);
                    } catch(Exception e) {problem="Ô số không nguyên, mất độ chính xác, ngày hoặc vượt giới hạn.";}
                }
                if(col>=(row==1?25:Math.max(20,headers.size())) && sheet.equals("Sach") && (problem!=null || !value.isBlank()))
                    bad("Sheet Sach chỉ có tối đa 25 cột theo mẫu.");
                if(problem!=null) {
                    if(row==1 || !sheet.equals("Sach"))bad(problem);
                    issues.add(new ImportIssue(sheet,row,col<headers.size()?headers.get(col):"file","cell_type",problem));value="";
                }
                if(sheet.equals("Sach") && row>1 && col>=headers.size() && !value.isBlank())
                    issues.add(new ImportIssue(sheet,row,"file","columns","Có dữ liệu ngoài các cột tiêu đề."));
                values.put(col,value);
            }
            if(local.equals("row") && sheet.equals("Sach")) {
                if(row==1) {
                    int width=values.entrySet().stream().filter(e->!e.getValue().isBlank()).mapToInt(Map.Entry::getKey).max().orElse(-1)+1;
                    var raw=new ArrayList<String>();for(int i=0;i<width;i++)raw.add(values.getOrDefault(i,""));
                    headers.addAll(BookImportSchema.canonicalHeaders(raw));version=BookImportSchema.version(headers);
                } else if(!issues.isEmpty() || values.values().stream().anyMatch(v->!v.isBlank())) {
                    if(headers.isEmpty())bad("Thiếu hàng tiêu đề số 1.");int max=BookImportSchema.maxRows(version);
                    if(rows.size()>=max)limit("Tối đa "+max+" dòng dữ liệu.");
                    var mapped=new LinkedHashMap<String,String>();for(int i=0;i<headers.size();i++)mapped.put(headers.get(i),values.getOrDefault(i,""));
                    rows.add(new CellRow(sheet,row,mapped,List.copyOf(issues),version,Set.copyOf(numeric)));
                }
            }
        }
    }
}
