import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { SHOP_TIKTOK_LIVE_URL } from '../../information/shop-info';
import { LiveSession } from './live-session';

/** A clip that has not ended by then, or never started, gives way to the call. */
const CLIP_LIMIT_MS = 15000;

@Component({
  selector: 'app-live-frame',
  templateUrl: './live-frame.html',
  styleUrl: './live-frame.scss',
})
export class LiveFrame {
  protected readonly session = inject(LiveSession);
  protected readonly i18n = inject(PublicI18n);
  protected readonly liveUrl = SHOP_TIKTOK_LIVE_URL;
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly link = viewChild<ElementRef<HTMLAnchorElement>>('link');
  private readonly round = viewChild<ElementRef<HTMLButtonElement>>('round');
  private readonly open = computed(() => this.session.showing() && !this.session.collapsed());
  private readonly src = computed(() => this.session.current()?.clip?.src ?? null);
  /** The clip in the frame; null when it cannot or must not play. */
  protected readonly playing = signal<string | null>(null);
  /** Blurred, with the call on top. */
  protected readonly resting = signal(false);

  constructor() {
    const destroy = inject(DestroyRef);
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    afterNextRender(() => {
      if (!browser || destroy.destroyed) return;
      const win = this.doc.defaultView;
      let stop: (() => void) | undefined;
      const start = () => (stop = this.session.watch());
      // Nothing here may compete with the page itself.
      if (this.doc.readyState === 'complete') start();
      else win?.addEventListener('load', start, { once: true });
      destroy.onDestroy(() => {
        win?.removeEventListener('load', start);
        stop?.();
      });
    });
    // Runs when the frame opens and when the session moves to another clip, not on a repeated read.
    effect((onCleanup) => {
      const src = this.src();
      if (!this.open()) return;
      const clip = this.prefersReducedMotion() ? null : src;
      this.playing.set(clip);
      this.resting.set(!clip);
      if (!clip) return;
      const timer = setTimeout(() => {
        this.video()?.nativeElement.pause();
        this.resting.set(true);
      }, CLIP_LIMIT_MS);
      onCleanup(() => clearTimeout(timer));
    });
    afterRenderEffect(() => {
      const video = this.video()?.nativeElement;
      const src = this.playing();
      if (!video || !src) return;
      video.play().catch(() => {
        // Moving to another clip also rejects the start of the one before.
        if (this.playing() === src) this.giveUp();
      });
    });
  }

  /** Autoplay refused or a broken clip: the poster stays, with the call on top. */
  protected giveUp() {
    this.playing.set(null);
    this.resting.set(true);
  }

  protected collapse() {
    this.session.collapsed.set(true);
    this.focusNext(() => this.round());
  }

  protected expand() {
    this.session.collapsed.set(false);
    this.focusNext(() => this.link());
  }

  private focusNext(target: () => ElementRef<HTMLElement> | undefined) {
    afterNextRender(() => target()?.nativeElement.focus({ preventScroll: true }), { injector: this.injector });
  }

  private prefersReducedMotion() {
    return this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  }
}
