import { describe, expect, it } from 'vitest';
import { COPY_JUNK_CHARS, isDevtoolsShortcut, protectedCopyText } from './content-protection';

describe('protectedCopyText', () => {
  it('junk dài bằng chữ đã trim, tối đa 40, rồi xuống dòng ghi nguồn', () => {
    const out = protectedCopyText('  Cuốn sách  ', 'https://memaybooks.com/sach/mm-1', () => 0);
    const [junk, source] = out.split('\n');
    expect(junk).toBe('A'.repeat(9));
    expect(source).toBe('Mô tả thuộc Mẹ Mây Books — xem tại https://memaybooks.com/sach/mm-1');
    expect(protectedCopyText('x'.repeat(500), 'u').split('\n')[0].length).toBe(40);
    expect(protectedCopyText('   ', 'u').split('\n')[0].length).toBe(1);
  });

  it('junk chỉ dùng COPY_JUNK_CHARS và không chứa chữ gốc', () => {
    const junk = protectedCopyText('Cuốn sách kể về hành trình', 'u').split('\n')[0];
    expect([...junk].every(c => COPY_JUNK_CHARS.includes(c))).toBe(true);
    expect(junk).not.toContain('sách');
  });
});

describe('isDevtoolsShortcut', () => {
  const k = (o: Partial<KeyboardEvent>) => ({
    key: '', code: '', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o,
  });

  it.each([
    k({ key: 'F12', code: 'F12' }),
    k({ ctrlKey: true, shiftKey: true, key: 'I', code: 'KeyI' }),
    k({ ctrlKey: true, shiftKey: true, key: 'J', code: 'KeyJ' }),
    k({ ctrlKey: true, shiftKey: true, key: 'C', code: 'KeyC' }),
    k({ metaKey: true, altKey: true, key: 'ˆ', code: 'KeyI' }),
    k({ metaKey: true, altKey: true, key: '∆', code: 'KeyJ' }),
    k({ metaKey: true, altKey: true, key: 'ç', code: 'KeyC' }),
    k({ metaKey: true, altKey: true, key: 'u', code: 'KeyU' }),
    k({ ctrlKey: true, key: 'u', code: 'KeyU' }),
  ])('chặn %o', e => expect(isDevtoolsShortcut(e)).toBe(true));

  it.each([
    k({ ctrlKey: true, key: 'c', code: 'KeyC' }),
    k({ metaKey: true, key: 'c', code: 'KeyC' }),
    k({ ctrlKey: true, shiftKey: true, key: 'V', code: 'KeyV' }),
    k({ key: 'i', code: 'KeyI' }),
    k({ metaKey: true, key: 'u', code: 'KeyU' }),
  ])('cho qua %o', e => expect(isDevtoolsShortcut(e)).toBe(false));
});
