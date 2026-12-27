import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { expect, it, vi } from 'vitest';
import { AttendanceApi, Employee, MonthNote, Week } from './attendance-api';
import { Schedule } from './schedule';
import { Confirm } from '../../../shared/confirm/confirm';

const sampleEmployees: Employee[] = [
  { id: 1, code: 'EMP-001', fullName: 'Hưng lùn', phone: null, startedOn: null, active: true, version: 1, openShiftStartedAt: null },
  { id: 2, code: 'EMP-002', fullName: 'Bảo Bảo nè', phone: null, startedOn: null, active: true, version: 1, openShiftStartedAt: null },
];

it('replaces the target draft by employee ID only after confirmation, then warns on leaving', async () => {
  const source: Week = {
    monday: '2026-11-09', today: '2026-11-09', editable: true, version: 1,
    rows: [
      { employeeId: 2, days: [false, true, false, false, false, false, false] },
      { employeeId: 1, days: [true, false, false, false, false, false, false] },
    ],
  };
  const target: Week = {
    ...source, monday: '2026-11-16',
    rows: [
      { employeeId: 1, days: [false, false, false, false, false, true, false] },
      { employeeId: 3, days: [false, false, false, false, false, false, true] },
    ],
  };
  const saveWeek = vi.fn(async (value: Week) => value);
  TestBed.configureTestingModule({
    providers: [{
      provide: AttendanceApi,
      useValue: { employees: async () => [], monthNote: async (month: string) => ({ month, text: '', version: 0 }), week: async (date: string) => date === source.monday ? source : target, saveWeek },
    }],
  });
  const fixture = TestBed.createComponent(Schedule);
  const component = fixture.componentInstance;
  await component.load(target.monday);

  const prompt = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
  try {
    await component.copy();
    expect(component.week()?.rows).toEqual(target.rows);
    prompt.mockResolvedValueOnce(true);
    await component.copy();
    expect(component.week()?.rows).toEqual([
      { employeeId: 1, days: source.rows[1].days },
      { employeeId: 3, days: [false, false, false, false, false, false, false] },
    ]);
    expect(saveWeek).not.toHaveBeenCalled();
    expect(await component.canLeave()).toBe(false);
    await component.save();
    expect(component.canLeave()).toBe(true);
    expect(saveWeek).toHaveBeenCalledTimes(1);
  } finally {
    prompt.mockRestore();
    fixture.destroy();
  }
});

async function setup(monday: string, overrides: Record<string, unknown> = {}, editable = true, rows?: Week['rows']) {
  const week: Week = {
    monday, today: '2026-12-07', editable, version: 1,
    rows: rows ?? [{ employeeId: 1, days: Array(7).fill(false) }],
  };
  const monthNote = vi.fn(async (month: string): Promise<MonthNote> => ({ month, text: 'cũ ' + month, version: 2 }));
  const saveMonthNote = vi.fn(async (month: string, text: string, version: number) => ({ month, text, version: version + 1 }));
  const saveWeek = vi.fn(async (value: Week) => value);
  TestBed.configureTestingModule({ providers: [{
    provide: AttendanceApi,
    useValue: { employees: async () => sampleEmployees, week: async () => week, monthNote, saveMonthNote, saveWeek, ...overrides },
  }] });
  const fixture = TestBed.createComponent(Schedule);
  fixture.detectChanges();
  await fixture.whenStable();
  monthNote.mockClear();
  await fixture.componentInstance.load(monday);
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, monthNote, saveMonthNote, saveWeek };
}

it('shows one month note for a week inside a month', async () => {
  const { fixture, monthNote } = await setup('2026-12-07');
  expect(monthNote.mock.calls.map((call) => call[0])).toEqual(['2026-12']);
  const el: HTMLElement = fixture.nativeElement;
  expect([...el.querySelectorAll('.month-note label')].map((l) => l.textContent)).toEqual(['Ghi chú tháng 12/2026']);
  expect(el.querySelector('textarea')?.getAttribute('maxlength')).toBe('2000');
});

it('shows two boxes in calendar order for a week spanning two months', async () => {
  const { fixture } = await setup('2026-12-28');
  const labels = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.month-note label')].map((l) => l.textContent);
  expect(labels).toEqual(['Ghi chú tháng 12/2026', 'Ghi chú tháng 1/2027']);
});

it('saves a note independently of the schedule, even for a past week', async () => {
  const { fixture, component, saveMonthNote, saveWeek } = await setup('2026-11-02', {}, false);
  const save = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('.month-note button')][0] as HTMLButtonElement;
  expect(save().disabled).toBe(true);
  component.editNote('2026-11', 'mới');
  fixture.detectChanges();
  expect(component.dirty()).toBe(false);
  const prompt = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
  expect(await component.canLeave()).toBe(false);
  prompt.mockRestore();
  expect(save().disabled).toBe(false);
  await component.saveNote('2026-11');
  expect(saveMonthNote).toHaveBeenCalledWith('2026-11', 'mới', 2);
  expect(saveWeek).not.toHaveBeenCalled();
  expect(component.notesDirty()).toBe(false);
  expect(component.canLeave()).toBe(true);
});

