import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { PhotoRow, PhotoUploads, savedPhoto } from './photo-uploads';
import { AdminHttp } from '../../core/auth/admin-http';
import { AuthService } from '../../core/auth/auth.service';

interface Row extends PhotoRow { alt: string; visible: boolean }

const photo = (name = 'a.png', type = 'image/png') => new File(['x'], name, { type });

describe('PhotoUploads', () => {
  function setup(max = 20) {
    let n = 0;
    const epoch = signal(0);
    const upload = vi.fn((_path: string, _body: FormData) =>
      of(new HttpResponse({ body: { id: 'u' + ++n, status: 'PENDING', previewUrl: '' } })) as never);
    const get = vi.fn((path: string) => of({ id: path.split('/').pop(), status: 'READY', previewUrl: '/p/' + path.split('/').pop() }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AdminHttp, useValue: { upload, get } },
        { provide: AuthService, useValue: { epoch } },
      ],
    });
    const problem = vi.fn();
    const changed = vi.fn();
    const photos = TestBed.runInInjectionContext(() => new PhotoUploads<Row>({
      path: '/home-feedback/uploads', max, full: 'Đủ ảnh rồi.',
      make: (row) => ({ ...row, alt: '', visible: true }), problem, changed,
    }));
    return { photos, upload, get, problem, changed, epoch };
  }

  it('sends to its own address and keeps the extra fields of a row', async () => {
    const { photos, upload, get, changed } = setup();
    photos.reset([{ ...savedPhoto('m1', '/i/1'), alt: 'Cũ', visible: false }]);
    photos.add([photo()]);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][0]).toBe('/home-feedback/uploads');
    expect(upload.mock.calls[0][1].get('requestKey')).toBeTruthy();
    expect(photos.pending()).toBe(true);
    await vi.waitFor(() => expect(photos.pending()).toBe(false));
    expect(get).toHaveBeenCalledWith('/home-feedback/uploads/u1');
    expect(photos.rows().map(({ id, preview, alt, visible }) => ({ id, preview, alt, visible }))).toEqual([
      { id: 'm1', preview: '/i/1', alt: 'Cũ', visible: false },
      { id: 'u1', preview: '/p/u1', alt: '', visible: true },
    ]);
  });

  it('reports a full list and a wrong file through problem()', () => {
    const { photos, upload, problem } = setup(2);
    photos.add([photo('a.gif', 'image/gif')]);
    expect(problem.mock.calls[0][0]).toContain('không phải ảnh JPG, PNG hoặc WebP');
    problem.mockClear();
    photos.add([photo('a.png'), photo('b.png'), photo('c.png')]);
    expect(upload).toHaveBeenCalledTimes(2);
    expect(problem).toHaveBeenCalledTimes(1);
    expect(problem).toHaveBeenCalledWith('Đủ ảnh rồi.');
  });

  it('says how to go on when too many photos wait to be saved', () => {
    const { photos, upload } = setup();
    upload.mockReturnValueOnce(throwError(() => ({ status: 429, error: { error: 'banner_draft_limit' } })) as never);
    photos.add([photo()]);
    expect(photos.rows()[0].error).toBe('Có quá nhiều ảnh đã tải mà chưa lưu. Xóa ảnh này, lưu các ảnh đã xong rồi thêm lại.');
  });

  it('offers another try when the session ends during an upload', () => {
    const { photos, upload, epoch } = setup();
    upload.mockReturnValueOnce(new Subject() as never);
    photos.reset([{ ...savedPhoto('m1', '/i/1'), alt: '', visible: true }]);
    photos.add([photo()]);
    epoch.set(1);
    TestBed.tick();
    expect(photos.pending()).toBe(false);
    expect(photos.rows().map((r) => r.error)).toEqual(['', 'Chưa tải được ảnh. Bấm Thử lại để tiếp tục.']);
    photos.retry(photos.rows()[1]);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it('forgets a removed photo that was still uploading', () => {
    const { photos, upload, get } = setup();
    const answer = new Subject<HttpResponse<unknown>>();
    upload.mockReturnValueOnce(answer as never);
    photos.add([photo()]);
    photos.remove(photos.rows()[0]);
    answer.next(new HttpResponse({ body: { id: 'late', status: 'PENDING', previewUrl: '' } }));
    expect(photos.rows()).toEqual([]);
    expect(get).not.toHaveBeenCalled();
  });
});
