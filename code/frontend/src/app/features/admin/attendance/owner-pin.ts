import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AttendanceApi, OwnerPinStatus } from './attendance-api';
import { errorMessage } from './attendance-display';
import { Toast } from '../../../shared/toast/toast';

const blank = { password: '', pin: '', confirmPin: '' };

/** "PIN chủ tiệm": set, change or recover the owner PIN with the account password. */
@Component({
  selector: 'app-owner-pin',
  imports: [FormsModule],
  templateUrl: './owner-pin.html',
  styleUrl: './attendance.scss',
})
export class OwnerPin implements OnInit {
  private readonly api = inject(AttendanceApi);
  private readonly toast = inject(Toast);
  readonly status = signal<OwnerPinStatus | null>(null);
  readonly editing = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  form = { ...blank };

  ngOnInit() {
    void this.load();
  }

  async load() {
    try { this.status.set(await this.api.ownerPin()); }
    catch (error) { this.error.set(errorMessage(error)); }
  }

  open() {
    this.form = { ...blank };
    this.error.set('');
    this.editing.set(true);
  }

  close() {
    this.form = { ...blank };
    this.error.set('');
    this.editing.set(false);
  }

  async save() {
    if (this.busy()) return;
    if (this.form.pin !== this.form.confirmPin) {
      this.error.set('PIN nhập lại không khớp.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.setOwnerPin(this.form.password, this.form.pin);
      // Saving a PIN also ends any earlier owner unlock in this session.
      this.status.set({ set: true, unlocked: false });
      this.close();
      this.toast.show('Đã lưu PIN chủ tiệm.');
    } catch (error) {
      // The shop computer is shared: with the password left here, the next person could set a PIN of their own.
      this.form = { ...blank };
      this.error.set(errorMessage(error));
    }
    finally { this.busy.set(false); }
  }
}
