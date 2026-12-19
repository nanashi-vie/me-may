import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, ViewChild, computed, inject, output, signal } from '@angular/core';
import { PublicApi } from '../../catalogue/public-api';
import { SHOP_ZALO_URL } from '../../../core/outage/outage-page';
import { FAQ_ANCHOR_ID } from '../home-faq/faq-content';
import { PublicI18n } from '../../../core/i18n/public-i18n';

@Component({
  selector: 'app-keep-dialog',
  templateUrl: './keep-dialog.html',
  styleUrl: './keep-dialog.scss',
})
export class KeepDialog {
  protected readonly i18n = inject(PublicI18n);
  @ViewChild('dialog') dialog!: ElementRef<HTMLDialogElement>;
  readonly closed = output<void>();
  readonly zaloUrl = signal(SHOP_ZALO_URL);
  readonly steps = computed(() => this.i18n.t().home.keepDialogSteps);

  private readonly document = inject(DOCUMENT);
  private readonly api = inject(PublicApi);
  private returnFocus: HTMLElement | null = null;
  private contactLoaded = false;

  open(returnFocus?: HTMLElement | null): void {
    this.returnFocus = returnFocus ?? (this.document.activeElement as HTMLElement | null);
    if (!this.contactLoaded) {
      this.contactLoaded = true;
      this.api.contact().subscribe({
        next: (c) => this.zaloUrl.set(c?.hotlineUrl || SHOP_ZALO_URL),
        error: () => {},
      });
    }
    const dialog = this.dialog?.nativeElement;
    if (typeof dialog?.showModal === 'function') dialog.showModal();
    else dialog?.setAttribute('open', '');
  }

  close(): void {
    const dialog = this.dialog?.nativeElement;
    if (typeof dialog?.close === 'function') dialog.close();
    else if (dialog) {
      dialog.removeAttribute('open');
      this.onClose();
    }
  }

  onClose(): void {
    this.closed.emit();
    if (this.returnFocus?.isConnected && !this.returnFocus.matches(':disabled')) this.returnFocus.focus();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog.nativeElement) this.close();
  }

  showFaq(): void {
    this.returnFocus = null; // focus moves to the FAQ, not back to the box
    this.close();
    const section = this.document.getElementById(FAQ_ANCHOR_ID);
    if (!section) return;
    section.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
}
