# Feedback của khách trên trang chủ (`HOME-FEEDBACK-01`)

Trạng thái: **owner duyệt 29/12/2026**, đã gộp `dev`, chờ triển khai và nghiệm thu; [plan](HOME_FEEDBACK_PLAN.md), [contract hiện hành](../product/HOME_FEEDBACK.md). Branch `claude/home-feedback` từ `dev`.
Migration `V61__home_feedback.sql`, chỉ thêm. Nguồn quyết định: **[owner]** là owner chốt trong phiên;
**[agent]** là lựa chọn của agent, owner sửa được.

## 1. Mục đích

Khách mới thấy người mua trước nói gì về tiệm trước khi nhắn Zalo, nhất là nỗi lo "sách cũ có dơ không".
Nội dung là **ảnh chụp tin nhắn thật** của khách, đã che thông tin cá nhân; chủ tiệm tự thêm, sắp xếp, ẩn, gỡ
trong admin. [owner: ảnh thật, che tên, chủ tự sửa trong admin; agent: mục đích]

**Coi là hỏng nếu:**
- khách mở được từ máy chủ một ảnh chưa lưu, đang ẩn hoặc đã gỡ, hoặc mở được file gốc;
- băng tự trôi khiến khách không kịp đọc hoặc không tự vuốt được;
- trang chủ mở chậm hơn, hoặc nhảy bố cục khi ảnh tải xong;
- dọn ảnh định kỳ xóa mất ảnh feedback đang dùng.

**Không làm:** sao đánh giá, tên hoặc avatar khách (MASTER_PLAN loại đánh giá sao không có dữ liệu); khách tự gửi
feedback trên web; công cụ cắt/che ảnh trong admin; sửa tiêu đề khối trong admin; dữ liệu có cấu trúc `Review`;
trang `/feedback` riêng cho khách; nhân viên (STAFF) quản lý feedback.

## 2. Các cách đã cân nhắc

| Phần | Cách | Đánh đổi | Kết luận |
|---|---|---|---|
| Khối trang chủ | Cùng chiều rộng, cao tự nhiên (như Resend) | Ảnh ngắn để lại khoảng trắng lớn, rõ nhất trên điện thoại | Loại |
| | **Dải cao đều, 2 ảnh ngắn xếp chồng một cột** | Kín dải, không cắt ảnh; phải tính chiều rộng cột theo tỉ lệ ảnh | **Chọn** [owner] |
| | Tường ảnh so le; thẻ có câu trích gõ lại | Trang dài thêm; phải gõ lại chữ | Loại |
| Admin | **Trang riêng `Feedback khách`, tự che ảnh trước khi tải** | Thêm một mục menu | **Chọn** [owner] |
| | Thêm khối vào trang Sách nổi bật | Trang đó đã có 2 nút lưu riêng | Loại |
| | Trang riêng kèm công cụ che ảnh bằng canvas | An toàn nhất nhưng thêm hẳn một màn hình | Để sau nếu cần |
| Sidebar | **Nhóm `Trang chủ web` gồm cả Livestream** | Livestream đổi chỗ | **Chọn** [owner] |
| | Nhóm như trên, Livestream đứng riêng; hoặc lồng 3 cấp | Thêm mục cấp 1; hoặc thêm lần bấm và bảng con lồng nhau | Loại |

## 3. Khối trên trang chủ

### 3.1 Vị trí và chữ

- Sau kệ sách cuối, **trước** `app-home-faq` (đoạn "Mua sách ngoại văn cũ tại Mẹ Mây" đi liền FAQ). [agent]
- Tiêu đề `Khách nói gì về Mẹ Mây`, dòng phụ `Tin nhắn thật từ các ba mẹ đã mua sách ở tiệm.`
  Tiếng Anh: `What our customers say` / `Real messages from parents who bought books from us.` [agent]
  Cỡ và font tiêu đề giống `Câu hỏi thường gặp`.
- Không có ảnh nào đang hiện, hoặc `/home` lỗi: ẩn cả khối, không chừa chỗ.

### 3.2 Bố cục

Dải tràn hết chiều ngang màn hình; thẻ bo 14px, viền `--line`, không nền, để ảnh chat nền tối và nền sáng đều gọn.

| | Desktop | `≤720px` |
|---|---|---|
| Chiều cao dải `H` | 520px | 440px |
| Khoảng cách trong cột `g` | 16px | 12px |
| Khoảng cách giữa các cột | 20px | 12px |
| Chiều rộng cột tối đa | 460px | `84vw` |

