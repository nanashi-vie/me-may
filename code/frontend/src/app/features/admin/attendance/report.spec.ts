import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { Toast } from '../../../shared/toast/toast';
import { AttendanceApi, OwnerPinStatus, WeekCard, WeekSummary } from './attendance-api';
import { monday, today } from './attendance-display';
import { PayDialog } from './pay-dialog';
import { AttendanceReport } from './report';

const MONDAY = '2026-12-14';
const URL_ALL = `/admin/cham-cong/bao-cao?week=${MONDAY}&tab=all`;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.open = false; };
});

function summary(week: string): WeekSummary {
  return {
    monday: week, today: '2026-12-15',
    rows: [
      { employeeId: 1, code: 'EMP-001', name: 'Nguyễn An', registeredDays: 5, workedDays: 4, minutes: 1880, reviewCount: 1 },
      { employeeId: 2, code: 'EMP-002', name: 'Trần Bình (đã xóa)', registeredDays: 0, workedDays: 1, minutes: 180, reviewCount: 0 },
    ],
  };
}

function card(week: string, employeeId: number): WeekCard {
  return {
    employeeId, code: 'EMP-001', name: 'Nguyễn An', monday: week, today: '2026-12-15',
    days: Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-${14 + i}`, registered: i === 0,
      shifts: i === 0 ? [{
        id: 9, startedAt: '2026-12-14T01:30:00Z', endedAt: '2026-12-14T10:00:00Z', minutes: 510, status: 'COMPLETED' as const,
        outOfSchedule: false, edited: false, lastEdit: null, version: 2,
      }] : [],
    })),
    week: { days: 1, minutes: 510, reviewCount: 0 }, months: [{ month: '2026-12', days: 1, minutes: 510 }],
  };
}

const locked = () => new HttpErrorResponse({ status: 423, error: { error: 'owner_locked' } });

afterEach(() => vi.useRealTimers());

async function setup(status: OwnerPinStatus = { set: true, unlocked: false }, url = URL_ALL) {
  const api = {
    ownerPin: vi.fn(async () => status),
    unlockOwner: vi.fn(async () => undefined),
    lockOwner: vi.fn(async () => undefined),
    lockOwnerBeacon: vi.fn(),
    ownerCheck: vi.fn(async () => undefined),
    prepareBeacon: vi.fn(),
    weekSummary: vi.fn(async (week: string) => summary(week)),
    ownerCard: vi.fn(async (week: string, id: number) => card(week, id)),
    editShift: vi.fn(),
    excel: vi.fn(async () => ({ file: new Blob(['x']), missingRates: [] as string[] })),
    payMonth: vi.fn(async (month: string) => ({ month, from: '', to: '', rows: [] })),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'admin/cham-cong/bao-cao', component: AttendanceReport },
        { path: 'admin/nhan-vien', children: [] },
      ]),
      { provide: AttendanceApi, useValue: api },
    ],
  });
  const harness = await RouterTestingHarness.create();
  const component = await harness.navigateByUrl(url, AttendanceReport);
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      // Under fake timers, let the change-detection scheduler (timeout or animation frame) run.
      if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(20);
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
  };
  await settle();
  const root = () => harness.routeNativeElement as HTMLElement;
  const unlock = async () => {
    component.pin = '123456';
    await component.unlock();
    await settle();
  };
  const router = TestBed.inject(Router);
  return { api, harness, component, settle, root, unlock, router };
}

it('points to the owner PIN setup when no owner PIN exists', async () => {
  const { root } = await setup({ set: false, unlocked: false });
  expect(root().textContent).toContain('Chưa có PIN chủ tiệm. Đặt PIN tại Hồ sơ nhân viên.');
  expect(root().querySelector('a')?.getAttribute('href')).toBe('/admin/nhan-vien');
  expect(root().querySelector('input.pin-input')).toBeNull();
});

it('shows only the owner PIN form while locked, then the 5-column Tất cả tab after unlocking', async () => {
  const { api, root, unlock } = await setup();
  const pin = root().querySelector<HTMLInputElement>('input.pin-input')!;
  expect(pin.type).toBe('text');
  expect(pin.getAttribute('inputmode')).toBe('numeric');
  expect(pin.getAttribute('autocomplete')).toBe('off');
  expect(pin.getAttribute('maxlength')).toBe('6');
  expect(root().querySelectorAll('input.pin-input')).toHaveLength(1);
  expect(root().querySelector('table, nav')).toBeNull();
  expect(api.weekSummary).not.toHaveBeenCalled();

  await unlock();
  expect(api.unlockOwner).toHaveBeenCalledWith('123456');
  expect(api.prepareBeacon).toHaveBeenCalled();
  expect(api.weekSummary).toHaveBeenCalledWith(MONDAY);
  expect(root().querySelector('input.pin-input')).toBeNull();
  const tabs = [...root().querySelectorAll('nav a')].map((tab) => tab.textContent?.trim());
  expect(tabs).toEqual(['Tất cả', 'Nguyễn An', 'Trần Bình (đã xóa)']);
  const columns = [...root().querySelectorAll('thead th')].map((cell) => cell.textContent?.trim());
  expect(columns).toEqual(['Nhân viên', 'Đăng ký', 'Ngày làm', 'Tổng giờ', 'Cần kiểm tra']);
  const firstRow = root().querySelector('tbody tr')!;
  expect(firstRow.querySelector('.emp-avatar')?.textContent?.trim()).toBe('NA');
  expect(firstRow.textContent).toContain('EMP-001');
  expect(firstRow.textContent).toContain('31h 20m');
  expect(root().textContent).toContain('Tuần 14/12–20/12');
});

it('opens an employee tab from a row with an editable week card, keeps Xuất Excel visible, and saves edits with a toast', async () => {
  const { api, root, unlock, settle, router, component } = await setup();
  await unlock();
  root().querySelector<HTMLElement>('tbody tr td')!.click();
  await settle();
  expect(router.url).toBe(`/admin/cham-cong/bao-cao?week=${MONDAY}&tab=1`);
  expect(api.ownerCard).toHaveBeenCalledWith(MONDAY, 1);
  expect(root().querySelector('app-week-card')).not.toBeNull();
  expect([...root().querySelectorAll('app-week-card button')].map((button) => button.textContent)).toContain('Sửa');
  const topButtons = [...root().querySelectorAll('.report-top-actions button')].map((b) => b.textContent?.trim());
  expect(topButtons).toEqual(['Xuất Excel', 'Lương & thưởng']);

  const show = vi.spyOn(TestBed.inject(Toast), 'show');
  component.edited();
  await settle();
  expect(show).toHaveBeenCalledWith('Đã sửa ca.');
  expect(api.ownerCard).toHaveBeenCalledTimes(2);
});

it('moves between weeks and falls back to this week for a bad week', async () => {
  const { api, root, unlock, settle, router } = await setup({ set: true, unlocked: true }, '/admin/cham-cong/bao-cao?week=2026-12-16&tab=all');
  expect(api.unlockOwner).not.toHaveBeenCalled();
  expect(api.weekSummary).toHaveBeenCalledWith(monday(today()));
  await unlock();
  await router.navigateByUrl(URL_ALL);
  await settle();
  root().querySelector<HTMLButtonElement>('button[aria-label="Tuần sau"]')!.click();
  await settle();
  expect(router.url).toBe('/admin/cham-cong/bao-cao?week=2026-12-21&tab=all');
  expect(api.weekSummary).toHaveBeenLastCalledWith('2026-12-21');
});

it('closes the export dialog when it locks, and locks on any 423', async () => {
  const { api, component, root, unlock, settle } = await setup();
  await unlock();
  [...root().querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Xuất Excel')!.click();
  await settle();
  const dialog = root().querySelector<HTMLDialogElement>('dialog.export-dialog')!;
  expect(dialog.open).toBe(true);

  component.toLocked();
  await settle();
  expect(dialog.open).toBe(false);
  expect(root().querySelector('input.pin-input')).not.toBeNull();
  expect(root().querySelector('table')).toBeNull();

  api.weekSummary.mockRejectedValueOnce(locked());
  await unlock();
  expect(root().querySelector('input.pin-input')).not.toBeNull();
  expect(root().textContent).toContain('Cần nhập PIN chủ tiệm để tiếp tục.');
});

it('locks after 5 idle minutes and slides the unlock on activity at most once a minute', async () => {
  vi.useFakeTimers();
  const { api, root, unlock, settle } = await setup();
  await unlock();
  document.dispatchEvent(new Event('keydown'));
  expect(api.ownerCheck).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(61_000);
  document.dispatchEvent(new Event('keydown'));
  document.dispatchEvent(new Event('pointerdown'));
  expect(api.ownerCheck).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(300_000);
  await settle();
  // Without this a reload within the next minute would find the server still unlocked.
  expect(api.lockOwner).toHaveBeenCalledTimes(1);
  expect(root().querySelector('input.pin-input')).not.toBeNull();
  expect(root().textContent).toContain('Đã khóa Bảng công sau 5 phút không thao tác.');
});

it('slides the unlock once when the throttle ends, so the server never lapses before the client', async () => {
  vi.useFakeTimers();
  const { api, unlock } = await setup();
  await unlock();
  await vi.advanceTimersByTimeAsync(59_000);
  document.dispatchEvent(new Event('keydown'));
  document.dispatchEvent(new Event('pointerdown'));
  expect(api.ownerCheck).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(api.ownerCheck).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(api.ownerCheck).toHaveBeenCalledTimes(1);
});

it('returns to the PIN form when the activity check finds the unlock gone', async () => {
  vi.useFakeTimers();
  const { api, root, unlock, settle } = await setup();
  await unlock();
  api.ownerCheck.mockRejectedValueOnce(locked());
  await vi.advanceTimersByTimeAsync(61_000);
  document.dispatchEvent(new Event('pointerdown'));
  await settle();
  expect(root().querySelector('input.pin-input')).not.toBeNull();
});

it('locks by beacon on pagehide and by API when leaving the route', async () => {
  const first = await setup();
  await first.unlock();
  window.dispatchEvent(new Event('pagehide'));
  await first.settle();
  expect(first.api.lockOwnerBeacon).toHaveBeenCalledTimes(1);
  expect(first.root().querySelector('input.pin-input')).not.toBeNull();

  await first.unlock();
  await first.router.navigateByUrl('/admin/nhan-vien');
  expect(first.api.lockOwner).toHaveBeenCalledTimes(1);
});

it('locks again when the page is left while the PIN is being checked', async () => {
  const { api, component, router } = await setup();
  let accept: () => void = () => undefined;
  api.unlockOwner.mockImplementationOnce(() => new Promise<undefined>((resolve) => { accept = () => resolve(undefined); }));
  component.pin = '123456';
  const unlocking = component.unlock();
  await router.navigateByUrl('/admin/nhan-vien');
  expect(api.lockOwner).not.toHaveBeenCalled();
  accept();
  await unlocking;
  expect(api.lockOwner).toHaveBeenCalledTimes(1);
});

it('opens the pay form for the open tab', async () => {
  const { harness, root, unlock, settle, router } = await setup();
  await unlock();
  const open = vi.spyOn(harness.fixture.debugElement.query(By.directive(PayDialog)).componentInstance as PayDialog, 'open');
  const press = async () => {
    [...root().querySelectorAll<HTMLButtonElement>('.report-top-actions button')].find((b) => b.textContent?.trim() === 'Lương & thưởng')!.click();
    await settle();
  };
  await press();
  expect(open).toHaveBeenLastCalledWith('2026-12-15', null);
  expect(root().querySelector<HTMLDialogElement>('app-pay-dialog dialog')!.open).toBe(true);
  root().querySelector<HTMLDialogElement>('app-pay-dialog dialog')!.open = false;
  await router.navigateByUrl(`/admin/cham-cong/bao-cao?week=${MONDAY}&tab=1`);
  await settle();
  await press();
  expect(open).toHaveBeenLastCalledWith('2026-12-15', 1);
});

it('takes the pay form away when the page locks, and locks when the form finds the unlock gone', async () => {
  const { api, component, root, unlock, settle } = await setup();
  await unlock();
  component.openPay();
  await settle();
  const dialog = root().querySelector<HTMLDialogElement>('app-pay-dialog dialog')!;
  expect(dialog.textContent).toContain('Lương & thưởng');
  component.toLocked();
  await settle();
  expect(dialog.open).toBe(false);
  expect(dialog.textContent).not.toContain('Lương & thưởng');

  await unlock();
  api.payMonth.mockRejectedValueOnce(locked());
  component.openPay();
  await settle();
  expect(dialog.open).toBe(false);
  expect(root().querySelector('input.pin-input')).not.toBeNull();
  expect(root().textContent).toContain('Cần nhập PIN chủ tiệm để tiếp tục.');
});

it('takes the shift dialog away when the page locks during a save', async () => {
  const { api, component, root, unlock, settle } = await setup(undefined, `/admin/cham-cong/bao-cao?week=${MONDAY}&tab=1`);
  await unlock();
  let finish: () => void = () => undefined;
  api.editShift.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
  component.openEdit(card(MONDAY, 1).days[0].shifts[0]);
  await settle();
  const dialog = root().querySelector<HTMLDialogElement>('app-shift-edit-dialog dialog')!;
  const reason = dialog.querySelector('textarea')!;
  reason.value = 'Quên bấm';
  reason.dispatchEvent(new Event('input'));
  await settle();
  dialog.querySelector('form')!.dispatchEvent(new Event('submit'));
  expect(api.editShift).toHaveBeenCalledTimes(1);
  component.toLocked();
  dialog.dispatchEvent(new Event('close'));
  expect(dialog.open).toBe(false);
  await settle();
  api.weekSummary.mockClear();
  finish();
  await settle();
  expect(api.weekSummary).not.toHaveBeenCalled();
  expect(root().querySelector('input.pin-input')).not.toBeNull();
});

it('exports Excel via the modal dialog from any unlocked tab', async () => {
  const { api, root, unlock, settle, component } = await setup();
  await unlock();

  const dialog = root().querySelector<HTMLDialogElement>('dialog.export-dialog')!;
  expect(dialog.open).toBe(false);
  [...root().querySelectorAll<HTMLButtonElement>('.report-top-actions button')].find((b) => b.textContent?.trim() === 'Xuất Excel')!.click();
  await settle();
  expect(dialog.open).toBe(true);

  const presets = [...dialog.querySelectorAll('[aria-label="Tháng công"] button')].map((button) => button.textContent);
  expect(presets).toEqual(['Tháng này · 11/12 – 10/01', 'Tháng trước · 11/11 – 10/12', 'Tháng trước nữa · 11/10 – 10/11']);
  expect(component.from).toBe('2026-11-11');
  expect(component.to).toBe('2026-12-10');
  expect(dialog.querySelectorAll('input[type="date"]')).toHaveLength(2);

  const create = vi.fn(() => 'blob:report');
  const revoke = vi.fn();
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  dialog.querySelector<HTMLButtonElement>('[aria-label="Tháng công"] button')!.click();
  await settle();
  [...dialog.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Tải xuống Excel')!.click();
  await settle();
  expect(api.excel).toHaveBeenCalledWith('2026-12-11', '2027-01-10');
  expect((click.mock.instances[0] as unknown as HTMLAnchorElement).download).toBe('bang-cong_11-12-2026_10-01-2027.xlsx');
  expect(dialog.open).toBe(false);
  click.mockRestore();
});

it('keeps the export dialog for the answer when a second Escape closes it during the download', async () => {
  const { api, root, unlock, settle } = await setup();
  await unlock();
  let refuse: (error: unknown) => void = () => undefined;
  api.excel.mockImplementation(() => new Promise<never>((_, reject) => { refuse = reject; }));
  const dialog = root().querySelector<HTMLDialogElement>('dialog.export-dialog')!;
  const press = async (text: string) => {
    [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!.click();
    await settle();
  };
  await press('Xuất Excel');
  await press('Tải xuống Excel');
  dialog.open = false;
  dialog.dispatchEvent(new Event('close'));
  expect(dialog.open).toBe(true);
  refuse(new HttpErrorResponse({ status: 500 }));
  await settle();
  expect(dialog.querySelector('[role="alert"]')).not.toBeNull();
  await press('Hủy');
  dialog.dispatchEvent(new Event('close'));
  expect(dialog.open).toBe(false);
});

it('names employees without a rate after the export', async () => {
  const { api, component, root, unlock, settle } = await setup();
  await unlock();
  Object.assign(URL, { createObjectURL: () => 'blob:report', revokeObjectURL: () => undefined });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  const error = vi.spyOn(TestBed.inject(Toast), 'error');
  component.openExport();
  await component.download();
  expect(error).not.toHaveBeenCalled();

  api.excel.mockResolvedValueOnce({ file: new Blob(['x']), missingRates: ['EMP-002', 'EMP-009'] });
  component.openExport();
  await component.download();
  await settle();
  expect(click).toHaveBeenCalledTimes(2);
  expect(root().querySelector<HTMLDialogElement>('dialog.export-dialog')!.open).toBe(false);
  expect(error).toHaveBeenCalledTimes(1);
  expect(error).toHaveBeenCalledWith('Chưa nhập lương giờ: Trần Bình (đã xóa), EMP-009');
  click.mockRestore();
});
