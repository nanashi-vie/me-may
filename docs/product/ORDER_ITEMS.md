# Sách trong đơn và chọn khách — contract hiện hành

Tách từ mục 5–6 [đơn nội bộ](ORDERS.md) ngày 25/11/2026; cập nhật theo `ORDER-PICKER-01`
owner duyệt cùng ngày. Bằng chứng: [ORDER_VERIFICATION](../verification/ORDER_VERIFICATION.md), từ 09/12 ở
[ORDER_ITEMS_VERIFICATION](../verification/ORDER_ITEMS_VERIFICATION.md).

## 1. Item CATALOG/MANUAL và giá chốt từng cuốn

CATALOG: tìm tên/mã MM qua admin API phân trang, hiển thị bìa, mã, tên,
khoảng giá/sale tham khảo, weightG, totalStock/reservedQuantity/stock và publication.
stock là còn bán; reservedQuantity là ACTIVE; tổng tại tiệm = stock + ACTIVE.
Cho chọn sách Ẩn còn tồn; không chọn sách trong Thùng rác. CATALOG
không đồng nghĩa đang public; không publish hay tạo listing mới khi thêm đơn.
Thiếu giá/trọng lượng catalogue không tự điền0: admin bổ sung snapshot.

**Nguồn Combo (`COMBO-01`, 21/12/2026):** nút nguồn thứ ba trong hộp Thêm sách. Chọn combo Ẩn/Xuất bản còn
đủ sách → N dòng CATALOG, mỗi mã 1 cuốn, đơn giá chia sẵn theo giá lẻ tham chiếu (sửa được), `combo_id` gắn
vào từng dòng, chip `CB-…` trong bảng. Thiếu một mã → 409 `stock_conflict`, không thêm dòng nào; combo đổi sách
sau khi mở hộp → `combo_changed`. Quy tắc đầy đủ ở [Combo sách](COMBOS.md#5-bán-combo-trong-đơn-nội-bộ).

**Giá user chốt16/11:** admin nhập/chỉnh đơn giá bán cụ thể từng cuốn lúc thêm;
hiển thị khoảng giá/sale để tham khảo, không tự chốt priceMin/priceMax/sale.
Giá cụ thể bắt buộc trước khi lưu dòng, kể cả DRAFT; chưa nhập không thêm dòng.
Giá bán này lưu unitPriceVnd của item; sửa giá sách gốc không đổi dòng đã thêm,
và sửa dòng đơn không cập nhật ngược Listing. Không làm tròn giá theo form sách.
Hai cuốn cùng mã MM giá khác nhau phải là hai dòng riêng quantity1; chỉ dùng
quantity>1 khi cùng giá/trọng lượng snapshot. Không tự gộp dòng theo book_copy_id.
Khi kiểm tồn phải cộng mọi dòng cùng mã MM trong đơn; stock hiện tại đã trừ
các lượng giữ trước đó, không trừ reservation đơn khác thêm lần nữa.

MANUAL bắt buộc tên, đơn giá VND, quantity, gram/quyển. Không tạo book_copy,
book_variant/listing (trừ khi chủ tích ô lưu sách, dưới đây), không giữ/trừ tồn website. Các FK catalogue phải NULL.
CATALOG lưu book_copy_id/listing_id khớp nhau và snapshot mã/tên/giá/trọng lượng.
Ảnh để nhận diện, thiếu có fallback; không giữ media vĩnh viễn vì item.

**Lưu Sách ngoài vào danh sách sách (`ORDER-ITEM-SAVE-BOOK-01`, owner duyệt 20/12/2026):** ô tích **Lưu vào danh sách sách**, chỉ khi
thêm mới Sách ngoài ở đơn Nháp/Đang keep; mặc định tắt và tắt lại sau mỗi cuốn. Tích rồi lưu thì cùng transaction tạo **một** mã MM
**Chưa xuất bản**, tồn 0, dù số lượng dòng là bao nhiêu: lấy tên, thể loại, gram; ghi chú nội bộ `Lô hàng: …` (không đổi theo khi gộp lô).
Không đưa giá, số lượng, ngày bán sang. Dòng đơn vẫn là `MANUAL`; sửa, xóa dòng hay hủy đơn không đổi cuốn đã lưu. Tên trùng hẳn (§2) thì ô
khóa, vẫn thêm được vào đơn; server kiểm lại sau khóa `memay.book-import.titles`, trùng → 400 `saveToCatalogue`, không lưu gì. API:
`saveToCatalogue` ở `POST /orders/{id}/items`, trả `createdBook{id, bookCode}`; gửi lại cùng `requestId` trả đúng mã đó. Audit sách `CREATE` có `source=ORDER`, `orderCode`.

DRAFT/KEEPING được thêm/sửa/xóa; KEEPING xóa/giảm quantity bắt buộc nhập lý do.
**Đơn Nháp trừ tồn ngay (owner duyệt 17/12/2026):** thêm/tăng sách website trừ tồn, thiếu → 409 `stock_conflict`; giảm,
xóa dòng, hủy đơn, vào Thùng rác trả lại. Mã không đủ tồn ở đơn cũ (V54) hoặc đơn khôi phục mang nhãn đỏ **Thiếu tồn**
(`stockShort`): giữ đủ mọi cuốn của mã đó hoặc không giữ cuốn nào. Đơn vẫn sửa được; mỗi lần sửa sách hệ thống thử giữ
lại các mã này, keep/chốt bill bắt buộc phải đủ. Không tự nhả đơn Nháp để lâu. File Nhập lại khóa mọi sách liên quan
theo thứ tự mã trước khi ghi; đơn Nháp đang thiếu chỉ được thử giữ lại sau dòng cuối, nên cuốn vừa trả về ưu tiên cho dòng cần nó trong file.
Form Thêm sách gắn nhãn đỏ "Hết hàng" cạnh tên sách website còn bán 0 (gồm cả sách đã giữ hết cho đơn khác),
ở kết quả tìm, sách đã chọn và gợi ý trùng tên (17/12/2026).
**Nhập nhanh trong hộp Thêm sách (owner duyệt 17/12/2026):** nguồn là 2 nút Sách website | Sách ngoài, mở sẵn theo dòng
thêm gần nhất (đơn trống: Sách website); đổi qua lại giữ nội dung từng bên, khóa khi sửa dòng. Con trỏ vào sẵn ô tên/ô
tìm, chọn sách xong vào ô giá; gõ đủ mã MM rồi Enter thì chọn luôn, gõ tên thì không. **Thêm và nhập tiếp** lưu rồi giữ
hộp mở cùng nguồn, lô, ngày bán, thể loại (có cả khi sửa đơn Hoàn tất); Enter vẫn là Thêm vào đơn. Ô nhập dùng kiểu
`.admin-field` như Chi tiết sách, nhãn in đậm; tiêu đề và thanh nút (kèm Thành tiền) ghim, chỉ phần giữa cuộn.
**Nhãn "Nhập sẵn" (owner 26/12):** khi thêm dòng mới, ô Lô hàng, Ngày bán, Thể loại đang mang giá trị form tự điền có nền vàng nhạt và nhãn
"Nhập sẵn" (cả Lô, Ngày bán ở nguồn Combo). Sửa hoặc chọn lại ô nào thì ô đó hết nhãn; Thêm và nhập tiếp gắn lại cho cuốn sau. Không gắn cho
số lượng, giá, gram, thể loại lấy theo sách vừa chọn, ô trống hay khi sửa dòng; không chặn lưu.
**Không nhảy layout (owner 22/12):** hộp cố định 860×600px (tối đa 90vh; điện thoại 90vh) cho cả ba nguồn. Đang kiểm tra/tìm chỉ là vòng xoay
trong ô nhập; kết quả trùng/gần giống nằm dưới các ô và cuộn bên trong, trùng hẳn mà chưa tích thì cạnh Thành tiền có nút cuộn tới.
Lưu snapshot cuốn/số bỏ/actor/time trong history; hoàn tồn cùng transaction.
Draft được thiếu weight CATALOG trong lúc bổ sung; chỉ giữ/chốt khi
mọi item có giá và weight hợp lệ; constraint weight cho phép NULL ở draft.
Tab Sách website: danh sách kết quả lấp phần trống phía trên các ô giá/số lượng và tự cuộn, hộp không cuộn; chỉ hiện phân trang khi có từ 2 trang.

### 1.1 Sửa sách trong đơn đã Hoàn tất (owner duyệt 14/12/2026, thay bản 11/12)

Khách nhận thiếu/dư sách sau bàn giao: mọi đơn COMPLETED (Khách tự lấy và gửi hãng) có mục 3 chấm **Sửa sách trong
đơn**. Đã hủy/Đã hoàn đơn vẫn khóa; Đang đóng gói dùng Mở lại. Không cần PIN; không còn nút Sửa trên từng dòng.

- Chế độ sửa trên trang: Thêm sách, Sửa (giá, **số lượng**, gram, ngày bán, lô; sách ngoài thêm tên, thể loại), Xóa (dòng
  cũ gạch ngang, có Hoàn tác). Không đổi sách của dòng: đổi A→B là bỏ A + thêm B. Chưa lưu gì tới khi bấm
  **Xong, nhập lý do**; Hủy/rời trang khi có thay đổi phải xác nhận. Các nút khác của đơn ẩn trong lúc sửa.
- Hộp tóm tắt: từng thay đổi, tồn còn bán **+/−** theo mã MM, Tổng đơn cũ → mới, Còn thu/Cần hoàn; **Lý do sửa** bắt buộc
  ≤300 ký tự. Lưu một lần `POST /{id}/corrections` (mutation `ORDER_CORRECT`): tất cả hoặc không gì; lỗi giữ nguyên thay đổi.
- Tồn sách website theo chênh lệch mỗi mã MM: bớt → cộng lại (cả sách trong Thùng rác); thêm → trừ, thiếu → 409
  `stock_conflict` (vượt sức chứa: `stock_capacity_conflict`) kèm field `changes[i].quantity` nêu mã và số còn; tăng tồn
  nhanh (§7) dùng được cho dòng mới và dòng tăng số lượng, **một lần cho mỗi mã** (giao diện gộp về một dòng, đúng phần còn
  thiếu của mọi dòng cùng mã; server cộng các `addStock` cùng mã). `addStock` sai hoặc gửi cho sách ngoài → 400
  `changes[i].addStock`. Lỗi từng thay đổi hiện ngay dưới dòng đó và theo tên sách trong hộp tóm tắt; tóm tắt ghi "tăng tồn
  N, đơn lấy M". Reservation `CONSUMED` ghi lại khớp dòng để Mở lại và Hoàn đơn sau đó vẫn đúng.
- Dòng mới và dòng tăng số lượng được đánh dấu đã đối chiếu. Không kiểm chiến dịch flash sale: dòng mới không liên kết,
  đổi giá thì bỏ liên kết. Đơn phải còn ≥1 dòng (bỏ hết dùng Hoàn đơn).
- Không đổi: ngày hoàn tất, mã vận đơn, COD/snapshot lần giao, cân nặng kiện, cờ cần xem lại, giao dịch tiền. Doanh thu tự
  tính lại ở ngày hoàn tất cũ; chủ tự ghi Nhận cọc/Hoàn tiền.
- Một ghi chú `ORDER_CORRECTED`: `Lý do: … . Bỏ …; Thêm …; <tên>: <field> cũ → mới` (≤1000 ký tự, luôn giữ lý do). Ghi
  chú `ITEM_CORRECTED` cũ vẫn hiện như văn bản. `PATCH /{id}/items/{itemId}` trên đơn COMPLETED trả 409 `transition_conflict`.
- Gửi nhầm sách mà tiệm gửi lại đúng cuốn (freeship cho khách): làm ngoài app, đơn không sửa; phí ship khách gửi trả chưa
  chốt. Nhập lại Excel vẫn từ chối đơn Hoàn tất.

## 2. Gợi ý và cảnh báo khi nhập sách ngoài

Chờ 350ms, hủy lượt cũ, quá 8 giây coi là lỗi. Backend trả tối đa 5 kết quả, cả
sách Ẩn/hết hàng, không gồm Thùng rác hoặc sách đã purge.

**Chuẩn hóa** (`TitleMatch` và SQL phải giống nhau; `everyTitleIsExactAgainstItself` khóa
việc này): bỏ dấu, đ→d, thường hóa từng ký tự, bỏ dấu nháy; dấu câu và khoảng trắng Unicode
liệt kê tường minh thành khoảng trắng, gộp. DB locale `C` chỉ thường hóa ASCII sau khi bỏ dấu:
tiếng Việt đúng, chữ Nga/Hy Lạp hoa có thể không nhận trùng. Tên chỉ có dấu câu không gợi ý.

**Điểm** = ký tự khớp / ký tự đã nhập, gợi ý từ 0,6, không phụ thuộc thứ tự từ. Mỗi từ
ghép một từ chưa dùng: bằng nhau hoặc là phần đầu (từ 2 ký tự) đủ điểm; hai từ ≥ 4 ký tự
và Levenshtein ≥ 0,75 được theo tỷ lệ; từ có chữ số phải bằng nhau. Chuỗi bỏ khoảng trắng
≥ 4 ký tự, không có số, nằm trọn trong tên sách thì đạt 1. Một ký tự chỉ nhận trùng hẳn.
Xếp: trùng hẳn, điểm, lệch độ dài, id.

**Hiệu năng:** CTE chuẩn hóa mỗi tên một lần, lọc theo 3 ký tự đầu từng từ, tối đa 200
cặp id/tên; Java chấm điểm, rồi mới đọc chi tiết tối đa 5 cuốn. Sai 3 ký tự đầu của mọi từ
thì có thể sót (owner chấp nhận). Tăng trần hoặc thêm index khi có số đo; không AI,
extension/dependency. Không trả toàn bộ catalogue về Java hoặc trình duyệt.

**Xác nhận:** chỉ kết quả `exact` (trùng hẳn sau chuẩn hóa) bắt tích xác nhận; gần giống
là gợi ý, bỏ qua được. Không đổi nguồn tự động, không chặn tuyệt đối vì cùng tên nhiều cuốn.
Backend kiểm lại lúc lưu, trả 409 `manual_match_confirmation_required` kèm kết quả. Xác nhận
gắn normalizedTitle và fingerprint (id/version các kết quả exact); tên hoặc kết quả
exact mới làm mất hiệu lực. Chỉ hỏi khi thêm hoặc đổi tên: sửa dòng giữ nguyên tên (kể cả khi kho
mới có sách trùng tên) không hỏi lại và giữ bằng chứng cũ. Không hỏi lý do (bỏ 10/12/2026).

**Giao diện:** tiêu đề ô nhập và dòng tổng in đậm (10/12); khóa Thêm khi đang kiểm; lỗi thì hiện "Thử lại" và vẫn cho Thêm. Gợi ý có
bìa, mã, tên, giá tham khảo, số còn bán, nhãn Ẩn/Hết hàng. Chọn gợi ý chuyển sang Sách
website, giữ giá và số lượng, lấy trọng lượng sách (thiếu thì giữ số đã gõ); quay lại Sách
ngoài khôi phục tên, giá và trọng lượng. Chọn từ danh sách website vẫn để trống giá. Dòng thủ công
đã lưu chỉ xem gợi ý, không đổi nguồn. Chọn sách website xong thu thành thẻ, "Đổi sách" mở
lại đúng từ khóa/trang.

## 3. Chọn khách

Đơn mới: chọn khách (kể cả khách vừa thêm hoặc đến từ hồ sơ) thì ẩn ô tìm, danh sách, phân
trang và Thêm khách; còn thẻ và "Đổi khách". "Đổi khách" giữ từ khóa, trang, loại đơn và bỏ
khách cũ; kết quả kiểm keep về muộn bị bỏ. Lỗi kiểm keep có "Thử lại" cạnh thẻ và chặn tạo đơn;
lỗi tải danh sách khách không chặn khách đã chọn.
Hộp sửa đơn nháp: danh sách chỉ hiện sau khi gõ, chọn xong thu gọn, có "Đổi khách" và "Giữ
khách hiện tại"; đóng không lưu hoặc mở lại thì xóa lựa chọn và từ khóa.
Focus chuyển tới nút đổi khách sau khi chọn và tới ô tìm sau khi đổi.

Triển khai backend trước frontend; không migration. Giao diện cũ với backend mới tạm thời
vẫn bắt xác nhận cả gợi ý gần giống.

## 4. Ngày bán, lô hàng và bảng sách (owner chốt 28/11/2026)

- **Ngày bán** (`order_items.sold_on`, ngày giờ Việt Nam, V41): hộp Thêm và Sửa dòng đều có ô
  "Ngày bán *" (owner yêu cầu 14/12); Thêm điền sẵn hôm nay, lấy lại "hôm nay" mỗi lần mở hộp,
  sửa được về ngày trước, không sau hôm nay (400 `soldOn`). Dòng cũ lấy theo `added_at`.
  Doanh thu ở trang Tổng quan **không** dùng ngày bán: owner chốt 03/12 tính theo ngày Hoàn tất
  (`completed_at`) của đơn, cộng phí ship (xem [thiết kế dashboard](DASHBOARD.md)).
  Ngày bán vẫn dùng cho bảng Sách và các bộ lọc ở mục này.
- **Lô hàng** (`lot_label`, tối đa 60 ký tự, V41; cả sách website từ V52, 11/12): lưu theo **từng dòng
  đơn**, không lưu vào sách, vì cùng một cuốn có thể thuộc lô khác nhau (thêm hai dòng). Từ 20/12/2026 chỉ nhận
  **lô trong danh sách lô** (§4.4); dòng ghi đúng tên trong danh sách. **Bắt buộc từ 17/12/2026**. Dòng
  mới (cả hai nguồn) điền sẵn lô của dòng thêm gần nhất có lô trong đơn; dòng đầu tiên để trống. Đổi Nguồn
  sách giữ lô đang nhập.
- **Bắt buộc lô** (owner 17/12): mọi lần thêm hoặc sửa dòng, kể cả sửa sách của đơn Hoàn tất; thiếu → 400
  `lotLabel`. Dòng cũ trống lô để nguyên tới khi có người sửa; keep, đóng gói, bàn giao, tách đơn không bị chặn.
  Không lên bill. Lọc và cộng theo lô: §4.2.
- Audit dòng (`orderItems`) có ngày bán và lô; request không có `soldOn`/`lotLabel` giữ
  fingerprint cũ (idempotency trước V41).
- **Bảng Sách trong đơn**: Lô hàng · Ngày bán · ảnh · Sách / nguồn · Đơn giá chốt · SL ·
  Gram/quyển · Thành tiền · Thao tác; sắp theo ngày bán tăng dần rồi thứ tự thêm. Dòng gọn (bìa
  36×48), vùng cuộn tối đa 640px (khoảng 10 dòng) với tiêu đề dính; "n quyển · m g" nằm trên tiêu
  đề card cạnh "＋ Thêm sách". Thêm/sửa xong cuộn tới dòng đó trong card và tô sáng 1,2 giây
  (giảm chuyển động: chỉ tô). Tab Xuất bill vẫn đủ mọi sách theo trang bill.
- Card thông tin thêm "Tiền sách" ở cuối (bằng dòng Tiền sách của card Thanh toán, cả hai giữ).
  Cột phải trang chi tiết cố định 340px.

### 4.1 Sách bán trong ngày và lọc theo ngày thêm sách (owner duyệt 09/12/2026)

- **Dải 3 card** trên ô tìm `/admin/orders` (chỉ OWNER): `Sách bán …` (N cuốn, trong M đơn),
  `Tổng tiền sách bán …` (Σ đơn giá chốt × SL, không phí ship, không chú thích), `Khối lượng …`
  (< 1000 g ghi `g`, còn lại `kg` một số lẻ; dòng "N cuốn chưa có khối lượng" khi có dòng thiếu
  gram). Card trắng có vạch xanh dương 3px trên đầu, số chính màu xanh lá `#067647`, dòng thiếu gram
  màu cam (owner 09/12). "…" là `hôm nay`, `hôm qua`, `ngày dd/MM/yyyy`, `dd/MM – dd/MM/yyyy`, `từ …`, `đến …`.
- Cộng theo **dòng** có Ngày bán trong khoảng; đơn Nháp, Đang keep, Đang đóng gói, Hoàn tất;
  bỏ Đã hủy, Đã hoàn đơn, Thùng rác (hủy sau đó làm số ngày cũ giảm). Khác doanh thu Tổng quan
  (theo ngày Hoàn tất). Card theo tab và bộ lọc như [§4.3](#43-số-bán-theo-tab-owner-duyệt-20122026);
  không đổi theo ô tìm, sort, trang. Tải riêng, giữ số cũ khi tải, lỗi
  ghi "Không tải được số sách bán." + Thử lại, danh sách vẫn dùng; đổi phiên xóa số.
- `GET /orders/sales-summary?soldFrom&soldTo` (OWNER, `STAFF` 403): trống cả hai = hôm nay giờ
  VN; một đầu = không chặn đầu kia; sai/ngược 400 `soldFrom`. Trả `soldFrom, soldTo, books,
  orders, bookAmountVnd, weightGrams, booksMissingWeight`.
- **Loại ngày Thêm sách**: lọc nhanh (`Hôm nay ▾` → Tạo đơn · Thêm sách · Bàn giao) và Bộ lọc
  `Lọc theo` → Ngày thêm sách; `GET /orders` và `/stats` nhận `soldFrom/To` (đơn có ít nhất một
  dòng trong khoảng, mọi trạng thái); trộn với loại ngày khác 400 "Chỉ lọc theo một loại ngày".
- Sort `sold_desc/sold_asc` theo `lastSoldOn` (= ngày bán mới nhất của đơn, đơn chưa có sách
  cuối), bấm được ở mọi tab; tab Tất cả đang lọc Thêm sách mặc định `sold_desc`. Cột ngày thành
  `Ngày tạo / Thêm sách / Bàn giao`; dưới ngày tạo hiện `Thêm sách dd/MM/yyyy` khi khác ngày tạo,
  đậm khi lọc/sắp theo Thêm sách.
- **Bấm card** (owner duyệt 09/12, đợt 2; tab khác Tất cả: §4.3): cả 3 card là một nút bật/tắt (`aria-pressed`). Bấm
  khi chưa lọc Thêm sách → tab Tất cả, lọc Thêm sách đúng khoảng ngày card đang hiện (hôm nay
  nếu chưa có số), bỏ nút phụ/sort/loại ngày khác, giữ ô tìm; đơn hủy/hoàn vẫn hiện ở danh sách,
  số lệch thấy ở tab Hủy/Hoàn. Đang lọc Thêm sách thì card nhấn (viền xanh, nền `#eff6ff`), bấm
  lần nữa bỏ lọc ngày.
- **Dòng sách xanh** dưới tên khách: `GET /orders` trả `matchedItems` là các dòng thỏa **mọi**
  điều kiện đang có: khớp từ tìm (nếu có) và Ngày bán trong `soldFrom/To` (nếu có). Hiện
  `Tên ×SL` (tối đa 2 + `(+N cuốn khác)`), **không còn chữ "Khớp sách:"** cả khi tìm lẫn khi lọc;
  trình đọc màn hình đọc nhãn ẩn "Sách khớp:".

### 4.2 Chia số và lọc đơn theo lô (owner duyệt 11/12/2026)

- **Cùng một lô**: khác hoa/thường, khoảng trắng thừa hay cách mã hóa Unicode vẫn là một lô; khác dấu là lô
  khác ("Lô Á", "A" không phải "Lô A"). `OrderLots` giữ một quy tắc cho cả Java và SQL: tách dấu (NFD)
  trước khi hạ chữ vì database dùng locale `C`. Tên hiện ra là tên trong danh sách lô, thêm "Lô " phía trước nếu
  tên chưa bắt đầu bằng chữ đó; dữ liệu không bị sửa. Chủ tự chuẩn hóa các cách viết khác.
- **Dòng lô trên 3 card**: cùng thứ tự ở cả 3 card (nhiều cuốn trước, rồi tiền, rồi tên), tối đa 3 lô, "Xem
  thêm N lô" mở cả 3 card cùng lúc, "Chưa có lô" ở cuối. Các dòng luôn cộng lại bằng số lớn (đọc chung một
  transaction); khối lượng từng lô ghi tới gram, số lớn giữ một số lẻ. Không có lô nào thì không hiện. Card rộng từ 340px: lô ở bên phải số lớn; hẹp hơn: bên dưới.
- **Bấm một lô** trên card ở tab Tất cả (tab khác: §4.3): lọc lô đó và Thêm sách đúng khoảng ngày của card, giữ ô tìm. **Bộ lọc →
  Lô hàng** chỉ thêm điều kiện lô, giữ tab, ngày, từ tìm; danh sách gồm mọi lô ở §4.4 và "Chưa có lô". Đang
  lọc lô thì card chỉ tính lô đó, theo ngày Thêm sách đang lọc hoặc **tất cả các ngày** nếu không lọc Thêm
  sách; tiêu đề card ghi rõ lô và khoảng ngày. Bấm card lần nữa hoặc Xóa lọc thì bỏ lọc lô.
- Lọc cả lô và Thêm sách: **cùng một dòng** phải đúng cả hai. Dòng sách xanh dưới tên khách theo lô đang lọc.
- API (OWNER): `lot` hoặc `noLot=true` ở `GET /orders`, `/stats`, `/sales-summary` (gửi cả hai, hoặc lô quá 60 ký
  tự: 400 `lot`). `sales-summary` thêm `all=true` (đi kèm ngày: 400 `soldFrom`) và trả `allDates`,
  `lots[{label, books, bookAmountVnd, weightGrams, booksMissingWeight}]` (`label` null = chưa có lô; trống khi
  đang lọc lô). `GET /orders/lots?all=true` trả tên mọi lô trong danh sách. Xuất Excel không lọc theo lô.

### 4.3 Số bán theo tab (owner duyệt 20/12/2026)

- "Doanh thu" ở màn này là **tiền sách**, không gồm ship; giữ tên `Tổng tiền sách bán`. Không có ô lọc "loại đơn" riêng: tab là bộ lọc.
- 3 card tính đúng những đơn của **tab và nút phụ** đang mở (Đang keep → Quá hạn chỉ tính đơn quá hạn). Không theo ô tìm.

| Đang lọc ngày | Card cộng |
|---|---|
| Không, tab Tất cả | Sách có Ngày bán hôm nay (danh sách vẫn đủ mọi đơn) |
| Không, tab khác (hoặc đang lọc lô) | Tất cả các ngày |
| Ngày thêm sách | Dòng sách có Ngày bán trong khoảng |
| Ngày tạo / Ngày bàn giao | Cả đơn tạo / bàn giao trong khoảng, gồm sách thêm sau |

- Tiêu đề ghi đủ phạm vi: `Sách bán Đang keep · Quá hạn · tất cả các ngày`, `Tổng tiền sách bán đơn tạo 01/07 – 20/12/2026`.
- Tất cả không cộng đơn hủy/hoàn. Tab **Hủy/Hoàn** hiện giá trị sách của các đơn đó với tên `Sách hủy/hoàn`, `Tiền sách hủy/hoàn`,
  `Khối lượng hủy/hoàn` (nút phụ: `đã hủy`, `đã hoàn đơn`), số không tô xanh lá.
- Bấm card ở tab Tất cả chưa lọc ngày: như §4.1. Đang lọc Thêm sách hoặc lô: bấm để bỏ lọc, ở lại tab. Còn lại card không bấm được.
- Bấm lô ở tab khác, hoặc khi đang lọc Ngày tạo/Bàn giao: chỉ thêm lọc lô, giữ tab, nút phụ, ngày và ô tìm.
- Từ ngày sau Đến ngày: không gọi API, giữ số cũ dưới tên cũ.
- API: `sales-summary` nhận thêm `group`, `status`, `keepWarning`, `packing`, `createdFrom/To`, `completedFrom/To` cùng quy tắc và lỗi 400
  như `GET /orders`; không gửi thì như cũ. Frontend gửi `all=true` khi không lọc Thêm sách, trừ tab Tất cả chưa lọc gì. **Deploy backend trước frontend.**

### 4.4 Danh sách lô có quản lý (`ORDER-LOT-LIST-01`, owner duyệt 20/12/2026)

- Bảng `order_lot` (V55) giữ tên và khóa `OrderLots.key`; dòng đơn vẫn lưu **tên lô**. V55 nạp sẵn mọi lô đang dùng, kể cả lô gõ nhầm.
- Muốn có lô mới phải bấm **+ Tạo lô mới** ở ô Lô hàng hoặc ở **Quản lý lô** (menu ⋮ ở đầu danh sách đơn, chỉ OWNER). Lô lạ → 400 `lotLabel`,
  nội dung đang nhập giữ nguyên. Chỉ khác hoa/thường, khoảng trắng thì dùng lô có sẵn. Chỉ khác dấu cách, gạch, dấu câu
  (`T7-2026` và `T7 - 2026`) → 409 `lot_similar`, chủ chọn dùng lô có sẵn hoặc vẫn tạo riêng.
- **Đổi tên** đổi mọi dòng mang lô; trùng lô khác → 409 `lot_exists`. **Xóa**: lô trống xóa sau một lần xác nhận; lô có sách phải
  chọn lô đúng để **Gộp và xóa**, số cuốn khác lúc chủ xem → 409 `lot_changed`, hỏi lại. Áp dụng cho đơn mọi trạng thái, đã
  hủy, trong Thùng rác; không đổi tiền, tồn, ngày bán, đối chiếu, version đơn. Không hoàn tác; có audit. Đang lọc lô bị đổi thì bộ lọc theo lô mới.
- Mọi transaction ghi dòng sách gọi `OrderLotService.hold()` **trước khi ghi**; gộp/đổi tên đợi các transaction đó rồi mới chạy, nên lô
  vừa gộp không quay lại. Code mới ghi `lot_label` phải giữ quy tắc này.
- API OWNER dưới `/orders/lots`: `GET /manage` (kèm số cuốn), `POST`, `PUT /{id}` (`name`, `confirmSimilar`), `DELETE /{id}` (`expectedBooks`, `mergeIntoId`).

## 5. Thể loại sách ngoài (owner duyệt 01/12/2026)

- Mục đích: mọi cuốn đã bán đều có thể loại để sau này xuất file đối soát theo ngày bán.
  Dùng đúng danh mục thể loại của web (bảng `category`); cách gọi riêng trong bảng của chủ
  (ví dụ "Pic mới") không phải dữ liệu cần lưu.
- **Dữ liệu** (V43): `order_items.category_id` trỏ `category(id)`, NULL được; chỉ Sách ngoài
  (CHECK như `lot_label`). API nhận/trả `categoryCode` (mã như sách); gửi cho sách website
  hoặc mã không tồn tại: 400 `categoryCode`. Sách website lấy thể loại từ `listing.category_id` khi cần (`book_copy` không có cột này).
- **Bắt buộc cho Sách ngoài** (owner 27/12): mọi lần thêm hoặc sửa dòng, gồm sửa đơn Hoàn tất, thiếu thì 400 `categoryCode`. Dòng cũ
  chưa có thể loại giữ nguyên, chỉ cần chọn khi sửa đúng dòng đó. Sách website và combo không có ô này.
- **Mục "Khác"** (`OTHER`, V60, `category.order_only`): chỉ dùng trong đơn và Excel đơn, như thùng nhiều loại sách. API admin trả ở
  `orderCategories`; `categories`, bộ lọc website, form sách và nhập sách không có và từ chối mã này. Tích Lưu vào danh sách sách thì sách mới để trống thể loại.
- **Form**: ô "Thể loại *", hàng riêng bên dưới Trọng lượng và Lô hàng. Bấm vào hiện đủ danh
  sách; gõ để lọc không dấu, khớp đầu từ (`pic` → Picture book, `bb` → Board book, `lich` →
  Lịch sử). Phải chọn một mục trong danh sách; để trống hoặc chữ không khớp báo lỗi tại ô, không lưu. Danh
  sách lấy từ `GET /api/v1/admin/taxonomy`; tải lỗi thì có nút Tải lại.
- Dòng Sách ngoài mới điền sẵn thể loại của Sách ngoài thêm gần nhất trong đơn (như Lô).
  Chọn gợi ý chuyển sang Sách website thì bỏ thể loại; quay lại Sách ngoài khôi phục như tên/giá.
- **Hiển thị**: bảng Sách trong đơn ghi thể loại ở dòng phụ dưới tên Sách ngoài. Sách ngoài không có ô ảnh; đơn chỉ có Sách ngoài thì ẩn cột ảnh (owner 22/12).
- Audit dòng có thể loại; request không có `categoryCode` giữ fingerprint cũ.
- Ngoài phạm vi: gán thể loại hàng loạt cho dòng cũ, quản lý danh mục thể loại.

## 6. Xuất Excel đơn hàng và Nhập lại theo mã DH (owner duyệt 08/12, thay phần nhập 10/12/2026)

Thay file "Sách đã bán" 8 cột (01/12). Mục đích: giai đoạn chuyển từ sổ Excel tay lên web, chủ
xuất đơn ra Excel, đối chiếu từng khách (đủ sách, đúng giá từng cuốn; tổng tiền tự tính trong
Excel), sửa trong file rồi nhập lại. Chỉ OWNER (backend kiểm, STAFF 403).

- **Hộp Xuất Excel** (`/admin/orders`, mở từ menu ⋮ cạnh Tạo đơn hàng, cùng chỗ với Nhập lại): ghi "Lọc theo Ngày bán (mặc định là ngày thêm sách vào
  đơn)"; chip Hôm nay / Hôm qua / 7 ngày / Tất cả (Tất cả bỏ giới hạn ngày, còn lại tối đa 366
  ngày, 400 `range`); Từ/Đến sửa tay bỏ chip. Khi ô tìm cho ra đơn của đúng một khách: chọn "Tất cả
  khách" hoặc "Đang lọc: <tên>" (mặc định khách đang lọc). Ô tích Nháp, Đang keep, Đóng gói, Hoàn
  tất (mặc định cả 4; bỏ hết thì tắt Tải). Tab/từ khóa/ngày tạo của danh sách không áp.
