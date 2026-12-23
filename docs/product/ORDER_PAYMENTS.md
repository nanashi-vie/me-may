# Nhận cọc, hoàn tiền và ảnh bill — contract hiện hành

Owner chốt 26/11/2026 (`ORDER-MONEY-LIST-01`), thay phần giao dịch tiền của
[ORDERS](ORDERS.md) mục 10. Bằng chứng ở
[ORDER_VERIFICATION](../verification/ORDER_VERIFICATION.md#nhận-cọc-có-ảnh-bill-và-bảng-danh-sách--26112026).

## Giao dịch

- Chủ chỉ nhập **DEPOSIT** (nhãn "Nhận cọc") và **REFUND** ("Hoàn tiền"). Tiệm bán online
  nên mọi khoản là chuyển khoản; không lưu phương thức.
- `occurred_at` là thời điểm server ghi nhận; không có ô nhập thời điểm thực tế.
  Ảnh bill là bằng chứng thời gian chuyển.
- Mỗi giao dịch có **đúng 1 ảnh bill**, trừ khi tick **"Chuyển khoản không có ảnh bill"**
  (owner 27/11, ví dụ khách trả tiền mặt khi tự lấy): khi đó không gửi ảnh và ghi chú thành
  **"Lý do không có ảnh"** bắt buộc. Không có cột phương thức. Khách cọc nhiều đợt thì ghi
  nhiều giao dịch Nhận cọc.
- `paidAmount` = SUM(DEPOSIT, TRANSFER_IN) − SUM(REFUND, TRANSFER_OUT) của giao dịch chưa VOID. Ngưỡng cọc keep,
  tiền còn giữ ở Thùng rác và COD gợi ý dùng số này.
- Hoàn tiền vẫn bắt xác nhận "tiệm đã hoàn tiền thực tế", không vượt số đang giữ.
  Đơn hủy/hoàn chỉ còn Hoàn tiền, không Nhận cọc mới.
- VOID giữ như cũ: lý do bắt buộc, không sửa/xóa giao dịch; ảnh của giao dịch VOID
  được giữ để đối soát.
- **Tiền COD không ghi giao dịch.** COD chỉ là số còn thu (`balance`) do J&T thu hộ;
  đơn COD đã bàn giao vẫn hiện "Còn thu". Không có nút hay ảnh đối soát J&T.

## Chuyển tiền khi tách đơn (owner 16/12/2026)

- [Tách đơn](ORDER_ITEMS.md#9-tìm-sách-và-tách-đơn-owner-duyệt-16122026) có thể chuyển một phần tiền đã nhận sang đơn nhận sách (mới hoặc đã có): một cặp
  `TRANSFER_OUT` (đơn cũ) / `TRANSFER_IN` (đơn nhận) cùng số tiền, chung `transfer_id`, mỗi dòng ghi mã đơn kia (V53). Không có
  tiền thật di chuyển, không có ảnh bill; ảnh gốc ở đơn cũ. `POST /payments` gửi hai loại này → 400 `transactionType`.
- Lịch sử ghi "Chuyển sang DH-…" / "Chuyển từ DH-…" có link.
- VOID ở một đơn thì vô hiệu cả cặp, cùng lý do; hai đơn tăng version và cần xem lại COD; sách không đổi đơn. 409
  `transfer_locked` (câu lỗi ở `fieldErrors.transfer`) khi đơn nhận không còn đủ tiền để trả lại, hoặc đơn kia ở Thùng rác/đã xóa.
- Hai đơn chuyển nhiều lần thì mỗi lần là một cặp riêng, vô hiệu cặp này không đụng cặp kia.
- Hủy đơn nhận không tự trả tiền về đơn cũ: VOID khoản chuyển hoặc Hoàn tiền cho khách.

## Giao diện chi tiết đơn

- Hai nút **Nhận cọc** (ẩn khi đơn hủy/hoàn) và **Hoàn tiền** (chỉ khi `paidAmount > 0`) ở card Thanh toán.
  Tab Xuất bill chỉ có Nhận cọc khi Thanh toán cuối tháng hoặc Khách tự lấy còn thiếu, mở cùng popup.
- Popup: mở ra con trỏ nằm sẵn ở ô Số tiền; ô tick không có ảnh; hàng 1 gồm Số tiền (VND) * và Ghi chú (thành Lý do không có ảnh * khi tick); hàng 2 full ngang là card upload **Ảnh bill chuyển khoản** * (`app-file-upload`: JPEG/PNG, ≤ 10 MB, có xem trước ngay trong khung nét đứt, hỗ trợ kéo-thả, dán ảnh `Ctrl+V`/`Cmd+V` và nút thùng rác xóa ảnh; ẩn khi tick); Hoàn tiền thêm ô xác nhận hoàn thực tế. Sai định dạng/quá cỡ báo tại ô.
- Trình duyệt nén ảnh bill trước khi gửi (owner 17/12): JPEG 85%, cạnh dài tối đa 2000px (ảnh chụp cuộn rất dài giữ
  bề ngang ≥ 900px để đọc được chữ); bản nén không nhẹ hơn hoặc nén lỗi thì gửi ảnh gốc. Xem trước hiện đúng ảnh sẽ
  lưu; tiệm không còn giữ ảnh gốc. Ảnh bill cũ giữ nguyên.
- Máy không báo loại file (`file.type` rỗng) thì đọc byte đầu để nhận JPEG/PNG.
- Lỗi mạng giữ số tiền, ghi chú, ảnh và gửi lại cùng `requestId`.
- Lịch sử thu/hoàn: loại, ảnh nhỏ (bấm mở ảnh lớn, Esc đóng, focus trở về ảnh nhỏ),
  số tiền, ghi chú/VOID. Dòng cũ không ảnh hiện "Không có ảnh". Bill gửi khách không có ảnh.

## API và lưu trữ

- `POST /api/v1/admin/orders/{id}/payments` là `multipart/form-data`: part `payment`
  (JSON `{transactionType, amount, note?, actualConfirmed?, version, requestId}`) và
  tối đa 1 file `proof`. Thiếu file mà ghi chú trống, hoặc thừa file → 400
  `fieldErrors.proof`; loại khác → 400 `fieldErrors.transactionType`;
  file không phải ảnh → 415; quá 10 MiB → 413; có ảnh thì tính vào `UploadLimiter` chung, vượt → 429 `upload_limit`.
- Fingerprint idempotency gồm SHA-256 ảnh: replay cùng ảnh trả cùng kết quả, không lưu
  file lần hai; cùng `requestId` khác ảnh → 409 `idempotency_conflict`.
- `GET /api/v1/admin/orders/{id}/payments/{paymentId}/proof`: chỉ OWNER, payment phải
  thuộc đơn và có ảnh (404 nếu không); `Cache-Control: private, no-store`,
  `X-Content-Type-Options: nosniff`. DTO giao dịch có `hasProof`, không lộ đường dẫn.
- `PaymentProofStore` kiểm bằng `ImageValidator` (JPEG/PNG, ≤ 25.000.000 pixel), lưu
  đúng file nhận được tại `<memay.media.local.root>/private/payment-proofs/<uuid>.jpg|png`,
  không tạo biến thể, không qua gateway/CDN public. Transaction lỗi thì xóa file;
  xóa vĩnh viễn đơn khỏi Thùng rác thì xóa file sau commit. `PaymentProofSweep` mỗi giờ
  xóa file tạm `.upload-*.tmp` và ảnh không còn dòng `proof_key` nào, cũ hơn 1 giờ.
- V39: PAYMENT dữ liệu thử thành DEPOSIT, bỏ cột `payment_method`, thêm
  `proof_key/proof_mime/proof_bytes/proof_sha256` (cả bốn cùng null với dòng cũ).
