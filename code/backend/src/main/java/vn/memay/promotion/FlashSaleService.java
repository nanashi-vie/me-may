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
    public record PublicSale(Instant serverNow, Instant endsAt, List<Book> items, Upcoming upcoming) {
    }

    public record Upcoming(String name, Instant startsAt) {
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
        var running = jdbc.query("select id,ends_at from flash_sale_campaign where starts_at<=current_timestamp and ends_at>current_timestamp",
                (r, n) -> new Object[] { r.getLong(1), r.getTimestamp(2).toInstant() }).stream().findFirst().orElse(null);
        Instant endsAt = running == null ? null : (Instant) running[1];
        var next = jdbc.query("select name,starts_at from flash_sale_campaign where starts_at>current_timestamp order by starts_at limit 1",
                (r, n) -> new Upcoming(r.getString(1), r.getTimestamp(2).toInstant())).stream().findFirst().orElse(null);
        Upcoming upcoming = next != null && (endsAt == null || next.startsAt().equals(endsAt)) ? next : null;
        if (running == null)
            return new PublicSale(now, null, List.of(), upcoming);
        var slugs = jdbc.queryForList(
                "select l.slug from flash_sale_campaign_item ci join listing l on l.id=ci.listing_id join book_copy b on b.id=l.book_copy_id where ci.campaign_id=? and l.publication_status='PUBLISHED' and b.availability='AVAILABLE' and ci.sale_price_vnd<l.price_min_vnd order by ci.position",
                String.class, running[0]);
        return new PublicSale(now, endsAt, slugs.stream().map(catalogue::detail).toList(), upcoming);
    }
}
