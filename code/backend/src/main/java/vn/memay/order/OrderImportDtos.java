package vn.memay.order;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.order.OrderDtos.Status;
import java.time.*;
import java.util.*;
/** Preview and result shapes of the order Excel re-import. */
public final class OrderImportDtos {
 private OrderImportDtos(){}
 public enum Kind{ADD,UPDATE,REMOVE}
 /** row is the Excel row (null for a removed line); before* only for UPDATE. */
 public record Change(Kind kind,Integer row,Long itemId,String sourceType,String bookCopyId,String bookCode,String title,String lot,String categoryCode,LocalDate soldOn,Long weight,long quantity,long unitPrice,Long beforeQuantity,Long beforePrice,List<String> warnings){}
 public record OrderPlan(long orderId,String orderCode,String customerCode,String customerName,String customerChannel,Status status,List<Change> changes,int unchanged){}
 /** fingerprint is null while there are issues or the file was already imported. */
 public record Preview(UUID exportId,Instant exportedAt,List<OrderPlan> orders,List<ImportIssue> issues,int totalIssues,boolean alreadyImported,String fingerprint){}
 public record OrderLink(String id,String orderCode){}
 public record Result(int orders,int added,int updated,int removed,List<OrderLink> links){}
}
