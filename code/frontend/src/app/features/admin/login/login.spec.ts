import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { Login } from './login';

describe('Login', () => {
  it('sends a password the keyboard is still composing', () => {
    const login = vi.fn(() => NEVER);
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: { login } }] });
    const f = TestBed.createComponent(Login);
    f.detectChanges();
    const type = (name: string, value: string) => {
      const input = f.nativeElement.querySelector(`input[formControlName="${name}"]`) as HTMLInputElement;
      input.dispatchEvent(new Event('compositionstart'));
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    type('email', 'owner@example.test');
    type('password', 'example');
    f.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    expect(login).toHaveBeenCalledWith('owner@example.test', 'example');
  });

  it.each([
    [429, '840', 'Thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 14 phút.'],
    [429, '61', 'Thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 2 phút.'],
    [429, '5', 'Thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 5 giây.'],
    [429, null, 'Thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ít phút.'],
    [401, null, 'Email hoặc mật khẩu không đúng.'],
  ])('answers %s with Retry-After %s', (status, wait, message) => {
    const headers = new HttpHeaders(wait ? { 'Retry-After': wait } : {});
    const login = () => throwError(() => new HttpErrorResponse({ status, headers }));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: { login } }] });
    const page = TestBed.createComponent(Login).componentInstance;
    page.form.setValue({ email: 'owner@example.test', password: 'example' });
    page.submit();
    expect(page.error()).toBe(message);
  });
});
