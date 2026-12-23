package vn.memay.promotion;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.memay.catalogue.BookDtos;
import vn.memay.support.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;

class FlashSaleCampaignApiTest extends CatalogueTestSupport {
 @Value("${local.server.port}") int port;AdminHttpClient api;@Autowired PlatformTransactionManager transactions;
 @BeforeEach void client()throws Exception{api=new AdminHttpClient(port);api.login("owner@catalogue.test");}
 static final String BASE="/api/v1/admin/flash-sales";
 BookDtos.BookDetail book(){var b=ready();jdbc.update("update listing set publication_status='PUBLISHED',published_at=current_timestamp where book_copy_id=?",Long.parseLong(b.id()));jdbc.update("update book_copy set weight_g=450 where id=?",Long.parseLong(b.id()));return b;}
 Instant in(long minutes){return Instant.now().plus(minutes,ChronoUnit.MINUTES);}
 Map<String,Object> item(String code,long price){return Map.of("bookCode",code,"salePriceVnd",price);}
 Map<String,Object> body(String name,Instant s,Instant e,List<?> items){var m=new LinkedHashMap<String,Object>();m.put("name",name);m.put("startsAt",s.toString());m.put("endsAt",e.toString());m.put("pricePerKgVnd",80000);m.put("items",items);return m;}
 Map<String,Object> body(String name,Instant s,Instant e,String code,long price){return body(name,s,e,List.of(item(code,price)));}
 java.net.http.HttpResponse<String> post(Object b)throws Exception{return api.send("POST",BASE,json(b),true);}
 java.net.http.HttpResponse<String> put(long id,long version,Map<String,Object> b)throws Exception{var m=new LinkedHashMap<>(b);m.put("version",version);return api.send("PUT",BASE+"/"+id,json(m),true);}
 long audits(String action){return jdbc.queryForObject("select count(*) from audit_event where target_type='FLASH_SALE' and action=?",Long.class,action);}
 long insert(String name,String from,String to,String code){
  long id=jdbc.queryForObject("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values (?,current_timestamp+?::interval,current_timestamp+?::interval,?) returning id",Long.class,name,from,to,owner.getId());
  jdbc.update("insert into flash_sale_campaign_item(campaign_id,listing_id,sale_price_vnd,position) select ?,l.id,6000,0 from listing l join book_copy b on b.id=l.book_copy_id where b.book_code=?",id,code);return id;
 }
 void assertField(java.net.http.HttpResponse<String> r,String field){assertThat(r.statusCode()).isEqualTo(400);assertThat(tree(r).path("fieldErrors").has(field)).as(r.body()).isTrue();}

