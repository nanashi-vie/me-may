package vn.memay.attendance;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.WebUtils;

@RestController
@RequestMapping("/api/v1/admin/attendance/punch")
class AttendanceController {
    private static final String GRANT = AttendanceController.class.getName() + ".grant";
    private final AttendanceService attendance;

    AttendanceController(AttendanceService attendance) {
        this.attendance = attendance;
    }

    @PostMapping("/verify")
    AttendanceService.Verified verify(@Valid @RequestBody AttendanceService.Verify input, HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            session.removeAttribute(GRANT);
            var result = attendance.verify(input);
            session.setAttribute(GRANT, result.grant());
            return result.view();
        }
    }

    /** Slides the grant under the session mutex so a call racing {@code /exit} cannot bring it back. */
    private AttendanceService.Grant slide(HttpSession session, java.util.UUID token) {
        var slid = attendance.slide((AttendanceService.Grant) session.getAttribute(GRANT), token);
        session.setAttribute(GRANT, slid);
        return slid;
    }

    @PostMapping
    AttendanceService.Result punch(@Valid @RequestBody AttendanceService.Punch input, HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            var result = attendance.punch(slide(session, input.token()), input);
            session.removeAttribute(GRANT);
            return result;
        }
    }

    @PostMapping("/timesheet")
    TimesheetService.WeekCard timesheet(@Valid @RequestBody AttendanceService.Timesheet input, HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            return attendance.timesheet(slide(session, input.token()), input.monday());
        }
    }

    /** Also the {@code navigator.sendBeacon} target: a form body carrying {@code _csrf}, so no request body is read. */
    @PostMapping("/exit")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void exit(HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            session.removeAttribute(GRANT);
        }
    }
}
