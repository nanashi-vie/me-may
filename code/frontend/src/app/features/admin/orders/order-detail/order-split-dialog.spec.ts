import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { OrderSplitDialog } from './order-split-dialog';

describe('OrderSplitDialog', () => {
  const order: any = {
    orderCode: 'DH-000149', customerNameSnapshot: 'Reader', status: 'KEEPING', keepUntil: '2026-12-30T17:00:00Z', shippingFee: null, totalQuantity: 4,
    totals: { goodsTotal: 1200000, paidAmount: 1200000 },
  };
  const lines = [
    { itemId: 'a', title: 'Squash', unitPriceVnd: 300000, max: 1, quantity: 1 },
    { itemId: 'b', title: 'Donkey', unitPriceVnd: 100000, max: 2, quantity: 2 },
  ];
  async function setup(over: Record<string, unknown> = {}) {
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
    return { f, el, text, go, type, money, saved, cancelled };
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
