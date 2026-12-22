# Ghi chú nhanh ở sidebar admin — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cụm ghi chú ngắn hạn dưới Thùng rác ở mọi trang admin: mỗi ghi chú một ô tròn, tag khách bằng `@`, chấm đỏ
chưa xem, tự xóa theo hạn.

**Architecture:** Module backend `vn.memay.quicknote` (Spring JDBC, bảng `quick_note`, job dọn). Frontend
`features/admin/quick-notes/`: hàm thuần cho tag, `QuickNotesStore` giữ polling và trạng thái đã xem, hai component
hiển thị và hộp viết. `AdminLayout` cung cấp store nên polling sống và dừng cùng layout.

**Tech Stack:** Spring Boot 4 JDBC, Flyway, PostgreSQL, JUnit/AssertJ; Angular 21 standalone/signals, Vitest.

**Spec:** [QUICK_NOTES.md](QUICK_NOTES.md) (owner duyệt 22/12/2026). Đọc cả spec trước khi làm.

## Global Constraints

- Branch `claude/quick-notes` tạo từ `dev`, tích hợp vào `dev`, không đụng `main`. Commit không có Co-Authored-By hay
  attribution. Không đưa `docs/specs/VISUAL_SEARCH.md` vào commit.
- Migration `V57__quick_notes.sql`, chỉ thêm. Nếu `dev` đã có V57 thì lấy số kế tiếp và sửa mọi chỗ nhắc V57.
- Không thêm dependency. Chữ UI tiếng Việt. OWNER ghi, STAFF chỉ đọc.
- Nội dung 1–200 ký tự; hạn 12, 24 (mặc định), 72, 168 giờ; tối đa 50 ghi chú còn hạn; một tag mỗi ghi chú.
- Không gọi `AuditService`, không `innerHTML`, không log nội dung ghi chú.
- Polling 60 giây, ngừng sau 10 phút không thao tác. Toast 5 giây.
- Khóa trình duyệt: `memay.admin-quick-notes.v1`.
- Backend deploy trước frontend.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (từ
  `code/frontend`): `npm test -- --include='<glob>'`.

## Review Focus

1. Gõ `@leo` rồi Enter ngay khi gợi ý chưa về: không được lưu ghi chú mất tag (Task 5).
2. Tag `Leo` nhưng chữ sửa thành `@Leona`: liên kết phải bỏ, không đậm nhầm nửa chữ (Task 3, Task 5).
3. Tên dán từ macOS ở dạng Unicode tách dấu: tag vẫn khớp sau khi lưu (Task 1).
4. Sửa chữ của ghi chú có khách đã vào Thùng rác: lưu được, tag giữ nguyên chữ (Task 1, Task 5).
5. Dữ liệu polling về khi đang rê hoặc mở bong bóng: ô không đổi chỗ, bong bóng không trỏ sang ghi chú khác (Task 4, Task 6).

## File Structure

| File | Vai trò |
|---|---|
| `db/migration/V57__quick_notes.sql` | Bảng và index |
| `quicknote/QuickNoteDtos.java`, `QuickNoteService.java`, `QuickNoteController.java`, `QuickNoteCleanupJob.java` | Contract, nghiệp vụ và SQL, HTTP, dọn dữ liệu |
| `shared/toast/toast.ts` | Thêm nút hành động tùy chọn |
| `quick-notes/quick-note-models.ts`, `quick-note-api.ts` | Kiểu dữ liệu, gọi API |
| `quick-notes/quick-note-text.ts` | Hàm thuần: tag, chữ cái, thời gian còn lại |
| `quick-notes/quick-notes-store.ts` | Danh sách, polling, đã xem, tick và hoàn tác |
| `quick-notes/quick-note-dialog.{ts,html,scss}` | Hộp viết/sửa và gợi ý `@` |
| `quick-notes/quick-notes.{ts,html,scss}` | Ô tròn, `+N`, bong bóng, flyout khi thu gọn |
| `layouts/admin-layout/admin-layout.{ts,html,scss}`, `admin-rail.scss` | Gắn cụm vào sidebar |

Backend ở `code/backend/src/main/java/vn/memay/`; frontend ở `code/frontend/src/app/`, `quick-notes/` nằm trong
`features/admin/`. Mỗi file có spec cùng tên.

---

