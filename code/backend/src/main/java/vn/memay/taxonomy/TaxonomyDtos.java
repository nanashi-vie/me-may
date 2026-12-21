package vn.memay.taxonomy;

import java.util.List;

public final class TaxonomyDtos {
        public record Option(String code, String label, int sortOrder) {
        }

        public record Taxonomy(List<Option> categories, List<Option> ageGroups, List<Option> bindings,
                        List<Option> readingLevels, List<Option> features, List<Option> topics) {
                public Taxonomy(List<Option> categories, List<Option> ageGroups, List<Option> bindings,
                                List<Option> readingLevels, List<Option> features) {
                        this(categories, ageGroups, bindings, readingLevels, features, List.of());
                }
        }
}
