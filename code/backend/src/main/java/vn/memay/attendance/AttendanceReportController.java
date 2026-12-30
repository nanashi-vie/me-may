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
    private final EmployeePayService pays;
    private final OwnerPinService ownerPins;
    private final AdminActorResolver actors;

    AttendanceReportController(AttendanceReportService reports, EmployeePayService pays, OwnerPinService ownerPins,
            AdminActorResolver actors) {
        this.reports = reports;
        this.pays = pays;
        this.ownerPins = ownerPins;
        this.actors = actors;
    }

    /**
     * {@code from} and {@code to} are inclusive Vietnam dates. {@code X-Missing-Rate} lists the codes of employees whose
     * work has no hourly rate.
     */
    @GetMapping("/report.xlsx")
    ResponseEntity<byte[]> excel(@RequestParam LocalDate from, @RequestParam LocalDate to,
            Authentication authentication, HttpSession session) throws IOException {
        ownerPins.requireUnlocked(actors.current(authentication), session);
        var report = reports.report(from, to);
        var pay = pays.pay(from, to);
        var missing = pay.missing(report);
        String filename = "bang-cong_" + FILE_DATE.format(report.from()) + "_" + FILE_DATE.format(report.to()) + ".xlsx";
        var response = ResponseEntity.ok();
        if (!missing.isEmpty()) response.header("X-Missing-Rate", String.join(",", missing));
        return response
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(AttendanceWorkbook.write(report, pay));
    }
}
