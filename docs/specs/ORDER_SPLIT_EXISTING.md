# Tách sách sang đơn đã có — spec `ORDER-SPLIT-02`

Trạng thái: **owner duyệt 23/12/2026**, đang code; [plan](ORDER_SPLIT_EXISTING_PLAN.md). Mục đánh dấu **[đề xuất]** là lựa chọn
của agent, đã nêu khi xin duyệt.

Mở rộng [ORDER-SPLIT-01](ORDER_SPLIT.md): thay câu "không chuyển sách sang đơn đã có". Quy tắc nào không nhắc ở đây thì
giữ theo [ORDER_ITEMS §9.2](../product/ORDER_ITEMS.md#92-tách-sang-đơn-mới-hoặc-đơn-đã-có) và
[ORDER_PAYMENTS](../product/ORDER_PAYMENTS.md#chuyển-tiền-khi-tách-đơn-owner-16122026).

## 1. Mục đích

Đã tách đơn nhưng sót một cuốn: chuyển tiếp cuốn đó sang đơn vừa tạo, không phải xóa ở đơn này rồi nhập lại ở đơn kia.

Không làm: chuyển sang khách khác; gộp đơn (chuyển hết sách); chuyển vào đơn Đang đóng gói, Hoàn tất, Đã hủy; cộng số
lượng vào dòng có sẵn.

## 2. Quyết định owner chốt 23/12/2026

| Vấn đề | Chốt |
|---|---|
| Đơn đích | Mọi đơn chưa chốt của **cùng khách**, đơn tạo gần nhất ở trên |
| Trạng thái đích | Nháp hoặc Đang keep, chuyển chéo được. Đang đóng gói hiện nhưng khóa, phải Mở lại trước |
| Chuyển hết sách | Không. Đơn cũ còn ít nhất 1 cuốn; gộp đơn để sau, ghi ở [DEV_LOG](../DEV_LOG.md) |
| Giao diện | Một nút "Tách đơn"; trong hộp có mục **Chuyển sang** |
| Chọn sẵn | Khách có đơn khác thì **không chọn sẵn**, nút xác nhận khóa tới khi chọn |
| Cùng cuốn ở đơn đích | Để dòng riêng, giữ giá, ngày bán, lô, dấu đối chiếu |
| Khác người nhận/địa chỉ | Cảnh báo kèm thông tin đơn đích, vẫn cho chuyển |
| Sau khi chuyển | Ở lại đơn cũ, có link mở đơn đích |

## 3. Giao diện

### 3.1 Mục "Chuyển sang"

```
Chuyển 1 cuốn sang DH-000150
Khách: <tên khách>

Chuyển sang
( ) Đơn mới                 giữ trạng thái Đang keep, hạn 24/12/2026
(•) DH-000150               Đang keep, hạn 24/12/2026 · 4 cuốn · 120.000đ
( ) DH-000131               Nháp, chưa có hạn keep · 2 cuốn · 90.000đ
(x) DH-000128               Đang đóng gói: mở lại đơn này trước
```

- Nút ở thanh chọn đổi từ "Tách sang đơn mới" thành **Tách đơn**. Nhóm radio nằm đầu hộp, trước danh sách sách.
- Mở hộp thì tải đơn của khách: ba lần `GET /orders?customerId=…&status=…` (`DRAFT`, `KEEPING`, `READY_TO_SHIP`; `size=50`),
  bỏ đơn đang mở, gộp và xếp theo ngày tạo giảm dần. Không thêm endpoint **[đề xuất]**.
- Đang tải: hiện "Đang tải đơn của khách…", chưa cho xác nhận. Lỗi tải: báo lỗi, có **Thử lại**, vẫn chọn được `Đơn mới`.
- Khách không có đơn nào khác: ẩn mục này, hộp hoạt động như hiện nay.
- Đơn keep quá hạn chọn được, có nhãn "Quá hạn". Đơn Đang đóng gói bị khóa kèm lý do.
- Có dòng đã chọn đang **Thiếu tồn** (`stockShort`) thì khóa mọi đơn Đang keep, ghi "Có sách thiếu tồn, không vào đơn keep
  được". Đơn mới và đơn Nháp vẫn chọn được.

### 3.2 Khi đã chọn một đơn có sẵn

- Gọi `GET /orders/{id}` của đơn đó để lấy `version`, người nhận, phí ship, số tiền mới nhất. Chưa có kết quả thì chưa cho
  xác nhận; đổi sang đơn khác thì bỏ kết quả về muộn.
- Tiêu đề và nút: "Chuyển N cuốn sang DH-000150" và **Chuyển sách**. Chọn `Đơn mới` thì vẫn là "Tách N cuốn sang đơn mới"
  và **Tách đơn**.
- Khác người nhận, SĐT hoặc địa chỉ thì hiện cảnh báo: "DH-000150 giao tới người nhận hoặc địa chỉ khác: <người nhận> ·
  <SĐT> · <địa chỉ>". So sau khi bỏ khoảng trắng thừa, không phân biệt hoa/thường; một bên để trống thì không báo **[đề xuất]**.
- Bảng so sánh: cột phải là "Đơn DH-000150", hiện số **sau khi chuyển** gồm sách, phí ship và tiền đã có của đơn đó. Dư tiền
  thì hiện "Cần hoàn".
- Tiền điền sẵn theo công thức hiện có (chỉ dựa vào đơn cũ), sửa từ 0 tới số đơn cũ đang giữ. Đổi đơn đích không làm mất số
  cuốn hoặc số tiền đã gõ.

### 3.3 Sau khi lưu và khi lỗi

- Xong: đóng hộp, bỏ chọn, hiện "Đã chuyển 1 cuốn sang DH-000150" với link **Mở đơn**. Tách sang đơn mới giữ nguyên câu cũ.
- `target_changed` (mục 5): giữ hộp cùng số cuốn và tiền đã gõ, hiện lý do, tải lại danh sách và đơn đích. Đơn không còn chọn
  được thì bỏ chọn. Người dùng xem lại rồi bấm lần nữa, không tự gửi lại.
- Lỗi mạng: gửi lại cùng `requestId` chỉ khi sách, tiền **và đơn đích** không đổi. Đóng hộp lúc chưa rõ kết quả: như hiện nay.

## 4. Quy tắc dữ liệu

- **Đơn đích giữ nguyên**: khách, người nhận, hãng, trạng thái, ngày bắt đầu/hạn/số lần gia hạn keep, phí ship, hình thức thu.
  Thêm sách không gia hạn keep và không kiểm lại cọc tối thiểu.
- **Dòng sách** như tách sang đơn mới: chuyển cả dòng giữ ID; chuyển một phần thì đơn đích có dòng mới. Không bao giờ gộp vào
  dòng có sẵn. Số cuốn, tiền và gram bán theo ngày không đổi; số đơn trong ngày có thể đổi.
- **Tồn**: phần giữ đi thẳng từ đơn cũ sang đơn đích, tổng giữ và số còn bán không đổi. Với mỗi mã, đơn cũ giữ
  `min(đang giữ, số còn lại trên đơn cũ)`, phần còn lại cộng vào phần đơn đích **đang có sẵn**. `moveHeld` hiện so với tổng của
  đơn đích nên chỉ đúng khi đơn đích trống, phải sửa.
- Đơn Đang keep (cũ hoặc đích) phải qua `inventory.verify(ACTIVE)` trước và sau khi chuyển. Mã Thiếu tồn không được vào đơn keep.
- **Cân nặng, COD** hai đơn: tính lại cân; cân nhập tay thì giữ và cần xem lại; COD cần xem lại. Phí ship đã lưu giữ nguyên.
- **Tiền**: thêm một cặp `TRANSFER_OUT`/`TRANSFER_IN` với `transfer_id` mới; giữa hai đơn có thể có nhiều cặp. Vô hiệu một cặp chỉ
  trả lại cặp đó, sách không đổi đơn.
- **Lịch sử**: cả hai đơn có ghi chú `ORDER_SPLIT` với câu "Tách sang/Tách từ DH-…" như hiện nay, để link cũ vẫn chạy; audit riêng
  từng đơn, đơn đích có trạng thái trước và sau.
- Chuyển nhầm thì chuyển ngược lại được bằng cùng thao tác, miễn là đơn kia còn ít nhất 1 cuốn.

## 5. API

`POST /api/v1/admin/orders/{id}/split`, chỉ OWNER, thêm hai trường tùy chọn:

```
{version, requestId, items:[{itemId, quantity}], transferAmount, targetOrderId?, targetVersion?}
```

- Không có `targetOrderId`: tạo đơn mới như cũ. Hai trường rỗng bị bỏ khỏi fingerprint để yêu cầu cũ gửi lại vẫn khớp.
- Có `targetOrderId`: trả kết quả đơn cũ, **không** có `createdOrder`. Gửi lại cùng yêu cầu trả cùng kết quả, không chuyển lần hai.
- Hai đơn cùng tăng `version` một lần.

| Lỗi | Khi nào |
|---|---|
| 400 `targetOrderId` | Trùng đơn đang tách hoặc không phải mã hợp lệ |
| 400 `targetVersion` | Có đơn đích mà thiếu version, hoặc ngược lại |
| 409 `target_changed`, câu lỗi ở `fieldErrors.targetOrderId` | Đơn đích lệch version, khác khách, không còn Nháp/Đang keep, ở Thùng rác hoặc đã xóa |
| 409 `stock_conflict`, câu lỗi ở `fieldErrors.items` | Sách Thiếu tồn chuyển vào đơn Đang keep |
| 409 `version_conflict` | Đơn cũ lệch version (như hiện nay) |

Thứ tự khóa: khách → hai đơn theo ID tăng dần → lô → sách theo ID tăng dần (gồm sách của cả hai đơn). Hai yêu cầu chuyển ngược chiều nhau
cùng lúc không khóa chéo. Mọi bước trong một transaction; lỗi giữa chừng thì hai đơn không đổi.

Không migration, không thêm thư viện. Deploy backend trước frontend: backend cũ từ chối trường lạ bằng 400, không tạo nhầm đơn mới.

## 6. Nghiệm thu

1. Đơn A tách 3 cuốn ra B, sau đó chuyển thêm 1 cuốn sang B: B có 4 cuốn, A giảm 1, không có đơn thứ ba, số còn bán không đổi.
2. Tách 1/2 cuốn rồi chuyển nốt phần còn lại khi A còn sách khác: B có hai dòng cùng mã, phần giữ của B là 2, của A là 0.
3. Hủy A hoặc B sau đó: trả đúng tồn của riêng đơn đó.
4. Keep sang Nháp và Nháp sang keep đều đúng phần giữ. Sách Thiếu tồn vào đơn keep bị chặn ở cả hộp và API.
5. Nháp giữ 2/3 cuốn, chuyển 2: không đơn nào giữ quá số trên đơn, số còn bán không đổi.
6. Hạn keep, phí ship, người nhận của B không đổi; COD của cả hai cần xem lại; cân nhập tay của B được giữ và nhắc xem lại.
7. Có tiền chuyển: hai đơn đúng số đã nhận và còn thu; lần chuyển thứ hai giữa cùng hai đơn chạy được; vô hiệu một cặp không ảnh hưởng cặp kia.
8. Đơn đích khác khách, Đang đóng gói, Hoàn tất, Đã hủy, ở Thùng rác hoặc vừa bị sửa: 409 `target_changed`, hai đơn không đổi.
9. Chuyển hết sách của A: bị chặn ở cả hộp và API. STAFF: 403.
10. Gửi lại cùng yêu cầu không chuyển lần hai. A→B và B→A cùng lúc: không deadlock, không mất sách hay tiền.
11. Hộp: khách có đơn khác thì phải chọn mới bấm được; không có thì như cũ; lỗi tải có Thử lại; đổi đơn đích giữ số đã gõ.
12. Khác địa chỉ hoặc người nhận có cảnh báo; giống nhau hoặc một bên trống thì không.
13. Bàn phím: chọn bằng phím mũi tên, Esc đóng hộp và focus về nút "Tách đơn", xong thì focus vào link **Mở đơn**; màn hẹp không tràn ngang.
14. Toàn bộ test tách sang đơn mới hiện có vẫn đạt.

Kiểm bằng test PostgreSQL thật cho transaction, tồn, tiền và chạy đồng thời; test frontend; build; chạy thử trình duyệt local bằng
dữ liệu giả. Khi xong, gộp contract vào [ORDER_ITEMS](../product/ORDER_ITEMS.md), [ORDER_PAYMENTS](../product/ORDER_PAYMENTS.md) và
[ORDERS](../product/ORDERS.md), ghi [quyết định](../context/DECISIONS.md), rồi xóa spec theo quy tắc tài liệu.
