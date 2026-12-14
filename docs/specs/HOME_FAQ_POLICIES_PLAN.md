# HOME-FAQ-01 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay ô "Cách hỏi mua sách" bằng ô "Keep sách 14 ngày", thêm FAQ cuối trang chủ, ba trang chính sách và trang Về chúng tôi thay Liên hệ, đúng chữ đã duyệt.

**Architecture:** Chữ nằm trong template/hằng TypeScript của frontend Angular SSR (cách A). FAQ có một nguồn duy nhất `HOME_FAQ`, dùng cho khối HTML, JSON-LD và trang Vận chuyển. Backend chỉ thêm 3 đường dẫn vào `/api/v1/sitemap`.

**Tech Stack:** Angular 21 SSR trên Cloudflare Workers, Vitest qua `ng test`; Spring Boot + JUnit.

**Spec:** [HOME_FAQ_POLICIES.md](HOME_FAQ_POLICIES.md) — chữ ở mục 1–3 là bản duyệt, chép nguyên văn.

## Global Constraints

- Không thêm dependency. Không tự thêm câu cam kết ngoài spec.
- Chữ hiển thị chép đúng spec mục 1–3 (dấu tiếng Việt, số tiền dạng `100.000đ`).
- Branch `claude/home-faq` tạo từ `dev`; tích hợp vào `dev`, không đụng `main`; commit không có Co-Authored-By.
- Frontend test: `cd code/frontend && npm test -- --include='<glob>/**/*.spec.ts'` (glob phải kết thúc `**/*.spec.ts`).
- Backend test: từ gốc repo `bash code/backend/run-local.sh -q test -Dtest=<Class>`.
- Ngoài phạm vi: link giấy phép mã nguồn mở, bản đồ, sửa chữ trong admin.

## Review Focus

1. Trang chủ lỗi API hoặc chưa có kệ sách: FAQ vẫn hiện (Task 1 test).
2. Rời trang chủ sang trang khác bằng router: JSON-LD FAQPage không còn trong `head` (Task 1 test).
3. Trình duyệt chặn localStorage: nút xoá không ném lỗi, vẫn báo đã xoá phần xoá được (Task 3 test).
4. API liên hệ lỗi hoặc `hotlineUrl` null: nút Zalo vẫn trỏ `https://zalo.me/0703260005` (Task 2 test).
5. Link `/lien-he` cũ (có query, có `/` cuối) phải tới `/ve-chung-toi`, không 404 (Task 5 test).
6. Người dùng bấm "Xem câu hỏi thường gặp" khi khối FAQ chưa render (không có `#cau-hoi-thuong-gap`): hộp thoại vẫn đóng, không lỗi (Task 2 test).

---

### Task 1: FAQ trang chủ + JSON-LD

**Files:**
- Create: `code/frontend/src/app/features/home/home-faq/faq-content.ts`
- Create: `code/frontend/src/app/features/home/home-faq/home-faq.ts`, `.html`, `.scss`, `.spec.ts`
- Modify: `code/frontend/src/app/features/home/home-page.html` (đặt `<app-home-faq />` sau khối `@if/@else` kệ sách, ngoài mọi nhánh, trước các `<app-…-dialog>`), `home-page.ts` (imports), `home-page.spec.ts`

**Interfaces:**
- Produces: `export interface FaqItem { question: string; answerHtml: string }`; `export const HOME_FAQ: readonly FaqItem[]` (9 câu, thứ tự spec mục 2); `export const HOME_FAQ_TITLE = 'Mua sách ngoại văn cũ tại Mẹ Mây'`; `export const HOME_FAQ_INTRO` (đoạn giới thiệu); `export const FAQ_ANCHOR_ID = 'cau-hoi-thuong-gap'`; component `HomeFaq` selector `app-home-faq`.

