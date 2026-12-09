package vn.memay.taxonomy;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;

public final class TopicDtos {
    public record TopicDto(
            String id,
            String name,
            String slug,
            String description,
            String coverBookCopyId,
            String coverBookCode,
            String coverBookTitle,
            String coverUrl,
            int sortOrder,
            boolean active,
            boolean featuredOnHome,
            boolean visibleOnHome,
            long bookCount,
            long publishedBookCount,
            long version,
            Instant createdAt,
            Instant updatedAt) {
    }

    public record TopicCreate(
            @NotBlank @Size(max = 100) String name,
            @Size(max = 120) String slug,
            @Size(max = 500) String description,
            @Size(max = 64) String coverBookCode,
            @Min(0) Integer sortOrder,
            @NotNull Boolean active,
            @NotNull Boolean featuredOnHome) {
    }

    public record TopicUpdate(
            @NotNull @PositiveOrZero Long version,
            @NotBlank @Size(max = 100) String name,
            @Size(max = 120) String slug,
            @Size(max = 500) String description,
            @Size(max = 64) String coverBookCode,
            @Min(0) Integer sortOrder,
            @NotNull Boolean active,
            @NotNull Boolean featuredOnHome) {
    }

    public record TopicReorderRequest(
            @NotEmpty List<@NotNull Long> orderedIds) {
    }

    public record BatchBooksRequest(
            @NotBlank String action,
            @NotNull List<String> codes) {
    }

    public record BatchBooksResult(
            String action,
            int requestedCount,
            int matchedCount,
            int updatedCount,
            List<String> notFoundCodes,
            List<String> trashedCodes) {
    }
}
