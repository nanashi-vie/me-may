package vn.memay.quicknote;

import java.time.Instant;
import java.util.List;

public final class QuickNoteDtos {
    private QuickNoteDtos() {}

    /** The label is the tagged name as written after "@" in the text. */
    public record MentionWrite(String customerId, String label) {}
    public record CreateRequest(String text, MentionWrite mention, Integer ttlHours) {}
    /** Without ttlHours the deadline stays. */
    public record UpdateRequest(Long version, String text, MentionWrite mention, Integer ttlHours) {}
    public record DoneRequest(Long version, Boolean done) {}

    /** customerId is null once the customer is deleted or in the trash; the words stay. */
    public record Mention(String customerId, String label) {}
    public record Note(String id, String text, Mention mention, Instant expiresAt, Instant contentUpdatedAt, long version) {}
    public record Listing(Instant serverTime, List<Note> items) {}
}
