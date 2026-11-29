# Xuất Excel toàn bộ sách và nhập lại để sửa đồng loạt — thiết kế

Ngày 29/11/2026. Trạng thái: **owner duyệt 29/11/2026**. Khi duyệt, spec này bổ sung
cho [import CSV/XLSX](../product/BOOK_IMPORT.md): thay quyết định "chỉ tạo
mới, không sửa sách đã có" bằng chế độ cập nhật theo mã ở định dạng V5.

## 1. Mục đích

Yêu cầu của chủ tiệm: "xuất để chỉnh lại hết được tất cả các cột. File import
sao thì export y chang vậy. Tải sách ra, chỉnh hết xong import lại, đỡ thao
tác web thoát ra thoát vô." Hiện có khoảng 687 sách thật. Những cột thường
sửa hàng loạt: thể loại, đặc điểm, link video, trình độ đọc, và các cột
tương tự.

Import hiện tại không đáp ứng được việc này: chỉ tạo sách Ẩn mới, chặn tên
trùng với danh mục, tối đa 100 dòng, và V4 chỉ có 8 cột, không có mã sách.

## 2. Mục tiêu, ngoài phạm vi, điều không được xảy ra

Mục tiêu:
- OWNER bấm **Xuất Excel** ở `/admin/sach` để tải một file `.xlsx` chứa tất
  cả sách chưa bị xóa (Ẩn và Công khai), mỗi sách một dòng, đủ cột sửa được.
- OWNER sửa file trong Excel rồi đưa vào nút **Import sách** sẵn có. Dòng có
  mã thì cập nhật sách đó. Dòng không có mã thì tạo sách Ẩn mới như hiện nay.
- File xuất ra và file mẫu (template) dùng cùng một định dạng V5.

Ngoài phạm vi:
- Ảnh (không xuất, không nhập).
- Xuất bản, ẩn hoặc hiện sách qua file. Trạng thái chỉ để xem.
- Xóa sách qua file. Dòng bị bỏ khỏi file thì sách giữ nguyên.
- Đơn, khách, keep, audit.
- Xuất CSV và xuất theo bộ lọc của danh sách: bản đầu chỉ xuất XLSX toàn bộ.
- Sửa ô trên web như bảng tính.

Điều không được xảy ra (dù chạy "đúng kỹ thuật"):
- File cũ ghi đè lên thay đổi mới hơn trên web hoặc từ đơn hàng (ví dụ làm
  sống lại tồn của cuốn vừa bán).
- Lô cập nhật chỉ ghi được một phần.
- Sách đang Công khai bị sửa thành dữ liệu không hợp lệ để công khai, hoặc
  sách Ẩn lộ ra public.
- Mở và lưu lại file mà không sửa gì vẫn tạo ra thay đổi: số 0 đầu ISBN bị
  mất, số bị đổi thành ngày, nhãn bị đổi mã, giá bị tính lại.
- STAFF tải được file có sách Ẩn và ghi chú nội bộ.

## 3. Hướng đã cân nhắc

| Hướng | Đánh đổi | Kết quả |
|---|---|---|
| A. Một định dạng V5 đủ cột dùng chung cho xuất và nhập; có mã thì cập nhật, không mã thì tạo mới | Đúng ý "y chang", chỉ một nút, một file. Phải mở rộng bộ import và nâng giới hạn số dòng. | **Owner chọn 29/11/2026** |
| B. Chức năng "Cập nhật hàng loạt" riêng, không đụng import tạo mới | Ít rủi ro hồi quy, nhưng có hai định dạng và hai nút, chủ dễ nhầm. | Không chọn |
| C. Chỉ xuất và nhập các cột hay sửa | Nhỏ và an toàn nhất, nhưng trái với yêu cầu "tất cả các cột". | Không chọn |

## 4. Định dạng V5

Sheet `Sach`, header ở hàng 1, mỗi dòng sau là một sách. Nhận diện bằng bộ
header đúng như bảng dưới (được đổi thứ tự cột). Các quy tắc thiếu, trùng
hoặc lạ cột giữ như V1–V4. Giá trị dạng nhãn dùng nhãn tiếng Việt như
dropdown hiện hành; mã chuẩn cũng được nhận. Nhiều giá trị trong một ô ngăn
bằng `;`.

