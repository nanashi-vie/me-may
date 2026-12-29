# Quyền truy cập và bảo vệ dữ liệu

## Quyền theo luồng

| Luồng | Người được phép | Kiểm tra tại backend |
|---|---|---|
| Catalogue công khai | Khách chưa đăng nhập | Chỉ trả listing công khai và ảnh được phép xem. Bảo vệ cả detail theo slug, lookup và media trực tiếp. |
| Catalogue quản trị | OWNER và STAFF đọc, OWNER ghi | Kiểm quyền khi sửa, xuất bản, thay vị trí và tải ảnh riêng theo từng API. |
| Hồ sơ khách | OWNER ghi, STAFF đọc và tìm | Giới hạn truy vấn vào vùng admin. Chống ghi đè bằng version, lưu lịch sử thay đổi. |
| Ghi chú nhanh ở sidebar | OWNER ghi, STAFF chỉ đọc | `/api/v1/admin/quick-notes`; service kiểm lại OWNER. Client chỉ polling khi tab đang mở và có thao tác trong 10 phút, để không giữ phiên 60 phút sống mãi. [Spec](../specs/QUICK_NOTES.md) |
| Khung livestream: trạng thái và clip | Khách đọc; chỉ OWNER đọc và ghi phần quản trị | `GET /api/v1/live` và `/live/clips/**` công khai, chỉ đọc; clip phải còn trong danh sách và đã xử lý xong. `/api/v1/admin/live/**` chặn STAFF/anonymous cả GET, ghi cần CSRF; service kiểm lại OWNER. [Contract](../product/HOME_LIVE.md) |
| Ảnh feedback của khách ở trang chủ | Khách xem ảnh đang hiện; chỉ OWNER quản lý | `GET /api/v1/home-feedback/{id}/content` công khai nhưng chỉ trả ảnh đang trong danh sách và đang hiện, còn lại 404. `/api/v1/admin/home-feedback/**` chặn STAFF/anonymous cả GET, ghi cần CSRF; service kiểm lại OWNER. [Contract](../product/HOME_FEEDBACK.md) |
| Đơn nội bộ, tiền và giao hàng | OWNER | Chặn STAFF cả khi đọc. Lịch sử đơn trong hồ sơ khách cũng phải kiểm theo quyền đơn. |
| Xóa đơn, khách, sách | OWNER kèm PIN chủ mỗi lần | Kiểm PIN của đúng tài khoản OWNER trước khi vào Thùng rác và trước khi dọn; 5 lần sai khóa 5 phút. [Thùng rác](../product/TRASH.md) |
| Dashboard Tổng quan | OWNER (STAFF chỉ thấy thẻ chào) | `GET /api/v1/admin/dashboard` chặn STAFF/anonymous ở backend, kể cả GET. Tiền và số đơn không lộ cho STAFF. |
| Chấm công | Phiên OWNER đang đăng nhập, nhân viên xác nhận hồ sơ bằng PIN | PIN có thời hạn xác nhận ca. Giới hạn lần thử và khóa theo hồ sơ. |

Contract chi tiết ở [catalogue](../product/CATALOGUE.md),
[khách hàng](../product/CUSTOMERS.md), [đơn hàng](../product/ORDERS.md)
và [chấm công](../product/ATTENDANCE.md).

## Phiên, media và vận hành

- Clip livestream là file không tin cậy: worker chỉ đọc kiểu MP4/MOV và chỉ giao thức `file`. Bản công khai
  đã bỏ metadata (gồm vị trí quay) nhưng **giữ tiếng**, nên chủ phải nghe thử trước khi dùng.
  File gốc còn nguyên metadata trong `banners/staging` và backup, không có đường dẫn nào phát ra. Clip đã gỡ trả 404, nhưng trình duyệt đã tải có thể giữ tới 24 giờ.
