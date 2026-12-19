import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageMetadata } from '../../core/page-metadata';
import { PublicI18n } from '../../core/i18n/public-i18n';

@Component({
  selector: 'app-public-page', imports: [RouterLink],
  template: `<section class="public-intro"><p class="eyebrow">{{ i18n.t().layout.publicPageEyebrow }}</p>
    <h1>{{ page['heading'] }}</h1><p class="intro">{{ page['description'] }}</p>
    @if (page['home']) { <a class="button" routerLink="/sach">{{ i18n.t().layout.viewAllBooks }}</a> }
    @else { <a routerLink="/">{{ i18n.t().layout.backToHome }}</a> }
  </section>`,
})
export class PublicPage {
  protected readonly i18n = inject(PublicI18n);
  readonly page = inject(ActivatedRoute).snapshot.data;
  constructor() {
    inject(PageMetadata).set(this.page['title'], this.page['description'], this.page['path']);
  }
}
