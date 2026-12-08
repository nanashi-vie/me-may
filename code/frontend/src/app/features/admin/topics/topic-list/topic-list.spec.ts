import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/auth/auth.service';
import { BookApi } from '../../books/book-api';
import { TopicApi, TopicDto } from '../topic-api';
import { parseBookCodes, slugifyVietnamese, TopicList } from './topic-list';

function sampleTopic(overrides: Partial<TopicDto> = {}): TopicDto {
  return {
    id: '1',
    name: 'Thể thao',
    slug: 'the-thao',
    description: 'Sách vận động',
    coverBookCopyId: '10',
    coverBookCode: 'MM-000010',
    coverBookTitle: 'Soccer',
    coverUrl: '/api/v1/admin/books/10/media/FRONT/content',
    sortOrder: 0,
    active: true,
    featuredOnHome: true,
    bookCount: 4,
    publishedBookCount: 3,
    version: 2,
    createdAt: '2026-12-08T00:00:00Z',
    updatedAt: '2026-12-08T00:00:00Z',
    ...overrides,
  };
}

describe('TopicList', () => {
  it('slugifies Vietnamese names and parses deduplicated uppercase book codes', () => {
    expect(slugifyVietnamese('Phương tiện & Đời sống!')).toBe('phuong-tien-doi-song');
    expect(parseBookCodes('mm-000001, MM-000002; mm-000001\nMM-000003')).toEqual([
      'MM-000001',
      'MM-000002',
      'MM-000003',
    ]);
  });

  it('allows OWNER to create, delete with book-preserving warning, and batch assign/remove books', () => {
    const t = sampleTopic();
    const list = vi.fn(() => of([t]));
    const create = vi.fn(() => of(sampleTopic({ id: '2', name: 'Công chúa', slug: 'cong-chua' })));
    const del = vi.fn(() => of(undefined));
    const batchBooks = vi.fn(() =>
      of({
        action: 'ADD' as const,
        requestedCount: 2,
        matchedCount: 1,
        updatedCount: 1,
        notFoundCodes: ['MM-999999'],
        trashedCodes: [],
      }),
    );

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { user: () => ({ role: 'OWNER' }) } },
        { provide: TopicApi, useValue: { list, refresh: list, create, update: vi.fn(), delete: del, batchBooks } },
        { provide: BookApi, useValue: { list: vi.fn(() => of({ items: [] })) } },
      ],
    });

    const f = TestBed.createComponent(TopicList);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;

    // Auto-slug on create
    f.componentInstance.form.controls.name.setValue('Động vật');
    f.componentInstance.onNameInput();
    expect(f.componentInstance.form.controls.slug.value).toBe('dong-vat');
    f.componentInstance.save();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Động vật', slug: 'dong-vat', active: true, featuredOnHome: false }),
    );

    // Delete dialog shows book count and deletes topic on confirm
    const dialog = el.querySelector<HTMLDialogElement>('dialog.confirm-dialog')!;
    dialog.showModal = vi.fn();
    dialog.close = vi.fn();
    el.querySelector<HTMLButtonElement>('.topic-item button.danger')!.click();
    f.detectChanges();
    expect(dialog.textContent).toContain('Thể thao');
    expect(dialog.textContent).toContain('4');
    expect(dialog.textContent).toContain('không xóa sách');
    dialog.querySelector<HTMLButtonElement>('button.danger')!.click();
    f.detectChanges();
    expect(del).toHaveBeenCalledWith('1');

    // Batch panel
    f.componentInstance.openBatch(t);
    f.componentInstance.batchRawCodes.set('mm-000010, MM-999999');
    f.componentInstance.submitBatch();
    f.detectChanges();
    expect(batchBooks).toHaveBeenCalledWith('1', { action: 'ADD', codes: ['MM-000010', 'MM-999999'] });
    expect(el.querySelector('.batch-result')?.textContent).toContain('MM-999999');
  });

  it('keeps STAFF in read-only mode without create, edit, delete, or batch controls', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { user: () => ({ role: 'STAFF' }) } },
        { provide: TopicApi, useValue: { list: () => of([sampleTopic()]), refresh: () => of([]) } },
        { provide: BookApi, useValue: { list: () => of({ items: [] }) } },
      ],
    });

    const f = TestBed.createComponent(TopicList);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.topic-item')?.textContent).toContain('Thể thao');
    expect(el.querySelector('.topic-form-card')).toBeNull();
    expect(el.querySelector('.item-actions')).toBeNull();
  });
});
