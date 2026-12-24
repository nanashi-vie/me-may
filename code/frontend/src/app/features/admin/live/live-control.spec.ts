import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { AdminLiveStore } from './admin-live-store';
import { LiveApi } from './live-api';
import { LiveControl } from './live-control';
import { AdminLive } from './live-models';

/** The time of day on this computer, as the owner reads it. */
const at = (hour: number, minute: number) => new Date(2026, 11, 23, hour, minute).toISOString();
const off = (): AdminLive => ({
  live: false, serverNow: new Date().toISOString(), startsAt: null, endsAt: null, canExtend: false, clipId: null, clips: [],
  tiktok: 'UNKNOWN', autoStoppedAt: null,
});
const on = (endsAt = at(23, 2), canExtend = true): AdminLive => ({ ...off(), live: true, startsAt: at(20, 2), endsAt, canExtend });

let reads: Subject<AdminLive>[];
let writes: { name: string; reply: Subject<AdminLive> }[];

function setup(first: AdminLive | null, inputs: { rail?: boolean; bar?: boolean } = {}) {
  const fixture = TestBed.createComponent(LiveControl);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  const el = fixture.nativeElement as HTMLElement;
  document.body.append(el);
  fixture.detectChanges();
  if (first) reads[0].next(first);
  fixture.detectChanges();
  const button = (name: string) =>
    [...el.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === name) ?? null;
  const press = (name: string) => {
    const b = button(name)!;
    b.focus();
    b.click();
    fixture.detectChanges();
  };
  const reply = (state: AdminLive | HttpErrorResponse) => {
    const last = writes.at(-1)!.reply;
    if (state instanceof HttpErrorResponse) last.error(state);
    else last.next(state), last.complete();
    fixture.detectChanges();
  };
  const status = () => el.querySelector('[role=status]')!.textContent!.trim();
  return { fixture, el, button, press, reply, status };
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(at(20, 2)) });
  reads = [];
  writes = [];
  const write = (name: string) => () => {
    const answer = new Subject<AdminLive>();
    writes.push({ name, reply: answer });
    return answer;
  };
  TestBed.configureTestingModule({
    providers: [
      AdminLiveStore,
      { provide: AuthService, useValue: { user: signal({ id: 1, role: 'OWNER' }) } },
      {
        provide: LiveApi,
        useValue: {
          state: () => { const s = new Subject<AdminLive>(); reads.push(s); return s; },
          start: write('start'), extend: write('extend'), stop: write('stop'),
        },
      },
    ],
  });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
});

it('starts with one press', () => {
  const { button, press, reply, status } = setup(off());
  expect(status()).toBe('Chưa live');
  expect(button('Kết thúc')).toBeNull();
  press('Bắt đầu live');
  expect(writes.map((w) => w.name)).toEqual(['start']);
  expect(button('Bắt đầu live')!.disabled).toBe(true);
  reply(on());
  expect(status()).toBe('Đang live · tự tắt 23:02');
  expect(button('Bắt đầu live')).toBeNull();
  expect(button('Kết thúc')!.disabled).toBe(false);
  expect(button('+1 giờ')!.disabled).toBe(false);
});

it.each([
  ['LIVE', 'Đang live · theo TikTok'],
  ['NOT_SEEN', 'Đang live · chưa thấy trên TikTok'],
  ['UNKNOWN', 'Đang live · tự tắt 23:02'],
] as const)('says %s', (tiktok, words) => {
  const { status } = setup({ ...on(), tiktok });
  expect(status()).toBe(words);
});

it('stops quoting TikTok when its last answer is over 12 minutes old', () => {
  const { fixture, status } = setup({ ...on(), tiktok: 'LIVE' });
  const after = (minutes: number) => {
    vi.advanceTimersByTime(minutes * 60_000);
    fixture.detectChanges();
  };
  after(11);
  expect(status()).toBe('Đang live · theo TikTok');
  after(2);
  expect(status()).toBe('Đang live · tự tắt 23:02');
  document.dispatchEvent(new Event('pointerdown'));
  reads.at(-1)!.next({ ...on(), tiktok: 'LIVE' });
  fixture.detectChanges();
  expect(status()).toBe('Đang live · theo TikTok');
});

it('tells that it stopped by itself', () => {
  const { fixture, el, button, status } = setup({ ...off(), autoStoppedAt: at(21, 40) });
  const line = el.querySelector('[role=status]')!;
  expect(status()).toBe('Đã tự tắt 21:40 theo TikTok');
  expect(line.classList).toContain('stopped');
  expect(line.classList).not.toContain('sr-only');
  expect(button('Bắt đầu live')!.disabled).toBe(false);
  vi.advanceTimersByTime(60_000);
  reads.at(-1)!.next(off());
  fixture.detectChanges();
  expect(status()).toBe('Chưa live');
  expect(line.classList).not.toContain('stopped');
  expect(line.classList).toContain('sr-only');
});

it('adds an hour and stops without asking', () => {
  const { button, press, reply, status } = setup(on());
  press('+1 giờ');
  expect(button('Kết thúc')!.disabled).toBe(true);
  reply(on(at(23, 59)));
  expect(status()).toBe('Đang live · tự tắt 23:59');
  press('Kết thúc');
  reply(off());
  expect(writes.map((w) => w.name)).toEqual(['extend', 'stop']);
  expect(button('Bắt đầu live')!.disabled).toBe(false);
});

it('disables +1 giờ at twelve hours', () => {
  const { button } = setup(on(at(23, 2), false));
  expect(button('+1 giờ')!.disabled).toBe(true);
  expect(button('Kết thúc')!.disabled).toBe(false);
});

