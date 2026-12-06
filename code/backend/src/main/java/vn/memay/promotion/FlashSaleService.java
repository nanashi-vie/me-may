package vn.memay.promotion;

import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;
import vn.memay.catalogue.PublicCatalogueService;
import vn.memay.catalogue.PublicCatalogueDtos.Book;

@Service
public class FlashSaleService {
    public record PublicSale(Instant serverNow, Instant endsAt, List<Book> items) {
    }

    private final JdbcTemplate jdbc;
    private final PublicCatalogueService catalogue;

    public FlashSaleService(JdbcTemplate jdbc, PublicCatalogueService catalogue) {
        this.jdbc = jdbc;
        this.catalogue = catalogue;
    }

    @Transactional(readOnly = true)
    public PublicSale active() {
        Instant now = jdbc.queryForObject("select current_timestamp", (r, n) -> r.getTimestamp(1).toInstant());
        // Task 3 rewrites this to the campaign tables; still reads the old singleton row until then.
        var c = jdbc.queryForObject("select enabled,starts_at,ends_at from flash_sale where id=1",
                (r, n) -> new Object[] { r.getBoolean(1), r.getTimestamp(2) == null ? null : r.getTimestamp(2).toInstant(),
                        r.getTimestamp(3) == null ? null : r.getTimestamp(3).toInstant() });
        Instant startsAt = (Instant) c[1], endsAt = (Instant) c[2];
        if (!(Boolean) c[0] || now.isBefore(startsAt) || !now.isBefore(endsAt))
            return new PublicSale(now, null, List.of());
        var slugs = jdbc.queryForList(
                "select l.slug from flash_sale_item f join listing l on l.id=f.listing_id join book_copy b on b.id=l.book_copy_id where l.publication_status='PUBLISHED' and b.availability='AVAILABLE' and f.sale_price_vnd<l.price_min_vnd order by b.id desc",
                String.class);
        return new PublicSale(now, endsAt, slugs.stream().map(catalogue::detail).toList());
    }
}
