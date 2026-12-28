package vn.memay.taxonomy;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

public final class TaxonomyDtos {
        public record Option(String code, String label, int sortOrder) {
        }

        public record Taxonomy(List<Option> categories, List<Option> ageGroups, List<Option> bindings,
                        List<Option> readingLevels, List<Option> features, List<Option> topics,
                        /** Admin only: what an outside line of an order may use, the order-only "Khác" included. */
                        @JsonInclude(JsonInclude.Include.NON_NULL) List<Option> orderCategories) {
                public Taxonomy(List<Option> categories, List<Option> ageGroups, List<Option> bindings,
                                List<Option> readingLevels, List<Option> features, List<Option> topics) {
                        this(categories, ageGroups, bindings, readingLevels, features, topics, null);
                }

                public Taxonomy(List<Option> categories, List<Option> ageGroups, List<Option> bindings,
                                List<Option> readingLevels, List<Option> features) {
                        this(categories, ageGroups, bindings, readingLevels, features, List.of());
                }
        }
}
