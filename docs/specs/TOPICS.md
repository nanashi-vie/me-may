# Spec `TOPICS-01`: Mục Chủ đề (`"Khám phá sách theo chủ đề"`)

Trạng thái: **Đã triển khai & merge vào `dev` (chưa push, chờ kiểm chứng live & owner nghiệm thu)** · Ngày cập nhật: 08/12/2026 · Branch phát triển: đã merge từ `claude/customer-bill-sync-social` vào `dev`.

---

## 1. Mục tiêu và nguyên tắc kiến trúc

- Bổ sung khái niệm **Chủ đề (`topic`)** theo đề tài/nội dung đọc (ví dụ: *Thể thao*, *Phương tiện giao thông*, *Công chúa*, *Quái vật*, *Khủng long*...) để khách duyệt sách tự nhiên hơn trên thanh điều hướng, trang chủ và bộ lọc.
- **Tách hoàn toàn khỏi `Bộ sưu tập` (`collection` / `listing_collection`)**: `collection` giữ nguyên hành vi hiện tại và sẽ được chuyển ngữ nghĩa sang **Combo** ở milestone riêng. Không dùng chung bảng `collection` hay gán cờ phân loại lên `collection`.
- Một đầu sách (`listing`) có thể thuộc **0 hoặc nhiều chủ đề** (quan hệ N-N qua `listing_topic`), độc lập với `category` (loại sách), `age_group` (độ tuổi) và `collection`.
- Ảnh đại diện cho từng chủ đề trên Trang chủ **dùng ảnh bìa thật (`FRONT`) của sách trong tiệm**, không yêu cầu upload icon/banner riêng ở giai đoạn này.

---

## 2. Phạm vi

### Trong phạm vi
1. Schema & Flyway migration **`V49__topics.sql`** (`topic`, `listing_topic`, khóa ngoại, index) và cập nhật `BookTrashService.purge(...)`.
2. Trang quản trị **`/admin/chu-de`** (CRUD cho `OWNER`, `STAFF` chỉ xem, gán/gỡ hàng loạt tối đa 200 mã `MM-…`), chọn chủ đề trên form sách, lọc `Chủ đề` (gồm `"Chưa có chủ đề"`) ở `/admin/sach`, nâng Excel V5 lên **25 cột** (`chu_de`, tương thích ngược file 24 cột) và mở scope `TOPIC:<slug>` ở `/admin/sach-noi-bat`.
3. Trải nghiệm Public: menu `Chủ đề ▾` (desktop) + nhóm `Chủ đề` (mobile sidebar, ẩn chủ đề chưa có sách xuất bản), khối Fahasa **`"Khám phá sách theo chủ đề"`** ngay dưới Flash Sale trên `/` (mặc định 8 ô/hàng trên desktop, cuộn ngang có mũi tên), kệ carousel `TOPIC:<slug>` khi bật `featured_on_home` (tiêu đề in đậm, in hoa, căn giữa), trang `/chu-de/:slug` (SEO/OG/canonical/404), lọc đa chủ đề `?topic=` & tìm kiếm/gợi ý trên `/sach`, chip chủ đề trên `/sach/:slug`.
4. Cache invalidation (`PublicCacheInvalidation`) và HTML SSR/Cloudflare Workers.

### Ngoài phạm vi
- Đổi tên/cơ chế `Bộ sưu tập` sang Combo.
- Phân cấp chủ đề nhiều tầng (chủ đề cha/con) hoặc upload ảnh minh họa độc lập ngoài bìa sách thật.
- Báo cáo doanh thu/thống kê chi tiết theo chủ đề.

---

## 3. Dữ liệu & Migration (`V49__topics.sql`)

### 3.1 Cấu trúc bảng
- **`topic`**:
  - `id BIGSERIAL PRIMARY KEY`
  - `name VARCHAR(100) NOT NULL`
  - `slug VARCHAR(120) NOT NULL UNIQUE`
  - `description VARCHAR(500) NULL` — mô tả ngắn trên trang `/chu-de/:slug` và fallback SEO description
  - `cover_book_copy_id BIGINT NULL REFERENCES book_copy(id) ON DELETE SET NULL` — sách chỉ định lấy bìa đại diện
  - `sort_order INT NOT NULL DEFAULT 0`
  - `active BOOLEAN NOT NULL DEFAULT TRUE`
  - `featured_on_home BOOLEAN NOT NULL DEFAULT FALSE` — bật kệ carousel `TOPIC:<slug>` trên `/`
  - `version INT NOT NULL DEFAULT 0`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **`listing_topic`**:
  - `listing_id BIGINT NOT NULL REFERENCES listing(id) ON DELETE CASCADE`
  - `topic_id BIGINT NOT NULL REFERENCES topic(id) ON DELETE CASCADE`
  - `PRIMARY KEY (listing_id, topic_id)`
