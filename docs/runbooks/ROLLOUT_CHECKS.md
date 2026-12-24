# Kiểm tra nơi lưu trữ và bill trước rollout

Áp dụng khi owner chuẩn bị đưa candidate có V20 hoặc V37 lên môi trường đích.
Dùng dữ liệu tổng hợp trên QA cách ly cho các ca cần ghi. Operator ghi lại
revision backend/frontend, image digest, tên môi trường và phiên bản Flyway.

## Nơi lưu trữ V20

1. Kiểm Flyway trên đích. Với bản sao trước V20, xác nhận migration thêm danh
   mục thùng và khóa ngoại nullable. Kiểm sách cũ và sách import chưa phân thùng.
2. Trên browser, OWNER tạo Thùng 1, lưu sách, mở lại và chọn cùng thùng cho
   sách khác. Tạo/chọn 2 và 10, kiểm thứ tự số. Thử nhập sai/trùng, xác nhận
   dữ liệu form còn nguyên. Hủy form sau khi thêm thùng rồi kiểm thùng còn dùng được.
3. Đổi và bỏ vị trí. Đối chiếu audit và từ chối khi dùng version cũ. Kiểm tiêu đề
   trường và giá trị trên form. Sách chưa phân thùng vẫn lưu và xuất bản theo contract.
4. Lọc danh sách nhiều trang theo từng thùng hoặc Chưa phân thùng, kết hợp với
   bộ lọc khác rồi quay lại từ editor. Kiểm STAFF xem/lọc được, backend từ chối
   tạo/đổi thùng. Kiểm API public và preview không chứa danh mục hoặc vị trí.
