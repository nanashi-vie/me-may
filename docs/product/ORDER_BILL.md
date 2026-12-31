# Trang chi tiết đơn, bill gửi khách và cân kiện gợi ý — contract hiện hành

Owner chốt 25/11/2026 (bill, cân kiện) và 26/11/2026 (`ORDER-DETAIL-BILL-01`: bố cục 2
cột, tab Xuất bill). Phần mở rộng của [đơn nội bộ](ORDERS.md); tiền và ảnh bill theo
[ORDER_PAYMENTS](ORDER_PAYMENTS.md). Bằng chứng ở
[ORDER_VERIFICATION](../verification/ORDER_VERIFICATION.md#trang-chi-tiết-đơn-2-cột-và-tab-xuất-bill--26112026).

## Header

- Trái: "Đơn DH-…", badge trạng thái và badge Thanh toán ngay cạnh (nền đặc đậm, chấm tròn trắng, chữ trắng, không viền; giữ bảng danh sách đơn kiểu pastel nhẹ), rồi "Tạo lúc …". Không còn dòng Keep sách/Giao ngay trên tiêu đề.
- Phải: **Chuyển sang đóng gói** (owner 20/12, thay nút Xuất bill và nút cùng tên cuối form; chỉ hiện ở Nháp và Đang keep khi
  đã có sách), **1 nút chính** và menu **⋮**. Chọn nút hoặc mục ⋮ mở panel thao tác dưới header như cũ. Muốn xem bill thì bấm tab Xuất bill.
  Màn từ 1024px ghim header khi cuộn; nhỏ hơn thì không.
- **Bấm Chuyển sang đóng gói** (cả hai tab như nhau, dùng nội dung đang có trên form kể cả chưa lưu, chờ tính xong phí J&T):
  thiếu thông tin thì mở tab Xuất bill, đưa con trỏ tới chỗ thiếu đầu tiên và hiện "Còn thiếu để đóng gói: …" (gồm cả thanh toán
  cuối tháng chưa thu đủ và COD/cân nặng cần kiểm tra lại); đủ thì mở hộp xác nhận người nhận, SĐT, địa chỉ, hãng giao, phí ship,
  COD, cân nặng (Khách tự lấy chỉ tên và SĐT), nhắc `Đã đối chiếu X/Y` nếu chưa đủ nhưng không chặn. Xác nhận thì lưu và chốt, ở lại tab
  đang mở; lỗi thì mở tab Xuất bill để thấy thông báo.
- Nút **＋ Thêm sách** và **Nhận cọc** (cả trên card Chi tiết đơn và phần Nội bộ tab Xuất bill) dùng nút nền đen chữ trắng (`.dark`).

| Trạng thái | Nút chính | Mục trong ⋮ |
|---|---|---|
| Nháp | Bắt đầu keep | Sửa thông tin, Hủy đơn |
| Đang keep | (không; Chuyển sang đóng gói màu cam `#fed7aa`/`#b45309`) | Sửa thông tin, Gia hạn keep (còn gia hạn được), Hủy đơn |
| Đang đóng gói | Đã bàn giao vận chuyển (khóa tới khi đối chiếu đủ, kèm dòng "Đã đối chiếu 3/5" và link mở đối chiếu) | Mở lại đơn đã chốt, Hủy đơn (cả hai khi chưa từng bàn giao); đơn gửi lại cũ đã từng bàn giao: Hoàn đơn |
| Hoàn tất | Hoàn đơn | Sửa mã vận đơn |
| Đã hủy / Đã hoàn đơn | (không) | (không có ⋮) |

- Menu ⋮ (component chung `shared/action-menu`): `aria-label "Thao tác DH-…"`, `aria-controls` trỏ tới menu, mở thì focus mục đầu,
  ↑/↓/Home/End; Esc (cả khi focus ở nút ⋮) đóng và trả focus; bấm ngoài hoặc Tab ra khỏi menu
  hoặc cuộn trang thì đóng; chọn xong focus về nút ⋮; Hủy đơn chữ đỏ.
- Form bill còn thay đổi chưa lưu mà bấm nút chính hoặc mục ⋮: hỏi "Bill có thay đổi chưa lưu.
  Bỏ các thay đổi này và tiếp tục?"; không đồng ý thì quay về tab Xuất bill.

## Hai tab

- **Chi tiết đơn** | **Xuất bill**; ←/→/Home/End đổi tab. `?tab=bill` mở tab bill; link cũ
  `?tab=total` cũng vậy. Đổi tab không mất dữ liệu form bill đang nhập.

### Tab Chi tiết đơn

2 cột (trái 2/3, phải 1/3); dưới 1024px còn 1 cột, không cuộn ngang trang.

- **Trái:** Thông tin cơ bản (Hạn keep — ngày khi Đang keep,
  "—" khi khác —, Mã vận đơn: mã J&T ở đây và ở thẻ Giao hàng là link mở trang tra cứu J&T ở tab mới,
  điền sẵn mã và 4 số cuối SĐT người nhận (owner 15/12, không gửi cả số);
  cạnh mã có nút "Mở J&T": chép mã rồi mở `khachhang.jtexpress.vn/orderTable` để owner dán và tìm (trang đó không nhận mã qua URL); SPX là chữ thường; mã đơn và ngày tạo chỉ ở header) · Sách trong đơn (nút nhỏ
  "＋ Thêm sách" nền đen ở góc phải tiêu đề khi sửa được; ảnh bìa 40×53 cho sách website có ảnh FRONT,
  khung xám chỉ cho sách website thiếu ảnh, sách ngoài để trống; tên sách website là link mở `/admin/sach/:id` ở tab mới, sách ngoài là chữ thường; Sửa chữ thường, Xóa chữ đỏ; "n quyển · m g" căn phải dưới bảng) ·
  Thanh toán (nút nhỏ Nhận cọc nền đen / Hoàn tiền ở góc phải tiêu đề; Tiền sách, Phí ship theo
  phí đã lưu — "Chưa chốt" nếu chưa nhập, "Khách tự lấy", "Miễn phí" hoặc số tiền; **Tổng/Tạm tính**
  chữ to nhất có kẻ trên đồng bộ ngay khi đã lưu phí ship ở Nháp/Đang keep; Đã nhận; Còn thu
  (màu cảnh báo)/Cần hoàn/Đã thanh toán đủ (xanh lá) đậm cỡ thường; đơn Đã hủy không thu thêm:
  tiền còn giữ là Cần hoàn, không giữ thì "Không còn giữ tiền") · Lịch sử thu/hoàn luôn mở.
- **Phải:** Thời gian giữ sách (Đang keep) hoặc dòng tóm tắt keep đã bàn giao · Khách hàng
  (2 dòng không nhãn: tên đậm link hồ sơ không gạch chân + chip 1 kênh TikTok → Threads → Zalo → Facebook → Instagram,
  [màu theo mạng](#màu-chip-mạng-xã-hội-owner-chốt-31122026);
  "mã · SĐT" chữ mờ) · Giao hàng (đã chốt hiện snapshot; đã lưu bill nháp ở Nháp/Đang keep hiện
  thông tin đã lưu kèm "Đã lưu bill · chưa đóng gói" và "Mở tab Xuất bill →"; chưa có hiện
  "Chưa chốt bill" + "Xuất bill →"; lịch sử giao và hàng hoàn thu gọn; đơn đã mở lại ghi
  "Cần xuất lại bill cho đơn này.") · Lịch sử đơn (timeline) · Ghi chú/lịch sử xử lý (5 mới nhất,
  "Xem tất cả").

| Badge Thanh toán ở header (theo thứ tự) | |
|---|---|
| Đã hủy/Đã hoàn đơn, còn giữ tiền | đỏ "Còn giữ x" (không giữ thì không badge) |
| Chưa nhận đồng nào | đỏ "Chưa cọc" |
| Còn thu ≤ 0 (chưa chốt: tiền sách − đã nhận; đã chốt: `balance`) | xanh lá "Đã thanh toán đủ" |
| Còn lại | xanh lá "Đã cọc" |

Timeline: Tạo đơn → Bắt đầu keep (ẩn ở đơn vào thẳng đóng gói, chưa từng keep) → Chốt đơn (ngày tạo lần giao mới nhất không
ABORTED) → Đã bàn giao · Hoàn tất. Đơn hủy chỉ giữ các mốc đã qua (đã từng chốt bill thì vẫn có
Chốt đơn, theo lần chốt mới nhất) rồi "Đã hủy" đỏ; đơn hoàn
thêm "Đã hoàn đơn" đỏ sau mốc bàn giao. Mở lại đơn làm mốc Chốt đơn về xám; lý do mở lại
chỉ ở card Ghi chú. Mốc đã qua cuối cùng có `aria-current="step"`.

### Tab Xuất bill

Hai card cạnh nhau khi vùng nội dung rộng từ 940px (owner 28/12), hẹp hơn thì xếp dọc: trái là **bill gửi
khách sửa trực tiếp** — Người nhận/SĐT/Địa chỉ ở đầu trang 1 (điền sẵn từ hồ sơ khách khi đơn chưa
có), **Phí ship** là ô số ở dòng tiền trang cuối (0 → "Miễn phí", trống → Tạm tính); ô trông như chữ
bill, gạch mờ khi rê, khung khi gõ, chữ gợi ý đỏ mờ khi trống. Phải là **"Nội bộ · không gửi
khách"**, dính dưới header khi cuộn, nút Lưu bill luôn ở đáy cửa sổ: 2 nút chọn Người nhận thanh toán / Thanh toán cuối tháng (giữ nhãn, vẫn lưu
RECIPIENT/MONTHLY cho file J&T sau này), cân nặng + gợi ý, COD, "Còn thiếu: …" khi chưa đủ để
lưu, Hoàn tác / Lưu bill. Không lặp Đã nhận / Còn thu (bill đã có, owner 27/11); chỉ Thanh toán
cuối tháng hoặc Khách tự lấy còn thiếu tiền mới có dòng "Còn thiếu X · Nhận cọc".

| Đơn | Tab |
|---|---|
| Chưa có sách | "Đơn chưa có sách." và nút về tab Chi tiết đơn; form vẫn giữ chữ đang gõ (ẩn) |
| Đã hủy | "Đơn đã hủy, không xuất bill." |
| Nháp / Đang keep | Form; **Lưu bill** (nút phụ, bật khi sửa) lưu linh hoạt nháp bill giữ nguyên trạng thái (`PATCH /{id}/bill`, không đổi tồn/tạo shipment, không chặn thiếu ô hay chưa thu đủ); còn dòng chưa đối chiếu thì nhắc kèm link `Mở đối chiếu sách →`; chốt bằng nút **Chuyển sang đóng gói** ở [header](#header), lưu và chốt đơn 1 bước sang Đang đóng gói, ở lại tab |
| Đang đóng gói | Form; Lưu bill sửa thông tin bill |
| Hoàn tất / Đã hoàn đơn | Chỉ xem: ô trên bill thành chữ thường, không Lưu bill/Chuyển sang đóng gói/Hoàn tác/Nhận cọc |

Bấm Chuyển sang đóng gói khi còn thiếu: toast đỏ "Còn thiếu để đóng gói: …" và con trỏ vào ô thiếu đầu tiên. Lỗi khi lưu hiện ở đầu card Nội bộ.

- **Đồng bộ hồ sơ khách từ Xuất bill / Sửa thông tin đơn** (chốt 08/12/2026): khi lưu bill (`PATCH /{id}/bill`), chốt đóng gói (`POST /{id}/finalize`), sửa bill ở Đang đóng gói (`PATCH /{id}/shipping`) hoặc `⋮ → Sửa thông tin đơn` (`PUT /{id}`):
  - Nếu hồ sơ khách đang trống SĐT hoặc Địa chỉ (trừ `PICKUP` không động địa chỉ), hệ thống **tự điền** giá trị vừa nhập vào hồ sơ khách và lan sang các đơn Nháp/Đang keep/Đang đóng gói khác còn trống hoặc trùng giá trị cũ.
  - Nếu hồ sơ khách đã có sẵn Tên, SĐT hoặc Địa chỉ khác với giá trị đang nhập, hiện ô tick **"Cập nhật thông tin người nhận vào hồ sơ khách hàng"** (mặc định tắt; `syncCustomerProfile=true` khi chọn) để tránh đơn gửi tặng ghi đè hồ sơ gốc.
  - Nếu SĐT đồng bộ về bị trùng với khách khác, không chặn lưu bill; `MutationResult.duplicatePhoneMatches` trả danh sách trùng và chi tiết đơn hiện thông báo nhắc (đóng được) kèm link tới hồ sơ trùng.
- **Đối chiếu sách trước khi bàn giao** (owner 10/12/2026, thay bản 01/12): card Sách trong đơn có nút bật/tắt
  `Đối chiếu sách (X/Y)` ở Nháp, Đang keep và Đang đóng gói. Đang bật thì tạm ẩn `Sửa · Xóa`; bấm dòng (hoặc
  Enter/Space) để đánh dấu, nền cam `#ffedd5` giữ nguyên khi tắt chế độ; không có nút chọn tất cả.
  - Dấu lưu ở backend từng dòng kèm người và giờ, thấy được trên mọi máy. Lưu lỗi thì bỏ dấu, báo và tải lại đơn.
  - Thêm dòng, tăng `SL` hoặc đổi tên sách (kể cả nhập Excel) thì dòng đó phải đối chiếu lại. Giảm `SL`, đổi
    giá/gram, chuyển sang đóng gói, mở lại đơn đều giữ dấu.
  - Đủ mọi dòng mới bàn giao được, gồm Khách tự lấy; backend chặn bằng `409 books_unchecked`, không có ngoại lệ.
  - Đánh dấu xong dòng cuối và server đã lưu thì hiện toast `Đã đối chiếu đủ X/X dòng sách.` (owner 27/12); mở
    đơn đã đủ sẵn thì không báo, chế độ đối chiếu không tự tắt.
- **Giao hàng** (owner 27/11): 3 nút J&T Express (mặc định) / Shopee Express / Khách tự lấy
  ở đầu phần Nội bộ. Shopee Express cùng luật J&T. Khách tự lấy: bill ẩn Địa chỉ, Phí ship ghi
  "Khách tự lấy" (phí 0, Tổng tiền = tiền sách); Nội bộ ẩn phương thức/cân/COD; lưu chỉ cần
  tên + SĐT; nút chính "Khách đã lấy hàng", timeline "Khách đã lấy · Hoàn tất", ô Mã vận đơn
  ghi "Khách tự lấy". Contract backend ở [ORDERS mục 11](ORDERS.md#11-chốt-giao-jt-và-snapshot).
- Form giữ quy tắc điền sẵn, COD gợi ý, retry cùng `requestId`, lỗi theo ô. "Hoàn tác" (khi
  có thay đổi) trả về giá trị đã lưu. Nhận cọc nằm cạnh dòng Đã nhận.
- Đơn tải lại khi form đang có thay đổi (sau Nhận cọc, 409…): giữ chữ đã gõ và bắt bấm
  "Đã kiểm tra lại COD và cân nặng". Sau một lệnh lưu thành công, form lấy lại giá trị đã lưu;
  nếu lần tải lại sau lệnh lỗi mạng thì chữ gõ sau đó không bị thay. Đơn bị phiên khác chuyển
  sang Hoàn tất/Đã hoàn đơn: form chuyển chỉ xem với giá trị đã lưu.

## Cân kiện gợi ý

- Đơn chưa chốt tự điền Trọng lượng sau đóng gói = tổng trọng lượng sách + 1.000 g (cố định
  trong code), kèm dòng "Sách 850 g + 1.000 g đóng gói". Ô vẫn sửa được; là số ước tính.
- Đơn đã chốt giữ số đã lưu, không có dòng gợi ý.
- Có sách thiếu trọng lượng: để trống, ghi "Chưa đủ trọng lượng sách, nhập số cân thật".
- Tải lại do đơn đổi: chưa sửa ô thì tính lại; đã sửa hoặc xóa trắng thì giữ nguyên.

## Phí J&T, ship khách chịu và COD nhập J&T

Owner chốt 29/11/2026 (`ORDER-JNT-FEE-01`), thay quy tắc 17/11 "phí ship nhập tay, không tự
tính phí J&T". Mọi số nguyên VND, cân là Trọng lượng sau đóng gói. Bảng giá J&T và chính sách
ship cố định một chỗ ở backend `JntFees` (đổi giá thì sửa code); backend tính, frontend chỉ hiển thị
qua `GET /api/v1/admin/orders/{id}/shipping-quote?weightGrams&shippingFee&provider&mode` (OWNER,
gọi sau ~250 ms ngừng gõ; tiền sách/đã nhận đọc từ đơn đã lưu; phí trống thì dùng phí gợi ý).

**Phí J&T (nội bộ, không lên bill gửi khách)**
- **Ship thực tế** = 20.000 khi cân ≤ 3000 g; trên đó + 6.000 cho mỗi 1000 g dư, phần lẻ tròn
  lên: 3000 g → 20k, 3001 g → 26k, 4000 g → 26k, 4001 g → 32k, 5747 g → 38k.
- **Phí khai giá** = 0,108% × `declaredValue` (tiền sách), làm tròn thông thường đến đồng:
  485.000 → 524.
- **Tổng ship J&T** = Ship thực tế + Phí khai giá. **Tiệm chịu thêm** = Tổng ship J&T − Ship
  khách chịu (âm = tiệm có lời).

**Ship khách chịu** (`shippingFee`, ô Phí ship trên bill) gợi ý theo tiền sách `goodsTotal`:

| Tiền sách | Ship khách chịu gợi ý |
|---|---|
| < 150.000 | 25.000 |
| 150.000 – < 300.000 | 20.000 |
| 300.000 – 500.000 | 16.000 |
| > 500.000 | Ship thực tế − min(50% Ship thực tế, 50.000) |

- Đơn ≤ 500.000 nặng trên 3000 g: + 6.000 mỗi 1000 g dư, tròn lên (485k, 5747 g → 34.000).
  Đơn > 500.000 đã tính theo cân qua Ship thực tế (600k, 9000 g → 56.000 − 28.000 = 28.000).
- Ô trống: tự điền khi đủ cân và tiền sách, tự cập nhật khi cân/tiền sách đổi. Ô đã có số khác
  gợi ý (sửa tay, nhập từ lúc tạo/keep): giữ nguyên, hiện "Theo chính sách: X [Áp dụng]".
  Chưa có cân thì chưa gợi ý.
- Áp dụng J&T cả hai hình thức thanh toán; Shopee Express nhập tay; Khách tự lấy phí 0.

**COD nhập J&T**
- J&T + Người nhận thanh toán: **COD = max(0, Cần thanh toán − Tổng ship J&T)**, tức tiền sách
  − đã nhận + Ship khách chịu − Tổng ship J&T (khách trả shipper COD + phí J&T = Cần thanh toán).
  Ví dụ 485.000 − 100.000 + 38.000 − 38.524 = 384.476. Số âm: COD 0 kèm cảnh báo "Khách sẽ trả
  shipper nhiều hơn số còn thu X đ, nên đổi sang Thanh toán cuối tháng hoặc giảm Phí ship";
  không chặn lưu.
- J&T + Thanh toán cuối tháng: COD 0 như cũ, vẫn tính bộ phí để đối chiếu. Shopee Express giữ
  COD gợi ý max(0, bill − đã nhận). Admin vẫn sửa COD; quy tắc COD needsReview giữ nguyên.

**Lưu và hiển thị**
- Chốt/sửa bill đóng gói ghi `jntActualFee`, `jntInsuranceFee`, `jntTotalFee` vào snapshot lần
  giao (jsonb, không migration). Bill nháp (Nháp/Đang keep) chưa có snapshot: card gọi quote từ
  cân/phí đã lưu. Snapshot trước 29/11 không có khóa: ẩn dòng, không tính bù. Lần tải đầu tự điền
  phí/COD vẫn tính là chưa sửa (như cân gợi ý).
- Tab Xuất bill, phần Nội bộ: khối chỉ đọc dưới Trọng lượng/COD, cập nhật khi gõ cân — Ship
  thực tế, Phí khai giá (0,108% × tiền sách), Tổng ship J&T, Ship khách chịu, Tiệm chịu thêm,
  COD gợi ý [Dùng số này]. Không dòng nào lên bill gửi khách.
- Card Giao hàng (đơn hàng chỉ OWNER, như toàn module): sau "Thanh toán ship" là Ship thực tế · Phí khai giá ·
  Tổng ship J&T · Ship khách chịu · Tiệm chịu thêm · **COD nhập J&T** (nút copy số không dấu
  chấm) và Khai giá (giá trị hàng) có nút copy.
- Nút `Sao chép người nhận` ở tiêu đề card Giao hàng (owner 27/12): chép tên, SĐT, địa chỉ thành một dòng
  chỉ có giá trị, cách nhau bằng dấu phẩy; ô trống thì bỏ, địa chỉ nhiều dòng gộp lại, Khách tự lấy không có
  địa chỉ. Đã chốt thì lấy snapshot, chưa chốt thì lấy bill đã lưu. Mọi nút copy trong đơn báo bằng toast.

## Bill để chụp màn hình

- Chỉ OWNER, trong tab Xuất bill. Không có link công khai, tải ảnh, in hay PDF.
- Hiện: logo tròn (favicon 192px) bên trái "Mẹ Mây" và "Sách ngoại văn cho bé", **ngày xuất bill** ở góc phải trên (ngày `serverNow`, giờ Việt Nam),
  **Người nhận** (thay "Khách" từ 27/11), **SĐT** cùng hàng, tên dài thì xuống hàng riêng (ô SĐT người nhận, trống thì SĐT hồ sơ; bill chỉ xem dùng SĐT đã lưu trên đơn),
  **Địa chỉ** (ô địa chỉ đang nhập, trống thì địa chỉ đã lưu; trống hẳn thì ẩn dòng); mỗi
  dòng bảng 5 cột tiêu đề đậm **STT · Tên sách · SL · Đơn giá · Thành tiền** (STT đếm liên
  tục qua các trang); các khoản tiền bên dưới.
- Không hiện: mã đơn, mã khách, kênh liên hệ, trọng lượng, COD, mã sách, nguồn sách, ghi chú,
  thông tin chuyển khoản/QR (owner hoãn 27/11; khi làm lại chọn lưu QR trong Git công khai hay
  file riêng phục vụ qua API chỉ OWNER).
- Bill đi theo form khi gõ: Tổng tiền = tiền sách + phí ship đang nhập; dòng cuối = Tổng tiền
  − đã nhận. Form có thay đổi chưa lưu thì dải vàng "Chưa lưu — bấm Lưu bill trước khi chụp
  gửi khách" hiện ngoài khung bill.

| Trường hợp | Bill hiện |
|---|---|
| Có phí ship | Tiền sách, Phí ship, Tổng tiền, Đã thanh toán, dòng cuối |
| Phí ship bằng 0 | Phí ship Miễn phí |
| Ô phí ship trống | "Tạm tính, chưa gồm phí ship"; ô Phí ship "nhập phí", dòng tổng là Tạm tính |
| Dòng cuối | Cần thanh toán / Đã thanh toán đủ (xanh lá, 11/12) / Tiền thừa; hai dòng còn lại đỏ |

- Tiền sách là `goodsTotal` (= tổng tiền các dòng; không còn giảm giá đơn từ V50).
- Khung 560px, màu cố định, nút ‹ Trước / Sau › nằm ngoài khung. 15 dòng mỗi trang (từ 28/12), có
  "Trang 1/3" khi nhiều trang, phần tiền chỉ ở trang cuối; về trang 1 khi số sách đổi. Tên dài
  xuống dòng, không cắt.

## Dữ liệu backend dùng

`GET /api/v1/admin/orders/{id}` trả thêm (chỉ đọc, không migration): `items[].coverUrl`
(endpoint ảnh admin `/admin/books/{id}/media/FRONT/content` khi có FRONT ACTIVE), `shipments[].createdAt`,
`completedAt`, `cancelledAt`, `customerChannel`, `customerProfile` (`{fullName, phone, defaultAddress}` từ hồ sơ sống để form bill biết phần trống/khác). Frontend chịu được khi thiếu các field này.
Kênh và hồ sơ khách lấy trong cùng câu truy vấn của API xem chi tiết (`left join customer`); các lần đọc
đơn nội bộ trong thao tác ghi không truy vấn kênh.

## Màu chip mạng xã hội (owner chốt 31/12/2026)

Chip kênh của khách ở card Khách hàng (chi tiết đơn) và ở gợi ý `@` của Ghi chú nhanh dùng chung `app-channel-chip`:
nền đặc màu thương hiệu, chữ trắng, tương phản từ 4,5:1.

| Mạng | Nền |
|---|---|
| Zalo | `#0068ff` |
| Facebook | `#0866ff` |
| TikTok, Threads | `#000` (chữ trắng trên hồng TikTok `#fe2c55` chỉ 3,7:1) |
| Instagram | chuyển `#833ab4` → `#c13584` → `#d62976` |

- Zalo và Facebook gần trùng màu, TikTok và Threads cùng đen: phân biệt bằng tên mạng ở đầu chip, không thêm logo.
- Danh sách đơn và danh sách khách giữ chữ thường `Zalo: …`, không tô màu.
- Chip là tài khoản đầu tiên có trong hồ sơ, **không phải** nơi khách tìm đến tiệm. Muốn lưu nguồn khách thật cần thêm trường riêng.
