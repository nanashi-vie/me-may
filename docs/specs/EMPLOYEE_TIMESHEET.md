# Spec: Nhân viên, Chấm công và Bảng công (đợt 2)

Mã đầu việc: `ATTENDANCE-02`. Owner duyệt qua brainstorm/grill 07/12/2026.
Spec này **thay thế** các mục tương ứng của [chấm công](../product/ATTENDANCE.md)
(mục 3, 4.1, 5, 6, 8, 9, 11, 12 phần liên quan). Khi xong, gộp quyết định vào
`product/ATTENDANCE.md` rồi xóa file này.

## 1. Lý do

Máy tính tiệm dùng chung, đăng nhập sẵn phiên OWNER. Chủ cần:

- Nhân viên chấm công nhanh, không bị trình duyệt hỏi "Save password", không
  bị đá ra sau 30 giây, và tự xem công của mình.
- Chủ xem chi tiết công từng người trên web (không phải mở Excel), sửa ca quên
  kết thúc, và **khóa** bảng công khỏi nhân viên đang dùng chung máy.
- Xuất Excel theo tháng công của tiệm: từ ngày 11 tháng trước đến hết ngày 10.
- Ghi chú tháng không bị "mất" khi sang tuần mới.

**Mục tiêu**: các luồng ở mục 3–8. **Không làm**: tính lương, thêm/xóa ca
thủ công, tài khoản nhân viên riêng, cài đặt ngày chốt tháng, bàn phím PIN ảo.
**Phản mục tiêu**: nhân viên xem hoặc sửa được bảng công của người khác hoặc
đổi PIN người khác chỉ nhờ phiên OWNER đang mở.

## 2. Phương án đã cân nhắc

| Chủ đề | Phương án | Chọn |
|---|---|---|
| Chặn "Save password" | (a) bàn phím số ảo, không có ô nhập; (b) ô `type="text"` che ký tự bằng `-webkit-text-security` | **(b)** — owner chọn; máy tiệm là Chromium, chấp nhận Firefox hiện số |
| Chủ xem/sửa chi tiết công | (a) trang riêng cho từng nhân viên; (b) tab theo nhân viên trong trang Bảng công | **(b)** — owner chọn, bố cục tab giống Đơn hàng |
| Khóa phần dành cho chủ | (a) không khóa; (b) nhập mật khẩu tài khoản mỗi lần; (c) PIN chủ 6 số riêng | **(c)** — nhanh như PIN nhân viên, đặt/đổi/quên bằng mật khẩu tài khoản |

## 3. Hồ sơ nhân viên (`/admin/nhan-vien`)

- Bấm tên nhân viên **đang hoạt động** → vào thẳng `/admin/nhan-vien/:id/cham-cong`.
  Nhân viên ngừng hoạt động → mở Thông tin hồ sơ. Nút **⋯** cuối dòng mở menu:
  Thông tin hồ sơ, Xóa hồ sơ. Bỏ mục **Lịch làm việc** cá nhân.
- Mỗi dòng hiện trạng thái ca: "Đang làm từ 08:35", hoặc "Cần kiểm tra · từ
  08:35" khi ca mở từ 20:30 ngày bắt đầu; không trong ca thì không hiện gì.
  Cập nhật khi tải trang/bấm Tải lại, không polling. API danh sách nhân viên trả
  thêm `openShiftStartedAt` (null nếu không có ca mở).
- Mục mới **PIN chủ tiệm** (mục 7).
- Quyền thao tác:

| Thao tác | Yêu cầu |
|---|---|
| Thêm nhân viên | không cần PIN |
| Sửa thông tin (gồm chuyển ACTIVE/INACTIVE) | PIN chủ |
| Xóa hồ sơ | PIN chủ |
| Đặt lại PIN nhân viên | PIN cũ của nhân viên đó; link "Quên PIN cũ? Dùng PIN chủ" để dùng PIN chủ thay thế |

  PIN chủ/PIN cũ được nhập trong chính form/hộp xác nhận của thao tác và gửi
  kèm request; backend kiểm tra cùng transaction với thao tác. Sai PIN dùng
  chung bộ đếm khóa của PIN đó (5 lần → khóa 5 phút).

