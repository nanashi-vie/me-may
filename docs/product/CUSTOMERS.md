# Quản lý khách hàng — contract hiện hành

Ngày12/11/2026 · Customer Management MVP · Backend + Frontend + Database.
**Trạng thái: đã triển khai local theo thiết kế owner duyệt12/11/2026**.
Bằng chứng và giới hạn tại [CUSTOMER_VERIFICATION](../verification/CUSTOMER_VERIFICATION.md).
Nguồn: spec owner cung cấp trong chat và các quyết định bổ sung12/11.

## 1. Mục tiêu và nguồn quyết định

Quản lý hồ sơ người mua thủ công trong admin, làm nền cho Order Management
trong [ORDERS](ORDERS.md). Khách không cần tài khoản, OTP, SĐT/địa chỉ để tạo.
Không tự gộp khách hoặc liên kết tài khoản đăng nhập vì cùng SĐT.

Yêu cầu12/11 mở phạm vi quản lý khách hàng theo [MASTER_PLAN](../context/MASTER_PLAN.md);
Order admin được duyệt riêng17/11 tại [ORDERS](ORDERS.md); public không checkout.
Stack giữ Angular + Spring Boot modular monolith + Spring JDBC/PostgreSQL.
Quy ước hiện hành theo [ARCHITECTURE](../context/ARCHITECTURE.md) và
[CATALOGUE](CATALOGUE.md); không thay contract sách/auth.

### Quyết định owner đã chốt

- Mỗi nền tảng một field riêng: `zalo_name`, `tiktok_id`, `threads_id`, `facebook_name`, `instagram_id`.
- Năm trường chỉ lưu username/tên nhận diện do admin nhập, không lưu đường dẫn.
- Nhãn UI: **Tên Zalo**, **Tên TikTok**, **Tên Threads**, **Tên Facebook**, **Tên Instagram**; không dùng “Username X”.
- OWNER được ghi; STAFF chỉ xem danh sách, chi tiết và tìm kiếm.

### Các hướng đã cân nhắc

| Hướng | Đánh đổi | Kết luận |
|---|---|---|
| Field riêng trong customer | Gọn, dễ form/tìm kiếm; một username mỗi nền tảng | Owner chọn |
| Bảng tài khoản mạng xã hội riêng | Nhiều tài khoản/nền tảng nhưng tăng bảng và luồng quản lý | Không chọn cho MVP |

### Contract kỹ thuật

Dùng prefix API `/api/v1/admin`, ID JSON dạng chuỗi, version chống ghi đè,
chuẩn SĐT nội địa, giữ nguyên dấu `@` và cách viết username do admin nhập.
Chi tiết này nằm trong bản thiết kế owner đã duyệt, đã được triển khai local.
Không làm giao diện lịch sử thay đổi từng field; audit tối thiểu chỉ ghi
actor/thao tác/customerId/version/thời điểm, không sao chép PII vào audit.

## 2. Phạm vi và quyền

| ID | Chức năng bắt buộc |
|---|---|
| CUS-01 | Danh sách khách hàng |
| CUS-02 | Thêm khách thủ công |
| CUS-03 | Chi tiết hồ sơ |
| CUS-04 | Chỉnh sửa hồ sơ |
| CUS-05 | Tìm theo mã/tên/SĐT/Zalo/TikTok/Threads/Facebook/Instagram |
| CUS-06 | Cảnh báo và xác nhận trùng SĐT, trùng tên tài khoản mạng xã hội |
| CUS-07 | Lưu trữ và khôi phục |
| CUS-08 | Phân trang/lọc ở backend |

| Thao tác | OWNER | STAFF |
|---|---|---|
| Danh sách/chi tiết/tìm kiếm/tra trùng | Có | Có |
| Tạo/sửa/lưu trữ/khôi phục | Có | Không; API403 |

Khách chưa đăng nhập không đọc được bất kỳ API khách hàng nào (401).
Không chỉ ẩn nút: backend bảo vệ toàn bộ route, kể cả duplicates.
STAFF xem được các field hồ sơ, gồm ghi chú nội bộ, trong khu admin.

