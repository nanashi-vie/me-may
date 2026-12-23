# Kiểm chứng sách trong đơn, card Sách bán và nhập Excel

Tách từ [ORDER_VERIFICATION](ORDER_VERIFICATION.md) ngày 11/12/2026. Contract: [ORDER_ITEMS](../product/ORDER_ITEMS.md).

## Sửa sách trong đơn đã Hoàn tất — 14–15/12/2026

`ORDER-CORRECT-01`, contract ở [ORDER_ITEMS §1.1](../product/ORDER_ITEMS.md#11-sửa-sách-trong-đơn-đã-hoàn-tất-owner-duyệt-14122026-thay-bản-1112).

- Tự động: `OrderCorrectionTest` 17 test (bớt/thêm/đổi sách, cùng mã MM bỏ rồi thêm, gửi lại cùng request, Thùng rác,
  Hoàn đơn và Mở lại sau khi sửa, tăng tồn nhanh, các lỗi); backend 825 test (0 lỗi, 3 bỏ qua); frontend 114 file / 1084
  test; `ng build` đạt với 2 cảnh báo SCSS có sẵn.
- Trình duyệt local (backend `:18080`, frontend `:4215`, OWNER local, đơn thử DH-000016 gửi J&T): menu 3 chấm có Sửa sách
  trong đơn; chế độ sửa ẩn Hoàn đơn/menu/Nhận cọc; bỏ một dòng (gạch ngang, Hoàn tác), thêm MM-000012 đang hết tồn với tăng
  tồn nhanh; hộp tóm tắt đúng (Bỏ, Thêm, tồn −1, 180.000đ → 155.000đ, Còn thu); lưu → một ghi chú `ORDER_CORRECTED`,
  ngày hoàn tất và mã vận đơn giữ nguyên, tồn MM-000012 về 0. Ở 390 px banner và bảng dùng được (bảng cuộn ngang như cũ).
- Review độc lập toàn branch: không lỗi nghiêm trọng; sửa 2 lỗi bằng test đỏ → xanh (tải lại sau xung đột còn giữ dòng nháp
  cũ nên có thể ghi đè lần sửa của tab khác; chế độ sửa mang sang đơn khác). Để sau: xem DEV_LOG.
- Truy vấn đếm reservation lệch ở ROLLOUT_CHECKS chạy được trên `me_may_dev`: 0 đơn.
- Chưa chạy: Excel thật, production. Dữ liệu thử để lại ở local: DH-000016 đã bỏ dòng "Sách thử mở lại" và có thêm MM-000012.

## Xuất Excel và Nhập lại đơn theo mã DH — 10/12/2026

`ORDER-IMPORT-DH-01`, contract ở [ORDER_ITEMS](../product/ORDER_ITEMS.md) §6, thay phần nhập đối chiếu 08/12
(`ORDER-RECONCILE-01`, bằng chứng cũ xem DEV_LOG).

- Tự động: backend 766 test (0 lỗi, 3 bỏ qua vì cần dịch vụ thật), frontend 103 file / 977 test, `ng build` đạt.
- API local (`me_may_dev`, backend `:18090`, OWNER, dữ liệu giả): xuất file, sửa Ngày bán hai dòng (một dòng thêm
  giá), xóa một dòng, đổi tên gần giống, thêm dòng sai mã DH → đúng 2 sửa, 1 thêm cần tích, 2 cuốn chỉ có trên web, 1 dòng
  bỏ qua; xác nhận có tích xóa một cuốn → đơn đúng; kiểm tra lại cùng file không còn sửa nào.
- File 65 ngày của chủ đọc được hết trên local: 246 dòng đều bị bỏ qua đúng lý do vì đơn thật không có ở local; các đơn
  local trùng mã nhưng khác khách bị chặn.
- Giao diện 1280 và 375 px, dùng phản hồi đã lưu từ backend thật ở bước trên, không đăng nhập thật trong trình duyệt: đủ
  trước → sau, tích, đếm, hỏi trước khi xóa, màn kết quả; sửa chữ "Xóa" đè tên sách ở 375 px.
- Review độc lập toàn branch: không có lỗi nghiêm trọng; sửa 6 lỗi đều bằng test đỏ → xanh (sách của dòng sai Mã đơn bị mời
  xóa; tích ≥ 49 ô bị máy chủ từ chối; bấm đúp bỏ qua câu hỏi xóa; dòng toàn công thức hỏng biến mất; Mã dòng lặp ghi đè
  sách cũ; thêm theo mã MM không báo khi tên khác). Phần để sau ghi ở DEV_LOG.
- **Chưa chạy (release gate):** mở, lưu bằng Excel thật rồi nhập; luồng liền mạch trên trình duyệt có đăng nhập; 65 sửa /
  24 đơn trên production (mục 4 rollout).

## Sách bán trong ngày và V50 — 09/12/2026

- Backend `clean verify` (`me_may_test`, Flyway V50): 700 test, 0 lỗi, 3 skip live media. Mới: `OrderSalesSummaryApiTest` (4 trạng thái, bỏ hủy/hoàn/thùng rác, keep hai ngày, thiếu gram, 23:30/00:30 VN, 400, STAFF 403), `OrderListApiTest` lọc/sắp `sold_*`, `OrderMigrationTest` V50 xóa cột và dừng khi còn giảm giá.
- Frontend: 104 file / 956 test, `build` đạt (cảnh báo budget có sẵn). Review độc lập: 1 Important (tiêu đề card lệch số khi tải chậm/lỗi) đã sửa bằng test đỏ→xanh.
- Local 09/12 (owner đồng ý áp V50 lên `me_may_dev`: 11 đơn, 0 đơn có giảm giá → Flyway v50 đạt): card ngày 27/11 = 9 cuốn / 5 đơn / 583.000đ / 2,4 kg, ngày 02/12 = 3 / 2 / 180.000đ / 700 g, khớp tổng tự cộng từ từng dòng chi tiết đơn (bỏ đơn hủy); desktop 1440 và 375 px không tràn trang (card cuộn ngang trong dải); menu, Bộ lọc, tiêu đề cột đúng. **Chưa** đối chiếu bằng file Xuất Excel (tải file từ script trong trang lỗi `Failed to fetch`).

## Sửa nhập sai trên đơn Khách tự lấy — 11/12/2026

- Backend 772 test (3 bỏ qua), frontend 984 test, build đạt. Trình duyệt local: DH-000015 (mẫu) sửa giá sau Hoàn tất, Còn thu và ghi chú đúng; dòng đối chiếu cam, bill xanh lá. Chưa kiểm production.

## Lô hàng, tăng tồn nhanh, gợi ý tên sách (V52) — 11/12/2026

`ORDER-LOT-STOCK-01`, contract ở [ORDER_ITEMS](../product/ORDER_ITEMS.md) §4, §4.2, §6, §7, §8.

- Tự động: backend 810 test (0 lỗi, 3 bỏ qua vì cần dịch vụ thật); frontend 105 file / 1032 test; `ng build` đạt (2 cảnh báo
  budget SCSS có sẵn). Test mới chạy đỏ trước, trừ `order-values.spec.ts` (viết cùng lúc với code).
- Trình duyệt local (`me_may_dev` đã lên V52, OWNER thử, dữ liệu giả), 1440 và 390 px:
  - 3 card có 5 lô và "Chưa có lô", các dòng cộng đúng số lớn; "Lô A" và "LÔ  a" gộp một; mở thêm ở cả 3 card; lô bên phải ở
    1440, bên dưới ở 390, không tràn trang.
  - Bấm lô trên card, chọn lô và Chưa có lô trong Bộ lọc, đổi tab, bỏ lọc; lô không kèm ngày ghi "tất cả các ngày".
  - Tăng tồn ở đơn Nháp: cùng yêu cầu gửi hai lần chỉ tăng một; tồn đổi giữa chừng báo lại, giữ giá, gram, lô đang nhập, rồi
    xác nhận số mới thì lưu được.
  - Gợi ý tên: gõ không dấu, Escape chỉ đóng danh sách, mũi tên + Enter chọn; giá và lô không đổi.
- File Excel qua API local: file không sửa ra 0 thay đổi; sửa lô một sách website ra đúng 1 thay đổi, cả với tên cột `Lô` cũ.
- Review độc lập toàn branch, sửa 3 lỗi: hai tab ở đơn Đang keep tăng tồn hai lần cho một cuốn (test đỏ → xanh, gọi lại API local
  nhận 409); khối lượng từng lô làm tròn nên cộng không khớp (test đỏ → xanh); số tiền lớn đè tên lô ở card hẹp (sửa CSS, đo trên
  trình duyệt với 8–10 chữ số ở card 345–460 px: luôn cách ≥ 18 px, số bên phải không tràn). Phần để sau ghi ở DEV_LOG.
- **Chưa kiểm:** mở và lưu bằng Excel thật; bấm nút tăng tồn trên giao diện ở đơn Đang keep (đã kiểm qua API local và test); production.
- Dữ liệu thử còn ở local: đơn DH-000019, một dòng trong DH-000017 và DH-000018, MM-000011 còn bán 0 → 2, MM-000010 đang giữ 1 → 2.

## Tìm sách và tách đơn (V53) — 16/12/2026

`ORDER-SPLIT-01`, contract ở [ORDER_ITEMS](../product/ORDER_ITEMS.md) §9.

- Tự động: backend 862 test (0 lỗi, 3 bỏ qua vì cần dịch vụ thật), frontend 117 file / 1157 test, build đạt (2 cảnh báo budget có sẵn).
- Trình duyệt local (Chrome, OWNER thử, dữ liệu giả, `me_may_dev` đã lên V53): tìm "dan kien" ra 1/4 dòng và giữ dòng đã tích; tách 1/2 cuốn
  website và một sách ngoài: tồn còn bán không đổi, 1.200.000đ chia 600.000/600.000đ, cùng hạn keep, link hai chiều; vô hiệu ở đơn mới
  trả đủ tiền về đơn cũ; hủy từng đơn trả đúng tồn của đơn đó; chọn hết sách thì nút Tách khóa; mất phản hồi rồi gửi lại thành công; 375 px không tràn trang.
- Lỗi thấy trên trình duyệt, đã sửa: cột "Đơn mới" trong hộp bị che; Esc hai lần khi đang lưu làm mất hộp và không mở lại được.
- Review độc lập toàn branch: không có lỗi tiền, tồn hay đơn trùng; góp ý đã sửa và phần để sau ghi ở DEV_LOG.
- **Chưa kiểm:** production; Safari/Firefox; trình duyệt với đơn Nháp, đơn quá hạn và khách lưu trữ (có test backend).
- Dữ liệu thử còn ở local: DH-000020 tới DH-000024, đều Đã hủy, không còn giữ tiền; tồn MM-000011 về như cũ.

## Đơn Nháp trừ tồn ngay (V54) — 17/12/2026

`ORDER-DRAFT-HOLD-01`, contract ở [ORDER_ITEMS](../product/ORDER_ITEMS.md) §1, [spec](../specs/ORDER_DRAFT_HOLD.md).

- Tự động: backend `verify` 872 test (0 lỗi, 3 bỏ qua), frontend 1160 test, build đạt (2 cảnh báo budget có sẵn).
- V54 trên `me_may_dev`: MM-000011 còn 2, đơn 17 cần 1 và đơn 19 cần 2 → đơn 17 giữ 1, đơn 19 Thiếu tồn, còn bán 1.
- API local (OWNER thử): đơn A thêm cuốn cuối → web SOLD; đơn B thêm cùng cuốn 409; đơn B và đơn 19 (đang thiếu) vẫn thêm được sách ngoài; đơn 19
  keep 409; A vào Thùng rác/khôi phục trả rồi trừ lại 1; keep không trừ thêm; hủy trả đủ.
- Trình duyệt local: nhãn Thiếu tồn ở 800 px và 375 px, không tràn trang; nút "Bắt đầu keep".
- **Chưa kiểm:** production; bấm tách đơn và Tăng tồn nhanh của đơn Nháp trên giao diện (có test backend); Safari/Firefox.
- Dữ liệu thử còn ở local: DH-000025, DH-000026 đã hủy, không giữ tồn.

## Bắt buộc lô, lỗi bộ gõ, ảnh nhẹ — 17/12/2026

`ORDER-LOT-REQUIRED-01`, contract ở [ORDER_ITEMS](../product/ORDER_ITEMS.md) §4.

- Tự động: backend `verify` 868 test (0 lỗi, 3 bỏ qua), frontend 1171 test, build đạt (2 cảnh báo budget có sẵn).
- Tái hiện trước khi sửa (Chrome, bộ gõ giả lập): xóa lô điền sẵn, gõ "sunhi" rồi Enter khi chữ còn gạch chân → gửi `lotLabel: null`.
- Sau khi sửa, trên PostgreSQL tạm riêng (đã xóa): cùng thao tác lưu đúng "sunhi"; trống lô thì nút Thêm khóa; 13 ảnh tìm sách đều
  WebP, tổng 351 kB; trang chi tiết sách chưa cuộn chỉ kệ đầu có ảnh, kệ hai tải khi cuộn tới gần; ảnh bill PNG lưu thành JPEG.
- WebKit: kệ, ảnh, nén bill và lưu lô bằng nút đạt; Enter trong ô lô không gửi form khi thử bằng WebKit, chưa tìm nguyên nhân.
- **Chưa kiểm:** production; bộ gõ tiếng Việt thật; sửa dòng cũ trống lô và Nhập lại Excel qua giao diện (có test tự động).

## Tách sách sang đơn đã có — 23/12/2026

`ORDER-SPLIT-02`, contract ở [ORDER_ITEMS](../product/ORDER_ITEMS.md) §9.2, tiêu chí ở [spec](../specs/ORDER_SPLIT_EXISTING.md) §6.

- Tự động: backend `verify` 1038 test (0 lỗi, 3 live bỏ qua), frontend 139 file / 1635 test; build và build:workers đạt (3 cảnh báo budget có sẵn).
- Trình duyệt local (OWNER thử, khách và đơn giả, `me_may_dev`): tách 3 cuốn sang đơn mới rồi chuyển cuốn bị sót sang đúng đơn đó, không có
  đơn thứ ba, 860.000đ chia 800.000/60.000đ thành hai cặp chuyển; đơn nhận bị sửa ở nơi khác giữa chừng → báo, tự đọc lại, bấm lần nữa thì
  xong; cảnh báo khác người nhận; đơn Đang đóng gói bị khóa; nhãn Quá hạn; chọn bằng mũi tên, Esc đóng và focus về nút, xong thì focus
  vào Mở đơn; 375 px không tràn.
- Lỗi thấy trên trình duyệt, đã sửa: hàng chọn đơn cao 66 px vì ô tròn nhận chiều cao ô nhập của form admin.
- **Chưa kiểm:** production; Safari/Firefox; sách website và cuốn Thiếu tồn trên giao diện (có test backend và test component); chưa có review độc lập.
- Dữ liệu thử đã xóa khỏi `me_may_dev` (3 đơn, 1 khách); số DH-000028 tới DH-000030 bị bỏ qua, audit của chúng còn.