- Tỉ lệ mỗi ảnh `r = cao / rộng`. Ảnh `r ≥ 1` đứng một cột. Ảnh `r < 1` ghép với ảnh ngắn kế tiếp thành một cột,
  nên ảnh ngắn thứ hai có thể đứng sớm hơn thứ tự chủ xếp. Ảnh ngắn lẻ cuối cùng đứng một mình, căn giữa theo chiều cao.
- Rộng cột = `(H − g × (n − 1)) / Σr`, `n` là số ảnh trong cột; chạm trần thì cột thấp hơn `H` và căn giữa.
- Ảnh chụp cả màn hình dài: tính `r` tối đa 2,2, phần dưới bị cắt trong thẻ và xem đủ khi phóng to. Đây là trường hợp
  duy nhất ảnh bị cắt.
- `r` lấy từ `width`/`height` backend trả, nên SSR ra đúng kích thước, không nhảy bố cục.

### 3.3 Chuyển động

- Trôi phải sang trái khoảng **30px/giây**, lặp liền mạch. [owner: trôi chậm như Resend; agent: tốc độ]
- Vùng cuộn ngang thật (`overflow-x: auto`), `requestAnimationFrame` cộng dần `scrollLeft`. Không dùng CSS `transform`
  vì khách sẽ không vuốt được. Giữ vị trí ở biến số thực vì trình duyệt có thể làm tròn `scrollLeft`.
- Dừng khi: rê chuột, focus bên trong, đang chạm hoặc đang vuốt, đang mở ảnh lớn, khối ngoài màn hình, tab ẩn.
  Sau khi vuốt xong 2,5 giây thì trôi tiếp. Chỉ nhảy vòng lặp khi đà vuốt đã hết, để iOS không bị khựng.
- `prefers-reduced-motion: reduce`: không tự trôi, vẫn vuốt được.
- Dưới 4 ảnh đang hiện: đứng yên, căn giữa, không nhân bản; không vừa màn hình thì vuốt ngang. Từ 4 ảnh: SSR xuất một bộ, trình duyệt thêm bản sao vừa đủ
  để lấp màn hình rộng. Bản sao `aria-hidden`, không nhận focus bàn phím, bấm vẫn phóng to được.
- Không có nút tạm dừng riêng, theo quyết định cũ của banner (không dots/pause). [agent]
- `/home` tải lại ngầm khi Flash Sale đổi đợt: dải không được giật về đầu.

### 3.4 Ảnh và phóng to

- `srcset` từ biến thể 800 và 1600 WebP, mô tả bằng **chiều rộng thật** của biến thể (recipe tính 800/1600 theo cạnh dài).
- Chỉ gắn `src` khi khối còn cách màn hình 300px, cùng cách với `app-book-carousel`. Không tải trước, không ảnh hưởng LCP.
  Vì vậy HTML từ SSR chưa có `src`; mô tả ảnh nằm ở nhãn của nút bọc ảnh (`Phóng to ảnh: <mô tả>`).
- Bấm ảnh mở `<dialog>` xem trọn ảnh; đóng bằng ✕, bấm nền, Escape; trả focus về ảnh vừa bấm. Không có nút trước/sau. [agent]
- `alt` là mô tả chủ nhập; để trống thì lưu `Feedback của khách Mẹ Mây`.

## 4. Trang admin `Feedback khách`

Route `/admin/feedback`, chỉ OWNER, STAFF vào thẳng link thì về `/admin/sach`. Tiêu đề tab `Feedback khách | Mẹ Mây`.

- Lưới thẻ theo đúng thứ tự trên trang chủ. Mỗi thẻ: ảnh thu nhỏ không cắt, ô **Mô tả ảnh** (tối đa 300 ký tự), công tắc
  **Hiện/Ẩn**, tay nắm kéo thả, nút lên/xuống cho bàn phím và điện thoại, nút xóa.
- Đầu trang: `Đang hiện X trên Y ảnh, tối đa 20`, nút **+ Thêm ảnh** (chọn nhiều file), nút **Lưu thay đổi**.
- Ảnh mới mặc định **Hiện**, nằm cuối. Chưa bấm Lưu thì trang chủ chưa đổi.
- Có ảnh mới thì hiện ô tick **"Ảnh mới đã che tên, số điện thoại, địa chỉ và mặt bé"**. Chưa tick mà bấm Lưu: toast đỏ,
  không gửi. Lưu xong thì bỏ tick. Ô này chỉ kiểm ở giao diện. [agent]
