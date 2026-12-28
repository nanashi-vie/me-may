# Form sách trong quản trị

Trang Thêm sách và Sửa sách (`features/admin/books/book-editor`). Kiểu ô nhập, nút và bảng chung ở
[DESIGN](DESIGN.md), quy tắc xuất bản và hàng chờ thiếu thông tin ở [CATALOGUE](CATALOGUE.md), ảnh ở [IMAGES](IMAGES.md).
Bố cục dưới đây được owner duyệt 27–28/12/2026 (`ADMIN-COMPACT-01`), thay bố cục 06/11.

## Bố cục

- Một trang, không chia tab. Thứ tự: thanh dính, Ảnh, Thông tin chính, Giá và kho, Phân loại, Nội dung,
  Lịch sử thay đổi (gập sẵn, chỉ tải khi mở). Trang Thêm sách dùng cùng bố cục, không có hàng chờ và lịch sử.
- **Thanh dính** đầu trang: quay lại, tên sách đã lưu, mã, trạng thái (Chưa từng xuất bản, Đang ẩn, Đã xuất bản),
  Còn hàng/Hết hàng, nút lưu và menu ⋮. Trên điện thoại tên cuộn theo trang, hai nút lưu ghim ở đáy màn hình.
- **Nút lưu**: sách chưa công khai có `Lưu` và `Lưu và xuất bản`; sách đang công khai chỉ có `Lưu`.
- **Menu ⋮**: `Lưu và quay lại`, `Xem trước` (bản đã lưu, tab mới), `Ẩn sách` (chỉ sách đang công khai, hỏi lại
  trước khi ẩn, còn thay đổi chưa lưu thì báo lưu trước). STAFF chỉ thấy `Xem trước`.
- **Thông tin chính**: tên, ISBN, NXB, tác giả, ngôn ngữ. **Giá và kho**: trọng lượng, đơn giá/kg, giá từ, giá đến,
  tồn kho, nơi lưu trữ và `Thêm thùng`. **Phân loại**: thể loại kèm kiểu bìa, trình độ đọc, rồi độ tuổi,
  đặc điểm và chủ đề là các viên bấm. **Nội dung**: mô tả, ghi chú nội bộ, link video.
- Mỗi thẻ là Grid 20 cột, đổi theo độ rộng của form (container query) vì cột hàng chờ mở hoặc gập được.
- Sách có 3 ảnh ở cửa sổ 1440×800 cao khoảng 1.600px (trước đó 3.426px).
- Không có nút làm mới thể loại, chủ đề: thêm chủ đề ở tab khác thì tải lại trang form.

## Trường và quy tắc

- Mã bất biến sau khi tạo. Lưu chưa công khai dùng ARCHIVED, không có DRAFT.
- Xuất bản cần tên, khoảng giá nguyên dương, trọng lượng gram nguyên dương, thể loại, kiểu bìa trừ Board book,
  2–8 ảnh có bìa và lưng, và ô xác nhận bộ ảnh ở cuối khối Ảnh. Sách ẩn có thể lưu thiếu. Mức đọc và link video
  không chặn xuất bản. Sách cũ đang công khai thiếu trọng lượng hoặc kiểu bìa vẫn lưu được, nhưng không được xóa
  giá trị đã có.
- Sách mới cần ít nhất tên hoặc một ảnh thì mới lưu được.
- Upload tạm 24 giờ không sinh sách/mã; hết hạn giữ form/file để tạo lại phiên. Có thể nhập thông tin trong khi ảnh
  đang tải, nhưng lưu phải chờ ảnh tải xong.
- Ngôn ngữ mới mặc định Tiếng Anh, không điền đè sách cũ. VND input giữ model nguyên, dấu phân nhóm và con trỏ.
  Công thức giá (+15%, làm tròn lên nghìn) ở [DATA](../context/DATA.md).
- Hai giá tự tính khi đổi trọng lượng hoặc đơn giá/kg, vẫn sửa tay được; không tính khi mở trang hay tải ảnh.
- Một ô tồn gộp, mặc định 1, tối đa theo `stockLimit`; tên trùng không tự gộp hoặc tăng tồn.
- Ghi chú nội bộ tối đa 4000 ký tự, chỉ ở admin. Ảnh chung không hứa tình trạng mọi bản; tiệm chốt bản và giá qua tin nhắn.
- Đặc điểm: tối đa 3, có đếm n/3. ★ là đặc điểm hiện trên thẻ sách; bấm ☆ để đưa đặc điểm khác lên thay.
  Không tự gắn theo tên hoặc thể loại.
- Trang xem trước mô phỏng trang khách với tất cả ảnh ACTIVE và đặc điểm; ghi chú và nguồn ảnh chỉ ở admin.
- Trang khách không có chọn biến thể hay Tình trạng thực tế; lời hỏi mua không có tên/ID biến thể, vẫn kiểm giá trước
  khi chép, không phân biệt còn/hết (10/12). Wishlist theo mục sách, không giữ kho.
