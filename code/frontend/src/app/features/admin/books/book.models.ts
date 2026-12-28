export type Publication = 'PUBLISHED' | 'ARCHIVED';
export type Availability = 'AVAILABLE' | 'SOLD';
export type MediaRole = 'FRONT' | 'BACK' | 'SPINE' | 'INSIDE_1' | 'INSIDE_2' | 'INSIDE_3' | 'INSIDE_4' | 'INSIDE_5';
export type Binding = 'PAPERBACK' | 'HARDCOVER';
export type CategoryCode =
  | 'BOARD_BOOK'
  | 'PICTURE_BOOK'
  | 'ENCYCLOPEDIA_SCIENCE'
  | 'HISTORY'
  | 'CHAPTER'
  | 'STORY_COLLECTION'
  | 'READING_PRACTICE'
  | 'COOKING_CRAFT_ACTIVITY'
  | 'BIBLE';
export type AgeGroup = 'AGE_0_3' | 'AGE_4_6' | 'AGE_7_9' | 'AGE_10_PLUS';
export type ReadingLevel = 'PRE_A1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export interface BookVariantWrite { id: string | null; name: string | null; stock: number; }
export interface BookVariant extends BookVariantWrite { id: string; }
export interface BookFeature { code: string; label: string; }
export interface BookWrite {
  storageBoxNumber?: number | null;
  featureCodes?: string[];
  variants?: BookVariantWrite[];
  stock?: number;
  internalNote?: string | null;
  unitPricePerKgVnd?: number | null;
  title: string | null;
  isbn: string | null;
  publisher: string | null;
  author: string | null;
  language: string | null;
  binding: Binding | null;
  conditionGrade?: 'VERY_GOOD' | 'GOOD' | 'FAIR' | 'HIGH_FRESHNESS' | 'MINOR_FLAWS' | null;
  conditionNote?: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  weightG: number | null;
  description: string | null;
  categoryCode: CategoryCode | null;
  ageGroups: AgeGroup[];
  readingLevel: ReadingLevel | null;
  readingVideoUrl: string | null;
  /** Kept for API compatibility and ignored: collections are retired. */
  collectionIds: string[];
  topicIds?: string[];
}
export interface MediaView {
  id: string;
  role: MediaRole;
  alt: string | null;
  sourceRef: string | null;
  contentPath: string;
  provider?: 'LOCAL' | 'CLOUDINARY';
  sourceStatus?: string | null;
  sourceFileId?: string | null;
}
export interface BookDetail extends BookWrite {
  features?: BookFeature[];
  variants: BookVariant[];
  totalStock: number;
  stockLimit?: number;
  id: string;
  bookCode: string;
  slug: string;
  version: number;
  publication: Publication;
  availability: Availability;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  media: MediaView[];
}
export interface BookSummary {
  unverifiedSourceRoles?: MediaRole[];
  storageBoxNumber?: number | null;
  missingFields?: string[];
  publishedAt: string | null;
  totalStock: number;
  id: string;
  bookCode: string;
  title: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  publication: Publication;
  availability: Availability;
  version: number;
  updatedAt: string;
  frontContentPath: string | null;
}
export type StockUpdate = Pick<BookSummary, 'id' | 'version' | 'totalStock' | 'availability' | 'updatedAt'>;
export interface BookFilter {
  storageBoxNumber?: number;
  topic?: string;
  missingOnly?: boolean;
  category?: string;
  binding?: string;
  focusId?: string;
  unpublishedOnly?: boolean;
  q?: string;
  publication?: Publication;
  availability?: Availability;
  page?: number;
  size?: number;
}
export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
export interface BookPage extends Page<BookSummary> {
  totalStock?: number;
}
export interface PreviewBook {
  features?: BookFeature[];
  variants: BookVariant[];
  totalStock: number;
  bookCode: string;
  slug: string;
  title: string | null;
  publisher: string | null;
  author: string | null;
  ageGroups: AgeGroup[];
  categoryCode: CategoryCode | null;
  binding: Binding | null;
  conditionGrade: string | null;
  conditionNote: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  weightG: number | null;
  description: string | null;
  readingLevel: ReadingLevel | null;
  readingVideoUrl: string | null;
  availability: Availability;
  media: Omit<MediaView, 'sourceRef'>[];
}
export interface AuditSummary {
  id: string;
  actorId: string;
  action: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  aggregateVersion: number;
  createdAt: string;
}
export interface TaxonomyOption<T extends string = string> {
  code: T;
  label: string;
  sortOrder: number;
}
export interface Taxonomy {
  features?: TaxonomyOption[];
  topics?: TaxonomyOption[];
  categories: TaxonomyOption<CategoryCode>[];
  /** What an outside line of an order may use, the order-only "Khác" included. */
  orderCategories?: TaxonomyOption[];
  ageGroups: TaxonomyOption<AgeGroup>[];
  bindings: TaxonomyOption<Binding>[];
  readingLevels: TaxonomyOption<ReadingLevel>[];
}
export interface AdminApiError {
  error: string;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  currentVersion?: number;
}


export interface MediaMetadata {mediaId:string;alt:string|null;sourceRef:string|null;}
export interface MediaAssignment { mediaId: string; role: MediaRole; }
export interface BookCreate { publication?: Publication; write: BookWrite; uploadSessionId: string; media: MediaAssignment[]; confirmedActualCopy: boolean; }
export interface TemporaryMedia { id: string; state: 'READY' | 'UPLOADING'; alt: string | null; sourceRef: string | null; width: number | null; height: number | null; contentPath: string; provider?: ImageCapability['provider']; jobId?: string | null; jobStatus?: string | null; requestKey?: string | null; }
export interface UploadSession { bookId?:string|null; id: string; state: string; expiresAt: string; media: TemporaryMedia[]; }


export interface ImageCapability {
  provider: 'LOCAL' | 'CLOUDINARY';
  revision: string;
  formats: string[];
  maxBytes: number;
}
export interface ImageOperation {
  mediaId: string;
  jobId: string;
  status: 'PENDING' | 'PROCESSING' | 'RETRYING' | 'READY' | 'FAILED' | 'CANCELLED';
  statusPath: string;
  errorCode?: string | null;
}
export interface DriveSourceStatus {
  status: string;
  bindingVersion: number;
  bookVersion: number | null;
}

export type DriveBatchMode = 'IMPORT' | 'MATCH';
export interface DriveBatchCreate {
  mode: DriveBatchMode;
  sessionId: string | null;
  bookId: string | null;
  bookVersion: number | null;
  fileIds: string[];
  targets: {mediaId: string; generationId?: string; bindingVersion?: number}[];
  requestKey: string;
}
export interface DriveBatchSelection { itemId: string; mediaId: string; role: MediaRole | null; }
export interface DriveBatchItem {
  id: string; fileId: string; state: string; errorCode: string | null;
  mediaId: string | null; contentPath: string | null; candidates: string[];
}
export interface DriveBatchView {
  id: string; mode: DriveBatchMode; state: string; expiresAt: string; digest: string;
  items: DriveBatchItem[]; bookVersion: number | null; selections: DriveBatchSelection[];
}
