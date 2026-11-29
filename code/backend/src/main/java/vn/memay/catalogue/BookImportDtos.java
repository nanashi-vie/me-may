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
    public record ImportDocument(List<ImportGroup> groups,List<ImportIssue> issues,int totalIssues,int rowCount,String fingerprint,int schemaVersion) {
        public ImportDocument(List<ImportGroup> groups,List<ImportIssue> issues,int totalIssues,int rowCount,String fingerprint){this(groups,issues,totalIssues,rowCount,fingerprint,1);}
        public boolean valid() { return totalIssues == 0; }
    }
    public record ImportedBook(String groupKey,String id,String bookCode,String title,boolean purged) {}
    public record ImportReceipt(UUID id,String fingerprint,Instant createdAt,List<ImportedBook> books) {}
    public record ImportPreview(ImportDocument document,ImportReceipt receipt) {}
    public record ResolvedImport(List<ImportGroup> groups) {}
    public record CommitResult(ImportReceipt receipt,boolean created) {}
    public record CollectionOption(String slug,String name) {}
    public record ImportOptions(vn.memay.taxonomy.TaxonomyDtos.Taxonomy taxonomy,List<CollectionOption> collections) {}
}
