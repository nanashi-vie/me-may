package vn.memay.ai;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.Duration;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** One question to an API that speaks OpenAI's Chat Completions. It logs nothing: only the caller knows what may be written down. */
@Component
public class AiChat {
    /**
     * code is 0 when no answer came. body is there only for a 200 with JSON in it. reason is for a log and null when all is well: a
     * class name or an HTTP code, never the key or anything that was sent or received.
     */
    public record Reply(int code, JsonNode body, String reason) {}

    private static final int MAX_BODY = 256 * 1024;

    private final ObjectMapper json;
    /** A redirect is not followed: the key and the content are for this address only. */
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER).build();

    public AiChat(ObjectMapper json) {
        this.json = json;
    }

    /**
     * Never throws. HttpRequest.timeout ends with the headers, and a body that trickles in could hold the caller for hours. So the
     * whole call runs in its own thread, and this one waits for it no longer than the limit. The cancel then drops the connection.
     */
    public Reply post(URI url, String key, JsonNode request, Duration limit) {
        var call = new FutureTask<>(() -> send(url, key, request));
        Thread.ofVirtual().start(call);
        try {
            return call.get(limit.toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return failed(e);
        } catch (ExecutionException e) {
            return failed(e.getCause());
        } catch (TimeoutException e) {
            return failed(e);
        } finally {
            call.cancel(true);
        }
    }

    private static Reply failed(Throwable e) {
        return new Reply(0, null, e.getClass().getSimpleName());
    }

    private Reply send(URI url, String key, JsonNode request) throws IOException, InterruptedException {
        var post = HttpRequest.newBuilder(url).header("Authorization", "Bearer " + key).header("Content-Type", "application/json")
                .POST(BodyPublishers.ofByteArray(json.writeValueAsBytes(request))).build();
        var response = http.send(post, BodyHandlers.ofInputStream());
        // Closing a body that was not read to its end drops the connection, so nothing more of it arrives.
        try (var body = response.body()) {
            int code = response.statusCode();
            if (code != 200) return new Reply(code, null, "HTTP " + code);
            byte[] content = body.readNBytes(MAX_BODY + 1);
            if (content.length > MAX_BODY) return new Reply(code, null, "answer too large");
            var answer = json.readTree(content);
            return answer.isMissingNode() ? new Reply(code, null, "not JSON") : new Reply(code, answer, null);
        } catch (JacksonException e) {
            return new Reply(200, null, "not JSON");
        }
    }
}
