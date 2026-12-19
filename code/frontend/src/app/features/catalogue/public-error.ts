import { Component, inject, input, output } from '@angular/core';
import { PublicI18n } from '../../core/i18n/public-i18n';
@Component({
  selector: 'app-public-error',
  template: `<section class="public-error" role="alert">
    <h1>
      {{ status() === 404 ? i18n.t().layout.publicError404Title : i18n.t().layout.publicError503Title }}
    </h1>
    <p>
      {{
        status() === 404
          ? i18n.t().layout.publicError404Body
          : i18n.t().layout.publicError503Body
      }}
    </p>
    <button class="secondary" (click)="retry.emit()">{{ i18n.t().layout.retry }}</button>
    <a href="/sach">{{ i18n.t().layout.viewAllBooks }}</a>
  </section>`,
  styles: `
    .public-error {
      padding: 3rem 0;
      min-height: 50vh;
    }
    h1 {
      font-size: 2rem;
      max-width: none;
    }
  `,
})
export class PublicError {
  protected readonly i18n = inject(PublicI18n);
  readonly status = input(503);
  readonly retry = output<void>();
}
