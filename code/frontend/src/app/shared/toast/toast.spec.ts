import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Toast, ToastHost } from './toast';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function host() {
  const fixture = TestBed.createComponent(ToastHost);
  fixture.detectChanges();
  const text = () => {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.toast')?.textContent ?? null;
  };
  const all = () => {
    fixture.detectChanges();
    return [...fixture.nativeElement.querySelectorAll('.toast-text')].map((e: Element) => e.textContent);
  };
  return { fixture, text, all };
}

it('shows the message then hides it after 5000 ms', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, text } = host();
  expect(text()).toBeNull();
  expect(fixture.nativeElement.getAttribute('role')).toBe('status');
  toast.show('Đã lưu.');
  expect(text()).toContain('Đã lưu.');
  expect(fixture.nativeElement.textContent).toContain('Đã lưu.');
  vi.advanceTimersByTime(4999);
  expect(toast.message()).toBe('Đã lưu.');
  vi.advanceTimersByTime(1);
  expect(toast.message()).toBeNull();
  expect(text()).toBeNull();
});

it('stacks messages, newest first, each with its own 5 s', () => {
  const toast = TestBed.inject(Toast);
  const { all } = host();
  toast.show('Một');
  vi.advanceTimersByTime(3000);
  toast.show('Hai');
  expect(all()).toEqual(['Hai', 'Một']);
  expect(toast.message()).toBe('Hai');
  vi.advanceTimersByTime(2000);
  expect(all()).toEqual(['Hai']);
  vi.advanceTimersByTime(3000);
  expect(all()).toEqual([]);
});

it('shows the same plain message once and starts its time again', () => {
  const toast = TestBed.inject(Toast);
  const { all } = host();
  toast.show('Đã lưu.');
  vi.advanceTimersByTime(3000);
  toast.show('Đã lưu.');
  expect(all()).toEqual(['Đã lưu.']);
  vi.advanceTimersByTime(4999);
  expect(all()).toEqual(['Đã lưu.']);
  vi.advanceTimersByTime(1);
  expect(all()).toEqual([]);
});

it('announces only the message that was added', () => {
  expect(host().fixture.nativeElement.getAttribute('aria-atomic')).toBe('false');
});

it('closes one message with its button, and all of them with dismiss()', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, all } = host();
  for (const text of ['Một', 'Hai', 'Ba']) toast.show(text);
  all();
  fixture.nativeElement.querySelectorAll('.toast-close')[1].click();
  expect(all()).toEqual(['Ba', 'Một']);
  toast.dismiss();
  expect(all()).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
});

it('hides immediately from the close button', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, text } = host();
  toast.show('Xong');
  text();
  fixture.nativeElement.querySelector('button[aria-label="Đóng thông báo"]').click();
  expect(text()).toBeNull();
});

it('runs the action once and hides', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, text } = host();
  const run = vi.fn();
  toast.show('Đã xong', { label: 'Hoàn tác', run });
  text();
  const button = fixture.nativeElement.querySelector('.toast-action') as HTMLButtonElement;
  expect(button.textContent!.trim()).toBe('Hoàn tác');
  button.click();
  expect(run).toHaveBeenCalledTimes(1);
  expect(text()).toBeNull();
});

it('keeps the action of every message, even with the same words', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, all } = host();
  const first = vi.fn(), second = vi.fn();
  toast.show('Xong', { label: 'Hoàn tác', run: first });
  toast.show('Xong', { label: 'Hoàn tác', run: second });
  all();
  const buttons = fixture.nativeElement.querySelectorAll('.toast-action');
  expect(buttons).toHaveLength(2);
  expect(buttons[1].getAttribute('aria-label')).toBe('Hoàn tác: Xong');
  buttons[1].click();
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).not.toHaveBeenCalled();
  expect(all()).toEqual(['Xong']);
});

it('keeps a message shown by the action itself', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, text } = host();
  toast.show('Một', { label: 'Hoàn tác', run: () => toast.show('Hai') });
  text();
  fixture.nativeElement.querySelector('.toast-action').click();
  expect(text()).toContain('Hai');
});

it('shows what is missing in red, longer than a success, and once', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, all } = host();
  toast.show('Đã lưu.');
  toast.error('Còn thiếu: Giá từ');
  toast.error('Còn thiếu: Giá từ');
  expect(all()).toEqual(['Còn thiếu: Giá từ', 'Đã lưu.']);
  const [missing, saved] = [...fixture.nativeElement.querySelectorAll('.toast')] as HTMLElement[];
  expect(missing.classList.contains('error')).toBe(true);
  expect(missing.querySelector('.toast-icon')!.textContent).toBe('!');
  expect(saved.classList.contains('error')).toBe(false);
  vi.advanceTimersByTime(5000);
  expect(all()).toEqual(['Còn thiếu: Giá từ']);
  vi.advanceTimersByTime(3000);
  expect(all()).toEqual([]);
});
