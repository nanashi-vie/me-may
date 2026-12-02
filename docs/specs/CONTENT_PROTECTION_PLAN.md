# Chống lấy ảnh/mô tả trang sách — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trên `/sach/:slug`, chặn chuột phải/kéo/nhấn giữ ảnh, đổi nội dung copy
phần mô tả thành chuỗi rối + dòng nguồn, chặn phím tắt DevTools.

**Architecture:** Một directive `ContentProtection` gắn vào `BookDetail` qua
`hostDirectives`; nó nghe `contextmenu`/`dragstart`/`copy` trên host và
`keydown` trên document. Phần tử cần bảo vệ được đánh dấu bằng thuộc tính
`data-protect-image` / `data-protect-copy` trong template. Logic thuần (tạo
chuỗi copy, nhận diện phím tắt) tách hàm riêng để test.

**Tech Stack:** Angular 21 standalone + SSR, Vitest qua `ng test`.

**Spec:** [CONTENT_PROTECTION.md](CONTENT_PROTECTION.md)

## Global Constraints

- Không thêm dependency; không đổi backend, không migration.
- HTML SSR giữ nguyên chữ mô tả, `alt`, `og:image`, JSON-LD.
- Dòng nguồn đúng nguyên văn: `Mô tả thuộc Mẹ Mây Books — xem tại <origin>/sach/<slug>`
  (origin lấy từ `PUBLIC_SITE_ORIGIN`, giống `enquiryText`).
- Chuỗi rối: dài bằng phần chữ đã chọn (đã trim), tối thiểu 1, tối đa 40 ký tự.
- Phím chặn: F12, Ctrl+Shift+I/J/C, Cmd+Option+I/J/C, Ctrl+U, Cmd+Option+U. Không chặn phím khác, không hiện thông báo.
- Lightbox (click/Enter/Space mở, zoom, pinch, kéo, double-click, wheel) và loupe giữ nguyên hành vi.
- Chỉ áp cho trang chi tiết sách; admin và thẻ sách ở list không đổi.
- Commit lên branch `claude/content-protection` tạo từ `dev`; không trailer Co-Authored-By.

## Review Focus

- Vùng chọn kéo từ tên sách tràn sang mô tả → vẫn bị thay toàn bộ (test ở Task 2).
- macOS: Option đổi `event.key` (Option+I ra `ˆ`) → phải so `event.code` (test Task 1).
- Copy thường (Ctrl/Cmd+C, Ctrl+Shift+V, gõ chữ trong ô nhập) không bị chặn (test Task 1, Task 2).
- Nút “sao chép hỏi mua” và copy ngoài mô tả cho ra đúng nội dung gốc (test Task 2).
- Lớp phủ `::after` không làm hỏng loupe/zoom/kéo trong lightbox (QA thủ công Task 3).

---

### Task 1: Hàm thuần cho chuỗi copy và phím tắt

**Files:**
- Create: `code/frontend/src/app/shared/content-protection/content-protection.ts`
- Test: `code/frontend/src/app/shared/content-protection/content-protection.spec.ts`

**Interfaces:**
- Produces:
  - `protectedCopyText(selected: string, sourceUrl: string, random?: () => number): string`
  - `isDevtoolsShortcut(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): boolean`
  - `const COPY_JUNK_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789#@!$&%*'`

- [ ] **Step 1: Viết test fail**

