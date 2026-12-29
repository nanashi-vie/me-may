# Feedback của khách trên trang chủ — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang chủ có dải ảnh feedback thật trôi chậm phía trên FAQ; OWNER tự thêm, xếp, ẩn, gỡ ảnh ở `/admin/feedback`; sidebar có nhóm `Trang chủ web`.

**Architecture:** Dùng lại đường tải ảnh của banner (`hero_banner_upload`, worker, recipe `hero-v1`) với `purpose` mới là `FEEDBACK`. Danh sách ảnh nằm ở hai
bảng riêng, có `version`, trả kèm `GET /home`. Dải ảnh là vùng cuộn ngang thật, `requestAnimationFrame` tăng dần `scrollLeft`.

**Tech Stack:** Spring Boot 4 JDBC, Flyway, JUnit/AssertJ; Angular 21 signals (zoneless, SSR trên Workers), SCSS, Vitest.

**Spec:** [HOME_FEEDBACK.md](HOME_FEEDBACK.md) (owner duyệt 29/12/2026). Đọc cả spec trước khi làm; plan không chép lại các số ở mục 3.2 và 3.3.

## Global Constraints

- Branch `claude/home-feedback` từ `dev`, làm trong worktree `.claude/worktrees/home-feedback` vì owner đang chạy dev server ở checkout chính. Worktree cần
  symlink `.env`, `.local` từ checkout chính và `npm ci` ở `code/frontend`, `code/image-worker`.
- Commit đầu tiên của branch: spec, plan, chỉ mục, PROGRESS, DEV_LOG. Không đưa `docs/specs/VISUAL_SEARCH.md` vào commit. Không push, không đụng `main`.
  Commit không có Co-Authored-By hay attribution.
- Migration là `V61__home_feedback.sql`, chỉ thêm; nếu `dev` đã có V61 thì lấy số kế tiếp. Không sửa migration cũ, recipe `hero-v1` hay image worker.
- Không thêm dependency npm/Maven. Chữ trên giao diện chép đúng từ spec và plan. Thông báo admin dùng `Toast`, đỏ (`toast.error`) khi thiếu hoặc lỗi.
- **Không đưa ảnh, tên hoặc nội dung chat của khách vào Git, fixture, log.** Test dùng ảnh tự tạo (`ImageValidatorTest.image("jpeg")`).
- Mọi endpoint `/api/v1/admin/home-feedback/**` chỉ OWNER, kể cả GET. Tối đa 20 ảnh, mô tả tối đa 300 ký tự.
- Một lúc chỉ chạy một lệnh test backend vì chung database `me_may_test`; test frontend chạy song song với nó được.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (`code/frontend`): `npm test -- --include='<glob>'`.

## Review Focus

1. Khách chạm ảnh trên điện thoại, xem xong rồi đóng: focus trả về ảnh **không được** làm dải đứng yên mãi (Task 7).
2. Khách đang mở trang cũ khi chủ vừa gỡ một ảnh: ảnh 404 thì biến khỏi dải, không để khung ảnh vỡ (Task 7).
3. Chủ sửa tiếp trong lúc đang lưu: ô nhập bị khóa tới khi có kết quả, không mất chữ vừa gõ (Task 4).
4. OWNER thứ hai mở danh sách do người khác tải lên: thấy ảnh thu nhỏ và lưu được (Task 1, 2).
5. Ảnh gốc nhỏ hơn 800px: hai biến thể cùng kích thước, `srcset` không được có hai mục trùng nhau (Task 1).

## File Structure

| File | Vai trò |
|---|---|
| `db/migration/V61__home_feedback.sql` (mới) | Mở rộng `purpose`, hai bảng config và item |
| `catalogue/HomeFeedbackService.java`, `HomeFeedbackController.java` (mới) | Đọc, lưu danh sách; endpoint admin GET/PUT |
| `catalogue/{PublicCatalogueDtos,PublicCatalogueService}.java` | `Home.feedback` |
| `media/{HeroBannerMedia,HeroBannerController}.java` | `Purpose.FEEDBACK`, upload, xem trước, ảnh công khai, dọn ảnh |
| `auth/SecurityConfiguration.java`, `common/RequestLimitFilter.java`, frontend `src/worker-runtime.ts` | Quyền, giới hạn lượt gọi, header cache cho đường dẫn mới |
| `shared/photo-uploads/photo-uploads.ts` (mới) | Tải, chờ xử lý, thử lại, đổi thứ tự; tách từ `ComboImages` |
| `features/admin/home-feedback/home-feedback.*` (mới) | Trang `Feedback khách` |
| `layouts/admin-layout/{admin-layout,admin-nav-icon}.*` | Nhóm `Trang chủ web` |
| `features/home/feedback-strip/{strip-layout,strip-drift}.ts` (mới) | Ghép cột; chuyển động. Không phụ thuộc Angular |
| `features/home/feedback-strip/feedback-strip.*` (mới) | Khối trên trang chủ và xem ảnh lớn |

