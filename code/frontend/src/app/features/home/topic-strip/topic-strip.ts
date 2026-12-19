import { Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { publicPicture } from '../../catalogue/catalogue-state';
import { TopicSummary } from '../../catalogue/public.models';
import { PublicI18n } from '../../../core/i18n/public-i18n';

const DESKTOP_VISIBLE = 8;

@Component({
  selector: 'app-topic-strip',
  imports: [RouterLink],
  templateUrl: './topic-strip.html',
  styleUrl: './topic-strip.scss',
})
export class TopicStrip {
  protected readonly i18n = inject(PublicI18n);
  readonly topics = input.required<readonly TopicSummary[]>();
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  private readonly maxIndex = computed(() => Math.max(0, this.topics().length - DESKTOP_VISIBLE));
  private readonly index = signal(0);
  readonly atStart = signal(true);
  readonly atEnd = signal(false);
  readonly hasNav = computed(() => this.topics().length > DESKTOP_VISIBLE);
  readonly picture = publicPicture;

  scroll(dir: -1 | 1) {
    const el = this.track()?.nativeElement;
    if (!el) return;
    const next = Math.max(0, Math.min(this.maxIndex(), this.index() + dir));
    this.index.set(next);
    const left = dir * this.step(el);
    if (typeof el.scrollBy === 'function') el.scrollBy({ left, behavior: 'smooth' });
    else el.scrollLeft += left;
    this.atStart.set(next <= 0);
    this.atEnd.set(next >= this.maxIndex());
  }

  onScroll() {
    const el = this.track()?.nativeElement;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    this.atStart.set(el.scrollLeft <= 4);
    this.atEnd.set(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    const approx = Math.round(el.scrollLeft / this.step(el));
    this.index.set(Math.max(0, Math.min(this.maxIndex(), approx)));
  }

  private step(el: HTMLElement): number {
    const [first, second] = Array.from(el.children) as HTMLElement[];
    return (second?.offsetLeft ?? 0) - (first?.offsetLeft ?? 0) || 140;
  }
}
