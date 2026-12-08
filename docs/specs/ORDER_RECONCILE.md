# Xuất Excel đơn hàng và nhập đối chiếu — spec chờ duyệt

Brainstorm với owner 08/12/2026 · Asia/Ho_Chi_Minh. **Trạng thái:** chờ owner duyệt, chưa
có plan, chưa code. Khi xong: gộp quyết định vào [ORDERS](../product/ORDERS.md) /
[ORDER_ITEMS](../product/ORDER_ITEMS.md) (thay mục 6), bằng chứng vào
[ORDER_VERIFICATION](../verification/ORDER_VERIFICATION.md), xóa file này.

## 1. Vì sao làm

Chủ đang có sổ Excel theo dõi đơn làm tay; một phần đã được chuyển tay lên web. Giai đoạn này
chủ cần **đồng bộ một lần cho hết**: xuất đơn từ web, đối chiếu từng khách ngoài web (đủ sách
chưa, giá từng cuốn đúng chưa — nỗi lo chính là **sót sách** khi thêm vào đơn), sửa ngay trong
file rồi nhập lại. Giai đoạn sau chỉ theo dõi trên web. Tổng tiền chủ tự tính trong Excel.

Vì nhu cầu đối chiếu chỉ là chuyển tiếp, **gộp** vào nút Xuất Excel sách đã bán đang có
([ORDER_ITEMS §6](../product/ORDER_ITEMS.md#6-xuất-excel-sách-đã-bán-owner-duyệt-01122026)):
một nút, một loại file, vừa xem sách đã bán vừa nhập lại được. File cũ 8 cột được **thay**,
không giữ song song. Đây cũng là thay đổi phạm vi so với "không nhập ngược" của §6 và "không
xuất Excel" ở [ORDERS §1](../product/ORDERS.md).

## 2. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Hộp Xuất Excel dễ hiểu: nói rõ lọc theo Ngày bán, có chọn nhanh ngày, khách, trạng thái đơn.
- Xuất được cả đơn **Nháp** (trước đây bị bỏ).
- File thêm cột Nguồn khách và các mã cần để nhập lại.
- Nhập lại: sửa số lượng/giá, thêm sách, xóa sách (xóa dòng trong file) ở đơn Nháp/Đang keep;
  màn kiểm file hiện rõ từng thay đổi so với lúc xuất trước khi xác nhận.

**Không làm**
- Sửa đơn Đang đóng gói/Hoàn tất qua file (chỉ xem); đơn Hủy/Hoàn và Thùng rác không xuất.
- Tiền cọc, thanh toán, giảm giá, phí ship, tổng đơn, người nhận, vận đơn.
- Tạo đơn hoặc khách mới từ file; chuyển trạng thái đơn qua file.
- STAFF; CSV; sửa ô trên web.

**Phản mục tiêu** (có chạy cũng là hỏng)
- Xóa sách đã thêm trên web **sau** lúc xuất.
- Nhập một phần file rồi dừng giữa chừng; nhập cùng file hai lần sinh sách trùng.
- Đổi đơn mà màn kiểm file không cho chủ thấy trước.
- Lách quy tắc đơn hiện có: giữ tồn, lý do khi giảm/xóa ở Đang keep, trọng lượng bắt buộc.

## 3. Hướng đã cân nhắc

**Nhớ bản lúc xuất (owner chọn A, 08/12).**
- **A — file tự mang bản gốc (chọn).** Sheet ẩn, khóa ghi giá trị gốc của từng dòng đã xuất;
  lúc nhập so ba bên: bản gốc, bản chủ sửa, web hiện tại. Không migration, cùng tinh thần
  [Import sách V5](../product/BOOK_IMPORT.md#v5--xuất-toàn-bộ-sách-sửa-trong-excel-nhập-lại-29112026).
  Đổi lại: sheet phụ có thể bị sửa tay; web kiểm toàn vẹn và báo lỗi.
- **B — biên nhận xuất trong DB.** Không sửa được bản gốc nhưng thêm bảng, migration, dọn rác.
- **C — so thẳng file với web.** Loại: xóa nhầm sách thêm trên web sau lúc xuất.

**Một hay hai cách xuất (owner chọn gộp, 08/12).** Hai nút (sách đã bán chỉ xem + đối chiếu
riêng) rõ vai trò hơn nhưng thừa khi đối chiếu chỉ dùng trong giai đoạn chuyển đổi. Gộp một
file, chỉ dòng Nháp/Đang keep sửa được.

**Xóa dòng (owner chọn, 08/12).** Xóa dòng trong file = xóa sách khỏi đơn (không dùng SL = 0);
bù lại màn kiểm file phải nêu rõ từng dòng sẽ xóa.

## 4. Hộp Xuất Excel

Nút **Xuất Excel** ở `/admin/orders` như hiện tại, chỉ OWNER thấy; backend kiểm OWNER.

```
Xuất Excel ▾
┌──────────────────────────────────────────────┐
│ Lọc theo Ngày bán (mặc định là ngày thêm     │
│ sách vào đơn)                                │
│ [Hôm nay] [Hôm qua] [7 ngày] [Tất cả]        │
│ Từ [08/12/2026]  Đến [08/12/2026]            │
│ Khách: ◉ Tất cả  ○ Đang lọc: Lương Yến Linh  │
│ Đơn: ☑ Nháp ☑ Đang keep ☑ Đóng gói ☑ Hoàn tất│
│ Sách của đơn Nháp và Đang keep sửa được trong│
│ file rồi Nhập lại.                           │
│                                 [Hủy] [Tải]  │
└──────────────────────────────────────────────┘
```

- Ngày: mặc định Hôm nay. Chip điền Từ/Đến (giờ VN, dùng `shared/date-presets`); 7 ngày =
  hôm nay và 6 ngày trước. Sửa tay Từ/Đến thì bỏ chọn chip. **Tất cả** bỏ giới hạn ngày (ẩn
  Từ/Đến); còn lại giữ quy tắc cũ: Đến không trước Từ, tối đa 366 ngày.
- Lưu ý đã nói với owner: Ngày bán tự điền hôm nay khi thêm sách nhưng sửa được trong đơn,
  nên nhãn ghi "mặc định là ngày thêm sách".
- Khách: lựa chọn "Đang lọc" chỉ hiện khi danh sách đơn đang lọc một khách; mặc định chọn
  "Đang lọc" khi có (cách của Claude: người đang xem một khách thường muốn xuất khách đó).
- Đơn: mặc định tích cả 4; bỏ hết thì tắt nút Tải. Tab/từ khóa/ngày tạo ở danh sách không áp.
- Endpoint: mở rộng `GET /api/v1/admin/orders/sales-export` (`from`,`to` hoặc `all=true`,
  `customerId`, `statuses`); `no-store`. Tên file `me-may-don-hang-YYYYMMDD-YYYYMMDD.xlsx`
  (`-tat-ca` khi Tất cả; thêm `-KH-000110` khi lọc khách).

## 5. File

### Sheet chính `Don hang`

Lọc dòng theo `order_items.sold_on`, đơn có trạng thái được tích, chưa vào Thùng rác.

| Cột | Nội dung | Dòng có sẵn | Dòng thêm mới |
|---|---|---|---|
| Mã dòng | `order_items.id` | không sửa | để trống |
| Mã khách | snapshot đơn | chỉ xem | bỏ qua |
| Tên khách | snapshot đơn | chỉ xem | bỏ qua |
| Nguồn khách | nhãn kênh ưu tiên | chỉ xem | bỏ qua |
| Mã đơn | `DH-…` | chỉ xem | **bắt buộc** |
| Trạng thái | Nháp / Đang keep / Đang đóng gói / Hoàn tất | chỉ xem | bỏ qua |
| Mã sách | `MM-…` sách website, trống với sách ngoài | không sửa | có = sách website |
| Lô | sách ngoài | không sửa | chỉ sách ngoài |
| Ngày bán | ô ngày `dd/MM/yy` | không sửa | trống = hôm nay |
| Thể loại | như §6 cũ | không sửa | chỉ sách ngoài, nhãn hoặc mã có sẵn |
| Tên sách | snapshot | không sửa | bắt buộc với sách ngoài |
| Số lượng | số nguyên | **sửa được** | bắt buộc, ≥ 1 |
| Giá bán | VND một cuốn, `#,##0`, 0 hiện "-" | **sửa được** | bắt buộc, ≥ 0 |
| Trọng lượng | gram một cuốn | không sửa | bắt buộc với sách ngoài; website trống thì lấy của sách |

- "Sửa được" chỉ áp cho dòng của đơn Nháp/Đang keep. Dòng Đang đóng gói/Hoàn tất xám toàn
  dòng. Cột không sửa/chỉ xem nền xám, tiêu đề đậm, cố định khi cuộn; không thêm dòng hướng dẫn.
- **Nguồn khách**: `Kênh · giá trị` (ví dụ `Zalo · embechuche`) từ hồ sơ khách **hiện tại**,
  ưu tiên TikTok → Threads → Zalo → Facebook → Instagram như `OrderDtos.CustomerChannel`;
  không có kênh thì trống.
- Thứ tự: tên khách A→Z, mã khách, mã đơn, ngày bán, thứ tự thêm dòng — dòng của một khách
  liền nhau, trong đó từng đơn liền nhau (cách của Claude; §6 cũ không nhóm theo đơn).
- Không có dòng nào: vẫn trả file chỉ có tiêu đề (kèm sheet gốc rỗng).

### Sheet ẩn `_goc`

`veryHidden`, khóa. Ghi: phiên bản format, **mã lần xuất** (ngẫu nhiên), thời điểm xuất, bộ lọc
đã dùng, và với mỗi dòng đã xuất: mã dòng, mã đơn, trạng thái đơn lúc xuất, giá trị gốc của mọi
cột "không sửa" + Số lượng + Giá bán. Kèm mã băm nội dung để phát hiện sửa tay ("File gốc bị
sửa, hãy xuất lại"). Định dạng cụ thể là việc của builder; yêu cầu là đọc lại không mất mát.

## 6. Nhập lại — phân loại

Nút **Nhập lại** cạnh Xuất Excel, chỉ OWNER. Luồng như Import sách: chọn file → **Kiểm tra
file** (chỉ đọc) → xem thay đổi → **Xác nhận nhập**. Tái dùng `app-file-upload`; trang hay
hộp thoại do builder chọn theo UI import sách.

**Chỉ xét các dòng có trong `_goc`.** Sách thêm vào đơn trên web sau lúc xuất không có trong
`_goc` nên không bao giờ bị xóa; dòng nằm ngoài bộ lọc lúc xuất cũng không bị động tới.

| Trường hợp | Kết luận |
|---|---|
| Có Mã dòng, SL/Giá bằng gốc | Không đổi |
| Có Mã dòng, SL và/hoặc Giá khác gốc | **Sửa** |
| Mã dòng có trong `_goc` nhưng không còn trong sheet chính | **Xóa** |
| Không Mã dòng, có Mã đơn | **Thêm** |

Lỗi chặn cả file (theo dòng Excel thật và cột, tối đa 1000 chi tiết như import sách):
- Thiếu/sai `_goc`, sai mã băm, sai phiên bản format.
- Mã dòng không có trong `_goc` hoặc lặp lại; dòng có sẵn bị đổi cột "không sửa" (gợi ý: sửa
  trên web, hoặc xóa dòng rồi thêm dòng mới).
- Sửa/xóa/thêm ở đơn lúc xuất là Đang đóng gói/Hoàn tất: "Đơn DH-… chỉ để xem".
- Dòng thêm: thiếu Mã đơn; Mã đơn không có dòng nào trong `_goc` (cách của Claude: chỉ thêm vào
  đơn có trong file — đơn Nháp chưa có sách thì thêm trên web); `MM-…` không tồn tại/đã vào
  Thùng rác; sách ngoài thiếu tên hoặc trọng lượng (code hiện bắt buộc cả ở Nháp); sách website
  không có trọng lượng khi đơn Đang keep; Thể loại không có; Lô/Thể loại ở dòng sách website;
  SL < 1; giá/SL không phải số nguyên.
- **Xung đột** — chỉ xét đơn có thay đổi trong file: đơn đã vào Thùng rác hoặc không còn
  Nháp/Đang keep; hoặc một dòng bị Sửa/Xóa đã đổi trên web (không còn, hoặc giá trị khác
  `_goc`). Không so `orders.version` để thanh toán/ghi chú không gây xung đột giả. Thông báo:
  "Đơn DH-… đã đổi trên web sau lúc xuất (dd/MM HH:mm). Xuất lại để đối chiếu."
- Thiếu tồn khi thêm/tăng sách website ở Đang keep: theo lỗi giữ tồn hiện có.
- **File đã nhập**: mã lần xuất đã có trong ghi chú/audit của một lần nhập trước → "File này
  đã được nhập. Xuất lại nếu cần sửa tiếp", tắt Xác nhận. Chặn được cả file chỉ có dòng Thêm
  (không sinh sách trùng) mà không cần bảng biên nhận.

## 7. Màn kiểm file

Gom theo khách rồi theo đơn, chỉ liệt kê đơn có thay đổi, kèm số dòng không đổi:

```
Lương Yến Linh · Zalo · embechuche · KH-000110
  DH-000123 · Đang keep
    − Xóa   Harry Potter 1 · MM-0456           ×1   120.000đ
    ~ Sửa   Peppa Pig · MM-0789     SL 1 → 2 · Giá 45.000đ → 40.000đ
    + Thêm  Sách ngoài "Totoro" · Lô T11       ×1    60.000đ
    Không đổi: 14 dòng
Tổng: 1 đơn · 1 xóa · 1 sửa · 1 thêm   (file xuất 08/12 09:15)
```

- Dòng **Xóa** nổi bật (đỏ, đứng đầu nhóm), số xóa trong thanh tóm tắt; có xóa thì bước xác
  nhận nhắc "Sẽ xóa N cuốn khỏi M đơn".
- Cảnh báo không chặn: sách ngoài mới trùng tên sách website (gợi ý ghi Mã sách; xác nhận nhập
  coi như chủ đã xác nhận trùng, lý do "Nhập đối chiếu Excel"); giá dòng website mới khác giá
  hiện tại của sách.
- 0 thay đổi: "File không có thay đổi", tắt Xác nhận.
- Chọn file mới xóa kết quả cũ; kết quả đến muộn không áp vào file mới; hiển thị plain text.

## 8. Xác nhận nhập

- Gửi lại cùng file + fingerprint preview; backend đọc lại và kiểm lại toàn bộ §6 trong
  transaction. Sai fingerprint 409, lỗi kiểm 422 kèm danh sách, quá giới hạn 413, như import sách.
- **Một transaction** cho cả file; khóa đơn theo id tăng dần rồi sách theo quy tắc khóa hiện
  có. Thay đổi đi qua đúng logic thêm/sửa/xóa dòng của `OrderDraftService` (giữ tồn, cờ cân
  kiện, Flash Sale, ghi chú lý do) — không viết SQL song song. Builder chọn tách hàm dùng chung
  hay gọi service trong transaction ngoài.
- Trong một đơn: xóa → sửa → thêm (nhả tồn trước khi giữ thêm).
- Lý do bắt buộc ở Đang keep khi xóa/giảm SL, và ghi chú cho mọi đơn được đổi: "Nhập đối chiếu
  Excel · file xuất dd/MM HH:mm", kèm mã lần xuất (dùng cho kiểm "file đã nhập").
- Kết quả: tóm tắt số đơn/dòng đã đổi, link tới từng đơn.

## 9. Giới hạn

File ≤ 10 MiB, XML giải nén ≤ 60 MiB, ≤ 10000 ký tự/ô như import sách V5; nhập ≤ 2000 dòng
(chốt ở plan để giữ biên XML của bộ kiểm file; nhiều hơn thì xuất theo khách hoặc ngày); gate tần suất như import sách. Xuất không giới hạn dòng. Apache
POI có sẵn, không thêm dependency, không migration.

## 10. Tiêu chí nghiệm thu

1. Hộp xuất: chip ngày, Tất cả, khách đang lọc, tích trạng thái hoạt động; đơn Nháp có trong file.
2. Xuất rồi nhập lại ngay: "File không có thay đổi", DB không đổi.
3. Mở file trong Excel thật, lưu, nhập lại: vẫn 0 thay đổi (ngày, số, mã giữ nguyên).
4. Sửa SL/giá, xóa dòng, thêm sách website và sách ngoài ở Nháp/Đang keep: màn kiểm đúng từng
   dòng; xác nhận xong đơn khớp file, tồn giữ chỗ đúng, ghi chú lý do có mặt.
5. Thêm sách trên web sau lúc xuất rồi nhập file có sửa đơn đó: cuốn mới không bị xóa.
   Dòng đã xuất bị sửa trên web và cũng bị sửa trong file: báo xung đột.
6. Đổi dòng của đơn Đang đóng gói/Hoàn tất trong file: lỗi. Đơn Nháp/Đang keep chuyển trạng
   thái hoặc vào Thùng rác sau lúc xuất, file có sửa đơn đó: lỗi.
7. Nhập lại file vừa nhập (kể cả file chỉ có dòng Thêm): "File này đã được nhập".
8. Lỗi ở một dòng bất kỳ: không đơn nào bị đổi.
9. Xuất lọc theo ngày hoặc một khách: dòng ngoài bộ lọc không bị xét, không bị xóa.
10. Sửa tay sheet `_goc` hoặc cột "không sửa": lỗi rõ ràng.
11. STAFF không thấy nút, API 403. Nguồn khách đúng nhãn ưu tiên của hồ sơ hiện tại.

## 11. Để lại cho builder

Tên endpoint/DTO nhập lại, định dạng `_goc` và mã băm, trang hay hộp thoại, tách logic dùng
chung với `OrderDraftService`, nơi lưu mã lần xuất (ghi chú hay audit), bố cục chi tiết màn
kiểm, số đo hiệu năng.

## Các quyết định do Claude đề xuất (owner kiểm khi duyệt)

- Dòng có sẵn chỉ sửa được Số lượng và Giá bán; đổi tên/lô/thể loại/trọng lượng/ngày bán thì
  sửa trên web hoặc xóa dòng rồi thêm dòng mới.
- Có khách đang lọc thì mặc định xuất khách đó; mặc định tích cả 4 trạng thái.
- Sắp dòng thêm theo mã đơn để từng đơn liền nhau.
- Chỉ thêm sách vào đơn đã có dòng trong file.
- Xung đột xét theo dòng đã xuất, không theo `orders.version`.
- Lý do tự động khi xóa/giảm ở Đang keep; sách ngoài trùng tên website chỉ cảnh báo.
- Nhận ra "file đã nhập" bằng mã lần xuất ghi trong ghi chú đơn, thay cho bảng biên nhận.
