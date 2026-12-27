import { Component, computed, HostListener, inject, OnInit, signal } from '@angular/core';
import { AttendanceApi, Employee, MonthNote, Week } from './attendance-api';
import {
  addDays, displayDay, employeeTone, errorMessage, monday, monthBadge, today, weekdays, weekdayShort, weekMonthTitle,
} from './attendance-display';
import { Toast } from '../../../shared/toast/toast';
import { ActionMenu } from '../../../shared/action-menu/action-menu';
import { Confirm, discard } from '../../../shared/confirm/confirm';

export const NOTE_LIMIT = 2000;
interface NoteBox { note: MonthNote; text: string; error: string; saving: boolean }
const length = (text: string) => [...text].length;
const noteChanged = (box: NoteBox) => box.text !== box.note.text;

@Component({
  imports: [ActionMenu],
  templateUrl: './schedule.html',
  styleUrls: ['./attendance.scss', './schedule.scss'],
})
export class Schedule implements OnInit {
  private readonly api = inject(AttendanceApi);
  private readonly saved = signal<Week | null>(null);
  readonly week = signal<Week | null>(null);
  readonly employees = signal(new Map<number, Employee>());
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  private readonly toast = inject(Toast);
  private readonly confirm = inject(Confirm);
  readonly weekdays = weekdays;
  readonly weekdayShort = weekdayShort;
  readonly day = displayDay;
  readonly date = addDays;
  readonly notes = signal<NoteBox[]>([]);
  readonly selectedEmployeeId = signal<number | null>(null);
  readonly openPopoverDay = signal<number | null>(null);
  readonly canEdit = computed(() => Boolean(this.week()?.editable));
  readonly dirty = computed(() => JSON.stringify(this.week()?.rows) !== JSON.stringify(this.saved()?.rows));
  readonly notesDirty = computed(() => this.notes().some(noteChanged));
  readonly todayBadge = computed(() => monthBadge(this.week()?.today ?? today()));
  readonly monthTitle = computed(() => {
    const currentWeek = this.week();
    return currentWeek ? weekMonthTitle(currentWeek.monday) : '';
  });
  readonly employeeChips = computed(() => {
    const currentWeek = this.week();
    if (!currentWeek) return [];
    const map = this.employees();
    return currentWeek.rows.map((row) => ({
      employeeId: row.employeeId,
      name: map.get(row.employeeId)?.fullName || String(row.employeeId),
      count: row.days.filter(Boolean).length,
      tone: employeeTone(row.employeeId),
    }));
  });
  readonly dayColumns = computed(() => {
    const currentWeek = this.week();
    if (!currentWeek) return [];
    const map = this.employees();
    const filterId = this.selectedEmployeeId();
    return weekdays.map((weekday, index) => {
      const cellDate = addDays(currentWeek.monday, index);
      let totalCount = 0;
      const scheduled: { employeeId: number; name: string; tone: ReturnType<typeof employeeTone> }[] = [];
      const unscheduled: { employeeId: number; name: string; tone: ReturnType<typeof employeeTone> }[] = [];
      for (const row of currentWeek.rows) {
        const entry = {
          employeeId: row.employeeId,
          name: map.get(row.employeeId)?.fullName || String(row.employeeId),
          tone: employeeTone(row.employeeId),
        };
        if (row.days[index]) {
          totalCount++;
          if (filterId === null || row.employeeId === filterId) scheduled.push(entry);
        } else {
          unscheduled.push(entry);
        }
      }
      if (filterId !== null) {
        unscheduled.sort((a, b) => (a.employeeId === filterId ? -1 : b.employeeId === filterId ? 1 : 0));
      }
      return {
        index,
        date: cellDate,
        weekday,
        shortWeekday: weekdayShort[index],
        dayNumber: Number(cellDate.slice(8, 10)),
        isToday: cellDate === currentWeek.today,
        totalCount,
        scheduled,
        unscheduled,
      };
    });
  });

