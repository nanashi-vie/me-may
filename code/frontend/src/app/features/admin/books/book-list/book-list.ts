import { CoverThumb } from '../../../../shared/cover-thumb/cover-thumb';
import { Pagination } from '../../../../shared/pagination/pagination';
import { OwnerPinField } from '../../trash/owner-pin-field/owner-pin-field';
import { TrashIcon } from '../../../../shared/trash-icon/trash-icon';
import {AuthService} from '../../../../core/auth/auth.service';
import { formatAdminPriceRange } from '../book-copy';
import { afterNextRender, Component, computed, DestroyRef, HostListener, inject, Injector, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { DatePipe, DOCUMENT } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { BookApi } from '../book-api';
import { BookImportApi } from '../book-import-api';
import { TopicApi, TopicDto } from '../../topics/topic-api';
import { Availability, Binding, BookFilter, BookPage, BookSummary, CategoryCode, Publication } from '../book.models';
import { CATEGORY_LABELS, MEDIA_LABELS, PUBLICATION_LABELS } from '../book-copy';
import { Toast } from '../../../../shared/toast/toast';
import { ActionMenu } from '../../../../shared/action-menu/action-menu';
type FilterGroup = 'publication' | 'availability' | 'category' | 'topic' | 'storageBoxNumber' | 'missingOnly';
function createFilters() { return new FormGroup({
    q: new FormControl('', { nonNullable: true }),
    publication: new FormControl('', { nonNullable: true }),
    availability: new FormControl('', { nonNullable: true }),
    topic: new FormControl('', { nonNullable: true }),
    storageBoxNumber: new FormControl('', { nonNullable: true }),
    category: new FormControl('', { nonNullable: true }),
    binding: new FormControl('', { nonNullable: true }),
    missingOnly: new FormControl(false, { nonNullable: true }),
    unpublishedOnly: new FormControl(false,{nonNullable:true}),
  });
}


@Component({
  selector: 'app-book-list',
  imports: [ActionMenu, CoverThumb, Pagination, RouterLink, TrashIcon, OwnerPinField, ReactiveFormsModule, DatePipe],
  templateUrl: './book-list.html',
  styleUrl: './book-list.scss',
})
export class BookList {
  readonly auth=inject(AuthService);
  readonly price = formatAdminPriceRange;
  sourceWarning(book: BookSummary): string {
    const roles = book.unverifiedSourceRoles ?? [];
    return roles.length ? 'Nguồn ảnh Drive chưa được xác minh: '
      + roles.map(role => MEDIA_LABELS[role]).join(' · ')
      + '. Vẫn được xuất bản; cần bổ sung nguồn để khôi phục ảnh.' : '';
  }
  private readonly api = inject(BookApi);
  private readonly topicApi = inject(TopicApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  readonly categories = Object.entries(CATEGORY_LABELS) as [CategoryCode, string][];
  readonly bindings: { code: Binding; label: string }[] = [
    { code: 'PAPERBACK', label: 'Paperback' },
    { code: 'HARDCOVER', label: 'Hardcover' },
  ];
  readonly bindingCategory = signal<CategoryCode | null>(null);
  private readonly toast = inject(Toast);
  private focusId?: string;
  private returnScroll = 0;
  readonly storageBoxes = signal<number[]>([]);
  readonly storageBoxesError = signal(false);
  readonly topics = signal<TopicDto[]>([]);
  readonly topicsError = signal(false);
  readonly filters = createFilters();
  readonly draftFilters = createFilters();
  readonly filterPanelOpen = signal(false);
  readonly activeGroup = signal<FilterGroup>('publication');
  readonly filterGroups: {key: FilterGroup; label: string}[] = [
    {key:'publication',label:'Xuất bản'}, {key:'availability',label:'Khả dụng'},
    {key:'category',label:'Thể loại & Kiểu bìa'},
    {key:'topic',label:'Chủ đề'},
    {key:'storageBoxNumber',label:'Nơi lưu trữ'}, {key:'missingOnly',label:'Thiếu thông tin'},
  ];
  readonly result = signal<BookPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly labels = PUBLICATION_LABELS;
  readonly mutationBusy = signal(false);
  readonly selected = signal<ReadonlySet<string>>(new Set());
  readonly photoDownloadBusy = signal(false);
  readonly photoDownloadNotice = signal('');
  readonly photoDownloadError = signal('');
  readonly bulkTarget = signal<readonly {id:string;version:number}[] | null>(null);
  readonly target = signal<BookSummary | null>(null);
  readonly soldOutTarget = signal<readonly BookSummary[]>([]);
  readonly soldOutError = signal('');
  readonly soldOutTotal = computed(() => this.soldOutTarget().reduce((sum, book) => sum + book.totalStock, 0));
  readonly selectedInStock = computed(() =>
    this.result()?.items.filter(book => this.selected().has(book.id) && book.totalStock > 0) ?? []);
  private filter: BookFilter = {};
  private sequence = 0;
  constructor() {
    this.api.storageBoxes().pipe(takeUntilDestroyed()).subscribe({
      next: boxes => this.storageBoxes.set(boxes),
      error: () => this.storageBoxesError.set(true),
    });
    this.topicApi.list().pipe(takeUntilDestroyed()).subscribe({
      next: rows => this.topics.set(rows),
      error: () => this.topicsError.set(true),
    });
    const state = this.router.currentNavigation?.()?.extras.state;
    this.focusId = typeof state?.['savedBookId'] === 'string' ? state['savedBookId'] : undefined;
    this.returnScroll = typeof state?.['returnScroll'] === 'number' ? state['returnScroll'] : 0;
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      const unpublishedOnly = p.get('unpublishedOnly') === 'true',
        publication = unpublishedOnly ? '' : (p.get('publication') ?? ''),
        availability = p.get('availability');
      const rawBox = p.get('storageBoxNumber') ?? '';
      const storageBoxNumber = /^\d+$/.test(rawBox) && Number(rawBox) <= 2147483647 ? rawBox : '';
      const rawTopic = (p.get('topic') ?? '').trim();
      const topic = rawTopic.toUpperCase() === 'NONE'
        ? 'NONE'
        : (/^\d+$/.test(rawTopic) && Number(rawTopic) > 0 ? rawTopic : '');
      this.closeFilters();
      this.filters.setValue({
        storageBoxNumber,
        topic,
        q: p.get('q') ?? '',
        publication,
        availability: availability ?? '',
        category: p.get('category') ?? '',
        binding: p.get('binding') ?? '',
        missingOnly: p.get('missingOnly') === 'true',
        unpublishedOnly,
      });
      this.filter = {
        ...(storageBoxNumber !== '' ? {storageBoxNumber: Number(storageBoxNumber)} : {}),
        ...(topic !== '' ? {topic} : {}),
        ...(this.focusId ? {focusId: this.focusId} : {}),
        ...(this.filters.controls.category.value ? {category: this.filters.controls.category.value} : {}),
        ...(this.filters.controls.binding.value ? {binding: this.filters.controls.binding.value} : {}),
        ...(this.filters.controls.missingOnly.value ? {missingOnly: true} : {}),
        ...(unpublishedOnly ? {unpublishedOnly: true} : {}),
        q: p.get('q') ?? '',
        page: Math.max(0, Number(p.get('page')) || 0),
        publication: !unpublishedOnly && ['PUBLISHED', 'ARCHIVED'].includes(publication)
          ? (publication as Publication)
          : undefined,
        availability: ['AVAILABLE', 'SOLD'].includes(availability ?? '')
          ? (availability as Availability)
          : undefined,
      };
      this.loadBooks();
    });
  }
  private loadBooks() {
      this.selected.set(new Set());
      const seq = ++this.sequence;
      this.loading.set(true);
      this.error.set('');
      this.api
        .list(this.filter)
        .pipe(takeUntilDestroyed(this.destroy))
        .subscribe({
          next: (r) => {
            if (seq === this.sequence) {
              if (r.page > 0 && !r.items.length) {
                this.search(Math.max(0, r.totalPages - 1));
                return;
              }
              this.result.set(r);
              this.loading.set(false);
              this.focusSavedBook(r);
            }
          },
          error: () => {
            if (seq === this.sequence) {
              this.error.set('Chưa tải được danh sách. Kiểm tra phiên đăng nhập và thử lại.');
              this.loading.set(false);
            }
          },
        });
  }
  editUrl(id: string) {
    return this.router.serializeUrl(this.router.createUrlTree(['/admin/sach', id],
      {queryParamsHandling:'preserve'}));
  }

  openBook(event: MouseEvent, id: string) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void this.router.navigate(['/admin/sach', id], {queryParamsHandling:'preserve',
      state:{returnScroll: this.document.defaultView?.scrollY ?? 0}});
  }

  openRowLink(event: MouseEvent, id: string) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void this.router.navigate(['/admin/sach', id], {
      queryParamsHandling: 'preserve',
      state: { returnScroll: this.document.defaultView?.scrollY ?? 0 },
    });
  }

  openRow(event: MouseEvent, id: string) {
    if (
      (event.target as Element).closest('a, button, input, label') ||
      this.document.defaultView?.getSelection()?.toString()
    ) {
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      this.document.defaultView?.open(this.editUrl(id), '_blank', 'noopener');
    } else {
      void this.router.navigate(['/admin/sach', id], {
        queryParamsHandling: 'preserve',
        state: { returnScroll: this.document.defaultView?.scrollY ?? 0 },
      });
    }
  }

  openRowKey(event: Event, id: string) {
    if (event.target !== event.currentTarget) return;
    void this.router.navigate(['/admin/sach', id], {
      queryParamsHandling: 'preserve',
      state: { returnScroll: this.document.defaultView?.scrollY ?? 0 },
    });
  }

  private focusSavedBook(result: BookPage) {
    const id = this.focusId;
    if (!id) return;
    this.focusId = undefined;
    this.filter.focusId = undefined;
    const found = result.items.some(book => book.id === id);
    this.toast.show(found ? 'Đã lưu thay đổi.' : 'Đã lưu thay đổi. Cuốn vừa lưu đã rời kết quả lọc.');
    if (result.page !== this.filter.page) {
      void this.router.navigate([], {relativeTo: this.route, queryParams: {page: result.page},
        queryParamsHandling: 'merge', replaceUrl: true}).then(() => this.scrollToSaved(id, found));
    } else this.scrollToSaved(id, found);
  }

  private scrollToSaved(id: string, found: boolean) {
    const view = this.document.defaultView;
    view?.requestAnimationFrame(() => {
      const row = found ? this.document.getElementById('admin-book-' + id) : null;
      if (row) {
        row.classList.add('saved-book');
        row.scrollIntoView({block: 'center'});
      } else {
        view.scrollTo({top: this.returnScroll});
      }
    });
  }

  toggle(id:string, checked:boolean) {
    const selected=new Set(this.selected());
    if (checked) selected.add(id);
    else selected.delete(id);
    this.selected.set(selected);
  }
  selectPage(items:readonly {id:string}[], checked:boolean) {
    this.selected.set(new Set(checked ? items.map(item=>item.id) : []));
  }

  readonly exportBusy = signal(false);
  readonly exportError = signal('');
  exportExcel() {
    if (this.exportBusy() || this.auth.user()?.role !== 'OWNER') return;
    const epoch = this.auth.epoch();
    this.exportBusy.set(true);
    this.exportError.set('');
    this.injector.get(BookImportApi).exportAll().pipe(
      takeUntilDestroyed(this.destroy),
      finalize(() => this.exportBusy.set(false)),
    ).subscribe({
      next: response => {
        if (epoch !== this.auth.epoch()) return;
        if (!response.body?.size) { this.exportError.set('File Excel trống. Vui lòng thử lại.'); return; }
        const name = /filename="?([^";]+)"?/i.exec(response.headers.get('Content-Disposition') ?? '')?.[1];
        const url = URL.createObjectURL(response.body);
        const link = this.document.createElement('a');
        link.href = url;
        link.download = name ?? 'me-may-sach.xlsx';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      },
      error: ({status}) => this.exportError.set(status === 403 ? 'Chỉ chủ tiệm được xuất Excel.'
        : status === 429 ? 'Đang có lượt xuất khác. Vui lòng thử lại sau.'
        : 'Chưa xuất được file Excel. Vui lòng thử lại.'),
    });
  }

  downloadPhotos() {
    if (this.photoDownloadBusy() || this.loading()
        || this.auth.user()?.role !== 'OWNER') return;
    const books = this.result()?.items.filter(book => this.selected().has(book.id)) ?? [];
    if (!books.length) return;

    const epoch = this.auth.epoch();
    this.photoDownloadBusy.set(true);
    this.photoDownloadNotice.set('');
    this.photoDownloadError.set('');
    this.api.downloadPhotos(books.map(book => book.id)).pipe(
      takeUntilDestroyed(this.destroy),
      finalize(() => this.photoDownloadBusy.set(false)),
    ).subscribe({
      next: response => {
        if (epoch !== this.auth.epoch()) return;
        if (!response.body?.size) {
          this.photoDownloadError.set('File tải về trống. Vui lòng thử lại.');
          return;
        }
        const url = URL.createObjectURL(response.body);
        const link = this.document.createElement('a');
        link.href = url;
        link.download = books.length === 1 ? books[0].bookCode + '.zip' : 'me-may-anh-sach.zip';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
        const missing = response.headers.get('X-Missing-Book-Codes');
        if (missing) this.photoDownloadNotice.set('Sách chưa có ảnh: ' + missing.split(',').join(', ') + '.');
      },
      error: ({status}) => {
        const messages: Record<number, string> = {
          401: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
          403: 'Bạn không có quyền tải ảnh sách.',
          404: 'Danh sách sách đã thay đổi. Hãy tải lại trang và chọn lại.',
          413: 'Ảnh vượt giới hạn 32 MiB. Hãy chọn ít cuốn hơn.',
          422: 'Các cuốn đã chọn chưa có ảnh.',
          429: 'Hệ thống đang tạo file tải khác. Vui lòng thử lại sau.',
          502: 'Chưa lấy được ảnh từ kho lưu trữ. Vui lòng thử lại.',
        };
        this.photoDownloadError.set(messages[status] ?? 'Chưa tải được ảnh. Vui lòng thử lại.');
      },
    });
  }
  askBulk(dialog:HTMLDialogElement) {
    if (this.mutationBusy()) return;
    const items=(this.result()?.items ?? []).filter(item=>this.selected().has(item.id)).map(({id,version})=>({id,version}));
    if (!items.length) return;
    this.bulkTarget.set(items);
    this.openDialog(dialog);
  }
  confirmBulk(dialog:HTMLDialogElement, field:OwnerPinField) {
    const items=this.bulkTarget();
    if (!items || this.mutationBusy()) return;
    const pin=field.take();
    if (!pin) return;
    this.mutationBusy.set(true);
    this.api.bulkTrash(items,pin).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: ()=>this.finishBulk(dialog),
      error: error=>{
        if (field.refused(error)) { this.mutationBusy.set(false); return; }
        this.finishBulk(dialog);
        this.error.set(error.status===409
          ? 'Danh sách đã thay đổi. Hãy chọn và xác nhận lại.'
          : 'Chưa xác nhận được thao tác. Hãy kiểm tra danh sách trước khi thử lại.');
      },
    });
  }
  private finishBulk(dialog:HTMLDialogElement) {
    this.mutationBusy.set(false);
    this.bulkTarget.set(null);
    dialog.close();
    this.loadBooks();
  }
  /** autofocus only applies to content present when the dialog opens. */
  private openDialog(dialog:HTMLDialogElement) {
    afterNextRender(() => dialog.showModal(), {injector: this.injector});
  }
  askTrash(book:BookSummary, dialog:HTMLDialogElement) {
    this.target.set(book);
    this.openDialog(dialog);
  }
  moveToTrash(book:BookSummary, dialog:HTMLDialogElement, field:OwnerPinField) {
    if (this.mutationBusy()) return;
    const pin=field.take();
    if (!pin) return;
    this.mutationBusy.set(true);
    this.error.set('');
    this.api.changeTrash(book.id,book.version,pin).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.mutationBusy.set(false);
        dialog.close();
        this.loadBooks();
      },
      error: error => {
        this.mutationBusy.set(false);
        if (field.refused(error)) return;
        dialog.close();
        this.loadBooks();
        this.error.set(error.status !== 409 ? 'Chưa xác nhận được thao tác. Kiểm tra danh sách rồi thử lại.'
          : error.error?.error === 'book_reserved' ? 'Sách đang được giữ trong đơn nên chưa xóa được.'
          : 'Sách vừa được thay đổi ở nơi khác. Danh sách đang được làm mới.');
      },
    });
  }
  askSoldOut(books:readonly BookSummary[], dialog:HTMLDialogElement) {
    if (this.mutationBusy() || !books.length) return;
    this.soldOutError.set('');
    this.soldOutTarget.set(books);
    this.openDialog(dialog);
  }
  confirmSoldOut(dialog:HTMLDialogElement) {
    const books=this.soldOutTarget();
    if (this.mutationBusy() || !books.length) return;
    this.mutationBusy.set(true);
    this.error.set('');
    this.api.markSoldOut(books.map(({id,version})=>({id,version}))).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: updates=>{
        const changed=new Map(updates.map(update=>[update.id,update]));
        // Patched in place: a reload would move these books, as the list sorts by last update.
        this.result.update(page => {
          if (!page) return page;
          let stockDelta = 0;
          const items = page.items.map(book => {
            const updated = changed.get(book.id);
            if (!updated) return book;
            stockDelta += updated.totalStock - book.totalStock;
            return { ...book, ...updated };
          });
          return {
            ...page,
            items,
            ...(page.totalStock != null ? { totalStock: Math.max(0, page.totalStock + stockDelta) } : {}),
          };
        });
        this.mutationBusy.set(false);
        this.selected.set(new Set());
        this.toast.show('Đã đánh dấu hết hàng '+(books.length===1 ? books[0].bookCode : books.length+' cuốn')+'.');
        dialog.close();
        if (books.length===1) this.document.querySelector<HTMLElement>(`#admin-book-${books[0].id} a`)?.focus({preventScroll:true});
      },
      error: ({status})=>{
        this.mutationBusy.set(false);
        this.soldOutError.set(this.soldOutFailure(status,books));
        this.loadBooks();
      },
    });
  }
  private soldOutFailure(status:number, books:readonly BookSummary[]) {
    if (status===409 || status===404) return books.length===1
      ? books[0].bookCode+' vừa được thay đổi ở nơi khác, tồn kho chưa đổi. Danh sách đã được làm mới, hãy kiểm tra rồi thử lại.'
      : 'Có sách vừa được thay đổi ở nơi khác, chưa cuốn nào được đánh dấu. Danh sách đã được làm mới, hãy chọn lại.';
    if (status===403) return 'Bạn không có quyền đánh dấu hết hàng.';
    return 'Chưa xác nhận được thao tác. Kiểm tra tồn kho trong danh sách trước khi thử lại.';
  }
  search(page = 0) {
    this.closeFilters();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ...this.filters.getRawValue(), page },
      queryParamsHandling: 'merge',
    });
  }

  toggleFilters() {
    if (this.filterPanelOpen()) { this.closeFilters(); return; }
    this.draftFilters.setValue(this.filters.getRawValue());
    this.activeGroup.set('publication');
    this.bindingCategory.set(null);
    this.filterPanelOpen.set(true);
  }

  closeFilters(returnFocus = false) {
    this.filterPanelOpen.set(false);
    this.bindingCategory.set(null);
    if (returnFocus) this.document.querySelector<HTMLButtonElement>('.filter-toggle')?.focus();
  }

  resetDraft() { this.draftFilters.reset(); }

  applyFilters() {
    const {q, ...conditions} = this.draftFilters.getRawValue();
    this.filters.patchValue(conditions);
    this.search();
    this.document.querySelector<HTMLButtonElement>('.filter-toggle')?.focus();
  }

  optionsFor(group: FilterGroup): {value:string; label:string}[] {
    switch (group) {
      case 'publication': return [{value:'',label:'Tất cả'}, {value:'PUBLISHED',label:'Công khai'},
        {value:'ARCHIVED',label:'Ẩn'}, {value:'UNPUBLISHED',label:'Chưa xuất bản'}];
      case 'availability': return [{value:'',label:'Tất cả'}, {value:'AVAILABLE',label:'Còn hàng'}, {value:'SOLD',label:'Hết hàng'}];
      case 'topic': return [
        {value:'',label:'Tất cả'},
        {value:'NONE',label:'Chưa có chủ đề'},
        ...this.topics().map(t=>({value:t.id,label:t.active ? t.name : `${t.name} (Ẩn)`})),
      ];
      case 'storageBoxNumber': return [{value:'',label:'Tất cả'}, {value:'0',label:'Chưa phân thùng'},
        ...this.storageBoxes().map(n=>({value:String(n),label:`Thùng ${n}`}))];
      case 'missingOnly': return [{value:'',label:'Tất cả'}, {value:'true',label:'Thiếu thông tin'}];
      default: return [];
    }
  }

  selectedValue(group: FilterGroup, draft = true): string {
    const value = (draft ? this.draftFilters : this.filters).getRawValue();
    if (group === 'publication' && value.unpublishedOnly) return 'UNPUBLISHED';
    if (group === 'missingOnly') return value.missingOnly ? 'true' : '';
    return value[group];
  }

  selectOption(group: FilterGroup, value: string) {
    if (group === 'publication') {
      this.draftFilters.patchValue({publication:value === 'UNPUBLISHED' ? '' : value, unpublishedOnly:value === 'UNPUBLISHED'});
    } else if (group === 'missingOnly') {
      this.draftFilters.controls.missingOnly.setValue(value === 'true');
    } else if (group !== 'category') {
      this.draftFilters.controls[group].setValue(value);
    }
  }

  groupSummary(group: FilterGroup, draft = true): string {
    const value = (draft ? this.draftFilters : this.filters).getRawValue();
    if (group === 'category') {
      const category = value.category as CategoryCode;
      const binding = this.bindings.find(b=>b.code === value.binding)?.label;
      return [CATEGORY_LABELS[category], category !== 'BOARD_BOOK' ? binding : ''].filter(Boolean).join(' · ') || 'Tất cả';
    }
    const selected = this.selectedValue(group, draft);
    return this.optionsFor(group).find(o=>o.value === selected)?.label
      ?? (group === 'storageBoxNumber' && selected ? `Thùng ${selected}`
        : group === 'topic' && selected ? (selected === 'NONE' ? 'Chưa có chủ đề' : `#${selected}`) : 'Tất cả');
  }

  appliedChips() {
    return this.filterGroups.filter(g=>g.key === 'category'
      ? !!(this.filters.controls.category.value || this.filters.controls.binding.value)
      : !!this.selectedValue(g.key, false))
      .map(g=>({...g, text: `${g.label}: ${this.groupSummary(g.key, false)}`}));
  }

  removeFilter(group: FilterGroup) {
    if (group === 'publication') this.filters.patchValue({publication:'',unpublishedOnly:false});
    else if (group === 'category') this.filters.patchValue({category:'',binding:''});
    else if (group === 'missingOnly') this.filters.controls.missingOnly.setValue(false);
    else this.filters.controls[group].setValue('');
    this.search();
  }

  clearFilters() {
    const q = this.filters.controls.q.value;
    this.filters.reset();
    this.filters.controls.q.setValue(q);
    this.search();
  }

  selectCategoryFilter(category: '' | CategoryCode, binding: '' | Binding, event: Event) {
    event.stopPropagation();
    this.draftFilters.patchValue({category, binding:category === 'BOARD_BOOK' ? '' : binding});
  }

  @HostListener('document:click', ['$event']) onDocumentClick(event: MouseEvent) {
    if (this.filterPanelOpen() && !(event.target as HTMLElement | null)?.closest('.unified-filter')) this.closeFilters();
  }

  @HostListener('document:keydown.escape') onEscapeKey() {
    if (this.filterPanelOpen()) this.closeFilters(true);
  }
}
