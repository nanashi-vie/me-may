# Chấm công nhân viên Mẹ Mây

## 1. Mục tiêu

Chủ tiệm quản lý lịch và giờ làm thực tế trong khu vực `/admin` của website Sách Ngoại Văn Mẹ Mây.

- Owner tạo và quản lý hồ sơ nhân viên.
- Owner đăng ký lịch làm việc cho nhân viên theo từng tuần.
- Nhân viên chấm công trực tiếp trên máy tính của chủ tiệm.
- Sử dụng phiên đăng nhập OWNER hiện có.
- Không yêu cầu tài khoản đăng nhập riêng cho nhân viên.
- Hệ thống ghi nhận giờ làm thực tế và xuất bảng công Excel kèm thành tiền, thưởng theo lương giờ chủ nhập (mục 8a).

**Ngoài phạm vi MVP:** Khoản trừ, tạm ứng, thuế và bảo hiểm, GPS, nhận diện khuôn mặt, duyệt nghỉ phép, đăng ký ca theo giờ, chấm công offline và phân quyền nhân viên.

## 2. Quyền truy cập và quy trình sử dụng

### 2.1. Sử dụng phiên OWNER hiện có

Máy tính của chủ tiệm được sử dụng làm thiết bị chấm công tại cửa hàng.

- Owner đăng nhập `/admin` như bình thường.
- Nhân viên dùng máy tính đã đăng nhập, chọn tên trong **Hồ sơ nhân viên** rồi mở **Chấm công** của hồ sơ đó.
- Không yêu cầu nhân viên đăng nhập tài khoản website.
- Không yêu cầu đăng nhập lại OWNER trước mỗi lần chấm công.
- Không xây dựng phiên Kiosk hoặc cơ chế xác thực thiết bị riêng.
- Các trang quản trị khác giữ nguyên cơ chế xác thực hiện tại.

**Giới hạn bảo mật được chấp nhận trong MVP:**

Do nhân viên sử dụng phiên OWNER đang hoạt động, về mặt kỹ thuật họ có thể truy cập các chức năng quản trị khác trên website.

MVP không triển khai cơ chế ngăn chặn việc này. Khi cần tăng cường bảo mật, hệ thống có thể chuyển sang phiên chấm công riêng mà không thay đổi dữ liệu nhân viên hoặc lịch sử công.

### 2.2. Owner quản lý

Owner có thể:

- Tạo, chỉnh sửa, ngừng hoạt động và xóa hồ sơ nhân viên (sửa/xóa cần PIN chủ).
- Tạo hoặc đặt lại PIN nhân viên; đặt PIN chủ tiệm (mục 7).
- Đăng ký lịch làm việc chung và ghi chú tháng.
- Xem, sửa ca, nhập lương giờ và thưởng, xuất Excel ở **Bảng công** sau khi mở khóa bằng PIN chủ.

### 2.3. Nhân viên chấm công

1. Mở **Nhân viên → Hồ sơ nhân viên** trong `/admin`.
2. Bấm tên mình (nhân viên đang hoạt động) để vào thẳng trang Chấm công.
3. Nhập PIN, xem thẻ công tuần của chính mình.
4. Bấm **Bắt đầu ca** hoặc **Kết thúc ca**, xác nhận trong popup.
5. Xem thông báo nổi thành công; giao diện tự về danh sách.

PIN xác định nhân viên chấm công, không phải lớp phân quyền quản trị.

## 3. Quản lý hồ sơ nhân viên

Đường dẫn: `/admin/nhan-vien`

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| Mã nhân viên | Có | Tự sinh, ví dụ EMP-001 |
| Họ tên | Có | |
| PIN | Có | 6 chữ số |
| Số điện thoại | Không | |
| Ngày bắt đầu | Không | |
| Trạng thái | Có | ACTIVE / INACTIVE |

- Danh sách ở cột trái 40%. Khung bên phải 60% trên desktop mở khi bấm Thêm nhân viên hoặc chọn Thông tin hồ sơ.
- Mục cha **Nhân viên** chứa **Hồ sơ nhân viên**, **Lịch làm việc** và **Bảng công**.
- Bấm tên nhân viên **đang hoạt động** vào thẳng `/admin/nhan-vien/:id/cham-cong`; nhân viên ngừng hoạt động mở Thông tin hồ sơ. Nút **⋮** cuối dòng có Thông tin hồ sơ và Xóa hồ sơ. Không còn lịch làm việc cá nhân.
- Mỗi dòng hiện trạng thái ca: "Đang làm từ 08:35", hoặc "Cần kiểm tra · từ 08:35" khi ca mở từ 20:30 ngày bắt đầu; không trong ca thì để trống. Cập nhật khi tải trang/bấm Tải lại, không polling. API danh sách trả `openShiftStartedAt` (null nếu không có ca mở).
- Họ tên dùng trên giao diện, bảng công và Excel. Tên hiển thị đã lưu được giữ để tương thích dữ liệu.
- PIN được hash BCrypt tại backend, không lưu bản rõ. Nhân viên nghỉ việc không bị xóa lịch sử chấm công.

