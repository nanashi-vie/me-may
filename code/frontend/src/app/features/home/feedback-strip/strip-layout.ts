import { HomeFeedbackPhoto } from '../../catalogue/public.models';

/** Fewer photos than this stand still in the middle. */
export const MIN_DRIFTING = 4;
/** Height divided by width. A longer photo is cut at the bottom of its card; the zoom shows all of it. */
export const MAX_RATIO = 2.2;
/** Sizes in feedback-strip.scss: height of the strip, gap inside a column, widest column. */
const DESKTOP = { height: 520, gap: 16, cap: '460px' };
const PHONE = { height: 440, gap: 12, cap: '84vw' };

export interface StripPhoto { photo: HomeFeedbackPhoto; ratio: number }
/** `key` is the id of the first photo, `ratio` the sum of its photos. */
export interface StripColumn { key: string; ratio: number; photos: StripPhoto[] }

/** Tall photos stand alone; two landscape ones share a column, so the second may move ahead of its place. */
export function stripColumns(photos: readonly HomeFeedbackPhoto[]): StripColumn[] {
  const columns: StripColumn[] = [];
  let half: StripColumn | null = null;
  for (const photo of photos) {
    const item = { photo, ratio: Math.min(photo.height / photo.width, MAX_RATIO) };
    if (half && item.ratio < 1) {
      half.photos.push(item);
      half.ratio += item.ratio;
      half = null;
      continue;
    }
    const column = { key: photo.id, ratio: item.ratio, photos: [item] };
    columns.push(column);
    if (item.ratio < 1) half = column;
  }
  return columns;
}

/** The width of a column as the browser computes it, for choosing the file to load. */
export function stripSizes(column: StripColumn): string {
  const width = ({ height, gap, cap }: typeof DESKTOP) =>
    `min(${cap}, ${Math.round((height - gap * (column.photos.length - 1)) / column.ratio)}px)`;
  return `(max-width: 720px) ${width(PHONE)}, ${width(DESKTOP)}`;
}
