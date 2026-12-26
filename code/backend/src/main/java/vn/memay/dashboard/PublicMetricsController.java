package vn.memay.dashboard;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/metrics")
public class PublicMetricsController {
    private static final Logger log = LoggerFactory.getLogger(PublicMetricsController.class);
    private final MetricsService metrics;

    public PublicMetricsController(MetricsService metrics) {
        this.metrics = metrics;
    }

    @PostMapping("/visit")
    ResponseEntity<Void> visit(HttpServletRequest request) {
        return count(() -> metrics.recordVisit(clientKey(request)));
    }

    @PostMapping("/book-views/{bookCode}")
    ResponseEntity<Void> bookView(@PathVariable String bookCode, HttpServletRequest request) {
        return count(() -> metrics.recordBookView(bookCode, clientKey(request)));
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

    private static String clientKey(HttpServletRequest request) {
        String ip = request.getHeader("CF-Connecting-IP");
        return network(ip != null && !ip.isBlank() ? ip.trim() : request.getRemoteAddr());
    }

    /** The address, or for IPv6 its /64: one home owns all of it and could use a new address for every call. */
    static String network(String ip) {
        if (!ip.contains(":")) return ip;
        try {
            byte[] address = java.net.InetAddress.getByName(ip).getAddress();
            return address.length == 16 ? java.util.HexFormat.of().formatHex(address, 0, 8) : ip;
        } catch (java.net.UnknownHostException notAnAddress) {
            return ip;
        }
    }
}
