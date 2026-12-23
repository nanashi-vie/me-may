package vn.memay.catalogue;

import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.*;
import vn.memay.catalogue.BookDtos.*;
import vn.memay.support.*;
import static org.assertj.core.api.Assertions.*;

/** Books published before weight and binding were required: their other fields and their stock stay editable. */
class BookLegacyPublishedTest extends CatalogueTestSupport {
    @Autowired BookStockService stock;
    @Autowired BookStatusService status;
    private long id;

    @BeforeEach void legacyBook() {
        id = Long.parseLong(ready().id());
        jdbc.update("update book_copy set weight_g=null,binding=null where id=?", id);
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=now() where book_copy_id=?", id);
    }

    private BookDetail current() {
        return queries.detail(id, owner);
    }

    private BookDetail save(String category, String binding, Long weight, long stock) {
        var b = current();
        return commands.update(id, b.version(), owner, new BookWrite(b.title(), b.isbn(), b.publisher(), b.author(), b.language(), binding,
                b.conditionGrade(), b.conditionNote(), b.priceMinVnd(), b.priceMaxVnd(), weight, b.description(), category, b.ageGroups(),
                b.readingLevel(), b.readingVideoUrl(), b.collectionIds(),
                b.variants().stream().map(v -> new VariantWrite(v.id(), v.name(), stock)).toList()));
    }

    @Test void returnsTheStockAfterAMistakenSoldOut() {
        stock.soldOut(List.of(new vn.memay.common.VersionedItem(Long.toString(id), current().version())), owner);

        var saved = save("PICTURE_BOOK", null, null, 2);

        assertThat(saved.totalStock()).isEqualTo(2);
        assertThat(saved.availability()).isEqualTo(Availability.AVAILABLE);
        assertThat(saved.publication()).isEqualTo(Publication.PUBLISHED);
        assertThat(saved.weightG()).isNull();
        assertThat(saved.binding()).isNull();
    }

    @Test void neverLosesAValueItAlreadyHas() {
        save("PICTURE_BOOK", "PAPERBACK", 300L, 1);

        assertThatThrownBy(() -> save("PICTURE_BOOK", "PAPERBACK", null, 1)).hasMessageContaining("weightG");
        assertThatThrownBy(() -> save("PICTURE_BOOK", null, 300L, 1)).hasMessageContaining("binding");
        assertThat(current().weightG()).isEqualTo(300);
    }

    @Test void aNewCategoryStillNeedsItsBinding() {
        assertThatThrownBy(() -> save("HISTORY", null, null, 1)).hasMessageContaining("binding");
    }

    @Test void publishingAgainStillNeedsBoth() {
        var hidden = status.publication(id, current().version(), owner, Publication.ARCHIVED, false);

        assertThatThrownBy(() -> status.publication(id, hidden.version(), owner, Publication.PUBLISHED, true)).hasMessageContaining("weightG");
    }
}
