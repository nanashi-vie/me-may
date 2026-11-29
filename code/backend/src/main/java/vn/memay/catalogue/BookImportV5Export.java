package vn.memay.catalogue;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddressList;
import org.apache.poi.xssf.usermodel.*;
import org.springframework.stereotype.Component;
import java.io.*;
import java.util.*;
import vn.memay.catalogue.BookDtos.Publication;
import vn.memay.catalogue.BookImportDtos.ImportOptions;
import vn.memay.taxonomy.TaxonomyDtos.Option;

/** Writes every live book as the V5 workbook: all cells are text, enums use their display labels. */
@Component
public class BookImportV5Export {
    static final String CONDITION_HIGH="Độ mới cao",CONDITION_MINOR="Có lỗi nhẹ";
    private static final List<String> H=BookImportSchema.V5_HEADERS;
    private final BookImportV5Snapshot snapshot;
    public BookImportV5Export(BookImportV5Snapshot snapshot) { this.snapshot=snapshot; }

    public byte[] render(ImportOptions options) {
        var books=snapshot.loadAll();
        if(books.size()>BookImportSchema.V5_MAX_ROWS)throw BookImportException.file(413,"row_limit","Quá "+BookImportSchema.V5_MAX_ROWS+" sách để xuất một file.");
        try(var book=new XSSFWorkbook();var out=new ByteArrayOutputStream()) {
            var sheet=sheet(book,options);var styles=new Styles(book);
            for(int r=0;r<books.size();r++) {
                var current=books.get(r);var row=sheet.createRow(r+1);
                for(int c=0;c<H.size();c++) {
                    String column=H.get(c);
                    String value=switch(column) {
                        case "ma_sach"->current.bookCode();
                        case "phien_ban"->Long.toString(current.version());
                        case "trang_thai"->status(current.publication(),current.publishedAt());
                        default->label(options,column,current.cells().get(column));
                    };
                    var cell=row.createCell(c,CellType.STRING);cell.setCellValue(value);
                    cell.setCellStyle(c<3?styles.locked:column.equals("mo_ta_sach")?styles.wrap:styles.text);
                }
            }
            book.write(out);return out.toByteArray();
        } catch(IOException e) { throw new IllegalStateException("import_export_failed",e); }
    }

    /** Sheet "Sach" with header, text columns, freeze pane and dropdowns; shared with the empty template. */
    static XSSFSheet sheet(XSSFWorkbook book,ImportOptions options) {
        var sheet=book.createSheet("Sach");var styles=new Styles(book);var header=sheet.createRow(0);
        for(int c=0;c<H.size();c++) {
            header.createCell(c,CellType.STRING).setCellValue(H.get(c));
            sheet.setDefaultColumnStyle(c,c<3?styles.locked:H.get(c).equals("mo_ta_sach")?styles.wrap:styles.text);
            sheet.setColumnWidth(c,(H.get(c).equals("mo_ta_sach")?50:24)*256);
        }
        var helper=sheet.getDataValidationHelper();
        var taxonomy=options.taxonomy();
        var lists=new LinkedHashMap<String,List<String>>();
        lists.put("the_loai",labels(taxonomy.categories()));lists.put("kieu_bia",labels(taxonomy.bindings()));
        lists.put("trinh_do_doc",labels(taxonomy.readingLevels()));lists.put("tinh_trang",List.of(CONDITION_HIGH,CONDITION_MINOR));
        lists.forEach((column,choices)-> {
            if(choices.isEmpty())return;
            int index=H.indexOf(column);
            var validation=helper.createValidation(helper.createExplicitListConstraint(choices.toArray(String[]::new)),
                    new CellRangeAddressList(1,BookImportSchema.V5_MAX_ROWS,index,index));
            validation.setEmptyCellAllowed(true);sheet.addValidationData(validation);
        });
        sheet.createFreezePane(0,1);
        return sheet;
    }

    /** Renders one canonical cell (code, or codes joined by ';') as the label the owner sees in Excel. */
    static String label(ImportOptions options,String column,String canonical) {
        if(canonical==null||canonical.isEmpty())return "";
        var taxonomy=options.taxonomy();
        List<Option> source=switch(column) {
            case "the_loai"->taxonomy.categories();case "kieu_bia"->taxonomy.bindings();case "trinh_do_doc"->taxonomy.readingLevels();
            case "do_tuoi"->taxonomy.ageGroups();case "dac_diem"->taxonomy.features();
            case "tinh_trang"->List.of(new Option("HIGH_FRESHNESS",CONDITION_HIGH,0),new Option("MINOR_FLAWS",CONDITION_MINOR,1));
            default->null;
        };
        if(source==null)return canonical;
        var byCode=new HashMap<String,String>();source.forEach(o->byCode.put(o.code(),o.label()));
        if(!column.equals("do_tuoi")&&!column.equals("dac_diem"))return byCode.getOrDefault(canonical,canonical);
        return String.join(";",Arrays.stream(canonical.split(";")).map(code->byCode.getOrDefault(code,code)).toList());
    }
    static String status(Publication publication,java.time.Instant publishedAt) {
        if(publication==Publication.PUBLISHED)return "Công khai";
        return publishedAt==null?"Chưa xuất bản":"Ẩn";
    }
    private static List<String> labels(List<Option> options) { return options.stream().map(Option::label).toList(); }

    private static final class Styles {
        final CellStyle text,wrap,locked;
        Styles(XSSFWorkbook book) {
            text=book.createCellStyle();text.setDataFormat(book.createDataFormat().getFormat("@"));
            wrap=book.createCellStyle();wrap.cloneStyleFrom(text);wrap.setWrapText(true);
            locked=book.createCellStyle();locked.cloneStyleFrom(text);
            locked.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());locked.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        }
    }
}
