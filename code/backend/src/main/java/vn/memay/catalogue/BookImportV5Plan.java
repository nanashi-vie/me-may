package vn.memay.catalogue;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import java.util.*;
import vn.memay.catalogue.BookDtos.*;
import vn.memay.catalogue.BookImportDtos.*;
import vn.memay.catalogue.BookImportV5Snapshot.Current;
import vn.memay.common.AdminApiException;
import vn.memay.taxonomy.TaxonomyService;

/**
 * Compares V5 rows with the stored books and classifies them as NEW / UPDATE / UNCHANGED. Cells equal to the stored value
 * are accepted as-is; only changed cells go through the import rules, then the resulting write goes through the editor's
 * save validation. Never writes to the DB (lock=true only takes share locks for commit).
 */
@Component
public class BookImportV5Plan {
    static final String CONFLICT="Cuốn này đã thay đổi sau lúc xuất (sửa trên web hoặc có đơn). Xóa dòng này hoặc xuất lại.";
    static final String TITLE_WARNING="Tên sách trùng với một cuốn khác trong danh mục.";
    static final Map<String,String> COLUMNS=new HashMap<>(BookImportSchema.FIELDS);
    static {
        COLUMNS.put("conditionNote","ghi_chu_noi_bo");COLUMNS.put("variants","ton_kho");COLUMNS.put("stock","ton_kho");
        COLUMNS.put("featureCodes","dac_diem");COLUMNS.put("storageBoxNumber","thung");
    }
    private final JdbcTemplate jdbc;private final BookValidation validation;private final BookFeatureStore features;
    private final BookStorageBoxes boxes;private final BookImportV5Snapshot snapshot;private final TaxonomyService taxonomy;
    public BookImportV5Plan(JdbcTemplate jdbc,BookValidation validation,BookFeatureStore features,BookStorageBoxes boxes,BookImportV5Snapshot snapshot,TaxonomyService taxonomy) {
        this.jdbc=jdbc;this.validation=validation;this.features=features;this.boxes=boxes;this.snapshot=snapshot;this.taxonomy=taxonomy;
    }

    /** Active labels the export writes and the reader accepts. */
    public ImportOptions options() {
        return new ImportOptions(
                taxonomy.get(),
                jdbc.query("select slug,name from collection where active=true order by sort_order,id",(r,n)->new CollectionOption(r.getString(1),r.getString(2))),
                jdbc.query("select slug,name from topic where active=true order by sort_order,id",(r,n)->new CollectionOption(r.getString(1),r.getString(2))));
    }

