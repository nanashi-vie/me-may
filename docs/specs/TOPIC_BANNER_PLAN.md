# Dải tranh Chủ đề — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Title kệ Chủ đề ở trang chủ và đầu trang `/chu-de/:slug` thành dải tranh SVG viền mây, màu và tranh theo slug.

**Architecture:** Một component `TopicBanner` nhận slug, tên, mô tả và cấp tiêu đề; bảng màu và tên file tranh nằm trong một hàm thuần `topicScene(slug)`.
Tranh là SVG tĩnh trong `public/topic-scenes/`, sinh từ một script Python được commit kèm. Không đổi API, không migration.

**Tech Stack:** Angular 21 signals (zoneless, SSR trên Workers), SCSS, Vitest; Python 3 thư viện chuẩn cho script sinh SVG.

**Spec:** [TOPIC_BANNER.md](TOPIC_BANNER.md) (owner duyệt 31/12/2026). Đọc cả spec trước khi làm.

## Global Constraints

- Branch `claude/topic-banner` từ `dev`, worktree `.claude/worktrees/topic-banner`, `npm ci` ở `code/frontend`. Commit đầu: spec, plan, chỉ mục,
  PROGRESS, DEV_LOG. Không đưa `docs/specs/VISUAL_SEARCH.md` vào commit. Không push, không đụng `main`. Commit không có attribution.
- Không thêm dependency. Không vẽ theo hình nhân vật có bản quyền (Peppa Pig, Disney); chú heo có nét riêng cùng kiểu gấu và thỏ.
- Chữ trắng trên nền dải tương phản ít nhất 6:1. Dải cao 206px, `≤720px` cao 150px.
- Không thêm cảnh báo dung lượng SCSS so với `dev`.
- Test (`code/frontend`): `npm test -- --include='<glob>'`; cuối cùng `npm test`, `npm run build`, `npm run build:workers`.

## Review Focus

1. Slug lạ, kể cả trùng tên thuộc tính của `Object` như `constructor`: ra cảnh mặc định, không vỡ ảnh (Task 2).
2. Đi thẳng từ chủ đề này sang chủ đề khác: trong lúc tải không được hiện tên chủ đề cũ trên tranh mới (Task 4).
3. Chủ đề không tồn tại hoặc backend lỗi: không có dải, vẫn còn đúng một `<h1>` (Task 4).
4. Tên hoặc mô tả rất dài do chủ nhập trong admin: cắt gọn trong dải, không tràn xuống mây hay lưới sách (Task 2, kiểm trình duyệt Task 5).
5. Kệ Chủ đề không có trong `topicStrip` hoặc thiếu mô tả: chỉ hiện tên, không để đoạn trống (Task 2, 3).

### Task 1: 13 cảnh SVG

**Files:** Create `code/frontend/scripts/topic-scenes.py`, `code/frontend/public/topic-scenes/<slug>-left.svg` và `-right.svg` (13 × 2, cảnh mặc định tên `default`).

**Interfaces:** Produces file `/topic-scenes/{slug}-left.svg`, `/topic-scenes/{slug}-right.svg`, `viewBox="0 0 480 206"`, không nền, màu đặt sẵn theo bảng ở spec §3.

- [ ] Chuyển `.local/topic-banner-preview/scenes.py` thành script: bảng `COLOURS` theo spec, bốn sắc độ pha trắng 9/20/35/55%, ghi ra `public/topic-scenes/`. Chạy lại phải ra đúng file cũ.
- [ ] Vẽ 9 cảnh còn lại và cảnh mặc định theo bảng spec. Vùng 90px phía trong mỗi cảnh chỉ có chi tiết nhỏ vì chữ có thể nằm trên đó.
- [ ] Xem đủ 13 cảnh trên trình duyệt ở cỡ desktop và mobile, sửa lỗi nét. Mỗi file dưới 8KB.
- [ ] Commit `feat(topics): illustrated scenes for every open topic`.

### Task 2: Component `TopicBanner`

**Files:** Create `code/frontend/src/app/features/catalogue/topic-banner/topic-banner.ts|html|scss|spec.ts`, `topic-scenes.ts` cùng thư mục.

**Interfaces:** Produces
- `topicScene(slug: string): { colour: string; left: string; right: string }`; slug lạ trả cảnh `default`, màu `#3d5f80`.
- `<app-topic-banner [slug] [name] [description] [level]>`: `slug`, `name` là `input.required<string>()`; `description` là `input<string | null>(null)`; `level` là `input<1 | 2>(2)`.
  `level` 2: `<h2><a routerLink="/chu-de/slug">`, ảnh `loading="lazy"`. `level` 1: `<h1>` không link, ảnh `loading="eager"`.

