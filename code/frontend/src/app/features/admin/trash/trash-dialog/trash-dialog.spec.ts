import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { TrashApi, TrashKind } from '../trash-api';
import { TrashDialog } from './trash-dialog';

const typePin = (scope: Element, value: string) => {
  const input = scope.querySelector<HTMLInputElement>('input[name="ownerPin"]')!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
};

describe('TrashDialog', () => {
  function setup(kind: TrashKind = 'customers') {
    const response = new Subject<void>();
    const change = vi.fn(() => response);
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: TrashApi, useValue: { change } }] });
    const f = TestBed.createComponent(TrashDialog);
    f.componentRef.setInput('kind', kind);
    f.detectChanges();
    const dialog = f.nativeElement.querySelector('dialog') as HTMLDialogElement;
    let focused: string | undefined;
    dialog.showModal = vi.fn(() => { const el = dialog.querySelector('[autofocus]'); focused = el?.getAttribute('name') ?? el?.textContent?.trim(); });
    dialog.close = vi.fn();
    const settled = vi.fn(), trashed = vi.fn();
    f.componentInstance.settled.subscribe(settled);
    f.componentInstance.trashed.subscribe(trashed);
    const button = (text: string) => Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent!.trim() === text);
    const open = () => { f.componentInstance.open({ id: '7', version: 2, code: 'KH-000007', name: 'Lan' }); f.detectChanges(); };
    const pin = (value = '246810') => typePin(dialog, value);
    return { f, pin, dialog, response, change, settled, trashed, button, open, focused: () => focused };
  }
  it('asks with name, code and deadline, focusing the owner PIN, before any request', () => {
    const t = setup();
    t.open();
    expect(t.focused()).toBe('ownerPin');
    expect(t.dialog.textContent).toContain('Lan (KH-000007)');
    expect(t.dialog.textContent).toContain('7 ngày');
    t.button('Hủy')!.click();
    expect(t.dialog.close).toHaveBeenCalledOnce();
    expect(t.change).not.toHaveBeenCalled();
  });
  it('only explains a record that cannot be deleted yet', () => {
    const t = setup('orders');
    t.f.componentInstance.open({ id: '7', version: 2, code: 'DH-000007', name: 'Lan', blocked: 'Synthetic reason' });
    t.f.detectChanges();
    expect(t.dialog.querySelector('h2')?.textContent).toContain('Chưa xóa được DH-000007');
    expect(t.dialog.textContent).toContain('Synthetic reason');
    expect(t.focused()).toBe('Đóng');
    expect(t.button('Chuyển vào Thùng rác')).toBeUndefined();
    t.f.componentInstance.confirm();
    expect(t.change).not.toHaveBeenCalled();
    t.button('Đóng')!.click();
    expect(t.dialog.close).toHaveBeenCalledOnce();
  });
  it('moves the record once and reports it', () => {
    const t = setup();
    t.open();
    t.pin();
    t.button('Chuyển vào Thùng rác')!.click();
    t.f.detectChanges();
    expect(t.button('Chuyển vào Thùng rác')!.disabled).toBe(true);
    expect(t.change).toHaveBeenCalledExactlyOnceWith('customers', '7', 2, true, '246810');
    t.response.next();
    expect(t.trashed).toHaveBeenCalledExactlyOnceWith('KH-000007');
    expect(t.dialog.close).toHaveBeenCalledOnce();
  });
  it.each([
    ['customers', 'customer_has_orders', 'đã có đơn'],
    ['customers', 'customer_not_archived', 'Lưu trữ'],
    ['orders', 'order_not_trashable', 'Nháp hoặc Đã hủy'],
    ['orders', 'order_has_payments', 'Nháp đã có giao dịch tiền'],
    ['orders', 'order_holds_money', 'hoàn tiền trước khi xóa'],
    ['orders', 'version_conflict', 'thay đổi ở nơi khác'],
  ] as [TrashKind, string, string][])('%s: explains %s and asks the list to reload', (kind, error, text) => {
    const t = setup(kind);
    t.open();
    t.pin();
    t.button('Chuyển vào Thùng rác')!.click();
    t.response.error(new HttpErrorResponse({ status: 409, error: { error } }));
    t.f.detectChanges();
    expect(t.dialog.querySelector('[role="alert"]')?.textContent).toContain(text);
    expect(t.button('Chuyển vào Thùng rác')).toBeUndefined();
    expect(t.settled).toHaveBeenCalledOnce();
    expect(t.trashed).not.toHaveBeenCalled();
    expect(t.dialog.close).not.toHaveBeenCalled();
  });
  it('asks for six digits before sending anything', () => {
    const t = setup();
    t.open();
    t.pin('12');
    t.button('Chuyển vào Thùng rác')!.click();
    t.f.detectChanges();
    expect(t.change).not.toHaveBeenCalled();
    expect(t.dialog.querySelector('[role="alert"]')?.textContent).toContain('6 chữ số');
  });
  it.each([
    [422, 'incorrect_pin', 'PIN không đúng'],
    [429, 'pin_locked', 'sau 5 phút'],
  ])('%s %s keeps the dialog open for another try', (status, error, text) => {
    const t = setup();
    t.open();
    t.pin('000000');
    t.button('Chuyển vào Thùng rác')!.click();
    t.response.error(new HttpErrorResponse({ status, error: { error } }));
    t.f.detectChanges();
    expect(t.dialog.querySelector('[role="alert"]')?.textContent).toContain(text);
    expect(t.dialog.querySelector<HTMLInputElement>('input[name="ownerPin"]')!.value).toBe('');
    expect(t.button('Chuyển vào Thùng rác')!.disabled).toBe(false);
    expect(t.settled).not.toHaveBeenCalled();
    expect(t.dialog.close).not.toHaveBeenCalled();
  });
  it('links to where the owner PIN is set when there is none', () => {
    const t = setup();
    t.open();
    t.pin();
    t.button('Chuyển vào Thùng rác')!.click();
    t.response.error(new HttpErrorResponse({ status: 423, error: { error: 'owner_pin_missing' } }));
    t.f.detectChanges();
    expect(t.dialog.querySelector('[role="alert"]')?.textContent).toContain('Chưa có PIN chủ tiệm');
    expect(t.dialog.querySelector('a')?.getAttribute('href')).toBe('/admin/nhan-vien');
  });
  it('forgets the typed PIN when the dialog closes', () => {
    const t = setup();
    t.open();
    t.pin();
    t.dialog.dispatchEvent(new Event('close'));
    t.f.detectChanges();
    t.open();
    expect(t.dialog.querySelector<HTMLInputElement>('input[name="ownerPin"]')!.value).toBe('');
  });
  it('does not claim an outcome when the response is lost', () => {
    const t = setup();
    t.open();
    t.pin();
    t.button('Chuyển vào Thùng rác')!.click();
    t.response.error(new HttpErrorResponse({ status: 0 }));
    t.f.detectChanges();
    expect(t.dialog.querySelector('[role="alert"]')?.textContent).toContain('Chưa xác nhận được');
    expect(t.settled).toHaveBeenCalledOnce();
  });
});
