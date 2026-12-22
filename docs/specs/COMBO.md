# Spec `COMBO-01`: Combo sách thay Bộ sưu tập

Trạng thái: **Owner duyệt 19/12/2026; chi tiết kỹ thuật chỉnh khi viết [plan](COMBO_PLAN.md), xem mục 11** · Nguồn: spec "Combo sách" v1.0 owner gửi
18/12/2026 · Branch dự kiến: `claude/combo` từ `dev` · Migration dự kiến: `V56__combos.sql` (chỉ thêm).

Bản này giữ mục tiêu và phạm vi của spec gốc, chỉnh những chỗ spec gốc giả định khác code hiện tại.
Mục 2 liệt kê từng điểm đã đổi và lý do. Mọi điểm đánh dấu **[agent]** là lựa chọn của agent, owner sửa được.

## 1. Mục đích

Thay **Bộ sưu tập** (nhóm sách biên tập, không có giá riêng) bằng **Combo sách**: một sản phẩm có mã `CB-…`,
tên, mô tả, giá riêng, ảnh do chủ tiệm tự chụp và danh sách sách thành phần. Mỗi đợt bán bộ là một combo mới.
Combo đã bán không bị sửa lại để dùng cho đợt sau; muốn bán bộ khác thì **Nhân bản**.

- **Mục tiêu:** tạo/sửa/ẩn/xuất bản/lưu trữ combo; nhân bản nhanh; trang danh sách và chi tiết combo cho khách;
  trang sách lẻ gợi ý combo chứa nó; bán combo qua đơn nội bộ hiện có, tồn sách thành phần trừ đúng một lần.
- **Không làm:** ảnh ghép/watermark tự động, mẫu combo, mô tả AI, khách tự chọn sách, giỏ hàng/checkout,
  giữ tồn khi khách xem, phiên bản combo, báo cáo doanh thu theo combo.
- **Thất bại nếu:** bán combo làm tồn một mã MM bị trừ hai lần hoặc không bị trừ; combo đã nằm trong đơn bị đổi
  sách thành phần; combo hết lại được gợi ý trên trang sách; trang khách hiện nhãn Còn/Hết hàng trái quyết định
  10/12; gỡ Bộ sưu tập làm hỏng CRUD sách, import Excel, trang chủ, sitemap hoặc link `/bo-suu-tap/…` cũ.

## 2. Điều chỉnh so với spec gốc

