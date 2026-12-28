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
- Có ảnh thì ô Số tiền tự điền, xem [mục riêng](#đọc-số-tiền-từ-ảnh-bill-owner-duyệt-28122026).
- Lịch sử thu/hoàn: loại, ảnh nhỏ (bấm mở ảnh lớn, Esc đóng, focus trở về ảnh nhỏ),
  số tiền, ghi chú/VOID. Dòng cũ không ảnh hiện "Không có ảnh". Bill gửi khách không có ảnh.

## Đọc số tiền từ ảnh bill (owner duyệt 28/12/2026)

`BILL-AMOUNT-01`, [spec](../specs/BILL_AMOUNT.md). Chỉ điền sẵn: chủ xem lại số, tự kiểm bill thật hay giả rồi mới lưu.

- Chọn, dán hoặc kéo ảnh hợp lệ là form gửi bản đã nén đi đọc.
  **Ô Số tiền khóa từ lúc mở popup** (`readonly`, chữ mờ "Thêm ảnh bill trước", owner 28/12), chỉ mở khi đã có ảnh và đọc xong. Đọc thất bại,
  hết lượt, chưa có key hoặc quá 15 giây cũng mở để nhập tay. Tick "Chuyển khoản không có ảnh bill" thì mở ngay; xóa ảnh thì khóa lại.
  Con trỏ vẫn nằm ở ô này khi khóa, dán ảnh bằng Ctrl+V/Cmd+V vẫn nhận.
  Ô trống thì điền số, nền vàng và nhãn "Nhập sẵn"; chủ sửa thì bỏ nhãn. Chủ đã gõ số khác thì giữ số đó, hiện
  "Bill ghi …đ" kèm nút "Dùng số này"; gõ đúng số thì dòng này ẩn, gõ tiếp thành số khác (dư một số 0) thì hiện lại.
  Chữ chưa thành số hợp lệ như `300,000` cũng tính là đã gõ, không bị ghi đè.
- Không đọc được hoặc hết lượt thì có một dòng chữ đỏ dưới ô. Dòng này nằm trong popup, không dùng toast, vì popup mở bằng
  `showModal` nên che mất toast. Chưa đặt key thì không hiện gì.
- Đổi ảnh, xóa ảnh, tick "Chuyển khoản không có ảnh bill" hoặc đóng popup: số còn nhãn bị xóa, số chủ gõ được giữ khi popup
  còn mở. Bỏ tick thì đọc lại ảnh đang có. Kết quả về muộn hơn các thao tác này hoặc sau khi bấm lưu thì bỏ qua. Trình duyệt chờ tối đa 15 giây.
- `POST /api/v1/admin/orders/payment-proofs/amount`: chỉ OWNER, CSRF, multipart một file `proof`, tính vào `UploadLimiter`
  chung. Trả `{status, amount?}`, `status` là `READ`, `UNREADABLE`, `LIMIT`, `UNAVAILABLE` hoặc `OFF`; ảnh sai → 415/413.
  Không lưu ảnh, không giữ kết nối database trong lúc chờ.
- Backend hỏi lần lượt từng nguồn (`BillAmountReader`), mỗi nguồn 6 giây, cả lượt 10 giây. OpenRouter nhận cả hai model trong một
  request và tự sang model sau khi model trước lỗi; không được thì tới Gemini. Nguồn đã trả lời đúng định dạng thì dừng, kể
  cả khi không đọc được. Chỉ nhận khi con số và chuỗi in trên bill khớp nhau; chuỗi trông như bị cắt đuôi
  (`250.00`, `1.250.00`) thì coi là không đọc được.

| Biến môi trường | Để trống thì |
|---|---|
| `OPENROUTER_API_KEY`, `GEMINI_API_KEY` | không dùng nguồn đó; trống cả hai là tắt |
| `OPENROUTER_BILL_MODELS` | `qwen/qwen4-35b-a3b,nvidia/nemotron-3.5-super-vl` |
| `GEMINI_BILL_MODEL` | `gemini-3.5-flash-lite` |
| `BILL_SOURCES` | `openrouter,gemini` |

OpenRouter chạy với suy luận tắt (`effort: none`), nên chỉ đặt ở `OPENROUTER_BILL_MODELS` model cho tắt; Gemini 3 không tắt được,
đang ở mức thấp nhất `minimal`. Phần lớn token còn lại là ảnh.

Key local đặt trong `.local/ai.env`, `run-local.sh` tự nạp. Test tự động luôn chạy với hai key rỗng.

**Bật trên production.** Cần đủ, theo thứ tự:

1. Đã xong 28/12: owner thử bill thật ở local, số đọc đúng ([bằng chứng](../verification/ORDER_VERIFICATION.md#đọc-số-tiền-từ-ảnh-bill--28122026)). Sau này một model hay đọc sai thì đổi thứ tự hoặc bỏ nó ở `OPENROUTER_BILL_MODELS`.
2. Trang Chính sách bảo mật mới đã lên production; `POLICY_EFFECTIVE_DATE` đang là 28/12/2026, đăng ngày khác thì sửa trước khi merge.
3. OpenRouter có số dư. Key riêng của tiệm, gắn guardrail tắt cả ba mục cho dùng dữ liệu, giới hạn 3 USD/tháng.
   `GET https://openrouter.ai/api/v1/models/user` với key đó phải có cả hai model.
4. `GEMINI_API_KEY` để trống, trừ khi project đó đã bật thanh toán, đặt mức chi tối đa và tắt Logs trong AI Studio.
5. Đặt `OPENROUTER_API_KEY` cho backend trong Dokploy, khởi động lại, thử một bill. Log có dòng
   `Bill amount from openrouter (…): READ, … ms`.

Tắt: để trống cả hai key rồi khởi động lại; form trở về nhập tay.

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
