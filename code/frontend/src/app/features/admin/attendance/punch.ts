import { Component, computed, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Toast } from '../../../shared/toast/toast';
import { AttendanceApi, Employee, PunchAction, Verified, WeekCard } from './attendance-api';
import { addDays, clockSeconds, closingTime, displayTime, errorCode, errorMessage, statusLabel } from './attendance-display';
import { IdleTimer } from './idle-timer';
import { WeekCardView } from './week-card';

const IDLE_MS = 300_000;

@Component({
  imports: [FormsModule, RouterLink, WeekCardView],
  templateUrl: './punch.html',
  styleUrl: './attendance.scss',
  host: { '(window:pagehide)': 'leavePage()' },
})
export class Punch implements OnInit, OnDestroy {
  private readonly api = inject(AttendanceApi);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('confirmation');
  private readonly employeeId = Number(inject(ActivatedRoute).snapshot.paramMap.get('employeeId'));
  readonly employee = signal<Employee | null>(null);
  readonly verified = signal<Verified | null>(null);
  readonly card = signal<WeekCard | null>(null);
  readonly weekMonday = signal('');
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly pending = signal<PunchAction | null>(null);
  readonly confirmationTime = signal('');
  readonly needsOutsideConfirmation = signal(false);
  readonly working = computed(() => {
    const status = this.verified()?.status;
    return status === 'WORKING' || status === 'NEEDS_REVIEW';
  });
  readonly statusLabel = statusLabel;
  readonly time = displayTime;
  pin = '';
  private readonly idle = new IdleTimer(IDLE_MS, () => {
    this.endGrant();
    this.notice.set('Đã thoát hồ sơ chấm công sau 5 phút không thao tác.');
  });
  /** Token of the grant the server still holds for this page; null once it is ended or expired. */
  private grant: string | null = null;
  private cutoff: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;
  private referenceTime = 0;

  ngOnInit() { void this.load(); }

  ngOnDestroy() {
    this.destroyed = true;
    this.leavePage();
  }

  /** The page is going away: end the grant by beacon and forget the profile. */
  leavePage() {
    if (this.grant) this.api.exitPunchBeacon();
    this.grant = null;
    this.clear();
  }

  async load() {
    this.busy.set(true);
    this.error.set('');
    try {
      const employee = (await this.api.employees()).find((profile) => profile.id === this.employeeId && profile.active);
      this.employee.set(employee ?? null);
    }
    catch (error) { this.error.set(errorMessage(error)); }
    finally { this.busy.set(false); }
  }

  async unlock() {
    if (this.busy() || !this.employee() || !/^[0-9]{6}$/.test(this.pin)) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const view = await this.api.verify(this.employeeId, this.pin);
      if (this.destroyed) return;
      this.grant = view.token;
      this.referenceTime = performance.now();
      this.verified.set(view);
      this.needsOutsideConfirmation.set(view.outsideSchedule);
      if (view.status === 'WORKING' && view.startedAt) {
        this.cutoff = setTimeout(() => {
          this.verified.update((current) => current?.token === view.token
            ? { ...current, status: 'NEEDS_REVIEW' } : current);
        }, Math.max(0, closingTime(view.startedAt) - Date.parse(view.serverTime)));
      }
      this.idle.start();
      void this.showWeek(view.monday);
    } catch (error) { this.error.set(errorMessage(error)); }
    finally {
      this.pin = '';
      this.busy.set(false);
    }
  }

  /** Shows the week starting `monday`; any call refreshes the idle timer and the server grant. */
  async showWeek(monday: string) {
    const token = this.verified()?.token;
    if (!token) return;
    this.idle.touch();
    this.weekMonday.set(monday);
    try {
      const card = await this.api.timesheet(token, monday);
      if (this.verified()?.token === token && this.weekMonday() === monday) this.card.set(card);
    } catch (error) {
      if (this.destroyed || this.verified()?.token !== token) return;
      if (errorCode(error) === 'punch_expired') this.expire();
      this.error.set(errorMessage(error));
    }
  }

  moveWeek(weeks: number) {
    void this.showWeek(addDays(this.weekMonday(), weeks * 7));
  }

  thisWeek() {
    const view = this.verified();
    if (view) void this.showWeek(view.monday);
  }

  open(action: PunchAction) {
    const view = this.verified();
    if (!view || this.busy() || (action === 'END') !== this.working()) return;
    this.pending.set(action);
    const current = new Date(Date.parse(view.serverTime) + performance.now() - this.referenceTime);
    this.confirmationTime.set(current.toISOString());
    this.dialog().nativeElement.showModal();
  }

  cancel() {
    this.pending.set(null);
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
  }

  /** Back to the PIN field; the server grant is left as is. */
  clear() {
    this.idle.stop();
    clearTimeout(this.cutoff);
    if (!this.destroyed) this.cancel();
    this.verified.set(null);
    this.card.set(null);
    this.pin = '';
    this.error.set('');
    this.needsOutsideConfirmation.set(false);
  }

  /** The server already dropped the grant. */
  private expire() {
    this.grant = null;
    this.clear();
  }

  /** Ends the server grant (errors ignored) and returns to the PIN field. */
  private endGrant() {
    if (this.grant) this.api.exitPunch().catch(() => undefined);
    this.grant = null;
    this.clear();
  }

  exit() {
    this.endGrant();
    void this.router.navigate(['/admin/nhan-vien']);
  }

  async confirm() {
    const view = this.verified();
    const action = this.pending();
    if (!view || !action || this.busy()) return;
    const acknowledged = this.needsOutsideConfirmation();
    this.cancel();
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await this.api.punch(view.token, action, acknowledged);
      if (this.destroyed) return;
      this.toast.show(`Đã ghi nhận ${action === 'START' ? 'bắt đầu' : 'kết thúc'} ca lúc ${clockSeconds(result.recordedAt)}.`);
      this.exit();
    } catch (error) {
      if (this.destroyed) return;
      const code = errorCode(error);
      if (code === 'punch_expired') this.expire();
      if (code === 'shift_changed' || code === 'inactive_employee') this.endGrant();
      if (code === 'outside_schedule') this.needsOutsideConfirmation.set(true);
      this.error.set(errorMessage(error));
    } finally { this.busy.set(false); }
  }
}
