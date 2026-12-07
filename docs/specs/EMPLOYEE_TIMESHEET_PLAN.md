# ATTENDANCE-02 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tối ưu Hồ sơ nhân viên, Chấm công, Lịch, Bảng công theo spec đã duyệt; thêm PIN chủ, sửa ca, ghi chú tháng, Excel theo tháng công, thông báo nổi.

**Architecture:** Backend Spring JDBC trong package `vn.memay.attendance`, trạng thái mở khóa lưu trong `HttpSession` OWNER như `Grant` hiện có. Frontend Angular standalone trong `features/admin/attendance/`, thêm component thẻ tuần dùng chung và service thông báo ở `shared/toast/`.

**Tech Stack:** Java 21, Spring Boot, Flyway, PostgreSQL, Apache POI (đã có); Angular, Vitest/Jasmine theo `npm test` hiện có.

**Spec:** [EMPLOYEE_TIMESHEET.md](EMPLOYEE_TIMESHEET.md) — đọc spec trước mỗi task; plan chỉ ghi quyết định.

## Global Constraints

- Branch `dev` (hoặc `claude/attendance-02` từ `dev`); không push `main`. Commit không có trailer Co-Authored-By.
- Migration duy nhất: `V47__attendance_owner_pin_month_notes.sql`.
- Mọi API dưới `/api/v1/admin/attendance`, yêu cầu OWNER + CSRF như hiện tại.
- PIN: 6 chữ số `[0-9]{6}`, BCrypt qua `PasswordEncoder` bean; 5 lần sai → khóa 5 phút, lỗi `429 pin_locked`, sai `422 incorrect_pin`.
- Ô PIN: không bao giờ `type="password"`; dùng `type="text" inputmode="numeric" autocomplete="off" class="pin-input"`.
- Hạn trượt 5 phút cho `Grant` (chấm công) và `ownerUnlock` (Bảng công). Phiên admin `server.servlet.session.timeout: 60m`.
- Tháng công: ngày 11 tháng trước → hết ngày 10; hằng số `PAY_MONTH_END_DAY = 10`.
- Ghi chú tháng mới ≤2000 ký tự; lý do sửa ca ≤500 ký tự, bắt buộc.
- "Ngày làm" = ngày có ≥1 ca đã kết thúc; tổng giờ chỉ cộng ca đã kết thúc; ca gán theo ngày bắt đầu giờ VN.
- Markdown dự án ≤400 dòng; backend test chạy trên `me_may_test` qua `bash code/backend/run-local.sh -B -ntp verify` (từ root).

## Review Focus

1. Tuần/tháng qua năm (29/12–04/01; tháng công 11/12–10/01) — thẻ tuần hai dòng tổng tháng, nút tháng công đúng. Test ở Task 4 và Task 10.
2. Ca qua nửa đêm khi sửa ca: giờ ra ngày hôm sau hợp lệ, gán theo ngày bắt đầu. Test ở Task 4.
3. Hai tab trình duyệt: khóa ở tab này phải làm tab kia nhận `423`. Test ở Task 2.
4. Sửa ca trong lúc nhân viên đang mở trang Chấm công → lần chấm tiếp trả `shift_changed`. Test ở Task 4.
5. Nhân viên đã xóa có ca trong tuần vẫn hiện tab/tên "(đã xóa)"; chủ chưa đặt PIN mà gọi API Bảng công → `423 owner_pin_missing`. Test ở Task 2 và Task 4.

---

### Task 1: V47 + ghi chú tháng (backend)

**Files:**
- Create: `code/backend/src/main/resources/db/migration/V47__attendance_owner_pin_month_notes.sql`
- Create: `code/backend/src/main/java/vn/memay/attendance/MonthNoteService.java`
- Modify: `EmployeeScheduleController.java` (thêm 2 endpoint)
- Test: `code/backend/src/test/java/vn/memay/attendance/MonthNoteIntegrationTest.java`, `AttendanceV47MigrationTest.java`

