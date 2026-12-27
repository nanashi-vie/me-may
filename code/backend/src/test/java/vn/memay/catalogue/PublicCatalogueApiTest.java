package vn.memay.catalogue;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;
class PublicCatalogueApiTest extends CatalogueTestSupport {
 @Value("${local.server.port}") int port; AdminHttpClient anon;
 @BeforeEach void client(){anon=new AdminHttpClient(port);}
 private BookDtos.BookDetail published(){var b=ready();jdbc.update("update listing set publication_status='PUBLISHED',published_at='2026-01-01T00:00:00Z' where book_copy_id=?",Long.parseLong(b.id()));return b;}
 @Test void lookupPreservesOrderDeduplicatesAndNeverExposesHiddenBooks()throws Exception{
  var first=published();var sold=published();var draft=ready();var hidden=published();
  jdbc.update("update book_copy set availability='SOLD' where id=?",Long.parseLong(sold.id()));
  jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?",Long.parseLong(hidden.id()));
  var r=anon.send("GET","/api/v1/books/lookup?code="+sold.bookCode()+"&code="+draft.bookCode()+"&code="+first.bookCode()+"&code="+sold.bookCode()+"&code="+hidden.bookCode()+"&code=MM-999999999",null,false);
  assertThat(r.statusCode()).isEqualTo(200);var body=tree(r);assertThat(body.size()).isEqualTo(2);
  assertThat(body.get(0).path("bookCode").asString()).isEqualTo(sold.bookCode());assertThat(body.get(0).path("availability").asString()).isEqualTo("SOLD");
  assertThat(body.get(1).path("bookCode").asString()).isEqualTo(first.bookCode());
  assertThat(r.body()).doesNotContain(draft.bookCode(),hidden.bookCode(),"storagePublicId","sourceRef","version");
  assertThat(r.headers().firstValue("cache-control").orElse("")).contains("no-store");assertThat(r.headers().firstValue("x-memay-server-time").map(java.time.Instant::parse)).isPresent();
 }
 @Test void detailExposesReadableUrlSlugAndSitemapListsOnlyPublishedBooks()throws Exception{
  var pub=published();var draft=ready();var hidden=published();var deleted=published();
  jdbc.update("update book_copy set title='Đường về nhà' where id=?",Long.parseLong(pub.id()));
  jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?",Long.parseLong(hidden.id()));
  jdbc.update("update book_copy set deleted_at=now() where id=?",Long.parseLong(deleted.id()));
  String urlSlug="duong-ve-nha-"+pub.bookCode().toLowerCase(Locale.ROOT);
  var detail=anon.send("GET","/api/v1/books/"+pub.slug(),null,false);
  assertThat(tree(detail).path("urlSlug").asString()).isEqualTo(urlSlug);
  var r=anon.send("GET","/api/v1/sitemap",null,false);assertThat(r.statusCode()).isEqualTo(200);
  var paths=new ArrayList<String>();tree(r).forEach(e->paths.add(e.path("path").asString()));
  assertThat(paths).contains("/","/sach","/sach/"+urlSlug);
  assertThat(paths).contains("/chinh-sach-bao-mat","/dieu-khoan-su-dung","/van-chuyen-doi-tra","/ve-chung-toi").doesNotContain("/lien-he");
  assertThat(r.body()).doesNotContain(draft.bookCode().toLowerCase(Locale.ROOT),hidden.bookCode().toLowerCase(Locale.ROOT),deleted.bookCode().toLowerCase(Locale.ROOT));
  tree(r).forEach(e->{if(e.path("path").asString().startsWith("/sach/"))assertThat(e.path("lastModified").asString()).isNotEmpty();});
 }
 @Test void lookupValidatesBoundedCanonicalCodesAndSupportsMoreThanSixDigits()throws Exception{
  var b=published();jdbc.update("update book_copy set book_code='MM-1000000' where id=?",Long.parseLong(b.id()));
  var large=anon.send("GET","/api/v1/books/lookup?code=MM-1000000",null,false);assertThat(large.statusCode()).isEqualTo(200);assertThat(tree(large).get(0).path("bookCode").asString()).isEqualTo("MM-1000000");
  assertThat(anon.send("GET","/api/v1/books/lookup?code=MM-9223372036854775807",null,false).statusCode()).isEqualTo(200);
  for(String query:List.of("","?code=","?code=MM-000000","?code=MM-1","?code=MM-0000001","?code=mm-000001","?code=MM-9223372036854775808","?code=MM-000001&code=invalid","?"+String.join("&",Collections.nCopies(101,"code=MM-000001")))){
   var r=anon.send("GET","/api/v1/books/lookup"+query,null,false);assertThat(r.statusCode()).as(query).isEqualTo(400);assertThat(r.headers().firstValue("cache-control").orElse("")).contains("no-store");
  }
  assertThat(anon.send("GET","/api/v1/books/lookup?"+String.join("&",Collections.nCopies(100,"code=MM-1000000")),null,false).statusCode()).isEqualTo(200);
 }
 /** A card shows the front cover only, and never the description: both made a page of cards several times larger. */
 @Test void listsSendOnlyWhatACardShows()throws Exception{
  var b=published();jdbc.update("update listing set description='Mô tả dài' where book_copy_id=?",Long.parseLong(b.id()));
  var detail=tree(anon.send("GET","/api/v1/books/"+b.slug(),null,false));
  assertThat(detail.path("media").size()).isEqualTo(3);assertThat(detail.path("description").asString()).isEqualTo("Mô tả dài");
  var lists=List.of(tree(anon.send("GET","/api/v1/books",null,false)).path("items"),
    tree(anon.send("GET","/api/v1/home",null,false)).path("shelves").get(0).path("books"),
    tree(anon.send("GET","/api/v1/books/lookup?code="+b.bookCode(),null,false)));
  for(var books:lists){
   var card=books.get(0);assertThat(card.path("bookCode").asString()).isEqualTo(b.bookCode());
   assertThat(card.path("media").size()).isEqualTo(1);assertThat(card.path("media").get(0).path("role").asString()).isEqualTo("FRONT");
   assertThat(card.path("description").isNull()).isTrue();
  }
 }
 @Test void anonymousOnlySeesPublishedIncludingSold()throws Exception{
  var draft=ready();var pub=published();jdbc.update("update book_copy set availability='SOLD' where id=?",Long.parseLong(pub.id()));
  var r=anon.send("GET","/api/v1/books",null,false);assertThat(r.statusCode()).isEqualTo(200);assertThat(tree(r).path("totalElements").asInt()).isEqualTo(1);assertThat(r.body()).contains(pub.bookCode(),"SOLD").doesNotContain(draft.bookCode(),"sourceRef","storagePublicId","version","readingLevelBasis");assertThat(r.headers().firstValue("cache-control").orElse("")).contains("no-store");assertThat(r.headers().firstValue("x-memay-server-time").map(java.time.Instant::parse)).isPresent();
  assertThat(anon.send("GET","/api/v1/books/"+draft.slug(),null,false).statusCode()).isEqualTo(404);
  var detail=anon.send("GET","/api/v1/books/"+pub.slug(),null,false);assertThat(tree(detail).path("media").size()).isEqualTo(3);
  jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?",Long.parseLong(pub.id()));
  assertThat(anon.send("GET","/api/v1/books/"+pub.slug(),null,false).statusCode()).isEqualTo(404);
  assertThat(anon.send("GET","/api/v1/books/"+pub.slug()+"/media/FRONT",null,false).statusCode()).isEqualTo(404);
 }
 @Test void combinesAgeOrWithCategoryAndBindingAndLiteralQuery()throws Exception{
  var a=published();var b=published();jdbc.update("update book_copy set binding='PAPERBACK',title='100% O_Reilly' where id=?",Long.parseLong(a.id()));
  jdbc.update("update listing_age_group set age_group='AGE_7_9' where listing_id=(select id from listing where book_copy_id=?)",Long.parseLong(a.id()));
  for(String query:List.of("age=AGE_4_6&age=AGE_7_9&category=PICTURE_BOOK&binding=ALL","category=PICTURE_BOOK"))assertThat(tree(anon.send("GET","/api/v1/books?"+query,null,false)).path("totalElements").asInt()).isEqualTo(2);
  for(String query:List.of("q=%25","q=_","q="+a.bookCode().toLowerCase(Locale.ROOT),"binding=PAPERBACK&category=PICTURE_BOOK"))assertThat(tree(anon.send("GET","/api/v1/books?"+query,null,false)).path("totalElements").asInt()).isEqualTo(1);
  assertThat(tree(anon.send("GET","/api/v1/books?category=BOARD_BOOK&binding=HARDCOVER",null,false)).path("totalElements").asInt()).isZero();
 }
 @Test void stablePagingPriceAndBadFilters()throws Exception{
  for(int i=0;i<22;i++)published();
  var first=tree(anon.send("GET","/api/v1/books?sort=price_asc",null,false));var next=tree(anon.send("GET","/api/v1/books?sort=price_asc&page=1",null,false));assertThat(first.path("items").size()).isEqualTo(20);assertThat(next.path("items").size()).isEqualTo(2);assertThat(first.path("items").get(19).path("bookCode").asString()).isNotEqualTo(next.path("items").get(0).path("bookCode").asString());
  for(String q:List.of("page=-1","sort=arbitrary","age=INVALID","category=INVALID","q="+"x".repeat(201)))assertThat(anon.send("GET","/api/v1/books?"+q,null,false).statusCode()).as(q).isEqualTo(400);
 }
 @Test void taxonomyAndContactNoFakeLinks()throws Exception{
  assertThat(anon.send("GET","/api/v1/taxonomy",null,false).statusCode()).isEqualTo(200);
  var contact=anon.send("GET","/api/v1/contact",null,false);assertThat(contact.statusCode()).isEqualTo(200);assertThat(tree(contact).path("hotlineUrl").isNull()).isTrue();
  assertThat(anon.send("GET","/api/v1/admin/books",null,false).statusCode()).isEqualTo(401);
 }

