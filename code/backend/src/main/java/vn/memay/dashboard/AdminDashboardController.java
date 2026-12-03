package vn.memay.dashboard;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;
import vn.memay.common.AdminApiException;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
public class AdminDashboardController {
    private final DashboardService dashboard;
    private final AdminActorResolver actors;

    public AdminDashboardController(DashboardService dashboard, AdminActorResolver actors) {
        this.dashboard = dashboard;
        this.actors = actors;
    }

    @GetMapping
    public DashboardDtos.Dashboard get(Authentication authentication,
            @RequestParam(required = false) String from, @RequestParam(required = false) String to) {
        return dashboard.load(day(from), day(to), actors.current(authentication));
    }

    private static LocalDate day(String value) {
        try {
            return LocalDate.parse(value);
        } catch (RuntimeException e) {
            throw AdminApiException.field("range", "Chọn đủ ngày bắt đầu và ngày kết thúc hợp lệ");
        }
    }
}