| Thao tác | Yêu cầu |
|---|---|
| Thêm nhân viên | Không cần PIN |
| Sửa thông tin (gồm chuyển ACTIVE/INACTIVE) | PIN chủ |
| Xóa hồ sơ | PIN chủ |
| Đặt lại PIN nhân viên | PIN cũ của nhân viên đó, hoặc PIN chủ qua link "Quên PIN cũ? Dùng PIN chủ" |

PIN được nhập trong chính form/hộp xác nhận (`ownerPin`, `oldPin`) và backend kiểm trong cùng transaction với thao tác; gửi thiếu hoặc gửi cả hai bằng chứng khi đặt lại PIN đều trả `pin_proof_required`. Chưa đặt PIN chủ thì sửa/xóa/đặt lại PIN và mở khóa trả `423 owner_pin_missing` (trước khi kiểm PIN). Sai PIN dùng chung bộ đếm khóa của PIN đó (5 lần, khóa 5 phút).

**Xóa hồ sơ** (owner chốt 06/12, V45): mục cuối menu hàng, hộp xác nhận ghi tên. Xóa mềm (`deleted_at`, buộc `active=false`): ẩn khỏi danh sách, lịch tuần và chấm công. Xóa luôn PIN, gỡ `admin_user_id` (tài khoản admin giữ nguyên), bỏ lịch các tuần sau tuần hiện tại; lịch tuần này/trước và ca giữ nguyên. Bảng công/Excel kỳ có dữ liệu hiện tên kèm `(đã xóa)`. Đang trong ca thì chặn (`409 open_shift`, "Kết thúc ca trước khi xóa"). Ghi `audit_event` `EMPLOYEE`/`DELETE`. API `DELETE /api/v1/admin/attendance/employees/{id}` (204; hồ sơ đã xóa trả 404 cho sửa/PIN/xóa).

Thiết kế sẵn liên kết tài khoản tùy chọn cho tương lai, chưa triển khai tài khoản nhân viên.

## 4. Quản lý lịch đăng ký theo tuần

### 4.1. Giao diện

Lịch tổng hợp dùng `/admin/cham-cong/lich` (không còn lịch cá nhân `/admin/nhan-vien/:employeeId/lich`). Hiển thị dạng **Calendar 7 cột ngày** (Thứ Hai đến Chủ nhật theo múi giờ Việt Nam):

- Đầu lịch gồm huy hiệu ngày hôm nay, tiêu đề tháng/khoảng tuần, thanh điều hướng tuần (`‹ | Tuần này | ›`), `Lưu lịch` và `Sao chép tuần trước` trong ⋮.
- Dải chip nhân viên (`Tất cả` và từng nhân viên kèm số ngày đã đăng ký trong tuần) dùng để xem nhanh và lọc riêng từng người.
- Mỗi cột ngày hiện sĩ số (`N NV` / `Trống`) và các thẻ pastel theo nhân viên (chỉ hiện họ tên, không hiện mã nhân viên). Bấm `×` trên thẻ để gỡ nhanh; bấm `+ Thêm` để mở popover chọn nhân viên chưa có lịch trong ngày đó (tuần đã qua ẩn `×` và `+ Thêm`). Lịch lưu theo từng tuần thực tế, không phải cấu hình lặp vĩnh viễn.

**Ghi chú tháng** đặt trong card riêng ngay bên dưới lịch: một ghi chú chung cho cả tiệm mỗi tháng dương lịch. Tuần nằm trọn một tháng hiện một ô; tuần vắt hai tháng hiện hai ô song song. Sửa được cả tuần đã qua; có nút **Lưu ghi chú** riêng, không khóa PIN. Lưu rỗng là xóa. API `GET/PUT /api/v1/admin/attendance/month-notes/{yyyy-MM}` kiểm `version` (sai trả `409 stale_note`). Dữ liệu mới tối đa 2000 ký tự (tính theo code point); ghi chú dài hơn do chuyển từ dữ liệu cũ vẫn hiện và sửa được nếu bản lưu không dài hơn bản đang có.

### 4.2. Sao chép lịch tuần trước

**Mục đích:** Giảm thời gian đăng ký lịch khi nhân viên có ngày làm tương tự tuần trước.

Luồng:

1. Owner mở tuần cần đăng ký.
2. Bấm ⋮ → **Sao chép tuần trước**.
3. Hệ thống đọc lịch tuần liền trước.
4. Sao chép các thứ đã chọn của từng nhân viên sang tuần đang mở.
5. Hiển thị kết quả trong bảng dưới dạng thay đổi chưa lưu.
6. Owner điều chỉnh checkbox nếu cần.
7. Bấm **Lưu lịch** để xác nhận.

Ví dụ:

Tuần 09/11–15/11:
- An: T2, T4, T6.
- Bình: T3, T5, T7.

Sao chép sang tuần 16/11–22/11:
- An: T2 (16/11), T4 (18/11), T6 (20/11).
- Bình: T3 (17/11), T5 (19/11), T7 (21/11).

**Quy tắc sao chép:**