| # | Spec gốc | Code hiện tại | Bản này |
|---|---|---|---|
| 1 | Thành phần là "bản sách vật lý" `book_copy` | `book_copy` là **mã MM có tồn gộp** (`S = SUM(book_variant.stock)`, có thể >1) | Thành phần là mã MM, mỗi mã **1 cuốn** trong combo |
| 2 | Cấm một bản sách nằm trong hai combo đang bán | Với tồn gộp, mã còn 3 cuốn đủ cho 3 combo | **Cho phép** dùng chung; admin được **cảnh báo** khi tồn mã < số combo xuất bản đang dùng nó |
| 3 | Nút "Đánh dấu đã bán", cột `sold_at`, bảng giao dịch riêng | Đơn nội bộ đã ghi bán, trừ tồn ngay khi thêm vào đơn Nháp (V54), có hủy/hoàn/khôi phục | **Bán combo = thêm combo vào đơn**; bỏ nút riêng, `sold_at`, bảng giao dịch |
| 4 | `title_snapshot`, `price_snapshot` trên `combo_items` | `order_items` đã snapshot mã/tên/giá/gram từng cuốn | Bỏ snapshot ở combo; lịch sử giá nằm ở dòng đơn |
| 5 | Trạng thái HIDDEN/PUBLISHED/ARCHIVED, ARCHIVED = Lưu trữ | Sách dùng PUBLISHED/ARCHIVED, ở sách **ARCHIVED = Ẩn** | Giá trị DB `HIDDEN`/`PUBLISHED`/`RETIRED` để không lẫn nghĩa ARCHIVED (mục 4.3) |
| 6 | Trang khách hiện Còn hàng/Hết hàng | `HOME-STOCK-LABEL-01` (10/12): mọi trang khách **không** báo còn/hết, nút luôn Liên hệ | Không hiện nhãn; danh sách và gợi ý chỉ gồm combo còn đủ sách (mục 6) |
| 7 | "Tổng giá lẻ" một con số, hiện % tiết kiệm | Giá sách là **khoảng giá từ–đến**, có thể có Flash Sale; Flash Sale không hiện % công khai | Giá lẻ tham chiếu = giá thấp nhất đang hiển thị mỗi cuốn; khách thấy số tiền tiết kiệm, không % (mục 5.3) |
| 8 | Slug lưu DB, unique, URL `/combo-sach/{slug}-{id}` | `BOOK-URL-01`: slug **tính khi đọc** = tên không dấu + mã, URL cũ 301 | `/combo-sach/{tên-không-dấu}-cb-000001`, không lưu slug |
| 9 | Không lộ "hai ảnh nội bộ ẩn" của sách | Từ V24 không còn ảnh nội bộ; mọi ảnh ACTIVE đi theo xuất bản sách | Bỏ ràng buộc này; mục "Combo bao gồm" chỉ dùng ảnh bìa public |
| 10 | `combo_images.storage_key`, `is_cover` | Ảnh LOCAL đi qua `image_asset`/generation/job; banner trang chủ đã có mẫu ảnh không thuộc sách (V33) | `combo_image` trỏ `media_id` theo mẫu banner; ảnh đầu tiên là ảnh đại diện |
| 11 | Chủ đề/độ tuổi/tag "nếu hệ thống hỗ trợ" | Có `topic` (V49) và `age_group`; không có tag | Dùng lại chủ đề và độ tuổi; bỏ tag |
| 12 | `GET …/duplicate-data` | Frontend đã đọc được chi tiết combo | Nhân bản thuần frontend từ `GET /admin/combos/{id}`, không thêm endpoint |
| 13 | `/api/admin/...`, `/api/public/...` | Prefix `/api/v1/admin/…` và `/api/v1/…` | Theo prefix hiện có |
| 14 | Migration "thay thế Bộ sưu tập" chung chung | Collection có ở 9 chỗ (mục 8) gồm cột `bo_suu_tap` của Excel V5 25 cột | Liệt kê từng chỗ; giữ bảng cũ, không đổi số cột Excel |

## 3. Cách làm

| Cách | Đánh đổi | Kết luận |
|---|---|---|
| A. Combo không giữ tồn; khả dụng khi mọi mã còn bán ≥1; bán qua đơn nội bộ | Dùng lại toàn bộ luồng tồn/đơn; hai combo dùng chung mã còn 1 cuốn cùng hiện cho tới khi một cái vào đơn | **Chọn** |
| B. Xuất bản combo là giữ 1 cuốn mỗi mã | Combo luôn đủ bộ, nhưng cuốn đó không bán lẻ được; ẩn/lưu trữ phải nhả tồn; thêm một loại reservation | Loại: thêm luồng tồn thứ hai |
| C. Theo spec gốc: cấm dùng chung, nút Đánh dấu đã bán riêng | Trùng luồng trừ tồn của đơn; không khớp tồn gộp | Loại |

Đổi `collection` thành combo (cùng bảng) cũng bị loại: collection không có giá, ảnh, mã, và gắn ở mức listing
với số sách tùy ý; ngữ nghĩa khác hẳn, chuyển dữ liệu không có giá trị.

## 4. Dữ liệu (`V56__combos.sql`, chỉ thêm)

### 4.1 Bảng

```
combo_code_seq                         -- mã CB-000001, không tái dùng (giống book_code_seq)
combo(
  id BIGINT identity PK, code VARCHAR(16) UNIQUE NOT NULL,
  name VARCHAR(300) NOT NULL CHECK(length(btrim(name))>0),
  description TEXT NULL,
  price_vnd BIGINT NULL CHECK(price_vnd BETWEEN 1 AND 999999999999),   -- NULL được khi HIDDEN
  status VARCHAR(16) NOT NULL CHECK(status IN ('HIDDEN','PUBLISHED','RETIRED')),
  source_combo_id BIGINT NULL REFERENCES combo(id),
  request_id UUID NOT NULL, UNIQUE(created_by, request_id),   -- chống tạo trùng khi gửi lại
  published_at TIMESTAMPTZ NULL,       -- lần xuất bản đầu, để biết combo "từng công khai"
  version BIGINT NOT NULL DEFAULT 0, created_by BIGINT NOT NULL REFERENCES admin_user(id),
  created_at, updated_at TIMESTAMPTZ NOT NULL)
combo_item(combo_id FK combo, book_copy_id FK book_copy, position INT >=0,
  PRIMARY KEY(combo_id, book_copy_id), UNIQUE(combo_id, position))
combo_image(combo_id FK combo, position INT 0..7, media_id UUID UNIQUE REFERENCES hero_banner_upload(media_id),
  PRIMARY KEY(combo_id, position))
hero_banner_upload.purpose VARCHAR(16) NOT NULL DEFAULT 'BANNER' CHECK in ('BANNER','COMBO')   -- dùng chung luồng ảnh
combo_topic(combo_id, topic_id)  PK cặp; combo_age_group(combo_id, age_group code) PK cặp
order_items.combo_id BIGINT NULL REFERENCES combo(id)    -- index; chỉ khác NULL khi source_type='CATALOG'
```