### Task 1: Backend — bảng, API và job dọn

**Files:** Create `V57__quick_notes.sql`, bốn file `quicknote/*`; Modify `code/backend/src/test/java/vn/memay/support/PgTestData.java`
(thêm `'quick_note'` ngay trước `'customer'` trong danh sách xóa); Test: create `quicknote/QuickNoteMigrationTest.java`,
`quicknote/QuickNoteApiTest.java`, `quicknote/QuickNoteExpiryTest.java`.

**Interfaces — Consumes:** `AdminActorResolver.current`, `AdminApiException` (`field`, `conflict`), `Clock`.
**Produces** (JSON là contract cho Task 3):

```java
public record MentionWrite(String customerId, String label) {}
public record CreateRequest(String text, MentionWrite mention, Integer ttlHours) {}
public record UpdateRequest(Long version, String text, MentionWrite mention, Integer ttlHours) {}
public record DoneRequest(Long version, Boolean done) {}
public record Mention(String customerId, String label) {}   // customerId null: khách đã xóa hoặc ở Thùng rác
public record Note(String id, String text, Mention mention, Instant expiresAt, Instant contentUpdatedAt, long version) {}
public record Listing(Instant serverTime, List<Note> items) {}
// QuickNoteService
Listing list(); Note create(CreateRequest r, AdminUser actor); Note update(long id, UpdateRequest r, AdminUser actor);
Note done(long id, DoneRequest r, AdminUser actor); int purge(Instant now);
```

- [ ] **Step 1: Viết `QuickNoteMigrationTest`** theo mẫu `ComboMigrationTest`: chữ toàn khoảng trắng, dài 201 ký tự và
  `version=-1` bị từ chối; `delete from customer` để lại ghi chú với `customer_id` null, `note_text` và `mention_label` nguyên vẹn.
- [ ] **Step 2: Viết `QuickNoteApiTest`** (extends `CatalogueTestSupport`, `AdminHttpClient` theo mẫu `CustomerIntegrationTest`;
  `BASE="/api/v1/admin/quick-notes"`; `customer(name)` tạo khách qua API). Các ca và kết quả phải kiểm:

```java
@Test void createsListsEditsAndFinishes()
 // POST {"text":"  Hẹn CK\r\ntối nay ","ttlHours":24} → 201, text "Hẹn CK\ntối nay", mention null, version 0; GET trả đúng Note đó
 // (contentUpdatedAt bằng nhau từng ký tự), có serverTime, Cache-Control no-store. PUT đổi chữ → version 1, contentUpdatedAt đổi.
 // PATCH done true → GET rỗng; PATCH done false với version mới → GET có lại, expiresAt và contentUpdatedAt như trước khi tick
@Test void extendingKeepsTheContentTime()      // PUT cùng text, ttlHours 72 → expiresAt = now+72h, contentUpdatedAt không đổi
@Test void editingWithoutTtlKeepsTheDeadline()
@Test void mentionKeepsItsWordsAndTheCustomer()
 // text "@Leo hẹn CK", mention {customerId, label "Leo"} → mention trả lại đúng cặp; label không có trong text → 400 fieldErrors.mention;
 // customerId không tồn tại, không phải số, đang ở Thùng rác → 400 fieldErrors.mention; khách ARCHIVED → 201
@Test void decomposedVietnameseStillMatches()  // text và label gửi dạng NFD ("Hương") → lưu NFC, 201, mention.label "Hương"
@Test void aTrashedCustomerLeavesAnEditableNote()
 // đưa khách vào Thùng rác → GET mention {customerId:null,label:"Leo"}; PUT đổi chữ, gửi lại mention {customerId:null,label:"Leo"} → 200;
 // khôi phục khách → GET có lại customerId; gửi customerId:null với label khác → 400 fieldErrors.mention
@Test void purgingACustomerFromTheTrashKeepsTheNote()   // CustomerTrashService.purge → 204, ghi chú còn, customerId null
@Test void rejectsBadInput()                   // text null/trắng/201 ký tự → fieldErrors.text; ttlHours null khi POST, 0, 13 → fieldErrors.ttlHours;
 // field lạ, PUT/PATCH thiếu version hoặc thiếu done → 400
@Test void staleVersionIsAConflict()           // PUT và PATCH version cũ → 409 version_conflict kèm currentVersion
@Test void finishingTwiceIsFine()              // hai lần done:true cùng version → đều 200; PUT ghi chú đã tick → 404; id lạ → 404
@Test void fiftyLiveNotesAreTheLimit()         // 50 dòng còn hạn → POST 409 quick_note_limit; tick một, tạo một → 201; hoàn tác cái đã tick → 409
@Test void staffReadsOnlyAndAnonymousNothing() // STAFF GET 200, POST/PUT/PATCH 403; chưa đăng nhập 401; OWNER thiếu CSRF 403
@Test void writesNeitherAuditNorPublicCache()  // @MockitoSpyBean PublicCacheInvalidation: verify(cache, never()).changed(); audit_event rỗng
```

