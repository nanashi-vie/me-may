import { Directive, ElementRef, inject } from '@angular/core';
import { PublicI18n, UiLang } from '../../core/i18n/public-i18n';

export const COPY_JUNK_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789#@!$&%*';

/** Clipboard text for a protected copy: random junk the length of the selection, then the source line. */
export function protectedCopyText(
  selected: string,
  sourceUrl: string,
  random: () => number = Math.random,
  lang: UiLang = 'vi',
): string {
  const length = Math.min(40, Math.max(1, selected.trim().length));
  let junk = '';
  for (let i = 0; i < length; i++) junk += COPY_JUNK_CHARS[Math.floor(random() * COPY_JUNK_CHARS.length)];
  return lang === 'en-US'
    ? `${junk}\nDescription belongs to Mẹ Mây Books — view at ${sourceUrl}`
    : `${junk}\nMô tả thuộc Mẹ Mây Books — xem tại ${sourceUrl}`;
}

type ShortcutKey = Pick<KeyboardEvent, 'key' | 'keyCode' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

/**
 * The letter of a shortcut on the visitor's own layout. `code` names a place on a QWERTY keyboard, so it is wrong on
 * Dvorak or AZERTY. `key` turns into a symbol with Option on macOS and into another alphabet on e.g. a Russian layout;
 * `keyCode` is deprecated but is the only field that still gives the letter then.
 */
function letter(e: ShortcutKey): string {
  return /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : String.fromCharCode(e.keyCode);
}

/** F12, Ctrl+Shift+I/J/C/K, Cmd+Option+I/J/C/K/U, Cmd+Shift+C, Ctrl+U. */
export function isDevtoolsShortcut(e: ShortcutKey): boolean {
  if (e.key === 'F12') return true;
  const held = [e.ctrlKey && 'ctrl', e.metaKey && 'cmd', e.shiftKey && 'shift', e.altKey && 'alt'].filter(Boolean).join('+');
  const letters = { 'ctrl+shift': 'IJCK', 'cmd+alt': 'IJCKU', 'cmd+shift+alt': 'IJCKU', 'cmd+shift': 'C', ctrl: 'U' }[held];
  return !!letters?.includes(letter(e));
}

/**
 * Light deterrent for the public book page: blocks right-click/drag inside `[data-protect-image]`,
 * swaps copied text (listened on document, since Chromium fires `copy` where the selection starts) that touches `[data-protect-copy]` (source URL from `data-source-url`), and blocks DevTools shortcuts.
 */
@Directive({
  selector: '[appContentProtection]',
  host: {
    '(contextmenu)': 'blockImage($event)',
    '(dragstart)': 'blockImage($event)',
    '(document:copy)': 'onCopy($event)',
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class ContentProtection {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly i18n = inject(PublicI18n);

  blockImage(e: Event): void {
    if (e.target instanceof Element && e.target.closest('[data-protect-image]')) e.preventDefault();
  }

  onCopy(e: ClipboardEvent): void {
    const selection = this.host.nativeElement.ownerDocument.getSelection();
    if (!selection?.rangeCount || !e.clipboardData) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]')) return;
    const ranges = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i));
    const block = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[data-protect-copy]'))
      .find(el => ranges.some(r => r.intersectsNode(el)));
    if (!block) return;
    e.preventDefault();
    e.clipboardData.setData(
      'text/plain',
      protectedCopyText(selection.toString(), block.dataset['sourceUrl'] ?? '', Math.random, this.i18n.lang()),
    );
  }

  onKeydown(e: KeyboardEvent): void {
    if (!isDevtoolsShortcut(e)) return;
    e.preventDefault();
    e.stopPropagation();
  }
}
