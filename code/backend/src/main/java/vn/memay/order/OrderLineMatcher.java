package vn.memay.order;
import java.time.LocalDate;
import java.util.*;
import java.util.function.BiPredicate;
/** Pairs the Excel rows of one order with its lines on the web. Each line takes at most one row. */
final class OrderLineMatcher {
 private OrderLineMatcher(){}
 record Web(long itemId,String bookCode,String title,long unitPrice,LocalDate soldOn,String lot){}
 /** itemId, unitPrice and soldOn are null when the file does not have them or they cannot be read. */
 record Row(int row,Long itemId,String bookCode,String title,Long unitPrice,LocalDate soldOn,String lot){}
 enum By{ITEM_ID,BOOK_CODE,TITLE}
 record Pair(Web web,By by){}
 /** pairs and similar are keyed by Excel row; similar is a leftover line whose title is close to an unpaired row. */
 record Result(Map<Integer,Pair> pairs,Map<Integer,Web> similar,List<Web> extras){}
 private record Candidate(Row row,Web web,int fit){}
 static Result match(List<Web> web,List<Row> rows){
  var pairs=new TreeMap<Integer,Pair>();var left=new ArrayList<>(web);var open=new ArrayList<Row>();var ids=new HashSet<Long>();
  for(var r:rows){
   if(r.itemId()!=null&&!ids.add(r.itemId()))continue; // a repeated Mã dòng is an error, it must not take another line
   var line=left.stream().filter(w->r.itemId()!=null&&w.itemId()==r.itemId()).findFirst();
   if(line.isPresent()){pairs.put(r.row(),new Pair(line.get(),By.ITEM_ID));left.remove(line.get());}else open.add(r);
  }
  take(By.BOOK_CODE,pairs,left,open,(r,w)->!blank(r.bookCode())&&r.bookCode().equalsIgnoreCase(w.bookCode()));
  take(By.TITLE,pairs,left,open,(r,w)->{
   String title=key(r.title());
   return !title.isEmpty()&&title.equals(key(w.title()))&&(blank(r.bookCode())||blank(w.bookCode()));
  });
  var similar=new TreeMap<Integer,Web>();
  for(var r:open){
   String title=TitleMatch.normalize(r.title());
   left.stream().filter(w->score(title,w)>=TitleMatch.THRESHOLD).max(Comparator.comparingDouble(w->score(title,w))).ifPresent(w->similar.put(r.row(),w));
  }
  return new Result(pairs,similar,List.copyOf(left));
 }
 /** Best fit first: same price, then same lot, then same sale date, then the older line. */
 private static void take(By by,Map<Integer,Pair> pairs,List<Web> left,List<Row> open,BiPredicate<Row,Web> same){
  var all=new ArrayList<Candidate>();
  for(var r:open)for(var w:left)if(same.test(r,w))all.add(new Candidate(r,w,(r.unitPrice()!=null&&r.unitPrice()==w.unitPrice()?4:0)+(!blank(r.lot())&&OrderLots.key(r.lot()).equals(OrderLots.key(w.lot()))?2:0)+(r.soldOn()!=null&&r.soldOn().equals(w.soldOn())?1:0)));
  all.sort(Comparator.comparingInt(Candidate::fit).reversed().thenComparingInt(c->c.row().row()).thenComparingLong(c->c.web().itemId()));
  for(var c:all)if(open.contains(c.row())&&left.remove(c.web())){open.remove(c.row());pairs.put(c.row().row(),new Pair(c.web(),by));}
 }
 private static double score(String title,Web w){return TitleMatch.score(title,TitleMatch.normalize(w.title()));}
 private static boolean blank(String s){return s==null||s.isBlank();}
 /** A title made only of punctuation, such as "???", normalizes to nothing: compare its own characters then. */
 private static String key(String title){String n=TitleMatch.normalize(title);return n.isEmpty()&&title!=null?title.strip().toLowerCase(Locale.ROOT):n;}
}
