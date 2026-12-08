package vn.memay.attendance;

import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;

@RestController
@RequestMapping("/api/v1/admin/attendance")
class AttendanceReportController {
    private static final DateTimeFormatter FILE_DATE = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    private final AttendanceReportService reports;
    private final OwnerPinService ownerPins;
    private final AdminActorResolver actors;

    AttendanceReportController(AttendanceReportService reports, OwnerPinService ownerPins, AdminActorResolver actors) {
        this.reports = reports;
        this.ownerPins = ownerPins;
        this.actors = actors;
    }

    /** {@code from} and {@code to} are inclusive Vietnam dates. */
    @GetMapping("/report.xlsx")
    ResponseEntity<byte[]> excel(@RequestParam LocalDate from, @RequestParam LocalDate to,
            Authentication authentication, HttpSession session) throws IOException {
        ownerPins.requireUnlocked(actors.current(authentication), session);
        var report = reports.report(from, to);
        String filename = "bang-cong_" + FILE_DATE.format(report.from()) + "_" + FILE_DATE.format(report.to()) + ".xlsx";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(AttendanceWorkbook.write(report));
    }
}