Đơn/giữ tồn/tiền/giao hàng do [ORDERS](ORDERS.md) quản lý, không xử lý trong customer.
Ngoài phạm vi: checkout public, doanh thu/VIP/tích điểm, Excel, nhiều địa chỉ mỗi khách,
đồng bộ tài khoản website/danh bạ hoặc nền tảng xã hội, SMS/OTP.
Xóa khách Đã lưu trữ không có đơn chỉ qua [Thùng rác](TRASH.md) (25/11); không có API DELETE.

## 3. Dữ liệu

### Bảng customer

| Cột DB | API | Kiểu/giới hạn/quy tắc |
|---|---|---|
| id | id | BIGINT generated PK; JSON string |
| customer_code | customerCode | VARCHAR(20), UNIQUE NOT NULL; backend sinh |
| full_name | fullName | VARCHAR(150), NOT NULL, trim xong không rỗng |
| phone | phone | VARCHAR(20), NULL; dạng chuẩn hóa |
| default_address | defaultAddress | TEXT, NULL; tối đa500 ký tự |
| zalo_name | zaloName | VARCHAR(150), NULL; username/tên nhận diện |
| tiktok_id | tiktokId | VARCHAR(100), NULL; username |
| threads_id | threadsId | VARCHAR(100), NULL; username |
| facebook_name | facebookName | VARCHAR(150), NULL; username/tên nhận diện (V48) |
| instagram_id | instagramId | VARCHAR(100), NULL; username (V48) |
| note | note | TEXT, NULL; tối đa1000 ký tự |
| status | status | VARCHAR(20), NOT NULL DEFAULT ACTIVE; CHECK enum |
| version | version | BIGINT NOT NULL DEFAULT0; không âm |
| created_by | createdBy | BIGINT FK admin_user; lấy từ principal, không từ client |
| created_at | createdAt | TIMESTAMPTZ NOT NULL, server quản lý |
| updated_at | updatedAt | TIMESTAMPTZ NOT NULL, server quản lý |

Chỉ có ACTIVE/ARCHIVED. created_by có thể NULL để tương thích dữ liệu quản trị
được nạp về sau; tạo qua API hiện tại luôn ghi actor hợp lệ.
Không có email bắt buộc. Không UNIQUE SĐT/username; không tự suy ra cùng người.
Không cascade xóa khách khi tài khoản admin bị thay đổi/xóa.

Sinh mã `KH-000001` từ sequence/identity an toàn đồng thời, không MAX+1;
phần số tối thiểu6 chữ số, được tăng độ dài khi lớn hơn999999, không tái dùng.
Không cam kết mã liên tục khi transaction rollback.

Index: UNIQUE customer_code đã tạo index; phone không unique;
`(status, created_at DESC, id DESC)` và `(created_at DESC, id DESC)` cho list.
Tìm chuỗi bằng PostgreSQL đơn giản trước; không thêm pg_trgm/full-text hoặc
index username không có bằng chứng cần thiết. Builder được chọn SQL/index
tối ưu theo query thật mà vẫn giữ hành vi đặc tả.

Timestamp lưu UTC, UI giờ Việt Nam; ngày danh sách dd/MM/yyyy.
Migration Flyway thêm bảng/sequence/index, không sửa dữ liệu sách/auth/media.
Số migration kế tiếp phải xác minh khi triển khai, không cố định từ checkpoint.

## 4. Chuẩn hóa và validation

Backend là nguồn xác thực cuối cùng; frontend áp dụng cùng quy tắc.
Trim đầu/cuối mọi văn bản; optional rỗng thành NULL; không cắt dữ liệu quá dài.
Tên chỉ khoảng trắng hoặc vượt150 ký tự trả400 tại field.
Địa chỉ/note/năm kênh mạng xã hội đều tùy chọn, giới hạn theo bảng dữ liệu.

Tên Zalo/TikTok/Threads/Facebook/Instagram là text thuần, cho phép có hoặc không có `@`;
giữ nguyên chữ hoa/thường và dấu `@` khi lưu. Không tự xây link, không gọi
nền tảng để kiểm username, không ép Zalo dùng regex handle của TikTok.
Từ chối giá trị dạng URL (`http://`, `https://`, `www.` hoặc tên miền/link
trang cá nhân Zalo/TikTok/Threads/Facebook/Instagram); báo “Chỉ nhập tên tài khoản, không nhập
đường dẫn”. Builder chọn bộ kiểm tra nhất quán FE/BE, không cấm tên có dấu/chấm.

