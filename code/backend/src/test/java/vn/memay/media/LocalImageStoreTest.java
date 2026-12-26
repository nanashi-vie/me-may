package vn.memay.media;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import vn.memay.media.ImageTypes.*;

class LocalImageStoreTest {
    @TempDir Path root;

    @Test void stagesAndHashesBytesWithHardLimit() throws Exception {
        var store = new LocalImageStore(root.toRealPath());
        var staged = store.stage(UUID.randomUUID(), new ByteArrayInputStream(new byte[]{97,98,99}));
        assertThat(staged.bytes()).isEqualTo(3);
        assertThat(staged.sha256()).isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assertThat(Files.readAllBytes(root.resolve(staged.key()))).containsExactly(97,98,99);
        assertThatThrownBy(() -> store.stage(UUID.randomUUID(),
                new ByteArrayInputStream(new byte[10 * 1024 * 1024 + 1]))).isInstanceOf(IOException.class);
    }

    @Test void enumeratesOldStagingBeyondTheDeletionBudgetSoPinnedReceiptsCannotHideOrphans() throws Exception {
        var store = new LocalImageStore(root.toRealPath());
        var cutoff = java.time.Instant.now().minusSeconds(60);
        var old = java.nio.file.attribute.FileTime.from(cutoff.minusSeconds(60));
        var staging = Files.createDirectory(root.resolve("staging"));
        for (int i = 0; i < 101; i++)
            Files.setLastModifiedTime(Files.createDirectory(staging.resolve(UUID.randomUUID().toString())), old);
        assertThat(store.stagingBefore(cutoff)).hasSize(101);
    }

    @Test void publishesOnlyTheVerifiedManifest() throws Exception {
        var store = new LocalImageStore(root.toRealPath());
        var media = UUID.randomUUID();
        var generation = UUID.randomUUID();
        var output = Files.createDirectories(root.resolve("staging/" + generation + "/output"));
        byte[] jpeg = ImageValidatorTest.image("jpeg");
        var file = Files.write(output.resolve("320.jpg"), jpeg);
        var key = "derived/" + media + "/" + generation + "/320.jpg";
        String hash = java.util.HexFormat.of().formatHex(
                java.security.MessageDigest.getInstance("SHA-256").digest(jpeg));
        var manifest = new Manifest(media, generation, "v1",
                List.of(new Variant("320", key, "image/jpeg", 1, 1, jpeg.length, hash)));
        var extra = Files.writeString(output.resolve("extra.txt"), "unexpected");
        assertThatThrownBy(() -> store.publish(manifest)).isInstanceOf(IOException.class);
        assertThat(root.resolve(key)).doesNotExist();
        Files.delete(extra);
        store.publish(manifest);
        assertThat(root.resolve(key)).hasBinaryContent(jpeg);
        assertThat(file).doesNotExist();
        assertThatThrownBy(() -> store.publish(manifest)).isInstanceOf(IOException.class);
    }

    @Test void rejectsEscapingAndSymlinkedPaths() throws Exception {
        var store = new LocalImageStore(root.toRealPath());
        var media = UUID.randomUUID();
        var generation = UUID.randomUUID();
        var manifest = new Manifest(media, generation, "v1",
                List.of(new Variant("320", "../outside.jpg", "image/jpeg", 1, 1, 3, "bad")));
        assertThatThrownBy(() -> store.publish(manifest)).isInstanceOf(IOException.class);
        var staging = root.resolve("staging");
        Files.createDirectories(staging);
        var operation = UUID.randomUUID();
        Files.createSymbolicLink(staging.resolve(operation.toString()), root);
        assertThatThrownBy(() -> store.stage(operation, new ByteArrayInputStream(new byte[]{1})))
                .isInstanceOf(IOException.class);
        assertThat(root.resolve("input")).doesNotExist();
    }

    @Test void publishesAndReadsBackALiveClip() throws Exception {
        var store = new LocalImageStore(root.toRealPath());
        var manifest = stagedClip("live-v1", mp4());
        store.publish(manifest);
        for (var variant : manifest.variants())
            assertThat(store.verifiedVariant(manifest.mediaId(), variant)).isEqualTo(root.toRealPath().resolve(variant.key()));
        var changed = manifest.variants().getFirst();
        var bytes = Files.readAllBytes(root.resolve(changed.key()));
        bytes[bytes.length - 1] ^= 1;
        Files.write(root.resolve(changed.key()), bytes);
        assertThatThrownBy(() -> store.verifiedVariant(manifest.mediaId(), changed)).isInstanceOf(IOException.class).hasMessage("Variant corrupt");
    }

    @Test void acceptsAnMp4OnlyInTheLiveRecipe() throws Exception {
        var store = new LocalImageStore(root.toRealPath());
        for (String recipe : List.of("v1", "hero-v1")) {
            var manifest = stagedClip(recipe, mp4());
            assertThatThrownBy(() -> store.publish(manifest)).as(recipe).isInstanceOf(IOException.class)
                    .hasMessage("Unsupported variant type");
            assertThat(root.resolve(manifest.variants().getFirst().key())).doesNotExist();
        }
    }

    @Test void rejectsAnMp4WithoutItsFileTypeBox() throws Exception {
        var store = new LocalImageStore(root.toRealPath());
        byte[] renamed = mp4();
        renamed[4] = 'x';
        for (byte[] video : List.of(renamed, new byte[]{0, 0, 0, 8, 'f', 't', 'y'})) {
            var manifest = stagedClip("live-v1", video);
            assertThatThrownBy(() -> store.publish(manifest)).isInstanceOf(IOException.class)
                    .hasMessage("Variant content type does not match manifest");
        }
    }

    private static byte[] mp4() {
        return new byte[]{0, 0, 0, 16, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm', 0, 0, 2, 0};
    }

    /** Writes a worker output of one video and one poster, and returns its manifest. */
    private Manifest stagedClip(String recipe, byte[] video) throws Exception {
        var media = UUID.randomUUID();
        var generation = UUID.randomUUID();
        var output = Files.createDirectories(root.resolve("staging/" + generation + "/output"));
        var poster = ImageValidatorTest.image("jpeg");
        Files.write(output.resolve("640.mp4"), video);
        Files.write(output.resolve("640.jpg"), poster);
        var prefix = "derived/" + media + "/" + generation + "/640.";
        return new Manifest(media, generation, recipe, List.of(
                new Variant("640", prefix + "mp4", "video/mp4", 360, 640, video.length, sha256(video)),
                new Variant("640", prefix + "jpg", "image/jpeg", 360, 640, poster.length, sha256(poster))));
    }

    private static String sha256(byte[] bytes) throws Exception {
        return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(bytes));
    }
}
