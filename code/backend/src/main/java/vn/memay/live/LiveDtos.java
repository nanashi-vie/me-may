package vn.memay.live;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class LiveDtos {
    private LiveDtos() {}

    public record Clip(String src, String poster) {}
    /** clip is null while the shop has no processed clip: the frame still shows, without a video. */
    public record PublicLive(boolean live, Instant serverNow, Instant endsAt, Clip clip) {}

    /** status is PROCESSING, READY or FAILED; video and poster are preview paths of a READY clip. */
    public record AdminClip(UUID id, String status, String errorCode, String video, String poster) {}
    /** clipId is the clip visitors see now. */
    public record AdminLive(boolean live, Instant serverNow, Instant startsAt, Instant endsAt, boolean canExtend, UUID clipId, List<AdminClip> clips) {}
}
