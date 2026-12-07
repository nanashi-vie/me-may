import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { IdleTimer } from './idle-timer';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('fires after 300 s without activity and restarts on touch or input', () => {
  const onIdle = vi.fn();
  const timer = new IdleTimer(300_000, onIdle);
  timer.start();
  vi.advanceTimersByTime(299_000);
  expect(onIdle).not.toHaveBeenCalled();
  timer.touch();
  vi.advanceTimersByTime(299_000);
  expect(onIdle).not.toHaveBeenCalled();
  document.dispatchEvent(new Event('keydown'));
  vi.advanceTimersByTime(299_000);
  document.dispatchEvent(new Event('pointerdown'));
  vi.advanceTimersByTime(299_000);
  expect(onIdle).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1_000);
  expect(onIdle).toHaveBeenCalledTimes(1);
});

it('stops listening once stopped', () => {
  const onIdle = vi.fn();
  const timer = new IdleTimer(300_000, onIdle);
  timer.start();
  timer.stop();
  document.dispatchEvent(new Event('keydown'));
  vi.advanceTimersByTime(600_000);
  expect(onIdle).not.toHaveBeenCalled();
});

it('reports document activity only while running', () => {
  const onActivity = vi.fn();
  const timer = new IdleTimer(300_000, vi.fn(), onActivity);
  timer.start();
  timer.touch();
  expect(onActivity).not.toHaveBeenCalled();
  document.dispatchEvent(new Event('pointerdown'));
  document.dispatchEvent(new Event('keydown'));
  expect(onActivity).toHaveBeenCalledTimes(2);
  timer.stop();
  document.dispatchEvent(new Event('keydown'));
  expect(onActivity).toHaveBeenCalledTimes(2);
});
