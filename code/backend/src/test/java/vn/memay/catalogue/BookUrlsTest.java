package vn.memay.catalogue;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class BookUrlsTest {
    @Test void titleThenLowercaseCode() {
        assertThat(BookUrls.slug("365 STORIES AND RHYMES FOR GIRLS", "MM-000767"))
                .isEqualTo("365-stories-and-rhymes-for-girls-mm-000767");
    }
    @Test void vietnameseMarksAndDBecomeAscii() {
        assertThat(BookUrls.slug("Đường về nhà", "MM-000001")).isEqualTo("duong-ve-nha-mm-000001");
    }
    @Test void emptyOrSymbolOnlyTitleKeepsOnlyCode() {
        assertThat(BookUrls.slug("!!! 🐻", "MM-000002")).isEqualTo("mm-000002");
        assertThat(BookUrls.slug(null, "MM-000003")).isEqualTo("mm-000003");
    }
    @Test void longTitleIsCutCleanly() {
        String slug = BookUrls.slug("a b ".repeat(100), "MM-000004");
        String title = slug.substring(0, slug.length() - "-mm-000004".length());
        assertThat(title.length()).isLessThanOrEqualTo(80);
        assertThat(title).doesNotEndWith("-").doesNotContain("--");
        assertThat(slug).endsWith("-mm-000004");
    }
}