- **API** `GET /api/v1/admin/orders/sales-export?from&to | all=true&customerId&statuses=DRAFT,…`;
  `no-store`; tên `me-may-don-hang-YYYYMMDD-YYYYMMDD.xlsx` hoặc `me-may-don-hang-tat-ca.xlsx`,
  thêm `-KH-…` khi lọc khách. Hủy/Hoàn và Thùng rác không bao giờ xuất.
- **Sheet `Don hang`**, mỗi dòng sách trong đơn một dòng: Mã dòng · Mã khách · Tên khách · Nguồn
  khách (`Kênh · giá trị` từ hồ sơ hiện tại, ưu tiên như chip đơn) · Mã đơn · Trạng thái · Mã sách
  · Lô hàng · Ngày bán (`dd/MM/yy`) · Thể loại · Tên sách · Số lượng · Giá bán (0 hiện "-") · Trọng
  lượng · Mã combo (cột cuối từ 21/12, chỉ đọc, Nhập lại bỏ qua). Sắp theo tên khách, mã khách, mã đơn, ngày bán, thứ tự thêm. Text không thành công thức. File
  chỉ có một sheet này. **Ô trắng = Nhập lại nhận sửa**, ô xám = không: đơn Nháp/Đang keep để trắng
  Lô hàng, Ngày bán, Số lượng, Giá bán, Trọng lượng (sách ngoài thêm Thể loại, Tên sách); **đơn Hoàn
  tất để trắng Lô hàng và Ngày bán** (từ 15/12/2026); đơn Đang đóng gói xám hết. File cũ có cột
  `Lô` vẫn nhận (có cả hai thì dùng `Lô hàng`); không đọc cột Ghi chú.
