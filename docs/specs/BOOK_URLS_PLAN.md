# Plan `BOOK-URL-01`: Link sách có tên sách

> Thực thi native trong phiên (owner: "Duyệt, làm đi", 14/12/2026). Spec: [BOOK_URLS](BOOK_URLS.md).

**Mục tiêu:** `/sach/<tên-không-dấu>-mm-…`; link cũ 301 về link đúng; `sitemap.xml`, `robots.txt`.

**Kiến trúc:** Backend tính `urlSlug` từ `title` và `bookCode` (dùng `TopicService.slugify`) và trả nó như
một thuộc tính phụ của `PublicCatalogueDtos.Book` và `BookSuggestion`. Frontend lấy mã ở cuối URL để
gọi API như cũ (`slug` = mã thường); SSR đặt `RESPONSE_INIT.status = 301` và header `Location`. Trình
duyệt dùng `Location.replaceState`. Worker tự sinh `robots.txt`, và sinh `sitemap.xml` từ
`GET /api/v1/sitemap` theo origin của request, nên không ghi cứng domain (thay mục 4.4 của spec, lý do: staging/prod khác origin).

## Review focus

- Link cũ viết hoa `/sach/MM-000767` vẫn 301 (regex không phân biệt hoa thường).
- Query string (`?utm_…`) được giữ khi 301.
- Tên chỉ có ký tự đặc biệt/emoji → chỉ dùng mã; tên dài cắt ở 80 ký tự, không để `-` ở cuối.
- TransferState và `verifyContact` so theo mã, không theo tham số URL (tránh chặn nút Liên hệ sau 301 trên trình duyệt).
- Sitemap không có sách Ẩn, sách đã xóa hay chủ đề rỗng.

## Task 1: Backend `urlSlug`

- Tạo `code/backend/src/main/java/vn/memay/catalogue/BookUrls.java`: `static String slug(String title, String bookCode)`.
- `Book` và `BookSuggestion` thêm `@JsonProperty("urlSlug") public String urlSlug()` gọi `BookUrls.slug(title, bookCode)`.
- Test `BookUrlsTest`: `365 STORIES AND RHYMES FOR GIRLS`/`MM-000767` → `365-stories-and-rhymes-for-girls-mm-000767`;
  `Đường về nhà`/`MM-000001` → `duong-ve-nha-mm-000001`; `"!!!"` → `mm-000002`; null → mã; tên 200 ký tự → phần tên ≤ 80, không có `--`, không có `-` ở cuối.
- `PublicCatalogueApiTest`: chi tiết sách có `urlSlug`.

## Task 2: Backend sitemap

- `GET /api/v1/sitemap` → `List<SitemapEntry(String path, Instant lastModified)>`: `/`, `/sach`, `/bo-suu-tap/{slug}`
  (collection đang hiện, như `collections()`), `/chu-de/{slug}` (topic có `bookCount > 0`), `/sach/{urlSlug}` cho listing
  `PUBLISHED` chưa xóa, `lastModified = listing.updated_at`.
- Test trong `PublicCatalogueApiTest`: sách đã xuất bản có mặt, sách Ẩn/đã xóa không có.

## Task 3: Frontend

- `features/catalogue/book-url.ts`: `bookPath(b: { slug: string; urlSlug?: string }): string` và
  `bookCodeFromParam(param: string | null): string | null` (`/(mm-\d+)$/i`, trả chữ thường).
- `public.models.ts`: thêm `urlSlug?: string` vào `PublicBook` và `BookSuggestion`.
- Thay mọi `'/sach/' + …slug` và `['/sach', …slug]` công khai bằng `bookPath` (thẻ sách, wishlist,
  ô tìm kiếm, chi tiết: canonical, chia sẻ, Zalo, `data-source-url`).
- `book-detail.ts`: gọi API bằng mã. Không có mã → 404 không gọi API. Sách tải xong mà tham số khác
  `urlSlug` → SSR 301 + `Location` (giữ query); trình duyệt `replaceState`.
- Test: `book-url.spec.ts`; `book-detail.spec.ts` có thêm ca link cũ → status 301 + Location và ca không có mã → 404.

## Task 4: Worker

- `worker-runtime.ts`, trước nhánh asset: `GET /robots.txt` → `User-agent: *`, `Disallow: /admin`,
  `Disallow: /quan-tam`, `Sitemap: <origin>/sitemap.xml`. `GET /sitemap.xml` → fetch `/api/v1/sitemap`, dựng XML
  (escape `&<>`), `Content-Type: application/xml`; backend lỗi thì trả 503.
- Test trong `worker-runtime.spec.ts`.

## Task 5: Kiểm và tài liệu

- `./mvnw test` (các test liên quan), `npm test`, `npm run build`. Chạy `npm run dev:workers` với backend local,
  `curl -I` link cũ, link đúng, link sai tên, `sitemap.xml`, `robots.txt`.
- Cập nhật DESIGN, CATALOGUE, CONTENT_PROTECTION, MASTER_PLAN §SEO, PROGRESS, DEV_LOG. Commit, merge vào `dev`.
