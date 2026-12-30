# Lương giờ và thưởng trong Bảng công (`ATTENDANCE-PAY-01`)

Trạng thái: **owner duyệt 30/12/2026, đã gộp `dev`**, chờ triển khai và owner nghiệm thu; [plan](ATTENDANCE_PAY_PLAN.md).
Migration `V62`, chỉ thêm bảng. Nguồn quyết định: **[owner]** là owner chốt trong phiên;
**[agent]** là đề xuất của agent, owner sửa được.

Contract đã gộp vào [Chấm công](../product/ATTENDANCE.md) mục 8a, rollout ở mục 12; giữ spec tới khi owner nghiệm thu.

## 1. Mục đích

File Excel Bảng công dùng được làm bảng lương từng kỳ: mỗi nhân viên một sheet, có tiền từng ngày, tiền thưởng
và tổng phải trả. Chủ nhập lương giờ và thưởng ngay trên trang Bảng công. [owner: hai phần nhập và cột Excel;
agent: mục đích]

**Coi là hỏng nếu:**
- xuất lại một tháng công cũ ra số tiền khác vì sau đó đã tăng lương;
- chủ sửa lương giờ trong file mà thành tiền hoặc tổng không đổi theo;
- mở file ở nơi không tính công thức (xem trước trên điện thoại, Zalo) thì ô tiền trống hoặc bằng 0;
- nhân viên thấy lương trên trang Chấm công, hoặc API trả lương khi chưa mở khóa PIN chủ.

**Không làm:** tăng lương giữa kỳ trên web (chủ tự sửa trong file đã xuất) [owner]; khoản trừ, tạm ứng, thuế,
bảo hiểm; hiện tiền trên web ngoài form nhập; đọc ngược file Excel đã sửa vào web; sửa lương các tháng cũ hơn
ba tháng công có nút chọn.

## 2. Các cách đã cân nhắc

| Phần | Cách | Đánh đổi | Kết luận |
|---|---|---|---|
| Lưu lương giờ | **A. Một mức cho mỗi nhân viên mỗi tháng công** | Tháng cũ giữ đúng số; không tăng giữa kỳ được | **Chọn** [owner] |
| | B. Mức lương có ngày hiệu lực | Tăng giữa kỳ được; thêm màn hình lịch sử lương | Loại |
| | C. Một mức hiện tại trên hồ sơ | Đơn giản nhất; xuất lại tháng cũ ra sai | Loại |
| Ô tiền trong Excel | **Công thức, đọc ô Lương giờ cùng dòng** | Sửa tay một ô là tổng tính lại; phải ghi kèm kết quả tính sẵn | **Chọn** [owner duyệt] |
| | Số cố định | Đơn giản hơn; tăng lương giữa kỳ phải tính tay từng dòng | Loại |

## 3. Form "Lương & thưởng"

Nút **Lương & thưởng** thay nút **Khóa** ở góc phải thanh tab. [owner] Tự khóa sau 5 phút không thao tác và khi
rời trang giữ nguyên.

```
Tháng công  [Tháng này] [Tháng trước] [Tháng trước nữa]
Nhân viên   [Hưng ▾]
Lương giờ   [ 25.000 ] đ/giờ
Thưởng      [Xăng xe   ] [100.000] ×
            [Chuyên cần] [100.000] ×
            + Thêm khoản
                                 [Hủy] [Lưu]
```

- Ba nút tháng công dùng lại `payMonths()`, tháng chọn sẵn theo `defaultPayMonth()` như hộp Xuất Excel: ngày 01–10
  chọn Tháng này, ngày 11–31 chọn Tháng trước. Nhãn nút có ghi khoảng ngày. [agent]
- Nhân viên chọn sẵn theo tab đang mở; tab Tất cả thì chọn người đầu danh sách. Người của tab không có trong tháng công
  thì để trống ô chọn và báo đỏ. Danh sách gồm người đang hoạt động và người đã ngừng/xóa có ca, lịch hoặc thưởng trong
  tháng công đó, giống danh sách sheet Excel. [agent, sửa sau review cuối]