## 4. Chấm công (`/admin/nhan-vien/:id/cham-cong`)

- **Ô PIN**: `type="text"`, `inputmode="numeric"`, `autocomplete="off"`,
  `pattern="[0-9]{6}"`, `maxlength="6"`, CSS `-webkit-text-security: disc`.
  Không dùng `type="password"` ở bất kỳ ô PIN nào (PIN nhân viên, PIN chủ, PIN
  cũ, PIN mới) để trình duyệt/tiện ích không hỏi lưu mật khẩu. Ô mật khẩu tài
  khoản (mục 7) giữ `type="password"` với `autocomplete="current-password"`.
- **Thời hạn**: bỏ giới hạn 30 giây. Sau khi nhập PIN, hồ sơ mở đến khi bấm
  Thoát hồ sơ, rời trang, chấm công thành công, hoặc **5 phút không thao tác**
  (click/phím/chuyển tuần đều tính là thao tác). Server: mã xác nhận (`Grant`)
  có hạn trượt 5 phút, gia hạn mỗi lần gọi API bằng mã đó (xem công, chấm
  công). Hết hạn → `punch_expired`, giao diện quay về ô PIN.
- **Bỏ lịch tháng**, thay bằng **thẻ công tuần** của chính nhân viên, chỉ đọc
  (mục 5), có ‹ › chọn tuần và nút "Tuần này", cộng một dòng tổng tháng dương
  lịch chứa tuần đang xem: "Tháng 12: 18 ngày · 140:30 giờ". Tuần vắt hai
  tháng → hai dòng (T11 và T12), giống ghi chú tháng.
- Giữ cảnh báo "Hôm nay bạn chưa đăng ký lịch làm việc." và hộp xác nhận
  Bắt đầu/Kết thúc ca như hiện tại. Chấm công xong vẫn tự thoát về danh sách và
  hiện thông báo nổi (mục 9).
- Nhân viên thấy biểu tượng "đã sửa" trên ca chủ đã chỉnh, **không** thấy lý do.

## 5. Thẻ công tuần (dùng chung)

Một component dùng cho trang Chấm công (chỉ đọc) và tab nhân viên ở Bảng công
(có nút Sửa). Tuần thứ Hai–Chủ nhật, giờ Việt Nam, ca gán theo ngày bắt đầu.

```
Tao · EMP-001          Tuần: 4 ngày · 31:20 giờ · 1 ca cần kiểm tra
Thứ        Đăng ký  Vào     Ra      Số giờ  Trạng thái
T2 01/12   ✓        08:31   17:02   8:31    Hoàn tất ✎    [Sửa]
T3 02/12   ✓        08:40   —       —       Cần kiểm tra  [Sửa]
T4 03/12   —        09:00   12:00   3:00    Ngoài lịch    [Sửa]
T5 04/12   ✓        (không có ca)
```

- Mỗi ngày ít nhất một dòng; nhiều ca thì nhiều dòng. Ngày không có ca hiện
  "(không có ca)" nếu có đăng ký, ngược lại dòng mờ.
- Trạng thái: Hoàn tất, Đang làm, Cần kiểm tra (mở từ 20:30 ngày bắt đầu).
  "Ngoài lịch" là nhãn phụ theo cờ `is_out_of_schedule`; chỉ hiện ở bản của chủ.
- Số giờ dạng `H:MM`, phần nguyên phút như Excel. Tổng tuần/tháng chỉ cộng ca
  đã kết thúc. "Ngày"/"Ngày làm" = số ngày có ít nhất một ca **đã kết thúc**
  (giữ định nghĩa hiện tại của `AttendanceReportService`), dùng chung cho thẻ
  nhân viên, tab Tất cả và Excel.
- ✎ = ca có bản ghi trong `attendance_audit_log`. Bản của chủ: rê chuột hoặc
  focus hiện lý do và người/giờ sửa gần nhất.

## 6. Bảng công (`/admin/cham-cong/bao-cao`, chỉ chủ)

