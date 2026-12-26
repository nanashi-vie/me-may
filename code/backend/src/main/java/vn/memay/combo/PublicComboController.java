package vn.memay.combo;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import vn.memay.catalogue.BookDtos.Page;
import vn.memay.common.AdminApiException;
import vn.memay.media.HeroBannerMedia;
import java.util.UUID;
import static vn.memay.combo.PublicComboService.*;
/** Customer combos (spec COMBO §7.2). Open to everyone; the image is served only for a published combo's own photos. */
@RestController
@RequestMapping("/api/v1/combos")
public class PublicComboController {
 private final PublicComboService combos;private final ObjectProvider<HeroBannerMedia> media;
 public PublicComboController(PublicComboService combos,ObjectProvider<HeroBannerMedia> media){this.combos=combos;this.media=media;}
 @GetMapping public Page<ComboCard> list(@RequestParam(defaultValue="0") int page){return combos.list(page);}
 @GetMapping("/{code}") public ComboDetail detail(@PathVariable String code){return combos.detail(code);}
 @GetMapping("/{code}/images/{mediaId}/content") public ResponseEntity<Resource> image(@PathVariable String code,@PathVariable UUID mediaId,@RequestParam(defaultValue="1600") int size,@RequestParam(defaultValue="webp") String format){
  var s=media.getIfAvailable();if(s==null||!combos.servesImage(code,mediaId))throw new AdminApiException(404,"combo_image_not_found");
  var c=s.attached(mediaId,size,format);
  return ResponseEntity.ok().header("Cache-Control","public, max-age=86400, immutable").header("X-Content-Type-Options","nosniff").eTag(c.etag()).contentType(MediaType.parseMediaType(c.mime())).body(c.body());
 }
}
