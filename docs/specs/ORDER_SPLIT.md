# Tìm sách trong đơn và tách đơn — spec `ORDER-SPLIT-01`

Trạng thái: **owner duyệt 16/12/2026**, đã code, chờ nghiệm thu; [plan](ORDER_SPLIT_PLAN.md). Nhãn **[đề xuất]** là lựa chọn của
agent, owner chưa nói tới; phần còn lại owner yêu cầu hoặc đã chọn trong phiên 16/12.

## 1. Mục đích

- Đối chiếu nhanh: đơn nhiều dòng thì tìm được cuốn cần xem ngay trong bảng Sách trong đơn.
- Tách đơn: chọn vài cuốn bằng ô tích, chuyển sang một đơn mới của cùng khách, không phải
  xóa rồi nhập lại. Cách hiểu của agent: khách muốn lấy trước một phần, phần còn lại keep tiếp.

Không làm: gộp đơn, chuyển sách sang đơn đã có (23/12 mở ở [ORDER-SPLIT-02](ORDER_SPLIT_EXISTING.md)) hoặc sang khách khác, chia một đơn thành nhiều
kiện, tách đơn Đang đóng gói/Hoàn tất/Đã hủy, đổi cách tính phí ship.

## 2. Các cách đã cân nhắc

| Vấn đề | Cách | Được / mất |
|---|---|---|
| Tiền đã nhận | **A. Chuyển tiền theo sách (owner chọn 16/12)** | Hai đơn đúng số dư, COD đúng; thêm loại giao dịch và migration |
| | B. Tiền ở lại đơn cũ | Ít việc; đơn cũ báo Cần hoàn, đơn mới báo Còn thu, dễ thu COD nhầm |
| Chuyển sách | **Chuyển dòng và phần giữ tồn trong một transaction** | Tồn bán được không đổi lúc nào; cần API riêng |
| | Xóa ở đơn cũ rồi thêm vào đơn mới | Dùng API sẵn có; sách bị nhả ra kho giữa chừng, lỗi giữa chừng thì mất sách khỏi đơn |

## 3. Ô tìm sách

- Ô nhỏ cạnh tiêu đề "Sách trong đơn", nhãn và placeholder "Tìm sách trong đơn", có nút xóa.
  Lọc ngay trên trình duyệt, không gọi API.
- Khớp tên sách, mã MM, lô hàng. Bỏ dấu, đ→d, không phân biệt hoa/thường; nhiều từ thì phải
  có đủ mọi từ, thứ tự nào cũng được.
- Có ở mọi trạng thái đơn, dùng được khi đang Đối chiếu sách và khi Sửa sách trong đơn.
- Đang lọc thì hiện "3/18 dòng" (`aria-live="polite"`); không khớp thì "Không có sách khớp" kèm
  Xóa tìm. Tổng quyển, gram, tiền và số đã đối chiếu luôn tính cả đơn.
- Esc trong ô xóa từ khóa. Đổi sang đơn khác thì xóa từ khóa; tải lại cùng đơn thì giữ.
- Thêm hoặc sửa một dòng không khớp từ khóa thì xóa từ khóa để dòng đó hiện và được tô sáng.
- Đơn chưa có sách thì ẩn ô.

## 4. Tách đơn — giao diện

### 4.1 Chọn sách

- Chỉ đơn **Nháp** và **Đang keep** có cột ô tích ở đầu bảng. Đơn Đang đóng gói phải Mở lại trước.
- Ẩn ô tích khi đang Đối chiếu sách; bật đối chiếu thì bỏ các dòng đã chọn **[đề xuất]**.
- Ô tích ở tiêu đề chọn mọi dòng **đang hiện**. Đổi từ khóa tìm không làm mất dòng đã chọn.
- Có dòng được chọn thì hiện thanh, cùng kiểu thanh chọn nhiều sách ở `/admin/sach`:
  `Đã chọn 3 dòng · 120.000đ · 681 g  [Tách sang đơn mới] [Bỏ chọn]`. Thiếu gram ở một dòng
  thì ghi "Chưa đủ trọng lượng". Có dòng đã chọn bị ẩn do tìm kiếm thì ghi thêm "(N dòng đang ẩn)".