- Sao chép theo thứ trong tuần, không sao chép ngày tháng gốc.
- Ghép nhân viên bằng `employee_id`, không dựa trên tên.
- Chỉ sao chép nhân viên còn hoạt động.
- Nhân viên mới không có lịch nguồn thì mặc định chưa đăng ký.
- Không sao chép bản ghi chấm công hay giờ làm.
- Nếu tuần đích đã có lịch, hiển thị cảnh báo trước khi thay thế các checkbox của tuần đích.
- Thao tác sao chép không tự lưu vào database.
- Không tự động sửa lịch các tuần khác.
- Chỉ cho phép chỉnh sửa lịch tuần hiện tại hoặc tương lai trong MVP; lịch quá khứ ở chế độ chỉ đọc để tránh thay đổi dữ liệu đối chiếu.

### 4.3. Lưu và kiểm tra

- Owner chỉ lưu được lịch hợp lệ.
- Lưu toàn bộ lịch của tuần trong một transaction.
- Nếu lưu thất bại, không để trạng thái lưu dở.
- Khi rời trang với thay đổi chưa lưu, hiển thị cảnh báo.
- Lịch sau khi lưu được hiển thị cho nhân viên khi chấm công.

## 5. Giao diện chấm công nhân viên

Đường dẫn `/admin/nhan-vien/:employeeId/cham-cong`. URL chấm công cũ đưa về danh sách hồ sơ. Tối ưu cho thao tác nhanh trên máy tính của chủ tiệm.

Luồng:

1. Nhập PIN 6 chữ số; backend kiểm PIN.
2. Hiển thị card thao tác trên cùng gồm avatar, họ tên, pill trạng thái ca hiện tại, nút **Bắt đầu ca** (xanh lá) / **Kết thúc ca** (đỏ) và **Thoát hồ sơ**; bên dưới là **thẻ công tuần** của chính nhân viên (mục 5.6) kèm điều hướng tuần.
3. Bấm nút ca → hộp xác nhận; chỉ ghi nhận khi xác nhận.
4. Hiện thông báo nổi thành công (mục 9) và tự quay về danh sách hồ sơ.

**Ô PIN** (nhân viên, chủ, PIN cũ, PIN mới): `type="text"`, `inputmode="numeric"`, `autocomplete="off"`, `pattern="[0-9]{6}"`, `maxlength="6"`, CSS `-webkit-text-security: disc` để trình duyệt không hỏi "Save password"; không dùng `type="password"`. Máy tiệm là Chromium; Firefox có thể hiện số. Chỉ ô mật khẩu tài khoản (mục 7) giữ `type="password"`.

**Quyền xác nhận (Grant)**: backend kiểm PIN rồi cấp mã gắn với phiên OWNER và đúng hồ sơ, hạn trượt **5 phút**. Mỗi lần gọi API bằng mã (xác thực lại, xem công `POST /punch/timesheet`, chấm công) gia hạn thêm 5 phút. Mã **được giữ sau khi chấm công thành công** để thử lại cùng yêu cầu vẫn idempotent. Hết hạn trả `403 punch_expired` và giao diện về ô PIN. Frontend gia hạn mã khi có thao tác (click/phím/chuyển tuần), tối đa một lần mỗi 60 giây; thao tác bị giãn cách thì gia hạn một lần ngay khi hết 60 giây để hạn server không sớm hơn hạn trên màn hình; 5 phút không thao tác thì về ô PIN. Thoát hồ sơ, rời trang hoặc đóng tab gọi `POST /punch/exit` (kể cả `sendBeacon` lúc `pagehide`) để hủy mã trên server. Đặt lại PIN, ngừng hoạt động hoặc sửa ca gần nhất của nhân viên đó (chỉ ca mới nhất) làm mã cũ hết hiệu lực. Thoát hồ sơ không đăng xuất OWNER.

### 5.1. Bắt đầu ca

Điều kiện: Nhân viên không có ca đang mở.

- Nhân viên bấm **Bắt đầu ca**.
- Popup xác nhận: "Bạn có chắc chắn muốn bắt đầu ca làm?"
- Hiển thị ngày và giờ hiện tại để tham khảo.
- Nhấn Xác nhận.
- Backend ghi thời gian thực tế.
- Trạng thái chuyển sang `WORKING`.

### 5.2. Kết thúc ca

Điều kiện: Nhân viên có ca đang mở.

- Nhân viên bấm **Kết thúc ca**.
- Popup xác nhận: "Bạn có chắc chắn muốn kết thúc ca làm?"
- Nhấn Xác nhận.
- Backend ghi giờ kết thúc.
- Trạng thái chuyển sang `COMPLETED`.

### 5.3. Nhiều ca trong một ngày

Cho phép nhân viên bắt đầu ca mới sau khi ca trước đã kết thúc.

Ví dụ:

- Ca 1: 08:00–12:00.
- Ca 2: 13:00–17:00.
- Tổng giờ: 8 giờ.

Không cho phép hai ca đang mở cùng lúc.

### 5.4. Chấm công ngoài lịch đăng ký

Nếu nhân viên chấm công vào ngày chưa đăng ký:

- Hiển thị cảnh báo: "Hôm nay bạn chưa đăng ký lịch làm việc."
- Vẫn cho phép tiếp tục chấm công sau khi xác nhận.
- Gắn cờ is_out_of_schedule trên ca làm.
- Owner có thể lọc các trường hợp này trong bảng công.

