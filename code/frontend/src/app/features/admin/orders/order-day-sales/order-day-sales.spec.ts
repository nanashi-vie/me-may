import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { DATE_PRESETS, presetRange, shopDay } from '../../../../shared/date-presets/date-presets';
import { OrderApi } from '../order-api';
import { SalesSummary } from '../order-models';
import { OrderDaySales } from './order-day-sales';

const summary = (patch: Partial<SalesSummary> = {}): SalesSummary => ({
  soldFrom: '2026-12-09',
  soldTo: '2026-12-09',
  books: 42,
  orders: 9,
  bookAmountVnd: 3150000,
  weightGrams: 18400,
  booksMissingWeight: 0,
  ...patch,
});

function setup(range: { from: string; to: string } | null = null, reply: () => Observable<SalesSummary> = () => of(summary())) {
  const auth = { epoch: signal(0) };
  const api = { salesSummary: vi.fn((_from: string, _to: string) => reply()) };
  TestBed.configureTestingModule({
    imports: [OrderDaySales],
    providers: [
      { provide: OrderApi, useValue: api },
      { provide: AuthService, useValue: auth },
    ],
  });
  const f = TestBed.createComponent(OrderDaySales);
  f.componentRef.setInput('range', range);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const text = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    f,
    api,
    auth,
    el,
    cards: () => Array.from(el.querySelectorAll('.day-card'), (c) => Array.from(c.children, text).join(' ')),
    titles: () => Array.from(el.querySelectorAll('.day-card h2'), text),
    set(r: { from: string; to: string } | null) {
      f.componentRef.setInput('range', r);
      f.detectChanges();
    },
  };
}

describe('OrderDaySales', () => {
  it('shows today by default from one call without dates', () => {
    const t = setup();
    expect(t.api.salesSummary).toHaveBeenCalledOnce();
    expect(t.api.salesSummary).toHaveBeenCalledWith('', '');
    expect(t.titles()).toEqual(['Sách bán hôm nay', 'Tổng tiền sách bán hôm nay', 'Khối lượng hôm nay']);
    expect(t.cards()).toEqual([
      'Sách bán hôm nay 42 cuốn trong 9 đơn',
      'Tổng tiền sách bán hôm nay 3.150.000đ',
      'Khối lượng hôm nay 18,4 kg',
    ]);
    const section = t.el.querySelector('section')!;
    expect(section.getAttribute('aria-label')).toBe('Sách bán trong ngày');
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
    expect(t.api.salesSummary).toHaveBeenCalledWith(r.from, r.to);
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
    next.next(summary());
    t.f.detectChanges();
    t.set({ from: '2026-12-05', to: '2026-12-05' });
    expect(t.api.salesSummary).toHaveBeenCalledOnce();
    next = new Subject<SalesSummary>();
    t.set({ from: '2026-12-06', to: '2026-12-06' });
    expect(t.api.salesSummary).toHaveBeenCalledTimes(2);
    expect(t.cards()[0]).toBe('Sách bán ngày 06/12/2026 42 cuốn trong 9 đơn');
    next.next(summary({ books: 5, orders: 1 }));
    t.f.detectChanges();
    expect(t.cards()[0]).toBe('Sách bán ngày 06/12/2026 5 cuốn trong 1 đơn');
  });

  it('says it could not load and retries on demand', () => {
    let fail = true;
    const t = setup(null, () => (fail ? throwError(() => new Error('500')) : of(summary())));
    t.f.detectChanges();
    expect(t.el.textContent).toContain('Không tải được');
    fail = false;
    (Array.from(t.el.querySelectorAll('button')).find((b) => b.textContent?.includes('Thử lại')) as HTMLButtonElement).click();
    t.f.detectChanges();
    expect(t.api.salesSummary).toHaveBeenCalledTimes(2);
    expect(t.el.textContent).not.toContain('Không tải được');
    expect(t.cards()[0]).toBe('Sách bán hôm nay 42 cuốn trong 9 đơn');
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
});
