import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import {
  afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, linkedSignal, signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timeout } from 'rxjs';
import { Toast } from '../../../shared/toast/toast';
import { SHOP_TIKTOK_LIVE_URL } from '../../information/shop-info';
import { AdminLiveStore } from './admin-live-store';
import { LiveApi } from './live-api';
import { AdminLive, AdminLiveClip } from './live-models';
import { Confirm } from '../../../shared/confirm/confirm';

const MAX_CLIPS = 5;
const MAX_BYTES = 30 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 180_000;
const ASK_MS = 2000;
/** For a read that failed or got no answer. */
const ASK_AGAIN_MS = 10_000;
const GIVE_UP_MS = 3 * 60_000;

const TOO_BIG = 'Video nặng quá 30 MB. Cắt ngắn hoặc xuất ở 720p rồi thử lại.';
const UNREADABLE = 'Không đọc được video này. Chọn file MP4 hoặc MOV khác.';
const NOT_READY = 'Máy chủ chưa sẵn sàng nhận video. Cần cập nhật máy xử lý ảnh trước.';
/** By the code of a refused upload or of a clip that failed. */
const PROBLEMS: Record<string, string> = {
  live_clip_too_large: TOO_BIG,
  invalid_image_input: UNREADABLE,
  invalid_video: UNREADABLE,
  video_too_short: 'Video ngắn quá. Chọn đoạn từ 5 giây trở lên.',
  live_recipe_unavailable: NOT_READY,
  local_media_unavailable: NOT_READY,
};

/** The file on its way, or the one that did not make it. */
interface Upload {
  file: File;
  requestKey: string;
  percent: number;
  /** Empty while sending. */
  error: string;
  retry: boolean;
  /** The first key was used up, so this is a second one. */
  renewed?: boolean;
}

/** The clips of the floating live frame. The live button itself is in the layout, on every admin page. */
@Component({
  selector: 'app-live-page',
  templateUrl: './live-page.html',
  styleUrl: './live-page.scss',
  host: { '(document:visibilitychange)': 'visible.set(tabVisible())' },
})
export class LivePage {
  readonly store = inject(AdminLiveStore);
  private readonly api = inject(LiveApi);
  private readonly toast = inject(Toast);
  private readonly confirm = inject(Confirm);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  readonly max = MAX_CLIPS;
  readonly liveUrl = SHOP_TIKTOK_LIVE_URL;
  readonly clips = computed(() => this.store.state()?.clips ?? []);
  readonly upload = signal<Upload | null>(null);
  readonly sending = computed(() => !!this.upload() && !this.upload()!.error);
  /** The server refuses a sixth clip only once all of it has arrived. Its refusal counts until the next answer. */
  readonly full = linkedSignal(() => this.clips().length + (this.sending() ? 1 : 0) >= MAX_CLIPS);
  readonly locked = computed(() => !this.store.state() || this.sending() || this.full());
  /** The clip being deleted. */
  readonly removing = signal('');
  readonly error = signal('');

  readonly visible = signal(this.tabVisible());
  private readonly waiting = computed(() => this.clips().filter((c) => c.status === 'PROCESSING').map((c) => c.id).join());
  /** Starts again when the clips being processed change. */
  private readonly giveUpAt = computed(() => (this.waiting() ? Date.now() + GIVE_UP_MS : 0));

  constructor() {
    effect((onCleanup) => {
      this.store.state(); // each answer plans the next read
      const giveUpAt = this.giveUpAt();
      if (!this.visible() || Date.now() >= giveUpAt) return;
      const ask = () => {
        if (Date.now() >= giveUpAt) return;
        timer = setTimeout(ask, ASK_AGAIN_MS);
        this.store.load();
      };
      let timer = setTimeout(ask, ASK_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  tabVisible() {
    return this.document.visibilityState !== 'hidden';
  }

  problem(clip: AdminLiveClip) {
    return PROBLEMS[clip.errorCode ?? ''] ?? 'Chưa xử lý được video. Xóa rồi thử lại.';
  }

  choose(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.locked()) return;
    this.upload.set({ file, requestKey: crypto.randomUUID(), percent: 0, error: '', retry: false });
    if (file.size > MAX_BYTES) this.refuse(TOO_BIG);
    else this.send();
  }

  /** Also sends again: with the same key the server never adds a second clip. */
  send() {
    const upload = this.upload();
    if (!upload) return;
    this.upload.set({ ...upload, percent: 0, error: '', retry: false });
    this.keepFocus();
    this.api.add(upload.file, upload.requestKey)
      .pipe(timeout(UPLOAD_TIMEOUT_MS), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            const percent = Math.round((event.loaded / event.total) * 100);
            this.upload.update((now) => now && { ...now, percent });
          } else if (event.type === HttpEventType.Response && event.body) {
            this.upload.set(null);
            this.take(event.body);
          }
        },
        error: (error: Partial<HttpErrorResponse>) => this.uploadFailed(error),
      });
  }

  drop() {
    this.upload.set(null);
    this.keepFocus();
  }

  async remove(clip: AdminLiveClip, number: number) {
    if (this.removing()) return;
    const sure = await this.confirm.ask({ title: `Xóa clip ${number}?`, text: 'Không thể hoàn tác.', yes: 'Xóa clip', danger: true });
    if (!sure || this.removing()) return;
    this.removing.set(clip.id);
    this.error.set('');
    this.api.remove(clip.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (state) => {
        this.removing.set('');
        this.take(state);
        this.toast.show('Đã xóa clip.');
        this.keepFocus();
      },
      error: ({ status }: HttpErrorResponse) => {
        this.removing.set('');
        if (status === 404) this.store.load(); // already deleted on another computer
        else this.error.set(status === 401 ? 'Phiên đã hết hạn. Đăng nhập lại rồi thử lại.' : 'Chưa xóa được clip. Thử lại.');
      },
    });
  }

  private uploadFailed({ status = 0, error }: Partial<HttpErrorResponse>) {
    const code: string | undefined = error?.error;
    const upload = this.upload();
    if (code === 'request_key_reused' && upload && !upload.renewed) {
      // The first try did arrive and its clip was deleted since. Only once, or a refusal could go round for ever.
      this.upload.set({ ...upload, requestKey: crypto.randomUUID(), renewed: true });
      this.send();
    } else if (code === 'live_clip_limit') {
      this.upload.set(null);
      this.full.set(true);
      this.store.load();
    } else if (code && PROBLEMS[code]) this.refuse(PROBLEMS[code]);
    else if (status === 401) this.refuse('Phiên đã hết hạn. Đăng nhập lại rồi chọn lại video.');
    else if (status >= 400 && status < 500) this.refuse('Chưa tải được clip. Chờ một lát rồi chọn lại video.');
    else {
      this.refuse('Chưa tải được clip. Thử lại; nếu vẫn lỗi, cắt ngắn video hoặc dùng mạng khác.', true);
      this.store.load(); // the clip may have arrived all the same
    }
  }

  private refuse(error: string, retry = false) {
    this.upload.update((now) => now && { ...now, error, retry });
  }

  /** The store drops an answer older than the one it has, which may not know of this change yet. */
  private take(state: AdminLive) {
    this.store.apply(state);
    if (this.store.state() !== state) this.store.load();
  }

  /** A button that goes away loses the focus; the title gets it, unless the user moved on. */
  private keepFocus() {
    afterNextRender(() => {
      const now = this.document.activeElement;
      if (!now || now === this.document.body) this.title().nativeElement.focus({ preventScroll: true });
    }, { injector: this.injector });
  }
}