**Interfaces:**
- Produces: bảng `owner_pin_credential(admin_user_id bigint PK FK admin_user, pin_hash varchar(100) null, failures int not null default 0, blocked_until timestamptz, password_failures int not null default 0, password_blocked_until timestamptz, revision bigint not null default 0, updated_at timestamptz not null default now())`; bảng `attendance_month_note(month date PK check (extract(day from month)=1), note_text text not null, version bigint not null default 1, updated_at timestamptz not null default now(), updated_by varchar(254))`.
- Produces: `MonthNoteService.Note(String month /*yyyy-MM*/, String text, long version)`; `Note get(YearMonth)`; `Note save(YearMonth, Save input, String actorEmail)` với `record Save(@NotNull @Size(max=2000) String text, long version)`. Version 0 = chưa có. Sai version → `409 stale_note`. Text rỗng sau strip → xóa dòng, trả version 0.
- Produces: `GET/PUT /api/v1/admin/attendance/month-notes/{month}` (`month` dạng `2026-12`).

- [ ] **Step 1: Migration test** `AttendanceV47MigrationTest` dùng Flyway `target=46`, chèn: report_note MONTH 2026-11-01 "A"; WEEK 2026-11-02 "B"; period_note (employee "Tao", WEEK 2026-11-09) "C"; rồi migrate tiếp. Assert note 2026-11-01 = `"A\n\nTuần 02/11–08/11: B\n\nTao · Tuần 09/11–15/11: C"` (thứ tự: MONTH, rồi tuần theo ngày, rồi theo nhân viên theo ngày rồi mã). Nếu project chưa có mẫu Flyway target trong test, theo mẫu `FlashSaleMigrationTest`.
- [ ] **Step 2: Chạy, xác nhận FAIL** (bảng chưa có).
- [ ] **Step 3: Viết V47** (hai bảng + INSERT…SELECT ghép bằng `string_agg(... order by ...)`, `to_char(d,'DD/MM')`). Không xóa bảng cũ.
- [ ] **Step 4: Test API** `MonthNoteIntegrationTest`: GET tháng trống → `{month:"2026-12",text:"",version:0}`; PUT version 0 → version 1; PUT version cũ → 409 `stale_note`; 2001 ký tự → 400; PUT rỗng → GET trả version 0; STAFF → 403.
- [ ] **Step 5: Implement service + endpoint, chạy verify → PASS.**
- [ ] **Step 6: Commit** `feat(attendance): V47 owner pin table and monthly notes`.

### Task 2: PIN chủ, mở khóa, phiên 60 phút (backend)

**Files:**
- Create: `attendance/OwnerPinService.java`, `attendance/OwnerPinController.java`
- Modify: `code/backend/src/main/resources/application.yml:31` (`30m` → `60m`)
- Test: `attendance/OwnerPinIntegrationTest.java`

**Interfaces:**
- Produces (Java): `OwnerPinService.Status(boolean set, boolean unlocked)`; `Status status(AdminUser, HttpSession)`; `void set(AdminUser, SetPin, HttpSession)` với `record SetPin(@NotBlank String password, @Pattern(regexp="[0-9]{6}") String pin)`; `void unlock(AdminUser, String pin, HttpSession)`; `void lock(HttpSession)`; `void requireUnlocked(AdminUser, HttpSession)` (ném `423 owner_locked`, hoặc `423 owner_pin_missing` khi chưa đặt; gia hạn 5 phút khi hợp lệ); `void checkPin(AdminUser, String pin)` (kiểm PIN chủ cho thao tác lẻ, cùng bộ đếm, không mở khóa).
- Session attribute `OwnerPinService.UNLOCK = record Unlock(long adminUserId, long revision, OffsetDateTime expiresAt)`.
- Produces (HTTP): `GET /owner-pin` → `{set, unlocked}`; `PUT /owner-pin` `{password,pin}` → 204 (sai mật khẩu `422 incorrect_password`, 5 lần → `429 password_locked`); `POST /owner-pin/unlock` `{pin}` → 204; `POST /owner-pin/lock` → 204, chấp nhận `application/x-www-form-urlencoded` với tham số `_csrf` (cho `sendBeacon`).
- Đặt PIN tăng `revision`, reset `failures/blocked_until`, ghi `audit_event` (`OWNER_PIN`/`SET`, không ghi PIN).

