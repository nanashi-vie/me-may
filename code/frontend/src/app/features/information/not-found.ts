import { Component, RESPONSE_INIT, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { PublicI18n } from '../../core/i18n/public-i18n';

@Component({
  selector: 'app-not-found', imports: [RouterLink],
  template: `<section class="public-intro"><h1>{{ i18n.t().layout.notFoundTitle }}</h1><p>{{ i18n.t().layout.notFoundBody }}</p><a routerLink="/">{{ i18n.t().layout.backToHome }}</a></section>`,
})
export class NotFound {
  protected readonly i18n = inject(PublicI18n);
  constructor() {
    const response = inject(RESPONSE_INIT, {optional: true});
    if (response) response.status = 404;
    const title = inject(Title);
    title.setTitle(this.i18n.t().layout.notFoundMetaTitle);
    effect(() => {
      title.setTitle(this.i18n.t().layout.notFoundMetaTitle);
    });
    inject(Meta).updateTag({name: 'robots', content: 'noindex'});
  }
}
