import { Provider } from '@angular/core';
import { COMPOSITION_BUFFER_MODE } from '@angular/forms';

/**
 * Vietnamese keyboards compose words: without this, text still underlined is not in the form when Enter submits it.
 * The admin layout and the login page provide it for everything inside them. It is not in the app config, because the
 * token brings the whole forms library into the first download of every public page.
 */
export const TYPE_WHILE_COMPOSING: Provider = { provide: COMPOSITION_BUFFER_MODE, useValue: false };
