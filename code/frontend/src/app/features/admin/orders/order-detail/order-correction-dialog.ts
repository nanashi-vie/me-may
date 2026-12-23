import { afterNextRender, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CorrectionSummary } from '../order-correction';
import { vnd } from '../order-values';

/** Owner 14/12/2026: everything changed on a completed order, its stock and money, and one reason before saving. */
@Component({
  selector: 'app-order-correction-dialog',
  imports: [FormsModule],
  templateUrl: './order-correction-dialog.html',
  styleUrls: ['../orders.scss', './order-correction-dialog.scss'],
})
export class OrderCorrectionDialog {
  readonly summary = input.required<CorrectionSummary>();
  readonly busy = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Record<string, string[]>>({});
  readonly save = output<string>();
  readonly cancel = output<void>();
  readonly money = vnd;
  readonly max = 300;
  readonly reason = signal('');
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  constructor() {
    afterNextRender(() => this.show());
  }
  /** Also after a second Escape, which Chrome does not let a page refuse: only the order page removes this dialog. */
  show() {
    this.dialog()?.nativeElement.showModal?.();
  }
  /** A book title or a field name before each message; the request's own keys are not for people. */
  lineErrors() {
    return Object.entries(this.fieldErrors()).flatMap(([key, messages]) =>
      messages.map((m) => (key.startsWith('changes') || key === 'reason' ? m : `${key}: ${m}`)),
    );
  }
  submit() {
    const reason = this.reason().trim();
    if (reason && !this.busy()) this.save.emit(reason);
  }
  escape(event: Event) {
    event.preventDefault();
    if (!this.busy()) this.cancel.emit();
  }
}
