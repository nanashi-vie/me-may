package vn.memay.catalogue;

import java.time.Instant;
import java.util.*;
import vn.memay.catalogue.BookDtos.BookWrite;

public final class BookImportDtos {
    private BookImportDtos() {}
    /** numericColumns: V5 columns whose XLSX cell was numeric (so "123.0" may be a float artifact, not text). */
    public record CellRow(String sheet,int row,Map<String,String> cells,List<ImportIssue> issues,int schemaVersion,Set<String> numericColumns) {
        public CellRow(String sheet,int row,Map<String,String> cells,List<ImportIssue> issues,int schemaVersion) { this(sheet,row,cells,issues,schemaVersion,Set.of()); }
        public CellRow(String sheet,int row,Map<String,String> cells) { this(sheet,row,cells,List.of()); }
        public CellRow(String sheet,int row,Map<String,String> cells,List<ImportIssue> issues) {this(sheet,row,cells,issues,1);}
    }
    public record V5Row(String sheet,int row,String bookCode,Long version,Map<String,String> cells) {}
    public record V5Read(List<V5Row> rows,List<ImportIssue> issues) {}
    public record ImportIssue(String sheet,Integer row,String column,String code,String message) {}
    public record ImportGroup(String key,BookWrite write,List<String> collectionSlugs,List<Integer> rows,Long unitPricePerKgVnd) {
        public ImportGroup(String key,BookWrite write,List<String> collectionSlugs,List<Integer> rows) {this(key,write,collectionSlugs,rows,null);}
    }
    /** v5Rows: canonical V5 rows kept for build/commit, never serialized. items: V5 row plan, null for V1–V4. */
    public record ImportDocument(List<ImportGroup> groups,List<ImportIssue> issues,int totalIssues,int rowCount,String fingerprint,int schemaVersion,
                                 @com.fasterxml.jackson.annotation.JsonIgnore List<V5Row> v5Rows,List<V5Item> items) {
        public ImportDocument(List<ImportGroup> groups,List<ImportIssue> issues,int totalIssues,int rowCount,String fingerprint,int schemaVersion){this(groups,issues,totalIssues,rowCount,fingerprint,schemaVersion,null,null);}
        public ImportDocument(List<ImportGroup> groups,List<ImportIssue> issues,int totalIssues,int rowCount,String fingerprint){this(groups,issues,totalIssues,rowCount,fingerprint,1);}
        public boolean valid() { return totalIssues == 0; }
    }
    public enum V5Kind { NEW, UPDATE, UNCHANGED }
    /** before/after are display values (labels), as the owner sees them in Excel. */
    public record V5Change(String column,String before,String after) {}
    public record V5Item(V5Kind kind,int row,String bookId,String bookCode,String title,boolean published,List<V5Change> changes,List<String> warnings) {}
    /** UPDATE row: write carries stored values for unchanged fields (variants unused: stock goes through options). */
    public record PlannedWrite(long id,long version,BookWrite write,BookEntryInput.Options options) {}
    /** NEW row: V4-style group (collection IDs resolved) plus V5 extras (stock, features, box, unit price). */
    public record PlannedCreate(ImportGroup group,BookEntryInput.Options options) {}
    /** Maps are keyed by source row number. */
    public record V5Result(List<V5Item> items,List<ImportIssue> issues,Map<Integer,PlannedWrite> writes,Map<Integer,PlannedCreate> creates) {}
    /** action: CREATE or UPDATE (V5 files update existing books). */
    public record ImportedBook(String groupKey,String id,String bookCode,String title,boolean purged,String action) {
        public ImportedBook(String groupKey,String id,String bookCode,String title,boolean purged) {this(groupKey,id,bookCode,title,purged,"CREATE");}
    }
    public record ImportReceipt(UUID id,String fingerprint,Instant createdAt,List<ImportedBook> books) {}
    public record ImportPreview(ImportDocument document,ImportReceipt receipt) {}
    public record ResolvedImport(List<ImportGroup> groups) {}
    public record CommitResult(ImportReceipt receipt,boolean created) {}
    public record CollectionOption(String slug,String name) {}
    public record ImportOptions(vn.memay.taxonomy.TaxonomyDtos.Taxonomy taxonomy,List<CollectionOption> collections,List<CollectionOption> topics) {
        public ImportOptions(vn.memay.taxonomy.TaxonomyDtos.Taxonomy taxonomy,List<CollectionOption> collections) {
            this(taxonomy,collections,List.of());
        }
    }
}
