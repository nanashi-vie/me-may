import { Component, computed, HostListener, inject, OnInit, signal } from '@angular/core';
import { AttendanceApi, Employee, MonthNote, Week } from './attendance-api';
import { addDays, displayDay, errorMessage, monday, today, weekdays } from './attendance-display';
import { Toast } from '../../../shared/toast/toast';

export const NOTE_LIMIT = 2000;
interface NoteBox { note: MonthNote; text: string; error: string; saving: boolean }
const length = (text: string) => [...text].length;
const noteChanged = (box: NoteBox) => box.text !== box.note.text;

@Component({
  templateUrl: './schedule.html',
  styleUrl: './attendance.scss',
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
  readonly weekdays = weekdays;
  readonly day = displayDay;
  readonly date = addDays;
  readonly notes = signal<NoteBox[]>([]);
  readonly canEdit = computed(() => Boolean(this.week()?.editable));
  readonly dirty = computed(() => JSON.stringify(this.week()?.rows) !== JSON.stringify(this.saved()?.rows));
  readonly notesDirty = computed(() => this.notes().some(noteChanged));

  ngOnInit() { void this.load(monday(today())); }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.notesDirty()) event.preventDefault();
  }

  canLeave() {
    return !(this.dirty() || this.notesDirty()) || window.confirm('Trang có thay đổi chưa lưu. Rời trang và bỏ thay đổi?');
  }

  async changeWeek(week: string) {
    if (this.busy() || !this.canLeave()) return;
    await this.load(week);
  }

  current() {
    void this.changeWeek(monday(this.week()?.today ?? today()));
  }

  async load(monday: string) {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const months = [...new Set([monday, addDays(monday, 6)].map((day) => day.slice(0, 7)))];
      const [week, employees, notes] = await Promise.all([
        this.api.week(monday), this.api.employees(), Promise.all(months.map((month) => this.api.monthNote(month))),
      ]);
      this.notes.set(notes.map((note) => ({ note, text: note.text, error: '', saving: false })));
      this.employees.set(new Map(employees.map((employee) => [employee.id, employee])));
      this.saved.set(week);
      this.week.set(week);
    } catch (error) { this.error.set(errorMessage(error)); }
    finally { this.busy.set(false); }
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
    const hasSchedule = [week, this.saved()].some((value) =>
      (value?.rows ?? []).some((row) => row.days.some(Boolean)));
    if ((hasSchedule || this.dirty()) && !window.confirm(
      'Tuần đang mở đã có lịch hoặc có thay đổi chưa lưu. Thay các ô bằng lịch tuần trước?',
    )) return;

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
