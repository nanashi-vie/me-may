# Khung livestream: tiếng và tự tắt theo TikTok — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clip trong khung live phát 15 giây có tiếng kèm nút loa, và buổi live trên web tự kết thúc khi phòng live TikTok đã tắt.

**Architecture:** Worker giữ luồng tiếng và báo `sound` trong manifest; backend ghi cờ vào `live_clip`, trả kèm `startsAt` để trình duyệt biết
buổi nào đã phát tiếng. Một job 15 giây xem đã tới lượt hỏi TikTok chưa, gọi HTTP ở luồng ảo riêng, rồi ghi kết quả vào `live_state` trong
transaction khóa dòng. Admin chỉ đọc kết quả đó.

**Tech Stack:** Node 22 + ffmpeg; Spring Boot 4 JDBC, Flyway, `java.net.http`, JUnit/AssertJ; Angular 21 signals, Vitest.

**Spec:** [HOME_LIVE.md](HOME_LIVE.md), mục 4.1, 5.3, 6.2, 6.3, 7 và tiêu chí 14–21 (owner duyệt 24/12/2026). Đọc cả spec trước khi làm.
Phần không tiếng đã code xong; plan của nó nằm trong lịch sử Git.

## Global Constraints

- Làm tiếp trên `claude/home-live`. Không đụng `main`, không push. Commit không có Co-Authored-By hay attribution. Không đưa
  `docs/specs/VISUAL_SEARCH.md` vào commit.
- Không sửa `V58__home_live.sql` (database local đã chạy). Migration mới là `V59__live_sound_tiktok.sql`; nếu `dev` đã có V59 thì lấy số kế tiếp.
- Không thêm dependency npm/Maven. **Không sửa recipe `v1` và `hero-v1`**. Recipe `live-v1` được sửa tại chỗ vì chưa đăng ký ở production.
- Clip ra: 15 giây, 360×640, một luồng tiếng AAC mono 48 kHz 64 kbit/s nếu video gốc có tiếng, không metadata.
- Dò TikTok: mỗi 5 phút; hỏi lại sau 1 phút; ân hạn 1 giờ khi chưa thấy live; tự gia hạn khi còn dưới 15 phút, tối đa 12 giờ từ `starts_at`;
  câu trả lời rõ có giá trị 12 phút. Mọi giờ lấy từ database.
- **Test không bao giờ gọi TikTok thật.** `MEMAY_LIVE_TIKTOK_USER` trống là mặc định và khi đó không có request nào.
- Chữ UI chép đúng từ spec. Ghi chỉ OWNER; `GET /admin/live/**` cũng chỉ OWNER.
- Một lúc chỉ chạy một lệnh test backend vì chung database `me_may_test`; test frontend và worker chạy song song với nó được.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (`code/frontend`):
  `npm test -- --include='<glob>'`. Test worker (`code/image-worker`): `npm test`, cần `ffmpeg` và `ffprobe` trong PATH.

## Review Focus

1. Khách chuyển tab khi clip còn đang tải: `pause()` làm `play()` bị hủy (`AbortError`); quay lại clip phải chạy tiếp, không nhảy sang mờ (Task 4).
2. Backend khởi động lại ngay sau câu trả lời "đã tắt" đầu tiên: lần hỏi xác nhận vẫn phải cách 1 phút, không hỏi ngay (Task 3).
3. Clip có luồng tiếng nhưng im lặng hoàn toàn: bước cân âm lượng không được làm hỏng lượt nén (Task 1).
4. `localStorage` bị chặn hoặc chứa JSON hỏng: khung vẫn hiện và phát như lần đầu (Task 4).
5. Owner bấm `Xóa` clip đúng lúc worker báo xong: hai transaction không được khóa chéo nhau (Task 2).

## File Structure