- Khóa bằng **PIN chủ**. Trước khi mở khóa, vùng bảng hiện ô nhập PIN chủ (ô
  chữ che ký tự như mục 4). Chưa có PIN chủ → "Chưa có PIN chủ tiệm. Đặt PIN tại
  Hồ sơ nhân viên." kèm link tới mục đó.
- Mở khóa **một lần** cho mọi tab. Tự khóa khi 5 phút không thao tác, rời
  trang, hoặc bấm **Khóa** (cạnh dãy tab). Server: mở khóa lưu trong session
  OWNER (`ownerUnlock` hạn trượt 5 phút, gắn `revision` của PIN chủ để đổi PIN
  làm mất hiệu lực). Mọi API của trang này trả `423 owner_locked` nếu chưa mở.
  Khóa phải xóa `ownerUnlock` trên server: bấm Khóa và rời route gọi API khóa;
  đóng/tải lại tab gửi `navigator.sendBeacon` lúc `pagehide`. Tương tự, Thoát hồ
  sơ/rời trang Chấm công hủy `Grant` trên server.
- **Bố cục tab** giống Đơn hàng: `Tất cả` + mỗi nhân viên một tab (đang hoạt
  động, hoặc ngừng/xóa nhưng có ca hay lịch trong tuần đang xem; tên kèm "(đã
  xóa)" như hiện nay). Không có số đếm trên tab. Tab đang chọn giữ trong query
  `?tab=<employeeId>`.
- Mọi tab có ‹ Tuần 01/12–07/12 › và "Tuần này" (giữ trong query `?week=`).
- **Tab Tất cả**: bảng mỗi nhân viên một dòng — Mã, Nhân viên, Ngày đăng ký,
  Ngày làm, Tổng giờ, Ca cần kiểm tra. Bấm dòng → tab nhân viên đó. Khu **Xuất
  Excel** chỉ ở tab này (mục 8).
- **Tab nhân viên**: thẻ công tuần (mục 5) có nút **Sửa** mỗi ca.
- **Sửa ca** (hộp thoại; **service và endpoint mới** — hiện chưa có code sửa ca,
  audit log mới chỉ được đọc): giờ vào (bắt buộc), giờ ra (bắt buộc với ca đã
  kết thúc; ca đang mở được để trống = vẫn mở, hoặc nhập để đóng ca). **Không mở
  lại ca đã kết thúc.** **Lý do bắt buộc** (≤500 ký tự). Sửa ca làm `Grant`
  đang hoạt động của nhân viên đó hết hiệu lực (qua `version`). Ràng buộc: ra sau vào; không ở tương lai; không chồng ca khác của cùng
  nhân viên; mỗi nhân viên tối đa một ca mở. "Ra sau vào" kiểm ở service (chặt
  hơn check DB `ended_at >= started_at`). Kiểm `version` của ca, sai trả
  `409`. Ghi một dòng `attendance_audit_log` (giờ cũ/mới, lý do, email người
  sửa). Không thêm, không xóa ca. Cờ ngoài lịch giữ nguyên giá trị lúc chấm.
- Bỏ: ghi chú, lọc theo nhân viên, lọc loại ca, kỳ tuần/tháng cũ.

## 7. PIN chủ tiệm

- Mỗi tài khoản OWNER có một PIN 6 số (bảng mới, mục 10). Mục "PIN chủ tiệm"
  ở trang Hồ sơ nhân viên: trạng thái "Đã đặt"/"Chưa đặt", nút Đặt/Đổi PIN.
- Đặt, đổi, hoặc quên PIN đều qua **một** form: mật khẩu tài khoản OWNER hiện
  tại + PIN mới + nhập lại PIN mới. Không cần PIN cũ. Sai mật khẩu → `422`;
  5 lần sai → khóa form này 5 phút (đăng nhập hiện chưa có giới hạn thử để dùng
  lại). Bộ đếm sai mật khẩu riêng với bộ đếm sai PIN.
- Nhập sai PIN chủ (ở Bảng công hay ở thao tác hồ sơ) dùng chung bộ đếm: 5 lần
  → khóa 5 phút (`429 pin_locked`). Đổi PIN tăng `revision`, xóa khóa và làm mọi
  `ownerUnlock` cũ hết hiệu lực.
