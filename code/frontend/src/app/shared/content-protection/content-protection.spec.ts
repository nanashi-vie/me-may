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
  // `keyCode` follows the layout like `key` does, and stays a letter when Option turns `key` into a symbol.
  const k = (o: Partial<KeyboardEvent>) => ({
    key: '', code: '', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false,
    keyCode: /^Key[A-Z]$/.test(o.code ?? '') ? o.code!.charCodeAt(3) : 0, ...o,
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
    k({ metaKey: true, shiftKey: true, key: 'c', code: 'KeyC' }),
    k({ ctrlKey: true, shiftKey: true, key: 'K', code: 'KeyK' }),
    k({ metaKey: true, altKey: true, key: '˚', code: 'KeyK' }),
    // Dvorak: the letters sit on other keys.
    k({ ctrlKey: true, shiftKey: true, key: 'I', code: 'KeyG', keyCode: 73 }),
    k({ ctrlKey: true, key: 'u', code: 'KeyF', keyCode: 85 }),
    k({ metaKey: true, altKey: true, key: 'ˆ', code: 'KeyG', keyCode: 73 }),
    // A Cyrillic layout types no Latin letter: the browser falls back to the key's place, as its own shortcuts do.
    k({ ctrlKey: true, shiftKey: true, key: 'Ш', code: 'KeyI', keyCode: 73 }),
  ])('chặn %o', e => expect(isDevtoolsShortcut(e)).toBe(true));

  it.each([
    k({ ctrlKey: true, key: 'c', code: 'KeyC' }),
    k({ metaKey: true, key: 'c', code: 'KeyC' }),
    k({ ctrlKey: true, shiftKey: true, key: 'V', code: 'KeyV' }),
    k({ key: 'i', code: 'KeyI' }),
    k({ metaKey: true, key: 'u', code: 'KeyU' }),
    k({ metaKey: true, shiftKey: true, key: 'v', code: 'KeyV' }),
    k({ ctrlKey: true, key: 'k', code: 'KeyK' }),
    // Dvorak: H sits on the J key and G on the U key.
    k({ ctrlKey: true, shiftKey: true, key: 'H', code: 'KeyJ', keyCode: 72 }),
    k({ ctrlKey: true, key: 'g', code: 'KeyU', keyCode: 71 }),
  ])('cho qua %o', e => expect(isDevtoolsShortcut(e)).toBe(false));
});
