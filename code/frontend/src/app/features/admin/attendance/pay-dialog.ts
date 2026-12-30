import { Component, computed, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Confirm, discard } from '../../../shared/confirm/confirm';
import { Toast, ToastHost } from '../../../shared/toast/toast';
import { VndInput } from '../books/vnd-input';
import { AttendanceApi, PayBonus, PayMonthData, PayRow } from './attendance-api';
import { errorCode, errorMessage, isLocked } from './attendance-display';
import { defaultPayMonth, payMonthRange, payMonths } from './pay-month';

const MAX_RATE = 10_000_000;
const MAX_BONUS = 1_000_000_000;
const MAX_BONUSES = 20;

interface Line {
  id: number;
  label: string;
  amountVnd: number | null;
}

/** Owner dialog for the hourly rate and the bonuses of one employee in one pay month. */
@Component({
  selector: 'app-pay-dialog',
  imports: [FormsModule, ToastHost, VndInput],
  templateUrl: './pay-dialog.html',
  styleUrls: ['./attendance.scss', './pay-dialog.scss'],
})
export class PayDialog {
  private readonly api = inject(AttendanceApi);
  private readonly confirm = inject(Confirm);
  private readonly toast = inject(Toast);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  /** The owner unlock lapsed (423); carries the message for the PIN form. */
  readonly locked = output<string>();
  private readonly today = signal('');
  /** The chosen pay month (YYYY-MM); empty while the dialog is closed. */
  readonly month = signal('');
  readonly data = signal<PayMonthData | null>(null);
  readonly failed = signal(false);
  readonly saving = signal(false);
  /** The loaded pay the form was filled from. */
  readonly row = signal<PayRow | null>(null);
  readonly rate = signal<number | null>(null);
  readonly lines = signal<Line[]>([]);
  /** A list, so the template draws new inputs for each row: unreadable text typed into the old ones goes with them. */
  readonly rows = computed(() => { const row = this.row(); return row ? [row] : []; });
  readonly presets = computed(() => this.today() ? payMonths(this.today()).map((month) => ({ month: month.to.slice(0, 7), label: month.label })) : []);
  readonly maxBonuses = MAX_BONUSES;
  readonly standalone = { standalone: true };
  readonly range = payMonthRange;
  private lastLine = 0;
  /** Only the latest load may fill the form. */
  private request = 0;
  /** Whose pay a load should show, kept while there is no row to read it from. */
  private wanted: number | null = null;

  /** `employeeId` null: the first employee of the list. */
  open(today: string, employeeId: number | null) {
    this.today.set(today);
    const start = defaultPayMonth(today);
    this.dialog().nativeElement.showModal();
    void this.load(payMonths(today).find((month) => month.key === start)!.to.slice(0, 7), employeeId);
  }

  /** The page locked: the dialog goes at once, even during a save. The save itself still finishes. */
  dismiss() {
    this.request++;
    this.month.set('');
    this.data.set(null);
    this.row.set(null);
    this.lines.set([]);
    this.rate.set(null);
    this.saving.set(false);
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
  }

  async close() {
    if (!this.saving() && await this.leave()) this.dismiss();
  }

  cancel(event: Event) {
    event.preventDefault();
    void this.close();
  }

  /** Chrome closes a dialog on a second Escape without asking the page. Unsaved typing, or a save on its way, brings it back. */
  closed() {
    const dialog = this.dialog().nativeElement;
    if (!this.month() || dialog.open) return;
    if (this.saving() || this.dirty()) dialog.showModal();
    else this.dismiss();
  }

  async pickMonth(month: string) {
    if (month !== this.month() && !this.saving() && await this.leave()) await this.load(month);
  }

  async pickEmployee(select: HTMLSelectElement) {
    const next = this.data()?.rows.find((row) => row.employeeId === Number(select.value));
    if (next && await this.leave()) this.fill(next);
    // Staying changes no signal, so the list would keep showing the other name.
    else select.value = String(this.row()?.employeeId ?? '');
  }

