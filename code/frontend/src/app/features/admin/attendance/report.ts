import { Component, computed, DestroyRef, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Toast } from '../../../shared/toast/toast';
import { AttendanceApi, ShiftView, WeekCard, WeekSummary } from './attendance-api';
import {
  addDays, displayDay, duration, employeeTone, errorCode, errorMessage, initials, isLocked, monday, today as deviceToday,
} from './attendance-display';
import { IdleTimer } from './idle-timer';
import { defaultPayMonth, PayMonth, payMonths } from './pay-month';
import { PayDialog } from './pay-dialog';
import { ShiftEditDialog } from './shift-edit-dialog';
import { WeekCardView } from './week-card';

const IDLE_MS = 300_000;
/** Activity slides the server unlock at most this often. */
const CHECK_MS = 60_000;
const PAGE = '/admin/cham-cong/bao-cao';

type Tab = 'all' | number;
/** loading: owner PIN status unknown; missing: no owner PIN yet; locked: PIN form; open: unlocked. */
type Access = 'loading' | 'missing' | 'locked' | 'open';

function isMonday(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value) && date.getUTCDay() === 1;
}

/** dd-mm-yyyy for the export file name. */
function fileDay(day: string) {
  return day.split('-').reverse().join('-');
}

/** Owner-only weekly timesheet: locked by the owner PIN, one tab for everyone and one per employee. */
@Component({
  imports: [FormsModule, RouterLink, WeekCardView, ShiftEditDialog, PayDialog],
  templateUrl: './report.html',
  styleUrls: ['./attendance.scss', './report.scss'],
  host: { '(window:pagehide)': 'leavePage()' },
})
export class AttendanceReport implements OnInit, OnDestroy {
  private readonly api = inject(AttendanceApi);
  private readonly toast = inject(Toast);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly editor = viewChild(ShiftEditDialog);
  private readonly payDialog = viewChild(PayDialog);
  private readonly exportDialog = viewChild<ElementRef<HTMLDialogElement>>('exportDialog');
  readonly page = PAGE;
  readonly access = signal<Access>('loading');
  readonly week = signal(monday(deviceToday()));
  readonly tab = signal<Tab>('all');
  readonly summary = signal<WeekSummary | null>(null);
  readonly card = signal<WeekCard | null>(null);
  readonly busy = signal(false);
  readonly exporting = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly exportError = signal('');
  /** The Vietnam date: the server's when a summary has loaded, else this device's. */
  readonly today = computed(() => this.summary()?.today ?? deviceToday());
  readonly thisMonday = computed(() => monday(this.today()));
  readonly payMonths = computed(() => payMonths(this.today()));
  readonly weekLabel = computed(() => `${displayDay(this.week()).slice(0, 5)}–${displayDay(addDays(this.week(), 6)).slice(0, 5)}`);
  /** Data shown only when it matches the week and tab in the address. */
  readonly shownSummary = computed(() => {
    const summary = this.summary();
    return summary?.monday === this.week() ? summary : null;
  });
  readonly shownCard = computed(() => {
    const card = this.card();
    return card && card.monday === this.week() && card.employeeId === this.tab() ? card : null;
  });
  readonly duration = duration;
  readonly initials = initials;
  readonly employeeTone = employeeTone;
  pin = '';
  from = '';
  to = '';
  private readonly idle = new IdleTimer(IDLE_MS, () => {
    // The server unlock may have been slid up to a minute after the last activity, so a reload would still open the page.
    this.api.lockOwner().catch(() => undefined);
    this.toLocked('Đã khóa Bảng công sau 5 phút không thao tác.');
  }, () => this.slide());
  /** When a call last slid the server unlock. */
  private checkedAt = 0;
  /** The one check waiting for the throttle window to end. */
  private trailing: ReturnType<typeof setTimeout> | undefined;
  /** Only the latest load may update the page. */
  private request = 0;
  private destroyed = false;
  /** The server is checking a PIN, and opens the timesheet if it is right. */
  private unlocking = false;

