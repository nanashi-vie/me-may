# Spec Lô hàng, tăng tồn nhanh và gợi ý tên sách trong đơn (`ORDER-LOT-STOCK-01`)

Trạng thái: **owner duyệt 11/12/2026, đã code trên `claude/order-lot-stock`, chờ owner nghiệm thu**. [Plan](ORDER_LOT_STOCK_PLAN.md). Khi xong, gộp vào
[ORDER_ITEMS](../product/ORDER_ITEMS.md), bằng chứng vào VERIFICATION/DEV_LOG rồi xóa file này.

Dấu **[owner]** là điều owner đã chốt qua ba vòng `/grill-me` 11/12. Dấu **[đề xuất]** là lựa chọn
của agent khi viết spec, duyệt spec là duyệt cả các mục này.

## 1. Mục đích và phạm vi

Chủ cần biết mỗi cuốn đã bán thuộc lô nào, mỗi lô bán được bao nhiêu, và thêm sách vào đơn nhanh
hơn khi kho vừa có thêm cuốn hoặc khi bán lại một cuốn sách ngoài. Bốn phần, làm theo thứ tự:

1. Ô Lô hàng cho sách website, cả trong form và file Excel.
2. Tăng tồn nhanh ngay trong form thêm sách.
3. Chia lô trên 3 card Sách bán và lọc đơn theo lô.
4. Gợi ý tên sách ngoài đã từng nhập.

**Ngoài phạm vi** [owner]: lô trên bill, lọc theo lô khi xuất Excel, lô ở trang Tổng quan, trang
quản lý danh sách lô, tăng tồn khi sửa dòng hoặc khi nhập Excel, ghi lô cho đơn đã khóa.

**Coi là hỏng nếu:**
- Lô đã ghi bị mất sau khi sửa hoặc nhập Excel một trường khác.
- Tồn tăng khi chủ không bấm nút, bấm rồi hủy, hoặc tăng hai lần cho một lần bấm.
- Các dòng lô trên card cộng lại không bằng số lớn.
- Chọn gợi ý tên làm đổi giá hoặc lô đang nhập.

Một dòng có thể là cả thùng sách (owner xác nhận 11/12), nên giá và gram rất lớn là hợp lệ: không
cảnh báo, không chặn.

## 2. Phần 1 — Lô hàng cho sách website

### 2.1 Quy tắc

- Lô lưu theo **từng dòng trong đơn** (`order_items.lot_label`), không lưu vào sách. Cùng một cuốn
  khác lô thì thêm hai dòng. "Ghi chú nội bộ" của sách không đổi. [owner]
- Không bắt buộc, tối đa 60 ký tự, giữ nguyên hoa/thường và dấu như sách ngoài đang làm.
- Sách website **không điền sẵn** lô, chỉ gợi ý 10 lô dùng gần nhất. Sách ngoài vẫn điền sẵn lô của
  sách ngoài thêm gần nhất trong đơn. [owner]
- Đang nhập sách ngoài rồi bấm "Chọn sách này" ở gợi ý sách website: giữ lô đang có trong ô. [owner]
- Tự đổi ô Nguồn sách: sang Sách website thì ô lô về trống; quay lại Sách ngoài thì trả lại lô
  trước đó. [đề xuất]
- Sửa được ở những đơn đang sửa được sách: Nháp, Đang keep, và Khách tự lấy đã Hoàn tất (vẫn phải
  nhập lý do, ghi chú có lô cũ → mới). Các đơn khác khóa. [owner]

### 2.2 Dữ liệu và API

- Migration **V52**: bỏ ràng buộc `order_items_lot_manual_check`. Không đổi dữ liệu cũ. Ràng buộc
  thể loại chỉ dành cho sách ngoài (`order_items_category_manual_check`) giữ nguyên.
- `OrderDraftService.writeItem` nhận `lotLabel` cho cả hai nguồn, bỏ lỗi 400 "Lô hàng chỉ dành cho
  sách ngoài". `lotLabel` trống nghĩa là xóa lô, giống sách ngoài hiện nay.
- `GET /orders/lots` giữ 10 lô gần nhất nhưng gộp theo khóa lô ở mục 4.1.

### 2.3 Giao diện form

