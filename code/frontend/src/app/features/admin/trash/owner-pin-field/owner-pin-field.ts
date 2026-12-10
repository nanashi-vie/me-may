import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { errorCode, errorMessage } from '../../attendance/attendance-display';

const PIN_ERRORS = ['incorrect_pin', 'pin_locked', 'owner_pin_missing'];

/** PIN chủ asked by every delete dialog; the dialog stays open while the PIN is refused. */
@Component({
  selector: 'app-owner-pin-field',
  imports: [RouterLink],
  template: `
    <label class="owner-pin">
      <span>PIN chủ tiệm</span>
      <input #box name="ownerPin" type="text" inputmode="numeric" autocomplete="off" maxlength="6" autofocus
        [value]="pin()" [disabled]="disabled()" [attr.aria-invalid]="error() ? true : null"
        (input)="pin.set(box.value)" (keydown.enter)="$event.preventDefault(); submitted.emit()" />
    </label>
    @if (error()) {
      <p role="alert" class="error">
        {{ error() }}
        @if (missing()) { <a routerLink="/admin/nhan-vien">Mở Hồ sơ nhân viên</a> }
      </p>
    }
  `,
  styles: `
    .owner-pin { display: grid; gap: .35rem; margin: 0 0 1rem; max-width: 12rem; font-weight: 600; }
    input { width: 100%; letter-spacing: .3em; -webkit-text-security: disc; }
  `,
})
export class OwnerPinField {
  readonly disabled = input(false);
  /** Enter in the field, same as the dialog's confirm button. */
  readonly submitted = output<void>();
  readonly pin = signal('');
  readonly error = signal('');
  readonly missing = signal(false);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  /** The typed PIN, or null after explaining what is wrong with it. */
  take(): string | null {
    this.missing.set(false);
    const valid = /^[0-9]{6}$/.test(this.pin());
    this.error.set(valid ? '' : 'Nhập PIN chủ gồm 6 chữ số.');
    if (!valid) this.box().nativeElement.focus();
    return valid ? this.pin() : null;
  }
  /** Shows the error when the server refused the PIN itself; false means the delete failed for another reason. */
  refused(error: HttpErrorResponse): boolean {
    const code = errorCode(error);
    if (!PIN_ERRORS.includes(code ?? '') && !error.error?.fieldErrors?.ownerPin) return false;
    this.error.set(errorMessage(error));
    this.missing.set(code === 'owner_pin_missing');
    this.pin.set('');
    this.box().nativeElement.value = '';
    // The dialog re-enables the field after this call.
    setTimeout(() => this.box().nativeElement.focus());
    return true;
  }
}
