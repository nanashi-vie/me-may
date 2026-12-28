import { provideHttpClient } from '@angular/common/http';
import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { AuthService } from '../../../../core/auth/auth.service';
import { DriveBatchView, MediaRole } from '../book.models';
import { BookMediaPanel } from './book-media-panel';
import { BookUploadQueue } from '../book-upload-queue';
import { BookApi } from '../book-api';
import { testBook } from '../book-test-fixture';
import { Toast } from '../../../../shared/toast/toast';
// jsdom has no modal dialogs. Test files share one page, so what was there comes back afterwards.
const nativeDialog = { showModal: HTMLDialogElement.prototype.showModal, close: HTMLDialogElement.prototype.close };
afterAll(() => { Object.assign(HTMLDialogElement.prototype, nativeDialog); });
beforeAll(() => {
 HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
 HTMLDialogElement.prototype.close = function () {
  if (!this.hasAttribute('open')) return;
  this.removeAttribute('open'); this.dispatchEvent(new Event('close'));
 };
});

describe('BookMediaPanel protected thumbnails',()=>{
 beforeEach(()=>TestBed.configureTestingModule({providers:[provideHttpClient(),BookUploadQueue,{provide:BookApi,useValue:{cancelSession:()=>of(null)}}]}));
 it('requests small server images in the row and the full one only on open',()=>{
  const photos=TestBed.inject(BookUploadQueue);photos.configure({...testBook(),media:[{id:'photo-1',role:'FRONT',alt:'Bìa',sourceRef:null,contentPath:'/api/v1/admin/books/1/media/FRONT/content'}]});
  const fixture=TestBed.createComponent(BookMediaPanel);fixture.detectChanges();
  const root=fixture.nativeElement as HTMLElement;const image=root.querySelector('.photo-tile img')!;
  expect(image.getAttribute('src')).toContain('size=320');
  expect(image.getAttribute('loading')).toBe('lazy');expect(image.getAttribute('decoding')).toBe('async');
  expect(root.querySelector('dialog img')).toBeNull();
  const dialog=root.querySelector('dialog') as HTMLDialogElement;
  (root.querySelector('.photo-open') as HTMLButtonElement).click();fixture.detectChanges();
  const full=root.querySelector('dialog img')!;
  expect(full.getAttribute('src')).not.toContain('size=320');
  expect(dialog.hasAttribute('open')).toBe(true);
  (root.querySelector('.photo-close') as HTMLButtonElement).click();fixture.detectChanges();
  expect(root.querySelector('dialog img')).toBeNull();
 });
 it('keeps blob previews local',()=>{
  const photos=TestBed.inject(BookUploadQueue);photos.configure({...testBook(),media:[{id:'photo-1',role:'FRONT',alt:'Bìa',sourceRef:null,contentPath:'/api/v1/admin/books/1/media/FRONT/content'}]});
  photos.rows.update(rows=>rows.map(r=>({...r,preview:'blob:local-fixture'})));
  const fixture=TestBed.createComponent(BookMediaPanel);fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.photo-tile img').getAttribute('src')).toBe('blob:local-fixture');
 });
});

