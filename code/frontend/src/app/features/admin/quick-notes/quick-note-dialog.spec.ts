import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { CustomerApi } from '../customers/customer-api';
import { CustomerSummary, Page } from '../customers/customer-models';
import { QuickNoteApi } from './quick-note-api';
import { QuickNoteDialog } from './quick-note-dialog';
import { QuickNote } from './quick-note-models';
import { QuickNotesStore } from './quick-notes-store';
import { Confirm } from '../../../shared/confirm/confirm';

const customer = (over: Partial<CustomerSummary> = {}): CustomerSummary => ({
  id: '12', customerCode: 'KH-000012', fullName: 'Phạm Lan', phone: null, defaultAddress: null, status: 'ACTIVE',
  version: 0, createdAt: '', zaloName: null, tiktokId: '@Leo', threadsId: null, facebookName: null, instagramId: null, ...over,
});
const second = customer({ id: '34', customerCode: 'KH-000034', fullName: 'Lê Minh', tiktokId: null, zaloName: 'Minh Lê' });
const note: QuickNote = {
  id: '7', text: '@Leo hẹn CK', mention: { customerId: '12', label: 'Leo' }, expiresAt: '2026-12-23T00:00:00Z',
  contentUpdatedAt: '2026-12-22T00:00:00Z', version: 3,
};
const failure = (status: number, error: object) => new HttpErrorResponse({ status, error });

beforeEach(() => {
  vi.useFakeTimers();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

function setup() {
  const replies: Subject<QuickNote>[] = [];
  const searches: Subject<Page<CustomerSummary>>[] = [];
  const reply = () => { const s = new Subject<QuickNote>(); replies.push(s); return s; };
  const api = { create: vi.fn((_: unknown) => reply()), update: vi.fn((..._: unknown[]) => reply()) };
  const customers = {
    list: vi.fn((_: unknown) => { const s = new Subject<Page<CustomerSummary>>(); searches.push(s); return s; }),
  };
  const latest: Subject<QuickNote | null>[] = [];
  const store = {
    saved: vi.fn(), hold: vi.fn(), markSeen: vi.fn(),
    latest: vi.fn((_: string) => { const s = new Subject<QuickNote | null>(); latest.push(s); return s; }),
  };
  const user = signal<{ id: number } | null>({ id: 1 });
  const refreshed: Subject<unknown>[] = [];
  const auth = { user, refresh: vi.fn(() => { const s = new Subject<unknown>(); refreshed.push(s); return s; }) };
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: auth },
      { provide: QuickNoteApi, useValue: api },
      { provide: CustomerApi, useValue: customers },
      { provide: QuickNotesStore, useValue: store },
    ],
  });
  const fixture = TestBed.createComponent(QuickNoteDialog);
  document.body.append(fixture.nativeElement);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const area = el.querySelector('textarea')!;
  const flush = () => { fixture.detectChanges(); TestBed.tick(); fixture.detectChanges(); };
  return {
    api, customers, store, auth, user, refreshed, latest, fixture, el, area, replies, searches, flush,
    dialog: el.querySelector('dialog')!,
    open: (existing?: QuickNote, focus: 'text' | 'ttl' = 'text') => {
      if (existing) fixture.componentInstance.edit(existing, focus);
      else fixture.componentInstance.create();
      flush();
    },
    type: (text: string, caret = text.length) => {
      area.value = text;
      area.setSelectionRange(caret, caret);
      area.dispatchEvent(new InputEvent('input', { bubbles: true }));
      flush();
    },
    key: (key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      area.dispatchEvent(event);
      flush();
      return event;
    },
    /** Waits for the search and answers it. */
    found: (items: CustomerSummary[]) => {
      vi.advanceTimersByTime(300);
      searches.at(-1)!.next({ items, page: 0, size: 6, totalElements: items.length, totalPages: 1 });
      flush();
    },
    options: () => [...el.querySelectorAll<HTMLElement>('[role=option]')],
    text: (selector: string) => el.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    submit: () => el.querySelector<HTMLButtonElement>('button[type=submit]')!,
    /** The answer to a save. */
    fails: (status: number, error: object) => { replies.at(-1)!.error(failure(status, error)); flush(); },
    /** What the browser does on Escape. */
    cancel: () => { el.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })); flush(); },
  };
}