- Ghi `audit_event` khi đặt/đổi PIN chủ (không ghi PIN).

## 8. Xuất Excel

- Khu xuất ở tab Tất cả: `Từ [ngày]` `Đến [ngày]` + ba nút nhanh theo **tháng
  công** (ngày 11 tháng trước → hết ngày 10 tháng này, cố định trong một hằng số):

```
Hôm nay 10/12: [Tháng này · 11/11 – 10/12] [Tháng trước · 11/10 – 10/11] [Tháng trước nữa · 11/09 – 10/10]
Hôm nay 15/12: [Tháng này · 11/12 – 10/01] [Tháng trước · 11/11 – 10/12] [Tháng trước nữa · 11/10 – 10/11]
```

- "Tháng này" = tháng công chứa hôm nay. Chọn sẵn khi mở: ngày 01–10 →
  Tháng này; ngày 11–31 → Tháng trước.
- Khoảng tùy chọn: từ ≤ đến, tối đa 366 ngày (`400 invalid_range`). Danh sách
  nhân viên giữ như hiện nay: mọi nhân viên đang hoạt động, cộng người ngừng/xóa
  có lịch hoặc ca trong khoảng. Tab Tất cả dùng cùng quy tắc cho tuần.
- Giữ hai sheet Tổng hợp và Chi tiết như hiện nay; **bỏ** mọi ghi chú (ghi chú
  chung, ghi chú theo nhân viên). Tên file
  `bang-cong_11-11-2026_10-12-2026.xlsx`.
- API: `GET /api/v1/admin/attendance/report.xlsx?from=&to=`, cần `ownerUnlock`.

## 9. Thông báo nổi (toàn admin)

- Service + component dùng chung ở layout admin. Dải nhỏ nền xanh lá đậm, chữ
  trắng, biểu tượng ✓, giữa phía trên vùng nội dung (không che sidebar), tự
  ẩn sau 5 giây, có nút ×, `role="status"`. Thông báo mới thay thông báo cũ.
- Áp cho mọi **thông báo thành công** đang hiện inline ở admin: Hồ sơ nhân viên
  (gồm thông báo sau chấm công), Lịch, Bảng công, danh sách/chi tiết Khách hàng,
  chi tiết Đơn, Flash Sale, Banner, Sách nổi bật, Thùng rác, Nhập sách, Sửa sách.
- Lỗi, "Đang tải…", "Có thay đổi chưa lưu" giữ nguyên vị trí.
- Tôn trọng `prefers-reduced-motion` (không trượt, chỉ hiện/ẩn).

## 10. Lịch làm việc và ghi chú tháng (`/admin/cham-cong/lich`)

- Bỏ route `/admin/nhan-vien/:employeeId/lich` và nhánh `employeeId` trong
  component lịch.
- Thêm **ghi chú tháng** (một ghi chú chung cho cả tiệm mỗi tháng dương lịch)
  dưới bảng lịch tuần. Tuần nằm trọn một tháng → một ô; tuần vắt hai tháng → hai
  ô (vd T12, T1). Sửa được cả tuần đã qua. Nút **Lưu ghi chú** riêng, kiểm
  `version`. Tối đa 2000 ký tự; lưu rỗng = xóa. Không khóa PIN.
- API: `GET/PUT /api/v1/admin/attendance/month-notes/{yyyy-MM}`.

## 11. Dữ liệu và migration (V47)

- `owner_pin_credential(admin_user_id PK → admin_user, pin_hash NULL, failures,
  blocked_until, password_failures, password_blocked_until, revision,
  updated_at)`. Hash BCrypt như PIN nhân viên. Dòng được tạo khi cần đếm sai
  mật khẩu dù chưa có PIN; `pin_hash` null = "Chưa đặt".
- `attendance_month_note(month DATE PK -- ngày 01, note_text TEXT, version,
  updated_at, updated_by)`. API giới hạn 2000 ký tự cho dữ liệu mới; bản ghép
  từ dữ liệu cũ có thể dài hơn và vẫn hiển thị/sửa được (lưu lại phải ≤2000
  hoặc không dài hơn bản đang có).