- [ ] **Step 1: Test** `OwnerPinIntegrationTest` (clock cố định như `AttendanceIntegrationTest`): `missingPinReportsNotSet`; `setRequiresAccountPassword` (sai → 422, 5 lần → 429 `password_locked`); `unlockExpiresAfterFiveIdleMinutesAndSlides` (unlock, +4ph gọi `requireUnlocked` qua một endpoint bảo vệ → 200, +4ph nữa → 200, +5ph01 → 423); `lockFromOtherClientSharingCookieRelocks` (hai `HttpClient` cùng cookie: A lock, B → 423); `changingPinInvalidatesUnlock`; `wrongPinFiveTimesLocks`; `beaconLockAcceptsFormCsrf`. Endpoint bảo vệ dùng tạm để test: `GET /timesheet/week/{monday}` từ Task 4 — vì Task 4 làm sau, thêm `GET /owner-pin/check` trả 204 qua `requireUnlocked` và giữ lại cho frontend.
- [ ] **Step 2: Chạy → FAIL. Step 3: Implement. Step 4: verify → PASS.**
- [ ] **Step 5: Test cấu hình** trong `SecurityConfigurationTest` hoặc test mới: `server.servlet.session.timeout` = 60 phút. Sửa `application.yml`; tìm và sửa mọi chỗ ghi "30 phút" cho phiên admin trong `docs/runbooks/LOCAL.md` và frontend.
- [ ] **Step 6: Commit** `feat(attendance): owner PIN with sliding unlock; 60-minute admin session`.

### Task 3: Bảo vệ thao tác hồ sơ + trạng thái ca (backend)

**Files:**
- Modify: `EmployeeService.java`, `EmployeeScheduleController.java`
- Test: `attendance/EmployeeProtectionIntegrationTest.java`; sửa test cũ gọi edit/delete/reset trong `AttendanceIntegrationTest` cho payload mới.

**Interfaces:**
- Consumes: `OwnerPinService.checkPin(AdminUser, String)`.
- `EmployeeService.Edit` thêm `@NotNull @Pattern([0-9]{6}) String ownerPin`.
- `DELETE /employees/{id}` nhận body `{ "ownerPin": "…" }` (`record Delete(@Pattern… String ownerPin)`).
- `EmployeeService.Pin` → `record Pin(@Pattern String pin, String oldPin, String ownerPin)`; đúng một trong `oldPin`/`ownerPin` khác null, không thì `400 pin_proof_required`. `oldPin` kiểm bằng hash + bộ đếm của nhân viên đó.
- `Employee` thêm `OffsetDateTime openShiftStartedAt` (null nếu không có ca mở; một truy vấn cho cả danh sách).

- [ ] **Step 1: Test**: edit/delete không PIN chủ → 400; sai → 422; đúng → như cũ; reset với oldPin đúng/sai, với ownerPin, thiếu cả hai → 400; list trả `openShiftStartedAt` cho người đang trong ca.
- [ ] **Step 2: FAIL → Step 3: Implement → Step 4: verify PASS.**
- [ ] **Step 5: Commit** `feat(attendance): owner PIN for profile edits; old PIN for reset; open shift status`.

### Task 4: Thẻ tuần, tổng hợp tuần, sửa ca, Excel theo khoảng (backend)

