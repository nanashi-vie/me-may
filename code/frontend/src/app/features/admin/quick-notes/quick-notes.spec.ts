import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { CustomerApi } from '../customers/customer-api';
import { QuickNoteApi } from './quick-note-api';
import { QuickNote } from './quick-note-models';
import { QuickNotes } from './quick-notes';
import { QuickNotesStore } from './quick-notes-store';

const T0 = Date.parse('2026-12-22T05:00:00Z');
const HOUR = 3_600_000;
const at = (ms: number) => new Date(T0 + ms).toISOString();
const note = (id: number, over: Partial<QuickNote> = {}): QuickNote => ({
  id: String(id), text: `Việc ${id}`, mention: null, expiresAt: at(9 * HOUR), contentUpdatedAt: at(-id * 60_000), version: 0, ...over,
});
const leo = note(1, { text: '@Leo hẹn CK', mention: { customerId: '14', label: 'Leo' } });

@Component({
  imports: [QuickNotes],
  providers: [QuickNotesStore],
  template: '<app-quick-notes [rail]="rail()" /><p id="outside">Trang</p>',
})
class Host {
  readonly rail = signal(false);
  readonly store = inject(QuickNotesStore);
}

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  localStorage.clear();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function setup(items: QuickNote[], role = 'OWNER', rail = false) {
  let current = items;
  const done = vi.fn((..._: unknown[]) => new Subject<QuickNote>());
  const update = vi.fn((..._: unknown[]) => new Subject<QuickNote>());
  const user = signal<{ id: number; email: string; role: string } | null>({ id: 1, email: 'a@b', role });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', children: [] }]),
      { provide: AuthService, useValue: { user, refresh: () => new Subject() } },
      { provide: CustomerApi, useValue: {} },
      { provide: QuickNoteApi, useValue: { list: () => of({ serverTime: new Date(Date.now()).toISOString(), items: current }), setDone: done, update } },
    ],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.rail.set(rail);
  document.body.append(fixture.nativeElement);
  const flush = () => { fixture.detectChanges(); TestBed.tick(); fixture.detectChanges(); };
  flush();
  const el = fixture.nativeElement as HTMLElement;
  const store = fixture.componentInstance.store;
  const all = (selector: string) => [...el.querySelectorAll<HTMLElement>(selector)];
  const send = (target: EventTarget, event: Event) => { target.dispatchEvent(event); flush(); };
  return {
    el, store, done, update, user, all, flush, send, fixture,
    marked: vi.spyOn(store, 'markSeen'),
    one: (selector: string) => el.querySelector<HTMLElement>(selector),
    circle: (i: number) => all('.note-circle')[i],
    click: (target: Element | null) => { (target as HTMLElement).click(); flush(); },
    pointer: (target: Element, type: string, pointerType = 'mouse') =>
      send(target, new PointerEvent(type, { pointerType, bubbles: type === 'pointerdown' })),
    wait: (ms: number) => { vi.advanceTimersByTime(ms); flush(); },
    data: (next: QuickNote[]) => { current = next; store.load(); flush(); },
    button: (label: string) => all('.note-bubble button').find((b) => b.textContent!.trim() === label),
  };
}

