import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter,Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../../app.routes';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { BookImport } from './book-import';
import { BookImportApi } from '../book-import-api';
import { ImportPreview, ImportReceipt } from '../book-import-models';
import { AuthService, CurrentAdmin } from '../../../../core/auth/auth.service';
import { testBook } from '../book-test-fixture';

const receipt:ImportReceipt={id:'batch',fingerprint:'a'.repeat(64),createdAt:'2026-10-31T00:00:00Z',books:[{groupKey:'A',id:'7',bookCode:'MM-000007',title:'Synthetic'}]};
function valid():ImportPreview {return {receipt:null,document:{groups:[{key:'A',write:{...testBook(),title:'Synthetic',language:'Tiếng Anh',categoryCode:'BOARD_BOOK',binding:null,conditionGrade:'HIGH_FRESHNESS',conditionNote:'Bìa đẹp',weightG:300,priceMinVnd:21000,priceMaxVnd:25000,variants:[{id:null,name:null,stock:2}]},collectionSlugs:[],rows:[2]}],issues:[],totalIssues:0,rowCount:1,fingerprint:'a'.repeat(64)}};}
describe('BookImport file and session boundaries',()=>{
  let previews:Subject<ImportPreview>[],commits:Subject<ImportReceipt>[],api:any;
  let epoch:ReturnType<typeof signal<number>>,user:ReturnType<typeof signal<CurrentAdmin|null>>;
  beforeEach(()=>{
    previews=[];commits=[];epoch=signal(0);user=signal<CurrentAdmin|null>({id:1,email:'owner@qa.test',role:'OWNER'});
    api={options:vi.fn(()=>of({taxonomy:{categories:[],ageGroups:[],bindings:[],readingLevels:[]},collections:[]})),
      template:vi.fn(()=>of(new Blob(['csv']))),
      preview:vi.fn(()=>{const s=new Subject<ImportPreview>();previews.push(s);return s;}),
      confirm:vi.fn(()=>{const s=new Subject<ImportReceipt>();commits.push(s);return s;})};
    TestBed.configureTestingModule({providers:[provideRouter([]),{provide:BookImportApi,useValue:api},
      {provide:AuthService,useValue:{user,epoch,refresh:()=>of(user()),login:()=>of(user()),logout:()=>of(null)}}]});
  });
  function setup(){const f=TestBed.createComponent(BookImport);f.detectChanges();return f;}
  function ready(c:BookImport){const file=new File(['csv'],'books.csv');c.select(file);c.checkFile();previews[0].next(valid());return file;}
  function review(c:BookImport){
    c.confirmed.set(true);c.checkFile(true);previews.at(-1)!.next(valid());
  }
  it('does not write before the second check and drops an interrupted check',()=>{
    const f=setup(),c=f.componentInstance;ready(c);c.confirmed.set(true);c.confirm();
    expect(api.confirm).not.toHaveBeenCalled();
    c.checkFile(true);f.destroy();previews[1].next(valid());
    expect(api.confirm).not.toHaveBeenCalled();
  });
  it('latePreviewCannotEnableAnotherFile',()=>{
    const f=setup(),c=f.componentInstance;const a=new File(['a'],'a.csv'),b=new File(['b'],'b.csv');
    c.select(a);c.checkFile();c.select(b);previews[0].next(valid());f.detectChanges();
    expect(c.selectedFile()).toBe(b);expect(c.preview()).toBeNull();expect(c.canConfirm()).toBe(false);
  });
  it('lostCommitResponseChecksReceiptWithoutResendingWrite',()=>{
    const f=setup(),c=f.componentInstance,file=ready(c);review(c);c.confirm();c.confirm();
    expect(api.confirm).toHaveBeenCalledTimes(1);commits[0].error(new HttpErrorResponse({status:0}));f.detectChanges();
    expect(c.uncertain()).toBe(true);c.retryCommit();expect(api.preview).toHaveBeenLastCalledWith(file);
    expect(api.confirm).toHaveBeenCalledTimes(1);
    previews[2].error(new HttpErrorResponse({status:429}));
    expect(c.uncertain()).toBe(true);expect(c.retryable()).toBe(true);
    c.retryCommit();previews[3].next({...valid(),receipt});
    expect(api.confirm).toHaveBeenCalledTimes(1);f.detectChanges();expect(c.receipt()?.books[0].id).toBe('7');
    expect(f.nativeElement.querySelector('a[href="/admin/sach/7"]')).not.toBeNull();
  });
  it('drops preview and late commit result across authentication epochs',()=>{
    const f=setup(),c=f.componentInstance;ready(c);review(c);c.confirm();
    epoch.set(1);user.set({id:2,email:'other@qa.test',role:'OWNER'});f.detectChanges();commits[0].next(receipt);f.detectChanges();
    expect(c.receipt()).toBeNull();expect(c.preview()).toBeNull();expect(c.canConfirm()).toBe(false);expect(c.selectedFile()).toBeNull();
  });
  it.each([401,403,409,422,429])('handles status %s without enabling a new confirmation',(status)=>{
    const f=setup(),c=f.componentInstance,file=ready(c);review(c);c.confirm();
    commits[0].error(new HttpErrorResponse({status,headers:new HttpHeaders({'Retry-After':'60'}),error:{issues:[{sheet:'CSV',row:2,column:'gia_tu',code:'required',message:'Nhập giá'}],totalIssues:1}}));f.detectChanges();
    expect(c.canConfirm()).toBe(false);expect(c.error()).not.toBe('');
    if(status===401){expect(c.selectedFile()).toBe(file);expect(c.needsLogin()).toBe(true);}
    if(status===429)expect(c.retryAfter()).toBe('60');
    if(status===422)expect(c.issues()[0].column).toBe('gia_tu');
  });
  it('renders issue values as text and blocks invalid files',()=>{
    const f=setup(),c=f.componentInstance;c.select(new File(['csv'],'books.csv'));c.checkFile();
    const result=valid();result.document.fingerprint=null;result.document.issues=[{sheet:'CSV',row:2,column:'ten_sach',code:'required',message:'<img src=x onerror=alert(1)>'}];result.document.totalIssues=1001;
    previews[0].next(result);f.detectChanges();expect(c.canConfirm()).toBe(false);
    expect(f.nativeElement.textContent).toContain('<img src=x onerror=alert(1)>');expect(f.nativeElement.querySelector('img')).toBeNull();
    expect(f.nativeElement.textContent).toContain('1001');
  });
  it('shows a duplicate receipt and does not offer another import',()=>{
    const f=setup(),c=f.componentInstance;c.select(new File(['csv'],'books.csv'));c.checkFile();previews[0].next({...valid(),receipt});f.detectChanges();
    expect(c.canConfirm()).toBe(false);expect(c.receipt()?.id).toBe('batch');expect(f.nativeElement.textContent).toContain('MM-000007');
  });
  it('previews V2 by source row and shows the default language and stock',()=>{
    const f=setup(),c=f.componentInstance;
    c.select(new File(['csv'],'owner.csv'));c.checkFile();
    const document=valid().document;
    const result={receipt:null,document:{...document,schemaVersion:2,groups:[{...document.groups[0],key:'R001',rows:[7],write:{...document.groups[0].write,variants:[{id:null,name:null,stock:1}]}}]}};
    previews[0].next(result);f.detectChanges();
    const preview=f.nativeElement.querySelector('[aria-labelledby="preview-title"]') as HTMLElement;
    expect(preview.querySelector('summary')?.textContent).toContain('Dòng 7');
    expect(preview.querySelector('summary')?.textContent).not.toContain('R001');
    expect(preview.textContent).toContain('Tiếng Anh');
    expect(preview.querySelector('summary')?.textContent).toContain('Tồn 1');
    expect(c.canConfirm()).toBe(true);
  });
  it('says the bo_suu_tap column is ignored and shows no Bộ sưu tập in the preview',()=>{
    const f=setup();ready(f.componentInstance);f.detectChanges();
    const root=f.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Cột bo_suu_tap không còn dùng; giá trị trong cột được bỏ qua.');
    expect(root.querySelector('[aria-labelledby="preview-title"]')?.textContent).not.toContain('Bộ sưu tập');
  });
  it('keeps source group labels for the legacy preview',()=>{
    const f=setup();ready(f.componentInstance);f.detectChanges();
    expect(f.nativeElement.querySelector('[aria-labelledby="preview-title"] summary')?.textContent).toContain('A · Synthetic');
  });
  it('previews unpriced V3 by source row and allows confirmation',()=>{
    const f=setup(),c=f.componentInstance;c.select(new File(['csv'],'minimal.csv'));c.checkFile();
    const document=valid().document;
    previews[0].next({receipt:null,document:{...document,schemaVersion:3,groups:[{...document.groups[0],key:'R001',rows:[7],write:{...document.groups[0].write,priceMinVnd:null,priceMaxVnd:null,description:'Mô tả giữ lại'}}]}});
    f.detectChanges();const root=f.nativeElement as HTMLElement;
    const summary=root.querySelector('[aria-labelledby="preview-title"] summary')?.textContent;
    expect(summary).toContain('Dòng 7');expect(summary).toContain('Chưa nhập giá');expect(c.canConfirm()).toBe(true);
    expect(root.textContent).toContain('Mô tả giữ lại');
    expect(root.querySelector('[aria-labelledby="fields-title"]')).toBeNull();
  });
  it('previews imported unit price and calculated prices for V4',()=>{
    const f=setup(),c=f.componentInstance;c.select(new File(['csv'],'unit.csv'));c.checkFile();
    const document=valid().document;
    const group={...document.groups[0],unitPricePerKgVnd:80000,key:'R001',rows:[2],write:{...document.groups[0].write,priceMinVnd:36000,priceMaxVnd:42000}};
    previews[0].next({receipt:null,document:{...document,schemaVersion:4,groups:[group]}});f.detectChanges();
    const root=f.nativeElement.querySelector('[aria-labelledby="preview-title"]') as HTMLElement;
    expect(root.querySelector('summary')?.textContent).toContain('Dòng 2');
    expect(root.querySelector('summary')?.textContent).toContain('36.000 - 42.000 đ');
    expect(root.textContent).toContain('80.000 đ/kg');expect(c.canConfirm()).toBe(true);
  });
  it('does not allow STAFF or detached late responses to change state',()=>{
    const f=setup(),c=f.componentInstance;c.select(new File(['csv'],'books.csv'));c.checkFile();f.destroy();previews[0].next(valid());expect(c.preview()).toBeNull();
    user.set({id:3,email:'staff@qa.test',role:'STAFF'});const other=setup().componentInstance;other.select(new File(['csv'],'books.csv'));other.checkFile();expect(api.preview).toHaveBeenCalledTimes(1);
  });
  it('late old-session 401 cannot ask the new owner to log in again',()=>{
    const f=setup(),c=f.componentInstance;c.select(new File(['csv'],'books.csv'));c.checkFile();
    epoch.set(1);user.set({id:2,email:'other@qa.test',role:'OWNER'});
    previews[0].error(new HttpErrorResponse({status:401}));f.detectChanges();expect(c.needsLogin()).toBe(false);
  });
  it('options download failure cannot unlock an in-flight commit',()=>{
    const options=new Subject();api.options.mockReturnValue(options);const f=setup(),c=f.componentInstance;
    ready(c);review(c);c.confirm();options.error(new HttpErrorResponse({status:500}));
    expect(c.busy()).toBe(true);commits[0].next(receipt);expect(c.receipt()?.id).toBe('batch');
  });
  it('registers the import page before the book id route',async()=>{
    TestBed.inject(Router).resetConfig(routes);const harness=await RouterTestingHarness.create('/admin/sach/import');
    expect(harness.routeNativeElement?.querySelector('app-book-import')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-book-editor')).toBeNull();
  });
  describe('V5 change review',()=>{
    const item=(over:object={})=>({kind:'UPDATE',row:3,bookId:'7',bookCode:'MM-000007',title:'Sách A',published:true,changes:[{column:'ton_kho',before:'1',after:'5'},{column:'the_loai',before:'Truyện',after:'Sách thiếu nhi'}],warnings:[],...over});
    function v5(items:any[]):ImportPreview{const d=valid().document;return {receipt:null,document:{...d,schemaVersion:5,groups:[],items,rowCount:items.length}};}
    function show(items:any[]){const f=setup(),c=f.componentInstance;c.select(new File(['x'],'me-may-sach.xlsx'));c.checkFile();previews[0].next(v5(items));f.detectChanges();return {f,c,root:f.nativeElement as HTMLElement};}
    const items=[item(),item({kind:'NEW',row:4,bookId:null,bookCode:null,title:'Sách mới',published:false,changes:[],warnings:['Trùng tên với MM-000001']}),item({kind:'UNCHANGED',row:5,changes:[]})];
    it('summarises counts, lists UPDATE changes with Vietnamese labels and warnings',()=>{
      const {root,c}=show(items);const preview=root.querySelector('[aria-labelledby="preview-title"]') as HTMLElement;
      expect(preview.textContent).toContain('Mới 1 · Sửa 1 · Không đổi 1');
      const rows=Array.from(preview.querySelectorAll('.table-scroll tbody tr'));
      expect(rows.length).toBe(2);expect(rows[0].textContent).toContain('MM-000007');expect(rows[0].textContent).toContain('Sách A');
      expect(rows[0].textContent).toContain('Tồn kho');expect(rows[1].textContent).toContain('Thể loại');expect(rows[1].textContent).toContain('Sách thiếu nhi');
      expect(preview.textContent).toContain('Công khai');
      expect(preview.textContent).toContain('Trùng tên với MM-000001');
      expect(preview.querySelector('details')).toBeNull();
      expect(c.canConfirm()).toBe(true);
    });
    it('shows the confirm label after the second check',()=>{
      const {f,c,root}=show(items);c.confirmed.set(true);c.checkFile(true);previews.at(-1)!.next(v5(items));f.detectChanges();
      expect(root.textContent).toContain('Xác nhận: tạo 1, sửa 1 sách');
    });
    it('blocks confirmation when nothing changed',()=>{
      const {root,c}=show([item({kind:'UNCHANGED',changes:[]})]);
      expect(c.canConfirm()).toBe(false);expect(root.textContent).toContain('File không có thay đổi');
    });
    it('does not claim "no changes" while issues remain',()=>{
      const {f,c,root}=show([item({kind:'UNCHANGED',changes:[]})]);
      c.totalIssues.set(1);f.detectChanges();
      expect(c.noChange()).toBe(false);expect(root.textContent).not.toContain('File không có thay đổi');
    });
    it('splits the V5 receipt into updated and created books',()=>{
      const {f,c,root}=show(items);
      c.receipt.set({...receipt,books:[{groupKey:'U2',id:'7',bookCode:'MM-000007',title:'Sách A',action:'UPDATE'},{groupKey:'R5',id:'8',bookCode:'MM-000008',title:'Sách mới',action:'CREATE'}]});f.detectChanges();
      const text=root.textContent!;expect(text).toContain('Đã sửa');expect(text).toContain('Đã tạo');
      expect(text.indexOf('Đã sửa')).toBeLessThan(text.indexOf('MM-000007'));expect(text.indexOf('MM-000007')).toBeLessThan(text.indexOf('Đã tạo'));
      expect(text.indexOf('Đã tạo')).toBeLessThan(text.indexOf('MM-000008'));
    });
  });
  it('shows selected filename with size in app-file-upload and clears on trash click',()=>{
    const f=setup(),c=f.componentInstance,root=f.nativeElement as HTMLElement;
    const file=new File(['a'.repeat(2048)],'catalog.xlsx');
    c.filesSelected([file]);f.detectChanges();
    expect(root.querySelector('app-file-upload .file-label')?.textContent?.trim()).toBe('catalog.xlsx (2.0 KB)');
    (root.querySelector('app-file-upload .clear-btn') as HTMLButtonElement).click();f.detectChanges();
    expect(c.selectedFile()).toBeNull();
    expect(root.querySelector('app-file-upload .file-label')?.textContent?.trim()).toBe('Chưa chọn file');
  });
});
