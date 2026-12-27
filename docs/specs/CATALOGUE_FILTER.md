# CATALOGUE-FILTER-01 — Cột lọc trang sách

Owner duyệt 19/12/2026 sau khi xem bản HTML. Thay phần cột trái, chip kiểu bìa và nút Áp dụng
trong [DESIGN](../product/DESIGN.md#catalogue--collection--desktop-và-mobile-chốt-0211).

## Phạm vi

- Dùng chung cho `/sach`, `/bo-suu-tap/:slug`, `/chu-de/:slug`. Danh mục và Chủ đề chỉ có ở `/sach`.
- Không migration. Không có bộ lọc Tình trạng; sách hết hàng vẫn hiện. Không hiện số lượng.

## Bộ lọc

| Mục | Tham số URL | Giá trị | Mở sẵn |
|---|---|---|---|
| Danh mục | `category` | một thể loại | có |
| Giá | `price` (lặp) | `UNDER_30K`, `FROM_30K_TO_50K`, `FROM_50K_TO_100K`, `FROM_100K` | có |
| Độ tuổi | `age` (lặp) | như cũ | có |
| Trình độ đọc | `level` (lặp) | `PRE_A1`…`C2` | có (cập nhật 21/12) |
| Tương tác | `feature` (lặp) | mã `book_feature` | có (cập nhật 21/12) |
| Chủ đề | `topic` (lặp) | slug | có (cập nhật 21/12) |
| Kiểu bìa | `binding` | `PAPERBACK`, `HARDCOVER` | — |

- Trong một mục là **hoặc**, giữa các mục là **và**. Đổi bộ lọc về trang 1; đổi Danh mục giữ bộ lọc khác.
- Giá so theo giá khách thấy: giá Flash Sale đang chạy, nếu không thì giá thấp nhất. Mốc dưới thuộc
  khoảng, mốc trên thuộc khoảng sau (50.000đ nằm ở 50–100k). Sắp xếp giá không đổi.
- Chọn kiểu bìa hiện ở mọi kết quả trừ khi chọn Board book: chip trên lưới ở desktop, trong bảng `Bộ lọc` ở mobile (26/12). `HARDCOVER` tính cả Board book, vì loại này
  chỉ có bìa cứng và không lưu `binding`; với `category=BOARD_BOOK` thì bỏ qua `binding`.
- `/api/v1/taxonomy` công khai chỉ trả trình độ và tương tác có ít nhất một sách đang đăng (Chủ đề đã vậy).
  Taxonomy quản trị giữ đủ.
- Giá trị giá/trình độ sai trả 400 như độ tuổi; giao diện tự bỏ giá trị lạ trên URL.

## Giao diện

- Tiêu đề mục: thanh `--action`, chữ trắng in hoa, bấm để đóng/mở; mục có lựa chọn tự mở. Dòng cao 32px.
- Desktop: tick là lọc ngay. `Xóa bộ lọc` ở đầu cột khi có lựa chọn; giữ Danh mục, từ khóa và sắp xếp.
- Mobile (≤720px): hàng chip Danh mục; nút `Bộ lọc (n)` cạnh Sắp xếp mở bảng toàn màn hình, chỉ lọc khi bấm
  `Xem kết quả`; đóng bảng thì bỏ lựa chọn chưa áp dụng. Vùng chạm ≥44px.
- Dòng chạy dải đỏ: `Đồng giá phí vận chuyển · Đơn hàng trên 500.000đ sẽ được hỗ trợ 50%`; mobile vẫn ẩn.
- Đủ tiếng Việt và tiếng Anh.

## Triển khai

Deploy **backend trước, frontend sau**: backend cũ bỏ qua tham số mới nên kết quả sẽ không được lọc.
Backend mới vẫn chạy đúng với giao diện cũ.
