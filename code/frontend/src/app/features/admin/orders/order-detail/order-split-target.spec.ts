import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { OrderApi } from '../order-api';
import { OrderSplitTarget, SplitChoice } from './order-split-target';

const row = (id: string, status: string, over: any = {}): any => ({
  id, orderCode: 'DH-000' + id, status, keepUntil: status === 'DRAFT' ? null : '2026-12-24T17:00:00Z', keepWarning: '', totalQuantity: 4, totals: { goodsTotal: 120000 }, ...over,
});
describe('OrderSplitTarget', () => {
  const order: any = { id: '116', customerId: '7', status: 'KEEPING', keepUntil: '2026-12-24T17:00:00Z' };
  async function setup(rows: any[], over: Record<string, unknown> = {}) {
    let all = rows;
    const api = {
      list: vi.fn((q: any): any => of({ items: all.filter((o) => o.status === q.status) })),
      detail: vi.fn((id: string): any => of({ ...all.find((o) => o.id === id), version: 5 })),
    };
    TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: api }] });
    const f = TestBed.createComponent(OrderSplitTarget);
    for (const [k, v] of Object.entries({ order, ...over })) f.componentRef.setInput(k, v);
    const choices: SplitChoice[] = [];
    f.componentInstance.choice.subscribe((c) => choices.push(c));
    const settle = async () => {
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();
    };
    const el = f.nativeElement as HTMLElement;
    const radios = () => [...el.querySelectorAll<HTMLInputElement>('input[type=radio]')];
    const radio = (name: string) => radios().find((r) => r.closest('label')!.textContent!.includes(name))!;
    const pick = async (name: string) => {
      radio(name).click();
      await settle();
    };
    const button = () => el.querySelector('button');
    const text = () => el.textContent!.replace(/\s+/g, ' ').trim();
    const last = () => choices.at(-1) as any;
    return { f, api, el, settle, radios, radio, pick, button, text, last, choices, now: (next: any[]) => (all = next) };
  }
  it('stays out of the way when the customer has no other open order', async () => {
    const t = await setup([row('116', 'KEEPING')]);
    await t.settle();
    expect(t.text()).toBe('');
    expect(t.f.componentInstance.alone()).toBe(true);
    expect(t.last()).toBe('NEW');
    expect(t.api.list.mock.calls.map((c: any[]) => [c[0].customerId, c[0].status, c[0].size])).toEqual([['7', 'DRAFT', 50], ['7', 'KEEPING', 50], ['7', 'READY_TO_SHIP', 50]]);
  });
  it('lists the other orders newest first and chooses nothing by itself', async () => {
    const t = await setup([row('131', 'DRAFT', { totalQuantity: 2, totals: { goodsTotal: 90000 } }), row('116', 'KEEPING'), row('150', 'KEEPING'), row('128', 'READY_TO_SHIP')]);
    await t.settle();
    expect(t.radios().map((r) => r.closest('label')!.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      'Đơn mới giữ trạng thái Đang keep, hạn 24/12/2026',
      'DH-000150 Đang keep, hạn 24/12/2026 · 4 cuốn · 120.000đ',
      'DH-000131 Nháp, chưa có hạn keep · 2 cuốn · 90.000đ',
      'DH-000128 Đang đóng gói: mở lại đơn này trước · 4 cuốn · 120.000đ',
    ]);
    expect(t.radios().map((r) => [r.checked, r.disabled])).toEqual([[false, false], [false, false], [false, false], [false, true]]);
    expect(t.last() ?? null).toBeNull();
    expect(t.api.detail).not.toHaveBeenCalled();
  });
  it('reads the chosen order before it can be used', async () => {
    const t = await setup([row('150', 'KEEPING')]);
    await t.settle();
    const answer = new Subject<any>();
    t.api.detail.mockReturnValue(answer);
    await t.pick('DH-000150');
    expect(t.last()).toBeNull();
    answer.next({ id: '150', version: 5 });
    expect(t.last()).toEqual({ id: '150', version: 5 });
    await t.pick('Đơn mới');
    expect(t.last()).toBe('NEW');
  });
  it('ignores the late answer of an order chosen before', async () => {
    const t = await setup([row('150', 'KEEPING'), row('131', 'DRAFT')]);
    await t.settle();
    const slow = new Subject<any>();
    t.api.detail.mockReturnValueOnce(slow);
    await t.pick('DH-000150');
    await t.pick('DH-000131');
    slow.next({ id: '150', version: 9 });
    expect(t.last().id).toBe('131');
  });
  it('locks kept orders for a book that is short and marks an overdue one', async () => {
    const t = await setup([row('150', 'KEEPING', { keepWarning: 'OVERDUE' }), row('131', 'DRAFT')], { short: true, order: { ...order, status: 'DRAFT', keepUntil: null } });
    await t.settle();
    expect(t.radio('DH-000150').disabled).toBe(true);
    expect(t.text()).toContain('Quá hạn');
    expect(t.text()).toContain('có sách thiếu tồn, không vào đơn keep được');
    expect(t.radio('DH-000131').disabled).toBe(false);
    expect(t.radio('Đơn mới').closest('label')!.textContent).toContain('giữ trạng thái Nháp');
  });
  it('still offers a new order when the list cannot be read, and tries again', async () => {
    const t = await setup([row('150', 'KEEPING')]);
    t.api.list.mockReturnValueOnce(throwError(() => ({ status: 500 })));
    await t.settle();
    expect(t.text()).toContain('Không tải được đơn của khách.');
    expect(t.radios()).toHaveLength(1);
    expect(t.last() ?? null).toBeNull();
    await t.pick('Đơn mới');
    expect(t.last()).toBe('NEW');
    t.button()!.click();
    await t.settle();
    expect(t.text()).not.toContain('Không tải được');
    expect(t.radios()).toHaveLength(2);
    expect(t.last()).toBe('NEW');
  });
  it('says so when the chosen order cannot be read, and tries again', async () => {
    const t = await setup([row('150', 'KEEPING')]);
    await t.settle();
    t.api.detail.mockReturnValueOnce(throwError(() => ({ status: 500 })));
    await t.pick('DH-000150');
    expect(t.text()).toContain('Không tải được DH-000150.');
    expect(t.last()).toBeNull();
    t.button()!.click();
    await t.settle();
    expect(t.last().id).toBe('150');
  });
  it('reads a changed order again and keeps it chosen', async () => {
    const t = await setup([row('150', 'KEEPING')]);
    await t.settle();
    await t.pick('DH-000150');
    t.api.detail.mockReturnValue(of({ id: '150', version: 6 }));
    t.f.componentInstance.reload();
    await t.settle();
    expect(t.radio('DH-000150').checked).toBe(true);
    expect(t.last().version).toBe(6);
  });
  it.each([
    ['gone', []],
    ['now packing', [row('150', 'READY_TO_SHIP')]],
  ])('never turns to a new order by itself when the chosen one is %s', async (_, next) => {
    const t = await setup([row('150', 'KEEPING')]);
    await t.settle();
    await t.pick('DH-000150');
    t.now(next);
    t.f.componentInstance.reload();
    await t.settle();
    expect(t.last()).toBeNull();
    expect(t.radios().some((r) => r.checked)).toBe(false);
    expect(t.radio('Đơn mới')).toBeTruthy();
  });
  it('locks the choice while saving', async () => {
    const t = await setup([row('150', 'KEEPING')], { busy: true });
    await t.settle();
    expect(t.radios().every((r) => r.disabled)).toBe(true);
  });
});
