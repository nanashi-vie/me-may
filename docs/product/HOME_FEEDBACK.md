# Feedback của khách trên trang chủ (`HOME-FEEDBACK-01`)

Contract hiện hành. Lý do chọn và các cách đã loại nằm ở [spec](../specs/HOME_FEEDBACK.md), giữ tới khi owner nghiệm thu.
**[owner]** là owner chốt, **[agent]** là lựa chọn của agent, owner sửa được.

Nội dung là **ảnh chụp tin nhắn thật** của khách, đã che thông tin cá nhân. Không có sao đánh giá, tên hay avatar khách,
dữ liệu có cấu trúc `Review`, hay chỗ cho khách tự gửi feedback.

## 1. Khối trên trang chủ

- Nằm sau kệ sách cuối, trước đoạn giới thiệu tiệm và `Câu hỏi thường gặp`.
- Tiêu đề `Khách nói gì về Mẹ Mây`, dòng phụ `Tin nhắn thật từ các ba mẹ đã mua sách ở tiệm.`
  Tiếng Anh: `What our customers say` / `Real messages from parents who bought books from us.` Chữ ở `messages-home.ts`.
- Không có ảnh nào đang hiện, hoặc `/home` lỗi: ẩn cả khối, không chừa chỗ. Ảnh nào tải lỗi thì bỏ riêng ảnh đó.

### Bố cục (`strip-layout.ts`)

| | Desktop | `≤720px` |
|---|---|---|
| Chiều cao dải | 520px | 440px |
| Khoảng cách trong cột / giữa các cột | 16px / 20px | 12px / 12px |
| Chiều rộng cột tối đa | 460px | `84vw` |

- Ảnh dọc đứng một cột. Ảnh ngang ghép với ảnh ngang kế tiếp thành một cột, nên ảnh ngang thứ hai có thể đứng sớm hơn thứ tự chủ
  xếp. Ảnh ngang lẻ cuối cùng đứng một mình, căn giữa.
- Chiều rộng cột tính từ tỉ lệ ảnh để các cột cao bằng nhau. Chạm trần chiều rộng thì cột thấp hơn và căn giữa.
- Ảnh chụp cả màn hình dài hơn 2,2 lần chiều rộng: thẻ chỉ hiện phần trên. Đây là trường hợp duy nhất ảnh bị cắt.
- Kích thước lấy từ `width`/`height` của API, nên HTML từ SSR đã đúng cỡ và không nhảy bố cục.

### Chuyển động (`strip-drift.ts`)

- Trôi sang trái 30px/giây bằng `scrollLeft` thật, nên khách vuốt được bất cứ lúc nào. Máy dùng chuột có thanh cuộn mảnh dưới dải,
  chỉ hiện khi rê chuột vào; máy bật giảm chuyển động thì thanh này luôn hiện.
- Đứng yên khi: rê chuột, focus bằng bàn phím (`:focus-visible`), đang chạm, đang mở ảnh lớn, khối ngoài màn hình, tab ẩn.
  Vuốt hoặc cuộn xong 2,5 giây thì trôi tiếp từ chỗ khách dừng.
- Đóng ảnh lớn thì focus về ảnh vừa bấm. Nếu khách mở bằng chuột hoặc chạm, focus đó không giữ dải lại; mở bằng bàn phím thì có.
- Từ 4 ảnh đang hiện mới trôi. SSR xuất một bộ, trình duyệt thêm bản sao vừa đủ lấp màn hình; bản sao `aria-hidden`, không nhận
  phím Tab, bấm vẫn phóng to được. Dưới 4 ảnh: đứng yên, căn giữa, không vừa thì vuốt ngang.
- `prefers-reduced-motion: reduce`: không trôi, không nhân bản, vẫn vuốt được.

### Ảnh và phóng to

- Ảnh chỉ tải khi khối còn cách màn hình 300px. `srcset` là WebP 800 và 1600, ghi theo chiều rộng thật của biến thể.
- Bấm ảnh mở xem lớn trên nền tối; đóng bằng ✕, bấm nền hoặc Escape. Ảnh dài hơn 2,2 lần chiều rộng thì cuộn dọc để đọc, ảnh khác
  thu vừa màn hình. Không có nút trước/sau. Ảnh vừa bị gỡ mà khách còn mở trang cũ: khung xem lớn tự đóng, ảnh rời khỏi dải.

