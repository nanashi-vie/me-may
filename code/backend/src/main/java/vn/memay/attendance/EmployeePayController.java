package vn.memay.attendance;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.time.YearMonth;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;

/** Hourly rates and bonuses; every call needs the owner PIN unlock. */
@RestController
@RequestMapping("/api/v1/admin/attendance/pay")
class EmployeePayController {
    private final EmployeePayService pays;
    private final OwnerPinService ownerPins;
    private final AdminActorResolver actors;

    EmployeePayController(EmployeePayService pays, OwnerPinService ownerPins, AdminActorResolver actors) {
        this.pays = pays;
        this.ownerPins = ownerPins;
        this.actors = actors;
    }

    @GetMapping("/{month}")
    EmployeePayService.Month month(@PathVariable YearMonth month, Authentication authentication, HttpSession session) {
        ownerPins.requireUnlocked(actors.current(authentication), session);
        return pays.get(month);
    }

    @PutMapping("/{month}/employees/{id}")
    EmployeePayService.Row save(@PathVariable YearMonth month, @PathVariable long id,
                                @Valid @RequestBody EmployeePayService.Save input, Authentication authentication,
                                HttpSession session) {
        var owner = actors.current(authentication);
        ownerPins.requireUnlocked(owner, session);
        return pays.save(month, id, input, owner);
    }
}