- **Nhập lại** `/admin/orders/nhap-doi-chieu`: tìm đơn theo **Mã đơn `DH-…`** rồi so thẳng với đơn trên
  web lúc kiểm tra, không cần đúng file đã xuất. File nhận được là file xuất hoặc sổ của chủ có cột
  Mã đơn và Tên sách hoặc Mã sách (đọc theo tên cột, tự tìm dòng tiêu đề). File ≤ 10 MiB, ≤ 2000
  dòng. Ô trống = giữ giá trị trên web; mọi ô có giá trị khác web là một thay đổi. Riêng **đơn Hoàn
  tất** chỉ nhận sửa **Lô hàng** và **Ngày bán** trên các dòng sách có sẵn (không thêm dòng, không gợi ý
  xóa dòng thiếu trong file, không sửa SL/giá/trọng lượng/tên/thể loại, không đụng tồn kho/reservation/tiền/vận đơn).
- **Khớp dòng trong đơn**: theo Mã dòng → Mã sách → Tên sách trùng hẳn. Nhiều dòng trùng tên thì ưu
  tiên cùng giá, rồi lô, rồi ngày bán. Không khớp = sách thêm mới (giá, Lô hàng và Thể loại của sách ngoài bắt buộc, SL trống = 1, Ngày bán trống =
  hôm nay; sách ngoài cần Tên sách và Trọng lượng; đơn Hoàn tất báo lỗi bỏ qua dòng thêm).