- Các nút bị khóa khi đang lưu hoặc có yêu cầu chưa rõ kết quả, như nút Thêm sách. Bill đang sửa
  dở chưa lưu thì không mở hộp tách, báo lưu hoặc hoàn tác bill trước.

### 4.2 Hộp xác nhận

```
Tách 3 cuốn sang đơn mới
Khách: <tên khách> · đơn mới giữ trạng thái Đang keep, hạn 30/12/2026

A squash and the squeeze      16.000đ   Tách [1] / 1
Set donkey (2 cuốn)           60.000đ   Tách [1] / 2
…
Chuyển tiền đã nhận sang đơn mới  [ 500.000 ] đ
                    Đơn DH-000149      Đơn mới
Tiền sách                700.000đ     500.000đ
Đã nhận                  700.000đ     500.000đ
Còn thu                        0đ           0đ
                                  [Hủy]  [Tách đơn]
```

- Mỗi dòng có số cuốn cần tách, mặc định toàn bộ số lượng của dòng; từ 1 tới số lượng đó.
- Đơn cũ phải còn ít nhất một cuốn; chọn hết thì khóa nút và giải thích tại chỗ.
- Ô tiền chỉ hiện khi đơn cũ đang giữ tiền. Số điền sẵn =
  `min(tiền sách tách, max(0, đã nhận − tiền sách còn lại − phí ship đã lưu của đơn cũ))`;
  phí ship chưa nhập coi là chưa cộng. Đổi số cuốn thì tính lại, trừ khi chủ đã tự sửa số tiền.
  Cho nhập 0 tới số đơn cũ đang giữ.
- Bảng so sánh cập nhật theo số đang nhập; dư thì hiện "Cần hoàn" thay cho "Còn thu".
- Không bắt lý do: không có cuốn nào bị bỏ **[đề xuất]**. Không cần PIN chủ.
- Esc/Hủy đóng hộp, giữ các dòng đã chọn, trả focus về nút. Lỗi giữ nguyên nội dung hộp;
  lỗi mạng thì gửi lại cùng `requestId`.
- Xong thì ở lại đơn cũ, bỏ chọn, hiện dòng thông báo ngay trong card Sách trong đơn (toast chung không có link): "Đã tách 3 cuốn sang DH-000150" có link
  **Mở đơn mới**, tắt được **[đề xuất]**. Link cũng có trong lịch sử xử lý của cả hai đơn.

## 5. Tách đơn — quy tắc dữ liệu

### 5.1 Đơn mới

| Phần | Giá trị |
|---|---|
| Khách, người nhận, SĐT, địa chỉ, hãng vận chuyển | Chép từ đơn cũ, gồm cả snapshot khách; không đổi hồ sơ khách |
| Trạng thái | Như đơn cũ (Nháp hoặc Đang keep) |
| Keep | Chép ngày bắt đầu, hạn và số lần gia hạn; trần 30 ngày vẫn tính từ ngày bắt đầu cũ |
| Cọc tối thiểu | Không kiểm ở bước tách, kể cả khi một trong hai đơn còn dưới 100.000đ |
| Phí ship, COD, hình thức thu, mã vận đơn, khai giá | Trống hoặc mặc định như đơn mới; COD cần xem lại |
| Ngày tạo, người tạo | Lúc tách, người tách |

Khách đã lưu trữ vẫn tách được đơn đang xử lý. Đơn quá hạn keep vẫn tách được và đơn mới cũng quá hạn.

### 5.2 Dòng sách

- Tách cả dòng: chuyển chính dòng đó sang đơn mới, giữ ID. Tách một phần: đơn cũ giảm số lượng,
  đơn mới có dòng mới chép mọi thông tin.