it('saves plain text with Enter for one day', () => {
  const t = setup();
  t.open();
  expect(t.dialog.open).toBe(true);
  expect(t.store.hold).toHaveBeenLastCalledWith('dialog', true);
  expect(document.activeElement).toBe(t.area);
  t.type('Mua băng keo');
  expect(t.key('Enter').defaultPrevented).toBe(true);
  expect(t.api.create).toHaveBeenCalledWith({ text: 'Mua băng keo', mention: null, ttlHours: 24 });
  t.replies[0].next(note);
  expect(t.store.saved).toHaveBeenCalledWith(note);
  expect(t.dialog.open).toBe(false);
  expect(t.store.hold).toHaveBeenLastCalledWith('dialog', false);
  t.open();
  expect(t.area.value).toBe('');
});

it('takes the first key right after it opens', () => {
  const t = setup();
  t.fixture.componentInstance.create();
  expect(document.activeElement).toBe(t.area); // before anything is drawn again
});

it('saves with the chosen time', () => {
  const t = setup();
  t.open();
  t.type('Một');
  const chips = [...t.el.querySelectorAll('fieldset label')];
  expect(chips.map((c) => c.textContent!.trim())).toEqual(['12 tiếng', '1 ngày', '3 ngày', '7 ngày']);
  chips[2].querySelector('input')!.click();
  t.flush();
  t.key('Enter');
  expect(t.api.create).toHaveBeenCalledWith({ text: 'Một', mention: null, ttlHours: 72 });
});

it('Shift+Enter and composing Enter do not save', () => {
  const t = setup();
  t.open();
  t.type('Một');
  expect(t.key('Enter', { shiftKey: true }).defaultPrevented).toBe(false);
  expect(t.key('Enter', { isComposing: true }).defaultPrevented).toBe(false);
  expect(t.key('Enter', { keyCode: 229 } as KeyboardEventInit).defaultPrevented).toBe(false); // Safari
  expect(t.api.create).not.toHaveBeenCalled();
});

it('suggests customers after @ with the channel chip', () => {
  const t = setup();
  t.open();
  t.type('@le');
  vi.advanceTimersByTime(299);
  expect(t.customers.list).not.toHaveBeenCalled();
  t.found([customer(), second]);
  expect(t.customers.list).toHaveBeenCalledWith({ q: 'le', status: 'ACTIVE', page: 0, size: 6 });
  expect(t.options()).toHaveLength(2);
  expect(t.options()[0].textContent).toContain('Phạm Lan');
  const chip = t.options()[0].querySelector('.channel-chip')!;
  expect(chip.textContent!.trim()).toBe('TikTok · Leo');
  expect(getComputedStyle(chip).backgroundColor).toBe('rgb(0, 0, 0)');
  expect(t.options()[0].textContent).toContain('KH-000012');
  expect(t.area.getAttribute('aria-activedescendant')).toBe(t.options()[0].id);
});

it.each(['mouse', 'Enter', 'Tab'])('picks with %s and links the customer', (how) => {
  const t = setup();
  t.open();
  t.type('@le');
  t.found([customer(), second]);
  if (how === 'mouse') { t.options()[0].click(); t.flush(); } else expect(t.key(how).defaultPrevented).toBe(true);
  expect(t.area.value).toBe('@Leo ');
  expect(t.area.selectionStart).toBe(5);
  expect(t.options()).toHaveLength(0);
  expect(t.text('.linked')).toBe('Gắn với Phạm Lan · KH-000012');
  expect(t.api.create).not.toHaveBeenCalled();
  t.type('@Leo hẹn CK');
  t.key('Enter');
  expect(t.api.create).toHaveBeenCalledWith({ text: '@Leo hẹn CK', mention: { customerId: '12', label: 'Leo' }, ttlHours: 24 });
});

it('moves through the suggestions with the arrows', () => {
  const t = setup();
  t.open();
  t.type('gọi @le nhé', 7);
  t.found([customer(), second]);
  t.key('ArrowDown');
  t.key('ArrowDown');
  expect(t.options()[1].getAttribute('aria-selected')).toBe('true');
  t.key('Enter');
  expect(t.area.value).toBe('gọi @Minh Lê nhé');
});

