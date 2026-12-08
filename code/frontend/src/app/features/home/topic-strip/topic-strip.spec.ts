import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { TopicSummary } from '../../catalogue/public.models';
import { TopicStrip } from './topic-strip';

function makeTopic(i: number): TopicSummary {
  return {
    id: String(i),
    slug: `chu-de-${i}`,
    name: `Chủ đề ${i}`,
    description: null,
    bookCount: i,
    cover: { role: 'FRONT', alt: `Bìa ${i}`, contentPath: `/api/v1/books/b-${i}/media/FRONT` },
  };
}

describe('TopicStrip', () => {
  it('hides section when topics list is empty', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(TopicStrip);
    f.componentRef.setInput('topics', []);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.topic-strip-section')).toBeNull();
  });

  it('renders title "Khám phá sách theo chủ đề", centered bold names, and hides scroll arrows for <= 8 topics', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(TopicStrip);
    f.componentRef.setInput('topics', Array.from({ length: 8 }, (_, i) => makeTopic(i + 1)));
    f.detectChanges();

    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Khám phá sách theo chủ đề');
    const tiles = el.querySelectorAll<HTMLAnchorElement>('.topic-tile');
    expect(tiles).toHaveLength(8);
    expect(tiles[0].getAttribute('href')).toBe('/chu-de/chu-de-1');
    const nameEl = tiles[0].querySelector('.topic-name') as HTMLElement;
    expect(nameEl.textContent?.trim()).toBe('Chủ đề 1');
    expect(getComputedStyle(nameEl).textAlign).toBe('center');
    expect(getComputedStyle(nameEl).fontWeight).toBe('700');
    expect(el.querySelector('.topic-nav')).toBeNull();
  });

  it('shows horizontal scroll arrows when there are more than 8 topics', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(TopicStrip);
    f.componentRef.setInput('topics', Array.from({ length: 10 }, (_, i) => makeTopic(i + 1)));
    f.detectChanges();

    const el = f.nativeElement as HTMLElement;
    const prev = el.querySelector<HTMLButtonElement>('.topic-nav.prev');
    const next = el.querySelector<HTMLButtonElement>('.topic-nav.next');
    expect(prev).toBeTruthy();
    expect(next).toBeTruthy();
    expect(prev!.disabled).toBe(true);
    expect(next!.disabled).toBe(false);

    next!.click();
    f.detectChanges();
    expect(prev!.disabled).toBe(false);
  });
});
