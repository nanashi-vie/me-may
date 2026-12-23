# Khung livestream nổi ở trang chủ — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bấm `Bắt đầu live` trong admin thì trang chủ hiện khung nổi phát một clip ngắn, mờ đi và đưa khách sang phòng live TikTok.

**Architecture:** Clip đi chung đường xử lý của banner (`hero_banner_upload` → `image_job` → `image-worker`) với recipe mới `live-v1` chạy
ffmpeg. Module backend `vn.memay.live` giữ một dòng trạng thái buổi live và danh sách tối đa 5 clip. Trang chủ hỏi `GET /api/v1/live`
từ trình duyệt; admin có nút dính trong `AdminLayout` và trang quản lý clip.

**Tech Stack:** Node 22 + ffmpeg (image-worker); Spring Boot 4 JDBC, Flyway, PostgreSQL, JUnit/AssertJ; Angular 21 signals, Vitest;
Cloudflare Workers.

**Spec:** [HOME_LIVE.md](HOME_LIVE.md) (owner duyệt 23/12/2026). Đọc cả spec trước khi làm.

## Global Constraints

- Branch `claude/home-live` tạo từ `dev`, tích hợp vào `dev`, không đụng `main`. Commit không có Co-Authored-By hay attribution.
  Không đưa `docs/specs/VISUAL_SEARCH.md` vào commit.
- Migration `V58__home_live.sql`, chỉ thêm và nới ràng buộc. Nếu `dev` đã có V58 thì lấy số kế tiếp và sửa mọi chỗ nhắc V58.
- Không thêm dependency npm/Maven. ffmpeg cài bằng `apt-get` trong Dockerfile của worker.
- **Không sửa recipe `v1` và `hero-v1`**, kể cả thêm field: hash JSON của chúng đã ghi trong DB production.
- Giới hạn multipart 10MB/11MB trong `application.yml` giữ nguyên. Clip tải lên bằng body thô.
- Clip: đầu vào ≤ 30 MB (30·1024·1024), MP4/MOV; đầu ra `640.mp4` và `640.jpg`, 360×640, 10 giây, 30 hình/giây, không tiếng, không metadata.
- Buổi live: 3 giờ; `+1 giờ` mỗi lần; tối đa 12 giờ tính từ `starts_at`. Tối đa 5 clip. Mọi giờ lấy từ database.
- Chữ UI chép đúng từ spec. Link: `https://www.tiktok.com/@andamdaily/live`.
- Ghi chỉ OWNER; `GET /admin/live/**` cũng chỉ OWNER.
- Một lúc chỉ chạy một lệnh test backend vì chung database `me_may_test`; test frontend và worker chạy song song với nó được.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (`code/frontend`):
  `npm test -- --include='<glob>'`. Test worker (`code/image-worker`): `npm test`, cần `ffmpeg` và `ffprobe` trong PATH.

## Review Focus

1. Lượt hỏi `/live` lỗi mạng một lần: trang chủ không được chuyển sang trang "mất kết nối" (Task 5).
2. Đang tải clip 30 MB qua mạng chậm mà bấm `Bắt đầu live`: nút phải chạy ngay, không chờ tải xong (Task 3).
3. Mạng khách yếu, clip chưa chạy được: sau 15 giây khung vẫn phải mờ và hiện `Vào xem` (Task 5).
4. Video quay dọc bằng iPhone lưu dạng nằm kèm cờ xoay: clip ra phải đứng, không nằm ngang (Task 1).
5. Clip cắt "5 giây" trên điện thoại thường hụt vài hình (4,9 giây): vẫn phải được nhận (Task 1).

## File Structure

| File | Vai trò |
|---|---|
| `code/image-worker/src/video.mjs` | Kiểm và nén clip bằng ffprobe/ffmpeg |
| `db/migration/V58__home_live.sql` | `live_clip`, `live_state`, nới hai CHECK |
| `media/{HeroBannerMedia,LocalImageStore,ImageJobService}.java` | Nhận, kiểm, xuất bản, đọc và dọn clip `LIVE` |
| `live/{LiveDtos,LiveService,LiveController}.java` | Buổi live, bốc clip, danh sách clip, HTTP |
| `src/worker-runtime.ts` | Chuyển `Range`/206 cho clip |
| `features/home/live-frame/` | `live-session.ts` hỏi trạng thái; `live-frame.*` là khung nổi và nút tròn |
| `shared/admin-polling/admin-polling.ts` | Quy tắc đọc lại 60 giây dùng chung với Ghi chú nhanh |
| `features/admin/live/` | `live-models/api/store` cho admin; `live-control.*` là nút dính; `live-page.*` là trang clip |

