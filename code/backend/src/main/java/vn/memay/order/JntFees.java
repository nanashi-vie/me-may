package vn.memay.order;

/**
 * J&T price table and the shop's shipping policy (owner 29/11/2026, ORDER_BILL.md).
 * Fixed in code: when J&T or the policy changes, change it here.
 */
public final class JntFees {
 private JntFees(){}
 static final long BASE_FEE=20_000,BASE_GRAMS=3_000,STEP_FEE=6_000,STEP_GRAMS=1_000;
 /** Insurance fee is 0.108% of the declared value. */
 static final long INSURANCE_PER_100K=108;
 static final long SUPPORT_CAP=50_000;

 /** What J&T charges, the shop's share and what to type as COD. Fields that do not apply are null. */
 public record Quote(Long actualFee,Long insuranceFee,Long jntTotal,Long shopExtra,Long customerFeeSuggestion,Long codSuggestion,Long codShortfall){}

 /** Extra 1000 g steps above 3000 g, a started step counts whole. */
 static long steps(long grams){return grams<=BASE_GRAMS?0:(grams-BASE_GRAMS+STEP_GRAMS-1)/STEP_GRAMS;}
 public static long actualFee(long grams){return Math.addExact(BASE_FEE,Math.multiplyExact(STEP_FEE,steps(grams)));}
 /** Rounded half up to the đồng: 485.000 → 523,8 → 524. */
 public static long insuranceFee(long declaredValue){return Math.addExact(Math.multiplyExact(declaredValue,INSURANCE_PER_100K),50_000)/100_000;}
 /** Ship khách chịu by goods total: tiers up to 500k plus 6k per extra kg; above 500k the shop pays half the actual fee, at most 50k. */
 public static long customerFee(long goodsTotal,long grams){
  if(goodsTotal>500_000){long actual=actualFee(grams);return actual-Math.min(actual/2,SUPPORT_CAP);}
  long tier=goodsTotal<150_000?25_000:goodsTotal<300_000?20_000:16_000;
  return Math.addExact(tier,Math.multiplyExact(STEP_FEE,steps(grams)));
 }

 /**
  * @param provider JNT, SPX or PICKUP
  * @param mode RECIPIENT, MONTHLY or null
  * @param shippingFee Ship khách chịu being typed; null when empty, then the policy suggestion is used
  */
 public static Quote quote(String provider,String mode,long goodsTotal,long paid,Long grams,Long shippingFee){
  if(!"JNT".equals(provider)||grams==null||grams<1)return new Quote(null,null,null,null,null,null,null);
  long actual=actualFee(grams),insurance=insuranceFee(goodsTotal),total=Math.addExact(actual,insurance);
  long suggestion=customerFee(goodsTotal,grams),fee=shippingFee==null?suggestion:shippingFee;
  long extra=Math.subtractExact(total,fee);
  if("MONTHLY".equals(mode))return new Quote(actual,insurance,total,extra,suggestion,0L,0L);
  // The receiver pays J&T the fee on top of COD, so COD + fee equals what is still owed on the bill.
  long raw=Math.subtractExact(Math.subtractExact(Math.addExact(goodsTotal,fee),paid),total);
  return new Quote(actual,insurance,total,extra,suggestion,Math.max(0,raw),raw<0?-raw:0L);
 }
}
