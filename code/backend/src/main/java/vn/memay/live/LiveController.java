package vn.memay.live;

import java.io.InputStream;
import java.util.UUID;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;
import static vn.memay.live.LiveDtos.*;

/** Visitors read the session and its clips; the security chain keeps everything under /admin/live to the OWNER. */
@RestController
public class LiveController {
    private static final String ADMIN = "/api/v1/admin/live";

    private final LiveService live;
    private final AdminActorResolver actors;

    public LiveController(LiveService live, AdminActorResolver actors) {
        this.live = live;
        this.actors = actors;
    }

    @GetMapping("/api/v1/live")
    public PublicLive current() {
        return live.current();
    }

    @GetMapping("/api/v1/live/clips/{id}/{file:video|poster}")
    public ResponseEntity<Resource> clip(@PathVariable UUID id, @PathVariable String file) {
        return content(id, file, "public, max-age=86400, immutable");
    }

    @GetMapping(ADMIN)
    public AdminLive overview(Authentication a) {
        actors.current(a);
        return live.overview();
    }

    @GetMapping(ADMIN + "/clips/{id}/{file:video|poster}")
    public ResponseEntity<Resource> preview(Authentication a, @PathVariable UUID id, @PathVariable String file) {
        actors.current(a);
        return content(id, file, "no-store");
    }

    @PostMapping(ADMIN + "/start")
    public AdminLive start(Authentication a) {
        return live.start(actors.current(a));
    }

    @PostMapping(ADMIN + "/extend")
    public AdminLive extend(Authentication a) {
        return live.extend(actors.current(a));
    }

    @PostMapping(ADMIN + "/stop")
    public AdminLive stop(Authentication a) {
        return live.stop(actors.current(a));
    }

    /** The body is the file itself: multipart keeps its 10 MB limit for photos. */
    @PostMapping(ADMIN + "/clips")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public AdminLive addClip(Authentication a, @RequestParam UUID requestKey, InputStream body) {
        return live.addClip(actors.current(a), requestKey, body);
    }

    @DeleteMapping(ADMIN + "/clips/{id}")
    public AdminLive deleteClip(Authentication a, @PathVariable UUID id) {
        return live.deleteClip(actors.current(a), id);
    }

    /** A Resource body lets Spring answer Range and If-None-Match: Safari plays a video only from partial answers. */
    private ResponseEntity<Resource> content(UUID id, String file, String cacheControl) {
        var content = live.content(id, file.equals("video"));
        return ResponseEntity.ok().header("Cache-Control", cacheControl).header("X-Content-Type-Options", "nosniff")
                .eTag(content.etag()).contentType(MediaType.parseMediaType(content.mime())).body(new ByteArrayResource(content.bytes()));
    }
}
