import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Subject,
  merge,
  tap,
  Subscription,
  catchError,
  distinctUntilChanged,
  map,
  of,
  switchMap,
  timer,
} from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { CustomerApi } from '../customer-api';
import {
  CustomerDetail,
  CustomerWrite,
  DuplicateSummary,
  Page,
  SOCIAL_FIELDS,
  SocialDuplicates,
  SocialKey,
  SocialValues,
  emptyCustomer,
} from '../customer-models';
import { normalizeCustomer, normalizePhone, sameSocial, validateCustomer } from '../customer-validation';
import { Confirm, discard } from '../../../../shared/confirm/confirm';

@Component({
  selector: 'app-customer-form',
  imports: [ReactiveFormsModule],
  templateUrl: './customer-form.html',
  styleUrl: './customer-form.scss',
})
export class CustomerForm {
  private readonly api = inject(CustomerApi);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private readonly confirm = inject(Confirm);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private opener: HTMLElement | null = null;
  private submission?: Subscription;
  private generation = 0;
  private epoch = this.auth.epoch();
  readonly saved = output<CustomerDetail>();
  readonly cancelled = output<void>();
  readonly visible = signal(false);
  readonly customer = signal<CustomerDetail | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly conflict = signal(false);
  readonly errors = signal<Record<string, string[]>>({});
  readonly duplicates = signal<Page<DuplicateSummary> | null>(null);
  readonly lookupState = signal<'idle' | 'checking' | 'error'>('idle');
  private readonly lookupRetry = new Subject<string>();
  retryLookup() {
    this.lookupRetry.next(this.form.controls.phone.value);
  }
  readonly socialDuplicates = signal<SocialDuplicates[]>([]);
  readonly socialState = signal<'idle' | 'checking' | 'error'>('idle');
  /** Accounts accepted although in use, each for the value it had then; typing another value needs a new yes. */
  private readonly confirmedSocial = signal<SocialValues>({});
  private readonly socialRetry = new Subject<void>();
  retrySocial() {
    this.socialRetry.next();
  }
  readonly confirmedPhone = signal<string | null>(null);
  readonly owner = computed(() => this.auth.user()?.role === 'OWNER');
  readonly form = inject(FormBuilder).nonNullable.group({
    fullName: '',
    phone: '',
    defaultAddress: '',
    zaloName: '',
    tiktokId: '',
    threadsId: '',
    facebookName: '',
    instagramId: '',
    note: '',
  });
  readonly socialFields = SOCIAL_FIELDS;
  constructor() {
    effect(() => {
      const epoch = this.auth.epoch(),
        owner = this.owner();
      untracked(() => {
        if (epoch !== this.epoch || !owner) {
          this.epoch = epoch;
          this.reset();
        }
      });
    });
    merge(
      this.form.controls.phone.valueChanges.pipe(map(normalizePhone), distinctUntilChanged()),
      this.lookupRetry.pipe(map(normalizePhone)),
    )
      .pipe(
        switchMap((phone) => {
          this.lookupState.set('idle');
          this.confirmedPhone.set(null);
          this.duplicates.set(null);
          if (
            !this.visible() ||
            !phone ||
            !/^0[35789][0-9]{8}$/.test(phone) ||
            phone === this.customer()?.phone
          )
            return of(null);
          this.lookupState.set('checking');
          return timer(300).pipe(
            switchMap(() => this.api.duplicates(phone, this.customer()?.id)),
            tap(() => this.lookupState.set('idle')),
            catchError(() => {
              this.lookupState.set('error');
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((page) => {
        if (this.visible()) this.duplicates.set(page);
      });
    merge(
      this.socialRetry,
      ...SOCIAL_FIELDS.map(({ key }) =>
        this.form.controls[key].valueChanges.pipe(
          tap(() => this.socialDuplicates.update((all) => all.filter((d) => d.field !== key))),
        ),
      ),
    )
      .pipe(
        switchMap(() => {
          this.socialState.set('idle');
          if (!this.visible()) return of([]);
          // The other fields of a change made in one go are not in yet, so the values are read after the wait.
          return timer(300).pipe(
            switchMap(() => {
              const values = this.socialToCheck();
              if (!Object.keys(values).length) return of([]);
              this.socialState.set('checking');
              return this.api.socialDuplicates(values, this.customer()?.id);
            }),
            tap(() => this.socialState.set('idle')),
            catchError(() => {
              this.socialState.set('error');
              return of([]);
            }),
          );
        }),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((found) => this.socialDuplicates.set(found));
  }
  /** Accounts worth asking about: filled in, valid and not what this customer already has. */
  private socialToCheck(): SocialValues {
    const body = normalizeCustomer(this.form.getRawValue()),
      errors = validateCustomer(body),
      values: SocialValues = {};
    for (const { key } of SOCIAL_FIELDS) {
      const value = body[key];
      if (value && !errors[key] && !sameSocial(value, this.customer()?.[key] ?? null)) values[key] = value;
    }
    return values;
  }
  socialLabel(key: SocialKey) {
    return SOCIAL_FIELDS.find((f) => f.key === key)!.label;
  }
  open(customer: CustomerDetail | null = null) {
    if (!this.owner()) return;
    this.reset();
    this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.customer.set(customer);
    this.fill(customer);
    this.visible.set(true);
    const el = this.dialog()?.nativeElement;
    if (el && !el.open) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
      el.querySelector<HTMLInputElement>(customer ? '#customer-name' : '#customer-phone')?.focus();
    }
  }
  private fill(customer: CustomerDetail | null) {
    const values = emptyCustomer();
    for (const key of Object.keys(values) as (keyof CustomerWrite)[])
      values[key] = customer?.[key] || '';
    this.form.reset(values as Record<keyof CustomerWrite, string>, { emitEvent: false });
  }
  private reset() {
    this.generation++;
    this.submission?.unsubscribe();
    this.busy.set(false);
    this.visible.set(false);
    this.customer.set(null);
    this.form.reset();
    this.error.set('');
    this.errors.set({});
    this.conflict.set(false);
    this.duplicates.set(null);
    this.confirmedPhone.set(null);
    this.socialDuplicates.set([]);
    this.confirmedSocial.set({});
    const el = this.dialog()?.nativeElement;
    if (el?.open) {
      if (typeof el.close === 'function') el.close();
      else el.removeAttribute('open');
    }
  }
  canLeave(): boolean | Promise<boolean> {
    if (!this.visible()) return true;
    if (this.busy()) return false;
    return !this.form.dirty || this.confirm.ask(discard('Thông tin khách đang nhập chưa được lưu.'));
  }
  async requestClose(): Promise<boolean> {
    const generation = this.generation;
    if (!(await this.canLeave())) return false;
    if (generation !== this.generation) return true;
    this.reset();
    this.opener?.focus();
    this.cancelled.emit();
    return true;
  }
  onCancel(event: Event) {
    event.preventDefault();
    this.requestClose();
  }
  /** Chrome closes a dialog on a second Escape without asking the page: unsaved changes, or a save on its way, bring it back. */
  onClosed() {
    const el = this.dialog()?.nativeElement;
    if (!this.visible() || !el || el.open) return;
    if (!this.busy() && !this.form.dirty) this.requestClose();
    else if (typeof el.showModal === 'function') el.showModal();
    else el.setAttribute('open', '');
  }
  onBackdrop(event: MouseEvent) {
    if (event.target === this.dialog()?.nativeElement) this.requestClose();
  }
  async openDuplicate(event: Event, id: string) {
    event.preventDefault();
    event.stopPropagation();
    if (!(await this.requestClose())) return;
    void this.router.navigate(['/admin/customers', id]);
  }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent) {
    if (this.visible() && (this.form.dirty || this.busy())) event.preventDefault();
  }
  save() {
    if (!this.owner() || !this.visible() || this.busy()) return;
    const body = normalizeCustomer(this.form.getRawValue()),
      errors = validateCustomer(body);
    this.errors.set(errors);
    this.error.set('');
    if (Object.keys(errors).length) return;
    const confirmed = !!body.phone && body.phone === this.confirmedPhone();
    if (this.duplicates()?.totalElements && !confirmed) {
      this.error.set('Số điện thoại đã tồn tại. Xem hồ sơ hoặc xác nhận vẫn lưu.');
      return;
    }
    const accepted = this.confirmedSocial(),
      confirmedSocial: SocialValues = {};
    for (const { key } of SOCIAL_FIELDS)
      if (body[key] && accepted[key] === body[key]) confirmedSocial[key] = body[key];
    if (this.socialDuplicates().some((d) => !confirmedSocial[d.field])) {
      this.error.set('Tên tài khoản đã có trong hồ sơ khác. Xem hồ sơ hoặc xác nhận vẫn lưu.');
      return;
    }
    const request = {
      ...body,
      ...(confirmed ? { confirmDuplicatePhone: true, confirmedPhone: body.phone! } : {}),
      ...(Object.keys(confirmedSocial).length ? { confirmedSocial } : {}),
    };
    const customer = this.customer(),
      epoch = this.auth.epoch(),
      generation = this.generation;
    this.busy.set(true);
    this.submission = (
      customer ? this.api.update(customer.id, customer.version, request) : this.api.create(request)
    )
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (result) => {
          if (epoch !== this.auth.epoch() || generation !== this.generation || !this.owner())
            return;
          this.reset();
          this.opener?.focus();
          this.saved.emit(result);
        },
        error: (e) => {
          if (epoch !== this.auth.epoch() || generation !== this.generation) return;
          this.busy.set(false);
          this.errors.set(e.error?.fieldErrors || {});
          this.socialDuplicates.update((all) => e.error?.socialDuplicates ?? all);
          if (e.error?.error === 'CUSTOMER_SOCIAL_DUPLICATE') {
            this.error.set('Tên tài khoản đã có trong hồ sơ khác. Vui lòng kiểm tra hồ sơ trùng.');
          } else if (e.error?.error === 'CUSTOMER_PHONE_DUPLICATE') {
            this.duplicates.set(e.error.duplicates);
            this.confirmedPhone.set(null);
            this.error.set('Số điện thoại đã tồn tại. Vui lòng kiểm tra hồ sơ trùng.');
          } else if (e.error?.error === 'version_conflict') {
            this.conflict.set(true);
            this.error.set('Dữ liệu đã thay đổi. Tải lại hồ sơ trước khi lưu.');
          } else if (e.status === 0 || e.status >= 500)
            this.error.set(
              'Chưa xác định được kết quả lưu. Vui lòng kiểm tra danh sách trước khi thử lại.',
            );
          else
            this.error.set(
              e.status === 403
                ? 'Bạn không có quyền lưu khách hàng.'
                : 'Không thể lưu. Kiểm tra dữ liệu và thử lại.',
            );
        },
      });
  }
  /** One yes covers every duplicate on screen, and only those. */
  confirmDuplicates() {
    const body = normalizeCustomer(this.form.getRawValue());
    if (this.duplicates()?.totalElements) this.confirmedPhone.set(body.phone);
    this.confirmedSocial.update((all) => ({
      ...all,
      ...Object.fromEntries(this.socialDuplicates().map((d) => [d.field, body[d.field]])),
    }));
    this.save();
  }
  moreDuplicates() {
    const p = this.duplicates(),
      phone = normalizePhone(this.form.controls.phone.value);
    if (!p || !phone || p.page + 1 >= p.totalPages) return;
    const generation = this.generation;
    this.api
      .duplicates(phone, this.customer()?.id, p.page + 1, p.size)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (next) => {
          if (
            generation === this.generation &&
            phone === normalizePhone(this.form.controls.phone.value)
          )
            this.duplicates.set({ ...next, items: [...p.items, ...next.items] });
        },
        error: () => this.error.set('Chưa tải được các hồ sơ trùng. Vui lòng thử lại.'),
      });
  }
  async reload() {
    const customer = this.customer(),
      generation = this.generation;
    if (!customer || this.busy()) return;
    if (!(await this.confirm.ask(discard('Tải lại hồ sơ sẽ bỏ nội dung đang nhập.')))) return;
    if (this.busy() || generation !== this.generation) return;
    this.busy.set(true);
    this.api
      .detail(customer.id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (c) => {
          if (generation !== this.generation) return;
          this.busy.set(false);
          this.open(c);
        },
        error: () => {
          if (generation === this.generation) {
            this.busy.set(false);
            this.error.set('Chưa tải lại được hồ sơ. Dữ liệu đang nhập được giữ lại.');
          }
        },
      });
  }
}