Backend ở `code/backend/src/main/java/vn/memay/`; frontend ở `code/frontend/src/app/` trừ khi ghi khác.

### Task 1: Bảng, API danh sách và `GET /home`

**Files:** Create `V61__home_feedback.sql`, `catalogue/HomeFeedbackService.java`, `catalogue/HomeFeedbackController.java`; Modify `catalogue/{PublicCatalogueDtos,PublicCatalogueService}.java`,
`auth/SecurityConfiguration.java`, test `support/PgTestData.java`; Test create `support/UploadFixture.java`, `catalogue/HomeFeedbackMigrationTest.java`, `catalogue/HomeFeedbackApiTest.java`.

**Interfaces — Produces:**

```java
// HomeFeedbackService
public record Photo(String id, String alt, String src, String srcset, int width, int height) {}                 // công khai
public record AdminPhoto(String id, String alt, boolean visible, String previewUrl, int width, int height) {}
public record Config(long version, List<AdminPhoto> items) {}
public record Item(UUID id, String alt, Boolean visible) {}
public record Update(Long version, List<Item> items) {}
public Config get(AdminUser actor);  public Config save(AdminUser actor, Update request);  public List<Photo> published();
// PublicCatalogueDtos.Home: thêm thành phần cuối List<HomeFeedbackService.Photo> feedback; constructor hai tham số cũ cho List.of()
// UploadFixture (test): ghi asset, generation, job, upload và hai biến thể webp '1600' (đúng width x height) và '800' (co cạnh dài về 800, không phóng to)
public static UUID insert(JdbcTemplate jdbc, long owner, String state, String purpose, int width, int height)
```

```sql
-- Customer feedback photos on the home page. Additive only.
ALTER TABLE hero_banner_upload DROP CONSTRAINT hero_banner_upload_purpose_check;
ALTER TABLE hero_banner_upload ADD CONSTRAINT hero_banner_upload_purpose_check CHECK(purpose IN ('BANNER','COMBO','LIVE','FEEDBACK'));
CREATE TABLE home_feedback_config(id INTEGER PRIMARY KEY CHECK(id=1),version BIGINT NOT NULL DEFAULT 0 CHECK(version>=0));
INSERT INTO home_feedback_config(id) VALUES(1);
CREATE TABLE home_feedback_item(
 position INTEGER PRIMARY KEY CHECK(position BETWEEN 0 AND 19),
 media_id UUID NOT NULL UNIQUE REFERENCES hero_banner_upload(media_id),
 alt VARCHAR(300) NOT NULL CHECK(length(btrim(alt))>0),
 visible BOOLEAN NOT NULL
);
```

- [ ] **Step 1: Viết test.** `PgTestData.clean` xóa `home_feedback_item` trước `hero_banner_upload` và đưa `home_feedback_config.version` về 0, đều sau `to_regclass`.

