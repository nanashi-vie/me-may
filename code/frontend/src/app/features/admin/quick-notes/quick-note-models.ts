export type Ttl = 12 | 24 | 72 | 168;
export const TTL_LABELS: Record<Ttl, string> = { 12: '12 tiếng', 24: '1 ngày', 72: '3 ngày', 168: '7 ngày' };
export const NOTE_MAX = 200;

/** customerId is null once the customer is deleted or in the trash; the words stay. */
export interface NoteMention {
  customerId: string | null;
  label: string;
}
export interface QuickNote {
  id: string;
  text: string;
  mention: NoteMention | null;
  expiresAt: string;
  contentUpdatedAt: string;
  version: number;
}
/** Without ttlHours an edited note keeps its deadline. */
export interface QuickNoteWrite {
  text: string;
  mention: NoteMention | null;
  ttlHours?: Ttl;
}
export interface QuickNoteList {
  serverTime: string;
  items: QuickNote[];
}