    public V5Result build(ImportDocument document,boolean lock) {
        var options=options();var rows=document.v5Rows();
        // Rows the reader flagged may carry truncated values; they are already blocking, so they are not classified.
        var flagged=new HashSet<Integer>();document.issues().forEach(i->{if(i.row()!=null)flagged.add(i.row());});
        var live=rows.stream().filter(r->!flagged.contains(r.row())).toList();
        var current=snapshot.load(live.stream().map(V5Row::bookCode).filter(Objects::nonNull).toList());
        var refs=new Refs(live,current.values(),lock);
        var issues=new ArrayList<ImportIssue>();var items=new ArrayList<V5Item>();
        var writes=new TreeMap<Integer,PlannedWrite>();var groups=new ArrayList<ImportGroup>();var extras=new HashMap<Integer,BookEntryInput.Options>();
        var renamed=new ArrayList<Object[]>();
        for(var row:live) {
            var check=new Check(row,issues);
            if(row.bookCode()==null){planNew(row,check,refs,groups,extras,items);continue;}
            var cur=current.get(row.bookCode());
            if(cur==null){check.add("ma_sach","not_found","Không có sách với mã này.");continue;}
            if(cur.deleted()){check.add("ma_sach","trashed","Sách này đang ở Thùng rác. Khôi phục rồi nhập lại.");continue;}
            var next=new LinkedHashMap<>(row.cells());
            next.put("dac_diem",refs.featureCodes(next.get("dac_diem")));
            boolean topicsSupplied=row.cells().containsKey("chu_de");
            if(!topicsSupplied) next.put("chu_de",cur.cells().getOrDefault("chu_de",""));
            var changed=changed(cur.cells(),next);
            boolean published=cur.publication()==Publication.PUBLISHED;
            if(changed.isEmpty()) {
                items.add(new V5Item(V5Kind.UNCHANGED,row.row(),Long.toString(cur.id()),cur.bookCode(),cur.cells().get("ten_sach"),published,List.of(),List.of()));
                continue;
            }
            if(!Objects.equals(row.version(),cur.version())) check.add("phien_ban","conflict",CONFLICT);
            else {
                var planned=planUpdate(cur,next,changed,check,refs,topicsSupplied);
                if(planned!=null && check.clean())writes.put(row.row(),planned);
                changed=changed(cur.cells(),next);
                if(changed.contains("ten_sach") && !next.get("ten_sach").isEmpty())renamed.add(new Object[]{row.row(),next.get("ten_sach"),cur.id()});
            }
            var changes=changed.stream().map(c->new V5Change(c,BookImportV5Export.label(options,c,cur.cells().get(c)),BookImportV5Export.label(options,c,next.get(c)))).toList();
            items.add(new V5Item(V5Kind.UPDATE,row.row(),Long.toString(cur.id()),cur.bookCode(),next.get("ten_sach").isEmpty()?cur.cells().get("ten_sach"):next.get("ten_sach"),published,changes,List.of()));
        }
        var creates=new TreeMap<Integer,PlannedCreate>();
        if(!groups.isEmpty()) {
            try {
                for(var group:BookImportTransaction.resolve(jdbc,groups,lock).groups())
                    creates.put(group.rows().getFirst(),new PlannedCreate(group,extras.get(group.rows().getFirst())));
            } catch(BookImportException e){issues.addAll(e.issues);}
        }
        var warned=titleWarnings(renamed);
        var result=items.stream().map(i->warned.contains(i.row())?new V5Item(i.kind(),i.row(),i.bookId(),i.bookCode(),i.title(),i.published(),i.changes(),List.of(TITLE_WARNING)):i)
                .sorted(Comparator.comparingInt(V5Item::row)).toList();
        return new V5Result(result,List.copyOf(issues),Collections.unmodifiableMap(writes),Collections.unmodifiableMap(creates));
    }