- [ ] **Step 3: Viết `QuickNoteExpiryTest`** với `Clock` cố định theo mẫu `OrderKeepTest.FixedClock`, chèn dòng bằng JDBC:
  dòng có `expires_at = now` không có trong `list()` và `update`/`done` trả 404 dù job chưa chạy; `purge(now)` xóa dòng hết hạn và dòng có
  `done_at <= now - 10 phút`, giữ dòng `done_at = now - 9 phút` và dòng còn hạn, trả về số dòng đã xóa.
- [ ] **Step 4: Chạy** `-Dtest='QuickNote*Test'`. Expected: FAIL (chưa có bảng và class).
- [ ] **Step 5: Viết migration**

```sql
CREATE TABLE quick_note (
 id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
 note_text VARCHAR(200) NOT NULL CHECK (length(btrim(note_text)) > 0),
 customer_id BIGINT REFERENCES customer(id) ON DELETE SET NULL,
 mention_label VARCHAR(150) CHECK (length(btrim(mention_label)) > 0),
 expires_at TIMESTAMPTZ NOT NULL,
 done_at TIMESTAMPTZ,
 content_updated_at TIMESTAMPTZ NOT NULL,
 version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
 created_by BIGINT REFERENCES admin_user(id),
 created_at TIMESTAMPTZ NOT NULL,
 updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX quick_note_live_idx ON quick_note(expires_at) WHERE done_at IS NULL;
CREATE INDEX quick_note_customer_idx ON quick_note(customer_id);
```

- [ ] **Step 6: Viết service, controller, job.** Các quyết định:
  - Chuẩn hóa `text` và `label`: CRLF→LF, `Normalizer.Form.NFC`, `strip()`; đếm bằng `String.length()`. `label` 1–150, không bắt đầu
    bằng `@`; `text.contains("@"+label)`.
  - Mọi `Note` trả về được đọc lại từ DB qua cùng một câu `select … left join customer c on c.id=n.customer_id`, `customerId` null khi
    `c.deleted_at is not null`. Nhờ vậy `contentUpdatedAt` của POST và GET giống hệt nhau (PostgreSQL chỉ giữ micro giây).
  - `requireOwner` như `CustomerService`. Ghi thì `select … for update`; hết hạn hoặc không có → 404 trước khi so version.
  - `update`: `label` bằng label đang lưu và `customerId` null hoặc bằng giá trị đang lưu → giữ `customer_id`, không kiểm khách; `customerId`
    null mà label khác → 400 `mention`; còn lại khách phải tồn tại và `deleted_at is null`. Chỉ đổi `content_updated_at` khi chữ, khách
    hoặc label đổi.
  - `done`: trạng thái đã đúng như yêu cầu thì trả luôn, không so version. Không đổi `content_updated_at`.
  - Thông báo field: `Nhập nội dung từ 1 đến 200 ký tự`, `Chọn hạn tự xóa`, `Khách được tag không còn hoặc không khớp nội dung`.
  - `QuickNoteCleanupJob.runOnce()` dùng `@Scheduled(fixedDelayString="${memay.quick-notes.cleanup-delay-ms:600000}")`, cùng giá trị cho
    `initialDelayString`. GET đặt `Cache-Control: no-store`.
- [ ] **Step 7: Chạy** `-Dtest='QuickNote*Test,Customer*Test'`. Expected: PASS.
- [ ] **Step 8: Commit** `feat(quick-notes): add short-lived admin notes API`

---

### Task 2: Toast có nút hành động

