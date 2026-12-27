package vn.memay.customer;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;
import vn.memay.common.AdminApiException;
import static vn.memay.customer.CustomerDtos.*;
public final class CustomerValidation {
 private CustomerValidation(){}
 private static final Pattern LINK=Pattern.compile("(?i)^(?:[a-z][a-z0-9+.-]*://|//|www\\.|(?:[a-z0-9-]+\\.)*(?:zalo\\.me|zalo\\.com|tiktok\\.com|threads\\.net|threads\\.com|facebook\\.com|fb\\.com|fb\\.me|instagram\\.com|instagr\\.am)(?:[/:?#]|$))");
 public static CustomerWrite normalize(CustomerWrite w){
  String name=text(w.fullName(),"fullName",150);
  if(name==null)throw AdminApiException.field("fullName","Vui lòng nhập tên khách hàng");
  return new CustomerWrite(name,normalizePhone(w.phone()),text(w.defaultAddress(),"defaultAddress",500),social(w.zaloName(),Social.zaloName),social(w.tiktokId(),Social.tiktokId),social(w.threadsId(),Social.threadsId),social(w.facebookName(),Social.facebookName),social(w.instagramId(),Social.instagramId),text(w.note(),"note",1000));
 }
 private static String text(String v,String field,int max){
  if(v==null || v.strip().isEmpty())return null; v=compose(v.strip());
  if(v.codePointCount(0,v.length())>max)throw AdminApiException.field(field,"Tối đa "+max+" ký tự"); return v;
 }
 public static String social(String v,Social field){v=text(v,field.name(),field.max);if(v!=null&&LINK.matcher(v).find())throw AdminApiException.field(field.name(),"Chỉ nhập tên tài khoản, không nhập đường dẫn");return v;}
 /** Same account written another way: case, a leading @ and extra spaces. CustomerRepository.SOCIAL_KEY does the same in SQL. */
 static boolean sameSocial(String a,String b){return socialKey(a).equals(socialKey(b));}
 static String socialKey(String v){return v==null?"":Normalizer.normalize(v,Normalizer.Form.NFD).toLowerCase(Locale.ROOT).replaceFirst("^[\\s\u00A0]*@","").replaceAll("[\\s\u00A0]+"," ").strip();}
 public static String normalizePhone(String value){
  if(value==null||value.strip().isEmpty())return null;
  String phone=value.replaceAll("[\\s.\\-]","");if(phone.startsWith("+84"))phone="0"+phone.substring(3);
  if(!phone.matches("0[35789][0-9]{8}"))throw AdminApiException.field("phone","Số di động Việt Nam không hợp lệ");return phone;
 }
 public static String normalizeQuery(String q){return q==null?"":compose(q.strip().replaceAll("\\s+"," "));}
 /** Accents may arrive as separate characters, mostly from a Mac; a search only finds what is written the same way. */
 private static String compose(String v){return Normalizer.normalize(v,Normalizer.Form.NFC);}
}
