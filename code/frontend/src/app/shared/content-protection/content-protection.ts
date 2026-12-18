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

type ShortcutKey = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

/** F12, Ctrl+Shift+I/J/C, Cmd+Option+I/J/C/U, Ctrl+U. Uses `code` because Option changes `key` on macOS. */
export function isDevtoolsShortcut(e: ShortcutKey): boolean {
  if (e.key === 'F12') return true;
  if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey) return ['KeyI', 'KeyJ', 'KeyC'].includes(e.code);
  if (e.metaKey && e.altKey && !e.ctrlKey) return ['KeyI', 'KeyJ', 'KeyC', 'KeyU'].includes(e.code);
  return e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && e.code === 'KeyU';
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
