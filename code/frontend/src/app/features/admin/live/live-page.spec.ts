import { HttpErrorResponse, HttpEvent, HttpEventType, HttpResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, UrlTree } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../core/auth/auth.service';
import { AdminLiveStore } from './admin-live-store';
import { LiveApi } from './live-api';
import { AdminLive, AdminLiveClip } from './live-models';
import { LivePage } from './live-page';
import { Confirm } from '../../../shared/confirm/confirm';

const T0 = Date.parse('2026-12-23T12:00:00Z');
const FULL = 'Xóa bớt để thêm clip mới';
const TOO_BIG = 'Video nặng quá 30 MB. Cắt ngắn hoặc xuất ở 720p rồi thử lại.';
const UNREADABLE = 'Không đọc được video này. Chọn file MP4 hoặc MOV khác.';
const TOO_SHORT = 'Video ngắn quá. Chọn đoạn từ 5 giây trở lên.';
const FAILED = 'Chưa tải được clip. Thử lại; nếu vẫn lỗi, cắt ngắn video hoặc dùng mạng khác.';
const NOT_READY = 'Máy chủ chưa sẵn sàng nhận video. Cần cập nhật máy xử lý ảnh trước.';

const ready = (id: string): AdminLiveClip => ({ id, status: 'READY', errorCode: null, video: `/v/${id}`, poster: `/p/${id}`, sound: true });
const processing = (id: string): AdminLiveClip => ({ id, status: 'PROCESSING', errorCode: null, video: null, poster: null, sound: false });
const failed = (id: string, errorCode: string): AdminLiveClip => ({ id, status: 'FAILED', errorCode, video: null, poster: null, sound: false });
const answer = (...clips: AdminLiveClip[]): AdminLive => ({
  live: false, serverNow: new Date().toISOString(), startsAt: null, endsAt: null, canExtend: false, clipId: null, clips,
  tiktok: 'UNKNOWN', autoStoppedAt: null,
});
const failure = (status: number, error?: string) => new HttpErrorResponse({ status, error: { error } });
const video = (size = 4) => {
  const file = new File(['abcd'], 'live.mov', { type: 'video/quicktime' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

let reads: Subject<AdminLive>[];
let uploads: { file: File; key: string; reply: Subject<HttpEvent<AdminLive>> }[];
let removals: { id: string; reply: Subject<AdminLive> }[];
let user: ReturnType<typeof signal<{ id: number; role: string } | null>>;

function setup(first?: AdminLive) {
  const fixture = TestBed.createComponent(LivePage);
  const el = fixture.nativeElement as HTMLElement;
  document.body.append(el);
  fixture.detectChanges();
  const show = () => fixture.detectChanges();
  const read = (state: AdminLive | HttpErrorResponse) => {
    if (state instanceof HttpErrorResponse) reads.at(-1)!.error(state);
    else reads.at(-1)!.next(state), reads.at(-1)!.complete();
    show();
  };
  if (first) read(first);
  const input = () => el.querySelector<HTMLInputElement>('input[type=file]')!;
  const choose = (file: File) => {
    Object.defineProperty(input(), 'files', { value: [file], configurable: true });
    input().dispatchEvent(new Event('change'));
    show();
  };
  const send = (event: HttpEvent<AdminLive> | HttpErrorResponse) => {
    const { reply } = uploads.at(-1)!;
    if (event instanceof HttpErrorResponse) reply.error(event);
    else reply.next(event);
    show();
  };
  const button = (name: string) =>
    [...el.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === name) ?? null;
  const press = (name: string) => {
    const b = button(name)!;
    b.focus();
    b.click();
    show();
  };
  const tiles = () => 
    [...el.querySelectorAll('.clips li')].map((li) => [...li.children].map((c) => c.textContent!.trim()).filter(Boolean).join(' '));
  const wait = (ms: number) => {
    vi.advanceTimersByTime(ms);
    show();
  };
  return { fixture, el, show, read, input, choose, send, button, press, tiles, wait, text: () => el.textContent! };
}

function tabIs(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  reads = [];
  uploads = [];
  removals = [];
  user = signal<{ id: number; role: string } | null>({ id: 1, role: 'OWNER' });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      AdminLiveStore,
      { provide: AuthService, useValue: { user } },
      {
        provide: LiveApi,
        useValue: {
          state: () => { const s = new Subject<AdminLive>(); reads.push(s); return s; },
          add: (file: File, key: string) => {
            const reply = new Subject<HttpEvent<AdminLive>>();
            uploads.push({ file, key, reply });
            return reply;
          },
          remove: (id: string) => { const reply = new Subject<AdminLive>(); removals.push({ id, reply }); return reply; },
        },
      },
    ],
  });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('is for the owner only', () => {
  const route = routes.find((r) => r.path === 'admin')!.children!.find((r) => r.path === 'livestream')!;
  expect(route.title).toBe('Livestream | Mẹ Mây');
  const allowed = () => TestBed.runInInjectionContext(() => (route.canActivate![0] as () => boolean | UrlTree)());
  expect(allowed()).toBe(true);
  user.set({ id: 2, role: 'STAFF' });
  expect(String(allowed())).toBe('/admin/sach');
});

it('shows the clips, what a clip must be and the way to the live room', () => {
  const { el, tiles, text } = setup(answer(ready('a'), processing('b'), ready('c')));
  expect(el.querySelector('h1')!.textContent!.trim()).toBe('Clip trong khung nổi (3/5)');
  expect(tiles()).toEqual(['Xóa', 'Đang xử lý Xóa', 'Xóa']);
  expect(text()).toContain('Video dọc, từ 5 giây, tối đa 30 MB. Web dùng 15 giây đầu, có tiếng. Nghe thử trước khi dùng.');
  const link = el.querySelector('a')!;
  expect(link.textContent!.trim()).toBe('Mở phòng live ↗');
  expect(link.getAttribute('href')).toBe('https://www.tiktok.com/@andamdaily/live');
  expect(link.target).toBe('_blank');
  expect(link.rel).toBe('noopener noreferrer');
});

it('tells what clips are for while there are none, but not before the first answer', () => {
  const { el, input, read, text } = setup();
  expect(text()).not.toContain('Chưa có clip');
  expect(el.querySelector('h1')!.textContent!.trim()).toBe('Clip trong khung nổi');
  expect(input().disabled).toBe(true);
  read(answer());
  expect(text()).toContain('Chưa có clip');
  expect(input().disabled).toBe(false);
});

it('uploads one file as the raw body and shows percent, then "Đang xử lý"', () => {
  const { input, choose, send, tiles } = setup(answer(ready('a')));
  expect(input().accept).toBe('video/mp4,video/quicktime,.mp4,.mov');
  expect(input().multiple).toBe(false);
  const file = video();
  choose(file);
  expect(uploads).toHaveLength(1);
  expect(uploads[0].file).toBe(file);
  expect(uploads[0].key).toMatch(/^[0-9a-f-]{36}$/);
  expect(tiles()).toEqual(['Xóa', 'Đang tải 0%']);
  expect(input().disabled).toBe(true);
  send({ type: HttpEventType.UploadProgress, loaded: 42, total: 100 });
  expect(tiles()[1]).toBe('Đang tải 42%');
  send({ type: HttpEventType.UploadProgress, loaded: 100, total: 100 });
  expect(tiles()[1]).toBe('Đang xử lý');
  send(new HttpResponse({ body: answer(ready('a'), processing('b')) }));
  expect(tiles()).toEqual(['Xóa', 'Đang xử lý Xóa']);
  expect(input().disabled).toBe(false);
});

it('reads again when a newer answer without the clip came first', () => {
  const { choose, send, read, wait } = setup(answer());
  choose(video());
  const added = answer(processing('a'));
  wait(1);
  TestBed.inject(AdminLiveStore).load();
  read(answer());
  const before = reads.length;
  send(new HttpResponse({ body: added }));
  expect(reads).toHaveLength(before + 1);
});

it('refuses a file over 30 MB before sending', () => {
  const { choose, tiles, button, press, input } = setup(answer());
  choose(video(30 * 1024 * 1024 + 1));
  expect(uploads).toHaveLength(0);
  expect(tiles()).toEqual([TOO_BIG + ' Xóa']);
  expect(button('Thử lại')).toBeNull();
  expect(input().disabled).toBe(false);
  press('Xóa video chưa tải được');
  expect(tiles()).toEqual([]);
  choose(video(30 * 1024 * 1024));
  expect(uploads).toHaveLength(1);
});

it.each([
  ['an upload over 30 MB', failure(413, 'live_clip_too_large'), TOO_BIG],
  ['not a video', failure(422, 'invalid_image_input'), UNREADABLE],
  ['recipe not registered', failure(503, 'live_recipe_unavailable'), NOT_READY],
  ['no local media', failure(503, 'local_media_unavailable'), NOT_READY],
  ['signed out', failure(401), 'Phiên đã hết hạn. Đăng nhập lại rồi chọn lại video.'],
  ['anything else', failure(429, 'upload_limit'), 'Chưa tải được clip. Chờ một lát rồi chọn lại video.'],
])('says why an upload was refused: %s', (_, error, words) => {
  const { choose, send, tiles, button } = setup(answer());
  choose(video());
  send(error);
  expect(tiles()).toEqual([words + ' Xóa']);
  expect(button('Thử lại')).toBeNull();
});

it.each([
  ['invalid_video', UNREADABLE],
  ['video_too_short', TOO_SHORT],
  ['processing_timeout', 'Chưa xử lý được video. Xóa rồi thử lại.'],
])('says what went wrong: %s', (code, words) => {
  const { tiles, button } = setup(answer(failed('a', code)));
  expect(tiles()).toEqual([words + ' Xóa']);
  expect(button('Xóa clip 1')).not.toBeNull();
});

it.each([['network', 0], ['timeout of the proxy', 504], ['server', 500]])(
  'keeps the file and its request key for a retry after a failure: %s',
  (_, status) => {
    const { choose, send, press, tiles } = setup(answer());
    choose(video());
    send(failure(status));
    expect(tiles()).toEqual([FAILED + ' Thử lại Xóa']);
    press('Thử lại');
    expect(uploads).toHaveLength(2);
    expect(uploads[1].file).toBe(uploads[0].file);
    expect(uploads[1].key).toBe(uploads[0].key);
    expect(tiles()).toEqual(['Đang tải 0%']);
    send(new HttpResponse({ body: answer(processing('a')) }));
    expect(tiles()).toEqual(['Đang xử lý Xóa']);
    choose(video());
    expect(uploads[2].key).not.toBe(uploads[0].key);
  },
);

it.each([['network', 0], ['no backend', 503], ['timeout of the proxy', 504]])(
  'shows a clip that did arrive although the upload seemed to fail: %s',
  (_, status) => {
    const { choose, send, read, tiles } = setup(answer());
    choose(video());
    expect(reads).toHaveLength(1);
    send(failure(status));
    expect(reads).toHaveLength(2);
    read(answer(processing('a')));
    expect(tiles()).toEqual(['Đang xử lý Xóa', FAILED + ' Thử lại Xóa']);
  },
);

it('does not read the list again after a plain refusal', () => {
  const { choose, send } = setup(answer());
  choose(video());
  send(failure(422, 'invalid_image_input'));
  expect(reads).toHaveLength(1);
});

it('sends the file again by itself, once, when its key belongs to a clip deleted meanwhile', () => {
  const { choose, send, press, tiles, button } = setup(answer());
  choose(video());
  send(failure(504));
  press('Thử lại');
  send(failure(409, 'request_key_reused'));
  expect(uploads).toHaveLength(3);
  expect(uploads[2].file).toBe(uploads[0].file);
  expect(uploads[2].key).toMatch(/^[0-9a-f-]{36}$/);
  expect(uploads[2].key).not.toBe(uploads[0].key);
  expect(tiles()).toEqual(['Đang tải 0%']);
  send(failure(409, 'request_key_reused'));
  expect(uploads).toHaveLength(3);
  expect(tiles()).toEqual(['Chưa tải được clip. Chờ một lát rồi chọn lại video. Xóa']);
  expect(button('Thử lại')).toBeNull();
  choose(video());
  send(failure(409, 'request_key_reused'));
  expect(uploads).toHaveLength(5);
});

it('gives up on an upload that stands still', () => {
  const { choose, wait, button } = setup(answer());
  choose(video());
  wait(179_999);
  const before = reads.length;
  wait(1);
  expect(button('Thử lại')).not.toBeNull();
  expect(uploads[0].reply.observed).toBe(false);
  expect(reads.length).toBeGreaterThan(before);
});

it('cancels the upload when the page is left', () => {
  const { choose, fixture } = setup(answer());
  choose(video());
  fixture.destroy();
  expect(uploads[0].reply.observed).toBe(false);
});

it('asks every 2 seconds while a clip is processing, and gives up after 3 minutes', () => {
  const { read, wait } = setup(answer(processing('a')));
  expect(reads).toHaveLength(1);
  wait(1999);
  expect(reads).toHaveLength(1);
  wait(1);
  expect(reads).toHaveLength(2);
  wait(1500); // a slow answer is waited for
  expect(reads).toHaveLength(2);
  read(answer(processing('a')));
  wait(1999);
  expect(reads).toHaveLength(2);
  wait(1);
  expect(reads).toHaveLength(3);
  read(answer(processing('a')));
  while (Date.now() < T0 + 181_000) {
    const before = reads.length;
    wait(2000);
    if (reads.length > before) read(answer(processing('a')));
  }
  const asked = reads.length;
  expect(asked).toBeGreaterThan(80);
  wait(50_000); // the regular reads of the store come each 60 seconds
  expect(reads).toHaveLength(asked);
  wait(10_000);
  expect(reads).toHaveLength(asked + 1);
});

it('gives another clip its own 3 minutes', () => {
  const { read, wait } = setup(answer(processing('a')));
  wait(2000);
  vi.setSystemTime(T0 + 200_000);
  read(answer(processing('a')));
  const asked = reads.length;
  wait(2000);
  expect(reads).toHaveLength(asked);
  TestBed.inject(AdminLiveStore).load();
  read(answer(processing('a'), processing('b')));
  wait(2000);
  expect(reads).toHaveLength(asked + 2);
});

it('stops asking when all clips are done', () => {
  const { read, wait } = setup(answer(processing('a')));
  wait(2000);
  read(answer(ready('a')));
  wait(30_000);
  expect(reads).toHaveLength(2);
});

it('asks again 10 seconds after a read that failed', () => {
  const { read, wait } = setup(answer(processing('a')));
  wait(2000);
  read(failure(0));
  wait(9999);
  expect(reads).toHaveLength(2);
  wait(1);
  expect(reads).toHaveLength(3);
});

it('gives up after 3 minutes without any answer too', () => {
  const { wait } = setup(answer(processing('a')));
  wait(180_000);
  const asked = reads.length;
  expect(asked).toBeGreaterThan(15);
  wait(60_000);
  expect(reads).toHaveLength(asked);
});

it('does not ask while the tab is hidden', () => {
  const { show, wait } = setup(answer(processing('a')));
  tabIs('hidden');
  show();
  wait(20_000);
  expect(reads).toHaveLength(1);
  tabIs('visible'); // the store reads at once
  show();
  expect(reads).toHaveLength(2);
  wait(2000);
  expect(reads).toHaveLength(3);
});

it('leaves no timer behind', () => {
  const { fixture } = setup(answer(processing('a')));
  const before = vi.getTimerCount();
  fixture.destroy();
  expect(vi.getTimerCount()).toBe(before - 1);
});

it('locks adding at five clips, failed ones included', () => {
  const { input, read, text } = setup(answer(ready('a'), ready('b'), ready('c'), ready('d')));
  expect(input().disabled).toBe(false);
  expect(text()).not.toContain(FULL);
  TestBed.inject(AdminLiveStore).load();
  read(answer(ready('a'), ready('b'), ready('c'), ready('d'), failed('e', 'invalid_video')));
  expect(input().disabled).toBe(true);
  expect(text()).toContain(FULL);
});

it('counts the clip on its way', () => {
  const { choose, send, text } = setup(answer(ready('a'), ready('b'), ready('c'), ready('d')));
  choose(video());
  expect(text()).toContain(FULL);
  send(failure(0));
  expect(text()).not.toContain(FULL);
});

it('says the list is full when the server refuses a sixth clip, and reads it again', () => {
  const { choose, send, read, input, tiles, text } = setup(answer(ready('a'), ready('b'), ready('c'), ready('d')));
  choose(video());
  send(failure(409, 'live_clip_limit'));
  expect(tiles()).toHaveLength(4);
  expect(text()).toContain(FULL);
  expect(input().disabled).toBe(true);
  expect(reads).toHaveLength(2);
  read(answer(ready('a'), ready('b'), ready('c')));
  expect(text()).not.toContain(FULL);
  expect(input().disabled).toBe(false);
});

const answered = () => vi.advanceTimersByTimeAsync(0);

it('asks before deleting, then drops the clip', async () => {
  const { el, press, tiles, show } = setup(answer(ready('a'), ready('b')));
  const confirm = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
  press('Xóa clip 2');
  await answered();
  expect(confirm).toHaveBeenCalledWith({ title: 'Xóa clip 2?', text: 'Không thể hoàn tác.', yes: 'Xóa clip', danger: true });
  expect(removals).toHaveLength(0);
  confirm.mockResolvedValue(true);
  press('Xóa clip 2');
  await answered();
  show();
  expect(removals.map((r) => r.id)).toEqual(['b']);
  expect(tiles()).toEqual(['Xóa', 'Đang xóa…']);
  removals[0].reply.next(answer(ready('a')));
  show();
  expect(tiles()).toEqual(['Xóa']);
  expect(document.activeElement).toBe(el.querySelector('h1'));
});

it.each([[500, 'Chưa xóa được clip. Thử lại.'], [401, 'Phiên đã hết hạn. Đăng nhập lại rồi thử lại.']])(
  'keeps the clip when deleting fails (%s)',
  async (status, words) => {
    const { el, press, button, show } = setup(answer(ready('a')));
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    press('Xóa clip 1');
    await answered();
    removals[0].reply.error(failure(status));
    show();
    expect(el.querySelector('[role=alert]')!.textContent).toContain(words);
    expect(button('Xóa clip 1')).not.toBeNull();
    press('Xóa clip 1');
    await answered();
    show();
    expect(el.querySelector('[role=alert]')).toBeNull();
  },
);

it('takes a clip that is already gone for deleted', async () => {
  const { el, press, read, show, tiles } = setup(answer(ready('a')));
  vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
  press('Xóa clip 1');
  await answered();
  removals[0].reply.error(failure(404, 'live_clip_not_found'));
  show();
  expect(el.querySelector('[role=alert]')).toBeNull();
  expect(reads).toHaveLength(2);
  read(answer());
  expect(tiles()).toEqual([]);
});

it('previews with sound and controls', () => {
  const { el } = setup(answer(ready('a'), processing('b'), failed('c', 'invalid_video')));
  const videos = el.querySelectorAll('video');
  expect(videos).toHaveLength(1);
  const [player] = videos;
  expect(player.controls).toBe(true);
  expect(player.muted).toBe(false);
  expect(player.hasAttribute('muted')).toBe(false);
  expect(player.hasAttribute('playsinline')).toBe(true);
  expect(player.getAttribute('preload')).toBe('none');
  expect(player.getAttribute('src')).toBe('/v/a');
  expect(player.getAttribute('poster')).toBe('/p/a');
  expect(player.getAttribute('aria-label')).toBe('Clip 1');
});

it('marks a clip that has no sound', () => {
  const { tiles } = setup(answer(ready('a'), { ...ready('b'), sound: false }, processing('c')));
  expect(tiles()).toEqual(['Xóa', 'Không có tiếng Xóa', 'Đang xử lý Xóa']);
});
