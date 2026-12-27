import { Component,DestroyRef,HostListener,computed,effect,inject,signal,viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl,FormGroup,ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { FileUpload } from '../../../../shared/file-upload/file-upload';
import { BookImportApi } from '../book-import-api';
import { ImportedBook,ImportIssue,V5Item,ImportOptions,ImportPreview,ImportReceipt,ImportWrite } from '../book-import-models';
import { formatAdminPriceRange } from '../book-copy';
import { Confirm } from '../../../../shared/confirm/confirm';

@Component({selector:'app-book-import',imports:[RouterLink,ReactiveFormsModule,FileUpload],templateUrl:'./book-import.html',styleUrl:'./book-import.scss'})
export class BookImport {
  readonly auth=inject(AuthService);private readonly api=inject(BookImportApi);private readonly destroy=inject(DestroyRef);private readonly question=inject(Confirm);
  readonly fileUpload=viewChild(FileUpload);
  readonly selectedFile=signal<File|null>(null);
  readonly selectedFileLabel=computed(()=>{const f=this.selectedFile();return f?`${f.name} (${this.formatBytes(f.size)})`:'';});readonly preview=signal<ImportPreview|null>(null);readonly receipt=signal<ImportReceipt|null>(null);
  readonly options=signal<ImportOptions|null>(null);readonly busy=signal(false);readonly confirmed=signal(false);
  readonly reviewed=signal(false);
  readonly error=signal('');readonly notice=signal('');readonly issues=signal<ImportIssue[]>([]);readonly totalIssues=signal(0);
  readonly uncertain=signal(false);readonly retryable=signal(false);readonly retryAfter=signal('');readonly needsLogin=signal(false);
  readonly loginBusy=signal(false);
  readonly loginForm=new FormGroup({email:new FormControl('',{nonNullable:true}),password:new FormControl('',{nonNullable:true})});
  readonly editable=computed(()=>this.auth.user()?.role==='OWNER');readonly price=formatAdminPriceRange;
  readonly items=computed(()=>this.preview()?.document.items??null);
  readonly counts=computed(()=>{const items=this.items()??[];const n=(k:V5Item['kind'])=>items.filter(i=>i.kind===k).length;return {created:n('NEW'),updated:n('UPDATE'),same:n('UNCHANGED')};});
  readonly updates=computed(()=>(this.items()??[]).filter(i=>i.kind==='UPDATE'));
  readonly warned=computed(()=>(this.items()??[]).filter(i=>i.warnings.length));
  readonly noChange=computed(()=>this.items()!==null&&this.totalIssues()===0&&!this.counts().created&&!this.counts().updated);
  readonly columnLabels:Record<string,string>={ten_sach:'Tên sách',isbn:'ISBN',nha_xuat_ban:'NXB',tac_gia:'Tác giả',ngon_ngu:'Ngôn ngữ',the_loai:'Thể loại',kieu_bia:'Kiểu bìa',dac_diem:'Đặc điểm',do_tuoi:'Độ tuổi',trinh_do_doc:'Trình độ đọc',link_video:'Link video',chu_de:'Chủ đề',mo_ta_sach:'Mô tả',trong_luong_g:'Trọng lượng (g)',don_gia_kg:'Đơn giá/kg',gia_tu:'Giá từ',gia_den:'Giá đến',ton_kho:'Tồn kho',tinh_trang:'Tình trạng',ghi_chu_noi_bo:'Ghi chú nội bộ',thung:'Thùng'};
  label(column:string){return this.columnLabels[column]??column;}
  receiptGroup(books:ImportedBook[],action:'UPDATE'|'CREATE'){return books.filter(b=>b.action===action);}
  readonly canConfirm=computed(()=>this.editable()&&!this.busy()&&!this.needsLogin()&&!this.retryable()&&!!this.preview()?.document.fingerprint&&this.totalIssues()===0&&!this.receipt()&&!!this.selectedFile()&&!this.noChange());
  readonly totalStock=computed(()=>this.totalIssues()?null:this.preview()?.document.groups.reduce((sum,g)=>sum+g.write.variants.reduce((n,v)=>n+(v.stock??0),0),0));
  readonly metadata:{label:string;key:keyof ImportWrite}[]=[
    {label:'ISBN',key:'isbn'},{label:'Nhà xuất bản',key:'publisher'},{label:'Tác giả',key:'author'},{label:'Ngôn ngữ',key:'language'},
    {label:'Thể loại',key:'categoryCode'},{label:'Kiểu bìa',key:'binding'},{label:'Giá từ',key:'priceMinVnd'},{label:'Giá đến',key:'priceMaxVnd'},
    {label:'Trọng lượng (g)',key:'weightG'},{label:'Ghi chú nội bộ',key:'conditionNote'},
    {label:'Độ tuổi',key:'ageGroups'},{label:'Mô tả sách',key:'description'},{label:'Mức đọc',key:'readingLevel'},{label:'Video',key:'readingVideoUrl'}];
  stock(write:ImportWrite) {return write.variants.reduce((sum,v)=>sum+(v.stock ?? 0),0);}
  private request?:Subscription;private optionRequest?:Subscription;private sequence=0;
  private loginRequest?:Subscription;private loginSequence=0;
  private seenEpoch=this.auth.epoch();private ownerId=this.auth.user()?.id;
  private previewFile:File|null=null;private previewEpoch=-1;
  private pending:{file:File;fingerprint:string;epoch:number}|null=null;
  constructor(){
    effect(()=>{
      const epoch=this.auth.epoch(),user=this.auth.user();if(epoch===this.seenEpoch)return;
      this.seenEpoch=epoch;const pending=!!this.pending;this.cancel();this.clearResult();
      if(user&&(user.role!=='OWNER'||(this.ownerId!==undefined&&user.id!==this.ownerId)))this.selectedFile.set(null);
      if(user)this.ownerId=user.id;
      this.notice.set(pending?'Phiên đăng nhập đã đổi. Lô trước có thể đã được xử lý; kiểm lại cùng file để nhận biên nhận.':'Phiên đăng nhập đã đổi. Kiểm tra lại file trước khi import.');
      if(user?.role==='OWNER')this.loadOptions();
    });
    this.destroy.onDestroy(()=>{this.cancel();this.optionRequest?.unsubscribe();++this.loginSequence;this.loginRequest?.unsubscribe();});
  }
  ngOnInit(){if(this.editable())this.loadOptions();}
  private cancel(){++this.sequence;this.request?.unsubscribe();this.busy.set(false);}
  private clearResult(){this.reviewed.set(false);this.preview.set(null);this.receipt.set(null);this.issues.set([]);this.totalIssues.set(0);this.confirmed.set(false);this.previewFile=null;this.previewEpoch=-1;this.pending=null;this.retryable.set(false);this.uncertain.set(false);this.retryAfter.set('');}
  select(file:File|null){this.cancel();this.clearResult();this.selectedFile.set(file);this.error.set('');this.notice.set('');if(file&&!this.validFile(file))this.error.set('Dùng file .csv hoặc .xlsx không rỗng, tối đa 2 MiB.');}
  filesSelected(files:File[]){this.select(files[0]??null);}
  fileChanged(event:Event){this.select((event.target as HTMLInputElement).files?.item(0)??null);}
  private formatBytes(bytes:number){return bytes<1024?`${bytes} B`:bytes<1048576?`${(bytes/1024).toFixed(1)} KB`:`${(bytes/1048576).toFixed(2)} MB`;}
  private validFile(file:File){return /\.(csv|xlsx)$/i.test(file.name)&&file.size>0&&file.size<=2097152;}
  private current(sequence:number,epoch:number,file:File){return sequence===this.sequence&&epoch===this.auth.epoch()&&file===this.selectedFile()&&this.editable();}
  checkFile(recheck=false,recover=false){
    const file=this.selectedFile();if(!file||!this.validFile(file)||this.busy()||!this.editable()||this.needsLogin())return;
    const previous=recheck ? this.preview()?.document.fingerprint : null;
    if(recheck && (!this.canConfirm() || !this.confirmed() || !previous)) return;
    if (!recover) this.clearResult();
    this.error.set('');this.notice.set('');this.busy.set(true);const sequence=++this.sequence,epoch=this.auth.epoch();
    this.request=this.api.preview(file).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next:result=>{if(!this.current(sequence,epoch,file))return;this.busy.set(false);if(recover)this.clearResult();this.preview.set(result);this.receipt.set(result.receipt);this.issues.set(result.document.issues);this.totalIssues.set(result.document.totalIssues);this.previewFile=file;this.previewEpoch=epoch;
        if (recheck && !result.receipt && !result.document.totalIssues) {
          if (result.document.fingerprint===previous) this.reviewed.set(true);
          else this.notice.set('Kết quả đã thay đổi. Xem lại danh sách trước khi xác nhận.');
        }
      },
      error:e=>{
        if(sequence!==this.sequence || !this.acceptFailure(epoch,e))return;
        if(recover && e.status!==401) {
          this.busy.set(false);
          this.retryAfter.set(e.headers?.get('Retry-After')??'');
          this.error.set('Chưa kiểm tra được biên nhận. Thử kiểm tra lại.');
          return;
        }
        this.failed(e,false);
      }});
  }
  confirm(){
    const fingerprint=this.preview()?.document.fingerprint,file=this.selectedFile();
    if(!this.canConfirm()||!this.reviewed()||!fingerprint||!file||file!==this.previewFile||this.previewEpoch!==this.auth.epoch())return;
    this.pending={file,fingerprint,epoch:this.auth.epoch()};this.sendCommit();
  }
  retryCommit(){
    if(!this.retryable() || this.busy()) return;
    this.checkFile(false,true);
  }
  discard(input?:HTMLInputElement){
    if (this.pending) return;
    this.select(null);
    if(input) input.value='';
    this.fileUpload()?.resetInput();
  }
  private sendCommit(){
    const pending=this.pending;if(!pending||this.busy()||!this.editable()||pending.file!==this.selectedFile()||pending.epoch!==this.auth.epoch())return;
    this.busy.set(true);this.error.set('');this.retryAfter.set('');const sequence=++this.sequence;
    this.request=this.api.confirm(pending.file,pending.fingerprint).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next:receipt=>{if(!this.current(sequence,pending.epoch,pending.file))return;this.busy.set(false);this.receipt.set(receipt);this.pending=null;this.retryable.set(false);this.uncertain.set(false);this.confirmed.set(false);},
      error:e=>{if(sequence!==this.sequence)return;if(!this.acceptFailure(pending.epoch,e))return;this.failed(e,true);}});
  }
  private acceptFailure(epoch:number,e:HttpErrorResponse){return epoch===this.auth.epoch()||(e.status===401&&this.auth.user()===null);}
  private auxiliaryFailed(e:HttpErrorResponse){
    if(e.status===401){this.cancel();this.failed(e,false);return;}
    this.error.set(e.status===403?"Chỉ chủ tiệm được tải mẫu và mã lựa chọn.":"Chưa tải được mẫu hoặc mã lựa chọn. Bạn có thể thử lại; file đang kiểm tra được giữ nguyên.");
  }
  private failed(e:HttpErrorResponse,commit:boolean){
    this.busy.set(false);this.confirmed.set(false);this.reviewed.set(false);this.retryAfter.set(e.headers?.get('Retry-After')??'');
    if(e.status===401){this.needsLogin.set(true);this.clearResult();this.error.set('Phiên đã hết hạn. File được giữ trong tab; đăng nhập lại rồi kiểm tra file.');return;}
    if(e.status===429){this.retryable.set(commit);this.error.set('Đang có import khác hoặc đã đạt giới hạn. Giữ file và thử lại sau.');return;}
    if(commit&&(e.status===0||e.status>=500)){this.retryable.set(true);this.uncertain.set(true);this.error.set('Chưa rõ kết quả import. Kiểm tra biên nhận trước khi tiếp tục.');return;}
    this.pending=null;this.retryable.set(false);this.preview.set(null);this.previewFile=null;
    const body=e.error;this.issues.set(Array.isArray(body?.issues)?body.issues:[]);this.totalIssues.set(body?.totalIssues??this.issues().length);
    this.error.set(e.status===409?'File hoặc dữ liệu đã đổi. Kiểm tra lại file trước khi import.':e.status===403?'Chỉ chủ tiệm được import sách.':e.status===413?'File vượt giới hạn. Tách thành file nhỏ hơn theo mẫu.':'Chưa kiểm tra hoặc import được. Sửa các lỗi trong file rồi tải lại.');
  }
  loadOptions(){
    if(!this.editable())return;this.optionRequest?.unsubscribe();const epoch=this.auth.epoch();
    this.optionRequest=this.api.options().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:value=>{if(epoch===this.auth.epoch())this.options.set(value);},error:e=>{if(this.acceptFailure(epoch,e))this.auxiliaryFailed(e);}});
  }
  download(format:'csv'|'xlsx'){
    if(!this.editable())return;const epoch=this.auth.epoch();
    this.api.template(format).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:blob=>{
      if(epoch!==this.auth.epoch())return;const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='me-may-sach.'+format;link.click();setTimeout(()=>URL.revokeObjectURL(url),0);
    },error:e=>{if(this.acceptFailure(epoch,e))this.auxiliaryFailed(e);}});
  }
  loginAgain(){
    if(this.busy()||this.loginBusy()||!this.needsLogin())return;
    this.loginBusy.set(true);const values=this.loginForm.getRawValue(),attempt=++this.loginSequence;
    const request=this.auth.login(values.email,values.password),epoch=this.auth.epoch();
    this.loginRequest=request.pipe(takeUntilDestroyed(this.destroy)).subscribe({next:user=>{
      if(attempt!==this.loginSequence)return;this.loginBusy.set(false);this.loginForm.controls.password.reset();
      const current=this.auth.user();
      if(this.auth.epoch()!==epoch+1||current?.id!==user.id||current?.role!==user.role){this.needsLogin.set(current===null);return;}
      this.needsLogin.set(false);this.error.set('');this.notice.set('Đã đăng nhập lại. Kiểm tra lại file trước khi import.');
    },error:()=>{
      if(attempt!==this.loginSequence)return;this.loginBusy.set(false);
      if(this.auth.epoch()!==epoch&&this.auth.user()){this.needsLogin.set(false);return;}
      this.needsLogin.set(true);this.error.set('Chưa đăng nhập được. File vẫn được giữ trong tab.');
    }});
  }
  display(value:unknown){return value===null||value===undefined||value===''?'—':Array.isArray(value)?value.join('; '):String(value);}
  canLeave():boolean|Promise<boolean>{
    if(this.pending && this.busy()) return false;
    if((!this.selectedFile()||this.receipt())&&!this.busy()&&!this.loginBusy()) return true;
    if(typeof window==='undefined') return true;
    return this.question.ask({title:'Rời trang?',yes:'Rời trang',no:'Ở lại',danger:true,text:this.pending
      ? 'Chưa rõ kết quả ghi. Khi quay lại, chọn cùng file để kiểm tra biên nhận.'
      : 'Rời trang sẽ hủy lần kiểm tra này.'});
  }
  @HostListener('window:beforeunload',['$event']) beforeUnload(event:BeforeUnloadEvent){if((this.selectedFile()&&!this.receipt())||this.busy()||this.loginBusy()){event.preventDefault();event.returnValue='';}}
}
