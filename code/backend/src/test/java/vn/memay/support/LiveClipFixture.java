package vn.memay.support;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;
import vn.memay.media.ImageTypes.JobLease;
import vn.memay.media.ImageTypes.Manifest;
import static org.assertj.core.api.Assertions.assertThat;
import static vn.memay.support.AdminHttpClient.*;

/** A short real clip, and the real image worker to process it. Needs ffmpeg and node; logs go to the given temp folder. */
public final class LiveClipFixture {
    private static final String ENCODE = "import {runJob} from './src/index.mjs'; const j=JSON.parse(process.argv[2]);"
            + " await runJob({complete:async(_,m)=>process.stdout.write(JSON.stringify(m)),fail:async(_,c)=>{throw Error(c)}},process.argv[1],j);";

    private LiveClipFixture() {}

    public static byte[] record(Path temp) throws Exception {
        Path file = temp.resolve("clip.mp4");
        run(temp, temp, "ffmpeg", "-nostdin", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=180x320:rate=10:duration=5",
                "-c:v", "libx264", "-pix_fmt", "yuv420p", file.toString());
        return Files.readAllBytes(file);
    }

    public static Manifest encode(Path mediaRoot, JobLease lease, Path temp) throws Exception {
        assertThat(lease.recipeVersion()).isEqualTo("live-v1");
        String output = run(temp, Path.of("../image-worker"), "node", "--input-type=module", "-e", ENCODE, mediaRoot.toRealPath().toString(), json(lease));
        return JSON.readValue(output, Manifest.class);
    }

    private static String run(Path temp, Path directory, String... command) throws Exception {
        Path out = Files.createTempFile(temp, "out-", ".log");
        Path err = Files.createTempFile(temp, "err-", ".log");
        var process = new ProcessBuilder(command).directory(directory.toFile())
                .redirectOutput(out.toFile()).redirectError(err.toFile()).start();
        boolean finished = process.waitFor(210, TimeUnit.SECONDS);
        if (!finished) process.destroyForcibly().waitFor();
        assertThat(finished).as("%s timed out: %s", command[0], Files.readString(err)).isTrue();
        assertThat(process.exitValue()).as("%s failed: %s", command[0], Files.readString(err)).isZero();
        return Files.readString(out);
    }
}
