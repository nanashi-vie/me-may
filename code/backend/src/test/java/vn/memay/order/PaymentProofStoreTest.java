package vn.memay.order;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import vn.memay.media.ImageValidator;
import static org.assertj.core.api.Assertions.*;

class PaymentProofStoreTest {
    @TempDir Path root;

    @BeforeEach void begin() {
        TransactionSynchronizationManager.initSynchronization();
    }

    @AfterEach void end() {
        TransactionSynchronizationManager.clearSynchronization();
    }

    private Path storedThen(int status) throws Exception {
        var out = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB), "png", out);
        var store = new PaymentProofStore(root.toString(), new ImageValidator());
        var proof = store.storeInTransaction(out.toByteArray());
        var file = root.toRealPath().resolve("private/payment-proofs").resolve(proof.key());
        assertThat(file).exists();
        TransactionSynchronizationManager.getSynchronizations().getFirst().afterCompletion(status);
        return file;
    }

    @Test void rollbackRemovesTheReceipt() throws Exception {
        assertThat(storedThen(TransactionSynchronization.STATUS_ROLLED_BACK)).doesNotExist();
    }

    @Test void commitKeepsTheReceipt() throws Exception {
        assertThat(storedThen(TransactionSynchronization.STATUS_COMMITTED)).exists();
    }

    /** The payment row may be saved: only the sweep, which reads the table, can tell. */
    @Test void unknownOutcomeKeepsTheReceipt() throws Exception {
        assertThat(storedThen(TransactionSynchronization.STATUS_UNKNOWN)).exists();
    }
}