| File | Vai trò |
|---|---|
| `code/image-worker/src/{recipes,video}.mjs` | 15 giây, giữ và cân tiếng, báo `sound` |
| `db/migration/V59__live_sound_tiktok.sql` | Năm cột cho `live_state`, `live_clip.has_sound` |
| `media/{ImageTypes,ImageJobService,HeroBannerMedia}.java` | Nhận `sound` từ manifest, ghi vào `live_clip` |
| `live/{LiveDtos,LiveService}.java` | Trường API mới; quyết định tắt, gia hạn; trạng thái TikTok |
| `live/TikTokLive.java` (mới) | Một lần gọi HTTP, trả về một trong bốn loại câu trả lời |
| `live/LiveTikTokCheck.java` (mới) | Lịch hỏi, luồng riêng, nhớ lần bị chặn |
| `features/home/live-frame/live-sound.ts` (mới) | Lựa chọn tiếng trong `localStorage` |
| `features/home/live-frame/live-{frame,session}.*` | Phát có tiếng, nút loa, dừng khi ẩn tab, nhận ra buổi mới |
| `features/admin/live/live-{models,control,page}.*` | Dòng trạng thái, dòng đã tự tắt, nghe thử |

Backend ở `code/backend/src/main/java/vn/memay/`; frontend ở `code/frontend/src/app/`.

### Task 1: Worker giữ tiếng, 15 giây

**Files:** Modify `code/image-worker/src/recipes.mjs`, `src/video.mjs`; Test `test/video.test.mjs`.

**Interfaces — Produces:** manifest của `live-v1` có thêm `sound: boolean` (key thứ năm, sau `variants`). `recipes['live-v1'].seconds = 15` và
thêm `audioBitrate: '64k'`, `loudness: 'I=-16:TP=-1.5:LRA=11'`.

- [ ] **Step 1: Sửa và thêm test.**

```js
test('live-v1 makes an upright 15 second clip with sound and a poster')
  // vào: HEVC 1080x1920 18 giây, tiếng stereo, có location. Ra: stream h264 360x640 và stream aac channels=1 sample_rate=48000,
  // format.duration trong 14.9–15.1, manifest.sound === true, file không chứa '+10.7+106.6'
test('evens out a quiet and a loud clip')      // pink noise amplitude 0.01 và 0.9; đo ebur128: cả hai trong [-18, -14] LUFS
test('a clip without a sound track says so')   // manifest.sound === false, ffprobe chỉ có 1 stream
test('a silent sound track does not break the clip')          // anullsrc: có manifest, sound === true
test('takes the first of two sound tracks')    // ra đúng 1 stream audio
```
  Các test cũ kiểm "1 stream" hoặc "10 giây" đổi theo. Chạy `npm test`. Expected: FAIL.
- [ ] **Step 2: Code.** Thêm vào lệnh ffmpeg, thay `-an`:
  `-map 0:a:0? -af aformat=channel_layouts=mono,loudnorm=<loudness> -c:a aac -b:a <audioBitrate> -ar 48000`. Gộp mono **trước** `loudnorm`, nếu
  không thì mức âm đo ra sai. `sound` lấy bằng ffprobe trên file **đầu ra** (`-select_streams a`). Phép thử 24/12 với đúng bộ tham số này ra
  -15,2 và -15,3 LUFS.
- [ ] **Step 3: Chạy lại.** Expected: PASS, gồm test hash của `v1` và `hero-v1`. **Commit** `feat(worker): keep evened-out sound in 15 second live clips`

### Task 2: Backend ghi và trả cờ tiếng, mã buổi

**Files:** Create `V59__live_sound_tiktok.sql`; Modify `media/{ImageTypes,ImageJobService,HeroBannerMedia}.java`, `live/{LiveDtos,LiveService}.java`,
`support/LiveClipFixture.java`; Test `LiveMigrationTest`, `LiveClipMediaTest`, `LiveClipApiTest`, `LiveApiTest`.