it('does not save while suggestions are still coming', () => {
  const t = setup();
  t.open();
  t.type('@leo');
  t.key('Enter');
  vi.advanceTimersByTime(300);
  expect(t.key('Enter').defaultPrevented).toBe(true);
  expect(t.api.create).not.toHaveBeenCalled();
  t.searches[0].next({ items: [customer()], page: 0, size: 6, totalElements: 1, totalPages: 1 });
  t.flush();
  t.key('Enter');
  expect(t.area.value).toBe('@Leo ');
});

it('saves @abc as plain words when nobody matches, or when the search fails', () => {
  const t = setup();
  t.open();
  t.type('@abc');
  t.found([]);
  t.key('Enter');
  expect(t.api.create).toHaveBeenLastCalledWith({ text: '@abc', mention: null, ttlHours: 24 });
  t.replies[0].next(note);
  t.open();
  t.type('@abd');
  vi.advanceTimersByTime(300);
  t.searches.at(-1)!.error(failure(500, {}));
  t.flush();
  t.key('Enter');
  expect(t.api.create).toHaveBeenLastCalledWith({ text: '@abd', mention: null, ttlHours: 24 });
});

it('searches the composed form, since customer names are stored that way', () => {
  const t = setup();
  t.open();
  t.type('@' + 'Phạm'.normalize('NFD'));
  vi.advanceTimersByTime(300);
  expect(t.customers.list.mock.lastCall![0]).toMatchObject({ q: 'Phạm'.normalize('NFC') });
});

it('stops searching longer words after an empty answer', () => {
  const t = setup();
  t.open();
  t.type('@xyz');
  t.found([]);
  t.type('@xyz h');
  vi.advanceTimersByTime(1000);
  expect(t.customers.list).toHaveBeenCalledTimes(1);
  t.type('@xy');
  vi.advanceTimersByTime(300);
  expect(t.customers.list).toHaveBeenCalledTimes(2);
});

it('searches again when a separate accent key turns the word into another one', () => {
  const t = setup();
  t.open();
  t.type('@Pha');
  t.found([]);
  t.type('@Pha\u0323');
  vi.advanceTimersByTime(300);
  expect(t.customers.list.mock.lastCall![0]).toMatchObject({ q: 'Phạ' });
});

it('pressing Lưu while customers are still being looked up waits for them', () => {
  const t = setup();
  t.open();
  t.type('@leo');
  const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  t.submit().dispatchEvent(press);
  expect(press.defaultPrevented).toBe(true); // so the text keeps the focus and the search goes on
  t.submit().click();
  t.flush();
  expect(t.api.create).not.toHaveBeenCalled();
  t.found([customer()]);
  expect(t.options()).toHaveLength(1);
  t.key('Enter');
  t.submit().click();
  expect(t.api.create).toHaveBeenCalledWith({ text: '@Leo', mention: { customerId: '12', label: 'Leo' }, ttlHours: 24 });
});

it('drops the link when the tag is changed', () => {
  const t = setup();
  t.open();
  t.type('@le');
  t.found([customer()]);
  t.key('Enter');
  t.type('@Leona');
  expect(t.text('.linked')).toBeNull();
  t.found([]);
  t.key('Enter');
  expect(t.api.create).toHaveBeenCalledWith({ text: '@Leona', mention: null, ttlHours: 24 });
});

it('offers no second tag', () => {
  const t = setup();
  t.open();
  t.type('@le');
  t.found([customer()]);
  t.key('Enter');
  t.type('@Leo và @mi');
  vi.advanceTimersByTime(1000);
  expect(t.customers.list).toHaveBeenCalledTimes(1);
});

