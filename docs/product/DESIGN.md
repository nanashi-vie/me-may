# Mẹ Mây — thiết kế UX hiện hành

Cập nhật 22/10/2026. Phạm vi M0 và baseline MVP trước M2 đã duyệt; không coi wireframe là UI đã triển khai. Tham khảo [ảnh người dùng cung cấp](../assets/nxbkimdong.com.vn.png), không sao chép thương hiệu/nội dung của mẫu. Hạ tầng và phạm vi sản phẩm xem [MASTER_PLAN](../context/MASTER_PLAN.md).

## Sitemap và nhiệm vụ từng trang

| Route gợi ý | Vai trò | Hành động chính |
|---|---|---|
| `/` | Home nhiều hàng sách | Tìm kiếm, mở nhóm, xem cuốn |
| `/sach` | Catalogue đầy đủ | Tìm/lọc/sắp xếp/phân trang; filter lưu URL |
| `/combo-sach`, `/combo-sach/:slug` (`<tên>-cb-…`) | Combo sách ([quy tắc](COMBOS.md#6-website-khách)) | Duyệt combo còn đủ sách, xem ảnh/giá/sách trong combo, Liên hệ; `/bo-suu-tap/*` 301 về `/combo-sach` |
| `/sach/:slug` (`<tên>-mm-…`, [link sách](CATALOGUE.md#link-public-của-sách)) | Chi tiết một cuốn vật lý | Xem 2–8 ảnh và mô tả; trái tim wishlist; liên hệ qua Zalo; tham gia nhóm |
| `/quan-tam` | Danh sách cục bộ trên thiết bị | Xem trạng thái mới; xóa; sao chép nhiều cuốn; mở kênh chat |
| `/ve-chung-toi` (thay `/lien-he`, link cũ 301) | Về Mẹ Mây | Giới thiệu, cam kết, Zalo/hotline/email/giờ trả lời, địa chỉ, mạng xã hội, link chính sách |
| `/chinh-sach-bao-mat`, `/dieu-khoan-su-dung`, `/van-chuyen-doi-tra` | Chính sách | Đọc chữ chủ tiệm duyệt; trang bảo mật có nút xoá dữ liệu trên thiết bị |
| `/admin/dang-nhap` | Đăng nhập quản trị | Xác thực Owner/Staff |
| `/admin/customers`, `/admin/customers/:id` | Khách hàng | OWNER ghi, STAFF xem/tìm; form modal chung |
| `/admin/sach` | Bảng quản trị | Tìm mã, mở editor, xem trạng thái |
| `/admin/sach/moi`, `/admin/sach/:id` | Editor | Nhập cuốn/listing, ảnh, preview, xuất bản/ẩn theo quyền |
| `/admin/danh-muc`, `/admin/combo` (`/moi`, `/:id`) | Taxonomy, combo sách | Quản lý nhóm; tạo/sửa/nhân bản/xuất bản combo ([quy tắc](COMBOS.md#4-quản-trị)); `/admin/bo-suu-tap` chuyển về `/admin/combo` |

Route/API theo contract từng module; [phân trang public/admin](PAGINATION.md) dùng chung từ17/11.

## Luồng và các trạng thái cần nhìn thấy

Khách vào Home → mở nhóm/tìm kiếm → chi tiết cuốn → thêm quan tâm hoặc sao chép thông tin sách → Zalo hotline cá nhân có zBusiness → cửa hàng xác nhận và chốt. Bấm liên hệ không giữ sách hoặc thay đổi khả dụng.

Owner nhập dữ liệu/ảnh tạm → kiểm tra trọng lượng/khoảng giá/ảnh → xác nhận tạo và đăng một lần → người có quyền cập nhật sold sau khi chốt ngoài web. Cùng tên vẫn có mã và trang riêng cho từng cuốn.

Danh sách quan tâm đọc lại trạng thái từ API khi mở; nếu API lỗi, ghi “Chưa kiểm tra được tình trạng” thay vì dùng dữ liệu cũ. Cuốn đã bán hiện như cuốn khác, không báo hết hàng; cuốn ẩn/không tìm thấy hiển thị không còn công khai, không lộ lại dữ liệu nháp. Chỉ sao chép thông tin công khai đã xác nhận, kèm lưu ý không giữ sách.

Publication: `PUBLISHED` / `ARCHIVED`; availability: `AVAILABLE` (Còn hàng) / `SOLD` (Hết hàng). Khả dụng tính từ tổng tồn gộp; publication độc lập. SOLD không tự archive; trang chi tiết vẫn tồn tại nếu còn published. Không có Đang giữ trong MVP.

## Quyền thiết kế M0

| Thao tác | STAFF | OWNER |
|---|---|---|
| Xem quản trị và ảnh đã lưu | Có | Có |
| Tạo/sửa sách và ảnh tạm | Không | Có |
| Preview được bảo vệ | Có | Có |
| Xuất bản/ẩn/khôi phục listing | Không | Có |
| Đổi giá/nội dung/ảnh/khả dụng của cuốn đang công khai | Không | Có |
| Sửa taxonomy/combo/thông tin liên hệ | Không | Có |
| Quản lý tài khoản | Không | Có |

M5 thay quyền Staff nhập nháp bằng STAFF chỉ đọc; mọi ghi do OWNER thực hiện. Không mở rộng quyền qua UI đơn thuần.

## Home theo mẫu NXB Kim Đồng

Trạng thái: bố cục M0 đã được người dùng duyệt; visual chi tiết chưa khóa và Home hiện mới là shell M1. Nguồn thị giác là screenshot local do người dùng cung cấp, không phải kiểm tra website đang chạy. Các nhãn/giá trong wireframe và fixture đều là dữ liệu minh họa. Wireframe/CSV M0 chưa cập nhật bộ lọc, ba ảnh và CTA của baseline trước M2; khi có khác biệt, quy tắc hiện hành trong tài liệu này và MASTER_PLAN được ưu tiên. Chưa dựng lại visual hoặc coi sơ đồ là kiểm thử UI.

## Cách đọc mẫu và lựa chọn đề xuất

Mẫu có nền trắng, màu đỏ làm điểm nhấn, header thấp, ô tìm kiếm, logo, menu danh mục, banner lớn phủ ngang. Nội dung gồm nhiều hàng sách (khoảng 5 thẻ trên desktop), tên nhóm ở giữa, “Xem thêm” bên phải và banner chủ đề xen giữa; footer chứa thông tin/hỗ trợ. Ảnh screenshot không đủ để kết luận hành vi hover, carousel hoặc giao diện mobile của website gốc.

| Hướng | Trade-off | Lựa chọn |
|---|---|---|
| Giữ nhịp banner + hàng sách, đổi nội dung theo Mẹ Mây | Gần mẫu, dễ duyệt sách, giữ phạm vi MVP; cần nội dung nhóm thật | **Đề xuất** |
| Sao chép toàn bộ số nhóm và độ dài mẫu | Cần lượng sách/banner lớn; dễ tạo nhiều mục trống và chính sách không tồn tại | Không chọn làm mặc định |
| Chuyển thành landing kể chuyện, ít hàng sách | Có thể nhấn thương hiệu nhưng khác mong muốn “home giống mẫu” | Không ưu tiên |

## Desktop — thứ tự từ trên xuống

1. **Dải thông báo (cập nhật 22/12, kiểu Muji):** dải trên cùng (`.utility`, nền `--ticker-bg`: trắng ở chế độ sáng, `#202328` ở chế độ tối; chữ `--red`) cuộn theo trang, chỉ có thông điệp “Đồng giá phí vận chuyển · Đơn hàng trên 500.000đ sẽ được hỗ trợ 50%”. Dòng chạy nằm trong khung giữa tối đa `680px`, mờ dần ở hai mép (mobile: gần hết bề ngang, lề 12px). Mỗi lúc chỉ có một câu: vào từ mép phải khung, đi hết sang trái rồi mới quay lại (desktop 14 giây, mobile 12 giây, dừng khi hover, đứng yên căn giữa khi reduced-motion). MXH và email nằm ở footer & `/ve-chung-toi`. `<meta name="theme-color" content="#b32635">` (trả về `#ffffff` khi rời sang `/admin*`). Không tự nhận freeship/giảm giá.
2. **Header (cập nhật 22/12):** desktop (`>1080px`) là **1 hàng dính duy nhất** (`position: sticky; top: 0; z-index: 35`, cao `64px`, nền đỏ `--header-bg`: `#b32635` ở chế độ sáng, `#7f1d29` ở chế độ tối, giữ đỏ khi cuộn; chữ, icon và viền focus màu trắng; nội dung tối đa `1440px` kiểu Lofree): trái là logo tròn `40×40px` + `Mẹ Mây` kèm dòng nhỏ `Sách ngoại văn` (owner thêm lại 22/12) đặt cạnh ngay ô tìm kiếm pill gọn (nền trắng, `clamp(200px, 24vw - 56px, 320px)`, cao `38px`, neo trái và khi focus nở mượt sang phải `min(360px, calc(100vw - 240px))`, mở gợi ý `min(400px, calc(100vw - 200px))`, tắt transition khi `prefers-reduced-motion`; dropdown Tìm kiếm gần đây bỏ dấu mũi tên `↗` và hiện mờ nút `×`); giữa là 4 mục nav chữ thường viết hoa đầu câu; phải là icon `♡` viền trắng + badge nền trắng số đỏ (bỏ dòng chữ *"Danh sách quan tâm"*, giữ `aria-label` và `title`) · `app-theme-switch` gọn (`50×28px`) · `.lang-switcher` cờ nền trong suốt viền trắng. i18n (`Tiếng Việt` mặc định / `English (US)`, lưu `memay.uiLang.v1`) đổi client-side toàn bộ UI public, giữ URL/SSR Tiếng Việt, `/admin/*` và nguyên văn dữ liệu DB. Tablet & Mobile (`≤1080px`) chia 2 hàng đỏ gọn: hàng 1 cuộn theo trang gồm `☰` SVG trái · logo `34×34px` + `Mẹ Mây` giữa · `♡` (+ badge trắng) phải; hàng 2 dính cứng (`.header-search-row`, `position: sticky; top: 0`, nền `--header-bg`) gồm ô search full-width (`max-width: 680px` căn giữa trên tablet `721–1080px`).
3. **Navigation, Sidebar & Bottom Nav (cập nhật 22/12):**
   - Desktop (`>1080px`): 4 mục Title Case căn giữa (`Tất cả sách ▾ · Combo sách · Chủ đề ▾ · Về chúng tôi`, ẩn `Chủ đề` khi rỗng; link `Combo sách` thay dropdown `Bộ sưu tập ▾`, bỏ `Trang chủ` vì bấm Logo về `/` và bỏ `Flash Sale` khỏi nav — trang `/flash-sale` và dải Flash Sale trên Home giữ nguyên). Mục active và hover gạch chân trắng; `.nav-dropdown` kéo cao hết hàng nav để `.dropdown-panel` sát viền đáy, không có khoảng hở khi hover.
   - Dropdown `Tất cả sách` (gồm `Tất cả thể loại` + 9 thể loại từ `/taxonomy`) và `Chủ đề` mở khi hover, focus bàn phím hoặc bấm `▾`; nền xám nhạt, vạch chấm phân cách, gạch `--red` dưới đáy; `aria-expanded`/`aria-controls`, Escape đóng và trả focus về nút/link cha; bấm chữ `Tất cả sách` đi `/sach`, bấm `Chủ đề` chỉ mở/đóng.
   - Tablet & Mobile (`≤1080px`): `<dialog>` native trượt từ trái (~80vw, tối đa 320px), nền `--red`, chữ trắng IN HOA, giữ `Trang chủ · Tất cả sách · Combo sách · Chủ đề · Về chúng tôi` (bỏ `Flash Sale`) cùng luồng accordion/Escape cũ; **chân ngăn kéo chứa công tắc Sáng/Tối gọn và 2 nút chọn ngôn ngữ trực tiếp (`Tiếng Việt` / `English (US)`)**. Thanh **Bottom Nav** cố định đáy (chỉ `≤720px`) nền `--surface`, icon `--red`, chữ `--muted`, mục active `--red` (`safe-area-inset-bottom`, `.site-footer` đệm đáy tương ứng) gồm 4 mục `Trang chủ · Sách mới · Tìm kiếm (focus #site-search) · Quan tâm` (kèm badge nền đỏ số trắng khi `> 0`), **tự động ẩn trên `/sach/:slug`** để nhường chỗ cho thanh 2 nút `Quan tâm | Liên hệ`.
4. **Hero ngang & Các box tiện ích (cập nhật 06/11):** banner hero, bên dưới là 4 box tiện ích viền xanh IPM (`Ưu đãi vận chuyển`, `Keep sách 14 ngày`, `Cộng đồng Mẹ Mây`, `Hotline: 0966075005 · 0703260005`). Bấm `Keep sách 14 ngày` mở popup keep đơn (14/12, thay `Cách hỏi mua sách`); cuối trang Home có khối FAQ 9 câu (`HOME_FAQ`, kèm JSON-LD FAQPage), các bước hỏi mua nằm ở câu 3.
   Ô Cộng đồng mở dialog trên desktop với nền xanh theo mẫu Zalo, thẻ trắng chứa logo Mẹ Mây và nhãn `Cộng đồng Zalo · zalo.me`. QR tạo từ link nhóm Zalo, có nút mở tab mới và sao chép liên kết. Android/iOS đi thẳng đến link nhóm. Dialog đóng bằng X, Escape hoặc nhấn ngoài, rồi trả focus về ô Cộng đồng.
5. **Flash Sale (cập nhật 03/11):** ngay dưới hero, nền đỏ cam `#ff625c` tràn toàn chiều ngang (`100vw`) kèm họa tiết tia sét mờ hai bên; bên trong `.wrap` là thanh tiêu đề trắng bo góc gồm `FLASH ⚡ SALE`, đếm ngược 3 ô đen bo góc (`HH : MM : SS`) và `Xem tất cả ›` màu xanh đậm (`#1976d2`). Thẻ sách và trang chi tiết hiển thị giá sale kèm badge `-XX%` màu đỏ (tính theo `priceMaxVnd`, làm tròn `Math.round((1 - salePriceVnd / priceMaxVnd) * 100)`) và khoảng giá gốc gạch ngang; đồng bộ 3 ô đếm ngược trên Home, `/flash-sale` và thanh banner `FLASH ⚡ SALE` ở `/sach/:slug`. Chỉ hiển thị khi có đợt thật đang hiệu lực; không có thanh số đã bán. Mobile hai cột. Nhiều đợt (06/12): xem [Flash Sale](FLASH_SALE.md).
6. **Sách mới đăng:** tối đa 5 cuốn ở một hàng desktop, sắp theo published_at; “Xem tất cả” mở catalogue có sort phù hợp.
6. **Board books cho bé nhỏ:** hàng 5 cuốn hoặc ít hơn nếu thiếu; tên nhóm chỉ xuất hiện khi có nội dung công khai.
7. **Banner nhóm 1:** giới thiệu “Cùng bé đọc mỗi ngày” bằng nội dung/asset Mẹ Mây; link tới trang sách hoặc combo thật.
8. **Picture books:** hàng sách kèm giá, mã và tình trạng đúng cuốn.
9. **Sách theo chủ đề:** một hàng theo chủ đề (`TOPICS-01`) được chủ chọn, ví dụ động vật; không tự gắn nhãn bằng AI.
10. **Banner nhóm 2 + sách cho bé bắt đầu tự đọc:** chỉ hiển thị nếu có cuốn phù hợp; không gán CEFR/Lexile khi thiếu bằng chứng.
11. **Cách hỏi mua:** FAQ câu 3 cuối trang chủ: lưu Danh sách quan tâm → chọn cuốn → Chuẩn bị nội dung hỏi mua → sao chép, mở Zalo, dán gửi. **Khối FAQ (22/12, mẫu Dia):** phần giới thiệu tiệm là khối riêng phía trên; `Câu hỏi thường gặp` là tiêu đề lớn căn giữa. Câu đầu mở sẵn, tối đa một câu mở, bấm lại thì đóng; dấu `+` đầu dòng xoay 45° thành `×`, mở/đóng `.45s` (tắt khi `prefers-reduced-motion`). Mở xong, câu vừa bấm được cuộn lại vào khung nhìn nếu bị đẩy ra ngoài.
12. **Footer & Nút lên đầu trang (cập nhật 22/12, mẫu Dia):** mép trên là vòng cung có bóng mờ, nền kem `#faf8f4` ở chế độ sáng và `#24272c` ở chế độ tối (thay nền tối cố định chốt 17/12); chữ theo token `--ink`/`--muted`.
    - **Bố cục:** đỉnh vòng cung chỉ có nút đỏ bo tròn `Khám phá sách` → `/sach`, không logo. Bên dưới là các cột `HỖ TRỢ KHÁCH HÀNG` (4 link), `CHÍNH SÁCH` (3 trang), `LIÊN HỆ` (địa chỉ `SHOP_ADDRESS`, hotline `0966 075 005 · 0703 260 005`, email `support@memaybooks.com`, giờ trả lời `8:30 – 20:30 mỗi ngày`, rồi lưu ý giữ sách) và `KẾT NỐI VỚI CHÚNG TÔI` (iframe Facebook Page Plugin `340×330` `loading="lazy"` trên thẻ Fanpage dự phòng, rồi `CÁC KÊNH KHÁC` chỉ có `Threads`, `TikTok` vì khung nhúng đã là Facebook). Dòng cuối: `© <năm hiện tại> nanashi` (owner chốt tên này, không phải Mẹ Mây) và slogan viết hoa toàn bộ bằng CSS, không in đậm `"Mỗi cuốn sách, một lần khám phá mới."`. Tablet (`721–960px`): Liên hệ và link bên trái, Kết nối bên phải. Mobile (`≤ 720px`): Liên hệ → Hỗ trợ cạnh Chính sách → Kết nối → dòng cuối căn giữa.
    - **Nút cuộn lên đầu trang (`.back-to-top`):** nút tròn nền `--action` `#b32635` mũi tên trắng cố định góc dưới phải (tôn trọng `prefers-reduced-motion`): desktop `44×44px` hiện khi `scrollY > 360px`; mobile `40×40px` hiện khi `scrollY > 450px`, đặt phía trên Bottom Nav và nhấc cao hơn thanh `Quan tâm | Liên hệ` trên `/sach/:slug`. Không hiển thị chứng nhận hay chính sách chưa được chủ tiệm duyệt. Khi tiệm live, trang chủ có khung nổi góc dưới phải và nút này dời sang trái: [Khung livestream](HOME_LIVE.md).
    - **Vị trí cuộn khi chuyển trang (19/12):** sang đường dẫn public khác (kể cả sách → sách) về đầu trang ngay. Giữ vị trí khi chỉ đổi query (lọc, sắp xếp, phân trang); Back/Forward do trình duyệt khôi phục; link có `#` do router cuộn tới mục; admin không đổi. Xử lý ở `App`, không bật `scrollPositionRestoration`.

Số hàng sách ban đầu đề xuất 4–5, có thể tăng khi có dữ liệu. Không kéo dài Home bằng các nhóm lặp sách chỉ để đủ chiều cao như screenshot.

## Book card và phân bố responsive

- Bìa dùng `object-fit: cover` trong khung `.cover-link` tỉ lệ `3:4` cố định không padding thừa (`grid-template-rows: minmax(0, 1fr); overflow: hidden; flex-shrink: 0`) để ảnh chụp lấp kín khung đồng bộ và giữ mọi card thẳng hàng trên cùng hàng (cập nhật 22/11). Thẻ `.book-card` có viền mảnh `1px solid var(--line, #ddd7ce)`. Không chỉnh ảnh thật theo tone làm che tình trạng cuốn.
- Tên tối đa 2 dòng; mã dễ đọc (ẩn trên Home kể cả Flash Sale, carousel detail và lưới `/sach`/chủ đề, 24/11); thẻ `flat-cards` (kệ Home, carousel detail, lưới `/sach`/chủ đề) không viền, không vạch ngăn, hover/focus nổi viền `--line` và bóng; giá tham khảo VND nổi bật; nhãn tình trạng vật lý tách khỏi khả dụng; không hiện Còn hàng/Hết hàng ở bất kỳ trang khách nào (10/12, owner: khách luôn nhắn tiệm); nút trái tim quan tâm có tên truy cập rõ và thể hiện trạng thái đã thêm/xóa.
- Chỉ hiện sale badge/giá gạch ngang khi API xác nhận Flash Sale còn hiệu lực; không có số đã bán, “bán chạy”, rating hoặc preorder giả.
- Desktop khoảng 1200–1280 px nội dung, 5 cột; tablet 3 cột; mobile 360–390 px: lưới catalogue 2 cột, carousel kệ ngang ~`2.2` cuốn (ló cuốn thứ 3 bên phải), thanh search sticky một hàng riêng và menu mở bằng nút `☰` trắng.
- Mobile cho mỗi nhóm tối đa 4 cuốn + Xem tất cả; tránh hàng ngang chỉ có thể kéo mà không có chỉ dẫn. Hero có asset/tỉ lệ riêng cho mobile, không thu nhỏ chữ trên banner desktop.
- Không dùng animation xuất hiện khiến sách/giá bị ẩn trước khi chạy JavaScript. Không autoplay bắt buộc; tôn trọng reduced motion.

## Hướng visual để thử, chưa khóa design system

Nền trắng, màu chữ tối, đỏ trầm làm điểm nhấn điều hướng/giá, kem nhạt ở banner và phân vùng phụ; khoảng cách gọn như cửa hàng sách, ít viền/shadow. Đây là hướng dựa trên screenshot, không tự biến thành phong cách bento/landing của skill.

Bộ font tiếng Việt chốt 04/11: tự host `.woff2` variable font (`public/fonts/`, subset `vietnamese` + `latin`, cache `immutable` 1 năm) gồm `--font-display: 'Baloo 2'` (độ đậm 700) cho tiêu đề lớn public (`.brand-name`, `h1`, `h2`, tiêu đề mục/trang) và `--font-sans: 'Nunito'` (400–800) cho nội dung body, tên sách trên thẻ (`h3` và dòng sách wishlist), giá, nút bấm, thanh menu và toàn bộ trang Admin. Wireframe SVG cũ dùng system font và hình khối minh họa để đánh giá cấu trúc.

## Chấp nhận về UX

- Từ phần đầu trang, tìm kiếm và danh sách quan tâm luôn dễ tìm trên desktop/mobile.
- Home → nhóm → detail giữ đường dẫn rõ; tên nhóm phản ánh dữ liệu thật.
- Sold vẫn nhận diện rõ nếu được hiển thị, không trông như cuốn còn sẵn.
- Mọi nút có điểm đến/hành động đã mô tả; liên hệ có sao chép dự phòng.
- Banner không tạo hiểu nhầm có freeship, ưu đãi, checkout hoặc giữ sách tự động.

Wireframe mobile minh họa header và hai nhóm sách để xem nhịp bố cục hai cột, không phải lược bỏ các nhóm còn lại trong brief. Các card hình khối chỉ mô phỏng mật độ trang, không data-bind với CSV 12 cuốn.

Xem [wireframe desktop](../assets/wireframes/home-desktop.svg) và [mobile](../assets/wireframes/home-mobile.svg). Đây là sơ đồ bố cục, không phải screenshot ứng dụng chạy thật.

## Các màn hình và trạng thái

Đọc cùng phần Home trong tài liệu này và [screen board](../assets/wireframes/screens.svg). Nội dung này mô tả UX, chưa khóa cấu trúc component hoặc OpenAPI.

## Catalogue / chủ đề — desktop và mobile (chốt 02/11)

Header tìm kiếm và Quan tâm dùng chung với Home. URL: `q`, `category`, `binding`, `price`/`age`/`level`/`feature`/`topic` (lặp), `sort`, `page`. Quy tắc lọc: [cột lọc 19/12](../specs/CATALOGUE_FILTER.md).

- **Desktop (>720px):** Breadcrumb (`Trang chủ / Tất cả sách [/ Thể loại]` hoặc `Trang chủ / Chủ đề / Tên`) → bố cục 2 cột:
  - Cột trái (19/12, cập nhật 21/12): **sticky khi cuộn** trên desktop/tablet (`top: 80px` desktop `>960px`, `top: 68px` tablet `721–960px`, tự cuộn nội bộ trong `calc(100dvh - 96px)`/`84px`), các mục đóng/mở có tiêu đề nền đỏ chữ trắng, dòng cao 32px: `Danh mục` (chỉ `/sach`, giữ bộ lọc khác, về trang 1), `Giá`, `Độ tuổi`, `Trình độ đọc`, `Tương tác`, `Chủ đề` (chỉ `/sach`). **Tất cả mục mở sẵn mặc định** (vẫn đóng/mở tay được, mục có lựa chọn trên URL tự mở lại). Tick là lọc ngay; `Xóa bộ lọc` hiện ở đầu cột khi đang lọc.
  - Vùng phải: tiêu đề IN HOA theo thể loại đang chọn (mặc định `TẤT CẢ SÁCH`, `<title>` `{Tên thể loại} | Mẹ Mây`), select `Sắp xếp theo:` ở góc phải (đổi là áp ngay, về trang 1). Mọi kết quả trừ Board book có 3 chip ngay dưới tiêu đề (Hardcover tính cả Board book): `Tất cả · Paperback · Hardcover` (`aria-current` cho chip đang chọn). Khi URL có `q` thì tiêu đề là `Kết quả cho “q”` kèm số cuốn và nút `✕ Xóa` (bỏ `q`, giữ filter khác) (26/12). Bỏ ô tìm tên/mã và select Thể loại/Kiểu bìa cũ trong panel lọc.
- **Mobile (≤720px, 19/12):** hàng chip Danh mục cuộn ngang → tiêu đề → nút `Bộ lọc (n)` + Sắp xếp → grid 2 cột → pagination. `Bộ lọc` mở bảng toàn màn hình; chỉ lọc khi bấm `Xem kết quả`, đóng bảng thì bỏ lựa chọn chưa áp dụng. Kiểu bìa nằm trong bảng này và tính vào `(n)` (26/12). Vùng chạm ≥44px.

Trang khách `/sach` không hiện tổng số sách (duyệt14/11), trừ khi đang tìm kiếm (26/12); vẫn giữ phân trang. Đổi bộ lọc cập nhật URL và giữ vị trí cuộn; browser back giữ query/filter/page. Xóa tất cả có thể trở lại catalogue mặc định. Khi đổi filter, page về 1. Page/filter không hợp lệ được chuẩn hóa hoặc báo lỗi có hướng dẫn, không crash. Không kết quả: có nút `Hỏi tiệm qua Zalo`, chỉ gợi ý bỏ bớt bộ lọc khi đang lọc (26/12). Chữ trang khách nhỏ nhất 12px, link cao ít nhất 24px (26/12); lỗi tải có nút thử lại; loading không giả thành “0 cuốn”.

## Chi tiết cuốn — khách mobile

Breadcrumb → cột ảnh/CTA (cập nhật 24/11): ảnh lớn và thumbnail dùng khung `3:4` `object-fit: cover` không padding thừa (FRONT eager/high priority, gắn native `title="Click để xem"`, bỏ icon kính lúp góc) và cột thumbnail 2–8 ảnh bên trái trên desktop (5 ô co giãn khớp mép trên/dưới ảnh chính, cách ảnh 32px, >5 ảnh có nút cuộn `^`/`v` không tự đổi ảnh chính; cả cụm căn giữa cột; ảnh đang chọn sáng rõ bỏ viền đỏ, ảnh khác mờ nhẹ; mobile giữ hàng ngang cuộn gọn 54×72px không tràn trang) → kính lúp chấm caro tròn mờ giới hạn trong mép khung ảnh mở popup vuông phóng đại (~2.6x–2.8x, hiện nhẹ scale `0.96 → 1` và mất thu nhỏ về giữa `1 → 0.5` trong `240ms`, tôn trọng reduced-motion) bên phải ngang chiều cao khung ảnh trên desktop → bấm/chạm ảnh mở Lightbox `<dialog>` toàn màn hình hiển thị đủ 100% ảnh gốc `contain` (zoom 1x–3x, double-tap/pinch/wheel/nút `±`, pan khi zoom, kéo trượt song song có khoảng đen ngăn cách 24px và đàn hồi biên đầu/cuối kiểu iOS Photos, nút `‹`/`›`, bấm vùng đen ngoài ảnh/`✕`/Escape đóng). Bên dưới là hai nút `Quan tâm`/`Đã quan tâm` và `Liên hệ` (desktop rộng đúng bằng cụm thumbnail + ảnh; sách một ảnh bằng ảnh) → link cộng đồng và ghi chú “Liên hệ không giữ sách”. Cột phải: `<h1>` chỉ hiển thị `Tên sách` (SEO `<title>` giữ đủ NXB/Tác giả) → mã/khả dụng/thể loại/định dạng → Flash Sale/giá → khối `<dl>` thông số cơ bản → mô tả sách. Desktop: cột ảnh sticky; mobile: một cột, nút `Quan tâm`/`Liên hệ` dính thanh dưới màn hình. `Liên hệ` luôn bấm được trừ lúc xác minh; không chọn bản.

Giá tham khảo kèm “Giá sẽ thay đổi dựa vào tình trạng sách cụ thể.” Khối `<dl>` thông số nằm ngay trên mô tả, hiển thị theo thứ tự: `Nhà xuất bản` → `Tác giả` → `Kiểu bìa` → `Độ tuổi` → `Trình độ đọc` → `Đọc tham khảo` (không hiển thị trọng lượng sách phía người dùng). Mức đọc theo bảy nhãn tại [DATA](../context/DATA.md), từ Starters · Pre A1 đến Proficiency · C2; Flyers / Key cùng A2. Có mức thì kèm chú thích “Độ tuổi & trình độ đọc là gợi ý tham khảo từ tiệm. Khách hàng tự kiểm tra mức độ phù hợp trước khi mua hàng.” Chưa xác định thì ẩn trường; không tự gán từ tuổi/thể loại. Link đọc tham khảo mở video đọc sách bên ngoài, không yêu cầu upload/player video.

Các nút trên detail:

- Trái tim thêm/xóa wishlist trên thiết bị, không cần tài khoản; có nhãn truy cập và trạng thái rõ.
- “Liên hệ” để hỏi thêm và xem ảnh/video thật; nút và nội dung soạn sẵn giống nhau dù còn hay hết (10/12), tiệm báo tình trạng khi trả lời.
- “Tham gia cộng đồng để nhận thông tin ưu đãi” mở nhóm Zalo riêng.

Nút Liên hệ và nội dung hỏi mua dùng chung hotline Zalo cá nhân có zBusiness. Nội dung soạn sẵn gồm mục đích hỏi, mã, tên, giá tham khảo và URL. Chỉ dùng điền sẵn khi đã kiểm chứng được với kênh thực tế. Phương án MVP: mở hướng dẫn với nội dung đã soạn, nút “Sao chép” và “Mở Zalo”; khách dán rồi gửi. Clipboard thất bại có ô văn bản chọn/copy thủ công. Không tự gửi tin, không tự giữ sách; thiếu link hotline/nhóm thật phải được giải quyết trước nghiệm thu.

Tối đa sáu ảnh public; ảnh/video thực tế bổ sung trao đổi qua Zalo. Tình trạng/lỗi của bản cụ thể do tiệm xác nhận qua tin nhắn; không hiển thị ghi chú nội bộ. Không bịa ISBN/tuổi/author. Khi archived, public URL không trả chi tiết cuốn; public preview không dùng endpoint admin.

### Kệ sách cùng NXB và cùng thể loại (duyệt 05/11)

Dưới phần thông tin chi tiết cuốn, hiển thị 2 section kệ sách liên quan theo mẫu:
1. `SÁCH CÙNG NHÀ XUẤT BẢN`
2. `SÁCH CÙNG THỂ LOẠI`

- **Tiêu đề section:** In hoa, căn giữa với hai đường kẻ ngang mảnh phân cách (`.section-divider`).
- **Bố cục kệ (cập nhật 24/11):** Dùng `app-book-carousel` chung với Home: `flat-cards` không viền, không vạch dọc, ẩn thanh cuộn, nút trượt từng cuốn và mờ khi hết, không hiện mã sách; nền trang giữ nguyên. Desktop hiển thị 5 thẻ/khung kèm hai nút tròn điều hướng `<` và `>` ở hai mép ngoài; tablet 3 thẻ; mobile 2 thẻ (hoặc vuốt ngang cảm ứng mượt mà).
- **Link "Xem thêm >>":** Nằm ở góc dưới bên phải mỗi kệ. Kệ NXB dẫn tới `/sach?q={publisher}` (backend mở rộng match `q` với publisher); Kệ thể loại dẫn tới `/sach?category={categoryCode}`.
- **Trạng thái rỗng:** Nếu cuốn sách không có NXB hoặc không có cuốn khác cùng NXB/thể loại, hiển thị thông báo "Chưa có sách khác cùng nhà xuất bản." / "Chưa có sách khác cùng thể loại." và ẩn link "Xem thêm >>".
- **Dữ liệu:** Endpoint `GET /api/v1/books/{slug}/related`, tối đa 10 cuốn mỗi mục, chỉ lấy sách `PUBLISHED`, loại trừ chính cuốn đang xem (`id != currentId`), ưu tiên `AVAILABLE` trước và sắp xếp `published_at DESC`.

## Danh sách quan tâm — khách mobile

- CTA card/detail (14/11, sửa card mobile 29/11): `Quan tâm` / `Đã quan tâm`, một dòng căn giữa thật (bỏ giữ chỗ ảo ở nhãn để tránh tràn tim trên thẻ hẹp); desktop/detail giữ cao ≥44px và tim 20px, thẻ sách mobile (`≤720px`) dùng cao 38px và tim 16px.
- Tim SVG20px viền đỏ/đỏ đặc, chỉ lắc500ms khi thêm thành công; không lắc lúc
  restore/bỏ sách/hover. Reduced motion tắt lắc, giữ native button/aria/keyboard.
- Giữ theme/font hiện hành; không nền chấm bi, không thay đổi wishlist storage.

Mỗi dòng: ảnh nhỏ, tên, mã, giá tham khảo mới nhất, trạng thái mới nhất, mở chi tiết và xóa. Không có quantity, phí ship, nút thanh toán hoặc tổng đơn. Dưới danh sách: Sao chép danh sách hỏi mua, mở Zalo hotline với luồng copy dự phòng như detail; giải thích danh sách lưu trên thiết bị, không giữ sách.

M4 duyệt24/10: trái tim chung card/detail có nhãn truy cập/aria-pressed; header badge đếm toàn bộ mã đã lưu (kể cả sold/mã không public). Tối đa100 cuốn. Checkbox mặc định chưa chọn; “Chọn tất cả”/“Bỏ chọn tất cả”; chọn một phần để hỏi hôm nay vẫn giữ các cuốn khác. Selection chỉ sống trong lần mở trang, không persist.

SOLD hiện và chọn được như cuốn còn hàng (10/12); chỉ khóa checkbox khi chưa có giá. Mã nháp/ẩn/không tồn tại chỉ hiện mã + “Không còn hiển thị”, không snapshot tên/ảnh/giá cũ. Có loading/empty/error/retry; xóa được mã không public. Storage hỏng báo rõ, storage chặn/quota dùng bộ nhớ và cảnh báo mất khi tải lại; không hứa đồng bộ khác browser/thiết bị.

Format copy một cuốn: `Mã | Tên | Giá tham khảo | URL`. Nhiều cuốn: một dòng/cuốn và câu cuối đề nghị tiệm xác nhận còn/giá. Cuốn sold/hidden được loại khỏi danh sách hỏi mua còn sẵn và báo lý do; khi API lỗi không âm thầm gửi giá cũ. Clipboard lỗi có ô văn bản để chọn/copy thủ công. Safari gọi clipboard.write ngay click bằng ClipboardItem promise, chỉ cung cấp nội dung sau xác minh; fallback chọn toàn bộ text và hướng dẫn nhấn giữ.

“Chuẩn bị nội dung hỏi mua” lookup lại các mã được chọn rồi mới mở nội dung; giá thay đổi cập nhật, cuốn vừa sold/hidden bị loại và giải thích. Zero valid không copy. Text có mục đích hỏi, các dòng mã/tên/giá tham khảo/URL canonical và câu cuối nhờ xác nhận. Native dialog có nút copy riêng sau tải (giữ user gesture), textarea manual fallback, hotline có cấu hình mới hiện link; thiếu hotline vẫn copy được. Không tự gửi.

Refresh khi vào trang/retry/foreground/codes thay đổi; hủy response cũ. Sale hết hạn/xóa mã tab khác/foreground làm text cũ không copy được và xác minh lại; thất bại không giữ text giá cũ. Thay text hoặc đang xác minh xóa thông báo “Đã sao chép”; khách phải copy nội dung mới. Retry thành công bỏ lỗi cũ. Escape trả focus về nút chuẩn bị, nếu selection đã hết thì về tiêu đề trang. Nút trái tim không nằm trong link mở sách; dùng được bằng bàn phím.

`/quan-tam` SSR chỉ có shell “Đang mở danh sách trên thiết bị”, noindex/no-store và không đụng storage; hydrate mới có badge/dữ liệu cá nhân. Sang trang public khôi phục metadata/indexability. Gate Safari/Chrome/in-app và mở/dán/gửi Zalo trên thiết bị thật phải có bằng chứng riêng, không suy từ browser giả lập.

## Bảng quản trị — desktop

Sidebar trắng + vùng nội dung xám lạnh `#F4F5F7` (chốt 28/11/2026; sidebar rộng 240px, nền `#FFFFFF`, viền phải `#E5E7EB`, sticky 100vh):
- Đầu sidebar: logo tròn Mẹ Mây (`favicon/logo-192.webp`) + chữ **Mẹ Mây** đỏ chuẩn (`#9B1C28`, font Baloo 2) và nhãn `Trang quản trị`.
- Menu điều hướng kèm icon SVG (`AdminNavIcon` `currentColor` cho `Tổng quan`, `Quản lý sách`, `Khách hàng`, `Đơn hàng`, `Nhân viên`; các mục khác tùy chỉnh/Lucide): `Tổng quan`, nhóm `Quản lý sách` (mở sẵn), `Khách hàng`, `Đơn hàng` (OWNER), `Livestream` cùng nút `Bắt đầu live` dưới logo (OWNER, [contract](HOME_LIVE.md)), nhóm `Nhân viên` (OWNER, **đóng mặc định**, tự mở khi đang ở route `/admin/nhan-vien` hoặc `/admin/cham-cong`), phân cách, `Thùng rác` (OWNER). `Xem website` (↗) nằm ngay trên hàng tài khoản (22/12).
- Trạng thái Active & nhánh submenu: mục cấp 1 và mục con active dùng nền đỏ pastel `#FEF2F2` + chữ/icon đỏ `#9B1C28` in đậm (nhóm cha chữ `#9B1C28` nền `#FAFAFB`); submenu dùng đường nhánh cong mảnh `#E2E8F0`. Hover nền `#F3F4F6` chữ `#1F2328`.
- Đáy sidebar: 1 hàng gọn gồm avatar tròn (`#FEF2F2` / `#9B1C28`), email + badge `OWNER`/`STAFF` và nút icon Đăng xuất ở mép phải (tooltip `Đăng xuất`, hover đỏ `#D92D20`). Bỏ thanh admin-header phía trên.
- Lối vào admin (owner 05/12): trang public không có link "Quản trị" (footer, menu mobile, header); chủ và nhân viên vào bằng `memaybooks.com/admin` (bookmark). Ở trang chi tiết sách, trình duyệt có phiên admin còn hạn (OWNER/STAFF) thấy Mã sách thành link ↗ mở `/admin/sach/{id}` ở tab mới; chỉ hiện sau khi trang tải trên trình duyệt, chỉ gọi `/api/v1/auth/me` khi `localStorage` có cờ `memay.admin.v1` (đặt khi có phiên, xóa khi 401/đăng xuất), khách thường không phát sinh request.
- Nút Quan tâm (mọi thẻ sách và trang chi tiết) và nút Liên hệ cạnh nó nhích lên 2px + bóng nhẹ khi hover, 150ms; chỉ trên thiết bị có chuột, không nhích khi giảm chuyển động.

Main: tiêu đề → Thêm sách → search mã/tên, filter publication/availability → bảng bìa/mã/tên/giá/khả dụng/xuất bản/cập nhật/thao tác → pagination.

MVP chỉ nhập thủ công, không có nút import CSV/Excel. Import là bước ngay sau MVP: tạo mới thành nháp, mã trùng báo lỗi, không ghi đè; file mẫu/preview/lỗi sẽ đặc tả riêng. Cập nhật sách đang có qua import để giai đoạn sau.

Dashboard Tổng quan (OWNER) theo [thiết kế riêng](DASHBOARD.md); STAFF chỉ thấy thẻ chào, không có số tiền/đơn. Owner đổi trạng thái bằng control rõ ràng, cập nhật server thành công mới báo thành công; network error giữ nguyên trạng thái đã xác nhận trước đó. STAFF không có control tạo hoặc sửa sách, ảnh, trạng thái. Backend từ chối request vượt quyền kể cả tự gọi API.

## Editor — desktop

Danh sách sách quản trị hiển thị cột “Tồn kho” bằng tổng tồn các biến thể, gồm cả 0;
bộ lọc Còn hàng/Hết hàng vẫn dựa trên khả dụng dẫn xuất từ tổng tồn.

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

### Hệ thống Input Field, CTA & Dropdown Popover quản trị /admin (cập nhật 28/11)

- Notched Outlined Label: nhãn cố định trên viền trên (`background: #ffffff`), cao 46px, bo góc 8px. Active/Focus, checkbox/radio, link hành động thường (`Xuất bill →`) và phân trang admin dùng xanh Cobalt `#2563EB` (`rgba(37, 99, 235, 0.16)`), giữ nguyên 100% public màu đỏ.
- Nút CTA admin dùng bo tròn viên thuốc (`999px`): Primary `#2563EB` (hover `#1D4ED8`), Secondary nền `#FFFFFF` viền `#D0D5DD` chữ `#1F2328` (hover `#F3F4F6`), nút `Nhận cọc` xanh lá `#16A34A` (hover `#15803D`), Danger (`Xóa`, `Hủy đơn`, thùng rác, `Dọn vĩnh viễn`) giữ riêng đỏ `#D92D20`. Các nút quay lại trang chi tiết/con bỏ chữ, dùng nút icon tròn `←` (`36×36px`) đặt ngang hàng bên trái `<h1>`. Tên sách bảng `/admin/sach` chữ đen đậm không gạch chân, bấm cả dòng để mở sửa (như Khách hàng/Đơn hàng).
- Custom Dropdown Popover (Thể loại, Trình độ đọc tham khảo và Bộ lọc `/admin/sach`): nền `#FFFFFF`, viền `#E4E7EC`, bo `10px`, hover xanh nhạt `#EFF6FF` chữ `#2563EB`, dấu `✓` bên phải.
- Mọi thể loại ngoài Board book có menu con Kiểu bìa (`Chưa xác định / Paperback / Hardcover` ở form nhập/sửa sách, hoặc `Tất cả kiểu bìa / Paperback / Hardcover` ở thanh lọc `/admin/sach`). Hover/focus dòng `›` mở kiểu bìa; ở bộ lọc chung menu con nằm trong cột điều kiện để vừa màn hình. Nhóm Thể loại hiển thị kèm kiểu bìa đã chọn.
- `/admin/sach` (duyệt14/11): ngoài bảng giữ tìm tên/mã và nút Bộ lọc có số nhóm đang áp dụng; tái sử dụng CSS dropdown trên; `Import sách` dùng nút phụ secondary, `Thêm sách` là CTA chính.
- Bảng gồm Xuất bản (có Chưa xuất bản), Khả dụng, Thể loại & Kiểu bìa, Nơi lưu trữ, Thiếu thông tin; desktop hai cột, mobile nhóm cuộn ngang trên điều kiện.
- Chọn nhiều nhóm rồi Áp dụng mới cập nhật URL/tải và về trang1. Đặt lại chỉ xóa bản chọn tạm; đóng/click ngoài/Escape hủy bản tạm. Search/phân trang giữ điều kiện đã áp dụng; Back/reload khôi phục URL.
- Nhãn điều kiện bên ngoài có nút ×; bỏ từng nhãn/Xóa tất cả áp dụng ngay, giữ tìm kiếm. Board book bỏ kiểu bìa; thùng0 là chưa phân thùng. Escape/đóng/áp dụng trả focus về nút Bộ lọc.
- Báo lỗi (Error State): viền và nhãn đỏ (`#D92D20`), icon cảnh báo tam giác (⚠️) góc phải ô, helper text đỏ.
- Native select giữ một chevron16px bên phải/không lặp và đủ padding; module chỉ đổi background-color, không reset ảnh bằng shorthand background (sửa18/11).
- Áp dụng đồng bộ cho toàn bộ trang quản trị (`/admin/*` và `/admin/dang-nhap`). Vùng nội dung `.admin-main-wrap` dùng nền xám `#F4F5F7` với các card trắng `#FFFFFF` (`border-radius: 14px`, viền `#EAECF0`, bỏ tấm xám lồng nhau): Đơn hàng giữ bảng dưới màu trắng, riêng thẻ tab đang mở ở danh sách đơn tô nền pastel theo màu nhãn (cam `Đang đóng gói` `#FED7AA` / `#B45309`) kèm chip số trắng, còn 2 tab chi tiết đơn nằm trong khay segmented `#E2E8F0` (tab chọn nền trắng chữ `#2563EB`); Khách hàng và `/admin/sach` gộp tìm kiếm/bộ lọc vào đầu card bảng trắng (phân trang nằm dưới card trên `#F4F5F7`); Sửa/Import/Xem trước sách, Combo sách, Flash Sale, Thùng rác và Tổng quan bọc phần nội dung chính trong card trắng.
- Vùng upload file dùng chung (`app-file-upload`, chốt 30/11): card nền xanh nhạt bo `12px`, khung nét đứt `#2563EB` kéo-thả có hiệu ứng Lift + Cloud Bounce (giảm chuyển động theo `prefers-reduced-motion`), thanh footer tên file/tóm tắt + nút thùng rác; áp dụng tại Nhận cọc/Hoàn tiền, Import sách và Bộ ảnh sách (nút `Thay ảnh` dùng pill gọn đồng bộ Banner).

## Thanh điều hướng Admin Sidebar — 06/11 (cập nhật 28/11/2026)

- **Accordion & Submenu**: `Quản lý sách` mặc định mở; `Nhân viên` (`Hồ sơ nhân viên`, `Lịch làm việc`, `Bảng công`) mặc định đóng (tự mở khi đang ở route nhân viên/chấm công). Submenu nối đường nhánh cong mảnh `#E2E8F0`; mục con active nền `#FEF2F2` chữ `#9B1C28`.
- **Thu gọn (owner 22/12)**: nút icon khung có vạch bên phải logo (`Thu gọn sidebar`/`Mở sidebar`) đổi sidebar 240px thành dải icon 72px, trượt 0,2s; khi thu gọn nút nằm ngay dưới logo. Trình duyệt nhớ ở `memay.admin-sidebar.v1` (`rail`/`full`), mặc định mở. Menu con hiện bảng bên phải có tên nhóm: rê chuột để xem, bấm hoặc bàn phím thì giữ mở; chọn mục, bấm ngoài hoặc Esc thì đóng. Mục khác hiện tên khi rê; chân còn avatar (rê thấy email · vai trò) và Đăng xuất. Style ở `admin-rail.scss`.
- **Ghi chú nhanh (owner 22/12)**: `Ghi chú +` và các ô tròn dưới Thùng rác; bong bóng tối khi rê, vòng viền màu là chưa xem, bấm mới tắt; thu gọn thì là một icon. [Contract](../specs/QUICK_NOTES.md).
- **Responsive mobile (26/12)**: `≤ 768px` có thanh trên cùng dính khi cuộn: `☰` (chấm xanh khi có ghi chú chưa xem), logo, nút live của owner. `☰` mở menu trượt từ trái; đóng bằng `✕`, vùng tối, Escape hoặc khi chọn một trang.
- **Nút phụ trong ⋮ (owner 22/12)**: đầu trang và mỗi dòng chỉ để lộ nút chính, các nút còn lại vào nút tròn ⋮ bên phải nó (`shared/action-menu`, bàn phím và focus theo [menu ⋮ của đơn](ORDER_BILL.md#header)). Giữ ngoài: trang chỉ có một nút, nút cuối form, Xuất Excel/Khóa ở Bảng công, Chuyển sang đóng gói.

## Trạng thái UX dùng chung

Loading, empty, error, forbidden, not-found, unsaved changes và concurrent edit đều cần mô tả/test khi chuyển thành technical spec. Focus rõ, nút có nhãn, form có label, badge không dựa duy nhất vào màu. Public đọc được từ HTML đầu tiên theo chiến lược render đã qua spike; browser API của wishlist/clipboard không chạy trong server initialization.

- Hộp xác nhận (owner 27/12, thay `window.confirm`): mọi câu hỏi có/không gọi `Confirm.ask` ở `shared/confirm`; khung kính mờ quanh thẻ trắng, icon tròn, nút hủy bên trái, nút hành động bên phải ghi đúng việc (`Bỏ thay đổi`), không ghi `OK`. Đỏ khi mất dữ liệu, con trỏ ở nút hủy; xanh khi xác nhận nghiệp vụ, con trỏ ở nút hành động. Esc, ✕, bấm ra ngoài là hủy.
- Hộp này không dừng trang như `window.confirm`: sau khi có câu trả lời phải kiểm lại trạng thái rồi mới làm. Đóng tab hoặc tải lại trang vẫn là hộp của trình duyệt (`beforeunload`), không đổi giao diện được.

## Trạng thái triển khai M3 local

Home/catalogue/combo/detail đã nối API, gallery 2–8 ảnh thật (M5), metadata/OG/404 và no-store trên local. Gallery desktop ảnh trước lớn + hai ảnh dưới, mobile một cột nội dung. Bộ lọc dùng details có thể đóng/mở, checkbox tuổi, select thể loại/kiểu bìa; URL giữ query/sort/page. M4 đã thêm wishlist theo mục trên.

Nội dung liên hệ nằm trong dialog native: textarea chọn được, nút copy, mở Zalo khi có link, Escape đóng và trả focus. Link hotline/nhóm lấy cấu hình môi trường; chưa có thì hiển thị đang cập nhật. Chưa kiểm chứng mở Zalo thật hoặc preview crawler Cloudflare.

## Xem ảnh và phản hồi khi nhập sách —30/10

Grid quản trị dùng thumbnail320, khung220px/contain ổnđịnh và chỉtải khi vào
viewport. Nút “Xem ảnh lớn” giữ preview1280 choOWNER/STAFF đượcphép đọc;
dialog hỗtrợ Escape/đóng/trảfocus. Trạngthái đangtảipreview/lỗipreview/tảilại
riêng với đangupload/đãupload; lỗixemảnh khôngbiến thành lỗitạo sách.
Taxonomy có làm mới thủcông; lịch sử chỉtải khi mở. Đăngthànhcông
đi thẳng sang bảnresponse chínhthức, không GET lại ngay khi handoff còn hợp lệ.
Mất phản hồi vẫn thửlại cùng lầnđăng, không tựtạo cuốn thứhai.

## Import CSV/Excel —31/10

OWNER mở Import sách từ danh sách; giao diện tinh gọn đi thẳng vào bước Kiểm tra file (đã bỏ khối hướng dẫn field),
chọn file, kiểm toàn file rồi xác nhận
nhập sách Ẩn. Bỏ bước chuẩn bị/nút tải mẫu theo yêu cầu01/11. Lỗi chỉ rõ dòng/cột để sửa ngoài Excel; chọn file mới xóa preview cũ.
File chỉ ở memory tab; mất phản hồi có retry đúng file/fingerprint, hết phiên giữ
file để đăng nhập và kiểm lại. Receipt dẫn editor từng sách; không bulk publish.
Danh sách có lọc/nhãn Chưa xuất bản và placeholder; ARCHIVED+publishedAtnull
dùng nút Xuất bản, sách từng công khai dùng Hiện sách. Ảnh/editor giữ nguyên.
V4 giữ NXB/tác giả/mô tả sách optional, thêm don_gia_kg optional. Có thì preview
hiện đơn giá và hai giá tự tính; trống hiện Chưa nhập giá và bổ sung khi thêm ảnh.
Form sửa tay được; load/upload ảnh không tính lại giá, thiếu giá chặn xuất bản.
File7/16/20cột cũ vẫn nhận, giữ giá/receipt, không tự gộp dòng trùng tên.
[Contract và hướng dẫn](BOOK_IMPORT.md), [schema](../context/DATA.md#format-file-import--contract-duyệt31102026).

## Trạng thái khởi động và tải dữ liệu — 04/11/2026

- User đổi yêu cầu05/11: mỗi lần mở/reload document luôn hiện logo Mẹ Mây112px
  giữa nền sáng400ms sau decode ảnh rồi fade120ms. Overlay ngoài app-root nên
  HTML SSR/cache vẫn hiện logo. Chuyển route Angular không lặp màn hình mở trang.
- Reduced-motion giữ400ms và bỏ fade. Failsafe8s để overlay không khóa trang nếu
  ảnh/script lỗi; tắt JS bỏ overlay. CSR chậm tiếp tục có fallback Đang mở tiệm sách,
  sau10s chưa bootstrap hiện link tải lại.
- Cập nhật14/11: logo header và cả startup-splash/bootstrap-screen bo tròn50%;
  giữ ảnh nguồn/kích thước hiện hành, áp dụng cả lần đầu mở và reload.
- Home và Flash Sale có skeleton5cột desktop/2cột mobile; danh mục4cột,3cột ở
  ≤1050px và2cột ở≤720px. Detail skeleton ảnh + nội dung, xếp dọc mobile.
- Skeleton có role=status/aria-busy, hình khối trang trí aria-hidden, reduced-motion
  tắt animation; lỗi chuyển sang PublicError hiện hành, không giữ skeleton vô hạn.
- Detail chỉ tải ảnh lớn được chọn; thumbnail ưu tiên WebP320. URL cùng asset/
  size/format/cacheKey ổn định để tái sử dụng cache và xác thực ETag.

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
- Book card Home/catalogue/chủ đề/related: tối đa1tag đầu ở góc dưới trái ảnh,
  nềncream/chữđỏ có tương phản; không chồng giá/discount/stock/wishlist, pointer-events
  none, text dài ellipsis, label đầy đủ vẫn screenreader đọc và titletooltip.
- Detail dưới tiêu đề hiện tất cảtags theo thứ tự, wrap/mobile, khônglink/filter.
  Khôngfeatures khôngplaceholder; khungảnh giữ kích thước, không layoutshift đáng kể.
- Preview mô phỏng khách với tất cả ảnh ACTIVE và tags; ghi chú và nguồn ảnh chỉ ở admin.

## Box tiện ích & hỗ trợ bên dưới Banner Hero — 06–07/11/2026 (chuẩn mẫu IPM)

- **Vị trí & Bố cục**: Đặt ngay dưới Banner Hero trên Trang chủ (`/`), 4 box ngang trên Desktop (`repeat(4, 1fr)`) và lưới 2x2 thu gọn nằm trên băng trắng tràn 100% mép-tới-mép ở Mobile (`≤720px`: cao từ `50px`, icon `20px`, chữ `.72rem`, giữ mỗi số hotline 1 dòng không gãy số).
- **Thẻ thông tin**: Nền trắng `#FFFFFF`, viền đỏ thương hiệu 1px `#9B1C28`, bo góc vuông 4px chuẩn mẫu IPM, hover bóng đổ nhẹ và đổi sắc đỏ đậm `#7D131E`. Icon SVG đỏ trần (không nền phụ), tiêu đề in hoa đậm 2 dòng (`font-weight: 800`).
- **4 nội dung**:
  1. "ƯU ĐÃI VẬN CHUYỂN" (icon 🚚): mở popup chi tiết ưu đãi vận chuyển (`ShippingPromoDialog`).
  2. "KEEP SÁCH 14 NGÀY" (icon túi có khoá, 14/12): mở popup keep đơn (`KeepDialog`), thay "Cách hỏi mua sách".
  3. "CỘNG ĐỒNG MẸ MÂY" (icon 👥): link mở Zalo Group từ cấu hình `contactConfig.groupUrl` (tab mới).
  4. "HOTLINE" (icon 📞 đặc kèm 3 sóng âm IPM): tiêu đề `HOTLINE:` và 2 dòng số `0966 075 005` / `0703 260 005` in đậm căn giữa (link `tel:` trực tiếp).

### Popup "Ưu đãi vận chuyển" & "Keep đơn" — 06/11, 14/12/2026

- **Khung & Backdrop dùng chung**: Modal `<dialog>` HTML5 rộng `min(760px, calc(100% - 32px))`, bo góc 20px, bóng đổ mềm `0 16px 48px rgba(41, 39, 36, 0.22)`, backdrop `rgba(30, 27, 24, 0.65)` kèm `backdrop-filter: blur(3px)`. Nút ✕ tròn góc trên bên phải, nút chính `Đã hiểu` đỏ thương hiệu `#9B1C28` ở chân, hỗ trợ phím Escape và click backdrop đóng tự nhiên và trả focus về nút kích hoạt.
- **Popup "Ưu đãi vận chuyển" (`ShippingPromoDialog`)**:
  - **Header**: Hình tròn 105px (85px mobile) nền `#FDF2F2` chứa SVG xe tải giao hàng đồng bộ bảng màu Mẹ Mây (`#9B1C28`, `#FBE4E6`, `#E06C78`, `#F59E0B`), tiêu đề `Ưu đãi vận chuyển tại Mẹ Mây` font `Baloo 2` đỏ `#9B1C28`.
  - **5 khung thông tin** (lưới 2x2 cho 4 mức đơn ở trên + khung thứ 5 trải ngang `grid-column: 1 / -1` ở dưới; mobile `<= 640px` xếp 1 cột), bên trái mỗi khung là chấm tròn nhỏ `.step-dot` viền đỏ `#9B1C28`:
    1. `Đơn dưới 150k` — `Ship 25k`
    2. `Đơn 150k - 300k` — `Ship 20k`
    3. `Đơn 300k - 500k` — `Ship 16k`
    4. `Đơn trên 500k` — `Hỗ trợ 50% ship không quá 50k`
    5. `Quy định khối lượng` — `Áp dụng cho đơn dưới 3kg. Mỗi kg chênh ra thêm + 6k/kg`
- **Popup "Keep đơn tại Mẹ Mây" (`KeepDialog`, 14/12)**: cùng khung; SVG túi có khoá; câu mở đầu "Chưa muốn nhận ngay?…"; 4 bước chỉ tiêu đề (chốt qua Zalo · cọc · giữ đến 14 ngày · báo chốt đơn). Nút chính `Nhắn Zalo để keep sách` (hotline từ cấu hình liên hệ, thiếu thì `zalo.me/0703260005`), nút phụ `Xem câu hỏi thường gặp` cuộn tới FAQ và đặt focus tiêu đề. Chữ duyệt: [spec HOME-FAQ-01](../specs/HOME_FAQ_POLICIES.md).

## Carousel 10 cuốn trên Trang chủ & Quản trị "Hiển thị sách nổi bật" — 07/11/2026

- **Trang chủ (`/`) & Kệ carousel (`app-book-carousel`)**:
  - Tất cả các kệ sách (`Sách mới đăng`, `Board books cho bé nhỏ`, `Picture books`, và khối `Flash Sale`; kệ `Bộ sưu tập` đã gỡ 21/12) hiển thị tối đa **10 cuốn** trên một thanh trượt ngang (`scroll-snap-type: x mandatory`).
  - Khung nhìn hiển thị 5 thẻ trên Desktop, 3 thẻ trên Tablet (`≤ 850px`), `2.2`–`2.25` thẻ trên Mobile (`≤ 720px`, ló cuốn thứ 3 bên phải); trên Mobile kệ `.shelf` tràn 100% mép-tới-mép (`width: 100%`, không bo góc, ngăn cách bằng đường kẻ `--line`) và thẻ sách trong carousel có viền mảnh + bo góc `8px` tách bạch rõ từng cuốn (giữ `Xem tất cả →` ở góc phải tiêu đề kệ). Từ 29/11 (owner chọn phương án 3) nền Home dưới banner là trắng `--surface` (tối giữ `--page`); kệ desktop bỏ thẻ trắng, bo góc và bóng, các kệ ngăn bằng đường kẻ `--line`, kệ cuối không kẻ.
  - Nút mũi tên tròn hai bên (`‹` / `›`): mỗi lần bấm trượt đúng **1 cuốn sách** (`1 card width + gap`); tự động làm mờ và khóa (`disabled`) nút trái khi ở đầu dãy hoặc nút phải khi ở cuối dãy; ẩn nút nếu kệ có từ 5 cuốn trở xuống.
  - Ảnh bìa trong kệ chỉ tải khi kệ còn cách màn hình 300px (17/12); trước đó, kể cả HTML SSR, là khung trống đúng cỡ.
- **Quản trị `/admin/sach-noi-bat` ("Hiển thị sách nổi bật")**:
  - Nằm trong nhóm menu **Quản lý sách**, chỉ dành cho quyền `OWNER`.
  - Cho phép tìm kiếm trực quan theo tên sách, mã sách hoặc NXB (lọc theo đúng thể loại của kệ), bấm `+ Ghim` tối đa 10 cuốn/kệ, sắp xếp thứ tự ưu tiên bằng nút `↑` / `↓` hoặc `Bỏ`.
  - Hiển thị nhãn trạng thái từng cuốn ghim: `Đang hiển thị trên Home` (khi `PUBLISHED` & `AVAILABLE`) hoặc cảnh báo `Đã bán / Đang ẩn — tự động nhường chỗ trên Home`.

## Hàng chờ và Thùng rác

- Trang sửa sách có hàng chờ ghim bên phải trên desktop. Màn hình hẹp mở
  hộp thoại qua nút Chưa xuất bản. Danh sách lọc sách Ẩn chưa từng đăng,
  hỗ trợ tìm tên/mã và phân trang.
- **Xuất bản và mở cuốn tiếp theo** chuyển cuốn sau khi xác nhận ghi
  thành công. Chọn cuốn đầu tiên trong hàng chờ theo thứ tự cập nhật mới
  nhất và ID giảm dần, bỏ qua từ khóa trong panel. Hàng chờ hết hoặc tải lỗi
  thì ở lại. **Lưu và xuất bản** ở lại cuốn hiện tại. Đổi cuốn dùng kiểm
  tra thay đổi chưa lưu và thao tác ảnh đang chạy.
- Cột Thao tác (25/11) căn giữa: nút `Hết hàng` viền trung tính cao 40px cạnh nút thùng rác SVG `currentColor` 20px trong ô 40×40; OWNER, sách tồn > 0. Mở hộp thoại `X → 0`; xong cập nhật tại chỗ, tồn 0 hiện nhãn xám "Hết hàng". Nút hàng loạt `Đánh dấu hết hàng (N cuốn)` bỏ qua cuốn đã 0; 409 báo ngay trong hộp thoại và tải lại danh sách.
- Thùng rác mở hộp thoại tên/mã, cảnh báo xóa vĩnh viễn sau 7 ngày; trang chung ba tab `/admin/thung-rac` và nút ở Khách/Đơn theo [TRASH](TRASH.md).
- Hai ảnh bổ sung có checkbox **Hiện trên trang sách**, mặc định tắt.

## Quản lý khách hàng —12/11/2026

Bố cục theo ba ảnh list/form/detail owner gửi, giữ màu đỏ hiện hành; bảng phẳng
trong panel viền nhẹ, form nhóm chính/bổ sung, profile và empty order history.
Nhãn Tên Zalo/Tên TikTok/Tên Threads, chỉ text username, không link.
Contract UI/dirty/modal/search/role tại [CUSTOMERS](CUSTOMERS.md);
[bằng chứng desktop/mobile và giới hạn](../verification/CUSTOMER_VERIFICATION.md).

## Sáng/tối public — duyệt14/11/2026

- Switch 60×44px bên trái ngôn ngữ (cả desktop/mobile; trên `≤720px` thu gọn còn 48×38px scale ~0.78 nhưng vẫn giữ hiện tên `Mẹ Mây` cạnh logo tròn ở cả màn `≤420px`). Chỉ phần khách, admin/login giữ sáng.
- Sáng mặc định; nhớ light/dark qua localStorage memay.theme.v1. Không tự theo
  hệ điều hành, không lưu tài khoản/backend; storage lỗi vẫn chuyển trong phiên.
  Xóa dữ liệu ở trang bảo mật thì về sáng và tiếng Việt ngay, không cần tải lại.
- Thay đổi23/11: bỏ Rive, dùng switch CSS/SVG thuần (Uiverse jolly-chicken-91,
  MIT) có sẵn trong HTML SSR; click/Enter/Space, theme là nguồn trạng thái.
- Không tải runtime/WASM/canvas; reduced motion tắt mọi animation/transition.
  Kích thước cố định60×44px (track60×34), không đổi khi hydrate.
- Nền than ấm/chữ sáng/đỏ hồng cho dark; nền nút vẫn đỏ sẫm dưới chữ trắng.
  Ảnh sách/logo/banner giữ nguyên màu. Không triển khai nhân vật/chatbot ở đây.
- Khóa bấm/timeout6s của Rive (14/11) đã gỡ cùng Rive: chuyển CSS0.4s không
  lệch trạng thái nên mỗi lần bấm đổi theme ngay, không cần aria-disabled.
- [Bằng chứng và giới hạn](../verification/THEME_VERIFICATION.md).
