ALTER TABLE employee_profile ADD COLUMN deleted_at TIMESTAMPTZ;
ALTER TABLE employee_profile ADD CONSTRAINT employee_profile_deleted_inactive CHECK (deleted_at IS NULL OR NOT active);
