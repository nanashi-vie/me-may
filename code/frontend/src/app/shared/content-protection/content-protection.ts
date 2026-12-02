export const COPY_JUNK_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789#@!$&%*';

/** Clipboard text for a protected copy: random junk the length of the selection, then the source line. */
export function protectedCopyText(selected: string, sourceUrl: string, random: () => number = Math.random): string {
  const length = Math.min(40, Math.max(1, selected.trim().length));
  let junk = '';
  for (let i = 0; i < length; i++) junk += COPY_JUNK_CHARS[Math.floor(random() * COPY_JUNK_CHARS.length)];
  return `${junk}\nMô tả thuộc Mẹ Mây Books — xem tại ${sourceUrl}`;
}

type ShortcutKey = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

/** F12, Ctrl+Shift+I/J/C, Cmd+Option+I/J/C/U, Ctrl+U. Uses `code` because Option changes `key` on macOS. */
export function isDevtoolsShortcut(e: ShortcutKey): boolean {
  if (e.key === 'F12') return true;
  if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey) return ['KeyI', 'KeyJ', 'KeyC'].includes(e.code);
  if (e.metaKey && e.altKey && !e.ctrlKey) return ['KeyI', 'KeyJ', 'KeyC', 'KeyU'].includes(e.code);
  return e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && e.code === 'KeyU';
}
