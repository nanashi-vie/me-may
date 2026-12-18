import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, inject } from '@angular/core';
import { PublicI18n } from '../../../core/i18n/public-i18n';
import { FAQ_ANCHOR_ID, HOME_FAQ, faqPlainText, homeFaqContent } from './faq-content';

@Component({
  selector: 'app-home-faq',
  templateUrl: './home-faq.html',
  styleUrl: './home-faq.scss',
})
export class HomeFaq {
  protected readonly i18n = inject(PublicI18n);
  readonly anchor = FAQ_ANCHOR_ID;
  readonly content = computed(() => homeFaqContent(this.i18n.lang()));
  readonly title = computed(() => this.content().title);
  readonly intro = computed(() => this.content().intro);
  readonly items = computed(() => this.content().items);

  constructor() {
    const document = inject(DOCUMENT);
    document.head.querySelectorAll('script[data-faq]').forEach((s) => s.remove());
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-faq', '');
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: HOME_FAQ.map((q) => ({
        '@type': 'Question',
        name: q.question,
        acceptedAnswer: { '@type': 'Answer', text: faqPlainText(q.answerHtml) },
      })),
    }).replace(/</g, '\\u003c');
    document.head.appendChild(script);
    inject(DestroyRef).onDestroy(() => script.remove());
  }
}
