-- Customer feedback photos on the home page. Additive only.
ALTER TABLE hero_banner_upload DROP CONSTRAINT hero_banner_upload_purpose_check;
ALTER TABLE hero_banner_upload ADD CONSTRAINT hero_banner_upload_purpose_check CHECK(purpose IN ('BANNER','COMBO','LIVE','FEEDBACK'));
CREATE TABLE home_feedback_config(id INTEGER PRIMARY KEY CHECK(id=1),version BIGINT NOT NULL DEFAULT 0 CHECK(version>=0));
INSERT INTO home_feedback_config(id) VALUES(1);
CREATE TABLE home_feedback_item(
 position INTEGER PRIMARY KEY CHECK(position BETWEEN 0 AND 19),
 media_id UUID NOT NULL UNIQUE REFERENCES hero_banner_upload(media_id),
 alt VARCHAR(300) NOT NULL CHECK(length(btrim(alt))>0),
 visible BOOLEAN NOT NULL
);