- **Index**:
  - `idx_listing_topic_topic_listing ON listing_topic(topic_id, listing_id)`
  - `idx_topic_active_sort ON topic(active, sort_order, id)`
  - `idx_topic_cover_book_copy_id ON topic(cover_book_copy_id) WHERE cover_book_copy_id IS NOT NULL`

### 3.2 Ràng buộc, chuẩn hóa & xóa vĩnh viễn
- **Validation**: `name` sau trim có độ dài `1..100`, không trùng tên (case-insensitive hoặc theo chuẩn `collection`); `slug` tự sinh từ tên tiếng Việt không dấu nếu để trống, khớp `^[a-z0-9]+(-[a-z0-9]+)*$`, tối đa 120 ký tự, unique. `description` tối đa 500 ký tự.
- **`cover_book_copy_id`**: chỉ nhận `book_copy.id` tồn tại và chưa xóa mềm (`deleted_at IS NULL`); khi xuất bản đại diện trên khối Trang chủ phải kiểm thêm điều kiện hợp lệ ở mục 4.2.
- **`BookTrashService.purge(...)`**: bổ sung xóa `listing_topic WHERE listing_id IN (...)` trước khi xóa `listing`. FK `ON DELETE SET NULL` trên `topic.cover_book_copy_id` bảo đảm purge `book_copy` không lỗi ràng buộc.

---

## 4. Trải nghiệm Public (Mobile-first & SSR)

### 4.1 Thanh điều hướng (`PublicLayout`)
- **Desktop**: thêm mục `Chủ đề ▾` ngang hàng `Bộ sưu tập ▾` (`openMenu` mở rộng `'books' | 'collections' | 'topics'`), **ẩn chủ đề chưa có sách xuất bản** (chỉ liệt kê chủ đề `active = true` có ≥ 1 sách `listing.publication_status = 'PUBLISHED'` chưa xóa mềm), sắp theo `sort_order, name, id`, click đi tới `/chu-de/:slug`. Nếu không có chủ đề hợp lệ nào thì ẩn luôn mục `Chủ đề ▾`.
- **Mobile sidebar (`#mobile-sidebar`)**: thêm nhóm xổ `Chủ đề` cùng quy tắc ẩn chủ đề chưa có sách xuất bản như desktop, tự đóng drawer khi chọn mục.

### 4.2 Khối `"Khám phá sách theo chủ đề"` kiểu Fahasa trên Trang chủ (`/`)
- **Vị trí**: đặt **ngay bên dưới khối Flash Sale** (`.flash-section`); khi không có Flash Sale đang hoạt động thì đặt ngay dưới `.banner-info-boxes` (4 ô tiện ích) và **trước `Sách mới đăng`**. Tiêu đề khối: **`"Khám phá sách theo chủ đề"`**.
- **Giao diện & cuộn ngang**:
  - Khung card gọn nền trắng/kem nhạt: ảnh bìa sách tỉ lệ `3:4` (`object-fit: cover`, bo góc nhẹ) + tên chủ đề bên dưới **IN ĐẬM (`font-weight: 700`) và căn giữa** (tối đa 2 dòng, `line-clamp: 2`). Toàn bộ ô là thẻ `<a routerLink="/chu-de/:slug">`.
  - Desktop: mặc định hiển thị **8 ô mỗi hàng**, **cuộn ngang có nút mũi tên trái/phải** khi có > 8 chủ đề. Mobile: dải cuộn ngang mượt chạm tay (`overflow-x: auto`, lộ nhẹ mép ô kế tiếp để gợi ý vuốt).