it('Escape closes the suggestions first, then the dialog', () => {
  const t = setup();
  const closed = vi.fn();
  t.fixture.componentInstance.closed.subscribe(closed);
  t.open();
  t.type('@le');
  t.found([customer()]);
  const outer = vi.fn();
  document.addEventListener('keydown', outer);
  expect(t.key('Escape').defaultPrevented).toBe(true);
  document.removeEventListener('keydown', outer);
  expect(outer).not.toHaveBeenCalled();
  expect(t.options()).toHaveLength(0);
  expect(t.dialog.open).toBe(true);
  expect(t.key('Escape').defaultPrevented).toBe(false);
  t.type('');
  t.cancel();
  expect(t.dialog.open).toBe(false);
  expect(closed).toHaveBeenCalledTimes(1);
});

it('blocks more than 200 characters and blank text', () => {
  const t = setup();
  t.open();
  t.key('Enter');
  expect(t.text('[role=alert]')).toBe('Nhập nội dung ghi chú.');
  t.type('x'.repeat(196) + ' @le');
  expect(t.text('.count')).toBe('200/200');
  expect(t.submit().disabled).toBe(false);
  t.found([customer({ tiktokId: 'leo.sách' })]);
  t.key('Enter');
  expect(t.text('.count')).toBe('206/200');
  expect(t.submit().disabled).toBe(true);
  t.key('Enter');
  expect(t.api.create).not.toHaveBeenCalled();
});

it('editing keeps the deadline unless one is chosen', () => {
  const t = setup();
  t.open(note);
  expect(t.text('h2')).toBe('Sửa ghi chú');
  expect(t.area.value).toBe('@Leo hẹn CK');
  const radios = () => [...t.el.querySelectorAll<HTMLInputElement>('input[type=radio]')];
  expect(radios()).toHaveLength(5);
  expect(radios()[0].checked).toBe(true);
  expect(radios()[0].closest('label')!.textContent!.trim()).toBe('Giữ hạn hiện tại');
  t.type('@Leo hẹn CK mai');
  t.key('Enter');
  expect(t.api.update).toHaveBeenCalledWith('7', 3, { text: '@Leo hẹn CK mai', mention: { customerId: '12', label: 'Leo' } });
  t.replies[0].next(note);
  t.open(note, 'ttl');
  expect(document.activeElement).toBe(radios()[0]);
  radios()[3].click();
  t.flush();
  t.submit().click();
  expect(t.api.update).toHaveBeenLastCalledWith('7', 3, { text: note.text, mention: note.mention, ttlHours: 72 });
});

it('keeps a tag whose customer is gone', () => {
  const t = setup();
  const gone = { ...note, mention: { customerId: null, label: 'Leo' } };
  t.open(gone);
  t.type('@Leo hẹn CK mai');
  t.key('Enter');
  expect(t.api.update).toHaveBeenCalledWith('7', 3, { text: '@Leo hẹn CK mai', mention: gone.mention });
});

it('never sends twice, and keeps the words after a lost connection', () => {
  const t = setup();
  t.open();
  t.type('Một');
  t.key('Enter');
  t.key('Enter');
  expect(t.api.create).toHaveBeenCalledTimes(1);
  t.dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  expect(t.dialog.open).toBe(true); // still saving
  t.replies[0].error(failure(0, {}));
  t.flush();
  expect(t.text('[role=alert]')).toBe('Chưa lưu được ghi chú. Thử lại.');
  expect(t.area.value).toBe('Một');
  t.key('Enter');
  expect(t.api.create).toHaveBeenCalledTimes(2);
});

const conflict = { error: 'version_conflict', currentVersion: 5 };
const theirs = { ...note, text: '@Leo đã CK rồi', version: 5 };
/** Changed here and, before the save, on another device too. */
function clash(answer: QuickNote | null = theirs) {
  const t = setup();
  t.open(note);
  t.type('@Leo mai');
  t.key('Enter');
  t.fails(409, conflict);
  expect(t.submit().disabled).toBe(true); // still looking for the other words
  t.latest[0].next(answer);
  t.flush();
  return t;
}

it('shows the words of the other device before anything is saved over them', () => {
  const t = clash();
  expect(t.store.latest).toHaveBeenCalledWith('7');
  expect(t.store.markSeen).toHaveBeenCalledWith('7');
  expect(t.text('[role=alert]')).toBe('Máy khác vừa sửa ghi chú này thành: @Leo đã CK rồi');
  expect(t.area.value).toBe('@Leo mai');
  expect(t.submit().textContent).toBe('Lưu đè');
  expect(t.api.update).toHaveBeenCalledTimes(1);
  t.key('Enter');
  expect(t.api.update).toHaveBeenLastCalledWith('7', 5, { text: '@Leo mai', mention: note.mention });
});