```ts
describe('protectedCopyText', () => {
  it('junk dài bằng chữ đã trim, tối đa 40, rồi xuống dòng ghi nguồn', () => {
    const out = protectedCopyText('  Cuốn sách  ', 'https://memaybooks.com/sach/mm-1', () => 0);
    const [junk, source] = out.split('\n');
    expect(junk).toBe('A'.repeat(10));
    expect(source).toBe('Mô tả thuộc Mẹ Mây Books — xem tại https://memaybooks.com/sach/mm-1');
    expect(protectedCopyText('x'.repeat(500), 'u').split('\n')[0].length).toBe(40);
    expect(protectedCopyText('   ', 'u').split('\n')[0].length).toBe(1);
  });
  it('junk chỉ dùng COPY_JUNK_CHARS và không chứa chữ gốc', () => {
    const junk = protectedCopyText('Cuốn sách kể về hành trình', 'u').split('\n')[0];
    expect([...junk].every(c => COPY_JUNK_CHARS.includes(c))).toBe(true);
    expect(junk).not.toContain('sách');
  });
});
describe('isDevtoolsShortcut', () => {
  const k = (o: Partial<KeyboardEvent>) => ({ key: '', code: '', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o });
  it.each([
    k({ key: 'F12', code: 'F12' }),
    k({ ctrlKey: true, shiftKey: true, key: 'I', code: 'KeyI' }),
    k({ ctrlKey: true, shiftKey: true, key: 'J', code: 'KeyJ' }),
    k({ ctrlKey: true, shiftKey: true, key: 'C', code: 'KeyC' }),
    k({ metaKey: true, altKey: true, key: 'ˆ', code: 'KeyI' }),
    k({ metaKey: true, altKey: true, key: '∆', code: 'KeyJ' }),
    k({ metaKey: true, altKey: true, key: 'ç', code: 'KeyC' }),
    k({ metaKey: true, altKey: true, key: 'u', code: 'KeyU' }),
    k({ ctrlKey: true, key: 'u', code: 'KeyU' }),
  ])('chặn %o', e => expect(isDevtoolsShortcut(e)).toBe(true));
  it.each([
    k({ ctrlKey: true, key: 'c', code: 'KeyC' }),
    k({ metaKey: true, key: 'c', code: 'KeyC' }),
    k({ ctrlKey: true, shiftKey: true, key: 'V', code: 'KeyV' }),
    k({ key: 'i', code: 'KeyI' }),
    k({ metaKey: true, key: 'u', code: 'KeyU' }),
  ])('cho qua %o', e => expect(isDevtoolsShortcut(e)).toBe(false));
});
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run (trong `code/frontend`): `npm test -- --include src/app/shared/content-protection/content-protection.spec.ts`
Expected: FAIL — không tìm thấy module `./content-protection`.

- [ ] **Step 3: Cài đặt hai hàm trong `content-protection.ts`**

`protectedCopyText`: độ dài = `Math.min(40, Math.max(1, selected.trim().length))`, mỗi ký tự là
`COPY_JUNK_CHARS[Math.floor(random() * COPY_JUNK_CHARS.length)]`, `random` mặc định `Math.random`.
`isDevtoolsShortcut`: so `code` (không so `key`, trừ `F12`), theo đúng danh sách phím ở Global Constraints.

- [ ] **Step 4: Chạy lại test, xác nhận pass**

Run: lệnh Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add code/frontend/src/app/shared/content-protection
git commit -m "feat(public): add copy obfuscation and devtools shortcut helpers"
```

### Task 2: Directive và gắn vào trang chi tiết sách

**Files:**
- Modify: `code/frontend/src/app/shared/content-protection/content-protection.ts` (thêm directive)
- Modify: `code/frontend/src/app/features/catalogue/book-detail/book-detail.ts` (`hostDirectives`)
- Modify: `code/frontend/src/app/features/catalogue/book-detail/book-detail.html` (thuộc tính đánh dấu, `draggable`)
- Modify: `code/frontend/src/app/features/catalogue/book-detail/book-detail.scss`
- Test: `code/frontend/src/app/features/catalogue/book-detail/book-detail.spec.ts`

**Interfaces:**
- Consumes: `protectedCopyText`, `isDevtoolsShortcut` (Task 1).
- Produces: `@Directive({ selector: '[appContentProtection]' }) export class ContentProtection`
  — không có input; đọc URL nguồn từ `data-source-url` của phần tử `[data-protect-copy]`.

- [ ] **Step 1: Viết test fail trong `book-detail.spec.ts`** (dùng fixture `a` có `description: 'Cuốn sách kể về động vật'` và 1 media; điều hướng như các test sẵn có)

```ts
describe('Content protection', () => {
  it('đổi clipboard khi vùng chọn chạm mô tả, kể cả kéo từ tên sách', async () => { /*
    chọn Range từ h1 tới .description; dispatch ClipboardEvent('copy', {bubbles, cancelable, clipboardData: new DataTransfer()}) trên .description
    expect(ev.defaultPrevented).toBe(true)
    expect(data.getData('text/plain').split('\n')[1]).toBe('Mô tả thuộc Mẹ Mây Books — xem tại ' + origin + '/sach/mm-000001')
    expect(data.getData('text/plain')).not.toContain('động vật') */ });
  it('không đổi khi chỉ chọn tên sách', async () => { /* chọn trong h1, dispatch copy → defaultPrevented false */ });
  it('chặn contextmenu và dragstart trên ảnh, không chặn ngoài ảnh', async () => { /*
    MouseEvent('contextmenu') trên .main-media-stage img → defaultPrevented true
    DragEvent('dragstart') trên img → true; contextmenu trên .description → false
    img.getAttribute('draggable') === 'false' */ });
  it('chặn F12 trên document nhưng không chặn Ctrl+C', async () => { /*
    KeyboardEvent('keydown',{key:'F12',code:'F12',cancelable:true}) → defaultPrevented true
    {key:'c',code:'KeyC',ctrlKey:true} → false */ });
});
```

