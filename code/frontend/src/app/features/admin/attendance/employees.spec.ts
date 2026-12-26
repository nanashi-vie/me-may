import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AttendanceApi, Employee } from './attendance-api';
import { Employees } from './employees';
import { Toast } from '../../../shared/toast/toast';

const an: Employee = {
  id: 7, code: 'EMP-007', fullName: 'Nguyễn An', phone: null, startedOn: null, active: true, version: 0, openShiftStartedAt: null,
};

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
afterEach(() => vi.useRealTimers());

async function render(api: Partial<AttendanceApi>) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AttendanceApi, useValue: { ownerPin: async () => ({ set: true, unlocked: false }), ...api } }],
  });
  const fixture = TestBed.createComponent(Employees);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const settle = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  const button = (text: string, scope: ParentNode = root) =>
    [...scope.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent?.trim() === text);
  const type = (selector: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  return { fixture, root, settle, button, type };
}

it('opens the create form on request; the name opens punch for active and the profile for inactive employees', async () => {
  const inactive = { ...an, id: 8, code: 'EMP-008', fullName: 'Trần Bình', active: false };
  const { root, settle, button } = await render({ employees: async () => [an, inactive] });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  expect(root.querySelector('form.profile-form')).toBeNull();
  root.querySelector<HTMLButtonElement>('[aria-controls="employee-profile-panel"]')?.click();
  await settle();
  expect(root.querySelector('form input[name="fullName"]')).not.toBeNull();
  button('Hủy', root.querySelector('form.profile-form')!)?.click();
  await settle();
  expect(root.querySelector('form.profile-form')).toBeNull();

  const triggers = root.querySelectorAll<HTMLButtonElement>('.employee-trigger');
  triggers[0].click();
  await settle();
  expect(navigate).toHaveBeenCalledWith(['/admin/nhan-vien', 7, 'cham-cong']);
  expect(root.querySelector('form.profile-form')).toBeNull();

  triggers[1].click();
  await settle();
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(root.querySelector<HTMLInputElement>('input[name="fullName"]')?.value).toBe('Trần Bình');
});

it('opens a two-item menu only from the ⋮ button', async () => {
  const { root, settle } = await render({ employees: async () => [an] });
  const row = root.querySelector<HTMLElement>('.employee-row')!;
  row.dispatchEvent(new MouseEvent('mouseenter'));
  await settle();
  expect(root.querySelector('[role="menu"]')).toBeNull();

  const more = root.querySelector<HTMLButtonElement>('[aria-label="Thao tác cho Nguyễn An"]')!;
  more.click();
  await settle();
  expect(more.getAttribute('aria-expanded')).toBe('true');
  expect([...root.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent?.trim()))
    .toEqual(['Thông tin hồ sơ', 'Xóa hồ sơ']);
  expect(root.querySelector('a[href$="/lich"]')).toBeNull();
  more.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await settle();
  expect(root.querySelector('[role="menu"]')).toBeNull();
});

it('shows the open shift and flags it for review from 20:30 of its start day', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T10:00:00+07:00'));
  const working = { ...an, openShiftStartedAt: '2026-12-07T01:35:00Z' };
  const stale = { ...an, id: 8, fullName: 'Trần Bình', openShiftStartedAt: '2026-12-06T01:35:00Z' };
  const idle = { ...an, id: 9, fullName: 'Lê Chi' };
  const { root } = await render({ employees: async () => [working, stale, idle] });
  const rows = [...root.querySelectorAll('.employee-row')];
  expect(rows[0].querySelector('.shift-status')?.textContent?.trim()).toBe('Đang làm từ 08:35');
  expect(rows[1].querySelector('.shift-status')?.textContent?.trim()).toBe('Cần kiểm tra · từ 08:35');
  expect(rows[1].querySelector('.shift-status')?.classList).toContain('warning');
  expect(rows[2].querySelector('.shift-status')).toBeNull();
});

it('sends the owner PIN with a profile edit', async () => {
  const edit = vi.fn(async (_id: number, input: object) => ({ ...an, ...input, version: 1 }));
  const { root, settle, button, type } = await render({ employees: async () => [an], edit: edit as never });
  root.querySelector<HTMLButtonElement>('[aria-label="Thao tác cho Nguyễn An"]')?.click();
  await settle();
  button('Thông tin hồ sơ')?.click();
  await settle();
  type('input[name="fullName"]', 'Nguyễn Văn An');
  type('input[name="ownerPin"]', '135790');
  await settle();
  button('Lưu hồ sơ')?.click();
  await settle();
  expect(edit).toHaveBeenCalledWith(7, {
    fullName: 'Nguyễn Văn An', phone: null, startedOn: null, active: true, version: 0, ownerPin: '135790',
  });
  expect(TestBed.inject(Toast).message()).toBe('Đã lưu hồ sơ Nguyễn Văn An.');
  expect(root.querySelector<HTMLInputElement>('input[name="ownerPin"]')?.value).toBe('');
});

