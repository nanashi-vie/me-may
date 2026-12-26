import { Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AttendanceApi, ShiftView } from './attendance-api';
import { displayTime, errorCode, errorMessage, localInput } from './attendance-display';

/** `datetime-local` value (Vietnam time) → ISO with the +07:00 offset. */
function toIso(local: string) {
  return (local.length === 16 ? local + ':00' : local) + '+07:00';
}

/** The ISO value to send: the original when the field still shows it, else the edited time. */
function sent(local: string, original: string | null) {
  return original && local === localInput(original) ? original : toIso(local);
}

/** Owner dialog for correcting one shift's times with a reason; errors stay inside the dialog. */
@Component({
  selector: 'app-shift-edit-dialog',
  imports: [FormsModule],
  templateUrl: './shift-edit-dialog.html',
  styleUrl: './attendance.scss',
})
export class ShiftEditDialog {
  private readonly api = inject(AttendanceApi);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  /** The saved shift as the server returned it. */
  readonly saved = output<ShiftView>();
  /** The owner unlock lapsed (423); carries the message for the PIN form. */
  readonly locked = output<string>();
  readonly shift = signal<ShiftView | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly time = displayTime;
  startedAt = '';
  endedAt = '';
  reason = '';

  open(shift: ShiftView) {
    this.shift.set(shift);
    this.startedAt = localInput(shift.startedAt);
    this.endedAt = shift.endedAt ? localInput(shift.endedAt) : '';
    this.reason = '';
    this.error.set('');
    this.dialog().nativeElement.showModal();
  }

  close() {
    if (this.busy()) return;
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
    this.shift.set(null);
  }

  /** The page locked: the dialog goes at once, even during a save. The save itself still finishes. */
  dismiss() {
    this.shift.set(null);
    this.busy.set(false);
    this.close();
  }

  /** Escape closes the dialog unless a save is in flight. */
  cancel(event: Event) {
    event.preventDefault();
    this.close();
  }

  /** Chrome closes a dialog on a second Escape without asking the page; the answer to the save still needs it. */
  closed() {
    const dialog = this.dialog().nativeElement;
    if (this.busy() && !dialog.open) dialog.showModal();
  }

  async save() {
    const shift = this.shift();
    if (!shift || this.busy()) return;
    const reason = this.reason.trim();
    if (!this.startedAt) return this.error.set('Nhập giờ vào.');
    if (shift.endedAt && !this.endedAt) return this.error.set('Ca đã kết thúc phải có giờ ra.');
    if (!reason) return this.error.set('Nhập lý do sửa ca.');
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await this.api.editShift(shift.id, {
        startedAt: sent(this.startedAt, shift.startedAt),
        endedAt: this.endedAt ? sent(this.endedAt, shift.endedAt) : null,
        reason,
        version: shift.version ?? 0,
      });
      if (this.shift() === shift) {
        this.busy.set(false);
        this.close();
      }
      this.saved.emit(result);
    } catch (error) {
      if (this.shift() !== shift) return;
      this.busy.set(false);
      if (errorCode(error) === 'owner_locked' || errorCode(error) === 'owner_pin_missing') {
        this.close();
        this.locked.emit(errorMessage(error));
      } else this.error.set(errorMessage(error));
    }
  }
}
