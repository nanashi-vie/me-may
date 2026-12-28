package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.memay.catalogue.BookDtos.*;
import vn.memay.common.AdminApiException;
import vn.memay.support.OrderTestSupport;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderDtos.*;
/** Owner 20/12/2026: an outside book typed into an order can also become one unpublished book. */
class OrderSaveBookTest extends OrderTestSupport {
 @Autowired OrderDraftService drafts;@Autowired OrderKeepService keeps;@Autowired OrderCorrectionService corrections;@Autowired CatalogMatchService match;
 private ItemRequest line(long version,UUID request,Boolean save,String title,String category,long quantity,String lot,MatchConfirmation confirm){return new ItemRequest(version,request,"MANUAL",null,title,45000L,quantity,250L,confirm,null,null,lot,category,null,null,null,save);}
 private MutationResult add(long id,long version,Boolean save,String title,String category,long quantity){return drafts.addItem(id,line(version,UUID.randomUUID(),save,title,category,quantity,"L",null),owner);}
 private long books(){return jdbc.queryForObject("select count(*) from book_copy",Long.class);}
 private AdminApiException refused(org.assertj.core.api.ThrowableAssert.ThrowingCallable call){return catchThrowableOfType(AdminApiException.class,call);}

 @Test void savesTheLineAndOneUnpublishedBookTogether(){
  long id=draft();var r=add(id,0,true," Totoro ","PICTURE_BOOK",5);
  var b=queries.detail(Long.parseLong(r.createdBook().id()),owner);
  assertThat(b.bookCode()).isEqualTo(r.createdBook().bookCode()).startsWith("MM-");assertThat(books()).isEqualTo(1);
  assertThat(b.title()).isEqualTo("Totoro");assertThat(b.categoryCode()).isEqualTo("PICTURE_BOOK");assertThat(b.weightG()).isEqualTo(250L);
  assertThat(b.conditionNote()).isEqualTo("Lô hàng: L");assertThat(b.publication()).isEqualTo(Publication.ARCHIVED);assertThat(b.publishedAt()).isNull();
  assertThat(b.totalStock()).isZero();assertThat(b.priceMinVnd()).isNull();assertThat(b.priceMaxVnd()).isNull();
  assertThat(orders.require(id,false).items()).singleElement().satisfies(i->{assertThat(i.sourceType()).isEqualTo("MANUAL");assertThat(i.bookCopyId()).isNull();assertThat(i.quantity()).isEqualTo(5);});
 }
 /** The website has no "Khác", so the owner picks a real category before publishing. */
 @Test void worksOnAKeptOrderAndLeavesTheOrderOnlyCategoryBlankOnTheBook(){
  long id=draft();manual(id,1000,1,100);jdbc.update("update orders set status='KEEPING',keep_started_at=now(),keep_until=now()+interval '14 days' where id=?",id);
  var r=add(id,0,true,"Không thể loại","OTHER",1);
  var b=queries.detail(Long.parseLong(r.createdBook().id()),owner);assertThat(b.categoryCode()).isNull();assertThat(b.totalStock()).isZero();
  assertThat(jdbc.queryForObject("select count(*) from order_reservation where order_id=? and state='ACTIVE'",Long.class,id)).isZero();
 }
 @Test void createsNoBookUnlessAsked(){
  long id=draft();assertThat(add(id,0,null,"Một","PICTURE_BOOK",1).createdBook()).isNull();assertThat(add(id,1,false,"Hai","PICTURE_BOOK",1).createdBook()).isNull();assertThat(books()).isZero();
 }
 @Test void sameRequestAgainReturnsTheSameBook(){
  long id=draft();var r=line(0,UUID.randomUUID(),true,"Totoro","PICTURE_BOOK",1,"L",null);var first=drafts.addItem(id,r,owner);
  assertThat(drafts.addItem(id,r,owner).createdBook()).isEqualTo(first.createdBook()).isNotNull();assertThat(books()).isEqualTo(1);assertThat(orders.require(id,false).items()).hasSize(1);
 }
 @Test void aBookWithTheSameTitleIsRefusedAndTheOrderStaysAsItWas(){
  var web=ready();long id=draft();String title="  "+web.title().toUpperCase(Locale.ROOT)+"! ";var found=match.match(title);
  assertThat(found.items()).anyMatch(CatalogCandidate::exact);
  var e=refused(()->drafts.addItem(id,line(0,UUID.randomUUID(),true,title,"PICTURE_BOOK",1,"L",new MatchConfirmation(found.normalizedTitle(),found.fingerprint())),owner));
  assertThat(e.status).isEqualTo(400);assertThat(e.fieldErrors).containsEntry("saveToCatalogue",List.of("Đã có sách trùng tên trên website."));
  assertThat(orders.require(id,false).items()).isEmpty();assertThat(orders.require(id,false).version()).isZero();assertThat(books()).isEqualTo(1);
 }
 @Test void aRefusedLineLeavesNoBook(){
  long id=draft();
  assertThat(refused(()->drafts.addItem(id,line(0,UUID.randomUUID(),true,"Totoro","PICTURE_BOOK",1,"Lô lạ",null),owner)).fieldErrors).containsOnlyKeys("lotLabel");
  assertThat(refused(()->add(id,0,true,"Totoro","KHONG_CO",1)).fieldErrors).containsOnlyKeys("categoryCode");
  assertThat(books()).isZero();assertThat(orders.require(id,false).items()).isEmpty();
 }
 @Test void onlyANewOutsideLineCanBeSaved(){
  var web=ready();long id=draft();add(id,0,null,"Totoro","PICTURE_BOOK",1);long item=Long.parseLong(orders.require(id,false).items().getFirst().id());
  assertThat(refused(()->drafts.addItem(id,new ItemRequest(1L,UUID.randomUUID(),"CATALOG",web.id(),null,1000L,1L,100L,null,null,null,"L",null,null,null,null,true),owner)).fieldErrors).containsOnlyKeys("saveToCatalogue");
  assertThat(refused(()->drafts.updateItem(id,item,line(1,UUID.randomUUID(),true,"Totoro","PICTURE_BOOK",1,"L",null),owner)).fieldErrors).containsOnlyKeys("saveToCatalogue");
  jdbc.update("update orders set status='COMPLETED',completed_at=now() where id=?",id);
  assertThat(refused(()->corrections.correct(id,new CorrectionRequest(1L,UUID.randomUUID(),"Thiếu sách",List.of(new CorrectionChange("ADD",null,line(1,null,true,"Mới","PICTURE_BOOK",1,"L",null)))),owner)).fieldErrors).containsOnlyKeys("changes[0].saveToCatalogue");
  assertThat(books()).isEqualTo(1);
 }
 @Test void removingTheLineOrCancellingKeepsTheBook(){
  long id=draft();var r=add(id,0,true,"Totoro","PICTURE_BOOK",3);add(id,1,true,"Ponyo","PICTURE_BOOK",1);
  drafts.removeItem(id,Long.parseLong(orders.require(id,false).items().getFirst().id()),new ReasonRequest(2L,UUID.randomUUID(),"Bỏ"),owner);
  keeps.cancel(id,new ReasonRequest(3L,UUID.randomUUID(),"Khách đổi ý"),owner);
  assertThat(books()).isEqualTo(2);assertThat(queries.detail(Long.parseLong(r.createdBook().id()),owner).totalStock()).isZero();
 }
 @Test void twoOrdersSavingOneTitleMakeOneBook()throws Exception{
  long a=draft(),b=draft();var barrier=new CyclicBarrier(2);
  try(var pool=Executors.newFixedThreadPool(2)){
   java.util.function.LongFunction<Callable<Object>> save=id->()->{barrier.await();try{return add(id,0,true,"Totoro","PICTURE_BOOK",1);}catch(AdminApiException e){return e;}};
   var results=new ArrayList<Object>();for(var f:pool.invokeAll(List.of(save.apply(a),save.apply(b))))results.add(f.get(20,TimeUnit.SECONDS));
   assertThat(results).filteredOn(MutationResult.class::isInstance).hasSize(1);
   assertThat(results).filteredOn(AdminApiException.class::isInstance).singleElement().satisfies(e->assertThat(((AdminApiException)e).status).isIn(400,409));
  }
  assertThat(books()).isEqualTo(1);assertThat(orders.require(a,false).items().size()+orders.require(b,false).items().size()).isEqualTo(1);
 }
 @Test void theBookHistoryNamesTheOrder(){
  var r=add(draft(),0,true,"Totoro","PICTURE_BOOK",1);
  assertThat(jdbc.queryForMap("select after_data->>'source' source,after_data->>'orderCode' code,after_data->>'title' title from audit_event where target_type='BOOK' and target_id=? and action='CREATE'",Long.parseLong(r.createdBook().id()))).containsEntry("source","ORDER").containsEntry("code",r.orderCode()).containsEntry("title","Totoro");
 }
 @Autowired org.springframework.transaction.PlatformTransactionManager transactions;
 /** The book import takes the title lock and then its book rows; a ticked add has to queue in the same order. */
 @Test void waitingForTheTitleLockHoldsNoBookOfTheOrder()throws Exception{
  var web=ready();long book=Long.parseLong(web.id()),id=draft();
  drafts.addItem(id,new ItemRequest(0L,UUID.randomUUID(),"CATALOG",web.id(),null,1000L,1L,100L,null,null,null,"L"),owner);
  try(var pool=Executors.newSingleThreadExecutor()){
   var added=new org.springframework.transaction.support.TransactionTemplate(transactions).execute(s->{
    jdbc.execute("select pg_advisory_xact_lock(hashtext('memay.book-import.titles'))");
    var waiting=pool.submit(()->add(id,1,true,"Totoro","PICTURE_BOOK",1));
    assertThatThrownBy(()->waiting.get(700,TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
    assertThatCode(()->jdbc.queryForList("select id from book_copy where id=? for update nowait",book)).doesNotThrowAnyException();return waiting;});
   assertThat(added.get(10,TimeUnit.SECONDS).createdBook()).isNotNull();
  }
 }
}
