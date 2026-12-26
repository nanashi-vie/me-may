package vn.memay.audit;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;
import vn.memay.auth.AdminUser;
import vn.memay.cache.PublicCacheInvalidation;

class AuditServiceCacheTest {
    private final PublicCacheInvalidation cache = mock(PublicCacheInvalidation.class);
    private final AuditService audit = new AuditService(mock(JdbcTemplate.class), new ObjectMapper(),
            Clock.systemUTC(), cache);

    private AdminUser actor() {
        var actor = mock(AdminUser.class);
        when(actor.getId()).thenReturn(1L);
        return actor;
    }

    @ParameterizedTest
    @ValueSource(strings = { "CUSTOMER", "EMPLOYEE", "OWNER_PIN" })
    void changesNoVisitorCanSeeKeepThePublicCache(String type) {
        audit.record(actor(), type, 1, "UPDATE", Map.of(), Map.of(), 1);
        audit.recordAll(actor(), type, "UPDATE", List.of(new AuditService.Change(1, Map.of(), Map.of(), 1)));

        verify(cache, never()).changed();
    }

    @ParameterizedTest
    @ValueSource(strings = { "BOOK", "COMBO", "TOPIC", "FLASH_SALE", "HERO_BANNER", "HOME_FEATURED", "LIVE",
            "A_TYPE_ADDED_LATER" })
    void everyOtherChangeEmptiesThePublicCache(String type) {
        audit.record(actor(), type, 1, "UPDATE", Map.of(), Map.of(), 1);

        verify(cache).changed();
    }
}