- **Lương giờ**: bắt buộc khi lưu, số nguyên 1–10.000.000đ. Tháng chưa lưu thì điền sẵn mức của tháng công gần nhất
  trước đó và ghi rõ `Lấy từ tháng công 11/11 – 10/12`. [owner: lấy từ tháng trước; agent: giới hạn, câu ghi chú]
- **Thưởng**: mỗi khoản có tên (1–100 ký tự) và số tiền nguyên 1–1.000.000.000đ, tối đa 20 khoản. Không tự chép từ
  tháng trước, để không trả nhầm chuyên cần. [owner duyệt; agent: giới hạn]
- Đổi tháng, đổi nhân viên hoặc đóng khi có sửa chưa lưu thì hỏi bằng hộp xác nhận dùng chung. [agent]
- Kết quả lưu và ô thiếu báo bằng toast dùng chung, đỏ khi thiếu hoặc lỗi. Bị khóa giữa chừng thì đóng form và về ô
  nhập PIN như các hộp khác của trang.

## 4. File Excel

Cột **Lương giờ** ở sau cùng, bên phải Thưởng. [owner] Sáu cột cũ giữ nguyên thứ tự, ba cột mới nối vào sau; cột
Lý do sửa vẫn ở vị trí F. [agent]

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| Thứ | Ngày | Giờ bắt đầu | Giờ kết thúc | Tổng giờ | Lý do sửa | Thành tiền | Thưởng | Lương giờ |
| Thứ Hai | 28/12/2026 | 09:10 | 15:15 | 06:05 | | 152.083 | | 25.000 |
| Thứ Tư | 30/12/2026 | 11:36 | 18:36 | 07:00 | | 175.000 | | 25.000 |
| Xăng xe | | | | | | | 100.000 | |
| Chuyên cần | | | | | | | 100.000 | |
| **Tổng** | 2 ngày làm | | | 13:05 | | 327.083 | 200.000 | |
| **Thực nhận** | | | | | | **527.083** | | |

(Bảng trên bỏ các ngày không có ca cho gọn; file thật vẫn đủ mọi ngày.)

- **Mỗi ca một dòng**, ngày nhiều ca có nhiều dòng tiền. Công thức dòng `r`:
  `G = ROUND(ROUND(E*1440,0)*I/60,0)`: số phút nhân lương giờ, làm tròn đến 1đ.
- Ngày không có ca: ba cột mới để trống, tô xám như các cột khác. Ca chưa kết thúc: có Lương giờ, Thành tiền trống.
- Lương giờ của một dòng là mức của **tháng công chứa ngày bắt đầu ca**. File vắt qua nhiều tháng công thì mỗi phần
  dùng đúng mức của mình.
- Mỗi khoản thưởng một dòng sau ngày cuối: tên ở cột A, tiền ở cột H.
- Dòng **Tổng**: E, G, H là `SUM` của các dòng trên. Dòng **Thực nhận**: `G = Tổng G + Tổng H`. Hai dòng in đậm.
- Khoảng ngày tự chọn: chỉ tính thưởng của tháng công **nằm trọn** trong khoảng. Có từ hai tháng công trọn trở lên
  thì tên khoản kèm khoảng ngày, ví dụ `Xăng xe (11/11–10/12)`. [agent]
- Chưa có lương giờ (tháng đó và mọi tháng trước đều chưa nhập): vẫn tải được file, ô Lương giờ trống, Thành tiền ra 0
  và tự tính khi điền tay. Có ca đã kết thúc mà thiếu lương giờ thì hiện toast đỏ `Chưa nhập lương giờ: Bảo`.
- Mọi ô công thức lưu kèm kết quả tính sẵn (`FormulaEvaluator` của POI), vì chế độ xem trước không tự tính.
- Ô tiền là số, định dạng có dấu phân cách hàng nghìn.

## 5. Cách tính phút

