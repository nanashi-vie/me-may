package vn.memay.dashboard;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/metrics")
public class PublicMetricsController {
    private final MetricsService metrics;

    public PublicMetricsController(MetricsService metrics) {
        this.metrics = metrics;
    }

    @PostMapping("/visit")
    ResponseEntity<Void> visit(HttpServletRequest request) {
        metrics.recordVisit(clientKey(request));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/book-views/{bookCode}")
    ResponseEntity<Void> bookView(@PathVariable String bookCode, HttpServletRequest request) {
        metrics.recordBookView(bookCode, clientKey(request));
        return ResponseEntity.noContent().build();
    }

    private static String clientKey(HttpServletRequest request) {
        String ip = request.getHeader("CF-Connecting-IP");
        return ip != null && !ip.isBlank() ? ip.trim() : request.getRemoteAddr();
    }
}
