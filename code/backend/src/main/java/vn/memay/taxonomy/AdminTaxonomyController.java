package vn.memay.taxonomy;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import vn.memay.common.AdminActorResolver;
import vn.memay.taxonomy.TaxonomyDtos.*;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminTaxonomyController {
    private final AdminActorResolver actors;
    private final TaxonomyService taxonomy;

    public AdminTaxonomyController(AdminActorResolver actors, TaxonomyService taxonomy) {
        this.actors = actors;
        this.taxonomy = taxonomy;
    }

    @GetMapping("/taxonomy")
    public Taxonomy taxonomy(Authentication a) {
        actors.current(a);
        return taxonomy.get();
    }
}
