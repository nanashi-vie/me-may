package vn.memay.quicknote;

import java.net.http.HttpResponse;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import vn.memay.cache.PublicCacheInvalidation;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.CatalogueTestSupport;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static vn.memay.support.AdminHttpClient.*;

class QuickNoteApiTest extends CatalogueTestSupport {
    private static final String BASE = "/api/v1/admin/quick-notes";
    @Value("${local.server.port}") int port;
    @MockitoSpyBean PublicCacheInvalidation cache;
    @Autowired QuickNoteService notes;
    @Autowired PlatformTransactionManager transactions;
    private AdminHttpClient api;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
    }

    private static Map<String, Object> body(Object... pairs) {
        var map = new HashMap<String, Object>();
        for (int i = 0; i < pairs.length; i += 2) map.put((String) pairs[i], pairs[i + 1]);
        return map;
    }
    private static Map<String, Object> tag(Object customerId, String label) { return body("customerId", customerId, "label", label); }
    private HttpResponse<String> post(Map<String, Object> body) throws Exception { return api.send("POST", BASE, json(body), true); }
    private HttpResponse<String> put(JsonNode note, Map<String, Object> body) throws Exception {
        return api.send("PUT", BASE + "/" + note.path("id").asString(), json(body), true);
    }
    private HttpResponse<String> done(JsonNode note, long version, boolean done) throws Exception {
        return api.send("PATCH", BASE + "/" + note.path("id").asString() + "/done", json(body("version", version, "done", done)), true);
    }
    private JsonNode created(Map<String, Object> body) throws Exception {
        var r = post(body);
        assertThat(r.statusCode()).as(r.body()).isEqualTo(201);
        return tree(r);
    }
    private JsonNode ok(HttpResponse<String> r) {
        assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
        return tree(r);
    }
    private JsonNode items() throws Exception { return ok(api.send("GET", BASE, null, false)).path("items"); }
    private void rejected(HttpResponse<String> r, String field) {
        assertThat(r.statusCode()).as(r.body()).isEqualTo(400);
        assertThat(tree(r).path("fieldErrors").has(field)).as(r.body()).isTrue();
    }
    private void failed(HttpResponse<String> r, int status, String error) {
        assertThat(r.statusCode()).as(r.body()).isEqualTo(status);
        assertThat(tree(r).path("error").asString()).isEqualTo(error);
    }
    private long customer(String name) {
        return jdbc.queryForObject("insert into customer(full_name) values(?) returning id", Long.class, name);
    }

    @Test void createsListsEditsAndFinishes() throws Exception {
        var a = created(body("text", "  Hẹn CK\r\ntối nay ", "ttlHours", 24));
        assertThat(a.path("text").asString()).isEqualTo("Hẹn CK\ntối nay");
        assertThat(a.path("mention").isNull()).isTrue();
        assertThat(a.path("version").asLong()).isZero();
        assertThat(a.path("id").isString()).isTrue();
        var listed = api.send("GET", BASE, null, false);
        assertThat(listed.headers().firstValue("cache-control")).contains("no-store");
        assertThat(Instant.parse(tree(listed).path("serverTime").asString())).isCloseTo(Instant.now(), within(Duration.ofMinutes(1)));
        assertThat(tree(listed).path("items")).hasSize(1);
        assertThat(tree(listed).path("items").get(0)).isEqualTo(a);

        var b = ok(put(a, body("version", 0, "text", "Hẹn CK sáng mai")));
        assertThat(b.path("version").asLong()).isEqualTo(1);
        assertThat(b.path("contentUpdatedAt")).isNotEqualTo(a.path("contentUpdatedAt"));

        var ticked = ok(done(b, 1, true));
        assertThat(items()).isEmpty();
        var back = ok(done(b, ticked.path("version").asLong(), false));
        assertThat(items()).hasSize(1);
        assertThat(items().get(0)).isEqualTo(back);
        for (String same : List.of("text", "expiresAt", "contentUpdatedAt")) assertThat(back.path(same)).as(same).isEqualTo(b.path(same));
    }

    @Test void extendingKeepsTheContentTime() throws Exception {
        var a = created(body("text", "Mua băng keo", "ttlHours", 12));
        var b = ok(put(a, body("version", 0, "text", "Mua băng keo", "ttlHours", 72)));
        assertThat(b.path("contentUpdatedAt")).isEqualTo(a.path("contentUpdatedAt"));
        assertThat(Instant.parse(b.path("expiresAt").asString())).isCloseTo(Instant.now().plus(Duration.ofHours(72)), within(Duration.ofMinutes(1)));
    }

    @Test void editingWithoutTtlKeepsTheDeadline() throws Exception {
        var a = created(body("text", "Một", "ttlHours", 12));
        assertThat(ok(put(a, body("version", 0, "text", "Hai"))).path("expiresAt")).isEqualTo(a.path("expiresAt"));
    }

    @Test void mentionKeepsItsWordsAndTheCustomer() throws Exception {
        String leo = Long.toString(customer("Phạm Lan"));
        var a = created(body("text", "@Leo hẹn CK", "mention", tag(leo, "Leo"), "ttlHours", 24));
        assertThat(a.path("mention").path("customerId").asString()).isEqualTo(leo);
        assertThat(a.path("mention").path("label").asString()).isEqualTo("Leo");
        rejected(post(body("text", "Leo hẹn CK", "mention", tag(leo, "Leo"), "ttlHours", 24)), "mention");
        rejected(post(body("text", "@Leo", "mention", tag("999999", "Leo"), "ttlHours", 24)), "mention");
        rejected(post(body("text", "@Leo", "mention", tag("abc", "Leo"), "ttlHours", 24)), "mention");
        rejected(post(body("text", "@Leo", "mention", tag(leo, null), "ttlHours", 24)), "mention");
        rejected(post(body("text", "@@Leo", "mention", tag(leo, "@Leo"), "ttlHours", 24)), "mention");
        long archived = customer("Cũ");
        jdbc.update("update customer set status='ARCHIVED' where id=?", archived);
        created(body("text", "@Cũ", "mention", tag(Long.toString(archived), "Cũ"), "ttlHours", 24));
        jdbc.update("update customer set deleted_at=now() where id=?", archived);
        rejected(post(body("text", "@Cũ", "mention", tag(Long.toString(archived), "Cũ"), "ttlHours", 24)), "mention");
        // Taking the tag out of the words takes the link out too.
        assertThat(ok(put(a, body("version", 0, "text", "hẹn CK"))).path("mention").isNull()).isTrue();
    }

    @Test void decomposedVietnameseStillMatches() throws Exception {
        String nfd = Normalizer.normalize("Hương", Normalizer.Form.NFD);
        var a = created(body("text", "@" + nfd + " lấy sách", "mention", tag(Long.toString(customer("Hương")), nfd), "ttlHours", 24));
        assertThat(a.path("text").asString()).isEqualTo("@Hương lấy sách");
        assertThat(a.path("mention").path("label").asString()).isEqualTo("Hương");
        // One side composed, the other not.
        created(body("text", "@Hương", "mention", tag(Long.toString(customer("Hương")), nfd), "ttlHours", 24));
    }

    @Test void aTrashedCustomerLeavesAnEditableNote() throws Exception {
        long leo = customer("Leo");
        var a = created(body("text", "@Leo hẹn", "mention", tag(Long.toString(leo), "Leo"), "ttlHours", 24));
        jdbc.update("update customer set deleted_at=now() where id=?", leo);
        var hidden = items().get(0).path("mention");
        assertThat(hidden.path("customerId").isNull()).isTrue();
        assertThat(hidden.path("label").asString()).isEqualTo("Leo");
        rejected(put(a, body("version", 0, "text", "@Lê hẹn", "mention", tag(null, "Lê"))), "mention");
        ok(put(a, body("version", 0, "text", "@Leo hẹn mai", "mention", tag(null, "Leo"))));
        jdbc.update("update customer set deleted_at=null where id=?", leo);
        assertThat(items().get(0).path("mention").path("customerId").asString()).isEqualTo(Long.toString(leo));
    }

    @Test void purgingACustomerFromTheTrashKeepsTheNote() throws Exception {
        long leo = customer("Leo");
        created(body("text", "@Leo hẹn", "mention", tag(Long.toString(leo), "Leo"), "ttlHours", 24));
        jdbc.update("update customer set status='ARCHIVED',deleted_at=now() where id=?", leo);
        var purge = api.send("POST", "/api/v1/admin/customers/trash/purge",
                json(body("items", List.of(body("id", Long.toString(leo), "version", 0)), "ownerPin", OWNER_PIN)), true);
        assertThat(purge.statusCode()).as(purge.body()).isEqualTo(204);
        assertThat(items().get(0).path("text").asString()).isEqualTo("@Leo hẹn");
        assertThat(items().get(0).path("mention").path("customerId").isNull()).isTrue();
    }

    @Test void rejectsBadInput() throws Exception {
        for (String text : new String[] { null, " \n ", "x".repeat(201) }) rejected(post(body("text", text, "ttlHours", 24)), "text");
        created(body("text", "x".repeat(200), "ttlHours", 168));
        for (Integer ttl : new Integer[] { null, 0, 13 }) rejected(post(body("text", "Một", "ttlHours", ttl)), "ttlHours");
        assertThat(post(body("text", "Một", "ttlHours", 24, "expiresAt", "2030-01-01T00:00:00Z")).statusCode()).isEqualTo(400);
        var a = created(body("text", "Một", "ttlHours", 24));
        String path = BASE + "/" + a.path("id").asString();
        rejected(put(a, body("version", 0, "text", "Hai", "ttlHours", 13)), "ttlHours");
        assertThat(api.send("PUT", path, json(body("text", "Hai")), true).statusCode()).isEqualTo(400);
        assertThat(api.send("PATCH", path + "/done", json(body("done", true)), true).statusCode()).isEqualTo(400);
        assertThat(api.send("PATCH", path + "/done", json(body("version", 0)), true).statusCode()).isEqualTo(400);
    }

    @Test void staleVersionIsAConflict() throws Exception {
        var a = created(body("text", "Một", "ttlHours", 24));
        ok(put(a, body("version", 0, "text", "Hai")));
        var stale = put(a, body("version", 0, "text", "Ba"));
        failed(stale, 409, "version_conflict");
        assertThat(tree(stale).path("currentVersion").asLong()).isEqualTo(1);
        failed(done(a, 0, true), 409, "version_conflict");
        assertThat(items().get(0).path("text").asString()).isEqualTo("Hai");
    }

    @Test void finishingTwiceIsFine() throws Exception {
        var a = created(body("text", "Một", "ttlHours", 24));
        ok(done(a, 0, true));
        ok(done(a, 0, true));
        failed(put(a, body("version", 1, "text", "Hai")), 404, "not_found");
        assertThat(api.send("PATCH", BASE + "/999999/done", json(body("version", 0, "done", true)), true).statusCode()).isEqualTo(404);
    }

    @Test void fiftyLiveNotesAreTheLimit() throws Exception {
        var first = created(body("text", "Một", "ttlHours", 24));
        for (int i = 0; i < 49; i++)
            jdbc.update("insert into quick_note(note_text,expires_at,content_updated_at,created_at,updated_at) values('x',now()+interval '1 day',now(),now(),now())");
        failed(post(body("text", "Dư", "ttlHours", 24)), 409, "quick_note_limit");
        long version = ok(done(first, 0, true)).path("version").asLong();
        created(body("text", "Thay chỗ", "ttlHours", 24));
        failed(done(first, version, false), 409, "quick_note_limit");
    }

    /** Two devices may save at the same moment: the second must count the note of the first, not the 49 before it. */
    @Test void twoSavesAtOnceCannotPassTheLimit() throws Exception {
        for (int i = 0; i < 49; i++)
            jdbc.update("insert into quick_note(note_text,expires_at,content_updated_at,created_at,updated_at) values('x',now()+interval '1 day',now(),now(),now())");
        try (var other = Executors.newSingleThreadExecutor()) {
            Future<HttpResponse<String>> second = new TransactionTemplate(transactions).execute(open -> {
                notes.create(new QuickNoteDtos.CreateRequest("Thứ 50", null, 24), owner);
                var sent = other.submit(() -> post(body("text", "Thứ 51", "ttlHours", 24)));
                assertThatThrownBy(() -> sent.get(700, TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
                return sent;
            });
            failed(second.get(10, TimeUnit.SECONDS), 409, "quick_note_limit");
        }
        assertThat(items()).hasSize(50);
    }

    @Test void staffReadsOnlyAndAnonymousNothing() throws Exception {
        var a = created(body("text", "Một", "ttlHours", 24));
        String path = BASE + "/" + a.path("id").asString();
        assertThat(api.send("POST", BASE, json(body("text", "Hai", "ttlHours", 24)), false).statusCode()).isEqualTo(403);
        var anonymous = new AdminHttpClient(port);
        assertThat(anonymous.send("GET", BASE, null, false).statusCode()).isEqualTo(401);
        api.login("staff@catalogue.test");
        assertThat(items()).hasSize(1);
        assertThat(post(body("text", "Hai", "ttlHours", 24)).statusCode()).isEqualTo(403);
        assertThat(put(a, body("version", 0, "text", "Hai")).statusCode()).isEqualTo(403);
        assertThat(api.send("PATCH", path + "/done", json(body("version", 0, "done", true)), true).statusCode()).isEqualTo(403);
    }

    @Test void writesNeitherAuditNorPublicCache() throws Exception {
        clearInvocations(cache);
        var a = created(body("text", "Một", "ttlHours", 24));
        ok(put(a, body("version", 0, "text", "Hai")));
        ok(done(a, 1, true));
        verify(cache, never()).changed();
        assertThat(jdbc.queryForObject("select count(*) from audit_event", Integer.class)).isZero();
    }
}
