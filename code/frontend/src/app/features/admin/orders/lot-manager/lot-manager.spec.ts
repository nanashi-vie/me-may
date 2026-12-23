import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { LotManager } from './lot-manager';
import { OrderApi } from '../order-api';
import { LotChange, LotRow } from '../order-models';

const lot = (id: string, name: string, books: number): LotRow => ({ id, name, books, lastUsedAt: null });
const refused = (error: string, status = 409, more = {}) =>
  throwError(() => new HttpErrorResponse({ status, error: { error, ...more } }));
async function setup() {
  const api = {
    lotRows: vi.fn((): Observable<LotRow[]> => of([lot('1', 'T7 - 2026', 128), lot('2', 'T7- 2026', 3), lot('3', 'Lô Mỹ', 0)])),
    createLot: vi.fn((name: string, _c?: boolean): Observable<LotRow> => of(lot('9', name, 0))),
    renameLot: vi.fn((_id: string, name: string, _c?: boolean): Observable<LotChange> => of({ from: 'T7- 2026', to: name, books: 3 })),
    deleteLot: vi.fn((_id: string, books: number, _into: string | null): Observable<LotChange> => of({ from: 'T7- 2026', to: 'T7 - 2026', books })),
  };
  TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: api }] });
  const f = TestBed.createComponent(LotManager);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const dialog = el.querySelector('dialog')!;
  dialog.showModal = vi.fn(() => dialog.setAttribute('open', ''));
  dialog.close = vi.fn(() => dialog.removeAttribute('open'));
  const changed = vi.fn();
  f.componentInstance.changed.subscribe(changed);
  f.componentInstance.open();
  f.detectChanges();
  const clean = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const row = (name: string) => Array.from(el.querySelectorAll('.lot')).find((r) => clean(r).startsWith(name))!;
  const button = (text: string, scope: Element = el) =>
    Array.from(scope.querySelectorAll('button')).find((b) => clean(b) === text) as HTMLButtonElement;
  return {
    f, api, el, dialog, changed, row, button,
    text: () => clean(el),
    names: () => Array.from(el.querySelectorAll('.lot strong'), clean),
    press(text: string, scope?: Element) {
      button(text, scope).click();
      f.detectChanges();
    },
    type(selector: string, value: string, event = 'input') {
      const box = el.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
      box.value = value;
      box.dispatchEvent(new Event(event));
      f.detectChanges();
    },
  };
}
describe('LotManager', () => {
  it('shows every lot with its copies and filters by name', async () => {
    const t = await setup();
    expect(t.dialog.showModal).toHaveBeenCalledOnce();
    expect(t.names()).toEqual(['T7 - 2026', 'T7- 2026', 'Lô Mỹ']);
    expect(t.row('T7 - 2026').textContent).toContain('128 cuốn');
    t.type('input[name=lot-search]', 'my');
    expect(t.names()).toEqual(['Lô Mỹ']);
    t.type('input[name=lot-search]', 'zzz');
    expect(t.text()).toContain('Không có lô nào khớp.');
  });
  it('deletes an empty lot after one confirmation', async () => {
    const t = await setup();
    t.api.deleteLot.mockReturnValue(of({ from: 'Lô Mỹ', to: null, books: 0 }));
    t.press('Xóa', t.row('Lô Mỹ'));
    expect(t.api.deleteLot).not.toHaveBeenCalled();
    expect(t.text()).toContain('Xóa lô "Lô Mỹ"? Lô này chưa có sách.');
    t.press('Xóa lô');
    expect(t.api.deleteLot.mock.calls).toEqual([['3', 0, null]]);
    expect(t.changed).toHaveBeenCalledExactlyOnceWith({ from: 'Lô Mỹ', to: null, books: 0 });
    expect(t.api.lotRows).toHaveBeenCalledTimes(2);
  });
  it('names both lots and the copies before merging', async () => {
    const t = await setup();
    t.press('Xóa', t.row('T7- 2026'));
    expect(t.button('Gộp và xóa').disabled).toBe(true);
    const options = Array.from(t.el.querySelectorAll('select[name=merge-into] option'), (o) => o.textContent!.trim());
    expect(options).toEqual(['Chọn lô đúng…', 'T7 - 2026', 'Lô Mỹ']);
    t.type('select[name=merge-into]', '1', 'change');
    expect(t.text()).toContain('Chuyển 3 cuốn từ "T7- 2026" sang "T7 - 2026"? Không hoàn tác được.');
    t.press('Gộp và xóa');
    expect(t.api.deleteLot.mock.calls).toEqual([['2', 3, '1']]);
    expect(t.changed).toHaveBeenCalledExactlyOnceWith({ from: 'T7- 2026', to: 'T7 - 2026', books: 3 });
    expect(t.text()).toContain('Đã chuyển 3 cuốn từ "T7- 2026" sang "T7 - 2026".');
  });
  it('asks again with the new count when it moved', async () => {
    const t = await setup();
    t.press('Xóa', t.row('T7- 2026'));
    t.type('select[name=merge-into]', '1', 'change');
    t.api.deleteLot.mockReturnValueOnce(refused('lot_changed'));
    t.api.lotRows.mockReturnValueOnce(of([lot('1', 'T7 - 2026', 128), lot('2', 'T7- 2026', 5)]));
    t.press('Gộp và xóa');
    expect(t.changed).not.toHaveBeenCalled();
    expect(t.text()).toContain('Số cuốn vừa thay đổi. Kiểm tra lại rồi xác nhận.');
    expect(t.text()).toContain('Chuyển 5 cuốn từ "T7- 2026" sang "T7 - 2026"?');
    t.press('Gộp và xóa');
    expect(t.api.deleteLot).toHaveBeenLastCalledWith('2', 5, '1');
  });
  it('reloads and explains when the lot is already gone', async () => {
    const t = await setup();
    t.press('Xóa', t.row('T7- 2026'));
    t.type('select[name=merge-into]', '1', 'change');
    t.api.deleteLot.mockReturnValueOnce(refused('lot_not_found', 404));
    t.api.lotRows.mockReturnValueOnce(of([lot('1', 'T7 - 2026', 131)]));
    t.press('Gộp và xóa');
    expect(t.text()).toContain('Lô này không còn. Danh sách đã tải lại.');
    expect(t.names()).toEqual(['T7 - 2026']);
    expect(t.button('Gộp và xóa')).toBeUndefined();
  });
  it('asks for another lot when only the lot to merge into is gone', async () => {
    const t = await setup();
    t.press('Xóa', t.row('T7- 2026'));
    t.type('select[name=merge-into]', '1', 'change');
    t.api.deleteLot.mockReturnValueOnce(refused('validation_error', 400, { fieldErrors: { mergeIntoId: ['Lô nhận sách không còn. Chọn lô khác.'] } }));
    t.api.lotRows.mockReturnValueOnce(of([lot('2', 'T7- 2026', 3), lot('3', 'Lô Mỹ', 0)]));
    t.press('Gộp và xóa');
    expect(t.text()).toContain('Lô nhận sách không còn. Chọn lô khác.');
    expect(t.names()).toEqual(['T7- 2026', 'Lô Mỹ']);
    expect(t.changed).not.toHaveBeenCalled();
    expect(t.button('Gộp và xóa').disabled).toBe(true);
    t.type('select[name=merge-into]', '3', 'change');
    t.press('Gộp và xóa');
    expect(t.api.deleteLot).toHaveBeenLastCalledWith('2', 3, '3');
  });
  it('renames a lot', async () => {
    const t = await setup();
    t.press('Đổi tên', t.row('T7- 2026'));
    expect(t.el.querySelector<HTMLInputElement>('input[name=lot-name]')!.value).toBe('T7- 2026');
    t.type('input[name=lot-name]', ' T9 ');
    t.press('Lưu tên');
    expect(t.api.renameLot.mock.calls).toEqual([['2', 'T9', false]]);
    expect(t.changed).toHaveBeenCalledExactlyOnceWith({ from: 'T7- 2026', to: 'T9', books: 3 });
  });
  it('points to merging when renaming to an existing lot', async () => {
    const t = await setup();
    t.press('Đổi tên', t.row('T7- 2026'));
    t.api.renameLot.mockReturnValueOnce(refused('lot_exists'));
    t.press('Lưu tên');
    expect(t.text()).toContain('Đã có lô này. Dùng Xóa để gộp hai lô.');
    expect(t.el.querySelector('input[name=lot-name]')).not.toBeNull();
  });
  it('asks before using a nearly identical name', async () => {
    const t = await setup();
    t.press('+ Tạo lô mới');
    t.type('input[name=lot-name]', 'T7-2026');
    t.api.createLot.mockReturnValueOnce(refused('lot_similar', 409, { similar: 'T7 - 2026' }));
    t.press('Tạo lô');
    expect(t.text()).toContain('Đã có T7 - 2026.');
    t.press('Vẫn dùng tên này');
    expect(t.api.createLot).toHaveBeenLastCalledWith('T7-2026', true);
    expect(t.changed).toHaveBeenCalledExactlyOnceWith(null);
  });
  it('sends one request however often the button is pressed', async () => {
    const t = await setup();
    t.api.deleteLot.mockReturnValue(new Subject<LotChange>());
    t.press('Xóa', t.row('Lô Mỹ'));
    const b = t.button('Xóa lô');
    b.click();
    b.click();
    expect(t.api.deleteLot).toHaveBeenCalledOnce();
  });
  it('keeps the choice and lets the owner retry when the answer is lost', async () => {
    const t = await setup();
    t.press('Xóa', t.row('T7- 2026'));
    t.type('select[name=merge-into]', '1', 'change');
    t.api.deleteLot.mockReturnValueOnce(refused('', 0));
    t.press('Gộp và xóa');
    expect(t.text()).toContain('Chưa rõ đã lưu hay chưa. Thử lại để kiểm tra.');
    expect(t.button('Gộp và xóa').disabled).toBe(false);
  });
  it('tells the page about a merge whose answer was lost once the retry finds the lot gone', async () => {
    const t = await setup();
    t.press('Xóa', t.row('T7- 2026'));
    t.type('select[name=merge-into]', '1', 'change');
    t.api.deleteLot.mockReturnValueOnce(refused('', 0)).mockReturnValueOnce(refused('lot_not_found', 404));
    t.press('Gộp và xóa');
    expect(t.changed).not.toHaveBeenCalled();
    t.press('Gộp và xóa');
    expect(t.changed).toHaveBeenCalledExactlyOnceWith({ from: 'T7- 2026', to: 'T7 - 2026', books: 3 });
  });
  it('names the old lot after a rename whose answer was lost', async () => {
    const t = await setup();
    t.press('Đổi tên', t.row('T7- 2026'));
    t.type('input[name=lot-name]', 'T9');
    t.api.renameLot.mockReturnValueOnce(refused('', 0)).mockReturnValueOnce(of({ from: 'T9', to: 'T9', books: 3 }));
    t.press('Lưu tên');
    t.press('Lưu tên');
    expect(t.changed).toHaveBeenCalledExactlyOnceWith({ from: 'T7- 2026', to: 'T9', books: 3 });
    expect(t.text()).toContain('Đã đổi "T7- 2026" thành "T9".');
  });
  it('keeps the keyboard inside the task when its buttons come and go', async () => {
    const t = await setup();
    document.body.appendChild(t.el);
    const press = (text: string, scope?: Element) => { t.button(text, scope).focus(); t.press(text, scope); };
    const focused = () => document.activeElement as HTMLElement;
    try {
      press('+ Tạo lô mới');
      expect(focused().getAttribute('name')).toBe('lot-name');
      press('Hủy');
      expect(focused()).toBe(t.button('+ Tạo lô mới'));
      press('Đổi tên', t.row('T7- 2026'));
      t.type('input[name=lot-name]', 'T7-2026');
      t.api.renameLot.mockReturnValueOnce(refused('lot_similar', 409, { similar: 'T7 - 2026' }));
      press('Lưu tên');
      expect(focused().getAttribute('name')).toBe('lot-name');
      press('Vẫn dùng tên này');
      expect(focused()).toBe(t.button('Đổi tên', t.row('T7- 2026')));
      press('Xóa', t.row('T7- 2026'));
      expect(focused().getAttribute('name')).toBe('merge-into');
      press('Hủy');
      press('Xóa', t.row('Lô Mỹ'));
      expect(focused()).toBe(t.button('Hủy'));
      press('Xóa lô'); // its row goes away
      expect(focused().getAttribute('name')).toBe('lot-search');
    } finally {
      t.el.remove();
    }
  });
  it('names the lot in the buttons of its row', async () => {
    const t = await setup();
    const names = Array.from(t.row('Lô Mỹ').querySelectorAll('button'), (b) => b.getAttribute('aria-label'));
    expect(names).toEqual(['Đổi tên Lô Mỹ', 'Xóa Lô Mỹ']);
  });
  it('says so when the list cannot be read', async () => {
    const t = await setup();
    t.api.lotRows.mockReturnValueOnce(refused('', 503));
    t.f.componentInstance.open();
    t.f.detectChanges();
    expect(t.text()).toContain('Chưa tải được danh sách lô.');
    t.press('Thử lại');
    expect(t.names()).toHaveLength(3);
  });
});
