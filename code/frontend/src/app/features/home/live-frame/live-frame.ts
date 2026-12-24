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
  untracked,
  viewChild,
} from '@angular/core';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { SHOP_TIKTOK_LIVE_URL } from '../../information/shop-info';
import { LiveSession } from './live-session';
import { LiveSound } from './live-sound';

/** A clip that has not ended after this long in view, or never started, gives way to the call. */
const CLIP_LIMIT_MS = 20000;

@Component({
  selector: 'app-live-frame',
  templateUrl: './live-frame.html',
  styleUrl: './live-frame.scss',
})
export class LiveFrame {
  protected readonly session = inject(LiveSession);
  protected readonly i18n = inject(PublicI18n);
  protected readonly liveUrl = SHOP_TIKTOK_LIVE_URL;
  private readonly sound = inject(LiveSound);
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
  /** What the speaker shows. The video gets it through its `muted` property: without a click, unmuting stops the clip. */
  protected readonly sounding = signal(false);
  /** The tab is in front. */
  private readonly visible = signal(true);
  /** Time in view left to the clip; a new object each time one opens. */
  private limit = { ms: CLIP_LIMIT_MS };

  constructor() {
    const destroy = inject(DestroyRef);
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    afterNextRender(() => {
      if (!browser || destroy.destroyed) return;
      const win = this.doc.defaultView;
      let stop: (() => void) | undefined;
      const start = () => (stop = this.session.watch());
      const look = () => this.visible.set(!this.doc.hidden);
      look();
      this.doc.addEventListener('visibilitychange', look);
      // Nothing here may compete with the page itself.
      if (this.doc.readyState === 'complete') start();
      else win?.addEventListener('load', start, { once: true });
      destroy.onDestroy(() => {
        win?.removeEventListener('load', start);
        this.doc.removeEventListener('visibilitychange', look);
        stop?.();
      });
    });
    // Runs when the frame opens and when the session moves to another clip, not on a repeated read.
    effect(() => {
      const src = this.src();
      if (!this.open()) return;
      const clip = this.prefersReducedMotion() ? null : src;
      this.playing.set(clip);
      this.resting.set(!clip);
      this.sounding.set(untracked(() => this.startsWithSound()));
      this.limit = { ms: CLIP_LIMIT_MS };
    });
    // Plays while the tab is in front and pauses when it is not, or when the clip gives way.
    afterRenderEffect((onCleanup) => {
      const video = this.video()?.nativeElement;
      const src = this.playing();
      if (!video || !src || this.resting() || !this.visible()) return;
      const limit = this.limit;
      const since = performance.now();
      const timer = setTimeout(() => this.resting.set(true), limit.ms);
      onCleanup(() => {
        clearTimeout(timer);
        limit.ms -= performance.now() - since;
        video.pause();
      });
      untracked(() => this.start(video, src, this.session.startsAt()));
    });
  }

  /** Tries with sound when it may, then muted: browsers refuse sound until the visitor has clicked on the site. */
  private start(video: HTMLVideoElement, src: string, session: string) {
    video.muted = !this.sounding();
    video.play().then(
      () => {
        if (!video.muted) this.sound.heard(session);
      },
      (error: DOMException) => {
        // Pausing, or moving to another clip, also rejects the start before it.
        if (error.name === 'AbortError' || this.playing() !== src) return;
        if (!this.sounding()) return this.giveUp();
        this.sounding.set(false);
        this.start(video, src, session);
      },
    );
  }

  private startsWithSound() {
    return !!this.session.current()?.clip?.sound && this.sound.allows(this.session.startsAt());
  }

  protected switchSound() {
    const on = !this.sounding();
    this.setSound(on);
    this.sound.choose(on);
    if (on) this.sound.heard(this.session.startsAt());
  }

  /** The live room has its own sound. This is not the visitor turning the speaker off. */
  protected leaveForLive() {
    this.setSound(false);
  }

  private setSound(on: boolean) {
    this.sounding.set(on);
    const video = this.video()?.nativeElement;
    if (video) video.muted = !on;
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