```java
@Test void v61AddsFeedbackAndKeepsExistingUploads()      // HomeFeedbackMigrationTest: migrate tới 60, ghi một BANNER, migrate tiếp: dòng cũ còn nguyên, bốn purpose
                                                         // đều nhận, 'X' bị từ chối; position 20, media trùng, alt trắng bị từ chối
@Test void savesOrderTextAndVisibility()                 // PUT version 0: a "Sách sạch" hiện, b alt "" ẩn, c hiện (ảnh 1200x1600) → 200, version 1, đúng thứ tự,
  // b.alt = "Feedback của khách Mẹ Mây"; a.previewUrl = "/api/v1/admin/home-feedback/uploads/<a>/content"
  // GET /home ẩn danh: feedback chỉ có [a, c]; a.width=1200, a.height=1600, a.src = ".../home-feedback/<a>/content?size=1600&format=webp",
  // a.srcset = "...?size=800&format=webp 600w, ...?size=1600&format=webp 1200w"
@Test void sameListAgainChangesNothing()                 // gửi y như cũ: version vẫn 1, audit_event target_type='HOME_FEEDBACK' đúng 1 dòng
@Test void aSmallPhotoIsListedOnceInItsSrcset()          // ảnh 500x700: srcset = "...?size=1600&format=webp 500w"
@Test void hidingKeepsAPhotoAndRemovingExpiresIt()       // ẩn: expires_at='infinity', GET admin vẫn có. Gỡ: expires_at<=clock_timestamp(); lưu lại ảnh đó → 409 feedback_not_available
@Test void refusesABadList()                             // version cũ → 409 version_conflict; 21 ảnh, ID trùng, alt 301 ký tự, visible null, thiếu version → 400
@Test void refusesPhotosThatAreNotReadyOrNotOurs()       // PENDING, hết hạn, purpose BANNER, ảnh của OWNER khác chưa từng lưu → 409 feedback_not_available
@Test void anotherOwnerCanEditTheSavedList()             // OWNER thứ hai đổi thứ tự và alt của ảnh do người đầu tải lên → 200
@Test void ownerOnly()                                   // STAFF: GET 403, PUT 403; chưa đăng nhập: GET 401; PUT thiếu CSRF: 403
```
  Chạy `-Dtest='HomeFeedback*Test'`. Expected: FAIL.
- [ ] **Step 2: Code.** `save` theo đúng trình tự của `HeroBannerService.save`: khóa admin, khóa `home_feedback_config`, kiểm version, kiểm dữ liệu, khóa upload theo thứ tự
  UUID, so bản cũ. Khác ở ba điểm: ảnh của người khác được nhận khi **đang có trong `home_feedback_item`**; ảnh bị gỡ đặt `expires_at=clock_timestamp()`; ảnh giữ lại,
  kể cả ẩn, đặt `published_at=coalesce(published_at,clock_timestamp()), expires_at='infinity'`. Đọc version và item bằng **một câu lệnh** như `HeroBannerService.current()`.
  Kích thước lấy từ `image_variant` tên `1600` và `800`, mime `image/webp`; hai chiều rộng bằng nhau thì chỉ ghi mục 1600. Audit `record(actor,"HOME_FEEDBACK",1,"UPDATE",…)` với key `items`.
  Security: thêm `/api/v1/admin/home-feedback` và `/api/v1/admin/home-feedback/**` vào nhóm `hasRole("OWNER")` đứng **trước** luật `GET /api/v1/admin/**`.
- [ ] **Step 3: Chạy lại**, thêm `HeroBannerApiTest` và `PublicCatalogue*Test`. Expected: PASS. **Commit** `feat(home): store the customer feedback photos and show them in the home API`

### Task 2: Tải ảnh, ảnh công khai, dọn ảnh

**Files:** Modify `media/{HeroBannerMedia,HeroBannerController}.java`, `auth/SecurityConfiguration.java`, `common/RequestLimitFilter.java`, `code/frontend/src/worker-runtime.ts`;
Test create `media/HomeFeedbackMediaTest.java`; modify `common/RequestLimitsTest.java`, `code/frontend/src/worker-runtime.spec.ts`.

**Interfaces — Consumes:** bảng V61, `PUT /admin/home-feedback`. **Produces:** các endpoint ở spec 6.2, và

```java
public enum Purpose { BANNER("hero-banners"), COMBO("combos"), LIVE("live"), FEEDBACK("home-feedback") }   // đoạn đường dẫn admin, dùng cho previewUrl
@Transactional(readOnly=true) public Content feedback(UUID id, int size, String format)                       // size 800|1600, format jpg|webp
```

- [ ] **Step 1: Viết test.** Lấy khung `ComboImageMediaTest` (worker thật qua `finish()`).

