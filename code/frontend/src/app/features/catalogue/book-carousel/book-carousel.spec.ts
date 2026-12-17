import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookCarousel } from './book-carousel';
import { PublicBook } from '../public.models';

const book = (id: string) =>
  ({
    id, slug: id, bookCode: 'MM-' + id, title: 'Sách ' + id, variants: [], features: [],
    media: [{ role: 'FRONT', alt: 'Bìa', contentPath: '/cover/' + id }],
  }) as unknown as PublicBook;

describe('BookCarousel covers', () => {
  let observers: { near(value: boolean): void; options?: IntersectionObserverInit; disconnect: ReturnType<typeof vi.fn> }[];
  beforeEach(() => {
    observers = [];
    vi.stubGlobal('IntersectionObserver', class {
      disconnect = vi.fn();
      observe = vi.fn();
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void, options?: IntersectionObserverInit) {
        observers.push({ near: (value) => callback([{ isIntersecting: value }]), options, disconnect: this.disconnect });
      }
    });
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });
  afterEach(() => vi.unstubAllGlobals());
  async function shelf() {
    const f = TestBed.createComponent(BookCarousel);
    f.componentRef.setInput('books', [book('a'), book('b')]);
    f.componentRef.setInput('label', 'Kệ');
    await f.whenStable();
    return { f, el: f.nativeElement as HTMLElement };
  }
  it('asks for no cover until the shelf is within 300px of the screen', async () => {
    const { f, el } = await shelf();
    expect(observers[0].options?.rootMargin).toBe('300px 0px');
    expect(el.querySelectorAll('img')).toHaveLength(0);
    expect(el.textContent).toContain('Sách a');
    expect(el.textContent).not.toContain('Chưa có ảnh bìa');
    observers[0].near(false);
    await f.whenStable();
    expect(el.querySelectorAll('img')).toHaveLength(0);
    observers[0].near(true);
    await f.whenStable();
    expect(el.querySelectorAll('img[loading=lazy]')).toHaveLength(2);
    expect(observers[0].disconnect).toHaveBeenCalled();
  });
  it('stops watching when the shelf goes away', async () => {
    const { f } = await shelf();
    f.destroy();
    expect(observers[0].disconnect).toHaveBeenCalled();
  });
  it('shows the covers at once where the browser cannot watch the scroll', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { el } = await shelf();
    expect(el.querySelectorAll('img')).toHaveLength(2);
  });
});
