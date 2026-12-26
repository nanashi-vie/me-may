# Combo sách (`COMBO-01`)

Quy tắc hiện hành của combo sách. Combo thay **Bộ sưu tập** từ 21/12/2026. Owner duyệt
[spec](../specs/COMBO.md) ngày 19/12/2026. Migration `V56__combos.sql` chỉ thêm bảng/cột. Bằng chứng kiểm
tra ở checkpoint COMBO-01 trong [DEV_LOG](../DEV_LOG.md); các bước deploy ở
[ROLLOUT_CHECKS](../runbooks/ROLLOUT_CHECKS.md#combo-sách-v56-2112).

## 1. Khái niệm

- Combo là một sản phẩm có mã `CB-000001` (sequence `combo_code_seq`, không dùng lại số), tên, mô tả, giá
  riêng, 1–8 ảnh do tiệm tự chụp và danh sách sách thành phần.
- Mỗi thành phần là một **mã MM**, chiếm đúng **1 cuốn**. Một mã MM có thể có trong nhiều combo.
- Combo **không giữ tồn**. Tồn chỉ đổi qua đơn nội bộ (`BookStockService`/`OrderInventory`).
- Mỗi đợt bán bộ là một combo mới. Combo đã bán không được sửa thành phần để dùng lại; muốn bán bộ khác
  thì **Nhân bản**.
- Ngoài phạm vi: ảnh ghép/watermark tự động, mẫu combo, mô tả AI, khách tự chọn sách, giỏ hàng, giữ tồn khi
  khách xem, phiên bản combo, báo cáo doanh thu theo combo.

## 2. Dữ liệu (V56)

| Bảng/cột | Nội dung |
|---|---|
| `combo` | `code` unique, `name` (≤300, không rỗng), `description`, `price_vnd` (`1..999999999999`, NULL được khi Ẩn), `status`, `source_combo_id`, `request_id` (unique theo người tạo), `published_at` (lần xuất bản đầu), `version`, audit thời gian/người tạo |
| `combo_item` | `(combo_id, book_copy_id)` PK, `position` unique trong combo; không cascade |
| `combo_image` | `(combo_id, position 0..7)` PK, `media_id` unique → `hero_banner_upload`; vị trí 0 là ảnh đại diện |
| `combo_topic`, `combo_age_group` | Chủ đề (V49) và độ tuổi; xóa chủ đề thì combo mất chủ đề đó |
| `hero_banner_upload.purpose` | `BANNER` (mặc định) hoặc `COMBO`; ảnh combo dùng chung luồng upload, worker và recipe `hero-v1` của banner |
| `order_items.combo_id` | NULL hoặc combo đã bán dòng đó; chỉ có ở dòng `CATALOG`; có index |

Không lưu số cuốn, tổng giá lẻ, còn/hết hay slug: đều tính khi đọc. Không có xóa cứng combo và không có
Thùng rác combo; combo không dùng nữa thì Lưu trữ.

## 3. Trạng thái và khả dụng

| DB | Nhãn admin | Trang khách | Chuyển được sang |
|---|---|---|---|
| `HIDDEN` | Ẩn (cũng là nháp) | 404 | Xuất bản (validate đầy đủ), Lưu trữ |
| `PUBLISHED` | Xuất bản | 200, kể cả khi hết sách | Ẩn, Lưu trữ |
| `RETIRED` | Lưu trữ | 404 | Ẩn (để sửa rồi xuất bản lại): nút **Chuyển về Ẩn** ở danh sách, **Lưu và chuyển về Ẩn** trong form |

- Không có `DRAFT`. Tạo mới chỉ ở Ẩn hoặc Xuất bản. Mỗi lần chuyển kiểm `version` (409 nếu lệch) và ghi audit.
- **Khả dụng** (`available`) = `PUBLISHED` **và** mọi mã còn bán ≥ 1 (đã trừ phần đơn đang giữ) **và** không mã
  nào ở Thùng rác. Sách thành phần đang Ẩn mà còn tồn vẫn tính là còn.
- Admin thấy lý do hết theo mã: `OUT_OF_STOCK` hoặc `TRASHED` (danh sách hiện "Hết: MM-…").
- **Đã bán**: có ít nhất một `order_items.combo_id` thuộc đơn không Đã hủy, không ở Thùng rác. Đơn Nháp cũng
  tính, vì từ V54 đơn Nháp đã trừ tồn. Khi đã bán, thêm/bớt/đổi thứ tự sách bị chặn `409 combo_items_locked`;
  tên, mô tả, giá, ảnh, chủ đề, độ tuổi và trạng thái vẫn sửa được. Hủy đơn hoặc xóa hết dòng combo thì combo
  hết "Đã bán".

## 4. Quản trị

Quyền theo Catalogue: OWNER ghi; STAFF xem được, mọi lệnh ghi trả 403. Menu "Quản lý sách → Combo sách";
`/admin/bo-suu-tap` chuyển về `/admin/combo`.

### 4.1 Danh sách `/admin/combo`

Cột: ảnh đại diện, mã + tên, số cuốn, giá combo, trạng thái, sách trong combo (Còn đủ / Hết + mã gây hết),
Đã bán, ngày tạo, thao tác (Sửa; Nhân bản, Ẩn/Xuất bản, Lưu trữ trong ⋮). Tìm theo tên hoặc mã CB (bỏ dấu), lọc trạng
thái và lọc còn/hết; mới nhất trước; phân trang theo [quy ước](PAGINATION.md).

### 4.2 Tạo/sửa `/admin/combo/moi`, `/admin/combo/:id`

- Thông tin: tên (bắt buộc), mô tả, chủ đề, độ tuổi. Mã CB do backend cấp khi lưu lần đầu.
- Sách: tìm bằng API tìm sách của đơn nội bộ, gõ đủ mã MM + Enter để thêm (chờ kết quả hiện rồi mới Enter).
  Bỏ, kéo thả hoặc nút ↑/↓ để đổi thứ tự. Hiện tổng số cuốn và tổng giá lẻ tham chiếu. Không chọn được sách ở
  Thùng rác.
- Cảnh báo, không chặn khi lưu Ẩn: mã còn bán 0, mã ở Thùng rác, mã đã có trong combo xuất bản khác mà còn bán
  < số combo xuất bản đang dùng nó + 1 (ví dụ "Chỉ còn 1 cuốn, đang có trong CB-000002").
- Combo đã bán: khối sách khóa, kèm câu "Combo đã có trong đơn. Muốn đổi sách thì Nhân bản."
- Ảnh: 1–8 ảnh JPG/PNG/WebP, tối đa 10 MiB mỗi ảnh, chọn nhiều file; file sai định dạng bị chặn trước khi tải
  và worker từ chối file không phải ảnh (`invalid_image`). Có tiến độ và lỗi từng ảnh, thử lại, kéo thả/↑↓,
  "Đặt làm ảnh đại diện" (đưa lên đầu), Thay ảnh, Xóa. Không ghép ảnh, không watermark, không lấy ảnh sách lẻ.
- Nút: combo mới có hai nút **Lưu (Ẩn)** và **Lưu và xuất bản**; combo đang xuất bản có một nút **Lưu** (giữ
  trạng thái). Lưu là một request gồm thông tin, danh sách sách và danh sách ảnh theo thứ tự. Lỗi xuất bản hiện
  theo từng ô như form sách.
- Chống tạo trùng: mỗi lần mở form có một `requestId`; gửi lại cùng `requestId` sau khi đã lưu trả
  `409 combo_already_saved`, không tạo combo thứ hai.

### 4.3 Giá lẻ tham chiếu và tiết kiệm

- Giá lẻ mỗi cuốn = giá Flash Sale đang hiệu lực nếu có, ngược lại `price_min_vnd`.
- Tổng giá lẻ chỉ có khi **mọi** cuốn có giá. Với khách, cuốn chưa Xuất bản hoặc trong thùng rác tính là không có giá:
  bỏ tổng lẻ và tiết kiệm của combo đó (nếu không, tổng làm lộ giá sách Ẩn). Số của admin không đổi. Tiết kiệm = tổng − giá combo, chỉ hiện khi > 0.
- Admin thấy số tiền và `round(tiết kiệm / tổng × 100, 1)`% (ví dụ "81.236đ (12,5%)"). Khách chỉ thấy số tiền
  ("Mua lẻ từ 649.887 đ · Tiết kiệm 81.236 đ"), không có %.
- Sửa giá sách lẻ không đổi giá combo.

### 4.4 Nhân bản

Nút Nhân bản (danh sách và trang sửa) mở `/admin/combo/moi?nguon=<id>`. Form điền sẵn tên, mô tả, chủ đề, độ
tuổi; **không** điền sách, ảnh, giá; trạng thái mặc định Ẩn; chưa tạo bản ghi nào cho tới khi bấm Lưu. Khung
"Sách của CB-… (tham khảo)" liệt kê sách nguồn kèm còn bán, có nút **Chọn lại sách còn bán** và **Xóa toàn bộ
lựa chọn**. Cảnh báo khi mô tả có số + "cuốn"/"quyển" hoặc chứa tên một sách của combo nguồn. Lưu gửi
`sourceComboId`; combo nguồn không đổi gì.

## 5. Bán combo trong đơn nội bộ

- Hộp **Thêm sách** của đơn có nguồn thứ ba **Combo** (cạnh Sách website | Sách ngoài). Chỉ chọn được combo
  Ẩn hoặc Xuất bản còn đủ sách; combo Lưu trữ hoặc thiếu sách không hiện.
- Chọn combo → hiện các cuốn với đơn giá chia sẵn theo tỉ lệ giá lẻ tham chiếu, làm tròn xuống tới đồng, phần dư
  cộng vào dòng cuối (thiếu giá tham chiếu ở bất kỳ cuốn nào thì chia đều). Tổng mặc định bằng giá combo; sửa
  từng giá và gram được. Lô hàng (chọn bằng `LotPicker`), ngày bán như dòng thường.
- **Thêm vào đơn** gọi `POST /api/v1/admin/orders/{id}/items/combo` và tạo N dòng `CATALOG`, mỗi dòng 1 cuốn,
  `combo_id` = combo. Một transaction, khóa sách theo id tăng dần; thiếu một mã thì `409 stock_conflict`, không
  thêm dòng nào, tồn không đổi. `items` phải đúng tập sách hiện tại của combo, nếu không trả `combo_changed`.
- Dòng combo có chip `CB-…` (mở combo ở tab mới) trong bảng Sách trong đơn; Excel đơn thêm cột cuối
  **Mã combo**, không đổi cột cũ, và Nhập lại không đọc cột này.
- Sửa/xóa từng dòng như dòng thường. Tách đơn mang theo `combo_id`. Không có nút "Đánh dấu đã bán" riêng; doanh
  thu combo sau này tính từ các dòng có `combo_id`.
- Không chặn giá hay trọng lượng lớn trên dòng: một dòng có thể là cả thùng sách.

## 6. Website khách

- Menu desktop và mobile có link **Combo sách** → `/combo-sach` thay cho "Bộ sưu tập ▾".
- `/combo-sach`: chỉ combo khả dụng, mới xuất bản trước, phân trang như `/sach`. Thẻ: ảnh đại diện không cắt
  (`object-fit: contain` trên nền), tên, "N cuốn", giá combo, dòng giá lẻ + tiết kiệm nếu có. Chưa có bộ lọc.
- `/combo-sach/{tên-không-dấu}-cb-000001`: breadcrumb, tên, mã, số cuốn, thư viện ảnh (lightbox riêng: dùng
  file tới 1600 px, Esc đóng và trả focus về ảnh đã bấm), giá, giá lẻ/tiết kiệm, nút **Liên hệ Mẹ Mây** (tin
  Zalo có mã CB, tên, link), mô tả, **Combo bao gồm** (ảnh bìa nhỏ WebP 320, dự phòng JPG, lazy; tên, mã,
  khoảng giá, link sang trang sách nếu sách Xuất bản; sách Ẩn chỉ hiện tên) và **Combo liên quan** (tối đa 6
  combo khả dụng chung ít nhất một chủ đề).
- Combo Xuất bản đã hết vẫn mở được bằng link, không có nhãn hết; Ẩn/Lưu trữ trả 404.
- Trang sách lẻ: khối **Sách này có trong combo** dưới phần thông tin chính, chỉ combo khả dụng chứa đúng mã
  đang xem; lấy từ `combos[]` của `GET /books/{slug}/related`, không thêm request. Không có thì không render.
- Không hiện Còn hàng/Hết hàng (`HOME-STOCK-LABEL-01`), không %. Có đủ chữ `vi` và `en-US` trong `core/i18n`.
- SEO: title/description/`og:image` (ảnh đại diện 1600 WebP), canonical theo slug hiện tại; slug cũ (sau khi đổi
  tên) 301 về slug mới theo mã; JSON-LD `Product` + `Offer` (VND) **không** có `availability`. Sitemap có
  `/combo-sach` và mọi combo Xuất bản.
- `/bo-suu-tap` và `/bo-suu-tap/*` trả 301 về `/combo-sach` ở Worker (`worker-runtime.ts`, bỏ query). Dev server
  `ng serve` dùng redirect của router nên trả 302; kiểm mã 301 trên Workers.

## 7. API

| Method | Path | Ghi chú |
|---|---|---|
| GET | `/api/v1/admin/combos?q&status&stock&page&size` | Page `ComboSummary` (`inStock`, `blockers`, `sold`, `itemCount`) |
| GET | `/api/v1/admin/combos/{id}` | `ComboDetail`: thông tin, `books` (còn bán, publication, `sharedWith`), ảnh, giá tham chiếu |
| POST | `/api/v1/admin/combos` | `{name, description, priceVnd, topicIds, ageGroups, bookCopyIds, mediaIds, status, sourceComboId, requestId}` → 201 |
| PUT | `/api/v1/admin/combos/{id}` | Như POST + `version`, không `sourceComboId`/`requestId`; `status` trống là giữ nguyên; thiếu `bookCopyIds` → 400 (gửi `[]` để bỏ hết sách) |
| PATCH | `/api/v1/admin/combos/{id}/status` | `{version, status}` |
| POST/GET | `/api/v1/admin/combos/uploads[/{id}[/content]]` | Upload ảnh (202 + job), trạng thái, xem trước |
| GET | `/api/v1/admin/combos/books?ids&exclude`, `/picker?q`, `/images/{mediaId}/content` | Sách đang chọn (STAFF không thấy sách trong Thùng rác); picker cho đơn; ảnh đã lưu (OWNER/STAFF) |
| GET | `/api/v1/combos?page`, `/api/v1/combos/{code}`, `/api/v1/combos/{code}/images/{mediaId}/content` | Public; chỉ trường public, ảnh cache `public, max-age=86400, immutable` + ETag |

Id trong JSON là chuỗi số (ví dụ `"comboId": "2"`), như các API admin khác.

### Validation khi xuất bản (backend, sau khi khóa combo)

Tên không rỗng; 2–50 sách không trùng; giá ≥ 1; 1–8 ảnh READY mục đích COMBO; mọi mã còn bán ≥ 1 và không ở
Thùng rác; người dùng OWNER. Sửa combo đang xuất bản thì chỉ sách **mới thêm** phải còn bán, để combo đã hết vẫn
sửa được chữ. Lưu Ẩn chỉ cần tên. Không tin tổng/tiết kiệm/còn bán từ frontend.

## 8. Liên quan tới sách, cache và audit

- Sách vào Thùng rác: không chặn; combo chứa nó thành hết. **Dọn** (purge) sách thuộc bất kỳ combo nào bị chặn
  `book_in_combo`; owner gỡ sách khỏi combo chưa bán hoặc giữ sách. Không tự gỡ sách khỏi combo.
- Mọi thay đổi combo gọi `PublicCacheInvalidation`; thay đổi tồn, xuất bản, giá, Flash Sale, Thùng rác của sách
  cũng làm mới cache danh sách/chi tiết combo.
- Audit: `COMBO_CREATE`, `COMBO_UPDATE`, `COMBO_STATUS`, `COMBO_MEDIA`; dòng đơn combo dùng audit đơn hiện có.

## 9. Bộ sưu tập đã gỡ

- Bảng `collection`, `listing_collection` và dữ liệu cũ **giữ nguyên**, chỉ ngừng đọc/ghi. Riêng purge sách vẫn
  xóa dòng `listing_collection` của sách đó (khóa ngoại). Xóa bảng là việc riêng sau khi owner xác nhận số liệu
  production.
- Không còn trang admin Bộ sưu tập, API `/collections`, kệ trang chủ `COLLECTION:` (key cũ trả 400, dòng ghim cũ
  giữ trong DB), mục sitemap bộ sưu tập hay ô chọn bộ sưu tập trên form sách.
- `collectionIds` trong `BookWrite` vẫn được nhận và kiểm (trùng hoặc > 100 → 400) để hash request giữ ổn định,
  nhưng bị bỏ qua. Chi tiết Excel ở [import](BOOK_IMPORT.md).