 @Test void createsListsAndReadsCampaignWithBookInfo()throws Exception{
  var b=book();var r=post(body("Flash Sale 12/12",in(60),in(180),b.bookCode(),6000));assertThat(r.statusCode()).as(r.body()).isEqualTo(201);
  long id=tree(r).path("summary").path("id").asLong();
  var list=tree(api.send("GET",BASE,null,false));assertThat(list.size()).isEqualTo(1);assertThat(list.get(0).path("state").asString()).isEqualTo("UPCOMING");assertThat(list.get(0).path("bookCount").asInt()).isEqualTo(1);
  var d=tree(api.send("GET",BASE+"/"+id,null,false)).path("items").get(0);
  assertThat(d.path("book").path("title").asString()).isEqualTo("Real book");assertThat(d.path("book").path("weightG").asLong()).isEqualTo(450);assertThat(d.path("priceOverridden").asBoolean()).isFalse();assertThat(d.path("salePriceVnd").asLong()).isEqualTo(6000);
  assertThat(d.path("book").path("coverUrl").asString()).isEqualTo("/api/v1/admin/books/"+b.id()+"/media/FRONT/content");
  assertThat(audits("CREATE")).isEqualTo(1);
 }
 @Test void savesManyBooksInGivenOrderAndPointsErrorsAtTheRightRow()throws Exception{
  var a=book();var b=book();var c=book();
  var r=post(body("Nhiều cuốn",in(60),in(180),List.of(item(c.bookCode().toLowerCase(),6000),item(a.bookCode(),5000),item(b.bookCode(),4000))));
  assertThat(r.statusCode()).as(r.body()).isEqualTo(201);var items=tree(r).path("items");
  assertThat(items.size()).isEqualTo(3);
  assertThat(items.get(0).path("book").path("bookCode").asString()).isEqualTo(c.bookCode());assertThat(items.get(0).path("salePriceVnd").asLong()).isEqualTo(6000);
  assertThat(items.get(1).path("book").path("bookCode").asString()).isEqualTo(a.bookCode());assertThat(items.get(2).path("book").path("bookCode").asString()).isEqualTo(b.bookCode());
  assertField(post(body("Thiếu",in(300),in(400),List.of(item(a.bookCode(),5000),item("MM-999999999",5000),item(b.bookCode(),4000)))),"items[1].bookCode");
 }
 @Test void rejectsOverlapWithNamedMessageButAllowsBackToBack()throws Exception{
  var b=book();Instant t=in(60);
  assertThat(post(body("Đợt A",t,t.plus(2,ChronoUnit.HOURS),b.bookCode(),6000)).statusCode()).isEqualTo(201);
  var r=post(body("Đợt B",t.plus(1,ChronoUnit.HOURS),t.plus(3,ChronoUnit.HOURS),b.bookCode(),6000));assertField(r,"startsAt");assertThat(r.body()).contains("Đợt A");
  assertThat(post(body("Đợt C",t.plus(2,ChronoUnit.HOURS),t.plus(4,ChronoUnit.HOURS),b.bookCode(),6000)).statusCode()).isEqualTo(201);
 }
 /** Two owners saving at the same moment: the check cannot see the other campaign yet, only the exclusion constraint can. */
 @Test void campaignSavedAtTheSameMomentIsAnOverlapNotAServerError()throws Exception{
  var b=book();
  try(var other=Executors.newSingleThreadExecutor()){
   var second=new TransactionTemplate(transactions).execute(open->{
    insert("Đợt A","60 minutes","180 minutes",b.bookCode());
    var sent=other.submit(()->post(body("Đợt B",in(90),in(240),b.bookCode(),6000)));
    assertThatThrownBy(()->sent.get(700,TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);return sent;
   });
   var r=second.get(10,TimeUnit.SECONDS);assertField(r,"startsAt");assertThat(r.body()).contains("Trùng thời gian với đợt khác");
  }
  assertThat(jdbc.queryForObject("select count(*) from flash_sale_campaign",Long.class)).isEqualTo(1);
 }
 @Test void validatesItems()throws Exception{
  var b=book();String c=b.bookCode();Instant s=in(60),e=in(120);
  var many=new ArrayList<Map<String,Object>>();for(int i=0;i<201;i++)many.add(item(c+i,6000));
  assertField(post(body("X",s,e,many)),"items");
  assertField(post(body("X",s,e,List.of(item(c,6000),item(c.toLowerCase(),5000)))),"items[1].bookCode");
  assertField(post(body("X",s,e,List.of(item("NOPE-0",6000)))),"items[0].bookCode");
  assertField(post(body("X",s,e,c,10000)),"items[0].salePriceVnd");
  assertField(post(body("X",s,e,List.of())),"items");
  assertField(post(body("",s,e,c,6000)),"name");assertField(post(body("a".repeat(101),s,e,c,6000)),"name");
  jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?",Long.parseLong(b.id()));assertField(post(body("X",s,e,c,6000)),"items[0].bookCode");
  jdbc.update("update listing set publication_status='PUBLISHED' where book_copy_id=?",Long.parseLong(b.id()));jdbc.update("update book_copy set availability='SOLD' where id=?",Long.parseLong(b.id()));assertField(post(body("X",s,e,c,6000)),"items[0].bookCode");
 }
 @Test void runningCampaignKeepsStartAndCannotBeDeleted()throws Exception{
  var b=book();long id=insert("Chạy","-1 hour","1 hour",b.bookCode());
  var cur=tree(api.send("GET",BASE+"/"+id,null,false)).path("summary");long v=cur.path("version").asLong();Instant start=Instant.parse(cur.path("startsAt").asString());Instant end=Instant.parse(cur.path("endsAt").asString());
  assertThat(cur.path("state").asString()).isEqualTo("RUNNING");
  var ok=put(id,v,body("Đổi tên",start,end,b.bookCode(),5000));assertThat(ok.statusCode()).as(ok.body()).isEqualTo(200);assertThat(tree(ok).path("items").get(0).path("salePriceVnd").asLong()).isEqualTo(5000);
  var bad=put(id,v+1,body("Đổi tên",start.minusSeconds(60),end,b.bookCode(),5000));assertThat(bad.statusCode()).isEqualTo(409);assertThat(tree(bad).path("error").asString()).isEqualTo("campaign_state");
  assertField(put(id,v+1,body("Đổi tên",start,Instant.now().minusSeconds(5),b.bookCode(),5000)),"endsAt");
  assertThat(api.send("DELETE",BASE+"/"+id+"?version="+(v+1),null,true).statusCode()).isEqualTo(409);
  var end2=api.send("POST",BASE+"/"+id+"/end",json(Map.of("version",v+1)),true);assertThat(end2.statusCode()).as(end2.body()).isEqualTo(200);assertThat(tree(end2).path("summary").path("state").asString()).isEqualTo("ENDED");assertThat(audits("END")).isEqualTo(1);
 }
 @Test void runningCampaignKeepsSoldRowsButRejectsNewSoldBooks()throws Exception{
  var sold=book();var fresh=book();long id=insert("Đang chạy","-1 hour","1 hour",sold.bookCode());
  jdbc.update("update book_copy set availability='SOLD' where id=?",Long.parseLong(sold.id()));
  var cur=tree(api.send("GET",BASE+"/"+id,null,false)).path("summary");long v=cur.path("version").asLong();Instant start=Instant.parse(cur.path("startsAt").asString());
  var extended=put(id,v,body("Gia hạn",start,in(180),sold.bookCode(),6000));assertThat(extended.statusCode()).as(extended.body()).isEqualTo(200);
  assertThat(tree(extended).path("items").get(0).path("book").path("bookCode").asString()).isEqualTo(sold.bookCode());
  jdbc.update("update book_copy set availability='SOLD' where id=?",Long.parseLong(fresh.id()));
  assertField(put(id,v+1,body("Gia hạn",start,in(180),List.of(item(sold.bookCode(),6000),item(fresh.bookCode(),6000)))),"items[1].bookCode");
 }
 @Test void endedCampaignIsReadOnlyAndUpcomingCanBeDeleted()throws Exception{
  var b=book();long ended=insert("Cũ","-3 hour","-2 hour",b.bookCode());
  assertThat(put(ended,0,body("X",in(-180),in(-120),b.bookCode(),5000)).statusCode()).isEqualTo(409);
  assertThat(api.send("POST",BASE+"/"+ended+"/end",json(Map.of("version",0)),true).statusCode()).isEqualTo(409);
  assertThat(api.send("DELETE",BASE+"/"+ended+"?version=0",null,true).statusCode()).isEqualTo(409);
  long up=insert("Sắp","2 hour","3 hour",b.bookCode());
  assertThat(api.send("DELETE",BASE+"/"+up+"?version=0",null,true).statusCode()).isEqualTo(204);
  assertThat(jdbc.queryForObject("select count(*) from flash_sale_campaign_item where campaign_id=?",Long.class,up)).isZero();assertThat(audits("DELETE")).isEqualTo(1);
 }
 @Test void staleVersionAndStaffAreRejected()throws Exception{
  var b=book();var r=post(body("A",in(60),in(120),b.bookCode(),6000));long id=tree(r).path("summary").path("id").asLong();long before=audits("UPDATE");
  assertThat(put(id,5,body("A2",in(60),in(120),b.bookCode(),6000)).statusCode()).isEqualTo(409);assertThat(audits("UPDATE")).isEqualTo(before);
  api.login("staff@catalogue.test");assertThat(api.send("GET",BASE,null,false).statusCode()).isEqualTo(403);assertThat(post(body("B",in(300),in(360),b.bookCode(),6000)).statusCode()).isEqualTo(403);
 }
 @Test void createWithPastStartRunsImmediately()throws Exception{
  var b=book();var r=post(body("Chạy ngay",in(-5),in(60),b.bookCode(),6000));assertThat(r.statusCode()).as(r.body()).isEqualTo(201);assertThat(tree(r).path("summary").path("state").asString()).isEqualTo("RUNNING");
 }
 @Test void startingInTheMinuteACampaignWasEndedFollowsRightAfterIt()throws Exception{
  var b=book();long first=insert("Đợt một","-3 hour","-2 hour",b.bookCode()),second=insert("Đợt hai","-1 hour","-30 minute",b.bookCode());
  Instant minute=Instant.now().minus(10,ChronoUnit.MINUTES).truncatedTo(ChronoUnit.MINUTES),firstEnd=minute.plusSeconds(12),secondEnd=minute.plusSeconds(37);
  jdbc.update("update flash_sale_campaign set starts_at=?,ends_at=? where id=?",java.sql.Timestamp.from(firstEnd),java.sql.Timestamp.from(secondEnd),second);
  jdbc.update("update flash_sale_campaign set ends_at=? where id=?",java.sql.Timestamp.from(firstEnd),first);
  var r=post(body("Nối tiếp",minute,in(60),b.bookCode(),6000));assertThat(r.statusCode()).as(r.body()).isEqualTo(201);
  assertThat(Instant.parse(tree(r).path("summary").path("startsAt").asString())).isEqualTo(secondEnd);assertThat(tree(r).path("summary").path("state").asString()).isEqualTo("RUNNING");
 }
 @Test void startingAMinuteBeforeACampaignWasEndedIsStillAnOverlap()throws Exception{
  var b=book();long id=insert("Vừa xong","-1 hour","-30 minute",b.bookCode());
  Instant minute=Instant.now().minus(10,ChronoUnit.MINUTES).truncatedTo(ChronoUnit.MINUTES);
  jdbc.update("update flash_sale_campaign set ends_at=? where id=?",java.sql.Timestamp.from(minute.plusSeconds(37)),id);
  var r=post(body("Sớm quá",minute.minusSeconds(60),in(60),b.bookCode(),6000));assertField(r,"startsAt");assertThat(r.body()).contains("Vừa xong");
 }
 @Test void looksUpPastedCodesKeepingOrder()throws Exception{
  var a=book();var b=book();String ca=a.bookCode(),cb=b.bookCode();
  jdbc.update("update listing set publication_status='ARCHIVED' where book_copy_id=?",Long.parseLong(b.id()));jdbc.update("update book_copy set availability='SOLD' where id=?",Long.parseLong(b.id()));
  var codes=List.of(" "+cb.toLowerCase(),ca,"MM-999999",ca.toLowerCase());
  var r=api.send("POST",BASE+"/books",json(Map.of("codes",codes)),true);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
  var t=tree(r);assertThat(t.path("books").size()).isEqualTo(2);assertThat(t.path("books").get(0).path("bookCode").asString()).isEqualTo(cb);assertThat(t.path("books").get(1).path("bookCode").asString()).isEqualTo(ca);
  assertThat(t.path("books").get(0).path("availability").asString()).isEqualTo("SOLD");assertThat(t.path("books").get(1).path("weightG").asLong()).isEqualTo(450);
  assertThat(t.path("notFound").size()).isEqualTo(1);assertThat(t.path("notFound").get(0).asString()).isEqualTo("MM-999999");
  var many=new ArrayList<String>();for(int i=0;i<201;i++)many.add("MM-"+i);assertField(api.send("POST",BASE+"/books",json(Map.of("codes",many)),true),"codes");
  api.login("staff@catalogue.test");assertThat(api.send("POST",BASE+"/books",json(Map.of("codes",codes)),true).statusCode()).isEqualTo(403);
 }
}
