import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { PageMetadata } from '../../../core/page-metadata';
import { TYPE_WHILE_COMPOSING } from '../../../shared/typing/typing';

function waitText(error: HttpErrorResponse): string {
  const seconds = Number(error.headers.get('Retry-After'));
  if (!(seconds > 0)) return 'ít phút';
  return seconds < 60 ? `${seconds} giây` : `${Math.ceil(seconds / 60)} phút`;
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  providers: [TYPE_WHILE_COMPOSING],
  templateUrl: './login.html',
})
export class Login {
  constructor() {
    inject(PageMetadata).admin('Đăng nhập quản trị | Mẹ Mây');
  }
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  submit() {
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth
      .login(email, password)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: () => {
          this.form.controls.password.reset();
          void this.router.navigateByUrl('/admin');
        },
        error: (error: HttpErrorResponse) => {
          this.form.controls.password.reset();
          this.error.set(
            error.status === 401
              ? 'Email hoặc mật khẩu không đúng.'
              : error.status === 429
                ? `Thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ${waitText(error)}.`
                : 'Chưa kết nối được hệ thống. Vui lòng thử lại.',
          );
        },
      });
  }
}
