package vn.memay.common;

import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.OrderTestSupport;
import static org.assertj.core.api.Assertions.assertThat;
import static vn.memay.support.AdminHttpClient.*;

/** Every delete of a book, customer or order asks for the owner PIN; restoring does not. */
class TrashOwnerPinApiTest extends OrderTestSupport {
    @Value("${local.server.port}") int port;
    private AdminHttpClient api;

    @BeforeEach void login() throws Exception {
        api = new AdminHttpClient(port);
        api.login("owner@catalogue.test");
    }

    private Map<String, Object> record(String kind) {
        long id = switch (kind) {
            case "books" -> Long.parseLong(ready().id());
            case "customers" -> customer();
            default -> draft();
        };
        if (kind.equals("customers")) jdbc.update("update customer set status='ARCHIVED' where id=?", id);
        return Map.of("id", Long.toString(id), "version", version(kind, id));
    }

    private static String table(String kind) {
        return switch (kind) { case "books" -> "book_copy"; case "customers" -> "customer"; default -> "orders"; };
    }

    private long version(String kind, Object id) {
        return jdbc.queryForObject("select version from " + table(kind) + " where id=?", Long.class, Long.parseLong(id.toString()));
    }

    private long count(String kind, String condition) {
        return jdbc.queryForObject("select count(*) from " + table(kind) + " where " + condition, Long.class);
    }

    private HttpResponse<String> move(String kind, Object id, boolean trashed, String pin) throws Exception {
        var body = new HashMap<String, Object>(Map.of("version", version(kind, id), "trashed", trashed));
        if (pin != null) body.put("ownerPin", pin);
        return api.send("PATCH", "/api/v1/admin/" + kind + "/" + id + "/trash", json(body), true);
    }

    private HttpResponse<String> purge(String kind, Object id, String pin) throws Exception {
        var body = new HashMap<String, Object>(Map.of("items", List.of(Map.of("id", id, "version", version(kind, id)))));
        if (kind.equals("books")) body.put("permanent", true);
        if (pin != null) body.put("ownerPin", pin);
        return api.send("POST", "/api/v1/admin/" + kind + (kind.equals("books") ? "/trash/bulk" : "/trash/purge"), json(body), true);
    }

    private static void refused(HttpResponse<String> response, int status, String error) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(tree(response).path("error").asString()).isEqualTo(error);
    }

    private int failures() {
        return jdbc.queryForObject("select failures from owner_pin_credential where admin_user_id=?", Integer.class, owner.getId());
    }

    @ParameterizedTest @ValueSource(strings = {"books", "customers", "orders"})
    void movingToTrashNeedsTheRightPinAndRestoringNeedsNone(String kind) throws Exception {
        var id = record(kind).get("id");
        refused(move(kind, id, true, null), 400, "validation_error");
        refused(move(kind, id, true, "12ab"), 400, "validation_error");
        assertThat(failures()).isZero();
        refused(move(kind, id, true, "000000"), 422, "incorrect_pin");
        assertThat(failures()).isEqualTo(1);
        assertThat(count(kind, "deleted_at is not null")).isZero();

        assertThat(move(kind, id, true, OWNER_PIN).statusCode()).isEqualTo(204);
        assertThat(failures()).isZero();
        assertThat(move(kind, id, false, null).statusCode()).isEqualTo(204);
        assertThat(count(kind, "deleted_at is null")).isEqualTo(1);
    }

    @ParameterizedTest @ValueSource(strings = {"books", "customers", "orders"})
    void purgingNeedsTheRightPin(String kind) throws Exception {
        var id = record(kind).get("id");
        assertThat(move(kind, id, true, OWNER_PIN).statusCode()).isEqualTo(204);
        refused(purge(kind, id, null), 400, "validation_error");
        refused(purge(kind, id, "000000"), 422, "incorrect_pin");
        assertThat(count(kind, "deleted_at is not null")).isEqualTo(1);
        assertThat(purge(kind, id, OWNER_PIN).statusCode()).isEqualTo(204);
        assertThat(count(kind, "true")).isZero();
    }

    @Test void oneSubmittedPinCoversAWholeBookBatch() throws Exception {
        var items = List.of(record("books"), record("books"));
        String path = "/api/v1/admin/books/trash/bulk";
        refused(api.send("POST", path, json(Map.of("items", items, "permanent", false)), true), 400, "validation_error");
        refused(api.send("POST", path, json(Map.of("items", items, "permanent", false, "ownerPin", "000000")), true), 422, "incorrect_pin");
        assertThat(count("books", "deleted_at is not null")).isZero();
        assertThat(api.send("POST", path, json(Map.of("items", items, "permanent", false, "ownerPin", OWNER_PIN)), true).statusCode()).isEqualTo(204);
        assertThat(count("books", "deleted_at is not null")).isEqualTo(2);
    }

    @Test void fiveWrongPinsLockDeletingAndAMissingPinBlocksIt() throws Exception {
        var id = record("orders").get("id");
        for (int i = 0; i < 4; i++) refused(move("orders", id, true, "000000"), 422, "incorrect_pin");
        refused(move("orders", id, true, "000000"), 429, "pin_locked");
        refused(move("orders", id, true, OWNER_PIN), 429, "pin_locked");
        jdbc.update("delete from owner_pin_credential");
        refused(move("orders", id, true, OWNER_PIN), 423, "owner_pin_missing");
        assertThat(count("orders", "deleted_at is null")).isEqualTo(1);
    }
}
