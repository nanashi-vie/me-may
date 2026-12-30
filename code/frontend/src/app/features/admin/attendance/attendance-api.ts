import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminHttp } from '../../../core/auth/admin-http';
import { AuthService } from '../../../core/auth/auth.service';

export interface EmployeeFields {
  fullName: string;
  phone: string | null;
  startedOn: string | null;
}
export interface Employee extends EmployeeFields {
  id: number;
  code: string;
  active: boolean;
  version: number;
  openShiftStartedAt: string | null;
}
export interface OwnerPinStatus {
  set: boolean;
  unlocked: boolean;
}
/** Proof for an employee PIN reset: send exactly one, the employee's old PIN or the owner PIN. */
export interface PinProof {
  oldPin?: string;
  ownerPin?: string;
}
export interface ScheduleRow {
  employeeId: number;
  days: boolean[];
}
export interface Week {
  monday: string;
  today: string;
  editable: boolean;
  version: number;
  rows: ScheduleRow[];
}
export interface MonthNote {
  month: string;
  text: string;
  version: number;
}
export type Status = 'READY' | 'WORKING' | 'NEEDS_REVIEW' | 'COMPLETED';
export type PunchAction = 'START' | 'END';
export interface Verified {
  token: string;
  fullName: string;
  monday: string;
  today: string;
  days: boolean[];
  outsideSchedule: boolean;
  status: Status;
  serverTime: string;
  startedAt: string | null;
  expiresAt: string;
}
export interface LastEdit {
  reason: string;
  actorEmail: string;
  recordedAt: string;
}
/** `outOfSchedule`, `lastEdit` and `version` are owner-only; the employee card carries null. */
export interface ShiftView {
  id: number;
  startedAt: string;
  endedAt: string | null;
  minutes: number | null;
  status: Status;
  outOfSchedule: boolean | null;
  edited: boolean;
  lastEdit: LastEdit | null;
  version: number | null;
}
export interface TimesheetDay {
  date: string;
  registered: boolean;
  shifts: ShiftView[];
}
/** Monday–Sunday timesheet of one employee; `months` totals each calendar month the week touches. */
export interface WeekCard {
  employeeId: number;
  code: string;
  name: string;
  monday: string;
  today: string;
  days: TimesheetDay[];
  week: { days: number; minutes: number; reviewCount: number };
  months: { month: string; days: number; minutes: number }[];
}
export interface WeekSummaryRow {
  employeeId: number;
  code: string;
  name: string;
  registeredDays: number;
  workedDays: number;
  minutes: number;
  reviewCount: number;
}
/** One row per employee shown for the week: active ones, plus inactive or deleted ones with data. */
export interface WeekSummary {
  monday: string;
  today: string;
  rows: WeekSummaryRow[];
}
export interface ShiftEdit {
  startedAt: string;
  endedAt: string | null;
  reason: string;
  version: number;
}
export interface PayBonus {
  label: string;
  amountVnd: number;
}
/** `rateFrom`: the pay month (YYYY-MM) the rate is carried from; null for the month's own rate or none. */
export interface PayRow {
  employeeId: number;
  code: string;
  name: string;
  hourlyRateVnd: number | null;
  rateFrom: string | null;
  bonuses: PayBonus[];
  version: number;
}
export interface PayMonthData {
  month: string;
  from: string;
  to: string;
  rows: PayRow[];
}
@Injectable({ providedIn: 'root' })
export class AttendanceApi {
  private readonly http = inject(AdminHttp);
  private readonly auth = inject(AuthService);

  employees() {
    return this.get<Employee[]>('/employees');
  }

  create(input: EmployeeFields & { pin: string }) {
    return this.mutate<Employee>('POST', '/employees', input);
  }

  edit(id: number, input: EmployeeFields & { active: boolean; version: number; ownerPin: string }) {
    return this.mutate<Employee>('PUT', `/employees/${id}`, input);
  }

  remove(id: number, ownerPin: string) {
    return this.mutate<void>('DELETE', `/employees/${id}`, { ownerPin });
  }

  reset(id: number, pin: string, proof: PinProof) {
    return this.mutate<void>('PUT', `/employees/${id}/pin`, { pin, ...proof });
  }

  ownerPin() {
    return this.get<OwnerPinStatus>('/owner-pin');
  }