```java
@Test void isPrivateUntilSavedAndOnlyWhileVisible()
  // upload 202, previewUrl "/api/v1/admin/home-feedback/uploads/<id>/content"; xử lý xong: status READY, preview 200 và no-store
  // GET /api/v1/home-feedback/<id>/content?size=800&format=jpg ẩn danh: chưa lưu 404 → lưu, hiện 200 → ẩn 404 → hiện lại 200 → gỡ 404
  // lúc 200: Cache-Control "public, max-age=86400, immutable", có ETag, If-None-Match → 304; size=3200 và format=gif → 400
  // /api/v1/hero-banners/<id>/content luôn 404
@Test void cleanupKeepsListedPhotosAndDeletesRemovedFiles()
  // a hiện, b ẩn, ép expires_at của cả hai về quá khứ; cleanup(): còn cả hai. Gỡ a, cleanup(): chỉ còn b, file gốc root.resolve(input_key của a) không còn
@Test void anotherOwnerSeesThePreviewOnceSaved()          // OWNER thứ hai: preview 403 trước khi lưu, 200 sau khi lưu
@Test void staffCannotUploadOrLook()                      // STAFF: POST uploads, GET status, GET preview → 403
@Test void feedbackAndBannersDoNotMix()                   // ảnh FEEDBACK lưu vào banner → 409 banner_not_available; cùng requestKey ở hai loại → 409 request_key_reused
@Test void feedbackPhotosCountAsPhotos()                  // RequestLimitsTest: IP chưa dùng, 4 lượt ảnh feedback khác 429, lượt 5 là 429, /api/v1/books vẫn 200
```
```ts
it('keeps the one-day cache header for feedback photos')  // /api/v1/home-feedback/<uuid>/content?size=800&format=webp giữ header; thêm &x=1 → no-store
```
  Chạy `-Dtest='HomeFeedbackMediaTest,RequestLimitsTest'` và `--include='src/worker-runtime.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.** `feedback()` nối từ `home_feedback_item` với điều kiện `visible`, lỗi `feedback_not_found`. `cleanup()` thêm `not exists` cho `home_feedback_item`
  (ảnh đã lưu có hạn `infinity` nên bình thường không bị chọn; điều kiện này là lớp chặn thứ hai). Security: `/api/v1/home-feedback/**` vào danh sách GET công khai và vào
  `publicMedia`. Thêm `home-feedback` vào `RequestLimitFilter.MEDIA` và regex `banner` của worker.
- [ ] **Step 3: Chạy lại**, thêm `HeroBannerMediaTest`, `ComboImageMediaTest`, `LiveClipMediaTest`. Expected: PASS. **Commit** `feat(home): upload, serve and clean up feedback photos`

### Task 3: Tách phần tải ảnh dùng chung

**Files:** Create `shared/photo-uploads/photo-uploads.ts`, `photo-uploads.spec.ts`; Modify `features/admin/combos/combo-images/combo-images.ts`, `features/admin/combos/combo-model.ts`.

**Interfaces — Produces:**

```ts
export interface UploadStatus { id: string; status: string; previewUrl: string; errorCode?: string }   // chuyển từ combo-model
export interface PhotoRow { key: string; id: string | null; preview: string; pending: boolean; progress: number; error: string;
  file?: File; requestKey?: string; uploadId?: string; attempt: number }
export const savedPhoto = (id: string, preview: string): PhotoRow
export interface PhotoUploadOptions<R extends PhotoRow> {
  path: string;                      // '/combos/uploads' | '/home-feedback/uploads'
  max: number; full: string;         // full: câu báo khi đủ ảnh
  make(row: PhotoRow): R;            // thêm trường riêng cho ảnh mới
  problem(message: string): void;    // file sai loại, quá nặng, đủ ảnh
  changed(): void;                   // thêm, thay, xóa, đổi thứ tự
}
export class PhotoUploads<R extends PhotoRow = PhotoRow> {   // tạo trong injection context; tự hủy lượt đang chạy khi component mất
  readonly rows: WritableSignal<R[]>; readonly pending: Signal<boolean>; readonly hasFailed: Signal<boolean>;
  reset(rows: R[]): void; add(files: File[]): void; replace(file: File | undefined, row: R): void;
  retry(row: R): void; replaced(row: R): boolean; keepOld(row: R): void; remove(row: R): void; moveTo(from: number, to: number): void;
}
```

- [ ] **Step 1: Viết test.** `combo-images.spec.ts` **không sửa một dòng**; nó là lưới an toàn của lần tách này.

```ts
it('sends to its own address and keeps the extra fields of a row')  // path '/home-feedback/uploads', make thêm {alt:'', visible:true}: gửi và hỏi đúng địa chỉ, READY xong còn alt, visible
it('reports a full list and a wrong file through problem()')        // max 2, thêm 3 file → gửi 2, problem nhận đúng câu full; .gif → chứa 'không phải ảnh JPG, PNG hoặc WebP'
it('forgets a removed photo that was still uploading')              // xóa lúc đang gửi: rows rỗng, trả lời muộn không thêm gì
```
  Chạy `--include='src/app/{shared/photo-uploads,features/admin/combos}/**/*.spec.ts'`. Expected: chỉ test mới FAIL.
