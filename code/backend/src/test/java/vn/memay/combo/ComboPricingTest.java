package vn.memay.combo;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
class ComboPricingTest {
 @Test void savingMatchesTheSpecExample(){
  assertThat(ComboPricing.saving(400_000L,350_000L)).isEqualTo(50_000L);
  assertThat(ComboPricing.saving(350_000L,350_000L)).isNull();
  assertThat(ComboPricing.saving(null,350_000L)).isNull();
  assertThat(ComboPricing.reference(Arrays.asList(100_000L,null))).isNull();
  assertThat(ComboPricing.reference(List.of())).isNull();
  assertThat(ComboPricing.reference(List.of(100_000L,300_000L))).isEqualTo(400_000L);
 }
 @Test void splitAlwaysAddsUpToTheComboPrice(){
  assertThat(ComboPricing.split(350_000L,List.of(100_000L,300_000L))).containsExactly(87_500L,262_500L);
  assertThat(ComboPricing.split(250_000L,List.of(1L,1L,1L))).containsExactly(83_333L,83_333L,83_334L);
  assertThat(ComboPricing.split(100L,Arrays.asList(null,5L,5L))).containsExactly(33L,33L,34L);
  assertThat(ComboPricing.split(10L,List.of(0L,0L))).containsExactly(5L,5L);
  assertThat(ComboPricing.split(999_999_999_999L,List.of(999_999_999_999L,999_999_999_999L)).stream().mapToLong(Long::longValue).sum()).isEqualTo(999_999_999_999L);
 }
}