  ngOnInit() { void this.load(monday(today())); }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.notesDirty()) event.preventDefault();
  }

  @HostListener('document:pointerdown', ['$event'])
  onDocumentPointerDown(event: Event) {
    if (this.openPopoverDay() === null) return;
    const target = event.target as HTMLElement | null;
    if (!target?.closest('.cal-add-wrap')) this.closePopover();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closePopover();
  }

  canLeave(): boolean | Promise<boolean> {
    return !(this.dirty() || this.notesDirty()) || this.confirm.ask(discard('Lịch hoặc ghi chú đang sửa chưa được lưu.'));
  }

  async changeWeek(week: string) {
    if (this.busy() || !(await this.canLeave())) return;
    await this.load(week);
  }

  current() {
    void this.changeWeek(monday(this.week()?.today ?? today()));
  }

  async load(monday: string) {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.closePopover();
    try {
      const months = [...new Set([monday, addDays(monday, 6)].map((day) => day.slice(0, 7)))];
      const [week, employees, notes] = await Promise.all([
        this.api.week(monday), this.api.employees(), Promise.all(months.map((month) => this.api.monthNote(month))),
      ]);
      this.notes.set(notes.map((note) => ({ note, text: note.text, error: '', saving: false })));
      this.employees.set(new Map(employees.map((employee) => [employee.id, employee])));
      this.saved.set(week);
      this.week.set(week);
      const selected = this.selectedEmployeeId();
      if (selected !== null && !week.rows.some((row) => row.employeeId === selected)) {
        this.selectedEmployeeId.set(null);
      }
    } catch (error) { this.error.set(errorMessage(error)); }
    finally { this.busy.set(false); }
  }

  selectFilter(employeeId: number | null) {
    this.closePopover();
    this.selectedEmployeeId.update((current) => (employeeId !== null && current === employeeId ? null : employeeId));
  }

  togglePopover(dayIndex: number) {
    if (!this.canEdit() || this.busy()) return;
    this.openPopoverDay.update((current) => (current === dayIndex ? null : dayIndex));
  }

  closePopover() {
    this.openPopoverDay.set(null);
  }

  addEmployee(employeeId: number, dayIndex: number) {
    this.toggle(employeeId, dayIndex, true);
    const remaining = this.week()?.rows.some((row) => !row.days[dayIndex]);
    if (!remaining) this.closePopover();
  }

  removeEmployee(employeeId: number, dayIndex: number) {
    this.toggle(employeeId, dayIndex, false);
  }

  toggle(employeeId: number, day: number, checked: boolean) {
    const week = this.week();
    if (!week || !this.canEdit() || this.busy()) return;
    this.notice.set('');
    this.week.set({ ...week, rows: week.rows.map((row) => row.employeeId !== employeeId ? row : {
      ...row, days: row.days.map((value, i) => i === day ? checked : value),
    }) });
  }

  async copy() {
    const week = this.week();
    if (!week || !this.canEdit() || this.busy()) return;
    this.closePopover();
    const hasSchedule = [week, this.saved()].some((value) =>
      (value?.rows ?? []).some((row) => row.days.some(Boolean)));
    if ((hasSchedule || this.dirty()) && !(await this.confirm.ask({
      title: 'Thay bằng lịch tuần trước?',
      text: 'Tuần đang mở đã có lịch hoặc có thay đổi chưa lưu. Các ô sẽ được thay bằng lịch tuần trước.',
      yes: 'Thay lịch',
      danger: true,
    }))) return;
    if (this.busy() || this.week() !== week) return;

    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const previous = await this.api.week(addDays(week.monday, -7));
      const source = new Map(previous.rows.map((row) => [row.employeeId, row.days]));
      this.week.set({ ...week, rows: week.rows.map((row) => ({
        employeeId: row.employeeId, days: source.get(row.employeeId) ?? row.days.map(() => false),
      })) });
      this.notice.set('Đã sao chép lịch vào bảng. Bấm Lưu lịch để ghi thay đổi.');
    } catch (error) { this.error.set(errorMessage(error)); }
    finally { this.busy.set(false); }
  }

  label(month: string) {
    return `Ghi chú tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;
  }

  noteOverLimit(box: NoteBox) { return length(box.note.text) > NOTE_LIMIT; }

  noteChanged = noteChanged;

  editNote(month: string, text: string) {
    this.patchNote(month, { text, error: '' });
  }

  async saveNote(month: string) {
    const box = this.notes().find((value) => value.note.month === month);
    if (!box || !noteChanged(box) || box.saving) return;
    this.patchNote(month, { saving: true, error: '' });
    const sent = box.text;
    try {
      const note = await this.api.saveMonthNote(month, sent, box.note.version);
      // Text typed while saving stays in the box and counts as a pending change.
      const current = this.notes().find((value) => value.note.month === month)?.text ?? sent;
      this.patchNote(month, { note, text: current === sent ? note.text : current, saving: false });
      this.toast.show(`Đã lưu ${this.label(month).toLowerCase()}.`);
    } catch (error) { this.patchNote(month, { saving: false, error: errorMessage(error) }); }
  }

  private patchNote(month: string, patch: Partial<NoteBox>) {
    this.notes.update((boxes) => boxes.map((box) => box.note.month === month ? { ...box, ...patch } : box));
  }

  async save() {
    const week = this.week();
    if (!week || !this.canEdit() || !this.dirty() || this.busy()) return;
    this.closePopover();
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const saved = await this.api.saveWeek(week);
      this.saved.set(saved);
      this.week.set(saved);
      this.toast.show('Đã lưu lịch làm việc.');
    } catch (error) { this.error.set(errorMessage(error)); }
    finally { this.busy.set(false); }
  }
}
