import { Component, computed, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Toast } from '../../../shared/toast/toast';
import { AttendanceApi, Employee, PunchAction, Verified, WeekCard } from './attendance-api';
import {
  addDays, clockSeconds, closingTime, displayDay, displayTime, employeeTone, errorCode, errorMessage,
  initials, statusLabel, statusTone,
} from './attendance-display';
import { IdleTimer } from './idle-timer';
import { WeekCardView } from './week-card';

const IDLE_MS = 300_000;
/** Activity refreshes the server grant at most this often. */
const REFRESH_MS = 60_000;

@Component({
  imports: [FormsModule, RouterLink, WeekCardView],
  templateUrl: './punch.html',
  styleUrls: ['./attendance.scss', './punch.scss'],
  host: { '(window:pagehide)': 'leavePage()' },
})
export class Punch implements OnInit, OnDestroy {
  private readonly api = inject(AttendanceApi);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('confirmation');
  readonly employeeId = Number(inject(ActivatedRoute).snapshot.paramMap.get('employeeId'));
  readonly employee = signal<Employee | null>(null);
  readonly verified = signal<Verified | null>(null);
  readonly card = signal<WeekCard | null>(null);
  readonly weekMonday = computed(() => this.card()?.monday ?? this.verified()?.monday ?? '');
  readonly weekLabel = computed(() => {
    const monday = this.weekMonday();
    return monday ? `${displayDay(monday).slice(0, 5)}–${displayDay(addDays(monday, 6)).slice(0, 5)}` : '';
  });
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
  readonly statusTone = statusTone;
  readonly time = displayTime;
  readonly initials = initials;
  readonly employeeTone = employeeTone;
  pin = '';
  private readonly idle = new IdleTimer(IDLE_MS, () => {
    this.endGrant();
    this.notice.set('Đã thoát hồ sơ chấm công sau 5 phút không thao tác.');
  }, () => this.slide());
  /** When the server grant was last slid by a call with the token. */
  private refreshedAt = 0;
  /** Only the latest week request may update the page. */
  private weekRequest = 0;
  /** Monday of the latest week request, so quick ‹ › presses add up before it loads. */
  private requestedMonday = '';
  /** Token of the grant the server still holds for this page; null once it is ended or expired. */
  private grant: string | null = null;
  private cutoff: ReturnType<typeof setTimeout> | undefined;
  /** The one refresh waiting for the throttle window to end. */
  private trailing: ReturnType<typeof setTimeout> | undefined;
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
      this.refreshedAt = Date.now();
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

  /**
   * Shows the week starting `monday` once it loads; every call slides the server grant and the idle timer.
   * Responses of superseded requests are ignored.
   */
  async showWeek(monday: string, silent = false) {
    const token = this.verified()?.token;
    if (!token) return;
    const request = ++this.weekRequest;
    this.requestedMonday = monday;
    if (!silent) this.idle.touch();
    this.refreshedAt = Date.now();
    try {
      const card = await this.api.timesheet(token, monday);
      if (request === this.weekRequest && this.verified()?.token === token) this.card.set(card);
    } catch (error) {
      if (this.destroyed || request !== this.weekRequest || this.verified()?.token !== token) return;
      this.requestedMonday = this.weekMonday();
      const expired = errorCode(error) === 'punch_expired';
      if (expired) this.expire();
      if (!silent || expired) this.error.set(errorMessage(error));
    }
  }

  /**
   * Activity keeps the server grant as long as the idle timer: refresh now, or once when the
   * one-minute throttle ends, so the server window never ends before the client's.
   */
  private slide() {
    const wait = REFRESH_MS - (Date.now() - this.refreshedAt);
    if (wait <= 0) void this.showWeek(this.requestedMonday || this.weekMonday(), true);
    else this.trailing ??= setTimeout(() => {
      this.trailing = undefined;
      void this.showWeek(this.requestedMonday || this.weekMonday(), true);
    }, wait);
  }

  moveWeek(weeks: number) {
    void this.showWeek(addDays(this.requestedMonday || this.weekMonday(), weeks * 7));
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
    clearTimeout(this.trailing);
    this.trailing = undefined;
    if (!this.destroyed) this.cancel();
    this.verified.set(null);
    this.card.set(null);
    this.requestedMonday = '';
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
