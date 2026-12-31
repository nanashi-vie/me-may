import { existsSync } from 'node:fs';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { TopicBanner } from './topic-banner';
import { TOPIC_COLOURS, topicScene } from './topic-scenes';

/** WCAG contrast of white text on a #rrggbb background. */
function whiteOn(colour: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(colour.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

function banner(inputs: Record<string, unknown>): HTMLElement {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const f = TestBed.createComponent(TopicBanner);
  for (const [name, value] of Object.entries(inputs)) f.componentRef.setInput(name, value);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('topicScene', () => {
  it.each(Object.keys(TOPIC_COLOURS))('has both pictures and a readable colour for %s', (slug) => {
    const scene = topicScene(slug);
    expect(existsSync(`public${scene.left}`)).toBe(true);
    expect(existsSync(`public${scene.right}`)).toBe(true);
    expect(whiteOn(scene.colour)).toBeGreaterThanOrEqual(6);
  });

  it('gives a topic without its own pictures the default ones', () => {
    const fallback = {
      colour: '#3d5f80',
      left: '/topic-scenes/default-left.svg',
      right: '/topic-scenes/default-right.svg',
    };
    expect(topicScene('chua-co')).toEqual(fallback);
    expect(topicScene('constructor')).toEqual(fallback);
  });
});

describe('TopicBanner', () => {
  it('links the name of a shelf to its topic, over the pictures of that topic', () => {
    const el = banner({ slug: 'khung-long', name: 'Khủng long', description: 'Thế giới tiền sử' });
    const link = el.querySelector<HTMLAnchorElement>('h2 a');
    expect(link?.textContent?.trim()).toBe('Khủng long');
    expect(link?.getAttribute('href')).toBe('/chu-de/khung-long');
    expect(el.querySelector('h1')).toBeNull();
    expect(el.querySelector('p')?.textContent?.trim()).toBe('Thế giới tiền sử');
    const pictures = [...el.querySelectorAll('img')];
    expect(pictures.map((i) => i.getAttribute('src'))).toEqual([
      '/topic-scenes/khung-long-left.svg',
      '/topic-scenes/khung-long-right.svg',
    ]);
    for (const i of pictures) {
      expect(i.getAttribute('alt')).toBe('');
      expect([i.getAttribute('width'), i.getAttribute('height')]).toEqual(['480', '206']);
      expect(i.getAttribute('loading')).toBe('lazy');
    }
  });

  it('is the only page title, without a link, at the top of a topic page', () => {
    const el = banner({ slug: 'khung-long', name: 'Khủng long', level: 1 });
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Khủng long');
    expect(el.querySelector('h2, a')).toBeNull();
    expect(el.querySelector('img')?.getAttribute('loading')).toBe('eager');
  });

  it.each([null, ''])('leaves no empty paragraph for a topic described as %j', (description) => {
    expect(banner({ slug: 'giang-sinh', name: 'Giáng Sinh', description }).querySelector('p')).toBeNull();
  });
});