 @Test void anonymousCachePolicyLastsFiveMinutesWithoutASale() throws Exception {
  var policy = tree(anon.send("GET", "/api/v1/cache-policy", null, false));
  var now = java.time.Instant.parse(policy.path("serverNow").asString());
  var expiry = java.time.Instant.parse(policy.path("expiresAt").asString());
  assertThat(java.time.Duration.between(now, expiry)).isEqualTo(java.time.Duration.ofMinutes(5));
 }

 @Test void anonymousCachePolicyStopsBeforeTheNextSaleTransition() throws Exception {
  jdbc.update("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values('Soon',current_timestamp+interval '10 seconds',current_timestamp+interval '1 hour',(select min(id) from admin_user))");
  var response = anon.send("GET", "/api/v1/cache-policy", null, false);
  assertThat(response.statusCode()).isEqualTo(200);
  assertThat(response.headers().firstValue("cache-control").orElse("")).contains("no-store");
  var policy = tree(response);
  var now = java.time.Instant.parse(policy.path("serverNow").asString());
  var expiry = java.time.Instant.parse(policy.path("expiresAt").asString());
  assertThat(java.time.Duration.between(now, expiry).toMillis()).isBetween(1L, 10000L);
  assertThat(policy.path("enabled").asBoolean()).isFalse();
 }

