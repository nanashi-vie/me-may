import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Confirm, discard } from './confirm';

@Component({ template: '' })
class Page {}

describe('Confirm', () => {
  const shown = () => document.querySelectorAll<HTMLDialogElement>('dialog.confirm');
  const box = () => shown()[0];
  const button = (label: string) =>
    [...box().querySelectorAll('button')].find((b) => b.textContent!.trim() === label)!;
  const archive = { title: 'Lưu trữ CB-1?', text: 'Combo sẽ ngừng hiện với khách.', yes: 'Lưu trữ' };
  let confirm: Confirm;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'a', component: Page }, { path: 'b', component: Page }])],
    });
    confirm = TestBed.inject(Confirm);
  });
  afterEach(() => {
    shown().forEach((dialog) => dialog.querySelector<HTMLButtonElement>('.confirm-close')!.click());
    document.querySelectorAll('.host-under-test').forEach((e) => e.remove());
  });

  it('names the dialog by its question and describes it by the text', () => {
    void confirm.ask(archive);
    expect(box().open).toBe(true);
    expect(box().getAttribute('role')).toBe('alertdialog');
    const named = (attr: string) => document.getElementById(box().getAttribute(attr)!)!.textContent!.trim();
    expect(named('aria-labelledby')).toBe('Lưu trữ CB-1?');
    expect(named('aria-describedby')).toBe('Combo sẽ ngừng hiện với khách.');
  });

  it('is true only for the named action, and leaves nothing behind', async () => {
    const answer = confirm.ask(archive);
    button('Lưu trữ').click();
    expect(await answer).toBe(true);
    expect(shown()).toHaveLength(0);
  });

  it.each([
    ['the cancel button', () => button('Quay lại').click()],
    ['the ✕', () => box().querySelector<HTMLButtonElement>('.confirm-close')!.click()],
    ['Escape', () => {
      box().removeAttribute('open');
      box().dispatchEvent(new Event('close'));
    }],
    ['the page behind', () => box().dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 5 }))],
  ])('is false for %s', async (_name, act) => {
    const answer = confirm.ask(archive);
    box().getBoundingClientRect = () => new DOMRect(100, 100, 400, 300);
    act();
    expect(await answer).toBe(false);
    expect(shown()).toHaveLength(0);
  });

  it('stays open for a click on its own frame', () => {
    void confirm.ask(archive);
    box().getBoundingClientRect = () => new DOMRect(100, 100, 400, 300);
    box().dispatchEvent(new MouseEvent('click', { clientX: 105, clientY: 105 }));
    expect(shown()).toHaveLength(1);
  });

  it('ignores the second click of the double click that opened it', () => {
    void confirm.ask(archive);
    box().getBoundingClientRect = () => new DOMRect(100, 100, 400, 300);
    box().dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 5, detail: 2 }));
    button('Lưu trữ').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    expect(shown()).toHaveLength(1);
  });

  it('puts Enter on cancel when something would be lost, on the action otherwise', () => {
    void confirm.ask(archive);
    expect(document.activeElement).toBe(button('Lưu trữ'));
    void confirm.ask(discard('Bill đang sửa chưa được lưu.'));
    expect(document.activeElement).toBe(button('Ở lại'));
    expect(box().classList.contains('danger')).toBe(true);
    expect([...box().querySelectorAll('.confirm-actions button')].map((b) => b.textContent!.trim())).toEqual(['Ở lại', 'Bỏ thay đổi']);
  });

  it('answers no to an open question when another one is asked', async () => {
    const first = confirm.ask(archive);
    void confirm.ask(discard('Khác'));
    expect(await first).toBe(false);
    expect(shown()).toHaveLength(1);
  });

  it('answers no when the page changes underneath, but not when only its tab does', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/a');
    const answer = confirm.ask(archive);
    await router.navigateByUrl('/a?tab=bill');
    expect(shown()).toHaveLength(1);
    await router.navigateByUrl('/b');
    expect(await answer).toBe(false);
    expect(shown()).toHaveLength(0);
  });

  // Chrome closes a dialog on Escape without asking when nothing was clicked or typed since the last one.
  it('comes back on top of a form that was closed by force and shows itself again', async () => {
    const onTop: Element[] = [];
    const proto = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
    const real = { showModal: proto.showModal, close: proto.close };
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
      onTop.push(this);
    };
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      setTimeout(() => this.dispatchEvent(new Event('close')));
    };
    try {
      const form = document.createElement('dialog');
      form.className = 'host-under-test';
      form.innerHTML = '<button>×</button>';
      form.addEventListener('close', () => {
        form.showModal();
        form.querySelector('button')!.focus();
      });
      document.body.append(form);
      let answer: boolean | undefined;
      void confirm.ask(discard('Dòng sách đang nhập chưa được lưu.')).then((yes) => (answer = yes));
      form.close();
      await new Promise((r) => setTimeout(r, 30));
      expect(onTop.at(-1)).toBe(box());
      expect(document.activeElement).toBe(button('Ở lại'));
      expect(answer).toBeUndefined();
      button('Bỏ thay đổi').click();
      await Promise.resolve();
      expect(answer).toBe(true);
    } finally {
      Object.assign(proto, real);
    }
  });

  it('opens inside the themed page, so it takes its colours', () => {
    const page = document.createElement('div');
    page.className = 'host-under-test';
    page.setAttribute('data-theme', 'dark');
    document.body.append(page);
    void confirm.ask(archive);
    expect(page.contains(box())).toBe(true);
  });
});
