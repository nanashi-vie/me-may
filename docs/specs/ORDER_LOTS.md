# Danh sách Lô hàng có quản lý (`ORDER-LOT-LIST-01`)

Trạng thái: **owner duyệt 20/12/2026**, [plan](ORDER_LOTS_PLAN.md) đã làm trên `claude/order-lots`, chờ nghiệm thu.

## Mục đích

Lô gõ nhầm còn nằm trong gợi ý và tách đôi số liệu (ví dụ `T7 - 2026` và `T7- 2026`). Chủ cần xóa được lô sai, và
gõ nhầm không còn tự thành lô mới. Hiện gợi ý lấy thẳng từ `order_items.lot_label`, chưa có danh sách lô.

Không làm: ngày/tiền nhập, chi phí theo lô (`EXPENSES-01`), gắn lô vào sách, tự gộp hàng loạt, hoàn tác gộp.

## Quy tắc đã chốt

1. Có danh sách lô chính thức. Dòng sách chỉ nhận lô trong danh sách; vẫn bắt buộc lô như ORDER_ITEMS §4.
2. Muốn có lô mới phải bấm **+ Tạo lô mới**, ở ô Lô hàng trong hộp Thêm/Sửa sách hoặc ở Quản lý lô.
3. Tên chỉ khác dấu cách, gạch, dấu câu so với lô đã có thì hỏi "Đã có T7 - 2026, dùng lô này?"; chủ vẫn tạo riêng được.
   Cùng lô theo quy tắc hiện tại (khác hoa/thường, thừa khoảng trắng) thì dùng luôn lô đã có, không tạo.
4. **Xóa**: lô chưa có sách thì xóa sau một lần xác nhận. Lô đã có sách thì phải chọn lô đúng để **Gộp và xóa**.
5. **Đổi tên**: mọi dòng mang lô đó đổi theo. Tên mới là lô khác đã có thì báo dùng Gộp.
6. Gộp và đổi tên áp dụng cho mọi dòng: đơn mọi trạng thái, đã hủy, trong Thùng rác. Không đổi tiền, tồn, ngày bán,
   đối chiếu sách. Không hoàn tác; hộp xác nhận ghi rõ số cuốn và tên hai lô; lưu lại người làm, lúc nào.
7. Khi bắt đầu, mọi lô đang dùng được đưa vào danh sách, kể cả lô gõ nhầm. Hệ thống không tự gộp.
8. Nhập lại Excel gặp lô chưa có: dòng đó báo lỗi "Chưa có lô …, tạo trong Quản lý lô", dòng khác vẫn nhập.
9. `Lô hàng: …` đã chép vào ghi chú nội bộ của sách (`ORDER-ITEM-SAVE-BOOK-01`) không đổi theo.

## Giao diện

- **Quản lý lô**: nút cạnh Xuất Excel ở `/admin/orders`, chỉ OWNER, mở hộp thoại có ô tìm, số cuốn từng lô, Đổi tên, Xóa.
  Lô dùng gần nhất lên đầu; lô chưa dùng xếp theo lúc tạo.
- **Ô Lô hàng**: bấm vào hiện các lô dùng gần nhất, gõ để lọc không dấu trên toàn bộ danh sách, dùng phím như ô Thể loại.
  Không khớp thì hiện `+ Tạo lô mới "…"`; chữ chưa thuộc lô nào báo lỗi tại ô, không lưu được. Vẫn điền sẵn lô của dòng
  trước trong đơn. Tạo lô xong mà hủy thêm sách thì lô vẫn còn, xóa được ở Quản lý lô.
- Đang lọc theo lô vừa bị gộp hoặc đổi tên thì bộ lọc chuyển sang lô đích và tải lại số liệu.

## Cách làm đã xét

- 1. Giữ gợi ý từ lịch sử, thêm nút gộp: gọn nhất, nhưng vẫn là lịch sử và không tạo lô trước được.
- **2. Danh sách lô riêng, dòng sách giữ tên lô (đã chọn):** siết đúng ý owner; lọc, card, Excel gần như giữ nguyên.
- 3. Dòng sách liên kết bằng ID: phải sửa mọi nơi đọc lô, rủi ro cao hơn mà chủ không thấy khác.

## Kỹ thuật

- Migration chỉ thêm bảng `order_lot(id, name ≤60, key UNIQUE, created_at, created_by)`; `key` theo `OrderLots.key`. Nạp từ
  các `lot_label` đang có, tên là cách viết dùng gần nhất. Không sửa `order_items`. Số hiệu là số trống kế tiếp lúc
  code; COMBO và VISUAL_SEARCH cũng đang dự kiến V55, nên việc merge sau phải đổi số.
- `OrderDraftService` (thêm, sửa, corrections, sửa đơn Hoàn tất qua Excel) tra lô theo `key`, không có → 400 `lotLabel`, và
  ghi tên chuẩn trong danh sách. Dòng không đổi lô vẫn qua vì lô đã được nạp. Tách đơn chép nguyên lô.
- Preview Excel kiểm cùng quy tắc; lô chỉ khác cách viết không tính là thay đổi.
- API OWNER: `GET /orders/lots` giữ dạng cũ cho ô nhập và bộ lọc; thêm đọc danh sách kèm số cuốn, tạo, đổi tên, xóa/gộp. Tên gần giống →
  409 kèm lô đã có, gửi lại với xác nhận thì tạo. Số cuốn là tổng số lượng của mọi dòng mang lô.
- Gộp trong một transaction: khóa danh sách lô, đổi `lot_label`, xóa lô nguồn, ghi audit (tên cũ, tên mới, số dòng, số cuốn). Mọi
  thao tác ghi dòng sách giữ khóa chia sẻ của danh sách, nên lô vừa gộp không thể quay lại. Số cuốn khác số chủ đã xem → 409, hỏi lại.
- Không tăng version đơn khi gộp: form đang mở mang lô cũ sẽ bị từ chối ở ô Lô hàng, không ghi đè được.
- Không dependency mới. Deploy backend trước frontend; frontend cũ gõ lô mới sẽ nhận lỗi tại ô tới khi lên bản mới.

## Nghiệm thu

- Sau migration, danh sách đủ mọi lô đang dùng và số liệu theo lô không đổi.
- Gõ lô lạ không lưu được; tạo mới thì được. `T7-2026` hỏi dùng `T7 - 2026`; `t7 - 2026` dùng luôn lô đó.
- Gộp `T7- 2026` vào `T7 - 2026`: tên sai mất khỏi ô nhập, bộ lọc, card và đơn Hoàn tất; số cuốn, tiền, khối lượng bằng
  tổng hai lô trước đó; tiền và tồn không đổi. Khôi phục đơn từ Thùng rác cũng mang lô đúng.
- Hai tab: một tab gộp, tab kia lưu lô cũ → bị từ chối. STAFF nhận 403.
- Excel: dòng lô lạ bị bỏ qua kèm lý do, dòng khác nhập được. Màn 375 px không tràn, dùng được bằng bàn phím.

Làm trước `ORDER-ITEM-SAVE-BOOK-01` vì cùng sửa hộp Thêm sách. Khi xong, gộp vào `docs/product/ORDER_ITEMS.md` §4, §6 rồi xóa spec.
