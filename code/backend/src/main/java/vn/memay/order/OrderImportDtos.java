package vn.memay.order;
import vn.memay.catalogue.BookImportDtos.ImportIssue;
import vn.memay.order.OrderDtos.Status;
import java.time.*;
import java.util.*;
/** Preview and result shapes of the order Excel re-import. */
public final class OrderImportDtos {
 private OrderImportDtos(){}
 public enum Kind{ADD,UPDATE}
 /** field: soldOn, quantity, unitPrice, weight, title, lot, category. Dates are yyyy-MM-dd, numbers plain digits, category its name; null when empty. */
 public record FieldDiff(String field,String before,String after){}
 /** Values are those after the import. optional = added only when the owner ticks the row. */
 public record Change(Kind kind,int row,Long itemId,String sourceType,String bookCopyId,String bookCode,String title,String lot,String categoryCode,LocalDate soldOn,Long weight,long quantity,long unitPrice,List<FieldDiff> diffs,boolean optional,List<String> warnings){}
 /** A line on the web that the file does not have; removed only when the owner ticks it. */
 public record Extra(long itemId,String bookCode,String title,LocalDate soldOn,long quantity,long unitPrice){}
 public record OrderPlan(long orderId,String orderCode,long version,String customerCode,String customerName,String customerChannel,Status status,List<Change> changes,List<Extra> extras,int unchanged,List<String> warnings){}
 /** issues are the rows left out, with the reason; the other rows can still be imported. skippedRows counts rows, a row may have several issues. */
 public record Preview(List<OrderPlan> orders,List<ImportIssue> issues,int totalIssues,int skippedRows,String fingerprint){}
 public record OrderLink(String id,String orderCode){}
 public record Result(int orders,int added,int updated,int removed,List<OrderLink> links){}
}
