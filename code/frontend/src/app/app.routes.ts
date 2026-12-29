import { CanDeactivateFn, Routes, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './core/auth/auth.service';
import { requireAdmin } from './core/auth/auth.guard';

const pendingBookChanges: CanDeactivateFn<{ canLeave(): boolean | Promise<boolean> }> = (component) =>
  component.canLeave();

const requireOwner = () =>
  inject(AuthService).user()?.role === 'OWNER' || inject(Router).createUrlTree(['/admin/sach']);

export const routes: Routes = [
  {
    path: 'admin/dang-nhap',
    title: 'Đăng nhập quản trị | Mẹ Mây',
    loadComponent: () => import('./features/admin/login/login').then((m) => m.Login),
  },
  {
    path: 'admin',
    canActivate: [requireAdmin],
    loadComponent: () => import('./layouts/admin-layout/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: 'orders/new', title: 'Tạo đơn hàng | Mẹ Mây', canActivate: [requireOwner], canDeactivate: [pendingBookChanges], loadComponent: () => import('./features/admin/orders/order-detail/order-detail').then(m => m.OrderDetailPage) },
      { path: 'orders/nhap-doi-chieu', title: 'Nhập lại đơn hàng | Mẹ Mây', canActivate: [requireOwner], loadComponent: () => import('./features/admin/orders/order-import/order-import').then(m => m.OrderImport) },
      { path: 'orders/:id', title: 'Chi tiết đơn hàng | Mẹ Mây', canActivate: [requireOwner], canDeactivate: [pendingBookChanges], loadComponent: () => import('./features/admin/orders/order-detail/order-detail').then(m => m.OrderDetailPage) },
      { path: 'orders', title: 'Đơn hàng | Mẹ Mây', canActivate: [requireOwner], loadComponent: () => import('./features/admin/orders/order-list/order-list').then(m => m.OrderList) },
      { path: 'feedback', title: 'Feedback khách | Mẹ Mây', canActivate: [requireOwner], canDeactivate: [pendingBookChanges], loadComponent: () => import('./features/admin/home-feedback/home-feedback').then(m => m.HomeFeedbackPage) },
      { path: 'livestream', title: 'Livestream | Mẹ Mây', canActivate: [requireOwner], loadComponent: () => import('./features/admin/live/live-page').then(m => m.LivePage) },
      { path: 'customers', runGuardsAndResolvers: 'paramsOrQueryParamsChange', title: 'Khách hàng | Mẹ Mây', canDeactivate: [pendingBookChanges], loadComponent: () => import('./features/admin/customers/customer-list/customer-list').then(m => m.CustomerList) },
      { path: 'customers/:id', runGuardsAndResolvers: 'paramsOrQueryParamsChange', title: 'Hồ sơ khách hàng | Mẹ Mây', canDeactivate: [pendingBookChanges], loadComponent: () => import('./features/admin/customers/customer-detail/customer-detail').then(m => m.CustomerDetailPage) },
      {
        path: 'nhan-vien',
        title: 'Hồ sơ nhân viên | Mẹ Mây',
        canActivate: [requireOwner],
        loadComponent: () => import('./features/admin/attendance/employees').then((m) => m.Employees),
      },
      {
        path: 'cham-cong/lich',
        title: 'Lịch làm việc | Mẹ Mây',
        canActivate: [requireOwner],
        canDeactivate: [pendingBookChanges],
        loadComponent: () => import('./features/admin/attendance/schedule').then((m) => m.Schedule),
      },
      {
        path: 'cham-cong/bao-cao',
        title: 'Bảng công | Mẹ Mây',
        canActivate: [requireOwner],
        loadComponent: () => import('./features/admin/attendance/report').then((m) => m.AttendanceReport),
      },
      {
        path: 'nhan-vien/:employeeId/cham-cong',
        title: 'Chấm công | Mẹ Mây',
        canActivate: [requireOwner],
        loadComponent: () => import('./features/admin/attendance/punch').then((m) => m.Punch),
      },
      { path: 'cham-cong', pathMatch: 'full', redirectTo: 'nhan-vien' },
      { path: 'thung-rac', title: 'Thùng rác | Mẹ Mây', canActivate: [requireOwner], loadComponent: () => import('./features/admin/trash/trash-page/trash-page').then(m => m.TrashPage) },
      {
        path: 'flash-sale',
        canDeactivate: [pendingBookChanges],
        canActivate: [
          () =>
            inject(AuthService).user()?.role === 'OWNER' ||
            inject(Router).createUrlTree(['/admin/sach']),
        ],
        loadComponent: () =>
          import('./features/admin/flash-sale/flash-sale').then((m) => m.FlashSaleEditor),
      },
      {
        path: 'sach-noi-bat',
        title: 'Hiển thị sách nổi bật | Mẹ Mây',
        canDeactivate: [pendingBookChanges],
        canActivate: [
          () =>
            inject(AuthService).user()?.role === 'OWNER' ||
            inject(Router).createUrlTree(['/admin/sach']),
        ],
        loadComponent: () =>
          import('./features/admin/home-featured/home-featured').then(
            (m) => m.HomeFeaturedEditor,
          ),
      },
      {
        path: 'combo',
        title: 'Combo sách | Mẹ Mây',
        loadComponent: () => import('./features/admin/combos/combo-list/combo-list').then((m) => m.ComboList),
      },
      {
        path: 'combo/moi',
        title: 'Tạo combo | Mẹ Mây',
        canActivate: [requireOwner],
        canDeactivate: [pendingBookChanges],
        loadComponent: () => import('./features/admin/combos/combo-editor/combo-editor').then((m) => m.ComboEditor),
      },
      {
        path: 'combo/:id',
        title: 'Combo | Mẹ Mây',
        canDeactivate: [pendingBookChanges],
        loadComponent: () => import('./features/admin/combos/combo-editor/combo-editor').then((m) => m.ComboEditor),
      },
      { path: 'bo-suu-tap', pathMatch: 'full', redirectTo: 'combo' },
      {
        path: 'chu-de',
        title: 'Chủ đề | Mẹ Mây',
        canDeactivate: [pendingBookChanges],
        loadComponent: () =>
          import('./features/admin/topics/topic-list/topic-list').then((m) => m.TopicList),
      },
      {
        path: 'sach',
        title: 'Quản lý sách | Mẹ Mây',
        loadComponent: () =>
          import('./features/admin/books/book-list/book-list').then((m) => m.BookList),
      },
      {
        path: 'sach/moi',
        title: 'Thêm sách | Mẹ Mây',
        canDeactivate: [pendingBookChanges],
        loadComponent: () =>
          import('./features/admin/books/book-editor/book-editor').then((m) => m.BookEditor),
      },
      {
        path: 'sach/import',
        title: 'Import sách | Mẹ Mây',
        canActivate: [
          () =>
            inject(AuthService).user()?.role === 'OWNER' ||
            inject(Router).createUrlTree(['/admin/sach']),
        ],
        canDeactivate: [pendingBookChanges],
        loadComponent: () =>
          import('./features/admin/books/book-import/book-import').then((m) => m.BookImport),
      },
      {
        path: 'sach/:id/xem-truoc',
        title: 'Xem trước sách | Mẹ Mây',
        loadComponent: () =>
          import('./features/admin/books/book-preview/book-preview').then((m) => m.BookPreview),
      },
      {
        path: 'sach/:id',
        title: 'Chỉnh sửa sách | Mẹ Mây',
        canDeactivate: [pendingBookChanges],
        loadComponent: () =>
          import('./features/admin/books/book-editor/book-editor').then((m) => m.BookEditor),
      },
      {
        path: '',
        pathMatch: 'full',
        title: 'Quản trị | Mẹ Mây',
        loadComponent: () => import('./features/admin/dashboard/dashboard-page').then((m) => m.DashboardPage),
      },
    ],
  },
  {
    path: '',
    loadComponent: () =>
      import('./layouts/public-layout/public-layout').then((m) => m.PublicLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
      },
      {
        path: 'sach',
        loadComponent: () =>
          import('./features/catalogue/catalogue-page/catalogue-page').then((m) => m.CataloguePage),
      },
      {
        path: 'sach/:slug',
        loadComponent: () =>
          import('./features/catalogue/book-detail/book-detail').then((m) => m.BookDetail),
      },
      {
        path: 'combo-sach',
        loadComponent: () =>
          import('./features/combo/combo-list-page/combo-list-page').then((m) => m.ComboListPage),
      },
      {
        path: 'combo-sach/:slug',
        loadComponent: () =>
          import('./features/combo/combo-detail-page/combo-detail-page').then((m) => m.ComboDetailPage),
      },
      { path: 'bo-suu-tap', pathMatch: 'full', redirectTo: '/combo-sach' },
      { path: 'bo-suu-tap/:slug', redirectTo: '/combo-sach' },
      {
        path: 'chu-de/:slug',
        data: { mode: 'topic' },
        loadComponent: () =>
          import('./features/catalogue/catalogue-page/catalogue-page').then((m) => m.CataloguePage),
      },
      {
        path: 'flash-sale',
        loadComponent: () =>
          import('./features/catalogue/flash-sale-page/flash-sale-page').then(
            (m) => m.FlashSalePage,
          ),
      },
      {
        // The Worker answers this with a 301 before Angular; a function, because `ng serve` drops the query of a plain one.
        path: 'lien-he',
        pathMatch: 'full',
        redirectTo: ({ queryParams }) => inject(Router).createUrlTree(['/ve-chung-toi'], { queryParams }),
      },
      {
        path: 've-chung-toi',
        loadComponent: () =>
          import('./features/information/about-page/about-page').then((m) => m.AboutPage),
      },
      {
        path: 'quan-tam',
        loadComponent: () =>
          import('./features/wishlist/wishlist-page/wishlist-page').then((m) => m.WishlistPage),
      },
      {
        path: 'chinh-sach-bao-mat',
        loadComponent: () =>
          import('./features/information/policies/privacy-page').then((m) => m.PrivacyPage),
      },
      {
        path: 'dieu-khoan-su-dung',
        loadComponent: () =>
          import('./features/information/policies/terms-page').then((m) => m.TermsPage),
      },
      {
        path: 'van-chuyen-doi-tra',
        loadComponent: () =>
          import('./features/information/policies/shipping-page').then((m) => m.ShippingPage),
      },
      {
        path: '**',
        loadComponent: () => import('./features/information/not-found').then((m) => m.NotFound),
      },
    ],
  },
];