Backend ở `code/backend/src/main/java/vn/memay/`; frontend ở `code/frontend/src/app/`. Mỗi file frontend có spec cùng tên.

### Task 1: Image worker nén clip

**Files:** Create `code/image-worker/src/video.mjs`, `code/image-worker/test/video.test.mjs`; Modify `src/recipes.mjs`, `src/encode.mjs`,
`src/index.mjs`, `Dockerfile`, `.github/workflows/publish-backend.yml`.

**Interfaces — Produces:**
- `recipes['live-v1'] = { kind: 'video', maxInputBytes: 30*1024*1024, minSeconds: 4.8, seconds: 10, width: 360, height: 640, fps: 30, bitrate: '700k' }`.
- `processVideo({ inputPath, outputDir, mediaId, generationId, recipeVersion }) → manifest` cùng dạng với `processImage`; hai variant tên `640`,
  mime `video/mp4` và `image/jpeg`, đều 360×640.
- Mã lỗi không thử lại: `invalid_video`, `video_too_short`.

- [ ] **Step 1: Viết test.** Fixture tạo bằng `ffmpeg -f lavfi`.

```js
test('v1 and hero-v1 keep their registered hashes')              // sha256(JSON.stringify(recipe)) bằng giá trị chụp trước khi sửa
test('live-v1 makes a silent upright 10 second clip and a poster')
  // vào: HEVC 1080x1920 14 giây có tiếng, -metadata location=+10.7+106.6/
  // ra: ffprobe chỉ có 1 stream h264 yuv420p 360x640, duration 10; file không chứa '+10.7+106.6'; manifest khớp bytes và sha256
test('crops a landscape clip and keeps a 6 second one whole')     // 1920x1080 6 giây → 360x640, duration 6
test('honours the rotation flag of a phone video')                // 640x360 nửa trái đỏ, nửa phải xanh, remux -display_rotation 90
  // poster: màu hàng trên khác màu hàng dưới; màu trái bằng màu phải
test('accepts 4.9 seconds, rejects 3 seconds')                    // 3 giây → { code: 'video_too_short' }
test('rejects a renamed image, a playlist, sound only and an oversized file') // { code: 'invalid_video' }
test('runJob reports video errors once, without a retry')         // fail nhận ('invalid_video', false) và ('video_too_short', false)
```

- [ ] **Step 2: Chạy** `npm test`. Expected: FAIL vì thiếu `video.mjs`.
- [ ] **Step 3: Viết `video.mjs`.** Mở file bằng `O_NOFOLLOW` để kiểm cỡ như `readInput`. Gọi qua `execFile`, `timeout: 150_000`,
  `killSignal: 'SIGKILL'` (ngắn hơn 180 giây của tiến trình cha để ffmpeg không sống sót). Lệnh đã thử thật ngày 23/12:

```
ffprobe -v error -protocol_whitelist file -f mov -select_streams v:0 -show_entries stream=codec_type,duration:format=duration -of json <input>
ffmpeg -nostdin -v error -threads 1 -protocol_whitelist file -f mov -i <input> -map 0:v:0 -t 10 -an -sn -dn -map_metadata -1 -map_chapters -1
  -vf fps=30,scale=360:640:force_original_aspect_ratio=increase,crop=360:640,setsar=1,format=yuv420p
  -c:v libx264 -preset medium -profile:v high -b:v 700k -maxrate 900k -bufsize 1400k -threads 1 -movflags +faststart 640.mp4
ffmpeg -nostdin -v error -i 640.mp4 -frames:v 1 -q:v 3 -map_metadata -1 640.jpg
```

  `streams` rỗng hoặc ffprobe lỗi → `invalid_video`. ffmpeg lỗi trên file đã qua ffprobe → `invalid_video`; hết giờ hoặc thiếu binary → `encode_failed`.
- [ ] **Step 4: Nối vào worker.** `encode.mjs` gọi `processVideo` khi `recipe.kind === 'video'`; thêm hai mã lỗi vào danh sách cho qua ở
  `encode.mjs` và danh sách `terminal` ở `index.mjs`.
