import {
  Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, computed, effect, inject, input, signal, viewChild, viewChildren,
} from '@angular/core';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { HomeFeedbackPhoto } from '../../catalogue/public.models';
import { StripDrift } from './strip-drift';
import { MAX_RATIO, MIN_DRIFTING, stripColumns, stripSizes } from './strip-layout';

/** The customer feedback photos of the home page, in a strip that drifts and can be swiped. */
@Component({
  selector: 'app-feedback-strip',
  templateUrl: './feedback-strip.html',
  styleUrl: './feedback-strip.scss',
})
export class FeedbackStrip {
  readonly photos = input.required<readonly HomeFeedbackPhoto[]>();
  protected readonly i18n = inject(PublicI18n);
  protected readonly sizes = stripSizes;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  /** The columns on the page. While the copies are being added, `sets` is already ahead of them. */
  private readonly drawn = viewChildren<ElementRef<HTMLElement>>('column');
  private drift?: StripDrift;

  /** Photos taken off the site while a cached home page still names them. */
  private readonly broken = signal<ReadonlySet<string>>(new Set());
  private readonly usable = computed(() => this.photos().filter((p) => !this.broken().has(p.id)));
  protected readonly columns = computed(() => stripColumns(this.usable()));
  /** Browsers load lazy images from far away, so the images are left out until the strip is 300px from the screen. */
  protected readonly near = signal(false);
  private readonly inView = signal(false);
  /** The server cannot know, so the strip starts without its copies. */
  private readonly calm = signal(true);
  private readonly drifting = computed(() => !this.calm() && this.usable().length >= MIN_DRIFTING);
  private readonly viewWidth = signal(0);
  private readonly setWidth = signal(0);
  private readonly copies = signal(1);
  /** The photos themselves, then enough copies to fill the screen while the first set leaves it. */
  protected readonly sets = computed(() => Array.from({ length: this.drifting() ? 1 + this.copies() : 1 }, (_, i) => i));
  private readonly moving = computed(() => this.drifting() && this.inView() && this.setWidth() > 0);

  protected readonly opened = signal<HomeFeedbackPhoto | null>(null);
  private byKeyboard = false;
  protected readonly long = computed(() => {
    const photo = this.opened();
    return !!photo && photo.height / photo.width > MAX_RATIO;
  });

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const track = this.track().nativeElement;
      const drift = (this.drift = new StripDrift(track, () => this.setWidth()));
      this.watch(track, destroy);
      this.listen(track, drift, destroy);
    });
    // The first copy is always there while drifting, so its place gives the exact width of one set.
    afterRenderEffect({
      read: () => {
        const [first, copy] = [this.drawn()[0], this.drawn()[this.columns().length]];
        const view = this.viewWidth();
        if (!this.drifting() || !copy) return;
        const width = copy.nativeElement.getBoundingClientRect().left - first.nativeElement.getBoundingClientRect().left;
        this.setWidth.set(width);
        this.copies.set(width > 0 ? Math.max(1, Math.ceil(view / width)) : 1);
      },
    });
    effect((onCleanup) => {
      if (!this.moving()) return;
      const step = (now: number) => {
        this.drift!.frame(now);
        next = requestAnimationFrame(step);
      };
      let next = requestAnimationFrame(step);
      onCleanup(() => cancelAnimationFrame(next));
    });
  }

  private watch(track: HTMLElement, destroy: DestroyRef) {
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const readCalm = () => this.calm.set(calm?.matches ?? false);
    readCalm();
    calm?.addEventListener('change', readCalm);
    destroy.onDestroy(() => calm?.removeEventListener('change', readCalm));

    const readWidth = () => this.viewWidth.set(track.clientWidth);
    if (typeof ResizeObserver === 'undefined') readWidth();
    else {
      const size = new ResizeObserver(readWidth);
      size.observe(track);
      destroy.onDestroy(() => size.disconnect());
    }

    if (typeof IntersectionObserver === 'undefined') {
      this.near.set(true);
      this.inView.set(true);
      return;
    }
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      this.near.set(true);
      near.disconnect();
    }, { rootMargin: '300px 0px' });
    const seen = new IntersectionObserver((entries) => this.inView.set(entries.at(-1)!.isIntersecting));
    for (const observer of [near, seen]) {
      observer.observe(track);
      destroy.onDestroy(() => observer.disconnect());
    }
  }

  /** Not in the template: a scroll event follows every step of the drift, and each would check the whole page. */
  private listen(track: HTMLElement, drift: StripDrift, destroy: DestroyRef) {
    const off = new AbortController();
    destroy.onDestroy(() => off.abort());
    const on = <E extends Event>(type: string, run: (event: E) => void) =>
      track.addEventListener(type, run as EventListener, { passive: true, signal: off.signal });
    on<PointerEvent>('pointerenter', (e) => { if (e.pointerType === 'mouse') drift.hold('hover', true); });
    on<PointerEvent>('pointerleave', (e) => { if (e.pointerType === 'mouse') drift.hold('hover', false); });
    // A pointer is cancelled as soon as the browser scrolls with it; a touch lasts until the finger is gone.
    on('touchstart', () => drift.hold('touch', true));
    const release = (event: TouchEvent) => {
      if (event.touches.length) return;
      drift.hold('touch', false);
      drift.rest(performance.now());
    };
    on('touchend', release);
    on('touchcancel', release);
    on('scroll', () => drift.scrolled(performance.now()));
    // The focus that comes back after a click must not hold the strip.
    on('focusin', (e) => { if ((e.target as Element).matches(':focus-visible')) drift.hold('focus', true); });
    on('focusout', () => drift.hold('focus', false));
  }

  protected drop(photo: HomeFeedbackPhoto) {
    this.broken.update((ids) => new Set(ids).add(photo.id));
  }

  protected open(photo: HomeFeedbackPhoto, dialog: HTMLDialogElement, event: MouseEvent) {
    this.opened.set(photo);
    this.byKeyboard = event.detail === 0;
    this.drift?.hold('zoom', true);
    if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  protected close(dialog: HTMLDialogElement) {
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else {
      dialog.removeAttribute('open');
      this.closed();
    }
  }

  /** The strip may still show the photo from the browser's cache when the larger file is gone. */
  protected missing(photo: HomeFeedbackPhoto, dialog: HTMLDialogElement) {
    this.drop(photo);
    this.close(dialog);
  }

  /** A copy may have been clicked, but only the photo itself can hold the focus. */
  protected closed() {
    const photo = this.opened();
    const gone = !!photo && this.broken().has(photo.id);
    this.opened.set(null);
    this.drift?.hold('zoom', false);
    if (photo && !gone) this.host.nativeElement.querySelector<HTMLElement>(`[data-photo="${photo.id}"]`)?.focus({ preventScroll: true });
    // Escape shows the focus ring even to someone using the mouse, and that alone must not stop the strip.
    if (gone || !this.byKeyboard) this.drift?.hold('focus', false);
  }
}