- **Cần tích mới làm**: cuốn web có mà file không có ở đơn Nháp/Đang keep (mặc định giữ lại, tích để xóa);
  dòng thêm có tên gần giống cuốn còn lại trong đơn; dòng có Mã dòng đã bị xóa trên web.
- **Dòng lỗi bị bỏ qua kèm lý do, dòng khác vẫn nhập**: sai Mã đơn, Mã khách khác khách của đơn, Mã
  dòng lặp hoặc thuộc đơn khác, số/ngày sai, lô chưa có trong danh sách (§4.4; "Chưa có lô …, tạo trong Quản lý lô."), thiếu lô ở dòng thêm mới hoặc dòng có thay đổi mà cả web lẫn file đều
  trống lô (17/12; ô trống vẫn giữ lô đang có trên web, dòng không đổi gì không báo), công thức không có kết quả, đơn Đang đóng gói có
  thay đổi ("chỉ để xem"), hoặc đơn Hoàn tất thêm dòng/sửa ngoài Lô hàng và Ngày bán. Mã dòng lặp thì bỏ qua mọi dòng
  mang mã đó. Cuốn của dòng lỗi (kể cả dòng sai Mã đơn) không bị coi là thiếu trong file. Tên khách khác hồ sơ
  (mọi kênh liên hệ) chỉ cảnh báo.
