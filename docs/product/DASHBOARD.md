# Dashboard Tổng quan admin

**Trạng thái:** contract hiện hành, owner duyệt 03/12/2026 (kèm chỉnh màu số liệu theo lẽ thường)
và làm mới card/biểu đồ ngày 04/12/2026 (mục 3, 4, 5.8, 6, 7 và 10).
Thay dòng "Không có doanh thu/đơn hàng dashboard" trong
[DESIGN](DESIGN.md#bảng-quản-trị--desktop) và câu "Doanh thu theo ngày ở trang Tổng quan
(đợt sau) sẽ tính theo ngày bán" của quyết định 28/11 trong
[ORDER_ITEMS §4](ORDER_ITEMS.md) (owner chốt lại 03/12: theo ngày Hoàn tất). Quyết định ghi ở
[DECISIONS](../context/DECISIONS.md); bằng chứng ở [DASHBOARD_VERIFICATION](../verification/DASHBOARD_VERIFICATION.md).

Ghi chú nguồn quyết định: **[owner]** = user/chủ tiệm chốt trong buổi brainstorm 03/12 (và 04/12 cho phần làm mới);
**[agent]** = lựa chọn của agent, owner có thể sửa khi đọc.

## 1. Mục đích

Trang `/admin` (Tổng quan) hiện chỉ là thẻ chào (`features/admin/overview.ts`). Chủ tiệm
muốn mở admin mỗi sáng là thấy: việc gấp cần xử lý, tiệm đang bán ra sao trong kỳ,
sách nào bán chạy, website có bao nhiêu người ghé và sách nào được xem nhiều. Tham khảo
là các dashboard bán hàng dạng bento grid (mẫu "Shopeers" là gần nhất). [owner]

**Thành công:** chủ tiệm không phải mở sổ/Excel hay lọc danh sách đơn để biết doanh thu
tháng, hôm nay; nhìn được ngày nào chốt nhiều đơn để chọn ngày livestream; biết sách nào
được quan tâm trên web.

## 2. Mục tiêu, ngoài phạm vi, phản mục tiêu

**Mục tiêu**
- Bố cục hướng 1 (mục 4) với đủ các ô ở mục 3. [owner]
- Số liệu tiền/đơn/khách tính từ database hiện có, đúng quy tắc mục 5.
- Tự đếm lượt truy cập và lượt xem trang sách, chỉ lưu số đếm theo ngày. [owner]

**Ngoài phạm vi**
- Tỷ lệ khách quay lại (owner bỏ), ô AI Assistant, phân loại khách. [owner]
- Xuất báo cáo, email báo cáo, dashboard trên điện thoại (admin desktop-first).
- Đếm lượt truy cập quá khứ: dữ liệu chỉ có từ ngày triển khai.
- Dịch vụ analytics bên ngoài (Cloudflare Web Analytics, GA). [owner chọn cách A]
- Bộ lọc "có mua trong khoảng ngày" ở trang Khách; trang riêng cho lượt truy cập; mở trang
  đích với bộ lọc điền sẵn từ card (card chỉ dẫn sang trang). [owner 04/12]
- Đổi cách đếm truy cập/xem sách (§5.7) và quy tắc doanh thu, khách, đơn, ngày bán đông nhất,
  bán chạy (§5): làm mới 04/12 chỉ đổi cách hiển thị.

**Phản mục tiêu (dù chạy được vẫn là hỏng)**
- Số doanh thu lệch với tổng tiền các đơn Hoàn tất mà chủ tự cộng từ danh sách đơn.
- Lưu bất kỳ dữ liệu định danh khách web: IP, cookie theo dõi, mã thiết bị, user agent.
- STAFF thấy được tiền hoặc số liệu đơn (đơn hiện chặn STAFF cả GET — [ORDERS](ORDERS.md)).
- Thêm thư viện biểu đồ hoặc framework mới chỉ để vẽ cột.
- Tín hiệu đếm làm chậm hoặc làm lỗi trang public; backend sập thì public vẫn như hiện nay.
- Số viết gọn làm sai số thật (số đầy đủ phải xem được ở rê chuột, tooltip, trình đọc màn hình).
- Dùng đỏ thương hiệu `#9B1C28` hoặc đỏ/vàng trạng thái làm màu trang trí card.
- Thêm thư viện icon/biểu đồ mới, gọi thêm API (mọi số vẫn trong một lần tải), biểu đồ hai trục dọc.

## 3. Các ô trên trang

| Ô | Nội dung | Theo kỳ? |
|---|---|---|
| Dải "Hôm nay cần xử lý" | Số đơn keep cần chú ý = Quá hạn + Đến hạn hôm nay + Sắp hết hạn theo [ORDERS §8](ORDERS.md), kèm "(N quá hạn)"; số đơn Đang đóng gói kèm "(N chưa đối chiếu)". Link mở tab Đang keep / Đang đóng gói [agent] | Không, luôn là hiện tại |
| Lượt truy cập (card) | Tổng lượt truy cập trong kỳ (5.7), ô % so kỳ trước, dòng phụ `+N hôm nay` | Có |
| Mã sách đang bán (card) | Số mã **hiện tại** Xuất bản và Còn hàng, không trong Thùng rác; ô % = số mã mới trong kỳ so kỳ trước; dòng phụ `+N mã mới trong kỳ` | Chỉ ô %/dòng phụ |
| Khách (card) | Số khách trong kỳ (5.3), ô %, `+N hôm nay` | Có |
| Đơn hàng (card) | Số đơn tạo trong kỳ (5.4), ô %, `+N hôm nay` | Có |
| Tổng doanh thu | Card 2/3 hàng: số tổng viết gọn (5.8), ô %, "so với X kỳ trước", "Hôm nay X", cạnh biểu đồ doanh thu theo ngày (gộp tuần khi kỳ > 92 ngày) | Có |
| Ngày bán đông nhất | 7 cột T2→CN theo số cuốn thêm vào đơn, cột cao nhất tô xanh dương đậm | Xem mục 5.5 |
| Truy cập & xem sách | Biểu đồ cột (lượt truy cập) + đường cong (lượt xem sách), một trục chung, theo ngày (gộp tuần khi kỳ > 92 ngày) | Có |
| Được xem nhiều | Top 5: bìa, mã MM, tên, số lượt xem | Có |
| Bán chạy trong kỳ | Top 5 cả hàng: bìa, mã MM, tên, nhãn Sách ngoài, số cuốn, doanh thu | Có |

Không còn đường xu hướng nhỏ cho lượt truy cập (bỏ khi làm mới 04/12; số đã lên card).

[owner] chốt danh sách ô; top 5 và ngưỡng gộp tuần là [agent].

## 4. Bố cục (hướng 1 — owner chọn 04/12, thay bản B 03/12)

```
Tổng quan                                                   [Tháng này ▾]
┌ Hôm nay cần xử lý: …                                                    ┐
┌ Lượt truy cập ┐┌ Mã sách đang bán ┐┌ Khách ────────┐┌ Đơn hàng ──────┐
┌ Tổng doanh thu: số │ biểu đồ (2/3) ─────┐┌ Ngày bán đông nhất (1/3) ┐
┌ Truy cập & xem sách (2/3) ──────────────┐┌ Được xem nhiều (1/3) ────┐
┌ Bán chạy trong kỳ (cả hàng) ───────────────────────────────────────────┐
```

Bản phác HTML lưu local tại `.superpowers/brainstorm/` (Git bỏ qua).
- Khung theo admin hiện có ([DESIGN](DESIGN.md)): nền `#F4F5F7`, card trắng bo
  14px viền `#EAECF0`, chữ `#1F2328`/phụ `#667085`.
- **Màu số liệu theo lẽ thường của dashboard, không dùng đỏ thương hiệu `#9B1C28`** trong
  vùng nội dung: đỏ trên số tiền/biểu đồ dễ đọc thành "lỗ/cảnh báo" và gây khó chịu. Đỏ
  thương hiệu chỉ còn ở sidebar như hiện tại. [owner 03/12]
  - Dữ liệu chính (đường doanh thu, cột lượt truy cập): xanh dương `#257DE0` (đã chạy
    validator dataviz trên nền trắng: đạt), vùng gradient từ `#257DE0` 20% về 0%.
  - Kỳ trước / cột thường: xám `#C4C9D2`; lưới và trục `#EAECF0`/`#667085`.
  - Tăng: nền `#ECFDF3`, chữ `#067647`, có mũi tên ▲; giảm: nền `#FEF3F2`, chữ `#B42318`,
    mũi tên ▼. Đây là màu trạng thái quen thuộc, luôn kèm mũi tên chứ không chỉ màu.
  - Dải "Hôm nay cần xử lý": vàng cảnh báo nhẹ, nền `#FFFAEB`, viền `#FEDF89`, số
    `#B54708`, kèm biểu tượng.
  - Kỳ trước bằng 0 thì hiện "—" thay vì %.
  [agent theo yêu cầu owner]
- Tiền hiện đủ số dạng `42.600.000đ` như phần còn lại của admin, trừ số viết gọn ở mục 5.8. [agent]
- Desktop ≥1200px là bố cục trên; hẹp hơn thì xếp các ô thành 1–2 cột, không cần tối ưu
  điện thoại. [agent]
- **Card kiểu A** [owner chọn từ 3 bản phác 04/12]: nền nhạt cố định theo chỉ số, viền cùng
  tông, icon SVG nội tuyến (`aria-hidden`) trong ô vuông bo góc ở góc phải trên; ô % nền trắng,
  chữ `#067647` ▲ / `#B42318` ▼. Màu tránh đỏ/vàng để không lẫn với tăng/giảm và dải nhắc
  việc [agent]: Lượt truy cập xanh dương `#EFF6FF`/viền `#D1E9FF`; Mã sách đang bán tím
  `#F4F3FF`/`#E4E1FF`; Khách xanh ngọc `#F0FDF9`/`#CCFBEF`; Đơn hàng cam nhạt `#FEF6EE`/`#FDEAD7`.
- **Card bấm được** [owner: chỉ dẫn sang trang, không lọc sẵn]: cả card là một `<a>`, Tab tới
  được, có viền focus; rê chuột nổi nhẹ (bóng + dịch 1–2px, tắt khi reduced motion) và hiện
  `↗`. Đích: Lượt truy cập → cuộn tới `#truy-cap` trên cùng trang **giữ nguyên** `?ky=`/`?tu=&den=`
  (xử lý bằng click handler cuộn + focus, không dùng `href="#…"` trần và không đổi cấu hình
  router); Mã sách đang bán → `/admin/sach`; Khách → `/admin/customers`; Đơn hàng →
  `/admin/orders`; khối số Tổng doanh thu (cột trái) → `/admin/orders`. Tên link đọc đủ ý, ví dụ
  "Lượt truy cập 1.284, tăng 12% — xem biểu đồ". [agent]
- **Card Tổng doanh thu** [owner theo mẫu Shopeers]: cột trái (~180px) có tiêu đề, số tổng viết
  gọn, ô %, "so với `6tr2` kỳ trước" (ẩn khi kỳ trước bằng 0, ô % đã hiện `—`), "Hôm nay `0đ`";
  bên phải là biểu đồ doanh thu. Cột số xếp lên trên biểu đồ khi card hẹp hơn ~600px (tile 2/3
  chỉ ~760px ở 1440px có sidebar nên ngưỡng 900px sẽ luôn xếp dọc). Trục dọc dùng cùng cách
  viết gọn; tooltip vẫn đủ số. [agent]
- **Biểu đồ Truy cập & xem sách** [owner chọn cặp truy cập vs xem sách]: cột lượt truy cập
  xanh dương `#257DE0`, đường cong lượt xem sách cam `#F79009` (cặp màu qua validator dataviz,
  tím bị loại vì gần xanh dương), **một trục dọc chung**; không vẽ kỳ trước; legend trên đầu
  liệt kê "Lượt truy cập" trước "Lượt xem sách"; tooltip có tiêu đề ngày rồi hai dòng "Lượt
  truy cập: N", "Lượt xem sách: M". Kỳ bắt đầu trước ngày đếm: "Đếm từ dd/MM/yyyy"; chưa có số
  nào: "Bắt đầu đếm từ khi triển khai". [agent]
- Bán chạy trải cả hàng nên có thêm cột; số cột co theo bề rộng ô, không theo viewport (sidebar
  làm tên sách bị ép ở 768–900px nếu theo viewport). Hẹp hơn 1200px: card 2 cột, biểu đồ xếp
  dọc. [agent]
- Mỗi ô có trạng thái đang tải (khung xám) và lỗi riêng ("Không tải được — Thử lại"), không
  làm trắng cả trang. Ô truy cập/xem nhiều khi chưa có dữ liệu ghi "Bắt đầu đếm từ <ngày
  triển khai>". [agent]
- Biểu đồ dùng **Chart.js** (mục 7). Doanh thu theo ngày là **đường cong mượt có vùng
  gradient xanh dương nhạt**, kèm đường xám nhạt của kỳ trước (căn theo ngày thứ N của kỳ), rê chuột
  hiện đường dọc + thẻ tooltip "ngày · kỳ này · kỳ trước" như mẫu 1 và 3. Ngày bán đông
  nhất là 7 cột bo góc, cột cao nhất xanh dương, còn lại xám. Truy cập & xem sách: cột + đường
  cong dùng chung plugin đường dọc theo chuột.
  [owner chọn thư viện; kiểu từng biểu đồ là agent]
- Mỗi biểu đồ kèm bảng số ẩn cho trình đọc màn hình (canvas không đọc được). [agent]

## 5. Quy tắc số liệu

Mọi mốc ngày tính theo giờ **Asia/Ho_Chi_Minh**. Đơn và khách trong Thùng rác
(`deleted_at` không rỗng) không tính ở bất cứ ô nào. [agent]

### 5.1 Kỳ và so sánh
- Lựa chọn: **Tháng này** (mặc định), Tháng trước, 7 ngày, 30 ngày, Tùy chọn
  (từ–đến, không vượt hôm nay). [owner chọn theo kỳ, mặc định Tháng này; danh sách là agent]
- Kỳ trước dùng **cùng số ngày** ngay trước kỳ đang xem. "Tháng này" ngày 3/12 so 1–3/12
  với 1–3/11; nếu tháng trước ngắn hơn thì cắt ở ngày cuối tháng trước. Mọi kỳ bắt đầu vào ngày 1 của một
  tháng đều so với **cùng số ngày đầu của tháng trước** (không phải N ngày liền kề phía trước); dùng
  cho cả kỳ trước của số mã mới và các chuỗi. [agent]
- Kỳ chọn lưu trên URL (`?ky=thang-nay`, `?tu=…&den=…`) để reload/chia link giữ nguyên. [agent]

### 5.2 Doanh thu [owner chọn "theo đơn Hoàn tất"]
- Doanh thu của một đơn = tổng `unit_price_vnd × quantity` các dòng (giảm giá đơn bỏ ở V50)
  **+ phí ship khách trả** (`shipping_fee`, rỗng tính 0), tức khớp cột "Tổng đơn" của danh
  sách đơn. [owner 03/12]
- Một đơn tính vào ngày của `completed_at` nếu **trạng thái hiện tại là COMPLETED**; không
  dùng ngày bán từng cuốn (`sold_on`). [owner 03/12, thay quyết định 28/11]
- Đơn bị Hoàn đơn (thành CANCELLED + `order_returns`) hoặc Mở lại từ Hoàn tất thì **biến
  khỏi ngày đã hoàn tất cũ**, không ghi âm vào ngày hoàn. Nghĩa là số của ngày cũ có thể
  giảm sau đó; số luôn khớp với danh sách đơn ở tab Hoàn tất lọc theo ngày hoàn tất. [agent]
- "Hôm nay" = đơn COMPLETED có `completed_at` trong ngày hôm nay.

### 5.3 Khách
- Số chính = **số khách khác nhau có đơn tính doanh thu** (5.2) trong kỳ, tức khách đã mua;
  so kỳ trước cùng quy tắc. [owner 03/12]
- "+N hôm nay" = số hồ sơ khách tạo hôm nay (`customer.created_at`), mọi trạng thái trừ Thùng rác.

### 5.4 Đơn hàng
- Số đơn có `created_at` trong kỳ, **trừ đơn Đã hủy/Đã hoàn** (CANCELLED). Nháp vẫn tính
  vì đó là đơn đã chốt với khách. (UNSUCCESSFUL đã bị V39 bỏ.) [agent]
- "+N hôm nay" theo cùng quy tắc với ngày hôm nay.

### 5.5 Ngày bán đông nhất
- Theo **ngày thêm sách vào đơn** (`order_items.added_at`), không theo ngày tạo đơn hay ngày
  bán sửa tay. [owner 03/12]
- Cộng số cuốn (`quantity`) theo thứ trong tuần, chỉ dòng thuộc đơn chưa Hủy/Hoàn và
  không trong Thùng rác. [agent]
- Trong **8 tuần gần nhất**, không theo kỳ đang chọn: kỳ ngắn như đầu tháng không đủ dữ liệu
  để thấy quy luật. Tiêu đề ô ghi "8 tuần gần nhất". [agent]

### 5.6 Bán chạy trong kỳ
- Từ dòng sách của đơn tính doanh thu (5.2) trong kỳ. Sách website gộp theo mã
  (`book_code_snapshot`); Sách ngoài (MANUAL, luôn không mã) gộp theo tên đã bỏ khoảng trắng
  thừa và không phân biệt hoa/thường, gắn nhãn "Sách ngoài", không bìa. Cả hai xếp chung
  một bảng, vì chủ tiệm bán nhiều Sách ngoài. [agent]
- Xếp theo số cuốn giảm dần, bằng nhau thì theo doanh thu dòng. Doanh thu dòng =
  `unit_price_vnd × quantity`, không gồm ship (ghi chú nhỏ
  dưới bảng). [agent]
- Bìa và tên lấy từ sách hiện tại theo mã; sách đã xóa thì dùng tên snapshot, không bìa.
- Bấm một dòng mở trang sửa sách trong admin. [agent]

### 5.7 Lượt truy cập và lượt xem sách [owner chọn tự đếm]
- **Lượt truy cập** = số thiết bị mở website public trong ngày: mỗi trình duyệt gửi tối đa
  một tín hiệu "visit" mỗi ngày (giờ VN), ghi nhớ bằng một ngày lưu trong `localStorage`.
- **Lượt xem sách** = mỗi trình duyệt tính tối đa một lần cho mỗi sách mỗi ngày khi mở trang
  chi tiết sách public.
- Chỉ gửi từ trình duyệt sau khi trang hiển thị (không gửi khi SSR, không gửi từ `/admin`).
  Dùng `navigator.sendBeacon` hoặc `fetch keepalive`, lỗi thì bỏ qua im lặng, không thử lại.
- Không gửi gì khi trang đang ở màn "Tiệm tạm nghỉ" ([OUTAGE](OUTAGE.md)).
- Dọn vĩnh viễn một cuốn sách thì xóa luôn lượt xem của cuốn đó, nên tổng lượt xem các ngày cũ giảm theo.
- Top "Được xem nhiều" chỉ gồm sách đang Xuất bản; sách Ẩn không hiện dù có số cũ.

### 5.8 Số tiền viết gọn [owner 04/12]
| Khoảng | Cách viết | Ví dụ |
|---|---|---|
| 0 | `0đ` | 0đ |
| 1 – 999 | đủ số + `đ` | 500đ |
| 1.000 – 999.999 | làm tròn tới nghìn + `k` | 850.000 → `850k` |
| 1 triệu – dưới 1 tỷ | làm tròn tới 100 nghìn: `<triệu>tr<một chữ số>`, bỏ chữ số khi là 0 | 8.410.000 → `8tr4`; 80.450.000 → `80tr5`; 125.000.000 → `125tr` |
| từ 1 tỷ | làm tròn tới 100 triệu: `<tỷ>tỷ<một chữ số>` | 1.230.000.000 → `1tỷ2` |

- Làm tròn gần nhất; nếu làm tròn đẩy lên bậc trên thì viết theo bậc trên (999.600 → `1tr`,
  999.960.000 → `1tỷ`). [agent]
- Dùng cho: số tổng doanh thu, "so với … kỳ trước", "Hôm nay", trục dọc biểu đồ doanh thu. Giữ
  đủ số ở tooltip biểu đồ, bảng Bán chạy và mọi trang khác của admin. Số đầy đủ (`8.410.000đ`)
  luôn nằm trong `title` và tên cho trình đọc màn hình của số viết gọn. Số đếm (lượt, khách,
  đơn, mã) giữ dạng `1.284`.
- Số tiền viết gọn không được làm sai số thật: số đầy đủ phải xem được ở mọi nơi.

### 5.9 Mã sách đang bán [owner chọn "đang bán trên web"]
- Số lớn là ảnh chụp lúc xem (không lưu lịch sử theo ngày nên không có "kỳ trước" của chính nó):
  `listing.publication_status = 'PUBLISHED'` và `book_copy.availability = 'AVAILABLE'` (do
  `BookStockService` đặt từ tồn gộp theo mã MM > 0), `book_copy.deleted_at` rỗng; bằng số sách
  khách thấy còn hàng trên web.
- Ô % so sánh **số mã mới tạo trong kỳ** (`book_copy.created_at` theo giờ VN, trừ Thùng rác,
  mọi trạng thái xuất bản) với kỳ trước cùng quy tắc 5.1; làm tròn số nguyên, `▲`/`▼`, kỳ trước
  bằng 0 thì `—`. [agent]

## 6. Backend

- **API đọc:** một endpoint OWNER, ví dụ `GET /api/admin/dashboard?from=&to=` trả mọi ô
  trừ dải nhắc việc; dải nhắc việc có thể dùng số đếm sẵn có của danh sách đơn
  (`keepWarning`, nhóm Đang đóng gói) hoặc nằm trong cùng response. STAFF và anonymous
  nhận 403/401 kể cả GET, kiểm ở service như module đơn. [agent]
- **API ghi (public, không đăng nhập):** hai endpoint nhận tín hiệu visit và book-view
  (theo mã sách). Mã không tồn tại hoặc sách không Xuất bản thì bỏ qua, vẫn trả 204.
- **Lưu trữ:** migration mới tạo hai bảng đếm theo ngày, ví dụ
  `site_visit_daily(day DATE PK, visits BIGINT)` và
  `book_view_daily(day DATE, book_copy_id BIGINT, views BIGINT, PK(day, book_copy_id))`, ghi bằng
  `INSERT … ON CONFLICT DO UPDATE SET n = n + 1`. Không cột nào chứa dữ liệu về người xem.
- **Chống bơm số:** Worker proxy `/api` hiện chỉ chuyển 5 header (`worker-runtime.ts`),
  backend không thấy IP/user agent. Vì vậy: Worker bỏ qua (trả 204, không proxy) tín hiệu
  có user agent rõ là bot; riêng hai endpoint đếm, Worker chuyển thêm `CF-Connecting-IP`
  để backend giới hạn tần suất theo IP **trong bộ nhớ**, không ghi IP xuống database/log.
  Hai endpoint này được miễn CSRF (không có phiên, chỉ tăng số đếm). Chấp nhận số đếm là
  xấp xỉ; đây là số tham khảo. [agent]
- **Mở rộng 04/12 (cùng endpoint, không thêm API):** thêm `books {selling, added,
  addedPrevious}` (mục 5.9) và `trafficSeries [{date, visits, bookViews}]` thay cho
  `visitSeries` (cùng mốc ngày/tuần với chuỗi doanh thu; `bookViews` = tổng `views` của
  `book_view_daily` mọi sách theo ngày, đọc từ cột `book_copy_id`). Giữ `Metric` truy cập
  (tổng, kỳ trước, hôm nay) và `countingSince`; bỏ giá trị kỳ trước trong chuỗi truy cập và
  component đường xu hướng nhỏ `visit-sparkline.ts`. Vẫn chỉ OWNER, một lần tải. [agent]
- Truy vấn doanh thu cần index theo `completed_at` cho đơn COMPLETED nếu chưa có. [agent]
- Thời gian phản hồi API đọc mục tiêu < 500 ms với dữ liệu hiện tại; không cần cache trước. [agent]

## 7. Frontend

- Thay `Overview` bằng trang dashboard dưới `features/admin/`, giữ route `/admin` và mục
  sidebar `Tổng quan`. Hàm viết gọn tiền (`shortMoney`) dùng chung cho card, cột doanh thu và
  trục biểu đồ; `chart-setup.ts` vẫn là nơi duy nhất import runtime `chart.js` (các file khác
  chỉ import kiểu); plugin đường dọc theo chuột nằm ở `chart-options.ts` dùng cho cả hai biểu đồ.
- STAFF vào `/admin` thấy thẻ chào như hiện nay (không gọi API dashboard). [agent]
- Tín hiệu đếm đặt ở layout public (visit) và trang chi tiết sách (book-view), chỉ chạy
  phía trình duyệt.
- **Thêm một dependency: `chart.js`** (MIT), import theo từng phần (controller/element/scale
  cần dùng, `Chart.register(...)`), không dùng wrapper Angular. Chỉ nạp trong chunk trang
  dashboard (admin đã lazy-load), public không tải. [owner 03/12]
- `/admin` không cần SEO nên không cần SSR biểu đồ: Chart.js chỉ khởi tạo ở trình duyệt
  (`afterNextRender`), SSR chỉ trả khung ô đang tải. Hủy chart khi rời trang. [owner 03/12]
- Màu, font, bo góc theo admin; tắt hiệu ứng khi `prefers-reduced-motion`. [agent]
- Ghi dung lượng chunk dashboard trước/sau khi thêm Chart.js vào bằng chứng kiểm tra.

## 8. Tiêu chí kiểm tra

- Backend: doanh thu đúng khi đơn hoàn tất, bị hoàn, mở lại, nằm trong Thùng rác; ranh
  giới 0h giờ VN; kỳ trước cùng số ngày (kể cả tháng ngắn); đơn Hủy không tính;
  top bán chạy gộp Sách ngoài theo tên; STAFF/anonymous bị chặn; endpoint đếm idempotent
  trong ngày phía client, tăng đúng phía server, bỏ qua sách Ẩn/không tồn tại, rate limit.
- Frontend: build; trên trình duyệt thật kiểm bố cục hướng 1 (card, biểu đồ, link card, số viết gọn), đổi kỳ cập nhật mọi ô, link nhắc
  việc mở đúng tab đơn, tín hiệu đếm gửi một lần/ngày, không gửi khi SSR hoặc ở admin.
- **Làm mới 04/12 — backend:** chuỗi lượt xem sách đúng tổng theo ngày và theo tuần, ranh giới 0h
  giờ VN; mã đang bán chỉ tính Xuất bản + Còn hàng, bỏ Thùng rác; mã mới trong kỳ/kỳ trước đúng số
  ngày; STAFF bị chặn.
- **Làm mới 04/12 — frontend:** bảng 5.8 thành test (kể cả 999.600 → `1tr`); card đúng thứ tự,
  màu, ô %, dòng phụ; link đúng đích và đi được bằng bàn phím; biểu đồ mới có legend, tooltip,
  bảng ẩn; trạng thái tải/lỗi/chưa có số đếm.
- **Làm mới 04/12 — trình duyệt thật** ở 1440px và ~1024px: bố cục hướng 1, số tiền ≥ 1 tỷ không
  tràn card, rê chuột card và biểu đồ, đổi kỳ cập nhật mọi ô; ghi chunk dashboard trước/sau vào
  bằng chứng.
- Đối chiếu tay: tổng doanh thu một tháng mẫu bằng tổng cột "Tổng đơn" của tab Hoàn tất
  lọc cùng khoảng ngày hoàn tất.
- Bằng chứng ghi ở [DASHBOARD_VERIFICATION](../verification/DASHBOARD_VERIFICATION.md) và DEV_LOG.

## 9. Còn mở

Không có câu hỏi mở.

## 10. Các hướng đã cân nhắc

**Cách định nghĩa doanh thu** — A theo đơn Hoàn tất (chọn), B theo tiền thực nhận (dòng
tiền, một đơn rải nhiều ngày), C theo ngày bán từng cuốn (gồm cả đơn chưa trả tiền).
Owner chọn A vì số sạch, không tính trùng. Builder check chỉ ra quyết định 28/11 (xếp theo
ngày bán); agent đề xuất lai "đơn Hoàn tất + ngày bán", owner giữ ngày Hoàn tất và cộng ship
(03/12).

**Phạm vi "Tổng"** — từ trước đến nay (đơn giản, chỉ tăng) hoặc theo kỳ có so sánh (chọn,
mặc định Tháng này) để thấy tiệm đang lên hay xuống và khớp với biểu đồ tháng.

**Cách đếm truy cập** — A tự đếm, chỉ lưu số (chọn: chung database, cùng bộ chọn kỳ,
không phụ thuộc mới); B Cloudflare Web Analytics (lấy mẫu, cần token, thời hạn lưu không
chắc); C kết hợp (hai cơ chế phải duy trì).

**Bố cục** — A giống mẫu 1 (4 thẻ số, nhắc việc ở cuối), B nhắc việc lên đầu (chọn: mở
trang mỗi sáng thấy việc gấp trước), C ô doanh thu 2×2 (bento so le mạnh nhất).

**Cách vẽ biểu đồ** — A tự vẽ SVG (không dependency, nhưng tooltip/đường cong/trục/co
giãn tự code, dễ thô so với mẫu); B Chart.js (chọn: đủ các dạng trong mẫu, MIT, nhẹ khi
nạp từng phần, chỉ trong chunk admin); C Apache ECharts (mạnh nhất, nặng hơn nhiều, thừa
cho phạm vi này). Owner chọn B; admin không cần SEO nên chỉ vẽ phía trình duyệt.

**Làm mới 04/12** — Kiểu card: A nền nhạt từng chỉ số (chọn), B card trắng + icon màu +
đường xu hướng đáy, C kết hợp (quá nhiều màu cạnh biểu đồ). Biểu đồ mới so truy cập với xem
sách (chọn: khách vào có xem sách không); truy cập vs đơn bị bỏ vì đơn chốt qua Zalo. Card thứ
hai: bỏ Lượt xem sách, thay bằng Mã sách đang bán (đang bán trên web, chọn; hoặc tất cả mã đã
tạo, hoặc còn hàng kể cả ẩn). Bố cục: hướng 1 theo chủ đề tiền → truy cập → bán chạy (chọn),
hướng 2 hai biểu đồ lớn cạnh nhau. Link card: chỉ dẫn sang trang (chọn), lọc sẵn bị bỏ. API:
mở rộng endpoint cũ (chọn), không tách endpoint Performance.

## 11. Để người triển khai tự quyết

Tên endpoint/DTO/bảng, cách tách component, cấu hình chi tiết Chart.js, cách chia số đếm nhắc việc, chi
tiết rate limit và danh sách nhận diện bot, miễn giữ các quy tắc ở mục 2 và 5.