describe('circles', () => {
  it('shows one circle per note with its letter, tone and ring', () => {
    const t = setup([leo, note(2, { text: '16h ship' }), note(3, { text: '⭐' })]);
    expect(t.all('.note-circle').map((c) => c.textContent!.trim())).toEqual(['L', '1', '']);
    expect(t.circle(0).className).toContain('tone-2');
    expect(t.circle(1).className).not.toContain('tone-');
    expect(t.circle(2).querySelector('svg')).not.toBeNull();
    expect(t.circle(0).matches('.unseen.ring-tagged')).toBe(true);
    expect(t.circle(1).matches('.unseen.ring-plain')).toBe(true);
    expect(t.all('.note-dot')).toHaveLength(0);
    t.store.markSeen('1');
    t.flush();
    expect(t.circle(0).className).not.toMatch(/unseen|ring-/);
  });

  it('"Ghi chú +" is a single button that opens a new note', () => {
    const t = setup([]);
    const title = t.one('button.notes-title')!;
    expect(title.textContent!.replace(/\s+/g, ' ').trim()).toBe('Ghi chú +');
    t.click(title);
    expect(t.el.querySelector('dialog')!.open).toBe(true);
    expect(t.one('#quick-note-title')!.textContent).toBe('Ghi chú mới');
  });

  it('shows ten circles, or nine and +N with a ring for hidden unseen notes', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => note(i + 1));
    const t = setup(many(10));
    expect(t.all('.note-circle')).toHaveLength(10);
    expect(t.one('.note-more')).toBeNull();
    t.data(many(12));
    expect(t.all('.note-circle:not(.note-more)')).toHaveLength(9);
    expect(t.one('.note-more')!.textContent!.trim()).toBe('+3');
    expect(t.one('.note-more.unseen.ring-plain')).not.toBeNull();
    for (const id of ['10', '11', '12']) t.store.markSeen(id);
    t.flush();
    expect(t.one('.note-more')!.className).not.toMatch(/unseen|ring-/);
  });

  it('names a circle by words, not colour', () => {
    const t = setup([leo]);
    expect(t.circle(0).getAttribute('aria-label')).toBe('@Leo hẹn CK, còn 9 tiếng, chưa xem');
    t.store.markSeen('1');
    t.flush();
    expect(t.circle(0).getAttribute('aria-label')).toBe('@Leo hẹn CK, còn 9 tiếng');
  });

  it('says what went wrong', () => {
    const t = setup([leo]);
    t.click(t.circle(0));
    t.click(t.one('.note-tick'));
    (t.done.mock.results[0].value as Subject<QuickNote>).error({ status: 500 });
    t.flush();
    expect(t.one('[role=alert].notes-error')!.textContent).toContain('Chưa xóa được ghi chú. Thử lại.');
  });
});

