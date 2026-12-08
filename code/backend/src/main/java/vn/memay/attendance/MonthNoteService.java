package vn.memay.attendance;

import jakarta.validation.constraints.NotNull;
import java.time.YearMonth;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.common.AdminApiException;

@Service
class MonthNoteService {
    record Note(String month, String text, long version) {}
    record Save(@NotNull String text, long version) {}

    private final JdbcTemplate jdbc;

    MonthNoteService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Note get(YearMonth month) {
        return jdbc.query("select note_text, version from attendance_month_note where month=?",
                rs -> rs.next() ? new Note(month.toString(), rs.getString(1), rs.getLong(2)) : new Note(month.toString(), "", 0),
                java.sql.Date.valueOf(month.atDay(1)));
    }

    @Transactional
    public Note save(YearMonth month, Save input, String actorEmail) {
        var day = java.sql.Date.valueOf(month.atDay(1));
        String text = input.text().strip();
        int chars = text.codePointCount(0, text.length());
        if (chars > 2000) {
            // Migrated legacy notes may exceed 2000; keep them editable as long as they do not grow.
            // Code points on both sides (Postgres length() counts code points, not UTF-16 units).
            Integer stored = input.version() == 0 ? Integer.valueOf(0)
                    : jdbc.query("select length(note_text) from attendance_month_note where month=? and version=? for update",
                            rs -> rs.next() ? rs.getInt(1) : null, day, input.version());
            if (stored == null) throw new AdminApiException(409, "stale_note");
            if (chars > stored) throw AdminApiException.field("text", "Tối đa 2000 ký tự");
        }
        if (input.version() == 0) {
            if (text.isEmpty()) {
                if (get(month).version() != 0) throw new AdminApiException(409, "stale_note");
                return new Note(month.toString(), "", 0);
            }
            int rows = jdbc.update("""
                    insert into attendance_month_note(month, note_text, updated_by) values (?,?,?)
                    on conflict do nothing""", day, text, actorEmail);
            if (rows == 0) throw new AdminApiException(409, "stale_note");
            return new Note(month.toString(), text, 1);
        }
        if (text.isEmpty()) {
            if (jdbc.update("delete from attendance_month_note where month=? and version=?", day, input.version()) == 0)
                throw new AdminApiException(409, "stale_note");
            return new Note(month.toString(), "", 0);
        }
        int rows = jdbc.update("""
                update attendance_month_note set note_text=?, version=version+1, updated_at=now(), updated_by=?
                where month=? and version=?""", text, actorEmail, day, input.version());
        if (rows == 0) throw new AdminApiException(409, "stale_note");
        return new Note(month.toString(), text, input.version() + 1);
    }
}
