package vn.memay.order;

import com.zaxxer.hikari.HikariDataSource;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import vn.memay.media.UploadLimiter;
import vn.memay.order.BillAmountReader.Result;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.AdminHttpClient.Part;
import vn.memay.support.OrderTestSupport;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static vn.memay.order.BillAmountReader.Status.*;
import static vn.memay.support.AdminHttpClient.tree;

class BillAmountApiTest extends OrderTestSupport {
    private static final String PATH = "/api/v1/admin/orders/payment-proofs/amount";
    @MockitoBean BillAmountReader reader;
    @Autowired UploadLimiter limiter;
    @Autowired DataSource dataSource;
    @Value("${local.server.port}") int port;
    private AdminHttpClient api;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
        when(reader.read(any(), any())).thenReturn(new Result(READ, 250000L));
    }

    private static HttpResponse<String> ask(AdminHttpClient client, byte[] image, boolean csrf) throws Exception {
        return client.parts(PATH, List.of(new Part("proof", "bill.png", "image/png", image)), csrf);
    }

    @Test void returnsWhatTheReaderSaw() throws Exception {
        long files = proofFiles();
        var r = ask(api, PNG, true);
        assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
        assertThat(r.body()).isEqualTo("{\"status\":\"READ\",\"amount\":250000}");
        var image = ArgumentCaptor.forClass(byte[].class);
        verify(reader).read(image.capture(), eq("image/png"));
        assertThat(image.getValue()).isEqualTo(PNG);
        assertThat(proofFiles()).as("nothing is stored").isEqualTo(files);
        assertThat(jdbc.queryForObject("select count(*) from order_payments", Long.class)).isZero();
    }

    /** The type comes from the image itself, not from what the browser calls it. */
    @Test void saysJpegForAJpeg() throws Exception {
        assertThat(ask(api, image("jpg", 4, 4), true).statusCode()).isEqualTo(200);
        verify(reader).read(any(), eq("image/jpeg"));
    }

    @Test void leavesTheAmountOutOtherwise() throws Exception {
        for (var status : List.of(UNREADABLE, LIMIT, UNAVAILABLE, OFF)) {
            when(reader.read(any(), any())).thenReturn(new Result(status, null));
            var r = ask(api, PNG, true);
            assertThat(r.statusCode()).isEqualTo(200);
            assertThat(r.body()).isEqualTo("{\"status\":\"" + status + "\"}");
        }
    }

    @Test void onlyTheOwnerMayAsk() throws Exception {
        var staff = new AdminHttpClient(port);
        staff.login("staff@catalogue.test");
        assertThat(ask(staff, PNG, true).statusCode()).isEqualTo(403);
        assertThat(ask(new AdminHttpClient(port), PNG, true).statusCode()).isEqualTo(401);
        assertThat(ask(api, PNG, false).statusCode()).isEqualTo(403);
        verifyNoInteractions(reader);
    }

    @Test void refusesWhatIsNotAnImage() throws Exception {
        assertThat(ask(api, "GIF89a".getBytes(StandardCharsets.UTF_8), true).statusCode()).isEqualTo(415);
        assertThat(ask(api, image("png", 5001, 5000), true).statusCode()).isEqualTo(413);
        assertThat(api.parts(PATH, List.of(new Part("other", "bill.png", "image/png", PNG)), true).statusCode()).isEqualTo(400);
        verifyNoInteractions(reader);
    }

    @Test void waitsForAFreeUploadSlot() throws Exception {
        var held = new ArrayList<UploadLimiter.Lease>();
        try {
            for (int i = 0; i < 8; i++) held.add(limiter.acquire(-1));
            var r = ask(api, PNG, true);
            assertThat(r.statusCode()).as(r.body()).isEqualTo(429);
            assertThat(tree(r).path("error").asString()).isEqualTo("upload_limit");
            verifyNoInteractions(reader);
        } finally {
            held.forEach(UploadLimiter.Lease::close);
        }
        // A finished reading gives its slot back.
        for (int i = 0; i < 9; i++) assertThat(ask(api, PNG, true).statusCode()).isEqualTo(200);
    }

    /** The pool has five connections, and a model may take ten seconds. */
    @Test void holdsNoConnectionWhileTheModelThinks() throws Exception {
        var asked = new CountDownLatch(1);
        var answer = new CountDownLatch(1);
        when(reader.read(any(), any())).thenAnswer(call -> {
            asked.countDown();
            answer.await(10, TimeUnit.SECONDS);
            return new Result(READ, 250000L);
        });
        var response = CompletableFuture.supplyAsync(() -> {
            try {
                return ask(api, PNG, true);
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        });
        try {
            assertThat(asked.await(5, TimeUnit.SECONDS)).isTrue();
            var pool = dataSource.unwrap(HikariDataSource.class).getHikariPoolMXBean();
            // Other work of the backend may hold one for a moment; this request must not hold one all the time.
            long end = System.nanoTime() + Duration.ofSeconds(2).toNanos();
            while (pool.getActiveConnections() > 0 && System.nanoTime() < end) Thread.sleep(20);
            assertThat(pool.getActiveConnections()).isZero();
            assertThat(response).isNotDone();
        } finally {
            answer.countDown();
        }
        assertThat(response.get(5, TimeUnit.SECONDS).statusCode()).isEqualTo(200);
    }

    private static byte[] image(String format, int width, int height) throws Exception {
        var out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_BYTE_GRAY), format, out);
        return out.toByteArray();
    }
}
