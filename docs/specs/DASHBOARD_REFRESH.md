# Làm mới card và biểu đồ trang Tổng quan

**Trạng thái:** bản thiết kế chờ owner duyệt (brainstorm 04/12/2026). Đây là phần thay đổi
trên contract hiện hành [DASHBOARD](../product/DASHBOARD.md): mục nào không nhắc ở đây thì
giữ nguyên quy tắc cũ. Khi hoàn tất, gộp vào DASHBOARD.md rồi xóa file này.

Ghi chú nguồn: **[owner]** = chủ tiệm chốt trong buổi brainstorm 04/12; **[agent]** = lựa
chọn của agent, owner có thể sửa khi đọc.

## 1. Vì sao làm

Bản đầu (03/12) đúng số liệu nhưng card và biểu đồ còn đơn giản, "không sống động". Owner
muốn card theo mẫu "subcom" (nền màu nhạt từng chỉ số, ô %, số chênh lệch), số tổng doanh thu
đặt ngay trong card biểu đồ như mẫu "Shopeers", lượt truy cập lên hàng card trên cùng và
thêm một biểu đồ kiểu "Performance" của mẫu "Shoplytic". [owner]

**Thành công:** nhìn hàng card là biết tiệm đang lên hay xuống ở từng mặt; số tiền lớn vẫn
đọc được trong một liếc; thấy được khách vào web có xem sách không; bấm một card là tới
trang làm việc tương ứng.

## 2. Mục tiêu, ngoài phạm vi, phản mục tiêu

**Mục tiêu**
- Hàng card mới (mục 3), card kiểu A (mục 4.1). [owner]
- Card Tổng doanh thu gộp số tổng + biểu đồ (mục 4.2), số tiền viết gọn (mục 5). [owner]
- Biểu đồ Truy cập & xem sách (mục 4.3). [owner]
- Bố cục hướng 1 (mục 4.4); card bấm được (mục 4.5). [owner]

**Ngoài phạm vi**
- Bộ lọc sẵn khi mở trang từ card; bộ lọc "có mua trong khoảng ngày" ở trang Khách. [owner]
- Trang riêng cho lượt truy cập; đổi cách đếm truy cập/xem sách (giữ DASHBOARD §5.7).
- Đổi quy tắc doanh thu, khách, đơn, ngày bán đông nhất, bán chạy (giữ DASHBOARD §5).

**Phản mục tiêu**
- Số viết gọn làm sai số thật: số đầy đủ phải luôn xem được (rê chuột, tooltip, trình đọc màn hình).
- Đỏ thương hiệu `#9B1C28` hoặc màu đỏ/vàng trạng thái dùng làm màu trang trí card.
- Thêm thư viện icon/biểu đồ mới; gọi thêm API (mọi số vẫn trong một lần tải).
- Biểu đồ hai trục dọc.

## 3. Hàng card trên cùng

Thứ tự: **Lượt truy cập · Mã sách đang bán · Khách · Đơn hàng**. Doanh thu rời hàng này vào
card biểu đồ. [owner; card Lượt xem sách bị owner bỏ, thay bằng Mã sách đang bán]

| Card | Số lớn | Ô % | Dòng phụ |
|---|---|---|---|
| Lượt truy cập | Tổng trong kỳ (DASHBOARD §5.7) | So kỳ trước | `+N hôm nay` |
| Mã sách đang bán | Số mã **hiện tại** đang Xuất bản và Còn hàng, không trong Thùng rác | Số mã mới trong kỳ so số mã mới kỳ trước | `+N mã mới trong kỳ` (chính tử số của ô %) |
| Khách | Như DASHBOARD §5.3 | So kỳ trước | `+N hôm nay` |
| Đơn hàng | Như DASHBOARD §5.4 | So kỳ trước | `+N hôm nay` |

- **Mã sách đang bán** [owner chọn "đang bán trên web"]: số lớn là ảnh chụp lúc xem (không
  lưu lịch sử theo ngày nên không có "kỳ trước" của chính nó). Phần so sánh dùng **số mã mới
  tạo trong kỳ** (`book_copy.created_at` trong kỳ, giờ VN, trừ Thùng rác, mọi trạng thái xuất
  bản) so với kỳ trước cùng số ngày. [owner chọn so sánh mã mới; cách đếm "mã mới" là agent]
- "Xuất bản và Còn hàng" dùng đúng điều kiện public đang dùng: `listing.publication_status =
  'PUBLISHED'` và `book_copy.availability = 'AVAILABLE'` (cột này do `BookStockService` đặt từ
  tồn gộp theo mã MM > 0), `book_copy.deleted_at` rỗng; nên số trên card bằng số sách khách
  thấy còn hàng trên web. [agent, từ builder check]
- Ô % giữ quy tắc cũ: làm tròn số nguyên, `▲`/`▼`, kỳ trước bằng 0 thì `—`.

## 4. Giao diện

### 4.1 Card kiểu A [owner chọn từ 3 bản phác]
- Mỗi card một nền màu nhạt cố định, viền cùng tông, icon trong ô vuông bo góc ở góc phải
  trên. Ô % nền trắng, chữ xanh lá `#067647` ▲ / đỏ `#B42318` ▼ như cũ.
