package vn.memay.order;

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
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import vn.memay.ai.AiChat;
import vn.memay.order.BillAmountReader.Result;
import vn.memay.order.BillAmountReader.Source;
import static org.assertj.core.api.Assertions.*;
import static org.junit.jupiter.params.provider.Arguments.arguments;
import static vn.memay.order.BillAmountReader.Status.*;

/** Every request goes to a server in this test, never to a model. */
class BillAmountReaderTest {
    private static final Duration LONG = Duration.ofSeconds(10);
    private static final byte[] IMAGE = { (byte) 0x89, 'P', 'N', 'G', 0, 1, 2, (byte) 0xFF };
    private static final Result READ_250 = new Result(READ, 250000L);
    private static final Result UNREAD = new Result(UNREADABLE, null);

    private final ObjectMapper json = new ObjectMapper();
    private final Logger logger = (Logger) LoggerFactory.getLogger(BillAmountReader.class);
    private final ListAppender<ILoggingEvent> logged = new ListAppender<>();
    private final Map<String, List<JsonNode>> asked = Map.of("openrouter", new CopyOnWriteArrayList<>(), "gemini", new CopyOnWriteArrayList<>());
    private final Map<String, HttpHandler> handlers = new ConcurrentHashMap<>();
    private final CountDownLatch over = new CountDownLatch(1);
    private ExecutorService threads;
    private HttpServer server;

    @BeforeEach void start() throws IOException {
        threads = Executors.newVirtualThreadPerTaskExecutor();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.setExecutor(threads);
        for (var name : asked.keySet()) {
            handlers.put(name, answer(500, "{}"));
            server.createContext("/" + name, exchange -> {
                try (exchange) {
                    asked.get(name).add(json.readTree(exchange.getRequestBody().readAllBytes()));
                    handlers.get(name).handle(exchange);
                }
            });
        }
        server.start();
        logged.start();
        logger.addAppender(logged);
    }

    @AfterEach void stop() {
        logger.detachAppender(logged);
        over.countDown();
        server.stop(0);
        threads.shutdownNow();
    }

    @Test void sendsOneImageTwoModelsAndNoTrainingToOpenRouter() {
        handlers.put("openrouter", says("250000", "\"250.000 VND\""));
        reader(LONG, LONG).read(IMAGE, "image/png");
        var request = asked.get("openrouter").getFirst();
        assertThat(request.path("models")).extracting(JsonNode::stringValue)
                .containsExactly("nvidia/nemotron-3.5-super-vl", "particle-ai/particle-1");
        assertThat(request.has("model")).isFalse();
        assertThat(request.at("/provider/data_collection").stringValue()).isEqualTo("deny");
        assertThat(request.at("/provider/require_parameters").booleanValue()).isTrue();
        assertThat(request.at("/reasoning/effort").stringValue()).isEqualTo("minimal");
        assertThat(request.has("reasoning_effort")).isFalse();
        assertThat(request.path("max_tokens").intValue()).isEqualTo(1000);
        assertThat(request.at("/response_format/type").stringValue()).isEqualTo("json_schema");
        assertThat(request.at("/response_format/json_schema/strict").booleanValue()).isTrue();
        assertThat(request.at("/response_format/json_schema/schema/required")).extracting(JsonNode::stringValue)
                .containsExactlyInAnyOrder("amount", "amountText");
        assertThat(sentImage(request)).isEqualTo(IMAGE);
    }

    @Test void sendsGeminiItsOwnFields() {
        handlers.put("gemini", says("250000", "\"250.000 VND\""));
        reader(LONG, LONG).read(IMAGE, "image/png");
        var request = asked.get("gemini").getFirst();
        assertThat(request.path("model").stringValue()).isEqualTo("gemini-3.5-flash-lite");
        assertThat(request.path("reasoning_effort").stringValue()).isEqualTo("minimal");
        assertThat(List.of("provider", "models", "reasoning")).noneMatch(request::has);
        assertThat(sentImage(request)).isEqualTo(IMAGE);
    }

    /** A source that answered ends the search, also when it says that it cannot read the receipt. */
    @ParameterizedTest
    @MethodSource("answers")
    void trustsOnlyTwoEqualValues(String amount, String text, Result expected) {
        handlers.put("openrouter", says(amount, text));
        handlers.put("gemini", says("1", "\"1\""));
        assertThat(reader(LONG, LONG).read(IMAGE, "image/jpeg")).isEqualTo(expected);
        assertThat(asked.get("gemini")).isEmpty();
    }

