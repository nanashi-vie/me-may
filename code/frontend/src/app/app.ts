import { Component, computed, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { BackendStatus } from './core/outage/backend-status';
import { OutagePage } from './core/outage/outage-page';
import { AdminOutageBanner } from './core/outage/admin-outage-banner';

const isAdmin = (url: string) => /^\/admin(\/|$|\?)/.test(url);

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, OutagePage, AdminOutageBanner],
  templateUrl: './app.html',
})
export class App {
  private readonly outage = inject(BackendStatus).outage;
  // NavigationStart fires before guards, so a failing admin guard keeps the banner view.
  private readonly admin = signal(isAdmin(inject(DOCUMENT).location?.pathname ?? '/'));
  protected readonly publicOutage = computed(() => !!this.outage() && !this.admin());
  protected readonly adminView = this.admin.asReadonly();

  constructor() {
    const doc = inject(DOCUMENT);
    let path = doc.location?.pathname;
    let backForward = false;
    inject(Router).events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.admin.set(isAdmin(event.url));
        backForward = event.navigationTrigger === 'popstate';
      } else if (event instanceof NavigationEnd) {
        const [next, fragment] = event.urlAfterRedirects.split('#');
        const nextPath = next.split('?')[0];
        const changed = nextPath !== path;
        path = nextPath;
        // Not scrollPositionRestoration: it also jumps on query changes (filters, admin tabs).
        // Back/Forward stays with the browser, anchors with the router, admin with its own pages.
        if (changed && !backForward && !fragment && !isAdmin(next)) {
          doc.defaultView?.scrollTo({ top: 0, behavior: 'instant' });
        }
      }
    });
  }
}
