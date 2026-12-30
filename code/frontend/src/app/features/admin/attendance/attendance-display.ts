import { HttpErrorResponse } from '@angular/common/http';
import { Status } from './attendance-api';

const ZONE = 'Asia/Ho_Chi_Minh';
const isoDay = new Intl.DateTimeFormat('sv-SE', { timeZone: ZONE, dateStyle: 'short' });
const dateTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: ZONE, dateStyle: 'short', timeStyle: 'medium',
});
export const weekdayShort = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export const weekdays = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];

export const statusLabel: Record<Status, string> = {
  READY: 'Chưa vào ca', WORKING: 'Đang làm', NEEDS_REVIEW: 'Cần kiểm tra', COMPLETED: 'Hoàn tất',
};

export interface EmployeeTone {
  bg: string;
  border: string;
  text: string;
  dot: string;
}

const EMPLOYEE_TONES: EmployeeTone[] = [
  { bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8', dot: '#2563eb' },
  { bg: '#f5f3ff', border: '#ddd6fe', text: '#6d28d9', dot: '#7c3aed' },
  { bg: '#ecfdf5', border: '#a7f3d0', text: '#047857', dot: '#10b981' },
  { bg: '#fff1f2', border: '#fecdd3', text: '#be123c', dot: '#f43f5e' },
  { bg: '#fffbeb', border: '#fde68a', text: '#b45309', dot: '#f59e0b' },
  { bg: '#ecfeff', border: '#a5f3fc', text: '#0e7490', dot: '#06b6d4' },
  { bg: '#fff7ed', border: '#fed7aa', text: '#c2410c', dot: '#f97316' },
  { bg: '#eef2ff', border: '#c7d2fe', text: '#4338ca', dot: '#4f46e5' },
];

export function employeeTone(employeeId: number): EmployeeTone {
  return EMPLOYEE_TONES[Math.abs(employeeId) % EMPLOYEE_TONES.length];
}

export function statusTone(status: Status): string {
  switch (status) {
    case 'COMPLETED': return 'is-done';
    case 'WORKING': return 'is-working';
    case 'NEEDS_REVIEW': return 'is-review';
    default: return 'is-neutral';
  }
}

export function initials(name: string): string {
  const cleaned = name.replace(/\s*\(đã xóa\)\s*$/i, '').trim();
  if (!cleaned) return '?';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const first = Array.from(words[0])[0] ?? '';
    const last = Array.from(words[words.length - 1])[0] ?? '';
    return `${first}${last}`.toLocaleUpperCase('vi-VN') || '?';
  }
  return Array.from(words[0]).slice(0, 2).join('').toLocaleUpperCase('vi-VN') || '?';
}

export function monthBadge(isoDate: string): { month: string; day: string } {
  return { month: `THG ${Number(isoDate.slice(5, 7))}`, day: isoDate.slice(8, 10) };
}

export function weekMonthTitle(mondayIso: string): string {
  const sundayIso = addDays(mondayIso, 6);
  const y1 = Number(mondayIso.slice(0, 4));
  const m1 = Number(mondayIso.slice(5, 7));
  const y2 = Number(sundayIso.slice(0, 4));
  const m2 = Number(sundayIso.slice(5, 7));
  if (y1 === y2 && m1 === m2) return `Tháng ${m1}, ${y1}`;
  if (y1 === y2) return `Tháng ${m1} – Tháng ${m2}, ${y1}`;
  return `Tháng ${m1}/${y1} – Tháng ${m2}/${y2}`;
}

export function today() {
  return isoDay.format(new Date());
}

