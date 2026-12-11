# Sách trong đơn và chọn khách — contract hiện hành

Tách từ mục 5–6 [đơn nội bộ](ORDERS.md) ngày 25/11/2026; cập nhật theo `ORDER-PICKER-01`
owner duyệt cùng ngày. Bằng chứng: [ORDER_VERIFICATION](../verification/ORDER_VERIFICATION.md).

## 1. Item CATALOG/MANUAL và giá chốt từng cuốn

CATALOG: tìm tên/mã MM qua admin API phân trang, hiển thị bìa, mã, tên,
khoảng giá/sale tham khảo, weightG, totalStock/reservedQuantity/stock và publication.
stock là còn bán; reservedQuantity là ACTIVE; tổng tại tiệm = stock + ACTIVE.
Cho chọn sách Ẩn còn tồn; không chọn sách trong Thùng rác. CATALOG
không đồng nghĩa đang public; không publish hay tạo listing mới khi thêm đơn.
Thiếu giá/trọng lượng catalogue không tự điền0: admin bổ sung snapshot.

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
book_variant/listing, không giữ/trừ tồn website. Các FK catalogue phải NULL.
CATALOG lưu book_copy_id/listing_id khớp nhau và snapshot mã/tên/giá/trọng lượng.
Ảnh để nhận diện, thiếu có fallback; không giữ media vĩnh viễn vì item.

DRAFT/KEEPING được thêm/sửa/xóa; KEEPING xóa/giảm quantity bắt buộc nhập lý do.
Lưu snapshot cuốn/số bỏ/actor/time trong history; hoàn tồn cùng transaction.
Draft được thiếu weight CATALOG trong lúc bổ sung; chỉ giữ/chốt khi
mọi item có giá và weight hợp lệ; constraint weight cho phép NULL ở draft.

### 1.1 Sửa nhập sai trên đơn Khách tự lấy đã Hoàn tất (owner duyệt 11/12/2026)

Đơn Khách tự lấy không mở lại được, nên dòng sách có nút **Sửa** ngay trên đơn COMPLETED (chỉ `PICKUP`). Đơn gửi
hãng vận chuyển dùng Mở lại đơn; Đã hủy/Đã hoàn đơn vẫn khóa. Không có Xóa và Thêm sách, không cần PIN.

- Sửa được: giá, gram/quyển, ngày bán; sách ngoài thêm tên, lô, thể loại. Số lượng khóa.
- **Lý do sửa** bắt buộc (tối đa 300 ký tự) và phải có ít nhất một thay đổi. Ghi chú đơn lưu `ITEM_CORRECTED` với
  giá trị cũ → mới và lý do; audit ghi như mọi lệnh sửa dòng.
- Không đổi tồn, reservation, ngày hoàn tất, giao dịch tiền, dấu đối chiếu, snapshot lần giao hay sách website; vẫn
  sửa được khi sách website đã vào Thùng rác. Doanh thu tự tính lại ở ngày hoàn tất cũ.
- Giá mới làm lệch tiền vẫn lưu. Form hiện Tổng đơn cũ → mới và Còn thu/Cần hoàn; chủ tự ghi Nhận cọc/Hoàn tiền.
- Dùng `PATCH /{id}/items/{itemId}` sẵn có: 400 field `reason`/`quantity`/`unitWeightGrams`, 409 `transition_conflict`
  cho đơn hoàn tất loại khác.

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
Focus chuyển tới nút đổi sau khi chọn và tới ô tìm sau khi đổi.

Triển khai backend trước frontend; không migration. Giao diện cũ với backend mới tạm thời
vẫn bắt xác nhận cả gợi ý gần giống.

## 4. Ngày bán, lô hàng và bảng sách (owner chốt 28/11/2026)

- **Ngày bán** (`order_items.sold_on`, ngày giờ Việt Nam, V41): tự là ngày thêm dòng; chỉ hộp
  Sửa dòng có ô "Ngày bán", không sau hôm nay (400 `soldOn`). Dòng cũ lấy theo `added_at`.
  Doanh thu ở trang Tổng quan **không** dùng ngày bán: owner chốt 03/12 tính theo ngày Hoàn tất
  (`completed_at`) của đơn, cộng phí ship (xem [thiết kế dashboard](DASHBOARD.md)).
  Ngày bán vẫn dùng cho bảng Sách và các bộ lọc ở mục này.
