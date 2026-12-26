package vn.memay.catalogue;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.memay.common.AdminApiException;
import vn.memay.support.CatalogueTestSupport;

import static org.assertj.core.api.Assertions.*;

/** {@code owner} is read before the account changes, as in a request that is already under way. */
class BookAccessTest extends CatalogueTestSupport {
    @Autowired BookAccess access;
    @Autowired PlatformTransactionManager transactions;

    @Test
    void aWriteChecksTheAccountAgain() {
        jdbc.update("update admin_user set role='STAFF' where id=?", owner.getId());
        assertThatThrownBy(() -> new TransactionTemplate(transactions).executeWithoutResult(t -> access.requireOwner(owner)))
                .isInstanceOfSatisfying(AdminApiException.class, e -> assertThat(e.status).isEqualTo(403));
    }

    @Test
    void aReadOnlyTransactionTakesNoLock() {
        var readOnly = new TransactionTemplate(transactions);
        readOnly.setReadOnly(true);
        assertThatCode(() -> readOnly.executeWithoutResult(t -> access.requireOwner(owner))).doesNotThrowAnyException();
    }
}