- [ ] **Step 1: Viết test hỏng** trong `home-faq.spec.ts`:
  - `renders intro and 9 questions with the first open`: `section#cau-hoi-thuong-gap` có `h2` = `HOME_FAQ_TITLE`; `details` đếm được 9; chỉ `details[0]` có `open`; `summary` thứ 5 = "Phí vận chuyển tính thế nào?"; câu 5 có `table` 4 dòng `tbody tr`; câu 3 có `li` 4 mục.
  - `adds one FAQPage JSON-LD to head and removes it on destroy`: sau render, `document.head.querySelectorAll('script[type="application/ld+json"][data-faq]')` dài 1; JSON parse có `@type: 'FAQPage'`, `mainEntity.length === 9`, `mainEntity[0].name === HOME_FAQ[0].question`; tạo lại component lần hai vẫn chỉ 1 script; `fixture.destroy()` → 0 script.
  - Trong `home-page.spec.ts`: `shows FAQ even when home API fails` — dựng trang ở nhánh lỗi (như test lỗi có sẵn), `app-home-faq` tồn tại.
- [ ] **Step 2:** Chạy `npm test -- --include='src/app/features/home/**/*.spec.ts'` → FAIL (thiếu `home-faq`).
- [ ] **Step 3:** Viết `faq-content.ts` (chữ đúng spec mục 2; câu 3 là `<ul>`, câu 5 là `<table>` với `<thead>` "Giá trị đơn / Phí ship" và dòng ghi chú 3kg), `HomeFaq` hiển thị `answerHtml` qua `[innerHTML]`. JSON-LD: inject `DOCUMENT`, xoá script `[data-faq]` cũ rồi tạo `script[type=application/ld+json][data-faq]` trong `head` với `{ '@context':'https://schema.org','@type':'FAQPage', mainEntity: HOME_FAQ.map(q => ({ '@type':'Question', name:q.question, acceptedAnswer:{ '@type':'Answer', text:q.answerHtml } })) }`; gỡ trong `DestroyRef.onDestroy`. Chạy cả SSR lẫn trình duyệt (không bọc `isPlatformBrowser`).
- [ ] **Step 4:** Chạy lại lệnh Step 2 → PASS.
- [ ] **Step 5:** Commit `feat(home): add FAQ section with FAQPage data`.

### Task 2: Ô và hộp thoại Keep sách (thay Cách hỏi mua sách)

**Files:**
- Create: `code/frontend/src/app/features/home/keep-dialog/keep-dialog.ts`, `.html`, `.scss`, `.spec.ts`
- Delete: `code/frontend/src/app/features/home/how-to-buy-dialog/` (4 file); `code/frontend/public/images/how-to-buy-contact.jpg` nếu `grep -r how-to-buy-contact code/frontend/src` không còn kết quả
- Modify: `home-page.html` (ô thứ hai), `home-page.ts`, `home-page.spec.ts`

**Interfaces:**
- Consumes: `FAQ_ANCHOR_ID` (Task 1); `SHOP_ZALO_URL` từ `core/outage/outage-page.ts`; `PublicApi.contact(): Observable<ContactConfig>` (`hotlineUrl: string | null`).
- Produces: `KeepDialog` selector `app-keep-dialog`, API giống `ShippingPromoDialog`: `open(returnFocus?)`, `close()`, `onClose()`, `onBackdropClick(e)`, `closed` output; thêm `readonly zaloUrl: Signal<string>` và `showFaq(): void`. `HomePage.keepDialog?: KeepDialog`, `HomePage.openKeep(trigger?)` (thay `howToBuyDialog`/`openHowToBuy`).