- **Lô hàng** (`lot_label`, tối đa 60 ký tự, V41): chỉ Sách ngoài, chữ tự do theo quy tắc của
  chủ tiệm, không bắt buộc; bỏ khoảng trắng hai đầu, giữ hoa/thường và dấu. Ô nằm ngang Trọng
  lượng (5:5); sách website giữ ô Trọng lượng nửa bên trái. Gợi ý 10 lô dùng gần nhất
  (`GET /orders/lots`, chỉ OWNER) qua `datalist`; dòng mới điền sẵn lô của Sách ngoài thêm gần
  nhất trong đơn. Gửi lô cho sách website: 400 `lotLabel`. Không lên bill, chưa tìm/lọc theo lô.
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
  (theo ngày Hoàn tất). Card theo khoảng lọc **Thêm sách**; không lọc/lọc Tạo đơn/Bàn giao thì
  là hôm nay; không đổi theo ô tìm, tab, nút phụ, sort, trang. Tải riêng, giữ số cũ khi tải, lỗi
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
- **Bấm card** (owner duyệt 09/12, đợt 2): cả 3 card là một nút bật/tắt (`aria-pressed`). Bấm
  khi chưa lọc Thêm sách → tab Tất cả, lọc Thêm sách đúng khoảng ngày card đang hiện (hôm nay
  nếu chưa có số), bỏ nút phụ/sort/loại ngày khác, giữ ô tìm; đơn hủy/hoàn vẫn hiện ở danh sách,
  số lệch thấy ở tab Hủy/Hoàn. Đang lọc Thêm sách thì card nhấn (viền xanh, nền `#eff6ff`), bấm
  lần nữa bỏ lọc ngày.
- **Dòng sách xanh** dưới tên khách: `GET /orders` trả `matchedItems` là các dòng thỏa **mọi**
  điều kiện đang có: khớp từ tìm (nếu có) và Ngày bán trong `soldFrom/To` (nếu có). Hiện
  `Tên ×SL` (tối đa 2 + `(+N cuốn khác)`), **không còn chữ "Khớp sách:"** cả khi tìm lẫn khi lọc;
  trình đọc màn hình đọc nhãn ẩn "Sách khớp:".

## 5. Thể loại sách ngoài (owner duyệt 01/12/2026)

- Mục đích: mọi cuốn đã bán đều có thể loại để sau này xuất file đối soát theo ngày bán.
  Dùng đúng danh mục thể loại của web (bảng `category`); cách gọi riêng trong bảng của chủ
  (ví dụ "Pic mới") không phải dữ liệu cần lưu.
- **Dữ liệu** (V43): `order_items.category_id` trỏ `category(id)`, NULL được; chỉ Sách ngoài
  (CHECK như `lot_label`). API nhận/trả `categoryCode` (mã như sách); gửi cho sách website
  hoặc mã không tồn tại: 400 `categoryCode`. Sách website lấy thể loại từ `listing.category_id` khi cần (`book_copy` không có cột này).
- **Form**: ô "Thể loại" không bắt buộc, hàng riêng bên dưới Trọng lượng và Lô hàng. Bấm vào hiện đủ danh
  sách; gõ để lọc không dấu, khớp đầu từ (`pic` → Picture book, `bb` → Board book, `lich` →
  Lịch sử). Phải chọn một mục trong danh sách; chữ không khớp báo lỗi tại ô, không lưu. Danh
  sách lấy từ `GET /api/v1/admin/taxonomy`.
- Dòng Sách ngoài mới điền sẵn thể loại của Sách ngoài thêm gần nhất trong đơn (như Lô).
  Chọn gợi ý chuyển sang Sách website thì bỏ thể loại; quay lại Sách ngoài khôi phục như tên/giá.
- **Hiển thị**: bảng Sách trong đơn ghi thể loại ở dòng phụ dưới tên Sách ngoài.
- Audit dòng có thể loại; request không có `categoryCode` giữ fingerprint cũ.
- Ngoài phạm vi: xuất Excel, gán thể loại hàng loạt cho dòng cũ, quản lý danh mục thể loại.

## 6. Xuất Excel đơn hàng và Nhập lại theo mã DH (owner duyệt 08/12, thay phần nhập 10/12/2026)

Thay file "Sách đã bán" 8 cột (01/12). Mục đích: giai đoạn chuyển từ sổ Excel tay lên web, chủ
xuất đơn ra Excel, đối chiếu từng khách (đủ sách, đúng giá từng cuốn; tổng tiền tự tính trong
Excel), sửa trong file rồi nhập lại. Chỉ OWNER (backend kiểm, STAFF 403).

