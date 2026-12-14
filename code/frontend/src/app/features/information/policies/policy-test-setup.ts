import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PUBLIC_SITE_ORIGIN } from '../../catalogue/public-api';

export function renderPolicy<T>(page: Type<T>, providers: unknown[] = []) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: PUBLIC_SITE_ORIGIN, useValue: 'https://memaybooks.com' }, ...(providers as never[])],
  });
  const fixture = TestBed.createComponent(page);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

export function canonical() {
  return document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? '';
}
