package vn.memay.media;
import java.io.IOException;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.memay.common.*;
@RestController
public class HeroBannerController {
 private final ObjectProvider<HeroBannerMedia> media;private final AdminActorResolver actors;
 public HeroBannerController(ObjectProvider<HeroBannerMedia> media,AdminActorResolver actors){this.media=media;this.actors=actors;}
 private HeroBannerMedia service(){var s=media.getIfAvailable();if(s==null)throw new AdminApiException(503,"local_media_unavailable");return s;}
 @PostMapping("/api/v1/admin/hero-banners/uploads") @ResponseStatus(HttpStatus.ACCEPTED)
 public HeroBannerMedia.Upload upload(Authentication a,@RequestParam UUID requestKey,@RequestParam MultipartFile file)throws IOException{return upload(a,requestKey,file,HeroBannerMedia.Purpose.BANNER);}
 /** Combo and feedback photos share the banner pipeline: only the upload records its purpose, status and preview are the same. */
 @GetMapping({"/api/v1/admin/hero-banners/uploads/{id}","/api/v1/admin/combos/uploads/{id}","/api/v1/admin/home-feedback/uploads/{id}"}) public HeroBannerMedia.Upload status(Authentication a,@PathVariable UUID id){return service().status(actors.current(a),id);}
 @GetMapping({"/api/v1/admin/hero-banners/uploads/{id}/content","/api/v1/admin/combos/uploads/{id}/content","/api/v1/admin/home-feedback/uploads/{id}/content"}) public ResponseEntity<Resource> preview(Authentication a,@PathVariable UUID id){return response(service().content(actors.current(a),id,800,"jpg",true),true);}
 @GetMapping("/api/v1/hero-banners/{id}/content") public ResponseEntity<Resource> content(@PathVariable UUID id,@RequestParam(defaultValue="1600") int size,@RequestParam(defaultValue="webp") String format){
  var s=media.getIfAvailable();if(s==null)throw new AdminApiException(404,"banner_not_found");return response(s.content(null,id,size,format,false),false);
 }
 @PostMapping("/api/v1/admin/combos/uploads") @ResponseStatus(HttpStatus.ACCEPTED)
 public HeroBannerMedia.Upload comboUpload(Authentication a,@RequestParam UUID requestKey,@RequestParam MultipartFile file)throws IOException{return upload(a,requestKey,file,HeroBannerMedia.Purpose.COMBO);}
 @PostMapping("/api/v1/admin/home-feedback/uploads") @ResponseStatus(HttpStatus.ACCEPTED)
 public HeroBannerMedia.Upload feedbackUpload(Authentication a,@RequestParam UUID requestKey,@RequestParam MultipartFile file)throws IOException{return upload(a,requestKey,file,HeroBannerMedia.Purpose.FEEDBACK);}
 @GetMapping("/api/v1/home-feedback/{id}/content") public ResponseEntity<Resource> feedback(@PathVariable UUID id,@RequestParam(defaultValue="1600") int size,@RequestParam(defaultValue="webp") String format){
  var s=media.getIfAvailable();if(s==null)throw new AdminApiException(404,"feedback_not_found");return response(s.feedback(id,size,format),false);
 }
 private HeroBannerMedia.Upload upload(Authentication a,UUID requestKey,MultipartFile file,HeroBannerMedia.Purpose purpose)throws IOException{try(var input=file.getInputStream()){return service().upload(actors.current(a),requestKey,input,purpose);}}
 private ResponseEntity<Resource> response(HeroBannerMedia.Content c,boolean preview){
  var builder=ResponseEntity.ok().header("Cache-Control",preview?"no-store":"public, max-age=86400, immutable").header("X-Content-Type-Options","nosniff").contentType(MediaType.parseMediaType(c.mime()));
  if(!preview)builder.eTag(c.etag());return builder.body(c.body());
 }
}
