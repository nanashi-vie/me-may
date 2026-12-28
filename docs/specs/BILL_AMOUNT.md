# Spec `BILL-AMOUNT-01`: Đọc số tiền từ ảnh bill chuyển khoản

Trạng thái: **Owner duyệt 28/12/2026, đã code và gộp `dev`, owner thử bill thật đạt; chờ bật trên production** · Ngày: 26/12/2026.
**[owner]** là owner chốt trong phiên; **[agent]** là lựa chọn của agent, owner có thể sửa.
Contract hiện hành của form: [Nhận tiền và ảnh bill](../product/ORDER_PAYMENTS.md).

## 1. Mục đích

Chủ tiệm dán ảnh bill vào form Nhận cọc hoặc Hoàn tiền thì ô Số tiền tự điền, đỡ gõ tay và
tránh gõ sai. Chủ luôn xem lại rồi mới lưu. [owner]

**Không làm**
- Không kiểm bill thật hay giả, không xác nhận tiền đã vào tài khoản: chủ tự kiểm. [owner]
- Không đọc tên, số tài khoản, nội dung, mã giao dịch hay thời gian chuyển.
- Không tự bấm lưu, không tự chọn đơn, không đọc lại các bill cũ.

**Coi là hỏng nếu**
- ô Số tiền điền một số khác với số trên bill;
- số của bill trước còn nằm lại sau khi đổi sang bill khác;
- dịch vụ đọc bill chậm hoặc lỗi làm chủ không lưu được giao dịch.

## 2. Các hướng đã cân nhắc

| Hướng | Đánh đổi | Kết quả |
|---|---|---|
| A. Model đọc ảnh, trả JSON | Không cần luật riêng cho từng ngân hàng; ảnh được gửi ra dịch vụ ngoài | **Owner chọn 26/12** |
| B. OCR tự chạy (PaddleOCR/Tesseract) | Ảnh không rời hệ thống; phải tự phân biệt số tiền với phí, số dư và chạy thêm một dịch vụ | Loại |
| C. Webhook ngân hàng (SePay) | Biết tiền thật sự vào; phải liên kết tài khoản và gắn mã đơn vào nội dung chuyển khoản | Loại, vì owner tự kiểm bill |

Nguồn chạy model của hướng A:

| Cách gọi | Đánh đổi | Kết quả |
|---|---|---|
| Backend gọi OpenRouter, lỗi hoặc hết lượt thì sang Gemini của Google AI Studio | Hai key phải giữ; một nguồn hỏng vẫn đọc được bill | **Owner chọn 28/12** |
| Chỉ một nguồn | Ít cấu hình hơn; nguồn đó hết lượt là phải gõ tay | Loại |
| Đi qua combo của 9router | Thêm một dịch vụ phải chạy trên Dell; mã nguồn không thấy chuyển JSON schema sang Gemini | Loại |

"Luân phiên" ở đây là **thử theo thứ tự**, không chia đều từng bill: hạn mức của hai nguồn vẫn
cộng lại, mà biết được nguồn nào hay đọc sai. [agent]

## 3. Trải nghiệm trong form

```
Số tiền (VNĐ) *                    Ghi chú
┌──────────────────────────┐       ┌──────────────────┐
│ 250.000                  │       │                  │
└────────────── Nhập sẵn ──┘       └──────────────────┘
Ảnh bill chuyển khoản *
┌ [ảnh bill vừa dán] ───────────────────────────── 🗑 ┐
```

Ngay khi ảnh hợp lệ được chọn, dán hoặc kéo vào, form gửi ảnh đi đọc. Ô Số tiền khóa
từ lúc mở form, chỉ mở khi đã có ảnh và đọc xong, kể cả khi đọc thất bại [owner 28/12].

