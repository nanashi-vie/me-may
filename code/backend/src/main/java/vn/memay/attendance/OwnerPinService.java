package vn.memay.attendance;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.time.OffsetDateTime;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HttpSessionMutexListener;
import org.springframework.web.util.WebUtils;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;

/** Owner PIN guarding owner-only attendance pages and every delete; the unlock lives in the HttpSession and slides 5 minutes. */
@Service
public class OwnerPinService {
    static final String UNLOCK = OwnerPinService.class.getName() + ".unlock";
    private static final int LIMIT = 5;
    private static final long IDLE_MINUTES = 5;

    record Status(boolean set, boolean unlocked) {}
    record SetPin(@NotBlank String password, @NotNull @Pattern(regexp = "[0-9]{6}") String pin) {}
    record UnlockPin(@NotNull @Pattern(regexp = "[0-9]{6}") String pin) {}
    /** BCrypt only reads 72 bytes and Spring's encoder rejects longer input. */
    private static final int MAX_PASSWORD_BYTES = 72;
    record Unlock(long adminUserId, long revision, OffsetDateTime expiresAt) implements Serializable {}
    private record Credential(String hash, long revision, int failures, OffsetDateTime blockedUntil,
                              int passwordFailures, OffsetDateTime passwordBlockedUntil) {
        boolean set() { return hash != null; }
    }

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final AttendanceTime time;
    private final AuditService audit;

    OwnerPinService(JdbcTemplate jdbc, PasswordEncoder passwords, AttendanceTime time, AuditService audit) {
        this.jdbc = jdbc;
        this.passwords = passwords;
        this.time = time;
        this.audit = audit;
    }

    /** Gives every session a stable mutex so unlock, lock and the sliding refresh cannot interleave. */
    @Bean
    static HttpSessionMutexListener ownerPinSessionMutexListener() {
        return new HttpSessionMutexListener();
    }

    Status status(AdminUser owner, HttpSession session) {
        var credential = credential(owner, false);
        boolean set = credential != null && credential.set();
        return new Status(set, set && valid(owner, credential, session));
    }

    /** Sets, changes or resets the PIN with the account password; every earlier unlock stops working. */
    @Transactional(noRollbackFor = AdminApiException.class)
    public void set(AdminUser owner, SetPin input, HttpSession session) {
        if (input.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw AdminApiException.field("password", "Giá trị bắt buộc hoặc không hợp lệ");
        }
        jdbc.update("insert into owner_pin_credential(admin_user_id) values (?) on conflict do nothing", owner.getId());
        var credential = credential(owner, true);
        var now = time.now();
        boolean wasBlocked = credential.passwordBlockedUntil() != null;
        if (wasBlocked && now.isBefore(credential.passwordBlockedUntil())) {
            throw new AdminApiException(429, "password_locked");
        }
        if (!passwords.matches(input.password(), owner.getPasswordHash())) {
            int failures = (wasBlocked ? 0 : credential.passwordFailures()) + 1;
            boolean blocked = failures >= LIMIT;
            jdbc.update("update owner_pin_credential set password_failures=?, password_blocked_until=? where admin_user_id=?",
                    failures, blocked ? now.plusMinutes(5) : null, owner.getId());
            throw new AdminApiException(blocked ? 429 : 422, blocked ? "password_locked" : "incorrect_password");
        }
        jdbc.update("""
                update owner_pin_credential set pin_hash=?, revision=revision+1, failures=0, blocked_until=null,
                    password_failures=0, password_blocked_until=null, updated_at=? where admin_user_id=?
                """, passwords.encode(input.pin()), now, owner.getId());
        session.removeAttribute(UNLOCK);
        audit.record(owner, "OWNER_PIN", owner.getId(), "SET", Map.of(), Map.of(), credential.revision() + 1);
    }

