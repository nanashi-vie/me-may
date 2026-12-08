package vn.memay.catalogue;

import org.junit.jupiter.api.Test;
import java.nio.charset.StandardCharsets;
import java.util.*;
import vn.memay.catalogue.BookImportDtos.*;
import vn.memay.taxonomy.TaxonomyDtos.*;
import static org.assertj.core.api.Assertions.*;

class BookImportV5ReaderTest {
    final BookImportV5Reader reader=new BookImportV5Reader();
    final BookImportParser parser=new BookImportParser();

    static ImportOptions options() {
        return new ImportOptions(new Taxonomy(
                List.of(new Option("PICTURE_BOOK","Picture book",0),new Option("BOARD_BOOK","Board book",1)),
                List.of(new Option("AGE_0_3","0–3",0),new Option("AGE_4_6","4–6",1)),
                List.of(new Option("HARDCOVER","Hardcover",0)),List.of(new Option("A1","Movers · A1",0)),
                List.of(new Option("POP_UP","Pop-up",0),new Option("SOUND","Âm thanh",1))),
                List.of(new CollectionOption("moi-ve","Mới về"),new CollectionOption("sach-hay","Sách hay")),
                List.of(new CollectionOption("the-thao","Thể thao"),new CollectionOption("cong-chua","Công chúa")));
    }
    static CellRow row(int number,Map<String,String> values,String... numeric) {
        var cells=new LinkedHashMap<String,String>();
        for(String h:BookImportSchema.V5_HEADERS)cells.put(h,values.getOrDefault(h,""));
        return new CellRow("Sach",number,cells,List.of(),5,Set.of(numeric));
    }
    static byte[] csv(int rows) {
        var sb=new StringBuilder("﻿"+String.join(",",BookImportSchema.V5_HEADERS)+"\r\n");
        String blank=",".repeat(2);
        for(int i=0;i<rows;i++)sb.append(blank).append(",,x").append(",".repeat(BookImportSchema.V5_HEADERS.size()-4)).append("\r\n");
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Test void normalizesExcelRoundTripArtifacts() {
        var values=new HashMap<String,String>();
        values.put("don_gia_kg","80000.0");values.put("isbn","1234567890.0");values.put("mo_ta_sach","a\r\nb");
        values.put("the_loai"," Picture Book ");values.put("do_tuoi","4-6; 0–3");values.put("tinh_trang","độ mới cao");
        values.put("dac_diem"," Âm thanh ; Pop-up ");values.put("bo_suu_tap","Sách hay;moi-ve");values.put("chu_de","Thể thao;cong-chua");values.put("trinh_do_doc","Movers · A1");
        var read=reader.read(List.of(row(2,values,"isbn")),options());
        assertThat(read.issues()).isEmpty();
        var cells=read.rows().getFirst().cells();
        assertThat(cells).containsEntry("don_gia_kg","80000").containsEntry("isbn","1234567890").containsEntry("mo_ta_sach","a\nb")
                .containsEntry("the_loai","PICTURE_BOOK").containsEntry("do_tuoi","AGE_0_3;AGE_4_6").containsEntry("tinh_trang","HIGH_FRESHNESS")
                .containsEntry("dac_diem","SOUND;POP_UP").containsEntry("bo_suu_tap","moi-ve;sach-hay").containsEntry("chu_de","cong-chua;the-thao").containsEntry("trinh_do_doc","A1");
        assertThat(cells.keySet()).containsExactlyElementsOf(BookImportSchema.V5_EDITABLE);
        var text=reader.read(List.of(row(2,Map.of("isbn","123456789.0"))),options());
        assertThat(text.rows().getFirst().cells()).containsEntry("isbn","123456789.0");
    }
    @Test void rejectsDuplicateCodesAndVersionOnNewRow() {
        var read=reader.read(List.of(row(2,Map.of("ma_sach","MM-0001","phien_ban","1")),row(3,Map.of("ma_sach","MM-000002","phien_ban","3")),
                row(4,Map.of("phien_ban","2")),row(5,Map.of("ma_sach","bad")),row(6,Map.of("ma_sach","MM-000002","phien_ban","x"))),options());
        assertThat(read.issues()).extracting(ImportIssue::row,ImportIssue::column,ImportIssue::code)
                .contains(tuple(2,"ma_sach","invalid"),tuple(3,"ma_sach","duplicate"),tuple(6,"ma_sach","duplicate"),
                        tuple(4,"phien_ban","invalid"),tuple(5,"ma_sach","invalid"),tuple(6,"phien_ban","invalid"));
        var twin=reader.read(List.of(row(2,Map.of("ma_sach","MM-000001")),row(3,Map.of("ma_sach","MM-000001"))),options());
        assertThat(twin.issues()).extracting(ImportIssue::row,ImportIssue::column,ImportIssue::code)
                .containsExactlyInAnyOrder(tuple(2,"ma_sach","duplicate"),tuple(3,"ma_sach","duplicate"));
        assertThat(reader.read(List.of(row(2,Map.of("ma_sach","MM-000001","phien_ban","3.0"))),options()).rows().getFirst().version()).isEqualTo(3L);
    }
    @Test void parserAcceptsV5UpTo2000RowsAndRejects2001() {
        assertThat(parser.parse("a.csv",csv(2000))).hasSize(2000);
        assertThatThrownBy(()->parser.parse("a.csv",csv(2001))).isInstanceOfSatisfying(BookImportException.class,e->{assertThat(e.status).isEqualTo(413);assertThat(e.error).isEqualTo("row_limit");});
    }
    @Test void v4FileStillLimitedTo2MiB() {
        String header=String.join(",",BookImportSchema.V4_HEADERS);
        String line="A,,,BOARD_BOOK,,100,\""+"x".repeat(3*1024*1024)+"\","+"\r\n";
        byte[] bytes=("﻿"+header+"\r\n"+line).getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(()->parser.parse("a.csv",bytes)).isInstanceOfSatisfying(BookImportException.class,e->assertThat(e.status).isEqualTo(413));
        assertThatThrownBy(()->parser.parse("a.csv",new byte[BookImportSchema.MAX_UPLOAD_BYTES+1])).isInstanceOf(BookImportException.class);
    }
    @Test void numericIsbnLosingLeadingZerosIsFlagged() {
        var bad=reader.read(List.of(row(2,Map.of("isbn","439023521"),"isbn")),options());
        assertThat(bad.issues()).extracting(ImportIssue::column,ImportIssue::code).containsExactly(tuple("isbn","numeric_cell"));
        var ok=reader.read(List.of(row(2,Map.of("isbn","9780439023528"),"isbn")),options());
        assertThat(ok.issues()).isEmpty();assertThat(ok.rows().getFirst().cells()).containsEntry("isbn","9780439023528");
        var text=reader.read(List.of(row(2,Map.of("isbn","0439023521"))),options());
        assertThat(text.issues()).isEmpty();assertThat(text.rows().getFirst().cells()).containsEntry("isbn","0439023521");
        assertThat(reader.read(List.of(row(2,Map.of("ma_sach","123"),"ma_sach")),options()).issues()).extracting(ImportIssue::code).contains("invalid");
    }
}
