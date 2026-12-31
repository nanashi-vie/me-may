# Ghi chú nhanh ở sidebar admin (`QUICK-NOTES-01`)

Trạng thái: **owner duyệt 22/12/2026**, đã code theo [plan](QUICK_NOTES_PLAN.md) và review 23/12, chờ owner nghiệm thu.

## 1. Mục đích

Dùng khoảng trống dưới `Thùng rác` để giữ việc ngắn hạn trong tầm mắt ở mọi trang admin (ví dụ "@Leo hẹn chuyển khoản
tối nay"), có thể tag một khách, và tự xóa khi hết hạn. Lý do này do agent suy ra, owner không sửa.

**Không làm:** ảnh đại diện khách, thông báo trình duyệt, tag nhân viên, danh sách việc đã xong, ghi chú không có hạn,
tạo ghi chú từ trang hồ sơ khách hoặc đơn.

**Coi là hỏng nếu:** ghi chú làm phiên admin không bao giờ hết hạn; bấm nhầm tick là mất hẳn; sidebar nhảy vị trí
khi đang rê hoặc bấm.

## 2. Owner đã chốt

1. **Mỗi ghi chú là một ô tròn riêng**, không có bước chọn khách. Thay cho nút gom ghi chú chung đã chốt trước đó.
2. Gắn khách bằng cách gõ **`@` ngay trong nội dung**. Ghi chú giữ nguyên chữ `@`, tag hiện **đậm và nghiêng**.
3. Tên trong tag lấy theo quy tắc của chip nguồn ở chi tiết đơn (`TikTok · Leo`).
4. **Vòng viền màu** quanh ô tròn nghĩa là **chưa xem** (kiểu Messenger, owner 23/12, thay chấm đỏ). Chỉ tắt khi **bấm vào**; rê
   lướt để đọc thì vẫn còn. Có tag khách: gradient hồng sang tím. Máy vừa tạo ghi chú cũng thấy vòng.
5. Rê chuột hiện bong bóng tối như Notes của Facebook, không có phông nền phía sau.
6. Trong bong bóng chỉ có **tick** để xóa nhanh, dùng cho cả xong việc lẫn thêm nhầm. Không có X.
7. Tiêu đề **`Ghi chú +`** là một nút liền, bấm chữ hay dấu + đều mở ô viết mới.
8. Có hạn tự xóa, ví dụ 12 tiếng, 1 ngày, 3 ngày.
9. Đồng bộ giữa các máy bằng polling (mục 7).

## 3. Agent đề xuất, owner đã duyệt cùng spec

| Điểm | Đề xuất | Lý do |
|---|---|---|
| Chữ trong tag | `@Leo`, không kèm tên kênh; gợi ý thì hiện đủ `TikTok · Leo` | Câu đọc tự nhiên, vẫn chọn đúng người |
| Khách không có kênh nào | Dùng tên khách: `@Lan Phạm` | Chip nguồn khi đó cũng không có gì để lấy |
| Số tag | Một khách mỗi ghi chú | Một ô tròn ứng với một người |
| Đổi tên khách sau khi tag | Chữ trong ghi chú giữ nguyên, link vẫn đúng hồ sơ theo ID | Ghi chú sống tối đa 7 ngày |
| Ô tròn có tag | Chữ cái đầu của tag, màu theo `customerId % 6` | Cùng khách thì cùng màu |
| Ô tròn không tag | Chữ hoặc số đầu tiên của nội dung, nền xám; không có thì icon ghi chú | Nhìn màu là biết có gắn khách hay không |
| Hạn | 12 tiếng, 1 ngày (mặc định), 3 ngày, 7 ngày | Thông tin lâu dài của khách đã có `customer.note` |
| Tick nhầm | Xóa mềm, `Hoàn tác` trong 5 giây | Cả tiệm chung dữ liệu |
| Gradient | Một màu cố định `#FF85DC` → `#B592FF`, góc 150° (owner 23/12, thay 6 màu) | Lấy mẫu từ hình bên trái của mẫu owner gửi |
| Vòng của ghi chú không tag | Xanh dương trơn | Theo hình bên phải của mẫu owner gửi |
| Gia hạn | Không làm vòng hiện lại | Nội dung không đổi |
| Độ dài, số lượng | 200 ký tự; tối đa 50 ghi chú còn hạn | Danh sách trả một lần, không phân trang |

## 4. Giao diện

```
  Thùng rác                      ╭────────────────────────────╮
                                 │ @Leo hẹn chuyển khoản    ✓ │
  Ghi chú +                      │ tối nay                    │
  ((L)) ((M)) (H)  (S)  (T)      │ còn 9 tiếng                │
  (V)   +3                       ╰────────────────────────────╯
```

- **Bố cục:** ô tròn 34px (bằng avatar tài khoản), cách nhau 8px, 5 ô một hàng ở sidebar 240px. Tối đa 2 hàng; dư thì ô
  cuối thành `+N`, bấm mở danh sách phần còn lại, có vòng xanh dương nếu trong đó có ghi chú chưa xem. Không đo chiều cao màn
  hình; sidebar vốn cuộn được khi thấp. Chưa có ghi chú thì chỉ hiện `Ghi chú +`.
- **Vòng chưa xem:** dày 2,5px ngoài mép ô, khe trắng 2px lấy vào trong ô nên hai vòng cạnh nhau không chạm. Trong danh
  sách, ghi chú chưa xem có chấm cùng màu với vòng của nó.
- **Thứ tự:** hai nhóm theo màu vòng (owner 23/12): có tag khách trước, không tag sau. Trong mỗi nhóm chưa xem trước,
  rồi `contentUpdatedAt` giảm dần. Chỉ sắp lại khi có dữ liệu mới và không có bong bóng
  hay hộp viết nào đang mở, để ô không chạy khỏi con trỏ. Trong lúc đó ghi chú bị máy khác tick để lại chỗ trống,
  ghi chú mới vào cuối hoặc vào `+N`; đóng ra mới dồn lại.
- **Bong bóng khi rê:** nền `#1F2328`, chữ trắng, có hai chấm đuôi nối vào ô tròn. Gồm nội dung (giữ xuống dòng, tag đậm
  nghiêng), `còn 9 tiếng` và nút tick xanh lá. Chờ 180ms trước khi đóng, như menu con hiện có, để di chuột vào bấm tick kịp.
- **Khi bấm:** bong bóng giữ mở, vòng của ghi chú đó tắt, có thêm `Sửa` và `Gia hạn`. Có tag thì tag thành link mở hồ
  sơ khách. Đóng bằng Esc (trả focus về ô), bấm ra ngoài hoặc chuyển trang. Máy khác sửa ghi chú đang mở kiểu này thì chữ
  mới hiện ngay và vòng không sáng lại.
- **Vị trí DOM:** bong bóng nằm ngay sau dãy ô tròn, `position: fixed` nên `overflow` của sidebar không cắt, thứ tự Tab tự
  nhiên. Sidebar `sticky` tạo stacking context, nên `.admin-sidebar` cần `z-index: 40` cả khi mở để nội dung trang không
  che. Tính tọa độ bằng `getBoundingClientRect()`, ghim trong viewport, đóng khi sidebar cuộn.
- **Sidebar thu gọn (72px):** một icon Ghi chú có chấm xanh dương nếu còn ghi chú chưa xem; bấm mở flyout bên phải gồm `Ghi chú +` và toàn bộ
  ghi chú. Dùng lại cơ chế flyout của `admin-rail.scss`.
- **≤768px hoặc không có hover:** chạm tương đương bấm.
- **Bàn phím:** mọi ô focus được, Enter mở và chuyển focus vào bong bóng; nhãn đọc nội dung, thời gian còn lại và
  "chưa xem", không chỉ dựa vào màu. Tôn trọng `prefers-reduced-motion`.
- **Quyền:** OWNER đọc và ghi. STAFF chỉ đọc, ẩn `+`, tick, Sửa, Gia hạn.

### 4.1 Hộp viết và tag `@`

```
 Nội dung                                    18/200
 ┌────────────────────────────────────────────────┐
 │ @le|                                           │
 └────────────────────────────────────────────────┘
 ┌────────────────────────────────────────────────┐
 │ Phạm Lan      [TikTok · Leo]        KH-000012  │ ← đang chọn
 │ Lê Minh       [Zalo · Minh Lê]      KH-000034  │
 └────────────────────────────────────────────────┘
 Tự xóa sau  (12 tiếng) (•1 ngày) (3 ngày) (7 ngày)
```

- `<dialog>` native theo mẫu admin, chỉ có nội dung và hạn. Khi sửa, hạn mặc định là `Giữ hạn hiện tại`; `Gia hạn` mở cùng
  hộp với focus ở phần hạn. Lỗi lưu giữ nguyên chữ đã gõ.
- **Esc** khi đã đổi chữ thì hỏi trước khi bỏ; chưa đổi thì đóng luôn. × và `Hủy` đóng ngay. Chrome tự đóng hộp ở lần Esc
  thứ hai mà không hỏi trang, nên khi chữ chưa lưu hoặc đang lưu thì hộp tự mở lại.
- **Phiên hết đúng lúc Lưu** (401): hộp ở lại với chữ đang gõ, có link đăng nhập ở tab mới. Quay lại tab này thì đọc lại
  người dùng, rồi bấm Lưu tiếp. Chữ không được ghi xuống trình duyệt, nên tải lại trang vẫn mất.
- **Máy khác vừa sửa** (409): tải bản mới nhất và hiện chữ của máy kia trong hộp, chọn `Dùng bản đó` hoặc `Lưu đè`. Máy kia
  chỉ đổi hạn, hoặc hai máy viết giống nhau, thì lưu luôn. Không tải được bản mới thì không cho ghi đè.
- **Mở gợi ý** khi `@` ở đầu nội dung hoặc sau khoảng trắng và đã gõ ít nhất 1 ký tự. Từ khóa là đoạn từ `@` tới con trỏ,
  cho phép dấu cách, tối đa 30 ký tự, không qua xuống dòng.
- **Tìm** bằng `GET /customers?q=…&status=ACTIVE&page=0&size=6` có sẵn, debounce 300ms, hủy response cũ. Gửi từ khóa đã bỏ
  `@`, vì API chỉ tự bỏ `@` khi so tên kênh, không bỏ khi so tên khách. API này phân biệt dấu tiếng Việt, giữ nguyên, nhưng
  so ở dạng Unicode NFC nên tên cũ lưu dấu tách rời vẫn tìm ra. Khách lưu từ 23/12 luôn ở dạng NFC.
- **Quy tắc tên** giống `OrderRepository.CHANNEL`: TikTok → Threads → Zalo → Facebook → Instagram, lấy kênh đầu tiên không
  rỗng, bỏ `@` ở đầu; không có kênh thì dùng `fullName`. `CustomerSummary` đã trả đủ năm kênh nên tính ở client. Chip gợi
  ý dùng chung `app-channel-chip` với chi tiết đơn (màu theo mạng, owner 31/12).
- **Chọn** bằng chuột, hoặc ↑/↓ rồi Enter/Tab: thay `@le` bằng `@Leo ` và nhớ `customerId`. Esc chỉ đóng gợi ý, không đóng hộp.
- **Bỏ tag** bằng cách sửa hoặc xóa chữ `@Leo`: khi nội dung không còn đúng chuỗi đó thì liên kết tự bỏ. Đã có tag thì `@`
  tiếp theo không mở gợi ý. Gõ `@abc` mà không chọn thì chỉ là chữ thường. `@Leona`, `@leo.shop`, `@Leo-2` là tên khác;
  `@Leo.` ở cuối câu vẫn là Leo.
- **Enter** lưu, **Shift+Enter** xuống dòng. Bỏ qua Enter khi đang ghép chữ (`event.isComposing`, hoặc `keyCode` 229 trên
  Safari), và khi gợi ý còn đang tải để không lưu mất tag.
- **Ô nhập là `<textarea>` thường**, nên lúc gõ tag chưa đậm nghiêng; dưới ô có dòng `Gắn với Phạm Lan · KH-000012` để xác
  nhận. Định dạng hiện ở bong bóng. Không dùng `contenteditable` vì dễ lỗi con trỏ và bộ gõ.

## 5. Dữ liệu — migration `V57__quick_notes.sql` (chỉ thêm)

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | BIGINT IDENTITY PK | |
| `note_text` | VARCHAR(200) NOT NULL | Chữ thuần, gồm cả `@Leo`; CHECK không rỗng sau `btrim` |
| `customer_id` | BIGINT NULL, FK `customer` `ON DELETE SET NULL` | NULL là không tag. Dọn khách khỏi Thùng rác không vướng FK, ghi chú vẫn còn chữ |
| `mention_label` | VARCHAR(150) NULL | `Leo`, không có `@`; để biết đoạn nào cần đậm nghiêng, vì tên có thể chứa dấu cách |
| `expires_at` | TIMESTAMPTZ NOT NULL | Server tính bằng `Clock`, client không gửi mốc giờ |
| `done_at` | TIMESTAMPTZ NULL | Đặt khi tick, xóa khi hoàn tác |
| `content_updated_at` | TIMESTAMPTZ NOT NULL | Chỉ đổi khi sửa nội dung hoặc tag; nguồn của vòng chưa xem |
| `version` | BIGINT NOT NULL DEFAULT 0 | Optimistic lock |
| `created_by`, `created_at`, `updated_at` | như `customer` | |

Index: `(expires_at) WHERE done_at IS NULL` và `(customer_id)`.

**Render an toàn:** tách `note_text` tại lần xuất hiện đầu tiên của `"@" + mention_label` thành ba phần và bind bằng Angular
interpolation, phần giữa bọc `<strong><em>`. Không dùng `innerHTML`, không lưu HTML hay markdown.

**Hết hạn có hiệu lực ngay ở truy vấn đọc** (`expires_at > now AND done_at IS NULL`), không phụ thuộc job. Job
`@Scheduled` 10 phút một lần xóa hẳn dòng đã hết hạn hoặc `done_at` quá 10 phút. Không vào Thùng rác.

**Không ghi `audit_event`.** `AuditService.record` gọi `publicCache.changed()`, nên mỗi lần tick sẽ làm mới cache
trang khách một cách vô ích; ghi chú lại ngắn hạn và cả tiệm dùng chung một tài khoản. Không log nội dung ghi chú.

## 6. API — `/api/v1/admin/quick-notes`

`SecurityConfiguration` hiện đã cho GET admin với OWNER/STAFF và ghi với OWNER, không cần thêm rule. Service vẫn
kiểm lại OWNER trong transaction như `CustomerService`.

| Method | Path | Body | Trả về |
|---|---|---|---|
| GET | `/` | | `{serverTime, items: Note[]}`, `Cache-Control: no-store` |
| POST | `/` | `{text, mention?, ttlHours}` | 201 `Note` |
| PUT | `/{id}` | `{version, text, mention?, ttlHours?}` | `Note`; bỏ `ttlHours` là giữ hạn cũ, có thì tính lại từ bây giờ |
| PATCH | `/{id}/done` | `{version, done}` | `Note`; `done: false` là hoàn tác |

`mention` khi ghi = `{customerId, label}`; bỏ trống là không tag.
`Note` = `{id, text, mention: {customerId: string | null, label} | null, expiresAt, contentUpdatedAt, version}`.
`customerId` trả null khi khách đã xóa hoặc đang ở Thùng rác: tag vẫn đậm nghiêng nhưng không có link.

- `ttlHours` chỉ nhận 12, 24, 72, 168; sai trả 400 `validation_error` theo field.
- `text` phải chứa `"@" + label`, `customerId` phải tồn tại và không ở Thùng rác; sai trả 400 field `mention`. Khi PUT giữ
  nguyên tag cũ (cùng `label`, `customerId` như cũ hoặc null) thì không kiểm lại khách, để vẫn sửa được chữ sau khi khách bị xóa.
- Lệch version: 409 `version_conflict`. Client tải lại và hỏi như mục 4.1.
- Đã hết hạn hoặc đã dọn: 404. Riêng tick gặp 404 thì client coi như xong, vì máy khác đã tick trước.
- PUT trên ghi chú đã tick: 404. Quá 50 ghi chú còn hạn: 409 `quick_note_limit`, tính cả khi hoàn tác. Tạo và hoàn tác lấy
  `pg_advisory_xact_lock` trước khi đếm, nên hai máy lưu cùng lúc không vượt được mốc.

## 7. Đồng bộ và vòng chưa xem

**Polling.** Một service ở `admin-layout` gọi GET khi mở admin, sau đó mỗi 60 giây nếu đủ cả hai điều kiện:

- `document.visibilityState === 'visible'`;
- có `pointerdown`, `keydown` hoặc `wheel` trong 10 phút gần nhất.

Khi tab hiện lại, hoặc có thao tác đầu tiên sau lúc nghỉ, gọi ngay một lần nếu lần trước đã quá 10 giây. Chỉ quay lại tab
thì không tính là thao tác, nên không mở thêm 10 phút. Điều kiện
thao tác là bắt buộc: `server.servlet.session.timeout` là 60 phút trượt, mỗi request đều gia hạn, nên polling vô điều
kiện sẽ giữ phiên admin mãi. Với quy tắc này phiên hết sau tối đa khoảng 70 phút tính từ thao tác cuối.

- Không chồng request; hủy timer và listener khi layout bị hủy. Bỏ response đọc nếu có lệnh ghi bắt đầu sau nó.
- Lỗi mạng: giữ dữ liệu cũ, thử lại ở nhịp sau, không báo riêng vì đã có banner máy chủ không phản hồi.
- 401: dừng polling cho tới khi `AuthService.user()` có lại hoặc tab hiện lại, và gỡ ghi chú khỏi màn hình (có thể chứa tên
  khách) trừ khi hộp soạn đang mở. Lần đọc nền đi qua `AdminHttp.background`,
  không gọi `invalidateSession()`, vì hàm đó xóa trắng form đang gõ ở trang khác. Request do người dùng bấm vẫn kết
  thúc phiên như cũ.
- `còn X tiếng` tính theo chênh lệch với `serverTime`, trừ hao 1 phút để ghi chú 12 tiếng vừa tạo không đọc là 13; làm tròn
  lên thành 24 tiếng thì đọc `1 ngày`; ghi chú quá hạn tự ẩn ở client giữa hai nhịp.

**Chưa xem theo từng trình duyệt.** `localStorage['memay.admin-quick-notes.v1']` lưu `{[noteId]: contentUpdatedAt}`
đã xem. Ghi chú là chưa xem khi giá trị lưu khác giá trị server. Máy vừa sửa hoặc hoàn tác tự ghi là đã xem; máy vừa tạo thì không (owner 23/12). Mỗi lần tải
xong bỏ các ID không còn. Storage bị chặn thì giữ trong bộ nhớ tab, không lỗi.

**Tick.** Ẩn ngay trên máy (optimistic) rồi gửi `done: true`; lỗi thì hiện lại và báo. `Toast` dùng chung hiện chỉ có
chữ, cần thêm một nút hành động tùy chọn (`Hoàn tác`) mà không đổi các chỗ đang dùng; toast vẫn đóng sau 5 giây.
Tick nhiều ghi chú liên tiếp thì thông báo xếp chồng (owner 23/12), mỗi cái kèm 40 ký tự đầu để biết `Hoàn tác` nào của
ghi chú nào.

## 8. Cách làm đã xét

| Hướng | Đánh đổi | Kết quả |
|---|---|---|
| **1. Polling 60 giây** | Trễ tối đa khoảng 1 phút; HTTP thuần, không thêm hạ tầng | **Owner chọn** |
| 2. SSE/WebSocket | Trễ 1–2 giây; phải lo giữ kết nối qua proxy, reconnect và phiên hết hạn | Loại: độ trễ thấp không đáng công |
| 3. Chỉ GET khi mở hoặc chuyển trang | Ít code nhất; ngồi yên thì không thấy ghi chú mới | Loại: báo chưa xem đến muộn |

Gắn khách:

| Hướng | Đánh đổi | Kết quả |
|---|---|---|
| **1. `@` trong nội dung** | Không thêm bước; phải làm autocomplete trong textarea | **Owner chọn** |
| 2. Ô chọn khách riêng | Ít code hơn; thêm một bước cho mỗi ghi chú | Loại theo góp ý owner |
| 3. Không liên kết khách | Đơn giản nhất; không mở được hồ sơ từ ghi chú | Loại |

## 9. Nghiệm thu

1. Tạo ghi chú có và không có tag; đúng ô tròn, bong bóng, `+N` ở sidebar mở, thu gọn và 375px.
2. Rê lướt không tắt chấm; bấm thì tắt và vẫn tắt sau tải lại. Máy tạo không có chấm; trình duyệt thứ hai có chấm trong
   60 giây. Sửa chữ làm chấm sáng lại, gia hạn thì không.
3. Tick ẩn ngay; Hoàn tác trả lại đúng nội dung và hạn; hai máy cùng tick không báo lỗi.
4. Hết hạn thì GET không trả dù job chưa chạy; job xóa hẳn; không xuất hiện trong Thùng rác.
5. Xóa hẳn khách từ Thùng rác và job dọn khách chạy được khi khách có ghi chú; ghi chú còn chữ, mất link.
6. Sau 10 phút không thao tác không còn request nào; thao tác lại thì gọi ngay. Test bằng đồng hồ giả.
7. STAFF ghi trả 403, chưa đăng nhập 401, thiếu CSRF 403; version cũ 409; các giới hạn ở mục 6.
8. Tạo, sửa, tick không gọi `PublicCacheInvalidation`.
9. Dùng được bằng bàn phím; các hành vi sidebar hiện có không hồi quy.
10. Tag đúng tên cho từng kênh, khách nhiều kênh, không có kênh và tên có dấu cách; giữ `@`, đậm nghiêng; bấm tag mở đúng
    hồ sơ. Sửa chữ trong tag thì bỏ liên kết. Nội dung có HTML hiện thành chữ thường.
11. Gõ tiếng Việt Telex trên macOS thật: `@`, chọn gợi ý, Enter và Shift+Enter không mất chữ hoặc lưu sớm.

**Phát hành:** deploy backend (V57) trước frontend. Rollback chỉ cần lùi ứng dụng, bảng mới để lại không ảnh hưởng.

## 10. Để người làm plan quyết

Tên class/component, cách chia file, sáu màu ô tròn (đủ tương phản 4,5:1), icon dự phòng, chữ thông báo cụ thể. Theo pattern
JDBC và signal đang có, không thêm dependency.
