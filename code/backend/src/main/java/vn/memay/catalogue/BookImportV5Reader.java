package vn.memay.catalogue;

import org.springframework.stereotype.Component;
import java.util.*;
import java.util.regex.Pattern;
import vn.memay.catalogue.BookImportDtos.*;
import vn.memay.taxonomy.TaxonomyDtos.Option;

/**
 * Turns parsed V5 rows into canonical cells (same format as BookImportV5Snapshot.Current.cells): labels become codes,
 * multi-values are normalized, Excel artifacts removed. Structure only; business validation needs the DB (diff step).
 */
@Component
public class BookImportV5Reader {
    private static final Pattern CODE=Pattern.compile("MM-\\d{6,}");
    private static final Pattern FLOAT_ARTIFACT=Pattern.compile("\\d+\\.0+");
    private static final Set<String> INTEGERS=Set.of("trong_luong_g","don_gia_kg","gia_tu","gia_den","ton_kho","phien_ban","thung");
    private static final List<String> AGE_ORDER=List.of("AGE_0_3","AGE_4_6","AGE_7_9","AGE_10_PLUS");

    public V5Read read(List<CellRow> rows,ImportOptions options) {
        var issues=new ArrayList<ImportIssue>();var out=new ArrayList<V5Row>();var byCode=new HashMap<String,List<V5Row>>();
        var maps=new Maps(options);
        for(var row:rows) {
            issues.addAll(row.issues());
            String code=clean(row,"ma_sach");
            if(code.isEmpty())code=null;
            else if(!CODE.matcher(code).matches()){issue(issues,row,"ma_sach","invalid","Mã sách phải có dạng MM-000123.");}
            Long version=null;String rawVersion=clean(row,"phien_ban");
            if(!rawVersion.isEmpty()) {
                if(!rawVersion.matches("\\d{1,18}"))issue(issues,row,"phien_ban","invalid","Phiên bản phải là số nguyên không âm.");
                else version=Long.parseLong(rawVersion);
            }
            if(code==null && !rawVersion.isEmpty())issue(issues,row,"phien_ban","invalid","Dòng sách mới (không có mã) phải để trống phien_ban.");
            String isbn=clean(row,"isbn");
            if(row.numericColumns().contains("isbn") && !isbn.isEmpty() && isbn.length()!=10 && isbn.length()!=13)
                issue(issues,row,"isbn","numeric_cell","ISBN đang ở dạng số nên mất số 0 đầu. Định dạng ô là Text rồi nhập lại.");
            var cells=new LinkedHashMap<String,String>();
            for(String column:BookImportSchema.V5_EDITABLE) {
                if("chu_de".equals(column) && !row.cells().containsKey("chu_de")) continue;
                cells.put(column,canonical(column,clean(row,column),maps));
            }
            var v5=new V5Row(row.sheet(),row.row(),code,version,cells);out.add(v5);
            if(code!=null && CODE.matcher(code).matches())byCode.computeIfAbsent(code,k->new ArrayList<>()).add(v5);
        }
        for(var group:byCode.values())
            if(group.size()>1)for(var r:group)issues.add(new ImportIssue(r.sheet(),r.row(),"ma_sach","duplicate","Mã sách xuất hiện nhiều lần trong file."));
        return new V5Read(List.copyOf(out),List.copyOf(issues));
    }

    private static String clean(CellRow row,String column) {
        String v=row.cells().get(column);
        if(v==null)return "";
        String text=v.replace("\r\n","\n").replace('\r','\n').trim();
        if(FLOAT_ARTIFACT.matcher(text).matches() && (INTEGERS.contains(column) || row.numericColumns().contains(column)))
            text=text.substring(0,text.indexOf('.'));
        return text;
    }

    private static String canonical(String column,String value,Maps maps) {
        if(value.isEmpty())return "";
        return switch(column) {
            case "the_loai","kieu_bia","trinh_do_doc","tinh_trang"->maps.single(column,value);
            case "do_tuoi"->maps.ages(value);
            case "dac_diem"->maps.features(value);
            case "bo_suu_tap"->maps.collections(value);
            case "chu_de"->maps.topics(value);
            default->value;
        };
    }

    private static void issue(List<ImportIssue> issues,CellRow row,String column,String code,String message) {
        issues.add(new ImportIssue(row.sheet(),row.row(),column,code,message));
    }

    /** Case-insensitive label/code lookups built from the options (the same labels the export writes). */
    private static final class Maps {
        final Map<String,Map<String,String>> single=new HashMap<>();
        final Map<String,String> ages=new HashMap<>(),features=new HashMap<>(),collections=new HashMap<>(),topics=new HashMap<>();
        Maps(ImportOptions options) {
            var t=options.taxonomy();
            fill(single("the_loai"),t.categories());fill(single("kieu_bia"),t.bindings());fill(single("trinh_do_doc"),t.readingLevels());
            fill(ages,t.ageGroups());fill(features,t.features());
            var condition=single("tinh_trang");
            condition.put(BookImportV5Export.CONDITION_HIGH.toLowerCase(Locale.ROOT),"HIGH_FRESHNESS");
            condition.put(BookImportV5Export.CONDITION_MINOR.toLowerCase(Locale.ROOT),"MINOR_FLAWS");
            for(var c:options.collections()) {collections.put(c.name().toLowerCase(Locale.ROOT),c.slug());collections.put(c.slug().toLowerCase(Locale.ROOT),c.slug());}
            for(var tp:options.topics()) {topics.put(tp.name().toLowerCase(Locale.ROOT),tp.slug());topics.put(tp.slug().toLowerCase(Locale.ROOT),tp.slug());}
        }
        Map<String,String> single(String column) { return single.computeIfAbsent(column,k->new HashMap<>()); }
        static void fill(Map<String,String> map,List<Option> options) {
            for(var o:options){map.put(o.label().toLowerCase(Locale.ROOT),o.code());map.put(o.code().toLowerCase(Locale.ROOT),o.code());}
        }
        String single(String column,String value) {
            String hit=single(column).get(value.toLowerCase(Locale.ROOT));
            return hit!=null?hit:BookImportSchema.normalizeLabel(column,value);
        }
        List<String> items(String value,Map<String,String> map,String column) {
            var out=new ArrayList<String>();
            for(String part:value.split(";")) {
                String item=part.trim();if(item.isEmpty())continue;
                String hit=map.get(item.toLowerCase(Locale.ROOT));
                if(hit==null && column!=null)hit=BookImportSchema.normalizeLabel(column,item);
                out.add(hit==null?item:hit);
            }
            return out;
        }
        String ages(String value) {
            var list=items(value,ages,"do_tuoi");
            list.sort(Comparator.comparingInt(a->AGE_ORDER.contains(a)?AGE_ORDER.indexOf(a):AGE_ORDER.size()));
            return String.join(";",list);
        }
        String features(String value) { return String.join(";",items(value,features,null)); }
        String collections(String value) {
            var list=items(value,collections,null);Collections.sort(list);return String.join(";",list);
        }
        String topics(String value) {
            var list=items(value,topics,null);Collections.sort(list);return String.join(";",list);
        }
    }
}
