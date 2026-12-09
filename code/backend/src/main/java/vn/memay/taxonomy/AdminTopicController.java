package vn.memay.taxonomy;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;
import vn.memay.taxonomy.TopicDtos.*;

@RestController
@RequestMapping("/api/v1/admin/topics")
public class AdminTopicController {
    private final AdminActorResolver actors;
    private final TopicService topics;

    public AdminTopicController(AdminActorResolver actors, TopicService topics) {
        this.actors = actors;
        this.topics = topics;
    }

    @GetMapping
    public List<TopicDto> list(Authentication a) {
        return topics.list(actors.current(a));
    }

    @PostMapping
    public ResponseEntity<TopicDto> create(Authentication a, @Valid @RequestBody TopicCreate req) {
        TopicDto result = topics.create(actors.current(a), req);
        return ResponseEntity.created(URI.create("/api/v1/admin/topics/" + result.id())).body(result);
    }

    @PutMapping("/reorder")
    public List<TopicDto> reorder(Authentication a, @Valid @RequestBody TopicReorderRequest req) {
        return topics.reorder(actors.current(a), req);
    }

    @PutMapping("/{id}")
    public TopicDto update(Authentication a, @PathVariable long id, @Valid @RequestBody TopicUpdate req) {
        return topics.update(id, req.version(), actors.current(a), req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication a, @PathVariable long id) {
        topics.delete(id, actors.current(a));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/books/batch")
    public BatchBooksResult batchBooks(Authentication a, @PathVariable long id,
            @Valid @RequestBody BatchBooksRequest req) {
        return topics.batchBooks(id, actors.current(a), req);
    }
}
