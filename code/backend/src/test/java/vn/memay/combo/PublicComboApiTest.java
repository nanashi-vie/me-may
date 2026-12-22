package vn.memay.combo;
import org.junit.jupiter.api.*;
import tools.jackson.databind.JsonNode;
import vn.memay.support.AdminHttpClient;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;
class PublicComboApiTest extends ComboTestSupport {
 AdminHttpClient anon;
 @BeforeEach void anonymous(){anon=new AdminHttpClient(port);}
 void publish(List<Long> books){for(long b:books)jdbc.update("update listing set publication_status='PUBLISHED',published_at='2026-01-01T00:00:00Z' where book_copy_id=?",b);}
 JsonNode combo(String name,Long price,String status,List<Long> books)throws Exception{return created(body(name,price,status,books,List.of(image())));}
 JsonNode page(JsonNode c){return tree(page(c.path("code").asString()));}
 java.net.http.HttpResponse<String> page(String code){try{return anon.send("GET","/api/v1/combos/"+code,null,false);}catch(Exception e){throw new IllegalStateException(e);}}
 List<String> listed()throws Exception{var r=anon.send("GET","/api/v1/combos",null,false);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);return ids(tree(r).path("items"),"code");}
 @Test void listShowsOnlyCompletePublishedCombos()throws Exception{
  var a=combo("Một",15000L,"PUBLISHED",books(2,1));var gone=combo("Hết",15000L,"PUBLISHED",books(2,1));
  var hidden=combo("Ẩn",15000L,"HIDDEN",books(2,1));var retired=combo("Cũ",15000L,"PUBLISHED",books(2,1));
  jdbc.update("update combo set status='RETIRED' where id=?",retired.path("id").asLong());
  stock(Long.parseLong(gone.path("books").get(0).path("bookCopyId").asString()),0);
  var later=combo("Sau",15000L,"PUBLISHED",books(2,1));
  assertThat(listed()).containsExactly(later.path("code").asString(),a.path("code").asString());
  var r=tree(anon.send("GET","/api/v1/combos",null,false));
  assertThat(r.path("totalElements").asLong()).isEqualTo(2);assertThat(r.path("size").asInt()).isEqualTo(20);
  var card=r.path("items").get(1);
  assertThat(card.path("urlSlug").asString()).isEqualTo("mot-"+a.path("code").asString().toLowerCase());
  assertThat(card.path("itemCount").asInt()).isEqualTo(2);assertThat(card.path("priceVnd").asLong()).isEqualTo(15000);
  assertThat(card.path("cover").path("src").asString()).startsWith("/api/v1/combos/"+a.path("code").asString()+"/images/");
  assertThat(hidden.path("code").asString()).isNotIn(listed());
 }
 @Test void soldOutPageStaysOpen()throws Exception{
  var books=books(2,1);var published=combo("Hết hàng",15000L,"PUBLISHED",books);stock(books.get(0),0);
  var hidden=combo("Ẩn",null,"HIDDEN",List.of());var retired=combo("Cũ",15000L,"PUBLISHED",books(2,1));
  jdbc.update("update combo set status='RETIRED' where id=?",retired.path("id").asLong());
  assertThat(page(published.path("code").asString()).statusCode()).isEqualTo(200);
  assertThat(page(published.path("code").asString().toLowerCase()).statusCode()).isEqualTo(200);
  assertThat(page(hidden.path("code").asString()).statusCode()).isEqualTo(404);
  assertThat(page(retired.path("code").asString()).statusCode()).isEqualTo(404);
  assertThat(page("CB-999999").statusCode()).isEqualTo(404);
  assertThat(listed()).isEmpty();
  for(var c:List.of(hidden,retired)){
   var image=jdbc.queryForObject("select media_id from combo_image where combo_id=?",UUID.class,c.path("id").asLong());
   assertThat(anon.send("GET","/api/v1/combos/"+c.path("code").asString()+"/images/"+image+"/content",null,false).statusCode()).as(c.path("status").asString()).isEqualTo(404);
  }
  var foreign=image();
  assertThat(anon.send("GET","/api/v1/combos/"+published.path("code").asString()+"/images/"+foreign+"/content",null,false).statusCode()).isEqualTo(404);
  var own=jdbc.queryForObject("select media_id from combo_image where combo_id=?",UUID.class,published.path("id").asLong());
  assertThat(anon.send("GET","/api/v1/combos/"+retired.path("code").asString()+"/images/"+own+"/content",null,false).statusCode()).isEqualTo(404);
 }
 @Test void hiddenBookShowsOnlyItsTitle()throws Exception{
  var books=books(2,1);publish(books.subList(0,1));
  var c=combo("Có sách ẩn",15000L,"PUBLISHED",books);var p=page(c);
  var shown=p.path("books").get(0);var hidden=p.path("books").get(1);
  assertThat(shown.path("bookCode").asString()).isEqualTo(code(books.get(0)));assertThat(shown.path("urlSlug").asString()).endsWith(code(books.get(0)).toLowerCase());
  assertThat(shown.path("priceMinVnd").asLong()).isEqualTo(10000);
  assertThat(hidden.path("title").asString()).isEqualTo("Sách 1");
  for(String k:List.of("bookCode","urlSlug","priceMinVnd","priceMaxVnd","salePriceVnd","cover"))assertThat(hidden.path(k).isNull()).as(k).isTrue();
  assertThat(p.toString()).doesNotContain(code(books.get(1)));
  assertThat(p.path("description").asString()).isEqualTo("Mô tả");
  assertThat(p.path("combo").path("referenceVnd").isNull()).isTrue();assertThat(p.path("combo").path("savingVnd").isNull()).isTrue();assertThat(p.path("referenceVnd").isNull()).isTrue();
  assertThat(tree(anon.send("GET","/api/v1/combos",null,false)).path("items").get(0).path("referenceVnd").isNull()).isTrue();
 }
 @Test void responseHasNoInternalFields()throws Exception{
  var books=books(2,1);publish(books);var c=combo("Sạch",15000L,"PUBLISHED",books);
  sell(c,books.get(0));
  for(String body:List.of(page(c.path("code").asString()).body(),anon.send("GET","/api/v1/combos",null,false).body()))
   for(String k:List.of("version","stock","blockers","sold","createdBy","sourceComboId","availability","savingPercent","inStock"))assertThat(body).as(k).doesNotContain("\""+k+"\"");
 }
 @Test void bookPageListsItsCombos()throws Exception{
  var a=book("Trùng tên",1);var b=book("Trùng tên",1);var other=book("Phần khác",1);publish(List.of(a,b,other));
  var c=combo("Có A",15000L,"PUBLISHED",List.of(a,other));
  String slug=jdbc.queryForObject("select slug from listing where book_copy_id=?",String.class,a);
  var related=tree(anon.send("GET","/api/v1/books/"+slug+"/related",null,false));
  assertThat(ids(related.path("combos"),"code")).containsExactly(c.path("code").asString());
  String slugB=jdbc.queryForObject("select slug from listing where book_copy_id=?",String.class,b);
  assertThat(tree(anon.send("GET","/api/v1/books/"+slugB+"/related",null,false)).path("combos").size()).isZero();
  stock(other,0);
  assertThat(tree(anon.send("GET","/api/v1/books/"+slug+"/related",null,false)).path("combos").size()).isZero();
 }
 @Test void relatedCombosShareATopicAndExcludeItself()throws Exception{
  long topic=jdbc.queryForObject("insert into topic(slug,name) values('chu-de-x','Chủ đề X') returning id",Long.class);
  var mine=combo("Mine",15000L,"PUBLISHED",books(2,1));var sharing=combo("Sharing",15000L,"PUBLISHED",books(2,1));var apart=combo("Apart",15000L,"PUBLISHED",books(2,1));
  for(var c:List.of(mine,sharing))jdbc.update("insert into combo_topic(combo_id,topic_id) values(?,?)",c.path("id").asLong(),topic);
  assertThat(ids(page(mine).path("related"),"code")).containsExactly(sharing.path("code").asString());
  assertThat(page(apart).path("related").size()).isZero();
 }
 @Test void sitemapHasCombos()throws Exception{
  var books=books(2,1);var c=combo("Tên combo",15000L,"PUBLISHED",books);var hidden=combo("Ẩn",null,"HIDDEN",List.of());
  stock(books.get(0),0);
  var paths=new ArrayList<String>();tree(anon.send("GET","/api/v1/sitemap",null,false)).forEach(e->paths.add(e.path("path").asString()));
  assertThat(paths).contains("/combo-sach","/combo-sach/ten-combo-"+c.path("code").asString().toLowerCase());
  assertThat(paths).noneMatch(p->p.contains(hidden.path("code").asString().toLowerCase()));
 }
 @Test void savingFollowsTheShownPrice()throws Exception{
  var books=books(4,1);publish(books);
  var c=combo("Tiết kiệm",35000L,"PUBLISHED",books);
  assertThat(page(c).path("combo").path("referenceVnd").asLong()).isEqualTo(40000);
  assertThat(page(c).path("combo").path("savingVnd").asLong()).isEqualTo(5000);
  var cheap=combo("Giá lẻ",40000L,"PUBLISHED",books);
  assertThat(page(cheap).path("combo").path("savingVnd").isNull()).isTrue();
  long campaign=jdbc.queryForObject("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values ('S',current_timestamp-interval '1 hour',current_timestamp+interval '1 hour',?) returning id",Long.class,owner.getId());
  for(int i=0;i<4;i++)jdbc.update("insert into flash_sale_campaign_item(campaign_id,listing_id,sale_price_vnd,position) select ?,l.id,6000,? from listing l where l.book_copy_id=?",campaign,i,books.get(i));
  var p=page(c);
  assertThat(p.path("combo").path("referenceVnd").asLong()).isEqualTo(24000);assertThat(p.path("combo").path("savingVnd").isNull()).isTrue();
  assertThat(p.path("books").get(0).path("salePriceVnd").asLong()).isEqualTo(6000);
 }
}
