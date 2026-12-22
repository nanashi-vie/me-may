package vn.memay.order;
import vn.memay.order.OrderDtos.Status;
import java.time.LocalDate;
import java.util.*;
/** Sheet name, columns and labels shared by the order Excel export and its re-import. */
final class OrderExcelFormat {
 private OrderExcelFormat(){}
 /** Shown for combo lines (spec COMBO §5.5); last so older columns keep their place. Never imported. */
 static final String COMBO="Mã combo";
 static final String MAIN="Don hang",LOT="Lô hàng",OLD_LOT="Lô"; // Files exported before 11/12/2026 say "Lô".
 static final List<String> HEADERS=List.of("Mã dòng","Mã khách","Tên khách","Nguồn khách","Mã đơn","Trạng thái","Mã sách",LOT,"Ngày bán","Thể loại","Tên sách","Số lượng","Giá bán","Trọng lượng",COMBO);
 static final Set<Status> EXPORTABLE=EnumSet.of(Status.DRAFT,Status.KEEPING,Status.READY_TO_SHIP,Status.COMPLETED);
 static final Set<Status> EDITABLE=EnumSet.of(Status.DRAFT,Status.KEEPING);
 static final Map<Status,String> STATUS_LABELS=Map.of(Status.DRAFT,"Nháp",Status.KEEPING,"Đang keep",Status.READY_TO_SHIP,"Đang đóng gói",Status.COMPLETED,"Hoàn tất");
 static final Map<String,String> CHANNEL_LABELS=Map.of("TIKTOK","TikTok","THREADS","Threads","ZALO","Zalo","FACEBOOK","Facebook","INSTAGRAM","Instagram");
}