**Files:** Modify `shared/toast/toast.ts`; Test `shared/toast/toast.spec.ts`.

**Produces:** `Toast.show(text: string, action?: { label: string; run: () => void })`; `Toast.action: Signal<{label; run} | null>`.
Các chỗ đang gọi `show(text)` không đổi.

- [ ] **Step 1: Viết test**

```ts
it('runs the action once and hides', () => {
  const toast = TestBed.inject(Toast); const { fixture, text } = host(); const run = vi.fn();
  toast.show('Đã xong', { label: 'Hoàn tác', run });
  text();
  const button = fixture.nativeElement.querySelector('.toast-action') as HTMLButtonElement;
  expect(button.textContent!.trim()).toBe('Hoàn tác');
  button.click();
  expect(run).toHaveBeenCalledTimes(1);
  expect(text()).toBeNull();
});
it('drops the action of the previous message', () => { /* show có action, rồi show('Hai') → không còn .toast-action */ });
```

- [ ] **Step 2: Chạy** `--include='src/app/shared/toast/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 3: Sửa `toast.ts`.** Nút nằm giữa chữ và ×, chữ trắng gạch chân, nền trong suốt; `dismiss()` trước rồi mới gọi `run()`.
- [ ] **Step 4: Chạy lại.** Expected: PASS. **Commit** `feat(admin): let a toast carry one action`

---

### Task 3: Kiểu dữ liệu, API client và hàm xử lý chữ

**Files:** Create `quick-notes/quick-note-models.ts`, `quick-note-api.ts`, `quick-note-text.ts`; Test `quick-note-api.spec.ts`, `quick-note-text.spec.ts`.

**Interfaces — Consumes:** `AdminHttp`, `CustomerSummary`, `CHANNEL_LABELS` (`orders/order-models`). **Produces:**

```ts
export type Ttl = 12 | 24 | 72 | 168;
export const TTL_LABELS: Record<Ttl, string>;           // 12 tiếng, 1 ngày, 3 ngày, 7 ngày
export interface NoteMention { customerId: string | null; label: string }
export interface QuickNote { id: string; text: string; mention: NoteMention | null; expiresAt: string; contentUpdatedAt: string; version: number }
export interface QuickNoteWrite { text: string; mention: NoteMention | null; ttlHours?: Ttl }
// QuickNoteApi
list(): Observable<{ serverTime: string; items: QuickNote[] }>
create(body: QuickNoteWrite): Observable<QuickNote>
update(id: string, version: number, body: QuickNoteWrite): Observable<QuickNote>
setDone(id: string, version: number, done: boolean): Observable<QuickNote>
// quick-note-text.ts
channelOf(c: CustomerSummary): { type: keyof typeof CHANNEL_LABELS; value: string } | null
mentionLabel(c: CustomerSummary): string
mentionQuery(text: string, caret: number): { start: number; query: string } | null
insertMention(text: string, start: number, caret: number, label: string): { text: string; caret: number }
splitMention(text: string, label: string | null | undefined): { before: string; tag: string; after: string }   // tag '' khi không khớp
noteInitial(note: QuickNote): string                    // '' → dùng icon
noteTone(note: QuickNote): number | null                // customerId % 6; null → nền xám
remaining(ms: number): string
```

- [ ] **Step 1: Viết `quick-note-text.spec.ts`** với đúng các giá trị sau:

| Hàm | Đầu vào → kết quả |
|---|---|
| `channelOf` | tiktok `@leo` và zalo `Lan` → TIKTOK `leo`; chỉ facebook → FACEBOOK; tiktok `" @ "` và threads `t` → THREADS `t`; không kênh → null |
| `mentionLabel` | có kênh → value; không kênh → `fullName` đã trim |
| `mentionQuery` | `"@le"`,3 → {0,"le"}; `"gọi @lan ph"`,11 → {4,"lan ph"}; `"a@b"`,3 → null; `"@"`,1 → null; `"@a\nb"`,4 → null; quá 30 ký tự → null; con trỏ ở giữa thì chỉ lấy tới con trỏ |
| `insertMention` | `"gọi @le nhé"`, start 4, caret 7, `Leo` → `"gọi @Leo nhé"`, caret 9; ở cuối chuỗi thì thêm một dấu cách |
| `splitMention` | `"@Leona và @Leo nhé"`,`Leo` → before `"@Leona và "`, tag `"@Leo"`, after `" nhé"`; `"@Leona"`,`Leo` → tag `''`, before cả chuỗi; `"@Lan Phạm,"`,`Lan Phạm` → tag `"@Lan Phạm"` |
| `noteInitial` | tag `leo` → `L`; `"  ⭐ đóng gói"` → `Đ`; `"16h ship"` → `1`; `"⭐"` → `''` |
| `remaining` | 30 giây → `còn 1 phút`; 59 phút → `còn 59 phút`; 8 giờ 10 phút → `còn 9 tiếng`; 24 giờ → `còn 1 ngày`; 71,9 giờ → `còn 3 ngày` |

- [ ] **Step 2: Viết `quick-note-api.spec.ts`** theo mẫu `customer-api.spec.ts`: đúng method, path `/quick-notes`, `/quick-notes/7`,
  `/quick-notes/7/done` và body; `update` không có `ttlHours` thì body không có khóa đó.
- [ ] **Step 3: Chạy** `--include='src/app/features/admin/quick-notes/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 4: Viết code.** `splitMention` chọn lần xuất hiện đầu tiên mà ký tự sau đó không thuộc `/[\p{L}\p{N}_]/u`. `noteInitial` lấy
  `/[\p{L}\p{N}]/u` đầu tiên của label hoặc của text, viết hoa bằng `toLocaleUpperCase('vi')`. `remaining`: dưới 1 giờ làm tròn lên phút,
  dưới 24 giờ làm tròn lên giờ, còn lại `Math.round` theo ngày.