- **API** `POST …/orders/reconcile-import/preview` (chỉ đọc) và `…/confirm` với `fingerprint`,
  `removeItemIds`, `addRows`. Fingerprint gồm version đơn và toàn bộ nội dung đã xem; web hoặc file
  đổi sau khi xem → 409 "Kiểm tra lại trước khi nhập". Lựa chọn ngoài bản xem trước → 400.
- **Xác nhận**: một transaction, khóa đơn theo id, ghi qua `OrderDraftService` (`ITEM_UPDATE` trực tiếp
  `sold_on`/`lot_label` cho đơn Hoàn tất; các trạng thái editable ghi đầy đủ qua `writeItem` giữ tồn, audit); xóa và
  giảm SL chạy trước trên mọi đơn, rồi sửa, rồi thêm. Lỗi lúc ghi (ví dụ hết tồn) hủy cả lần nhập.
  Ghi chú `RECONCILE_IMPORT` "Nhập Excel theo mã đơn · dd/MM HH:mm". Nhập lại cùng file ra "File không
  có thay đổi"; nếu web đã sửa ngược thì áp lại theo file.
- Không migration, không dependency. Ngoài phạm vi: tiền cọc/thanh toán/ship, tạo đơn/khách, đổi
  trạng thái qua file, CSV.

