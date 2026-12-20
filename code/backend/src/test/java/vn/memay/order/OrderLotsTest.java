package vn.memay.order;
import org.junit.jupiter.api.Test;
import java.text.Normalizer;
import static org.assertj.core.api.Assertions.*;
class OrderLotsTest extends vn.memay.support.OrderTestSupport {
 @Test void keyIgnoresCaseSpacesAndUnicodeForm(){
  String key=OrderLots.key("Lô A");
  assertThat(OrderLots.key("LÔ A")).isEqualTo(key);assertThat(OrderLots.key(" lô   a ")).isEqualTo(key);
  assertThat(OrderLots.key(Normalizer.normalize("Lô A",Normalizer.Form.NFD))).isEqualTo(key);
  assertThat(OrderLots.key("Lô Á")).isNotEqualTo(key);assertThat(OrderLots.key("A")).isNotEqualTo(key);
  assertThat(OrderLots.key("ĐỢT 1")).isEqualTo(OrderLots.key("đợt 1")).isNotEqualTo(OrderLots.key("dợt 1"));
  assertThat(OrderLots.key("Lô\u00A0A")).isEqualTo(key);
  assertThat(OrderLots.key(null)).isEmpty();assertThat(OrderLots.key("  ")).isEmpty();
 }
 @Test void sqlAndJavaAgree(){
  for(String label:new String[]{"Lô A","LÔ  A"," lô\ta ",Normalizer.normalize("Lô Á",Normalizer.Form.NFD),"Lô\u00A0A","A","ĐỢT 1","đợt 1","T7 100%_+&#","Ữ Ơ Ằ"})
   assertThat(jdbc.queryForObject("select "+OrderLots.sql("cast(? as text)"),String.class,label)).as(label).isEqualTo(OrderLots.key(label));
 }
 @Test void similarKeyIgnoresSpacingAndPunctuation(){
  for(String label:new String[]{"T7- 2026","t7-2026","Lô T7 2026","T7–2026"})assertThat(OrderLots.similarKey(label)).as(label).isEqualTo(OrderLots.similarKey("T7 - 2026"));
  assertThat(OrderLots.similarKey("Lô Á")).isNotEqualTo(OrderLots.similarKey("Lô A"));
  assertThat(OrderLots.similarKey("T8 - 2026")).isNotEqualTo(OrderLots.similarKey("T7 - 2026"));
  assertThat(OrderLots.similarKey("Lông vũ")).isNotEqualTo(OrderLots.similarKey("ng vũ"));
  assertThat(OrderLots.similarKey("--")).isEqualTo(OrderLots.key("--"));
  assertThat(OrderLots.similarKey("Lô")).isEqualTo(OrderLots.key("Lô"));
 }
}
