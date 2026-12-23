import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER } from 'rxjs';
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
});
