package vn.memay.catalogue;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;
import vn.memay.catalogue.BookDtos.Publication;

@Component
public class BookAccess {
    private final JdbcTemplate jdbc;

    public BookAccess(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void requireWritable(AdminUser actor, Publication state) {
        requireOwner(actor);
    }

    /** A write also checks the account as it is now and keeps it from changing until the write commits. */
    public void requireOwner(AdminUser actor) {
        if (actor.getRole() != AdminUser.Role.OWNER)
            throw new AdminApiException(403, "forbidden");
        boolean writing = TransactionSynchronizationManager.isActualTransactionActive()
                && !TransactionSynchronizationManager.isCurrentTransactionReadOnly();
        // The row lock lasts until the transaction ends, so an import of many books asks once.
        if (!writing || actor.getId() != null && actor.getId().equals(TransactionSynchronizationManager.getResource(this)))
            return;
        if (jdbc.queryForList("select id from admin_user where id=? and active=true and role='OWNER' for share",
                Long.class, actor.getId()).isEmpty())
            throw new AdminApiException(403, "forbidden");
        if (!TransactionSynchronizationManager.hasResource(this)) {
            TransactionSynchronizationManager.bindResource(this, actor.getId());
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void suspend() {
                    TransactionSynchronizationManager.unbindResource(BookAccess.this);
                }

                @Override
                public void resume() {
                    TransactionSynchronizationManager.bindResource(BookAccess.this, actor.getId());
                }

                @Override
                public void afterCompletion(int status) {
                    TransactionSynchronizationManager.unbindResourceIfPossible(BookAccess.this);
                }
            });
        }
    }
}