**Interfaces — Consumes:** `manifest.sound` ở Task 1. **Produces:**
- `Manifest` thêm thành phần cuối `Boolean sound`; constructor bốn tham số giữ nguyên và cho `null`. `null` được coi là không có tiếng.
- `void HeroBannerMedia.recordSound(UUID mediaId, boolean sound)`.
- `Clip(String src, String poster, boolean sound)`; `PublicLive(boolean live, Instant serverNow, Instant startsAt, Instant endsAt, Clip clip)`;
  `AdminClip(…, String poster, boolean sound)`.

```sql
ALTER TABLE live_state
 ADD COLUMN tiktok_seen_at TIMESTAMPTZ,
 ADD COLUMN tiktok_checked_at TIMESTAMPTZ,
 ADD COLUMN tiktok_off_count INTEGER NOT NULL DEFAULT 0 CHECK(tiktok_off_count>=0),
 ADD COLUMN extended BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN auto_stopped_at TIMESTAMPTZ;
ALTER TABLE live_clip ADD COLUMN has_sound BOOLEAN NOT NULL DEFAULT false;
```

- [ ] **Step 1: Viết test.** `LiveClipFixture.record(Path temp, boolean sound)` thêm vào, bản một tham số gọi `record(temp, false)`.

```java
@Test void v59KeepsRunningStateAndDefaults()                 // LiveMigrationTest: migrate tới 58, ghi một buổi, migrate tiếp; giờ còn nguyên, cột mới 0/false/null
@Test void aClipWithSoundSaysSo() throws Exception           // LiveClipApiTest: worker thật; public clip.sound và admin clips[0].sound đều true; clip không tiếng: false
@Test void theSessionIsNamedByItsStart() throws Exception    // LiveApiTest: public startsAt == admin startsAt; chưa live: null
@Test void deletingWhileTheWorkerReportsDoesNotDeadlock()    // LiveClipMediaTest: xóa giữ khóa dòng live_clip, complete chạy song song; cả hai xong trong 10 giây
```
  Chạy `-Dtest='Live*Test'`. Expected: FAIL.
- [ ] **Step 2: Code.** Trong `ImageJobService.complete`, với clip live, gọi `banners.recordSound` **ngay sau `jobs.lockLease`, trước `banners.lockUpload`**:
  `deleteClip` khóa `live_clip` rồi mới tới `hero_banner_upload`, ghi cờ sau `lockUpload` sẽ khóa chéo. Kiểm tra sau đó thất bại thì transaction trả lại.
  `current()` vẫn chỉ chạy **một câu lệnh**: lấy `has_sound` cùng lúc với clip đang hiện.
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(live): tell which clips have sound and which session is on`

### Task 3: Dò TikTok, tự tắt và tự gia hạn

**Files:** Create `live/TikTokLive.java`, `live/LiveTikTokCheck.java`; Modify `live/{LiveDtos,LiveService}.java`, `.env.example`;
Test create `TikTokLiveTest`, `LiveTikTokTest`; modify `LiveApiTest`.

**Interfaces — Consumes:** các cột V59. **Produces:**

```java
@Component public class TikTokLive {
    enum Answer { LIVE, ENDED, UNKNOWN, REFUSED }                                              // REFUSED: HTTP 403 hoặc 429
    @Autowired public TikTokLive(@Value("${MEMAY_LIVE_TIKTOK_USER:}") String user, ObjectMapper json)
    TikTokLive(URI origin, Duration limit, String user, ObjectMapper json)                      // cho test
    public boolean enabled();                                                                   // user không trống
    Answer ask();                                                                               // không ném exception
}
// LiveService: constructor thêm tham số cuối TikTokLive
record Check(Instant session, Instant now) {}
Optional<Check> dueCheck();                               // buổi đang chạy và đã tới lượt hỏi, theo tiktok_checked_at và tiktok_off_count
void recordTikTok(Instant session, boolean live);         // khóa dòng rồi quyết định; bỏ qua nếu buổi đã đổi hoặc đã tắt
// LiveTikTokCheck
@Scheduled(fixedDelay = 15_000) void tick();              // không chờ mạng
void run();                                               // một lượt, chạy trong luồng của tick
// AdminLive thêm hai trường cuối
String tiktok      // LIVE | NOT_SEEN | UNKNOWN
Instant autoStoppedAt
```

- [ ] **Step 1: Viết `TikTokLiveTest`** với `HttpServer` local.

```java
@ParameterizedTest void readsTheRoomStatus(int http, String body, Answer expected)
  // 200 {"data":{"liveRoom":{"status":2}}} LIVE; status 4 ENDED; status 1, "4", thiếu liveRoom, body trống, HTML, hơn 256 KB: UNKNOWN;
  // 500 và 302: UNKNOWN (đích của 302 không nhận request); 403, 429: REFUSED
