import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { vi, afterEach } from 'vitest';
import { CustomerForm } from './customer-form';
import { CustomerApi } from '../customer-api';
import { AuthService, CurrentAdmin } from '../../../../core/auth/auth.service';
import { CustomerDetail, CustomerMutation, SocialDuplicates, SocialKey } from '../customer-models';
import { Confirm } from '../../../../shared/confirm/confirm';
const detail: CustomerDetail = {
  id: '1',
  customerCode: 'KH-000001',
  fullName: 'Lan',
  phone: null,
  defaultAddress: null,
  zaloName: null,
  tiktokId: null,
  threadsId: null,
  facebookName: null,
  instagramId: null,
  note: null,
  status: 'ACTIVE',
  version: 0,
  createdBy: '1',
  createdAt: '2026-11-12T00:00:00Z',
  updatedAt: '2026-11-12T00:00:00Z',
};
describe('CustomerForm', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  function setup() {
    const user = signal<CurrentAdmin | null>({ id: 1, email: 'owner@test', role: 'OWNER' }),
      epoch = signal(0),
      pending = new Subject<CustomerDetail>();
    const api = {
      create: vi.fn((_body: CustomerMutation) => pending),
      update: vi.fn(() => pending),
      detail: vi.fn(() => of(detail)),
      duplicates: vi.fn(() =>
        of({ items: [], totalElements: 0, page: 0, size: 20, totalPages: 0 }),
      ),
      socialDuplicates: vi.fn((_values: any, _excludeId?: string): Observable<SocialDuplicates[]> => of([])),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CustomerApi, useValue: api },
        { provide: AuthService, useValue: { user, epoch } },
      ],
    });
    const f = TestBed.createComponent(CustomerForm);
    f.detectChanges();
    return { f, c: f.componentInstance, api, user, epoch, pending };
  }
  it('renders approved fields and only saves once while pending', () => {
    const { f, c, api, pending } = setup();
    c.open();
    f.detectChanges();
    const text = f.nativeElement.textContent;
    for (const label of ['Tên Zalo', 'Tên TikTok', 'Tên Threads', 'Tên Facebook', 'Tên Instagram'])
      expect(text).toContain(label);
    c.form.controls.fullName.setValue('Lan');
    c.form.markAsDirty();
    const saved = vi.fn();
    c.saved.subscribe(saved);
    c.save();
    c.save();
    expect(api.create).toHaveBeenCalledTimes(1);
    pending.next(detail);
    expect(saved).toHaveBeenCalledTimes(1);
    expect(c.visible()).toBe(false);
  });
  it('protects dirty dismissal and retains input on network and stale errors', async () => {
    const { c, api } = setup();
    c.open(detail);
    c.form.controls.fullName.setValue('Changed');
    c.form.markAsDirty();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    expect(await c.requestClose()).toBe(false);
    expect(c.visible()).toBe(true);
    api.update.mockReturnValue(
      throwError(() => ({
        status: 409,
        error: { error: 'version_conflict', currentVersion: 1 },
      })) as any,
    );
    c.save();
    expect(c.form.controls.fullName.value).toBe('Changed');
    expect(c.conflict()).toBe(true);
    api.update.mockReturnValue(throwError(() => ({ status: 0 })) as any);
    c.save();
    expect(c.form.controls.fullName.value).toBe('Changed');
    expect(c.error()).toContain('kiểm tra danh sách');
  });
  it('comes back when a second Escape closes it by force with unsaved changes', async () => {
    const { f, c, pending } = setup();
    c.open();
    f.detectChanges();
    const dialog = f.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const force = () => { dialog.removeAttribute('open'); dialog.dispatchEvent(new Event('close')); };
    c.form.controls.fullName.setValue('Lan');
    c.form.markAsDirty();
    force();
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(c.form.controls.fullName.value).toBe('Lan');
    c.save();
    force();
    expect(dialog.hasAttribute('open')).toBe(true);
    pending.next(detail);
    force();
    expect(dialog.hasAttribute('open')).toBe(false);
    const cancelled = vi.fn();
    c.cancelled.subscribe(cancelled);
    c.open();
    force(); // nothing typed: closed is closed
    await f.whenStable();
    expect(c.visible()).toBe(false);
    expect(cancelled).toHaveBeenCalledTimes(1);
  });
  it('binds duplicate confirmation to current phone and ignores old duplicate results', async () => {
    vi.useFakeTimers();
    const { c, api } = setup();
    const old = new Subject<any>();
    api.duplicates.mockReturnValue(old as any);
    c.open();
    c.form.controls.fullName.setValue('Lan');
    c.form.controls.phone.setValue('0987123456');
    await vi.advanceTimersByTimeAsync(310);
    c.form.controls.phone.setValue('0901234567');
    old.next({
      items: [
        {
          id: '2',
          customerCode: 'KH-000002',
          fullName: 'Other',
          phone: '0987123456',
          status: 'ACTIVE',
        },
      ],
      totalElements: 1,
      page: 0,
      size: 20,
      totalPages: 1,
    });
    expect(c.duplicates()?.totalElements || 0).toBe(0);
    c.confirmedPhone.set('0901234567');
    c.form.controls.phone.setValue('0987123456');
    expect(c.confirmedPhone()).toBeNull();
    c.save();
    expect(api.create.mock.calls[0][0]).not.toHaveProperty('confirmedPhone');
  });
  it('does not show duplicate results from a previously closed editor', async () => {
    vi.useFakeTimers();
    const { c, api } = setup();
    const old = new Subject<any>();
    api.duplicates.mockReturnValue(old as any);
    c.open();
    c.form.controls.phone.setValue('0987123456');
    await vi.advanceTimersByTimeAsync(310);
    c.requestClose();
    c.open();
    old.next({
      items: [
        {
          id: '2',
          customerCode: 'KH-000002',
          fullName: 'Old',
          phone: '0987123456',
          status: 'ACTIVE',
        },
      ],
      totalElements: 1,
      page: 0,
      size: 20,
      totalPages: 1,
    });
    expect(c.duplicates()?.totalElements || 0).toBe(0);
  });
  it('clears private state and blocks mutation after session or role changes', () => {
    const { f, c, user, epoch, api } = setup();
    c.open(detail);
    c.form.controls.note.setValue('Private');
    user.set(null);
    epoch.set(1);
    f.detectChanges();
    expect(c.visible()).toBe(false);
    expect(c.form.controls.note.value).toBe('');
    c.save();
    expect(api.update).not.toHaveBeenCalled();
    user.set({ id: 2, email: 'staff@test', role: 'STAFF' });
    f.detectChanges();
    c.open(detail);
    c.save();
    expect(api.create).not.toHaveBeenCalled();
    expect(api.update).not.toHaveBeenCalled();
  });
  it('makes exactly one discard decision for a real duplicate-link click', async () => {
    const { f, c } = setup();
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const byUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    c.open();
    c.form.controls.fullName.setValue('Dirty');
    c.form.markAsDirty();
    c.duplicates.set({
      items: [
        {
          id: '2',
          customerCode: 'KH-000002',
          fullName: 'Other',
          phone: '0987123456',
          status: 'ACTIVE',
        },
      ],
      page: 0,
      size: 20,
      totalPages: 1,
      totalElements: 1,
    });
    f.detectChanges();
    const confirm = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    const link = f.nativeElement.querySelector('#customer-duplicates a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/admin/customers/2');
    link.click();
    await f.whenStable();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(nav).not.toHaveBeenCalled();
    expect(byUrl).not.toHaveBeenCalled();
    expect(c.visible()).toBe(true);
    confirm.mockResolvedValue(true);
    link.click();
    await f.whenStable();
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(nav).toHaveBeenCalledWith(['/admin/customers', '2']);
    expect(c.visible()).toBe(false);
  });
  describe('accounts already used by another customer', () => {
    const other = { id: '2', customerCode: 'KH-000002', fullName: 'Hoa', phone: '0901234567', status: 'ACTIVE' as const };
    const used = (field: SocialKey, totalElements = 1): SocialDuplicates => ({ field, totalElements, items: [other] });
    const block = (f: any) => f.nativeElement.querySelector('#customer-social-duplicates') as HTMLElement;
    const button = (el: Element) => [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Vẫn'))!;
    async function typed(found: SocialDuplicates[], values: Partial<Record<SocialKey, string>>, saved: CustomerDetail | null = null) {
      vi.useFakeTimers();
      const t = setup();
      t.api.socialDuplicates.mockReturnValue(of(found));
      t.c.open(saved);
      t.c.form.patchValue({ fullName: 'Lan', ...values });
      await vi.advanceTimersByTimeAsync(310);
      t.f.changeDetectorRef.markForCheck();
      t.f.detectChanges();
      return t;
    }
    it('looks up every filled account once and names the channel and the record in use', async () => {
      const { f, api } = await typed([used('tiktokId', 3)], { tiktokId: ' @lan ', facebookName: 'Lan Nguyễn' });
      expect(api.socialDuplicates).toHaveBeenCalledOnce();
      expect(api.socialDuplicates).toHaveBeenCalledWith({ tiktokId: '@lan', facebookName: 'Lan Nguyễn' }, undefined);
      const text = block(f).textContent!.replace(/\s+/g, ' ');
      expect(text).toContain('Tên TikTok đã có trong 3 hồ sơ');
      expect(text).toContain('Hoa (KH-000002)');
      expect(text).toContain('0901234567');
      expect(text).toContain('và 2 hồ sơ khác');
      expect(text).not.toContain('Facebook');
    });
    it('does not look up links, too long names or an account the customer already has', async () => {
      const { api } = await typed([], { tiktokId: 'https://tiktok.com/@lan', instagramId: 'x'.repeat(101), threadsId: 'LAN.thr' }, { ...detail, threadsId: '@lan.thr' });
      expect(api.socialDuplicates).not.toHaveBeenCalled();
    });
    it('refuses to save until confirmed, then confirms the phone and every account shown at once', async () => {
      const { f, c, api } = await typed([used('tiktokId'), used('zaloName')], { tiktokId: 'lan', zaloName: 'Lan Zalo' });
      c.form.controls.phone.setValue('0987123456');
      c.duplicates.set({ items: [other], page: 0, size: 20, totalPages: 1, totalElements: 1 });
      c.save();
      expect(api.create).not.toHaveBeenCalled();
      expect(c.error()).toContain('xác nhận');
      button(block(f)).click();
      expect(api.create).toHaveBeenCalledOnce();
      expect(api.create.mock.calls[0][0]).toMatchObject({
        confirmDuplicatePhone: true,
        confirmedPhone: '0987123456',
        confirmedSocial: { tiktokId: 'lan', zaloName: 'Lan Zalo' },
      });
    });
    it('never confirms a phone whose duplicate is not on screen', async () => {
      const { f, c, api } = await typed([used('tiktokId')], { tiktokId: 'lan' });
      c.form.controls.phone.setValue('0987123456');
      button(block(f)).click();
      expect(api.create.mock.calls[0][0]).not.toHaveProperty('confirmDuplicatePhone');
    });
    it('checks a changed account again and keeps the others', async () => {
      const { f, c, api } = await typed([used('tiktokId'), used('zaloName')], { tiktokId: 'lan', zaloName: 'Lan Zalo' });
      api.create.mockReturnValue(throwError(() => ({ status: 0 })) as any);
      button(block(f)).click();
      api.create.mockClear();
      c.form.controls.tiktokId.setValue('hoa');
      expect(c.socialDuplicates().map((d) => d.field)).toEqual(['zaloName']);
      await vi.advanceTimersByTimeAsync(310);
      expect(api.socialDuplicates).toHaveBeenCalledTimes(2);
      c.save();
      expect(api.create).not.toHaveBeenCalled(); // the new account is in use too, and was never confirmed
    });
    it('shows what the server refused and saves after one confirmation', async () => {
      const { f, c, api } = await typed([], { tiktokId: 'lan' });
      c.form.controls.phone.setValue('0987123456');
      api.create.mockReturnValueOnce(
        throwError(() => ({
          status: 409,
          error: {
            error: 'CUSTOMER_PHONE_DUPLICATE',
            duplicates: { items: [other], page: 0, size: 20, totalPages: 1, totalElements: 1 },
            socialDuplicates: [used('tiktokId')],
          },
        })) as any,
      );
      c.save();
      f.changeDetectorRef.markForCheck();
      f.detectChanges();
      expect(block(f).textContent).toContain('Tên TikTok đã có trong 1 hồ sơ');
      button(f.nativeElement.querySelector('#customer-duplicates')).click();
      expect(api.create.mock.calls[1][0]).toMatchObject({ confirmedPhone: '0987123456', confirmedSocial: { tiktokId: 'lan' } });
    });
    it('offers a retry when the lookup fails and still lets the customer be saved', async () => {
      vi.useFakeTimers();
      const { f, c, api } = setup();
      api.socialDuplicates.mockReturnValue(throwError(() => ({ status: 500 })));
      c.open();
      c.form.patchValue({ fullName: 'Lan', tiktokId: 'lan' });
      await vi.advanceTimersByTimeAsync(310);
      f.changeDetectorRef.markForCheck();
      f.detectChanges();
      expect(block(f).textContent).toContain('Chưa kiểm tra được tên tài khoản');
      api.socialDuplicates.mockReturnValue(of([used('tiktokId')]));
      (block(f).querySelector('button') as HTMLButtonElement).click();
      await vi.advanceTimersByTimeAsync(310);
      expect(c.socialDuplicates().length).toBe(1);
    });
    it('forgets everything when the form is closed', async () => {
      const { c, api } = await typed([used('tiktokId')], { tiktokId: 'lan' });
      c.requestClose();
      c.open();
      await vi.advanceTimersByTimeAsync(310);
      expect(c.socialDuplicates()).toEqual([]);
      expect(api.socialDuplicates).toHaveBeenCalledOnce();
    });
  });
});