describe('the bubble', () => {
  it('hovering shows the bubble and keeps the ring', () => {
    const t = setup([leo]);
    t.pointer(t.circle(0), 'pointerenter');
    expect(t.one('.note-bubble')!.textContent).toContain('còn 9 tiếng');
    expect(t.marked).not.toHaveBeenCalled();
    expect(t.one('.note-circle.unseen')).not.toBeNull();
    expect(t.button('Sửa')).toBeUndefined();
    expect(t.store.held()).toBe(true);
  });

  it('renders the tag bold and italic, and HTML as words', () => {
    const text = 'gọi @Leo\n<img src=x>';
    const t = setup([note(1, { text, mention: { customerId: '14', label: 'Leo' } })]);
    t.pointer(t.circle(0), 'pointerenter');
    expect(t.one('.note-bubble strong > em')!.textContent).toBe('@Leo');
    expect(t.one('.note-text')!.textContent).toBe(text);
    expect(t.one('.note-bubble img')).toBeNull();
    t.click(t.circle(0));
    expect(t.one('.note-text')!.textContent).toBe(text);
  });

  it('keeps the bubble while the mouse travels to it, and closes after 180 ms', () => {
    const t = setup([leo]);
    t.pointer(t.circle(0), 'pointerenter');
    t.pointer(t.circle(0), 'pointerleave');
    t.wait(100);
    t.pointer(t.one('.note-bubble')!, 'pointerenter');
    t.wait(1000);
    expect(t.one('.note-bubble')).not.toBeNull();
    t.pointer(t.one('.note-bubble')!, 'pointerleave');
    t.wait(179);
    expect(t.one('.note-bubble')).not.toBeNull();
    t.wait(1);
    expect(t.one('.note-bubble')).toBeNull();
    expect(t.store.held()).toBe(false);
  });

  it('clicking pins the bubble, clears that ring and shows Sửa and Gia hạn', () => {
    const t = setup([leo, note(2)]);
    t.pointer(t.circle(0), 'pointerenter');
    t.click(t.circle(0));
    t.pointer(t.circle(0), 'pointerleave');
    t.pointer(t.circle(1), 'pointerenter');
    t.wait(1000);
    expect(t.one('.note-text')!.textContent).toBe('@Leo hẹn CK');
    expect([...t.store.unseen()]).toEqual(['2']);
    expect(t.button('Gia hạn')).toBeDefined();
    t.click(t.button('Sửa')!);
    expect(t.one('.note-bubble')).toBeNull();
    expect(t.el.querySelector('textarea')!.value).toBe('@Leo hẹn CK');
    expect(t.one('#quick-note-title')!.textContent).toBe('Sửa ghi chú');
    t.el.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    t.flush();
    expect(document.activeElement).toBe(t.circle(0));
  });

  it('a second click closes it', () => {
    const t = setup([leo]);
    t.click(t.circle(0));
    t.click(t.circle(0));
    expect(t.one('.note-bubble')).toBeNull();
  });

  it('links the pinned tag to the customer, not when the customer is gone', () => {
    const t = setup([leo, note(2, { text: '@An mai', mention: { customerId: null, label: 'An' } })]);
    t.pointer(t.circle(0), 'pointerenter');
    expect(t.one('.note-bubble a')).toBeNull();
    t.click(t.circle(0));
    expect(t.one('.note-bubble a')!.getAttribute('href')).toBe('/admin/customers/14');
    t.click(t.circle(1));
    expect(t.one('.note-bubble strong')!.textContent).toBe('@An');
    expect(t.one('.note-bubble a')).toBeNull();
  });

  it('ticks from the hover bubble', () => {
    const t = setup([leo, note(2)]);
    t.pointer(t.circle(0), 'pointerenter');
    t.click(t.one('.note-tick'));
    expect(t.done).toHaveBeenCalledWith('1', 0, true);
    expect(t.one('.note-bubble')).toBeNull();
    expect(t.all('.note-circle')).toHaveLength(1);
  });

  it('Enter opens and moves focus in, Escape returns it to the circle', () => {
    const t = setup([leo]);
    t.circle(0).focus();
    t.click(t.circle(0)); // the browser turns Enter into a click
    expect(t.one('.note-bubble')!.contains(document.activeElement)).toBe(true);
    t.send(document.activeElement!, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(t.one('.note-bubble')).toBeNull();
    expect(document.activeElement).toBe(t.circle(0));
  });

  it('closes on a press outside and on navigation', async () => {
    const t = setup([leo]);
    t.click(t.circle(0));
    t.pointer(t.one('.note-bubble')!, 'pointerdown');
    expect(t.one('.note-bubble')).not.toBeNull();
    t.pointer(t.one('#outside')!, 'pointerdown');
    expect(t.one('.note-bubble')).toBeNull();
    t.click(t.circle(0));
    await TestBed.inject(Router).navigateByUrl('/admin/orders');
    t.flush();
    expect(t.one('.note-bubble')).toBeNull();
  });

  it('closes when scrolling moves its circle, not when something else scrolls', () => {
    const t = setup([leo]);
    let top = 300;
    vi.spyOn(t.circle(0), 'getBoundingClientRect').mockImplementation(() => new DOMRect(20, top, 34, 34));
    t.click(t.circle(0));
    t.send(t.one('#outside')!, new Event('scroll'));
    expect(t.one('.note-bubble')).not.toBeNull();
    top = 260;
    t.send(t.el, new Event('scroll'));
    expect(t.one('.note-bubble')).toBeNull();
  });

  it('survives a scroll that arrives before the bubble is drawn', () => {
    const t = setup([leo]);
    vi.spyOn(t.circle(0), 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 300, 34, 34));
    t.circle(0).click();
    document.dispatchEvent(new Event('scroll'));
    t.flush();
    expect(t.one('.note-bubble')).not.toBeNull();
  });

  it('sits above its circle, below when there is no room, and inside the window', () => {
    const t = setup([leo]);
    let circle = new DOMRect(20, 300, 34, 34);
    vi.spyOn(t.circle(0), 'getBoundingClientRect').mockImplementation(() => circle);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(280);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
    t.click(t.circle(0));
    const style = () => t.one('.note-bubble')!.style;
    expect([style().left, style().top]).toEqual(['8px', '188px']);
    expect(style().getPropertyValue('--tail')).toBe('29px');
    t.click(t.circle(0));
    circle = new DOMRect(20, 40, 34, 34);
    t.click(t.circle(0));
    expect(style().top).toBe('86px');
    expect(t.one('.note-bubble')!.classList).toContain('below');
  });

  it('stays on its note when new data arrives, and closes when that note is gone', () => {
    const t = setup([leo, note(2)]);
    t.click(t.circle(1));
    t.data([note(9, { contentUpdatedAt: at(1) }), leo, note(2, { text: 'Việc 2 sửa', version: 1 })]);
    expect(t.one('.note-text')!.textContent).toBe('Việc 2 sửa');
    expect(t.all('.note-circle').map((c) => c.getAttribute('data-note'))).toEqual(['1', '2', '9']);
    t.data([leo]);
    expect(t.one('.note-bubble')).toBeNull();
    expect(t.store.held()).toBe(false);
  });

  it('a change on another device does not light the pressed note that is open, only a skimmed one', () => {
    const t = setup([leo, note(2)]);
    const changed = [{ ...leo, text: '@Leo mai', contentUpdatedAt: at(1), version: 1 }, note(2)];
    t.click(t.circle(0));
    t.data(changed);
    expect(t.one('.note-text')!.textContent).toBe('@Leo mai');
    expect([...t.store.unseen()]).toEqual(['2']);
    t.click(t.circle(0));
    t.pointer(t.circle(1), 'pointerenter');
    t.data([changed[0], note(2, { contentUpdatedAt: at(2), version: 1 })]);
    expect([...t.store.unseen()]).toEqual(['2']);
  });

  it('keeps every circle where it is while the bubble is open', () => {
    const many = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => note(from + i));
    const t = setup(many(1, 10));
    const shown = () => t.all('.note-circle').map((c) => c.getAttribute('data-note') ?? c.textContent!.trim());
    t.pointer(t.circle(9), 'pointerenter');
    t.data([note(11, { contentUpdatedAt: at(1) }), ...many(1, 10)]);
    expect(shown()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '+1']);
    // Ticked on another device: its place stays empty, so the next circles do not slide under the mouse.
    t.data(many(3, 10));
    expect(t.one('.note-circles')!.children).toHaveLength(10);
    expect(t.all('.note-gap')).toHaveLength(2);
    expect(t.one('.note-text')!.textContent).toBe('Việc 10');
    t.pointer(t.circle(7), 'pointerleave');
    t.wait(180);
    expect(t.all('.note-gap')).toHaveLength(0);
    expect(shown()).toEqual(['3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('returns the focus to the edited circle after it moved', () => {
    const t = setup([note(1), note(2)]);
    t.store.markSeen('1');
    t.click(t.circle(1));
    t.click(t.button('Sửa')!);
    const area = t.el.querySelector('textarea')!;
    area.value = 'Việc 2 sửa';
    area.dispatchEvent(new InputEvent('input'));
    t.send(t.el.querySelector('form')!, new Event('submit', { cancelable: true }));
    const reply = t.update.mock.results[0].value as Subject<QuickNote>;
    reply.next(note(2, { text: 'Việc 2 sửa', contentUpdatedAt: at(5), version: 1 }));
    t.flush();
    expect(t.circle(0).getAttribute('data-note')).toBe('2');
    expect(document.activeElement).toBe(t.circle(0));
  });

  it('ticking in a pinned bubble moves the focus on to what is left', () => {
    const t = setup([leo, note(2)]);
    for (const next of ['.note-circle', '.notes-title']) {
      t.click(t.circle(0));
      t.one('.note-tick')!.focus();
      t.click(t.one('.note-tick'));
      expect(document.activeElement).toBe(t.one(next));
    }
  });

  it('a tap opens the bubble like a click', () => {
    const t = setup([leo]);
    t.pointer(t.circle(0), 'pointerenter', 'touch');
    expect(t.one('.note-bubble')).toBeNull();
    t.click(t.circle(0));
    t.pointer(t.circle(0), 'pointerleave', 'touch');
    t.wait(1000);
    expect(t.button('Sửa')).toBeDefined();
  });
});

