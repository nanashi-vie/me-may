import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { BookApi } from '../book-api';
import { BookQueue } from './book-queue';
import { Toast } from '../../../../shared/toast/toast';

const SIZE = 3;
/** The server's list: newest change first, a page holds three. */
function setup(ids: string[], bookId: string) {
  const rows = [...ids];
  const list = vi.fn((filter: { page?: number; focusId?: string }) => {
    const at = rows.indexOf(filter.focusId ?? '');
    const page = at < 0 ? (filter.page ?? 0) : Math.floor(at / SIZE);
    return of({
      items: rows.slice(page * SIZE, (page + 1) * SIZE).map((id) => ({ id, title: 'Sách ' + id, bookCode: 'MM-' + id })),
      page, size: SIZE, totalElements: rows.length, totalPages: Math.ceil(rows.length / SIZE),
    });
  });
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: BookApi, useValue: { list } }] });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(BookQueue);
  fixture.componentRef.setInput('bookId', bookId);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return {
    fixture, queue: fixture.componentInstance, root, list, rows,
    column: () => root.querySelector('.queue-column') as HTMLElement,
    opened: () => navigate.mock.calls.map(([path]) => (path as string[])[1]),
    /** Saving moves a book to the top, or out of the list when nothing is missing any more. */
    save: (id: string, stays: boolean) => {
      rows.splice(rows.indexOf(id), 1);
      if (stays) rows.unshift(id);
    },
  };
}

describe('BookQueue', () => {
  beforeEach(() => localStorage.clear());

  it('shows the page the open book is on and marks it', () => {
    const t = setup(['a', 'b', 'c', 'd', 'e'], 'e');
    expect(t.list).toHaveBeenLastCalledWith(expect.objectContaining({ unpublishedOnly: true, focusId: 'e' }));
    expect([...t.column().querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      expect.stringContaining('MM-d'), expect.stringContaining('MM-e'),
    ]);
    expect(t.column().querySelector('[aria-current="page"]')!.textContent).toContain('MM-e');
  });

  it.each([true, false])('opens the book right after the current one, not the first (still in the list: %s)', async (stays) => {
    const t = setup(['a', 'b', 'c', 'd'], 'b');
    t.save('b', stays);
    await t.queue.goNext('b');
    expect(t.opened()).toEqual(['c']);
  });

  it.each([true, false])('goes on to the next page after the last book of a page (still in the list: %s)', async (stays) => {
    const t = setup(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 'f');
    t.save('f', stays);
    await t.queue.goNext('f');
    expect(t.opened()).toEqual(['g']);
  });

  it('stays and says so when nothing comes after', async () => {
    const t = setup(['a', 'b'], 'b');
    t.save('b', false);
    await t.queue.goNext('b');
    expect(t.opened()).toEqual([]);
    expect(TestBed.inject(Toast).message()).toBe('Hàng chờ không còn cuốn nào phía sau.');
  });

  it('starts at the top of the list for a book that is not in it', async () => {
    const t = setup(['a', 'b'], 'x');
    await t.queue.goNext('x');
    expect(t.opened()).toEqual(['a']);
  });

  it('follows the group and the search on screen', async () => {
    const t = setup(['a', 'b'], 'a');
    t.queue.choose(true);
    t.queue.search.setValue(' gấu ');
    t.queue.find();
    expect(t.list).toHaveBeenLastCalledWith({ missingOnly: true, q: 'gấu', page: 0 });
    await t.queue.goNext('a');
    expect(t.opened()).toEqual(['b']);
  });

  it('says that the book is saved when the next one cannot be read', async () => {
    const t = setup(['a', 'b', 'c', 'd'], 'c');
    t.list.mockReturnValue(throwError(() => new Error('mạng')) as never);
    await t.queue.goNext('c');
    expect(t.opened()).toEqual([]);
    expect(TestBed.inject(Toast).items()[0]).toMatchObject({ text: 'Đã lưu, nhưng chưa tải được cuốn tiếp theo.', tone: 'error' });
  });

  it('does not leave when another book was opened meanwhile', async () => {
    const t = setup(['a', 'b'], 'a');
    t.fixture.componentRef.setInput('bookId', 'b');
    await t.queue.goNext('a');
    expect(t.opened()).toEqual([]);
  });

  it('remembers the switch and the folded column in the browser', () => {
    const t = setup(['a'], 'a');
    const next = t.column().querySelector<HTMLInputElement>('input[role="switch"]')!;
    expect(next.checked).toBe(false);
    next.click();
    (t.column().querySelector('.queue-fold') as HTMLButtonElement).click();
    t.fixture.detectChanges();
    expect(t.root.querySelector('.queue-column')).toBeNull();
    expect(JSON.parse(localStorage.getItem('memay.book-queue.v1')!)).toEqual({ closed: true, next: true });

    TestBed.resetTestingModule();
    const again = setup(['a'], 'a');
    expect(again.root.querySelector('.queue-column')).toBeNull();
    expect(again.queue.prefs.next()).toBe(true);
  });
});
