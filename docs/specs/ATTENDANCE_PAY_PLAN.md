# Lương giờ và thưởng trong Bảng công — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chủ nhập lương giờ và thưởng theo tháng công ngay trên Bảng công; file Excel có Thành tiền, Thưởng, Lương giờ và Thực nhận bằng công thức.

**Architecture:** Hai bảng mới giữ lương giờ và các khoản thưởng theo (nhân viên, tháng công); tháng chưa lưu thì lương giờ tra mức gần nhất trước đó lúc đọc.
`AttendanceWorkbook` nhận thêm dữ liệu lương và ghi công thức kèm kết quả tính sẵn. Form là một `<dialog>` riêng cạnh hộp Sửa ca, mọi API sau PIN chủ.

**Tech Stack:** Spring Boot 4 JDBC, Flyway, Apache POI 6, JUnit/AssertJ; Angular signals (zoneless), SCSS, Vitest.

**Spec:** [ATTENDANCE_PAY.md](ATTENDANCE_PAY.md) (owner duyệt 30/12/2026). Đọc cả spec trước khi làm; giới hạn số, câu chữ và bảng Excel mẫu nằm ở mục 3 và 4.

## Global Constraints

- Branch `claude/attendance-pay` từ `dev`, làm trong worktree `.claude/worktrees/attendance-pay`. Worktree cần symlink `.env`, `.local` từ checkout chính và
  `npm ci` ở `code/frontend`.
- Commit đầu tiên của branch: spec, plan, chỉ mục, PROGRESS, DEV_LOG. Không đưa `docs/specs/VISUAL_SEARCH.md` vào commit. Không push, không đụng `main`.
  Commit không có Co-Authored-By hay attribution.
- Migration là `V62__attendance_pay.sql`, chỉ thêm; nếu `dev` đã có V62 thì lấy số kế tiếp. Không thêm dependency npm/Maven.
- Mọi endpoint mới gọi `ownerPins.requireUnlocked(...)` trước khi đọc dữ liệu. Không thêm trường tiền vào `WeekCard` hay `WeekSummary`.
- Tiền là số nguyên VND. Lương giờ 1–10.000.000; khoản thưởng 1–1.000.000.000; tên khoản 1–100 ký tự; tối đa 20 khoản.
- Tháng công trong API và database đặt theo tháng chứa ngày 10: `2027-01` là 11/12/2026–10/01/2027.
- Thông báo dùng `Toast`, đỏ (`toast.error`) khi thiếu hoặc lỗi. Câu chữ tiếng Việt chép đúng từ spec và plan.
- Một lúc chỉ chạy một lệnh test backend vì chung database `me_may_test`; test frontend chạy song song với nó được.
- Test backend (từ root): `bash code/backend/run-local.sh -B -ntp -Dtest=<Tên> test`. Test frontend (`code/frontend`): `npm test -- --include='<glob>'`.

## Review Focus

1. Chủ bấm `Ở lại` khi đổi nhân viên lúc đang sửa dở: ô chọn phải quay về người cũ, nếu không sẽ lưu lương cho nhầm người (Task 4).
2. Bấm nhanh hai tháng công: dữ liệu tháng về muộn không được đè lên tháng đang chọn (Task 4).
3. Trang tự khóa trong lúc form đang mở hoặc đang lưu: form đóng ngay, không còn số lương trên màn hình (Task 4).
4. Tên khoản thưởng chỉ gồm khoảng trắng Unicode, hoặc bắt đầu bằng `=`: bị từ chối `400`, và ghi vào Excel dưới dạng chữ, không thành công thức (Task 2, 3).
5. Nhân viên có lương ở tháng sau nhưng chưa có ở tháng đang xuất: không được lấy ngược mức của tháng sau (Task 2).

## File Structure

| File | Vai trò |
|---|---|
| `db/migration/V62__attendance_pay.sql` (mới) | Bảng `employee_month_pay`, `employee_month_bonus` |
| `attendance/PayMonths.java` (mới) | Ngày chốt 10, đổi ngày ↔ tháng công. Không phụ thuộc Spring |
| `attendance/EmployeePayService.java`, `EmployeePayController.java` (mới) | Đọc, lưu lương và thưởng; dữ liệu lương cho Excel |
| `attendance/{AttendanceTotals,AttendanceReportService,TimesheetService}.java` | Một hàm tính phút chung |
| `attendance/{AttendanceWorkbook,AttendanceReportController}.java` | Cột tiền, công thức, header người thiếu lương giờ |
| `audit/AuditService.java` | Thêm tên trường được ghi nhật ký |
| `features/admin/attendance/pay-dialog.{ts,html,scss}` (mới) | Form Lương & thưởng |
| `features/admin/attendance/{attendance-api,pay-month,report}.*` | API, nhãn tháng công, nút mới, toast sau khi xuất |