Lịch đăng ký không phải cơ chế giới hạn quyền chấm công.

### 5.5. Tự động thoát hồ sơ

- Sau chấm công thành công, quay về màn hình chọn nhân viên.
- Hết 5 phút không thao tác thì về ô PIN (xem Grant ở mục 5).

### 5.6. Thẻ công tuần (dùng chung)

Một component cho trang Chấm công (chỉ đọc) và tab nhân viên của Bảng công (có nút Sửa). Tuần thứ Hai–Chủ nhật theo giờ Việt Nam, ca gán theo ngày bắt đầu.

```text
[TA] Tao · EMP-001                 [Tuần: 4 ngày · 31h 20m] [1 ca cần kiểm tra] [Tháng 12: 18 ngày · 140h 30m]
Thứ               Vào – Ra                               Trạng thái
T2 01/12 Có lịch  08:31 ●── 8h 31m ──● 17:02             [Hoàn tất] [✎]         [Sửa]
T3 02/12 Có lịch  08:40 ●- - Chưa kết thúc - -○ —        [Cần kiểm tra]         [Sửa]
T4 03/12 K. lịch  09:00 ●── 3h 00m ──● 12:00             [Hoàn tất] [Ngoài lịch] [Sửa]
T5 04/12 Có lịch  Chưa có ca
```

- Gồm 4 cột trên bản chủ (`Thứ`, `Vào – Ra`, `Trạng thái`, `Sửa`) và 3 cột trên bản nhân viên. Cột `Thứ` gộp nhãn phụ `Có lịch` / `Không lịch`; ngày không có ca hiện `Chưa có ca` nếu có đăng ký, ngược lại dòng mờ `—`.
- Cột `Vào – Ra` hiển thị giờ 24h và thời lượng `Xh YYm` trên thanh nối ngang (`Đang làm` nét đứt xanh dương, `Cần kiểm tra` nhấn đỏ). Nhiều ca trong ngày xếp nhiều dòng riêng biệt.
- Trạng thái dạng pill: Hoàn tất, Đang làm, Cần kiểm tra. "Ngoài lịch" là pill phụ theo `is_out_of_schedule`, chỉ hiện ở bản của chủ.
- Tổng tuần/tháng dạng `Xh YYm` (phần nguyên phút như Excel), chỉ cộng ca đã kết thúc; tuần vắt hai tháng hiện đủ hai nhãn tháng. "Ngày làm" là số ngày có ít nhất một ca đã kết thúc, dùng chung cho thẻ nhân viên, tab Tất cả và Excel.
- ✎ = ca có bản ghi `attendance_audit_log`. Nhân viên chỉ thấy biểu tượng, không thấy lý do. Bản của chủ hiện lý do và người/giờ sửa gần nhất khi rê chuột hoặc focus. API thẻ của nhân viên chỉ trả dữ liệu của hồ sơ gắn với Grant, không trả lý do và không trả cờ ngoài lịch.

## 6. Quy tắc dữ liệu

- Backend quyết định thời gian ghi nhận.
- Múi giờ hiển thị: `Asia/Ho_Chi_Minh`.
- Không tạo ca trùng do gửi request nhiều lần.
- Không cho phép kết thúc ca chưa bắt đầu.
- Ca chưa kết thúc phải hiển thị trạng thái riêng.
- Không tự tính giờ làm vô hạn khi nhân viên quên kết thúc ca.
- Chủ sửa giờ ca ngay trên Bảng công (mục 8); mỗi lần sửa ghi `attendance_audit_log`. Ghi chú tháng độc lập với dữ liệu chấm công.
- Giữ các sự kiện chấm công gốc và lịch sử điều chỉnh.
- Giới hạn số lần nhập PIN sai để tránh dò mã.

## 7. Cấu trúc dữ liệu

### `employee_profile`

Lưu thông tin nhân viên, trạng thái hoạt động và `deleted_at` (xóa mềm, V45).

### `employee_pin_credential`

Lưu PIN hash và thông tin đặt lại PIN.

### `employee_weekly_schedule`

Lưu tuần bắt đầu (`week_start_date`), nhân viên, các thứ đăng ký và thông tin cập nhật.

Ràng buộc duy nhất trên `(employee_id, week_start_date)`.

Cột day_mask lưu các thứ đã đăng ký. Bảng attendance_week giữ version chung cho tuần. Khi sửa lịch cá nhân, các hàng khác được bảo toàn.

### `attendance_session`

Lưu một ca làm thực tế:

- `employee_id`
- `started_at`
- `ended_at`
- Mốc giờ gốc và khóa yêu cầu bắt đầu/kết thúc chống ghi trùng.
- `is_out_of_schedule`
- `created_at`
- `updated_at`

### `attendance_audit_log`

Giữ lịch sử điều chỉnh giờ công đã có.

### `attendance_period_note`, `attendance_report_note`

Ghi chú theo nhân viên (V22) và ghi chú chung theo kỳ (V23) của bản cũ. V47 chuyển nội dung sang `attendance_month_note`; hai bảng được giữ nguyên nhưng không còn đọc hay ghi.

### `owner_pin_credential` (V47)

