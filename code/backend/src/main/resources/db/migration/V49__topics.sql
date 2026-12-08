CREATE TABLE topic (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    description VARCHAR(500),
    cover_book_copy_id BIGINT REFERENCES book_copy(id) ON DELETE SET NULL,
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    featured_on_home BOOLEAN NOT NULL DEFAULT FALSE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE listing_topic (
    listing_id BIGINT NOT NULL REFERENCES listing(id) ON DELETE CASCADE,
    topic_id BIGINT NOT NULL REFERENCES topic(id) ON DELETE CASCADE,
    PRIMARY KEY (listing_id, topic_id)
);

CREATE UNIQUE INDEX uq_topic_name_lower ON topic (lower(btrim(name)));
CREATE INDEX idx_listing_topic_topic_listing ON listing_topic (topic_id, listing_id);
CREATE INDEX idx_topic_active_sort ON topic (active, sort_order, id);
CREATE INDEX idx_topic_cover_book_copy_id ON topic (cover_book_copy_id) WHERE cover_book_copy_id IS NOT NULL;