Backend ở `code/backend/src/main/java/vn/memay/`; frontend ở `code/frontend/src/app/`.

### Task 1: Tính phút theo giờ:phút hiển thị

**Files:** Modify `attendance/AttendanceTotals.java`, `attendance/AttendanceReportService.java:59`, `attendance/TimesheetService.java:126`; Test create `attendance/AttendanceTotalsTest.java`, modify `attendance/TimesheetIntegrationTest.java`.

**Interfaces — Produces:** `static Long AttendanceTotals.minutes(OffsetDateTime startedAt, OffsetDateTime endedAt)`; `null` khi `endedAt` null.

- [ ] **Step 1: Viết test đỏ** trong `AttendanceTotalsTest`

```java
@Test void subtractsTheTimesAsShownWithoutSeconds() {
    assertThat(minutes("2026-12-30T11:36:50+07:00", "2026-12-30T18:36:10+07:00")).isEqualTo(420);
    assertThat(minutes("2026-12-30T11:36:10+07:00", "2026-12-30T18:36:50+07:00")).isEqualTo(420);
    assertThat(minutes("2026-12-30T23:59:59+07:00", "2026-12-31T00:00:00+07:00")).isEqualTo(1);
    assertThat(AttendanceTotals.minutes(OffsetDateTime.parse("2026-12-30T11:36:50+07:00"), null)).isNull();
}
```

Trong `TimesheetIntegrationTest` thêm `countsTheMinutesShownOnTheCardAndInExcel`: ca `2026-12-07T08:00:50`–`2026-12-07T09:00:10` (đặt `NOW` sau giờ ra), kiểm
`week.minutes` của thẻ = 60, `rows[0].minutes` của `/timesheet/week/2026-12-07` = 60, ô E2 của file `from=to=2026-12-07` = `60 / 1440.0`.

- [ ] **Step 2: Chạy** `-Dtest=AttendanceTotalsTest,TimesheetIntegrationTest`. Expected: lỗi biên dịch vì chưa có `minutes`.
- [ ] **Step 3: Viết `minutes`** bằng `ChronoUnit.MINUTES.between` trên hai mốc đã `truncatedTo(MINUTES)`, thay hai chỗ `Duration.between(start, end).toMinutes()`.
- [ ] **Step 4: Chạy** `-Dtest='vn.memay.attendance.*Test'`. Expected: PASS. Test cũ nào đang ghi số phút theo cách cũ thì sửa số và nêu trong log.
- [ ] **Step 5: Commit** `fix(attendance): count shift minutes from the times shown`

### Task 2: Bảng, API lương và thưởng

**Files:** Create `V62__attendance_pay.sql`, `attendance/PayMonths.java`, `attendance/EmployeePayService.java`, `attendance/EmployeePayController.java`; Modify `audit/AuditService.java` (`FIELDS`);
Test create `attendance/PayMonthsTest.java`, `attendance/EmployeePayIntegrationTest.java`.

**Interfaces — Produces:**