## 7. Tăng tồn nhanh khi thêm sách website (owner duyệt 11/12/2026)

Dùng khi chủ vừa tìm thấy thêm cuốn mà web đang báo hết. Chỉ ở form **Thêm** sách, không có ở sửa dòng và
nhập Excel.

- Thiếu bao nhiêu nút ghi đúng bấy nhiêu: "Có thêm N cuốn, tăng tồn a → b". Số thiếu tính từ số lượng
  đang nhập cộng các dòng cùng mã đang Thiếu tồn trong đơn. Đang có cuốn được giữ
  thì nhắc "Đang giữ N cuốn cho đơn khác hoặc đơn này…".
- Bấm nút mới chỉ là chọn (`aria-pressed`, bấm lại để bỏ). Tồn tăng **cùng transaction** với Thêm vào đơn: hủy hoặc
  lưu lỗi thì tồn không đổi, gửi lại cùng yêu cầu chỉ tăng một lần. Đổi sách, số lượng hoặc nguồn thì bỏ chọn.
- Cuốn vừa tăng vào đơn ngay, kể cả đơn Nháp (17/12/2026); xóa dòng thì cuốn đó về lại số còn bán. Sách Ẩn tăng tồn vẫn Ẩn.
- API: `POST /{id}/items` nhận `addStock` (≥ 1), `expectedStock` và `expectedReserved` (số còn bán, số đang giữ chủ đã thấy), phải gửi
  cả ba. Một trong hai số đã khác (kể cả tab khác vừa tăng tồn cho một đơn keep) →
  409 `stock_changed`, form giữ nội dung và đọc lại tồn; số thêm khác phần thiếu thật, gửi cho sách ngoài hoặc
  khi sửa dòng → 400 `addStock`; vượt sức chứa → 409 `stock_capacity_conflict`.