- [ ] Viết test đỏ `topic-banner.spec.ts`:
  - mỗi slug trong bảng màu có đủ hai file SVG ở `public/topic-scenes/` và tương phản chữ trắng `>= 6`;
  - `topicScene('chua-co')` và `topicScene('constructor')` bằng cảnh `default`;
  - `level` 2 có `h2 a[href="/chu-de/khung-long"]` đúng chữ, không có `h1`; `level` 1 có `h1`, không có `a`;
  - `description` `null` hoặc `''` thì không có `p`; hai `img` có `alt=""`, `width="480"`, `height="206"`.
- [ ] Chạy `npm test -- --include='**/topic-banner.spec.ts'`, thấy đỏ vì chưa có component.
- [ ] Làm component. CSS: nền và tranh nằm trong một lớp trang trí, chế độ tối giảm sáng lớp đó; mây là `mask` SVG data URI tô `var(--page)`; chữ căn giữa phần trên mây;
  tên và mô tả cắt ở 2 dòng; `h2 a::after` phủ cả dải; rộng mỗi cảnh `clamp(170px, calc(50vw - 200px), 480px)`, `≤720px` là `min(57vw, 230px)`.
- [ ] Chạy lại test, thấy xanh. Commit `feat(topics): banner with a scene per topic`.

### Task 3: Kệ Chủ đề ở trang chủ

**Files:** Modify `code/frontend/src/app/features/home/home-page.html|scss|ts`, `home-page.spec.ts`.

**Interfaces:** Consumes `app-topic-banner`. Produces `HomePage.topicOf(href: string): { slug: string; description: string | null } | null`, `null` khi `href` không bắt đầu bằng `/chu-de/`.

- [ ] Sửa test kệ Chủ đề thành đỏ: `section.shelf--topic app-topic-banner h2 a` có chữ `Thể thao`, `href` `/chu-de/the-thao`; `.shelf-more` không có trong kệ Chủ đề; kệ thường vẫn có
  `Xem tất cả »`; mô tả lấy từ `topicStrip`; bỏ chủ đề khỏi `topicStrip` thì không có `p` trong dải.
- [ ] Thay header kệ Chủ đề bằng component, bỏ link cuối kệ, bỏ CSS `topic-shelf-head`; kệ Chủ đề rộng 100%, carousel bên trong giữ `min(1200px, 100% - 40px)`; bỏ đường kẻ.
- [ ] Chạy `npm test -- --include='**/home-page.spec.ts'`, thấy xanh. Commit `feat(home): topic shelves open with their scene`.

### Task 4: Trang `/chu-de/:slug`

**Files:** Modify `code/frontend/src/app/features/catalogue/catalogue-page/catalogue-page.html|scss|ts|spec.ts`.

**Interfaces:** Consumes `app-topic-banner` với `[level]="1"`. Produces signal `topicSlug: Signal<string>`.

- [ ] Viết test đỏ:
  - `/chu-de/the-thao`: `app-topic-banner h1` là `Thể thao`, đúng một `h1`, mô tả trong dải, `.heading-tools .book-count` có số cuốn;
  - đang tải (`Subject` chưa phát): dải đã có, tên lấy từ `taxonomy.topics`;
  - từ chủ đề A sang B khi B chưa trả dữ liệu: dải không còn tên A;
  - `books` lỗi 404: không có `app-topic-banner`, vẫn có đúng một `h1`;
  - `/sach`: không có dải, chip và ô sắp xếp như cũ.
- [ ] Đặt dải sau breadcrumb khi là trang chủ đề và không lỗi; đổi slug thì xóa tên và mô tả cũ; `title()` ở trang chủ đề lấy `topicName`, rồi nhãn taxonomy, rồi chuỗi rỗng khi đang tải.
- [ ] Gộp chip kiểu bìa, số cuốn, `Bộ lọc`, sắp xếp vào một hàng ở trang chủ đề; `/sach` giữ nguyên. Bỏ CSS `is-topic` cũ và `topic-desc`.
- [ ] Chạy `npm test -- --include='**/catalogue-page.spec.ts'`, thấy xanh. Commit `feat(topics): scene at the top of a topic page`.

### Task 5: Kiểm tra và bàn giao

- [ ] `npm test`, `npm run build`, `npm run build:workers` đạt; so cảnh báo SCSS với `dev`.
- [ ] HTML SSR của `/` và `/chu-de/<slug>` có tên và mô tả; slug sai trả 404 không có dải.
- [ ] Trình duyệt 375, 768, 1024, 1440, 1920px, sáng và tối: không đè chữ, `scrollWidth` không vượt `clientWidth`, không nhảy bố cục.
- [ ] Gộp quyết định vào `DESIGN.md` và [TOPICS](TOPICS.md) §4.3, §4.4; cập nhật PROGRESS, DEV_LOG. Commit docs.
- [ ] Owner xem đủ 13 cảnh rồi mới gộp `dev`.