- [ ] **Step 5: Chạy lại.** Expected: PASS. **Commit** `feat(quick-notes): add note models, client and mention helpers`

---

### Task 4: Store — polling, đã xem, tick và hoàn tác

**Files:** Create `quick-notes/quick-notes-store.ts`; Test `quick-notes-store.spec.ts`.

**Interfaces — Consumes:** `QuickNoteApi` (Task 3), `Toast.show(text, action)` (Task 2), `AuthService.user`. **Produces:**
`@Injectable() class QuickNotesStore` (không `providedIn`; `AdminLayout` cung cấp ở Task 6):

```ts
readonly notes: Signal<QuickNote[]>;        // đã bỏ ghi chú quá hạn, đúng thứ tự hiển thị
readonly unseen: Signal<ReadonlySet<string>>;
readonly now: Signal<number>;               // giờ server ước tính, ms
readonly error: Signal<string>;
readonly held: Signal<boolean>;             // còn ít nhất một nguồn đang giữ chỗ
hold(source: 'bubble' | 'dialog', on: boolean): void;
load(): void;  markSeen(id: string): void;  tick(note: QuickNote): void;
saved(note: QuickNote): void;               // hộp viết gọi sau khi tạo hoặc sửa
```

- [ ] **Step 1: Viết test** (đồng hồ giả `vi.useFakeTimers()`, `QuickNoteApi` giả trả `Subject`):

```ts
it('loads once a user is there, then every 60 s')
it('stops asking after 10 idle minutes and asks at once on the next key press')
 // không thao tác: request cuối không muộn hơn phút thứ 10; keydown → đúng 1 request ngay; thao tác tiếp trong 10 giây không gọi thêm
it('stays quiet while the tab is hidden and asks when it is shown again')
it('never runs two reads together, and drops a read that overlapped a write')
 // GET đang chờ, tick() được gọi rồi GET trả danh sách cũ → ghi chú vẫn ẩn; nhịp sau mới áp dữ liệu
it('keeps the old notes on a failed read, and stops without a user')
it('puts unseen first, then the newest content')
it('keeps places while held')
 // hold('bubble',true), dữ liệu mới có thêm N và sửa A → thứ tự cũ giữ nguyên, nội dung A mới, N ở cuối; nhả và nhịp sau → sắp lại;
 // bong bóng nhả trong khi hộp viết còn giữ → held vẫn true
it('marks seen only through markSeen, and remembers it for the browser')   // store mới đọc cùng localStorage → không còn chưa xem
it('lights again when the content time changes, not when the deadline does')
it('counts a note this browser saved as seen')
it('forgets ids the server no longer returns, and works with blocked storage')
it('hides a note once it runs out between two reads')     // tính theo serverTime, đồng hồ máy lệch 1 giờ vẫn đúng
it('tick hides at once and offers Hoàn tác, which brings it back seen')
 // toast 'Đã xong ghi chú'; undo gọi setDone(id, version từ response, false)
it('treats 404 on tick as done, without Hoàn tác')
it('brings the note back on any other tick error')
 // 409 → error 'Ghi chú vừa được sửa ở máy khác.' và tải lại; lỗi khác → 'Chưa xóa được ghi chú. Thử lại.'
it('says so when Hoàn tác fails')                         // 'Chưa hoàn tác được ghi chú.'; 409 quick_note_limit → 'Đã đủ 50 ghi chú. Xóa bớt rồi thử lại.'
it('removes its timer and listeners on destroy')
```