- **Quy tắc ẩn ô thiếu ảnh**: chủ đề `active = true` nhưng **không tìm được ảnh bìa `FRONT` (`book_media.state = 'ACTIVE'`) từ bất kỳ sách `PUBLISHED` (chưa xóa mềm) nào thuộc chủ đề** thì **ẩn khỏi khối `"Khám phá sách theo chủ đề"`** trên Trang chủ để tránh ô trống/placeholder.
- **Quy tắc 4 tầng chọn ảnh bìa đại diện (`coverUrl`)**:
  1. Nếu `cover_book_copy_id` khác NULL, bản sao đó còn gắn chủ đề, `listing.publication_status = 'PUBLISHED'`, chưa xóa mềm (`deleted_at IS NULL`) và có `book_media` `role = 'FRONT'` và `state = 'ACTIVE'`: dùng ảnh `FRONT` đó.
  2. Ngược lại, lấy ảnh `FRONT` (`state = 'ACTIVE'`) của sách đầu tiên đang được **ghim** trong `home_featured_item` trên kệ `TOPIC:<slug>` (còn `PUBLISHED`, chưa xóa mềm, có ảnh `FRONT`).
  3. Ngược lại, lấy ảnh `FRONT` (`state = 'ACTIVE'`) của sách `PUBLISHED` **còn hàng (`AVAILABLE`) mới nhất** thuộc chủ đề (`published_at DESC NULLS LAST, id DESC`).
  4. Fallback cuối: lấy ảnh `FRONT` (`state = 'ACTIVE'`) của sách `PUBLISHED` mới nhất thuộc chủ đề (bất kể `AVAILABLE` hay `SOLD_OUT`). Không có → ẩn khỏi khối `"Khám phá sách theo chủ đề"`.

### 4.3 Kệ carousel `TOPIC:<slug>` trên Trang chủ
- Các chủ đề có đồng thời `active = true` và `featured_on_home = true` được xuất hiện thành kệ carousel tối đa **10 sách** (`TOPIC:<slug>`), ưu tiên sách ghim + `AVAILABLE` mới nhất giống cơ chế `HomeFeaturedService`.
- **Tiêu đề kệ chủ đề trên Trang chủ**: trình bày **IN ĐẬM (`font-weight: 700`), IN HOA (`text-transform: uppercase`), căn giữa** giống mẫu tham chiếu (`DORAEMON`), phía dưới là dải sách cuộn ngang có nút mũi tên trái/phải và liên kết `Xem tất cả »` ở góc dưới bên phải dẫn tới `/chu-de/:slug` (đồng bộ vị trí và nhãn với mọi kệ sách trên Trang chủ và trang chi tiết sách).
- Thứ tự mặc định trong `shelves`: sau `NEWEST`, `CATEGORY:BOARD_BOOK`, `CATEGORY:PICTURE_BOOK`, **trước các kệ `COLLECTION:<slug>`**.

### 4.4 Trang `/chu-de/:slug`
- Hiển thị `<h1>` tên chủ đề **IN ĐẬM và căn giữa**, đoạn mô tả ngắn (`description`, nếu có), tổng số đầu sách khớp, bộ lọc **Độ tuổi**, sắp xếp (`Mới nhất`, `Giá tăng dần`, `Giá giảm dần`), phân trang 20 sách/trang.
- **SEO & 404**: `<title>` `<Tên chủ đề> | Mẹ Mây`, `meta description` ưu tiên `description` (fallback theo mẫu chuẩn của `/bo-suu-tap/:slug`), `canonical` `/chu-de/:slug`, thẻ OpenGraph. Nếu `slug` không tồn tại hoặc `active = false`, hiển thị trạng thái không tìm thấy (và status 404 đồng bộ hành vi SSR `/bo-suu-tap/:slug`).

### 4.5 Lọc, tìm kiếm `/sach` & chi tiết `/sach/:slug`
- **Sidebar `/sach`**: thêm nhóm checkbox đa chọn **`Chủ đề`** (`?topic=...`, truyền danh sách slug). Ngữ nghĩa: **OR** giữa các chủ đề được chọn, **AND** với danh mục, độ tuổi, hình thức bìa (`binding`) và từ khóa `q`.
- **Tìm kiếm & Gợi ý**:
  - `GET /api/v1/books?q=...`: mở rộng điều kiện tìm `q` khớp thêm tên chủ đề đang `active = true` gắn với `listing`.
  - `GET /api/v1/books/suggest?q=...`: bên cạnh đầu sách & từ khóa, trả thêm danh sách chủ đề `active` khớp `q` (tối đa 3–5 mục, bấm đi thẳng `/chu-de/:slug` hoặc áp filter).
- **Trang chi tiết `/sach/:slug`**: hiển thị các chip `Chủ đề` (`active = true`), mỗi chip là link tới `/chu-de/:slug`. Dữ liệu `topics` của danh sách sách phải được **batch-load 1 truy vấn** trong `PublicCatalogueService.books(...)`, không query N+1.

