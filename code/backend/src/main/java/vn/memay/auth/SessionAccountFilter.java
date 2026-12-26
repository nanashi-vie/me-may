package vn.memay.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * Ends a session once its account is gone, disabled, has another role or another password than at login.
 * The request goes on without a login, so public routes still answer and protected ones give 401.
 */
class SessionAccountFilter extends OncePerRequestFilter {
    private static final String PASSWORD_MARK = SessionAccountFilter.class.getName() + ".passwordMark";

    private final AdminUserRepository accounts;

    SessionAccountFilter(AdminUserRepository accounts) {
        this.accounts = accounts;
    }

    /** Ties a new login to the password it was opened with. */
    static void remember(HttpSession session, AdminUser account) {
        session.setAttribute(PASSWORD_MARK, mark(account));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Authentication login = SecurityContextHolder.getContext().getAuthentication();
        if (login != null && !stillValid(login, request.getSession(false))) {
            HttpSession session = request.getSession(false);
            if (session != null)
                session.invalidate();
            SecurityContextHolder.clearContext();
        }
        chain.doFilter(request, response);
    }

    private boolean stillValid(Authentication login, HttpSession session) {
        return session != null && accounts.findByEmail(login.getName())
                .filter(AdminUser::isActive)
                .filter(account -> login.getAuthorities().stream()
                        .anyMatch(a -> ("ROLE_" + account.getRole().name()).equals(a.getAuthority())))
                .filter(account -> mark(account).equals(session.getAttribute(PASSWORD_MARK)))
                .isPresent();
    }

    /** A digest, so that the session does not hold the password hash itself. */
    private static String mark(AdminUser account) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(account.getPasswordHash().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