it('takes the words of the other device instead', () => {
  const t = clash();
  [...t.el.querySelectorAll('button')].find((b) => b.textContent === 'Dùng bản đó')!.click();
  t.flush();
  expect(t.area.value).toBe('@Leo đã CK rồi');
  expect(document.activeElement).toBe(t.area);
  expect(t.text('[role=alert]')).toBeNull();
  expect(t.submit().textContent).toBe('Lưu');
  t.dialog.click(); // nothing of one's own is left to lose
  expect(t.dialog.open).toBe(false);
});

it('asks again when the note changes a second time', () => {
  const t = clash();
  t.key('Enter');
  t.fails(409, conflict);
  t.latest[1].next({ ...theirs, text: 'Bản thứ ba', version: 6 });
  t.flush();
  expect(t.text('[role=alert]')).toContain('Bản thứ ba');
  expect(t.api.update).toHaveBeenCalledTimes(2);
});

it.each([
  ['only the time changed there', note.text],
  ['both wrote the same', '@Leo mai'],
])('saves without asking when %s', (_, text) => {
  const t = clash({ ...note, text, version: 5 });
  expect(t.api.update).toHaveBeenCalledTimes(2);
  expect(t.api.update.mock.lastCall![1]).toBe(5);
  expect(t.text('[role=alert]')).toBeNull();
});

it('turns the edit into a new note when the other device finished it meanwhile', () => {
  const t = clash(null);
  expect(t.text('[role=alert]')).toBe('Ghi chú đã hết hạn hoặc đã xong. Lưu lại để tạo mới.');
  t.key('Enter');
  expect(t.api.create).toHaveBeenCalledWith({ text: '@Leo mai', mention: note.mention, ttlHours: 24 });
});

it.each(['fails', 'has nothing newer'])('never saves over words it could not show, when the read %s', (how) => {
  const t = setup();
  t.open(note);
  t.type('@Leo mai');
  t.key('Enter');
  t.fails(409, conflict);
  if (how === 'fails') t.latest[0].error(failure(0, {}));
  else t.latest[0].next(note);
  t.flush();
  expect(t.text('[role=alert]')).toBe('Máy khác vừa sửa ghi chú này nhưng chưa tải được bản đó. Bấm Lưu để thử lại.');
  expect(t.api.update).toHaveBeenCalledTimes(1);
  t.key('Enter');
  expect(t.api.update.mock.lastCall![1]).toBe(3);
});

it('keeps the words when the session ended, and goes on after signing in elsewhere', () => {
  const t = setup();
  t.open();
  t.type('Một');
  t.key('Enter');
  t.user.set(null);
  t.fails(401, {});
  expect(t.dialog.open).toBe(true);
  expect(t.area.value).toBe('Một');
  expect(t.text('[role=alert]')).toBe('Phiên đã hết nên ghi chú chưa được lưu. Đăng nhập lại ở tab mới rồi quay lại đây bấm Lưu.');
  const link = t.el.querySelector<HTMLAnchorElement>('[role=alert] a')!;
  expect([link.getAttribute('href'), link.target]).toEqual(['/admin/dang-nhap', '_blank']);
  window.dispatchEvent(new Event('focus'));
  t.refreshed[0].next(null); // not yet
  t.flush();
  expect(t.text('[role=alert]')).not.toBeNull();
  window.dispatchEvent(new Event('focus'));
  t.user.set({ id: 1 });
  t.refreshed[1].next({ id: 1 });
  t.flush();
  expect(t.text('[role=alert]')).toBeNull();
  window.dispatchEvent(new Event('focus'));
  expect(t.auth.refresh).toHaveBeenCalledTimes(2);
  t.key('Enter');
  expect(t.api.create).toHaveBeenCalledTimes(2);
});

it('asks for the user again when the save worked without coming back to the window', () => {
  const t = setup();
  t.open();
  t.type('Một');
  t.user.set(null);
  t.key('Enter');
  t.replies[0].next(note);
  expect(t.auth.refresh).toHaveBeenCalledTimes(1);
});

