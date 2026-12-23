import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { OrderCorrectionDialog } from './order-correction-dialog';

describe('OrderCorrectionDialog', () => {
  const summary = {
    lines: ['Bỏ Book A x1'],
    stock: [{ bookCode: 'MM-000006', title: 'Book A', delta: 1, restock: 0 }],
    totalBefore: 300000,
    totalAfter: 200000,
    due: -100000,
  };
  function setup(over: Record<string, unknown> = {}) {
    const f = TestBed.createComponent(OrderCorrectionDialog);
    f.componentRef.setInput('summary', summary);
    for (const [k, v] of Object.entries(over)) f.componentRef.setInput(k, v);
    f.detectChanges();
    const text = () => (f.nativeElement.textContent as string).replace(/\s+/g, ' ');
    const save = () => f.nativeElement.querySelector('button.primary') as HTMLButtonElement;
    return { f, c: f.componentInstance, text, save };
  }
  it('lists changes, stock moves and the money left to settle', () => {
    const { text } = setup();
    expect(text()).toContain('Bỏ Book A x1');
    expect(text()).toContain('MM-000006');
    expect(text()).toContain('+1');
    expect(text()).toContain('300.000đ → 200.000đ');
    expect(text()).toContain('Cần hoàn');
    expect(text()).toContain('100.000đ');
  });
  it('says what is still to collect', () => {
    const { text } = setup({ summary: { ...summary, totalAfter: 350000, due: 50000, stock: [{ bookCode: 'MM-000006', title: 'Book A', delta: -1, restock: 0 }] } });
    expect(text()).toContain('Còn thu');
    expect(text()).toContain('−1');
  });
  it('needs a reason and sends it trimmed', async () => {
    const { f, c, save } = setup();
    const saved = vi.fn();
    c.save.subscribe(saved);
    expect(save().disabled).toBe(true);
    const box = f.nativeElement.querySelector('textarea[name=correctionReason]') as HTMLTextAreaElement;
    expect(box.maxLength).toBe(300);
    box.value = '  Forgot one book  ';
    box.dispatchEvent(new Event('input'));
    f.detectChanges();
    expect(save().disabled).toBe(false);
    save().click();
    expect(saved).toHaveBeenCalledWith('Forgot one book');
  });
  it('says when a sold-out book is restocked before it is taken', () => {
    const { text } = setup({ summary: { ...summary, stock: [{ bookCode: 'MM-000012', title: '12', delta: 0, restock: 1, take: 1 }] } });
    expect(text()).toContain('MM-000012');
    expect(text()).toContain('tăng tồn 1, đơn lấy 1');
  });
  it('comes back with the reason when the browser force-closes it on a second Escape', () => {
    const { f } = setup();
    const box = f.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    box.value = 'Forgot one book';
    box.dispatchEvent(new Event('input'));
    f.componentRef.setInput('busy', true);
    f.detectChanges();
    const dialog = f.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.showModal = vi.fn();
    dialog.dispatchEvent(new Event('close'));
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(box.value).toBe('Forgot one book');
  });
  it('shows the error and each line error', () => {
    const { text } = setup({ error: 'Sách không còn đủ số lượng.', fieldErrors: { 'changes[0].quantity': ['Không đủ tồn MM-000008 (còn 0 cuốn)'] } });
    expect(text()).toContain('Sách không còn đủ số lượng.');
    expect(text()).toContain('Không đủ tồn MM-000008 (còn 0 cuốn)');
  });
});
