package vn.memay.catalogue;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import vn.memay.catalogue.BookImportDtos.ImportGroup;
import vn.memay.catalogue.BookImportDtos.V5Row;
import tools.jackson.databind.json.JsonMapper;

public final class BookImportFingerprint {
    private BookImportFingerprint() {}
    public static String digest(List<ImportGroup> groups) {
        return digest(groups,1);
    }
    public static String digest(List<ImportGroup> groups,int version) {
        if(version<1 || version>4)throw new IllegalArgumentException("Unknown import schema");
        var canonical=groups.stream().sorted(Comparator.comparing(ImportGroup::key))
                .map(g->version==4?Arrays.asList(g.key(),g.write(),g.collectionSlugs(),g.unitPricePerKgVnd()):List.of(g.key(),g.write(),g.collectionSlugs())).toList();
        return sha256(new JsonMapper().writeValueAsString(List.of(version,canonical)));
    }
    /** V5 identity: row content incl. ma_sach and phien_ban, independent of row order and position. */
    public static String digestV5(List<V5Row> rows) {
        var json=new JsonMapper();
        var canonical=rows.stream().map(r->Arrays.<Object>asList(r.bookCode(),r.version(),r.cells()))
                .sorted(Comparator.<List<Object>,String>comparing(r->(String)r.get(0),Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(json::writeValueAsString)).toList();
        return sha256(json.writeValueAsString(List.of(5,canonical)));
    }
    private static String sha256(String text) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8))); }
        catch(NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    static String semanticContent(ImportGroup group) {
        return new JsonMapper().writeValueAsString(group.unitPricePerKgVnd()==null?List.of(group.write(),group.collectionSlugs()):List.of(group.write(),group.collectionSlugs(),group.unitPricePerKgVnd()));
    }
}
