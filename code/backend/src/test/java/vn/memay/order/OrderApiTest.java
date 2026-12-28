package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import static vn.memay.support.AdminHttpClient.*;
import static org.assertj.core.api.Assertions.*;
class OrderApiTest extends OrderTestSupport {
 @Value("${local.server.port}") int port;
 private static final String BASE="/api/v1/admin/orders";
 private AdminHttpClient api()throws Exception{var a=new AdminHttpClient(port);a.login("owner@catalogue.test");return a;}
 @Test void removedEndpointsAreGone()throws Exception{
  var a=api();long id=draft();
  for(String action:List.of("fail","resend","abort-resend"))assertThat(a.send("POST",BASE+"/"+id+"/"+action,json(Map.of("version",0,"requestId",UUID.randomUUID(),"reason","x")),true).statusCode()).as(action).isIn(404,405);
 }
 @Test void ownerPagesStaffSeesNoOrderData()throws Exception{
  var a=api();var ids=new ArrayList<Long>();for(int i=0;i<25;i++){long id=draft();manual(id,100000,1,250);ids.add(id);}
  jdbc.update("update orders set status='KEEPING',keep_started_at=current_timestamp,keep_until=? where id in (?,?)",Timestamp.from(OrderValidation.keepUntil(Instant.now(),2)),ids.get(0),ids.get(1));
  var r=a.send("GET",BASE,null,false);assertThat(r.statusCode()).isEqualTo(200);assertThat(r.headers().firstValue("cache-control")).contains("no-store");assertThat(tree(r).path("items").size()).isEqualTo(20);assertThat(tree(r).path("totalElements").asLong()).isEqualTo(25);
  var stats=tree(a.send("GET",BASE+"/stats?status=KEEPING&size=1",null,false));assertThat(stats.path("keeping").asLong()).isEqualTo(2);
  a.login("staff@catalogue.test");for(String path:List.of(BASE,BASE+"/stats",BASE+"/catalog",BASE+"/catalog-match?title=book",BASE+"/"+ids.getFirst()))assertThat(a.send("GET",path,null,false).statusCode()).isEqualTo(403);
 }
 @Test void soldOutKeepsReservationAndRemovalReturnsKeptCopy()throws Exception{
  var a=api();var b=ready();jdbc.update("update book_variant set stock=3 where book_copy_id=?",Long.parseLong(b.id()));
  var made=a.send("POST",BASE,json(Map.of("customerId",Long.toString(customer()),"fulfillmentType","KEEP","requestId",UUID.randomUUID())),true);String id=tree(made).path("id").asString();
  assertThat(a.send("POST",BASE+"/"+id+"/items",json(Map.of("version",0,"requestId",UUID.randomUUID(),"sourceType","CATALOG","bookCopyId",b.id(),"unitPriceVnd",75000,"quantity",1,"unitWeightGrams",250,"lotLabel","L")),true).statusCode()).isEqualTo(200);
  assertThat(a.send("POST",BASE+"/"+id+"/keep",json(Map.of("version",1,"requestId",UUID.randomUUID(),"allowInsufficientDeposit",true,"reason","Owner exception")),true).statusCode()).isEqualTo(200);
  var kept=queries.detail(Long.parseLong(b.id()),owner);assertThat(kept.totalStock()).isEqualTo(2);
  assertThat(a.send("POST","/api/v1/admin/books/sold-out",json(Map.of("items",List.of(Map.of("id",b.id(),"version",kept.version())))),true).statusCode()).isEqualTo(200);
  assertThat(queries.detail(Long.parseLong(b.id()),owner).totalStock()).isZero();
  assertThat(jdbc.queryForObject("select quantity from order_reservation where book_copy_id=? and state='ACTIVE'",Long.class,Long.parseLong(b.id()))).isEqualTo(1);
  String item=tree(a.send("GET",BASE+"/"+id,null,false)).path("items").get(0).path("id").asString();
  assertThat(a.send("DELETE",BASE+"/"+id+"/items/"+item,json(Map.of("version",2,"requestId",UUID.randomUUID(),"reason","Customer removed book")),true).statusCode()).isEqualTo(200);
  var returned=queries.detail(Long.parseLong(b.id()),owner);assertThat(returned.totalStock()).isEqualTo(1);assertThat(returned.availability()).isEqualTo(vn.memay.catalogue.BookDtos.Availability.AVAILABLE);
 }
 @Test void apiCreateKeepAndDeleteRequiresReasonBody()throws Exception{
  var a=api();var b=ready();var made=a.send("POST",BASE,json(Map.of("customerId",Long.toString(customer()),"fulfillmentType","KEEP","requestId",UUID.randomUUID())),true);assertThat(made.statusCode()).isEqualTo(201);String id=tree(made).path("id").asString();assertThat(tree(made).path("id").isString()).isTrue();assertThat(tree(made).path("orderCode").asString()).startsWith("DH-");
  assertThat(a.send("POST",BASE+"/"+id+"/items",json(Map.of("version",0,"requestId",UUID.randomUUID(),"sourceType","CATALOG","bookCopyId",b.id(),"unitPriceVnd",75000,"quantity",1,"unitWeightGrams",250,"lotLabel","L")),true).statusCode()).isEqualTo(200);
  assertThat(a.send("POST",BASE+"/"+id+"/keep",json(Map.of("version",1,"requestId",UUID.randomUUID(),"allowInsufficientDeposit",true,"reason","Owner exception")),true).statusCode()).isEqualTo(200);
  var candidate=tree(a.send("GET",BASE+"/catalog?q="+b.bookCode(),null,false)).path("items").get(0);assertThat(candidate.path("reservedQuantity").asLong()).isEqualTo(1);assertThat(candidate.path("stock").asLong()).isZero();assertThat(candidate.path("totalStock").asLong()).isEqualTo(1);
  var detail=tree(a.send("GET",BASE+"/"+id,null,false));String item=detail.path("items").get(0).path("id").asString();
  assertThat(a.send("DELETE",BASE+"/"+id+"/items/"+item,json(Map.of("version",2,"requestId",UUID.randomUUID())),true).statusCode()).isEqualTo(400);
  var body=Map.of("version",2,"requestId",UUID.randomUUID(),"reason","Customer removed book");assertThat(a.send("DELETE",BASE+"/"+id+"/items/"+item,json(body),true).statusCode()).isEqualTo(200);
  assertThat(tree(a.send("GET",BASE+"/"+id,null,false)).path("items").size()).isZero();assertThat(queries.detail(Long.parseLong(b.id()),owner).totalStock()).isEqualTo(1);
 }
 @Test void queryDateRangeAndLiteralSearchAreSafe()throws Exception{
  var a=api();long included=draft(),excluded=draft();jdbc.update("update orders set created_at='2026-11-17T16:59:59Z' where id=?",included);jdbc.update("update orders set created_at='2026-11-17T17:00:00Z' where id=?",excluded);
  var page=tree(a.send("GET",BASE+"?createdFrom=2026-11-17&createdTo=2026-11-17",null,false));assertThat(page.path("totalElements").asLong()).isEqualTo(1);assertThat(page.path("items").get(0).path("id").asString()).isEqualTo(Long.toString(included));
  assertThat(tree(a.send("GET",BASE+"?q=%25",null,false)).path("totalElements").asLong()).isZero();
  assertThat(tree(a.send("GET",BASE+"?q=%27%20OR%201%3D1--",null,false)).path("totalElements").asLong()).isZero();
  for(String query:List.of("size=101","page=-1","status=BAD","keepWarning=BAD","createdFrom=2026-11-18&createdTo=2026-11-17"))assertThat(a.send("GET",BASE+"?"+query,null,false).statusCode()).isEqualTo(400);
 }
 @Test void numericFieldsNeverCoerceFractionStringsOrBooleans()throws Exception{
  var a=api();long id=draft();
  for(Object bad:List.of(1.5,"1000",true)){
   var body=new HashMap<String,Object>();body.put("version",0);body.put("requestId",UUID.randomUUID());body.put("sourceType","MANUAL");body.put("title","Synthetic outside");body.put("unitPriceVnd",bad);body.put("quantity",1);body.put("unitWeightGrams",250);
   assertThat(a.send("POST",BASE+"/"+id+"/items",json(body),true).statusCode()).isEqualTo(400);
  }
  assertThat(a.send("POST",BASE,json(Map.of("customerId",customer(),"requestId",UUID.randomUUID())),true).statusCode()).isEqualTo(400);
  assertThat(a.send("POST",BASE,json(Map.of("customerId",Long.toString(customer()),"requestId",UUID.randomUUID(),"status","COMPLETED")),true).statusCode()).isEqualTo(400);
  assertThat(jdbc.queryForObject("select count(*) from order_items",Integer.class)).isZero();
 }
 @Test void outsideBookIsSavedToTheCatalogueOverHttp()throws Exception{
  var a=api();long id=draft();String path=BASE+"/"+id+"/items";
  var body=new HashMap<String,Object>(Map.of("version",0,"requestId",UUID.randomUUID(),"sourceType","MANUAL","title","Totoro","unitPriceVnd",1000,"quantity",1,"unitWeightGrams",250,"lotLabel","L","categoryCode","PICTURE_BOOK"));
  body.put("saveToCatalogue","yes");var bad=a.send("POST",path,json(body),true);assertThat(bad.statusCode()).isEqualTo(400);assertThat(tree(bad).path("fieldErrors").has("saveToCatalogue")).isTrue();
  body.put("saveToCatalogue",true);var ok=a.send("POST",path,json(body),true);assertThat(ok.statusCode()).isEqualTo(200);assertThat(tree(ok).path("createdBook").path("bookCode").asString()).startsWith("MM-");
  body.put("version",1);body.put("requestId",UUID.randomUUID());body.put("title","Ponyo");body.remove("saveToCatalogue");
  var plain=a.send("POST",path,json(body),true);assertThat(plain.statusCode()).isEqualTo(200);assertThat(tree(plain).has("createdBook")).isFalse();
  body.put("saveToCatalogue",false);var again=a.send("POST",path,json(body),true);assertThat(again.statusCode()).isEqualTo(200);assertThat(tree(again).path("version").asLong()).isEqualTo(2);
 }
 @Test void restockFieldsMustBeIntegers()throws Exception{
  var a=api();var b=ready();long id=draft();
  for(Object bad:List.of("1",1.5)){
   var body=new HashMap<String,Object>(Map.of("version",0,"requestId",UUID.randomUUID(),"sourceType","CATALOG","bookCopyId",b.id(),"unitPriceVnd",1000,"quantity",2,"unitWeightGrams",250,"expectedStock",1));body.put("addStock",bad);
   var r=a.send("POST",BASE+"/"+id+"/items",json(body),true);assertThat(r.statusCode()).isEqualTo(400);assertThat(tree(r).path("fieldErrors").has("addStock")).isTrue();
  }
 }
 @Test void manualMatchResponseAndCrossOrderIds()throws Exception{
  var a=api();var b=ready();long id=draft(),other=draft();long foreign=manual(other,1,1,1);
  var body=Map.of("version",0,"requestId",UUID.randomUUID(),"sourceType","MANUAL","title",b.title(),"unitPriceVnd",100,"quantity",1,"unitWeightGrams",250);
  var warning=a.send("POST",BASE+"/"+id+"/items",json(body),true);assertThat(warning.statusCode()).isEqualTo(409);assertThat(tree(warning).path("matches").path("items").size()).isPositive();
  assertThat(a.send("DELETE",BASE+"/"+id+"/items/"+foreign,json(Map.of("version",0,"requestId",UUID.randomUUID())),true).statusCode()).isEqualTo(404);
  assertThat(a.send("POST",BASE,json(Map.of("customerId",Long.toString(customer()),"requestId",UUID.randomUUID())),false).statusCode()).isEqualTo(403);
 }
 @Test void exactTitleConfirmationWorksWithoutReasonAndIgnoresTheOldOne()throws Exception{
  var a=api();var b=ready();long id=draft();
  var body=new HashMap<String,Object>(Map.of("version",0,"requestId",UUID.randomUUID(),"sourceType","MANUAL","title",b.title(),"unitPriceVnd",100,"quantity",1,"unitWeightGrams",250,"lotLabel","L","categoryCode","PICTURE_BOOK"));
  var m=tree(a.send("POST",BASE+"/"+id+"/items",json(body),true)).path("matches");String title=m.path("normalizedTitle").asString(),fp=m.path("fingerprint").asString();
  body.put("matchConfirmation",Map.of("normalizedTitle",title,"fingerprint",fp));
  assertThat(a.send("POST",BASE+"/"+id+"/items",json(body),true).statusCode()).isEqualTo(200);
  body.put("version",1);body.put("requestId",UUID.randomUUID());body.put("matchConfirmation",Map.of("normalizedTitle",title,"fingerprint",fp,"reason","Old tab"));
  assertThat(a.send("POST",BASE+"/"+id+"/items",json(body),true).statusCode()).isEqualTo(200);
  assertThat(a.send("GET",BASE+"/"+id,null,false).body()).doesNotContain("manualMatchOverrideReason");
 }
 private long sale(long listing,long price,String starts,String ends){long c=jdbc.queryForObject("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values('Sale Tháng 12',current_timestamp+?::interval,current_timestamp+?::interval,(select min(id) from admin_user)) returning id",Long.class,starts,ends);jdbc.update("insert into flash_sale_campaign_item(campaign_id,listing_id,sale_price_vnd,position) values(?,?,?,0)",c,listing,price);return c;}
 private tools.jackson.databind.JsonNode line(long id,String method,String path,Map<String,Object> extra)throws Exception{var body=new HashMap<String,Object>(extra);body.put("version",orders.require(id,false).version());body.put("requestId",UUID.randomUUID());body.put("sourceType","CATALOG");body.put("quantity",1);body.put("lotLabel","L");var res=api().send(method,BASE+"/"+id+"/items"+path,json(body),true);assertThat(res.statusCode()).isEqualTo(200);return tree(res);}
 @Test void catalogItemRecordsRunningCampaignOnlyAtSalePrice()throws Exception{
  var a=api();var b=ready();long listing=jdbc.queryForObject("select id from listing where book_copy_id=?",Long.class,Long.parseLong(b.id()));
  jdbc.update("update listing set publication_status='PUBLISHED' where id=?",listing);long camp=sale(listing,6000,"-1 hour","1 hour");
  var hit=tree(a.send("GET",BASE+"/catalog?q="+b.bookCode(),null,false)).path("items").get(0);assertThat(hit.path("salePriceVnd").asLong()).isEqualTo(6000);assertThat(hit.path("flashSaleCampaignId").asString()).isEqualTo(Long.toString(camp));
  jdbc.update("update book_variant set stock=3 where book_copy_id=?",Long.parseLong(b.id()));long id=draft();line(id,"POST","",Map.of("bookCopyId",b.id(),"unitPriceVnd",6000,"unitWeightGrams",250));
  var item=orders.require(id,false).items().get(0);assertThat(item.flashSaleCampaignId()).isEqualTo(Long.toString(camp));assertThat(item.flashSaleCampaignName()).isEqualTo("Sale Tháng 12");
  line(id,"PATCH","/"+item.id(),Map.of("unitPriceVnd",7000));item=orders.require(id,false).items().get(0);assertThat(item.flashSaleCampaignId()).isNull();assertThat(item.flashSaleCampaignName()).isNull();
  line(id,"PATCH","/"+item.id(),Map.of("unitPriceVnd",6000));item=orders.require(id,false).items().get(0);assertThat(item.flashSaleCampaignName()).isEqualTo("Sale Tháng 12");
  jdbc.update("update flash_sale_campaign set starts_at=current_timestamp-interval '2 hours',ends_at=current_timestamp-interval '1 second' where id=?",camp);
  var kept=tree(a.send("GET",BASE+"/"+id,null,false)).path("items").get(0);assertThat(kept.path("unitPriceVnd").asLong()).isEqualTo(6000);assertThat(kept.path("flashSaleCampaignName").asString()).isEqualTo("Sale Tháng 12");
  line(id,"PATCH","/"+item.id(),Map.of("unitPriceVnd",6000,"unitWeightGrams",300));item=orders.require(id,false).items().get(0);assertThat(item.unitWeightGrams()).isEqualTo(300);assertThat(item.unitPriceVnd()).isEqualTo(6000);assertThat(item.flashSaleCampaignName()).isEqualTo("Sale Tháng 12");
  line(id,"POST","",Map.of("bookCopyId",b.id(),"unitPriceVnd",6000,"unitWeightGrams",250));
  assertThat(orders.require(id,false).items().stream().filter(i->i.flashSaleCampaignId()==null).count()).isEqualTo(1);
 }
 @Test void hiddenBookInRunningCampaignHasNoSalePrice()throws Exception{
  var a=api();var b=ready();long listing=jdbc.queryForObject("select id from listing where book_copy_id=?",Long.class,Long.parseLong(b.id()));
  sale(listing,6000,"-1 hour","1 hour");jdbc.update("update listing set publication_status='ARCHIVED' where id=?",listing);
  var hit=tree(a.send("GET",BASE+"/catalog?q="+b.bookCode(),null,false)).path("items").get(0);assertThat(hit.path("salePriceVnd").isNull()).isTrue();
 }
 @Test void catalogShowsCurrentSaleReferenceButNeverAssignsSaleAsItemPrice()throws Exception{
  var a=api();var b=ready();long book=Long.parseLong(b.id());long listing=jdbc.queryForObject("select id from listing where book_copy_id=?",Long.class,book);
  jdbc.update("update listing set publication_status='PUBLISHED' where id=?",listing);sale(listing,7000,"-1 hour","1 hour");
  var result=tree(a.send("GET",BASE+"/catalog?q="+b.bookCode(),null,false));assertThat(result.path("items").get(0).path("salePriceVnd").asLong()).isEqualTo(7000);
  long id=draft();assertThat(a.send("POST",BASE+"/"+id+"/items",json(Map.of("version",0,"requestId",UUID.randomUUID(),"sourceType","CATALOG","bookCopyId",b.id(),"quantity",1)),true).statusCode()).isEqualTo(400);assertThat(orders.require(id,false).items()).isEmpty();
 }
 @Test void patchBillSavesDraftBillOverHttp()throws Exception{
  var a=api();long id=draft();manual(id,120000,1,300);
  var res=a.send("PATCH",BASE+"/"+id+"/bill",json(Map.of("version",0,"requestId",UUID.randomUUID(),"shippingProvider","SPX","shippingFee",25000,"customerPaymentMode","MONTHLY")),true);
  assertThat(res.statusCode()).isEqualTo(200);
  assertThat(tree(res).path("status").asString()).isEqualTo("DRAFT");
  var detail=tree(a.send("GET",BASE+"/"+id,null,false));
  assertThat(detail.path("shippingFee").asLong()).isEqualTo(25000L);
  assertThat(detail.path("shippingProvider").asString()).isEqualTo("SPX");
  assertThat(detail.path("totals").path("orderTotal").asLong()).isEqualTo(145000L);
 }

 @Test void updateRejectsDiscountAmount()throws Exception{
  var a=api();long id=draft();
  var r=a.send("PUT",BASE+"/"+id,json(Map.of("version",0,"requestId",UUID.randomUUID(),"fulfillmentType","KEEP","discountAmount",0)),true);
  assertThat(r.statusCode()).isEqualTo(400);
 }
}
