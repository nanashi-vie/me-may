import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { topicScene } from './topic-scenes';

/** Title of a topic on a full-width illustrated band. Level 1 heads its page, level 2 links to it. */
@Component({
  selector: 'app-topic-banner',
  imports: [RouterLink],
  templateUrl: './topic-banner.html',
  styleUrl: './topic-banner.scss',
})
export class TopicBanner {
  readonly slug = input.required<string>();
  readonly name = input.required<string>();
  readonly description = input<string | null>(null);
  readonly level = input<1 | 2>(2);
  protected readonly scene = computed(() => topicScene(this.slug()));
}
