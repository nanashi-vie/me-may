package vn.memay.catalogue;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookImportDtos.*;
import java.util.*;

@Service
public class BookImportTransaction {
    private final JdbcTemplate jdbc;
    private final BookImportStore store;
    private final BookCommandService commands;
    private final BookAccess access;
    public BookImportTransaction(JdbcTemplate jdbc,BookImportStore store,BookCommandService commands,BookAccess access) {
        this.jdbc=jdbc;this.store=store;this.commands=commands;this.access=access;
    }
    @Transactional
    public CommitResult commit(AdminUser actor,ImportDocument document) {
        access.requireOwner(actor);
        if(!document.valid() || document.fingerprint()==null)throw invalid(document.issues(),document.totalIssues());
        if(!BookImportFingerprint.digest(document.groups(),document.schemaVersion()).equals(document.fingerprint()))
            throw BookImportException.file(409,"fingerprint_mismatch","File đã thay đổi; kiểm tra lại trước khi import.");
        UUID id=UUID.randomUUID();
        var inserted=jdbc.queryForList("insert into book_import_batch(id,fingerprint,schema_version,owner_id) values(?,?,?,?) on conflict(fingerprint) do nothing returning id",
                id,document.fingerprint(),document.schemaVersion(),actor.getId());
        if(inserted.isEmpty())return new CommitResult(store.find(document.fingerprint()).orElseThrow(),false);
        // Keep title validation and insertion serialized across concurrent imports.
        jdbc.execute("select pg_advisory_xact_lock(hashtext('memay.book-import.titles'))");
        var resolved=resolve(document,true);
        for(var group:resolved.groups()) {
            var book=commands.createImported(actor,group.write(),id,document.schemaVersion(),group.unitPricePerKgVnd());
            jdbc.update("insert into book_import_item(batch_id,group_key,book_id,book_code,title) values(?,?,?,?,?)",id,group.key(),Long.parseLong(book.id()),book.bookCode(),book.title());
        }
        return new CommitResult(store.find(document.fingerprint()).orElseThrow(),true);
    }
    public ResolvedImport resolve(ImportDocument document,boolean lock) {
        return resolve(jdbc,document.groups(),lock);
    }
    /** Static so the V5 plan can reuse V4 title/category/collection checks without a bean cycle. */
    static ResolvedImport resolve(JdbcTemplate jdbc,List<ImportGroup> groups,boolean lock) {
        var errors=new ArrayList<ImportIssue>();var allSlugs=new TreeSet<String>();
        validateTitles(jdbc,groups,errors);
        groups.forEach(g->allSlugs.addAll(g.collectionSlugs()));
        Set<String> categories=new HashSet<>(jdbc.queryForList("select code from category",String.class));
        var collections=new HashMap<String,Map<String,Object>>();
        if(!allSlugs.isEmpty()) {
            String sql="select id,slug,active from collection where slug in ("+String.join(",",Collections.nCopies(allSlugs.size(),"?"))+") order by id"+(lock?" for share":"");
            for(var row:jdbc.queryForList(sql,allSlugs.toArray()))collections.put((String)row.get("slug"),row);
        }
        var result=new ArrayList<ImportGroup>();
        for(var group:groups) {
            if(!categories.contains(group.write().categoryCode()))for(int row:group.rows())errors.add(new ImportIssue(null,row,"the_loai","reference","Thể loại không còn hợp lệ."));
            var ids=new ArrayList<String>();
            for(String slug:group.collectionSlugs()) {
                var collection=collections.get(slug);
                if(collection==null || !Boolean.TRUE.equals(collection.get("active")))for(int row:group.rows())errors.add(new ImportIssue(null,row,"bo_suu_tap","reference","Bộ sưu tập không tồn tại hoặc đã ngừng dùng."));
                else ids.add(collection.get("id").toString());
            }
            result.add(new ImportGroup(group.key(),BookImportValidator.withCollections(group.write(),List.copyOf(ids)),group.collectionSlugs(),group.rows(),group.unitPricePerKgVnd()));
        }
        if(!errors.isEmpty())throw invalid(errors,errors.size());return new ResolvedImport(List.copyOf(result));
    }

    private static void validateTitles(JdbcTemplate jdbc,List<ImportGroup> groups,List<ImportIssue> errors) {
        var titledGroups=groups.stream().filter(group->group.write().title()!=null).toList();
        if(titledGroups.isEmpty())return;

        var arguments=new ArrayList<String>();
        for(var group:titledGroups) {
            arguments.add(group.key());
            arguments.add(group.write().title());
        }
        // Match titles using the same PostgreSQL comparison as the single-book editor.
        String values=String.join(",",Collections.nCopies(titledGroups.size(),"(?,lower(trim(?)))"));
        String sql="""
                with incoming(group_key,title) as (values %s),
                counted as (
                    select group_key,title,count(*) over (partition by title) as occurrences
                    from incoming
                )
                select group_key,occurrences>1 as in_file,
                    exists(select 1 from book_copy where lower(trim(book_copy.title))=counted.title) as in_catalogue
                from counted
                """.formatted(values);
        var groupsByKey=new HashMap<String,ImportGroup>();
        for(var group:titledGroups)groupsByKey.put(group.key(),group);
        jdbc.query(sql, row->{
            var group=groupsByKey.get(row.getString("group_key"));
            for(int sourceRow:group.rows()) {
                if(row.getBoolean("in_file"))
                    errors.add(new ImportIssue(null,sourceRow,"ten_sach","duplicate","Tên sách bị trùng trong file."));
                if(row.getBoolean("in_catalogue"))
                    errors.add(new ImportIssue(null,sourceRow,"ten_sach","duplicate","Tên sách đã tồn tại trong danh mục."));
            }
        },arguments.toArray());
    }

    static BookImportException invalid(List<ImportIssue> issues,int total) {
        return new BookImportException(422,"import_validation_error",issues.subList(0,Math.min(1000,issues.size())),total);
    }
}
