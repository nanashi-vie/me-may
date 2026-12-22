import { afterNextRender, Component, ElementRef, HostListener, inject, Injector, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface ActionMenuItem<K extends string = string> {
  key: K;
  label: string;
  /** Opens a page instead of emitting `pick`. */
  link?: string;
  danger?: boolean;
  disabled?: boolean;
}

let menus = 0;
const GAP = 6;
const EDGE = 8;
const STEP: Record<string, (i: number, n: number) => number> = {
  ArrowDown: (i, n) => (i + 1) % n,
  ArrowUp: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_, n) => n - 1,
};

/** The round ⋮ button holding the secondary actions of a page header or a row. */
@Component({
  selector: 'app-action-menu',
  imports: [RouterLink],
  templateUrl: './action-menu.html',
  styleUrl: './action-menu.scss',
})
export class ActionMenu<K extends string = string> {
  /** Accessible name of both the button and its menu. */
  readonly label = input.required<string>();
  readonly items = input.required<ActionMenuItem<K>[]>();
  readonly disabled = input(false);
  readonly pick = output<K>();
  readonly open = signal(false);
  readonly menuId = `action-menu-${++menus}`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  toggle() {
    this.open.update((v) => !v);
    if (!this.open()) return;
    afterNextRender(
      () => {
        this.place();
        this.choices()[0]?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
    // The menu is fixed to the screen, so it cannot follow a scrolling page.
    document.addEventListener('scroll', () => this.close(false), { capture: true, once: true, passive: true });
  }
  /** The button takes focus back first, so a dialog opened by the choice returns focus to it. */
  choose(key: K) {
    this.close(true);
    this.pick.emit(key);
  }
  focus() {
    this.button()?.focus();
  }
  keydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close(true);
      return;
    }
    const move = STEP[event.key];
    if (!move) return;
    event.preventDefault();
    const choices = this.choices();
    choices[move(choices.indexOf(document.activeElement as HTMLElement), choices.length)]?.focus();
  }
  /** Tab or a click elsewhere moves focus out of the open menu: it closes. */
  focusout(event: FocusEvent) {
    if (this.open() && !this.host.nativeElement.contains(event.relatedTarget as Node | null)) this.close(false);
  }
  @HostListener('document:click', ['$event'])
  outside(event: MouseEvent) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close(false);
  }
  @HostListener('window:resize')
  resized() {
    if (this.open()) this.close(false);
  }
  close(refocus: boolean) {
    this.open.set(false);
    if (refocus) this.focus();
  }
  /** Fixed placement keeps the menu whole inside tables and cards that clip or scroll. */
  private place() {
    const menu = this.host.nativeElement.querySelector<HTMLElement>('.actions-menu');
    const at = this.button()?.getBoundingClientRect();
    if (!menu || !at) return;
    const { offsetWidth: width, offsetHeight: height } = menu;
    const below = at.bottom + GAP;
    const fits = below + height <= window.innerHeight - EDGE || at.top - GAP - height < EDGE;
    menu.style.top = `${fits ? below : at.top - GAP - height}px`;
    menu.style.left = `${Math.max(EDGE, at.right - width)}px`;
  }
  private button() {
    return this.host.nativeElement.querySelector<HTMLButtonElement>('.actions-menu-toggle');
  }
  private choices() {
    return Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'));
  }
}