```java
final class PayMonths {
    static final int END_DAY = 10;
    static YearMonth of(LocalDate day);          // 10/12 → 2026-12; 11/12 → 2027-01
    static LocalDate from(YearMonth month);      // ngày 11 tháng trước
    static LocalDate to(YearMonth month);        // ngày 10
}
// EmployeePayService
record Bonus(@NotBlank @Size(max = 100) String label, @NotNull @Min(1) @Max(1_000_000_000) Long amountVnd) {}
/** rateFrom: tháng công (yyyy-MM) mà mức này được lấy lại; null khi là mức của chính tháng này hoặc chưa có mức. */
record Row(long employeeId, String code, String name, Long hourlyRateVnd, String rateFrom, List<Bonus> bonuses, long version) {}
record Month(String month, LocalDate from, LocalDate to, List<Row> rows) {}
record Save(@NotNull @Min(1) @Max(10_000_000) Long hourlyRateVnd, @NotNull @Size(max = 20) List<@NotNull @Valid Bonus> bonuses, long version) {}
Month get(YearMonth month);
Row save(YearMonth month, long employeeId, Save input, AdminUser actor);
Pay pay(LocalDate from, LocalDate to);
record BonusLine(YearMonth month, String label, long amountVnd) {}
/** rates: mọi mức tới tháng công chứa `to`; bonuses: chỉ tháng công nằm trọn trong khoảng; months: các tháng trọn đó. */
record Pay(Map<Long, NavigableMap<YearMonth, Long>> rates, Map<Long, List<BonusLine>> bonuses, List<YearMonth> months) {
    static final Pay NONE;                       // rỗng, cho test workbook
    Long rate(long employeeId, LocalDate day);   // floorEntry(PayMonths.of(day)), null khi chưa có
}
```

API: `GET /api/v1/admin/attendance/pay/{month}` → `Month`; `PUT /api/v1/admin/attendance/pay/{month}/employees/{id}` → `Row`.

**Schema:** `employee_month_pay(employee_id BIGINT → employee_profile, pay_month DATE CHECK ngày = 1, hourly_rate_vnd BIGINT CHECK 1..10000000, version BIGINT DEFAULT 1, updated_at, updated_by VARCHAR(254), PK(employee_id, pay_month))`;
`employee_month_bonus(employee_id, pay_month, position INT CHECK 0..19, label VARCHAR(100) CHECK không rỗng, amount_vnd BIGINT CHECK 1..1000000000, PK(employee_id, pay_month, position), FK(employee_id, pay_month) → employee_month_pay)`.

**Quy tắc:**
- `get` lấy danh sách từ `AttendanceReportService.report(PayMonths.from(month), PayMonths.to(month)).summary()`, nên trùng danh sách sheet Excel; tháng ngoài phạm vi trả `400 invalid_range` sẵn có. `save` kiểm cùng phạm vi.
- `version` 0 nghĩa là chưa từng lưu: insert `on conflict do nothing`. Khác 0: update có điều kiện `version`. Không khớp thì `AdminApiException.conflict(versionHiệnTại)`.
  Sau khi giữ được dòng cha, xóa hết khoản thưởng của tháng rồi chèn lại theo thứ tự gửi lên.
- `label` được `strip()` trước khi lưu; rỗng sau `strip()` thì `AdminApiException.field("bonuses", "Nhập tên khoản thưởng")`. Nhân viên không tồn tại: `404 not_found`; đã xóa mềm vẫn lưu được.
- Nhật ký: `audit.record(actor, "EMPLOYEE", id, "SAVE_PAY", before, after, version)`. Thêm `payMonth`, `hourlyRateVnd`, `bonuses` vào `FIELDS`. `AuditService` bỏ trường giống nhau
  ở hai bên, nên `payMonth` chỉ đặt trong `after`.

- [ ] **Step 1: Viết `PayMonthsTest`**: `of` cho 10/12, 11/12, 31/12/2026, 10/01/2027 ra `2026-12`, `2027-01`, `2027-01`, `2027-01`; `from`/`to` của `2027-01` là 11/12/2026 và 10/01/2027;
  `usesTheSameCutOffAsTheAdminPage` đọc `../frontend/src/app/features/admin/attendance/pay-month.ts` và kiểm có `PAY_MONTH_END_DAY = 10`.
