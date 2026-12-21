export type ComboStatus = 'HIDDEN' | 'PUBLISHED' | 'RETIRED';
export const STATUS_LABELS: Record<ComboStatus, string> = {
  HIDDEN: 'Ẩn',
  PUBLISHED: 'Xuất bản',
  RETIRED: 'Lưu trữ',
};
export const MAX_BOOKS = 50;
export const MAX_IMAGES = 8;

export interface Blocker { bookCode: string; title: string; reason: 'OUT_OF_STOCK' | 'TRASHED' }
export interface ComboSummary {
  id: string; code: string; name: string; coverUrl: string | null; itemCount: number;
  priceVnd: number | null; status: ComboStatus; inStock: boolean; blockers: Blocker[];
  sold: boolean; version: number; createdAt: string;
}
export interface ComboBook {
  bookCopyId: string; bookCode: string; title: string; coverUrl: string | null;
  priceMinVnd: number | null; priceMaxVnd: number | null; salePriceVnd: number | null;
  referenceVnd: number | null; weightG: number | null; stock: number; publication: string;
  trashed: boolean; sharedWith: string[];
}
export interface ComboImage { id: string; url: string }
export interface ComboDetail extends ComboSummary {
  description: string | null; topicIds: string[]; ageGroups: string[]; books: ComboBook[];
  images: ComboImage[]; referenceVnd: number | null; savingVnd: number | null;
  sourceComboId: string | null; sourceComboCode: string | null; updatedAt: string;
}
export interface ComboWrite {
  version: number | null; requestId: string | null; name: string; description: string | null;
  priceVnd: number | null; topicIds: string[]; ageGroups: string[]; bookCopyIds: string[];
  mediaIds: string[]; status: ComboStatus | null; sourceComboId: string | null;
}
export interface UploadStatus { id: string; status: string; previewUrl: string; errorCode?: string }

export interface ComboTotals { reference: number | null; saving: number | null; percent: number | null }

/** Retail total is only known when every book has a price; the percent is shown to admins only. */
export function comboTotals(books: ComboBook[], price: number | null): ComboTotals {
  if (!books.length || books.some((b) => b.referenceVnd == null))
    return { reference: null, saving: null, percent: null };
  const reference = books.reduce((sum, b) => sum + (b.referenceVnd as number), 0);
  if (price == null || reference - price <= 0) return { reference, saving: null, percent: null };
  const saving = reference - price;
  return { reference, saving, percent: Math.round((saving / reference) * 1000) / 10 };
}

/** A copied description often keeps the old book count or titles; the owner checks it before saving. */
export function descriptionWarning(text: string, sourceTitles: string[]): string | null {
  const reasons: string[] = [];
  if (/\d+\s*(cuốn|quyển)/i.test(text)) reasons.push('nhắc số cuốn');
  const lower = text.toLowerCase();
  const title = sourceTitles.find((t) => t.trim() && lower.includes(t.trim().toLowerCase()));
  if (title) reasons.push(`có tên sách "${title}"`);
  return reasons.length ? `Mô tả ${reasons.join(' và ')} của combo cũ. Kiểm lại trước khi lưu.` : null;
}

export const vnd = (n: number | null | undefined) =>
  n == null ? '–' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(n) + 'đ';