**Files:**
- Create: `attendance/TimesheetService.java`, `attendance/TimesheetController.java`, `attendance/ShiftEditService.java`
- Modify: `AttendanceReportService.java` (thay `report(period,date,employeeId,filter)` bằng `report(LocalDate from, LocalDate toInclusive)`; bỏ note/filter/period), `AttendanceReportController.java` (chỉ còn `report.xlsx`), `AttendanceWorkbook.java` (bỏ ghi chú)
- Delete: endpoint `GET /report`, `PUT /report/note`
- Test: `attendance/TimesheetIntegrationTest.java`, `ShiftEditIntegrationTest.java`, cập nhật `AttendanceWorkbookTest`, xóa/sửa test note cũ.

**Interfaces:**
- `record ShiftView(long id, OffsetDateTime startedAt, OffsetDateTime endedAt, Long minutes, Status status, Boolean outOfSchedule, boolean edited, LastEdit lastEdit, Long version)`; `record LastEdit(String reason, String actorEmail, OffsetDateTime recordedAt)`.
- `record DayView(LocalDate date, boolean registered, List<ShiftView> shifts)`; `record Totals(int days, long minutes, long reviewCount)`; `record MonthTotal(String month, int days, long minutes)`.
- `record WeekCard(long employeeId, String code, String name, LocalDate monday, LocalDate today, List<DayView> days, Totals week, List<MonthTotal> months)` — `months` có 1 hoặc 2 phần tử theo tháng dương lịch mà tuần chạm.
- `TimesheetService.ownerCard(long employeeId, LocalDate monday)`; `employeeCard(...)` = ownerCard với `outOfSchedule/lastEdit/version` null.
- `record WeekSummary(LocalDate monday, LocalDate today, List<Row> rows)`; `record Row(long employeeId, String code, String name, int registeredDays, int workedDays, long minutes, long reviewCount)`; danh sách theo quy tắc nhân viên hiện có (đang hoạt động + ngừng/xóa có lịch/ca), tên đã xóa kèm " (đã xóa)", sắp theo mã.
- HTTP (đều `requireUnlocked`): `GET /timesheet/week/{monday}` → `WeekSummary`; `GET /timesheet/week/{monday}/employees/{id}` → `WeekCard`; `PUT /shifts/{id}` `{startedAt, endedAt|null, reason, version}` → `ShiftView`; `GET /report.xlsx?from=&to=`. `{monday}` không phải thứ Hai → 400.
- Sửa ca: lỗi `400 invalid_shift_time` (ra ≤ vào, tương lai), `409 shift_overlap`, `409 stale_shift`, `400 cannot_reopen` (ca đã đóng mà endedAt null), `400 reason_required`; ghi `attendance_audit_log`, tăng `version`.
- Excel: `from>to` hoặc >366 ngày → `400 invalid_range`; filename `bang-cong_DD-MM-YYYY_DD-MM-YYYY.xlsx`.

- [ ] **Step 1: Test thẻ tuần**: tuần 30/11–06/12 trả `months` = [`2026-11`, `2026-12`]; ca mở không cộng giờ/ngày; ca qua nửa đêm thuộc ngày bắt đầu; employeeCard không có `lastEdit`; nhân viên đã xóa có ca hiện "(đã xóa)"; chưa mở khóa → 423.
- [ ] **Step 2: Test sửa ca**: đóng ca mở; sửa giờ ca đã đóng; chồng ca → 409; endedAt trong tương lai → 400; ra ngày hôm sau 01:00 → OK, vẫn thuộc ngày bắt đầu; version cũ → 409; thiếu lý do → 400; sau sửa, punch bằng grant cũ → `shift_changed`; audit có giờ cũ/mới và email.
- [ ] **Step 3: Test Excel**: khoảng 11/11–10/12 gồm ca 11/11 00:10 và 10/12 19:00, loại 11/12; 367 ngày → 400; không còn chữ "Ghi chú" trong workbook.
- [ ] **Step 4: FAIL → implement → verify PASS** (cả test cũ đã sửa).
- [ ] **Step 5: Commit** `feat(attendance): weekly timesheet, shift edit with audit, Excel by range`.

