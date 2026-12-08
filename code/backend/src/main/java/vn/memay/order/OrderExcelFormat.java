package vn.memay.order;
import vn.memay.order.OrderDtos.Status;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
/** Layout shared by the order Excel export and its re-import: visible sheet columns and the hidden baseline sheet. */
final class OrderExcelFormat {
 private OrderExcelFormat(){}
 static final int VERSION=1;
 static final String MAIN="Don hang",BASE="_goc";
 static final List<String> HEADERS=List.of("Mã dòng","Mã khách","Tên khách","Nguồn khách","Mã đơn","Trạng thái","Mã sách","Lô","Ngày bán","Thể loại","Tên sách","Số lượng","Giá bán","Trọng lượng");
 static final Set<Status> EXPORTABLE=EnumSet.of(Status.DRAFT,Status.KEEPING,Status.READY_TO_SHIP,Status.COMPLETED);
 static final Set<Status> EDITABLE=EnumSet.of(Status.DRAFT,Status.KEEPING);
 static final Map<Status,String> STATUS_LABELS=Map.of(Status.DRAFT,"Nháp",Status.KEEPING,"Đang keep",Status.READY_TO_SHIP,"Đang đóng gói",Status.COMPLETED,"Hoàn tất");
 static final Map<String,String> CHANNEL_LABELS=Map.of("TIKTOK","TikTok","THREADS","Threads","ZALO","Zalo","FACEBOOK","Facebook","INSTAGRAM","Instagram");
 /** One exported order line as it was at export time; every field is stored as text in the baseline sheet. */
 record Line(long itemId,String customerCode,String orderCode,Status status,String bookCode,String lot,LocalDate soldOn,String category,String title,long quantity,long unitPrice,Long weight){
  List<String> cells(){return List.of(Long.toString(itemId),s(customerCode),s(orderCode),status.name(),s(bookCode),s(lot),soldOn==null?"":soldOn.toString(),s(category),s(title),Long.toString(quantity),Long.toString(unitPrice),weight==null?"":weight.toString());}
  /** Inverse of cells(); throws IllegalArgumentException (or a DateTimeException) when a cell cannot be read back. */
  static Line fromCells(List<String> c){
   if(c.size()<12)throw new IllegalArgumentException("short_line");
   return new Line(Long.parseLong(c.get(0)),n(c.get(1)),n(c.get(2)),Status.valueOf(c.get(3)),n(c.get(4)),n(c.get(5)),c.get(6).isEmpty()?null:LocalDate.parse(c.get(6)),n(c.get(7)),n(c.get(8)),Long.parseLong(c.get(9)),Long.parseLong(c.get(10)),c.get(11).isEmpty()?null:Long.parseLong(c.get(11)));
  }
 }
 record Meta(int version,UUID exportId,Instant exportedAt,String filter){
  List<String> cells(String hash){return List.of("format",Integer.toString(version),exportId.toString(),exportedAt.toString(),s(filter),hash);}
 }
 /** SHA-256 over the meta and every baseline line in order; detects hand edits of the hidden sheet. */
 static String hash(Meta m,List<Line> lines){
  var text=new StringBuilder().append(m.version()).append('\u001f').append(m.exportId()).append('\u001f').append(m.exportedAt()).append('\u001f').append(s(m.filter())).append('\n');
  for(var l:lines)text.append(String.join("\u001f",l.cells())).append('\n');
  try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.toString().getBytes(StandardCharsets.UTF_8)));}
  catch(java.security.NoSuchAlgorithmException e){throw new IllegalStateException(e);}
 }
 private static String s(String v){return v==null?"":v;}
 private static String n(String v){return v==null||v.isEmpty()?null:v;}
}
