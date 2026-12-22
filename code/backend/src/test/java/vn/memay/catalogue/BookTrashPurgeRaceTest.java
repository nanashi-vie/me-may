package vn.memay.catalogue;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.audit.AuditService;

/** The scheduled purge read its candidates before a book joined a combo or order: that book waits, the rest go. */
class BookTrashPurgeRaceTest {
    @Test void bookThatJoinedAComboOrOrderAfterSelectionIsSkipped() {
        var jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForList(anyString(), eq(Long.class), any(Object[].class))).thenReturn(List.of(1L, 2L, 3L));
        when(jdbc.queryForObject(contains("from order_items"), eq(Boolean.class), any(Object[].class)))
                .thenAnswer(i -> i.getArgument(2).equals(3L));
        when(jdbc.queryForObject(contains("from combo_item"), eq(Boolean.class), any(Object[].class)))
                .thenAnswer(i -> i.getArgument(2).equals(1L));
        new BookTrashService(jdbc, Clock.systemUTC(), mock(BookAccess.class), mock(AuditService.class))
                .purgeExpired(Instant.now());
        verify(jdbc).update("delete from book_copy where id=?", 2L);
        verify(jdbc, never()).update("delete from book_copy where id=?", 1L);
        verify(jdbc, never()).update("delete from book_copy where id=?", 3L);
    }
}
