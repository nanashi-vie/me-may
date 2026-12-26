package vn.memay.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import vn.memay.common.ClientAddress;
import vn.memay.common.RequestLimits;

import java.io.IOException;

/** Stops an address after too many wrong passwords. By address, not by account: nobody can lock the owner out. */
class LoginLimitFilter extends OncePerRequestFilter {
    static final String LOGIN = "/api/v1/auth/login";
    private final RequestMatcher login = PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, LOGIN);
    private final RequestLimits limits;
    private final ClientAddress address;

    LoginLimitFilter(RequestLimits limits, ClientAddress address) {
        this.limits = limits;
        this.address = address;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !login.matches(request);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String caller = address.of(request);
        if (blocked(caller, response)) return;
        // Reads the whole body now: one that trickles in must not hold a turn that others wait for.
        request.getParameterMap();
        if (!limits.beginPasswordCheck()) {
            limits.refuse(response, "login_busy", 5);
            return;
        }
        try {
            // Again, for logins of the same address that were waiting together.
            if (!blocked(caller, response)) chain.doFilter(request, response);
        } finally {
            limits.endPasswordCheck();
        }
    }

    private boolean blocked(String caller, HttpServletResponse response) throws IOException {
        int wait = limits.loginWait(caller);
        if (wait > 0) limits.refuse(response, "too_many_attempts", wait);
        return wait > 0;
    }
}
