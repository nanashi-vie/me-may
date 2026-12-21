package vn.memay.combo;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;
class ComboStockTest extends ComboTestSupport {
 private JsonNode listed(String query)throws Exception{var r=api.send("GET",ROOT+query,null,false);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);return tree(r);}
 @Test void stockDrivesInStock()throws Exception{
  var books=books(2,1);var c=created(body("Tồn",15000L,"PUBLISHED",books,List.of(image())));
  assertThat(listed("").path("items").get(0).path("inStock").asBoolean()).isTrue();
  stock(books.get(0),0);
  var row=listed("").path("items").get(0);
  assertThat(row.path("inStock").asBoolean()).isFalse();
  assertThat(row.path("blockers").get(0).path("bookCode").asString()).isEqualTo(code(books.get(0)));
  assertThat(row.path("blockers").get(0).path("reason").asString()).isEqualTo("OUT_OF_STOCK");
  jdbc.update("update book_copy set deleted_at=now() where id=?",books.get(1));
  assertThat(ids(get(c).path("blockers"),"reason")).containsExactly("OUT_OF_STOCK","TRASHED");
  assertThat(get(c).path("books").get(1).path("trashed").asBoolean()).isTrue();
  stock(books.get(0),1);jdbc.update("update book_copy set deleted_at=null where id=?",books.get(1));
  var back=get(c);assertThat(back.path("inStock").asBoolean()).isTrue();assertThat(back.path("blockers").size()).isZero();
 }
 @Test void sharedBooksNameTheOtherPublishedCombos()throws Exception{
  long shared=book("Chung",1);
  var a=created(body("A",15000L,"PUBLISHED",List.of(shared,book("Riêng A",1)),List.of(image())));
  var b=created(body("B",15000L,"PUBLISHED",List.of(shared,book("Riêng B",1)),List.of(image())));
  created(body("Ẩn",null,"HIDDEN",List.of(shared),List.of()));
  assertThat(get(a).path("books").get(0).path("sharedWith").get(0).asString()).isEqualTo(b.path("code").asString());
  assertThat(get(b).path("books").get(0).path("sharedWith").get(0).asString()).isEqualTo(a.path("code").asString());
  assertThat(get(a).path("books").get(1).path("sharedWith").size()).isZero();
  var picked=listed("/books?ids="+shared+"&exclude="+a.path("id").asString());
  assertThat(picked.get(0).path("sharedWith").get(0).asString()).isEqualTo(b.path("code").asString());
  assertThat(listed("/books?ids="+shared).get(0).path("sharedWith").size()).isEqualTo(2);
  stock(shared,2);
  assertThat(get(a).path("books").get(0).path("sharedWith").size()).isZero();
  assertThat(listed("/books?ids="+shared).get(0).path("sharedWith").size()).isEqualTo(2);
 }
 @Test void referencePriceUsesTheRunningFlashSale()throws Exception{
  var books=books(2,1);jdbc.update("update listing set publication_status='PUBLISHED',published_at=now() where book_copy_id=?",books.get(0));
  long campaign=jdbc.queryForObject("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values('Live',now()-interval '1 minute',now()+interval '1 hour',?) returning id",Long.class,owner.getId());
  jdbc.update("insert into flash_sale_campaign_item(campaign_id,listing_id,sale_price_vnd,position) values(?,(select id from listing where book_copy_id=?),7000,0)",campaign,books.get(0));
  var c=created(body("Sale",15000L,"HIDDEN",books,List.of()));
  assertThat(c.path("books").get(0).path("salePriceVnd").asLong()).isEqualTo(7000);
  assertThat(c.path("books").get(0).path("referenceVnd").asLong()).isEqualTo(7000);
  assertThat(c.path("referenceVnd").asLong()).isEqualTo(17000);assertThat(c.path("savingVnd").asLong()).isEqualTo(2000);
  jdbc.update("update listing set price_min_vnd=null,price_max_vnd=null where book_copy_id=?",books.get(1));
  assertThat(get(c).path("referenceVnd").isNull()).isTrue();
 }
 @Test void listFilters()throws Exception{
  var kids=created(body("Combo Thiếu Nhi",null,"HIDDEN",List.of(),List.of()));
  var tales=created(body("Truyện cổ tích",15000L,"PUBLISHED",books(2,1),List.of(image())));
  var outBooks=books(2,1);var science=created(body("Sách khoa học",15000L,"PUBLISHED",outBooks,List.of(image())));
  stock(outBooks.get(0),0);
  assertThat(ids(listed("").path("items"),"code")).containsExactly(science.path("code").asString(),tales.path("code").asString(),kids.path("code").asString());
  assertThat(ids(listed("?q=thieu%20nhi").path("items"),"id")).containsExactly(kids.path("id").asString());
  assertThat(ids(listed("?q="+tales.path("code").asString().toLowerCase()).path("items"),"id")).containsExactly(tales.path("id").asString());
  assertThat(ids(listed("?status=PUBLISHED").path("items"),"id")).containsExactly(science.path("id").asString(),tales.path("id").asString());
  assertThat(ids(listed("?status=PUBLISHED&stock=OUT").path("items"),"id")).containsExactly(science.path("id").asString());
  assertThat(ids(listed("?stock=IN").path("items"),"id")).containsExactly(tales.path("id").asString());
  var page=listed("?page=1&size=2");
  assertThat(page.path("totalElements").asLong()).isEqualTo(3);assertThat(page.path("totalPages").asInt()).isEqualTo(2);
  assertThat(ids(page.path("items"),"id")).containsExactly(kids.path("id").asString());
  assertThat(api.send("GET",ROOT+"?stock=MAYBE",null,false).statusCode()).isEqualTo(400);
 }
}
