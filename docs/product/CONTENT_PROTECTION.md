# Chống lấy ảnh và mô tả trên trang chi tiết sách

Trạng thái: **đã triển khai** (owner duyệt 02/12/2026) · ID `PUBLIC-CONTENT-PROTECT-01`

## Mục đích

Shop khác đang tải ảnh sách và copy mô tả của Mẹ Mây để đăng bán lại. Ảnh đã
có biển “memaybooks.com” chụp cạnh sách, nhưng cắt sát cuốn sách là mất. Mục
tiêu là **làm khó thao tác lấy nhanh** (chuột phải, nhấn giữ, copy–dán, mở
DevTools bằng phím tắt) chứ không chặn tuyệt đối: chụp màn hình, View Source,
OCR hoặc chụp bằng máy khác vẫn lấy được.

## Phạm vi

- Chỉ trang public `/sach/:slug` (`features/catalogue/book-detail`): khung ảnh
  chính, dải thumbnail và lightbox; khối mô tả `.description`.
- Không áp cho admin, thẻ sách ở catalogue/home/wishlist (ảnh nhỏ 320/480) —
  *quyết định của agent, owner có thể mở rộng*.

## Không làm (non-goals)

- Chụp màn hình ra màn đen (cần DRM video; tốn phí, chậm, mất OG/SEO, không
  đều giữa các máy). Watermark in vào ảnh ở worker (phương án B) là việc riêng,
  owner quyết sau.
- Phát hiện DevTools đang mở (hay báo nhầm, làm trang giật); chặn menu Chrome.
- Không thay HTML SSR: mô tả, `alt`, `og:image`, JSON-LD giữ nguyên cho SEO.

## Phương án đã cân nhắc

| Phương án | Kết quả |
|---|---|
| **A. Lớp chặn nhẹ ở frontend** | **Chọn** — rẻ, không migration, giữ SEO |
| B. A + watermark đè lên bìa ở worker (recipe v2) | Để sau; cần duyệt mẫu và tạo lại toàn bộ ảnh |
| C. A + DRM video để chụp màn hình bị đen | Loại — chi phí/độ phủ không xứng |

Nội dung clipboard: đã cân nhắc (1) chuỗi ngẫu nhiên, (2) đảo câu/từ,
(3) dòng ghi nguồn. Owner chọn **1 + 3**; loại (2) vì sắp lại được ngay.

## Hành vi

**Ảnh** (khung chính, thumbnail, lightbox):
- Chặn `contextmenu` và `dragstart`; `draggable="false"`.
- CSS `-webkit-touch-callout: none; user-select: none` để tắt menu nhấn giữ
  Lưu ảnh trên iOS/Android; thêm lớp phủ trong suốt (`::after`) trên khung ảnh.
- Click mở lightbox, bàn phím Enter/Space, zoom/pinch/kéo, double-click, cuộn
  chuột trong lightbox giữ nguyên như hiện tại.

**Mô tả**:
- Vẫn bôi chọn được (đọc, phóng to, trình đọc màn hình không bị ảnh hưởng).
- Sự kiện `copy` (Ctrl/Cmd+C, menu chuột phải, nhấn giữ → Sao chép trên mobile)
  khi vùng chọn chạm vào `.description`: `preventDefault` và ghi `text/plain`:

  ```text
  Q7#xN2@vP9!mL4$kR8&zT…   ← chuỗi ngẫu nhiên, dài bằng phần chữ đã chọn, tối đa 40 ký tự
  Mô tả thuộc Mẹ Mây Books — xem tại https://memaybooks.com/sach/<tên>-mm-…
  ```

  Link dùng `origin + bookPath(book)` như tin nhắn hỏi mua hiện có.
- Copy các chữ khác trên trang (tên sách, giá, mã MM, nút sao chép hỏi mua)
  không bị đổi.

**Phím tắt DevTools** (chỉ khi đang ở trang chi tiết sách):
- Chặn F12, Ctrl+Shift+I/J/C/K, Cmd+Option+I/J/C/K/U, Cmd+Shift+C, Ctrl+U.
- So theo chữ của bố cục bàn phím khách đang dùng (`key`, rồi `keyCode` khi Option hoặc
  bảng chữ khác đổi `key`), không theo vị trí phím QWERTY (`code`).
- Không chặn phím nào khác; không hiện thông báo.

## Mã nguồn

- Directive `ContentProtection` và hàm `protectedCopyText` / `isDevtoolsShortcut`:
  [content-protection.ts](../../code/frontend/src/app/shared/content-protection/content-protection.ts).
- Gắn vào `BookDetail` qua `hostDirectives`; phần tử được đánh dấu bằng
  `data-protect-image`, `data-protect-copy` + `data-source-url` trong
  [book-detail.html](../../code/frontend/src/app/features/catalogue/book-detail/book-detail.html).
- Nhận vùng chọn bằng `Range.intersectsNode` (không dùng
  `Selection.containsNode(…, true)` vì jsdom trả sai).
- Chrome bỏ thuộc tính `-webkit-touch-callout` (chỉ iOS); Android được chặn qua
  sự kiện `contextmenu` khi nhấn giữ.

## Kiểm tra

- Unit test: copy trong mô tả → clipboard đúng mẫu (chuỗi rối + dòng nguồn);
  copy ngoài mô tả → không đổi; các phím tắt bị chặn, phím thường không.
- `npm test`, `npm run build` sạch.
- Browser QA local: desktop (chuột phải ảnh, kéo ảnh, copy mô tả, F12), mobile
  emulation (nhấn giữ ảnh), lightbox zoom/kéo vẫn chạy; HTML SSR còn mô tả.
- Kiểm trên iPhone/Android thật trước nghiệm thu (emulation không thay được
  menu nhấn giữ thật).

Bằng chứng: [IMAGE_VERIFICATION](../verification/IMAGE_VERIFICATION.md#chống-lấy-ảnh-và-mô-tả-trang-sách--02122026).