    static Stream<Arguments> answers() {
        return Stream.of(
                arguments("250000", "\"250.000 VND\"", READ_250),
                arguments("-250000", "\"-250.000đ\"", READ_250),
                arguments("9007199254740991", "\"9,007,199,254,740,991\"", new Result(READ, 9007199254740991L)),
                arguments("2500000", "\"250.000 VND\"", UNREAD),
                arguments("99999999999999999999", "\"99.999.999.999.999.999.999\"", UNREAD),
                arguments("0", "\"0đ\"", UNREAD),
                arguments("null", "null", UNREAD),
                arguments("250000", "null", UNREAD),
                arguments("null", "\"250.000 VND\"", UNREAD));
    }

    @ParameterizedTest
    @MethodSource("noAnswers")
    void asksTheNextSourceWhenThisOneCannotAnswer(HttpHandler first) {
        handlers.put("openrouter", first);
        handlers.put("gemini", says("250000", "\"250.000 VND\""));
        assertThat(reader(LONG, LONG).read(IMAGE, "image/png")).isEqualTo(READ_250);
        assertThat(asked.get("openrouter")).hasSize(1);
    }

    static Stream<HttpHandler> noAnswers() {
        return Stream.of(answer(429, "{}"), answer(402, "{}"), answer(403, "{}"), answer(500, "{}"), answer(200, "<html>"),
                answer(200, "{\"error\":{\"code\":502,\"message\":\"no\"}}"), answer(200, "{\"choices\":[]}"),
                content("abc"), content(""), content("[]"), content("{}"), content("{\"amount\":250000}"),
                says("\"250000\"", "\"250.000 VND\""), says("250000.5", "\"250.000 VND\""), says("250000", "250000"));
    }

    @Test void asksTheNextSourceWhenThisOneHangs() {
        handlers.put("openrouter", hangs());
        handlers.put("gemini", says("250000", "\"250.000 VND\""));
        assertThat(reader(Duration.ofMillis(300), LONG).read(IMAGE, "image/png")).isEqualTo(READ_250);
    }

    @ParameterizedTest
    @CsvSource({ "402,429,LIMIT", "403,429,LIMIT", "429,402,LIMIT", "429,500,UNAVAILABLE", "500,429,UNAVAILABLE", "402,403,UNAVAILABLE",
            "401,429,UNAVAILABLE" })
    void saysOutOfQuotaOnlyWhenEverySourceIs(int openRouter, int gemini, BillAmountReader.Status expected) {
        handlers.put("openrouter", answer(openRouter, "{}"));
        handlers.put("gemini", answer(gemini, "{}"));
        assertThat(reader(LONG, LONG).read(IMAGE, "image/png")).isEqualTo(new Result(expected, null));
    }

    @Test void staysWithinTheTotal() {
        handlers.put("openrouter", hangs());
        handlers.put("gemini", hangs());
        long start = System.nanoTime();
        assertThat(reader(Duration.ofMillis(600), Duration.ofMillis(1000)).read(IMAGE, "image/png"))
                .isEqualTo(new Result(UNAVAILABLE, null));
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isBetween(Duration.ofMillis(900), Duration.ofMillis(1500));
        assertThat(asked.get("gemini")).hasSize(1);
    }

    @Test void offWithoutAnyKey() {
        var none = BillAmountReader.sources("openrouter,gemini", "", "", " ", "");
        assertThat(none).isEmpty();
        assertThat(reader(none, LONG, LONG).read(IMAGE, "image/png")).isEqualTo(new Result(OFF, null));
        assertThat(logged.list).isEmpty();
    }

    /** A line copied from .env.example is there but blank. */
    @Test void emptySettingsMeanTheDefaults() {
        assertThat(BillAmountReader.sources(" ", " k \n", "", "g", " ")).containsExactly(
                new Source("openrouter", URI.create("https://openrouter.ai/api/v1/chat/completions"), "k",
                        List.of("nvidia/nemotron-3.5-super-vl", "particle-ai/particle-1")),
                new Source("gemini", URI.create("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"), "g",
                        List.of("gemini-3.5-flash-lite")));
        assertThat(logged.list).isEmpty();
    }

