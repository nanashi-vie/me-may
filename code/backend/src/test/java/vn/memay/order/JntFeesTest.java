package vn.memay.order;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;
class JntFeesTest {
 @Test void actualFeeStepsUpEachStartedKilogram(){
  assertThat(JntFees.actualFee(1)).isEqualTo(20_000);
  assertThat(JntFees.actualFee(3000)).isEqualTo(20_000);
  assertThat(JntFees.actualFee(3001)).isEqualTo(26_000);
  assertThat(JntFees.actualFee(3100)).isEqualTo(26_000);
  assertThat(JntFees.actualFee(4000)).isEqualTo(26_000);
  assertThat(JntFees.actualFee(4001)).isEqualTo(32_000);
  assertThat(JntFees.actualFee(5747)).isEqualTo(38_000);
 }
 @Test void insuranceIsRoundedHalfUp(){
  assertThat(JntFees.insuranceFee(92_000)).isEqualTo(99);
  assertThat(JntFees.insuranceFee(485_000)).isEqualTo(524);
  assertThat(JntFees.insuranceFee(0)).isZero();
  // 125 000 × 0.108% = 135 exactly; 462 963 × 0.108% = 500.000004 → 500; 463 426 → 500.50008 → 501
  assertThat(JntFees.insuranceFee(125_000)).isEqualTo(135);
  assertThat(JntFees.insuranceFee(462_963)).isEqualTo(500);
  assertThat(JntFees.insuranceFee(463_426)).isEqualTo(501);
 }
 @Test void customerFeeFollowsGoodsTotalTiers(){
  assertThat(JntFees.customerFee(149_999,1000)).isEqualTo(25_000);
  assertThat(JntFees.customerFee(150_000,1000)).isEqualTo(20_000);
  assertThat(JntFees.customerFee(299_999,1000)).isEqualTo(20_000);
  assertThat(JntFees.customerFee(300_000,1000)).isEqualTo(16_000);
  assertThat(JntFees.customerFee(500_000,3000)).isEqualTo(16_000);
  assertThat(JntFees.customerFee(485_000,5747)).isEqualTo(34_000);
  assertThat(JntFees.customerFee(92_000,3001)).isEqualTo(31_000);
 }
 @Test void aboveFiveHundredThousandShopPaysHalfUpToFiftyThousand(){
  assertThat(JntFees.customerFee(500_001,1000)).isEqualTo(10_000);
  assertThat(JntFees.customerFee(600_000,9000)).isEqualTo(28_000);
  assertThat(JntFees.customerFee(600_000,17000)).isEqualTo(54_000);   // actual 104k, support capped at 50k
  assertThat(JntFees.customerFee(600_000,16000)).isEqualTo(49_000);   // actual 98k, half is 49k
 }
 @Test void codIsWhatIsOwedMinusTheJntFee(){
  var q=JntFees.quote("JNT","RECIPIENT",485_000,100_000,5747L,38_000L);
  assertThat(q.actualFee()).isEqualTo(38_000);assertThat(q.insuranceFee()).isEqualTo(524);assertThat(q.jntTotal()).isEqualTo(38_524);
  assertThat(q.shopExtra()).isEqualTo(524);assertThat(q.customerFeeSuggestion()).isEqualTo(34_000);
  assertThat(q.codSuggestion()).isEqualTo(384_476);assertThat(q.codShortfall()).isZero();
  // Owner's spreadsheet row: 92k, 1373 g, customer pays 25k ship, no deposit.
  var excel=JntFees.quote("JNT","RECIPIENT",92_000,0,1373L,25_000L);
  assertThat(excel.jntTotal()).isEqualTo(20_099);assertThat(excel.shopExtra()).isEqualTo(-4_901);assertThat(excel.codSuggestion()).isEqualTo(96_901);
 }
 @Test void negativeCodIsZeroWithShortfall(){
  var q=JntFees.quote("JNT","RECIPIENT",100_000,100_000,1000L,20_000L);
  assertThat(q.codSuggestion()).isZero();assertThat(q.codShortfall()).isEqualTo(108);
 }
 @Test void monthlyKeepsCodZeroAndOtherCarriersGetNothing(){
  var monthly=JntFees.quote("JNT","MONTHLY",485_000,0,5747L,null);
  assertThat(monthly.codSuggestion()).isZero();assertThat(monthly.jntTotal()).isEqualTo(38_524);assertThat(monthly.shopExtra()).isEqualTo(38_524-34_000);
  assertThat(JntFees.quote("SPX","RECIPIENT",485_000,0,5747L,38_000L).actualFee()).isNull();
  assertThat(JntFees.quote("JNT","RECIPIENT",485_000,0,null,38_000L).jntTotal()).isNull();
  // Empty fee: COD follows the suggested customer fee.
  assertThat(JntFees.quote("JNT","RECIPIENT",485_000,0,5747L,null).codSuggestion()).isEqualTo(485_000+34_000-38_524);
 }
 @Test void overflowThrows(){
  assertThatThrownBy(()->JntFees.insuranceFee(Long.MAX_VALUE/10)).isInstanceOf(ArithmeticException.class);
 }
}