- Không lưu số cuốn, tổng giá lẻ, còn/hết hay slug: đều tính khi đọc.
- `combo_item` không cascade: xóa combo hoặc sách phải đi qua service (mục 7.4).
- Không xóa cứng combo trong MVP (không có Thùng rác combo); combo không dùng thì Lưu trữ.

### 4.2 Khả dụng (tính khi đọc)

`available = status='PUBLISHED'` **và** mọi thành phần có `stock ≥ 1` (còn bán `S`, đã trừ phần giữ cho đơn)
**và** sách không ở Thùng rác. Không cần sách thành phần đang PUBLISHED: sách Ẩn còn tồn vẫn thuộc kho website
(giống đơn nội bộ). Kho livestream không có trong hệ thống nên không bao giờ được tính.

Lý do hết hàng cho admin: danh sách mã `{code, title, reason}` với `reason` ∈ `OUT_OF_STOCK`, `TRASHED`.

### 4.3 Trạng thái

| Giá trị | Nhãn admin | Public | Chuyển |
|---|---|---|---|
| `HIDDEN` | Ẩn (cũng là nháp) | 404 | → PUBLISHED (validate đầy đủ), → RETIRED |
| `PUBLISHED` | Xuất bản | Trang 200 kể cả khi hết | → HIDDEN, → RETIRED |
| `RETIRED` | Lưu trữ | 404 | → HIDDEN (để sửa rồi xuất bản lại) |

Không thêm `DRAFT`. Mỗi lần chuyển ghi audit, kiểm `version` (409 nếu lệch).

### 4.4 "Đã bán" và khóa thành phần

Combo **đã bán** khi có ít nhất một `order_items.combo_id = combo.id` thuộc đơn không ở trạng thái Đã hủy và
không trong Thùng rác. Khi đã bán: chặn thêm/bớt/đổi thứ tự sách thành phần (`409 combo_items_locked`);
vẫn sửa được tên, mô tả, giá, ảnh, chủ đề, độ tuổi, trạng thái. Đổi giá không ảnh hưởng đơn đã có vì dòng đơn
giữ giá riêng. **[agent]** Đơn Nháp cũng tính là đã bán, vì từ V54 đơn Nháp đã trừ tồn.

## 5. Quản trị

Quyền theo Catalogue: OWNER ghi; STAFF chỉ xem, mọi lệnh ghi 403. Desktop-first, dùng lại form/toast/phân trang/
dialog có sẵn, cảnh báo rời trang khi chưa lưu.

### 5.1 Danh sách `/admin/combo`

Thay `/admin/bo-suu-tap` (route cũ 301 sang đây; mục menu đổi thành "Combo sách"). Cột: ảnh đại diện, mã, tên,
số cuốn, giá combo, trạng thái, tồn (Còn đủ / Hết + mã gây hết), Đã bán (có/không), ngày tạo, thao tác
(Sửa, Nhân bản, Ẩn/Xuất bản, Lưu trữ). Tìm theo tên/mã CB (bỏ dấu); lọc trạng thái, lọc tồn; mới nhất trước;
phân trang theo [quy ước](../product/PAGINATION.md).

### 5.2 Tạo/sửa `/admin/combo/moi`, `/admin/combo/:id`