- [ ] **Step 5: Chạy lại** `npm test`. Expected: PASS cả test cũ.
- [ ] **Step 6: Dockerfile và CI.** Dockerfile thêm `RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*`
  trước `npm ci`. Workflow thêm bước cài `ffmpeg` trước `Run image worker tests`.
- [ ] **Step 7: Kiểm trong container thật** với đúng giới hạn production: build image, chạy `docker run --rm --read-only --tmpfs /tmp --cpus 1
  --memory 768m --user 10001:10001 --cap-drop ALL`, bind một thư mục tạm, gọi `src/encode.mjs` với clip HEVC 4K 10 giây khoảng 28 MB. Expected: có
  manifest, dưới 150 giây, không bị OOM. Ghi thời gian và cỡ image vào DEV_LOG. **Commit** `feat(image-worker): encode short silent live clips`

### Task 2: Backend nhận, kiểm và giữ clip

**Files:** Create `V58__home_live.sql`; Modify `media/{HeroBannerMedia,LocalImageStore,ImageJobService}.java`,
`code/backend/src/test/java/vn/memay/support/PgTestData.java`; Test: create `media/LiveClipMediaTest.java`, `live/LiveMigrationTest.java`,
modify `media/LocalImageStoreTest.java`.

**Interfaces — Consumes:** recipe và mã lỗi của Task 1. **Produces** (`HeroBannerMedia`):

```java
public enum Purpose { BANNER, COMBO, LIVE }
public record StagedLive(UUID inputId, String key, String sha256) {}
StagedLive stageLive(AdminUser owner, InputStream body);                 // không mở transaction
void discardUnlessCommitted(StagedLive staged);                          // gọi đầu transaction
UUID registerLive(AdminUser owner, UUID requestKey, StagedLive staged);  // trong transaction; gọi lại cùng key trả cùng media_id
Content liveContent(UUID mediaId, boolean video);                        // chỉ clip trong live_clip và READY, ngoài ra 404 live_clip_not_found
void retireLive(UUID mediaId);                                           // expires_at = clock_timestamp()
```

Lỗi: 413 `live_clip_too_large`, 422 `invalid_image_input`, 503 `live_recipe_unavailable`, 409 `request_key_reused` (khác nội dung, khác
purpose, hoặc clip của key đó đã bị xóa).

- [ ] **Step 1: Viết migration.**

```sql
ALTER TABLE hero_banner_upload DROP CONSTRAINT hero_banner_upload_purpose_check;
ALTER TABLE hero_banner_upload ADD CONSTRAINT hero_banner_upload_purpose_check CHECK(purpose IN ('BANNER','COMBO','LIVE'));
ALTER TABLE image_variant DROP CONSTRAINT image_variant_mime_check;
ALTER TABLE image_variant ADD CONSTRAINT image_variant_mime_check CHECK(mime IN ('image/jpeg','image/webp','video/mp4'));
CREATE TABLE live_clip(
 media_id UUID PRIMARY KEY REFERENCES hero_banner_upload(media_id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE live_state(
 id INTEGER PRIMARY KEY CHECK(id=1),
 starts_at TIMESTAMPTZ,
 ends_at TIMESTAMPTZ,
 clip_id UUID REFERENCES live_clip(media_id) ON DELETE SET NULL,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK((starts_at IS NULL)=(ends_at IS NULL)),
 CHECK(starts_at<=ends_at)
);
INSERT INTO live_state(id) VALUES(1);
```

  `PgTestData.clean`: trước khi xóa `hero_banner_upload`, đưa `live_state` về trống và xóa `live_clip` (bọc `to_regclass` như các bảng khác).
- [ ] **Step 2: Viết test.** `LiveMigrationTest` theo mẫu `QuickNoteMigrationTest`; `LiveClipMediaTest` theo mẫu `HeroBannerMediaTest`, worker Node
  thật, clip tạo bằng ffmpeg một lần trong `@BeforeAll`.