Ô "Lô hàng" hiện cho cả hai nguồn, cùng vị trí bên phải ô Trọng lượng, thay chỗ trống đang để cho
sách website. Bảng Sách trong đơn đã có cột Lô hàng, không đổi.

### 2.4 Excel

- File xuất đổi tên cột `Lô` thành **`Lô hàng`**. Với đơn Nháp/Đang keep, ô này để trắng (sửa được)
  cho cả sách website. [owner]
- Nhập lại nhận cả `Lô hàng` lẫn `Lô`; có cả hai thì dùng `Lô hàng`. Cột `Ghi chú` không được đọc. [owner]
- Ô trống giữ lô trên web. Khác thì là một thay đổi, hiện trước → sau như các cột khác.
- Dòng thêm mới có Mã sách lấy lô từ file.
- Câu nhắc "giữ theo kho sách" ở màn xem trước chỉ còn nói Tên sách và Thể loại của sách MM.
- Cập nhật từ Excel phải gửi lại lô hiện có của sách website. Code hiện gửi trống cho sách website;
  nếu bỏ sót, nhập sửa Ngày bán sẽ xóa mất lô.
- Khi trong đơn có nhiều dòng cùng mã hoặc cùng tên và file không có Mã dòng, ghép theo thứ tự:
  cùng giá, rồi cùng lô, rồi cùng ngày bán. [đề xuất]

## 3. Phần 2 — Tăng tồn nhanh khi thêm sách

### 3.1 Quy tắc

- Chỉ ở form **thêm** sách, nguồn Sách website, đơn Nháp hoặc Đang keep. [owner]
- **Phần thiếu** = số lượng đang nhập + số cùng mã ở các dòng khác của đơn **Nháp** − số còn bán.
  Đơn Đang keep không cộng các dòng khác vì tồn đã trừ cho chúng.
- Phần thiếu > 0 thì hiện nút, cộng đúng phần thiếu. Ví dụ còn 1, khách lấy 3 thì cộng 2. [owner]
- Bấm nút chỉ là xác nhận. Tồn tăng **cùng lúc** với "Thêm vào đơn", trong một giao dịch: lưu lỗi
  thì tồn không tăng, hủy popup thì không có gì đổi. [owner]
- Đổi số lượng hoặc đổi sách sau khi bấm thì bỏ xác nhận và tính lại phần thiếu. [đề xuất]
- Không bấm nút mà vẫn lưu thì báo thiếu tồn như hiện nay.
- Sách Ẩn được tăng tồn và vẫn Ẩn. Sách trong Thùng rác không chọn được như hiện nay.
- Đơn Nháp chưa giữ sách: cuốn vừa tăng vẫn còn bán cho tới khi đơn chuyển sang keep. Xóa dòng khỏi
  đơn thì cuốn đó vẫn nằm trong kho. [owner]

### 3.2 Giao diện

Nằm trong thẻ sách đã chọn, dưới dòng giá tham khảo:

```
MM-000012 · Tên sách
Tham khảo 50.000đ–60.000đ · Còn bán 0  [Hết hàng]          [Đổi sách]
[ Có thêm 1 cuốn, tăng tồn 0 → 1 ]
Đang giữ 1 cuốn cho đơn keep. Chỉ tăng khi có thêm cuốn ngoài số này.
```

- Nút là bật/tắt (`aria-pressed`). Đã bấm thì đổi thành "Sẽ tăng tồn 0 → 1 khi thêm vào đơn · Bỏ".
- Dòng "Đang giữ…" chỉ hiện khi sách có cuốn đang giữ. [owner]
- Nút hiện theo số tồn lúc chọn sách, kể cả khi chọn từ gợi ý của sách ngoài.

### 3.3 API

`POST /orders/{id}/items` thêm ba trường số nguyên tùy chọn:

| Trường | Nghĩa |
|---|---|
| `addStock` | Số cuốn tăng thêm, từ 1 |
| `expectedStock` | Số còn bán mà chủ đã thấy khi bấm nút, từ 0 |
| `expectedReserved` | Số đang giữ cho đơn keep mà chủ đã thấy, từ 0 (thêm sau review 11/12) |

- Phải gửi cả ba hoặc không gửi. Gửi một trường, gửi cho sách ngoài, gửi ở lệnh sửa dòng, hoặc
  `addStock` khác phần thiếu thật: 400 field `addStock`.
