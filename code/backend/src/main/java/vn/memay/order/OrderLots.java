package vn.memay.order;
import vn.memay.common.AdminApiException;
import java.text.Normalizer;
import java.util.*;
/** When two lot names the owner typed mean the same lot: case, extra spaces and Unicode form do not matter, accents do. */
final class OrderLots {
 private OrderLots(){}
 static String key(String label){return label==null?"":Normalizer.normalize(label,Normalizer.Form.NFD).toLowerCase(Locale.ROOT).replaceAll("[\\s\\u00A0]+"," ").strip();}
 /** Names that look like one lot typed twice: spaces, dashes, punctuation and a leading "Lô" are ignored. Only for asking, never for merging. */
 static String similarKey(String label){
  String key=key(label),bare=key.replaceFirst("^lo\u0302(?![\\p{L}\\p{M}])","").replaceAll("[^\\p{L}\\p{N}\\p{M}]","");
  return bare.isEmpty()?key:bare;
 }
 /** Same result as key(), null for null. The C locale only lowers ASCII, so accents are split off first and Đ is handled by hand. */
 static String sql(String expr){return "btrim(regexp_replace(replace(lower(normalize("+expr+",NFD)),'Đ','đ'),'[\\s\\u00A0]+',' ','g'))";}
 /** Order lines of one lot (key) or, when key is null, lines without a lot. */
 record Filter(String key){
  void append(StringBuilder sql,List<Object> args,String column){
   if(key==null)sql.append(" and ").append(column).append(" is null");
   else{sql.append(" and ").append(sql(column)).append("=?");args.add(key);}
  }
 }
 /** Null when neither is asked for. */
 static Filter filter(String lot,Boolean noLot){
  String label=OrderValidation.text(lot,"lot",60,false);
  if(!Boolean.TRUE.equals(noLot))return label==null?null:new Filter(key(label));
  if(label!=null)throw AdminApiException.field("lot","Chọn một lô hoặc Chưa có lô");
  return new Filter(null);
 }
}
