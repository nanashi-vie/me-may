package vn.memay.order;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;
class OrderLotApiTest extends OrderTestSupport {
 private static final String BASE="/api/v1/admin/orders/lots";
 @Value("${local.server.port}") int port;private AdminHttpClient api;
 @BeforeEach void login()throws Exception{api=new AdminHttpClient(port);api.login("owner@catalogue.test");}
 private java.net.http.HttpResponse<String> send(String method,String path,Object body)throws Exception{return api.send(method,BASE+path,body==null?null:json(body),!method.equals("GET"));}
 @Test void createsListsRenamesMergesAndDeletes()throws Exception{
  var a=send("POST","",Map.of("name","T7 - 2026"));assertThat(a.statusCode()).isEqualTo(200);String right=tree(a).path("id").asString();
  var near=send("POST","",Map.of("name","T7- 2026"));assertThat(near.statusCode()).isEqualTo(409);assertThat(tree(near).path("error").asString()).isEqualTo("lot_similar");assertThat(tree(near).path("similar").asString()).isEqualTo("T7 - 2026");
  String wrong=tree(send("POST","",Map.of("name","T7- 2026","confirmSimilar",true))).path("id").asString();
  jdbc.update("update order_items set lot_label='T7- 2026' where id=?",manual(draft(),1000,3,100));
  var rows=tree(send("GET","/manage",null));assertThat(rows).hasSize(3);assertThat(rows.get(0).path("name").asString()).isNotBlank();
  assertThat(tree(send("PUT","/"+wrong,Map.of("name","Sai rồi"))).path("to").asString()).isEqualTo("Sai rồi");
  var moved=send("DELETE","/"+wrong,Map.of("expectedBooks",3,"mergeIntoId",right));assertThat(moved.statusCode()).isEqualTo(200);
  assertThat(tree(moved).path("from").asString()).isEqualTo("Sai rồi");assertThat(tree(moved).path("to").asString()).isEqualTo("T7 - 2026");assertThat(tree(moved).path("books").asLong()).isEqualTo(3);
  assertThat(send("DELETE","/"+wrong,Map.of("expectedBooks",3,"mergeIntoId",right)).statusCode()).isEqualTo(404);
 }
 @Test void badBodiesAreRefused()throws Exception{
  for(Object body:List.of(Map.of("name","A","extra",1),Map.of("name","A","confirmSimilar","yes"),List.of()))assertThat(send("POST","",body).statusCode()).as(json(body)).isEqualTo(400);
  assertThat(jdbc.queryForObject("select count(*) from order_lot",Long.class)).isEqualTo(1);
 }
 @Test void staffIsRefusedEverywhere()throws Exception{
  long id=jdbc.queryForObject("select id from order_lot",Long.class);api=new AdminHttpClient(port);api.login("staff@catalogue.test");
  assertThat(send("GET","/manage",null).statusCode()).isEqualTo(403);assertThat(send("POST","",Map.of("name","A")).statusCode()).isEqualTo(403);
  assertThat(send("PUT","/"+id,Map.of("name","A")).statusCode()).isEqualTo(403);assertThat(send("DELETE","/"+id,Map.of("expectedBooks",0)).statusCode()).isEqualTo(403);
 }
}
