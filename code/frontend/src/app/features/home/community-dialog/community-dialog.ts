import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { PublicI18n } from '../../../core/i18n/public-i18n';

export const COMMUNITY_URL = 'https://zalo.me/g/mwzwwq694';

@Component({
  selector: 'app-community-dialog',
  templateUrl: './community-dialog.html',
  styleUrl: './community-dialog.scss',
})
export class CommunityDialog {
  protected readonly i18n = inject(PublicI18n);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private returnFocus: HTMLElement | null = null;
  readonly url = COMMUNITY_URL;
  readonly qrSource = signal('');
  readonly qrFailed = signal(false);
  readonly copyStatus = signal<'idle' | 'copied' | 'failed'>('idle');
  readonly copyMessage = computed(() => {
    const s = this.copyStatus();
    if (s === 'copied') return this.i18n.t().home.communityDialogCopied;
    if (s === 'failed') return this.i18n.t().home.communityDialogCopyFailed;
    return '';
  });
  readonly copying = signal(false);

  open(trigger: HTMLElement): boolean {
    const dialog = this.dialog().nativeElement;
    if (typeof dialog.showModal !== 'function') return false;
    if (dialog.open) return true;

    this.returnFocus = trigger;
    this.copyStatus.set('idle');
    dialog.showModal();
    if (!this.qrSource()) void this.generateQr();
    return true;
  }

  // Not inline in the template: Angular preventDefaults when a handler returns false,
  // which would cancel clicks on the Zalo Web link.
  onBackdropClick(event: MouseEvent): void {
    const dialog = this.dialog().nativeElement;
    if (event.target === dialog) dialog.close();
  }

  onClose(): void {
    const trigger = this.returnFocus;
    this.returnFocus = null;
    if (trigger?.isConnected) trigger.focus();
  }

  async copy(): Promise<void> {
    if (this.copying()) return;
    const dialog = this.dialog().nativeElement;
    this.copyStatus.set('idle');
    this.copying.set(true);
    try {
      const clipboard = dialog.ownerDocument.defaultView?.navigator.clipboard;
      if (!clipboard) throw new Error('Clipboard unavailable');
      await clipboard.writeText(this.url);
      if (dialog.open) this.copyStatus.set('copied');
    } catch {
      if (dialog.open) {
        this.copyStatus.set('failed');
      }
    } finally {
      this.copying.set(false);
    }
  }

  private async generateQr(): Promise<void> {
    this.qrFailed.set(false);
    try {
      const { default: qrcode } = await import('qrcode-generator');
      const qr = qrcode(0, 'M');
      qr.addData(this.url);
      qr.make();
      this.qrSource.set(qr.createDataURL(6));
    } catch {
      this.qrFailed.set(true);
    }
  }
}
