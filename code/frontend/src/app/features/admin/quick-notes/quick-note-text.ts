import { CustomerSummary } from '../customers/customer-models';
import { CHANNEL_LABELS } from '../orders/order-models';
import { QuickNote } from './quick-note-models';

export type Channel = { type: keyof typeof CHANNEL_LABELS; value: string };
const QUERY_MAX = 30;
const HOUR = 3_600_000;

/** Same order as OrderRepository.CHANNEL on the server: the chip of the order page and a tag show the same name. */
export function channelOf(c: CustomerSummary): Channel | null {
  const channels = [
    ['TIKTOK', c.tiktokId],
    ['THREADS', c.threadsId],
    ['ZALO', c.zaloName],
    ['FACEBOOK', c.facebookName],
    ['INSTAGRAM', c.instagramId],
  ] as const;
  for (const [type, raw] of channels) {
    const value = bare(raw ?? '');
    if (value) return { type, value };
  }
  return null;
}

/** The tag brings its own "@". */
const bare = (name: string) => name.trim().replace(/^@+/, '').trim();

export function mentionLabel(c: CustomerSummary): string {
  return channelOf(c)?.value ?? bare(c.fullName);
}

/** What is being typed after "@", up to the caret; names may have spaces. */
export function mentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const head = text.slice(0, caret);
  const start = head.lastIndexOf('@');
  if (start < 0 || (start > 0 && !/\s/.test(head[start - 1]))) return null;
  const typed = head.slice(start + 1);
  if (!typed || typed.length > QUERY_MAX || /^\s|\n/.test(typed)) return null;
  return { start, query: typed.trim().normalize('NFC') };
}

export function insertMention(text: string, start: number, caret: number, label: string) {
  const head = text.slice(0, start) + '@' + label + ' ';
  const rest = text.slice(caret);
  return { text: head + (rest.startsWith(' ') ? rest.slice(1) : rest), caret: head.length };
}

/** Splits around the first whole "@label"; "@Leona" is not "@Leo". The tag is empty when it is not there. */
export function splitMention(text: string, label: string | null | undefined) {
  const tag = '@' + label;
  for (let at = label ? text.indexOf(tag) : -1; at >= 0; at = text.indexOf(tag, at + 1)) {
    const after = text.slice(at + tag.length);
    if (!/^[\p{L}\p{N}\p{M}_]/u.test(after)) return { before: text.slice(0, at), tag, after };
  }
  return { before: text, tag: '', after: '' };
}

/** Empty when the note has neither a letter nor a digit; the circle then shows an icon. */
export function noteInitial(note: QuickNote): string {
  const first = /[\p{L}\p{N}]/u.exec(note.mention?.label ?? note.text)?.[0] ?? '';
  return first.toLocaleUpperCase('vi');
}

/** One of six colours per customer; null is the neutral circle. */
export function noteTone(note: QuickNote): number | null {
  const id = note.mention?.customerId;
  return id ? Number(id) % 6 : null;
}

/** One of six gradients per tagged note, the same on every device; neighbours differ since ids count up. */
export function noteRing(note: QuickNote): number | null {
  return note.mention ? Number(note.id) % 6 : null;
}

/** Hours leave a minute of slack, since the clock here may be that far behind. */
export function remaining(ms: number): string {
  if (ms < HOUR) return `còn ${Math.max(1, Math.ceil(ms / 60_000))} phút`;
  if (ms < 24 * HOUR) return `còn ${Math.ceil((ms - 60_000) / HOUR)} tiếng`;
  return `còn ${Math.round(ms / (24 * HOUR))} ngày`;
}