- [ ] **Step 1: Viết test hỏng** `keep-dialog.spec.ts` (copy khung mock `showModal/close` từ `shipping-promo-dialog.spec.ts`):
  - `renders title, intro and 4 step titles`: `#keep-title` = "Keep đơn tại Mẹ Mây"; 4 `.step-card` theo đúng 4 tiêu đề spec mục 1; có câu mở đầu "Chưa muốn nhận ngay?".
  - `primary CTA links to contact hotline`: `PublicApi.contact` trả `{hotlineUrl:'https://zalo.me/0966075005', …}` → sau `open()`, `a.primary-cta` có text "Nhắn Zalo để keep sách", `href` đó, `target="_blank"`, `rel="noopener noreferrer"`.
  - `falls back to shop Zalo when contact fails or is empty`: `contact` ném lỗi → `href === 'https://zalo.me/0703260005'`; tương tự với `hotlineUrl: null`.
  - `secondary CTA closes and focuses FAQ heading`: gắn `<section id="cau-hoi-thuong-gap"><h2 tabindex="-1">` vào `document.body`; bấm nút "Xem câu hỏi thường gặp" → dialog không còn `open`, `document.activeElement` là `h2` đó, `scrollIntoView` được gọi (mock).
  - `secondary CTA still closes when FAQ is missing`: không có section → dialog đóng, không throw.
  - Trong `home-page.spec.ts`: đổi test how-to-buy thành `opens keep dialog when clicking "Keep sách 14 ngày" box` (selector `button.info-box-item[aria-label="Cách keep đơn tại Mẹ Mây"]`, text `.box-title` chứa "KEEP SÁCH" và "14 NGÀY", `openSpy` gọi với `button`); thêm assertion không còn `app-how-to-buy-dialog`.
- [ ] **Step 2:** Chạy `npm test -- --include='src/app/features/home/**/*.spec.ts'` → FAIL.
- [ ] **Step 3:** Viết `KeepDialog` theo khuôn `ShippingPromoDialog`; gọi `PublicApi.contact()` một lần ở lần `open()` đầu, `zaloUrl` mặc định `SHOP_ZALO_URL` (SSR có href hợp lệ). `showFaq()`: `close()`, rồi tìm `#cau-hoi-thuong-gap`, `scrollIntoView({behavior:'smooth', block:'start'})`, focus `h2` (HomeFaq đặt `tabindex="-1"` cho `h2` — sửa Task 1 template nếu chưa có). Biểu tượng ô: SVG túi/hộp có ổ khoá đơn giản, cùng kích thước 34–36. Xoá how-to-buy và cập nhật trang chủ.
- [ ] **Step 4:** Chạy lại Step 2 → PASS; chạy `npm test` toàn bộ → PASS.
- [ ] **Step 5:** Commit `feat(home): replace how-to-buy box with keep dialog`.

### Task 3: Xoá dữ liệu trên thiết bị

**Files:**
- Create: `code/frontend/src/app/core/device-data.ts`, `device-data.spec.ts`
- Modify: `code/frontend/src/app/features/wishlist/wishlist-store.ts` (+ spec)

**Interfaces:**
- Produces: `WishlistStore.clear(): void` (ghi `[]` qua `write`, như `remove`; không làm gì khi chưa `ready`); `export const DEVICE_DATA_KEYS = ['memay.wishlist.v1','memay.searchHistory.v1','memay.metrics.visit.v1','memay.metrics.views.v1','memay.uiLang.v1','memay.theme.v1'] as const` (dùng lại hằng `WISHLIST_KEY`, `SEARCH_HISTORY_KEY`, `VISIT_KEY`, `VIEWS_KEY`, `UI_LANG_KEY`, riêng theme là chuỗi); `@Injectable({providedIn:'root'}) class DeviceData { clear(): boolean }` — xoá từng khoá trong try/catch, gọi `WishlistStore.clear()`, trả `true` nếu không khoá nào ném lỗi.

- [ ] **Step 1: Viết test hỏng:**
  - `wishlist-store.spec.ts` › `clear empties codes and storage`: có 2 mã → `clear()` → `codes()` rỗng, storage `WISHLIST_KEY` = `'[]'`.
  - `device-data.spec.ts` › `removes customer keys and keeps admin hint`: đặt cả 6 khoá + `memay.admin.v1`; `clear()` trả `true`; 6 khoá `null`; `memay.admin.v1` còn `'1'`; `WishlistStore.codes()` rỗng.
  - `device-data.spec.ts` › `returns false without throwing when storage throws`: `localStorage.removeItem` mock ném → `clear()` trả `false`, không throw.
