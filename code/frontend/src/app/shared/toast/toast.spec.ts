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
  return { fixture, text };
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

it('replaces the text and restarts the timer on a second show', () => {
  const toast = TestBed.inject(Toast);
  const { text } = host();
  toast.show('Một');
  vi.advanceTimersByTime(3000);
  toast.show('Hai');
  expect(text()).toContain('Hai');
  vi.advanceTimersByTime(3000);
  expect(toast.message()).toBe('Hai');
  vi.advanceTimersByTime(2000);
  expect(toast.message()).toBeNull();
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

it('drops the action of the previous message', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, text } = host();
  toast.show('Một', { label: 'Hoàn tác', run: vi.fn() });
  toast.show('Hai');
  expect(text()).toContain('Hai');
  expect(fixture.nativeElement.querySelector('.toast-action')).toBeNull();
});

it('keeps a message shown by the action itself', () => {
  const toast = TestBed.inject(Toast);
  const { fixture, text } = host();
  toast.show('Một', { label: 'Hoàn tác', run: () => toast.show('Hai') });
  text();
  fixture.nativeElement.querySelector('.toast-action').click();
  expect(text()).toContain('Hai');
});
