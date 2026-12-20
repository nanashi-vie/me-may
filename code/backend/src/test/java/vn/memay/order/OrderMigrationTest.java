package vn.memay.order;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import vn.memay.support.PgTestData;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
class OrderMigrationTest {
 @Test void addsOrdersWithoutChangingBooksOrCustomers(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("33").load().migrate();
   jdbc.update("insert into book_copy(book_code,title) values('MM-TEST','Preserved')");
   jdbc.update("insert into customer(full_name) values('Synthetic customer')");
   var books=jdbc.queryForList("select * from book_copy");var customers=jdbc.queryForList("select * from customer");
   cfg.target("34").load().migrate();
   assertThat(jdbc.queryForObject("select to_regclass('orders') is not null",Boolean.class)).isTrue();
   assertThat(jdbc.queryForList("select * from book_copy")).isEqualTo(books);
   assertThat(jdbc.queryForList("select * from customer")).isEqualTo(customers);
   long customer=((Number)customers.getFirst().get("id")).longValue();
   String code=jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot) values(?,'KH-TEST','Synthetic customer') returning order_code",String.class,customer);
   assertThat(code).isEqualTo("DH-000001");
   assertThatThrownBy(()->jdbc.update("update orders set status='BAD'")).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
   assertThatThrownBy(()->jdbc.update("update orders set discount_amount=-1")).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
   assertThatThrownBy(()->jdbc.update("delete from customer where id=?",customer)).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 @Test void v39MergesPaymentsAndClosesUnsuccessful(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("38").load().migrate();
   long admin=jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('owner@v39.test','x','OWNER') returning id",Long.class);
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   long order=jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,status,created_by) values(?,'KH-TEST','Synthetic customer','UNSUCCESSFUL',?) returning id",Long.class,customer,admin);
   jdbc.update("insert into order_shipments(order_id,attempt_no,state,shipping_snapshot,failed_at,failed_by,failure_reason) values(?,1,'FAILED','{}',now(),?,'Returned')",order,admin);
   for(var row:new Object[][]{{"DEPOSIT",100000,"BANK_TRANSFER"},{"PAYMENT",200000,"CASH"},{"REFUND",50000,"OTHER"}})
    jdbc.update("insert into order_payments(order_id,transaction_type,amount,payment_method,occurred_at,created_by) values(?,?,?,?,now(),?)",order,row[0],row[1],row[2],admin);
   cfg.target("39").load().migrate();
   assertThat(jdbc.queryForObject("select status from orders where id=?",String.class,order)).isEqualTo("COMPLETED");
   assertThat(jdbc.queryForObject("select state from order_shipments where order_id=?",String.class,order)).isEqualTo("FAILED");
   assertThat(jdbc.queryForObject("select count(*) from order_payments where transaction_type='PAYMENT'",Long.class)).isZero();
   assertThat(jdbc.queryForObject("select sum(case when transaction_type='REFUND' then -amount else amount end) from order_payments",Long.class)).isEqualTo(250000);
   assertThat(jdbc.queryForObject("select count(*) from information_schema.columns where table_schema=? and table_name='order_payments' and column_name='payment_method'",Long.class,schema)).isZero();
   assertThat(jdbc.queryForObject("select count(*) from order_payments where proof_key is null",Long.class)).isEqualTo(3);
   assertThatThrownBy(()->jdbc.update("insert into order_payments(order_id,transaction_type,amount,occurred_at,created_by) values(?,'PAYMENT',1,now(),?)",order,admin)).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
   assertThatThrownBy(()->jdbc.update("update orders set status='UNSUCCESSFUL'")).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
   assertThatThrownBy(()->jdbc.update("update order_payments set proof_key='x'")).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 @Test void v50DropsDiscountColumn(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("49").load().migrate();
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   long order=jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot) values(?,'KH-TEST','Synthetic customer') returning id",Long.class,customer);
   cfg.target("50").load().migrate();
   assertThat(jdbc.queryForObject("select count(*) from information_schema.columns where table_schema=? and table_name='orders' and column_name='discount_amount'",Long.class,schema)).isZero();
   assertThat(jdbc.queryForObject("select count(*) from orders where id=?",Long.class,order)).isOne();
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 @Test void v50RefusesWhenAnyOrderHasDiscount(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("49").load().migrate();
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   jdbc.update("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,discount_amount,deleted_at) values(?,'KH-TEST','Synthetic customer',1000,now())",customer);
   assertThatThrownBy(()->cfg.target("50").load().migrate()).isInstanceOf(org.flywaydb.core.api.FlywayException.class).hasStackTraceContaining("discount_amount");
   assertThat(jdbc.queryForObject("select count(*) from information_schema.columns where table_schema=? and table_name='orders' and column_name='discount_amount'",Long.class,schema)).isOne();
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 @Test void v51TurnsImmediateOrdersIntoKeepsAndTrustsPackedAndCompletedOnes(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("50").load().migrate();
   long admin=jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('owner@v51.test','x','OWNER') returning id",Long.class);
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   for(String status:new String[]{"DRAFT","KEEPING","READY_TO_SHIP","COMPLETED","CANCELLED"}){
    long order=jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,status,version) values(?,'KH-TEST','Synthetic customer',?,4) returning id",Long.class,customer,status);
    jdbc.update("insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'MANUAL','Synthetic',1000,1,100,?)",order,admin);
   }
   var before=jdbc.queryForList("select id,status,version,updated_at,keep_started_at,keep_until from orders order by id");
   cfg.target("51").load().migrate();
   assertThat(jdbc.queryForList("select id,status,version,updated_at,keep_started_at,keep_until from orders order by id")).isEqualTo(before);
   assertThat(jdbc.queryForList("select distinct fulfillment_type from orders",String.class)).containsExactly("KEEP");
   assertThat(jdbc.queryForList("select o.status from orders o join order_items i on i.order_id=o.id where i.checked_at is not null order by o.id",String.class)).containsExactly("READY_TO_SHIP","COMPLETED");
   jdbc.update("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot) values(?,'KH-TEST','Synthetic customer')",customer);
   assertThat(jdbc.queryForList("select distinct fulfillment_type from orders",String.class)).containsExactly("KEEP");
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 @Test void v52AllowsLotsOnWebsiteBooksAndKeepsOldOnes(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("51").load().migrate();
   long admin=jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('owner@v52.test','x','OWNER') returning id",Long.class);
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   long order=jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot) values(?,'KH-TEST','Synthetic customer') returning id",Long.class,customer);
   jdbc.update("insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by,lot_label) values(?,'MANUAL','Outside',1000,1,100,?,'Lô 1')",order,admin);
   long book=jdbc.queryForObject("insert into book_copy(book_code,title) values('MM-TEST','Website') returning id",Long.class);
   long listing=jdbc.queryForObject("insert into listing(book_copy_id,slug) values(?,'website') returning id",Long.class,book);
   jdbc.update("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'CATALOG',?,?,'MM-TEST','Website',1000,1,100,?)",order,book,listing,admin);
   assertThatThrownBy(()->jdbc.update("update order_items set lot_label='Lô 2' where source_type='CATALOG'")).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
   cfg.target("52").load().migrate();
   jdbc.update("update order_items set lot_label='Lô 2' where source_type='CATALOG'");
   assertThat(jdbc.queryForList("select lot_label from order_items order by id",String.class)).containsExactly("Lô 1","Lô 2");
   assertThatThrownBy(()->jdbc.update("update order_items set category_id=(select min(id) from category) where source_type='CATALOG'")).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 @Test void v53AddsTransferPairs(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("52").load().migrate();
   long admin=jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('owner@v53.test','x','OWNER') returning id",Long.class);
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   long order=jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot) values(?,'KH-TEST','Synthetic customer') returning id",Long.class,customer);
   jdbc.update("insert into order_payments(order_id,transaction_type,amount,occurred_at,created_by) values(?,'DEPOSIT',100000,now(),?)",order,admin);
   cfg.target("53").load().migrate();
   assertThat(jdbc.queryForObject("select count(*) from order_payments where transaction_type='DEPOSIT' and amount=100000 and transfer_id is null and transfer_order_code is null",Long.class)).isOne();
   String insert="insert into order_payments(order_id,transaction_type,amount,occurred_at,created_by,transfer_id,transfer_order_code) values(?,?,1,now(),?,?,?)";var pair=UUID.randomUUID();
   jdbc.update(insert,order,"TRANSFER_OUT",admin,pair,"DH-000002");jdbc.update(insert,order,"TRANSFER_IN",admin,pair,"DH-000001");
   for(var bad:new Object[][]{{"TRANSFER_OUT",pair,"DH-000002"},{"TRANSFER_OUT",null,"DH-000002"},{"TRANSFER_IN",UUID.randomUUID(),null},{"DEPOSIT",UUID.randomUUID(),"DH-000002"},{"PAYMENT",null,null}})
    assertThatThrownBy(()->jdbc.update(insert,order,bad[0],admin,bad[1],bad[2])).as(java.util.Arrays.toString(bad)).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
   assertThatThrownBy(()->jdbc.update("update order_payments set proof_key='x',proof_mime='image/png',proof_bytes=1,proof_sha256=repeat('a',64) where transaction_type='TRANSFER_IN'")).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 /** Two drafts list the same last copy: the older one gets it, and nothing goes below zero. */
 @Test void v54HoldsExistingDraftsOldestFirst(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("53").load().migrate();
   long admin=jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('owner@v54.test','x','OWNER') returning id",Long.class);
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   long last=book(jdbc,"MM-LAST",1),split=book(jdbc,"MM-SPLIT",2,1),gone=book(jdbc,"MM-GONE",5),kept=book(jdbc,"MM-KEPT",4);
   jdbc.update("update book_copy set deleted_at=now() where id=?",gone);
   // The newer order has the lower id: age decides, not id.
   long newer=order(jdbc,customer,admin,"DRAFT","2026-12-02"),older=order(jdbc,customer,admin,"DRAFT","2026-12-01"),trashed=order(jdbc,customer,admin,"DRAFT","2026-11-01"),keeping=order(jdbc,customer,admin,"KEEPING","2026-11-01");
   jdbc.update("update orders set deleted_at=now() where id=?",trashed);
   line(jdbc,newer,last,admin,1);line(jdbc,older,last,admin,1);line(jdbc,trashed,split,admin,3);line(jdbc,keeping,kept,admin,1);
   line(jdbc,older,split,admin,1);line(jdbc,older,split,admin,1);line(jdbc,older,gone,admin,1);
   jdbc.update("insert into order_reservation(order_id,book_copy_id,quantity,state) values(?,?,1,'ACTIVE')",keeping,kept);
   jdbc.update("insert into order_reservation(order_id,book_copy_id,quantity,state) values(?,?,0,'RELEASED')",older,last);
   jdbc.update("insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) values(?,'MANUAL','Outside',1000,1,100,?)",older,admin);
   cfg.target("54").load().migrate();
   assertThat(jdbc.queryForList("select order_id||':'||book_copy_id||':'||quantity from order_reservation where state='ACTIVE'",String.class)).containsExactlyInAnyOrder(older+":"+last+":1",older+":"+split+":2",keeping+":"+kept+":1");
   assertThat(jdbc.queryForList("select stock from book_variant where book_copy_id=?",Integer.class,last)).containsExactly(0);
   assertThat(jdbc.queryForList("select stock from book_variant where book_copy_id=? order by sort_order",Integer.class,split)).containsExactly(1,0);
   assertThat(jdbc.queryForList("select stock from book_variant where book_copy_id in (?,?) order by stock",Integer.class,gone,kept)).containsExactly(4,5);
   assertThat(jdbc.queryForMap("select availability,version from book_copy where id=?",last)).containsEntry("availability","SOLD").containsEntry("version",1L);
   assertThat(jdbc.queryForMap("select availability,version from book_copy where id=?",split)).containsEntry("availability","AVAILABLE").containsEntry("version",1L);
   assertThat(jdbc.queryForObject("select version from book_copy where id=?",Long.class,kept)).isZero();
   assertThat(jdbc.queryForObject("select updated_at>'2026-01-01' from listing where book_copy_id=?",Boolean.class,last)).isTrue();
   assertThat(jdbc.queryForList("select action||':'||target_id||':'||actor_id||':'||(before_data->>'totalStock')||':'||(after_data->>'totalStock')||':'||aggregate_version from audit_event where target_type='BOOK'",String.class))
    .containsExactlyInAnyOrder("ORDER_STOCK:"+last+":"+admin+":1:0:1","ORDER_STOCK:"+split+":"+admin+":3:1:1");
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 @Test void v55SeedsOneLotPerKeyWithItsLatestSpelling(){
  String schema="order_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  var cfg=Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
  try{
   cfg.target("54").load().migrate();
   long admin=jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('owner@v55.test','x','OWNER') returning id",Long.class);
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   long open=order(jdbc,customer,admin,"DRAFT","2026-12-01"),trashed=order(jdbc,customer,admin,"CANCELLED","2026-12-01");
   jdbc.update("update orders set deleted_at=now() where id=?",trashed);
   int minute=0;for(var row:new Object[][]{{open,"Lô A"},{open,"lô  a"},{trashed,"T7 - 2026"},{open,"T7- 2026"},{open,"Đợt 1"},{open,null}})
    jdbc.update("insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by,lot_label,added_at) values(?,'MANUAL','Outside',1000,1,100,?,?,cast(? as timestamptz))",row[0],admin,row[1],String.format("2026-12-01T00:%02d:00Z",++minute));
   var before=jdbc.queryForList("select * from order_items order by id");
   cfg.target("55").load().migrate();
   assertThat(jdbc.queryForList("select name from order_lot",String.class)).containsExactlyInAnyOrder("lô  a","T7 - 2026","T7- 2026","Đợt 1");
   assertThat(jdbc.queryForList("select name,key from order_lot")).allSatisfy(r->assertThat(r.get("key")).isEqualTo(OrderLots.key((String)r.get("name"))));
   assertThat(jdbc.queryForList("select * from order_items order by id")).isEqualTo(before);
   assertThatThrownBy(()->jdbc.update("insert into order_lot(name,key) values('LÔ A','lo\u0302 a')")).isInstanceOf(org.springframework.dao.DuplicateKeyException.class);
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
 private static long book(org.springframework.jdbc.core.JdbcTemplate jdbc,String code,int... stocks){
  long id=jdbc.queryForObject("insert into book_copy(book_code,title,availability) values(?,'Website','AVAILABLE') returning id",Long.class,code);
  jdbc.update("insert into listing(book_copy_id,slug,updated_at) values(?,lower(?),'2020-01-01')",id,code);
  for(int i=0;i<stocks.length;i++)jdbc.update("insert into book_variant(book_copy_id,name,stock,sort_order) values(?,?,?,?)",id,stocks.length==1?null:"V"+i,stocks[i],i);
  return id;
 }
 private static long order(org.springframework.jdbc.core.JdbcTemplate jdbc,long customer,long admin,String status,String day){
  return jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,status,created_by,created_at) values(?,'KH-TEST','Synthetic customer',?,?,cast(? as timestamptz)) returning id",Long.class,customer,status,admin,day);
 }
 private static void line(org.springframework.jdbc.core.JdbcTemplate jdbc,long order,long book,long admin,int quantity){
  jdbc.update("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,unit_weight_grams,created_by) select ?,'CATALOG',book_copy_id,id,'MM','Website',1000,?,100,? from listing where book_copy_id=?",order,quantity,admin,book);
 }
}
