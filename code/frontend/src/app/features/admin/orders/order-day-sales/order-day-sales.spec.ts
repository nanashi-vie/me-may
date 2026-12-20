import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { DATE_PRESETS, presetRange, shopDay } from '../../../../shared/date-presets/date-presets';
import { OrderApi } from '../order-api';
import { defaultOrderFilter, LotPick, OrderFilter, SalesSummary } from '../order-models';
import { lotQuery } from '../order-list/order-groups';
import { OrderDaySales } from './order-day-sales';

const summary = (patch: Partial<SalesSummary> = {}): SalesSummary => ({
  soldFrom: shopDay(),
  soldTo: shopDay(),
  books: 42,
  orders: 9,
  bookAmountVnd: 3150000,
  weightGrams: 18400,
  booksMissingWeight: 0,
  ...patch,
});

/** The server echoes the days it counted; empty means today. */
const echo = (from: string, to: string) =>
  of(summary(from || to ? { soldFrom: from || null, soldTo: to || null } : {}));
function setup(
  range: { from: string; to: string } | null = null,
  reply: (from: string, to: string) => Observable<SalesSummary> = echo,
  lot: LotPick | null = null,
  patch: Partial<OrderFilter> = {},
) {
  const auth = { epoch: signal(0) };
  const api = { salesSummary: vi.fn((q: Record<string, string>) => reply(q['soldFrom'] ?? '', q['soldTo'] ?? '')) };
  let current: OrderFilter = { ...defaultOrderFilter(), soldFrom: range?.from ?? '', soldTo: range?.to ?? '', ...lotQuery(lot), ...patch };
  TestBed.configureTestingModule({
    imports: [OrderDaySales],
    providers: [
      { provide: OrderApi, useValue: api },
      { provide: AuthService, useValue: auth },
    ],
  });
  const f = TestBed.createComponent(OrderDaySales);
  f.componentRef.setInput('filter', current);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const text = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    f,
    api,
    auth,
    el,
    cards: () => Array.from(el.querySelectorAll('.day-card'), (c) => Array.from(c.children, text).join(' ')),
    titles: () => Array.from(el.querySelectorAll('.day-card .card-title'), text),
    lots: () =>
      Array.from(el.querySelectorAll('.day-card-box'), (c) => Array.from(c.querySelectorAll('.card-lots button'), text)),
    lotButton: (label: string) =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('.card-lots button')).find((b) => text(b).startsWith(label))!,
    set(r: { from: string; to: string } | null) {
      this.change({ soldFrom: r?.from ?? '', soldTo: r?.to ?? '' });
    },
    change(p: Partial<OrderFilter>) {
      f.componentRef.setInput('filter', (current = { ...current, ...p }));
      f.detectChanges();
    },
  };
}