- Trong giao dịch thêm dòng, sau khi khóa sách: tồn hiện tại khác `expectedStock` hoặc số đang giữ khác
  `expectedReserved` thì trả 409 `stock_changed`, không ghi gì. Cần số đang giữ vì đơn Đang keep lấy cuốn mới
  ngay, còn bán lại về 0, nên chỉ so số còn bán thì hai tab cùng tăng được hai lần. Đúng thì tăng tồn qua `BookStockService`, rồi thêm dòng và giữ tồn
  như hiện nay.
- Tồn tăng ghi audit riêng `ORDER_RESTOCK` (trước/sau) để phân biệt với tăng giảm do giữ/nhả đơn, và
  ghi chú trong đơn "Tăng tồn nhanh MM-000012: 0 → 1". Sách còn hàng trở lại, cache public làm mới như
  luồng giữ tồn hiện có. [đề xuất]
- Các trường trống bị loại khỏi dấu vân tay chống trùng, để yêu cầu cũ vẫn khớp. Gửi lại cùng yêu cầu
  không tăng tồn lần hai.
- Frontend gặp 409 `stock_changed` hoặc `stock_conflict` khi thêm sách: giữ nguyên nội dung đã nhập,
  đọc lại tồn của cuốn đó, bỏ xác nhận cũ và hiện phần thiếu mới. Thông báo: "Tồn vừa thay đổi. Kiểm
  tra số mới rồi xác nhận lại."

## 4. Phần 3 — Lô trên 3 card và lọc theo lô

### 4.1 Khi nào hai lô là một

Khóa lô bỏ khoảng trắng thừa và không phân biệt hoa/thường, **có** phân biệt dấu: "Lô A" = "lô  a";
"Lô A" khác "A"; "Lô Á" khác "Lô A". Chủ tự chuẩn hóa các cách viết khác. [owner]

Database dùng locale `C` nên `lower('Ô')` không đổi. Khóa phải tách dấu (NFD) trước khi hạ chữ thường
và đổi riêng `Đ` → `đ`. Dùng **một** biểu thức SQL chung cho card, bộ lọc và gợi ý lô. Tên hiện ra
là cách viết dùng gần nhất. Giá trị trong đơn không bị sửa.

### 4.2 Dòng lô trên card

- Cả 3 card có dòng theo lô, **cùng thứ tự**: lô nhiều cuốn nhất trước, bằng nhau thì theo tiền rồi
  theo tên. Card Sách bán ghi số cuốn, card Tổng tiền ghi tiền, card Khối lượng ghi khối lượng. [owner]
- Hiện tối đa 3 lô, rồi "Xem thêm N lô" mở đủ ở cả 3 card cùng lúc. "Chưa có lô" luôn ở cuối, không
  tính vào 3 lô, chỉ hiện khi có sách thiếu lô. Mọi dòng cộng lại bằng số lớn. [owner]
- Không có lô nào được ghi trong khoảng ngày thì không hiện phần này. [đề xuất]
- Card rộng: phần lô ở **bên phải** số lớn. Card hẹp: ở bên dưới. Chọn theo chiều rộng của card,
  không theo chiều rộng màn hình. [owner; cách đo là đề xuất]

```
┌ Sách bán hôm nay ───────────────┐
│ 19 cuốn              Lô A    10 │
│ trong 7 đơn          Lô B     6 │
│                      Chưa có lô 3│
└─────────────────────────────────┘
```

- Tên lô ghi đúng như chủ nhập; lô không bắt đầu bằng chữ "lô" thì thêm "Lô " phía trước. [đề xuất]
- Mỗi dòng lô là một nút riêng. Hiện cả card đang là một nút, nên phải tách: vùng số lớn là nút bật/tắt
  như cũ, dòng lô nằm cạnh, không lồng nút trong nút.

### 4.3 Lọc

| Thao tác | Kết quả |
|---|---|
| Bấm lô trên card | Tab Tất cả, lọc lô đó và Ngày thêm sách đúng khoảng card đang hiện [owner] |
| Chọn lô trong Bộ lọc | Thêm điều kiện lô, giữ tab, ngày và ô tìm đang có [owner] |
| Bấm số lớn khi đang lọc lô hoặc ngày thêm sách | Bỏ cả lọc lô và ngày thêm sách, card về hôm nay [đề xuất] |
| "Xóa lọc" trong Bộ lọc | Bỏ cả ngày và lô [đề xuất] |

