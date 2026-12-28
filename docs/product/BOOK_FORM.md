# Form sách trong quản trị

Trang Thêm sách và Sửa sách (`features/admin/books/book-editor`). Kiểu ô nhập, nút và bảng chung ở
[DESIGN](DESIGN.md), quy tắc xuất bản và hàng chờ thiếu thông tin ở [CATALOGUE](CATALOGUE.md), ảnh ở [IMAGES](IMAGES.md).

## Trường và quy tắc

Cột nội dung chính: chọn/thả nhiều file tối đa8ảnh  lên đầu form tạo/sửa, mặc định FRONT/BACK/SPINE/INSIDE_1..INSIDE_5, alt text, bìa trước làm thumbnail → tên sách, ISBN, NXB/tác giả, ngôn ngữ → chọn một thể loại, mọi thể loại ngoài Board book có lựa chọn Paperback hoặc Hardcover → khoảng giá từ–đến, trọng lượng gram, đơn giá/kg optional, tồn gộp/ghi chú riêng optional và các thông tin còn lại. Có thể nhập thông tin trong khi ảnh đang upload. Publication, khả dụng dẫn xuất từ tồn, version/cập nhật và sửa/preview/ẩn/hiện theo quyền; hai nút lưu nằm cuối form; xác nhận bộ ảnh khi xuất bản.

Mã bất biến sau khi tạo. Lưu chưa công khai dùng ARCHIVED, không có DRAFT. Đăng sách yêu cầu tên, khoảng giá nguyên dương, trọng lượng gram nguyên dương, thể loại, kiểu bìa trừ Board book, 2–8 ảnh có FRONT/BACK đã kiểm tra. Upload tạm24giờ không sinh sách/mã; hết hạn giữ form/file để tạo lại phiên. Retry final giữ cùng payload để tránh tạo trùng. Sách ẩn có thể lưu thiếu kiểu bìa. Có lựa chọn mức đọc “Chưa xác định”; mức đọc/link video không chặn publish. Có lỗi phải nêu trường/ảnh nào và giữ dữ liệu người dùng vừa nhập. Rời form chưa lưu có cảnh báo. Version conflict không ghi đè; cho tải bản mới và đối chiếu thay đổi. Upload có progress/lỗi từng ảnh; không báo lưu hoàn tất khi ảnh chưa gắn vào cuốn.

### Nhập giá theo kg và tồn gộp — duyệt06/11

- Ngôn ngữ mới mặc định Tiếng Anh, không điền đè sách cũ. VND input giữ model
  nguyên, dấu phân nhóm/caret. DATA giữ công thức +15% và làm tròn lên nghìn.
- Hai giá tự tính khi user đổi U/W, vẫn sửa tay; không tính khi load/upload.
- Một ô tồn mặc định1, max từ stockLimit; tên trùng không tự gộp hoặc tăng tồn.
- Ghi chú nội bộ optional≤4000, không cần để publish; không hiển thị public.
- Cảnh báo tên trùng dùng has-error của field hiện hành (nhãn/viền đỏ/icon/helper),
  nhưng không setErrors hoặc khóa save/publish; ưu tiên validation thật.
- Nội dung: “Tên sách đã tồn tại. Vui lòng kiểm tra sách đã có trước khi thêm mới.”
- Lookup300ms, hủy stale response, loại ID đang sửa. Lỗi mạng báo chưa kiểm tra,
  vẫn lưu được; helper aria-describedby/live hỗ trợ đọc màn hình.
- Public bỏ selector và Tình trạng thực tế; enquiry không có tên/ID biến thể,
  vẫn kiểm giá trước copy; không phân biệt còn/hết (10/12).
- Ảnh chung không hứa tình trạng mọi bản; tiệm chốt bản và giá qua tin nhắn.
- Wishlist theo mục sách; không giữ kho/đồng bộ thiết bị. Quyền quản trị giữ nguyên.

### Bố cục form nhập sách (cập nhật06/11)