    @Transactional(noRollbackFor = AdminApiException.class)
    public void unlock(AdminUser owner, String pin, HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            session.removeAttribute(UNLOCK);
            long revision = verify(owner, pin);
            session.setAttribute(UNLOCK, new Unlock(owner.getId(), revision, time.now().plusMinutes(IDLE_MINUTES)));
        }
    }

    void lock(HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            session.removeAttribute(UNLOCK);
        }
    }

    /** Guard for owner-locked APIs: 423 unless unlocked; each allowed call extends the unlock by 5 minutes. */
    void requireUnlocked(AdminUser owner, HttpSession session) {
        var credential = credential(owner, false);
        if (credential == null || !credential.set()) throw new AdminApiException(423, "owner_pin_missing");
        synchronized (WebUtils.getSessionMutex(session)) {
            if (!valid(owner, credential, session)) {
                session.removeAttribute(UNLOCK);
                throw new AdminApiException(423, "owner_locked");
            }
            session.setAttribute(UNLOCK, new Unlock(owner.getId(), credential.revision(), time.now().plusMinutes(IDLE_MINUTES)));
        }
    }

    /** Checks the owner PIN for a single action, sharing the wrong-PIN counter, without unlocking. */
    @Transactional(noRollbackFor = AdminApiException.class)
    public void checkPin(AdminUser owner, String pin) {
        verify(owner, pin);
    }

    /**
     * Guard for moving a book, customer or order to the trash and for purging it. Call it before the delete's own
     * transaction so a wrong PIN is still counted. A malformed PIN is refused without counting as a guess.
     */
    @Transactional(noRollbackFor = AdminApiException.class)
    public void checkDelete(AdminUser actor, String pin) {
        if (actor.getRole() != AdminUser.Role.OWNER) throw new AdminApiException(403, "forbidden");
        if (pin == null || !pin.matches("[0-9]{6}")) throw AdminApiException.field("ownerPin", "Nhập PIN chủ gồm 6 chữ số");
        verify(actor, pin);
    }

    private long verify(AdminUser owner, String pin) {
        var credential = credential(owner, true);
        if (credential == null || !credential.set()) throw new AdminApiException(423, "owner_pin_missing");
        var now = time.now();
        boolean wasBlocked = credential.blockedUntil() != null;
        if (wasBlocked && now.isBefore(credential.blockedUntil())) throw new AdminApiException(429, "pin_locked");
        if (pin == null || !passwords.matches(pin, credential.hash())) {
            int failures = (wasBlocked ? 0 : credential.failures()) + 1;
            boolean blocked = failures >= LIMIT;
            jdbc.update("update owner_pin_credential set failures=?, blocked_until=? where admin_user_id=?",
                    failures, blocked ? now.plusMinutes(5) : null, owner.getId());
            throw new AdminApiException(blocked ? 429 : 422, blocked ? "pin_locked" : "incorrect_pin");
        }
        if (credential.failures() > 0 || wasBlocked) {
            jdbc.update("update owner_pin_credential set failures=0, blocked_until=null where admin_user_id=?", owner.getId());
        }
        return credential.revision();
    }

    private boolean valid(AdminUser owner, Credential credential, HttpSession session) {
        return session.getAttribute(UNLOCK) instanceof Unlock unlock && unlock.adminUserId() == owner.getId()
                && unlock.revision() == credential.revision() && time.now().isBefore(unlock.expiresAt());
    }

    private Credential credential(AdminUser owner, boolean lock) {
        return jdbc.query("""
                select pin_hash, revision, failures, blocked_until, password_failures, password_blocked_until
                from owner_pin_credential where admin_user_id=?""" + (lock ? " for update" : ""),
                (rs, row) -> new Credential(rs.getString(1), rs.getLong(2), rs.getInt(3),
                        rs.getObject(4, OffsetDateTime.class), rs.getInt(5), rs.getObject(6, OffsetDateTime.class)),
                owner.getId()).stream().findFirst().orElse(null);
    }
}