---

## 5. Quản trị Admin & Phân quyền

| Khu vực | Chức năng | `OWNER` | `STAFF` |
|---|---|---|---|
| `/admin/chu-de` | Xem danh sách, số lượng sách, trạng thái | Có | Có (chỉ xem) |
| `/admin/chu-de` | Tạo, sửa, bật/tắt `active`, `featuredOnHome`, `coverBookCode`, kéo/thả sắp xếp, xóa | Có | Không (`403`) |
| `/admin/chu-de` | Thêm / xóa sách trong chủ đề (lẻ, hàng loạt, chọn nhanh ảnh bìa) | Có | Không (`403`) |
| `/admin/sach/moi`, `/admin/sach/:id` | Chọn / bỏ chọn checkbox Chủ đề cho sách | Có | Có |
| `/admin/sach` | Lọc theo Chủ đề (gồm `"Chưa có chủ đề"`) | Có | Có |
| `/admin/sach-noi-bat` | Xem & ghim sách cho kệ `TOPIC:<slug>` | Theo quyền kệ hiện hành | Theo quyền kệ hiện hành |

### 5.1 Trang `/admin/chu-de`, Dải kéo/thả thứ tự, Xóa chủ đề & Modal Thêm / xóa sách
- Giao diện toàn màn hình gồm 2 khối chính, đặt cùng nhóm quản lý sách (`Bộ sưu tập`, `Sách nổi bật`).
- **Tạo / Chỉnh sửa chủ đề qua Modal** (bấm `+ Tạo chủ đề mới` ở góc trên hoặc `Chỉnh sửa` từng dòng; không còn card form cố định bên phải và bỏ ô nhập số `Thứ tự`): gồm `name`, `slug` (tự gợi ý khi gõ tên), `description` (≤ 500), `coverBookCode` (không bắt buộc; để trống hệ thống tự chọn theo 4 tầng), `active`, `featuredOnHome`. Chủ đề tạo mới tự nối cuối thứ tự (`MAX(sort_order) + 1`); khi sửa không gửi `sortOrder` sẽ giữ nguyên thứ tự cũ.
- **Dải xem trước & sắp xếp `"Khám phá sách theo chủ đề"`**: hiển thị các chủ đề đang bật `active = true` theo lưới 8 cột/hàng giống Trang chủ, giải ảnh bìa theo đúng quy tắc 4 tầng và gắn nhãn `Chưa lên Home` nếu chưa có sách công khai có ảnh `FRONT`. `OWNER` kéo/thả trực tiếp (hoặc dùng nút `‹`/`›`) rồi bấm **`Lưu thứ tự`** (`PUT /api/v1/admin/topics/reorder`, cập nhật trong 1 transaction và ghi 1 bản ghi audit `REORDER`) hoặc **`Hủy`**; các chủ đề đang tắt `active` được giữ thứ tự tương đối ở phía sau.
- **Xóa chủ đề (`OWNER`, phòng trường hợp tạo nhầm)**:
  - Nút **Xóa** chỉ hiển thị cho `OWNER` (`STAFF` bị ẩn và backend trả `403`).
  - Hộp thoại xác nhận hiển thị tên chủ đề và số đầu sách đang gắn (nếu > 0), nêu rõ **chỉ gỡ liên kết chủ đề khỏi sách, không xóa sách**.
  - Backend `DELETE /api/v1/admin/topics/{id}`: xóa dòng `topic` (`ON DELETE CASCADE` tự xóa `listing_topic`), đồng thời `DELETE FROM home_featured_item WHERE shelf_key = 'TOPIC:' || slug`, ghi audit log (`TOPIC`, `DELETE`) và gọi `PublicCacheInvalidation`.