Nếu jsdom không có `DataTransfer`, tạo `clipboardData` giả `{ setData: vi.fn(), getData }` qua `Object.defineProperty(ev, 'clipboardData', …)`.

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npm test -- --include src/app/features/catalogue/book-detail/book-detail.spec.ts`
Expected: 4 test mới FAIL, các test cũ PASS.

- [ ] **Step 3: Cài đặt directive `ContentProtection`**

- `host: { '(contextmenu)': …, '(dragstart)': …, '(copy)': …, '(document:keydown)': … }`.
- contextmenu/dragstart: `preventDefault()` khi `target.closest('img, [data-protect-image]')`.
- copy: lấy `[data-protect-copy]` trong host; nếu `document.getSelection()?.containsNode(el, true)` thì
  `preventDefault()` và `clipboardData.setData('text/plain', protectedCopyText(sel.toString(), el.dataset['sourceUrl'] ?? ''))`.
- keydown: `isDevtoolsShortcut(e)` → `preventDefault()` + `stopPropagation()`.
- Không cần `isPlatformBrowser`: host listener không chạy trên server.

- [ ] **Step 4: Gắn vào `BookDetail`**

- `book-detail.ts`: thêm `hostDirectives: [ContentProtection]` vào `@Component`.
- `book-detail.html`: `data-protect-image` trên `.main-media-stage`, mỗi `button.thumb`, `.lightbox-viewport`;
  `draggable="false"` trên 3 thẻ `<img>` (ảnh chính, thumbnail, `.lightbox-img`);
  `.description` thêm `data-protect-copy [attr.data-source-url]="origin + '/sach/' + b.slug"`.
- `book-detail.scss`: `[data-protect-image] img { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }`;
  `.main-media-stage::after { content: ''; position: absolute; inset: 0; }` (stage cần `position: relative`
  nếu chưa có; loupe/flyout phải nằm trên lớp phủ bằng `z-index`).

- [ ] **Step 5: Chạy toàn bộ test và build**

Run: `npm test` rồi `npm run build` (trong `code/frontend`).
Expected: toàn bộ test PASS; build 0 lỗi, 0 cảnh báo.

- [ ] **Step 6: Commit**

```bash
git add code/frontend/src/app/shared/content-protection code/frontend/src/app/features/catalogue/book-detail
git commit -m "feat(public): protect book images and description copy on detail page"
```

### Task 3: Browser QA và bàn giao tài liệu

**Files:**
- Modify: `docs/specs/CONTENT_PROTECTION.md` (trạng thái → đã triển khai)
- Modify: `docs/product/DESIGN.md` hoặc `docs/product/CATALOGUE.md` (mục trang chi tiết: ghi hành vi bảo vệ)
- Modify: `docs/PROGRESS.md`, `docs/DEV_LOG.md`, `docs/README.md`
- Create hoặc Modify: mục mới trong `docs/verification/` phù hợp catalogue

- [ ] **Step 1: QA local desktop** (`npm start`, mở một sách có ≥2 ảnh và có mô tả)

Kiểm: chuột phải ảnh chính/thumbnail/lightbox không hiện menu; kéo ảnh không ra được; loupe vẫn chạy;
lightbox mở bằng click/Enter, zoom +/−, wheel, double-click, kéo vẫn đúng; bôi mô tả + Cmd/Ctrl+C rồi dán
ra 2 dòng đúng mẫu; copy tên sách và nút sao chép hỏi mua ra nội dung gốc; F12/Cmd+Option+I không mở DevTools.

- [ ] **Step 2: QA mobile emulation 375×812**

Nhấn giữ ảnh không hiện menu Lưu ảnh (emulation); pinch/kéo trong lightbox vẫn chạy.
Ghi rõ: chưa thay được kiểm trên iPhone/Android thật.

- [ ] **Step 3: Kiểm HTML SSR**

Run: `curl -s http://127.0.0.1:4200/sach/<slug> | grep -c 'class="description"'`
Expected: `1`, và chữ mô tả có trong HTML.

- [ ] **Step 4: Cập nhật tài liệu**

Gộp hành vi vào tài liệu product của trang chi tiết; bằng chứng vào verification; PROGRESS + DEV_LOG
checkpoint `PUBLIC-CONTENT-PROTECT-01`; gỡ link plan khỏi `docs/README.md` và xóa file plan này khi
tiêu chí đã chuyển hết; giữ ≤400 dòng/file.

- [ ] **Step 5: Commit và tích hợp**

```bash
git add docs
git commit -m "docs(public): record book detail content protection"
```

Merge `claude/content-protection` vào `dev` và push `dev` khi owner đồng ý; không đụng `main`.
