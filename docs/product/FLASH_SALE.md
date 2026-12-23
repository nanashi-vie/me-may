# Flash Sale nhiều đợt — hợp đồng sản phẩm (owner duyệt 06/12/2026)

Thay quy tắc "một campaign, bật/tắt, tối đa 50 mã" của [master plan](../context/MASTER_PLAN.md#flash-sale-bổ-sung-m3-duyệt-23102026-nhiều-đợt-06122026). Bảng dữ liệu V46 ở
[DATA](../context/DATA.md#flash-sale-m3-và-đợt-v46-06122026), đơn hàng ở [ORDERS](ORDERS.md), rollout ở
[ROLLOUT_CHECKS](../runbooks/ROLLOUT_CHECKS.md#flash-sale-nhiều-đợt-0612-v46). Giữ nguyên quy tắc cũ ngoài
tài liệu này: hiệu lực `[bắt đầu, kết thúc)` theo giờ database, chỉ sách PUBLISHED/AVAILABLE, giá sale thấp hơn giá từ,
giá gốc là giá tham khảo hiện tại, giao diện đỏ cam ở trang chủ, không có số đã bán.

Ghi chú nguồn: **[owner]** = chủ tiệm chốt 06/12; **[agent]** = lựa chọn của agent, owner có thể sửa.

## 1. Vì sao làm

- Màn hiện tại chỉ có ô nhập mã MM nên không biết đó là sách gì, giá gốc bao nhiêu. [owner]
- Chỉ có một đợt: sửa là ghi đè, không lưu lịch sử. Ô "Bật đợt Flash Sale" gây khó hiểu
  (bật mà chưa tới giờ thì sao). [owner]
- Chủ hay sale theo cân, ví dụ 80.000đ/kg, nên đang phải tự nhân tay cho từng cuốn. [owner]
- Trang `/flash-sale` khi không có sale chỉ ghi "Hiện chưa có Flash Sale", không tạo được sự
  chờ đợi. [owner]

**Thành công:** tạo một đợt 80.000đ/kg cho 100 cuốn chỉ trong vài phút, nhìn là biết từng
cuốn; lịch sử các đợt còn đó để xem lại hoặc sao chép; khách vào `/flash-sale` lúc chưa
sale thấy đợt tiếp theo khi nào mở.

## 2. Mục tiêu, ngoài phạm vi, phản mục tiêu

**Mục tiêu**
- Nhiều đợt, trạng thái suy ra từ thời gian (mục 3, 4). [owner]
- Trang admin một màn: dải thẻ đợt cuộn ngang + form bên dưới (mục 5). [owner]
- Chọn sách bằng tìm tên/mã và dán danh sách mã; dòng sách có ảnh, tên, giá (mục 5.3). [owner]
- Giá theo kg tự tính, sửa tay được (mục 6). [owner]
- Đơn hàng điền sẵn giá sale và gắn nhãn Flash Sale (mục 7). [owner]
- Trạng thái "Sắp mở" ở `/flash-sale` và dải đếm ngược ở trang chủ (mục 8). [owner]

**Ngoài phạm vi**
- Thêm cả bộ sưu tập hoặc thể loại vào đợt (để sau). [owner]
- Đợt chồng thời gian; nhiều giá cho một cuốn. [owner]
- Trạng thái Nháp; xem trước sách sắp sale ở trang công khai. [owner]
- Báo cáo doanh thu theo đợt; giới hạn số lượng; giảm theo %.
- Giữ dữ liệu Flash Sale hiện có: là dữ liệu thử, bỏ khi migrate. [owner]

**Phản mục tiêu**
- Lộ danh sách sách hoặc giá của đợt chưa mở ra trang công khai, HTML SSR hay API public.
- Trang công khai hiện giá sale ngoài khung giờ đợt (kể cả do cache).
- Tự đổi đơn giá của các dòng đơn đã tạo khi đợt bị sửa hoặc kết thúc.
- Thêm thư viện carousel hoặc thư viện ngày giờ; dùng CSS `overflow-x` + `scroll-snap`.

## 3. Mô hình đợt

| Thuộc tính | Quy tắc |
|---|---|
| Tên | Bắt buộc, trim, 1–100 ký tự; form gợi ý `Flash Sale dd/MM` theo ngày bắt đầu. [owner] |
| Bắt đầu, kết thúc | Bắt buộc, nhập giờ Việt Nam, `bắt đầu < kết thúc`. |
| Đơn giá/kg | Không bắt buộc, nguyên VND 1..999999999999. [owner] |
| Sách | 1–200 cuốn, không trùng mã; mỗi cuốn một giá sale nguyên VND. [owner] |

- **Không chồng thời gian:** khoảng `[bắt đầu, kết thúc)` của hai đợt bất kỳ không giao nhau.
  Đợt kết thúc đúng lúc đợt sau bắt đầu là hợp lệ. Vi phạm → lỗi field `startsAt`:
  "Trùng thời gian với đợt {tên} ({khoảng giờ})". [owner]
- Một cuốn có thể nằm trong nhiều đợt khác giờ; giá ở mỗi đợt độc lập.

## 4. Trạng thái và quyền thao tác

Trạng thái tính theo giờ database lúc đọc, không lưu cột trạng thái: **Sắp diễn ra**
(`now < bắt đầu`), **Đang chạy** (`bắt đầu ≤ now < kết thúc`), **Đã kết thúc**
(`now ≥ kết thúc`). Không có Nháp: đợt sắp diễn ra tự chạy khi tới giờ. [owner]

| Thao tác | Sắp diễn ra | Đang chạy | Đã kết thúc |
|---|---|---|---|
| Sửa tên, sách, giá, đơn giá/kg | Có | Có | Không |
| Sửa giờ bắt đầu | Có (phải ở tương lai) | Không | Không |
| Sửa giờ kết thúc | Có | Có (phải > now) | Không |
| Kết thúc ngay (`kết thúc = now`) | Không | Có, có xác nhận | Không |
| Xóa hẳn, có xác nhận | Có | Không | Không |
| Sao chép thành đợt mới | Có | Có | Có |

"Kết thúc ngay" lưu đúng giây để dừng bán lập tức, còn form chỉ chọn tới phút. Vì vậy đợt mới có giờ bắt đầu
nằm trong chính phút đợt cũ vừa kết thúc được nối ngay sau giây kết thúc đó, không báo trùng giờ. [agent]

Chỉ OWNER; STAFF nhận 403 như hiện nay. Mọi ghi có kiểm `version` (409 khi lệch) và ghi
`audit_event` `FLASH_SALE`, `target_id` = id đợt, action `CREATE`/`UPDATE`/`END`/`DELETE`. [owner]

Tạo mới với giờ bắt đầu đã qua: cho phép nếu giờ kết thúc ở tương lai và không trùng
(đợt chạy ngay). [agent]

## 5. Trang admin `/admin/flash-sale`

Một trang, desktop-first; mục menu giữ nguyên "Flash sale".

### 5.1. Dải thẻ đợt

- Dải thẻ cuộn ngang trên cùng (`overflow-x: auto`, `scroll-snap`, có nút ‹ › trên
  desktop và vuốt trên cảm ứng). Thẻ đầu là "+ Tạo đợt mới", sau đó Đang chạy → Sắp diễn ra
  (gần nhất trước) → Đã kết thúc (mới nhất trước). [owner]
- Thẻ đợt gồm: tên, `dd/MM HH:mm – dd/MM HH:mm`, nhãn trạng thái (Đang chạy xanh lá,
  Sắp diễn ra xanh dương, Đã kết thúc xám), số cuốn, đơn giá/kg nếu có. [owner]
- Thẻ đang chọn được viền đậm, `aria-pressed`. Mở trang: chọn đợt Đang chạy; nếu không có thì
  đợt Sắp diễn ra gần nhất; nếu không có thì mở form tạo mới. [owner]
- Đợt đã chọn ghi vào URL `?dot={id}` để tải lại hoặc gửi link vẫn mở đúng. [agent]
- Có thay đổi chưa lưu mà bấm thẻ khác, rời trang hoặc tải lại → hỏi "Bỏ thay đổi chưa lưu?".
  [owner]

### 5.2. Form đợt

- Tên, Bắt đầu, Kết thúc (`datetime-local`, giờ Việt Nam), Đơn giá/kg (VND, không bắt buộc).
- Dòng trạng thái thời gian: "Bắt đầu sau 2 ngày 3 giờ" / "Còn 5 giờ 12 phút" / "Đã kết
  thúc 12/11 16:44".
- Nút theo trạng thái (mục 4): **Lưu đợt**, **Kết thúc ngay**, **Xóa đợt**, **Sao chép thành
  đợt mới**. Sao chép mở form tạo mới với tên "{tên} (bản sao)", cùng đơn giá/kg, cùng sách
  và giá, thời gian để trống. [owner]
- Đợt đã kết thúc: form chỉ đọc, chỉ còn nút Sao chép.
- **Tải lại** khi đang ở form mới hoặc bản sao: chỉ làm mới dãy thẻ, giữ nguyên phần đang nhập. Khi đợt vừa chọn
  không mở được, Tải lại thử lại chính đợt đó. [agent]

### 5.3. Sách tham gia

- **Ô tìm** theo tên hoặc mã, gợi ý tối đa 10 sách gồm ảnh bìa, tên, mã, trọng lượng, giá
  gốc, nhãn Ẩn/Hết hàng. Chọn để thêm dòng. Dùng chung API tìm sách của đơn hàng
  (`GET /api/v1/admin/orders/catalog`), không tạo endpoint tìm mới. [owner]
- **Dán danh sách mã:** hộp nhập nhiều dòng (mỗi dòng một mã, chấp nhận cả dấu phẩy hoặc
  khoảng trắng), nút "Thêm". Báo "Đã thêm N cuốn; không tìm thấy: MM-…; đã có trong đợt: MM-…".
  Backend: `POST /api/v1/admin/flash-sales/books` `{codes:[…]}` (tối đa 200) trả thông tin sách
  và danh sách mã không tìm thấy. [owner]
  Danh sách dài được tra theo từng phần 200 mã. Chỉ sách tìm thấy mới chiếm chỗ trong giới hạn 200 cuốn; phần dư báo
  "vượt quá 200 cuốn: MM-…". Một phần tra lỗi thì không thêm cuốn nào, mã đã dán vẫn còn. [agent]
- Thêm hoặc bỏ sách chỉ xóa lỗi của danh sách sách; lỗi tên, giờ, đơn giá giữ nguyên, lỗi từng dòng đi theo đúng dòng. [agent]
- **Bảng dòng sách**, theo thứ tự thêm: ảnh bìa nhỏ · tên (link sang trang quản lý sách, tab
  mới) · mã · trọng lượng · giá gốc (từ–đến) · giá sale (ô nhập) · % giảm so với giá từ (làm
  tròn xuống, chỉ admin thấy) · nút Bỏ. Có đếm "N/200 cuốn". [owner]
- **Lỗi ngay trên dòng** (chặn lưu): sách không công khai, đã hết hàng, chưa có giá tham
  khảo, giá sale ≥ giá từ, chưa có giá sale. Riêng đợt đã kết thúc không kiểm lại các lỗi
  này. [owner]
- Đợt đang chạy: sách **đã lưu trong đợt** không bị kiểm "công khai, còn hàng" nữa (sách bán
  trong lúc chạy không chặn gia hạn hay sửa giá, và vẫn ở lại lịch sử đợt). Sách mới thêm vẫn
  phải công khai và còn hàng; giá sale vẫn phải thấp hơn giá từ. Trang công khai vẫn ẩn sách
  hết hàng. [owner 06/12]
- Backend kiểm lại toàn bộ khi lưu (không tin frontend); lỗi trả theo dòng
  (`items[i].salePriceVnd`, `items[i].bookCode`).

## 6. Giá theo kg

- Có đơn giá/kg thì giá sale gợi ý của mỗi dòng = `ceil(đơn giá × trọng lượng_g / 1.000.000)
  × 1.000` đ (làm tròn lên 1.000đ), dùng BigInt như `book-pricing.ts`. Chỉ một giá, không
  có giá trần. Ví dụ 80.000đ/kg × 450 g = 36.000đ. [owner]
- Trọng lượng lấy từ `book_copy.weight_g` đã lưu, không nhập tay. [owner] Sách chưa có trọng
  lượng: dòng để trống giá và báo "Chưa có trọng lượng — nhập giá tay".
- Thêm dòng mới khi đợt có đơn giá → điền ngay giá gợi ý. Đổi đơn giá/kg → tính lại mọi dòng
  có `price_overridden = false`; dòng đã sửa tay giữ nguyên, có nhãn "Sửa tay" và nút
  "Tính lại" (đưa về giá gợi ý, bỏ cờ sửa tay). [owner]
- Gõ vào ô giá sale một số khác giá gợi ý → đặt cờ sửa tay. Xóa đơn giá/kg → mọi giá giữ
  nguyên và thành giá nhập tay. [agent]
- Server chỉ lưu và kiểm giá cuối cùng cùng cờ sửa tay; không tự tính lại theo kg. [agent]

## 7. Đơn hàng

- `CatalogCandidate.salePriceVnd` lấy từ đợt **đang chạy** (thay bảng singleton), thêm
  `flashSaleCampaignId`. [agent]
- Chọn một sách catalogue đang có giá sale → ô đơn giá **điền sẵn giá sale**, vẫn sửa được.
  Sách không trong đợt giữ quy tắc cũ (không tự gán giá). [owner]
- Khi lưu dòng: nếu lúc lưu sách đang trong đợt chạy **và** đơn giá = giá sale của đợt đó
  thì ghi `flash_sale_campaign_id`; ngược lại để null. Dòng có id hiện nhãn nhỏ "Flash Sale"
  ở chi tiết đơn (tooltip tên đợt). Sửa đơn giá về khác giá sale → bỏ nhãn. [owner]
- Đợt bị sửa hoặc kết thúc sau đó không đổi đơn giá, nhãn của dòng đã lưu. [owner]
- Xuất Excel đơn/sách đã bán: chưa thêm cột Flash Sale. [agent]

## 8. Trang công khai

### 8.1. API

`GET /api/v1/flash-sale` giữ các field cũ, thêm `upcoming`:

```
{ serverNow, endsAt, items: [...],            // đợt đang chạy; endsAt null, items [] nếu không có
  upcoming: { name, startsAt } | null }       // đợt sắp diễn ra gần nhất; không có sách/giá
```

- `upcoming` chỉ khi không có đợt đang chạy, hoặc đợt đang chạy kết thúc đúng lúc đợt sau bắt
  đầu thì vẫn trả để frontend nối tiếp đếm ngược. [agent]
- Giá sale ở thẻ sách, trang chi tiết, catalogue, bộ sưu tập, wishlist dùng đợt đang chạy
  (thay join `flash_sale` id 1 trong `PublicCatalogueService`). [owner]
- `/cache-policy` lấy mốc chuyển (bắt đầu/kết thúc) từ các đợt thay cho bảng cũ, để cache
  hết hạn đúng lúc đợt mở hoặc đóng. [agent]

### 8.2. `/flash-sale`

- **Đang chạy:** giữ nguyên trang hiện tại.
- **Đang chạy nhưng không còn sách nào hiển thị:** "Sách của đợt này đã hết", cùng nút Zalo và link khám phá. Nếu có đợt
  nối tiếp ngay (`upcoming`) thì hiện "Sắp mở" của đợt đó. [agent]
- **Sắp mở** (có `upcoming`): khối nền kem như ảnh hiện tại. Tiêu đề "Sắp mở: {tên đợt}",
  dòng "Bắt đầu lúc 20:00, thứ Sáu 12/12", đồng hồ đếm ngược ngày:giờ:phút:giây (dùng
  `serverNow` để tránh lệch đồng hồ máy khách). Nút "Theo dõi nhóm Zalo để nhận thông báo"
  (`COMMUNITY_URL`) và link "Khám phá tất cả sách →". Không hiện sách hay giá. [owner]
- **Chưa có lịch:** "Flash Sale sẽ sớm quay lại", cùng nút Zalo và link khám phá. [owner]
- SSR render đúng trạng thái theo `serverNow`; trang vẫn được index; `<title>` giữ
  "Flash Sale". [agent]

### 8.3. Trang chủ

- Có đợt đang chạy: khối Flash Sale như hiện nay.
- Không có đợt chạy, có đợt bắt đầu **trong vòng 24 giờ**: một dải mỏng nền đỏ cam
  "⚡ Flash Sale bắt đầu sau HH:MM:SS", bấm sang `/flash-sale`. Ngoài 24 giờ hoặc chưa có
  lịch: ẩn như hiện nay. [owner]

### 8.4. Đếm ngược về 0

`/flash-sale` và trang chủ tự gọi lại API khi đếm ngược tới 0 (bắt đầu hoặc kết thúc), có
lùi 1–3 giây ngẫu nhiên tránh dồn request, rồi chuyển trạng thái, không cần tải lại trang.
Nếu câu trả lời vẫn nêu đúng mốc vừa qua, trang hỏi lại tối đa 5 lần cho mỗi mốc, mỗi lần chờ lâu gấp đôi. [agent]
`prefers-reduced-motion`: đồng hồ vẫn chạy, không hiệu ứng nhảy số. [owner]

## 9. API admin

| Method · path (`/api/v1/admin`) | Mô tả |
|---|---|
| `GET /flash-sales` | Danh sách tóm tắt mọi đợt: id, tên, giờ, trạng thái, số cuốn, đơn giá/kg, version |
| `GET /flash-sales/{id}` | Chi tiết + dòng sách (thông tin sách như mục 5.3) |
| `POST /flash-sales` | Tạo; 201 trả chi tiết |
| `PUT /flash-sales/{id}` | Sửa toàn bộ, kèm `version`; ràng buộc mục 4 |
| `POST /flash-sales/{id}/end` | Kết thúc ngay, kèm `version` |
| `DELETE /flash-sales/{id}?version=` | Xóa đợt sắp diễn ra; 204 |
| `POST /flash-sales/books` | Tra danh sách mã (mục 5.3) |

Bỏ `GET/PUT /flash-sale` (singleton). Deploy backend trước, frontend ngay sau; trong khoảng
giữa, màn admin Flash Sale cũ báo lỗi tải (chấp nhận được, chỉ OWNER dùng). [agent]

## 10. Nghiệm thu đã đạt (code trên `dev`, chưa deploy)

- Backend: tạo/sửa/kết thúc/xóa đúng bảng quyền mục 4, STAFF 403, version 409, audit; đợt chồng giờ bị chặn ở service và ràng buộc DB; 201 cuốn,
  mã trùng, sách ẩn/hết/giá sale ≥ giá từ lỗi theo dòng; public chỉ thấy đợt đang chạy, `upcoming` không có sách/giá, ranh giới
  `[bắt đầu, kết thúc)` và `/cache-policy` đúng mốc; đơn lưu `flash_sale_campaign_id` đúng điều kiện; V46 xóa bảng cũ.
- Frontend: thứ tự thẻ, chọn mặc định, `?dot=`, cảnh báo chưa lưu; công thức kg và "Tính lại"; dán mã; `/flash-sale` ba trạng thái;
  dải trang chủ 24 giờ; tự chuyển khi đếm về 0. Bằng chứng số liệu ở DEV_LOG checkpoint 06/12 (Flash Sale nhiều đợt).
- Trình duyệt thật (kịch bản: đợt 80.000đ/kg ~20 cuốn dán mã, sửa tay một dòng, đổi đơn giá, `/flash-sale` sắp mở rồi qua giờ,
  đơn với sách đang sale, 375px public, 1440/1280px admin): đã đạt 06/12/2026, kết quả ở DEV_LOG checkpoint FLASH-SALE-CAMPAIGNS-01.

## 11. Copy do agent chọn, chờ owner xác nhận

Spec không quy định các chuỗi sau; agent viết khi code:

| Vị trí | Chuỗi |
|---|---|
| Form admin, tên rỗng / quá dài | "Nhập tên đợt." / "Tên đợt tối đa 100 ký tự." |
| Thiếu giờ | "Nhập giờ bắt đầu." / "Nhập giờ kết thúc." |
| Kết thúc ≤ bắt đầu | "Giờ kết thúc phải sau giờ bắt đầu." |
| Chưa có sách | "Thêm ít nhất một cuốn sách." (bảng rỗng: "Chưa có sách trong đợt.") |
| Lỗi tải/lưu/xóa/kết thúc | "Chưa lưu được. Kiểm tra dữ liệu và thử lại." và các câu "Chưa … được …. Thử lại." tương tự |
| `/flash-sale` sắp mở | nhãn đồng hồ "Bắt đầu sau"; đơn vị "Ngày / Giờ / Phút / Giây" |

## 12. Câu hỏi còn mở và việc để sau

1. Tên đợt hiện ở trạng thái Sắp mở của trang công khai; tên nội bộ kiểu "Test giá" sẽ lộ. Chưa có ô "tên hiển thị" riêng. [agent: chỉ nhắc]
2. % giảm chỉ hiện trong admin; trang công khai vẫn không hiện % trên đợt Sắp mở (giữ quy tắc DATA).
3. Thẻ đợt đang chọn chưa tự cuộn vào khung nhìn. Các việc nhỏ khác hoãn từ 06/12 đã xong ở `MINOR-FIXES-03`.
