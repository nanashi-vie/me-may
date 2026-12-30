import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, expect, it, vi } from 'vitest';
import { AdminHttp } from '../../../core/auth/admin-http';
import { AuthService } from '../../../core/auth/auth.service';
import { AttendanceApi } from './attendance-api';

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const mutate = vi.fn((..._args: unknown[]) => of(undefined));
  const get = vi.fn((..._args: unknown[]) => of(undefined));
  const downloadResponse = vi.fn((..._args: unknown[]): Observable<unknown> => of(undefined));
  TestBed.configureTestingModule({
    providers: [
      { provide: AdminHttp, useValue: { mutate, get, downloadResponse } },
      { provide: AuthService, useValue: { csrf: () => of({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' }) } },
    ],
  });
  return { api: TestBed.inject(AttendanceApi), mutate, get, downloadResponse };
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

it('downloads the Excel file with the codes of employees without a rate', async () => {
  const { api, downloadResponse } = setup();
  const file = new Blob(['x']);
  downloadResponse.mockReturnValueOnce(of(new HttpResponse({ body: file, headers: new HttpHeaders({ 'X-Missing-Rate': 'EMP-002,EMP-005' }) })));
  expect(await api.excel('2026-11-11', '2026-12-10')).toEqual({ file, missingRates: ['EMP-002', 'EMP-005'] });
  const [path, params] = downloadResponse.mock.calls[0];
  expect(`${path}?${params}`).toBe('/attendance/report.xlsx?from=2026-11-11&to=2026-12-10');

  downloadResponse.mockReturnValueOnce(of(new HttpResponse({ body: file })));
  expect((await api.excel('2026-11-11', '2026-12-10')).missingRates).toEqual([]);

  downloadResponse.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 423, error: new Blob(['{"error":"owner_locked"}']) })));
  await expect(api.excel('2026-11-11', '2026-12-10')).rejects.toMatchObject({ status: 423, error: { error: 'owner_locked' } });
});
