import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, expect, it, vi } from 'vitest';
import { AdminHttp } from '../../../core/auth/admin-http';
import { AuthService } from '../../../core/auth/auth.service';
import { AttendanceApi } from './attendance-api';

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const mutate = vi.fn((..._args: unknown[]) => of(undefined));
  const get = vi.fn((..._args: unknown[]) => of(undefined));
  TestBed.configureTestingModule({
    providers: [
      { provide: AdminHttp, useValue: { mutate, get } },
      { provide: AuthService, useValue: { csrf: () => of({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' }) } },
    ],
  });
  return { api: TestBed.inject(AttendanceApi), mutate, get };
}

it('sends owner PIN proofs in the request bodies', async () => {
  const { api, mutate } = setup();
  await api.remove(7, '135790');
  expect(mutate).toHaveBeenLastCalledWith('DELETE', '/attendance/employees/7', { ownerPin: '135790' });
  await api.reset(7, '222222', { oldPin: '111111' });
  expect(mutate).toHaveBeenLastCalledWith('PUT', '/attendance/employees/7/pin', { pin: '222222', oldPin: '111111' });
  await api.setOwnerPin('mat-khau', '135790');
  expect(mutate).toHaveBeenLastCalledWith('PUT', '/attendance/owner-pin', { password: 'mat-khau', pin: '135790' });
  await api.unlockOwner('135790');
  expect(mutate).toHaveBeenLastCalledWith('POST', '/attendance/owner-pin/unlock', { pin: '135790' });
});

it('locks the owner area by beacon with the CSRF token as a form field', () => {
  const sendBeacon = vi.fn(() => true);
  vi.stubGlobal('navigator', { ...navigator, sendBeacon });
  setup().api.lockOwnerBeacon();
  expect(sendBeacon).toHaveBeenCalledTimes(1);
  const [url, body] = sendBeacon.mock.calls[0] as unknown as [string, URLSearchParams];
  expect(url).toBe('/api/v1/admin/attendance/owner-pin/lock');
  expect(body.toString()).toBe('_csrf=csrf-token');
});

it('ends the punch grant by beacon with the CSRF token as a form field', () => {
  const sendBeacon = vi.fn(() => true);
  vi.stubGlobal('navigator', { ...navigator, sendBeacon });
  setup().api.exitPunchBeacon();
  const [url, body] = sendBeacon.mock.calls[0] as unknown as [string, URLSearchParams];
  expect(url).toBe('/api/v1/admin/attendance/punch/exit');
  expect(body.toString()).toBe('_csrf=csrf-token');
});

it('loads the punch timesheet with the grant token', async () => {
  const { api, mutate } = setup();
  await api.timesheet('grant', '2026-11-09');
  expect(mutate).toHaveBeenLastCalledWith('POST', '/attendance/punch/timesheet', { token: 'grant', monday: '2026-11-09' });
  await api.exitPunch();
  expect(mutate).toHaveBeenLastCalledWith('POST', '/attendance/punch/exit', null);
});

it('reads and saves pay by pay month and employee', async () => {
  const { api, mutate, get } = setup();
  await api.payMonth('2027-01');
  expect(get).toHaveBeenCalledWith('/attendance/pay/2027-01');
  const input = { hourlyRateVnd: 25_000, bonuses: [{ label: 'Xăng xe', amountVnd: 100_000 }], version: 2 };
  await api.savePay('2027-01', 7, input);
  expect(mutate).toHaveBeenLastCalledWith('PUT', '/attendance/pay/2027-01/employees/7', input);
});