    private PlannedWrite planUpdate(Current cur,Map<String,String> next,Set<String> changed,Check check,Refs refs,boolean topicsSupplied) {
        for(String column:List.of("ten_sach","the_loai","ngon_ngu","trong_luong_g","ton_kho"))
            if(changed.contains(column) && next.get(column).isEmpty())check.add(column,"required","Chưa nhập trường bắt buộc.");
        if(changed.contains("the_loai") && !next.get("the_loai").isEmpty() && !refs.categories.contains(next.get("the_loai")))
            check.add("the_loai","invalid","Mã thể loại không hợp lệ.");
        if(changed.contains("tinh_trang") && !next.get("tinh_trang").isEmpty() && !Set.of("HIGH_FRESHNESS","MINOR_FLAWS").contains(next.get("tinh_trang")))
            check.add("tinh_trang","invalid","Dùng Độ mới cao hoặc Có lỗi nhẹ.");
        Long weight=check.number(next,changed,"trong_luong_g",1,9007199254740991L),unit=check.number(next,changed,"don_gia_kg",1,999999999999L);
        Long min=check.number(next,changed,"gia_tu",1,999999999999L),max=check.number(next,changed,"gia_den",1,999999999999L);
        Long stock=check.number(next,changed,"ton_kho",0,9007199254740991L),box=check.number(next,changed,"thung",1,Integer.MAX_VALUE);
        var codes=split(next.get("dac_diem"));
        if(changed.contains("dac_diem"))check.features(codes,split(cur.cells().get("dac_diem")).stream().map(c->new Feature(c,c)).toList());
        if(changed.contains("thung") && box!=null && !refs.boxes.contains(box.intValue()))check.add("thung","invalid","Thùng này chưa tồn tại.");
        if(changed.contains("ton_kho") && stock!=null) {
            long limit=Math.min(9007199254740991L,refs.variantRows.getOrDefault(cur.id(),1L)*999999L);
            if(stock>limit)check.add("ton_kho","limit","Tồn tối đa "+limit+" với số dòng tồn kho hiện có.");
        }
        var stored=new HashSet<>(split(cur.cells().get("bo_suu_tap")));var ids=new ArrayList<String>();
        for(String slug:split(next.get("bo_suu_tap"))) {
            var c=refs.collections.get(slug);
            if(c==null || !c.active() && !stored.contains(slug)) {
                if(changed.contains("bo_suu_tap"))check.add("bo_suu_tap","reference","Bộ sưu tập không tồn tại hoặc đã ngừng dùng.");
            } else ids.add(Long.toString(c.id()));
        }
        var storedTopics=new HashSet<>(split(cur.cells().get("chu_de")));var topicIds=new ArrayList<String>();var seenTopicSlugs=new HashSet<String>();
        for(String slug:split(next.get("chu_de"))) {
            if(!seenTopicSlugs.add(slug)) {
                if(changed.contains("chu_de"))check.add("chu_de","invalid","Chủ đề bị trùng.");
                continue;
            }
            var tp=refs.topics.get(slug);
            if(tp==null || !tp.active() && !storedTopics.contains(slug)) {
                if(changed.contains("chu_de"))check.add("chu_de","reference","Chủ đề không tồn tại hoặc đã ngừng dùng.");
            } else topicIds.add(Long.toString(tp.id()));
        }
        if(topicIds.size()>100 && changed.contains("chu_de"))check.add("chu_de","invalid","Chọn tối đa 100 chủ đề.");
        var w=write(next,min,max,weight,ids,List.of());
        if((changed.contains("don_gia_kg") || changed.contains("trong_luong_g")) && !changed.contains("gia_tu") && !changed.contains("gia_den") && unit!=null && weight!=null) {
            w=BookImportValidator.withCalculatedPrices(w,unit,check.cellRow(),check.issues);
            next.put("gia_tu",text(w.priceMinVnd()));next.put("gia_den",text(w.priceMaxVnd()));
        }
        boolean published=cur.publication()==Publication.PUBLISHED;
        var errors=new LinkedHashMap<String,List<String>>();
        try { if(published)validation.validateWrite(w); else validation.validateArchived(w); }
        catch(AdminApiException e){errors.putAll(e.fieldErrors);}
        if(published) {
            validation.metadataErrors(w).forEach(errors::putIfAbsent);
            if((!cur.cells().get("kieu_bia").isEmpty() || changed.contains("the_loai")) && BookValidation.usesBinding(w.categoryCode()) && w.binding()==null)
                errors.putIfAbsent("binding",List.of("Chọn Paperback hoặc Hardcover"));
        }
        errors.forEach((field,messages)->messages.forEach(m->check.add(COLUMNS.getOrDefault(field,field),"invalid",m)));
        return new PlannedWrite(cur.id(),cur.version(),w,new BookEntryInput.Options(changed.contains("ghi_chu_noi_bo"),w.conditionNote(),
                changed.contains("tinh_trang"),changed.contains("don_gia_kg"),unit,changed.contains("ton_kho"),stock,false,
                changed.contains("dac_diem"),codes,changed.contains("thung"),box==null?null:box.intValue(),
                topicsSupplied && changed.contains("chu_de"),List.copyOf(topicIds)));
    }

