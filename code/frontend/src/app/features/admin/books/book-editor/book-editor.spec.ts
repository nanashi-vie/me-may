import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { BookEditor } from './book-editor';
import { BookApi } from '../book-api';
import { TopicApi } from '../../topics/topic-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { BookDetail } from '../book.models';
import { HttpErrorResponse } from '@angular/common/http';
import { testBook } from '../book-test-fixture';
import { UploadItem } from '../book-upload-queue';
import { Toast } from '../../../../shared/toast/toast';
import { Confirm } from '../../../../shared/confirm/confirm';
const saved = {
  ...testBook(),
  publication: 'PUBLISHED',
  title: 'New',
  categoryCode: 'BOARD_BOOK',
  conditionNote: 'Actual',
  weightG: 250,
  priceMinVnd: 20000,
  priceMaxVnd: 30000,
} as BookDetail;
describe('BookEditor safe final saves', () => {
  let create: ReturnType<typeof vi.fn>, update: ReturnType<typeof vi.fn>, list: ReturnType<typeof vi.fn>, role: string;
  beforeEach(() => {
    localStorage.clear();
    role = 'OWNER';
    create = vi.fn(() => of(saved));
    update = vi.fn(() => of(saved));
    list = vi.fn(() => of({items:[],page:0,size:20,totalElements:0,totalPages:0}));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
        {
          provide: BookApi,
          useValue: { storageBoxes: () => of([10]),
            createStorageBox: (number: number) => of(number),
            titleDuplicate: () => of({duplicate:false}),
            create,
            update,
            list,
            cancelSession: () => of(null),
            session:()=>of({id:'session',state:'OPEN',media:[],expiresAt:''}),
            get: () => throwError(() => new HttpErrorResponse({ status: 404 })),
            taxonomy: () => of({ categories: [], ageGroups: [], bindings: [], readingLevels: [] }),
            audit: () => of({items:[],page:0,size:20,totalElements:0,totalPages:0}),
          },
        },
        { provide: TopicApi, useValue: { list: () => of([]) } },
        { provide: AuthService, useValue: { user: () => ({ role }), epoch:signal(0) } },
      ],
    });
  });
  function editor() {
    return TestBed.createComponent(BookEditor).componentInstance;
  }
  /** The newest message on screen. */
  const said = () => TestBed.inject(Toast).items()[0];
  /** The page itself, for what a press on a button does. */
  function page(book?: BookDetail) {
    const fixture = TestBed.createComponent(BookEditor);
    const e = fixture.componentInstance, root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    if (book) { e.accept(book); fixture.detectChanges(); }
    const labels = (selector: string) => [...root.querySelectorAll(selector)].map((b) => b.textContent!.trim());
    const press = async (label: string) => {
      ([...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === label) as HTMLButtonElement).click();
      await new Promise((done) => setTimeout(done));
      fixture.detectChanges();
    };
    const menu = async () => {
      (root.querySelector('.actions-menu-toggle') as HTMLButtonElement).click();
      fixture.detectChanges();
      return labels('.actions-menu .menu-item');
    };
    return { fixture, e, root, labels, press, menu };
  }
  function ready(e: BookEditor) {
    e.form.patchValue({
      title: 'New',
      internalNote: null,
      categoryCode: 'BOARD_BOOK',
      weightG: 250,
      priceMinVnd: 20000,
      priceMaxVnd: 30000,
    });
    e.photos.sessionId.set('session');
    e.photos.rows.set(
      ['FRONT', 'BACK'].map(
        (role, i) =>
          ({
            id: 'client' + i,
            role,
            mediaId: 'server' + i,
            state: 'READY',
            file: null,
            preview: '',
            progress: 100,
            error: '',
            alt: '',
            sourceRef: '',
            storedAlt: '',
            storedSource: '',
          }) as UploadItem,
      ),
    );
    e.confirmed.set(true);
  }
  it('restores ready LOCAL photos when the new-book route is reloaded', async () => {
    const key = 'memay.image-session.new';
    sessionStorage.setItem(key, JSON.stringify({ session: 'saved-session', roles: { request: 'FRONT' } }));
    try {
      const session = vi.spyOn(TestBed.inject(BookApi), 'session').mockReturnValue(of({
        id: 'saved-session', state: 'OPEN', expiresAt: '', media: [{
          id: 'photo', state: 'READY', contentPath: '/test-preview', provider: 'LOCAL',
          requestKey: 'request', jobId: 'job', jobStatus: 'READY',
          alt: null, sourceRef: null, width: 480, height: 600,
        }],
      }));
      const fixture = TestBed.createComponent(BookEditor);
      fixture.detectChanges();
      await vi.waitFor(() => expect(fixture.componentInstance.photos.assignments())
        .toEqual([{ mediaId: 'photo', role: 'FRONT' }]));
      expect(session).toHaveBeenCalledWith('saved-session');
    } finally {
      sessionStorage.removeItem(key);
    }
  });

  it('selects a newly created box and includes it in the book save', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const e = editor();
    ready(e);
    e.createStorageBox('1');
    expect(e.storageBoxes()).toEqual([1, 10]);
    expect(e.form.controls.storageBoxNumber.value).toBe(1);
    await e.save();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      write: expect.objectContaining({storageBoxNumber: 1}),
    }));
  });

  it.each([['Lưu', false], ['Lưu và xuất bản', true]])('with the switch on, %s opens the book right after this one once it is saved', async (label, publish) => {
    const navigate=vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);
    list.mockReturnValue(of({items:['7',saved.id,'92','93'].map(id=>({id})),page:0,size:20,totalElements:4,totalPages:1}));
    localStorage.setItem('memay.book-queue.v1', JSON.stringify({next:true}));
    const t=page({...saved,publication:'ARCHIVED',publishedAt:null});
    ready(t.e);
    const response=new Subject<BookDetail>();
    update.mockReturnValue(response);
    await t.press(label);
    expect(update.mock.calls[0][4]).toBe(publish);
    expect(navigate).not.toHaveBeenCalled();
    response.next(saved);
    await vi.waitFor(()=>expect(navigate).toHaveBeenCalledWith(['/admin/sach','92'],{queryParamsHandling:'preserve'}));
  });
  it('stays on the saved book while the switch is off', async () => {
    const navigate=vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);
    list.mockReturnValue(of({items:[{id:saved.id},{id:'92'}],page:0,size:20,totalElements:2,totalPages:1}));
    const t=page({...saved,publication:'ARCHIVED',publishedAt:null});ready(t.e);
    await t.press('Lưu');
    expect(update).toHaveBeenCalledTimes(1);expect(navigate).not.toHaveBeenCalled();
    expect(said()).toMatchObject({text:'Đã lưu thay đổi.'});
  });
  it('defaults language and makes private notes optional', () => {
    const fixture=TestBed.createComponent(BookEditor);const e=fixture.componentInstance;
    expect(e.form.controls.language.value).toBe('Tiếng Anh');ready(e);fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[formControlName="conditionGrade"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[formControlName="internalNote"]')).not.toBeNull();
    expect(e.missing(true)).toEqual([]);
    e.accept({...saved,language:null});expect(e.form.controls.language.value).toBeNull();
  });
  it('takes several photos at once', () => {
    const t=page();ready(t.e);t.fixture.detectChanges();
    expect(t.root.querySelector('input[type="file"][multiple]')).not.toBeNull();
    expect(t.root.querySelectorAll('.photo-tile')).toHaveLength(2);
  });
  it('sends one pooled stock and never sends legacy condition or variant fields', async () => {
    vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);
    const e=editor();ready(e);expect(e.form.controls.stock.value).toBe(1);
    e.form.controls.stock.setValue(3);await e.save(true);
    const write=create.mock.calls[0][0].write;
    expect(write.stock).toBe(3);expect(write.internalNote).toBeNull();
    expect(write).not.toHaveProperty('variants');expect(write).not.toHaveProperty('conditionNote');
    expect(write).not.toHaveProperty('conditionGrade');
  });
  it('has no Bộ sưu tập picker and sends an empty collectionIds the API ignores', async () => {
    vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);
    const fixture=TestBed.createComponent(BookEditor);const e=fixture.componentInstance;ready(e);fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Bộ sưu tập');
    expect(e.form.contains('collectionIds')).toBe(false);
    await e.save(true);
    expect(create.mock.calls[0][0].write.collectionIds).toEqual([]);
  });
  it('retains large stock and dirty values after a conflict',async()=>{
    const e=editor();e.accept({...saved,variants:[{id:'a',name:'A',stock:999999},{id:'b',name:'B',stock:999999}],totalStock:1999998});
    expect(e.form.controls.stock.value).toBe(1999998);expect(e.form.valid).toBe(true);
    e.form.controls.stock.setValue(1999997);e.form.markAsDirty();
    update.mockReturnValue(throwError(()=>new HttpErrorResponse({status:409})));
    await e.save(true);expect(e.form.controls.stock.value).toBe(1999997);expect(e.form.dirty).toBe(true);
  });
  it('explains unverified image sources without claiming a version conflict or losing edits',async()=>{
    const e=editor();e.accept({...saved,publication:'ARCHIVED'});ready(e);
    e.form.controls.title.setValue('Tên đang sửa');e.form.markAsDirty();e.confirmed.set(true);
    update.mockReturnValue(throwError(()=>new HttpErrorResponse({status:409,error:{
      error:'image_source_unverified',message:'Không thể thực hiện yêu cầu.',
      fieldErrors:{media:['BACK','FRONT','INSIDE_1','INSIDE_2','SPINE']},
    }})));
    await e.save(true);
    expect(said()).toMatchObject({tone:'error',text:expect.stringContaining('chưa xác minh nguồn Drive')});
    for(const label of ['Bìa','Lưng','Gáy','Nội dung 1','Nội dung 2'])expect(said().text).toContain(label);
    expect(e.conflict()).toBe(false);
    expect(e.fields()).not.toHaveProperty('media');
    expect(e.form.controls.title.value).toBe('Tên đang sửa');expect(e.form.dirty).toBe(true);
    expect(e.book()?.publication).toBe('ARCHIVED');
  });
  it('allows saving a new book hidden after publication was rejected for unverified sources',async()=>{
    vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);
    const e=editor();ready(e);
    create.mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:409,error:{
      error:'image_source_unverified',fieldErrors:{media:['FRONT','BACK']},
    }})));
    await e.save(true);
    expect(e.createUncertain()).toBe(false);expect(e.photos.locked()).toBe(false);
    expect(said().text).toContain('chưa xác minh nguồn Drive');
    await e.save(false);
    expect(create.mock.calls[1][0].publication).toBe('ARCHIVED');
  });
  it('calculates only on input edits and permits manual adjustments',()=>{
    const e=editor();e.accept({...saved,priceMinVnd:36450,priceMaxVnd:41918});
    expect(e.form.controls.priceMinVnd.value).toBe(36450);
    e.form.patchValue({unitPricePerKgVnd:80000,weightG:450});e.calculatePrices();
    expect(e.form.controls.priceMinVnd.value).toBe(36000);expect(e.form.controls.priceMaxVnd.value).toBe(42000);
    e.form.controls.priceMinVnd.setValue(36500);e.priceEdited('min');e.finishPrice('min');
    expect(e.form.controls.priceMinVnd.value).toBe(37000);expect(e.form.controls.priceMaxVnd.value).toBe(43000);
    e.form.controls.priceMaxVnd.setValue(44100);e.priceEdited('max');e.finishPrice('max');
    expect(e.form.controls.priceMaxVnd.value).toBe(45000);expect(e.form.controls.priceMinVnd.value).toBe(37000);
    e.photos.updates.next({...saved,version:1});
    expect(e.form.controls.priceMinVnd.value).toBe(37000);expect(e.form.controls.priceMaxVnd.value).toBe(45000);
    e.form.controls.unitPricePerKgVnd.setValue(null);e.calculatePrices();expect(e.form.controls.priceMaxVnd.value).toBe(45000);
  });
  it('completes an unpriced imported book without recalculating on photo upload',()=>{
    const e=editor();e.accept({...saved,publication:'ARCHIVED',priceMinVnd:null,priceMaxVnd:null,unitPricePerKgVnd:null,weightG:450});
    expect(e.form.controls.priceMinVnd.value).toBeNull();expect(e.form.controls.priceMaxVnd.value).toBeNull();expect(e.missing(true).map(m=>m.key)).toEqual(expect.arrayContaining(['priceMinVnd','priceMaxVnd']));
    e.form.controls.unitPricePerKgVnd.setValue(80000);e.calculatePrices();
    expect(e.form.controls.priceMinVnd.value).toBe(36000);expect(e.form.controls.priceMaxVnd.value).toBe(42000);
    e.form.controls.priceMaxVnd.setValue(44000);e.priceEdited('max');e.finishPrice('max');
    e.photos.updates.next({...saved,publication:'ARCHIVED',priceMinVnd:null,priceMaxVnd:null,weightG:450,version:1});
    expect(e.form.controls.priceMinVnd.value).toBe(36000);expect(e.form.controls.priceMaxVnd.value).toBe(44000);
  });
  it('shows duplicate warning without making the form invalid or blocking save',async()=>{
    vi.useFakeTimers();
    try {
      const fixture=TestBed.createComponent(BookEditor);const e=fixture.componentInstance;ready(e);
      vi.spyOn(TestBed.inject(BookApi),'titleDuplicate').mockReturnValue(of({duplicate:true}));
      e.form.controls.title.setValue('Duplicate');await vi.advanceTimersByTimeAsync(300);fixture.detectChanges();
      expect(e.titleWarning()).toContain('Tên sách đã tồn tại');expect(e.form.valid).toBe(true);
      expect(fixture.nativeElement.querySelector('.field-title.has-error')).not.toBeNull();
      vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);await e.save(true);expect(create).toHaveBeenCalledTimes(1);
    } finally {vi.useRealTimers();}
  });
  it('cancels stale title lookups and permits saving when the lookup fails',async()=>{
    vi.useFakeTimers();
    try {
      const e=editor();ready(e);const pending=new Subject<{duplicate:boolean}>();
      const lookup=vi.spyOn(TestBed.inject(BookApi),'titleDuplicate').mockReturnValue(pending);
      e.form.controls.title.setValue('First');await vi.advanceTimersByTimeAsync(300);
      e.form.controls.title.setValue('Second');pending.next({duplicate:true});expect(e.titleWarning()).toBe('');
      lookup.mockReturnValue(throwError(()=>new HttpErrorResponse({status:503})));
      await vi.advanceTimersByTimeAsync(300);expect(e.titleWarning()).toContain('Chưa kiểm tra');expect(e.form.valid).toBe(true);
    } finally {vi.useRealTimers();}
  });
  it('posts a complete final request once and opens the saved book', async () => {
    const pending = new Subject<BookDetail>();
    create.mockReturnValue(pending);
    const e = editor();
    ready(e);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await e.save(true);
    await e.save(true);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toMatchObject({
      uploadSessionId: 'session',
      confirmedActualCopy: true,
      media: [
        { mediaId: 'server0', role: 'FRONT' },
        { mediaId: 'server1', role: 'BACK' },
      ],
      write: { priceMinVnd: 20000, priceMaxVnd: 30000, weightG: 250 },
    });
    pending.next(saved);
    expect(navigate).toHaveBeenCalledWith(['/admin/sach', saved.id]);
  });
  it('retries the identical final payload after a lost response and preserves fields', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const e = editor();
    ready(e);
    e.form.markAsDirty();
    await e.save(true);
    const original = create.mock.calls[0][0];
    await e.save(true);
    expect(create).toHaveBeenCalledTimes(1);
    expect(e.createUncertain()).toBe(true);
    expect(e.photos.locked()).toBe(true);
    await e.retryCreate();
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1][0]).toBe(original);
    expect(e.form.controls.title.value).toBe('New');
  });
  it('requires actual-copy confirmation and ready front/back; staff cannot write', async () => {
    const e = editor();
    ready(e);
    e.confirmed.set(false);
    await e.save(true);
    expect(create).not.toHaveBeenCalled();
    e.confirmed.set(true);
    e.photos.rows.update((r) => r.slice(0, 1));
    await e.save(true);
    expect(create).not.toHaveBeenCalled();
    role = 'STAFF';
    const staff = editor();
    ready(staff);
    await staff.save(true);
    expect(create).not.toHaveBeenCalled();
  });
  it('preserves dirty content on a conflict and expired login', async () => {
    const e = editor();
    e.accept(saved);
    e.form.controls.title.setValue('Changed');
    e.form.markAsDirty();
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    await e.save(true);
    expect(e.form.dirty).toBe(true);
    expect(e.form.controls.title.value).toBe('Changed');
    expect(e.conflict()).toBe(true);
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    await e.save(true);
    expect(e.needsLogin()).toBe(true);
  });
  it('never creates a new book when an existing route failed to load', async () => {
    (TestBed.inject(ActivatedRoute).snapshot.paramMap as unknown as Map<string, string>).set(
      'id',
      'missing',
    );
    const e = editor();
    e.ngOnInit();
    ready(e);
    await e.save(true);
    expect(create).not.toHaveBeenCalled();
  });
  it('warns before leaving unsaved text or photos', async () => {
    const e = editor();
    ready(e);
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockResolvedValue(false);
    expect(await e.canLeave()).toBe(false);
    const event = new Event('beforeunload', { cancelable: true });
    e.beforeUnload(event as BeforeUnloadEvent);
    expect(event.defaultPrevented).toBe(true);
  });
  it('exposes photo renewal when the final request expires after images were ready', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 410 })));
    const e = editor();
    ready(e);
    await e.save(true);
    expect(e.photos.expired()).toBe(true);
    expect(e.photos.paused()).toBe(true);
    expect(e.form.controls.title.value).toBe('New');
    expect(e.createUncertain()).toBe(false);
  });
  it('does not accept or navigate a publish response from an earlier login',async()=>{
    const pending=new Subject<BookDetail>();create.mockReturnValueOnce(pending);
    const e=editor();ready(e);await e.save(true);
    const auth=TestBed.inject(AuthService);(auth.epoch as any).set(1);
    pending.next(saved);pending.complete();expect(e.book()).toBeNull();expect(e.createUncertain()).toBe(true);
    expect(said().text).toContain('Phiên đăng nhập đã thay đổi');
  });
  it('saves a title-only new book as ARCHIVED using an empty upload session',async()=>{
    const e=editor();e.form.controls.title.setValue('Unfinished');
    const session=vi.fn(()=>of({id:'empty-session',state:'OPEN',expiresAt:'',media:[]}));
    (TestBed.inject(BookApi) as any).createSession=session;
    create.mockReturnValue(of({...saved,publication:'ARCHIVED',publishedAt:null}));
    vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);
    await e.save();
    expect(create.mock.calls[0][0]).toMatchObject({publication:'ARCHIVED',uploadSessionId:'empty-session',media:[],confirmedActualCopy:false,write:{title:'Unfinished',weightG:null}});
    expect(TestBed.inject(Toast).message() ?? '').not.toContain('Đã xuất bản');
  });
  it('checks consumed session before retry and opens the confirmed record without another create',async()=>{
    create.mockReturnValue(throwError(()=>new HttpErrorResponse({status:0})));
    const e=editor();ready(e);await e.save(true);
    vi.spyOn(TestBed.inject(BookApi),'session').mockReturnValue(of({id:'session',state:'CONSUMED',bookId:saved.id,media:[],expiresAt:''}));
    vi.spyOn(TestBed.inject(BookApi),'get').mockReturnValue(of(saved));
    vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);
    await e.retryCreate();expect(create).toHaveBeenCalledTimes(1);expect(e.book()?.id).toBe(saved.id);expect(TestBed.inject(Toast).message()).toContain('Đã xuất bản');
  });
  it('keeps dirty media metadata inside the aggregate update when publication fails',async()=>{
    const e=editor();e.accept({...saved,publication:'ARCHIVED',media:[{id:'front',role:'FRONT',alt:'Old',sourceRef:null,contentPath:'/a'},{id:'back',role:'BACK',alt:null,sourceRef:null,contentPath:'/b'}]});
    e.confirmed.set(true);e.photos.setMetadata(e.photos.rows()[0].id,'alt','New private description');
    const metadata=vi.fn(()=>of(saved));(TestBed.inject(BookApi) as any).updateMedia=metadata;
    update.mockReturnValue(throwError(()=>new HttpErrorResponse({status:400})));
    await e.save(true);
    expect(metadata).not.toHaveBeenCalled();expect(update.mock.calls[0][6]).toEqual([{mediaId:'front',alt:'New private description',sourceRef:null}]);
    expect(e.photos.rows()[0].alt).toBe('New private description');expect(e.book()?.version).toBe(saved.version);
  });
  it('checks a committed update after its response is lost before allowing another mutation',async()=>{
    const e=editor();e.accept(saved);e.form.controls.title.setValue('Changed');e.form.markAsDirty();
    update.mockReturnValue(throwError(()=>new HttpErrorResponse({status:0})));
    await e.save();await e.save();expect(update).toHaveBeenCalledTimes(1);expect(e.updateUncertain()).toBe(true);
    vi.spyOn(TestBed.inject(BookApi),'get').mockReturnValue(of({...saved,title:'Changed',version:saved.version+1}));
    await e.reconcileUpdate();expect(e.updateUncertain()).toBe(false);expect(e.book()?.version).toBe(saved.version+1);expect(e.form.dirty).toBe(false);
  });
  it('preserves edits when the uncertain saved record contains a different change',async()=>{
    const e=editor();e.accept(saved);e.form.controls.title.setValue('Local');e.form.markAsDirty();
    update.mockReturnValue(throwError(()=>new HttpErrorResponse({status:0})));await e.save();
    vi.spyOn(TestBed.inject(BookApi),'get').mockReturnValue(of({...saved,title:'Other owner',version:saved.version+1}));
    await e.reconcileUpdate();expect(e.form.controls.title.value).toBe('Local');expect(e.form.dirty).toBe(true);expect(e.updateUncertain()).toBe(true);
  });
  it('returns to the filtered list only after a successful save', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const e = editor();
    e.accept(saved);
    e.form.controls.title.setValue('Changed');
    update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({status:400})));
    await e.save(false, true);
    expect(navigate).not.toHaveBeenCalled();
    expect(e.form.controls.title.value).toBe('Changed');
    await e.save(false, true);
    expect(navigate).toHaveBeenCalledWith(['/admin/sach'], {
      queryParamsHandling:'preserve', state:{savedBookId:saved.id, returnScroll:0},
    });
  });
  it('keeps the bar to the save buttons and puts the rest in its menu', async () => {
    const t=page();
    expect(t.labels('.save-actions button')).toEqual(['Lưu','Lưu và xuất bản']);
    expect(t.root.querySelector('.actions-menu-toggle')).toBeNull();
    expect(t.root.textContent).not.toContain('Làm mới thể loại');
    t.e.accept({...saved,publication:'ARCHIVED',publishedAt:'2026-11-01T00:00:00Z'});t.fixture.detectChanges();
    expect(t.root.querySelector('.editor-bar')!.textContent).toContain('Đang ẩn');
    expect(t.labels('.save-actions button')).toEqual(['Lưu','Lưu và xuất bản']);
    expect(await t.menu()).toEqual(['Lưu và quay lại','Xem trước']);
    t.e.accept(saved);t.fixture.detectChanges();
    const bar=t.root.querySelector('.editor-bar')!.textContent;
    for(const word of [saved.title!,saved.bookCode,'Đã xuất bản'])expect(bar).toContain(word);
    expect(t.root.textContent).not.toContain('Phiên bản');
    expect(t.labels('.save-actions button')).toEqual(['Lưu']);
    expect(t.labels('.actions-menu .menu-item')).toEqual(['Lưu và quay lại','Xem trước','Ẩn sách']);
    const opened=vi.spyOn(window,'open').mockReturnValue(null);
    await t.press('Xem trước');
    expect(opened).toHaveBeenCalledExactlyOnceWith(`/admin/sach/${saved.id}/xem-truoc`,'_blank','noopener');
  });
  it('hides a published book after a yes, and only when nothing is left unsaved', async () => {
    const hidden={...saved,publication:'ARCHIVED' as const,version:saved.version+1};
    const publication=vi.fn(()=>of(hidden));(TestBed.inject(BookApi) as any).publication=publication;
    const ask=vi.spyOn(TestBed.inject(Confirm),'ask').mockResolvedValue(false);
    const t=page(saved);
    t.e.form.markAsDirty();await t.menu();await t.press('Ẩn sách');
    expect(ask).not.toHaveBeenCalled();expect(said()).toMatchObject({text:'Lưu thay đổi trước khi ẩn sách.',tone:'error'});
    t.e.form.markAsPristine();await t.menu();await t.press('Ẩn sách');
    expect(ask).toHaveBeenCalledTimes(1);expect(publication).not.toHaveBeenCalled();
    ask.mockResolvedValue(true);await t.menu();await t.press('Ẩn sách');
    expect(publication).toHaveBeenCalledExactlyOnceWith(saved.id,saved.version,'ARCHIVED',false);
    expect(t.e.book()?.publication).toBe('ARCHIVED');expect(said().text).toBe('Đã ẩn sách.');
  });
  it('names what is missing in the order of the page, marks it and goes to the first one', async () => {
    const t=page({...saved,publication:'ARCHIVED',categoryCode:'PICTURE_BOOK',binding:null,priceMinVnd:null,priceMaxVnd:null});
    ready(t.e);t.e.form.patchValue({categoryCode:'PICTURE_BOOK',binding:null,priceMinVnd:null,priceMaxVnd:null});
    t.e.photos.rows.update(rows=>rows.slice(0,1));t.e.confirmed.set(false);t.fixture.detectChanges();
    await t.press('Lưu và xuất bản');
    expect(update).not.toHaveBeenCalled();
    expect(said()).toMatchObject({text:'Còn thiếu: ảnh lưng, xác nhận bộ ảnh, giá từ, giá đến, kiểu bìa.',tone:'error'});
    expect(t.root.querySelector('.field-price-min.has-error')).not.toBeNull();
    expect(t.root.querySelector('.photo-add.lacking')).not.toBeNull();
    expect(document.activeElement).toBe(t.root.querySelector('.photo-add input'));
    for(const [field,value] of [['priceMinVnd','20000'],['priceMaxVnd','30000']]){
      const input=t.root.querySelector<HTMLInputElement>(`[formControlName="${field}"]`)!;
      input.value=value;input.dispatchEvent(new Event('input'));
    }
    t.fixture.detectChanges();
    expect(t.root.querySelector('.field-price-min.has-error')).toBeNull();
    // Saving without publishing asks for none of this.
    await t.press('Lưu');expect(update).toHaveBeenCalledTimes(1);
  });
  it('names the fields to correct', async () => {
    const e=editor();e.accept({...saved,publication:'ARCHIVED'});
    e.form.patchValue({stock:-1,priceMinVnd:50000,priceMaxVnd:20000,readingVideoUrl:'http://video'});
    await e.save();
    expect(update).not.toHaveBeenCalled();
    expect(said()).toMatchObject({text:'Kiểm tra lại: giá đến, tồn kho, link video.',tone:'error'});
  });
  it('asks for a title or a photo before the first save', async () => {
    const e=editor();await e.save();
    expect(create).not.toHaveBeenCalled();
    expect(said()).toMatchObject({text:'Nhập tên sách hoặc thêm ảnh trước khi lưu.',tone:'error'});
  });
  it.each([
    [{state:'uploading'},'Ảnh đang tải lên. Chờ xong rồi lưu.'],
    [{state:'error'},'Có ảnh chưa tải được. Bấm vào ảnh báo lỗi để thử lại hoặc gỡ.'],
    [{pendingLocal:true},'Ảnh mới chưa gắn vào sách. Bấm "Gắn tất cả ảnh vào sách" ở khối Ảnh.'],
  ] as [Partial<UploadItem>,string][])('says why photos hold the save back: %o', async (row,text) => {
    const e=editor();e.accept({...saved,publication:'ARCHIVED'});ready(e);
    e.photos.rows.update(rows=>rows.map((r,i)=>i?r:{...r,...row}));
    await e.save();
    expect(update).not.toHaveBeenCalled();expect(said()).toMatchObject({text,tone:'error'});
  });
  it('offers the saved copy in another tab only after a conflict', async () => {
    const t=page(saved);
    expect(t.root.textContent).not.toContain('Mở bản đã lưu');
    update.mockReturnValue(throwError(()=>new HttpErrorResponse({status:409})));
    await t.press('Lưu');
    const link=[...t.root.querySelectorAll('a')].find(a=>a.textContent!.includes('Mở bản đã lưu'))!;
    expect(link.getAttribute('href')).toBe('/admin/sach/'+saved.id);expect(link.target).toBe('_blank');
    expect(said()).toMatchObject({tone:'error'});
  });
  it('puts the cursor in the login form when the session ran out while saving', async () => {
    const t=page(saved);
    update.mockReturnValue(throwError(()=>new HttpErrorResponse({status:401})));
    await t.press('Lưu');
    expect(document.activeElement).toBe(t.root.querySelector('.reauth input'));
    expect(said()).toMatchObject({text:expect.stringContaining('Đăng nhập lại ở đầu trang'),tone:'error'});
  });
  it('says which fields the server refused', async () => {
    const e=editor();e.accept(saved);
    update.mockReturnValue(throwError(()=>new HttpErrorResponse({status:400,error:{message:'Dữ liệu chưa hợp lệ.',fieldErrors:{isbn:['ISBN không đúng.']}}})));
    await e.save();
    expect(said()).toMatchObject({text:'Dữ liệu chưa hợp lệ. ISBN: ISBN không đúng.',tone:'error'});
  });
  it('shows STAFF the book without any way to change it', () => {
    role='STAFF';const t=page(saved);
    expect(t.labels('.save-actions button')).toEqual([]);
    expect(t.root.querySelector('app-book-queue')).toBeNull();
    expect(t.root.textContent).toContain('Chỉ chủ tiệm được thêm và sửa sách');
  });
  it('sends content and selected features with one atomic publish update',async()=>{
    const e=editor();e.accept({...saved,publication:'ARCHIVED',media:[
      {id:'front',role:'FRONT',alt:null,sourceRef:null,contentPath:'/a'},
      {id:'back',role:'BACK',alt:null,sourceRef:null,contentPath:'/b'}]});
    e.form.controls.featureCodes.setValue(['SPIN','SOUND']);e.confirmed.set(true);
    await e.save(true);
    expect(update.mock.calls[0]).toEqual([saved.id,saved.version,expect.objectContaining({featureCodes:['SPIN','SOUND']}),undefined,true,true,[]]);
  });
  it('keeps hidden weight optional and prevents publishing without it',async()=>{
    const e=editor();e.accept({...saved,publication:'ARCHIVED',weightG:null});
    expect(e.form.valid).toBe(true);await e.save(true);expect(update).not.toHaveBeenCalled();
    await e.save();expect(update).toHaveBeenCalledTimes(1);
  });
  it('saves an old published book that never had a weight or binding, but never clears them',async()=>{
    const old={...saved,publication:'PUBLISHED' as const,categoryCode:'PICTURE_BOOK' as const,binding:null,weightG:null};
    const e=editor();e.accept(old);e.form.controls.stock.setValue(2);
    await e.save();expect(update).toHaveBeenCalledTimes(1);
    const full=editor();full.accept({...old,binding:'PAPERBACK',weightG:250});full.form.controls.weightG.setValue(null);
    await full.save();expect(update).toHaveBeenCalledTimes(1);
    expect(said()).toMatchObject({text:'Còn thiếu: trọng lượng.',tone:'error'});
  });
  it('limits features to three and lets the owner promote the first tag',()=>{
    const e=editor();e.toggleFeature('SOUND',true);e.toggleFeature('FLAP',true);e.toggleFeature('SLIDE',true);e.toggleFeature('SPIN',true);
    expect(e.form.controls.featureCodes.value).toEqual(['SOUND','FLAP','SLIDE']);
    e.prioritizeFeature('SLIDE');expect(e.form.controls.featureCodes.value).toEqual(['SLIDE','SOUND','FLAP']);
    e.toggleFeature('SOUND',false);expect(e.form.controls.featureCodes.value).toEqual(['SLIDE','FLAP']);
  });
  it('renders modern admin fields with notched outline field labels and custom Picture book submenu', () => {
    const fixture = TestBed.createComponent(BookEditor);
    const e = fixture.componentInstance;
    fixture.detectChanges();
    e.taxonomy.set({
      categories: [
        { code: 'BOARD_BOOK', label: 'Board book', sortOrder: 0 },
        { code: 'PICTURE_BOOK', label: 'Picture book', sortOrder: 1 },
      ],
      ageGroups: [],
      bindings: [
        { code: 'PAPERBACK', label: 'Paperback', sortOrder: 0 },
        { code: 'HARDCOVER', label: 'Hardcover', sortOrder: 1 },
      ],
      readingLevels: [],
    });
    fixture.detectChanges();
    const titleInput = fixture.nativeElement.querySelector('input[formControlName="title"]');
    const titleField = titleInput?.closest('.admin-field');
    expect(titleField).not.toBeNull();
    expect(titleField?.querySelector('.field-label')?.textContent).toContain('Tên sách');
    const categoryField = fixture.nativeElement.querySelector('.field-category');
    expect(categoryField).not.toBeNull();
    expect(categoryField?.querySelector('.field-label')?.textContent).toContain('Thể loại');

    const trigger = categoryField.querySelector('.dropdown-trigger') as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();
    expect(categoryField.querySelector('.dropdown-popover')).not.toBeNull();

    const submenuWrap = categoryField.querySelector('.dropdown-submenu-wrap') as HTMLElement;
    submenuWrap.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    const submenuItems = Array.from(categoryField.querySelectorAll('.dropdown-submenu .dropdown-item')) as HTMLButtonElement[];
    expect(submenuItems.map((b) => b.querySelector('.item-text')?.textContent?.trim() ?? b.textContent?.trim())).toEqual([
      'Chưa xác định',
      'Paperback',
      'Hardcover',
    ]);

    submenuItems[1].click();
    fixture.detectChanges();
    expect(e.form.controls.categoryCode.value).toBe('PICTURE_BOOK');
    expect(e.form.controls.binding.value).toBe('PAPERBACK');
    expect(trigger.textContent).toContain('Picture book · Paperback');
  });
});
