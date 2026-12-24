package vn.memay.live;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.ObjectMapper;
import vn.memay.live.TikTokLive.Answer;
import static org.assertj.core.api.Assertions.*;
import static org.junit.jupiter.params.provider.Arguments.arguments;
import static vn.memay.live.TikTokLive.Answer.*;

/** Every request goes to a server in this test, never to TikTok. */
class TikTokLiveTest {
    private static final Duration LONG = Duration.ofSeconds(10);
    private static final String ON = room("2");
    private static final int MOST = 256 * 1024;

    private final List<HttpExchange> requests = new CopyOnWriteArrayList<>();
    private ExecutorService threads;
    private HttpServer server;
    private volatile HttpHandler handler;

    @BeforeEach void start() throws IOException {
        threads = Executors.newVirtualThreadPerTaskExecutor();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.setExecutor(threads);
        server.createContext("/", exchange -> {
            requests.add(exchange);
            try (exchange) {
                handler.handle(exchange);
            }
        });
        server.start();
    }

    @AfterEach void stop() {
        server.stop(0);
        threads.shutdownNow();
    }

    static Stream<Arguments> answers() {
        return Stream.of(
                arguments(200, ON, LIVE),
                arguments(200, room("4"), ENDED),
                arguments(200, room("1"), UNKNOWN),
                arguments(200, room("\"4\""), UNKNOWN),
                arguments(200, room("\"2\""), UNKNOWN),
                arguments(200, room("null"), UNKNOWN),
                arguments(200, "{\"data\":{\"liveRoom\":{}}}", UNKNOWN),
                arguments(200, "{\"data\":{},\"status\":4}", UNKNOWN),
                arguments(200, "[]", UNKNOWN),
                arguments(200, "", UNKNOWN),
                arguments(200, "<!DOCTYPE html><title>Verify</title>", UNKNOWN),
                arguments(200, ON + " ".repeat(MOST - ON.length()), LIVE),
                arguments(200, ON + " ".repeat(MOST - ON.length() + 1), UNKNOWN),
                arguments(500, room("4"), UNKNOWN),
                arguments(302, room("4"), UNKNOWN),
                arguments(403, room("4"), REFUSED),
                arguments(429, "", REFUSED));
    }

    @ParameterizedTest(name = "{index}: {0} gives {2}")
    @MethodSource("answers")
    void readsTheRoomStatus(int http, String body, Answer expected) {
        handler = exchange -> {
            exchange.getResponseHeaders().set("Location", "/elsewhere");
            send(exchange, http, body);
        };
        assertThat(tiktok(LONG).ask()).isEqualTo(expected);
        // One question is one request: a redirect is not followed.
        assertThat(requests).hasSize(1);
    }

    @Test void asksAsItself() {
        handler = exchange -> {
            exchange.getResponseHeaders().set("Set-Cookie", "ttwid=fixture; Path=/");
            send(exchange, 200, ON);
        };
        var tiktok = tiktok(LONG);
        for (int i = 0; i < 2; i++) assertThat(tiktok.ask()).isEqualTo(LIVE);
        assertThat(requests).hasSize(2).allSatisfy(request -> {
            assertThat(request.getRequestMethod()).isEqualTo("GET");
            assertThat(request.getRequestURI()).hasToString("/api-live/user/room/?aid=1988&uniqueId=tiemthu&sourceType=54");
            assertThat(request.getRequestHeaders().get("User-Agent")).containsExactly("Mozilla/5.0 (compatible; LiveStatusCheck/1.0)");
            assertThat(request.getRequestHeaders()).doesNotContainKey("Cookie");
        });
    }

    @Test void givesUpOnABodyThatNeverEnds() throws Exception {
        var release = new CountDownLatch(1);
        handler = exchange -> {
            exchange.sendResponseHeaders(200, 0);
            exchange.getResponseBody().write(ON.getBytes(StandardCharsets.UTF_8));
            exchange.getResponseBody().flush();
            hold(release);
        };
        long asked = System.nanoTime();
        assertThat(tiktok(Duration.ofMillis(300)).ask()).isEqualTo(UNKNOWN);
        assertThat(Duration.ofNanos(System.nanoTime() - asked)).isLessThan(Duration.ofSeconds(2));
        assertThat(requests).hasSize(1);
        release.countDown();
    }

    /** The time limit is far away here: only the size limit can end this read. */
    @Test void hangsUpOnABodyThatIsTooLong() throws Exception {
        var hungUp = new CountDownLatch(1);
        handler = exchange -> {
            exchange.sendResponseHeaders(200, 0);
            byte[] spaces = " ".repeat(8192).getBytes(StandardCharsets.UTF_8);
            try {
                while (true) exchange.getResponseBody().write(spaces);
            } catch (IOException e) {
                hungUp.countDown();
                throw e;
            }
        };
        long asked = System.nanoTime();
        assertThat(tiktok(LONG).ask()).isEqualTo(UNKNOWN);
        assertThat(Duration.ofNanos(System.nanoTime() - asked)).isLessThan(Duration.ofSeconds(5));
        assertThat(hungUp.await(5, TimeUnit.SECONDS)).isTrue();
    }

    @Test void aDeadNetworkIsNoAnswer() {
        var tiktok = tiktok(LONG);
        server.stop(0);
        assertThat(tiktok.ask()).isEqualTo(UNKNOWN);
    }

    @Test void isOffWithoutAUser() {
        var json = new ObjectMapper();
        assertThat(new TikTokLive("", json).enabled()).isFalse();
        assertThat(new TikTokLive("tiem.thu_1", json).enabled()).isTrue();
        for (String user : List.of("a/b?", "a", "a".repeat(25), "tiemthu&aid=1", "tiệm"))
            assertThatThrownBy(() -> new TikTokLive(user, json)).as(user).isInstanceOf(IllegalArgumentException.class);
    }

    private TikTokLive tiktok(Duration limit) {
        return new TikTokLive(URI.create("http://127.0.0.1:" + server.getAddress().getPort()), limit, "tiemthu", new ObjectMapper());
    }

    private static String room(String status) {
        return "{\"data\":{\"liveRoom\":{\"status\":" + status + "}}}";
    }

    private static void send(HttpExchange exchange, int http, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(http, bytes.length == 0 ? -1 : bytes.length);
        exchange.getResponseBody().write(bytes);
    }

    private static void hold(CountDownLatch release) {
        try {
            release.await(LONG.toSeconds(), TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
