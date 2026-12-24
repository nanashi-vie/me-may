-- The "we are live" frame of the home page. Additive only: two checks accept more values, two tables are new.
ALTER TABLE hero_banner_upload DROP CONSTRAINT hero_banner_upload_purpose_check;
ALTER TABLE hero_banner_upload ADD CONSTRAINT hero_banner_upload_purpose_check CHECK(purpose IN ('BANNER','COMBO','LIVE'));
ALTER TABLE image_variant DROP CONSTRAINT image_variant_mime_check;
ALTER TABLE image_variant ADD CONSTRAINT image_variant_mime_check CHECK(mime IN ('image/jpeg','image/webp','video/mp4'));
CREATE TABLE live_clip(
 media_id UUID PRIMARY KEY REFERENCES hero_banner_upload(media_id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE live_state(
 id INTEGER PRIMARY KEY CHECK(id=1),
 starts_at TIMESTAMPTZ,
 ends_at TIMESTAMPTZ,
 clip_id UUID REFERENCES live_clip(media_id) ON DELETE SET NULL,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK((starts_at IS NULL)=(ends_at IS NULL)),
 CHECK(starts_at<=ends_at)
);
INSERT INTO live_state(id) VALUES(1);
