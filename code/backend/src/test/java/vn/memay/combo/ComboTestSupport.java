package vn.memay.combo;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Value;
import tools.jackson.databind.JsonNode;
import vn.memay.support.*;
import java.net.http.HttpResponse;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;
abstract class ComboTestSupport extends CatalogueTestSupport {
 static final String ROOT="/api/v1/admin/combos";
 @Value("${local.server.port}") int port;
 AdminHttpClient api;
 @BeforeEach void login()throws Exception{api=client(owner.getEmail());}
 AdminHttpClient client(String email)throws Exception{var c=new AdminHttpClient(port);c.login(email);return c;}
 /** A catalogue book priced 10 000đ with the given sellable stock. */
 long book(String title,long stock){
  var b=seed(owner,BookFixtures.write(title,"PICTURE_BOOK","HARDCOVER",10000L,null,null,List.of("AGE_4_6"),List.of()));
  long id=Long.parseLong(b.id());stock(id,stock);return id;
 }
 List<Long> books(int n,long stock){var out=new ArrayList<Long>();for(int i=0;i<n;i++)out.add(book("Sách "+i,stock));return out;}
 void stock(long id,long n){jdbc.update("update book_variant set stock=? where book_copy_id=?",n,id);}
 String code(long book){return jdbc.queryForObject("select book_code from book_copy where id=?",String.class,book);}
 UUID image(){return image(owner.getId(),"READY","COMBO");}
 UUID image(long actor,String state,String purpose){
  UUID id=UUID.randomUUID(),g=UUID.randomUUID(),j=UUID.randomUUID();
  jdbc.update("insert into image_recipe(version,worker_digest,configuration) values('v1','test','{}') on conflict do nothing");
  jdbc.update("insert into image_asset(media_id) values(?)",id);
  jdbc.update("insert into image_generation(id,media_id,recipe_version) values(?,?,'v1')",g,id);
  jdbc.update("insert into image_job(id,media_id,generation_id,kind,status,input_key,dedupe_key) values(?,?,?,'PROCESS',?,'banners/staging/00000000-0000-0000-0000-000000000000/input',?)",j,id,g,state,j.toString());
  jdbc.update("insert into hero_banner_upload(media_id,generation_id,job_id,owner_id,request_key,input_key,sha256,purpose) values(?,?,?,?,?,'banners/staging/00000000-0000-0000-0000-000000000000/input',?,?)",id,g,j,actor,UUID.randomUUID(),"0".repeat(64),purpose);
  return id;
 }
 Map<String,Object> body(String name,Long price,String status,List<Long> books,List<UUID> media){
  var b=new HashMap<String,Object>();
  b.put("requestId",UUID.randomUUID().toString());b.put("name",name);b.put("description","Mô tả");b.put("priceVnd",price);b.put("status",status);
  b.put("topicIds",List.of());b.put("ageGroups",List.of("AGE_4_6"));
  b.put("bookCopyIds",books.stream().map(String::valueOf).toList());b.put("mediaIds",media.stream().map(UUID::toString).toList());
  return b;
 }
 HttpResponse<String> create(Map<String,Object> body)throws Exception{return api.send("POST",ROOT,json(body),true);}
 JsonNode created(Map<String,Object> body)throws Exception{var r=create(body);assertThat(r.statusCode()).as(r.body()).isEqualTo(201);return tree(r);}
 HttpResponse<String> put(JsonNode combo,Map<String,Object> body)throws Exception{
  body.put("version",combo.path("version").asLong());return api.send("PUT",ROOT+"/"+combo.path("id").asString(),json(body),true);
 }
 JsonNode get(JsonNode combo)throws Exception{var r=api.send("GET",ROOT+"/"+combo.path("id").asString(),null,false);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);return tree(r);}
 static void field(HttpResponse<String> r,String field){
  assertThat(r.statusCode()).as(r.body()).isEqualTo(400);assertThat(tree(r).path("fieldErrors").has(field)).as(r.body()).isTrue();
 }
 static List<String> ids(JsonNode array,String key){var out=new ArrayList<String>();array.forEach(n->out.add(n.path(key).asString()));return out;}
 /** An order line taken from the combo; the order starts as a draft. */
 long sell(JsonNode combo,long book){
  long customer=jdbc.queryForObject("insert into customer(full_name,created_by) values('Synthetic customer',?) returning id",Long.class,owner.getId());
  long order=jdbc.queryForObject("insert into orders(customer_id,customer_code_snapshot,customer_name_snapshot,created_by) values(?,'KH-TEST','Synthetic customer',?) returning id",Long.class,customer,owner.getId());
  jdbc.update("insert into order_items(order_id,source_type,book_copy_id,listing_id,book_code_snapshot,title_snapshot,unit_price_vnd,quantity,created_by,combo_id) values(?,'CATALOG',?,(select id from listing where book_copy_id=?),'MM','Synthetic book',1,1,?,?)",order,book,book,owner.getId(),combo.path("id").asLong());
  return order;
 }
}
