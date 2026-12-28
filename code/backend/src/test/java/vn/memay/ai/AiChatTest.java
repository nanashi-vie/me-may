package vn.memay.ai;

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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.*;

/** Every request goes to a server in this test, never to a model. */
class AiChatTest {
    private static final Duration LONG = Duration.ofSeconds(10);
    private static final int MOST = 256 * 1024;

    private final ObjectMapper json = new ObjectMapper();
    private final JsonNode question = json.readTree("{\"model\":\"m\",\"messages\":[{\"role\":\"user\",\"content\":\"số tiền\"}]}");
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

    @Test void sendsTheKeyAndTheJson() {
        var sent = new CopyOnWriteArrayList<JsonNode>();
        handler = exchange -> {
            sent.add(json.readTree(exchange.getRequestBody().readAllBytes()));
            send(exchange, 200, "{\"choices\":[]}");
        };
        assertThat(ask("k", LONG)).isEqualTo(new AiChat.Reply(200, json.readTree("{\"choices\":[]}"), null));
        assertThat(sent).containsExactly(question);
        assertThat(requests).singleElement().satisfies(request -> {
            assertThat(request.getRequestMethod()).isEqualTo("POST");
            assertThat(request.getRequestURI()).hasToString("/v1/chat/completions");
            assertThat(request.getRequestHeaders().get("Authorization")).containsExactly("Bearer k");
            assertThat(request.getRequestHeaders().get("Content-Type")).containsExactly("application/json");
        });
    }

    @ParameterizedTest
    @ValueSource(ints = { 400, 402, 403, 429, 500 })
    void keepsTheCodeOfARefusal(int code) {
        handler = exchange -> send(exchange, code, "{\"error\":{\"message\":\"no\"}}");
        assertThat(ask("k", LONG)).isEqualTo(new AiChat.Reply(code, null, "HTTP " + code));
    }

    /** The key must not travel on to another address. */
    @Test void doesNotFollowARedirect() {
        handler = exchange -> {
            exchange.getResponseHeaders().set("Location", "/elsewhere");
            send(exchange, 302, "");
        };
        assertThat(ask("k", LONG)).isEqualTo(new AiChat.Reply(302, null, "HTTP 302"));
        assertThat(requests).hasSize(1);
    }

    /** The body trickles, far from the size limit: only the time limit can end this read, and it must also drop the connection. */
    @Test void stopsAtTheLimitEvenWhenTheBodyTrickles() throws Exception {
        var hungUp = new CountDownLatch(1);
        handler = exchange -> {
            exchange.sendResponseHeaders(200, 0);
            try {
                while (true) {
                    exchange.getResponseBody().write(' ');
                    exchange.getResponseBody().flush();
                    Thread.sleep(20);
                }
            } catch (IOException | InterruptedException e) {
                hungUp.countDown();
            }
        };
        long asked = System.nanoTime();
        assertThat(ask("k", Duration.ofMillis(300))).isEqualTo(new AiChat.Reply(0, null, "TimeoutException"));
        assertThat(Duration.ofNanos(System.nanoTime() - asked)).isLessThan(Duration.ofSeconds(2));
        assertThat(hungUp.await(2, TimeUnit.SECONDS)).as("the connection is dropped").isTrue();
    }

    @Test void refusesAnAnswerOver256Kb() {
        handler = exchange -> send(exchange, 200, "{}" + " ".repeat(MOST - 1));
        assertThat(ask("k", LONG)).isEqualTo(new AiChat.Reply(200, null, "answer too large"));
        handler = exchange -> send(exchange, 200, "{}" + " ".repeat(MOST - 2));
        assertThat(ask("k", LONG).body()).isEqualTo(json.readTree("{}"));
    }

    @ParameterizedTest
    @ValueSource(strings = { "<html>", "", "{\"choices\":" })
    void saysWhenTheAnswerIsNotJson(String body) {
        handler = exchange -> send(exchange, 200, body);
        assertThat(ask("k", LONG)).isEqualTo(new AiChat.Reply(200, null, "not JSON"));
    }

    @Test void aKeyThatCannotBeSentIsAFailure() {
        assertThat(ask("a\nb", LONG)).isEqualTo(new AiChat.Reply(0, null, "IllegalArgumentException"));
        assertThat(requests).isEmpty();
    }

    @Test void aDeadNetworkIsAFailure() {
        var url = url();
        server.stop(0);
        assertThat(new AiChat(json).post(url, "k", question, LONG)).isEqualTo(new AiChat.Reply(0, null, "ConnectException"));
    }

    @Test void anInterruptedCallerStaysInterrupted() {
        handler = exchange -> send(exchange, 200, "{}");
        Thread.currentThread().interrupt();
        assertThat(ask("k", LONG)).isEqualTo(new AiChat.Reply(0, null, "InterruptedException"));
        assertThat(Thread.interrupted()).isTrue();
    }

    private AiChat.Reply ask(String key, Duration limit) {
        return new AiChat(json).post(url(), key, question, limit);
    }

    private URI url() {
        return URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/v1/chat/completions");
    }

    private static void send(HttpExchange exchange, int code, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(code, bytes.length == 0 ? -1 : bytes.length);
        exchange.getResponseBody().write(bytes);
    }
}
