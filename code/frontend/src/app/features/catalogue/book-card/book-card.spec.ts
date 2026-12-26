import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookCard } from './book-card';
import { testBook } from '../../admin/books/book-test-fixture';
import { PublicBook } from '../public.models';
const book:PublicBook={...testBook(),conditionGrade:null,conditionNote:null,title:'Book',categoryCode:'BOARD_BOOK',salePriceVnd:null,saleEndsAt:null,variants:[]};
describe('book card feature',()=>{
  it('shows only the first feature outside the decorative hidden cover link',()=>{
    TestBed.configureTestingModule({providers:[provideRouter([])]});
    const f=TestBed.createComponent(BookCard);f.componentRef.setInput('book',{...book,features:[{code:'SOUND',label:'Âm thanh'},{code:'FLAP',label:'Lật mở'}]});f.detectChanges();
    const tag=f.nativeElement.querySelector('.feature-tag') as HTMLElement;
    expect(tag?.textContent).toContain('Âm thanh');expect(f.nativeElement.textContent).not.toContain('Lật mở');
    expect(tag.closest('[aria-hidden="true"]')).toBeNull();
    f.componentRef.setInput('book',book);f.detectChanges();expect(f.nativeElement.querySelector('.feature-tag')).toBeNull();
  });
});

it('shows a fixed cover placeholder when FRONT is missing or fails to load', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(BookCard);
  const back = { role: 'BACK', alt: null, contentPath: '/back' };
  fixture.componentRef.setInput('book', { ...book, media: [back] });
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.cover-placeholder')).not.toBeNull();
  fixture.componentRef.setInput('book', { ...book, media: [back, { ...back, role: 'FRONT', contentPath: '/front' }] });
  fixture.detectChanges();
  fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.cover-placeholder')).not.toBeNull();
  expect(fixture.nativeElement.querySelector('img')).toBeNull();
});

it('shows the book code by default and hides it when showCode is off', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(BookCard);
  fixture.componentRef.setInput('book', book);
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.book-code')?.textContent).toBe(book.bookCode);
  fixture.componentRef.setInput('showCode', false);
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.book-code')).toBeNull();
});

it('never tells customers whether a book is in stock', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(BookCard);
  for (const availability of ['AVAILABLE', 'SOLD'] as const) {
    fixture.componentRef.setInput('book', { ...book, availability });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toMatch(/còn hàng|hết hàng/i);
  }
});

it('loads the cover lazily unless the card is in the first row', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(BookCard);
  fixture.componentRef.setInput('book', { ...book, media: [{ role: 'FRONT', alt: null, contentPath: '/front' }] });
  fixture.detectChanges();
  const img = () => fixture.nativeElement.querySelector('img') as HTMLImageElement;
  expect(img().getAttribute('loading')).toBe('lazy');
  expect(img().hasAttribute('fetchpriority')).toBe(false);
  fixture.componentRef.setInput('priority', true);
  fixture.detectChanges();
  expect(img().getAttribute('loading')).toBe('eager');
  expect(img().getAttribute('fetchpriority')).toBe('high');
});
