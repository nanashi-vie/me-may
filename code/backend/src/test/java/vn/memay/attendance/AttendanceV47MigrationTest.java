package vn.memay.attendance;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import vn.memay.support.PgTestData;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class AttendanceV47MigrationTest {
    @Test
    void mergesLegacyNotesIntoMonthNotes() {
        String schema = "att_" + UUID.randomUUID().toString().replace("-", "");
        var db = PgTestData.jdbc(schema);
        var config = Flyway.configure().dataSource(PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")),
                System.getenv("DB_USER"), System.getenv("DB_PASSWORD")).schemas(schema).defaultSchema(schema);
        try {
            config.target("46").load().migrate();
            long b = db.queryForObject("insert into employee_profile(full_name, display_name) values ('Tao','Tao') returning id", Long.class);
            long a = db.queryForObject("insert into employee_profile(full_name, display_name) values ('An','An') returning id", Long.class);
            db.update("insert into attendance_report_note(period, period_start, note_text) values ('MONTH','2026-11-01','A'),('WEEK','2026-11-02','B')");
            db.update("insert into attendance_period_note(employee_id, period, period_start, note_text) values (?, 'WEEK','2026-11-09','C')", b);
            db.update("insert into attendance_period_note(employee_id, period, period_start, note_text) values (?, 'MONTH','2026-11-01','D')", a);
            config.target("47").load().migrate();
            assertThat(db.queryForObject("select note_text from attendance_month_note where month='2026-11-01'", String.class))
                    .isEqualTo("A\n\nTuần 02/11–08/11: B\n\nAn: D\n\nTao · Tuần 09/11–15/11: C");
            assertThat(db.queryForObject("select version from attendance_month_note", Long.class)).isEqualTo(1L);
            assertThat(db.queryForObject("select count(*) from attendance_report_note", Integer.class)).isEqualTo(2);
        } finally {
            PgTestData.jdbc().execute("drop schema if exists " + schema + " cascade");
        }
    }
}
