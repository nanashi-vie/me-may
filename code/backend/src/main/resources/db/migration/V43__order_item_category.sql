ALTER TABLE order_items ADD COLUMN category_id BIGINT REFERENCES category(id);
ALTER TABLE order_items ADD CONSTRAINT order_items_category_manual_check CHECK(category_id IS NULL OR source_type='MANUAL');