 @Test void relatedReturnsBooksWithSamePublisherAndCategoryExcludingCurrent() throws Exception {
  var b1 = published();
  var b2 = published();
  var b3 = published();
  var b4 = ready();
  jdbc.update("update book_copy set publisher='Kim Đồng' where id in (?, ?, ?)", Long.parseLong(b1.id()), Long.parseLong(b2.id()), Long.parseLong(b4.id()));
  jdbc.update("update listing set category_id=(select id from category where code='BOARD_BOOK') where book_copy_id=?", Long.parseLong(b2.id()));
  jdbc.update("update book_copy set publisher='Nhã Nam' where id=?", Long.parseLong(b3.id()));

  var res = anon.send("GET", "/api/v1/books/" + b1.slug() + "/related", null, false);
  assertThat(res.statusCode()).isEqualTo(200);
  var body = tree(res);
  var pubBooks = body.path("samePublisherBooks");
  assertThat(pubBooks.size()).isEqualTo(1);
  assertThat(pubBooks.get(0).path("bookCode").asString()).isEqualTo(b2.bookCode());

  var catBooks = body.path("sameCategoryBooks");
  assertThat(catBooks.size()).isEqualTo(1);
  assertThat(catBooks.get(0).path("bookCode").asString()).isEqualTo(b3.bookCode());

  assertThat(anon.send("GET", "/api/v1/books/non-existent-slug/related", null, false).statusCode()).isEqualTo(404);

  var noPub = published();
  jdbc.update("update book_copy set publisher=null where id=?", Long.parseLong(noPub.id()));
  var resNoPub = anon.send("GET", "/api/v1/books/" + noPub.slug() + "/related", null, false);
  assertThat(resNoPub.statusCode()).isEqualTo(200);
  assertThat(tree(resNoPub).path("samePublisherBooks").size()).isEqualTo(0);
 }