it('leaves no PIN in the form after a save that failed', async () => {
  const edit = vi.fn().mockRejectedValue(new HttpErrorResponse({ status: 0 }));
  const { root, settle, button, type } = await render({ employees: async () => [an], edit: edit as never });
  root.querySelector<HTMLButtonElement>('[aria-label="Thao tác cho Nguyễn An"]')?.click();
  await settle();
  button('Thông tin hồ sơ')?.click();
  await settle();
  type('input[name="fullName"]', 'Nguyễn Văn An');
  type('input[name="ownerPin"]', '135790');
  await settle();
  button('Lưu hồ sơ')?.click();
  await settle();
  expect(edit).toHaveBeenCalledTimes(1);
  expect(root.querySelector<HTMLInputElement>('input[name="ownerPin"]')?.value).toBe('');
  expect(root.querySelector<HTMLInputElement>('input[name="fullName"]')?.value).toBe('Nguyễn Văn An');
});

it('deletes from a confirmation dialog that asks for the owner PIN and keeps errors inside it', async () => {
  const binh = { ...an, id: 8, code: 'EMP-008', fullName: 'Trần Bình' };
  const remove = vi.fn()
    .mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error: { error: 'open_shift' } }))
    .mockResolvedValueOnce(undefined);
  const { root, settle, button, type } = await render({ employees: async () => [an, binh], remove });
  root.querySelector<HTMLButtonElement>('[aria-label="Thao tác cho Nguyễn An"]')?.click();
  await settle();
  button('Xóa hồ sơ')?.click();
  await settle();
  const dialog = root.querySelector<HTMLDialogElement>('dialog.delete-dialog')!;
  expect(dialog.open).toBe(true);
  expect(dialog.textContent).toContain('Nguyễn An');

  button('Hủy', dialog)?.click();
  await settle();
  expect(dialog.open).toBe(false);
  expect(remove).not.toHaveBeenCalled();

  root.querySelector<HTMLButtonElement>('[aria-label="Thao tác cho Nguyễn An"]')?.click();
  await settle();
  button('Xóa hồ sơ', root.querySelector('[role="menu"]')!)?.click();
  await settle();
  type('dialog input[name="deleteOwnerPin"]', '135790');
  await settle();
  button('Xóa hồ sơ', dialog)?.click();
  await settle();
  expect(remove).toHaveBeenLastCalledWith(7, '135790');
  expect(dialog.open).toBe(true);
  expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('Kết thúc ca trước khi xóa');
  expect(root.querySelector<HTMLInputElement>('dialog input[name="deleteOwnerPin"]')?.value).toBe('');

  type('dialog input[name="deleteOwnerPin"]', '135790');
  await settle();
  button('Xóa hồ sơ', dialog)?.click();
  await settle();
  expect(dialog.open).toBe(false);
  expect(TestBed.inject(Toast).message()).toBe('Đã xóa hồ sơ Nguyễn An.');
  expect([...root.querySelectorAll('.employee-trigger strong')].map((el) => el.textContent)).toEqual(['Trần Bình']);
});

it('resets a PIN with the old PIN, or with the owner PIN through "Quên PIN cũ? Dùng PIN chủ"', async () => {
  const reset = vi.fn(async () => undefined);
  const { root, settle, button, type } = await render({ employees: async () => [an], reset });
  const openReset = async () => {
    root.querySelector<HTMLButtonElement>('[aria-label="Thao tác cho Nguyễn An"]')?.click();
    await settle();
    button('Thông tin hồ sơ')?.click();
    await settle();
    button('Đặt lại PIN')?.click();
    await settle();
  };

  await openReset();
  expect(root.querySelector('input[name="ownerPin"]')).toBeNull();
  type('input[name="newPin"]', '222222');
  type('input[name="oldPin"]', '111111');
  await settle();
  button('Đặt lại PIN', root.querySelector('form')!)?.click();
  await settle();
  expect(reset).toHaveBeenLastCalledWith(7, '222222', { oldPin: '111111' });
  expect(TestBed.inject(Toast).message()).toBe('Đã đặt lại PIN.');

  await openReset();
  button('Quên PIN cũ? Dùng PIN chủ')?.click();
  await settle();
  expect(root.querySelector('input[name="oldPin"]')).toBeNull();
  type('input[name="newPin"]', '333333');
  type('input[name="ownerPin"]', '135790');
  await settle();
  button('Đặt lại PIN', root.querySelector('form')!)?.click();
  await settle();
  expect(reset).toHaveBeenLastCalledWith(7, '333333', { ownerPin: '135790' });
});

it('uses text PIN inputs everywhere; the only password input is the account password', () => {
  const folder = 'src/app/features/admin/attendance';
  const inputs = readdirSync(folder).filter((name) => name.endsWith('.html'))
    .flatMap((name) => readFileSync(`${folder}/${name}`, 'utf8').match(/<input\b[^>]*>/g) ?? []);
  const passwords = inputs.filter((input) => /type="password"/.test(input));
  expect(passwords).toHaveLength(1);
  expect(passwords[0]).toContain('autocomplete="current-password"');
  const pins = inputs.filter((input) => /pin/i.test(input));
  expect(pins.length).toBeGreaterThanOrEqual(8);
  for (const pin of pins) {
    for (const attribute of ['type="text"', 'inputmode="numeric"', 'autocomplete="off"', 'pattern="[0-9]{6}"', 'maxlength="6"', 'class="pin-input"']) {
      expect(pin).toContain(attribute);
    }
  }
});