- Bộ lọc thêm ô chọn **Lô hàng**: Tất cả lô · Chưa có lô · từng lô, lô dùng gần nhất trước. Mỗi lần
  một lô. Chấm báo đang lọc ở nút Bộ lọc tính cả lô. Lô nằm trên URL nên tải lại trang vẫn giữ.
- Danh sách hiện đơn có ít nhất một dòng thuộc lô. Lọc kèm Ngày thêm sách thì **cùng một dòng** phải
  thỏa cả hai. Số trên các tab theo bộ lọc lô, như đang theo ngày. [đề xuất]
- Dòng sách xanh dưới tên khách chỉ ra cuốn thuộc lô, theo quy tắc hiện có: thỏa mọi điều kiện đang có.

**Card khi đang lọc lô:**
- Có lọc Ngày thêm sách: tính lô đó trong khoảng ngày. Tiêu đề "Sách bán Lô A · hôm nay".
- Không lọc Ngày thêm sách: tính **từ trước đến nay**. Tiêu đề "Sách bán Lô A · tất cả các ngày". [owner]
- Lọc theo Ngày tạo hoặc Bàn giao không đổi ngày của card, như quy tắc hiện có; card vẫn ghi "tất cả
  các ngày". [đề xuất]
- Lọc "Chưa có lô" thì tiêu đề "Sách bán chưa có lô · …". Card đang lọc lô không chia lô nữa.
- Trạng thái đơn được tính vào card giữ như cũ: bỏ Đã hủy, Đã hoàn đơn, Thùng rác.

### 4.4 API

- `GET /orders` và `/orders/stats` nhận `lot=<tên lô>` hoặc `noLot=true`. Gửi cả hai, hoặc lô dài hơn
  60 ký tự: 400 field `lot`. So theo khóa lô.
- `GET /orders/sales-summary` nhận thêm `lot`, `noLot` và `all=true` (mọi ngày; gửi kèm ngày thì 400).
  Trả thêm `allDates` và `lots: [{label, books, bookAmountVnd, weightGrams, booksMissingWeight}]`,
  `label` null là Chưa có lô. Đang lọc lô thì `lots` rỗng. Không gửi tham số mới thì kết quả cũ không
  đổi, vẫn là hôm nay.
- `GET /orders/lots?all=true` trả mọi lô cho ô chọn, tối đa 500.
- Tất cả chỉ dành cho OWNER, STAFF nhận 403.

## 5. Phần 4 — Gợi ý tên sách ngoài

### 5.1 Quy tắc

- Chỉ khi **thêm** sách ngoài, không có khi sửa dòng. Chỉ gợi ý **sách ngoài đã nhập** ở các đơn trước.
  Gợi ý và cảnh báo trùng với sách website ở bên dưới giữ nguyên. [owner]
- Bấm vào ô hiện 10 tên dùng gần nhất. Gõ thì lọc trong mọi tên đã nhập, không cần dấu, mỗi từ gõ phải
  khớp đầu một từ trong tên, tối đa 10 kết quả, gần nhất trước. [owner; cách khớp từ là đề xuất]
- Tên trùng sau chuẩn hóa (bỏ dấu, hoa/thường, dấu câu, theo `TitleMatch`) chỉ hiện một lần, theo lần
  nhập mới nhất. Mỗi dòng ghi tên, giá, gram và lô của lần đó. [owner]
- Lấy từ mọi đơn trừ đơn trong Thùng rác. Đơn hủy vẫn tính vì tên sách vẫn đúng. [đề xuất]
- Chọn một tên: điền **tên, trọng lượng, thể loại** theo lần gần nhất, thay số đang có; lần đó không có
  thể loại thì để trống. **Giá và lô không đổi.** Dưới ô Đơn giá ghi "Lần trước: 45.000đ". [owner]
- Chọn xong vẫn chạy kiểm tra trùng với sách website, trùng hẳn vẫn phải xác nhận.
- Luôn gõ được tên mới. Không tải được gợi ý thì ô hoạt động như hiện nay, không báo lỗi.

