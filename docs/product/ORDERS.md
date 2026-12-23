# Quản lý đơn hàng nội bộ — contract hiện hành

Chuẩn hóa16/11 từ Order Management v1.0 do owner cung cấp; duyệt17/11/2026, gồm các quyết định mục15.
Bằng chứng và giới hạn: [ORDER_VERIFICATION](../verification/ORDER_VERIFICATION.md); gate ở PROGRESS.
Đây là mở rộng riêng sau catalogue MVP, không đổi wishlist thành giỏ hàng.
Spec này thay giới hạn không có đơn/giữ tồn/thanh toán trong MASTER_PLAN cho
khu admin; public và các gate release hiện hành giữ nguyên.

## 1. Mục tiêu, phạm vi và hướng triển khai

Thay dần Excel theo dõi đơn nội bộ: chọn/tạo khách, đơn keep,
CATALOG/MANUAL, giữ tồn, cọc/thanh toán/hoàn tiền, cân kiện và ghi vận đơn J&T.
Mỗi lần giao một kiện; đơn bị hoàn về đóng một bước bằng Hoàn đơn và nhập lại
tồn bằng tay (owner chốt 26/11, bỏ ghi không thành công/gửi lại).
Không public checkout, payment gateway, thông báo tự động, đồng bộ kho livestream, tự đối soát COD/ngân hàng,
chia kiện đồng thời hoặc xuất Excel/API J&T trong bản đầu.

Hướng phù hợp code hiện có: Angular standalone, Spring Boot modular monolith,
PostgreSQL/Flyway; module order dùng Spring JDBC, khóa đơn rồi book ID tăng dần.
Tái sử dụng auth/session/CSRF, CustomerForm, page/errors/version và audit có
điều chỉnh. Không thêm framework CRM, kho hoặc workflow engine.
Order dùng tồn gộp mã MM đã duyệt06/11, giữ dòng legacy, không dựng kho từng vật thể.

## 2. Tích hợp code và dữ liệu

