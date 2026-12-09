import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Toast } from '../../../shared/toast/toast';
import { AttendanceApi, Verified, WeekCard } from './attendance-api';
import { Punch } from './punch';

const profile: Verified = {
  token: 'fixture', fullName: 'Nguyễn An', monday: '2026-11-09', today: '2026-11-09',
  days: [true, false, false, false, false, false, false], outsideSchedule: false,
  status: 'READY', startedAt: null,
  serverTime: '2026-11-09T08:30:00+07:00', expiresAt: '2026-11-09T08:35:00+07:00',
};
const employee = { id: 1, code: 'EMP-001', fullName: 'Nguyễn An', phone: null, startedOn: null, active: true, version: 0 };

function weekCard(monday: string): WeekCard {
  return {
    employeeId: 1, code: 'EMP-001', name: 'Nguyễn An', monday, today: '2026-11-09',
    days: Array.from({ length: 7 }, (_, i) => ({ date: monday.slice(0, 8) + String(Number(monday.slice(8)) + i).padStart(2, '0'), registered: i === 0, shifts: [] })),
    week: { days: 0, minutes: 0, reviewCount: 0 }, months: [{ month: monday.slice(0, 7), days: 0, minutes: 0 }],
  };
}

function expired() {
  return new HttpErrorResponse({ status: 403, error: { error: 'punch_expired' } });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function setup(verified: Verified = profile) {
  const api = {
    employees: vi.fn(async () => [employee]),
    verify: vi.fn(async () => verified),
    timesheet: vi.fn(async (_token: string, monday: string) => weekCard(monday)),
    punch: vi.fn(async () => ({ recordedAt: '2026-11-09T08:30:05+07:00' })),
    exitPunch: vi.fn(async () => undefined),
    exitPunchBeacon: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), {
      provide: ActivatedRoute,
      useValue: { snapshot: { paramMap: convertToParamMap({ employeeId: '1' }) } },
    }, { provide: AttendanceApi, useValue: api }],
  });
  const fixture = TestBed.createComponent(Punch);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const element: HTMLElement = fixture.nativeElement;
  const unlock = async () => {
    fixture.componentInstance.pin = '012345';
    await fixture.componentInstance.unlock();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  };
  return { api, fixture, element, navigate, unlock, component: fixture.componentInstance };
}

