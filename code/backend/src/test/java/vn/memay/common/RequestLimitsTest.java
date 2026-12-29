package vn.memay.common;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.PgTestData;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.profiles.active=test", "spring.datasource.url=${TEST_DB_URL}",
        "server.servlet.session.cookie.secure=false",
        "memay.limits.login-failures=3", "memay.limits.public-per-minute=12", "memay.limits.media-per-minute=4"
})
class RequestLimitsTest {
    @org.springframework.test.context.DynamicPropertySource
    static void testDatabase(org.springframework.test.context.DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));
    }

    @Value("${local.server.port}") int port;
    @Autowired JdbcTemplate jdbc;
    private HttpClient client;

    @BeforeEach
    void setup() {
        PgTestData.clean(jdbc);
        jdbc.update("INSERT INTO admin_user(email,password_hash,role,active) VALUES (?,?,?,?)",
                "owner@test.local", PgTestData.TEST_PASSWORD_HASH, "OWNER", true);
        client = HttpClient.newBuilder().cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL)).build();
    }

    /** Each test has addresses of its own: the counters live as long as the application. */
    private HttpResponse<String> send(String ip, String method, String path, String body, String token) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (ip != null) request.header("CF-Connecting-IP", ip);
        if (token != null) request.header("X-CSRF-TOKEN", token);
        if (body != null) request.header("Content-Type", "application/x-www-form-urlencoded");
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> get(String ip, String path) throws Exception {
        return send(ip, "GET", path, null, null);
    }

    private HttpResponse<String> login(String ip, String password) throws Exception {
        // The token comes from another address, so that only the login itself counts here.
        String token = AdminHttpClient.tree(get("192.0.2." + (tokens++ % 250), "/api/v1/auth/csrf")).path("token").asString();
        return send(ip, "POST", "/api/v1/auth/login", "username=owner@test.local&password=" + password, token);
    }
    private int tokens;

    private static void assertLimited(HttpResponse<String> response, String error, int maxSeconds) {
        assertThat(response.statusCode()).isEqualTo(429);
        assertThat(response.body()).isEqualTo("{\"error\":\"" + error + "\"}");
        assertThat(response.headers().firstValue("content-type").orElse("")).contains("application/json");
        assertThat(response.headers().firstValue("cache-control").orElse("")).contains("no-store");
        assertThat(response.headers().firstValueAsLong("retry-after").orElse(0)).isBetween(1L, (long) maxSeconds);
    }

    @Test void wrongPasswordsStopThatAddressOnly() throws Exception {
        for (int i = 0; i < 3; i++) assertThat(login("203.0.113.1", "wrong").statusCode()).isEqualTo(401);
        assertLimited(login("203.0.113.1", "test-password-123"), "too_many_attempts", 900);
        assertThat(login("203.0.113.2", "test-password-123").statusCode()).isEqualTo(200);
    }

    @Test void rightPasswordsAndMissingTokensDoNotCount() throws Exception {
        for (int i = 0; i < 5; i++) {
            assertThat(login("203.0.113.3", "test-password-123").statusCode()).isEqualTo(200);
            assertThat(send("203.0.113.3", "POST", "/api/v1/auth/login", "username=a&password=b", null).statusCode()).isEqualTo(403);
        }
    }

    @Test void oneIpv6NetworkIsOneAddress() throws Exception {
        for (int i = 1; i <= 3; i++) assertThat(login("2001:db8:1:2::" + i, "wrong").statusCode()).isEqualTo(401);
        assertThat(login("2001:db8:1:2:ffff::9", "wrong").statusCode()).isEqualTo(429);
        assertThat(login("2001:db8:1:3::1", "wrong").statusCode()).isEqualTo(401);
    }

    @Test void publicApiStopsAtItsLimitWithoutAskingTheDatabase() throws Exception {
        for (int i = 0; i < 12; i++) assertThat(get("203.0.113.4", "/api/v1/books").statusCode()).isEqualTo(200);
        var limited = get("203.0.113.4", "/api/v1/books");
        assertLimited(limited, "too_many_requests", 60);
        // This header takes a query of its own on every public answer.
        assertThat(limited.headers().firstValue("X-Memay-Server-Time")).isEmpty();
        assertThat(get("203.0.113.5", "/api/v1/books").statusCode()).isEqualTo(200);
    }

    @Test void anEncodedPathCountsAsThePathItIs() throws Exception {
        for (int i = 0; i < 12; i++) assertThat(get("203.0.113.6", "/%61pi/v1/books").statusCode()).isEqualTo(200);
        assertThat(get("203.0.113.6", "/%61pi/v1/books").statusCode()).isEqualTo(429);
    }

    @Test void photosHaveACountOfTheirOwn() throws Exception {
        String photo = "/api/v1/books/none/media/FRONT?size=320&format=webp&v=00000000-0000-0000-0000-000000000000";
        String banner = "/api/v1/hero-banners/00000000-0000-0000-0000-000000000000/content";
        for (int i = 0; i < 2; i++) {
            assertThat(get("203.0.113.7", photo).statusCode()).isNotEqualTo(429);
            assertThat(get("203.0.113.7", banner).statusCode()).isNotEqualTo(429);
        }
        assertThat(get("203.0.113.7", photo).statusCode()).isEqualTo(429);
        assertThat(get("203.0.113.7", "/api/v1/books").statusCode()).isEqualTo(200);
    }

    @Test void feedbackPhotosCountAsPhotos() throws Exception {
        String photo = "/api/v1/home-feedback/00000000-0000-0000-0000-000000000000/content?size=800&format=webp";
        for (int i = 0; i < 4; i++) assertThat(get("203.0.113.12", photo).statusCode()).isNotEqualTo(429);
        assertThat(get("203.0.113.12", photo).statusCode()).isEqualTo(429);
        assertThat(get("203.0.113.12", "/api/v1/books").statusCode()).isEqualTo(200);
    }

    @Test void adminHealthAndVisitCountersAreLeftAlone() throws Exception {
        for (int i = 0; i < 15; i++) {
            assertThat(get("203.0.113.8", "/api/v1/admin/access").statusCode()).isEqualTo(401);
            assertThat(get("203.0.113.8", "/actuator/health").statusCode()).isEqualTo(200);
            assertThat(send("203.0.113.8", "POST", "/api/v1/metrics/visit", null, null).statusCode()).isEqualTo(204);
        }
    }

    /** Two bodies that never finish must not take the two turns that a real login needs. */
    @Test void aLoginThatTricklesInDoesNotHoldATurn() throws Exception {
        String token = AdminHttpClient.tree(get("192.0.2.251", "/api/v1/auth/csrf")).path("token").asString();
        String cookie = ((CookieManager) client.cookieHandler().orElseThrow()).getCookieStore().getCookies().stream()
                .map(c -> c.getName() + "=" + c.getValue()).collect(java.util.stream.Collectors.joining("; "));
        var slow = new java.util.ArrayList<java.net.Socket>();
        try {
            for (int i = 0; i < 2; i++) {
                var socket = new java.net.Socket("127.0.0.1", port);
                slow.add(socket);
                socket.getOutputStream().write(("POST /api/v1/auth/login HTTP/1.1\r\nHost: 127.0.0.1\r\nCF-Connecting-IP: 203.0.113.9\r\n"
                        + "Cookie: " + cookie + "\r\nX-CSRF-TOKEN: " + token + "\r\nContent-Type: application/x-www-form-urlencoded\r\n"
                        + "Content-Length: 100\r\n\r\nusername=").getBytes(java.nio.charset.StandardCharsets.US_ASCII));
                socket.getOutputStream().flush();
            }
            Thread.sleep(300);
            assertThat(login("203.0.113.10", "test-password-123").statusCode()).isEqualTo(200);
        } finally {
            for (var socket : slow) socket.close();
        }
    }

    @Autowired RequestLimits limits;

    @Test void onlyTwoPasswordsAreCheckedAtOnce() throws Exception {
        assertThat(limits.beginPasswordCheck()).isTrue();
        assertThat(limits.beginPasswordCheck()).isTrue();
        try {
            assertLimited(login("203.0.113.11", "test-password-123"), "login_busy", 5);
        } finally {
            limits.endPasswordCheck();
            limits.endPasswordCheck();
        }
        assertThat(login("203.0.113.11", "test-password-123").statusCode()).isEqualTo(200);
    }
}