- Dòng nhắc cạnh nút thêm ảnh: che thẳng vào ảnh trước khi tải và xin phép khách; máy chủ giữ cả file gốc.
- JPG, PNG, WebP tĩnh, tối đa 10 MiB và 25 MP. Ảnh đang xử lý hoặc lỗi thì khóa nút Lưu, có **Thử lại** từng ảnh.
- Mọi thông báo dùng toast chung, đỏ khi thiếu hoặc lỗi. Rời trang khi chưa lưu thì hỏi bằng hộp xác nhận dùng chung.
- Lưu bị 409 do phiên khác đã lưu: giữ bản đang sửa, toast đỏ nhắc tải lại để đối chiếu.
- Không dùng thùng rác: xóa và lưu là gỡ hẳn; muốn tạm cất thì dùng Ẩn. [agent]

## 5. Sidebar admin

```
Tổng quan
Quản lý sách  ▸  Sách · Chủ đề · Combo sách
Trang chủ web ▸  Sách nổi bật · Flash sale · Livestream · Feedback khách      (chỉ OWNER)
Khách hàng
Đơn hàng
Nhân viên     ▸  Hồ sơ nhân viên · Lịch làm việc · Bảng công
───
Thùng rác
```

- Route cũ giữ nguyên. Nút `Bắt đầu live` dưới logo không đổi. STAFF không thấy nhóm `Trang chủ web`.
- Thêm giá trị `home` cho `NavGroup` và icon ngôi nhà đơn sắc `currentColor` trong `admin-nav-icon.ts`.
- Vẫn mỗi lúc mở một nhóm. Tải trang hoặc chuyển tới một trang thuộc nhóm nào thì nhóm đó bung ra; trang không thuộc nhóm
  nào thì giữ nguyên nhóm đang mở. [agent]
- Bản thu gọn 72px và menu điện thoại dùng đúng cơ chế bảng con hiện có. `groupButton()` đang chọn id bằng một điều kiện
  hai nhánh, phải đổi thành bảng tra cho ba nhóm.
- Menu dài nhất còn khoảng 372px (hiện 402px), vẫn vừa cửa sổ cao 800px.

## 6. Dữ liệu và API

### 6.1 `V61__home_feedback.sql`

- Mở rộng `hero_banner_upload_purpose_check` thêm `FEEDBACK`.
- `home_feedback_config(id = 1, version)`, cùng kiểu `hero_banner_config`.
- `home_feedback_item(position 0–19 PK, media_id UNIQUE → hero_banner_upload, alt VARCHAR(300) không rỗng, visible BOOLEAN)`.

### 6.2 Endpoint (prefix `/api/v1`)

| Method/path | Hành vi |
|---|---|
| GET `/admin/home-feedback` | `{version, items:[{id, alt, visible, previewUrl, width, height}]}`, gồm cả ảnh ẩn |
| PUT `/admin/home-feedback` | `{version, items:[{id, alt, visible}]}`; tối đa 20, không trùng ID; trả bản mới |
| POST `/admin/home-feedback/uploads` | Multipart `file`, `requestKey`; 202, cùng contract với banner |
| GET `/admin/home-feedback/uploads/{id}` và `/{id}/content` | Trạng thái xử lý; xem trước JPEG 800, `no-store` |
| GET `/home-feedback/{id}/content?size=800\|1600&format=webp\|jpg` | Công khai, **chỉ ảnh đang có trong danh sách và `visible`**, còn lại 404 |
| GET `/home` | Thêm `feedback:[{id, alt, src, srcset, width, height}]`, chỉ ảnh hiện, đúng thứ tự |

- `GET /admin/**` đang mở cho cả STAFF, nên phải thêm `/admin/home-feedback` và `/**` vào nhóm `hasRole("OWNER")`.
- Dùng lại upload, hàng đợi, worker và recipe `hero-v1`. Worker không đổi: recipe co ảnh theo `fit: inside` nên giữ tỉ lệ.
- Lưu: khóa config, kiểm `version`, khóa upload theo thứ tự UUID; chỉ nhận ảnh `FEEDBACK` đã `READY`, còn hạn, do chính
  chủ tải lên hoặc đang có trong danh sách. Gửi y như cũ thì không tăng version, không ghi audit.
- Audit `HOME_FEEDBACK` ghi trước/sau. Đây cũng là thứ xóa cache HTML trang chủ ở edge, nên không được bỏ.

### 6.3 Gỡ ảnh

- Ảnh bị gỡ được đặt `expires_at = clock_timestamp()` (banner và combo để 24 giờ), nên lần dọn kế tiếp, mỗi giờ một lần,
  xóa cả file gốc lẫn các biến thể.