- Ảnh feedback là tin nhắn thật của khách: chủ phải che thông tin và xin phép trước khi tải, vì máy chủ giữ cả file gốc và web không tự
  che. Ô xác nhận đã che chỉ kiểm ở giao diện. Ảnh gỡ hoặc ẩn trả 404 ngay; trình duyệt đã xem có thể giữ tới 24 giờ, bản sao lưu cũ
  giữ tới khi hết hạn. [Cách gỡ](../product/HOME_FEEDBACK.md#4-gỡ-ảnh-và-khi-khách-yêu-cầu-gỡ)
- Khi web đang bật live, backend gọi ra `www.tiktok.com` để biết tiệm còn live không: không cookie, không tài khoản, không gửi
  dữ liệu khách, giới hạn 10 giây và 256 KB, không ghi nội dung trả về vào log. Endpoint không chính thức, owner đã chấp nhận
  rủi ro; tắt bằng cách để trống `MEMAY_LIVE_TIKTOK_USER`. [Contract](../product/HOME_LIVE.md#tự-tắt-và-tự-gia-hạn-theo-tiktok)
- Đọc số tiền trên bill: khi có key, backend gửi ảnh bill (có tên, số tài khoản của khách) tới OpenRouter, rồi Gemini nếu cần. Chỉ
  OWNER gọi được. Mọi request tới OpenRouter kèm `data_collection: "deny"` để không tới bên dùng dữ liệu huấn luyện; không đọc
  bill của khách bằng Gemini miễn phí. Không theo chuyển hướng, giới hạn 10 giây và 256 KB; log chỉ có nguồn, model, kết quả, mã
  HTTP và thời gian. Tắt bằng cách để trống hai key. [Điều kiện bật](../product/ORDER_PAYMENTS.md#đọc-số-tiền-từ-ảnh-bill-owner-duyệt-28122026)
- Số đếm truy cập: `POST /api/v1/metrics/visit` và `/book-views/{mã}` là endpoint public,
  miễn CSRF vì không có phiên và chỉ tăng bộ đếm theo ngày. Không lưu IP, cookie, mã thiết bị
  hay user agent; bảng chỉ có số. Worker trả 204 cho bot rõ ràng và chuyển
  `CF-Connecting-IP` cho đường dẫn metrics. Cloudflare edge đặt header này trên mọi request
  đi qua proxy; ranh giới riêng tư là backend chỉ dùng nó trong bộ nhớ để giới hạn 60 tín
  hiệu/phút (IPv6 tính theo dải /64), không ghi xuống database hay log, còn origin chỉ vào được qua Tunnel nên header
  không bị giả từ ngoài. Vượt giới hạn thì bỏ qua và vẫn trả 204. Số đếm là xấp xỉ.
  [Thiết kế](../product/DASHBOARD.md#6-backend).

- Spring Security thực thi quyền sau Worker và frontend. Browser gửi cookie phiên
  tới proxy cùng origin. Dùng CSRF cho thao tác ghi, trả no-store ở vùng admin.
  - Mỗi request có phiên đều đối chiếu tài khoản hiện tại (`SessionAccountFilter`): tài khoản bị tắt, đổi quyền
    hoặc đổi mật khẩu thì phiên cũ hết ngay. Lệnh ghi catalogue đọc lại dòng OWNER trong chính transaction.
  - Đăng nhập luôn tạo phiên mới, không mang theo mở khóa PIN của người trước.
  - Token CSRF nằm trong cookie `MEMAYCSRF` (`HttpOnly`, `SameSite=Lax`, path `/api`), header vẫn là `X-CSRF-TOKEN`;
    khách chưa đăng nhập xin token không tạo phiên trên server.
  - Trang HTML do Worker trả có `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` và HSTS 30 ngày (chỉ HTTPS,
    chỉ đúng host). Muốn bỏ HSTS thì trả `max-age=0`, không chỉ gỡ header.
  - Lịch sử sách trả cho STAFF không có sự kiện và mã đơn; `combos/books` không trả sách trong Thùng rác cho STAFF.
  [Cách kiểm local](../runbooks/LOCAL.md).
- Giới hạn lượt gọi theo IP: xem [mục riêng](#giới-hạn-lượt-gọi).
- Metadata nguồn và ảnh nội bộ chỉ dành cho quyền tương ứng. Origin Nginx chỉ
  đọc derived qua mạng nội bộ. Worker lấy job bằng credential riêng trên cổng
  management. DB/catalogue quyết định quyền kể cả khi bytes vẫn còn trên đĩa.
  [Hệ thống ảnh](../product/IMAGES.md).
- Credential JDBC, token worker và secret Dokploy/Cloudflare Access thuộc môi
  trường vận hành. Khi cần truy cập SSH hoặc Docker, operator kiểm quyền thực tế
  cho tài khoản đang dùng. Ghi nhận revision, kết quả và lỗi đã lược dữ liệu nhạy cảm.
  [Hạ tầng và nguồn xác nhận](INFRASTRUCTURE.md).
- Trước release, đối chiếu runtime DB role với migration role, rate limit đăng
  nhập, cookie/CSRF và quyền trực tiếp qua API trên đúng hostname. Thử đọc
  dữ liệu ẩn qua URL cũ/cache, xác nhận backup off-host phục hồi được DB và
  media. Ghi kết quả theo candidate tại [tiến độ](../PROGRESS.md).

## Giới hạn lượt gọi

Hai lớp. Backend tự đếm nên vẫn chạy khi đổi nơi deploy FE; rule ở Cloudflare chặn trước khi request tới Worker và Dell.

| Nhóm trong backend | Ngưỡng cho mỗi IP | Biến môi trường (`0` là tắt) |
|---|---|---|
| Đăng nhập sai | 10 lần/15 phút | `MEMAY_LIMIT_LOGIN_FAILURES` |
| API công khai và `/auth/**` | 300 request/phút | `MEMAY_LIMIT_PUBLIC_PER_MINUTE` |
| Ảnh sách, combo, banner, clip | 1.500 request/phút | `MEMAY_LIMIT_MEDIA_PER_MINUTE` |

- Vượt ngưỡng trả `429` kèm `Retry-After`: `too_many_requests`, `too_many_attempts` hoặc `login_busy`. `RequestLimitFilter`
  chạy trước Spring Security nên lượt bị chặn không tốn câu SQL nào. API admin và `/metrics/**` không tính vào đây.
- Đăng nhập khóa theo IP, không theo tài khoản, để người ngoài không khóa được owner. Lần đúng và lần thiếu CSRF không tính;
  đang bị khóa thì mật khẩu đúng cũng phải chờ. Toàn server kiểm tối đa 2 mật khẩu cùng lúc, chờ quá 2 giây trả `login_busy`.
- Bộ đếm nằm trong RAM của một instance: khởi động lại là về 0, chạy nhiều instance thì mỗi bản đếm riêng. Theo dõi tối đa
  10.000 IP mỗi nhóm; quá số đó thì IP mới không bị đếm, để web không tự đóng với khách. Log chỉ ghi loại giới hạn, không ghi IP.
- **IP khách** đọc từ header `MEMAY_CLIENT_IP_HEADER`, mặc định `CF-Connecting-IP`. Worker và API cùng zone nên Cloudflare
  tự chuyển IP thật của khách sang API ([tài liệu](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip-in-worker-subrequests)).
  Header này phải do proxy đứng trước tự đặt, nếu không khách giả được IP:
  - API không còn qua Cloudflare: đổi sang header do Traefik đặt (`X-Real-Ip` hoặc `X-Forwarded-For`, lấy mục cuối).
  - FE rời Workers mà API vẫn qua Cloudflare: mọi khách sẽ mang IP của server FE và dùng chung một ngưỡng. Phải cho server FE
    gửi kèm IP khách cùng một khóa bí mật trước khi chuyển.
- **Rule Cloudflare** (gói Free: 1 rule, đếm 10 giây, chặn 10 giây, lọc theo path): path bắt đầu bằng `/api/`, 300 request/10 giây
  mỗi IP, Block. Rule áp cho cả hai hostname. Chống DDoS làm nghẽn đường mạng vẫn dựa vào Cloudflare.
