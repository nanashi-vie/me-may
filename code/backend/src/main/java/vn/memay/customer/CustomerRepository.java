package vn.memay.customer;
import org.springframework.stereotype.Repository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.*;
import static vn.memay.customer.CustomerDtos.*;
@Repository
public class CustomerRepository {
 private final JdbcTemplate jdbc;
 public CustomerRepository(JdbcTemplate jdbc){this.jdbc=jdbc;}
 private static final RowMapper<CustomerDetail> DETAIL=(r,n)->new CustomerDetail(r.getString("id"),r.getString("customer_code"),r.getString("full_name"),r.getString("phone"),r.getString("default_address"),r.getString("zalo_name"),r.getString("tiktok_id"),r.getString("threads_id"),r.getString("facebook_name"),r.getString("instagram_id"),r.getString("note"),Status.valueOf(r.getString("status")),r.getLong("version"),r.getString("created_by"),r.getTimestamp("created_at").toInstant(),r.getTimestamp("updated_at").toInstant());
 public Optional<CustomerDetail> find(long id,boolean forUpdate){return jdbc.query("select * from customer where id=? and deleted_at is null"+(forUpdate?" for update":""),DETAIL,id).stream().findFirst();}
 public CustomerDetail insert(CustomerWrite w,long actorId,Instant now){return jdbc.queryForObject("insert into customer(full_name,phone,default_address,zalo_name,tiktok_id,threads_id,facebook_name,instagram_id,note,created_by,created_at,updated_at) values(?,?,?,?,?,?,?,?,?,?,?,?) returning *",DETAIL,w.fullName(),w.phone(),w.defaultAddress(),w.zaloName(),w.tiktokId(),w.threadsId(),w.facebookName(),w.instagramId(),w.note(),actorId,Timestamp.from(now),Timestamp.from(now));}