Một dòng cho mỗi tài khoản OWNER: `pin_hash` (BCrypt, null = chưa đặt), số lần sai PIN và `blocked_until`, số lần sai mật khẩu và `password_blocked_until` (bộ đếm riêng), `revision` (tăng khi đổi PIN để mọi mở khóa cũ hết hiệu lực), `updated_at`. Dòng được tạo khi cần đếm sai mật khẩu dù chưa có PIN.

### `attendance_month_note` (V47)

Khóa `month` (ngày 01), `note_text`, `version`, `updated_at`, `updated_by`. Migration nối ghi chú cũ cách nhau dòng trống, theo thứ tự: ghi chú tháng (nguyên văn), rồi ghi chú tuần (vào tháng chứa thứ Hai, tiền tố `Tuần dd/mm–dd/mm: `), rồi ghi chú theo nhân viên (vào tháng của kỳ, tiền tố tên nhân viên); trong mỗi nhóm xếp theo ngày.

### `employee_month_pay`, `employee_month_bonus` (V62)

`employee_month_pay`: khóa (`employee_id`, `pay_month` là ngày 01), `hourly_rate_vnd` (1–10.000.000), `version`, `updated_at`, `updated_by`. `employee_month_bonus`: khóa (`employee_id`, `pay_month`, `position` 0–19), `label` (1–100 ký tự), `amount_vnd` (1–1.000.000.000), khóa ngoại tới bảng trên. Chỉ có dòng cho tháng chủ đã bấm Lưu.

Không cần bảng `kiosk_device`, tài khoản nhân viên hoặc hệ thống phân quyền Kiosk riêng trong MVP.

## 7a. PIN chủ tiệm

- Mỗi tài khoản OWNER có một PIN 6 số, quản ở mục **PIN chủ tiệm** trong Hồ sơ nhân viên (trạng thái "Đã đặt"/"Chưa đặt"). API `GET/PUT /api/v1/admin/attendance/owner-pin`.
- Đặt, đổi hoặc quên PIN đều qua **một** form: mật khẩu tài khoản OWNER hiện tại + PIN mới + nhập lại. Không cần PIN cũ. Sai mật khẩu trả `422 incorrect_password`; 5 lần sai khóa form 5 phút (`429 password_locked`) (bộ đếm riêng với sai PIN). Mật khẩu dài hơn 72 byte UTF-8 trả `400`.
- Sai PIN chủ (ở Bảng công, thao tác hồ sơ hay xóa đơn/khách/sách theo [Thùng rác](TRASH.md)) dùng chung bộ đếm: 5 lần khóa 5 phút (`429 pin_locked`). Đổi PIN tăng `revision`, xóa khóa và làm mọi mở khóa cũ hết hiệu lực. Đặt/đổi PIN ghi `audit_event` (không ghi PIN).
- **Mở khóa**: `POST /owner-pin/unlock` lưu cờ mở khóa trong `HttpSession` (gắn `revision`), hạn trượt 5 phút, thao tác trên mutex của session. `POST /owner-pin/lock` xóa cờ (nhận `_csrf` dạng form để dùng `sendBeacon`); `GET /owner-pin/check` cho frontend biết còn mở khóa không.
- PIN chủ và PIN nhân viên chỉ chặn người dùng chung máy, không thay quyền OWNER ở backend; mọi API vẫn yêu cầu OWNER + CSRF. Không log PIN/mật khẩu, không trả hash.

## 8. Bảng công và xuất Excel

Đường dẫn: `/admin/cham-cong/bao-cao`, chỉ chủ.

- Khóa bằng PIN chủ. Trước khi mở, vùng bảng hiện ô nhập PIN chủ; chưa có PIN chủ thì hiện "Chưa có PIN chủ tiệm. Đặt PIN tại Hồ sơ nhân viên." kèm link. Mở một lần cho mọi tab; tự khóa sau 5 phút không thao tác hoặc khi rời trang (khóa cả trên server; đóng/tải lại tab gọi `sendBeacon` lúc `pagehide`). Không còn nút Khóa (owner 30/12). Mọi API của trang trả `423 owner_locked` khi chưa mở khóa.
- Bố cục tab giống Đơn hàng: **Tất cả** + một tab mỗi nhân viên (đang hoạt động, hoặc ngừng/xóa nhưng có ca hay lịch trong tuần đang xem; tên kèm "(đã xóa)"). Tab chọn giữ trong `?tab=<employeeId>`, tuần trong `?week=` (thứ Hai; ngày khác trả `invalid_week`). Góc phải thanh tab có nút **Xuất Excel** (mở modal chọn nhanh tháng công/khoảng ngày, dùng được ở mọi tab khi đã mở khóa) và **Lương & thưởng** (mục 8a); màn hẹp dưới 640px thì hai nút lên hàng riêng trên thanh tab. Mọi tab có thanh tiêu đề tuần và cụm `‹ | Tuần này | ›`.
- **Tab Tất cả**: mỗi nhân viên một dòng 5 cột (**Nhân viên** gồm avatar chữ cái đầu + tên + mã, **Đăng ký**, **Ngày làm**, **Tổng giờ** `Xh YYm`, **Cần kiểm tra** nhấn pill đỏ nếu > 0); bấm dòng mở tab nhân viên. API `GET /timesheet/week/{monday}`.
- **Tab nhân viên**: thẻ công tuần (mục 5.6) có nút **Sửa** mỗi ca. API `GET /timesheet/week/{monday}/employees/{id}`.