- Ảnh đang trong danh sách có hạn `infinity`, kể cả ảnh ẩn, nên không bị dọn. `HeroBannerMedia.cleanup()` thêm điều kiện bỏ qua ảnh có
  trong `home_feedback_item` làm lớp chặn thứ hai, như banner và combo.
- Gỡ hoặc ẩn xong, máy chủ trả 404 ngay. Trình duyệt đã xem có thể giữ bản lưu tối đa 24 giờ vì ảnh dùng chung header
  `max-age=86400, immutable`; bản sao lưu cũ vẫn còn file tới khi hết hạn sao lưu. Nói rõ cho chủ, không hứa xóa tuyệt đối.

### 6.4 Các chỗ phải thêm đường dẫn ảnh mới

`SecurityConfiguration` (cho phép GET công khai và giữ `Cache-Control`), `RequestLimitFilter.MEDIA`, regex `banner` trong
`worker-runtime.ts`, và `previewUrl` trong `HeroBannerMedia.status()` đang chỉ phân biệt combo với banner.

## 7. Để người code tự quyết

- Luồng tải ảnh đang có hai bản gần giống nhau (`HeroBannerEditor`, `ComboImages`). Nên tách phần dùng chung từ `ComboImages`
  thay vì chép bản thứ ba; không bắt buộc sửa trang banner.
- Tên component, cách chia file, cách ghép cột (miễn SSR và trình duyệt ra cùng kết quả), hình icon ngôi nhà.
- Không thêm thư viện.

## 8. Tiêu chí nghiệm thu

1. Chủ thêm, sửa mô tả, đổi thứ tự, ẩn, xóa rồi lưu; trang chủ đổi đúng sau khi tải lại.
2. Gỡ hoặc ẩn ảnh: gọi thẳng link ảnh nhận 404; ảnh đang dùng còn nguyên sau khi `cleanup()` chạy.
3. STAFF nhận 403 ở mọi endpoint `/admin/home-feedback`, kể cả GET, và không thấy nhóm `Trang chủ web`.
4. Hai phiên cùng sửa: phiên lưu sau nhận 409, bản đang sửa còn nguyên.
5. Có ảnh mới mà chưa tick che thông tin thì không lưu được.
6. Dải cao đều, không khoảng trắng lớn, với ảnh ngang, dọc, nền tối và ảnh chụp cả màn hình; đạt ở 375, 768, 1440, 1920px,
   cả nền sáng và tối, tiếng Việt và tiếng Anh.
7. Tự trôi, dừng và chạy lại đúng mục 3.3; giảm chuyển động thì đứng yên. **Vuốt thử trên iPhone và Android thật.**
8. 0 ảnh: khối biến mất. 1–3 ảnh: đứng yên, căn giữa. 20 ảnh: không tải trước khi cuộn gần tới.
9. HTML do SSR trả về có tiêu đề và mô tả từng ảnh; không nhảy bố cục khi ảnh tải xong.
10. Sidebar đúng mục 5 ở bản đầy đủ, thu gọn và điện thoại, gồm bàn phím, Escape và rê chuột.
11. Test frontend, `build`, `build:workers`, `check:workers:proxy` và `verify` backend đạt; migration chạy trên bản sao dữ liệu.

## 9. Triển khai và bàn giao

- Backend và frontend lên theo thứ tự nào cũng được: frontend mới thiếu `feedback` thì ẩn khối; frontend cũ bỏ qua trường thừa.
  Trang admin chỉ chạy khi backend mới đã lên. Sao lưu database và `root/banners` trước V61.
- Khi code xong, cập nhật `DESIGN.md` (trang chủ, sidebar), `HERO_BANNERS.md` (loại upload), `DATA.md`, `HOME_LIVE.md` (vị trí
  mục Livestream) và `ROLLOUT_CHECKS.md`; tạo contract `docs/product/HOME_FEEDBACK.md` nếu cần tách.
- Ảnh khách không đưa vào Git, fixture hay log. Test dùng ảnh tự tạo.

**Chủ tiệm làm trước khi đăng:** che thông tin và xin phép khách. Trong 5 ảnh mẫu, ảnh sinh nhật còn mặt bé, tên bé, tên người
được tag và biển trường (nên bỏ hoặc cắt lấy dòng cảm ơn); ảnh ghép "Sức mạnh của 1 bộ sách hay" nên cắt riêng đoạn chat.
Nên có từ 8 ảnh để màn hình rộng không thấy lặp ngay.
