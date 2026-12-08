CREATE TABLE owner_pin_credential (
    admin_user_id BIGINT PRIMARY KEY REFERENCES admin_user(id),
    pin_hash VARCHAR(100),
    failures INT NOT NULL DEFAULT 0,
    blocked_until TIMESTAMPTZ,
    password_failures INT NOT NULL DEFAULT 0,
    password_blocked_until TIMESTAMPTZ,
    revision BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE attendance_month_note (
    month DATE PRIMARY KEY CHECK (extract(day from month) = 1),
    note_text TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by VARCHAR(254)
);

INSERT INTO attendance_month_note(month, note_text, updated_by)
SELECT month, string_agg(section, E'\n\n' ORDER BY kind, day, code), 'migration:V47'
FROM (
    SELECT date_trunc('month', period_start)::date AS month,
           CASE period WHEN 'MONTH' THEN 0 ELSE 1 END AS kind,
           period_start AS day, 0::bigint AS code,
           CASE period WHEN 'MONTH' THEN note_text
                ELSE 'Tuần ' || to_char(period_start, 'DD/MM') || '–' || to_char(period_start + 6, 'DD/MM') || ': ' || note_text END AS section
    FROM attendance_report_note
    UNION ALL
    SELECT date_trunc('month', n.period_start)::date, 2, n.period_start, p.id,
           p.full_name || CASE n.period WHEN 'MONTH' THEN ': '
                ELSE ' · Tuần ' || to_char(n.period_start, 'DD/MM') || '–' || to_char(n.period_start + 6, 'DD/MM') || ': ' END || n.note_text
    FROM attendance_period_note n JOIN employee_profile p ON p.id = n.employee_id
) notes
GROUP BY month;