```java
constraintsHoldAndDeletingAClipClearsTheState()       // chỉ có starts_at → lỗi; ends_at < starts_at → lỗi; xóa clip → clip_id null; purpose 'X' và mime 'video/webm' → lỗi
realWorkerMakesAClipThatReadsBack()                   // READY; liveContent(id,true) mime video/mp4, (id,false) image/jpeg; chưa vào live_clip → 404
stagingDoesNotOpenATransaction()                      // TransactionSynchronizationManager.isActualTransactionActive() là false khi body đang được đọc
rejectsOneByteOverThirtyMegabytesAndLeavesNoFile()    // 413 live_clip_too_large; thư mục staging trống
replaysTheSameKeyOnce()                               // cùng key cùng file → cùng id, 1 job; khác file → 409; key của clip đã retire → 409
missingRecipeAnswers503()                             // live_recipe_unavailable
refusesAManifestThatIsNotALiveClip()                  // thiếu poster, thừa variant, khác 360x640 → 422 image_output_not_publishable
cleanupKeepsListedClipsAndDropsRetiredOnes()          // clip còn trong live_clip được giữ kể cả khi expires_at đã qua
bannerAndComboEndpointsNeverServeALiveClip()          // hero-banners/{id}/content, combos/.../content → 404; PUT hero-banners với id clip → 409
```

  `LocalImageStoreTest`: MP4 trong manifest `v1` hoặc `hero-v1` bị từ chối; file `.mp4` không có `ftyp` ở byte 4–7 bị từ chối.
- [ ] **Step 3: Chạy** `-Dtest='LiveMigrationTest,LiveClipMediaTest,LocalImageStoreTest'`. Expected: FAIL.
- [ ] **Step 4: Sửa `LocalImageStore`.** `stage` và `originalHash` có thêm bản nhận `long maxBytes`, bản cũ giữ 10 MB; vượt mức ném
  `InputTooLargeException extends IOException`. `validateLiveVariants(Manifest)`: đúng `live-v1`, đúng hai variant, 360×640. `video/mp4` chỉ hợp lệ khi
  recipe là `live-v1`. `readVariant` nhận thêm `640.mp4`/`640.jpg`.
- [ ] **Step 5: Sửa `HeroBannerMedia` và `ImageJobService`.** Tách phần ghi DB của `upload` thành hàm private dùng chung; hành vi BANNER/COMBO không
  đổi. LIVE: recipe `live-v1`, `published_at=clock_timestamp()`, `expires_at='infinity'`, không tính quota 30 bản nháp. `cleanup` thêm
  `not exists(select 1 from live_clip …)`. `complete` chọn hàm kiểm và mức 30 MB theo `lease.recipeVersion()`.
- [ ] **Step 6: Chạy lại** cùng `HeroBannerMediaTest,ComboImageMediaTest,HeroBannerApiTest,ImageJobLeaseTest`. Expected: PASS. **Commit** `feat(live): store live clips in the banner pipeline`

### Task 3: Backend buổi live và API

**Files:** Create `live/LiveDtos.java`, `live/LiveService.java`, `live/LiveController.java`; Modify `auth/SecurityConfiguration.java`; Test: create
`live/LiveApiTest.java`, `live/LiveClipApiTest.java`.

**Interfaces — Consumes:** `HeroBannerMedia` ở Task 2 (qua `ObjectProvider`), `AdminActorResolver.current`, `AuditService.record`.
**Produces** (JSON là contract cho Task 5–7):

```java
public record Clip(String src, String poster) {}
public record PublicLive(boolean live, Instant serverNow, Instant endsAt, Clip clip) {}
public record AdminClip(UUID id, String status, String errorCode, String video, String poster) {} // PROCESSING | READY | FAILED
public record AdminLive(boolean live, Instant serverNow, Instant startsAt, Instant endsAt, boolean canExtend, UUID clipId, List<AdminClip> clips) {}
```

- Khách: `GET /api/v1/live`; `GET /api/v1/live/clips/{id}/video|poster`.
- Admin, đều trả `AdminLive`: `GET /admin/live`; `POST /admin/live/start|extend|stop`; `POST /admin/live/clips?requestKey=` (202, body thô);
  `DELETE /admin/live/clips/{id}`. Xem thử: `GET /admin/live/clips/{id}/video|poster`.
- Lỗi: 409 `live_not_running`, `live_hours_limit`, `live_clip_limit`; 404 `live_clip_not_found`; 503 `local_media_unavailable`.

- [ ] **Step 1: Viết test.** Giờ chỉnh bằng SQL trên `live_state`. Clip giả chèn bằng SQL như `ComboTestSupport.image`, trừ các ca đọc file.