- [ ] **Step 2: Code.** Chuyển nguyên `check`, `valid`, `touch`, `send`, `watch`, `fail`, `cancel` sang lớp mới. `ComboImages` giữ các tên công khai hiện có, kiểm `locked()` rồi gọi lớp mới.
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `refactor(admin): share the photo upload steps between pages`

### Task 4: Trang `Feedback khách`

**Files:** Create `features/admin/home-feedback/home-feedback.{ts,html,scss,spec.ts}`; Modify `app.routes.ts`.

**Interfaces — Consumes:** `PhotoUploads`, API ở Task 1 và 2. **Produces:** component `HomeFeedbackPage` có `canLeave(): boolean | Promise<boolean>`; route
`{ path: 'feedback', title: 'Feedback khách | Mẹ Mây', canActivate: [requireOwner], canDeactivate: [pendingBookChanges] }`.

Chữ cố định:

| Chỗ | Nội dung |
|---|---|
| Đếm | `Đang hiện {x} trên {y} ảnh, tối đa 20` |
| Nút | `+ Thêm ảnh`, `Lưu thay đổi` (đang lưu: `Đang lưu…`), `Tải lại danh sách` (chỉ sau 409) |
| Dòng nhắc | `Che tên, số điện thoại, địa chỉ và mặt bé thẳng vào ảnh trước khi tải, và xin phép khách. Máy chủ giữ cả file gốc. JPG, PNG hoặc WebP, tối đa 10 MiB mỗi ảnh.` |
| Ô tick | `Ảnh mới đã che tên, số điện thoại, địa chỉ và mặt bé` |
| Trống | `Chưa có ảnh nào. Khối feedback chưa hiện trên trang chủ.` |
| Toast xanh | `Đã lưu feedback.`; khi có ảnh vừa gỡ hoặc ẩn thì thêm ` Ảnh gỡ hoặc ẩn không còn mở được từ máy chủ; máy đã xem có thể còn giữ tối đa 24 giờ.` |
| Toast đỏ, chưa tick | `Đánh dấu ô xác nhận ảnh mới đã che thông tin rồi lưu lại.` |
| Toast đỏ, đủ ảnh | `Tối đa 20 ảnh feedback. Xóa bớt để thêm ảnh mới.` |
| Toast đỏ, 409 `version_conflict` | `Danh sách vừa được sửa ở nơi khác. Bản đang sửa vẫn còn; tải lại để đối chiếu.` |
| Toast đỏ, 409 `feedback_not_available` | `Có ảnh đã hết hạn hoặc không dùng được. Xóa ảnh đó rồi tải lên lại.` |
| Toast đỏ, 401 / lỗi khác | `Phiên đã hết hạn. Đăng nhập lại để lưu.` / `Chưa lưu được feedback. Thử lại sau.` |
| Hộp hỏi khi rời hoặc tải lại | `discard('Danh sách feedback đang sửa chưa được lưu.')` |

- [ ] **Step 1: Viết test.**

```ts
it('lists saved photos in order with their text and state')            // đếm 'Đang hiện 1 trên 2 ảnh, tối đa 20'; ảnh dùng previewUrl
it('saves order, text and visibility in one request')                  // đổi chỗ, sửa mô tả, ẩn → PUT {version, items:[{id, alt, visible}]} đúng thứ tự
it('asks to confirm the masking of new photos before saving')          // ảnh mới, chưa tick → toast đỏ, không gửi; tick → gửi; lưu xong tick về trống
it('does not ask when only saved photos changed')                      // không có ô tick, bấm lưu là gửi
it('locks saving while a photo is processing or has failed')           // nút Lưu disabled; ảnh lỗi có 'Thử lại'
it('locks every field while saving')                                   // PUT chưa trả lời: ô mô tả, công tắc, nút xóa, thêm ảnh đều disabled
it('keeps the draft on a version conflict and offers a reload')        // 409: rows giữ nguyên, toast đỏ, có 'Tải lại danh sách'; bấm → hỏi, đồng ý → GET lại
it('says that a removed photo may stay on visitors\' devices')         // gỡ rồi lưu → toast xanh có câu 24 giờ; chỉ sửa mô tả → không có
it('asks before leaving with unsaved changes or an upload under way')  // canLeave: sạch → true; đang sửa hoặc đang tải → hỏi. beforeunload chặn tương tự
it('moves photos with the buttons and keeps the focus on the moved one')
```
  Chạy `--include='src/app/features/admin/home-feedback/**/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.** Cả danh sách nằm trong `<fieldset [disabled]="saving()">`. Ảnh mới thêm vào cuối, `alt: ''`, `visible: true`. "Ảnh mới" là ảnh có `id` không nằm trong bản đã lưu gần nhất. Công tắc là
  `<input type="checkbox" role="switch">` có nhãn `Hiện trên trang chủ`. Kéo thả theo `combo-images`; hai nút `↑` `↓` cho bàn phím và điện thoại. Lưới
  `repeat(auto-fill, minmax(220px, 1fr))`, khung ảnh cao 260px, `object-fit: contain`. Lưu bằng `AdminHttp.mutate('PUT', '/home-feedback', …)`.
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(admin): manage the feedback photos of the home page`