| Header | Sửa được | Ghi chú |
|---|---|---|
| ma_sach | Khóa | Mã MM. Trống thì tạo sách mới. Không sửa mã qua file. |
| phien_ban | Khóa | `version` lúc xuất, dùng để phát hiện xung đột. Trống khi dòng mới. |
| trang_thai | Chỉ xem | Ẩn / Công khai / Chưa xuất bản. Bỏ qua khi nhập. |
| ten_sach | Có | Như form, kiểm trùng tên. |
| isbn, nha_xuat_ban, tac_gia, ngon_ngu | Có | Ô dạng text, giữ số 0 đầu. |
| the_loai, kieu_bia | Có | Dropdown, luật bìa như form. |
| dac_diem | Có | 0–3 nhãn đặc điểm đang active, giữ thứ tự. |
| do_tuoi, trinh_do_doc, link_video, bo_suu_tap | Có | Bộ sưu tập bằng slug active như V2. |
| mo_ta_sach | Có | Mô tả public, giữ xuống dòng. |
| trong_luong_g, don_gia_kg, gia_tu, gia_den | Có | Số nguyên VND/gram, xem mục 6. |
| ton_kho | Có | Tổng tồn gộp, như ô tồn trong editor. |
| tinh_trang | Có | Mã legacy, để trống được. |
| ghi_chu_noi_bo | Có | conditionNote, chỉ admin. |
| thung | Có | Số thùng lưu trữ đã tồn tại. |

Danh sách cột cuối cùng do builder đối chiếu với các trường mà form sửa sách
đang cho sửa (BookUpdate và Options). Trường nào form cho sửa mà bảng trên
thiếu thì thêm vào; cột không có trong form thì không thêm.

File xuất: cố định hàng header, cột Khóa và Chỉ xem tô nền xám và đặt lên
đầu, dropdown cho cột nhãn đơn, ô text cho mã/ISBN/số, mô tả wrap. Tên file
`me-may-sach-YYYYMMDD-HHmm.xlsx` theo giờ Asia/Ho_Chi_Minh. Template mặc
định đổi sang V5 với header rỗng. V1–V4 vẫn nhận như cũ, không đổi
fingerprint hay biên nhận cũ.

## 5. Luồng nhập V5

Giữ nguyên các bước hiện có: chọn file → Kiểm tra file → rà soát → Kiểm tra
lại → Xác nhận. Kiểm toàn file, còn lỗi thì chặn cả lô. Preview không ghi
DB. Fingerprint, biên nhận, gate, CSRF và no-store giữ như cũ.

Mỗi dòng V5 được xếp vào một trong ba nhóm:
- **Mới** (không mã): tạo sách Ẩn như V4, kể cả kiểm trùng tên. Áp thêm các
  cột V5 được ghi (tồn, đặc điểm, thùng…).
- **Sửa** (có mã, ít nhất một ô khác giá trị hiện tại): cập nhật.
- **Không đổi** (có mã, mọi ô sửa được bằng giá trị hiện tại): bỏ qua, không
  ghi, không audit, không tăng version.

So sánh trên giá trị đã chuẩn hóa: trim, nhãn → mã, thứ tự tập hợp với tuổi
và bộ sưu tập, giữ thứ tự với đặc điểm. Ô trống với giá trị null là bằng
nhau. Xuất ra rồi nhập lại ngay, không sửa gì, phải ra 0 dòng Sửa.

Lỗi theo dòng/cột (chặn cả lô):
- Mã không tồn tại, sách đã vào Thùng rác, mã trùng trong file.
- **Xung đột**: dòng Sửa có `phien_ban` khác version hiện tại. Thông báo nói
  rõ cuốn này đã đổi sau lúc xuất (sửa trên web hoặc có đơn). Cách xử lý:
  xóa dòng đó khỏi file hoặc xuất lại. Dòng Không đổi không bị coi là xung
  đột dù version khác.
- Giá trị không hợp lệ theo validation hiện hành. Sách đang Công khai phải
  qua validation như khi lưu từ editor.
- Dòng Mới có tên trùng với sách khác (trong file hoặc danh mục), như V4.

Hai quy tắc dưới đây bám theo editor *(quyết định của Claude)*:
- **Tên trùng ở dòng Sửa chỉ là cảnh báo, không chặn.** Editor hiện chỉ cảnh
  báo trùng tên mà vẫn cho lưu, nên danh mục thật có thể đã có tên trùng.
  Chỉ kiểm khi `ten_sach` đổi; tên không đổi thì không kiểm.
- **Giá trị bằng đúng giá trị đang lưu luôn được nhận**, dù hiện không còn
  hợp lệ: bộ sưu tập/đặc điểm inactive, mã legacy, thùng đã mất, text cũ vượt
  luật. Reader so với giá trị đang lưu trước, chỉ validate những ô đã đổi
  theo luật nhập hiện hành. Riêng sách Công khai vẫn qua validation lưu của
  editor như khi chủ bấm Lưu trên web; lỗi đó báo đúng dòng. Khi xuất, giá
  trị không còn nhãn active thì ghi mã thô để nhập lại khớp. Builder đếm các
  trường hợp này trên bản sao dữ liệu thật và ghi vào biên bản.

Preview hiển thị: số dòng Mới, Sửa, Không đổi, Lỗi. Với mỗi dòng Sửa, liệt
kê mã, tên, và từng ô đổi (cũ → mới), đánh dấu sách đang Công khai. Lỗi hiện
như hiện nay.

