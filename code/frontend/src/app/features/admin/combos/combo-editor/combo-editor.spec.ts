import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { HttpResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ComboImages } from '../combo-images/combo-images';
import { ComboEditor } from './combo-editor';
import { ComboApi } from '../combo-api';
import { ComboBook, ComboDetail } from '../combo-model';
import { OrderApi } from '../../orders/order-api';
import { CatalogCandidate } from '../../orders/order-models';
import { TopicApi } from '../../topics/topic-api';
import { AdminHttp } from '../../../../core/auth/admin-http';
import { AuthService } from '../../../../core/auth/auth.service';
import { Toast } from '../../../../shared/toast/toast';
import { Confirm } from '../../../../shared/confirm/confirm';

const book = (n: number, over: Partial<ComboBook> = {}): ComboBook => ({
  bookCopyId: String(n), bookCode: 'MM-00010' + n, title: 'Sách ' + n, coverUrl: null, priceMinVnd: 100000,
  priceMaxVnd: 100000, salePriceVnd: null, referenceVnd: 100000, weightG: 300, stock: 2,
  publication: 'PUBLISHED', trashed: false, sharedWith: [], ...over,
});
const candidate = (id: string, bookCode: string): CatalogCandidate => ({
  id, listingId: id, bookCode, title: 'Ocean ' + id, weightG: 1, priceMinVnd: 1, priceMaxVnd: 1, stock: 2,
  publication: 'PUBLISHED', version: 1, coverUrl: null, salePriceVnd: null, flashSaleCampaignId: null,
  reservedQuantity: 0, totalStock: 2, exact: false,
});
const page = (items: CatalogCandidate[]) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 });
const detail = (over: Partial<ComboDetail> = {}): ComboDetail => ({
  id: '7', code: 'CB-000007', name: 'Combo gốc', coverUrl: null, itemCount: 3, priceVnd: 250000, status: 'PUBLISHED',
  inStock: true, blockers: [], sold: false, version: 4, createdAt: '', description: 'Bộ 3 cuốn về biển',
  topicIds: ['2'], ageGroups: ['AGE_0_3'], books: [book(1), book(2, { stock: 0 }), book(3, { trashed: true })],
  images: [{ id: 'm1', url: '/i/1' }], referenceVnd: 300000, savingVnd: 50000, sourceComboId: null,
  sourceComboCode: null, updatedAt: '', ...over,
});