- [ ] **Step 2: Chạy** test của store. Expected: FAIL.
- [ ] **Step 3: Viết store.** Một `setInterval` 60 giây luôn cập nhật `now`; chỉ GET khi tab đang hiện, có user và thao tác cuối dưới 10
  phút. Listener `pointerdown`, `keydown`, `wheel` trên `document` (capture, passive) và `visibilitychange`. Tạo store tính là một
  thao tác. Lệnh ghi tăng một bộ đếm khi bắt đầu và khi xong; GET chỉ áp dữ liệu nếu bộ đếm không đổi từ lúc gửi. Thứ tự lưu riêng thành
  mảng ID, chỉ tính lại khi có dữ liệu mới và `held()` là false; `markSeen` không sắp lại. So thời gian bằng `Date.parse`, bằng nhau thì ID lớn
  trước. Đọc lại `localStorage` ở mỗi lần tải để tab khác cùng trình duyệt có hiệu lực. `error` xóa ở lần ghi thành công kế tiếp.
- [ ] **Step 4: Chạy lại.** Expected: PASS. **Commit** `feat(quick-notes): poll notes and track what was seen`

---

### Task 5: Hộp viết và gợi ý `@`

**Files:** Create `quick-notes/quick-note-dialog.{ts,html,scss}`; Test `quick-note-dialog.spec.ts`.

**Interfaces — Consumes:** `QuickNoteApi`, `CustomerApi.list({q, status:'ACTIVE', page:0, size:6})`, hàm Task 3, `QuickNotesStore.saved/load/hold`.
**Produces:** `QuickNoteDialog` (`app-quick-note-dialog`): `create(): void`, `edit(note: QuickNote, focus: 'text' | 'ttl'): void`, `readonly closed = output<void>()`.

- [ ] **Step 1: Viết test**

```ts
it('saves plain text with Enter for one day')            // body {text:'Mua băng keo', mention:null, ttlHours:24}; gọi store.saved, hộp đóng
it('Shift+Enter and composing Enter do not save')        // isComposing true, và keyCode 229 (Safari)
it('suggests customers after @ with the channel chip')   // 300ms, q='le' không có @; dòng 'Phạm Lan', chip 'TikTok · Leo', 'KH-000012'
it('picks with the mouse, Enter or Tab and links the customer')
 // text '@Leo ', dòng 'Gắn với Phạm Lan · KH-000012'; lưu gửi mention {customerId:'12',label:'Leo'}; dòng đầu được chọn sẵn, ↑/↓ đổi dòng
it('does not save while suggestions are still coming')   // Enter lúc debounce hoặc chờ response → không gọi create
it('saves @abc as plain words when nobody matches')
it('stops searching longer words after an empty answer') // 'xyz' rỗng → 'xyz h' cùng vị trí @ không gọi API
it('drops the link when the tag is changed')             // '@Leo' → '@Leona' → mention null, dòng Gắn với biến mất
it('offers no second tag')
it('Escape closes the suggestions first, then the dialog')
it('blocks more than 200 characters and blank text')     // chọn tag làm dài 203 → bộ đếm '203/200', nút Lưu khóa; trắng → 'Nhập nội dung ghi chú.'
it('editing keeps the deadline unless one is chosen')    // chip 'Giữ hạn hiện tại' chọn sẵn, body không có ttlHours; focus 'ttl' đặt focus ở nhóm hạn
it('keeps a tag whose customer is gone')                 // mention {customerId:null,label:'Leo'} gửi lại nguyên vẹn khi chữ '@Leo' còn
it('keeps the words after a failed save and never sends twice')
 // Enter hai lần → 1 request. Lỗi mạng → 'Chưa lưu được ghi chú. Thử lại.'
 // 409 version_conflict → 'Ghi chú vừa được sửa ở máy khác. Kiểm tra rồi lưu lại.', gọi store.load(), lần lưu sau dùng currentVersion
 // 409 quick_note_limit → 'Đã đủ 50 ghi chú. Xóa bớt rồi thử lại.'; 400 → hiện câu trong fieldErrors
 // 404 → 'Ghi chú đã hết hạn hoặc đã xong. Lưu lại để tạo mới.', chuyển sang chế độ tạo với hạn 1 ngày
```

