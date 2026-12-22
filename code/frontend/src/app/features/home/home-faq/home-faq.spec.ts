import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  const toggles = (el: HTMLElement) => [...el.querySelectorAll<HTMLButtonElement>('.faq-item button')];
  const openStates = (el: HTMLElement) => toggles(el).map((b) => b.getAttribute('aria-expanded') === 'true');

  it('renders the intro apart from 9 questions with the first open', () => {
    const el = render().nativeElement as HTMLElement;
    expect(el.querySelector('.home-intro h2')?.textContent?.trim()).toBe(HOME_FAQ_TITLE);
    const section = el.querySelector('section#cau-hoi-thuong-gap')!;
    expect(section.querySelector('h2')?.textContent?.trim()).toBe('Câu hỏi thường gặp');
    expect(section.querySelector('h2')?.getAttribute('tabindex')).toBe('-1');
    const items = [...section.querySelectorAll('.faq-item')];
    expect(items.length).toBe(9);
    expect(openStates(el)).toEqual([true, false, false, false, false, false, false, false, false]);
    expect(items[4].querySelector('button')?.textContent?.trim()).toBe('Phí vận chuyển tính thế nào?');
    expect(items[4].querySelectorAll('table tbody tr').length).toBe(4);
    expect(items[2].querySelectorAll('li').length).toBe(4);
  });

  it('keeps at most one question open and lets the open one close', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    toggles(el)[3].click();
    fixture.detectChanges();
    expect(openStates(el).indexOf(true)).toBe(3);
    expect(openStates(el).filter(Boolean).length).toBe(1);
    toggles(el)[3].click();
    fixture.detectChanges();
    expect(openStates(el).some(Boolean)).toBe(false);
  });

  it('brings the opened question back into view only once its panel has settled', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    const button = toggles(el)[5];
    const scrollIntoView = vi.fn();
    button.scrollIntoView = scrollIntoView;
    const settle = (index: number, propertyName: string) =>
      el.querySelector('#faq-a-' + index)!.dispatchEvent(Object.assign(new Event('transitionend'), { propertyName }));
    button.click();
    fixture.detectChanges();
    settle(0, 'grid-template-rows');
    settle(5, 'opacity');
    expect(scrollIntoView).not.toHaveBeenCalled();
    settle(5, 'grid-template-rows');
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'nearest' });
  });

  it('links each question to its answer panel', () => {
    const el = render().nativeElement as HTMLElement;
    for (const button of toggles(el)) {
      const panel = el.querySelector('#' + button.getAttribute('aria-controls'));
      expect(panel?.getAttribute('aria-labelledby')).toBe(button.id);
    }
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