it('+N lists the hidden notes; pressing one marks only that one', () => {
  const t = setup(Array.from({ length: 12 }, (_, i) => note(i + 1)));
  t.click(t.one('.note-more'));
  expect(t.all('.note-row')).toHaveLength(3);
  expect(t.all('.note-row .note-dot')).toHaveLength(3);
  expect(t.marked).not.toHaveBeenCalled();
  t.click(t.all('button.note-text')[1]);
  expect(t.marked.mock.calls).toEqual([['11']]);
  expect(t.all('.note-row .note-dot')).toHaveLength(2);
  expect(t.all('.note-bubble button').filter((b) => b.textContent!.trim() === 'Sửa')).toHaveLength(1);
  expect(t.one('.note-bubble')!.contains(document.activeElement)).toBe(true);
  t.click(t.all('.note-tick')[0]);
  expect(t.done).toHaveBeenCalledWith('10', 0, true);
});

it.each([[[leo]], [[]]])('keeps an open dialog when the session ends, until it is closed', (items) => {
  const t = setup(items);
  t.click(t.one('.notes-title'));
  const area = t.el.querySelector('textarea')!;
  area.value = 'Đang viết';
  area.dispatchEvent(new InputEvent('input'));
  t.user.set(null);
  t.flush();
  expect(t.el.querySelector('textarea')).toBe(area);
  expect(area.value).toBe('Đang viết');
  expect(t.store.held()).toBe(true);
  t.click(t.one('dialog .close'));
  expect(t.el.querySelector('dialog')).toBeNull();
  expect(t.store.held()).toBe(false);
});

