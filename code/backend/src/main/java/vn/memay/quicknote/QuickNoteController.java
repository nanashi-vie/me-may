package vn.memay.quicknote;

import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;
import static vn.memay.quicknote.QuickNoteDtos.*;

/** STAFF may read; the security chain and the service both keep writes to the OWNER. */
@RestController
@RequestMapping("/api/v1/admin/quick-notes")
public class QuickNoteController {
    private final QuickNoteService notes;
    private final AdminActorResolver actors;

    public QuickNoteController(QuickNoteService notes, AdminActorResolver actors) {
        this.notes = notes;
        this.actors = actors;
    }

    @GetMapping
    public ResponseEntity<Listing> list(Authentication a) {
        actors.current(a);
        return ResponseEntity.ok().header("Cache-Control", "no-store").body(notes.list());
    }

    @PostMapping
    public ResponseEntity<Note> create(Authentication a, @RequestBody CreateRequest r) {
        var note = notes.create(r, actors.current(a));
        return ResponseEntity.created(URI.create("/api/v1/admin/quick-notes/" + note.id())).body(note);
    }

    @PutMapping("/{id}")
    public Note update(Authentication a, @PathVariable long id, @RequestBody UpdateRequest r) {
        return notes.update(id, r, actors.current(a));
    }

    @PatchMapping("/{id}/done")
    public Note done(Authentication a, @PathVariable long id, @RequestBody DoneRequest r) {
        return notes.done(id, r, actors.current(a));
    }
}