## 2. Trang admin `/admin/feedback`

Chỉ OWNER; STAFF vào thẳng link thì về `/admin/sach`. Mục `Feedback khách` nằm trong nhóm sidebar `Trang chủ web`.

- Mỗi thẻ có ảnh thu nhỏ không cắt, **Mô tả ảnh** (tối đa 300 ký tự), công tắc **Hiện trên trang chủ**, tay nắm kéo thả, nút lên/xuống,
  **Xóa**. Mô tả để trống thì lưu `Feedback của khách Mẹ Mây`; khách dùng trình đọc màn hình nghe được mô tả này.
- Tối đa 20 ảnh, tính cả ảnh ẩn. JPG, PNG, WebP tĩnh, tối đa 10 MiB và 25 MP. Ảnh mới nằm cuối và mặc định hiện.
- Tối đa 60 ảnh đã tải mà chưa lưu trong 24 giờ cho mỗi OWNER, đủ để chọn lại cả danh sách hai lần. Quá số đó thì ảnh báo cách xử lý:
  xóa ảnh lỗi, lưu các ảnh đã xong rồi thêm lại.
- Trang chủ chỉ đổi khi bấm **Lưu thay đổi**. Ảnh đang tải hoặc lỗi thì khóa nút Lưu; ảnh lỗi có **Thử lại**.
- Có ảnh mới thì phải tick `Ảnh mới đã che tên, số điện thoại, địa chỉ và mặt bé` mới lưu được. Ô này chỉ kiểm ở giao diện.
- Phiên khác đã lưu trước: báo đỏ, giữ nguyên bản đang sửa, có nút tải lại danh sách. Rời trang khi chưa lưu thì hỏi lại.
- Không dùng Thùng rác: xóa rồi lưu là gỡ hẳn. Muốn tạm cất thì tắt công tắc.

## 3. API (prefix `/api/v1`)

| Method/path | Hành vi |
|---|---|
| GET `/admin/home-feedback` | `{version, items:[{id, alt, visible, previewUrl, width, height}]}`, gồm cả ảnh ẩn |
| PUT `/admin/home-feedback` | `{version, items:[{id, alt, visible}]}`; tối đa 20, không trùng ID; lệch version trả 409 `version_conflict` |
| POST `/admin/home-feedback/uploads` | Multipart `file`, `requestKey`; 202, cùng contract với [banner](HERO_BANNERS.md) |
| GET `/admin/home-feedback/uploads/{id}` và `/{id}/content` | Trạng thái xử lý; xem trước JPEG 800, `no-store` |
| GET `/home-feedback/{id}/content?size=800\|1600&format=webp\|jpg` | Công khai, **chỉ ảnh đang trong danh sách và đang hiện**, còn lại 404 |
| GET `/home` | Thêm `feedback:[{id, alt, src, srcset, width, height}]`, chỉ ảnh hiện, đúng thứ tự |

- Mọi endpoint `/admin/home-feedback` đòi OWNER, kể cả GET: STAFF 403, chưa đăng nhập 401, thiếu CSRF 403.
- Lưu chỉ nhận ảnh loại `FEEDBACK` đã xử lý xong, còn hạn, do chính chủ tải lên hoặc đang có trong danh sách.
- Lưu y như cũ thì không tăng version và không ghi audit. Có đổi thì ghi audit `HOME_FEEDBACK`; audit này cũng là thứ xóa cache HTML
  trang chủ ở edge, nên không được bỏ.