- [ ] **Step 2:** `npm test -- --include='src/app/core/**/*.spec.ts' --include='src/app/features/wishlist/**/*.spec.ts'` → FAIL.
- [ ] **Step 3:** Cài `WishlistStore.clear` và `DeviceData`.
- [ ] **Step 4:** Chạy lại → PASS.
- [ ] **Step 5:** Commit `feat(privacy): clear customer data stored on this device`.

### Task 4: Ba trang chính sách, route và footer

**Files:**
- Create: `code/frontend/src/app/features/information/policies/policy.scss`, `policy-dates.ts`, `code/frontend/src/app/features/information/shop-info.ts`
- Create: `privacy-page.ts/.html/.spec.ts`, `terms-page.ts/.html/.spec.ts`, `shipping-page.ts/.html/.spec.ts` trong cùng thư mục
- Modify: `code/frontend/src/app/app.routes.ts` (3 route trước `**`), `layouts/public-layout/public-layout.html` (+ spec nếu khẳng định chữ footer cũ)

**Interfaces:**
- Consumes: `HOME_FAQ` (Task 1), `DeviceData.clear()` (Task 3), `PageMetadata.set(title, description, path)`, `Breadcrumb`.
- Produces: `shop-info.ts`: `export const SHOP_ADDRESS = 'Số 31 Khu Tái Định Cư Đường số 3, Khu phố Tây A, Phường Đông Hòa, Thành phố Hồ Chí Minh'` (TermsPage dùng); `export const POLICY_EFFECTIVE_DATE = '<dd/MM/yyyy>'` (để `'14/12/2026'` tạm, sửa thành ngày deploy production trong commit phát hành); `PrivacyPage`, `TermsPage`, `ShippingPage`.

Metadata (title / path):
| Component | Title | Path |
|---|---|---|
| PrivacyPage | `Chính sách bảo mật \| Mẹ Mây` | `/chinh-sach-bao-mat` |
| TermsPage | `Điều khoản sử dụng \| Mẹ Mây` | `/dieu-khoan-su-dung` |
| ShippingPage | `Vận chuyển, keep đơn và đổi trả \| Mẹ Mây` | `/van-chuyen-doi-tra` |

Description: một câu tóm tắt nội dung trang, ≤160 ký tự, không thêm cam kết.

- [ ] **Step 1: Viết test hỏng** (mỗi trang một spec, dùng `provideRouter([])` và PageMetadata thật với `PUBLIC_SITE_ORIGIN` giả):
  - Mỗi trang: `h1` đúng tên trang; `document.title` đúng bảng trên; canonical kết thúc bằng path; có "Ngày hiệu lực: " + `POLICY_EFFECTIVE_DATE`.
  - Privacy: có chữ "J&T hoặc SPX" và "1 năm sau đơn cuối"; bấm "Xoá dữ liệu trên thiết bị này" khi `confirm` mock trả `false` → `DeviceData.clear` không gọi; trả `true` → gọi một lần và hiện "Đã xoá dữ liệu trên thiết bị này"; `clear` trả `false` → hiện "Chưa xoá được hết dữ liệu. Bạn thử xoá dữ liệu duyệt web của trình duyệt nhé."
  - Terms: có địa chỉ "Số 31 Khu Tái Định Cư Đường số 3, Khu phố Tây A, Phường Đông Hòa".
  - Shipping: có đủ `question` của `HOME_FAQ[4..7]` và câu "bạn được mở kiện kiểm hàng khi nhận".
  - `app.routes` không cần test riêng; `public-layout.spec.ts`: footer có link `/chinh-sach-bao-mat`, `/dieu-khoan-su-dung`, `/van-chuyen-doi-tra` và chữ "Tiệm giữ sách sau khi xác nhận và nhận cọc qua Zalo.", không còn "Website không giữ sách."