- [ ] **Step 2: Chạy** test của hộp. Expected: FAIL.
- [ ] **Step 3: Viết component.** `<dialog>` native, tiêu đề `Ghi chú mới` hoặc `Sửa ghi chú`; mở/đóng theo mẫu `CustomerForm.open`. Hạn là
  `fieldset` radio dạng chip, nhãn `Tự xóa sau`. Gợi ý theo mẫu `TitleSuggest` (`Subject` + `switchMap`, `mousedown` chặn mất focus, vai trò
  `combobox`/`listbox`), khác ở chỗ dòng đầu được chọn sẵn; hiện thành danh sách ngay dưới textarea, tối đa 6 dòng. Lỗi tìm khách thì đóng gợi
  ý, không chặn lưu. Chip dùng lại màu của `.channel-chip`. Gọi `hold('dialog', …)` khi mở và khi đóng.
- [ ] **Step 4: Chạy lại.** Expected: PASS. **Commit** `feat(quick-notes): write notes with @ customer tags`

---

### Task 6: Ô tròn, bong bóng và gắn vào sidebar

**Files:** Create `quick-notes/quick-notes.{ts,html,scss}`; Modify `layouts/admin-layout/admin-layout.{ts,html,scss}`; Test `quick-notes.spec.ts`,
`admin-layout.spec.ts`.

**Interfaces — Consumes:** mọi thứ ở Task 3–5. **Produces:** `QuickNotes` (`app-quick-notes`) với `rail = input(false)`; `AdminLayout` thêm
`providers: [QuickNotesStore]`, đặt `<app-quick-notes [rail]="rail()" />` cuối `.sidebar-nav`, sau khối Thùng rác.

- [ ] **Step 1: Viết `quick-notes.spec.ts`**

```ts
it('shows one circle per note with its letter, tone and dot')     // L có lớp tone theo customerId%6; không tag thì nền xám
it('"Ghi chú +" is a single button that opens a new note')
it('hovering shows the bubble and keeps the dot')                 // pointerenter chuột → .note-bubble; store.markSeen không được gọi
it('renders the tag bold and italic, and HTML as words')          // strong > em có '@Leo'; text '<img src=x>' không tạo phần tử img
it('keeps the bubble while the mouse travels to it, and closes after 180 ms')
it('clicking pins the bubble, clears that dot and shows Sửa and Gia hạn')
it('links the pinned tag to the customer, not when the customer is gone')   // href /admin/customers/12
it('ticks from the hover bubble')
it('Enter opens and moves focus in, Escape returns it to the circle')
it('closes on a press outside, on navigation and on sidebar scroll')
it('stays on its note when new data arrives, and closes when that note is gone')
it('shows ten circles, or nine and +N with a dot for hidden unseen notes')  // 10 → 10 ô; 12 → 9 ô và '+3'
it('+N lists the hidden notes; pressing one marks only that one')
it('a tap opens the bubble like a click')                         // pointerType 'touch' không kích hoạt nhánh hover
it('names a circle by words, not colour')                         // aria-label '@Leo hẹn CK, còn 9 tiếng, chưa xem'
it('lets STAFF read but not write')                               // không có dấu +, tick, Sửa, Gia hạn; không có ghi chú thì ẩn cả cụm
```

- [ ] **Step 2: Sửa `admin-layout.spec.ts`**: `setup` cung cấp `QuickNoteApi` giả trả danh sách rỗng; thêm ca cụm nằm sau link Thùng rác và ca
  không còn timer sau `fixture.destroy()`. Số `.nav-icon svg` khi mở vẫn là 7.