- **Hộp Xuất Excel** (`/admin/orders`): ghi "Lọc theo Ngày bán (mặc định là ngày thêm sách vào
  đơn)"; chip Hôm nay / Hôm qua / 7 ngày / Tất cả (Tất cả bỏ giới hạn ngày, còn lại tối đa 366
  ngày, 400 `range`); Từ/Đến sửa tay bỏ chip. Khi ô tìm cho ra đơn của đúng một khách: chọn "Tất cả
  khách" hoặc "Đang lọc: <tên>" (mặc định khách đang lọc). Ô tích Nháp, Đang keep, Đóng gói, Hoàn
  tất (mặc định cả 4; bỏ hết thì tắt Tải). Tab/từ khóa/ngày tạo của danh sách không áp.
- **API** `GET /api/v1/admin/orders/sales-export?from&to | all=true&customerId&statuses=DRAFT,…`;
  `no-store`; tên `me-may-don-hang-YYYYMMDD-YYYYMMDD.xlsx` hoặc `me-may-don-hang-tat-ca.xlsx`,
  thêm `-KH-…` khi lọc khách. Hủy/Hoàn và Thùng rác không bao giờ xuất.
- **Sheet `Don hang`**, mỗi dòng sách trong đơn một dòng: Mã dòng · Mã khách · Tên khách · Nguồn
  khách (`Kênh · giá trị` từ hồ sơ hiện tại, ưu tiên như chip đơn) · Mã đơn · Trạng thái · Mã sách
  · Lô · Ngày bán (`dd/MM/yy`) · Thể loại · Tên sách · Số lượng · Giá bán (0 hiện "-") · Trọng
  lượng. Sắp theo tên khách, mã khách, mã đơn, ngày bán, thứ tự thêm. Text không thành công thức. File
  chỉ có một sheet này. **Ô trắng = Nhập lại nhận sửa**, ô xám = không: đơn Nháp/Đang keep để trắng
  Ngày bán, Số lượng, Giá bán, Trọng lượng; sách ngoài thêm Lô, Thể loại, Tên sách.
- **Nhập lại** `/admin/orders/nhap-doi-chieu`: tìm đơn theo **Mã đơn `DH-…`** rồi so thẳng với đơn trên
  web lúc kiểm tra, không cần đúng file đã xuất. File nhận được là file xuất hoặc sổ của chủ có cột
  Mã đơn và Tên sách hoặc Mã sách (đọc theo tên cột, tự tìm dòng tiêu đề). File ≤ 10 MiB, ≤ 2000
  dòng. Ô trống = giữ giá trị trên web; mọi ô có giá trị khác web là một thay đổi.
- **Khớp dòng trong đơn**: theo Mã dòng → Mã sách → Tên sách trùng hẳn. Nhiều dòng trùng tên thì ưu
  tiên cùng giá và ngày bán. Không khớp = sách thêm mới (giá bắt buộc, SL trống = 1, Ngày bán trống =
  hôm nay; sách ngoài cần Tên sách và Trọng lượng).
- **Cần tích mới làm**: cuốn web có mà file không có (mặc định giữ lại, tích để xóa); dòng thêm có
  tên gần giống cuốn còn lại trong đơn; dòng có Mã dòng đã bị xóa trên web.
- **Dòng lỗi bị bỏ qua kèm lý do, dòng khác vẫn nhập**: sai Mã đơn, Mã khách khác khách của đơn, Mã
  dòng lặp hoặc thuộc đơn khác, số/ngày sai, công thức không có kết quả, đơn Đóng gói/Hoàn tất có
  thay đổi ("chỉ để xem"). Mã dòng lặp thì bỏ qua mọi dòng
  mang mã đó. Cuốn của dòng lỗi (kể cả dòng sai Mã đơn) không bị coi là thiếu trong file. Tên khách khác hồ sơ
  (mọi kênh liên hệ) chỉ cảnh báo.
- **API** `POST …/orders/reconcile-import/preview` (chỉ đọc) và `…/confirm` với `fingerprint`,
  `removeItemIds`, `addRows`. Fingerprint gồm version đơn và toàn bộ nội dung đã xem; web hoặc file
  đổi sau khi xem → 409 "Kiểm tra lại trước khi nhập". Lựa chọn ngoài bản xem trước → 400.
- **Xác nhận**: một transaction, khóa đơn theo id, ghi qua `OrderDraftService` (giữ tồn, audit); xóa và
  giảm SL chạy trước trên mọi đơn, rồi sửa, rồi thêm. Lỗi lúc ghi (ví dụ hết tồn) hủy cả lần nhập.
  Ghi chú `RECONCILE_IMPORT` "Nhập Excel theo mã đơn · dd/MM HH:mm". Nhập lại cùng file ra "File không
  có thay đổi"; nếu web đã sửa ngược thì áp lại theo file.
- Không migration, không dependency. Ngoài phạm vi: tiền cọc/thanh toán/ship, tạo đơn/khách, đổi
  trạng thái qua file, CSV.