- [ ] **Step 2:** `npm test -- --include='src/app/features/information/**/*.spec.ts' --include='src/app/layouts/**/*.spec.ts'` → FAIL.
- [ ] **Step 3:** Viết ba trang (chữ spec mục 3; Shipping lặp `HOME_FAQ.slice(4, 8)` bằng `<h2>question</h2><div [innerHTML]>`, cộng đoạn keep chép mục 1); route lazy `loadComponent`; footer thêm `<nav class="footer-nav" aria-label="Chính sách">` với 3 link và đổi dòng `footer-note`. Xác nhận bằng dòng lệnh `confirm('Xoá danh sách quan tâm, lịch sử tìm kiếm và lựa chọn đã lưu trên trình duyệt này?')`.
- [ ] **Step 4:** Chạy lại Step 2 → PASS; `npm test` toàn bộ → PASS.
- [ ] **Step 5:** Commit `feat(policies): add privacy, terms and shipping pages`.

### Task 5: Trang Về chúng tôi (thay Liên hệ)

**Files:**
- Create: `code/frontend/src/app/features/information/about-page/about-page.ts`, `.html`, `.scss`, `.spec.ts`
- Delete: `code/frontend/src/app/features/information/contact-page/`
- Modify: `code/frontend/src/app/app.routes.ts` (route `ve-chung-toi`, bỏ `lien-he`), `layouts/public-layout/public-layout.html` (3 link: menu desktop ~dòng 347, menu mobile ~516, footer ~533), `public-layout.ts` (`isActive`: khoá `'contact'` → `'about'`, so `p === '/ve-chung-toi'`), `public-layout.spec.ts`
- Modify: `code/frontend/src/worker-runtime.ts`, `worker-runtime.spec.ts`

**Interfaces:**
- Consumes: `SHOP_ADDRESS` (Task 4); `SHOP_ZALO_URL`; `COMMUNITY_URL` (`features/home/community-dialog/community-dialog.ts`); `PublicApi.contact()`; `PageMetadata.set`; `Breadcrumb`.
- Produces: `AboutPage` selector `app-about-page`.

Chữ: chép nguyên văn spec mục 3.4. Title `Về chúng tôi | Mẹ Mây`, path `/ve-chung-toi`, description đúng spec.

- [ ] **Step 1: Viết test hỏng:**
  - `about-page.spec.ts` › `renders approved sections`: `.eyebrow` = "Tiệm sách Mẹ Mây"; `h1` = "Về Mẹ Mây"; `h2` theo thứ tự: "Điều Mẹ Mây cam kết", "Nhắn tiệm nhé.", "Địa chỉ tiệm", "Theo dõi Mẹ Mây", "Chính sách"; có `SHOP_ADDRESS` và câu "Bạn nhắn tiệm trước khi ghé"; có "8:30 đến 20:30 mỗi ngày"; `a[href="tel:0966075005"]`, `a[href="tel:0703260005"]`, `a[href="mailto:support@memaybooks.com"]`; 3 link chính sách; không có chữ "Website không giữ sách".
  - › `uses contact links and falls back when missing`: `contact` trả `hotlineUrl`/`groupUrl` → nút "Nhắn Zalo cho tiệm" và link cộng đồng dùng chúng; `contact` lỗi → `SHOP_ZALO_URL` và `COMMUNITY_URL`.
  - › `sets metadata`: `document.title` = "Về chúng tôi | Mẹ Mây", canonical kết thúc `/ve-chung-toi`.
  - `public-layout.spec.ts`: không còn `a[href="/lien-he"]`; có 3 link `/ve-chung-toi` chữ "Về chúng tôi"; ở URL `/ve-chung-toi` link menu desktop có `aria-current="page"`. Sửa mọi test cũ khẳng định "Liên hệ".
  - `worker-runtime.spec.ts` › `redirects /lien-he to /ve-chung-toi keeping query`: request `/lien-he?utm_source=zalo` → status 301, `Location` = `https://<origin>/ve-chung-toi?utm_source=zalo`, không gọi Angular handler; `/lien-he/` (có `/` cuối) cũng 301.