describe('Drive import through the photo panel',()=>{
 afterEach(()=>sessionStorage.clear());
 it('matches shuffled existing photos, requires an explicit ambiguous pair and confirms without uploading again',async()=>{
  sessionStorage.clear();
  const ready:DriveBatchView={id:'match',mode:'MATCH',state:'READY',expiresAt:'2099-01-01',digest:'d',bookVersion:0,selections:[],items:[
   {id:'back',fileId:'back-file',state:'READY',errorCode:null,mediaId:null,contentPath:null,candidates:['b']},
   {id:'cover',fileId:'cover-file',state:'READY',errorCode:null,mediaId:null,contentPath:null,candidates:['a','b']},
  ]};
  const api={capabilities:()=>of({provider:'LOCAL',revision:'LOCAL:v1',formats:['image/jpeg'],maxBytes:10485760}),
   createDriveBatch:vi.fn((_input:unknown)=>of(ready)),
   confirmDriveBatch:vi.fn((_id:string,input:any)=>of({...ready,state:'CONFIRMED',bookVersion:1,selections:input.selections})),
  };
  TestBed.configureTestingModule({providers:[provideHttpClient(),BookUploadQueue,
   {provide:BookApi,useValue:api},{provide:AuthService,useValue:{user:signal({id:1,role:'OWNER'}),epoch:signal(1)}}]});
  const q=TestBed.inject(BookUploadQueue);q.configure({...testBook(),media:[
   {id:'a',role:'FRONT',provider:'LOCAL',alt:null,sourceRef:null,contentPath:'/cover'},
   {id:'b',role:'BACK',provider:'LOCAL',alt:null,sourceRef:null,contentPath:'/back'},
  ]});
  const f=TestBed.createComponent(BookMediaPanel);f.detectChanges();
  const panel=f.componentInstance,root=f.nativeElement as HTMLElement;
  panel.setBatch('back-file,cover-file');await panel.matchSources();f.detectChanges();
  expect(api.createDriveBatch.mock.calls[0][0]).toMatchObject({mode:'MATCH',bookId:'1',bookVersion:0,sessionId:null,
   fileIds:['back-file','cover-file'],targets:[{mediaId:'a'},{mediaId:'b'}]});
  const selects=Array.from(root.querySelectorAll('.drive-item select')) as HTMLSelectElement[];
  expect(selects.map(s=>s.value)).toEqual(['b','']);expect(panel.drive.canConfirm()).toBe(true);
  selects[1].value='b';selects[1].dispatchEvent(new Event('change'));f.detectChanges();
  expect(panel.drive.canConfirm()).toBe(false);
  expect(root.querySelector('.drive-panel .error')?.textContent).toContain('một ảnh khác nhau');
  selects[1].value='a';selects[1].dispatchEvent(new Event('change'));f.detectChanges();
  expect(root.querySelectorAll('.drive-item img')).toHaveLength(0);
  expect(root.querySelectorAll('.photo-tile img')).toHaveLength(2);
  await panel.drive.confirm();f.detectChanges();
  expect(root.querySelectorAll('.drive-item')).toHaveLength(0);
  expect(root.querySelector('.drive-panel')?.textContent).toContain('2/2');
  expect(q.persisted()?.version).toBe(1);
  expect(q.sorted().map(row=>[row.role,row.mediaId,row.sourceStatus,row.sourceFile])).toEqual([
   ['FRONT','a','VERIFIED','cover-file'],['BACK','b','VERIFIED','back-file'],
  ]);
  expect(q.sessionId()).toBeNull();expect(q.pending()).toBe(false);
 });
 it('keeps visible roles in sync from READY through refresh, confirmation and attaching five photos',async()=>{
  sessionStorage.clear();
  let book=testBook();
  const ready:DriveBatchView={id:'batch',mode:'IMPORT',state:'READY',expiresAt:'2099-01-01',digest:'digest',bookVersion:null,selections:[],
   items:Array.from({length:5},(_,i)=>({id:'item-'+i,fileId:'file-'+i,state:'READY',errorCode:null,mediaId:'media-'+i,
    contentPath:'/preview/'+i,candidates:['media-'+i]}))};
  let confirmed=false;
  const api={
   capabilities:()=>of({provider:'LOCAL',revision:'LOCAL:v1',formats:['image/jpeg'],maxBytes:10485760}),
   createSession:()=>of({id:'session',state:'OPEN',media:[]}),
   createDriveBatch:()=>of({...ready,state:'PROCESSING',items:ready.items.map(item=>({...item,state:'DOWNLOADING',candidates:[]}))}),
   driveBatch:()=>of(ready),
   confirmDriveBatch:vi.fn((_id:string,input:any)=>{confirmed=true;return of({...ready,state:'CONFIRMED',selections:input.selections});}),
   commitReplacement:vi.fn((_book:string,id:string,input:{version:number;role:MediaRole})=>{
    expect(confirmed).toBe(true);expect(input.version).toBe(book.version);
    book={...book,version:book.version+1,media:[...book.media,{id,role:input.role,provider:'LOCAL',alt:null,sourceRef:null,contentPath:'/attached/'+id}]};
    return of(book);
   }),
  };
  TestBed.configureTestingModule({providers:[provideHttpClient(),BookUploadQueue,{provide:BookApi,useValue:api},
   {provide:AuthService,useValue:{user:signal({id:1,role:'OWNER'}),epoch:signal(1)}}]});
  const q=TestBed.inject(BookUploadQueue);q.configure(book);
  const f=TestBed.createComponent(BookMediaPanel);f.detectChanges();
  const panel=f.componentInstance,root=f.nativeElement as HTMLElement;
  const button=(label:string)=>Array.from(root.querySelectorAll('button')).find(b=>b.textContent?.trim()===label)!;
  const input=root.querySelector('textarea')!;
  input.value='file-0,file-1,file-2,file-3,file-4';input.dispatchEvent(new Event('input'));
  await panel.importSources();f.detectChanges();
  expect(root.querySelectorAll('.drive-item select')).toHaveLength(0);
  button('Làm mới tiến độ').click();
  await vi.waitFor(()=>expect(panel.drive.view()?.state).toBe('READY'));f.detectChanges();
  const selects=Array.from(root.querySelectorAll('.drive-item select')) as HTMLSelectElement[];
  expect(selects.map(s=>s.value)).toEqual(['FRONT','BACK','SPINE','INSIDE_1','INSIDE_2']);
  for(const [i,role] of [[0,'BACK'],[1,'FRONT']] as const){selects[i].value=role;selects[i].dispatchEvent(new Event('change'));f.detectChanges();}
  button('Làm mới tiến độ').click();await Promise.resolve();f.detectChanges();
  expect(selects.map(s=>s.value)).toEqual(['BACK','FRONT','SPINE','INSIDE_1','INSIDE_2']);
  expect(button('Xác nhận các ảnh đã chọn').disabled).toBe(false);
  expect(api.commitReplacement).not.toHaveBeenCalled();
  button('Xác nhận các ảnh đã chọn').click();
  await vi.waitFor(()=>expect(panel.drive.view()?.state).toBe('CONFIRMED'));f.detectChanges();
  expect(root.querySelectorAll('.drive-item')).toHaveLength(0);
  expect(root.querySelector('.drive-panel')?.textContent).toContain('5/5');
  expect(button('Gắn tất cả ảnh vào sách')).toBeDefined();
  expect(q.sorted().map(row=>[row.mediaId,row.role,row.pendingLocal,row.sourceStatus])).toEqual([
   ['media-1','FRONT',true,'VERIFIED'],['media-0','BACK',true,'VERIFIED'],['media-2','SPINE',true,'VERIFIED'],
   ['media-3','INSIDE_1',true,'VERIFIED'],['media-4','INSIDE_2',true,'VERIFIED'],
  ]);
  expect(api.commitReplacement).not.toHaveBeenCalled();
  expect(root.querySelectorAll('button')).not.toContainEqual(expect.objectContaining({textContent:'Gắn ảnh vào sách'}));
  button('Gắn tất cả ảnh vào sách').click();
  await vi.waitFor(()=>expect(q.pending()).toBe(false));f.detectChanges();
  expect(q.persisted()?.media).toHaveLength(5);expect(q.persisted()?.version).toBe(5);
  expect(q.pending()).toBe(false);expect(q.ready()).toBe(true);
  expect(panel.drive.thumbnail(ready.items[0])).toBe('/attached/media-0?v=2&size=320');
 });
});

