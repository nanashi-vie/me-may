import { Component, input, output } from '@angular/core';
import { LastEdit, ShiftView, WeekCard } from './attendance-api';
import {
  clockTime, displayDay, displayTime, duration, employeeTone, initials, statusLabel, statusTone, weekdayShort,
} from './attendance-display';

/** Read-only weekly timesheet; `editable` adds the owner's Sửa buttons. Owner-only fields show only when present. */
@Component({
  selector: 'app-week-card',
  templateUrl: './week-card.html',
  styleUrls: ['./attendance.scss', './week-card.scss'],
})
export class WeekCardView {
  readonly card = input.required<WeekCard>();
  readonly editable = input(false);
  readonly edit = output<ShiftView>();
  readonly duration = duration;
  readonly clock = clockTime;
  readonly statusLabel = statusLabel;
  readonly initials = initials;
  readonly employeeTone = employeeTone;
  readonly statusTone = statusTone;

  dayLabel(date: string, index: number) {
    return `${weekdayShort[index]} ${displayDay(date).slice(0, 5)}`;
  }

  monthLabel(month: string) {
    return `Tháng ${Number(month.slice(5, 7))}`;
  }

  editNote(edit: LastEdit) {
    return `Đã sửa: ${edit.reason} · ${edit.actorEmail} · ${displayTime(edit.recordedAt)}`;
  }
}