- **Đổi `slug` trên `PUT /api/v1/admin/topics/{id}`**: cập nhật đồng bộ `home_featured_item.shelf_key` từ `'TOPIC:' || oldSlug` sang `'TOPIC:' || newSlug` để không mất sách đã ghim hoặc để lại dòng mồ côi.
- **Modal cỡ lớn `"Thêm / xóa sách"`**:
  - **Phần trên (Thêm sách)**: ô tìm nhanh theo tên/mã `MM-…` có nút **`+ Thêm`** ngay từng cuốn (hoặc nhãn `Đã có`), kèm mục mở rộng gọn **`Dán nhiều mã`** (tối đa **200 mã/request**, vượt quá trả `400`).
  - **Phần dưới (Sách đang thuộc chủ đề)**: bảng phân trang 20 cuốn/trang + ô lọc nhanh trong chủ đề hiển thị ảnh bìa, mã, tên, giá, trạng thái (`Công khai`/`Ẩn`, `Còn hàng`/`Hết hàng`); cho phép **`Xóa`** từng cuốn hoặc tích chọn **`Xóa N sách đã chọn`**; nút 1 bấm **`Đặt làm bìa`** (hiển thị nhãn `Ảnh bìa đang chọn` + `Bỏ chọn`).

### 5.2 Sửa sách, Lọc sách & Excel V5
- **Form sách (`/admin/sach/moi`, `/admin/sach/:id`)**: nhóm checkbox `Chủ đề` (hiển thị chủ đề `active = true`; nếu sách đang gắn chủ đề đã tắt thì vẫn hiển thị kèm nhãn `[Ẩn]` để không âm thầm mất liên kết khi lưu).
- **Danh sách `/admin/sach`**: dropdown lọc `Chủ đề` gồm `Tất cả`, `Chưa có chủ đề` (`NONE`), và từng chủ đề (kể cả ẩn để admin quản lý).
- **Excel V5 (`BookImportSchema` / `BookImportService` / Export)**:
  - Nâng header chuẩn V5 từ **24 → 25 cột**: chèn cột **`chu_de`** ngay sau `bo_suu_tap`.
  - **Export**: xuất danh sách `slug` (hoặc `name`) chủ đề phân tách bởi `;`.
  - **Import**: hỗ trợ **cả file 25 cột mới lẫn file 24 cột V5 cũ** (khi file không có cột `chu_de`, giữ nguyên chủ đề hiện có khi cập nhật hoặc rỗng khi tạo mới). Khi có cột `chu_de`, tách theo `;`, khớp `slug` hoặc `name` (case-insensitive, trim); nếu gặp giá trị không khớp chủ đề nào trong DB thì báo lỗi validation rõ dòng/mã sách, không tự tạo chủ đề mới để tránh rác taxonomy.
- **Sách nổi bật (`/admin/sach-noi-bat`)**: tự động hiển thị thêm các tab/kệ `TOPIC:<slug>` ứng với chủ đề đang bật `active = true` và `featured_on_home = true`, áp dụng `scopeMatchExpr` qua bảng `listing_topic`.

---

## 6. Hợp đồng API, Hiệu năng & Cache/SSR

- **Public REST API**:
  - `GET /api/v1/topics` — danh sách chủ đề `active` kèm `bookCount` và `coverUrl`.
  - `GET /api/v1/topics/{slug}` — thông tin chủ đề (`404` nếu thiếu/inactive) + trang sách + facet `ages`.
  - `GET /api/v1/taxonomy` — bổ sung trường `topics`.
  - `GET /api/v1/home` — bổ sung `topicStrip` (chỉ các chủ đề có `coverUrl` hợp lệ theo 4 tầng) và các kệ `TOPIC:<slug>` trong `shelves`.
  - `GET /api/v1/books` & `GET /api/v1/books/suggest` — thêm filter `topic` (multi), tìm `q` theo tên chủ đề `active`, gợi ý `topics` trong `/suggest`, và trường `topics` trong DTO `Book`.
- **Admin REST API**:
  - `GET /api/v1/admin/topics` (`OWNER`, `STAFF`, trả kèm `visibleOnHome` và `coverUrl` giải theo 4 tầng)
  - `POST /api/v1/admin/topics`, `PUT /api/v1/admin/topics/{id}`, `PUT /api/v1/admin/topics/reorder`, `DELETE /api/v1/admin/topics/{id}` (`OWNER`)
  - `POST /api/v1/admin/topics/{id}/books/batch` (`OWNER`, payload `{ action: 'ADD' | 'REMOVE', codes: string[] }` ≤ 200 phần tử)
  - Mở rộng DTO sách admin (`topicIds`) & param `topic` (`NONE` hoặc `id`) trên `GET /api/v1/admin/books`.
