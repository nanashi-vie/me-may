import { TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { shopDay } from '../../../../shared/date-presets/date-presets';
import { OrderApi } from '../order-api';
import { ComboPick } from '../order-models';
import { OrderComboForm } from './order-combo-form';

const book = (n: number, over: object = {}) => ({
  bookCopyId: String(n), bookCode: 'MM-00000' + n, title: 'Sách ' + n, coverUrl: null,
  priceMinVnd: 60000, priceMaxVnd: 80000, salePriceVnd: null, referenceVnd: 80000, weightG: 200 + n,
  stock: 2, publication: 'PUBLISHED', trashed: false, sharedWith: [], ...over,
});
const combo = (over: object = {}): ComboPick => ({
  id: '3', code: 'CB-000003', name: 'Combo biển xanh', priceVnd: 150000, status: 'PUBLISHED',
  books: [{ book: book(1), unitPriceVnd: 50000 }, { book: book(2), unitPriceVnd: 50000 }, { book: book(3), unitPriceVnd: 50000 }],
  ...over,
} as ComboPick);

function setup(inputs: Record<string, unknown> = {}, picks: ComboPick[] = [combo()]) {
  const api = { comboPicker: vi.fn((_q: string) => of(picks)), lots: vi.fn(() => of([])), createLot: vi.fn() };
  TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: api }] });
  const f = TestBed.createComponent(OrderComboForm);
  const values = { lots: ['Lô 1', 'Lô 12/2026'], lotLabel: 'Lô 1', soldOn: '2026-12-19', keeping: false, locked: false, ...inputs };
  for (const [k, v] of Object.entries(values)) f.componentRef.setInput(k, v);
  const saved = vi.fn();
  f.componentInstance.saved.subscribe(saved);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const text = () => el.textContent!.replace(/\s+/g, ' ');
  const submit = () => Array.from(el.querySelectorAll('button')).find((b) => b.textContent!.trim() === 'Thêm vào đơn') as HTMLButtonElement;
  /** Clicks the first combo; the fields fill in once the form settles. */
  const pick = async () => {
    (el.querySelector('.combo-result') as HTMLButtonElement).click();
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
  };
  /** Types into a field the way the owner does, so the view notices. */
  const type = (name: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(`input[name=${name}]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    f.detectChanges();
  };
  return { f, c: f.componentInstance, api, el, text, submit, pick, type, saved };
}

describe('OrderComboForm', () => {
  it('lists the combos that can be sold and shows the split price on each book once one is picked', async () => {
    const { api, text, el, pick, f } = setup();
    expect(api.comboPicker).toHaveBeenCalledWith('');
    expect(text()).toContain('CB-000003');
    await pick();
    expect(el.querySelectorAll('.combo-line').length).toBe(3);
    expect(text()).toContain('MM-000001');
    expect(text()).toContain('Còn bán 2');
    expect(text()).toContain('3 cuốn · Tổng 150.000đ');
    expect(text()).not.toContain('Khác giá combo');
    expect((el.querySelector('input[name=price0]') as HTMLInputElement).value).toBe('50.000');
    expect(f.componentInstance.picked()?.id).toBe('3');
  });

  it('allows a total that differs from the combo price and says so', async () => {
    const { text, submit, pick, type } = setup();
    await pick();
    type('price0', '70000');
    expect(text()).toContain('Tổng 170.000đ');
    expect(text()).toContain('Khác giá combo 150.000đ, vẫn thêm được.');
    expect(submit().disabled).toBe(false);
  });

  it('names the book that ran out and blocks adding', async () => {
    const { submit, pick, text } = setup({}, [combo({ books: [{ book: book(1), unitPriceVnd: 50000 }, { book: book(2, { stock: 0 }), unitPriceVnd: 50000 }] })]);
    await pick();
    expect(text()).toContain('MM-000002');
    expect(text()).toContain('Hết hàng');
    expect(submit().disabled).toBe(true);
  });

  it('does not send without a lot, with an unlisted lot, or a missing weight on a keeping order', async () => {
    const noLot = setup({ lotLabel: '' });
    await noLot.pick();
    expect(noLot.submit().disabled).toBe(true);
    TestBed.resetTestingModule();
    const unlisted = setup({ lotLabel: 'Lô gõ nhầm' });
    await unlisted.pick();
    expect(unlisted.submit().disabled).toBe(true);
    TestBed.resetTestingModule();
    const draft = setup({}, [combo({ books: [{ book: book(1, { weightG: null }), unitPriceVnd: 50000 }, { book: book(2), unitPriceVnd: 50000 }] })]);
    await draft.pick();
    expect(draft.submit().disabled).toBe(false);
    TestBed.resetTestingModule();
    const keeping = setup({ keeping: true }, [combo({ books: [{ book: book(1, { weightG: null }), unitPriceVnd: 50000 }, { book: book(2), unitPriceVnd: 50000 }] })]);
    await keeping.pick();
    expect(keeping.submit().disabled).toBe(true);
    keeping.type('weight0', '180');
    expect(keeping.submit().disabled).toBe(false);
  });

  it('sends no weight for a draft book without one; the server fills it from the book (OrderComboTest)', async () => {
    const { pick, submit, saved } = setup({}, [combo({ books: [{ book: book(1, { weightG: null }), unitPriceVnd: 50000 }, { book: book(2), unitPriceVnd: 50000 }] })]);
    await pick();
    submit().click();
    expect(saved.mock.calls[0][0].items.map((i: { unitWeightGrams: number | null }) => i.unitWeightGrams)).toEqual([null, 202]);
  });

  it('emits the combo, each book with its edited price and weight, the lot and the date', async () => {
    const { pick, submit, saved, type } = setup();
    await pick();
    type('price1', '45000');
    submit().click();
    expect(saved).toHaveBeenCalledExactlyOnceWith({
      comboId: '3',
      items: [
        { bookCopyId: '1', unitPriceVnd: 50000, unitWeightGrams: 201 },
        { bookCopyId: '2', unitPriceVnd: 45000, unitWeightGrams: 202 },
        { bookCopyId: '3', unitPriceVnd: 50000, unitWeightGrams: 203 },
      ],
      soldOn: '2026-12-19',
      lotLabel: 'Lô 1',
    });
  });

  it('shows the server refusal on the book it names', async () => {
    const { f, pick, el } = setup();
    await pick();
    f.componentRef.setInput('errors', { 'items[1].bookCopyId': ['MM-000002 đã hết.'] });
    f.detectChanges();
    expect(el.querySelectorAll('.combo-line')[1].textContent).toContain('MM-000002 đã hết.');
  });

  it('drops the picked combo after it changed but keeps the lot and the date', async () => {
    const { c, f, pick, text, el } = setup();
    await pick();
    c.lot.set('Lô 12/2026');
    c.reselect();
    f.detectChanges();
    expect(c.picked()).toBeNull();
    expect(el.querySelectorAll('.combo-line').length).toBe(0);
    expect(c.lot()).toBe('Lô 12/2026');
    expect(c.date()).toBe('2026-12-19');
    expect(text()).toContain('CB-000003');
  });

  it('says so when the combos did not load', () => {
    const api = { comboPicker: vi.fn(() => throwError(() => ({ status: 500 }))), lots: vi.fn(() => NEVER), createLot: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: api }] });
    const f = TestBed.createComponent(OrderComboForm);
    for (const [k, v] of Object.entries({ lots: [], lotLabel: '', soldOn: shopDay(), keeping: false, locked: false })) f.componentRef.setInput(k, v);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Chưa tải được combo');
  });
});
