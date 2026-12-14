import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeepDialog } from './keep-dialog';
import { PublicApi } from '../../catalogue/public-api';
import { ContactConfig } from '../../catalogue/public.models';

describe('KeepDialog', () => {
  let fixture: ComponentFixture<KeepDialog>;
  let component: KeepDialog;
  let nativeDialog: HTMLDialogElement;

  function setup(contact: () => ReturnType<PublicApi['contact']>) {
    TestBed.configureTestingModule({
      imports: [KeepDialog],
      providers: [{ provide: PublicApi, useValue: { contact } }],
    });
    fixture = TestBed.createComponent(KeepDialog);
    component = fixture.componentInstance;
    fixture.detectChanges();
    nativeDialog = component.dialog.nativeElement;
    nativeDialog.showModal = vi.fn(() => nativeDialog.setAttribute('open', ''));
    nativeDialog.close = vi.fn(() => {
      nativeDialog.removeAttribute('open');
      nativeDialog.dispatchEvent(new Event('close'));
    });
    return fixture.nativeElement as HTMLElement;
  }
  const config = (c: Partial<ContactConfig>) => () => of({ hotlineUrl: null, groupUrl: null, ...c } as ContactConfig);
  const cta = (el: HTMLElement) => el.querySelector('a.primary-cta') as HTMLAnchorElement;

  afterEach(() => document.getElementById('cau-hoi-thuong-gap')?.remove());

  it('renders title, intro and 4 step titles', () => {
    const el = setup(config({}));
    expect(el.querySelector('#keep-title')?.textContent?.trim()).toBe('Keep đơn tại Mẹ Mây');
    expect(el.textContent).toContain('Chưa muốn nhận ngay?');
    expect([...el.querySelectorAll('.step-card .step-title')].map((t) => t.textContent?.trim())).toEqual([
      'Chốt sách với tiệm qua Zalo.',
      'Cọc để giữ sách.',
      'Giữ đến 14 ngày.',
      'Báo chốt đơn khi muốn nhận.',
    ]);
  });

  it('primary CTA links to contact hotline', () => {
    const el = setup(config({ hotlineUrl: 'https://zalo.me/0966075005' }));
    component.open();
    fixture.detectChanges();
    expect(cta(el).textContent?.trim()).toBe('Nhắn Zalo để keep sách');
    expect(cta(el).getAttribute('href')).toBe('https://zalo.me/0966075005');
    expect(cta(el).getAttribute('target')).toBe('_blank');
    expect(cta(el).getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('falls back to shop Zalo when contact fails', () => {
    const el = setup(() => throwError(() => new Error('503')));
    component.open();
    fixture.detectChanges();
    expect(cta(el).getAttribute('href')).toBe('https://zalo.me/0703260005');
  });

  it('falls back to shop Zalo when hotline is empty', () => {
    const el = setup(config({ hotlineUrl: null }));
    component.open();
    fixture.detectChanges();
    expect(cta(el).getAttribute('href')).toBe('https://zalo.me/0703260005');
  });

  it('secondary CTA closes and focuses FAQ heading', () => {
    const el = setup(config({}));
    const section = document.createElement('section');
    section.id = 'cau-hoi-thuong-gap';
    section.innerHTML = '<h2 tabindex="-1">FAQ</h2>';
    document.body.appendChild(section);
    const scroll = vi.fn();
    section.scrollIntoView = scroll;
    component.open();
    (el.querySelector('button.secondary-cta') as HTMLButtonElement).click();
    expect(nativeDialog.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(section.querySelector('h2'));
    expect(scroll).toHaveBeenCalled();
  });

  it('keeps focus on the FAQ heading when the browser fires close later', async () => {
    const el = setup(config({}));
    nativeDialog.close = vi.fn(() => {
      nativeDialog.removeAttribute('open');
      setTimeout(() => nativeDialog.dispatchEvent(new Event('close')));
    });
    const section = document.createElement('section');
    section.id = 'cau-hoi-thuong-gap';
    section.innerHTML = '<h2 tabindex="-1">FAQ</h2>';
    section.scrollIntoView = vi.fn();
    document.body.appendChild(section);
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    component.open(trigger);
    (el.querySelector('button.secondary-cta') as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 10));
    expect(document.activeElement).toBe(section.querySelector('h2'));
    trigger.remove();
  });

  it('secondary CTA still closes when FAQ is missing', () => {
    const el = setup(config({}));
    component.open();
    const button = el.querySelector('button.secondary-cta') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe('Xem câu hỏi thường gặp');
    expect(() => button.click()).not.toThrow();
    expect(nativeDialog.hasAttribute('open')).toBe(false);
  });
});
