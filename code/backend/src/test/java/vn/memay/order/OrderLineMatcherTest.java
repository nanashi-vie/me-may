package vn.memay.order;
import org.junit.jupiter.api.Test;
import vn.memay.order.OrderLineMatcher.*;
import java.time.LocalDate;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.order.OrderLineMatcher.match;
class OrderLineMatcherTest {
 private static final LocalDate D1=LocalDate.of(2026,11,1),D2=LocalDate.of(2026,11,2);
 private static Web w(long id,String code,String title,long price,LocalDate day){return new Web(id,code,title,price,day,null);}
 private static Row r(int row,Long id,String code,String title,Long price,LocalDate day){return new Row(row,id,code,title,price,day,"");}
 @Test void itemIdWinsOverTitle(){
  var m=match(List.of(w(1,null,"Alpha",1000,D1),w(2,null,"Alpha",1000,D1)),List.of(r(5,2L,null,"Alpha",1000L,D1),r(6,1L,null,"Alpha",1000L,D1)));
  assertThat(m.pairs().get(5).web().itemId()).isEqualTo(2);assertThat(m.pairs().get(6).web().itemId()).isEqualTo(1);assertThat(m.extras()).isEmpty();
 }
 @Test void itemIdRowsAreMatchedBeforeTitleRows(){
  var m=match(List.of(w(1,null,"Alpha",1000,D1),w(2,null,"Alpha",1000,D1)),List.of(r(5,null,null,"Alpha",1000L,D1),r(6,1L,null,"Alpha",1000L,D1)));
  assertThat(m.pairs().get(5).web().itemId()).isEqualTo(2);assertThat(m.pairs().get(6).by()).isEqualTo(By.ITEM_ID);
 }
 @Test void bookCodeThenTitle(){
  var m=match(List.of(w(1,"MM-000001","Alpha",1000,D1),w(2,null,"Béta!",1000,D1)),List.of(r(5,null,"mm-000001",null,null,null),r(6,null,null,"beta",null,null)));
  assertThat(m.pairs().get(5).by()).isEqualTo(By.BOOK_CODE);assertThat(m.pairs().get(6).by()).isEqualTo(By.TITLE);
 }
 @Test void sameTitlePrefersPriceThenDateThenOldest(){
  var web=List.of(w(1,null,"Alpha",1000,D1),w(2,null,"Alpha",2000,D1),w(3,null,"Alpha",2000,D2));
  assertThat(match(web,List.of(r(5,null,null,"Alpha",2000L,D2))).pairs().get(5).web().itemId()).isEqualTo(3);
  assertThat(match(web,List.of(r(5,null,null,"Alpha",2000L,null))).pairs().get(5).web().itemId()).isEqualTo(2);
  assertThat(match(web,List.of(r(5,null,null,"Alpha",null,null))).pairs().get(5).web().itemId()).isEqualTo(1);
 }
 @Test void sameBookPairsByPriceThenLotThenDate(){
  var web=List.of(new Web(1,"MM-000001","Alpha",1000,D1,"Lô A"),new Web(2,"MM-000001","Alpha",1000,D2,"Lô B"),new Web(3,"MM-000001","Alpha",2000,D1,null));
  assertThat(match(web,List.of(new Row(5,null,"MM-000001",null,1000L,D1,"LÔ  b"))).pairs().get(5).web().itemId()).isEqualTo(2);
  assertThat(match(web,List.of(new Row(5,null,"MM-000001",null,2000L,D2,"Lô B"))).pairs().get(5).web().itemId()).isEqualTo(3);
  assertThat(match(web,List.of(new Row(5,null,"MM-000001",null,1000L,D2,""))).pairs().get(5).web().itemId()).isEqualTo(2);
  assertThat(match(List.of(new Web(1,"MM-000001","Alpha",1000,D1,null),new Web(2,"MM-000001","Alpha",1000,D2,"Lô A")),List.of(new Row(5,null,"MM-000001",null,1000L,null,""))).pairs().get(5).web().itemId()).isEqualTo(1);
 }
 /** The best copy goes to the row that fits it, whatever the row order in the file. */
 @Test void rowsWithTheSameTitleDoNotTakeEachOthersLine(){
  var web=List.of(w(1,null,"Alpha",1000,D1),w(2,null,"Alpha",2000,D1));
  var m=match(web,List.of(r(5,null,null,"Alpha",3000L,D1),r(6,null,null,"Alpha",1000L,D1)));
  assertThat(m.pairs().get(5).web().itemId()).isEqualTo(2);assertThat(m.pairs().get(6).web().itemId()).isEqualTo(1);
 }
 @Test void nearTitleIsSimilarNotPaired(){
  var m=match(List.of(w(1,null,"World History atlas",1000,D1)),List.of(r(5,null,null,"History atlas",1000L,D1)));
  assertThat(m.pairs()).isEmpty();assertThat(m.similar().get(5).itemId()).isEqualTo(1);assertThat(m.extras()).extracting(Web::itemId).containsExactly(1L);
 }
 @Test void unknownItemIdFallsBackToTitleOrStaysUnpaired(){
  var web=List.of(w(1,null,"Alpha",1000,D1));
  assertThat(match(web,List.of(r(5,99L,null,"Alpha",null,null))).pairs().get(5).by()).isEqualTo(By.TITLE);
  assertThat(match(web,List.of(r(5,99L,null,"Zzz",null,null))).pairs()).isEmpty();
 }
 /** A row naming a website book never falls back to another line that only shares its title. */
 @Test void rowWithAnotherBookCodeDoesNotMatchByTitle(){
  var m=match(List.of(w(1,"MM-000001","Alpha",1000,D1)),List.of(r(5,null,"MM-000002","Alpha",1000L,D1)));
  assertThat(m.pairs()).isEmpty();assertThat(m.extras()).hasSize(1);
 }
}
