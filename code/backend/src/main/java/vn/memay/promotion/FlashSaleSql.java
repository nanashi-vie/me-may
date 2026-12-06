package vn.memay.promotion;

/** SQL fragment: the campaign running now (at most one, non-overlap is a DB constraint). Requires alias {@code l} = listing. */
public final class FlashSaleSql {
    public static final String RUNNING_JOIN = " left join lateral (select c.id campaign_id, c.name campaign_name, c.ends_at, ci.sale_price_vnd "
            + "from flash_sale_campaign c join flash_sale_campaign_item ci on ci.campaign_id=c.id "
            + "where ci.listing_id=l.id and c.starts_at<=current_timestamp and c.ends_at>current_timestamp) fs on true ";

    /** The campaign price applies: requires aliases {@code b} = book_copy, {@code l} = listing, {@code fs} = RUNNING_JOIN. */
    public static final String SALE = "(fs.sale_price_vnd is not null and l.publication_status='PUBLISHED' and b.availability='AVAILABLE' and fs.sale_price_vnd<l.price_min_vnd)";

    private FlashSaleSql() {
    }
}
