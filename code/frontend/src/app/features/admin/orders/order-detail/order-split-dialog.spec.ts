import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { OrderApi } from '../order-api';
import { OrderSplitDialog } from './order-split-dialog';

describe('OrderSplitDialog', () => {
  const order: any = {
    id: '149', customerId: '7', orderCode: 'DH-000149', customerNameSnapshot: 'Reader', status: 'KEEPING', keepUntil: '2026-12-30T17:00:00Z', shippingFee: null, totalQuantity: 4,
    totals: { goodsTotal: 1200000, paidAmount: 1200000 },
  };
  const lines = [
    { itemId: 'a', title: 'Squash', unitPriceVnd: 300000, max: 1, quantity: 1 },
    { itemId: 'b', title: 'Donkey', unitPriceVnd: 100000, max: 2, quantity: 2 },
  ];
  const other: any = {
    id: '150', orderCode: 'DH-000150', status: 'KEEPING', keepUntil: '2026-12-24T17:00:00Z', keepWarning: '', totalQuantity: 1, version: 5, shippingFee: 30000,
    recipientName: 'Friend', recipientPhone: '0912345678', shippingAddress: '2 Other street', totals: { goodsTotal: 200000, paidAmount: 50000 },
  };
  async function setup(over: Record<string, unknown> = {}, others: any[] = []) {
    const api = { list: vi.fn((q: any) => of({ items: others.filter((o) => o.status === q.status) })), detail: vi.fn((id: string) => of(others.find((o) => o.id === id))) };
    TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: api }] });
    const f = TestBed.createComponent(OrderSplitDialog);
    for (const [k, v] of Object.entries({ order, lines, ...over })) f.componentRef.setInput(k, v);
    const settle = async () => {
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();
    };
    await settle();
    const el = f.nativeElement as HTMLElement;
    const text = () => el.textContent!.replace(/\s+/g, ' ');
    const go = () => el.querySelector('button.primary') as HTMLButtonElement;
    const type = async (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await settle();
    };
    const money = () => el.querySelector<HTMLInputElement>('input[name=transferAmount]');
    const saved = vi.fn();
    const cancelled = vi.fn();
    f.componentInstance.save.subscribe(saved);
    f.componentInstance.cancel.subscribe(cancelled);
    const pick = async (name: string) => {
      [...el.querySelectorAll<HTMLInputElement>('input[type=radio]')].find((r) => r.closest('label')!.textContent!.includes(name))!.click();
      await settle();
    };
    const heading = () => el.querySelector('h2')!.textContent!.trim();
    const columns = () => [...el.querySelectorAll('.split-result tr')].map((r) => r.children[2].textContent!.trim());
    return { f, api, el, text, go, type, money, saved, cancelled, pick, heading, columns, settle };
  }
  it('explains the new order and suggests the money that belongs to the books', async () => {
    const { text, money, go, saved } = await setup();
    expect(text()).toContain('Tách 3 cuốn sang đơn mới');
    expect(text()).toContain('Khách: Reader · đơn mới giữ trạng thái Đang keep, hạn 30/12/2026');
    expect(money()!.value).toBe('500.000');
    go().click();
    expect(saved).toHaveBeenCalledWith({ items: [{ itemId: 'a', quantity: 1 }, { itemId: 'b', quantity: 2 }], transferAmount: 500000 });
  });
  it('follows the number of copies until the owner types an amount', async () => {
    const { text, money, type } = await setup();
    await type('input[name="quantity-b"]', '1');
    expect(text()).toContain('Tách 2 cuốn sang đơn mới');
    expect(money()!.value).toBe('400.000');
    await type('input[name=transferAmount]', '100000');
    expect(text()).toContain('Còn thu');
    expect(text()).toContain('Cần hoàn 300.000đ');
    await type('input[name="quantity-b"]', '2');
    expect(money()!.value).toBe('100.000');
  });
  it('hides the money when nothing was received and sends zero', async () => {
    const { money, go, saved } = await setup({ order: { ...order, totals: { goodsTotal: 1200000, paidAmount: 0 } } });
    expect(money()).toBeNull();
    go().click();
    expect(saved.mock.calls[0][0].transferAmount).toBe(0);
  });
  it.each([
    ['input[name="quantity-b"]', '0'],
    ['input[name="quantity-b"]', '3'],
    ['input[name="quantity-b"]', ''],
    ['input[name="quantity-b"]', '1.5'],
    ['input[name=transferAmount]', '1200001'],
    ['input[name=transferAmount]', ''],
  ])('does not send %s = "%s"', async (selector, value) => {
    const { go, type } = await setup();
    expect(go().disabled).toBe(false);
    await type(selector, value);
    expect(go().disabled).toBe(true);
  });
  it('keeps at least one copy in the old order', async () => {
    const { go, text } = await setup({ order: { ...order, totalQuantity: 3 } });
    expect(go().disabled).toBe(true);
    expect(text()).toContain('Đơn cũ phải còn ít nhất một cuốn.');
  });
  it('waits for a choice when the customer has another open order', async () => {
    const { heading, go, columns, pick, saved } = await setup({}, [other]);
    expect(heading()).toBe('Tách 3 cuốn');
    expect(go().disabled).toBe(true);
    expect(columns()).toEqual(['Đơn nhận sách', '—', '—', '—', '—']);
    await pick('Đơn mới');
    expect(heading()).toBe('Tách 3 cuốn sang đơn mới');
    expect(go().textContent!.trim()).toBe('Tách đơn');
    go().click();
    expect(saved.mock.calls[0][0]).toEqual({ items: [{ itemId: 'a', quantity: 1 }, { itemId: 'b', quantity: 2 }], transferAmount: 500000 });
  });
  it('shows the chosen order after the move and sends its version', async () => {
    const { heading, go, columns, pick, saved, text } = await setup({}, [other]);
    await pick('DH-000150');
    expect(heading()).toBe('Chuyển 3 cuốn sang DH-000150');
    expect(text()).toContain('Chuyển tiền đã nhận sang DH-000150 (VNĐ)');
    expect(columns()).toEqual(['Đơn DH-000150', '700.000đ', '30.000đ', '550.000đ', '180.000đ']);
    expect(go().textContent!.trim()).toBe('Chuyển sách');
    go().click();
    expect(saved.mock.calls[0][0]).toEqual({
      items: [{ itemId: 'a', quantity: 1 }, { itemId: 'b', quantity: 2 }],
      transferAmount: 500000,
      target: { id: '150', orderCode: 'DH-000150', version: 5 },
    });
  });
  it('warns when the parcel goes to someone else, and still lets it through', async () => {
    const mine = { ...order, recipientName: 'Reader', recipientPhone: '0912345678', shippingAddress: '1 Home street' };
    const { pick, text, go } = await setup({ order: mine }, [other, { ...other, id: '151', orderCode: 'DH-000151', recipientName: 'READER', shippingAddress: null }]);
    await pick('DH-000150');
    expect(text()).toContain('DH-000150 giao tới người nhận hoặc địa chỉ khác: Friend · 0912345678 · 2 Other street');
    expect(go().disabled).toBe(false);
    await pick('DH-000151');
    expect(text()).not.toContain('địa chỉ khác');
  });
  it('keeps what was typed when another order is chosen or the chosen one has changed', async () => {
    const { f, api, type, pick, money, el, saved, go, settle } = await setup({}, [other]);
    await type('input[name="quantity-b"]', '1');
    await type('input[name=transferAmount]', '70000');
    await pick('Đơn mới');
    await pick('DH-000150');
    api.detail.mockReturnValue(of({ ...other, version: 6 }));
    f.componentRef.setInput('fieldErrors', { targetOrderId: ['DH-000150 vừa được sửa ở nơi khác.'] });
    await settle();
    expect(el.textContent).toContain('DH-000150 vừa được sửa ở nơi khác.');
    expect(el.querySelector<HTMLInputElement>('input[name="quantity-b"]')!.value).toBe('1');
    expect(money()!.value).toBe('70.000');
    go().click();
    expect(saved.mock.calls[0][0]).toMatchObject({ transferAmount: 70000, target: { id: '150', version: 6 } });
  });
  it('locks kept orders when a chosen book is short', async () => {
    const { el } = await setup({ lines: [{ ...lines[0], short: true }, lines[1]] }, [other]);
    expect([...el.querySelectorAll<HTMLInputElement>('input[type=radio]')].map((r) => r.disabled)).toEqual([false, true]);
  });
  it('comes back when the browser force-closes it on a second Escape', async () => {
    const { el } = await setup({ busy: true });
    const dialog = el.querySelector('dialog')!;
    dialog.showModal = vi.fn();
    dialog.dispatchEvent(new Event('close'));
    expect(dialog.showModal).toHaveBeenCalledOnce();
  });
  it('closes on Escape unless it is saving, and shows refusals', async () => {
    const { f, el, cancelled, text } = await setup({ error: 'Không lưu được.', fieldErrors: { transferAmount: ['Giá trị không hợp lệ'] } });
    expect(text()).toContain('Không lưu được.');
    expect(text()).toContain('Giá trị không hợp lệ');
    el.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(cancelled).toHaveBeenCalledOnce();
    f.componentRef.setInput('busy', true);
    f.detectChanges();
    el.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(cancelled).toHaveBeenCalledOnce();
  });
});
