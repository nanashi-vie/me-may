import { compressPhoto } from './compress-photo';

describe('compressPhoto', () => {
  const png = (bytes = 1000) => new File([new Uint8Array(bytes)], 'Ảnh bill.png', { type: 'image/png' });
  let canvas: { width: number; height: number; context: { fillStyle: string; fillRect: any; drawImage: any }; quality?: number; type?: string };
  function stub(width: number, height: number, output: number | null) {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width, height, close })));
    const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
    const make = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      if (tag !== 'canvas') return make(tag);
      canvas = { width: 0, height: 0, context };
      return Object.assign(canvas, {
        getContext: () => context,
        toBlob: (done: (b: Blob | null) => void, type: string, quality: number) => {
          Object.assign(canvas, { type, quality });
          done(output === null ? null : new Blob([new Uint8Array(output)], { type }));
        },
      });
    }) as any);
    return close;
  }
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it('turns a phone screenshot into a JPEG of at most 2000px', async () => {
    const close = stub(1170, 2532, 100);
    const file = await compressPhoto(png());
    expect([file.name, file.type, file.size]).toEqual(['Ảnh bill.jpg', 'image/jpeg', 100]);
    expect([canvas.width, canvas.height, canvas.type, canvas.quality]).toEqual([924, 2000, 'image/jpeg', 0.85]);
    expect(canvas.context.fillStyle).toBe('#fff');
    expect(canvas.context.fillRect).toHaveBeenCalledBefore(canvas.context.drawImage);
    expect(close).toHaveBeenCalled();
  });
  it('never enlarges a small photo', async () => {
    stub(600, 800, 100);
    await compressPhoto(png());
    expect([canvas.width, canvas.height]).toEqual([600, 800]);
  });
  it('keeps a long scrolled screenshot wide enough to read', async () => {
    stub(1170, 9000, 100);
    await compressPhoto(png());
    expect(canvas.width).toBe(900);
  });
  it('keeps the original when the copy is not smaller or cannot be made', async () => {
    const file = png(100);
    stub(600, 800, 100);
    expect(await compressPhoto(file)).toBe(file);
    vi.restoreAllMocks();
    stub(600, 800, null);
    expect(await compressPhoto(file)).toBe(file);
    vi.stubGlobal('createImageBitmap', vi.fn(async () => Promise.reject(new Error('broken'))));
    expect(await compressPhoto(file)).toBe(file);
  });
});