- Khung form `.book-form` thu gọn `max-width: 780px` với Grid 20 cột (`repeat(20, minmax(0, 1fr))`):
  - Hàng 1: Tên sách (`span 15`, ~75%) · ISBN (`span 5`, ~25%).
  - Hàng 2: Nhà xuất bản (`span 8`, 40%) · Tác giả (`span 7`, 35%) · Ngôn ngữ (`span 5`, 25%).
  - Hàng 3: Thể loại (`span 14`, 70%) · Trọng lượng sách (g) (`span 6`, 30%).
  - Hàng 4: Đơn giá/kg (`span 8`) · Giá từ (`span 6`) · Giá đến (`span 6`).
  - Một ô tồn gộp, `max-width: 180px`; không có nút thêm/tên biến thể.
  - Ghi chú nội bộ optional và Mô tả sách: 100% khung 780px.
  - Meta row: Trình độ đọc tham khảo (`7fr`, 35%) · Link video đọc sách (`13fr`, 65%).
  - Panel ảnh: Bỏ câu thừa "Các biến thể dùng chung bộ ảnh; tiệm xác nhận ảnh/video đúng bản khi khách hỏi.".

## Xem ảnh và phản hồi khi nhập sách —30/10

Grid quản trị dùng thumbnail320, khung220px/contain ổnđịnh và chỉtải khi vào
viewport. Nút “Xem ảnh lớn” giữ preview1280 choOWNER/STAFF đượcphép đọc;
dialog hỗtrợ Escape/đóng/trảfocus. Trạngthái đangtảipreview/lỗipreview/tảilại
riêng với đangupload/đãupload; lỗixemảnh khôngbiến thành lỗitạo sách.
Taxonomy có làm mới thủcông; lịch sử chỉtải khi mở. Đăngthànhcông
đi thẳng sang bảnresponse chínhthức, không GET lại ngay khi handoff còn hợp lệ.
Mất phản hồi vẫn thửlại cùng lầnđăng, không tựtạo cuốn thứhai.

## Lưu/xuất bản, nhóm ảnh và tags —06/11/2026

- Mới/ARCHIVED: “Lưu thay đổi” secondary trái và “Lưu và xuất bản” đỏ primary phải,
  grid50:50 cùng cao48px. PUBLISHED: một “Lưu thay đổi” toàn chiều rộng; giữẨn sách,
  bỏ nútXuất bản trùng bên dưới. Trạng thái gần nút: Chưa từng xuất bản/Đang ẩn/Đã xuất bản.
- Save-only cho thiếu metadata ở ARCHIVED; publish mới kiểm đủ và checkbox đúngảnh.
  Đang lưu khóa thao tác xung đột, loading theo hành động, lỗi giữform/ảnh.
  Kết quả chưa rõ phải kiểm session/book trước retry, không tự báo xuất bản.
- Một nhóm tối đa tám ảnh. Chọn nhiều file, thay/gỡ ảnh, đổi vai trò, xem lớn,
  thử lại và chỉnh metadata. Khi xuất bản, tất cả ảnh ACTIVE hiển thị cùng sách.
- Fieldset “Đặc điểm sách” checkbox, đếm n/3; chọn tối đa3, nút “Đặt nổi bật”
  đưa tag chọn lên đầu, không cần drag. Không tự gắn theo tên hoặc thể loại.
- Preview mô phỏng khách với tất cả ảnh ACTIVE và tags; ghi chú và nguồn ảnh chỉ ở admin.
- Hai ảnh bổ sung có checkbox **Hiện trên trang sách**, mặc định tắt.

## Hàng chờ

- Trang sửa sách có hàng chờ ghim bên phải trên desktop. Màn hình hẹp mở
  hộp thoại qua nút Chưa xuất bản. Danh sách lọc sách Ẩn chưa từng đăng,
  hỗ trợ tìm tên/mã và phân trang.
- **Xuất bản và mở cuốn tiếp theo** chuyển cuốn sau khi xác nhận ghi
  thành công. Chọn cuốn đầu tiên trong hàng chờ theo thứ tự cập nhật mới
  nhất và ID giảm dần, bỏ qua từ khóa trong panel. Hàng chờ hết hoặc tải lỗi
  thì ở lại. **Lưu và xuất bản** ở lại cuốn hiện tại. Đổi cuốn dùng kiểm
  tra thay đổi chưa lưu và thao tác ảnh đang chạy.
