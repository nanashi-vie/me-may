package vn.memay.order;
import org.junit.jupiter.api.Test;
import java.text.Normalizer;
import static org.assertj.core.api.Assertions.*;
class OrderLotsTest {
 @Test void keyIgnoresCaseSpacesAndUnicodeForm(){
  String key=OrderLots.key("Lô A");
  assertThat(OrderLots.key("LÔ A")).isEqualTo(key);assertThat(OrderLots.key(" lô   a ")).isEqualTo(key);
  assertThat(OrderLots.key(Normalizer.normalize("Lô A",Normalizer.Form.NFD))).isEqualTo(key);
  assertThat(OrderLots.key("Lô Á")).isNotEqualTo(key);assertThat(OrderLots.key("A")).isNotEqualTo(key);
  assertThat(OrderLots.key("ĐỢT 1")).isEqualTo(OrderLots.key("đợt 1")).isNotEqualTo(OrderLots.key("dợt 1"));
  assertThat(OrderLots.key(null)).isEmpty();assertThat(OrderLots.key("  ")).isEmpty();
 }
}