it('lets STAFF read but not write', () => {
  const t = setup([leo], 'STAFF');
  expect(t.one('.notes-title')!.tagName).not.toBe('BUTTON');
  expect(t.one('.notes-title')!.textContent!.trim()).toBe('Ghi chú');
  t.click(t.circle(0));
  expect(t.one('.note-text')!.textContent).toBe('@Leo hẹn CK');
  expect(t.all('.note-bubble button')).toHaveLength(0);
  expect(t.one('dialog')).toBeNull();
  t.data([]);
  expect(t.one('.notes-title')).toBeNull();
});

describe('in the collapsed sidebar', () => {
  it('is one icon with a dot when anything is unseen', () => {
    const t = setup([leo, note(2)], 'OWNER', true);
    expect(t.all('.note-circle')).toHaveLength(0);
    expect(t.one('.notes-rail')!.getAttribute('aria-label')).toBe('Ghi chú, 2 chưa xem');
    expect(t.one('.notes-rail .note-dot')).not.toBeNull();
    t.store.markSeen('1');
    t.store.markSeen('2');
    t.flush();
    expect(t.one('.notes-rail')!.getAttribute('aria-label')).toBe('Ghi chú');
    expect(t.one('.notes-rail .note-dot')).toBeNull();
  });

  it('opens a list with "Ghi chú +" and every note', () => {
    const t = setup(Array.from({ length: 12 }, (_, i) => note(i + 1)), 'OWNER', true);
    expect(t.one('.notes-rail')!.getAttribute('data-tip')).toBe('Ghi chú');
    t.click(t.one('.notes-rail'));
    expect(t.one('.notes-rail')!.getAttribute('data-tip')).toBeNull();
    expect(t.all('.note-flyout .note-row')).toHaveLength(12);
    expect(t.all('.note-flyout .note-dot.ring-plain')).toHaveLength(12);
    expect(t.marked).not.toHaveBeenCalled();
    t.click(t.all('button.note-text')[4]);
    expect(t.marked.mock.calls).toEqual([['5']]);
    t.click(t.one('.note-flyout button.notes-title'));
    expect(t.one('.note-flyout')).toBeNull();
    expect(t.el.querySelector('dialog')!.open).toBe(true);
    t.el.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    t.flush();
    expect(document.activeElement).toBe(t.one('.notes-rail'));
  });

  it('opens without any note too, and stays open when the last one is ticked', () => {
    const t = setup([leo], 'OWNER', true);
    t.click(t.one('.notes-rail'));
    t.click(t.one('.note-tick'));
    expect(t.one('.note-flyout')!.textContent).toContain('Chưa có ghi chú nào.');
  });

  it('Escape, a press outside, a second press and expanding the sidebar close the list', () => {
    const t = setup([leo], 'OWNER', true);
    const icon = t.one('.notes-rail')!;
    t.click(icon);
    t.send(document.activeElement!, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(t.one('.note-flyout')).toBeNull();
    expect(document.activeElement).toBe(icon);
    t.click(icon);
    t.pointer(t.one('#outside')!, 'pointerdown');
    expect(t.one('.note-flyout')).toBeNull();
    t.pointer(icon, 'pointerdown');
    t.click(icon);
    t.pointer(icon, 'pointerdown');
    t.click(icon);
    expect(t.one('.note-flyout')).toBeNull();
    t.click(icon);
    t.fixture.componentInstance.rail.set(false);
    t.flush();
    expect(t.one('.note-flyout')).toBeNull();
    expect(t.one('.note-bubble')).toBeNull();
    expect(t.store.held()).toBe(false);
  });

  it('keeps the list inside the window', () => {
    const t = setup([leo], 'OWNER', true);
    vi.spyOn(t.one('.notes-rail')!, 'getBoundingClientRect').mockReturnValue(new DOMRect(12, 700, 48, 40));
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    t.click(t.one('.notes-rail'));
    expect(t.one('.note-flyout')!.style.top).toBe(`${window.innerHeight - 8 - 300}px`);
  });

  it('is hidden from STAFF without notes', () => {
    expect(setup([], 'STAFF', true).one('.notes-rail')).toBeNull();
  });
});
