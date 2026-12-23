import { HttpErrorResponse } from '@angular/common/http';
export const MAX_ORDER_VALUE = Number.MAX_SAFE_INTEGER;
export const vnd = (value: number | null | undefined) =>
  value == null
    ? '—'
    : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value) + 'đ';
export const integer = (value: unknown, min = 0, max = MAX_ORDER_VALUE): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
export function product(a: unknown, b: unknown): number | null {
  if (!integer(a) || !integer(b)) return null;
  const n = BigInt(a) * BigInt(b);
  return n > BigInt(MAX_ORDER_VALUE) ? null : Number(n);
}
/** A lot name ready to read in a sentence: "T11" becomes "Lô T11", "Lô A" stays. */
export const lotName = (label: string) => (/^lô(?!\p{L})/iu.test(label.normalize('NFC')) ? label : 'Lô ' + label);
/** Same key for names the server counts as one lot: case, spaces and Unicode form do not matter, accents do. */
export const lotKey = (label: string) => label.normalize('NFD').toLowerCase().replace(/\s+/g, ' ').trim();
/** The listed spelling of a lot, or undefined when it is not on the list. */
export const listedLot = (lots: readonly string[], label: string) => {
  const key = lotKey(label);
  return lots.find((l) => lotKey(l) === key);
};
export function orderError(e: HttpErrorResponse): string {
  const errors: Record<string, string> = {
    version_conflict: 'Đơn đã thay đổi. Tải lại dữ liệu trước khi lưu.',
    target_changed: 'Đơn nhận sách vừa thay đổi. Xem lại rồi bấm lần nữa.',
    stock_conflict: 'Sách không còn đủ số lượng. Kiểm tra tồn trước khi thử lại.',
    stock_changed: 'Tồn vừa thay đổi. Kiểm tra số mới rồi xác nhận lại.',
    stock_capacity_conflict: 'Chưa thể nhập lại tồn vì vượt sức chứa. Kiểm tra số tồn của sách.',
    deposit_required: 'Chưa đủ tiền cọc yêu cầu. Ghi nhận tiền đã nhận hoặc xác nhận ngoại lệ.',
    books_unchecked: 'Cần đối chiếu đủ sách trước khi bàn giao.',
    cod_review_required: 'Cần xem lại và xác nhận COD trước khi bàn giao.',
    parcel_weight_review_required: 'Cần xác nhận lại trọng lượng kiện.',
    reservation_conflict: 'Tồn đang giữ không khớp với đơn. Tải lại và kiểm tra.',
    transition_conflict: 'Thao tác không còn phù hợp với trạng thái đơn.',
    idempotency_conflict: 'Nội dung lần thử lại không khớp. Kiểm tra kết quả thao tác trước đó.',
    customer_archived: 'Khách đã được lưu trữ. Chọn khách đang hoạt động.',
    combo_changed: 'Combo vừa được sửa. Chọn lại combo.',
    upload_limit: 'Đang tải quá nhiều ảnh. Chờ vài phút rồi bấm lưu lại.',
    combo_retired: 'Combo đã được lưu trữ. Chọn combo khác.',
    forbidden: 'Bạn không có quyền quản lý đơn hàng.',
    not_found: 'Không tìm thấy đơn hoặc dòng sách này.',
  };
  if (e.status === 0 || e.status >= 500)
    return 'Chưa xác định được kết quả lưu. Thử lại cùng yêu cầu để kiểm tra, không tạo giao dịch mới.';
  return (
    errors[e.error?.error] || e.error?.message || 'Không thể lưu. Kiểm tra thông tin và thử lại.'
  );
}

export function keepEnd(until: string | null): string | null {
  const n = until ? Date.parse(until) : NaN;
  return Number.isFinite(n) ? new Date(n - 1).toISOString() : null;
}
