import { DOCUMENT, formatDate, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, Component, computed, effect, ElementRef, inject, Injector, input, linkedSignal, signal, untracked, viewChild,
} from '@angular/core';
import { AdminLiveStore } from './admin-live-store';

/** The live button that stays on every admin page: in the sidebar, a round one in the collapsed sidebar, a bar on phones. */
@Component({
  selector: 'app-live-control',
  imports: [NgTemplateOutlet],
  templateUrl: './live-control.html',
  styleUrl: './live-control.scss',
  host: {
    '[class.is-bar]': 'bar()',
    '(document:pointerdown)': 'pressOutside($event)',
    '(document:keydown.escape)': 'escape()',
  },
})
export class LiveControl {
  readonly store = inject(AdminLiveStore);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly round = viewChild<ElementRef<HTMLButtonElement>>('round');

  readonly rail = input(false);
  readonly bar = input(false);

  readonly locked = computed(() => this.store.busy() || !this.store.state());
  /** Empty when not live. Without a clear answer of TikTok it tells the end set for the live. */
  readonly liveText = computed(() => {
    const state = this.store.live() ? this.store.state() : null;
    if (!state?.endsAt) return '';
    const tiktok = this.store.tiktok();
    if (tiktok === 'LIVE') return 'Đang live · theo TikTok';
    if (tiktok === 'NOT_SEEN') return 'Đang live · chưa thấy trên TikTok';
    return `Đang live · tự tắt ${this.time(state.endsAt)}`;
  });
  /** Empty unless the server ended the live lately because of TikTok. */
  readonly stoppedText = computed(() => {
    const at = !this.store.live() && this.store.state()?.autoStoppedAt;
    return at ? `Đã tự tắt ${this.time(at)} theo TikTok` : '';
  });
  /** The words of the round button: its name and its hover tip. */
  readonly roundText = computed(() =>
    this.liveText() || ['Bắt đầu live', this.stoppedText()].filter(Boolean).join(' · '),
  );
  /** Beside the collapsed sidebar. It goes away when the live starts or ends, unless a failed press has words in it. */
  readonly panel = linkedSignal<[rail: boolean, live: boolean], boolean>({
    source: () => [this.rail(), this.store.live()],
    computation: ([rail]) => rail && !!untracked(this.store.error),
  });
  readonly panelTop = signal(0);
  /** The button of the press on its way. */
  private pressed: HTMLButtonElement | null = null;

  constructor() {
    effect(() => {
      if (this.store.error()) untracked(() => this.panel.set(this.rail()));
    });
    // The sidebar can scroll a little before the button sticks, so the panel follows it.
    effect((onCleanup) => {
      const view = this.document.defaultView;
      if (!this.panel() || !view) return;
      const place = () => this.panelTop.set(this.round()?.nativeElement.getBoundingClientRect().top ?? 0);
      place();
      this.document.addEventListener('scroll', place, { capture: true, passive: true });
      view.addEventListener('resize', place);
      onCleanup(() => {
        this.document.removeEventListener('scroll', place, { capture: true });
        view.removeEventListener('resize', place);
      });
    });
    effect(() => {
      if (this.store.busy() || !this.pressed) return;
      const button = this.pressed;
      this.pressed = null;
      afterNextRender(() => this.keepFocus(button), { injector: this.injector });
    });
  }

  press(action: 'start' | 'extend' | 'stop', event: Event) {
    this.pressed = event.currentTarget as HTMLButtonElement;
    this.store[action]();
  }

  pressRound(event: Event) {
    if (this.store.live()) return this.panel.update((open) => !open);
    this.panel.set(false);
    this.press('start', event);
  }

  pressOutside(event: Event) {
    if (!this.host.contains(event.target as Node)) this.panel.set(false);
  }

  escape() {
    if (!this.panel()) return;
    this.panel.set(false);
    this.round()?.nativeElement.focus();
  }

  /** The time of day on this computer. */
  private time(iso: string) {
    return formatDate(iso, 'HH:mm', 'en-US');
  }

  /**
   * A disabled or removed button loses the focus. It gets it back, else the group does: never the button that came in
   * its place, where a second key press would undo the first.
   */
  private keepFocus(button: HTMLButtonElement) {
    const now = this.document.activeElement;
    if (now && now !== this.document.body && now !== button) return;
    (button.isConnected && !button.disabled ? button : this.box().nativeElement).focus({ preventScroll: true });
  }
}