 public Page<CustomerSummary> list(String q,String status,int page,int size,boolean includeOrders){
  var args=new ArrayList<Object>();var where=new StringBuilder(" where customer.deleted_at is null");
  if(!status.equals("ALL")){where.append(" and status=?");args.add(status);}
  if(!q.isEmpty()){
   String token=literal(q.toLowerCase(java.util.Locale.ROOT));
   String handle=literal((q.startsWith("@")?q.substring(1):q).toLowerCase(java.util.Locale.ROOT));
   // normalize: names saved before CustomerValidation composed them.
   where.append(" and (lower(customer_code) like ? escape '!' or lower(normalize(full_name)) like ? escape '!' or lower(normalize(regexp_replace(zalo_name,'^@',''))) like ? escape '!' or lower(normalize(regexp_replace(tiktok_id,'^@',''))) like ? escape '!' or lower(normalize(regexp_replace(threads_id,'^@',''))) like ? escape '!' or lower(normalize(regexp_replace(facebook_name,'^@',''))) like ? escape '!' or lower(normalize(regexp_replace(instagram_id,'^@',''))) like ? escape '!'");
   Collections.addAll(args,token,token,handle,handle,handle,handle,handle);
   String phone=q.replaceAll("[\\s.\\-]","");
   if(phone.matches("(?:\\+84|0)?[0-9]+")){
    where.append(" or phone like ? escape '!' or ('+84'||substring(phone from 2)) like ? escape '!'");
    Collections.addAll(args,literal(phone),literal(phone));
   }
   where.append(")");
  }
  long total=jdbc.queryForObject("select count(*) from customer"+where,Long.class,args.toArray());
  Collections.addAll(args,size,(long)page*size);
  var items=jdbc.query("select id,customer_code,full_name,phone,default_address,zalo_name,tiktok_id,threads_id,facebook_name,instagram_id,status,version,created_at,"+(includeOrders?"coalesce(oc.order_count,0)":"null::bigint")+" order_count,"+(includeOrders?"status='ARCHIVED' and "+CustomerTrashService.HAS_NO_ORDERS.formatted("customer"):"false")+" trashable from customer"+(includeOrders?" left join (select customer_id,count(*) order_count from orders where deleted_at is null and status in ('KEEPING','READY_TO_SHIP','COMPLETED') group by customer_id) oc on oc.customer_id=customer.id":"")+where+" order by created_at desc,id desc limit ? offset ?",(r,n)->new CustomerSummary(r.getString("id"),r.getString("customer_code"),r.getString("full_name"),r.getString("phone"),r.getString("default_address"),r.getString("zalo_name"),r.getString("tiktok_id"),r.getString("threads_id"),r.getString("facebook_name"),r.getString("instagram_id"),Status.valueOf(r.getString("status")),r.getLong("version"),r.getTimestamp("created_at").toInstant(),r.getObject("order_count",Long.class),r.getBoolean("trashable")),args.toArray());
  return new Page<>(items,page,size,total,(total+size-1)/size);
 }
 private static String literal(String s){return "%"+s.replace("!","!!").replace("%","!%").replace("_","!_")+"%";}
 private static final RowMapper<DuplicateSummary> DUPLICATE=(r,n)->new DuplicateSummary(r.getString("id"),r.getString("customer_code"),r.getString("full_name"),r.getString("phone"),Status.valueOf(r.getString("status")));
 /** CustomerValidation.socialKey in SQL. The C locale only lowers ASCII, so accents are split off first and Đ is handled by hand, as in OrderLots. */
 static final String SOCIAL_KEY="btrim(regexp_replace(regexp_replace(replace(lower(normalize(%s,NFD)),'Đ','đ'),'^[\\s\u00A0]*@',''),'[\\s\u00A0]+',' ','g'))";
 public SocialDuplicates socialDuplicates(Social field,String value,Long excludeId){
  String key=CustomerValidation.socialKey(value);
  if(key.isEmpty())return new SocialDuplicates(field,0,List.of());
  String where=" where deleted_at is null and "+SOCIAL_KEY.formatted(field.column)+"=?"+(excludeId==null?"":" and id<>?");
  var args=new ArrayList<Object>(List.of(key));if(excludeId!=null)args.add(excludeId);
  long total=jdbc.queryForObject("select count(*) from customer"+where,Long.class,args.toArray());
  return new SocialDuplicates(field,total,total==0?List.of():jdbc.query("select id,customer_code,full_name,phone,status from customer"+where+" order by created_at desc,id desc limit 20",DUPLICATE,args.toArray()));
 }
 public Page<DuplicateSummary> duplicates(String phone,Long excludeId,int page,int size){
  if(phone==null)return new Page<>(List.of(),page,size,0,0);
  String where=" where deleted_at is null and phone=?"+(excludeId==null?"":" and id<>?");var args=new ArrayList<Object>();args.add(phone);if(excludeId!=null)args.add(excludeId);
  long total=jdbc.queryForObject("select count(*) from customer"+where,Long.class,args.toArray());Collections.addAll(args,size,(long)page*size);
  var items=jdbc.query("select id,customer_code,full_name,phone,status from customer"+where+" order by created_at desc,id desc limit ? offset ?",DUPLICATE,args.toArray());
  return new Page<>(items,page,size,total,(total+size-1)/size);
 }
 public int update(long id,long version,CustomerWrite w,Instant now){return jdbc.update("update customer set full_name=?,phone=?,default_address=?,zalo_name=?,tiktok_id=?,threads_id=?,facebook_name=?,instagram_id=?,note=?,version=version+1,updated_at=? where id=? and version=?",w.fullName(),w.phone(),w.defaultAddress(),w.zaloName(),w.tiktokId(),w.threadsId(),w.facebookName(),w.instagramId(),w.note(),Timestamp.from(now),id,version);}
 public void updateOrderCustomerSnapshots(long orderId,String fullName,String phone){
  jdbc.update("update orders set customer_name_snapshot=?,customer_phone_snapshot=? where id=?",fullName,phone,orderId);
 }
 private static boolean matchesOldOrBlank(String cur,String old){
  return cur==null||cur.isBlank()||(old!=null&&!old.isBlank()&&cur.equals(old));
 }
 /** Sync customer contact changes onto open orders (DRAFT/KEEPING/READY_TO_SHIP), preserving custom recipient edits. */
 public void syncOpenOrders(long customerId,String oldName,String oldPhone,String oldAddress,String newName,String newPhone,String newAddress,Long excludeOrderId,Instant now){
  String sql="select id,status,customer_name_snapshot,customer_phone_snapshot,recipient_name,recipient_phone,shipping_address,shipping_provider from orders where customer_id=? and deleted_at is null and status in ('DRAFT','KEEPING','READY_TO_SHIP')"+(excludeOrderId!=null?" and id<>?":"")+" order by id asc for update";
  var rows=excludeOrderId!=null?jdbc.queryForList(sql,customerId,excludeOrderId):jdbc.queryForList(sql,customerId);
  var ts=Timestamp.from(now);
  for(var r:rows){
   long orderId=((Number)r.get("id")).longValue();
   String status=(String)r.get("status");
   String provider=(String)r.get("shipping_provider");
   String curCustName=(String)r.get("customer_name_snapshot");
   String curCustPhone=(String)r.get("customer_phone_snapshot");
   String curName=(String)r.get("recipient_name");
   String curPhone=(String)r.get("recipient_phone");
   String curAddr=(String)r.get("shipping_address");
   String nextCustName=newName!=null?newName:curCustName;
   String nextCustPhone=newPhone;
   String nextName=matchesOldOrBlank(curName,oldName)&&newName!=null?newName:curName;
   String nextPhone=matchesOldOrBlank(curPhone,oldPhone)?(newPhone!=null?newPhone:("READY_TO_SHIP".equals(status)?curPhone:null)):curPhone;
   String nextAddr=matchesOldOrBlank(curAddr,oldAddress)?(newAddress!=null?newAddress:("READY_TO_SHIP".equals(status)&&!"PICKUP".equals(provider)?curAddr:null)):curAddr;
   boolean custChanged=!Objects.equals(curCustName,nextCustName)||!Objects.equals(curCustPhone,nextCustPhone);
   boolean recipientChanged=!Objects.equals(curName,nextName)||!Objects.equals(curPhone,nextPhone)||!Objects.equals(curAddr,nextAddr);
   if(!custChanged&&!recipientChanged)continue;
   jdbc.update("update orders set customer_name_snapshot=?,customer_phone_snapshot=?,recipient_name=?,recipient_phone=?,shipping_address=?,version=version+1,updated_at=? where id=?",nextCustName,nextCustPhone,nextName,nextPhone,nextAddr,ts,orderId);
   if("READY_TO_SHIP".equals(status)&&recipientChanged){
    jdbc.update("update order_shipments set shipping_snapshot=shipping_snapshot||jsonb_build_object('recipientName',to_jsonb(?::text),'recipientPhone',to_jsonb(?::text),'shippingAddress',to_jsonb(?::text)) where order_id=? and state='PLANNED'",nextName,nextPhone,nextAddr,orderId);
   }
  }
 }
 public int setStatus(long id,long version,Status status,Instant now){return jdbc.update("update customer set status=?,version=version+1,updated_at=? where id=? and version=?",status.name(),Timestamp.from(now),id,version);}
}