- **Cache & SSR**:
  - Mọi ghi vào `topic` hoặc `listing_topic` (admin CRUD, batch gán/gỡ, lưu sách, import V5, chỉnh kệ `TOPIC:`, purge sách) đều gọi `PublicCacheInvalidation` xóa cache `home`, `taxonomy`, `catalogue`, `topics` và chi tiết sách liên quan.
  - Query batch: dùng `ANY(?)` / `IN (...)` để tải `topics` của list sách và resolve ảnh bìa `topicStrip` trong số ít truy vấn cố định, không vòng lặp query theo từng cuốn.

---

## 7. Tiêu chí nghiệm thu (AC) & Rollout V49

### Tiêu chí nghiệm thu chính
1. Migration `V49__topics.sql` chạy sạch trên PostgreSQL; `BookTrashService.purge(...)` xóa sạch liên kết `listing_topic` và không vướng FK `cover_book_copy_id`.
2. Trên `/`, khối **`"Khám phá sách theo chủ đề"`** nằm ngay dưới Flash Sale (hoặc dưới 4 ô tiện ích khi không có Flash Sale), hiển thị mặc định 8 ô/hàng trên desktop kèm mũi tên cuộn ngang, tên từng chủ đề **in đậm và căn giữa**, dùng ảnh bìa `FRONT` theo đúng 4 tầng ưu tiên và ẩn chủ đề chưa có ảnh bìa hợp lệ; kệ `TOPIC:<slug>` chỉ hiện khi bật `featured_on_home` với tiêu đề **in đậm, in hoa, căn giữa** và mũi tên cuộn ngang.
3. Desktop nav `Chủ đề ▾` và mobile sidebar ẩn chủ đề chưa có sách `PUBLISHED`; `/chu-de/:slug` (tiêu đề in đậm căn giữa, 20 sách/trang, lọc tuổi, sort, SEO/OG, 404 khi inactive/không tồn tại), `/sach?topic=...` (OR nội bộ, AND bộ lọc khác), `q` & `/suggest` và chip trên `/sach/:slug` hoạt động đồng nhất cả CSR lẫn SSR/Workers.
4. Phân quyền & CRUD backend: `STAFF` nhận `403` khi gọi tạo/sửa/xóa/gán hàng loạt ở `/admin/chu-de`, nhưng vẫn gắn/bỏ chủ đề khi sửa sách và lọc `"Chưa có chủ đề"` ở `/admin/sach`. `OWNER` xóa chủ đề dọn sạch `listing_topic` và `home_featured_item` mà không xóa sách; đổi `slug` cập nhật đồng bộ `home_featured_item.shelf_key`.
5. Excel V5 xuất 25 cột có `chu_de`; import đọc chuẩn cả 25 cột và file 24 cột legacy, báo lỗi rõ khi `chu_de` không tồn tại; gán/gỡ hàng loạt > 200 mã bị từ chối với `400`.

### Kế hoạch rollout (`V49`)
1. Chạy toàn bộ test backend (`mvn test` / `clean verify`), frontend (`npm test`, `build`, `build:workers`), cập nhật mục rollout ở [ROLLOUT_CHECKS.md](../runbooks/ROLLOUT_CHECKS.md) khi triển khai.
2. Backup database trước khi chạy Flyway `V49__topics.sql`.
3. Deploy **backend trước frontend**, kiểm tra SSR HTML trực tiếp cho `/` và `/chu-de/:slug`.

---

## 8. Tóm tắt các điểm đã chốt (08/12/2026)

1. **Tiêu đề khối Trang chủ**: `"Khám phá sách theo chủ đề"`.
2. **Bố cục desktop khối Trang chủ**: mặc định **8 ô mỗi hàng**, **cuộn ngang có nút mũi tên trái/phải** khi vượt quá 8 chủ đề.
3. **Menu điều hướng (`Chủ đề ▾`)**: **ẩn chủ đề chưa có sách `PUBLISHED` nào** (tương đồng quy tắc lọc rỗng ở khối Trang chủ).
4. **Kiểu chữ tiêu đề chủ đề**: tên từng chủ đề trong khối Fahasa (và `<h1>` `/chu-de/:slug`) **in đậm, căn giữa**; tiêu đề kệ carousel `TOPIC:<slug>` **in đậm, in hoa, căn giữa** kèm mũi tên cuộn ngang theo mẫu `DORAEMON`.
5. **Xóa chủ đề (`OWNER`)**: hỗ trợ xóa chủ đề tạo nhầm với hộp thoại xác nhận, dọn sạch `listing_topic` và `home_featured_item` mà không xóa sách; khi đổi `slug` cập nhật đồng bộ `home_featured_item.shelf_key`.
