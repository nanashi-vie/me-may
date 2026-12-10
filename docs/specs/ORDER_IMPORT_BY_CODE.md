# Spec Nhập lại đơn theo mã DH (`ORDER-IMPORT-DH-01`)

Trạng thái: **owner duyệt 10/12/2026, chưa viết code**. Khi xong, gộp vào
[ORDER_ITEMS §6](../product/ORDER_ITEMS.md#6-xuất-excel-đơn-hàng-và-nhập-lại-theo-mã-dh-owner-duyệt-0812-thay-phần-nhập-10122026),
bằng chứng vào VERIFICATION/DEV_LOG rồi xóa file này.

Dấu **[owner]** là điều owner đã nói hoặc chọn. Dấu **[đề xuất]** là lựa chọn của agent, owner
đã duyệt cùng spec.

## 1. Mục đích

Chủ coi Excel là sổ chuẩn, sửa trong Excel rồi đưa lên web. Hiện "Nhập lại" chỉ nhận Số lượng
và Giá bán, đổi cột khác thì chặn cả file. Việc cần ngay: sửa Ngày bán của 65 dòng thuộc 24 đơn
Đang keep theo sổ. [owner]

Thành công:
- Nhập theo mã đơn `DH-XXXXXX`; thay đổi trong Excel được nhận. [owner]
- Cuốn web có mà file không có thì **giữ lại**, chủ tự tích cuốn muốn xóa. [owner]
- Sách luôn vào đúng đơn của đúng khách.
- **Bỏ hẳn cách cũ**: không còn sheet `_goc`, mã băm, mã lần xuất, so với lúc xuất, hay chặn "file
  đã được nhập". Chỉ còn một cách: so file với đơn đang có trên web theo mã DH. [owner]

Không làm: tạo đơn hoặc khách từ file, đổi khách/trạng thái của đơn, tiền cọc/thanh toán/ship,
chuyển dòng giữa hai đơn, đổi sách ngoài thành sách website, CSV, ghép đơn theo tên khách.

Coi là hỏng nếu: xóa sách mà chủ không tích; một cuốn bị thêm hai lần; nhập cùng file lần hai
lại tạo thay đổi; dòng bị bỏ qua mà màn hình không nói.

## 2. Các cách đã xét

| Cách | Được | Mất |
|---|---|---|
| **1. So thẳng với đơn trên web theo mã DH (owner chọn)** | Nhận file xuất từ web và file tự làm có cột Mã đơn; file cũ không bị từ chối | File không có Mã dòng phải ghép theo tên sách |
| 2. Chỉ mở thêm cột cho file xuất | Ít việc nhất | Vẫn bắt buộc file xuất, file cũ hơn web bị từ chối |
| 3. Màn riêng đọc sổ keep theo tên khách | Không cần thêm mã DH | Dễ nhầm khách vì hai bên đặt tên khác nhau |

## 3. Đọc file [đề xuất]

- Sheet `Don hang`; không có thì lấy sheet hiện đầu tiên có cột Mã đơn.
- Tìm hàng tiêu đề trong 10 hàng đầu, nhận cột theo **tên**, không theo vị trí; bỏ qua hoa/thường
  và dấu ("Gía bán" vẫn là Giá bán). Bắt buộc có cột Mã đơn và ít nhất một trong Mã dòng, Mã
  sách, Tên sách. Cột khác được bỏ qua.
- Mã đơn nhận `DH-000035`, `ĐH-000035`, `dh-35`.
- Ô công thức lấy kết quả Excel đã tính; kết quả lỗi hoặc chưa tính thì dòng đó báo lỗi.
- Dòng không có Mã dòng, Mã đơn, Mã sách, Tên sách vẫn bỏ qua như dòng tổng.
- Không đọc `_goc`. File xuất trước bản này còn sheet đó thì bỏ qua như mọi sheet thừa, vẫn nhập
  được.
- Giữ: `.xlsx`, ≤ 10 MiB, ≤ 2000 dòng, bộ kiểm XLSX, gate tần suất, chỉ OWNER.

## 4. Tìm đúng sách trong đơn [đề xuất]

Trong từng đơn, mỗi dòng web ghép tối đa một dòng file, theo thứ tự:

1. **Mã dòng** nếu file có cột này và dòng đó đang thuộc đúng Mã đơn. Cột vẫn có trong file xuất
   để phân biệt hai cuốn cùng tên và để sửa được Tên sách; không bắt buộc.
2. **Mã sách** `MM-…`.
3. **Tên sách** giống nhau sau `TitleMatch.normalize`. Nhiều dòng cùng tên thì ưu tiên dòng giống
   giá, rồi giống ngày, rồi dòng thêm trước.
4. Không thấy: **thêm mới**.

Dòng thêm mới có tên gần giống (`TitleMatch.score ≥ THRESHOLD`) một cuốn chưa ghép trong cùng
đơn là **nghi trùng**: mặc định không tích, chủ tích thì mới thêm. Dòng có Mã dòng mà web đã xóa
cũng phải tích mới thêm lại.

**Kiểm tra khách:** file có Mã khách mà khác khách của đơn thì dòng báo lỗi. Chỉ có Tên khách và
không khớp tên lẫn nguồn khách trên web thì cảnh báo ở đầu đơn, không chặn.

## 5. Cột nào được nhận

| Cột | Sách ngoài | Sách website (MM) |
|---|---|---|
| Ngày bán, Số lượng, Giá bán, Trọng lượng | Nhận | Nhận |
| Tên sách | Nhận khi ghép bằng Mã dòng | Giữ tên kho sách, có cảnh báo |
| Lô, Thể loại | Nhận | Giữ nguyên, có cảnh báo |
| Mã sách | Không đổi được ở dòng có sẵn, báo lỗi | Như bên |
| Tên khách, Nguồn khách, Trạng thái | Không nhập | Không nhập |

[đề xuất] Quy tắc chung:
- **Ô trống nghĩa là giữ giá trị trên web.** Muốn xóa Lô/Thể loại thì sửa trên web.
- Thể loại không có trong danh sách: giữ giá trị web và cảnh báo, không chặn dòng.
- Dòng thêm mới: thiếu Số lượng thì là 1; thiếu Ngày bán thì là hôm nay; bắt buộc Giá bán (0
  được); sách ngoài bắt buộc Tên sách và Trọng lượng.
- Trang không tự đoán bộ nhiều cuốn từ tên sách.

## 6. Nhận hay bỏ qua [đề xuất]

- Chỉ sửa đơn **Nháp** và **Đang keep**. Dòng thuộc đơn Đang đóng gói/Hoàn tất mà khác web thì
  bỏ qua kèm lý do; dòng giống web thì không nhắc.
- Dòng lỗi **không còn chặn cả file**: dòng đó bị bỏ qua, các dòng khác vẫn nhập được. Lỗi gồm:
  mã đơn không tồn tại, đã hủy/hoàn hoặc trong Thùng rác; Mã dòng lặp hoặc thuộc đơn khác; sai
  khách; số không hợp lệ; ngày bán sau hôm nay; Mã sách không tồn tại.
- File cũ hơn web: **lấy theo Excel**. Web không biết file xuất lúc nào nên không cảnh báo riêng;
  chủ nhìn cột "cũ → mới", trong đó "cũ" là giá trị đang có trên web lúc kiểm tra. [owner]
- Không đủ tồn khi xác nhận: hoàn lại toàn bộ lần nhập và chỉ ra dòng gây lỗi, như hiện nay.

## 7. Màn Nhập lại

Giữ trang `/admin/orders/nhap-doi-chieu`, hai bước như cũ. Không cho sửa ô ngay trên web.

```text
2. Xem thay đổi
Tổng: 24 đơn · 65 sửa · 1 thêm · 0 xóa · 2 dòng bỏ qua

┌ Khách A · TikTok · nick-a · KH-000001 ───────────────────────┐
│ DH-000001 · Đang keep                                        │
│ ~ Sửa   Sách một      Ngày bán 30/11 → 18/11                 │
│ ~ Sửa   Sách hai      Ngày bán 30/11 → 19/11 · Giá 20k → 25k │
│ + Thêm  [ ] Sách ba atlas ×1 45.000đ                         │
│           ! Có thể là "Sách ba" đã có trong đơn              │
│ Web có, file không có (giữ lại nếu không tích):              │
│   [ ] Xóa  Sách bốn ×1 50.000đ · Ngày bán 10/12              │
│ Không đổi: 12 dòng                                           │
└──────────────────────────────────────────────────────────────┘
Dòng bị bỏ qua
  Dòng 40 · Mã đơn: Đơn DH-000099 không tồn tại.
[ Nhập 65 thay đổi, bỏ qua 2 dòng ]
```

- "Web có, file không có" chỉ xét đơn có ít nhất một dòng trong file, và chỉ đơn Nháp/Đang keep.
  Đơn vắng hẳn trong file không bị đụng tới. Không tích sẵn. Thay quy tắc cũ "mất Mã dòng = Xóa".
  [owner]
- Có tích xóa thì hỏi lại "Sẽ xóa N cuốn khỏi M đơn" trước khi nhập.
- Số trên nút và dòng tổng đổi theo ô tích. Không còn thay đổi nào thì tắt nút.

## 8. Backend

- Giữ hai endpoint. `preview` thêm vào mỗi đơn: danh sách cuốn web có/file không có, cờ nghi
  trùng, cảnh báo đơn; mỗi thay đổi có giá trị trước/sau của từng cột. `issues` là dòng bị bỏ qua.
- `confirm` thêm `removeItemIds` và `addRows` (dòng nghi trùng đã tích). Giá trị không nằm trong
  danh sách của preview thì trả 400.
- `confirm` khóa đơn theo id, lập lại kế hoạch rồi so fingerprint. Fingerprint gồm version đơn, thay đổi, giá
  trị trước, cuốn web thừa và dòng bỏ qua; đơn vừa đổi thì 409 "Đơn vừa thay đổi, kiểm tra lại".
- Một transaction, giữ thứ tự nhả tồn trước rồi giữ tồn sau, mọi thay đổi qua `OrderDraftService`
  để có audit và giữ tồn.
- Bỏ chặn `already_imported`: nhập lại cùng file tự ra "không có thay đổi" vì dòng đã thêm được
  ghép theo mã/tên. Mã yêu cầu chống trùng sinh từ **fingerprint**.
- Ghi chú `RECONCILE_IMPORT` trên mỗi đơn có thay đổi; lý do "Nhập Excel theo mã đơn · dd/MM HH:mm"
  (giờ xác nhận).
- File xuất: bỏ sheet `_goc`, giữ 14 cột của `Don hang`; ô nhận sửa theo mục 5 để trắng, còn lại
  xám. Xóa code chỉ phục vụ cách cũ (`Meta`, `Line.cells/fromCells`, `hash`, `VERSION`, `BASE`).
- Không migration, không dependency mới.

Sửa Ngày bán làm đổi card Sách bán/Tiền sách/Khối lượng và bộ lọc theo ngày của các ngày cũ.
Doanh thu ở Tổng quan không đổi vì tính theo ngày Hoàn tất.

### 8.1 Sách ngoài trùng tên sách web

- Bỏ ô "Lý do vẫn dùng sách ngoài" ở hộp Thêm/Sửa sách, chỉ còn ô tích xác nhận. Lý do cũ chỉ được
  lưu, không hiện ở màn nào và không vào nhật ký. [owner]
- Chỉ hỏi khi **thêm** sách hoặc **đổi tên** sách. Sửa ngày, giá, số lượng, trọng lượng, lô, thể loại
  mà giữ nguyên tên thì không kiểm trùng nữa, ở cả hộp sửa và Nhập lại. [đề xuất]
- Không hiện lại hoặc xóa lý do cũ trong database; cột cũ không còn được đọc hoặc ghi, không migration.

## 9. Tiêu chí nghiệm thu

1. File xuất chỉ đổi Ngày bán của đơn Đang keep: preview ra đúng số dòng sửa, 0 thêm, 0 xóa; sau
   khi nhập, tồn kho, tiền và dấu đã đối chiếu sách không đổi.
2. File đã sửa 65 ngày trên máy owner: 65 sửa, 24 đơn, nếu web chưa đổi gì từ lúc xuất. File này còn sheet `_goc`.
3. Nhập lại cùng file: "File không có thay đổi"; sửa thêm trên file đó rồi nhập tiếp được.
4. File tự làm chỉ có Mã đơn, Tên sách, Ngày bán, Giá bán: ghép theo tên, cột thiếu giữ giá trị web.
5. Cuốn web có, file không có: không tích thì còn nguyên; tích thì xóa đúng dòng và nhả tồn.
6. Tên gần giống không tự thêm. Hai dòng cùng tên trong một đơn không bị ghép lẫn khi có Mã dòng.
7. Sai Mã khách hoặc mã DH không tồn tại: dòng đó bỏ qua, dòng khác vẫn nhập, màn hình nêu lý do.
8. File cũ hơn web: xem trước ghi giá trị web hiện tại ở bên "cũ", xác nhận thì theo Excel. Web đổi
   giữa xem trước và xác nhận: 409. File xuất mới không còn sheet `_goc`.
9. Thiếu tồn ở một dòng: không dòng nào được ghi. Hai lần xác nhận cùng lúc chỉ ghi một lần.
10. Hộp Thêm/Sửa sách: tên trùng hẳn sách web thì tích là lưu được, không có ô lý do; giữ nguyên tên
    thì sửa ngày/giá không bị hỏi, kể cả khi sách web được thêm hoặc sửa sau đó.
11. STAFF nhận 403. Đơn Đang đóng gói/Hoàn tất không bị sửa.

## 10. Phạm vi sửa và điều kiện

- Backend `vn.memay.order`: `OrderImportReader`, `OrderImportPlanner`, `OrderImportService`,
  `OrderImportDtos`, `OrderImportController`, `OrderExcelFormat`, `OrderExcelExport` và test.
- Frontend `orders/order-import/`, kiểu dữ liệu trong `order-models.ts`, lời gọi trong `order-api.ts`.
- `ORDER-PACK-PIN-01` đã vào `dev` (`b021e12`); làm ở branch `claude/order-import-dh` từ `dev`.
  [Plan](ORDER_IMPORT_BY_CODE_PLAN.md).
- Dữ liệu test là dữ liệu giả, không đưa file của khách vào repo.
