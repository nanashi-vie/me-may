import { Component, ElementRef, input, output, viewChild } from '@angular/core';

export interface ConfirmQuestion {
  title: string;
  text?: string;
  /** What the action does, such as "Xóa clip"; never just "OK". */
  yes: string;
  no?: string;
  /** Something would be lost: red, and Enter cancels. */
  danger?: boolean;
}

/** Drawn by `Confirm`; nothing else should use it. */
@Component({
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.scss',
})
export class ConfirmDialog {
  readonly question = input.required<ConfirmQuestion>();
  readonly answered = output<boolean>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly yes = viewChild.required<ElementRef<HTMLButtonElement>>('yes');
  private readonly no = viewChild.required<ElementRef<HTMLButtonElement>>('no');

  /** Called again while open, it brings the question back on top. */
  open() {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close?.();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    (this.question().danger ? this.no() : this.yes()).nativeElement.focus();
  }

  close() {
    this.dialog().nativeElement.close?.();
  }

  /** Escape; the browser reports late, so this may be the closing in `open`, long shown again. */
  onClosed() {
    if (!this.dialog().nativeElement.open) this.answered.emit(false);
  }

  /** The second click of a double click on the button that opened this may land here. */
  accept(event: MouseEvent) {
    if (event.detail < 2) this.answered.emit(true);
  }

  onClick(event: MouseEvent) {
    const dialog = this.dialog().nativeElement;
    if (event.target !== dialog || event.detail > 1) return;
    const frame = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= frame.left && event.clientX <= frame.right && event.clientY >= frame.top && event.clientY <= frame.bottom;
    if (!inside) this.answered.emit(false);
  }
}
