# Dải tranh Chủ đề (`TOPIC-BANNER-01`)

Trạng thái: **owner duyệt 31/12/2026**, đã code ở branch `claude/topic-banner`, chờ owner xem đủ 13 cảnh. Chỉ frontend, không migration, không đổi API.
Nguồn quyết định: **[owner]** là owner chốt; **[agent]** là lựa chọn của agent, owner sửa được.

Khi làm xong, bản này thay đoạn "Tiêu đề kệ chủ đề" ở [TOPICS §4.3](TOPICS.md) và phần `<h1>` ở §4.4.

## 1. Mục đích

Title kệ Chủ đề hiện là chữ in hoa căn giữa, kệ nào cũng giống nhau. Mỗi chủ đề cần một không khí riêng như các dải của
NXB Kim Đồng, nhưng không giống hoàn toàn. [owner] Khách bấm từ kệ sang `/chu-de/:slug` gặp lại đúng bức tranh đó. [owner]

**Coi là hỏng nếu:**
- tên chủ đề khó đọc vì tranh, hoặc tranh đè lên chữ ở bất kỳ bề rộng nào;
- trang nhảy bố cục khi tranh tải xong, hoặc xuất hiện cuộn ngang;
- chủ đề mới tạo trong admin bị trống dải, vỡ hình;
- khách không còn đường từ kệ sang trang chủ đề.

**Không làm:** chỗ tải tranh hoặc chọn màu trong admin; tranh chuyển động; dải cho `/sach`, combo, flash sale; đổi title
các kệ `Sách mới đăng`, `Board books`, `Picture books`; đổi khối "Khám phá sách theo chủ đề".

## 2. Các cách đã cân nhắc

| Cách | Đánh đổi | Kết luận |
|---|---|---|
| A. Dải màu sáng, viền mây, 3 bìa sách | Sáng, thấy sách thật; không gợi được chủ đề | Loại |
| B. Ruy băng đỏ | Gọn; kệ nào cũng như nhau | Loại |
| C. Chữ trái kèm mô tả | Gọn nhất; ít cá tính | Loại |
| D1. Nền chìm ghép từ ảnh bìa | Không cần vẽ; ảnh chụp có nền vải, bút, watermark nên rối | Loại |
| **D2. Nền chìm, tranh vẽ riêng** | Phải vẽ từng chủ đề, thêm tranh phải sửa code | **Chọn** [owner] |

Nơi đặt dải ở trang chủ đề: **tràn ngang, dưới breadcrumb** [agent]. Đặt sát header thì dải nâu đỏ chạm nền đỏ header;
đặt trong cột phải thì tranh bị bóp còn một nửa.

## 3. Dải tranh dùng chung

Một component dùng cho cả hai trang, nhận slug, tên, mô tả.

- Nền màu đậm theo chủ đề, tranh một tông màu ở hai bên, chữ trắng ở giữa, **viền mây** ở cạnh dưới theo màu nền trang.
- Tên: Baloo 2 đậm, viết hoa như dữ liệu, không in hoa toàn bộ. Mô tả tối đa 2 dòng, thiếu thì bỏ dòng đó.
- Tên và mô tả là chữ thật trong HTML SSR. Tranh là trang trí, trình đọc màn hình bỏ qua.

| | Desktop | `≤720px` |
|---|---|---|
| Chiều cao | 206px | 150px |
| Cỡ tên | 36px | 23px |
| Mô tả | Có | Ẩn |
| Tranh | Hai cảnh neo hai mép, rộng tối đa 480px | Tên ở trên, hai cảnh ở dưới |

- Từ 721px tới 1080px: chữ ở trên, cảnh rộng 240–310px ở dưới; đặt chữ ở giữa thì cảnh chỉ còn 184px và bị mây che gần hết. [agent]
- Từ 1081px tới 1360px: cảnh thu nhỏ theo chỗ trống hai bên, không đè chữ. [agent]
- Tên dài nhất hiện có là `Quái vật, Phù thủy & Halloween`; tên xuống 2 dòng thì chữ vẫn nằm trên viền mây.
- Chữ trắng trên nền dải đạt tương phản ít nhất 6:1. Chế độ tối giảm sáng cả dải, không cần bộ tranh thứ hai.

### Tranh và màu

Tranh là SVG tĩnh trong `code/frontend/public/`, màu đặt sẵn trong file, chọn theo slug; khoảng 2KB gzip mỗi chủ đề.
Kích thước khai báo trước nên không nhảy bố cục. Script sinh tranh: `code/frontend/scripts/topic-scenes.py`.

API ngày 31/12 có 12 chủ đề đang mở. Mỗi chủ đề đều có trang riêng nên vẽ đủ 12, thêm 1 cảnh mặc định. [agent]

