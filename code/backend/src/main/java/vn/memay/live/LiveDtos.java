package vn.memay.live;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class LiveDtos {
    private LiveDtos() {}

    public record Clip(String src, String poster, boolean sound) {}
    /**
     * startsAt names the session: a browser that sees another one is in a new session. clip is null while the shop has no
     * processed clip: the frame still shows, without a video.
     */
    public record PublicLive(boolean live, Instant serverNow, Instant startsAt, Instant endsAt, Clip clip) {}

    /** status is PROCESSING, READY or FAILED; video and poster are preview paths of a READY clip. */
    public record AdminClip(UUID id, String status, String errorCode, String video, String poster, boolean sound) {}
    /**
     * clipId is the clip visitors see now. tiktok is LIVE, NOT_SEEN (no room in this session yet) or UNKNOWN. autoStoppedAt is set
     * for an hour after TikTok's answers ended the session.
     */
    public record AdminLive(boolean live, Instant serverNow, Instant startsAt, Instant endsAt, boolean canExtend, UUID clipId,
            List<AdminClip> clips, String tiktok, Instant autoStoppedAt) {}
}
