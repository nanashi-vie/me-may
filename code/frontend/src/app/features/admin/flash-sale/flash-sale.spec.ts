import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FlashSaleEditor } from './flash-sale';
import { BookInfo, CampaignDetail, CampaignSummary, FlashSaleApi } from './flash-sale-api';
import { AuthService } from '../../../core/auth/auth.service';
import { Confirm, discard } from '../../../shared/confirm/confirm';

const book = (code: string, over: Partial<BookInfo> = {}): BookInfo => ({
  bookCopyId: 'copy-' + code, bookCode: code, title: 'Sách ' + code, coverUrl: null, weightG: 450,
  priceMinVnd: 50000, priceMaxVnd: 60000, publication: 'PUBLISHED', availability: 'AVAILABLE', ...over,
});
const summary = (id: number, state: CampaignSummary['state'], over: Partial<CampaignSummary> = {}): CampaignSummary => ({
  id, name: 'Đợt ' + id, state, bookCount: 1, pricePerKgVnd: null, version: 2,
  ...(state === 'RUNNING'
    ? { startsAt: '2026-12-01T01:00:00Z', endsAt: '2099-01-01T00:00:00Z' }
    : state === 'UPCOMING'
      ? { startsAt: '2099-02-01T01:00:00Z', endsAt: '2099-02-02T01:00:00Z' }
      : { startsAt: '2020-01-01T01:00:00Z', endsAt: '2020-01-02T01:00:00Z' }),
  ...over,
});
const detail = (s: CampaignSummary, books: BookInfo[] = [book('MM-000001')]): CampaignDetail => ({
  summary: s, items: books.map(b => ({ book: b, salePriceVnd: 30000, priceOverridden: true })),
});

async function settle(f: ComponentFixture<FlashSaleEditor>) {
  for (let i = 0; i < 4; i++) {
    await f.whenStable();
    f.detectChanges();
  }
}

async function setup(details: CampaignDetail[], dot?: number) {
  const byId = new Map(details.map(d => [d.summary.id, d]));
  const api = {
    list: vi.fn(async () => details.map(d => d.summary)),
    get: vi.fn(async (id: number) => structuredClone(byId.get(id)!)),
    create: vi.fn(), update: vi.fn(), end: vi.fn(), remove: vi.fn(), books: vi.fn(),
  };
  TestBed.configureTestingModule({
    imports: [FlashSaleEditor],
    providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: FlashSaleApi, useValue: api },
      { provide: AuthService, useValue: {
        user: signal({ role: 'OWNER' }), epoch: signal(0),
        csrf: () => TestBed.inject(HttpClient).get('/api/v1/auth/csrf'), invalidateSession: () => {},
      } },
    ],
  });
  if (dot) await TestBed.inject(Router).navigateByUrl('/?dot=' + dot);
  const f = TestBed.createComponent(FlashSaleEditor);
  f.detectChanges();
  await settle(f);
  return { f, api, el: f.nativeElement as HTMLElement, c: f.componentInstance };
}

const buttonByText = (el: HTMLElement, text: string) =>
  [...el.querySelectorAll('button')].find(b => b.textContent!.trim() === text);
const input = (el: HTMLElement, name: string) =>
  el.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLTextAreaElement;
function type(el: HTMLElement, name: string, value: string) {
  const target = input(el, name);
  target.value = value;
  target.dispatchEvent(new Event('input'));
}
const cards = (el: HTMLElement) =>
  [...el.querySelectorAll('.campaign-strip [role="listitem"] button.campaign-card')] as HTMLButtonElement[];

afterEach(() => vi.restoreAllMocks());

