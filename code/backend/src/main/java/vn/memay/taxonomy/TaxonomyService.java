package vn.memay.taxonomy;

import org.springframework.stereotype.Service;
import java.util.*;
import vn.memay.taxonomy.TaxonomyDtos.*;
import vn.memay.catalogue.BookValidation;

@Service
public class TaxonomyService {
    @org.springframework.beans.factory.annotation.Autowired private org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final CategoryRepository categories;

    public TaxonomyService(CategoryRepository categories) {
        this.categories = categories;
    }

    public Taxonomy get() {
        var all = categories.findAllByOrderBySortOrderAsc();
        return new Taxonomy(categoryOptions(all.stream().filter(c -> !c.orderOnly)),
                options(BookValidation.AGES, List.of("0–3", "4–6", "7–9", "10+")),
                options(List.of("PAPERBACK", "HARDCOVER"), List.of("Paperback", "Hardcover")),
                options(BookValidation.LEVELS, List.of("Starters · Pre A1", "Movers · A1", "Flyers / Key · A2",
                        "Preliminary · B1", "First · B2", "Advanced · C1", "Proficiency · C2")),
                jdbc.query("select code,label,sort_order from book_feature where active order by sort_order,code",
                    (r,n)->new Option(r.getString(1),r.getString(2),r.getInt(3))),
                jdbc.query("""
                        select t.slug, t.name, t.sort_order
                        from topic t
                        where t.active
                          and exists(
                              select 1 from listing_topic lt
                              join listing l on l.id = lt.listing_id
                              join book_copy b on b.id = l.book_copy_id
                              where lt.topic_id = t.id and l.publication_status = 'PUBLISHED' and b.deleted_at is null
                          )
                        order by t.sort_order, t.name, t.id
                        """, (r, n) -> new Option(r.getString(1), r.getString(2), r.getInt(3))),
                categoryOptions(all.stream()));
    }

    private static List<Option> categoryOptions(java.util.stream.Stream<Category> rows) {
        return rows.map(c -> new Option(c.code, c.name, c.sortOrder)).toList();
    }

    /** Public filter options: reading levels and features appear once a published book uses them. */
    public Taxonomy forCustomers() {
        Taxonomy all = get();
        String published = " where l.publication_status = 'PUBLISHED' and b.deleted_at is null";
        List<String> levels = jdbc.queryForList("select distinct l.reading_level from listing l join book_copy b on b.id = l.book_copy_id"
                + published + " and l.reading_level is not null", String.class);
        List<String> features = jdbc.queryForList("select distinct lf.feature_code from listing_feature lf join listing l on l.id = lf.listing_id join book_copy b on b.id = l.book_copy_id"
                + published, String.class);
        return new Taxonomy(all.categories(), all.ageGroups(), all.bindings(),
                all.readingLevels().stream().filter(o -> levels.contains(o.code())).toList(),
                all.features().stream().filter(o -> features.contains(o.code())).toList(), all.topics());
    }

    private List<Option> options(List<String> codes, List<String> labels) {
        var items = new ArrayList<Option>();
        for (int i = 0; i < codes.size(); i++)
            items.add(new Option(codes.get(i), labels.get(i), i));
        return items;
    }
}
