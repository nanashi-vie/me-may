import { TestBed } from '@angular/core/testing';
import { PUBLIC_SITE_ORIGIN } from '../features/catalogue/public-api';
import { PageMetadata } from './page-metadata';

describe('PageMetadata share tags', () => {
  const content = (selector: string) => document.head.querySelector('meta[' + selector + ']')?.getAttribute('content') ?? null;
  let meta: PageMetadata;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: PUBLIC_SITE_ORIGIN, useValue: 'https://memay.test' }] });
    meta = TestBed.inject(PageMetadata);
  });
  afterEach(() => meta.admin('x'));

  it('gives a page without its own photo the shop image', () => {
    meta.set('Trang', 'Mô tả', '/sach');
    expect(content('property="og:image"')).toBe('https://memay.test/og-default.jpg');
    expect(content('property="og:image:width"')).toBe('1200');
    expect(content('property="og:image:height"')).toBe('630');
    expect(content('name="twitter:card"')).toBe('summary_large_image');
    expect(content('property="og:site_name"')).toBe('Mẹ Mây');
    expect(content('property="og:locale"')).toBe('vi_VN');
  });

  it('keeps a page photo and drops the size of the shop image', () => {
    meta.set('Trang', 'Mô tả', '/');
    meta.set('Sách', 'Mô tả', '/sach/a', '/bia.jpg');
    expect(content('property="og:image"')).toBe('https://memay.test/bia.jpg');
    expect(content('property="og:image:width"')).toBeNull();
    expect(content('property="og:image:height"')).toBeNull();
    expect(content('name="twitter:card"')).toBe('summary');
  });

  it('removes every share tag from admin and error pages', () => {
    meta.set('Trang', 'Mô tả', '/');
    meta.admin('Quản trị');
    expect(document.head.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]').length).toBe(0);
  });
});