- [ ] **Step 2: Viết `EmployeePayIntegrationTest`** theo khung của `TimesheetIntegrationTest` (đồng hồ cố định, `unlock()`). `@BeforeEach` và `@AfterEach` đều xóa `employee_month_bonus` rồi
  `employee_month_pay`, vì năm lớp test khác xóa `employee_profile` và sẽ vướng khóa ngoại. Các test:
  - `needsTheOwnerUnlock`: GET và PUT trả `423 owner_locked` trước khi mở khóa, và không ghi dòng nào.
  - `carriesTheRateForwardButNotTheBonuses`: lưu `2026-12` mức 25000 và hai khoản `Xăng xe`, `Chuyên cần` 100000. GET `2027-01`: `hourlyRateVnd` 25000, `rateFrom` `2026-12`, `bonuses` rỗng, `version` 0.
    GET `2026-11`: `hourlyRateVnd` null, `rateFrom` null.
  - `keepsAnOldMonthWhenALaterOneChanges`: lưu thêm `2027-01` mức 30000; `pay(...)` cho 10/12/2026 vẫn 25000, cho 11/12/2026 là 30000.
  - `refusesAnOldVersion`: hai lần PUT cùng `version` 0, lần sau `409 version_conflict`, `currentVersion` 1, dữ liệu lần đầu còn nguyên; PUT đúng `version` 1 với `bonuses` rỗng thì xóa hết thưởng.
  - `validatesInput`: mức 0, null, 10000001; tên `"\u3000"`; tiền 0; 21 khoản; tên 101 ký tự đều `400 validation_error`; nhân viên không có trả `404`.
  - `countsOnlyWholePayMonthsForBonuses`: `pay(01/12, 31/12)` không có thưởng, `months` rỗng; `pay(11/11/2026, 10/01/2027)` có thưởng cả hai tháng, `months` = `[2026-12, 2027-01]`.
  - `recordsWhatChanged`: `audit_event.after_data` có `payMonth`, `hourlyRateVnd`, `bonuses`; `target_type` là `EMPLOYEE`.
- [ ] **Step 3: Chạy** `-Dtest=PayMonthsTest,EmployeePayIntegrationTest`. Expected: lỗi biên dịch.
- [ ] **Step 4: Viết migration, `PayMonths`, service, controller, `FIELDS`** theo khối Interfaces, Schema và Quy tắc.
- [ ] **Step 5: Chạy lại** kèm `AuditServiceCacheTest`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(attendance): store hourly rate and bonuses per pay month`

### Task 3: Cột tiền trong Excel

**Files:** Modify `attendance/AttendanceWorkbook.java`, `attendance/AttendanceReportController.java`; Test modify `attendance/AttendanceWorkbookTest.java`, `attendance/TimesheetIntegrationTest.java`.

**Interfaces:**
- Consumes: `EmployeePayService.pay`, `Pay`, `BonusLine`, `PayMonths` (Task 2).
- Produces: `static byte[] AttendanceWorkbook.write(AttendanceReportService.Report report, EmployeePayService.Pay pay)`;
  header `X-Missing-Rate` của `/report.xlsx`: mã nhân viên cách nhau bằng dấu phẩy, ví dụ `EMP-002,EMP-005`; không có ai thiếu thì không gửi header.

**Quy tắc** (số dòng tính theo Excel, `n` là dòng cuối trước dòng Tổng, `t` là dòng Tổng):
- Cột A–I: `Thứ, Ngày, Giờ bắt đầu, Giờ kết thúc, Tổng giờ, Lý do sửa, Thành tiền, Thưởng, Lương giờ`.
- Ca đã kết thúc: `G{r}` = `ROUND(ROUND(E{r}*1440,0)*I{r}/60,0)`, `I{r}` = mức của ngày bắt đầu ca hoặc ô trống. Ca đang mở: có I, G trống. Ngày không có ca: G, H, I trống và tô xám.
- Dòng thưởng: A = tên, H = tiền; khi `pay.months().size() >= 2` thì tên kèm ` (dd/MM–dd/MM)` của tháng công, ví dụ `Xăng xe (11/11–10/12)`.
- Dòng Tổng: B giữ số ngày làm, `E{t}` = `SUM(E2:E{n})`, `G{t}` = `SUM(G2:G{n})`, `H{t}` = `SUM(H2:H{n})`. Dòng `Thực nhận`: `G{t+1}` = `G{t}+H{t}`. Cả hai in đậm.
- Tiền dùng định dạng `#,##0`. Trước khi ghi file: `book.getCreationHelper().createFormulaEvaluator().evaluateAll()`.
- Người thiếu lương giờ: có ít nhất một ca đã kết thúc mà `pay.rate(...)` null; giữ thứ tự của `report.summary()`.

