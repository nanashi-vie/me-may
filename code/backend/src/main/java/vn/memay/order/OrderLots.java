package vn.memay.order;
import java.text.Normalizer;
import java.util.Locale;
/** When two lot names the owner typed mean the same lot: case, extra spaces and Unicode form do not matter, accents do. */
final class OrderLots {
 private OrderLots(){}
 static String key(String label){return label==null?"":Normalizer.normalize(label,Normalizer.Form.NFD).toLowerCase(Locale.ROOT).replaceAll("\\s+"," ").strip();}
}
