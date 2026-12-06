package vn.memay.promotion;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.catalogue.BookAccess;
import vn.memay.common.AdminActorResolver;
import vn.memay.common.AdminApiException;
import java.util.List;
import static vn.memay.promotion.FlashSaleCampaignService.*;

@RestController
@RequestMapping("/api/v1/admin/flash-sales")
public class FlashSaleCampaignController {
    public record VersionBody(Long version) {
    }

    public record CodesBody(List<String> codes) {
    }

    private final FlashSaleCampaignService campaigns;
    private final AdminActorResolver actors;
    private final BookAccess access;

    public FlashSaleCampaignController(FlashSaleCampaignService campaigns, AdminActorResolver actors,
            BookAccess access) {
        this.campaigns = campaigns;
        this.actors = actors;
        this.access = access;
    }

    @GetMapping
    public List<CampaignSummary> list(Authentication a) {
        access.requireOwner(actors.current(a));
        return campaigns.list();
    }

    @PostMapping("/books")
    public BookLookup books(Authentication a, @RequestBody CodesBody body) {
        access.requireOwner(actors.current(a));
        return campaigns.books(body.codes());
    }

    @GetMapping("/{id}")
    public CampaignDetail get(Authentication a, @PathVariable long id) {
        access.requireOwner(actors.current(a));
        return campaigns.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CampaignDetail create(Authentication a, @RequestBody CampaignWrite body) {
        return campaigns.create(actors.current(a), body);
    }

    @PutMapping("/{id}")
    public CampaignDetail update(Authentication a, @PathVariable long id, @RequestBody CampaignWrite body) {
        return campaigns.update(actors.current(a), id, body);
    }

    @PostMapping("/{id}/end")
    public CampaignDetail end(Authentication a, @PathVariable long id, @RequestBody VersionBody body) {
        return campaigns.end(actors.current(a), id, requireVersion(body.version()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication a, @PathVariable long id, @RequestParam Long version) {
        campaigns.delete(actors.current(a), id, requireVersion(version));
        return ResponseEntity.noContent().build();
    }

    private static long requireVersion(Long v) {
        if (v == null || v < 0)
            throw AdminApiException.field("version", "Thiếu version");
        return v;
    }
}