| Tình huống | Ô Số tiền |
|---|---|
| Đang đọc | Dòng nhỏ "Đang đọc số tiền từ bill…"; ô vẫn khóa, chậm nhất 15 giây thì mở |
| Đọc được, ô đang trống | Tự điền, nền vàng nhạt và nhãn "Nhập sẵn" (kiểu của form Thêm sách vào đơn) |
| Chủ sửa số vừa điền | Bỏ nhãn |
| Đọc được, chủ đã gõ số **giống** bill | Giữ nguyên, không báo gì |
| Đọc được, chủ đã gõ số **khác** bill | Giữ số của chủ; hiện "Bill ghi 250.000đ" và nút "Dùng số này" |
| Không đọc được hoặc không chắc | "Không đọc được số tiền, bạn nhập tay nhé." |
| Mọi nguồn đều hết lượt hoặc hết tiền | "Đã hết lượt đọc bill, bạn nhập tay nhé." |
| Chưa cấu hình key | Không hiện gì, form chạy như hiện nay |

- Đổi ảnh, xóa ảnh, hoặc tick "Chuyển khoản không có ảnh bill": số còn nhãn "Nhập sẵn" bị xóa
  ngay; số chủ tự gõ được giữ. [agent]
- Kết quả đến sau khi đã đổi ảnh, đóng form hoặc bấm lưu thì bỏ qua.
- Dòng trạng thái nằm trong vùng `aria-live="polite"`; nhãn nối với ô bằng `aria-describedby`.
- Hoàn tiền dùng cùng cách. Số âm trên bill ("-250.000đ") lấy giá trị dương; ô xác nhận đã
  hoàn thực tế vẫn bắt buộc.

## 4. Cách hoạt động

`POST /api/v1/admin/orders/payment-proofs/amount`: multipart, một file `proof` (bản đã nén ở
trình duyệt), chỉ OWNER, CSRF như API admin khác. Trả 200:

```json
{ "status": "READ", "amount": 250000 }
```

`status` là `READ`, `UNREADABLE`, `LIMIT`, `UNAVAILABLE` hoặc `OFF`; `amount` chỉ có khi `READ`.
Form coi `UNAVAILABLE` và lỗi mạng như không đọc được. File sai loại hoặc quá cỡ trả 415/413
như API ghi giao dịch.

1. Kiểm quyền, `UploadLimiter` và `ImageValidator` đang có. Không giữ kết nối database hay
   transaction trong lúc chờ model, vì pool chỉ có 5 kết nối.