### Task 5: Nhóm `Trang chủ web` ở sidebar

**Files:** Modify `layouts/admin-layout/{admin-layout.html,admin-layout.ts,admin-nav-icon.ts}`; Test `admin-layout.spec.ts`.

**Interfaces — Consumes:** route `/admin/feedback`. **Produces:** `type NavGroup = 'books' | 'home' | 'employees'`; `export const groupOf = (url: string): NavGroup | null`;
submenu `id="home-page-submenu"`; `AdminNavIconName` thay `'live'` bằng `'home'` (viewBox `0 0 24 24`, path `M12 3 2.5 11H5v9h5v-6h4v6h5v-9h2.5z`).

- [ ] **Step 1: Sửa và thêm test.** Test cũ dùng `buttons[1]` cho Nhân viên đổi thành `buttons[2]`; bỏ kiểm Livestream đứng ngay sau Đơn hàng; vẫn 7 icon.

```ts
it('groups what the home page shows, for OWNER only')
  // mục chính theo thứ tự: Tổng quan, Quản lý sách, Trang chủ web, Khách hàng, Đơn hàng, Nhân viên, Thùng rác
  // trong nhóm: /admin/sach-noi-bat, /admin/flash-sale, /admin/livestream, /admin/feedback; Quản lý sách chỉ còn sach, chu-de, combo. STAFF: không có '#home-page-submenu'
it.each([['/admin/sach-noi-bat', 'home'], ['/admin/livestream', 'home'], ['/admin/feedback?x=1', 'home'], ['/admin/sach/12', 'books'], ['/admin/combo', 'books'],
  ['/admin/nhan-vien/3/cham-cong', 'employees'], ['/admin/orders', null], ['/admin', null]])('%s belongs to %s')
it('unfolds the group of the page that opens')   // điều hướng tới /admin/feedback → 'home' mở; tới /admin/orders → vẫn 'home'
it('opens the home flyout beside the rail')      // thu gọn: bấm nhóm → bảng con có tiêu đề 'Trang chủ web'; Escape → đóng, focus về đúng nút của nhóm
```
  Chạy `--include='src/app/layouts/admin-layout/**/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.** `groupOf` phải so cả đoạn đường dẫn, vì `/admin/sach-noi-bat` cũng bắt đầu bằng `/admin/sach`. Giá trị đầu: `groupOf(router.url) ?? 'books'`;
  mỗi `NavigationEnd` mà `groupOf` khác `null` thì mở nhóm đó. `groupButton()` dùng `Record<NavGroup, string>` cho ba id.
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(admin): group the home page settings in the sidebar`

### Task 6: Ghép cột và chuyển động

**Files:** Create `features/home/feedback-strip/{strip-layout,strip-drift}.ts` và spec của từng file; Modify `features/catalogue/public.models.ts`.

**Interfaces — Produces:**

```ts
export type HomeFeedbackPhoto = HeroBanner;                          // public.models; HomeData thêm feedback?: HomeFeedbackPhoto[]
// strip-layout.ts
export const MIN_DRIFTING = 4;
export interface StripPhoto { photo: HomeFeedbackPhoto; ratio: number }          // ratio = min(height / width, 2.2)
export interface StripColumn { key: string; ratio: number; photos: StripPhoto[] } // key: id ảnh đầu; ratio: tổng
export function stripColumns(photos: readonly HomeFeedbackPhoto[]): StripColumn[]
export function stripSizes(column: StripColumn): string
// strip-drift.ts
export type Hold = 'hover' | 'focus' | 'touch' | 'zoom' | 'away' | 'still';
export class StripDrift {
  constructor(track: { scrollLeft: number }, setWidth: () => number);
  hold(why: Hold, on: boolean): void;
  rest(now: number): void;       // đứng yên thêm 2500ms kể từ now
  scrolled(now: number): void;   // gọi ở sự kiện scroll; tự bỏ qua lần cuộn do chính nó gây ra
  frame(now: number): void;
}
```

