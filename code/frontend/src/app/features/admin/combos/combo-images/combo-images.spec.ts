import { TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ComboImages } from './combo-images';
import { AdminHttp } from '../../../../core/auth/admin-http';
import { AuthService } from '../../../../core/auth/auth.service';

const png = (name = 'a.png', size = 1000, type = 'image/png') => {
  const f = new File(['x'], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

describe('ComboImages', () => {
  function setup(initial: { id: string; url: string }[] = [], role = 'OWNER') {
    let n = 0;
    const upload = vi.fn(() => of(new HttpResponse({ body: { id: 'u' + ++n, status: 'PENDING', previewUrl: '' } })));
    const get = vi.fn((path: string) => of({ id: path.split('/').pop(), status: 'READY', previewUrl: '/p/' + path.split('/').pop() }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AdminHttp, useValue: { upload, get } },
        { provide: AuthService, useValue: { user: () => ({ role }), epoch: () => 0 } },
      ],
    });
    const fixture = TestBed.createComponent(ComboImages);
    fixture.componentRef.setInput('initial', initial);
    fixture.detectChanges();
    return { c: fixture.componentInstance, fixture, upload, get };
  }
  const two = [{ id: 'm1', url: '/i/1' }, { id: 'm2', url: '/i/2' }, { id: 'm3', url: '/i/3' }];

  it('keeps the file inputs focusable instead of display:none', () => {
    const { fixture } = setup(two);
    const inputs = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[type=file]'));
    expect(inputs.length).toBeGreaterThan(1);
    for (const i of inputs) {
      expect(getComputedStyle(i).display).not.toBe('none');
      i.focus();
      expect(document.activeElement).toBe(i);
    }
  });

  it('rejects a wrong type and an oversized file without sending', () => {
    const { c, upload } = setup();
    c.addFiles([png('a.gif', 100, 'image/gif'), png('big.png', 10 * 1024 * 1024 + 1)]);
    expect(upload).not.toHaveBeenCalled();
    expect(c.rows().length).toBe(0);
    expect(c.error()).toMatch(/10 MiB|JPG, PNG/);
  });

  it('uploads, locks while pending and becomes ready', async () => {
    const { c, upload } = setup();
    c.addFiles([png()]);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(c.pending()).toBe(true);
    await vi.waitFor(() => expect(c.pending()).toBe(false));
    expect(c.ids()).toEqual(['u1']);
  });

  it('allows at most 8 images', () => {
    const initial = Array.from({ length: 8 }, (_, i) => ({ id: 'm' + i, url: '/i/' + i }));
    const { c, upload } = setup(initial);
    c.addFiles([png()]);
    expect(upload).not.toHaveBeenCalled();
    expect(c.error()).toMatch(/8/);
  });

  it('cuts the batch at 8', () => {
    const initial = Array.from({ length: 7 }, (_, i) => ({ id: 'm' + i, url: '/i/' + i }));
    const { c, upload } = setup(initial);
    c.addFiles([png('a.png'), png('b.png')]);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(c.rows().length).toBe(8);
  });

  it('makes an image the cover by moving it first', () => {
    const { c } = setup(two);
    c.makeCover(c.rows()[2]);
    expect(c.ids()).toEqual(['m3', 'm1', 'm2']);
  });

  it('keeps the other images when one fails', async () => {
    const { c, upload } = setup(two);
    upload.mockReturnValueOnce(throwError(() => ({ status: 500 })) as never);
    c.addFiles([png('bad.png'), png('good.png')]);
    await vi.waitFor(() => expect(c.pending()).toBe(false));
    expect(c.rows().filter((r) => r.error).length).toBe(1);
    expect(c.ids()).toEqual(['m1', 'm2', 'm3', 'u1']);
    expect(c.hasFailed()).toBe(true);
  });

  it('does nothing for STAFF', () => {
    const { c, upload } = setup([], 'STAFF');
    c.addFiles([png()]);
    expect(upload).not.toHaveBeenCalled();
  });

  it('keeps the saved id when replacing an image fails', async () => {
    const { c, upload } = setup(two);
    upload.mockReturnValueOnce(throwError(() => ({ status: 500 })) as never);
    c.replaceFile(png('new.png'), c.rows()[1]);
    await vi.waitFor(() => expect(c.pending()).toBe(false));
    expect(c.rows()[1].error).toBeTruthy();
    expect(c.hasFailed()).toBe(true);
    expect(c.ids()).toEqual(['m1', 'm2', 'm3']);
  });
  it('offers Giữ ảnh cũ after a failed replacement and goes back to the saved photo', () => {
    const { c, fixture, upload } = setup(two);
    upload.mockReturnValueOnce(throwError(() => ({ status: 500 })));
    const row = c.rows()[1];
    c.replaceFile(png('new.png'), row);
    fixture.detectChanges();
    expect(c.hasFailed()).toBe(true);
    const el = fixture.nativeElement as HTMLElement;
    const keep = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Giữ ảnh cũ');
    expect(keep).toBeTruthy();
    keep!.click();
    fixture.detectChanges();
    expect(c.hasFailed()).toBe(false);
    expect(c.pending()).toBe(false);
    expect(c.ids()).toEqual(['m1', 'm2', 'm3']);
    expect(c.rows()[1].preview).toBe('/i/2');
    expect(Array.from(el.querySelectorAll('button')).some((b) => b.textContent?.trim() === 'Giữ ảnh cũ')).toBe(false);
  });

  it('does not offer Giữ ảnh cũ on a failed new photo', () => {
    const { c, fixture, upload } = setup();
    upload.mockReturnValueOnce(throwError(() => ({ status: 500 })));
    c.addFiles([png()]);
    fixture.detectChanges();
    expect(c.hasFailed()).toBe(true);
    const el = fixture.nativeElement as HTMLElement;
    expect(Array.from(el.querySelectorAll('button')).some((b) => b.textContent?.trim() === 'Giữ ảnh cũ')).toBe(false);
  });
});
