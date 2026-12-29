import { HomeFeedbackPhoto } from '../../catalogue/public.models';
import { stripColumns, stripSizes } from './strip-layout';

const photo = (id: string, width: number, height: number): HomeFeedbackPhoto =>
  ({ id, alt: 'Ảnh ' + id, src: '/' + id, srcset: '', width, height });
const ids = (photos: HomeFeedbackPhoto[]) => stripColumns(photos).map((c) => c.photos.map((p) => p.photo.id).join('+'));

describe('the columns of the feedback strip', () => {
  it('gives a tall photo its own column and stacks short ones in pairs', () => {
    const photos = [photo('a', 100, 200), photo('b', 200, 100), photo('c', 100, 150), photo('d', 250, 100), photo('e', 500, 300)];
    expect(ids(photos)).toEqual(['a', 'b+d', 'c', 'e']);
    const [a, pair] = stripColumns(photos);
    expect(a).toMatchObject({ key: 'a', ratio: 2 });
    expect(pair.key).toBe('b');
    expect(pair.ratio).toBeCloseTo(0.9);
    expect(pair.photos.map((p) => p.ratio)).toEqual([0.5, 0.4]);
  });

  it('counts a square photo as tall and caps a very long one', () => {
    expect(ids([photo('a', 300, 300), photo('b', 300, 299), photo('c', 300, 300)])).toEqual(['a', 'b', 'c']);
    expect(stripColumns([photo('long', 400, 2000)])[0].ratio).toBe(2.2);
  });

  it('writes sizes for both heights', () => {
    expect(stripSizes(stripColumns([photo('a', 100, 200)])[0])).toBe('(max-width: 720px) min(84vw, 220px), min(460px, 260px)');
    // Two photos leave less height: 440 - 12 and 520 - 16, over a total ratio of 1.
    expect(stripSizes(stripColumns([photo('a', 200, 100), photo('b', 200, 100)])[0]))
      .toBe('(max-width: 720px) min(84vw, 428px), min(460px, 504px)');
  });
});
