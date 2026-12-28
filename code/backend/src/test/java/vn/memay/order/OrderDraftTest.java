package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.support.OrderTestSupport;
import vn.memay.common.AdminApiException;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
import static org.assertj.core.api.Assertions.*;
class OrderDraftTest extends OrderTestSupport {
 @Autowired OrderDraftService drafts;
 @Autowired CatalogMatchService matching;
 private ItemRequest item(long v,String source,String book,String title,Long price,long qty,Long weight,MatchConfirmation confirm){return new ItemRequest(v,UUID.randomUUID(),source,book,title,price,qty,weight,confirm,null,null,"L","MANUAL".equals(source)?"PICTURE_BOOK":null);}
 @Test void sameBookDifferentPricesStaySeparateAndSnapshotsDoNotFollowSource(){
  var b=ready();long book=Long.parseLong(b.id());jdbc.update("update book_variant set stock=2 where book_copy_id=?",book);
  var d=drafts.create(new CreateRequest(Long.toString(customer()),"KEEP",UUID.randomUUID()),owner);long id=Long.parseLong(d.id());
  drafts.addItem(id,item(0,"CATALOG",b.id(),null,120000L,1,null,null),owner);
  drafts.addItem(id,item(1,"CATALOG",b.id(),null,150000L,1,300L,null),owner);
  var detail=orders.require(id,false);assertThat(detail.items()).hasSize(2);assertThat(detail.totalQuantity()).isEqualTo(2);assertThat(detail.totals().goodsTotal()).isEqualTo(270000);assertThat(detail.totals().totalBookWeightGrams()).isEqualTo(550);
  jdbc.update("update book_copy set title='Changed original',weight_g=999 where id=?",book);
  assertThat(orders.require(id,false).items()).extracting(OrderItem::titleSnapshot).containsExactly(b.title(),b.title());
  assertThat(jdbc.queryForObject("select sum(stock) from book_variant where book_copy_id=?",Long.class,book)).isZero();
  assertThatThrownBy(()->drafts.addItem(id,item(2,"CATALOG",b.id(),null,1L,1,1L,null),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.error).isEqualTo("stock_conflict"));
  assertThat(orders.require(id,false).items()).hasSize(2);
 }
 @Test void saleDateDefaultsToTodayCanBeCorrectedAndSortsLines(){
  long id=draft();var today=java.time.LocalDate.now(OrderValidation.ZONE);
  drafts.addItem(id,item(0,"MANUAL",null,"Sold today synthetic",1000L,1,100L,null),owner);
  var first=orders.require(id,false).items().getFirst();assertThat(first.soldOn()).isEqualTo(today);
  drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"MANUAL",null,"Sold earlier synthetic",2000L,1L,100L,null,null,today.minusDays(1).toString(),"L","PICTURE_BOOK"),owner);
  assertThat(orders.require(id,false).items()).extracting(OrderItem::titleSnapshot).containsExactly("Sold earlier synthetic","Sold today synthetic");
  assertThatThrownBy(()->drafts.updateItem(id,Long.parseLong(first.id()),new ItemRequest(2L,UUID.randomUUID(),null,null,first.titleSnapshot(),1000L,1L,100L,null,null,today.plusDays(1).toString(),"L","PICTURE_BOOK"),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(400));
  drafts.updateItem(id,Long.parseLong(first.id()),new ItemRequest(2L,UUID.randomUUID(),null,null,first.titleSnapshot(),1500L,1L,100L,null,null,today.minusDays(3).toString(),"L","PICTURE_BOOK"),owner);
  var lines=orders.require(id,false).items();assertThat(lines.getFirst().titleSnapshot()).isEqualTo("Sold today synthetic");assertThat(lines.getFirst().soldOn()).isEqualTo(today.minusDays(3));
  drafts.updateItem(id,Long.parseLong(first.id()),item(3,"MANUAL",null,first.titleSnapshot(),1500L,1,100L,null),owner);
  assertThat(orders.require(id,false).items().getFirst().soldOn()).isEqualTo(today.minusDays(3));
 }
 @Autowired OrderQueryService orderQueries;
 @Test void outsideBookLotIsTrimmedRequiredAndSuggested(){
  lots("Lô Mỹ 11/26");long id=draft();
  drafts.addItem(id,new ItemRequest(0L,UUID.randomUUID(),"MANUAL",null,"Lot synthetic",1000L,1L,100L,null,null,null,"  Lô Mỹ 11/26 ","PICTURE_BOOK"),owner);
  var line=orders.require(id,false).items().getFirst();assertThat(line.lotLabel()).isEqualTo("Lô Mỹ 11/26");
  assertThat(orderQueries.lots(false,owner)).first().isEqualTo("Lô Mỹ 11/26");
  for(String blank:new String[]{null,"","   "}){
   lotRefused(()->drafts.updateItem(id,Long.parseLong(line.id()),new ItemRequest(1L,UUID.randomUUID(),null,null,line.titleSnapshot(),1000L,1L,100L,null,null,null,blank,"PICTURE_BOOK"),owner));
   lotRefused(()->drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"MANUAL",null,"No lot",1000L,1L,100L,null,null,null,blank,"PICTURE_BOOK"),owner));
  }
  assertThat(orders.require(id,false).items()).singleElement().satisfies(i->assertThat(i.lotLabel()).isEqualTo("Lô Mỹ 11/26"));
  assertThatThrownBy(()->drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"MANUAL",null,"Long lot",1000L,1L,100L,null,null,null,"x".repeat(61),"PICTURE_BOOK"),owner)).isInstanceOf(AdminApiException.class);
 }
 private MutationResult add(long order,long version,String lot){return drafts.addItem(order,new ItemRequest(version,UUID.randomUUID(),"MANUAL",null,"Lot list synthetic",1000L,1L,100L,null,null,null,lot,"PICTURE_BOOK"),owner);}
 @Test void aLineOnlyTakesALotFromTheListAndStoresItsListedName(){
  lots("T7 - 2026");long id=draft();
  lotRefused(()->add(id,0,"T7- 2026"));assertThat(orders.require(id,false).items()).isEmpty();
  add(id,0,"t7  - 2026");assertThat(orders.require(id,false).items().getFirst().lotLabel()).isEqualTo("T7 - 2026");
 }
 @Test void editingALineAlsoChecksTheLot(){
  long id=draft();add(id,0,"L");var line=orders.require(id,false).items().getFirst();
  lotRefused(()->drafts.updateItem(id,Long.parseLong(line.id()),new ItemRequest(1L,UUID.randomUUID(),null,null,line.titleSnapshot(),2000L,1L,100L,null,null,null,"Lô lạ","PICTURE_BOOK"),owner));
  assertThat(orders.require(id,false).items().getFirst()).isEqualTo(line);
 }
 private static void lotRefused(org.assertj.core.api.ThrowableAssert.ThrowingCallable call){
  assertThatThrownBy(call).isInstanceOfSatisfying(AdminApiException.class,e->{assertThat(e.status).isEqualTo(400);assertThat(e.fieldErrors).containsOnlyKeys("lotLabel");});
 }
 @Test void anOldLineWithoutALotNeedsOneOnlyWhenItIsEdited(){
  lots("L2");long id=draft();drafts.addItem(id,new ItemRequest(0L,UUID.randomUUID(),"MANUAL",null,"Old synthetic",1000L,1L,100L,null,null,null,"L","PICTURE_BOOK"),owner);
  jdbc.update("update order_items set lot_label=null where order_id=?",id);long line=Long.parseLong(orders.require(id,false).items().getFirst().id());
  drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"MANUAL",null,"Another synthetic",1000L,1L,100L,null,null,null,"L","PICTURE_BOOK"),owner);
  lotRefused(()->drafts.updateItem(id,line,new ItemRequest(2L,UUID.randomUUID(),null,null,"Old synthetic",2000L,1L,100L,null,null,null,null,"PICTURE_BOOK"),owner));
  drafts.updateItem(id,line,new ItemRequest(2L,UUID.randomUUID(),null,null,"Old synthetic",2000L,1L,100L,null,null,null,"L2","PICTURE_BOOK"),owner);
  assertThat(orders.require(id,false).items()).extracting(OrderItem::lotLabel).contains("L2");
 }
 @Test void websiteBookKeepsItsOwnLotPerLine(){
  lots("Lô 3","Lô 5");var b=ready();jdbc.update("update book_variant set stock=2 where book_copy_id=?",Long.parseLong(b.id()));long id=draft();
  drafts.addItem(id,new ItemRequest(0L,UUID.randomUUID(),"CATALOG",b.id(),null,1000L,1L,100L,null,null,null,"Lô 3"),owner);
  drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"CATALOG",b.id(),null,1000L,1L,100L,null,null,null," Lô 5 "),owner);
  var lines=orders.require(id,false).items();assertThat(lines).extracting(OrderItem::lotLabel).containsExactly("Lô 3","Lô 5");long first=Long.parseLong(lines.getFirst().id());
  drafts.updateItem(id,first,new ItemRequest(2L,UUID.randomUUID(),null,null,null,1500L,1L,100L,null,null,null,"Lô 3"),owner);
  assertThat(orders.require(id,false).items().getFirst().lotLabel()).isEqualTo("Lô 3");
  lotRefused(()->drafts.updateItem(id,first,new ItemRequest(3L,UUID.randomUUID(),null,null,null,1500L,1L,100L,null,null,null,""),owner));
  assertThat(orders.require(id,false).items()).extracting(OrderItem::lotLabel).containsExactly("Lô 3","Lô 5");
 }
 private ItemRequest outside(long version,String title,String category){return new ItemRequest(version,UUID.randomUUID(),"MANUAL",null,title,1000L,1L,100L,null,null,null,"L",category);}
 private static void categoryRefused(org.assertj.core.api.ThrowableAssert.ThrowingCallable call,String message){
  assertThatThrownBy(call).isInstanceOfSatisfying(AdminApiException.class,e->{assertThat(e.status).isEqualTo(400);assertThat(e.fieldErrors).containsOnlyKeys("categoryCode").containsEntry("categoryCode",List.of(message));});
 }
 @Test void anOutsideBookNeedsACategoryFromTheListAndAWebsiteBookRefusesOne(){
  long id=draft();
  for(String blank:new String[]{null,""," "})categoryRefused(()->drafts.addItem(id,outside(0,"No category",blank),owner),"Chọn thể loại cho sách ngoài.");
  assertThat(orders.require(id,false).items()).isEmpty();
  drafts.addItem(id,outside(0,"Cat synthetic","PICTURE_BOOK"),owner);
  var line=orders.require(id,false).items().getFirst();assertThat(line.categoryCode()).isEqualTo("PICTURE_BOOK");assertThat(line.categoryName()).isEqualTo("Picture book");
  categoryRefused(()->drafts.updateItem(id,Long.parseLong(line.id()),new ItemRequest(1L,UUID.randomUUID(),null,null,line.titleSnapshot(),1000L,1L,100L,null,null,null,"L",""),owner),"Chọn thể loại cho sách ngoài.");
  categoryRefused(()->drafts.addItem(id,outside(1,"Bad cat","NO_SUCH"),owner),"Chọn thể loại trong danh sách");
  var b=ready();
  categoryRefused(()->drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"CATALOG",b.id(),null,1000L,1L,100L,null,null,null,"L","BOARD_BOOK"),owner),"Thể loại chỉ dành cho sách ngoài");
 }
 @Test void aBoxOfMixedBooksTakesTheOrderOnlyCategory(){
  long id=draft();drafts.addItem(id,outside(0,"Mixed box","OTHER"),owner);
  assertThat(orders.require(id,false).items().getFirst().categoryName()).isEqualTo("Khác");
 }
 @Test void anOldOutsideLineWithoutACategoryOnlyNeedsOneWhenItIsEdited(){
  long id=draft();drafts.addItem(id,outside(0,"Old synthetic","PICTURE_BOOK"),owner);long old=Long.parseLong(orders.require(id,false).items().getFirst().id());
  jdbc.update("update order_items set category_id=null where id=?",old);
  drafts.addItem(id,outside(1,"Another synthetic","HISTORY"),owner);
  categoryRefused(()->drafts.updateItem(id,old,new ItemRequest(2L,UUID.randomUUID(),null,null,"Old synthetic",2000L,1L,100L,null,null,null,"L",null),owner),"Chọn thể loại cho sách ngoài.");
  drafts.updateItem(id,old,new ItemRequest(2L,UUID.randomUUID(),null,null,"Old synthetic",2000L,1L,100L,null,null,null,"L","HISTORY"),owner);
  assertThat(orders.require(id,false).items()).extracting(OrderItem::categoryCode).containsOnly("HISTORY");
 }
 @Test void sendingAnOutsideBookAgainAddsItOnce(){
  long id=draft();var request=outside(0,"Sent twice","PICTURE_BOOK");
  drafts.addItem(id,request,owner);drafts.addItem(id,request,owner);
  assertThat(orders.require(id,false).items()).singleElement().satisfies(i->assertThat(i.categoryCode()).isEqualTo("PICTURE_BOOK"));
  // The same request with another category is another request, not a retry.
  assertThatThrownBy(()->drafts.addItem(id,new ItemRequest(0L,request.requestId(),"MANUAL",null,"Sent twice",1000L,1L,100L,null,null,null,"L","HISTORY"),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(409));
 }
 @Test void orderSearchMatchesCustomerSocialChannels(){
  long id=draft();jdbc.update("update customer set zalo_name='Huyền Hab',tiktok_id='em bé hyhy',threads_id='minh.threads' where id=(select customer_id from orders where id=?)",id);
  for(String q:List.of("hyhy","@em bé","huyền hab","MINH.THREADS"))
   assertThat(orderQueries.list(new OrderFilter(q,"ALL",null,null,null,"ALL",0,20,"ALL"),owner).items()).as(q).extracting(OrderSummary::id).contains(Long.toString(id));
  assertThat(orderQueries.list(new OrderFilter("không-có-kênh-này","ALL",null,null,null,"ALL",0,20,"ALL"),owner).items()).isEmpty();
 }
 @Test void draftWithATrashedBookStillTakesOutsideBooks(){
  var b=ready();long id=draft();drafts.addItem(id,item(0,"CATALOG",b.id(),null,1000L,1,100L,null),owner);
  jdbc.update("update book_copy set deleted_at=current_timestamp where id=?",Long.parseLong(b.id()));
  drafts.addItem(id,item(1,"MANUAL",null,"Outside after trash",20000L,1,106L,null),owner);
  assertThat(orders.require(id,false).items()).hasSize(2);
 }
 @Test void manualDoesNotCreateCatalogueAndRequiresPriceAndWeight(){
  long id=draft();long books=jdbc.queryForObject("select count(*) from book_copy",Long.class);
  drafts.addItem(id,item(0,"MANUAL",null,"Outside synthetic",75000L,2,250L,null),owner);
  var d=orders.require(id,false);assertThat(d.items().getFirst().bookCopyId()).isNull();assertThat(d.totals().goodsTotal()).isEqualTo(150000);assertThat(d.totals().totalBookWeightGrams()).isEqualTo(500);
  assertThat(jdbc.queryForObject("select count(*) from book_copy",Long.class)).isEqualTo(books);
  assertThatThrownBy(()->drafts.addItem(id,item(1,"MANUAL",null,"Other",null,1,250L,null),owner)).isInstanceOf(AdminApiException.class);
  assertThatThrownBy(()->drafts.addItem(id,item(1,"MANUAL",null,"Other",100L,1,null,null),owner)).isInstanceOf(AdminApiException.class);
 }
 @Test void everyOrderIsAKeepOrder(){
  long id=Long.parseLong(drafts.create(new CreateRequest(Long.toString(customer()),null,UUID.randomUUID()),owner).id());
  assertThat(orders.require(id,false).fulfillmentType()).isEqualTo("KEEP");
  assertThatThrownBy(()->drafts.create(new CreateRequest(Long.toString(customer()),"IMMEDIATE",UUID.randomUUID()),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors).containsKey("fulfillmentType"));
  assertThatThrownBy(()->drafts.update(id,new UpdateRequest(0L,UUID.randomUUID(),null,"IMMEDIATE",null,null,null,null,null,false),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.fieldErrors).containsKey("fulfillmentType"));
 }
 @Test void archivedCustomerAndSwitchAfterPaymentAreBlocked(){
  long archived=customer();jdbc.update("update customer set status='ARCHIVED' where id=?",archived);
  assertThatThrownBy(()->drafts.create(new CreateRequest(Long.toString(archived),"KEEP",UUID.randomUUID()),owner)).isInstanceOf(AdminApiException.class);
  long id=draft();jdbc.update("insert into order_payments(order_id,transaction_type,amount,occurred_at,created_by) values(?,'DEPOSIT',100000,current_timestamp,?)",id,owner.getId());
  assertThatThrownBy(()->drafts.update(id,new UpdateRequest(0L,UUID.randomUUID(),Long.toString(customer()),"KEEP",null,null,null,null,null,false),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(409));
 }
 @Test void manualConfirmationIsBoundToCurrentMatchesAndTitle(){
  var b=ready();long id=draft();var matches=matching.match(b.title());
  assertThatThrownBy(()->drafts.addItem(id,item(0,"MANUAL",null,b.title(),1L,1,1L,null),owner)).isInstanceOfSatisfying(CatalogMatchService.ManualMatchException.class,e->assertThat(e.matches.items()).isNotEmpty());
  var confirmation=new MatchConfirmation(matches.normalizedTitle(),matches.fingerprint());
  drafts.addItem(id,item(0,"MANUAL",null,b.title(),1L,1,1L,confirmation),owner);
  ready();
  assertThatThrownBy(()->drafts.addItem(id,item(1,"MANUAL",null,b.title(),1L,1,1L,confirmation),owner)).isInstanceOf(CatalogMatchService.ManualMatchException.class);
 }
 @Test void keepingItemChangesReconcileOnlyDelta(){
  var b=ready();long book=Long.parseLong(b.id()),id=draft();jdbc.update("update book_variant set stock=2 where book_copy_id=?",book);
  drafts.addItem(id,item(0,"CATALOG",b.id(),null,100L,1,250L,null),owner);
  jdbc.update("update orders set status='KEEPING',fulfillment_type='KEEP',keep_started_at=current_timestamp,keep_until=current_timestamp+interval '14 days' where id=?",id);
  drafts.addItem(id,item(1,"CATALOG",b.id(),null,200L,1,300L,null),owner);
  assertThat(queries.detail(book,owner).totalStock()).isZero();
  var last=orders.require(id,false).items().getLast();drafts.removeItem(id,Long.parseLong(last.id()),new ReasonRequest(2L,UUID.randomUUID(),"Book no longer wanted"),owner);
  assertThat(queries.detail(book,owner).totalStock()).isEqualTo(1);
 }
 @Autowired OrderKeepService keeps;
 private long removableKeep(){var b=ready();jdbc.update("update book_variant set stock=2 where book_copy_id=?",Long.parseLong(b.id()));var d=drafts.create(new CreateRequest(Long.toString(customer()),"KEEP",UUID.randomUUID()),owner);long id=Long.parseLong(d.id());drafts.addItem(id,item(0,"CATALOG",b.id(),null,100L,2,250L,null),owner);keeps.keep(id,new KeepRequest(1L,UUID.randomUUID(),true,"Owner keep exception"),owner);return id;}
 @Test void removingKeepingItemRequiresReason(){
  long id=removableKeep();var d=orders.require(id,false);var line=d.items().getFirst();
  assertThatThrownBy(()->drafts.removeItem(id,Long.parseLong(line.id()),new ReasonRequest(2L,UUID.randomUUID(),null),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(400));
  assertThat(orders.require(id,false).items()).hasSize(1);assertThat(queries.detail(Long.parseLong(line.bookCopyId()),owner).totalStock()).isZero();assertThat(orders.require(id,false).version()).isEqualTo(2);
 }
 @Test void reducingKeepingQuantityAlsoRequiresReason(){
  long id=removableKeep();var line=orders.require(id,false).items().getFirst();
  assertThatThrownBy(()->drafts.updateItem(id,Long.parseLong(line.id()),item(2,"CATALOG",line.bookCopyId(),null,100L,1,250L,null),owner)).isInstanceOfSatisfying(AdminApiException.class,e->assertThat(e.status).isEqualTo(400));
  assertThat(queries.detail(Long.parseLong(line.bookCopyId()),owner).totalStock()).isZero();assertThat(orders.require(id,false).items().getFirst().quantity()).isEqualTo(2);
 }

 @Test void reasonHistorySurvivesDeletionAndRetryRestoresOnlyOnce(){
  long id=removableKeep();var line=orders.require(id,false).items().getFirst();var r=new ReasonRequest(2L,UUID.randomUUID(),"Customer changed choice");
  assertThatThrownBy(()->drafts.removeItem(id,Long.parseLong(line.id()),new ReasonRequest(2L,UUID.randomUUID(),"  "),owner)).isInstanceOf(AdminApiException.class);
  var first=drafts.removeItem(id,Long.parseLong(line.id()),r,owner);assertThat(drafts.removeItem(id,Long.parseLong(line.id()),r,owner)).isEqualTo(first);
  var d=orders.require(id,false);assertThat(d.items()).isEmpty();assertThat(queries.detail(Long.parseLong(line.bookCopyId()),owner).totalStock()).isEqualTo(2);
  var note=d.notes().getLast();assertThat(note.reason()).isEqualTo("Customer changed choice");assertThat(note.itemId()).isEqualTo(line.id());assertThat(note.bookCodeSnapshot()).isEqualTo(line.bookCodeSnapshot());assertThat(note.titleSnapshot()).isEqualTo(line.titleSnapshot());assertThat(note.quantityRemoved()).isEqualTo(2);assertThat(note.actorId()).isEqualTo(owner.getId().toString());
 }
 @Test void quantityReductionStoresReasonAndRemovedQuantity(){
  long id=removableKeep();var line=orders.require(id,false).items().getFirst();
  drafts.updateItem(id,Long.parseLong(line.id()),new ItemRequest(2L,UUID.randomUUID(),"CATALOG",line.bookCopyId(),null,100L,1L,250L,null,"Customer reduced quantity",null,"L"),owner);
  var d=orders.require(id,false);assertThat(d.items().getFirst().quantity()).isEqualTo(1);assertThat(d.notes().getLast().quantityRemoved()).isEqualTo(1);assertThat(d.notes().getLast().reason()).isEqualTo("Customer reduced quantity");assertThat(queries.detail(Long.parseLong(line.bookCopyId()),owner).totalStock()).isEqualTo(1);
 }
 @Test void draftRemovalDoesNotRequireReason(){long id=draft();long item=manual(id,100L,1,250);drafts.removeItem(id,item,new ReasonRequest(0L,UUID.randomUUID(),null),owner);assertThat(orders.require(id,false).items()).isEmpty();}

 private long manualLine(long order,long version,String title,MatchConfirmation c){drafts.addItem(order,item(version,"MANUAL",null,title,75000L,1,250L,c),owner);return Long.parseLong(orders.require(order,false).items().getLast().id());}
 private String evidence(long itemId){return jdbc.queryForObject("select manual_match_evidence from order_items where id=?",String.class,itemId);}
 private ItemRequest day(long version,String title,long price,String soldOn){return new ItemRequest(version,UUID.randomUUID(),"MANUAL",null,title,price,1L,250L,null,null,soldOn,"L","PICTURE_BOOK");}
 @Test void sameTitleEditNeverAsksAgain(){
  var b=ready();rename(b.id(),"Something else");long id=draft();long line=manualLine(id,0,"Alpha",null);
  rename(b.id(),"Alpha");
  drafts.updateItem(id,line,day(1,"Alpha",75000L,"2026-11-03"),owner);
  assertThat(orders.require(id,false).items().getFirst().soldOn()).isEqualTo("2026-11-03");
 }
 @Test void sameTitleEditSurvivesCatalogueVersionChange(){
  var b=ready();rename(b.id(),"Alpha");long id=draft();var m=matching.match("Alpha");
  long line=manualLine(id,0,"Alpha",confirmed(m));
  jdbc.update("update book_copy set version=version+1 where id=?",Long.parseLong(b.id()));
  drafts.updateItem(id,line,day(1,"Alpha",99000L,null),owner);
  assertThat(orders.require(id,false).items().getFirst().unitPriceVnd()).isEqualTo(99000L);assertThat(evidence(line)).isEqualTo(m.fingerprint());
 }
 @Test void renameToExactTitleStillAsks(){
  var b=ready();rename(b.id(),"Alpha");long id=draft();long line=manualLine(id,0,"Beta",null);
  assertThatThrownBy(()->drafts.updateItem(id,line,day(1,"Alpha",75000L,null),owner)).isInstanceOf(CatalogMatchService.ManualMatchException.class);
 }
 @Test void exactTitleNeedsOnlyConfirmation(){
  var b=ready();rename(b.id(),"Alpha");long id=draft();var m=matching.match("Alpha");
  assertThatThrownBy(()->manualLine(id,0,"Alpha",null)).isInstanceOf(CatalogMatchService.ManualMatchException.class);
  assertThat(evidence(manualLine(id,0,"Alpha",confirmed(m)))).isEqualTo(m.fingerprint());
 }
 private static MatchConfirmation confirmed(MatchResult m){return new MatchConfirmation(m.normalizedTitle(),m.fingerprint());}
 private void rename(String id,String title){jdbc.update("update book_copy set title=? where id=?",title,Long.parseLong(id));}
 @Test void nearTitleSavesWithoutConfirmation(){
  rename(ready().id(),"Harry Potter tập 3");long id=draft();
  drafts.addItem(id,item(0,"MANUAL",null,"Harry Potter tập 2",1L,1,1L,null),owner);
  assertThat(evidence(Long.parseLong(orders.require(id,false).items().getFirst().id()))).isNull();
 }
 @Test void titleDifferingOnlyByPunctuationStillNeedsConfirmation(){
  rename(ready().id(),"Totto-chan!");long id=draft();
  assertThatThrownBy(()->drafts.addItem(id,item(0,"MANUAL",null,"totto chan",1L,1,1L,null),owner)).isInstanceOfSatisfying(CatalogMatchService.ManualMatchException.class,e->assertThat(e.matches.items().getFirst().exact()).isTrue());
 }
 @Test void unchangedOldLineKeepsEvidenceWhenNoLongerExact(){
  var b=ready();long id=draft();var m=matching.match(b.title());
  drafts.addItem(id,item(0,"MANUAL",null,b.title(),75000L,1,1L,new MatchConfirmation(m.normalizedTitle(),m.fingerprint())),owner);
  long itemId=Long.parseLong(orders.require(id,false).items().getFirst().id());
  rename(b.id(),"Hoàn toàn khác");
  drafts.updateItem(id,itemId,item(1,"MANUAL",null,b.title(),99000L,1,1L,null),owner);
  var row=jdbc.queryForMap("select manual_match_evidence e,unit_price_vnd p from order_items where id=?",itemId);
  assertThat(row).containsEntry("e",m.fingerprint()).containsEntry("p",99000L);
  drafts.updateItem(id,itemId,item(2,"MANUAL",null,"Tên mới hẳn",99000L,1,1L,null),owner);
  assertThat(evidence(itemId)).isNull();
 }
}
