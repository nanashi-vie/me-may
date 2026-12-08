import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PageMetadata } from '../../core/page-metadata';
import { TrashIcon } from '../../shared/trash-icon/trash-icon';
import { ToastHost } from '../../shared/toast/toast';
import { AdminNavIcon } from './admin-nav-icon';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TrashIcon, AdminNavIcon, ToastHost],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
})
export class AdminLayout {
  constructor() {
    inject(PageMetadata).admin('Quản trị | Mẹ Mây');
  }
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly bookMenuOpen = signal(true);
  readonly employeeMenuOpen = signal(
    this.router.url.startsWith('/admin/nhan-vien') || this.router.url.startsWith('/admin/cham-cong'),
  );
  readonly userInitials = computed(() => {
    const email = this.auth.user()?.email || '';
    return email.charAt(0).toUpperCase() || 'A';
  });

  toggleBookMenu() {
    this.bookMenuOpen.update((open) => !open);
  }

  logout() {
    this.busy.set(true);
    this.auth.logout().subscribe({
      next: () => {
        this.busy.set(false);
        void this.router.navigateByUrl('/admin/dang-nhap');
      },
      error: () => {
        this.busy.set(false);
        this.error.set('Chưa đăng xuất được. Vui lòng thử lại.');
      },
    });
  }
}
