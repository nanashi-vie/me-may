package vn.memay.catalogue;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.auth.AdminUser;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.CatalogueTestSupport;
import vn.memay.support.UploadFixture;
import tools.jackson.databind.JsonNode;
import static org.assertj.core.api.Assertions.assertThat;
import static vn.memay.support.AdminHttpClient.*;

class HomeFeedbackApiTest extends CatalogueTestSupport {
    private static final String ADMIN = "/api/v1/admin/home-feedback";
    @Value("${local.server.port}") int port;
    private AdminHttpClient api;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login(owner.getEmail());
    }

    private UUID photo(int width, int height) {
        return UploadFixture.insert(jdbc, owner.getId(), "READY", "FEEDBACK", width, height);
    }

    private static Map<String, Object> item(UUID id, String alt, Boolean visible) {
        var item = new LinkedHashMap<String, Object>();
        item.put("id", id);
        item.put("alt", alt);
        item.put("visible", visible);
        return item;
    }

    private java.net.http.HttpResponse<String> put(AdminHttpClient client, Object version, List<?> items) throws Exception {
        var body = new LinkedHashMap<String, Object>();
        body.put("version", version);
        body.put("items", items);
        return client.send("PUT", ADMIN, json(body), true);
    }

    private void refused(int status, String error, Object version, List<?> items) throws Exception {
        var response = put(api, version, items);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(tree(response).path("error").asString()).isEqualTo(error);
    }

    private JsonNode home() throws Exception {
        return tree(new AdminHttpClient(port).send("GET", "/api/v1/home", null, false)).path("feedback");
    }

    private static List<String> ids(JsonNode items) {
        var ids = new ArrayList<String>();
        items.forEach(item -> ids.add(item.path("id").asString()));
        return ids;
    }

    @Test void savesOrderTextAndVisibility() throws Exception {
        UUID a = photo(1200, 1600), b = photo(1600, 900), c = photo(1000, 1000);
        var empty = tree(api.send("GET", ADMIN, null, false));
        assertThat(empty.path("version").asLong()).isZero();
        assertThat(empty.path("items").size()).isZero();
        assertThat(home().isArray()).isTrue();
        assertThat(home().size()).isZero();

        var response = put(api, 0, List.of(item(a, " Sách sạch ", true), item(b, "", false), item(c, "Giao nhanh", true)));
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        var saved = tree(response);
        assertThat(saved).isEqualTo(tree(api.send("GET", ADMIN, null, false)));
        assertThat(saved.path("version").asLong()).isEqualTo(1);
        assertThat(ids(saved.path("items"))).containsExactly(a.toString(), b.toString(), c.toString());
        var first = saved.path("items").get(0);
        assertThat(first.path("alt").asString()).isEqualTo("Sách sạch");
        assertThat(first.path("visible").asBoolean()).isTrue();
        assertThat(first.path("previewUrl").asString()).isEqualTo(ADMIN + "/uploads/" + a + "/content");
        assertThat(first.path("width").asInt()).isEqualTo(1200);
        assertThat(first.path("height").asInt()).isEqualTo(1600);
        assertThat(saved.path("items").get(1).path("alt").asString()).isEqualTo("Feedback của khách Mẹ Mây");
        assertThat(saved.path("items").get(1).path("visible").asBoolean()).isFalse();

        assertThat(ids(home())).containsExactly(a.toString(), c.toString());
        var shown = home().get(0);
        String path = "/api/v1/home-feedback/" + a + "/content";
        assertThat(shown.path("alt").asString()).isEqualTo("Sách sạch");
        assertThat(shown.path("width").asInt()).isEqualTo(1200);
        assertThat(shown.path("height").asInt()).isEqualTo(1600);
        assertThat(shown.path("src").asString()).isEqualTo(path + "?size=1600&format=webp");
        assertThat(shown.path("srcset").asString()).isEqualTo(path + "?size=800&format=webp 600w, " + path + "?size=1600&format=webp 1200w");
        assertThat(shown.has("visible")).isFalse();
    }

    @Test void sameListAgainChangesNothing() throws Exception {
        var items = List.of(item(photo(1200, 1600), "A", true));
        assertThat(put(api, 0, items).statusCode()).isEqualTo(200);
        var again = put(api, 1, items);
        assertThat(again.statusCode()).isEqualTo(200);
        assertThat(tree(again).path("version").asLong()).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from audit_event where target_type='HOME_FEEDBACK'", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select jsonb_array_length(after_data->'items') from audit_event where target_type='HOME_FEEDBACK'", Integer.class)).isEqualTo(1);
    }

    @Test void aSmallPhotoIsListedOnceInItsSrcset() throws Exception {
        UUID small = photo(500, 700);
        assertThat(put(api, 0, List.of(item(small, "A", true))).statusCode()).isEqualTo(200);
        assertThat(home().get(0).path("srcset").asString())
                .isEqualTo("/api/v1/home-feedback/" + small + "/content?size=1600&format=webp 500w");
    }

    @Test void hidingKeepsAPhotoAndRemovingExpiresIt() throws Exception {
        UUID photo = photo(1200, 1600);
        assertThat(put(api, 0, List.of(item(photo, "A", true))).statusCode()).isEqualTo(200);
        assertThat(put(api, 1, List.of(item(photo, "A", false))).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select expires_at='infinity' and published_at is not null from hero_banner_upload where media_id=?", Boolean.class, photo)).isTrue();
        assertThat(ids(tree(api.send("GET", ADMIN, null, false)).path("items"))).containsExactly(photo.toString());
        assertThat(home().size()).isZero();

        assertThat(put(api, 2, List.of()).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select expires_at<=clock_timestamp() from hero_banner_upload where media_id=?", Boolean.class, photo)).isTrue();
        refused(409, "feedback_not_available", 3, List.of(item(photo, "A", true)));
    }

    @Test void refusesABadList() throws Exception {
        UUID photo = photo(1200, 1600);
        assertThat(put(api, 0, List.of(item(photo, "A", true))).statusCode()).isEqualTo(200);
        refused(409, "version_conflict", 0, List.of());
        var many = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < 21; i++) many.add(item(photo(1200, 1600), "A", true));
        refused(400, "validation_error", 1, many);
        refused(400, "validation_error", 1, List.of(item(photo, "A", true), item(photo, "B", true)));
        refused(400, "validation_error", 1, List.of(item(photo, "a".repeat(301), true)));
        refused(400, "validation_error", 1, List.of(item(photo, "A", null)));
        refused(400, "validation_error", 1, List.of(item(null, "A", true)));
        refused(400, "validation_error", null, List.of());
        refused(400, "validation_error", 1, null);
        assertThat(tree(api.send("GET", ADMIN, null, false)).path("version").asLong()).isEqualTo(1);
        assertThat(put(api, 1, many.subList(0, 20)).statusCode()).isEqualTo(200);
    }

    @Test void refusesPhotosThatAreNotReadyOrNotOurs() throws Exception {
        var other = users.save(new AdminUser("other@feedback.test", owner.getPasswordHash(), AdminUser.Role.OWNER));
        UUID expired = photo(1200, 1600);
        jdbc.update("update hero_banner_upload set expires_at=now()-interval '1 minute' where media_id=?", expired);
        for (UUID id : List.of(expired,
                UploadFixture.insert(jdbc, owner.getId(), "PENDING", "FEEDBACK", 1200, 1600),
                UploadFixture.insert(jdbc, owner.getId(), "READY", "BANNER", 3200, 1173),
                UploadFixture.insert(jdbc, other.getId(), "READY", "FEEDBACK", 1200, 1600),
                UUID.randomUUID()))
            refused(409, "feedback_not_available", 0, List.of(item(id, "A", true)));
        assertThat(jdbc.queryForObject("select count(*) from home_feedback_item", Integer.class)).isZero();
    }

    @Test void anotherOwnerCanEditTheSavedList() throws Exception {
        UUID a = photo(1200, 1600), b = photo(1600, 900);
        assertThat(put(api, 0, List.of(item(a, "A", true), item(b, "B", true))).statusCode()).isEqualTo(200);
        var other = users.save(new AdminUser("other@feedback.test", owner.getPasswordHash(), AdminUser.Role.OWNER));
        var second = new AdminHttpClient(port);
        second.login(other.getEmail());
        var response = put(second, 1, List.of(item(b, "Sửa", true), item(a, "A", true)));
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        assertThat(ids(home())).containsExactly(b.toString(), a.toString());
        assertThat(home().get(0).path("alt").asString()).isEqualTo("Sửa");
    }

    @Test void ownerOnly() throws Exception {
        String body = json(Map.of("version", 0, "items", List.of()));
        assertThat(new AdminHttpClient(port).send("GET", ADMIN, null, false).statusCode()).isEqualTo(401);
        assertThat(api.send("PUT", ADMIN, body, false).statusCode()).isEqualTo(403);
        var worker = new AdminHttpClient(port);
        worker.login(staff.getEmail());
        assertThat(worker.send("GET", ADMIN, null, false).statusCode()).isEqualTo(403);
        assertThat(worker.send("PUT", ADMIN, body, true).statusCode()).isEqualTo(403);
        assertThat(worker.send("GET", ADMIN + "/uploads/" + UUID.randomUUID(), null, false).statusCode()).isEqualTo(403);
    }
}
