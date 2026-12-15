# Spec Sửa sách trong đơn đã Hoàn tất (`ORDER-CORRECT-01`)

Trạng thái: **owner duyệt 14/12/2026, đã triển khai trên `claude/order-corrections` (15/12)**; contract đã gộp vào ORDER_ITEMS §1.1, chờ owner nghiệm thu. Khi xong, gộp quy tắc vào
[ORDER_ITEMS §1.1](../product/ORDER_ITEMS.md#11-sửa-sách-trong-đơn-đã-hoàn-tất-owner-duyệt-14122026-thay-bản-1112)
(thay toàn bộ mục đó) và [ORDERS §3](../product/ORDERS.md#3-trạng-thái-và-thao-tác), bằng chứng vào
VERIFICATION/DEV_LOG rồi xóa file này.

## 1. Mục đích

Đơn đã Hoàn tất (đã tới tay khách hoặc khách đã lấy) đôi khi không khớp số sách khách thực nhận.
Chủ cần sửa đơn cho khớp để doanh thu, Sách bán trong ngày, Excel và tồn website đúng.
Hiện chỉ đơn Khách tự lấy sửa được, và chỉ sửa giá/gram/ngày bán/lô/tên; đơn gửi hãng đã tới tay
khách không có đường sửa nào ngoài Hoàn đơn cả đơn.

Trường hợp thực tế (owner 14/12/2026):

1. **Thiếu vì tiệm quên đóng gói**: cuốn còn ở tiệm → bớt số lượng hoặc bỏ dòng, cộng lại tồn.
2. **Dư vì bỏ nhầm thêm, khách giữ và trả tiền** → thêm dòng hoặc tăng số lượng, trừ tồn.
   Khách gửi trả cuốn dư thì đơn không đổi.
3. **Gửi nhầm sách** (đơn ghi A, khách nhận B): tiệm gửi lại A, khách luôn được freeship. Đơn đúng
   nên không sửa dòng; việc gửi lại làm ngoài app (app đã bỏ "gửi lại" từ 26/11). Cuốn B nằm ở
   khách tới khi trả; chủ tự chỉnh tồn tay nếu muốn. Phí ship khách gửi trả B: **gác lại**.
   Nếu khách giữ luôn B: trong cùng một lần sửa, bỏ A và thêm B.

Thất lạc khi vận chuyển hiếm: bớt sách luôn cộng lại tồn; cuốn thật sự mất thì chủ chỉnh tồn tay.

## 2. Đã chốt với owner

- Áp cho **mọi đơn Hoàn tất**: Khách tự lấy và gửi J&T/SPX. Đã hủy/Đã hoàn đơn vẫn khóa; Đang đóng
  gói vẫn dùng Mở lại như cũ.
- Vào bằng mục **Sửa sách trong đơn** trong menu 3 chấm (cạnh Mở lại đơn đã chốt, Sửa mã vận đơn).
- Chế độ sửa ngay trên trang đơn; mọi thay đổi **chưa lưu** tới khi bấm **Xong, nhập lý do**. Hộp tóm
  tắt hiện từng thay đổi, tồn cộng/trừ, tiền; nhập **một lý do**; lưu **một lần**, tất cả hoặc không gì.
- Nút **Sửa** riêng trên dòng của đơn Khách tự lấy Hoàn tất bị **bỏ**, gộp vào đây; **dọn sạch** code,
  test và tài liệu của cách cũ.
- Không đổi: ngày hoàn tất, mã vận đơn, COD đã khai và snapshot lần giao, dấu đối chiếu của dòng cũ,
  giao dịch tiền. Chủ tự ghi Nhận cọc/Hoàn tiền theo số Còn thu/Cần hoàn, kể cả đơn COD.
- Doanh thu Tổng quan tự tính lại ở ngày hoàn tất cũ (đang tính theo `completed_at` + tổng đơn).
- Không có nút Đổi sách: đổi A→B là bỏ A + thêm B trong cùng lần sửa.
- Không cần PIN; ai đang được sửa đơn thì được dùng.

## 3. Màn hình

```
⋮  Mở lại đơn đã chốt      (khi đủ điều kiện như cũ)
   Sửa mã vận đơn          (đơn gửi hãng)
   Sửa sách trong đơn      (mọi đơn COMPLETED)

[Đang sửa sách trong đơn — thay đổi chưa được lưu]      [Hủy] [Xong, nhập lý do]
  Cuốn A   x1   120.000đ   [Sửa] [Xóa]      ← dòng đã xóa: gạch ngang + [Hoàn tác]
  Cuốn C   x2 → x1          [Sửa] [Xóa]      ← dòng đã sửa: đánh dấu "Đã sửa"
  Cuốn B   x1    95.000đ   Mới [Sửa] [Xóa]  ← dòng mới
  + Thêm sách
```

- Trong chế độ sửa, các nút khác làm đổi đơn (Hoàn đơn, menu 3 chấm, ghi tiền, đối chiếu) tạm ẩn
  hoặc khóa; thoát chế độ thì hiện lại.
- **Thêm sách** và **Sửa** mở đúng form dòng sách hiện có (gợi ý tên, thể loại, lô, sách website/ngoài,
  tăng tồn nhanh), nhưng form trả dòng về trang thay vì gọi API.
- Sửa dòng cũ: đơn giá, **số lượng**, gram/quyển, ngày bán, lô; sách ngoài thêm tên, thể loại. Không đổi
  sách/nguồn của dòng (đổi sách = xóa + thêm).
- Dòng mới: như thêm dòng thường; Ngày bán mặc định **hôm nay**, sửa được (không sau hôm nay).
- Xóa dòng mới chưa lưu thì bỏ hẳn; xóa dòng cũ thì gạch ngang, có Hoàn tác.
- **Hủy**, hoặc rời trang/đóng tab khi có thay đổi, hỏi xác nhận bỏ thay đổi.
- **Xong, nhập lý do** (khóa khi chưa có thay đổi) mở hộp tóm tắt:
  - từng thay đổi: Thêm / Bỏ / Sửa `field cũ → mới`;
  - sách website: tồn còn bán `cũ → mới` của từng mã MM;
  - Tổng đơn `cũ → mới`, Đã nhận, **Còn thu** hoặc **Cần hoàn**;
  - ô **Lý do sửa** bắt buộc, tối đa 300 ký tự; nút Lưu.
- Lưu lỗi: giữ nguyên chế độ sửa và mọi thay đổi, báo lỗi trong hộp; `stock_conflict`/`stock_changed`
  nêu tên sách; xung đột phiên bản đơn yêu cầu tải lại (mất thay đổi, báo rõ trước khi tải).
- Lưu xong: thoát chế độ sửa, đơn tải lại, thông báo ngắn.

## 4. Quy tắc lưu (backend)

Một lệnh mới, một transaction, khóa đơn và các sách website liên quan theo thứ tự id như hiện nay.

- Chỉ đơn `COMPLETED`, không trong Thùng rác; khác → 409 `transition_conflict`.
- Kiểm phiên bản đơn và `requestId` như các lệnh khác (gửi lại cùng request không áp hai lần).
- Lý do bắt buộc ≤300 ký tự; phải có ít nhất một thay đổi thật → 400 field `reason`.
- Sau khi áp, đơn **phải còn ít nhất một dòng** → 400 (bỏ hết thì dùng Hoàn đơn).
- Validate từng dòng như thêm/sửa dòng hiện có: giá, số lượng ≥1, gram bắt buộc, ngày bán, lô ≤60,
  thể loại chỉ cho sách ngoài, xác nhận trùng tên sách ngoài, giá flash sale. Lỗi trả kèm vị trí thay
  đổi để form chỉ đúng dòng.
- **Tồn sách website** tính theo chênh lệch mỗi mã MM giữa trước và sau (cộng mọi dòng cùng mã):
  - giảm → cộng lại vào tồn còn bán (cả khi sách đã vào Thùng rác);
  - tăng → phải đủ tồn còn bán, thiếu → 409 `stock_conflict`; không thêm được sách trong Thùng rác
    (409 `book_trashed`); tăng tồn nhanh áp trước khi trừ, lệch → 409 `stock_changed`.
  - Reservation `CONSUMED` của đơn cập nhật theo số mới (về 0 thì bỏ), để Mở lại và Hoàn đơn sau đó
    vẫn khớp dòng sách.
- **Dấu đối chiếu** (gọi của agent): lần sửa ghi đúng số sách khách thực nhận, nên dòng mới và dòng được
  tăng số lượng được đánh dấu đã đối chiếu (actor, thời điểm lưu); dòng khác giữ dấu cũ. Nhờ vậy Mở lại
  rồi Hoàn tất lại không bị chặn `books_unchecked`. Không đặt lại cờ cần xem lại cân nặng/COD, không đổi
  cân nặng kiện đã chốt.
- **Tăng tồn nhanh** (gọi của agent): dùng được cho dòng mới và cho dòng cũ tăng số lượng; mỗi thay đổi
  có thể kèm `addStock`/`expectedStock`/`expectedReserved` theo đúng quy tắc [ORDER_ITEMS §7](../product/ORDER_ITEMS.md#7-tăng-tồn-nhanh-khi-thêm-sách-website-owner-duyệt-11122026).
- **Giá flash sale** (gọi của agent): đơn Hoàn tất không kiểm chiến dịch đang chạy; giá là số chủ nhập.
  Dòng cũ giữ liên kết chiến dịch khi giá không đổi, đổi giá thì bỏ liên kết; dòng mới không liên kết.
- **Reservation lệch dữ liệu cũ** (gọi của agent): tồn chỉ đổi theo chênh lệch dòng trước/sau; sau đó
  reservation `CONSUMED` được ghi lại đúng bằng các dòng, kể cả khi trước đó đã lệch (đơn cũ, V39).
  Trước release chạy truy vấn đếm đơn Hoàn tất có reservation lệch để biết số đơn bị ảnh hưởng.
- Ghi chú đơn **một** dòng `ORDER_CORRECTED`: lý do + danh sách thay đổi (rút gọn tên); dài quá giới
  hạn ghi chú thì cắt phần danh sách, giữ đủ lý do. Audit một mutation `ORDER_CORRECT`.
- Ghi chú `ITEM_CORRECTED` cũ vẫn hiện trong lịch sử như văn bản; không migrate.
- Nhập lại đơn bằng Excel vẫn từ chối đơn Hoàn tất (không đổi).

## 5. Dọn cách cũ

- Backend: bỏ nhánh `correctable`/`correcting` trong `OrderDraftService.writeItem`; `PATCH /items/{id}`
  trên đơn COMPLETED trả 409 `transition_conflict` như mọi đơn đã chốt.
- Frontend: bỏ `correctable` (order-values), `correcting()`/`correctedTotal()` và nhãn "Lý do sửa" trong
  form dòng, nút Sửa trên dòng đơn Hoàn tất; phần tính Còn thu/Cần hoàn chuyển sang hộp tóm tắt mới.
- Test của cách cũ: viết lại cho lệnh mới hoặc xóa. Tài liệu: thay ORDER_ITEMS §1.1, sửa câu COMPLETED
  ở ORDERS §3, các mục verification nhắc tới cách cũ.

## 6. Ngoài phạm vi

Ghi lần gửi lại/phí ship gửi bù hoặc khách gửi trả; tự tạo giao dịch tiền; sửa đơn Đã hủy/Đã hoàn đơn;
đổi thông tin người nhận/vận chuyển qua chế độ này; Nhập lại Excel cho đơn Hoàn tất.

## 7. Kiểm tra nghiệm thu

- Đơn J&T Hoàn tất: bớt 1 cuốn website → tồn +1, Tổng giảm, Cần hoàn đúng; Mở lại (nếu đủ điều kiện)
  và Hoàn đơn sau đó chạy đúng với số mới.
- Thêm 1 cuốn website còn tồn → tồn −1; hết tồn → lỗi, dùng tăng tồn nhanh rồi lưu được.
- Bỏ A + thêm B một lần lưu, một lý do, một ghi chú; doanh thu ngày hoàn tất cũ đổi theo.
- Hủy chế độ sửa → không có gì đổi. Hai tab cùng sửa → tab sau bị từ chối, không mất dữ liệu đã lưu.
- Đơn Khách tự lấy Hoàn tất không còn nút Sửa trên dòng; sửa qua menu 3 chấm.