  async load(month = this.month(), employeeId = this.row()?.employeeId ?? this.wanted) {
    const request = ++this.request;
    this.wanted = employeeId;
    this.month.set(month);
    this.data.set(null);
    this.row.set(null);
    this.failed.set(false);
    try {
      const data = await this.api.payMonth(month);
      if (request !== this.request) return;
      this.data.set(data);
      const row = employeeId === null ? data.rows[0] : data.rows.find((entry) => entry.employeeId === employeeId);
      if (row) this.fill(row);
      // Never someone else instead: their pay would be saved by mistake.
      else if (data.rows.length) this.toast.error(`Nhân viên này không có ca, lịch hay thưởng trong tháng công ${payMonthRange(month)}. Chọn tháng khác hoặc người khác.`);
    } catch (error) {
      if (request !== this.request) return;
      if (isLocked(error)) this.lock(error);
      else this.failed.set(true);
    }
  }

  addLine() {
    this.lines.update((lines) => [...lines, { id: ++this.lastLine, label: '', amountVnd: null }]);
  }

  editLine(id: number, change: Partial<Line>) {
    this.lines.update((lines) => lines.map((line) => line.id === id ? { ...line, ...change } : line));
  }

  removeLine(id: number) {
    this.lines.update((lines) => lines.filter((line) => line.id !== id));
  }

  async save() {
    const row = this.row();
    if (!row || this.saving()) return;
    const month = this.month();
    const rate = this.rate();
    if (!rate || rate > MAX_RATE) return this.missing('Nhập lương giờ từ 1đ đến 10.000.000đ.', this.input('rate'));
    for (const line of this.lines()) {
      const label = this.input('label-' + line.id);
      const amount = this.input('amount-' + line.id);
      // The amount box is read as typed: "100k" is no amount, yet the line is not empty.
      if (!line.label.trim() && !amount?.value) continue;
      const bad = !line.label.trim() ? label : !line.amountVnd || line.amountVnd > MAX_BONUS ? amount : null;
      if (bad) return this.missing('Nhập đủ tên và số tiền của từng khoản thưởng.', bad);
    }
    this.saving.set(true);
    try {
      const saved = await this.api.savePay(month, row.employeeId, { hourlyRateVnd: rate, bonuses: this.bonuses() as PayBonus[], version: row.version });
      if (this.row() !== row) return;
      this.data.update((data) => data && { ...data, rows: data.rows.map((entry) => entry.employeeId === saved.employeeId ? saved : entry) });
      this.fill(saved);
      this.saving.set(false);
      this.toast.show(`Đã lưu lương của ${row.name}, tháng công ${payMonthRange(month)}.`);
    } catch (error) {
      if (this.row() !== row) return;
      this.saving.set(false);
      if (isLocked(error)) this.lock(error);
      else if (errorCode(error) === 'version_conflict') {
        await this.load();
        if (this.row()) this.toast.error(`Lương của ${row.name} vừa được sửa ở nơi khác. Đã tải bản mới, kiểm tra rồi lưu lại.`);
      } else this.toast.error(errorMessage(error));
    }
  }

  private fill(row: PayRow) {
    this.row.set(row);
    this.rate.set(row.hourlyRateVnd);
    this.lines.set(row.bonuses.map((bonus) => ({ id: ++this.lastLine, ...bonus })));
  }

  /** What would be saved: lines without a name and an amount are left out. */
  private bonuses() {
    return this.lines().map(({ label, amountVnd }) => ({ label: label.trim(), amountVnd })).filter((line) => line.label || line.amountVnd !== null);
  }

  private dirty() {
    const row = this.row();
    const same = ({ label, amountVnd }: { label: string; amountVnd: number | null }, i: number) =>
      row!.bonuses[i]?.label === label && row!.bonuses[i].amountVnd === amountVnd;
    return !!row && (this.rate() !== row.hourlyRateVnd || this.bonuses().length !== row.bonuses.length || !this.bonuses().every(same));
  }

  /** Whether the form may move on: nothing unsaved, or the owner drops it and the form is still there. */
  private async leave() {
    const row = this.row();
    if (!row || !this.dirty()) return true;
    return await this.confirm.ask(discard(`Lương và thưởng của ${row.name} chưa được lưu.`)) && this.row() === row;
  }

  private lock(error: unknown) {
    this.dismiss();
    this.locked.emit(errorMessage(error));
  }

  private missing(message: string, input: HTMLInputElement | null) {
    this.toast.error(message);
    input?.focus();
  }

  private input(name: string) {
    return this.dialog().nativeElement.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  }
}
