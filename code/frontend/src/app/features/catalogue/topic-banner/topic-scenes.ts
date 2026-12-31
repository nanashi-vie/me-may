/**
 * Band colour of every topic that has its own pictures, by topic slug. White text needs 6:1 on it.
 * `scripts/topic-scenes.py` draws the pictures and reads the colours from this table.
 */
export const TOPIC_COLOURS: Readonly<Record<string, string>> = {
  'gia-dinh-ban-be-cam-xuc': '#a5432a',
  'cong-chua-tien-phep-thuat': '#543a96',
  'giang-sinh': '#1c5a45',
  'peppa-pig': '#9b2f63',
  'ky-nang-dau-doi-truong-hoc': '#1f5f7a',
  'khung-long': '#4c6320',
  'phuong-tien-xe-co': '#23549c',
  'co-tich-dong-dao': '#7a3b78',
  'hai-huoc-tinh-nghich': '#8f4a12',
  'quai-vat-phu-thuy-halloween': '#45405f',
  'cuop-bien-phieu-luu': '#0f6068',
  'vu-tru-khoa-hoc-kham-pha': '#2a3a7c',
  default: '#3d5f80',
};

/** The band behind a topic's title; a topic without its own pictures gets the default ones. */
export function topicScene(slug: string): { colour: string; left: string; right: string } {
  const key = Object.hasOwn(TOPIC_COLOURS, slug) ? slug : 'default';
  return {
    colour: TOPIC_COLOURS[key],
    left: `/topic-scenes/${key}-left.svg`,
    right: `/topic-scenes/${key}-right.svg`,
  };
}