- **Thông tin:** tên (bắt buộc), mô tả chung, chủ đề (nhiều), độ tuổi (nhiều). Mã do backend sinh khi lưu lần đầu.
- **Sách thành phần:** tìm theo mã MM/tên bằng API tìm sách của đơn nội bộ (bìa, mã, tên, khoảng giá/sale,
  còn bán, Ẩn/Xuất bản), không chọn sách trong Thùng rác. Gõ đủ mã + Enter chọn luôn (như hộp Thêm sách vào đơn).
  Chọn nhiều, xóa, kéo thả thứ tự; hiện tổng số cuốn và tổng giá lẻ tham chiếu.
  Cảnh báo (không chặn khi lưu Ẩn): mã còn bán 0, mã trong Thùng rác, mã đã có trong combo xuất bản khác mà
  còn bán < (số combo xuất bản khác đang dùng nó + 1) (kèm mã CB các combo đó).
- **Giá:** nhập tay, số nguyên VND. Hiện tổng giá lẻ tham chiếu, số tiền và % tiết kiệm (admin thấy %).
  Sửa giá sách lẻ không đổi giá combo.
- **Ảnh:** 1–8 ảnh JPG/PNG/WebP, chọn nhiều file, xem trước, tiến độ và lỗi từng ảnh, kéo thả thứ tự,
  "Đặt làm ảnh đại diện" = đưa lên vị trí đầu, xóa/thay. Upload LOCAL qua worker như banner trang chủ; không
  ghép ảnh, không watermark, không lấy ảnh sách lẻ.
- **Nút:** hai nút rộng 5:5 **Lưu (Ẩn)** và **Lưu và xuất bản**. Với combo đang xuất bản, nút trái là
  **Lưu** (giữ trạng thái). Lưu là một request: thông tin + danh sách sách + danh sách ảnh theo thứ tự.

### 5.3 Giá lẻ tham chiếu và tiết kiệm

Giá lẻ mỗi cuốn = giá sale Flash Sale đang hiệu lực nếu có, ngược lại `price_min_vnd`. Tổng giá lẻ chỉ có khi
**mọi** cuốn có giá. Tiết kiệm = tổng − giá combo, chỉ hiện khi > 0. Admin thấy `round(tiết kiệm/tổng×100, 1)`%;
khách chỉ thấy số tiền ("Mua lẻ từ 400.000đ · Tiết kiệm 50.000đ"), không % (theo cách Flash Sale đang làm).
**[agent]** Dùng giá thấp nhất để không bao giờ phóng đại mức tiết kiệm.

### 5.4 Nhân bản

Nút **Nhân bản** ở danh sách và trang sửa mở `/admin/combo/moi?nguon=<id>`. Frontend đọc combo nguồn và điền
sẵn tên, mô tả, chủ đề, độ tuổi; **không** điền sách, ảnh, giá; trạng thái mặc định Ẩn; chưa tạo bản ghi nào.
Khung "Sách của CB-… (tham khảo)" liệt kê sách nguồn kèm còn bán; nút **Chọn lại sách còn bán** thêm các mã
còn bán ≥1 vào danh sách mới; nút **Xóa toàn bộ lựa chọn**. Cảnh báo khi mô tả có số + "cuốn"/"quyển" hoặc
chứa tên một sách của combo nguồn. Lưu gửi `sourceComboId`; backend kiểm combo nguồn tồn tại. Hủy không để lại gì.

### 5.5 Bán combo trong đơn nội bộ

Hộp **Thêm sách** của đơn có nút nguồn thứ ba **Combo** (cạnh Sách website | Sách ngoài). Chọn combo theo mã/tên
(chỉ combo PUBLISHED hoặc HIDDEN, có đủ sách; RETIRED không chọn được) → hiện các cuốn với đơn giá chia sẵn,
admin sửa từng giá được → **Thêm vào đơn** tạo N dòng `CATALOG`, mỗi dòng 1 cuốn, `combo_id` = combo.

- Chia giá **[agent]**: theo tỉ lệ giá lẻ tham chiếu, làm tròn xuống tới đồng, phần dư cộng vào dòng cuối; thiếu
  giá tham chiếu ở bất kỳ cuốn nào thì chia đều. Tổng các dòng mặc định bằng giá combo.
- Trừ tồn theo đúng luồng đơn hiện có (V54): một transaction, khóa theo `book_copy` id tăng dần; thiếu một mã
  thì 409 `stock_conflict` và không thêm dòng nào. Lô hàng, ngày bán, gram như dòng thường.
