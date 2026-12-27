package vn.memay.customer;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import jakarta.validation.constraints.*;
public final class CustomerDtos {
 private CustomerDtos(){}
 public enum Status { ACTIVE, ARCHIVED }
 /** Accounts on other networks, named as in the API. A repeated one needs a confirmation, like a repeated phone. */
 public enum Social {
  zaloName("zalo_name",150,CustomerWrite::zaloName),tiktokId("tiktok_id",100,CustomerWrite::tiktokId),threadsId("threads_id",100,CustomerWrite::threadsId),facebookName("facebook_name",150,CustomerWrite::facebookName),instagramId("instagram_id",100,CustomerWrite::instagramId);
  final String column;final int max;final Function<CustomerWrite,String> value;
  Social(String column,int max,Function<CustomerWrite,String> value){this.column=column;this.max=max;this.value=value;}
 }
 public record CustomerWrite(String fullName,String phone,String defaultAddress,String zaloName,String tiktokId,String threadsId,String facebookName,String instagramId,String note){
  public CustomerWrite(String fullName,String phone,String defaultAddress,String zaloName,String tiktokId,String threadsId,String note){this(fullName,phone,defaultAddress,zaloName,tiktokId,threadsId,null,null,note);}
 }
 public record CreateRequest(String fullName,String phone,String defaultAddress,String zaloName,String tiktokId,String threadsId,String facebookName,String instagramId,String note,Boolean confirmDuplicatePhone,String confirmedPhone,Map<String,String> confirmedSocial){
  public CreateRequest(String fullName,String phone,String defaultAddress,String zaloName,String tiktokId,String threadsId,String note,Boolean confirmDuplicatePhone,String confirmedPhone){this(fullName,phone,defaultAddress,zaloName,tiktokId,threadsId,null,null,note,confirmDuplicatePhone,confirmedPhone,null);}
  public CustomerWrite write(){return new CustomerWrite(fullName,phone,defaultAddress,zaloName,tiktokId,threadsId,facebookName,instagramId,note);}
 }
 public record UpdateRequest(String fullName,String phone,String defaultAddress,String zaloName,String tiktokId,String threadsId,String facebookName,String instagramId,String note,@NotNull @Min(0) Long version,Boolean confirmDuplicatePhone,String confirmedPhone,Map<String,String> confirmedSocial){
  public UpdateRequest(String fullName,String phone,String defaultAddress,String zaloName,String tiktokId,String threadsId,String note,Long version,Boolean confirmDuplicatePhone,String confirmedPhone){this(fullName,phone,defaultAddress,zaloName,tiktokId,threadsId,null,null,note,version,confirmDuplicatePhone,confirmedPhone,null);}
  public CustomerWrite write(){return new CustomerWrite(fullName,phone,defaultAddress,zaloName,tiktokId,threadsId,facebookName,instagramId,note);}
 }
 public record StatusRequest(@NotNull Status status,@NotNull @Min(0) Long version){}
 public record CustomerDetail(String id,String customerCode,String fullName,String phone,String defaultAddress,String zaloName,String tiktokId,String threadsId,String facebookName,String instagramId,String note,Status status,long version,String createdBy,Instant createdAt,Instant updatedAt){
  public CustomerWrite write(){return new CustomerWrite(fullName,phone,defaultAddress,zaloName,tiktokId,threadsId,facebookName,instagramId,note);}
 }
 public record CustomerSummary(String id,String customerCode,String fullName,String phone,String defaultAddress,String zaloName,String tiktokId,String threadsId,String facebookName,String instagramId,Status status,long version,Instant createdAt,Long orderCount,boolean trashable){}
 public record DuplicateSummary(String id,String customerCode,String fullName,String phone,Status status){}
 /** Records already using one account; items holds the newest ones only. */
 public record SocialDuplicates(Social field,long totalElements,List<DuplicateSummary> items){}
 public record Page<T>(List<T> items,int page,int size,long totalElements,long totalPages){}
}