### 5.2 Giao diện và bàn phím

Dùng cùng kiểu danh sách thả xuống như ô Thể loại (`role="combobox"`), vì `datalist` của ô Lô hàng
không hiện được giá, gram và lô. Khác ô Thể loại ở một điểm: **không tự tô sẵn dòng đầu**, nên Enter
khi chưa dùng mũi tên vẫn giữ tên đang gõ. Escape đóng danh sách trước, chưa đóng popup. Dùng được
trên điện thoại rộng 390px.

### 5.3 API

`GET /orders/manual-titles?q=` (OWNER, STAFF 403), `q` tối đa 300 ký tự, trống thì trả 10 tên gần nhất:
`[{title, unitPriceVnd, unitWeightGrams, categoryCode, categoryName, lotLabel}]`. Gõ chờ 200ms, hủy lượt
cũ. Không thêm index khi chưa có số đo.

## 6. Triển khai

- Nhánh `claude/order-lot-stock` từ `dev`. Mỗi phần là một commit riêng, dừng ở phần nào cũng chạy được.
- Deploy **backend trước frontend**. V52 chỉ bỏ ràng buộc nên backend cũ vẫn đọc được. Không quay lại
  backend cũ sau khi đã ghi lô cho sách website: bản cũ xóa lô khi sửa dòng đó. Form cũ còn mở trên
  trình duyệt cũng gửi lô trống, nên tải lại trang quản trị sau khi deploy.
- Không thêm dependency.

## 7. Tiêu chí nghiệm thu

**Phần 1**
- [ ] Thêm và sửa lô cho sách website; hai dòng cùng mã khác lô giữ đúng lô từng dòng.
- [ ] Ô lô trống khi mở form sách website; giữ lô khi chuyển từ sách ngoài bằng gợi ý.
- [ ] Đơn Khách tự lấy đã Hoàn tất sửa được lô sách website, ghi chú có cũ → mới; đơn khóa khác từ chối.
- [ ] Xuất rồi nhập lại file không sửa ra "không có thay đổi"; sửa lô sách website được nhận.
- [ ] Nhập sửa Ngày bán của sách website không làm mất lô; file cũ có cột `Lô` vẫn nhận.

**Phần 2**
- [ ] Tồn 0, bấm nút rồi thêm: đơn Đang keep còn bán 0 và giữ 1; đơn Nháp còn bán 1.
- [ ] Còn 1, nhập 3 thì cộng 2; đơn Nháp đã có 1 dòng cùng mã tính đúng phần thiếu.
- [ ] Hủy popup, lưu lỗi: tồn không đổi. Gửi lại cùng yêu cầu: tồn chỉ tăng một lần.
- [ ] Tồn đổi giữa chừng: 409, nội dung nhập còn nguyên, hiện phần thiếu mới.
- [ ] Không có nút ở form sửa dòng và ở sách ngoài; API từ chối `addStock` sai.

**Phần 3**
- [ ] Tổng các dòng lô bằng số lớn ở cả 3 card, có và không có "Chưa có lô", khi có hơn 3 lô.
- [ ] "LÔ A", "Lô A", "lô  a" gộp một; "Lô Á" và "A" tách riêng.
- [ ] Bấm lô trên card, chọn lô trong Bộ lọc, Chưa có lô, bỏ lọc, tải lại trang, đổi tab.
- [ ] Đơn có dòng đúng lô và dòng khác đúng ngày không lọt vào khi lọc cả hai.
- [ ] Không lọc gì: số trên card giống hệt trước khi làm.
- [ ] Card rộng hiện lô bên phải, card hẹp hiện bên dưới; dùng được bằng bàn phím.

**Phần 4**
- [ ] 10 tên gần nhất khi bấm; gõ không dấu ra đúng; tên trùng chỉ một dòng.
- [ ] Chọn tên điền tên, gram, thể loại; giá và lô không đổi; có giá lần trước.
- [ ] Enter giữ tên mới đang gõ; Escape chỉ đóng danh sách; API lỗi vẫn thêm được sách.

**Chung:** test đỏ trước rồi xanh, toàn bộ test backend và frontend, `ng build`, kiểm trên trình duyệt
local ở màn rộng và 390px. STAFF nhận 403 ở mọi API mới.
