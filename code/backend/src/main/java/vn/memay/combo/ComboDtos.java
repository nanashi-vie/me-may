package vn.memay.combo;
import java.time.Instant;
import java.util.*;
/** Admin combo shapes. Stock, blockers, sold and prices are read live, never stored or trusted from the form. */
public final class ComboDtos {
 private ComboDtos(){}
 public enum Status{HIDDEN,PUBLISHED,RETIRED}
 /** reason: OUT_OF_STOCK or TRASHED. */
 public record Blocker(String bookCode,String title,String reason){}
 public record ComboSummary(String id,String code,String name,String coverUrl,int itemCount,Long priceVnd,Status status,
  boolean inStock,List<Blocker> blockers,boolean sold,long version,Instant createdAt){}
 /** sharedWith: other published combos holding this book, only when its stock cannot cover them all plus this one. */
 public record ComboBook(String bookCopyId,String bookCode,String title,String coverUrl,Long priceMinVnd,Long priceMaxVnd,
  Long salePriceVnd,Long referenceVnd,Long weightG,long stock,String publication,boolean trashed,List<String> sharedWith){}
 public record Image(String id,String url){}
 public record ComboDetail(String id,String code,String name,String coverUrl,int itemCount,Long priceVnd,Status status,
  boolean inStock,List<Blocker> blockers,boolean sold,long version,Instant createdAt,
  String description,List<String> topicIds,List<String> ageGroups,List<ComboBook> books,List<Image> images,
  Long referenceVnd,Long savingVnd,String sourceComboId,String sourceComboCode,Instant updatedAt){}
 /** status null on edit keeps the current one; requestId and sourceComboId only count on create. */
 public record ComboWrite(Long version,UUID requestId,String name,String description,Long priceVnd,List<String> topicIds,
  List<String> ageGroups,List<String> bookCopyIds,List<UUID> mediaIds,Status status,String sourceComboId){}
 public record StatusWrite(Long version,Status status){}
 /** A combo for the order's Add books box: its books in order, each with the price share the order line starts from. */
 public record ComboPick(String id,String code,String name,Long priceVnd,Status status,List<ComboPickBook> books){}
 public record ComboPickBook(ComboBook book,long unitPriceVnd){}
}
