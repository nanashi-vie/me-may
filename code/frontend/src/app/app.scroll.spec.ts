import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';

@Component({ template: '' })
class Page {}

describe('app scroll on navigation', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup(start: string) {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'sach/:slug', component: Page }, { path: '**', component: Page }]), provideHttpClient()],
    });
    TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    router.initialNavigation();
    await router.navigateByUrl(start);
    scroll.mockClear();
    return { scroll, router };
  }

  it('starts a public page at the top, also when only the book slug changes', async () => {
    const { scroll, router } = await setup('/sach/a');
    await router.navigateByUrl('/sach/b');
    expect(scroll).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' });
    await router.navigateByUrl('/quan-tam');
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('keeps the position for filters, anchors and admin pages', async () => {
    const { scroll, router } = await setup('/sach');
    await router.navigateByUrl('/sach?sort=price');
    await router.navigateByUrl('/#cau-hoi-thuong-gap');
    await router.navigateByUrl('/admin/sach');
    await router.navigateByUrl('/admin/sach/1');
    expect(scroll).not.toHaveBeenCalled();
  });

  it('leaves Back to the scroll restoration of the browser', async () => {
    const { scroll, router } = await setup('/sach');
    await router.navigateByUrl('/sach/a');
    scroll.mockClear();
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/sach'));
    expect(scroll).not.toHaveBeenCalled();
  });
});