### Task 5: Chấm công không giới hạn 30 giây (backend)

**Files:**
- Modify: `AttendanceService.java`, `AttendanceController.java`
- Test: `attendance/PunchSessionIntegrationTest.java`; sửa `pinVerificationExpiresAndWrongAttemptsAreLimited`.

**Interfaces:**
- `Grant.expiresAt` = now+5ph, gia hạn mỗi lần gọi bằng token hợp lệ (controller ghi lại Grant mới vào session).
- `POST /punch/exit` → 204, xóa `GRANT`; chấp nhận form `_csrf` (beacon).
- `POST /punch/timesheet` `{token, monday}` → `Timesheet.WeekCard` bản nhân viên (dùng `TimesheetService.employeeCard(long employeeId, LocalDate monday)` của Task 4).
- `Verified` giữ nguyên các trường hiện có (`monday`, `days` vẫn trả; frontend mới không dùng).

- [ ] **Step 1: Test**: verify → 4ph59 punch OK; verify → +5ph01 → `punch_expired`; timesheet gọi ở phút 4 gia hạn thêm 5ph; exit → punch trả `punch_expired`; token của nhân viên A không đọc được thẻ của B.
- [ ] **Step 2–4: FAIL → implement → PASS. Step 5: Commit** `feat(attendance): sliding 5-minute punch grant, exit and own timesheet`.

### Task 6: Thông báo nổi dùng chung (frontend)

**Files:**
- Create: `code/frontend/src/app/shared/toast/toast.ts` (`Toast` service + `ToastHost` component), `toast.spec.ts`
- Modify: `layouts/admin-layout/admin-layout.html|ts` (gắn `<app-toast-host>`), và các trang: employees, schedule, report, customer-list, customer-detail, order-detail, flash-sale, hero-banner-editor, home-featured, trash-page, book-import, book-editor (và order-list/book-list/collection-list nếu đang hiện thông báo thành công inline).

**Interfaces:**
- `Toast.show(text: string): void`; `Toast.message: Signal<string | null>`; tự ẩn 5000 ms, gọi lại thay thông báo cũ; `dismiss()`.
- Host: `role="status"`, nút × `aria-label="Đóng thông báo"`, không animation khi `prefers-reduced-motion: reduce`.

- [ ] **Step 1: Test** `toast.spec.ts`: show → hiện; 5000 ms (fake timers) → ẩn; show lần 2 thay text và reset timer; × ẩn ngay.
- [ ] **Step 2: FAIL → implement → PASS.**
- [ ] **Step 3: Thay từng trang**: chỉ thông báo **thành công** chuyển sang `toast.show`; lỗi, "Đang tải…", "Có thay đổi chưa lưu" giữ nguyên. Cập nhật spec test của trang đang assert text inline.
- [ ] **Step 4: `npm test` + `npm run build` PASS. Step 5: Commit** `feat(admin): shared success toast`.

### Task 7: Hồ sơ nhân viên + ô PIN (frontend)

**Files:**
- Modify: `features/admin/attendance/employees.html|ts|spec.ts`, `attendance-api.ts`, `attendance.scss`, `app.routes.ts` (xóa route `nhan-vien/:employeeId/lich`)
- Create: `features/admin/attendance/owner-pin.ts|html|spec.ts` (mục PIN chủ tiệm)

**Interfaces:**
- `AttendanceApi`: `ownerPin(): Promise<{set:boolean;unlocked:boolean}>`, `setOwnerPin(password, pin)`, `unlockOwner(pin)`, `lockOwner()`, `lockOwnerBeacon()` (dùng `navigator.sendBeacon` với `URLSearchParams({_csrf})`), `edit(id, input & {ownerPin})`, `remove(id, ownerPin)`, `reset(id, pin, proof: {oldPin?: string; ownerPin?: string})`.
- `Employee.openShiftStartedAt: string | null`.
- CSS `.pin-input { -webkit-text-security: disc; }`.