Số phút của ca = giờ:phút kết thúc trừ giờ:phút bắt đầu, bỏ giây **trước khi** trừ. Hiện tại hệ thống trừ cả giây rồi
bỏ phần lẻ, nên ca hiện 11:36–18:36 chỉ được 6h 59m. [owner duyệt]

- Áp dụng cho thẻ công tuần, tab Tất cả, trang Chấm công của nhân viên và Excel, kể cả ca cũ. Phép tính đang nằm ở hai
  chỗ (`AttendanceReportService`, `TimesheetService`), gộp về một hàm chung.
- Mỗi ca chỉ có thể giữ nguyên hoặc **tăng 1 phút**, không ca nào bị giảm. Giờ đã lưu trong database không đổi.

## 6. Dữ liệu và API

Tháng công đặt tên theo tháng chứa ngày 10: `2027-01` là 11/12/2026–10/01/2027. Backend có hằng số ngày chốt riêng và
test đối chiếu với `PAY_MONTH_END_DAY` ở frontend.

- `employee_month_pay`: khóa (`employee_id`, `pay_month` là ngày 01), `hourly_rate_vnd`, `version`, `updated_at`,
  `updated_by`.
- `employee_month_bonus`: khóa (`employee_id`, `pay_month`, `position`), `label`, `amount_vnd`; khóa ngoại tới bảng trên.
- Lương "lấy từ tháng trước" là **tra lúc đọc**, không ghi sẵn dòng cho tháng mới. Hệ quả: sửa mức của một tháng thì các
  tháng sau chưa từng lưu cũng theo mức mới.
- `GET /api/v1/admin/attendance/pay/{yyyy-MM}`: danh sách nhân viên kèm lương giờ, tháng nguồn nếu là mức lấy lại, các
  khoản thưởng và `version`.
- `PUT /api/v1/admin/attendance/pay/{yyyy-MM}/employees/{id}`: lưu lương giờ và toàn bộ khoản thưởng trong một
  transaction, kiểm `version` (sai trả `409`).
- Cả hai gọi `requireUnlocked` như Bảng công (`423` khi chưa mở khóa). `WeekCard` không thêm trường nào về tiền.
- Mỗi lần lưu ghi `audit_event` loại `EMPLOYEE`. Phải thêm tên trường mới vào danh sách cho phép của `AuditService`,
  nếu không nhật ký sẽ ghi rỗng; dùng loại `EMPLOYEE` để không xóa cache trang công khai.

## 7. Tiêu chí chấp nhận

1. Nhập 25.000đ cho Hưng ở một tháng công, xuất file: số khớp bảng ở mục 4.
2. Sang tháng công sau, form điền sẵn 25.000đ, thưởng trống. Lưu 30.000đ cho tháng sau rồi xuất lại tháng trước: vẫn
   25.000đ.
3. Trong file, sửa Lương giờ của một dòng: Thành tiền, Tổng và Thực nhận đổi theo. Kiểm bằng Excel hoặc LibreOffice thật.
4. Đọc file mà không tính lại công thức vẫn thấy đủ số.
5. Ca 11:36–18:36 hiện 7h 00m trên web và 07:00 trong Excel, dù giây bắt đầu lớn hơn giây kết thúc.
6. Chưa mở khóa thì cả hai API trả `423`; thẻ công của nhân viên không có trường tiền.
7. Hai máy cùng sửa một nhân viên: máy lưu sau nhận `409`, không ghi đè.
8. Khoảng 01/12–31/12 không có thưởng; khoảng 11/11–10/01 có thưởng của cả hai tháng công, tên kèm khoảng ngày.
9. Nút Khóa không còn; để yên 5 phút hoặc rời trang vẫn khóa cả trên server.

## 8. Để người làm tự chọn

Cách bố trí CSS của form, tên lớp/hàm, độ rộng cột mới, cách backend báo cho frontend tên người thiếu lương giờ, và
thứ tự các bước trong plan. **Deploy backend trước frontend**, vì form mới cần API mới.