describe('ComboEditor', () => {
  function setup(opts: { id?: string; nguon?: string; role?: string; api?: Partial<Record<string, unknown>> } = {}) {
    const api = {
      detail: vi.fn(() => of(detail())),
      create: vi.fn(() => of(detail({ id: '9' }))),
      update: vi.fn(() => of(detail({ version: 5 }))),
      setStatus: vi.fn(),
      books: vi.fn((ids: string[]) => of(ids.map((i) => book(Number(i))))),
      ...opts.api,
    };
    const catalog = vi.fn(() => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ComboApi, useValue: api },
        { provide: OrderApi, useValue: { catalog } },
        { provide: TopicApi, useValue: { list: () => of([{ id: '2', name: 'Đại dương' }]) } },
        { provide: AdminHttp, useValue: { upload: vi.fn(() => of(new HttpResponse({ body: { id: 'u1', status: 'PENDING', previewUrl: '' } }))), get: vi.fn(() => of({ id: 'u1', status: 'READY', previewUrl: '/p' })) } },
        { provide: AuthService, useValue: { user: () => ({ role: opts.role ?? 'OWNER' }), epoch: () => 0 } },
        { provide: ActivatedRoute, useValue: { snapshot: {
          paramMap: convertToParamMap(opts.id ? { id: opts.id } : {}),
          queryParamMap: convertToParamMap(opts.nguon ? { nguon: opts.nguon } : {}),
        } } },
        Toast,
      ],
    });
    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ComboEditor);
    fixture.detectChanges();
    return { c: fixture.componentInstance, fixture, api, catalog, nav, el: fixture.nativeElement as HTMLElement };
  }
  const text = (el: HTMLElement) => el.textContent ?? '';

  it('duplicate prefills text fields only and writes nothing', () => {
    const { c, api, el } = setup({ nguon: '7' });
    expect(api.detail).toHaveBeenCalledWith('7');
    expect(c.name()).toBe('Combo gốc');
    expect(c.description()).toBe('Bộ 3 cuốn về biển');
    expect(c.topicIds()).toEqual(['2']);
    expect(c.ageGroups()).toEqual(['AGE_0_3']);
    expect(c.books()).toEqual([]);
    expect(c.price()).toBeNull();
    expect(api.create).not.toHaveBeenCalled();
    expect(text(el)).toContain('Sách của CB-000007 (tham khảo)');
    expect(text(el)).toContain('Mô tả nhắc số cuốn');
  });

  it('re-picks only books in stock and not trashed, then saves with sourceComboId', () => {
    const { c, api, fixture } = setup({ nguon: '7' });
    c.repick();
    expect(c.books().map((b) => b.bookCopyId)).toEqual(['1']);
    expect(api.books).toHaveBeenCalled();
    c.save('HIDDEN');
    expect(api.create).toHaveBeenCalledTimes(1);
    const body = (api.create.mock.calls[0] as unknown[])[0] as { sourceComboId: string; status: string };
    expect(body.sourceComboId).toBe('7');
    expect(body.status).toBe('HIDDEN');
    fixture.detectChanges();
  });

  it('clearing the selection removes the books', () => {
    const { c } = setup({ nguon: '7' });
    c.repick();
    c.clearBooks();
    expect(c.books()).toEqual([]);
  });

  it('reuses the same requestId after a lost response and shows the saved combo link', () => {
    const create = vi.fn()
      .mockReturnValueOnce(throwError(() => ({ status: 0 })))
      .mockReturnValueOnce(throwError(() => ({ status: 409, error: { error: 'combo_already_saved', fieldErrors: { id: ['12'] } } })));
    const { c, fixture, el } = setup({ api: { create } });
    c.name.set('Combo mới');
    c.save('HIDDEN');
    c.save('HIDDEN');
    const ids = create.mock.calls.map((x) => (x[0] as { requestId: string }).requestId);
    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBe(ids[0]);
    fixture.detectChanges();
    expect(text(el)).toContain('Combo đã được lưu ở lần trước');
    expect(el.querySelector('a[href="/admin/combo/12"]')).toBeTruthy();
  });

  it('locks the books of a sold combo but keeps the price editable', () => {
    const { c, el, fixture } = setup({ id: '7', api: { detail: vi.fn(() => of(detail({ sold: true }))) } });
    fixture.detectChanges();
    expect(text(el)).toContain('Combo đã có trong đơn. Muốn đổi sách thì Nhân bản.');
    expect(el.querySelector('input[placeholder^="Nhập mã MM"]')).toBeNull();
    expect(el.querySelector('[data-remove]')).toBeNull();
    expect(el.querySelector('[data-up]')).toBeNull();
    expect(el.querySelector('input[name="price"]')?.hasAttribute('disabled')).toBe(false);
    expect(c.booksLocked()).toBe(true);
  });

  it('is read-only for STAFF', () => {
    const { el, fixture } = setup({ id: '7', role: 'STAFF' });
    fixture.detectChanges();
    expect(el.querySelector('fieldset')?.hasAttribute('disabled')).toBe(true);
    expect(el.querySelector('.combo-footer')).toBeNull();
  });

  it('gives a published combo one Lưu in the left half of the same two-column footer', () => {
    const published = setup({ id: '7' });
    published.fixture.detectChanges();
    const footer = published.el.querySelector('.combo-footer')!;
    const labels = Array.from(footer.querySelectorAll('button')).map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Lưu']);
    expect(footer.classList.contains('single')).toBe(false);
  });

  it('explains a combo whose books are locked by an order', () => {
    const update = vi.fn(() => throwError(() => ({ status: 409, error: { error: 'combo_items_locked' } })));
    const { c, fixture, el } = setup({ id: '7', api: { update } });
    c.touch();
    c.save(null);
    fixture.detectChanges();
    expect(el.querySelector('p.error')?.textContent).toContain('Combo đã có trong đơn nên không đổi được sách. Muốn đổi sách thì Nhân bản.');
    expect(c.dirty()).toBe(true);
  });

  it('keeps the typed changes on a version conflict and says to reload', () => {
    const update = vi.fn(() => throwError(() => ({ status: 409, error: { error: 'version_conflict' } })));
    const { c, fixture, el } = setup({ id: '7', api: { update } });
    c.name.set('Tên mới');
    c.touch('name');
    c.save(null);
    fixture.detectChanges();
    expect(update).toHaveBeenCalledWith('7', expect.objectContaining({ version: 4 }));
    expect(el.querySelector('p.error')?.textContent).toContain('Combo đã được sửa ở phiên khác. Tải lại trang để xem bản mới; phần đang nhập chưa bị mất.');
    expect(c.name()).toBe('Tên mới');
    expect(c.dirty()).toBe(true);
  });

  it('new combo footer has Lưu (Ẩn) and Lưu và xuất bản', () => {
    const { el } = setup();
    const labels = Array.from(el.querySelectorAll('.combo-footer button')).map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Lưu (Ẩn)', 'Lưu và xuất bản']);
  });

  it('shows the sharing warning and totals with percent', () => {
    const shared = detail({ books: [book(1, { sharedWith: ['CB-000003'], stock: 1 }), book(2)], priceVnd: 150000 });
    const { c, el, fixture } = setup({ id: '7', api: { detail: vi.fn(() => of(shared)) } });
    fixture.detectChanges();
    expect(text(el)).toContain('Chỉ còn 1 cuốn, đang có trong CB-000003');
    expect(c.totals().percent).toBe(25);
  });

  it('adds a book on Enter with a full code and refreshes live data', () => {
    const catalog = vi.fn(() => of({ items: [{ id: '8', listingId: '8', bookCode: 'MM-000101', title: 'Ocean', weightG: 1, priceMinVnd: 1, priceMaxVnd: 1, stock: 2, publication: 'PUBLISHED', version: 1, coverUrl: null, salePriceVnd: null, flashSaleCampaignId: null, reservedQuantity: 0, totalStock: 2, exact: false }], page: 0, size: 20, totalElements: 1, totalPages: 1 }));
    const { c, api } = setup();
    (TestBed.inject(OrderApi).catalog as unknown) = catalog;
    c.query.set('MM-000101');
    c.enter();
    expect(c.books().map((b) => b.bookCopyId)).toEqual(['8']);
    expect(api.books).toHaveBeenCalledWith(['8'], null);
  });

  it('offers Lưu và chuyển về Ẩn for a retired combo and saves HIDDEN', () => {
    const { c, el, fixture, api } = setup({ id: '7', api: { detail: vi.fn(() => of(detail({ status: 'RETIRED' }))) } });
    fixture.detectChanges();
    const labels = Array.from(el.querySelectorAll('.combo-footer button')).map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Lưu', 'Lưu và chuyển về Ẩn']);
    c.save('HIDDEN');
    expect(api.update).toHaveBeenCalledWith('7', expect.objectContaining({ status: 'HIDDEN' }));
  });

  it('allows 300 characters in the name', () => {
    const { el } = setup();
    expect(el.querySelector('input[name="name"]')?.getAttribute('maxlength')).toBe('300');
  });

  it('warns on tab close only with unsaved changes', () => {
    const { c } = setup();
    const clean = new Event('beforeunload', { cancelable: true });
    c.beforeUnload(clean as BeforeUnloadEvent);
    expect(clean.defaultPrevented).toBe(false);
    c.touch();
    const dirty = new Event('beforeunload', { cancelable: true });
    c.beforeUnload(dirty as BeforeUnloadEvent);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it('asks before leaving with unsaved changes', async () => {
    const { c } = setup();
    expect(c.canLeave()).toBe(true);
    c.name.set('x');
    c.touch();
    const confirm = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    expect(await c.canLeave()).toBe(false);
    expect(confirm).toHaveBeenCalled();
  });

  it('shows 400 field errors under the matching cards', () => {
    const create = vi.fn(() => throwError(() => ({ status: 400, error: { error: 'validation_error', fieldErrors: {
      priceVnd: ['Nhập giá combo'], mediaIds: ['Cần ít nhất 1 ảnh'] } } })));
    const { c, fixture, el } = setup({ api: { create } });
    c.name.set('Combo');
    c.save('PUBLISHED');
    fixture.detectChanges();
    const priceCard = Array.from(el.querySelectorAll('section.admin-card')).find((x) => x.querySelector('input[name="price"]'));
    const infoCard = Array.from(el.querySelectorAll('section.admin-card')).find((x) => x.querySelector('input[name="name"]'));
    expect(priceCard?.textContent).toContain('Nhập giá combo');
    expect(infoCard?.textContent).not.toContain('Nhập giá combo');
    const imagesCol = el.querySelector('app-combo-images')?.parentElement;
    expect(imagesCol?.textContent).toContain('Cần ít nhất 1 ảnh');
    expect(priceCard?.textContent).not.toContain('Cần ít nhất 1 ảnh');
    expect(el.querySelector('p.error')?.textContent).toContain('Kiểm tra các mục');
  });

  it('blocks Save and says why while an image has failed', () => {
    const { c, fixture, el, api } = setup();
    const images = fixture.debugElement.query((d) => d.componentInstance instanceof ComboImages).componentInstance as ComboImages;
    images.rows.set([{ key: 'k', id: null, preview: '', pending: false, progress: 0, error: 'lỗi', attempt: 0 }]);
    fixture.detectChanges();
    expect(c.canSave()).toBe(false);
    c.name.set('x');
    c.save('HIDDEN');
    expect(api.create).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Có ảnh chưa tải được');
  });

  it('prints the percent with one decimal in Vietnamese format', () => {
    const { c } = setup();
    expect(c.percent(12.5)).toBe('12,5%');
    expect(c.percent(25)).toBe('25,0%');
  });
  it('queues Enter typed before the results arrive and reads the code from the box', () => {
    const answer = new Subject<ReturnType<typeof page>>();
    const { c, el, fixture } = setup();
    (TestBed.inject(OrderApi).catalog as unknown) = vi.fn(() => answer);
    const input = el.querySelector<HTMLInputElement>('input[name="finder"]')!;
    // The box is ahead of the model while a word is still being composed.
    input.value = 'mm101';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    expect(c.books()).toEqual([]);
    answer.next(page([candidate('8', 'MM-000101'), candidate('9', 'MM-001010')]));
    fixture.detectChanges();
    expect(c.books().map((b) => b.bookCopyId)).toEqual(['8']);
    expect(c.query()).toBe('');
  });

  it('says not found when a queued code has no exact match', () => {
    const { c } = setup();
    (TestBed.inject(OrderApi).catalog as unknown) = vi.fn(() => of(page([candidate('9', 'MM-001010')])));
    c.enter('MM-000101');
    expect(c.books()).toEqual([]);
    expect(c.notice()).toBe('Không tìm thấy sách phù hợp.');
  });

  it('drops a queued Enter once the text changes', () => {
    const answer = new Subject<ReturnType<typeof page>>();
    const { c } = setup();
    (TestBed.inject(OrderApi).catalog as unknown) = vi.fn(() => answer);
    c.enter('MM-000101');
    c.onQuery('MM-0001012');
    answer.next(page([candidate('8', 'MM-000101')]));
    expect(c.books()).toEqual([]);
  });

  it('wires the book finder as a combobox that owns its listbox', () => {
    const { c, el, fixture } = setup();
    const input = el.querySelector<HTMLInputElement>('input[name="finder"]')!;
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-controls')).toBeNull();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    c.results.set([candidate('8', 'MM-000101'), candidate('9', 'MM-000102')]);
    fixture.detectChanges();
    expect(input.getAttribute('aria-controls')).toBe('combo-book-results');
    const list = el.querySelector('#combo-book-results')!;
    expect(list.getAttribute('role')).toBe('listbox');
    const options = Array.from(list.children);
    expect(options.map((o) => o.getAttribute('role'))).toEqual(['option', 'option']);
    expect(list.querySelector('button')).toBeNull();
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    fixture.detectChanges();
    expect(input.getAttribute('aria-activedescendant')).toBe('combo-book-1');
    expect(options[1].getAttribute('aria-selected')).toBe('true');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    expect(c.books().map((b) => b.bookCopyId)).toEqual(['9']);
  });

  it('clears the error of a field once that field changes', () => {
    const create = vi.fn(() => throwError(() => ({ status: 400, error: { error: 'validation_error', fieldErrors: {
      name: ['Tên quá dài'], priceVnd: ['Nhập giá combo'], topicIds: ['Chủ đề không còn'] } } })));
    const { c, fixture, el } = setup({ api: { create } });
    c.name.set('Combo');
    c.save('HIDDEN');
    c.setPrice(120000);
    expect(c.fe('priceVnd')).toEqual([]);
    expect(c.fe('name')).toEqual(['Tên quá dài']);
    fixture.detectChanges();
    const name = el.querySelector<HTMLInputElement>('input[name="name"]')!;
    name.value = 'Combo mới';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(c.fe('name')).toEqual([]);
    expect(c.fe('topicIds')).toEqual(['Chủ đề không còn']);
    c.toggle(c.topicIds, '2');
    expect(c.fe('topicIds')).toEqual([]);
  });
});