it('leaves the session alone while the dialog is closed', () => {
  const t = setup();
  t.user.set(null);
  window.dispatchEvent(new Event('focus'));
  expect(t.auth.refresh).not.toHaveBeenCalled();
});

it('Escape asks before changed words are lost', async () => {
  const t = setup();
  const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
  t.open(note);
  t.type('@Leo mai');
  t.cancel();
  await t.fixture.whenStable();
  expect(ask).toHaveBeenCalledWith(expect.objectContaining({ text: 'Chữ vừa viết trong ghi chú chưa được lưu.', danger: true }));
  expect(t.dialog.open).toBe(true);
  expect(t.area.value).toBe('@Leo mai');
  ask.mockResolvedValue(true);
  t.cancel();
  await t.fixture.whenStable();
  expect(t.dialog.open).toBe(false);
  t.open(note);
  t.cancel();
  expect(ask).toHaveBeenCalledTimes(2);
  expect(t.dialog.open).toBe(false);
});

it('comes back when the browser closes it by force, so a failed save is still told', () => {
  const t = setup();
  const closed = vi.fn();
  t.fixture.componentInstance.closed.subscribe(closed);
  const force = () => { t.dialog.close(); t.dialog.dispatchEvent(new Event('close')); t.flush(); };
  t.open();
  t.type('Một');
  t.key('Enter');
  force();
  expect(t.dialog.open).toBe(true);
  t.fails(0, {});
  expect(t.text('[role=alert]')).toBe('Chưa lưu được ghi chú. Thử lại.');
  force(); // the words are still not saved
  expect(t.dialog.open).toBe(true);
  expect(closed).not.toHaveBeenCalled();
  t.type('');
  force();
  expect(t.dialog.open).toBe(false);
  expect(closed).toHaveBeenCalledTimes(1);
  expect(t.store.hold).toHaveBeenLastCalledWith('dialog', false);
});

it('explains the limit and field errors', () => {
  const t = setup();
  t.open();
  t.type('Một');
  t.key('Enter');
  t.replies[0].error(failure(409, { error: 'quick_note_limit' }));
  t.flush();
  expect(t.text('[role=alert]')).toBe('Đã đủ 50 ghi chú. Xóa bớt rồi thử lại.');
  t.key('Enter');
  t.replies[1].error(failure(400, { error: 'validation_error', fieldErrors: { mention: ['Khách được tag không còn'] } }));
  t.flush();
  expect(t.text('[role=alert]')).toBe('Khách được tag không còn');
});

it('a refused customer leaves plain words for the next save', () => {
  const t = setup();
  t.open();
  t.type('@le');
  t.found([customer()]);
  t.key('Enter');
  t.key('Enter');
  t.replies[0].error(failure(400, { fieldErrors: { mention: ['Khách được tag không còn'] } }));
  t.flush();
  expect(t.text('.linked')).toBeNull();
  t.key('Enter');
  expect(t.api.create).toHaveBeenLastCalledWith({ text: '@Leo', mention: null, ttlHours: 24 });
});

it.each([
  [note, { customerId: '12', label: 'Leo' }],
  [{ ...note, mention: { customerId: null, label: 'Leo' } }, null],
])('turns the edit of a finished note into a new one', (existing, mention) => {
  const t = setup();
  t.open(existing);
  t.type('@Leo mai');
  t.key('Enter');
  t.replies[0].error(failure(404, { error: 'not_found' }));
  t.flush();
  expect(t.text('[role=alert]')).toBe('Ghi chú đã hết hạn hoặc đã xong. Lưu lại để tạo mới.');
  expect(t.text('h2')).toBe('Ghi chú mới');
  t.key('Enter');
  expect(t.api.create).toHaveBeenCalledWith({ text: '@Leo mai', mention, ttlHours: 24 });
});

it('a press on the backdrop closes only an untouched note', () => {
  const t = setup();
  t.open();
  t.dialog.click();
  expect(t.dialog.open).toBe(false);
  t.open();
  t.type('Một');
  t.dialog.click();
  expect(t.dialog.open).toBe(true);
});
