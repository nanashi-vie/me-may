package vn.memay.customer;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import java.time.Clock;
import java.util.*;
import vn.memay.auth.AdminUser;
import vn.memay.audit.AuditService;
import vn.memay.common.AdminApiException;
import static vn.memay.customer.CustomerDtos.*;

@Service
public class CustomerService {
 private final CustomerRepository customers;
 private final JdbcTemplate jdbc;
 private final AuditService audit;
 private final Clock clock;
 public CustomerService(CustomerRepository customers,JdbcTemplate jdbc,AuditService audit,Clock clock){this.customers=customers;this.jdbc=jdbc;this.audit=audit;this.clock=clock;}
 /** Everything in use at once, so one confirmation is enough. phone is null when the phone is fine. */
 public static final class DuplicateException extends RuntimeException {
  public final Page<DuplicateSummary> phone;public final List<SocialDuplicates> social;
  DuplicateException(Page<DuplicateSummary> phone,List<SocialDuplicates> social){super(phone!=null?"CUSTOMER_PHONE_DUPLICATE":"CUSTOMER_SOCIAL_DUPLICATE");this.phone=phone;this.social=social;}
 }
 private void requireOwner(AdminUser actor){
  var roles=jdbc.queryForList("select role from admin_user where id=? and active=true for share",String.class,actor.getId());
  if(roles.isEmpty()||!roles.getFirst().equals("OWNER"))throw new AdminApiException(403,"forbidden");
 }
 private void paging(int page,int size){if(page<0||size<1||size>100)throw new AdminApiException(400,"invalid_request");}
 private CustomerDetail current(long id,boolean lock){return customers.find(id,lock).orElseThrow(()->new AdminApiException(404,"not_found"));}
 private void version(CustomerDetail c,Long expected){if(expected==null||expected<0)throw new AdminApiException(400,"invalid_request");if(c.version()!=expected)throw AdminApiException.conflict(c.version());}
 /** saved is null for a new customer; an edit is checked only for what it changes. */
 private void checkDuplicates(CustomerWrite saved,CustomerWrite w,Long id,Boolean confirmPhone,String confirmedPhone,Map<String,String> confirmedSocial){
  Page<DuplicateSummary> phone=null;
  if(saved==null||!Objects.equals(saved.phone(),w.phone())){
   boolean confirmed=Boolean.TRUE.equals(confirmPhone);
   if(confirmed&&(w.phone()==null||!w.phone().equals(confirmedPhone)))throw AdminApiException.field("phone","Xác nhận không khớp số điện thoại đang nhập");
   if(w.phone()!=null&&!confirmed){var matches=customers.duplicates(w.phone(),id,0,20);if(matches.totalElements()>0)phone=matches;}
  }
  var values=new EnumMap<Social,String>(Social.class);
  for(var field:Social.values()){
   String value=field.value.apply(w),confirmed=confirmedSocial==null?null:confirmedSocial.get(field.name());
   if(value==null||CustomerValidation.sameSocial(value,confirmed)||saved!=null&&CustomerValidation.sameSocial(value,field.value.apply(saved)))continue;
   values.put(field,value);
  }
  var social=social(values,id);
  if(phone!=null||!social.isEmpty())throw new DuplicateException(phone,social);
 }
 private List<SocialDuplicates> social(Map<Social,String> values,Long excludeId){return values.entrySet().stream().map(e->customers.socialDuplicates(e.getKey(),e.getValue(),excludeId)).filter(d->d.totalElements()>0).toList();}
 @Transactional(readOnly=true)
 public Page<CustomerSummary> list(String q,String status,int page,int size,AdminUser actor){paging(page,size);if(!Set.of("ACTIVE","ARCHIVED","ALL").contains(status))throw new AdminApiException(400,"invalid_request");return customers.list(CustomerValidation.normalizeQuery(q),status,page,size,!jdbc.queryForList("select id from admin_user where id=? and active=true and role='OWNER'",Long.class,actor.getId()).isEmpty());}
 @Transactional(readOnly=true)
 public CustomerDetail detail(long id,AdminUser actor){return current(id,false);}
 @Transactional(readOnly=true)
 public Page<DuplicateSummary> duplicates(String phone,Long excludeId,int page,int size,AdminUser actor){paging(page,size);return customers.duplicates(CustomerValidation.normalizePhone(phone),excludeId,page,size);}
 @Transactional(readOnly=true)
 public List<SocialDuplicates> socialDuplicates(Map<String,String> query,Long excludeId,AdminUser actor){
  var values=new EnumMap<Social,String>(Social.class);
  for(var field:Social.values()){String value=CustomerValidation.social(query.get(field.name()),field);if(value!=null)values.put(field,value);}
  return social(values,excludeId);
 }
 @Transactional
 public CustomerDetail create(CreateRequest r,AdminUser actor){
  requireOwner(actor);var w=CustomerValidation.normalize(r.write());checkDuplicates(null,w,null,r.confirmDuplicatePhone(),r.confirmedPhone(),r.confirmedSocial());
  var result=customers.insert(w,actor.getId(),clock.instant());record(actor,result,"CREATE");return result;
 }
 @Transactional
 public CustomerDetail update(long id,UpdateRequest r,AdminUser actor){
  requireOwner(actor);var c=current(id,true);version(c,r.version());var w=CustomerValidation.normalize(r.write());
  checkDuplicates(c.write(),w,id,r.confirmDuplicatePhone(),r.confirmedPhone(),r.confirmedSocial());
  if(c.write().equals(w))return c;
  var now=clock.instant();
  if(customers.update(id,c.version(),w,now)!=1)throw AdminApiException.conflict(current(id,false).version());
  customers.syncOpenOrders(id,c.fullName(),c.phone(),c.defaultAddress(),w.fullName(),w.phone(),w.defaultAddress(),null,now);
  var result=current(id,false);record(actor,result,"UPDATE");return result;
 }
 /** Sync recipient contact entered on an order back to the customer profile and sibling open orders. */
 @Transactional
 public List<DuplicateSummary> syncFromOrder(long customerId,long sourceOrderId,String recipientName,String recipientPhone,String shippingAddress,boolean pickup,boolean overwriteExisting,AdminUser actor){
  var c=customers.find(customerId,true).orElse(null);
  if(c==null)return List.of();
  String nextName=overwriteExisting&&recipientName!=null&&!recipientName.isBlank()?recipientName:c.fullName();
  String nextPhone=recipientPhone!=null&&!recipientPhone.isBlank()&&(c.phone()==null||c.phone().isBlank()||overwriteExisting)?recipientPhone:c.phone();
  String nextAddr=!pickup&&shippingAddress!=null&&!shippingAddress.isBlank()&&(c.defaultAddress()==null||c.defaultAddress().isBlank()||overwriteExisting)?shippingAddress:c.defaultAddress();
  var w=new CustomerWrite(nextName,nextPhone,nextAddr,c.zaloName(),c.tiktokId(),c.threadsId(),c.facebookName(),c.instagramId(),c.note());
  if(c.write().equals(w))return List.of();
  var now=clock.instant();
  if(customers.update(customerId,c.version(),w,now)!=1)throw AdminApiException.conflict(current(customerId,false).version());
  customers.updateOrderCustomerSnapshots(sourceOrderId,nextName,nextPhone);
  customers.syncOpenOrders(customerId,c.fullName(),c.phone(),c.defaultAddress(),nextName,nextPhone,nextAddr,sourceOrderId,now);
  var result=current(customerId,false);record(actor,result,"UPDATE");
  if(nextPhone!=null&&!Objects.equals(c.phone(),nextPhone))return customers.duplicates(nextPhone,customerId,0,5).items();
  return List.of();
 }
 @Transactional
 public CustomerDetail status(long id,StatusRequest r,AdminUser actor){
  requireOwner(actor);var c=current(id,true);version(c,r.version());if(r.status()==null)throw new AdminApiException(400,"invalid_request");if(c.status()==r.status())return c;
  if(customers.setStatus(id,c.version(),r.status(),clock.instant())!=1)throw AdminApiException.conflict(current(id,false).version());
  var result=current(id,false);record(actor,result,r.status()==Status.ACTIVE?"RESTORE":"ARCHIVE");return result;
 }
 private void record(AdminUser actor,CustomerDetail c,String action){audit.record(actor,"CUSTOMER",Long.parseLong(c.id()),action,Map.of(),Map.of(),c.version());}
}
