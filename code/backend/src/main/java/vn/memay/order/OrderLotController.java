package vn.memay.order;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;
import java.util.*;
import static vn.memay.order.OrderDtos.*;
/** Managing the list of lots; the plain names for pickers stay at GET /orders/lots. */
@RestController
@RequestMapping("/api/v1/admin/orders/lots")
public class OrderLotController {
 private final OrderLotService lots;private final AdminActorResolver actors;
 public OrderLotController(OrderLotService lots,AdminActorResolver actors){this.lots=lots;this.actors=actors;}
 public record LotName(String name,Boolean confirmSimilar){boolean confirmed(){return Boolean.TRUE.equals(confirmSimilar);}}
 public record LotRemoval(Long expectedBooks,String mergeIntoId){}
 @GetMapping("/manage") public List<LotRow> list(Authentication a){return lots.list(actors.current(a));}
 @PostMapping public LotRow create(Authentication a,@RequestBody LotName r){return lots.create(r.name(),r.confirmed(),actors.current(a));}
 @PutMapping("/{id}") public LotChange rename(Authentication a,@PathVariable long id,@RequestBody LotName r){return lots.rename(id,r.name(),r.confirmed(),actors.current(a));}
 @DeleteMapping("/{id}") public LotChange delete(Authentication a,@PathVariable long id,@RequestBody LotRemoval r){return lots.delete(id,r.expectedBooks(),r.mergeIntoId(),actors.current(a));}
 @ExceptionHandler(OrderLotService.SimilarLotException.class) public ResponseEntity<?> similar(OrderLotService.SimilarLotException e){
  return ResponseEntity.status(409).header("Cache-Control","no-store").body(Map.of("error",e.error,"message","Đã có "+e.similar+", dùng lô này?","similar",e.similar));
 }
}
