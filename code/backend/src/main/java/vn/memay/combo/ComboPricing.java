package vn.memay.combo;
import java.math.BigInteger;
import java.util.*;
/** Pure price maths for combos: reference total, saving and the per-book split used when a combo joins an order. */
public final class ComboPricing {
 private ComboPricing(){}
 /** Sum of the books' own prices; null when there are none or any is unknown. */
 public static Long reference(List<Long> refs){
  if(refs==null||refs.isEmpty()) return null;
  long sum=0;for(Long r:refs){if(r==null) return null;sum+=r;}
  return sum;
 }
 /** Reference minus price; null when a figure is missing or there is nothing saved. */
 public static Long saving(Long reference,Long price){
  if(reference==null||price==null) return null;
  long s=reference-price;return s>0?s:null;
 }
 /** Splits the price by reference share, rounding down; the last line takes the rest. Equal shares when refs are unusable. */
 public static List<Long> split(long price,List<Long> refs){
  int n=refs.size();var out=new ArrayList<Long>(n);if(n==0) return out;
  Long total=reference(refs);boolean equal=total==null||total==0;
  BigInteger p=BigInteger.valueOf(price),t=equal?BigInteger.valueOf(n):BigInteger.valueOf(total);long used=0;
  for(int i=0;i<n-1;i++){
   long share=p.multiply(equal?BigInteger.ONE:BigInteger.valueOf(refs.get(i))).divide(t).longValueExact();
   out.add(share);used+=share;
  }
  out.add(price-used);return out;
 }
}