describe('OrderDaySales', () => {
  it('shows today by default from one call without dates', () => {
    const t = setup();
    expect(t.api.salesSummary).toHaveBeenCalledOnce();
    expect(t.api.salesSummary).toHaveBeenCalledWith({});
    expect(t.titles()).toEqual(['Sách bán hôm nay', 'Tổng tiền sách bán hôm nay', 'Khối lượng hôm nay']);
    expect(t.cards()).toEqual([
      'Sách bán hôm nay 42 cuốn trong 9 đơn',
      'Tổng tiền sách bán hôm nay 3.150.000đ',
      'Khối lượng hôm nay 18,4 kg',
    ]);
    const section = t.el.querySelector('section')!;
    expect(section.getAttribute('aria-label')).toBe('Số sách bán');
    expect(t.el.querySelector('[aria-live="polite"]')).toBeTruthy();
  });

  it.each([
    [() => presetRange(DATE_PRESETS[1]), 'Sách bán hôm qua'],
    [() => ({ from: '2026-12-05', to: '2026-12-05' }), 'Sách bán ngày 05/12/2026'],
    [() => ({ from: '2026-12-01', to: '2026-12-05' }), 'Sách bán 01/12 – 05/12/2026'],
    [() => ({ from: '2025-12-30', to: '2026-01-02' }), 'Sách bán 30/12/2025 – 02/01/2026'],
    [() => ({ from: '2026-12-01', to: '' }), 'Sách bán từ 01/12/2026'],
    [() => ({ from: '', to: '2026-12-05' }), 'Sách bán đến 05/12/2026'],
    [() => ({ from: shopDay(), to: shopDay() }), 'Sách bán hôm nay'],
  ])('names the day range %#', (range, title) => {
    const r = range();
    const t = setup(r);
    expect(t.titles()[0]).toBe(title);
    expect(t.api.salesSummary).toHaveBeenCalledWith({ ...(r.from && { soldFrom: r.from }), ...(r.to && { soldTo: r.to }) });
  });

  it.each([
    [950, '950 g'],
    [0, '0 g'],
    [18400, '18,4 kg'],
    [2000, '2 kg'],
    [1234500, '1.234,5 kg'],
  ])('writes %i grams as %s', (grams, shown) => {
    const t = setup(null, () => of(summary({ weightGrams: grams })));
    expect(t.cards()[2]).toBe('Khối lượng hôm nay ' + shown);
  });

  it('makes every card a toggle that hands over the days it counted', () => {
    const t = setup({ from: '2026-12-01', to: '2026-12-05' });
    const picked: unknown[] = [];
    t.f.componentInstance.pick.subscribe((r) => picked.push(r));
    const buttons = Array.from(t.el.querySelectorAll<HTMLButtonElement>('button.day-card'));
    expect(buttons).toHaveLength(3);
    expect(buttons.map((b) => b.type)).toEqual(['button', 'button', 'button']);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'true']);
    buttons[2].click();
    expect(picked).toEqual([{ from: '2026-12-01', to: '2026-12-05' }]);
    t.set(null);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false']);
  });

  it('hands over today when nothing is loaded yet', () => {
    const t = setup(null, () => new Subject<SalesSummary>());
    const picked: unknown[] = [];
    t.f.componentInstance.pick.subscribe((r) => picked.push(r));
    t.el.querySelector<HTMLButtonElement>('button.day-card')!.click();
    expect(picked).toEqual([{ from: shopDay(), to: shopDay() }]);
  });

  it('counts books still missing a weight', () => {
    const t = setup(null, () => of(summary({ booksMissingWeight: 2 })));
    expect(t.cards()[2]).toBe('Khối lượng hôm nay 18,4 kg 2 cuốn chưa có khối lượng');
    expect(t.el.querySelector('.missing-weight')).toBeTruthy();
  });

  it('shows zeros instead of hiding them', () => {
    const t = setup(null, () => of(summary({ books: 0, orders: 0, bookAmountVnd: 0, weightGrams: 0 })));
    expect(t.cards()).toEqual(['Sách bán hôm nay 0 cuốn trong 0 đơn', 'Tổng tiền sách bán hôm nay 0đ', 'Khối lượng hôm nay 0 g']);
  });

  it('asks again only when the range really changes and keeps the old numbers while loading', () => {
    let next = new Subject<SalesSummary>();
    const t = setup({ from: '2026-12-05', to: '2026-12-05' }, () => next);
    next.next(summary({ soldFrom: '2026-12-05', soldTo: '2026-12-05' }));
    t.f.detectChanges();
    t.set({ from: '2026-12-05', to: '2026-12-05' });
    expect(t.api.salesSummary).toHaveBeenCalledOnce();
    next = new Subject<SalesSummary>();
    t.set({ from: '2026-12-06', to: '2026-12-06' });
    expect(t.api.salesSummary).toHaveBeenCalledTimes(2);
    // The old numbers stay under the old days' name until the new ones arrive.
    expect(t.cards()[0]).toBe('Sách bán ngày 05/12/2026 42 cuốn trong 9 đơn');
    next.next(summary({ soldFrom: '2026-12-06', soldTo: '2026-12-06', books: 5, orders: 1 }));
    t.f.detectChanges();
    expect(t.cards()[0]).toBe('Sách bán ngày 06/12/2026 5 cuốn trong 1 đơn');
  });

  it('never names the old numbers after the newly chosen days when that load fails', () => {
    let fail = false;
    const t = setup(null, (from, to) => (fail ? throwError(() => new Error('500')) : echo(from, to)));
    fail = true;
    t.set({ from: '2026-12-01', to: '2026-12-01' });
    expect(t.cards()[0]).toBe('Sách bán hôm nay 42 cuốn trong 9 đơn');
    expect(t.el.textContent).toContain('Không tải được');
  });
  it('names a summary fetched yesterday as yesterday once the day turns', () => {
    const yesterday = presetRange(DATE_PRESETS[1]).from;
    const t = setup(null, () => of(summary({ soldFrom: yesterday, soldTo: yesterday })));
    expect(t.titles()[0]).toBe('Sách bán hôm qua');
  });
  it('says it could not load and retries on demand', () => {
    let fail = true;
    const t = setup(null, (from, to) => (fail ? throwError(() => new Error('500')) : echo(from, to)));
    t.f.detectChanges();
    expect(t.el.textContent).toContain('Không tải được');
    fail = false;
    (Array.from(t.el.querySelectorAll('button')).find((b) => b.textContent?.includes('Thử lại')) as HTMLButtonElement).click();
    t.f.detectChanges();
    expect(t.api.salesSummary).toHaveBeenCalledTimes(2);
    expect(t.el.textContent).not.toContain('Không tải được');
    expect(t.cards()[0]).toBe('Sách bán hôm nay 42 cuốn trong 9 đơn');
  });

  it('says in each card that nothing loaded when there are no numbers yet', () => {
    const t = setup(null, () => throwError(() => new Error('500')));
    expect(t.cards()).toEqual(['Sách bán hôm nay Chưa tải được', 'Tổng tiền sách bán hôm nay Chưa tải được', 'Khối lượng hôm nay Chưa tải được']);
  });
  it('counts again on demand with the same days', () => {
    const t = setup({ from: '2026-12-01', to: '2026-12-02' });
    t.f.componentInstance.reload();
    expect(t.api.salesSummary).toHaveBeenCalledTimes(2);
    expect(t.api.salesSummary).toHaveBeenLastCalledWith({ soldFrom: '2026-12-01', soldTo: '2026-12-02' });
  });

  it('drops the numbers of another session at once', () => {
    let next = new Subject<SalesSummary>();
    const t = setup(null, () => next);
    next.next(summary());
    t.f.detectChanges();
    next = new Subject<SalesSummary>();
    t.auth.epoch.set(1);
    t.f.detectChanges();
    expect(t.api.salesSummary).toHaveBeenCalledTimes(2);
    expect(t.el.textContent).not.toContain('42 cuốn');
  });

  describe('tabs and order dates', () => {
    const all = () => of(summary({ soldFrom: null, soldTo: null, allDates: true }));
    it.each<[Partial<OrderFilter>, string, object]>([
      [{ group: 'KEEPING' }, 'Đang keep · tất cả các ngày', { group: 'KEEPING' }],
      [{ group: 'KEEPING', keepWarning: 'OVERDUE' }, 'Đang keep · Quá hạn · tất cả các ngày', { group: 'KEEPING', keepWarning: 'OVERDUE' }],
      [{ group: 'PACKING', packing: 'UNCHECKED', lot: 'Lô A' }, 'Đang đóng gói · Chưa đối chiếu · Lô A · tất cả các ngày', { group: 'PACKING', packing: 'UNCHECKED', lot: 'Lô A' }],
      [{ createdFrom: '2026-07-01', createdTo: '2026-12-20' }, 'đơn tạo 01/07 – 20/12/2026', { createdFrom: '2026-07-01', createdTo: '2026-12-20' }],
      [{ group: 'COMPLETED', completedFrom: '2026-12-05', completedTo: '2026-12-05' }, 'Hoàn tất · đơn bàn giao ngày 05/12/2026', { group: 'COMPLETED', completedFrom: '2026-12-05', completedTo: '2026-12-05' }],
    ])('counts and names %j', (patch, words, query) => {
      const t = setup(null, all, null, patch);
      expect(t.api.salesSummary).toHaveBeenCalledWith({ ...query, all: 'true' });
      expect(t.titles()).toEqual(['Sách bán ' + words, 'Tổng tiền sách bán ' + words, 'Khối lượng ' + words]);
    });
    it('keeps the book-added days inside a tab', () => {
      const t = setup({ from: '2026-12-01', to: '2026-12-05' }, echo, null, { group: 'KEEPING' });
      expect(t.api.salesSummary).toHaveBeenCalledWith({ group: 'KEEPING', soldFrom: '2026-12-01', soldTo: '2026-12-05' });
      expect(t.titles()[0]).toBe('Sách bán Đang keep · 01/12 – 05/12/2026');
    });
    it('does not call cancelled books sales', () => {
      const t = setup(null, all, null, { group: 'CLOSED' });
      expect(t.titles()).toEqual(['Sách hủy/hoàn', 'Tiền sách hủy/hoàn', 'Khối lượng hủy/hoàn'].map((x) => x + ' · tất cả các ngày'));
      expect(t.el.querySelector('.day-cards.closed')).not.toBeNull();
      t.change({ status: 'RETURNED' });
      expect(t.titles()[1]).toBe('Tiền sách đã hoàn đơn · tất cả các ngày');
      t.change({ group: 'KEEPING', status: 'ALL' });
      expect(t.el.querySelector('.day-cards.closed')).toBeNull();
    });
    it('can be clicked only where that changes the list', () => {
      const t = setup();
      const card = () => t.el.querySelector<HTMLButtonElement>('button.day-card')!;
      expect(card().disabled).toBe(false);
      t.change({ createdFrom: '2026-12-01' });
      expect(card().disabled).toBe(true);
      expect(card().hasAttribute('aria-pressed')).toBe(false);
      t.change({ createdFrom: '', group: 'KEEPING' });
      expect(card().disabled).toBe(true);
      t.change({ lot: 'Lô A' });
      expect(card().disabled).toBe(false);
    });
    it('ignores search, order, page and reversed dates', () => {
      const t = setup();
      t.change({ q: 'Lan', sort: 'created_asc', page: 3 });
      t.change({ createdFrom: '2026-12-05', createdTo: '2026-12-01' });
      expect(t.api.salesSummary).toHaveBeenCalledOnce();
      expect(t.titles()[0]).toBe('Sách bán hôm nay');
    });
  });

  describe('lots', () => {
    const row = (label: string | null, books: number) => ({ label, books, bookAmountVnd: books * 10000, weightGrams: books * 500, booksMissingWeight: 0 });
    const withLots = (...lots: ReturnType<typeof row>[]) => () => of(summary({ lots }));
    it('lists lots in the same order on every card', () => {
      const t = setup(null, withLots(row('Lô A', 10), row('T11', 6), row(null, 3)));
      expect(t.lots()).toEqual([
        ['Lô A 10', 'Lô T11 6', 'Chưa có lô 3'],
        ['Lô A 100.000đ', 'Lô T11 60.000đ', 'Chưa có lô 30.000đ'],
        ['Lô A 5 kg', 'Lô T11 3 kg', 'Chưa có lô 1,5 kg'],
      ]);
    });
    it('shows three lots, then all of them on every card at once', () => {
      const t = setup(null, withLots(...['A', 'B', 'C', 'D', 'E'].map((l, i) => row('Lô ' + l, 9 - i)), row(null, 20)));
      expect(t.lots()[0]).toEqual(['Lô A 9', 'Lô B 8', 'Lô C 7', 'Xem thêm 2 lô', 'Chưa có lô 20']);
      const more = t.el.querySelectorAll('.day-card-box')[1].querySelector<HTMLButtonElement>('.more-lots')!;
      expect(more.getAttribute('aria-expanded')).toBe('false');
      more.click();
      t.f.detectChanges();
      for (const card of t.lots()) expect(card).toHaveLength(7);
      expect(t.lots()[0].slice(3)).toEqual(['Lô D 6', 'Lô E 5', 'Thu gọn', 'Chưa có lô 20']);
    });
    it('shows lot weights to the gram so they add up to the figure', () => {
      const w = (label: string, weightGrams: number) => ({ ...row(label, 1), weightGrams });
      const t = setup(null, () => of(summary({ weightGrams: 2505, lots: [w('Lô A', 1250), w('Lô B', 1255)] })));
      expect(t.lots()[2]).toEqual(['Lô A 1,25 kg', 'Lô B 1,255 kg']);
      expect(t.cards()[2]).toContain('2,5 kg');
    });
    it('shows no lots when none was recorded', () => {
      expect(setup(null, withLots(row(null, 4))).el.querySelector('.card-lots')).toBeNull();
      TestBed.resetTestingModule();
      expect(setup().el.querySelector('.card-lots')).toBeNull();
    });
    it.each([
      [{ lot: 'Lô A' }, false, 'Sách bán Lô A · hôm nay'],
      [{ lot: 'T11' }, false, 'Sách bán Lô T11 · hôm nay'],
      [{ lot: 'Lô A' }, true, 'Sách bán Lô A · tất cả các ngày'],
      [{ noLot: true as const }, true, 'Sách bán chưa có lô · tất cả các ngày'],
    ])('names the lot and the days it counted %#', (lot, allDates, title) => {
      const days = allDates ? { soldFrom: null, soldTo: null } : {};
      const t = setup(null, () => of(summary({ ...days, allDates, lots: [] })), lot);
      expect(t.titles()[0]).toBe(title);
      expect(t.api.salesSummary).toHaveBeenCalledWith({ ...('lot' in lot ? lot : { noLot: 'true' }), all: 'true' });
    });
    it('keeps the old title until the numbers of the new lot arrive', () => {
      let next = new Subject<SalesSummary>();
      const t = setup(null, () => next);
      next.next(summary());
      next = new Subject<SalesSummary>();
      t.change({ lot: 'Lô A' });
      expect(t.titles()[0]).toBe('Sách bán hôm nay');
      next.next(summary({ soldFrom: null, soldTo: null, allDates: true, books: 5 }));
      t.f.detectChanges();
      expect(t.cards()[0]).toBe('Sách bán Lô A · tất cả các ngày 5 cuốn trong 9 đơn');
      t.change({ lot: 'Lô A' });
      expect(t.api.salesSummary).toHaveBeenCalledTimes(2);
    });
    it('hands over the lot with the days of the card, outside the card button', () => {
      const t = setup({ from: '2026-12-01', to: '2026-12-05' }, (from, to) => of(summary({ soldFrom: from, soldTo: to, lots: [row('T11', 2), row(null, 1)] })));
      const picked: unknown[] = [];
      t.f.componentInstance.pickLot.subscribe((r) => picked.push(r));
      const cardClicks: unknown[] = [];
      t.f.componentInstance.pick.subscribe((r) => cardClicks.push(r));
      t.lotButton('Lô T11').click();
      t.lotButton('Chưa có lô').click();
      const range = { from: '2026-12-01', to: '2026-12-05' };
      expect(picked).toEqual([{ range, lot: { lot: 'T11' } }, { range, lot: { noLot: true } }]);
      expect(cardClicks).toEqual([]);
      expect(t.el.querySelector('button button')).toBeNull();
    });
  });
});
