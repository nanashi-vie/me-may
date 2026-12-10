package vn.memay.taxonomy;

import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.catalogue.BookDtos;
import vn.memay.support.*;

class TopicApiIntegrationTest extends CatalogueTestSupport {
    @Value("${local.server.port}")
    int port;

    AdminHttpClient ownerApi, staffApi, anon;

    @BeforeEach
    void setupClients() throws Exception {
        ownerApi = new AdminHttpClient(port);
        ownerApi.login("owner@catalogue.test");
        staffApi = new AdminHttpClient(port);
        staffApi.login("staff@catalogue.test");
        anon = new AdminHttpClient(port);
    }

    private BookDtos.BookDetail publishedBook(String title, String category, boolean withFront) {
        var b = seed(owner, BookFixtures.write(title, category, "BOARD_BOOK".equals(category) ? null : "HARDCOVER",
                45000L, null, null, List.of("AGE_4_6"), List.of()));
        if (withFront) {
            jdbc.update(
                    "insert into book_media(id,book_copy_id,role,state,storage_public_id,alt) values (?,?,?,'ACTIVE',?,?)",
                    UUID.randomUUID(), Long.parseLong(b.id()), "FRONT", "test/" + b.bookCode() + "-front", title);
        }
        jdbc.update("update listing set publication_status='PUBLISHED',published_at=current_timestamp where book_copy_id=?",
                Long.parseLong(b.id()));
        return b;
    }