**Sửa ca** (`PUT /shifts/{id}`, hộp thoại): giờ vào bắt buộc; giờ ra bắt buộc với ca đã kết thúc, ca đang mở để trống thì vẫn mở hoặc nhập để đóng. **Lý do bắt buộc** (tối đa 500 ký tự). Không mở lại ca đã kết thúc, không thêm hay xóa ca. Ràng buộc: ra sau vào, không ở tương lai, không chồng ca khác của nhân viên, tối đa một ca mở. Kiểm `version` của ca. Mã lỗi: `reason_required`, `invalid_shift_time`, `cannot_reopen`, `shift_overlap`, `stale_shift` (409). Ghi một dòng `attendance_audit_log` (giờ cũ/mới, lý do, email người sửa) và, khi sửa ca gần nhất, làm Grant đang hoạt động của nhân viên đó hết hiệu lực. Cờ ngoài lịch giữ nguyên giá trị lúc chấm. Ca của nhân viên đã xóa vẫn sửa được trong tháng lương (chủ ý, để chủ chỉnh công người đã nghỉ).

**Xuất Excel**: khu xuất có `Từ`, `Đến` và ba nút nhanh theo **tháng công** (ngày 11 tháng trước đến hết ngày 10; hằng số `PAY_MONTH_END_DAY=10`). "Tháng này" là tháng công chứa hôm nay; mở trang vào ngày 01–10 chọn sẵn Tháng này, ngày 11–31 chọn Tháng trước.

```
Hôm nay 10/12: [Tháng này · 11/11 – 10/12] [Tháng trước · 11/10 – 10/11] [Tháng trước nữa · 11/09 – 10/10]
Hôm nay 15/12: [Tháng này · 11/12 – 10/01] [Tháng trước · 11/11 – 10/12] [Tháng trước nữa · 11/10 – 10/11]
```

- `GET /api/v1/admin/attendance/report.xlsx?from=&to=` cần mở khóa. Từ ≤ đến, tối đa 366 ngày (`400 invalid_range`). Tên file `bang-cong_DD-MM-YYYY_DD-MM-YYYY.xlsx`. Danh sách nhân viên: mọi người đang hoạt động, cộng người ngừng/xóa có lịch, ca, hoặc khoản thưởng của tháng công nằm trọn trong khoảng (để thưởng đã lưu không biến mất khi họ nghỉ).
- Mỗi nhân viên trong danh sách trên một sheet (owner chốt 10/12, thay hai sheet Tổng hợp/Chi tiết), kể cả người không có ca. Tên sheet là họ tên (cắt ở 31 ký tự, ký tự Excel cấm thành dấu cách); trùng tên thì thêm mã nhân viên. Không có nhân viên nào thì một sheet "Không có nhân viên".
- Cột: **Thứ**, **Ngày**, **Giờ bắt đầu**, **Giờ kết thúc**, **Tổng giờ**, **Lý do sửa** (dữ liệu audit), rồi **Thành tiền**, **Thưởng**, **Lương giờ** (mục 8a). Đủ mọi ngày trong khoảng: mỗi ca một dòng; ngày người đó không có ca là một dòng chỉ có thứ và ngày, tô xám, kể cả ngày có đăng ký lịch. Cuối sheet là các dòng thưởng, dòng **Tổng** in đậm (số ngày làm, tổng giờ, tổng tiền; chỉ tính ca đã kết thúc) và dòng **Thực nhận**.
- Một ngày nhiều ca vẫn là một ngày làm. Tổng giờ là tổng các ca hợp lệ. API cũ `GET /report` và `PUT /report/note` đã bị gỡ.

## 8a. Lương giờ và thưởng (owner duyệt 30/12/2026)

**Form Lương & thưởng**: chọn tháng công (ba nút như Xuất Excel), chọn nhân viên (sẵn theo tab đang mở; người đó không có trong tháng công thì để trống ô chọn và báo toast đỏ, không tự chọn người khác; danh sách người giống danh sách sheet Excel ở mục 8), nhập **Lương giờ** và các khoản **Thưởng** (tên + số tiền, tối đa 20 khoản). Lưu xong form ở lại để nhập người tiếp theo. Có sửa chưa lưu thì hỏi trước khi đổi người, đổi tháng hoặc đóng. Trang bị khóa thì form đóng ngay.

