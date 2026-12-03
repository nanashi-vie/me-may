CREATE TABLE site_visit_daily (
 day DATE PRIMARY KEY,
 visits BIGINT NOT NULL CHECK (visits >= 0)
);
CREATE TABLE book_view_daily (
 day DATE NOT NULL,
 book_copy_id BIGINT NOT NULL REFERENCES book_copy(id),
 views BIGINT NOT NULL CHECK (views >= 0),
 PRIMARY KEY (day, book_copy_id)
);
CREATE INDEX order_completed_revenue ON orders(completed_at)
 WHERE status = 'COMPLETED' AND deleted_at IS NULL;
