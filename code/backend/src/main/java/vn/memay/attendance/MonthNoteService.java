package vn.memay.attendance;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.YearMonth;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.common.AdminApiException;

@Service
class MonthNoteService {
    record Note(String month, String text, long version) {}
    record Save(@NotNull @Size(max = 2000) String text, long version) {}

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
