export interface PublicImageVariant {
  url: string;
  size: number;
  format: 'jpg' | 'webp';
  width: number;
  height: number;
}

import {
  AgeGroup,
  CategoryCode,
  Binding,
  ReadingLevel,
  Availability,
  Page,
  Taxonomy,
} from '../admin/books/book.models';
export type { Page, Taxonomy, AgeGroup, CategoryCode, Binding };
export interface PublicVariant {
  id: string;
  name: string | null;
  available: boolean;
}
export interface PublicBookMedia {
  role: string;
  alt: string | null;
  contentPath: string;
  cacheKey?: string;
  imageVariants?: PublicImageVariant[];
}
export interface TopicChip {
  id: string;
  slug: string;
  name: string;
}
export interface PublicBook {
  features?: { code: string; label: string }[];
  topics?: TopicChip[];
  variants: PublicVariant[];
  id: string;
  bookCode: string;
  slug: string;
  /** Readable public link segment `<title>-mm-…`; missing in data cached before BOOK-URL-01. */
  urlSlug?: string;
  title: string;
  publisher: string | null;
  author: string | null;
  ageGroups: AgeGroup[];
  categoryCode: CategoryCode;
  binding: Binding | null;
  conditionGrade: string | null;
  conditionNote: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  salePriceVnd: number | null;
  weightG: number | null;
  saleEndsAt: string | null;
  description: string | null;
  readingLevel: ReadingLevel | null;
  readingVideoUrl: string | null;
  availability: Availability;
  media: PublicBookMedia[];
}
export interface BookSuggestion {
  bookCode: string;
  slug: string;
  /** Readable public link segment `<title>-mm-…`; missing in data cached before BOOK-URL-01. */
  urlSlug?: string;
  title: string;
  publisher: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  salePriceVnd: number | null;
  saleEndsAt: string | null;
  availability: Availability;
  cover: PublicBookMedia | null;
}
export interface SearchSuggestions {
  keywords: string[];
  books: BookSuggestion[];
  topics?: TopicChip[];
}
export interface RelatedBooks {
  samePublisherBooks: PublicBook[];
  sameCategoryBooks: PublicBook[];
  /** Combos on sale that hold this book; absent in data cached before COMBO. */
  combos?: ComboCard[];
}
export interface ComboImage {
  id: string;
  src: string;
  srcset: string;
  width: number;
  height: number;
}
export interface ComboCard {
  code: string;
  urlSlug: string;
  name: string;
  itemCount: number;
  priceVnd: number;
  referenceVnd: number | null;
  savingVnd: number | null;
  cover: ComboImage | null;
}
/** Only the title is set for a book that is not on sale to the public. */
export interface ComboPageBook {
  title: string;
  bookCode: string | null;
  urlSlug: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  salePriceVnd: number | null;
  cover: PublicBookMedia | null;
}
export interface ComboDetail {
  combo: ComboCard;
  referenceVnd: number | null;
  description: string | null;
  images: ComboImage[];
  books: ComboPageBook[];
  related: ComboCard[];
}
export interface TopicSummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  bookCount: number;
  cover: PublicBookMedia | null;
}
export interface TopicPage {
  topic: TopicSummary;
  books: Page<PublicBook>;
}
export interface HeroBanner {
  id: string;
  alt: string;
  src: string;
  srcset: string;
  width: number;
  height: number;
}
/** A customer's message as a photo; the same fields as a banner. */
export type HomeFeedbackPhoto = HeroBanner;
export interface HomeData {
  banners?: HeroBanner[];
  feedback?: HomeFeedbackPhoto[];
  topicStrip?: TopicSummary[];
  shelves: { title: string; href: string; books: PublicBook[] }[];
}
export interface ContactConfig {
  hotlineUrl: string | null;
  groupUrl: string | null;
}
export interface FlashSale {
  serverNow: string;
  endsAt: string | null;
  items: PublicBook[];
  upcoming: { name: string; startsAt: string } | null;
}
/** `startsAt` names the session. It, `endsAt` and `clip` are null when the shop is not live; `clip` also when none is ready. */
export interface PublicLive {
  live: boolean;
  serverNow: string;
  startsAt: string | null;
  endsAt: string | null;
  clip: { src: string; poster: string; sound: boolean } | null;
}
export interface CatalogueFilter {
  q: string;
  category: string;
  binding: string;
  age: string[];
  price: string[];
  level: string[];
  feature: string[];
  topic: string[];
  sort: string;
  page: number;
}
