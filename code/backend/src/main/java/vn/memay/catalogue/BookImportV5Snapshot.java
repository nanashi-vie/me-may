package vn.memay.catalogue;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.*;
import vn.memay.catalogue.BookDtos.Publication;

/** Batch-loads books as canonical V5 cells (codes, not labels) for export and diff. */
@Component
public class BookImportV5Snapshot {
    public record Current(long id,String bookCode,long version,Publication publication,Instant publishedAt,boolean deleted,Map<String,String> cells) {}
    private static final List<String> AGE_ORDER=List.of("AGE_0_3","AGE_4_6","AGE_7_9","AGE_10_PLUS");
    private static final String SELECT="""
            select b.id,b.book_code,b.version,b.title,b.isbn,b.publisher,b.author,b.language,b.binding,b.condition_grade,b.condition_note,
              b.weight_g,b.unit_price_per_kg_vnd,b.storage_box_number,b.deleted_at is not null deleted,
              l.id listing_id,l.publication_status,l.published_at,l.price_min_vnd,l.price_max_vnd,l.description,l.reading_level,l.reading_video_url,
              c.code category,(select coalesce(sum(v.stock),0) from book_variant v where v.book_copy_id=b.id) stock
            from book_copy b join listing l on l.book_copy_id=b.id left join category c on c.id=l.category_id
            """;
    private final JdbcTemplate jdbc;
    public BookImportV5Snapshot(JdbcTemplate jdbc) { this.jdbc=jdbc; }

    public List<Current> loadAll() {
        return load(SELECT+" where b.deleted_at is null order by b.book_code");
    }
    public Map<String,Current> load(Collection<String> codes) {
        var result=new LinkedHashMap<String,Current>();
        if(codes.isEmpty())return result;
        for(var current:load(SELECT+" where b.book_code=any(?) order by b.book_code",(Object)codes.toArray(String[]::new)))result.put(current.bookCode(),current);
        return result;
    }
    private List<Current> load(String sql,Object... args) {
        var rows=jdbc.query(sql,(r,n)->new Row(r,cells(r)),args);
        if(rows.isEmpty())return List.of();
        Long[] listings=rows.stream().map(Row::listingId).toArray(Long[]::new);
        var ages=grouped("select listing_id,age_group from listing_age_group where listing_id=any(?)",listings);
        var features=grouped("select listing_id,feature_code from listing_feature where listing_id=any(?) order by position",listings);
        var collections=grouped("select lc.listing_id,c.slug from listing_collection lc join collection c on c.id=lc.collection_id where lc.listing_id=any(?)",listings);
        var topics=grouped("select lt.listing_id,t.slug from listing_topic lt join topic t on t.id=lt.topic_id where lt.listing_id=any(?)",listings);
        var out=new ArrayList<Current>();
        for(var row:rows) {
            var cells=row.cells;
            cells.put("dac_diem",String.join(";",features.getOrDefault(row.listingId,List.of())));
            cells.put("do_tuoi",String.join(";",ages.getOrDefault(row.listingId,List.of()).stream().sorted(Comparator.comparingInt(AGE_ORDER::indexOf)).toList()));
            cells.put("bo_suu_tap",String.join(";",collections.getOrDefault(row.listingId,List.of()).stream().sorted().toList()));
            cells.put("chu_de",String.join(";",topics.getOrDefault(row.listingId,List.of()).stream().sorted().toList()));
            out.add(new Current(row.id,row.code,row.version,row.publication,row.publishedAt,row.deleted,ordered(cells)));
        }
        return out;
    }
    private Map<Long,List<String>> grouped(String sql,Long[] listings) {
        var map=new HashMap<Long,List<String>>();
        jdbc.query(sql,(org.springframework.jdbc.core.RowCallbackHandler)r->map.computeIfAbsent(r.getLong(1),k->new ArrayList<>()).add(r.getString(2)),(Object)listings);
        return map;
    }
    private static Map<String,String> ordered(Map<String,String> cells) {
        var out=new LinkedHashMap<String,String>();
        for(var column:BookImportSchema.V5_EDITABLE)out.put(column,cells.getOrDefault(column,""));
        return out;
    }
    private static Map<String,String> cells(ResultSet r) throws SQLException {
        var c=new HashMap<String,String>();
        c.put("ten_sach",text(r.getString("title")));c.put("isbn",text(r.getString("isbn")));
        c.put("nha_xuat_ban",text(r.getString("publisher")));c.put("tac_gia",text(r.getString("author")));
        c.put("ngon_ngu",text(r.getString("language")));c.put("the_loai",text(r.getString("category")));
        c.put("kieu_bia",text(r.getString("binding")));c.put("trinh_do_doc",text(r.getString("reading_level")));
        c.put("link_video",text(r.getString("reading_video_url")));
        c.put("mo_ta_sach",text(r.getString("description")));
        c.put("trong_luong_g",number(r,"weight_g"));c.put("don_gia_kg",number(r,"unit_price_per_kg_vnd"));
        c.put("gia_tu",number(r,"price_min_vnd"));c.put("gia_den",number(r,"price_max_vnd"));
        c.put("ton_kho",number(r,"stock"));c.put("tinh_trang",text(r.getString("condition_grade")));
        c.put("ghi_chu_noi_bo",text(r.getString("condition_note")));c.put("thung",number(r,"storage_box_number"));
        return c;
    }
    private static String text(String value) { return value==null?"":value.replace("\r\n","\n").replace('\r','\n').trim(); }
    private static String number(ResultSet r,String column) throws SQLException {
        long value=r.getLong(column);return r.wasNull()?"":Long.toString(value);
    }
    private static final class Row {
        final long id,version,listingId;final String code;final Publication publication;final Instant publishedAt;final boolean deleted;final Map<String,String> cells;
        Row(ResultSet r,Map<String,String> cells) throws SQLException {
            id=r.getLong("id");version=r.getLong("version");listingId=r.getLong("listing_id");code=r.getString("book_code");
            publication="PUBLISHED".equals(r.getString("publication_status"))?Publication.PUBLISHED:Publication.ARCHIVED;
            var published=r.getTimestamp("published_at");publishedAt=published==null?null:published.toInstant();
            deleted=r.getBoolean("deleted");this.cells=cells;
        }
        long listingId() { return listingId; }
    }
}
