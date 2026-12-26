package vn.memay.dashboard;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.*;
import vn.memay.order.OrderValidation;
import vn.memay.support.*;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.List;
import static org.assertj.core.api.Assertions.*;
@Import(PublicMetricsTest.FixedClock.class)
class PublicMetricsTest extends CatalogueTestSupport {
 static final Clock FIXED=Clock.fixed(Instant.parse("2026-12-03T05:00:00Z"),ZoneOffset.UTC);
 @TestConfiguration static class FixedClock {@Bean @Primary Clock metricsClock(){return FIXED;}}
 @Value("${local.server.port}") int port;
 LocalDate today(){return LocalDate.now(FIXED.withZone(OrderValidation.ZONE));}
 long visits(){var l=jdbc.queryForList("select visits from site_visit_daily where day=?",Long.class,today());return l.isEmpty()?0:l.get(0);}
 @Test void visitCountsOncePerCallWithoutLogin()throws Exception{
  var a=new AdminHttpClient(port);
  assertThat(a.send("POST","/api/v1/metrics/visit",null,false).statusCode()).isEqualTo(204);
  assertThat(a.send("POST","/api/v1/metrics/visit",null,false).statusCode()).isEqualTo(204);
  assertThat(visits()).isEqualTo(2);
 }
 /** One home gets a whole /64, so its addresses share one limit. */
 @Test void addressesOfOneIpv6NetworkShareTheirLimit(){
  assertThat(PublicMetricsController.network("2001:db8:1:2:aaaa::1")).isEqualTo(PublicMetricsController.network("2001:db8:1:2:bbbb:0:0:9"));
  assertThat(PublicMetricsController.network("2001:db8:1:2::1")).isNotEqualTo(PublicMetricsController.network("2001:db8:1:3::1"));
  assertThat(PublicMetricsController.network("203.0.113.7")).isEqualTo("203.0.113.7");
  assertThat(PublicMetricsController.network("not:an address")).isEqualTo("not:an address");
 }
 @Test void bookViewCountsOnlyPublishedBooks()throws Exception{
  var a=new AdminHttpClient(port);var pub=ready();var hidden=ready();
  jdbc.update("update listing set publication_status='PUBLISHED' where book_copy_id=?",Long.parseLong(pub.id()));
  jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?",Long.parseLong(hidden.id()));
  assertThat(a.send("POST","/api/v1/metrics/book-views/"+pub.bookCode(),null,false).statusCode()).isEqualTo(204);
  assertThat(a.send("POST","/api/v1/metrics/book-views/"+hidden.bookCode(),null,false).statusCode()).isEqualTo(204);
  assertThat(a.send("POST","/api/v1/metrics/book-views/MM-NOPE",null,false).statusCode()).isEqualTo(204);
  assertThat(jdbc.queryForList("select book_copy_id from book_view_daily where views=1",Long.class)).containsExactly(Long.parseLong(pub.id()));
  assertThat(jdbc.queryForObject("select count(*) from book_view_daily",Long.class)).isEqualTo(1);
 }
 @Test void noCsrfTokenNeeded()throws Exception{
  assertThat(new AdminHttpClient(port).send("POST","/api/v1/metrics/visit",null,false).statusCode()).isEqualTo(204);
 }
 @Test void rateLimitStopsCountingButStill204()throws Exception{
  var c=HttpClient.newHttpClient();
  for(int i=0;i<61;i++){
   var r=c.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api/v1/metrics/visit")).header("CF-Connecting-IP","203.0.113.9").POST(HttpRequest.BodyPublishers.noBody()).build(),HttpResponse.BodyHandlers.ofString());
   assertThat(r.statusCode()).isEqualTo(204);
  }
  assertThat(visits()).isEqualTo(60);
 }
 @Test void storesNoViewerData(){
  assertThat(cols("site_visit_daily")).containsExactlyInAnyOrder("day","visits");
  assertThat(cols("book_view_daily")).containsExactlyInAnyOrder("day","book_copy_id","views");
 }
 List<String> cols(String t){return jdbc.queryForList("select column_name from information_schema.columns where table_schema=current_schema() and table_name=?",String.class,t);}
}
