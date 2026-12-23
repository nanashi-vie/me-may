import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TitleSuggest } from './title-suggest';
import { OrderApi } from '../order-api';
import { ManualTitle } from '../order-models';

const row = (over: Partial<ManualTitle> = {}): ManualTitle => ({
  title: 'Bé Học Chữ',
  unitPriceVnd: 45000,
  unitWeightGrams: 250,
  categoryCode: null,
  categoryName: null,
  lotLabel: 'Lô A',
  ...over,
});
function setup(reply: (q: string) => Observable<ManualTitle[]> = () => of([row(), row({ title: 'Hai', lotLabel: null })]), suggest = true) {
  const api = { manualTitles: vi.fn(reply) };
  TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: api }] });
  const f = TestBed.createComponent(TitleSuggest);
  f.componentRef.setInput('value', '');
  f.componentRef.setInput('suggest', suggest);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const box = el.querySelector<HTMLInputElement>('input[name=title]')!;
  const picked = vi.fn();
  const typed = vi.fn();
  f.componentInstance.picked.subscribe(picked);
  f.componentInstance.valueChange.subscribe((v) => {
    typed(v);
    f.componentRef.setInput('value', v);
  });
  return {
    api,
    box,
    picked,
    typed,
    rows: () => Array.from(el.querySelectorAll('[role=option]'), (o) => o.textContent!.replace(/\s+/g, ' ').trim()),
    option: (i: number) => el.querySelectorAll<HTMLElement>('[role=option]')[i],
    focus() {
      box.dispatchEvent(new Event('click'));
      f.detectChanges();
    },
    blur() {
      box.dispatchEvent(new Event('blur'));
      f.detectChanges();
    },
    type(text: string) {
      box.value = text;
      box.dispatchEvent(new Event('input'));
      f.detectChanges();
    },
    wait(ms: number) {
      vi.advanceTimersByTime(ms);
      f.detectChanges();
    },
    key(key: string, init: KeyboardEventInit = {}) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      const stop = vi.spyOn(e, 'stopPropagation');
      box.dispatchEvent(e);
      f.detectChanges();
      return { prevented: e.defaultPrevented, stopped: stop.mock.calls.length > 0 };
    },
    render: () => f.detectChanges(),
  };
}
describe('TitleSuggest', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it('shows recent titles on focus and filters 200 ms after typing', () => {
    const t = setup();
    expect(t.api.manualTitles).not.toHaveBeenCalled();
    t.focus();
    expect(t.api.manualTitles.mock.calls).toEqual([['']]);
    expect(t.rows()).toHaveLength(2);
    expect(t.box.getAttribute('aria-expanded')).toBe('true');
    t.type('be');
    t.wait(100);
    t.type('be ho');
    t.wait(199);
    expect(t.api.manualTitles).toHaveBeenCalledTimes(1);
    t.wait(1);
    expect(t.api.manualTitles.mock.calls).toEqual([[''], ['be ho']]);
    expect(t.typed).toHaveBeenLastCalledWith('be ho');
  });
  it('shows price, weight and lot of the last sale', () => {
    const t = setup(() => of([row(), row({ title: 'Hai', lotLabel: null }), row({ title: 'Ba', lotLabel: 'T11' })]));
    t.focus();
    expect(t.rows()).toEqual(['Bé Học Chữ 45.000đ · 250 g · Lô A', 'Hai 45.000đ · 250 g', 'Ba 45.000đ · 250 g · Lô T11']);
  });
  it('keeps the typed title on Enter until an arrow key picks a row', () => {
    const t = setup();
    t.focus();
    expect(t.box.hasAttribute('aria-activedescendant')).toBe(false);
    expect(t.key('Enter').prevented).toBe(false);
    expect(t.picked).not.toHaveBeenCalled();
    expect(t.key('ArrowDown').prevented).toBe(true);
    expect(t.box.getAttribute('aria-activedescendant')).toBeNull();
    t.key('ArrowDown');
    expect(t.box.getAttribute('aria-activedescendant')).toBe(t.option(0).id);
    expect(t.key('Enter', { isComposing: true }).prevented).toBe(false);
    expect(t.picked).not.toHaveBeenCalled();
    expect(t.key('Enter').prevented).toBe(true);
    expect(t.picked).toHaveBeenCalledExactlyOnceWith(row());
    expect(t.rows()).toEqual([]);
  });
  it('keeps the highlighted row in view while moving down a long list', () => {
    const many = Array.from({ length: 10 }, (_, i) => row({ title: 'Sách ' + i }));
    const t = setup(() => of(many));
    const seen: string[] = [];
    const scroll = vi.fn(function (this: HTMLElement) {
      seen.push(this.id);
    });
    (HTMLElement.prototype as any).scrollIntoView = scroll;
    t.focus();
    for (let i = 0; i < 8; i++) t.key('ArrowDown');
    expect(seen.at(-1)).toBe(t.option(7).id);
    expect(scroll).toHaveBeenLastCalledWith({ block: 'nearest' });
    delete (HTMLElement.prototype as any).scrollIntoView;
  });
  it('keeps the highlighted title when newer answers arrive', () => {
    const t = setup((q) => of(q ? [row({ title: 'Ba' }), row()] : [row(), row({ title: 'Hai' })]));
    t.focus();
    t.type('b');
    t.key('ArrowDown');
    expect(t.box.getAttribute('aria-activedescendant')).toBe(t.option(0).id);
    t.wait(200);
    expect(t.rows()[1]).toContain('Bé Học Chữ');
    expect(t.box.getAttribute('aria-activedescendant')).toBe(t.option(1).id);
  });
  it('stays on the same book when two books share a title', () => {
    const cheap = row({ unitPriceVnd: 30000, lotLabel: 'Lô B' });
    const t = setup((q) => of(q ? [cheap, row()] : [row(), cheap]));
    t.focus();
    t.type('b');
    t.key('ArrowDown');
    t.wait(200);
    expect(t.box.getAttribute('aria-activedescendant')).toBe(t.option(1).id);
    t.key('Enter');
    expect(t.picked).toHaveBeenCalledExactlyOnceWith(row());
  });
  it('highlights nothing when the highlighted book is gone and only its title is left', () => {
    const t = setup((q) => of(q ? [row({ unitPriceVnd: 30000 })] : [row()]));
    t.focus();
    t.type('b');
    t.key('ArrowDown');
    t.wait(200);
    expect(t.box.hasAttribute('aria-activedescendant')).toBe(false);
  });
  it('goes back to the typed title with the up arrow', () => {
    const t = setup();
    t.focus();
    t.key('ArrowDown');
    t.key('ArrowDown');
    t.key('ArrowDown');
    expect(t.box.getAttribute('aria-activedescendant')).toBe(t.option(1).id);
    t.key('ArrowUp');
    t.key('ArrowUp');
    t.key('ArrowUp');
    expect(t.box.hasAttribute('aria-activedescendant')).toBe(false);
  });
  it('picks a row with the mouse without losing the box', () => {
    const t = setup();
    t.focus();
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    t.option(1).dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    t.option(1).click();
    expect(t.picked).toHaveBeenCalledExactlyOnceWith(row({ title: 'Hai', lotLabel: null }));
  });
  it('closes the list on Escape before the dialog', () => {
    const t = setup();
    t.focus();
    expect(t.key('Escape')).toEqual({ prevented: true, stopped: true });
    expect(t.rows()).toEqual([]);
    expect(t.key('Escape')).toEqual({ prevented: false, stopped: false });
  });
  it('ignores a late answer after picking, typing on or leaving', () => {
    const late: Record<string, Subject<ManualTitle[]>> = {};
    const t = setup((q) => (q ? (late[q] = new Subject()) : of([row()])));
    t.focus();
    t.type('a');
    t.wait(200);
    t.type('ab');
    late['a'].next([row({ title: 'A' })]);
    t.render();
    expect(t.rows()).toEqual(['Bé Học Chữ 45.000đ · 250 g · Lô A']);
    t.wait(200);
    t.option(0).click();
    late['ab'].next([row({ title: 'AB' })]);
    t.render();
    expect(t.rows()).toEqual([]);
    t.type('abc');
    t.wait(200);
    t.blur();
    late['abc'].next([row({ title: 'ABC' })]);
    t.render();
    expect(t.rows()).toEqual([]);
  });
  it('stays a plain box when loading fails or suggestions are off', () => {
    let fail = true;
    const t = setup(() => (fail ? throwError(() => new Error('offline')) : of([row()])));
    t.focus();
    expect(t.rows()).toEqual([]);
    expect(t.key('Escape').prevented).toBe(false);
    fail = false;
    t.type('be');
    t.wait(200);
    expect(t.typed).toHaveBeenCalledWith('be');
    expect(t.rows()).toHaveLength(1);
    TestBed.resetTestingModule();
    const off = setup(undefined, false);
    off.focus();
    off.type('be');
    off.wait(500);
    expect(off.api.manualTitles).not.toHaveBeenCalled();
    expect(off.typed).toHaveBeenCalledWith('be');
    expect(off.box.hasAttribute('role')).toBe(false);
  });
});