```java
// LiveApiTest
startShowsTheFrameAtOnceForThreeHours()        // GET /live: live=true, endsAt = startsAt + 3h, Cache-Control no-store
startTwiceKeepsTheRunningSession()             // startsAt, endsAt, clipId không đổi; chỉ một audit START
twoOwnersStartingAtOnceMakeOneSession()        // hai luồng qua CountDownLatch
extendAddsAnHourUpToTwelve()                   // 9 lần được, canExtend=false, lần 10 → 409 live_hours_limit
stopEndsNowAndTwiceIsFine()                    // extend sau đó → 409 live_not_running
endsByItselfAtTheHour()                        // ends_at về quá khứ → live=false, endsAt null, clip null
everyoneSeesTheSameClipAllSession()            // 20 lần GET /live ra cùng src
theNextSessionTakesAnotherClip()               // 2 clip, 10 buổi liên tiếp: không buổi nào trùng buổi trước; 1 clip thì dùng lại
aFailedOrWaitingClipIsNeverPicked()
deletingTheClipInUseFallsBackToTheOldestReady() // rồi xóa hết → clip null, live vẫn true
aClipReadyDuringAClipLessSessionIsUsed()
staffAndGuestsCannotTouchIt()                  // STAFF 403 cả GET; khách 401; thiếu CSRF 403
writesAreAudited()                             // START, EXTEND, STOP, CLIP_ADD, CLIP_DELETE với target_type LIVE, target_id 1
// LiveClipApiTest (worker thật)
sixthClipIsRefused()                           // 409 live_clip_limit, không để lại file staging; hai lượt cùng lúc khi đang có 4 → đúng một lượt được
startAnswersWhileAClipIsStillUploading()       // body gửi dở qua socket; POST start xong dưới 2 giây
servesRanges()                                 // Range bytes=0-1 → 206, Content-Range đúng, 2 byte; không Range → 200, Accept-Ranges bytes
publicClipIsImmutableAndPreviewIsNot()         // public, max-age=86400, immutable cho 200, 206 và 304; bản admin no-store
aDeletedClipIs404()
```
  Chạy `-Dtest='LiveApiTest,LiveClipApiTest'`. Expected: FAIL.
- [ ] **Step 2: Viết `LiveService`.** Mọi thao tác ghi khóa dòng `live_state` (`for update`) trước, rồi mới đọc `select clock_timestamp()` bằng câu
  riêng; đọc giờ trước khi có khóa sẽ thấy buổi vừa tắt là còn chạy. Bốc clip:

```sql
select c.media_id from live_clip c join hero_banner_upload u using(media_id) join image_job j on j.id=u.job_id
where j.status='READY' order by (c.media_id is not distinct from ?), random() limit 1   -- ? = clip_id buổi trước
```

  Clip đang dùng khi đọc = `clip_id` nếu READY, không thì clip READY có `created_at` nhỏ nhất; chỉ tính lúc đọc, không ghi lại. `stop` giữ `clip_id`.
  Thêm clip: `stageLive` chạy **trước** khi mở transaction (`TransactionTemplate`), vì transaction giữ khóa dòng `admin_user` và `live_state` trong
  lúc chờ mạng sẽ chặn nút live. Trong transaction: `discardUnlessCommitted` → khóa → đếm → `registerLive` → `live_clip`. Audit dùng field có sẵn
  `startsAt`, `endsAt`, `mediaIds`; `version` 0.
- [ ] **Step 3: Viết controller và quyền.** Trả `ResponseEntity<Resource>` với `ByteArrayResource` để Spring tự xử lý `Range`; ETag từ
  `Content.etag()`, `X-Content-Type-Options: nosniff`. Body upload lấy từ tham số `InputStream`. `SecurityConfiguration`: `/api/v1/live`,
  `/api/v1/live/**` vào GET công khai; `/api/v1/admin/live`, `/api/v1/admin/live/**` vào nhóm OWNER; bộ ghi header cho
  `/api/v1/live/clips/` giữ `Cache-Control` với mã 200, 206, 304.
- [ ] **Step 4: Chạy lại.** Expected: PASS. **Commit** `feat(live): add live session and clip API`

### Task 4: Proxy Cloudflare chuyển Range

**Files:** Modify `code/frontend/src/worker-runtime.ts`, `worker-runtime.spec.ts`.

- [ ] **Step 1: Viết test** trong `describe('live clip proxy')`:

```ts
it('forwards range and passes 200, 206 and 304 through with the one-day cache header')
it('answers no-store for 404, a query string or another cache header')
it('forwards range for the admin preview but keeps it no-store')   // /api/v1/admin/live/clips/<uuid>/video, 206 vẫn là 206
it('does not forward range anywhere else')                         // /api/v1/books, /api/v1/hero-banners/…
```
  Chạy `--include='src/worker-runtime.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.** Đường dẫn clip: `^\/api\/v1\/(admin\/)?live\/clips\/<uuid>\/(?:video|poster)$`, method GET, không query. Chỉ đường dẫn này
  chuyển thêm `range`, `if-range`; bản công khai trả thẳng như nhánh `banner`, thêm mã 206.
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(workers): pass byte ranges for live clips`

### Task 5: Khung nổi ở trang chủ

**Files:** Create `features/home/live-frame/live-session.ts`, `live-frame.{ts,html,scss}`; Modify `features/home/home-page.{ts,html}`,
`features/catalogue/public-api.ts`, `public.models.ts`, `core/outage/backend-status.ts`, `core/i18n/messages-home.ts`,
`features/information/shop-info.ts`, `features/information/about-page/about-page.{ts,html}`, `layouts/public-layout/public-layout.{ts,html}`, `src/styles.scss`.

**Interfaces — Consumes:** `PublicLive` ở Task 3. **Produces:**

```ts
export const QUIET = new HttpContextToken(() => false);           // backend-status.ts: interceptor không báo mất kết nối
PublicApi.live(): Observable<PublicLive>;                         // gửi QUIET
export const SHOP_TIKTOK_URL = 'https://www.tiktok.com/@andamdaily';
export const SHOP_TIKTOK_LIVE_URL = SHOP_TIKTOK_URL + '/live';
@Injectable({ providedIn: 'root' }) class LiveSession {
  readonly current: Signal<PublicLive | null>;                    // null khi không live hoặc đã qua endsAt
  readonly collapsed: WritableSignal<boolean>;
  readonly showing: Signal<boolean>;                              // khung hoặc nút tròn đang trên màn hình
  watch(): () => void;                                            // đọc ngay, 60 giây/lần, khi quay lại tab; hàm trả về để dừng
}
```

- [ ] **Step 1: Viết test.** jsdom không có `HTMLMediaElement.play`, nên stub trên prototype.

```ts
// live-session.spec.ts
it('reads at once, each minute while visible and on coming back to the tab')
it('keeps the frame when a read fails, and hides it once endsAt has passed')
it('never turns a failed read into the outage page')               // status 0 và 503 backend_unavailable: BackendStatus.outage() vẫn null
it('forgets the collapsed choice when the session ends, not when the page changes')
it('stops reading after the returned function runs')
// live-frame.spec.ts
it('asks nothing before the page has loaded')                      // readyState 'interactive' → chưa gọi; sau event load → gọi
it('plays muted and inline, then blurs and shows the call')        // video.muted === true, có thuộc tính playsinline; 'ended' → chữ và nút
it('is one link to the live room at every moment')                 // href, target _blank, rel 'noopener noreferrer'; nút X nằm ngoài link
it.each(['reduced motion', 'play() rejected', 'video error', 'no clip'])('goes straight to the call: %s')
it('shows the call after 15 seconds even if the clip never starts')
it('a repeated read of the same clip does not restart it; another src does')
it('X leaves a round button that brings the frame back, moving focus both ways')
it('speaks English when the site does')                            // 'Live now', "We're live on TikTok", 'Watch live'
// home-page.spec.ts: HTML render phía server không có app-live-frame con; public-layout.spec.ts: back-to-top có class beside-live khi showing()
```
  Chạy `--include='src/app/{features/home,layouts/public-layout,core/outage,features/information}/**/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.**
  - `afterNextRender` → đợi `document.readyState === 'complete'` hoặc event `load` → `watch()`. Không gọi gì khi SSR. Giờ lấy từ `PublicClock`.
  - Lớp dưới là `<img>` poster `alt=""`, lớp trên là `<video [muted]="true" muted playsinline preload="auto">`; clip lỗi thì gỡ `<video>`. Hết clip
    hoặc hết 15 giây → `resting`: `filter: blur`, lớp tối, chữ và nút. Không có poster → nền `--action` với logo.
  - Kích thước, vị trí, nút tròn 56px, X 44×44 theo mục 4 của spec; `z-index: 26` như `.back-to-top`; mobile cách đáy
    `calc(68px + env(safe-area-inset-bottom, 0px))`. `.back-to-top.beside-live`: `right: auto`, `left: 24px`, mobile `left: 14px`.
  - Nhãn mới trong `messages-home.ts` cả vi và en, gồm tên cho X (`Thu nhỏ khung live`) và nút tròn (`Mở lại khung live`).
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(home): show a floating live frame`