- Giữ nguyên giá chốt, gram, ngày bán, lô, thể loại, nhãn Flash Sale, xác nhận trùng tên, người và
  giờ thêm, dấu đã đối chiếu. Không hỏi lại trùng tên và không kiểm lại Flash Sale.
- Vì giữ ngày bán nên card Sách bán trong ngày không đổi về số cuốn, tiền và gram; chỉ số đơn có thể tăng.
- File Excel xuất trước khi tách: dòng đã chuyển sẽ báo "Mã dòng thuộc đơn khác" theo quy tắc hiện có.

### 5.3 Tồn kho

- Đang keep: phần giữ của mỗi mã MM giảm ở đơn cũ và tăng ở đơn mới đúng số đã tách. Tổng đang giữ
  và số còn bán không đổi, nên không gọi nhả tồn/trừ tồn và không báo thiếu hàng.
- Một mã có thể nằm ở nhiều dòng và ở cả hai đơn sau khi tách; phần giữ từng đơn phải bằng tổng các dòng.
- Nháp chưa giữ tồn: chỉ chuyển dòng.

### 5.4 Cân nặng, phí ship, COD

- Cả hai đơn tính lại cân nặng kiện theo sách. Đơn cũ đã nhập cân tay thì giữ số và bật cần xem lại.
- Đơn cũ giữ phí ship đã lưu; tab Xuất bill hiện "Theo chính sách: X [Áp dụng]" như khi xóa sách. Vì chính sách
  tính theo tiền sách từng đơn, mỗi đơn sau khi tách có thể phải chịu ship riêng: chủ tự quyết trên bill.
- COD của đơn cũ bật cần xem lại.

### 5.5 Chuyển tiền

- Hai loại giao dịch mới, luôn tạo thành cặp cùng số tiền trong cùng transaction:
  `TRANSFER_OUT` ở đơn cũ, `TRANSFER_IN` ở đơn mới. Số tiền 0 thì không tạo.
- Đã nhận = Nhận cọc + Chuyển vào − Hoàn tiền − Chuyển ra, bỏ giao dịch đã vô hiệu. Áp cho **mọi** chỗ
  tính tiền: chi tiết, danh sách đơn, COD, kiểm cọc, bàn giao và điều kiện Thùng rác.
- Lịch sử thu/hoàn ghi "Chuyển sang DH-000150" / "Chuyển từ DH-000149" có link; cột ảnh bill ghi "—".
  Ảnh bill gốc vẫn ở đơn cũ.
- `POST /payments` không nhận hai loại này (400 `transactionType`); chỉ thao tác tách tạo được.
- **Vô hiệu** một bên thì vô hiệu cả cặp, cùng lý do, và cả hai đơn tăng version, COD cần xem lại
  **[đề xuất]**. Từ chối nếu đơn nhận sẽ bị âm tiền (đã hoàn một phần) hoặc đơn kia đang ở
  Thùng rác/đã xóa: 409 `transfer_locked`, lời báo nêu mã đơn kia. Hộp xác nhận nói rõ ảnh hưởng hai đơn.
- Hủy đơn mới không tự trả tiền về đơn cũ: chủ vô hiệu khoản chuyển, hoặc Hoàn tiền cho khách.

### 5.6 Lịch sử

Mỗi đơn có một ghi chú `ORDER_SPLIT`: đơn cũ "Tách sang DH-…: <tên> ×SL; …", đơn mới "Tách từ DH-…: …",
kèm số tiền chuyển; tối đa 1000 ký tự, dài quá thì cắt phần tên sách và giữ mã đơn. Audit ghi đủ hai đơn.

## 6. API và lưu trữ

- `POST /api/v1/admin/orders/{id}/split`, chỉ OWNER:
  `{version, requestId, items:[{itemId, quantity}], transferAmount}`.