    /** NEW row: the V4 import rules (all cells are new values) plus the V5-only columns. */
    private void planNew(V5Row row,Check check,Refs refs,List<ImportGroup> groups,Map<Integer,BookEntryInput.Options> extras,List<V5Item> items) {
        var c=new LinkedHashMap<>(row.cells());var all=new HashSet<>(BookImportSchema.V5_EDITABLE);
        c.put("dac_diem",refs.featureCodes(c.get("dac_diem")));
        if(c.get("ngon_ngu").isEmpty())c.put("ngon_ngu","Tiếng Anh");
        for(String column:List.of("ten_sach","the_loai"))if(c.get(column).isEmpty())check.add(column,"required","Chưa nhập trường bắt buộc.");
        if(!c.get("the_loai").isEmpty() && !BookImportSchema.CATEGORIES.contains(c.get("the_loai")))check.add("the_loai","invalid","Mã thể loại không hợp lệ.");
        if(!c.get("tinh_trang").isEmpty() && !Set.of("HIGH_FRESHNESS","MINOR_FLAWS").contains(c.get("tinh_trang")))check.add("tinh_trang","invalid","Dùng Độ mới cao hoặc Có lỗi nhẹ.");
        Long weight=check.number(c,all,"trong_luong_g",1,9007199254740991L),unit=check.number(c,all,"don_gia_kg",1,999999999999L);
        Long min=check.number(c,all,"gia_tu",1,999999999999L),max=check.number(c,all,"gia_den",1,999999999999L);
        Long stock=c.get("ton_kho").isEmpty()?Long.valueOf(1):check.number(c,all,"ton_kho",0,999999),box=check.number(c,all,"thung",1,Integer.MAX_VALUE);
        var codes=split(c.get("dac_diem"));
        if(!codes.isEmpty())check.features(codes,List.of());
        if(box!=null && !refs.boxes.contains(box.intValue()))check.add("thung","invalid","Thùng này chưa tồn tại.");
        var w=write(c,min,max,weight,List.of(),List.of(new VariantWrite(null,null,stock==null?1L:stock)));
        if(unit!=null && weight!=null && min==null && max==null)w=BookImportValidator.withCalculatedPrices(w,unit,check.cellRow(),check.issues);
        validation.importMetadataErrors(w).forEach((f,m)->m.forEach(x->check.add(COLUMNS.getOrDefault(f,f),"required",x)));
        validation.writeErrors(w).forEach((f,m)->m.forEach(x->check.add(COLUMNS.getOrDefault(f,f),"invalid",x)));
        var slugs=split(c.get("bo_suu_tap"));
        if(slugs.size()>100 || new HashSet<>(slugs).size()!=slugs.size())check.add("bo_suu_tap","invalid","Bộ sưu tập không hợp lệ hoặc trùng.");
        boolean topicsSupplied=row.cells().containsKey("chu_de");
        var topicSlugs=topicsSupplied?split(c.get("chu_de")):List.<String>of();
        var topicIds=new ArrayList<String>();
        if(topicsSupplied) {
            if(topicSlugs.size()>100 || new HashSet<>(topicSlugs).size()!=topicSlugs.size()) {
                check.add("chu_de","invalid","Chủ đề không hợp lệ hoặc trùng.");
            } else {
                for(String slug:topicSlugs) {
                    var tp=refs.topics.get(slug);
                    if(tp==null || !tp.active())check.add("chu_de","reference","Chủ đề không tồn tại hoặc đã ngừng dùng.");
                    else topicIds.add(Long.toString(tp.id()));
                }
            }
        }
        groups.add(new ImportGroup("R"+row.row(),w,slugs,List.of(row.row()),unit));
        extras.put(row.row(),new BookEntryInput.Options(true,w.conditionNote(),true,unit!=null,unit,true,stock,false,!codes.isEmpty(),codes,box!=null,box==null?null:box.intValue(),topicsSupplied,List.copyOf(topicIds)));
        items.add(new V5Item(V5Kind.NEW,row.row(),null,null,c.get("ten_sach"),false,List.of(),List.of()));
    }

    private static BookWrite write(Map<String,String> c,Long min,Long max,Long weight,List<String> collectionIds,List<VariantWrite> variants) {
        return new BookWrite(blank(c.get("ten_sach")),blank(c.get("isbn")),blank(c.get("nha_xuat_ban")),blank(c.get("tac_gia")),blank(c.get("ngon_ngu")),
                blank(c.get("kieu_bia")),blank(c.get("tinh_trang")),blank(c.get("ghi_chu_noi_bo")),min,max,weight,blank(c.get("mo_ta_sach")),
                blank(c.get("the_loai")),split(c.get("do_tuoi")),blank(c.get("trinh_do_doc")),blank(c.get("link_video")),collectionIds,variants);
    }

    /** Rows whose changed title matches another book (lower(trim), like the editor and V4); warning only. */
    private Set<Integer> titleWarnings(List<Object[]> renamed) {
        if(renamed.isEmpty())return Set.of();
        var args=new ArrayList<Object>();renamed.forEach(r->args.addAll(List.of(r)));
        String sql="with incoming(r,title,id) as (values "+String.join(",",Collections.nCopies(renamed.size(),"(?::int,lower(trim(?)),?::bigint)"))+
                ") select r from incoming where exists(select 1 from book_copy b where lower(trim(b.title))=incoming.title and b.id<>incoming.id)";
        return new HashSet<>(jdbc.queryForList(sql,Integer.class,args.toArray()));
    }

    private static Set<String> changed(Map<String,String> before,Map<String,String> after) {
        var out=new LinkedHashSet<String>();
        for(String column:BookImportSchema.V5_EDITABLE)if(!Objects.equals(before.get(column),after.get(column)))out.add(column);
        return out;
    }
    static List<String> split(String value) { return value==null || value.isEmpty()?List.of():List.of(value.split(";")); }
    private static String blank(String value) { return value==null || value.isEmpty()?null:value; }
    private static String text(Long value) { return value==null?"":Long.toString(value); }

