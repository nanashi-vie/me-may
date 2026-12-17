# Đơn Nháp trừ tồn ngay (`ORDER-DRAFT-HOLD-01`)

Owner duyệt 17/12/2026. Thay quy tắc "DRAFT chưa giữ tồn" ở [ORDERS §9](../product/ORDERS.md) và
[ORDER_ITEMS §1, §7](../product/ORDER_ITEMS.md).

## Mục đích

Một cuốn không nằm cùng lúc ở hai đơn: MM-000121 đã keep ở đơn khác nhưng vẫn có trong một đơn Nháp. Sách website vào
đơn Nháp thì trừ tồn ngay. Đang keep từ nay chỉ còn nghĩa nhận cọc và tính hạn.

## Quy tắc

| Thao tác ở đơn Nháp | Tồn còn bán |
|---|---|
| Thêm sách, tăng số lượng | Trừ ngay; không đủ → 409 `stock_conflict`, không lưu gì |
| Giảm số lượng, xóa dòng, hủy đơn | Trả lại ngay |
| Chuyển sang keep hoặc chốt bill | Không trừ lần hai; trừ nốt sách đang Thiếu tồn, không đủ thì từ chối |
| Tách đơn | Phần giữ đi theo dòng, tồn không đổi |
| Vào Thùng rác | Trả tồn |
| Khôi phục | Trừ lại; mã nào không đủ thì ở lại đơn với nhãn Thiếu tồn |

- **Thiếu tồn** tính theo mã MM trong đơn Nháp: hoặc giữ đủ mọi cuốn của mã đó, hoặc không giữ cuốn nào. Nhãn đỏ cạnh
  tên sách ở bảng Sách trong đơn. Đơn vẫn thêm/sửa/xóa dòng khác bình thường.
- Mỗi lần sửa sách của đơn Nháp, hệ thống thử giữ lại các mã đang Thiếu tồn; vẫn thiếu thì bỏ qua, không báo lỗi.
  Riêng mã vừa thêm/tăng số lượng phải đủ.
- Tăng tồn nhanh ở đơn Nháp: số thiếu = số lượng đang nhập + các dòng cùng mã **đang Thiếu tồn** − còn bán.
- Sách trong đơn Nháp tính vào "Đã giữ", hiện Hết hàng trên web khi còn bán 0, và không vào Thùng rác được.
- **Không tự nhả:** đơn Nháp không có hạn; chủ tự hủy hoặc xóa. Tab Chờ xử lý vẫn xếp đơn cũ nhất lên đầu.
- Đơn Nháp có sẵn khi deploy: trừ theo thứ tự đơn tạo trước; mã không đủ hoặc sách trong Thùng rác thành Thiếu tồn.
  Đơn Nháp đang ở Thùng rác không trừ.
- Sách ngoài không đổi.

## Không làm

Tự nhả theo ngày, cảnh báo đơn Nháp để lâu, bỏ trạng thái Nháp, đổi quy tắc cọc/hạn keep.

## Cách làm đã cân nhắc

1. **Dùng lại `order_reservation` cho đơn Nháp** (chọn): keep đã trừ/trả đúng từng cuốn, nên mọi nơi đọc "Đã giữ" và chặn
   Thùng rác tự đúng.
2. Bỏ bước Nháp, tạo đơn là keep: vướng cọc và hạn 14 ngày.
3. Chỉ cảnh báo khi sách nằm ở đơn Nháp khác: hai đơn vẫn có thể cùng ghi một cuốn.

## Nghiệm thu

- Hai đơn Nháp cùng thêm cuốn cuối: một đơn được, đơn kia báo hết; trang public hiện Hết hàng.
- Xóa dòng, giảm, hủy, đưa vào Thùng rác đều trả đúng số cuốn, đúng một lần; keep và chốt bill không đổi tồn.
- Đơn có cuốn Thiếu tồn vẫn thêm được sách ngoài; keep bị chặn tới khi cuốn đó đủ tồn hoặc bị bỏ ra.