### Task 6: Nút dính trong admin

**Files:** Create `shared/admin-polling/admin-polling.ts`, `features/admin/live/{live-models,live-api,admin-live-store}.ts`,
`features/admin/live/live-control.{ts,html,scss}`; Modify `features/admin/quick-notes/quick-notes-store.ts`, `core/auth/admin-http.ts`,
`layouts/admin-layout/admin-layout.{ts,html,scss,spec.ts}`, `shared/toast/toast.ts`.

**Interfaces — Consumes:** `AdminLive` ở Task 3. **Produces:**

```ts
/** Trong injection context. `read` chạy mỗi 60 giây khi tab đang hiện và có thao tác trong 10 phút, và khi người dùng quay lại. */
export function pollWhileActive(o: { read(): void; beat?(): void; skip?(): boolean; lastRead(): number }): void;
AdminHttp.upload<T>(path: string, body: FormData | Blob): Observable<HttpEvent<T>>;
class LiveApi { state(); start(); extend(); stop(); add(file: File, requestKey: string); remove(id: string) }  // state() dùng background()
@Injectable() class AdminLiveStore {              // cung cấp ở AdminLayout; chỉ đọc khi role OWNER
  readonly state: Signal<AdminLive | null>; readonly live: Signal<boolean>; readonly busy: Signal<boolean>; readonly error: Signal<string>;
  load(): void; start(): void; extend(): void; stop(): void; apply(state: AdminLive): void;
}
class LiveControl { readonly rail = input(false); readonly bar = input(false); }   // selector app-live-control
```

- [ ] **Step 1: Viết test.**

```ts
// admin-polling.spec.ts: 60 giây một lần; tab ẩn thì thôi; quá 10 phút không thao tác thì thôi; quay lại thì đọc ngay; hủy thì hết timer
// admin-live-store.spec.ts
it('reads for an owner only')
it('ends by itself when endsAt passes')
it('locks while a press is on its way and ignores an older read')   // read gửi trước, về sau start → không ghi đè
it('keeps the old state and says so when a press fails')            // 'Chưa bật được. Thử lại.' / 'Chưa tắt được. Thử lại.' / 'Chưa thêm giờ được. Thử lại.'
// live-control.spec.ts
it('starts with one press')                                         // không confirm; sau đó 'Đang live · tự tắt 23:02', 'Kết thúc', '+1 giờ'
it('disables +1 giờ at twelve hours')                               // canExtend=false
it('is disabled until the first read arrives')
it('collapsed: a named round button opens a panel; Escape and a press outside close it')
// admin-layout.spec.ts
it('keeps the live button through page changes')                    // cùng một phần tử DOM sau navigateByUrl
it('puts it under the logo on desktop and before the sidebar on phones')
it('hides it from staff')
```

  Thêm `LiveApi` giả vào mọi `setup` của `admin-layout.spec.ts`. `quick-notes-store.spec.ts` không đổi một dòng.
  Chạy `--include='src/app/{features/admin/{live,quick-notes},layouts/admin-layout,shared/admin-polling}/**/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.**
  - Chuyển phần hẹn giờ và lắng nghe thao tác của `QuickNotesStore` sang `pollWhileActive`; hành vi giữ nguyên.
  - Desktop: giữa `.sidebar-header` và `.sidebar-nav`, `position: sticky; top: 0`, nền trắng. Thu gọn: bảng nhỏ `position: fixed` như `.nav-sub-group`.
  - Điện thoại (`stacked()`): đặt **trước** `.admin-shell`, không đặt trong lưới, vì phần tử sticky trong lưới chỉ dính trong hàng của nó; `:host`
    của `AdminLayout` là `display: block`. Cao 48px, `z-index: 45`.
  - Toast dùng `top: var(--toast-top, 1rem)`; có thanh trên điện thoại thì `--toast-top: 4.25rem`. Các thanh dính khác không phải dời (đã rà 23/12).
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(admin): keep a live button on every page`

### Task 7: Trang quản lý clip

