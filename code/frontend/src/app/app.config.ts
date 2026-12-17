import { COMPOSITION_BUFFER_MODE } from '@angular/forms';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { outageInterceptor } from './core/outage/backend-status';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withFetch(), withInterceptors([outageInterceptor])),
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled' })), provideClientHydration(withEventReplay()),
    // Vietnamese keyboards compose words: without this, text still underlined is not in the form when Enter submits it.
    { provide: COMPOSITION_BUFFER_MODE, useValue: false }
  ]
};