- [ ] **Step 1: Sửa và thêm test ở `AttendanceWorkbookTest`.** Helper `rows()` dùng `DataFormatter` với `setUseCachedValuesForFormulaCells(true)`; các test cũ truyền `Pay.NONE` và cập nhật thêm ba cột, dòng Thực nhận. Test mới:
  - `paysEachShiftAndAddsBonuses`: đúng số liệu mục 4 của spec (An, 28/12 09:10–15:15 và 30/12 11:36–18:36, mức 25000, hai khoản 100000). Kỳ vọng hiển thị theo `Locale.ROOT`: Thành tiền `152,083` và `175,000`;
    dòng Tổng `13:05`, `327,083`, `200,000`; dòng Thực nhận `527,083`. Kiểm `getCellFormula()` của một ô G, ba ô Tổng và ô Thực nhận đúng công thức ở trên.
  - `recalculatesWhenTheRateIsEditedInTheFile`: đặt I của ca 30/12 thành 30000, `evaluateAll()`, Thực nhận = 562083.
  - `usesTheRateOfThePayMonthTheShiftStartsIn`: ca 10/12 mức 25000, ca 11/12 mức 30000 trong cùng file.
  - `leavesMoneyBlankForOpenShiftsAndZeroWithoutARate`: ca mở có I, ô G kiểu `BLANK`; ca xong không có mức thì I `BLANK`, G bằng 0, điền 25000 vào I rồi tính lại ra tiền.
  - `namesThePayMonthWhenSeveralAreWhole`, và `keepsABonusNameThatLooksLikeAFormulaAsText`: tên `=1+1` là ô `STRING`.
- [ ] **Step 2: Thêm vào `TimesheetIntegrationTest`** `excelNamesFinishedShiftsWithoutARate`: An có mức, Bình có ca xong không có mức, Châu không có ca. Header là mã của Bình; sau khi thêm mức cho Bình thì không còn header.
  Dọn hai bảng lương trong `@AfterEach` như Task 2. Test cũ `excelCoversInclusiveRangeWithoutNotes` đổi số dòng 32 → 33 và so tổng giờ bằng `isCloseTo(..., within(1e-9))`.