- Mỗi nhân viên **một mức lương giờ cho mỗi tháng công** (owner chọn thay cho một mức chung trên hồ sơ: tăng lương rồi xuất lại tháng cũ vẫn ra đúng số cũ). Tháng công trong API và database đặt tên theo tháng chứa ngày 10: `2027-01` là 11/12/2026–10/01/2027 (`PayMonths` ở backend, `PAY_MONTH_END_DAY` ở frontend, có test đối chiếu).
- Tháng chưa lưu thì lấy mức của tháng công gần nhất **trước đó**, form ghi `Lấy từ tháng công …`. Tra lúc đọc, không ghi sẵn: sửa mức một tháng thì các tháng sau chưa từng lưu cũng đổi theo. Không bao giờ lấy ngược từ tháng sau. Thưởng không chép từ tháng trước.
- Tăng lương giữa kỳ: chủ tự sửa ô Lương giờ trong file đã xuất, web không đọc ngược file.
- `GET /pay/{yyyy-MM}` và `PUT /pay/{yyyy-MM}/employees/{id}` cần mở khóa (`423`). PUT ghi lương và toàn bộ khoản thưởng trong một transaction, kiểm `version` (`409 version_conflict`), ghi `audit_event` `EMPLOYEE`. Tiền chỉ có ở form này và file Excel; API thẻ công không có trường tiền.

**Trong Excel** (ô tiền là số, công thức lưu kèm kết quả tính sẵn để xem trước trên điện thoại vẫn đủ số):

- `Thành tiền = ROUND(số phút × Lương giờ / 60, 0)`, đọc ô Lương giờ cùng dòng nên sửa ô đó thì Thành tiền, Tổng, Thực nhận đổi theo. Lương giờ là mức của tháng công chứa ngày bắt đầu ca. Ca chưa kết thúc để trống Thành tiền.
- Mỗi khoản thưởng một dòng sau ngày cuối, tên ở cột Thứ. Chỉ tính thưởng của tháng công **nằm trọn** trong khoảng xuất; từ hai tháng công trọn thì tên kèm khoảng ngày, ví dụ `Xăng xe (11/11–10/12)`. **Thực nhận** = tổng Thành tiền + tổng Thưởng.
- Chưa có lương giờ thì vẫn tải được file, Lương giờ trống và Thành tiền 0. Ai có ca đã kết thúc mà thiếu mức thì header `X-Missing-Rate` trả mã nhân viên, trang hiện toast đỏ `Chưa nhập lương giờ: …`.

## 9. Thông báo nổi và tiêu chí nghiệm thu

**Thông báo** (toàn admin; thành công nền xanh, **thiếu hoặc lỗi nền đỏ, biểu tượng !, giữ 8 giây** qua `toast.error`, owner 28/12): service và component dùng chung (`shared/toast`) ở layout admin. Dải nhỏ nền xanh lá đậm, chữ trắng, biểu tượng ✓, giữa phía trên vùng nội dung (không che sidebar), tự ẩn sau 5 giây, có nút ×, `role="status"`; nhiều thông báo xếp chồng, mới nhất ở trên, mỗi cái tự ẩn theo giờ của nó và giữ nút riêng (`Hoàn tác`); câu giống hệt không có nút thì chỉ hiện một lần (owner 23/12/2026); tôn trọng `prefers-reduced-motion`. Áp cho mọi thông báo thành công của trang admin; lỗi, "Đang tải…" và "Có thay đổi chưa lưu" giữ nguyên vị trí.

**Tiêu chí nghiệm thu:**

- Owner tạo hồ sơ, cấp PIN; bảng đăng ký đủ nhân viên và bảy thứ; lưu và sao chép lịch tuần đúng, không ghi đè mà không cảnh báo.
- Nhân viên dùng phiên OWNER có sẵn; không cần tài khoản nhân viên. PIN đúng mới ghi công được vào hồ sơ đã chọn; hai nút bắt đầu/kết thúc đều xác nhận; giờ ghi tại server; hỗ trợ nhiều ca/ngày; cảnh báo ngoài lịch.
- Mọi ô PIN không hiện hộp "Save password" (Chrome/Arc macOS). Trang Chấm công không tự thoát trước 5 phút không thao tác; hết hạn về ô PIN và server từ chối mã hết hạn. Thẻ công tuần đúng ca/giờ/tổng, không lộ lý do sửa.
- Danh sách hồ sơ hiện đúng trạng thái ca; sửa/xóa hồ sơ thiếu hoặc sai PIN chủ bị từ chối; đặt lại PIN cần PIN cũ hoặc PIN chủ; 5 lần sai khóa 5 phút.
- Bảng công không trả dữ liệu khi chưa mở khóa (kể cả gọi API trực tiếp); mở một lần cho mọi tab; khóa lại sau 5 phút/rời trang; đổi PIN chủ làm mất mở khóa cũ.
- Sửa ca ghi audit; từ chối chồng ca, tương lai, thiếu lý do, version cũ.
- Nút tháng công đúng ở ngày 01, 10, 11, 31 và qua năm; Excel đúng khoảng, không có ghi chú.
- Lương 25.000đ/giờ, ca 09:10–15:15 và 11:36–18:36, thưởng 100.000 + 100.000: Thành tiền 152.083 và 175.000, Thực nhận 527.083. Lưu mức mới cho tháng sau rồi xuất lại tháng trước vẫn ra số cũ.
- Ghi chú tháng hiện đúng tháng (tuần vắt tháng hai ô); dữ liệu cũ được chuyển đủ.
- Thông báo thành công hiện dạng nổi trên mọi trang admin; phiên admin hết sau 60 phút không thao tác.

## 10. Không triển khai trong MVP

