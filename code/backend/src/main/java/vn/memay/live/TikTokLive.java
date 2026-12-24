package vn.memay.live;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.Duration;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

/**
 * Asks TikTok whether the shop's room is open. The endpoint is not documented and may change or refuse at any time, so everything
 * but a clear yes or no is UNKNOWN. No account, no cookies, and no way around a refusal.
 */
@Component
public class TikTokLive {
    /** REFUSED is a 403 or 429: TikTok does not want to be asked. */
    enum Answer { LIVE, ENDED, UNKNOWN, REFUSED }

    private static final URI TIKTOK = URI.create("https://www.tiktok.com");
    private static final Duration LIMIT = Duration.ofSeconds(10);
    private static final int MAX_BODY = 256 * 1024;

    private final URI origin;
    private final Duration limit;
    private final String user;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER).build();

    @Autowired
    public TikTokLive(@Value("${MEMAY_LIVE_TIKTOK_USER:}") String user, ObjectMapper json) {
        this(TIKTOK, LIMIT, user, json);
    }

    TikTokLive(URI origin, Duration limit, String user, ObjectMapper json) {
        if (!user.isEmpty() && !user.matches("[A-Za-z0-9._]{2,24}"))
            throw new IllegalArgumentException("MEMAY_LIVE_TIKTOK_USER must be a TikTok user name without the @");
        this.origin = origin;
        this.limit = limit;
        this.user = user;
        this.json = json;
    }

    public boolean enabled() {
        return !user.isEmpty();
    }

    /**
     * Never throws. HttpRequest.timeout ends with the headers, and a body that trickles in could hold the caller for hours. So the
     * whole call runs in its own thread, and this one waits for it no longer than the limit.
     */
    Answer ask() {
        var call = new FutureTask<>(this::fetch);
        Thread.ofVirtual().start(call);
        try {
            return call.get(limit.toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Answer.UNKNOWN;
        } catch (ExecutionException | TimeoutException e) {
            return Answer.UNKNOWN;
        } finally {
            call.cancel(true);
        }
    }

    private Answer fetch() throws IOException, InterruptedException {
        var request = HttpRequest.newBuilder(origin.resolve("/api-live/user/room/?aid=1988&uniqueId=" + user + "&sourceType=54"))
                .header("User-Agent", "Mozilla/5.0 (compatible; LiveStatusCheck/1.0)").build();
        var response = http.send(request, BodyHandlers.ofInputStream());
        // Closing a body that was not read to its end drops the connection, so nothing more of it arrives.
        try (var body = response.body()) {
            if (response.statusCode() == 403 || response.statusCode() == 429) return Answer.REFUSED;
            if (response.statusCode() != 200) return Answer.UNKNOWN;
            byte[] content = body.readNBytes(MAX_BODY + 1);
            if (content.length > MAX_BODY) return Answer.UNKNOWN;
            var status = json.readTree(content).path("data").path("liveRoom").path("status");
            // Only a JSON number counts: a string "4" means that the format has changed.
            return switch (status.isInt() ? status.intValue() : 0) {
                case 2 -> Answer.LIVE;
                case 4 -> Answer.ENDED;
                default -> Answer.UNKNOWN;
            };
        }
    }
}
