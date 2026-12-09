# Spec Sách bán trong ngày ở Đơn hàng (`ORDER-DAY-SALES-01`)

Trạng thái: **owner duyệt 09/12/2026, đã triển khai trên `claude/order-day-sales`** (gồm V50); còn kiểm trình duyệt. Contract hiện hành: [ORDER_ITEMS §4.1](../product/ORDER_ITEMS.md#41-sách-bán-trong-ngày-và-lọc-theo-ngày-thêm-sách-owner-duyệt-09122026). Khi xong, gộp quyết định vào
[ORDERS §4.1](../product/ORDERS.md#41-tab-danh-sách-owner-chốt-2511-sửa-26112026), bằng chứng
vào VERIFICATION/DEV_LOG rồi xóa file này.

## 1. Mục đích

Chủ tiệm mở `/admin/orders` là biết **trong một ngày** tiệm đã bán bao nhiêu cuốn, bao nhiêu
tiền sách và tổng khối lượng bao nhiêu, không phải xuất Excel hay tự cộng. Chủ cũng cần lọc và
sắp đơn theo **ngày thêm sách** (Ngày bán `order_items.sold_on`, mặc định là ngày thêm dòng).

Thành công: số trên card khớp với tổng tự cộng từ file Xuất Excel đơn hàng cùng ngày (lọc theo
Ngày bán, bỏ đơn Đã hủy/Đã hoàn đơn).

## 2. Đã chốt với owner

- Dải 3 card ngang **trên ô tìm kiếm**: Sách bán · Tiền sách · Khối lượng.
- Tính theo **dòng sách** có Ngày bán trong khoảng, không theo cả đơn; đơn keep nhiều ngày
  không bị đếm lặp.
- **Gồm** đơn Nháp, Đang keep, Đang đóng gói, Hoàn tất. **Không gồm** Đã hủy, Đã hoàn đơn và
  đơn trong Thùng rác. Đơn bị hủy sau đó làm số ngày cũ giảm theo (owner chấp nhận).
- Card **theo ngày đang lọc** khi lọc Ngày thêm sách; không lọc gì (hoặc đang lọc Tạo đơn/Bàn
  giao) thì card là **hôm nay**.
- Card **không** theo ô tìm, tab, nút phụ, sắp xếp, trang: luôn là số cả tiệm.
- Dòng chưa có gram (Nháp) không bị bỏ im lặng: card Khối lượng ghi "N cuốn chưa có khối lượng".
- Thêm loại ngày thứ ba **Ngày thêm sách** cho lọc nhanh và Bộ lọc, và sắp đơn theo **lần thêm
  sách gần nhất**.
- Số này **khác** "Hôm nay" ở Tổng quan (Tổng quan tính theo ngày Hoàn tất, chốt 03/12), nên
  card không dùng chữ "Doanh thu".

## 3. Cách làm (owner chọn A)

| Cách | Đánh đổi | Kết quả |
|---|---|---|
| A. API tổng hợp riêng + mở rộng lọc/sắp của `GET /orders` | Thêm 1 endpoint; quy tắc card tách khỏi số tab | **Chọn** |
| B. Gộp vào `GET /orders/stats` | Ít endpoint hơn nhưng stats theo từ khóa và loại ngày Tạo/Bàn giao, quy tắc card bị trộn | Bỏ |
| C. Cộng ở trình duyệt từ trang đang hiện | Sai vì danh sách phân trang | Bỏ |

Lọc theo ngày bán không cần migration: `order_items.sold_on` có `order_items_sold_on_idx` (V41).
Cùng đợt có **V50 bỏ Giảm giá cũ** (mục 4.3). Deploy backend trước frontend.

## 4. Backend

### 4.1 `GET /api/admin/orders/sales-summary?soldFrom=&soldTo=`

- Chỉ `OWNER` (như mọi API đơn, `requireOwner(actor,false)`); `STAFF` 403.
- `soldFrom`/`soldTo` dạng `yyyy-MM-dd`, đều tùy chọn; **thiếu cả hai = hôm nay** (giờ VN theo
  `db.clock`). Chỉ một đầu: không giới hạn đầu còn lại. Sai định dạng hoặc `soldFrom > soldTo`
  trả 400 `field=soldFrom` (cùng thông điệp với lọc ngày hiện có).
- Phạm vi dòng: `order_items i join orders o` với `o.deleted_at is null`,
  `o.status in ('DRAFT','KEEPING','READY_TO_SHIP','COMPLETED')`, `i.sold_on` trong khoảng
  (CANCELLED gồm cả Đã hoàn đơn nên tự bị loại).
- Trả:

```json
{ "soldFrom": "2026-12-09", "soldTo": "2026-12-09",
  "books": 42, "orders": 9, "bookAmountVnd": 3150000,
  "weightGrams": 18400, "booksMissingWeight": 2 }
```

  - `books` = `sum(quantity)`; `orders` = số đơn khác nhau có dòng trong khoảng.
  - `bookAmountVnd` = `sum(unit_price_vnd * quantity)`, không gồm phí ship.
  - `weightGrams` = `sum(unit_weight_grams * quantity)` của dòng có gram;
    `booksMissingWeight` = `sum(quantity)` của dòng `unit_weight_grams is null`.
  - Trả lại `soldFrom`/`soldTo` đã áp (hôm nay khi để trống) để frontend ghi tiêu đề.

### 4.2 Lọc và sắp `GET /orders` và `GET /orders/stats`

- Thêm `soldFrom`/`soldTo`: đơn hiện khi `exists` dòng có `sold_on` trong khoảng. Không đổi theo
  trạng thái (tab Hủy/Hoàn vẫn thấy đơn hủy có sách thêm hôm đó; card thì không cộng).
- Chỉ một loại ngày mỗi lần: gửi lẫn `soldFrom/To` với `createdFrom/To` hoặc `completedFrom/To`
  trả 400 (thông điệp "Chỉ lọc theo một loại ngày"). Ngược ngày, sai định dạng: 400 như hiện có.
- `/orders/stats` áp lọc ngày thêm sách như hai loại kia (số tab theo khoảng).
- `sort` thêm `sold_desc` / `sold_asc` theo `lastSoldOn` = `max(sold_on)` các dòng của đơn,
  `nulls last` (đơn chưa có sách cuối), `o.id` phụ cùng chiều. Giá trị lạ vẫn 400.
- Mặc định khi lọc Ngày thêm sách mà không chọn sort: tab Tất cả dùng `sold_desc` (giống lọc Bàn
  giao dùng `completed_at desc`); các tab khác giữ thứ tự riêng của tab.
- `OrderSummary` thêm `lastSoldOn` (`LocalDate`, null khi chưa có dòng), tính trong lateral
  aggregate có sẵn, không thêm truy vấn.

### 4.3 V50 bỏ Giảm giá cũ (owner chốt 09/12/2026)

- Owner xác nhận từ khi web chạy chưa có đơn nào có Giảm giá. Admin đã không còn ô nhập/hiện
  Giảm giá (giá chốt trên từng cuốn); chỉ còn phần sót lại.
- `V50__drop_order_discount.sql`: trước tiên kiểm `select count(*) from orders where
  discount_amount<>0` (gồm đơn trong Thùng rác); **> 0 thì `RAISE EXCEPTION`** để Flyway dừng,
  không đổi gì. Bằng 0 thì `ALTER TABLE orders DROP COLUMN discount_amount`.
- Code bỏ hẳn: `discountAmount` ở `OrderDetail`/`UpdateRequest`/`INTEGERS` (`OrderController`),
  kiểm tra ở `OrderDraftService`, tham số `discount` của `OrderValidation.totals/aggregate`
  (`goodsTotal` = `subtotal`), `OrderRepository`, `OrderQueryService`, audit field
  (`AuditService`, `OrderMutations`); `DashboardService.ORDER_REVENUE` thành
  `(i.goods + coalesce(o.shipping_fee,0))`; frontend `order-models.ts` và spec liên quan; câu
  "chưa trừ giảm giá đơn" ở Tổng quan thành "Doanh thu dòng không gồm phí ship."
- Frontend hiện không gửi `discountAmount` (chỉ có trong kiểu dữ liệu), nên bỏ trường khỏi
  `UpdateRequest`; request lạ còn gửi trường này nhận 400 như mọi trường không biết. `Totals`
  giữ `goodsTotal` (= `subtotal`) để bill và frontend không đổi. Audit cũ có `discountAmount` giữ
  nguyên trong lịch sử.
- Tài liệu: bỏ discount ở ORDERS (công thức tiền, ràng buộc), ORDER_BILL, DASHBOARD 5.2, DATA;
  rollout ghi bước kiểm `discount_amount<>0` trước deploy và backup DB.
- `UNSUCCESSFUL`: **đã bỏ hẳn từ V39** (đổi đơn về COMPLETED và gỡ khỏi `orders_status_check`);
  code chính không còn chỗ dùng, link cũ `?status=UNSUCCESSFUL` trả 400 ở API và về tab Tất cả ở
  frontend như mọi giá trị lạ. V50 không cần làm gì thêm; chỉ dọn câu nhắc trong ORDERS §4.1.

## 5. Frontend `/admin/orders`

### 5.1 Dải card

```
Đơn hàng                                                  [Xuất Excel] [+ Tạo đơn]
┌ Sách bán · Hôm nay ┐┌ Tổng tiền sách bán hôm nay ┐┌ Khối lượng · Hôm nay ────┐
│ 42 cuốn            ││ 3.150.000đ           ││ 18,4 kg                  │
│ trong 9 đơn        ││                      ││ 2 cuốn chưa có khối lượng│
└────────────────────┘└──────────────────────┘└──────────────────────────┘
[ Tìm kiếm…                        ] [Hôm nay ▾] [Hôm qua ▾] [Bộ lọc]
[Tất cả 120] [Chờ xử lý 4] [Đang keep 30] …
```

- Ba card cùng chiều cao, chia đều chiều ngang khu nội dung; màn hẹp cuộn ngang như hàng tab.
  Card trắng viền `#e8e6e1` + bóng mảnh như `_page-sheet.scss`; số lớn, nhãn nhỏ xám. Không thêm
  thư viện, không biểu đồ.
- Card tiền ghi đúng tiêu đề owner chốt **"Tổng tiền sách bán hôm nay"**, không có dòng chú thích;
  ngày khác thay chữ "hôm nay" bằng nhãn khoảng ngày (ví dụ "Tổng tiền sách bán hôm qua",
  "… ngày 05/12/2026").
- Nhãn khoảng ngày sau tên card: `Hôm nay`, `Hôm qua`, `dd/MM/yyyy`, `dd/MM – dd/MM/yyyy`,
  `Từ dd/MM/yyyy`, `Đến dd/MM/yyyy` (dùng `shared/date-presets` để nhận Hôm nay/Hôm qua).
- Số: `N cuốn`, `trong M đơn`; tiền theo định dạng VND đang dùng ở bảng; khối lượng
  `< 1000 g` ghi `g`, còn lại `kg` một chữ số thập phân dấu phẩy. 0 vẫn hiện (`0 cuốn`), không ẩn.
  Dòng "N cuốn chưa có khối lượng" chỉ hiện khi N > 0, màu cảnh báo nhẹ.
- Tải riêng với danh sách và số tab: gọi lại khi đổi khoảng ngày thêm sách hoặc khi bỏ lọc; đổi
  tab, từ khóa, trang, sort **không** gọi lại. Đang tải giữ số cũ; lỗi thì card ghi "Không tải
  được" + nút Thử lại, danh sách vẫn dùng. Đổi phiên/đăng xuất xóa số.
- Accessibility: dải là `<section aria-label="Sách bán trong ngày">`, mỗi card đọc được đủ câu
  (ví dụ "Sách bán hôm nay: 42 cuốn trong 9 đơn"); số cập nhật trong `aria-live="polite"`.

### 5.2 Lọc và sắp

- Dropdown lọc nhanh `Hôm nay ▾` / `Hôm qua ▾` thêm mục **Thêm sách** cạnh `Tạo đơn`, `Bàn giao`;
  chip đang bật `[Hôm nay · Thêm sách ✕]`. `OrderDateField` thêm `'SOLD'`.
- Bộ lọc → `Lọc theo` thêm **Ngày thêm sách**; đồng bộ 2 chiều với lọc nhanh như hai loại kia;
  Xóa lọc vẫn đưa về Ngày tạo. URL dùng `soldFrom`/`soldTo` như cách lưu ngày hiện có.
- Cột `Ngày tạo / Bàn giao` thành `Ngày tạo / Thêm sách / Bàn giao`: dưới ngày tạo hiện
  `Thêm sách dd/MM/yyyy` (`lastSoldOn`) khi khác ngày tạo, nhấn đậm khi đang lọc hoặc sắp theo
  Thêm sách. Tên `Thêm sách` bấm sắp 3 nhịp như `Ngày tạo`, bật ở **mọi tab** (tab nào cũng có
  dòng sách). Đổi tab vẫn reset `sort`.

## 6. Không làm

- Không đổi doanh thu/biểu đồ Tổng quan, Xuất Excel, Nhập lại.
- Không cho `STAFF` xem card; không so với hôm trước, không biểu đồ, không bấm card để lọc.
- Không tính phí ship trên card.

## 7. Kiểm tra cần có

- Backend (`OrderQueryService` tests, `me_may_test`): summary gồm đủ 4 trạng thái, bỏ hủy/hoàn
  đơn/thùng rác; dòng ngoài khoảng bị bỏ; đơn keep có dòng hôm qua + hôm nay chỉ
  cộng dòng hôm nay; V50 dừng khi có đơn `discount_amount<>0` và xóa cột khi không có; tổng đơn và
  doanh thu Tổng quan không đổi trên dữ liệu không có giảm giá; dòng thiếu gram vào `booksMissingWeight`; mặc định hôm nay theo clock VN
  (gần nửa đêm UTC); 400 cho sai ngày, ngược ngày, lẫn loại ngày, sort lạ; `STAFF` 403; lọc
  `soldFrom/To` trên list + stats; `sold_desc/asc` có đơn chưa có sách nằm cuối.
- Frontend (`order-list.spec.ts`, `order-day-preset`): nhãn khoảng ngày; card hôm nay khi lọc Tạo
  đơn; đổi tab/từ khóa không gọi lại summary; lỗi card không chặn danh sách; định dạng g/kg;
  dropdown và Bộ lọc đồng bộ `SOLD`; sort 3 nhịp ở mọi tab.
- Đối chiếu tay trên local: tổng card một ngày = cộng từ Xuất Excel cùng ngày bỏ Đã hủy/Đã hoàn.
- Trình duyệt thật: desktop và màn hẹp, không tràn; `npm test`, `npm run build`, backend
  `clean verify`.

## 8. Builder tự quyết (đánh dấu để owner xem)

- Đơn vị và cách viết khối lượng (g/kg).
- Mặc định `sold_desc` ở tab Tất cả khi lọc Thêm sách; hiện dòng `Thêm sách dd/MM` chỉ khi khác
  ngày tạo.