- Audit sách `ORDER_RESTOCK` có tồn trước/sau; ghi chú đơn "Tăng tồn nhanh MM-…: a → b".

## 8. Gợi ý tên sách ngoài đã nhập (owner duyệt 11/12/2026)

- Chỉ khi thêm Sách ngoài. Bấm vào ô Tên sách hiện 10 tên dùng gần nhất; gõ thì lọc không dấu, mỗi từ gõ phải khớp
  đầu một từ trong tên. Tên trùng sau chuẩn hóa (§2) chỉ hiện một dòng, theo lần nhập mới nhất, kèm giá, gram, lô.
  Lấy từ mọi đơn trừ Thùng rác.
- Chọn một tên điền **tên, trọng lượng, thể loại**; giá và lô không đổi, dưới ô giá có nút "Dùng giá lần trước: …" (chỉ điền khi bấm). Vẫn kiểm
  trùng với sách website như §2.
- Không tô sẵn dòng đầu: Enter giữ tên đang gõ, mũi tên rồi Enter mới chọn; Escape đóng danh sách trước. Lỗi tải gợi
  ý thì ô vẫn nhập bình thường.
- `GET /orders/manual-titles?q=` (OWNER, `q` ≤ 300): `[{title, unitPriceVnd, unitWeightGrams, categoryCode,
  categoryName, lotLabel}]`.