 @Test void searchQueryMatchesPublisher() throws Exception {
  var b = published();
  jdbc.update("update book_copy set publisher='Usborne Publishing' where id=?", Long.parseLong(b.id()));
  var res = anon.send("GET", "/api/v1/books?q=Usborne", null, false);
  assertThat(res.statusCode()).isEqualTo(200);
  assertThat(tree(res).path("totalElements").asInt()).isEqualTo(1);
  assertThat(tree(res).path("items").get(0).path("bookCode").asString()).isEqualTo(b.bookCode());
 }

 @Test void suggestReturnsKeywordsAndPublishedBooksOnly() throws Exception {
  var prefix = published();
  var contains = published();
  var draft = ready();
  jdbc.update("update book_copy set title='Peppa Pig Goes Swimming', publisher='Ladybird', author='Neville Astley' where id=?", Long.parseLong(prefix.id()));
  jdbc.update("update book_copy set title='My First Peppa Book', publisher='Usborne' where id=?", Long.parseLong(contains.id()));
  jdbc.update("update book_copy set title='Peppa Secret Draft' where id=?", Long.parseLong(draft.id()));

  var empty = anon.send("GET", "/api/v1/books/suggest?q=", null, false);
  assertThat(empty.statusCode()).isEqualTo(200);
  assertThat(tree(empty).path("keywords").size()).isZero();
  assertThat(tree(empty).path("books").size()).isZero();

  var res = anon.send("GET", "/api/v1/books/suggest?q=peppa", null, false);
  assertThat(res.statusCode()).isEqualTo(200);
  var body = tree(res);
  assertThat(body.path("books").size()).isEqualTo(2);
  assertThat(body.path("books").get(0).path("bookCode").asString()).isEqualTo(prefix.bookCode());
  assertThat(body.path("books").get(0).path("cover").path("role").asString()).isEqualTo("FRONT");
  assertThat(body.path("keywords").get(0).asString()).isEqualTo("Peppa Pig Goes Swimming");
  assertThat(res.body()).doesNotContain(draft.bookCode(), "Peppa Secret Draft");

  var byAuthor = anon.send("GET", "/api/v1/books/suggest?q=Neville", null, false);
  assertThat(byAuthor.statusCode()).isEqualTo(200);
  assertThat(tree(byAuthor).path("books").size()).isEqualTo(1);
  assertThat(tree(byAuthor).path("keywords").get(0).asString()).isEqualTo("Neville Astley");

  assertThat(anon.send("GET", "/api/v1/books/suggest?q=" + "x".repeat(201), null, false).statusCode()).isEqualTo(400);
 }
 private int count(String query)throws Exception{var r=anon.send("GET","/api/v1/"+query,null,false);assertThat(r.statusCode()).as(query+r.body()).isEqualTo(200);var t=tree(r);return (t.has("books")?t.path("books"):t).path("totalElements").asInt();}
 private void price(BookDtos.BookDetail b,long min,long max){jdbc.update("update listing set price_min_vnd=?,price_max_vnd=? where book_copy_id=?",min,max,Long.parseLong(b.id()));}
 private long listing(BookDtos.BookDetail b){return jdbc.queryForObject("select id from listing where book_copy_id=?",Long.class,Long.parseLong(b.id()));}

