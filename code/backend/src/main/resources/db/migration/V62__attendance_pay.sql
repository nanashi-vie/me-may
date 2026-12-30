-- Hourly rate and bonuses per employee and pay month (named after the month its 10th falls in). Additive only.
CREATE TABLE employee_month_pay (
    employee_id BIGINT NOT NULL REFERENCES employee_profile(id),
    pay_month DATE NOT NULL CHECK (extract(day from pay_month) = 1),
    hourly_rate_vnd BIGINT NOT NULL CHECK (hourly_rate_vnd BETWEEN 1 AND 10000000),
    version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by VARCHAR(254),
    PRIMARY KEY (employee_id, pay_month)
);

CREATE TABLE employee_month_bonus (
    employee_id BIGINT NOT NULL,
    pay_month DATE NOT NULL,
    position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 19),
    label VARCHAR(100) NOT NULL CHECK (length(btrim(label)) > 0),
    amount_vnd BIGINT NOT NULL CHECK (amount_vnd BETWEEN 1 AND 1000000000),
    PRIMARY KEY (employee_id, pay_month, position),
    FOREIGN KEY (employee_id, pay_month) REFERENCES employee_month_pay(employee_id, pay_month)
);