Ngoài phạm vi của §4.2, §7, §8 (owner 11/12): lô trên bill và Tổng quan, lọc lô khi xuất Excel, ghi lô
cho đơn đã khóa. Một dòng có thể là cả thùng sách nên giá và gram rất lớn là hợp lệ, không cảnh báo.

## 9. Tìm sách và tách đơn (owner duyệt 16/12/2026)

### 9.1 Tìm trong bảng Sách trong đơn

- Ô "Tìm sách trong đơn" cạnh tiêu đề, mọi trạng thái, cả khi Đối chiếu và Sửa sách; lọc trên trình duyệt. Khớp tên, mã MM, lô;
  bỏ dấu, phải có đủ mọi từ, thứ tự nào cũng được. Hiện "3/18 dòng"; tổng và số đã đối chiếu luôn tính cả đơn.
- Esc hoặc "Xóa tìm" bỏ lọc. Tải lại giữ từ khóa, sang đơn khác thì xóa; dòng vừa lưu mà bị lọc ẩn thì tự xóa từ khóa.

### 9.2 Tách sang đơn mới hoặc đơn đã có

- Chỉ DRAFT/KEEPING có cột ô tích (ẩn và bỏ chọn khi Đối chiếu). Ô tích tiêu đề chọn các dòng đang hiện; tìm từ khác vẫn giữ dòng
  đã chọn. Thanh "Đã chọn N dòng · tiền · gram" có **Tách đơn**. Bill sửa dở chưa lưu thì nhắc lưu trước.
- Hộp xác nhận: số cuốn từng dòng (mặc định tất cả), tiền chuyển, bảng hai đơn sau khi tách. Đơn cũ phải còn ≥ 1 cuốn. Tiền điền sẵn =
  `min(tiền sách tách, max(0, đã nhận − tiền sách còn lại − phí ship đã lưu))`, sửa được từ 0 tới số đang giữ; chỉ mới cọc thì
  cọc ở lại đơn cũ. Không hỏi lý do, PIN hay cọc lại.
- Đơn mới chép khách, người nhận, hãng, trạng thái, ngày bắt đầu/hạn/số lần gia hạn keep; phí ship, COD, hình thức thu để trống. Khách đã
  lưu trữ và đơn quá hạn vẫn tách được.
- Dòng giữ giá, gram, ngày bán, lô, thể loại, Flash Sale, `combo_id`, xác nhận trùng tên, dấu đối chiếu. Tách cả dòng thì giữ ID; tách một phần thì
  đơn mới có dòng mới. Phần giữ tồn chuyển thẳng (cả đơn Nháp), số còn bán không đổi lúc nào; mã Thiếu tồn vẫn thiếu ở cả hai đơn.
- Cân nặng hai đơn tính lại (cân nhập tay của đơn cũ: giữ, cần xem lại), COD đơn cũ cần xem lại, phí ship đơn cũ giữ. Chính sách ship
  tính theo từng đơn nên có thể tăng tổng ship.
- `POST /{id}/split` `{version, requestId, items[{itemId, quantity}], transferAmount}` (OWNER, mutation `ORDER_SPLIT`) trả kết quả đơn cũ kèm
  `createdOrder {id, orderCode}`; gửi lại cùng yêu cầu trả cùng đơn. Lỗi 400 `items`, `items[i].quantity`, `transferAmount`; 409 khi sai
  version/trạng thái. Hai đơn có ghi chú `ORDER_SPLIT` (≤ 1000 ký tự, có link đơn kia) và audit riêng.
- Tiền chuyển và cách vô hiệu: [ORDER_PAYMENTS](ORDER_PAYMENTS.md#chuyển-tiền-khi-tách-đơn-owner-16122026).
- Không có: gộp đơn (chuyển hết sách sang đơn khác, owner để sau), chuyển sang đơn của khách khác, tách đơn đã chốt.

**Chuyển sang đơn đã có** (`ORDER-SPLIT-02`, owner duyệt 23/12/2026). Hộp có mục **Chuyển sang**: `Đơn mới` và các đơn chưa chốt khác của cùng
khách, mới nhất trước. Khách không có đơn khác thì ẩn mục này và chạy như trên; có thì không chọn sẵn, phải chọn mới bấm được.

- Nhận sách: đơn DRAFT/KEEPING, kể cả quá hạn (có nhãn), Nháp sang keep và ngược lại đều được. READY_TO_SHIP hiện nhưng khóa, phải Mở lại
  trước. Cuốn Thiếu tồn không vào được đơn KEEPING. Cùng cuốn ở đơn nhận thì để dòng riêng.
- Đơn nhận giữ hạn keep, phí ship, người nhận của nó; cân tính lại (cân nhập tay giữ, cần xem lại), COD cả hai cần xem lại. Khác người
  nhận, SĐT hoặc địa chỉ thì hộp cảnh báo, vẫn cho chuyển; một bên để trống thì không cảnh báo.
- Phần giữ: đơn cũ giữ lại `min(đang giữ, còn trên đơn)`, phần dư cộng vào số đơn nhận đang giữ; số còn bán không đổi.
- API thêm cặp `targetOrderId`, `targetVersion` (gửi cả hai hoặc bỏ cả hai), không trả `createdOrder`. 400 khi thiếu một nửa hoặc chọn chính đơn
  đang tách; 409 `target_changed` (`fieldErrors.targetOrderId`) khi đơn nhận khác khách, đã chốt, ở Thùng rác hoặc vừa bị sửa, hộp tự đọc lại
  danh sách và giữ số đã gõ; 409 `stock_conflict` (`fieldErrors.items`) khi sách Thiếu tồn vào đơn keep. Khóa hai đơn theo thứ tự id.
- Xong thì ở lại đơn cũ: "Đã chuyển N cuốn sang DH-…" và link **Mở đơn**.