2. Gọi lần lượt các nguồn có key bằng `HttpClient` của Java, không thêm thư viện. Cả hai cùng
   nhận định dạng Chat Completions của OpenAI nên dùng chung một client:

   | Thứ tự | Nguồn | Địa chỉ | Model mặc định |
   |---|---|---|---|
   | 1 | OpenRouter | `https://openrouter.ai/api/v1/chat/completions` | `qwen/qwen4-35b-a3b`, lỗi thì `nvidia/nemotron-3.5-super-vl` [owner thử và chọn 28/12, thay Nemotron rồi Particle-1] |
   | 2 | Google AI Studio | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` | `gemini-3.5-flash-lite` |

   - ảnh gửi kèm dạng `image_url` với data URL base64; OpenRouter tắt suy luận (`none`), Gemini `minimal` (không tắt được), tối đa 1.000 token
     trả lời;
   - `response_format` theo JSON schema: `amount` (số nguyên hoặc null) và `amountText` (đúng
     chuỗi số tiền nhìn thấy trên bill);
   - riêng OpenRouter gửi cả hai model trong tham số `models`: model trước lỗi thì OpenRouter tự
     sang model sau trong cùng một request;
   - riêng OpenRouter thêm `provider: { data_collection: "deny", require_parameters: true }`, để
     dù setting tài khoản có đổi thì bill vẫn không tới bên dùng dữ liệu để huấn luyện;
   - prompt chỉ hỏi số tiền chuyển, bỏ qua phí và số dư; trả null khi ảnh không phải đúng một
     giao dịch VND thành công, hoặc khi số bị che, mờ.
3. **Khi nào sang nguồn kế:** lỗi mạng, quá giờ, mã HTTP khác 200, hoặc câu trả lời không đúng
   schema. Nguồn đã trả lời đúng schema thì dừng, kể cả khi nó nói không đọc được.
4. Backend tự đổi `amountText` thành số ("250.000 VND", "250,000đ", "-1.000.000 ₫",
   "250,000.00") và **chỉ nhận khi trùng `amount`**. Null, lệch hoặc ngoài 1..`MAX` là
   `UNREADABLE`. Không chặn số lớn.
5. Mỗi nguồn tối đa 6 giây, cả lượt đọc tối đa 10 giây, không gọi lại cùng một nguồn. [agent]
6. Không nguồn nào trả lời được: là `LIMIT` nếu mọi nguồn đều báo hết lượt hoặc hết tiền (429,
   402, và 403 của OpenRouter khi key chạm giới hạn chi); còn lại là `UNAVAILABLE`.

Việc lưu giao dịch, ảnh bill, `requestId` và schema database không đổi; không có migration. Số
tiền được lưu là số trong ô lúc chủ bấm lưu.

**Cấu hình** (biến môi trường của backend; local đặt trong `.local/`, production đặt trong Dokploy):

| Biến | Ý nghĩa |
|---|---|
| `OPENROUTER_API_KEY`, `GEMINI_API_KEY` | Trống thì bỏ qua nguồn đó; cả hai trống là tắt (`OFF`) |
| `OPENROUTER_BILL_MODELS`, `GEMINI_BILL_MODEL` | Đổi model không sửa code; biến đầu nhận danh sách theo thứ tự, cách nhau bằng dấu phẩy |
| `BILL_SOURCES` | Thứ tự thử, mặc định `openrouter,gemini` |

Phần gọi model là một class riêng để tìm kiếm tự nhiên dùng lại. Test dùng server HTTP giả;
không test tự động nào gọi dịch vụ thật.

## 5. Dữ liệu cá nhân, setting và chi phí

Bill của khách có tên và số tài khoản. Điều khoản xem ngày 28/12:

| | OpenRouter, setting của tiệm | Gemini AI Studio, free | Gemini AI Studio, bật thanh toán |
|---|---|---|---|
| Dùng nội dung để huấn luyện, cải thiện sản phẩm | Không | Có, người của Google có thể đọc | Không |
| Gửi thông tin cá nhân | Không thấy điều khoản cấm | Yêu cầu **không gửi** | Không có yêu cầu này |

**Setting OpenRouter của tiệm** [owner, 28/12]: tắt cả ba mục cho dùng dữ liệu để huấn luyện
hoặc công bố. Hệ quả:
- Model `:free` phù hợp (`particle-1:free`, `nemotron-3.5-super-vl:free`) đều được OpenRouter gắn
  nhãn dùng dữ liệu để huấn luyện nên bị chặn. Bản **trả phí** của hai model này không bị gắn nhãn
  đó nên chạy được; tài khoản cần có số dư. Bên chạy model vẫn có thể lưu tạm nội dung.
- Guardrail chỉ có tác dụng với key được gán, nên phải gán cho key riêng của tiệm. Kiểm bằng
  `GET /api/v1/models/user` với key đó: danh sách phải có cả hai model.

Hai giai đoạn, cùng code, chỉ khác key và setting:

1. **Thử trên máy local** [owner]: cả hai nguồn, gồm Gemini free, bằng bill của chính chủ tiệm
   hoặc bill đã che tên và số tài khoản.
2. **Đọc bill của khách trên production** [owner duyệt 28/12]. Phải đủ:
   - OpenRouter có số dư; key riêng của tiệm có guardrail trên và giới hạn chi 3 USD/tháng;
   - `GEMINI_API_KEY` để trống, **trừ khi** project đó đã bật thanh toán, đặt mức chi tối đa và
     tắt Logs trong AI Studio;
   - trang Chính sách bảo mật (tiếng Việt và tiếng Anh) đã đăng nội dung ở dưới.

**Chi phí** (giá 28/12, USD cho 1 triệu token vào/ra): Nemotron khoảng 0,06–0,20/0,35–0,50 tùy bên
chạy, Particle-1 0,07/0,50, Gemini 3.5 Flash-Lite 0,30/2,50. Gemini ước tính 0,0005–0,0006 USD, tức
13–16đ/bill, 100 bill/ngày khoảng 1,5–1,8 USD/tháng. Hai model kia có đơn giá thấp hơn nhưng chưa
biết một ảnh tốn bao nhiêu token; ghi chi phí thật khi đo ở mục 6.7. OpenRouter thu thêm 5,5% khi
nạp, tối thiểu 0,80 USD.

**Nội dung thêm vào Chính sách bảo mật**, mục "Khi bạn đặt mua" (câu tiếng Việt do owner viết; bản tiếng Anh
dịch theo):

> Ảnh xác nhận chuyển khoản được gửi tới dịch vụ bên ngoài để đọc số
> tiền. Hoàn toàn không dùng vì mục đích khác.

> Transfer confirmation images are sent to an external service to read the amount. They are never
> used for any other purpose.

Câu này chỉ đúng khi giữ setting ở trên và không đọc bill của khách bằng Gemini free.

Câu "Thông tin chỉ nhân viên tiệm có tài khoản quản trị mới xem được" đổi thành "Ngoài các
trường hợp nêu trên, thông tin chỉ nhân viên tiệm có tài khoản quản trị mới xem được"; bản tiếng
Anh đổi tương ứng.

**Log** chỉ ghi nguồn, model, `status`, mã HTTP và thời gian xử lý; không ghi ảnh, số tiền, câu
trả lời của model hay key. Key chỉ nằm ở biến môi trường của backend.

## 6. Nghiệm thu

1. Dán bill vào Nhận cọc: số tiền tự điền kèm nhãn; bấm lưu thì giao dịch đúng số và đúng ảnh.
2. Các dòng còn lại của bảng mục 3 đúng ở cả Nhận cọc và Hoàn tiền.
3. Dán bill thứ hai ngay khi bill thứ nhất đang đọc: chỉ số của bill thứ hai được điền.
4. OpenRouter báo 429, 402, 403, 5xx hoặc quá 6 giây: số tiền vẫn được điền từ Gemini. Cả hai
   nguồn lỗi, quá 10 giây hoặc không có key: vẫn nhập tay và lưu được.
5. STAFF và người chưa đăng nhập không gọi được API đọc bill.
6. Request gửi OpenRouter có `data_collection: "deny"`; log không có số tiền, nội dung bill hay key.
7. **Đo trên bill thật** (owner 28/12: tự thử bằng tay thay cho phép đo này, xem ORDER_VERIFICATION): khoảng 20 bill của chủ tiệm từ các ngân hàng khách hay dùng, gồm nền
   tối, ảnh cuộn dài và bill có phí, chạy riêng qua từng model. Model đạt khi **không bill nào
   điền sai số** và ít nhất 18/20 bill điền được trong 6 giây; model không đạt thì bỏ khỏi danh
   sách. Ảnh giữ ngoài repo; chỉ ghi kết quả đếm, thời gian và chi phí vào
   [ORDER_VERIFICATION](../verification/ORDER_VERIFICATION.md).

## 7. Người làm tự quyết

- Thứ tự model theo kết quả thử: owner chọn Qwen4 ngày 28/12, Nemotron dự phòng, bỏ Particle-1 vì chưa thử.
- Không dùng `gemini-3.1-flash-lite`: Google ghi ngày ngừng sớm nhất là 07/05/2027.
- Câu chữ prompt, tên class và cách chia component, miễn đạt nghiệm thu.

Nguồn, xem ngày 28/12/2026. OpenRouter: [hạn mức](https://openrouter.ai/docs/api/reference/limits),
[mã lỗi](https://openrouter.ai/docs/api/reference/errors-and-debugging),
[chọn nhà cung cấp](https://openrouter.ai/docs/guides/routing/provider-selection),
[model dự phòng](https://openrouter.ai/docs/guides/routing/model-fallbacks),
[guardrail](https://openrouter.ai/docs/guides/features/guardrails). Google:
[định dạng OpenAI](https://ai.google.dev/gemini-api/docs/openai),
[giá](https://ai.google.dev/gemini-api/docs/pricing),
[điều khoản](https://ai.google.dev/gemini-api/terms),
[Logs](https://ai.google.dev/gemini-api/docs/logs-policy),
[lịch ngừng model](https://ai.google.dev/gemini-api/docs/deprecations).