SĐT tùy chọn, chỉ hỗ trợ di động Việt Nam trong MVP: nhận10 chữ số bắt đầu
03/05/07/08/09 hoặc dạng +84 thay số0 đầu. Loại khoảng trắng, dấu chấm,
dấu gạch ngang trong đầu vào; từ chối chữ, ký tự khác, số sai độ dài/đầu số.
Lưu dạng `0xxxxxxxxx`; +84 và dạng nội địa tương đương khi tìm/so trùng.
Không OTP, không xác minh số có người sử dụng thực tế, không dùng UNIQUE phone.

## 5. Danh sách và tìm kiếm

Route `/admin/customers`; mục **Khách hàng** trong sidebar cho OWNER/STAFF.
Tiêu đề **Khách hàng**, nút OWNER **+ Thêm khách mới**.
Toolbar: một ô tìm kiếm; trạng thái Đang hoạt động/Đã lưu trữ/Tất cả,
mặc định ACTIVE. Bảng: Khách hàng (tên + mã KH), **Kênh liên hệ** (gom tối đa năm
kênh đang có dạng `Zalo: …`, `Facebook: …`, trống hết hiện `—`), Số điện thoại, Tổng số đơn hàng và Thao tác (OWNER, chỉ có [xóa](TRASH.md));
bấm cả dòng mở chi tiết (28/11, như danh sách đơn: Ctrl/Cmd+click tab mới, bôi chữ không mở,
Tab + Enter "Mở khách KH-…", nút xóa không mở dòng; tên không còn là link), OWNER
sửa/lưu trữ/khôi phục tại đó; STAFF chỉ xem. Bố cục chung với đơn: tiêu đề và ô tìm ngoài, bảng
(card trắng kiểu bảng đơn) trên tấm xám; chi tiết khách là hai card trắng (hồ sơ, lịch sử đơn).
Năm tên tài khoản lấy từ API danh sách; không gọi từng hồ sơ.
Cột tổng đơn chỉ OWNER: orderCount thật theo [ORDERS](ORDERS.md#13-api-quyền-audit-và-bảo-mật),
0 khi chưa có đơn được tính; STAFF ẩn cột và API trả null, không query order.

Tìm chuỗi con trên mã/tên/SĐT/năm username; không phân biệt hoa/thường,
trim và gom khoảng trắng thừa ở truy vấn. Không hứa tìm không dấu.
Nhánh tìm phone chuẩn hóa khi query là số phù hợp; cho phép tìm một phần số.
Username tìm với/không có một dấu `@` đầu cho cùng kết quả, không đổi giá trị lưu.
Escape wildcard SQL `%`/`_` để tìm ký tự literal; dùng bind parameters.
Không tìm trong địa chỉ/note. Debounce khoảng300ms; response cũ không đè query mới.

Backend lọc/phân trang; không tải toàn bộ hồ sơ về frontend.
page bắt đầu0, size mặc định20, hợp lệ1–100; sort cố định
`created_at DESC, id DESC`. page âm/size sai/status sai trả400.
Đổi q/status về page0; query params lưu q/status/page/size để quay về/refresh
giữ trạng thái. Trang ngoài phạm vi trả items rỗng với total đúng; UI cho về trang hợp lệ.

Empty: “Chưa có khách hàng nào. Nhấn \"Thêm khách mới\" để bắt đầu.”
STAFF dùng “Chưa có khách hàng nào.” vì không có quyền tạo.
Không có kết quả lọc/tìm: “Không tìm thấy khách hàng phù hợp.”

## 6. Form thêm/sửa và chi tiết

Thêm/sửa dùng chung modal, không route riêng; form nhận dữ liệu và trả hồ sơ
đã lưu cho caller, để tái sử dụng về sau mà không phụ thuộc trang danh sách.
Giữ thiết kế admin hiện tại, desktop-first, responsive; không thêm UI library.

| Nhóm | Nhãn theo thứ tự | Bắt buộc |
|---|---|---|
| Chính | Tên khách hàng; Số điện thoại; Địa chỉ nhận hàng | Chỉ Tên khách hàng |
| Bổ sung | Tên Zalo; Tên TikTok; Tên Threads; Tên Facebook; Tên Instagram; Ghi chú nội bộ | Không |

Footer **Hủy** / **Lưu khách hàng** (sửa: **Lưu thay đổi**).
Loading khi lấy hồ sơ/gửi; khóa submit đồng bộ ngay khi gửi để double-click,
Enter hoặc nhiều sự kiện submit không tạo hai request. Không tự retry POST
khi mất response; báo kết quả chưa xác định và hướng dẫn kiểm tra danh sách.
MVP không cam kết deduplicate hai request tạo độc lập/replay thủ công.
API lỗi giữ nguyên form, lỗi validation cạnh field và lỗi chung rõ ràng.

Tạo thành công: backend sinh mã, đóng modal, toast “Đã thêm khách hàng thành công”,
về ACTIVE/page0/q rỗng/sort mặc định để thấy khách mới; không reset khi lỗi.
Sửa: điền sẵn, toast và cập nhật snapshot/version mới, giữ trạng thái list.
Sửa Tên/SĐT/địa chỉ (08/12): cập nhật đơn **Nháp/Đang keep/Đang đóng gói** (gồm cả `shipping_snapshot` lần giao `PLANNED`) khi ô người nhận trống hoặc trùng giá trị hồ sơ trước khi sửa; ô đã nhập riêng khác hồ sơ cũ và đơn Hoàn tất/Đã hủy/Đã hoàn đơn giữ nguyên; xóa trắng SĐT/địa chỉ ở hồ sơ không xóa mất giá trị bắt buộc của đơn Đang đóng gói. Chỉ sửa chín field nghiệp vụ; không sửa ID/mã/ngày/người tạo hoặc status qua PUT.
Hồ sơ archived vẫn xem/sửa được bởi OWNER; khôi phục là hành động riêng.

Đóng modal/Hủy/Escape hoặc rời trang khi dirty hỏi:
“Bạn có thay đổi chưa được lưu. Bạn có chắc muốn thoát?”
Modal có tên truy cập, label/error liên kết, focus trap/return focus,
thao tác keyboard, vùng thông báo và loading phù hợp screen reader.

Route chi tiết `/admin/customers/:id`: mã, tên, SĐT, địa chỉ, Tên Zalo,
Tên TikTok, Tên Threads, Tên Facebook, Tên Instagram, ghi chú, trạng thái, thời gian tạo/cập nhật.
OWNER có Chỉnh sửa/Lưu trữ/Khôi phục; mọi người có Quay về danh sách.
OWNER xem lịch sử thật qua order list customerId/paging20 và có Tạo đơn chọn sẵn ID.
Chỉ hiện chưa có đơn khi API trả rỗng; lỗi có Retry. STAFF ẩn section/không gọi API order.
404 có thông báo và đường về danh sách.

## 7. Trùng SĐT và mạng xã hội, lưu trữ và cập nhật đồng thời

Form thêm khách đặt SĐT trước tên và focus vào SĐT. Kiểm tra sau 300ms khi số hợp lệ,
hiện cảnh báo ngay dưới ô nhập; lỗi mạng có Thử lại. SĐT vẫn tùy chọn.
Tra trùng cả ACTIVE/ARCHIVED, bỏ qua chính id khi sửa; UI hiện trạng thái
và link hồ sơ. Nhiều kết quả phải xem được danh sách, không lấy duy nhất một.
GET duplicates hỗ trợ phân trang20/max100 nếu số trùng lớn.
Ví dụ cảnh báo: “Số điện thoại này đã được sử dụng bởi khách hàng
Nguyễn Thị Lan (KH-000001).” Có **Xem khách hàng hiện có** và
**Vẫn tạo khách mới** (sửa: **Vẫn lưu thay đổi**).

Kiểm khi nhập và kiểm lại trong transaction lúc lưu. Trùng trả409
`CUSTOMER_PHONE_DUPLICATE`, kèm page hồ sơ trùng và totalElements.
Xác nhận gửi `confirmDuplicatePhone=true` và `confirmedPhone` dạng chuẩn hóa.
Backend chỉ chấp nhận khi confirmedPhone bằng phone chuẩn hóa đang lưu;
không khớp trả400. Đổi số phải xóa xác nhận, kiểm lại ở FE/BE.
Sửa chỉ kiểm trùng khi số chuẩn hóa thay đổi; số giữ nguyên không cảnh báo
lại; phone NULL không tra trùng. Không gộp hồ sơ, không chặn trùng tuyệt đối.
Hai create đồng thời có thể cùng lưu một số nếu cùng chưa thấy hồ sơ kia;
đây là hành vi được phép vì phone không unique; customer_code vẫn duy nhất.

**Trùng mạng xã hội (owner 26/12/2026):** Zalo, TikTok, Threads, Facebook, Instagram kiểm và xác nhận như SĐT,
vẫn cho lưu. Chỉ so trong cùng kênh, không so chéo kênh; bỏ qua hoa/thường, `@` ở đầu và khoảng trắng thừa,
vẫn phân biệt dấu. `CustomerValidation.socialKey` và `CustomerRepository.SOCIAL_KEY` là cùng một quy tắc ở Java
và SQL, đúng cả khi database dùng locale `C`; sửa một bên phải sửa bên kia. Tra cả khách lưu trữ, bỏ khách trong Thùng rác.
- Form tra sau 300ms các ô vừa đổi, hiện một khối dưới nhóm 5 ô: kênh nào trùng, hồ sơ nào, SĐT, trạng thái
  (20 hồ sơ mới nhất mỗi kênh, còn lại ghi số). Zalo và Facebook là tên hiển thị nên có thể trùng tình cờ.
- Một lần bấm **Vẫn tạo khách mới**/**Vẫn lưu thay đổi** ở khối nào cũng xác nhận mọi trùng lặp đang hiện (cả SĐT),
  không xác nhận thứ chưa hiện. Đổi giá trị ô nào thì ô đó kiểm và xác nhận lại.
- Backend kiểm lại trong transaction. Xác nhận gửi `confirmedSocial` = {tên field: giá trị}; giá trị không khớp coi như
  chưa xác nhận. Trả 409 `CUSTOMER_SOCIAL_DUPLICATE` kèm `socialDuplicates`; nếu SĐT cũng trùng thì mã lỗi là
  `CUSTOMER_PHONE_DUPLICATE` và có cả `duplicates` lẫn `socialDuplicates`. Đồng bộ từ đơn không đụng 5 ô này.

Lưu trữ hỏi: “Bạn có chắc muốn lưu trữ khách hàng này? Thông tin khách hàng
sẽ được giữ lại nhưng không còn xuất hiện trong danh sách đang hoạt động.”
Xác nhận đổi ARCHIVED, giữ mã/dữ liệu. Khôi phục đổi ACTIVE; cập nhật UI/filter.
Lưu trữ không xóa dữ liệu, không tái dùng mã; xóa theo [Thùng rác](TRASH.md).

PUT/PATCH gửi expected `version`; UPDATE có điều kiện và tăng version một lần
cùng updated_at trong transaction. Cũ trả409 `version_conflict` và currentVersion;
giữ form, mời tải hồ sơ mới, không tự retry/merge hoặc ghi đè âm thầm.
No-op vẫn kiểm quyền/version nhưng không tăng version hoặc tạo audit.
CREATE/UPDATE/ARCHIVE/RESTORE ghi audit metadata tối thiểu cùng transaction;
lỗi audit rollback. Actor/time/version do server lấy, không nhận giả từ client.

## 8. API và tích hợp

Base `/api/v1/admin/customers`; session/cookie/CSRF hiện hành, API no-store.

| Method | Path tương đối | Quyền và kết quả |
|---|---|---|
| GET | rỗng | OWNER/STAFF; q,status,page,size; Page<CustomerSummary> |
| POST | rỗng | OWNER; CustomerWrite + xác nhận trùng; 201 CustomerDetail |
| GET | /duplicates | OWNER/STAFF; phone,excludeId?,page,size; Page<DuplicateSummary> |
| GET | /duplicates/social | OWNER/STAFF; các field mạng xã hội cần tra, excludeId?; [{field,totalElements,items}] chỉ gồm kênh có trùng |
| GET | /{id} | OWNER/STAFF; CustomerDetail |
| PUT | /{id} | OWNER; CustomerWrite + version + xác nhận trùng; 200 detail |
| PATCH | /{id}/status | OWNER; {status,version}; 200 detail |

CustomerWrite gồm fullName/phone/defaultAddress/zaloName/tiktokId/threadsId/facebookName/instagramId/note.
Ví dụ username: zaloName="Lan Nguyễn", tiktokId="@lanbooks", threadsId="@lanbooks", facebookName="Hương Thi".
Create bỏ optional coi NULL; PUT thay đủ field, optional bỏ/rỗng thành NULL.
Detail gồm id/customerCode, chín field, status/version/createdBy/createdAt/updatedAt.
Summary gồm id/customerCode/fullName/phone/defaultAddress/zaloName/tiktokId/
threadsId/facebookName/instagramId/status/version/createdAt/orderCount; không trả note. Count OWNER, STAFF null.
DuplicateSummary chỉ id/customerCode/fullName/phone/status.
Page = {items,page,size,totalElements,totalPages}; BIGINT ID JSON string.

400 validation/query sai; 401 chưa login; 403 STAFF ghi hoặc CSRF sai;
404 không có id; 409 trùng cần xác nhận/version cũ; 500 lỗi server đã lược bỏ.
Giữ convention lỗi `{error}` và field errors theo backend hiện hành; code trùng
được phân biệt với version_conflict. Không trả SQL/stack trace hoặc secrets.

Module backend customer độc lập nghiệp vụ sách; frontend customer service,
list/detail/form theo thư mục component external template hiện có. Tái sử dụng
auth/CSRF/error/page/audit khi phù hợp; builder chọn tên/lớp/cấu trúc nhỏ nhất.
Không dựng generic CRM/social-account framework hoặc thêm dependency mặc định.

## 9. Bảo mật, dữ liệu cá nhân và quan hệ tương lai

Không endpoint public/customer login; mã dễ đoán không thay kiểm quyền.
Không đưa PII vào log ứng dụng/console/analytics/URL frontend, chỉ q trong
query params khi admin tìm kiếm theo yêu cầu giữ bộ lọc. Cấu hình request log
không ghi query phone/q/body; không lưu hồ sơ vào public cache/TransferState.
Text thuần cho mọi field, không innerHTML; SQL parameterized, sort allowlist.
Audit metadata không chứa phone/địa chỉ/note/username hoặc toàn bộ payload.
Không dùng dữ liệu khách thật trong fixture/screenshot/log kiểm thử.

Order tham chiếu customer.id ổn định theo [ORDERS](ORDERS.md); chỉ ACTIVE
được chọn mặc định khi tạo mới, ARCHIVED vẫn giữ lịch sử cũ. Form tạo trả id
và hồ sơ để caller chọn ngay. Tìm khách sau này gồm mã/tên/SĐT/ba username.
Order lưu snapshot tên/SĐT/địa chỉ giao hàng, không đọc field hiện tại để tái
dựng lịch sử. Chốt/cọc/thanh toán/kiện giao theo contract ORDERS riêng.

## 10. Acceptance và Definition of Done

| AC | Tình huống và kết quả bắt buộc |
|---|---|
| 01 | OWNER nhập tên hợp lệ → tạo201, mã KH duy nhất |
| 02 | Chỉ nhập tên → vẫn tạo; optional NULL |
| 03 | Tên trắng/quá dài/SĐT sai/optional quá dài →400, lỗi đúng field, không ghi |
| 04 | Trùng SĐT → thấy đủ hồ sơ, xem hoặc xác nhận; đổi số hủy xác nhận |
| 04b | Trùng tên tài khoản cùng kênh → như 04; một lần xác nhận cho mọi trùng lặp đang hiện |
| 05 | Tìm mã/tên/SĐT/Zalo/TikTok/Threads → đúng kết quả, paging/filter backend |
| 06 | Sửa địa chỉ/username → lưu mới, giữ ID/mã/createdBy/createdAt |
| 07 | ACTIVE xác nhận lưu trữ → ARCHIVED, giữ dữ liệu, ẩn ở ACTIVE |
| 08 | Khôi phục ARCHIVED → ACTIVE, giữ nguyên mã |
| 09 | STAFF đọc/tìm được; POST/PUT/PATCH403 kể cả gọi API trực tiếp |
| 10 | ID ổn định cho order FK; OWNER có count/history, STAFF không nhận dữ liệu order |
| 11 | Create song song → customer_code không trùng, không MAX+1 |
| 12 | Anonymous API401/URL không lộ hồ sơ; public HTML/API/cache không chứa PII |
| 13 | Ba username tùy chọn, trim/NULL/giới hạn đúng; URL bị từ chối, text không thành link |
| 14 | UI ghi đúng Tên Zalo/Tên TikTok/Tên Threads; username tìm có/không @ đều được |
| 15 | +84 và0 tương đương; trùng kể cả archived; sửa loại chính mình, giữ số không cảnh báo |
| 16 | Lỗi API giữ form; dirty có xác nhận; double-submit chỉ phát một request |
| 17 | Hai update/status cùng version → một thành công, còn lại409; không ghi đè |
| 18 | CSRF sai403, XSS hiển thị text, SQL query an toàn; audit lỗi rollback |
| 19 | Back/refresh giữ filter/page; q/status đổi reset page; response cũ không đè mới |

DoD: migration chạy trên DB test với dữ liệu sách/auth hiện có được bảo toàn;
backend integration test dùng PostgreSQL thật cho quyền/CSRF/duplicate/transaction/
concurrency; frontend test form/search/permission/errors; build frontend phù hợp
repo; browser QA OWNER/STAFF, desktop/mobile layout, keyboard/modal/dirty flow.
Kiểm hồi quy Book Management/Listing/Auth, không tạo/sửa khách thật ngoài yêu cầu.
Ghi lệnh/kết quả/giới hạn vào VERIFICATION/DEV_LOG, cập nhật PROGRESS.
Backup/rollout migration theo quy trình hiện hành; không tự deploy/migrate live.
Bản thiết kế/plan đã được hợp nhất vào contract này và bằng chứng nêu trên.
Không đánh đồng local acceptance với rollout trên môi trường thật.

## 11. Hướng dẫn và rollout

- Vào **Khách hàng** trong sidebar. OWNER chọn **Thêm khách mới**, tối thiểu
  nhập tên; SĐT, địa chỉ, ba tên tài khoản và ghi chú có thể để trống.
- Khi có SĐT trùng, xem các hồ sơ trước; chỉ chọn **Vẫn tạo khách mới** khi
  muốn giữ nhiều hồ sơ. Đổi số phải kiểm lại; không có gộp tự động.
- Tên tài khoản mạng xã hội trùng cũng cảnh báo và xác nhận như SĐT.
- Nhấn tên/Xem để mở chi tiết; Sửa dùng cùng form. Hủy/Escape/rời trang có
  dữ liệu chưa lưu sẽ hỏi xác nhận. Chọn không thoát giữ nguyên draft.
- Lưu trữ giữ nguyên hồ sơ/mã; chọn bộ lọc Đã lưu trữ để tìm và Khôi phục.
  STAFF chỉ xem và tìm, không có thao tác ghi.
- Khi có cảnh báo dữ liệu cũ, kiểm tra bản mới trước khi sửa lại; tải lại
  hồ sơ là quyết định bỏ draft có xác nhận. Không tự ghi đè tab/người khác.
- Khi mất kết nối lúc lưu, kiểm danh sách trước tạo lại vì kết quả có thể
  chưa xác định; MVP chưa có idempotency xuyên request độc lập.

Migration hiện hành V32__customers.sql. Trước rollout, xác minh revision và
chuỗi Flyway thực tế; backup database/offhost và kiểm restore theo
[DEPLOYMENT](../runbooks/DEPLOYMENT.md), thử migration trên bản sao có dữ liệu cũ.
Backend thêm schema/API trước frontend để tránh giao diện gọi endpoint chưa có.
Không dùng DB production để chạy CatalogueTestSupport/PgTestData.clean.

Smoke trên domain thật: session/CSRF/no-store, OWNER create/edit/archive/restore,
STAFF GET200/write403, anonymous401, username/phone/trùng/version409 và public
không có PII. Đối chiếu counts sách/admin/media trước/sau, theo dõi lỗi DB/API.

Rollback app có thể giữ bảng mới; không drop customer hoặc reset sequence khi
đã có khách. Giữ backup và xác minh schema tương thích; khôi phục toàn DB cần
đối chiếu mọi ghi phát sinh, không làm mất dữ liệu mới của module khác.
Task local12/11 không chạy rollout, backup live hoặc rollback production.
