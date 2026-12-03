package vn.memay.dashboard;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.AdminHttpClient;
import vn.memay.support.CatalogueTestSupport;
import java.time.LocalDate;
import java.time.ZoneId;
import static org.assertj.core.api.Assertions.assertThat;

class DashboardAccessTest extends CatalogueTestSupport {
    @Value("${local.server.port}") int port;

    String url(String from, String to) { return "/api/v1/admin/dashboard?from=" + from + "&to=" + to; }

    @Test void ownerOnly() throws Exception {
        String today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).toString();
        var anonymous = new AdminHttpClient(port);
        assertThat(anonymous.send("GET", url(today, today), null, false).statusCode()).isEqualTo(401);
        var staffClient = new AdminHttpClient(port);
        staffClient.login("staff@catalogue.test");
        assertThat(staffClient.send("GET", url(today, today), null, false).statusCode()).isEqualTo(403);
        var ownerClient = new AdminHttpClient(port);
        ownerClient.login("owner@catalogue.test");
        var ok = ownerClient.send("GET", url(today, today), null, false);
        assertThat(ok.statusCode()).isEqualTo(200);
        assertThat(AdminHttpClient.tree(ok).path("weekdayBooks").size()).isEqualTo(7);
        for (String bad : new String[] {url("nope", today), url(today, "2020-01-01"), "/api/v1/admin/dashboard"}) {
            var r = ownerClient.send("GET", bad, null, false);
            assertThat(r.statusCode()).isEqualTo(400);
            assertThat(AdminHttpClient.tree(r).path("fieldErrors").has("range") || r.body().contains("range")).isTrue();
        }
    }
}
