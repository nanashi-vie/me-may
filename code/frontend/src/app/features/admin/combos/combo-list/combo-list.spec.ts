import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ComboList } from './combo-list';
import { ComboApi } from '../combo-api';
import { ComboSummary } from '../combo-model';
import { AuthService } from '../../../../core/auth/auth.service';
import { Toast } from '../../../../shared/toast/toast';

const row = (over: Partial<ComboSummary> = {}): ComboSummary => ({
  id: '5', code: 'CB-000005', name: 'Combo biển', coverUrl: null, itemCount: 3, priceVnd: 350000,
  status: 'PUBLISHED', inStock: true, blockers: [], sold: false, version: 2, createdAt: '2026-12-18T00:00:00Z', ...over,
});

describe('ComboList', () => {
  function setup(items: ComboSummary[], role = 'OWNER') {
    const list = vi.fn(() => of({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 }));
    const setStatus = vi.fn(() => of({}));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ComboApi, useValue: { list, setStatus } },
        { provide: AuthService, useValue: { user: () => ({ role }), epoch: () => 0 } },
        Toast,
      ],
    });
    const fixture = TestBed.createComponent(ComboList);
    fixture.detectChanges();
    return { fixture, list, setStatus, el: fixture.nativeElement as HTMLElement };
  }

  it('shows blocking codes for a combo that ran out', () => {
    const { el } = setup([row({ inStock: false, blockers: [{ bookCode: 'MM-000101', title: 'A', reason: 'OUT_OF_STOCK' }] })]);
    expect(el.textContent).toContain('Hết: MM-000101');
  });

  it('shows Còn đủ and sold state', () => {
    const { el } = setup([row({ sold: true })]);
    expect(el.textContent).toContain('Còn đủ');
    expect(el.querySelector('tbody')?.textContent).toContain('Có');
  });

  it('hides write actions from STAFF', () => {
    const { el } = setup([row()], 'STAFF');
    expect(Array.from(el.querySelectorAll('tbody button')).length).toBe(0);
    expect(el.textContent).not.toContain('Tạo combo');
    expect(el.textContent).toContain('Xem');
  });

  it('duplicates through the source query', () => {
    const { fixture } = setup([row()]);
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.componentInstance.duplicate(row());
    expect(nav).toHaveBeenCalledWith(['/admin/combo/moi'], { queryParams: { nguon: '5' } });
  });

  it('toggles publish status with the row version', () => {
    const { fixture, setStatus } = setup([row()]);
    fixture.componentInstance.toggle(row());
    expect(setStatus).toHaveBeenCalledWith('5', 2, 'HIDDEN');
  });
  it('offers Chuyển về Ẩn on a retired row to the OWNER only', () => {
    const owner = setup([row({ status: 'RETIRED' })]);
    const btn = Array.from(owner.el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Chuyển về Ẩn');
    expect(btn).toBeTruthy();
    btn!.click();
    expect(owner.setStatus).toHaveBeenCalledWith('5', 2, 'HIDDEN');
    TestBed.resetTestingModule();
    const staff = setup([row({ status: 'RETIRED' })], 'STAFF');
    expect(staff.el.textContent).not.toContain('Chuyển về Ẩn');
  });
});