 @Test void filtersByThePriceOnTheCardWithHalfOpenRanges()throws Exception{
  var a=published();var b=published();var c=published();var d=published();
  price(a,29999,60000);price(b,30000,49999);price(c,50000,50000);price(d,100000,120000);
  assertThat(count("books?price=UNDER_30K")).isEqualTo(1);assertThat(count("books?price=FROM_30K_TO_50K")).isEqualTo(1);
  assertThat(count("books?price=FROM_50K_TO_100K")).isEqualTo(1);assertThat(count("books?price=FROM_100K")).isEqualTo(1);
  assertThat(count("books?price=UNDER_30K&price=FROM_100K")).isEqualTo(2);
  jdbc.update("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values('Now',current_timestamp-interval '1 hour',current_timestamp+interval '1 hour',(select min(id) from admin_user))");
  jdbc.update("insert into flash_sale_campaign_item(campaign_id,listing_id,sale_price_vnd,position) values((select max(id) from flash_sale_campaign),?,20000,0)",listing(d));
  assertThat(count("books?price=UNDER_30K")).isEqualTo(2);assertThat(count("books?price=FROM_100K")).isZero();
 }
 @Test void combinesLevelAndFeatureOnEveryListing()throws Exception{
  var a=published();var b=published();var c=published();
  jdbc.update("update listing set reading_level='A1' where id=?",listing(a));jdbc.update("update listing set reading_level='B1' where id=?",listing(b));jdbc.update("update listing set reading_level=null where id=?",listing(c));
  for(var book:List.of(a,c))jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,'FLAP',1)",listing(book));
  jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,'SOUND',1)",listing(b));
  assertThat(count("books?level=A1&level=B1")).isEqualTo(2);assertThat(count("books?feature=FLAP")).isEqualTo(2);assertThat(count("books?feature=FLAP&feature=SOUND")).isEqualTo(3);
  assertThat(count("books?feature=FLAP&level=A1")).isEqualTo(1);assertThat(count("books?feature=UNKNOWN")).isZero();
  jdbc.update("insert into topic(name,slug,active) values('Chủ đề','chu-de',true)");
  for(var book:List.of(a,b)){jdbc.update("insert into listing_topic(listing_id,topic_id) select ?,id from topic where slug='chu-de'",listing(book));}
  for(String path:List.of("topics/chu-de")){assertThat(count(path)).isEqualTo(2);assertThat(count(path+"?feature=FLAP&level=A1")).isEqualTo(1);assertThat(count(path+"?price=FROM_100K&price=UNDER_30K&level=A2")).isZero();}
  for(String q:List.of("price=CHEAP","level=Z9"))assertThat(anon.send("GET","/api/v1/books?"+q,null,false).statusCode()).as(q).isEqualTo(400);
 }
 @Test void bindingWorksWithoutCategoryAndHardcoverIncludesBoardBooks()throws Exception{
  var paper=published();var hard=published();var board=published();
  jdbc.update("update book_copy set binding='PAPERBACK' where id=?",Long.parseLong(paper.id()));jdbc.update("update book_copy set binding='HARDCOVER' where id=?",Long.parseLong(hard.id()));
  jdbc.update("update book_copy set binding=null where id=?",Long.parseLong(board.id()));jdbc.update("update listing set category_id=(select id from category where code='BOARD_BOOK') where id=?",listing(board));
  assertThat(count("books?binding=PAPERBACK")).isEqualTo(1);assertThat(count("books?binding=HARDCOVER")).isEqualTo(2);
  assertThat(count("books?binding=HARDCOVER&category=PICTURE_BOOK")).isEqualTo(1);assertThat(count("books?binding=PAPERBACK&category=BOARD_BOOK")).isEqualTo(1);
 }
 @Test void publicTaxonomyOffersOnlyLevelsAndFeaturesOfPublishedBooks()throws Exception{
  var shown=published();var draft=ready();
  jdbc.update("update listing set reading_level='A2' where id=?",listing(shown));jdbc.update("update listing set reading_level='C2' where id=?",listing(draft));
  jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,'FLAP',1)",listing(shown));jdbc.update("insert into listing_feature(listing_id,feature_code,position) values(?,'SOUND',1)",listing(draft));
  var t=tree(anon.send("GET","/api/v1/taxonomy",null,false));
  assertThat(t.path("readingLevels").size()).isEqualTo(1);assertThat(t.path("readingLevels").get(0).path("code").asString()).isEqualTo("A2");
  assertThat(t.path("features").size()).isEqualTo(1);assertThat(t.path("features").get(0).path("code").asString()).isEqualTo("FLAP");
  assertThat(t.path("ageGroups").size()).isEqualTo(4);assertThat(t.path("categories").size()).isEqualTo(9);
 }
}