  ngOnInit() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const week = params.get('week');
      const tab = Number(params.get('tab'));
      this.week.set(isMonday(week) ? week : monday(this.today()));
      this.tab.set(Number.isInteger(tab) && tab > 0 ? tab : 'all');
      if (this.access() === 'open') void this.load();
    });
    void this.start();
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.idle.stop();
    clearTimeout(this.trailing);
    if (this.access() === 'open') this.api.lockOwner().catch(() => undefined);
  }

  /** The tab or window is going away: lock on the server by beacon. */
  leavePage() {
    if (this.access() !== 'open' && !this.unlocking) return;
    this.api.lockOwnerBeacon();
    this.toLocked();
  }

  private async start() {
    try {
      const status = await this.api.ownerPin();
      if (this.destroyed) return;
      if (!status.set) this.access.set('missing');
      else if (status.unlocked) this.open();
      else this.access.set('locked');
    } catch (error) {
      this.access.set('locked');
      this.error.set(errorMessage(error));
    }
  }

  async unlock() {
    if (this.busy()) return;
    if (!/^[0-9]{6}$/.test(this.pin)) {
      this.error.set('Nhập PIN chủ tiệm gồm 6 chữ số.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.unlocking = true;
    try {
      await this.api.unlockOwner(this.pin);
      if (this.destroyed) this.api.lockOwner().catch(() => undefined);
      else this.open();
    } catch (error) {
      if (errorCode(error) === 'owner_pin_missing') this.access.set('missing');
      this.error.set(errorMessage(error));
    } finally {
      this.pin = '';
      this.unlocking = false;
      this.busy.set(false);
    }
  }

  private open() {
    this.access.set('open');
    this.checkedAt = Date.now();
    this.idle.start();
    this.api.prepareBeacon();
    void this.load();
  }

  /**
   * Activity keeps the server unlock as long as the idle timer: check now, or once when the
   * one-minute throttle ends, so the server window never ends before the client's.
   */
  private slide() {
    const wait = CHECK_MS - (Date.now() - this.checkedAt);
    if (wait <= 0) this.check();
    else this.trailing ??= setTimeout(() => {
      this.trailing = undefined;
      this.check();
    }, wait);
  }

  private check() {
    this.checkedAt = Date.now();
    this.api.ownerCheck().catch((error) => { if (isLocked(error)) this.toLocked(errorMessage(error)); });
  }

  /** The server unlock is gone (or about to be): show only the PIN form. */
  toLocked(message = '') {
    this.request++;
    this.idle.stop();
    clearTimeout(this.trailing);
    this.trailing = undefined;
    this.editor()?.dismiss();
    this.payDialog()?.dismiss();
    const dialog = this.exportDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    this.access.set('locked');
    this.summary.set(null);
    this.card.set(null);
    this.busy.set(false);
    this.error.set('');
    this.notice.set(message);
  }

  async load() {
    const request = ++this.request;
    const week = this.week();
    const tab = this.tab();
    this.busy.set(true);
    this.error.set('');
    try {
      const [summary, card] = await Promise.all([
        this.api.weekSummary(week),
        tab === 'all' ? Promise.resolve(null) : this.api.ownerCard(week, tab),
      ]);
      if (request !== this.request || this.destroyed) return;
      this.checkedAt = Date.now();
      this.summary.set(summary);
      this.card.set(card);
      if (!this.from) this.pick(this.payMonths().find((month) => month.key === defaultPayMonth(summary.today))!);
    } catch (error) {
      if (request !== this.request || this.destroyed) return;
      if (isLocked(error)) this.toLocked(errorMessage(error));
      else this.error.set(errorMessage(error));
    } finally {
      if (request === this.request) this.busy.set(false);
    }
  }

  query(week: string, tab: Tab) {
    return { week, tab };
  }

  go(week: string, tab: Tab = this.tab()) {
    void this.router.navigate([PAGE], { queryParams: this.query(week, tab) });
  }

  moveWeek(weeks: number) {
    this.go(addDays(this.week(), weeks * 7));
  }

  /** Row click anywhere outside the name link, which navigates by itself. */
  openRow(event: MouseEvent, employeeId: number) {
    if (!(event.target as HTMLElement).closest('a')) this.go(this.week(), employeeId);
  }

  openEdit(shift: ShiftView) {
    this.editor()?.open(shift);
  }

  edited() {
    this.toast.show('Đã sửa ca.');
    if (this.access() === 'open') void this.load();
  }

  openPay() {
    const tab = this.tab();
    this.payDialog()?.open(this.today(), tab === 'all' ? null : tab);
  }

  openExport() {
    this.exportError.set('');
    if (!this.from) {
      const preset = this.payMonths().find((month) => month.key === defaultPayMonth(this.today()));
      if (preset) this.pick(preset);
    }
    const dialog = this.exportDialog()?.nativeElement;
    if (dialog && !dialog.open) dialog.showModal();
  }

  closeExport() {
    if (this.exporting()) return;
    const dialog = this.exportDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
  }

  cancelExport(event: Event) {
    event.preventDefault();
    this.closeExport();
  }

  /** Chrome closes a dialog on a second Escape without asking the page; a failed file still needs a place for its reason. */
  exportClosed() {
    const dialog = this.exportDialog()?.nativeElement;
    if (this.exporting() && dialog && !dialog.open) dialog.showModal();
  }

  pick(month: PayMonth) {
    this.from = month.from;
    this.to = month.to;
    this.exportError.set('');
  }

  picked(month: PayMonth) {
    return this.from === month.from && this.to === month.to;
  }

  async download() {
    if (this.exporting()) return;
    if (!this.from || !this.to || this.from > this.to) {
      this.exportError.set('Chọn ngày bắt đầu không sau ngày kết thúc.');
      return;
    }
    const from = this.from;
    const to = this.to;
    this.exporting.set(true);
    this.exportError.set('');
    let missing: string[] | null = null;
    try {
      const { file, missingRates } = await this.api.excel(from, to);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bang-cong_${fileDay(from)}_${fileDay(to)}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      missing = missingRates;
    } catch (error) {
      if (isLocked(error)) this.toLocked(errorMessage(error));
      else this.exportError.set(errorMessage(error));
    } finally {
      this.exporting.set(false);
    }
    if (!missing) return;
    this.closeExport();
    const names = new Map(this.summary()?.rows.map((row) => [row.code, row.name]));
    if (missing.length) this.toast.error('Chưa nhập lương giờ: ' + missing.map((code) => names.get(code) ?? code).join(', '));
  }
}