- [ ] **Step 1: Viết test.**

```ts
it('gives a tall photo its own column and stacks short ones in pairs')   // r = [2, .5, 1.5, .4, .6] → cột [2], [.5+.4], [1.5], [.6]
it('counts a square photo as tall and caps a very long one')             // r=1 → một cột; 400x2000 → ratio 2.2
it('writes sizes for both heights')                                      // ratio 2, một ảnh → '(max-width: 720px) min(84vw, 220px), min(460px, 260px)'
it('drifts 30px a second and starts over after one set')                 // setWidth 100, khung 16ms: sau 1s = 30 (±0.5); qua 100 thì quay lại phần dư
it('adds up steps smaller than a pixel')                                 // track làm tròn scrollLeft xuống số nguyên: sau 1s vẫn là 30 (±1)
it('waits for every reason to end')                                      // hold hover + focus, bỏ hover: vẫn đứng; bỏ focus: chạy
it('leaves the visitor in control for 2.5 seconds after a swipe')        // đặt scrollLeft=400 rồi scrolled(t): đứng tới t+2500, không bị kéo về; sau đó đi tiếp từ 400 % setWidth
it('does not take its own scrolling for a swipe')                        // scrolled() sau frame(): vẫn chạy
it('does not leap after a long pause')                                   // hai frame cách nhau 60s: nhích tối đa 3px
it('follows a new set width after the window changes')                   // setWidth 100 → 60 khi đang ở 80: về 20
```
  Chạy `--include='src/app/features/home/feedback-strip/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.** `frame`: `dt = min(now − lần trước, 100)`; nếu `|scrollLeft − giá trị ghi lần cuối| > 2` thì lấy lại vị trí từ `scrollLeft`; sau khi ghi, đọc lại
  `scrollLeft` làm "giá trị ghi lần cuối" vì trình duyệt có thể làm tròn.
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(home): lay out and move the feedback strip`

### Task 7: Khối trên trang chủ và xem ảnh lớn

**Files:** Create `features/home/feedback-strip/feedback-strip.{ts,html,scss,spec.ts}`; Modify `features/home/home-page.{ts,html}`, `core/i18n/messages-home.ts`; Test `home-page.spec.ts`.

**Interfaces — Consumes:** Task 6. **Produces:** `<app-feedback-strip [photos]="…" />`, component `FeedbackStrip` với `photos = input.required<readonly HomeFeedbackPhoto[]>()`.
Chữ i18n: `feedbackHeading`, `feedbackSub` theo spec 3.1; `feedbackZoom`: `Phóng to ảnh: ` / `Enlarge photo: `; `feedbackClose`: `Đóng` / `Close`.

- [ ] **Step 1: Viết test.** Stub `IntersectionObserver` như `book-carousel.spec.ts`; stub `ResizeObserver`, `matchMedia`, `requestAnimationFrame`.

```ts
it('has the heading and the text of every photo before any image loads')  // chưa tới gần: 0 <img>; nút có aria-label 'Phóng to ảnh: <alt>'
it('loads the photos within 300px of the screen')                         // rootMargin '300px 0px'; img có srcset, sizes, alt="" vì tên đã ở nút
it('repeats four photos for the loop, out of reach of the keyboard')      // bản sao: aria-hidden, nút tabindex=-1; bản gốc thì không
it('stands still and centred with three photos or reduced motion')        // không có bản sao, không gọi requestAnimationFrame
it('opens a photo and gives the focus back without holding the strip')    // bấm bản sao: dialog mở ảnh 1600; đóng → focus về nút gốc cùng ảnh (preventScroll); không khớp :focus-visible nên không hold('focus')
it('holds for keyboard focus')                                            // focusin khớp :focus-visible → đứng; focusout → chạy
it('drops a photo that cannot load')                                      // error trên img → ảnh mất khỏi dải; mất hết → cả khối biến mất
// home-page.spec.ts
it('puts the feedback after the shelves and before the questions')
it('leaves it out without photos or when home fails')
it('keeps the same strip when a sale boundary reloads home')              // load(true): vẫn đúng element cũ
```
  Expected: FAIL.
