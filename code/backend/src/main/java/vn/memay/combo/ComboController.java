package vn.memay.combo;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.catalogue.BookDtos.Page;
import vn.memay.common.*;
import vn.memay.media.HeroBannerMedia;
import java.util.*;
import static vn.memay.combo.ComboDtos.*;
/** Admin combos (spec COMBO §7.1). STAFF reads; writes are OWNER-only here and in the security chain. */
@RestController
@RequestMapping("/api/v1/admin/combos")
public class ComboController {
 private final ComboQueryService query;private final ComboService combos;private final AdminActorResolver actors;private final ObjectProvider<HeroBannerMedia> media;
 public ComboController(ComboQueryService query,ComboService combos,AdminActorResolver actors,ObjectProvider<HeroBannerMedia> media){this.query=query;this.combos=combos;this.actors=actors;this.media=media;}
 @GetMapping public Page<ComboSummary> list(Authentication a,@RequestParam(required=false) String q,@RequestParam(required=false) String status,@RequestParam(required=false) String stock,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size){
  return query.list(actors.current(a),q,status,stock,page,size);
 }
 @GetMapping("/picker") public List<ComboPick> picker(Authentication a,@RequestParam(required=false) String q){return query.picker(q,actors.current(a));}
 @GetMapping("/{id}") public ComboDetail detail(Authentication a,@PathVariable long id){return query.detail(id,actors.current(a));}
 @GetMapping("/books") public List<ComboBook> books(Authentication a,@RequestParam(required=false) List<String> ids,@RequestParam(required=false) Long exclude){
  var list=new ArrayList<Long>();
  for(String raw:ids==null?List.<String>of():ids){
   try{list.add(Long.parseLong(raw.strip()));}catch(NumberFormatException e){throw AdminApiException.field("ids","Mã không hợp lệ");}
  }
  if(list.size()>ComboService.MAX_BOOKS)throw AdminApiException.field("ids","Tối đa 50 sách");
  var actor=actors.current(a);var books=query.books(list,exclude,actor);
  // The trash is for the OWNER only (TRASH.md).
  return actor.getRole()==vn.memay.auth.AdminUser.Role.OWNER?books:books.stream().filter(b->!b.trashed()).toList();
 }
 @PostMapping @ResponseStatus(HttpStatus.CREATED) public ComboDetail create(Authentication a,@RequestBody ComboWrite body){return combos.create(actors.current(a),body);}
 @PutMapping("/{id}") public ComboDetail update(Authentication a,@PathVariable long id,@RequestBody ComboWrite body){return combos.update(actors.current(a),id,body);}
 @PatchMapping("/{id}/status") public ComboDetail status(Authentication a,@PathVariable long id,@RequestBody StatusWrite body){return combos.status(actors.current(a),id,body);}
 /** A saved combo photo for the admin screens; only photos on a combo are served. */
 @GetMapping("/images/{mediaId}/content") public ResponseEntity<Resource> image(Authentication a,@PathVariable UUID mediaId,@RequestParam(defaultValue="800") int size,@RequestParam(defaultValue="jpg") String format){
  actors.current(a);var s=media.getIfAvailable();if(s==null)throw new AdminApiException(404,"combo_image_not_found");
  var c=s.attached(mediaId,size,format);
  return ResponseEntity.ok().header("Cache-Control","private, no-store").header("X-Content-Type-Options","nosniff").contentType(MediaType.parseMediaType(c.mime())).body(c.body());
 }
}
