import { HttpErrorResponse } from '@angular/common/http';
import { lotKey, lotName, orderError } from './order-values';

describe('lots', () => {
  it('reads as a lot whatever the owner typed', () => {
    expect(['Lô A', 'lô a', 'Lô', 'T11', 'Lông vũ', 'lô A'].map(lotName)).toEqual([
      'Lô A', 'lô a', 'Lô', 'Lô T11', 'Lô Lông vũ', 'lô A',
    ]);
  });
  it('ignores case, spaces and Unicode form but not accents', () => {
    const key = lotKey('Lô A');
    expect(lotKey(' LÔ   a ')).toBe(key);
    expect(lotKey('Lô A'.normalize('NFD'))).toBe(key);
    expect(lotKey('Lô Á')).not.toBe(key);
    expect(lotKey('A')).not.toBe(key);
  });
});
describe('orderError', () => {
  it.each([
    ['combo_changed', 'Combo vừa được sửa. Chọn lại combo.'],
    ['upload_limit', 'Đang tải quá nhiều ảnh. Chờ vài phút rồi bấm lưu lại.'],
    ['combo_retired', 'Combo đã được lưu trữ. Chọn combo khác.'],
  ])('says %s in Vietnamese', (code, text) => {
    expect(orderError(new HttpErrorResponse({ status: 409, error: { error: code } }))).toBe(text);
  });
});
