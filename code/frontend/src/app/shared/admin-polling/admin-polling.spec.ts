import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { pollWhileActive } from './admin-polling';

const MIN = 60_000;
let visibility: DocumentVisibilityState;
let lastRead: number;
let skip: boolean;
const read = vi.fn(() => { lastRead = Date.now(); });
const beat = vi.fn();

const press = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
function show(state: DocumentVisibilityState) {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-23T12:00:00Z') });
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  lastRead = Date.now();
  skip = false;
  read.mockClear();
  beat.mockClear();
  TestBed.runInInjectionContext(() => pollWhileActive({ read, beat, skip: () => skip, lastRead: () => lastRead }));
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('reads every 60 seconds, and leaves the first read to its owner', () => {
  expect(read).not.toHaveBeenCalled();
  vi.advanceTimersByTime(3 * MIN);
  expect(read).toHaveBeenCalledTimes(3);
});

it('is quiet while the tab is hidden or the owner says so, but still beats', () => {
  show('hidden');
  vi.advanceTimersByTime(2 * MIN);
  expect(read).not.toHaveBeenCalled();
  expect(beat).toHaveBeenCalledTimes(2);
  visibility = 'visible';
  skip = true;
  vi.advanceTimersByTime(MIN);
  expect(read).not.toHaveBeenCalled();
  expect(beat).toHaveBeenCalledTimes(3);
});

it('stops after 10 minutes without a press, a key or the wheel, and reads at once on the next one', () => {
  vi.advanceTimersByTime(30 * MIN);
  expect(read).toHaveBeenCalledTimes(9);
  press();
  expect(read).toHaveBeenCalledTimes(10);
  vi.advanceTimersByTime(MIN);
  expect(read).toHaveBeenCalledTimes(11);
});

it('reads at once when the tab is shown again, unless it just did', () => {
  show('hidden');
  vi.advanceTimersByTime(5 * MIN);
  show('visible');
  expect(read).toHaveBeenCalledTimes(1);
  show('hidden');
  vi.advanceTimersByTime(3000);
  show('visible');
  expect(read).toHaveBeenCalledTimes(1);
});

it('leaves no timer or listener behind', () => {
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  TestBed.resetTestingModule();
  vi.advanceTimersByTime(30 * MIN);
  press();
  show('visible');
  expect(read).not.toHaveBeenCalled();
  expect(beat).not.toHaveBeenCalled();
});
