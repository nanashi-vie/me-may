package vn.memay.catalogue;

import java.time.Instant;
import java.util.List;

public final class PublicCatalogueDtos {
    public record ImageVariant(String url, int size, String format, int width, int height) {}

    public record Media(String role, String alt, String contentPath, String cacheKey,
            @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
            List<ImageVariant> imageVariants) {
    }

    public record Variant(String id, String name, boolean available) {
    }

    public record TopicChip(String id, String slug, String name) {
    }

    public record TopicSummary(String id, String slug, String name, String description, long bookCount, Media cover) {
    }

    public record TopicPage(TopicSummary topic, BookDtos.Page<Book> books) {
    }

    public record Book(String id, String bookCode, String slug, String title, String publisher, String author,
            List<String> ageGroups, String categoryCode, String binding, String conditionGrade, String conditionNote,
            Long priceMinVnd, Long priceMaxVnd, Long salePriceVnd, Instant saleEndsAt, Long weightG, String description,
            String readingLevel,
            String readingVideoUrl, String availability, List<Media> media, List<Variant> variants,
            List<BookDtos.Feature> features, List<TopicChip> topics) {
        public Book(String id, String bookCode, String slug, String title, String publisher, String author,
                List<String> ageGroups, String categoryCode, String binding, String conditionGrade, String conditionNote,
                Long priceMinVnd, Long priceMaxVnd, Long salePriceVnd, Instant saleEndsAt, Long weightG, String description,
                String readingLevel, String readingVideoUrl, String availability, List<Media> media,
                List<Variant> variants, List<BookDtos.Feature> features) {
            this(id, bookCode, slug, title, publisher, author, ageGroups, categoryCode, binding, conditionGrade,
                    conditionNote, priceMinVnd, priceMaxVnd, salePriceVnd, saleEndsAt, weightG, description,
                    readingLevel, readingVideoUrl, availability, media, variants, features, List.of());
        }

        @com.fasterxml.jackson.annotation.JsonProperty("urlSlug")
        public String urlSlug() {
            return BookUrls.slug(title, bookCode);
        }

        Book withoutDescription() {
            return new Book(id, bookCode, slug, title, publisher, author, ageGroups, categoryCode, binding, conditionGrade,
                    conditionNote, priceMinVnd, priceMaxVnd, salePriceVnd, saleEndsAt, weightG, null, readingLevel,
                    readingVideoUrl, availability, media, variants, features, topics);
        }
    }

    public record Shelf(String title, String href, List<Book> books) {
    }

    public record Home(List<Shelf> shelves, List<HeroBannerService.Banner> banners, List<TopicSummary> topicStrip,
            List<HomeFeedbackService.Photo> feedback) {
        public Home(List<Shelf> shelves, List<HeroBannerService.Banner> banners) {
            this(shelves, banners, List.of(), List.of());
        }
    }

    public record Contact(String hotlineUrl, String groupUrl) {
    }

    public record RelatedBooks(List<Book> samePublisherBooks, List<Book> sameCategoryBooks,
            List<vn.memay.combo.PublicComboService.ComboCard> combos) {
    }

    public record BookSuggestion(String bookCode, String slug, String title, String publisher,
            Long priceMinVnd, Long priceMaxVnd, Long salePriceVnd, Instant saleEndsAt,
            String availability, Media cover) {
        @com.fasterxml.jackson.annotation.JsonProperty("urlSlug")
        public String urlSlug() {
            return BookUrls.slug(title, bookCode);
        }
    }

    public record SearchSuggestions(List<String> keywords, List<BookSuggestion> books, List<TopicChip> topics) {
        public SearchSuggestions(List<String> keywords, List<BookSuggestion> books) {
            this(keywords, books, List.of());
        }
    }
}
