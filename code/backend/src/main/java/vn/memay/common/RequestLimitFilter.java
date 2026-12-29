package vn.memay.common;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.regex.Pattern;

/** Limits what a visitor may ask. Runs before Spring Security (-100), so a refused call costs no query. */
@Component
@Order(-110)
class RequestLimitFilter extends OncePerRequestFilter {
    private static final Pattern MEDIA = Pattern.compile(
            "/api/v1/(?:books/[^/]+/media|combos/[^/]+/images|hero-banners|live/clips|home-feedback)/.+");
    private final RequestLimits limits;
    private final ClientAddress address;

    RequestLimitFilter(RequestLimits limits, ClientAddress address) {
        this.limits = limits;
        this.address = address;
    }

    /** Admin calls need a login, and the visit counters have a limit of their own that always answers 204. */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        return !path.startsWith("/api/") || path.startsWith("/api/v1/admin/") || path.startsWith("/api/v1/metrics/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String caller = address.of(request);
        // The servlet path is decoded, as the one Spring routes by; the raw address may hide /api as /%61pi.
        int wait = MEDIA.matcher(request.getServletPath()).matches() ? limits.takeMedia(caller) : limits.takeApi(caller);
        if (wait > 0) limits.refuse(response, "too_many_requests", wait);
        else chain.doFilter(request, response);
    }
}