- Màu [agent, tránh đỏ/vàng để không lẫn với tăng/giảm và dải nhắc việc]:
  Lượt truy cập xanh dương `#EFF6FF`/viền `#D1E9FF`/ô icon `#D1E9FF`;
  Mã sách đang bán tím `#F4F3FF`/`#E4E1FF`; Khách xanh ngọc `#F0FDF9`/`#CCFBEF`;
  Đơn hàng cam nhạt `#FEF6EE`/`#FDEAD7`. Chữ giữ `#1F2328`/`#667085`.
- Icon SVG nội tuyến như các trang admin khác (mắt, sách, người, hóa đơn), `aria-hidden`. [agent]

### 4.2 Card Tổng doanh thu [owner theo mẫu Shopeers]
- Chiếm 2/3 hàng. Cột trái (khoảng 180px): tiêu đề "Tổng doanh thu", số tổng viết gọn (mục 5),
  ô %, dòng "so với `6tr2` kỳ trước" (ẩn dòng này khi kỳ trước bằng 0, ô % đã hiện `—`),
  dòng "Hôm nay `0đ`" = doanh thu hôm nay theo DASHBOARD §5.2, số đã có trong API. Bên phải là biểu đồ doanh thu hiện
  có (đường cong monotone, vùng gradient, đường kỳ trước, crosshair, tooltip).
- Trục dọc dùng cùng cách viết gọn (`2tr5`, không còn `2,5tr`); tooltip vẫn hiện số đầy đủ.
- Dưới ~900px chiều rộng card, cột số chuyển lên trên biểu đồ. [agent]

### 4.3 Biểu đồ Truy cập & xem sách [owner chọn cặp "truy cập vs xem sách"]
- Cột = lượt truy cập (xanh dương `#257DE0`), đường cong = lượt xem sách (cam `#F79009`),
  **một trục dọc chung** (cùng đơn vị "lượt"). Cặp màu đã qua validator dataviz trên nền trắng
  (CVD ΔE 30, normal-vision đạt); tím bị loại vì quá gần xanh dương. [agent]
- Theo kỳ đang chọn, mỗi điểm một ngày, gộp tuần khi kỳ > 92 ngày như biểu đồ doanh thu. Không
  vẽ kỳ trước (biểu đồ đã có hai chuỗi). [agent]
- Chú thích (legend) trên đầu, tooltip "ngày · N truy cập · M lượt xem sách", bảng số ẩn cho
  trình đọc màn hình, tắt hiệu ứng khi `prefers-reduced-motion`.
- Kỳ bắt đầu trước ngày bắt đầu đếm: hiện "Đếm từ dd/MM/yyyy"; chưa có số nào: giữ câu "Bắt
  đầu đếm từ khi triển khai".

### 4.4 Bố cục hướng 1 [owner chọn]
```
Tổng quan                                                   [Tháng này ▾]
┌ Hôm nay cần xử lý: …                                                    ┐
┌ Lượt truy cập ┐┌ Mã sách đang bán ┐┌ Khách ────────┐┌ Đơn hàng ──────┐
┌ Tổng doanh thu: số │ biểu đồ (2/3) ─────┐┌ Ngày bán đông nhất (1/3) ┐
┌ Truy cập & xem sách (2/3) ──────────────┐┌ Được xem nhiều (1/3) ────┐
┌ Bán chạy trong kỳ (cả hàng) ───────────────────────────────────────────┐
```
- Ô "Lượt truy cập" bên phải cũ (đường xu hướng nhỏ) bỏ; số đã lên card. [agent]
- Bán chạy trải cả hàng nên hiện thêm cột: mã, tên, nhãn Sách ngoài, số cuốn, doanh thu. [agent]
- Hẹp hơn 1200px: card 2 cột, các hàng biểu đồ xếp dọc; giữ trạng thái tải/lỗi từng ô như cũ.

### 4.5 Card bấm được [owner: chỉ dẫn sang trang, không lọc sẵn]
| Card | Đích |
|---|---|
| Lượt truy cập | Cuộn tới biểu đồ Truy cập & xem sách trên cùng trang (`#truy-cap`) |
| Mã sách đang bán | `/admin/sach` |
| Khách | `/admin/customers` |
| Đơn hàng | `/admin/orders` |
| Khối số Tổng doanh thu (cột trái, không phải vùng biểu đồ) | `/admin/orders` |

- Card Lượt truy cập cuộn trong trang bằng router (`fragment`) và **giữ nguyên** `?ky=`/`?tu=&den=`;
  không dùng `href="#..."` trần làm mất kỳ đang chọn. [agent, từ builder check]
- Cả card là một link (`<a>`), tới được bằng phím Tab, có viền focus. Rê chuột: card nổi nhẹ
  (bóng + dịch 1–2px, tắt khi reduced motion) và hiện `↗` ở góc. [agent theo mẫu Shoplytic]
- Tên link đọc được đủ ý, ví dụ "Lượt truy cập 1.284, tăng 12% — xem biểu đồ". [agent]