- [ ] **Step 2:** `npm test -- --include='src/app/features/information/**/*.spec.ts' --include='src/app/layouts/**/*.spec.ts' --include='src/worker-runtime.spec.ts'` → FAIL.
- [ ] **Step 3:** Viết `AboutPage` (khung lấy từ `ContactPage`, giữ class `public-intro`/`eyebrow`); cập nhật route, layout, `isActive`; trong `worker-runtime.ts` thêm nhánh cạnh `/robots.txt`: `pathname` là `/lien-he` hoặc `/lien-he/` → `Response` 301, `Location: url.origin + '/ve-chung-toi' + url.search`. Xoá `contact-page/`; `grep -rn "lien-he\|ContactPage" code/frontend/src` chỉ còn nhánh redirect và test của nó.
- [ ] **Step 4:** Chạy lại Step 2 → PASS; `npm test` toàn bộ → PASS.
- [ ] **Step 5:** Commit `feat(about): replace contact page with about us`.

### Task 6: Sitemap, kiểm SSR thật và tài liệu

**Files:**
- Modify: `code/backend/src/main/java/vn/memay/catalogue/PublicCatalogueController.java` (`sitemap()`), `code/backend/src/test/java/vn/memay/catalogue/PublicCatalogueApiTest.java`
- Modify: `code/frontend/scripts/check-ssr.mjs`
- Modify: `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`, `docs/README.md`

- [ ] **Step 1: Test hỏng:** trong test sitemap có sẵn, thêm `assertThat(paths).contains("/chinh-sach-bao-mat","/dieu-khoan-su-dung","/van-chuyen-doi-tra","/ve-chung-toi")` và `doesNotContain("/lien-he")`.
- [ ] **Step 2:** `bash code/backend/run-local.sh -q test -Dtest=PublicCatalogueApiTest` → FAIL.
- [ ] **Step 3:** Thêm 4 `SitemapEntry(path, null)` ngay sau `/sach`.
- [ ] **Step 4:** Chạy lại → PASS.
- [ ] **Step 5:** `check-ssr.mjs`: thay dòng `/lien-he` bằng `['/ve-chung-toi','Về chúng tôi | Mẹ Mây','Về Mẹ Mây']`, thêm 3 dòng chính sách (title theo bảng Task 4, heading = tên trang); kiểm `fetch('/lien-he?utm_source=zalo',{redirect:'manual'})` trả 301, `location` kết thúc `/ve-chung-toi?utm_source=zalo`; với `/` thêm assert HTML chứa `id="cau-hoi-thuong-gap"`, "Mua sách ngoại văn cũ tại Mẹ Mây" và `"@type":"FAQPage"`.
- [ ] **Step 6: Chạy thật:** backend `bash code/backend/run-local.sh` và `cd code/frontend && npm run dev:workers` (nền), rồi `node scripts/check-ssr.mjs http://127.0.0.1:8787` → mọi dòng PASS; `curl -s http://127.0.0.1:8787/sitemap.xml | grep -c chinh-sach-bao-mat` → 1. Mở trang chủ trên trình duyệt: bấm ô Keep, hai nút hoạt động; trang bảo mật xoá được danh sách quan tâm; menu "Về chúng tôi" sáng khi ở trang đó. Dừng hai tiến trình.
- [ ] **Step 7:** Tài liệu: DESIGN.md ghi ô Keep, FAQ, 3 trang chính sách, trang Về chúng tôi thay Liên hệ và nguồn chữ là spec; PROGRESS dòng `HOME-FAQ-01`; DEV_LOG checkpoint mới (lệnh đã chạy và kết quả). Giữ spec/plan tới khi chủ nghiệm thu.
- [ ] **Step 8:** Commit `docs(home): record FAQ and policy pages`, rồi fast-forward `dev`.
