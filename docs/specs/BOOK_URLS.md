# Spec `BOOK-URL-01`: Link sách có tên sách

Trạng thái: **Owner duyệt 14/12/2026, đang triển khai** · Ngày: 14/12/2026 · Branch: `claude/book-urls` từ `dev`.

## 1. Mục đích

Owner duyệt hướng này ngày 14/12/2026. Trang sách chuyển từ `/sach/mm-000767`
sang `/sach/365-stories-and-rhymes-for-girls-mm-000767`, giống Fahasa và Kim Đồng.
Mục đích là để người xem kết quả Google, link Zalo hay Facebook biết ngay đó là sách gì
(tăng tỉ lệ bấm, có thêm tín hiệu từ khóa nhẹ) và không mất SEO hay link đã chia sẻ.

## 2. Mục tiêu / không làm / thất bại nếu

- **Mục tiêu:** mọi link public, canonical, `og:url`, tin nhắn hỏi mua Zalo, chia sẻ,
  nguồn trích mô tả và wishlist chép đều dùng link có tên sách. Thêm `sitemap.xml` và `robots.txt`.
- **Không làm:** không đổi link danh sách (`/sach`, `/bo-suu-tap/:slug`, chủ đề), không đổi
  API, URL ảnh, admin hay dữ liệu wishlist (vẫn chỉ lưu mã). Không thêm migration.
- **Thất bại nếu:** link cũ `/sach/mm-…` (Google, Zalo, tin nhắn cũ) không vào được sách,
  hoặc sửa tên sách làm chết link đã chia sẻ, hoặc có hai URL cùng trả 200 cho một cuốn
  (trùng nội dung).

## 3. Cách làm đã chọn

| Cách | Đánh đổi | Kết luận |
|---|---|---|
| A. Lưu slug mới trong `listing.slug`, thêm bảng slug cũ để redirect | Cần migration, sinh lại khi sửa tên, lịch sử slug; ảnh/API đang dùng `slug` phải đổi theo | Loại: nặng, rủi ro |
| B. **Tính khi đọc:** `tên-không-dấu + "-" + mã`, tìm sách theo mã ở cuối URL | Không migration; đổi tên thì URL đổi, URL cũ tự 301 vì tìm theo mã | **Chọn** |
| C. Chỉ tên sách, không mã | Trùng tên giữa các cuốn vật lý cùng tựa | Loại |

Mã phải giữ vì mỗi listing là một cuốn vật lý, nhiều cuốn có thể cùng tựa.

## 4. Thiết kế

### 4.1 Định dạng

`urlSlug = slugify(title)` cắt tối đa 80 ký tự, không để `-` ở cuối, rồi nối
`"-" + lower(bookCode)`. Nếu tên rỗng sau khi slugify thì chỉ dùng mã. `slugify` dùng lại
`TopicService.slugify` (bỏ dấu, `đ→d`, chữ thường, ký tự khác `[a-z0-9]` thành `-`);
nên chuyển nó sang một tiện ích dùng chung, không viết bản thứ hai ở frontend.

Ví dụ: `365 STORIES AND RHYMES FOR GIRLS` + `MM-000767` → `365-stories-and-rhymes-for-girls-mm-000767`.

### 4.2 Backend là nguồn duy nhất

- DTO sách public (`PublicCatalogueDtos.Book`, dùng cho danh sách, chi tiết, liên quan,
  flash sale, wishlist, tìm kiếm) thêm field `urlSlug`. Field `slug` giữ nguyên (= mã
  thường), vẫn là khóa của API và URL ảnh `/books/{slug}/media/...`.
- Không đổi endpoint. Frontend gọi API bằng mã lấy từ cuối URL.
- `GET /api/v1/sitemap.xml`: mọi sách `PUBLISHED` chưa xóa, `<loc>` = origin public +
  `/sach/` + `urlSlug`, `<lastmod>` = `listing.updated_at`; kèm trang chủ, `/sach`, bộ sưu
  tập và chủ đề đang hiện. Origin public lấy từ cấu hình đang có (không hard-code domain).

### 4.3 Frontend

- Hàm `bookPath(b)` = `'/sach/' + (b.urlSlug ?? b.slug)` thay mọi chỗ đang ghép
  `'/sach/' + slug` (thẻ sách, chi tiết, wishlist, ô tìm kiếm, tin nhắn Zalo, chia sẻ,
  `data-source-url`, canonical). Dữ liệu wishlist cũ không có `urlSlug` vẫn chạy nhờ fallback.
- Route `/sach/:slug` lấy mã bằng regex `(mm-\d+)$` không phân biệt hoa thường. Không có mã
  thì 404 như hiện tại.
- Khi sách tải xong mà tham số URL khác `urlSlug` (link cũ chỉ có mã, tên cũ, viết hoa):
  - SSR: trả **301** kèm `Location` tới URL đúng, giữ query string.
  - Trình duyệt: `replaceUrl`, không thêm lịch sử.
- Sách lỗi hay ẩn vẫn trả 404/410 như hiện tại, không redirect.

### 4.4 Worker và file tĩnh

- Worker chuyển `/sitemap.xml` sang `/api/v1/sitemap.xml` (cùng cách proxy `/api/`), không cache ở edge.
- `code/frontend/public/robots.txt`: cho phép tất cả, `Disallow: /admin`, dòng
  `Sitemap: https://memaybooks.com/sitemap.xml`. Nếu domain public đổi thì sửa file này.

## 5. Tiêu chí nghiệm thu

1. Thẻ sách, kết quả tìm kiếm, wishlist và liên quan đều mở link có tên sách.
2. `curl -I https://…/sach/mm-000767` trả 301 với `Location: /sach/<tên>-mm-000767`; URL đúng trả 200.
   HTML SSR có canonical và `og:url` bằng URL mới.
3. `/sach/ten-sai-mm-000767` và `/sach/MM-000767` 301 về URL đúng. `/sach/khong-co-ma` trả 404.
4. Sửa tên sách trong admin: URL mới đổi theo, URL cũ 301 về URL mới.
5. Tin nhắn Zalo hỏi mua, chia sẻ và wishlist chép đều có URL mới.
6. `/sitemap.xml` là XML hợp lệ, chỉ có sách đã xuất bản (không có sách Ẩn hay đã xóa).
   `/robots.txt` trỏ tới sitemap.
7. Test backend cho `urlSlug` (tiếng Việt có dấu, `đ`, tên rỗng, tên dài) và sitemap. Test
   frontend cho tách mã, redirect và `bookPath`. Build SSR qua.

## 6. Để người làm quyết

Tên hàm/file, cách đặt status 301 + `Location` trong Angular SSR 21 (phải kiểm bằng `curl`
trên worker local, không chỉ unit test), và test nào đặt ở đâu.

Sau khi xong: cập nhật route ở DESIGN, CATALOGUE, CONTENT_PROTECTION, ghi chú slug ổn định ở
MASTER_PLAN, ghi bằng chứng vào VERIFICATION và DEV_LOG, rồi gỡ spec này khỏi chỉ mục.