- [ ] **Step 3: Chạy** `-Dtest=AttendanceWorkbookTest,TimesheetIntegrationTest`. Expected: FAIL (chữ ký `write` và cột mới).
- [ ] **Step 4: Viết phần ghi Excel và controller**: controller gọi `reports.report(from, to)` trước (kiểm khoảng ngày), rồi `pays.pay(from, to)`.
- [ ] **Step 5: Chạy** `-Dtest='vn.memay.attendance.*Test'`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(attendance): pay, bonus and hourly rate columns in the Excel timesheet`

### Task 4: Form Lương & thưởng

**Files:** Create `features/admin/attendance/pay-dialog.{ts,html,scss,spec.ts}`; Modify `features/admin/attendance/{attendance-api,pay-month}.ts` và spec của chúng.

**Interfaces — Produces:**

```ts
// attendance-api.ts
export interface PayBonus { label: string; amountVnd: number }
export interface PayRow { employeeId: number; code: string; name: string; hourlyRateVnd: number | null; rateFrom: string | null; bonuses: PayBonus[]; version: number }
export interface PayMonthData { month: string; from: string; to: string; rows: PayRow[] }
payMonth(month: string): Promise<PayMonthData>;                                                          // GET /pay/{month}
savePay(month: string, employeeId: number, input: { hourlyRateVnd: number; bonuses: PayBonus[]; version: number }): Promise<PayRow>;
// pay-month.ts
export function payMonthRange(month: string): string;   // '2026-12' → '11/11 – 10/12'
// pay-dialog.ts, selector app-pay-dialog
open(today: string, employeeId: number | null): void;   // null: người đầu danh sách
dismiss(): void;                                        // trang bị khóa: đóng ngay, không hỏi, xóa dữ liệu khỏi form
readonly locked = output<string>();                     // 423, kèm câu cho ô PIN
```

**Hành vi:**
- Bố cục và nhãn theo mục 3 của spec. Lương giờ và tiền thưởng dùng `appVndInput`; tên khoản `maxlength="100"`; nút xóa khoản có `aria-label` `Xóa khoản <tên>`. Ẩn `+ Thêm khoản` khi đủ 20 khoản.
  Dùng lại `.preset-group`, `.export-head`, `.export-actions` bằng cách chuyển chúng từ `report.scss` sang `attendance.scss`; `pay-dialog.scss` chỉ chứa phần riêng. Dưới 640px mỗi khoản vẫn nằm gọn một hàng.
- Mức lấy lại hiện dòng `Lấy từ tháng công ` + `payMonthRange(rateFrom)`; ẩn khi chủ gõ số khác.
- "Đã sửa" là khác với dữ liệu vừa tải; mức điền sẵn không tính là đã sửa. Đổi tháng, đổi nhân viên, Hủy, ×, Escape khi đã sửa thì hỏi
  `discard('Lương và thưởng của <tên> chưa được lưu.')`. Sau câu trả lời, kiểm lại form còn mở. Không có gì để sửa thì vẫn lưu được, để chốt mức lấy lại cho tháng đó.
- Theo mẫu `ShiftEditDialog`: khóa ô nhập khi đang lưu, không đóng khi đang lưu, và mở lại nếu Chrome tự đóng ở lần Escape thứ hai trong lúc đang lưu hoặc đã sửa.
- Lưu xong: form ở lại để nhập người tiếp theo, toast `Đã lưu lương của <tên>, tháng công <khoảng>.`
- Thiếu dữ liệu (không gọi API, đưa con trỏ vào ô đầu tiên bị thiếu), toast đỏ: `Nhập lương giờ từ 1đ đến 10.000.000đ.`; `Nhập đủ tên và số tiền của từng khoản thưởng.`
  Dòng thưởng trống cả tên lẫn tiền thì bỏ qua khi lưu.
- `409 version_conflict`: tải lại tháng, toast đỏ `Lương của <tên> vừa được sửa ở nơi khác. Đã tải bản mới, kiểm tra rồi lưu lại.` Lỗi khác: toast đỏ `errorMessage(error)`, giữ nguyên số đang nhập.
- Tải lỗi: trong form hiện `Không tải được lương.` và nút `Thử lại`. `423` khi tải hoặc lưu: `dismiss()` rồi phát `locked`.
- **Toast nằm dưới `<dialog>` mở bằng `showModal()`** vì chỉ có `z-index: 50`. Đặt `<app-toast-host />` bên trong `<dialog>` khi form mở; bản ngoài nằm cùng vị trí và bị nền modal làm mờ.

- [ ] **Step 1: Viết test đỏ** ở `pay-dialog.spec.ts` (giả `AttendanceApi`, `Confirm`, `Toast`; `showModal`/`close` giả như `report.spec.ts`), ngày `2026-12-30`:
  - `opens on the pay month the Excel dialog would pick, for the open tab`: gọi `payMonth('2026-12')`, nhân viên 2 được chọn; `open(today, null)` chọn người đầu.
  - `prefills the earlier rate with its source and leaves bonuses empty`; chưa sửa mà đóng thì `Confirm.ask` không được gọi.
  - `saves the rate and the bonuses`: `savePay('2026-12', 1, { hourlyRateVnd: 25000, bonuses: [{ label: 'Xăng xe', amountVnd: 100000 }], version: 0 })`, bỏ dòng trống, lần lưu sau gửi `version` mới.
  - `names what is missing in a red toast and sends nothing`: thiếu lương; khoản có tên thiếu tiền; khoản có tiền thiếu tên.
  - `keeps the same person when the owner stays`: `Confirm.ask` trả `false`, `select.value` vẫn là người cũ và số đang nhập còn nguyên.
  - `ignores a slow answer of another pay month`: tháng đầu trả lời sau tháng thứ hai.
  - `closes at once when the page locks during a save`: `dismiss()` khi `savePay` chưa xong; dialog đóng, không toast, không mở lại, dữ liệu trong form rỗng.
  - `loads the newer version after a conflict`; `hands a lapsed unlock to the page`; `shows its messages above the dialog`: `dialog app-toast-host` tồn tại.
- [ ] **Step 2: Thêm test** `payMonthRange('2027-01')` = `11/12 – 10/01` và hai đường dẫn API mới (GET, PUT) vào spec sẵn có.
- [ ] **Step 3: Chạy** `npm test -- --include='**/attendance/*.spec.ts'`. Expected: FAIL vì chưa có `pay-dialog`.
- [ ] **Step 4: Viết component, API, `payMonthRange`.** Ô chọn nhân viên phải được gán lại giá trị trực tiếp khi chủ chọn `Ở lại`, vì signal không đổi nên Angular không vẽ lại.
- [ ] **Step 5: Chạy lại.** Expected: PASS.
- [ ] **Step 6: Commit** `feat(admin): form for hourly rate and monthly bonuses`

### Task 5: Gắn vào Bảng công, bỏ nút Khóa, nhắc người thiếu lương

**Files:** Modify `features/admin/attendance/report.{ts,html,scss,spec.ts}`, `features/admin/attendance/attendance-api.ts` và spec.

**Interfaces — Consumes:** `PayDialog` (Task 4), header `X-Missing-Rate` (Task 3), `AdminHttp.downloadResponse(path, params)` sẵn có.
**Produces:** `excel(from, to): Promise<{ file: Blob; missingRates: string[] }>`; `missingRates` là các mã, rỗng khi không có header.

- [ ] **Step 1: Sửa test đỏ:**
  - Hai nút góc phải là `['Xuất Excel', 'Lương & thưởng']`: nút mới đứng đúng chỗ nút `Khóa` cũ.
  - `opens the pay form for the open tab`: tab `1` truyền `employeeId` 1, tab `all` truyền `null`; `today` là ngày của máy chủ.
  - `takes the pay form away when the page locks`: `toLocked()` gọi `dismiss()`; sự kiện `locked` của form đưa trang về ô PIN kèm câu nhận được.
  - Test "locks with the Khóa button…" đổi thành khóa bằng `toLocked()`, giữ phần đóng hộp Xuất Excel và phần `423`. Xóa test `says so when the server did not take the lock` cùng phương thức `lock()`, vì không còn nút.
  - `names employees without a rate after the export`: `missingRates: ['EMP-002', 'EMP-009']` với danh sách tuần có EMP-002 → `toast.error('Chưa nhập lương giờ: Trần Bình (đã xóa), EMP-009')`; file vẫn tải và hộp vẫn đóng. Rỗng thì không có toast.
  - Spec API: header có, header không có, và lỗi dạng Blob vẫn đọc được `error`.
- [ ] **Step 2: Chạy** `npm test -- --include='**/attendance/*.spec.ts'`. Expected: FAIL.
- [ ] **Step 3: Viết code** theo các test trên. Giữ nguyên tự khóa 5 phút, `pagehide` và khóa khi rời trang.
- [ ] **Step 4: Chạy lại**, rồi `npm test`, `npm run build`, `npm run build:workers`. Expected: PASS, không thêm cảnh báo dung lượng SCSS mới.
- [ ] **Step 5: Commit** `feat(admin): pay form in place of the lock button, reminder for missing rates`

### Task 6: Kiểm thật và tài liệu

**Files:** Modify `docs/product/ATTENDANCE.md`, `docs/context/DATA.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`, `docs/specs/ATTENDANCE_PAY.md` (trạng thái).

- [ ] **Step 1: Backend đủ bộ** `bash code/backend/run-local.sh -B -ntp verify`. Expected: 0 lỗi.
- [ ] **Step 2: Chạy migration trên bản sao tạm của `me_may_dev`** (61 → 62), không đụng bản gốc. Chạy backend và frontend của worktree với bản sao đó.
- [ ] **Step 3: Kiểm trình duyệt** 1440px và 375px theo 9 tiêu chí ở mục 7 của spec, thêm: toast hiện rõ trên form, hỏi khi bỏ thay đổi, tab Tất cả.
- [ ] **Step 4: Mở file bằng Microsoft Excel** (đã cài trên máy): số khớp bảng mẫu; sửa một ô Lương giờ thì Thành tiền, Tổng, Thực nhận đổi. Mở cùng file bằng Quick Look (không tính lại công thức): vẫn thấy đủ số.
- [ ] **Step 5: Cập nhật tài liệu.** `ATTENDANCE.md`: bỏ "Tính lương" khỏi mục 1 và 10, thêm hai bảng (mục 7), form, cột Excel và bỏ nút Khóa (mục 8), cách tính phút (mục 11, 12), rollout V62 (mục 12); giữ dưới 400 dòng.
  `DATA.md` thêm V62. Rollout: **deploy backend trước frontend**, nhập lương giờ cho tháng công cũ nhất cần xuất trước vì mức chỉ lấy tới các tháng sau.
- [ ] **Step 6: Dọn** bản sao database, tắt các tiến trình đã bật. **Commit** `docs(attendance): hourly pay contract, data and rollout`. Chờ owner đồng ý mới gộp và push `dev`.
