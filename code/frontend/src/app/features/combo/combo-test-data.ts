import { ComboCard, ComboDetail, ComboImage } from '../catalogue/public.models';

/** Shared fixtures for the combo specs only; never imported by app code. */
export const image = (id: string): ComboImage => {
  const path = `/api/v1/combos/CB-000001/images/${id}/content`;
  return {
    id,
    src: `${path}?size=1600&format=webp`,
    srcset: `${path}?size=800&format=webp 800w, ${path}?size=1600&format=webp 1600w, ${path}?size=3200&format=webp 3200w`,
    width: 1600,
    height: 1600,
  };
};

export const card = (over: Partial<ComboCard> = {}): ComboCard => ({
  code: 'CB-000001',
  urlSlug: 'combo-bien-xanh-cb-000001',
  name: 'Combo biển xanh',
  itemCount: 5,
  priceVnd: 350000,
  referenceVnd: 400000,
  savingVnd: 50000,
  cover: image('00000000-0000-0000-0000-000000000001'),
  ...over,
});

export const detail = (over: Partial<ComboDetail> = {}): ComboDetail => ({
  combo: card(),
  referenceVnd: 400000,
  description: 'Bộ sách tranh nhẹ nhàng về biển.',
  images: [image('00000000-0000-0000-0000-000000000001'), image('00000000-0000-0000-0000-000000000002')],
  books: [
    { title: 'Ocean Friends', bookCode: 'MM-000101', urlSlug: 'ocean-friends-mm-000101', priceMinVnd: 120000, priceMaxVnd: 120000, salePriceVnd: null, cover: null },
    { title: 'Sách đang ẩn', bookCode: null, urlSlug: null, priceMinVnd: null, priceMaxVnd: null, salePriceVnd: null, cover: null },
  ],
  related: [card({ code: 'CB-000002', urlSlug: 'combo-nong-trai-cb-000002', name: 'Combo nông trại', itemCount: 3, priceVnd: 190000, referenceVnd: null, savingVnd: null })],
  ...over,
});
