import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { afterEach, describe, expect, it } from 'vitest';
import { HomeFaq } from './home-faq';
import { HOME_FAQ, HOME_FAQ_TITLE } from './faq-content';

describe('HomeFaq', () => {
  const scripts = () => document.head.querySelectorAll('script[type="application/ld+json"][data-faq]');
  afterEach(() => scripts().forEach((s) => s.remove()));

  function render() {
    const fixture = TestBed.createComponent(HomeFaq);
    fixture.detectChanges();
    return fixture;
  }

  it('renders intro and 9 questions with the first open', () => {
    const el = render().nativeElement as HTMLElement;
    const section = el.querySelector('section#cau-hoi-thuong-gap')!;
    expect(section).toBeTruthy();
    expect(section.querySelector('h2')?.textContent?.trim()).toBe(HOME_FAQ_TITLE);
    expect(section.querySelector('h2')?.getAttribute('tabindex')).toBe('-1');
    const details = [...section.querySelectorAll('details')];
    expect(details.length).toBe(9);
    expect(details.map((d) => d.open)).toEqual([true, false, false, false, false, false, false, false, false]);
    expect(details[4].querySelector('summary')?.textContent?.trim()).toBe('Phí vận chuyển tính thế nào?');
    expect(details[4].querySelectorAll('table tbody tr').length).toBe(4);
    expect(details[2].querySelectorAll('li').length).toBe(4);
  });

  it('adds one FAQPage JSON-LD to head and removes it on destroy', () => {
    const first = render();
    const second = render();
    expect(scripts().length).toBe(1);
    const data = JSON.parse(scripts()[0].textContent!);
    expect(data['@type']).toBe('FAQPage');
    expect(data.mainEntity.length).toBe(9);
    expect(data.mainEntity[0].name).toBe(HOME_FAQ[0].question);
    expect(data.mainEntity[0].acceptedAnswer['@type']).toBe('Answer');
    for (const q of data.mainEntity) expect(q.acceptedAnswer.text).not.toMatch(/<[a-z/]/i);
    expect(data.mainEntity[4].acceptedAnswer.text).toContain('Dưới 150.000đ: 25.000đ');
    expect(data.mainEntity[2].acceptedAnswer.text).toContain('Bấm Chuẩn bị nội dung hỏi mua.');
    second.destroy();
    first.destroy();
    expect(scripts().length).toBe(0);
    expect(TestBed.inject(DOCUMENT)).toBe(document);
  });
});
