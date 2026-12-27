import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/auth/auth.service';
import { BookApi } from '../../books/book-api';
import { BookPage, BookSummary } from '../../books/book.models';
import { TopicApi, TopicDto } from '../topic-api';
import { parseBookCodes, slugifyVietnamese, TopicList } from './topic-list';
import { Confirm } from '../../../../shared/confirm/confirm';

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
    visibleOnHome: true,
    bookCount: 4,
    publishedBookCount: 3,
    version: 2,
    createdAt: '2026-12-08T00:00:00Z',
    updatedAt: '2026-12-08T00:00:00Z',
    ...overrides,
  };
}

function sampleBook(overrides: Partial<BookSummary> = {}): BookSummary {
  return {
    id: '10',
    bookCode: 'MM-000010',
    title: 'Soccer Stars',
    priceMinVnd: 55000,
    priceMaxVnd: 65000,
    publication: 'PUBLISHED',
    availability: 'AVAILABLE',
    totalStock: 2,
    publishedAt: '2026-12-08T00:00:00Z',
    version: 1,
    updatedAt: '2026-12-08T00:00:00Z',
    frontContentPath: '/api/v1/admin/books/10/media/FRONT/content',
    ...overrides,
  };
}

function stubDialogs(root: HTMLElement) {
  root.querySelectorAll<HTMLDialogElement>('dialog').forEach((d) => {
    d.showModal = vi.fn(() => d.setAttribute('open', ''));
    d.close = vi.fn(() => d.removeAttribute('open'));
  });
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

  it('uses modal create/edit without sortOrder, previews active strip, and saves drag/nudge order', () => {
    const t1 = sampleTopic({ id: '1', name: 'Thể thao', slug: 'the-thao', visibleOnHome: true });
    const t2 = sampleTopic({
      id: '2',
      name: 'Công chúa',
      slug: 'cong-chua',
      coverUrl: null,
      coverBookCode: null,
      visibleOnHome: false,
      sortOrder: 1,
    });
    const tHidden = sampleTopic({
      id: '3',
      name: 'Chủ đề ẩn',
      slug: 'chu-de-an',
      active: false,
      visibleOnHome: false,
      sortOrder: 2,
    });
    let current = [t1, t2, tHidden];
    const list = vi.fn(() => of(current));
    const create = vi.fn(() => of(sampleTopic({ id: '4', name: 'Động vật', slug: 'dong-vat' })));
    const reorder = vi.fn(() => {
      current = [t2, t1, tHidden];
      return of(current);
    });
    const del = vi.fn(() => of(undefined));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { user: () => ({ role: 'OWNER' }) } },
        {
          provide: TopicApi,
          useValue: {
            list,
            refresh: list,
            create,
            update: vi.fn(),
            delete: del,
            reorder,
            batchBooks: vi.fn(),
          },
        },
        { provide: BookApi, useValue: { list: vi.fn(() => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })) } },
      ],
    });

    const f = TestBed.createComponent(TopicList);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    stubDialogs(el);

    // No static right-side form card, no sortOrder input or "Thứ tự" text in rows
    expect(el.querySelector('.topic-form-card')).toBeNull();
    expect(el.querySelector('[formControlName="sortOrder"]')).toBeNull();
    expect(el.querySelector('.topic-item small')?.textContent).not.toContain('Thứ tự');

    // Preview strip renders only active topics & marks missing cover as "Chưa lên Home"
    const tiles = el.querySelectorAll('.preview-tile');
    expect(tiles.length).toBe(2);
    expect(tiles[0].textContent).toContain('Thể thao');
    expect(tiles[0].textContent).not.toContain('Chưa lên Home');
    expect(tiles[1].textContent).toContain('Công chúa');
    expect(tiles[1].textContent).toContain('Chưa lên Home');

    // Reorder via nudge button -> shows Lưu thứ tự / Hủy -> Hủy resets -> reorder again & Save calls reorder()
    tiles[1].querySelector<HTMLButtonElement>('.nudge-btn')!.click();
    f.detectChanges();
    expect(el.querySelector('.reorder-actions')?.textContent).toContain('Chưa lưu thứ tự');
    el.querySelector<HTMLButtonElement>('.reorder-actions button.secondary')!.click();
    f.detectChanges();
    expect(el.querySelector('.reorder-actions')).toBeNull();

    el.querySelectorAll('.preview-tile')[1].querySelector<HTMLButtonElement>('.nudge-btn')!.click();
    f.detectChanges();
    el.querySelector<HTMLButtonElement>('.btn-save-order')!.click();
    f.detectChanges();
    expect(reorder).toHaveBeenCalledWith(['2', '1']);
    expect(el.querySelector('.reorder-actions')).toBeNull();

    // Open "+ Tạo chủ đề mới" modal and save without sortOrder
    el.querySelector<HTMLButtonElement>('.btn-create')!.click();
    f.detectChanges();
    expect(el.querySelector<HTMLDialogElement>('dialog.topic-form-dialog')?.hasAttribute('open')).toBe(true);
    f.componentInstance.form.controls.name.setValue('Động vật');
    f.componentInstance.onNameInput();
    expect(f.componentInstance.form.controls.slug.value).toBe('dong-vat');
    f.componentInstance.save();
    f.detectChanges();
    expect(create).toHaveBeenCalledWith({
      name: 'Động vật',
      slug: 'dong-vat',
      description: null,
      coverBookCode: null,
      active: true,
      featuredOnHome: false,
    });

    // Delete dialog warns book preservation and calls delete
    el.querySelector<HTMLButtonElement>('.topic-item .actions-menu-toggle')!.click();
    f.detectChanges();
    el.querySelector<HTMLButtonElement>('.topic-item .danger-item')!.click();
    f.detectChanges();
    const deleteDialog = el.querySelector<HTMLDialogElement>('dialog.confirm-dialog')!;
    expect(deleteDialog.textContent).toContain('không xóa sách');
    deleteDialog.querySelector<HTMLButtonElement>('button.danger')!.click();
    f.detectChanges();
    expect(del).toHaveBeenCalled();
  });

  it('opens "Thêm / xóa sách" modal with member book table, add/bulk add, remove, and quick cover selection', () => {
    const t = sampleTopic({ coverBookCode: null });
    const member1 = sampleBook({ id: '10', bookCode: 'MM-000010', title: 'Soccer' });
    const member2 = sampleBook({ id: '11', bookCode: 'MM-000011', title: 'Basket', frontContentPath: null });
    const searchCandidate = sampleBook({ id: '12', bookCode: 'MM-000012', title: 'Tennis' });

    const bookList = vi.fn((filter: { topic?: string; q?: string }): ReturnType<BookApi['list']> => {
      const page: BookPage = filter.topic
        ? { items: [member1, member2], page: 0, size: 20, totalElements: 2, totalPages: 1 }
        : { items: [searchCandidate], page: 0, size: 12, totalElements: 1, totalPages: 1 };
      return of(page);
    });
    const batchBooks = vi.fn(() =>
      of({
        action: 'ADD' as const,
        requestedCount: 1,
        matchedCount: 1,
        updatedCount: 1,
        notFoundCodes: [],
        trashedCodes: [],
      }),
    );
    const update = vi.fn(() => of(sampleTopic({ coverBookCode: 'MM-000010', version: 3 })));
    const listTopics = vi.fn(() => of([t]));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { user: () => ({ role: 'OWNER' }) } },
        {
          provide: TopicApi,
          useValue: {
            list: listTopics,
            refresh: listTopics,
            create: vi.fn(),
            update,
            delete: vi.fn(),
            reorder: vi.fn(),
            batchBooks,
          },
        },
        { provide: BookApi, useValue: { list: bookList } },
      ],
    });

    const f = TestBed.createComponent(TopicList);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    stubDialogs(el);

    // Click "Thêm / xóa sách"
    el.querySelector<HTMLButtonElement>('.item-actions .actions-menu-toggle')!.click();
    f.detectChanges();
    const booksBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('.item-actions button')).find(
      (b) => b.textContent?.trim() === 'Thêm / xóa sách',
    )!;
    expect(booksBtn).toBeTruthy();
    booksBtn.click();
    f.detectChanges();

    expect(bookList).toHaveBeenCalledWith({ topic: '1', page: 0, size: 20 });
    const booksDialog = el.querySelector<HTMLDialogElement>('dialog.books-dialog')!;
    expect(booksDialog.hasAttribute('open')).toBe(true);
    expect(booksDialog.textContent).toContain('MM-000010');
    expect(booksDialog.textContent).toContain('Soccer');
    expect(booksDialog.textContent).toContain('MM-000011');

    // Quick cover selection on member1
    const coverBtn = Array.from(booksDialog.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Đặt làm bìa',
    )!;
    coverBtn.click();
    f.detectChanges();
    expect(update).toHaveBeenCalledWith(
      '1',
      expect.objectContaining({ coverBookCode: 'MM-000010', version: 2 }),
    );
    expect(booksDialog.textContent).toContain('Ảnh bìa đang chọn');

    // Search and click "+ Thêm"
    const dlgComp = f.componentInstance.booksDialog()!;
    dlgComp.searchQuery.set('Tennis');
    dlgComp.searchBooks();
    f.detectChanges();
    expect(booksDialog.textContent).toContain('MM-000012');
    const addBtn = Array.from(booksDialog.querySelectorAll<HTMLButtonElement>('.search-results button')).find(
      (b) => b.textContent?.trim() === '+ Thêm',
    )!;
    addBtn.click();
    f.detectChanges();
    expect(batchBooks).toHaveBeenCalledWith('1', { action: 'ADD', codes: ['MM-000012'] });

    // Remove single book
    const rmBtn = booksDialog.querySelector<HTMLButtonElement>('.members-table .col-act button')!;
    rmBtn.click();
    f.detectChanges();
    expect(batchBooks).toHaveBeenCalledWith('1', { action: 'REMOVE', codes: ['MM-000010'] });

    // Bulk remove selected
    dlgComp.toggleSelect('MM-000010');
    dlgComp.toggleSelect('MM-000011');
    f.detectChanges();
    dlgComp.removeSelected();
    f.detectChanges();
    expect(batchBooks).toHaveBeenCalledWith('1', {
      action: 'REMOVE',
      codes: ['MM-000010', 'MM-000011'],
    });
  });

  it('brings the form back when a second Escape closes it by force with unsaved changes', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { user: () => ({ id: 1, email: 'owner@test', role: 'OWNER' }) } },
        { provide: TopicApi, useValue: { list: () => of([sampleTopic()]), refresh: () => of([]) } },
        { provide: BookApi, useValue: { list: () => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }) } },
      ],
    });
    const f = TestBed.createComponent(TopicList);
    f.detectChanges();
    stubDialogs(f.nativeElement);
    const c = f.componentInstance;
    const dialog = f.nativeElement.querySelector('.topic-form-dialog') as HTMLDialogElement;
    const force = () => { dialog.removeAttribute('open'); dialog.dispatchEvent(new Event('close')); };
    c.openEditModal(sampleTopic());
    c.form.controls.name.setValue('Khoa học');
    c.form.markAsDirty();
    force();
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(c.form.controls.name.value).toBe('Khoa học');
    const ask = vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    const escape = () => {
      const event = new Event('cancel', { cancelable: true });
      dialog.dispatchEvent(event);
      return event.defaultPrevented;
    };
    // The page answers later, so the browser must not close the form meanwhile.
    expect(escape()).toBe(true);
    await f.whenStable();
    expect(c.form.controls.name.value).toBe('Khoa học');
    ask.mockResolvedValue(true);
    expect(escape()).toBe(true);
    await f.whenStable();
    expect(ask).toHaveBeenCalledTimes(2);
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('keeps STAFF in read-only mode without create, edit, delete, reorder, or book management controls', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { user: () => ({ role: 'STAFF' }) } },
        { provide: TopicApi, useValue: { list: () => of([sampleTopic()]), refresh: () => of([]) } },
        { provide: BookApi, useValue: { list: () => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }) } },
      ],
    });

    const f = TestBed.createComponent(TopicList);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.topic-item')?.textContent).toContain('Thể thao');
    expect(el.querySelector('.preview-tile')?.textContent).toContain('Thể thao');
    expect(el.querySelector('.btn-create')).toBeNull();
    expect(el.querySelector('.item-actions')).toBeNull();
    expect(el.querySelector('.tile-nudge')).toBeNull();
    expect(el.querySelector('.reorder-actions')).toBeNull();
  });
});
