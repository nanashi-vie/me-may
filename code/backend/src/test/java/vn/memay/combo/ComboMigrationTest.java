package vn.memay.combo;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import vn.memay.support.PgTestData;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
class ComboMigrationTest {
 @Test void v56ConstraintsHold(){
  String schema="combo_"+UUID.randomUUID().toString().replace("-","");var jdbc=PgTestData.jdbc(schema);
  try{
   Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema).load().migrate();
   long admin=jdbc.queryForObject("insert into admin_user(email,password_hash,role) values('owner@combo.test','x','OWNER') returning id",Long.class);
   long book=jdbc.queryForObject("insert into book_copy(book_code,title) values('MM-TEST','Book') returning id",Long.class);
   long combo=jdbc.queryForObject("insert into combo(code,name,status,request_id,created_by) values('CB-000001','Combo','HIDDEN',?,?) returning id",Long.class,UUID.randomUUID(),admin);
   jdbc.update("insert into combo_item(combo_id,book_copy_id,position) values(?,?,0)",combo,book);
   assertThatThrownBy(()->jdbc.update("insert into combo_item(combo_id,book_copy_id,position) values(?,?,1)",combo,book)).isInstanceOf(DataIntegrityViolationException.class);
   long customer=jdbc.queryForObject("insert into customer(full_name) values('Synthetic customer') returning id",Long.class);
   long order=jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot) values(?,'KH-TEST','Synthetic customer') returning id",Long.class,customer);
   assertThatThrownBy(()->jdbc.update("insert into order_items(order_id,source_type,title_snapshot,unit_price_vnd,quantity,created_by,combo_id) values(?,'MANUAL','Manual',1,1,?,?)",order,admin,combo))
    .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("order_items_combo_catalog_check");
   assertThatThrownBy(()->jdbc.update("insert into combo(code,name,status,request_id,created_by) values('CB-000002','Other','HIDDEN',(select request_id from combo),?)",admin)).isInstanceOf(DataIntegrityViolationException.class);
   assertThat(jdbc.queryForObject("select nextval('combo_code_seq')",Long.class)).isEqualTo(1L);
   assertThat(jdbc.queryForObject("select column_default from information_schema.columns where table_schema=? and table_name='hero_banner_upload' and column_name='purpose'",String.class,schema)).contains("BANNER");
  }finally{PgTestData.jdbc().execute("drop schema if exists "+schema+" cascade");}
 }
}