- [ ] **Step 2: Code.**
  - Trang chủ: `@if (!error() && data()?.feedback?.length)` ngay trước `<app-home-faq />`. Host trang chủ đã rộng hết màn hình nên dải không cần mẹo `100vw`.
  - Khung: `.track` cuộn ngang, ẩn thanh cuộn, `overscroll-behavior-x: contain`, không `scroll-snap`, không `scroll-behavior: smooth`. Bên trong là `ul` flex
    `width: max-content; min-width: 100%; justify-content: center`. Cột: `width: min(var(--cap), calc((var(--h) - var(--gap) * (var(--n) - 1)) / var(--r)))`, `--n` và `--r` gắn
    inline để SSR ra đúng kích thước; ảnh `aspect-ratio: 1 / ratio`, `object-fit: cover; object-position: top`.
  - Chiều rộng một bộ: mép phải cột gốc cuối − mép trái cột gốc đầu + khoảng cách cột, đo bằng `getBoundingClientRect` (không dùng `offsetLeft` vì bị làm tròn). Số bộ:
    `1 + ceil(rộng khung / rộng một bộ)`, tính lại bằng `ResizeObserver`.
  - Giữ: `pointerenter/leave` chỉ với `pointerType === 'mouse'`; chạm dùng `touchstart/touchend/touchcancel` vì `pointercancel` bắn ngay khi trình duyệt bắt đầu cuộn;
    nhả tay thì `rest(now)`. Vòng `requestAnimationFrame` chỉ chạy khi dải ở trong màn hình và tab đang hiện.
  - Xem lớn: `<dialog>` theo `openLightbox`/`closeLightbox` của `combo-detail-page`; chỉ gắn `src` khi mở, `alt` là mô tả ảnh; `max-height: 90dvh`, ảnh dài thì cuộn trong hộp.
- [ ] **Step 3: Chạy lại**, thêm `src/app/features/home/**/*.spec.ts`. Expected: PASS. **Commit** `feat(home): show customer feedback above the questions`

### Task 8: Kiểm thật, tài liệu, bàn giao

**Files:** Create `docs/product/HOME_FEEDBACK.md`; Modify `docs/product/{DESIGN,HERO_BANNERS,HOME_LIVE}.md`, `docs/context/{DATA,SECURITY}.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.

- [ ] **Step 1: Chạy toàn bộ:** `bash code/backend/run-local.sh -B -ntp verify`; `npm test`, `npm run build`, `npm run build:workers`, `npm run check:workers:proxy` ở frontend.
  Expected: PASS, không có cảnh báo budget mới.
- [ ] **Step 2: Chạy thử V61** trên bản sao tạm của `me_may_dev`, backend của branch ở cổng khác, thư mục ảnh tạm. Không đụng backend 8080, dev server 4200 và database của owner.
  Expected: Flyway tới 61, số dòng `hero_banner_upload` không đổi. Xong thì xóa bản sao.
- [ ] **Step 3: Kiểm trình duyệt** theo tiêu chí 1–10 của spec, bằng ảnh tự tạo đủ loại: ngang, dọc, vuông, nền tối, chụp cả màn hình, nhỏ hơn 800px.
  - 375, 768, 1440, 1920px; nền sáng và tối; tiếng Việt và tiếng Anh; 0, 1, 3, 4 và 20 ảnh.
  - `curl` HTML từ bản Workers local: có tiêu đề và mô tả từng ảnh. Đo CLS khi cuộn tới dải: 0.
  - Vuốt, chạm rồi đóng ảnh trên Safari của iOS Simulator. **Điện thoại thật do owner thử**; chưa thử thì ghi rõ là chưa.
  - Sidebar ở 1440×800: đầy đủ, thu gọn; điện thoại 375px; mở từng nhóm, không phát sinh cuộn ở cửa sổ cao 800px.
- [ ] **Step 4: Tài liệu.** Contract mới: hành vi, API, chữ, khung ảnh, cách gỡ ảnh, và mục **Rollout V61** (sao lưu database và `root/banners`, kiểm Flyway, thử thêm một ảnh, gỡ, kiểm 404).
  Đặt rollout ở đây vì `ROLLOUT_CHECKS.md` đã 398 dòng. DESIGN: trang chủ và sidebar. HERO_BANNERS: loại upload. HOME_LIVE: mục Livestream nằm trong `Trang chủ web`. DATA: hai bảng.
  SECURITY: ảnh khách, quyền OWNER, 24 giờ ở trình duyệt. Mỗi file tối đa 400 dòng. PROGRESS, DEV_LOG theo AGENTS.md.
- [ ] **Step 5: Commit** `docs(home): customer feedback contract and evidence`. Xin owner đồng ý trước khi gộp và push `dev`. Giữ spec và plan tới khi owner nghiệm thu.
