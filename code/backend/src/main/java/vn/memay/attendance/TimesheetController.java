package vn.memay.attendance;

import jakarta.servlet.http.HttpSession;
import java.time.LocalDate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;

/** Owner timesheet pages; every call needs the owner PIN unlock. */
@RestController
@RequestMapping("/api/v1/admin/attendance")
class TimesheetController {
    private final TimesheetService timesheets;
    private final ShiftEditService shifts;
    private final OwnerPinService ownerPins;
    private final AdminActorResolver actors;

    TimesheetController(TimesheetService timesheets, ShiftEditService shifts, OwnerPinService ownerPins,
                        AdminActorResolver actors) {
        this.timesheets = timesheets;
        this.shifts = shifts;
        this.ownerPins = ownerPins;
        this.actors = actors;
    }

    @GetMapping("/timesheet/week/{monday}")
    TimesheetService.WeekSummary week(@PathVariable LocalDate monday, Authentication authentication, HttpSession session) {
        ownerPins.requireUnlocked(actors.current(authentication), session);
        return timesheets.weekSummary(monday);
    }

    @GetMapping("/timesheet/week/{monday}/employees/{id}")
    TimesheetService.WeekCard card(@PathVariable LocalDate monday, @PathVariable long id,
                                   Authentication authentication, HttpSession session) {
        ownerPins.requireUnlocked(actors.current(authentication), session);
        return timesheets.ownerCard(id, monday);
    }

    @PutMapping("/shifts/{id}")
    TimesheetService.ShiftView edit(@PathVariable long id, @RequestBody ShiftEditService.Edit input,
                                    Authentication authentication, HttpSession session) {
        var owner = actors.current(authentication);
        ownerPins.requireUnlocked(owner, session);
        return shifts.edit(id, input, owner);
    }
}
