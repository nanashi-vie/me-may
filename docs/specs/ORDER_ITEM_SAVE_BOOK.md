# Lưu Sách ngoài vào danh sách sách (`ORDER-ITEM-SAVE-BOOK-01`)

Trạng thái: **owner duyệt 20/12/2026**, [plan](ORDER_ITEM_SAVE_BOOK_PLAN.md) đã làm trên `claude/order-save-book`, chờ nghiệm thu.

## Mục đích

Khi thêm Sách ngoài vào đơn, chủ đã gõ tên, thể loại, khối lượng và lô. Tận dụng lần gõ đó để có sẵn một cuốn
trong `/admin/sach`, sau này chỉ bổ sung ảnh, giá rồi đăng (mục đích này do agent suy ra, owner xác nhận "đúng").

Không làm: nhập tồn ngay, gắn dòng đơn với mã MM mới, lưu cho dòng cũ, đăng sách từ đơn.

## Quy tắc đã chốt

1. Hộp Thêm sách, nguồn Sách ngoài, có ô tích **Lưu vào danh sách sách**. Mặc định tắt; tắt lại sau mỗi cuốn, kể cả
   Thêm và nhập tiếp, vì một dòng có thể là cả thùng sách.
2. Chỉ có khi **thêm mới** ở đơn Nháp và Đang keep. Không có ở sửa dòng, Sửa sách đơn Hoàn tất, nhập Excel.
3. Tích rồi lưu thì tạo một mã MM mới, bất kể số lượng dòng:

| Trong đơn | Trong sách |
|---|---|
| Tên sách | Tên sách |
| Thể loại (không bắt buộc) | Thể loại, trống nếu không chọn |
| Trọng lượng (g/quyển) | Khối lượng |
| Lô hàng | Ghi chú nội bộ: `Lô hàng: T11` |
| Giá chốt, số lượng, ngày bán | Không đưa sang |

4. Sách mới tồn 0, trạng thái **Chưa xuất bản** (`ARCHIVED`, `published_at` null). Khách không thấy.
5. Dòng trong đơn vẫn là Sách ngoài (`MANUAL`), không giữ/trừ/hoàn tồn. Sửa, xóa dòng hoặc hủy đơn không đổi cuốn đã lưu.
6. Tên trùng hẳn (chuẩn hóa theo ORDER_ITEMS §2) với sách website thì khóa ô tích, ghi "Đã có sách trùng tên trên
   website". Vẫn thêm được vào đơn như hiện nay. Tên gần giống không chặn.
7. Dòng đơn và sách được lưu cùng lúc: cả hai hoặc không gì. Gửi lại cùng yêu cầu không tạo mã thứ hai.

## Giao diện

Ô tích nằm cuối phần nhập, ngay trên thanh nút: **Lưu vào danh sách sách**, dòng phụ "Chưa xuất bản, tồn 0".
Lưu xong báo `✓ Đã thêm: Totoro · Đã lưu MM-000123 (Chưa xuất bản)`. Đổi sang Sách website thì ẩn ô và không gửi.

## Cách làm đã xét

- **1. Lưu cùng lúc (đã chọn):** không lệch dữ liệu; phải sửa backend và frontend.
- 2. Lưu nối tiếp bằng lượt gọi thứ hai: backend gần như giữ nguyên, nhưng mạng lỗi giữa chừng thì thiếu sách.
- 3. Nút trên dòng đã lưu: dùng được cho đơn cũ, nhưng thêm một bước cho từng cuốn.

## Kỹ thuật

- `POST /orders/{id}/items` nhận `saveToCatalogue` (không bắt buộc). `true` với `CATALOG`, khi sửa dòng hoặc trong
  corrections → 400 `saveToCatalogue`. Không gửi hoặc `false` thì bỏ khỏi fingerprint để giữ tương thích receipt cũ.
- Tạo sách trong transaction của `ITEM_ADD`, dùng lại đường tạo và kiểm tra sách `ARCHIVED` của `BookCommandService`.
  Trước khi tạo, khóa `memay.book-import.titles` và kiểm trùng tên lại; trùng → 400 `saveToCatalogue`, không lưu gì.
- Audit sách `CREATE` ghi nguồn từ đơn và mã đơn. Kết quả trả thêm mã sách vừa tạo, gửi lại vẫn trả đúng mã đó.
- Chỉ OWNER như quyền thêm dòng hiện nay. Không migration, không dependency. Deploy backend trước frontend.

## Nghiệm thu

- Tích và thêm ở đơn Nháp, Đang keep: có dòng Sách ngoài và một mã mới đúng bảng trên, nằm trong lọc Chưa xuất bản.
- Không tích: không tạo sách. Số lượng 5 vẫn một mã. Không thể loại vẫn lưu được.
- Trùng tên: ô khóa; gọi thẳng API cũng bị từ chối và đơn không đổi. Lỗi tạo sách thì không có dòng đơn.
- Gửi lại cùng `requestId` không tạo mã thứ hai. Xóa dòng/hủy đơn giữ nguyên sách.
- Thêm và nhập tiếp tắt ô tích, vẫn giữ lô, ngày bán, thể loại. Màn 375 px không tràn.

Khi xong, gộp quy tắc vào `docs/product/ORDER_ITEMS.md` (sửa câu "MANUAL không tạo book_copy" ở §1) rồi xóa spec này.
