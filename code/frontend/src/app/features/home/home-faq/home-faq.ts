import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { FAQ_ANCHOR_ID, HOME_FAQ, HOME_FAQ_INTRO, HOME_FAQ_TITLE, faqPlainText } from './faq-content';

@Component({
  selector: 'app-home-faq',
  templateUrl: './home-faq.html',
  styleUrl: './home-faq.scss',
})
export class HomeFaq {
  readonly anchor = FAQ_ANCHOR_ID;
  readonly title = HOME_FAQ_TITLE;
  readonly intro = HOME_FAQ_INTRO;
  readonly items = HOME_FAQ;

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