5. Ghi kết quả riêng cho create–select–save–reopen–filter. Đối chiếu retry,
   import và contract [nơi lưu trữ](../product/CATALOGUE.md#nơi-lưu-trữ-sách).

## Đơn nội bộ và bill V37

1. Xác định phiên bản thực của Flyway và image đang chạy. Ghi checksum schema,
   bản sao DB/media off-host và kết quả diễn tập restore trên đích cách ly.
   Kiểm schema V34–V36 cho đơn trước khi áp V37 theo chuỗi migration.
2. Diễn tập trên bản sao. V37 thêm cột nullable cho chế độ khách thanh toán.
   Bill cũ có thể chưa có mode. Kiểm dữ liệu cũ, khoản thu và receipt,
   mã trả cước J&T và cách tính số dư.
3. Sau khi owner cho rollout, triển khai backend tương thích trước frontend.
   Đối chiếu digest/schema, health, quyền OWNER/STAFF và CSRF qua hostname thật.
   Kiểm public catalogue/cache/SEO sau thay revision. Với QA, kiểm hai tab, bill
   thu hộ và thanh toán theo tháng, ghi thu và tải lại số dư. Chạy ca hoàn đơn
   và kiểm tồn theo contract.
4. Nếu cần rollback, ngừng luồng ghi liên quan, ghi nhận giao dịch phát sinh
   và chọn image tương thích dữ liệu. Giữ đơn, khoản thu, reservation, receipt
   và audit. Đối chiếu trước khi mở lại ghi. Owner ghi lại kết quả/giới hạn ở
   [tiến độ](../PROGRESS.md) và [bằng chứng đơn](../verification/ORDER_VERIFICATION.md).

## Ảnh bill, hoàn đơn một bước và danh sách đơn V39

1. Trước V39: backup DB và media off-host; đếm `order_payments` theo `transaction_type`
   và `payment_method`, đếm đơn `UNSUCCESSFUL`, ghi số vào bằng chứng. V39 đổi PAYMENT
   thành DEPOSIT, bỏ cột phương thức, chuyển UNSUCCESSFUL về COMPLETED; chỉ áp khi
   dữ liệu đơn vẫn là dữ liệu thử như owner xác nhận 26/11.
2. Kiểm thư mục `<MEMAY_IMAGE_ROOT>/private/payment-proofs` ghi được bởi backend, nằm
   trong mount media đã backup, không được nginx/CDN public phục vụ.
3. Triển khai backend trước, frontend ngay sau: frontend cũ gửi tiền dạng JSON sẽ bị
   từ chối. Smoke: Nhận cọc có ảnh, xem ảnh (OWNER 200, STAFF 403), Hoàn tiền, VOID,
   Hoàn đơn từ Hoàn tất, sáu tab và menu ⋮. Rollback code không đảo được V39.

## Hãng vận chuyển và mã vận đơn V40

1. Trước V40: backup DB; đếm `orders` theo `shipping_provider` (dự kiến toàn "J&T"). V40 đổi
   "J&T" thành JNT, thêm ràng buộc JNT/SPX/PICKUP và chỉ mục `order_shipments.tracking_code`.
2. Backend trước, frontend ngay sau. Smoke: chốt bill Shopee Express và Khách tự lấy, Nhận cọc
   không ảnh có lý do, bàn giao tự lấy khi đã đủ tiền, mã "hi" bị từ chối, mã trùng đơn khác bị
   từ chối, sửa mã đổi J&T→Shopee Express. Rollback code không đảo V40 (giá trị JNT).

## Ngày bán và lô hàng của sách trong đơn V41

1. Trước V41: backup DB; đếm `order_items`. V41 thêm `sold_on` (điền từ `added_at` giờ Việt Nam,
   mặc định hôm nay, NOT NULL, chỉ mục) và `lot_label` (≤60, CHECK chỉ MANUAL).
2. Backend trước, frontend ngay sau (frontend cũ vẫn chạy: không gửi hai trường mới). Smoke: số
   dòng có `sold_on` bằng tổng dòng; thêm Sách ngoài có lô, sửa ngày bán về hôm trước (dòng đổi
   chỗ), ngày tương lai bị từ chối; gợi ý lô; tìm đơn theo TikTok có "@"; Hôm nay/Hôm qua.
   Rollback code không đảo V41 (hai cột thừa vô hại, `sold_on` có mặc định).

## Xuất Excel và nhập sửa theo mã V42

1. Trước V42: backup DB. V42 chỉ thêm `book_import_item.action` (mặc định CREATE), không đổi dữ
   liệu cũ; đếm `book_import_item` trước và sau phải bằng nhau.
2. Backend trước, frontend ngay sau (frontend mới gọi `GET /api/v1/admin/book-imports/export` và
   đọc `items`/`action`). Frontend cũ với backend mới vẫn nhập V1–V4 như cũ.
3. Smoke bằng OWNER: Xuất Excel (STAFF không thấy nút, gọi API trả 403) → nhập lại đúng file đó:
   0 Sửa, 0 lỗi, Xác nhận tắt. Sửa một ô vài cuốn → preview đúng cũ → mới → xác nhận; audit có
   `source=IMPORT`. Sửa một cuốn trên web rồi nhập file cũ có dòng đó: lỗi `phien_ban/conflict`.
   Mở file trong Excel, lưu, nhập lại: vẫn 0 Sửa (chưa kiểm với Excel thật).
4. Rollback code không đảo V42 (cột thừa vô hại). Sách đã sửa qua import không tự hoàn tác; dùng
   audit để khôi phục.

[Contract đơn](../product/ORDERS.md) · [Runbook triển khai](DEPLOYMENT.md) ·
[Khôi phục media](IMAGE_OPERATIONS.md).

## Mở lại đơn Hoàn tất (02/12, không migration)

Deploy backend trước frontend. Smoke trên đơn thử: Hoàn tất (J&T) → menu ⋮ có "Mở lại đơn đã chốt" →
nhập lý do → đơn về Đang keep (từ V51), mã vận đơn trống, tồn giữ nguyên.
Chốt lại, Hoàn tất bằng mã cũ bị chặn, mã mới đạt. Đơn Khách tự lấy và đơn đã Hoàn đơn không có nút.

## Đồng bộ hồ sơ khách và cọc keep (02/12, không migration)

Deploy backend trước frontend. Smoke: khách chưa có SĐT có đơn Nháp → sửa hồ sơ thêm SĐT/địa
chỉ → tab Xuất bill của đơn hiện thông tin mới. Đơn keep tiền sách dưới 100.000đ, cọc đủ tiền
sách → popup keep hiện đúng mức cọc, keep không cần lý do ngoại lệ.

## Dashboard Tổng quan và số đếm (03/12, V44)

1. Trước V44: backup DB. V44 chỉ thêm `site_visit_daily`, `book_view_daily` và index một phần
   `order_completed_revenue`; không đổi dữ liệu cũ. Kiểm Flyway đích đạt phiên bản 44.
2. Deploy backend trước, frontend/Worker ngay sau (frontend mới gọi `GET /api/v1/admin/dashboard`
   và `POST /api/v1/metrics/**`; Worker mới lọc bot và chuyển `CF-Connecting-IP` cho metrics).
3. Smoke OWNER: `/admin` hiện dải việc cần xử lý, 3 thẻ số, biểu đồ doanh thu, lượt truy cập,
   ngày bán đông nhất, Bán chạy, Được xem nhiều. Đổi 5 kỳ, URL đổi `?ky=`/`?tu=&den=`. Doanh
   thu kỳ bằng tổng "Tổng đơn" tab Hoàn tất lọc cùng ngày hoàn tất. STAFF vào `/admin` chỉ thấy
   thẻ chào; gọi API dashboard trả 403.
4. Smoke đếm: mở trang public và một trang sách trên trình duyệt sạch → Network có `POST
   /api/v1/metrics/visit` và `book-views/{mã}` trả 204, mở lại cùng ngày không gửi thêm; bảng
   đếm tăng đúng một. Gọi bằng user agent bot trả 204 mà không tăng. Chưa kiểm trên Workers thật.
5. Rollback code không đảo V44 (bảng và index thừa vô hại); số đếm chỉ có từ ngày deploy.

## Tìm đơn theo mã vận đơn và xóa hồ sơ nhân viên (06/12, V45)

1. Trước V45: backup DB. V45 chỉ thêm cột `employee_profile.deleted_at` và ràng buộc
   `deleted_at IS NULL OR NOT active`; dữ liệu cũ không đổi. Kiểm Flyway đích đạt phiên bản 45.
2. Deploy backend trước, frontend sau (frontend mới gọi `DELETE /attendance/employees/{id}`).
3. Smoke OWNER: ô tìm `/admin/orders` nhập đúng một mã vận đơn J&T đã bàn giao → ra đúng đơn;
   nhập thiếu một số → không ra theo mã. Tạo nhân viên thử, xóa từ menu hàng → biến mất khỏi
   Hồ sơ nhân viên và Lịch làm việc; nhân viên đang trong ca bị chặn xóa.
4. Rollback code không đảo V45 (cột thừa vô hại); hồ sơ đã xóa khi rollback sẽ hiện lại dạng
   Ngừng hoạt động.

## Flash Sale nhiều đợt (06/12, V46)

1. Trước V46: backup DB. V46 **xóa** `flash_sale`, `flash_sale_item` (dữ liệu thử, chủ ý), thêm `flash_sale_campaign`, `flash_sale_campaign_item` và cột `order_items.flash_sale_campaign_id`. Kiểm Flyway đích đạt phiên bản 46.
2. Deploy backend trước, frontend/Worker ngay sau. Giữa hai bước, màn admin Flash Sale cũ báo lỗi tải (chấp nhận được, chỉ OWNER dùng); `GET /flash-sale` public vẫn chạy.
3. Smoke OWNER: `/admin/flash-sale` hiện dải thẻ rỗng và form tạo mới. Tạo đợt (giờ gần), dán vài mã MM, đặt đơn giá/kg → giá gợi ý đúng (ví dụ 80.000đ/kg x 450 g = 36.000đ), sửa tay một dòng, lưu. Tạo đợt chồng giờ → lỗi "Trùng thời gian với đợt …". STAFF gọi API admin Flash Sale trả 403.
4. Smoke public: trước giờ bắt đầu `/flash-sale` hiện "Sắp mở" không có sách/giá, trang chủ hiện dải đếm ngược nếu còn dưới 24 giờ; qua giờ bắt đầu trang tự chuyển sang đợt đang chạy; sau khi kết thúc giá về giá tham khảo. Tạo đơn nội bộ với sách đang sale → đơn giá điền sẵn giá sale và nhãn "Flash Sale" ở chi tiết đơn.
5. Rollback: không quay lại jar cũ được (V46 xóa bảng cũ, Flyway validate cũng lỗi); rollback = khôi phục DB từ backup trước deploy, rồi chạy jar cũ. Thứ tự deploy: backend (V46) trước, frontend sau.

## ATTENDANCE-02 (V47, 07/12)

1. Trước V47: backup DB. V47 thêm `owner_pin_credential`, `attendance_month_note` và chuyển ghi chú tuần/tháng/nhân viên cũ vào ghi chú tháng; hai bảng ghi chú cũ giữ nguyên. Kiểm Flyway đích đạt phiên bản 47. Cấu hình phiên admin 60 phút (`server.servlet.session.timeout`).
2. Deploy backend trước, frontend/Worker ngay sau (frontend cũ gọi `GET /report`, `PUT /report/note` đã gỡ sẽ lỗi trong khoảng giữa; sửa, xóa hồ sơ và đặt lại PIN của frontend cũ cũng lỗi `400 validation_error` vì thiếu `ownerPin`).
3. **Chủ đặt PIN chủ ngay sau deploy** (Hồ sơ nhân viên → PIN chủ tiệm, cần mật khẩu tài khoản). Trước đó Bảng công, sửa/xóa hồ sơ và đặt lại PIN bằng PIN chủ bị chặn.
4. Smoke OWNER:
   - Nhập PIN ở mọi ô PIN: trình duyệt không hỏi lưu mật khẩu.
   - Bấm tên nhân viên đang hoạt động → vào Chấm công; thẻ công tuần đúng; chấm công xong hiện thông báo nổi và về danh sách; 5 phút không thao tác → về ô PIN.
   - Dòng nhân viên hiện "Đang làm từ …" khi có ca mở. Sửa/xóa hồ sơ cần PIN chủ; đặt lại PIN cần PIN cũ hoặc PIN chủ.
   - Bảng công: chưa mở khóa không có dữ liệu (API trả `423 owner_locked`); mở khóa một lần cho mọi tab; sửa ca có lý do ghi dấu ✎; Khóa/rời trang khóa lại.
   - Excel tháng công (ví dụ 11/11–10/12): tên file `bang-cong_DD-MM-YYYY_DD-MM-YYYY.xlsx`, không có ghi chú.
   - Lịch làm việc: ghi chú tháng hiện đúng tháng, tuần vắt tháng hiện hai ô; nội dung ghi chú cũ đã chuyển sang đúng tháng.
5. Rollback code không đảo V47 (bảng thừa vô hại, ghi chú cũ còn nguyên); jar cũ vẫn chạy được trên schema V47 nhưng mất PIN chủ và ghi chú tháng mới.

## Xuất Excel và Nhập lại đơn theo mã DH (10/12, không migration)

1. Deploy **backend trước, frontend ngay sau**. Frontend mới không gửi lý do sách trùng tên, backend cũ sẽ từ chối.
   Trong lúc lệch phiên bản, không dùng trang Nhập lại.
2. Smoke OWNER: Xuất Excel → chip Hôm nay/Hôm qua/7 ngày/Tất cả, bỏ tích Đóng gói/Hoàn tất; file chỉ có sheet `Don hang`.
3. Mở file bằng Excel thật, lưu, Nhập lại → "File không có thay đổi".
4. **Sửa 65 Ngày bán Đang keep**: chủ chọn file đã sửa ngày → Kiểm tra. Phải thấy **65 sửa, 24 đơn, 0 thêm, 0 xóa**,
   mọi dòng chỉ đổi Ngày bán. Khác số này thì dừng, không bấm Nhập (đơn đã đổi trên web sau lúc xuất là lý do thường gặp).
   Đúng thì Nhập, rồi kiểm tra lại cùng file phải ra "File không có thay đổi".
5. Rollback: chỉ code, rollback cả hai phía; ghi chú `RECONCILE_IMPORT` còn lại vô hại.

## Đồng bộ khách hàng – Xuất bill và kênh Facebook/Instagram (08/12, V48)

1. Trước V48: backup DB. V48 chỉ thêm `customer.facebook_name VARCHAR(150)` và `customer.instagram_id VARCHAR(100)` (nullable); dữ liệu cũ giữ nguyên. Kiểm Flyway đích đạt phiên bản 48.
2. Deploy backend trước, frontend sau (frontend mới đọc/gửi `facebookName`, `instagramId`, `customerProfile`, `syncCustomerProfile`, `duplicatePhoneMatches`).
3. Smoke OWNER:
   - Khách hàng: mở form sửa khách có Tên Facebook & Tên Instagram, lưu, thấy hiển thị ở chi tiết và cột "Kênh liên hệ" trên danh sách; tìm theo tên Facebook/Instagram ở cả Khách hàng và Đơn hàng.
   - Đồng bộ Bill → Khách: tạo khách chỉ có tên + tạo đơn Nháp → nhập SĐT & địa chỉ ở tab Xuất bill → bấm Lưu bill → sang hồ sơ khách kiểm tra SĐT/địa chỉ đã tự điền. Sửa SĐT/địa chỉ khác với hồ sơ cũ → mặc định tắt checkbox; khi tick "Cập nhật thông tin người nhận vào hồ sơ khách hàng" rồi lưu → hồ sơ khách và đơn đang mở khác cùng cập nhật (nếu SĐT trùng khách khác, hiện banner nhắc không chặn).
   - Đồng bộ Khách → Đơn: sửa Tên/SĐT/địa chỉ ở hồ sơ Khách hàng → đơn Nháp, Đang keep, Đang đóng gói (gồm card Giao hàng) cập nhật theo; đơn Hoàn tất và đơn đã sửa riêng người nhận giữ nguyên.
4. Rollback code không đảo V48 (cột mới nullable vô hại); jar cũ bỏ qua 2 cột mới.

## Mục Chủ đề — "Khám phá sách theo chủ đề" (08/12, V49)

1. Trước V49: backup DB. V49 thêm bảng `topic`, `listing_topic` và các index (`uq_topic_name_lower`, `idx_listing_topic_topic_listing`, `idx_topic_active_sort`, `idx_topic_cover_book_copy_id`); dữ liệu sách cũ giữ nguyên. Kiểm Flyway đích đạt phiên bản 49.
2. Deploy backend trước, frontend/Worker ngay sau (frontend mới gọi `/api/v1/topics`, `/api/v1/topics/{slug}`, `/api/v1/admin/topics`, nhận `topicStrip` trong `/home`, `topics` trong `/taxonomy`, `/books`, `/suggest`, và xuất Excel V5 25 cột có `chu_de`; import V5 mới vẫn nhận file 24 cột cũ).
3. Smoke OWNER:
   - `/admin/chu-de`: bấm **`+ Tạo chủ đề mới`** mở modal tạo chủ đề (không có ô nhập `Thứ tự`, tự sinh slug tiếng Việt, mô tả ≤ 500, bật `featuredOnHome`); kéo/thả trên dải **`"Khám phá sách theo chủ đề"`** và bấm **`Lưu thứ tự`** rồi kiểm tra thứ tự trên `/` khớp; sửa & đổi slug (kiểm sách ghim `TOPIC:<slug>` ở `/admin/sach-noi-bat` vẫn còn); thử **Xóa** chủ đề tạo nhầm (hiện số sách đang gắn, xác nhận xong sách vẫn còn nguyên); mở modal **`Thêm / xóa sách`** xem bảng sách thuộc chủ đề, thử tìm `+ Thêm`, mở `Dán nhiều mã` (từ chối > 200 mã), bấm `Đặt làm bìa`, `Xóa` từng cuốn và xóa nhiều cuốn đã chọn.
   - STAFF vào `/admin/chu-de` chỉ xem (API ghi & `reorder` trả `403`), vẫn gắn/bỏ chủ đề ở form sửa sách và lọc `Chủ đề` / `"Chưa có chủ đề"` ở `/admin/sach`.
   - Xuất Excel V5 ra 25 cột có `chu_de`; thử nhập lại 25 cột và thử nhập lại file 24 cột cũ (giữ nguyên chủ đề sách).
4. Smoke public & SSR/Workers:
   - Trên `/`: mục `Chủ đề ▾` trên nav ẩn chủ đề 0 sách; khối **`"Khám phá sách theo chủ đề"`** nằm ngay dưới Flash Sale, 8 ô desktop cuộn ngang có mũi tên, tên từng chủ đề in đậm căn giữa, ẩn chủ đề chưa có ảnh bìa `FRONT`, kệ chủ đề nổi bật hiện tiêu đề in đậm in hoa căn giữa trước `Bộ sưu tập`, và toàn bộ kệ trên `/` cùng 2 kệ liên quan ở `/sach/:slug` dùng nhãn `"Xem tất cả »"` ở góc dưới bên phải.
   - Kiểm `/chu-de/:slug` (tiêu đề in đậm căn giữa, 404 khi tắt `active`), lọc `?topic=` trên `/sach`, tìm/gợi ý trên thanh tìm kiếm, chip chủ đề trên `/sach/:slug`, và `curl`/HTML SSR từ Workers cho `/` và `/chu-de/:slug`.
5. Rollback code không đảo V49 (2 bảng mới không ảnh hưởng schema cũ); jar cũ bỏ qua bảng mới.

## Sách bán trong ngày và bỏ Giảm giá đơn (09/12, V50)

1. Trước V50: backup DB, chạy `select count(*) from orders where discount_amount<>0` (gồm đơn trong Thùng rác) phải là `0`; khác 0 thì V50 tự dừng, sửa tay các đơn đó trước. Sau deploy kiểm Flyway đạt 50 và cột `orders.discount_amount` không còn.
2. Deploy backend trước, frontend ngay sau (frontend mới gọi `/orders/sales-summary`, gửi `soldFrom/soldTo`, `sort=sold_*`; backend cũ trả 400 cho các tham số này). Jar cũ không chạy được trên DB đã V50 (còn đọc `discount_amount`): rollback code phải kèm restore backup.
3. Smoke OWNER `/admin/orders`: 3 card trên ô tìm ghi "hôm nay"; thêm một cuốn vào đơn Nháp → Sách bán/Tổng tiền/Khối lượng tăng đúng; `Hôm qua ▾` → Thêm sách đổi card sang hôm qua; Bộ lọc `Lọc theo` có Ngày thêm sách; sort `Thêm sách` ở tab Chờ xử lý; so số card một ngày với Xuất Excel đơn hàng cùng ngày (bỏ Đã hủy/Đã hoàn đơn).
4. Tổng quan: doanh thu không đổi trên dữ liệu không có giảm giá; ghi chú Bán chạy là "Doanh thu dòng không gồm phí ship."

## PIN chủ khi xóa, đối chiếu sách, bỏ Giao ngay (10/12, V51)

1. **Chủ đặt PIN chủ trước** (Hồ sơ nhân viên → PIN chủ tiệm); chưa có PIN thì không xóa được đơn, khách, sách.
2. Backup DB. V51 thêm `order_items.checked_at/checked_by`, đánh dấu sẵn đơn Đang đóng gói/Hoàn tất, đổi mọi đơn thành KEEP. Kiểm Flyway đạt 51.
3. Deploy backend rồi frontend **liền nhau**: giữa hai bước, nút xóa của frontend cũ báo lỗi vì chưa gửi PIN. Dấu đối chiếu cũ trên trình duyệt không chuyển sang; đơn Nháp/Đang keep dò lại.
4. Smoke OWNER trên dữ liệu thử:
   - Xóa một đơn Nháp: PIN sai thì hộp thoại còn mở, PIN đúng thì vào Thùng rác; khôi phục không hỏi PIN.
   - Đơn Nháp chưa đối chiếu → Chuyển sang đóng gói được (từ V54 tồn đã trừ lúc thêm sách); nút bàn giao khóa tới khi đủ dòng; danh sách đổi sang dòng xanh; mở máy khác vẫn thấy dấu.
   - Mở lại đơn đó → Đang keep, tồn giữ nguyên, hạn 14 ngày. Tổng quan hiện "(N chưa đối chiếu)".
5. Rollback code không đảo V51: jar cũ chạy được nhưng không chặn bàn giao; loại Giao ngay cũ không khôi phục được nếu không restore backup.

## Lô hàng sách website, tăng tồn nhanh, gợi ý tên sách (11/12, V52)

1. Backup DB. V52 chỉ bỏ ràng buộc `order_items_lot_manual_check`, không đổi dữ liệu. Kiểm Flyway đạt 52.
2. Deploy **backend trước, frontend ngay sau**, rồi tải lại các tab quản trị đang mở.
3. Smoke OWNER trên đơn Nháp thử:
   - Sách website hết hàng: nút "Có thêm 1 cuốn…" → Thêm vào đơn; tồn sách tăng 1, đơn có ghi chú Tăng tồn nhanh. Mở form
     rồi hủy: tồn không đổi. Trả lại tồn cũ ở trang Sách sau khi thử.
   - Ghi lô cho sách website; 3 card hiện dòng theo lô, cộng lại bằng số lớn; bấm một lô thì danh sách lọc đúng; Bộ lọc →
     Lô hàng → Chưa có lô; Xóa lọc.
   - Thêm Sách ngoài: bấm ô Tên sách hiện tên đã nhập, chọn thì giá và lô không đổi.
   - Xuất Excel, mở và lưu bằng Excel thật, sửa Lô hàng của một sách website, Nhập lại → đúng một thay đổi.
4. Rollback: chỉ code, V52 giữ nguyên. Sau khi đã ghi lô cho sách website **không quay lại backend cũ**: nhập Excel bằng
   bản cũ sẽ xóa các lô đó.

## Sửa sách trong đơn đã Hoàn tất (15/12, không migration)

1. Trước deploy, đếm đơn Hoàn tất có số giữ sách lệch với dòng sách (chỉ báo số, không sửa):
   `select count(distinct o.id) from orders o join (select order_id,book_copy_id,sum(quantity) q from order_items where book_copy_id is not null group by 1,2) i on i.order_id=o.id left join order_reservation r on r.order_id=o.id and r.book_copy_id=i.book_copy_id and r.state='CONSUMED' where o.status='COMPLETED' and coalesce(r.quantity,0)<>i.q`.
   Khác 0 vẫn deploy được: lần sửa đầu ghi lại reservation khớp dòng; tồn chỉ đổi theo phần chênh lệch.
2. Deploy **backend trước, frontend ngay sau**, rồi tải lại các tab quản trị (frontend cũ còn nút Sửa dòng sẽ nhận 409).
3. Smoke OWNER trên đơn Hoàn tất thử: menu 3 chấm → Sửa sách trong đơn; bỏ một cuốn website và thêm một cuốn khác → Xong,
   nhập lý do → Lưu; kiểm tồn hai sách, Tổng/Còn thu, một ghi chú `ORDER_CORRECTED`. Thử Hủy khi có thay đổi → hỏi xác nhận.
   Trả dữ liệu thử về như cũ bằng một lần sửa ngược.
4. Rollback: chỉ code. Đơn đã sửa vẫn đọc được bằng bản cũ.

## Tách đơn và chuyển tiền (V53, 16/12)

1. Backup DB. V53 chỉ thêm hai cột và ràng buộc cho `order_payments`, không đổi dữ liệu. Kiểm Flyway đạt 53.
2. Deploy **backend trước, frontend ngay sau**, rồi tải lại các tab quản trị đang mở.
3. Smoke OWNER bằng đơn thử Đang keep có cọc: tìm một cuốn, tích, Tách sang đơn mới; kiểm tồn còn bán không đổi, đã nhận của hai đơn cộng
   lại bằng số cũ, cùng hạn keep. Vô hiệu khoản chuyển ở đơn mới → tiền về đơn cũ. Hủy cả hai đơn thử và hoàn/vô hiệu tiền thử.
4. Rollback: frontend cũ dùng được. Khi đã có giao dịch chuyển, **không quay lại backend cũ**: bản cũ không đọc được loại giao dịch
   mới nên trang đơn đó lỗi và danh sách tính sai tiền.

### Tách sang đơn đã có (23/12, không migration)

1. Deploy **backend trước, frontend ngay sau**: backend cũ trả 400 khi nhận `targetOrderId` (không tạo nhầm đơn). Tải lại các tab quản trị.
2. Smoke OWNER bằng một khách thử: tách 1 cuốn sang đơn mới, tách tiếp 1 cuốn nữa và chọn đơn vừa tạo; không có đơn thứ ba, đã nhận của hai
   đơn cộng lại bằng số cũ, tồn còn bán không đổi. Hủy các đơn thử và hoàn/vô hiệu tiền thử.
3. Rollback: chỉ code, dữ liệu đã chuyển vẫn đọc được bằng bản cũ (từ V53).

## Đơn Nháp trừ tồn ngay (V54, 17/12)

1. Backup DB. V54 **đổi dữ liệu**: trừ tồn cho mọi đơn Nháp chưa xóa, đơn tạo trước được trước, ghi audit `ORDER_STOCK`. Trước khi deploy
   xem các mã sẽ thiếu:
   `select i.book_code_snapshot,count(distinct o.id) don,sum(i.quantity) can,(select sum(stock) from book_variant v where v.book_copy_id=i.book_copy_id) con from orders o join order_items i on i.order_id=o.id where o.status='DRAFT' and o.deleted_at is null and i.book_copy_id is not null group by i.book_copy_id,1 order by 1;`
2. Báo trước cho chủ: hủy các đơn Nháp bỏ quên, vì sách trong đó sẽ hiện Hết hàng trên web.
3. Deploy **backend trước, frontend ngay sau**, tải lại các tab quản trị. Không sửa đơn Nháp trong lúc backend đang đổi bản. Kiểm Flyway đạt 54.
4. Smoke OWNER: mở một đơn Nháp có mã thiếu → nhãn đỏ Thiếu tồn; đơn thử thêm cuốn cuối → web báo Hết hàng, đơn thử thứ hai thêm cùng
   cuốn bị từ chối; hủy cả hai → tồn về như cũ.
5. Rollback: **không quay lại backend cũ sau khi V54 đã chạy**, kể cả chưa ai sửa đơn, vì bản cũ không trả tồn khi bỏ sách khỏi đơn Nháp hay
   đưa đơn vào Thùng rác. Cần quay lại thì phải khôi phục DB từ backup, hoặc sửa tiếp trên bản mới.

## Danh sách lô có quản lý (V55, 20/12)

1. Backup DB. V55 chỉ thêm bảng `order_lot` và nạp các lô đang dùng, không sửa dòng đơn. Ghi lại 3 card theo lô (Tất cả các ngày) trước khi deploy.
2. Deploy **backend trước, frontend ngay sau**, tải lại các tab quản trị. Frontend cũ gõ lô chưa có sẽ bị từ chối ở ô Lô hàng. Kiểm Flyway đạt 55.
3. Hai số phải bằng nhau: `select count(*) from order_lot;` và
   `select count(distinct btrim(regexp_replace(replace(lower(normalize(lot_label,NFD)),'Đ','đ'),'[\s\u00A0]+',' ','g'))) from order_items where btrim(lot_label)<>'';`
   Card theo lô không đổi.
4. Smoke OWNER: gõ lô lạ → không lưu được; tạo lô thử, đổi tên, xóa khi còn trống. Chủ tự gộp các lô gõ nhầm, xem kỹ số cuốn trước khi xác nhận
   vì **không hoàn tác được**.
5. Rollback: backend cũ chạy được trên V55 (bỏ qua bảng mới), nhưng lô gõ lúc đó không vào danh sách; khi lên lại phải nạp bổ sung. Lô đã gộp chỉ tách lại được từ backup.

## Lưu Sách ngoài vào danh sách sách (20/12, không migration)

1. Deploy **backend trước frontend**: backend cũ từ chối field `saveToCatalogue`. Frontend chỉ gửi field này khi chủ tích ô.
2. Smoke OWNER: thêm Sách ngoài có tích → `/admin/sach` lọc Chưa xuất bản có mã mới, tồn 0, ghi chú `Lô hàng: …`; trang khách không thấy; gõ lại tên đó
   thì ô khóa. Xong thì xóa dòng và cuốn thử.

## Combo sách (V56, 21/12)

Thay Bộ sưu tập bằng combo `CB-…`. Quy tắc: [Combo sách](../product/COMBOS.md). V56 chỉ thêm bảng `combo*`, cột
`hero_banner_upload.purpose` (mặc định `BANNER`) và `order_items.combo_id`; không sửa hay xóa dữ liệu cũ.

1. Backup DB như [runbook triển khai](DEPLOYMENT.md). Kiểm Flyway đang ở 55 (lô hàng) trước khi deploy.
2. Đếm dữ liệu Bộ sưu tập sẽ ngừng dùng, ghi số vào DEV_LOG (bảng vẫn giữ, xóa là việc riêng sau khi owner xác nhận):
   `select count(*) from collection; select count(*) from listing_collection;`
   Nên đếm thêm kệ trang chủ đang ghim theo bộ sưu tập: `select count(*) from home_featured_item where shelf_key like 'COLLECTION:%';`
3. Xác nhận recipe ảnh banner đã có, vì ảnh combo dùng chung: `select version from image_recipe where version='hero-v1';`
   phải trả 1 dòng. Không cần build worker mới hay đăng ký recipe.
4. Deploy **backend trước, frontend ngay sau đó**. Giữa hai lần, giao diện cũ mất menu và trang Bộ sưu tập (API
   `/collections` đã gỡ) nên rút ngắn khoảng này. Tải lại các tab quản trị đang mở; form sách cũ vẫn gửi
   `collectionIds` và được nhận (bỏ qua).
5. Lưu ý import sau deploy: file V1–V4 đã nhập trước đó mà cột `bo_suu_tap` có giá trị sẽ không còn khớp biên nhận
   cũ, tải lại gặp lỗi tên trùng (không tạo trùng). Preview làm trước deploy mà xác nhận sau deploy nhận 409
   "kiểm tra lại": chọn lại file.
6. Smoke OWNER (dữ liệu thử đặt tên rõ, ví dụ "TEST COMBO"):
   - `/admin/combo` → Tạo combo: 2+ mã còn bán, giá, **Lưu (Ẩn)**; tải một ảnh JPG/PNG/WebP, chờ ảnh hiện; sửa và
     **Xuất bản** (hoặc đổi trạng thái ở danh sách).
   - Mở `/combo-sach` và trang combo trên Workers: ảnh, giá, Combo bao gồm; xem nguồn trang có title, `og:image`,
     canonical, JSON-LD `Product` không có `availability`.
   - Đổi tên combo → link cũ 301 về slug mới. `/bo-suu-tap/<slug-cũ>` 301 về `/combo-sach`.
   - Trang một sách trong combo có khối "Sách này có trong combo".
   - Dọn dữ liệu thử: chuyển combo thử sang Lưu trữ (không có xóa combo trong MVP).
7. Gửi lại sitemap trên Google Search Console (sitemap mới có `/combo-sach` và combo Xuất bản, bỏ bộ sưu tập).
8. Rollback: chỉ code, **không đảo V56**. Bản cũ đọc lại Bộ sưu tập vì dữ liệu cũ
   còn nguyên; combo và dòng đơn có `combo_id` được giữ nhưng bản cũ không hiện. **Không hoàn toàn vô hại:** (a) dọn thùng rác
   của bản cũ không biết `combo_item`: sách còn trong combo gây lỗi FK và cả lô dọn theo lịch bị hoàn tác. Trước
   hạn dọn, gỡ sách thùng rác khỏi combo hoặc Lưu trữ/xóa các combo đó. (b) tách đơn của bản cũ làm mất `combo_id`
   nên dòng tách không còn nhãn "Đã bán".

## Ghi chú nhanh (V57, 22/12)

1. Backup DB như [runbook triển khai](DEPLOYMENT.md). V57 chỉ thêm bảng `quick_note`, không sửa bảng cũ. Kiểm Flyway đang ở 56.
2. Deploy **backend trước frontend**. Frontend mới gặp backend cũ thì cụm ghi chú trống và lưu báo lỗi, phần còn lại vẫn chạy.
3. Smoke OWNER: `GET /api/v1/admin/quick-notes` trả 200; tạo một ghi chú có tag `@`, xem ở máy thứ hai có chấm đỏ, tick rồi
   `Hoàn tác`, tick lại để dọn.
4. Rollback: chỉ lùi code, **không đảo V57**. Bản cũ bỏ qua bảng; dọn khách khỏi Thùng rác vẫn chạy vì FK `ON DELETE SET NULL`.
   Ghi chú không tự dọn cho tới khi lên lại bản mới.

## Khung livestream ở trang chủ (V58, V59)

Contract: [Khung livestream](../product/HOME_LIVE.md). V58 thêm bảng `live_clip`, `live_state` và nới hai CHECK
(`hero_banner_upload.purpose` thêm `LIVE`, `image_variant.mime` thêm `video/mp4`). V59 chỉ thêm cột vào hai bảng đó.
Cả hai không sửa dữ liệu cũ.

Biết trước khi làm:

- Image worker tăng từ khoảng 450 MB lên khoảng 1 GB vì có ffmpeg. Kiểm dung lượng đĩa trống trên máy chủ,
  đủ giữ cả image cũ và mới.
- Nén với 1 CPU và 768 MB: clip thử 1080p H.264 20 giây mất 8,3 giây trên Dell (24/12), 4,7 giây trên Mac arm64.
  Clip HEVC 4K 28–29 MB mới đo trên Mac: 12–29 giây.
- Chưa đăng ký `live-v1` thì tải clip trả 503 (sau khi đã gửi hết file). Mọi phần khác vẫn chạy.
- **Làm xong bước 1–3 rồi mới merge vào `main`.** Merge là triển khai luôn: Actions publish backend và gọi Dokploy,
  Cloudflare build frontend từ cùng nhánh ([triển khai](DEPLOYMENT.md)). Hai bên chạy riêng, không chọn được bên nào
  xong trước.

Worker trên Dell là một service Docker Swarm, không chạy bằng compose. Script `.local/live-rollout/update_worker.py`
(chỉ có trên máy owner, không commit vì repo công khai) làm trọn bước 1–3: chạy không tham số thì chỉ kiểm tra,
thêm `--apply` thì làm thật. Lỗi sau khi thay worker thì script tự quay về worker cũ. Các lệnh dưới là để làm tay.

1. Backup DB và thư mục `banners/` như [runbook triển khai](DEPLOYMENT.md). Lưu image worker cũ bằng `docker save`
   (lệnh dọn image có thể xóa bản không còn container dùng), để rollback và để REBUILD ảnh sách `v1`.
2. Build worker mới từ đúng commit `dev` sắp merge. So với worker cũ: hash `v1`, `hero-v1` và phiên bản
   Sharp/libvips phải giống nhau. Chạy lệnh sau trên cả hai image:

   ```sh
   docker run --rm --entrypoint node "$IMAGE" --input-type=module -e 'import {createHash} from "node:crypto";
   import sharp from "sharp"; import {recipes} from "./src/recipes.mjs";
   for (const v of ["v1","hero-v1","live-v1"]) if (recipes[v]) console.log(v, createHash("sha256").update(JSON.stringify(recipes[v])).digest("hex"));
   console.log(sharp.versions)'
   ```

   Đợi hàng đợi rỗng (`select count(*) from image_job where status in ('PENDING','PROCESSING','RETRYING');`
   ra `0`), rồi thay worker (`$ID` là ID image mới):

   ```sh
   docker service update --no-resolve-image --image "$ID" --env-add MEMAY_IMAGE_WORKER_DIGEST="$ID" \
     --update-order stop-first --update-failure-action rollback <service worker>
   ```

3. Đăng ký `live-v1`: đặt `MEMAY_LIVE_RECIPE_SHA` bằng hash `live-v1` in ra ở bước 2, `MEMAY_IMAGE_WORKER_DIGEST` là
   `$ID` ở trên. Không sửa dòng `v1`, `hero-v1`.
   Kết quả phải là `t`.

   ```sh
   psql -X -v ON_ERROR_STOP=1 -v worker_digest="$MEMAY_IMAGE_WORKER_DIGEST" -v recipe_sha="$MEMAY_LIVE_RECIPE_SHA" <<'SQL'
   INSERT INTO image_recipe(version, worker_digest, configuration)
   VALUES ('live-v1', :'worker_digest', jsonb_build_object('sha256', :'recipe_sha'))
   ON CONFLICT (version) DO NOTHING;
   SELECT worker_digest = :'worker_digest' AND configuration->>'sha256' = :'recipe_sha'
   FROM image_recipe WHERE version = 'live-v1';
   SQL
   ```

4. Thử hỏi TikTok từ máy chủ, một lần, trong container backend đang chạy:

   ```sh
   docker exec <container backend> curl -sS -m 10 -A 'Mozilla/5.0 (compatible; LiveStatusCheck/1.0)' 'https://www.tiktok.com/api-live/user/room/?aid=1988&uniqueId=andamdaily&sourceType=54' | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["liveRoom"]["status"])'
   ```

   Ra `2` (đang live) hoặc `4` (đã tắt) thì đặt `MEMAY_LIVE_TIKTOK_USER=andamdaily` (không có `@`) cho backend trong Dokploy.
   Ra lỗi thì để trống, web chạy theo mốc giờ. Không gọi lặp lại.
5. Owner merge `dev` vào `main`. Kiểm backend: log Dokploy, image digest, health, Flyway đạt 59. Kiểm Cloudflare có build
   đúng merge SHA. Frontend lên trước backend thì không hại: trang chủ không có khung, nút live bị khóa, trang clip
   ghi `Đang tải danh sách clip…`. Khi cả hai đã lên thì tải lại các tab quản trị.
6. Smoke OWNER:
   - Cloudflare dashboard: không có Cache Rule nào bao `/api/v1/live`.
   - `/admin/livestream`: tải một clip thử có tiếng, chờ xử lý xong, xem và nghe thử.
   - Qua website (không gọi thẳng backend), với đường dẫn video của clip thử:
     `curl -sD - -o /dev/null -H 'Range: bytes=0-1' "https://<website>/api/v1/live/clips/<id>/video"`
     phải ra `206` kèm `Content-Range`.
   - Bấm `Bắt đầu live` là **khách thật** thấy khung, nên chỉ thử lúc tiệm đang live thật trên TikTok; chưa live thì
     để lại bước này. Bấm xong mở trang chủ ở cửa sổ ẩn danh: thấy khung và clip, bấm sang đúng phòng live.
     Dòng trạng thái phải đổi từ `tự tắt HH:mm` sang `theo TikTok` trong khoảng một phút. Vẫn `tự tắt` thì xem log backend
     (`ERROR` là gõ sai tên, `WARN` ghi lý do TikTok không trả lời rõ). Đang live thật mà ghi `chưa thấy trên TikTok` thì bấm
     `+1 giờ` để không bị tắt sau 1 giờ, rồi để trống `MEMAY_LIVE_TIKTOK_USER`.
   - Tắt live trên điện thoại, không bấm gì trên web: khung mất trong khoảng 7 phút, admin ghi `Đã tự tắt HH:mm theo TikTok`.
     Lần sau thử thêm `Kết thúc`, khung mất trong 60 giây. Xóa clip thử.
   - STAFF không thấy nút và mục `Livestream`.
7. Rollback: **chỉ lùi code, không đảo V58, V59**. Muốn tắt riêng phần dò TikTok thì để trống biến rồi khởi
   động lại backend. Trước khi lùi code, tắt live và chờ không còn clip `Đang xử lý` (backend hoặc
   worker cũ không xử lý được job clip). Bấm `Kết thúc` xong phải chờ **ít nhất 60 giây** rồi mới lùi backend:
   trang chủ đang mở giữ câu trả lời cuối khi đọc lỗi, chưa kịp đọc lại thì khung còn tới giờ tự tắt.
   Lùi frontend thì khung biến mất, không cần đụng dữ liệu.
8. Owner thử trên máy thật, ghi kết quả vào DEV_LOG:
   - iPhone và Android có app TikTok, mở web từ trình duyệt, từ trong Zalo và Facebook: link mở app hay mở web.
   - Một clip HDR thật quay bằng iPhone: màu trên web có chấp nhận được không.
   - Tiếng: mở thẳng trang chủ thì câm và bấm loa có tiếng; vào trang khác rồi về trang chủ thì tự có tiếng một lần.
   - Rớt sóng TikTok 2–3 phút rồi live lại: web có tự tắt nhầm không.
   - Nếu dùng một điện thoại: rời app TikTok để bấm nút thì live có bị tạm dừng không.