- Dòng thuộc combo hiện chip `CB-…` trong bảng Sách trong đơn và Excel đơn (cột thêm ở cuối, không đổi cột cũ).
  Sửa/xóa từng dòng như dòng thường; xóa hết dòng của combo thì combo có thể hết "Đã bán" (mục 4.4).
- Không có nút "Đánh dấu đã bán" riêng. Doanh thu combo sau này tính từ các dòng có `combo_id`.

## 6. Website khách

Mobile-first, dùng typography/màu/thẻ sản phẩm hiện có, có bản Tiếng Anh trong `core/i18n` (dữ liệu DB giữ nguyên).
Không hiện Còn/Hết hàng; nút luôn **Liên hệ** (tin nhắn Zalo có mã CB, tên, link combo).

- **Menu:** mục "Bộ sưu tập ▾" thành link "Combo sách" → `/combo-sach` (desktop và mobile).
- **`/combo-sach`:** chỉ combo `available`; thẻ: ảnh đại diện (không cắt, `object-fit: contain` trên nền),
  tên, "N cuốn", giá combo, dòng giá lẻ + tiết kiệm nếu có. Mới xuất bản trước, phân trang như `/sach`.
  **[agent]** Chưa có bộ lọc; thêm lọc chủ đề/khoảng giá khi số combo đủ nhiều.
- **`/combo-sach/{slug}`:** breadcrumb, tên, thư viện ảnh (dùng lại lightbox trang sách), giá, giá lẻ/tiết kiệm,
  số cuốn, mô tả chung, **Combo bao gồm**: mỗi sách ảnh bìa nhỏ (WebP 320, lazy), tên, mã, khoảng giá; link sang
  trang sách nếu sách PUBLISHED; sách Ẩn chỉ hiện tên, không ảnh, mã, giá hay link (dữ liệu sách Ẩn chỉ dành cho quản trị). **Combo liên quan:** tối đa 6 combo `available` chung
  ít nhất một chủ đề. Combo PUBLISHED đã hết vẫn mở được bằng link, không nhãn hết; HIDDEN/RETIRED trả 404.
- **Trang sách lẻ:** khối "Sách này có trong combo" dưới phần thông tin chính, chỉ combo `available` chứa đúng
  `book_copy_id` đang xem; ảnh đại diện, tên, số cuốn, giá, tiết kiệm, link. Không có thì không render khối.
- **SEO:** title/description/OG ảnh đại diện, canonical theo slug hiện tại; slug cũ (đổi tên) 301 theo mã;
  sitemap thêm `/combo-sach` và mọi combo PUBLISHED; JSON-LD `Product` không có `availability`.
  `/bo-suu-tap/:slug` 301 về `/combo-sach` (cùng cơ chế 301 của link sách cũ); sitemap bỏ bộ sưu tập.

## 7. API và tính nhất quán

### 7.1 Admin `/api/v1/admin/combos`

| Method | Path | Kết quả |
|---|---|---|
| GET | `?q&status&stock&page&size` | Page `ComboSummary` (có `inStock` = đủ sách, chưa xét trạng thái; `blockers`, `sold`, `itemCount`) |
| GET | `/{id}` | `ComboDetail`: thông tin, items (sách + còn bán + publication), ảnh, giá tham chiếu, combo dùng chung mã |
| POST | `` | `{name, description, priceVnd, topicIds, ageGroups, bookCopyIds[], mediaIds[], status, sourceComboId, requestId}` → 201; `requestId` đã dùng → 409 `combo_already_saved` |
| PUT | `/{id}` | Như POST + `version`, không có `sourceComboId`, `requestId`; `status` bỏ trống là giữ nguyên → 200; thiếu `bookCopyIds` → 400 (gửi `[]` để bỏ hết sách); 409 khi lệch version hoặc `combo_items_locked` |
| PATCH | `/{id}/status` | `{version, status}` → 200 |
| POST | `/uploads` | multipart, theo luồng upload banner → 202 + trạng thái job |
| GET | `/books?ids&exclude` | Thông tin hiện tại của sách đang chọn trong form: giá, còn bán, combo khác đang dùng |
| GET | `/images/{mediaId}/content` | Ảnh combo đã lưu cho màn admin (OWNER và STAFF) |
| GET | `/picker?q` | Combo cho hộp Thêm sách của đơn: items + đơn giá chia sẵn |

