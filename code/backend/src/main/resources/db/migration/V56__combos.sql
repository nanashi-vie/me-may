-- Book combos (CB-…): a priced set of 2–50 catalogue books. Additive only; the old collection tables stay.
CREATE SEQUENCE combo_code_seq NO CYCLE;
CREATE TABLE combo (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 code VARCHAR(16) NOT NULL UNIQUE,
 name VARCHAR(300) NOT NULL CHECK(length(btrim(name))>0),
 description TEXT,
 price_vnd BIGINT CHECK(price_vnd BETWEEN 1 AND 999999999999),
 status VARCHAR(16) NOT NULL CHECK(status IN ('HIDDEN','PUBLISHED','RETIRED')),
 source_combo_id BIGINT REFERENCES combo(id),
 -- A retried save sends the same request_id, so it cannot create a second combo.
 request_id UUID NOT NULL,
 published_at TIMESTAMPTZ,
 version BIGINT NOT NULL DEFAULT 0,
 created_by BIGINT NOT NULL REFERENCES admin_user(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(created_by,request_id)
);
-- No cascade: removing a combo or a book goes through the service.
CREATE TABLE combo_item (
 combo_id BIGINT NOT NULL REFERENCES combo(id),
 book_copy_id BIGINT NOT NULL REFERENCES book_copy(id),
 position INTEGER NOT NULL CHECK(position>=0),
 PRIMARY KEY(combo_id,book_copy_id),
 UNIQUE(combo_id,position)
);
CREATE INDEX combo_item_book ON combo_item(book_copy_id);
-- Combo photos share the banner upload pipeline.
ALTER TABLE hero_banner_upload ADD COLUMN purpose VARCHAR(16) NOT NULL DEFAULT 'BANNER' CHECK(purpose IN ('BANNER','COMBO'));
CREATE TABLE combo_image (
 combo_id BIGINT NOT NULL REFERENCES combo(id),
 position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 7),
 media_id UUID NOT NULL UNIQUE REFERENCES hero_banner_upload(media_id),
 PRIMARY KEY(combo_id,position)
);
CREATE TABLE combo_topic (
 combo_id BIGINT NOT NULL REFERENCES combo(id),
 topic_id BIGINT NOT NULL REFERENCES topic(id),
 PRIMARY KEY(combo_id,topic_id)
);
CREATE TABLE combo_age_group (
 combo_id BIGINT NOT NULL REFERENCES combo(id),
 age_group VARCHAR(16) NOT NULL CHECK(age_group IN ('AGE_0_3','AGE_4_6','AGE_7_9','AGE_10_PLUS')),
 PRIMARY KEY(combo_id,age_group)
);
-- An order line from a combo is a normal catalogue line that remembers its combo.
ALTER TABLE order_items ADD COLUMN combo_id BIGINT REFERENCES combo(id);
ALTER TABLE order_items ADD CONSTRAINT order_items_combo_catalog_check CHECK(combo_id IS NULL OR source_type='CATALOG');
CREATE INDEX order_items_combo ON order_items(combo_id) WHERE combo_id IS NOT NULL;
