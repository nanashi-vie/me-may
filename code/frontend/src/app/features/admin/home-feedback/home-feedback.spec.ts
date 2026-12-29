import { signal } from '@angular/core';
import { HttpResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UrlTree, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminHttp } from '../../../core/auth/admin-http';
import { AuthService } from '../../../core/auth/auth.service';
import { routes } from '../../../app.routes';
import { Confirm } from '../../../shared/confirm/confirm';
import { Toast } from '../../../shared/toast/toast';
import { HomeFeedbackPage } from './home-feedback';

const photo = (id: string, alt: string, visible = true) =>
  ({ id, alt, visible, previewUrl: `/p/${id}`, width: 1200, height: 1600 });
const SAVED = { version: 3, items: [photo('a', 'Sách sạch'), photo('b', 'Giao nhanh', false)] };
const DAY_TEXT = 'máy đã xem có thể còn giữ tối đa 24 giờ';

describe('HomeFeedbackPage', () => {
  let fixture: ComponentFixture<HomeFeedbackPage>;
  let el: HTMLElement;
  const get = vi.fn();
  const mutate = vi.fn();
  const upload = vi.fn();
  const epoch = signal(0);

  beforeEach(() => {
    let n = 0;
    epoch.set(0);
    get.mockReset().mockImplementation((path: string) =>
      of(path === '/home-feedback' ? SAVED : { id: path.split('/').pop(), status: 'READY', previewUrl: '/p/' + path.split('/').pop() }));
    // The server answers with what it was sent, one version later.
    mutate.mockReset().mockImplementation((_method: string, _path: string, body: typeof SAVED) =>
      of({ version: body.version + 1, items: body.items.map((i) => photo(i.id, i.alt || 'Feedback của khách Mẹ Mây', i.visible)) }));
    upload.mockReset().mockImplementation(() => of(new HttpResponse({ body: { id: 'new' + ++n, status: 'PENDING', previewUrl: '' } })));
    TestBed.configureTestingModule({
      providers: [
        { provide: AdminHttp, useValue: { get, mutate, upload } },
        { provide: AuthService, useValue: { user: signal({ role: 'OWNER' }), epoch } },
      ],
    });
  });
  afterEach(() => {
    TestBed.inject(Toast).dismiss();
    el?.remove();
  });

  async function open() {
    fixture = TestBed.createComponent(HomeFeedbackPage);
    el = fixture.nativeElement;
    document.body.append(el);
    await settle();
    return fixture.componentInstance;
  }
  const settle = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  const cards = () => Array.from(el.querySelectorAll<HTMLElement>('.cards > li'));
  const field = (card: HTMLElement) => card.querySelector<HTMLInputElement>('input[type="text"]')!;
  const toggle = (card: HTMLElement) => card.querySelector<HTMLInputElement>('input[role="switch"]')!;
  const button = (label: string, within: HTMLElement = el) =>
    Array.from(within.querySelectorAll<HTMLButtonElement>('button')).find((b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === label);
  const masked = () => el.querySelector<HTMLInputElement>('.masked input');
  const addInput = () => el.querySelector<HTMLInputElement>('input[type="file"]')!;
  const press = async (label: string) => { button(label)!.click(); await settle(); };
  const write = async (card: HTMLElement, text: string) => {
    field(card).value = text;
    field(card).dispatchEvent(new Event('input'));
    await settle();
  };
  const choose = async (...names: string[]) => {
    const files = names.map((name) => new File(['x'], name, { type: 'image/png' }));
    Object.defineProperty(addInput(), 'files', { value: files, configurable: true });
    addInput().dispatchEvent(new Event('change'));
    await settle();
  };
  const ready = async () => { await vi.waitFor(() => expect(fixture.componentInstance.pending()).toBe(false)); await settle(); };
  const toast = () => TestBed.inject(Toast).items()[0];
  const sent = () => mutate.mock.calls.at(-1)!;

  it('lists saved photos in order with their text and state', async () => {
    await open();
    expect(el.textContent).toContain('Đang hiện 1 trên 2 ảnh, tối đa 20');
    expect(cards().map((c) => c.querySelector('img')!.getAttribute('src'))).toEqual(['/p/a', '/p/b']);
    expect(cards().map((c) => field(c).value)).toEqual(['Sách sạch', 'Giao nhanh']);
    expect(cards().map((c) => toggle(c).checked)).toEqual([true, false]);
    expect(field(cards()[0]).maxLength).toBe(300);
    expect(button('Lưu thay đổi')!.disabled).toBe(true);
    expect(button('Tải lại danh sách')).toBeUndefined();
    expect(el.textContent).toContain('Che tên, số điện thoại, địa chỉ và mặt bé thẳng vào ảnh trước khi tải, và xin phép khách. Máy chủ giữ cả file gốc. JPG, PNG hoặc WebP, tối đa 10 MiB mỗi ảnh.');
  });

  it('says that there are no photos yet', async () => {
    get.mockImplementation(() => of({ version: 0, items: [] }));
    await open();
    expect(el.textContent).toContain('Chưa có ảnh nào. Khối feedback chưa hiện trên trang chủ.');
  });

  it('saves order, text and visibility in one request', async () => {
    await open();
    await write(cards()[0], 'Sách như mới');
    toggle(cards()[1]).click();
    await settle();
    expect(el.textContent).toContain('Đang hiện 2 trên 2 ảnh, tối đa 20');
    await press('Đưa ảnh 2 lên');
    await press('Lưu thay đổi');
    expect(sent()).toEqual(['PUT', '/home-feedback', {
      version: 3, items: [{ id: 'b', alt: 'Giao nhanh', visible: true }, { id: 'a', alt: 'Sách như mới', visible: true }],
    }]);
    expect(toast()).toMatchObject({ text: 'Đã lưu feedback.' });
    expect(toast().tone).toBeUndefined();
    expect(button('Lưu thay đổi')!.disabled).toBe(true);
    await write(cards()[0], '');
    await press('Lưu thay đổi');
    expect(sent()[2].version).toBe(4);
    expect(field(cards()[0]).value).toBe('Feedback của khách Mẹ Mây');
  });

  it('asks to confirm the masking of new photos before saving', async () => {
    await open();
    await choose('moi.png');
    await ready();
    expect(cards()).toHaveLength(3);
    expect(toggle(cards()[2]).checked).toBe(true);
    await press('Lưu thay đổi');
    expect(mutate).not.toHaveBeenCalled();
    expect(toast()).toMatchObject({ text: 'Đánh dấu ô xác nhận ảnh mới đã che thông tin rồi lưu lại.', tone: 'error' });
    expect(masked()!.parentElement!.textContent).toContain('Ảnh mới đã che tên, số điện thoại, địa chỉ và mặt bé');
    masked()!.click();
    await settle();
    await press('Lưu thay đổi');
    expect(sent()[2].items.at(-1)).toEqual({ id: 'new1', alt: '', visible: true });
    // Nothing is new now; the next photo needs its own answer.
    expect(masked()).toBeNull();
    await choose('nua.png');
    await ready();
    expect(masked()!.checked).toBe(false);
  });

  it('asks again when a photo is added after the answer', async () => {
    await open();
    await choose('mot.png');
    masked()!.click();
    await settle();
    await choose('hai.png');
    expect(masked()!.checked).toBe(false);
  });

  it('does not ask when only saved photos changed', async () => {
    await open();
    await write(cards()[1], 'Giao trong ngày');
    expect(masked()).toBeNull();
    await press('Lưu thay đổi');
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it('locks saving while a photo is processing or has failed', async () => {
    const answer = new Subject<HttpResponse<unknown>>();
    upload.mockReturnValueOnce(answer);
    await open();
    await choose('cham.png');
    expect(button('Lưu thay đổi')!.disabled).toBe(true);
    answer.error({ status: 500 });
    await settle();
    expect(button('Lưu thay đổi')!.disabled).toBe(true);
    await press('Thử lại');
    await ready();
    expect(button('Lưu thay đổi')!.disabled).toBe(false);
  });

  it('locks every field while saving', async () => {
    const answer = new Subject();
    await open();
    await write(cards()[0], 'Đang gõ');
    mutate.mockReturnValueOnce(answer);
    await press('Lưu thay đổi');
    expect(button('Đang lưu…')!.disabled).toBe(true);
    for (const control of [field(cards()[0]), toggle(cards()[0]), button('Xóa ảnh 1')!, addInput()])
      expect(control.matches(':disabled')).toBe(true);
    expect(el.querySelector('[draggable="true"]')).toBeNull();
    answer.next({ version: 4, items: [photo('a', 'Đang gõ'), photo('b', 'Giao nhanh', false)] });
    await settle();
    expect(field(cards()[0]).matches(':disabled')).toBe(false);
    expect(field(cards()[0]).value).toBe('Đang gõ');
  });

  it('keeps the draft on a version conflict and offers a reload', async () => {
    await open();
    await write(cards()[0], 'Bản của tôi');
    mutate.mockReturnValueOnce(throwError(() => ({ status: 409, error: { error: 'version_conflict', currentVersion: 9 } })));
    await press('Lưu thay đổi');
    expect(toast()).toMatchObject({ text: 'Danh sách vừa được sửa ở nơi khác. Bản đang sửa vẫn còn; tải lại để đối chiếu.', tone: 'error' });
    expect(field(cards()[0]).value).toBe('Bản của tôi');
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    get.mockClear();
    await press('Tải lại danh sách');
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ text: 'Danh sách feedback đang sửa chưa được lưu.' }));
    expect(get).not.toHaveBeenCalled();
    get.mockImplementation(() => of({ version: 9, items: [photo('c', 'Của người khác')] }));
    await press('Tải lại danh sách');
    expect(cards().map((c) => field(c).value)).toEqual(['Của người khác']);
    expect(button('Tải lại danh sách')).toBeUndefined();
  });

  it.each([
    [{ status: 409, error: { error: 'feedback_not_available' } }, 'Có ảnh đã hết hạn hoặc không dùng được. Xóa ảnh đó rồi tải lên lại.'],
    [{ status: 401 }, 'Phiên đã hết hạn. Đăng nhập lại để lưu.'],
    [{ status: 500 }, 'Chưa lưu được feedback. Thử lại sau.'],
  ])('keeps the draft and says why saving failed: %o', async (error, text) => {
    await open();
    await write(cards()[0], 'Nháp');
    mutate.mockReturnValueOnce(throwError(() => error));
    await press('Lưu thay đổi');
    expect(toast()).toMatchObject({ text, tone: 'error' });
    expect(field(cards()[0]).value).toBe('Nháp');
    expect(field(cards()[0]).matches(':disabled')).toBe(false);
  });

  it('offers another try when the list does not load', async () => {
    get.mockReturnValueOnce(throwError(() => ({ status: 500 })));
    await open();
    expect(toast().tone).toBe('error');
    expect(addInput().disabled).toBe(true);
    expect(el.textContent).not.toContain('Chưa có ảnh nào');
    await press('Tải lại danh sách');
    expect(cards()).toHaveLength(2);
    expect(addInput().disabled).toBe(false);
  });

  it("says that a removed photo may stay on visitors' devices", async () => {
    await open();
    await write(cards()[0], 'Chỉ sửa chữ');
    await press('Lưu thay đổi');
    expect(toast().text).toBe('Đã lưu feedback.');
    toggle(cards()[0]).click();
    await settle();
    await press('Lưu thay đổi');
    expect(toast().text).toContain(DAY_TEXT);
    await press('Xóa ảnh 2');
    await press('Lưu thay đổi');
    expect(sent()[2].items.map((i: { id: string }) => i.id)).toEqual(['a']);
    expect(toast().text).toBe('Đã lưu feedback. Ảnh gỡ hoặc ẩn không còn mở được từ máy chủ; máy đã xem có thể còn giữ tối đa 24 giờ.');
  });

  it('says when the list is full', async () => {
    get.mockImplementation((path: string) => of(path === '/home-feedback'
      ? { version: 1, items: Array.from({ length: 20 }, (_, i) => photo('m' + i, 'Ảnh')) } : {}));
    await open();
    await choose('them.png');
    expect(upload).not.toHaveBeenCalled();
    expect(toast()).toMatchObject({ text: 'Tối đa 20 ảnh feedback. Xóa bớt để thêm ảnh mới.', tone: 'error' });
  });

  it('asks before leaving with unsaved changes or an upload under way', async () => {
    const page = await open();
    const closing = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(page.canLeave()).toBe(true);
    expect(closing()).toBe(false);
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    await write(cards()[0], 'Sửa');
    expect(await page.canLeave()).toBe(false);
    expect(closing()).toBe(true);
    await write(cards()[0], 'Sách sạch');
    expect(page.canLeave()).toBe(true);
    upload.mockReturnValueOnce(new Subject());
    await choose('dang-tai.png');
    expect(await page.canLeave()).toBe(false);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('moves photos with the buttons and keeps the focus on the moved one', async () => {
    get.mockImplementation(() => of({ version: 1, items: ['a', 'b', 'c'].map((id) => photo(id, id)) }));
    await open();
    button('Đưa ảnh 1 xuống')!.focus();
    await press('Đưa ảnh 1 xuống');
    expect(cards().map((c) => field(c).value)).toEqual(['b', 'a', 'c']);
    expect(document.activeElement).toBe(button('Đưa ảnh 2 xuống'));
    await press('Đưa ảnh 2 xuống');
    // It is the last one now, so only the other button can take the focus.
    expect(button('Đưa ảnh 3 xuống')!.disabled).toBe(true);
    expect(document.activeElement).toBe(button('Đưa ảnh 3 lên'));
  });

  it('moves a photo by dragging it onto another', async () => {
    await open();
    const drag = (type: string) => Object.assign(new Event(type, { bubbles: true, cancelable: true }), { dataTransfer: { setData: vi.fn() } });
    cards()[1].querySelector('.frame')!.dispatchEvent(drag('dragstart'));
    const over = drag('dragover');
    cards()[0].dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    cards()[0].dispatchEvent(drag('drop'));
    await settle();
    expect(cards().map((c) => field(c).value)).toEqual(['Giao nhanh', 'Sách sạch']);
  });
});

it('sends staff who open the feedback page to the books', () => {
  const user = signal({ role: 'STAFF' });
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: { user } }] });
  const page = routes.find((r) => r.path === 'admin')!.children!.find((r) => r.path === 'feedback')!;
  expect(page.title).toBe('Feedback khách | Mẹ Mây');
  const enter = () => TestBed.runInInjectionContext(() => (page.canActivate![0] as () => boolean | UrlTree)());
  expect(String(enter())).toBe('/admin/sach');
  user.set({ role: 'OWNER' });
  expect(enter()).toBe(true);
});
