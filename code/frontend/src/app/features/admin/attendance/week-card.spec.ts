import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { ShiftView, WeekCard } from './attendance-api';
import { WeekCardView } from './week-card';

function shift(fields: Partial<ShiftView>): ShiftView {
  return {
    id: 1, startedAt: '2026-12-01T08:31:00+07:00', endedAt: '2026-12-01T17:02:00+07:00', minutes: 511,
    status: 'COMPLETED', outOfSchedule: null, edited: false, lastEdit: null, version: null, ...fields,
  };
}

function card(): WeekCard {
  const days = [
    { date: '2026-11-24', registered: true, shifts: [
      shift({ id: 1, startedAt: '2026-11-24T08:30:00+07:00', endedAt: '2026-11-24T12:00:00+07:00', minutes: 210 }),
      shift({ id: 2, startedAt: '2026-11-24T13:00:00+07:00', endedAt: '2026-11-24T17:00:00+07:00', minutes: 240, edited: true }),
    ] },
    { date: '2026-11-25', registered: true, shifts: [
      shift({ id: 3, startedAt: '2026-11-25T08:40:00+07:00', endedAt: null, minutes: null, status: 'NEEDS_REVIEW' }),
    ] },
    { date: '2026-11-26', registered: true, shifts: [] },
    { date: '2026-11-27', registered: false, shifts: [] },
    { date: '2026-11-28', registered: false, shifts: [] },
    { date: '2026-11-29', registered: false, shifts: [] },
    { date: '2026-11-30', registered: false, shifts: [] },
  ];
  return {
    employeeId: 1, code: 'EMP-001', name: 'Tao', monday: '2026-11-24', today: '2026-11-25', days,
    week: { days: 4, minutes: 1880, reviewCount: 1 },
    months: [{ month: '2026-11', days: 18, minutes: 8430 }, { month: '2026-12', days: 0, minutes: 0 }],
  };
}

function render(value: WeekCard, editable = false) {
  const fixture = TestBed.createComponent(WeekCardView);
  fixture.componentRef.setInput('card', value);
  fixture.componentRef.setInput('editable', editable);
  fixture.detectChanges();
  return fixture;
}

it('renders 3 columns for read-only employee view with Sample 2 timeline, merged registration and KPI chips', () => {
  const element: HTMLElement = render(card()).nativeElement;
  const headers = [...element.querySelectorAll('thead th')].map((cell) => cell.textContent?.trim());
  expect(headers).toEqual(['Thứ', 'Vào – Ra', 'Trạng thái']);

  const rows = [...element.querySelectorAll('tbody tr')];
  expect(rows.length).toBe(2 + 1 + 5);
  expect(rows[0].textContent).toContain('T2 24/11');
  expect(rows[0].textContent).toContain('Có lịch');
  expect(rows[0].textContent).toContain('08:30');
  expect(rows[0].textContent).toContain('3h 30m');
  expect(rows[0].textContent).toContain('12:00');
  expect(rows[1].textContent).toContain('4h 00m');
  expect(rows[1].textContent).toContain('✎');
  expect(rows[2].textContent).toContain('Hôm nay');
  expect(rows[2].textContent).toContain('Cần kiểm tra');
  expect(rows[2].querySelector('.shift-timeline')?.classList).toContain('is-review');
  expect(rows[2].textContent).toContain('Chưa kết thúc');
  expect(rows[3].textContent).toContain('Chưa có ca');
  expect(rows[4].classList).toContain('dim');
  expect(rows[4].textContent).toContain('Không lịch');
  expect(rows[4].textContent).not.toContain('Chưa có ca');
  expect(element.textContent).toContain('Tuần: 4 ngày · 31h 20m');
  expect(element.textContent).toContain('1 ca cần kiểm tra');
  expect(element.textContent).toContain('Tháng 11: 18 ngày · 140h 30m');
  expect(element.textContent).toContain('Tháng 12: 0 ngày · 0h 00m');
  expect(element.querySelector('button')).toBeNull();
  expect(element.querySelector('[title]')).toBeNull();
  expect(element.textContent).not.toContain('Ngoài lịch');
});

it('shows the dashed blue timeline state when a shift is currently working', () => {
  const value = card();
  value.days[1].shifts[0] = shift({ id: 3, startedAt: '2026-11-25T08:40:00+07:00', endedAt: null, minutes: null, status: 'WORKING' });
  value.week = { days: 4, minutes: 1880, reviewCount: 0 };
  const element: HTMLElement = render(value).nativeElement;
  const timeline = element.querySelector('.shift-timeline.is-working');
  expect(timeline).not.toBeNull();
  expect(timeline?.textContent).toContain('Đang làm');
  expect(element.textContent).not.toContain('cần kiểm tra');
});

it('gives the owner 4 columns with edit buttons, outside-schedule badge and last edit reason', () => {
  const value = card();
  value.days[0].shifts[1] = {
    ...value.days[0].shifts[1], outOfSchedule: true, version: 3,
    lastEdit: { reason: 'Quên bấm', actorEmail: 'chu@example.test', recordedAt: '2026-11-24T18:00:00+07:00' },
  };
  const fixture = render(value, true);
  const element: HTMLElement = fixture.nativeElement;
  const headers = [...element.querySelectorAll('thead th')].map((cell) => cell.textContent?.trim());
  expect(headers).toEqual(['Thứ', 'Vào – Ra', 'Trạng thái', 'Sửa ca']);

  const edited: ShiftView[] = [];
  fixture.componentInstance.edit.subscribe((shift) => edited.push(shift));
  const buttons = element.querySelectorAll<HTMLButtonElement>('button');
  expect(buttons.length).toBe(3);
  buttons[1].click();
  expect(edited[0].id).toBe(2);
  expect(element.textContent).toContain('Ngoài lịch');
  const marker = element.querySelector('[title]')!;
  expect(marker.getAttribute('title')).toContain('Quên bấm');
  expect(marker.getAttribute('title')).toContain('chu@example.test');
  expect(marker.getAttribute('tabindex')).toBe('0');
  expect(marker.querySelector('.sr-only')!.textContent).toContain('Quên bấm');
});