- Tài khoản nhân viên.
- Phiên đăng nhập Kiosk riêng.
- Phân quyền riêng cho nhân viên.
- Xác thực hoặc đăng ký thiết bị chấm công.
- Tăng lương giữa kỳ trên web, khoản trừ, tạm ứng, thuế, bảo hiểm.
- Đăng ký lịch theo giờ.
- Đăng ký nghỉ phép.
- Duyệt lịch nhiều cấp.
- QR/GPS/nhận diện khuôn mặt.
- Chấm công offline.

**Nguyên tắc cuối cùng:**

1. Lịch đăng ký là kế hoạch làm việc; bản ghi vào/ra ca là dữ liệu thực tế.
2. Không được dùng lịch đăng ký để tự sinh công hoặc suy ra số giờ làm việc.
3. PIN xác định nhân viên chấm công, không phải cơ chế phân quyền.
4. Ưu tiên tận dụng hệ thống xác thực OWNER hiện tại để giảm phạm vi phát triển MVP.
5. Dữ liệu nhân viên, lịch và chấm công cần độc lập với cơ chế xác thực để có thể nâng cấp phân quyền trong tương lai.

## 11. Quy tắc ghi giờ và báo cáo

- Giờ hoạt động tham chiếu là 08:30–20:30, múi giờ Asia/Ho_Chi_Minh. Ghi theo giờ thực tế, kể cả đến sớm hoặc về muộn.
- Ca mở hiện trong danh sách cần kiểm tra và chưa cộng vào tổng giờ. Không tự chốt giờ.
- Báo cáo gán ca theo ngày bắt đầu tại Việt Nam, kể cả ca qua nửa đêm. Cờ ngoài lịch được xác định theo lịch của ngày bắt đầu khi ghi nhận ca và giữ làm dữ liệu đối chiếu.

- Ca đang mở từ 20:30 ngày bắt đầu (giờ Việt Nam) hiện **Cần kiểm tra**. Ca vẫn có thể được kết thúc bằng thao tác chấm công.


## 12. Triển khai và kiểm tra

- Flyway V21 tạo dữ liệu chấm công tách khỏi catalogue; V22/V23 ghi chú cũ; V45 xóa mềm hồ sơ; **V47** (`V47__attendance_owner_pin_month_notes.sql`) thêm `owner_pin_credential` và `attendance_month_note`, chuyển ghi chú cũ; **V62** thêm hai bảng lương và thưởng. API dưới `/api/v1/admin/attendance` yêu cầu OWNER; thao tác ghi dùng CSRF hiện hành.
- PIN 6 chữ số hash BCrypt. Sau 5 lần sai, khóa thử PIN đó 5 phút. Grant 5 phút trượt (mục 5), mở khóa PIN chủ 5 phút trượt (mục 7a). Phiên admin hết sau 60 phút không thao tác (`server.servlet.session.timeout=60m`).
- Chỉ một ca mở mỗi nhân viên. Lịch, hồ sơ, ca và ghi chú tháng dùng phiên bản để từ chối dữ liệu cũ. Ghi chú tháng không đổi mốc chấm công.
- Bảng công và Excel dùng chung phép tính. Số phút ca hoàn tất là giờ:phút kết thúc trừ giờ:phút bắt đầu, **bỏ giây trước khi trừ** (owner 30/12), nên ca hiện 11:36–18:36 luôn là 7h 00m; ca mở để trống. Trước đó hệ thống trừ cả giây, nên ca cũ có thể tăng 1 phút; giờ lưu trong database không đổi. Excel dùng ngày dd/mm/yyyy, giờ HH:mm (bỏ phần giây như trên web, owner chốt 10/12) và thời lượng HH:mm dưới dạng số Excel; thời lượng trên 24 giờ giữ nguyên tổng giờ.
- Kiểm local: `bash code/backend/run-local.sh -B -ntp verify` (root) và `npm test`, `npm run build` ở `code/frontend`. Rollout V47 và thứ tự deploy ở [ROLLOUT_CHECKS](../runbooks/ROLLOUT_CHECKS.md#attendance-02-v47-0712).

**Rollout V62** (chỉ thêm hai bảng, không sửa dữ liệu có sẵn): sao lưu database, **deploy backend trước frontend** vì form cần API mới; frontend cũ vẫn chạy với backend mới.

1. `flyway_schema_history` có dòng 62 `success = true`; số dòng `employee_profile`, `attendance_session` không đổi.
2. Mở Bảng công, nhập lương giờ cho **tháng công cũ nhất cần xuất trước**, vì mức chỉ lấy tới các tháng sau. Chỉ nhập được trong ba tháng công có nút chọn.
3. Xuất Excel một tháng công, đối chiếu tay một ca và dòng Thực nhận. Gọi `GET /pay/{yyyy-MM}` khi chưa mở khóa phải nhận `423`.
4. Rollback: chỉ lùi code, không đảo V62; backend cũ không đọc hai bảng này.

Bằng chứng kiểm: checkpoint `ATTENDANCE-02-C02` trong [DEV_LOG](../DEV_LOG.md). Còn kiểm trên máy tại tiệm với phiên OWNER, PIN và backend của môi trường đích.