Xác nhận: một transaction cho cả lô. Mỗi dòng Sửa đi qua đúng đường cập
nhật của editor (`BookCommandService.update` với options phù hợp, media
null) để dùng chung validation, khóa dòng, kiểm version, tính availability
và audit. Audit ghi nguồn import và batchId. Dòng Mới đi theo đường tạo của
import. Lỗi ở bất kỳ dòng nào thì rollback toàn bộ. Biên nhận lưu các sách
tạo mới và các sách đã sửa. Retry cùng file sau khi commit trả lại biên
nhận cũ, không báo xung đột giả.

## 6. Quy tắc dữ liệu cần chốt

- Giá: `gia_tu`/`gia_den` lưu đúng như file. Nếu dòng đổi `don_gia_kg` hoặc
  `trong_luong_g` nhưng giữ nguyên hai giá so với hiện tại, backend tính lại
  hai giá theo công thức form, giống V4. Nếu chủ tự đổi giá thì giữ giá chủ
  nhập. *(Quyết định của Claude, chủ có thể sửa.)*
- Tồn: `ton_kho` là tổng tồn gộp. Sách legacy nhiều biến thể dùng cùng quy
  tắc với ô tồn của editor. Đổi tồn thì availability tính lại như editor.
- Không đổi mã, trạng thái xuất bản, publishedAt hay ảnh.

## 7. Quyền, giới hạn, hiệu năng

- Xuất và nhập chỉ dành cho OWNER (file có sách Ẩn và ghi chú nội bộ).
  Endpoint `GET /api/v1/admin/book-imports/export`, `Cache-Control: no-store`,
  STAFF trả 403. Không log nội dung ô.
- Giới hạn V5: tối đa 2000 dòng. Kích thước file và ngân sách XML giải nén
  nâng vừa đủ cho file xuất thật của khoảng 700 sách có mô tả, cộng biên độ
  khoảng gấp 3. Builder đo file xuất từ dữ liệu cỡ thật rồi chốt số và ghi
  vào BOOK_IMPORT. V1–V4 giữ giới hạn cũ.
- Đo preview và confirm với 700 dòng, trong đó khoảng 100 dòng Sửa. Nếu
  chậm, tối ưu bằng cách nạp dữ liệu hiện tại theo lô cho phần so sánh,
  không bỏ audit hay validation. Ghi số đo vào biên bản kiểm chứng.

## 8. Giao diện

- `/admin/sach`: nút **Xuất Excel** cạnh **Import sách**, chỉ OWNER thấy.
  Bấm thì tải file. Lỗi mạng hoặc 401 hiện thông báo, không reload trang.
- Trang import: thêm khối tóm tắt Mới/Sửa/Không đổi và bảng thay đổi cũ →
  mới, cuộn được với khoảng 700 dòng. Admin desktop-first, giữ style bảng
  hiện có.

## 9. Tiêu chí nghiệm thu

- Xuất 687 sách thật trên môi trường QA/local có bản sao dữ liệu, rồi nhập
  lại ngay không sửa: 0 dòng Sửa, không lỗi. Mở trong Excel, lưu, nhập lại:
  vẫn 0 dòng Sửa (ISBN số 0 đầu, mô tả nhiều dòng, nhãn tiếng Việt).
- Sửa thể loại, đặc điểm, video, trình độ, tuổi, bộ sưu tập, giá, tồn, thùng
  ở vài dòng: preview đúng cũ → mới. Confirm ghi đúng, có audit nguồn import,
  public chỉ đổi với sách Công khai.
- Sửa một cuốn trên web (hoặc đổi tồn qua đơn) sau khi xuất, rồi nhập file có
  dòng đó bị sửa: lỗi xung đột đúng dòng, DB không đổi. Xóa dòng đó: nhập
  được.
- Dòng không mã tạo sách Ẩn như V4. Mã sai, mã trùng, sách trong Thùng rác,
  tên trùng, giá trị sai: lỗi đúng dòng/cột, DB không đổi.
- Lỗi giữa lô rollback toàn bộ. Retry cùng file sau commit trả biên nhận cũ.
- STAFF bị chặn xuất và nhập. Sách Ẩn không lộ ở public/SSR.
- File V1–V4 cũ và biên nhận cũ vẫn chạy như trước.
- Backend và frontend tests pass, browser QA luồng xuất → sửa → nhập. Không
  thử trên dữ liệu bán thật online, không tự deploy hoặc migrate online.

## 10. Để builder quyết

Cách tách code (reader V5, bộ so sánh, writer xuất), migration cho biên nhận
sửa (thêm cột chế độ hoặc bảng item cập nhật), tên lớp, định dạng chi tiết
của bảng thay đổi, cách nạp dữ liệu hiện tại theo lô.