describe('photo panel accessible order and readonly mode',()=>{
 function setup(){
  TestBed.configureTestingModule({providers:[provideHttpClient(),BookUploadQueue,{provide:BookApi,useValue:{cancelSession:()=>of(null)}}]});
  const q=TestBed.inject(BookUploadQueue);q.configure({...testBook(),media:[{id:'a',role:'FRONT',alt:'Cover',sourceRef:null,contentPath:'/a'},{id:'b',role:'BACK',alt:'Back',sourceRef:null,contentPath:'/b'}]});
  const f=TestBed.createComponent(BookMediaPanel);f.detectChanges();return{q,f};
 }
 it('sends one automatic matching request and keeps single-image verification separate', async () => {
  const { q, f } = setup();
  q.rows.update(rows => rows.map(row => ({ ...row, provider: 'LOCAL' })));
  const panel = f.componentInstance;
  const submit = vi.spyOn(panel.drive, 'submit').mockResolvedValue(undefined);
  const verify = vi.spyOn(q, 'verifySource').mockResolvedValue(true);
  panel.setBatch('file_a, file_b');
  await panel.matchSources();
  expect(submit).toHaveBeenCalledExactlyOnceWith('MATCH', 'file_a, file_b');
  expect(verify).not.toHaveBeenCalled();
 });
 it('offers Drive import when editing a saved book without photos',()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),BookUploadQueue,{provide:BookApi,useValue:{cancelSession:()=>of(null)}}]});
  const q=TestBed.inject(BookUploadQueue);
  q.configure({...testBook(),media:[]});
  const f=TestBed.createComponent(BookMediaPanel);
  f.detectChanges();
  const input=f.nativeElement.querySelector('.drive-panel textarea') as HTMLTextAreaElement;
  input.value='https://drive.google.com/file/d/file_a/view';
  input.dispatchEvent(new Event('input'));f.detectChanges();
  const button=Array.from(f.nativeElement.querySelectorAll('.drive-panel button') as NodeListOf<HTMLButtonElement>)
   .find(button=>button.textContent?.includes('Tải ảnh từ Drive'));
  expect(button).toBeDefined();expect(button?.disabled).toBe(false);
 });
 const open=(f:ReturnType<typeof setup>['f'],index=0)=>{
  (f.nativeElement.querySelectorAll('.photo-open')[index] as HTMLButtonElement).click();f.detectChanges();
  return f.nativeElement.querySelector('dialog') as HTMLDialogElement;
 };
 it('keeps the row to pictures with their role; everything else is in the dialog of one photo',()=>{
  const {q,f}=setup();const root=f.nativeElement as HTMLElement;
  expect([...root.querySelectorAll('.photo-tile .photo-role')].map(e=>e.textContent!.trim())).toEqual(['Bìa','Lưng']);
  expect(root.querySelectorAll('.photo-row select, .photo-row fieldset')).toHaveLength(0);
  const dialog=open(f);
  const role=dialog.querySelector('select')!;expect(role.value).toBe('FRONT');
  role.value='BACK';role.dispatchEvent(new Event('change'));f.detectChanges();
  expect(q.assignments()).toEqual([{mediaId:'b',role:'FRONT'},{mediaId:'a',role:'BACK'}]);
  expect(root.querySelector('[aria-live]')?.textContent).toContain('vai trò Lưng');
  // Still the same photo.
  expect(dialog.querySelector('img')!.getAttribute('src')).toContain('/a');expect(dialog.querySelector('select')!.value).toBe('BACK');
  const alt=dialog.querySelector('.photo-alt input') as HTMLInputElement;
  alt.value='Bìa sau';alt.dispatchEvent(new Event('input'));
  expect(q.rows().find(row=>row.mediaId==='a')!.alt).toBe('Bìa sau');
 });
 it('stays on the photo that replaces the open one and closes when it is removed',async()=>{
  const {q,f}=setup();const dialog=open(f,1);
  vi.spyOn(q as any,'pump').mockResolvedValue(undefined);
  const input=dialog.querySelector('.replace-action input') as HTMLInputElement;
  Object.defineProperty(input,'files',{value:[new File(['x'],'moi.jpg',{type:'image/jpeg'})]});
  input.dispatchEvent(new Event('change'));f.detectChanges();
  expect(dialog.hasAttribute('open')).toBe(true);expect(dialog.textContent).toContain('moi.jpg');
  q.rows.update(rows=>rows.filter(row=>row.role!=='BACK'));f.detectChanges();
  expect(dialog.hasAttribute('open')).toBe(false);
 });
 it('shows photos while hiding all write controls for STAFF',()=>{
  const {f}=setup();f.componentRef.setInput('readonly',true);f.detectChanges();
  const dialog=open(f);
  expect(dialog.querySelectorAll('img')).toHaveLength(1);
  expect(f.nativeElement.querySelectorAll('.photo-tile img')).toHaveLength(2);expect(f.nativeElement.querySelectorAll('input,select,fieldset')).toHaveLength(0);
 });
 it('takes photos from the + tile or dropped anywhere on the block, up to eight',()=>{
  const {q,f}=setup();const root=f.nativeElement as HTMLElement;
  const add=vi.spyOn(q,'add').mockImplementation(()=>{});
  const input=root.querySelector('.photo-add input') as HTMLInputElement;expect(input.multiple).toBe(true);
  const photo=new File(['x'],'a.jpg',{type:'image/jpeg'});
  Object.defineProperty(input,'files',{value:[photo],configurable:true});input.dispatchEvent(new Event('change'));
  expect(add).toHaveBeenLastCalledWith([photo]);
  const drag=(type:string,types:string[],files:File[]=[])=>{
   const event=Object.assign(new Event(type,{bubbles:true,cancelable:true}),{dataTransfer:{types,files,dropEffect:''}});
   root.querySelector('.photo-role')!.dispatchEvent(event);f.detectChanges();return event;
  };
  drag('dragenter',['text/plain']);expect(root.querySelector('.photos.dragging')).toBeNull();
  drag('dragenter',['Files']);expect(root.querySelector('.photos.dragging')).not.toBeNull();
  expect(drag('dragover',['Files']).defaultPrevented).toBe(true);
  expect(drag('drop',['Files'],[photo,photo]).defaultPrevented).toBe(true);
  expect(add).toHaveBeenCalledTimes(2);expect(root.querySelector('.photos.dragging')).toBeNull();
  expect(root.querySelector('.photo-count')!.textContent!.trim()).toBe('2/8');
  q.rows.update(rows=>Array.from({length:8},(_,i)=>({...rows[0],id:'p'+i,role:panelRoles[i]})));f.detectChanges();
  expect(root.querySelector('.photo-add')).toBeNull();
 });
 it('says in a red toast why photos were not taken or did not upload',()=>{
  const {q,f}=setup();const toast=TestBed.inject(Toast);
  f.componentInstance.addFiles(Array.from({length:7},()=>new File(['x'],'a.jpg',{type:'image/jpeg'})));
  expect(toast.items()[0]).toMatchObject({text:expect.stringContaining('Tối đa 8 ảnh'),tone:'error'});
  q.rows.update(rows=>rows.map(row=>row.role==='BACK'?{...row,state:'error' as const,error:'Ảnh vượt 10 MiB.'}:row));f.detectChanges();
  expect(toast.items()[0]).toMatchObject({text:'Lưng: Ảnh vượt 10 MiB.',tone:'error'});
  expect(f.nativeElement.querySelectorAll('.photo-tile')[1].textContent).toContain('Lỗi');
  expect(open(f,1).textContent).toContain('Thử lại ảnh này');
 });
});
const panelRoles=['FRONT','BACK','SPINE','INSIDE_1','INSIDE_2','INSIDE_3','INSIDE_4','INSIDE_5'] as const;