- Bảng dữ liệu ở [DATA](../context/DATA.md#feedback-của-khách--v61). Ảnh dùng chung bảng upload, hàng đợi, worker và recipe `hero-v1` của banner.

## 4. Gỡ ảnh, và khi khách yêu cầu gỡ

1. Vào `Trang chủ web → Feedback khách`, bấm **Xóa** ở ảnh đó rồi **Lưu thay đổi**.
2. Từ lúc lưu, link ảnh trả 404. Lần dọn kế tiếp (mỗi giờ một lần) xóa cả file gốc lẫn các bản thu nhỏ trên máy chủ.
3. Còn hai nơi giữ bản cũ, không xóa ngay được: trình duyệt đã xem ảnh có thể giữ tối đa 24 giờ, và bản sao lưu cũ giữ tới khi hết hạn
   sao lưu. Trả lời khách đúng như vậy, không hứa xóa tuyệt đối.

**Ẩn** cũng làm link trả 404 ngay nhưng file vẫn nằm trên máy chủ. Ảnh **tải nhầm rồi xóa khi chưa lưu**: khách chưa bao giờ mở được,
nhưng file còn trên máy chủ tối đa 24 giờ, tới lần dọn kế tiếp.

**Trước khi đăng một ảnh:** xin phép khách; che thẳng vào ảnh tên, số điện thoại, địa chỉ, biển trường, tên và mặt bé. Máy chủ giữ cả
file gốc, nên che bằng ứng dụng rồi mới tải. Nên có từ 8 ảnh để màn hình rộng không thấy lặp ngay.

## 5. Rollout V61

V61 chỉ thêm: hai bảng mới và giá trị `FEEDBACK` cho `hero_banner_upload.purpose`. Backend và frontend lên theo thứ tự nào cũng được:
frontend mới gặp backend cũ thì ẩn khối, frontend cũ bỏ qua trường thừa. Trang admin chỉ chạy khi backend mới đã lên.

1. Sao lưu database và thư mục ảnh `root/banners` theo [runbook triển khai](../runbooks/DEPLOYMENT.md).
2. Triển khai, kiểm `flyway_schema_history` có dòng 61 `success = true`. Số dòng `hero_banner_upload` không đổi so với trước.
3. Trang chủ vẫn như cũ, chưa có khối feedback. Banner, ảnh combo và clip live vẫn mở được.
4. Vào `/admin/feedback` bằng OWNER, thêm một ảnh, lưu. Tải lại trang chủ: khối hiện trên FAQ, bấm ảnh phóng to được.
5. Chép link ảnh, xóa ảnh đó, lưu: link phải trả **404**, khối biến mất. Mở bằng tab ẩn danh để không dính bản lưu 24 giờ.
6. Đăng nhập STAFF: không thấy nhóm `Trang chủ web`; gọi thẳng `GET /api/v1/admin/home-feedback` nhận 403.
7. **Rollback: chỉ lùi code, không đảo V61.** Backend cũ không biết hai bảng này. Muốn tắt riêng khối thì ẩn hết ảnh rồi lưu.

## 6. Đã kiểm đến đâu (29/12/2026)

- Chạy V61 trên bản sao tạm của database dev: 60→61 thành công, 7 dòng `hero_banner_upload` giữ nguyên nội dung.
- Trình duyệt thật (Chromium) với 20 ảnh tự vẽ đủ loại, bản Workers local: 375, 768, 1440, 1920px, sáng/tối, Việt/Anh; 0, 1, 3, 4, 10, 20 ảnh.
  Trôi 30,0px/giây; chỗ nối vòng lặp lệch tối đa 0,5px mỗi khung hình; dải không gây nhảy bố cục; trang không cuộn ngang.
- WebKit 27.2 (nhân của Safari) với màn hình iPhone 13: trôi, chạm phóng to, đóng, giữ khi còn ngón tay, giảm chuyển động đều đúng.
- Hết ảnh khi đang xem lớn: vẫn đóng được, trang không bị đơ. Gỡ ảnh trên máy chủ khi trang đang mở: khung xem lớn đóng, ảnh biến mất.
  Kéo thanh cuộn bằng chuột tới và lui đều được.
- Admin: thêm quá 20, chưa tick, lưu, xung đột phiên, rời trang, xóa rồi 404; sidebar đầy đủ, thu gọn và điện thoại.
- **Chưa kiểm:** vuốt bằng ngón tay trên iPhone và Android thật; iOS Simulator (máy chưa cài Xcode); production.