| Slug | Màu | Tranh |
|---|---|---|
| `gia-dinh-ban-be-cam-xuc` | `#a5432a` | Nhà, gia đình gấu; thỏ, mèo và 3 bóng bay cảm xúc. |
| `cong-chua-tien-phep-thuat` | `#543a96` | Lâu đài, trăng; nàng tiên, kỳ lân, nấm. |
| `giang-sinh` | `#1c5a45` | Nhà gỗ, rừng thông, tuần lộc; cây thông, người tuyết, quà. |
| `peppa-pig` | `#9b2f63` | Chú heo tượng trưng [owner], nét riêng cùng kiểu gấu và thỏ, không theo hình nhân vật Peppa vì có bản quyền; đồi cỏ, nhà nhỏ, vũng bùn, ô |
| `ky-nang-dau-doi-truong-hoc` | `#1f5f7a` | Trường học, xe buýt; khối chữ, bút chì, đồng hồ |
| `khung-long` | `#4c6320` | Khủng long cổ dài, núi lửa; T-Rex nhỏ, trứng, dương xỉ |
| `phuong-tien-xe-co` | `#23549c` | Tàu hỏa chở thú; máy bay, xe tải, máy xúc, thuyền |
| `co-tich-dong-dao` | `#7a3b78` | Cây đậu thần, nhà ba chú heo; sách mở, trăng, nốt nhạc |
| `hai-huoc-tinh-nghich` | `#8f4a12` | Khỉ tung hứng, vỏ chuối; vịt đội mũ, bóng bay |
| `quai-vat-phu-thuy-halloween` | `#45405f` | Nhà ma, dơi, trăng; bí ngô, bóng ma đội mũ phù thủy, quái vật nhỏ |
| `cuop-bien-phieu-luu` | `#0f6068` | Tàu cướp biển, sóng; đảo dừa, rương, bản đồ |
| `vu-tru-khoa-hoc-kham-pha` | `#2a3a7c` | Tên lửa, hành tinh; robot, kính thiên văn |
| Mặc định | `#3d5f80` | Mây, sao, chồng sách, sách mở |

Slug lạ dùng cảnh mặc định: chủ đề mới, chủ đề bị đổi slug trong admin, và 4 chủ đề có trong
đợt nhập 27/12 nhưng hiện không mở (Động vật & Thiên nhiên, Nhân vật quen thuộc, Giờ đi ngủ, Thể thao).

## 4. Trang chủ

- Kệ `/chu-de/...` đổi title thành dải tràn ngang; sách phía dưới giữ khung 1200px và carousel như cũ.
- Bỏ `Xem tất cả »` ở kệ Chủ đề. [owner] Tên là link sang `/chu-de/:slug`, vùng bấm phủ cả dải để dễ chạm trên điện
  thoại; có trạng thái hover và focus. [agent] Các kệ khác giữ link cũ.
- Bỏ đường kẻ ngăn quanh kệ Chủ đề vì dải đã ngăn. [agent]
- Mô tả lấy từ `topicStrip` trong response `/home`, ghép theo slug. Chủ đề không có trong `topicStrip` thì chỉ hiện tên.

## 5. Trang `/chu-de/:slug`

- Thứ tự: breadcrumb → dải tranh → cột lọc và lưới sách. `<h1>` nằm trong dải, không phải link.
- Hàng công cụ gộp một dòng: chip kiểu bìa bên trái, số cuốn và `Sắp xếp theo` bên phải. Số cuốn đổi theo bộ lọc nên
  đứng cạnh công cụ, không nằm trong dải. [agent] Mobile: `Bộ lọc` · số cuốn · sắp xếp.
- Mockup desktop: lưới bắt đầu cách header khoảng 330px, trang hiện tại khoảng 345px.
- Đang tải: dải giữ đúng chiều cao và đúng tranh theo slug trên URL, tên lấy từ danh sách chủ đề đã có.
- Không tìm thấy chủ đề hoặc lỗi tải: không hiện dải, giữ màn hình lỗi và mã 404 như hiện nay.
- Lọc, sắp xếp, phân trang, tìm trong chủ đề, `<title>`, mô tả SEO, canonical giữ nguyên. `/sach` không đổi.

## 6. Nghiệm thu

- Test: kệ Chủ đề có dải, link đúng, không còn `Xem tất cả`, kệ khác vẫn còn; slug lạ ra cảnh mặc định; thiếu mô tả
  không để dòng trống; trang chủ đề có một `<h1>` trong dải và số cuốn ở hàng công cụ; 404 không có dải; `/sach` như cũ.
- `npm test`, `build`, `build:workers` đạt, không thêm cảnh báo dung lượng SCSS.
- HTML SSR của `/` và `/chu-de/...` có tên và mô tả chủ đề.
- Trình duyệt 375, 768, 1024, 1440, 1920px, sáng và tối: không đè chữ, không cuộn ngang, không nhảy bố cục.
- Owner xem đủ 13 cảnh trước khi gộp `dev`.
- Triển khai: chỉ deploy frontend.