Đơn: `POST /api/v1/admin/orders/{id}/items/combo` `{version, requestId, comboId, items:[{bookCopyId, unitPriceVnd,
unitWeightGrams}], soldOn, lotLabel}`; `items` phải đúng tập sách của combo; dùng chung service thêm dòng CATALOG.

### 7.2 Public `/api/v1`

`GET /combos?page&size`, `GET /combos/{code}` (frontend lấy mã từ cuối slug), `GET /combos/{code}/images/{mediaId}/content`,
và `combos[]` trong `GET /books/{slug}/related` (trang sách đã gọi sẵn, không thêm request). Chỉ trả trường public: không `version`, audit, còn bán, lý do hết, người tạo.

### 7.3 Validation khi xuất bản (backend, trong transaction, sau khi khóa combo)

Tên không rỗng; 2–50 sách **[agent: trần 50]**; không trùng mã; giá ≥1; ≥1 ảnh READY; mọi mã còn bán ≥1 và không
ở Thùng rác; người dùng OWNER. Sửa combo đang xuất bản thì chỉ sách mới thêm phải còn bán, để combo đã hết vẫn
sửa được chữ. Lưu Ẩn chỉ cần tên. Lỗi trả theo field như form sách. Không tin tổng/tiết kiệm/còn
bán từ frontend.

### 7.4 Liên quan tới sách và cache

- Sách vào Thùng rác: không chặn; combo chứa nó thành hết. **Dọn** sách (purge) bị chặn với `book_in_combo` nếu
  sách thuộc bất kỳ combo nào; owner gỡ khỏi combo chưa bán, hoặc giữ sách. **[agent]** Không tự gỡ sách khỏi combo.
- Mọi thay đổi combo gọi `PublicCacheInvalidation`. Thay đổi tồn/xuất bản/giá/Flash Sale/thùng rác của sách đã
  làm mới cache trang sách; cache danh sách/chi tiết combo phải được làm mới cùng các sự kiện đó.
- Audit (`AuditService`): `COMBO_CREATE`, `COMBO_UPDATE`, `COMBO_STATUS`, `COMBO_MEDIA`; dòng đơn combo dùng
  audit đơn hiện có.

## 8. Gỡ Bộ sưu tập

Giữ bảng `collection`, `listing_collection` và dữ liệu; chỉ ngừng đọc/ghi. Trước deploy, đếm số collection và
mapping trên production ghi vào DEV_LOG; xóa bảng là việc riêng sau khi owner xác nhận.

| Chỗ dùng | Xử lý |
|---|---|
| Admin `/admin/bo-suu-tap` + `features/admin/collections` | Xóa; route 301 → `/admin/combo` |
| Chọn bộ sưu tập trên form sách, `collectionIds` trong BookWrite | Bỏ khỏi form; API vẫn nhận mảng (bỏ qua) để client cũ không lỗi 400 |
| Excel V5 25 cột, cột `bo_suu_tap` | Giữ cột; xuất để trống; nhập bỏ qua giá trị, preview ghi chú "đã bỏ Bộ sưu tập". V1/V2 tương tự |
| `GET /api/v1/admin/book-imports/options` collections | Trả mảng rỗng |
| Kệ trang chủ `COLLECTION:<slug>` (`HomeFeaturedService`, `home_featured_item`) | Bỏ khỏi danh sách kệ; dòng ghim cũ giữ trong DB, không đọc |
| Public `GET /collections`, `/collections/{slug}`, menu, `/bo-suu-tap/:slug` | Bỏ API; route 301 → `/combo-sach` |
| Sitemap | Bỏ bộ sưu tập, thêm combo |
| `AdminTaxonomyController` / `CollectionService` | Xóa endpoint ghi; giữ entity nếu còn mapper cần |
| Tài liệu `CATALOGUE.md`, `DATA.md`, `BOOK_IMPORT.md`, `DESIGN.md`, `BUSINESS.md` | Cập nhật cùng thay đổi |

## 9. Tiêu chí nghiệm thu

1. **Tạo:** chọn 5 mã còn bán, nhập giá, upload 3 ảnh, Lưu và xuất bản → có `CB-000001`, `/combo-sach/…-cb-000001`
   hiện đúng 5 sách theo thứ tự, ảnh đúng thứ tự, ảnh đầu là đại diện.