describe('Flash Sale campaign screen', () => {
  it('ordersCardsAndOpensRunningCampaign', async () => {
    const { el, api } = await setup([
      detail(summary(3, 'ENDED')), detail(summary(2, 'UPCOMING')), detail(summary(1, 'RUNNING')),
    ]);
    const list = cards(el);
    expect(list[0].textContent).toContain('+ Tạo đợt mới');
    expect(list.slice(1).map(c => c.querySelector('.state')!.textContent!.trim()))
      .toEqual(['Đang chạy', 'Sắp diễn ra', 'Đã kết thúc']);
    expect(list[1].getAttribute('aria-pressed')).toBe('true');
    expect(list[2].getAttribute('aria-pressed')).toBe('false');
    expect(api.get).toHaveBeenCalledWith(1);
    expect(TestBed.inject(Router).url).toBe('/?dot=1');
    expect((input(el, 'name') as HTMLInputElement).value).toBe('Đợt 1');
  });

  it('opens the campaign named in the URL', async () => {
    const { api } = await setup([detail(summary(1, 'RUNNING')), detail(summary(2, 'UPCOMING'))], 2);
    expect(api.get).toHaveBeenCalledWith(2);
    expect(api.get).not.toHaveBeenCalledWith(1);
  });

  it('asksBeforeSwitchingWithUnsavedChanges', async () => {
    const { f, el, api, c } = await setup([detail(summary(1, 'RUNNING')), detail(summary(2, 'UPCOMING'))]);
    type(el, 'name', 'Tên mới');
    f.detectChanges();
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    cards(el)[2].click();
    await settle(f);
    expect(ask).toHaveBeenCalledWith(discard('Đợt sale đang sửa chưa được lưu.'));
    expect(api.get).not.toHaveBeenCalledWith(2);
    expect(cards(el)[1].getAttribute('aria-pressed')).toBe('true');
    expect((input(el, 'name') as HTMLInputElement).value).toBe('Tên mới');
    expect(await c.canLeave()).toBe(false);
    ask.mockResolvedValue(true);
    cards(el)[2].click();
    await settle(f);
    expect(api.get).toHaveBeenCalledWith(2);
    expect(cards(el)[2].getAttribute('aria-pressed')).toBe('true');
    expect(TestBed.inject(Router).url).toBe('/?dot=2');
  });

  it('pastingCodesAddsRowsAndReportsMissing', async () => {
    const { f, el, api } = await setup([detail(summary(2, 'UPCOMING'))]);
    api.books.mockResolvedValue({ books: [book('MM-000002')], notFound: ['MM-999999'] });
    type(el, 'codes', 'MM-000002, mm-999999\nMM-000001');
    f.detectChanges();
    buttonByText(el, 'Thêm')!.click();
    await settle(f);
    expect(api.books).toHaveBeenCalledWith(['MM-000002', 'MM-999999']);
    expect(el.textContent).toContain('Đã thêm 1 cuốn; không tìm thấy: MM-999999; đã có trong đợt: MM-000001');
    expect(el.querySelectorAll('tbody tr').length).toBe(2);
    expect(el.textContent).toContain('2/200 cuốn');
  });

  it('pricePerKgFillsAndRecalculates', async () => {
    const s = summary(2, 'UPCOMING');
    const d = detail(s, [book('MM-000001'), book('MM-000002')]);
    d.items.forEach(i => (i.priceOverridden = false));
    const { f, el } = await setup([d]);
    type(el, 'pricePerKg', '80000');
    await settle(f);
    const price = (i: number) => (input(el, 'price' + i) as HTMLInputElement).value;
    expect(price(0)).toBe('36.000');
    expect(price(1)).toBe('36.000');
    type(el, 'price0', '30000');
    await settle(f);
    expect(el.querySelectorAll('tbody tr')[0].textContent).toContain('Sửa tay');
    expect(el.querySelectorAll('tbody tr')[1].textContent).not.toContain('Sửa tay');
    type(el, 'pricePerKg', '100000');
    await settle(f);
    expect(price(0)).toBe('30.000');
    expect(price(1)).toBe('45.000');
    buttonByText(el, 'Tính lại')!.click();
    await settle(f);
    expect(price(0)).toBe('45.000');
    expect(el.querySelectorAll('tbody tr')[0].textContent).not.toContain('Sửa tay');
  });

  it('runningCampaignLocksStartAndOffersEnd', async () => {
    const s = summary(1, 'RUNNING');
    const { f, el, api } = await setup([detail(s)]);
    expect((input(el, 'startsAt') as HTMLInputElement).disabled).toBe(true);
    expect((input(el, 'endsAt') as HTMLInputElement).disabled).toBe(false);
    expect(buttonByText(el, 'Kết thúc ngay')).toBeTruthy();
    expect(buttonByText(el, 'Xóa đợt')).toBeUndefined();
    expect(el.textContent).toContain('Còn ');
    api.update.mockResolvedValue(detail({ ...s, name: 'Đợt đổi tên', version: 3 }));
    type(el, 'name', 'Đợt đổi tên');
    f.detectChanges();
    buttonByText(el, 'Lưu đợt')!.click();
    await settle(f);
    expect(api.update).toHaveBeenCalledTimes(1);
    const [id, write] = api.update.mock.calls[0];
    expect(id).toBe(1);
    expect(write.startsAt).toBe('2026-12-01T01:00:00Z');
    expect(write.endsAt).toBe('2099-01-01T00:00:00.000Z');
    expect(write.version).toBe(2);
    expect(write.items).toEqual([{ bookCode: 'MM-000001', salePriceVnd: 30000, priceOverridden: true }]);
  });

  it('endsRunningCampaignAfterConfirm', async () => {
    const s = summary(1, 'RUNNING');
    const { f, el, api } = await setup([detail(s)]);
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    api.end.mockResolvedValue(detail({ ...s, state: 'ENDED', version: 3 }));
    buttonByText(el, 'Kết thúc ngay')!.click();
    await settle(f);
    expect(ask.mock.calls[0][0]).toMatchObject({ title: 'Kết thúc ngay đợt "Đợt 1"?', danger: true });
    expect(api.end).toHaveBeenCalledWith(1, 2);
    expect(buttonByText(el, 'Sao chép thành đợt mới')).toBeTruthy();
    expect(buttonByText(el, 'Lưu đợt')).toBeUndefined();
  });

  it('upcomingCampaignCanBeDeleted', async () => {
    const { f, el, api } = await setup([detail(summary(2, 'UPCOMING'))]);
    expect((input(el, 'startsAt') as HTMLInputElement).disabled).toBe(false);
    expect(buttonByText(el, 'Kết thúc ngay')).toBeUndefined();
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    api.remove.mockResolvedValue(undefined);
    buttonByText(el, 'Xóa đợt')!.click();
    await settle(f);
    expect(ask.mock.calls[0][0]).toMatchObject({ title: 'Xóa đợt "Đợt 2"?', danger: true });
    expect(api.remove).toHaveBeenCalledWith(2, 2);
    expect(cards(el).length).toBe(1);
    expect(cards(el)[0].getAttribute('aria-pressed')).toBe('true');
  });

  it('endedCampaignIsReadOnlyAndCopies', async () => {
    const { f, el, c } = await setup([detail(summary(3, 'ENDED', { pricePerKgVnd: 80000 }))], 3);
    const fields = [...el.querySelectorAll('form input, form textarea')] as HTMLInputElement[];
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.every(i => i.matches(':disabled'))).toBe(true);
    const actions = [...el.querySelectorAll('.form-actions button')].map(b => b.textContent!.trim());
    expect(actions).toEqual(['Sao chép thành đợt mới']);
    expect(el.textContent).toContain('Đã kết thúc 02/01 08:00');
    buttonByText(el, 'Sao chép thành đợt mới')!.click();
    await settle(f);
    expect((input(el, 'name') as HTMLInputElement).value).toBe('Đợt 3 (bản sao)');
    expect((input(el, 'startsAt') as HTMLInputElement).value).toBe('');
    expect((input(el, 'endsAt') as HTMLInputElement).value).toBe('');
    expect((input(el, 'pricePerKg') as HTMLInputElement).value).toBe('80.000');
    expect((input(el, 'startsAt') as HTMLInputElement).disabled).toBe(false);
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
    expect(cards(el)[0].getAttribute('aria-pressed')).toBe('true');
    expect(c.dirty()).toBe(true);
  });

  it('showsRowErrorsAndBlocksSave', async () => {
    const s = summary(2, 'UPCOMING');
    const { f, el, api } = await setup([detail(s)]);
    type(el, 'price0', '50000');
    await settle(f);
    expect(el.querySelector('tbody tr')!.textContent).toContain('Giá sale phải thấp hơn giá gốc');
    buttonByText(el, 'Lưu đợt')!.click();
    await settle(f);
    expect(api.update).not.toHaveBeenCalled();
  });

  it('attachesServerRowErrorsAndConflict', async () => {
    const s = summary(2, 'UPCOMING');
    const { f, el, api } = await setup([detail(s)]);
    const { HttpErrorResponse } = await import('@angular/common/http');
    api.update.mockRejectedValueOnce(new HttpErrorResponse({
      status: 400, error: { error: 'validation_error', fieldErrors: { 'items[0].bookCode': ['Sách đang ẩn'] } },
    }));
    buttonByText(el, 'Lưu đợt')!.click();
    await settle(f);
    expect(el.querySelector('tbody tr')!.textContent).toContain('Sách đang ẩn');
    api.update.mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error: { error: 'version_conflict' } }));
    buttonByText(el, 'Lưu đợt')!.click();
    await settle(f);
    expect(el.textContent).toContain('Dữ liệu đã thay đổi. Tải lại trước khi lưu.');
  });

  it('searchSuggestsBooksAndPicksOne', async () => {
    const { f, el, api } = await setup([detail(summary(2, 'UPCOMING'), [])]);
    const http = TestBed.inject(HttpTestingController);
    type(el, 'q', 'gấu');
    await new Promise(r => setTimeout(r, 350));
    http.expectOne(r => r.url === '/api/v1/admin/orders/catalog' && r.params.get('q') === 'gấu'
      && r.params.get('size') === '10')
      .flush({ items: [{
        id: 'copy-MM-000005', listingId: 'l5', bookCode: 'MM-000005', title: 'Gấu con', weightG: 300,
        priceMinVnd: 40000, priceMaxVnd: 40000, stock: 0, publication: 'HIDDEN', version: 0, coverUrl: null,
        salePriceVnd: null, reservedQuantity: 0, totalStock: 1, exact: false,
      }], page: 0, size: 10, totalElements: 1, totalPages: 1 });
    await settle(f);
    const suggestion = el.querySelector('.suggestions')!;
    expect(suggestion.textContent).toContain('Gấu con');
    expect(suggestion.textContent).toContain('Ẩn');
    expect(suggestion.textContent).toContain('Hết hàng');
    api.books.mockResolvedValue({ books: [book('MM-000005', { title: 'Gấu con' })], notFound: [] });
    (suggestion.querySelector('button') as HTMLButtonElement).click();
    await settle(f);
    expect(api.books).toHaveBeenCalledWith(['MM-000005']);
    const link = el.querySelector('tbody tr a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/admin/sach/copy-MM-000005');
    expect(link.target).toBe('_blank');
    http.verify();
  });
  it('keepsKgRepricingWhenFieldIsRetyped', async () => {
    const d = detail(summary(2, 'UPCOMING'), [book('MM-000001'), book('MM-000002')]);
    d.items.forEach(i => (i.priceOverridden = false));
    const { f, el } = await setup([d]);
    const price = (i: number) => (input(el, 'price' + i) as HTMLInputElement).value;
    const flagged = (i: number) => el.querySelectorAll('tbody tr')[i].textContent!.includes('Sửa tay');
    type(el, 'pricePerKg', '80000');
    await settle(f);
    expect(price(0)).toBe('36.000');
    type(el, 'price0', '30000');
    await settle(f);
    type(el, 'pricePerKg', '');
    await settle(f);
    type(el, 'pricePerKg', '100000');
    await settle(f);
    expect(price(0)).toBe('30.000');
    expect(price(1)).toBe('45.000');
    expect(flagged(0)).toBe(true);
    expect(flagged(1)).toBe(false);
    type(el, 'pricePerKg', '');
    input(el, 'pricePerKg').dispatchEvent(new Event('blur'));
    await settle(f);
    expect(price(0)).toBe('30.000');
    expect(price(1)).toBe('45.000');
    type(el, 'pricePerKg', '80000');
    await settle(f);
    expect(price(0)).toBe('30.000');
    expect(price(1)).toBe('45.000');
    expect(flagged(1)).toBe(true);
  });

  it('copyCountsAsUnsavedWhenSwitchingCards', async () => {
    const { f, el, api } = await setup([detail(summary(1, 'RUNNING')), detail(summary(2, 'UPCOMING'))]);
    buttonByText(el, 'Sao chép thành đợt mới')!.click();
    await settle(f);
    expect((input(el, 'name') as HTMLInputElement).value).toBe('Đợt 1 (bản sao)');
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    cards(el)[2].click();
    await settle(f);
    expect(ask).toHaveBeenCalledWith(discard('Đợt sale đang sửa chưa được lưu.'));
    expect(api.get).not.toHaveBeenCalledWith(2);
    expect(cards(el)[0].getAttribute('aria-pressed')).toBe('true');
  });

  it('newCardFromCopyOpensEmptyForm', async () => {
    const { f, el } = await setup([detail(summary(1, 'RUNNING'))]);
    buttonByText(el, 'Sao chép thành đợt mới')!.click();
    await settle(f);
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    cards(el)[0].click();
    await settle(f);
    expect(ask).toHaveBeenCalledWith(discard('Đợt sale đang sửa chưa được lưu.'));
    expect((input(el, 'name') as HTMLInputElement).value).toBe('');
    expect(el.querySelectorAll('tbody tr').length).toBe(0);
  });

  it('copyAsksAndUsesSavedDataWhenSourceIsDirty', async () => {
    const { f, el } = await setup([detail(summary(1, 'RUNNING'))]);
    type(el, 'name', 'Tên chưa lưu');
    f.detectChanges();
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    buttonByText(el, 'Sao chép thành đợt mới')!.click();
    await settle(f);
    expect(ask).toHaveBeenCalledWith(discard('Đợt sale đang sửa chưa được lưu.'));
    expect((input(el, 'name') as HTMLInputElement).value).toBe('Tên chưa lưu');
    ask.mockResolvedValue(true);
    buttonByText(el, 'Sao chép thành đợt mới')!.click();
    await settle(f);
    expect((input(el, 'name') as HTMLInputElement).value).toBe('Đợt 1 (bản sao)');
  });

  it('capsPastedCodesAt200', async () => {
    const { f, el, api } = await setup([detail(summary(2, 'UPCOMING'), [])]);
    const codes = Array.from({ length: 201 }, (_, i) => 'MM-' + String(i + 1).padStart(6, '0'));
    api.books.mockImplementation(async (list: string[]) => ({ books: list.map(code => book(code)), notFound: [] }));
    type(el, 'codes', codes.join('\n'));
    f.detectChanges();
    buttonByText(el, 'Thêm')!.click();
    await settle(f);
    expect(api.books).toHaveBeenCalledTimes(1);
    expect(api.books.mock.calls[0][0]).toEqual(codes.slice(0, 200));
    expect(el.textContent).toContain('Đã thêm 200 cuốn; vượt quá 200 cuốn: MM-000201');
    expect(el.textContent).toContain('200/200 cuốn');
  });

  it('missingCodesTakeNoPlaceAndLongListsAreLookedUpInParts', async () => {
    const { f, el, api } = await setup([detail(summary(2, 'UPCOMING'), [])]);
    const codes = Array.from({ length: 230 }, (_, i) => 'MM-' + String(i + 1).padStart(6, '0'));
    const known = new Set(codes.slice(20, 225));
    api.books.mockImplementation(async (list: string[]) => ({
      books: list.filter(c => known.has(c)).map(c => book(c)), notFound: list.filter(c => !known.has(c)),
    }));
    type(el, 'codes', codes.join('\n'));
    f.detectChanges();
    buttonByText(el, 'Thêm')!.click();
    await settle(f);
    expect(api.books.mock.calls.map(c => c[0].length)).toEqual([200, 30]);
    expect(el.textContent).toContain('200/200 cuốn');
    expect(el.textContent).toContain('Đã thêm 200 cuốn');
    expect(el.textContent).toContain('không tìm thấy: MM-000001, ');
    expect(el.textContent).toContain('vượt quá 200 cuốn: MM-000221, MM-000222, MM-000223, MM-000224, MM-000225');
  });

  it('addsNothingWhenOnePartOfTheLookupFails', async () => {
    const { f, el, api } = await setup([detail(summary(2, 'UPCOMING'), [])]);
    const codes = Array.from({ length: 230 }, (_, i) => 'MM-' + (i + 1));
    api.books.mockResolvedValueOnce({ books: [book('MM-1')], notFound: codes.slice(1, 200) }).mockRejectedValueOnce(new Error());
    type(el, 'codes', codes.join(' '));
    f.detectChanges();
    buttonByText(el, 'Thêm')!.click();
    await settle(f);
    expect(el.textContent).toContain('Chưa tra được mã sách. Thử lại.');
    expect(el.textContent).toContain('0/200 cuốn');
    expect(input(el, 'codes').value).toContain('MM-230');
  });

  it('addingOrRemovingABookKeepsTheErrorsOfOtherFields', async () => {
    const { f, el, api } = await setup([detail(summary(2, 'UPCOMING'), [book('MM-000001'), book('MM-000002')])]);
    const { HttpErrorResponse } = await import('@angular/common/http');
    api.update.mockRejectedValueOnce(new HttpErrorResponse({ status: 400, error: { error: 'validation_error', fieldErrors: {
      startsAt: ['Trùng thời gian với đợt A'], items: ['Chọn lại sách'], 'items[1].bookCode': ['Lỗi dòng hai'],
    } } }));
    buttonByText(el, 'Lưu đợt')!.click();
    await settle(f);
    api.books.mockResolvedValue({ books: [book('MM-000003')], notFound: [] });
    type(el, 'codes', 'MM-000003');
    f.detectChanges();
    buttonByText(el, 'Thêm')!.click();
    await settle(f);
    const row = (i: number) => el.querySelectorAll('tbody tr')[i].textContent!;
    expect(el.textContent).toContain('Trùng thời gian với đợt A');
    expect(el.textContent).not.toContain('Chọn lại sách');
    expect(row(1)).toContain('Lỗi dòng hai');
    buttonByText(el, 'Bỏ')!.click();
    await settle(f);
    expect(el.textContent).toContain('Trùng thời gian với đợt A');
    expect(row(0)).toContain('MM-000002');
    expect(row(0)).toContain('Lỗi dòng hai');
    expect(row(1)).not.toContain('Lỗi dòng hai');
    buttonByText(el, 'Bỏ')!.click();
    await settle(f);
    expect(el.textContent).not.toContain('Lỗi dòng hai');
  });

  it('reloadingANewFormKeepsItAndRefreshesTheCards', async () => {
    const list = [detail(summary(1, 'RUNNING'))];
    const { f, el, api } = await setup(list);
    buttonByText(el, 'Sao chép thành đợt mới')!.click();
    await settle(f);
    type(el, 'name', 'Đợt đang soạn');
    f.detectChanges();
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(true);
    list.push(detail(summary(2, 'UPCOMING')));
    buttonByText(el, 'Tải lại')!.click();
    await settle(f);
    expect(ask).not.toHaveBeenCalled();
    expect(cards(el).length).toBe(3);
    expect(cards(el)[0].getAttribute('aria-pressed')).toBe('true');
    expect((input(el, 'name') as HTMLInputElement).value).toBe('Đợt đang soạn');
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('reloadingAfterACampaignFailedToOpenTriesThatOneAgain', async () => {
    const { f, el, api } = await setup([detail(summary(1, 'RUNNING')), detail(summary(2, 'UPCOMING'))]);
    api.get.mockRejectedValueOnce(new Error());
    cards(el)[2].click();
    await settle(f);
    expect(el.textContent).toContain('Chưa tải được đợt này. Thử tải lại.');
    buttonByText(el, 'Tải lại')!.click();
    await settle(f);
    expect(api.get.mock.calls.map(c => c[0])).toEqual([1, 2, 2]);
    expect(cards(el)[2].getAttribute('aria-pressed')).toBe('true');
  });
});
