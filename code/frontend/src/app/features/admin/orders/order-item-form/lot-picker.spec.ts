import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { LotPicker } from './lot-picker';
import { OrderApi } from '../order-api';
import { LotRow } from '../order-models';

const refused = (error: object, status = 409) => throwError(() => new HttpErrorResponse({ status, error }));
function setup(lots: string[] | null = ['T7 - 2026', 'Lô Mỹ 11', 'sunhi'], value = '') {
  const api = {
    createLot: vi.fn((name: string, _confirm: boolean): Observable<LotRow> => of({ id: '9', name, books: 0, lastUsedAt: null })),
  };
  TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: api }] });
  const f = TestBed.createComponent(LotPicker);
  f.componentRef.setInput('value', value);
  f.componentRef.setInput('lots', lots);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const box = el.querySelector<HTMLInputElement>('input[name=lot]')!;
  const created = vi.fn();
  const changed = vi.fn();
  f.componentInstance.created.subscribe(created);
  f.componentInstance.valueChange.subscribe((v) => {
    changed(v);
    f.componentRef.setInput('value', v);
  });
  const act = (go: () => void) => {
    go();
    f.detectChanges();
  };
  const option = (text: string) => Array.from(el.querySelectorAll<HTMLElement>('[role=option]')).find((o) => o.textContent!.includes(text))!;
  return {
    api, box, created, changed, option,
    rows: () => Array.from(el.querySelectorAll('[role=option]'), (o) => o.textContent!.trim()),
    text: () => el.textContent!.replace(/\s+/g, ' '),
    focus: () => act(() => box.dispatchEvent(new Event('click'))),
    blur: () => act(() => box.dispatchEvent(new Event('blur'))),
    type: (text: string) =>
      act(() => {
        box.value = text;
        box.dispatchEvent(new Event('input'));
      }),
    pick: (text: string) => act(() => option(text).click()),
    press: (text: string) =>
      act(() => Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.includes(text))!.click()),
    key(key: string, init: KeyboardEventInit = {}) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      const stop = vi.spyOn(e, 'stopPropagation');
      act(() => box.dispatchEvent(e));
      return { prevented: e.defaultPrevented, stopped: stop.mock.calls.length > 0 };
    },
  };
}
describe('LotPicker', () => {
  it('lists every lot on focus and filters without accents', () => {
    const t = setup(undefined, 'sunhi');
    t.focus();
    expect(t.rows()).toEqual(['T7 - 2026', 'Lô Mỹ 11', 'sunhi']);
    t.type('my');
    expect(t.rows()).toEqual(['Lô Mỹ 11', '+ Tạo lô mới "my"']);
    t.type('2026 t7');
    expect(t.rows()[0]).toBe('T7 - 2026');
    t.pick('T7 - 2026');
    expect(t.changed).toHaveBeenLastCalledWith('T7 - 2026');
    expect(t.rows()).toEqual([]);
  });
  it('picks with arrows and Enter, and Escape closes the list before the dialog', () => {
    const t = setup();
    t.focus();
    expect(t.key('Enter').prevented).toBe(false);
    t.focus();
    t.key('ArrowDown');
    t.key('ArrowDown');
    expect(t.box.getAttribute('aria-activedescendant')).toBe(t.option('Lô Mỹ 11').id);
    expect(t.key('Enter', { isComposing: true }).prevented).toBe(false);
    expect(t.key('Enter').prevented).toBe(true);
    expect(t.changed).toHaveBeenCalledExactlyOnceWith('Lô Mỹ 11');
    t.focus();
    expect(t.key('Escape')).toEqual({ prevented: true, stopped: true });
    expect(t.key('Escape')).toEqual({ prevented: false, stopped: false });
  });
  it('offers to create a name that is not listed', () => {
    const t = setup();
    t.type(' T9 ');
    t.pick('+ Tạo lô mới "T9"');
    expect(t.api.createLot.mock.calls).toEqual([['T9', false]]);
    expect(t.created).toHaveBeenCalledExactlyOnceWith('T9');
    expect(t.changed).toHaveBeenLastCalledWith('T9');
  });
  it('asks before creating a nearly identical lot', () => {
    const t = setup();
    t.api.createLot.mockReturnValueOnce(refused({ error: 'lot_similar', similar: 'T7 - 2026' }));
    t.type('T7- 2026');
    t.pick('+ Tạo lô mới');
    expect(t.text()).toContain('Đã có T7 - 2026, dùng lô này?');
    expect(t.created).not.toHaveBeenCalled();
    t.press('Vẫn tạo lô mới');
    expect(t.api.createLot).toHaveBeenLastCalledWith('T7- 2026', true);
    expect(t.created).toHaveBeenCalledExactlyOnceWith('T7- 2026');
    expect(t.text()).not.toContain('dùng lô này?');
  });
  it('uses the lot that is already there', () => {
    const t = setup();
    t.api.createLot.mockReturnValueOnce(refused({ error: 'lot_similar', similar: 'T7 - 2026' }));
    t.type('T7- 2026');
    t.pick('+ Tạo lô mới');
    t.press('Dùng T7 - 2026');
    expect(t.changed).toHaveBeenLastCalledWith('T7 - 2026');
    expect(t.created).toHaveBeenCalledExactlyOnceWith('T7 - 2026');
    expect(t.api.createLot).toHaveBeenCalledTimes(1);
  });
  it('never offers to create a name that only differs in case or spaces', () => {
    const t = setup();
    t.type('lô  MỸ 11');
    expect(t.rows()).toEqual(['Lô Mỹ 11']);
    t.blur();
    expect(t.text()).not.toContain('Chọn lô có sẵn');
  });
  it('says an unlisted name cannot be used once the box is left', () => {
    const t = setup();
    t.type('Lô lạ');
    expect(t.text()).not.toContain('Chọn lô có sẵn');
    t.blur();
    expect(t.text()).toContain('Chọn lô có sẵn hoặc bấm Tạo lô mới');
    expect(t.box.getAttribute('aria-invalid')).toBe('true');
  });
  it('says at once that a prefilled lot is no longer on the list', () => {
    const t = setup(undefined, 'T7- 2026');
    expect(t.text()).toContain('Chọn lô có sẵn hoặc bấm Tạo lô mới');
  });
  it('keeps the typed name and shows the error when creating fails', () => {
    const t = setup();
    t.api.createLot.mockReturnValueOnce(refused({}, 503));
    t.type('T9');
    t.pick('+ Tạo lô mới');
    expect(t.box.value).toBe('T9');
    expect(t.text()).toContain('Chưa tạo được lô. Thử lại.');
    t.pick('+ Tạo lô mới');
    expect(t.created).toHaveBeenCalledOnce();
  });
  it('creates once however often it is pressed', () => {
    const t = setup();
    const reply = new Subject<LotRow>();
    t.api.createLot.mockReturnValueOnce(reply);
    t.type('T9');
    const row = t.option('+ Tạo lô mới');
    row.click();
    row.click();
    expect(t.api.createLot).toHaveBeenCalledOnce();
  });
  it('drops the question when another name is typed', () => {
    const t = setup();
    t.api.createLot.mockReturnValueOnce(refused({ error: 'lot_similar', similar: 'T7 - 2026' }));
    t.type('T7- 2026');
    t.pick('+ Tạo lô mới');
    t.type('sunhi');
    expect(t.text()).not.toContain('dùng lô này?');
  });
  it('has nothing to offer and no complaint when the list did not load', () => {
    const t = setup(null);
    t.type('T9');
    t.blur();
    expect(t.rows()).toEqual([]);
    expect(t.text()).not.toContain('Chọn lô có sẵn');
  });
});