- [ ] **Step 1: Test** `employees.spec.ts`: bấm tên nhân viên đang hoạt động điều hướng `/admin/nhan-vien/:id/cham-cong`; nhân viên ngừng hoạt động mở Thông tin hồ sơ; menu ⋯ chỉ có "Thông tin hồ sơ", "Xóa hồ sơ"; hiện "Đang làm từ 08:35" và "Cần kiểm tra · từ 08:35"; form sửa/xóa gửi `ownerPin`; đặt lại PIN có link "Quên PIN cũ? Dùng PIN chủ"; **không có `input[type=password]` nào trừ ô mật khẩu tài khoản**.
- [ ] **Step 2: Test** `owner-pin.spec.ts`: trạng thái "Chưa đặt"/"Đã đặt"; form mật khẩu tài khoản (`type=password`, `autocomplete="current-password"`) + PIN mới + nhập lại (không khớp → lỗi tại chỗ); thành công → toast.
- [ ] **Step 3: FAIL → implement → PASS; `npm run build`. Step 4: Commit** `feat(attendance): profile list actions, owner PIN section, non-password PIN fields`.

### Task 8: Thẻ tuần + trang Chấm công (frontend)

**Files:**
- Create: `features/admin/attendance/week-card.ts|html|spec.ts`, `features/admin/attendance/idle-timer.ts|spec.ts`
- Modify: `punch.ts|html|spec.ts`, `attendance-display.ts` (bỏ `monthGrid` nếu không còn dùng), `attendance-api.ts`

**Interfaces:**
- `WeekCard` component inputs: `card: WeekCard`, `editable: boolean`; output `edit: ShiftView`; hiện ✎ khi `edited`, tooltip lý do chỉ khi `lastEdit` có.
- `IdleTimer(ms: number, onIdle: () => void)`: `start()`, `touch()`, `stop()`; lắng nghe `pointerdown`, `keydown` trên `document`.
- `AttendanceApi.timesheet(token, monday)`, `exitPunch()`, `exitPunchBeacon()`.

- [ ] **Step 1: Test** `week-card.spec.ts`: ngày có 2 ca → 2 dòng; ngày đăng ký không ca → "(không có ca)"; tổng tuần "4 ngày · 31:20 giờ · 1 ca cần kiểm tra"; tuần vắt tháng hiện 2 dòng tháng; `editable=false` không có nút Sửa.
- [ ] **Step 2: Test** `idle-timer.spec.ts` (fake timers): 299 s không gọi; touch reset; 300 s gọi.
- [ ] **Step 3: Test** `punch.spec.ts`: ô PIN `type=text`, class `pin-input`; sau verify hiện thẻ tuần (gọi `timesheet(token, monday)`), ‹ › đổi tuần; không còn lưới tháng; idle 5 phút → về ô PIN + gọi `exitPunch`; chấm công xong → điều hướng về danh sách và `toast.show("Đã ghi nhận bắt đầu ca lúc HH:mm:ss.")`; rời trang gọi `exitPunchBeacon`.
- [ ] **Step 4: FAIL → implement → PASS. Step 5: Commit** `feat(attendance): weekly card on punch page, 5-minute idle exit`.

### Task 9: Ghi chú tháng trên Lịch làm việc (frontend)

**Files:** Modify `schedule.ts|html|spec.ts`, `attendance-api.ts`.

**Interfaces:** `AttendanceApi.monthNote(month: string)`, `saveMonthNote(month, text, version)`; bỏ nhánh `employeeId`.