    /** Row-scoped issue collector: one issue per column, so the editor pass does not repeat an import-rule issue. */
    private final class Check {
        final V5Row row;final List<ImportIssue> issues;final Set<String> columns=new HashSet<>();
        Check(V5Row row,List<ImportIssue> issues){this.row=row;this.issues=issues;}
        void add(String column,String code,String message){if(columns.add(column))issues.add(new ImportIssue(row.sheet(),row.row(),column,code,message));}
        boolean clean(){return columns.isEmpty();}
        CellRow cellRow(){return new CellRow(row.sheet(),row.row(),row.cells());}
        /** Stored values are taken as-is; changed values must be integers in range (blank allowed; required is checked separately). */
        Long number(Map<String,String> cells,Set<String> changed,String column,long min,long max) {
            String value=cells.get(column);if(value.isEmpty())return null;
            if(!changed.contains(column))return Long.parseLong(value);
            var found=new ArrayList<ImportIssue>();var n=BookImportValidator.number(value,min,max,column,cellRow(),found);
            found.forEach(i->add(i.column(),i.code(),i.message()));return n;
        }
        void features(List<String> codes,List<Feature> previous) {
            try{BookImportV5Plan.this.features.validate(codes,previous);}
            catch(AdminApiException e){e.fieldErrors.values().forEach(m->m.forEach(x->add("dac_diem","invalid",x)));}
        }
    }

    /** Reference data loaded once per build (no per-row detail queries). */
    private final class Refs {
        record CollectionRef(long id,boolean active) {}
        final Set<String> categories=new HashSet<>(jdbc.queryForList("select code from category",String.class));
        final Set<Integer> boxes=new HashSet<>(BookImportV5Plan.this.boxes.list());
        final Map<String,String> featureLookup=new HashMap<>();
        final Map<String,CollectionRef> collections=new HashMap<>();
        final Map<String,CollectionRef> topics=new HashMap<>();
        final Map<Long,Long> variantRows=new HashMap<>();
        Refs(List<V5Row> rows,java.util.Collection<Current> current,boolean lock) {
            jdbc.query("select code,label from book_feature",(org.springframework.jdbc.core.RowCallbackHandler)r->{
                featureLookup.put(r.getString(1).toLowerCase(Locale.ROOT),r.getString(1));featureLookup.putIfAbsent(r.getString(2).toLowerCase(Locale.ROOT),r.getString(1));});
            var slugs=new TreeSet<String>();
            rows.forEach(r->slugs.addAll(split(r.cells().get("bo_suu_tap"))));current.forEach(c->slugs.addAll(split(c.cells().get("bo_suu_tap"))));
            if(!slugs.isEmpty())jdbc.query("select id,slug,active from collection where slug=any(?) order by id"+(lock?" for share":""),
                    (org.springframework.jdbc.core.RowCallbackHandler)r->collections.put(r.getString(2),new CollectionRef(r.getLong(1),r.getBoolean(3))),(Object)slugs.toArray(String[]::new));
            var topicSlugs=new TreeSet<String>();
            rows.forEach(r->topicSlugs.addAll(split(r.cells().get("chu_de"))));current.forEach(c->topicSlugs.addAll(split(c.cells().get("chu_de"))));
            if(!topicSlugs.isEmpty())jdbc.query("select id,slug,active from topic where slug=any(?) order by id"+(lock?" for share":""),
                    (org.springframework.jdbc.core.RowCallbackHandler)r->topics.put(r.getString(2),new CollectionRef(r.getLong(1),r.getBoolean(3))),(Object)topicSlugs.toArray(String[]::new));
            if(!current.isEmpty())jdbc.query("select book_copy_id,count(*) from book_variant where book_copy_id=any(?) group by book_copy_id",
                    (org.springframework.jdbc.core.RowCallbackHandler)r->variantRows.put(r.getLong(1),r.getLong(2)),(Object)current.stream().map(Current::id).toArray(Long[]::new));
        }
        /** Reader already mapped active labels; map the rest (inactive features, codes in any case) so stored values compare equal. */
        String featureCodes(String cell) {
            return String.join(";",split(cell).stream().map(item->featureLookup.getOrDefault(item.toLowerCase(Locale.ROOT),item)).toList());
        }
    }
}