@Test void asksAsItself()        // path+query đúng "/api-live/user/room/?aid=1988&uniqueId=tiemthu&sourceType=54",
                                 // User-Agent "Mozilla/5.0 (compatible; LiveStatusCheck/1.0)", không có Cookie
@Test void givesUpOnABodyThatNeverEnds()     // limit 300 ms, server gửi header rồi đứng: UNKNOWN trong 2 giây
@Test void isOffWithoutAUser()               // "" → enabled() false; "a/b?" → IllegalArgumentException
```
- [ ] **Step 2: Viết `LiveTikTokTest extends CatalogueTestSupport`.** Tự tạo `LiveService` và `LiveTikTokCheck` với một `TikTokLive` con, trả câu trả lời
  từ hàng đợi. Dời giờ bằng `jdbc.update`, không `sleep`.

```java
@Test void endsAfterTwoOffAnswersOnceSeen()          // LIVE, ENDED → còn live; ENDED → tắt, ends_at = auto_stopped_at, không có audit mới
@Test void oneOffAnswerThenLiveKeepsTheSession()     // LIVE, ENDED, LIVE, ENDED → còn live
@Test void neverSeenEndsOnlyAfterAnHour()            // starts_at lùi 59 phút: hai ENDED không tắt; 61 phút: tắt; bấm extend trước đó: không tắt
@Test void unknownAnswersChangeNothing()             // UNKNOWN giữa hai ENDED không cộng và không xóa số đếm; dòng live_state giữ nguyên
@Test void refusedStopsAskingForTheSession()         // REFUSED → không hỏi nữa; buổi mới thì hỏi lại
@Test void asksAtOnceThenEveryFiveMinutes()          // checked_at cách 4:59 → chưa; 5:00 → hỏi; off_count=1: 59 giây → chưa, 60 giây → hỏi
@Test void aRestartKeepsTheMinuteBeforeConfirming()  // ENDED, tạo LiveTikTokCheck mới, run() ngay → không có request
@Test void extendsWhileStillLive()                   // còn 16 phút: không; còn 14 phút: +1 giờ; đã ở mốc 12 giờ: không, hết giờ thì tắt bình thường
@Test void aLateAnswerDoesNotTouchTheNextSession()   // dueCheck, stop, start, recordTikTok(buổi cũ) hai lần → buổi mới còn nguyên
@Test void saysWhatTikTokSays()                      // chưa hỏi UNKNOWN; ENDED khi chưa thấy NOT_SEEN; LIVE rồi ENDED lần một LIVE; checked_at quá 12 phút UNKNOWN
@Test void tellsForAnHourThatItStoppedByItself()     // autoStoppedAt có giá trị; quá 1 giờ hoặc bật buổi mới: null; owner bấm stop: null
@Test void aHangingCallHoldsNothingUp()              // ask() treo: tick() trả về dưới 1 giây, tick thứ hai không gọi thêm, start/stop vẫn chạy
```
  `LiveApiTest`: thêm `tiktok` là `UNKNOWN` và `autoStoppedAt` null khi biến môi trường trống. Chạy `-Dtest='TikTokLiveTest,LiveTikTokTest,LiveApiTest'`.
  Expected: FAIL.
- [ ] **Step 3: Code.**
  - `TikTokLive`: `connectTimeout` 5 giây, `Redirect.NEVER`; user phải khớp `[A-Za-z0-9._]{2,24}`. Timeout của `HttpRequest` không bao phần đọc body, nên chạy
    cả lượt trong luồng ảo rồi `Future.get(limit)`, quá giờ thì `cancel(true)`. Đọc bằng `ofInputStream`, tối đa 256 KB. `limit` là 10 giây.
  - `dueCheck`: chưa có `tiktok_checked_at` thì tới lượt ngay; `tiktok_off_count = 1` thì sau 1 phút; còn lại sau 5 phút.
  - `recordTikTok`: khóa dòng, đọc lại trạng thái, so `starts_at`. Thấy live: `seen_at = checked_at = now`, đếm về 0, gia hạn nếu cần. Đã tắt: `checked_at = now`, đếm
    cộng 1; từ 2 trở lên thì tắt nếu đã từng thấy, hoặc đã qua 1 giờ và chưa `extended`.
  - `start` xóa cả năm cột trạng thái. `extend` của owner đặt `extended = true`; tự gia hạn thì không.
  - `LiveTikTokCheck` nhớ trong bộ nhớ: buổi đang theo, và mốc không hỏi trước đó (`UNKNOWN`: 5 phút; `REFUSED`: hết buổi). `tick` bỏ qua khi `enabled()` là false hoặc
    lượt trước chưa xong. Đóng executor khi tắt ứng dụng.
  - Log: `info` khi tự tắt hoặc tự gia hạn, `warn` khi `UNKNOWN` hoặc `REFUSED`, không ghi body.
  - `.env.example`: thêm `MEMAY_LIVE_TIKTOK_USER=` kèm một dòng chú thích là để trống thì không gọi TikTok.
- [ ] **Step 4: Chạy lại, rồi `verify` cả backend.** Expected: PASS. **Commit** `feat(live): end and extend the session by what TikTok says`

### Task 4: Trang chủ phát có tiếng

**Files:** Create `features/home/live-frame/live-sound.ts`; Modify `live-frame.{ts,html,scss}`, `live-session.ts`, `features/catalogue/public.models.ts`,
`core/device-data.ts`, `core/i18n/messages-{home,info}.ts`; Test spec cùng tên và `device-data.spec.ts`.

**Interfaces — Consumes:** `PublicLive` ở Task 2, kiểu TS thêm `startsAt: string | null` và `clip.sound: boolean`. **Produces:**

```ts
export const LIVE_SOUND_KEY = 'memay.live.v1';                 // {"sound":"off","heard":"<startsAt>"}, thiếu trường nghĩa là chưa có
@Injectable({ providedIn: 'root' }) export class LiveSound {   // mỗi lần đều đọc lại localStorage; đọc hoặc ghi lỗi thì coi như chưa có
  allows(session: string): boolean;   // chưa tắt loa và buổi này chưa phát tiếng
  choose(on: boolean): void;          // khách bấm loa
  heard(session: string): void;
}
```
  Chữ: `liveSoundOn` = `Bật tiếng` / `Turn sound on`; `liveSoundOff` = `Tắt tiếng` / `Turn sound off`. Trang chính sách: `(ngôn ngữ, sáng/tối, tiếng của clip live)` và
  `(language, light/dark theme, live clip sound)`.

- [ ] **Step 1: Viết test.** `play` giả trả về lần lượt các promise đã cho.

```ts
// live-frame.spec.ts
it('starts with sound once per session')                  // muted=false khi play(); về trang chủ lần nữa cùng startsAt: muted=true; startsAt khác: muted=false
it('falls back to muted when the browser refuses sound')  // NotAllowedError → play() lần hai với muted=true, nút 'Bật tiếng', chưa ghi heard; bấm chỗ khác: vẫn muted
it('gives up only when muted is refused too')
it('the speaker switches the sound without rewinding')    // currentTime không đổi, play() không gọi lại; ghi {"sound":"off"} rồi bỏ khi bật; bật thì ghi heard
it('the speaker is not part of the link and goes with the clip')   // nằm ngoài <a>; ended → không còn nút; clip.sound=false → không có nút
it('goes silent when the visitor leaves for TikTok')      // click link → muted=true, localStorage không thành off
it('pauses while the tab is hidden and goes on after')    // ẩn 60 giây không làm hết 20 giây; hiện lại play() với trạng thái tiếng đang có
it('survives hiding the tab before the clip has started') // play() reject AbortError → không mờ
it('shows the call after 20 seconds in view')             // thay test 15 giây
// live-sound.spec.ts
it.each(['{', '[]', '"x"', 'null'])('reads %s as no choice')
it('works while storage is refused')                      // getItem/setItem ném lỗi: allows() true, không ném ra ngoài
// live-session.spec.ts
it('forgets the collapsed choice when another session began between two reads')
```
  `device-data.spec.ts` thêm khóa mới vào danh sách. Chạy
  `--include='src/app/{features/home/live-frame,features/information,core}/**/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.** `sounding = signal(false)` là trạng thái nút loa; đặt lúc clip mở bằng `clip.sound && sound.allows(startsAt)`. Bỏ thuộc tính `muted` tĩnh, vì
  `video.muted` do component giữ. Một `afterRenderEffect` đọc `video()`, `playing()`, `resting()`, `visible()`: ẩn thì `pause()`, hiện thì gọi hàm dưới trong
  `untracked`. Đồng hồ 20 giây chỉ trừ thời gian tab đang hiện.

