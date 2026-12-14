package vn.memay.catalogue;

import java.util.Locale;
import vn.memay.taxonomy.TopicService;

/** Public book path segment: readable title first, the immutable book code last (BOOK-URL-01). */
public final class BookUrls {
    private static final int MAX_TITLE = 80;

    private BookUrls() {
    }

    public static String slug(String title, String bookCode) {
        String code = bookCode.toLowerCase(Locale.ROOT);
        String name = TopicService.slugify(title);
        if (name.length() > MAX_TITLE) name = name.substring(0, MAX_TITLE).replaceAll("-+$", "");
        return name.isEmpty() ? code : name + "-" + code;
    }
}
