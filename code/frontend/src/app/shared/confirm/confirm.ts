import { DOCUMENT } from '@angular/common';
import { ApplicationRef, createComponent, inject, Injectable } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { ConfirmDialog, ConfirmQuestion } from './confirm-dialog';

/** The question before unsaved typing is dropped, by leaving, closing or reloading. */
export const discard = (text: string): ConfirmQuestion => ({
  title: 'Bỏ thay đổi chưa lưu?',
  text,
  yes: 'Bỏ thay đổi',
  no: 'Ở lại',
  danger: true,
});

const pathOf = (url: string) => url.split(/[?#]/)[0];

/**
 * The site's own yes/no dialog, in place of window.confirm. Unlike that one it does not stop the page:
 * after a yes, callers check again whatever may have changed meanwhile.
 */
@Injectable({ providedIn: 'root' })
export class Confirm {
  private readonly doc = inject(DOCUMENT);
  private readonly app = inject(ApplicationRef);
  private readonly router = inject(Router);
  private answerOpen: ((yes: boolean) => void) | null = null;

  ask(question: ConfirmQuestion): Promise<boolean> {
    this.answerOpen?.(false);
    return new Promise((resolve) => {
      const ref = createComponent(ConfirmDialog, { environmentInjector: this.app.injector });
      ref.setInput('question', question);
      this.app.attachView(ref.hostView);
      // Colours are set on the layouts, not on the document.
      (this.doc.querySelector('.admin-shell, [data-theme]') ?? this.doc.body).append(ref.location.nativeElement);
      ref.changeDetectorRef.detectChanges();

      const path = pathOf(this.router.url);
      const moved = this.router.events.subscribe((event) => {
        if (event instanceof NavigationEnd && pathOf(event.urlAfterRedirects) !== path) answer(false);
      });
      // Chrome lets Escape close a form without asking when nothing was clicked or typed since the last
      // one. The form then shows itself again, on top of the question it had just raised.
      const raise = (event: Event) => {
        if (ref.location.nativeElement.contains(event.target)) return;
        setTimeout(() => this.answerOpen === answer && ref.instance.open());
      };
      this.doc.addEventListener('close', raise, true);
      const answer = (yes: boolean) => {
        this.answerOpen = null;
        moved.unsubscribe();
        this.doc.removeEventListener('close', raise, true);
        // Closing first gives the focus back to where it was.
        ref.instance.close();
        ref.destroy();
        ref.location.nativeElement.remove();
        resolve(yes);
      };
      this.answerOpen = answer;
      ref.instance.answered.subscribe(answer);
      ref.instance.open();
    });
  }
}