it('is disabled until the first read arrives', () => {
  const { fixture, button } = setup(null);
  expect(button('Bắt đầu live')!.disabled).toBe(true);
  reads[0].next(off());
  fixture.detectChanges();
  expect(button('Bắt đầu live')!.disabled).toBe(false);
});

it('says a failed press aloud', () => {
  const { el, button, press, reply } = setup(on(), { bar: true });
  press('Kết thúc');
  reply(new HttpErrorResponse({ status: 500 }));
  expect(el.querySelector('[role=alert]')!.textContent).toBe('Chưa tắt được. Thử lại.');
  expect(button('Kết thúc')!.disabled).toBe(false);
});

it('announces the state once, not at every read', async () => {
  const { fixture, el } = setup(on());
  const changes: MutationRecord[] = [];
  const watcher = new MutationObserver((list) => changes.push(...list));
  watcher.observe(el, { subtree: true, childList: true, characterData: true });
  vi.advanceTimersByTime(60_000);
  reads.at(-1)!.next(on());
  fixture.detectChanges();
  changes.push(...watcher.takeRecords());
  watcher.disconnect();
  expect(reads).toHaveLength(2);
  expect(changes).toEqual([]);
});

it('keeps the focus inside when the pressed button goes away, but not on another button', () => {
  const { el, press, reply } = setup(off());
  press('Bắt đầu live');
  reply(on());
  expect(document.activeElement).toBe(el.querySelector('[role=group]'));
});

it('leaves the focus alone when it has moved on', () => {
  const { press, reply } = setup(off());
  const field = document.body.appendChild(document.createElement('input'));
  press('Bắt đầu live');
  field.focus();
  reply(on());
  expect(document.activeElement).toBe(field);
  field.remove();
});

it('collapsed: starts with one press, too', () => {
  const { button, press, reply, el } = setup(off(), { rail: true });
  const round = button('Bắt đầu live')!;
  expect(round.dataset['tip']).toBe('Bắt đầu live');
  expect(round.hasAttribute('aria-expanded')).toBe(false);
  press('Bắt đầu live');
  reply(on());
  expect(button('Đang live · tự tắt 23:02')).toBe(round);
  expect(document.activeElement).toBe(round);
  expect(el.querySelector('.live-panel')).toBeNull();
});

it('collapsed: puts it in the hover words', () => {
  const { el } = setup({ ...off(), autoStoppedAt: at(21, 40) }, { rail: true });
  const round = el.querySelector<HTMLButtonElement>('.live-round')!;
  const words = 'Bắt đầu live · Đã tự tắt 21:40 theo TikTok';
  expect(round.dataset['tip']).toBe(words);
  expect(round.getAttribute('aria-label')).toBe(words);
});

it('collapsed: a named round button opens a panel; Escape and a press outside close it', () => {
  const { fixture, el, button, press, reply } = setup(on(), { rail: true });
  const name = 'Đang live · tự tắt 23:02';
  const round = button(name)!;
  const panel = () => { fixture.detectChanges(); return el.querySelector('.live-panel'); };
  expect(round.dataset['tip']).toBe(name);
  expect(round.getAttribute('aria-expanded')).toBe('false');
  expect(panel()).toBeNull();

  press(name);
  expect(panel()).not.toBeNull();
  expect(round.getAttribute('aria-expanded')).toBe('true');
  expect(round.hasAttribute('data-tip')).toBe(false);
  button('+1 giờ')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(panel()).not.toBeNull();
  button('+1 giờ')!.focus();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(panel()).toBeNull();
  expect(document.activeElement).toBe(round);

  press(name);
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(panel()).toBeNull();

  press(name);
  press('Kết thúc');
  reply(off());
  expect(panel()).toBeNull();
  expect(button('Bắt đầu live')).toBe(round);
});

it('collapsed: a failed press shows its words beside the button', () => {
  const { fixture, el, press, reply } = setup(off(), { rail: true });
  press('Bắt đầu live');
  reply(new HttpErrorResponse({ status: 500 }));
  fixture.detectChanges();
  expect(el.querySelector('.live-panel [role=alert]')!.textContent).toBe('Chưa bật được. Thử lại.');
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  fixture.detectChanges();
  expect(el.querySelector('.live-panel')).toBeNull();
});

it('collapsed: a refused hour keeps its words when the live turns out to be over', () => {
  const { fixture, el, button, press, reply } = setup(on(), { rail: true });
  press('Đang live · tự tắt 23:02');
  press('+1 giờ');
  reply(new HttpErrorResponse({ status: 409, error: { error: 'live_not_running' } }));
  reads.at(-1)!.next(off());
  fixture.detectChanges();
  expect(el.querySelector('.live-panel')!.textContent!.trim()).toBe('Chưa thêm giờ được. Thử lại.');
  press('Bắt đầu live');
  expect(el.querySelector('.live-panel')).toBeNull();
  expect(button('Bắt đầu live')!.disabled).toBe(true);
});

it('collapsed: a read in the background leaves an open panel open', () => {
  const { fixture, el, press } = setup(on(), { rail: true });
  press('Đang live · tự tắt 23:02');
  vi.advanceTimersByTime(60_000);
  reads.at(-1)!.next(on());
  fixture.detectChanges();
  expect(reads).toHaveLength(2);
  expect(el.querySelector('.live-panel')).not.toBeNull();
});

it('opening the sidebar again leaves no panel behind', () => {
  const { fixture, el, press } = setup(on(), { rail: true });
  press('Đang live · tự tắt 23:02');
  fixture.componentRef.setInput('rail', false);
  fixture.detectChanges();
  fixture.componentRef.setInput('rail', true);
  fixture.detectChanges();
  expect(el.querySelector('.live-panel')).toBeNull();
});
