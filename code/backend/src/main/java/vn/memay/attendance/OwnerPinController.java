package vn.memay.attendance;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;

@RestController
@RequestMapping("/api/v1/admin/attendance/owner-pin")
class OwnerPinController {
    private final OwnerPinService pins;
    private final AdminActorResolver actors;

    OwnerPinController(OwnerPinService pins, AdminActorResolver actors) {
        this.pins = pins;
        this.actors = actors;
    }

    @GetMapping
    OwnerPinService.Status status(Authentication authentication, HttpSession session) {
        return pins.status(actors.current(authentication), session);
    }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void set(@Valid @RequestBody OwnerPinService.SetPin input, Authentication authentication, HttpSession session) {
        pins.set(actors.current(authentication), input, session);
    }

    @PostMapping("/unlock")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unlock(@Valid @RequestBody OwnerPinService.UnlockPin input, Authentication authentication, HttpSession session) {
        pins.unlock(actors.current(authentication), input.pin(), session);
    }

    /** Also the {@code navigator.sendBeacon} target: a form body carrying {@code _csrf}, so no request body is read. */
    @PostMapping("/lock")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void lock(HttpSession session) {
        pins.lock(session);
    }

    @GetMapping("/check")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void check(Authentication authentication, HttpSession session) {
        pins.requireUnlocked(actors.current(authentication), session);
    }
}
