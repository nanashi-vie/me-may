# Flash Sale nhiều đợt, giá theo kg và "Sắp mở"

**Trạng thái:** owner duyệt 06/12/2026; kế hoạch ở [FLASH_SALE_CAMPAIGNS_PLAN](FLASH_SALE_CAMPAIGNS_PLAN.md). Spec này thay các quy tắc sau
khi được duyệt:

- [Master plan — Flash Sale bổ sung M3](../context/MASTER_PLAN.md): bỏ "một campaign",
  "bật/tắt" và "tối đa 50 mã".
- [DATA — Flash Sale M3](../context/DATA.md#flash-sale-m3): bỏ bảng singleton
  `flash_sale`/`flash_sale_item`.
- [ORDERS](../product/ORDERS.md) dòng "giá/sale chỉ tham khảo, không tự gán đơn giá": riêng
  sách đang trong đợt sale được điền sẵn giá sale (mục 8).

Mục nào không nhắc ở đây thì giữ nguyên quy tắc cũ: hiệu lực `[bắt đầu, kết thúc)` theo giờ
database, chỉ sách PUBLISHED/AVAILABLE, giá sale phải thấp hơn giá từ, giá gốc là giá tham
khảo hiện tại, giao diện đỏ cam ở trang chủ, không có số đã bán.

Ghi chú nguồn: **[owner]** = chủ tiệm chốt trong buổi hỏi-đáp 06/12; **[agent]** = lựa chọn
của agent, owner có thể sửa khi đọc.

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
- Trang admin một màn: dải thẻ đợt cuộn ngang + form bên dưới (mục 6). [owner]
- Chọn sách bằng tìm tên/mã và dán danh sách mã; dòng sách có ảnh, tên, giá (mục 6.3). [owner]
- Giá theo kg tự tính, sửa tay được (mục 7). [owner]
- Đơn hàng điền sẵn giá sale và gắn nhãn Flash Sale (mục 8). [owner]
- Trạng thái "Sắp mở" ở `/flash-sale` và dải đếm ngược ở trang chủ (mục 9). [owner]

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

Chỉ OWNER; STAFF nhận 403 như hiện nay. Mọi ghi có kiểm `version` (409 khi lệch) và ghi
`audit_event` `FLASH_SALE`, `target_id` = id đợt, action `CREATE`/`UPDATE`/`END`/`DELETE`. [owner]

Tạo mới với giờ bắt đầu đã qua: cho phép nếu giờ kết thúc ở tương lai và không trùng
(đợt chạy ngay). [agent]

## 5. Dữ liệu (V46)

```
flash_sale_campaign(
  id BIGINT identity PK, name VARCHAR(100) NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ NOT NULL CHECK(starts_at<ends_at),
  price_per_kg_vnd BIGINT NULL CHECK(1..999999999999),
  version BIGINT NOT NULL DEFAULT 0, created_at, created_by → admin_user, updated_at,
  EXCLUDE USING gist (tstzrange(starts_at, ends_at, '[)') WITH &&))
flash_sale_campaign_item(
  campaign_id → flash_sale_campaign ON DELETE CASCADE, listing_id → listing,
  sale_price_vnd BIGINT NOT NULL CHECK(1..999999999999),
  price_overridden BOOLEAN NOT NULL DEFAULT false, position INT NOT NULL,
  PRIMARY KEY(campaign_id, listing_id))
order_items + flash_sale_campaign_id BIGINT NULL → flash_sale_campaign
```

- Ràng buộc EXCLUDE trên kiểu range có sẵn trong PostgreSQL, không cần extension; service
  vẫn kiểm trước để trả lỗi tiếng Việt. Đợt đã có dòng đơn tham chiếu không xóa được (chỉ đợt
  sắp diễn ra mới xóa, nên thực tế không có dòng đơn). [agent]
- Xóa bảng `flash_sale`, `flash_sale_item` cùng dữ liệu thử. [owner]
- Purge sách khỏi thùng rác: xóa dòng của sách đó ở mọi đợt (giống hiện nay). Sách đã nằm
  trong dòng đơn thì purge vốn đã bị chặn. [agent]
- `price_overridden` = dòng đã sửa tay giá, dùng cho tính lại theo kg (mục 7).

## 6. Trang admin `/admin/flash-sale`

Một trang, desktop-first; mục menu giữ nguyên "Flash sale".

### 6.1. Dải thẻ đợt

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

### 6.2. Form đợt

- Tên, Bắt đầu, Kết thúc (`datetime-local`, giờ Việt Nam), Đơn giá/kg (VND, không bắt buộc).
- Dòng trạng thái thời gian: "Bắt đầu sau 2 ngày 3 giờ" / "Còn 5 giờ 12 phút" / "Đã kết
  thúc 12/11 16:44".
- Nút theo trạng thái (mục 4): **Lưu đợt**, **Kết thúc ngay**, **Xóa đợt**, **Sao chép thành
  đợt mới**. Sao chép mở form tạo mới với tên "{tên} (bản sao)", cùng đơn giá/kg, cùng sách
  và giá, thời gian để trống. [owner]
- Đợt đã kết thúc: form chỉ đọc, chỉ còn nút Sao chép.

### 6.3. Sách tham gia

- **Ô tìm** theo tên hoặc mã, gợi ý tối đa 10 sách gồm ảnh bìa, tên, mã, trọng lượng, giá
  gốc, nhãn Ẩn/Hết hàng. Chọn để thêm dòng. Dùng chung API tìm sách của đơn hàng
  (`GET /api/v1/admin/orders/catalog`), không tạo endpoint tìm mới. [owner]
- **Dán danh sách mã:** hộp nhập nhiều dòng (mỗi dòng một mã, chấp nhận cả dấu phẩy hoặc
  khoảng trắng), nút "Thêm". Báo "Đã thêm N cuốn; không tìm thấy: MM-…; đã có trong đợt: MM-…".
  Backend: `POST /api/v1/admin/flash-sales/books` `{codes:[…]}` (tối đa 200) trả thông tin sách
  và danh sách mã không tìm thấy. [owner]
- **Bảng dòng sách**, theo thứ tự thêm: ảnh bìa nhỏ · tên (link sang trang quản lý sách, tab
  mới) · mã · trọng lượng · giá gốc (từ–đến) · giá sale (ô nhập) · % giảm so với giá từ (làm
  tròn xuống, chỉ admin thấy) · nút Bỏ. Có đếm "N/200 cuốn". [owner]
- **Lỗi ngay trên dòng** (chặn lưu): sách không công khai, đã hết hàng, chưa có giá tham
  khảo, giá sale ≥ giá từ, chưa có giá sale. Riêng đợt đã kết thúc không kiểm lại các lỗi
  này. [owner]
- Backend kiểm lại toàn bộ khi lưu (không tin frontend); lỗi trả theo dòng
  (`items[i].salePriceVnd`, `items[i].bookCode`).

## 7. Giá theo kg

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

## 8. Đơn hàng

- `CatalogCandidate.salePriceVnd` lấy từ đợt **đang chạy** (thay bảng singleton), thêm
  `flashSaleCampaignId`. [agent]
- Chọn một sách catalogue đang có giá sale → ô đơn giá **điền sẵn giá sale**, vẫn sửa được.
  Sách không trong đợt giữ quy tắc cũ (không tự gán giá). [owner]
- Khi lưu dòng: nếu lúc lưu sách đang trong đợt chạy **và** đơn giá = giá sale của đợt đó
  thì ghi `flash_sale_campaign_id`; ngược lại để null. Dòng có id hiện nhãn nhỏ "Flash Sale"
  ở chi tiết đơn (tooltip tên đợt). Sửa đơn giá về khác giá sale → bỏ nhãn. [owner]
- Đợt bị sửa hoặc kết thúc sau đó không đổi đơn giá, nhãn của dòng đã lưu. [owner]
- Xuất Excel đơn/sách đã bán: chưa thêm cột Flash Sale. [agent]

## 9. Trang công khai

### 9.1. API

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

### 9.2. `/flash-sale`

- **Đang chạy:** giữ nguyên trang hiện tại.
- **Sắp mở** (có `upcoming`): khối nền kem như ảnh hiện tại. Tiêu đề "Sắp mở: {tên đợt}",
  dòng "Bắt đầu lúc 20:00, thứ Sáu 12/12", đồng hồ đếm ngược ngày:giờ:phút:giây (dùng
  `serverNow` để tránh lệch đồng hồ máy khách). Nút "Theo dõi nhóm Zalo để nhận thông báo"
  (`COMMUNITY_URL`) và link "Khám phá tất cả sách →". Không hiện sách hay giá. [owner]
- **Chưa có lịch:** "Flash Sale sẽ sớm quay lại", cùng nút Zalo và link khám phá. [owner]
- SSR render đúng trạng thái theo `serverNow`; trang vẫn được index; `<title>` giữ
  "Flash Sale". [agent]

### 9.3. Trang chủ

- Có đợt đang chạy: khối Flash Sale như hiện nay.
- Không có đợt chạy, có đợt bắt đầu **trong vòng 24 giờ**: một dải mỏng nền đỏ cam
  "⚡ Flash Sale bắt đầu sau HH:MM:SS", bấm sang `/flash-sale`. Ngoài 24 giờ hoặc chưa có
  lịch: ẩn như hiện nay. [owner]

### 9.4. Đếm ngược về 0

`/flash-sale` và trang chủ tự gọi lại API khi đếm ngược tới 0 (bắt đầu hoặc kết thúc), có
lùi 1–3 giây ngẫu nhiên tránh dồn request, rồi chuyển trạng thái, không cần tải lại trang.
`prefers-reduced-motion`: đồng hồ vẫn chạy, không hiệu ứng nhảy số. [owner]

## 10. API admin

| Method · path (`/api/v1/admin`) | Mô tả |
|---|---|
| `GET /flash-sales` | Danh sách tóm tắt mọi đợt: id, tên, giờ, trạng thái, số cuốn, đơn giá/kg, version |
| `GET /flash-sales/{id}` | Chi tiết + dòng sách (thông tin sách như mục 6.3) |
| `POST /flash-sales` | Tạo; 201 trả chi tiết |
| `PUT /flash-sales/{id}` | Sửa toàn bộ, kèm `version`; ràng buộc mục 4 |
| `POST /flash-sales/{id}/end` | Kết thúc ngay, kèm `version` |
| `DELETE /flash-sales/{id}?version=` | Xóa đợt sắp diễn ra; 204 |
| `POST /flash-sales/books` | Tra danh sách mã (mục 6.3) |

Bỏ `GET/PUT /flash-sale` (singleton). Deploy backend trước, frontend ngay sau; trong khoảng
giữa, màn admin Flash Sale cũ báo lỗi tải (chấp nhận được, chỉ OWNER dùng). [agent]

## 11. Kiểm tra và nghiệm thu

**Backend (integration test)**
- Tạo/sửa/kết thúc/xóa theo đúng bảng quyền mục 4; STAFF 403; lệch version 409; audit đủ.
- Đợt chồng giờ bị chặn (cả hai đường: service và ràng buộc DB); đợt nối tiếp hợp lệ.
- 201 cuốn, mã trùng, sách ẩn/hết/giá sale ≥ giá từ bị chặn với lỗi theo dòng.
- Public chỉ thấy sách/giá của đợt đang chạy; `upcoming` không chứa sách/giá; ranh giới
  `[bắt đầu, kết thúc)` đúng theo giờ database; `/cache-policy` hết hạn đúng mốc.
- Đơn: sách trong đợt chạy có `salePriceVnd`, dòng lưu đúng giá sale có `flash_sale_campaign_id`,
  giá khác thì null; đợt kết thúc sau đó không đổi dòng.
- Migration V46 trên DB có dữ liệu V45: bảng cũ bị xóa, bảng mới rỗng.

**Frontend (spec)**
- Thứ tự thẻ, chọn mặc định, `?dot=`, cảnh báo thay đổi chưa lưu.
- Công thức kg (450 g × 80.000 = 36.000; làm tròn lên), tính lại bỏ qua dòng sửa tay,
  "Tính lại", sách chưa có trọng lượng.
- Dán mã: tách dòng/dấu phẩy, báo không tìm thấy và trùng.
- `/flash-sale` ba trạng thái; trang chủ dải 24 giờ; tự chuyển khi đếm về 0.

**Trình duyệt thật:** tạo đợt 80.000đ/kg với ~20 cuốn bằng dán mã, sửa tay 1 dòng, đổi đơn
giá; xem `/flash-sale` lúc sắp mở rồi chờ qua giờ bắt đầu; tạo đơn với một cuốn đang sale;
mobile 375px cho trang công khai, desktop 1440px và 1280px cho admin.

## 12. Câu hỏi còn mở

Không chặn bắt đầu code, nhưng owner nên xem khi duyệt:

1. Tên đợt hiện ra trang công khai ở trạng thái Sắp mở (mục 9.2). Đặt tên nội bộ kiểu
   "Test giá" sẽ lộ ra khách. Có cần ô "tên hiển thị" riêng không? [agent: không, chỉ nhắc]
2. Đợt đang chạy bị xóa hết sách thì vẫn chạy nhưng `/flash-sale` không có sách. Đề xuất chặn
   lưu đợt 0 cuốn (đã ghi ở mục 3: tối thiểu 1).
3. % giảm chỉ hiện trong admin; trang công khai vẫn không hiện % (giữ quy tắc DATA).