it('asks for the PIN in a plain text field and then shows the weekly card instead of a month grid', async () => {
  const { api, element, fixture, unlock } = await setup();
  const pin = element.querySelector<HTMLInputElement>('input[name="pin"]')!;
  expect(pin.type).toBe('text');
  expect(pin.classList).toContain('pin-input');
  await unlock();
  expect(api.verify).toHaveBeenCalledWith(1, '012345');
  expect(api.timesheet).toHaveBeenCalledWith('fixture', '2026-11-09');
  expect(element.querySelector('table')).not.toBeNull();
  expect(element.textContent).toContain('T2 09/11');
  expect(element.querySelector('.month-grid')).toBeNull();
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần sau"]')!.click();
  await vi.advanceTimersByTimeAsync(0);
  fixture.detectChanges();
  expect(api.timesheet).toHaveBeenLastCalledWith('fixture', '2026-11-16');
  expect(element.textContent).toContain('T2 16/11');
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần trước"]')!.click();
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần trước"]')!.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(api.timesheet).toHaveBeenLastCalledWith('fixture', '2026-11-02');
  [...element.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Tuần này'))!.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(api.timesheet).toHaveBeenLastCalledWith('fixture', '2026-11-09');
  fixture.destroy();
});

it('marks an open shift for review as the store reaches 20:30', async () => {
  const { fixture, element, component, unlock } = await setup({
    ...profile, status: 'WORKING', startedAt: '2026-11-09T08:30:00+07:00',
    serverTime: '2026-11-09T20:29:58+07:00', expiresAt: '2026-11-09T20:34:58+07:00',
  });
  await unlock();
  expect(element.textContent).toContain('Đang làm');
  await vi.advanceTimersByTimeAsync(2000);
  fixture.detectChanges();
  expect(element.textContent).toContain('Cần kiểm tra');
  expect(component.working()).toBe(true);
  fixture.destroy();
});

it('shows the top hero action card above the weekly card and toggles start/end button states', async () => {
  const { element, fixture, unlock } = await setup(profile);
  await unlock();
  const hero = element.querySelector('.punch-hero')!;
  const weekCard = element.querySelector('app-week-card')!;
  expect(hero.compareDocumentPosition(weekCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const startBtn = hero.querySelector<HTMLButtonElement>('button.success')!;
  const endBtn = hero.querySelector<HTMLButtonElement>('button.danger')!;
  expect(startBtn.textContent?.trim()).toBe('Bắt đầu ca');
  expect(endBtn.textContent?.trim()).toBe('Kết thúc ca');
  expect(startBtn.disabled).toBe(false);
  expect(endBtn.disabled).toBe(true);
  fixture.destroy();
});

it('returns to the PIN field and ends the grant after 5 idle minutes; navigation counts as activity', async () => {
  const { api, fixture, element, unlock, navigate } = await setup();
  await unlock();
  await vi.advanceTimersByTimeAsync(299_000);
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần sau"]')!.click();
  await vi.advanceTimersByTimeAsync(299_000);
  fixture.detectChanges();
  expect(api.exitPunch).not.toHaveBeenCalled();
  expect(element.querySelector('table')).not.toBeNull();
  await vi.advanceTimersByTimeAsync(1_000);
  fixture.detectChanges();
  expect(api.exitPunch).toHaveBeenCalledTimes(1);
  expect(element.querySelector('table')).toBeNull();
  expect(element.querySelector('input[name="pin"]')).not.toBeNull();
  expect(navigate).not.toHaveBeenCalled();
  fixture.destroy();
  expect(api.exitPunchBeacon).not.toHaveBeenCalled();
});

it('refreshes once when the throttle ends after activity at 59 s, so the grant outlives the idle timer', async () => {
  const { api, fixture, unlock } = await setup();
  await unlock();
  await vi.advanceTimersByTimeAsync(59_000);
  document.dispatchEvent(new Event('pointerdown'));
  document.dispatchEvent(new Event('keydown'));
  expect(api.timesheet).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(api.timesheet).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(api.timesheet).toHaveBeenCalledTimes(2);
  fixture.destroy();
});

it('drops the waiting refresh when the page is left', async () => {
  const { api, fixture, unlock } = await setup();
  await unlock();
  await vi.advanceTimersByTimeAsync(30_000);
  document.dispatchEvent(new Event('pointerdown'));
  fixture.destroy();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(api.timesheet).toHaveBeenCalledTimes(1);
});

it('slides the server grant on clicks and keys, at most once a minute', async () => {
  const { api, fixture, unlock } = await setup();
  await unlock();
  expect(api.timesheet).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(240_000);
  document.dispatchEvent(new Event('pointerdown'));
  await vi.advanceTimersByTimeAsync(0);
  expect(api.timesheet).toHaveBeenCalledTimes(2);
  expect(api.timesheet).toHaveBeenLastCalledWith('fixture', '2026-11-09');
  await vi.advanceTimersByTimeAsync(59_000);
  document.dispatchEvent(new Event('keydown'));
  await vi.advanceTimersByTimeAsync(0);
  expect(api.timesheet).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1_000);
  document.dispatchEvent(new Event('keydown'));
  await vi.advanceTimersByTimeAsync(0);
  expect(api.timesheet).toHaveBeenCalledTimes(3);
  fixture.destroy();
});

it('keeps the shown week when loading another week fails', async () => {
  const { api, fixture, element, unlock } = await setup();
  await unlock();
  api.timesheet.mockRejectedValueOnce(new HttpErrorResponse({ status: 500, error: {} }));
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần sau"]')!.click();
  await vi.advanceTimersByTimeAsync(0);
  fixture.detectChanges();
  expect(fixture.componentInstance.weekMonday()).toBe('2026-11-09');
  expect(element.textContent).toContain('T2 09/11');
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần sau"]')!.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(api.timesheet).toHaveBeenLastCalledWith('fixture', '2026-11-16');
  fixture.destroy();
});

it('ignores a superseded week response', async () => {
  const { api, fixture, element, unlock } = await setup();
  await unlock();
  let release!: (card: WeekCard) => void;
  api.timesheet.mockImplementationOnce(() => new Promise<WeekCard>((resolve) => { release = resolve; }));
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần sau"]')!.click();
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần sau"]')!.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(api.timesheet).toHaveBeenLastCalledWith('fixture', '2026-11-23');
  release(weekCard('2026-11-16'));
  await vi.advanceTimersByTimeAsync(0);
  fixture.detectChanges();
  expect(fixture.componentInstance.weekMonday()).toBe('2026-11-23');
  fixture.destroy();
});

it('goes back to the PIN field with the message when the grant expired', async () => {
  const { api, fixture, element, unlock } = await setup();
  await unlock();
  api.timesheet.mockRejectedValueOnce(expired());
  element.querySelector<HTMLButtonElement>('[aria-label="Tuần sau"]')!.click();
  await vi.advanceTimersByTimeAsync(0);
  fixture.detectChanges();
  expect(element.querySelector('input[name="pin"]')).not.toBeNull();
  expect(element.textContent).toContain('Phiên chấm công đã hết hạn');
  fixture.destroy();
  expect(api.exitPunchBeacon).not.toHaveBeenCalled();
});

it('punches, shows the toast and returns to the employee list', async () => {
  const { api, fixture, element, component, navigate, unlock } = await setup();
  await unlock();
  const dialog = element.querySelector('dialog')!;
  dialog.showModal = () => dialog.setAttribute('open', '');
  dialog.close = () => dialog.removeAttribute('open');
  component.open('START');
  expect(dialog.open).toBe(true);
  await component.confirm();
  expect(api.punch).toHaveBeenCalledWith('fixture', 'START', false);
  expect(TestBed.inject(Toast).message()).toBe('Đã ghi nhận bắt đầu ca lúc 08:30:05.');
  expect(navigate).toHaveBeenCalledWith(['/admin/nhan-vien']);
  fixture.destroy();
});

it('ends the grant by beacon when leaving the page', async () => {
  const { api, fixture, unlock } = await setup();
  await unlock();
  fixture.destroy();
  expect(api.exitPunchBeacon).toHaveBeenCalledTimes(1);
});

it('ends the grant by beacon on pagehide and goes back to the PIN field', async () => {
  const { api, fixture, element, unlock } = await setup();
  await unlock();
  window.dispatchEvent(new Event('pagehide'));
  fixture.detectChanges();
  expect(api.exitPunchBeacon).toHaveBeenCalledTimes(1);
  expect(element.querySelector('input[name="pin"]')).not.toBeNull();
  fixture.destroy();
  expect(api.exitPunchBeacon).toHaveBeenCalledTimes(1);
});
