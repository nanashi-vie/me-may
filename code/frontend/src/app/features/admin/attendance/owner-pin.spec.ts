import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { AttendanceApi } from './attendance-api';
import { OwnerPin } from './owner-pin';
import { Toast } from '../../../shared/toast/toast';

async function render(api: Partial<AttendanceApi>) {
  TestBed.configureTestingModule({ providers: [{ provide: AttendanceApi, useValue: api }] });
  const fixture = TestBed.createComponent(OwnerPin);
  const root: HTMLElement = fixture.nativeElement;
  const settle = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  await settle();
  const button = (text: string) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent?.trim() === text);
  const type = (name: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  return { root, settle, button, type };
}

it('shows "Chưa đặt" and sets the PIN with the account password, checking the repeat locally', async () => {
  const ownerPin = vi.fn(async () => ({ set: false, unlocked: false }));
  const setOwnerPin = vi.fn()
    .mockRejectedValueOnce(new HttpErrorResponse({ status: 422, error: { error: 'incorrect_password' } }))
    .mockResolvedValueOnce(undefined);
  const { root, settle, button, type } = await render({ ownerPin, setOwnerPin });
  expect(root.textContent).toContain('PIN chủ tiệm');
  expect(root.textContent).toContain('Chưa đặt');
  expect(root.querySelector('form')).toBeNull();

  button('Đặt PIN')?.click();
  await settle();
  const password = root.querySelector<HTMLInputElement>('input[name="password"]')!;
  expect(password.type).toBe('password');
  expect(password.getAttribute('autocomplete')).toBe('current-password');
  for (const name of ['pin', 'confirmPin']) {
    const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    expect(input.type).toBe('text');
    expect(input.classList).toContain('pin-input');
  }

  type('password', 'mat-khau');
  type('pin', '135790');
  type('confirmPin', '135791');
  await settle();
  button('Lưu PIN')?.click();
  await settle();
  expect(setOwnerPin).not.toHaveBeenCalled();
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('PIN nhập lại không khớp.');

  type('confirmPin', '135790');
  await settle();
  button('Lưu PIN')?.click();
  await settle();
  expect(setOwnerPin).toHaveBeenLastCalledWith('mat-khau', '135790');
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('Mật khẩu tài khoản không đúng.');
  for (const name of ['password', 'pin', 'confirmPin'])
    expect(root.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value).toBe('');

  type('password', 'mat-khau-dung');
  type('pin', '135790');
  type('confirmPin', '135790');
  await settle();
  button('Lưu PIN')?.click();
  await settle();
  expect(TestBed.inject(Toast).message()).toBe('Đã lưu PIN chủ tiệm.');
  expect(root.querySelector('form')).toBeNull();
  expect(root.textContent).toContain('Đã đặt');
  expect(button('Đổi PIN')).toBeDefined();
});

it('shows "Đã đặt" with a change button when the PIN exists', async () => {
  const { root, button } = await render({ ownerPin: async () => ({ set: true, unlocked: true }) });
  expect(root.textContent).toContain('Đã đặt');
  expect(button('Đổi PIN')).toBeDefined();
  expect(button('Đặt PIN')).toBeUndefined();
});
