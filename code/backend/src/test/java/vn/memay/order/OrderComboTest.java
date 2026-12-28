package vn.memay.order;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import tools.jackson.databind.JsonNode;
import vn.memay.combo.ComboQueryService;
import vn.memay.order.OrderExcelExport.ExportFilter;
import vn.memay.support.*;
import java.io.ByteArrayInputStream;
import java.net.http.HttpResponse;
import java.util.*;
import java.util.concurrent.*;
import org.springframework.transaction.support.TransactionTemplate;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderDtos.*;
import static vn.memay.support.AdminHttpClient.*;
/** Spec COMBO §5.5: a combo joins an order as one catalogue line per book, taking stock once. */
class OrderComboTest extends OrderShippingTestSupport {
 @Autowired OrderSplitService split;@Autowired org.springframework.transaction.PlatformTransactionManager transactions;@Autowired OrderKeepService keep;@Autowired OrderExcelExport export;@Autowired OrderImportService imports;
 @Value("${local.server.port}") int port;
 AdminHttpClient api;
 @BeforeEach void login()throws Exception{api=new AdminHttpClient(port);api.login(owner.getEmail());lots("Lô combo");}

 /** A catalogue book priced 10 000đ, 250 g, with the given sellable stock. */
 long book(String title,long stock){
  var b=seed(owner,BookFixtures.write(title,"PICTURE_BOOK","HARDCOVER",10000L,null,null,List.of("AGE_4_6"),List.of()));
  long id=Long.parseLong(b.id());stock(id,stock);return id;
 }
 List<Long> books(int n,long stock){var out=new ArrayList<Long>();for(int i=0;i<n;i++)out.add(book("Sách combo "+i,stock));return out;}
 void stock(long id,long n){jdbc.update("update book_variant set stock=? where book_copy_id=?",n,id);}
 long stockOf(long id){return jdbc.queryForObject("select coalesce(sum(stock),0) from book_variant where book_copy_id=?",Long.class,id);}
 String code(long book){return jdbc.queryForObject("select book_code from book_copy where id=?",String.class,book);}
 long combo(String status,long price,List<Long> books){
  long id=jdbc.queryForObject("insert into combo(code,name,price_vnd,status,request_id,created_by) values('CB-'||lpad(nextval('combo_code_seq')::text,6,'0'),'Combo thử',?,?,?,?) returning id",Long.class,price,status,UUID.randomUUID(),owner.getId());
  for(int i=0;i<books.size();i++)jdbc.update("insert into combo_item(combo_id,book_copy_id,position) values(?,?,?)",id,books.get(i),i);
  return id;
 }
 String comboCode(long combo){return jdbc.queryForObject("select code from combo where id=?",String.class,combo);}
 long version(long order){return jdbc.queryForObject("select version from orders where id=?",Long.class,order);}
 boolean sold(long combo){return jdbc.queryForObject("select "+ComboQueryService.SOLD+" from combo c where c.id=?",Boolean.class,combo);}
 static List<Map<String,Object>> lines(List<Long> books,List<Long> prices,Long weight){
  var out=new ArrayList<Map<String,Object>>();
  for(int i=0;i<books.size();i++){var m=new HashMap<String,Object>();m.put("bookCopyId",books.get(i).toString());m.put("unitPriceVnd",prices.get(i));m.put("unitWeightGrams",weight);out.add(m);}
  return out;
 }
 static List<Long> each(int n,long price){return Collections.nCopies(n,price);}
 Map<String,Object> body(long order,long combo,List<Map<String,Object>> items){
  var b=new HashMap<String,Object>();b.put("version",version(order));b.put("requestId",UUID.randomUUID().toString());b.put("comboId",Long.toString(combo));
  b.put("items",items);b.put("lotLabel","Lô combo");return b;
 }
 HttpResponse<String> post(long order,Map<String,Object> body)throws Exception{return api.send("POST","/api/v1/admin/orders/"+order+"/items/combo",json(body),true);}
 JsonNode ok(long order,Map<String,Object> body)throws Exception{var r=post(order,body);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);return tree(r);}
 static void refused(HttpResponse<String> r,int status,String error){assertThat(r.statusCode()).as(r.body()).isEqualTo(status);assertThat(tree(r).path("error").asString()).as(r.body()).isEqualTo(error);}
 static List<String> ids(JsonNode list){var out=new ArrayList<String>();list.forEach(n->out.add(n.path("id").asString()));return out;}
 List<Map<String,Object>> rows(long order){return jdbc.queryForList("select * from order_items where order_id=? order by id",order);}

 @Test void addsOneLinePerBookAndTakesStockOnce()throws Exception{
  var books=books(5,2);long c=combo("PUBLISHED",45000,books);long order=draft();
  var body=body(order,c,lines(books,List.of(9000L,9000L,9000L,9000L,9000L),null));
  var result=ok(order,body);
  assertThat(result.path("version").asLong()).isEqualTo(1);
  var rows=rows(order);assertThat(rows).hasSize(5);
  assertThat(rows).allSatisfy(r->{assertThat(r).containsEntry("quantity",1L).containsEntry("combo_id",c).containsEntry("source_type","CATALOG").containsEntry("lot_label","Lô combo");assertThat(r.get("flash_sale_campaign_id")).isNull();});
  assertThat(rows.stream().mapToLong(r->(Long)r.get("unit_price_vnd")).sum()).isEqualTo(45000);
  assertThat(rows.stream().map(r->(Long)r.get("book_copy_id")).toList()).containsExactlyElementsOf(books);
  for(long b:books)assertThat(stockOf(b)).isEqualTo(1);
  assertThat(sold(c)).isTrue();
  // Weight and COD are refreshed as for any added line, once all five are in.
  var o=jdbc.queryForMap("select parcel_weight_grams,cod_needs_review from orders where id=?",order);
  assertThat(((Number)o.get("parcel_weight_grams")).longValue()).isEqualTo(rows.stream().mapToLong(r->(Long)r.get("unit_weight_grams")).sum()).isPositive();
  assertThat(o.get("cod_needs_review")).isEqualTo(true);
  var detail=api.send("GET","/api/v1/admin/orders/"+order,null,false);
  assertThat(tree(detail).path("items").get(0).path("comboCode").asString()).isEqualTo(comboCode(c));
  assertThat(tree(detail).path("items").get(0).path("comboId").asString()).isEqualTo(Long.toString(c));
  // The same save again (a lost answer) changes nothing.
  var again=ok(order,body);
  assertThat(again.path("version").asLong()).isEqualTo(1);assertThat(rows(order)).hasSize(5);
  for(long b:books)assertThat(stockOf(b)).isEqualTo(1);
 }

 /** A combo edit holds the combo row: the add waits, then sees the new books and writes nothing. */
 @Test void addWaitingOnAComboEditSeesItChanged()throws Exception{
  var books=books(3,1);long c=combo("HIDDEN",30000,books);long order=draft();var body=body(order,c,lines(books,each(3,10000),null));
  var held=new CountDownLatch(1);var release=new CountDownLatch(1);
  try(var pool=Executors.newFixedThreadPool(2)){
   var editor=pool.submit(()->new TransactionTemplate(transactions).execute(s->{
    jdbc.queryForList("select id from combo where id=? for update",c);
    jdbc.update("delete from combo_item where combo_id=? and book_copy_id=?",c,books.get(2));held.countDown();
    try{release.await(20,TimeUnit.SECONDS);}catch(InterruptedException e){throw new IllegalStateException(e);}return null;}));
   try{
    assertThat(held.await(20,TimeUnit.SECONDS)).as("the other session took its lock").isTrue();var add=pool.submit(()->post(order,body));
    awaitLockWait("from combo where id=");
    release.countDown();editor.get(20,TimeUnit.SECONDS);
    refused(add.get(20,TimeUnit.SECONDS),409,"combo_changed");
   }finally{release.countDown();}
  }
  assertThat(rows(order)).isEmpty();assertThat(version(order)).isZero();for(long b:books)assertThat(stockOf(b)).isEqualTo(1);
 }
 /** An add holds the combo (share) while it waits on a book: the edit of its books waits, then finds the combo sold. */
 @Test void editWaitingOnAnAddFindsTheComboSold()throws Exception{
  var books=books(3,1);long c=combo("HIDDEN",30000,books);long order=draft();var body=body(order,c,lines(books,each(3,10000),null));
  var editApi=new AdminHttpClient(port);editApi.login(owner.getEmail());
  var edit=new HashMap<String,Object>();edit.put("version",0);edit.put("name","Combo thử");edit.put("priceVnd",30000);edit.put("topicIds",List.of());edit.put("ageGroups",List.of());
  edit.put("bookCopyIds",books.subList(0,2).stream().map(String::valueOf).toList());edit.put("mediaIds",List.of());
  var held=new CountDownLatch(1);var release=new CountDownLatch(1);
  try(var pool=Executors.newFixedThreadPool(3)){
   var holder=pool.submit(()->new TransactionTemplate(transactions).execute(s->{
    jdbc.queryForList("select id from book_copy where id=? for update",books.get(1));held.countDown();
    try{release.await(20,TimeUnit.SECONDS);}catch(InterruptedException e){throw new IllegalStateException(e);}return null;}));
   try{
    assertThat(held.await(20,TimeUnit.SECONDS)).as("the other session took its lock").isTrue();var add=pool.submit(()->post(order,body));
    awaitLockWait("from book_copy where id=");
    var change=pool.submit(()->editApi.send("PUT","/api/v1/admin/combos/"+c,json(edit),true));
    awaitLockWait("from combo where id=");
    release.countDown();holder.get(20,TimeUnit.SECONDS);
    assertThat(add.get(20,TimeUnit.SECONDS).statusCode()).isEqualTo(200);
    refused(change.get(20,TimeUnit.SECONDS),409,"combo_items_locked");
   }finally{release.countDown();}
  }
  assertThat(rows(order)).hasSize(3);assertThat(jdbc.queryForList("select book_copy_id from combo_item where combo_id=? order by position",Long.class,c)).containsExactlyElementsOf(books);
 }
 /** Waits until another session blocks on a row lock in a statement containing the given text. */
 void awaitLockWait(String statement)throws InterruptedException{
  for(int i=0;i<400;i++){
   if(jdbc.queryForObject("select count(*) from pg_stat_activity where wait_event_type='Lock' and pid<>pg_backend_pid() and query like ?",Long.class,"%"+statement+"%")>0)return;
   Thread.sleep(25);
  }
  throw new AssertionError("no session waits on: "+statement);
 }

 @Test void oneMissingBookAddsNothing()throws Exception{
  var books=books(3,1);long c=combo("PUBLISHED",30000,books);long order=draft();stock(books.get(1),0);
  var r=post(order,body(order,c,lines(books,each(3,10000),null)));
  refused(r,409,"stock_conflict");
  assertThat(tree(r).path("fieldErrors").toString()).contains(code(books.get(1))).doesNotContain(code(books.get(0)));
  assertThat(rows(order)).isEmpty();assertThat(version(order)).isZero();
  assertThat(stockOf(books.get(0))).isEqualTo(1);assertThat(stockOf(books.get(2))).isEqualTo(1);
  stock(books.get(1),1);jdbc.update("update book_copy set deleted_at=now() where id=?",books.get(2));
  var trashed=post(order,body(order,c,lines(books,each(3,10000),null)));
  refused(trashed,409,"stock_conflict");assertThat(tree(trashed).path("fieldErrors").toString()).contains(code(books.get(2)));
  assertThat(rows(order)).isEmpty();assertThat(version(order)).isZero();assertThat(stockOf(books.get(1))).isEqualTo(1);
  assertThat(sold(c)).isFalse();
 }

 @Test void changedOrRetiredComboIsRefused()throws Exception{
  var books=books(3,1);long c=combo("HIDDEN",30000,books);long order=draft();
  refused(post(order,body(order,c,lines(books.subList(0,2),each(2,15000),null))),409,"combo_changed");
  long other=book("Khác",1);
  refused(post(order,body(order,c,lines(List.of(books.get(0),books.get(1),other),each(3,10000),null))),409,"combo_changed");
  refused(post(order,body(order,c,lines(List.of(books.get(0),books.get(1),books.get(1),books.get(2)),each(4,7500),null))),409,"combo_changed");
  jdbc.update("update combo set status='RETIRED' where id=?",c);
  refused(post(order,body(order,c,lines(books,each(3,10000),null))),409,"combo_retired");
  assertThat(rows(order)).isEmpty();assertThat(version(order)).isZero();for(long b:books)assertThat(stockOf(b)).isEqualTo(1);
  // Order of the books does not matter.
  jdbc.update("update combo set status='HIDDEN' where id=?",c);
  ok(order,body(order,c,lines(List.of(books.get(2),books.get(0),books.get(1)),each(3,10000),null)));
  assertThat(rows(order)).hasSize(3);
 }

 @Test void keepOrderNeedsWeight()throws Exception{
  var books=books(2,1);long c=combo("PUBLISHED",20000,books);long order=draft();
  jdbc.update("update orders set status='KEEPING' where id=?",order);jdbc.update("update book_copy set weight_g=null where id=?",books.get(1));
  var items=lines(books,each(2,10000),null);
  var r=post(order,body(order,c,items));
  assertThat(r.statusCode()).as(r.body()).isEqualTo(400);assertThat(tree(r).path("fieldErrors").has("items[1].unitWeightGrams")).as(r.body()).isTrue();
  assertThat(rows(order)).isEmpty();assertThat(stockOf(books.get(0))).isEqualTo(1);
  items.get(1).put("unitWeightGrams",300L);
  ok(order,body(order,c,items));
  assertThat(rows(order)).extracting(m->m.get("unit_weight_grams")).containsExactly(250L,300L);
  assertThat(stockOf(books.get(0))).isZero();assertThat(stockOf(books.get(1))).isZero();
 }

 @Test void splitKeepsTheCombo()throws Exception{
  var books=books(3,2);long c=combo("PUBLISHED",30000,books);long order=draft();
  ok(order,body(order,c,lines(books,each(3,10000),null)));
  var items=orders.items(order).stream().sorted(Comparator.comparingLong(i->Long.parseLong(i.id()))).toList();
  // The owner raises one combo line to two copies, then moves one of them and another whole line.
  drafts.updateItem(order,Long.parseLong(items.get(0).id()),new ItemRequest(version(order),UUID.randomUUID(),"CATALOG",items.get(0).bookCopyId(),null,10000L,2L,250L,null,null,null,"Lô combo"),owner);
  assertThat(orders.items(order).stream().filter(i->i.id().equals(items.get(0).id())).findFirst().orElseThrow().comboId()).isEqualTo(Long.toString(c));
  var request=new SplitRequest(version(order),UUID.randomUUID(),List.of(new SplitItem(items.get(0).id(),1L),new SplitItem(items.get(1).id(),1L)),0L);
  long created=Long.parseLong(split.split(order,request,owner).createdOrder().id());
  assertThat(rows(created)).hasSize(2).allSatisfy(r->assertThat(r).containsEntry("combo_id",c));
  assertThat(rows(order)).hasSize(2).allSatisfy(r->assertThat(r).containsEntry("combo_id",c));
  keep.cancel(order,new ReasonRequest(version(order),UUID.randomUUID(),"Synthetic cancel"),owner);
  assertThat(sold(c)).isTrue();
 }

 @Test void cancelReturnsStockAndUnlocks()throws Exception{
  var books=books(3,1);long c=combo("PUBLISHED",30000,books);long order=draft();
  ok(order,body(order,c,lines(books,each(3,10000),null)));
  for(long b:books)assertThat(stockOf(b)).isZero();
  var detail=tree(api.send("GET","/api/v1/admin/combos/"+c,null,false));assertThat(detail.path("sold").asBoolean()).isTrue();assertThat(detail.path("inStock").asBoolean()).isFalse();
  keep.cancel(order,new ReasonRequest(version(order),UUID.randomUUID(),"Synthetic cancel"),owner);
  for(long b:books)assertThat(stockOf(b)).isEqualTo(1);
  detail=tree(api.send("GET","/api/v1/admin/combos/"+c,null,false));assertThat(detail.path("sold").asBoolean()).isFalse();assertThat(detail.path("inStock").asBoolean()).isTrue();
 }

 @Test void neverCountsAsFlashSale()throws Exception{
  var books=books(2,1);long c=combo("PUBLISHED",17000,books);long order=draft();
  jdbc.update("update listing set publication_status='PUBLISHED',published_at=now() where book_copy_id=?",books.get(0));
  long campaign=jdbc.queryForObject("insert into flash_sale_campaign(name,starts_at,ends_at,created_by) values('Live',now()-interval '1 minute',now()+interval '1 hour',?) returning id",Long.class,owner.getId());
  jdbc.update("insert into flash_sale_campaign_item(campaign_id,listing_id,sale_price_vnd,position) values(?,(select id from listing where book_copy_id=?),7000,0)",campaign,books.get(0));
  ok(order,body(order,c,lines(books,List.of(7000L,10000L),null)));
  assertThat(rows(order)).extracting(m->m.get("flash_sale_campaign_id")).containsOnlyNulls();
  assertThat(rows(order)).extracting(m->m.get("unit_price_vnd")).containsExactly(7000L,10000L);
 }

 @Test void excelHasComboCodeAndReimports()throws Exception{
  var books=books(2,1);long c=combo("PUBLISHED",20000,books);long order=draft();
  ok(order,body(order,c,lines(books,each(2,10000),null)));
  drafts.addItem(order,new ItemRequest(version(order),UUID.randomUUID(),"MANUAL",null,"Outside combo test",5000L,1L,100L,null,null,null,"Lô combo","PICTURE_BOOK"),owner);
  var filter=new ExportFilter(null,null,null,EnumSet.of(Status.DRAFT,Status.KEEPING,Status.READY_TO_SHIP,Status.COMPLETED));
  byte[] file=export.render(filter,owner);
  var sheet=new org.apache.poi.xssf.usermodel.XSSFWorkbook(new ByteArrayInputStream(file)).getSheet(OrderExcelFormat.MAIN);
  int last=OrderExcelFormat.HEADERS.size()-1;
  assertThat(OrderExcelFormat.HEADERS.get(last)).isEqualTo("Mã combo");assertThat(sheet.getRow(0).getCell(last).getStringCellValue()).isEqualTo("Mã combo");
  var codes=new ArrayList<String>();for(int i=1;i<=sheet.getLastRowNum();i++){var cell=sheet.getRow(i).getCell(last);codes.add(cell==null?"":cell.getStringCellValue());}
  assertThat(codes).containsExactlyInAnyOrder(comboCode(c),comboCode(c),"");
  assertThat(imports.preview(owner,file).orders()).isEmpty();
 }

 @Test void pickerSplitsThePrice()throws Exception{
  var books=books(3,1);jdbc.update("update listing set price_min_vnd=20000,price_max_vnd=20000 where book_copy_id=?",books.get(0));
  long shown=combo("HIDDEN",35000,books);
  combo("RETIRED",30000,books(2,1));
  var empty=books(2,1);long out=combo("PUBLISHED",30000,empty);stock(empty.get(0),0);
  var r=api.send("GET","/api/v1/admin/combos/picker?q=",null,false);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
  var list=tree(r);assertThat(list.size()).isEqualTo(1);var pick=list.get(0);
  assertThat(pick.path("id").asString()).isEqualTo(Long.toString(shown));assertThat(pick.path("code").asString()).isEqualTo(comboCode(shown));
  assertThat(pick.path("status").asString()).isEqualTo("HIDDEN");assertThat(pick.path("priceVnd").asLong()).isEqualTo(35000);
  var prices=new ArrayList<Long>();pick.path("books").forEach(b->prices.add(b.path("unitPriceVnd").asLong()));
  assertThat(prices).containsExactly(17500L,8750L,8750L);
  assertThat(pick.path("books").get(0).path("book").path("bookCode").asString()).isEqualTo(code(books.get(0)));
  var byCode=tree(api.send("GET","/api/v1/admin/combos/picker?q="+comboCode(shown).toLowerCase(),null,false));assertThat(byCode.size()).isEqualTo(1);
  assertThat(tree(api.send("GET","/api/v1/admin/combos/picker?q=khong-co",null,false)).size()).isZero();
  assertThat(ids(list)).doesNotContain(Long.toString(out));
 }
}