**Files:** Create `features/admin/live/live-page.{ts,html,scss}`; Modify `app.routes.ts` (`livestream`, title `Livestream | Mẹ Mây`, `requireOwner`),
`layouts/admin-layout/admin-layout.html`, `admin-nav-icon.ts` (thêm `live`), `admin-layout.spec.ts` (số `.nav-icon svg` từ 7 thành 8).

**Interfaces — Consumes:** `AdminLiveStore`, `LiveApi` ở Task 6.

- [ ] **Step 1: Viết test.**

```ts
it('uploads one file as the raw body and shows percent, then "Đang xử lý"')
it('refuses a file over 30 MB before sending')
it.each(ERRORS)('says what went wrong: %s')            // bốn câu ở bảng mục 5.2 của spec; mã khác: 'Chưa xử lý được video. Xóa rồi thử lại.'
it('keeps the file and its request key for a retry after a network error')  // nút 'Thử lại', cùng requestKey
it('asks every 2 seconds while a clip is processing, and gives up after 3 minutes')   // sau đó còn nhịp 60 giây của store
it('locks adding at five clips, failed ones included')  // 'Xóa bớt để thêm clip mới'
it('asks before deleting, then drops the clip')
it('previews with sound off and controls')              // video có controls, muted, playsinline, preload none, poster
```
  Chạy `--include='src/app/features/admin/live/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code** theo hình ở mục 5 của spec. `accept="video/mp4,video/quicktime,.mp4,.mov"`. Dòng đang tải là trạng thái của trang; danh sách
  clip lấy từ `store.state()`. `live_recipe_unavailable` và `local_media_unavailable` dùng chung câu "Máy chủ chưa sẵn sàng…". Link `Mở phòng live ↗` dùng
  `SHOP_TIKTOK_LIVE_URL`.
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(admin): manage live clips`

### Task 8: Kiểm thật, tài liệu, rollout

**Files:** Create `docs/product/HOME_LIVE.md`; Modify `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/context/{DATA,SECURITY,BUSINESS}.md`, `docs/product/DESIGN.md`,
`docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.

- [ ] **Step 1: Chạy toàn bộ, song song:** `bash code/backend/run-local.sh -B -ntp verify`; `npm test`; `npm test` của worker. Sau đó `npm run build`,
  `npm run build:workers`, `npm run check:workers:proxy`. Expected: PASS, không có cảnh báo budget mới.
- [ ] **Step 2: Kiểm trình duyệt local** với OWNER của `me_may_dev` và worker qua `.local/hero-banners/run.py`. Đăng ký `live-v1` với marker
  `local-source` như hai recipe cũ. Đi hết tiêu chí 1–12 ở mục 8 của spec, ở 375, 768 và 1440px, sáng và tối, sidebar mở và thu gọn. Dùng clip tổng
  hợp; xong thì tắt live và xóa clip thử. Safari thật: phát được clip qua `dev:workers`.
- [ ] **Step 3: Viết `docs/product/HOME_LIVE.md`** (contract từ spec). ROLLOUT_CHECKS thêm mục V58, theo thứ tự:
  1. Backup DB và `banners/`; giữ image worker cũ để rollback và để REBUILD ảnh sách `v1`.
  2. Build, ghim worker mới; đối chiếu hash `v1`, `hero-v1` và phiên bản Sharp với worker cũ; đợi hàng đợi rỗng rồi đổi.
  3. Thêm `image_recipe('live-v1', digest mới, sha256 của recipe)`; không sửa hai dòng cũ.
  4. Backend (V58), rồi frontend. Thử: tải một clip, bật live, xem trang chủ, tắt, xóa clip thử.
  5. Rollback chỉ lùi code, không đảo V58.
  6. Owner thử tiêu chí 13 trên iPhone và Android, từ trình duyệt, Zalo và Facebook; ghi lại link mở app hay mở web.
- [ ] **Step 4: Tài liệu còn lại.** DESIGN đang 399 dòng: sửa dòng có sẵn ở mục Home để trỏ sang `HOME_LIVE.md`, không tăng dòng. DATA: hai bảng mới và
  `purpose='LIVE'`. SECURITY: endpoint công khai và nhóm OWNER. BUSINESS: mục Livestream. PROGRESS, DEV_LOG theo AGENTS.md, ghi rõ phần chưa thử trên máy thật.
- [ ] **Step 5: Commit** `docs(live): contract, rollout and evidence`. Giữ spec và plan tới khi owner nghiệm thu rồi mới xóa. Xin owner đồng ý trước khi gộp và push `dev`.
