package vn.memay.catalogue;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;
import java.time.Instant;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;
class FlashSaleApiTest extends CatalogueTestSupport {
 @Value("${local.server.port}") int port;AdminHttpClient api,anon;
 @BeforeEach void client()throws Exception{api=new AdminHttpClient(port);api.login("owner@catalogue.test");anon=new AdminHttpClient(port);}
 long campaign(String name,String starts,String ends){return jdbc.queryForObject("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values(?,current_timestamp+?::interval,current_timestamp+?::interval,(select min(id) from admin_user)) returning id",Long.class,name,starts,ends);}
 void item(long campaign,BookDtos.BookDetail b,long price){jdbc.update("insert into flash_sale_campaign_item(campaign_id,listing_id,sale_price_vnd,position) values(?,(select id from listing where book_copy_id=?),?,0)",campaign,Long.parseLong(b.id()),price);}
 BookDtos.BookDetail published(){var b=ready();jdbc.update("update listing set publication_status='PUBLISHED',published_at=current_timestamp where book_copy_id=?",Long.parseLong(b.id()));return b;}
 @Test void activeSaleChangesDetailListAndFlashPricesAndStopsOnExpiry()throws Exception{
  var b=published();item(campaign("Live","-1 minute","1 hour"),b,7000);
  for(String path:List.of("/api/v1/books/"+b.slug(),"/api/v1/books","/api/v1/flash-sale","/api/v1/books/lookup?code="+b.bookCode())){
   var data=anon.send("GET",path,null,false);assertThat(data.statusCode()).isEqualTo(200);assertThat(data.body()).contains("\"salePriceVnd\":7000","\"priceMinVnd\":10000","\"priceMaxVnd\":10000").doesNotContain("storagePublicId","sourceRef");
  }
  jdbc.update("update flash_sale_campaign set ends_at=current_timestamp-interval '1 second',starts_at=current_timestamp-interval '1 hour'");
  assertThat(tree(anon.send("GET","/api/v1/books/"+b.slug(),null,false)).path("priceMinVnd").asLong()).isEqualTo(10000);
  assertThat(tree(anon.send("GET","/api/v1/books/lookup?code="+b.bookCode(),null,false)).get(0).path("priceMinVnd").asLong()).isEqualTo(10000);
  assertThat(tree(anon.send("GET","/api/v1/flash-sale",null,false)).path("items").size()).isZero();
 }
 @Test void soldHiddenOrInvalidDiscountNeverShowsSale()throws Exception{
  var b=published();item(campaign("Live","-1 minute","1 hour"),b,7000);
  jdbc.update("update book_copy set availability='SOLD' where id=?",Long.parseLong(b.id()));
  assertThat(tree(anon.send("GET","/api/v1/books/"+b.slug(),null,false)).path("priceMinVnd").asLong()).isEqualTo(10000);
  assertThat(tree(anon.send("GET","/api/v1/flash-sale",null,false)).path("items").size()).isZero();
  jdbc.update("update book_copy set availability='AVAILABLE' where id=?",Long.parseLong(b.id()));jdbc.update("update listing set price_min_vnd=6000 where book_copy_id=?",Long.parseLong(b.id()));
  assertThat(tree(anon.send("GET","/api/v1/books/"+b.slug(),null,false)).path("priceMinVnd").asLong()).isEqualTo(6000);
  jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?",Long.parseLong(b.id()));assertThat(tree(anon.send("GET","/api/v1/flash-sale",null,false)).path("items").size()).isZero();
 }
 @Test void runningCampaignPricesBooksAndHidesUpcomingDetails()throws Exception{
  var b=published();item(campaign("Live","-1 minute","1 hour"),b,6000);
  var f=tree(anon.send("GET","/api/v1/flash-sale",null,false));
  assertThat(f.path("items").get(0).path("salePriceVnd").asLong()).isEqualTo(6000);assertThat(f.path("upcoming").isNull()).isTrue();
  assertThat(tree(anon.send("GET","/api/v1/books/"+b.slug(),null,false)).path("salePriceVnd").asLong()).isEqualTo(6000);
 }
 @Test void upcomingCampaignExposesOnlyNameAndStart()throws Exception{
  var b=published();long id=campaign("Sap mo","2 hours","3 hours");item(id,b,5000);
  var r=anon.send("GET","/api/v1/flash-sale",null,false);var f=tree(r);
  assertThat(f.path("items").size()).isZero();assertThat(f.path("endsAt").isNull()).isTrue();
  assertThat(f.path("upcoming").path("name").asString()).isEqualTo("Sap mo");
  var starts=jdbc.queryForObject("select starts_at from flash_sale_campaign where id=?",java.sql.Timestamp.class,id).toInstant();
  assertThat(Instant.parse(f.path("upcoming").path("startsAt").asString())).isEqualTo(starts);
  assertThat(r.body()).doesNotContain(b.bookCode(),"5000");
 }
 @Test void backToBackStillReportsNextCampaign()throws Exception{
  campaign("A","-1 hour","1 hour");jdbc.update("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) select 'B',ends_at,ends_at+interval '1 hour',created_by from flash_sale_campaign where name='A'");
  assertThat(tree(anon.send("GET","/api/v1/flash-sale",null,false)).path("upcoming").path("name").asString()).isEqualTo("B");
  jdbc.update("delete from flash_sale_campaign");campaign("A","-1 hour","1 hour");campaign("B","2 hours","3 hours");
  assertThat(tree(anon.send("GET","/api/v1/flash-sale",null,false)).path("upcoming").isNull()).isTrue();
 }
 @Test void cachePolicyExpiresAtNextCampaignBoundary()throws Exception{
  campaign("Soon","10 seconds","1 hour");
  var p=tree(anon.send("GET","/api/v1/cache-policy",null,false));
  var ms=java.time.Duration.between(Instant.parse(p.path("serverNow").asString()),Instant.parse(p.path("expiresAt").asString())).toMillis();
  assertThat(ms).isBetween(1L,10000L);
 }
}