    private tools.jackson.databind.JsonNode createTopic(String name, String slug, String description,
            String coverBookCode, int sortOrder, boolean active, boolean featuredOnHome) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", name);
        body.put("slug", slug);
        body.put("description", description);
        body.put("coverBookCode", coverBookCode);
        body.put("sortOrder", sortOrder);
        body.put("active", active);
        body.put("featuredOnHome", featuredOnHome);
        var res = ownerApi.send("POST", "/api/v1/admin/topics", json(body), true);
        assertThat(res.statusCode()).as(res.body()).isEqualTo(201);
        return tree(res);
    }

    @Test
    void ownerCrudSlugSyncDeleteAndStaffReadOnlyBoundaries() throws Exception {
        var b = publishedBook("Sách Đá Bóng", "PICTURE_BOOK", true);
        var created = createTopic("Thể thao & Đọc", "", "Mô tả chủ đề thể thao", b.bookCode(), 1, true, true);
        String id = created.path("id").asString();
        assertThat(created.path("slug").asString()).isEqualTo("the-thao-doc");
        assertThat(created.path("coverBookCode").asString()).isEqualTo(b.bookCode());
        assertThat(created.path("coverUrl").asString()).contains("/api/v1/admin/books/" + b.id() + "/media/FRONT/content");

        // Duplicate name or slug rejected with 409
        assertThat(ownerApi.send("POST", "/api/v1/admin/topics", json(Map.of(
                "name", "thể thao & đọc", "slug", "other-slug", "sortOrder", 0, "active", true, "featuredOnHome", false)),
                true).statusCode()).isEqualTo(409);
        assertThat(ownerApi.send("POST", "/api/v1/admin/topics", json(Map.of(
                "name", "Khác tên", "slug", "the-thao-doc", "sortOrder", 0, "active", true, "featuredOnHome", false)),
                true).statusCode()).isEqualTo(409);

        // Assign book to topic and pin it to TOPIC:the-thao-doc
        long listingId = jdbc.queryForObject("select id from listing where book_copy_id=?", Long.class, Long.parseLong(b.id()));
        jdbc.update("insert into listing_topic(listing_id,topic_id) values (?,?)", listingId, Long.parseLong(id));
        var pinRes = ownerApi.send("PUT", "/api/v1/admin/home-featured", json(Map.of(
                "version", 0,
                "shelves", List.of(Map.of("shelfKey", "TOPIC:the-thao-doc", "bookCodes", List.of(b.bookCode()))))),
                true);
        assertThat(pinRes.statusCode()).as(pinRes.body()).isEqualTo(200);

        // STAFF can list, but gets 403 on write operations
        assertThat(staffApi.send("GET", "/api/v1/admin/topics", null, false).statusCode()).isEqualTo(200);
        assertThat(staffApi.send("POST", "/api/v1/admin/topics", json(Map.of(
                "name", "Staff Topic", "slug", "staff-topic", "sortOrder", 0, "active", true, "featuredOnHome", false)),
                true).statusCode()).isEqualTo(403);
        assertThat(staffApi.send("PUT", "/api/v1/admin/topics/" + id, json(Map.of(
                "version", created.path("version").asLong(), "name", "X", "slug", "x", "sortOrder", 0, "active", true,
                "featuredOnHome", false)), true).statusCode()).isEqualTo(403);
        assertThat(staffApi.send("POST", "/api/v1/admin/topics/" + id + "/books/batch",
                json(Map.of("action", "ADD", "codes", List.of(b.bookCode()))), true).statusCode()).isEqualTo(403);
        assertThat(staffApi.send("DELETE", "/api/v1/admin/topics/" + id, null, true).statusCode()).isEqualTo(403);

        // OWNER updates slug -> home_featured_item.shelf_key moves too; stale version -> 409
        var updatedRes = ownerApi.send("PUT", "/api/v1/admin/topics/" + id, json(Map.of(
                "version", created.path("version").asLong(),
                "name", "Thể thao mới",
                "slug", "the-thao-moi",
                "description", "Mô tả mới",
                "coverBookCode", "",
                "sortOrder", 2,
                "active", true,
                "featuredOnHome", true)), true);
        assertThat(updatedRes.statusCode()).as(updatedRes.body()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select count(*) from home_featured_item where shelf_key='TOPIC:the-thao-moi'",
                Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from home_featured_item where shelf_key='TOPIC:the-thao-doc'",
                Integer.class)).isZero();
        assertThat(ownerApi.send("PUT", "/api/v1/admin/topics/" + id, json(Map.of(
                "version", created.path("version").asLong(), "name", "Cũ", "slug", "the-thao-moi", "sortOrder", 2,
                "active", true, "featuredOnHome", true)), true).statusCode()).isEqualTo(409);

        // OWNER deletes topic -> cleans listing_topic & home_featured_item, book remains intact
        var delRes = ownerApi.send("DELETE", "/api/v1/admin/topics/" + id, null, true);
        assertThat(delRes.statusCode()).isEqualTo(204);
        assertThat(jdbc.queryForObject("select count(*) from topic where id=?", Integer.class, Long.parseLong(id))).isZero();
        assertThat(jdbc.queryForObject("select count(*) from listing_topic where topic_id=?", Integer.class, Long.parseLong(id))).isZero();
        assertThat(jdbc.queryForObject("select count(*) from home_featured_item where shelf_key='TOPIC:the-thao-moi'",
                Integer.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from book_copy where id=?", Integer.class, Long.parseLong(b.id()))).isEqualTo(1);
    }

    @Test
    void batchAssignRemoveAdminFilterAndTrashPurge() throws Exception {
        var b1 = publishedBook("Xe cộ 1", "BOARD_BOOK", true);
        var b2 = publishedBook("Xe cộ 2", "BOARD_BOOK", true);
        var trashed = publishedBook("Xe cộ đã xóa", "BOARD_BOOK", true);
        jdbc.update("update book_copy set deleted_at=now() where id=?", Long.parseLong(trashed.id()));

        var topic = createTopic("Phương tiện", "phuong-tien", null, b1.bookCode(), 0, true, false);
        String tid = topic.path("id").asString();

        // > 200 codes rejected
        List<String> over = new ArrayList<>();
        for (int i = 1; i <= 201; i++) over.add(String.format("MM-%06d", i));
        assertThat(ownerApi.send("POST", "/api/v1/admin/topics/" + tid + "/books/batch",
                json(Map.of("action", "ADD", "codes", over)), true).statusCode()).isEqualTo(400);

        // ADD batch with live, duplicate, trashed, and missing codes
        var addRes = ownerApi.send("POST", "/api/v1/admin/topics/" + tid + "/books/batch",
                json(Map.of("action", "ADD",
                        "codes", List.of(b1.bookCode(), b1.bookCode().toLowerCase(Locale.ROOT), trashed.bookCode(), "MM-999999"))),
                true);
        assertThat(addRes.statusCode()).isEqualTo(200);
        var addBody = tree(addRes);
        assertThat(addBody.path("matchedCount").asInt()).isEqualTo(1);
        assertThat(addBody.path("updatedCount").asInt()).isEqualTo(1);
        assertThat(addBody.path("notFoundCodes").get(0).asString()).isEqualTo("MM-999999");
        assertThat(addBody.path("trashedCodes").get(0).asString()).isEqualTo(trashed.bookCode());

        // Idempotent second ADD -> updatedCount = 0
        var addAgain = tree(ownerApi.send("POST", "/api/v1/admin/topics/" + tid + "/books/batch",
                json(Map.of("action", "ADD", "codes", List.of(b1.bookCode()))), true));
        assertThat(addAgain.path("updatedCount").asInt()).isZero();

        // Admin filter ?topic=<id> and ?topic=NONE
        assertThat(tree(staffApi.send("GET", "/api/v1/admin/books?topic=" + tid, null, false))
                .path("items").get(0).path("bookCode").asString()).isEqualTo(b1.bookCode());
        var noneItems = tree(staffApi.send("GET", "/api/v1/admin/books?topic=NONE", null, false)).path("items");
        assertThat(noneItems.size()).isEqualTo(1);
        assertThat(noneItems.get(0).path("bookCode").asString()).isEqualTo(b2.bookCode());

        // Assign b1 also covers trash purge safely (listing_topic deleted & cover_book_copy_id -> null)
        assertThat(ownerApi.send("PATCH", "/api/v1/admin/books/" + b1.id() + "/trash",
                json(Map.of("version", b1.version(), "trashed", true, "ownerPin", OWNER_PIN)), true).statusCode()).isEqualTo(204);
        long vAfterTrash = jdbc.queryForObject("select version from book_copy where id=?", Long.class, Long.parseLong(b1.id()));
        assertThat(ownerApi.send("POST", "/api/v1/admin/books/trash/bulk",
                json(Map.of("items", List.of(Map.of("id", b1.id(), "version", vAfterTrash)), "permanent", true, "ownerPin", OWNER_PIN)),
                true).statusCode()).isEqualTo(204);
        assertThat(jdbc.queryForObject("select count(*) from book_copy where id=?", Integer.class, Long.parseLong(b1.id()))).isZero();
        assertThat(jdbc.queryForObject("select cover_book_copy_id from topic where id=?", Long.class, Long.parseLong(tid))).isNull();

        // REMOVE batch works cleanly
        ownerApi.send("POST", "/api/v1/admin/topics/" + tid + "/books/batch",
                json(Map.of("action", "ADD", "codes", List.of(b2.bookCode()))), true);
        var rmBody = tree(ownerApi.send("POST", "/api/v1/admin/topics/" + tid + "/books/batch",
                json(Map.of("action", "REMOVE", "codes", List.of(b2.bookCode()))), true));
        assertThat(rmBody.path("updatedCount").asInt()).isEqualTo(1);
    }

    @Test
    void publicHomeFourTierCoversHidingEmptyAndSearchFilter() throws Exception {
        var bExplicit = publishedBook("Bìa chỉ định", "PICTURE_BOOK", true);
        var bPinned = publishedBook("Bìa ghim", "PICTURE_BOOK", true);
        var bAvailNewest = publishedBook("Sách mới còn", "PICTURE_BOOK", true);
        var bSoldOnly = publishedBook("Sách hết hàng", "PICTURE_BOOK", true);
        var bNoCover = publishedBook("Không ảnh", "PICTURE_BOOK", false);
        jdbc.update("update book_copy set availability='SOLD' where id=?", Long.parseLong(bSoldOnly.id()));

        // Tier test topics + empty + inactive + collection for home shelf ordering
        var t1 = createTopic("Thể thao", "the-thao", "Sách vận động", bExplicit.bookCode(), 1, true, true);
        var t2 = createTopic("Công chúa", "cong-chua", null, null, 2, true, false);
        var tNoCover = createTopic("Chưa có ảnh", "chua-co-anh", null, null, 3, true, false);
        createTopic("Chưa có sách", "chua-co-sach", null, null, 4, true, false);
        createTopic("Đang ẩn", "dang-an", null, null, 5, false, true);
        long colId = jdbc.queryForObject("insert into collection(name,slug,sort_order,active) values('Combo thử','combo-thu',0,true) returning id", Long.class);
        long bExplicitListing = jdbc.queryForObject("select id from listing where book_copy_id=?", Long.class, Long.parseLong(bExplicit.id()));
        jdbc.update("insert into listing_collection(listing_id,collection_id) values(?,?)", bExplicitListing, colId);

        // Assign bExplicit & bAvailNewest to t1; bSoldOnly & bPinned to t2; bNoCover to tNoCover
        ownerApi.send("POST", "/api/v1/admin/topics/" + t1.path("id").asString() + "/books/batch",
                json(Map.of("action", "ADD", "codes", List.of(bExplicit.bookCode(), bAvailNewest.bookCode()))), true);
        ownerApi.send("POST", "/api/v1/admin/topics/" + t2.path("id").asString() + "/books/batch",
                json(Map.of("action", "ADD", "codes", List.of(bSoldOnly.bookCode(), bPinned.bookCode()))), true);
        ownerApi.send("POST", "/api/v1/admin/topics/" + tNoCover.path("id").asString() + "/books/batch",
                json(Map.of("action", "ADD", "codes", List.of(bNoCover.bookCode()))), true);

        // Pin bPinned on TOPIC:cong-chua (so Tier 2 wins over newer books)
        ownerApi.send("PUT", "/api/v1/admin/home-featured", json(Map.of(
                "version", 0,
                "shelves", List.of(Map.of("shelfKey", "TOPIC:cong-chua", "bookCodes", List.of(bPinned.bookCode()))))), true);

        // Reject pinning book not belonging to topic
        assertThat(ownerApi.send("PUT", "/api/v1/admin/home-featured", json(Map.of(
                "version", 1,
                "shelves", List.of(Map.of("shelfKey", "TOPIC:cong-chua", "bookCodes", List.of(bExplicit.bookCode()))))),
                true).statusCode()).isEqualTo(400);

        // Home check: topicStrip hides tNoCover, chưa có sách, đang ẩn; shelf order puts TOPIC:the-thao before COLLECTION:combo-thu
        var home = tree(anon.send("GET", "/api/v1/home", null, false));
        var strip = home.path("topicStrip");
        assertThat(strip.size()).isEqualTo(2);
        assertThat(strip.get(0).path("slug").asString()).isEqualTo("the-thao");
        assertThat(strip.get(0).path("cover").path("contentPath").asString()).contains("/books/" + bExplicit.slug() + "/media/FRONT");
        assertThat(strip.get(1).path("slug").asString()).isEqualTo("cong-chua");
        assertThat(strip.get(1).path("cover").path("contentPath").asString()).contains("/books/" + bPinned.slug() + "/media/FRONT");

        List<String> shelfHrefs = new ArrayList<>();
        home.path("shelves").forEach(s -> shelfHrefs.add(s.path("href").asString()));
        assertThat(shelfHrefs).contains("/chu-de/the-thao", "/bo-suu-tap/combo-thu");
        assertThat(shelfHrefs.indexOf("/chu-de/the-thao")).isLessThan(shelfHrefs.indexOf("/bo-suu-tap/combo-thu"));

        // Clear explicit cover on t1 -> Tier 3 AVAILABLE newest wins
        ownerApi.send("PUT", "/api/v1/admin/topics/" + t1.path("id").asString(), json(Map.of(
                "version", t1.path("version").asLong(), "name", "Thể thao", "slug", "the-thao",
                "description", "Sách vận động", "coverBookCode", "", "sortOrder", 1, "active", true, "featuredOnHome", true)),
                true);
        var stripAfterClear = tree(anon.send("GET", "/api/v1/home", null, false)).path("topicStrip");
        assertThat(stripAfterClear.get(0).path("cover").path("contentPath").asString())
                .contains("/books/" + bAvailNewest.slug() + "/media/FRONT");

        // /api/v1/topics and /api/v1/taxonomy hide 0-published-book topics & inactive topics
        var publicTopics = anon.send("GET", "/api/v1/topics", null, false);
        assertThat(publicTopics.body()).contains("the-thao", "cong-chua", "chua-co-anh").doesNotContain("chua-co-sach", "dang-an");
        assertThat(anon.send("GET", "/api/v1/taxonomy", null, false).body()).contains("the-thao").doesNotContain("chua-co-sach", "dang-an");

        // /api/v1/topics/{slug} returns 200 for active, 404 for inactive or missing
        var tpRes = tree(anon.send("GET", "/api/v1/topics/the-thao", null, false));
        assertThat(tpRes.path("topic").path("description").asString()).isEqualTo("Sách vận động");
        assertThat(tpRes.path("books").path("totalElements").asInt()).isEqualTo(2);
        assertThat(anon.send("GET", "/api/v1/topics/dang-an", null, false).statusCode()).isEqualTo(404);
        assertThat(anon.send("GET", "/api/v1/topics/khong-ton-tai", null, false).statusCode()).isEqualTo(404);

        // /api/v1/books?topic=a,b OR semantics & search q & suggest matching topic name
        var filtered = tree(anon.send("GET", "/api/v1/books?topic=the-thao,chua-co-anh", null, false));
        assertThat(filtered.path("totalElements").asInt()).isEqualTo(3);
        var qMatch = tree(anon.send("GET", "/api/v1/books?q=" + java.net.URLEncoder.encode("Thể thao", java.nio.charset.StandardCharsets.UTF_8), null, false));
        assertThat(qMatch.path("totalElements").asInt()).isEqualTo(2);
        assertThat(qMatch.path("items").get(0).path("topics").get(0).path("slug").asString()).isEqualTo("the-thao");

        var suggest = tree(anon.send("GET", "/api/v1/books/suggest?q=" + java.net.URLEncoder.encode("Thể", java.nio.charset.StandardCharsets.UTF_8), null, false));
        assertThat(suggest.path("topics").size()).isEqualTo(1);
        assertThat(suggest.path("topics").get(0).path("slug").asString()).isEqualTo("the-thao");
    }

    @Test
    void adminAutoSortOrderFourTierCoversAndReorderEndpoint() throws Exception {
        var bExplicit = publishedBook("Bìa riêng", "PICTURE_BOOK", true);
        var bAuto = publishedBook("Bìa tự động", "PICTURE_BOOK", true);

        // Omitting sortOrder auto-appends 0, 1, 2...
        var t1Res = ownerApi.send("POST", "/api/v1/admin/topics", json(Map.of(
                "name", "Khủng long", "slug", "", "active", true, "featuredOnHome", true)), true);
        assertThat(t1Res.statusCode()).as(t1Res.body()).isEqualTo(201);
        var t1 = tree(t1Res);

        var t2Res = ownerApi.send("POST", "/api/v1/admin/topics", json(Map.of(
                "name", "Công chúa", "slug", "", "coverBookCode", bExplicit.bookCode(),
                "active", true, "featuredOnHome", true)), true);
        assertThat(t2Res.statusCode()).as(t2Res.body()).isEqualTo(201);
        var t2 = tree(t2Res);

        var tHidden = tree(ownerApi.send("POST", "/api/v1/admin/topics", json(Map.of(
                "name", "Ẩn tạm", "slug", "", "active", false, "featuredOnHome", false)), true));

        assertThat(t1.path("sortOrder").asInt()).isEqualTo(0);
        assertThat(t2.path("sortOrder").asInt()).isEqualTo(1);
        assertThat(tHidden.path("sortOrder").asInt()).isEqualTo(2);

        // Assign books: t1 gets bAuto (no coverBookCode), t2 gets bExplicit
        ownerApi.send("POST", "/api/v1/admin/topics/" + t1.path("id").asString() + "/books/batch",
                json(Map.of("action", "ADD", "codes", List.of(bAuto.bookCode()))), true);
        ownerApi.send("POST", "/api/v1/admin/topics/" + t2.path("id").asString() + "/books/batch",
                json(Map.of("action", "ADD", "codes", List.of(bExplicit.bookCode()))), true);

        // Admin list resolves 4-tier coverUrl and visibleOnHome
        var adminListBefore = tree(ownerApi.send("GET", "/api/v1/admin/topics", null, false));
        assertThat(adminListBefore.size()).isEqualTo(3);
        assertThat(adminListBefore.get(0).path("visibleOnHome").asBoolean()).isTrue();
        assertThat(adminListBefore.get(0).path("coverUrl").asString())
                .contains("/api/v1/admin/books/" + bAuto.id() + "/media/FRONT/content");
        assertThat(adminListBefore.get(1).path("visibleOnHome").asBoolean()).isTrue();
        assertThat(adminListBefore.get(1).path("coverUrl").asString())
                .contains("/api/v1/admin/books/" + bExplicit.id() + "/media/FRONT/content");
        assertThat(adminListBefore.get(2).path("visibleOnHome").asBoolean()).isFalse();
        assertThat(adminListBefore.get(2).path("coverUrl").isNull()).isTrue();

        // Update without sortOrder preserves existing sortOrder (1)
        var t2Updated = tree(ownerApi.send("PUT", "/api/v1/admin/topics/" + t2.path("id").asString(), json(Map.of(
                "version", t2.path("version").asLong(),
                "name", "Công chúa nhỏ",
                "slug", t2.path("slug").asString(),
                "coverBookCode", bExplicit.bookCode(),
                "active", true,
                "featuredOnHome", true)), true));
        assertThat(t2Updated.path("sortOrder").asInt()).isEqualTo(1);

        // STAFF cannot reorder -> 403
        assertThat(staffApi.send("PUT", "/api/v1/admin/topics/reorder",
                json(Map.of("orderedIds", List.of(Long.parseLong(t2.path("id").asString()), Long.parseLong(t1.path("id").asString())))),
                true).statusCode()).isEqualTo(403);

        // Duplicate or unknown ID -> 400
        assertThat(ownerApi.send("PUT", "/api/v1/admin/topics/reorder",
                json(Map.of("orderedIds", List.of(Long.parseLong(t1.path("id").asString()), Long.parseLong(t1.path("id").asString())))),
                true).statusCode()).isEqualTo(400);
        assertThat(ownerApi.send("PUT", "/api/v1/admin/topics/reorder",
                json(Map.of("orderedIds", List.of(999999L))), true).statusCode()).isEqualTo(400);

        // OWNER reorders active topics [t2, t1] -> tHidden stays last; public strip & shelves match
        var reorderRes = ownerApi.send("PUT", "/api/v1/admin/topics/reorder",
                json(Map.of("orderedIds", List.of(Long.parseLong(t2.path("id").asString()), Long.parseLong(t1.path("id").asString())))),
                true);
        assertThat(reorderRes.statusCode()).as(reorderRes.body()).isEqualTo(200);
        var reordered = tree(reorderRes);
        assertThat(reordered.get(0).path("id").asString()).isEqualTo(t2.path("id").asString());
        assertThat(reordered.get(0).path("sortOrder").asInt()).isEqualTo(0);
        assertThat(reordered.get(1).path("id").asString()).isEqualTo(t1.path("id").asString());
        assertThat(reordered.get(1).path("sortOrder").asInt()).isEqualTo(1);
        assertThat(reordered.get(2).path("id").asString()).isEqualTo(tHidden.path("id").asString());
        assertThat(reordered.get(2).path("sortOrder").asInt()).isEqualTo(2);

        var homeAfter = tree(anon.send("GET", "/api/v1/home", null, false));
        assertThat(homeAfter.path("topicStrip").get(0).path("slug").asString()).isEqualTo("cong-chua");
        assertThat(homeAfter.path("topicStrip").get(1).path("slug").asString()).isEqualTo("khung-long");

        List<String> shelfHrefsAfter = new ArrayList<>();
        homeAfter.path("shelves").forEach(s -> shelfHrefsAfter.add(s.path("href").asString()));
        assertThat(shelfHrefsAfter.indexOf("/chu-de/cong-chua")).isLessThan(shelfHrefsAfter.indexOf("/chu-de/khung-long"));
    }
}