- Tên trùng: ô Tên sách đỏ với câu “Tên sách đã tồn tại. Vui lòng kiểm tra sách đã có trước khi thêm mới.”, không
  khóa lưu hay xuất bản. Tra sau 300ms, bỏ phản hồi cũ và ID đang sửa; lỗi mạng báo chưa kiểm tra được, vẫn lưu được.

## Báo thiếu và báo lỗi

- Mọi thông báo dùng [toast chung](DESIGN.md#trạng-thái-ux-dùng-chung): xanh khi xong, đỏ khi thiếu hoặc lỗi. Trên form
  này toast nằm dưới thanh dính để không che nút lưu.
- Bấm `Lưu và xuất bản` khi còn thiếu: toast nêu đủ các mục theo thứ tự trên trang, ví dụ “Còn thiếu: ảnh lưng, xác nhận
  bộ ảnh, giá từ.”, tô đỏ từng ô, cuộn tới và đặt con trỏ ở mục đầu tiên. Ô hết đỏ ngay khi điền. Giá trị sai thì
  “Kiểm tra lại: …”. Lỗi từng trường do backend trả về cũng nêu tên trường.
- Nút lưu không mờ khi còn thiếu hoặc ảnh đang tải; bấm vào thì toast nói lý do. Chỉ khóa khi đang tải hoặc đang lưu,
  hoặc chưa rõ kết quả lần lưu trước.
- Chỉ những tình huống có việc phải làm mới có khung trong trang, ngay dưới thanh dính: chưa tải được sách, đăng nhập lại,
  chưa rõ kết quả tạo hoặc lưu, sách bị sửa ở nơi khác (link `Mở bản đã lưu trong tab khác`).
- Xung đột phiên bản không ghi đè. Mất phản hồi khi tạo thì thử lại cùng lần lưu, không tự tạo cuốn thứ hai; mất phản hồi
  khi lưu phải kiểm kết quả trước khi lưu tiếp. Tạo xong chuyển sang trang sửa bằng chính phản hồi của máy chủ, không tải lại. Mọi lỗi giữ nguyên nội dung và ảnh. Rời trang khi chưa lưu có hỏi lại.

## Khối ảnh

- Một nhóm tối đa 8 ảnh: hàng ảnh nhỏ (thumbnail 320) ghi vai trò, cuối hàng là ô `+`. Mặc định theo thứ tự FRONT, BACK,
  SPINE, INSIDE_1–INSIDE_5. Khi xuất bản, tất cả ảnh ACTIVE hiển thị cùng sách.
- Kéo thả vào bất kỳ chỗ nào trong khối, dán Ctrl+V/⌘V, hoặc chọn nhiều file ở ô `+`. Dán chữ trong ô nhập không bị chặn.
- Bấm vào ảnh mở hộp: xem lớn (preview 1280), đổi vai trò, thay, gỡ, mô tả ảnh, nguồn, xác minh Drive, thử lại khi lỗi.
  Thay ảnh xong hộp ở lại với ảnh mới. Esc hoặc `Đóng` trả con trỏ về ảnh vừa bấm. STAFF chỉ xem.
- Hàng ảnh chỉ ghi điều cần chú ý: đang tải, lỗi, chưa gắn vào sách, chưa xác minh nguồn Drive. Ảnh tải lỗi báo thêm một
  toast nêu vai trò. Ảnh lỗi vì mất kết nối giữa chừng chỉ cho thử lại, chưa cho gỡ, vì chưa rõ máy chủ đã lưu hay chưa.
- Lỗi xem ảnh có nút tải lại riêng, không coi là lỗi lưu sách. `Nhập ảnh từ Drive hoặc tự ghép nguồn` gập sẵn dưới hàng ảnh.

## Hàng chờ

Component `book-queue`, có ở trang Sửa sách của OWNER.

- Từ 76rem trở lên là cột phải 300px dính khi cuộn, gập được để form rộng hết trang. Hẹp hơn thì mở bằng nút `Hàng chờ`
  trên thanh dính, trong hộp thoại.
- Hai nhóm Chưa xuất bản và Thiếu thông tin, tìm tên/mã, phân trang. Danh sách mở ở trang có cuốn đang sửa và đánh dấu
  cuốn đó.
- Công tắc **Lưu xong mở cuốn tiếp theo** áp dụng cho cả `Lưu` và `Lưu và xuất bản`; `Lưu và quay lại` bỏ qua công tắc.
  Công tắc và trạng thái gập nhớ trong trình duyệt (`memay.book-queue.v1`). Khi cột gập, nút ghi `Hàng chờ · tự mở`.
- Cuốn tiếp theo là cuốn **ngay sau cuốn đang mở trong danh sách đang xem** (đúng nhóm và từ khóa), tính theo thứ tự trước
  khi lưu, vì lưu xong cuốn đó nhảy lên đầu hoặc rời danh sách. Hết trang thì sang trang sau. Cuốn đang mở không nằm
  trong danh sách thì mở cuốn đầu.
- Không còn cuốn phía sau thì ở lại và báo “Hàng chờ không còn cuốn nào phía sau.”. Lưu lỗi thì không chuyển.
  Tải cuốn tiếp theo lỗi thì ở lại và báo đã lưu.
