package vn.memay.live;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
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
import java.util.concurrent.locks.LockSupport;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.slf4j.LoggerFactory;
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
    private static final String NO_STATUS = "no usable status in the answer";

    private final Logger logger = (Logger) LoggerFactory.getLogger(TikTokLive.class);
    private final ListAppender<ILoggingEvent> logged = new ListAppender<>();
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
        logged.start();
        logger.addAppender(logged);
    }

    @AfterEach void stop() {
        logger.detachAppender(logged);
        server.stop(0);
        threads.shutdownNow();
    }

    static Stream<Arguments> answers() {
        return Stream.of(
                arguments(200, ON, LIVE, null),
                arguments(200, room("4"), ENDED, null),
                arguments(200, room("1"), UNKNOWN, NO_STATUS),
                arguments(200, room("\"4\""), UNKNOWN, NO_STATUS),
                arguments(200, room("\"2\""), UNKNOWN, NO_STATUS),
                arguments(200, room("null"), UNKNOWN, NO_STATUS),
                arguments(200, "{\"data\":{\"liveRoom\":{}}}", UNKNOWN, NO_STATUS),
                arguments(200, "{\"data\":{},\"status\":4}", UNKNOWN, NO_STATUS),
                arguments(200, "[]", UNKNOWN, NO_STATUS),
                arguments(200, "", UNKNOWN, NO_STATUS),
                arguments(200, "<!DOCTYPE html><title>Verify</title>", UNKNOWN, NO_STATUS),
                arguments(200, ON + " ".repeat(MOST - ON.length()), LIVE, null),
                arguments(200, ON + " ".repeat(MOST - ON.length() + 1), UNKNOWN, "answer too large"),
                arguments(500, room("4"), UNKNOWN, "HTTP 500"),
                arguments(302, room("4"), UNKNOWN, "HTTP 302"),
                arguments(403, room("4"), REFUSED, "HTTP 403"),
                arguments(429, "", REFUSED, "HTTP 429"));
    }

    @ParameterizedTest(name = "{index}: {0} gives {2}, {3}")
    @MethodSource("answers")
    void readsTheRoomStatus(int http, String body, Answer expected, String reason) {
        handler = exchange -> {
            exchange.getResponseHeaders().set("Location", "/elsewhere");
            send(exchange, http, body);
        };
        assertThat(tiktok(LONG).ask()).isEqualTo(expected);
        // One question is one request: a redirect is not followed.
        assertThat(requests).hasSize(1);
        if (reason == null) assertThat(logged.list).isEmpty();
        else logs(Level.WARN, "TikTok's answer is " + expected + ": " + reason);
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

    /** The body trickles, far from the size limit: only the time limit can end this read, and it must also drop the connection. */
    @Test void givesUpOnABodyThatNeverEnds() throws Exception {
        var hungUp = new CountDownLatch(1);
        handler = exchange -> {
            exchange.sendResponseHeaders(200, 0);
            exchange.getResponseBody().write(ON.getBytes(StandardCharsets.UTF_8));
            writeUntil(hungUp, exchange, 1, Duration.ofMillis(20));
        };
        long asked = System.nanoTime();
        assertThat(tiktok(Duration.ofMillis(300)).ask()).isEqualTo(UNKNOWN);
        assertThat(Duration.ofNanos(System.nanoTime() - asked)).isLessThan(Duration.ofSeconds(2));
        assertThat(hungUp.await(2, TimeUnit.SECONDS)).as("the connection is dropped").isTrue();
        assertThat(requests).hasSize(1);
        logs(Level.WARN, "TikTok's answer is UNKNOWN: TimeoutException");
    }

    /** The time limit is far away here: only the size limit can end this read. */
    @Test void hangsUpOnABodyThatIsTooLong() throws Exception {
        var hungUp = new CountDownLatch(1);
        handler = exchange -> {
            exchange.sendResponseHeaders(200, 0);
            writeUntil(hungUp, exchange, 8192, Duration.ZERO);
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
        logs(Level.WARN, "TikTok's answer is UNKNOWN: ConnectException");
    }

    @Test void isOffWithoutAUser() {
        assertThat(new TikTokLive("", new ObjectMapper()).enabled()).isFalse();
        assertThat(new TikTokLive("tiem.thu_1", new ObjectMapper()).enabled()).isTrue();
        assertThat(logged.list).isEmpty();
    }

    /** A typo in an optional setting must not stop the backend. The line does not repeat the value. */
    @ParameterizedTest
    @ValueSource(strings = { "a/b?", "@tiemthu", "tiem thu", " ", "a", "aaaaaaaaaaaaaaaaaaaaaaaaa", "tiemthu&aid=1", "tiệm" })
    void aMistypedUserIsOffAndSaysSo(String user) {
        assertThat(new TikTokLive(user, new ObjectMapper()).enabled()).isFalse();
        logs(Level.ERROR, "MEMAY_LIVE_TIKTOK_USER must be a TikTok user name without the @: TikTok will not be asked");
    }

    /** One line for one question. */
    private void logs(Level level, String line) {
        assertThat(logged.list).singleElement().satisfies(event -> {
            assertThat(event.getLevel()).isEqualTo(level);
            assertThat(event.getFormattedMessage()).isEqualTo(line);
            assertThat(event.getThrowableProxy()).isNull();
        });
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

    /** Keeps writing until the client hangs up. */
    private static void writeUntil(CountDownLatch hungUp, HttpExchange exchange, int bytes, Duration pause) throws IOException {
        byte[] spaces = " ".repeat(bytes).getBytes(StandardCharsets.UTF_8);
        try {
            while (true) {
                exchange.getResponseBody().write(spaces);
                exchange.getResponseBody().flush();
                LockSupport.parkNanos(pause.toNanos());
            }
        } catch (IOException e) {
            hungUp.countDown();
            throw e;
        }
    }
}
