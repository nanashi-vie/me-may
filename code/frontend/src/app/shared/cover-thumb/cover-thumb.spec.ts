import { CoverThumb } from './cover-thumb';
describe('CoverThumb', () => {
  it('asks for the small WebP copy, keeping a version already in the address', () => {
    const pipe = new CoverThumb();
    expect(pipe.transform('/books/1/media/FRONT/content')).toBe('/books/1/media/FRONT/content?size=320&format=webp');
    expect(pipe.transform('/books/1/media/FRONT/content?v=3')).toBe('/books/1/media/FRONT/content?v=3&size=320&format=webp');
  });
});