- [ ] **Step 1: Test**: tuần 07/12–13/12 hiện một ô "Ghi chú tháng 12/2026"; tuần 29/12–04/01 hiện hai ô T12/2026 và T1/2027; tuần đã qua vẫn sửa được ghi chú; nút "Lưu ghi chú" độc lập với "Lưu lịch"; 409 hiện lỗi tại chỗ; maxlength 2000.
- [ ] **Step 2: FAIL → implement → PASS. Step 3: Commit** `feat(attendance): monthly notes on schedule page`.

### Task 10: Bảng công mới (frontend)

**Files:**
- Modify (viết lại): `report.ts|html|spec.ts`; Create `features/admin/attendance/pay-month.ts|spec.ts`, `shift-edit-dialog.ts|html|spec.ts`

**Interfaces:**
- `payMonths(today: string): { key: 'this'|'last'|'prior'; label: string; from: string; to: string }[]` và `defaultPayMonth(today): 'this'|'last'` (ngày 1–10 → `this`, 11–31 → `last`). Label dạng `Tháng này · 11/11 – 10/12`.
- Query params: `?week=YYYY-MM-DD&tab=all|<employeeId>`.
- Tabs dùng class/markup như `order-tabs` của Đơn hàng.

- [ ] **Step 1: Test** `pay-month.spec.ts`: 10/12/2026 → this 11/11–10/12, last 11/10–10/11, prior 11/09–10/10, default `this`; 15/12 → this 11/12–10/01/2027, default `last`; 01/01/2027 → this 11/12–10/01; 31/01 → this 11/01–10/02.
- [ ] **Step 2: Test** `report.spec.ts`: khi `ownerPin().set=false` hiện "Chưa có PIN chủ tiệm. Đặt PIN tại Hồ sơ nhân viên." + link; khi khóa, vùng bảng chỉ có ô PIN chủ; unlock → tab Tất cả với cột Mã, Nhân viên, Ngày đăng ký, Ngày làm, Tổng giờ, Ca cần kiểm tra; bấm dòng → `tab=<id>` và thẻ tuần editable; không có số đếm trên tab; nút Khóa gọi `lockOwner`; API trả 423 → quay về ô PIN; idle 5 phút → khóa; rời trang → `lockOwnerBeacon`; khu Xuất Excel chỉ ở tab Tất cả với 3 nút tháng công + từ/đến.
- [ ] **Step 3: Test** `shift-edit-dialog.spec.ts`: lý do trống không cho lưu; ca đã đóng không cho xóa giờ ra; gửi `version`; lỗi 409 hiện tại chỗ.
- [ ] **Step 4: FAIL → implement → `npm test`, `npm run build` PASS. Step 5: Commit** `feat(attendance): owner-locked weekly timesheet with tabs and pay-month export`.

### Task 11: Tài liệu, kiểm thực tế, dọn spec

**Files:** `docs/product/ATTENDANCE.md`, `docs/context/DATA.md` (bảng mới), `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`; xóa `docs/specs/EMPLOYEE_TIMESHEET.md` và file plan này.

- [ ] **Step 1:** Gộp quyết định spec vào `ATTENDANCE.md` (thay mục 3, 4.1, 5, 6, 8, 9, 11, 12), giữ ≤400 dòng; thêm mục rollout V47 (backup trước, backend rồi frontend, chủ đặt PIN chủ ngay).
- [ ] **Step 2:** Chạy `bash code/backend/run-local.sh -B -ntp verify` (root) và `npm test && npm run build` (`code/frontend`); ghi số test.
- [ ] **Step 3:** Kiểm trình duyệt thật local (1280px+): không hộp Save password khi nhập PIN; chấm công, thẻ tuần, idle 5 phút; Bảng công khóa/mở/sửa ca/xuất Excel; ghi chú tháng tuần vắt tháng; toast ở ít nhất 3 trang khác nhau. Ghi bằng chứng vào DEV_LOG.
- [ ] **Step 4:** Gỡ đăng ký spec/plan khỏi `docs/README.md`, xóa hai file; cập nhật PROGRESS. **Commit** `docs(attendance): fold ATTENDANCE-02 into product docs`.