- [ ] **Step 3: Chạy** `--include='src/app/{features/admin/quick-notes,layouts/admin-layout}/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 4: Viết component.**
  - Bong bóng nằm trong `app-quick-notes`, ngay sau dãy ô tròn, `position: fixed` nên không bị `overflow` của sidebar cắt và thứ tự Tab tự
    nhiên. `.admin-sidebar` cần `z-index: 40` ở cả trạng thái mở (hiện chỉ có khi thu gọn), nếu không nội dung trang sẽ che bong bóng.
  - Đặt phía trên ô, căn đuôi vào tâm ô, rộng tối đa 280px; thiếu chỗ phía trên thì xuống dưới; ghim cách mép màn hình 8px. Đo lại sau render.
  - Trạng thái mở lưu theo ID ghi chú, không theo vị trí. Gọi `hold('bubble', …)` khi mở/đóng bong bóng hoặc danh sách `+N`.
  - Một `ng-template` dòng ghi chú dùng chung cho bong bóng, `+N` và flyout ở Task 7. Trong danh sách, bấm dòng nào thì chỉ đánh dấu và mở nút
    của dòng đó.
  - Ô 34px, cách 8px; sáu tông màu có tương phản chữ ≥ 4,5:1; chấm đỏ `#D92D20` 10px viền trắng 2px. Ô không có chữ cái dùng icon ghi chú SVG.
  - `store.error()` hiện dưới tiêu đề với `role="alert"`. Tắt chuyển động khi `prefers-reduced-motion`.
- [ ] **Step 5: Chạy lại.** Expected: PASS. **Commit** `feat(admin): show quick notes under the trash link`

---

### Task 7: Sidebar thu gọn, mobile, kiểm thật và tài liệu

**Files:** Modify `quick-notes/quick-notes.{ts,html,scss}`, `layouts/admin-layout/admin-rail.scss`, `quick-notes.spec.ts`; Docs: `docs/product/DESIGN.md`,
`docs/context/DATA.md`, `docs/context/SECURITY.md`, `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.

- [ ] **Step 1: Viết test**

```ts
it('collapsed: one icon with a dot when anything is unseen')      // aria-label 'Ghi chú, 2 chưa xem'; không có ô tròn nào
it('collapsed: the icon opens a list with "Ghi chú +" and every note')
it('collapsed: Escape, a press outside and expanding the sidebar close the list')
```

- [ ] **Step 2: Chạy.** Expected: FAIL. **Step 3:** Viết nhánh `rail()`: nút `.nav-item`, flyout dùng lại kích thước, viền và bóng của
  `.nav-sub-group` khi thu gọn, neo để không tràn đáy màn hình, tự cuộn khi dài. Ở ≤768px cụm rộng hết hàng, chạm để mở.
- [ ] **Step 4: Chạy lại, rồi chạy toàn bộ:** `npm test`, `npm run build`, `npm run build:workers`; từ root
  `bash code/backend/run-local.sh -B -ntp verify`. Expected: PASS, không có cảnh báo budget mới.
- [ ] **Step 5: Kiểm trình duyệt local** với OWNER của `me_may_dev`, đi đủ mục 9 của spec ở 1440px mở và thu gọn, 1280×620, 375px. Phiên trình
  duyệt thứ hai (cookie riêng) để kiểm chấm đỏ. Dùng ghi chú thử và tick hết khi xong; không in email hay mật khẩu ra log. Telex thật trên
  macOS (tiêu chí 11) cần owner gõ thử nếu trình duyệt tự động không mô phỏng được bộ gõ; ghi rõ phần chưa kiểm.
- [ ] **Step 6: Cập nhật tài liệu.** DESIGN.md đang 397 dòng: chỉ thêm một dòng ở mục Sidebar trỏ về spec. DATA: bảng `quick_note`, không audit và lý
  do. SECURITY: OWNER ghi, STAFF đọc, polling dừng sau 10 phút. ROLLOUT_CHECKS: mục V57, backup, backend trước frontend, kiểm GET 200 và tick,
  rollback chỉ lùi code. PROGRESS và DEV_LOG theo AGENTS.md; mỗi file giữ dưới 400 dòng trừ DEV_LOG.
- [ ] **Step 7: Commit** `feat(admin): quick notes in the collapsed sidebar, docs`
