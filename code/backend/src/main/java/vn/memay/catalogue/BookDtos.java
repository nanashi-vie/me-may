package vn.memay.catalogue;

import java.time.Instant;
import java.util.List;
import vn.memay.media.MediaDtos.MediaRole;

public final class BookDtos {
        public enum Publication {
                PUBLISHED, ARCHIVED
        }

        public enum Availability {
                AVAILABLE, SOLD
        }

        public record BookWrite(String title, String isbn, String publisher, String author, String language,
                        String binding,
                        String conditionGrade, String conditionNote, Long priceMinVnd, Long priceMaxVnd, Long weightG,
                        String description, String categoryCode,
                        List<String> ageGroups, String readingLevel, String readingVideoUrl, List<String> collectionIds,
                        List<VariantWrite> variants) {
        }

        public record Feature(String code,String label) {}

        public record TitleDuplicate(boolean duplicate) {}

        public record VariantWrite(String id, String name, Long stock) {
        }

        public record VariantView(String id, String name, long stock) {
        }

        public record MediaAssignment(java.util.UUID mediaId, MediaRole role,
                        @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL) Boolean showOnProduct) {
                public MediaAssignment(java.util.UUID mediaId,MediaRole role) { this(mediaId,role,null); }
        }

        public record BookCreate(BookWrite write, java.util.UUID uploadSessionId, List<MediaAssignment> media,
                        boolean confirmedActualCopy) {
        }

        public record BookUpdate(
                        @jakarta.validation.constraints.NotNull @jakarta.validation.constraints.PositiveOrZero Long version,
                        String title, String isbn, String publisher, String author, String language, String binding,
                        String conditionGrade, String conditionNote, Long priceMinVnd, Long priceMaxVnd, Long weightG,
                        String description, String categoryCode,
                        List<String> ageGroups, String readingLevel, String readingVideoUrl, List<String> collectionIds,
                        List<MediaAssignment> media, List<VariantWrite> variants) {
                public BookWrite write() {
                        return new BookWrite(title, isbn, publisher, author, language, binding, conditionGrade,
                                        conditionNote,
                                        priceMinVnd, priceMaxVnd, weightG, description, categoryCode, ageGroups,
                                        readingLevel, readingVideoUrl, collectionIds, variants);
                }
        }

        public record PublicationChange(
                        @jakarta.validation.constraints.NotNull @jakarta.validation.constraints.PositiveOrZero Long version,
                        @jakarta.validation.constraints.NotNull Publication status, Boolean confirmedActualCopy) {
        }

        public record AvailabilityChange(
                        @jakarta.validation.constraints.NotNull @jakarta.validation.constraints.PositiveOrZero Long version,
                        @jakarta.validation.constraints.NotNull Availability availability) {
        }

        public record MediaMetadata(java.util.UUID mediaId,String alt,String sourceRef) {}

        public record MediaView(String id, MediaRole role, String alt, String sourceRef, String contentPath, String provider,
                        String sourceStatus, String sourceFileId) {
                public MediaView(String id, MediaRole role, String alt, String sourceRef, String contentPath) {
                        this(id, role, alt, sourceRef, contentPath, "CLOUDINARY", null, null);
                }
                public MediaView(String id, MediaRole role, String alt, String sourceRef, String contentPath, String provider) {
                        this(id, role, alt, sourceRef, contentPath, provider, null, null);
                }
        }

        public record BookDetail(String id, String bookCode, String slug, long version, String title, String isbn,
                        String publisher, String author, String language, String binding, String conditionGrade,
                        String conditionNote, Long priceMinVnd, Long priceMaxVnd, Long weightG, String description,
                        String categoryCode, List<String> ageGroups,
                        String readingLevel, String readingVideoUrl, List<String> collectionIds,
                        Publication publication,
                        Availability availability, Instant publishedAt, Instant createdAt, Instant updatedAt,
                        List<MediaView> media, List<VariantView> variants, long totalStock, Long unitPricePerKgVnd,
                        List<Feature> features, Integer storageBoxNumber, List<String> topicIds) {
                public BookDetail(String id, String bookCode, String slug, long version, String title, String isbn,
                                String publisher, String author, String language, String binding, String conditionGrade,
                                String conditionNote, Long priceMinVnd, Long priceMaxVnd, Long weightG, String description,
                                String categoryCode, List<String> ageGroups,
                                String readingLevel, String readingVideoUrl, List<String> collectionIds,
                                Publication publication,
                                Availability availability, Instant publishedAt, Instant createdAt, Instant updatedAt,
                                List<MediaView> media, List<VariantView> variants, long totalStock, Long unitPricePerKgVnd,
                                List<Feature> features, Integer storageBoxNumber) {
                        this(id, bookCode, slug, version, title, isbn, publisher, author, language, binding,
                                conditionGrade, conditionNote, priceMinVnd, priceMaxVnd, weightG, description,
                                categoryCode, ageGroups, readingLevel, readingVideoUrl, collectionIds, publication,
                                availability, publishedAt, createdAt, updatedAt, media, variants, totalStock,
                                unitPricePerKgVnd, features, storageBoxNumber, List.of());
                }
                @com.fasterxml.jackson.annotation.JsonProperty("internalNote")
                public String internalNote() { return conditionNote; }
                @com.fasterxml.jackson.annotation.JsonProperty("stock")
                public long stock() { return totalStock; }
                @com.fasterxml.jackson.annotation.JsonProperty("stockLimit")
                public long stockLimit() { return Math.min(9007199254740991L,(long)variants.size()*999999L); }
        }

        public record BookSummary(String id, String bookCode, String title, Long priceMinVnd, Long priceMaxVnd,
                        Publication publication,
                        Availability availability, long version, Instant updatedAt, String frontContentPath,
                        long totalStock, Instant publishedAt, List<String> missingFields, Integer storageBoxNumber, List<String> unverifiedSourceRoles) {
        }

        public record BookFilter(String q, Publication publication, Availability availability, int page, int size, Boolean unpublishedOnly, Boolean missingOnly, String category, String binding, Long focusId, Integer storageBoxNumber, String topic) {
                public BookFilter(String q, Publication publication, Availability availability, int page, int size, Boolean unpublishedOnly, Boolean missingOnly, String category, String binding, Long focusId, Integer storageBoxNumber) {
                        this(q, publication, availability, page, size, unpublishedOnly, missingOnly, category, binding, focusId, storageBoxNumber, null);
                }
                public BookFilter(String q, Publication publication, Availability availability, int page, int size, Boolean unpublishedOnly, Boolean missingOnly, String category, String binding, Long focusId) {
                        this(q, publication, availability, page, size, unpublishedOnly, missingOnly, category, binding, focusId, null, null);
                }
                public BookFilter(String q,Publication publication,Availability availability,int page,int size,Boolean unpublishedOnly) {
                        this(q,publication,availability,page,size,unpublishedOnly,null,null,null,null,null,null);
                }
                public BookFilter(String q,Publication publication,Availability availability,int page,int size) {
                        this(q,publication,availability,page,size,null);
                }
        }

        public record Page<T>(List<T> items, int page, int size, long totalElements, int totalPages) {
        }

        public record BookPage(List<BookSummary> items, int page, int size, long totalElements, int totalPages,
                        long totalStock) {
        }

        public record PreviewMedia(String id, MediaRole role, String alt, String contentPath) {
        }

        public record PreviewBook(String bookCode, String slug, String title, String publisher, String author,
                        List<String> ageGroups, String categoryCode, String binding, String conditionGrade,
                        String conditionNote,
                        Long priceMinVnd, Long priceMaxVnd, Long weightG, String description, String readingLevel,
                        String readingVideoUrl, Availability availability,
                        List<PreviewMedia> media, List<VariantView> variants, long totalStock, List<Feature> features) {
        }

        public record AuditSummary(String id, String actorId, String action, java.util.Map<String, Object> before,
                        java.util.Map<String, Object> after, long aggregateVersion, Instant createdAt) {
        }
}