2. **Nhân bản:** từ CB-000001 → form có tên/mô tả/chủ đề/độ tuổi, không sách/ảnh/giá; chọn 4 mã, lưu →
   CB-000002 với `source_combo_id` = CB-000001; CB-000001 không đổi gì (so audit và dữ liệu). Hủy → không bản ghi.
3. **Hai chiều:** trang CB-000001 hiện MM-000101; trang MM-000101 có khối combo; một mã khác cùng tên sách không có khối.
4. **Hết:** MM-000101 còn bán về 0 (bán lẻ vào đơn Nháp) → CB-000001 biến khỏi `/combo-sach` và khỏi khối gợi ý;
   trang combo vẫn 200, không nhãn hết; admin thấy "Hết: MM-000101"; thành phần không đổi. Hủy đơn → combo hiện lại.
5. **Bán combo:** thêm CB-000001 vào đơn Nháp → 5 dòng CATALOG có chip CB, tổng = giá combo, mỗi mã trừ đúng 1;
   một mã thiếu → 409, không dòng nào, tồn không đổi. Sau đó sửa sách của CB-000001 → 409 `combo_items_locked`;
   sửa tên/giá vẫn được. Hủy đơn → tồn trả đủ, combo hết "Đã bán".
6. **Giá:** tổng giá lẻ 400.000đ, giá combo 350.000đ → khách thấy tiết kiệm 50.000đ, admin thấy 12,5%; giá combo
   ≥ tổng hoặc thiếu giá một cuốn → không hiện tiết kiệm.
7. **Ảnh:** file sai định dạng bị chặn trước upload và ở backend; không có ảnh tự sinh; nhân bản không chép ảnh.
8. **Dùng chung mã:** MM-000200 còn 1 cuốn, nằm trong 2 combo xuất bản → admin thấy cảnh báo ở cả hai; bán một
   combo → combo kia hết.
9. **Không hồi quy:** CRUD/publish sách, ảnh sách, import Excel V5 (cả file cũ có cột `bo_suu_tap` điền sẵn),
   trang chủ, `/sach`, trang sách, Flash Sale, đơn hàng, Thùng rác, sitemap; `/bo-suu-tap/x` 301; STAFF 403 khi ghi.

## 10. Thứ tự triển khai và kiểm tra

1. Backend: V56, combo service/API, tính khả dụng, validation, audit, cache, test (Testcontainers/`me_may_test`).
2. Backend đơn: thêm combo vào đơn, khóa thành phần, Excel đơn cột CB; test tồn, khóa, idempotent replay.
3. Admin: danh sách, form, ảnh, nhân bản, nút Combo trong hộp Thêm sách.
4. Public: menu, `/combo-sach`, chi tiết, khối trên trang sách, SEO/sitemap, i18n EN.
5. Gỡ Bộ sưu tập (mục 8), redirect, tài liệu.
6. Kiểm: full backend `verify`, frontend test + `build` + `build:workers`, trình duyệt local 1440/375,
   HTML SSR/OG của trang combo. Deploy backend trước frontend; rollback code không cần đảo V56.

## 11. Chỉnh khi viết plan (19/12/2026)

Không đổi nghiệp vụ đã duyệt, trừ dòng đầu là thu hẹp dữ liệu hiện ra cho khách:

- Sách **Ẩn** trong combo chỉ hiện tên ở trang khách. Bản trước cho hiện cả mã và giá, trái quy tắc dữ liệu sách Ẩn
  chỉ dành cho quản trị ở AGENTS.md.
- Ảnh combo dùng lại bảng, worker và recipe `hero-v1` của banner (chỉ thu nhỏ vừa khung, không cắt), nên không phải
  build worker mới hay đăng ký recipe khi deploy.
- Khối "Sách này có trong combo" lấy từ API sách liên quan mà trang sách đang gọi sẵn.
- Tách đơn phải mang theo `combo_id` của dòng, nếu không combo mất dấu "Đã bán".
- Dòng combo nhập được trọng lượng, vì đơn Đang keep bắt buộc có trọng lượng từng cuốn.
- Combo mới chỉ tạo ở Ẩn hoặc Xuất bản; Lưu trữ chỉ có được bằng cách chuyển trạng thái (theo bảng 4.3).
- Xóa một chủ đề thì combo mất chủ đề đó, như sách.