- Trả kết quả của đơn cũ như các thao tác khác, thêm `createdOrder {id, orderCode}`. Gửi lại cùng yêu
  cầu trả cùng đơn mới, không tạo đơn thứ hai; kết quả cũ đã lưu không có trường này vẫn đọc được.
- Lỗi: 400 `items` (trống, lặp dòng, hết sách đơn cũ), 400 `items[i].quantity`, 400 `transferAmount`
  (âm hoặc vượt số đang giữ), 404 dòng không thuộc đơn, 409 `version_conflict`, 409 `transition_conflict`.
- Một transaction: lỗi ở bất kỳ bước nào thì không có đơn mới và đơn cũ không đổi.
- Khóa đơn cũ trước rồi sách theo ID tăng dần như hiện nay. Vô hiệu cặp chuyển tiền khóa hai đơn theo
  ID tăng dần trước mọi thao tác khác để hai yêu cầu cùng lúc không khóa chéo.
- Migration **V53**: mở rộng loại giao dịch; thêm mã cặp dùng chung và mã đơn kia (lưu chữ, không khóa
  ngoại để xóa vĩnh viễn một đơn không bị chặn); ràng buộc hai cột bắt buộc với giao dịch chuyển và
  trống với giao dịch khác. Không sửa dữ liệu cũ.
- Đơn Nháp nhận tiền chuyển được coi là có giao dịch: không đổi khách, không vào Thùng rác như quy tắc hiện có.

## 7. Nghiệm thu

1. Tìm không dấu theo tên, mã, lô; tổng của đơn không đổi; đối chiếu và sửa sách vẫn đúng dòng khi đang lọc.
2. Chọn hai dòng, tìm từ khác, chọn thêm một dòng: tách đủ ba dòng.
3. Đang keep: tách cả dòng và một phần dòng, sách website lẫn sách ngoài, một mã ở nhiều dòng. Số còn bán không
   đổi; hủy từng đơn sau đó trả đúng phần tồn của đơn đó.
4. Đơn 1.200.000đ trả đủ, tách 500.000đ: điền sẵn 500.000đ, hai đơn đều Còn thu 0đ.
5. Đơn 1.200.000đ cọc 100.000đ, tách 500.000đ: điền sẵn 0đ, đơn mới vẫn Đang keep, cùng hạn.
6. Đơn cũ có phí ship đã lưu: số điền sẵn chừa lại phí ship.
7. Không tách được hết sách; đơn Đang đóng gói, Hoàn tất, Đã hủy bị chặn cả ở giao diện lẫn API; STAFF 403.
8. Gửi lại cùng yêu cầu không tạo đơn thứ hai; version cũ 409; lỗi giữa chừng không để lại gì.
9. Danh sách, chi tiết, COD và Thùng rác cùng một số đã nhận; hủy đơn đã chuyển hết tiền ra thì vào được Thùng rác.
10. Vô hiệu chuyển tiền trả lại đúng hai đơn; đơn mới đã hoàn tiền thì bị từ chối; hai phía bấm cùng lúc chỉ một lần có hiệu lực.
11. Hai đơn sau tách chốt, đối chiếu, bàn giao và Hoàn đơn độc lập.
12. Bàn phím: chọn dòng, mở/đóng hộp, focus đúng; màn hẹp bảng cuộn trong khung như hiện nay.

Kiểm bằng test PostgreSQL thật cho transaction, tồn, tiền và chạy đồng thời; test frontend; build; chạy thử trình
duyệt local bằng dữ liệu giả. Deploy backend (V53) trước frontend. Sau khi đã có giao dịch chuyển, bản backend
cũ không đọc được loại mới, nên chỉ sửa tiến, không quay lui backend.

Khi xong, gộp contract vào [ORDER_ITEMS](../product/ORDER_ITEMS.md), [ORDER_PAYMENTS](../product/ORDER_PAYMENTS.md),
[ORDERS](../product/ORDERS.md) và [TRASH](../product/TRASH.md) rồi xóa spec theo quy tắc tài liệu.
