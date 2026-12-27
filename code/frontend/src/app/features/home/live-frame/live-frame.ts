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
  private readonly speaker = viewChild<ElementRef<HTMLButtonElement>>('speaker');
  private readonly open = computed(() => this.session.showing() && !this.session.collapsed());
  private readonly src = computed(() => this.session.current()?.clip?.src ?? null);
  /** The clip in the frame; null when it cannot or must not play. */
  protected readonly playing = signal<string | null>(null);
  /** Blurred, with the call on top. */
  protected readonly resting = signal(false);
  /** What the speaker shows. The video gets it through its `muted` property: without a click, unmuting stops the clip. */
  protected readonly sounding = signal(false);
  /** This clip has played with sound, or its visitor turned the sound on. */
  private heardHere = false;
  protected readonly hasSpeaker = computed(() => !!this.session.current()?.clip?.sound && !!this.playing() && !this.resting());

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
    effect(() => {
      const src = this.src();
      if (!this.open()) return;
      const clip = this.prefersReducedMotion() || this.savesData() ? null : src;
      this.playing.set(clip);
      this.resting.set(!clip);
      this.sounding.set(!!untracked(this.session.current)?.clip?.sound);
      this.heardHere = false;
    });
    // Runs before the render that removes the speaker, while it can still have the focus.
    effect(() => {
      if (this.hasSpeaker()) return;
      const speaker = untracked(this.speaker)?.nativeElement;
      if (speaker && speaker === this.doc.activeElement) this.focusNext(() => this.link());
    });
    // Runs once per clip, which plays and uses up its time only while the tab is in front. Hiding the tab stops it
    // inside the event: a phone may freeze the page before the next render.
    afterRenderEffect((onCleanup) => {
      const video = this.video()?.nativeElement;
      const src = this.playing();
      if (!video || !src || this.resting()) return;
      let left = CLIP_LIMIT_MS;
      let since = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const halt = () => {
        if (!timer) return;
        clearTimeout(timer);
        timer = undefined;
        left -= performance.now() - since;
        video.pause();
      };
      const follow = () => {
        if (this.doc.hidden) return halt();
        if (timer) return;
        since = performance.now();
        timer = setTimeout(() => this.resting.set(true), left);
        this.start(video, src, this.session.startsAt());
      };
      this.doc.addEventListener('visibilitychange', follow);
      onCleanup(() => {
        this.doc.removeEventListener('visibilitychange', follow);
        halt();
      });
      untracked(follow);
    });
  }

  /** Tries with sound when it may, then muted: browsers refuse sound until the visitor has clicked on the site. */
  private start(video: HTMLVideoElement, src: string, session: string) {
    // Asked at each start: another tab may have played this session or turned the speaker off since the last one.
    if (this.sounding() && !this.sound.allows(session, this.heardHere)) this.sounding.set(false);
    video.muted = !this.sounding();
    video.play().then(
      () => {
        if (!video.muted) this.markHeard(session);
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

  private markHeard(session: string) {
    this.heardHere = true;
    this.sound.heard(session);
  }

  protected switchSound() {
    const on = !this.sounding();
    this.setSound(on);
    this.sound.choose(on);
    if (on) this.markHeard(this.session.startsAt());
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

  /** A clip is about 1.4 MB. Safari and Firefox do not tell, and play it. */
  private savesData() {
    const network = (this.doc.defaultView?.navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
      ?.connection;
    return !!network?.saveData || /2g|3g/.test(network?.effectiveType ?? '');
  }
}