export function addDays(day: string, days: number) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function monday(day: string) {
  const weekday = new Date(day + 'T00:00:00Z').getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

export function displayDay(day: string) {
  return day.split('-').reverse().join('/');
}

export function localInput(value: string) {
  return dateTime.format(new Date(value)).replace(' ', 'T');
}

export function closingTime(value: string) {
  const day = localInput(value).slice(0, 10);
  return Date.parse(day + 'T20:30:00+07:00');
}

/** HH:mm in Vietnam time. */
export function clockTime(value: string) {
  return localInput(value).slice(11, 16);
}

/** HH:mm:ss in Vietnam time. */
export function clockSeconds(value: string) {
  return localInput(value).slice(11, 19);
}

/** Whole minutes as H:MM. */
export function hours(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Whole minutes as Sample 2 duration (`3h 57m`). */
export function duration(minutes: number) {
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

export function displayTime(value: string | null) {
  if (!value) return '—';
  const [day, time] = localInput(value).split('T');
  return `${displayDay(day)} ${time}`;
}

export function errorCode(error: unknown): string | undefined {
  return error instanceof HttpErrorResponse ? error.error?.error : undefined;
}

/** The owner unlock lapsed: the page goes back to its PIN form. */
export function isLocked(error: unknown) {
  const code = errorCode(error);
  return code === 'owner_locked' || code === 'owner_pin_missing';
}
export function errorMessage(error: unknown) {
  switch (errorCode(error)) {
    case 'incorrect_pin': return 'PIN không đúng. Vui lòng thử lại.';
    case 'pin_locked': return 'Đã nhập sai PIN nhiều lần. Vui lòng thử lại sau 5 phút.';
    case 'owner_pin_missing': return 'Chưa có PIN chủ tiệm. Đặt PIN tại Hồ sơ nhân viên.';
    case 'owner_locked': return 'Cần nhập PIN chủ tiệm để tiếp tục.';
    case 'pin_proof_required': return 'Nhập PIN cũ hoặc PIN chủ tiệm.';
    case 'incorrect_password': return 'Mật khẩu tài khoản không đúng.';
    case 'password_locked': return 'Nhập sai mật khẩu quá nhiều lần. Thử lại sau 5 phút.';
    case 'punch_expired': return 'Phiên chấm công đã hết hạn. Vui lòng chọn lại hồ sơ.';
    case 'shift_changed': return 'Trạng thái ca đã thay đổi. Vui lòng chọn lại hồ sơ.';
    case 'outside_schedule': return 'Hôm nay bạn chưa đăng ký lịch làm việc.';
    case 'open_shift': return 'Nhân viên đang trong ca. Kết thúc ca trước khi xóa.';
    case 'inactive_employee': return 'Hồ sơ nhân viên đã ngừng hoạt động.';
    case 'past_week': return 'Lịch tuần đã qua chỉ được xem.';
    case 'employee_list_changed': return 'Danh sách nhân viên đã thay đổi. Vui lòng tải lại lịch.';
    case 'version_conflict': return 'Dữ liệu đã thay đổi. Tải lại trước khi lưu.';
    case 'shift_overlap': return 'Giờ ca bị chồng lên ca khác của nhân viên này.';
    case 'stale_shift': return 'Ca vừa được sửa ở nơi khác. Tải lại tuần để xem bản mới.';
    case 'cannot_reopen': return 'Không thể mở lại ca đã kết thúc.';
    case 'invalid_shift_time': return 'Giờ ra phải sau giờ vào và không ở tương lai.';
    case 'reason_required': return 'Nhập lý do sửa ca.';
    case 'invalid_week': return 'Tuần không hợp lệ.';
    case 'invalid_range': return 'Khoảng ngày không hợp lệ (tối đa 366 ngày).';
    case 'stale_note': return 'Ghi chú vừa được sửa ở nơi khác. Tải lại để xem bản mới nhất.';
    case 'validation_error': {
      const fields = (error as HttpErrorResponse).error.fieldErrors as Record<string, string[]> | undefined;
      return Object.values(fields ?? {}).flat()[0] ?? 'Vui lòng kiểm tra dữ liệu đã nhập.';
    }
    default: return 'Không thể thực hiện yêu cầu. Vui lòng thử lại.';
  }
}