  setOwnerPin(password: string, pin: string) {
    return this.mutate<void>('PUT', '/owner-pin', { password, pin });
  }

  unlockOwner(pin: string) {
    return this.mutate<void>('POST', '/owner-pin/unlock', { pin });
  }

  lockOwner() {
    return this.mutate<void>('POST', '/owner-pin/lock', null);
  }

  /** Locks the owner area while the page unloads; the CSRF token travels as a form field. */
  lockOwnerBeacon() {
    this.beacon('/owner-pin/lock');
  }

  week(monday: string) {
    return this.get<Week>(`/weeks/${monday}`);
  }

  saveWeek(week: Week) {
    return this.mutate<Week>('PUT', `/weeks/${week.monday}`, { version: week.version, rows: week.rows });
  }

  monthNote(month: string) {
    return this.get<MonthNote>(`/month-notes/${month}`);
  }

  saveMonthNote(month: string, text: string, version: number) {
    return this.mutate<MonthNote>('PUT', `/month-notes/${month}`, { text, version });
  }

  verify(employeeId: number, pin: string) {
    return this.mutate<Verified>('POST', '/punch/verify', { employeeId, pin });
  }

  punch(token: string, action: PunchAction, acknowledgedOutsideSchedule: boolean) {
    return this.mutate<{ recordedAt: string }>('POST', '/punch', { token, action, acknowledgedOutsideSchedule });
  }

  /** The verified employee's own week; also slides the punch grant. */
  timesheet(token: string, monday: string) {
    return this.mutate<WeekCard>('POST', '/punch/timesheet', { token, monday });
  }

  exitPunch() {
    return this.mutate<void>('POST', '/punch/exit', null);
  }

  /** Ends the punch grant while the page unloads; the CSRF token travels as a form field. */
  exitPunchBeacon() {
    this.beacon('/punch/exit');
  }

  /** Slides the owner unlock; 423 once it has lapsed. */
  ownerCheck() {
    return this.get<void>('/owner-pin/check');
  }

  weekSummary(monday: string) {
    return this.get<WeekSummary>(`/timesheet/week/${monday}`);
  }

  ownerCard(monday: string, employeeId: number) {
    return this.get<WeekCard>(`/timesheet/week/${monday}/employees/${employeeId}`);
  }

  editShift(id: number, edit: ShiftEdit) {
    return this.mutate<ShiftView>('PUT', `/shifts/${id}`, edit);
  }

  /** `month` (YYYY-MM) is the pay month ending on its 10th. */
  payMonth(month: string) {
    return this.get<PayMonthData>(`/pay/${month}`);
  }

  savePay(month: string, employeeId: number, input: { hourlyRateVnd: number; bonuses: PayBonus[]; version: number }) {
    return this.mutate<PayRow>('PUT', `/pay/${month}/employees/${employeeId}`, input);
  }

  /**
   * `missingRates`: codes of employees whose work has no hourly rate.
   * The error body of a blob request arrives as a Blob; it is parsed back so `errorCode` works.
   */
  async excel(from: string, to: string) {
    try {
      const response = await firstValueFrom(
        this.http.downloadResponse('/attendance/report.xlsx', new HttpParams().set('from', from).set('to', to)));
      return { file: response.body!, missingRates: response.headers.get('X-Missing-Rate')?.split(',') ?? [] };
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || !(error.error instanceof Blob)) throw error;
      let body: unknown = null;
      try { body = JSON.parse(await error.error.text()); } catch { /* not JSON: keep the status only */ }
      throw new HttpErrorResponse({ error: body, status: error.status, statusText: error.statusText, url: error.url ?? undefined });
    }
  }

  /** Fetches the CSRF token now so a later unload beacon can send it without waiting. */
  prepareBeacon() {
    this.auth.csrf().subscribe({ error: () => undefined });
  }

  private beacon(path: string) {
    this.auth.csrf().subscribe({
      next: (csrf) => navigator.sendBeacon('/api/v1/admin/attendance' + path, new URLSearchParams({ _csrf: csrf.token })),
      error: () => undefined,
    });
  }

  private get<T>(path: string) {
    return firstValueFrom(this.http.get<T>('/attendance' + path));
  }

  private mutate<T>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body: unknown) {
    return firstValueFrom(this.http.mutate<T>(method, '/attendance' + path, body));
  }
}