    @Test void theOwnerMayChangeTheOrderAndTheModels() {
        var sources = BillAmountReader.sources("Gemini, openrouter ,gemini", "k", "a/b, c/d ,", "g", "other");
        assertThat(sources).extracting(Source::name).containsExactly("gemini", "openrouter");
        assertThat(sources).extracting(Source::models).containsExactly(List.of("other"), List.of("a/b", "c/d"));
    }

    @Test void aMistypedSourceIsSkippedAndSaysSo() {
        assertThat(BillAmountReader.sources("openroute,gemini", "k", "", "g", "")).extracting(Source::name).containsExactly("gemini");
        assertThat(logged.list).singleElement().satisfies(event ->
                assertThat(event.getFormattedMessage()).isEqualTo("BILL_SOURCES knows only openrouter and gemini: 1 name is skipped"));
    }

    @Test void skipsASourceWithoutAKey() {
        handlers.put("gemini", says("250000", "\"250.000 VND\""));
        var one = sources().stream().filter(source -> source.name().equals("gemini")).toList();
        assertThat(BillAmountReader.sources("", "", "", "g", "")).extracting(Source::name).containsExactly("gemini");
        assertThat(reader(one, LONG, LONG).read(IMAGE, "image/png")).isEqualTo(READ_250);
        assertThat(asked.get("openrouter")).isEmpty();
    }

    /** One line for each source that was asked; nothing in it comes from the receipt. */
    @Test void logsNoAmountKeyOrAnswer() {
        handlers.put("openrouter", answer(200, "{\"model\":\"bad\\nname 250.000\",\"choices\":[{\"message\":{\"content\":\"250.000 secret\"}}]}"));
        handlers.put("gemini", says("250000", "\"250.000 VND\""));
        reader(LONG, LONG).read(IMAGE, "image/png");
        assertThat(logged.list).hasSize(2);
        assertThat(logged.list.get(0).getFormattedMessage()).matches("Bill amount from openrouter \\(\\?\\): not the agreed format, \\d+ ms");
        assertThat(logged.list.get(1).getFormattedMessage()).matches("Bill amount from gemini \\(gemini-3.5-flash-lite\\): READ, \\d+ ms");
        assertThat(logged.list).allSatisfy(event -> {
            assertThat(event.getFormattedMessage()).doesNotContain("250000", "250.000", "secret", "key-1", "key-2");
            assertThat(event.getThrowableProxy()).isNull();
        });
    }

    private BillAmountReader reader(Duration each, Duration total) {
        return reader(sources(), each, total);
    }

    private BillAmountReader reader(List<Source> sources, Duration each, Duration total) {
        return new BillAmountReader(sources, each, total, new AiChat(json), json);
    }

    private List<Source> sources() {
        return BillAmountReader.sources("", "key-1", "", "key-2", "").stream()
                .map(source -> new Source(source.name(), URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/" + source.name()),
                        source.key(), source.models())).toList();
    }

    /** The data URL is the only image in the only message. */
    private static byte[] sentImage(JsonNode request) {
        assertThat(request.path("messages")).hasSize(1);
        var images = request.at("/messages/0/content").valueStream().filter(part -> part.path("type").stringValue().equals("image_url")).toList();
        assertThat(images).hasSize(1);
        String url = images.getFirst().at("/image_url/url").stringValue();
        assertThat(url).startsWith("data:image/png;base64,");
        return Base64.getDecoder().decode(url.substring("data:image/png;base64,".length()));
    }

    private HttpHandler hangs() {
        return exchange -> {
            try {
                over.await();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        };
    }

    /** amount and text are JSON, so a test can send null or the wrong type. */
    private static HttpHandler says(String amount, String text) {
        return content("{\"amountText\":" + text + ",\"amount\":" + amount + "}");
    }

    private static HttpHandler content(String content) {
        var mapper = new ObjectMapper();
        return answer(200, "{\"model\":\"gemini-3.5-flash-lite-001\",\"choices\":[{\"message\":{\"content\":" + mapper.writeValueAsString(content) + "}}]}");
    }

    private static HttpHandler answer(int code, String body) {
        return exchange -> {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(code, bytes.length);
            exchange.getResponseBody().write(bytes);
        };
    }
}
