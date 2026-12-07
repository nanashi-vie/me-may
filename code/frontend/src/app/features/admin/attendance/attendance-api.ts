import { HttpParams } from '@angular/common/http';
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
export interface Summary {
  employeeId: number;
  code: string;
  name: string;
  registeredDays: number;
  workedDays: number;
  reviewCount: number;
}
export interface Report {
  serverTime: string;
  from: string;
  to: string;
  summary: Summary[];
  periodNote: string;
}
export interface ReportQuery {
  period: 'WEEK' | 'MONTH';
  date: string;
  employeeId: number | null;
  filter: 'ALL' | 'OPEN' | 'REVIEW' | 'OUTSIDE';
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

  report(query: ReportQuery) {
    return this.get<Report>('/report', this.params(query));
  }

  excel(query: ReportQuery) {
    return firstValueFrom(this.http.download('/attendance/report.xlsx', this.params(query)));
  }

  saveNote(query: ReportQuery, text: string) {
    return this.mutate<void>('PUT', '/report/note', { period: query.period, date: query.date, text });
  }

  private beacon(path: string) {
    this.auth.csrf().subscribe({
      next: (csrf) => navigator.sendBeacon('/api/v1/admin/attendance' + path, new URLSearchParams({ _csrf: csrf.token })),
      error: () => undefined,
    });
  }

  private get<T>(path: string, params?: HttpParams) {
    return firstValueFrom(this.http.get<T>('/attendance' + path, params));
  }

  private mutate<T>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body: unknown) {
    return firstValueFrom(this.http.mutate<T>(method, '/attendance' + path, body));
  }

  private params(query: ReportQuery) {
    let params = new HttpParams().set('period', query.period).set('date', query.date).set('filter', query.filter);
    if (query.employeeId !== null) params = params.set('employeeId', query.employeeId);
    return params;
  }
}