- Chuyển dữ liệu trong cùng migration, nối theo thứ tự ngày, cách nhau dòng
  trống:
  - `attendance_report_note` MONTH → ghi chú tháng đó nguyên văn.
  - `attendance_report_note` WEEK → tháng chứa thứ Hai, tiền tố
    `Tuần dd/mm–dd/mm: `.
  - `attendance_period_note` (V22) → tháng chứa `period_start`, tiền tố
    `<họ tên nhân viên>: ` (kèm `Tuần dd/mm–dd/mm` nếu kỳ là tuần).
- Giữ nguyên hai bảng ghi chú cũ (không xóa trong đợt này), không đọc nữa.
- Không đổi schema `attendance_session`/`attendance_audit_log` (đã có `version`,
  `reason`); phần ghi vào hai bảng khi sửa ca là code mới.

## 12. Cấu hình

- `server.servlet.session.timeout`: 30m → **60m** (idle, giữ kiểu tính hiện
  tại). Kiểm tra mọi chỗ khác giả định 30 phút (tài liệu Auth M1, frontend).

## 13. Bảo mật

- PIN chủ, PIN nhân viên chỉ là lớp chặn người dùng chung máy, không thay
  quyền OWNER ở backend. Mọi API vẫn yêu cầu OWNER + CSRF.
- Không log PIN/mật khẩu. Không trả hash. Thông báo lỗi không phân biệt "sai
  PIN" với "chưa đặt PIN" ngoài trạng thái "Chưa đặt" công khai trong mục 7.
- API thẻ công của nhân viên chỉ trả dữ liệu của nhân viên gắn với `Grant`;
  không trả lý do sửa, không trả cờ ngoài lịch.

## 14. Tiêu chí nghiệm thu

1. Chrome/Arc trên macOS: nhập PIN ở mọi ô PIN không hiện hộp "Save password".
2. Trang Chấm công không tự thoát trước 5 phút không thao tác; thao tác bất kỳ
   gia hạn; hết hạn quay về ô PIN; server từ chối mã đã hết hạn.
3. Thẻ công tuần của nhân viên đúng số ca, giờ, tổng tuần/tháng; không lộ lý do.
4. Danh sách hồ sơ hiện đúng trạng thái ca; bấm tên vào thẳng Chấm công.
5. Sửa/Xóa hồ sơ thiếu hoặc sai PIN chủ bị từ chối; Đặt lại PIN cần PIN cũ
   hoặc PIN chủ; 5 lần sai khóa 5 phút.
6. Bảng công không trả dữ liệu khi chưa mở khóa (kể cả gọi API trực tiếp);
   mở khóa một lần cho mọi tab; khóa lại sau 5 phút/rời trang/bấm Khóa; đổi PIN
   chủ làm mất mở khóa cũ.
7. Sửa ca ghi audit, từ chối chồng ca/tương lai/thiếu lý do/version cũ.
8. Nút tháng công đúng ở các ngày 01, 10, 11, 31 và qua năm (11/12 → 10/01);
   Excel đúng khoảng, không còn ghi chú.
9. Ghi chú tháng hiện đúng tháng, tuần vắt tháng hiện hai ô; dữ liệu cũ chuyển
   đủ (kiểm bằng migration test).
10. Thông báo thành công hiện dạng nổi trên mọi trang liệt kê ở mục 9.
11. Phiên admin hết sau 60 phút không thao tác.
12. Backend `verify` trên `me_may_test`, frontend `npm test` và `npm run build`
    đạt; kiểm trình duyệt thật ở 1280px+ cho admin.

## 15. Rollout

- Backup DB trước V47. Deploy backend trước, frontend ngay sau (frontend cũ gọi
  API ghi chú/báo cáo cũ sẽ lỗi trong khoảng giữa).
- Sau deploy, chủ đặt PIN chủ ngay; trước đó Bảng công và thao tác hồ sơ cần
  PIN chủ bị chặn.

## 16. Để builder quyết

Tên component/service, cấu trúc API chi tiết ngoài các đường dẫn đã nêu, cách
đo "không thao tác" ở frontend, kiểu hiển thị ✎ và tooltip, thứ tự tab nhân
viên (đề xuất theo mã), cách nhóm test.