```ts
private start(video: HTMLVideoElement, src: string, session: string) {
  video.muted = !this.sounding();
  video.play().then(
    () => { if (!video.muted) this.sound.heard(session); },
    (error: DOMException) => {
      // Pausing, or moving to another clip, also rejects the start before it.
      if (error.name === 'AbortError' || this.playing() !== src) return;
      if (!this.sounding()) return this.giveUp();
      this.sounding.set(false);
      this.start(video, src, session);
    },
  );
}
```
  - Nút loa: anh em của link trong `.live-frame`, dùng chung CSS với `.live-close` (44×44px, icon nền tối, vòng focus trắng đỏ), `bottom: 0; right: 0`. Chỉ có khi
    `clip.sound && playing() && !resting()`.
  - `LiveSession`: đặt lại `collapsed` mỗi khi `current()?.startsAt` đổi. Buổi mới mà trùng clip cũ thì khung đang mở không tự phát lại.
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(home): play the live clip with sound and a speaker button`

### Task 5: Admin: dòng trạng thái và nghe thử

**Files:** Modify `features/admin/live/live-{models.ts,control.ts,control.html,control.scss,page.html,page.scss}`; Test `live-control.spec.ts`, `live-page.spec.ts`;
thêm trường mới vào dữ liệu mẫu của `admin-live-store.spec.ts`, `live-api.spec.ts`, `admin-layout.spec.ts`.

**Interfaces — Consumes:** `AdminLive.tiktok`, `AdminLive.autoStoppedAt`, `AdminClip.sound`. Kiểu TS: `tiktok: 'LIVE' | 'NOT_SEEN' | 'UNKNOWN'`,
`autoStoppedAt: string | null`, `sound: boolean`.

- [ ] **Step 1: Viết test.**

```ts
it.each([['LIVE', 'Đang live · theo TikTok'], ['NOT_SEEN', 'Đang live · chưa thấy trên TikTok'], ['UNKNOWN', 'Đang live · tự tắt 23:02']])('says %s')
it('tells that it stopped by itself')            // live=false, autoStoppedAt 21:40 → 'Đã tự tắt 21:40 theo TikTok', có nút 'Bắt đầu live'; null → 'Chưa live' chỉ cho trình đọc màn hình
it('collapsed: puts it in the hover words')      // data-tip 'Bắt đầu live · Đã tự tắt 21:40 theo TikTok'; aria-label giống data-tip
it('previews with sound and controls')           // thay 'previews with sound off and controls': muted=false, không có thuộc tính muted
it('marks a clip that has no sound')             // sound=false → 'Không có tiếng' dưới clip READY; sound=true → không có chữ
```
  Chạy `--include='src/app/{features/admin/live,layouts/admin-layout}/**/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 2: Code.** Dòng đã tự tắt dùng lại `<p role="status">`, chữ xám không có chấm đỏ; sidebar mở thì nằm **dưới** nút (`order`), thanh trên điện thoại thì nằm
  cùng hàng bên trái nút để thanh không cao thêm. Câu gợi ý ở trang clip:
  `Video dọc, từ 5 giây, tối đa 30 MB. Web dùng 15 giây đầu, có tiếng. Nghe thử trước khi dùng.`
