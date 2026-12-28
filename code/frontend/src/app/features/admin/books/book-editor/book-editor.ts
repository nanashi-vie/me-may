import { BookDetailHandoff } from '../book-detail-handoff';
import { firstValueFrom, Subscription, of, timer, switchMap, map, catchError } from 'rxjs';
import {calculatedBookPrices,roundPriceUp} from '../book-pricing';
import { VndInput } from '../vnd-input';
import { BookUploadQueue, mediaAssignment } from '../book-upload-queue';
import { BookCreate } from '../book.models';
import { Validators } from '@angular/forms';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormControl, FormGroup } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { BookApi } from '../book-api';
import { BookDetail, Taxonomy, AgeGroup, AdminApiError, CategoryCode, Binding, BookWrite, ReadingLevel } from '../book.models';
import { buildBookForm, toBookWrite } from '../book-form';
import { TopicApi, TopicDto } from '../../topics/topic-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { BookMediaPanel } from '../book-media-panel/book-media-panel';
import { BookQueue, BookQueuePrefs } from '../book-queue/book-queue';
import { BookAuditPanel } from '../book-audit-panel/book-audit-panel';
import { MEDIA_LABELS, PRICE_NOTE, READING_NOTE } from '../book-copy';
import { ActionMenu, ActionMenuItem } from '../../../../shared/action-menu/action-menu';
import { Toast } from '../../../../shared/toast/toast';
import { Confirm, discard } from '../../../../shared/confirm/confirm';
type Need = { key: string; label: string };
/** How the messages name a field, in the order of the page. */
const FIELD_NAMES: Record<string, string> = {
  FRONT: 'ảnh bìa', BACK: 'ảnh lưng', confirmed: 'xác nhận bộ ảnh',
  title: 'tên sách', isbn: 'ISBN', publisher: 'nhà xuất bản', author: 'tác giả', language: 'ngôn ngữ',
  weightG: 'trọng lượng', unitPricePerKgVnd: 'đơn giá/kg', priceMinVnd: 'giá từ', priceMaxVnd: 'giá đến',
  stock: 'tồn kho', storageBoxNumber: 'nơi lưu trữ',
  categoryCode: 'thể loại', binding: 'kiểu bìa', readingLevel: 'trình độ đọc', ageGroups: 'độ tuổi', featureCodes: 'đặc điểm', topicIds: 'chủ đề',
  description: 'mô tả', internalNote: 'ghi chú nội bộ', readingVideoUrl: 'link video',
};
/** Where to go for a field that is not a plain input of the form. */
const FIELD_PLACES: Record<string, string> = {
  FRONT: '.photo-add input', BACK: '.photo-add input', confirmed: '.confirmation input',
  categoryCode: '.field-category .dropdown-trigger', binding: '.field-category .dropdown-trigger',
};
const named = (key: string): Need => ({ key, label: FIELD_NAMES[key] ?? key });

