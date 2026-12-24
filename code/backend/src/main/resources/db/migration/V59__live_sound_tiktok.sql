-- What the TikTok check has seen of the running session, and whether a clip has sound. Additive only.
ALTER TABLE live_state
 ADD COLUMN tiktok_seen_at TIMESTAMPTZ,
 ADD COLUMN tiktok_checked_at TIMESTAMPTZ,
 ADD COLUMN tiktok_off_count INTEGER NOT NULL DEFAULT 0 CHECK(tiktok_off_count>=0),
 ADD COLUMN extended BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN auto_stopped_at TIMESTAMPTZ;
ALTER TABLE live_clip ADD COLUMN has_sound BOOLEAN NOT NULL DEFAULT false;
