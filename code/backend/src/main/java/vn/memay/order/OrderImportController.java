package vn.memay.order;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.memay.catalogue.BookImportException;
import vn.memay.common.AdminActorResolver;
import vn.memay.order.OrderImportDtos.*;
import java.io.IOException;
import java.util.List;
/** OWNER-only re-import of an order Excel file by order code: preview (read-only) then confirm with the preview fingerprint and the ticked rows. */
@RestController
@RequestMapping("/api/v1/admin/orders/reconcile-import")
public class OrderImportController {
 static final long MAX_UPLOAD_BYTES=10L*1024*1024;
 private final AdminActorResolver actors;private final OrderImportService imports;
 public OrderImportController(AdminActorResolver actors,OrderImportService imports){this.actors=actors;this.imports=imports;}
 @PostMapping(value="/preview",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
 public ResponseEntity<Preview> preview(Authentication a,@RequestParam MultipartFile file)throws IOException{
  var actor=actors.current(a);return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(imports.preview(actor,bytes(file)));
 }
 @PostMapping(value="/confirm",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
 public ResponseEntity<Result> confirm(Authentication a,@RequestParam MultipartFile file,@RequestParam String fingerprint,@RequestParam(required=false) List<Long> removeItemIds,@RequestParam(required=false) List<Integer> addRows)throws IOException{
  var actor=actors.current(a);return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(imports.confirm(actor,bytes(file),fingerprint,removeItemIds==null?List.of():removeItemIds,addRows==null?List.of():addRows));
 }
 private static byte[] bytes(MultipartFile file)throws IOException{
  if(file.getSize()>MAX_UPLOAD_BYTES)throw BookImportException.file(413,"file_limit","File tối đa 10 MiB.");
  return file.getBytes();
 }
}