- [ ] **Step 3: Chạy lại.** Expected: PASS. **Commit** `feat(admin): show what TikTok says about the live`

### Task 6: Kiểm thật, tài liệu, rollout

**Files:** Modify `docs/product/HOME_LIVE.md`, `docs/runbooks/ROLLOUT_CHECKS.md` (374 dòng), `docs/context/{DATA,SECURITY,BUSINESS}.md` (DATA 368 dòng),
`docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.

- [ ] **Step 1: Chạy toàn bộ, song song:** `bash code/backend/run-local.sh -B -ntp verify`; `npm test` của frontend; `npm test` của worker. Sau đó `npm run build` và
  `npm run build:workers`. Expected: PASS, không có cảnh báo budget mới.
- [ ] **Step 2: Đo worker** trong container 1 CPU, 768 MB: clip 4K HEVC gần 30 MB có tiếng nén dưới 150 giây; ghi thời gian và dung lượng ra. Expected: khoảng 1,4 MB.
- [ ] **Step 3: Kiểm trình duyệt local** với OWNER của `me_may_dev`. Trước đó cập nhật hash `live-v1` trong `image_recipe` của database local.
  - Tiêu chí 3, 7, 8 và 14–16 trên Chrome với luật tự phát thật và trên WebKit. Đo bằng script của chính trang: `page.evaluate` tính là thao tác khách.
  - Tiêu chí 19 ở 375, 768 và 1440px, sidebar mở và thu gọn; thanh trên điện thoại vẫn cao 48px với cả bốn dòng chữ.
  - Chạy backend một lần với `MEMAY_LIVE_TIKTOK_USER=andamdaily`: bật buổi, thấy `chưa thấy trên TikTok`; đặt `tiktok_seen_at` trong database local, thấy `theo TikTok`, rồi
    chờ buổi tự tắt sau hai lần hỏi. Khoảng ba request, không lặp lại.
  - Xong thì tắt live, xóa clip thử, dừng các server đã bật.
- [ ] **Step 4: Tài liệu.** Contract: tiếng, dò TikTok, API, khóa `memay.live.v1`. ROLLOUT_CHECKS: tiêu đề và Flyway thành V58–V59, bước gọi thử endpoint từ container backend trên
  Dell rồi mới đặt `MEMAY_LIVE_TIKTOK_USER`, tiêu chí 21 trong lượt live thật, tắt nhanh bằng cách để trống biến. DATA: các cột mới. SECURITY: backend gọi ra TikTok, không cookie, không
  tài khoản. Mỗi file tối đa 400 dòng. PROGRESS, DEV_LOG theo AGENTS.md.
- [ ] **Step 5: Commit** `docs(live): sound and TikTok check, with evidence`. Xin owner đồng ý trước khi gộp và push `dev`. Giữ spec và plan tới khi owner nghiệm thu.