describe('BookMediaPanel clipboard paste and Drive source status', () => {
 function setupWithMedia(media: ReturnType<typeof testBook>['media'] = []) {
  TestBed.configureTestingModule({
   providers: [provideHttpClient(), BookUploadQueue, { provide: BookApi, useValue: { cancelSession: () => of(null) } }],
  });
  const q = TestBed.inject(BookUploadQueue);
  q.configure({ ...testBook(), media });
  const f = TestBed.createComponent(BookMediaPanel);
  f.detectChanges();
  return { q, f, panel: f.componentInstance, root: f.nativeElement as HTMLElement };
 }

 function dispatchPaste(target: EventTarget, init: { items?: { kind: string; type: string; file?: File }[]; files?: File[]; text?: string }) {
  const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
  const clipboardData = {
   items: (init.items ?? []).map((item) => ({
    kind: item.kind,
    type: item.type,
    getAsFile: () => item.file ?? null,
   })),
   files: init.files ?? [],
   getData: (type: string) => (type === 'text/plain' ? (init.text ?? '') : ''),
  };
  Object.defineProperty(event, 'clipboardData', { value: clipboardData });
  Object.defineProperty(event, 'target', { value: target });
  window.dispatchEvent(event);
  return event;
 }

 it('adds one or multiple pasted images and advertises Ctrl+V in the upload prompt', () => {
  const { q, root } = setupWithMedia();
  expect(root.querySelector('.photo-hint')?.textContent).toContain('Ctrl+V');
  const addSpy = vi.spyOn(q, 'add').mockImplementation(() => {});

  const unnamed = new File(['img1'], '', { type: 'image/png' });
  const single = dispatchPaste(root, { items: [{ kind: 'file', type: 'image/png', file: unnamed }] });
  expect(single.defaultPrevented).toBe(true);
  expect(addSpy).toHaveBeenCalledTimes(1);
  expect(addSpy.mock.calls[0][0][0].name).toBe('anh-dan-1.png');

  const f1 = new File(['a'], 'cover.jpg', { type: 'image/jpeg' });
  const f2 = new File(['b'], '', { type: 'image/webp' });
  const multi = dispatchPaste(root, { files: [f1, f2] });
  expect(multi.defaultPrevented).toBe(true);
  expect(addSpy).toHaveBeenCalledTimes(2);
  expect(addSpy.mock.calls[1][0].map((file: File) => file.name)).toEqual(['cover.jpg', 'anh-dan-2.webp']);
 });

 it('does not hijack text paste inside inputs or paste when readonly, disabled, or viewing a photo', () => {
  const { f, panel, q, root } = setupWithMedia();
  const addSpy = vi.spyOn(q, 'add').mockImplementation(() => {});
  const textArea = root.querySelector('.drive-panel textarea') as HTMLTextAreaElement;
  const img = new File(['img'], 'sheet.png', { type: 'image/png' });

  const sheetText = dispatchPaste(textArea, {
   text: 'https://drive.google.com/file/d/abc/view',
   items: [{ kind: 'file', type: 'image/png', file: img }],
  });
  expect(sheetText.defaultPrevented).toBe(false);
  expect(addSpy).not.toHaveBeenCalled();

  const pureText = dispatchPaste(root, { text: 'plain text' });
  expect(pureText.defaultPrevented).toBe(false);
  expect(addSpy).not.toHaveBeenCalled();

  f.componentRef.setInput('readonly', true);
  f.detectChanges();
  expect(dispatchPaste(root, { files: [img] }).defaultPrevented).toBe(false);
  f.componentRef.setInput('readonly', false);
  f.componentRef.setInput('disabled', true);
  f.detectChanges();
  expect(dispatchPaste(root, { files: [img] }).defaultPrevented).toBe(false);
  f.componentRef.setInput('disabled', false);
  panel.viewer()!.nativeElement.showModal();
  f.detectChanges();
  expect(dispatchPaste(root, { files: [img] }).defaultPrevented).toBe(false);
  expect(addSpy).not.toHaveBeenCalled();
 });

 it('shows verified badge + Drive link and unverified/changed source highlights per photo', () => {
  const { root, f } = setupWithMedia([
   {
    id: 'm1',
    role: 'FRONT',
    provider: 'LOCAL',
    sourceStatus: 'VERIFIED',
    sourceFileId: 'drive-file-123',
    alt: null,
    sourceRef: null,
    contentPath: '/m1',
   },
   {
    id: 'm2',
    role: 'BACK',
    provider: 'LOCAL',
    sourceStatus: 'UNVERIFIED',
    sourceFileId: null,
    alt: null,
    sourceRef: null,
    contentPath: '/m2',
   },
   {
    id: 'm3',
    role: 'SPINE',
    provider: 'LOCAL',
    sourceStatus: 'SOURCE_CHANGED',
    sourceFileId: 'drive-file-999',
    alt: null,
    sourceRef: null,
    contentPath: '/m3',
   },
   {
    id: 'm4',
    role: 'INSIDE_1',
    provider: 'CLOUDINARY',
    sourceStatus: null,
    sourceFileId: null,
    alt: null,
    sourceRef: null,
    contentPath: '/m4',
   },
  ]);

  const tiles = Array.from(root.querySelectorAll('.photo-tile'));
  expect(tiles.map((tile) => tile.classList.contains('unverified-source'))).toEqual([false, true, true, false]);
  expect(tiles.map((tile) => tile.querySelector('.photo-note')?.textContent?.trim() ?? '')).toEqual([
   '', 'Chưa xác minh nguồn Drive', 'Nguồn Drive đã thay đổi', '',
  ]);
  const badge = (index: number) => {
   (tiles[index].querySelector('.photo-open') as HTMLButtonElement).click();
   f.detectChanges();
   return root.querySelector('dialog .source-badge');
  };
  expect(badge(0)?.textContent).toContain('Đã xác minh nguồn');
  const link = badge(0)!.querySelector('a')!;
  expect(link.getAttribute('href')).toBe('https://drive.google.com/file/d/drive-file-123/view');
  expect(link.textContent?.trim()).toBe('drive-file-123');
  expect(badge(2)?.classList.contains('unverified')).toBe(true);
  expect(badge(2)?.textContent).toContain('Nguồn Drive đã thay đổi');
  expect(badge(3)).toBeNull();
 });
});
