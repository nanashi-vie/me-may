import { TestBed } from '@angular/core/testing';
import { ChannelChip } from './channel-chip';

const chip = (type: 'TIKTOK' | 'THREADS' | 'ZALO' | 'FACEBOOK' | 'INSTAGRAM') => {
  const f = TestBed.createComponent(ChannelChip);
  f.componentRef.setInput('channel', { type, value: 'lan.doc' });
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  document.body.append(el);
  return { text: el.textContent!.trim(), style: getComputedStyle(el) };
};

describe('ChannelChip', () => {
  it.each([
    ['ZALO', 'Zalo', 'rgb(0, 104, 255)'],
    ['FACEBOOK', 'Facebook', 'rgb(8, 102, 255)'],
    ['TIKTOK', 'TikTok', 'rgb(0, 0, 0)'],
    ['THREADS', 'Threads', 'rgb(0, 0, 0)'],
  ] as const)('shows %s in the colour of the network', (type, name, background) => {
    const { text, style } = chip(type);
    expect(text).toBe(`${name} · lan.doc`);
    expect(style.backgroundColor).toBe(background);
    expect(style.color).toBe('rgb(255, 255, 255)');
  });

  it('shows Instagram in its purple to pink', () => {
    const { text, style } = chip('INSTAGRAM');
    expect(text).toBe('Instagram · lan.doc');
    expect(style.backgroundImage).toContain('linear-gradient');
    expect(style.color).toBe('rgb(255, 255, 255)');
  });
});