Module `vn.memay.order`, Angular standalone `features/admin/orders`; không thêm dependency.
Flyway V34 tạo orders/items/reservation/payments/shipments/returns/mutation_receipt;
V35 lưu private action notes, V36 snapshot dòng sách/số bỏ sống sau khi xóa item.
OrderRepository JDBC `@Component`; transaction do mutation/services quản lý.
BookStockService dùng chung khóa book với editor/status; pooledRows giữ UUID,
tên/thứ tự legacy. Keep/return cập nhật version/availability/audit/cache sau commit.
BookTrashService chặn trash khi ACTIVE, chặn purge mọi order reference;
scheduled purge loại reference trước limit, không để một FK chặn cả batch.
Auth/session/CSRF, CustomerForm, AdminHttp, VndInput và audit tái sử dụng.
Admin lookup gồm sách Ẩn/hết hàng; giá gốc chỉ tham khảo, không tự gán đơn giá. Riêng sách đang Flash Sale: điền sẵn giá sale và nhãn, xem [Flash Sale](FLASH_SALE.md#7-đơn-hàng).
Nguồn nền: [DATA](../context/DATA.md), [CUSTOMERS](CUSTOMERS.md), [CATALOGUE](CATALOGUE.md),
[ARCHITECTURE](../context/ARCHITECTURE.md).

## 3. Trạng thái và thao tác

| Trạng thái | Hành vi |
|---|---|
| DRAFT — Nháp | Chọn khách, thêm/sửa/xóa item; sách website trừ tồn ngay (17/12/2026), không có hạn, không tự nhả |
| KEEPING — Đang keep | Đã nhận cọc, tính hạn; giữ tồn, thêm/sửa/xóa item và ghi nhận tiền |
| READY_TO_SHIP — Đang đóng gói | Đã chốt item, người nhận, kiện/COD/khai giá; còn giữ tồn; đối chiếu đủ sách mới bàn giao |
| COMPLETED — Hoàn tất | Admin xác nhận đã bàn giao vận chuyển; khóa item, không trừ tồn nữa |
| CANCELLED — Đã hủy hoặc Đã hoàn đơn | Nhãn Đã hoàn đơn khi có `order_returns`, còn lại Đã hủy; lọc riêng (RETURNED); xóa theo [TRASH](TRASH.md) |

- Một loại đơn duy nhất (owner 10/12, bỏ Giao ngay): DRAFT → KEEPING → READY_TO_SHIP → COMPLETED; từ DRAFT
  được vào thẳng READY_TO_SHIP, không trừ tồn lần hai, không kiểm cọc. API từ chối `IMMEDIATE`.
- **Đối chiếu sách** (10/12): theo [ORDER_BILL](ORDER_BILL.md#tab-xuất-bill); chặn COMPLETED bằng `409 books_unchecked`, không có ngoại lệ.
- COMPLETED → CANCELLED bằng **Hoàn đơn** (26/11): lý do, nhập lại tồn thực nhận,
  lần giao cuối thành FAILED; không tự hoàn tiền. V39 chuyển đơn UNSUCCESSFUL thử về COMPLETED.
- Hủy thường từ DRAFT/KEEPING/READY_TO_SHIP trước lần gửi đầu; sau bàn giao
  dùng Hoàn đơn. Không giữ SHIPPED làm trạng thái riêng.
- Không EXPIRED; quá hạn là thuộc tính tính từ thời gian, không tự hủy/nhả tồn.
- READY trước lần gửi đầu được reopen có lý do: luôn về KEEPING, giữ tồn và dấu đối chiếu; đã keep
  còn hạn thì giữ hạn cũ; chưa từng keep hoặc hạn đã qua thì tính keep mới 14 ngày từ ngày mở lại (23/12).
- **Mở lại từ Hoàn tất** (owner chốt 02/12): kiện còn ở tiệm, tiệm đã hủy vận đơn J&T. Cần lý do; lần giao cuối là lần
  HANDED_OVER duy nhất còn hiệu lực (đơn gửi lại cũ không mở), không PICKUP. Lần giao → ABORTED (giữ mã cũ), xóa mã/completed, COD chờ duyệt; đích như reopen READY.
  Hoàn tất lại bắt mã mới. Lần giao ABORTED không tính là "đã gửi": đơn hủy thường/chốt lại được.
- COMPLETED khóa item/giá, chỉ sửa qua [Sửa sách trong đơn](ORDER_ITEMS.md#11-sửa-sách-trong-đơn-đã-hoàn-tất-owner-duyệt-14122026-thay-bản-1112) (một lý do, lưu một lần, tồn tính lại). Thanh toán độc lập: vẫn ghi thực nhận/hoàn tiền, không sửa tổng đã nhận bằng tay.

## 4. Danh sách, tạo đơn và khách hàng

Route `/admin/orders`, `/admin/orders/new`, `/admin/orders/:id`.
Tiêu đề Quản lý đơn hàng; nút + Tạo đơn hàng; bấm cả dòng mở đơn. Danh sách chia sáu tab ở mục 4.1.
Chi tiết COMPLETED ghi một dòng keep → bàn giao lần đầu → hạn; keep_until giữ nguyên trong DB.
Tìm mã đơn/tên/SĐT/mã KH. Pagination backend20/max100, page bắt đầu0; đổi q/filter reset page.

### 4.1 Tab danh sách (owner chốt 25/11, sửa 26/11/2026)

| Tab (`nhom`, `group` API) | Trạng thái | Nút phụ | Thứ tự (null cuối, `id` phụ cùng chiều) |
|---|---|---|---|
| Tất cả (trống, `ALL`) | Mọi đơn chưa vào Thùng rác | Không | `created_at` giảm (hoặc `completed_at` giảm khi lọc ngày bàn giao) |
| Chờ xử lý (`cho-xu-ly`, `ACTION`) | DRAFT | Không | `created_at` tăng |
| Đang keep (`dang-keep`, `KEEPING`) | KEEPING | Quá hạn, Đến hạn hôm nay, Sắp hết hạn | `created_at` giảm (mới nhất trước) |
| Đang đóng gói (`dang-dong-goi`, `PACKING`) | READY_TO_SHIP | Chưa đối chiếu, Đã đối chiếu (`packing`) | Chưa đối chiếu đủ trước, rồi chờ lâu nhất từ lúc vào đóng gói |
| Hoàn tất (`hoan-tat`, `COMPLETED`) | COMPLETED | Không | `completed_at` giảm |
| Hủy/Hoàn (`huy-hoan`, `CLOSED`) | CANCELLED gồm RETURNED | Đã hủy, Đã hoàn đơn | `cancelled_at` giảm |

- Màu tab (27/11) theo badge trạng thái: tab chưa chọn chữ xám, số đếm là viên tô màu nhãn
  (Chờ xử lý xám, Đang keep xanh dương, Đang đóng gói cam, Hoàn tất xanh lá, Hủy/Hoàn đỏ; Tất
  cả đỏ thương hiệu). Bố cục 28/11 (`features/admin/_page-sheet.scss`, dùng cho đơn và khách):
  tiêu đề, ô tìm và bộ lọc (áp cho mọi tab) nằm ngoài, trên hàng tab; tab kiểu trình duyệt mở
  lên một tấm xám lạnh `#f4f5f7` chung (theo mẫu owner) chứa nút phụ, bảng và phân trang; chỉ chữ
  tab mở đổi màu nhãn. Card trắng viền `#e8e6e1` + bóng mảnh. Chi tiết đơn dùng cùng tấm.
- Dải card Sách bán trong ngày, loại ngày **Thêm sách** (`soldFrom/To`) và sort `sold_*`: xem [ORDER_ITEMS §4.1](ORDER_ITEMS.md#41-sách-bán-trong-ngày-và-lọc-theo-ngày-thêm-sách-owner-duyệt-09122026); card tính theo tab: [§4.3](ORDER_ITEMS.md#43-số-bán-theo-tab-owner-duyệt-20122026).
- Lọc nhanh `Hôm nay ▾` / `Hôm qua ▾` (28/11, bổ sung ngày bàn giao 29/11) cạnh ô tìm: hover hoặc
  bấm mở dropdown chọn `Tạo đơn` (`createdFrom/To`) hoặc `Bàn giao`
  (`completedFrom/To`, giờ VN qua `shared/date-presets`, gồm cả đơn `RETURNED` giữ `completed_at`);
  khi bật hiện `[Hôm nay/Hôm qua · Tạo đơn/Bàn giao ✕]`, bấm `✕` tắt nhanh. Lọc nhanh không mở hàng
  ngày, không hiện chấm/Xóa lọc. Ô tìm khớp mã đơn, khách/SĐT, Zalo/TikTok/Threads/Facebook/Instagram (bỏ `@`), mã vận đơn (06/12: đúng toàn bộ mã, bỏ khoảng trắng, không phân biệt hoa/thường, trên mọi lần giao kể cả lần thất bại/hủy và `orders.tracking_code` cũ), và sách trong đơn (`order_items` website & ngoài: tên lưu trong đơn, tên/mã trên website, lô hàng; bỏ dấu tiếng Việt, khớp mọi từ khóa trên cùng một dòng sách bất kỳ thứ tự) kèm dòng phụ màu xanh `Tên ×SL` (không chữ "Khớp sách", 09/12) dưới cột Khách hàng (tối đa 2 cuốn + `+N cuốn khác`).
- Bảng 9 cột giống nhau ở mọi tab: Khách hàng · Mã đơn · Ngày tạo / Bàn giao (dưới ngày tạo hiện
  `Giao dd/MM/yyyy` khi có `completedAt`, nhấn đậm khi đang lọc bàn giao) · Số lượng sách · Tổng đơn
  (dưới tổng hiện `Phí ship XXXđ` / `Miễn phí ship` / `Khách tự lấy` / `Tạm tính · chưa có phí ship`)
  · Đã cọc (`paidAmount`, riêng đơn `COMPLETED` có `OVERPAID` / `paidAmount > orderTotal` tô nền vàng cam `#fffbeb`, vạch trái `#d97706` và hiện thêm dòng `Dư XXXđ` dưới cột Đã cọc, tự hết sau khi hoàn tiền) · Trạng thái · Hạn keep · Thao tác. Ngày dd/MM/yyyy giờ Việt Nam.
- Khách hàng: tên snapshot, dòng phụ một kênh từ hồ sơ hiện tại theo thứ tự TikTok → Threads
  → Zalo → Facebook → Instagram ("TikTok: …", API `customerChannel`, join cùng truy vấn), không có thì SĐT
  snapshot, không có SĐT thì "Chưa có SĐT". Mã đơn là chữ, không phải link.
- Badge: Nháp xám, Đang keep xanh dương, Đang đóng gói cam, Hoàn tất xanh lá, Đã hủy/Đã hoàn
  đơn đỏ. Hạn keep ngoài KEEPING là "—"; cảnh báo hạn nằm dưới badge.
  Đơn Đang đóng gói (tab đó và Tất cả): đủ sách thì cả dòng nền cam `#ffedd5`, nhãn trạng thái nền trắng + `Đã đối chiếu` (11/12), chưa đủ thì nền trắng + `Đối chiếu 3/5 · Chờ N ngày`.
- Bấm dòng mở đơn, Ctrl/Cmd+click mở tab mới, bôi chọn chữ không mở; dòng Tab tới được,
  Enter mở ("Mở đơn DH-…"). Menu ⋮ chỉ có Xóa theo [TRASH](TRASH.md): đơn hủy còn giữ tiền
  vẫn có ⋮ để xem giải thích; đơn không thuộc diện xóa hiện "—". Menu mở cạnh nút, Esc/bấm
  ngoài đóng và trả focus về ⋮.
- Mỗi đơn thuộc đúng một nhóm; tổng năm nhóm bằng Tất cả. Tiêu đề cột `Ngày tạo / Bàn giao` cho bấm trực tiếp từng tên để sắp xếp 3 nhịp (`Mới → Cũ ↓` → `Cũ → Mới ↑` → bỏ sort về mặc định theo tab, `nulls last`); lưu `?sort=` trên URL, bấm sort về trang 0, đổi tab tự reset `sort`; 3 tab chưa giao (`Chờ xử lý`, `Đang keep`, `Đang đóng gói`) chỉ bật bấm `Ngày tạo`.
- Số cạnh tab và nút phụ theo từ khóa, khoảng ngày (tạo hoặc bàn giao), khách; không theo nhóm, nút phụ, trang. Số 0 mờ nhưng bấm được. Tab Đang keep thêm "· N quá hạn" đỏ khi N > 0.
- Bộ lọc thu gọn gồm `Lọc theo` (`Ngày tạo` / `Ngày bàn giao`) + `Từ/Đến ngày`, đồng bộ 2 chiều với lọc nhanh, tự mở khi nhập ngày tay; khi đó nút Bộ lọc có chấm và hàng ngày có Xóa lọc. Danh sách không lọc theo `customerId` trên URL (bỏ 08/12/2026; tìm khách bằng ô tìm). Xóa lọc bỏ ngày và đưa `Lọc theo` về Ngày tạo, giữ tab, nút phụ, từ khóa; bấm Xóa lọc đưa focus về Bộ lọc. Từ ngày sau Đến ngày: báo lỗi, không gọi API, ẩn số. Ô tìm không bị viết đè khi đang gõ.
- Đổi tab giữ từ khóa, loại/khoảng ngày, khách, size; bỏ nút phụ, `sort` và trang. Chi tiết đơn dùng `tab` nên danh sách dùng `nhom`. Link cũ không có `nhom`: `keepWarning` → Đang keep, rồi `status` → nhóm chứa nó (DRAFT → Chờ xử lý, READY_TO_SHIP → Đang đóng gói); giá trị lạ (kể cả `UNSUCCESSFUL` đã bỏ từ V39) → Tất cả. Trang vượt quá số trang tự về trang cuối còn dữ liệu.
- `GET /orders`: `group` sai trả 400, trống là `ALL`, AND với `status`/`keepWarning`; hỗ trợ `sort` (`created_desc`/`created_asc`/`completed_desc`/`completed_asc`, giá trị lạ trả 400) và `createdFrom/To` hoặc `completedFrom/To` (gửi lẫn cả hai hoặc sai định dạng/ngược ngày trả 400); trả `completedAt`, `cancelledAt`. `GET /orders/stats` kiểm mọi tham số (gồm `sort`) nhưng không áp dụng `group`/`status`/`keepWarning`/`sort`/trang; có đủ 6 nhãn và ba mức hạn.
- Số và danh sách tải riêng: số lỗi thì ẩn số, danh sách vẫn dùng; đang tải giữ số cũ; đổi phiên xóa ngay.
- Desktop là chính; màn hẹp tab và nút phụ cuộn ngang bằng CSS.

Chọn khách ACTIVE bằng API customer hiện có, tìm cả năm username đã hỗ trợ.
Tạo nhanh mở CustomerForm, giữ logic trùng SĐT và nhận saved để chọn ngay;
không sao chép validation/customer API. Không tải hết khách về browser.
Lưu customer_id ổn định cùng snapshot mã/tên/SĐT khách và người nhận/địa chỉ.
Đồng bộ 2 chiều khách ↔ đơn mở theo [CUSTOMERS §6](CUSTOMERS.md#6-form-thêmsửa-và-chi-tiết) và [ORDER_BILL](ORDER_BILL.md#tab-xuất-bill).
Khách có nhiều KEEPING: hiển thị danh sách mã/hạn để chọn thêm hoặc tạo mới;
không unique constraint một keep/khách. Khách ARCHIVED vẫn có lịch sử và đơn
đang xử lý; không tự hủy đơn khi lưu trữ khách, không chọn cho đơn mới.
Khóa đổi customer_id sau khi đơn rời DRAFT hoặc đã có giao dịch tiền.

## 5–6. Sách trong đơn, cảnh báo trùng và chọn khách

Contract hiện hành ở [ORDER_ITEMS](ORDER_ITEMS.md).

## 7. Tiền, trọng lượng và validation

Backend tính; không tin tổng frontend, không dùng float cho tiền.
- subtotal = goodsTotal = SUM(unitPriceVnd × quantity); giá chốt từng dòng, tiền VND nguyên. Giảm giá đơn đã bỏ (V50, 09/12/2026).
- paidAmount = SUM(DEPOSIT, TRANSFER_IN) − SUM(REFUND, TRANSFER_OUT) của giao dịch hợp lệ ([ORDER_PAYMENTS](ORDER_PAYMENTS.md)).
- **Tiệm thu cả ship:** orderTotal = goodsTotal + shippingFee (phí thu khách nhập tay).
  balance = orderTotal − paidAmount; còn thu = max(0,balance), dư âm là tiền thừa.
  Chưa nhập phí ship thì tổng/còn thu là tạm tính, không coi phí chưa biết là0;
  finalize bắt nhập phí, cho0 nếu miễn ship. Không cộng ship hai lần vào COD.
- UNPAID khi paidAmount=0<orderTotal; PARTIALLY_PAID khi0<paidAmount<orderTotal;
  PAID khi bằng nhau (kể cả0/0); OVERPAID khi lớn hơn. Ship chưa biết thì trạng
  thái thanh toán tạm tính. Refund không vượt tiền nhận, không tự xóa khoản phải thu.
- itemWeight = unitWeightGrams × quantity; totalBookWeightGrams = SUM(itemWeight).
  Thiếu bất kỳ weight hiển thị “Chưa đủ dữ liệu”, không coi thiếu là0.
- Tab Xuất bill: cân kiện gram nguyên dương, gợi ý và bill gửi khách theo [ORDER_BILL](ORDER_BILL.md).
  Sau refresh do version thay đổi, admin kiểm lại cân/COD rồi lưu.
  Thay đổi weight sách gốc không sửa snapshot đã bàn giao.

Giới hạn: tối đa1000dòng/đơn; quantity1..999999/dòng; title≤300;
unitPrice≤999999999999; weight dương≤9007199254740991gram như catalogue.
Mọi tích/tổng tiền/gram phải≤9007199254740991, kiểm overflow trước lưu;
tiền ship/COD/khai giá cũng nguyên trong miền cho phép, không clamp.
Backend dùng checked arithmetic, UI không mất chính xác; giá0 được bản gốc cho phép.

## 8. Keep và gia hạn

Bắt đầu keep cần cọc thực nhận ≥ min(100.000đ, tiền sách) (02/12);
không yêu cầu thanh toán dự kiến, không bắt đủ tiền hàng để giữ.
OWNER có thể xác nhận thiếu cọc kèm lý do và số thiếu; audit cùng giữ tồn.
keepStartedAt do server ghi ở lần xác nhận KEEPING đầu tiên, không reset do thêm sách.
Múi giờ Asia/Ho_Chi_Minh; chuẩn hóa hạn thành mốc kết thúc **không bao gồm**:
bắt đầu16/11/2026 → giữ hết30/11 → keepUntil=01/12/2026 00:00+07.
Tính bằng ngày địa phương +14 ngày rồi đầu ngày kế tiếp, không cộng336giờ.
UI hiển thị hạn30/11; lưu TIMESTAMPTZ, API ISO8601 có offset/UTC.
Quá hạn nếu now≥keepUntil; đến hạn nếu hôm nay là ngày giữ cuối và chưa quá;
sắp hạn nếu còn1..3ngày lịch; chỉ áp dụng đơn KEEPING. Backend/Clock là nguồn giờ.
Gia hạn nhập hạn mới>hạn cũ, lý do bắt buộc; giữ lịch sử cũ/mới, actor/time,
extensionCount. User chốt tổng keep kể cả gia hạn tối đa **30ngày từ đầu**,
đã gồm14ngày ban đầu; không tính tháng lịch hoặc cộng30ngày sau hạn cũ.
Giữ cách tính ngày lịch ở trên: hạn cuối không vượt ngày bắt đầu+30ngày,
cuối ngày đó; bắt đầu16/11 → tối đa hết16/12. Reopen khi keep còn hạn không reset trần.
Không tự gia hạn/cancel/release theo timer, kể cả đã vượt trần.
Kết thúc keep mở Chốt giao, kiểm lại dữ liệu rồi READY; không nhả reservation.

## 9. Keep trừ tồn ngay và tích hợp tồn gộp

**User chốt 17/12/2026 (thay 16/11):** thêm sách website vào đơn Nháp là trừ tồn kho ngay. S = SUM(book_variant.stock)
là lượng còn bán được; availableStock = S. Reservation chỉ theo dõi lượng đã
trừ đang thuộc đơn nào, phục vụ hoàn tồn/handoff; không lấy S trừ reservation nữa.
CATALOG theo book_copy_id và quantity gộp các dòng, không lưu variant allocation.
Tồn vật lý tại tiệm còn gồm phần đã keep; S chỉ là lượng còn bán được.
DRAFT có thể có mã **Thiếu tồn** (đơn cũ, khôi phục): không giữ cuốn nào của mã đó, xem [ORDER_ITEMS §1](ORDER_ITEMS.md).

| Thao tác | Tồn bán được và kết quả |
|---|---|
| DRAFT → KEEPING hoặc READY | Không trừ lần hai; trừ nốt mã Thiếu tồn, thiếu một sách rollback tất cả |
| DRAFT/KEEPING thêm/tăng quantity | Trừ S phần tăng, tăng reservation; thiếu tồn rollback |
| DRAFT/KEEPING giảm/xóa item; đơn Nháp vào Thùng rác | Cộng S phần bỏ, giảm/đóng reservation đúng một lần |
| KEEPING → READY | Giữ reservation hiện có, không giữ lần hai |
| Cancel trước ship | Reservation RELEASED, cộng S phần đã trừ chưa hoàn đúng một lần |
| READY → COMPLETED | Reservation CONSUMED; S không đổi vì đã trừ lúc thêm vào đơn |
| Mở lại từ Hoàn tất | CONSUMED → ACTIVE; về KEEPING, giữ nguyên S |
| Hoàn đơn từ Hoàn tất | Chủ xác nhận hàng thực nhập và cộng tồn CATALOG đúng một lần; không tự hoàn tiền |
| Retry ship/cancel/return | Không trừ/nhả tồn thêm |

Khóa order rồi book_copy theo id tăng dần và các dòng/reservation liên quan;
kiểm version và S sau khóa. Mọi đường ghi tồn, kể cả BookCommandService và
legacy variants API, phải cùng quy ước khóa/version; không chỉ khóa ở OrderService.
Sửa tồn tay là sửa số còn bán S, không gồm sách đã giữ cho đơn Nháp/keep; metadata-only không mang
tồn cũ ghi đè sau keep/hoàn tồn. Tăng version book khi reservation/tồn thay đổi để
editor cũ nhận409. Không gọi lại command sửa sách buộc ảnh/weight/publish chỉ
để trừ tồn của sáchẨn; dùng thao tác tồn hẹp cùng transaction và audit.

Availability giữ AVAILABLE khi S>0, ngược lại SOLD (UI “Hết hàng”);
không thêm trạng thái public Đang giữ, không tính reservation thêm lần nữa.
Phải đồng bộ admin mapper, public list/detail/lookup/wishlist/Home/collection/
Flash Sale và cache invalidation sau commit; không chỉ đổi một DTO.
Ẩn listing không nhả tồn đơn. Chặn trash khi còn reservation ACTIVE; các FK
order phải bảo vệ lịch sử khỏi hard purge, không CASCADE xóa item/đơn/thanh toán.
Xóa đơn chỉ theo điều kiện ở [Thùng rác](TRASH.md) (25/11). Hoàn tồn phải
giữ giới hạn mỗi dòng legacy; nếu không đủ sức chứa thì rollback và báo lỗi,
không clamp hoặc âm thầm bỏ lượng hoàn. Plan phải kiểm case tăng tồn tay rồi hủy.

## 10. Giao dịch tiền, retry và hủy đơn

Nhận cọc/Hoàn tiền, ảnh bill bắt buộc và COD theo [ORDER_PAYMENTS](ORDER_PAYMENTS.md) (26/11).
Không ghi giao dịch cho COD. Không sửa/xóa trực tiếp giao dịch đã xác nhận.
Điều chỉnh sai bằng VOID có lý do/actor/time, giữ bản gốc; tổng bỏ giao dịch VOID,
kiểm lại tổng refund không vượt nhận hợp lệ; VOID không phải hoàn tiền thực tế.

Mọi mutation order gửi version; khóa order và tăng version một lần/command.
Stale trả409 `version_conflict` + currentVersion, giữ form, không auto retry/merge.
Create/payment/ship/cancel và các mutation khác dùng requestId UUID bền qua
retry: unique scope actor/operation/requestId, fingerprint payload/order/version.
Replay cùng request trả cùng kết quả, không tăng version/tạo tiền/xuất kho lại;
khác payload trả409 `idempotency_conflict`; kiểm auth hiện tại trước replay.
Receipt cùng transaction với item/reservation/payment/audit; lỗi rollback hết.
Không coi disable nút hoặc optimistic locking đủ ngăn payment lặp.

Hủy trước gửi lưu lý do/actor/time và hoàn phần tồn đang giữ đúng một lần.
Hoàn đơn chỉ nhập lại tồn khi chủ xác nhận hàng thực nhận; không
tự cộng khi đơn bị trả. MANUAL không cập nhật kho web; không cộng phần đã nhập.
**User chốt:** chỉ ghi REFUND khi admin xác nhận hoàn thực tế, nhập số tiền và
ảnh bill. Không tự hoàn hết, tự giữ cọc hoặc coi đổi trạng thái là hoàn tiền.
Tiền cần hoàn/giữ lại do chủ quyết định thủ công theo từng trường hợp, lưu lý do;
đơn hủy/hoàn vẫn xem tiền còn giữ, chỉ REFUND/điều chỉnh hợp lệ, không nhận tiền mới.

## 11. Chốt giao, J&T và snapshot

Người nhận mặc định từ customer, sửa riêng cho đơn. Validate tên≤150 không
trắng, SĐT theo CustomerValidation hiện hành (+84→0), địa chỉ≤500 không trắng.
Không ghi đè hồ sơ customer khi sửa địa chỉ giao. Không bắt có SĐT lúc DRAFT.

Finalize lần đầu: ≥1item, giá/quantity/weight hợp lệ, đủ reservation (DRAFT trừ nốt mã Thiếu tồn,
KEEPING tái dùng), parcelWeight>0 hết needsReview, đủ người nhận và shipping.
Backend tính/chốt declaredValue=goodsTotal; không gồm phí ship, không trừ cọc.
Mode RECIPIENT cho nhập COD; MONTHLY lưu COD0, kiểm đã thu đủ bill lúc lưu và bàn giao.
Mode nullable cho bill cũ, ghi riêng trên order và snapshot V37; không suy ra từ mã trả cước.

Hãng (V40, owner 27/11): `shipping_provider` JNT (mặc định, "J&T" cũ đổi thành JNT) | SPX |
PICKUP; snapshot ghi hãng. PICKUP chốt chỉ cần tên + SĐT, phí/COD 0, không cân/mode; bàn
giao cần đã nhận đủ, không mã vận đơn. Bàn giao/sửa mã đổi được JNT↔SPX, không sang/từ
PICKUP. Mã vận đơn bỏ khoảng trắng, in hoa, 8–30 chữ/số, không trùng đơn khác (mã cũ giữ).
Cấu hình theo bản user cung cấp: J&T Express, EXPRESS, sản phẩm Sách,
HÀNG HÓA, không gửi tại bưu cục, parcelCount1, không dùng dài/rộng/cao.
shippingPaymentType: CC_CASH (người nhận), PP_CASH (người gửi), PP_PM (cuối tháng);
tách khỏi tiền khách trả tiệm. User chốt17/11: bill khách gồm tiền hàng+ship,
tiệm trả J&T từng đơn; mặc định PP_CASH, thay CC_CASH trong bản gốc.
**User chốt 29/11** (thay 17/11): shippingFee = Ship khách chịu, tự gợi ý theo chính sách, vẫn sửa;
nullable ở draft/keep, phải có khi chốt (0 nếu miễn). COD nguyên≥0 gợi ý, admin được sửa;
J&T tính phí và COD theo [ORDER_BILL](ORDER_BILL.md#phí-jt-ship-khách-chịu-và-cod-nhập-jt), còn lại max(0, bill − đã nhận).
Đổi hàng/phí ship/tiền nhận hoặc hoàn → COD needsReview;
không tự sửa COD. Finalize phải xác nhận COD theo version đang đọc.
Sau READY có giao dịch làm đổi số dư: chặn ship đến khi review COD
qua command shipping; không tự reopen/chỉnh declaredValue vì nhận thêm cọc.
READY nhập trackingCode do chủ nhập và xác nhận bàn giao → COMPLETED, lưu
actor/time và consume reservation cùng transaction; không đợi giao thành công
hoặc nhận đủ tiền. Bắt mã vận đơn trước bàn giao; sửa mã có lý do/audit.
Hoàn đơn (26/11) từ COMPLETED: xác nhận số lượng CATALOG thực nhập lại (0..quantity từng
dòng), lưu phần không nhập/lý do, lần giao cuối HANDED_OVER → FAILED, đóng CANCELLED và ghi
hoàn tồn một lần; refund riêng. Không còn gửi lại; lần giao cũ giữ nguyên; đơn gửi lại cũ còn Đang đóng gói cũng Hoàn đơn được (23/12).
Snapshot mỗi lần giao giữ fee/COD/weight/tracking tại lần đó.

Sau MVP mới xuất .xlsx theo file mẫu J&T gốc: STT, người nhận/SĐT/địa chỉ,
mã đơn, EXPRESS, không gửi bưu cục, paymentType, Sách/HÀNG HÓA, gram/1000
thành số Excel kg, ba kích thước trống, số kiện1, COD và declaredValue;
giao một phần trống. Có lịch sử lô/cảnh báo xuất trùng; xuất không đổi trạng thái đơn.
Chưa có template gốc để kiểm mapping/mã dịch vụ/kích thước trống; phải kiểm khi export.

## 12. Schema hiện hành

| Bảng mới | Trường/constraint chính |
|---|---|
| orders | BIGINT id; order_code UNIQUE DH-000001 theo identity/sequence, không MAX+1; customer_id FK; customer_code/name/phone_snapshot; status/fulfillment_type CHECK; version≥0; actor/time |
| orders — keep | keep_started_at/keep_until TIMESTAMPTZ; keep_extension_count; required_deposit_vnd; deposit_override_reason/actor/time; không unique keep/customer |
| orders — giao | recipient_name/phone/shipping_address; shipping_provider/service/payment_type; shipping_fee nullable trước chốt; parcel_weight_grams/overridden/needs_review; parcel_count=1; cod_amount/cod_needs_review; declared_value; tracking_code hiện tại; completed/failed/cancelled actor/time/reason |
| order_items | id/order_id; source_type; book_copy_id/listing_id nullable theo source; book_code/title_snapshot; unit_price_vnd NOT NULL≥0; quantity>0; unit_weight_grams nullable khi draft; manual_match_evidence (manual_match_override_reason chỉ còn dữ liệu cũ, không đọc/ghi từ 10/12); created_by/added_at; checked_at/checked_by (V51); không unique(order,book) |
| order_reservation | id/order_id/book_copy_id; quantity>0 khi ACTIVE, RELEASED cho0; state ACTIVE/RELEASED/CONSUMED; timestamps; returned_quantity/restocked_quantity; UNIQUE(order_id,book_copy_id), không nhập lại quá phần đã trừ |
| order_shipments | id/order_id/attempt_no UNIQUE; state PLANNED/HANDED_OVER/FAILED/ABORTED; snapshot người nhận, fee/COD/weight/provider/service/payment_type/tracking; actor/time/reason; một lần giao hiện hành, một kiện/lần |
| order_returns | order_id/item_id/quantity_received/quantity_restocked/reason/actor/time/request_id; giữ xác nhận thực nhập và chống nhập trùng, MANUAL không restock web |
| order_payments | id/order_id; transaction_type DEPOSIT/REFUND/TRANSFER_IN/TRANSFER_OUT (V53, kèm transfer_id, transfer_order_code); amount>0; occurred_at/note; actor/time; void metadata và lý do bắt buộc; proof_key/mime/bytes/sha256 (V39) |
| order_mutation_receipt | request_id/actor/operation/order_id/fingerprint/kết quả tối thiểu; unique scope; không log raw payload hoặc trả dữ liệu trước auth |
| order_action_notes | reason riêng tư, order/version/requestId/operation/actor/time; snapshot item/mã/tên/số lượng bỏ khi xóa/giảm KEEPING; audit chỉ giữ ref |

orders không còn discount_amount (V50); tổng hàng/weight/paid/paymentStatus tính backend,
không phải field client được sửa. Finalize lưu snapshot declaredValue/parcel.
Keep extension và thay đổi giá/quantity/weight/shipping cần audit đủ before/after
có cấu trúc; không chỉ đếm extensionCount. S≥0 và hoàn/trừ đúng lượng kiểm dưới
khóa trong transaction, không giả định constraint liên bảng sẵn có. Index status/created,
customer/created, keepUntil và reservation book/state; tiền/order và audit target.

## 13. API, quyền, audit và bảo mật

Base **/api/v1/admin/orders**; DTO camelCase, BIGINT ID JSON string,
Page={items,page,size,totalElements,totalPages}, không trả entity trực tiếp.

| Method/path tương đối | Contract |
|---|---|
| GET rỗng, /stats, /{id} | Danh sách/thống kê/detail; stats không bị giới hạn page |
| GET /catalog, /catalog-match | Tìm chọn CATALOG/tương tự MANUAL, không dùng API public |
| POST rỗng | customerId/requestId →201 DRAFT, mã server |
| PUT /{id} | Field whitelist của trạng thái chỉnh được + version/requestId |
| POST /{id}/items | CATALOG refs hoặc MANUAL fields, giá cụ thể + version/requestId |
| PATCH /{id}/items/{itemId} | quantity/giá/weight + version/requestId; giảm quantity khi KEEPING phải có reason |
| PUT /{id}/items/{itemId}/check | `{version, checked}` → 204; lưu người/giờ, không tăng version; 409 khi version cũ hoặc đơn đã bàn giao/hủy |
| DELETE /{id}/items/{itemId} | JSON {version,requestId,reason}; KEEPING bắt reason không trắng, tối đa1000; UI confirm |
| POST /{id}/corrections | Chỉ COMPLETED: `{version,requestId,reason≤300,changes[{op ADD/UPDATE/REMOVE,itemId,line}]}`; tồn/reservation theo chênh lệch, một note `ORDER_CORRECTED`. `POST /{id}/split` (DRAFT/KEEPING) tách sang đơn mới hoặc đơn đã có: [ORDER_ITEMS §9](ORDER_ITEMS.md#9-tìm-sách-và-tách-đơn-owner-duyệt-16122026) |
| GET /sales-export?from&to | OWNER; .xlsx sách đã bán theo ngày bán, tối đa 366 ngày, 400 field `range`, no-store; xem [ORDER_ITEMS §6](ORDER_ITEMS.md) |
| POST /{id}/payments (multipart), /payments/{paymentId}/void; GET /payments/{paymentId}/proof | Nhận cọc/hoàn tiền kèm ảnh, VOID có lý do, đọc ảnh chỉ OWNER |
| POST /{id}/keep, /extend-keep | Kiểm cọc/reserve hoặc gia hạn có lý do |
| PATCH /{id}/bill, /{id}/shipping | Lưu nháp bill giữ DRAFT/KEEPING, hoặc cập nhật bill READY_TO_SHIP / mã vận đơn |
| POST /{id}/finalize, /reopen | Chốt Đang đóng gói hoặc mở sửa có audit (reopen: READY chưa gửi hoặc Hoàn tất còn ở tiệm), không PATCH status |
| POST /{id}/ship, /cancel | Bàn giao chuyển COMPLETED hoặc hủy trước gửi; version/requestId |
| POST /{id}/return | Hoàn đơn từ COMPLETED, nhập tồn thực nhận; version/requestId/lý do. `/fail`, `/resend`, `/abort-resend` đã gỡ 26/11 |

Customer search/create dùng `/api/v1/admin/customers`, không nhân đôi endpoint.
Customer history dùng list với customerId; tổng aggregate không N+1, loại nháp/hủy/thất bại.
400 validation/query;401 anonymous;403 quyền/CSRF;404 không tồn tại/khác order;
409 version/transition/stock/manual-match/idempotency; lỗi `{error,fieldErrors?,
currentVersion?}` theo convention, không lộ SQL/stack. Item/payment id phải thuộc đơn.

**User chốt tạm thời chỉ admin:** ánh xạ OWNER hiện có, STAFF không xem/tìm/ghi
đơn hoặc truy cập stats/catalog-match/history qua API order; anonymous401,
STAFF403 kể cả GET. Không tạo role ADMIN mới. UI/sidebar/route cũng bảo vệ;
không mở số liệu đơn qua hồ sơ customer cho STAFF. Quyền kiểm ở API/service.
Audit actor server, order/version/requestId/action, item/payment refs và số tiền/
giá/weight/trạng thái/hạn cũ-mới; thay địa chỉ chỉ ghi field changed, không copy PII.
Cần mở rộng audit có scope hoặc writer hẹp; allowlist hiện tại bỏ mất field order.
Lý do/ghi chú có thể chứa PII: giữ riêng trong dữ liệu admin có quyền, audit chỉ ref.
Audit fail rollback; invalidate public cache khi tồn khả dụng đổi sau commit.
Session/cookie/CSRF/no-store hiện hành; SQL parameterized/sort allowlist,
text thuần không innerHTML. Không PII trong log/analytics/public SSR/TransferState/cache.

## 14. UI, nghiệm thu và rollout

Admin desktop-first theo form/table/custom dropdown hiện có; tablet/mobile không
tràn khung. Loading/error/empty, keyboard/focus, dirty guard và double-submit.
Giữ form khi lỗi; stale response không đè mới. Xác nhận xóa/hủy/ship/ngoại lệ,
không tải hết sách/khách. Hiển thị giá bán cụ thể/quantity/gram rõ từng dòng.
Trang chi tiết đơn có hai tab Chi tiết đơn | Xuất bill, bố cục theo [ORDER_BILL](ORDER_BILL.md).
Mở lại đơn phải xuất bill mới. Nhận cọc/Hoàn tiền qua popup riêng có ảnh bill, giữ
draft bill khi ghi chuyển khoản. Lưu bill chốt READY và ở lại tab Xuất bill; khi bàn
giao mới bắt mã vận đơn và hoàn tất.

AC gốc01–20 được giữ qua nhóm kiểm tra sau và bổ sung các case tích hợp:
- 01–04: chọn/tạo khách, CATALOG/MANUAL, duplicate confirm FE/BE; hai dòng
  cùng mã khác giá giữ độc lập; giá catalogue sửa sau không đổi giá đơn.
- 05–07: tổng gram đúng, thiếu weight không thành0, override không bị đè,
  sửa quantity/weight buộc review; giá riêng không gây review cân sai.
- 08–09: keep qua ranh ngày/tháng, hạn+14ngày lịch, thêm sách không gia hạn,
  gia hạn không vượt ngày bắt đầu+30ngày; thiếu cọc chỉ OWNER ngoại lệ có lý do;
  quá hạn không tự nhả tồn, reopen chỉ tính hạn mới khi hạn cũ đã qua.
- 10/14/15: nhiều lần cọc/payment/refund, discount/overpaid/0đ, COD review,
  tổng phải thu gồm ship, khai giá không gồm ship; hoàn chỉ khi xác nhận thực tế;
  retry/time-out không ghi tiền hai lần.
- 11/12: hai đơn giành tồn1 chỉ một thành công; nhiều dòng cùng MM cộng đủ;
  thêm vào Nháp trừ ngay, keep/ship không trừ nữa, hủy hoàn đúng lượng đã trừ; mọi retry không
  trừ/nhả lặp; hủy còn tiền chưa coi đã hoàn; test hoàn tồn vượt sức chứa legacy.
- 13/16/17: finalize DRAFT reserve đủ hoặc rollback tất cả, người nhận/kiện/
  COD hợp lệ; J&T defaults đúng cấu hình nội bộ; snapshot không đổi theo gốc.
- 18/19: version409, command replay/different payload, OWNER/STAFF/anonymous,
  CSRF, cross-order id, audit rollback, no PII public/cache/log.
- 20: race edit stock↔reserve/ship, metadata editor cũ, trash/purge có FK,
  giữ legacy variant UUID/tên/thứ tự; public/Home/sale/wishlist/SEO/cache nhất quán.
- Bổ sung16/11, sửa 26/11: bàn giao→COMPLETED dù tiền chưa đủ; Hoàn đơn nhập thực tế, retry
  không nhập trùng, không tự hoàn tiền; reopen trước gửi về KEEPING giữ tồn.

DoD: PostgreSQL integration thật cho transaction/concurrency/migration/RBAC,
frontend test tính tiền/weight/review/errors/permissions; build SSR/Workers;
browser OWNER tạo nhanh/dirty/keep/cancel/ship/retry; STAFF bị chặn cả xem;
hồi quy sách/khách theo quyền hiện có.
Dùng dữ liệu synthetic, không test mutation trên khách/đơn thật. Ghi bằng chứng
vào ORDER_VERIFICATION/DEV_LOG, snapshot PROGRESS; local QA không thay gate live.
Trước rollout xác minh Flyway thực tế, backup DB/media/offhost và restore,
schema additive/backend trước FE tương thích; không đánh đồng local với live.
Rollback không drop đơn/receipt/payment hoặc xóa giao dịch phát sinh; user merge
main/deploy theo workflow. Schema additive/backend trước FE; không tự migrate live.

## 15. Quyết định đã duyệt17/11

Đã chốt16/11: giá cụ thể từng cuốn, trừ tồn từ đơn Nháp (17/12/2026), chỉ admin, tiệm thu cả
ship nhập tay; hoàn tiền chỉ xác nhận khi thực hoàn; bàn giao→Hoàn tất và nhập
mã vận đơn; đơn hoàn về dùng Hoàn đơn (26/11, bỏ gửi lại).

Chốt17/11: bill gồm hàng+ship; tiệm trả J&T từng đơn, mặc định PP_CASH.
Owner duyệt spec17/11: VOID nhập sai, bắt mã vận đơn trước bàn giao và mặc định
phụ mục4–7/13 (sáchẨn/Thùng rác, weight trước keep, khóa đổi khách, stats theo
filter, giới hạn, đếm đơn mua bỏ nháp/hủy/không thành công) trở thành contract.

Chốt 26/11: Nhận cọc/Hoàn tiền bắt buộc ảnh bill, không ghi COD ([ORDER_PAYMENTS](ORDER_PAYMENTS.md));
bỏ UNSUCCESSFUL/gửi lại; "Chờ giao" đổi thành "Đang đóng gói"; danh sách sáu tab, chín cột (mục 4.1).
