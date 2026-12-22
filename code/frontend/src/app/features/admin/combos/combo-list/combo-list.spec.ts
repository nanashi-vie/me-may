import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, Params, provideRouter, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ComboList } from './combo-list';
import { ComboApi } from '../combo-api';
import { ComboSummary } from '../combo-model';
import { AuthService } from '../../../../core/auth/auth.service';
import { Toast } from '../../../../shared/toast/toast';

const row = (over: Partial<ComboSummary> = {}): ComboSummary => ({
  id: '5', code: 'CB-000005', name: 'Combo biển', coverUrl: null, itemCount: 3, priceVnd: 350000,
  status: 'PUBLISHED', inStock: true, blockers: [], sold: false, version: 2, createdAt: '2026-12-18T00:00:00Z', ...over,
});

describe('ComboList', () => {
  function setup(items: ComboSummary[], role = 'OWNER', params: Params = {}) {
    const query = new BehaviorSubject<ParamMap>(convertToParamMap(params));
    const list = vi.fn(() => of({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 }));
    const setStatus = vi.fn(() => of({}));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ComboApi, useValue: { list, setStatus } },
        { provide: ActivatedRoute, useValue: { queryParamMap: query } },
        { provide: AuthService, useValue: { user: () => ({ role }), epoch: () => 0 } },
        Toast,
      ],
    });
    const fixture = TestBed.createComponent(ComboList);
    fixture.detectChanges();
    return { fixture, list, setStatus, query, el: fixture.nativeElement as HTMLElement };
  }

  const rowMenu = (t: ReturnType<typeof setup>) => {
    t.el.querySelector<HTMLButtonElement>('tbody .actions-menu-toggle')!.click();
    t.fixture.detectChanges();
    return Array.from(t.el.querySelectorAll('[role="menuitem"]'), (i) => i.textContent!.trim());
  };

  it('shows blocking codes for a combo that ran out', () => {
    const { el } = setup([row({ inStock: false, blockers: [{ bookCode: 'MM-000101', title: 'A', reason: 'OUT_OF_STOCK' }] })]);
    expect(el.textContent).toContain('Hết: MM-000101');
  });

  it('shows Còn đủ and sold state', () => {
    const { el } = setup([row({ sold: true })]);
    expect(el.textContent).toContain('Còn đủ');
    expect(el.querySelector('tbody')?.textContent).toContain('Có');
  });

  it('hides write actions from STAFF', () => {
    const { el } = setup([row()], 'STAFF');
    expect(Array.from(el.querySelectorAll('tbody button')).length).toBe(0);
    expect(el.textContent).not.toContain('Tạo combo');
    expect(el.textContent).toContain('Xem');
  });

  it('duplicates through the source query', () => {
    const { fixture } = setup([row()]);
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.componentInstance.duplicate(row());
    expect(nav).toHaveBeenCalledWith(['/admin/combo/moi'], { queryParams: { nguon: '5' } });
  });

  it('toggles publish status with the row version', () => {
    const { fixture, setStatus } = setup([row()]);
    fixture.componentInstance.toggle(row());
    expect(setStatus).toHaveBeenCalledWith('5', 2, 'HIDDEN');
  });
  it('offers Chuyển về Ẩn on a retired row to the OWNER only', () => {
    const owner = setup([row({ status: 'RETIRED' })]);
    expect(rowMenu(owner)).toEqual(['Nhân bản', 'Chuyển về Ẩn']);
    owner.el.querySelectorAll<HTMLElement>('[role="menuitem"]')[1].click();
    expect(owner.setStatus).toHaveBeenCalledWith('5', 2, 'HIDDEN');
    TestBed.resetTestingModule();
    const staff = setup([row({ status: 'RETIRED' })], 'STAFF');
    expect(staff.el.querySelector('app-action-menu')).toBeNull();
  });
  it('keeps Sửa on the row and moves the other actions behind ⋮', () => {
    const t = setup([row()]);
    expect(t.el.querySelector('tbody .actions a')?.textContent?.trim()).toBe('Sửa');
    expect(rowMenu(t)).toEqual(['Nhân bản', 'Ẩn', 'Lưu trữ']);
    t.el.querySelectorAll<HTMLElement>('[role="menuitem"]')[1].click();
    expect(t.setStatus).toHaveBeenCalledWith('5', 2, 'HIDDEN');
  });
  it('restores the filters from the URL on load and on back', () => {
    const { fixture, list, query, el } = setup([row()], 'OWNER', { q: 'biển', status: 'HIDDEN', stock: 'OUT', page: '2' });
    expect(list).toHaveBeenLastCalledWith({ q: 'biển', status: 'HIDDEN', stock: 'OUT', page: 2, size: 20 });
    const selects = el.querySelectorAll('select');
    expect((el.querySelector('input[type=search]') as HTMLInputElement).value).toBe('biển');
    expect(selects[0].value).toBe('HIDDEN');
    expect(selects[1].value).toBe('OUT');
    query.next(convertToParamMap({ status: 'NOPE', page: '-1' }));
    fixture.detectChanges();
    expect(list).toHaveBeenLastCalledWith({ q: '', status: '', stock: '', page: 0, size: 20 });
  });

  it('writes filter changes and pages to the URL, back to page 0 on a new filter', () => {
    vi.useFakeTimers();
    try {
      const { fixture } = setup([row()], 'OWNER', { stock: 'IN', page: '3' });
      const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const c = fixture.componentInstance;
      c.change({ status: 'PUBLISHED' });
      expect(nav).toHaveBeenLastCalledWith([], expect.objectContaining({
        queryParams: { q: null, status: 'PUBLISHED', stock: 'IN', page: null },
      }));
      c.search('bi');
      c.search('biển');
      vi.advanceTimersByTime(300);
      expect(nav).toHaveBeenCalledTimes(2);
      expect(nav).toHaveBeenLastCalledWith([], expect.objectContaining({
        queryParams: { q: 'biển', status: null, stock: 'IN', page: null },
      }));
      c.goto(4);
      expect(nav).toHaveBeenLastCalledWith([], expect.objectContaining({
        queryParams: { q: null, status: null, stock: 'IN', page: 4 },
      }));
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the text just typed when a select changes before the search fires', () => {
    vi.useFakeTimers();
    try {
      const { fixture, el } = setup([row()], 'OWNER', { page: '3' });
      const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const input = el.querySelector<HTMLInputElement>('input[type=search]')!;
      input.value = 'biển';
      input.dispatchEvent(new Event('input'));
      const status = el.querySelectorAll('select')[0];
      status.value = 'HIDDEN';
      status.dispatchEvent(new Event('change'));
      expect(nav).toHaveBeenCalledTimes(1);
      expect(nav).toHaveBeenLastCalledWith([], expect.objectContaining({
        queryParams: { q: 'biển', status: 'HIDDEN', stock: null, page: null },
      }));
      vi.advanceTimersByTime(1000);
      expect(nav).toHaveBeenCalledTimes(1);
      fixture.componentInstance.search('mây');
      fixture.componentInstance.goto(2);
      expect(nav).toHaveBeenLastCalledWith([], expect.objectContaining({
        queryParams: { q: 'mây', status: null, stock: null, page: null },
      }));
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not navigate after the list is left, nor while another page is opening', () => {
    vi.useFakeTimers();
    try {
      const { fixture } = setup([row()]);
      const router = TestBed.inject(Router);
      const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
      const opening = vi.spyOn(router, 'currentNavigation' as never) as unknown as { mockReturnValue(v: unknown): void; mockRestore(): void };
      opening.mockReturnValue({ id: 1 });
      fixture.componentInstance.search('biển');
      vi.advanceTimersByTime(1000);
      expect(nav).not.toHaveBeenCalled();
      opening.mockReturnValue(null);
      fixture.componentInstance.search('biển xanh');
      fixture.destroy();
      vi.advanceTimersByTime(1000);
      expect(nav).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('drops the answer of an older filter that arrives late', () => {
    const { fixture, list, query, el } = setup([row()]);
    const older = new Subject<never>(), newer = new Subject<never>();
    const answer = (name: string) => ({ items: [row({ name })], page: 0, size: 20, totalElements: 1, totalPages: 1 }) as never;
    list.mockReturnValueOnce(older).mockReturnValueOnce(newer);
    query.next(convertToParamMap({ q: 'cũ' }));
    query.next(convertToParamMap({ q: 'mới' }));
    newer.next(answer('Combo mới'));
    older.next(answer('Combo cũ'));
    fixture.detectChanges();
    expect(el.querySelector('tbody')!.textContent).toContain('Combo mới');
    expect(el.querySelector('tbody')!.textContent).not.toContain('Combo cũ');
  });

  it('keeps the reason on screen after a 409 reloads the list', () => {
    const { fixture, list, setStatus, el } = setup([row()]);
    setStatus.mockReturnValueOnce(throwError(() => ({ status: 409, error: {} })) as never);
    fixture.componentInstance.toggle(row());
    fixture.detectChanges();
    expect(list).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Combo đã đổi ở phiên khác');
  });

  it('stays on the page when the typed text is undone', () => {
    vi.useFakeTimers();
    try {
      const { fixture } = setup([row()], 'OWNER', { q: 'biển', page: '3' });
      const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      fixture.componentInstance.search('biển x');
      fixture.componentInstance.search('biển');
      vi.advanceTimersByTime(300);
      expect(nav).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
