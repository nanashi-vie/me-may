package vn.memay.dashboard;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.memay.common.ClientAddress;

@RestController
@RequestMapping("/api/v1/metrics")
public class PublicMetricsController {
    private static final Logger log = LoggerFactory.getLogger(PublicMetricsController.class);
    private final MetricsService metrics;
    private final ClientAddress address;

    public PublicMetricsController(MetricsService metrics, ClientAddress address) {
        this.metrics = metrics;
        this.address = address;
    }

    @PostMapping("/visit")
    ResponseEntity<Void> visit(HttpServletRequest request) {
        return count(() -> metrics.recordVisit(address.of(request)));
    }

    @PostMapping("/book-views/{bookCode}")
    ResponseEntity<Void> bookView(@PathVariable String bookCode, HttpServletRequest request) {
        return count(() -> metrics.recordBookView(bookCode, address.of(request)));
    }

    /** Best-effort counter: a database failure must not surface to the beacon; never log the client. */
    private static ResponseEntity<Void> count(Runnable write) {
        try {
            write.run();
        } catch (DataAccessException e) {
            log.warn("Metrics write failed: {}", e.getClass().getSimpleName());
        }
        return ResponseEntity.noContent().build();
    }
}