it('keeps text typed while a note is saving', async () => {
  let finish: (value: { month: string; text: string; version: number }) => void = () => undefined;
  const saveMonthNote = vi.fn(() => new Promise<{ month: string; text: string; version: number }>((resolve) => { finish = resolve; }));
  const { component } = await setup('2026-12-07', { saveMonthNote });
  component.editNote('2026-12', 'một');
  const saving = component.saveNote('2026-12');
  component.editNote('2026-12', 'một hai');
  finish({ month: '2026-12', text: 'một', version: 3 });
  await saving;
  const box = component.notes()[0];
  expect(box.text).toBe('một hai');
  expect(box.note.version).toBe(3);
  expect(component.notesDirty()).toBe(true);
});

it('shows a stale note conflict inside the box', async () => {
  const stale = new HttpErrorResponse({ status: 409, error: { error: 'stale_note' } });
  const { fixture, component } = await setup('2026-12-07', { saveMonthNote: async () => { throw stale; } });
  component.editNote('2026-12', 'x');
  await component.saveNote('2026-12');
  fixture.detectChanges();
  expect((fixture.nativeElement as HTMLElement).querySelector('.month-note .error')?.textContent)
    .toContain('Ghi chú vừa được sửa ở nơi khác');
  expect(component.notesDirty()).toBe(true);
});

it('does not cap a migrated note longer than 2000 characters', async () => {
  const { fixture } = await setup('2026-12-07', { monthNote: async (month: string) => ({ month, text: 'a'.repeat(2500), version: 1 }) });
  const el: HTMLElement = fixture.nativeElement;
  expect(el.querySelector('textarea')?.hasAttribute('maxlength')).toBe(false);
  expect(el.querySelector('.month-note .muted')?.textContent).toContain('chỉ có thể rút ngắn');
});

it('renders 7 calendar columns with employee name cards (no employee code) and day headcounts', async () => {
  const rows = [
    { employeeId: 1, days: [true, false, false, false, false, false, false] },
    { employeeId: 2, days: [true, true, false, false, false, false, false] },
  ];
  const { fixture } = await setup('2026-12-07', {}, true, rows);
  const el: HTMLElement = fixture.nativeElement;
  const cols = [...el.querySelectorAll('.cal-col')];
  expect(cols).toHaveLength(7);
  expect(cols[0].querySelector('.cal-headcount')?.textContent?.trim()).toBe('2 NV');
  expect(cols[1].querySelector('.cal-headcount')?.textContent?.trim()).toBe('1 NV');
  expect(cols[2].querySelector('.cal-headcount')?.textContent?.trim()).toBe('Trống');
  const firstColText = cols[0].textContent ?? '';
  expect(firstColText).toContain('Hưng lùn');
  expect(firstColText).toContain('Bảo Bảo nè');
  expect(cols[0].querySelector('.cal-event')?.textContent).not.toContain('EMP-001');
});

it('adds via + Thêm popover, removes via ×, closes popover on Escape/outside click, and filters via chips', async () => {
  const rows = [
    { employeeId: 1, days: [true, false, false, false, false, false, false] },
    { employeeId: 2, days: [false, false, false, false, false, false, false] },
  ];
  const { fixture, component } = await setup('2026-12-07', {}, true, rows);
  const el: HTMLElement = fixture.nativeElement;

  el.querySelector<HTMLButtonElement>('.cal-col:nth-child(1) .cal-add-btn')!.click();
  fixture.detectChanges();
  expect(el.querySelector('.cal-popover')?.textContent).toContain('Bảo Bảo nè');

  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  fixture.detectChanges();
  expect(el.querySelector('.cal-popover')).toBeNull();

  el.querySelector<HTMLButtonElement>('.cal-col:nth-child(1) .cal-add-btn')!.click();
  fixture.detectChanges();
  el.querySelector<HTMLButtonElement>('.cal-popover-item')!.click();
  fixture.detectChanges();
  expect(component.dirty()).toBe(true);
  expect(el.querySelector('.cal-col:nth-child(1) .cal-headcount')?.textContent?.trim()).toBe('2 NV');

  const chips = [...el.querySelectorAll<HTMLButtonElement>('.cal-chip')];
  chips[1].click();
  fixture.detectChanges();
  expect(el.querySelectorAll('.cal-col:nth-child(1) .cal-event')).toHaveLength(1);
  expect(el.querySelector('.cal-col:nth-child(1) .cal-event')?.textContent).toContain('Hưng lùn');

  el.querySelector<HTMLButtonElement>('.cal-col:nth-child(1) .cal-event-remove')!.click();
  fixture.detectChanges();
  expect(el.querySelector('.cal-col:nth-child(1) .cal-headcount')?.textContent?.trim()).toBe('1 NV');
});

it('hides × and + Thêm on past read-only weeks', async () => {
  const rows = [{ employeeId: 1, days: [true, false, false, false, false, false, false] }];
  const { fixture } = await setup('2026-11-02', {}, false, rows);
  const el: HTMLElement = fixture.nativeElement;
  expect(el.textContent).toContain('Tuần đã qua · Chỉ xem');
  expect(el.querySelector('.cal-event-remove')).toBeNull();
  expect(el.querySelector('.cal-add-btn')).toBeNull();
});
