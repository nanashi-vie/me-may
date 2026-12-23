package vn.memay.order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import vn.memay.support.*;
import java.util.*;
import static vn.memay.support.AdminHttpClient.*;
import static org.assertj.core.api.Assertions.*;
class OrderSplitApiTest extends OrderTestSupport {
 @Value("${local.server.port}") int port;
 private static String path(long id){return "/api/v1/admin/orders/"+id+"/split";}
 private static Map<String,Object> body(long item,Object quantity,Object transfer){return Map.of("version",0,"requestId",UUID.randomUUID().toString(),"items",List.of(Map.of("itemId",Long.toString(item),"quantity",quantity)),"transferAmount",transfer);}
 @Test void ownerSplitsAndOthersCannot()throws Exception{
  long id=draft();manual(id,10000,1,100);long item=manual(id,20000,2,100);var good=json(body(item,1,0));
  assertThat(new AdminHttpClient(port).send("POST",path(id),good,true).statusCode()).isEqualTo(401);
  var staff=new AdminHttpClient(port);staff.login("staff@catalogue.test");assertThat(staff.send("POST",path(id),good,true).statusCode()).isEqualTo(403);
  var api=new AdminHttpClient(port);api.login("owner@catalogue.test");
  for(Object bad:List.of("0",1.5)){var r=api.send("POST",path(id),json(body(item,1,bad)),true);assertThat(r.statusCode()).isEqualTo(400);assertThat(tree(r).path("fieldErrors").has("transferAmount")).as(r.body()).isTrue();}
  assertThat(api.send("POST",path(id),json(body(item,1.5,0)),true).statusCode()).isEqualTo(400);
  var r=api.send("POST",path(id),good,true);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
  assertThat(tree(r).path("id").asString()).isEqualTo(Long.toString(id));assertThat(tree(r).path("createdOrder").path("orderCode").asString()).startsWith("DH-");
  assertThat(api.send("GET","/api/v1/admin/orders/"+tree(r).path("createdOrder").path("id").asString(),null,false).statusCode()).isEqualTo(200);
  var cancel=api.send("POST","/api/v1/admin/orders/"+id+"/cancel",json(Map.of("version",1,"requestId",UUID.randomUUID().toString(),"reason","Synthetic")),true);
  assertThat(cancel.statusCode()).as(cancel.body()).isEqualTo(200);assertThat(tree(cancel).has("createdOrder")).isFalse();
 }
 @Test void ownerMovesBooksToAnOrderAlreadyThere()throws Exception{
  long id=draft();manual(id,10000,1,100);long item=manual(id,20000,2,100);
  long other=draft();manual(other,30000,1,100);jdbc.update("update orders set customer_id=(select customer_id from orders where id=?) where id=?",id,other);
  var body=new HashMap<String,Object>(body(item,1,0));body.put("targetOrderId",Long.toString(other));body.put("targetVersion",0);
  var staff=new AdminHttpClient(port);staff.login("staff@catalogue.test");assertThat(staff.send("POST",path(id),json(body),true).statusCode()).isEqualTo(403);
  var api=new AdminHttpClient(port);api.login("owner@catalogue.test");
  for(var bad:List.of(Map.entry("targetVersion","0"),Map.entry("targetOrderId",(Object)other))){var wrong=new HashMap<>(body);wrong.put(bad.getKey(),bad.getValue());var r=api.send("POST",path(id),json(wrong),true);assertThat(r.statusCode()).isEqualTo(400);assertThat(tree(r).path("fieldErrors").has(bad.getKey())).as(r.body()).isTrue();}
  var stale=new HashMap<>(body);stale.put("targetVersion",5);var refused=api.send("POST",path(id),json(stale),true);
  assertThat(refused.statusCode()).isEqualTo(409);assertThat(tree(refused).path("error").asString()).isEqualTo("target_changed");assertThat(tree(refused).path("fieldErrors").path("targetOrderId").size()).isOne();
  var r=api.send("POST",path(id),json(body),true);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);assertThat(tree(r).has("createdOrder")).isFalse();
  assertThat(orders.items(other)).hasSize(2);
 }
}
