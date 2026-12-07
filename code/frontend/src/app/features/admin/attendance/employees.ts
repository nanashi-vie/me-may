import { Component, ElementRef, HostListener, inject, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AttendanceApi, Employee } from './attendance-api';
import { clockTime, closingTime, errorMessage } from './attendance-display';
import { OwnerPin } from './owner-pin';
import { Toast } from '../../../shared/toast/toast';

const empty = { fullName: '', phone: '', startedOn: '', pin: '', active: true, ownerPin: '' };

@Component({
  imports: [FormsModule, OwnerPin],
  templateUrl: './employees.html',
  styleUrl: './attendance.scss',
})
export class Employees implements OnInit {
  private readonly api = inject(AttendanceApi);
  private readonly router = inject(Router);
  readonly employees = signal<Employee[]>([]);
  readonly error = signal('');
  private readonly toast = inject(Toast);
  private readonly navigationNotice = this.router.currentNavigation()?.extras.state?.['attendanceNotice'];
  private readonly deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deletion');
  readonly busy = signal(false);
  readonly menuEmployee = signal<number | null>(null);
  readonly deleting = signal<Employee | null>(null);
  readonly deleteError = signal('');
  creating = false;
  editing: Employee | null = null;
  resetting: Employee | null = null;
  form = { ...empty };
  newPin = '';
  proofPin = '';
  resetWithOwnerPin = false;
  deleteOwnerPin = '';

  ngOnInit() {
    if (typeof this.navigationNotice === 'string' && this.navigationNotice) this.toast.show(this.navigationNotice);
    void this.load();
  }

  async load() {
    this.busy.set(true);
    this.error.set('');
    try { this.employees.set(await this.api.employees()); }
    catch (error) { this.error.set(errorMessage(error)); }
    finally { this.busy.set(false); }
  }

  /** Open shift line: "Đang làm từ 08:35", or "Cần kiểm tra · từ 08:35" once 20:30 of its start day has passed. */
  shiftStatus(employee: Employee) {
    const startedAt = employee.openShiftStartedAt;
    if (!startedAt) return null;
    const review = Date.now() >= closingTime(startedAt);
    return { review, text: review ? `Cần kiểm tra · từ ${clockTime(startedAt)}` : `Đang làm từ ${clockTime(startedAt)}` };
  }

  add() {
    this.select(null);
    this.creating = true;
  }

  open(employee: Employee) {
    if (employee.active) void this.router.navigate(['/admin/nhan-vien', employee.id, 'cham-cong']);
    else this.select(employee);
  }

  toggleMenu(id: number) {
    if (!this.busy()) this.menuEmployee.update((current) => current === id ? null : id);
  }

  @HostListener('document:click', ['$event.target'])
  closeOutsideMenu(target: EventTarget | null) {
    if (target instanceof Element && !target.closest('.employee-actions')) this.menuEmployee.set(null);
  }

  select(employee: Employee | null) {
    this.creating = false;
    this.menuEmployee.set(null);
    this.editing = employee;
    this.resetting = null;
    this.newPin = '';
    this.proofPin = '';
    this.resetWithOwnerPin = false;
    this.form = employee ? {
      fullName: employee.fullName, phone: employee.phone ?? '',
      startedOn: employee.startedOn ?? '', active: employee.active, pin: '', ownerPin: '',
    } : { ...empty };
    this.error.set('');
  }

  reset(employee: Employee) {
    this.select(employee);
    this.resetting = employee;
  }

  useOwnerPinForReset() {
    this.resetWithOwnerPin = true;
    this.proofPin = '';
  }

  confirmRemove(employee: Employee) {
    this.menuEmployee.set(null);
    if (this.busy()) return;
    this.deleteOwnerPin = '';
    this.deleteError.set('');
    this.deleting.set(employee);
    this.deleteDialog().nativeElement.showModal();
  }

  cancelRemove() {
    const dialog = this.deleteDialog().nativeElement;
    if (dialog.open) dialog.close();
    this.deleting.set(null);
    this.deleteOwnerPin = '';
  }

  async remove() {
    const employee = this.deleting();
    if (this.busy() || !employee) return;
    this.busy.set(true);
    this.deleteError.set('');
    try {
      await this.api.remove(employee.id, this.deleteOwnerPin);
      this.cancelRemove();
      this.employees.update((list) => list.filter((item) => item.id !== employee.id));
      if (this.editing?.id === employee.id) this.select(null);
      this.toast.show(`Đã xóa hồ sơ ${employee.fullName}.`);
    } catch (error) { this.deleteError.set(errorMessage(error)); }
    finally { this.busy.set(false); }
  }

  async save() {
    if (this.busy() || (!this.creating && !this.editing)) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { fullName, phone, startedOn, active, pin, ownerPin } = this.form;
      const fields = { fullName, phone: phone || null, startedOn: startedOn || null };
      if (this.resetting) {
        const proof = this.resetWithOwnerPin ? { ownerPin: this.proofPin } : { oldPin: this.proofPin };
        await this.api.reset(this.resetting.id, this.newPin, proof);
        this.select(this.resetting);
        this.toast.show('Đã đặt lại PIN.');
      } else {
        const saved = this.editing
          ? await this.api.edit(this.editing.id, { ...fields, active, version: this.editing.version, ownerPin })
          : await this.api.create({ ...fields, pin });
        this.employees.update((list) => list.some((item) => item.id === saved.id)
          ? list.map((item) => item.id === saved.id ? saved : item) : [...list, saved]);
        this.select(saved);
        this.toast.show(`Đã lưu hồ sơ ${saved.fullName}.`);
      }
    } catch (error) { this.error.set(errorMessage(error)); }
    finally { this.busy.set(false); }
  }
}