@Component({
  selector: 'app-book-editor',
  providers: [BookUploadQueue],
  imports: [ActionMenu, VndInput, ReactiveFormsModule, RouterLink, BookMediaPanel, BookQueue, BookAuditPanel],
  templateUrl: './book-editor.html',
  styleUrl: './book-editor.scss',
})
export class BookEditor {
  readonly api = inject(BookApi);
  private readonly toast = inject(Toast);
  private readonly confirm = inject(Confirm);
  private readonly handoff=inject(BookDetailHandoff);
  private metadataRequests=new Subscription();
  private loadSequence=0;
  readonly auth = inject(AuthService);
  private readonly topicApi = inject(TopicApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  readonly form = buildBookForm();
  readonly stockLimit = signal(999999);
  readonly titleWarning = signal('');
  readonly pricingError = signal('');
  private priceEdits={min:false,max:false};
  readonly book = signal<BookDetail | null>(null);
  readonly taxonomy = signal<Taxonomy>({
    categories: [],
    ageGroups: [],
    bindings: [],
    readingLevels: [],
  });
  readonly topics = signal<TopicDto[]>([]);
  readonly storageBoxes = signal<number[]>([]);
  readonly addingBox = signal(false);
  readonly boxBusy = signal(false);

  createStorageBox(raw: string) {
    const number = Number(raw);
    if (this.boxBusy() || this.busy() || !this.editable()) return;
    if (!/^\d+$/.test(raw) || !Number.isInteger(number) || number < 1 || number > 2147483647) {
      this.toast.error('Nhập số thùng nguyên dương hợp lệ.');
      return;
    }
    this.boxBusy.set(true);
    this.api.createStorageBox(number).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: created => {
        this.storageBoxes.update(boxes => [...new Set([...boxes, created])].sort((a, b) => a - b));
        this.form.controls.storageBoxNumber.setValue(created);
        this.form.controls.storageBoxNumber.markAsDirty();
        this.addingBox.set(false);
        this.boxBusy.set(false);
      },
      error: error => {
        this.boxBusy.set(false);
        if (error.status === 409) {
          this.loadStorageBoxes();
          this.toast.error('Thùng này đã tồn tại. Hãy chọn trong danh sách.');
        } else this.toast.error('Chưa thêm được thùng. Vui lòng thử lại.');
      },
    });
  }

  loadStorageBoxes() {
    this.api.storageBoxes().pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: boxes => this.storageBoxes.update(current => [...new Set([...current, ...boxes])].sort((a, b) => a - b)),
      error: () => this.toast.error('Chưa tải được danh sách thùng.'),
    });
  }

  readonly busy = signal(false);
  readonly saveAction=signal<"save"|"publish">("save");
  readonly photos = inject(BookUploadQueue);
  readonly mediaDirty = this.photos.dirty;
  readonly confirmed = signal(false);
  private pendingCreate: BookCreate | null = null;
  readonly loading = signal(false);
  readonly loadFailed = signal(false);
  /** The book was changed elsewhere, so the saved copy is worth a look. */
  readonly conflict = signal(false);
  /** Publishing was tried, so fields still empty are marked. */
  private readonly asked = signal(false);
  readonly fields = signal<Record<string, string[]>>({});
  readonly needsLogin = signal(false);
  readonly createUncertain = signal(false);
  readonly updateUncertain=signal(false);
  private pendingUpdate:{version:number;publish:boolean;goBack:boolean}|null=null;
  readonly openMenu = signal<'category' | 'reading' | null>(null);
  readonly bindingCategory = signal<CategoryCode | null>(null);
  readonly priceNote = PRICE_NOTE;
  readonly readingNote = READING_NOTE;
  readonly loginForm = new FormGroup({
    email: new FormControl('', { nonNullable: true }),
    password: new FormControl('', { nonNullable: true }),
  });
  readonly editable = computed(() => !this.loadFailed() && this.auth.user()?.role === 'OWNER');
  readonly formDisabled = computed(() => this.busy() || this.loading() || !this.editable() || this.createUncertain() || this.updateUncertain());
  bindingOptions(): { code: Binding; label: string }[] {
    const list = this.taxonomy().bindings;
    return list.length
      ? list
      : [
          { code: 'PAPERBACK', label: 'Paperback' },
          { code: 'HARDCOVER', label: 'Hardcover' },
        ];
  }
  categoryDisplayLabel(): string {
    const code = this.form.controls.categoryCode.value;
    if (!code) return 'Chưa xác định';
    const cat = this.taxonomy().categories.find((c) => c.code === code);
    const catLabel = cat?.label ?? (code === 'PICTURE_BOOK' ? 'Picture book' : code);
    if (code !== 'BOARD_BOOK') {
      const b = this.form.controls.binding.value;
      if (b) {
        const bLabel = this.bindingOptions().find((x) => x.code === b)?.label ?? (b === 'PAPERBACK' ? 'Paperback' : 'Hardcover');
        return `${catLabel} · ${bLabel}`;
      }
      return catLabel;
    }
    return catLabel;
  }
  readingDisplayLabel(): string {
    const val = this.form.controls.readingLevel.value;
    if (!val) return 'Chưa xác định';
    return this.taxonomy().readingLevels.find((l) => l.code === val)?.label ?? val;
  }
  toggleMenu(menu: 'category' | 'reading', event: Event) {
    event.stopPropagation();
    if (this.formDisabled()) return;
    if (this.openMenu() === menu) {
      this.openMenu.set(null);
      this.bindingCategory.set(null);
    } else {
      this.openMenu.set(menu);
      const category = this.form.controls.categoryCode.value;
      this.bindingCategory.set(menu === 'category' && category !== 'BOARD_BOOK' ? category : null);
    }
  }
  toggleBindingSubmenu(category: CategoryCode, event: Event) {
    event.stopPropagation();
    this.bindingCategory.update((current) => current === category ? null : category);
  }
  selectCategory(code: CategoryCode | null, event: Event) {
    event.stopPropagation();
    this.form.controls.categoryCode.setValue(code);
    this.form.controls.categoryCode.markAsDirty();
    this.form.controls.categoryCode.markAsTouched();
    this.openMenu.set(null);
    this.bindingCategory.set(null);
  }
  selectBinding(category: CategoryCode, binding: Binding | null, event: Event) {
    event.stopPropagation();
    this.form.controls.categoryCode.setValue(category);
    this.form.controls.binding.setValue(binding);
    this.form.controls.categoryCode.markAsDirty();
    this.form.controls.binding.markAsDirty();
    this.form.controls.categoryCode.markAsTouched();
    this.form.controls.binding.markAsTouched();
    this.openMenu.set(null);
    this.bindingCategory.set(null);
  }
  selectReadingLevel(level: ReadingLevel | null, event: Event) {
    event.stopPropagation();
    this.form.controls.readingLevel.setValue(level);
    this.form.controls.readingLevel.markAsDirty();
    this.form.controls.readingLevel.markAsTouched();
    this.openMenu.set(null);
  }
  @HostListener('document:click', ['$event']) onDocumentClick(event: MouseEvent) {
    if (!this.openMenu()) return;
    const target = event.target as HTMLElement | null;
    if (!target?.closest('.custom-dropdown')) {
      this.openMenu.set(null);
      this.bindingCategory.set(null);
    }
  }
  @HostListener('document:keydown.escape') onEscapeKey() {
    if (this.openMenu()) {
      this.openMenu.set(null);
      this.bindingCategory.set(null);
    }
  }
  availableTopics() {
    const existing = this.book()?.topicIds ?? [];
    return this.topics().filter((t) => t.active || existing.includes(t.id));
  }
  constructor() {
    this.loadStorageBoxes();
    this.form.controls.title.valueChanges.pipe(
      switchMap(title=>{
        this.titleWarning.set('');
        const name=title?.trim(), id=this.book()?.id;
        if(!name || name.length>300) return of('');
        return timer(300).pipe(switchMap(()=>this.api.titleDuplicate(name,id)),
          map(r=>this.form.controls.title.value===title && this.book()?.id===id && r.duplicate
            ? 'Tên sách đã tồn tại. Vui lòng kiểm tra sách đã có trước khi thêm mới.' : ''),
          catchError(()=>of('Chưa kiểm tra được tên trùng')));
      }), takeUntilDestroyed()
    ).subscribe(message=>this.titleWarning.set(message));

    this.photos.updates.pipe(takeUntilDestroyed()).subscribe((book) => this.book.set(book));
    this.photos.failures.pipe(takeUntilDestroyed()).subscribe((error) => {
      const text = this.photos.error();
      this.photos.error.set('');
      // A failure of one photo is told by the photo block.
      if (text || [401, 409, 410].includes(error.status)) this.fail(error, text);
    });
    this.form.controls.categoryCode.valueChanges.pipe(takeUntilDestroyed()).subscribe((c) => {
      if ((!c || c === 'BOARD_BOOK') && this.form.controls.binding.value) {
        this.form.controls.binding.setValue(null, { emitEvent: false });
        this.toast.show('Đã bỏ kiểu bìa vì thể loại mới không áp dụng kiểu bìa.');
      }
    });
  }
  readonly routeBookId = signal<string | null>(null);
  private readonly returnScroll = this.router.currentNavigation?.()?.extras.state?.['returnScroll'] ?? 0;
  private readonly queue = viewChild(BookQueue);
  readonly queuePrefs = inject(BookQueuePrefs);
  readonly withQueue = computed(() => (!!this.routeBookId() || !!this.book()) && this.editable());
  /** Everything but the save buttons. */
  readonly menuItems = computed((): ActionMenuItem<'back' | 'preview' | 'hide'>[] => {
    const book = this.book();
    if (!book) return [];
    return [
      ...(this.editable() ? [{ key: 'back', label: 'Lưu và quay lại' } as const] : []),
      { key: 'preview', label: 'Xem trước' },
      ...(this.editable() && book.publication === 'PUBLISHED' ? [{ key: 'hide', label: 'Ẩn sách', danger: true } as const] : []),
    ];
  });

  pickMenu(key: 'back' | 'preview' | 'hide') {
    if (key === 'back') void this.save(false, true);
    else if (key === 'hide') void this.hide();
    else window.open(`/admin/sach/${this.book()!.id}/xem-truoc`, '_blank', 'noopener');
  }
  showQueue() { this.queue()?.show(); }

  private async hide() {
    const locked = () => this.formDisabled() || this.photos.pending();
    if (locked()) return;
    if (this.form.dirty || this.mediaDirty()) {
      this.toast.error('Lưu thay đổi trước khi ẩn sách.');
      return;
    }
    const book = this.book()!;
    const yes = await this.confirm.ask({
      title: 'Ẩn sách này?',
      text: `${book.title || 'Chưa có tên'} (${book.bookCode}) sẽ không còn trên website. Có thể xuất bản lại sau.`,
      yes: 'Ẩn sách', no: 'Giữ lại', danger: true,
    });
    if (!yes || locked() || this.form.dirty || this.book()?.version !== book.version) return;
    this.busy.set(true);
    this.api.publication(book.id, book.version, 'ARCHIVED', false).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (hidden) => {
        this.busy.set(false);
        this.accept(hidden);
        this.toast.show('Đã ẩn sách.');
        this.queue()?.refresh();
      },
      error: (e) => { this.busy.set(false); this.fail(e, 'Chưa ẩn được sách.'); },
    });
  }

  ngOnInit() {
    this.loadMetadata();
    const open = (id:string|null) => {
      if (!id) {
        this.photos.restoreDraft();
        return;
      }
      ++this.loadSequence;
      this.routeBookId.set(id);
      this.book.set(null);
      this.photos.configure(null);
      this.conflict.set(false);this.asked.set(false);
      this.loadFailed.set(false);
      this.confirmed.set(false);
      const seed=this.handoff.take(id);
      if (seed) { this.accept(seed); this.loading.set(false); }
      else this.load(id);
    };
    if (this.route.paramMap) this.route.paramMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(params=>open(params.get('id')));
    else open(this.route.snapshot.paramMap.get('id'));
  }
  loadMetadata() {
    this.metadataRequests.unsubscribe();this.metadataRequests=new Subscription();
    const failed=(e:HttpErrorResponse)=>this.fail(e,'Chưa tải được danh mục. Tải lại trang để thử lại.');
    this.metadataRequests.add(this.api.taxonomy().pipe(takeUntilDestroyed(this.destroy))
      .subscribe({next:t=>this.taxonomy.set(t),error:failed}));
    this.metadataRequests.add(this.topicApi.list().pipe(takeUntilDestroyed(this.destroy))
      .subscribe({next:t=>this.topics.set(t),error:failed}));
  }
  load(id: string) {
    const sequence=++this.loadSequence;
    this.loading.set(true);
    this.loadFailed.set(false);
    this.api
      .get(id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (b) => {
          if(sequence!==this.loadSequence)return;
          this.accept(b);
          this.loading.set(false);
        },
        error: (e) => {
          if(sequence!==this.loadSequence)return;
          this.loadFailed.set(true);
          this.fail(e,'Chưa tải được sách.');
          this.loading.set(false);
        },
      });
  }
  accept(b: BookDetail) {
    this.book.set(b);
    this.photos.configure(b);
    this.photos.locked.set(false);
    this.createUncertain.set(false);this.updateUncertain.set(false);this.pendingUpdate=null;
    this.pendingCreate = null;
    const limit=b.stockLimit ?? b.variants.length*999999;
    this.stockLimit.set(limit);
    this.form.controls.stock.setValidators([Validators.required,Validators.min(0),Validators.max(limit),
      c=>Number.isSafeInteger(c.value)?null:{integer:true}]);
    this.form.reset({...b, featureCodes:(b.features??[]).map(f=>f.code), stock:b.totalStock,
      topicIds: b.topicIds ?? [],
      storageBoxNumber: b.storageBoxNumber ?? null,
      internalNote:b.internalNote !== undefined ? b.internalNote : b.conditionNote ?? null,
      unitPricePerKgVnd:b.unitPricePerKgVnd ?? null},{emitEvent:false});
    this.titleWarning.set('');this.pricingError.set('');this.priceEdits={min:false,max:false};
    this.form.markAsPristine();
    this.fields.set({});this.conflict.set(false);this.asked.set(false);
  }
  priceEdited(which:'min'|'max') { this.priceEdits[which]=true; }
  calculatePrices() {
    this.priceEdits={min:false,max:false};
    const c=this.form.controls;
    c.unitPricePerKgVnd.updateValueAndValidity({emitEvent:false});
    const unit=c.unitPricePerKgVnd.value, weight=c.weightG.value;
    this.pricingError.set('');
    if(unit===null || weight===null || c.unitPricePerKgVnd.invalid || c.weightG.invalid) return;
    const prices=calculatedBookPrices(unit,weight);
    if(!prices) {
      this.pricingError.set('Giá tính được vượt giới hạn cho phép.');
      c.unitPricePerKgVnd.setErrors({priceCalculation:true});return;
    }
    this.form.patchValue(prices,{emitEvent:false});
    c.priceMinVnd.markAsDirty();c.priceMaxVnd.markAsDirty();
  }
  finishPrice(which:'min'|'max') {
    const c=this.form.controls, field=which==='min'?c.priceMinVnd:c.priceMaxVnd;
    if(!this.priceEdits[which]) return;
    this.priceEdits[which]=false;
    if(field.value===null) return;
    const rounded=roundPriceUp(field.value);
    if(rounded===null) {field.setErrors({priceCalculation:true});return;}
    field.setValue(rounded);
    c.unitPricePerKgVnd.updateValueAndValidity({emitEvent:false});this.pricingError.set('');
    if(which==='min') {
      const prices=calculatedBookPrices(rounded,1000);
      if(prices) {c.priceMaxVnd.setValue(prices.priceMaxVnd);c.priceMaxVnd.markAsDirty();}
      else field.setErrors({priceCalculation:true});
    }
  }
  toggleAge(age: AgeGroup, checked: boolean) {
    const values = this.form.controls.ageGroups;
    values.setValue(checked ? [...values.value, age] : values.value.filter((a) => a !== age));
    values.markAsDirty();
  }
  toggleTopic(id: string, checked: boolean) {
    const values = this.form.controls.topicIds;
    values.setValue(checked ? [...values.value, id] : values.value.filter((t) => t !== id));
    values.markAsDirty();
  }
  publicationLabel() {
    const b=this.book();
    return b?.publication==='PUBLISHED'?'Đã xuất bản':b?.publishedAt?'Đang ẩn':'Chưa từng xuất bản';
  }
  featureOptions() {
    const options=[...(this.taxonomy().features??[])];
    for(const feature of this.book()?.features??[]) if(!options.some(f=>f.code===feature.code))
      options.push({...feature,sortOrder:options.length});
    return options;
  }
  toggleFeature(code:string,checked:boolean) {
    if(this.formDisabled()) return;
    const c=this.form.controls.featureCodes;
    if(checked && (c.value.length>=3 || c.value.includes(code))) return;
    c.setValue(checked?[...c.value,code]:c.value.filter(v=>v!==code));c.markAsDirty();
  }
  prioritizeFeature(code:string) {
    if(this.formDisabled()) return;
    const c=this.form.controls.featureCodes;if(!c.value.includes(code))return;
    c.setValue([code,...c.value.filter(v=>v!==code)]);c.markAsDirty();
  }
  /** What the book still needs to be saved or published, in the order of the page. */
  missing(publish: boolean): Need[] {
    const c = this.form.controls, existing = this.book();
    const published = existing?.publication === 'PUBLISHED', needed = publish || published;
    const empty = (value: unknown) => value === null || (typeof value === 'string' && !value.trim());
    const category = c.categoryCode.value, prices = [c.priceMinVnd.value, c.priceMaxVnd.value];
    // Books published before weight and binding were required may keep them empty; a value they have is never cleared.
    const wants: [string, boolean][] = [
      ['FRONT', publish && !published && !this.photos.rows().some((row) => row.role === 'FRONT')],
      ['BACK', publish && !published && !this.photos.rows().some((row) => row.role === 'BACK')],
      ['confirmed', publish && !published && !this.confirmed()],
      ['title', needed && empty(c.title.value)],
      ['weightG', needed && (publish || existing?.weightG != null) && empty(c.weightG.value)],
      ['priceMinVnd', (needed || !empty(prices[1])) && empty(prices[0])],
      ['priceMaxVnd', (needed || !empty(prices[0])) && empty(prices[1])],
      ['categoryCode', needed && !category],
      ['binding', needed && !!category && category !== 'BOARD_BOOK' && !c.binding.value &&
        (publish || existing?.categoryCode !== category || !!existing?.binding)],
    ];
    return wants.filter(([, lacking]) => lacking).map(([key]) => named(key));
  }
  /** Filled in, but not usable. */
  private wrong(): Need[] {
    const c = this.form.controls, group = this.form.errors ?? {};
    return Object.keys(FIELD_NAMES).filter((key) => c[key as keyof typeof c]?.invalid ||
      (key === 'priceMaxVnd' ? group[key] && c.priceMinVnd.value !== null && c.priceMaxVnd.value !== null : group[key])).map(named);
  }
  /** Red until it is right: refused by the server, unusable, or still empty after trying to publish. */
  bad(key: string): boolean {
    const control = this.form.get(key);
    return !!this.fields()[key] || (!!control?.touched && control.invalid) ||
      (this.form.touched && this.wrong().some((need) => need.key === key)) ||
      (this.asked() && this.missing(true).some((need) => need.key === key));
  }
  /** Why photos hold the save back. */
  private photosPending(): string {
    if (!this.photos.pending()) return '';
    const rows = this.photos.rows();
    if (rows.some((row) => row.state === 'error')) return 'Có ảnh chưa tải được. Bấm vào ảnh báo lỗi để thử lại hoặc gỡ.';
    if (rows.every((row) => row.state === 'READY') && this.photos.pendingAttachments().length)
      return 'Ảnh mới chưa gắn vào sách. Bấm "Gắn tất cả ảnh vào sách" ở khối Ảnh.';
    return 'Ảnh đang tải lên. Chờ xong rồi lưu.';
  }
  /** Where to go once a book is saved. */
  private leaveSaved(id: string, goBack: boolean) {
    if (goBack) this.returnToList(id);
    else if (this.queuePrefs.next()) void this.queue()?.goNext(id);
    else this.queue()?.refresh();
  }
  private returnToList(id: string) {
    void this.router.navigate(['/admin/sach'], {queryParamsHandling:'preserve',
      state:{savedBookId:id, returnScroll:this.returnScroll}});
  }
  async save(publish=false, goBack=false) {
    if (
      this.busy() ||
      this.boxBusy() ||
      this.loading() ||
      !this.editable() ||
      this.createUncertain() || this.updateUncertain()
    )
      return;
    this.finishPrice('min');this.finishPrice('max');
    this.form.markAllAsTouched();
    this.conflict.set(false);
    this.fields.set({});
    const waiting = this.photosPending();
    if (waiting) { this.toast.error(waiting); return; }
    const existing = this.book();
    this.asked.set(publish);
    const missing = this.missing(publish), wrong = this.wrong();
    if (missing.length || wrong.length) {
      const names = (needs: Need[]) => needs.map((need) => need.label).join(', ');
      this.toast.error([
        missing.length ? `Còn thiếu: ${names(missing)}.` : '',
        wrong.length ? `Kiểm tra lại: ${names(wrong)}.` : '',
      ].filter(Boolean).join(' '));
      this.goTo([...missing, ...wrong][0].key);
      return;
    }
    if (!existing && !this.form.controls.title.value?.trim() && !this.photos.rows().length) {
      this.toast.error('Nhập tên sách hoặc thêm ảnh trước khi lưu.');
      this.goTo('title');
      return;
    }
    if (publish && existing?.publication !== 'PUBLISHED' && !this.photos.ready()) {
      this.toast.error('Phiên ảnh đã hết hạn. Bấm "Tạo lại phiên ảnh" ở khối Ảnh rồi thử lại.');
      return;
    }
    this.saveAction.set(publish?"publish":"save");
    this.busy.set(true);
    this.photos.locked.set(true);
    try {
      await this.photos.flushMetadata();
      if (!existing) {
        this.pendingCreate = {
          write: toBookWrite(this.form),
          uploadSessionId: await this.photos.ensureSession(),
          media: this.photos.assignments(),
          confirmedActualCopy: publish && this.confirmed(),
          publication: publish?'PUBLISHED':'ARCHIVED',
        };
        this.sendCreate();
        return;
      }
      const current = this.book()!;
      this.pendingUpdate={version:current.version,publish,goBack};
      this.api
        .update(
          current.id,
          current.version,
          toBookWrite(this.form),
          this.photos.dirty() ? this.photos.assignments() : undefined,
          publish, this.confirmed(), this.photos.metadataAssignments(),
        )
        .pipe(takeUntilDestroyed(this.destroy))
        .subscribe({
          next: (saved) => {
            this.busy.set(false);
            this.accept(saved);
            this.toast.show(publish && saved.publication==='PUBLISHED'?'Đã lưu và xuất bản sách.':'Đã lưu thay đổi.');
            this.leaveSaved(saved.id, goBack);
          },
          error: (e) => {
            this.busy.set(false);
            const uncertain=e.status===0 || e.status>=500;
            this.updateUncertain.set(uncertain);this.photos.locked.set(uncertain);
            this.fail(e);
          },
        });
    } catch (e) {
      this.busy.set(false);
      this.photos.locked.set(false);
      this.fail(e as HttpErrorResponse);
    }
  }
  async reconcileUpdate() {
    const b=this.book(),pending=this.pendingUpdate;
    if(!b || !pending || this.busy()) return;
    this.busy.set(true);
    try {
      const current=await firstValueFrom(this.api.get(b.id));
      if(current.version===pending.version) {
        this.updateUncertain.set(false);this.photos.locked.set(false);
        this.toast.error('Chưa ghi nhận lần lưu này. Kiểm tra rồi lưu lại.');return;
      }
      const form=buildBookForm();form.reset({...current,stock:current.totalStock,internalNote:current.internalNote!==undefined?current.internalNote:current.conditionNote??null,featureCodes:(current.features??[]).map(f=>f.code)},{emitEvent:false});
      const media=this.photos.assignments(), actual=current.media.map(m=>mediaAssignment(m.id,m.role));
      const metadata=this.photos.metadataAssignments();
      const metadataMatches=metadata.every(m=>current.media.some(photo=>photo.id===m.mediaId && photo.alt===m.alt && photo.sourceRef===m.sourceRef));
      if(JSON.stringify(toBookWrite(form))===JSON.stringify(toBookWrite(this.form)) && JSON.stringify(media.map(m=>mediaAssignment(m.mediaId,m.role)))===JSON.stringify(actual) && metadataMatches && (!pending.publish || current.publication==='PUBLISHED')) {
        this.accept(current);this.toast.show(current.publication==='PUBLISHED'?'Đã xác nhận lưu sách đang xuất bản.':'Đã xác nhận lưu thay đổi.');
        this.leaveSaved(current.id, pending.goBack);
      } else {
        this.conflict.set(true);
        this.toast.error('Bản đã lưu có thay đổi khác. Nội dung đang sửa được giữ; mở bản đã lưu ở tab khác để đối chiếu.');
      }
    } catch(e) {this.fail(e as HttpErrorResponse);}
    finally {this.busy.set(false);}
  }
  async retryCreate() {
    if (!this.pendingCreate || this.busy() || !this.editable()) return;
    const original=this.pendingCreate,epoch=this.auth.epoch();
    this.busy.set(true);this.photos.locked.set(true);
    try {
      const session=await firstValueFrom(this.api.session(original.uploadSessionId));
      if(epoch!==this.auth.epoch()) throw new Error('Phiên đăng nhập đã thay đổi.');
      if(session.state==='CONSUMED' && session.bookId) {
        const saved=await firstValueFrom(this.api.get(session.bookId));
        this.created(saved,epoch);return;
      }
      if(session.state!=='OPEN') throw new Error('Phiên ảnh đã đóng. Kiểm tra danh sách sách trước khi tiếp tục.');
      this.sendCreate();
    } catch(e) {
      this.busy.set(false);this.createUncertain.set(true);this.photos.locked.set(true);
      this.fail(e as HttpErrorResponse);
    }
  }
  private created(saved:BookDetail,epoch:number) {
    this.busy.set(false);
    if(epoch!==this.auth.epoch()) {
      this.createUncertain.set(true);this.photos.locked.set(true);
      this.toast.error('Phiên đăng nhập đã thay đổi. Kiểm tra sách đã lưu trước khi tiếp tục.');return;
    }
    this.handoff.put(saved);this.photos.markConsumed();this.accept(saved);
    this.toast.show(saved.publication==='PUBLISHED'?'Đã xuất bản sách.':'Đã lưu thay đổi. Sách chưa công khai.');
    void this.router.navigate(['/admin/sach', saved.id]);
  }
  private sendCreate() {
    if (!this.pendingCreate) return;
    const epoch=this.auth.epoch();
    this.api
      .create(this.pendingCreate)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (saved) => {
          this.created(saved,epoch);
        },
        error: (e) => {
          this.busy.set(false);
          const uncertain = e.status === 0 || e.status >= 500
            || (e.status === 409 && e.error?.error !== 'image_source_unverified');
          this.createUncertain.set(uncertain);
          this.photos.locked.set(uncertain);
          if (!uncertain) this.pendingCreate = null;
          this.fail(e);
        },
      });
  }
  fail(e: HttpErrorResponse, text = 'Chưa lưu được. Nội dung đang sửa được giữ nguyên.') {
    const body = e.error as AdminApiError | undefined;
    this.fields.set(body?.fieldErrors ?? {});
    if (e.status === 401) {
      this.needsLogin.set(true);
      this.toast.error('Phiên đã hết hạn. Đăng nhập lại ở đầu trang; nội dung đang sửa được giữ.');
      this.goTo('.reauth input');
      return;
    }
    if (e.status === 410) {
      this.photos.expired.set(true);
      this.photos.paused.set(true);
      this.toast.error('Phiên ảnh đã hết hạn. Bấm "Tạo lại phiên ảnh" ở khối Ảnh; thông tin sách vẫn được giữ.');
      return;
    }
    if (body?.error === 'image_source_unverified') {
      const {media = [], ...fields} = body.fieldErrors ?? {};
      this.fields.set(fields);
      const labels = media.map(role => MEDIA_LABELS[role as keyof typeof MEDIA_LABELS] ?? role).join(', ');
      this.toast.error(`Chưa thể xuất bản: ảnh chưa xác minh nguồn Drive${labels ? ' (' + labels + ')' : ''}. Bấm vào từng ảnh để nhập link Drive và xác minh; bạn vẫn có thể lưu sách ẩn.`);
      return;
    }
    if (this.createUncertain()) {
      this.toast.error('Chưa nhận được xác nhận lưu sách. Kiểm tra danh sách rồi thử lại đúng lần lưu này; thông tin và ảnh được giữ nguyên.');
      return;
    }
    if (this.updateUncertain()) {
      this.toast.error('Chưa xác định kết quả lưu. Kiểm tra kết quả ở đầu trang trước khi lưu tiếp; nội dung đang sửa được giữ.');
      return;
    }
    if (e.status === 409) {
      this.conflict.set(true);
      this.toast.error('Dữ liệu đã thay đổi ở nơi khác. Nội dung đang sửa vẫn được giữ; mở bản đã lưu ở đầu trang để đối chiếu.');
      return;
    }
    const refused = Object.entries(this.fields());
    this.toast.error([body?.message || text, ...refused.map(([key, messages]) => {
      const { label } = named(key);
      return `${label[0].toUpperCase()}${label.slice(1)}: ${messages.join(' ')}`;
    })].join(' '));
    if (refused.length) this.goTo(refused[0][0]);
  }
  /** Takes a field, or a selector, into view and puts the cursor there. */
  private goTo(key: string) {
    // The login fields, or a field locked while saving, are only there after the next render.
    afterNextRender(() => {
      const place = key.startsWith('.') ? key : FIELD_PLACES[key] ?? `[formControlName="${key}"]`;
      const target = this.element.nativeElement.querySelector<HTMLElement>(place);
      target?.scrollIntoView?.({ block: 'center' });
      target?.focus({ preventScroll: true });
    }, { injector: this.injector });
  }
  loginAgain() {
    if (this.busy()) return;
    this.busy.set(true);
    const v = this.loginForm.getRawValue();
    this.auth.login(v.email, v.password).subscribe({
      next: () => {
        this.loginForm.controls.password.reset();
        this.busy.set(false);
        this.needsLogin.set(false);
        this.toast.show('Đã đăng nhập lại. Kiểm tra rồi lưu khi sẵn sàng.');
        this.photos.resume();
      },
      error: () => {
        this.busy.set(false);
        this.toast.error('Đăng nhập chưa thành công. Nội dung sách vẫn được giữ.');
      },
    });
  }
  canLeave(): boolean | Promise<boolean> {
    if (this.busy() || this.photos.processing() ||
        this.photos.rows().some(row => row.state === 'removing' || row.state === 'uploading')) return false;
    return (
      (!this.form.dirty && !this.mediaDirty() && !this.createUncertain() && !this.updateUncertain()) ||
      typeof window === 'undefined' ||
      this.confirm.ask(discard('Nội dung sách đang nhập sẽ mất khi rời trang.'))
    );
  }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent) {
    if (this.form.dirty || this.mediaDirty() || this.busy()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
}