## 5. Viết gọn số tiền [owner]

| Khoảng | Cách viết | Ví dụ |
|---|---|---|
| 0 | `0đ` | 0đ |
| 1 – 999 | đủ số + `đ` | 500đ |
| 1.000 – 999.999 | làm tròn tới nghìn + `k` | 850.000 → `850k` |
| 1 triệu – dưới 1 tỷ | làm tròn tới 100 nghìn: `<triệu>tr<một chữ số>`, bỏ chữ số khi là 0 | 8.410.000 → `8tr4`; 80.450.000 → `80tr5`; 125.000.000 → `125tr` |
| từ 1 tỷ | làm tròn tới 100 triệu: `<tỷ>tỷ<một chữ số>` | 1.230.000.000 → `1tỷ2` |

- Làm tròn gần nhất; nếu làm tròn đẩy lên bậc trên thì viết theo bậc trên
  (999.600 → `1tr`, 999.960.000 → `1tỷ`). [agent]
- Dùng cho: số tổng doanh thu, "so với … kỳ trước", "Hôm nay", trục dọc biểu đồ doanh thu.
  Giữ đủ số ở: tooltip biểu đồ, bảng Bán chạy, mọi trang khác của admin. [owner duyệt]
- Số đầy đủ (`8.410.000đ`) nằm trong `title` và tên cho trình đọc màn hình của số viết gọn.
- Số đếm (lượt, khách, đơn, mã) giữ dạng `1.284`, không viết gọn.

## 6. Backend

Mở rộng `GET /api/v1/admin/dashboard` hiện có, không thêm endpoint [agent]:
- Thêm chuỗi lượt xem sách theo ngày/tuần, cùng các mốc với chuỗi truy cập: tổng `views` của
  `book_view_daily` mọi sách trong ngày (bảng chỉ ghi khi sách đang Xuất bản lúc xem).
- Thêm số mã đang bán (hiện tại), số mã mới trong kỳ và trong kỳ trước (mục 3).
- Giữ chuỗi truy cập kỳ này (biểu đồ cột cần), `Metric` truy cập (tổng, kỳ trước, hôm nay) và
  `countingSince`. Chỉ bỏ phần không còn vẽ: giá trị kỳ trước trong chuỗi truy cập và component
  đường xu hướng nhỏ (`visit-sparkline.ts`). Vẫn chỉ OWNER, vẫn một lần tải. [agent]

## 7. Approaches đã cân nhắc

- **Kiểu card:** A nền nhạt từng chỉ số (chọn), B card trắng + icon màu + đường xu hướng ở
  đáy (cần thêm chuỗi theo ngày cho khách/đơn), C kết hợp A+B (quá nhiều màu cạnh hai biểu đồ).
- **Biểu đồ Performance so gì:** truy cập vs xem sách (chọn: khách vào có xem sách không);
  truy cập vs đơn hàng bị bỏ vì đơn chốt qua Zalo nên liên hệ với lượt truy cập yếu.
- **Card thứ hai:** Lượt xem sách (bỏ: chỉ dùng cho biểu đồ) → Tổng mã sách. Cách đếm: đang
  bán trên web (chọn), tất cả mã đã tạo (chỉ tăng), còn hàng kể cả ẩn/lưu trữ.
- **Bố cục:** hướng 1 theo chủ đề tiền → truy cập → bán chạy (chọn); hướng 2 hai biểu đồ lớn
  cạnh nhau, ba bảng nhỏ dưới (biểu đồ hẹp, số tổng phải nằm trên biểu đồ).
- **Link card:** lọc sẵn đúng tập số (bỏ: owner không cần), chỉ dẫn sang trang (chọn).
- **API:** mở rộng endpoint cũ (chọn) hay tách endpoint Performance (gọi hai lần, không lợi gì).

## 8. Tiêu chí kiểm tra

- Backend: chuỗi lượt xem đúng tổng theo ngày và theo tuần, ranh giới 0h giờ VN; mã đang bán
  chỉ tính Xuất bản + Còn hàng, bỏ Thùng rác; mã mới trong kỳ/kỳ trước đúng số ngày; STAFF bị chặn.
- Frontend: bảng ví dụ mục 5 thành test (kể cả 999.600 → `1tr`); card đúng thứ tự, màu, ô %,
  dòng phụ; link đúng đích và đi được bằng bàn phím; biểu đồ mới có legend, tooltip, bảng ẩn;
  trạng thái tải/lỗi/chưa có số đếm.
- Trình duyệt thật ở 1440px và ~1024px: bố cục hướng 1, số tiền lớn (≥ 1 tỷ) không tràn card,
  rê chuột card và biểu đồ, đổi kỳ cập nhật mọi ô. Ghi chunk dashboard trước/sau vào bằng chứng.

## 9. Để người triển khai tự quyết

Tên trường DTO, cách tách component (card dùng chung, hàm viết gọn tiền), hình icon cụ thể,
cấu hình Chart.js cho biểu đồ cột + đường, miễn giữ các quy tắc ở mục 2–5.
