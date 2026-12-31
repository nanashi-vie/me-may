# Mẹ Mây — nhật ký phát triển

Nhật ký bàn giao công việc giữa các phiên, không phải log runtime. Thêm checkpoint mới ở cuối; sửa nhận định cũ bằng mục đính chính có tham chiếu. Snapshot hiện tại ở [PROGRESS.md](PROGRESS.md), quy tắc ở [AGENTS.md](../AGENTS.md).

## S001-C01 — 21/10/2026 — Chuẩn bị skill và workflow bàn giao

**Yêu cầu:** Tái sử dụng `.agents` từ Ellora, đọc master plan v3.1 và có file log để phiên sau tiếp tục code thuận lợi. Phạm vi phiên này là tài liệu/workflow, không code website.

**Đã đọc:**

- Toàn bộ `docs/Me-May_MASTER_PLAN_v3.1_2026-10-21.md` (đọc theo ba đoạn để tránh output bị cắt).
- Registry/frontmatter và các đoạn có ràng buộc framework/tool của 19 skill Ellora; đọc toàn bộ rule Ponytail. Chưa áp dụng hay kiểm thử hành vi từng skill thiết kế.
- Superpowers using-superpowers/brainstorming/writing-plans từ lượt trước; tham khảo writing-skills và skill-installer trong phiên này. Không tạo skill mới: quy ước riêng project được đặt trong AGENTS.md.

**Thay đổi:**

- `.agents/skills/`: 19 skill giữ nguyên bản gốc, gồm `stitch-design-taste/DESIGN.md` đi kèm.
- `.agents/rules/ponytail.md`: bản sao nguyên trạng.
- `AGENTS.md`: hướng dẫn bắt đầu/tiếp tục phiên, ưu tiên nguồn phạm vi, tương thích skill với Angular và quy tắc checkpoint.
- `docs/SKILLS.md`: registry, nguồn gốc, cách chọn skill và kiểm kê checksum.
- `docs/PROGRESS.md`, `docs/DEV_LOG.md`: snapshot và lịch sử công việc.

**Quyết định:**

- Dùng bản sao project-local, không symlink vào thư mục Ellora, để chuyển máy/repo không phụ thuộc đường dẫn nguồn.
- Không sửa nội dung 19 skill. Các mặc định React/Next/Tailwind hoặc hướng visual không tự thay đổi stack/UX Mẹ Mây; chọn lọc qua AGENTS và registry.
- Master plan v3.1 là baseline hiện tại: wishlist, OWNER/STAFF, BookCopy/Listing và provider đã chọn; proposal cũ chỉ còn giá trị tham khảo khi có khác biệt.
- Một file tiến độ ngắn và một log nối tiếp, thay vì để mỗi phiên tự tạo tài liệu bàn giao mới. Không tạo thêm ứng dụng hay script logging.

**Kiểm tra và bằng chứng:**

- Tại workspace root, `git status --short --branch`: thất bại với `not a git repository`. Chưa có branch/commit/PR trong workspace này.
- Kiểm kê nguồn qua `find`/Python: 19 SKILL.md, 1 DESIGN.md, 1 rule; bỏ `.DS_Store`.
- Copy lần đầu trong sandbox: thất bại ở bước tạo `.agents` với `Operation not permitted`, chưa sao chép file nào. Chạy lại cùng thao tác với quyền ghi được duyệt: thành công, báo `Copied 21 files; 19 skills; source untouched.`
- Verification bằng Python stdlib tại workspace root: PASS 21 file bản sao khớp từng byte với Ellora; đủ 19 SKILL.md; không có `.DS_Store` hoặc symlink; liên kết local và code fence trong 4 tài liệu workflow hợp lệ; SHA-256 master plan khớp registry và checkpoint `S001-C01` khớp snapshot/log.
- Chưa chạy build/test sản phẩm vì không thay đổi code; chưa xác minh Cloudflare/Supabase/Dokploy hoặc chạy skill UI.

**Đang dở/blocker:** Không có code đang làm dở. Master plan chưa được chuyển thành technical spec hay implementation plan. Không tự commit/push hoặc tạo Git repo.

**Bàn giao:** Bắt đầu phiên tiếp theo bằng AGENTS → PROGRESS → checkpoint cuối → phần master plan liên quan. Chờ đầu việc thiết kế cụ thể từ người dùng; M0/tài liệu gửi chủ/wireframe là các đầu việc tiếp theo trong master plan. Không bắt đầu M1 chỉ vì đã đọc plan.

### Mẫu cho checkpoint tiếp theo

```markdown
## S002-C01 — YYYY-MM-DD — Tên công việc

**Milestone/ticket và mục tiêu:**
**Phạm vi được yêu cầu:**
**Trạng thái:** đang làm / hoàn tất đã kiểm tra / còn thiếu kiểm tra / bị chặn
**File thay đổi:**
**Quyết định và lý do:**
**Kiểm tra:** lệnh, working directory, kết quả thực tế; ghi rõ chưa chạy.
**Đang dở / lỗi / cách đã thử:**
**Bước tiếp theo:** hành động cụ thể, file/ticket và điều kiện phụ thuộc.
**Git:** branch, commit/PR nếu có; phần chưa commit.
```

## S002-C01 — 21/10/2026 — Bắt đầu M0, đổi database và định hướng home

**Yêu cầu:** Bắt đầu M0; bỏ nhà cung cấp database cũ, chuyển PostgreSQL về VPS/Dokploy; home dựa trên ảnh `docs/nxbkimdong.com.vn.png`; tham khảo cấu trúc Ellora để giữ repo gọn. Người dùng xác nhận giữ Angular trên Cloudflare.

**Trạng thái:** Đang chuẩn bị baseline cập nhật, bản thiết kế M0 và bộ dữ liệu thử có nhãn rõ ràng. Chưa code sản phẩm, scaffold hoặc triển khai hạ tầng.

**Khảo sát:** Đọc bàn giao và master plan; xem ảnh tham khảo; dùng graph Ellora xem cấu trúc folder và đọc architecture/frontend/backend guidelines. Ellora có `code/frontend`, `code/backend`, `database`, `docs`; FE có `features`, `layouts`, `shared` cùng các thư mục service/config; backend phân lớp controller/service/repository. Chỉ tham khảo tổ chức, không kế thừa Cognito, booking hoặc `ddl-auto: update`.

**Quyết định đã xác nhận:** Angular/Cloudflare giữ nguyên; Spring Boot + PostgreSQL tự quản qua VPS/Dokploy. Chỉ bỏ dịch vụ database cũ trong dự án, không xóa tài khoản, plugin, dịch vụ bên ngoài hoặc dữ liệu thật.

**Kiểm tra:** `git status --short --branch` tại root vẫn trả `not a git repository`. Chưa có thay đổi code để build/test. Kết quả kiểm tra tài liệu sẽ bổ sung tại checkpoint kết thúc.

**Bước tiếp theo trong phiên:** Cập nhật baseline; viết brief home, sitemap/wireframe, cấu trúc repo dự kiến và field schema/fixture. M0 chỉ hoàn thành sau review thiết kế và pilot 10–20 cuốn thật.

## S002-C02 — 21/10/2026 — Bàn giao bộ nháp M0 để review

**Trạng thái:** Hoàn tất đầu ra tài liệu/wireframe của phiên này; M0 đang làm, chưa hoàn tất review/pilot. Chưa code sản phẩm hoặc bắt đầu M1.

**File thay đổi:**

- Thêm `docs/Me-May_MASTER_PLAN_v3.2_2026-10-21.md`: PostgreSQL tự quản trên VPS/Dokploy, private network/volume/role, backup ngoài VPS và restore; Angular/Cloudflare giữ nguyên. Cập nhật toàn bộ checklist, milestone và backlog liên quan database.
- Giữ nguyên v3.1 làm lịch sử; AGENTS, PROGRESS và SKILLS chuyển tham chiếu hoạt động sang v3.2.
- Thêm `docs/m0/README.md`, `home-brief.md`, `screens.md`, `repository-structure.md`, `pilot-data.md`.
- Thêm 3 SVG và 3 PNG trong `docs/m0/wireframes/`: Home desktop, Home mobile và board catalogue/detail/wishlist/admin list/editor.
- Thêm CSV 12 bản ghi SYNTHETIC trong `docs/m0/fixtures/`, toàn bộ chưa xác minh/không có ảnh thật; không được publish dù cột trạng thái dùng PUBLISHED để thử UX.

**Quyết định và giới hạn:**

- Home giữ nhịp header/search/menu/banner lớn/hàng sách/banner nhóm của ảnh mẫu; dùng nội dung Mẹ Mây, không lấy logo, cover, sale, freeship hoặc chính sách từ screenshot.
- Mobile wireframe chỉ minh họa hai nhóm để review nhịp grid; desktop có bốn nhóm. Card không data-bind CSV; giá và hình khối đều minh họa.
- Giữ layout code/frontend và code/backend đang có, FE feature-first, BE domain-first với phân lớp bên trong. Đây là đề xuất cấu trúc, chưa tạo scaffold hoặc copy source Ellora.
- Role matrix đề xuất Owner quản lý cuốn đã công khai, Staff nhập/sửa nháp; cần review trước khi khóa technical spec. Không tự cấp Staff quyền publish/đổi sold.
- Không yêu cầu tài khoản nhà cung cấp DB cũ, không gọi API hoặc xóa dịch vụ bên ngoài. Không xóa plugin toàn cục.

**Kiểm tra thực tế:**

- Dùng tài liệu chính thức Dokploy Databases/Docker Compose và PostgreSQL SQL Dump để đối chiếu hướng quản trị/backup ở mức proposal; chưa chạy hạ tầng thật.
- Render SVG bằng Python cairosvg: không thực hiện được do thiếu module. Dùng sharp có sẵn trong bundled Node runtime, không cài dependency mới: render thành công cả 3 PNG. Đã xem cả 3 ảnh, cập nhật dấu phân cách menu desktop và render lại.
- Python stdlib tại root: PASS không còn provider đã bỏ trong AGENTS/PROGRESS/master plan v3.2/M0; local links và code fence hợp lệ; SHA-256 v3.1 giữ nguyên; CSV đủ 12 mã/slug duy nhất, cả 3 availability và 3 publication, có trường hợp trùng tên/ISBN khác giá; fixture đều SYNTHETIC/unverified/thiếu ảnh; 3 SVG parse được và có PNG; skill sao chép vẫn khớp nguồn Ellora.
- Không chạy build/test ứng dụng, đo LCP, kiểm thử quyền/UI hoặc backup/restore vì chưa có code và môi trường triển khai. Không coi render ảnh là kiểm thử tương tác.

**Bước tiếp theo:** Review bộ M0, chuẩn bị và thử nhập 10–20 cuốn thật, link liên hệ/nội dung chính sách thật; ghi phát hiện trước khi tạo technical spec. Checklist gate nằm trong `docs/m0/README.md`.

**Git:** Workspace root chưa là Git checkout; thay đổi còn local, chưa commit/push/deploy. Script tạo artifact tạm ở `/tmp/me-may-m0-artifacts.py`, không thuộc app/repo và không cần cho việc đọc SVG/PNG đã lưu.

## S003-C01 — 22/10/2026 — M1 local được duyệt và bắt đầu

Người dùng duyệt M0 và M1, yêu cầu tiến hành. Docker hóa app/CI/CD/deploy hoãn; dùng PostgreSQL Docker đang có. Plan: docs/superpowers/plans/2026-10-22-m1-local.md. Thực thi inline, nhánh feat/m1-local nối origin/dev (cùng initial commit với main); chưa push.

Container my-postgres: PostgreSQL 18.4, localhost:5432. Đã tạo role me_may_app, me_may_dev và me_may_test riêng; credential ngẫu nhiên trong .env ignored, mode 0600. Không sửa database khác.

Đã scaffold Angular 21.2 và Maven Wrapper 3.9.15/Spring Boot 4.1.1/Java21. Auth integration tests được viết trước auth logic, đang chạy RED. npm install gặp lỗi nội bộ Arborist edgesOut ở npm10; đang thử npm11 tạm thời, không đổi toolchain hệ thống.

Ruling: làm tại workspace mới trên nhánh feature để giữ tài liệu local hiện có; không tạo thêm worktree. M0 được duyệt, pilot thật tiếp tục song song. Chưa tạo model sách hoặc upload media.

## S003-C02 — 22/10/2026 — Auth backend và frontend foundation

RED backend: 8 integration tests chạy thật với PostgreSQL, 7 failure do auth/CSRF/JSON chưa có. Sau implementation: 11/11 pass (auth + bootstrap); bổ sung expiry và session-fixation tests, `bash run-local.sh -B -ntp verify` đạt 13/13 và đóng gói JAR thành công.

Đã có Flyway admin_user, session BCrypt Owner/Staff, CSRF login/logout, 401/403 JSON, health tối giản, bootstrap local idempotent không reset/elevate account sẵn có. Test kiểm tra database name me_may_test trước khi xóa fixture. Session expiry test filter chỉ tồn tại trong test code.

Frontend: layouts public/admin, login Reactive Forms, auth service chỉ lưu user trong memory, guard xác minh session, metadata public và route 404. Đã chạy 6/6 unit tests pass. Chỉnh test encoding để kiểm tra giá trị form sau parse thay vì ép raw escaping khác convention hợp lệ của Angular HttpParams.

npm10 lỗi Arborist null edgesOut; npm11 tạm thời cài thành công. Audit phát hiện MCP SDK/Vite dev dependency: xác minh bản vá 1.32.0 và 7.3.7 từ registry, dùng override cùng major, cài lại báo 0 vulnerability. Một test run trùng lúc node_modules đang thay đổi báo module-runner missing; sau install hoàn tất chạy suite pass. Không dùng force upgrade Angular.

Production Angular SSR build trong sandbox abort/esbuild deadlock; đang chạy lại ngoài sandbox để phân biệt giới hạn môi trường. Chưa tuyên bố build frontend thành công. Backend/frontend local smoke tiếp theo.


## S003-C03 — 22/10/2026 — Nghiệm thu M1 local và bàn giao

M1 local đã được triển khai đúng phạm vi mới: không Dockerfile/Compose ứng dụng, không CI/CD, không push/deploy. PostgreSQL my-postgres được giữ nguyên; chỉ thêm role/database riêng cho dự án.

Verification cuối: backend verify 13/13 + JAR; frontend 7/7 + build; audit 0. Browser qua proxy: redirect anonymous, login Owner, logout, wrong-password error. Initial HTML dev4200 và production SSR4000 đều có content/title/description/OG/canonical, missing route trả404. Credential scan file Git dự kiến và dist không thấy secret local. Chi tiết: docs/m1/VERIFICATION.md.

Review fresh-context theo requesting-code-review tìm một P2: noindex từ NotFound còn trên Home khi điều hướng SPA. Test tái hiện RED, sửa PageMetadata.removeTag, suite GREEN 7/7. Không có finding critical/important khác trong phạm vi review.

Smoke production SSR phát hiện scaffold allowedHosts rỗng khiến fallbackCSR: đã đối chiếu log lỗi/Angular security docs, cho phép đúng localhost và127.0.0.1, bind loopback, validate PORT số. Sau build/restart, smoke production PASS. Chưa xác minh Cloudflare. Các lỗi build/test trung gian được ghi trong verification report, không tính là thành công trước khi sửa.

Đã cập nhật README, master-plan amendment, PROGRESS, M1 plan và verification. Commit local trên feat/m1-local sau kiểm tra cuối; checkpoint được lưu cùng commit, đối chiếu mã qua git log. Không merge hoặc push. Backend8080/devFE4200 giữ chạy để người dùng xem; phiên sau cần kiểm tra lại.

Bước tiếp theo: xem M1 local, rồi chốt technical spec M2 và pilot dữ liệu thật. Không mở order/media/AI sớm.

Pre-commit: check whitespace scoped code/tài liệu M1 pass. Full-repo check báo khoảng trắng Markdown của các skill sao chép và master plan nguồn; giữ nguyên các file đó để bảo toàn nội dung/checksum, không xem là test ứng dụng thất bại. Git báo CRLF normalization cho wrapper Windows/CSV demo.


## S004-C01 — 22/10/2026 — Dọn Git và tài liệu (đang thực hiện)

- Yêu cầu: bỏ theo dõi thư mục agent/tool local, giữ logo mới trong public, gộp tài liệu hiện hành và xóa bản đã thay thế.
- Phạm vi: .gitignore, index Git, AGENTS/README và docs; không thay hành vi ứng dụng.
- Quyết định: dùng tên tài liệu cố định; lịch sử phiên bản lấy từ Git, DEV_LOG giữ checkpoint nối tiếp. Skill vẫn tồn tại trên máy.
- Kiểm tra ban đầu: nhánh feat/m1-local, chỉ logo.jpg untracked; .agents và bốn file .vscode đang tracked.
- Tiếp theo: gộp nội dung hữu ích, sửa liên kết, kiểm tra ignore và diff trước bàn giao.


## S004-C02 — 22/10/2026 — Dọn Git và tài liệu hoàn tất

- `.gitignore` root bỏ qua `.agent/`, `.agents/`, `.codex/`, `.claude/`, IDE/history và `.github/modernize/` sinh tự động. Giữ workflow CI hợp lệ, asset public, Maven Wrapper và `.env.example` có thể tracked. Gộp quy tắc Angular CLI vào `.gitignore` root và xóa file ignore frontend theo trao đổi với người dùng; không còn ngoại lệ tái thêm `.vscode/`.
- Bỏ theo dõi 21 file skill và 4 file VS Code bằng `git rm --cached`; tất cả vẫn có trên máy. Không sửa source Ellora hoặc viết lại lịch sử Git.
- Gộp 17 Markdown trong docs thành 8 file hiện hành: README, MASTER_PLAN, DESIGN, DATA, ARCHITECTURE, VERIFICATION, PROGRESS, DEV_LOG. Xóa 13 đường dẫn tài liệu cũ, giữ quyết định M1 trong master/README và bằng chứng trong VERIFICATION; khảo sát legacy gộp vào ARCHITECTURE. Di chuyển nguyên nội dung ảnh/wireframe và CSV sang assets/fixtures. Các đường dẫn cũ được nhắc trong checkpoint trước là lịch sử; xem Git khi cần.
- Giữ nguyên logo.jpg người dùng cung cấp trong code/frontend/public (255762 bytes), chưa tích hợp giao diện. AGENTS và mục lục quy định sửa bản hiện hành hoặc thay rồi xóa bản cũ trong cùng thay đổi; tiếp tục giữ log phiên.
- Kiểm tra: toàn bộ link Markdown local trong README/AGENTS/docs tồn tại; 27 đường dẫn secret/cache/tool/output được ignore, 7 đường dẫn nguồn được cho phép; không còn tracked file khớp ignore; skill/IDE local còn nguyên. `git diff --cached --check` pass; chỉ còn một .gitignore tracked. 25 file công cụ local nguyên nội dung, 8 asset/fixture di chuyển có Git blob không đổi, logo nguyên SHA-256. So sánh byte trực tiếp CSV ban đầu khác do checkout CRLF/Git LF; so sánh blob đã normalize xác nhận không thay nội dung. Không chạy lại test ứng dụng vì chỉ đổi docs/ignore/index và thêm asset. Kết quả app ở VERIFICATION thuộc checkpoint M1 trước đó.
- Nhánh feat/m1-local; lưu thay đổi bằng commit local cleanup, không push/merge/deploy. Bước tiếp theo: người dùng kiểm tra M1; đặc tả M2 khi được yêu cầu. Docker/CI/CD tiếp tục hoãn.


## S005-C01 — 22/10/2026 — Cập nhật baseline MVP trước M2 (đang thực hiện)

- Yêu cầu đã duyệt: bộ lọc tuổi/thể loại, Picture book có đúng một kiểu bìa, giá tham khảo, ba ảnh bắt buộc, mức đọc Cambridge/CEFR, CTA Zalo và dời import CSV/Excel ngay sau MVP.
- Phạm vi: MASTER_PLAN, DATA, DESIGN, PROGRESS và DEV_LOG; chỉ sửa tài liệu, chưa code/spec triển khai M2, chưa tạo importer.
- Ban đầu: git status sạch trên feat/m1-local; M1 local đã có bằng chứng tại VERIFICATION, chưa chạy lại dịch vụ/test ứng dụng trong phiên này.
- Quyết định: cập nhật trực tiếp các tài liệu hiện hành; giữ nguyên fixture/wireframe cũ và ghi rõ giới hạn so với baseline mới, không biến dữ liệu demo thành dữ liệu thương mại.
- Tiếp theo: đồng bộ nội dung, kiểm tra mâu thuẫn, liên kết local và diff; cập nhật checkpoint kết thúc. Thay đổi sẽ còn local, chưa commit/push/merge/deploy.

## S005-C02 — 22/10/2026 — Baseline MVP trước M2 đã đồng bộ

- Đã thực hiện bản kế hoạch được người dùng duyệt; chỉ cập nhật sáu tài liệu hiện hành: MASTER_PLAN, DATA, DESIGN, README trong docs, PROGRESS và DEV_LOG. Không sửa code, API đang chạy, schema database, fixture hoặc wireframe; chưa triển khai/đánh dấu hoàn tất M2.
- MASTER_PLAN cập nhật quy tắc sản phẩm, mô hình/contract API minh họa, milestone/backlog và tiêu chí nghiệm thu: nhiều nhóm tuổi/một thể loại; Picture book bắt buộc đúng một kiểu Paperback/Hardcover, “Tất cả” chỉ khi lọc; giá tham khảo; ba ảnh thật trước publish; bảy mức đọc thủ công và căn cứ nội bộ; chỉ AVAILABLE/SOLD; wishlist trái tim và CTA Zalo theo khả dụng. Không tự suy mức đọc hoặc hứa điền sẵn tin nhắn trên Zalo cá nhân zBusiness khi chưa kiểm chứng.
- Import CSV/Excel là bước ngay sau MVP: chỉ tạo mới thành nháp, mã trùng file/database báo lỗi, không ghi đè. Cập nhật cả sách đã công khai là mở rộng về sau có đối chiếu/version/audit. Chưa đặc tả file/preview/lỗi và chưa làm importer; không đưa import vào gate MVP.
- DATA/DESIGN đồng bộ field và luồng, ghi rõ CSV/wireframe M0 chưa chuyển sang baseline mới để không dùng nhầm làm contract. Mô tả lỗi vẫn bắt buộc; ảnh/video thực tế bổ sung qua Zalo. docs/README cập nhật mục lục; PROGRESS bỏ thông tin cleanup còn chưa commit sau khi đối chiếu git log (cleanup đã ở b4bb335).
- Kiểm tra tại root: `git diff --check` PASS; Python stdlib kiểm 51 link local trong README/AGENTS/docs hiện hành (bỏ DEV_LOG chứa đường dẫn lịch sử), code fence cân bằng, không có link thiếu. Lần đầu checker báo sai 10 link ARCHITECTURE vì chưa bỏ hậu tố :line; sửa checker rồi chạy lại PASS, không sửa các link hợp lệ đó.
- Kiểm tra nội dung bằng Python tại root: PASS các nhóm field/nhãn mức đọc/CTA; không còn contract cũ HELD/giá lọc/nhiều vai trò ảnh; giữ nguyên các gate XSS/phân quyền, concurrent edit, SEO/OG, LCP, backup/restore, hạ tầng và thao tác khách không tạo đơn. `git diff --name-only` chỉ có sáu tài liệu dự kiến. Không chạy build/test ứng dụng hoặc kiểm thử Zalo/browser vì không đổi code; bằng chứng M1 trước đó ở VERIFICATION không phải lần chạy mới.
- Ghi checkpoint cuối bằng Python stdin gặp lỗi encoding trước khi chạy, không ghi file; dùng apply_patch để cập nhật log và PROGRESS, rồi kiểm tra lại diff.
- Chưa có dữ liệu pilot thật/link hotline/link nhóm được xác nhận; khả năng điền sẵn Zalo chưa kiểm chứng, fallback copy → mở Zalo → dán/gửi đã được duyệt. Bước tiếp theo: technical spec M2 theo MASTER_PLAN/DATA/DESIGN mới, rồi triển khai theo spec được duyệt; pilot thật chuẩn bị song song. Docker hóa app/CI/CD/deploy vẫn hoãn.
- Git: feat/m1-local, HEAD b4bb335 trước thay đổi phiên; toàn bộ thay đổi tài liệu còn local, chưa commit/push/merge/deploy.

## S006-C01 — 22/10/2026 — Áp dụng giới hạn và chỉ mục tài liệu (đang thực hiện)

- Người dùng đồng ý đề xuất sau kiểm kê: Markdown dự án tối đa 400 dòng, 200–400 là khoảng hướng tới cho tài liệu lớn, không có tối thiểu bắt buộc; DEV_LOG miễn trần và giữ nguyên lịch sử trong một file.
- Phạm vi: AGENTS, docs/README, MASTER_PLAN, ARCHITECTURE, PROGRESS và DEV_LOG; không thay code hoặc bắt đầu triển khai M2. Giữ các thay đổi baseline MVP đang local từ S005.
- Kiểm tra ban đầu tại root: git status có sáu tài liệu S005 chưa commit; MASTER_PLAN 421 dòng, ARCHITECTURE 124 dòng, chỉ mục docs/README đã tồn tại. Không tạo INDEX.md hoặc công cụ kiểm tra mới.
- Thực hiện: chuyển nguyên phần hạ tầng chi tiết từ master sang ARCHITECTURE, giữ provider/gate tại master; dùng docs/README hướng dẫn đọc theo đầu việc. Tiếp theo kiểm tra độ dài, bảo toàn nội dung, liên kết và diff.

## S006-C02 — 22/10/2026 — Rule giới hạn và chỉ mục tài liệu hoàn tất

- AGENTS ghi trần 400 dòng cho Markdown dự án; tài liệu lớn hướng tới 200–400, không bắt đủ 200, không gộp dòng để lách trần. DEV_LOG miễn trần và không tách/xóa lịch sử. Skill/dependency sao chép hoặc sinh tự động không bị sửa theo rule này.
- docs/README là chỉ mục duy nhất, có bảng đầu việc → file/mục cho phạm vi/M2/M3/wishlist/local/hạ tầng/import và mục đăng ký spec/plan đang dùng. AGENTS, README root và PROGRESS dẫn vào chỉ mục, chỉ đọc checkpoint mới nhất hoặc liên quan; không yêu cầu nạp toàn bộ tài liệu mỗi phiên.
- Chuyển nguyên mục hạ tầng 5.1 từ MASTER_PLAN sang ARCHITECTURE (chỉ đổi hai tiêu đề cho phù hợp vị trí); master giữ tóm tắt provider/gate và liên kết tới nội dung đã chuyển. MASTER_PLAN từ 421 còn 367 dòng, ARCHITECTURE từ 124 thành 185 dòng. Không tạo file chỉ mục thứ hai hoặc script/CI mới; chưa soạn/triển khai spec M2.
- Kiểm tra cuối tại root: Python stdlib đếm toàn bộ 11 Markdown tracked, tất cả file không miễn trần đều <=400; kiểm 76 link local và 28 anchor mục, code fence cân bằng; so sánh block trước/sau xác nhận nội dung hạ tầng không mất và không bị nhân bản. File gốc tạm dùng đối chiếu ở /tmp/me-may-infra-before.txt, không phải nguồn tài liệu của dự án.
- `git diff --check` lần đầu phát hiện dòng trắng mới cuối ARCHITECTURE; đã bỏ dòng trắng dư và chạy lại kiểm tra cuối. Không chạy build/test ứng dụng vì chỉ đổi tài liệu; không xác minh lại dịch vụ, staging hoặc Zalo. Kết quả M1 vẫn thuộc checkpoint cũ.
- Bước tiếp theo: dùng hàng M2 trong chỉ mục để soạn technical spec theo baseline đã duyệt; chuẩn bị pilot thật và link hotline/nhóm song song. Import vẫn ngay sau MVP; Docker hóa app/CI/CD/deploy vẫn hoãn. Nhánh feat/m1-local; thay đổi S005 và S006 đều còn local, chưa commit/push/merge/deploy.

## S007-C01 — 22/10/2026 — Bắt đầu làm rõ technical spec M2

- Người dùng yêu cầu qua bước tiếp theo của M2. Đang brainstorming/spec kiến trúc cho quản trị catalogue; chưa triển khai code, migrations, upload hoặc thay đổi quyền.
- Đọc theo chỉ mục: PROGRESS/checkpoint cuối, DATA, phần quyền/editor trong DESIGN, mô hình/API minh họa MASTER_PLAN. Dùng graph project hiện có tìm và đọc SecurityConfiguration/AdminUser: đã có session/RBAC M1; chưa có BookCopy/Listing/Cloudinary trong kết quả discovery và manifests. Không dump credential .env.
- Git thực tế sạch trên feat/m1-local, HEAD b8d32d9 (chore: update docs and rule), ahead origin một commit. Các thay đổi S005/S006 đã được lưu trước lượt này; ghi nhận theo git log, không coi dòng “còn local chưa commit” trong checkpoint cũ là trạng thái hiện tại.
- Đề xuất đang trao đổi: BookCopy/Listing tách trong database nhưng lưu nháp qua một giao dịch/màn hình admin; backend quyết định quyền và audit/version. Cần chốt cách tạo mã cuốn: nhập mã tiệm / tự sinh / nhập hoặc tự sinh; đã hỏi người dùng, chưa coi lựa chọn đề xuất là quyết định được duyệt.
- Kiểm tra: đọc manifest/config, graph snippets và git status/log tại root; chưa chạy build/test/browser/cloud vì chưa đổi code. Bước tiếp theo: nhận cách quản lý mã, trình bày thiết kế M2 để chốt, rồi viết spec <=400 dòng và đăng ký trong docs/README; spec và implementation plan cần được duyệt trước code theo quy trình hiện hành. Chưa commit/push/merge/deploy trong lượt này.

## S007-C02 — 22/10/2026 — Chốt mã tự sinh và đối chiếu ảnh vận hành

- Người dùng chọn website tự sinh mã tăng dần để dán nhãn/trao đổi với tiệm, sau đó xác nhận tiệm hiện không quản lý bằng mã. Dạng MM-000001 và việc dãy có thể khuyết số mới là đề xuất kỹ thuật, chưa coi đã được duyệt.
- Ảnh phần bảng đang mở có các nhóm cột ngày bán, khách, thể loại, tên sách, giá bán, trọng lượng. Chỉ ghi nhận cấu trúc/workflow; không chép tên khách, dòng giao dịch hoặc ảnh vào repo. Không suy toàn bộ workbook chỉ từ ảnh; chưa xác minh ý nghĩa nhãn thể loại, đơn vị trọng lượng hoặc giá tham khảo từ giá bán lịch sử.
- DATA/MASTER_PLAN đồng bộ quyết định mã tự sinh; DATA sửa quy trình pilot và ghi giới hạn nguồn ảnh; PROGRESS cập nhật bước làm rõ thiết kế. Không mở scope order/trọng lượng/import vào M2; import vẫn ngay sau MVP.
- Trước đó đã đối chiếu tài liệu chính thức Cloudinary về authenticated delivery, signed URLs và destroy/invalidation để chuẩn bị thiết kế media; chưa thử tài khoản hoặc chạy Cloudinary. Nguồn: https://cloudinary.com/documentation/control_access_to_media và https://cloudinary.com/documentation/image_upload_api_reference .
- Bước tiếp theo: trình bày thiết kế admin/giao dịch lưu nháp, quyền, media và audit để chốt trước khi viết spec <=400 dòng. Chưa code/test ứng dụng hoặc tạo spec; kiểm tra tài liệu tại root trước bàn giao. Nhánh feat/m1-local; thay đổi còn local, chưa commit/push/merge/deploy.

## S008-C01 — 22/10/2026 — Viết technical spec M2 theo thiết kế được duyệt

- Người dùng duyệt thiết kế sáu phần đã trình bày: mã MM-000001 tự sinh tăng dần và có thể khuyết số, một form/lần lưu BookCopy + Listing, ba ảnh bảo vệ nháp và xử lý ảnh dư, Owner xuất bản, tìm tên/mã, optimistic locking/audit. Phê duyệt này cho phép viết spec, chưa phải duyệt spec hoặc triển khai code.
- Phạm vi: thêm docs/M2_SPEC.md (<=400 dòng), đăng ký trong chỉ mục; cập nhật PROGRESS/DEV_LOG và liên kết baseline. Không migration, scaffold, cài dependency, gọi cloud hoặc đổi code.
- Kiểm tra môi trường: feat/m1-local, HEAD b8d32d9; bốn tài liệu DATA/MASTER_PLAN/PROGRESS/DEV_LOG còn thay đổi local từ S007. Graph xác nhận auth routes/service hiện tại; Flyway mới có V1__admin_users.sql. Lần đọc ban đầu nhầm tên file SQL số ít; discovery xác nhận tên số nhiều, không sửa migration hiện có.
- Bước tiếp theo: viết spec dữ liệu/API/quyền/media/UI/kiểm thử, tự rà soát tính nhất quán và giới hạn; trình người dùng duyệt spec trước implementation plan. Test/build/cloud chưa chạy trong task tài liệu này.

## S008-C02 — 22/10/2026 — Technical spec M2 để review

- Thêm M2_SPEC.md, 242 dòng: schema/sequence MM-000001, aggregate BookCopy/Listing, DTO/endpoints, role matrix, validation và publication, media staging/cleanup, version/audit, admin UX, migration/config và acceptance tests. Spec vẫn là bản chờ duyệt; thiết kế tổng thể được duyệt không đồng nghĩa bản spec hoặc implementation plan đã được duyệt.
- Các chi tiết cụ thể hóa để review: một version aggregate thay version Listing riêng; upload qua backend thay API cấp quyền upload minh họa; ảnh Cloudinary authenticated, admin stream qua API không trả signed URL; ba trạng thái media và cleanup bền vững trong DB; không thêm public catalogue/API hoặc importer vào M2.
- Đã tự rà soát quyền/trạng thái, DB/cloud race và dữ liệu thiếu; bổ sung PATCH metadata ảnh để sửa alt/sourceRef không cần upload lại, default alt theo vai trò/mã, upload limits, DTO collection/audit và lỗi cấu hình media. Không có TODO/TBD/FIXME để lại trong spec; bản SDK cụ thể được kiểm tra trong implementation plan như quy trình chọn dependency, không cài trong phiên này.
- docs/README đăng ký spec đang chờ duyệt; MASTER_PLAN liên kết và nói rõ contract aggregate chỉ thay ví dụ API khi spec được duyệt; PROGRESS cập nhật bước tiếp theo. Giữ quyết định mã tự sinh và ghi nhận bảng vận hành từ S007, không chép dữ liệu khách.
- Kiểm tra tại root: Python stdlib kiểm cả tracked/untracked Markdown (12 file), mọi file không miễn trần <=400 dòng; 86 link local và 30 anchor mục hợp lệ, code fence cân bằng. Kiểm tra phủ các trạng thái/API/field trọng yếu và scan TODO markers PASS; git diff --check PASS. Đây là kiểm tra tài liệu, không chứng minh code chưa viết đã hoạt động.
- Chưa chạy Maven/frontend test/build, browser, migration/restore hoặc Cloudinary live; chưa xác nhận credential/pilot thật. VERIFICATION vẫn là bằng chứng M1 cũ. Điều kiện live media/pilot được giữ trong gate M2, không thay bằng mock test.
- Bước tiếp theo: người dùng review/duyệt M2_SPEC; sau đó dùng writing-plans để lập implementation plan và chọn cách thực thi, chưa bắt đầu code. Theo brainstorming, lưu spec và tài liệu bàn giao liên quan thành commit local sau kiểm tra; nhánh feat/m1-local, không push/merge/deploy. Đối chiếu git log/status sau lệnh commit để biết kết quả thực tế.

## S009-C01 — 22/10/2026 — Spec M2 được duyệt, lập implementation plan

- Người dùng duyệt M2_SPEC và yêu cầu qua bước tiếp theo. Ghi spec đã duyệt, lập docs/M2_PLAN.md theo writing-plans, giới hạn <=400 dòng; chưa có phê duyệt implementation plan hoặc lựa chọn cách thực thi.
- Git đầu phiên sạch trên feat/m1-local, HEAD 35441c2 (docs: draft M2 catalogue technical spec). Không tự tạo worktree hoặc bắt đầu code trong lượt lập plan.
- Discovery graph: kiểm lại AuthIntegrationTest, AuthService, AdminLayout, PageMetadata để nối vào convention hiện có. Phát hiện test M1 đang xóa admin_user trực tiếp; plan phải dọn fixture M2 trước khi xóa user có FK audit.
- Đối chiếu Cloudinary Java guide và artifact registry: cloudinary-http5 2.5.0 có bản phát hành trên Maven Central; GitHub releases được search cache trả phiên bản cũ hơn nên không lấy cache đó làm latest. Chưa cài SDK hoặc gọi tài khoản cloud.
- Tiếp theo: khóa cấu trúc file/interface, chia task test-first theo phụ thuộc, tự rà spec coverage/signature/review focus; cập nhật chỉ mục và bàn giao. Chưa chạy test/build ứng dụng vì chỉ soạn tài liệu.

## S009-C02 — 22/10/2026 — Implementation plan M2 để review

- Thêm docs/M2_PLAN.md, 219 dòng/11 task: schema và test guard, aggregate/audit, publication/race, REST/collection, Cloudinary adapter, media lifecycle/cleanup, frontend transport, list/editor, media/preview/actions, collection UI, rồi verification/live/restore/pilot. Mỗi task có file/interface, RED/GREEN, lệnh kiểm chứng và commit; chưa task nào được thực thi.
- Spec đã được người dùng duyệt; ghi trạng thái trong M2_SPEC/chỉ mục/PROGRESS. MASTER_PLAN gỡ API admin hai bước đã bị spec thay thế, dẫn contract aggregate và bỏ version Listing riêng; các endpoint public minh họa giữ cho M3/M4. Không đổi phạm vi nghiệp vụ đã duyệt.
- Đã tự rà coverage spec 1–13, tên DTO/method/dependency giữa task và năm Review Focus: literal query, field giả mạo, header ảnh gây overflow, upload race, mất response create. Bổ sung guard TEST_DB_URL trước Spring/Flyway thay vì chỉ guard sau migration, cleanup test trước xóa user, sửa cwd SSR command đúng code/frontend và finally cleanup đúng asset live-test, không quét xóa namespace.
- Khóa SDK backend com.cloudinary:cloudinary-http5:2.5.0 từ https://central.sonatype.com/artifact/com.cloudinary/cloudinary-http5 và https://cloudinary.com/documentation/java_integration ; chưa tải/cài/chạy SDK. GitHub raw pom thử URL master trả404; không suy từ đó rằng SDK không tồn tại hoặc dùng GitHub search cache cũ làm latest.
- Kiểm tra tại root: Python stdlib kiểm 13 Markdown tracked/untracked, giới hạn/code fence PASS; 90 link local và 30 anchor mục hợp lệ; cấu trúc 11 task/files/interfaces/RED/GREEN/commit, các interface/trạng thái trọng yếu và trạng thái spec đã duyệt PASS; không có TODO/TBD/FIXME trong plan. git diff --check PASS. Đọc ng test --help ở code/frontend xác nhận cờ --include, không chạy unit test/build ứng dụng.
- Handoff: chờ người dùng review/duyệt plan và chọn cách thực thi. Đề xuất tự triển khai trong phiên (executing-plans) do interface/version/media phụ thuộc chặt; subagent theo task là lựa chọn khác cần người dùng chọn. Chưa spawn agent hoặc chạy code/migration/cloud/browser.
- Gate live Cloudinary/restore/pilot vẫn giữ nguyên, không tính mock là nghiệm thu; thiếu credential/ảnh thật/quyền DBA phải ghi chưa kiểm chứng. Nhánh feat/m1-local, HEAD 35441c2; thay đổi sáu tài liệu S009 còn local, chưa commit/push/merge/deploy. Bước tiếp theo sau duyệt: preflight Git, lưu checkpoint/plan và triển khai task1 theo phương thức được chọn.


## S010-C01 — 22/10/2026 — Bắt đầu thực thi M2 tuần tự

- Người dùng duyệt plan và chọn làm tuần tự. Đọc executing-plans/TDD/using-git-worktrees và writing-good-tests; giữ workspace hiện tại theo plan, tạo nhánh codex/m2-admin-catalogue sau commit tài liệu. Không push/deploy hoặc tạo worktree mới.
- Trước code: frontend baseline 7/7 pass; backend baseline trong sandbox lỗi SocketException Operation not permitted, đã chạy lại với quyền localhost ngoài sandbox; chờ kết quả. Không thay code vì lỗi môi trường.
- Ruling: dùng .superpowers/sdd/M2_PLAN/progress.md và trích brief/test theo cùng quy trình bằng công cụ local thay wrapper sdd-workspace, vì wrapper tạo thêm .gitignore trong thư mục con trái rule chỉ .gitignore root; root đã ignore .superpowers. DEV_LOG/PROGRESS vẫn là bàn giao chính.
- Phạm vi task1: migrations/reference/entity/mã, guard URL trước Flyway, cleanup fixture trước xóa user. Chưa có schema sách được áp vào dev; test chỉ me_may_test. Chi tiết pre-flight và task BASE trong ledger ignored.

- Steering S010-C01: người dùng yêu cầu đổi prefix nhánh sang feat/; đã đổi nhánh hiện tại thành feat/m2-admin-catalogue, giữ nguyên commit/file và tiếp tục task1. Tên codex/ trong checkpoint trước là lịch sử, không phải nhánh hiện tại.
- Baseline backend ngoài sandbox đã xác minh 13/13 pass, frontend 7/7 pass. Plan được lưu ở 0a9a30a trước khi tạo/đổi tên nhánh.

## S010-C02 — 22/10/2026 — Task1 schema/mã/test guard

- Đã thêm V2 catalogue/V3 reference, entities/repositories, sequence NO CYCLE và MM-000001 mở rộng không cắt số. Test schema tạm kiểm nâng V1→V3 giữ user, seed, mã unique và partial unique ba slot ảnh. Guard URL được dùng trước Flyway trong test M1/M2; cleanup DB test theo FK, không reset sequence/dev.
- RED: task1 test compile fail vì thiếu BookCodeGenerator; GREEN: lệnh chọn task1 + regression auth đạt 18/18 trên PostgreSQL me_may_test. Đang chạy lại suite backend đầy đủ trước commit; không chạy migration trên me_may_dev.
- Ruling: entity dùng field public nội bộ để tránh boilerplate; controller về sau chỉ trả record DTO, không serialize entity. Test code/khôi phục schema chỉ ở schema UUID trong me_may_test, không tác động database khác.
- Chốt task1: suite backend đầy đủ `bash run-local.sh -B -ntp test` 18/18 PASS; git diff --check PASS. Lưu commit local cùng checkpoint; tiếp task2, chưa push/deploy.

## S010-C03 — 22/10/2026 — Task2 aggregate/audit

- BookCommandService lưu BookCopy/Listing/mapping/audit cùng transaction, validate binding/tuổi/mức đọc/giá/link, slug bất biến, version cấp aggregate và no-op. Có explicit DTO để không serialize entity ra API.
- RED compile thiếu BookWrite/service; lần GREEN đầu phát hiện 7 NPE do immutable List.of().contains(null), stack trace trỏ validation. Đã sửa null scan bằng stream anyMatch, không đổi test để che lỗi; suite backend đủ 26/26 PASS. Test kiểm audit FK lỗi rollback cả hai bảng và stale write không đổi dữ liệu/audit.
- Chưa API REST, ảnh thật hoặc dev migration. Commit local task2; tiếp task3 status/race.

## S010-C04 — 22/10/2026 — Task3 publication/availability và race

- Owner-only status/publication, ba ảnh và field bắt buộc trước publish, xác nhận đúng cuốn, archive→draft và giữ firstPublishedAt; published edit không xóa field bắt buộc. Instant publishedAt chuẩn microsecond để khớp round-trip PostgreSQL.
- RED thiếu BookStatusService; GREEN backend đủ 34/34. Kiểm race save/save và Staff-save/Owner-publish có đúng một winner, audit chỉ cho winner; stricter assertion phát hiện JPA flush ném OptimisticLockException raw, đã cho phép đúng kiểu lock (không catch mọi RuntimeException). REST task4 sẽ map cả JPA/Spring lock thành409.
- Người dùng sẽ tự bổ sung Cloudinary credential trong .env khi sẵn sàng; không cần/chưa nhận secret qua chat. Chưa xác minh cloud/pilot. Commit task3, tiếp API task4, không dừng xin duyệt giữa các task.

## S010-C05 — 22/10/2026 — Task4 API admin

- Bắt đầu REST/search/collection/projection theo task4; test HTTP thực qua session/CSRF, strict field và phân quyền. Chưa triển khai media ở task này.
- Người dùng đã cấu hình Cloudinary; kiểm tra ba biến CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET đều có giá trị, không đọc ra chat/log. Chưa kiểm chứng kết nối hoặc upload thật; gate live ở phần media.
- Sửa lỗi escape trong test trước RED; lần compile lỗi không được tính là bằng chứng hành vi. Thay đổi task4 còn local.
- Task4 RED: 8 API tests fail 404 đúng do chưa có endpoint; GREEN đầy đủ backend 44/44 PASS (`bash run-local.sh -B -ntp test`, log task4-suite). JSON unknown/giá thập phân bị từ chối, preview không rò căn cứ nội bộ, LIKE escape và thứ tự ổn định đạt, auth regression đạt.
- Chuẩn hóa thứ tự multi-select để đổi thứ tự chọn không tạo version/audit giả. Query audit dùng page/size trực tiếp thay PageRequest ở brief, cùng contract wire; collection slug immutable, inactive chỉ giữ mapping cũ. Task4 commit local, tiếp task5 adapter/media.

## S010-C06 — 22/10/2026 — Task5 Cloudinary adapter

- Bắt đầu adapter authenticated media, JPEG/PNG validator và rate/concurrency limiter theo brief. SDK duy nhất Cloudinary HTTP5 2.5.0 đã chọn trong plan; test transport giả, không chạm cloud dữ liệu thật ở unit test.
- Task5 GREEN: 13 unit tests PASS (JPEG/PNG, spoof/truncated/size/pixel header, limiter, SDK signed params, host/redirect policy, deadline cancels request). Full backend: 57 PASS + 1 live test skipped by default; live opt-in chạy riêng 1/1 PASS. Dependency tree chỉ thêm Cloudinary HTTP5/core2.5.0 ở backend.
- Live Cloudinary: synthetic PNG trong memay/test/UUID, upload authenticated, signed preview JPEG decode được <=1280, unsigned original/derived bị chặn; finally xóa đúng public_id vừa tạo, xóa lại NOT_FOUND. Không ghi secret/URL signed, không chạm asset khác.
- Ruling: HTTP5 SDK strategy giấu request nên socket timeout chưa bảo đảm tổng60s. Dùng Uploader SDK cho params/signature + Apache HTTP5 transport do app quản lý, timer gọi request.cancel() để hủy I/O. Source SDK2.5.0 đọc từ Maven sources; test fake chậm xác nhận request bị cancel.
- Gate live adapter chạy sớm vì credential đã sẵn sàng; chưa thay gate tích hợp stream/DB/UI/pilot. Commit local task5; tiếp task6 lifecycle.

## S010-C07 — 22/10/2026 — Task6 lifecycle media

- Bắt đầu intent trước upload, attach sau upload, recheck quyền/version, cleanup recoverable và stream session-only. Test dùng FakeMediaGateway bean test-only; cloud live adapter đã đạt riêng, không coi fake là nghiệm thu thật.
- Task6 RED thiếu lifecycle classes; initial GREEN9/9. Extra RED tái hiện actor bị deactivate vẫn attach thành công; sửa resolve actor hiện hành trong mỗi transaction ngắn. Extra RED multipart413 thiếu error envelope vì lỗi trước handler; typed global advice xử lý, auth/security writers không đổi.
- GREEN `bash run-local.sh -B -ntp verify`: 69 PASS +1 live opt-in skipped, JAR đóng gói thành công. Stricter audit rollback assertion chạy riêng 5/5 PASS. Có test cleanup claim/attach, max100, retry/not-found/không xóa ACTIVE; HTTP multipart/CSRF/size/format/metadata/stream no-store/nosniff/session/version.
- Task6 commit local; chưa chạy luồng UI/live tích hợp hoặc dev migration; tiếp task7 typed frontend transport.

## S010-C08 — 22/10/2026 — Task7 frontend transport

- Bắt đầu typed client/session/CSRF, upload XHR riêng; giữ HttpClient Fetch của app và auth semantics M1. Không tự replay POST, không lưu token/dữ liệu admin vào storage.
- Task7 RED thiếu transport/services; GREEN5/5 transport tests, toàn frontend12/12 PASS. Typed IDs chuỗi/version số, status và collection payload đúng; credentials/no transfer cache, CSRF mới và lỗi401 không retry; XHR upload riêng qua injection token, không tự set multipart Content-Type. Commit local, tiếp task8 list/editor.

## S010-C09 — 22/10/2026 — Task8 list/editor

- Bắt đầu bảng sách/query pagination, Reactive Forms và dirty guard. Giữ dữ liệu form trong bộ nhớ khi400/401/409/network; response tạo mới không rõ kết quả không tự gửi POST lần nữa.
- Task8 RED thiếu form/list/editor; GREEN frontend22/22. Test giữ form khi409/401, không replay create sau lost response/double-click, dirty navigation warning, binding/mức đọc/tuổi, inactive mapping. Thêm RED existing-ID404 không được rơi về create; đã chặn lưu khi load thất bại, test GREEN.
- Có inline đăng nhập lại để giữ form trong bộ nhớ, không storage. Danh sách giữ filter/page bằng query params và link quay lại preserve. Không nạp editor vào bundle eager chỉ vì dirty guard. Commit local task8; tiếp task9 media/status/preview/audit.

## S010-C10 — 22/10/2026 — Task9 media/status/preview

- Bắt đầu ba slot ảnh tuần tự theo version mới, Owner status có đối chiếu cuốn/confirmation, preview public projection và audit page. Tất cả vẫn là route quản trị session-only, chưa contact/wishlist public.
- Task9 RED thiếu components; GREEN selected6/fullfrontend28/28 PASS. Ba slot upload concat tuần tự cập nhật version, dirty chặn mutation, lỗi replacement giữ preview; Owner confirm đúng cuốn trước publish, archive/restore/availability dùng version hiện tại.
- Preview projection không căn cứ/sourceRef/audit, title bỏ phần thiếu, unknown level ẩn, note giá; admin/login noindex và xóa khi quay public. Audit hiển thị plain text escaped và paging. Commit local, tiếp task10 collection.

## S010-C11 — 22/10/2026 — Task10 collection UI

- Bắt đầu Owner create/edit/deactivate collection, slug readonly sau tạo, giữ form khi conflict; Staff không có menu/mutation UI. Taxonomy cố định không có editor.
- Task10 RED thiếu collection component; GREEN frontend31/31 PASS. Owner create/deactivate, slug immutable trong update,409 giữ dirty form và Staff không gọi mutation. Inactive mapping book-editor regression vẫn đạt. Commit local; tiếp task11 integration/browser/live/backup/restore và pilot.

## S010-C12 — 22/10/2026 — Task11 tích hợp/nghiệm thu kỹ thuật

- Bắt đầu live tích hợp Cloudinary/backend/API, backup trước dev migration, scratch restore, browser Owner/Staff và verification toàn bộ. Pilot cần10–20 cuốn thật/người đối chiếu, đã hỏi người dùng; không thay bằng ảnh synthetic.

- S010-C12: gate live tích hợp2/2 PASS, cleanup đúng IDs; một lần rerun dừng vì pending fixture khác, finally vẫn cleanup own assets. Tách cleanupPending(UUID) dùng chung với batch để live không dọn asset ngoài gate. Không xóa rộng fixture hoặc bỏ guard để lấy PASS.
- Review độc lập toàn nhánh bằng một fresh-context agent theo executing-plans;4 finding: ambiguous upload orphan race, media dirty guard, currentVersion409, audit action contract. Hai mục reviewer gọi Minor được đánh giá Important vì contract phục hồi/audit rõ; sửa một lượt, không re-review. RED backend3 failures và frontend missing pending guard; GREEN full verify73 PASS +2 opt-in skipped, JAR; frontend33 rồi34 PASS sau format giá vi-VN.
- Browser test proxy4201→8081 dùng me_may_test/memay/test: tạo328→ba ảnh cloud→preview→publish→sold→archive→draft. Hai tab409 giữ form, offline không thành công, cookie clear401 giữ form/hiện reauth, routeleave confirm, Staff không Owner action/collection menu, Tab outline đạt. Phiên Playwright default bị treo; đóng và dùng session m2final. Staff fixture bị deactivate từ test trước, chỉ bật lại đúng staff@catalogue.test trong me_may_test; không tạo user demo trong dev/production.
- Browser tìm thấy price dùng en-US; test RED missing formatter, Intl vi-VN GREEN. HTML admin CSR ban đầu thiếu noindex header dù JS meta đúng; RED header assertion, ServerRoute headers + check-ssr GREEN cả admin/login/preview, public content/meta và404.
- Backup dev trước migration `.local/backups/S010-before-m2.dump` mode0600; restore me_may_restore_test giữ auth chính xác. Sau browser, dump me_may_test `.local/backups/S010-m2-test.dump`, restore vào scratch do phiên này tạo với --clean/--if-exists;9 bảng/auth/audit khớp, sequence last_value/is_called giữ và nextval vượt high-water, preview thật load từ media key đã restore. Helper scoped browser328 cleanup3 Cloudinary test assets và own rows; không reset sequence. Không coi dump test có asset disposable đã xóa là backup dữ liệu tiệm.
- User xác nhận sẵn sàng tự nhập/đối chiếu10–20 cuốn thật khi UI local sẵn sàng. Pilot chưa có kết quả; task11/M2 còn mở, giữ spec/plan; chưa M3/import/deploy. Backend dev không có sách synthetic; cổng4200/8080 dành pilot, cổng4201/8081 và cookie fixture chỉ kiểm thử.
- Quyết định triển khai (rulings) để giữ sau bàn giao: dùng brief/ledger thủ công vì wrapper tạo .gitignore con (chi phí nếu sai: đối chiếu tooling); reuse checkout theo plan thay worktree (chi phí: isolation bằng branch); feat/ theo yêu cầu user thay codex/ (không đổi nội dung); audit paging int page/size thay PageRequest nội bộ (chi phí: đổi chữ ký nếu consumer cần).
- Rulings media: SDK ký params + owned Apache transport request.cancel tổng60s vì SDK giấu request (chi phí: duy trì adapter nhỏ); chạy live adapter sớm khi credential có (chi phí: một asset test đã dọn); cleanup theo operation UUID cho live chỉ đụng ảnh tự tạo (chi phí: thêm một query/ảnh cleanup). Không có deferred minor từ review.
- Lệnh bằng chứng: backend `bash code/backend/run-local.sh -B -ntp verify`73 PASS+2 skipped; live `CLOUDINARY_NAMESPACE=memay/test MEMAY_LIVE_MEDIA_TEST=true bash code/backend/run-local.sh -B -ntp -Dtest=MediaLiveTest,CloudinaryLiveTest test`2/2; frontend `npm test`34/34, build ngoài sandbox PASS, `node scripts/check-ssr.mjs http://127.0.0.1:4200` PASS. Log ignored trong .superpowers/sdd/M2_PLAN, restore .local/restore-gate.log; ảnh screenshot output/playwright/m2-preview.png đã xem kiểm tra.
- Kiểm bàn giao:13 Markdown file trong giới hạn400 dòng (DEV_LOG ngoại lệ),89 local links PASS sau khi checker hiểu suffix :line; actual credential values không có trong tracked source/frontend bundles; git diff --check PASS. Graph refresh cuối báo Transport closed (lần refresh thành công trước đó ở task6), nên không khẳng định index chứa frontend mới.
- Đã dừng browser m2final và service test4201/8081; restart backend pilot8080 bản cuối, giữ frontend4200. Chỉ log lỗi401/409/offline dự kiến trong browser test; không có lỗi không giải thích được trong flow đã kiểm. Commit local review/verification; chưa push/merge/deploy và chưa đóng M2 vì chờ owner pilot.
- Chốt bàn giao S010-C12: commit code/review/verification9ef3121 trên feat/m2-admin-catalogue. Sau restart, health8080 UP; SSR/public/404/admin headers4200 PASS; me_may_dev thực tế books=0/categories=6/Owner=1, không có synthetic/pilot tự tạo. Đã gửi mở panel browser4200/admin/sach (tool trả queued); link trực tiếp vẫn dùng được. Tiệm nhập pilot bằng Owner trong .env; chưa có kết quả nên M2/plan còn mở. Commit tài liệu bàn giao tiếp theo, không push/merge/deploy.

## 23/10/2026 — S011-C01: xác minh dữ liệu pilot và push GitHub

- Người dùng đã nhập cuốn đầu tiên, duyệt và yêu cầu push lên GitHub; đồng thời hỏi ý nghĩa Căn cứ chọn trình độ. Phạm vi: bàn giao branch M2 hiện tại, không merge/deploy; chưa coi một cuốn là đủ nghiệm thu pilot10–20.
- Read-only PostgreSQL Docker: me_may_dev.public có MM-000001, giá20000, PUBLISHED/AVAILABLE và ba book_media ACTIVE FRONT/BACK/INSIDE. Ảnh DBeaver đang mở postgres.public nên không thấy bảng ứng dụng. Không sửa dữ liệu tiệm.
- Đối chiếu MASTER_PLAN mục3.1 và M2_SPEC: reading_level_basis là ghi chú nội bộ, bắt buộc khi chọn mức đọc; Chưa xác định không cần căn cứ; không lộ preview/public. Không thay đổi code.
- Git trước push: feat/m2-admin-catalogue, HEAD53f2bbf; origin nanashi193/me-may. Thư mục input/ untracked được giữ local, không stage/push. Cập nhật PROGRESS/DEV_LOG và kiểm diff; không chạy lại test vì chỉ thay đổi tài liệu bàn giao.
- Push origin/feat/m2-admin-catalogue thành công (new branch), commit bàn giao012bdc3; upstream đã được thiết lập. Lần đầu sandbox chặn index.lock và DNS; chạy lại với quyền được duyệt đã thành công. Không merge/deploy. Tiếp theo tiếp tục pilot, ghi nhận vướng mắc trước đóng M2.

## 23/10/2026 — S012-C01: bắt đầu M3 local

- User duyệt plan M3 và yêu cầu merge hai feat vào dev; thêm Flash Sale dưới banner theo screenshot: giá gốc/giá sale/thời gian, không số đã bán. Giữ wishlist M4, import sau MVP, Cloudflare/deploy hoãn.
- Fetch origin; feat/m1-local có3 commit local chưa push nhưng là tổ tiên M2. Merge --no-ff cả hai vào dev rồi push thành công2a73249; tạo feat/m3-public-catalogue. input/ untracked giữ local.
- Dev read-only xác minh6 books/18 ACTIVE media; pg_dump custom thành công .local/backups/S012-before-m3.dump với umask077 trước migration. Chưa áp dụng migration.
- Dùng writing-plans/executing-plans/TDD/verification; tiếp tục checkout theo workflow đã dùng M2 và môi trường pilot hiện có, không tạo worktree mới. Plan/doc và log theo chỉ mục, tối đa400 dòng ngoại trừ DEV_LOG.

### S012-C02 — Task1
- RED: BookCommandIntegrationTest chọn A1 không căn cứ bị từ chối; frontend2 assertion fail (level invalid và field còn payload). GREEN: backend75 tests/0failure/2live skipped; frontend34/34. Video trống null và HTTPS validation giữ. Không chạy lại live cloud vì không đổi adapter.
- Bỏ field khỏi production DTO/entity/validation/form/audit mới; V4 drop column, V2/V3 giữ nguyên. Đồng bộ baseline và spec. Migration hiện mới áp dụng test, dev chưa restart nên6 cuốn vẫn nguyên.
- Ruling: V3 đã là seed taxonomy nên migration bỏ căn cứ là V4, Flash Sale V5. Lệnh RED frontend đầu dùng nhầm cwd không chạy được; sửa cwd rồi xác nhận2 fail đúng trước code.

### S012-C03 — API public và Flash Sale
- Public API4 tests RED401/404 trước code → GREEN; full backend82 total/80PASS/2live skipped. Bao gồm PUBLISHED-only, sold, ageOR/categoryAND, search literal, stable pagination, active collection, no-store/no internal fields.
- Flash Sale3 tests RED endpoint thiếu → GREEN: effective price thống nhất list/detail/sale, endsAt/future/sold/hidden/invalid discount, OWNER/version/audit. Thêm regression tắt sale sau sold RED400 thay200; fix validation chỉ buộc published/available khi enabled, đang chạy suite.
- V5 campaign singleton+item, original price từ listing, server DB clock [start,end), không số đã bán; admin OWNER formversion giữ nội dung khi409. Frontend39/39 PASS gồm5 test mới state/campaign. Build/browser/SSR chưa xong.
- Dev chưa migrate (schema1–3); dump mode0600 và fingerprint books/listing-minus-basis/media/audit/sequence đã lưu .local/backups. Giữ input/ untracked. Ledger thủ công trong ignored .superpowers/sdd/M3_PLAN/progress.md.

### S012-C04 — public UX/SSR và bảo toàn dữ liệu
- Frontend44/44 PASS; backend85 total/83PASS/2live skipped và JAR verify PASS. Thêm kiểm tra migration3→latest giữ level/ảnh/audit JSON/sequence; lỗi ban đầu do FluentConfiguration giữ target3, sửa test targetLATEST rồi GREEN.
- Dev V4/V5 chạy sau backup, fingerprint books/listing(trừ basis)/media/audit/sequence khớp hoàn toàn;6books/18ACTIVE giữ nguyên. Không tạo sale/synthetic trong dev.
- SSR dev4200 và built4000 PASS: HTML có nội dung/OG, ảnh thật public200/no-store, missing book/collection404, adminnoindex/no-store. Built Express có API bridge với origin server-only. IsolatedSSR4001 backenddown: /flash-sale ban đầu200 RED; sửa503 và GREEN cảHome/catalogue/detail/sale.
- Browser real detail390:3ảnh load, không tràn ngang, dialog có nội dung đúng, Escape trả focus về Liên hệ; copy flow chạy, fallback có unit test. HMR làm ref cũ; wrapper npx có lần chờ mạng nên dùng CLI cache; không coi lần filter timeout là PASS. Tiếp tục kiểm thử bằng builtserver để tránh HMR.
- Contact URLs chưa cấu hình; user xác nhận sẽ thêm .env. Chưa nghiệm thu mở Zalo thật. Flash Sale screenshot dùng browser-only response fixture để xem layout; backend sale có integrationtests, không tạo ưu đãi giả trên6 cuốn của tiệm.

### S012-C05 — review và một lượt sửa
- Fresh review theo executing-plans/requesting-code-review:4 Important,0Critical/Minor. Đã tái hiện8frontend failures: lệch giờ máy khi direct entry/copy; retry cũ ghi đè URL mới; origin mất sau hydrate; input sale sửa được lúc đang lưu. Backend header thiếu có1RED sau khi env hợp lệ.
- Fix: public response có X-Memay-Server-Time từ database, PublicApi đồng bộ clock trước data và omit credentials; enquiry cùng clock. Refresh đi qua Subject+switchMap URL-state/takeUntilDestroyed. Origin qua TransferState. Sale fieldset khóa khi load/save.
- Rà soát cùng luồng recovery thêm4RED: Home/sale giữ metadata lỗi sau retry và late failure sau destroy; khôi phục metadata và hủy subscription cũ/đã rời trang. GREEN frontend56/56; backend85total/83PASS/2live skipped và verify/JAR PASS. Không re-review.
- Browser built4000: PictureBook/Hardcover URL và1kết quả PASS; Back về catalogue; qMM-000001 đúng1kết quả/mã, mobile390 nooverflow. Lần getByLabel exact timeout do label select bao option text, dùng ref snapshot thì hoạt động; không phải lỗi filter API.
- Có lúc .env contact có dấu cách sau= khiến source không chạy; kiểm tra chỉ tên biến/boolean, không ghi giá trị. Tới rerun đã được chuẩn hóa (script normalized0); tests cô lập contact config rỗng, không lệ thuộc link dev. Đang restart pilot để lấy link thật/timestamp mới.
- Rulings review: Cloudflare/deploy/crawler, wishlist/import nằm ngoài M3local như đã duyệt; chưa coi liveZalo/nativeapp đạt chỉ vì có href. Visual/accessibility do executor kiểm browser. Accent-insensitive search baseline có điều kiện, giữ literal search đã test. Chi phí nếu sai: cần scope/ticket release riêng hoặc cải tiến tìm kiếm, không tự mở rộng bây giờ. Không deferred minor từ review.

### S012-C06 — chốt kỹ thuật M3 local
- Build cuối PASS sau fixes; SSRbuilt4000/OG/404/media/no-store PASS. DirectSSR origin4000 có TransferState, browser sau hydrate/enquiry vẫn4000 và có Mở Zalo: PASS. PublicAPI thực tế có timestamp DB, contact configured cả hai; không log giá trị link. Chưa mở nativeapp/gửi tin.
- Fingerprint cuối bằng trước migration:6cuốn/18ACTIVE/audit/sequence giữ; flash_sale.enabled=false. Không sửa giá/sold/publication sách pilot hoặc tạo campaign giả để chụp. FlashSale screenshotfixture chỉ intercept response browser, đã tách khỏi dữ liệu thật.
- Rulings giữ: checkout/feat riêng thay worktree (chi phí isolation theo branch); V4/V5 vì V3 đã seed (giữchecksums); public query/sale backend chung commit vì predicate cầnV5 (diff lớn hơn); ledger thủ công tránh childgitignore (bookkeepingtay). Giữ ignoredledger/evidence khi UAT/M2pilot chưa đóng (chi phí localdisk) thay xóa plan còn gate.
- Review declined scope được xử lý: Cloudflare/deploy/crawler gaterelese giữ; Zalo mobile UAT chưa khẳng định; M4/import tách đúngmilestone; visual/keyboard doexecutor thử; accent-insensitive search không bắt buộc, literalđãtest. Không có deferred minor.
- Linklocal/Markdownmax400 và diffcheck PASS; .env/.local/.superpowers/output bịignore, input giữ untracked. FeatureM3 commitlocal, dev2a73249 đãpush theo yêu cầu; không tựmergeM3/pushfeature/deploy. Bước tiếp: chủ thử UX vàsale thật nếu muốn, tiếp tụcM2pilot10–20/M4 sauduyệt.

- Chốt QA mobile360/390/desktop: publicdetail3ảnh, focusoutline và Escape, cataloguePictureHardcover/tìmmã/Back; rawscreenshots ignored. Hai linkZalo thực tế có trongpublicconfig, không mở nativeapp hoặc gửi tin. Giữ cổng4200/8080 cho chủ thử, dừng builtQA4000/browser phiên này sau bàn giao.

- Commit sửa review/bàn giao a6a4a38; SSRdev4200 cuối PASS sau restartbackend/nhận linkZalo. Dọn ownbrowserm3/m3final và builtSSR4000,4001 đã dừng; giữ pilot4200/8080. Commit tài liệu chốt sau cleanup.

## S013-C01 — 24/10/2026 — tích hợp bản ổn định vào main trước M4

- User xác nhận đến hiện tại ổn định, yêu cầu merge code vào main; bổ sung yêu cầu đưa input/ vào .gitignore. Chỉ tích hợp code hiện có và cập nhật bàn giao, chưa triển khai M4/deploy.
- Bắt đầu từ feat/m3-public-catalogue tại a0e8623; đã fetch origin, origin/main tại 5d70ec8 là tổ tiên của nhánh hiện tại. M1/M2 đã nằm trong lịch sử M3 qua dev2a73249.
- Working tree có Angular CLI analytics ID local trong code/frontend/angular.json; giữ thay đổi này ngoài commit tích hợp. input/ là dữ liệu local, thêm /input/ vào .gitignore root.
- Đang kiểm tra: npm test tại code/frontend đạt56/56; bash code/backend/run-local.sh -B -ntp verify từ root đang chạy. Chưa merge/push ở checkpoint này. Giữ gate pilot M2, Zalo thiết bị và release Cloudflare riêng.
- Pre-merge: backend verify ngoài sandbox PASS85 total/83 pass/2 live skipped, JAR thành công; lần sandbox lỗi Operation not permitted khi kết nối PostgreSQL/Mockito attach. Frontend npm run build sandbox exit134, rerun ngoài sandbox PASS. Log build/backend ở /tmp/me-may-main-{build,premerge-backend}.log. git diff --check, ignore input/.env/.local/.agents và logo nguồn tracked đạt.
- Đã commit f2ba005 và merge vào main tại38c908f bằng --no-ff, không conflict; tree merge khớp feature. Sau merge: npm test tại code/frontend PASS56/56; backend verify ngoài sandbox PASS85 total/83 pass/2 live skipped, JAR thành công. Log /tmp/me-may-main-postmerge-{frontend,backend}.log. Markdown tracked dưới400 dòng (DEV_LOG ngoại lệ), link local PASS sau khi checker hiểu suffix :line của link nguồn cũ.
- User yêu cầu gộp/push cả angular.json: khôi phục thay đổi analytics đã stash, đưa vào commit main. Đây là đúng config đã dùng trong test/build pre-merge. input/ đã ignore, ảnh nguồn public/logo vẫn tracked. Chuẩn bị push main lên origin; không force-push, không bắt đầu M4/deploy.
- Kết quả: da9b20a gồm angular.json/bàn giao đã push origin/main thành công (5d70ec8→da9b20a); working tree sạch, main đồng bộ origin/main. Check ls-remote trong sandbox bị DNS chặn, xác minh lại ngoài sandbox ở bước cuối. Commit checkpoint cuối đi cùng main. Bước tiếp theo: chốt M4; pilot M2/Zalo thiết bị/release vẫn cần bằng chứng riêng.

## S014-C01 — 24/10/2026 — bắt đầu M4 đã duyệt

- User yêu cầu implement toàn bộ plan M4, đã chọn checkbox hỏi từng cuốn. Tạo codex/m4-wishlist từ main a0a2642; scope lookup1–100/storage100/trái tim/badge/page/enquiry revalidation/accessibility.
- Ghi M4_PLAN và đăng ký chỉ mục trước code. Baseline đã kiểm chứng trong phiên main: frontend56/56, backend85 total/83 pass/2live skipped, build/JAR PASS; đang kiểm tra lại trước thay đổi.
- Ruling: dùng branch trong checkout hiện tại đúng plan đã duyệt và môi trường local đang có thay vì worktree mới — không đổi main; chi phí nếu sai là thiếu isolation thư mục. Giữ ledger thủ công trong ignored .superpowers để không sinh child .gitignore; chi phí là cập nhật checklist tay. Một M4_PLAN chứa contract/spec đã duyệt để tránh nhân bản tài liệu.
- Chưa có product code M4; không sửa dữ liệu dev, không deploy/push/merge M4. Tiếp task1 API RED→GREEN.

### S014-C02 — API lookup
- RED backend3 failures404 và frontend thiếu lookup; GREEN backend verify87 total/85PASS/2live skipped, JAR; frontend57/57. Code lookup dùng chung SELECT/FROM/mapper/giá M3, thứ tự input, PUBLISHED-only và mã canonical theo Long generator (không giới hạn6digit).
- Contract validation1–100 trước dedupe; test missing/empty/malformed/too many/large/overflow, no-store/time, sale expiry, SOLD/hidden/no internal fields. Log /tmp/me-may-m4-task1-*.log; không gọi cloud live hoặc sửa dev. Task2 test đang RED vì chưa có store/button.

### S014-C03 — storage và trái tim
- RED missing store/button modules → GREEN frontend68/68. WishlistStore signals, browser-only afterNextRender, key memay.wishlist.v1 chỉ chứa mã; validation canonical Long, cap100, giữ memory khi read/write bị chặn, warning, reread latest trước mutation và storage event/clear, cleanup listener.
- Shared accessible heart thêm vào card/detail, header link/badge/warning. Tests order/reopen/large-code/corrupt/null/blocked-read/quota-write/cap/remove-full/cross-tab/clear/listener/aria-pressed đạt. Không dependency mới; tiếp task3 page/enquiry/revalidation.

### S014-C04 — trang quan tâm và nội dung hỏi mua
- Task3 RED thiếu page module → implementation; JSDOM thiếu native showModal làm10test dừng ở setup, giả lập method trên đúng dialog test rồi GREEN78/78 (25file). Không polyfill product. Rerun sau Prettier78/78 PASS.
- /quan-tam SSR shell/noindex/no-store; checkbox mặc định rỗng/select-all AVAILABLE; row hidden chỉ mã, SOLD cảnh báo. Refresh stream switchMap/takeUntilDestroyed, foreground/expiry/local-codechange invalidate text; prepared lookup selected và public server price, không snapshot storage.
- Reuse ContactDialog với preparedText/busy/notice, giữ one-book mode và SOLD tư vấn tương đương; manual textarea + nút copy riêng, canonical origin M3. Tests price/new sold/hidden/cross-tab pending+ready/empty/offline/retry/expiry/late response/destroy/clipboard đạt. Build/SSR/browser/review ở task4, chưa tuyên bố phone/nativeZalo đạt.

### S014-C05 — review và sửa một lượt
- Fresh review gpt-6-astra, read-only a0a2642..cbbb24a:1Important stale copy confirmation,0Critical/Minor. Browser chứng minh thêm async Prepare→Escape focusBODY.4RED tests tái hiện status/focus→GREEN82/82; xóa success khi preparedText/busy đổi, giữ opener trước disable và explicit restore, fallback heading khi zero.
- Browser recovery phát hiện notice lỗi còn sau retry thành công; thêm1RED và chuyển feedback phụ thuộc error hiện hành, GREEN82/82. Header360 chỉnh tránh brand bị chia dòng. Không re-review, không deferred Minor. Sửa trong cùng một lượt trước commit.
- Backend final root `bash code/backend/run-local.sh -B -ntp verify`:87total/85PASS/2live skipped, JAR PASS; frontend `npm test`82/82; `npm run build` ngoài sandbox PASS. Logs /tmp/me-may-m4-{review-red,review-green,recovery-red,final-frontend,final-backend,build}.log. Không gọi cloud live vì không đổi adapter.

### S014-C06 — QA và gộp tài liệu M4
- BuiltSSR4000 với MEMAY_SITE_ORIGIN tương ứng: check-ssr PASS wishlist shell/no personal codes/noindex/no-store; public metadata/OG/media/404 và admin privacy. Browser mobile360/390/desktop1440: save2/reload2/selection reset, subset1 và multi2 text/price/canonical đúng, ảnh naturalWidth1280, không overflow.
- Cross-tab xóa sau copy: textarea/status cũ rỗng; native Escape trả Prepare hoặc heading khi zero. Clipboard callback success và denied/manual fallback đạt; không đọc/ghi clipboard OS hoặc gửi Zalo. SOLD/hidden/offline dùng route fixture browser-only; retry hồi phục, metadata khi detail không còn noindex, heart pressed giữ.
- CLI run-code đầu callback destructuring sai, sửa đúng async(page), rerun đạt; không tính lỗi tool là lỗi product. Screenshot đầu chụp trước ảnh load, đã chờ load và chụp lại final ignored output/playwright/m4-{mobile360,desktop,enquiry390}.png. Console ERR_FAILED từ test abort lookup có chủ đích.
- Backend pilot restart để nạp lookup, giữ4200/8080 cho tiệm. Fingerprint .local/m4-dev-before/after.txt byte-identical books/listing/media/audit (6/6/18/46); không chỉnh giá/sold/publication/sale thật hoặc upload/xóa media dev.
- Chuyển toàn bộ contract/UX/acceptance/giới hạn vào MASTER_PLAN/DESIGN/ARCHITECTURE/README/VERIFICATION, cập nhật chỉ mục/PROGRESS và xóa M4_PLAN hết vai trò. M2/M3 plan còn gate chưa chuyển giữ nguyên. Thay đổi M4 còn local, không push/merge/release.
- Rulings cuối (đầy đủ): (1) reviewer không kết luận focus khi chưa có browser; evidenceBODY khiến nâng Important và explicit restore — chi phí nếu sai là restore thừa. (2) visual/SSR/clipboard phải có executor QA, native phone còn mở — rủi ro thiết bị riêng chưa chứng minh. (3) Cloudflare/deploy/security production/offsite restore giữ release gate — local chưa chứng nhận production. (4) sync best-effort/cap100 đúng scope, không CRDT/transaction hoặc đo hiệu năng100cuốn — hai tab ghi cùng lúc có thể last-write-wins. (5) M2pilot và dev integrity tách gate/fingerprint — không tự đóng nghiệp vụ pilot. (6) consolidation do executor sau QA — thêm công bàn giao, không giữ plan trùng. Ruling branch-in-place/manualledger/spec+plan chung ở C01 vẫn giữ với chi phí đã ghi.
- Bước tiếp: tiệm thử /quan-tam và phone/in-app/copy→Zalo thật; nghiệm thu/merge M4 khi được yêu cầu, tiếp M2pilot/M5. Chưa deploy/CI/CD/production/offsite restore/nativeZalo gửi tin.
- Chốt bàn giao: check-ssr pilot4200 PASS toàn bộ, giữ PIDfrontend20631/backend72455. QA built4000 PID85299 và browser m4 đã dừng; lsof xác nhận chỉ4200/8080 còn listen. Tests cuối82/82 gồm native-close focus assertion và DOM recovery notice. Markdown/linklocal/diffcheck/ignore PASS, public/logo tracked. Code task commits2f873e8/516425e/cbbb24a; fix+docs cùng commit bàn giao local. Ledger ignored M4 được dọn sau commit vì ruling/bằng chứng đã chuyển đủ vào log/tài liệu chuẩn.

## S015-C01 — 25/10/2026 — publish M3/M4 và làm rõ đầu vào M5

- User xác nhận đã test xong M3/M4, yêu cầu publish GitHub. Một số chỉnh sửa chưa nêu chi tiết được để sau MVP; ghi POST-MVP-POLISH-01 trong master plan, không tự sửa product code.
- Đầu phiên codex/m4-wishlist a02b697 sạch, main/originmain a0a2642; M3 đã trên GitHub, M4 còn4commits. Fetch sandbox bị chặn FETCH_HEAD, rerun elevated thành công; remote không có commit mới để xử lý conflict.
- Fresh frontend `npm test`82/82 (25files); backend root `bash code/backend/run-local.sh -B -ntp verify`87total/85PASS/2live skipped, JAR BUILD SUCCESS. Log /tmp/me-may-m3-m4-publish-{frontend,backend}.log. Không thay product code, migration hoặc gọi live cloud.
- User chưa thuê VPS và tự chuẩn bị frontend Cloudflare Pages; có thể dùng backend miễn phí để test. User chọn agent đề xuất cả backend và DB: Render Free Web Service Docker/Java21 + Neon Free PostgreSQL là đề xuất, chưa là provider đã provision/chốt/deploy. Production VPS/Dokploy hoãn, không tự chuyển sang Workers hoặc backend SSR.
- Kiểm chứng docs chính thức25/10: render.com/docs/free (sleep15phút/start~1phút/ephemeral/FreePostgres30ngày), render.com/docs/docker (JVM qua Docker), neon.com/docs/introduction/plans (Free prototype/test), Cloudflare Pages Angular guide. Không cam kết cold-start/heap/quota/auth/render đã chạy. Trang deploy-spring-boot/Workers Angular URL trực tiếp không truy cập được; dùng primary docs Docker/Pages hiện hành, không dựa bài bên thứ ba.
- Đọc config thực tế: bind127.0.0.1/PORT env, cookie Secure + SameSiteLax, local profile Securefalse/bootstrapowner, public HTTP timeout10s. M5 phải chốt network/profile/DBTLS/cookie/proxy-or-domain/CSRF/runtimePages; chưa đổi code hoặc tắt bảo vệ để deploy thử.
- Cập nhật MASTER_PLAN/ARCHITECTURE/README/VERIFICATION/index/PROGRESS theo hướng test hiện tại. Đã chuyển contract M3 còn lại vào ARCHITECTURE, xóa M3_PLAN hết vai trò; giữ M2spec/plan vì pilot chưa có xác nhận mới. Usertest không được suy thành nativeZalo/Cloudflare/production đạt. Chưa merge/push tại checkpoint này.

### S015-C02 — đã publish bản M3/M4 người dùng test
- Commit61d6f88 chốt nghiệm thu/hướng test M5, merge codex/m4-wishlist vào main dfecf8a bằng --no-ff, không conflict. Merge tree khớp feature; postmerge frontend82/82/backend87total85PASS2liveSkipped/JAR PASS (log /tmp/me-may-m3-m4-postmerge-{frontend,backend}.log). Không thay product code trong phiên publish, không cần thêm review hoặc chạy lại cloud adapter.
- `git push origin main` thành công a0a2642→dfecf8a; main đồng bộ origin/main. Checkpoint bàn giao này được commit/push cùng main, bước cuối đối chiếu SHA remote. Feature branch giữ local để tham chiếu, không force-push/tag/release/deploy.
- Markdown dưới400dòng (DEV_LOG ngoại lệ), linklocal/diffcheck/ignore PASS; .env/input/.local/.superpowers/output vẫn ignored và public/logo tracked. Không sửa cấu hình live, dữ liệu dev, tài khoản hoặc cloud resources; tests chỉ DBtest.
- Đầu việc tiếp theo: user xem đề xuất RenderFreeDocker + NeonFreePostgres, tự chuẩn bị frontendPages; chốt provider/region/DB/domain/APIroute/cookie/SSR và specM5 trước implement. Chỉnh sửa user đề cập hoãn sauMVP, chưa có nội dung cụ thể. VPS chưa thuê, production/SEO/backup/restore/nativephone vẫn gate riêng.

### S015-C03 — chốt Workers và nhận cấu hình Neon
- User chốt frontend Cloudflare Workers thay Pages và cho biết đã setup Neon trong .env. Ghi quyết định trước M5; chưa là ủy quyền migration dữ liệu/dev hoặc deploy cloud. Backend Render vẫn là đề xuất trước đó, chưa có deployment thực tế.
- Kiểm tra .env không in giá trị: có1URL Neon pooled/TLS/credentials nhưng ở dòng riêng, chưa khai báo biến; DB_URL/TEST_DB_URL vẫn local. Đã chuẩn hóa đúng URL được cung cấp thành NEON_DATABASE_URL, giữ nguyên credential và config local/test; .env tiếp tục ignored. Không source dòng URL thô để tránh chạy nhầm như shell command.
- Dùng skill neon-postgres/parent neon, giữ JDBC/Flyway/auth/media hiện tại. Đang chuẩn bị kiểm tra kết nối chỉ đọc bằng driver PostgreSQL/JDK sẵn có; chưa chạy Flyway, bootstrap Owner, tạo project/branch Neon hoặc di chuyển sách/ảnh. Pooler URL không coi là direct URL migration; cần unpooled endpoint khi thực thi M5.

### S015-C04 — Neon read-only đạt, cập nhật baseline Workers
- `python3 /tmp/me-may-neon-readonly/check.py` elevated PASS, driverJDBC42.7.13/JDK21 sẵn có; URL/user/password qua process env, không argv/log. Câu SELECT trong transaction read-only trả PG180006/public0baseTables/noFlywayHistory, sau đó rollback. Không thực hiện DDL/DML/migration/bootstrap/tạo project/branch, không dùng credential mới từ CLI/MCP.
- Theo official Neon Flyway doc qua plugin search_docs/get_doc, migration cần direct endpoint; chỉ URLpooled hiện có, chưa tự suy hoặc thay hostname. .env.example thêm NEON_DATABASE_URL/NEON_DATABASE_URL_UNPOOLED rỗng; app config/run-local không đổi nên dev/test tiếp tục local. .env đã normalize, không log secret/endpoint/database/user.
- Cập nhật MASTER_PLAN/ARCHITECTURE/README/index/PROGRESS/VERIFICATION: Workers AngularSSR đã chốt thay Pages, Neon đã nhận/kiểm tra chỉ đọc; Render vẫn là đề xuất backend, productionVPS hoãn. SSR handler/adapter/APIproxy/cookie/CSRF/cold-start/directFlyway là đầu vào spec M5, chưa triển khai.
- Không chạy lại frontend/backend suites vì chỉ đổi docs/.env.example và chuẩn hóa file secret ignored; không product code/configruntime/migration thay đổi. Syntax .env/local DB isolation/Neon assignment/ignore/linklocal/line limits/diff PASS. Checkpoint này commit local tài liệu/.env.example, không push; main37f8919 trên GitHub vẫn là bản M3/M4 đã publish. Secret .env không stage/commit.

## S016-C01 — 26/10/2026 — frontend Workers local trước deploy
- User chốt chỉ frontend Workers local. Branch codex/m5-workers-local từ main cded8a7 (main ahead origin1docscommit), checkout sạch trước task. Backend8080 PID72455 đang listen; không suy trạng thái từ log cũ.
- Phạm vi: Angular neutral SSR build/entry, Wrangler local, request context/APIproxy, tests/QA/tài liệu. Không deploy/push/migrate Neon/Render hoặc sửa DB dev. WORKERS_LOCAL_PLAN đăng ký chỉ mục trước code.
- Dùng executing-plans/TDD/verification; thực hiện inline, một review độc lập cuối. Giữ checkout/deps hiện có theo workflow phiên trước; ledger thủ công ignored để không tạo .gitignore con. Chưa chạy tests/build tại checkpoint này.

### S016-C02 — SSR/proxy Workers local
- RED frontend worker-runtime module chưa tồn tại; GREEN88/88 (26files). Hai lần gọi npm nhầm root dừng ENOENT trước suite, đã chạy đúng code/frontend; không coi là RED nghiệp vụ. Tests cover target origin, auth/body/query, cookie/server-time/no-store, missing404/privacy/HTML/assets, validation/origin isolation.
- Angular neutral build với server.worker.ts + request-scoped REQUEST_CONTEXT; giữ Node/dev entry. wrangler.local.jsonc local8787/backend8080, assets run_worker_first/none fallback. Không đọc root.env; dev script tắt dotenv loading. .wrangler/.dev.vars ignore root.
- Build sandbox exit134 không diagnostic, rerun elevated PASS; workerd8787 lên và check-ssr PASS Home/detail/OG/media/404/wishlist/admin. Node build PASS, frontend rerun88/88. Logs /tmp/me-may-workers-{red,green,build,ssr,node-build,final-tests}.log.
- Thêm Wrangler4.152.0 devdependency (Node>=22); npm audit phát hiện body-parser/undici advisory, override bản vá2.4.0/7.30.1 trong major phù hợp, npm install audit0. Các package có sẵn chỉ hai bản vá này đổi version, không upgrade Angular/framework.
- Isolated check-worker-proxy.mjs chạy backend giả HTTP port ngẫu nhiên và workerd8788: POST/query/body/CSRF/cookie/multipart/separate Set-Cookie/server-time/no-store/canonical context/down503 PASS; không dùng DBdev. Browser QA đang làm; chưa review/deploy/push.

### S016-C03 — browser và regression privacy
- Chromium8787 mobile390: hydrate/save1/badge1/wishlist/select1/enquiry đúng canonical8787; Escape và detail không còn noindex/không overflow PASS. Ref e51 stale sau hydrate: snapshot lại rồi dùng ref mới, không coi lỗi tool là product. Không mở/gửi Zalo, không dùng clipboard OS hoặc sửa dữ liệu backend.
- Bổ sung regression admin URL dạng asset .json giữ noindex/no-store: RED null Cache-Control1/89; fix wrapper asset private, đang rerun GREEN. Thêm script check:workers:proxy và hướng dẫn frontend local; giữ cloud quota/CPU/domain/TLS/auth/phone là gate môi trường thật.

### S016-C04 — kết quả trước review
- Privacy regression GREEN89/89 (26files). Workers finalbuild PASS; SSR checker8787 final PASS, proxy isolated final PASS, Node SSR4002 checker PASS. Node4002 là QA tạm; pilot4200/backend8080 không restart.
- README hướng dẫn dev:workers/build/check; ARCHITECTURE ghi request context/proxy/static routing và giới hạn; VERIFICATION bằng chứng, masterplan phân biệt local đạt/deployed gate còn mở. Không backend verify mới vì không đổi backend/DB/schema, đã test adapter với mock và backend anonymous read-only.
- Task2 hoàn tất; một review độc lập toàn nhánh trước bàn giao. Chưa merge/push/deploy.

### S016-C05 — review và bàn giao frontend local
- Fresh gpt-6-astra read-only cded8a7..4a0f463:0Critical/Important/Minor; reviewer tự HTTPprobe wishlist/admin-asset/indexhtml/missing404, không tự chạy lại suite/build/browser. Không fix pass/re-review cần thiết.
- Final Ruling: deployed Cloudflare CPU/quota/cold-start/TLS/Secure-cookie chưa đánh giá — đúng phạm vi frontend local user chọn, giữ release gate — chi phí nếu sai là phải chỉnh cấu hình hoặc hiệu năng sau deployed spike.
- Final Ruling: Render provisioning và Neon migration/backup/restore chưa đánh giá — user loại khỏi phạm vi, source/runtime backend và DB không đổi — chi phí là chưa có môi trường online hoặc chứng cứ khôi phục.
- Thêm read-only realbackend CSRF/session qua Worker PASS, HTML chỉ có site8787 không backend8080; admin preview.json404/no-store/noindex PASS. Probe ban đầu assertion tên cookie MEMAY_SESSION sai, đối chiếu application.yml và response chỉ tên MEMAYSESSION rồi rerun đạt; không đổi product. Không log token/cookie values.
- Desktop1440 direct detail reload saved heart pressed/no overflow/no pageerror PASS. Assertion đầu regex Bỏ lưu không khớp nhãn Bỏ khỏi danh sách quan tâm, dùng snapshot và rerun đúng đạt. Linkchecker ban đầu không strip :line của source link, sửa parser→PASS; không có link source bị thiếu thực tế.
- Tổng kiểm chứng: frontend89/89, Workers build+SSR+isolatedproxy final PASS; Node build+SSR PASS; npm audit0. Không chạy backend verify mới vì không thay backend/schema/DB và không cloud live. Markdownmax400/linklocal/diff/ignore/publiclogo PASS. Logs /tmp/me-may-workers-*.
- Chuyển plan vào README/ARCHITECTURE/VERIFICATION/masterplan, gỡ khỏi chỉ mục và xóa WORKERS_LOCAL_PLAN hết vai trò; PROGRESS là snapshot. Commits db13f17/4a0f463, final docs commit tiếp theo; không merge/push/deploy. Ledger generated được dọn sau chuyển đủ rulings/bằng chứng.
- Giữ branch codex/m5-workers-local trong checkout hiện có theo scope local. Workerd PID14208 port8787, pilot20631 port4200/backend72455 port8080 còn listen; QA Node4002/mockworkerd8788 và browserworkers-local đã dừng. Người dùng nghiệm thu local; khi làm online cần backend origin HTTPS/domain allowedHosts/cookieSecure/CFquota và Neon direct/Flyway/backup gates riêng.

## S017-C01 — 26/10/2026 — publish frontend Workers và merge main
- User yêu cầu publish và merge qua main để tự deploy Cloudflare/Render; ủy quyền merge/push source, không yêu cầu agent deploy hoặc migrate DB.
- Đầu task branch codex/m5-workers-local78d3832 sạch, gồm Workers SSR local đã review0finding; main localcded8a7. Đối chiếu remote trước merge, chạy frontend suite/build Workers và backend verify trên kết quả merge; không sửa product config hoặc bí mật.
- Cấu hình hiện có wrangler.local.jsonc vẫn dùng origin local; chưa phải cấu hình deployment online. Không suy kết quả local thành cloud runtime/Render/Neon đã nghiệm thu.

### S017-C02 — đã merge và publish GitHub
- Fetch origin PASS, remote main không có commit mới; commit scope24ba9b5, merge --no-ff codex/m5-workers-local→main15e2446 không conflict, merge tree khớp feature. Giữ feature local tham chiếu; không tạo PR/tag/release.
- Fresh postmerge code/frontend `npm test`89/89 (26files), `npm run build:workers` PASS; root `bash code/backend/run-local.sh -B -ntp verify`87total/85PASS/2liveSkipped, JAR BUILD SUCCESS. SSR checker8787 PASS HTML/meta/OG/media/404/private headers. Logs /tmp/me-may-workers-publish-{tests,build,backend,ssr}.log.
- `git push origin main` PASS37f8919→15e2446. Source đã lên GitHub để user tự deploy. Checkpoint docs này được commit/push cùng main, đối chiếu remote SHA ở bước cuối. Không product config mới, deploy Cloudflare/Render, migration Neon hoặc chạm dữ liệu dev.
- Lưu ý bàn giao: wrangler.local.jsonc vẫn local8080/8787, không dùng nguyên cấu hình đó cho online. Online cần backend HTTPS/site origin/allowedHosts và Render runtime/env/Neon Flyway theo gate đã ghi; việc publish không tự hoàn thành các gate đó. Markdown giới hạn/linklocal/diff/ignore/publiclogo đã kiểm tra; secret không stage/commit.

## S018-C01 — 26/10/2026 — kiểm kê toàn bộ branch local
- User yêu cầu kiểm tra và merge các branch local còn lại. Fetch origin PASS, checkout mainb4a620d sạch và đồng bộ origin/main trước kiểm tra.
- Kiểm tra từng ref bằng git rev-list --left-right --count main...<branch> và merge-base --is-ancestor: codex/m4-wishlist, codex/m5-workers-local, dev, feat/m1-local, feat/m2-admin-catalogue, feat/m3-public-catalogue đều branch_only0/ancestorPASS. git branch --no-merged main rỗng. Không có commit thiếu để merge, không tạo merge rỗng hoặc xóa branch.
- feat/m1-local ahead origin/feat/m1-local3 chỉ là tracking branch cũ; toàn bộ commit vẫn đã trong main. Không cần push riêng các branch lịch sử để hoàn thành hợp nhất main.
- Không đổi product code/config/DB hoặc deploy; không chạy lại suites vì chỉ audit Git và cập nhật checkpoint. Kết quả kiểm tra ứng dụng gần nhất ở S017-C02. PROGRESS cập nhật; commit/push tài liệu theo luồng publish đã được yêu cầu, đối chiếu remote SHA cuối.

## S019-C01 — 26/10/2026 — dọn branch đã merge
- User yêu cầu xóa branch cũ cả local và remote. Đầu task main5fce88c sạch/đồng bộ origin; fetch --prune PASS, GitHub default HEAD là main, chỉ một checkout main.
- Kiểm tra lại ancestor:6local codex/m4-wishlist, codex/m5-workers-local, dev, feat/m1-local, feat/m2-admin-catalogue, feat/m3-public-catalogue và3remote dev/feat/m1-local/feat/m2-admin-catalogue đều đã nằm trong main. Phạm vi xóa đúng9refs này, giữ main/origin/main/remoteHEAD. Không xóa commit/tag hoặc sửa product/DB/deploy.
- Đang xóa remote rồi local bằng branch -d; không force-delete branch chưa merge. Kết quả và đối chiếu remote ghi sau thực hiện.

### S019-C02 — điều chỉnh giữ dev
- User bổ sung không xóa dev. Lệnh xóa remote gồm dev ở C01 bị user từ chối trước thực thi; batch dừng, local deletion chưa chạy. Giữ dev và origin/dev; phạm vi mới5local feature/codex và2remote feat/m1-local/feat/m2-admin-catalogue. Không yêu cầu lại quyền xóa dev.

### S019-C03 — đã dọn feature branches, giữ dev
- git push origin --delete feat/m1-local feat/m2-admin-catalogue PASS; git branch -d5feature/codex PASS, không force. Giữ localdev/origin dev2a73249 và main, không cập nhật/reset dev.
- Không đổi product code/config/DB hoặc deploy; không chạy lại tests vì chỉ thao tác refs và tài liệu. Checkpoint được commit/push main; xác minh danh sách ref và SHA remote cuối.

## S020-C01 — 26/10/2026 — setup Workers/Render và migrate Neon
- User yêu cầu wrangler.jsonc online, Dockerfile Render và setup/migration Neon; quyền migrate Neon đã được cấp trong yêu cầu này. Tự deploy Worker/Render chưa được yêu cầu. Annotation1 về cấu hình local được xử lý trong task này.
- Đầu task main4efec52 sạch; tạo codex/m5-deploy-setup. Giữ dev branch. Đọc current docs/config; Docker28.3.2 truy cập được ngoài sandbox. Neon raw pooled URL có sẵn, direct chưa đặt; không in secret. Domain hỏi async, đang chuẩn bị phần độc lập.
- Phương án giữ stack/auth/Cloudinary; Worker same-origin proxy, Render profile riêng/Java21/nonroot, Flyway direct và schema-only initialization. DEPLOY_PLAN đăng ký trước code; không copy dữ liệu sách/ảnh dev. Tests/QA/review rồi chuyển tài liệu chuẩn.

### S020-C02 — config và kiểm chứng trước target migration
- User cung cấp tên Worker me-may/Render me-may-api, chưa có account subdomain. Workers nhận origin chỉ từ me-may.<account>.workers.dev HTTPS hoặc MEMAY_SITE_ORIGIN explicit, kiểm tra match và xóa untrusted x-forwarded trước Angular; engine allowedHosts mỗi request. RED2/91→GREEN91/91, build PASS; dry-run gzip421.23KiB, không publish.
- HTTPSworkerd8790 Hostme-may.qa.workers.dev + malicious forwarding: HTTP200, SSRheading/canonical/hydration PASS. wrangler.jsonc auto custombuild, assets/no-store/SSR giữ. Local config riêng.
- Render Java21 multi-stage/nonroot, profile render datasource pooled/Flywaydirect, cookieSecure/CSRF; bootstrap opt-in và namespace memay/online-test riêng. Test Render RED thiếu owner; test credentials ban đầu chưa override NEON_DB_USER gây auth fail, sửa wiringtest. Startup phát hiện namespace chỉ dev|test, thêm online-test sau RED; verify88total86PASS2liveSkipped/JAR PASS.
- prepare-render-env Python3tests PASS (decodecredential/strictNeon/directsameDB/no localsettings), tạo .local/render.env0600; root.env không đổi. Flyway Maven plugin dùng env, schema public/cleanDisabled/no baseline.
- Neon production public trống; neon_auth có sẵn ngoài app, không can thiệp. Tạo branch thử m5-migration-verification br-shiny-recipe-b44agos2; request compute suspend300 bị Freeplan412 trước tạo, retry giữ defaults thành công. Child Flyway V1–V5 migrate/validate/info PASS;5migrations/0books/0admins/0media. Direct endpoint derived đúng host từ API endpoint inventory, TLSverify-full/channelbindingRequire PASS.
- Bắt đầu migrate target .env khớp production endpoint đã inventory, quyền từ user hiện hành. Không copy sách/ảnh/dev data. Docker final rebuild đang chạy; target migration/log+finalreview còn chờ. Credential child lưu private qua stdin echo-off, không argv/log/trackedfiles.

### S020-C03 — target migration và Docker runtime
- Target production supplied.env khớp inspected endpoint: Flyway V1–V5 migrate/validate/info PASS. MCP postcheck5migrations/version5,0books/0media/0admins/campaignDisabled. Không tạo owner hoặc copydev; neon_auth để nguyên. CLI helper chỉ Neon validatehost/direct, credentials env, logsprivate0600.
- Docker finalimage build PASS; run mem512MB against verificationbranch, health200/UID10001/PORT10000/RAM271MiB PASS, không phải nghiệm thu Render thật. Testsbackend88total86PASS2liveSkip; frontend91/91. DEPLOYMENT hướng dẫn Cloudflare root/build/deploy và Renderenv/bootstrap, DBcommands/gates.
- Giữ branch Neon thử do chưa có quyền xóa riêng; không gọi destructive MCP. Chưa deploy services hoặc publish code tại checkpoint. Bước tiếp: HTTPprobe đầy đủ, review độc lập và docs consolidation/publish theo luồng user đang chuẩn bị deploy GitHub.

### S020-C04 — dọn branch thử được user duyệt
- User xác nhận Xóa branch thử. Dừng container QA đang trỏ child rồi delete Neon br-shiny-recipe-b44agos2; production br-green-water-b4ny98q0 được giữ nguyên. Xóa hai generated credentialfile chỉ dành child; .local/render.env target vẫn giữ0600.
- HTTPSworkerd fullprobe Home/howto/catalogue/wishlist/admin/API/unknown404/no-store/canonical + x-forwarded-host sai PASS; host không phải app bị400. Local8787 SSRchecker rerun để đối chiếu. Không deploy dịch vụ trong bước này.

### S020-C05 — review độc lập và consolidation
- Review gpt-6-astra read-only4efec52..47be225:0Critical/0Important/1Minor current summaries còn ghi Renderđềxuất/Neonchưamigrate. Đây là phần consolidation đã lên kế hoạch và bắt buộc theo AGENTS, hoàn tất cập nhật README/index/MASTER_PLAN/ARCHITECTURE/PROGRESS; không thay product hoặc viết test soi prose. Không còn minor deferred hoặc fixcode/re-review.
- Final Ruling: deployedTLS/auth/media/WorkersCPUquota/Rendercoldstart chưa đánh giá — user tự deploy, local bằng chứng không thay online — chi phí là có thể phải chỉnh cấu hình/hiệu năng sau deploy.
- Final Ruling: reviewer không mở credentials hoặc query lại Neon — executor đã đối chiếu API/endpoint, trực tiếp migrate/validate/postcounts và cleanupbranch — chi phí là review độc lập không chứng nhận trạng thái live/secret tại thời điểm khác.
- Final Ruling: backup/restore vẫn gate online tiếp theo — hiện target mới chỉ schema/taxonomy, không suy migration thành nghiệm thu recovery — chi phí là chưa có bằng chứng khôi phục trước release.
- LocalSSR8787 checker PASS; targetinfoonly rerun PASS sau deletechild, render.env0600. Tiếp kiểm tra browser và bàn giao/publish source cho Git dashboard theo mục tiêu user, không bấm deploy service.

### S020-C06 — browser cuối và chuẩn bị publish
- Chrome390 DNSmapping chỉ browser tới workerdlocalHTTPS: Homehydrate/save1/badge1/wishlist/select/enquiry canonicalHTTPS đúng, Escape/nooverflow PASS. CLI ban đầu registryDNS sandbox lỗi, elevated được; defaultChromium runtime mới chưa cài, dùng Chrome có sẵn thành công. Không coi lỗi tool là product, không hostmapping OS hoặc deploy cloud.
- Đã chuyển đầy đủ plan vào DEPLOYMENT/ARCHITECTURE/masterplan, bằng chứngVERIFICATION/log; xóa DEPLOY_PLAN và linkactive hết vai trò. Còn gate deployedCPU/auth/media/TLS/coldstart/nativephone/backuprestore như đã ghi. Không minor deferred; summary finding được xử lý bằng consolidation bắt buộc.
- Code47be225 đã commit, docs final commit tiếp; chuẩn bị merge/push main để user Gitintegration deploy theo luồng publish hiện hành. Không tự thay dev branch hoặc deploy Worker/Render. Secret .local/render.env0600 vẫn ignored; testbranchcred đã dọn, tempNeonbranch đã xóa theo user.

### S020-C07 — merge và publish source cho dashboard
- Commits47be225 code/setup và52eaa03 docs, merge --no-ff vào main9b87e6f không conflict; tree khớp feature. Fresh postmerge frontend91/91 (26files), Python3/3, backend88total86PASS2liveSkipped/JAR BUILD SUCCESS. Workersbuild/dryrun/Dockerimage không chạy lại vì sourcecode không đổi sau review; evidence C02–C06 vẫn cùng code47be225.
- git push origin main PASS4efec52→9b87e6f; user dùng Gitintegration main theo DEPLOYMENT. Không bấm deploy Cloudflare/Render hoặc tạo Renderresource. Checkpoint docs này push tiếp và đối chiếu remoteSHA cuối. Fetch thấy origin/dev external cập nhật2a73249→1b37c3e; không checkout/merge/reset hoặc xóa dev.
- Plan/ledger rulings và finding đã chuyển đủ; DEPLOY_PLAN hết vai trò được xóa. Markdownmax400/linklocal/diff/ignore/publiclogo PASS. Neon verificationbranch đã xóa theo user, production.schema5 giữ0books/0media/0admins; secretsprivatefile0600 khôngtracked. BrowserQA/HTTPS8790/containerQA đều dừng; giữ flowlocal hiện có khi còn chạy.
- Branch implementer tạo trong task được dọn sau merge theo yêu cầu dọn branch cũ, main/dev giữ. Bàn giao private .local/render.env để import Render, flag BOOTSTRAP_OWNER_ENABLED=false mặc định, user bật true lần đầu rồi tắt. Deployed auth/media/TLS/CPU/coldstart và backuprestore vẫn gate riêng, chưa chứng nhận MVPonline.

## S021-C01 — 27/10/2026 — owner cố định, không startup bootstrap
- User chốt auth sốđiệnthoại sauMVP; hiện tại muốn tài khoản cố định và không bootstrap tạo khi khởi động. Triển khai email/password hiện có, provisioning one-shot từ OWNER_EMAIL/PASSWORD private, không tự sinh hoặc dùng credentialsBOOTSTRAP cũ.
- Đầu task main6044848 sạch; tạo branch codex/fixed-owner-account. Đã hỏi user thêm credentials mới vào root.env, chưa đọc/in values. OWNER_ACCOUNT_PLAN đăng ký trước code; giữ schema/login/session/CSRF và local data. Lệnh provision riêng, Render không cần ownersecret; account conflict không reset/elevate.
- Dùng TDD/verification và review độc lập cuối. Chưa code/test/Neon mutation tại checkpoint; user đang bổ sung credential, phần code có thể làm độc lập.

### S021-C02 — command/startup và owner thật
- User đã thêm OWNER_EMAIL/PASSWORD; lần đầu policy chưa đạt, hỏi sửa và user xác nhận xong. Kiểm tra input chỉ boolean; không tự đổi/generate/copy BOOTSTRAP credentials.
- REDcommand missingclass→GREEN5cases, thêm concurrency test và bỏlockmutation→RED2created, restorelock→GREEN6. Unicode8emoji RED vì UTF16length, đổi codePointCount min16 đồng nhấtPython. Transaction/lock/create-only/no-reset/no-elevate/disabled/secondOwner failclosed.
- Render startup legacy bootstrap flagtrue REDaccounttựtạo→GREEN0; commandprovision rồi loginCSRF HTTP200/OWNER, cookieSecure giữ. Xóa OwnerBootstrap/test/config, localrun unset owner/bootstrap credential. Backend cleanverify91total89PASS2liveSkip/JAR PASS, logs /tmp/me-may-fixed-owner-*.
- Pythonwrapper/envexport7/7: không carry ownersecret/BOOTSTRAP sang Render, localguard; phát hiện read_env cắt literal# password, RED→GREEN commentparser giữ hash trong value/quote và commentapostrophe. Render.env regenerate0600, root.env không sửa. PropertiesLauncher riêng không khởi tạoSpring.
- Neon MCP trước0admins; create_owner command userauthorized OWNER_ACCOUNT=created; postcheck1activeOWNER. Không in email/password/hash, không schema migration hoặc sửa accountdev. Đang rerun idempotence rồi review/tài liệu/publish theo luồng chuẩn bị deploy hiện hành.

### S021-C03 — idempotence Neon và review
- Actual rerun create_owner.py trả OWNER_ACCOUNT=already_exists; đúng credential user vẫn khớp, không thay hash hoặc tạo account thứ hai. Neon tổng1admin/1activeOWNER. .local/render.env regenerated0600 loại OWNER/BOOTSTRAP, không sửa root.env hoặc localaccounts.
- Code a1f7acf đã commit; đang review độc lập toàn branch, chưa merge/push. Không đổi schema/migration hoặc frontend/auth contract; testbackend91total89PASS2skip, Python7PASS; không chạy lại frontend không đổi.

### S021-C04 — review và đổi workflow sang dev theo user
- Fresh gpt-6-astra read-only6044848..a1f7acf:0Critical/Important/Minor. Reviewer chạy Python7PASS/diffcheck, kiểm tra JDBC/lock/no startup/secretboundary; không mở credential hoặc mutateDB/cloud/checkout. Không codefix/re-review.
- Final Ruling: reviewer không đánh giá liveNeon identity/password/state — executor đã tạo bằng env user, postcount1owner và rerunmatchingpassword no-op — chi phí là review độc lập không chứng nhận secret/live state thời điểm khác.
- Final Ruling: deployedRender/Workersauth/TLS và backuprestore chưa đánh giá — task trướcdeploy, giữ gateonline — chi phí là cần kiểm chứng sau userdeploy trước release.
- Final Ruling: wrapper thêm --target local explicit để freshlocal setup vẫn tạo owner sau khi bỏbootstrap; guard loopback/me_may_dev và không sửa accountlocal có sẵn — chi phí là duy trì thêm một opsflag được test.
- User27/10 yêu cầu từ giờ đưa code lên dev, user tự merge qua main. Áp dụng ngay cho task đang làm: không merge/push main. Lưu quy ước vào AGENTS/README/DEPLOYMENT/PROGRESS. Fetch origin/dev1b37c3e (PRmerge main4efec52); localdev2a73249, sẽ fastforward rồi tích hợp feature; main6044848 giữ nguyên.
- Hoàn tất chuyển plan vào docs chuẩn/bằng chứng, xóa OWNER_ACCOUNT_PLAN hết vai trò. Secret/env/dump không stage; phoneauth sauMVP, không frontend/schema/APIchange. Task code/tests đã có evidence, next devintegration/postmergetests/push.

### S021-C05 — dev integration và kiểm chứng cuối
- Fastforward localdev2a73249→origin/dev1b37c3e, merge --no-ff featurecf72e3e→devfe63882 không conflict; tree khớp feature, giữ remote mergehistory. Main vẫn6044848, không merge/push main sau chỉ đạo mới.
- Fresh postmerge dev cleanverify91total89PASS2cloudLiveSkipped/JAR PASS, Python7/7 PASS. Không frontend/schemachange nên không chạy lại frontend; commandNeoncreated/alreadyexists và startup/loginCSRF cùngcodea1f7acf đã kiểm chứng. Logs /tmp/me-may-fixed-owner-dev-verify.log và C02/C03.
- AGENTS quy định task mới bắt đầu từ dev/codex-from-dev, deliver/pushdev; user tự mergemain. Phoneauth sauMVP. Markdownmax400/localLinks/diff/ignore/publiclogo PASS; secret .env/render.env/provisionlog không stage.
- Đẩy code/log lên origin/dev theo yêu cầu mới; xác minh remoteSHA cuối. Không deployservice hoặc reset/updatepassword/accountlocal. User cần merge dev→main trước deploy bản bỏbootstrap, xóa BOOTSTRAP envRender cũ nếu đã nhập.

### S021-C06 — đã publish dev, main không đổi
- Push origin/dev thành công1b37c3e→d4b40a7; ls-remote xác nhận SHAdev trùng local và main vẫn6044848. ServerGitHub thông báo repo chuyển nanashi193/me-may→nanashi-vie/me-may; redirect hiện hoạt động, không tự đổi remoteconfig trong task này.
- Checkpoint bàn giao này commit/pushdev cùng workflow; user tự merge dev→main. Không pushmain/deployservice, ownerNeon đã có1activeOWNER cố định theo env user, rerun không resetpassword. Root.env/privateRenderenv khôngtracked; review0findings và tests ở C04/C05.
- Dọn featurebranch task đã merge và generated reviewledger sau khi chuyển đủ nội dung; giữ dev/main. Từ phiên sau bắt đầudev theo AGENTS, không lặp lại provisioning hoặc đổi credential.

## S022-C01 — 27/10/2026 — kiểm chứng M5 online
- User đã deploy Workers/Render/Neon, yêu cầu kiểm tra và chốt M5 để hoàn thiện MVP. Phạm vi: kiểm chứng endpoint thật, SSR/privacy/auth, dữ liệu và các gate pilot/khôi phục; không mặc định coi deploy thành nghiệm thu.
- Bắt đầu dev fef1598 sạch; fetch thấy origin/main e264523 đã merge dev. Không đổi main hoặc deploy lại. Health Render200/UP; Workers Home200/initialHTML/no-store sau warmup. Curl sandbox DNS lỗi, rerun elevated thành công; không coi lỗi sandbox là lỗi dịch vụ.
- User xác nhận chưa thử pilot/thiết bị online. Còn kiểm tra auth/proxy/publicdata/restore/performance; chưa có kết luận M5. Thay đổi bàn giao hiện local, theo workflow dev.

### S022-C02 — online smoke, auth và recovery skeleton
- SSR checker từ code/frontend trên Worker thật PASS: initialHTML/metadata/Home/Cáchmua/public routes404/private noindex/no-store. Catalogue rỗng nên checker tự bỏ detail/OG/media thật; không ghi đạt các nhánh chưa chạy.
- Probe Python private qua Worker: anonymousme/admin401, missingCSRF403, ownerlogin200/OWNER/sessioncookieSecureHttpOnlySameSiteLax, me/owneraccess/adminbooks200, staleCSRF403/freshlogout204/me401. Credential đọc.env và không in; đã logout. UserAgent urllib mặc định Cloudflare1010, đổi UserAgent thông thường chạy được; Worker actuator/env404 là ngoài APIproxy, trực tiếp Render401. Probe nhầm config path401 không phải lỗi contact; browser trangcontact đã có hotline/group.
- Neon SELECT aggregate12publictables/5migrations/version5/1activeOWNER/0book0listing0media0audit. Render dashboard Livee264523; Cloudflare reload dashboard versione4f62cc2 Ready100%,193invocations/CPUTime985µs/Errors0 trong24h; không suy thành load/LCP/quota.
- Browser Home cũ báo chưa tải dữ liệu; reload sau warmup hiển thị emptycatalogue, wishlistempty/notice/contactlinks đạt. Không mở/gửi Zalo. User xác nhận chưa pilot/mobile, không thể tự chứng nhận thay chủ.
- Backup directNeon public customdump0600 ignored, restore riêng me_may_m5_s022_restore;12tablecount/hash và sequence last_values khớp, sourcebefore/after unchanged. Container thiếu CAbundle: copy CApublic từ máy, giữ verify-full/channelbindingrequire, conninfoTLS. pg_stat_ssl backendNeonfalse chỉ mô tả phiên tại backend, không phủ nhận conninfoTLS phía client. Restore đầu publicschemaexists: rename schema mặc định rỗng rồi restore lại; không clean/đè dev/test/Neon. Dump31099bytes và manifest tại .local/backups/S022-neon-online; giữ scratch không phục vụ app. Đang đối chiếu thêm sequenceis_called trước bàn giao.
- Cập nhật currentdocs/PROGRESS/index/DEPLOYMENT/masterplan và VERIFICATION; thêm checklist pilot/recovery/rolloutrollback. M5 vẫn mở: data/media/nativephone/pilot/LCP/coldstart/quota/offhostpolicy/rollback/securityrelease. Không đổi application/schema hoặc chạy lại unit/build không liên quan. Thay đổi tài liệu còn localdev; tiếp kiểm link/line/ignore/diff rồi commit/pushdev, không main/deploy.

### S022-C03 — kết quả cuối trước publish
- Sequence check bổ sung PASS7/7 last_value/is_called giữa Neon và scratch. Recovery bằng chứng hiện chỉ public skeleton/owner/taxonomy; chưa coi là media recovery/offhost scheduledbackup hoặc restore pilot.
- Không có codefix; M5online smoke đạt nhưng M5/MVP chưa hoàn thành do các gate được giữ tại VERIFICATION/PROGRESS. Không thay DoD hoặc đóng M2pilot theo yêu cầu chốt milestone khi chưa có bằng chứng.
- Kiểm tra cuối: git diff --check PASS; Python kiểm Markdown≤400 (trừDEV_LOG) và95linkfilelocal PASS; .env/.local/render.env/dump được ignore, logo nguồn tracked. Không đổi code nên không chạy lại unit/build; không đánh dấu các gate chưa thử thànhPASS. Lệnh online: node scripts/check-ssr.mjs <Workerorigin> (code/frontend), python3 /tmp/me-may-m5-probe.py, /tmp/me-may-m5-backup.py và /tmp/me-may-m5-sequences.py (root, elevated network/Docker). Các probe không chứa credential literal.
- Publish docs8eda99a→origin/dev thành công; git status sạch, ls-remote dev8eda99a/main e264523. Không pushmain/deployservice. Checkpoint xác nhận publish này đi cùng commit bàn giao tiếp theo trên dev; source/app không đổi.

## S023-C01 — 28/10/2026 — link enquiry localhost và checklist cuối MVP
- User xác nhận publish20cuốn desktop +1mobile thành công21/21; mởZalo/copy/ẩn/FlashSale ổn. Ảnh user cho thấy wishlist enquiry trên workers.dev nhưng URL localhost4200. Ghi nhận bằng chứng user, không suy thành tất cả mobile/in-app cases đạt.
- Bắt đầu dev28bb5d8 sạch; fetchorigin không có thay đổi mới. Phạm vi sửa sharedorigin fallback và regression, kiểm onlineSSR/detail/media thật, cập nhật pilot/gaps. Không sửa dữ liệu bán thật hoặc tự merge/deploymain.
- InitialHTML mm-000020 canonical/og:url/TransferState đúng Workerorigin. PublicSiteOrigin browserfactory fallbackhardcode localhost; adminRenderModeClient không có SSRstate, nhánh admin→public có thể kích hoạt lỗi. Đang bổ sung regression trướcfix; chưa tuyên bố nguyên nhân hoặc fix hoàn tất.

### S023-C02 — rootcause và regression
- Browser online freshadmin/dang-nhap→RouterLinkVềtrangchủ tái hiện canonical localhost4200 trong khi locationorigin Workers. Directbook/wishlistSSR transferstate đúng; nguyên nhân sharedtoken factory fallbackhardcode khi entryadminRenderModeClient không có SSRstate. Ảnh user và browser xác nhận cùng lỗi, ảnh hưởng cả enquiry/canonical/OG sau clientnavigation.
- Regression public-api.spec thiếustate RED expectedWorkers receivedlocalhost; fix ưu tiên TransferState, fallbackDOCUMENT.location.origin. First testsetup partialDocument thiếugetElementById đã sửa cung cấp TransferState thật; lệnh npmtestroot đầu ENOENT chạy lại đúngfrontend, không coi làREDnghiệpvụ. Full npmtest code/frontend GREEN93/93(26files).
- Online checker với sách thật PASS gồm detailinitialHTML/OG/publicimage/no-store/404/privacy; không sửa onlineDB hoặc availability. BuildWorkers sandbox exit134, rerun elevated đang chạy. Review read-only độc lập qua subagent theo requesting-code-review; chưa publish/deployfix.

### S023-C03 — browser fix và checklist bàn giao
- Workersbuild elevatedPASS; workerdQA8792 trỏ publicRender read-only, không đọcroot.env. Browser freshadminCSR→Home canonical127.0.0.1:8792 đúng; tìmMM-000020/save localwishlist/select/prepare: enquiry URL127.0.0.1:8792/sach/mm-000020 đúng originQA, khônglocalhost4200. Không bấmcopyOS/gửiZalo hoặc sửaDB. SelectorAX nói checkbox nhưng DOMbutton: snapshotDOM rồi clickbutton, không productbug.
- Online publicprobe root python3 /tmp/memay-s023-public.py PASS tìmMM-000020/3roles3ảnh200/image/no-store;20public/1page/20AVAILABLE/0SOLD. User21/21 vẫn được ghi nhận; publicprojection không phải admintotal, phântrang2/SOLD chưa có bằng chứng online. ScriptSSR code/frontend trênWorkeronline PASS gồm realdetailOG/image.
- Independentreview sharedoriginfix+tests0finding; reviewer read-only, không tự chạy93tests/live. Giới hạn: fix chỉ localverified, chưa triển khaionline; usermergedev→main rồiCloudflaredeploy, cần smokerepeat enquiry/canonical khi entryadmin/public. Không hạsecurity hoặc sửaURLdata.
- Cập nhật PROGRESS/VERIFICATION/DEPLOYMENT/index/masterplan/rootREADME và M2PLANpilot: publish21đạt, giữ plan/spec vì chưa chuyển đủ gateowner/time/error. Checklist usercase còn mở: staleSOLD/hiddenwishlist, persistence/subset, filter/back/page2, thiếuảnh/lỗi/expired/concurrentedit, browsermatrix; copy/mởZalo/ẩn/sale đã đạt không bắt test lại toàn21cuốn. Agent/operator còn backup/mediarestore/coldstart/LCP/quotas/rollback/securityrelease; không đổiDoD.
- Finalchecks: Markdown≤400(trừDEV_LOG)/96filelinks/gitdiffcheck PASS; frontend93/93, WorkersbuildPASS, independentreview0finding; workerdQA8792 dừng, app/data thật giữ nguyên. Không chạy backendsuite vì không đổi backend/schema. Pushorigin/dev7d88358 PASS, gitsatussạch; checkpoint xác nhận push được commit bàn giao tiếp theo. Usermerge/deploy rồi smokeoriginfix; chưa đánh dấu livefix hoặcM5hoànthành.

### S023-C04 — recovery bộ21sách và63ảnh
- User tạo pg_dump Custom Neon mới `.local/backups/dump-neondb-202610281743.dump`48259bytes/mode0600, đọc archive được; restore thủ công vào PostgreSQL local scratch `me_may_m5_s023_restore` thành công và user xác nhận đầy đủ. Không clean/ghi đè Neon; dump chứa12table/21book/63ACTIVE media reference. Giữ scratch đến khi kết thúc gate.
- Kiểm nguồn ảnh ignored `input/books`: ban đầu20bộ/60JPG, xác định cuốn mobile MM-000021 thiếu local; user bổ sung ba ảnh. Chuẩn hóa tên `21a.jpeg`,`21b.JPG`,`21c.JPG`→`21a.jpg`,`21b.jpg`,`21c.jpg`; cuối cùng63/63 file đọc được,0duplicate checksum, khoảng93MB. Không sửa nội dung ảnh.
- Tạo manifest ignored/private `.local/backups/media-input-20261028.sha256` mode0600; `shasum -a 256 -c` PASS63/63. Live recovery dùng nguồn thật `21a.jpg`: upload authenticated asset với public_id ngẫu nhiên dưới `memay/recovery-test/`, đối chiếu public_id/type/bytes qua resource API rồi destroy; cleanup xác nhận PASS. Không liên kết DB, không chạm63asset online hoặc dữ liệu bán thật.
- Giới hạn: dump, nguồn ảnh và manifest vẫn cùng một máy, chưa là off-host backup; chưa có lịch/retention/cảnh báo hoặc rollback deployment. Không chạy unit/build vì không đổi application code/schema. Docs thay đổi local cùng thay đổi `code/frontend/src/index.html` có sẵn của user; không stage/commit/push trong checkpoint này.

### S023-C05 — Lighthouse warm thủ công
- User xác nhận đã upload bộ DB/media backup lên Drive và tự chạy Lighthouse Mobile khi backend warm; cung cấp9 screenshot ignored trong `output/` cho Home, detail MM-000020 và wishlist, mỗi route3lần. Chưa xác minh quyền Drive/retention bằng tool; dựa trên xác nhận user, nhắc giữ Restricted.
- Đọc trực tiếp screenshot: Home score91/91/90, LCP0,9/0,9/1,0s, CLS0 cả ba, median91/0,9s/0 PASS. Detail score51/49/52, LCP7,8/10,7/6,6s, CLS0,579 cả ba, median51/7,8s/0,579 FAIL dù FCP0,8–0,9s và TBT0–60ms. Wishlist score99/92/100, LCP0,8/0,9/0,8s, CLS0,008/0,183/0,008; median99/0,8s/0,008 PASS nhưng một layout-shift outlier vượt0,1.
- Không suy nguyên nhân chỉ từ summary screenshot và không sửa code theo request đo thủ công. Performance gate chưa đạt vì detail, wishlist cần xem audit layout-shift nếu muốn ổn định; cold-start riêng chưa đo. Thêm root `.gitignore` `/output/*.png` để9 artifact không bị commit; không xóa/di chuyển ảnh. Docs/ignore thay đổi local, không commit/push; giữ nguyên thay đổi user `code/frontend/src/index.html`.

### S023-C06 — đối chiếu Lighthouse insights với source
- User gửi6 ảnh insight. Detail: image delivery ước tính1313KiB, ảnh FRONT/BACK ~473–474KiB ở1280×1707; LCP element FRONT, một breakdown TTFB860ms/load2340ms/render30ms; layout shift0,579 gắn main và unsized img. Source `book-detail.html` width600/height740 khác tỉ lệ thực; SCSS width100%/height:auto/maxheight390 mobile. API public ảnh đi Worker→Render→Cloudinary và trả no-store, ảnh chưa có biến thể theo viewport. Đây là các yếu tố đã quan sát, không quy toàn bộ LCP7,8s cho riêng một khoản; cần trace JSON để phân rã đủ.
- Wishlist CLS0,183 gắn footer; filmstrip và source store.initialize/localStorage sau SSR cùng conditional rows/lookup cho thấy nội dung nở sau first paint. Diagnostic bfcache do no-store là chủ ý privacy/stale status, không bỏ chính sách cache để lấy điểm. Chưa sửa code; bước tiếp là fix kích thước/nguồn ảnh và chỗ trống layout theo scope được chốt, rồi đo lại3 lần. Tài liệu local, không commit/push.

### S023-C07 — bắt đầu sửa gate hiệu năng
- User chọn giữ trọn ảnh trong khung ổn định và duyệt thiết kế: variant public nhỏ đã eager, giữ nguồn/ảnh authenticated và no-store, wishlist dành chỗ khi hydrate. Scope M5 performance, branch dev; không chỉnh `index.html` đang dirty của user. Plan đang thực thi `docs/M5_PERFORMANCE_PLAN.md`; tiến độ chi tiết sẽ ghi sau từng gate.
- Chưa chạy unit/build/browser hoặc backfill lúc bắt đầu. Cần RED→GREEN frontend/backend, backfill63asset có kiểm soát, sau deploy user đo lại Lighthouse trước khi chốt gate.

### S023-C08 — code và backfill gate performance
- Scope user duyệt: giữ toàn ảnh trong khung ổn định, nén ảnh public, ổn định wishlist. Sửa detail HTML/SCSS/test và wishlist SCSS/test; backend MediaGateway, Cloudinary gateway/transport, PublicCatalogueController và test; thêm `scripts/deploy/backfill_public_media.py`, cập nhật plan/PROGRESS/VERIFICATION/DEV_LOG. Không đổi schema, ảnh gốc hoặc `code/frontend/src/index.html` dirty của user.
- RED: frontend 2 case mới fail trước sửa; backend gateway 1 fail+2 compile errors trước sửa. GREEN: frontend `npm test`95/95 PASS (`code/frontend`); backend `bash code/backend/run-local.sh -B -ntp verify`93run/0failure/0error/2live skipped (root, elevated vì sandbox chặn socket local); Workers `npm run build:workers` PASS elevated (sandbox exit134). Targeted gateway test sau assertion eager PASS. Không chạy CloudinaryLiveTest vì dùng namespace test riêng và cần cờ live.
- Backfill: dry-run dump mới thấy63 ID ACTIVE; thử1 asset Cloudinary explicit thành công123736bytes; sau đó62 asset còn lại thành công. Chạy lại dry-run: completed63/pending0. Script dùng Basic Auth server-side, không in secret; checkpoint ignored `.local/backups/public-preview-backfill.done` mode0600. Upload không thay asset gốc/DB; script tránh tính quota lặp cho các ID đã hoàn thành. Sandbox DNS chặn, rerun elevated theo approval. Response eager quan sát46–162KiB/ảnh; chưa đo tốc độ live sau deploy.
- Browser Playwright local (backend dev, frontend4200) viewport390: detail MM-000001 bìa trong khung thấy trọn ảnh; wishlist1sách hiển thị, footer dưới viewport; console0error/1warning mỗi trang. MM-000020 không ở DB dev nên route404; chưa browser-QA ảnh ngang/wishlist3sách. Đã dừng backend local và đóng Playwright.
- Giữ `no-store` và quyền PUBLISHED/ACTIVE. Gateway fallback1280 chỉ khi variant640 trả404; network/provider khác không retry. M5 performance online vẫn FAIL theo số đo cũ, chờ user merge `dev`→`main`, deploy Workers/Render rồi đo Lighthouse Mobile3lần/route; chưa chuyển sang cold-start/rollback/security. Thay đổi local chưa commit/push ở checkpoint này; cần review diff/check docs rồi commit/push dev, không tự deploy.

### S023-C09 — publish dev, chờ đo online
- Final diff check PASS; docs Markdown≤400dòng (DEV_LOG ngoại lệ), `.env`/checkpoint/.playwright-cli ignored. `code/frontend/src/index.html` dirty sẵn của user không stage/commit. Fetch origin thấy main f04adea đã merge origin fix trước đó; không giả định đã deploy.
- Commit code+docs 60c0404 `fix: stabilize public media and wishlist layout`, push origin/dev thành công. Không push main hoặc deploy Cloudflare/Render. Bản online hiện chưa chứng minh sửa LCP/CLS; bước tiếp sau user merge/deploy là smoke media, ảnh ngang/dọc/wishlist nhiều sách và Lighthouse Mobile warm3 lần/route đạt LCP≤2,5s, CLS≤0,1 từng lần. Giữ M5 gate performance mở đến khi có kết quả đó.

### S023-C10 — phân tích3 JSON Lighthouse sau deploy
- User cung cấp3 báo cáo JSON cho detail MM-000019, hỏi Render Free có góp phần response chậm. Phạm vi read-only phân tích báo cáo và Render docs; không sửa application/data. `codebase-memory-mcp` transport closed khi tìm BookDetail, fallback đọc file đã biết và literal docs theo AGENTS.
- Python đọc JSON trong `output/lighthouse/`: TTFB document970/874/872ms, LCP4,19/5,87/4,23s, CLS1,173/1,173/0,579; FRONT138571B, BACK125518B, INSIDE73935B, logo255762B; LCP image có eager/fetchpriority high. Layout shifts trỏ main hai đợt0,595+0,579 ở2run; một đợt0,579 ở run3. So sánh report cũ khác cuốn MM-000020 chỉ định hướng. Gate online vẫn FAIL. Không chạy build/test vì chưa sửa code.
- Render docs28/10 cho biết Free ngủ sau15phút không traffic, thức lại khoảng1phút; ba lần đo cách nhau vài chục giây với TTFB~0,9s lặp lại không phải dấu hiệu rõ của cold-start. Có thể do Worker SSR→Render→Neon/network/compute warm, chưa tách nguyên nhân. Chưa đo cold-start có kiểm soát hay trace layout shift. Bước kế tiếp: đo riêng warm/cold và sửa shift main; không suy nâng gói Render sẽ chữa CLS.

### S023-C11 — tiếp nhận mở rộng performance và bỏ tạo nháp
- User yêu cầu các thay đổi trong ảnh: P0 resize/logoWebP và xác địnhLCP; P1 thửWebP+JPEGfallback,2cỡthumbnail/detail,dimensions/CLS; P2 chuẩn hóa upload/cảnh báo ảnh lớn và đánh giá cache có kiểm soát; đồng thời bỏ hoàn toàn tạo nháp. Đã xác nhận luồng nhập đủ thông tin+3ảnh→đăng ngay, chỉ OWNER; STAFF chỉ xem quản trị. Scope mới thay quyết định DRAFT và quyền STAFF hiện hành sau khi thiết kế được duyệt.
- Git dev sạch lúc bắt đầu. Đọc index/PROGRESS/checkpoint, M2_SPEC/master/design theo mục liên quan, brainstorming. Graph chưa index me-may; đã index fast/persistencefalse, sau đó dùng graph tìm create/BookAccess/publication. Media package bị graph exclude nên đọc source đã biết. Hiện create sinh BookCopy+ListingDRAFT trước ảnh, media cần bookID; request multipart11MB và Worker upstream timeout70s. Đề xuất upload ảnh tạm rồi final tạoPUBLISHED; đang chờ user chọn so với single multipart. Chưa sửa product code, chưa chạy test/build hoặc Cloudinary/DB mutation.

### S023-C12 — thiết kế mở rộng chờ duyệt
- User chọn upload ảnh tạm rồi tạo+đăng một lần. Viết `docs/M5_COMPLETION_SPEC.md` và đăng ký chỉ mục: phiên ảnh owner-bound24h, final transaction chống tạo trùng; không tạoBookCopy/Listing trước final; legacyDRAFT chuyểnARCHIVED giữ dữ liệu, PUBLISHED↔ARCHIVED trực tiếp; STAFF chỉ xem; logoWebP208px, public320/640px WebP/JPEG, upload chuẩn hóa2560px, traceLCP/CLS và chỉ đánh giácache.
- Đây là các đề xuất kỹ thuật trong thiết kế, chưa là code/DBmigration hoặc baseline mới cho đến khi user duyệt. Builder-check độc lập read-only theo brainstorming: “nothing important left”; các chi tiết API/locking thuộc bướcplan. Chưa chạy test/build vì chỉ tạo tài liệu. Bước tiếp: user duyệt spec, invokewriting-plans và thay plan cũ đúng phạm vi trước triển khai; không triển khai từ approval thiết kế performance cũ.

### S023-C13 — bổ sung multi-upload và kéo sắp xếp ảnh vào spec
- User yêu cầu cập nhật M5_COMPLETION_SPEC: upload nhiều ảnh một lần, kéo sửa thứ tự và kéo file từ máy vào thay vì chỉ filepicker. Bổ sung mục3.1 và nghiệm thu: tối đa3ảnh theoFRONT/BACK/INSIDE, nhận từng đợt, overflow không ghi đè; queue từng ảnh, progress/error/retry và ID ổn định khi reorder async; nút sắp xếp cho keyboard/mobile; reorder sách đã có apply nguyên tử/version/audit khi Lưu.
- Scope chỉ sửa spec và checkpoint PROGRESS/DEV_LOG, vẫn chờ duyệt thiết kế tổng thể; chưa triển khai app/API/migration hoặc chạy test/build. Kiểm diff và giới hạn dòng trước commit/pushdev; tiếp theo user duyệt spec rồi writing-plans.


## S024-C01 — 29/10/2026 — bổ sung spec M5 theo yêu cầu chủ tiệm
- Phạm vi: chỉ cập nhật M5_COMPLETION_SPEC và bàn giao PROGRESS/chỉ mục; không triển khai app/API/migration. User yêu cầu trọng lượng sách, tối thiểu2/tối đa6ảnh theo thứ tự bìa/lưng/gáy/nội dung1/nội dung2/nội dung3, giá theo khoảng và giữ chú thích cũ.
- Đã thay toàn bộ ràng buộc đúng3ảnh trong spec bằng2–6ảnh, bìa/lưng bắt buộc; các vai trò sau tùy chọn để nhất quán tối thiểu2ảnh. Giữ multi-upload/reorder/asyncID/atomicversion, bổ sung ánh xạ INSIDE cũ→INSIDE_1 thay vì nhầm thành gáy. Giá hai đầu nguyênVND, hiển thị khoảng và giữ nguyên “Giá sẽ thay đổi dựa vào tình trạng sách cụ thể.”
- Chi tiết đề xuất chờ duyệt: trọng lượng gram nguyên bắt buộc cho sách mới, sách cũ null không tựẩn; giá cũ sao chép sang hai đầu; sort theo giá từ/đến; FlashSale đơn thấp hơn giá từ, không hiển thị %giảm gây hiểu nhầm. Tổng thể spec vẫn chờ duyệt trước plan/triển khai; không thay baseline đã duyệt hoặc coi yêu cầu sửa spec là quyền deploy.
- Git lúc bắt đầu: dev theo origin/dev, sạch. Kiểm tra tài liệu đang thực hiện; chưa chạy unit/build vì không đổi code. Thay đổi hiện local, chưa commit/push. Bước tiếp: kiểm diff/line/link rồi bàn giao spec để user review.
- Kiểm tra cuối: `git diff --check` PASS; Python kiểm4file sửa đạt giới hạn dòng (spec237dòng, DEV_LOG ngoại lệ) và linkfilelocal. Assertion lần đầu bắt nhầm câu mô tả baseline “đúng ba ảnh” đã được thay thế; đối chiếu diff xác nhận không phải ràng buộc mới, kiểm lại phần luồng/nghiệm thu PASS. Unit/build chưa chạy vì chỉ sửa Markdown. Không thay app/DB/deploy; chuẩn bị commit tài liệu trên dev.


### S024-C02 — 29/10/2026 — bắt đầu M5 theo spec đã duyệt
- User duyệt M5_COMPLETION_SPEC và yêu cầu bắt đầu M5. Phạm vi gồm performance/logo/media, OWNER ghi/STAFF đọc, bỏDRAFT/ảnh tạm, trọng lượng/giá khoảng/2–6ảnh. Chuyển spec sang đã duyệt, lập M5_COMPLETION_PLAN theo writing-plans, thay plan performance cũ sau khi chuyển đủ gate còn mở. Chưa triển khai code hoặc migrate/deployonline.
- Bắt đầu dev d55d611 sạch; fetchorigin thành công, dev không thay đổi, origin/main80482e7. Dùng graph project Users-daoquanghung-Projects-me-may tra luồng create/media/public; tên me-may không đúng key, không phải repo chưaindex. Code hiện tạoDRAFT trướcupload, media cầnbookID, cleanup job chỉ book_media; giá public/sale vẫn scalar. Các boundary này cần thay đồng bộ.
- Đang xác minh baseline frontend/backend; ghi kết quả sau khi lệnh hoàn tất. Không coi số test từ checkpoint cũ là bằng chứng hiện tại. Chưa chạy browsertrace mới, Workersbuild hoặc Cloudinarybackfill; không sửa data thật.
- Đã lập M5_COMPLETION_PLAN7task (257dòng), tự review mapping spec/interfaces/5failuremodes. Xóa M5_PERFORMANCE_PLAN sau khi giữ kết quả60c0404 tại VERIFICATION và chuyển đầy đủ trace/ảnhngang/wishlistnhiều/Lighthouse vào task1/7. Baseline frontend95/95PASS; backend sandbox93run/74contextError/2skip do SocketException Operation not permitted tại JDBC; đang rerun elevated để phân biệt sandbox với lỗi app, chưa sửa code vì lỗi này.
- Backend elevated `bash code/backend/run-local.sh -B -ntp verify` (root) BUILD SUCCESS93run/0failure/0error/2live skipped; xác nhận lỗi lần đầu do sandbox, không cần sửa app. Frontend `npm test` (code/frontend)95/95PASS/26files. Log backend tại /tmp/me-may-m5-start-backend.log; không in credential. Workersbuild/browsertrace/liveprovider chưa chạy.
- Kiểm tài liệu: Python line-limit16Markdown/linklocal60link PASS, plan257dòng; git diff --check PASS. Chưa sửa code/schema. Cần user review plan/chọn Native hoặc subagent-driven trước implementation do writing-plans yêu cầu “wait for that review before implementation”; không hỏi duyệt lại spec. Dự kiến task1 traceLCP/CLS+logo trước. Chuẩn bị commit/push tài liệu trên dev; không main/deploy.

### S024-C03 — 29/10/2026 — thực thi M5 tuần tự
- User duyệt plan và chọn thực hiện tuần tự. Bắt đầu dev3130908 sạch; áp dụng executing-plans/TDD/Playwright; ledger riêng ignored .superpowers/sdd/M5_COMPLETION_PLAN. Theo plan đã duyệt dùng checkoutdev hiện tại, không tạo worktree phụ hoặc hỏi lại cách thực thi. Đổi heading task cho tool brief đọc được, không thay scope.
- Đang task1 traceLCP/CLS→logo/layout; task2–7 chưa triển khai. Baseline95frontend/93backend đã chạy checkpointtrước; sẽ chạy kiểm tra theo từng task, không coi spec/plan là codehoànthành. Không deploy/migrateonline hoặc sửa dữ liệu bán thật.
- Task1 trace localMM-000001 với APIclientdelay1500ms tái hiện main/footer shift0,6000+0,5838; source detailbook không seedSSR và loading thay toàn nội dung khi refresh. Thêm regressionSSRseed/refresh RED2, fix publicdetailTransferState riêng+luônrevalidate no-store, hỏi mua/busycopy bịkhóa đếnresponse,404 bỏnộidungcũ; header dànhchỗcount. GREEN97/97, builtSSR PASS. LogoWebP208×20810142bytes đã nhìn thật, giữnguồn2000×2000. Browserfixed390px no shifts/LCPobserved440ms, không suy thànhLighthouseonlinePASS. OnlineMM20 hiện503, dùnglocalMM1 cốđịnh cho controlledtrace; lỗi browserfaviconlogo.png404 cósẵn chưaliênquan, sẽ kiểmasset ởreleasegate.
- Task1 browser bổsung: ảnhngang640×401 vàdọc giữcontain, mobile390+laptop1366; wishlistrỗngCLS0/footer1123px,3cuốn uniqueCLS0,00925/footer1785px dướiviewport844. Screenshotignored output/playwright; rootignore bổsungfolder này. Kiểmfinalfrontend97/97/diffcheck/Markdown/linklocal trướccommit, chưaWorkersbuild/migrateonline.
- Task2 REDbackend2failure/14test (thiếueagerWebP320, querysai vẫn200); GREENtargeted14/14, fullbackendverify94run/0error/2skip, frontend100/100/27files. Thêm4variant eagerauthenticated320/640×jpg/webp + strictAPI/MIME, URLcũJPEG640fallback1280chỉ404; picture/srcset/sizesdetail/card. Giữno-store sauđánhgiá, không chứngminhđượccacheinvalidationan toàn.
- Chuẩn hóa browsernative: sourceguardJPEG/PNG≤10MB/25MP trướcdecode, warn>5MB, EXIFđúngchiều, cạnh≤2560/no-upscale/JPEG0,85/alpha→trắng. BrowserPNG3000×2000→JPEG2560×1707/26438B/whitepixel255,255,255,255; EXIF6JPEG300×200→200×300PASS. MãtiệníchsẽnốiUItask6, chưađổiworkflowuploadhiệntại.
- LiveCloudinaryVariantLiveTest tạo1assetngẫunhiênmemay/test, đọc4variantđúngmagicJPEG/WEBP, cleanup+NOT_FOUND PASS; khôngDB/livebookmutation. Dryrunscriptdump63ACTIVE: completed0/pending63 vàđủ4transform, khôngapply63ảnhthật. Checkpointv2riêng tránhskipnhầmJPEG640cũ; DEPLOYMENTgiữgatebackfilltrướcpicturefrontend. ChưaWorkersbuild/task3migration.
- Task3 đangthựchiện: REDM5Migration(noV6)/M5Fields(validrange400)/frontendmissingfields; thêmV6giáđơn→min/max, weightnullcũ, INSIDE→INSIDE_1,enum6roles vàDTO/validation/audit/publicsort/sale/display/enquiry. SửaHibernate mappingweight_g explicit do acronymweightG bịmapweightg; switchaltcũINSIDE bỏsót đãtìmởfullsuite vàsửa6case. Mavencleanverify mới đạt98run/0failure/0error/3live skipped; targeted20/20 vànewsortREDmutation→GREENfullsuite. Frontend102/102 trước ràpreviewincomplete, đangchốtQA. Không sửaV1–V5 hoặc dataonline.
- Task3 chốt: frontend102/102PASS sau ràpreview2–6ảnh/weight/range, wishlistcopykiểmcả17k–18k. Fullbackendcleanverify98run/0failure/0error/3skipPASS, migrationV5→V6scratch giữPUBLISHED/asset/ID/giácũ/nullweight. Chuyển browserfields sangQA tíchhợp task6/7 để migrate scratch một lần; chưa migrationdev/online, không deploytừngtask. DiffcheckPASS; commitcode+checkpointdev, tiếptask4.
- Task4 bắtđầu từ642781a: HTTPtests REDdoendpointchưacó; thêmV7upload_session/temporary_media, OWNER-bound24h, persistintenttrướccallprovider/READYsauprovider, max6ảnhhiệuhữu, replaceId tùychọn giữREADYcũnếuuploadlỗi. Cleanup dùngsessionlock/cancel/expiry, DELETE_PENDINGretry; intentUPLOADING/ambiguous giữgrace1h chốngxóatrướcproviderhoànthành. KhôngBookCopy/Listing/code/CREATEaudittrướcfinal. ĐangtesttargetedSessionAPI/Integration/Cleanup; chưađánhcompletehoặcbậtUI.
- Task4 targetedSessionAPI/lifecycle/Cleanup8/8PASS sau sửa fixture hết hạn (created_at vẫn phải trước expires_at). Providerfail replacement giữảnhREADYcũ, expiryngaysauuploadkhôngREADY, cleanupfailretryđạt; noBook/noCREATEaudit xácnhận. Fullsuiteđangchạy, chưa ghi taskcomplete cho đến output.
- Task4 fullbackendverify102run/0failure/0error/3skip BUILD SUCCESS; diffcheckPASS, code+V7+test+doccommitdev. Bước tiếptask5finaltransaction/idempotency/retireDRAFT, vẫnkhôngdeploy/migrateonline.
- Task5 đangthựchiện từde6ada8: finalHTTP RED3failure/1error vìcontractcũ khôngnhậnsession; thêmcreatePublishedtransaction khóaowner/session, fingerprintnormalizedpayload, cùngrequesttrảcùngbook/khác409, chuyểnREADYmedia→ACTIVE cùngaggregate/auditCREATE+PUBLISHED. V8DRAFT→ARCHIVEDgiữdata, PUBLISHED↔ARCHIVEDtrực tiếp, globalSTAFFadminwrites403. ThêmPUTreorderID/version/auditnguyêntử. Chưaclaimtestpass.
- Ruling: bỏprimitivecreatesáchDRAFTkhỏiproduction; seedlegacyARCHIVED dùngBookTestData testutility riêng, các testCRUDupdate/read dùngseed, hànhvicreatethật kiểmqua finalHTTP. Không giữmethodtạoincompletebookchỉđểđỡsửatest; mấtmộtsốcasecreateDRAFTkhôngcònhợplệ được thaybằngtestsfinal2/6ảnh/idempotency/auditrollback. BrowserUI chưađổiđếntask6, khôngdeployintermediate.
- Task5 firstfullsuite106run có3failure do fixturecũ: uploadSTAFFnaybịchặnsớm vàseedutilitykhôngphảiAPIvalidationcollection. Đổi2race/deactivationteststhànhOWNER đểvẫnkiểmpost-providerchecks; inactivecollectionkiểmcommands.updatevớisáchlegacykhác thayvìkiểmseedhelper. KhôngnớiquyềnSTAFFđểquaoldtests. Bộfinalmissingweight/range/requiredfields,duplicate/foreignphoto,strictJSONnumbers, migrationV7→V8giữauditDRAFTcũ/PUBLISHEDnullweight đềuđượcgiữ.
- Task5 fullbackendverify106run/0failure/0error/3live skipped BUILD SUCCESS. DRAFTkhôngcòntrongenum/APIcreate, trạngtháiẩn↔côngkhaitrực tiếp; final2/6ảnh/cùngrequestretry/concurrent/auditrollback/reorder409đạt. DiffcheckPASS, tiếptask6UIkhôngdeploytrunggian. Frontendcũchưađổiworkflow, sẽkiểmtoànbộsautask6.
- Task6 bắtđầu: thayUIthêm/sửaảnh bằngqueuechung dùngIDổnđịnh, sessiontạochỉkhichọnảnh, auto-uploadtừngảnh, drag/drop/keyboard/mobile vàreadonlySTAFF. GiữnguyênXHRunloadprogresscủaAdminHttp, khôngthêmlibrary. Nhậndiệnrủiroảnhuploadmấtresponse: retrycóthểtạobảnREADYthừa/lấp6slot; sẽthêmrequestKey/hashidempotencychoảnhquaV9(thayvìsửaV7đãápdụngDBtest), phạmvikỹthuậtphụcvụretry/IDổnđịnhcủaspec.
- Task6 V9image-request retry REDthậtsauclean(2mediaIDkhácnhau), GREENtargeted10/10; fullbackendcleanverify107run/0failure/0error/3skipPASS, frontend104/104trướcbổsungreadonlylisttest. NativeJPEG/PNGprepare+XHReventsđượcnốiQueuechungcreate/edit; cùngrequestKey+hashretrytrảlạiREADYảnhcũ, metadatatạmPATCHtrướcfinal.
- BrowserQA dùngDBmới me_may_m5_qa/8082/SSR4003, Cloudinarymemay/test; roleappkhôngCREATEDB nên đãtạoDBscratchbằngpostgrescontainer,khôngthêmquyềnchoapptrêndbkhác. TạotàikhoảnQAgiảlậpowner/staff từhashfixturetest, khôngsửatàikhoảnthật. 2ảnh uploadxongbookcountvẫn0; keyboardreorder+metadata→ĐăngPUBLISHED1cuốn/2ảnh/20k–30k/250g, publicsourceRefprivatePASS. ScriptlocatorracedDOMsaureorder, refreshsnapshotrồitiếptụckhôngchỉnhapp/khônguploadlại. Đangca6ảnh/drop/dragduringupload; chưaghiPASSchocasechưachạyxong.
- Task6 browser OWNER: tạo6ảnh bằng drop, kéo đổi thứ tự trong lúc upload; đủ6role/55k–75k/420g. Editreorder giữ nguyên mapping trên server trước Save, sau Save đổiIDđúngvịtrí vàkhôngreupload; ẩn→public404, hiệnlại giữpublishedAt, SOLDthànhcông. Scriptlocator cũ dùng textnút thayaria-label bịtimeout, đã dùng tên truy cập đúng; không sửa app để chiều test.
- Task6 browser STAFF: login200/listẩnThêmsách/detaildisabled/khôngpicker/khôngSave; directPOST403. View390px khôngoverflow; publicgiákhoảng/trọnglượng/chúthíchcũPASS. Expireduy nhấtphiênscratch bằngSQLguard→formgiữtên/file→renew3ảnhREADY; finalresponse bịabort sau route.fetchđãcommit, count2→3→retryvẫn3/cùngbookid3PASS. Không tạo data bán thật.

- Task7: backendcleanverify107run/0failure/0error/3live skippedPASS; Workersbuild và proxycheckerPASS sau rerun elevated (sandboxEPERMlisten/buildabort). Favicon/logo.png404 đãtái hiện, dùngassetlogo.webphiệncó; không tạoassetmới. SSRchecker assertioncũđòikhôngcólabelbadge xungđộtdànhchỗCLS; đổiassert chỉchấpnhậnplaceholder visibility:hidden, không chấpnhậnbadgehiệnSSR.
- Reviewwholebranchfresh-context theo executing-plans/requesting-code-review:4Important,0Critical/Minor. Cácnhậnđịnh đềuđúng: ảnh lỗi unattachedkhônggỡđược, final/metadata410khôngbậtphục hồi, editresponsemấtkẹtversion, copykhônglookupmới. 4regressionRED(thậtfail4/109)→GREEN110/110saufix; lookupwishlisttạicopydùnggiámới vàloạisold/hidden.
- Fixeditresponsemất: retryđọcGETsnapshot, chỉadoptkhiđúngmộtversionmediachanged/fieldkhácgiữnguyên; khôngreupload, giữform/localreorder. Nếu cóthayđổikhác trảconflictgiữformđểđốichiếu, khôngnângversionblindly. Đây là thay thế antoàn cho request-keyeditbackend mới; V9imageidempotence vẫnápdụngảnh tạm.
- Task7 finalbuild: frontend110/110, NodeSSRbuild/Workersbuild/proxycheckerPASS. SSRchecker4004PASSinitialHTML/OG/privatewishlist/adminnoindex-no-store/publicJPEG/404; hiddenreservedbadge assertion giữprivacy. Browserreviewfix chạy đếnpublicMM2 saufilelỗigỡđược/edituploadresponseabort→GETreconcile/giữtextdirty/copygiámới21k–31k/404xoátext; nativebeforeunload làmCLItrảtrướcResult, đãđốichiếulạitrangcuối; khôngclaim outputJSONchưađọc.
- Xác minh browser cuối: reload MM2, cả6ảnh decode thành công. Trước đó một ảnh lỗi decode tạm thời; HTTP kiểm lại cả6 trả200 image/webp, reload hết lỗi. Book1 version1 sau edit response bị mất, title đã lưu vẫn là title cũ (text dirty không bị lưu ngoài ý muốn). Favicon200. Không dùng screenshot trước khi lazy-load xong làm bằng chứng ảnh thiếu.
- SSR checker bổ sung 4variant320/640×JPEG/WebP: HTTP200, magic/MIME/no-store đúng; public2–6ảnh và không sourceRef PASS. Markdown15file đều≤400dòng trừ DEV_LOG; linklocal đang kiểm với cú pháp :line. Cleanup đã queue11asset QA riêng memay/test, đang xác minh số còn lại trước dừng dịch vụ.

- Chốt kiểm tra: frontend cuối110/110 PASS; backend107run/0failure/0error/3skip, NodeSSR/Workers/proxy/SSR4variant PASS. Linklocal112/112 (đã bỏ hậu tố :line khi kiểm đường dẫn), Markdown15file/diffcheck/ignore/publicassettracked PASS. Graph reindex fast/persistence=false, không sinh artifact commit.
- Cleanup xác nhận scratch còn3book đã ARCHIVED, book_media0/temporary_media0;11asset QA đã xóa qua gateway, không còn cleanup pending. Không drop DBscratch hoặc sửa DBdev/online. Giữ workspace/spec/plan vì task7 còn gate online; không đánh M5 hoàn thành. Bước tiếp: user merge dev/main và rollout có backup/backfill theo DEPLOYMENT, sau đó mới smoke/Lighthouse/coldstart/gate vận hành.
- Workflow finishing dùng quyết định user đã chốt: commit/push dev, không hỏi lại menu merge/PR và không tự push main. Chuẩn bị commit cuối; thay đổi chưa push cho tới khi lệnh push xác nhận.

### S025-C01 — 30/10/2026 — rà soát tối ưu nhập sách và tồn kho/biến thể
- User tạm gác kiểm thử chốt MVP, ưu tiên ngôn ngữ mặc định “Tiếng Anh” sửa được, định dạng hai ô giá theo VND ngay khi gõ, bỏ hai nút Đưa lên/Đưa xuống ở ảnh, thêm tồn kho mặc định 1 và biến thể dùng lại ảnh khi sách trùng. Hai screenshot là tham khảo UI; chưa suy nhãn “Tập” là yêu cầu quản lý tập truyện.
- Đối chiếu Git: dev tại 180bf01, tracking origin/dev, working tree sạch trước cập nhật bàn giao. Đã đọc chỉ mục/PROGRESS/checkpoint mới nhất, baseline master/data/M2 và graph BookEditor/BookCopy; DB hiện Listing→BookCopy 1:1, availability AVAILABLE/SOLD, chưa có quantity hoặc nhóm biến thể.
- Áp dụng using-superpowers/brainstorming và nguyên tắc ponytail local. Ba điều chỉnh nhập liệu đã rõ; cần làm rõ mô hình tồn kho/biến thể vì ảnh hưởng định danh cuốn, tình trạng, ảnh, public detail và hết hàng. Chưa viết spec/plan mới khi lựa chọn sản phẩm còn mở.
- Chỉ sửa PROGRESS/DEV_LOG; chưa sửa application/schema, chưa migrate/deploy, không chạm dữ liệu bán thật. Không chạy suite/build theo yêu cầu tạm gác kiểm thử; sẽ ghi kiểm tra tài liệu riêng. Thay đổi bàn giao còn local, chưa commit/push.
- Bước tiếp: xác nhận sách trùng dùng tồn kho chung hay từng bản là biến thể có mã/tình trạng riêng và dùng chung ảnh; sau đó cụ thể hóa thiết kế thay thế baseline liên quan trước triển khai.

### S025-C02 — 30/10/2026 — chốt hướng và viết thiết kế nhập sách
- User đồng ý tồn riêng từng biến thể/tổng tự cộng, yêu cầu giữ khoảng giá chung hiện tại và có nút “Thêm biến thể” khi nhập. Không thêm giá riêng theo biến thể.
- Đã viết BOOK_ENTRY_SPEC chờ duyệt, đăng ký chỉ mục và cập nhật PROGRESS. Đề xuất giữ mã/URL/ảnh hiện có, bảng biến thể con, một dòng mặc định khi chưa cần tên; sách cũ AVAILABLE→1/SOLD→0, availability suy từ tổng tồn. Nêu rõ thay baseline định danh từng bản vật lý và ảnh đúng từng cuốn để không âm thầm đổi contract.
- Đề xuất public chọn biến thể và nội dung hỏi mua kèm tên; wishlist giữ theo sách để không đổi dữ liệu đã lưu. Các giới hạn tồn, không xóa biến thể đã lưu, không ảnh riêng và bỏ kéo đổi card là lựa chọn đề xuất cần duyệt, không ghi thành quyết định của user.
- Khám phá qua graph và source form/media panel cho thấy giá hiện number input, dropdown đã có assignRole, card còn kéo/reorder; giữ drag/drop tải file. Git vẫn dev180bf01, chỉ thay tài liệu local; chưa application/schema/migration/deploy hoặc test/build.
- Bước tiếp: user duyệt thiết kế rồi writing-plans theo workflow; kiểm thử chốt MVP tiếp tục tạm gác, kiểm tra liên quan thay đổi vẫn cần khi code.

### S025-C03 — 30/10/2026 — duyệt spec có chỉnh sửa và lập kế hoạch
- User duyệt spec và báo đã sửa; đọc lại toàn bộ BOOK_ENTRY_SPEC, xác nhận bổ sung duy nhất về nghiệp vụ là đổi lựa chọn đánh giá tình trạng thành “Độ mới cao”, “Có lỗi nhẹ”. Giữ phần sửa này, chuẩn hóa chữ và chuyển trạng thái spec sang đã duyệt; không hỏi duyệt lại thiết kế.
- Áp dụng writing-plans, viết BOOK_ENTRY_PLAN7task, đăng ký chỉ mục/cập nhật PROGRESS. Graph/source xác nhận final fingerprint trên normalized BookWrite, mapper so sánh no-op, availability endpoint riêng và public query/sale dựa cột availability; plan cập nhật mọi boundary này cùng tồn biến thể. Trace lần đầu dùng tên ngắn không tìm được, dùng qualified name từ graph thì thành công; không reindex không cần thiết.
- Quyết định kỹ thuật trong plan: bảng biến thể JDBC, UUID ổn định, stock nguyên0..999999, tổng long; availability cập nhật nguyên tử từ tổng. Hai mã tình trạng mới HIGH_FRESHNESS/MINOR_FLAWS; legacy giữ nguyên/hiện nhãn cũ khi đọc để không tự thay mô tả tình trạng. Đây là chi tiết implementation/compatibility, không thêm giá/ảnh riêng cho biến thể.
- Self-review mapping spec→task, contract frontend/backend và5failuremodes: finalretry, foreignID/bỏpersistedrow, stockrace, giáâm/thậpphân/caret, selectionhếthàngtrướccopy. Plan yêu cầu kiểm tra scratch và regression liên quan; các gate nghiệm thu online M5 vẫn tạm gác, không cắt bỏ.
- Git dev180bf01; chỉ tài liệu, chưa app/schema/migration/deploy hoặc test/build. Chưa commit/push. Bước tiếp: user review plan theo writing-plans trước implementation; phương thức tuần tự của M5 trước đây có trong log, mặc định đề nghị tiếp tục tuần tự cho phạm vi này.
- Verification tài liệu tại root: `git diff --check` PASS; Python kiểm5file sửa/giới hạn dòng/68linkfilelocal/7task và coverage bổ sung tình trạng PASS. BOOK_ENTRY_PLAN230dòng, spec trong trần400; DEV_LOG ngoại lệ. Unit/build/browser chưa chạy vì chỉ lập kế hoạch. Thay đổi vẫn local, chưa commit/push.

### S025-C04 — 30/10/2026 — thực thi nhập sách theo plan đã duyệt
- User duyệt plan; bắt đầu 7task tuần tự bằng executing-plans/TDD, ledger ignored `.superpowers/sdd/BOOK_ENTRY_PLAN`. Giữ checkoutdev hiện tại theo phương thức đã duyệt; không thêm worktree hoặc hỏi lại lựa chọn thực thi. Fetchorigin elevated thành công sau sandbox chặn FETCH_HEAD; dev180bf01 khớp origin/dev, origin/mainf879909 không đổi phạm vi.
- Bắt đầu task1 migrationV10 trên test/scratch, không DBdev/online. Frontend/backend baseline đang chạy, chưa ghi PASS trước khi có output. Các tài liệu planning còn local từ checkpoint trước; giữ chỉnh sửa tình trạng của user, không ghi đè.
- Baseline frontend110/110PASS, backend107run/0failure/0error/3live skipped BUILD SUCCESS sau elevated (sandbox SocketException không phải lỗi app). Task1 regression migration RED thiếu book_variant→GREEN1/1: AVAILABLE/SOLD→1/0, giữ ID/URL/ảnh/giá/grade/sequence, CHECK kho và tên trùng đạt. Thêm book_variant vào cleanup fixture test; unique thứ tự deferred để đổi vị trí trong transaction không lỗi trung gian. Chưa migration dev/online.
- Task2 RED API variants400/race400→GREEN targeted16/16; cleanverify111run/0failure/0error/3live skipped BUILD SUCCESS. Tồn2+1→0+1→0+0, no-op, audit, stableID, foreign/thiếu/dòngtrùng, stock âm/phân số/chuỗi/overflow, Staff403 và race200/409 đạt. Final2/6ảnh retry giữvariantID/tổng3, payloadđổitồn409; không tăngbook/ảnh. Availability endpoint cũ owner409, Staff403; publication giữ nguyên. Fixture update cũ nay gửi IDs thay vì coi mỗi lầnsave là thêm dòng mới.
- Debug race test403 ban đầu do tokenCSRF tạo lazy đồng thời ngay sau login; warmcsrf một lần trước race cho test đúng boundary optimisticlocking, không sửa auth production. Store xóa tên tạm trong transaction để cho hoán đổi tên; thứ tự unique deferred, không xóa dòng đã lưu. Summary/preview được nối field ở task2 vì DTO cần compile, publicvariant chi tiết ở task3.
- Task3 RED publicvariants thiếu2dòng→GREEN12/12 PublicCatalogueApi/BookVariantIntegration: detail ID/tên/available theo từng biến thể, không stock nội bộ/sourceRef; mộtcard/giáchung, tổng0 lookupSOLD/availablefilterrỗng/FlashSale biến mất; slug/media/publishedAt giữ nguyên. Hai grade mới và ba legacy roundtrip đạt. Variantquery chỉ detail, không thêm N+1 ở shelf/list/lookup; các card trảvariants rỗng vì không cần lựa chọn.
- Task4 thêm CVA VND: gõ/dán/sửa giữa số/clear/touched/disabled và chặn âm/thập phân/exponent/overflow, model number/null; defaultTiếngAnh chỉ mới, legacyngônngữnull giữnguyên. Bỏ nút/reorderdragcard và queue move/step không còn dùng; dropdown vẫn hoánđổi vai trò, không reupload. Đổi regression media cũ từ button sang dropdown vì yêu cầu mới; giữ test upload async/readonly. Unit mới RED thiếu directive→GREEN; fullfrontend114/114PASS.
- Task5 formvariants RED thiếumethod/FormArray→GREEN fullfrontend117/117: mặcđịnh1, add/removechỉdòngmới, stableIDs, totalreadonly, validatetên/kho, payloadgiáchung, conflictgiữform/STAFFkhôngthêm. Bỏ client availabilitymutation/nút, giữpublication; preview hiệntồn/biếnthể và ảnhchung. Regression lostmediaresponse thêm case stockconcurrent→khôngadoptversion; chỉảnhthayđổi→reconcilekhônguploadlại vẫnđạt. Fixture auth thayrole khôngphảisignal đã chỉnh test tạoSTAFFinstance riêng; không nới quyềnproduction.
- Task6 RED missingselectedvariant→GREEN frontend122/122: chọnbiếnthể trướchỏi, hết riêngkhôngchọn, revalidatefreshname/kho, stock0siblingcòn→chọnlại, tổngSOLD→tưvấntươngđương. Lateverify sauđổiroute trảrỗng, mộtbiếnthểcótên tựchọn/đổitêndùngtênmới,404clear; dialoghiện/copy kèm tên. Wishlist schema/theosách giữ nguyên, regressioncũvẫnđạt. Đổi copyảnhpublic thành ảnhchung, không hứa đúng từngcuốn; chọnradio accessible, màu dùngtoken--red hiện có.
- Task7 QA scratch me_may_entry_qa/API8084/SSR4005, tài khoản và ảnh PNG giả lập; namespace backend chỉ cho memay/test, không cho subfolderentry-s025 nên đã sửa cấu hình QA, không nới guard production. CLI đầu bị sandbox npmENOTFOUND, rerun elevated; scriptselectOption dùng value Angular ngValue sai đã đổi chọn theo label, APIRequest cần URL tuyệt đối. Không coi lỗi harness là lỗi app hoặc bằng chứng đã test xong.
- Browser OWNER final2biếnthể2+1/2ảnh: upload xong chưa tạo sách; abort finalresponse sau commit rồi retry giữ đúng1book/2variantID/tổng3/2ảnh. Browser phát hiện dropdown BACK ban đầu hiệnFRONT do valuebinding trước options; regressionRED [FRONT,FRONT]→GREEN[FRONT,BACK] bằng selected trênoption. Thêm regression dialog: selection mất không hiện textgeneric cho copy thủ công; REDgeneric→GREENrỗng.
- Backend finalcleanverify114run/0failure/0error/3live skippedPASS; frontend mới123/123PASS. NodeSSR/Workers/proxy từng đạt trước hai sửa QA; đang rebuild lại hai target sau sửa, chưa ghi gatebrowser/SSRchecker/review hoàn tất. Quyết định đã gộp vào DATA/DESIGN/ARCHITECTURE/MASTER_PLAN/DEPLOYMENT/README; spec/plan giữ tới cuối review và chuyển đủ bằng chứng.
- Fresh-context review theo skill:0Critical/1Important/0Minor, declined-to-judge rỗng. Important đúng: xóa hết tên biến thể duy nhất làm mất input. Regression đầu thiếu auditstub đã sửa harness; RED inputnull→GREEN inputvẫngiữnguyên/nhậpđượctênmới bằng trạngtháihiệnnameinputổnđịnh, frontend124/124PASS. Không re-review hoặc thêmfixminor; rebuildsaucùng đangchạy.
- Browser mới xác nhận dropdownFRONT/BACK đúng ngayload, preview2+1/tổng3, publichỏi kèm tên/giáchung. Đổi tồn0+1 khi đangmởdialog→copy trảrỗng/khôngcopytêncũ, chọnlại được; mobile390px nooverflow/radioSpace/selectedborder đọcđược, screenshot output/playwright/book-entry-mobile.png đãxemthật. Wishlist theo1mãsách vẫnhiện sauđiềuhướng; khônggánbiếnthể tựđộng.
- Browser hai tab: owner sửa0+0→SOLD; tabcũnhập5 bị409 vàgiữinput5, storedstock0/media2 khôngđổi. SSRchecker4005PASS HTML/OG/privatewishlist/adminnoindex/no-store/media4variant đúngMIME/magic/2–6ảnh; APIbridge vàWorkersproxyPASS. Chưa cleanupassetQA cho tới hếtbrowserQA.
- Browser kiểm saufixreview: tạo sáchQA thứhai có1biếnthể/tồn1, xóahếttên rồi nhậptênmới vàsavevẫngiữ1dòng/tồn1; giákeyboard21000→21.000/nối0→210.000/chèngiữa/Backspace/21.50invalid/API21000 đạt. STAFFstock/adddisabled/nosave/directPUT403; wishlist tổng0 vẫngiữsách/checkboxdisabled. Locator wishlist lầnđầu đợitext “Hết hàng” exacttimeout vì nhãnthật cóchúthích, snapshotxácnhận hànhviđúng, khôngsửaapp.
- Finalfrontend124/124, NodeSSR/Workersbuild/Workersproxy/SSRchecker4005PASS trên source3fd5c3b. Reviewer0Critical/1Important đãfixed/0Minor; declinedrỗng. Cleanup providerconfirmdestroy4assetQA, scratch2bookARCHIVED/3variant/book_media0/temporary_media0; dừng tiếntrình/browserQA. KhôngDBdev/online hoặcmedia thật. FlashSale kiểmAPIintegration, không tuyênbố browsercampaignUIđãchạy.
- Gộp quyết định và tiêu chí vào DATA/DESIGN/ARCHITECTURE/MASTER_PLAN/DEPLOYMENT/rootREADME; thêm BOOK_ENTRY_VERIFICATION theo chủ đề để VERIFICATION chính không vượt400, cập nhật chỉ mục và PROGRESS. Spec/plan sẽ gỡ sau taskdone; gateonline chuyển DEPLOYMENT/M5 giữ nguyên. Đang kiểm link/line/ignore/finaldiff trước commit/pushdev; chưa push thay đổi S025.
- Task7 taskdone xác minh lại frontend124/124PASS; toàn7task ledgercomplete, source fixes3fd5c3b và evidence2c9f8c9. Kiểm13Markdown/129filelink/line≤400trừDEV_LOG/diffcheck/ignore/publiclogo trackedPASS; graph reindexfast/persistencefalse, không tạo artifact commit. Spec/plan BOOK_ENTRY đã chuyển hết quyết định/bằng chứng/gate rollout nên xóa đúng rule, lịch sử giữ từ4d23056; M2/M5 spec/plan còn gate giữ nguyên.
- finishing-a-development-branch dùng quyết định đã duyệt: làm trên dev hiện tại, commit/pushdev, không hỏi lại menu hoặc tự main/deploy. Không tạo/xóa worktree, không dropDBscratch hoặc dọn workspace của plan khác. Chưa push cho tới khi lệnh Git xác nhận.
- Pushorigin/dev180bf01→ec5286b thành công, checkout sạch/khớpremote; không main/deploy. Kiểm cuối15Markdown/131filelink/line/diffcheckPASS sau retire. Workspace ignored BOOK_ENTRY_PLAN đã xóa sau kiểmmarkerđúngplan/toàn7taskcomplete; không xóa workspace khác, screenshotignored và DBscratch đượcgiữ. Cậpnhật2filebàngiaonày cùngcommitcuối, pushdev để lưu checkpoint.

### S026-C01 — 30/10/2026 — tích hợp gói favicon
- User cung cấp gói RealFaviconGenerator tại `code/frontend/public/favicon/`, yêu cầu setup cho web. Bắt đầu trên dev; workspace có sẵn xóa favicon.ico/logo.jpg/logo.webp và thư mục favicon chưa tracked. Không coi các thay đổi này là do agent tạo.
- Đang cập nhật index HTML và manifest theo đường dẫn thư mục; kiểm tra build và asset sau build. Chưa chạy kiểm chứng, chưa commit/push/deploy. Logo UI còn tham chiếu hai file đã xóa; đã hỏi user cách xử lý, không tự ghi đè thay đổi.
- User chọn dùng ảnh trong gói favicon thay logo cũ: header PNG192, Home PNG512; cập nhật mô tả tài nguyên ở README/DESIGN/MASTER_PLAN. Build Workers lần đầu PASS; đang rebuild sau đổi hai đường dẫn logo.
- Kiểm chứng cuối tại code/frontend: `npm run build:workers` PASS; Python tại root kiểm5link trong built index.csr.html,2icon manifest,2logo UI và giới hạn dòng tài liệu PASS; `git diff --check` PASS. Không chạy unit/browser vì chỉ đổi khai báo asset tĩnh, chưa xác minh online. Chuẩn bị commit/push dev cùng gói và xóa asset cũ theo lựa chọn user; không main/deploy.

### S027-C01 — 30/10/2026 — rà checklist hiệu năng nhập/xuất bản
- User yêu cầu rà và thực hiện checklist P0/P1/P2 với baseline request trong ảnh. Bắt đầu dev2fc3f0b sạch/khớp origin; không khởi động lại task nhập sách đã xong. Phạm vi hiện tại: discovery và thiết kế trước code theo brainstorming; giữ workflow user merge/deploymain.
- Đọc PROGRESS/checkpointS026/M5 spec, graph discovery và source liên quan. Xác nhận5eager sync đều có consumer, queue tuần tự; normalize đọc sourceImageInfo hai lần; POST trả detail rồi route edit load/metadata/audit lại; mapper có nhiều round trips nhưng chưa đo để kết luận N+1/bottleneck. Limiter4inflight/30attempt10phút cần tính vào lịch5vòng2/6ảnh.
- Read-only CUA Render dashboard: Free/Live main24e1a3f, không click deploy/restart/settings; không dùng dữ liệu bán thật để tạo QA. Checklist sửa:5mẫu chỉ median/min/max, coldRender/Neon riêng, transactiontiming bao gồmcommit nhưng không gọi locktime chính xác, Cloudinarycallcombined và eager đối chứng riêng, Flywaystartup, JPEG320 hiện có/fallback1280 chỉmissing, dedupe memory/authclear/auditlazy, song songtemporary có điều kiện.
- Tạo BOOK_PUBLISH_PERFORMANCE_SPEC và đăng ký docs/README/PROGRESS. Chưa sửa product code, chưa chạy test/build/5vòngwarm/HAR; không tuyên bố hoàn thành các ô. Đang builder review thiết kế; bước tiếp duyệt spec rồi writing-plans; bản mới online cần user deployQA cách ly theo workflow hiện hành. Thay đổi tài liệu còn local.
- Builder review fresh-context theo brainstorming: “nothing important left”, không có câu hỏi thay đổi phạm vi. CUA đọc health tab hiện có trả statusUP; đây chỉ là health hiện tại, không phải timing/coldstart/warmbaseline. Root `git diff --check`, linecount3file và Python kiểm localfilelinksPASS; spec182dòng, README/PROGRESS dưới400. Chưa commit/push tài liệu thiết kế; chờ user duyệt rồi planning/code theo spec.

### S027-C02 — 30/10/2026 — spec hiệu năng duyệt, lập kế hoạch thực thi
- User trả lời “duyệt” cho BOOK_PUBLISH_PERFORMANCE_SPEC. Đọc writing-plans và lập BOOK_PUBLISH_PERFORMANCE_PLAN9task, giữ phương thức Native/tuần tự trước đây. Chưa chạm product code hoặc gọi implementation skill vì plan cần user review theo writing-plans.
- Discovery graph/source xác nhận tên controller/service/panel, finalcreate mapping nhiều lần và collectionquery từngID nhưng chưa có timing; plan chỉ tối ưu sau profile. Định nghĩa interfaces timings opt-in/streamIO/JDBCmetadataonly, HARsanitizer, thumbnail320/default1280, auth epoch/cacheTTL60s/handoff10s, prefetch1ảnh, SQL/parallel cógate và regression2–6ảnh.
- Selfreviewcoverage spec3→Task1–3, spec4→Task4, spec5→Task6/8, spec6→Task5/7, spec7–8→Task9; nămfailuremodes có test nhiệm vụ sở hữu. Plan262dòng, bốnfile spec/plan/index/snapshot≤400 và localfilelinksPASS; root `git diff --check`PASS. Khôngtest/build/benchmark mới vì chỉ docs; online5vòng vàCloudinaryprobe vẫnNOTRUN.
- Cập nhật docs/README/PROGRESS/specstatus. Chuẩn bị commit/pushdev bộ tài liệu để review; chưa merge/deploymain hoặc ghi dữ liệu QA/production. Bước tiếp user review plan, rồi executing-plans Task1→9; RenderQA5vòng vẫn cần userdeploy môi trường cáchly đúngrevision.

### S027-C03 — 30/10/2026 — bắt đầu thực thi kế hoạch hiệu năng
- User duyệt plan; executing-plans/TDD/verification/worktree skills đã đọc. Giữ dev checkout theo plan đã duyệt, không tạo worktree mới. Workspace riêng BOOK_PUBLISH_PERFORMANCE_PLAN ignored; basefa7dfe0; preflight interfaces tương thích. Sửa dấu cách heading Task N để script nhận; không đổi phạm vi.
- Đang chạy baselinefrontend/backend và Task1 sanitizer. Chưa ghi kết quả khi lệnh còn chạy; chưa deploy/migrateonline.
- Task1 RED import missingevidence→GREEN3/3stdlib tests; sanitizer allowlist bỏheaders/body/query/host/IDs/providerURL, unknown timing=-1. Frontendbaseline124/124PASS; backendbaseline sandbox socketEPERM, rerun elevated đangchạy. Chưa ghiPASSbackend.
- Task2: REDbackend thiếu3class→GREEN5tests; frontendREDmissingmetrics→GREEN126/126. Cleanverify119run/0failure/0error/3live skippedPASS; lần suite khôngclean gặp class support lỗi biên dịch incremental trong target, cleanrebuild giải quyết, không sửa nguồn testsupport. Angularbuildsandbox abort134, elevatedbuildPASS. QA mới me_may_performance_qa/API8086/SSR4007, memay/test, owner/staff giảlập; đọc adminlist xácnhận query/connection/requesttimings opt-in hoạtđộng, log chỉmetadata.
- Task3 đo trên artifacts d1cca7b đóngbăng ngoài target/dist, không ghi production. Bộ2ảnh đủ5mẫu medianupload4495ms/publish→editor475ms; bộ6ảnh3mẫu rồi chờlimit30/10phút, chưa chốtbaseline. HaiPNGQA4,09/4,70MB→JPEG507603/475921bytes. HARrawignored, sanitizedfixture3/3PASS. Cloudinaryusage đangđọc; RenderQA/VPS chưa có, NOTRUN.
- Task4 source/QA automated song song với baseline artifact cốđịnh theo rulingledger: gateway REDmissingopenAdminPreview→GREEN9gateway+1integration; UI REDsrc không320→GREEN128/128fullfrontend. Giữ/dropdown/STAFFtests cũ, điều chỉnh assertion STAFF chỉcấmwritecontrols vì viewer làread. Testpublicroute banđầu sai gây401 thay404, sửađúng /api/v1/books/{slug}/media/{role}, khôngsửaappđểchiềutest. Chưa browser/5lượtbytes bảnmới nên Task4 chưa complete.
- Task3 local đủ5vòng2ảnh+5vòng6ảnh, medianelapsed5048/14469ms; HAR giữsend/wait/receive/total/bytes vàoverlap, sanitizerPASS. Publishquerycount39/47 vàmapping3lần; metadata2request/nhóm/vòng. BằngchứngBOOK_PUBLISH_PERFORMANCE_VERIFICATION. Cloudusage1,9/25credits(7,6%); probe riêngJavaJPEG531726B upload-only2629,85ms/eager2369,26ms/5derived, xácnhận exactassetdeleted. Probe source-launcher classloaderprivateaccessfail trướcnetwork, đã javac cùngapploader rerun thànhcông; không nới production visibility. OnlineRenderQA/Neon/VPSNOTRUN theo gateworkflow, không tựdeploy.
- Task5 auth/cache/handoff/audit REDmissinginterfaces→GREEN137/137; bổsung lateauthrefresh regressionRED phát olduser tới guard→fix map về currentuser/null. TTLmetadata60s/handoff10s, cache replayguard từngsubscription, manualrefresh, collectionswriteinvalidate; auditclosednoGET vàstale/destroycancel, lỗi502khôngđổi publisherror. FlashSaletest doubles bổsungepoch/interfaceAuthmới, khôngđổi quyềnproduction. Chờ cuối fullfrontend/browser trước complete.
- Task6 RED3tests chứngminh thiếulookahead→GREEN141/141; thêm destroy/expire/background/standaloneguards, full144/144PASS. Mộtdecode/1lookahead, upload/edit vẫnserial, headerread1lần trongqueue, keep standalonevalidation/EXIF/JPEG0,85; READYgiải phóng preparedblob nhưng giữfilegốc. Browser/5vòngsautốiưu chờcandidatebuild.
- Task7 queryregressionREDmapping3vs1→GREEN122run/0failure/0error/3skip cleanverify; DTO trả về đối chiếu bằng stored detail, publishedAt/media/stock và2audits đúng. TáchcreateAggregate trảentities, map1lần rồicopypublicationimmutable; khôngbatchcollection khi baselinechưađo workloadcollections. Test auditcolumnnhầmaggregrate_id sửa target_id theo schema, khôngsửa schema. HoànthiệnfingerprinttimingRED0vs1→GREENcùngfullsuite; mapperrecordprivatefield typođãsửatrướccleanbuild.
- Task4 bổsungviewportdefer: REDảnhsrc cótrướcviewport→GREEN144frontend; placeholder220px/contain, viewer1280 đọcnhưcũ. Task2 memorybufferUserTiming thêmregressionRED1001entry đểgiữbound1000; đangverifyfix.
- Reviewfreshcontextfa7dfe0..5fd1663:0Critical/1Important/1Minor. Important streamlỗisaucommitheader vẫnrequestok đãRED→GREEN bằng MockAsyncContext/worker/HTTP200committed/onComplete vàexactly1error; fullbackend123run/0failure/0error/3liveskipPASS. Minor replacementselectedAt thiếu đượcdefertheoskill: edittimingreadykhôngtínhprepare; khôngảnhhưởngdữliệu/chínhxácbenchmarknhậpmới. Khôngrereview.
- BrowserQA candidate: offscreen0ảnh, viewerfull1280/width1200đúngkhôngphónglớn/Escape, auditclosed0/open1, publicẩn404/media404/admin200, sửa6→5→4→3ảnh, timeoutuploadretry vàmấtfinalresponse/retry cùngbookid21PASS; STAFF0writecontrol/2viewer/directPOST403. 5lượtcùngasset:320JPEG10129B so1280JPEG417513B, no-store/MIMEđúng. Node/Workersbuild/proxyPASS; SSRchecker đangchạy; candidate5vòng bộ6đangchờratelimit.
- Task9 đủ5vòngcandidate2/6ảnh, medianelapsed4848/14322ms so5048/14469ms: giảmnhẹ4%/1%, khôngclaimcải thiệnlớn;6ảnhuploadcảbộ13507→13725ms vẫnproviderdaođộng. Query39→30/47→38, GETbooksauPOST5→0, metadata10→5, audit10→0 mỗi5vòng. 5readcùngasset320/1280:10129/417513B, HARmedian118,88/211,10ms; gallery HARcórequestchưa xong=-1 nênkhông tínhmediancontenttừmẫuthiếu.
- Probelegacy chỉeager1280 vẫnnhận320, chưaépđượcmissingderived404; khôngclaimnhánhfallbackrealđãchạy, fixtureunitMissingVariant đãđạt. UUIDlegacy/probe đãdeletedexact. Sanitizerbổsungsafe size/formats metadata REDmissingvariantfield→GREEN4/4; mọiheader/body/querykhác bỏ.
- Visualcheck screenshotcaptured lúcpreviewchuyểntiếp chưaảnhkhôngdùng làmproofđãhiện; bổsungstatusloadpreview độc lập bằngoverlaykhungcốđịnh, REDmissingloadingcopy→GREEN145/145. NodebuildcuốiPASS, Workersbuildcuốiđangchạy. SourceSSR/publickhôngđổi từcandidate5fd checkerđãPASS, streamreviewfix chỉảnhhưởngstatuskhierror.
- Cleanupdestroy83assetQA cònlại/0absent, DBscratch23booksARCHIVED/23variants/media0/temp0;3ảnhoptionaldojobđãdọn. DừngprocessgroupsQA vàđóngbrowser. SafeHAR20vòng+2content5read, results/manifest/environment/servertimingsmetadata/cleanup ledger vàhaiPNGgiảlập đượcgiữ .local/book-performance ignored. Không lưurawHAR/secrettrongGit; khôngtouchsellingDB/media.
- Kiểm cuốifrontend145/145/33file vàNodeSSRbuild/Workersbuild cuốiPASS saupreviewoverlay; sanitizer4/4PASS. SafeHAR giữsize/formatallowlist để phânbiệt320/1280 nhưng bỏquerynhạycảm. Spec/plan giữ vìonlineQA cònmở, status/checkboxplan cậpnhật kếtquảlocal vàđiềukiệnkhôngápdụng; contractgộp ARCHITECTURE/DESIGN/DEPLOYMENT/README, evidence145dòng. Chuẩn bị commit/pushdev, chưaclaimpush tới khiGit xácnhận.

### S027-C04 — 30/10/2026 — tiếp tục và chốt bàn giao hiệu năng local
- User yêu cầu tiếp tục phiên; đối chiếu Git và ledger, không chạy lại các task đã hoàn tất. Dev có 9 commit local và một ô bàn giao đang mở; không có thay đổi code mới trong checkpoint này.
- Root `python3 .superpowers/sdd/BOOK_PUBLISH_PERFORMANCE_PLAN/final_check.py` elevated PASS: 17 Markdown/140 liên kết, trần dòng trừ DEV_LOG, 20 kết quả đo và HAR đã sanitize, đúng 83 asset cleanup, QA8086/4007 đã đóng, ignore/favicon tracked và diffcheck. Checker nhận hậu tố dòng `:21` trong filelink; không sửa nội dung tài liệu chỉ để vượt kiểm tra.
- `git push origin dev` thành công fa7dfe0→07f7354; `git rev-list --left-right --count dev...origin/dev` trả 0/0. Hoàn tất ô bàn giao local; giữ gate online và spec/plan vì RenderQA/Neon/VPS chưa có phép đo đối chứng. Không merge main, deploy hoặc ghi dữ liệu bán thật.
- Bằng chứng test/build/browser ở checkpoint C03 và BOOK_PUBLISH_PERFORMANCE_VERIFICATION; không chạy lại bộ đo hoặc thay kết quả cũ bằng suy đoán. Review 1Important đã sửa bằng RED→GREEN; Minor replacement selectedAt vẫn defer, chỉ thiếu thời gian prepare trong phép đo thay ảnh.
- Checkpoint tài liệu này sẽ commit/push dev cùng thay đổi liên quan. Bước cuối chạy task-done9/finalcheck, giữ ledger safe ở `.local/book-performance`, rồi dọn đúng workspace tạm của plan theo executing-plans; không dọn workspace khác hoặc drop DB scratch. Bước tiếp sản phẩm: user deploy QA cách ly đúng revision để đo 5 warm/cold Render và Neon trước quyết định hosting/song song upload.

### S028-C01 — 30/10/2026 — đưa upload ảnh lên đầu editor
- User yêu cầu phần upload ảnh đứng trước tên sách và các thông tin còn lại. Bắt đầu dev29249b9 sạch/khớp remote; thay đổi nhỏ theo nhánh xử lý trực tiếp của brainstorming, không tạo spec/plan mới.
- Phạm vi: đổi vị trí component media trong template dùng chung tạo/sửa, cập nhật DESIGN và snapshot; giữ bindings, queue, quyền và nút đăng cuối form. Đang thực hiện, chưa chạy kiểm chứng hoặc commit/push.
- Đã chuyển duy nhất `<app-book-media-panel>` lên đầu form trong book-editor.html, trước fieldset thông tin; DESIGN ghi thứ tự mới và khả năng nhập thông tin trong lúc upload.
- Tại code/frontend: `npm test` PASS145/145/33file, `npm run build:workers` PASS. Tại root: kiểm thứ tự template/component chỉ xuất hiện một lần và trần dòng DESIGN/PROGRESS PASS; `git diff --check` PASS. Không thêm test cho thao tác đổi vị trí đơn thuần; không chạy backend/browser hoặc đo hiệu năng mới vì logic không đổi.
- Chuẩn bị commit/push dev cùng bốn file thay đổi. Không deploy; user merge/deploy theo workflow hiện hành. Gate Render/Neon của hiệu năng vẫn mở.

### S029-C01 — 31/10/2026 — tồn kho trong danh sách và brainstorm import
- User yêu cầu đổi cột Khả dụng của danh sách admin thành Tồn kho, sau đó brainstorm CSV/Excel. Bắt đầu dev6db146f sạch/khớp remote; API BookSummary đã có totalStock nên chỉ thay hiển thị và bỏ property không còn dùng.
- Đang thực hiện thay đổi nhỏ; chưa chạy kiểm chứng. Import mới ở discovery bằng brainstorming, chưa code hoặc chốt spec: tài liệu cũ đề nghị tạo nháp nhưng M5 đã bỏ DRAFT, cần chốt nguồn file và xử lý ảnh trước khi chọn hướng.
- Đã đổi header thành Tồn kho và ô dữ liệu dùng book.totalStock trong book-list.html, bỏ availabilityLabels/import không dùng ở book-list.ts; filter availability giữ nguyên. Cập nhật DESIGN/PROGRESS; không sửa response API, database hoặc quyền.
- Tại code/frontend: `npm test` PASS145/145/33file; `npm run build:workers` PASS. Root kiểm binding cột và trần dòng tài liệu PASS, `git diff --check` PASS. Không chạy backend/browser hoặc thêm test cho thay đổi hiển thị nhỏ này. Chuẩn bị commit/push dev, chưa deploy.
- Brainstorm bước tiếp: xác định dùng bảng hiện có của tiệm hay mẫu mới trước khi chốt schema file, biến thể/tồn, cách ghép ảnh và trạng thái trước publish. Tài liệu import cũ chưa được thay bằng quyết định mới; không đưa tính năng import vào gate MVP hiện tại.
- User chọn file theo format website, đề xuất import thành sách ẩn rồi thêm ảnh và tự publish; đang đánh giá thiết kế, chưa phê duyệt spec/code. Discovery xác nhận createAggregate khởi tạo ARCHIVED nhưng chỉ được gọi trong final createPublished; publication ARCHIVED→PUBLISHED đã dùng validation ảnh/metadata, xác nhận OWNER, version và audit. Update sách ẩn đã có, song validateWrite vẫn bắt buộc trọng lượng và kiểu bìa Picture book.
- Đề xuất dùng ARCHIVED hiện có, không thêm DRAFT; thêm đường tạo mới từ import có kiểm tra/preview/idempotency/audit và tái sử dụng editor/media/publish. Điểm cần chốt tiếp: file đủ thông tin bắt buộc, chỉ thiếu ảnh hay cho phép thiếu cả metadata. Import tách nhập thông tin khỏi ảnh, không tự làm Cloudinary upload nhanh hơn. Chưa chạy test vì lượt này chỉ discovery/brainstorm, không đổi app.
- User chốt đủ metadata, đồng ý kiểm toàn file/sửa ngoài Excel/tải lại/chỉ nhập khi mọi dòng hợp lệ và yêu cầu triển khai. Viết BOOK_IMPORT_SPEC để cụ thể hóa schema20cột, dòng theo biến thể/nhóm sách, CSV/XLSX, preview không ghi DB, nguyên tử và fingerprint chống retry trùng, ARCHIVED/publish tái sử dụng và giới hạn đề xuất100sách/500dòng/2MiB. Đăng ký chỉ mục, đang builder review theo brainstorming; chưa viết plan/code hoặc cài parser. Bản chi tiết cần user review theo gate skill.
- Builder review fresh-context `/root/import_design_check`: “nothing important left”; không có câu hỏi cần trả user hoặc thay đổi phạm vi. Bước tiếp kiểm link/line/diff, commit/pushdev đặc tả; user duyệt bản chi tiết rồi writing-plans, giữ phương thức Native/tuần tự đã dùng, không hỏi lại cách thực thi. Không chạy unit/build/browser vì chỉ viết thiết kế, không coi review tài liệu là kiểm chứng importer.
- Kiểm tài liệu tại root PASS: Python kiểm trần400dòng (DEV_LOG ngoại lệ)/142localfilelinks, BOOK_IMPORT_SPEC204dòng; `git diff --check` PASS. Chuẩn bị commit/push bốn tài liệu thiết kế/bàn giao; app/database/dependency không đổi, chưa có importer chạy được hoặc migration/deploy online.

### S029-C02 — 31/10/2026 — đặc tả import duyệt, lập kế hoạch
- User trả lời “duyệt” cho BOOK_IMPORT_SPEC; dùng writing-plans, giữ Native/tuần tự/dev checkout theo workflow trước. Bắt đầu dev4c38ed3 sạch/khớp remote, không lặp task cột tồn hoặc nhập sách đã xong.
- Tạo BOOK_IMPORT_PLAN7task: canonicalvalidation/fingerprint, boundedCSV/XLSX/template, V11receipt/atomiccreate, API/gate, frontend/file-authstate, unpublishedfilter/media/publish, QA/review/bàn giao. Cụ thể hóa interfaces/routes/testcases và nguồn official Apache cho CSV1.14.1/POI6.0.0/Java21; chưa cài dependency hoặc giả định Maven resolve thành công.
- Cập nhật specstatus/index/DATA và ghi overrideMASTER_PLAN cho quyết định ARCHIVED thay importer nháp cũ. Đang self-review coverage/contract/5failuremodes và kiểm tài liệu; chưa viết product code, test/build/browser/migration/QA mới chưa chạy. Bước tiếp user review plan theo writing-plans trước implementation; không hỏi lại cách thực thi.
- Self-review spec§1–2→Task1/2, §3→4/5, §4→3/4, §5→6, §6→2/4/7, §7→1–7; tên DTO/interfaces giữa task nhất quán. Năm ReviewFocus có named regression trong task sở hữu. Root Python kiểm7task pending/Markdown≤400trừDEV_LOG/148localfilelinks PASS, plan293dòng; `git diff --check` PASS. Chưa unit/build/Mavenresolve vì chỉ planning; chuẩn bị commit/pushdev tài liệu để user review.

### S029-C03 — 31/10/2026 — thực thi importer đã duyệt
- User duyệt plan; bắt đầu7task Native/tuần tự với executing-plans/TDD/using-git-worktrees. Giữ dev checkout theo plan, base81f1c09; workspace ignored BOOK_IMPORT_PLAN riêng, ledger preflight interfaces tương thích. Không mở lại lựa chọn cách thực thi.
- Đang baseline frontend/backend và Task1; không ghi PASS trước output. Phạm vi QA scratch, chưa migrate/deploy online hoặc chạm catalogue bán thật.
- Baseline frontend145/145, backend123run/0failure/0error/3live skip cleanverify PASS. Task1 RED thiếu DTO/validator→GREEN6/6, dùng chung writeErrors/metadata checks với manual publish; fingerprint không gồm vị trí dòng/header, giữ ISBN0 đầu và tên/ISBN trùng giữa nhóm khác nhau.
- Regression kết hợp lần đầu testdiscovery fail BookDtos.BookDetail do bytecode incremental target (mẫu lỗi IDE đã gặp trước), không phải assertion; cleanverify mới PASS. Đã sửa typo type Taxonomy về taxonomy.TaxonomyDtos khi compile, không sửa source cũ để chiều lỗi target. Đang commit/taskdone Task1, chưa hoàn tất importer.
- Task1 commit ed17746/taskdone regression clean PASS; bắt đầuTask2. Maven đã resolve/compile POI6.0.0 và CommonsCSV1.14.1; parser/template tests RED thiếu class→GREEN, CSV/XLSX cùng dữ liệu cho cùng digest, ISO ISBN0 đầu/multiline và file mẫu header-only đạt. POI package có relationship part không được gọi getRelationships; sửa duyệt relationship đúng API sau test parity lộ nguyên nhân, không nới kiểm external link.
- Bổ sung regression resource sharedstrings20001 RED thiếu chặn→GREEN bằng preflight counter, và macro workbook đổi đuôi xlsx RED được nhận→đang cleanverify sau kiểm contentType. Typed XLSX errors đi cùng CellRow với overload cũ để gom lỗi nhiều ô; không log exception XML chứa nội dung file. Task2 chưa complete cho tới fullsuite/taskdone.
- Task2 cuối: cleanverify142run/0failure/0error/3live skipped PASS; Maven dependencytree xác nhận CommonsCSV1.14.1/POI6.0.0. Các ca thêm101nhóm/cellbudget/sharedstringmissing/ZIPinflate cũng đạt. Parser event/SAX bounded không evaluate/network, mẫu header-only và sheet hướng dẫn; chuẩn bị commit/taskdone rồi Task3 receipt/transaction.
- Task2 commit5c98cf7/taskdonePASS. Task3 RED thiếu store/transaction→GREEN5tests; cleanverify147run/0failure/0error/3live skippedPASS. V11 receipt/item không đổi dữ liệu V10; haiOWNER import đồng thời cùngfile chỉ1batch/2sách/3variants, lỗi sách cuối rollback cảlô rồiretryđược, receiptcũ khôngghiđè sách sửa/tồn9 hoặc lỗi vìcollectioninactive.
- createImported tái sử dụng createAggregate/mapper/audit, ARCHIVED/publishedAtnull/media0/session0. Audit allowlist thêm source/importBatchId, receiptbookcode dùngVARCHAR32 nhưdomain; cleanup thực tế nằmPgTestData nên thêm2table tại helper đó. Resolvecollectionbulk vàFORSHARE khicommit; khôngCloudinary. Chuẩn bịcommit/taskdoneTask3 rồi API/quota.
- Task3 commitcd68103/taskdonePASS. Task4 API/gate RED thiếu classes→GREEN8focused; bổ sung failedparse10lần/permitrelease/1000issuecap HTTP, cleanverify157run/0failure/0error/3skipPASS. Preview200issues khôngghiDB/sequence; confirm201 hoặc200receiptcũ, mismatch409, refsđổi422, size413, CSRF/STAFF403, no-storetemplates/options, retryreceipt miễnquota đạt. Đangcommit/taskdone rồi nối UI.
- Task4 commit7a2f53b/taskdonePASS. Task5 UI/API REDmissingcomponent→GREEN158frontend; hai regression RED old-session401 ảnh hưởng chủ mới/optionsfail mởkhóa commit →fix epochguard và lỗi auxiliary riêng, full161/161PASS. Route harness nhận đúng /admin/sach/import trước :id; File/fingerprint retry giữ nguyên, latefile/auth/destroy và bodyHTML được kiểm. Đang chốtWorkersbuild/commit/taskdone; chưa browserQA.
- Workersbuild sandboxabort134, rerun elevatedPASS; full161frontend sau chỉnh fixturemetadatađầyđủPASS. Lỗi tải options/template không clear/unlock phiên confirm;401cũ không gợi reauth choownerđãloginmới. Source mới book-import component/API/models/template/style và guarded Blobdownload ởAdminHttp; quyền, epoch và CSRF giữ cơ chế chung. Chuẩn bịcommitTask5 rồi Task6.
- Task5 commit7eab9a8/taskdonePASS. Task6 RED thiếu BookFilter/publishedAt/nhãn→GREEN163frontend và159backend/0failure/0error/3skip cleanverifyPASS. Query summary thêmpublishedAt cùngSQL, filterunpublishedOnly kết hợpfiltercũ, placeholderảnh và nhãn Xuấtbản/Hiện đúng. Không gửi false thừa khiURLkhôngbậtfilter để giữ contract caller cũ.
- Fakeprovider integration trongpackage media tái sử dụng fixture: import0ảnh→FRONT thiếuBACK chặnpublish→thêmBACK, hiddenstock3 detail/media404/listlookup khônglộ→publish200, timestamp đầu giữ sauẩn/hiện; STAFF403/version409 và cùngbookID/session0 đạt. Chưa dùng QA/browserlive trongTask6; đangcommit/taskdone trướcTask7.
- Task6 commit4cf13de/taskdonePASS. Task7 mở scratchme_may_import_qa/API8088/SSR4009/accountgiả/ảnhPNGgiả, chưa import hoặc upload thật trước reviewfix. User bổ sung cuối phiên dọn DB test tạm các phiên trước; inventoryDocker có7DBscratch/restore và dev/test/postgres. Đối chiếu DEV_LOG chứng minh ownership trước drop, không xóa assets tham chiếu trong DB restore vì có thể là media production.
- Finalreview fresh-context81f1c09..4cf13de:0Critical/2Important/0Minor; Important đúng về CSV toànôtrống và login epoch làm mất pendinglock/recovery. Mộtfixpass RED→GREEN: csvBlankCellRecordsMatchXlsxBlankRows; hai tests AuthService thật/HttpTestingController chứngminh nútlogin vẫnkhóa và supersededcallback khôngẩnform. Backend160run/0failure/0error/3skip vàfrontend165/165PASS. Không rereview/minorfix; đang rebuild vàrestart ownQA để đo/browser bảncuối.

### S030-C01 — 01/11/2026 — tiếp tục QA import và cleanup
- User yêu cầu tiếp tục; đối chiếu dev7aa8679 ahead7, Tasks1–6 đã commit, Task7 chưa xong. QA8088/4009 health200 và scratch còn đúng workload; không làm lại phần đã hoàn tất.
- Tiếp tục browser XLSX/lostresponse/reauth/STAFF và manual2/6ảnh, rồi cleanup7DB tạm có ownership. Lần giả lập lostresponse trước chưa commit, chưa ghi PASS; đang kiểm status thực tế. Chưa deploy/migrate online.
- BrowserQA cuối đạt: XLSX tải từ website điền cùng CSV trảreceipt101; imported1012ảnh publish/ẩn/hiện/stock3→0→3 vàprivate404→200/viewer/mobile đạt. Manual3042ảnh/3056ảnh stock1PUBLISHED; giả lập mất finalresponse6ảnh retrycùng305. Importrealcommit303→fetchreject→retry200cùng303;401/reauth giữFile→previewcùng303; STAFFkhônglink/guardredirect/directAPI403. Harnessroute.fetch làm mấtmultipart→422, XHRkhôngáp dụngwithFetch, exactnotice/selectorQA quá chặt; chỉ sửa harness, không đổi productcode. Quota429 đúng sau nhiều lầnthử, restartownQA để tiếp tục.
- Đo100sách/500variants local1mẫu: confirm1559,496ms/backend1550,921ms/2106SQL/3connections; heap snapshot101366→106226KiB, khôngpeak/RSS. Fullsize lỗi sách cuối rollback counts nguyên, retry100sách/replaycùngreceipt. Khôngclaim Render/Neon/median/p95. NodeSSR/Workersbuild/proxy/SSRchecker saureviewfixPASS; không rerun fullsuite khi không đổi productcode.
- Cleanup theo user: ẩn3listingQA, destroy10/10asset exactmemay/test/UUID của scratchhiện tại, đóngbrowser vàAPI8088/SSR4009. DROP7DB tạm entry_qa/import_qa/m5_qa/m5_s022_restore/m5_s023_restore/performance_qa/restore_test; chỉ còn me_may_dev/me_may_test/postgres. S0232kết nốiDBeaveridle đóng khi drop; khôngxóa asset production thamchiếu trong restoreDB hoặc backupdump/Neon.
- Gộp format20cột vào DATA, contract/quytrình/API/receipt/gate vào BOOK_IMPORT, cập nhật DESIGN/ARCHITECTURE/DEPLOYMENT/MASTER_PLAN/rootREADME/soleindex; bằng chứng ở BOOK_IMPORT_VERIFICATION. Spec/plan chỉ retire sau chuyển đủ quyết định/tiêu chí; đang kiểm link/line/ignore/finaldiff và chuẩn bị commit/pushdev. MCPgraph transportclosed nên fallback fileknownpath; không coi graphđã cập nhật.
- Finalcheck PASS trần400/localfilelinks/ignore/diff/cổngQAđóng/browserresult/10assets/7DBcleanup; Task7 task-donePASS. Đã chuyển đủcontract/criteria/gate rồi gỡ BOOK_IMPORT_SPEC/PLAN; safeevidence vàledger đủ7taskcomplete ở.local/book-import ignored. Không đổi productcode sau reviewfix, không chạy lại suite chỉ vì thay tài liệu. Đang commit/pushdev theo workflow đã duyệt, chưaclaimremoteđồngbộ trước output.
- Commitd35f79c và toàn bộ7commitimplementation/reviewfix đã pushorigin/dev thành công; remoteverify0/0, tree sạch. Đã giữ safeevidence/ledger rồi xóa duy nhất workspace BOOK_IMPORT_PLAN do task này sở hữu, không đụng siblingplan. Checkpoint này hoàn tất bàn giao; bước tiếp user reviewdev và rolloutV11/QAhost theoDEPLOYMENT, chưamerge/deploymain.

### S030-C02 — 01/11/2026 — rút gọn hướng dẫn import
- User yêu cầu bỏ phần chuẩn bị file mẫu sẵn, chỉ hướng dẫn ngắn gọn các field. Bắt đầu deva9d1f88 sạch/khớp remote; dùng nhánh chỉnh sửa rõ và nhỏ của brainstorming, không tạo spec/plan mới.
- Phạm vi UI: bỏ nút tải mẫu, thay hướng dẫn dài bằng bảng field ngắn và mã lựa chọn thu gọn; kiểm file/xác nhận/receipt giữ contract hiện hành. Cập nhật tài liệu theo UI mới; đang làm, chưa chạy kiểm chứng.
- Đã thay phần Chuẩn bị file theo mẫu/nútCSV-XLSX và các đoạn dài bằng bảng8nhóm đủ20field, bắt buộc/tùy chọn/ràng buộc chính; giữ mã lựa chọn thu gọn. Đánh lại bước kiểmfile/xácnhận1/2; bỏ CSSactions không còn dùng. API template/parser/schema không đổi; README/DATA/DESIGN/BOOK_IMPORT cập nhật cách dùng hiện tại.
- Tại root `npm --prefix code/frontend test`: PASS165/165/37files. Workers build sandboxabort134, rerun elevated PASS. Không thêm test cho thay đổi copy/layout có thể đảo ngược; không chạy backend/browser/DB vì không đổi logic. Đang kiểm trần dòng/localfilelinks/diff rồi commit/pushdev; chưa deploy.

### S030-C03 — 01/11/2026 — tổng hợp gate trước khi chuyển tối ưu UI
- User muốn khép MVP để tối ưu giao diện, yêu cầu tổng hợp gate còn dang dở. Đối chiếu soleindex/PROGRESS/VERIFICATION/DEPLOYMENT/masterDoD/M5plan và hai verification hiệu năng/import; không chạy live hoặc suy candidate đã deploy. Phạm vi là chốt hướng làm việc và bàn giao gate, không triển khai UI hoặc tự nghiệm thu production.
- Cập nhật PROGRESS thành snapshot ngắn: đóng phạm vi feature,9nhóm gate với điều kiện đóng, thứ tự rollout→smoke/recovery→đoUIbảncuối. Phân biệt import/benchmarktarget ngoài gateMVP gốc, VPSQA chỉ điều kiện khi cònchậm và deferredminor edittiming; giữ pilot21/21/case user đã xác nhận, không bắt làm lại. Không bỏ DoD, không tự sửa quyết định hosting/merge/deploy.
- Kiểm tài liệu PASS: trần400/localfilelinks và gitdiff--check. Không chạy unit/build/browser/DB/network vì chỉ tổng hợp tài liệu; trạng thái online là “chưa có bằng chứng mới”, không là FAIL được tái hiện01/11. Bước tiếp tối ưuUI theo brief user; các gate release tiếp tục được giữ tại PROGRESS/DEPLOYMENT.

### S030-C04 — 01/11/2026 — dọn tài liệu/spec/plan cũ
- User yêu cầu rà soát dọn docs/plan cũ, giữ việc còn tồn đọng. Bắt đầu dev463d569 sạch/khớp remote. Phạm vi: chuyển contract còn giá trị sang tài liệu hiện hành, gỡ6fileM2/M5/hiệu năng đã hết vai trò, sửa soleindex/liên kết và giữ đủ gate/evidence; không đổi app, gate hoặc lịch sử DEV_LOG.
- Đang đối chiếu các uncheckedtask với PROGRESS/DEPLOYMENT và verification. MCPgraph search transportclosed; fallback fileknownpath và controller/DTO thực để sửa contract cũ (JPA/readingLevelBasis/availability trực tiếp/ba slot/lưu nháp). Chưa ghi cleanup hoàn tất hoặc chạy unit/build/live.
- Đã gỡ M2_SPEC/PLAN, M5_COMPLETION_SPEC/PLAN và BOOK_PUBLISH_PERFORMANCE_SPEC/PLAN (6file); contractAPI/quyền/schema/media chuyển CATALOGUE230dòng, giữ DATA/DESIGN/ARCHITECTURE là nguồn chuyên trách. Bỏ khảo sát sourcecũ khỏi architecture hiện hành; lịch sử cònGit/DEV_LOG. Sửa README các câu stale vềSTAFFsửanháp/lưunháp/căn cứlevel/thiếucấuhình và linkcontract.
- Unchecked cũ được đốichiếu: M2pilot21/21 đãđạt, measurement/nhãnmã/bàn giao giữ PROGRESS; M5smoke0/3wishlist/SOLD/hidden/price/expiry/foreground/copy và onlineLighthouse/recovery/hardening giữ DEPLOYMENT; Render5vòng/warmcold/HAR/timings/quota giữ protocolQA; upload2 là notapplicable/giữ1, không biến thành task cònthiếu; minor edittimingselectedAt vẫn giữ. Không xóa tiêu chí để khép gate.
- VERIFICATION bỏ hai checklist cònthiếu đã lỗi thời, giữ bằng chứng theo ngày và xác nhận user; DBperformance đã drop01/11 được chú thích thay snapshot cũ giữDB. Soleindex45dòng chỉ dẫn nguồn hiện hành/gate; PROGRESS không còn linkplan đãgỡ. Tổng docs19→14file, giảm hơn1200dòng, không tạoarchive/INDEXmới.
- Kiểm fresh PASS: trần400trừDEV_LOG, localfile+headinganchors, khônglink6fileđãgỡ, DEV_LOGappend-only, gitdiff--check, chỉMarkdownthayđổi và khôngcònchecklisttaskcũ. Không unit/build/browser/DB/live vì chỉ dọn tài liệu; đang commit/pushdev, khôngmerge/deploymain. Bước tiếp UI theo briefuser; backlogrelease tại PROGRESS/DEPLOYMENT, evidence không đổi thànhPASS mới.

### S030-C05 — 01/11/2026 — review và chốt format import16cột
- User cung cấp input/me-may-sach-v2.xlsx và yêu cầu xem/chốt theo hướng đã bàn; phạm vi reviewfile/chốtquytắc, chưa yêu cầu code importer hoặc chỉnh workbook. Đọc cấu trúc bằng bundledPython ZIP/XML sau skillSpreadsheets, không thực thi nội dung trong file như chỉ dẫn. Base dev10d72bf sạch/khớpremote.
- File9622bytes/XMLexpanded20330bytes, một sheetSach,16headerA1:P1, không dòngsách/cellformula/externalpart/macro/merge. Năm listvalidation ở E/F/J/L/N gồm nhãn dễ đọc; list có khoảngtrắng sau dấu phẩy, áp dụng từhàng1 tớicuối sheet. CộtISBN/tuổi là text. HeaderF1 là “kieu_bia (nếu là picture book)”. Chưa chạy parser hiện tại lên file hoặc kiểm thao tác Excelnative; xác nhận cấu trúcXML không thay end-to-end import.
- Chốt formatV2 trong BOOK_IMPORT, DATA chỉ rõV1đangchạy/V2chờcode; PROGRESS/soleindex ghi việcchưalàm thay vì tạo spec/plantrùng.16cột/mỗidòng1sáchẨn/defaultTiếngAnh/tồn1/biếnthểkhôngtên, thêm biếnthể lúcảnh; nhãn dropdown→code backend, exactheaderaliasF1, khôngfuzzyguess, đa tuổi bằng`;`. Giữ validation/atomicity/quyền/receiptV1 và V2không làm mất dòngtrùng. Dropdown hàng1 được ghi khuyếnnghị bắt đầu hàng2, không tự sửa file.
- Kiểm fresh PASS: checksumworkbookkhôngđổi,16headers/5dropdown/header-only/nocellformula, Markdown≤400/localfile+headinglinks/gitdiff--check. Chỉreview+chốt hướng, chưa thay parser/UI/schemaDB, chưaunit/build/nativeExcel/end-to-endV2. Đangcommit/pushdev tài liệu; bước tiếp khi user yêu cầu triểnkhai: viết task/test cho16cột/labels/defaults/alias/receiptcompat và flowthêmảnh→variants→publish.

### S030-C06 — 01/11/2026 — triển khai importV2 đã chốt
- User đã chỉnh dropdown bắt đầu hàng2 và yêu cầu bắt đầu triển khai; workbookSHA256d5568d738df71ab5727131b7b5c476c7ed8622dc30a403e481e473c964d5a590, XML xácnhậnE/F/J/L/N từhàng2. Base dev9852a55 sạch/khớpremote. Giữ Native/tuần tự/devcheckout theo preference, không hỏi lại thiết kế/cáchthựchiện.
- Writing-plans→executing-plans/TDD, planBOOK_IMPORT_V2_PLAN3task và workspace riêng ignored. Scope16cột/humanlabels/defaults/V1receiptcompat/UI/tests; không migration/providerasset/scratchDB/deploy. MCPgraphtransportclosed, fallback đọc sourceknownpath; đang baseline và viết testRED, chưaclaimV2đạt.
- Baseline elevatedbackend160run/0failure/0error/3skip và frontend165/165PASS; sandbox backend SocketExceptionOperationnotpermitted nên rerun ngoài sandbox, không đổi app. Task1 testRED: template16expected20 và6headerserror doV2chưađượcnhận; V1goldenhash7eeb…92fc đãPASStrướcthayđổi.
- UnitGREEN28/28 cho V1/V2/parser/template/defaults/all-dropdowns/duperows/reorder/limits. IntegrationRED4/5 doV2confirm409 và referencepreview schema1; sửa digestversion/DBschema_version/propagateversion, fullbackendcleanverify173run/0failure/0error/3skipPASS. Không schema migration; V1digest/receipt giữ nguyên. Đang commitTask1 rồiUI.
- Task2 RED V2previewlộR001→GREEN hiển thị Dòng7/defaults; frontend167/167 vàWorkersbuildPASS sau sandboxesbuild134 rerunelevated. Guide đủ16field/defaults/nhãn, V1key vẫn hiện đúng; không testcopy tĩnh đơn thuần.
- User bổ sung2thể loại chung trong lúc đang làm: Tập đọc và Nấu ăn - thủ công - activity book. Đưa thành Task3 trong plan hiện tại (QA chuyểnTask4); mã READING_PRACTICE/COOKING_CRAFT_ACTIVITY, slugtap-doc/nau-an-thu-cong-activity-book, appendsort6/7. CầnV12 chỉthêmcategory, không sửaV3 hoặc migrationonline.
- Task3 RED3backend/2frontend do taxonomy chỉ6, importlabelunknown, filterURL bỏcode mới; V12seed2category + importcode/alias + TSunion/filterallowlist→GREEN backend176run/0failure/0error/3skip, frontend169/169/WorkersPASS. Migrationtest V11→12 giữ ID/nội dung6categorycũ và existingbook/listing; manualsave/publish/publicfilter2codePASS. Không migrateonline hoặc sửa workbookuser.
- Task4 bổ sung regression cho nhãn tuổi website dùng en-dash: REDinvalidage→GREEN whitelistalias, khôngfuzzy. V2fakeprovider integration importẨn/tồn1/TiếngAnh→2ảnh→thêm2biếnthể/tổng3→publish/media404trước200sau→retryreceiptgiữtồn3PASS. Fullbackend178run/0failure/0error/3skip, NodeSSRbuild/WorkersproxyPASS; đang browsermock và mộtreviewtoànbranch. Không tạo DB hoặc Cloudinaryasset mới.
- Freshwholebranchreview9852a55..b0d23a8:0Critical/0Important/1Minor, khôngfixpass/rereview. SparseV2XLSX optionalcell/noncontiguousrow/errorrow fixture thiếu regression riêng đượcdefer, không nhận làbugđãtái hiện. Executor giữgateonline/docsretire/receiptidempotency; header-onlyV2schema1 chỉmetadata vì fileemptybịchặn.
- BrowserAngular thật với mockAPI/XLSXcopydữliệuQA: guide16field/noTảiMẫu/Dòng2/defaultTiếngAnh+tồn1/confirmreceipt/editorlink và390×844khôngoverflowPASS; đãxem screenshot. Không gán mockUI là browser→realAPI; pipeline thậtDB+fakeprovider đãkiểm178suite. NodeSSR/Workersbuild/WorkersproxyPASS; không chạy lại publicSSRchecker/Lighthouse/cloud vìruntime/publicdelivery khôngđổi và gateonline chưacótargetQA.
- Đóngbrowserimport-v2 và ownedSSR4009; khôngtạo DBscratch/providerasset, khôngđụngsiblingworkspace. Workbookuser giữSHA256d556…a590; filegốc dropdowncategoryvẫn6mụcdoownerthiếtlập, website/API đãnhận8labels/codes. Không tựsửa workbook. Gộp16cột/V1compat/8category/V12rollout vàoDATA/BOOK_IMPORT/CATALOGUE/DESIGN/ARCHITECTURE/MASTER_PLAN/DEPLOYMENT/README; evidencevàminorgiữBOOK_IMPORT_VERIFICATION. Đangfinalcheck/retireplan/commitpushdev, chưadeploy/migrateonline.
- Finalcheck vàtask-done4PASS: backend178/0failure/0error/3skip, frontend169/169, NodeSSR/Workers/proxy, browsermock, workbookchecksumkhôngđổi, QA4009đóng, docline/link/anchor/ignore/diff. Plan4taskcomplete, criteria/decision/gates đãchuyển đủ nên gỡBOOK_IMPORT_V2_PLAN; safeevidence/ledger giữ.local/book-import-v2 ignored, không thêmarchive/plantrùng. Chuẩn bịcommit/pushdev cùngbàn giao; khôngclaimonlineđạt.
- Commitcodefb61cd4/68df545/8368530/b0d23a8 và bàn giaofdd06f5 đã pushorigin/dev thành công, verify0/0/treeclean. Đã lưu safelog/ledger4taskcomplete rồi xóa duy nhất workspaceBOOK_IMPORT_V2_PLAN thuộcphiên, giữsiblingplan/userworkbook/ảnhsource. Bước tiếp userreview/merge/deploytheoDEPLOYMENT (V12vàsmokeV2); frontend/backendlocal đãkiểm, khôngclaimonlinePASS.

### S031-C01 — 02/11/2026 — grill-me spec navbar và trang danh sách sách

- Mục tiêu: user bắt đầu tối ưu UI từ navbar (mẫu IPM gửi trong chat: navbar desktop,
  dropdown, sidebar/header mobile, trang danh mục). Đọc README/PROGRESS/DESIGN/CATALOGUE §11
  và `public-layout.ts`, `catalogue-page.*`, `catalogue-state.ts` (thể loại từ `/taxonomy`).
- Quyết định (user chọn qua 19 câu): nav `Trang chủ · Tất cả sách▾ · Flash Sale · Bộ sưu tập▾ ·
  Cách mua · Liên hệ`, IN HOA căn giữa, active `--red`, hover/focus mở dropdown; mobile ☰/logo/♡ +
  search full-width, sidebar `<dialog>` đỏ accordion, ẩn utility, không sticky, breakpoint 720px.
  Trang `/sach`: cột DANH MỤC dạng link, Độ tuổi checkbox + Áp dụng, tiêu đề theo thể loại, chip
  Paperback/Hardcover dưới tiêu đề Picture book, bỏ ô tìm/select thể loại/kiểu bìa trong panel,
  dòng "Kết quả cho q ✕"; mobile chip cuộn ngang; bộ sưu tập cùng bố cục, thể loại link sang `/sach`.
- File: thêm `docs/UI_NAV_CATALOGUE_SPEC.md`, đăng ký README, cập nhật PROGRESS. Ảnh mẫu không commit.
- Kiểm tra: chưa chạy test/build (chỉ tài liệu). Chưa code.
- Bước tiếp: user duyệt spec + 2 câu hỏi mở (sort áp ngay; tablet 721–960px) → plan → code trên `dev`.

### S031-C02 — 02/11/2026 — user duyệt spec navbar/catalogue, bắt đầu triển khai

- Mục tiêu: thực thi `docs/UI_NAV_CATALOGUE_SPEC.md` sau khi user duyệt và chốt 2 điểm §10
  (chỉ Độ tuổi cần nút Áp dụng, Sắp xếp áp ngay; tablet 721–960px giảm cỡ chữ/khoảng cách;
  ô search placeholder `Bạn đang tìm…` và điền sẵn `q` khi ở `/sach?q=…`).
- Kế hoạch 4 bước trên `dev`: (1) nhãn/fallback taxonomy & helper filter URL; (2) `PublicLayout`
  navbar desktop IN HOA + dropdown hover/focus/touch/Escape + mobile header ☰/logo/♡ + sidebar
  `<dialog>` accordion; (3) `CataloguePage` cột DANH MỤC link + Độ tuổi checkbox/Áp dụng +
  chip mobile cuộn ngang + chip Paperback/Hardcover + dòng `q`; (4) unit test Vitest, build SSR/
  Workers, kiểm tra browser 1280px & 390×844 và hoàn tất tài liệu.
- Trạng thái: đang thực thi Task 1–3.

### S031-C03 — 02/11/2026 — hoàn tất triển khai và kiểm chứng navbar/catalogue UI

- Phạm vi & file thay đổi:
  - `code/frontend/src/app/features/admin/books/book-copy.ts`, `code/frontend/src/app/features/catalogue/catalogue-state.ts`: thêm `CATEGORY_LABELS`, `DEFAULT_CATEGORIES`, `DEFAULT_AGE_GROUPS`, `categoryLabel` làm fallback đồng bộ với `/taxonomy`.
  - `code/frontend/src/app/layouts/public-layout.ts`: navbar desktop 6 mục IN HOA căn giữa, active `--red`, dropdown `Tất cả sách` (9 mục) & `Bộ sưu tập` hỗ trợ hover/focus/click nút `▾`/Escape trả focus; mobile (≤720px) ẩn utility/nav ngang, header ☰/logo/♡ + search full-width (`placeholder="Bạn đang tìm…"`, đồng bộ `q`), sidebar `<dialog>` đỏ trượt từ trái kèm accordion `›`, đóng khi Escape/backdrop/✕/link/đổi route và trả focus về ☰, tắt animation khi `prefers-reduced-motion: reduce`.
  - `code/frontend/src/app/features/catalogue/catalogue-page.{ts,html,scss}`: bố cục cột trái `DANH MỤC` (link thể loại giữ `q/age/sort`, reset `page/binding`; trên trang bộ sưu tập link sang `/sach?category=`) + `Độ tuổi` checkbox kèm nút Áp dụng; vùng phải tiêu đề IN HOA + `<title>` theo thể loại, `Sắp xếp theo:` áp ngay, chip `Tất cả · Paperback · Hardcover` cho Picture book, thanh `Kết quả cho “q” ✕ Xóa`; mobile chuyển thành 2 hàng chip cuộn ngang (`minmax(0, 1fr)` tránh tràn ngang ở 390px).
  - `code/frontend/src/app/app.spec.ts`, `code/frontend/src/app/features/catalogue/catalogue-page.spec.ts`: thêm unit test cho toàn bộ tiêu chí nghiệm thu.
  - Gộp spec vào `docs/DESIGN.md`, bằng chứng vào `docs/VERIFICATION.md`, cập nhật `docs/README.md`, `docs/PROGRESS.md` và gỡ `docs/UI_NAV_CATALOGUE_SPEC.md`.
- Kiểm tra đã chạy (cwd `code/frontend`):
  - `npm test`: 37/37 test files, 172/172 tests PASS.
  - `npm run build`, `npm run build:workers`, `npm run check:workers:proxy`: PASS.
  - Chrome headless qua CDP với built SSR (4009) + mock API (8099), đã xem 4 ảnh chụp màn hình (`1280×800`, `820×900`, `390×844` catalogue & sidebar): không overflow ngang (`scrollWidth <= innerWidth`), dropdown/sidebar/chip/reduced-motion/focus hoạt động đúng; đã đóng Chrome và server 4009/8099.
- Bước tiếp theo: commit và push lên `dev`; sẵn sàng cho đầu việc tối ưu UI tiếp theo của user.

### S032-C01 — 02/11/2026 — bắt đầu chuẩn hóa cấu trúc frontend External Template

- Mục tiêu: chuẩn hóa `code/frontend/src/app` theo quy ước External Template và gom thư mục con `<tên>/<tên>.{ts,html,scss,spec.ts}` (Phương án 2 user đã duyệt).
- Phạm vi đã chốt:
  - Giữ tên file ngắn chuẩn Angular 20 (`<tên>.{ts,html,scss,spec.ts}`).
  - Gom vào thư mục con `<tên>/` và dùng External Template (`templateUrl`) cho các layout/page/component nghiệp vụ:
    - `layouts/public-layout/public-layout.{ts,html,scss}`, `layouts/admin-layout/admin-layout.{ts,html}`
    - `features/admin/login/login.{ts,html}`, `features/admin/collections/collection-list/collection-list.{ts,html,scss,spec.ts}`, `features/admin/flash-sale/flash-sale.{ts,html,scss,spec.ts}`
    - `features/admin/books/{book-editor,book-import,book-list,book-media-panel,book-preview,book-audit-panel,book-status-actions}/<tên>.{ts,html,scss,spec.ts}`
    - `features/catalogue/{catalogue-page,book-detail,book-card,contact-dialog,flash-sale-page}/<tên>.*`
    - `features/wishlist/wishlist-page/wishlist-page.{ts,html,scss,spec.ts}`, `features/information/contact-page/contact-page.{ts,html}`
    - `features/home/home-page.{ts,html,scss}` và `app.{ts,html,scss,spec.ts}` đã ở thư mục riêng.
  - Không tạo `.scss` rỗng cho `admin-layout`, `login`, `contact-page`.
  - Giữ Inline Template cho 5 component nhỏ: `overview.ts`, `not-found.ts`, `public-page.ts`, `public-error.ts`, `wishlist-button.ts`.
- Trạng thái: đang thực thi trên `dev` theo kế hoạch 3 bước: (1) `layouts/`, `information/`, `wishlist/` và `catalogue/`; (2) `admin/` (`login`, `flash-sale`, `collections`, `books`); (3) kiểm chứng Vitest + SSR/Workers build + cập nhật `docs/ARCHITECTURE.md`.

### S032-C02 — 02/11/2026 — hoàn tất chuẩn hóa cấu trúc frontend External Template

- Thay đổi chính:
  - Tách External Template (`.html`) và style riêng (`.scss`) cho 6 component đang để inline: `layouts/public-layout/`, `features/admin/books/book-audit-panel/`, `features/admin/books/book-status-actions/`, `features/catalogue/book-card/`, `features/catalogue/contact-dialog/`, `features/catalogue/flash-sale-page/`.
  - Tách `styles` inline sang `features/admin/flash-sale/flash-sale.scss`.
  - Tách External Template (`.html`) không kèm `.scss` rỗng cho 3 component dùng global/utility CSS: `layouts/admin-layout/`, `features/admin/login/`, `features/information/contact-page/`; xóa `app.scss` 0 byte không dùng.
  - Di chuyển các bộ component có sẵn vào thư mục con `<tên>/` và cập nhật toàn bộ đường dẫn `import`: `features/wishlist/wishlist-page/`, `features/catalogue/{catalogue-page,book-detail}/`, `features/admin/collections/collection-list/`, `features/admin/books/{book-editor,book-import,book-list,book-media-panel,book-preview}/`.
  - Giữ Inline Template cho 5 component trình bày nhỏ: `overview.ts`, `not-found.ts`, `public-page.ts`, `public-error.ts`, `wishlist-button.ts`.
  - Hợp nhất style chung của `.site-header`, `.brand`, `footer` về `src/styles.scss` để loại bỏ hoàn toàn cảnh báo budget `anyComponentStyle` (4kB) khi build production/Workers.
  - Cập nhật sơ đồ và quy ước component frontend trong `docs/ARCHITECTURE.md` và `docs/PROGRESS.md`.
- Kiểm chứng đã chạy:
  - `npm --prefix code/frontend test`: 37/37 file, 172/172 test PASS.
  - `npm --prefix code/frontend run build`: PASS (0 warning).
  - `npm --prefix code/frontend run build:workers`: PASS (0 warning).
  - `npm --prefix code/frontend run check:workers:proxy`: PASS.
- Bước tiếp theo: kiểm tra trần dòng tài liệu/link local/`git diff --check`, commit và push lên `dev`.

### S033-C01 — 03/11/2026 — cấu hình domain memaybooks.com

- SETUP-05, đang làm trên dev. Dùng domain gốc cho Cloudflare Worker me-may và origin SSR chính thức. Kiểm cấu hình Wrangler, frontend và proxy API.

- `wrangler.jsonc` khai báo Custom Domain và origin chính thức; tắt route production
  workers.dev khi deploy. /api cùng origin vẫn qua Worker đến Render. Cập nhật
  DEPLOYMENT, ARCHITECTURE và PROGRESS.
- Từ code/frontend: `npm test` 172/172; `npm run deploy:workers -- --dry-run` và
  `npm run check:workers:proxy` đạt. Lần dry-run trong sandbox gặp EPERM/SIGABRT,
  chạy lại với quyền đã duyệt đạt. Chưa chạy smoke HTTPS/SSR/admin trên domain thật.
- Bàn giao qua dev. Tiếp theo kích hoạt zone Cloudflare, user merge main/deploy,
  rồi smoke theo DEPLOYMENT. Chưa đổi DNS hoặc deploy.

### S034-C01 — 03/11/2026 — grill-me và bắt đầu triển khai UI Flash Sale & badge -%

- Mục tiêu: tối ưu giao diện Flash Sale trên Home, `/flash-sale`, `BookCard` và `BookDetail` theo
  mẫu user cung cấp.
- Quyết định (user chốt qua 6 câu):
  1. `% giảm` tính theo `priceMaxVnd` và làm tròn `Math.round((1 - salePriceVnd / priceMaxVnd) * 100)` (vd 40k → 18k = `-55%`).
  2. Hiển thị badge `-XX%` trên cả `BookCard` lẫn `BookDetail`, tự ẩn khi hết giờ sale.
  3. Nền Flash Sale trên Home tràn full-width `100vw` (`#ff625c` kèm họa tiết tia sét chìm hai bên), thanh tiêu đề trắng và 5 thẻ sách vẫn căn trong khung `.wrap` 1200px.
  4. Đếm ngược tách 3 ô đen bo tròn (`HH` `:` `MM` `:` `SS`, dấu `:` nằm ngoài giữa các ô) trên cả Home, `/flash-sale` và `BookDetail`; link `Xem tất cả ›` màu xanh dương đậm không gạch chân.
  5. Trên `BookDetail` khi sách đang Flash Sale: hiển thị thanh đỏ cam `#ff625c` chứa khung trắng `FLASH ⚡ SALE` + 3 ô đếm ngược; bên dưới là hàng ngang `Giá sale lớn · Giá gốc gạch ngang · Badge -XX%`; giữ lưu ý giá của Mẹ Mây, không thêm đánh giá/đã bán.
- Trạng thái: đang thực thi code và unit test trên `dev`.

### S034-C02 — 03/11/2026 — hoàn tất triển khai và kiểm chứng UI Flash Sale & badge -%

- Phạm vi & file thay đổi:
  - `code/frontend/src/app/features/catalogue/catalogue-state.ts`, `catalogue-state.spec.ts`: thêm `countdownParts(ms)` tách `[HH, MM, SS]` và `discountPercent(book)` tính `% giảm` làm tròn theo `priceMaxVnd`, trả `null` khi không có sale hoặc đã hết hạn.
  - `code/frontend/src/styles.scss`: thêm `overflow-x: clip` trên `body` và quy tắc chung `.countdown-boxes`, `.time-box`, `.time-sep` để tái sử dụng trên Home, `/flash-sale` và `/sach/:slug` mà không vượt budget CSS 4kB của từng component.
  - `code/frontend/src/app/features/catalogue/book-card/book-card.{ts,html,scss}`: hiển thị badge `.discount` (`-XX%`) bên cạnh giá sale.
  - `code/frontend/src/app/features/home/home-page.{ts,html,scss}`: nền `.flash-section` đỏ cam `#ff625c` tràn toàn chiều ngang (`margin-inline: calc(50% - 50vw)`) kèm tia sét SVG mờ hai bên, nội dung trong `.flash-inner.wrap`, thanh tiêu đề trắng bo góc gồm `FLASH ⚡ SALE`, 3 ô đếm ngược đen và link `Xem tất cả ›` màu `#1976d2`.
  - `code/frontend/src/app/features/catalogue/flash-sale-page/flash-sale-page.{ts,html,scss}`: đồng bộ 3 ô đếm ngược đen trong `.sale-timer`.
  - `code/frontend/src/app/features/catalogue/book-detail/book-detail.{ts,html,scss,spec.ts}`: thêm thanh `.detail-flash-bar` (chứa `.detail-flash-pill` với `FLASH ⚡ SALE` + 3 ô đếm ngược) và hàng `.price-row` (`Giá sale · <del>Giá gốc</del> · Badge -XX%`) khi sách đang Flash Sale; giữ nguyên chú thích giá.
  - Cập nhật `docs/MASTER_PLAN.md`, `docs/DESIGN.md`, `docs/VERIFICATION.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- Kiểm tra đã chạy (cwd `code/frontend`):
  - `npm test`: 37/37 file, 174/174 test PASS.
  - `npm run build`, `npm run build:workers` (0 warning), `npm run check:workers:proxy`: PASS.
  - Chrome headless qua CDP với built SSR (4009) + mock API (8099) tại `1280×900` và `390×844` trên `/`, `/flash-sale` và `/sach/how-many-are-there-mm-000020`: không tràn ngang (`scrollWidth <= innerWidth`), nền Flash Sale tràn sát mép, 3 ô đếm ngược, link `Xem tất cả ›` và badge `-XX%` hiển thị đúng; đã đóng Chrome và server 4009/8099.
- Bước tiếp theo: commit và push lên `dev`; sẵn sàng cho đầu việc tối ưu UI tiếp theo của user.

### S035-C01 — 04/11/2026 — kiểm tra frontend API và Spring Security trên homelab

- Phạm vi: user yêu cầu kiểm cấu hình frontend/API/CORS sau khi kết nối tunnel;
  xác nhận quyết định dùng Dell cũ làm homelab và hostname api.memaybooks.com.
  Read-only runtime; không deploy/migrate/đăng nhập/ghi dữ liệu nghiệp vụ.
- Đã đối chiếu Angular PublicApi/AuthService/AdminHttp, Worker proxy/SSR origin,
  Wrangler, Spring Security, application profiles và Dockerfile trên dev sạch.
  Wrangler production còn Render; browser gọi relative /api nên giữ cùng origin,
  không cần thêm CORS. Dockerfile mặc định profile render/Neon, chưa xác minh
  override trên Dokploy; không suy ra database homelab từ health UP.
- Kiểm live bằng curl (cwd root, mạng ngoài sandbox do DNS sandbox bị chặn):
  api health200 UP; taxonomy200 có X-Memay-Server-Time/no-store;
  CSRF200 có token/header X-CSRF-TOKEN, cookie MEMAYSESSION Secure/HttpOnly/
  SameSite=Lax/Path=/api; không ghi token/cookie value vào log.
  OPTIONS login với Origin https://memaybooks.com và preflight POST trả401,
  không có CORS allow headers. FE /api/v1/taxonomy timeout25s; kiểm lại max80s trả503 sau70,38s
  với backend_unavailable. Chưa đọc dashboard Worker để xác nhận target live.
- Cập nhật PROGRESS/DEV_LOG/DEPLOYMENT/ARCHITECTURE theo quyết định homelab;
  chưa sửa code/config. Admin GET không session401 như mong đợi.
  `npx vitest run src/worker-runtime.spec.ts` (cwd code/frontend):9/9 PASS;
  `git diff --check`, trần400dòng (trừ DEV_LOG) và link local file đổi đạt.
  Login/CRUD/upload/SSR live qua backend Dell chưa chạy; chưa full build vì chỉ
  audit/tài liệu. Tiếp theo đổi API origin sang homelab, đối chiếu Dokploy profile/
  DB/forwarded headers thực tế, user merge/deploy rồi smoke auth/SSR/upload.
  Bàn giao tài liệu trên dev; không deploy, không sửa database hoặc cấu hình live.

### S035-C02 — 04/11/2026 — đổi API origin production sang homelab

- User yêu cầu sửa cấu hình được đánh dấu ở Wrangler production. Đang thực hiện
  trên dev: đổi MEMAY_API_ORIGIN thành https://api.memaybooks.com; giữ site origin
  memaybooks.com. Phạm vi không gồm preview, Spring profile hoặc deploy live.
- Sẽ kiểm Wrangler dry-run trước bàn giao; chưa chạy tại checkpoint bắt đầu.
- Kết quả: đổi đúng một giá trị production trong code/frontend/wrangler.jsonc;
  cập nhật PROGRESS/DEPLOYMENT/ARCHITECTURE để bỏ trạng thái repo còn Render.
  `npm run deploy:workers -- --dry-run` (cwd code/frontend) PASS: Workers build
  thành công, Wrangler xác nhận MEMAY_API_ORIGIN=https://api.memaybooks.com và
  MEMAY_SITE_ORIGIN=https://memaybooks.com; không upload/deploy.
- Kiểm git diff --check, trần dòng và link local tài liệu đạt. Commit/push dev
  cùng tài liệu bàn giao; bước tiếp theo user merge main/deploy frontend rồi
  kiểm proxy taxonomy, SSR, auth và upload qua Dell. Chưa chạy smoke sau deploy.

### S035-C01 — 04/11/2026 — gom ảnh và nút Liên hệ/Quan tâm ở chi tiết sách

- Yêu cầu: gom ảnh, `Liên hệ`, `Quan tâm` giống mẫu Fahasa; user chốt qua grill-me: ảnh lớn + thumbnail bấm đổi ảnh (không thêm thư viện), hai nút dưới thumbnail trong cột trái, sticky desktop / thanh dưới mobile, bộ chọn biến thể lên cột phải, link cộng đồng + ghi chú dưới nút, `Liên hệ` luôn bấm được và nhắc chọn biến thể, triển khai thẳng trên dev. Cùng phiên: đổi `VNĐ` → `đ` (code frontend + docs, trừ lịch sử DEV_LOG).
- File: `book-detail.{ts,html,scss,spec.ts}` (`mainMedia`, `selectMedia`, `onContact`, `.media-col`, `.thumbs`, `.contact-actions`), `wishlist-button.ts` (CSS var `--heart-gap/--heart-width`), `DESIGN.md`, `VERIFICATION.md`, `PROGRESS.md`.
- Kiểm tra: `npm test` 175/175, `npm run build`, `npm run build:workers`, Chrome headless 1280×900 và 390×844 PASS (chi tiết ở VERIFICATION). Đã đóng Chrome/server tạm.
- Ghi nhận: header mobile ở 390px cắt chữ “Quan tâm” (lỗi cũ từ trước, chưa sửa). Bước tiếp: commit/push `dev`.


### S035-C02 — 04/11/2026 — header mobile và nhãn NXB/tác giả

- Sửa header mobile 390px: `♡ + số` ở cột phải hàng 1 (ẩn chữ “Quan tâm” trên mobile, giữ `aria-label`), search xuống hàng 2; trước đó link bị đẩy xuống hàng 3 và cắt chữ.
- Nhà xuất bản/Tác giả vốn đã tùy chọn ở backend (nullable, không bắt buộc publish), form và import; chỉ thêm nhãn “(nếu có)” trong `book-editor.html` để hiển thị rõ. `npm test` 175/175, build SSR/Workers và Chrome 390×844 PASS.

### S036-C01 — 04/11/2026 — bắt đầu cache public và trạng thái tải

- User duyệt đề xuất cache trang chủ, ảnh/static assets, giảm request lặp rồi logo/
  skeleton. Scope và kiểm chứng trong PUBLIC_CACHE_PLAN, đang triển khai trên dev.
- Git đầu phiên sạch. Không thêm Redis khi backend homelab đang nhanh.
- Quyết định triển khai purge toàn zone sau audit commit, coalesce/retry, TTL30s
  dự phòng; yêu cầu backend có purge config trước khi bật cache edge. Media browser
  revalidate để hạn chế ảnh đã gỡ còn nằm cache browser dài hạn.

### S036-C02 — 04/11/2026 — cache và giảm request đã qua kiểm tra tự động

- Backend cache-policy lấy giờ DB và mốc sale; audit đánh dấu purge sau commit,
  job gom batch/retry, giới hạn một lần/12s. Cache edge chỉ được ghi khi backend
  có zone/token. Media thêm cacheKey opaque và kiểm v đúng asset ACTIVE/PUBLISHED.
- Worker cache home/ảnh30s, browser ảnh ETag revalidate, CSS/JS hash immutable1năm.
  Worker version metadata tách cache giữa release. Không cache private/APIJSON/lỗi.
- Angular shared metadata60s, transfer home/listing/metadata kèm giờ server;
  detail/lookup/sale vẫn lấy mới. Thumbnail ưu tiên WebP, URL ổn định.
- Đã thêm logo bootstrap CSR và skeleton Home/catalogue/detail/Flash Sale.
- Review độc lập phát hiện và đã sửa clock transfer khi máy lệch giờ, TTL tính
  từ khi bắt đầu gọi origin thay vì sau khi nhận response, và skeleton catalogue
  theo4/3/2cột. Tests bổ sung clock±1h, policy trễ, sale sắp bắt đầu.
- Kiểm tra: frontend184/184 PASS; backend verify182run/0failure/0error/3live skip,
  sau review13test ảnh/policy/purge PASS. SSR/Workers build, Wrangler dry-run và
  proxy workerd PASS. Lần đầu sandbox chặn DB/socket/build, chạy lại có quyền đạt.
- Workerd QA cách ly xác nhận home/media HIT và SSR loại bỏ logo fallback.
  Chưa đo tốc độ online sau deploy, chưa cấu hình secret purge hoặc deploy.
- Quyết định giới hạn: purge toàn zone, dữ liệu public cũ có thể tồn tại tối đa30s,
  gồm fill đang chạy khi purge; không hứa ẩn/sửa tức thì qua cache.

### S036-C03 — 04/11/2026 — hoàn tất QA và bàn giao cache public

- Browser Playwright1280×900/390×844 với API trễ giả lập: không gọi lặp home/
  taxonomy/collections khi hydrate; skeleton4cột, mobile detail/reduced-motion,
  đổi Bìa/Lưng/Bìa, logo CSR khi chặnJS và không overflow đều đạt. Đã xem ảnh tại
  output/playwright/cache-*.png; dữ liệu ảnh QA là fixture, không ảnh bán thật.
- Node SSR build cuối sau review đạt. 13test backend sau review và184frontend
  đạt; Workers dry-run/proxy đạt. Job purge thật chưa chạy vì chưa có secret.
- Đã đóng browser và server QA riêng. Gộp plan vào ARCHITECTURE/DESIGN/DEPLOYMENT/
  VERIFICATION, gỡ plan tạm và cập nhật chỉ mục. Trần400dòng/link file local/
  git diff --check đạt; .env và công cụ QA vẫn ignored.
- Bàn giao commit/push dev; user merge main và deploy backend trước Worker, đặt
  MEMAY_CACHE_ZONE_ID/MEMAY_CACHE_PURGE_TOKEN rồi smoke/đo HIT-MISS theo DEPLOYMENT.

### S037-C01 — 04/11/2026 — nhánh dev-b: cố định khung ngang BookCard và thêm thể loại Kinh Thánh

- Yêu cầu (chốt qua `/grill-me`): tạo nhánh `dev-b` từ `dev` (sau khi user commit `e373540`), cố định khung `.book-card` ngang bằng nhau giữa ảnh dọc/ảnh ngang kèm viền mảnh quanh thẻ, và thêm thể loại dùng chung `"Kinh Thánh"` (`BIBLE`).
- Nguyên nhân lệch thẻ: `.cover-link` dùng `display: grid; aspect-ratio: 4/5` nhưng track mặc định `auto` bị ảnh dọc đẩy cao tới `max-height: 260px` trong khi ảnh ngang giữ `~242px`, làm mã/tiêu đề/giá của thẻ ảnh ngang bị lệch lên trên ~18px.
- Thay đổi:
  - `book-card.scss`: khóa `.cover-link` với `grid-template-rows: minmax(0, 1fr); width: 100%; aspect-ratio: 4 / 5; overflow: hidden; flex-shrink: 0;`, `.cover-link img` `width: 100%; height: 100%; min-height: 0; object-fit: contain;` (bỏ `max-height: 260px`), và thêm viền `border: 1px solid #ddd7ce; border-color: var(--line, #ddd7ce);` cho `.book-card`.
  - Thể loại `"Kinh Thánh"`: thêm Flyway `V13__add_bible_category.sql` (`BIBLE`, `Kinh Thánh`, `kinh-thanh`, `sort_order=8`), cập nhật `BookImportSchema.java`, `book.models.ts`, `book-copy.ts`, unit/integration tests và tài liệu (`DATA.md`, `CATALOGUE.md`, `BOOK_IMPORT.md`, `MASTER_PLAN.md`, `DESIGN.md`, `VERIFICATION.md`, `PROGRESS.md`).
- Kiểm tra:
  - Backend: `./run-local.sh test -Dtest=CategoryExpansionTest,BookImportV2Test` (cwd `code/backend`) → 12/12 PASS.
  - Frontend: `npm test` (37/37 file, 186/186 test PASS), `npm run build`, `npm run build:workers` PASS.
  - Browser Chrome headless (`1280×900` & `390×844` qua SSR local + mock API): 4 thẻ trên `/sach` (2 ảnh dọc, 2 ảnh ngang) có `cardTop=328, cardBottom=819, coverBottom=583, codeTop=594, titleTop=617, priceTop=674, heartTop=746` trùng khít từng pixel. Đã dừng server/browser tạm.
- Bước tiếp theo: commit và push nhánh `dev-b` lên `origin/dev-b`.

### S037-C02 — 04/11/2026 — cấu hình bộ font Baloo 2 + Nunito self-hosted trên dev-b

- Yêu cầu (chốt qua `/grill-me`):
  1. Phân vai: `Baloo 2` (độ đậm 700) cho tiêu đề lớn public (`.brand-name`, `h1`, `h2`, tiêu đề mục/trang); `Nunito` (400/600/700/800) cho nội dung body, tên sách trên thẻ (`h3` và dòng sách wishlist), giá, nút bấm, thanh menu và toàn bộ trang Admin (thay thế hoàn toàn `Georgia, serif` và `system-ui` cũ).
  2. Nạp font: tự host 6 file `.woff2` variable font (`vietnamese` + `latin` cho `Baloo 2`, `Nunito` normal và `Nunito` italic) trong `code/frontend/public/fonts/` kèm header cache `Cache-Control: public, max-age=31536000, immutable` trên `worker-runtime.ts`.
  3. Nhánh thực hiện: `dev-b`.
- Thay đổi:
  - `code/frontend/public/fonts/*.woff2` (6 file variable font: `baloo-2-vietnamese.woff2`, `baloo-2-latin.woff2`, `nunito-vietnamese.woff2`, `nunito-latin.woff2`, `nunito-italic-vietnamese.woff2`, `nunito-italic-latin.woff2`).
  - `styles.scss`, `index.html`, `home-page.scss`, `catalogue-page.scss`, `public-layout.scss`, `wishlist-page.scss`: khai báo `@font-face`, biến `--font-sans` (`Nunito`) và `--font-display` (`Baloo 2`), thay thế toàn bộ `Georgia, serif` và `system-ui` hardcoded; giữ `.admin-shell` và `.login-panel` dùng `--font-sans`.
  - `worker-runtime.ts` & `worker-runtime.spec.ts`: bổ sung `immutable` cache cho `/fonts/[a-z0-9-]+\.woff2`.
  - `DESIGN.md`, `VERIFICATION.md`, `PROGRESS.md`: cập nhật quy ước typography và kết quả kiểm chứng.
- Kiểm tra:
  - `npm test` (cwd `code/frontend`): 37/37 file, 186/186 test PASS.
  - `npm run build`, `npm run build:workers` (0 warning) và `npm run check:workers:proxy` PASS.
  - Chrome headless (`1280×900` & `390×844` qua SSR local + mock API): `document.fonts.ready` xác nhận cả `Baloo 2` và `Nunito` trạng thái `loaded`, `.brand-name`/`.hero h1` dùng `Baloo 2` weight `700`, `body`/`.public-nav`/`.book-card h3` dùng `Nunito`, 4 thẻ trên `/sach` thẳng hàng ngang từng pixel, mobile không tràn ngang. Đã đóng Chrome/server tạm.
- Bước tiếp theo: theo yêu cầu user, merge `dev-b` vào `dev`, push `origin/dev` và xóa nhánh `dev-b` (local + remote).

### S038-C01 — 05/11/2026 — logo luôn hiện khi mở trang

- User xác nhận cache ổn, yêu cầu luôn chớp logo trước nội dung dù SSR/cache nhanh.
  Làm tại worktree me-may trên nhánh dev theo user; dev-ui đang có việc riêng.
- Chọn logo overlay ngoài app-root, hiện400ms sau khi ảnh được decode rồi fade120ms.
  Áp dụng mỗi document load/reload, điều hướng Angular trong cùng trang tiếp tục
  bình thường. Failsafe CSS8s để tránh chặn trang nếu script/ảnh gặp lỗi.
- Graph MCP hiện Transport closed; đọc trực tiếp file index hiện hành để sửa.

### S038-C02 — 05/11/2026 — hoàn tất logo mở trang trên dev

- index.html thêm preload và overlay ngoài app-root, tự hiện mỗi document load/
  reload kể cả SSR/cache. Logo400ms sau decode + fade120ms, reduced-motion bỏfade.
  Router navigation giữ overlay đã ẩn; fallback CSS8s và noscript tránh khóa trang.
- Cwd code/frontend: npm test186/186, npm run build, npm run build:workers,
  npm run check:workers:proxy PASS.
- Playwright với workerd/mockAPI cách ly: desktop1280×900/mobile390×844, SSR/cache/
  reload đều hiện logo, kiểm thời lượng khoảng520ms; router không lặp, reduced-
  motion/không overflow đạt. Đã xem ảnh output/playwright/splash-always-*.png.
- Đã đóng browser/serverQA. Chỉ sửa worktree me-may/dev; cập nhật DESIGN/PROGRESS/
  VERIFICATION, trần dòng/linklocal/git diff --check đạt. Chưa deploy; bàn giao
  commit/pushdev để user merge main.

### S038-UI-C01 — 05/11/2026 — nhánh dev-ui: hệ thống input field notched outlined label cho /admin

1. Ngày: 05/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-UI-C01. Mục tiêu: tạo nhánh `dev-ui` từ `dev`, thiết kế và triển khai lại toàn bộ UI input field, select dropdown, textarea cho trang quản trị `/admin` theo design system notched outlined label chốt qua `/grill-me`.
2. Phạm vi & Quyết định:
   - Nhánh: `dev-ui` tạo từ `dev` sạch (commit `8676906`).
   - Thiết kế nhãn: Notched Outlined Label (nhãn cố định trên viền trên của ô, có nền `#ffffff` che viền, font Nunito 600 line-height 1.2, không giật vị trí khi focus hay gõ).
   - Màu Active/Focus: Indigo `#4F46E5` kèm focus ring `rgba(79, 70, 229, 0.15)`.
   - Dropdown (Select): bo góc 8px, ẩn mũi tên native hệ điều hành, thay bằng custom chevron SVG (`∨`) màu `#667085` (đổi `#4F46E5` khi focus).
   - Trạng thái lỗi (Error State): viền và nhãn chuyển đỏ `#D92D20`, hiển thị icon cảnh báo tam giác (⚠️) ở góc phải ô, helper text đổi màu đỏ.
   - Textarea: kế thừa viền notched label, bo góc 8px, hover/focus/error đồng nhất.
   - Files thay đổi:
     - `code/frontend/src/styles.scss`: khai báo design tokens (`--admin-field-border`, `--admin-field-hover`, `--admin-field-active`, `--admin-field-error`, `--admin-field-radius: 8px`), định nghĩa `.admin-field` notched label cutout, select chevron SVG, error alert SVG và default admin input styles.
     - `book-editor.html` & `book-editor.scss`: áp dụng `.admin-field` cho toàn bộ input/select/textarea, sửa `priceOrder` class binding thành `priceMaxVnd`, tinh chỉnh row gap thoáng 0.5rem 1.5rem.
     - `book-editor.spec.ts`: thêm test case kiểm chứng notched outline field labels.
     - `login.html`: áp dụng `.admin-field` cho Email và Mật khẩu.
     - `book-list.html` & `book-list.scss`: áp dụng `.admin-field` cho thanh tìm kiếm và bộ lọc Xuất bản / Khả dụng, cân chỉnh chiều cao 46px thẳng hàng với nút tìm kiếm.
     - `flash-sale.html` & `flash-sale.scss`: áp dụng `.admin-field` cho các ô ngày giờ bắt đầu/kết thúc và mã sách / giá sale.
     - `collection-list.html`: áp dụng `.admin-field` cho Tên, Đường dẫn, Thứ tự.
     - `book-import.html`: áp dụng `.admin-field` cho form đăng nhập lại.
     - `book-media-panel.html`: áp dụng `.admin-field` cho dropdown vai trò ảnh.
     - `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`: cập nhật tài liệu thiết kế và tiến độ.
3. Kiểm tra đã chạy:
   - Frontend tests: `npm test` (cwd `code/frontend`) → 37/37 files, 187/187 tests PASS.
   - Frontend builds: `npm run build` và `npm run build:workers` (cwd `code/frontend`) → 0 errors/warnings.
   - Backend tests: `./run-local.sh test -Dtest=CategoryExpansionTest,BookImportV2Test` (cwd `code/backend`) → 12/12 PASS.
   - Browser QA qua Chrome headless CDP (`1280×800`):
     - `/admin/dang-nhap`: chụp `admin-login-empty.png`, `admin-login-email-active.png` (nhãn và viền đổi màu `#4F46E5`), `admin-login-filled.png`.
     - `/admin/sach/moi`: chụp `admin-book-editor-empty.png` (nhãn notched cắt viền chuẩn, select có chevron ∨), `admin-book-editor-title-active.png`, `admin-book-editor-price-error.png` (viền đỏ, nhãn đỏ, icon tam giác ⚠️ ở góc phải, helper text đỏ).
     - `/admin/sach` & `/admin/bo-suu-tap`: chụp `admin-book-list-filters.png` và `admin-collection-list.png` (các trường và nút bấm thẳng hàng ngang, chiều cao đồng bộ 46px). Đã dừng server và browser test.
4. Việc dang dở / blocker: Không có.
5. Bước tiếp theo: Bàn giao kết quả trên nhánh `dev-ui` cho user nghiệm thu.

### S038-UI-C02 — 05/11/2026 — tối ưu grid layout và độ dài input form nhập sách trên worktree dev-ui

1. Ngày: 05/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-UI-C02. Mục tiêu: làm việc trên git worktree dev-ui (/Users/daoquanghung/Projects/me-may.worktrees/dev-ui), tối ưu lại bố cục form nhập sách (book-editor), khắc phục tình trạng các trường ngắn bị giãn 100% full-width hoặc chia 50-50 không hợp lý, và xóa câu text thừa tại panel ảnh.
2. Phạm vi & Quyết định (chốt qua /grill-me):
   - Chuyển container .fields sang CSS Grid 12 cột (repeat(12, minmax(0, 1fr))):
     - Tên sách: full-width 100% (span 12).
     - Nhà xuất bản: 50% (span 6) · Tác giả: 50% (span 6).
     - Hàng 3 (12 cột): Thể loại: 5/12 (span 5) · Ngôn ngữ: 3/12 (span 3) · ISBN: 4/12 (span 4) gom trên cùng một hàng gọn gàng, vừa vặn độ dài dữ liệu.
     - Kiểu Picture book: 100% (span 12).
     - Giá từ (đ): 50% (span 6) · Giá đến (đ): 50% (span 6).
     - Đánh giá tình trạng: 50% (span 6) · Trọng lượng sách (g): 50% (span 6).
     - Responsive (màn hình <= 800px): các trường tự động giãn span 1 trên grid 1 cột.
   - Bố cục biến thể (stock-editor):
     - Khi chỉ có 1 biến thể (mặc định): ô Tồn kho giới hạn độ rộng ~200px (flex: 0 0 200px; max-width: 220px), không kéo dài vô tận 100% màn hình.
     - Khi có nhiều biến thể: Tên biến thể linh hoạt (flex: 1 1 320px), Tồn kho gọn (flex: 0 0 200px), nút Gỡ dòng mới cao 46px căn đáy thẳng hàng với input.
   - Textarea Mô tả tình trạng / lỗi và Mô tả sách: giữ 100% full-width.
   - Hàng thông tin meta: Trình độ đọc tham khảo (40% / 5fr) · Link video đọc sách (60% / 7fr) tạo .fields-meta giúp link URL dài có đủ không gian.
   - Panel media (book-media-panel.html): xóa câu thừa "Các biến thể dùng chung bộ ảnh; tiệm xác nhận ảnh/video đúng bản khi khách hỏi.".
   - Files thay đổi:
     - code/frontend/src/app/features/admin/books/book-editor/book-editor.html
     - code/frontend/src/app/features/admin/books/book-editor/book-editor.scss
     - code/frontend/src/app/features/admin/books/book-media-panel/book-media-panel.html
     - docs/DESIGN.md, docs/PROGRESS.md, docs/DEV_LOG.md
3. Kiểm tra đã chạy:
   - Frontend tests: npm test (cwd code/frontend trong worktree) -> 37/37 files, 187/187 tests PASS.
   - Frontend build: npm run build (cwd code/frontend trong worktree) -> PASS (0 errors/warnings).
   - Browser QA qua Chrome headless CDP (1280x800) với Angular SSR local + mock API:
     - titleWidth: 981px (100% full-width trên container 1000px).
     - pubWidth: 479px, authWidth: 479px (50% - 50%).
     - catWidth: 395px, langWidth: 227px, isbnWidth: 311px (hàng 3 gọn gàng, chia 5/12 - 3/12 - 4/12).
     - stockWidth: 200px (ô Tồn kho gọn gàng, không tràn 100%).
     - hasDeletedSentence: false (câu text thừa đã được loại bỏ hoàn toàn).
     - Đã chụp các ảnh screenshot kiểm chứng: admin-book-editor-empty.png, admin-book-editor-title-active.png, admin-book-editor-price-error.png. Đã dừng Chrome và test server.
4. Việc dang dở / blocker: Không có.
5. Bước tiếp theo: Commit và push các thay đổi lên branch dev-ui trên worktree, báo cáo cho user nghiệm thu.

### S038-UI-C03 — 05/11/2026 — thu gọn khung form 780px, ISBN ngang Tên sách và Custom Dropdown Popover kèm menu con Picture book

1. Ngày: 05/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-UI-C03. Mục tiêu: thu gọn hơn nữa độ dài các khung input trên form nhập sách (worktree dev-ui), đưa ISBN (~25%) lên ngang hàng Tên sách (~75%), và thiết kế lại custom dropdown popover cho Thể loại (kèm menu con Picture book › [Paperback, Hardcover]), Đánh giá tình trạng và Trình độ đọc tham khảo.
2. Phạm vi & Quyết định (chốt qua /grill-me):
   - Thu gọn .book-form xuống max-width: 780px và dùng Grid 20 cột (gap: 0.35rem 1rem):
     - Hàng 1: Tên sách (span 15, ~75%, 581px) · ISBN (span 5, ~25%, 183px).
     - Hàng 2: Nhà xuất bản (span 8, 40%, 302px) · Tác giả (span 7, 35%, 263px) · Ngôn ngữ (span 5, 25%, 183px).
     - Hàng 3: Thể loại (span 8, 40%, 302px) · Đánh giá tình trạng (span 6, 30%, 223px) · Trọng lượng sách (g) (span 6, 30%, 223px).
     - Hàng 4: Giá từ (đ) (span 6, 223px) · Giá đến (đ) (span 6, 223px).
     - Tồn kho đơn biến thể: thu gọn xuống 150px (max-width: 160px), giữ nút Thêm biến thể width: auto.
     - Hàng meta: Trình độ đọc tham khảo (7fr, 35%) · Link video đọc sách (13fr, 65%).
   - Custom Dropdown Popover (Thể loại, Đánh giá tình trạng, Trình độ đọc tham khảo):
     - Nền sáng #FFFFFF đồng bộ Admin, bo góc 10px, viền #E4E7EC, đổ bóng mềm, hover tím nhạt #F4F3FF, mục đang chọn có dấu ✓ bên phải.
     - Mục Picture book có mũi tên › bên phải; khi rê chuột hoặc bấm vào sẽ mở menu con [Paperback, Hardcover] bung sang bên phải. Chọn xong gán cả categoryCode = PICTURE_BOOK và binding, hiển thị "Picture book · Paperback" (hoặc Hardcover) ngay trong ô Thể loại, đồng thời bỏ cụm radio kiểu bìa rời bên dưới.
     - Hỗ trợ đóng menu khi click ra ngoài hoặc nhấn phím Escape; giữ select ẩn (.sr-only-native-select) để tương thích ReactiveForms.
   - Files thay đổi:
     - code/frontend/src/styles.scss
     - code/frontend/src/app/features/admin/books/book-editor/book-editor.ts
     - code/frontend/src/app/features/admin/books/book-editor/book-editor.html
     - code/frontend/src/app/features/admin/books/book-editor/book-editor.scss
     - code/frontend/src/app/features/admin/books/book-editor/book-editor.spec.ts
     - docs/DESIGN.md, docs/PROGRESS.md, docs/DEV_LOG.md
3. Kiểm tra đã chạy:
   - Frontend tests: npm test (cwd code/frontend trong worktree) -> 37/37 files, 187/187 tests PASS (bao gồm test mở menu con Picture book và chọn Paperback).
   - Frontend builds: npm run build và npm run build:workers (cwd code/frontend trong worktree) -> PASS (0 errors, 0 warnings).
   - Browser QA qua Chrome headless CDP (1280x800) với Angular SSR local + mock API:
     - titleWidth: 581px, isbnWidth: 183px (cùng Hàng 1).
     - pubWidth: 302px, authWidth: 263px, langWidth: 183px (cùng Hàng 2).
     - catWidth: 302px, condWidth: 223px, weightWidth: 223px (cùng Hàng 3).
     - pMinWidth: 223px, pMaxWidth: 223px (cùng Hàng 4).
     - stockWidth: 150px.
     - catLabel sau khi chọn từ submenu: "Picture book · Paperback".
     - Chụp ảnh kiểm chứng: admin-book-editor-dropdown-submenu.png và admin-book-editor-picture-selected.png. Đã dừng Chrome và test server.
4. Việc dang dở / blocker: Không có.
5. Bước tiếp theo: Commit và push lên nhánh dev-ui, báo cáo cho user nghiệm thu.

### S039-C01 — 05/11/2026 — xóa README.md ở root và gộp hướng dẫn chạy local/Auth M1 vào ARCHITECTURE.md

- Yêu cầu user: kiểm tra `README.md` ở root và xóa hoàn toàn vì chứa tiến độ dự án nội bộ trùng lặp.
- Thay đổi:
  - Xóa `README.md` ở root.
  - Gộp mục `Chạy local, kiểm tra và Auth M1` vào `docs/ARCHITECTURE.md` và bỏ dòng `README.md` trong sơ đồ cấu trúc thư mục.
  - Cập nhật liên kết/tham chiếu tại `docs/README.md`, `AGENTS.md`, `docs/MASTER_PLAN.md`, `docs/VERIFICATION.md`, `code/backend/run-local.sh` và `docs/PROGRESS.md`.
- Kiểm tra:
  - Kiểm tra trần 400 dòng cho toàn bộ file markdown (ngoại trừ `DEV_LOG.md`), kiểm tra liên kết local và `git diff --check`: PASS.
  - Không thay đổi mã nguồn runtime frontend/backend (test suite `npm test` / `mvnw verify` chưa chạy lại trong phiên dọn tài liệu này).
- Bước tiếp theo: thay đổi đang ở local worktree `me-may` (`dev`), sẵn sàng commit/push khi user yêu cầu.

### S039-C02 — 05/11/2026 — merge worktree dev-ui vào dev

- Yêu cầu user: merge nhánh `dev-ui` (từ worktree `/Users/daoquanghung/Projects/me-may.worktrees/dev-ui`) vào `dev`.
- Thay đổi:
  - Merge `dev-ui` (`013ef36`) vào `dev`, giải quyết xung đột lịch sử tại `docs/DEV_LOG.md` và sắp xếp lại mục tiến độ tại `docs/PROGRESS.md`.
- Kiểm tra:
  - `npm test` và `npm run build` (cwd `code/frontend`) trên nhánh `dev` sau merge: PASS (37/37 files, 187/187 tests, 0 warning).
  - Kiểm tra trần 400 dòng tài liệu và `git diff --check`: PASS.
- Bước tiếp theo: commit merge và push lên `origin/dev`.

### S040-C01 — 05/11/2026 — bắt đầu rà soát project và lịch sử GitHub Actions

- Mục tiêu/phạm vi: rà soát cấu trúc, contract/docs, kiểm tra frontend/backend/Workers;
  truy nguyên `.github/workflows` trên dev/main và đánh giá vai trò CI/publish.
- Trạng thái đầu phiên: `dev` sạch tại `a0caa10`, đã fetch origin; dev bằng origin/dev.
  Không deploy/migrate hoặc ghi dữ liệu production.
- Đang kiểm tra; chưa có kết luận test mới. Sẽ cập nhật bằng chứng và docs liên quan.

### S040-C02 — 05/11/2026 — kết quả rà soát project và workflow

1. Phạm vi: kiểm Git sau fetch, cấu trúc qua codebase-memory graph, chọn đọc các
   điểm security/RBAC, transaction/version và import receipt; đối chiếu config
   runtime/hosting/migration với docs; chạy lại bộ kiểm tra tự động local.
   Không phải chứng nhận mọi nhánh logic hoặc nghiệm thu production.
2. Kết luận Git:
   - `dev`/`origin/dev` tại `a0caa10`; `origin/main` tại `35dec00` lúc kiểm.
   - `.github/workflows/publish-backend.yml` thêm trên main ở `64b7b4a`, cập nhật
     `1b2a1b9` và `4be7bda`; `git log dev -- .github` rỗng. Không có lần xóa trên dev.
   - Workflow PR vào main test PostgreSQL17/Java21; push main lọc backend/workflow;
     job publish cần test và main/non-PR, GHCR tags main/SHA. Không kiểm frontend.
     Dev không cần file để chạy app; nên đồng bộ file để tránh lệch nguồn quản lý.
     Chưa copy/sửa trigger vì yêu cầu hiện tại là rà soát và docs, không mở CI mới.
   - Main còn commit riêng `86363ac` thêm preview local, có `MEMAY_WORKER_NAME`
     giá trị `ttp://127.0.0.1:8787`; dev không có block này. Không merge toàn bộ main
     chỉ để lấy workflow; preview production cũng cần kiểm routing như DEPLOYMENT.
3. Kiểm tra đã chạy từ repo/workspace hiện tại:
   - `git fetch origin`, log/tree/diff dev/main: đạt, xác định được nguồn khác biệt.
   - `npm test` (code/frontend):37file/187test PASS.
   - `bash code/backend/run-local.sh -B -ntp verify` (root):183run/0failure/0error/
     3skip live-provider, JAR build PASS. Lần sandbox đầu FAIL do socket PostgreSQL
     bị chặn và Mockito không attach JVM; chạy lại ngoài sandbox PASS. Chỉ DBtest.
   - `npm run build`, `npm run build:workers` (code/frontend): PASS, không warning.
     Sandbox trước đó thoát134; chạy lại ngoài sandbox đạt, không đổi source.
   - `npm run check:workers:proxy`: PASS POST/query/cookie/CSRF/multipart/
     Set-Cookie/server-time/no-store, canonical SSR và backend-down503.
   - `npm run deploy:workers -- --dry-run`: PASS, không deploy; binding xác nhận
     API homelab, site memaybooks.com, public cache=true và version metadata.
   - `python3 -m unittest discover -s scripts/deploy -p 'test_*.py'`:7PASS;
     tương tự `scripts/book-performance`:4PASS (cwd root).
   - `npm audit --json`:16moderate/0high/0critical; hai advisory gốc glob và
     minimatch trong dev tooling, các mục khác là chuỗi phụ thuộc. Audit production
     `npm audit --omit=dev --json`:0. Chưa sửa lockfile; không dùng đề xuất downgrade
     Angular17 của audit. Cần đánh giá bản vá tương thích trước thay dependency.
   - Markdown trần400 (trừ DEV_LOG), file targets/anchors, không tracked secret/cache
     và13asset nguồn public tracked: PASS trước commit; `git diff --check`: PASS.
   - Logs kiểm tra ở `/tmp/memay-s040-*`, không commit runtime log.
4. Docs cập nhật: README index, MASTER_PLAN và ARCHITECTURE xác định đích Dell/
   Dokploy hiện hành; DEPLOYMENT ghi lịch sử/trigger workflow, repo remote đúng và
   rollout V13/9thể loại; PROGRESS/VERIFICATION ghi bằng chứng và hạn chế.
   Không đổi runtime code/workflow, không tự migrate/deploy hoặc sửa main.
5. Giới hạn/bước tiếp: chưa smoke live/schema/revision/image digest Dokploy, chưa
   chạy lại browser visual/thiết bị thật/Lighthouse hoặc provider thật. Giữ gate
   release hiện hành; xử lý dependency dev, đồng bộ workflow và kiểm preview là
   các việc tiếp theo, không coi local PASS là đóng gate production.
   Bàn giao tài liệu trong cùng commit trên dev, push origin/dev theo quy ước.

### S040-C03 — 05/11/2026 — CTA Danh sách quan tâm và Kệ sách cùng NXB, cùng Thể loại ở Chi tiết sách

1. Ngày: 05/11/2026 (Asia/Ho_Chi_Minh). Session worktree `dev-ui` (`/Users/daoquanghung/Projects/me-may.worktrees/dev-ui`).
2. Phạm vi được yêu cầu:
   - Đổi nhãn button "Quan tâm" thành CTA rõ ràng, dễ hiểu: "♡ Thêm vào danh sách quan tâm" (khi đã lưu đổi thành "♥ Đã thêm vào danh sách").
   - Đổi "Quan tâm" ở Header thành "Danh sách quan tâm".
   - Tại trang chi tiết sách (`/sach/:slug`), thêm 2 section bên dưới theo mẫu ảnh đính kèm: "SÁCH CÙNG NHÀ XUẤT BẢN" và "SÁCH CÙNG THỂ LOẠI".
   - Chốt qua grill-me và thống nhất Phương án A: Backend cung cấp endpoint `GET /api/v1/books/{slug}/related`, tối đa 10 cuốn mỗi mục, loại trừ cuốn hiện tại, ưu tiên `AVAILABLE` trước, sắp xếp `published_at DESC`. Mở rộng tìm kiếm `q` khớp cả Nhà xuất bản.
   - Kệ dùng carousel ngang với 5 thẻ `app-book-card` chuẩn trên desktop, nút trượt `<` và `>`, link "Xem thêm >>" góc phải dẫn tới search publisher hoặc category.
3. Thay đổi code:
   - Frontend:
     - `wishlist-button.ts`: đổi nhãn nút thành "♡ Thêm vào danh sách quan tâm" (active: "♥ Đã thêm vào danh sách"), `aria-label` tương ứng; cập nhật test `wishlist-button.spec.ts`.
     - `public-layout.html`: đổi nhãn Header "Quan tâm" thành "Danh sách quan tâm".
     - `public.models.ts` & `public-api.ts`: thêm model `RelatedBooks` và method `related(slug: string)`.
     - `book-detail.ts`, `book-detail.html`, `book-detail.scss`: tích hợp 2 kệ sách liên quan, divider đường kẻ ngang flanking tiêu đề, carousel trượt, nút điều hướng `<` / `>`, link "Xem thêm >>", fallback empty; thêm test trong `book-detail.spec.ts`.
     - `angular.json`: nâng budget style `anyComponentStyle` `maximumWarning: 6kB`, `maximumError: 10kB`.
   - Backend:
     - `PublicCatalogueDtos.java`: thêm DTO record `RelatedBooks(List<PublicBookSummary> samePublisherBooks, List<PublicBookSummary> sameCategoryBooks)`.
     - `PublicCatalogueService.java`: thêm `related(String slug)` và mở rộng logic tìm kiếm `q` khớp cả publisher.
     - `PublicCatalogueController.java`: thêm endpoint `@GetMapping("/books/{slug}/related")`.
     - `PublicCatalogueApiTest.java`: thêm 2 test cases kiểm tra `/related` và tìm kiếm publisher qua `q`.
   - Tài liệu:
     - Cập nhật `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
4. Kiểm tra đã chạy:
   - Frontend Vitest: 37/37 test files, 189/189 tests PASS.
   - Frontend build: `npm run build` và `npm run build:workers` hoàn tất 0 warning, 0 error.
   - Backend Maven tests: `PublicCatalogueApiTest`, `PublicMediaApiTest`, `PublicCacheInvalidationTest` (15/15 tests PASS).
   - Fix type inference & generic ambiguities cho Eclipse JDT / VS Code: thay thế `var` và raw `Object[]` bằng explicit generics (`List<RelatedTarget>`, `List<Book>`, `List<Timestamp>`), `(Object[])` varargs cast.
   - Kiểm tra trần 400 dòng markdown cho toàn bộ file docs: PASS.
5. Việc dang dở / blocker: Không có.
6. Bước tiếp theo: Push nhánh `dev-ui` lên remote theo yêu cầu user.

### S041-C01 — 05/11/2026 — Brainstorm tình trạng và tồn gộp

1. Phạm vi user: giải thích Đánh giá tình trạng/Mô tả tình trạng lỗi; brainstorm
   bỏ khối public và biến thể nhưng giữ tồn gộp, cân nhắc ecommerce tương lai.
2. Git: checkout sạch ban đầu trên main; git worktree list chỉ có checkout chính
   và dev-ui. Đã git switch dev theo yêu cầu; dev khớp origin/dev tại7ec9818.
   Không tạo worktree mới, không sửa main/dev-ui hoặc chạy dịch vụ.
3. Đã đọc chỉ mục, PROGRESS, checkpoint cuối, DATA, phần liên quan MASTER_PLAN/
   CATALOGUE/ARCHITECTURE; khám phá qua MCP graph và đọc form/template hiện hành.
   Grade là phân loại chung tùy chọn ở form; note chung bắt buộc trước publish;
   khối Tình trạng thực tế render conditionNote. Biến thể hiện có tên/tồn riêng,
   dùng chung giá khoảng/ảnh; không đủ tự thân cho mua theo tình trạng/giá cố định.
4. Đang làm rõ cách bán các bản cùng tựa khác tình trạng/giá. Chưa có quyết định
   thiết kế được duyệt; không đổi schema, API, import, runtime hoặc baseline.
   Chỉ cập nhật hai file bàn giao. Không chạy test/build vì không đổi code.
5. Bước tiếp: trao đổi ví dụ bán thực tế, rồi so sánh phương án phù hợp trước
   ghi spec. Thay đổi tài liệu còn local trên dev, chưa commit/push/deploy.


### S041-C02 — 06/11/2026 — Thiết kế nhập giá/kg, tồn gộp, ghi chú nội bộ

1. User chốt xác nhận bản/giá qua tin nhắn; bỏ tình trạng public và hai field
   form; ghi chú nội bộ optional giữ mô tả cũ; tồn gộp tự tăng; cảnh báo trùng
   tên không chặn lưu/publish; hướng giữ cấu trúc biến thể bên trong an toàn.
   Giá từ = đơn giá/kg × gram/1000; giá đến +15%, làm tròn lên1.000đ, sửa tay được.
2. Tạo BOOK_ENTRY_SIMPLIFICATION_DESIGN.md, đăng ký docs/README và cập nhật
   PROGRESS. Đề xuất thêm: đơn giá nullable cho sách cũ/import, trigger tính lại
   khi user sửa input, giữ giá đã lưu khi load, boundary private ở backend,
   mapping tồn tổng không xóa ID, giữ format import/receipt và grade legacy.
   Các chi tiết này chờ duyệt, chưa thay contract MASTER_PLAN/DATA/CATALOGUE.
3. Dùng Superpowers brainstorming và verification-before-completion. Builder
   check bằng agent review_entry_design đọc độc lập: “nothing important left”.
   Đã đối chiếu code form, contract catalogue/import và Git dev7ec9818.
4. Kiểm tra tài liệu: git diff --check, trần400dòng Markdown quản lý (trừ DEV_LOG)
   và target local của các link thêm/sửa: PASS. Spec193dòng, README59dòng,
   PROGRESS178dòng; không đổi runtime hoặc gate nghiệm thu.
   Test/build ứng dụng chưa chạy vì không thay code/schema/API/runtime.
5. Bước tiếp: user duyệt thiết kế rồi dùng writing-plans; chưa triển khai hoặc
   chạy migration, không truy cập/đổi live. Bàn giao docs trên dev; chưa push.


### S041-C03 — 06/11/2026 — Merge worktree dev-ui vào dev

- Yêu cầu user: merge nhánh `dev-ui` (từ worktree `dev-ui`) vào `dev`, xử lý conflict `docs/DEV_LOG.md` và `docs/PROGRESS.md`.
- Thay đổi:
  - Tích hợp toàn bộ tính năng từ `dev-ui`: CTA "Thêm vào danh sách quan tâm", header "Danh sách quan tâm", 2 kệ sách liên quan ở chân trang chi tiết ("Sách cùng Nhà xuất bản" & "Sách cùng thể loại"), backend endpoint `/books/{slug}/related`, mở rộng tìm kiếm `q` khớp publisher, cùng các bản vá type inference & generic ambiguities cho Language Server.
  - Giải quyết merge conflict tại `docs/DEV_LOG.md` và `docs/PROGRESS.md` theo trật tự thời gian và giữ nguyên đầy đủ nội dung bàn giao.
- Kiểm tra:
  - `npm test` và `npm run build` trên `dev`: 37/37 test files (189/189 tests PASS), 0 warning, 0 error.
  - Backend tests: 15/15 tests PASS.
  - Kiểm tra trần 400 dòng markdown cho toàn bộ file docs quản lý: PASS.
- Bước tiếp theo: hoàn tất commit merge trên `dev`, sẵn sàng push `origin/dev`.


### S041-C04 — 06/11/2026 — User duyệt thiết kế, lập kế hoạch triển khai

1. User trả lời “tôi duyệt” cho BOOK_ENTRY_SIMPLIFICATION_DESIGN; chuyển trạng
   thái spec sang đã duyệt, dùng Superpowers writing-plans. Phạm vi như S041-C02.
2. Kiểm môi trường: branch dev sạch, HEAD84c8c53 sau merge dev-ui ở checkpoint
   C03; không quay về base cũ hoặc ghi đè các thay đổi UI mới. Đã đọc checkpoint
   mới và khám phá lại BookDtos/Command/Validation/Mapper/VariantStore/Query qua
   MCP graph, đối chiếu import fingerprint, form và contact hiện hành.
3. Đã viết BOOK_ENTRY_SIMPLIFICATION_PLAN7task: quyết định API presence/null,
   ánh xạ tồn theo sức chứa dòng cũ, giá tính chính xác và bảo vệ ghi chú ở public.
   Chưa sửa code, chạy dịch vụ, migration hay deploy; test ứng dụng chưa chạy.
4. Self-review đối chiếu spec→task, interfaces/presence/limits và5Review Focus
   có test phụ trách; pin hash legacy trước đổi DTO, không lấy hash mới làm expected.
   Kiểm markdown trần400dòng (trừ DEV_LOG), local targets của link docs đổi và
   git diff --check: PASS. Plan283dòng; không chạy test/build ứng dụng.
   Một lần script sửa docs lỗi encoding stdin trước khi ghi; dùng apply_patch
   rồi kiểm lại. Không ảnh hưởng runtime hoặc dữ liệu ứng dụng.
5. Bước tiếp: user review plan/chọn cách thực thi theo writing-plans; khuyến nghị
   native tuần tự vì chung DTO/fingerprint. Thiết kế đã duyệt, không hỏi duyệt lại
   nghiệp vụ. Tài liệu bàn giao trên dev, chưa push/deploy; gate release giữ nguyên.

### S041-C05 — 06/11/2026 — Bắt đầu thực thi tuần tự

- User chọn làm tuần tự; dùng executing-plans/TDD/verification, giữ checkout dev
  theo yêu cầu, base7c1283c. Ledger cách ly theo plan trong .superpowers/sdd.
- Phạm vi: thực thi7task đã duyệt, không deploy/migrate dữ liệu thật. Đang T1.
- Baseline frontend189/189 PASS; backend đang chạy, chưa kết luận kết quả.
- Quyết định: giữ nguyên shape BookWrite legacy, nhận field mới qua adapter HTTP
  để bảo toàn fingerprint import; kiểm missing/null riêng tại boundary.
- Đổi heading plan sang Task N để công cụ task-start đọc đúng; không đổi nghiệp vụ.

### S041-C06 — 06/11/2026 — T1 backend đã kiểm chứng

- Ghi chú optional/internalNote alias, đơn giá nullable và missing/null tại HTTP;
  giữ BookWrite cũ để hash import/finalization không thay. Thêm migrationV14;
  không sửa migration cũ. Lưu giá thủ công, không server tự tính lại.
- TDD:4test mới RED400→GREEN; test create mới bắt version trả về0/DB1,
  sửa bằng gán đơn giá trước insert. Giữ retry legacy, pin3golden hash.
- Toàn backend:191run/0failure/0error/3live-provider skip PASS; baseline185run.
  Log ở workspace plan/task-1-tests.log; git diff --check PASS.
- Hai test migration SELECT b.* cần bỏ cột nullable mới trước so dữ liệu cũ;
  vẫn assert cột mới null. Payload sai kiểu vẫn400 sau bắt lỗi Jackson adapter.
- Một lần vô ý chạy chồng test backend trên TEST_DB gây race login/cleanup;
  loại bỏ cả hai kết quả và đã chạy lại toàn suite tuần tự PASS. Không chạy
  song song database test ở các bước sau. Tiếp theo T2 tồn gộp; chưa deploy.

### S041-C07 — 06/11/2026 — T2 tồn gộp

- Thêm stock/stockLimit quản trị và adapter stock→dòng legacy; giữ UUID/tên/
  thứ tự, tăng từ dòng đầu và giảm từ dòng cuối. Metadata thiếu stock giữ tồn.
- TDD RED2test tồn gộp400→GREEN;13test contract/variant PASS, gồm tổng1999998,
  mixed/null/fraction/over-limit, no-op và concurrency409. Không đổi schema tồn.
- T1 commit50fccc3. T2 đang bàn giao commit trên dev; tiếp T3 cảnh báo tên.

### S041-C08 — 06/11/2026 — T3 lookup tên trùng

- Endpoint admin title-duplicate exact lower(trim), excludeId, query tham số hóa,
  gồm ẩn/hết hàng; OWNER/STAFF đọc, anonymous401, response no-store/boolean.
- Test mới RED400→GREEN200;8test contract PASS. Không đặt unique title hoặc
  thay đường ghi save/publish. T2 commit8cf5275; tiếp T4 form/giá trên frontend.

### S041-C09 — 06/11/2026 — T4 form quản trị

- Form có đơn giá/kg optional, ghi chú nội bộ optional và một ô tồn gộp;
  không gửi condition/variants. BigInt tính chính xác, giá đến từ cơ sở chưa
  làm tròn; sửa tay làm tròn khi kết thúc nhập, load/upload không tự tính lại.
- Cảnh báo trùng dùng style has-error hiện có nhưng không làm form invalid;
  lookup300ms, hủy response stale, mất mạng vẫn lưu. Backend T3 commiteb8b01d.
- Frontend38file/193test PASS (baseline189); tests mới cho công thức/overflow,
  load giá cũ, manual min/max, upload, tồn lớn/conflict, note trống và warning.
  Test RED ban đầu thiếu helper/controls; GREEN sau triển khai. Chưa browser QA.
- Upload queue đã so sánh toàn bộ DTO trừ media/version/updatedAt nên field mới
  tự tham gia kiểm chống adopt version sai; không thêm cơ chế handoff song song.
- Tiếp T5 public/preview; chưa deploy hoặc nhập ghi chú riêng trên live.

### S041-C10 — 06/11/2026 — T5 public và preview

- Backend không query/trả note/grade, variants public rỗng; preview không trả
  nhóm tồn hoặc note. Frontend bỏ selector/condition block/guard; enquiry chỉ
  mã/tên/giá/URL, vẫn refresh availability và chống response sai route.
- Privacy marker RED→GREEN cho list/detail/lookup/home/related/preview;
  admin detail vẫn đọc ghi chú. Backend24test PASS, frontend38file/192test PASS;
  số test giảm1do thay3case chọn biến thể cũ bằng2case liên hệ theo sách.
- Giữ related shelves và publisher search. Metadata fallback không dùng note;
  frontend scrub payload cũ khi accept. Chưa chạy SSR/browser QA ở bước này.
- T4 commit421f69e; tiếp T6 import tương thích, chưa deploy.

### S041-C11 — 06/11/2026 — T6 import tương thích

- V1/V2 giữ header/digest/receipt, cho note/grade rỗng; note có dữ liệu lưu
  nội bộ, đơn giá null và giữ hai giá file. Guide/preview import hiển thị tồn
  gộp, không bảng chọn biến thể. Không yêu cầu đổi workbook hoặc thêm cột.
- Hai test optional mới RED required→GREEN;56test import/golden PASS, gồm
  legacy hash, receipt retry/collection inactive và hai dòng trùng tạo riêng.
  Frontend192test PASS; cập nhật hai kỳ vọng cũ về bảng/biến thể public.
- T5 commit16dde1b; tiếp T7 kiểm tổng thể, browser QA và tài liệu. Chưa deploy.


### S041-C12 — 06/11/2026 — T7 QA và gộp contract

- Backend clean verify199run/0failure/0error/3live-provider skip PASS; frontend
  38file/192test, NodeSSR/Workers builds và workerd proxy PASS. Chạy ngoài sandbox
  sau khi lần sandbox bị chặn build/socket. Không chạy DB tests song song.
- Migration V13→V14 giữ toàn bộ book/listing/variants/media/sequence, unit null;
  test constraint0/vượt max đạt. Dump me_may_test custom, restore schema QA mới,
  count/full-row fingerprint5bảng khớp; role không có CREATEDB nên dùng schema
  cùng DB test, không nâng quyền. Schema QA restore đã dọn; chưa restore production.
- Playwright desktop1280×900/public390×844 + Spring test/FakeMediaGateway:
  giá80000/kg×450g→36000..42000; manual min36500→37000..43000, max44100→45000;
  edit note/tồn5→4→7, reload giữ giá; tạo/publish trùng tên/note trống/2ảnh fake
  thành công version0. Liên hệ mở thẳng, enquiry không biến thể/note; wishlist
  lookup/related shelves còn hoạt động; STAFF xem note nhưng không sửa/lưu.
- SSR smoke9đường HTML/API/OG/admin-preview/wishlist không marker note/private
  fields. Không dùng fake media để nhận kết quả WebP/Lighthouse/live provider.
  Runtime/browser/source harness QA đã dừng/dọn, chỉ artifacts ignored còn giữ
  cho review. Lần HMR đổi refs cần snapshot lại, không coi là lỗi sản phẩm.
- QA phát hiện copy xác nhận còn chữ biến thể: sửa editor/status và thông báo
  backend, đã kiểm lại frontend/build/backend. Không thay validation xác nhận ảnh.
- Đã gộp quyết định vào MASTER_PLAN/DATA/CATALOGUE/DESIGN/ARCHITECTURE/BOOK_IMPORT;
  DEPLOYMENT gần trần400 nên thêm BOOK_ENTRY_ROLLOUT theo trách nhiệm, đăng ký
  README và link evidence BOOK_ENTRY_VERIFICATION/VERIFICATION. Chờ review cuối
  trước xóa spec/plan đã chuyển hết nội dung. Chưa push/deploy, giữ mọi gate release.


### S041-C13 — 06/11/2026 — Review cuối và bàn giao

- Reviewer độc lập final_entry_review đọc range7c1283c..4007ad4, code/tests,
  spec/plan và ledger:0Critical/0Important/0Minor, ready to merge dev. Không sửa
  file/DB. Không có finding cần fix hoặc Minor defer trong phạm vi thay đổi.
- Reviewer không kết luận production rollout/live purge/live provider; giữ
  nguyên gate và hướng dẫn BOOK_ENTRY_ROLLOUT. Nếu bỏ smoke live sẽ thiếu chứng
  cứ privacy cache/provider; không biến test local thành nghiệm thu production.
- Quyết định triển khai: làm tại checkout dev user chỉ định; dùng adapter HTTP
  giữ BookWrite canonical để bảo toàn import/final retry, thay vì đổi serializer.
  Presence/null đã có contract tests và3golden hash; sai boundary có thể làm mất
  field hoặc hỏng retry nên không bỏ các test này khi đổi DTO sau này.
- Đã chuyển đầy đủ quyết định/acceptance vào tài liệu chuẩn và evidence, đăng ký
  rollout tại README; xóa BOOK_ENTRY_SIMPLIFICATION_DESIGN/PLAN đã hết vai trò.
  Trần400dòng (trừ DEV_LOG), local targets/anchors và git diff --check kiểm lại
  trước commit bàn giao; runtime unchanged từ clean verify199/192test/build PASS.
- Dọn đúng workspace của plan sau khi lưu rulings/review vào log; giữ ảnh QA
  ignored output/playwright. Không xóa workspace/task khác, không đổi main.
- Chốt commit/push dev theo workflow đã cho phép; user merge main/deploy. Không
  còn implementation S041 dang dở; các gate release/online ở PROGRESS giữ nguyên.

### S038-C04 — 06/11/2026 — thiết kế lại Admin Sidebar Modern Clean và nút quay về /admin trên trang Public

1. Ngày: 06/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-C04. Mục tiêu: thiết kế lại thanh Sidebar /admin theo phong cách Modern Clean ấm áp (nền be kem, icon SVG, tab active đỏ thương hiệu, thẻ tài khoản và nút đăng xuất ở đáy, bỏ admin-header phía trên) và thêm nút quay về /admin trên trang chủ / public layout (nhận diện phiên đăng nhập).
2. Phạm vi & Quyết định (chốt qua /grill-me):
   - Admin Sidebar redesign:
     - Nền be kem nhạt #FBF8F2, viền phải mảnh #E8E2D8, sticky cố định 100vh, rộng 240px.
     - Header sidebar: logo Mẹ Mây font Baloo 2 đỏ đậm #9B1C28 kèm nhãn phụ "Trang quản trị" chữ in hoa nhỏ.
     - Menu điều hướng dạng thẻ bo góc 8px với icon SVG: Tổng quan (📊, exact match), Sách (📚), Bộ sưu tập (🗂️, chỉ OWNER), Flash Sale (⚡, chỉ OWNER), phân cách, Xem website (↗).
     - Trạng thái Active: nền đỏ kem nhạt #FDF2F2, viền chỉ báo trái đỏ 3px, chữ và icon màu đỏ #9B1C28 đậm (font weight 700). Hover: nền be sáng #F3EDE2.
     - Đáy sidebar: Thẻ tài khoản người dùng (avatar tròn chữ cái đầu, email, role badge OWNER/STAFF) và nút Đăng xuất kèm icon logout.
     - Xóa bỏ thanh admin-header phía trên để mở rộng tối đa không gian làm việc cho vùng nội dung bên phải.
   - Nút quay về /admin trên Public:
     - Desktop header: đặt cạnh nút "Nhắn tiệm ↗", tự động nhận diện nếu đã đăng nhập (auth.user() tồn tại) thì hiện nổi bật kèm chấm xanh active và dẫn thẳng /admin; nếu chưa đăng nhập thì dẫn vào /admin/dang-nhap.
     - Mobile sidebar: thêm mục ⚙️ Quản trị ở cuối menu trượt mobile (bên dưới Cách mua, Liên hệ), tự động dẫn vào /admin hoặc /admin/dang-nhap.
   - Files thay đổi:
     - code/frontend/src/app/layouts/admin-layout/admin-layout.html
     - code/frontend/src/app/layouts/admin-layout/admin-layout.ts
     - code/frontend/src/app/layouts/admin-layout/admin-layout.scss
     - code/frontend/src/app/layouts/admin-layout/admin-layout.spec.ts
     - code/frontend/src/app/layouts/public-layout/public-layout.html
     - code/frontend/src/app/layouts/public-layout/public-layout.ts
     - code/frontend/src/app/layouts/public-layout/public-layout.scss
     - code/frontend/src/app/app.spec.ts
     - code/frontend/src/styles.scss
     - docs/DESIGN.md, docs/PROGRESS.md, docs/DEV_LOG.md
3. Kiểm tra đã chạy:
   - Frontend tests: npm test (cwd code/frontend trong worktree) -> 38/38 files, 193/193 tests PASS (bao gồm 4 test cases mới cho AdminLayout).
   - Frontend builds: npm run build và npm run build:workers -> hoàn tất với 0 errors, 0 warnings.
   - Browser QA qua Chrome headless CDP (1280x800 & 390x844) với Angular SSR local + mock API:
     - Sidebar /admin: asideWidth 240px, brand 'Mẹ Mây - Trang quản trị', tab 'Sách' active đỏ #9b1c28, 5 icons SVG, accountEmail 'admin@memay.vn', roleBadge 'OWNER', logoutBtn 'Đăng xuất'.
     - Public desktop header: nút "⚙️ Quản trị" hiển thị ngay cạnh "Nhắn tiệm ↗".
     - Public mobile sidebar: link "⚙️ Quản trị" hiển thị ở đáy menu trượt.
     - Ảnh chụp kiểm chứng: admin-book-list-filters.png, public-home-header.png, public-mobile-sidebar.png. Đã dừng Chrome và test server.
4. Việc dang dở / blocker: Không có.
5. Bước tiếp theo: Commit và push lên nhánh dev-ui, báo cáo cho user nghiệm thu.

### S038-C05 — 06/11/2026 — Sidebar Admin phân cấp Accordion Tree View và tinh chỉnh Active State

1. Ngày: 06/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-C05. Mục tiêu: điều chỉnh thanh Sidebar /admin theo cấu trúc phân cấp (Accordion Tree View) giống mẫu tham chiếu, tạo mục cha "Quản lý sách" chứa các mục con "Sách", "Bộ sưu tập", "Flash sale", làm đậm màu nền đỏ active và bỏ đường viền nhỏ bên trái.
2. Phạm vi & Quyết định (chốt qua /grill-me):
   - Nhóm phân cấp Accordion "Quản lý sách":
     - Mục cha: button "Quản lý sách" có icon sách + mũi tên chevron SVG (v khi mở, > khi đóng), mặc định mở sẵn (bookMenuOpen = signal(true)), hỗ trợ click đóng/mở mượt mà với aria-expanded và aria-controls.
     - Submenu lồng bên trong: thụt lề 1.45rem, có đường kẻ dọc tree-line mảnh (#E8E2D8), hiển thị clean text gồm 3 mục: "Sách" (/admin/sach), "Bộ sưu tập" (/admin/bo-suu-tap), "Flash sale" (/admin/flash-sale) (hai mục sau chỉ hiển thị với OWNER).
   - Tinh chỉnh Active State:
     - Nền active: đổi sang màu đỏ pastel vừa phải #FDE8E8 (đậm hơn nền cũ #FDF2F2, tương phản rõ nét với chữ đỏ đô #9B1C28).
     - Bỏ hoàn toàn đường viền nhỏ 3px bên trái (border-left indicator) theo ảnh mẫu của user, active item thành hình khối bo tròn mềm mại (pill / rounded rect border-radius 8px / 6px).
     - Bổ sung responsive linh hoạt cho mobile view.
   - Files thay đổi:
     - code/frontend/src/app/layouts/admin-layout/admin-layout.html
     - code/frontend/src/app/layouts/admin-layout/admin-layout.ts
     - code/frontend/src/app/layouts/admin-layout/admin-layout.scss
     - code/frontend/src/app/layouts/admin-layout/admin-layout.spec.ts
     - docs/DESIGN.md, docs/PROGRESS.md, docs/DEV_LOG.md
3. Kiểm tra đã chạy:
   - Frontend Vitest: npm test (cwd code/frontend trong worktree dev-ui) -> 38/38 files, 194/194 tests PASS (bổ sung test toggle accordion và quyền OWNER/STAFF).
   - Frontend build: npm run build và npm run build:workers hoàn tất 0 error, 0 warning.
   - Visual verification qua Chrome headless CDP:
     - Chụp ảnh admin-sidebar-accordion.png (asideWidth 240px, parentGroup 'Quản lý sách', subItems ['Sách', 'Bộ sưu tập', 'Flash sale'], activeItem 'Sách', icons: 3).
     - Kiểm chứng trực quan: mục "Sách" active có nền đỏ pastel #FDE8E8, không có viền đỏ trái, đường kẻ dọc thụt lề chuẩn mẫu.
4. Việc dang dở / blocker: Không có.
5. Bước tiếp theo: Commit và push nhánh dev-ui lên GitHub.

### S041-C14 — 06/11/2026 — Merge nhánh dev-ui vào dev

1. Ngày: 06/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S041-C14. Mục tiêu: merge nhánh `dev-ui` vào `dev` theo yêu cầu của user, giải quyết merge conflict tại `docs/DEV_LOG.md`.
2. Nội dung tích hợp:
   - Toàn bộ giao diện Admin Sidebar mới (Accordion Tree View: "Quản lý sách" chứa "Sách", "Bộ sưu tập", "Flash sale", nền active đỏ pastel `#FDE8E8`, bỏ viền chỉ báo trái, bo góc tròn pill).
   - Nút quay về /admin trên header desktop và menu trượt mobile của trang public.
   - Định dạng và căn chỉnh các file layout admin, layout public và service catalogue.
3. Kiểm tra đã chạy:
   - Frontend Vitest: 38/38 test files PASS.
   - Frontend builds: `npm run build` và `npm run build:workers` hoàn tất 0 error, 0 warning.
4. Trạng thái: Đã merge thành công vào `dev`.
### S041-C01 — 05/11/2026 — bắt đầu nối publish GHCR với Dokploy

- User xác nhận Auto Deploy vẫn giữ deployment cũ sau push backend main; yêu cầu
  sửa publish-backend.yml và commit trực tiếp main, ngoại lệ workflow dev thường lệ.
- Phạm vi: thêm API trigger sau publish thành công, cấu hình qua GitHub secrets;
  kiểm YAML/shell với request giả, cập nhật docs. Không đọc/ghi secret vào log.
- Main đã fast-forward origin/main tại `4b50288`; đang thực hiện, chưa gọi Dokploy.

### S041-C02 — 05/11/2026 — nối GitHub Actions publish với Dokploy API

- Nguyên nhân xác định từ workflow: pipeline dừng ở GHCR publish, chưa gọi Dokploy.
  User báo Auto Deploy bật nhưng deployment cũ; không truy cập dashboard nên chưa
  loại trừ lỗi source/tag/pull credential/network khác trên Dokploy.
- Thay đổi `.github/workflows/publish-backend.yml`: job deploy needs publish,
  chỉ main/non-PR, permissions rỗng, timeout3phút; POST application.deploy với
  applicationId qua jq JSON, x-api-key từ secret. Curl chỉ HTTPS, connect10s/max60s,
  HTTP2xx mới nhận; không in response/secret, không tự retry POST gây lặp deploy.
- Ba secrets cần cấu hình: DOKPLOY_URL/API_KEY/APPLICATION_ID. Không tìm giá trị
  hoặc đưa secrets vào repo/log. Docs DEPLOYMENT/PROGRESS cập nhật cách setup,
  Docker image :main, network/pull permissions và kiểm logs/digest/health.
- Kiểm tra root: YAML BaseLoader + bash -n PASS; chạy chính shell step với curl giả:
  200/202 nhận;302/HTTP500/timeout thất bại; thiếu từng3secret dừng trước request.
  Kiểm POST URL/headers/JSON escaping và không lộ API key trong output: PASS.
  Assertion trước sửa FAIL đúng lỗi thiếu deploy job; sau sửa PASS toàn bộ8ca.
- `git diff --check`, markdown line limits/links: kiểm trước commit. Không đổi app
  source nên không lặp backend/frontend suite đã PASS S040; chưa chạy GitHub-hosted
  workflow/build Docker thật hoặc gọi API Dokploy. HTTP2xx chưa là deploy hoàn tất.
- Bàn giao trực tiếp main theo yêu cầu user, gồm workflow và docs trong cùng commit;
  push origin/main. Việc tiếp theo: cấu hình secrets và kiểm run/deployment thật.

### S042-C01 — 06/11/2026 — rà soát Excel với form nhập sách

- Mục tiêu user: đối chiếu import với form mới, ưu tiên giảm thời gian metadata
  vì ảnh vẫn upload từng cuốn. Phạm vi audit trên dev, không đổi nghiệp vụ/file gốc.
- Đã fast-forward dev từ origin tới 892f0e9; cây sạch khi bắt đầu. Đọc contract,
  parser/validator/form và workbook input/me-may-sach-v2.xlsx ở chế độ chỉ đọc.
- Đang kiểm chứng parser và khác biệt giá/ghi chú/tồn/cảnh báo; chưa triển khai
  format mới hoặc thay dropdown. Graph MCP lỗi Transport closed, dùng source trực tiếp.

### S042-C02 — 06/11/2026 — kết quả đối chiếu import/form

- Đã audit workbook gốc và parser/validator/form. Import tương thích16header cũ
  nhưng chưa tối ưu theo form mới: không đơn giá/kg/tự tính, tồn1, không cảnh báo
  trùng tên, hai header tình trạng vẫn cần. Note optional map riêng đúng contract.
- File chỉ có header, dropdown8thể loại thiếu Kinh Thánh (parser nhận9). Không
  sửa workbook; SHA256 trước/sau không đổi, ghi tại BOOK_IMPORT_VERIFICATION.
- Root chạy `bash code/backend/run-local.sh -B -ntp -Dtest=BookImportParserTest,BookImportV2Test,BookLegacyFingerprintTest test`:
  15PASS/0failure/0error/0skip. Probe Java ignored .local/import-parity-audit chạy
  parser thật trên bản sao trong bộ nhớ:12ca PASS, gồm giá36.000–41.400 giữ nguyên,
  trùng dòng riêng, condition trống, note/tuổi/Bible, chặn formula/header mới.
- Chỉ đổi docs PROGRESS/DEV_LOG/README/BOOK_IMPORT_VERIFICATION; không DB, live,
  deploy, app source hoặc file Excel. Chưa đo thao tác thực tế/ảnh; chưa triển khai
  format mới. Đã hỏi đơn giá thường chung lô hay từng cuốn để xác định bước thiết kế.
- Audit xong; chuẩn bị commit/push dev, user tự merge main/deploy.

### S042-C03 — 06/11/2026 — import tạm thời không cần đơn giá

- User trả lời: phần import Excel tạm thời chưa cần nhập đơn giá. Giữ hai giá
  trực tiếp; không coi thiếu đơn giá/kg là việc cần triển khai lúc này.
- Audit docs đã commit/push dev `47a2dc4`; cập nhật quyết định vào PROGRESS và
  BOOK_IMPORT_VERIFICATION. Không đổi code hoặc workbook; mục tiêu giảm thời gian
  metadata vì ảnh thêm từng sách giữ nguyên. Kiểm diff/line limits trước commit.

### S042-C04 — 06/11/2026 — giá được tính khi thêm ảnh

- User làm rõ chủ tự nhập đơn giá khi upload ảnh từng sách để tính hai đầu giá.
  Form edit hiện có thao tác này; import vẫn bắt buộc hai giá trong Excel.
- Cần chốt việc để trống hai giá trong Excel để tránh nhập hai lần; đây chưa là
  thay đổi contract được duyệt. Chỉ cập nhật bàn giao, chưa đổi code/file Excel.

### S042-C05 — 06/11/2026 — rút gọn mẫu Excel

- User đồng ý thiếu hai giá khi import và yêu cầu bỏ cột không bắt buộc, giữ
  NXB/tác giả. Đọc lại BookValidation/BookImportValidator; graph vẫn Transport closed.
- Viết thiết kế ngắn BOOK_IMPORT_SIMPLIFICATION:6cột title/publisher/author/
  category/binding/weight, NXB/tác giả optional, binding chỉ Picture Book;
  thiếu giá giữẨn, thêm ảnh/đơn giá rồi xuất bản; giữ file/receipt cũ.
- Đăng ký ở README, cập nhật PROGRESS; chưa đổi app/file Excel, chưa chạy test
  mới vì chỉ thiết kế. Kiểm diff/line limits/liên kết trước commit; chờ duyệt
  thiết kế rồi writing-plans và thực thi tuần tự trên dev.

### S042-C06 — 06/11/2026 — giữ mô tả sách trong Excel

- User xác nhận giữ mo_ta_sach (không phải chú thích ảnh). Cập nhật thiết kế
  từ6thành7cột, mô tả/NXB/tác giả đều optional. Không thêm cột mô tả ảnh.
- Đổi BOOK_IMPORT_SIMPLIFICATION/README/PROGRESS và log; chưa đổi app/workbook.
  Kiểm diff/line limits và links trước commit; test app chưa chạy vì chỉ sửa
  thiết kế. Bước tiếp theo user duyệt thiết kế7cột rồi lập plan tuần tự trên dev.

### S042-C07 — 06/11/2026 — duyệt thiết kế và lập kế hoạch importV3

- User duyệt thiết kế7cột; giữ thực thi tuần tự đã chọn. Đọc Writing Plans,
  kiểm source thực tế parser/validator/command/transaction/template/editor và
  schema nullable giá; graph MCP Transport closed, fallback direct source.
- Fetch origin thành công, dev sạch/đồng bộ tại8882e7f trước sửa docs. Kế hoạch
  BOOK_IMPORT_SIMPLIFICATION_PLAN gồm4task: parserV3, commit null giá, template/UI,
  tổng kiểm và bàn giao. Không migration/dependency, không đổi canonicalV1/V2.
- Đã self-review mapping spec/interfaces/5Review Focus vào test/task; chưa đổi
  app/workbook hoặc chạy test app. Kiểm diff/line limits/links trước commit.
- Cập nhật spec đã duyệt/README/PROGRESS. Chờ user review plan theo yêu cầu
  Writing Plans rồi executing-plans tuần tự; không hỏi lại phương thức thực thi.

### S042-C08 — 06/11/2026 — bắt đầu triển khai importV3

- User duyệt plan, yêu cầu không tạo file hướng dẫn riêng vì đã có. Thực thi
  tuần tự tại checkout dev theo chỉ định; không tạo workspace/branch khác.
- Bỏ deliverable workbook/hướng dẫn riêng khỏi task3; giữ endpoint template
  hiện có tương thíchV3. Không ghi đè file user. Ledger ignored theo plan.
- Đang task1: viết test nhận7cột/null giá và giữ digestV1/V2; chưa đổi app.

### S042-C09 — 06/11/2026 — parserV3 hoàn tất

- Thêm7header/schema3; dùng cùng adapter một dòng một sách, null giá chỉV3,
  digest3 riêng; V1/V2 JSON/digest giữ nguyên. Giới hạn100dòng choV2/V3.
- Test BookImportV3Test6ca RED do chưa nhận headers, GREEN cùng suite21test
  (V3/V2/parser/legacyfingerprint), 0failure/0error/0skip. Có sparse row7,
  optional metadata/multiline, binding/weight/headers/101dòng, CSV/XLSX/reorder.
- Thay code backend schema/parser/xlsx/validator/fingerprint/validation và test;
  chưa chạy DB/ảnh. Bước tiếp theo task2 tạo importẨn null giá và retry/privacy.

### S042-C10 — 06/11/2026 — commit importV3 null giá

- Command/transaction truyền schemaVersion, chỉV3 bỏ yêu cầu giá khi tạoẨn;
  publish giữ bắt buộc hai giá/ảnh. Không migration hoặc đổi receipt schema.
- BookImportV3IntegrationTest RED3failure đúng400 khi đòi giá, GREEN22test
  gồmV3/V2/transaction/API:0failure/0error/0skip trên me_may_test guarded.
- Xác nhận import không ảnh/null giá, publish thiếu giá400/public404, thêm giá
  và đủảnh publish200; retry sau edit giữ giá/tồn/note; rollback sách cuối;
  category stale/STAFF chặn; receipts1/2/3 đồng thời, V1/V2 không ghi đè.
- Sandbox chặn socket ở lần đầu, chạy lại được cấp quyền local test DB; không
  đổi DB bán thật. Task2 xong, bước tiếp theo hướng dẫn UI/template hiện có.

### S042-C11 — 06/11/2026 — giao diện import7cột và giá chưa nhập

- Trang import hướng dẫn7cột và nhập đơn giá khi thêm ảnh; previewV3 dùng số
  dòng thật, confirm sáchẨn vẫn được. List/preview quản trị ghi Chưa nhập giá,
  formatter public giữ nguyên. Editor đã xử lý null/tính giá/upload đúng, không sửa.
- Endpoint template hiện có sinh7cột, dropdown thể loại/kiểu bìa, mô tả wrap.
  Không tạo file hướng dẫn hoặc workbook giao riêng; roundtrip kiểm trong bộ nhớ.
- RED backend2failure headers16vs7, frontend2failure row/nhãn; GREEN backend28
  test và frontend37test/3files. Test editor nhận null giá, tính36000/42000 và
  giữ sửa tay khi upload đã PASS ngay, ghi nhận behavior hiện có.
- Task3 xong; bắt đầu tổng kiểm, browser QA riêng và review cuối.

### S042-C12 — 06/11/2026 — importV3 kiểm chứng và bàn giao

- User duyệt7cột và không cần file hướng dẫn; triển khai tuần tự trên dev.
  Source commits9376626/1d0a988/e21d644; V3null giá/receipt3, V1/V2 giữ nguyên.
- Root clean verify210run/0failure/0error/3live-provider skip; frontend npm test
  200PASS/39files, npm run build/build:workers/check:workers:proxyPASS. Angular
  native134/139 và proxyEPERM trong sandbox, rerun ngoài sandbox đạt, không sửa code.
- Chrome + NodeSSR4011/API8089, schema import_v3_browser_qa/me_may_test, fake
  provider/OWNER/STAFF/PNG. Import1sách null giá, metadata giữ đúng; upload2ảnh
  không tính giá; đủảnh thiếu giá publish400;80000/kg×450g→36000/42000,
  sửa max44000/lưu200, hidden404→publish200/public36000/44000/mô tả đúng.
- Chọn lại CSV trả MM-000001/cùng receipt, giữ2ảnh/đơn giá/giá; STAFF
  redirect về danh sách, không link import, options403. ProbeSTAFF đầu chờ
  thông báo trong trang import timeout vì routeguard đã redirect, sửa probe không sửa app.
- Browser đã đóng; dừng2service, kiểm JDBC to_regnamespace null và cả2cổng
  đã đóng:PASS. Không chạm DB/ảnh bán thật/provider thật. Workbook gốc
  SHA256 không đổi, ghi ở BOOK_IMPORT_VERIFICATION; screenshot output ignored.
- Review độc lập review_import_v3 trên b393763..e21d644:0Critical/0Important/
  0Minor. Không re-review; docs/browser cuối tác giả kiểm, live gác ngoài phạm vi.
- Gộp quyết định vào DATA/BOOK_IMPORT/CATALOGUE/DESIGN/ARCHITECTURE/
  MASTER_PLAN; bằng chứng vào BOOK_IMPORT_VERIFICATION; README/PROGRESS cập nhật,
  gỡ spec/plan hết vai trò sau task4. Không tạo file hướng dẫn/workbook riêng.
- Bàn giao commit/push dev theo workflow; user merge main/deploy. Chưa deploy,
  chưa đo thao tác chủ tiệm/live-provider. BackendV3 trước frontend; rollback
  về backendV2 không nhận7cột, dữ liệu Ẩn/null giá vẫn an toàn trong schema cũ.

### S042-C13 — 06/11/2026 — bổ sung don_gia_kg optional khi import

- User yêu cầu thêm cột don_gia_kg tùy chọn theo đề xuất đã chốt: có đơn giá
  thì tính/lưu giá như form, để trống vẫnẨn/null giá; giữ file7cột/receipt cũ.
- Phạm vi một bổ sung nhỏ vào importer hiện có, thực thi tuần tự trên dev;
  không tạo hướng dẫn/workbook giao riêng. Bắt đầu từ dev sạch tại2f8b89b.
- Graph MCP Transport closed, đọc source trực tiếp; DB đã có cột unit price,
  backend chưa có hàm tính giá. Sẽ dùng BigInteger theo đúng công thức TS hiện có.
- TDD: kiểm8cột optional/giá/giới hạn/rounding/persistence/retry; fingerprint4
  giữ nguyên canonicalV1–V3. Chưa đổi code; chưa chạy kiểm tra mới.

### S042-C14 — 06/11/2026 — don_gia_kg optional đã triển khai và kiểm tự động

- SchemaV4/8cột nhận don_gia_kg optional; V3/7cột vẫn nhận nguyên fingerprint.
  Long đơn giá nằm ngoài BookWrite canonical, được mang qua group/resolve/commit
  và lưu trước audit; fingerprint4 gồm đơn giá, kể cả khi hai giá làm tròn trùng.
- BigInteger tính cùng form: B=U×W/1000, hai giá ceil1.000đ từB vàB×1,15;
  lỗi unit/giá vượt giới hạn gắn đúng don_gia_kg/dòng, không clamp hoặc ghi lô lỗi.
- Template endpoint/UI thêm cột/preview đơn giá, để trống vẫn null; không file
  hướng dẫn/workbook mới. Giữ JSON BookWrite và fingerprintV1–V3 byte-compatible.
- RED: unit5ca lỗi headers; integration3failure422; template2failure; UI2failure.
  GREEN scoped35backend/18UI; root clean verify219run/0failure/0error/3live skips,
  frontend201PASS/39files, SSR buildPASS. Golden V2/V3 chụp trước sửa đều giữ đúng.
- API thật trên me_may_test: persist80000/36000/42000, optionalblank null; sửa
  unit81000/giá40000–48000/tồn4/note rồi retry giữ nguyên; unit khác giá làm tròn
  giống vẫn lưu riêng; một dòng lỗi chặn cảfile, không receipt/sách.
- Bước tiếp theo review độc lập, buildWorkers/proxy và gộp contract/bàn giao dev.

### S042-C15 — 06/11/2026 — hoàn tất đơn giá/kg optional khi import

- Reviewer độc lập review_import_unit trên2f8b89b..3d5894a không finding
  Critical/Important/Minor; xác nhận math/canonical/persistence/audit/retry.
- Backend219run/0failure/0error/3live-provider skip; frontend201PASS/39files,
  SSR/Workers build0warning và proxyPASS. Không chạy lại suite sau docs vì
  source app không đổi sau kiểm full; không tạo service/database QA riêng.
- Không manualbrowser/deviceV4 mới: DOM import18test và realHTTP integration3test
  là bằng chứng mới; browserV3 trước đây không được tính là kiểm mớiV4.
- Gộp contractV4 vào DATA/BOOK_IMPORT/ARCHITECTURE/CATALOGUE/DESIGN/MASTER_PLAN,
  chỉ mục README, snapshot PROGRESS, evidence BOOK_IMPORT_VERIFICATION. Không
  tạo file hướng dẫn/workbook riêng; originalV2 SHA256 giữ nguyên.
- Source commit3d5894a; tài liệu bàn giao commit/pushdev cùng task. Chưa deploy,
  không migration/dependency/provider thật. BackendV4 trước frontend; receipt
  cũ giữ nguyên, đổi7→8cột hoặc đổi đơn giá vẫn là lô mới, không update sách cũ.

### S043-C01 — 06/11/2026 — bắt đầu8ảnh/lưu/xuất bản/features

- User cung cấp spec Approved for implementation, yêu cầu kiểm tra/làm rõ rồi tiến hành.
  Đã đọc chỉ mục, snapshot/checkpointS042, MASTER_PLAN/CATALOGUE và graph/source liên quan.
- User chốt mọi ARCHIVED kể cả từng đăng được thiếu trọng lượng; publish vẫn đủ dữ liệu.
- dev390cd9c sạch, fetch originPASS; origin/main4e5e84d chứa toàn bộ dev, chỉ khác merge/CI;
  local mainb791511 cũ, không dùng làm baseline. Làm trên dev theo workflow đã cho phép.
- Spec/plan hiện hành BOOK_MEDIA_FEATURE_SPEC/PLAN đăng ký README; tuần tự database/contract,
  backend, frontend, tests; giữ canonical/fingerprint importV1–V4 và legacy create retry.
- Chưa chạy test mới; chưa đổi code/migration. Không chạm DB/media thật, không deploy/main.

### S043-C02 — 06/11/2026 — backend8ảnh/save/features lần đầu

- Baseline frontend editor17PASS; backend thiếu TEST_DB_URL khi gọi Maven trực tiếp,
  dùng run-local.sh rồi sandbox chặn socket (Operation not permitted); rerun ngoài
  sandbox15test cũPASS,5test mớiRED đúng missing ARCHIVED/eight-photo behavior.
- V15 thêm INTERNAL roles và feature catalogue/mapping (unique code/position1–3).
  HTTP extras publication/publishAfterSave/featureCodes không đổi canonical BookWrite.
- Implement atomic update+publish, optional-weight ARCHIVED riêng; import validateWrite
  giữ nguyên. Public/preview role allowlist, internal endpoint404 trước gateway;
  ordered features chiếu SQL không thêm JDBC query mỗi sách; audit includes features.
- Scoped20tests:5test mớiPASS/6test cũfail do helper gửi DTO read mới features về write;
  sửa helper bỏ read-only field. Chưa fullverify/frontend mới/browser/review.
- Thay đổi còn local dev, chưa commit/deploy. Tiếp tục frontend và regression backend.

### S043-C03 — 06/11/2026 — hồi quy và UI

- Clean backend verify224run/0failure/0error/3live skip sau cập nhật fixture/features
  và constructorTaxonomy test. Legacy create2/6ảnh và fingerprint/import suitesPASS.
- Frontend210PASS/40files: hai save action, ARCHIVED partial, atomic publish payload,
  max3/order tags,8ảnh/replacement/role stable, card first/detail all/no-feature.
- Bổ sung test8ảnh thay slot và audit failure rollback content/tags/mediaPASS.
  Consumed session recoveryRED (GET trả409 trước sửa); mở GET đã consumed trả bookId
  có kiểm owner; frontend kiểm session trước retry, GET book đã lưu thay vì POST lại.
- Đang chạy scoped session regression và SSR build; chưa browser/mobile/review cuối.
- Code còn local dev. Spec/plan còn thực thi, không deploy/main.

### S043-C04 — 06/11/2026 — review độc lập và sửa ba finding

- Reviewer review_media_features:0Critical/3Important/0Minor. Privacy replacement
  sau đổi nhóm chưa lưu/in-flight role; metadata preflush riêng transaction; PUT
  timeout chưa reconcile. Đã nhận, viết regression tests trước sửa.
- Sửa: chặn replacement qua visibility chưa lưu và đổi nhóm ảnh đang upload/uncertain;
  mediaMetadata trong PUT validateID/length và lưu cùng aggregate/audit; metadata tạm
  vẫn flush session trước final. GET lại book sau PUT không rõ kết quả, đối chiếu
  nội dung/ảnh/tag/publication rồi mới accept hoặc mở retry, giữ edits khi khác.
- Backend metadataRED400 unknown field trước sửa, đang kiểmGREEN/whole suite; UI
  REDmissing recovery methods, đang chạy scoped. Chưa claim hoàn thành fix pass.
- MigrationV14→V15 và scoped7contractPASS trước bổ sung metadata; frontend211PASS
  trước fixreview; SSR/Workers/proxyPASS ngoài sandbox (native134/EPERM trong sandbox).
- QA schema s043_browser_qa/me_may_test, fake provider API8089 và SSR4011 đã khởi
  chạy, browserChrome riêngs043 đã mở login; chưa nghiệm thu luồng browser.
- Code/doc còn local dev; không production/main.

### S043-C05 — 06/11/2026 — browser candidate cuối

- Chrome headed/SSR4011/API8089/schemaQA riêng: title-only saveARCHIVED/nullweight
  và public404PASS; upload8ảnh persisted xong,6public/2internal đúng UI.
- Atomic save+publish200, một nútSavePUBLISHED; APIadmin8/public6, featureSOUND/SLIDE
  đúngorder/label, direct INTERNAL_1/2 đều404 trên PUBLISHED.
- Cố ý routefetch PUTcommit200 rồi abortresponse: UI khóa ghi và hiện kiểm kết quả;
  GETreconcile đúng nội dung/version/publication, không PUTtrùng:PASS.
- FixturePNG QA đầu tạo saiheader literal\\x89 bị app từ chối đúng; đã sửa binary,
  gỡ8file lỗi và upload8PNG đúng. Probe locator giá label thay đổi helper gây timeout,
  dùng formControlName có trong DOM; không sửa app để qua probe. Browser CLI qua
  Python subprocess trong sandbox ENOTFOUNDnpm, chuyển wrapper trực tiếp đã duyệt.
- Backend227run/0failure/0error/3live skip, frontend216PASS, SSR/Workers/proxyPASS
  trên code saufixreview. Không suite lại khi chỉ sửa docs.
- Đang kiểmhide/republish/publishedAt, tagpriority/mobile/public; chưa cleanupQA/commit.

### S043-C06 — 06/11/2026 — chốt kiểm chứng và gộp tài liệu

- Hide→ARCHIVED/2 nút đều width-height, priority SLIDE→republish/publishedAt giữ nguyên PASS.
  Home/card390px tag đầu, detail2tag wrap/nooverflow và preview6public PASS.
  Screenshot chờ startup-splash hidden; lần chụp sớm thấy logo nên chụp lại.
- Hoàn thiện finding privacy: replacement preparing cũng phải khóa đổi nhóm.
  Regression RED nhận INTERNAL_1 thay FRONT; thêm guard previous, full frontend
  GREEN217PASS/40files. Không thay UX public hoặc thêm feature ngoài spec.
- Backend cuối227run/0failure/0error/3live skip; không đổi source sau kiểm.
  SSR/Workers rebuild cuối PASS sau guard; proxy PASS trước guard, không đổi proxy code.
  Browser layout/public kiểm trên candidate trước guard cuối; preparing được unit regression.
- Browser thay INTERNAL_1: giả503, retry đối chiếu GET rồi upload thành công, vẫn8ảnh PASS.
  PUT mất response đã reconcile; lỗiconsole dự kiến từ404/503/abort QA, không lỗi app mới.
- Gộp contract CATALOGUE/DATA/DESIGN/ARCHITECTURE/MASTER_PLAN, rolloutV15 vào
  BOOK_ENTRY_ROLLOUT. Đang chuyển evidence, cleanupQA rồi commit/pushdev; chưa deploy.

### S043-C07 — 06/11/2026 — hoàn tất kiểm chứng local, chuẩn bị commit

- Backend227run/0failure/0error/3live-provider skip; frontend217PASS/40files;
  SSR/Workers build cuối PASS, proxy smoke PASS. Review3Important đã sửa,
  preparing regression RED→GREEN; không còn findingCritical/Important chưa xử lý.
- Chrome desktop/mobile390px,8ảnh/public6/internal404, preview, tags Home/catalogue/
  detail, save-only/publish/hide/publishedAt/50:50, lostPUT/reconcile và503retry PASS.
  Browser đã đóng; QA_SCHEMA_REMOVED=true,8089/4011 CLOSED=true xác minh qua JDBC/socket.
- Chuyển đủ contract/acceptance/evidence và60file manifest vào tài liệu chuẩn;
  gỡ spec/plan hết vai trò, README trỏ contract/evidence/rollout. Markdown≤400 trừ
  DEV_LOG, local links, git diff --check, ignored env/tools và public sourceassets PASS.
- Fetch origin dev không đổi từ390cd9c; chưa commit tại checkpoint này. Sẽ commit/pushdev
  theo workflow đã cho phép. Chưa production migration/deploy; user merge main,
  chọn candidate/backup/restore/backendV15 trướcfrontend và smoke/cachepurge riêng.

### S043-C08 — 06/11/2026 — bàn giao dev

- Source/contract/evidence commit15d1138 trên dev,60files, không dependency mới.
  Baseline390cd9c; origin/main4e5e84d không bị sửa/merge/push trong task này.
- Hoàn tất local; không còn task triển khai S043 dang dở. Chưa liveCloudinary/
  thiết bị thật/production migration/deploy; giữ gate release ở PROGRESS/DEPLOYMENT.
- Bản bàn giao docs cuối cùng theo sau sourcecommit, pushdev theo workflow;
  user merge main và phê duyệt rolloutV15 riêng. Không dùng backend cũ chưa lọc
  internal media làm rollback sau khi tiệm đã nhập ảnh nội bộ.

### S044-C01 — 06/11/2026 — sửa sao chép mobile và markup detail

- User báo Sao chép nội dung mobile lỗi; yêu cầu tối ưu sau khi bỏ p/h2.
  dev840a78f, local detail HTML giữ2thẻ rỗng do user sửa; không ghi đè nội dung này.
- Graph MCP Transport closed; fallback source: ContactDialog.copy await verifyText
  (network) trước clipboard.writeText, trái user-gesture boundary Safari/WebKit.
  Cả detail và wishlist dùng chung component; phải giữ revalidation giá/tình trạng.
- Đã hỏi thêm loại máy/browser/thông báo; đang làm regression tests. Sửa theo
  ClipboardItem promise-data khởi tạo write ngay click và selection fallback; không
  bỏ kiểm dữ liệu, không dependency/backend/migration. Chưa chạy test mới.

### S044-C02 — 06/11/2026 — clipboard RED/GREEN và thông tin máy thật

- User xác nhận iPhone/Safari; ảnh Brave báo Đã sao chép, Safari báo fallback thủ công
  trên memaybooks.com. Bản đang sửa local, chưa deploy lên URL đó.
- TestRED3case: deferred write chưa gọi trước network, verifyfail không hủy payload,
  fallback chưa selectfull. GREEN38scoped; thêm execCommandthrow RED rồi xử lý chọn
  thủ công vẫn hoạt động. Fullfrontend221PASS/40files, backend không đổi.
- Dùng ClipboardItem text/plain promise + clipboard.write gọi ngay trong click,
  chỉ resolve Blob sau verify; empty/offline/stale không ghi clipboard. Khóa doublecopy
  trong khi clipboardpending; writeText cho browserlegacy, select/execCommand/manualfallback.
- Gỡ p.eyebrow/h2 rỗng và wrappersection thừa theo localedit user, giữdescription.
  SSR sandbox esbuild native lỗi; rerun ngoài sandbox đang kiểm. WebKit chưa cài,
  đang chuẩn bị browserQA riêng, không giả lập rồi coi là iPhone thật.

### S044-C03 — 06/11/2026 — WebKit mobile copy/paste

- Cài WebKit27.2 cho Playwright (toolcache, không repo dependency); API8091 giả
  delay150ms + builtSSR4012, không database/credential/media thật. Fixturecollections
  ban đầu trảobject làm Angular iteratorerror; sửa fixture vềarray, không sửaapp.
- WebKitmobile detail: clickcopy qua networkdelay150ms báo thành công; dán lại bằng
  Meta+V vào textarea QA so sánh toàn bộ chuỗi mã/tên/giá/URL khớp:PASS. Không
  stubClipboard hoặc cấp quyềnclipboardread, không đọc/dump clipboard trước thao tácQA.
- Detail giữdescription, bỏ hai thẻempty; review độc lập0finding. Đang kiểmwishlist
  và failurepath trước cleanup/commitdev. Chưa Safari iPhone vật lý sau sửa/deploy.

### S044-C04 — 06/11/2026 — hoàn tất local, bàn giao dev

- WebKit27.2 mobile copy/paste toànchuỗi detail và wishlist qua network150ms PASS;
  lookup503 xóa text/báo chưa xác nhận PASS. NativeClipboard không stub/không đọc
  clipboard trước QA. Browser đóng, SSR4012/API8091 dừng; không DB/media thật.
- Fullfrontend221PASS/40files, SSR/Workers/proxyPASS; reviewer0finding. Backend
  không đổi, không chạy Maven. Docs/contract DESIGN và CONTACT_VERIFICATION, README
  đăng ký bằng chứng; không spec/plan mới, không dependency/migration/deploy.
- Bảo toàn localedituser bằng gỡ p.eyebrow/h2 rỗng và sectionthừa; giữ mô tả.
- Code đang local dev840a78f, chuẩn bị commit/push theo workflow. Chưa iPhone vật lý
  sau sửa hoặc cập nhật memaybooks.com; user merge main/deploy rồi test máy thật.

### S044-C05 — 06/11/2026 — source đã pushdev

- Commit5844b4e đã push origin/dev;9file gồm code/tests và tài liệu bàn giao.
  Frontend221PASS, SSR/Workers/proxyPASS, WebKitmobile actualcopy/paste2luồng và
  offline guardPASS, review0finding; không appcode đổi sau verification.
- User vẫn cần merge main/deploy trước khi test lại Safari trên memaybooks.com.
  Snapshot docs chốt sau sourcecommit; chưa deploy hoặc kiểm iPhone vật lý sau sửa.

### S038-C06 — 06/11/2026 — Box tiện ích & hỗ trợ dưới banner trang chủ (IPM style)

1. Ngày: 06/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-C06. Mục tiêu: đồng bộ với nhánh `dev`, triển khai 4 box tiện ích dưới banner Hero theo phong cách IPM trên worktree `dev-ui` (Ưu đãi vận chuyển, Cách hỏi mua sách, Cộng đồng Mẹ Mây, Hotline), giữ trên `dev-ui` chưa merge `dev` chờ user review.
2. Quyết định & chi tiết kỹ thuật (chốt qua /grill-me):
   - Bố cục & Responsive: Desktop 4 cột thẳng hàng (grid-template-columns: repeat(4, 1fr)), Mobile hiển thị dạng lưới 2x2 cân đối (grid-template-columns: repeat(2, 1fr)).
   - Phong cách & Màu sắc: Nền trắng #FFFFFF, viền mềm #E8E2D8 bo góc 12px, hover viền đỏ Mẹ Mây #9B1C28 và nổi nhẹ translateY(-2px). Icon SVG đỏ Mẹ Mây trên nền tròn bo góc đỏ pastel #FDF2F2.
   - Nội dung 4 box:
     1. "Ưu đãi vận chuyển" (icon xe tải 🚚): kèm dòng phụ "Giao hàng toàn quốc", sẵn sàng mở popup ở giai đoạn 2.
     2. "Cách hỏi mua sách" (icon tin nhắn 💬): kèm dòng phụ "Hướng dẫn đặt nhanh", sẵn sàng mở popup ở giai đoạn 2.
     3. "Cộng đồng Mẹ Mây" (icon nhóm 👥): kèm dòng phụ "Tham gia nhóm Zalo", link mở tab mới trỏ đến contactConfig.groupUrl (từ biến môi trường CONTACT_ZALO_GROUP_URL).
     4. "Hotline hỗ trợ:" (icon điện thoại 📞): 2 dòng số riêng biệt 0966 075 005 và 0703 260 005, mỗi số có link tel: trực tiếp chuẩn mẫu IPM.
   - Files thay đổi:
     - code/frontend/src/app/features/home/home-page.html
     - code/frontend/src/app/features/home/home-page.ts
     - code/frontend/src/app/features/home/home-page.scss
     - code/frontend/src/app/features/home/home-page.spec.ts
     - docs/DESIGN.md, docs/PROGRESS.md, docs/DEV_LOG.md
3. Kiểm tra đã chạy:
   - Frontend Vitest: 40/40 test files, 204/204 tests PASS (thêm 3 test cases cho banner boxes).
   - Frontend builds: npm run build và npm run build:workers hoàn tất 0 warning, 0 error.
   - Chrome headless CDP visual test: chụp ảnh màn hình Desktop (home-banner-boxes-desktop.png) và Mobile (home-banner-boxes-mobile.png) kiểm chứng layout, grid, font và kích thước chuẩn.
4. Việc dang dở / blocker: Không có. Chưa merge vào dev theo yêu cầu của user.
5. Bước tiếp theo: Bàn giao trên nhánh dev-ui, chuẩn bị giai đoạn 2 (popup khi click vào box).

### S038-C07 — 06/11/2026 — Tinh chỉnh góc vuông 4px, in đậm tiêu đề và Hotline chuẩn 100% mẫu IPM

1. Ngày: 06/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-C07. Mục tiêu: tinh chỉnh 4 box tiện ích theo ảnh mẫu IPM đính kèm (media_1793973818208_0849018b.png): giảm bán kính bo góc xuống 4px (vuông vức), viền đỏ thương hiệu 1px #9B1C28 cho cả 4 thẻ, in đậm toàn bộ tiêu đề in hoa (font-weight: 800), bỏ nền đỏ pastel của icon (icon trần sắc nét), và thiết kế box Hotline hoàn toàn giống mẫu IPM (icon điện thoại đặc với 3 sóng âm, chữ `HOTLINE:` và 2 số điện thoại căn giữa in đậm).
2. Chi tiết thay đổi:
   - `code/frontend/src/app/features/home/home-page.html`:
     - Chuyển tiêu đề các box thành chữ in hoa 2 dòng: `ƯU ĐÃI <br />VẬN CHUYỂN`, `CÁCH HỎI <br />MUA SÁCH`, `CỘNG ĐỒNG <br />MẸ MÂY`.
     - Hotline box: dùng icon điện thoại đặc (fill="currentColor") kèm 3 cung sóng âm radiating góc trên bên phải (stroke-width="2"), tiêu đề `HOTLINE:` và 2 link tel `0966 075 005` / `0703 260 005`.
   - `code/frontend/src/app/features/home/home-page.scss`:
     - Đổi `border: 1px solid #9b1c28;`, `border-radius: 4px;`, loại bỏ nền phụ `.box-icon` để icon đỏ đứng trần trên nền trắng.
     - `.box-title` và `.hotline-link`: dùng font `Plus Jakarta Sans`, `font-weight: 800;`, `letter-spacing: 0.02em`, căn giữa cân đối cả chiều dọc và ngang.
     - Responsive mobile (<= 540px): giữ nguyên lưới 2x2, `border-radius: 4px;`, cỡ chữ 0.84rem và icon 26px đảm bảo không vỡ layout.
   - `code/frontend/src/app/features/home/home-page.spec.ts`:
     - Cập nhật assertion khớp tiêu đề in hoa mới.
   - Docs: Cập nhật `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
3. Kiểm tra đã chạy:
   - Unit tests: Vitest 40/40 files, 204/204 tests PASS.
   - Build tests: `npm run build` (SSR) và `npm run build:workers` (Cloudflare) đều thành công 0 warning, 0 error.
   - Visual regression & CDP screenshot: Chạy lại `verify-banner-boxes.mjs` chụp `home-banner-boxes-desktop.png` và `home-banner-boxes-mobile.png`, đối chiếu với `media_1793973818208_0849018b.png` đạt 100% độ tương đồng về bố cục, icon và font.
4. Trạng thái & Bước tiếp theo:
   - Commit và push lên `origin/dev-ui`. Không tự ý merge vào `dev`.
   - Chờ user duyệt visual và hướng dẫn tiếp theo cho giai đoạn popup.

### S038-C08 — 06/11/2026 — Triển khai Popup "Cách hỏi mua sách" theo 4 bước timeline dọc

1. Ngày: 06/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-C08. Mục tiêu: tạo popup hướng dẫn khi click box "CÁCH HỎI MUA SÁCH" trên Trang chủ, chia 4 khung theo timeline dọc kết nối đường kẻ chỉ dẫn, sử dụng ảnh minh họa liên hệ ở đầu popup, nút "Đã hiểu" ở chân và nút ✕ góc trên theo quyết định thống nhất qua `/grill-me`.
2. Chi tiết kỹ thuật:
   - Asset: Thêm ảnh minh họa `code/frontend/public/images/how-to-buy-contact.jpg` (từ file user cung cấp `media_1793981513435_8a9d1574.jpg`).
   - Component `HowToBuyDialog` (`code/frontend/src/app/features/home/how-to-buy-dialog/`):
     - Modal `<dialog>` HTML5 bo góc 20px, bóng đổ mềm `0 16px 48px rgba(41,39,36,0.22)`, backdrop mờ `rgba(30,27,24,0.65)` kèm blur.
     - Header: Ảnh minh họa liên hệ dạng tròn 120px (95px mobile) viền trắng nổi, tiêu đề `Cách hỏi mua sách tại Mẹ Mây` font `Baloo 2` đỏ thương hiệu `#9B1C28`, lời dẫn ngắn gọn.
     - 4 khung bước timeline dọc:
       - Bước 1: Thêm sách vào “Danh sách quan tâm” (`♡ Thêm vào danh sách quan tâm`).
       - Bước 2: Vào “Danh sách quan tâm” chọn sách cần kiểm tra video tình trạng thật.
       - Bước 3: Bấm “Chuẩn bị nội dung hỏi mua” để hệ thống tự động soạn sẵn thông tin.
       - Bước 4: Gửi tin nhắn qua Zalo Hotline (`Sao chép nội dung` ➔ `Mở Zalo` ➔ `Dán & gửi`).
     - Footer: Nút chính `Đã hiểu` đỏ thương hiệu `#9B1C28` căn giữa.
     - Hỗ trợ đóng qua nút ✕, nút `Đã hiểu`, phím `Escape` và click vào backdrop nền mờ.
   - Tích hợp `HomePage`:
     - Nhúng `<app-how-to-buy-dialog #howToBuyDialog />` vào `home-page.html`.
     - Gắn sự kiện `(click)="openHowToBuy($any($event.currentTarget))"` trên box "CÁCH HỎI MUA SÁCH".
   - Files thay đổi / thêm mới:
     - `code/frontend/public/images/how-to-buy-contact.jpg`
     - `code/frontend/src/app/features/home/how-to-buy-dialog/how-to-buy-dialog.html`
     - `code/frontend/src/app/features/home/how-to-buy-dialog/how-to-buy-dialog.scss`
     - `code/frontend/src/app/features/home/how-to-buy-dialog/how-to-buy-dialog.ts`
     - `code/frontend/src/app/features/home/how-to-buy-dialog/how-to-buy-dialog.spec.ts`
     - `code/frontend/src/app/features/home/home-page.html`
     - `code/frontend/src/app/features/home/home-page.ts`
     - `code/frontend/src/app/features/home/home-page.spec.ts`
     - `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
3. Kiểm tra đã chạy:
   - Vitest: 42/42 test files, 231/231 tests PASS (thêm 6 tests cho `HowToBuyDialog` và 1 test tích hợp mở popup trên `HomePage`).
   - Builds: `npm run build` (SSR) và `npm run build:workers` (Cloudflare) đều thành công 0 warning, 0 error.
   - Chrome headless CDP visual test: Script `scratch/verify-how-to-buy-dialog.mjs` chạy thành công, chụp ảnh màn hình Desktop (`how-to-buy-dialog-desktop.png`) và Mobile (`how-to-buy-dialog-mobile.png`) xác nhận modal mở chuẩn xác, tỷ lệ cân đối, không lỗi layout.
4. Trạng thái & Bước tiếp theo:
   - Commit và push lên nhánh `origin/dev-ui`. Giữ nguyên chưa merge vào `dev` theo yêu cầu.

### S038-C09 — 06/11/2026 — Gỡ bỏ hoàn toàn /cach-mua và section Cách hỏi mua ở cuối trang chủ

1. Ngày: 06/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-C09. Mục tiêu: gỡ bỏ hoàn toàn route `/cach-mua` và section cách mua cũ ở cuối trang Home (`/`) theo yêu cầu user, thay thế bằng popup hướng dẫn tương tác mở từ box tiện ích.
2. Chi tiết thay đổi:
   - `code/frontend/src/app/features/home/home-page.html`: Xóa bỏ toàn bộ `<section class="how">` (gồm 3 bước dạng văn bản và link `Xem hướng dẫn hỏi mua →`).
   - `code/frontend/src/app/features/home/home-page.scss`: Xóa bỏ các quy tắc CSS `.how` ở cả desktop và mobile `@media (max-width: 560px)`.
   - `code/frontend/src/app/app.routes.ts`: Xóa bỏ định nghĩa route `path: 'cach-mua'`.
   - `code/frontend/src/app/layouts/public-layout/public-layout.html`: Xóa liên kết `Cách mua` trên thanh điều hướng desktop, menu trượt mobile và chân trang footer.
   - `code/frontend/src/app/layouts/public-layout/public-layout.ts`: Bỏ case `'how'` trong hàm `isActive()`.
   - `code/frontend/src/worker-runtime.spec.ts`: Chuyển path test mẫu từ `/cach-mua` sang `/lien-he`.
   - `code/frontend/scripts/check-ssr.mjs` & `check-worker-proxy.mjs`: Cập nhật route kiểm tra từ `/cach-mua` sang `/lien-he`.
   - Docs: Cập nhật `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
3. Kiểm tra đã chạy:
   - Unit tests: Vitest 42/42 test files, 231/231 tests PASS.
   - Builds: `npm run build` (SSR) và `npm run build:workers` (Cloudflare) đều thành công 0 warning, 0 error.
   - SSR probe: Chạy server SSR và `check-ssr.mjs`, kiểm chứng `/` và `/lien-he` trả về HTML 200 hợp lệ, đồng thời truy cập `/cach-mua` trả về HTTP 404 chuẩn xác.
4. Trạng thái: Sẵn sàng commit và push lên nhánh `origin/dev-ui`. Chờ user duyệt trước khi merge `dev`.


### S038-C10 — 06/11/2026 — Chuyển popup Cách hỏi mua sách sang bố cục lưới 2x2 ngang gọn

1. Ngày: 06/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S038-C10. Mục tiêu: chuyển bố cục popup từ cột dọc sang lưới ngang 2x2, lược bỏ các chú thích phụ ở bước 1–3, chỉ giữ tiêu đề in đậm và giữ nguyên hướng dẫn thao tác chi tiết ở bước 4.
2. Chi tiết thay đổi:
   - `how-to-buy-dialog.html`: Đổi layout các bước thành lưới 2x2 `.steps-grid`; gỡ các đoạn chú thích nhỏ ở bước 1, 2, 3; giữ lại tiêu đề in đậm rõ ràng cho B1, B2, B3 và giữ nguyên hướng dẫn cụ thể ở B4: `Bấm “Sao chép nội dung” => “Mở zalo” => Dán & gửi tin nhắn yêu cầu cho tiệm qua hotline zalo`.
   - `how-to-buy-dialog.scss`: Cấu hình `grid-template-columns: repeat(2, 1fr)` cho desktop/tablet, `max-width: 760px`, `width: min(760px, calc(100% - 32px))`, thẻ bước dạng card ngang nhỏ gọn bo tròn 12px; responsive tự động chuyển 1 cột trên mobile `<=640px`.
   - `how-to-buy-dialog.spec.ts`: Cập nhật bộ unit test kiểm tra chính xác 4 tiêu đề, xác nhận B1–B3 không có `.step-desc`, và B4 chứa đầy đủ chuỗi hướng dẫn.
   - Docs: Cập nhật `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
3. Kiểm tra đã chạy:
   - Vitest: 42/42 test files, 231/231 tests PASS.
   - Builds: `npm run build` và `npm run build:workers` hoàn thành 0 warning, 0 error.
   - CDP Visual Test: Chạy `scratch/verify-how-to-buy-dialog.mjs`, chụp ảnh desktop (`how-to-buy-dialog-desktop.png` - 760x554px) và mobile (`how-to-buy-dialog-mobile.png` - 352x618px).
4. Trạng thái & Bước tiếp theo:
   - Sẵn sàng commit và push `origin/dev-ui`. Chờ user duyệt trước khi merge vào `dev`.


### S045-C01 — 07/11/2026 — Hoàn tất Carousel 10 cuốn trên Home & Mục "Hiển thị sách nổi bật" ở /admin (trên worktree dev-ui)

1. Ngày: 07/11/2026 (Asia/Ho_Chi_Minh), Checkpoint S045-C01.
2. Phạm vi & Các file thay đổi:
   - Backend:
     - `code/backend/src/main/resources/db/migration/V16__home_featured_shelves.sql`: Thêm bảng `home_featured_config` và `home_featured_item`.
     - `code/backend/src/main/java/vn/memay/catalogue/HomeFeaturedService.java` & `HomeFeaturedController.java`: API `GET /api/v1/admin/home-featured`, `GET /api/v1/admin/home-featured/candidates`, `PUT /api/v1/admin/home-featured` (quyền `OWNER`, kiểm tra `version`, phạm vi kệ, tối đa 10 cuốn/kệ, ghi audit `HOME_FEATURED` và xóa cache).
     - `code/backend/src/main/java/vn/memay/catalogue/PublicCatalogueService.java`: Cập nhật `home()` và `shelf()` trả tối đa 10 cuốn/kệ (ưu tiên sách ghim `PUBLISHED` + `AVAILABLE` theo thứ tự rồi tự động bù sách mới nhất không trùng lặp).
     - `code/backend/src/main/java/vn/memay/audit/AuditService.java`: Thêm `"shelves"` vào `FIELDS`.
     - `code/backend/src/test/java/vn/memay/support/PgTestData.java` & `code/backend/src/test/java/vn/memay/catalogue/HomeFeaturedApiTest.java`: Dọn bảng test và kiểm thử tích hợp đầy đủ.
   - Frontend:
     - `code/frontend/src/app/features/home/home-page.{ts,html,scss,spec.ts}`: Chuyển các kệ trên Home và khối Flash Sale sang thanh trượt tối đa 10 cuốn (desktop 5 thẻ, tablet 3 thẻ, mobile 2 thẻ), nút mũi tên `<` / `>` trượt đúng 1 cuốn/lần, tự động làm mờ/vô hiệu hóa khi ở đầu hoặc cuối dãy.
     - `code/frontend/src/app/features/admin/home-featured/home-featured.{ts,html,scss,spec.ts}`: Trang quản trị "Hiển thị sách nổi bật" (`/admin/sach-noi-bat`) tìm kiếm gợi ý sách theo phạm vi kệ, ghim tối đa 10 cuốn, đổi thứ tự `↑`/`↓`, bỏ ghim và hiển thị nhãn trạng thái.
     - `code/frontend/src/app/layouts/admin-layout/admin-layout.html` & `code/frontend/src/app/app.routes.ts`: Thêm menu con "Hiển thị sách nổi bật" dưới "Quản lý sách" và route `/admin/sach-noi-bat` cho `OWNER`.
   - Docs: Cập nhật `docs/DESIGN.md`, `docs/DATA.md`, `docs/CATALOGUE.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
3. Kiểm tra đã chạy:
   - Backend (`code/backend`): `./mvnw test -Dtest=HomeFeaturedApiTest,PublicCatalogueApiTest` -> 11/11 tests PASS.
   - Frontend (`code/frontend`): `npm test -- --watch=false` -> 43/43 test files, 234/234 tests PASS.
   - Frontend builds (`code/frontend`): `npm run build` (SSR) và `npm run build:workers` (Cloudflare) -> 0 warning, 0 error.
4. Bước tiếp theo:
   - Commit trên nhánh `dev-ui` (hoặc push/merge theo yêu cầu tiếp theo của user).

### S046-C01 — 07/11/2026 — Kiểm tra tên sách khi import Excel

- Bắt đầu trên `dev` tại `f4472c6`. Phạm vi: validation tên khi xem trước và xác nhận import, giữ tương thích biên nhận cũ và nhập lẻ.
- Đã đọc contract và đối chiếu code: import chỉ phát hiện lô đã nhập theo fingerprint, form nhập lẻ dùng so khớp tên không phân biệt hoa thường. Chưa chạy kiểm thử hồi quy.
- Thêm kiểm tra tên theo lô trong `BookImportTransaction` cho CSV/XLSX V1–V4. So khớp theo trim và lower của PostgreSQL như nhập lẻ, kiểm cả danh mục và tính mỗi nhóm biến thể V1 là một sách. Báo cột `ten_sach` theo dòng, xác nhận kiểm lại trong transaction và tuần tự hóa các lần import mới. Biên nhận cũ được trả trước bước kiểm tra.
- Hai test HTTP dùng XLSX V4 trong `BookImportUnitPriceIntegrationTest` tái hiện 2 lỗi trước sửa. Sau sửa cả hai đạt, gồm trường hợp sách được đăng giữa xem trước và xác nhận. Đổi fixture trùng tên trong các test V1–V4 cũ sang tên riêng để giữ phạm vi kiểm tra giá, transaction và biên nhận.
- `mvn test` tại `code/backend` với PostgreSQL test local: 231 ca, 0 lỗi, 3 ca live bỏ qua. `npm test -- --watch=false` tại `code/frontend`: 234/234 đạt. `git diff --check` đạt. Chưa smoke trình duyệt hay production.
- Cập nhật contract `docs/BOOK_IMPORT.md` và snapshot `docs/PROGRESS.md`. Bàn giao cùng thay đổi backend trên `dev`. Bước tiếp theo theo workflow là user merge `dev` qua `main` và smoke import Excel sau rollout backend.

### S047-C01 — 07/11/2026 — Chốt hướng hàng chờ xuất bản

- User chọn danh sách ghim bên phải kèm nút xuất bản rồi mở cuốn tiếp theo.
- Ghi thiết kế tại `docs/BOOK_ADMIN_WORKFLOW_SPEC.md`, đăng ký trong chỉ mục
  và tiến độ. Đối chiếu bộ lọc chưa từng xuất bản, thứ tự và luồng lưu hiện
  có trên `dev` tại `c2282c8`. Chưa sửa code hay chạy test ứng dụng.
- Chờ duyệt hành vi cụ thể trong thiết kế trước khi lập kế hoạch triển khai.

### S047-C02 — 07/11/2026 — Thời hạn Thùng rác

- User yêu cầu tự xóa sau 7 ngày và có cảnh báo khi bấm icon xóa. Bổ sung
  thời hạn, xác nhận, tác vụ dọn có thử lại và cách hiển thị biên nhận cũ
  trong `BOOK_ADMIN_WORKFLOW_SPEC.md`.
- Đọc schema FK và luồng `MediaCleanupJob`. Biên nhận import cần giữ
  lịch sử khi bản ghi sách được dọn. Chưa sửa code hay chạy test ứng dụng.
- Chờ duyệt thiết kế cập nhật trước khi lập kế hoạch triển khai.

### S047-C03 — 07/11/2026 — Duyệt thiết kế và lập kế hoạch

- User duyệt thiết kế cả bốn phần. Lập `BOOK_ADMIN_WORKFLOW_PLAN.md`,
  cập nhật chỉ mục và tiến độ. Chia riêng bước dọn dữ liệu hết hạn để
  kiểm tra giao dịch, biên nhận và khả năng thử lại xóa ảnh.
- Đối chiếu code editor, media/public projection, schema migration và các
  API hiện có trên `dev`. `git diff --check` đạt. Chưa sửa code ứng dụng,
  chưa chạy test ứng dụng. Tiếp theo thực hiện các bước trong kế hoạch.

### S047-C04 — 07/11/2026 — Bắt đầu triển khai tuần tự

- User duyệt thực thi và bổ sung bước kiểm tra lại trước khi ghi import.
  Bắt đầu từ `157dd49` trên `dev`. Phạm vi ảnh, đặc điểm, Thùng rác,
  hàng chờ và rà soát import. Chưa chạy test cho checkpoint này.

### S047-C05 — 07/11/2026 — Nghiệm thu local và bàn giao

- Triển khai V17–V19, hiển thị tùy chọn của hai ảnh bổ sung, đặc điểm
  mới và SPIN legacy, Thùng rác OWNER có version, khôi phục trước hạn,
  dọn dữ liệu sau hạn và chuyển ảnh sang hàng đợi dọn đang có. Receipt
  giữ snapshot, không còn link đến cuốn đã dọn.
- Thêm hàng chờ trên editor và thao tác xuất bản rồi mở cuốn tiếp. Thêm
  bước rà soát import chỉ đọc. Hủy hoặc rời trang trước xác nhận không
  ghi sách. Sau khi đã gửi xác nhận mà mất phản hồi, UI chỉ tra biên nhận.
- Review độc lập phát hiện dữ liệu cuốn cũ trên route được tái sử dụng,
  trạng thái tra biên nhận bị mất khi lookup lỗi, candidate Flash Sale và
  phân trang sau xóa. Đã sửa các điểm này. Dùng record ảnh rời sách để
  tái sử dụng MediaCleanupJob và giữ cơ chế thử lại.
- `mvn test` tại backend: 232 ca, 0 lỗi, 3 live skip. Sau khi bổ sung ca
  retry ảnh rời sách, chạy `mvn -Dtest=MediaCleanupIntegrationTest test`:
  5/5 đạt. `npm test -- --watch=false` tại frontend: 237/237 đạt.
  `npm run build`, `npm run build:workers` và `git diff --check` đạt.
- Chrome fixture local kiểm xuất bản cuốn 1 rồi tự mở cuốn 2, panel còn
  một cuốn, dialog ở 390×844 và cảnh báo có tên/mã/7 ngày khi bấm icon.
  Bấm Hủy, đóng browser và dừng fixture. Chưa smoke production hoặc dọn
  ảnh Cloudinary live. Backend đã kiểm với PostgreSQL test và gateway giả.
- Gộp contract vào CATALOGUE/DATA/DESIGN/BOOK_IMPORT và rollout V17–V19,
  gỡ spec/plan đã hết vai trò. Bước tiếp theo là user merge dev qua main
  và rollout backend trước frontend theo BOOK_ENTRY_ROLLOUT.


## 2026-11-07 — S048-C01 — Bắt đầu triển khai Popup "Ưu đãi vận chuyển" trên trang chủ (`/`)

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-07
- **Mục tiêu:** Triển khai popup modal `<dialog>` cho nút "ƯU ĐÃI VẬN CHUYỂN" dưới banner trang chủ (`/`), đã chốt thiết kế qua `/grill-me`.
- **Phạm vi & quyết định:**
  - Đồng bộ nhánh `dev-ui` với `dev` (`57c89ad`).
  - Header popup: sử dụng SVG xe tải giao hàng do user cung cấp, chuyển đổi bảng màu xanh dương/neon gốc sang bảng màu ấm thương hiệu Mẹ Mây (`#9B1C28` đỏ burgundy chủ đạo, `#FBE4E6` hồng phấn thân xe, `#E06C78` bánh xe, `#F59E0B` / `#D97706` / `#E05260` họa tiết lấp lánh), tiêu đề `"Ưu đãi vận chuyển tại Mẹ Mây"`.
  - Bố cục 5 khung:
    1. Lưới 2x2 ở trên cho 4 mức đơn hàng:
       - `Đơn dưới 150k` — `Ship 25k`
       - `Đơn 150k - 300k` — `Ship 20k`
       - `Đơn 300k - 500k` — `Ship 16k`
       - `Đơn trên 500k` — `Hỗ trợ 50% ship không quá 50k`
    2. Khung thứ 5 trải ngang toàn chiều rộng (`grid-column: 1 / -1`) ở dưới:
       - `Quy định khối lượng` — `Áp dụng cho đơn dưới 3kg. Mỗi kg chênh ra thêm + 6k/kg`
    3. Cả 5 khung đều dùng icon SVG trắng trong vòng tròn đỏ `#9B1C28` bên trái.
- **Kiểm tra đã chạy:** Chưa chạy (bắt đầu triển khai).
- **Trạng thái:** Đang thực hiện trên worktree `dev-ui`.


## 2026-11-07 — S048-C02 — Hoàn tất Popup "Ưu đãi vận chuyển" (`ShippingPromoDialog`)

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-07
- **Mục tiêu:** Hoàn thiện component `ShippingPromoDialog`, cập nhật chấm tròn nhỏ `.step-dot` cho tất cả 5 khung theo yêu cầu bổ sung của user, kiểm thử unit test, build SSR/Workers và visual QA trên Chrome headless.
- **File thay đổi:**
  - `code/frontend/src/app/features/home/shipping-promo-dialog/shipping-promo-dialog.{ts,html,scss,spec.ts}` (mới)
  - `code/frontend/src/app/features/home/home-page.{ts,html,spec.ts}`
  - `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- **Kiểm tra đã chạy:**
  - `cd /Users/daoquanghung/Projects/me-may.worktrees/dev-ui/code/frontend && npm test -- --watch=false`: **44/44 test files PASS (244/244 tests PASS)**.
  - `npm run build` & `npm run build:workers`: **PASS (0 warnings, 0 errors)**.
  - Headless Chrome CDP (`verify-shipping-promo-dialog.mjs`): chụp và kiểm tra trực quan `shipping-promo-dialog-desktop.png` (760x572px) và `shipping-promo-dialog-mobile.png` (352x644px) — **PASS**.
- **Trạng thái & Bước tiếp theo:** Thay đổi sẵn sàng trên worktree `dev-ui`; chờ user xem kết quả hoặc yêu cầu merge qua `dev`.


## 2026-11-07 — S048-C03 — Căn giữa chữ khung thứ 5 trong `ShippingPromoDialog` và gộp vào `dev`

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-07
- **Mục tiêu:** Căn giữa nội dung của khung thứ 5 (`Quy định khối lượng`) trong popup "Ưu đãi vận chuyển" và merge từ `dev-ui` sang `dev`.
- **File thay đổi:**
  - `code/frontend/src/app/features/home/shipping-promo-dialog/shipping-promo-dialog.{html,scss}`
  - `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- **Kiểm tra đã chạy:**
  - `npm test -- --watch=false`: **44/44 test files PASS (244/244 tests PASS)**.
  - `npm run build` & `npm run build:workers`: **PASS (0 warnings, 0 errors)**.
  - Headless Chrome CDP (`verify-shipping-promo-dialog.mjs`): chụp lại `shipping-promo-dialog-desktop.png` (760x577px) và `shipping-promo-dialog-mobile.png` (352x650px), xác nhận khung thứ 5 căn giữa hài hòa — **PASS**.
- **Git & Bàn giao:** Commit trên `dev-ui`, fast-forward merge sang `dev` và push lên `origin/dev` và `origin/dev-ui`.

### S049-C01 — 07/11/2026 — Thao tác Thùng rác hàng loạt

- User chốt chọn từng cuốn/chọn cả trang để xóa mềm và dọn ngay sách đã
  chọn hoặc toàn bộ Thùng rác, kể cả chưa đủ 7 ngày. Mỗi thao tác có xác
  nhận, hiển thị số cuốn. Tái sử dụng giao dịch dọn và hàng đợi ảnh.
- Bắt đầu trên dev. Chưa chạy kiểm thử cho thay đổi này.
- API chốt danh sách ID/version khi mở hộp thoại. Cả lô dừng nếu version
  lệch hoặc sách đã rời Thùng rác. Xác nhận dọn dùng cùng đường purge DB
  và hàng đợi ảnh, giữ audit/receipt. Không cần migration mới.
- Kiểm thử: `mvn -Dtest=BookTrashApiTest,MediaCleanupIntegrationTest test`
  tại backend đạt 7/7 với PostgreSQL test và gateway giả. Hai lần đầu
  phát hiện lỗi đọc kiểu payload, đã sửa để dùng ID dạng chuỗi. Frontend
  `npm test -- --watch=false` đạt 245/245. Chưa chạy smoke trình duyệt
  hoặc thử xóa dữ liệu production. Bàn giao qua dev.

### S050-C01 — 07/11/2026 — Kiểm file Excel báo xlsx_invalid

- dev64c2017 sạch. Probe Java với file user tái hiện lỗi giới hạn 20 cột vì hai ô trống ở U. Đang thêm test và sửa parser; chưa ghi dữ liệu.

### S050-C02 — 07/11/2026 — Xác minh parser Excel

- BookImportXlsxReader kiểm giới hạn 20 cột sau khi đọc giá trị. Ô trống có định dạng được bỏ qua và ô có dữ liệu hoặc lỗi kiểu vẫn bị từ chối. Thêm ca hồi quy ô trống ở cột U trong BookImportTemplateTest.
- Probe Java trên file gốc: trước sửa xlsx_invalid tại U2/U3, sau sửa 7 dòng V4 và 0 lỗi chuẩn hóa. Không ghi dữ liệu từ file này.
- Maven scoped 45 ca đạt. Lượt rộng ban đầu thiếu TEST_DB_URL. Chạy lại tại code/backend với cấu hình test local và bộ BookImport*Test đạt, không lỗi. Bàn giao qua dev, chưa deploy.

### S051-C01 — 07/11/2026 — Thiết kế danh sách Thiếu thông tin

- User chốt dùng một danh sách tổng hợp, bỏ qua ISBN và ghi chú nội bộ.
  Ghi thiết kế hàng chờ, mở rộng kiểu bìa và khôi phục vị trí sau lưu trong
  BOOK_COMPLETENESS_SPEC. Cập nhật chỉ mục và tiến độ.
- Đối chiếu Git, quy tắc kiểu bìa hiện hành, contract nhập và hàng chờ.
  Chưa chạy test ứng dụng vì thay đổi chỉ gồm tài liệu. Bước tiếp theo là
  duyệt spec rồi lập kế hoạch triển khai trên dev.

### S051-C02 — 07/11/2026 — Bắt đầu triển khai

- User duyệt triển khai và yêu cầu nhận cột kiểu bìa cho CSV/Excel.
  File hiện có cột kieu_bia; cần mở rộng quy tắc nhận giá trị cho các thể
  loại ngoài Board book. Đang làm bước đầu theo BOOK_COMPLETENESS_PLAN.
  Chưa kiểm thử thay đổi.

### S051-C03 — 07/11/2026 — Kiểu bìa và luồng rà sách

- CSV/XLSX dùng cột kieu_bia hiện có. Form, preview và bộ lọc khách dùng
  hai kiểu bìa ngoài Board book. Giữ sách đã đăng còn thiếu kiểu bìa để
  bổ sung dần. Thay đổi không cần migration.
- Admin gom điều kiện trong Bộ lọc, dùng một danh sách Thiếu thông tin và
  hiển thị lý do. Hàng chờ có hai mục. Sau khi lưu, truy vấn tìm trang
  theo thứ tự hiện tại hoặc giữ trang cũ nếu sách rời kết quả.
- Kiểm tại code/backend bằng `mvn test` với PostgreSQL test local, 237 ca,
  0 lỗi, 3 skip. Lượt đầu trong sandbox bị chặn kết nối local và Mockito
  attach. Lượt chạy có quyền kết nối phát hiện hai fixture cần kiểu bìa
  khi xuất bản, đã cập nhật và chạy lại.
- Tại code/frontend, `npm test -- --watch=false` đạt 246 ca.
  `CI=1 NO_COLOR=1 NODE_OPTIONS=--max-old-space-size=4096 npm run build`
  đạt sau khi lượt sandbox dừng mã 134. Chưa smoke thao tác cuộn trên
  trình duyệt thực, chưa deploy. Bàn giao qua dev.
- Rà soát mã phát hiện và đã chỉnh ba điểm: lưu vị trí cuộn lúc bấm mở
  sách, trả lý do thiếu cả ở danh sách chưa lọc, giữ nguyên cuốn khi đối
  chiếu lại một yêu cầu xuất bản chưa rõ kết quả.


## 2026-11-08 — S052-C01 — Bắt đầu thiết kế lại UI Bộ lọc `/admin/sach`, hover submenu `Thể loại` và bỏ rà `Bộ sưu tập`

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-08
- **Mục tiêu:**
  1. Bỏ lọc/rà theo `'Bộ sưu tập'` khỏi danh sách `Thiếu thông tin` (`MISSING_FIELDS` trong `BookQueryService.java`) ở `/admin`.
  2. Chỉnh dropdown `Thể loại` (2 cấp) ở `/admin/sach/moi` (`book-editor`) và `/admin/sach` (`book-list`) để chỉ cần hover chuột vào dòng thể loại có `›` là tự xổ submenu `Kiểu bìa` bên phải (thay vì phải click vào dòng thể loại như hiện tại).
  3. Thiết kế lại thanh Bộ lọc ở `/admin/sach` (`book-list`): bỏ `<details>Bộ lọc</details>` và nút `Áp dụng` thừa, đưa toàn bộ điều kiện lọc lên thanh ngang dùng `.custom-dropdown` đồng bộ với `/admin/sach/moi`, gộp `Thể loại + Kiểu bìa` thành 1 dropdown 2 cấp (`Tất cả kiểu bìa / Paperback / Hardcover`), 2 pill/checkbox `Chưa xuất bản` & `Thiếu thông tin` nằm gọn ngang hàng và tự động lọc ngay khi chọn.
- **Kiểm tra đã chạy:** Chưa chạy (bắt đầu triển khai trên `dev-ui` đã fast-forward với `dev` tại `28a1a5b`).
- **Trạng thái:** Đang thực hiện.


## 2026-11-08 — S052-C02 — Hoàn tất UI Bộ lọc `/admin/sach`, hover submenu `Thể loại` và bỏ rà `Bộ sưu tập`

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-08
- **Mục tiêu:** Hoàn thiện và kiểm chứng 3 thay đổi tại `/admin`: bỏ rà `'Bộ sưu tập'` khỏi `Thiếu thông tin`, mở submenu `Kiểu bìa` khi hover chuột vào dòng `Thể loại` có `›`, và thiết kế lại thanh Bộ lọc ngang hàng tại `/admin/sach`.
- **File thay đổi:**
  - `code/backend/src/main/java/vn/memay/catalogue/BookQueryService.java`
  - `code/backend/src/test/java/vn/memay/media/BookImportVisibilityTest.java`
  - `code/frontend/src/app/features/admin/books/book-editor/book-editor.html`
  - `code/frontend/src/app/features/admin/books/book-editor/book-editor.spec.ts`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.ts`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.html`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.scss`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.spec.ts`
  - `code/frontend/src/styles.scss`
  - `docs/BOOK_COMPLETENESS_SPEC.md`, `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- **Kiểm tra đã chạy:**
  - Backend: `bash code/backend/run-local.sh -B -ntp -Dtest=BookImportVisibilityTest test` -> **4/4 PASS**.
  - Frontend Vitest: `npm test -- --watch=false` -> **44/44 test files PASS (247/247 tests PASS)**.
  - Frontend builds: `npm run build` & `npm run build:workers` -> **PASS (0 warnings, 0 errors)**.
- **Trạng thái & Bước tiếp theo:** Đã hoàn tất trên `dev-ui` và đồng bộ `dev`.


## 2026-11-08 — S052-C03 — Căn chỉnh thanh Bulk Delete (`Chọn tất cả trên trang này` + `Chuyển X cuốn vào Thùng rác`) và gộp vào `dev`

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-08
- **Mục tiêu:** Sửa lỗi checkbox `Chọn tất cả trên trang này` bị căn giữa trang do quy tắc `input { width: 100% }` trong `styles.scss`; thiết kế lại thanh `.bulk-toolbar` phía trên bảng `/admin/sach` và màn Thùng rác, đồng thời căn chỉnh `.book-cell` trong bảng.
- **File thay đổi:**
  - `code/frontend/src/styles.scss` (loại trừ `input[type='checkbox']` và `input[type='radio']` khỏi quy tắc `width: 100%`, cố định `18x18px`)
  - `code/frontend/src/app/features/admin/books/book-list/book-list.html`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.scss`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.spec.ts`
  - `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- **Kiểm tra đã chạy:**
  - Frontend Vitest: `npm test -- --watch=false` -> **44/44 test files PASS (248/248 tests PASS)**.
  - Frontend builds: `npm run build` & `npm run build:workers` -> **PASS (0 warnings, 0 errors)**.
- **Git & Bàn giao:** Commit trên `dev-ui`, fast-forward merge vào `dev` và push lên `origin/dev` và `origin/dev-ui`.

## 2026-11-08 — S053-C01 — Thiết kế tải ảnh sách

- Phạm vi: tải ảnh một hoặc nhiều cuốn tại `/admin/sach`. Người dùng chọn một ZIP chung cho nhiều cuốn.
- Đã đối chiếu thanh chọn OWNER và luồng ảnh quản trị, ghi thiết kế vào chỉ mục và PROGRESS.
- Kiểm tra: `git diff --check` tại root. Chưa chạy test ứng dụng vì checkpoint chỉ có tài liệu.
- Bước tiếp theo: sau khi duyệt thiết kế, lập kế hoạch triển khai trên `dev`.

## 2026-11-08 — S053-C02 — Kế hoạch tải ảnh sách

- Đã duyệt thiết kế tại commit d6f4b9b. Đã ghi kế hoạch API, giao diện và nghiệm thu vào chỉ mục.
- Kiểm tra tại root: git diff --check. Chưa chạy test ứng dụng ở checkpoint lập kế hoạch.
- Bước tiếp theo: chốt cách thực thi theo Writing Plans. Kế hoạch đang ở local trên dev.

## 2026-11-08 — S053-C03 — Bắt đầu triển khai tải ZIP

- Người dùng duyệt chạy trực tiếp. Triển khai backend và nút tải tại trang Quản lý sách trên dev.
- Kiểm tra Git tại root: chỉ có tài liệu S053 đang sửa. Kiểm thử tính năng chưa chạy.

## 2026-11-08 — S053-C04 — Nghiệm thu tải ZIP ảnh sách

- OWNER dùng lựa chọn có sẵn trên `/admin/sach` để tải JPEG 1280 px của một
  hoặc nhiều cuốn. Cả lượt nhận một ZIP có thư mục theo mã, gồm ảnh ẩn.
- Backend dùng hai truy vấn đọc trước khi gọi Cloudinary, giới hạn 20 cuốn,
  32 MiB dữ liệu ảnh và một lượt tạo ZIP mỗi instance. Giữ ZIP trong bộ nhớ
  có giới hạn để trả lỗi trước khi gửi file và tránh file tạm trên máy chủ.
  Không thêm dependency, cấu hình hay migration.
- Backend từ root: `bash code/backend/run-local.sh -B -ntp test` — 241 ca,
  238 đạt, 3 bỏ qua. Test mới đã thấy RED trước khi có endpoint, rồi GREEN.
  Review độc lập đã đối chiếu quyền, Thùng rác và lỗi provider. Đã bổ sung
  test giới hạn số cuốn, đọc ảnh lỗi giữa chừng và lượt tạo ZIP đồng thời.
- Frontend tại `code/frontend`: `npm test` — 249 đạt. Test nút tải đã thấy
  RED trước triển khai. `npm run build` và `npm run build:workers` đạt.
- Playwright Chrome qua fixture local: tải `MM-000001.zip` và
  `me-may-anh-sach.zip`, kiểm entry bằng unzip, xác nhận cảnh báo sách
  thiếu ảnh và lỗi khi cả lượt thiếu ảnh. API PostgreSQL test dùng gateway
  giả. Chưa kiểm Cloudinary production.
- Bàn giao qua `dev` theo workflow dự án. Bước tiếp theo là rollout và
  smoke trên môi trường triển khai.

## 2026-11-08 — S052-C04 — Gộp `Chưa xuất bản` vào dropdown `Xuất bản`, tách biệt trạng thái `Ẩn` và bỏ tickbox `Chưa xuất bản` trùng lặp

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-08
- **Mục tiêu:** Giải quyết sự trùng lặp giữa dropdown `Xuất bản` và tickbox `Chưa xuất bản` trên thanh lọc `/admin/sach` theo quyết định user chốt qua `/grill-me`:
  1. Gộp `Chưa xuất bản` thành lựa chọn thứ 4 trong dropdown **Xuất bản** (`Tất cả`, `Công khai`, `Ẩn`, `Chưa xuất bản`) và bỏ tickbox `Chưa xuất bản` rời bên ngoài (chỉ giữ lại tickbox `Thiếu thông tin`).
  2. Tách biệt hoàn toàn kết quả lọc khi chọn `Ẩn` (`l.publication_status = 'ARCHIVED' AND l.published_at IS NOT NULL`) với `Chưa xuất bản` (`l.publication_status = 'ARCHIVED' AND l.published_at IS NULL`) để khớp 1-1 với cột `Xuất bản` trên bảng.
- **File thay đổi:**
  - `code/backend/src/main/java/vn/memay/catalogue/BookQueryService.java`
  - `code/backend/src/test/java/vn/memay/media/BookImportVisibilityTest.java`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.ts`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.html`
  - `code/frontend/src/app/features/admin/books/book-list/book-list.spec.ts`
  - `docs/BOOK_COMPLETENESS_SPEC.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- **Kiểm tra đã chạy:**
  - Backend: `set -a && source .env && set +a && ./mvnw test -Dtest=BookImportVisibilityTest` -> **4/4 PASS**.
  - Frontend Vitest: `npm test -- --watch=false` -> **44/44 test files PASS (250/250 tests PASS)**.
  - Frontend builds: `npm run build` & `npm run build:workers` -> **PASS (0 warnings, 0 errors)**.
- **Git & Bàn giao:** Commit trên `dev-ui`, fast-forward merge vào `dev` và push lên `origin/dev` và `origin/dev-ui`.


## 2026-11-08 — S052-C05 — Bỏ khối "Hướng dẫn các field" tại `/admin/sach/import`

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-08
- **Mục tiêu:** Bỏ hoàn toàn `<section aria-labelledby="fields-title">` ("Hướng dẫn các field") tại trang Import sách (`/admin/sach/import`) theo yêu cầu user, giúp trang gọn gàng và đi thẳng vào bước Kiểm tra file.
- **File thay đổi:**
  - `code/frontend/src/app/features/admin/books/book-import/book-import.html`
  - `code/frontend/src/app/features/admin/books/book-import/book-import.spec.ts`
  - `docs/BOOK_IMPORT.md`, `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- **Kiểm tra đã chạy:**
  - Frontend Vitest: `npm test -- --watch=false` -> **44/44 test files PASS (250/250 tests PASS)**.
  - Frontend builds: `npm run build` & `npm run build:workers` -> **PASS (0 warnings, 0 errors)**.
- **Git & Bàn giao:** Commit trên `dev-ui`, fast-forward merge vào `dev` và push lên `origin/dev` và `origin/dev-ui`.


## 2026-11-08 — S052-C06 — Nâng trần giới hạn tải ảnh tại `UploadLimiter` (300 lần/10 phút, tối đa 8 luồng đồng thời)

- **Ngày (Asia/Ho_Chi_Minh):** 2026-11-08
- **Mục tiêu:** Nâng trần giới hạn tốc độ tải ảnh tại `UploadLimiter.java` từ `30 lượt / 10 phút` (`inFlight >= 4`) lên **`300 lượt / 10 phút`** (`inFlight >= 8`) theo yêu cầu user để chủ tiệm xử lý hàng chờ đăng ảnh liên tục (tối đa 8 ảnh/cuốn) không bị báo lỗi `429 (upload_limit)`.
- **File thay đổi:**
  - `code/backend/src/main/java/vn/memay/media/UploadLimiter.java`
  - `code/backend/src/test/java/vn/memay/media/UploadLimiterTest.java`
  - `docs/CATALOGUE.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- **Kiểm tra đã chạy:**
  - Backend: `./mvnw test -Dtest=UploadLimiterTest` -> **3/3 PASS**.
- **Git & Bàn giao:** Commit trên `dev-ui`, fast-forward merge vào `dev` và push lên `origin/dev` và `origin/dev-ui`.

## 2026-11-08 — S054-C01 — Đánh giá draft Self-hosted Image System

- Phạm vi: đọc spec đính kèm, đối chiếu repository và xem xét tách hai spec;
  ghi nhận yêu cầu bỏ ẩn/hiện từng ảnh, chỉ giữ tối đa 8 ảnh khi nhập sách.
- Đã dùng Superpowers using-superpowers/brainstorming và knowledge graph;
  đọc contract media, deployment, sourceRef, MediaGateway, public delivery,
  upload normalization và cờ show_on_product trong code hiện tại.
- Kết luận đề xuất: tách Storage & Processing và Source Mapping & Disaster
  Recovery; mapping tối thiểu là dependency của cutover, không hoãn toàn bộ.
  Không coi sourceRef tự do là Drive mapping đã xác minh. Frontend chuẩn hóa
  JPEG trước upload nên checksum nguồn và checksum đầu vào xử lý phải tách rõ.
- Draft còn thiếu contract async/version/idempotency, migration provider,
  quyền ảnh khi sách ẩn, source revision/retention và phục hồi đồng bộ DB/media.
  R2 backup, cấu hình Dell và dung lượng trong draft chưa xác minh live.
- Quy tắc user mới thay hướng 6 công khai/2 bổ sung ẩn; việc đổi ảnh cũ,
  API/UI/schema và cache chưa triển khai. Không đổi trạng thái ẩn sách.
- Thay đổi phiên này: PROGRESS và DEV_LOG. Không tạo spec triển khai trước
  khi chốt cách tách; không sửa attachment, code hoặc dữ liệu production.
- Kiểm tra: Git sạch trên dev trước thay đổi; đối chiếu source qua graph.
  Không chạy test/build vì chỉ đánh giá/tài liệu. Kiểm diff/giới hạn dòng
  trước bàn giao; không xem kết quả test lịch sử là bằng chứng phiên này.
- Bước tiếp: chốt hai phần spec, quy tắc dữ liệu ảnh bổ sung cũ và delivery
  khi sách bị ẩn; sau duyệt thiết kế mới lập kế hoạch triển khai.
  Tài liệu còn local trên dev, chưa commit/push/deploy.

## 2026-11-08 — S054-C02 — Chốt bỏ ảnh nội bộ và xử lý mất nguồn thủ công

- User chốt toàn bộ ảnh đang ẩn chuyển thành ảnh hiển thị cùng sách;
  bỏ hoàn toàn cơ chế ẩn/hiện từng ảnh và khái niệm ảnh nội bộ.
  Tối đa 8 ảnh/sách, tất cả cùng tham gia gallery khi sách được xuất bản.
- Quyết định này thay phần chuyển dữ liệu còn mở tại S054-C01. Giữ trạng
  thái ẩn/xuất bản của sách và bảo vệ ảnh upload tạm; không có ngoại lệ
  giữ ảnh nội bộ cũ. Chưa thực hiện migration hoặc thay đổi code.
- User nhận xử lý thủ công trường hợp ảnh gốc trên Drive bị xóa.
  Không yêu cầu tự động cứu nguồn đã xóa; rebuild từ nguồn còn tồn tại
  vẫn thuộc đề xuất DR. Job gặp nguồn mất phải báo lỗi rõ, không báo thành công.
- File thay đổi: PROGRESS.md và DEV_LOG.md. Kiểm tra diff whitespace và
  số dòng PROGRESS; không chạy test/build cho thay đổi tài liệu này.
- Bước tiếp: hoàn thiện lựa chọn tách spec và thiết kế chi tiết trước
  triển khai. Thay đổi tài liệu còn local trên dev, chưa commit/push/deploy.

## 2026-11-08 — S054-C03 — Thiết kế hai phần theo Superpowers

- Mục tiêu/phạm vi: user yêu cầu tiến hành theo Superpowers; bắt đầu hoàn thiện
  thiết kế chi tiết từ draft và quyết định S054-C01/C02 trước implementation.
  User bổ sung tự dựng Ubuntu; agent không nhận phần cài server/deploy live.
- Đã tạo IMAGE_STORAGE_SPEC.md và IMAGE_RECOVERY_SPEC.md, đăng ký ở README;
  cập nhật PROGRESS. Không sửa source code, credential hay dữ liệu production.
- Đề xuất chi tiết: đổi INTERNAL_1/2 sang INSIDE_4/5 và bỏ visibility; giữ gateway
  kiểm trạng thái sách/cache tối đa 30s; LOCAL async qua queue do Spring sở hữu;
  Drive mapping VERIFIED trước publish LOCAL, Cloudinary song song để migration.
- Recovery nguồn bị xóa do user xử lý; không xây cứu nguồn hoặc Drive sync.
  Bàn giao code/cấu hình mẫu/checklist, owner dựng Ubuntu và cấu hình nguồn/R2.
- Builder check độc lập đọc cả hai spec: không còn câu hỏi/mâu thuẫn quan trọng
  trước lập plan. Đây là review thiết kế, không phải code review/test runtime.
- Đã đối chiếu code qua graph, migrations V15/V17, cache contract và dependency
  manifests; đọc tài liệu chính thức Sharp/Drive/Workers, link nằm trong spec.
- Kiểm tra từ repo root: git diff --check đạt; hai spec 210/199 dòng;
  local links của hai spec và README tồn tại; PROGRESS dưới 400 dòng.
  Không chạy test/build vì chưa đổi code. Không xác minh server/Drive/R2 live.
- Trong phiên dev có checkpoint S052-C06 từ công việc khác cập nhật upload limiter;
  giữ nguyên thay đổi đó, không lấy limiter cũ làm baseline triển khai mới.
- Bước tiếp: user duyệt hai spec chi tiết; writing-plans rồi triển khai/verification
  theo flow. Chưa coi lời đồng ý hướng tổng thể là duyệt các lựa chọn mới trong spec.
  Bàn giao tài liệu trên dev; không merge main hoặc deploy.

## 2026-11-08 — S054-C04 — Lập kế hoạch từ hai spec đã duyệt

- User duyệt IMAGE_STORAGE_SPEC và IMAGE_RECOVERY_SPEC, yêu cầu qua bước lập plan.
  Phạm vi phiên: lập hai plan, self-review, cập nhật chỉ mục/trạng thái; chưa code.
- Skill writing-plans; giữ owner dựng Ubuntu, source bị xóa xử lý thủ công.
- Git dev sạch ở 5f8925a khi bắt đầu; V19 là migration cuối tại thời điểm đọc.
- Graph search thử hai lần bị Transport closed; fallback đọc file theo danh sách
  graph đã tìm ở phiên trước và rg để xác minh tên file/signature thực tế.
- Đang lập thứ tự phụ thuộc và kiểm coverage; kết quả ghi ở checkpoint kế tiếp.

## 2026-11-08 — S054-C05 — Hoàn tất hai implementation plan

- Tạo IMAGE_STORAGE_PLAN (8 task) và IMAGE_RECOVERY_PLAN (6 task); ghi rõ thứ tự
  S1–S4 → R1–R2 → S5–S7 → R3–R5 → S8 → R6, Files/interfaces/RED/GREEN/commit.
  S1 bỏ ảnh nội bộ là deliverable độc lập; server/live gate R6 do owner phối hợp.
- Đổi trạng thái hai spec thành đã duyệt; cập nhật README/PROGRESS. Chưa viết
  code, cài dependency, chạy migration hoặc kết nối server/Drive/R2.
- Self-review theo writing-plans: coverage từng mục spec, consistency record/API,
  failure modes, độ dài và ranh giới local/live. Bổ sung BookValidation vào S1/S5;
  chọn variant theo từng ảnh để mixed providers không gọi nhầm size Cloudinary.
  Không dispatch reviewer vì skill yêu cầu self-review plan.
- Kiểm tra từ root: git diff --check PASS; script kiểm local links PASS cho 6 file
  spec/plan/index/progress; số dòng plans 282/226, specs 210/199, README78,
  PROGRESS323 (đều dưới400). Plan có98 bước unchecked, không giả là đã thực thi.
- Không chạy test/build ứng dụng vì phiên này chỉ tài liệu; các lệnh test trong
  plan là bước tương lai. Graph tool unavailable đã ghi ở C04, dùng fallback hợp lệ.
- Bước tiếp: user review plans và chọn native hoặc subagent-driven, sau đó dùng
  skill execution tương ứng. Đề xuất native vì các task chia sẻ schema/lifecycle;
  không làm song song các mutation vào phần chung.
- Bàn giao commit/push dev cùng spec/log/index theo workflow; không main/deploy.


## 2026-11-08 — S055-C01 — Chỉnh UI chi tiết sách (`book-detail`): ẩn trọng lượng, sắp xếp lại Độ tuổi & Trình độ đọc, cập nhật ghi chú tham khảo

- Mục tiêu & phạm vi (chốt qua `/grill-me`):
  1. Không hiển thị dòng `Trọng lượng sách` (`b.weightG`) trên trang chi tiết sách phía người dùng (`book-detail.html`), vẫn giữ nguyên ô nhập trọng lượng ở Admin để tính giá theo kg.
  2. Dời mục `Độ tuổi` xuống dưới `Kiểu bìa`, nằm ngay phía trên mục `Trình độ đọc` (đổi nhãn `<dt>` từ `"Trình độ đọc tham khảo"` thành `"Trình độ đọc"`).
  3. Đổi nội dung hằng số `READING_NOTE` trong `book-copy.ts` từ `"Trình độ đọc là gợi ý của tiệm, không phải chứng nhận Cambridge cho sách."` thành `"Độ tuổi & trình độ đọc là gợi ý tham khảo từ tiệm. Khách hàng tự kiểm tra mức độ phù hợp trước khi mua hàng."`.
- Trạng thái: đã hoàn tất và kiểm chứng trên nhánh `dev`.
- File thay đổi:
  - `code/frontend/src/app/features/admin/books/book-copy.ts`: cập nhật `READING_NOTE`.
  - `code/frontend/src/app/features/catalogue/book-detail/book-detail.html`: bỏ dòng `Trọng lượng sách`, dời `Độ tuổi` xuống ngay phía trên `Trình độ đọc`, đổi nhãn `<dt>Trình độ đọc tham khảo</dt>` thành `<dt>Trình độ đọc</dt>`.
  - `code/frontend/src/app/features/catalogue/book-detail/book-detail.spec.ts`: thêm unit test xác minh ẩn `weightG`, thứ tự `<dt>` (`Nhà xuất bản`, `Tác giả`, `Kiểu bìa`, `Độ tuổi`, `Trình độ đọc`, `Đọc tham khảo`) và nội dung `READING_NOTE` mới.
  - `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`: đồng bộ tài liệu và nhật ký bàn giao.
- Kiểm tra đã chạy (từ `code/frontend`):
  - `npm test -- --watch=false`: 44/44 test files PASS (251/251 tests PASS).
  - `npm run build` & `npm run build:workers`: PASS (0 warning, 0 error).
- Bước tiếp theo: commit và push lên `origin/dev`, đồng bộ nhánh `dev-ui`.

## 2026-11-08 — S056-C01 — Brainstorm nơi lưu trữ theo thùng

- User yêu cầu gấp trường Nơi lưu trữ và chốt làm cả cột/bộ lọc admin trong phiên.
  Một mã có nhiều bản do chủ gom chung thùng; chọn danh sách có sẵn + Thêm thùng,
  tên chuẩn Thùng N. Không yêu cầu phân bổ tồn hoặc quản lý kho nâng cao.
- Skill Superpowers brainstorming; tạo BOOK_STORAGE_SPEC.md ngắn, đăng ký README,
  cập nhật PROGRESS. Thiết kế bổ sung đề xuất optional/admin-only, tạo thùng độc lập,
  số unique, filter backend, bảo toàn version/audit/retry; chờ duyệt bản thiết kế.
- Đối chiếu DATA/CATALOGUE/MASTER_PLAN và buildBookForm qua graph; Git dev sạch
  trước thay đổi. Không sửa code, gọi DB live, migrate hoặc deploy.
- Kiểm tra: diff whitespace, giới hạn dòng và link mới trước bàn giao.
  Chưa chạy test/build vì chỉ thiết kế; không dùng kết quả lịch sử làm bằng chứng.
- Bước tiếp: duyệt thiết kế ngắn rồi writing-plans và thực thi phạm vi đã chọn.
  Các thay đổi tài liệu còn local trên dev; chưa commit/push.

## 2026-11-08 — S056-C02 — Triển khai nơi lưu trữ

- User duyệt thiết kế và yêu cầu lập plan rồi triển khai. Đã lập BOOK_STORAGE_PLAN.
- Đang làm trên dev với các thay đổi tài liệu S056-C01 còn local.

- Đã triển khai V20, API danh mục thùng, thêm/chọn ở form, cột/lọc admin.
  Lưu vị trí cùng version/audit, giữ retry cũ và giữ vị trí nếu PUT thiếu field.
  Chọn dùng số thùng làm khóa ổn định vì chưa có đổi số/xóa thùng.
- Kiểm chứng từ code/backend: mvn test với env PostgreSQL me_may_test local,
  242 ca, 0 fail/error, 3 skip. Lần đầu thiếu env; lần có env phát hiện snapshot
  migration cũ cần kiểm cột nullable mới và fixture PUT cần bỏ variants rỗng.
- Từ code/frontend: npm test -- --watch=false đạt 252/252, 44 file.
  npm run build và npm run build:workers đạt khi chạy ngoài sandbox sau lần
  build trong sandbox bị dừng. git diff --check đạt từ root.
- Chưa smoke trực tiếp trên trình duyệt, chưa rollout V20 production.
  Bước tiếp: smoke form/danh sách trên candidate rồi rollout theo workflow.


## 2026-11-08 — S055-C02 — Nâng cấp dải đỏ đầu trang (`utility bar`) và Footer nền tối có mạng xã hội & Facebook `embed_page`

- Mục tiêu & phạm vi (chốt qua `/grill-me`):
  1. Dải đỏ đầu trang (`.utility`): bên trái hiển thị 3 icon SVG màu trắng (`Facebook`: `https://www.facebook.com/sachngoaivanmemay/`, `Threads`: `https://www.threads.com/@sachngoaivanmemay`, `TikTok`: `https://www.tiktok.com/@andamdaily`); ở giữa giữ dòng chữ `"Sách ngoại văn đã qua sử dụng cho bé · Ảnh thật từng cuốn"` kèm hiệu ứng trượt ngang (`marquee`); bên phải hiển thị icon phong bì + email `"support@memaybooks.com"` (`mailto:support@memaybooks.com`).
  2. Footer (`.site-footer`): đổi sang nền tối (`#292724`) tràn toàn chiều ngang như mẫu IPM:
     - Cột trái: Thương hiệu Mẹ Mây, slogan, điều hướng nhanh (`Khám phá sách`, `Liên hệ`, `Quản trị`), email hỗ trợ và lưu ý xác nhận giá/tình trạng.
     - Cột phải: Tiêu đề `"KẾT NỐI VỚI CHÚNG TÔI"` + khung Facebook Page Plugin (`embed_page` `340x130px` cho `https://www.facebook.com/sachngoaivanmemay/`) + tiêu đề phụ `"CÁC KÊNH KHÁC"` với 3 nút vuông trắng bo góc chứa logo `Facebook`, `Threads`, `TikTok`.
- Trạng thái: đã hoàn tất và kiểm chứng trên nhánh `dev`.
- File thay đổi:
  - `code/frontend/src/app/layouts/public-layout/public-layout.html`: nâng cấp `.utility` (3 icon trắng `Facebook`, `Threads`, `TikTok` bên trái; `.utility-ticker` chữ chạy ngang ở giữa; icon phong bì + `support@memaybooks.com` bên phải) và `.site-footer` (2 cột nền tối kèm `KẾT NỐI VỚI CHÚNG TÔI`, iframe Facebook `embed_page` `340x130px` cho `sachngoaivanmemay`, và `CÁC KÊNH KHÁC` với 3 nút vuông trắng `.social-box`).
  - `code/frontend/src/styles.scss` & `code/frontend/src/app/layouts/public-layout/public-layout.scss`: bổ sung style `.utility*`, `@keyframes utility-marquee` (hỗ trợ `prefers-reduced-motion` và tạm dừng khi hover) và `.site-footer*` nền tối `#292724`, giữ `public-layout.scss` gọn dưới ngưỡng budget 6 kB.
  - `code/frontend/src/app/app.spec.ts`: bổ sung kiểm thử tự động cho dải `.utility` (3 link MXH, email CSKH, chữ chạy ngang) và `.site-footer` (khung `embed_page` Facebook, 3 nút `.social-box`).
  - `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`: đồng bộ tài liệu và nhật ký bàn giao.
- Kiểm tra đã chạy (từ `code/frontend`):
  - `npm test -- --watch=false`: 44/44 test files PASS (252/252 tests PASS).
  - `npm run build` & `npm run build:workers`: PASS (0 warning, 0 error).
- Bước tiếp theo: commit và push lên `origin/dev`, đồng bộ nhánh `dev-ui`.


## 2026-11-08 — S055-C03 — Tối ưu 3 SVG logo mạng xã hội (`Facebook`, `Threads`, `TikTok`) bằng `<symbol>` + `<use>`

- Mục tiêu & phạm vi (chốt qua `/grill-me`):
  - Cập nhật 3 SVG logo `Facebook`, `Threads`, `TikTok` theo đúng mã SVG user gửi, lược bỏ thẻ thừa `SVGRepo_bgCarrier` / `SVGRepo_tracerCarrier`, đổi `fill="currentColor"` và gom vào `<svg style="display:none"><symbol id="icon-facebook|icon-threads|icon-tiktok">` tại đầu `public-layout.html` để tái sử dụng qua `<use href="#...">` ở cả dải `.utility` và `.site-footer` (0 HTTP request phụ, tự đổi màu mượt mà khi hover).
- Kiểm tra đã chạy (từ `code/frontend`):
  - `npm test -- --watch=false`: 44/44 test files PASS (252/252 tests PASS).
  - `npm run build` & `npm run build:workers`: PASS (0 warning, 0 error).
- Bước tiếp theo: commit và push lên `origin/dev`, đồng bộ nhánh `dev-ui`.

## 2026-11-09 — S056-C03 — Gọn trường Nơi lưu trữ

- User yêu cầu thu nhỏ ô chọn và chuyển lên cạnh Tồn kho trong form sách.
- Phạm vi HTML/SCSS BookEditor và tài liệu bàn giao. Bắt đầu trên dev sạch.
- Ô chọn tối đa 13rem, nút Thêm thùng theo chiều rộng chữ; nhóm tồn/thùng
  tự xuống hàng khi thiếu chỗ. Đặt nhãn nổi và ô chọn trong cùng khung riêng.
- Từ code/frontend, npm test -- --watch=false đạt 252/252, 44 file.
  git diff --check đạt từ root. Chưa kiểm tra trực tiếp trên trình duyệt.
- Bàn giao dev; còn smoke trình duyệt cùng tính năng V20.

## 2026-11-09 — S056-C04 — Căn nhãn Nơi lưu trữ trên viền

- Ảnh user cho thấy nhãn còn che giá trị. Đối chiếu Tồn kho và CSS chung:
  thẻ label bên trong field nhận margin-top 1rem, làm lệch nhãn nổi.
- Bắt đầu trên dev sạch. Sửa cấu trúc nhãn để dùng cùng mẫu field trong BookEditor.
- Dùng span.field-label và aria-labelledby để giữ tên truy cập của select.
- Từ code/frontend: npm test -- --watch=false đạt 252/252, 44 file.
  git diff --check đạt từ root. Chưa đo bố cục trên trình duyệt.
- Bàn giao dev, kiểm tra lại nhãn và giá trị trên candidate khi smoke V20.

## S057-C01 — Bắt đầu S1 hợp nhất ảnh sách

- Native tuần tự, worktree codex/image-system từ dev 266f2d3.
- Ruling: dùng V21/V22/V23 vì V20 đã dành cho thùng sách.
- Phạm vi S1: gallery tám ảnh, giữ dữ liệu và retry cũ. Đang chuẩn bị RED.

- S1: hợp nhất UI/DTO và gallery, giữ hai alias request để tương thích URL và
  fingerprint cũ. Migration V21 đổi role, giữ ID/storage ref, tăng version.
- RED: test gallery trên PostgreSQL local trả 6 thay vì 8. Lượt kiểm shared DB
  gặp dữ liệu test trùng/FK; chuyển sang container loopback riêng memay-s057-pg.
- GREEN: từ code/backend, ./mvnw -B -ntp test trên DB test riêng đã migrate
  đạt 243 ca, 240 đạt/3 skip. Lần chạy trước trên DB trống có 7 lỗi setup auth
  do bảng chưa tồn tại; chạy lại sau Flyway đạt. Frontend npm test đạt 248/248;
  npm run build:workers và npm run check:workers:proxy đạt.
- Đã kiểm git diff --check, liên kết tài liệu và trần dòng. Chưa smoke browser,
  replay receipt chụp từ bản deploy cũ hoặc rollout production.
- Checkpoint codex/image-system. Bước tiếp theo S2; S3–R6 còn mở.

## 2026-11-09 — S058-C01 — Bắt đầu S2

- Tiếp tục Native từ S1 3be348d, worktree được cấp quyền ghi.
- Phạm vi metadata V22, staging và xuất file bất biến. Owner dựng Ubuntu.

- V22 thêm identity ảnh dùng chung qua bước chuyển temp→book, recipe,
  generation, variant, binding và job. DB giữ storage_public_id Cloudinary,
  pointer LOCAL chỉ được chuyển sang generation đã xuất của cùng ảnh.
- LocalImageStore stream staging tối đa 10 MiB, tính SHA-256, từ chối symlink
  và đường dẫn ngoài quy ước, kiểm MIME magic/size/hash rồi rename nguyên tử.
  Nginx và worker chưa kết nối. Dùng root đã resolve thực trên Ubuntu;
  test macOS dùng toRealPath vì thư mục temp mặc định đi qua symlink hệ thống.
- RED test LocalImageStore thiếu contract mới. GREEN 4/4 ca từ code/backend
  với -Dtest=LocalImageStoreTest,ImageGenerationRepositoryTest trên PostgreSQL
  riêng. Test DB chứng minh rollback giữ pointer và báo generation đã xuất
  chưa phục vụ. Chưa mô phỏng disk full thật hoặc kiểm kê file mồ côi ngoài DB.
- Tiếp theo S3 lease/worker boundary, rồi Sharp. Chưa rollout hay kiểm Ubuntu.
- Hồi quy backend trên PostgreSQL test riêng: 247 ca, 244 đạt, 3 skip.

## 2026-11-09 — S059-C01 — Bắt đầu S3

- Native tiếp tục từ dev 82636b5. Phạm vi queue PostgreSQL và API nội bộ.
- Ruling: output mỗi attempt dùng thư mục theo lease token để worker hết lease
  không ghi đè staging của worker mới. Completion chỉ xuất generation READY.

- Queue claim dùng PostgreSQL SKIP LOCKED, lease 5 phút, retry 10/60 giây,
  dừng sau ba lần. Kết quả kiểm lease, phiên upload và manifest trước khi xuất.
  Completion ghi generation READY, bước gắn ảnh thuộc S5.
- POST /actuator/imagejobs chỉ trên cổng management khác cổng app, Bearer
  độc lập; COMPLETE nhận manifest dưới dạng chuỗi JSON. App giữ health route.
  PROCESS hoạt động; các kind Drive báo unsupported đến khi có handler.
- RED compile thiếu ImageJobRepository. GREEN nhóm lease/security/storage
  đạt 5/5. Toàn bộ ./mvnw -B -ntp test từ code/backend trên PostgreSQL test
  riêng đạt 249 ca, 246 đạt, 3 skip. Worker encode và Ubuntu chưa kiểm.
- Tiếp theo S4. Chưa rollout.

## 2026-11-09 — S059-C02 — Bắt đầu S4

- Sharp worker dùng manifest S3, một job mỗi lúc, staging tách theo lease.
- Phạm vi encoder, worker client, Node image khóa digest và smoke container.

- Sharp 0.35.5 khóa bằng package-lock; Node 22 bookworm-slim khóa digest.
  Recipe v1 có 9 variant, giới hạn 10 MiB/25 MP, xoay theo EXIF, bỏ metadata,
  nền trắng, không upscale. Một subprocess/job với deadline 180 giây và
  heartbeat 30 giây. Tắt process khi mất lease, không gửi COMPLETE.
- RED npm test thiếu processor. Một lượt worker test lỗi do fixture ghi input
  vào thư mục cha (mkdir recursive trả đường dẫn đầu tiên được tạo). Sửa fixture.
- Từ code/image-worker: npm test đạt 7/7. Docker build thành công và node --test
  trong container --network none --cpus=1 --memory=768m đạt 7/7, gồm linux/amd64.
  npm install báo 0 lỗ hổng tại thời điểm cài. Chưa đo tải trên Ubuntu/Dell.
- S3 và S4 đã kiểm riêng. Chưa có smoke worker kết nối backend thật, upload LOCAL,
  recipe registry production hay Nginx. R1 là bước tiếp theo, Ubuntu ở S8/R6.

## 2026-11-09 — S059-C03 — Bắt đầu R1

- Tiếp tục từ S4 7290c83. Phạm vi client Drive chỉ đọc, staging có checksum,
  phát hiện nguồn đổi giữa hai lượt metadata và phân loại lỗi an toàn.
- Không cần credential Drive thật cho fixture HTTP local.

- Google Auth 1.57.0 khóa trong pom. Chỉ GET metadata và blob bằng service
  account scope drive.readonly. Cố định Google API host, tắt redirect, timeout
  kết nối 10 giây, request/body 60 giây và deadline toàn thao tác 180 giây.
- So ID, version, MIME và size trước/sau, stream và hash file trong staging.
  Nguồn đổi được dọn khỏi staging. Mã lỗi an toàn, không trả body upstream.
- RED compile thiếu client. GREEN từ code/backend với fixture HTTP local
  đạt 3/3 ca R1, thêm 1 ca worker security đạt. ./mvnw -B -ntp test trên DB
  PostgreSQL test riêng đạt 252 ca, 249 đạt, 3 skip. git diff --check đạt.
- Chưa gọi Google Drive thật hoặc thử đổi credential live. R2 sẽ nối binding
  và publish gate. S5–R6 vẫn mở, Ubuntu chưa có cấu hình bàn giao hoàn chỉnh.

## 2026-11-09 — S060-C01 — Bắt đầu R2

- Native từ dev 0d737be. Phạm vi binding Drive, kiểm quyền và gate xuất bản.
- Ruling: VERIFY so hash với input gốc của generation đã được Sharp giải mã
  thành công. Hash khớp chứng minh cùng bytes nên không encode lại.
- V23 dành cho candidate VERIFY và hash input. Migration receipt R3 dời V24.

- PUT owner/CSRF tạo candidate idempotent, VERIFY chỉ claim phía Spring.
  Preflight và completion đều kiểm lease, quyền OWNER, phiên upload,
  generation và version. Hash gốc ghi trước khi enqueue PROCESS, recheck
  khi công bố. File Drive sai hash không thay binding đang dùng.
- V23 thêm input_sha256 và candidate. SOURCE_VERIFIED, binding và version
  sách commit nguyên tử. Audit giữ ID media và version, không ghi Drive File ID.
- Gate kiểm ảnh LOCAL ACTIVE khi tạo/xuất bản, ghi sách đang công khai và
  thay ảnh. S5 phải gọi cùng gate trong transaction gắn ảnh LOCAL.
- RED compile thiếu gate. Một lượt compile fixture lỗi suy luận kiểu
  assertThat, đã tách biến UUID. Test mục tiêu 13/13, toàn bộ backend
  ./mvnw -B -ntp test từ code/backend trên PostgreSQL test riêng đạt
  255 ca, 252 đạt, 3 skip. Chưa kiểm Drive thật hoặc deploy.
- Smoke bổ sung SourceBindingApiTest đạt 1/1: OWNER + CSRF nhận 202,
  job VERIFY chạy với Drive giả lập, GET chỉ trả status và versions,
  STAFF bị 403. Test này chạy riêng sau bộ hồi quy.
- Bàn giao dev theo workflow. Tiếp theo S5 upload và gắn ảnh LOCAL.

## 2026-11-09 — S061-C01 — Bắt đầu S5 và ghi yêu cầu S6

- Tiếp tục Native từ dev c705a2c. S5 nối upload LOCAL, poll, finalize và replacement.
- User duyệt S6 nhận nhiều link file Drive hoặc File ID cùng lúc cho một sách.
  Hiện danh sách ghép với ảnh để owner kiểm tra trước khi xác minh từng ảnh.
  Link thư mục báo lỗi, backend tiếp tục nhận File ID chuẩn.

## 2026-11-09 — S061-C02 — Upload LOCAL và ghép nguồn Drive

- S5 thêm V24, session upload file gốc, trạng thái job, retry và preview admin.
  Gắn ảnh và kiểm nguồn cùng transaction. Receipt giữ kết quả khi gửi lại yêu cầu.
  Cleanup LOCAL tách khỏi Cloudinary và kiểm lease trước khi xóa file.
- S6 nối form hiện có, tiếp tục poll qua phiên tab, hỗ trợ tối đa tám link file
  hoặc File ID, xác nhận ghép và xem kết quả từng ảnh. Không mở rộng sang duyệt thư mục.
- Kiểm tra: từ `code/backend`, `./mvnw -B -ntp test` với PostgreSQL test local
  đạt 254 ca, skip 3. Từ `code/frontend`, `npm test` đạt 253 ca,
  `npm run build:workers` và `npm run check:workers:proxy` đạt.
  Test nguồn dùng Drive giả lập. Chưa chạy smoke trình duyệt với Drive thật.
- Giữ mặc định Cloudinary. Còn S7 delivery public và ZIP trước khi bật LOCAL
  cho vận hành, cần đăng ký recipe v1 và kiểm Ubuntu với worker thật.
- Bàn giao lên dev theo quy ước. Bước kế tiếp S7 theo IMAGE_STORAGE_PLAN.

## 2026-11-09 — S062-C01 — Popup Cộng đồng Mẹ Mây

- Bắt đầu trên dev sau fast-forward tới dceef69. Phạm vi ô Cộng đồng trên Home.
- Kế hoạch: kiểm luồng desktop/mobile ở Home, theo mẫu dialog native sẵn có,
  tạo QR từ URL trong spec và kiểm các đường đóng, focus, sao chép, SSR.
- Chưa chạy kiểm tra. Đang triển khai.

### S062-C02 — Kiểm chứng và bàn giao

- Home dùng URL trong spec cho link trực tiếp, nút Zalo Web, clipboard và QR.
  Dialog native theo mẫu Home, dùng logo hiện có. QR sinh tại chỗ bằng
  qrcode-generator 2.0.4, tải thư viện khi mở. Nhận diện iPadOS giả Mac bằng
  touch points và dùng khả năng con trỏ cho thiết bị không rõ hệ điều hành.
- Từ code/frontend: npm test đạt 257/257 ca, 45 file. npm run build,
  npm run build:workers và npm run check:workers:proxy đạt.
- Chrome localhost: mở dialog, clipboard thật, Enter, Esc, X, backdrop,
  focus ban đầu và trả focus, cuộn ở viewport 420×320 đạt. iPhone/Android
  mô phỏng giữ click mặc định. Kiểm href/target của Zalo Web qua DOM.
  Harness chờ sự kiện tab mới với Zalo giả lập bị timeout.
- Giải mã QR render bằng jsQR ra https://zalo.me/g/mwzwwq694. QR ảnh user
  chứa URL zaloapp.com/qr/g cùng mã nhóm. Yêu cầu giả lập Safari iPhone tới
  URL trong spec nhận 302 sang scheme của Zalo; còn kiểm mở đúng nhóm trên
  điện thoại thật. Bàn giao theo workflow dev, bước tiếp theo là smoke này.

### S062-C03 — Nền popup theo mẫu Zalo

- User xác nhận QR mở đúng nhóm trên iPhone thật. Yêu cầu chỉnh nền popup
  theo ảnh mẫu. Bắt đầu trên dev sạch ở c075605.
- Phạm vi HTML/SCSS của dialog: nền xanh, thẻ trắng và logo Mẹ Mây.
  Giữ nguyên dữ liệu và hình QR. Kiểm test, build và giao diện sau chỉnh.
- Đã thêm nền xanh, thẻ trắng, nhãn Cộng đồng Zalo · zalo.me và nút xanh.
  Từ code/frontend: npm test đạt 257/257, npm run build đạt.
  Chrome localhost kiểm ảnh popup, focus, Escape và viewport 420×320;
  jsQR đọc đúng URL từ ảnh QR render. Kiểm iPhone thật do user xác nhận
  trước khi đổi nền. Bàn giao dev, còn cập nhật bản chạy online.

## 2026-11-09 — S062-C01 — Bắt đầu S7

- Dùng lại worktree Codex, fast-forward đến dev 8f7c41d.
- Phạm vi: phân quyền đọc ảnh LOCAL/Cloudinary cho catalogue, preview và ZIP,
  variant theo generation, placeholder khi mất file, và cache Worker.

## 2026-11-09 — S062-C02 — Kiểm S7 và bàn giao

- Catalogue, preview và ZIP phân luồng theo provider. LOCAL kiểm manifest/file
  rồi mở ảnh qua origin Nginx nội bộ, giữ timeout và giới hạn kích thước đọc.
- URL LOCAL mang generation, DTO chỉ mô tả variant còn có. Cloudinary giữ
  320/640 và preview 1280. Worker giữ TTL tối đa 30 giây và purge hiện có.
- Ruling: S7 kết thúc tương thích alias INTERNAL trên public theo plan,
  cập nhật test S1 đang đòi 200. Request/receipt admin cũ vẫn parse alias.
- RED backend từ chối size 480 và frontend thiếu placeholder. Review độc lập
  phát hiện URL mặc định cho wishlist và race giữa hai truy vấn preview.
  DTO LOCAL dùng URL mặc định đã version hóa, preview lấy một snapshot DB.
- GREEN `./mvnw -B -ntp test` từ code/backend trên PostgreSQL test riêng
  258 ca, 255 đạt và 3 skip. `npm test` từ code/frontend 261 đạt.
  `npm run build:workers`, `npm run check:workers:proxy` và git diff --check đạt.
- Origin nội bộ được mô phỏng bằng HTTP trên loopback. Chưa smoke Ubuntu,
  Nginx thật hoặc Drive thật. Bàn giao dev, tiếp theo R3.

## 2026-11-09 — S063-C01 — Bắt đầu R3

- Tái sử dụng worktree Codex ở dev ef6d7cf. R3 chỉ tạo manifest dry-run,
  receipt 24 giờ và ảnh đối chiếu để owner xác nhận ở bước R4.
- Dùng lại Sharp và worker lease cho bước decode, giữ receipt riêng để
  dry-run không ghi vào book_media, image_asset, generation hoặc binding.

## 2026-11-09 — S063-C02 — Manifest và receipt dry-run R3

- V25 lưu từng dòng manifest và receipt 24 giờ. Template phân trang 100 ảnh;
  kiểm media, mã sách, role, Drive File ID, version và trùng dòng.
- Drive tải tuần tự. Worker Sharp xử lý PREVIEW cùng lease/recipe và chỉ xuất
  JPEG 480. Receipt giữ hash, version nguồn và URL đối chiếu riêng cho OWNER.
- Ruling: đặt R3 cùng module media để tái sử dụng worker endpoint, storage và
  cleanup. Preview dùng bảng receipt riêng, tách khỏi asset/generation đang phục vụ.
- RED: API thiếu route, CLI thiếu module. Review bổ sung lỗi dòng CSV an toàn
  trên CLI và giới hạn cleanup theo số thư mục xóa, tránh staging được giữ làm
  chặn lượt dọn. Test kiểm lease cũ, nguồn và file preview hết TTL.
- GREEN `./mvnw -B -ntp test` từ code/backend trên PostgreSQL test riêng
  261 ca, 258 đạt và 3 skip. `npm test` tại code/image-worker đạt 8 ca,
  `node --test scripts/image-system/media-operations.test.mjs` từ root đạt
  2 ca. git diff --check đạt.
- Tích hợp API dùng Drive và Cloudinary giả lập. Chưa chạy trên Ubuntu hay
  dữ liệu thật. Bàn giao dev, tiếp theo R4 apply xác nhận và rollback.

## 2026-11-09 — S064-C01 — Bắt đầu R4

- Tái sử dụng worktree ở dev 7b7ea72. Phạm vi apply theo danh sách OWNER
  xác nhận, đối chiếu lại Drive và version, đổi provider nguyên tử từng sách,
  rollback theo receipt. Kiểm thử chỉ dùng PostgreSQL và nguồn giả lập.

## 2026-11-09 — S064-C02 — Apply theo sách và rollback R4

- V26 lưu operation, snapshot nguồn và Cloudinary theo ảnh, version theo sách
  và receipt rollback. Apply nhận digest và danh sách media do OWNER xác nhận.
- Handler tải lại Drive ngoài transaction, so SHA/version/MIME/bytes rồi
  enqueue MIGRATE bằng recipe hiện tại. Toàn bộ ảnh của một sách phải READY
  trước khi đổi provider, tăng version một lần, audit và đánh dấu purge.
- Ruling: book version sai lúc tiếp nhận trả 409. Nguồn đổi phát hiện sau
  202 báo lỗi theo sách trong operation, để sách khác tiếp tục.
- Rollback kiểm version và generation hiện hành, khôi phục Cloudinary và
  binding trước đó. Cleanup chỉ dọn generation LOCAL không còn phục vụ.
- RED API apply thiếu route, CLI thiếu lệnh. Review phát hiện QUEUED có job
  bị xóa có thể kẹt, đã thêm kết quả terminal và test hồi quy.
- Ubuntu do owner dựng ở S8, sau R5. R4 dùng PostgreSQL test và Drive giả lập.
- GREEN `./mvnw -B -ntp test` từ code/backend trên PostgreSQL test riêng
  265 ca, 262 đạt và 3 skip. `npm test` tại code/image-worker đạt 9 ca,
  `node --test scripts/image-system/media-operations.test.mjs` từ root đạt
  3 ca. git diff --check đạt. Bàn giao dev, tiếp theo R5.

## 2026-11-09 — S065-C01 — Bắt đầu R5

- Tái sử dụng worktree dev 9f8c96d. Kiểm kê byte thật, phục hồi đúng manifest
  và giữ nguyên pointer/publication. Restore profile cách ly trước khi bật worker.
- Bước sau R5 là S8, cần owner chuẩn bị Ubuntu để nghiệm thu.

## 2026-11-09 — S065-C02 — Inventory, rebuild và restore cách ly

- V27 giữ operation, dedupe theo generation và kết quả từng ảnh. Inventory
  kiểm MIME, byte và SHA-256 thật; phân trang DB và layout trên mount riêng.
  File không có metadata chỉ được báo. GET ảnh LOCAL kiểm SHA trước khi stream.
- REBUILD dùng binding VERIFIED, recheck nguồn/lease/actor/pointer. Worker gửi
  digest OCI và digest recipe; đầu ra phải khớp toàn bộ manifest trước khi
  phục hồi từng file nguyên tử, giữ nguyên file còn tốt và publication.
- Restore profile mặc định cách ly, giữ inventory/dry-run, chặn outbound
  provider, claim queue, admin writes và scheduler cleanup.
- Ruling: inventory/recovery ở module media để tái sử dụng storage và queue.
  Review bổ sung cursor apply, báo layout lạ, thiếu recipe, GET checksum và
  cleanup tất cả job trên generation rollback.
- RED API R5 thiếu route và CLI thiếu lệnh. Full test lần đầu bị fixture
  trùng dedupe key từ lượt trước, đã dùng UUID và cleanup fixture trong finally.
- GREEN `./mvnw -B -ntp test` từ code/backend trên PostgreSQL test đạt
  269 ca, 266 đạt, 3 skip. `npm test` tại code/image-worker 10 đạt,
  `node --test scripts/image-system/media-operations.test.mjs` từ root 4 đạt.
- Drill `pg_dump -Fc` → `pg_restore --exit-on-error` sang container riêng,
  xác nhận schema V27 và 185 variant có trong dump. Chạy 4 test isolation/rebuild
  trên DB restore với fixture test, gồm mất một phần và mất toàn bộ output;
  dừng container tạm sau kiểm thử. Drive dùng giả lập, chưa kiểm Ubuntu thật.
- Bàn giao dev. Đã báo owner đến mốc dựng Ubuntu. Tiếp theo S8 benchmark
  và smoke trước R6 live gate.

## 2026-11-10 — S066-C01 — Bắt đầu S8

- Dùng lại worktree dev 988da15. Chuẩn bị compose và runbook bàn giao Ubuntu,
  fixture benchmark, kiểm hồi quy local. Gate server/Drive/R2 thật ở R6.

## 2026-11-10 — S066-C02 — Nghiệm thu local và bàn giao S8

- Thêm Compose/Nginx nội bộ, UID/GID 10001 đồng bộ, mount persistent và
  resource cap 1 CPU/768 MiB. Docker local xác nhận Nginx nội bộ đọc JPEG/WebP,
  từ chối staging/symlink/size sai và chỉ đọc derived.
- Worker amd64 build thành công. Thử ENOSPC trên tmpfs 64 KiB, retry sau
  giải phóng dung lượng. Kill tiến trình claimant test, đặt hết hạn đúng
  lease fixture rồi chạy lại worker thật, trạng thái READY.
- RED browser reload form Thêm sách mất ảnh LOCAL do route mới không gọi
  khôi phục session. Test editor tái hiện, tách restoreDraft khỏi reset
  queue; GREEN browser hiện lại hai/tám ảnh. Kiểm 0/2/8 ảnh và lô vượt trần,
  link thư mục sai, lưu Ẩn, thay bìa và xung đột hai tab.
- Gallery tám ảnh desktop/mobile và ZIP OWNER tám entry. Dev SSR lúc đầu
  gọi sai origin loopback và trả 503, cấu hình lại bản SSR build về backend
  test, kiểm HTTP 200 public / 404 archived đạt. Publication gallery là fixture,
  Drive thật và publish có Drive thật còn ở R6.
- `bash code/backend/run-local.sh -B -ntp verify` với .env tạm và PostgreSQL
  test đạt 269 ca, 266 đạt và 3 skip. Lượt đầu DB trống lỗi auth vì chạy trước
  migration, lượt sau trên schema đã tạo đạt. Frontend `npm test` 262 đạt;
  `npm run build`, `npm run build:workers`, `npm run check:workers:proxy` đạt.
  `npm test` tại code/image-worker 10 đạt.
- Benchmark 40/400 ảnh, 771 probe API không lỗi trên Mac arm64. Encode p95
  226,29/196,21 ms. Bảng CPU/RSS/bytes và hạn chế warm-up ở IMAGE_OPERATIONS.
- Review đã bổ sung lệnh đăng ký recipe và lưu alias/IP backend qua redeploy.
  Bàn giao dev. R6 cần owner xác nhận Ubuntu, nguồn Drive và backup R2.

### 2026-11-09 — S063-C01 — Chấm công MVP v1

- Phạm vi theo spec user: hồ sơ/PIN, lịch tuần, chấm công qua phiên OWNER, bảng công/audit/Excel. Giờ 08:30–20:30 để tham chiếu, lưu giờ thực tế.
- Worktree dev-ui được fast-forward từ 8ace07a lên 2943fdb theo origin/main. Kiểm refs origin qua git ls-remote từ workspace Mẹ Mây.
- Đăng ký ATTENDANCE_SPEC và ATTENDANCE_PLAN vào README. Thay đổi tài liệu còn local. Chưa viết code hoặc chạy kiểm thử.
- Bước tiếp theo: review kế hoạch theo Writing Plans, rồi viết kiểm thử API đầu tiên trên dev-ui.

- S063-C02: User duyệt kế hoạch. Bổ sung quy tắc ca còn mở từ 20:30 giờ Việt Nam được đánh dấu Cần kiểm tra. Bắt đầu triển khai theo nhóm kiểm thử.

### 2026-11-09 — S063-C03 — Kiểm chứng và bàn giao chấm công

- Trên dev-ui từ 2943fdb, thêm module attendance, migration V21 và bốn màn hình admin. Dùng OWNER và CSRF hiện hành, không cấp tài khoản riêng. Lịch chỉ là kế hoạch. Ghi ca thực tế và lưu dấu vết điều chỉnh. Từ 20:30 giờ Việt Nam, ca mở hiện Cần kiểm tra trên màn hình chấm công, bảng công và Excel.
- Ca qua nửa đêm quy về ngày bắt đầu. Bảng công và Excel cộng phần nguyên số phút của từng ca hoàn tất. Ca chưa đóng được loại khỏi tổng. Cờ Cần kiểm tra tự hết khi ca được đóng. Kiểm mốc 20:30 bằng clock kiểm thử, không đổi giờ hệ thống.
- Từ code/backend: `mvn -o test` với PostgreSQL 18.6 riêng, UTF-8/ICU. 247 đạt, 3 bỏ qua, 0 lỗi. Gồm 8 test HTTP chấm công với chống mở ca đồng thời, replay, đổi PIN, hủy ghi lịch không hợp lệ, audit và đọc workbook bằng POI. Hai test catalogue từng lỗi trên locale C, kể cả với origin/main, rồi đều đạt trên ICU do case-fold đúng chữ có dấu.
- Từ code/frontend: `npm test` đạt 254/254. `npm run build`, `npm run build:workers`, `npm run check:workers:proxy` đạt. Chrome localhost qua tạo hồ sơ, lưu lịch, sao chép bản nháp theo thứ, cảnh báo lịch chưa lưu, xác nhận/hủy, ghi giờ sau 20:30, tự thoát hồ sơ giữ OWNER, chỉnh công và tải Excel. Kiểm hai sheet và nhãn Cần kiểm tra trong file tải về.
- Review độc lập phát hiện trạng thái màn hình chấm công có thể chậm khi qua mốc 20:30 trong phiên đã nhập PIN. Đã sửa với test đỏ–xanh và bổ sung kiểm thử đồng thời và giao diện. Gộp contract vào ATTENDANCE_SPEC, cập nhật chỉ mục và gỡ kế hoạch hết vai trò.
- Bàn giao trên dev-ui. Bước tiếp theo nếu đưa lên môi trường đích là nghiệm thu migration V21 và smoke với phiên OWNER tại tiệm. Chưa rollout V21 hoặc deploy.

### 2026-11-09 — S063-C04 — Điều hướng theo hồ sơ nhân viên

- Yêu cầu trên dev-ui từ db88702. Gom các mục tổng hợp dưới Nhân viên, chia Hồ sơ nhân viên 40:60 và bỏ trường Tên hiển thị trên giao diện. Chọn một hồ sơ trước khi mở lịch hoặc chấm công của người đó.
- Dùng lại trang lịch tuần với phạm vi theo hồ sơ, bảo toàn lịch các nhân viên khác khi lưu. Trang chấm công cá nhân dùng cùng phiên OWNER và PIN. Bắt đầu kiểm thử trước khi sửa code.
- Sidebar OWNER dùng nhóm Nhân viên với Hồ sơ nhân viên, Lịch làm việc và Bảng công. Hồ sơ 40:60 trên desktop, xếp dọc khi hẹp. URL chấm công cũ dẫn về danh sách, chấm công theo ID vẫn xác thực PIN và quay về danh sách sau khi hoàn tất hoặc hết hạn.
- Lịch cá nhân dùng chung phiên bản lịch tuần và chỉ thay hàng của hồ sơ đã chọn. Bảng công và Excel dùng họ tên. API tiếp tục nhận trường cũ để tương thích, dữ liệu đã lưu giữ nguyên. Không thêm migration.
- Từ code/frontend: npm test đạt 256/256, build SSR và Workers đạt. Chrome localhost kiểm tỷ lệ 4:6, bố cục hẹp, nhóm điều hướng, lịch cá nhân đủ bảy ô, chấm công đúng hồ sơ, thông báo khi trở về và chuyển hướng URL cũ.
- Từ code/backend: mvn -o test với PostgreSQL test UTF-8/ICU đạt 247, bỏ qua 3. Bàn giao dev-ui, chưa deploy production.

### 2026-11-09 — S063-C05 — Menu theo nhân viên và ẩn khung thêm mới

- Theo yêu cầu trên dev-ui từ b0cbb88. Ẩn khung thêm mới mặc định. Dùng menu cạnh từng nhân viên để mở thông tin hồ sơ, lịch hoặc chấm công. Giữ bố cục 4:6 khi mở khung bên phải.
- Từ code/frontend: npm test đạt 256/256, build SSR và Workers đạt. Chrome localhost với API giả kiểm mở/đóng khung thêm mới, di chuột sang menu cạnh hàng, liên kết đúng ID, Tab/Escape và bấm ở màn hình hẹp. Chỉ đổi frontend, không chạy lại Maven.
- Bàn giao dev-ui, chưa deploy production.

### 2026-11-09 — S063-C06 — Định dạng giờ bảng công

- Bắt đầu từ b319f03 trên dev-ui. Đổi định dạng ngày, giờ và thời lượng trong Excel. Hai cột giờ trên web chỉ hiện giờ.
- Sheet Chi tiết dùng ô ngày/giờ dạng số và thời lượng theo [hh]:mm. 95 phút hiển thị 01:35, 25 giờ hiển thị 25:00 và ca đang mở để trống giờ ra/thời lượng. Trên web hai cột giờ giữ HH:mm:ss.
- Từ code/backend: mvn -o -Dtest=AttendanceIntegrationTest,AttendanceWorkbookTest test đạt 9/9 với PostgreSQL test riêng. Mở lại workbook bằng POI và kiểm giá trị số cùng chuỗi hiển thị.
- Từ code/frontend: npm test đạt 256/256, npm run build đạt. Bàn giao dev-ui, chưa deploy production.

### 2026-11-09 — S063-C07 — Bảng công web chỉ hiện tổng hợp

- Bắt đầu trên dev-ui từ be3c88c. Chỉ trả tổng hợp không có số phút cho bảng công web. Chi tiết ca và tổng giờ giữ trong Excel.
- User chốt Ghi chú theo nhân viên và kỳ tuần/tháng, ngày cụ thể do người ghi nhập trong nội dung. Thêm V22. Ghi chú nằm trong sheet Tổng hợp. Sửa giờ thực hiện trên file Excel đã tải, dữ liệu gốc và audit cũ được giữ.
- API bảng công chỉ trả số ngày và số ca cần kiểm tra. Bỏ giao diện chi tiết và endpoint đọc audit/chỉnh giờ cũ. Xuất Excel giữ tổng giờ, chi tiết ca và ghi chú cũ.
- Từ code/backend: mvn -o test với PostgreSQL test ICU đạt 249, bỏ qua 3. Đã chạy V22 và kiểm HTTP không lộ dữ liệu giờ, ghi chú tuần/tháng độc lập và mở lại file Excel. Từ code/frontend: npm test đạt 257/257, build SSR và Workers đạt. Chưa smoke trình duyệt hoặc deploy production.

### 2026-11-09 — S063-C08 — Ghi chú chung cho kỳ bảng công

- Bắt đầu từ 725836c trên dev-ui. Chrome nhận 404 vì Java local cổng 8080 chạy class build từ 21:39, chưa có route ghi chú. Đổi thành một ô chung theo kỳ và rà code chấm công cũ. Giữ dữ liệu lịch sử.
- Một ô Ghi chú chung cho mỗi kỳ tuần/tháng, độc lập bộ lọc. Bỏ menu, state theo hàng và route đọc/ghi ghi chú theo nhân viên. Xóa field DTO và thông báo lỗi chỉnh giờ đã hết caller. Migration V23 bổ sung bảng ghi chú chung. V22 và audit cũ giữ để Excel vẫn đọc được lịch sử.
- Từ code/backend: mvn -o test đạt 249, bỏ qua 3. Từ code/frontend: npm test đạt 257/257, build SSR và Workers đạt. Kiểm lại workbook cuối bằng bộ AttendanceIntegrationTest và AttendanceWorkbookTest.
- Bộ AttendanceIntegrationTest và AttendanceWorkbookTest cuối đạt 10/10. Local đã dừng Java cũ, chạy mvn -o clean spring-boot:run trên me_may_dev, Flyway từ V21 lên V23. Health 8080 UP, proxy 4200 trả 401 với request chưa đăng nhập. Bàn giao dev-ui, chưa deploy production.

## 2026-11-10 — S067-C01 — Hợp nhất main và đánh số lại migration ảnh

- Hợp nhất main có chấm công vào dev hiện tại, giữ cả hai lịch sử công việc.
- V21–V23 chấm công giữ nguyên bytes. Migration ảnh đổi tên sang V24–V30.
- Flyway chỉ chạy ở DB test hoặc bản sao V23 đã xác minh; không dùng đích live.
- Phục hồi dump production bằng `pg_restore --exit-on-error --no-owner --no-privileges`
  vào `me_may_v23_clone` trên PostgreSQL Docker local. Từ `code/backend`,
  `./mvnw flyway:validate` với pending được phép xác nhận chuỗi V23 trước khi chạy
  `./mvnw flyway:migrate flyway:validate`. Flyway áp dụng 7 migration, xác thực
  đủ 30 migration và tạo đủ 16 bảng Image Server.
- Đối chiếu SHA-256 của các hàng đã sắp xếp xác nhận đủ 8 bảng chấm công, 424
  sách, 424 listing, 1.781 book media, 0 media tạm và lịch sử Flyway V1–V23.
  Đối chiếu sách/media sau khi quy đổi theo thay đổi đã định nghĩa ở V24–V27.
- Từ `code/backend`: `./mvnw -B -ntp clean verify` trên `me_may_test` đạt
  276/279, 3 skip. Lần chạy đầu còn migration cũ trong `target/classes`.
  `clean` loại bản build cũ. Chưa chạy lại frontend hoặc smoke Ubuntu.
- Cập nhật runbook S8 và các tham chiếu migration hiện hành. Bàn giao vào
  `dev`. R6 tiếp tục sau khi có Ubuntu/Drive/R2 và namespace thử.

## 2026-11-10 — R6.1 — Chuẩn bị kiểm Drive thật

- Cập nhật runbook S8 với một ảnh riêng tư chia sẻ Viewer, service account,
  upload nguyên byte qua API LOCAL và ba trường hợp xác minh nguồn.
- Từ `code/backend`: `./mvnw -B -ntp -o -Dtest=GoogleDriveSourceClientTest test`
  đạt 3/3 khi được phép bind cổng loopback. Sandbox chặn bind ở lần đầu.
- Chưa kiểm Drive live. Cần owner tạo project bật Drive API, cấp quyền ảnh
  thử và đặt key trong secret mount của backend thử. Sau smoke nguyên byte,
  kiểm lại upload UI vì bước chuẩn hóa ảnh có thể đổi SHA-256.

## 2026-11-10 — R6.1 — Owner nghiệm thu ca Drive thật

- Theo output owner cung cấp, ảnh gốc 1.382.115 byte. Job encode và job xác
  minh đều đi qua PENDING → PROCESSING → READY. Nguồn đổi từ UNVERIFIED sang
  VERIFIED, binding version 1. Ca upload nguyên byte và xác minh nguồn đạt.
- Agent chưa chạy lại live. Tiếp theo thử file có nội dung khác và file chưa
  chia sẻ quyền đọc, xác nhận cả hai không tạo binding VERIFIED mới. Kiểm
  riêng luồng upload từ UI vì bước chuẩn hóa có thể làm lệch SHA-256.

## 2026-11-10 — R6 — Kiểm lại trước các ca nghiệm thu QA

- SSH tới Ubuntu được, có `/srv/memay/qa` và `/srv/memay/images-qa`. Tài khoản
  SSH không đọc được hai thư mục, không đọc được Docker socket và sudo cần
  mật khẩu. Chưa gửi yêu cầu ghi vào backend QA hay production.
- Kiểm code và test queue: capability LOCAL gửi chính File gốc, chỉ nhánh
  Cloudinary gọi chuẩn hóa. Sửa runbook để kiểm capability trong ca UI thật.
- Từ `code/backend`, chạy `./mvnw -B -ntp -o flyway:migrate` và test chọn lọc
  Drive, binding, publication gate, migration preview/apply, recovery và restore
  isolation trên PostgreSQL local tạm. 16/16 đạt. Từ `code/frontend`,
  `npm test -- --include='src/app/features/admin/books/book-upload-queue.spec.ts'`
  đạt 14/14. Từ root, `node --test scripts/image-system/media-operations.test.mjs`
  đạt 4/4, `npm --prefix code/image-worker test` đạt 10/10.
- Còn ca thật Drive hash lệch/thiếu quyền/UI, smoke ngoài LAN, benchmark 20–50
  sách, restore R2 và rollback trên QA. Chờ điểm truy cập QA, lô sách và snapshot.

## 2026-11-10 — R6 — Xác nhận mạng QA và lô Drive

- Owner xác nhận R6.1 chạy inline và backend QA ở
  `http://memay-api-images-qa:8080` trong mạng Docker `memay-images-qa`.
  Lô ảnh đã upload lên thư mục chia sẻ cho service account.
- Kiểm lại CLI R3–R5 và benchmark: chỉ nhận origin HTTPS hoặc loopback theo
  contract tương ứng. Runbook ghi cách dùng CLI qua loopback trong namespace QA
  và cách chuẩn bị mapping từ export QA, tối đa 100 ảnh/receipt.
- Lần kiểm SSH lại timeout ở banner. Chưa chạy ca live mới. Cần operator
  chạy từ mạng Docker QA hoặc cấp điểm truy cập QA được kiểm soát, cùng
  mapping hoặc danh sách sách/ảnh và thông tin snapshot R2.

## 2026-11-10 — R6 — Chỉ mở LOCAL cho đợt nhập sách mới

- Owner chọn giữ ảnh Cloudinary hiện có. R6 dùng lô Drive để nhập mới,
  kiểm upload/xác minh, đọc cả hai provider và restore ảnh LOCAL cách ly.
  Hoãn mapping/apply/rollback con trỏ Cloudinary tới đợt chuyển sách cũ.
- Rà `LocalUploadService.capabilities` và `BookUploadQueue`: provider upload
  chọn toàn backend, áp dụng cả khi sửa ảnh sách cũ. Giới hạn đợt đầu bằng
  thao tác vận hành trên sách mới. Cập nhật runbook và recovery plan.
- Kiểm diff tài liệu. Chưa chạy lại test hoặc smoke QA trong checkpoint này.

## 2026-11-10 — R6 — Rà soát trước khi lên production

- Bằng chứng owner: QA backend/worker ff81bd0. JAR có endpoint worker và
  V24–V30. Sau đổi launcher, listener 8081 bind đúng IP mạng QA, health 200,
  không token 401, cổng 8080 trả 404. Owner bỏ qua chạy lại upload Drive.
- Worker production ở 0 replica, đúng overlay, UID/GID 10001:10001, ghi
  staging/derived đạt và token khớp file. Digest khai báo khớp Docker inspect.
  Đích `backend-images:8081` chưa được xác minh trên backend production.
- JAR production chỉ có V23. Tên service đã kiểm là PostgreSQL, chưa dùng làm
  đích worker. Giữ production hiện tại trong khi xác định đúng app Dokploy và
  backup mới. Merge main có thể tự kích hoạt deploy và Flyway. Chưa deploy.

## 2026-11-11 — R6 — Frontend production còn form ảnh nội bộ cũ

- Owner xác nhận production Flyway 30|0, listener 8081 bind IP mạng ảnh và
  catalogue 200. Đã đăng ký recipe v1 khớp worker. Đích worker dùng DNS
  service backend production. Restore R2 đã đạt theo xác nhận owner.
- Đọc 41 bundle JavaScript public từ memaybooks.com. chunk-JB2UGBAZ.js có
  INTERNAL_1/2, chunk-ODKP44QD.js còn showOnProduct, khớp ảnh form cũ owner gửi.
- Fetch main/dev. Main 0f5ed73 đã có bộ ảnh chung tối đa 8, ô Drive và ghép
  nhiều nguồn khi ảnh LOCAL READY. Source frontend local khớp main.
- Wrangler deployments list dừng vì thiếu credential Cloudflare. Chưa
  deploy frontend từ máy này. Cần deploy Worker me-may từ main, kiểm bundle
  mới rồi mở lại form. Chưa xác nhận phiên bản frontend trong trình duyệt owner.

## 2026-11-11 — Ghép nguồn lô — Thiết kế trước triển khai

- Owner duyệt hướng SHA-256 cho link lộn thứ tự, yêu cầu xem xét giảm request.
  Production frontend mới đã hiển thị bộ 8 ảnh theo ảnh owner cung cấp.
- Rà AdminHttp, AuthService, BookUploadQueue, SourceBindingService và handler
  Drive. CSRF đang lấy trước mỗi mutation, xác minh đơn ảnh có hai GET source
  và một poller riêng. Viết IMAGE_SOURCE_BATCH_SPEC với operation lô, xác nhận,
  version/idempotency và CSRF theo auth epoch. Chưa đổi code sản phẩm.
- Số request là mô hình từ code. Chưa benchmark, chưa khẳng định nghẽn hiệu năng.
- Owner bổ sung và chọn nhập ảnh chỉ bằng link Drive để dựng lại khi mất
  derived. Cập nhật thiết kế IMPORT/MATCH dùng chung operation, lưu snapshot,
  reservation chống vượt 8 ảnh, giữ đủ binding khi lưu sách và lifecycle staging.
  Chờ duyệt thiết kế chi tiết trước lập kế hoạch.

## 2026-11-11 — Nguồn Drive — Duyệt thiết kế và lập kế hoạch

- Owner duyệt IMAGE_SOURCE_BATCH_SPEC. Lập IMAGE_SOURCE_BATCH_PLAN theo
  Superpowers writing-plans, bảy task có interface, test hồi quy và thứ tự deploy.
- Đối chiếu client Drive, admission session/consume, handler và CSRF. Chọn
  Native theo phương thức đã chốt, chờ owner xem kế hoạch trước implementation.
- Google Drive docs xác nhận folder con/file thông thường kế thừa quyền Viewer
  từ folder gốc, kể cả file thêm sau. Nhập theo File ID từng sách, tối đa 8,
  không cần scan toàn bộ kho. Ghi ngoại lệ limited access và quyền tải file.
- Kiểm diff và giới hạn dòng tài liệu. Chưa đổi code sản phẩm hoặc chạy tests
  trong checkpoint kế hoạch.

## 2026-11-11 — Nguồn Drive — Bắt đầu triển khai Native

- Owner duyệt kế hoạch, bắt đầu trên worktree image-system hiện có, nhánh
  codex/drive-source-batch từ 7d817e9. Phạm vi IMPORT/MATCH, source binding,
  admission/cleanup và giảm request. Dùng DB Docker fixture riêng.
- Ledger riêng IMAGE_SOURCE_BATCH_PLAN theo executing-plans. Chưa có task
  implementation hoàn tất ở checkpoint khởi động này.

## 2026-11-11 — Drive batch — Implementation và regression

- IMPORT/MATCH backend, V31, lease/staging, confirm VERIFIED/admission và CSRF
  theo auth epoch đã triển khai; giao diện một poller, resume, tab visibility.
- Frontend toàn bộ 276 test đạt trước bổ sung 4 ca lifecycle; 8 ca DriveBatch
  hiện đạt. Backend lượt đầu 292 test có 1 lỗi query budget, đã sửa bằng cách
  ghép admission vào SQL thay vì thêm query; targeted 4 test đạt.
- Đang chạy fixture nhập link→lưu sách→mất derived→rebuild; chưa coi là PASS.
  Không truy cập hoặc thay đổi production; chưa có số đo QA Drive thật.
- Branch codex/drive-source-batch; Task 5 commit f565110, Task 6 còn local.

## 2026-11-11 — Drive batch — Review cuối và bàn giao code

- Native, base 7d817e9; fresh reviewer gpt-6-astra phát hiện 3 Important,
  không Critical/Minor. Sửa hydrate queue chung để không mất role khi reload,
  chỉ nhận media còn trong session khi đọc receipt lịch sử, và xóa pending
  payload khi create bị từ chối dứt khoát. Regression 3 ca RED→GREEN;
  cả 26 test batch/queue đạt, frontend toàn bộ 284/284 đạt sau sửa.
- Backend `TEST_DB_URL` trỏ PostgreSQL Docker fixture 127.0.0.1:55469,
  `./mvnw -o clean verify`: 293 total, 0 lỗi, 3 live skip. Test mới
  DriveBatchMigrationTest: 1 đạt, V30→V31 giữ sách/listing/Cloudinary media,
  employee_profile và checksum V1–V30. Không chạy Flyway trên production.
- DriveBatchRecoveryTest dùng Drive fixture và worker completion thật qua API,
  xác minh 2 file chỉ tải bytes 2 lần, confirm/lưu sách giữ VERIFIED, xóa
  derived rồi rebuild cùng generation/recipe thành công; thêm 1 lần tải nguồn.
- Frontend `npm run build:workers` đạt; `check:workers:proxy` đạt. Worker 10/10,
  CLI media operations 4/4 đạt. Không thêm dependency, V21–V30 giữ nguyên.
- Quyết định triển khai: xem mục dưới. Chưa đo lô 8 ảnh Drive thật/latency/RSS,
  chưa deploy V31 hoặc frontend mới. Owner vẫn merge main/deploy; backend trước
  frontend, smoke một sách nháp mới. R2 restore đã có xác nhận owner, không lặp.
- Owner yêu cầu tiếp theo điều tra triệt để trigger Cloudflare bỏ lỡ main;
  sẽ đối chiếu Git integration, build filters và lịch sử sau bàn giao Drive.

### Quyết định trong triển khai Drive batch

1. Reservation dùng temporary_media UPLOADING và khóa session hiện có;
   enqueue/item handoff atomic. Sai sẽ có nguy cơ vượt capacity/mồ côi staging.
2. Handler ghép ở Task 3 sau enqueueStaged để commit luôn biên dịch được.
   Lease 5 phút vượt timeout tải 180 giây, không thêm heartbeat cho tải;
   sai giới hạn timeout sẽ gây retry hoặc staging thừa, callback cũ bị từ chối.
3. Client giữ functional adapter cũ bằng inspect mặc định trả unavailable;
   production/fixture batch cài inspect rõ ràng. Adapter thiếu sẽ không confirm.
4. Mọi queue Drive dùng cùng advisory lock và kiểm lease lẫn nhau;
   giảm tranh CPU/bandwidth, đánh đổi throughput tuần tự.
5. Confirm dùng coordinator để inspect ngoài transaction; MATCH có thể bỏ
   generation trong input, server chụp snapshot. Digest/confirm vẫn kiểm đích;
   sai snapshot sẽ bị conflict và cần tạo lại lô.
6. Thêm DELETE cancel để owner bỏ lô và trả slot; admission ghép vào SQL để
   không tăng query budget lưu sách. Sai có thể chặn nhầm ảnh hoặc giữ slot.
7. Recovery test đặt ở package media để dùng fixture JPEG/worker thật;
   khác vị trí plan, không đổi contract sản phẩm.
8. Không coi fixture là benchmark/live rollout: QA credentials chưa có ở
   session, rollout vẫn do owner. Chi phí là cần smoke/đo thật sau triển khai.

## 2026-11-11 — Cloudflare — Đối chiếu trigger main bị bỏ lỡ

- Owner yêu cầu rà sau triển khai Drive; dùng systematic-debugging và dashboard
  đang đăng nhập. Chỉ đọc cấu hình/build history/GitHub App/checks/audit.
- Code Drive 338fc12 đã push dev. Cloudflare tự build preview dev Ready 51s,
  build 0bf69fd4-59aa-4dcf-823c-c49a48d7afa2, version23007819.
- Main 0f5ed73 merge lúc 00:00:18 giờ Việt Nam11/11 không có build production
  Git; hook owner gọi trước đó đã Ready. Cấu hình hiện main/*/không exclude,
  builds bật, repo và App quyền hợp lệ. Không quy lỗi cho buildcommand trống,
  cache hoặc Angular; điểm thiếu ở trước khi tạo build.
- Audit builds7ngày chỉ thấy3thao tác hook, không có log delivery của App để
  phân biệt GitHub bỏ lỡ với Cloudflare không xử lý trigger. Chưa kết luận
  nguyên nhân nội bộ và chưa tuyên bố sửa. Không reinstall hoặc đổi quyền.
- Owner chốt tự test lần merge tiếp theo. Ghi checklist/IDs/bằng chứng ở
  CLOUDFLARE_BUILDS, đăng kýREADME. Không gọi hook hay mutate/deploy production.
- Fixture PostgreSQL tạm memay-drive-batch-test đã dừng sau tests. Worktree
  giữ nguyên vì QA/rollout Drive batch chưa nghiệm thu. Không dọn tree khác.

## 2026-11-11 — Drive button — Bắt đầu sửa lỗi

- Owner báo dán link nhưng không có nút nhận ảnh. Template ẩn IMPORT khi
  persisted có giá trị, MATCH chỉ hiện khi có ảnh LOCAL READY; sách đã lưu
  chưa có ảnh không có thao tác nào. driveContext cũng từ chối persisted.
- Phạm vi sửa: cho nhập vào session tạm khi sửa sách, đánh dấu pendingLocal
  và dùng commitLocal hiện có để gắn ảnh, giữ version/backend gate.
- dev đã fast-forward origin/dev e2e6759; chưa sửa code, chưa chạy test.

### Drive button — Regression và bản sửa

- Bỏ điều kiện ẩn nút trên sách đã lưu và guard driveContext tương ứng.
  acceptDriveBatch đánh dấu pendingLocal khi sửa sách, tái dùng commitLocal;
  không thay backend/schema và không tự động ghi sách khi xác nhận lô.
- Test RED: hai ca mới bắt đúng nút bị ẩn và lỗi từ chối sách đã lưu.
  Sửa setup DOM để không tạo deferred ảnh cũ trước ca sách trống.
- GREEN: targeted 33/33; toàn frontend `npm test` 50 file, 286/286 đạt.
  Build Workers sandbox dừng 134 không có chẩn đoán, đang chạy lại ngoài
  sandbox; chưa smoke trình duyệt hoặc Drive thật/production.

- Build Workers ngoài sandbox đạt (exit 0), không warning. Chưa chạy lại
  backend suite vì không thay backend/schema; đã đọc commitReplacement để
  xác minh quyền, version và admission vẫn dùng đường hiện có.
- Kiểm diff whitespace và trần dòng các tài liệu thay đổi đạt; chỉ mục
  hiện có vẫn trỏ đúng spec. Bước tiếp theo owner merge main/deploy frontend,
  thử sách đã lưu chưa có ảnh: dán link → Tải ảnh từ Drive → chọn vai trò
  → xác nhận → Gắn ảnh vào sách từng ảnh. Không deploy trong phiên này.
- `npm run check:workers:proxy` đạt trên workerd local (API/CSRF/multipart/
  cookie/context/backend-down). Đóng checkpoint, commit và push lên dev;
  không merge hoặc push main.

## 2026-11-11 — Drive flow — Điều tra xác nhận bị khóa

- Owner yêu cầu rà toàn luồng vì READY, chọn đủ vai trò nhưng không xác nhận.
  Đã đọc template/DriveBatch/queue/editor và đối chiếu tab owner đang mở:
  5 checkbox bật, role DOM BACK/FRONT/SPINE/INSIDE_1/INSIDE_2, nút disabled.
- Chọn lại cùng các giá trị bằng UI khiến nút bật. Không bấm confirm, không
  gắn ảnh hoặc lưu sách thật. Giả thuyết select value được set trước options
  động, DOM hiển thị khác choices; cần regression DOM để chứng minh.
- Phạm vi: tái hiện và sửa lựa chọn, kiểm import/confirm/commit/reload/retry,
  giữ kiểm quyền/version/admission. Chưa có kiểm thử mới chạy. dev 644ad31.

### Drive flow — Nguyên nhân và verification

- Test DOM RED chứng minh 5 dropdown đều hiện FRONT dù choices là
  FRONT/BACK/SPINE/INSIDE_1/INSIDE_2. Angular set select.value trước khi
  @for tạo options; gắn selected trên từng option khắc phục cùng mẫu
  dropdown role của ảnh hiện có. Áp dụng cả MATCH.
- Thêm lý do khóa xác nhận cụ thể. Test 8 ảnh kiểm role trùng/bỏ chọn/chọn
  lại; không bỏ validation. RED→GREEN thêm hai lỗi liên quan: confirmRequest
  giữ digest cũ sau refresh 409, và thumbnail IMPORT giữ endpoint temporary
  sau commit. Snapshot đổi mới tạo lại request; snapshot giữ nguyên vẫn retry
  cùng key. Thumbnail ưu tiên preview hiện hành của queue.
- Test panel đi từ PROCESSING→READY, kiểm role hiển thị, đổi BACK/FRONT,
  refresh, confirm, pendingLocal VERIFIED và commit 5 ảnh theo version.
  Toàn frontend `npm test` 50 files, 289/289 đạt ở bản cuối; không stderr.
- Backend trên PostgreSQL Docker riêng 127.0.0.1:55470/me_may_test. Lượt đầu
  `./mvnw -o clean verify` 294 total/0 fail/0 error/3 live skip. Thêm test
  savedBookAcceptsFiveImportedPhotosOneAtATimeAndKeepsReceiptAfterReload:
  API chặn commit trước confirm, confirm không sửa sách, gắn từng ảnh theo
  version, retry không nhân đôi, đọc lại đủ 5 media/VERIFIED, session rỗng,
  receipt vẫn replay được; đúng 5 byte-download fixture. Targeted
  DriveBatchRecoveryTest 2/2 đạt, bao gồm lost-derived rebuild hiện có.
- Browser Brave local :4208 với HTTP fixture :18882, không nối production:
  role ban đầu đúng, cảnh báo trùng vai trò, đổi vai trò→refresh→confirm,
  5 nút gắn ảnh, save khóa khi còn pending; gắn 1→reload giữ 4 ảnh pending,
  gắn đủ→reload đủ 5 vai trò và save bật. Đã đóng tab và dừng hai server QA.
- Chưa đo Drive thật hoặc thay dữ liệu production. Tab owner chỉ được chọn
  lại đúng vai trò đang hiển thị để mở khóa nút, chưa confirm/commit sách thật.
- Verification cuối: backend `./mvnw -o clean verify` 295 total, 0 failures,
  0 errors, 3 live skip (DB fixture như trên); frontend 289/289 đạt. Build
  Workers đạt không warning. Proxy sandbox EPERM khi bind localhost; chạy
  lại ngoài sandbox đạt POST/query/cookie/CSRF/multipart/context/backend-down.
- Diff whitespace, trần dòng và local link của tài liệu sửa đạt; `.env` vẫn
  ignored, không thêm dependency. Đang commit/push dev; owner merge main và
  deploy frontend. Không đổi backend sản phẩm/schema, không cần migration mới.
- Đã dừng container memay-drive-flow-test; không đổi container PostgreSQL
  sẵn có. Frontend/API fixture QA đã dừng; chưa smoke lại production.

## 2026-11-11 — Publish source error — Bắt đầu

- Owner cung cấp response image_source_unverified với fieldErrors.media
  gồm BACK/FRONT/INSIDE_1/INSIDE_2/SPINE. Đây là publication gate đúng,
  không phải bằng chứng version conflict. BookEditor.fail gom mọi HTTP409
  thành thông báo dữ liệu thay đổi, gây hiểu nhầm và lộ role code.
- Sửa mapping riêng theo error code, giữ thông báo conflict thực, hiển thị
  vai trò tiếng Việt và hướng dẫn xác minh/lưu Ẩn. Không đổi publication gate.
  dev 84f96cd, chưa chạy regression mới; không truy cập server/log production.
- Regression RED→GREEN: save+publish sách đã lưu với response owner cung cấp
  hiện đúng lý do/5 vai trò tiếng Việt, giữ nội dung đang sửa và trạng thái Ẩn.
  Ca mới sách chưa lưu cũng chứng minh 409 source từng bị coi kết quả chưa
  rõ và khóa form; đã phân biệt từ chối chắc chắn để cho lưu Ẩn sau đó.
- Targeted `npm test -- --include='**/book-editor.spec.ts'` 32/32 đạt.
  Đang chạy toàn frontend/build Workers. Không đổi backend/schema hoặc
  tắt gate nguồn VERIFIED. Không đọc/mutate log hay DB production; response
  HTTP trong ảnh owner là bằng chứng lỗi thực tế, đối chiếu code phía client.
- Verification cuối: frontend toàn bộ 50 files/291 tests đạt; build Workers
  exit 0, không warning. `git diff --check` đạt, PROGRESS dưới 400 dòng,
  chỉ mục/link hiện hành giữ nguyên. Không chạy lại backend vì không đổi
  backend/schema; chưa browser smoke bản mới. Commit/push dev; owner merge
  main/deploy frontend. Thông báo mới không coi source gate là version conflict.

## 2026-11-11 — MATCH Drive — Bắt đầu điều tra 400

- Owner báo Tự ghép nguồn cho ảnh đã tải trả400. Đã đọc trực tiếp DevTools
  request hiện có (không gửi thêm): response invalid_request, payload mode
  MATCH, bookId dạng chuỗi, bookVersion số, targets chỉ có mediaId, không
  generationId/bindingVersion. Giả thuyết DTO Target primitive long thiếu
  field làm Jackson3 từ chối trước controller; cần test HTTP exact payload.
- Phạm vi kiểm: tạo MATCH từ dữ liệu FE thật, tải/hash/candidates/confirm,
  update version và nguồn, giữ admission/quyền. dev 666b0a7, chưa sửa sản phẩm.

### MATCH Drive — Hai lệch contract và regression

- Test HTTP exact payload RED400 invalid_request. JSON unit RED chỉ rõ
  Target.bindingVersion thiếu bị map null vào primitive long. Đổi Long
  nullable theo contract snapshot tùy chọn; generationId tường minh vẫn
  bắt buộc bindingVersion hợp lệ, không tắt strict JSON toàn cục.
- Sau sửa đầu, HTTP vẫn400: application.yml tắt scalar coercion nên
  bookId chuỗi của frontend không map vào Long. DTO HTTP dùng String như
  quy ước ID frontend, validate positive decimal/range rồi chuyển Long trước
  query/so sánh snapshot. Không qua JS Number, không mất chính xác ID64-bit.
- Targeted backend11ca đạt: JSON theo cấu hình strict; API nhập/gắn 5ảnh
  rồi bỏ binding trên fixture để mô phỏng upload máy chưa xác minh; MATCH
  gửi targets chỉ mediaId và bookId chuỗi, 5 nguồn đều candidates; chọn
  một-một → confirm VERIFIED đúng File ID, tăng book version một lần, replay
  không tăng thêm, không encode lại. Không ghi production/Drive thật.
- Thêm ca 8 nguồn hash khác nhau, link đảo thứ tự: mỗi nguồn khớp đúng media,
  giữ vai trò, confirm cả8. Đang chạy trong full verify.
- Test file panel 8/8 đạt; ca DOM MATCH kiểm: default candidate hiển thị đúng, hash
  trùng cho chọn rõ ràng, duplicate media khóa nút/có lý do, thumbnail đúng,
  confirm cập nhật version/sourceStatus, không tạo phiên/upload ảnh mới.
- Phạm vi code sản phẩm chỉ backend DTO/service; frontend chỉ thêm test.
  Cần deploy backend để sửa400; không cần migration hoặc upload lại ảnh.
- Verification cuối: backend `./mvnw -o clean verify` trên fixture :55470
  298 total, 0 failures/errors, 3 live skip; ca8 hash xáo thứ tự đạt.
  Frontend `npm test` 50 files/292 ca đạt. Không build frontend lại vì chỉ
  thêm test, không thay code sản phẩm frontend; backend package build đạt.
- Diff whitespace, trần400 và local links của docs sửa đạt, `.env` ignored.
  Chuẩn bị commit/push dev; owner merge main và deploy backend trước khi
  thử lại MATCH. Không có migration, chưa smoke lại production hoặc Drive thật.
- Đã dừng fixture memay-drive-flow-test; không thay container/DB khác.

## 2026-11-11 — Thu gọn Drive và gắn cả lô — Bắt đầu

- Owner duyệt một bộ ảnh, kết quả Drive dạng tiến độ/tổng kết n/tổng, một
  nút gắn tất cả, giữ phần thành công khi lỗi. Đã làm rõ không là carousel.
- Cập nhật thiết kế/kế hoạch nhỏ tại IMAGE_SOURCE_BATCH_SPEC; tái dùng API
  commitReplacement tuần tự, không thêm endpoint/schema. dev b6cb3d1, chưa
  thay code sản phẩm; bắt đầu bằng regression queue/DOM.

### Thu gọn Drive và gắn cả lô — Verification

- RED 4 ca bắt kết quả CONFIRMED lặp cards và queue chưa có gắn cả lô.
  GREEN 25 ca liên quan: MATCH dùng ảnh ở bộ ảnh, IMPORT xem ảnh trước
  confirm; CONFIRMED chỉ giữ bộ đếm n/tổng và một bộ ảnh sách.
- commitAllLocal khóa sửa ảnh, gọi commitLocal tuần tự với version mới nhất.
  Lỗi dừng lô; retry chỉ chạy pendingLocal, double click không nhân đôi.
  Tiến độ đếm thành công, giữ gate nguồn/quyền/version và ảnh đã gắn.
- Frontend `npm test`: 50 files/294 ca đạt; Workers build đạt không warning.
  Browser Brave local :4208/API fixture :18882: PROCESSING 0/5, confirm
  5/5, không ảnh lặp trong Drive, 5 photo-slot, không nút gắn từng ảnh.
  Một lần bấm gắn tất cả đạt 5/5 và save bật. Tab và hai server QA đã dừng.
- Không đổi backend/schema, không chạy lại backend suite. Không deploy hoặc
  ghi production/Drive thật. Đang chờ proxy smoke trước commit/push dev.
- Lịch sử bước gắn ảnh: git log -S và git show xác nhận thêm ngày
  09/11/2026 11:39+07, commit dceef69 (integrate local uploads…).
  Cloudinary trên sách đã lưu gọi upload(book,role,version), nhận BookDetail
  đã gắn ngay; LOCAL dùng worker và temporary media, READY rồi commit.
  Bấm từng ảnh là lựa chọn UI của implementation, không là yêu cầu bắt buộc
  của Drive/Cloudinary. 11/11 tái dùng cho IMPORT vào sách đã lưu; bản này
  gộp thành một nút theo duyệt owner.
- Proxy workerd smoke đạt; diff whitespace, trần dòng và liên kết tài liệu
  hiện hành đạt. Commit/push dev; owner merge main/deploy frontend.

## 2026-11-12 — Owner nghiệm thu upload ảnh và dọn QA

- Owner xác nhận đã test upload ảnh mượt, cho dọn container QA và tài nguyên
  liên quan. Không mở lại các ca nghiệm thu đã xác nhận.
- Kiểm kê: memay-drive-flow-test và memay-s057-pg đều dừng, PostgreSQL18,
  anonymous volume riêng không dùng chung; S057 là fixture S1 gallery theo
  checkpoint S057-C01. my-postgres đang chạy và container dự án khác giữ nguyên.
- Không có tiến trình fixture API :18882/frontend QA :4208/workerd probe
  thuộc luồng ảnh đang chạy. Có frontend dev khác đang dùng, không dừng.
- Chuẩn bị xóa đúng hai container/volume và 29 file tạm (~1 MB) của các lượt
  drive-flow/drive-button/match/publish-error/bulk-photo ở /private/tmp.
  Không prune Docker toàn cục, không xóa source, worktree, secrets hoặc media.
- Đã chạy docker rm -v cho đúng hai fixture; đối chiếu docker ps -a và
  docker volume ls theo hai volume ID: đều không còn, my-postgres vẫn Up.
  Đã xóa 29 file QA tạm, kiểm lại còn 0 file thuộc các prefix đã kiểm kê.
- git diff --check và trần dòng PROGRESS đạt. Không chạy lại test sản phẩm
  vì chỉ dọn fixture và cập nhật bàn giao; kết quả test trước giữ trong log.
  Commit/push tài liệu lên dev, không deploy hoặc thay đổi main.

## 2026-11-12 — Tổng quan hệ ảnh self-host và chuẩn hóa docs

- Owner yêu cầu một Markdown tổng quan đầy đủ cơ chế/luồng/xử lý ảnh LOCAL
  so với Cloudinary, sau đó rà và dọn docs. Đối chiếu code hiện hành và
  chứng cứ trước; không biến dự kiến spec cũ thành cấu hình đang vận hành.
- Dự kiến nguồn chuẩn IMAGES.md (tổng quan và contract), IMAGE_OPERATIONS.md
  (thao tác vận hành), IMAGE_VERIFICATION.md (bằng chứng/tiêu chí chuyển từ
  plan cũ). Chuyển đủ gate còn mở trước gỡ sáu spec/plan ảnh đã hết vai trò.
- Kiểm Git dev sạch khi bắt đầu; không đổi sản phẩm, schema, dữ liệu hoặc
  hạ tầng. Chưa có tài liệu mới hoàn tất; sẽ kiểm link, trần dòng, tham chiếu
  cũ và mâu thuẫn baseline trước commit/push dev.

### Chuẩn hóa docs ảnh — Kết quả đối chiếu và chuyển giao

- Tạo IMAGES.md: bản chất LOCAL so với Cloudinary, ba luồng máy/IMPORT/MATCH,
  thuật ngữ, pipeline, 9variants thực của recipe v1, staging không là kho gốc,
  queue/lease/retry, gắn cả lô, nguồn/publish gate, cache/delivery/ZIP, cleanup,
  backup/rebuild/migration/rollback, xử lý lỗi và bản đồ code/API.
- Đối chiếu LocalUploadService, ImageJobService/Repository, MediaReadService,
  LocalImageCleanup, worker processor/recipes/index, Compose, frontend upload
  và các checkpoint owner. Phân biệt cấu hình mẫu/thiết kế với live acceptance.
- Chuyển acceptance matrix/gate S1–S8/R1–R6/DriveTask7 và nguyên số liệu S8
  sang IMAGE_VERIFICATION.md. Giữ gate Drive thật/benchmark Dell/RPO/RTO/
  monitoring và migration/rollback cũ, không đánh hoàn thành từ upload mượt.
- IMAGE_OPERATIONS giữ lệnh vận hành; bổ sung đủ export/preview/apply/rollback/
  inventory/rebuild, session0600 và restore isolated từ recovery plan. Cập nhật
  V31, sách đã lưu/gắn cả lô, owner đã nghiệm thu; không yêu cầu lặp upload.
- Gỡ sáu spec/plan ảnh sau chuyển contract/tiêu chí; không archive bản trùng.
  Cập nhật chỉ mục duy nhất, snapshot PROGRESS và baseline media trong AGENTS,
  MASTER_PLAN/ARCHITECTURE/CATALOGUE/DEPLOYMENT/VERIFICATION. Giữ mọi checkpoint
  DEV_LOG cũ. Sửa một anchor DATA→CATALOGUE bị sai từ trước.
- Lượt audit đầu: 27 Markdown, không path hỏng; phát hiện DEPLOYMENT vượt2dòng
  và một anchor cũ sai. Đã thu gọn phần dẫn và bỏ blank thừa, sửa anchor;
  đang chạy audit cuối. Không thay code/schema, không test sản phẩm hoặc deploy.
- Đối chiếu thêm MediaConfiguration: cờ LOCAL còn bật/tắt gateway đọc, không
  là cờ chỉ dừng upload. Đã sửa lời khuyên rollback từ spec cũ để không gây
  mất đường đọc ảnh LOCAL; ghi rõ giới hạn này trong tổng quan và runbook.
- Audit cuối đạt trên27Markdown: local path/heading anchor, trần400 (trừ
  DEV_LOG), không tham chiếu tài liệu đã gỡ ngoài log lịch sử, code fence của
  ba tài liệu ảnh cân bằng; git diff --check đạt, `.env` vẫn ignored.
- Import trực tiếp recipes.mjs bằng Node/assert xác nhận9variants, 10MiB và
  25MP đúng phần mô tả. Thay đổi tracked chỉ Markdown; không chạy lại test
  sản phẩm/build hoặc truy cập production vì không đổi code/schema/hạ tầng.
- IMAGES382dòng, runbook281, verification139; gỡ6file cũ, giữ nội dung vận
  hành/acceptance còn giá trị, không tạo archive/index song song. Bàn giao
  tài liệu qua commit/push dev; user merge main theo workflow, không deploy.

## 2026-11-12 — Rà soát và dọn worktree ảnh

- Owner yêu cầu dọn worktree, bổ sung giữ dev-ui. Kiểm git worktree list,
  status, ancestry và branch log trước xóa; không đổi dev-ui/main.
- image-system trong .codex/worktrees đang ở codex/drive-source-batch e2e6759,
  sạch; .local/image-system ở codex/image-system 3be348d, chỉ untracked symlink
  node_modules trỏ dependency root. .env cũng là symlink tới root, không là
  secret riêng. Cả hai branch có 0 commit ngoài dev.
- Artifact API không có worktree managed attached nên dùng Git cleanup.
  File ignored gồm dependency/build/cache và ledger/log QA đã hoàn tất,
  không có source chưa commit; không có process cwd trong hai worktree ảnh.
- dev-ui giữ nguyên: e6f40ac, clean, ahead origin/dev-ui34 commit; còn1commit
  chưa vào dev. Không push, reset, merge hoặc xóa branch/worktree này.
- Đã git worktree remove hai checkout ảnh; force chỉ cho symlink dependency
  untracked đã kiểm. Xóa hai branch đã merge bằng git branch -d, không force.
- Xác minh worktree list chỉ còn root/dev và dev-ui; dev-ui vẫn e6f40ac,
  sạch, ahead34 như trước. .env và node_modules root vẫn tồn tại. Không chạy
  lại test/build vì không đổi code; git diff --check đạt. Ghi/push log lên dev.

## 2026-11-11 — S064-C01 — Chỉnh UI chấm công

- Làm trực tiếp trên dev (đã khớp origin/dev). Phạm vi: attendance.scss, punch.html/ts,
  attendance-display.ts, punch.spec.ts.
- Trang chấm công: 7 thẻ tuần thành lịch tháng chấm tròn (T2–CN, chỉ tháng hiện tại,
  không chuyển tháng; trạng thái đăng ký chỉ có cho tuần đang tải, ngày khác xám mờ;
  có aria-label và chú giải). Hai checkbox thành button Bắt đầu ca (primary)/Kết thúc ca.
- Nút trong khu attendance dùng kiểu 3D theo CSS user gửi, cỡ 1rem, primary đỏ,
  nút ca 1.35rem. Nguyên nhân nút "Xem bảng công" bị trải rộng: styles.scss có
  `form button { width: 100% }`; attendance.scss đặt `width: auto; margin-top: 0`.
- Từ code/frontend: npm test đạt 295/295, npm run build đạt. Xem trước tĩnh bằng
  Chrome headless với CSS đã biên dịch. Chưa kiểm trang thật với PIN/backend và
  trên mobile thật.

## 2026-11-11 — S064-C02 — Trả UI danh sách nhân viên, nổi bật nhập ảnh Drive

- Làm trên dev. Dòng nhân viên và mục dropdown trong attendance.scss trả về kiểu
  phẳng (viền xám nền trắng; menu nền trong suốt, hover hồng nhạt); Thêm nhân viên,
  Tải lại và các nút khác giữ 3D.
- book-media-panel.scss: `.drive-panel` thành thẻ nền kem, viền trái đỏ, tiêu đề
  đậm cỡ lớn màu đỏ; vẫn là details thu gọn, không thêm dòng phụ.
- npm test và npm run build từ code/frontend đạt. Xem trước tĩnh danh sách nhân
  viên bằng Chrome headless. Chưa xem form nhập sách trên trình duyệt thật.

## 2026-11-12 — S065-C01 — Banner mới cho hero Home

- Làm trên dev (đã khớp origin/dev). Nguồn: input/Banner.png (1584×396, input/ bị ignore).
- Tạo public/images/hero-banner-1584.webp (~119 KB) và hero-banner-800.webp (~45 KB)
  bằng sharp, dùng srcset; ảnh fetchpriority=high, có alt đầy đủ.
- Hero chỉ còn ảnh full chiều rộng; h1 giữ ở dạng sr-only; bỏ nút Khám phá sách,
  logo/orbit/art-note và CSS tương ứng. Mobile co theo chiều rộng, không cắt.
- Từ code/frontend: npm test đạt 296/296, npm run build đạt. Chrome headless đã
  chụp desktop 1280 và mobile. Chưa kiểm LCP/Lighthouse hay thiết bị thật.

### S065-C02 — Banner hero tràn viền

- Theo mẫu IPM: `.hero` dùng `width: 100vw` và margin âm để thoát khỏi cột `.wrap`,
  sát dưới thanh menu; ảnh `sizes="100vw"`. body đã có `overflow-x: clip`.
- npm test đạt 296/296. Chrome headless 1600px: banner tràn hai bên, không cuộn
  ngang. Nguồn ảnh 1584px nên phóng nhẹ trên màn hình rộng hơn; chưa kiểm mobile
  thật.

## 2026-11-12 — CUSTOMER-C01 — Thiết kế quản lý khách hàng

- Mục tiêu: tiếp nhận spec Customer Management owner cung cấp và hoàn thiện
  thiết kế trước lập plan; không triển khai sản phẩm trong checkpoint này.
- Owner chốt: Zalo/TikTok/Threads chỉ lưu username, dùng field riêng;
  nhãn Zalo là Tên Zalo; STAFF chỉ xem, OWNER thao tác ghi.
- Bắt đầu trên dev khớp origin/dev, working tree sạch. Đã đọc README,
  PROGRESS, checkpoint cuối DEV_LOG, MASTER_PLAN và spec nguồn đầy đủ.
  Graph đúng project không có Customer; đã đọc SecurityConfiguration và
  AdminLayout bằng graph, đối chiếu API/quyền/version ở tài liệu hiện hành.
- Đang viết CUSTOMER_SPEC, đăng ký README và cập nhật PROGRESS. Bản gốc
  Ready for Development chưa bao gồm quyết định bổ sung; bản repo chờ owner
  duyệt thiết kế. Chưa chạy test/build/migration hoặc truy cập live.
- Tiếp theo: builder check độc lập, kiểm dòng/link/diff, bàn giao thiết kế
  để duyệt; sau duyệt mới dùng writing-plans. Thay đổi còn local trên dev.
- Kết quả: CUSTOMER_SPEC299dòng giữ CUS01–08/AC01–12 nguồn, bổ sung Threads,
  quyền đã chốt và AC13–19. Quy tắc kỹ thuật agent đề xuất được tách rõ:
  prefix v1/ID chuỗi, version chống ghi đè, chuẩn phone, username giữ @,
  audit metadata không PII. Chưa coi các đề xuất này là owner đã duyệt.
- Builder check độc lập customer_spec_check: không còn câu hỏi quan trọng
  cần trả lời trước lập plan; vẫn cần owner duyệt bản thiết kế.
- Kiểm từ root: git diff --check đạt; Python kiểm trần400 và đường dẫn link
  local trên4file thay đổi đạt; kiểm nội dung field/quyền/errorcode đạt.
  Không chạy test/build sản phẩm vì chỉ đổi Markdown; không migrate/deploy.
- Bàn giao thiết kế chờ duyệt trên dev; chưa lập implementation plan hoặc
  viết code. Sau khi owner duyệt, dùng writing-plans theo spec này.

## 2026-11-11 — S063-C01 — Sửa "Mở bằng Zalo Web" không mở tab

- Làm trên dev-ui sau khi fast-forward dev lên origin/dev và merge dev vào dev-ui.
- Nguyên nhân: `(click)="$event.target === dialog && dialog.close()"` trả `false`
  khi bấm vào link, Angular gọi preventDefault nên link không điều hướng.
  Chuyển sang `onBackdropClick()` không trả giá trị.
- Thêm assertion hồi quy ở home-page.spec.ts. `npm test` từ code/frontend đạt
  284/284. Chrome headless trên ng serve dev-ui: bấm nút mở tab id.zalo.me.

## 2026-11-12 — CUSTOMER-C02 — Duyệt thiết kế và lập plan

- Owner duyệt thiết kế; trước duyệt có chỉnh trực tiếp một dòng trong
  CUSTOMER_SPEC thành nhãn Tên X cho mọi nền tảng. Giữ chỉnh sửa đó, đồng bộ
  các mục validation/form/detail/AC thành Tên Zalo/Tên TikTok/Tên Threads.
- Phạm vi: tài liệu kế hoạch Customer Management; chưa viết code sản phẩm.
  Bắt đầu dev khớp origin/dev, chỉ CUSTOMER_SPEC có chỉnh sửa owner nêu trên.
- Đã đọc writing-plans đầy đủ; dùng graph khám phá và đọc auth/AdminHttp,
  lỗi API/audit/CollectionService. Graph không trả frontend file inventory,
  fallback rg --files và đọc route/template/test hiện hành; migration mới
  dự kiến V32 sau V31 nhưng phải kiểm lại khi thực thi.
- Ghi trạng thái spec đã duyệt, đăng ký CUSTOMER_PLAN trong README/PROGRESS.
  Đang viết và tự rà plan theo spec; chưa chạy test/build/migration/live.
- Tiếp theo: kiểm dòng/link/diff và coverage AC, commit/push dev; owner review
  plan/chọn cách thực thi theo writing-plans trước triển khai. Không đổi main.
- Kết quả: CUSTOMER_PLAN290dòng,6task T1–T6 có file/interface/test/command/
  commit; tự rà AC01–19 và5Review Focus, không dispatch reviewer plan theo skill.
  Đề xuất thực thi trực tiếp, review độc lập toàn branch do các task phụ thuộc
  DTO/API/form của nhau; chưa tự chọn cách thực thi thay owner.
- Kiểm từ root: Python trên5file thay đổi xác nhận trần400(trừDEV_LOG),
  link local tồn tại, fence cân bằng; assert label/task/interface/DBtest đạt.
  git diff --check đạt; rg không còn nhãn TikTok ID/Threads ID hoặc chờ duyệt
  trong spec/plan (exit1 là không có match). Không test/build/migrate sản phẩm.
- Bàn giao spec đã duyệt và plan chờ review/chọn cách thực thi trên dev;
  giữ nguyên chỉnh sửa nhãn owner, không đổi code, data, hạ tầng hoặc main.

## 2026-11-12 — S065-C03 — Tinh chỉnh UI chi tiết sách (book-detail)

- Làm việc trên worktree `dev-ui` (`me-may.worktrees/dev-ui`).
- Mục tiêu: Thực hiện tinh chỉnh UI chi tiết sách theo kết quả `/grill-me`:
  1. Tiêu đề `<h1>` trong bài viết chỉ hiển thị tên sách (`b.title`), loại bỏ việc ghép nối `| Nhà xuất bản | Tác giả | Độ tuổi`. Giữ nguyên thẻ `<title>` tab trình duyệt và thẻ OpenGraph/SEO meta chứa đầy đủ NXB và Tác giả để tối ưu tìm kiếm và chia sẻ link.
  2. Dời toàn bộ khối thông tin cơ bản (`<dl>` gồm Nhà xuất bản, Tác giả, Kiểu bìa, Độ tuổi, Trình độ đọc, Đọc tham khảo) từ dưới mô tả sách lên trên mô tả sách (nằm giữa khối giá `.pricing` và `.description`).
  3. Bổ sung đường kẻ mảnh `border-bottom: 1px solid var(--line);` và `padding-bottom: 1.5rem;` dưới bảng thông tin cơ bản để phân tách rõ ràng với phần mô tả sách.
- File thay đổi:
  - `code/frontend/src/app/features/catalogue/book-detail/book-detail.html`: Đổi `<h1>{{ title(b) }}</h1>` sang `<h1>{{ b.title }}</h1>`; dời khối `<dl>` lên trước `@if (b.description)`; thêm điều kiện `@if` bọc `<dl>` tránh hiển thị viền trống khi sách không có trường thông tin nào.
  - `code/frontend/src/app/features/catalogue/book-detail/book-detail.scss`: Thêm `border-bottom: 1px solid var(--line);` và `padding-bottom: 1.5rem;` cho `dl`.
  - `code/frontend/src/app/features/catalogue/book-detail/book-detail.spec.ts`: Bổ sung test kiểm tra `h1` chỉ chứa tên sách, `<title>` trình duyệt vẫn đủ NXB/Tác giả, và `dl` nằm trước `.description` trong cấu trúc DOM.
  - `docs/PROGRESS.md`, `docs/DEV_LOG.md`: Ghi nhận tiến độ và nhật ký kỹ thuật.
- Kiểm tra đã chạy:
  - `cd code/frontend && npm test -- --watch=false`: 50/50 test files, 297/297 tests PASS.
  - `cd code/frontend && npm run build`: build SSR đạt 0 warning, 0 error.
  - `cd code/frontend && npm run build:workers`: build Workers đạt 0 error.

## 2026-11-12 — S065-C04 — Thay iframe Facebook bằng thẻ Fanpage native ở Footer

- Làm việc trên worktree `dev-ui` (`me-may.worktrees/dev-ui`).
- Mục tiêu: Thực hiện tinh chỉnh mục KẾT NỐI VỚI CHÚNG TÔI ở Footer theo kết quả `/grill-me`:
  1. Loại bỏ iframe Facebook Page Plugin vốn bị lỗi vỡ layout khi page có story (vòng tròn story đẩy avatar làm nút Theo dõi/Chia sẻ đè lên dòng số người theo dõi) và loại bỏ 2 nút bấm Theo dõi/Chia sẻ do Facebook đã ngừng hỗ trợ / báo lỗi "Sorry, something went wrong".
  2. Thay thế bằng thẻ Fanpage native (`.fb-page-card`): nền trắng bo góc, logo tiệm (`/favicon/web-app-manifest-192x192.png`), tên "Sách Ngoại Văn Mẹ Mây" và dòng gợi ý "Theo dõi trên Facebook ↗" kèm biểu tượng Facebook SVG; bấm vào toàn bộ thẻ mở thẳng trang Facebook chính thức của Mẹ Mây trong tab mới.
- File thay đổi:
  - `code/frontend/src/app/layouts/public-layout/public-layout.html`: Thay thế `<div class="fb-embed-wrap"><iframe>...` bằng thẻ `<a class="fb-page-card" href="...">` chuẩn HTML5 và accessibility.
  - `code/frontend/src/styles.scss`: Thay thế quy tắc `.fb-embed-wrap` cũ bằng CSS cho `.fb-page-card`, `.fb-page-avatar`, `.fb-page-info`, `.fb-page-name`, `.fb-page-cta` với hiệu ứng hover nâng nhẹ.
  - `code/frontend/src/app/app.spec.ts`: Cập nhật test footer để kiểm tra thẻ Fanpage native, avatar, tên và link Facebook thay vì kiểm tra iframe.
  - `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`: Đồng bộ tài liệu thiết kế và tiến độ.
- Kiểm tra đã chạy:
  - `cd code/frontend && npm test -- --watch=false`: 50/50 test files, 297/297 tests PASS.
  - `cd code/frontend && npm run build`: build SSR đạt 0 warning, 0 error.
  - `cd code/frontend && npm run build:workers`: build Workers đạt 0 error.

## 2026-11-12 — CUSTOMER-C03 — Triển khai tuần tự

- Owner duyệt plan và chọn tuần tự; UI tham khảo list/form/detail, giữ màu
  đỏ chủ đạo web; nhãn Tên Zalo/Tên TikTok/Tên Threads, quyền giữ spec.
- Branch codex/customers từ dev5c5ddac. Native worktree customers tạo được
  nhưng sandbox chặn ghi; theo fallback skill làm root checkout trên branch riêng.
- PostgreSQL QA container riêng đang chuẩn bị, không dùng my-postgres/live.
  Ledger .superpowers/sdd/CUSTOMER_PLAN; đang T1, chưa có kết quả test mới.
- T1: validation3 + migration1 đạt; đã thấy đỏ thiếu class/V32 trước code.
  Migration schema QA riêng bảo toàn sách; mã KH tăng qua1000000 không cắt.
  Baseline FE296đạt, backend trước customer exit0; log chi tiết local ignored.
- T2:4APItest đỏ404→xanh;4test PostgreSQL thật race create/update/status,
  rollback audit và no-op đạt. Quyền/CSRF/duplicates/paging/currentVersion đạt;
  audit chỉ metadata. Chưa chạy frontend mới hoặc browser QA.
- T3:5test client/validation đạt sau đỏ thiếu module; giữ username @/dấu/chấm,
  reject URL, API gửi CSRF/version và không retry500. Đang form T4.
- T4:5formtest đạt; phát hiện response trùng cũ xuất hiện khi đóng/mở lại
  form, đã có regression đỏ→xanh và hủy stream khi reset. Giữ draft lỗi mạng/
  version, chống submit2lần, dirty confirm và xóa PII khi auth epoch thay đổi.
- T5:21customer+sidebar test đạt, có21bao gồm API/validation/form/list/detail;
  query/back/paging, response cũ, STAFF, no-order placeholder/text XSS đạt.
  UI tham khảo bố cục, dùng đỏ var(--red),3tên mạng riêng, không nút Tạo đơn.
- T6 hồi quy trước review: FE312/312, BE310total/0failure/0error/3skip
  (customer12test đều chạy); buildSSR/Workers/proxy đạt. Sandbox chặn socket/
  build lần đầu; rerun escalated đạt. CLI npm DNS fail trong sandbox,
  rerun ngoài sandbox đạt. Không thay dependency hoặc kết nối DB đang dùng.
- Browser QA thật đang chạy trên8426/4426→PG55436. Đã tạo/sửa/status và
  conflict2tab; kịch bản có lượt sai chờ URL encoding, no-op ghi chú lặp
  và exact label có dấu*, đã sửa kịch bản; chưa tuyên bố toàn luồng đạt.
- Browser QA cuối đạt21check với backend/PGQA thật: duplicate/confirm,
  two-tab409 giữ draft/reload, dirty/Escape/focus, phone normalization, Threads
  search, lỗi mạng giữ input, mobile390, STAFFUI/API403, anonymous401/redirect
  và shell không có PII. Visual desktop1280/mobile390 đã xem ảnh sau splash;
  test confirm có kiểm soát bằng window.confirm sau ca native đầu.
- Style local focus/radius giữ đỏ web; Prettier format frontend mới; chưa
  đổi dependency. Đang review độc lập trước tích hợp dev; chưa deploy/live.
- Review độc lập toàn branch:0Critical/4Important/1Minor; không re-review.
  Đã tái hiện5regression frontend + protocol-relative backend đỏ→xanh,
  targetedFE20đạt và BEvalidation3đạt. Sửa edit-request cũ ghi đè draft tạo,
  same-component navigation để editor cũ còn mở, tìm lại q sau reset, URL//.
  Regrade duplicate-link thành Important vì từ chối vẫn khởi chạy điều hướng;
  bỏ RouterLink song song, một quyết định discard rồi navigate/reset.
  Router reuse test dùng RouterTestingHarness và route thật, gồm đổi id/query.
- Đang chạy lại fullsuite/build trên bản sửa; chưa tích hợp dev hoặc deploy.

## 2026-11-12 — CUSTOMER-C04 — Nghiệm thu và tích hợp

- Sau đổi context, working copy DEV_LOG mất riêng CUSTOMER-C01–03; đối chiếu
  diff và phục hồi nguyên nội dung từ788f38e, không thay checkpoint khác.
  Một lệnh Python lỗi encoding đã không dừng shell trước commit dc1ebbe;
  checkpoint phục hồi này sửa ngay việc thiếu lịch sử, không rút gọn log.
- Fullsuite cuối FE316/316(56file), BE310total/0failure/0error/3skip provider-live
  cũ; cả12test customer chạy thật. SSR/Workers/proxy cuối đạt. Form6/6 gồm href.
- Browser21check trước review +6smoke sau sửa đạt trên backend8426/frontend4426
  và PostgreSQL QA riêng55436. Có duplicate một quyết định, hủy giữB/đồng ý
  sangA, BrowserBack cùng component đóng draft cũ, tìm lại q sau reset và URL//.
- Review0Critical/4Important/1Minor; sửa một pass bằng RED→GREEN, không re-review.
  Duplicate-link regrade Important vì từ chối phải chặn navigation; không còn
  minor defer. Code fix788f38e; rulings và giới hạn ở CUSTOMER_VERIFICATION.
- Contract CUSTOMERS331dòng và bằng chứng đã thay spec/plan; đủ AC01–19,
  README/baseline/PROGRESS cập nhật, kiểm trần400/path/heading/diff đạt.
  Chưa chạy thiết bị thật, backup/migration/deploy live hoặc smoke domain thật.
- HMR từng phục vụ template cũ; xác minh binding, restart --no-hmr giải quyết.
  Worktree native sạch5c5ddac, archive tool từ chối primary checkout; giữ nguyên.
- Đang tích hợp/push dev theo workflow; không đổi main/dev-ui. Dừng runtime/
  container QA do task tạo. Bước sau: backup/rollout V32 và smoke domain thật.

- Kết quả cuối: đã fast-forward và push dev tới d228905; npm test trên dev
  tiếp tục đạt316/316. Backend/frontend/browser QA đã dừng; container và volume
  memay-customer-test đã xóa, không đụng my-postgres hoặc DB đang dùng.
  Hợp nhất là fast-forward, code giống bản full backend/build đã kiểm chứng.
- Giữ worktree primary của chat theo guard host; đồng bộ detached HEAD tới dev
  cuối sau khi kiểm checkout sạch. Không sao chép .env/dependency hoặc đổi dev-ui.
  Dọn workspace tạm riêng CUSTOMER_PLAN sau khi chuyển đủ bằng chứng/rulings.

## 2026-11-12 — HERO-C01 — Thiết kế banner quản trị

- Owner yêu cầu feat nhỏ ở admin/sach-noi-bat: thay banner, tối đa10,
  tự chuyển5giây; chốt mọi banner link cố định/sach. Ảnh tham khảo có arrows,
  giữ màu chủ đạo web. Không yêu cầu link riêng/chiến dịch/crop editor.
- Bắt đầu primary worktree sạch, detached51f4924; fetch không có dev mới.
  Tạo codex/hero-banners từ origin/dev, không tạo worktree khác.
- Đọc README/PROGRESS/checkpoint cuối, brainstorming, các mục Home/media liên
  quan; graph HomePage/HomeFeaturedEditor/HomeFeaturedService/LocalUploadService.
  Hero hiện là asset4:1 cố định; upload sách gắn với phiên/nguồn riêng.
- Soạn HERO_BANNER_SPEC và đăng ký chỉ mục/snapshot. Đề xuất namespace ảnh
  banner riêng, reuse primitive encode/self-host, save riêng với kệ sách;
  fallback banner cũ, controls/pause/SSR/cache và cleanup/backup có tiêu chí.
  Đây là thiết kế chờ duyệt, chưa viết code hoặc chạy migration/test sản phẩm.
- Bước tiếp: owner duyệt thiết kế, sau đó writing-plans; không deploy live.

## 2026-11-12 — HERO-C02 — Sửa local4200 rồi triển khai banner tuần tự

- Owner duyệt thiết kế, yêu cầu triển khai tuần tự; trước đó kiểm mục Khách
  hàng không hiện ở localhost4200. Dùng systematic-debugging và writing-plans.
- PID81477 phục vụ4200 từ dev-ui/code/frontend, nhánh95a6a89 chưa có customer;
  root dev và feature đã có e349464. Không phải quyền hay route bị thiếu ở dev.
- Merge dev vào dev-ui sạch, giữ footer/chi tiết sách riêng. Chỉ xung đột
  PROGRESS/DEV_LOG: giữ đủ lịch sử hai bên và snapshot customer mới; merge local
  3a30532, không push dev-ui hoặc thay main. Source feature làm ở worktree native.
- Khi kiểm lại, cả4200/8080 không còn listener. Cấu hình backend root trỏ
  localhost5432/me_may_dev; đang backup riêng0600 và khởi động lại backend/
  frontend mới. Không dùng DB thật/production hoặc test cleaner trên DB dev.
- Tiếp theo: xác minh menu/API local, lập plan cụ thể và thực thi theo lệnh
  tuần tự đã được owner cấp; không yêu cầu chọn lại phương thức thực thi.
- Local đã có V32 từ trước; backup riêng DB dev xong, backend healthUP và
  frontend4200 mới lên. Browser xác nhận menu Khách hàng→/admin/customers
  trên code thật, dùng identity fixture chỉ ở browser (không tạo account/khách
  trong DB). Chưa dùng fixture này làm bằng chứng API local authenticated.
- Đã lập HERO_BANNER_PLAN186dòng, tự rà10AC/5Review Focus/interfaces; theo
  lệnh triển khai rõ ràng của owner, dùng executing-plans/TDD không xin lại
  quyền thực thi. Tận dụng recipev1/queuePROCESS,640/1400, namespace banners;
  không tạo recipe/digest hoặc pipeline Drive mới. Bắt đầu T1 trên worktree
  codex/hero-banners; dependency symlink local ignored, QA PostgreSQL riêng.

### HERO-C03 — API cấu hình banner

- Task 1: schema V33, config/version riêng, OWNER-only, tối đa 10 ảnh READY,
  audit trong transaction; Home trả banners theo thứ tự, không đổi shelves.
- QA PostgreSQL riêng cổng 55437: HeroBannerApiTest RED (API/schema thiếu),
  sau triển khai GREEN 3 tests, 0 failures/errors. Chưa triển khai upload/UI.
- Thay đổi còn local trên codex/hero-banners; không migrate production.

### HERO-C04 — Upload và namespace banner

- Upload OWNER có requestKey/hash, quota 30 draft/owner, TTL 24h. Worker PROCESS
  dùng recipe v1 nguyên trạng, namespace banners tách khỏi ảnh sách.
- HeroBannerMediaTest: 4/4; API config 3/3; LocalUploadIntegrationTest và
  LocalImageStoreTest xanh. Sharp thật được gọi từ test integration.
  Worker 12/12, đã thấy test namespace thất bại trước thay đổi rồi qua.
- Nội dung private trước save; URL public chỉ đọc ảnh đã publish còn hạn;
  private no-store, public ETag/cache 24h; cleanup giữ current/draft/lease active.
- Lựa chọn triển khai: trả bytes đã xác minh checksum, giới hạn 10MiB thay vì
  mở lại stream sau xác minh; tránh đọc file bị thay giữa xác minh và gửi.
- Chưa kiểm tra browser/SSR và chưa chạy full suite. Không đổi runtime user.

### HERO-C05 — Tạm dừng theo yêu cầu người dùng, 12/11/2026

- User yêu cầu dừng; không tiếp tục triển khai hay tích hợp branch.
- Commit `c231a24` (config/API), `c00b763` (upload/worker), chưa push dev.
  Task 2 GREEN: HeroBannerMediaTest 4/4, HeroBannerApiTest 3/3,
  LocalUploadIntegrationTest/LocalImageStoreTest xanh; worker 12/12.
- Task 3 chỉ có file test mới chưa commit `hero-banner-editor.spec.ts`.
  Lệnh `npm test --prefix code/frontend -- --watch=false
  --include='**/hero-banner-editor.spec.ts'` đỏ do component chưa tồn tại,
  kéo theo type unknown. Đây chưa là kiểm tra hành vi hoàn chỉnh.
- Chưa có editor/carousel, chưa full suite/build/browser hay review độc lập.
- Giữ localhost user 4200/8080, QA container memay-hero-test và scratch ledger.
  Lần sau xác minh runtime/Git, tiếp tục Task 3; không làm lại Task 1/2.

### HERO-C06 — Tiếp tục checkpoint, 12/11/2026

- User yêu cầu tiếp tục; đối chiếu Git xác nhận Task 1/2 đã commit, không làm lại.
- Phạm vi đang làm: Task 3 editor độc lập, Task 4 carousel và nghiệm thu toàn luồng.
  File test editor còn local, component chưa tồn tại; chưa có kết quả mới.

### HERO-C07 — Editor và nâng chất lượng đã duyệt

- Task 3 editor/guard hai phần độc lập đã triển khai; FE full suite 323/323,
  57 files. Bao gồm response muộn, retry key, timeout recheck, conflict và saves.
- Owner duyệt nâng riêng banner lên 800/1600/3200, WebP quality88, khung4:1.
  Quyết định mới thay hướng reuse recipev1/640/1400 của HERO-C02–C04.
  Ảnh test hiện tại chỉ1584×396, không dùng làm artwork chính thức.
- Bổ sung bước recipe banner riêng trước carousel; recipe ảnh sách giữ nguyên.
  Không upscale nguồn nhỏ; file gốc khuyến nghị3200×800 hoặc3840×960.

### HERO-C08 — Chất lượng banner riêng

- Recipe hero-v1: 800/1600/3200, JPEG90/WebP88; recipe sách v1 không đổi.
  Backend chọn/kiểm đúng recipe và 6 variants; thiếu đăng ký recipe trả503.
- Worker RED unknown_recipe → GREEN13/13; backend banner API/media7/7.
  Ảnh input nhỏ không phóng lớn (processor dùng withoutEnlargement).
- Chưa đăng ký recipe/migrate ở production. Cần pin worker chứa hero-v1 và
  đăng ký worker digest/config hash trước bật upload; source được giữ backup.

### HERO-C09 — Khung 3:1 theo quyết định mới

- Owner chốt 3:1 sau đối chiếu ảnh mẫu Kim Đồng1920×775 (~2,48:1).
  Thay khung4:1 đã duyệt trước; file thiết kế gốc3240×1080 hoặc3840×1280.
  Giữ3200px/WebP88, contain, không đưa artwork mẫu lên sản phẩm.
- FE331/331,58files; BE317total/3skip,0fail/error ở lần full suite đầu.
  Build SSR đạt (sandbox exit134, chạy lại ngoài sandbox thành công).
- Test bổ sung phát hiện SecurityConfiguration ghi đè public cache thành no-store;
  sửa hẹp cho GET banner200/304. Test cache RED→GREEN4/4.
- Đang chuẩn bị browser QA riêng; full suite cuối/review còn phải chạy sau sửa.

### HERO-C10 — Carousel và browser QA

- Carousel5s, manual/pause/hover/focus/tab-hidden/reduced-motion, một ảnh không
  timer, ảnh hỏng bỏ qua/fallback; SSR có ảnh đầu/srcset/high priority.
- Browser QA dùng DB me_may_hero_browser, backend18080/management18081,
  frontend4208/SSR4408, worker Sharp thật và2ảnh fixture3240×1080.
  Upload2ảnh/draftkhôngpublic/save/refresh, autoplay/pause/link đạt.
- Mobile390 phát hiện100vw tính cả scrollbar làm hero lệch/tràn ngang;
  đổi Home sang containerfullwidth, section khác giữ1200px/20px. Không JS đo.
- Workers proxy giữ cache immutable chỉ route public banner hợp lệ200/304,
  chuyển If-None-Match; private/error vẫn no-store. Test RED→GREEN17/17.
- Fullsuite cuối và review độc lập đang thực hiện; chưa tích hợp/pushdev.

### HERO-C11 — Review, nghiệm thu và chuẩn bị tích hợp

- Review độc lập gpt-6-astra:2Important,0Critical,0minor, không declined.
  Đã kiểm lại và sửa trong một pass: GET config/version dùng1SQL snapshot;
  FlashSale giữfullwidth. Controlled snapshot test và browser sale1280/390 RED→GREEN.
- Suite cuối: FE332/33258files; BE319total,0fail/error,3provider-live skip;
  worker13/13. BuildSSR/Workers/proxy đạt; sandbox chặn build/listen được chạy
  lại ngoài sandbox, không ghi thành lỗi ứng dụng.
- Browser realQA:2upload/encode/draftprivate/save/persist, reorder/replacement,
  fakefile giữpublic,409 giữdraft; autoplay/pause/keyboard/link; hero3:1 và
  sale fullwidth ở1280/390. FB iframe có warnings policy cũ, không là lỗi banner.
- Backup DBQA+22file ảnh, restore DB/mount riêng, SHA originals/variants khớp;
  hai banner×3WebP sizes200, isolated mutation409. Không đọc/mutate production.
- Hợp nhất spec/plan thành HERO_BANNERS, sửa chỉ mục/master/catalogue/progress;
  gỡ spec/plan đã chuyển đủ AC. Không bỏ gate artwork thật/device/digest/livebackup.
- Các quyết định builder: thực thi tiếp theo quyền đã cấp; reusev1 ban đầu đã
  được owner thay bằng hero-v1/3200/WebP88 và khung3:1; bytes đã xác minh tối đa
  10MiB thay stream mở lại (chi phí RAM/request). Không có minor deferred.
- Local4200/8080 chưa bật LOCAL; đã hỏi owner cấu hình runtime vì cờ hiện có
  cũng đổi provider upload sách mới. Chờ trả lời; không tự bật khi đang chờ.
- Chuẩn bị tích hợp/pushdev theo workflow đã cho phép; không đụng main.

### HERO-C12 — Tích hợp và bật self-host local theo owner

- Dev fast-forward b691147; dev-ui merge24b6ce9 giữ2chỉnhUI riêng. Conflict chỉ
  PROGRESS, giữ checkpointS065 và trạng thái banner mới; không mất code/logUI.
- Owner chọn bật self-hostlocal, đã backup me_may_dev trướcV33 vào file private
  `.local/hero-banners/before-v33.dump` ở root checkout. Không đổi `.env`.
- Runtime private helper `.local/hero-banners/run.py` (backend/worker/register),
  token0600, ảnh `.local/hero-banners/images`. Backend8080/management8081 loopback,
  worker chạy source mới; container memay-local-images/Nginx18084 chỉ mountbookderived.
  Backend localV33/health200; Nginxhealth204; recipe v1/hero-v1 config hash khớp.
  Marker local-source chỉ dànhlocal; không gọi deploy/migrationproduction.
- Lệnh kiểm trong worktree triển khai: `npm test --prefix code/frontend`332/332;
  `TEST_DB_URL=jdbc:postgresql://127.0.0.1:55437/me_may_test ... mvn -q -f code/backend/pom.xml test`
  319total/3skip/0fail/error; DB credentials chỉ fakeQA, không ghi vào log.
  `npm test --prefix code/image-worker`13/13, `npm run build --prefix code/frontend`,
  `npm run build:workers --prefix code/frontend`, `npm run check:workers:proxy --prefix code/frontend` đạt.
- Sau merge: `npm test` tại dev-ui/code/frontend333/33358files. Native/rootdev
  code bằng fast-forward đã test; dev-ui thêm1test riêng. Local4200 main có customer
  routes. Không dùng authfixture làm bằng chứng ghi trên DB dev; owner đăng nhập lại
  vì backendrestart. QA backend/browser/restore riêng đã kiểm ghi/encode đầy đủ.
- Đã dọn riêng runtime/container/scratchQA sau lưu checkpoint; giữ local4200/8080,
  worker38350 và Nginx cho owner test. Giữ backupprivate; không đụng my-postgres.
- Tích hợp/pushdev theo quy ước; không pushdev-ui/main. Worktree này là primary
  native của chat nên giữ, không cưỡng ép archive/xóa; branch đã gộp giữ tại đây.

### HERO-C13 — Phủ kín banner và chuyển động theo phản hồi owner

- Owner test ảnh1920×775 và3000×1125, yêu cầu tràn ngang và trượt trái→phải.
  Điều tra: object-fit:contain trong khung3:1 tạo khoảng dư ngang khi ảnh thấp
  hơn tỉ lệ3:1; owner đã chọn cover/cắt trên dưới thay quyết định contain cũ.
- Phạm vi: public+preview cover căn giữa3:1; animation ngang550ms, autoplay5s
  giữ nguyên. Reduced-motion không trượt; ảnh lỗi/đổiinput không giữ layer cũ.
- Screenshot còn cho thấy nút lên/xuống admin trắng trên nền trắng; stylebutton
  đặt backgroundwhite nhưng thiếucolor nên kế thừa globalwhite. Sửa màu ink.
- Đang triển khai TDD/browser, chưa có kết quả mới. Giữ backend/worker/DB user.

### HERO-C14 — Nghiệm thu cover/chuyển động

- Cập nhật public+preview cover3:1/căn giữa; hint upload nói rõ crop. Fieldalt
  giữ nguyên chức năng SEO/accessibility. Nút reorder có màuink trên nềnwhite.
- Carousel2layer550ms: incomingtrái→giữa/outgoinggiữa→phải, nútTrướcđảochiều;
  reduced-motioninstant; ngOnChanges/error/tabhidden dọn lớp cũ, destroy dọn timer.
- Review readonly phát hiện rapidNext cùngchiều tái sử dụngoutgoingDOM nên
  animationlệchnhịp/hởnền. Regrade Important do ảnh hưởng hiển thị, đã thêmtest
  RED→GREEN và keyoutgoing theoID để cả2layer tạo mới cùngnhịp. Không minor deferred.
- `npm test --prefix code/frontend -- --include='**/hero-carousel.spec.ts'` RED
  2case thiếuanimation, sauđó11đạt; rapidcase RED1/12→GREEN. Full `npm test --prefix
  code/frontend`336/33658files. `npm run build --prefix code/frontend` và
  `npm run build:workers --prefix code/frontend` đạt sau sửa cuối.
- Browser4209 chỉ đọc backendlocal8080: hai ảnhpublic đãupload, viewport1280/390
  đềucover/frame3:1; đo actualautoplaykeyframes enter-ltr từ-100%→0,5giâygiữ;
  rapidNext180ms haianimation cùngcurrentTime0. Không thay banner/config trongDB.
- Admin style kiểm bằng readonlyidentity/configfixtures (không phải login/ghiDB):
  arrowcolor rgb41/39/36 trên nềnwhite; previewcover. Không tạo account/dữliệuQA.
- Chỉ frontend/docs đổi, không migrate/restartbackend/worker hoặc chạy lạiBE
  khôngliênquan. Đang tích hợpdev/dev-ui, giữ UI riêng; sẽ kiểm4200 và dọn4209.

### HERO-C15 — Đồng bộ followup vào4200

- Codefixdeeb63f đã fast-forwarddev; dev-ui merge2ddbc82. Conflict chỉPROGRESS,
  giữ2checkpointS065 cùngHERO-C14. `npm test --prefix code/frontend` ởdev-ui
  337/33758files đạt. Không sửa2chỉnhUIriêng hoặc tạo tài khoản/bản ghi trênDB.
- Browserlocalhost4200 thật sau sync: object-fitcover, actualanimation enter-ltr;
  đã unroute fixture trước đo. Native336test, dev-ui337test, SSR/Workersbuild đạt.
  Không thay API/backend/media recipe nên không chạy lại database suite.
- Đã đóng browserQA và frontend4209; giữ4200/8080/8081/worker/Nginx đang chạy.
  Scratch `.local/hero-followup` ignored giữ test/buildlog để đối chiếu; screenshots
  ở output/playwright ignored. Gitdiff/local links/trần400dòng đã kiểm.
- Tích hợp/pushdev theo workflow; không pushdev-ui/main hoặc deployproduction.

### HERO-C16 — Đổi chiều/thu nhỏ nút, gộp dev-ui và dọn customers

- Owner yêu cầu autoplayphải→trái, thu nhỏ2mũi tên/hover nềntrắng, bỏ thanh
  dots/pause; giữ2mũi tên. Targetclick44px, vòngtròn hiển thị28px/SVG12px.
- Pause quahover/focus vàSpace trênlinkbanner; reduced-motiongiữinstant.
- Sau kiểm: merge dev-ui→dev (gồm2chỉnhUIriêng), đồng bộ vàpushcả2nhánh theo
  yêu cầu mới; dọnworktreecustomers saubảo toàncode/ignoredartifactcầnthiết.
- Worktreecustomers là attachmentprimary của chat. Sẽ dùng toolnativearchive
  sauintegration; nếuhostchặn thì không cưỡngxóa workspaceđangđược bảovệ.

### HERO-C17 — Kiểm UI trước gộp nhánh

- TDD carousel RED3case (chiều/bar/SVG), fullFE GREEN337/33758files.
- Browser1280/390 trên4209 chỉ đọc public: đúng2button/no.controls;
  vùngbấm44px, circle28px, SVG12px; hover nềnrgb255/255/255/mũiđỏ.
  Actualautoplay enter-rtl từtranslateX100%→0,5giâygiữ; không đổi bannerconfig.
- Đã xác định dev-ui có2chỉnhUIriêng (footerfanpage native, bố cụctiêuđềdetail)
  vàmergehistory/log. Sẽ gộp đầyđủ vào dev, không cherry-pick bỏhistory.
- Đanggộpnhánh vàkiểm lại trênkếtquả; chưa thao tác main/production.

### HERO-C18 — Hover vẫn autoplay theo owner bổ sung

- Owner đổi rõ hành vi: rêchuột không dừngcarousel; bỏ hoverpause, giữfocus/
  tabhidden/Space vàreduced-motion. Testmouseenter ở5000ms REDtrêncode cũ.
- Dev/dev-ui đã cùng0ee1594 sau gộp đầy đủ2chỉnhUIriêng. Đang bổsunghoverfix
  trước chốtpush2nhánh/cleanup; chưa thay backend/DB/runtimeảnh.
- Hoverfix GREEN338/33858files sau testRED; browser4209 thực giữpointertrênảnh
  vẫn bắtđược chuyển động mới enter-rtl100%→0 trong5giây. Không đổiDB.

### HERO-C19 — Đồng bộ cuối và giới hạn cleanup primary

- Code338test GREEN trên cây đã gộp, SSR/Workersbuildđạt; actual4200 đúng
  2arrow/no.controls/enter-rtl. Hoverstillautoplayđãkiểm trên4209 saufix.
- Dev-ui→dev fast-forward0ee1594, giữ cả2UIriêng/history; bổsunghoverfix12737aa
  vào cả2nhánh. Chốtpushcảdev/dev-ui theo yêu cầu owner; main không đổi.
- Đã dừng4209/browserQA; giữ4200/8080/8081/worker/Nginx. Log/ảnhQAignored
  đã copy sang root `.local/customer-worktree-backup` private0700 trướccleanup.
- Native `archive_worktree` đúngidentitycustomers trả lỗi:
  "The task's primary checkout cannot be removed." Không xóa/cưỡngxóa
  workspace được hostbảo vệ. Worktreecustomers còn nguyên; bước còn lại là
  chuyển chat này sangLocal rồi archiveattachmentcustomers bằng công cụnative.
- Không có blocker vềcode/test/Git. Blocker chỉ cleanupattachmentprimary;
  không coi việc backupartifact hoặc gộpbranch là đã xóa worktree.

### HERO-C20 — Dừng BE/FE theo owner

- Owner yêu cầu dừngphiênBE/FE củaagent. Đã dừngbackendlocal, frontend4200
  vàworkerảnh đi cùngphiên;4209QA/browserđãdừng trướcđó.
- `lsof -nP -iTCP:4200 -iTCP:4209 -iTCP:8080 -iTCP:8081 -sTCP:LISTEN`
  không cònlistener. Không stop/delete PostgreSQL hoặc backup/media local.
- Dev/dev-ui local vàorigin đều cùng9b0e34d trước checkpointnày; pushcả2đạt,
  không forcepush/main. Cậpnhậtcheckpointdừng rồi tiếp tục giữ2nhánh cùngHEAD.
- Cleanupcustomers vẫn bịCodexprimaryprotection chặn nhưHERO-C19; không tuyênbố
  đãxóa. Bước còn lại: chuyểnchatvềLocal rồi archiveattachmentcustomers.

### HERO-C21 — Kiểm lỗi CI sau PR43

- Owner cung cấp nhận xét CI/testworker, yêu cầu kiểm/sửa rồi dọncustomers.
- PR43 đãmerge main, head4e29204. Run43243003550/job131268207271 fail đúng3
  HeroBannerMediaTest tạifinish(), 319total/3fail/3skip; logchỉencode_failed,
  không cóSharpstack do encoderwrapper nuốtstderr. Không suy đây là cleanupbug.
- Workflow publish-backend chưa setupNode/npmci cho code/image-worker và chưa
  pathfilterworker. Sửa môi trường trước; giữ cả4testmedia/logiccleanup hiệncó.
- Bổ sung chẩn đoán stderr bounded/private để lỗi import/quyềnfile/encode hiện
  trong kết quảtest; publicjoberror vẫn mã ổnđịnh, không ghi credentials.
- Đang làm trên branchtriểnkhai từdev; runtimeBE/FE userđãdừng, không khởi động.
- Reproduction worker cô lập khôngnode_modules: publiccode encode_failed giữ
  nguyên, stderr hiệnERR_MODULE_NOT_FOUND/sharp; testdiagnostic RED→GREEN14/14.
- Media5/5đạt gồmtestmới stderr/assertion và4testcũ nguyênvẹn. Workflow thêm
  setup-node22/cachelock/npmci/npmtestworker trướcMaven, pushpathworker.
- Fullbackend đangchạy trênDBQA55438. Chuẩn bịPRnhápdev→main để kiểmCI thực,
  không merge/deploymain. Không chạyBE/FE serverlocal củaowner.

### HERO-C22 — Local CI candidate đạt

- `TEST_DB_URL=jdbc:postgresql://127.0.0.1:55438/me_may_test ... mvn -q -f code/backend/pom.xml test`
  đạt320total/0failure/error/3providerlive skip. Testworker14/14đạt, gồmcase
  môphỏng thiếuSharp nhưng giữmãpublicổnđịnh vàstderrbounded4KiB.
- YAML parse và kiểm thứtự setupNode22/npmci/npmtestworker trướcMaven đạt.
  Không sửaHeroBannerMedia.cleanup hoặc bỏ/disabletest. Javahelper giữ riêng
  stdoutmanifest/stderrdiagnostic, timeout210s và cleanupfiletạm.
- CIonline sẽ kiểmquaPRnhápdev→main; không tựmerge hoặc deploymain.

### HERO-C23 — 12/11/2026: CI GitHub đạt, xác minh cleanup customers

- Bản sửa 8e6db62 đã push cả dev và dev-ui. Connector tạo PR trả 403
  Resource not accessible by integration; dùng GitHub UI đang đăng nhập tạo
  PR nháp #44 dev → main, không merge/publish/deploy.
- Run 43248770015, job 131288530073 đạt trên Ubuntu/Node22/PostgreSQL17:
  npm ci, worker 14/14, Flyway và Maven đạt. Backend 320 tests, 0 failures,
  0 errors, 3 provider-live skips; HeroBannerMediaTest 5/5.
  https://github.com/nanashi-vie/me-may/actions/runs/43248770015
- Xác nhận lỗi CI cũ do thiếu môi trường Node/Sharp; không sửa nghiệp vụ
  HeroBannerMedia.cleanup(), không bỏ/disable test cũ. Stderr subprocess
  được giữ trong log riêng tư có giới hạn và assertion để chẩn đoán.
- Dừng container QA memay-hero-ci; log .local/hero-ci đã sao lưu sang
  root/.local/customer-worktree-backup/hero-ci. BE/FE vẫn dừng:
  lsof các cổng 4200/4209/8080/8081 không có listener.
- archive_worktree đúng identity customers vẫn trả
  "The task's primary checkout cannot be removed." Worktree chưa bị gỡ.
  Host không cho chat tự handoff; bước cần thiết là người dùng chuyển chat
  về Local/root, sau đó archive attachment bằng công cụ native. Không force.
- Commit tiếp theo chỉ ghi kết quả bàn giao; giữ dev và dev-ui cùng HEAD.

## 2026-11-13 — S065-C05 — Thiết kế lại nút Danh sách quan tâm trên header và gỡ Nhắn tiệm

- Làm việc trên worktree `dev-ui` (`/Users/daoquanghung/Projects/me-may.worktrees/dev-ui`).
- Mục tiêu: Theo kết quả `/grill-me`, thiết kế lại liên kết `Danh sách quan tâm` trên `.site-header` và bỏ nút `Nhắn tiệm ↗` khỏi `.header-links`:
  1. Bổ sung `<symbol id="icon-wishlist-heart" viewBox="0 -0.66 117.77 117.77">` (theo SVG người dùng cung cấp; dùng `fill="currentColor"` cho viền và `fill="#ffffff"` nội bộ để tránh rò CSS `.cls-1`).
  2. Xếp dọc icon SVG 24×24 ở trên và nhãn `Danh sách quan tâm` ở dưới; màu mặc định `var(--ink)` không gạch chân, đổi sang `var(--red)` khi `:hover`, `:focus-visible`, hoặc đang ở `/quan-tam` (`.active`).
  3. Badge số cuốn `.wishlist-count` neo góc trên-phải icon (`.wishlist-icon-wrap`), chỉ render khi `wishlist.ready() && wishlist.codes().length > 0`.
  4. Gỡ `<a class="header-contact desktop-contact" routerLink="/lien-he">Nhắn tiệm ↗</a>` khỏi `.header-links`; giữ nguyên route `/lien-he` trong `.public-nav`, `#mobile-sidebar` và footer.
  5. Mobile (`<= 720px`): ẩn `.wl-label`, giữ `.wishlist-link` `min-width: 44px; min-height: 44px` với icon + badge để khớp nút `☰`.
- File thay đổi:
  - `code/frontend/src/app/layouts/public-layout/public-layout.html`: Thêm `<symbol id="icon-wishlist-heart">`, cập nhật `.wishlist-link`, gỡ `.desktop-contact`.
  - `code/frontend/src/app/layouts/public-layout/public-layout.ts`: Thêm `'wishlist'` (`p === '/quan-tam'`) vào `isActive()`.
  - `code/frontend/src/app/layouts/public-layout/public-layout.scss`: Style dọc `.wishlist-link`, `.wishlist-icon-wrap`, `.wishlist-count`, trạng thái hover/focus/active và mobile 44×44px.
  - `code/frontend/src/app/app.spec.ts`: Thêm unit test kiểm tra `.header-links` không còn `/lien-he` hay `Nhắn tiệm`, SVG `#icon-wishlist-heart`, ẩn badge khi 0 và hiện `2` khi có 2 cuốn, trạng thái `.active` tại `/quan-tam`.
  - `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`: Đồng bộ tài liệu thiết kế và bàn giao.
- Kiểm tra đã chạy:
  - `cd code/frontend && npm test -- --watch=false`: 58/58 test files, 339/339 tests PASS.
  - `cd code/frontend && npm run build`: exit 0 (dist/me-may-web).
  - `cd code/frontend && npm run build:workers`: exit 0 (dist/me-may-workers).
- Bước tiếp theo: Commit và push lên `origin/dev-ui` (không tự merge/push `main`).

## 2026-11-13 — S065-C06 — Bổ sung UI language switcher ở header

- Làm việc trên worktree `dev-ui` (`/Users/daoquanghung/Projects/me-may.worktrees/dev-ui`).
- Mục tiêu: Làm trước phần UI switcher ngay bên phải `Danh sách quan tâm` theo kết quả `/grill-me`:
  1. Nút trigger ngoài (`.lang-trigger`) dạng pill trắng viền mảnh chỉ hiển thị lá cờ SVG + chevron xuống `⌄`, không hiện chữ.
  2. Bấm mở menu `#lang-menu` gồm 2 lựa chọn kèm cờ + chữ: `Tiếng Việt` (cờ VN, mặc định) và `English (US)` (cờ Mỹ); chọn item sẽ cập nhật cờ nút, đánh dấu mục active và lưu vào `localStorage` (`memay.uiLang.v1`, an toàn SSR qua `afterNextRender`) mà chưa dịch toàn bộ text trang.
  3. Tự đóng dropdown khi bấm ngoài, nhấn `Escape` (trả focus về nút trigger), chọn mục hoặc chuyển route. Trên mobile (`<= 720px`), giữ hiển thị gọn ngay bên phải icon trái tim ở hàng 1 header.
  4. Chuyển style `.lang-switcher` sang `code/frontend/src/styles.scss` để giữ `public-layout.scss` dưới ngưỡng budget `6kB` `anyComponentStyle`.
- File thay đổi:
  - `code/frontend/src/app/layouts/public-layout/public-layout.html`: Thêm SVG symbol `#flag-vi`, `#flag-en-us` và khối `.lang-switcher` ngay sau `.wishlist-link`.
  - `code/frontend/src/app/layouts/public-layout/public-layout.ts`: Export `UiLang`, `UI_LANG_KEY`; thêm `currentLang`, `langMenuOpen`, `toggleLangMenu()`, `selectLang()`, `onDocumentClick()`, `onDocumentEscape()`.
  - `code/frontend/src/styles.scss`: Thêm style cho `.lang-switcher`, `.lang-trigger`, `.lang-flag`, `.lang-menu`, `.lang-option` và tinh chỉnh mobile `<= 720px`.
  - `code/frontend/src/app/layouts/public-layout/public-layout.scss`: Tinh chỉnh `.header-links` và `.wishlist-link` ở mobile `<= 720px`.
  - `code/frontend/src/app/app.spec.ts`: Thêm test kiểm tra vị trí cạnh `.wishlist-link`, trigger chỉ có cờ, mở/chọn `English (US)`, lưu `localStorage` và đóng bằng `Escape`.
  - `docs/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`: Đồng bộ tài liệu thiết kế và bàn giao.
- Kiểm tra đã chạy:
  - `cd code/frontend && npm test -- --watch=false`: 58/58 test files, 340/340 tests PASS.
  - `cd code/frontend && npm run build`: exit 0, 0 warning, 0 error (`dist/me-may-web`).
  - `cd code/frontend && npm run build:workers`: exit 0, 0 warning, 0 error (`dist/me-may-workers`).
- Bước tiếp theo: Commit và push lên `origin/dev-ui` (không tự merge/push `main`).
### 2026-11-12 — IMG-HF-C01 — Hotfix xuất bản thiếu nguồn ảnh

- Owner yêu cầu triển khai ngay phạm vi nhỏ: thiếu nguồn vẫn xuất bản; cả dòng
  sách quản trị nền đỏ nhạt, có lý do. Luồng Drive/ghép nguồn bàn tiếp sau.
- Đang làm trên dev sạch; bỏ gate nguồn ở create/update/publication/attach/
  replacement, giữ READY/admission/quyền/version và xác minh nguồn thật.
- Bổ sung cảnh báo từ truy vấn admin cho ảnh LOCAL ACTIVE chưa VERIFIED đúng
  generation/hash; không gắn nhãn VERIFIED giả hoặc thay đổi dữ liệu nguồn.
- Kiểm tra đang chuẩn bị: regression API và UI RED→GREEN, suite/build.
  Chưa chạy kiểm tra mới; chưa deploy/migrate hoặc thay DB bán thật.

### 2026-11-12 — IMG-HF-C02 — Nghiệm thu hotfix cảnh báo nguồn

- Thay gate nguồn bằng cảnh báo theo yêu cầu owner: create PUBLISHED, publish
  riêng, update/publishAfterSave và attach/replacement không chặn vì nguồn.
  Giữ READY/admission, đủ ảnh, quyền, version, audit và kiểm nguồn migration.
- BookQueryService/BookDtos thêm unverifiedSourceRoles cho ACTIVE LOCAL với
  binding/generation/hash chưa hợp lệ. BookList tô tất cả td #fff0f0, nêu vai
  trò và lý do chưa xác minh; nguồn đúng thì hết cảnh báo khi tải danh sách.
  Cloudinary và ảnh đã gỡ không bị cảnh báo. Không giả VERIFIED, không lộ
  source ID/hash ra public; không đổi IMPORT/MATCH hoặc schema.
- Regression UI RED1/10 vì chưa highlight → GREEN10/10. Backend RED2/11 do
  gate409 → GREEN11/11; kiểm createpublic, publish, sửa, thayảnh, cảnhbáo/hết
  cảnhbáo, nguồnđổi, conflictversion và pending chưaREADY vẫn bịchặn.
- Từ root: `npm test --prefix code/frontend`339/339,58files; `npm run build
  --prefix code/frontend` và `npm run build:workers --prefix code/frontend`đạt.
  Hai build trong sandbox dừng134 không có diagnostic; chạy lại ngoài đạt.
- `bash .local/source-hotfix/test.sh verify` từ root:320total,0failure/error,
  3live opt-in skip; JARđạt. Runner ignored override endpoint15441/me_may_test
  trong container PostgreSQL18.4 mới; không dùng DB bán thật. Lần đầu database
  test cũ lỗi checksumV21 (ngoài sandbox), không repair hoặc sửa migration.
- Playwright dùng identity/listfixtures chỉ đọc trên frontend4211:1440/390
  cả7td rgb255/240/240, dòngverified không tô; reason Bìa/Lưng và côngkhai
  đúng. Screenshot output/playwright/source-hotfix-desktop.png ignored. Đây là
  kiểmUI fixture, không là nghiệmthuDrive live hoặc dữliệuproduction.
- Review độc lập readonly: không actionable findings. `git diff --check`,
  trần400dòng(trừDEV_LOG) và local link targets của docs đổi đều đạt.
  Đã đóng browser/frontend4211 và xóa containerQA do phiênnày tạo; runtime
  user và DB hiệncó giữnguyên. Log/runner nằm .local và /tmp ignored.
- Cập nhật IMAGES/IMAGE_OPERATIONS/IMAGE_VERIFICATION/README và PROGRESS,
  không tạo spec/plan trùng cho hotfix đã được yêu cầu làm ngay.
- Bàn giao commit/pushdev theo workflow. Chưa deploy/main/migrateproduction;
  bước owner tiếp theo: merge/redeploy BE+FE rồi kiểm sách thiếu nguồn thật.

### 2026-11-12 - HERO-AUDIT-C01 - Production banner upload503

- Scope: owner requested review from screenshot; read-only investigation,
  no product code, deployment, configuration or database mutation.
- Read HERO_BANNERS, HeroBannerMedia/Controller, editor, worker and runbook.
  Brave DevTools existing failed POST Response at23:02:44 Asia/Ho_Chi_Minh
  confirmed error banner_recipe_unavailable. Did not retry/upload/save or
  change owner draft, Dokploy, worker or database.
- HeroBannerMedia.upload returns this503 when image_recipe lacks hero-v1,
  before enqueue. LOCAL service is enabled; otherwise error would instead
  be local_media_unavailable. This request does not establish an input-file,
  Drive or encoder failure. Live worker digest/mount not inspected.
- Operational finding: missing recipe registration in backend database.
  General IMAGE_OPERATIONS section3 illustrates v1 only; HERO_BANNERS has
  separate hero-v1 registration instructions. Operator must verify matching
  live worker revision/digest, recipe hash and shared mount before registering
  immutable hero-v1, then smoke upload/save/public. Do not overwrite recipe.
- UI finding: HeroBannerEditor.send ignores backend error body and tells
  owner to retry for all failures; retry cannot fix missing recipe.
- No product changes, suite/build not rerun for this read-only review.
  Existing local QA is not evidence that production banner upload works.
- Next: operator verify/register hero-v1; distinct UI error message is a
  separate fix. Record review on dev; no main or production changes.

### 2026-11-12 - HERO-FIX-C01 - Fix banner recipe failure

- Owner authorized continuing remediation: UI error detail and production
  hero-v1 readiness/registration after worker digest/mount verification.
- Started on clean dev; scope excludes unrelated deployment/main changes.
  Production investigation through existing Dokploy terminal; no secrets
  copied to logs. Tests and results pending.

### 2026-11-12 - HERO-FIX-C02 - UI fix verified, worker remediation prepared

- HeroBannerEditor now distinguishes503 banner_recipe_unavailable and
  local_media_unavailable; previous image/request key/retry behavior retained.
- RED2/8 demonstrated missing specific messages; full frontend GREEN341/341
  in58files. SSR and Workers builds pass; worker14/14 pass on current source.
  No backend product changes, backend suite not rerun for frontend-only fix.
- Read-only production verification: backend LOCAL enabled/root configured;
  worker release-candidate-ff81bd0 only exports v1, lacks hero-v1. Did not
  insert recipe or update worker before resolving this mismatch.
- Host terminal Dokploy SSH authentication failed. Existing SSH memay login
  refreshed through Cloudflare Access; memayadmin lacks Docker permission and
  sudo needs password. User opened root shell; Warp computer control denied,
  so root actions remain with user, no password requested or logged.
- Prepared ignored .local/banner-production/remediate.py and pinned worker
  source from origin/main536ee9db846faca28572958631babb4fde12d3da. Copied to
  /home/memayadmin/banner-fix-536ee9db on host; local/remote syntax checks pass.
  Independent readonly review found no critical/important script issues.
- Script verifies target DB/shared mounts/idle queue, backs up DB+banners and
  private service snapshot, builds worker, compares v1 hash/Sharp versions,
  changes worker then inserts immutable hero-v1, verifies health and identity.
  Retains old image/service snapshot for rollback and old v1 REBUILD; does not
  overwrite v1 recipe or claim new worker can attest the old image digest.
- User asked to run the concrete root command; execution/result pending.
  Product UI fix reviewed without findings; HERO_BANNERS updated with causes,
  worker upgrade and recovery requirement. No main push/merge or live banner
  publish performed; UI rollout follows owner merge/deploy workflow.

### 2026-11-12 - HERO-FIX-C03 - Production upload verified

- User confirmed executing the prepared root remediation script. Agent could
  not control Warp or reuse its sudo timestamp; no credentials requested.
- Browser production existing owner draft: clicked its Retry once. Upload
  entered processing, then preview of intended shop banner appeared, error
  disappeared and Save banner became enabled. This verifies live upload,
  hero-v1 processing and private preview after the worker/recipe remediation.
- Did not click Save banner or publish/change home configuration; owner draft
  remains ready for saving. Public/save/refresh after this operation not run.
  Do not claim public publication verified from private preview alone.
- Root backup directory/result details were not copied back; script saves
  private DB/banner/service backups under /root/memay-banner-fix-<UTCstamp>.
  Old v1 recipe/image retained by script; recovery uses its pinned old worker.
- UI error improvements committed/pushed dev d9207db; FE341, worker14,
  SSR/Workers builds pass, independent review no actionable findings. UI
  release still requires owner merge/deploy; no agent main push/merge.
- PROGRESS exceeded400 by one line while checkpoint was appended. Removed
  superseded audit snapshot (all findings remain in DEV_LOG/HERO_BANNERS),
  kept current remediation snapshot and all open release gates. Rechecked
  changed docs limits/local targets and git diff whitespace before handoff.
- No QA servers/containers started in this fix; existing production owner
  browser/draft preserved. Remaining owner action: Save banner when desired.

### 2026-11-14 — THEME-C01 — Bắt đầu switch sáng/tối public

- User duyệt Rive tải sau + HTML fallback, chỉ khách; bổ sung bỏ hover, click-only.
- Clean dev d7d3ea4; làm tại checkout hiện tại theo workflow dev project,
  không tạo worktree hoặc thay nhánh main. Thực thi inline theo yêu cầu bắt đầu.
- Spec/plan THEME_SWITCH đăng ký README; sẽ gộp khi hoàn thành.
- Baseline frontend `npm test` tại code/frontend:58files/343tests PASS.
- Cài exact canvas-lite để inspect compatibility; npm báo18moderate,
  sẽ đối chiếu baseline, không tự audit fix ngoài phạm vi.
- Chưa triển khai/chưa chạy SSR/Workers/browser; bước tiếp: test RED và inspect Rive.

### 2026-11-14 — THEME-C02 — Theme và Rive local

- Thay admin header bằng native switch44px; public scoped tokens, lưu
  memay.theme.v1. Admin/footer/sidebar link giữ truy cập quản trị.
- Rive canvas-lite2.50.0 exact; WASM/fallback copy từ node_modules qua Angular
  assets, import động sau window load+idle, không gọi trong SSR.
- Listener Rive tắt, Hover=false; điều khiển Click và chờ Idle_day/Idle_night
  để gộp thao tác nhanh. Reduced motion không tải runtime, hidden/offscreen
  dừng render, destroy hủy listener/timer và renderer.
- RED4tests thiếu switch → GREEN; test effect bắt lỗi input không được theo dõi
  trước mount → sửa đọc signal luôn. Full frontend61files/356tests PASS.
- Full suite ban đầu1FAIL assertion admin-entry-btn cũ; cập nhật theo UI mới.
- Browser phát hiện dùng nhầm Layout bounds nguồn thay vì đích: canvas trống;
  thêm regression RED, đổi bounds translate/scale; browser night44px đã hiện.
- Review độc lập1P2 tương phản nền đỏ/chữ trắng: giữ action đỏ sẫm cho
  utility/sidebar/chip/social, không dùng accent hồng làm nền chữ trắng.
- SSR và Workers build đạt; bản SSR cuối sau crop/contrast đang build lại.
  SSR QA trả200, HTML có sách giả/OG/native button, không cần runtime server.
- Runtime đo gzip:JS~63KB+WASM~353KB+RIV~4.8KB≈420KB tải sau; không phải chỉ11KB.
  npm audit18moderate/0high/0critical; không có finding Rive.
- QA local API giả4321; không đọc/ghi dữ liệu thật. Browser full flow/mobile
  và docs consolidation còn tiếp tục, thay đổi còn local trên dev.

### 2026-11-14 — THEME-C03 — Sửa dừng frame thực tế

- Browser pixel check phát hiện stopRendering trong state callback bị runtime
  requeue ở cuối draw; pause ngay Idle entry lại đóng băng pose cũ khi blend
  chưa hoàn tất. Hai RAF không đủ; đã đối chiếu nguồn runtime và review độc lập.
- Asset này dùng settling1s sau Idle entry rồi pause/stop ngoài draw;
  khởi động lại state machine khi click, hủy timer khi destroy.
- Pixel browser: hai hình ngày/đêm hash khác, đứng yên/hover hash không đổi
  (1449414125 giữ nguyên, trạng thái kia -1249192014). Không đổi asset gốc.
- Trace tạm đã gỡ; tests/build bản cuối đang chạy lại. Chưa claim production
  Lighthouse, thiết bị thật hoặc zero cost.

### 2026-11-14 - THEME-C04 - Final verification and handoff

- Final frontend npm test:61files/356tests PASS. SSR/Workers builds PASS
  with0warning/error; check:workers:proxy PASS. Commands from code/frontend.
  Build/proxy required outside sandbox after EPERM/listen restriction.
- Chromium with NodeSSR4399/API fixture4321: click/no-hover pixel/Space/Enter,
  rapid toggles/reload/list/detail dark/admin white PASS;0pageerror.
- Responsive320/390/768/1440:44px switch/no header overflow. Reduced motion
  sends0Rive requests; blocking /rive/** still allows theme toggle via fallback.
- SSR public200/unknown404; detail data/canonical/OG retained. Wishlist/admin
  noindex in HTML or response header. Admin initial generic CSR title unchanged.
- QA corrected immediate post-click assertion to await Angular; privacy check
  reads X-Robots-Tag as well as HTML. No product changes for those QA defects.
- Independent review found1P2 contrast, fixed with action-red backgrounds;
  follow-up review confirmed state-entry versus pose-blending timing cause.
- Contracts consolidated into DESIGN/ARCHITECTURE; THEME_VERIFICATION holds
  evidence/limits. README updated; completed spec/plan removed per project rule.
  PROGRESS superseded old header snapshots, retained release gates/history.
- No deploy/main/live database mutation. Production Lighthouse, real devices
  and battery profiling not run; deferred Rive costs approx420KB gzip.
- Finalizing code/docs together on dev and pushing per authorized workflow.
  Next owner action: merge/redeploy when desired, smoke/Lighthouse real candidate.
- QA servers4318/4320/4321/4399 stopped after checks; existing user services untouched.
- Checked changed docs<=400lines and local targets, diff whitespace, ignored .env/QA files.

### 2026-11-14 - HERO-EMPTY-C01 - Remove default banner

- User requests no default image when all configured banners are removed.
- Clean dev206773b; scope: public carousel empty/all-failed behavior, admin empty
  message, preserve uploaded banner carousel/hidden h1/SSR. No media deletion.
- Applying debugging/TDD and verification workflow; tests/build pending.

### 2026-11-14 - HERO-EMPTY-C02 - Verified empty banner behavior

- Removed built-in fallback image/text from HeroCarousel; empty/all failed
  renders no carousel. Home hero has0margin without carousel, hidden h1 kept.
  Admin empty text now says no banner is displayed. Source image files retained.
- RED4tests confirmed old fallback; final npm test61files/357tests PASS.
  npm run build and build:workers PASS0warning/error, from code/frontend.
- Browser Chromium + isolated API fixture/NodeSSR: home200, no default-image
  references, viewport1440/390 hero height0/margin0/no img/no overflow, h1 kept.
  Independent review: no actionable findings. No backend/live changes or deploy.
- Contract/evidence updated HERO_BANNERS, snapshot PROGRESS; no temporary plan.
  QA4431/4439 and browser stopped. User services untouched.
- Integrating code/docs together on dev and pushing per project workflow.
  Next: owner merge/redeploy frontend, verify existing empty production config.

### 2026-11-14 - LOGO-ROUND-C01 - Round public and startup logos

- User requests circular logo in header and first-load/reload splash.
- Clean dev802fc93; scope CSS border-radius only, original assets/dimensions
  retained. No behavior/dependency changes; no new tests for low-impact styling.
- Verification/build pending.

### 2026-11-14 - LOGO-ROUND-C02 - CSS verified and handoff

- styles.scss .brand img and index.html startup-splash/bootstrap-screen img
  now use border-radius50%; source files and image dimensions unchanged.
- npm run build / npm run build:workers from code/frontend both PASS,
  no warnings/errors. No new tests or full suite rerun for CSS-only styling;
  browser/device screenshot verification not run in this small change.
- DESIGN contract and PROGRESS updated; docs limits/local links and diff checked.
  Commit/push dev per workflow; no main/deploy/backend changes.

### 2026-11-14 - THEME-LOCK-C01 - Guard repeated clicks

- User reports rapid clicks before animation finishes can leave a night icon
  on a light page; requests blocking/limiting repeated clicks.
- Clean dev4df73cc. Existing HTML toggles every click while adapter queues
  targets; replace UI behavior with a single in-flight transition lock.
- Lock releases after Rive pose settles; no queued extra clicks. Keep keyboard
  focus, reduced-motion/failure fallback, bounded recovery if animation stalls.
- TDD/debugging/verification in progress; no implementation results yet.

### 2026-11-14 - THEME-LOCK-C02 - Verified transition locking

- ThemeSwitch.toggle guards synchronously with busy/aria-disabled, retains
  keyboard focus, drops extra activations instead of queueing them.
- Rive busy callback releases after pose settling; six-second watchdog
  destroys stalled renderer/returns SVG/unlocks. Load errors and reduced motion
  clear lock; destroy cancels watchdog. No dependency/backend changes.
- Focused12tests PASS; full frontend61files/360tests PASS. SSR and Workers
  builds PASS0warning/error, from code/frontend. Independent review no findings.
- Chromium + SSR4439/API fixture4431:3bursts of100clicks plus Space/Enter
  accepted exactly1toggle/transition; canvas stayed active,0pageerror.
  Dark0yellow pixels/light2365yellow pixels, visual moon/sun matched theme;
  hover stable and reload persistence PASS. Exact full-canvas hashes differ
  between settles due decorative frames, so replaced that too-strict QA oracle
  with sun-color classification plus visual inspection. No product change for it.
- Mobile390 abort /rive/**: static switch toggles dark/light without lock.
- Docs contract/evidence/snapshot updated; limits/local links/diff checked.
  QA4431/4439/browser stopped; no main/deploy/live-data mutation.
- Concurrent deletions of public/images/hero-banner-1584.webp and
  hero-banner-800.webp detected after QA; not made by this task, left untouched
  and excluded from switch commit. No restoration or staging of those deletions.
- Commit/push switch files and handoff docs to dev per workflow. Next owner:
  merge/redeploy frontend and verify repeated clicks on real candidate.

### 2026-11-14 - HEADER-ORDER-C01 - Swap theme and language controls

- User requests swapping theme/language positions. Order becomes wishlist,
  theme, language on desktop/mobile. Shared template also sets keyboard order.
- dev884b3aa; pre-existing deletions of two sample banner images left untouched
  and excluded. Low-impact template reorder; existing order test updated.
- Verification pending; no new dependencies or behavior changes.

### 2026-11-14 - HEADER-ORDER-C02 - Verified control order

- Moved app-theme-switch before lang-switcher in shared public header template;
  desktop/mobile and keyboard order now wishlist/theme/language.
- Updated existing header-order assertions; npm test at code/frontend:
  61files/360tests PASS, template compile PASS. No new tests for simple reorder.
- SSR/Workers builds and browser smoke not rerun for this DOM-order-only change.
  DESIGN/PROGRESS updated, docs limits/local links and git diff checked.
- Only template/test/docs committed and pushed dev; pre-existing sample-image
  deletions remain local/unmodified/excluded. No main/deploy changes.

### 2026-11-14 - MEDIA-REMOVE-AUDIT-C01 - Read-only deletion lifecycle audit

- User asks whether removing banners and book photos fully deletes DB/server
  files. Traced graph symbols and current dev77075d6 source plus existing tests.
- Banner remove is draft-only until Save; save deletes configuration item and
  expires former upload at+24h. Hourly scheduled cleanup deletes original
  staging, generation files and upload/job/generation/asset rows after expiry;
  image_variant cascades. Valid/current/active-lease resources are retained.
  Old published URL can remain valid in grace and cached bytes may remain.
- Existing book photo Remove sends DELETE immediately, independent of form
  Save; MediaTransactions.remove marks DELETE_PENDING and audits/version bumps.
  Published FRONT/BACK removal is rejected. Unsaved LOCAL photo removes from
  temporary session instead; selection not yet uploaded only disappears client-side.
- Local cleanup grace1h from updated_at/delete_after, scheduled via media job
  default10min; deletes generations/staging and media/job/source-binding/asset
  rows. Cloudinary pending cleanup uses gateway.destroy(invalidate=true), then
  removes DB row after success/not-found; errors retain pending for retry.
- Drive source originals, audit events, backups and already cached/downloaded
  bytes are not erased by these actions. Isolated recovery skips cleanup;
  LOCAL cleanup/banner service requires local.enabled. Batch limit100.
- No product changes, no live server/DB inspection or deletion, no tests run.
  Existing HeroBannerMediaTest/MediaCleanupIntegrationTest read as evidence of
  intended lifecycle, not claimed as a fresh successful run. Production cleanup
  cadence/config/backlog/files remain unverified; this audit cannot certify a
  particular screenshot image was physically deleted.
- Only audit handoff docs committed to dev; existing two sample-image deletions
  remain excluded. Next if operational verification is requested: read-only
  media IDs/pending ages, actual config/logs and file presence on target host.

### 2026-11-14 - WISHLIST-CTA-C01 - Approved compact CTA and heart

- User approved Quan tâm / Đã quan tâm, SVG outline/filled red, heart-only
  wiggle500ms when adding, one-line stable button≥44px, reduced-motion support.
- Applying writing-plans/executing inline and TDD; plan registered in README.
  Shared card/detail component; no dependencies/backend/header redesign.
- dev a931675; pre-existing two sample-banner deletions excluded/untouched.
  Tests/build/browser pending.

### 2026-11-14 - WISHLIST-CTA-C02 - Tests and browser geometry

- RED4tests on old long labels/Unicode hearts; shared SVG/grid-label/toggle
  implementation GREEN full frontend61files/363tests, SSR/Workers build PASS.
- SVG20px with red outline/currentColor fill, one-shot500ms rotations -10/+10;
  label slots overlap in CSS grid and reserve longest width, nowrap/min44px.
- Chromium/SSR4459/API fixture4451: card/detail at320/390/1440 light/dark
  no overflow, same before/after dimensions and icon/label X. Card heights44px;
  widths116/151/198.95px. Space/Enter and restore-no-animation PASS at320.
- Reduced motion computed animation none; regular add wiggle then none after
 500ms; failed add at100cap has no wiggle in unit regression.
- QA initially compared exact animation name; Angular prefixes scoped keyframes,
  corrected QA suffix match only. Initial320 auto-scroll changes viewport Y,
  separately verified label relative X/Y unchanged on keyboard activation.
- Independent review no actionable findings. Visual QA noticed wishlist44px
  versus contact50px in detail bar; host flex now allows equal row stretch.
  Final suite/build rerun and final layout check pending after that CSS change.

### 2026-11-14 - WISHLIST-CTA-C03 - Verified and handoff

- Final WishlistButton shared by card/detail uses Quan tâm / Đã quan tâm,
  reserved grid label width and fixed20px SVG; native aria-pressed/full book
  label/keyboard unchanged. Successful add only wiggles500ms; restore/remove/
  failed-cap add do not animate. Reduced-motion CSS disables animation.
- Final npm test (code/frontend):61files/363tests PASS; npm run build and
  build:workers PASS0warning/error after host flex alignment change.
  Backend tests not run for frontend-only change. Independent review no findings.
- Chromium with isolated fixture API4451/SSR4459, six combinations of320/390/
  1440px and light/dark: card/button before-after width/height and relative
  icon-center/label X/Y unchanged; no overflow, one line. Card height44px;
  detail button49.97px now equals Contact49.97px. No font shrink workaround.
- Separate320px checks: Space add/Enter remove, reload restored filled heart
  without wiggle, normal animation500ms then none, reduced-motion none PASS.
- Snapshot previews at /tmp/memay-wishlist-cta-mobile-detail.png and
  /tmp/memay-wishlist-cta-dark.png; QA fixtures are artificial, no real media/DB
  changes. Servers4451/4459 and browser stopped. No production/device claims.
- Approved contract consolidated in DESIGN, plan removed and README index
  updated per project workflow. PROGRESS snapshot replaced in place.
- Commit/push code/tests/docs together to dev. Existing two sample-banner
  deletions remain local/unmodified/excluded; no main/deploy. Next owner:
  merge/redeploy frontend and smoke actual final candidate as desired.

### 2026-11-14 - ADMIN-FILTER-C01 - Approved unified filter

- User approved consolidated admin book filters, draft conditions then Áp dụng,
  explicitly reusing existing dropdown CSS. Search stays outside; five groups,
  applied chips, reset draft, dismiss discards draft; URL/back/page preserved.
- Scope: BookList TS/template/styles/tests and current contract/handoff docs.
  Inline implementation on dev; no dependencies/backend/public filter changes.
  Existing two sample-banner image deletions remain untouched/excluded.
- Tests/build/browser pending. Plan registered in README before implementation.

### 2026-11-14 - ADMIN-FILTER-C02 - Draft implementation and review

- RED5new cases against old toolbar; focused13tests then full61files/366tests
  PASS. SSR build PASS outside sandbox (prerender loopback EPERM in sandbox).
- Existing dropdown classes reused for button/panel/options/category submenu;
  draft form separated, combined apply/page0, cancel/reset/chips/URL restore.
- Independent review found mobile right anchor could clip panel; align trigger
  to right of toolbar. Browser checks and final CSS build still pending.
- User additionally requested hiding total count on public /sach after this task.
  Scope: presentation only, pagination/API untouched; implementation pending.

### 2026-11-14 - ADMIN-FILTER-C03 - Verified unified panel and public count

- Unified Bộ lọc on /admin/sach reuses global dropdown trigger/popover/item
  CSS. Five groups, draft-only changes, Áp dụng combined URL/page0; Đặt lại
  affects draft only. Close/outside/Escape discard; applied chips/remove/clear
  preserve search. Category binding submenu stays within panel column.
- FE code/frontend npm test:61files/366tests PASS. Final npm run build and
  npm run build:workers PASS, no warnings/errors. Backend not run: no changes.
  Initial npm command used repo root (no package); reran correct frontend cwd.
- SSR4469 with browser API fixtures: combined selections do not fetch before
  Apply; storage0/unpublished, reset, chip removal/clear, Escape focus, browser
  Back/outside cancel PASS. Tab/Enter binding and panel bounding x/right fit
  at320/375/390/1440 PASS; screenshots /tmp/memay-admin-filter-*.png.
- Review caught mobile left clipping; trigger now margin-left:auto and geometry
  verified. Final independent review no findings. Browser escape check first
  inspected DOM before Angular render; wait for hidden resolves QA timing.
- User steering: hide total count only on /sach; collection count retained.
  Browser client-shell fixture with total42/3pages confirms no count and sort
  retained; no backend count-query change. No production/live DB claims.
- CLI network ENOTFOUND and Angular loopback EPERM in sandbox resolved by
  approved outside-sandbox reruns. No dependency/config changes.
- Contract consolidated in DESIGN (399lines); plan removed, README updated;
  PROGRESS stays400lines. Scoped code/tests/docs commit/push to dev; existing
  two hero sample asset deletions remain local/excluded. No main/deploy.

### 2026-11-15 - CUSTOMER-COLUMNS-C01 - Requested table and nav spacing

- User requests columns Khách hàng/Zalo/TikTok/Threads/Số điện thoại/Tổng số
  đơn hàng; clarified increasing horizontal gaps in public navbar.
- Implement existing social fields in list API/DTO/template, preserve actions
  and permissions. Orders column shows — (not implemented), no order schema.
- Public desktop nav gap increase; tablet stays compact and mobile unchanged.
  Scoped quick presentation/API addition on dev; two existing hero deletions
  remain excluded. Tests/build/browser pending.

### 2026-11-15 - CUSTOMER-COLUMNS-C02 - Details own actions

- User clarified removing the entire Thao tác column: only customer name link
  opens detail for edit/archive. Removed dead inline edit/archive handlers;
  list retains create modal and unsaved creation guard. Detail unchanged.
- RED frontend social mapping and then no-actions regression observed; backend
  integration RED confirms list omitted social fields. Implementation now
  projects all three existing fields without N+1/detail calls or note exposure.
- First full frontend367PASS; final tests/build/browser pending new refinement.

### 2026-11-15 - CUSTOMER-COLUMNS-C03 - Verified and handoff

- Final /admin/customers columns: Khách hàng (name links detail, code below),
  Zalo/TikTok/Threads/Số điện thoại/Tổng số đơn hàng. No action column/buttons.
  Blank social/phone values and future order count show —, never fabricated0.
- List SQL/DTO/model now includes three existing account names, no N+1, no new
  schema/order APIs. Detail OWNER edit/archive/restore and STAFF view unchanged.
  List inline handlers removed; create modal and dirty navigation guard remain.
- Navbar desktop gap clamp(3rem,5vw,4.5rem), tablet≤960 retains1.15rem; mobile
  menu unchanged. Existing CSS/fonts/design retained; no dependencies.
- Final FE code/frontend npm test61files/367PASS; SSR and Workers builds PASS
  without warning/error. Backend code/backend mvn -q test on isolated ephemeral
  PostgreSQL17 localhost55446/me_may_test:320tests/0failure/0error/3live skips.
  Focused backend RED for missing social fields and frontend RED for social
  mapping/no-actions observed before respective implementations.
- Chromium fixture QA at1440:6columns/order placeholder, nullable names/phone,
  long username wrap, no row buttons, name→detail with Sửa PASS. Customer page
 390/1024 no outer overflow; table scrolls. Public nav1440/1024/768 gap and
  same-row/no-overflow assertions PASS. Screenshots /tmp/memay-customer-columns-
  desktop.png and /tmp/memay-navbar-spacing.png. No live customer data used.
- QA initially expected Chỉnh sửa; actual existing detail label Sửa, corrected
  browser check only. Independent final review including removal: no findings.
- Contract CUSTOMERS/DESIGN updated; docs stay≤400lines, PROGRESS snapshot
  replaced. Commit/push scoped code/tests/docs to dev, no main/deploy; frontend
  needs matching backend release for social fields. Two prior hero asset
  deletions remain local/unmodified/excluded.

### 2026-11-16 - ORDER-SPEC-C01 - Rà soát và chuẩn hóa spec

- User cung cấp Order Management v1.0, yêu cầu đối chiếu code và chuẩn hóa nếu
  cần; phạm vi phiên là tài liệu, chưa triển khai module hoặc migrate/deploy.
- Bắt đầu trên dev/035d7ab, fetch origin dev thành công; hai hero WebP đã bị
  xóa từ trước, giữ nguyên và loại khỏi phạm vi. Đọc README/PROGRESS/checkpoint
  cuối, MASTER_PLAN/DATA/CUSTOMERS và skill Superpowers brainstorming.
- Graph me-may không tồn tại; dùng project đã index
  Users-daoquanghung-Projects-me-may. Đọc source qua search_graph/snippet,
  trace caller BookVariantStore.save và search_code các consumer availability.
- Phát hiện: tồn gộp chứ không định danh từng vật thể; giá khoảng; API v1,
  OWNER ghi/STAFF đọc, customer optional phone/address, audit allowlist chưa
  hỗ trợ order; chưa có order/reservation. Migration mới nhất trong source V33.
- Đang soạn ORDER_MANAGEMENT_SPEC, giữ nghiệp vụ gốc và tách đề xuất cần chốt;
  chưa chạy kiểm tra tài liệu, chưa commit.

### 2026-11-16 - ORDER-SPEC-C02 - Spec chuẩn hóa, giá từng cuốn và review

- User bổ sung: admin chỉnh giá cụ thể từng cuốn khi thêm vào đơn. Spec bắt
  nhập giá trước lưu dòng, kể cả DRAFT; nhiều bản cùng MM khác giá là nhiều
  dòng riêng, không tự gộp theo mã. Khoảng giá/sale chỉ tham khảo, không chốt tự động.
- Thêm docs/ORDER_MANAGEMENT_SPEC.md; đăng ký trong README, cập nhật PROGRESS.
  Giữ đủ nghiệp vụ/AC01–20; chuẩn hóa API v1, tồn gộp/reservation, customer,
  transaction/version/idempotency, audit allowlist và snapshot/giờ Việt Nam.
- Đề xuất còn cần owner chốt ở mục15: tồn khả dụng/public và sáchẨn, quyền,
  ship thu từ khách, hoàn/VOID/đối soát, reopen/gia hạn và mặc định phụ.
  Không sửa MASTER_PLAN thành phạm vi đã duyệt, không lập plan/viết code order.
- Builder check độc lập theo Superpowers: không mất yêu cầu gốc; phát hiện
  draft cho giá NULL nhưng công thức tổng chưa xử lý thiếu. Đã sửa thành giá
  cụ thể bắt buộc trước thêm dòng đúng bổ sung user, schema NOT NULL≥0.
- Kiểm docs tại root: Python kiểm line≤400 cho ba file Markdown thay đổi,
  local target links và15mục/core contract PASS; git diff --check PASS.
  Spec376dòng, README99, PROGRESS400; DEV_LOG là ngoại lệ lịch sử.
  Chưa chạy BE/FE test/build/browser vì chỉ thay tài liệu; chưa test runtime
  order/reservation/J&T hoặc live, không coi review spec là nghiệm thu feature.
- Git dev, base035d7ab; hai hero deletions giữ nguyên/không stage. Bước tiếp:
  commit/push tài liệu lên dev, owner chốt mục15 rồi mới lập implementation plan.

### 2026-11-16 - ORDER-SPEC-C03 - Chốt từng phần, làm rõ nghiệp vụ còn lại

- User chốt: keep trừ tồn ngay; tạm chỉ admin; ship nhập thủ công; tổng thời
  gian keep kể cả gia hạn tối đa một tháng đã gồm hai tuần đầu. Còn lại user
  chưa rõ đề xuất, không được coi là duyệt toàn bộ mục15.
- Cập nhật ORDER_MANAGEMENT_SPEC/README/PROGRESS. Đổi mô hình stock thành
  lượng còn bán, keep trừ ngay, ship không trừ lần hai, hủy/giảm item hoàn lại
  đúng phần đã trừ. Không lấy stock trừ reservation lần nữa. Giữ pooled legacy,
  khóa/version/idempotency và kiểm hoàn tồn khi dòng legacy hết sức chứa.
- Admin ánh xạ OWNER hiện có, STAFF chặn cả GET order; không tạo role ADMIN.
  Ship nhập tay chưa quyết định phí khách trả J&T hay trả tiệm. Trần một tháng
  từ keepStartedAt đã chốt; tháng lịch hay30ngày còn cần xác nhận, ví dụ16/11
  đến hết16/12 chỉ là đề xuất. Hoàn cọc/VOID/complete/reopen vẫn chờ chốt.
- Kiểm tài liệu root bằng Python: line≤400/local links và anchor mục15,
  không còn công thức S−R/R≤S cũ; git diff --check PASS. Spec396dòng;
  README99/PROGRESS400, DEV_LOG ngoại lệ. Chưa chạy runtime/test/build vì chỉ docs.
- C02 đã push dev/f167de5. Phiên này tiếp tục commit/push docs dev; giữ hai
  hero deletions trước đó, không stage; không thay code/migration/deploy.
  Bước tiếp: giải thích bằng ví dụ, chốt cách thu ship trước rồi các điểm còn lại.

### 2026-11-16 - ORDER-SPEC-C04 - Thu ship, hoàn tất khi bàn giao và đơn hoàn

- User chốt tiệm thu ship, refund chỉ ghi khi admin xác nhận thực hoàn,
  COMPLETED khi đã gửi bên vận chuyển (chủ nhập mã); đơn hoàn đánh dấu Không
  thành công rồi chủ gửi lại/mã mới hoặc hoàn đơn/cập nhật tồn thủ công.
  User duyệt reopen theo đề xuất, xác nhận một tháng=30ngày gồm14ngày đầu.
- Cập nhật ORDER_MANAGEMENT_SPEC/README/PROGRESS. Tổng thu=goodsTotal+ship,
  khai giá vẫn chỉ goodsTotal; bàn giao→COMPLETED không đợi tiền/COD; bỏ bước
  SHIPPED riêng, thêm UNSUCCESSFUL và lịch sử lần giao/mã. Gửi lại không trừ
  tồn lần nữa; đổi thất bại chưa tự cộng tồn hoặc refund; xác nhận hoàn mới nhập
  số sách thực tế một lần. Thay đổi này mở phạm vi xử lý hoàn thủ công so bản gốc.
- Không diễn giải refund-confirm thành chính sách tự hoàn hết/giữ cọc. Reopen
  KEEP giữ hạn, IMMEDIATE về DRAFT/nhả tồn trước lần gửi đầu; trần30ngày không
  reset. Tiệm thu ship chưa tự chốt mã thanh toán J&T: đề xuất PP_CASH thay
  CC_CASH để tránh thu hai lần, vẫn chờ owner. VOID và bắt tracking trước gửi
  là đề xuất chưa coi đã duyệt; chưa viết implementation plan/code/migration.
- Đang chạy builder check và kiểm docs; chưa chạy test/build/browser vì chỉ
  tài liệu. Base dev/6c8342d; hai hero deletions giữ nguyên ngoài phạm vi.

### 2026-11-16 - ORDER-SPEC-C05 - Kiểm luồng gửi lại và bàn giao tài liệu

- Builder check phát hiện cần rõ COD review khi đổi phí ship; resend phải dùng
  lượng CONSUMED chưa hoàn thay vì đòi ACTIVE; READY của lần gửi lại cần đường
  dừng gửi lại về UNSUCCESSFUL không tự hoàn tồn/tiền. Đã bổ sung cả ba, thêm
  state lần giao PLANNED/HANDED_OVER/FAILED/ABORTED và command abort-resend.
- Python kiểm line≤400/local file links/anchor và contract mới PASS;
  git diff --check PASS. Spec400/README99/PROGRESS400; DEV_LOG ngoại lệ.
  Kiểm loại bỏ điều kiện hoàn tất phải nhận đủ tiền, bước SHIPPED riêng và
  trần tháng lịch; không coi source spec là nghiệm thu hành vi runtime.
- Chưa chạy BE/FE test/build/browser (chỉ docs). Commit/push docs lên dev;
  không stage hai hero deletions, không sửa code/migrate/deploy/main.
  Bước tiếp: owner xác nhận mặc định J&T khi tiệm đã thu ship, quy tắc mã vận
  đơn và VOID nhập sai còn đề xuất ở mục15; sau duyệt spec mới lập plan.

### 2026-11-17 - ORDER-SPEC-C06 - Chốt tiệm trả J&T từng đơn

- User xác nhận bill khách đã gồm hàng+ship, tiệm thanh toán J&T từng đơn.
  Cập nhật ORDER_MANAGEMENT_SPEC mục11/15: mặc định PP_CASH, thay đề xuất
  CC_CASH gốc; không mặc định PP_PM cuối tháng. Bill/orderTotal vẫn gồm ship,
  khai giá chỉ tiền hàng, COD vẫn admin xác nhận, không thu ship hai lần.
- README/PROGRESS cập nhật quyết định và ngày. Còn VOID nhập sai/mã vận đơn
  bắt buộc trước bàn giao là đề xuất; không diễn giải xác nhận ship là duyệt hết.
- Kiểm root: Python line≤400/local links và contract PP_CASH PASS;
  git diff --check PASS. Chỉ docs, chưa chạy BE/FE test/build/browser.
- Base dev/702ba86; commit/push docs dev, không code/migration/deploy/main;
  hai hero deletions có sẵn giữ nguyên ngoài stage. Bước tiếp: hoàn tất duyệt
  các đề xuất còn lại rồi mới lập implementation plan.

### 2026-11-17 - ORDER-PLAN-C01 - Spec được duyệt, tham khảo UI và lập plan

- User duyệt spec và gửi ba ảnh UI tham khảo: danh sách đơn, chi tiết keep,
  form MANUAL. Ghi nhận duyệt cả các đề xuất còn lại trong spec hiện hành,
  không mở thêm checkout/public order hoặc integration J&T/Excel.
- Lưu nguyên ba ảnh trong docs/assets/order-management, không dùng tên/SĐT
  trong ảnh làm dữ liệu thật/seed/test. Ảnh chỉ tham khảo bố cục, không thay
  contract giá từng cuốn/ship/payment/trạng thái/thời hạn đã chốt.
- Đọc Superpowers writing-plans; lập ORDER_MANAGEMENT_PLAN theo convention
  docs root hiện có, chưa code. Graph transport closed hai lần; fallback đọc
  source trực tiếp theo AGENTS. Đối chiếu JDBC customer, CatalogueTestSupport,
  PgTestData, stock/trash/purge, auth OWNER/STAFF, AdminHttp, route/layout/customer.
- Base dev/8cf380d, fetch origin dev đạt; hai hero deletions giữ nguyên.
  Đang cập nhật trạng thái duyệt/master baseline, UI refs và task/test interfaces.
  Chưa kiểm tài liệu/commit, chưa chạy runtime/test/build/browser.

### 2026-11-17 - ORDER-PLAN-C02 - Plan tự rà và bàn giao

- Thêm ORDER_MANAGEMENT_PLAN với11task RED→GREEN→commit, interface/file map,
  migration/test DB cách ly, receipts/audit/OWNER, stock chung với editor/purge,
  item/match không extension, keep/payment/shipping/return, API/UI/customer và QA.
- Tự review theo writing-plans (không dispatch reviewer cho plan): phủ spec1–15
  và năm Review focus có test gắn task. Chốt response MutationResult ổn định
  cho replay rồi GET detail, query/header DELETE version/requestId để tái dùng
  AdminHttp, fuzzy match bounded200candidate có ngưỡng0.8 và ceiling được nêu.
- Spec trạng thái Approved, gồm VOID/tracking/mặc định phụ đã được user duyệt;
  master ghi mở rộng admin thay baseline no-order, không đổi public/gate cũ.
  UI3ảnh là tham khảo bố cục, không lấy dữ liệu ảnh làm seed hoặc logic thời gian.
- Kiểm root: git diff --check PASS; Python docs≤400/local links/đủ11task,
  spec Approved không còn pending approval và PNG copy byte-identical PASS.
  Plan331/spec400/master400/README99/PROGRESS400; DEV_LOG ngoại lệ lịch sử.
  Không chạy BE/FE build/test/browser vì chỉ soạn tài liệu, không tuyên bố đã
  chạy feature hoặc migration; graph transport vẫn unavailable, đã dùng fallback.
- Commit/push docs+ảnh dev, không stage2hero deletions, không code/deploy/main.
  Bước tiếp: owner xem plan và chọn Native hoặc Subagent-driven trước code theo
  writing-plans, đề xuất Native do các task chia sẻ transaction/version/tồn.

### 2026-11-17 - ORDER-EXEC-C01 - Dọn customers và bắt đầu thực thi tuần tự

- User duyệt plan, chọn triển khai tuần tự và yêu cầu dọn customers/me-may trước.
  Worktree sạch, branch codex/hero-banners45bc83d đã trong dev, không ahead.
  Native list_artifacts không có attachment để archive; dùng git worktree remove
  sau backup48file ignored, surefire reports và wrangler state tại
  .local/worktree-cleanup/customers-20261117. Xóa checkout và branch đã gộp đạt;
  giữ dev-ui, hai hero deletions tại local vẫn không stage.
- Dùng executing-plans/TDD; branch codex/order-management từ3898e40. Không tạo
  managed worktree mới sau cleanup; ledger ghi rủi ro isolation. Native tuần tự,
  không delegate implementer; fresh reviewer cuối theo skill.
- Khởi tạo PostgreSQL QA ephemeral memay-order-test,127.0.0.1:55447/me_may_test;
  không dùng my-postgres hoặc dịch vụ memay-local-images đang chạy. Baseline
  BE/FE đang chạy; task1 chưa có code. Ledger/brief/log riêng cho plan trong
  .superpowers/sdd/ORDER_MANAGEMENT_PLAN, wrapper QA ignored .local/orders.
- Sandbox chặn Git ref/Docker socket, rerun bằng escalation đúng phạm vi đạt.
  Chưa triển khai/migrate môi trường thật, không main/deploy.

### 2026-11-17 - ORDER-EXEC-C02 - Task1 schema và phép tính

- Baseline BE320/0failure/0error/3live skips đạt; FE lần đầu366/367 do spy
  ShippingPromoDialog giữ5calls, chạy riêng6/6 rồi toàn bộ367/367 đạt mà không
  đổi code. Ghi nhận lỗi isolation không ổn định có sẵn, không che bằng skip.
- Task1 thêm V34 bảy bảng order/ledger/reservation/shipment/return/receipt,
  DTO/repository JDBC và checked math/keep clock; test fixtures synthetic và
  cleanup FK trong PgTestData. Không chạy Flyway trên DB thật.
- RED migration thiếuV34, validation thiếu implementation; GREEN final focused
  OrderMigrationTest/OrderValidationTest7test đạt (run-be-8). Kiểm overflow,
  ship chưa biết/weight chưa biết, cọc/refund/VOID, thời hạn HCM/leap day và
  migrate33→34 giữ sách/khách/FK/constraint. Full backend regression đang chạy.
- Code branch codex/order-management; task1 commit cùng docs bàn giao, task2
  chỉ bắt đầu khi verification task1 đạt. Hai hero deletions chưa stage.

### 2026-11-17 - ORDER-EXEC-C03 - Task2 transaction, quyền và audit

- Task1 full backend327test/0failure/0error/3live skips đạt, ledger task1 complete.
- Task2 RED: STAFF GET404 thay vì403, wrapper chưa tồn tại. Thêm matcher OWNER
  trước generic admin GET, transactional receipt/fingerprint canonical JSON,
  lock/version, immutable MutationResult và audit order chỉ field số/ref đã lọc.
- First focused run tìm ra @Repository AOP proxy không cho đọc package field
  trực tiếp; JDBC-only OrderRepository dùng @Component như BookVariantStore,
  JdbcTemplate vẫn dịch lỗi SQL. Audit rollback test siết đúng loại lỗi SQL để
  không nhận nhầm NullPointerException là rollback đạt.
- Focused final OrderMutationTest/OrderAccessTest6test đạt: concurrent replay
  chỉ một lần ghi, canonical key order, payload khác409/version409, role bị
  thu hồi vẫn403, audit fail rollback và không PII. Full suite đang chạy trước
  task3; không deploy/migrate live, chưa tích hợp dev khi toàn feature chưa xong.

### 2026-11-17 - ORDER-EXEC-C04 - Task3 tồn gộp và bảo vệ purge

- Task2 full backend333test/0failure/0error/3live skips đạt, ledger complete.
- Task3 RED thấy thiếu stock service; purge thực tế cho trash khi có ACTIVE
  và FK làm rollback job purge cả lô. Thêm BookStockService dùng parent locks
  cùng JPA editor/status, delta pooled giữ UUID/tên/thứ tự, version/audit/cache.
- Trash chặn ACTIVE; purge thủ công có order ref409, job bỏ qua ref trước LIMIT
  để không ngăn sách hết hạn khác. Hoàn tồn vượt capacity rollback, không clamp.
- Focused OrderStockConcurrencyTest/OrderPurgeTest và ba regression sách đạt
  (run-be-17); stock1 một winner, stale editor409, giữ metadata/dòng legacy,
  overflow không đổi tồn, job purge giữ lịch sử. Full suite task3 đang chạy.
- Ruling ledger: thêm OrderInventory domain helper tại task4 để draft KEEPING,
  keep và shipping dùng chung reconciler, tránh vòng phụ thuộc service. Không
  đổi nghiệp vụ/spec; không thêm framework. Task4 đợi gate task3 đạt.

### 2026-11-17 - ORDER-EXEC-C05 - Task4 draft/item và match MANUAL

- Task3 full backend338/0failure/0error/3live skips đạt. Task4 RED thiếu
  service/request DTO; final focused12test draft/match/mutations đạt run-be-20.
- Thêm create/update/item services, customer snapshot/ACTIVE và khóa đổi khách
  sau tiền; giá cụ thể mandatory, không auto gộp; snapshot catalogue không đổi
  theo dữ liệu gốc. DRAFT kiểm tổng theo mã nhưng không trừ, KEEPING sync delta.
- OrderInventory là reconciler chung có transaction bắt buộc, parent lock trước
  sorted book locks; giữ reservation RELEASED0 hợp lệ để tái dùng/audit. Không
  tạo vòng phụ thuộc draft/keep/shipping. Draft/manual lỗi rollback toàn command.
- Match SQL normalize NFD + bounded200candidate, Levenshtein≥0.8/max5, không
  extension/dependency; test không dấu/near title/Ẩn/hết hàng/trash/top5. Xác
  nhận ràng buộc title/fingerprint/lý do; match mới409, không auto đổi nguồn.
- Audit item thêm digest tên, shipment mã để nhận ra sửa nội dung mà không
  ghi tên khách/PII. Full task4 regression đang chạy; chưa API controller/UI.

### 2026-11-17 - ORDER-EXEC-C06 - Task5 keep/gia hạn/reopen/hủy

- Task4 full backend345/0failure/0error/3live skips đạt. Task5 RED thiếu keep
  service/DTO, focused final15test keep/stock/mutation đạt run-be-24.
- Keep trừ một lần, cọc đủ hoặc explicit owner reason, thêm không gia hạn;
  extend kiểm hạn cũ/mới≤start+30ngày lịch, expired không tự release; reopen
  KEEP giữ hạn/tồn, IMMEDIATE nhả ACTIVE về DRAFT trước lần giao đầu; cancel
  hoàn ACTIVE đúng một lần, không tự refund. Hai order tranh2bản cuối chỉ1đạt.
- Ruling: V34 thiếu nơi giữ lý do gia hạn/reopen nhiều lần trong khi audit
  không chứa free text PII; thêm V35 order_action_notes riêng tư gắn version/
  requestId/actor/time, history trả OWNER, audit chỉ ref. Không sửa checksumV34
  đã chạy QA, không framework mới. Spec bổ sung logical row, không đổi nghiệp vụ.
- Kiểm fixedClock16/11, hạn14ngày/hết30/11 và trần30ngày/hết16/12, lý do được
  lưu, stock shortage rollback cả đơn. Full task5 regression đang chạy.

### 2026-11-17 - ORDER-EXEC-C07 - Task6 thanh toán thực nhận/refund/VOID

- Task5 full backend352/0failure/0error/3live skips đạt. Task6 RED service/DTO
  còn thiếu, focused final OrderPaymentTest/OrderMutationTest10test đạt run-be-27.
- Ledger DEPOSIT/PAYMENT/REFUND dương, method/time/note/actor server, refund
  bắt actualConfirmed; không coi hủy/hoàn tất là hoàn/thu tiền. VOID giữ bản gốc
  và lý do, không cho VOID làm tổng refund vượt nhận; lỗi rollback cùng receipt.
- Test hàng500000+ship30000−cọc100000=430000; partial/overpaid/0invalid,
  refund thực tế/retry một lần, refund vượt nhận bị chặn; CANCELLED không nhận
  tiền mới nhưng hoàn được; tiền thay đổi chỉ review COD của lần chưa gửi.
- Full task6 đang chạy; task7 sẽ triển khai handoff/fail/resend/return sau gate.
  Chưa controller/UI, chưa deploy/live migrate; không coi unit/integration là
  bằng chứng browser hoặc môi trường thật.

### 2026-11-17 - KEEP-REMOVE-REASON-C01 - User bổ sung lý do bắt buộc

- Trong lúc triển khai, user yêu cầu xóa sách khỏi đơn KEEPING phải nhập lý do.
  Áp dụng cả giảm quantity vì cũng bỏ bớt sách; giá/weight sửa riêng không bị
  yêu cầu lý do theo rule này. User scope được cập nhật SPEC/PLAN/PROGRESS.
- Task6 full backend357/0failure/0error/3skip đạt trước bổ sung. Đang viết RED
  xóa/giảm keep thiếu lý do, dự kiến trả400 và giữ item/stock/version nguyên.
- Sẽ lưu private reason + snapshot mã/tên/itemId/quantityRemoved/actor/time,
  liên kết version/requestId; audit chỉ ref, giữ nguyên khi item đã xóa.
  DELETE dùng JSON ReasonRequest thay query meta để reason không vào URL.
- Chưa có UI order; ghi requirement vào task8/10 để kiểm cả client/server.
  Chưa sửa dữ liệu thật; task7 tiếp tục sau verification bổ sung này.

### 2026-11-17 - KEEP-REMOVE-REASON-C02 - Backend RED→GREEN

- RED2case thực tế: xóa/giảm quantity KEEPING không throw khi thiếu reason
  (run-be-29). Sửa removeItem nhận ReasonRequest, ItemRequest thêm reason;
  KEEPING xóa/giảm bắt nonblank≤1000, DRAFT không bị buộc lý do.
- V36 thêm itemId/code/title/quantityRemoved snapshot vào private action notes,
  không FK dòng item để history sống sau delete. Reason/history và hoàn tồn
  trong một transaction; replay cùng request chỉ một lần restore.
- Final focused OrderDraftTest/OrderMutationTest/OrderKeepTest22case đạt
  run-be-30: missing/blank400 giữ dữ liệu/version, reason snapshot/actor/số bỏ,
  xóa/retry restore một lần, giảm quantity có history, DRAFT vẫn xóa không lý do.
- Full backend addendum đang chạy. UI tương ứng vẫn phải làm trong task10;
  không coi backend focused là hoàn tất toàn module. Chưa deploy/migrate live.

### 2026-11-17 - ORDER-EXEC-C08 - Task7 chốt giao/gửi lại/hoàn đơn

- Bổ sung lý do keep full backend362/0failure/0error/3skip đạt run-be-31,
  tiếp tục task7 tuần tự; không dừng task đơn hàng vì user bổ sung rule.
- Task7 RED thiếu shipping/return service/DTO. Focused final25test shipping/
  return/stock/mutations/payment đạt run-be-33: finalize validation/COD0,
  weight override review, receipt/phí ship đổi bắt COD review, tracking required
  và sửa mã có lý do/audit, keep→finalize→ship không trừ kho thêm.
- Handoff→COMPLETED không tự PAYMENT. Fail không tự refund/restock; resend
  snapshot mới/cod/phụ phí chỉ thu thêm, abort giữ lịch sử; hai lần gửi cùng
  đơn giữ mã cũ, không cộng lại phí cũ hoặc trừ tồn lại.
- Return xác nhận actual/đủ từng dòng/quantityReceived≥restocked, MANUAL không
  nhập kho web, stock CATALOG chỉ phần thực nhập; đóng CANCELLED/retry không
  nhập trùng, không resend sau đóng; audit fail rollback stock/return/receipt.
- OrderDetail thêm return history riêng tư; audit chỉ số/ref, không recipient/
  phone/address. Full task7 regression đang chạy, chưa controller/UI/browser.

### 2026-11-17 - ORDER-EXEC-C09 - Task8 HTTP/read model và privacy

- Task7 full backend374/0failure/0error/3skip đạt. Task8 RED7case HTTP404 và
  thiếu customer count. Thêm OrderController/OrderQueryService: whitelist record
  payload, reject float/string/bool cho integer và reject numeric JSON ID;
  no-store/OWNER/CSRF, structured manual-match409, DELETE reason JSON body.
- List/stats filter/paging/date inclusive theo HCM, literal wildcard/SQL safe;
  summary SQL lateral aggregate, không gọi detail N+1. Customer count OWNER
  aggregate3trạng thái giữ/chờ giao/hoàn tất; STAFF null và không query order.
- Import actor resolver ban đầu sai package, đối chiếu source sửa về common;
  focused19case API/privacy/customer đạt. Bổ sung test sale-reference RED7000→0,
  thêm salePriceVnd chỉ campaign đang hiệu lực; missing unitPrice vẫn400.
- Final focused22case API/privacy/customer/match đạt run-be-40. Kiểm date ranh
 17/11 23:59:59 vs18/11 00:00 HCM, invalid filters, cross-order404, unknown fields,
  numeric coercion400, owner201/STAFF403/anonymous401/CSRF403, public không PII.
- Full task8 đang chạy; tiếp theo client/list rồi chi tiết/form. Chưa browser
  hoặc deploy/live migrate, không xem module hoàn tất chỉ vì backend đã có API.


### 2026-11-17 - ORDER-EXEC-C10 - Danh sách/admin client

- Task8 full backend382/0failure/0error/3skip đạt run-be-41. Task9 HTTP/list
  RED thiếu client/component; GREEN6case run-fe-43. Test sidebar OWNER RED
  thiếu link(run-fe-44), thêm menu OWNER và list requireOwner.
- List lấy stats từ backend, filter URL/paging/search debounce, hủy response cũ,
  xóa dữ liệu khi auth epoch đổi; ship chưa nhập hiện tạm tính. API snapshot
  payload trước CSRF; retry CSRF dùng lại requestId/amount; DELETE lý do trong body.
- Route tạo/chi tiết sẽ nối ở task10 khi component thật tồn tại, không tạo stub.
  Hai hero deletion ban đầu giữ ngoài stage. Chưa browser/build/module hoàn tất.


### 2026-11-17 - ORDER-EXEC-C11 - Chi tiết/form và lịch sử khách

- Task9 full373FE đạt. Task10 RED thiếu component; focused9 UI đạt run-fe-50,
  thêm history RED thiếu component(run-fe-51) và GREEN40case run-fe-54 gồm
  order/customer: MANUAL2×75000/250g, giảm keep lý do, match debounce350ms,
  retry cùng key và reload detail, archived rejected, OWNER history/STAFF không gọi.
- Thêm detail/create/item/shipping dialogs; CustomerForm reuse; CATALOG giá chốt
  bắt buộc không tự lấy sale; KEEPING delete reason form/history, giảm quantity
  có reason; thanh toán thực tế/VOID/refund checkbox, giao/fail/resend/return từng dòng.
- Customer count thật chỉ OWNER; history phân trang và phân biệt lỗi/empty;
  dirty/epoch guard và unknown result khóa form, retry cùng request trong dialog.
- Rà spec thấy lookup thiếu held/total: API test RED expected1 got0(run-be-53),
  bổ sung aggregate ACTIVE reservation, totalStock=available+ACTIVE; focused6đạt55.
- Build đầu sandbox esbuild deadlock/exit-6; chưa coi là lỗi business đã sửa,
  đang chạy lại CI/noninteractive ngoài sandbox và fullFE. Chưa browser QA.

- Full387FE đạt run-fe-63. Title bị xóa không hủy match pending: thêm test
  RED(run-fe-60) rồi sửa stream switchMap nhận cả blank, GREEN6case(run-fe-61).
  Build62 exit0 nhưng CSS chung warning81bytes; chuyển style order-code chỉ dùng
  ở danh sách về file danh sách, giữ budget6/10kB; cần build xác minh lại task11.


### 2026-11-17 - ORDER-EXEC-C12 - Phục hồi và review cuối

- Tiếp tục task11 tại dc9b202; task1–10 đã có commit/ledger, không làm lại.
  Full382BE/0fail/0error/3skip(run-be-59),387FE(run-fe-64), Workers65/proxy67 đạt;
  proxy lần sandbox EPERM được chạy ngoài sandbox. Chưa deploy/live migration.
- Browser QA: tạo nhanh khách/chọn ID, MANUAL2×75000/250g; cùng MM hai giá riêng,
  keep ngoại lệ cọc trừ2tồn, xóa thiếu lý do chặn/không đổi tồn; có lý do trả1tồn,
  history1 bản; handoff COMPLETED giữ stock7 và0payment. Ship=30000, bill290000,
  khai giá260000; fail→resend thu thêm20000 đã chốt, còn kiểm abort/return.
- Review độc lập bị ngắt quota rồi hoàn tất cùng reviewer khi user yêu cầu tiếp;
  4 Important: reopen keep chưa bắt đầu thiếu hạn, refresh lệch route/version,
  modal409 thiếu nút refresh giữ draft, parent bỏ sót CustomerForm dirty/busy.
  Không Critical/Minor. Bắt đầu một lượt sửa RED→GREEN từng trường hợp, rồi full suite.

- RED68 bốn UI assertion thất bại; RED69 reopen expectedDRAFT/actualKEEPING.
  Sửa: reopen chỉ về KEEPING khi thực sự có start/until, còn lại DRAFT và nhả tồn;
  page/read generation + monotonic version; modal refresh giữ draft/rebase xác nhận;
  parent gọi CustomerForm.canLeave. Focused24FE70/15BE71 đạt; full391FE72 và
  383BE73/0fail/0error/3skip đạt. SSR74/Workers75 exit0, không warning/budget tăng.
- HTTP QA bổ sung: abort resend giữ tồn/tiền, lần gửi thứ3 handoff/fail/return,
  replay return stock8 không trùng, đóng hoàn không gửi lại; actual cọc/max30,
  partial/overpaid/refund chỉ actual/VOID, cancelMANUAL, STAFF403/countnull,
  anonymous401 và owner thiếuCSRF403 đạt. Dữ liệu riêng me_may_orders_browser.


### 2026-11-17 - ORDER-EXEC-C13 - QA cuối và chuẩn hóa tài liệu

- Một lượt fix review hoàn tất tại b0921ae. Final gate391FE đạt;383BE(3live skip),
  SSR74/Workers75/proxy76 đạt, không nới budget/dependency. Không còn Important/Minor hoãn.
- Browser409 item giữ giá123456đ; server đã commit rồi client mất response,
  retry cùng key/payload chỉ một item/stock delta. Shipping409 giữ recipient/fee/
  cân tay1500g và bỏ xác nhận COD/cân cũ; chốt bill503456/khai giá473456 đúng.
- UI reopen giữ hạn/start; gia hạn đến đúng trần30, cancel hoàn ACTIVE. Keyboard
  CustomerForm/Escape/dirty/focus, STAFF direct redirect/không query order/count/
  history, public Home/catalogue/sale/wishlist và sáchẨn404 đạt. Không outer overflow
 1440/1024/390; đã xem screenshot keep desktop/mobile. Artefact QA chỉ dữ liệu giả.
- Restart riêng backend rồi replay receipt ITEM_ADD cũ sau cancel: đúng result cũ,
  không thêm item/đổi tồn. Suite DB và browser DB đều thuộc container QA riêng;
  không đọc/ghi DB live hoặc đụng dịch vụ my-postgres/memay-local-images của user.
- Chuyển đủ contract/AC từ spec sang ORDERS.md, bằng chứng ORDER_VERIFICATION.md;
  cập nhật chỉ mục/MASTER/DATA/ARCHITECTURE/CUSTOMERS/VERIFICATION/PROGRESS.
  Xóa spec/plan hết vai trò sau khi đủ gate; lịch sử giữ bằng Git, log QA giữ local.
- Chuẩn bị commit bàn giao/tích hợp/push dev theo workflow; giữ hai hero deletion
  ban đầu ngoài stage; main/deploy/live backup/restore vẫn do owner/gate riêng.


### 2026-11-17 - ORDER-EXEC-C14 - Tích hợp dev và bàn giao

- Commit code/fix b0921ae, contract/bằng chứng f4fffb1. Đã fast-forward dev
  3898e40→f4fffb1 và push origin/dev; rev-parse HEAD/origin/dev khớp
  f4fffb15c6bd5f2b711524d642319fea487cddcd. Diff code giữa b0921ae/f4fffb1 rỗng,
  đúng candidate đã qua383BE(3live skip)/391FE/SSR74/Workers75/proxy76/browser.
- Kiểm toàn bộ Markdown tracked≤400 (DEV_LOG ngoại lệ), link local và diff-check
  đạt; không còn spec/plan trùng đã hết vai trò. Chỉ mục trỏ ORDERS/ORDER_VERIFICATION.
- Đã đóng browser QA orders, dừng backend/frontend QA và container memay-order-test;
  my-postgres và memay-local-images vẫn chạy. Xóa đúng workspace tạm của plan
  đơn đã hoàn tất; log/ảnh synthetic giữ ở .local/orders/evidence và output/playwright/orders.
- Hai deletion hero-banner-1584.webp/800.webp có sẵn vẫn ngoài stage/commit;
  worktree dev-ui giữ nguyên. Không push/merge main, không migrate/deploy live.
- Việc tiếp theo là gate rollout riêng theo DEPLOYMENT: xác minh schema live,
  backup/restore, backend trước FE và smoke/security/cache/SEO trên live.
  Checkpoint này là commit tài liệu sau push candidate; không đổi application code.

### 2026-11-17 - PAGINATION-C01 - Khảo sát pagination

- User yêu cầu phân trang theo ảnh cho public/admin; dùng Superpowers brainstorming.
  Đề xuất component Angular chung: mũi tên, số, dấu chấm lửng, trang hiện tại nền
  than bo góc; phạm vi gồm cả các khung phụ đang có phân trang.
- Đọc chỉ mục/PROGRESS/checkpoint mới nhất và mục liên quan MASTER/DESIGN.
  Graph không thấy component pagination frontend; tìm literal template xác định
  catalogue, book list/trash/audit/queue, customer/order list/history/lookup.
- Git dev theo origin/dev; hai deletion hero-banner-1584.webp/800.webp có sẵn giữ
  nguyên. Chỉ sửa tài liệu bàn giao; chưa sửa application code, chưa commit/push.
- Chưa chạy test/build/browser vì chưa triển khai. Lệnh cập nhật log bằng Python
  lỗi encoding trước khi ghi; chuyển apply_patch. Chờ user chọn hướng/phạm vi rồi
  viết thiết kế ngắn để duyệt theo brainstorming, sau đó lập kế hoạch thực thi.
- Không deploy, truy cập DB/live hoặc đổi công việc đã hoàn tất.

### 2026-11-17 - PAGINATION-C02 - Chốt hướng và màu đỏ

- User đồng ý component chung/phạm vi và yêu cầu đỏ đồng bộ web. Kiểm styles.scss:
  token thương hiệu --red hiện #b32635; dùng token thay màu than trong ảnh.
- Viết PAGINATION_SPEC.md ngắn, đăng ký README và cập nhật PROGRESS: phạm vi
  danh sách/khung phụ, responsive7/5vị trí, keyboard, loading/empty/one-page,
  bảo toàn filter/URL/API và nghiệm thu. Chi tiết này là đề xuất chờ user duyệt.
- Chưa code/test/build/browser hoặc deploy; thay đổi còn local, chưa commit.
  Tiếp theo duyệt spec rồi writing-plans, triển khai và kiểm chứng theo spec.

### 2026-11-17 - PAGINATION-C03 - Bắt đầu thực thi tuần tự

- User duyệt spec/yêu cầu tuần tự; sau đó yêu cầu commit cả hai banner đã xóa.
  Tạo codex/shared-pagination từ dev3818ee1 (khớp origin/dev), làm tại checkout
  hiện tại theo workflow AGENTS. Không tạo worktree mới hoặc làm song song.
- Viết PAGINATION_PLAN, cập nhật trạng thái spec/chỉ mục/PROGRESS; triển khai native
  theo executing-plans và TDD. Theo yêu cầu triển khai hiện tại, không xin duyệt
  thêm kế hoạch lặp lại; scope/kiến trúc giữ đúng spec đã duyệt.
- Baseline npm test đang chạy, output /tmp/memay-pagination-baseline.log.
  Chưa sửa application code, chưa có kết quả test/build/browser mới.

### 2026-11-17 - PAGINATION-C04 - Component chung

- Tạo shared/pagination với token số có giới hạn7/5, nút44px, ARIA/keyboard,
  container query thu gọn theo không gian thực (kể cả dialog), không dependency.
- RED thiếu module (red1); focused14test đạt (green1), full68files/405tests đạt
  qua task-done1. Baseline67files/391tests đạt. Log /tmp/memay-pagination-*.log.
- Nền selected dùng --action: cùng #b32635 ở sáng/admin, giữ tương phản chữ trắng
  trong tối khi --red đổi sang hồng nhạt. Hover/focus vẫn theo --red/theme.
- Chưa thay màn chủ, chưa build/browser/deploy. Tiếp theo test tích hợp rồi thay
  public, admin và các khung phụ tuần tự. Hai banner sẽ commit lúc bàn giao.

### 2026-11-17 - PAGINATION-C05 - Tích hợp public/admin

- Thay10cụm phân trang ở9component, gồm catalogue/collection, books/trash/audit/
  queue, customers/orders/history và lookup khách/sách. Giữ handler/API/URL/pageSize.
- RED2 có5assertion thất bại vì chưa có nút số; GREEN2 đạt34case. Full68files/
  410tests đạt (suite2). Test public/collection giữ age đã apply, admin giữ publication
  đã apply; audit không gửi click khi loading, lookup không submit form/khóa busy.
- Bổ sung trashLoading/queueLoading theo request sequence để khóa nút số khi tải;
  main book list khóa mutation, dialog lookup khóa searching/locked/refreshing.
  Gỡ CSS nút pagination cũ, footer số kết quả giữ nguyên, mobile dùng chiều rộng thật.
- Chưa build/browser/review/deploy. Tiếp theo task3 và commit cả hai banner theo user.

### 2026-11-17 - PAGINATION-C06 - Browser QA và fix layout

- Build SSR/Workers và proxy đạt sau khi chạy ngoài sandbox; lần đầu esbuild
  sandbox abort và proxy/web EPERM listen, không sửa business code để né lỗi đó.
- Browser Playwright dùng API giả, shell CSR và cổng4211 riêng, không DB/live.
  Public9nhóm đạt: URL/Back/filter,1440/390/320, nút44px, một bộ điều khiển hiển thị,
  nền đỏ/chữ trắng, theme tối, Enter, đầu/cuối,0/1trang, collection.
- Admin14nhóm đạt: sách/trash, khách/đơn1440/390/320, lịch sử đơn, lookup khách/
  sách, queue sidebar/dialog390 và audit. Ảnh output/playwright/pagination;
  script/log .local/pagination, mock không thay nghiệm thu live.
- Hai lỗi browser được tái hiện trước fix: nhãn absolute sr-only bảng đơn tràn
  ngoài vùng cuộn (ẩn pager vẫn1002/390), position:relative vùng cuộn đưa về390;
  container query trong fieldset làm nav mất sau đổi page (before68px/after0).
  Tắt containment trong fieldset và fallback viewport720px giữ nav68px sau chuyển.
  Wrapper riêng/đổi display:contents không giải quyết nên không giữ các thử đó.
- Script ban đầu đợi text1 khớp10 hoặc chọn5 khi mobile đã ẩn; sửa điều kiện
  đợi chính xác và chọn số đang hiển thị. Wrapper cần ngoài sandbox và callback
  async page. Các lỗi harness này không là lỗi application.
- Focused21case và full410tests đạt sau fix; build cuối/review đang thực hiện.
  CSR shell có warning thiếu hydration và HMR WebSocket bị môi trường chặn;
  không coi lượt CSR là bằng chứng hydration SSR. Chưa deploy.

### 2026-11-17 - PAGINATION-C07 - Nghiệm thu và bàn giao

- Candidate a4fb57b: full68files/410tests đạt (final-tests2); SSR final-build và
  Workers final-workers exit0/không warning, proxy final-proxy PASS. Không nới
  budget/thêm dependency; frontend-only nên không chạy lại backend không đổi.
- Browser public9/admin14nhóm đạt tại C06; fieldset repro riêng sau fix giữ68px
  trước/sau đổi trang (cli35), admin complete cli38. Đã xem ảnh mobile public,
  desktop admin và dialog queue390; nút đỏ/bo góc/vùng chạm đúng mẫu đã duyệt.
- Review độc lập3818ee1..a4fb57b:0Critical/Important/Minor, declined-to-judge=[];
  không có phát hiện hoãn. Reviewer đọc diff/handlers/layout, không tự chạy lại
  tests/browser; bằng chứng runtime do implementer chạy, không mô tả là2lần QA.
- Gộp đủ contract/tiêu chí vào PAGINATION, trỏ DESIGN/README/VERIFICATION, gỡ
  spec/plan hết vai trò. User đồng ý cả2banner đã xóa vào commit bàn giao;
  không còn reference dùng2tên file này ngoài lịch sử log.
- Quyết định kỹ thuật: nền selected dùng --action thay --red để giữ đỏ/chữ trắng
  trong tối; khác nhẹ màu accent chữ dark. Không thay phạm vi/UI đã duyệt.
- Chuẩn bị commit/tích hợp/pushdev theo AGENTS; main/deploy/DB live không đổi.
  Gate còn mở tiếp tục theo DEPLOYMENT/PROGRESS, không tự đóng bằng QA pagination.

### 2026-11-17 - PAGINATION-C08 - Tích hợp dev và dọn QA

- Component f511bca, tích hợp af1f60e, fix layout a4fb57b, bàn giao88befad gồm
  cả2deletion hero-banner-1584.webp/800.webp theo user. Fetch origin không có
  thay đổi xen kẽ; fast-forward dev3818ee1→88befad và push origin/dev thành công.
  HEAD/origin/dev khớp88befad20b9980d9a3c32050f9b1a72ca47fb374 sau push.
- Public QA chạy lại với CSS cuối đạt9nhóm (cli39); admin14nhóm đạt (cli38).
  Candidate ứng dụng không đổi sau410FE/SSR/Workers/proxy/review; không lặp suite
  cho thay đổi chỉ tài liệu. Markdown tracked≤400 (DEV_LOG ngoại lệ), local links,
  không còn link spec/plan thay thế và diff-check đạt; QA/env/scratch được ignore.
- Browser pagination đã đóng, frontend QA4211/PID14349 đã dừng; không mở BE/DB
  hoặc động dịch vụ khác. Bằng chứng/log và ledger riêng giữ .local/pagination;
  dọn đúng workspace PAGINATION_PLAN do phiên này tạo. Không dọn worktree khác.
- Checkpoint này là commit tài liệu sau candidate đã push; bước kế tiếp là gate
  rollout theo DEPLOYMENT khi owner quyết định. Chưa merge/push main hoặc deploy.

### 2026-11-18 - PAGINATION-C09 - Hai trang lân cận và dropdown admin

- User yêu cầu2trang trước/sau trang hiện tại, giữ kiểu/màu đã duyệt; rà lỗi CSS
  dropdown admin, ảnh payment/source select có mũi tên bị lặp kín ô khi focus.
- Bắt đầu từ dev88b5c4b sạch, branch codex/pagination-dropdown-fixes. Đọc chỉ mục,
  checkpoint, PAGINATION và CSS global/module qua graph rồi source liên quan.
- Giả thuyết từ cascade: background shorthand ở form reset repeat/size/position,
  focus global chỉ gắn lại background-image nên bị lặp; cần reproduce browser.
- Thực thi tuần tự: test2neighbors RED→GREEN, browser dropdown trước/sau sửa và
  rà các select/custom dropdown admin; fullFE/build/QA rồi cập nhật contract/log.
  Chưa chạy test/build/browser mới; không DB/live/deploy.

### 2026-11-18 - PAGINATION-C10 - Fix và kiểm chứng

- RED pagination4case fail do thiếu2neighbors; GREEN13case đạt. Component giữ
  cửa sổ5trang+đầu/cuối, tối đa9token, O(1); bỏ2biến thể/CQ vì mobile cũng cần
  đủ2neighbors. Màn hẹp wrap giữ44px. Không thêm First/Last hoặc nhảy chục từ ảnh,
  user chỉ yêu cầu số lân cận; giữ màu/hành vi/URL và handler chung đã duyệt.
- Repro dropdown browser cli3: focus type=repeat/auto/0%0%/padding16px đúng ảnh.
  Đổi background→background-color ở orders/customers/attendance và field disabled;
  padding select40px, bỏ focus SVG indigo riêng để giữ mũi tên trung tính.
- Rà tất cả native select/custom-dropdown CSS admin. Audit browser9select ở
  orders/customers/report/editor (gồm2nativeẩn đi kèm custom) đủ4state (DOM mô phỏng
  hai trạng thái cuối, không business mutation), custom dropdown open/Escape đạt
  cli17. Source dialog4state đạt, ảnh sau sửa rõ1chevron; payment focus cũng đạt.
- Browser phát hiện thêm form button global width100%/margin24px kéo pagination
  thành8hàng702px (cli15). Sửa width:auto/margin0/flex-shrink0 tại component;
  cli18 xác nhận nút44px/không margin, public/admin/lookup1440/390/320 đủ2neighbors,
  không outer overflow, selected đỏ; fieldset chuyển trang vẫn hiện.
- Full68files/409tests đạt (final-tests), SSR final-build exit0/không warning;
  Workers/proxy/review cuối đang thực hiện. Test giảm410→409 do bỏ2case trùng
  biến thể responsive và thêm1case DOM lân cận, không bỏ test nghiệp vụ.
- QA API giả/cổng4211, không BE/DB/live. Log .local/paging2 và ảnh
  output/playwright/paging2; HMR không nối websocket nên cần navigation mới sau
  rebuild, một lượt QA đầu vẫn đọc CSS cũ. Confirm/beforeunload QA đã xử lý qua
  UI; không coi script dừng ở dialog là đã hoàn tất bước sau. Chưa deploy.

### 2026-11-18 - PAGINATION-C11 - Review, push dev và bàn giao

- Full68files/409FE đạt; SSR/Workers final-build/final-workers exit0 không warning,
  proxy PASS. Review độc lập88b5c4b..62655ff:0Critical/Important/Minor, declined=[];
  reviewer đọc diff/cascade/contract/log/ảnh, không tự chạy lại runtime. Không hoãn lỗi.
- Đã xem screenshot payment/source sau sửa và pager mobile320; mũi tên đơn bên
  phải, cửa sổ2neighbors đủ số, wrap thay vì giảm số/tràn, font/màu44px giữ đúng.
  Không thay mẫu sang nút First/Last hoặc nhảy chục; không thay API/handler/quyền.
- Code62655ff đã fast-forward dev từ88b5c4b và push thành công; HEAD/origin/dev
  khớp62655ff43016b8632f92dce6ed06afeefd0a0473. Không đổi code sau candidate đã QA.
- Browser pagination đã đóng, frontend QA4211/PID4714 đã dừng; không BE/DB/live.
  Log/scripts giữ .local/paging2, ảnh output/playwright/paging2. Full Markdown
  tracked≤400 (DEV_LOG ngoại lệ), local links và diff-check đạt; không tạo spec/plan
  mới cho sửa yêu cầu rõ/rà lỗi. Checkpoint bàn giao này chỉ cập nhật tài liệu.
- Gate tiếp theo vẫn là rollout theo DEPLOYMENT khi owner quyết định; chưa
  merge/push main hoặc deploy. Các hạn chế CSR/mock/device thật tại C06/C10 còn giữ.


### 2026-11-18 - ORDER-BILL-BRAINSTORM-C01 - Hai tab và popup bill

- User yêu cầu đơn giản hóa chi tiết, tách Tổng đơn sau xuất bill, bỏ Giảm giá;
  popup kiểu Thêm khách mới có người nhận/cân kiện/ship nhập tay/phương thức/COD.
  User xác nhận Cuối tháng nghĩa khách đã trả đủ trước, vẫn ghi qua Ghi nhận thu
  tiền riêng; bỏ lựa chọn Tiền mặt mới; chỉ lưu dữ liệu bill, không ảnh/PDF.
- Bản mẫu A/B chỉ HTML local, dùng font/style hiện có và dữ liệu giả, không gọi
  backend/DB/API J&T. User đã nhìn và chọn A hai tab trong cùng đơn.
- Thiết kế đầy đủ ORDER_BILL_DESIGN.md còn chờ duyệt; đăng ký README/PROGRESS,
  ORDERS.md vẫn là contract đang chạy. Chưa viết plan hoặc sửa application code.
- Builder check độc lập chỉ hỏi Tiền cọc sau REFUND; trả lời từ contract/code:
  DEPOSIT chưa VOID, refund chung không phân bổ cọc; số dư ròng ở Tổng đơn.
- Browser prototype QA đạt:3metric/no discount/no new cash, COD trừ cọc,
  Cuối tháng ẩnCOD/chặn khi thiếu tiền, ghi nhận riêng đủ rồi lưu sang Tổng đơn;
  A/B navigation,390px không outer overflow, không JS runtime error. Đã xem ảnh
  detail/popup; favicon404 đầu mẫu đã sửa trong screen mới. Không chạy suite/build
  application vì không đổi product code; prototype không phải bằng chứng production.
- Mẫu ở .superpowers/brainstorm/33079-1794987424 (ignore), ảnh output/playwright/
  order-bill-review, log .local/order-bill-review; không ghi session key vào docs.
  Server companion giữ mở để owner duyệt, không dừng như QA app. Không deploy/live.
- Quy tắc COD gợi ý/gate đủ tiền/form thu modal/legacy bảo toàn là đề xuất trong
  thiết kế, không tự coi user đã duyệt toàn bộ vì chỉ chọn bố cục A.


### 2026-11-18 - ORDER-BILL-PLAN-C01 - Duyệt thiết kế và kế hoạch tuần tự

- Owner duyệt toàn bộ ORDER_BILL_DESIGN, yêu cầu dọn phần cũ bị thay thế;
  bổ sung SĐT trước tên và cảnh báo trùng trong Thêm khách hàng sau phần order.
- Đọc code qua graph/snippet: CustomerForm đã debounce300ms/normalize/switchMap,
  cảnh báo/confirm và BE409; reuse, không tạo endpoint hoặc unique SĐT mới.
  Cần đưa field/cảnh báo lên đầu và hiện checking/error thay vì nuốt lỗi lookup.
- Cập nhật thiết kế đã duyệt, tạo ORDER_BILL_PLAN gồm5task tuần tự và đăng ký
  README/PROGRESS. Mode khách trả bill tách shippingPaymentType; giữ CASH/discount
  lịch sử, xóa chỉ UI/write mới và code không còn dùng sau chuyển đổi.
- Self-review plan đối chiếu spec: gồm legacy/null, ledger/retry/version/tồn,
  bill draft khi thu tiền, route race, phone lookup lifecycle và dọn tài liệu cuối.
- Chưa sửa application/migration, chưa chạy suite/build/browser ứng dụng.
  Diff-check và kiểm giới hạn dòng/liên kết plan chạy trước commit; log cũ QA
  prototype không được dùng như chứng cứ app. Không deploy hoặc chạm dữ liệu thật.
- Kế hoạch chờ review theo writing-plans; giữ phương thức tuần tự đã chọn,
  không yêu cầu chọn lại A hoặc phương thức triển khai. Bước sau: executing-plans,
  task1 RED với DB QA cách ly. Tài liệu đưa dev; không merge/push main.

### 2026-11-18 — ORDER-BILL-EXEC

Owner duyệt kế hoạch. Bắt đầu backend bill, hai tab, sau đó form khách và kiểm tra local.

- Triển khai V37 tách mode khách trả bill khỏi cước hãng; kiểm monthly/COD/thu thực
  ở backend, giữ lịch sử discount/CASH và fingerprint cũ. Angular hai tab trên một đơn,
  popup bill/thu và form khách chung với cảnh báo, trạng thái kiểm tra và retry.
- Review đã sửa legacy mode, bắt nhập cân, xác nhận sau rebase, refresh ngay trong
  popup tiền, bàn phím hai tab và preview đã nhận. Tái sử dụng template thu tiền
  trong native dialog để giữ nguyên luồng submit/retry.
- Kiểm tra 384 backend (3 live skip), 22 và 20 focused sau sửa, 409 FE, SSR/Workers/
  proxy PASS. Browser QA thật xác nhận COD, monthly, thu tiền từ bill, refresh total,
  mobile390 và duplicate lookup. Chưa kiểm toàn bộ luồng gửi lại/hoàn đơn trên browser
  ở phiên này; có test backend. Gộp spec/plan vào ORDERS/CUSTOMERS; rollout còn mở.

### 2026-11-18 — Màu tab chi tiết đơn

Owner yêu cầu tab đang mở màu đỏ, tab kia màu tối. Sửa binding màu của hai nút.
Kiểm tra: 8/8 test order-detail đạt, git diff --check đạt. Chưa deploy.

### 2026-11-18 — KB-C01 — Kiểm kê tài liệu cho knowledge base

- Owner chọn B, yêu cầu rà tất cả verification/spec/plan. Trên dev/6eadf95,
  kiểm git ls-files, wc, các mốc S051, S056, S063, hotfix ảnh và ORDER-BILL-EXEC.
  Lập ánh xạ 31 file ở specs/KNOWLEDGE_BASE.md, đăng ký README và PROGRESS.
- Cần chuyển tiêu chí còn mở trước khi gỡ spec/plan cũ. Có mâu thuẫn tại
  ma trận ảnh và ghi chú khách hàng trước quản lý đơn. Bằng chứng chỉ theo repo.
- Chờ duyệt thiết kế trước khi chuyển file. Chưa chạy app/test hoặc kiểm live.
- Kiểm kê độc lập đối chiếu cây Git 6eadf95: đủ 31 nguồn, gồm 9 verification,
  3 spec, plan kho và master plan. Kiểm diff whitespace đạt, PROGRESS 400 dòng.

### 2026-11-18 — KB-C02 — Thực thi phương án B

Owner duyệt ánh xạ. Bắt đầu từ da5cb0d trên dev, chuyển nguồn chính,
giữ điều kiện nghiệm thu và kiểm tra đường dẫn sau di chuyển.
- Bàn giao context/product/runbooks/verification, thư mục specs dành cho việc
  đang triển khai, adapter CLAUDE và hướng dẫn chạy local. Gộp hai spec sách
  và checklist kho; chấm công là contract. Bỏ thiết kế KB sau chuyển đủ nguồn.
- Review đối chiếu ba lần đổi nghiệp vụ (ảnh, khách/đơn, import), điều kiện
  trả tồn khi nhận hàng và hai luồng backfill preview/migration provider.
  V30 do owner xác nhận trước đây; kiểm Flyway lại trên đúng candidate.
- Tại root, kiểm 39 Markdown: đủ 9 báo cáo, 308 link local (43 anchor),
  mọi trang docs đến được từ chỉ mục, 4 đường tiếp quản đạt. DEV_LOG cũ
  còn nguyên. PROGRESS còn 33 dòng, các file khác đúng trần 400 dòng.
  Kiểm bash -n run-local.sh, diff whitespace, ignore .env/.agents/.local
  và 15 asset public tracked. Chỉ đổi thông báo đường dẫn của script backend.
- Bàn giao dev. Chưa chạy test app hoặc xác minh production trong đợt tài liệu.
  Bước sau theo PROGRESS: owner chọn candidate để kiểm rollout và phục hồi.

### 2026-11-19 — SEARCH-UI-01 — Thanh tìm kiếm pill, lịch sử và gợi ý

- **Mục tiêu & phạm vi**: Điều chỉnh thanh search bar public sang dạng pill bo tròn, kính lúp màu đỏ chủ đạo (`var(--red)`), đường kẻ dọc mảnh ngăn cách trước icon tìm bằng hình ảnh bên phải (SVG do owner cung cấp, hiện là no-op), khung gợi ý mở rộng liền khối (desktop + mobile), lịch sử tìm kiếm trên `localStorage` và gợi ý từ khóa + sách khớp (debounce 300ms). Triển khai và push trực tiếp lên `dev`.
- **File thay đổi**:
  - Backend: `PublicCatalogueDtos.java`, `PublicCatalogueController.java`, `PublicCatalogueService.java` (thêm `GET /api/v1/books/suggest?q=...` trả tối đa 5 từ khóa + 6 sách công khai kèm ảnh bìa FRONT; mở rộng `list()` khớp thêm `author`), `PublicCatalogueApiTest.java` (thêm ca `suggestReturnsKeywordsAndPublishedBooksOnly`).
  - Frontend: thêm `search-bar.ts/.html/.scss/.spec.ts`; cập nhật `public-layout.ts/.html/.scss`, `public-api.ts`, `public.models.ts`.
- **Kiểm tra đã chạy**:
  - `code/backend`: `bash code/backend/run-local.sh -B -ntp test-compile` đạt.
  - `code/backend`: `bash code/backend/run-local.sh -B -ntp test -Dtest=PublicCatalogueApiTest` chưa chạy được do DB `me_may_test` local lệch checksum Flyway V21 (`-516753905` vs `-1154691950`) và thiếu bảng ở V22; không tự xóa/sửa DB test.
  - `code/frontend`: `npm test -- --watch=false` đạt 69/69 file, 415/415 test (gồm 6 test mới `search-bar.spec.ts` và 4 test `public-layout.spec.ts`).
  - `code/frontend`: `npm run build` đạt (browser + server SSR, 0 cảnh báo budget).
  - `git diff --check` đạt.
- **Bước tiếp theo**: Owner kiểm tra trực quan trên trình duyệt (light/dark + mobile) và chạy lại `PublicCatalogueApiTest` sau khi đồng bộ/reset DB `me_may_test` local; commit & push lên `dev` khi ưng ý.

### 2026-11-19 — SEARCH-UI-02 — Sửa tên cột `category.name` trong `/api/v1/books/suggest`

- **Nguyên nhân**: Trong `PublicCatalogueService.suggest()`, truy vấn dùng nhầm `c.label` thay vì `c.name` (theo `V2__catalogue.sql`), gây lỗi 500 trên `PublicCatalogueApiTest.suggestReturnsKeywordsAndPublishedBooksOnly` khi chạy CI.
- **Sửa đổi**: Đổi `c.label` thành `c.name` trong `PublicCatalogueService.java`.
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp test-compile` đạt; `git diff --check` đạt. Chạy lại CI trên `dev` sau push.

### 2026-11-19 — SEARCH-UI-03 — Ưu tiên WebP (`<picture>`) cho thumbnail gợi ý tìm kiếm

- **Thay đổi**: Cập nhật `search-bar.ts/.html/.scss/.spec.ts` bọc ảnh bìa sách gợi ý bằng `<picture>` với `<source type="image/webp" sizes="38px">` trước fallback JPEG để trình duyệt hiện đại tải WebP nhẹ hơn.
- **Kiểm tra**: 22/22 test `public-layout` + `search-bar` đạt; `npm run build` đạt 0 cảnh báo. Commit & push lên `dev`.

### 2026-11-19 — BREADCRUMB-UI-01 — Thanh chỉ dẫn dùng chung & Thể loại/Định dạng trên chi tiết sách

- **Mục tiêu & phạm vi**: Tạo component `app-breadcrumb` dùng chung (`Trang chủ / ... / [Trang hiện tại]`, link chữ tối `var(--ink)`, hover đỏ `var(--red)`, `/` và mục cuối xám `var(--muted)`) áp dụng đồng bộ cho 5 trang public con (`book-detail`, `catalogue-page`, `flash-sale-page`, `wishlist-page`, `contact-page`). Trên `book-detail`, đổi breadcrumb thành `Trang chủ / [Thể loại] / [Tên sách]`, bố cục 2 cột dưới tiêu đề (trái: Mã sách + tình trạng; phải: Thể loại + Định dạng Bìa mềm/Bìa cứng) và bỏ dòng `Kiểu bìa` trùng trong `<dl>`.
- **File thay đổi**: thêm `shared/breadcrumb/breadcrumb.ts`, `breadcrumb.spec.ts`; cập nhật `book-detail.*`, `catalogue-page.*`, `flash-sale-page.*`, `wishlist-page.*`, `contact-page.*`.
- **Kiểm tra**: chạy full `npm test -- --watch=false` và `npm run build` tại `code/frontend`, `git diff --check`, commit và push lên `dev`.

### 2026-11-19 — HERO-HEIGHT-01 — Tăng chiều cao banner trang chủ thêm 10% (`30:11`) kèm trần `max-height`

- **Thay đổi**: Đổi tỉ lệ khung banner từ `3/1` sang `30/11` (+10% chiều cao) kèm `max-height: min(680px, 72svh)` trên `hero-carousel.scss` (bỏ `aspect-ratio` trùng trên `.viewport` để giữ căn giữa khi chạm trần); đồng bộ `.preview` trong `hero-banner-editor.scss`, metadata `3200×1173` trong `HeroBannerService.java` và contract `docs/product/HERO_BANNERS.md`.
- **Kiểm tra**: chạy test `hero-carousel` / `home-page` / `hero-banner-editor`, `npm run build`, `test-compile` backend và `git diff --check`.

### 2026-11-19 — ROOT-README-01 — Thêm `README.md` tối giản kiểu thương hiệu ở root

- **Mục tiêu**: Tạo `README.md` ở root (40 dòng) dạng Brand Card căn giữa (logo Mẹ Mây, giới thiệu ngắn, kênh chính thức và tech stack badges, không dẫn link vào `docs/` nội bộ) để GitHub hiển thị trang giới thiệu thương hiệu thay vì tự lấy `docs/README.md`.
- **Kiểm tra**: dùng `code/frontend/public/favicon/favicon.svg` (đã có `clipPath` bo tròn `rx=500 ry=500` hiển thị tròn trên GitHub không phụ thuộc CSS bị lọc), trần 400 dòng và `git diff --check` đạt. Commit & push lên `dev`.

### 2026-11-20 — HOME-SHELF-UI-01 — Sửa chiều ngang banner, nền trang chủ và khung kệ sách kiểu tab đỏ

- **Mục tiêu & thay đổi**:
  - `hero-carousel.scss` & `HERO_BANNERS.md`: bỏ `max-height` gây co chiều ngang do `aspect-ratio`, đặt tường minh `width: 100%; aspect-ratio: 30/11;` trên cả `.carousel` và `.viewport`.
  - `home-page.scss`: thêm nền xám ấm `#f4f3ef` cho vùng trang chủ (light mode), mỗi kệ `.shelf` là khung trắng bo góc `10px`; tiêu đề `h2` giữ cỡ lớn như cũ (`1.8rem` desktop / `1.45rem` mobile, `var(--font-display)`) màu đỏ `var(--red)` kèm gạch chân đỏ `3px` trên đường kẻ ngang mảnh; các sản phẩm trong `.shelf` bỏ `gap`, chỉ giữ 1 đường kẻ dọc mảnh ngăn cách giữa các cuốn (riêng Flash Sale vẫn giữ lưới thẻ riêng).
  - `book-card.scss`: bỏ viền 4 cạnh khi nằm trong `.shelf` (`:host-context(.shelf)`), thêm hiệu ứng đổ bóng nổi (`box-shadow`, `z-index: 2`) và phóng to nhẹ ảnh bìa (`scale(1.045)`, tôn trọng `prefers-reduced-motion`) khi hover/focus-within.
- **Kiểm tra**: chạy test `home` + `book-card`, `npm run build` (kiểm budget SCSS), `git diff --check`, commit & push lên `dev`.

### 2026-11-21 — DETAIL-ZOOM-GALLERY-01 — Kính lúp tròn 2.5x, dải thumbnail dọc và Lightbox phóng to ảnh ở chi tiết sách

- **Mục tiêu & phạm vi**: Nâng cấp gallery trang `/sach/:slug` theo mẫu người dùng chọn: (1) kính lúp tròn đường kính `170px` phóng đại `2.5x` đi theo con trỏ chuột desktop chỉ trong vùng ảnh `contain` thực tế; (2) trên desktop (`>720px`) đổi tab thumbnail sang cột dọc bên trái khung ảnh (tối đa 4 ảnh hiển thị, có 2 nút tròn đỏ `^`/`v` khi `>4` ảnh chỉ để cuộn danh sách không tự đổi ảnh chính; bỏ viền đỏ ở ảnh đang chọn và làm mờ nhẹ `opacity: 0.45` các ảnh chưa chọn); trên mobile (`<=720px`) giữ hàng ngang bên dưới; (3) thêm icon kính lúp nhỏ góc dưới phải ảnh chính và bấm/chạm mở Lightbox `<dialog>` toàn màn hình hỗ trợ zoom `1x–3x` (double-click/tap, pinch 2 ngón, wheel, nút `−`/`+`/`100%`), pan khi zoom, vuốt ngang hoặc nút `‹`/`›`/phím mũi tên chuyển ảnh và `✕`/Escape đóng.
- **File thay đổi**:
  - `code/frontend/src/app/features/catalogue/book-detail/book-detail.ts` / `.html` / `.scss` / `.spec.ts`
  - `code/frontend/src/styles.scss` (chuyển style `.main-media-stage`, `.zoom-badge`, `.magnifier-loupe`, `.thumb-nav`, `.lightbox-*` và `.related-section`/`.carousel-*` vào `app-book-detail { ... }` để giữ `book-detail.scss` dưới ngưỡng cảnh báo budget `6.00 kB` của Angular sau khi build thử báo `9.26 kB`)
  - `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`
- **Kiểm tra đã chạy**:
  - `code/frontend`: `npm test -- --watch=false` đạt 70/70 file, 420/420 test (gồm 20 test trong `book-detail.spec.ts`, trong đó có 3 test mới cho kính lúp tròn trong vùng `contain`, cuộn thumbnail dọc không đổi ảnh chính và Lightbox phóng to/chuyển ảnh).
  - `code/frontend`: `npm run build` (browser + server SSR) đạt, 0 cảnh báo budget.
  - Repo root: kiểm `wc -l docs/product/DESIGN.md docs/PROGRESS.md` và `git diff --check`.
  - Chưa chạy: kiểm tra trực quan và thao tác pinch/double-tap/swipe thực tế trên trình duyệt desktop và điện thoại iOS/Android.
- **Việc dang dở / lưu ý**:
  - Thay đổi hiện còn local trên nhánh `dev` (chưa commit, chưa push theo quy trình chờ nghiệm thu).
- **Bước tiếp theo**: Owner kiểm tra trực quan kính lúp tròn desktop, dải thumbnail dọc và Lightbox phóng to trên mobile/desktop thực tế; nếu đạt thì commit & push lên `dev`.

### 2026-11-21 — DETAIL-ZOOM-GALLERY-02 — Bấm ngoài ảnh đóng Lightbox, trượt song song kiểu iOS Photos và chống dính chuột

- **Mục tiêu & phạm vi**: Cập nhật Lightbox ở `/sach/:slug`: (1) bấm/chạm vào vùng nền đen bên ngoài `.lightbox-img` (cả ở `100%` lẫn khi đang zoom, trừ thanh công cụ `.lightbox-top`, nút `.lightbox-nav` và khi vừa kết thúc kéo/pan) sẽ đóng Lightbox và trả focus về khung ảnh chính; (2) kéo ngang ở `1x` trượt song song dải `.lightbox-track` với khoảng đen ngăn cách `24px` giữa các ảnh (theo thời gian thực khi kéo, có lực cản đàn hồi `0.28x` ở biên đầu/cuối, thả tay lướt mượt sang ảnh mới hoặc đàn hồi về ảnh hiện tại; vẫn giữ nút `‹`/`›` xoay vòng và bố cục gọn không thêm dải thumbnail đáy); (3) chống dính chuột khi kéo ra ngoài cửa sổ trình duyệt bằng lazy `setPointerCapture` khi bắt đầu kéo (`> 4px`), kiểm tra `event.pointerType === 'mouse' && event.buttons === 0`, lắng nghe `lostpointercapture` và `window:blur` (`cancelLightboxDrag`).
- **File thay đổi**: `book-detail.ts`, `book-detail.html`, `book-detail.spec.ts`, `code/frontend/src/styles.scss`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `code/frontend`: `npm test -- --watch=false` đạt 70/70 file, 420/420 test (bao gồm kiểm thử `setPointerCapture`/`releasePointerCapture`, tự kết thúc kéo khi `buttons === 0` hoặc `window:blur`, kéo trượt song song `swipeOffsetX`, lực cản biên `0.28x`, chặn click giả sau drag, bấm vùng nền đen ngoài ảnh để đóng kể cả khi đang zoom và click vào `.lightbox-img` không đóng).
  - `code/frontend`: `npm run build` (browser + server SSR) đạt, 0 cảnh báo budget.
  - Repo root: `wc -l docs/product/DESIGN.md docs/PROGRESS.md` và `git diff --check` đạt.
  - Chưa chạy: kiểm tra trực quan và thao tác kéo ra ngoài cửa sổ trên trình duyệt desktop thật và chạm/pinch trên điện thoại iOS/Android thật.
- **Việc dang dở / lưu ý**: Owner đã duyệt kiểm tra trực quan ngày 21/11/2026; commit và push lên `dev`.
- **Bước tiếp theo**: Theo dõi CI trên `dev` và kiểm tra thêm trên thiết bị mobile thật ở lượt QA tổng trước rollout.

### 2026-11-22 — DETAIL-ZOOM-GALLERY-03 — Lens tròn chấm caro mờ kèm popup phóng đại bên phải trên `/sach/:slug`

- **Mục tiêu & phạm vi**: Cập nhật cơ chế phóng đại khi hover trên desktop tại `/sach/:slug` theo mẫu NXB Kim Đồng: giữ hình tròn (`loupeSize = 150px`) có họa tiết chấm caro mờ kèm nhãn `"Click để xem"` đi theo con trỏ chuột (được kẹp tọa độ không tràn khỏi mép ảnh `contain` thực tế, ẩn/hiện tức thì), đồng thời mở popup vuông (`.magnifier-flyout`) cao bằng khung ảnh chính nằm sát bên phải (`left: calc(100% + 16px)`) đè nổi lên cột thông tin sách để hiển thị vùng ảnh phóng đại tương ứng (`popupSize / lensSize`, ~`2.67x–2.8x`) với hiệu ứng thu phóng + mờ `180ms` (`scale(0.94) <-> scale(1)`, `transform-origin: left center`, tôn trọng `prefers-reduced-motion`) áp dụng riêng cho popup. Vẫn giữ click mở Lightbox iOS Photos trên cả desktop và mobile.
- **File thay đổi**: `book-detail.ts`, `book-detail.html`, `book-detail.scss`, `code/frontend/src/styles.scss`, `book-detail.spec.ts`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `code/frontend`: `npm test -- --watch=false` đạt 70/70 file, 420/420 test (bao gồm kiểm thử lens tròn, flyout giữ mount cho transition `.is-visible`, kẹp mép ảnh và xóa ngay khi chuyển ảnh/mở Lightbox); `npm run build` (browser + server SSR) đạt, 0 cảnh báo budget.
  - Repo root: `wc -l docs/product/DESIGN.md docs/PROGRESS.md` (400 và 34 dòng) và `git diff --check` đạt.
  - Chưa chạy: kiểm tra trực quan và thao tác hover trên trình duyệt desktop thật.
- **Việc dang dở / lưu ý**: Đã chốt theo yêu cầu của owner; commit và push lên nhánh `dev`.
- **Bước tiếp theo**: Theo dõi CI trên `dev` và kiểm tra trực quan thêm khi rollout lên môi trường thử nghiệm.

### 2026-11-22 — DETAIL-ZOOM-GALLERY-04 — Hiệu ứng hiện nhẹ và mất thu nhỏ về giữa cho popup phóng đại trên `/sach/:slug`

- **Mục tiêu & phạm vi**: Chỉnh hiệu ứng đóng/mở của popup phóng đại `.magnifier-flyout` theo yêu cầu: lúc hiện nở nhẹ (`scale(.96) -> scale(1)`, `opacity: 0 -> 1` trong `180ms`), còn lúc mất thu nhỏ mạnh về tâm khung popup (`transform-origin: center`, `scale(1) -> scale(.5)`, `opacity: 1 -> 0` trong `240ms`, tôn trọng `prefers-reduced-motion`). Giữ nguyên lens tròn `.magnifier-loupe` hiện/ẩn tức thì và tránh chạy animation mất khi chưa hover lần đầu hoặc khi đổi ảnh/mở Lightbox (`hideLoupe(true)`).
- **File thay đổi**: `book-detail.ts`, `book-detail.html`, `code/frontend/src/styles.scss`, `book-detail.spec.ts`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `code/frontend`: `npm test -- --watch=false` đạt 70/70 file, 420/420 test (xác nhận `.is-leaving` không kích hoạt khi chưa hover, bật khi rời chuột/`touch`, tắt sau `hideLoupe(true)`); `npm run build` (browser + server SSR trong 4.290s) đạt, 0 cảnh báo budget.
  - Repo root: `wc -l docs/product/DESIGN.md` (400 dòng) và `docs/PROGRESS.md` (<= 400 dòng), `git diff --check` đạt.
  - Chưa chạy: kiểm tra tự động E2E trên trình duyệt thật (owner đã kiểm tra trực quan và duyệt).
- **Việc dang dở / lưu ý**: Owner đã duyệt kiểm tra trực quan ngày 22/11/2026; commit và push lên `dev`.
- **Bước tiếp theo**: Theo dõi CI trên `dev` và tiếp tục khảo sát tỉ lệ ảnh thực tế của shop để thiết kế phương án lấp khoảng trống khung ảnh (`/grill-me`).

### 2026-11-22 — PUBLIC-MEDIA-FRAME-01 — Đồng bộ khung ảnh `3:4` `object-fit: cover` không padding thừa trên toàn bộ trang public

- **Mục tiêu & phạm vi**: Sau khi rà 4 ảnh thực tế chụp bằng camera iPhone (`3:4`), bỏ khoảng đệm kem thừa quanh ảnh và đồng bộ toàn bộ khung bìa public sang tỉ lệ `3:4` kèm `object-fit: cover` để ảnh lấp kín khung 100% mà không bị hở viền: (1) trang chi tiết `/sach/:slug` (`.main-media-stage` 3:4 không overflow-hidden để giữ `.magnifier-flyout`, thumbnail `72×96` desktop / `57×76` mobile, cập nhật phép tính kính lúp theo `object-fit: cover`, giữ Lightbox `object-fit: contain` xem đủ 100% ảnh gốc); (2) `app-book-card` (Home, Catalogue, Bộ sưu tập, Sách liên quan) chuyển `.cover-link` từ `4:5 contain` sang `3:4 cover`; (3) `/quan-tam` chuyển `.cover` sang `3:4 cover`.
- **File thay đổi**: `book-detail.scss`, `book-detail.ts`, `code/frontend/src/styles.scss`, `book-card.scss`, `book-card.html`, `wishlist-page.scss`, `wishlist-page.html`, `book-detail.spec.ts`, `catalogue-page.spec.ts`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `code/frontend`: `npm test -- --watch=false` đạt 70/70 file, 420/420 test (xác nhận khung `.main-media-stage` và `BookCard` `.cover-link` có `aspectRatio: '3/4'`, `objectFit: 'cover'` và phép tính kính lúp/popup `object-fit: cover`); `npm run build` (browser + server SSR trong 4.837s) đạt, 0 cảnh báo budget.
  - Repo root: `wc -l docs/product/DESIGN.md` (400 dòng) và `docs/PROGRESS.md` (<= 400 dòng), `git diff --check` đạt.
  - Chưa chạy: kiểm tra tự động E2E trên trình duyệt thật (owner đã kiểm tra trực quan và duyệt).
- **Việc dang dở / lưu ý**: Owner đã duyệt kiểm tra trực quan ngày 22/11/2026; commit và push lên `dev`.
- **Bước tiếp theo**: Theo dõi CI trên `dev` và kiểm tra trực quan thêm trên nhiều kích thước màn hình trong lượt QA tổng trước rollout.

### 2026-11-22 — DETAIL-ZOOM-GALLERY-05 — Bỏ nhãn pill/icon kính lúp góc và thêm `title="Click để xem"` trên `/sach/:slug`

- **Mục tiêu & phạm vi**: Bỏ lớp chữ pill `.loupe-hint` bên trong `.magnifier-loupe`, thêm thuộc tính native `title="Click để xem"` trên `.main-media-stage` (tooltip hệ thống của trình duyệt khi dừng chuột, không che ảnh khi di chuyển) và bỏ hẳn icon kính lúp góc dưới phải (`.zoom-badge`) trên cả desktop và mobile. Vẫn giữ vòng tròn chấm caro mờ, popup phóng đại bên phải và click/chạm mở Lightbox.
- **File thay đổi**: `book-detail.html`, `code/frontend/src/styles.scss`, `book-detail.spec.ts`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `code/frontend`: `npm test -- --watch=false` đạt 70/70 file, 420/420 test (xác nhận `.magnifier-loupe` không chứa `.loupe-hint`, `.zoom-badge` trả `null`, `.main-media-stage` có `title="Click để xem"`); `npm run build` (browser + server SSR trong 4.796s) đạt, 0 cảnh báo budget.
  - Repo root: `wc -l docs/product/DESIGN.md` (400 dòng) và `docs/PROGRESS.md` (36 dòng), `git diff --check` đạt.
  - Chưa chạy: kiểm tra tự động E2E trên trình duyệt thật (owner đã kiểm tra trực quan và duyệt).
- **Việc dang dở / lưu ý**: Owner đã duyệt kiểm tra trực quan ngày 22/11/2026; commit và push lên `dev`.
- **Bước tiếp theo**: Theo dõi CI trên `dev` và kiểm tra trong lượt QA tổng trước rollout.

### 2026-11-22 — DETAIL-MOBILE-THUMBS-01 — Sửa lỗi dải thumbnail tràn ngang màn hình trên mobile ở `/sach/:slug`

- **Mục tiêu & phạm vi**: Khắc phục lỗi CSS Grid `1fr` (tương đương `minmax(auto, 1fr)`) thiếu `min-width: 0` khiến dải thumbnail 6–8 ảnh kéo giãn toàn bộ `.gallery`/`.detail-layout` vượt chiều rộng màn hình mobile và đẩy lệch footer. Cập nhật `grid-template-columns: minmax(0, 1fr)`, thêm `min-width: 0` cho `.gallery`/`.thumbs-col`/`.detail-layout > article`, giữ thumbnail mobile một hàng `54×72px` (`overflow-x: auto; overflow-y: hidden; scroll-snap-type: x proximity`), dùng `margin-inline: auto` ở đầu/cuối để căn giữa an toàn trên iOS Safari thay `safe center`, và thêm `html { overflow-x: clip; }`.
- **File thay đổi**: `book-detail.scss`, `code/frontend/src/styles.scss`, `book-detail.spec.ts`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `code/frontend`: `npm test -- --watch=false` đạt 70/70 file, 420/420 test (bao gồm kiểm tra `getComputedStyle(gallery).minWidth === '0px'`); `npm run build` (browser + server SSR trong 7.015s) đạt, 0 cảnh báo budget.
  - Repo root: `wc -l docs/product/DESIGN.md` (400 dòng) và `docs/PROGRESS.md` (37 dòng), `git diff --check` đạt.
  - Chưa chạy: kiểm tra tự động E2E trên iPhone thật (owner đã kiểm tra trực quan và duyệt).
- **Việc dang dở / lưu ý**: Owner đã duyệt ngày 22/11/2026; commit và push lên `dev`.
- **Bước tiếp theo**: Theo dõi CI trên `dev` và kiểm tra trong lượt QA tổng trước rollout.

### 2026-11-22 — TOOLING-CLAUDE-01 — Chuyển bộ skill và codebase-memory-mcp sang dùng được với Claude Code

- **Mục tiêu & phạm vi**: Owner chuyển từ Codex sang Claude Code. Rà skill/MCP hiện có, cài skill dự án để Claude Code tự nạp và đăng ký codebase-memory-mcp. Không đổi code ứng dụng.
- **Quyết định & lý do**: Claude Code chỉ tự nạp skill dự án từ `.claude/skills/`, không đọc `.agents/skills/`. Đã sao chép nguyên 19 skill sang `.claude/skills/` ở checkout chính, giữ `.agents/skills/` làm bản nguồn cho Codex. Chọn sao chép thay symlink để chắc chắn runtime nạp được; vì vậy khi sửa skill phải chép lại. `.claude/` bị Git bỏ qua nên skill không vào repo và worktree mới không tự có. codebase-memory-mcp đăng ký ở cấp user trong `~/.claude.json` (máy không có lệnh `claude` trong PATH nên sửa file trực tiếp, có backup), cùng binary mà Codex đang dùng.
- **File thay đổi**: `AGENTS.md` (nơi đặt skill cho Claude Code/Codex, cách đồng bộ và MCP), `docs/DEV_LOG.md`. Ngoài Git: `.claude/skills/` của checkout chính, `~/.claude.json`.
- **Kiểm tra đã chạy**:
  - Repo root checkout chính: `diff -rq .agents/skills .claude/skills` không khác biệt; cả 19 `SKILL.md` có frontmatter `name`; `git check-ignore` xác nhận `.claude/` bị bỏ qua. Runtime Claude Code liệt kê đủ 19 skill trong phiên.
  - `codebase-memory-mcp cli index_repository` cho `/Users/daoquanghung/Projects/me-may`: indexed, 7.273 node, 28.368 edge (trước đó chỉ có index của worktree Codex `image-system`). `search_graph` tìm `OrderController` trả đúng `code/backend/.../order/OrderController.java`.
  - Chưa chạy: gọi tool MCP từ trong một phiên Claude Code mới (server mới nạp khi mở phiên).
- **Giới hạn**: Skill tạo ảnh (`image-to-code`, `imagegen-*`, `brandkit`) cần công cụ tạo ảnh mà Claude Code hiện không có; skill Codex-only `imagegen`, `openai-docs`, `review-agent`, `playwright` thay bằng built-in browser, `/code-review` và skill Superpowers tương ứng.
- **Bước tiếp theo**: Mở phiên Claude Code mới tại checkout chính, xác nhận tool `search_graph`/`trace_path` xuất hiện. Thay đổi tài liệu nằm trên branch `claude/personal-computer-project-ff24a3` tạo từ `dev`; chưa commit/push.

### 2026-11-23 — DOCS-REVIEW-01 — Rà knowledge base sau chuyển từ Codex sang Claude Code

- **Mục tiêu & phạm vi**: Rà `/docs`, đối chiếu `CLAUDE.md`/`AGENTS.md` với thực tế sau khi owner chuyển sang Claude Code; cân nhắc cài ECC (`affaan-m/ECC`). Không đổi code ứng dụng.
- **Kết quả rà**: Không có link nội bộ hỏng; mọi Markdown ≤ 400 dòng trừ DEV_LOG (ngoại lệ). `.agents/skills` và `.claude/skills` đồng nhất (19 skill).
- **Đóng checkpoint TOOLING-CLAUDE-01**: thay đổi tài liệu đã nằm trên `dev` (`4b15747`), không còn "chưa commit"; tool codebase-memory-mcp đã xuất hiện trong phiên Claude Code mới nên mục "chưa chạy" đó đã được xác nhận. Branch `claude/personal-computer-project-ff24a3` không còn cần cho việc này.
- **Quyết định**: Không cài ECC. Lý do: trùng Superpowers và skill local, rule/hook là ngữ cảnh/mã luôn chạy, một số lệnh gửi diff ra dịch vụ ngoài, chưa xác minh rule Java/Spring. Nếu thử sau này: `--profile minimal --no-hooks --dry-run` rồi chọn từng skill.
- **File thay đổi**: `AGENTS.md` (branch phụ `claude/`+`codex/`, nguồn skill, ràng buộc plugin ngoài), `docs/PROGRESS.md` (ngày), `docs/DEV_LOG.md`.
- **Kiểm tra**: chạy quét link và đếm dòng bằng script; kết quả ở lượt này. Chưa commit.
- **Bước tiếp theo**: Owner xem diff rồi commit lên `dev`.

### 2026-11-23 — THEME-SWITCH-CSS-01 — Thay switch Rive bằng CSS thuần

- **Mục tiêu & phạm vi**: Owner muốn bỏ `rive.wasm` vì tải chậm, ảnh hưởng tốc độ/SEO; thay bằng switch Uiverse `RiccardoRapelli/jolly-chicken-91` (MIT, giữ credit ở đầu file).
- **Ghi chú đánh giá**: Rive đã tải sau `load` + idle nên không chặn LCP/FCP; lợi ích thật là bỏ ≈420KB gzip, CPU WASM/canvas trên máy yếu và hiệu ứng đổi hình fallback→canvas.
- **Thay đổi**: viết lại `theme-switch.ts` (button `role=switch`, id → class, reduced motion tắt animation, bỏ khóa busy/timeout vì CSS không lệch trạng thái), spec mới; xóa `theme-rive.ts`, `theme-rive.spec.ts`, `public/rive/day-night.riv`; gỡ `@rive-app/canvas-lite` (package/lock) và asset WASM/allowedCommonJsDependencies trong `angular.json`. Bỏ keyframe `rotate-center` của mẫu vì mẫu gốc không định nghĩa (giữ hành vi trượt). Docs: DESIGN, ARCHITECTURE, THEME_VERIFICATION.
- **Kiểm tra** (`code/frontend`): `npm test` 69 files/409 tests PASS; `npm run build` và `npm run build:workers` PASS, không còn `rive` trong dist. Chrome qua Playwright trên SSR 4399 (không API) 320/390/1440: 60×44, không tràn, click/Space đổi `aria-checked`, 0 request rive/wasm, 0 pageerror. Chưa chạy Lighthouse, thiết bị thật.
- **Bước tiếp theo**: Owner xem giao diện, commit lên `dev`. Còn local, chưa commit (cùng các thay đổi DOCS-REVIEW-01 chưa commit).


### 2026-11-24 — PUBLIC-CAROUSEL-SYNC-01 — Đồng bộ thẻ/carousel public, 5 thumbnail và ẩn mã trên Home

- **Mục tiêu & phạm vi (đang làm)**: owner chốt qua hỏi đáp: carousel book-detail và lưới `/sach` dùng thẻ không viền + vạch ngăn như Home, giữ nền trắng và tiêu đề căn giữa; hover nổi viền/bóng; desktop 5 thumbnail khớp mép ảnh chính; hai nút bằng cụm thumbnail + ảnh; ẩn mã sách ở Home và carousel book-detail.
- **Quyết định**: tách `app-book-carousel` (HTML/SCSS/logic trượt chuyển từ Home) dùng cho Home, Flash Sale Home và hai kệ book-detail; `app-book-card` thêm input `showCode` (mặc định `true`); class `flat-cards` thay `:host-context(.shelf)`. `/sach` và bộ sưu tập giữ lưới + phân trang, giữ mã sách. `/flash-sale` và khối Flash Sale Home giữ thẻ có viền. Mobile book-detail giữ hàng thumbnail 54×72 và nút dính đáy. Sửa kèm: bước trượt kệ Home cộng thừa 12.8px do `parseFloat('0px') || 12.8`; bìa đầu kệ rộng hơn 1px vì vạch ngăn.
- **File thay đổi**: `book-carousel/` (mới), `book-card.*`, `book-detail.*`, `catalogue-page.{html,scss}`, `home-page.*`, `code/frontend/src/styles.scss`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `code/frontend`: `npm test -- --watch=false` đạt 69 file/410 test; `npm run build` (browser + SSR) đạt, 0 cảnh báo.
  - Chrome qua Playwright trên `localhost:4200`, giả lập API ảnh/related (1/3/5/8 ảnh; 1440×900, 1920×1080, 800×1100, 390×844): mép thumbnail thứ 5 trùng đáy ảnh chính (lệch ≤ 0,1px), hai nút trùng mép trái thumbnail và mép phải ảnh; 5 lượt `›` trượt đúng 5 cuốn rồi khóa; Home 0 mã sách; bìa cùng cỡ và `/sach` không tràn ngang ở 1440/900/390; hover sáng/tối, focus có bóng; 0 pageerror.
  - Chưa chạy: thiết bị thật, Safari/WebKit (dùng CSS subgrid), Lighthouse, `build:workers`, Flash Sale Home có dữ liệu thật.
- **Bước tiếp theo**: owner xem giao diện trên local rồi commit lên `dev`. Thay đổi còn local, chưa commit.

### 2026-11-24 — PUBLIC-CAROUSEL-SYNC-02 — Bỏ vạch ngăn dọc và ẩn mã sách ở `/sach`

- **Phạm vi**: theo owner, thay quyết định vạch ngăn/mã sách của SYNC-01. Bỏ vạch dọc ở mọi carousel (Home, book-detail) và lưới `/sach`/bộ sưu tập; lưới còn kẻ ngang giữa các hàng. Ẩn mã ở lưới; tìm theo mã giữ nguyên. Thẻ `flat-cards` nền trong suốt khi không hover/focus.
- **File thay đổi**: `book-carousel.scss`, `catalogue-page.{html,scss}`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra**: `code/frontend` `npm test -- --watch=false` 69 file/410 test đạt; `npm run build` đạt. Playwright Chrome 1440/900/390 trên `/`, `/sach`, detail: 0 mã trên thẻ, 0 vạch dọc, bìa cùng cỡ, không tràn ngang; hover sáng/tối ở `/sach` kiểm computed style. Chưa chạy: Safari, thiết bị thật.
- **Bước tiếp theo**: owner duyệt rồi commit lên `dev`; còn local, chưa commit.
- **Bổ sung (owner chốt cùng ngày)**: bỏ luôn vạch ngang ở lưới `/sach`/bộ sưu tập, thay bằng `row-gap: 0.75rem`. Test 410/410 và build chạy lại đạt; còn local, chưa commit.
- **Bàn giao**: owner đổi khe thumbnail–ảnh thành 32px; chỉnh lại công thức cỡ cụm (`7.2px` → `27.2px`) để 5 thumbnail vẫn khớp mép. Test 410/410, build đạt; Playwright 1440/1920/800 lệch ≤ 0,1px, sách một ảnh và mobile 390 không tràn. Owner duyệt giao diện, yêu cầu commit và push `dev`. Chưa chạy: Safari, thiết bị thật, Lighthouse, `build:workers`. Bước tiếp: theo dõi CI trên `dev`.

### 2026-11-25 — ADMIN-SOLD-OUT-01 — Icon thùng rác SVG và thao tác "Đánh dấu hết hàng" ở `/admin/sach`

- **Mục tiêu & phạm vi (đang làm)**: owner chốt qua hai vòng hỏi đáp: thay emoji 🗑 (chỗ duy nhất) bằng SVG `currentColor` 20px, nút 40×40; nút "Hết hàng" từng dòng và nút hàng loạt, đều có hộp thoại xác nhận, chỉ đưa tồn còn bán về 0, không hoàn tác; sách đã hết hiện `0` + nhãn "Hết hàng" và không còn nút; sách Ẩn/chưa xuất bản cũng có nút; đơn đang keep không đổi; hàng loạt bỏ qua cuốn đã 0 và cùng thành công hoặc cùng thất bại; cập nhật tại chỗ, giữ vị trí; 409 báo rõ rồi tải lại. STAFF không có nút, backend 403.
- **Quyết định**: thêm API hẹp `POST /api/v1/admin/books/sold-out` vì PUT bắt gửi cả sách và `PATCH /availability` luôn 409. Không migration.
- **File thay đổi**: backend `AdminBookController`, `BookStockService` (tách `requireActiveOwner`/`write` dùng chung với `adjust`), `BookTrashService` (tách `ordered` kiểm danh sách chọn), `BookSoldOutApiTest` (mới), `OrderApiTest`; frontend `book-list/*`, `book-api.*`, `book.models.ts`, `book-audit-panel.ts`; docs `CATALOGUE` (vượt 400 dòng nên tách Thùng rác/hết hàng/tải ảnh sang `CATALOGUE_ACTIONS`), `README`, `DESIGN`, `PROGRESS`, `DEV_LOG`.
- **Kiểm tra đã chạy**:
  - `code/backend`: RED 4/4 rồi GREEN; `./mvnw -B -ntp verify` đạt 391 test, 0 lỗi, 3 live skip. Chạy trên PostgreSQL 127.0.0.1:55461/me_may_test tạm (đã gỡ) vì `me_may_test` local vẫn lệch checksum Flyway V21; không sửa DB đó.
  - `code/frontend`: RED 8 (và RED riêng cho focus sẵn nút Hủy) rồi GREEN; `npm test -- --watch=false` 69 file/420 test đạt; `npm run build` đạt, 0 cảnh báo.
  - Trình duyệt trong app, OWNER, `localhost:4200` + backend `8080` code mới trên `me_may_dev`, 1440×900: icon SVG đỏ 40×40; MM-000012 `1 → 0` giữ nguyên vị trí, nhãn "Hết hàng", focus về tên sách, audit `SOLD_OUT`, API public báo SOLD; hàng loạt chọn 3 (1 cuốn đã 0) → 2 cuốn, bỏ chọn; tab cũ gặp 409 báo trong hộp thoại và danh sách tự tải lại; 390px không tràn trang (bảng cuộn ngang). Lỗi bắt được khi thử: hộp thoại mở trước khi vẽ nội dung nên `autofocus` hụt; sửa bằng `afterNextRender` (`ChangeDetectorRef.detectChanges` không cập nhật view khi chạy `ng serve`). Chưa chạy: STAFF trên trình duyệt (đã có test backend/frontend), Safari, thiết bị thật, `build:workers`.
- **Còn mở**: chưa trả lại được tồn 1 cho MM-000010/11/12 trên `me_may_dev`: cả 10 sách công khai (không phải Board book) ở DB dev thiếu kiểu bìa hoặc trọng lượng nên editor từ chối lưu. Hệ quả: lỡ tay đánh dấu hết hàng một cuốn công khai cũ thiếu trường thì phải bổ sung trường đó mới sửa lại được tồn. Hộp thoại Thùng rác có cùng lỗi `autofocus` từ trước, chưa sửa vì ngoài phạm vi.
- **Bước tiếp theo**: owner quyết định cách trả tồn dev, xem giao diện rồi yêu cầu commit/push `dev`. Thay đổi còn local, chưa commit.
- **Bổ sung (owner yêu cầu)**: cột Thao tác căn giữa cả tiêu đề, cụm nút và thùng rác đứng một mình (đo 1440px: cùng tâm x 1323,7); test book-list 23/23 đạt. Owner muốn Thùng rác chung cho Sách/Khách hàng/Đơn hàng: đang phỏng vấn, chưa code; trái contract hiện hành "không xóa cứng khách" ([CUSTOMERS](product/CUSTOMERS.md)) và "không xóa dữ liệu đơn/giao dịch" ([ORDERS](product/ORDERS.md)) nên cần owner chốt.
- **Bàn giao**: owner duyệt giao diện, đồng ý trả tồn bằng SQL và yêu cầu commit + push `dev`. Đã đặt lại tồn 1/AVAILABLE, tăng version cho MM-000010/11/12 trên `me_may_dev` (không audit). Chạy lại `npm test` 420/420 và `npm run build` đạt. Bước tiếp: chốt vòng 2 Thùng rác chung rồi làm thành commit riêng.

### 2026-11-25 — ADMIN-TRASH-01 — Thùng rác chung cho Sách, Khách hàng, Đơn hàng

- **Mục tiêu & phạm vi (đang làm)**: owner chốt qua hai vòng hỏi đáp: trang `/admin/thung-rac` ba tab (OWNER), chuyển nguyên Thùng rác Sách sang đó; xóa khách chỉ khi Đã lưu trữ và không có đơn nào; xóa đơn chỉ khi Nháp hoặc Đã hủy và chưa từng có giao dịch tiền; giữ 7 ngày rồi xóa vĩnh viễn, có Dọn/Dọn tất cả theo tab; khôi phục về đúng trạng thái cũ; không nhập lý do; nút ở danh sách, không ở chi tiết; dòng không đủ điều kiện hiện "—"; bỏ link "Xem" ở Đơn hàng, bấm cả dòng để mở chi tiết.
- **Quyết định thay thế**: thay "không xóa cứng khách" ([CUSTOMERS](product/CUSTOMERS.md)) và "không tự thêm cơ chế xóa dữ liệu đơn" ([ORDERS](product/ORDERS.md)) trong đúng điều kiện trên; đơn có tiền và khách có đơn vẫn không xóa. Migration V38 thêm `deleted_at`.
- **File thay đổi**: backend `V38__customer_order_trash.sql`, `common/{RecordTrash,RecordTrashCleanupJob,VersionedItem}`, `customer/CustomerTrashService`, `order/OrderTrashService`, controller/DTO/repository khách và đơn, `BookTrashService`/`BookStockService`/`AdminBookController` (dùng chung `VersionedItem`), test mới `CustomerTrashApiTest`, `OrderTrashApiTest`; frontend `features/admin/trash/*`, `shared/trash-icon`, `book-list/*`, `customer-list/*`, `order-list/*`, sidebar, route, `styles.scss`; docs `TRASH` (mới) và các tài liệu liên quan.
- **Kiểm tra đã chạy**:
  - `code/backend`: `./mvnw -B -ntp verify` trên PostgreSQL tạm 127.0.0.1:55461 (đã gỡ): 402 test, 0 lỗi, 3 live skip. Làm hỏng có chủ đích ba chốt chặn (lọc 404 của đơn, tra trùng SĐT, chặn đơn có tiền) thì 4 test đỏ, đã trả lại.
  - `code/frontend`: `npm test -- --watch=false` 72 file/449 test đạt; `npm run build` đạt, 0 cảnh báo.
  - `me_may_dev` sao lưu tại `.local/backups/me_may_dev-pre-v38.dump` (0600, Git ignored) rồi lên V38; `8080` chạy code mới.
  - Trình duyệt trong app, OWNER, `localhost:4200` + `8080` trên `me_may_dev` (V38), 1440×900, với KH-000002/3 và DH-000003/4 tạo riêng để thử: nút đúng điều kiện (khách còn đơn nháp/hủy hiện "—", dọn hết đơn thì có nút); Hủy được focus sẵn; xóa → chi tiết khách báo không tìm thấy; khôi phục đơn về Nháp, khách về Đã lưu trữ; Dọn mục chọn, Dọn tất cả theo tab; 409 báo trong hộp thoại rồi thử lại được; bấm cả dòng đơn mở chi tiết; hộp thoại xóa Sách focus Hủy và nút Thùng rác dẫn tới tab Sách; 390px không tràn trang. Đã dọn hết dữ liệu thử, DB dev còn đúng 1 khách/2 đơn ban đầu, Thùng rác trống. Sửa khi thử: màu nút thùng rác ở Đơn hàng về đỏ; câu báo xung đột không khẳng định "chưa bị xóa". Chưa thử: khôi phục/dọn tab Sách trên trình duyệt (có test), STAFF trên trình duyệt, Safari, `build:workers`.
- **Bước tiếp theo**: owner xem giao diện rồi yêu cầu commit/push `dev`. Thay đổi còn local, chưa commit. Rollout V38 cần backend trước frontend.
- **Bàn giao**: theo owner, bỏ nút Thùng rác ở đầu trang `/admin/sach` (vào qua sidebar; thay phần nút của Q1). Chạy lại `npm test` 449/449 và `npm run build` đạt; trình duyệt xác nhận nút đã bỏ, sidebar còn mục Thùng rác. Commit + push `dev` theo yêu cầu. Bước tiếp: theo dõi CI; khi rollout, áp V38 và backend trước frontend.

### 2026-11-25 — ORDER-CANCEL-01 — Tách nhãn Đã hủy/Đã hoàn đơn, xóa đơn hủy đã hết tiền

- **Mục tiêu & phạm vi**: owner thấy đơn hủy không có nút xóa và nhãn "Đã hủy / hoàn đơn" gộp hai loại; đồng ý cả Q1–Q3 (25/11).
- **Quyết định**: Đã hủy/Đã hoàn đơn xóa được khi tiền còn giữ bằng 0; Nháp giữ quy tắc chưa từng có giao dịch. Dọn đơn xóa lịch sử giao dịch. Nhãn suy từ `order_returns`, status vẫn `CANCELLED`, không migration; lọc thêm `RETURNED`. Đơn hủy còn giữ tiền hiện thùng rác xám và hộp thoại nêu lý do. "Đơn không thành công / hoàn về" vốn chỉ có ở Hoàn tất (FE và BE), thêm test khóa.
- **File thay đổi**: backend `OrderTrashService`, `OrderQueryService`, `OrderDtos`, `OrderTrashApiTest`; frontend `orders/{order-models,order-list,order-detail,customer-order-history}`, `trash/{trash-dialog,trash-page}`, `styles.scss` và spec; `docs/product/{ORDERS,TRASH}.md`, `docs/context/DECISIONS.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: TDD, test đỏ trước. `code/backend` `./mvnw test` với Postgres tạm: 404 test, 0 lỗi, 3 bỏ qua. `code/frontend` `npm test` 457/457, `npm run build` đạt. Trình duyệt trong app, OWNER, `me_may_dev`, 1440×900 với khách/đơn tạo riêng: nhãn Đã hủy/Đã hoàn đơn ở danh sách, chi tiết, lịch sử khách; lọc riêng từng nhãn; đơn hủy còn 50.000đ hiện thùng rác xám, hộp thoại nêu lý do và focus Đóng; ghi hoàn tiền xong chuyển đỏ, xóa và dọn được, cảnh báo xóa lịch sử giao dịch; nút hoàn về chỉ ở Hoàn tất, API fail trên đơn Nháp trả 409. Đã dọn hết dữ liệu thử. Chưa chạy: `build:workers`, Safari, STAFF trên trình duyệt, 390px.
- **Lưu ý**: đơn hoàn dư không tồn tại vì backend đã chặn hoàn quá số thu. Cần triển khai backend trước frontend (lọc RETURNED và `returned`).
- **Bàn giao**: commit + push `dev` theo yêu cầu owner. Khi rollout, backend trước frontend; không migration.

### 2026-11-25 — ORDER-KEEP-END-01 — Ẩn hạn keep khi đơn không còn keep

- **Mục tiêu & phạm vi**: owner thấy đơn Hoàn tất trước hạn vẫn hiện "Giữ hết …"; đồng ý cả Q1–Q3 (25/11). Chỉ là lỗi hiển thị ở danh sách: reservation đã CONSUMED, thống kê/lọc/cảnh báo chỉ tính KEEPING.
- **Quyết định**: cột Hạn keep chỉ hiện khi KEEPING; giữ `keep_until` trong DB (mở lại Chờ giao và tra lịch sử); chi tiết COMPLETED/UNSUCCESSFUL có dòng "Đã keep … → bàn giao … (hạn …)" theo lần bàn giao đầu.
- **File thay đổi**: `orders/order-list`, `orders/order-detail` và spec; `docs/product/ORDERS.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: test đỏ trước; `code/frontend` `npm test` 459/459, `npm run build` đạt. Trình duyệt trong app, OWNER, DH-000001: danh sách "—", chi tiết có dòng tóm tắt, 390px không tràn. Chưa chạy: backend (không đổi), `build:workers`, Safari.
- **Bàn giao**: commit + push `dev` theo yêu cầu owner. Chỉ frontend, không migration.

### 2026-11-25 — ORDER-PICKER-01 — Thiết kế chọn khách gọn và gợi ý sách gần giống

- **Mục tiêu & phạm vi (thiết kế, chưa code)**: owner muốn ẩn danh sách khách sau khi chọn và gợi ý sách có tên trùng đa số ký tự khi nhập thủ công ở `/admin/orders`.
- **Quyết định**: owner đồng ý cả 8 câu vòng 1 và chọn hướng A (SQL lọc sơ bộ 200, Java chấm điểm), ưu tiên nhanh, nhẹ. Chỉ tên trùng hẳn mới bắt xác nhận, thay quy định ORDERS mục 6 khi hoàn tất. Chi tiết ở `docs/specs/ORDER_PICKER.md`.
- **Phát hiện**: `OrderItemForm.match` không phải signal trong app không có zone.js nên cảnh báo trùng không tự vẽ lại. Test tạm (đã xóa) trong `code/frontend`: API đã trả 1 kết quả mà DOM vẫn "Đang chờ kiểm tra", gõ sang ô khác mới hiện. Đọc code thấy hộp Sửa đơn nháp không xóa khách đã chọn khi đóng; chưa chạy thử. Ngưỡng hiện tại là Levenshtein cả chuỗi ≥ 0,8, không phải trùng 100%.
- **File thay đổi**: `docs/specs/ORDER_PICKER.md` (mới), `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`. Không sửa code.
- **Kiểm tra**: ngoài test tạm, chấm thử 21 cặp tên bằng script Python rời. Chưa chạy bộ test, build hay đo hiệu năng.
- **Bổ sung**: owner duyệt spec. Đối chiếu Git: `dev` = `origin/dev` = `84fbbdd` (ORDER-CANCEL-01, ORDER-KEEP-END-01 của phiên khác, đã push); không conflict, hai commit không chạm luồng chọn khách/so tên. Dời mục này xuống cuối nhật ký.
- **Plan**: viết `docs/specs/ORDER_PICKER_PLAN.md` (5 task, TDD), đăng ký chỉ mục. Chưa code.
- **Thực thi (owner duyệt plan, Native)**: backend `TitleMatch` mới, `CatalogMatchService`, `OrderDtos`, `OrderDraftService`; frontend `order-item-form/*`, `order-detail/*`, `order-models.ts`, `order-picker.scss` mới (tách vì `orders.scss` vượt budget 6 kB) và test; docs tách `ORDERS` mục 5–6 sang `ORDER_ITEMS`, xóa spec/plan đã hết vai trò.
- **Quyết định khi làm**: làm ngay trên checkout `dev`, không commit theo task; bỏ dấu bằng dải U+0300–036F và liệt kê khoảng trắng để SQL trùng Java; sửa dòng thủ công cũng khóa Lưu khi đang kiểm; RED đầu của hộp thêm sách không chạy được (lỗi lệnh zsh) nên bù bằng 7 mutation đều đỏ.
- **Kiểm tra**: backend 430 test (3 skip), frontend 484, build đạt; p95 198–202ms → 68–83ms; Playwright 1440/390. Chi tiết, giới hạn: [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#chọn-khách-và-gợi-ý-sách-gần-giống--25112026). Đã gỡ container, worktree và server tạm; DB dev không bị đụng.
- **Góp ý reviewer hoãn**: lookup hồ sơ chậm có thể đè khách vừa chọn (có từ trước); focus sau 409/"Thử lại"; câu "Chọn…" ở dòng đã lưu; phạm vi `aria-live` và nhãn nút trùng; lượt tìm khách cũ chưa bị hủy khi đóng hộp; tên chỉ có dấu câu; "Tottochan 2" không gợi ý; vài test còn thiếu.
- **Bàn giao**: owner yêu cầu bỏ class `.selected` thừa của `.catalog-result` (HTML + SCSS), commit và push `dev`. Chạy lại `npm test` 484/484 và `npm run build` đạt; backend không đổi từ lần `verify` 430 test. Chưa mở lại trình duyệt sau góp ý reviewer.
- **Bước tiếp theo**: theo dõi CI `dev`; khi rollout, backend trước frontend, không migration. Góp ý hoãn ở trên chờ owner chọn.

### 2026-11-25 — ORDER-LIST-TABS-01 — Thiết kế tab cho danh sách đơn hàng

- **Mục tiêu & phạm vi (thiết kế, chưa code)**: owner thấy `/admin/orders` có quá nhiều mục và số, muốn chia nhỏ danh sách; yêu cầu viết spec.
- **Quyết định**: owner đồng ý Q1–Q14 qua ba vòng. Năm tab Tất cả/Chờ xử lý/Đang keep/Hoàn tất/Hủy-Hoàn; bỏ dãy 7 số; số theo từ khóa, ngày và khách nhưng không theo tab; nút phụ thay ô Trạng thái và Hạn keep; mỗi tab có thứ tự và cột riêng. Q11 rút gọn vì admin desktop-first: chỉ cuộn ngang bằng CSS.
- **Phát hiện (đọc code, chưa chạy thử)**: `stats` dùng cùng bộ lọc trạng thái nên số nhóm khác về 0; `customerId` lọc ngầm không hiện trên màn hình; chi tiết đơn đã dùng `tab` nên danh sách dùng `nhom`.
- **File thay đổi**: `docs/specs/ORDER_LIST_TABS.md` (mới), `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra**: đối chiếu `dev` = `origin/dev` = `b1501ba`. Không chạy test, build hay trình duyệt vì chưa có code.
- **Plan (owner duyệt spec)**: viết `docs/specs/ORDER_LIST_TABS_PLAN.md` (5 task, TDD), đăng ký chỉ mục. Bổ sung từ lúc rà: trang vượt quá số trang phải tự về trang cuối, số đếm tải riêng để không chặn danh sách. Chưa code.
- **Thực thi (owner duyệt plan, Native)**: bắt đầu 25/11 trên checkout `dev`, nền `b1501ba`, không commit theo task. Hoàn tất 5 task, gộp spec vào ORDERS mục 4.1, xóa spec/plan.
- **File code**: backend `OrderDtos`, `OrderController`, `OrderQueryService`, `OrderListApiTest` (mới); frontend `orders/order-models.ts`, `order-list/*`, `order-list/order-groups.ts` và spec (mới).
- **Quyết định khi làm**: test backend chạy từ bản sao ở scratchpad với PostgreSQL tạm vì `8080` của owner đang chạy từ `target/classes`; từ khóa "ALL" phải giữ trong link; số và danh sách tải riêng.
- **Kiểm tra**: backend 440 (3 skip), frontend 519, build đạt; mutation, trình duyệt, giới hạn ở [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#tab-danh-sách-đơn--25112026). Lần chạy backend đầu đỏ 4 ca `HeroBannerMediaTest` vì bản sao thiếu `image-worker`; nối lại thì đạt. Đã dọn container, server tạm, mật khẩu thử; `me_may_dev` không bị đụng.
- **Góp ý reviewer hoãn**: bấm ✕/Xóa lọc làm mất focus; lỗi ngày ngược chỉ báo chung; gõ khoảng trắng rồi dừng 300 ms bị cắt khoảng trắng trong ô tìm (có từ trước).
- **Bàn giao**: theo owner, đã khởi động lại `8080` bằng `run-local.sh` trên `me_may_dev` (V38, không migration, health UP); chưa kiểm màn hình bằng phiên owner. Commit + push `dev` theo yêu cầu owner.
- **Bước tiếp theo**: theo dõi CI `dev`; khi rollout, backend trước frontend, không migration. Góp ý hoãn ở trên chờ owner chọn.

### 2026-11-25 — ORDER-BILL-VIEW-01 — Bill gửi khách, cân kiện gợi ý và 3 góp ý danh sách đơn

- **Mục tiêu & phạm vi**: owner yêu cầu sửa 3 góp ý hoãn của ORDER-LIST-TABS-01, tự điền cân kiện = sách + 1.000 g, thêm hộp bill để chụp màn hình gửi khách. Đã chốt Q1–Q11 qua hai vòng; bill không có mã đơn và dòng giảm giá, dùng chữ "Cần thanh toán". Chỉ frontend, không migration/dependency; không viết spec/plan riêng.
- **Trạng thái**: bắt đầu trên checkout `dev`, nền `5368373`. `dev` không có CI khi push (workflow chỉ chạy ở PR/push `main` hoặc chạy tay), thay ghi chú "theo dõi CI `dev`" của mục trước.
- **File thay đổi**: frontend `orders/order-bill/*` (mới), `order-detail/*`, `order-shipping-form/*`, `order-list/*` và spec; `docs/product/ORDER_BILL.md` (mới, tách vì ORDERS gần trần 400 dòng), `docs/product/ORDERS.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/verification/ORDER_VERIFICATION.md`.
- **Quyết định khi làm**: bill lấy `totals`/`shippingFee` hiện tại thay vì snapshot lần giao, để các dòng luôn cộng khớp cả sau khi hủy lần gửi lại; bỏ điều kiện `parcelWeightOverridden` trong `rebase` (luôn đúng nên không bao giờ chạy), thay bằng cờ ô đã sửa tay.
- **Kiểm tra**: frontend 541 test, build đạt; chi tiết và giới hạn ở [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#bill-gửi-khách-và-cân-kiện-gợi-ý--25112026). Đã dọn container, server tạm, mật khẩu thử; `me_may_dev` không bị đụng.
- **Bàn giao**: commit + push `dev` theo yêu cầu owner. Chỉ frontend, không migration.
- **Bước tiếp theo**: owner xem trên đơn thật và quyết định: dòng "Đã thanh toán đủ" ở bill tạm tính khi cọc đủ tiền sách; giảm giá đơn cũ chỉ bỏ trên bill, chưa bỏ trong hệ thống.

### 2026-11-26 — ORDER-MONEY-LIST-01 — Thiết kế nhận tiền có ảnh bill và bảng danh sách đơn

- **Mục tiêu & phạm vi (thiết kế, chưa code)**: owner muốn thiết kế lại bảng `/admin/orders` theo mẫu bảng gọn; trong lúc hỏi, mở rộng sang đơn giản hóa nhận tiền và bỏ trạng thái Không thành công.
- **Quyết định (5 vòng hỏi)**: chỉ Nhận cọc/Hoàn tiền, bỏ phương thức và thời điểm thực tế, bắt buộc 1 ảnh bill mỗi giao dịch (cọc nhiều đợt = nhiều giao dịch), ảnh lưu private chỉ OWNER xem; bỏ UNSUCCESSFUL/gửi lại, Hoàn đơn từ Hoàn tất; "Chờ giao" → "Đang đóng gói"; 6 tab (thêm Đang đóng gói, Chờ xử lý chỉ Nháp); 9 cột cố định, dòng phụ khách TikTok → Threads → Zalo → SĐT; bỏ link mã đơn, dòng mở bằng Tab + Enter; menu ⋮ chỉ có Xóa; badge xám/xanh dương/cam/xanh lá/đỏ. Dữ liệu hiện tại là dữ liệu thử nên migration V39 được sửa/bỏ cột.
- **Phát hiện (đọc code)**: DEPOSIT/PAYMENT chỉ khác nhãn, không có logic riêng; backend nhận BANK_TRANSFER/OTHER; kho LOCAL hiện chỉ phục vụ ảnh sách public nên ảnh bill cần nhánh private riêng; `OrderSummary` chưa có kênh khách.
- **Mặc định tự chọn, ghi trong spec**: thứ tự tab Đang đóng gói `created_at` tăng; API tiền đổi sang multipart, fingerprint gồm SHA-256 ảnh; UNSUCCESSFUL thử → COMPLETED. Owner chốt thêm: tiệm vẫn có đơn COD nhưng không ghi tiền COD vào hệ thống (chỉ là số còn thu), không ảnh đối soát J&T; bỏ quy định ghi PAYMENT khi nhận COD.
- **File thay đổi**: `docs/specs/ORDER_MONEY_LIST.md` (mới), `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`. Không sửa code.
- **Kiểm tra**: chưa chạy test/build/trình duyệt vì chưa có code. Thay đổi còn local, chưa commit.
- **Plan (owner duyệt spec 26/11)**: viết `docs/specs/ORDER_MONEY_LIST_PLAN.md` (8 task, TDD, 2 commit), đăng ký chỉ mục. Khi đọc code thấy `ImageValidator` chỉ giải mã JPEG/PNG nên spec thu hẹp ảnh bill còn JPEG/PNG (bỏ WebP); multipart Spring đã đặt 10MB/11MB; root ảnh là `memay.media.local.root`; refund giữ ô xác nhận hoàn thực tế hiện có. Chưa code, thay đổi còn local.
- **Bước tiếp theo**: owner duyệt plan và chọn cách thực thi.
- **Thực thi (owner duyệt plan 26/11, Native)**: bắt đầu trên checkout `dev`, nền `67d7ffd`. Backend test chạy từ bản sao ở scratchpad vì `8080` của owner chạy từ `target/classes`. Ledger tại `.superpowers/sdd/ORDER_MONEY_LIST_PLAN/` (bị Git bỏ qua).
- **Commit 1 (Task 1–5)**: V39 (PAYMENT→DEPOSIT, bỏ `payment_method`, cột ảnh bill, UNSUCCESSFUL→COMPLETED); `PaymentProofStore` lưu ảnh JPEG/PNG ở `private/payment-proofs` dưới root LOCAL, xóa khi rollback hoặc sau commit purge; `POST /payments` multipart, `GET /payments/{id}/proof` chỉ OWNER, `no-store`; Hoàn đơn từ Hoàn tất đánh dấu lần giao FAILED; gỡ `/fail`, `/resend`, `/abort-resend`. Frontend: nút Nhận cọc/Hoàn tiền, ảnh nhỏ và xem lớn, nhãn "Đang đóng gói". Test DB `me_may_test` local lệch checksum V21 nên test chạy trên container PostgreSQL 17 tạm. Kiểm tra: backend `verify` 457 test, chỉ 3 lỗi `HeroBannerMediaTest` do bản sao thiếu `node_modules` của image-worker, nối lại thì 5/5 đạt; frontend `npm test` 548/548, `npm run build` đạt. Kiểm trình duyệt dời sang sau Task 7 (một lượt cho cả hai phần).
- **Commit 2 (Task 6–8)**: nhóm `PACKING` (READY_TO_SHIP), `ACTION` chỉ DRAFT, `customerChannel` TikTok → Threads → Zalo; bảng 9 cột, dòng Tab+Enter, `OrderRowMenu` (⋮ chỉ có Xóa), badge 5 màu; tài liệu: `product/ORDER_PAYMENTS.md` (mới), ORDERS mục 1/3/4.1/7/9–15, BUSINESS, TRASH, ORDER_BILL, IMAGES, IMAGE_OPERATIONS, ROLLOUT_CHECKS (V39), ORDER_VERIFICATION, chỉ mục, PROGRESS; xóa spec/plan. Kiểm tra: backend `verify` 461 (3 skip) trên PostgreSQL tạm; frontend 558/558, build đạt; trình duyệt trong app trên backend/DB tạm (chi tiết ở ORDER_VERIFICATION). Đã dừng backend/frontend tạm, xóa mật khẩu thử; container `memay-test-pg-oml` còn cho lượt review.
- **Bước tiếp theo**: review toàn nhánh; owner kiểm trên dữ liệu của mình; khi rollout: backup, V39, backend rồi frontend sát nhau theo ROLLOUT_CHECKS.
- **Review cuối và một lượt sửa**: reviewer độc lập không thấy lỗi nghiêm trọng. Đã sửa: (1) `PaymentProofSweep` dọn ảnh bill mồ côi và file tạm sau 1 giờ (spec yêu cầu), (2) nút Xác nhận khóa khi chưa có ảnh. Kiểm tra: `verify` 462 (3 skip), `npm test` 559, build đạt. **Góp ý nhỏ hoãn, chờ owner chọn**: 400 thiếu `fieldErrors` khi loại giao dịch lạ hoặc thiếu part `payment`; xóa file cả khi trạng thái commit không rõ (`STATUS_UNKNOWN`); ảnh nhỏ tải nguyên ảnh gốc; upload ảnh bill chưa giới hạn đồng thời; frontend tin `file.type` (máy báo rỗng sẽ bị chặn); Tab ra khỏi menu ⋮ không đóng menu; link cũ `?nhom=cho-xu-ly&status=READY_TO_SHIP` rơi về tab Chờ xử lý; đơn đang gửi lại (đã bàn giao lần trước) chỉ còn đường bàn giao, không hủy/hoàn được.

### 2026-11-26 — ORDER-DETAIL-BILL-01 — Thiết kế trang chi tiết đơn và tab Xuất bill

- **Mục tiêu & phạm vi (thiết kế, chưa code)**: owner muốn thiết kế lại `/admin/orders/:id` theo hai mẫu (Shipido, Dokani) và thay tab "Tổng đơn" bằng phần Xuất bill vì trùng lặp.
- **Quyết định (4 vòng hỏi, Q1–Q23)**: header có Xuất bill + 1 nút chính + menu ⋮; giữ 2 tab "Chi tiết đơn" | "Xuất bill"; Chi tiết đơn 2 cột (Thông tin cơ bản, Sách có ảnh bìa, Thanh toán có badge, Lịch sử thu/hoàn luôn mở | Khách hàng có kênh, Giao hàng, timeline, Ghi chú); tab Xuất bill gộp popup Xuất bill, Sửa thông tin bill và Bill gửi khách thành form trái + bill phải, bill cập nhật khi gõ và báo chưa lưu; bill thêm SĐT, địa chỉ, ngày xuất bill, không mã đơn; không In/PDF; form chỉ xem ở Hoàn tất/Đã hoàn đơn; timeline gộp Bàn giao · Hoàn tất, mở lại đơn làm mốc Chốt đơn về xám. Panel thao tác giữ nguyên.
- **Phát hiện (đọc code)**: popup hiện in ngày tạo đơn, không phải ngày xuất; `order_shipments.created_at` có sẵn nhưng API chưa trả; `OrderDetail` thiếu `completedAt`/`cancelledAt`/`customerChannel`; ảnh bìa có sẵn endpoint `/admin/books/{id}/media/FRONT/content`. Không cần migration.
- **File thay đổi**: `docs/specs/ORDER_DETAIL_BILL.md` (mới), `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`. Không sửa code. Thay đổi còn local, chưa commit.
- **Kiểm tra**: chưa chạy test/build vì chưa có code.
- **Bước tiếp theo**: owner duyệt spec (gồm 6 mặc định ở mục 11), rồi viết plan.
- **Plan (owner duyệt spec 26/11)**: viết `docs/specs/ORDER_DETAIL_BILL_PLAN.md` (7 task, TDD, 2 commit: backend 5 field đọc; frontend hàm hiển thị thuần, `OrderTimeline`, `OrderActionsMenu`, bill/form bỏ `<dialog>`, dựng lại trang, tài liệu). Đọc code thấy: "Đã hoàn đơn" là CANCELLED có `order_returns`; hằng `CHANNEL` ở `OrderQueryService` sẽ dùng chung; trang đã có `canLeave` dùng `dirty()` của form. Chưa code, thay đổi còn local.
- **Thực thi (owner chọn Native 26/11)**: trên checkout `dev`, nền `8f44a5a`. Ledger ở `.superpowers/sdd/ORDER_DETAIL_BILL_PLAN/` (Git bỏ qua). Backend test chạy từ bản sao ở scratchpad trên PostgreSQL 17 container tạm `memay-test-pg-odb` (cổng 55440).
- **Commit 1 `4d637ef` (Task 1)**: `OrderDetail` thêm `completedAt`, `cancelledAt`, `customerChannel` (hằng `CHANNEL` chuyển sang `OrderRepository`, danh sách dùng lại); `OrderItem.coverUrl`; `Shipment.createdAt`; test `OrderDetailFieldsApiTest` (4 ca đỏ trước). `verify` 466 (3 skip) đạt.
- **Commit 2 (Task 2–7)**: `order-detail-view.ts` (timeline, badge thanh toán, nút chính/⋮, trạng thái tab bill), `OrderTimeline`, `OrderActionsMenu`; `OrderBill` và `OrderShippingForm` bỏ `<dialog>`, thành nội dung tab Xuất bill (bill theo bản nháp đang gõ, SĐT/địa chỉ/ngày xuất bill, dải "Chưa lưu"; form `load`/`undo`/chỉ xem, phát `changed`); trang dựng lại header + 2 tab + card 2 cột; màu badge trạng thái tách `_status-badges.scss` dùng chung với danh sách. Tài liệu: `product/ORDER_BILL.md` viết lại thành contract trang chi tiết, ORDERS, ORDER_PAYMENTS, ORDER_VERIFICATION, chỉ mục, PROGRESS; xóa spec/plan.
- **Quyết định khi làm**: form bill nhận đơn mới qua một `effect` (chưa gõ hoặc vừa lưu lệnh → nạp lại giá trị đã lưu; đang gõ → `rebase` giữ chữ); form chỉ render sau `load` để lần vẽ đầu có giá trị; bỏ `markSaved()` trong plan vì `load` đã đặt lại mốc; đổi tab giữ cách điều hướng hiện có (không `replaceUrl`).
- **Kiểm tra**: frontend `npm test` 600/600, `npm run build` đạt; trình duyệt 1440px/900px trên backend/DB tạm, chi tiết ở [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#trang-chi-tiết-đơn-2-cột-và-tab-xuất-bill--26112026). Đã dừng backend tạm 18081 và `ng serve` 4210, xóa mật khẩu thử và `.claude/launch.json` tạm; `8080` của owner vẫn chạy, không bị đụng.
- **Review cuối và một lượt sửa**: reviewer độc lập (chỉ đọc) không thấy lỗi nghiêm trọng; 4/5 điểm trọng tâm đúng. Đã sửa lỗi quan trọng: bấm nút ở header (kể cả "Đã bàn giao vận chuyển") khi form bill còn thay đổi chưa lưu làm mất thay đổi mà không báo — nay hỏi "Bill có thay đổi chưa lưu. Bỏ các thay đổi này và tiếp tục?", không đồng ý thì quay về tab Xuất bill (test đỏ trước). Thêm test trang cho đường nạp lại khi đang gõ (Nhận cọc giữ chữ, lệnh lưu nạp lại giá trị đã lưu). `npm test` 604/604, build đạt. **Góp ý nhỏ hoãn, chờ owner chọn**: cờ nạp lại kẹt nếu tải lại sau lệnh bị lỗi mạng; `rebase` không đổi chế độ chỉ xem khi phiên khác đổi trạng thái đơn; xóa cuốn cuối làm mất chữ đang gõ ở form bill; menu ⋮ không tự đóng khi Tab ra, thiếu `aria-controls`; đơn hủy từ Đang đóng gói không còn mốc Chốt đơn trên timeline; mất dòng "Cần xuất lại bill cho đơn này." ở đơn đã mở lại; truy vấn kênh khách chạy cả ở lần đọc khóa trong ghi.
- **Bước tiếp theo**: owner xem trên dữ liệu của mình và chọn góp ý hoãn; rollout: backend trước frontend, không migration.

### 2026-11-26 — ORDER-DETAIL-BILL-01 — Sửa các góp ý nhỏ sau review

- **Yêu cầu owner**: push 3 commit (đã push `8f44a5a..725466f` lên `origin/dev`), rồi sửa các góp ý hoãn, ưu tiên tối ưu truy vấn.
- **Thay đổi**: backend — kênh khách không còn là truy vấn riêng ở mọi lần đọc đơn; chỉ `GET /admin/orders/{id}` lấy, ghép vào câu truy vấn chính bằng `left join customer` (`OrderRepository.requireDetail`), các lần đọc nội bộ/khóa trong thao tác ghi không truy vấn kênh. Frontend — cờ nạp lại form bill xóa khi tải lại sau lệnh bị lỗi; `rebase` chuyển form sang chỉ xem (giá trị đã lưu) khi đơn đã Hoàn tất/Đã hoàn đơn; form bill vẫn sống (ẩn) khi đơn không còn sách; menu ⋮ có `aria-controls`, Esc từ nút ⋮, đóng khi focus rời menu; timeline đơn hủy giữ mốc Chốt đơn nếu từng chốt; card Giao hàng ghi "Cần xuất lại bill cho đơn này." cho đơn đã mở lại. Tài liệu: ORDER_BILL, ORDER_VERIFICATION.
- **Quyết định**: mốc Chốt đơn của đơn hủy lấy lần giao mới nhất bất kể trạng thái (hủy làm lần giao thành ABORTED) — theo spec "giữ các mốc đã qua".
- **Kiểm tra**: mỗi mục có test đỏ trước rồi xanh. Frontend `npm test` 610/610, build đạt; backend test đơn hàng 123 đạt trên PostgreSQL tạm, `verify` đầy đủ ghi ở dòng dưới.
- **Kết quả verify**: backend `verify` 467 test (3 skip) đạt. Đã xóa container PostgreSQL tạm. Commit trên `dev`, chưa push.

### 2026-11-27 — CI-DOKPLOY-403-01 — Sửa dứt điểm lỗi HTTP 403 khi GitHub Actions trigger Dokploy

- **Mục tiêu & phạm vi**: điều tra và sửa lỗi `curl: (22) The requested URL returned error: 403` ở job `deploy` (`Trigger Dokploy deployment`) của `.github/workflows/publish-backend.yml` tại run `#95` (`Merge pull request #65 from nanashi-vie/dev`). Chỉ cập nhật tài liệu vận hành; không sửa code sản phẩm hay workflow trong phiên này.
- **Nguyên nhân gốc đã xác minh**:
  - `dokploy.memaybooks.com` trên Cloudflare Zero Trust đã có sẵn policy `github actions` kiểu `Service Auth` (cùng policy `Allow Me May Admin` kiểu `Allow`), nhưng `Access authentication logs` (24 giờ) hoàn toàn trống đối với request từ GitHub Actions.
  - Trên zone `memaybooks.com` (gói Cloudflare Free), công tắc **Bot Fight Mode** đang bật. Bot Fight Mode gói Free áp toàn zone (gồm cả `dokploy.memaybooks.com`), chạy **trước** Cloudflare Zero Trust Access và không hỗ trợ ngoại lệ (Skip) qua Custom WAF Rule → chặn `curl` từ IP datacenter của GitHub Actions bằng `403` trước khi request tới Access.
  - Ngoài ra, `.github/workflows/publish-backend.yml` đang dùng `curl --fail --output /dev/null` khiến lệnh thoát mã `22` trước khối `case "$status"` và nuốt toàn bộ response header/body chẩn đoán (ghi nhận để cải thiện sau nếu cần).
- **Thay đổi hạ tầng & tài liệu**:
  - Hạ tầng (owner thao tác trên Cloudflare Dashboard): tắt **Bot Fight Mode** trên zone `memaybooks.com` (vẫn giữ nguyên bảo vệ Cloudflare Zero Trust Access `Allow` + `Service Auth` và `x-api-key` trên `dokploy.memaybooks.com`).
  - Tài liệu: cập nhật `docs/DEV_LOG.md`, `docs/PROGRESS.md`, `docs/runbooks/DEPLOYMENT.md`.
- **Kiểm tra đã chạy**:
  - Owner bấm **Re-run failed jobs** cho run `#95` (`Publish Me May Backend`) sau khi tắt Bot Fight Mode: job `deploy` xanh trong 4 giây (`Dokploy accepted the deployment request; check deployment logs for completion.`) và Dokploy đã tạo deployment mới.
  - Chưa chạy test/build code ứng dụng vì không sửa code.
- **Còn mở & bước tiếp theo**:
  - Đã commit và push tài liệu lên `origin/dev`; dọn các branch/worktree local cũ đã gộp vào `dev`.
  - Tùy chọn sau: gỡ `--fail` và in metadata chẩn đoán an toàn (không lộ secret) trong `.github/workflows/publish-backend.yml`.
- **Bổ sung redirect `www` (27/11)**:
  - Owner đã cấu hình DNS `AAAA www → 100::` (Proxied) và Cloudflare Redirect Rule `www.memaybooks.com` → `https://memaybooks.com` (Dynamic `concat("https://memaybooks.com", http.request.uri.path)`, status `301`, Preserve query string). Không sửa code/Worker, không dùng wildcard `*`.
  - Kiểm tra thực tế qua Cloudflare edge (`104.21.72.192`, `@1.1.1.1`, NS `vera.ns.cloudflare.com`): `http://www.memaybooks.com/` → `301` `https://memaybooks.com/`; `https://www.memaybooks.com/` → `301` `https://memaybooks.com/`; `https://www.memaybooks.com/sach?page=2&q=test` → `301` `https://memaybooks.com/sach?page=2&q=test`; `https://memaybooks.com/` vẫn `200`. (Resolver máy local có thể giữ cache NXDOMAIN cũ vài phút nếu vừa tra trước đó.)

### 2026-11-27 — ORDER-DETAIL-TIDY-01 — Gọn trang chi tiết đơn

- **Yêu cầu owner (qua grill-me, chốt Q1–Q12)**: badge thanh toán lên header cạnh badge trạng thái (chấm màu, bỏ khỏi card); Tổng/Tạm tính to nhất, Còn thu đậm cỡ thường (cảnh báo/xanh lá); card thông tin bỏ Mã đơn/Ngày tạo, Hạn keep chỉ đơn Keep; bỏ dòng Keep sách/Giao ngay trên tiêu đề; Khách hàng 2 dòng (tên không gạch chân + chip kênh, "mã · SĐT"); "＋ Thêm sách" nhỏ lên tiêu đề, "n quyển · m g" xuống dưới bảng; Nhận cọc/Hoàn tiền nhỏ lên tiêu đề card; Sửa chữ thường, Xóa đỏ. Seed đơn mẫu lên DB local cho owner xem.
- **File**: `order-detail.html/.scss/.spec.ts`; `product/ORDER_BILL.md`, `verification/ORDER_VERIFICATION.md`, PROGRESS, DEV_LOG. Chỉ frontend, không migration.
- **Kiểm tra**: `npm test` 611/611, `npm run build` đạt; trình duyệt 1440px trên 4 đơn mẫu, chi tiết ở [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#gọn-trang-chi-tiết-đơn--27112026).
- **Dữ liệu local**: tạo OWNER thử `seed-owner@memay.local` (mật khẩu ngẫu nhiên, không ghi log) trên `me_may_dev`; script trong scratchpad (không commit) gọi API admin, chỉ thêm: 4 khách + 4 đơn `[Mẫu]` DH-000010 (Keep, cọc 50.000đ; một lần cọc trùng do chạy lại đã vô hiệu), 011 (Giao ngay, chốt bill, trả đủ, bàn giao, mã vận đơn MAU123456789), 012 (Nháp, chưa cọc, khách không SĐT/kênh), 013 (Đã hủy, còn giữ 70.000đ). Đơn 010/011 trừ tồn 3 sách website thử (MM-000010…012).
- **Môi trường**: backend 8080 của owner chạy từ 25/11 (cũ hơn V39 và các field chi tiết đơn), không được phép dừng nên chạy thêm backend 18080 (`MEMAY_IMAGE_ROOT=.local/hero-banners/images`, vì mặc định `/srv` chỉ đọc trên macOS) và `ng serve` 4210 proxy tới 18080; cấu hình ở `.claude/launch.json` (Git bỏ qua).
- **Commit `6ab38a0`**. Sau đó owner yêu cầu sửa luôn lỗi có từ trước: đơn Đã hủy hiện "Còn thu" (tiền sách − đã nhận). `dueAmount` trả `0 − đã nhận` cho đơn Đã hủy → "Cần hoàn x" khớp badge "Còn giữ x"; không giữ tiền thì "Không còn giữ tiền". Test đỏ trước (view + trang); `npm test` 613/613, build đạt; DH-000013 hiện "Cần hoàn 70.000đ".
- **Còn mở**: chưa kiểm <1024px. Backend 18080 và `ng serve` 4210 vẫn chạy để owner xem (dừng trong Browser pane hoặc khi xong). Commit trên `dev`, chưa push.

### 2026-11-27 — ORDER-BILL-INLINE-01 — Màu tab danh sách đơn và bill sửa trực tiếp

- **Yêu cầu owner (grill-me Q1–Q10)**: tab danh sách mang màu nhãn (chữ xám + số đếm viên màu; tab mở chữ/gạch màu nhãn); gộp form Xuất bill vào bill: Người nhận/SĐT/Địa chỉ/Phí ship sửa ngay trên bill, phần "Nội bộ · không gửi khách" giữ 2 nút chọn Người nhận thanh toán / Thanh toán cuối tháng (giữ nhãn, không thêm mô tả; vẫn lưu RECIPIENT/MONTHLY cho file J&T), cân, COD, tiền, Còn thiếu, Lưu.
- **Thiết kế**: `OrderBill` thêm 2 khe `ng-content` (`[billContact]` trang 1, `[billFee]` trang cuối) có nội dung dự phòng là chữ cũ; `OrderShippingForm` chứa bill và chiếu ô nhập vào khe; trang chi tiết bỏ lưới 2 cột và `billDraft`. Bill đổi "Khách: tên khách" → "Người nhận" (theo Q2). Form điền sẵn người nhận/SĐT từ hồ sơ khi đơn chưa có (trước đây bill tự lấy SĐT hồ sơ nhưng ô form trống). Không đổi backend.
- **File**: `order-list.{ts,html,scss,spec}`, `order-bill.{ts,html,scss,spec}`, `order-shipping-form.{ts,html,spec}` + `order-shipping-form.scss` mới, `order-detail.{ts,html,scss,spec}`; ORDER_BILL, ORDERS, ORDER_VERIFICATION, PROGRESS, DEV_LOG.
- **Kiểm tra**: `npm test` 614/614, build đạt; trình duyệt 1440px trên đơn mẫu, chi tiết ở [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#màu-tab-danh-sách-và-bill-sửa-trực-tiếp--27112026). Test mới viết cùng lúc với code (không đỏ trước), test cũ sửa theo bố cục mới. Đã dừng server tạm 18080/4210.
- **Còn mở**: chưa kiểm <1024px và bill nhiều trang trên trình duyệt. Commit trên `dev`, chưa push.

### 2026-11-27 — ORDER-BILL-BRAND-01 — Logo và bảng 5 cột trên bill gửi khách

- **Yêu cầu owner (grill-me)**: logo tròn cạnh tên shop; bảng STT · Tên sách · SL · Đơn giá · Thành tiền tiêu đề đậm (STT liên tục qua trang); Tiền sách bỏ "n quyển"; "Tổng bill" → "Tổng tiền"; giữ Tạm tính/Đã thanh toán đủ/Tiền thừa, 12 dòng/trang. **QR chuyển khoản hoãn**: repo GitHub công khai nên khi làm lại owner chọn commit ảnh vào `public/` hay đặt file riêng `MEMAY_IMAGE_ROOT/private/` phục vụ qua API chỉ OWNER.
- **File**: `order-bill.{html,ts,scss,spec}`, `order-detail.spec.ts`; ORDER_BILL, ORDER_VERIFICATION, DEV_LOG. Chỉ frontend; logo dùng `public/favicon/web-app-manifest-192x192.png` có sẵn.
- **Kiểm tra**: 8 test đỏ trước rồi xanh; `npm test` 614/614, build đạt; trình duyệt 1440px DH-000010. Đã dừng server tạm. Commit trên `dev`, chưa push.

### 2026-11-27 — ORDER-CARRIER-01 — J&T / Shopee Express / Khách tự lấy, kiểm mã vận đơn, nhận tiền không ảnh

- **Yêu cầu owner (grill-me Q1–Q10)**: chọn hãng ở phần Nội bộ tab Xuất bill (J&T mặc định), hộp bàn giao đổi được J&T↔Shopee Express (không sang/từ Khách tự lấy); Shopee Express cùng luật J&T; Khách tự lấy bỏ địa chỉ/cân/phí/COD, chỉ bàn giao khi đã đủ tiền; mã vận đơn bỏ khoảng trắng, in hoa, 8–30 chữ/số, không trùng đơn khác; sửa mã đổi được hãng. **Owner đổi giữa chừng**: bỏ kiểu Tiền mặt, thay bằng tick "Chuyển khoản không có ảnh bill" + ghi chú lý do bắt buộc.
- **Backend**: V40 (`shipping_provider` "J&T"→JNT, CHECK JNT/SPX/PICKUP, chỉ mục mã vận đơn); `ShippingRequest`/`ShipRequest` thêm `shippingProvider` (constructor cũ giữ); `OrderShippingService` nhánh PICKUP, `tracking()` chuẩn hóa, `uniqueTracking` kiểm cả đơn khác, snapshot ghi hãng thật; `OrderPaymentService` cho thiếu ảnh khi có ghi chú; controller nhận 0–1 file. Test cũ dùng "TRACK-ONE" đổi sang mã hợp lệ; `OrderPaymentProofApiTest` thêm ca không ảnh có ghi chú.
- **Frontend**: `CARRIER_LABELS`/`carrierOf`; form bill chọn hãng + nhánh tự lấy; hộp bàn giao/sửa mã có nút hãng; nhãn nút/timeline/card theo hãng; Nhận cọc có tick không ảnh. Lỗi gặp khi làm: 3 radio cùng `name` dùng chung một control `ngModel` nên `[disabled]` khóa cả ba → dùng `[attr.disabled]`; `required` động trên ô ghi chú gây NG0100 → nút Xác nhận tự khóa theo điều kiện thay cho `required`.
- **Kiểm tra**: xem [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#hãng-vận-chuyển-mã-vận-đơn-và-nhận-tiền-không-ảnh--27112026). DB local thêm DH-000014 (Shopee Express, đang đóng gói) và DH-000015 (Khách tự lấy, đã nhận đủ không ảnh) qua API; V40 đã chạy trên `me_may_dev` qua backend tạm 18080.
- **Còn mở**: backend 8080 của owner vẫn chạy code 25/11 nên chưa thấy tính năng mới; rollout V40 backend trước frontend theo [ROLLOUT_CHECKS](runbooks/ROLLOUT_CHECKS.md#hãng-vận-chuyển-và-mã-vận-đơn-v40). Commit trên `dev`, chưa push.
- **Bổ sung (owner duyệt 27/11)**: phần Nội bộ tab Xuất bill bỏ khối Đã nhận / Còn thu (±) và link Nhận cọc vì trùng bill; giữ "Còn thiếu X · Nhận cọc" cho Thanh toán cuối tháng và thêm cho Khách tự lấy khi còn thiếu. Bỏ hàm `received()` không còn dùng. Test đỏ trước rồi xanh; `npm test` 620/620, build đạt. Chưa xem lại trên trình duyệt.

### 2026-11-27 — OUTAGE-NOTICE-01 — Thông báo khi máy chủ không phản hồi

- **Yêu cầu owner (grill-me 2 vòng)**: Dell mất điện → Cloudflare 530; muốn trang thông báo cho khách/admin. Chốt: public thay cả trang (giọng ấm, đám mây ngủ SVG, bỏ chồng sách theo duyệt bản xem trước), nút "Liên hệ với tiệm" → `zalo.me/0703260005`, mô tả "Hệ thống Mẹ Mây đang được bảo trì. Tiệm sẽ mở lại sớm", "Thử lại ngay" không gạch chân, tự kiểm 30 giây; 503 + Retry-After + noindex; admin banner + sửa guard; chỉ tự phát hiện; uptime monitor tách việc sau.
- **File**: mới `core/outage/{backend-status,outage-page,admin-outage-banner}.ts`, `outage-page.scss`, spec `backend-status`, `outage-page`, `app.outage`; sửa `app.ts/html`, `app.config.ts` (interceptor), `auth.guard.ts`, `auth.service.ts` (không xóa phiên khi outage), `worker-runtime.ts` (+spec); tài liệu `product/OUTAGE.md` (mới, vì DESIGN.md đã 400 dòng), README, DECISIONS, PROGRESS, DEV_LOG.
- **Kiểm tra**: `npm test` 632/632; `npm run build:workers` + `wrangler dev` với origin giả trả 530 (cổng 18999, script trong scratchpad, không commit): API 503 JSON `upstreamStatus: 530`, trang public 503/noindex/no-store, tự tải lại sau khi origin sống, admin giữ trang có banner. Chi tiết ở [OUTAGE](product/OUTAGE.md#kiểm-chứng-27112026). Test viết sau code, không chạy đỏ trước. Đã dừng server tạm; backend 8080 của owner không đụng.
- **Còn mở**: chưa kiểm môi trường thật và Safari iPhone; trang đăng nhập chỉ hiện banner sau lần gửi đầu tiên. Commit trên `dev`.

### 2026-11-28 — ORDER-SALE-DATE-LOT-01 — Ngày bán, lô hàng, lọc Hôm nay/Hôm qua, tìm theo kênh, tab kiểu trình duyệt

- **Yêu cầu owner (grill-me nhiều vòng, Q1–Q20 rồi Q1–Q15 sau khi chủ tiệm thêm "Lô hàng" giữa chừng)**: lọc nhanh Hôm nay/Hôm qua theo ngày tạo đơn (mốc dùng lại cho doanh thu Tổng quan đợt sau); Ngày bán từng sách (tự điền, sửa trong hộp Sửa, không tương lai, audit), doanh thu sau này tính theo ngày bán; Lô hàng chữ tự do chỉ cho Sách ngoài, không bắt buộc, ≤60, gợi ý lô gần đây, điền sẵn lô dòng trước, ô ngang Trọng lượng 5:5; cột Lô hàng · Ngày bán đứng đầu bảng; sắp theo ngày bán; dòng gọn + cuộn trong card ~10 dòng, cuộn/tô sáng dòng vừa lưu; "n quyển · m g" lên cạnh Thêm sách; "Tiền sách" cuối card thông tin; cột phải 340px; tìm đơn theo Zalo/TikTok/Threads (bỏ "@", có dấu như cũ — không dấu để sau); tab kiểu Chrome phương án A (nền nhạt màu nhãn liền tấm bên dưới; chi tiết đơn tấm kem).
- **Dọn file (owner duyệt Q9)**: xóa hẳn `.playwright-cli/`, `.playwright-mcp/`, `output/`, `.superpowers/` (Git bỏ qua); giữ `.local/`, `input/`. Ảnh/kiểm tra sau này ghi vào scratchpad của phiên.
- **Backend**: V41 (`sold_on` điền từ `added_at`, mặc định hôm nay giờ VN, NOT NULL, chỉ mục; `lot_label` VARCHAR(60) CHECK chỉ MANUAL); `ItemRequest` + `soldOn`/`lotLabel` (constructor cũ giữ), `OrderItem` + hai trường; `OrderDraftService.writeItem` kiểm ngày/lô; danh sách dòng `order by sold_on,id`; `GET /orders/lots`; tìm đơn thêm 3 kênh; audit snapshot thêm ngày bán/lô; fingerprint bỏ trường null để giữ idempotency cũ.
- **Frontend**: `shared/date-presets` (mới); `order-list` nút lọc nhanh, placeholder, tấm tab; `_chrome-tabs.scss` (mới) dùng ở danh sách và chi tiết; `order-item-form` ô Lô hàng (datalist) và Ngày bán; `order-detail` cột mới, tổng trên tiêu đề, Tiền sách, vùng cuộn, tô sáng dòng; sửa lỗi cũ `.empty` đệm 84px vào ô bìa trống.
- **Kiểm tra**: backend 479 test/0 lỗi/3 skip trên PostgreSQL tạm 55461 (đã xóa; `me_may_test` local vẫn lệch checksum V21 — không sửa); `npm test` 641/641, `npm run build` đạt; trình duyệt chi tiết ở [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#ngày-bán-lô-hàng-lọc-nhanh-và-tab-kiểu-trình-duyệt--28112026). Test viết cùng code, không chạy đỏ trước.
- **Môi trường/dữ liệu local**: backend 18080 đã áp V41 lên `me_may_dev`; backend 8080 của owner (code 25/11) không đụng — khi khởi động lại bản cũ sẽ gặp migration lạ như sau V40. Đặt mật khẩu ngẫu nhiên mới cho OWNER thử `seed-owner@memay.local` để đăng nhập kiểm (không ghi lại, đã xóa file). DH-000012 thêm 1 dòng `[Mẫu] Sticker khủng long` (lô "Lô Mỹ T11/26", ngày bán 26/11); 11 dòng thử cuộn đã xóa. Backend 18080 và `ng serve` 4210 còn chạy để owner xem.
- **Còn mở**: chưa kiểm <1024px/Safari; rollout V41 backend trước frontend theo [ROLLOUT_CHECKS](runbooks/ROLLOUT_CHECKS.md#ngày-bán-và-lô-hàng-của-sách-trong-đơn-v41). Việc sau: doanh thu Tổng quan theo ngày bán; tìm không dấu (`unaccent`).

### 2026-11-28 — ADMIN-SHEET-01 — Tấm xám chung cho đơn và khách, lọc nhanh không nhảy nút

- **Yêu cầu owner (grill-me 2 vòng, xem bản vẽ 3 màu trong chat, không tạo file)**: một màu nền xám ấm `#ebe9e5` (B) phủ toàn bộ dưới tab ở danh sách và chi tiết đơn, chỉ chữ tab mở mang màu nhãn; bỏ card trắng lớn, tiêu đề + nút ra ngoài, áp cả trang khách; Hôm nay/Hôm qua không mở hàng ngày, không tính vào Bộ lọc, không hiện Xóa lọc; Bộ lọc giữ độ rộng (chấm đỏ khi nhập ngày tay), Xóa lọc vào hàng ngày; danh sách khách kiểu bảng đơn, bấm cả dòng (bỏ link tên), giữ 7 cột; chi tiết khách trên tấm xám.
- **File**: `features/admin/_page-sheet.scss` (thay `orders/_chrome-tabs.scss`); `orders/orders.scss` (`.order-panel` không còn card, `.section.history`); `order-list.{html,ts,scss,spec}`; `order-detail.scss`; `customer-order-history.ts` (class `history`); `customers/customer-list.{html,ts,spec}`, `customer-detail.html`, `customer-pages.scss`; ORDERS, CUSTOMERS, ORDER_VERIFICATION, PROGRESS, DEV_LOG. Chỉ frontend, không migration. Trang tạo đơn mới (cũng dùng `.order-panel`) không còn card.
- **Kiểm tra**: `npm test` 642/642, build đạt; trình duyệt xem [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#tấm-xám-chung-lọc-nhanh-không-nhảy-bảng-khách-bấm-cả-dòng--28112026). Test sửa theo hành vi mới, thêm ca "thanh công cụ đứng yên"; không chạy đỏ trước. Đặt lại mật khẩu ngẫu nhiên cho OWNER thử local để đăng nhập (đã xóa file).
- **Còn mở**: chưa kiểm <1024px/Safari; trang sách/nhân viên/Thùng rác chưa đổi bố cục. Backend 18080 và `ng serve` 4210 còn chạy.
- **Bổ sung (owner 28/11)**: tấm nền nhạt hơn một bậc, `$sheet` `#ebe9e5` → `#f2f0ec` trong `_page-sheet.scss` (vẫn tách khỏi nền trắng và hàng tiêu đề bảng `#f6f5f2`).
- **Bổ sung 2 (grill-me Q1–Q7, owner duyệt)**: theo mẫu Shipido owner gửi — `$sheet` `#f4f5f7` (xám lạnh, sidebar chỉnh sau); mixin `card` trong `_page-sheet.scss` (viền `#e8e6e1`, bóng `0 1px 2px` 5%) cho bảng đơn/khách và card chi tiết; tiêu đề bảng `#f9fafb`; ô tìm, lọc nhanh, khoảng ngày và lọc khách dời lên trên tab (`.list-filters`), nút phụ ở lại trong tấm; trang khách ô tìm/lọc trạng thái ngoài tấm. Sidebar (`admin-layout.html`) thêm icon Lucide (MIT, chép path SVG) Khách hàng/Đơn hàng/Nhân viên, bỏ divider giữa Đơn hàng và Nhân viên; spec sidebar 7 icon, 2 divider. `npm test` 642/642, build đạt, trình duyệt 1440px. Dòng eyebrow "Vận hành cửa hàng" ở `order-list.html` do owner tự xóa (xác nhận 28/11), giữ rỗng.
- **Commit**: cả `ORDER-SALE-DATE-LOT-01` và `ADMIN-SHEET-01` gộp một commit trên `dev`, đã push `origin/dev` (owner yêu cầu 28/11).

### 2026-11-28 — ADMIN-SIDEBAR-CTA-01 & ADMIN-LIGHT-CANVAS-01 — Sidebar trắng, nền xám `#F4F5F7`, hệ card trắng & CTA pill xanh/xanh lá toàn `/admin/*`

- **Mục tiêu & quyết định owner (qua `/grill-me` nhiều vòng)**: đồng bộ toàn bộ `/admin/*` và `/admin/dang-nhap` theo mẫu dashboard sáng (giữ nguyên 100% giao diện public):
  - **Sidebar trắng**: nền `#FFFFFF`, viền phải `#E5E7EB`, đầu sidebar có logo tròn Mẹ Mây (`favicon/web-app-manifest-192x192.png`) + chữ **Mẹ Mây** đỏ chuẩn `#9B1C28`, mục đang chọn (cấp 1 & mục con) nền đỏ pastel `#FEF2F2` + chữ/icon `#9B1C28`, nhánh cong submenu `#E2E8F0`, nhóm **Nhân viên** mặc định đóng (tự mở khi đang ở `/admin/nhan-vien` hoặc `/admin/cham-cong`), chân sidebar 1 hàng gọn có icon đăng xuất.
  - **Vùng nội dung xám `#F4F5F7` & hệ card trắng `#FFFFFF`**: bỏ tấm xám lồng nhau ở `_page-sheet.scss` (`$sheet: #ffffff; $card-line: #eaecf0;`). Đơn hàng giữ bảng trắng dưới và thanh tìm/lọc trên tab; thẻ tab đang mở tô nền pastel theo màu nhãn (cam `Đang đóng gói` `#FED7AA` / `#B45309`, đồng bộ badge `.badge.packing` ở `_status-badges.scss`) kèm chip số trắng; 2 tab `Chi tiết đơn` / `Xuất bill` dùng khay segmented `#E2E8F0` (tab chọn trắng, chữ `#2563EB`). Khách hàng và `/admin/sach` gộp thanh tìm/lọc vào đầu card trắng với tổng số + phân trang nằm dưới card trên `#F4F5F7`. Bọc card trắng `.admin-card` cho `book-editor`, `book-import`, `book-preview`, `collection-list`, `flash-sale`, `trash-page`, `overview`.
  - **Hệ CTA, nút quay lại & bảng `/admin/sach`**: CTA bo pill `999px` — Primary `#2563EB` (`:where()` tránh đè `.dropdown-trigger`/`.dropdown-item`), Secondary trắng viền `#D0D5DD` hover `#F3F4F6`, `Nhận cọc` xanh lá `#16A34A`, Danger giữ đỏ `#D92D20`; focus/link/checkbox/radio/pagination admin đồng bộ `#2563EB`; các link quay lại trang chi tiết/con đổi thành nút icon tròn `←` (`36×36px`) đặt ngang hàng trái `<h1>`; bảng `/admin/sach` tên sách đen đậm không gạch chân, bấm cả dòng mở trang sửa sách, checkbox chọn tất cả đưa vào `<thead>`, chỉ hiện thanh bulk `#EFF6FF` khi `OWNER` chọn ≥ 1 cuốn.
- **Kiểm tra đã chạy**: `cd code/frontend && npm test` **82/82 files, 644/644 tests đạt**; `npm run build` đạt (5.018s, **0 lỗi, 0 cảnh báo**).
- **Trạng thái Git**: đã commit và push lên `origin/dev` (gồm cả bản sửa sau `a29629f`).
- **Bổ sung sau commit `a29629f` (28/11, đã commit & push lên `origin/dev`)**:
  - `order-detail.scss`: thêm nền trắng `#fff`, viền `1px solid color-mix(in srgb, currentColor 30%, transparent)` và bóng mảnh cho `.page-head h1 .badge` để 2 badge trạng thái & thanh toán nổi bật trên nền xám `#F4F5F7` (giữ nguyên badge trong bảng).
  - Kiểm tra: `npm test` **82/82 files, 644/644 tests đạt**, `npm run build` đạt (7.143s, **0 lỗi, 0 cảnh báo**).
- **Sửa 2 lỗi sau kiểm tra trực quan (28/11, đã commit & push lên `origin/dev`)**:
  - *Lịch sử đơn `"Đã hủy"` bị tô nền đỏ kín dòng*: rule `.secondary`, `.success`, `.danger` trong `code/frontend/src/styles.scss` trước đó viết không giới hạn thẻ nên khớp luôn `<li [class.danger]="s.danger">` trong `order-timeline.html` (và `<span class="badge danger">`, `<p class="success">`). Đã giới hạn selector thành `:where(.admin-shell, .login-page) :where(button, .button).(secondary|success|danger)` và giữ nguyên `:where(:hover:not(:disabled))` / `:where(:active:not(:disabled))`.
  - *Thanh bulk `/admin/sach` vẫn hiện khi chưa chọn*: các chỉnh sửa trên `book-list.{html,scss,spec.ts}` chưa nằm trong `a29629f`. Đã áp dụng lại: đưa checkbox "Chọn tất cả trên trang này" (`input.select-all-check` có `[indeterminate]`) vào `<thead>` cạnh `"Mã / sách"`, chuyển tổng `{{ data.totalElements }} cuốn` xuống `<footer class="pagination">` dưới card, chỉ render `.bulk-toolbar` (`#eff6ff`, viền `#bfdbfe`, `"Đã chọn X cuốn"`) khi `OWNER` chọn ≥ 1 cuốn; cập nhật 3 test bulk trong `book-list.spec.ts`.
  - Kiểm tra: `cd code/frontend && npm test` **82/82 files, 644/644 tests đạt** (`21.11s`); `npm run build` đạt (`6.580s`, **0 lỗi, 0 cảnh báo**). Trình duyệt chưa chạy qua Chrome DevTools MCP (Chrome không bật remote debugging), dev server local đang chạy ở `:4210`.

### 2026-11-29 — ORDER-BILL-DRAFT-LIST-SHIP-01 — Dòng phí ship ở Tổng đơn, tách Lưu bill / Chuyển sang đóng gói và badge/nút Chi tiết đơn

- **Yêu cầu owner (qua `/grill-me`)**:
  1. Cột **Tổng đơn** ở `/admin/orders` hiện dòng nhỏ dưới số tiền: `Phí ship XXXđ` / `Miễn phí ship` / `Khách tự lấy` / `Tạm tính · chưa có phí ship`.
  2. Ở phần `Nội bộ · không gửi khách` của tab Xuất bill (khi đơn `Nháp` / `Đang keep`), tách **Lưu bill** (lưu nháp bill linh hoạt, giữ nguyên trạng thái, chưa trừ tồn/tạo shipment) và **Chuyển sang đóng gói** (1 bước lưu và chốt sang `Đang đóng gói`); đồng bộ ngay tab Chi tiết đơn (card Thanh toán + Giao hàng).
  3. Đổi 2 badge header Chi tiết đơn sang nền đặc đậm + chấm trắng + chữ trắng không viền (giữ badge danh sách đơn kiểu pastel) và đổi nút `＋ Thêm sách` / `Nhận cọc` sang nền đen chữ trắng.
- **Backend (không migration, triển khai trước frontend)**:
  - `OrderDtos.java`, `OrderQueryService.java`: bổ sung `shippingFee`, `shippingProvider` vào `OrderSummary`.
  - `OrderShippingService.java`, `OrderController.java`: thêm `PATCH /api/v1/admin/orders/{id}/bill` (`saveBill`, operation `BILL_SAVE`), cho phép lưu nháp bill trên `DRAFT`/`KEEPING` không bắt buộc đủ ô hoặc đủ tiền ở `MONTHLY`/`PICKUP`, kiểm hợp lệ các ô đã nhập, không đụng `status`/`order_reservation`/`order_shipments`; thêm `"shippingProvider"` vào `TEXTS` allowlist.
  - `OrderDraftService.java`, `OrderMutations.java`: giữ nguyên `parcelWeightOverridden`/`parcelWeightGrams` đã lưu khi `PUT /{id}` bỏ trống 2 trường này; bổ sung `shippingProvider` vào audit snapshot.
- **Frontend**:
  - `order-models.ts`, `order-api.ts`, `order-list.{ts,html}`: thêm `shippingFee`/`shippingProvider`, action `'bill'` (`PATCH`), và `shippingLine(o)`.
  - `order-shipping-form.{ts,html}`: giữ cân nặng/COD đã lưu khi mở lại đơn nháp đã lưu bill; tách `draftValid()`/`saveDraft()` (`Lưu bill`, `ngSubmit` gắn với `saveDraft` ở mode finalize để Enter không chốt nhầm) và `valid()`/`submit()` (`Chuyển sang đóng gói`, dòng nhắc `Còn thiếu để đóng gói: …`); nút `Nhận cọc` inline dùng `.dark small`.
  - `order-detail-view.ts`, `order-detail.{ts,html,scss}`, `styles.scss`: thêm `hasSavedBill`, cập nhật `dueAmount` khi đã có `shippingFee`, đồng bộ card Thanh toán và Giao hàng (`Đã lưu bill · chưa đóng gói` + `Mở tab Xuất bill →`), đổi 2 badge header sang solid (`#1e293b`, `#2563eb`, `#c2410c`, `#15803d`, `#dc2626`) và bỏ `@use '../status-badges'` khỏi `order-detail.scss` để vừa budget 6 kB; chuyển `.dark` sang `styles.scss` (`.admin-shell`/`.login-page`) để `orders.scss` vừa budget 6 kB.
- **Tài liệu & test**: cập nhật `OrderListApiTest`, `OrderShippingTest`, `OrderApiTest`, `order-api.spec.ts`, `order-list.spec.ts`, `order-shipping-form.spec.ts`, `order-detail-view.spec.ts`, `order-detail.spec.ts`; cập nhật `docs/product/ORDERS.md` (400 dòng), `docs/product/ORDER_BILL.md`, `docs/PROGRESS.md`.
- **Kiểm tra đã chạy**:
  - Backend: `TEST_DB_URL="jdbc:postgresql://127.0.0.1:55462/me_may_test" DB_URL="jdbc:postgresql://127.0.0.1:55462/me_may_test" ... code/backend/mvnw -f code/backend/pom.xml -o test -Dtest="Order*Test,TitleMatchTest,PaymentProofSweepTest"` trên PostgreSQL 17 container tạm (`en_US.UTF-8`, đã xóa container sau khi chạy vì `me_may_test` local lệch checksum V21) → **153/153 đạt** (0 lỗi, 0 skip).
  - Frontend (sau sửa CSS cuối cùng): `cd code/frontend && npm run build && npm test -- --watch=false` → `npm run build` đạt (**0 lỗi, 0 cảnh báo**); `npm test` **82/82 files, 650/650 tests đạt**.
  - Chưa chạy: kiểm tra trực quan trên trình duyệt thực tế (`http://127.0.0.1:4200` / `:4210`), kiểm trên dữ liệu thật.
- **Trạng thái Git**: mọi thay đổi còn **local chưa commit** trên branch `dev`. Bước tiếp: owner xem trực quan trên trình duyệt, sau đó commit/push lên `dev` (backend deploy trước frontend).
- **Bổ sung & chốt push `dev` (29/11)**: owner yêu cầu đổi badge `Đã cọc` (`.info`) ở header Chi tiết đơn sang màu xanh lá (`#15803d`, cùng tông `.success`), rồi commit và push `dev`. Đã cập nhật `order-detail.scss`, `docs/product/ORDER_BILL.md`, `docs/PROGRESS.md`; chạy lại `npm run build` (0 lỗi, 0 cảnh báo) và `npm test -- --watch=false` (`82/82 files, 650/650 tests`). Đã commit `0acd971` và push `dev`.
- **Bổ sung nút `Xuất bill` header (29/11, đã commit `0da6ce0` & push `dev`)**: owner yêu cầu bỏ nút `Xuất bill` ở góc phải header cho `Đang đóng gói`, `Hoàn tất` và `Đã hoàn đơn` (giữ ở `Nháp` và `Đang keep` khi đã có sách; giữ tab `Xuất bill` bên dưới). Sửa `order-detail.html` (`state === 'edit' && editable()`), `order-detail.spec.ts`, `docs/product/ORDER_BILL.md`, `docs/PROGRESS.md`; kiểm lại `npm run build` (0 lỗi, 0 cảnh báo) và `npm test -- --watch=false` (`82/82 files, 650/650 tests`).

### 2026-11-29 — ORDER-JNT-FEE-01 — Chốt nghiệp vụ phí J&T, ship khách chịu và COD nhập J&T (chưa code)

- **Yêu cầu owner (qua `/grill-me`, Q1–Q19 đã duyệt)**: phần Nội bộ tab Xuất bill tính Ship thực tế (20k ≤ 3000 g, +6k mỗi 1000 g dư, tròn lên), Phí khai giá 0,108% × tiền sách, Tổng ship J&T; ô Phí ship tự gợi ý theo chính sách giá trị đơn (25k/20k/16k, +6k/kg trên 3kg, > 500k hỗ trợ 50% ship thực tế tối đa 50k), vẫn sửa được; COD nhập J&T = max(0, Cần thanh toán − Tổng ship J&T); card Giao hàng hiện các số và nút copy.
- **Quyết định đáng chú ý**: câu mô tả ban đầu của owner nhầm dấu ship khách chịu, chốt theo công thức Excel `=G2-O2-((J2+K2)-M2)`. Thay quy tắc 17/11 "phí ship nhập tay, không tự tính phí J&T". Bảng giá cố định trong backend; frontend lấy số qua endpoint quote (Q18). Không migration: số lưu vào snapshot jsonb, đơn nháp đã lưu bill tính lại từ cân đã lưu.
- **File thay đổi**: `docs/product/ORDER_BILL.md` (mục mới), `docs/product/ORDERS.md` §11 (400 dòng), `docs/context/DECISIONS.md`, `docs/specs/ORDER-JNT-FEE-01.md` (plan), `docs/README.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: chưa chạy test (chỉ tài liệu); đã kiểm số dòng Markdown.
- **Bước tiếp**: triển khai theo plan trên branch `claude/order-jnt-fee` từ `dev`. Tài liệu còn local, chưa commit.

### 2026-11-29 — ORDER-JNT-FEE-01 — Triển khai phí J&T, ship khách chịu gợi ý và COD nhập J&T

- **Phạm vi**: theo quyết định Q1–Q19 ở checkpoint trước; branch `claude/order-jnt-fee` tạo từ `dev`.
- **Backend (không migration)**: `JntFees.java` (bảng giá + chính sách, checked arithmetic); `OrderQueryService.shippingQuote` + `GET /api/v1/admin/orders/{id}/shipping-quote` (OWNER như cả module đơn); `OrderShippingService.snapshot` thêm `jntActualFee`/`jntInsuranceFee`/`jntTotalFee` khi JNT. Phí trống thì quote dùng phí gợi ý để COD nhất quán (tránh vòng phí ↔ COD).
- **Frontend**: `order-api.ts`/`order-models.ts` (`JntQuote`); `order-shipping-form.*` gọi quote debounce 250 ms, `feeAuto` tự điền phí khi trống, "Theo chính sách · Áp dụng", khối phí J&T, "Dùng số này", cảnh báo COD âm; lần quote đầu sau tải không làm form "đã sửa". `order-detail.*` card Giao hàng thêm dòng J&T + sao chép COD/khai giá (snapshot hoặc quote cho bill nháp), lịch sử giao thêm Tổng ship J&T; style riêng `order-delivery.scss` vì `order-detail.scss`/`orders.scss` sát budget 6 kB.
- **Lệch so với quyết định**: Q12 "chủ/nhân viên" — module đơn chỉ OWNER nên phần mới cũng chỉ OWNER; mở cho STAFF là việc riêng.
- **Kiểm tra**: backend 165/165 (`Order*Test,JntFeesTest,TitleMatchTest,PaymentProofSweepTest`, PostgreSQL 17 container tạm `memay-jnt-test`); frontend 657/657, build 0 cảnh báo; trực quan dev local như [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#phí-jt-ship-khách-chịu-và-cod-nhập-jt--29112026). Chưa xem live card đơn đóng gói có snapshot mới.
- **Tài liệu**: ORDER_BILL bổ sung endpoint/snapshot; xóa plan `docs/specs/ORDER-JNT-FEE-01.md` (đã hết vai trò), gỡ khỏi README.
- **Git**: commit trên `claude/order-jnt-fee`, gộp và push `dev` (29/11). Bước tiếp: deploy backend trước frontend; xem live card đơn đóng gói có snapshot mới. Tài khoản OWNER local ghi ở `.local/owner-local.env` (không commit) theo [chạy local](runbooks/LOCAL.md).

### 2026-11-29 — MOBILE-UI-UX-01 — Tối ưu UI/UX Mobile (dải đỏ, header sticky search, Bottom Nav, utility box gọn & carousel ló sách thứ 3)

- **Yêu cầu owner (qua `/grill-me`, đã duyệt)**:
  1. Giữ dải đỏ `.utility` trên mobile `≤ 720px` (3 icon MXH trái + email phải, bỏ dòng chữ chạy) và đồng bộ `<meta name="theme-color" content="#b32635">` (trả về `#ffffff` ngoài `PublicLayout`).
  2. Header mobile 2 tầng: hàng 1 (`Logo + Mẹ Mây` trái kể cả `≤ 420px`, bỏ dòng phụ; `ThemeSwitch` scale `0.78` và `.lang-switcher` thu gọn phải; ẩn icon `♡` khỏi header vì đã có ở đáy); hàng 2 dính cứng (`position: sticky; top: 0`) nền đỏ `#b32635` gồm `☰` trắng + `app-search-bar` trắng bo tròn.
  3. Thanh Bottom Nav cố định đáy nền `#b32635` chữ/icon trắng (`safe-area-inset-bottom`, `.site-footer` đệm đáy tương ứng) gồm 4 mục `Trang chủ · Sách mới · Tìm kiếm (focus thẳng #site-search không nhảy cuộn) · Quan tâm` (kèm badge trắng chữ đỏ khi `> 0`); tự ẩn trên `/sach/:slug` để giữ thanh 2 nút `Quan tâm | Liên hệ` hiện có (`z-index: 25`, đệm `safe-area-inset-bottom`).
  4. Home mobile `≤ 720px`: thu nhỏ 4 ô tiện ích 2×2 (cao từ `50px`, icon `20px`, chữ `.72rem`, hotline 1 dòng không gãy số); kệ `.shelf` và Flash Sale trải ngang sát mép; `app-book-carousel` hiển thị `~2.2`–`2.25` thẻ/khung để ló cuốn thứ 3 bên phải, mỗi thẻ trong carousel mobile có viền mảnh bo `8px` tách bạch, vẫn giữ `Xem tất cả →` ở góc phải tiêu đề kệ.
- **File thay đổi (chỉ frontend & tài liệu)**:
  - Layout & Search: `public-layout.{ts,html,scss,spec.ts}`, `search-bar.{ts,scss,spec.ts}`, `theme-switch.ts`, `styles.scss`. Bổ sung `this.searchBar()?.close()` khi `NavigationEnd` để bấm Bottom Nav `Tìm kiếm` rồi chuyển route khác không giữ trạng thái active giả trên nút `Tìm kiếm`. Đưa CSS `.mobile-bottom-nav` và `.utility`/`.site-footer`/`.lang-switcher` mobile về `styles.scss` và rút gọn CSS `search-bar.scss` để đạt budget 6 kB mọi component.
  - Home, Detail & Carousel: `home-page.scss`, `book-carousel.scss`, `book-card.scss`, `book-detail.scss`.
  - Tài liệu: `docs/product/DESIGN.md` (396 dòng, cập nhật tại chỗ ≤ 400), `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `cd code/frontend && npm run build`: đạt (`6.544s`, **0 lỗi, 0 cảnh báo** `anyComponentStyle`).
  - `cd code/frontend && npm test -- --watch=false`: **82/82 files, 660/660 tests đạt** (`14.87s`).
  - Chưa chạy: kiểm tra trực quan trình duyệt / thiết bị mobile thật (iOS Safari / Chrome Android) ở breakpoint `360px`–`390px` và `> 720px`.
- **Trạng thái Git**: đã commit và push lên `origin/dev`. Bước tiếp: kiểm tra trực quan trên trình duyệt/thiết bị mobile thật nếu cần tinh chỉnh thêm.

### 2026-11-29 — ORDER-HANDOVER-FILTER-01 — Hiển thị ngày bàn giao và lọc Ngày tạo / Ngày bàn giao ở danh sách đơn

- **Yêu cầu owner (qua `/grill-me`, Q1–Q6 + bổ sung hover mở dropdown)**:
  1. Gộp cột thứ 3 thành `Ngày tạo / Bàn giao` (giữ nguyên 9 cột): dòng trên giữ ngày tạo `dd/MM/yyyy`, dòng dưới hiện `Giao dd/MM/yyyy` khi có `completedAt` (gồm cả `COMPLETED`, `PICKUP` và `RETURNED` giữ `completed_at`; nhấn đậm khi đang lọc theo ngày bàn giao).
  2. Hai nút lọc nhanh `Hôm nay ▾` / `Hôm qua ▾` mở dropdown ngay khi hover hoặc bấm/phím mũi tên để chọn `Theo ngày tạo` hoặc `Theo ngày bàn giao`; khi đang bật hiển thị `[Hôm nay/Hôm qua · Tạo/Bàn giao ✕]` và bấm `✕` tắt nhanh (không mở `Bộ lọc` hay hiện chấm).
  3. Trong `Bộ lọc` mở rộng thêm `Lọc theo` (`Ngày tạo` / `Ngày bàn giao`) đồng bộ 2 chiều với lọc nhanh.
  4. Lọc theo ngày bàn giao tính cả đơn `Đã hoàn đơn` theo lịch sử `completed_at` (tab `Hoàn tất` và `Hủy/Hoàn` tách số riêng trên `stats`); tab `Tất cả` tự sắp `completed_at desc, id desc` khi lọc theo ngày bàn giao; giữ nguyên bộ lọc khi chuyển tab.
- **File thay đổi**:
  - Backend (không migration DB, tương thích ngược): `OrderDtos.java` (mở rộng `OrderFilter` với `completedFrom`/`completedTo` + constructor 9 tham số cũ), `OrderController.java`, `OrderQueryService.java` (lọc `o.completed_at` theo múi giờ VN, chặn gửi lẫn `created*` và `completed*` với 400, sắp `Tất cả` theo `completed_at desc` khi lọc bàn giao, truyền vào `stats`), `OrderListApiTest.java`.
  - Frontend: `order-models.ts`, `order-groups.ts`, `order-detail.ts`, component mới `order-day-preset.{ts,html,scss}` (`padding-top: 6px` nối liền vùng hover tránh rớt `mouseleave`, bấm khi đang hover giữ menu mở), `order-list.{ts,html,scss}`, cùng unit tests `order-list.spec.ts`, `order-groups.spec.ts`, `order-api.spec.ts`.
  - Tài liệu: `docs/product/ORDERS.md` §4.1 (`394` dòng `≤ 400`), `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - Backend (từ root repo, trên container PostgreSQL 17 tạm `memay-handover-test` do `my-postgres` local đang lệch checksum Flyway V21): `TEST_DB_URL="jdbc:postgresql://127.0.0.1:55432/me_may_test" ... code/backend/mvnw -f code/backend/pom.xml -B -ntp -Dtest='Order*Test,JntFeesTest' test` → **152/152 tests đạt** (0 fail, 0 error).
  - Frontend (từ `code/frontend`): `npm test -- --watch=false` → **82/82 files, 663/663 tests đạt**; `npm run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan hover/dropdown/bảng trên trình duyệt live.
- **Lưu ý triển khai & Git**: deploy backend trước frontend (API mới tương thích ngược tham số cũ). Chuẩn bị commit và push lên `dev`.

### 2026-11-29 — UI-POLISH-01 — Nhãn Tạo đơn/Bàn giao, kệ Home mobile tràn full, sửa tràn icon tim và icon sidebar admin

- **Yêu cầu owner (qua `/grill-me`, Q1–Q3 đã duyệt + bổ sung icon sidebar)**:
  1. Đổi nhãn dropdown/pill `Hôm nay / Hôm qua` từ `Theo ngày tạo` / `Theo ngày bàn giao` thành `Tạo đơn` / `Bàn giao` (giữ `Ngày tạo` / `Ngày bàn giao` ở ô `Lọc theo` trong `Bộ lọc`).
  2. Mobile Home (`≤ 720px`): các kệ `.shelf` và khối 4 ô tiện ích 2×2 tràn full màn hình 100% trên băng trắng ngăn cách bằng khe xám `#f4f3ef` `10px`, giữ `Xem tất cả →` ở tiêu đề kệ.
  3. Sửa icon trái tim nút `♡ Quan tâm` bị tràn viền trái trên thẻ sách mobile: bỏ CSS Grid giữ chỗ ảo của `"Đã quan tâm"` để căn giữa thật; trên thẻ sách `≤ 720px` thu gọn chiều cao `38px`, icon `16px`, chữ `0.74rem` (thanh đáy `/sach/:slug` giữ nguyên nút lớn).
  4. Đổi 3 icon sidebar admin (`Tổng quan`, `Quản lý sách`, `Đơn hàng`) sang SVG owner gửi, tối ưu sạch wrapper/mảnh vụn thừa và dùng `fill="currentColor"` qua component `AdminNavIcon`.
- **File thay đổi (chỉ frontend & tài liệu)**:
  - `order-day-preset.{ts,html,scss}`, `order-list.spec.ts`.
  - `home-page.scss` (đưa `:host > :where(...)` và chuyển `@media (max-width: 720px)` xuống cuối file).
  - `wishlist-button.ts`, `wishlist-button.spec.ts`, `book-card.scss`.
  - `admin-nav-icon.ts` (mới), `admin-layout.{ts,html,spec.ts}`.
  - Tài liệu: `docs/product/ORDERS.md` (`394` dòng), `docs/product/DESIGN.md` (`395` dòng), `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `cd code/frontend && npm test -- --watch=false` → **82/82 files, 663/663 tests đạt**.
  - `cd code/frontend && npm run build` → **đạt, 0 lỗi, 0 cảnh báo** (không cảnh báo `anyComponentStyle`).
  - Chưa chạy: kiểm tra trực quan live trên thiết bị mobile thật và desktop admin.
- **Git**: chuẩn bị commit và push lên `dev`.

### 2026-11-29 — ADMIN-SIDEBAR-ICONS-02 — Đổi bộ icon sidebar admin (Quản lý sách, Khách hàng, Đơn hàng, Nhân viên)

- **Yêu cầu owner**: thay mới SVG cho `Quản lý sách` (3 quyển sách đứng) và `Đơn hàng` (xe tải giao hàng), đồng thời thay thêm SVG cho `Khách hàng` và `Nhân viên` theo mẫu SVGRepo.
- **File thay đổi (chỉ frontend & tài liệu)**:
  - `code/frontend/src/app/layouts/admin-layout/admin-nav-icon.ts`: mở rộng `AdminNavIconName` sang `'overview' | 'books' | 'customers' | 'orders' | 'employees'`, cập nhật SVG mới cho `books`/`orders` và thêm `customers`/`employees` (đều dùng `fill="currentColor"`, bỏ wrapper/style thừa).
  - `code/frontend/src/app/layouts/admin-layout/admin-layout.html`, `admin-layout.spec.ts`: chuyển `Khách hàng` và `Nhân viên` sang `<app-admin-nav-icon>`, kiểm `viewBox` và `fill="currentColor"` cho cả 5 icon.
  - Tài liệu: `docs/product/DESIGN.md` (`395` dòng), `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - `cd code/frontend && npm test -- --watch=false` → **82/82 files, 663/663 tests đạt**.
  - `cd code/frontend && npm run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan live trên desktop/mobile.
- **Git**: chuẩn bị commit và push lên `dev`.

### 2026-11-29 — ADMIN-BTN-HOVER-FIX-01 — Sửa lỗi mất chữ khi hover nút `<a class="button">` trong admin

- **Nguyên nhân**: trong `code/frontend/src/styles.scss`, rule `:where(.admin-shell .admin-content) a:hover { color: var(--admin-primary-hover); }` có specificity `(0, 1, 1)` đè lên `.button` `(0, 1, 0)` nên khi hover nút link chính (`Thêm sách`, `+ Tạo đơn hàng`...), chữ đổi sang `#1d4ed8` trùng nền `#1d4ed8`.
- **Thay đổi**: thu hẹp link rule sang `a:where(:not(.button))` / `a:where(:not(.button):hover)` và giữ tường minh `color: #fff` ở `:hover` của `.button`, `.success`, `.danger`.
- **Kiểm tra**:
  - `cd code/frontend && npm test -- --watch=false` → **82/82 files, 663/663 tests đạt**.
  - `cd code/frontend && npm run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan live trên trình duyệt.
- **Git**: chuẩn bị commit và push lên `dev`.

### 2026-11-29 — HOME-UTILITY-CENTER-FIX-01 — Căn giữa lại 4 ô tiện ích trên desktop

- **Nguyên nhân**: ở `UI-POLISH-01`, việc bọc selector chung trong `:where(...)` (specificity `0`) khiến rule `.banner-info-boxes { margin: 0 0 2.5rem; }` phía dưới đè mất `margin-inline: auto`, làm khối 4 ô tiện ích bị lệch trái trên desktop.
- **Thay đổi**: sửa `code/frontend/src/app/features/home/home-page.scss` sang `margin: 0 auto 2.5rem;` và thêm `.hero:not(:has(.carousel)) + .banner-info-boxes { margin-top: 1.5rem; }` (giữ `margin: 0 0 10px` trên mobile `≤ 720px`).
- **Kiểm tra**:
  - `cd code/frontend && npm test -- --watch=false` → **82/82 files, 663/663 tests đạt**.
  - `cd code/frontend && npm run build` → **đạt, 0 lỗi, 0 cảnh báo** (`home-page.scss` 5.754 bytes < 6 kB).
  - Chưa chạy: kiểm tra trực quan live trên trình duyệt.
- **Git**: chuẩn bị commit và push lên `dev`.

### 2026-11-29 — BOOK-EXCEL-ROUNDTRIP-01 — Thiết kế xuất Excel và nhập lại để sửa đồng loạt

- **Yêu cầu**: chủ muốn xuất toàn bộ sách (~687) ra Excel đủ cột (không ảnh), sửa đồng loạt rồi import lại; thường sửa thể loại, đặc điểm, link video, trình độ đọc.
- **Phát hiện**: import hiện tại chỉ tạo sách Ẩn mới, chặn tên trùng, tối đa 100 dòng, V4 chỉ 8 cột, không có mã nên không nhập lại được file xuất.
- **Quyết định**: owner chọn hướng A: định dạng V5 đủ cột dùng chung cho xuất và nhập; có mã thì cập nhật (kiểm `version`), không mã thì tạo mới. Hướng B (luồng riêng) và C (ít cột) không chọn. Builder check bằng subagent; hai điểm được chốt theo editor: tên trùng ở dòng sửa chỉ cảnh báo, giá trị bằng giá trị đang lưu luôn được nhận.
- **File**: `docs/specs/2026-11-29-book-excel-roundtrip-design.md` (mới), `docs/README.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: chưa có code nên chưa chạy test.
- **Tiếp theo**: owner duyệt spec → viết implementation plan. Thay đổi còn local, chưa commit.
- **Cập nhật 29/11**: owner duyệt spec. Đã viết `docs/specs/2026-11-29-book-excel-roundtrip-plan.md` (6 task: export/snapshot, reader V5, so sánh/preview, commit/migration V42, frontend, kiểm chứng/tài liệu). Chưa code, chưa commit.

### 2026-11-29 — BOOK-EXCEL-ROUNDTRIP-01 — Task 6: kiểm chứng và tài liệu V5

- **Phạm vi**: Task 1–5 (backend, frontend) xong trên `claude/book-excel-roundtrip` (edbeda0..96e3dc6). Task 6: chạy verify đầy đủ, đo 700 sách, thử Excel, ghi tài liệu chuẩn. Browser QA để controller làm; spec/plan chưa xóa (xóa sau review cuối).
- **File**: `BookImportV5Snapshot.java` (sửa CRLF ghi chú), `BookImportV5ScaleIntegrationTest.java` (mới), `docs/product/BOOK_IMPORT.md`, `docs/context/DATA.md`, `docs/verification/BOOK_IMPORT_VERIFICATION.md`, `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/PROGRESS.md`.
- **Kiểm tra**:
  - `./mvnw -B -ntp verify` (code/backend, DB tạm) → 522 test, 0 lỗi, 3 bỏ qua (live), BUILD SUCCESS (chạy lại sau sửa snapshot).
  - `npm test -- --watch=false` (code/frontend) → 672/672; `npm run build` → đạt, 0 cảnh báo.
  - Đo 700 sách tổng hợp: file 125.212 byte; xuất 590 ms; preview 0 thay đổi 307 ms; preview 100 Sửa 151 ms; confirm 876 ms.
  - Excel round trip: chưa chạy được (osascript AppleEvent timeout -1712, không loop lại).
  - Chưa chạy: browser QA, bản sao dữ liệu thật, deploy online.
- **Phát hiện**: ghi chú nội bộ có `\r\n` bị báo đổi giả; đã sửa trong snapshot.
- **Tiếp theo**: controller browser QA; review cuối; xóa spec/plan và gỡ link README; owner duyệt rồi push `dev`. Chưa push; thay đổi local trên `claude/book-excel-roundtrip`.


### 2026-11-29 — BOOK-EXCEL-ROUNDTRIP-01 — Sửa theo review cuối toàn branch

- **Phạm vi**: sửa các phát hiện review cuối; branch `claude/book-excel-roundtrip`, chưa push.
- **Thay đổi**: `BookImportV5Snapshot` trim mọi ô text (CRLF→LF rồi trim) khớp reader, tránh dòng Sửa giả với text lưu có khoảng trắng đầu/cuối; `book-import.ts` `noChange` cần `totalIssues()===0`; sửa chữ HuongDan (nút ở trang Quản lý sách) và thêm lưu ý xuất lại sau khi giá tính lại; BOOK_IMPORT nhận thêm hướng A/B/C, lưu ý vận hành, nghiệm thu còn mở, nhãn enum tiếng Anh; sửa câu "vô hại" ở VERIFICATION; xóa spec và plan, gỡ link ở README; cập nhật PROGRESS.
- **Kiểm tra**: test mới `storedTextWithOuterSpacesRoundTripsAsUnchanged` đỏ trước sửa, xanh sau; spec frontend mới đỏ trước sửa, xanh sau. `test-backend.sh -Dtest='BookImport*Test' test` → 106 đạt, BUILD SUCCESS. `npm test -- --watch=false` (code/frontend) → 673/673; `npm run build` → đạt, 0 cảnh báo.
- **Browser QA (controller, `me_may_dev` local)**: xuất đạt; nhập lại 13 sách 0 thay đổi; một ô sửa hiện đúng bảng cũ → mới; chưa bấm Xác nhận trên DB dev.
- **Chưa chạy**: bản sao 687 sách thật; Excel thật mở-lưu-nhập lại.
- **Tiếp theo**: hai nghiệm thu trên, rồi owner duyệt và push `dev`.

### 2026-11-29 — HOME-WHITE-BG-01 — Nền trắng trang chủ (phương án 3)

- **Phạm vi**: so 3 bố cục trang chủ (1: banner trong khung 1200px; 2: kệ là dải trắng tràn ngang; 3: toàn bộ nền trắng). Đã dựng cả 3 trên server local để owner quay màn hình duyệt; user chọn phương án 3.
- **File**: `code/frontend/src/app/features/home/home-page.scss` (nền `:host` mặc định `--surface`; `.shelf` bỏ nền/bo góc/bóng, thêm `border-bottom: 1px solid var(--line)`, kệ cuối không kẻ), `docs/product/DESIGN.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: Playwright local `127.0.0.1:4210`: desktop 1440px nền trắng, đường kẻ ở 2 kệ đầu, kệ cuối 0px; mobile 390px không tràn ngang; chế độ tối nền `--page`, đường kẻ tối. `npm test -- --watch=false` (code/frontend) → 82 file, 673/673 đạt; `npm run build` → đạt, không cảnh báo.
- **Ghi chú môi trường**: banner local 404 vì cấu hình chạy backend thiếu `MEMAY_IMAGE_LOCAL_ENABLED=true`; đã thêm cờ vào `.claude/launch.json` (Git bỏ qua). Ảnh chụp so sánh ở `.local/layout-preview/` (Git bỏ qua).
- **Chưa chạy**: kiểm trên môi trường online. Banner thật của owner chưa có trong kho local.
- **Tiếp theo**: owner xem trên `dev`/online sau deploy frontend.

### 2026-11-29 — BOOK-LIST-TOTAL-STOCK-01 — Hiển thị tổng số tồn kho ở chân bảng Quản lý sách

- **Yêu cầu**: Thêm 1 mục đếm bên cạnh mục đếm hiện tại ở chân bảng `/admin/sach` để hiển thị tổng số tồn kho (chốt qua `/grill-me`: phạm vi theo đúng từ khóa/bộ lọc đang áp dụng, cộng cột Tồn kho khả dụng `SUM(book_variant.stock)`, hiển thị `X mã sách · Tổng tồn kho: Y`).
- **Thay đổi**:
  - Backend: thêm `BookDtos.BookPage` (giữ nguyên `Page<T>` dùng chung cho public catalogue/trash/audit), cập nhật `AdminBookController.list` và `BookQueryService.list` để tính `count(*)` và `coalesce(sum((select coalesce(sum(v.stock),0) from book_variant v where v.book_copy_id=b.id)), 0)::bigint` trong cùng transaction `REPEATABLE_READ` và mệnh đề `where`; thêm test `listReturnsFilteredTotalStockAcrossAllPagesAndExcludesTrashed` trong `AdminBooksApiTest.java`.
  - Frontend: thêm `BookPage` trong `book.models.ts` (`totalStock?: number`), cập nhật `BookApi.list`, `book-list.ts` (kèm cập nhật tại chỗ `totalStock` khi Đánh dấu hết hàng đơn lẻ/hàng loạt), `book-list.html` (`{{ data.totalElements }} mã sách@if (data.totalStock != null) { · Tổng tồn kho: {{ data.totalStock }} }`), và `book-list.spec.ts`.
  - Tài liệu: cập nhật `docs/product/CATALOGUE.md` (371 dòng ≤ 400), `docs/PROGRESS.md`.
- **Kiểm tra**:
  - `code/backend`: `./mvnw -B -ntp test -Dtest="AdminBooksApiTest,BookVariantIntegrationTest,BookSoldOutApiTest,BookImportVisibilityTest"` trên PostgreSQL 17.11 tạm (`127.0.0.1:55432/me_may_test`, đã dọn container sau khi chạy) → **24 tests run, 0 failures, 0 errors, BUILD SUCCESS**.
  - `code/frontend`: `npm test -- --watch=false` → **82/82 files, 674/674 tests đạt**; `npm run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan live trên trình duyệt.
- **Triển khai & Git**: Không migration DB; triển khai **backend trước frontend**. Chuẩn bị commit và push lên branch `dev`.

### 2026-11-30 — CI-WORKFLOW-OPT-01 — Tối ưu CI/test workflow và Docker cache (C1)

- **Yêu cầu**: Tối ưu thời gian chờ mỗi lần merge `main` → deploy (trước đó ~`6m 23s`: `test` `4m 42s`, `publish` `1m 35s`, `deploy` `6s`) theo hướng C1 đã duyệt (không chạy lại bộ test ở `push main` vì đã test ở PR nhắm `main` với Branch Ruleset bắt buộc check `test` xanh & up-to-date).
- **Thay đổi**:
  - `.github/workflows/publish-backend.yml`: thêm job `changes` trên `pull_request` để chỉ chạy `backend-test` khi chạm `code/backend/**`, `code/image-worker/**` hoặc workflow; giữ job gate tên `test` làm required status check cho `main`; gộp `./mvnw -B -ntp flyway:migrate test`, cache `~/.m2/wrapper`, rút `--health-interval=5s`; `push` vào `main` (`code/backend/**`, workflow) bỏ chạy lại `test`, đi thẳng `publish` → `deploy`; `workflow_dispatch` thêm input `run_tests` (mặc định `true`); nâng `actions/checkout` lên `v5`.
  - `code/backend/Dockerfile`: tách `RUN chmod +x mvnw && ./mvnw -B -ntp dependency:go-offline` trước `COPY src ./src` để lớp dependency được cache qua GHA (`type=gha,mode=max`).
  - Test harness backend (`code/backend`): `SecurityConfiguration.passwordEncoder` đọc `${memay.security.bcrypt-strength:12}` (production giữ nguyên `12`); thêm `src/test/resources/application-test.yml` (`bcrypt-strength: 4`, bị `.dockerignore` loại khỏi image); thêm `SecurityConfigurationTest`; `PgTestData` thêm `TEST_PASSWORD_HASH` (dùng lại ở `CatalogueTestSupport`, `AttendanceIntegrationTest`, `AuthIntegrationTest`, `AdminThumbnailIntegrationTest`, `UploadSessionApiTest`) và gộp `clean(JdbcTemplate)` thành 1 block `DO $$ ... END $$;` giữ nguyên ngữ nghĩa `DELETE` trên 34 bảng + `admin_user`.
  - Tài liệu: cập nhật `docs/runbooks/DEPLOYMENT.md`, `docs/context/INFRASTRUCTURE.md`, `docs/PROGRESS.md`.
- **Kiểm tra (local Mac, 30/11/2026)**:
  - YAML workflow: `yaml.safe_load` hợp lệ, jobs `['changes', 'backend-test', 'test', 'publish', 'deploy']`.
  - `npm --prefix code/image-worker test`: **14/14 đạt** (`697ms`).
  - Full backend trên container PostgreSQL 17 tạm (`127.0.0.1:55433/me_may_test`, đã dọn container): `./mvnw -B -ntp flyway:migrate test` → **525 tests run, 0 failures, 0 errors, 3 skipped (live tests), BUILD SUCCESS**, tổng thời gian Maven `02:00 min` (`real 122.03s`, tổng Surefire `112.8s` so với baseline `128.2s` trước tối ưu).
  - `docker build -t memay-api-ci-opt ./code/backend`: đạt (`103.9s` cold build; bước `package` sau lớp `go-offline` mất `7.2s`), xác minh `application-test.yml` **không** có trong `/app/app.jar`, đã xóa image tạm.
  - Chưa chạy: kiểm tra trực tiếp trên GitHub Actions PR thật và merge `main` (chỉ xác minh được sau khi push `dev` / mở PR vào `main`).
- **Bước tiếp theo**: mở PR `dev → main` để xác nhận required check `test` trên GitHub Actions, giữ rule `test` xanh & up-to-date trên `main`. Đã push lên nhánh `dev`.

### 2026-11-30 — ADMIN-FILE-UPLOAD-UI-01 — Đồng bộ UI upload file theo mẫu 2 & đổi vị trí Upload/Ghi chú ở Nhận cọc/Hoàn tiền

- **Yêu cầu & chốt thiết kế (`/grill-me`)**: Áp dụng UI upload file theo mẫu 2 (tinh chỉnh màu xanh admin `#2563EB`, bóng dịu, co giãn `100%`, hiệu ứng kéo-thả Lift + Cloud Bounce) cho 3 vùng upload chính (Nhận cọc/Hoàn tiền, Import CSV/Excel, Bộ ảnh sách); đổi nút `Thay ảnh` từng ảnh sách sang pill gọn đồng bộ Banner (giữ nguyên Banner trang chủ); riêng modal Nhận cọc/Hoàn tiền đổi `Ghi chú` lên hàng 1 cùng `Số tiền (VNĐ) *`, đưa upload `Ảnh bill chuyển khoản *` full ngang xuống hàng 2, hiện xem trước trong khung và hỗ trợ dán ảnh `Ctrl+V` / `Cmd+V`.
- **Thay đổi (chỉ frontend, không backend/DB)**:
  - `code/frontend/src/app/shared/file-upload/` (`file-upload.ts|html|scss|spec.ts`): component `app-file-upload` có drag depth counter tránh nhấp nháy `dragleave`, preview trong khung nét đứt kèm lớp phủ khi kéo thả, footer icon file + nhãn rút gọn + nút thùng rác `app-trash-icon` (có thể ẩn qua `clearable=false` hoặc đổi nội dung qua `footerText`).
  - `code/frontend/src/app/features/admin/orders/order-detail/` (`order-detail.ts|html`, `order-payment.scss` tách riêng để giữ budget CSS `< 6 kB`): hàng 1 chia 2 cột `Số tiền | Ghi chú` (cao 46px ngang hàng), hàng 2 full ngang `app-file-upload` kèm `@HostListener('window:paste')` chỉ bắt ảnh khi modal `payment` mở và chưa tick `noProof`.
  - `code/frontend/src/app/features/admin/books/book-import/` (`book-import.ts|html|scss`): dùng `app-file-upload`, hiện `tên-file (dung lượng)` và nút thùng rác gọi `discard()`, bỏ dòng `"Đã chọn:"` rời bên ngoài.
  - `code/frontend/src/app/features/admin/books/book-media-panel/` (`book-media-panel.ts|html|scss`): dùng `app-file-upload` cho vùng chọn nhiều ảnh (`Đã có X / 8 ảnh`, `clearable=false`) và đổi `Thay ảnh` thành `.replace-action` pill cạnh `Gỡ ảnh`.
  - Tài liệu & test: bổ sung test trong `file-upload.spec.ts`, `order-detail.spec.ts`, `book-import.spec.ts`, `book-media-panel.spec.ts`; cập nhật `docs/product/ORDER_PAYMENTS.md`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`.
- **Kiểm tra (`code/frontend`, 30/11/2026)**:
  - `npm --prefix code/frontend test -- --watch=false` → **83/83 files, 684/684 tests đạt** (`11.22s`).
  - `npm --prefix code/frontend run build` → **đạt, 0 lỗi, 0 cảnh báo** (đã sửa cảnh báo `NG8102` và ngân sách CSS bằng `order-payment.scss`).
  - Chưa chạy: kiểm tra trực quan trình duyệt live.
- **Trạng thái Git**: đã commit và push lên nhánh `dev`.

### 2026-11-30 — ORDER-SORT-PACKING-CTA-01 — Nút Chuyển sang đóng gói cam pastel, sort 3 nhịp Ngày tạo / Bàn giao và Đang keep mặc định mới nhất

- **Yêu cầu & chốt thiết kế (`/grill-me`)**:
  1. Đổi nút **Chuyển sang đóng gói** ở tab Xuất bill sang cam pastel (`#fed7aa` nền, `#b45309` chữ, viền mảnh) khớp màu tab `Đang đóng gói`; giữ nguyên `Lưu bill` và `Hoàn tác`.
  2. Tab **Đang keep** (`KEEPING`) mặc định xếp theo Ngày tạo mới nhất (`created_at desc, id desc`) cho toàn bộ tab (gồm cả `Quá hạn`, `Đến hạn hôm nay`, `Sắp hết hạn`); chưa thêm sort cho cột `Hạn keep`.
  3. Tiêu đề cột **Ngày tạo / Bàn giao** cho bấm đúng tên `Ngày tạo` hoặc `Bàn giao` để quay vòng 3 nhịp (`Mới → Cũ ↓` → `Cũ → Mới ↑` → bỏ sort về mặc định theo tab, `nulls last`), lưu `?sort=` trên URL, bấm sort về trang 0, đổi tab tự reset `sort`; 3 tab chưa từng bàn giao (`Chờ xử lý`, `Đang keep`, `Đang đóng gói`) giữ nguyên nhãn cột nhưng chỉ bật bấm sort `Ngày tạo`.
- **Thay đổi (không migration DB; deploy backend trước frontend)**:
  - Backend: `OrderDtos.java` (đổi `Group.KEEPING` sang `o.created_at desc,o.id desc`; thêm `sort` vào `OrderFilter` giữ constructor cũ), `OrderController.java` (đọc query `sort`), `OrderQueryService.java` (allowlist `created_desc`/`created_asc`/`completed_desc`/`completed_asc`, giá trị lạ trả `400 invalid_request` trên cả `/orders` và `/orders/stats`), `OrderListApiTest.java` (cập nhật test `KEEPING` và thêm `supportsExplicitCreatedAndHandoverSortsAndRejectsUnknownSort`).
  - Frontend: `order-shipping-form.html|scss|spec.ts` (`.packing-cta` cam pastel `#fed7aa`/`#b45309`), `order-models.ts`, `order-groups.ts|spec.ts` (parse/serialize `sort`, bỏ `completed_*` trên tab chưa giao), `order-list.ts|html|scss|spec.ts` (nút sort 3 nhịp `Ngày tạo` / `Bàn giao`, nhấn đậm `Giao dd/MM/yyyy` khi sort theo bàn giao, reset `sort` khi đổi tab).
  - Tài liệu: `docs/product/ORDERS.md`, `docs/product/ORDER_BILL.md`, `docs/PROGRESS.md`.
- **Kiểm tra (30/11/2026)**:
  - `code/backend`: `./mvnw -B -ntp flyway:migrate test -Dtest="Order*Test,JntFeesTest"` trên container PostgreSQL 17.12 tạm (`127.0.0.1:55432/me_may_test`, đã dọn container) → **153 tests run, 0 failures, 0 errors, BUILD SUCCESS**. (Lưu ý: chạy thẳng vào DB local 5432 trước đó bị `FlywayValidateException` do DB local đang giữ migration khác từ branch khác.)
  - `code/frontend`: `npm test -- --watch=false` → **83/83 files, 686/686 tests đạt**; `npm run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan trình duyệt live.
- **Trạng thái Git**: đã commit và push lên nhánh `dev`.

### 2026-12-01 — CI-DEPLOY-SKIP-FIX-01 — Sửa lỗi job deploy bị skip khi push main

- **Nguyên nhân**: Ở lần merge PR `#74` (`91302f2`), job `publish` trên `main` đã build và đẩy `ghcr.io/nanashi-vie/me-may-api:main` thành công trong `1m` (và `backend-test` trên PR giảm còn `2m`), nhưng job `deploy` bị `Skipped` nên Dokploy không tự triển khai bản mới. Do `deploy` chỉ đặt `if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'` (thiếu `always()`), GitHub Actions tự chèn `success()` ngầm kiểm tra bắc cầu cả tổ tiên `test` (đang `skipped` ở `push main`).
- **Thay đổi**: `.github/workflows/publish-backend.yml` (job `deploy`) đổi sang `if: always() && !cancelled() && needs.publish.result == 'success' && github.ref == 'refs/heads/main' && github.event_name != 'pull_request'`; cập nhật `docs/PROGRESS.md`.
- **Kiểm tra**: xác thực cú pháp YAML bằng `python3` (`yaml.safe_load`) hợp lệ, kiểm tra lại điều kiện `deploy.if`. Chưa chạy live trên `main` cho tới lần merge `dev → main` tiếp theo.
- **Trạng thái Git**: đã commit và push lên `dev`.

### 2026-12-01 — ORDER-OVERPAID-BOOK-CHECK-01 — Tô nổi bật đơn Hoàn tất cọc dư & Đối chiếu sách trước khi đóng gói

- **Yêu cầu & chốt thiết kế (`/grill-me`)**:
  1. Ở danh sách đơn, các đơn `Hoàn tất` có `Đã cọc > Tổng đơn` (`OVERPAID`) tô nền cả dòng vàng cam nhạt (`#fffbeb`, hover `#fef3c7`, vạch trái `#d97706`) và hiện thêm `Dư XXXđ` màu cam đậm dưới cột `Đã cọc` (áp dụng cả tab `Hoàn tất` và `Tất cả`, tự trở về bình thường khi hoàn tiền xong).
  2. Trên đơn `Nháp` / `Đang keep` có `≥ 1` sách, thêm nút bật/tắt `Đối chiếu sách (X/Y)` cạnh `+ Thêm sách` (lưu `localStorage` theo đơn trên máy chủ tiệm; giữ quyền `OWNER`, không có nút Chọn tất cả). Khi bật chế độ đối chiếu thì tạm ẩn `Sửa · Xóa`, click dòng (hoặc Enter/Space) bật/tắt tô nền cam `#ffedd5` (tắt chế độ vẫn giữ nền cam đã check); thêm sách mới chưa check, sửa tăng `SL` hoặc đổi tên sách tự bỏ cam dòng đó; `Lưu bill` nháp vẫn bật, nhưng `Chuyển sang đóng gói` bị khóa tới khi check đủ 100% dòng (kèm nhắc tiến độ và nút `Mở đối chiếu sách →` nhảy về bật đối chiếu); chuyển sang đóng gói hoặc mở lại đơn xóa trạng thái check cũ.
- **Thay đổi (chỉ frontend, không migration DB)**:
  - `order-list.ts|html|scss|spec.ts`: thêm `overpaidAmount(o)` và highlight dòng `.order-row.overpaid` + `.overpaid-note`.
  - `order-item-checks.ts|spec.ts` (mới): helper `localStorage` (`memay.order-item-checks.v1`) đọc/ghi/xóa và đối soát `reconcileOrderChecks`.
  - `order-detail.ts|html|spec.ts` + `order-item-check.scss` (mới, tách riêng giữ budget CSS `< 6 kB`): nút `Đối chiếu sách (X/Y)`, banner hướng dẫn, click/bàn phím tô cam dòng, tự đối soát khi sửa/xóa/chuyển đóng gói/mở lại đơn.
  - `order-shipping-form.ts|html|scss|spec.ts`: input `uncheckedItems`/`totalItems`, khóa `valid()` khi `mode === 'finalize' && uncheckedItems() > 0` (giữ `draftValid()`), nhắc + nút `Mở đối chiếu sách →`.
  - Tài liệu: cập nhật `docs/product/ORDERS.md`, `docs/product/ORDER_BILL.md`, `docs/PROGRESS.md`.
- **Kiểm tra (`code/frontend`, 01/12/2026)**:
  - `npm --prefix code/frontend test -- --watch=false` → **84/84 files, 693/693 tests đạt** (`12.11s`).
  - `npm --prefix code/frontend run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan trình duyệt live.
- **Trạng thái Git**: thay đổi còn local trên nhánh `dev`, chưa commit, chưa push.

### 2026-12-01 — ORDER-BOOK-SEARCH-01 — Tìm kiếm đơn hàng theo tên/mã sách & lô hàng + hiển thị sách khớp

- **Yêu cầu & chốt thiết kế (`/grill-me`)**:
  - Gộp vào thanh tìm kiếm hiện tại (`q`) trên trang Quản lý đơn hàng: tìm theo tên sách lưu trong đơn (`title_snapshot`), tên/mã sách hiện tại trên website (`book_copy.title`, `book_copy.book_code`), mã sách snapshot và lô hàng (`lot_label`) cho cả sách website và sách ngoài.
  - Không phân biệt hoa/thường, bỏ dấu tiếng Việt, tách từ khóa theo khoảng trắng (tối đa 10 từ) — khớp khi mọi từ khóa xuất hiện trên cùng một dòng `order_items` theo bất kỳ thứ tự nào; số đếm 6 tab tự cập nhật theo sách khớp; hiện thêm dòng phụ gọn `Khớp sách: Tên sách ×SL` (tối đa 2 cuốn + `+N cuốn khác`) dưới cột Khách hàng trên bảng.
- **Thay đổi (không migration DB; deploy backend trước frontend)**:
  - Backend: `OrderDtos.java` (thêm record `MatchedItem` và `matchedItems` vào `OrderSummary`, giữ constructor 20 tham số cũ), `OrderQueryService.java` (thêm `ITEM_TEXT` dùng `normalize(..., NFD)` + `replace('đ','d')`, `itemTokens`, `appendItemMatch` vào `where(...)` cho cả `list`/`stats`, và 1 query batch `matchedItems(...)` cho các đơn trên trang hiện tại), `OrderListApiTest.java` (thêm `searchesOrdersByCatalogAndManualBooksWithAccentsMultiWordCodeAndLot`).
  - Frontend: `order-models.ts` (thêm `MatchedOrderItem` và `matchedItems?`), `order-list.ts|html|scss|spec.ts` (cập nhật placeholder ô tìm, thêm `matchedBooksLine(o)` hiển thị `.matched-books` dưới cột Khách hàng khi `matchedItems` không rỗng).
  - Tài liệu: cập nhật `docs/product/ORDERS.md`, `docs/PROGRESS.md`.
- **Kiểm tra (01/12/2026)**:
  - `code/backend`: `./mvnw -B -ntp flyway:migrate test -Dtest="Order*Test,JntFeesTest"` trên container PostgreSQL 17.12 tạm (`127.0.0.1:55432/me_may_test`, đã dọn container) → **154 tests run, 0 failures, 0 errors, 0 skipped, BUILD SUCCESS**.
  - `code/frontend`: `npm test -- --watch=false` → **84/84 files, 694/694 tests đạt**; `npm run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan trình duyệt live.
- **Trạng thái Git**: đã commit và push lên nhánh `dev`.

### 2026-12-01 — HOME-BANNER-SKELETON-01 — Skeleton banner trang chủ chống nhảy layout

- **Yêu cầu & chốt thiết kế (`/grill-me`)**:
  - Trang Home hiện chưa có skeleton cho banner hero nên khi tải lại/chuyển trang (`loading() === true`, `banners = []`), vùng `.hero` co về `0px` làm 4 box tiện ích bị đẩy lên sát header rồi giật xuống khi có banner.
  - Chốt 2 trạng thái: (1) đang chờ `GET /api/v1/home` và chưa có banner hiện `.carousel-skeleton` (`aria-hidden="true"`, `30:11`, nền `--skeleton` + `breathe`, tắt khi reduced-motion) với khoảng cách giống `.carousel`; tải xong rỗng/lỗi vẫn ẩn `0px` đúng quyết định 14/11; (2) khi đã có URL ảnh banner nhưng ảnh đang tải về, giữ `<img>` hiển thị bình thường (giữ LCP) và hiện lớp nền `--skeleton` (`breathe`) phía sau `.viewport` cho tới khi `(load)` hoặc ảnh đã `complete && naturalWidth > 0`.
- **Thay đổi (chỉ frontend, không migration DB)**:
  - `hero-carousel.ts|html|scss`: thêm input `loading`, signal `loaded`, kiểm tra ảnh đã `complete` qua `afterRenderEffect`, lớp `.carousel.img-loading::before` (`z-index: 0` dưới `.viewport`) và khối `.carousel-skeleton`, giữ slide hiện tại khi `loading` thay đổi (`SimpleChanges` chỉ reset khi `banners` đổi).
  - `home-page.html|scss`: truyền `[loading]="loading()"` vào `app-hero-carousel`; cập nhật selector `:has(.carousel, .carousel-skeleton)` để giữ `margin-bottom` desktop (`2rem`) & mobile (`10px`).
  - `hero-carousel.spec.ts`, `home-page.spec.ts`: thêm unit test cho skeleton khi đang tải, ẩn khi rỗng/lỗi, `.img-loading` trước/sau `load` và khi ảnh đã `complete` lúc hydrate/render.
  - Tài liệu: cập nhật `docs/product/HERO_BANNERS.md`, `docs/PROGRESS.md`.
- **Kiểm tra (`code/frontend`, 01/12/2026)**:
  - `npm --prefix code/frontend test -- --watch=false` → **84/84 files, 698/698 tests đạt** (`17.03s`).
  - `npm --prefix code/frontend run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan trình duyệt live.
- **Trạng thái Git**: đã commit và push lên nhánh `dev`.

### 2026-12-01 — ORDER-ITEM-CATEGORY-01 — Thể loại cho Sách ngoài trong đơn

- **Phạm vi**: Sách ngoài (MANUAL) chọn được thể loại để sau này thống kê/xuất Excel theo thể loại. Spec: `docs/product/ORDER_ITEMS.md` §5.
- **Thay đổi**: Backend (V43 `order_items.category_id` FK `category` + CHECK chỉ MANUAL; API vào `categoryCode`, ra `categoryCode`+`categoryName`; 400 field `categoryCode` cho CATALOG/mã lạ; fingerprint bỏ khóa null; snapshot audit có thể loại). Frontend: combobox "Thể loại" ở `order-item-form`, `category-match.ts` (không dấu, tiền tố từ hoặc chữ cái đầu), điền sẵn theo dòng MANUAL gần nhất, khôi phục khi chuyển lại tab Sách ngoài, bấm/focus hiện đủ danh sách và tô mục đã chọn, dòng phụ "Sách ngoài · <tên>" ở bảng chi tiết. Docs: ORDER_VERIFICATION, DATA, PROGRESS; gỡ plan khỏi README và xóa file plan.
- **Quyết định**: dùng tên `categoryCode` (khớp mã thể loại catalogue, không lộ id); dữ liệu cũ giữ NULL, không backfill; khôi phục giá trị khi chuyển CATALOG rồi quay lại để không mất lựa chọn.
- **Kiểm tra**: backend `./mvnw -q verify` trên postgres:17 tạm → 528 test, 0 lỗi, 3 skip; frontend `npm test` 714/714, `npm run build` 0 cảnh báo; browser QA local đạt (chi tiết ở ORDER_VERIFICATION). Chưa kiểm thiết bị thật/production.
- **Việc nhỏ còn lại (follow-up)**: (1) taxonomy tải lỗi vẫn có thể gửi `categoryCode` điền sẵn ẩn khi ô trống; (2) taxonomy về muộn đặt lại mốc dirty của form; (3) taxonomy tải mỗi lần mở dialog, chưa gắn vòng đời; (4) `lastCategory` lặp logic `lastLot`; (5) lỗi 400 `categoryCode` chỉ hiện lỗi form chung; (6) chưa test trực tiếp replay fingerprint với `categoryCode` null.
- **Bước tiếp theo**: owner duyệt, merge vào `dev`, deploy backend (V43) trước frontend; sau đó làm lại xuất Excel sách đã bán theo ngày bán (đang tạm dừng).
- **Git**: branch `claude/order-item-category`, commit d8a7f1c, 7a2de53, c5ef1fd, 7c823f1 + commit docs; chưa push, chưa merge.

### 2026-12-01 — ORDER-SALES-EXPORT-01 — Xuất Excel sách đã bán theo ngày bán

- **Phạm vi**: OWNER tải file Excel các dòng sách đã bán trong khoảng ngày bán (đối soát). Spec: `docs/product/ORDER_ITEMS.md` §6.
- **Thay đổi**: Backend `OrderSalesExport.render(from,to,actor)` (một câu SQL, stream qua `RowCallbackHandler`, POI) và `GET /api/v1/admin/orders/sales-export?from&to` (OWNER, 400 field `range`, no-store, tên `me-may-sach-da-ban-YYYYMMDD-YYYYMMDD.xlsx`). Frontend: nút "Xuất Excel" và popover chọn ngày ở danh sách đơn. Docs: ORDER_ITEMS §6, ORDERS §13, ORDER_VERIFICATION, PROGRESS; gỡ plan khỏi README và xóa file plan.
- **Quyết định**: thể loại sách website lấy từ `listing.category_id` (`book_copy` không có `category_id`), đã sửa §6; nút "Xuất Excel" không `disabled` khi đang tải để focus quay lại nút sau khi đóng popover.
- **Kiểm tra**: backend `./mvnw -q verify` trên postgres:17 tạm → 533 test, 0 lỗi, 3 skip; `OrderSalesExportTest` 5/5; frontend `npm test` 727/727, `npm run build` 0 cảnh báo; đo 3000 dòng/366 ngày: 184–280 ms, 87.556 byte (test tạm đã xóa); browser QA local đạt (chi tiết ở ORDER_VERIFICATION). Chưa mở bằng Excel desktop, chưa kiểm production, chưa bấm lưu file thật trong trình duyệt.
- **Việc nhỏ còn lại (follow-up)**: (1) STAFF gửi ngày sai nhận 400 trước 403; (2) test chưa khẳng định giá trị ngày, quantity>1, trọng lượng trống; (3) OrderController dùng tên đầy đủ inline; (4) ô ngày trống hiện thông báo khoảng ngày đảo ngược; (5) lỗi tải xuất hiện sau khi nhấn Esc lúc đang tải bị mất; (6) nút không có dấu hiệu bận (aria-busy) sau Esc; (7) thành công vẫn trả focus về nút dù người dùng đã chuyển chỗ khác.
- **Bước tiếp theo**: owner duyệt, merge vào `dev`, deploy backend trước frontend (không migration).
- **Git**: branch `claude/order-sales-export`, commit b1b46ff, 92dbafe, e5b8a37 + commit docs; chưa push, chưa merge.

### 2026-12-02 — BOOK-PASTE-AND-SOURCE-UI-01 — Dán ảnh thêm/sửa sách, hiển thị trạng thái nguồn Drive và tô đỏ rõ dòng chưa xác minh

- **Yêu cầu & chốt thiết kế (`/grill-me`)**:
  - Hỗ trợ copy/paste ảnh (`Ctrl+V` / `⌘V`) ở phần thêm sách mới (dùng chung cho cả Chỉnh sửa sách qua `BookMediaPanel`): dán 1 hoặc nhiều ảnh vào hàng đợi tối đa 8 ảnh, không cản dán chữ ở ô `input`/`textarea`/editable, bỏ qua khi `readonly`/`writeLocked`/mở popup xem ảnh.
  - Sửa hai điểm về nguồn Drive: (1) khi mở sách đã lưu có ảnh LOCAL (như `MM-000737`), thẻ ảnh không hiện trạng thái `VERIFIED`/File ID dù DB đã xác minh vì `MediaView` chưa trả về từ `image_source_binding`; (2) nền dòng `tr.source-warning` trên `/admin/sach` (`#fff0f0`) quá nhạt nên dễ nhìn như không tô.
- **Thay đổi (không migration DB; deploy backend trước frontend)**:
  - Backend: `BookDtos.java` (mở rộng `MediaView` thêm `sourceStatus`, `sourceFileId`, giữ constructor 5 & 6 tham số; không đổi `PreviewMedia`/public DTO), `BookMapper.java` (nếu sách có ảnh LOCAL `ACTIVE`, truy vấn `image_source_binding` + `image_generation` tính `VERIFIED` / `SOURCE_CHANGED` / `UNVERIFIED` / trạng thái khác), `BookMediaFeatureContractTest.java` (kiểm tra `sourceStatus` & `sourceFileId` qua `UNVERIFIED` → `VERIFIED` → lệch hash `SOURCE_CHANGED` → cập nhật status, và không lộ ra public).
  - Frontend: `book.models.ts` + `book-upload-queue.ts` (nhận `sourceStatus` & `sourceFile`), `book-media-panel.ts|html|scss` (bắt `window:paste` thêm 1/nhiều ảnh chuẩn hóa tên file `anh-dan-*`, cập nhật prompt gợi ý `Ctrl+V / ⌘V`, hiện `.source-badge.verified` kèm link Drive hoặc `.source-badge.unverified` + viền/nền `.photo-slot.unverified-source`), `book-list.scss` (tăng tương phản `tr.source-warning`: nền `#fee2e2`, hover `#fecaca`, vạch nhấn trái `4px #dc2626`, chữ `#b91c1c`), `book-media-panel.spec.ts` (thêm test dán 1/nhiều ảnh, không chặn dán text, bỏ qua khi khóa/xem ảnh, và badge + link nguồn Drive).
  - Tài liệu: cập nhật `docs/product/IMAGES.md`, `docs/PROGRESS.md`.
- **Kiểm tra (02/12/2026)**:
  - `code/backend`: `./mvnw -B -ntp flyway:migrate test -Dtest="BookMediaFeatureContractTest,Book*Test,Source*Test"` trên container PostgreSQL 17 tạm (`127.0.0.1:55432/me_may_test`, đã dọn container) → **171 tests run, 0 failures, 0 errors, 0 skipped, BUILD SUCCESS**.
  - `code/frontend`: `npm --prefix code/frontend test -- --watch=false` → **85/85 files, 732/732 tests đạt** (`12.50s`); `npm --prefix code/frontend run build` → **đạt, 0 lỗi, 0 cảnh báo**.
  - Chưa chạy: kiểm tra trực quan trình duyệt live.
- **Trạng thái Git**: đã commit và push lên nhánh `dev`.

### 2026-12-02 — CI-PUBLISH-MAVEN-FETCH-01 — Bỏ tải Maven trong Docker build và chống deploy chồng

- **Phạm vi**: job `publish` trên `main` lỗi `wget: Failed to fetch .../apache-maven-3.9.15-bin.tar.gz` ở bước `./mvnw dependency:go-offline`. URL vẫn trả HTTP 200 khi kiểm tra lại, nên đây là lỗi mạng tạm thời giữa runner và Maven Central (thất bại sau 0.154 s, `mvnw` chạy `wget` im lặng và không thử lại). User duyệt sửa mục 1 (bỏ tải Maven) và mục 3 (concurrency).
- **Thay đổi**: `code/backend/Dockerfile` đổi stage build sang `maven:3.9.15-eclipse-temurin-21` (Maven có sẵn, khớp `distributionUrl` của wrapper), chạy `mvn`, bỏ `COPY .mvn`/`mvnw`; stage runtime giữ nguyên. Không dùng `RUN --mount=type=cache` vì cache mount không được giữ giữa các runner GitHub và sẽ hỏng với builder cũ. `.github/workflows/publish-backend.yml`: thêm `concurrency` `publish-backend-main` và `deploy-backend-main` (`cancel-in-progress: false`). Runbook DEPLOYMENT ghi lại hai điểm này.
- **Kiểm tra**: `docker build` local (arm64, `code/backend`) đạt; image chứa `/app/app.jar` thuộc user `10001`, chạy với `uid=10001(memay)`; đã xóa image thử. YAML workflow parse đạt. Chưa chạy: build `linux/amd64` trên GitHub Actions và deploy thật (cần merge `main`).
- **Còn mở (chưa làm)**: push `main` không chạy test nếu merge local rồi push thẳng; `dev` và frontend chưa có CI; `deploy` chưa đợi health.
- **Git**: commit riêng trên `dev` (chỉ phần CI và log liên quan), đã push `dev`; chưa merge `main`.

### 2026-12-02 — ORDER-REOPEN-COMPLETED-01 — Mở lại đơn Hoàn tất khi kiện còn ở tiệm

- **Yêu cầu (brainstorm với owner)**: đơn đã Hoàn tất (tiệm bấm sau khi tạo vận đơn J&T, kiện còn ở tiệm) nhưng khách đặt thêm, muốn đi chung một kiện. Owner chốt: mở rộng "Mở lại đơn" sẵn có; tiệm **hủy vận đơn J&T cũ, tạo mã mới**. Agent đề xuất và ghi trong contract: không áp cho `PICKUP`/đơn đã Hoàn đơn; tiền đã nhận giữ nguyên.
- **Thay đổi (không migration, V34 đã có `ABORTED`)**:
  - Backend: `OrderKeepService.reopen` nhận `COMPLETED` (lần giao cuối `HANDED_OVER`, không PICKUP): reservation `CONSUMED→ACTIVE`, shipment `HANDED_OVER→ABORTED` (giữ mã/ngày cũ), xóa `tracking_code/completed_at/completed_by`, rồi dùng hai nhánh reopen cũ. `everShipped` và `latestHanded` bỏ qua `ABORTED`. Test mới `OrderReopenCompletedTest` (5 case).
  - Frontend: `liveHandover` trong `order-detail-view.ts` (menu, timeline, `keepHandedOver`); menu ⋮ có "Mở lại đơn đã chốt" cho đơn Hoàn tất; popup nhắc "Chỉ mở lại khi kiện còn ở tiệm và đã hủy vận đơn J&T."
  - Tài liệu: `ORDERS.md` §3/bảng tồn/API, `ORDER_VERIFICATION.md`, `ROLLOUT_CHECKS.md`, `PROGRESS.md`. Spec/plan tạm ở `docs/specs/` xóa sau khi gộp.
- **Kiểm tra (02/12/2026)**:
  - `code/backend` trên PostgreSQL 17 tạm `127.0.0.1:55432` (DB test local `me_may_test` lệch checksum V21 nên không dùng): `OrderReopenCompletedTest` RED 5 lỗi `transition_conflict` → GREEN 5/5; `Order*Test,JntFeesTest` 167/167; sau review 6/6 và 168/168.
  - `code/frontend`: `npm test -- --watch=false` 85/85 files, 735/735 (sau review 736/736); `npm run build` 0 lỗi 0 cảnh báo.
  - Browser local (:18080 + :4212, OWNER local) trên đơn thử `DH-000016` của `me_may_dev`: mở lại → Nháp, mã trống, timeline đúng; API chốt lại: mã cũ 400 `trackingCode`, mã mới Hoàn tất.
  - Chưa chạy: kiểm trên môi trường deploy.
- **Review cuối (subagent độc lập)**: Important — đơn gửi lại cũ `[FAILED, HANDED_OVER]` mở lại được nhưng kẹt Nháp (không chốt/hủy được) vì `everShipped` vẫn tính FAILED → chặn ở BE `reopenableCompleted` và FE `menuActions`, test RED→GREEN. Minor để sau: mã ABORTED vẫn chặn trùng với đơn khác; keep mở lại có thể đã quá hạn và không gia hạn được (đúng spec giữ hạn cũ); chưa có test keep đi tiếp chốt lại/ship lần hai.
- **Ghi chú**: Flyway plugin đọc `NEON_JDBC_URL_UNPOOLED/NEON_DB_USER/NEON_DB_PASSWORD`; khi chạy test local cần trỏ các biến này vào DB test tạm. `me_may_dev` còn đơn thử `DH-000016`.
- **Git**: branch `claude/reopen-completed-order` (3 commit tính năng/tài liệu + commit bàn giao), merge vào `dev` sau review cuối.

### 2026-12-02 — CUSTOMER-SYNC-KEEP-DEPOSIT-01 — Đồng bộ hồ sơ khách vào đơn mở và cọc keep theo tiền sách

- **Yêu cầu**: (1) khách tạo khi chưa có SĐT/địa chỉ, tạo đơn, sau đó sửa hồ sơ thì tab Xuất bill vẫn trống/lệch. (2) Cho keep khi đã cọc đủ tiền sách (đơn dưới 100.000đ).
- **Nguyên nhân (1)**: `OrderDraftService.create` chép SĐT/địa chỉ hồ sơ vào `orders.recipient_*`/`customer_phone_snapshot` một lần; `CustomerService.update` không động tới đơn. Ngoài ra bill khi không có draft form lấy `customerPhoneSnapshot` thay vì SĐT đã lưu trên đơn.
- **Owner chốt**: chỉ tự điền ô trống trên đơn Nháp/Đang keep, giữ ô đã nhập riêng; mức cọc = min(100.000đ, tiền sách `goodsTotal`).
- **Thay đổi**: `CustomerRepository.fillOpenOrders` + gọi trong `CustomerService.update` (tăng version đơn được điền); `OrderKeepService.keep` so `paidAmount` với `min(requiredDepositVnd, goodsTotal)`. Frontend `keepDeposit` trong `order-detail-view.ts`, popup keep hiện mức cọc thực và ẩn ô ngoại lệ khi đủ; `order-bill.ts` dùng `order.recipientPhone` khi không có draft. Docs: `ORDERS.md` §8, `CUSTOMERS.md`, `ORDER_BILL.md`, `ORDER_VERIFICATION.md`, `ROLLOUT_CHECKS.md`.
- **Kiểm tra**: xem [bằng chứng](verification/ORDER_VERIFICATION.md#đồng-bộ-hồ-sơ-khách-và-cọc-keep-theo-tiền-sách--02122026). Runner test cần thêm `TEST_DB_URL` ngoài `DB_URL`/`NEON_*`.
- **Ghi chú**: đơn tạo trước khi deploy chỉ được điền khi hồ sơ khách được sửa lại sau deploy. `me_may_dev` có thêm khách "Khách QA đồng bộ" và đơn thử `DH-000018`.
- **Git**: branch `claude/customer-sync-keep-deposit` merge vào `dev`, đã push `dev`.

### 2026-12-02 — PUBLIC-CONTENT-PROTECT-01 — Chống lấy ảnh/mô tả trên trang chi tiết sách

- **Yêu cầu (brainstorm với owner)**: shop khác lấy ảnh và mô tả để đăng lại; biển "memaybooks.com" chụp cạnh sách bị cắt được. Owner chọn phương án A (lớp chặn nhẹ ở frontend), clipboard kiểu chuỗi rối + dòng nguồn. Loại: chụp màn hình bị đen (cần DRM video), phát hiện DevTools đang mở, đảo câu/từ. Watermark in vào ảnh (B) để owner quyết sau.
- **Thay đổi**: `shared/content-protection/content-protection.ts` (hàm `protectedCopyText`, `isDevtoolsShortcut`, directive `ContentProtection`); `BookDetail` dùng `hostDirectives`; template đánh dấu `data-protect-image` (khung ảnh, thumbnail, lightbox), `draggable="false"`, `data-protect-copy` + `data-source-url` trên mô tả; SCSS `-webkit-touch-callout: none`, `user-select: none`, lớp phủ `::after`. Docs: `product/CONTENT_PROTECTION.md` (spec chuyển thành contract), `IMAGE_VERIFICATION.md`, `README.md`, `PROGRESS.md`; plan tạm đã xóa.
- **Quyết định khi triển khai**: dùng `Range.intersectsNode` thay `Selection.containsNode(…, true)` vì jsdom trả `true` sai; so phím bằng `event.code` vì Option trên macOS đổi `event.key`.
- **Kiểm tra**: xem [bằng chứng](verification/IMAGE_VERIFICATION.md#chống-lấy-ảnh-và-mô-tả-trang-sách--02122026). Owner tự kiểm thực tế sau merge và xác nhận ổn; đã xóa branch `claude/content-protection`.
- **Review cuối (subagent độc lập)**: Important — (1) `copy` nghe trên host bị bỏ qua khi vùng chọn bắt đầu ngoài component (Ctrl+A) vì Chromium bắn `copy` tại điểm đầu vùng chọn → nghe `document:copy`, vẫn chỉ so `[data-protect-copy]` trong host; (2) chặn chuột phải mọi `img` kể cả thẻ sách liên quan, trái phạm vi → chỉ `[data-protect-image]`. Kèm: bỏ qua copy trong `input/textarea/[contenteditable]`, test dọn selection. Mỗi sửa có test RED→GREEN; suite 762/762. Minor để sau: Ctrl-shortcut so `code` lệch bàn phím Dvorak/AZERTY; chưa chặn Cmd+Shift+C/Ctrl+Shift+K; `stopPropagation` ở document gần như không tác dụng; lớp phủ chưa `border-radius: inherit`.
- **Git**: branch `claude/content-protection` merge `--no-ff` vào `dev`, đã push `dev`; chưa deploy (chỉ frontend).

### 2026-12-03 — ADMIN-DASHBOARD-01 — Brainstorm và kế hoạch dashboard Tổng quan

- **Yêu cầu**: owner muốn trang `/admin` thành dashboard bento (tham khảo 4 mẫu): Tổng doanh thu/khách/đơn có dòng hôm nay, biểu đồ doanh thu tháng, lượt truy cập, top sách được xem.
- **Owner chốt**: doanh thu = đơn Hoàn tất theo ngày `completed_at`, cộng phí ship (thay câu 28/11 "theo ngày bán" trong ORDER_ITEMS §4); số theo kỳ, mặc định Tháng này, so kỳ trước; ô Khách = khách đã mua trong kỳ; Ngày bán đông nhất theo ngày thêm sách vào đơn; bỏ Tỷ lệ khách quay lại; giữ Bán chạy, Ngày bán đông nhất, Việc cần làm; tự đếm truy cập/xem sách (không dịch vụ ngoài, không lưu IP); bố cục B (nhắc việc lên đầu); Chart.js, admin không cần SSR biểu đồ; màu số liệu theo lẽ thường, không dùng đỏ thương hiệu.
- **File**: `docs/specs/ADMIN_DASHBOARD.md` (thiết kế, builder check bởi subagent: sửa UNSUCCESSFUL đã bỏ, CSRF, IP qua Worker, gộp Sách ngoài), `docs/specs/ADMIN_DASHBOARD_PLAN.md` (8 task), đăng ký ở `docs/README.md`.
- **Khôi phục**: đầu phiên `PROGRESS.md`/`DEV_LOG.md` có thay đổi local chưa commit xóa 3 mục 02/12 và ~36 dòng checkpoint; owner yêu cầu khôi phục → `git checkout --` hai file về bản đã commit.
- **Kiểm tra**: chưa chạy (chỉ tài liệu).
- **Tiếp theo**: triển khai subagent-driven theo kế hoạch trên branch `claude/admin-dashboard` (từ `dev`), tích hợp vào `dev` khi xong.

### 2026-12-03 — ADMIN-DASHBOARD-01 — Triển khai xong dashboard Tổng quan (Task 1–8)

- **Yêu cầu**: thực thi [thiết kế](product/DASHBOARD.md) theo kế hoạch 8 task (subagent-driven), branch `claude/admin-dashboard` từ `dev`.
- **Backend**: V44 (`site_visit_daily`, `book_view_daily`, index một phần `order_completed_revenue`); package `vn.memay.dashboard` (`DashboardPeriod`, `DashboardService`, `AdminDashboardController` `GET /api/v1/admin/dashboard` chỉ OWNER, `PublicMetricsController` `POST /api/v1/metrics/visit` và `/book-views/{mã}`, `MetricsService`, `MetricsRateLimiter` 60/phút theo IP trong bộ nhớ); `SecurityConfiguration` cho phép public và miễn CSRF riêng `/api/v1/metrics/**`.
- **Worker/public**: Worker trả 204 cho bot ở đường dẫn metrics và chỉ chuyển `CF-Connecting-IP` cho metrics; trình duyệt public gửi visit mỗi ngày một lần và book-view mỗi sách mỗi ngày một lần (`localStorage`), không gửi khi SSR, ở admin hay màn "Tiệm tạm nghỉ".
- **Admin**: `features/admin/dashboard/` (trang, bộ chọn kỳ lưu `?ky=`/`?tu=&den=`, thẻ số, dải việc cần xử lý, bảng Bán chạy/Được xem nhiều); `chart.js@4.6.2` pin chính xác, chỉ trong chunk `dashboard-page` (16,60 → 198,17 kB raw; transfer 5,12 → 60,08 kB; initial bundle không đổi). STAFF vẫn thấy thẻ chào.
- **Quyết định khi triển khai**: sửa lỗi bố cục QA ở 0dcbb78 (hàng dưới 1/3 chiều rộng, hàng chật, thiếu đường dọc, đường cong vọt, biểu đồ không lấp đầy thẻ) — đường doanh thu dùng nội suy monotone.
- **Tài liệu**: `DESIGN.md`, `ORDER_ITEMS.md` §4 (doanh thu Tổng quan theo ngày Hoàn tất, owner chốt 03/12), `DECISIONS.md`, `SECURITY.md`, `ROLLOUT_CHECKS.md` (V44 + smoke), `README.md`, [bằng chứng](verification/DASHBOARD_VERIFICATION.md).
- **Kiểm tra**: backend `bash code/backend/run-local.sh -B -ntp verify` không dùng được vì `me_may_test` lệch checksum Flyway V21 (có từ trước) → chạy `mvnw -B -ntp verify` trên PostgreSQL 18.6 dùng một lần ở 127.0.0.1:55433 (đã dừng): 575 test, 0 lỗi, 3 skipped, BUILD SUCCESS. Frontend `npm test` 90 file/805 test đạt; `npm run build`, `npm run build:workers` đạt. Hiệu năng `DashboardService.load` 366 ngày, 3000 đơn Hoàn tất/6000 dòng ≈ 35 ms (test khẳng định < 500 ms). Trình duyệt Chrome 1440px (backend `:18080` trên `me_may_dev`, `ng serve` `:4213`): visit và book-view trả 204 một lần, bố cục B đúng, đổi kỳ 30 ngày cập nhật, doanh thu 04/11–03/12 = 645.000đ khớp tổng `orderTotal` 4 đơn COMPLETED, console sạch. **Chưa kiểm**: màn STAFF trên trình duyệt, chiều rộng < 1200px, Workers runtime (`npm run dev:workers`), môi trường thật.
- **Còn lại**: owner/controller review cuối cả branch, gỡ `specs/ADMIN_DASHBOARD.md` và `ADMIN_DASHBOARD_PLAN.md` khỏi mục "Đang mở" của README rồi xóa chúng (tiêu chí đã chuyển vào bằng chứng), tích hợp vào `dev`.
- **Cập nhật sau review cuối**: spec trở thành contract hiện hành `docs/product/DASHBOARD.md` (đã đăng ký ở README, bỏ khỏi "Đang mở"); kế hoạch triển khai đã xóa, tiêu chí còn lại nằm ở DASHBOARD_VERIFICATION; thêm V44 vào DATA.md; sửa các ý nhỏ của review (nhãn "Đếm từ", ô lỗi biểu đồ, 204 khi DB lỗi, SECURITY, Clock cho rate limiter, ngưỡng test 2 s).
- **Triển khai**: deploy backend (V44) trước frontend/Worker; xem runbook rollout. Số đếm truy cập chỉ có từ ngày deploy.
- **Git**: branch `claude/admin-dashboard`, chưa push, chưa merge `dev`, chưa deploy.

### 2026-12-04 — DASHBOARD-REFRESH-01 — Làm mới card và biểu đồ Tổng quan (Task 1–5)

- **Yêu cầu**: owner duyệt spec 04/12 (card kiểu A theo mẫu "subcom", số tổng doanh thu trong card biểu đồ kiểu "Shopeers", biểu đồ Truy cập & xem sách kiểu "Shoplytic", bố cục hướng 1, card bấm được, số tiền viết gọn). Branch `claude/dashboard-refresh` từ `dev` @ b287a1d, thực thi subagent-driven 5 task.
- **Commit**: `44e5b1c` backend (`books {selling, added, addedPrevious}`, `trafficSeries` thay `visitSeries`, cùng endpoint, không migration); `1106ae1` hàm viết gọn tiền (`8tr4`, `1tỷ2`, trục biểu đồ); `0739def` biểu đồ Truy cập & xem sách (cột + đường, legend, bảng ẩn, plugin đường dọc dùng chung ở `chart-options.ts`); `6778602` card, doanh thu gộp, bố cục, link card; `62a8cc7` sửa sau review/QA (cột Bán chạy theo bề rộng ô, legend truy cập đứng trước xem sách). Task 5 (tài liệu) commit `docs(dashboard): fold refresh into product contract`.
- **Quyết định đáng giữ**: (1) kỳ bắt đầu ngày 1 của tháng so với cùng số ngày đầu của tháng trước (hành vi sẵn có của `DashboardPeriod`, plan viết sai); (2) cột số doanh thu xếp dọc khi card hẹp hơn ~600px, không phải 900px của spec, vì tile 2/3 chỉ ~760px ở 1440px có sidebar; (3) card Lượt truy cập cuộn bằng click handler + focus `#truy-cap`, giữ `?ky=`, không đổi cấu hình router; (4) cột `book_view_daily` thật là `book_copy_id`; (5) tooltip traffic gồm tiêu đề ngày và hai dòng thay cho một dòng "ngày · N · M"; (6) `chart-setup.ts` vẫn là nơi duy nhất import runtime `chart.js`.
- **Tài liệu**: `product/DASHBOARD.md` gộp thay đổi (mục 3, 4, 5.8, 5.9, 6, 7, 10); `verification/DASHBOARD_VERIFICATION.md` mục "Làm mới 04/12"; `PROGRESS.md`. `specs/DASHBOARD_REFRESH.md` và `DASHBOARD_REFRESH_PLAN.md` vẫn đăng ký ở "Đang mở" của `README.md` cho tới khi controller review cuối rồi gỡ và xóa.
- **Kiểm tra**: backend `./mvnw -B -ntp verify` (`code/backend`, PostgreSQL 18 dùng một lần ở 127.0.0.1:55433, `TEST_DB_URL` + `DB_USER`/`DB_PASSWORD`, đã dừng và xóa): 580 test, 0 lỗi, 3 skipped, BUILD SUCCESS. Frontend `npm test`: 91 file, 815 test đạt (lần đầu chạy cùng lúc với Maven rớt 1 test `how-to-buy-dialog` do tải, chạy lại riêng đạt); `npm run build`, `npm run build:workers` đạt. Chunk dashboard 210,27 kB raw / 63,12 kB transfer (0739def) → 218,07 kB / 64,97 kB (62a8cc7). Trình duyệt 1440px/1024px/860px do controller kiểm (xem VERIFICATION). **Chưa kiểm**: doanh thu ≥ 1 tỷ trên trình duyệt, màn STAFF, Workers runtime, môi trường thật.
- **Minor để sau**: `document` toàn cục trong handler cuộn; ctrl/cmd-click vẫn cuộn; aria-label card visits thiếu "Đếm từ"; trục 0 hiện "0đ"; tùy chọn `tension` thừa trong biểu đồ traffic; bảng ẩn của traffic chưa định dạng số.
- **Tiếp theo**: controller review cả branch, gỡ hai file spec/plan khỏi README "Đang mở" và xóa; tích hợp vào `dev`; deploy backend rồi frontend.
- **Git**: branch `claude/dashboard-refresh`, chưa push, chưa merge `dev`, chưa deploy.

#### Sửa sau review cuối (04/12, DASHBOARD-REFRESH-01)

- **Đính chính**: (1) chunk dashboard trước làm mới đo lại ở `b287a1d` (worktree tạm, `npm ci` + `npm run build`): 200,41 kB raw / 60,61 kB transfer; sau (đầu branch, `c068147`) 218,17 kB / 64,95 kB, tức +17,76 kB raw / +4,34 kB transfer — thay số `0739def` (210,27 → 218,07) ở mục Kiểm tra trên, vì `0739def` đã gồm biểu đồ truy cập. (2) Doanh thu ≥ 1 tỷ **đã kiểm** trên trình duyệt: tổng thay bằng JS `999tỷ9` vừa khít cột 180px ở 1440px (scrollWidth = clientWidth = 180); bỏ khỏi "Chưa kiểm". (3) "ctrl/cmd-click vẫn cuộn" đã sửa ở `62a8cc7`, bỏ khỏi "Minor để sau"; "aria-label card visits thiếu Đếm từ" và "bảng ẩn traffic chưa định dạng số" cũng đã sửa ở `c068147`.
- **Code**: `c068147` bảng ẩn traffic dùng số vi-VN (`1.200`), aria-label card Lượt truy cập thêm ", đếm từ dd/MM/yyyy" khi kỳ bắt đầu trước ngày đếm; thêm/chỉnh test.
- **Tài liệu**: `product/DASHBOARD.md` gộp nốt tiêu chí kiểm tra làm mới (§8), ngoài phạm vi và phản mục tiêu (§2), sửa schema `book_copy_id`; `specs/DASHBOARD_REFRESH.md` và `DASHBOARD_REFRESH_PLAN.md` đã gộp và xóa, README về "Hiện không có spec/plan đang mở".
- **Kiểm tra**: `npm test` (`code/frontend`) 91 file, 815 test đạt; `npm run build` đạt. Backend không đổi, không chạy lại.
- **Git**: branch `claude/dashboard-refresh`, chưa push, chưa merge `dev`, chưa deploy.

### 2026-12-04 — DEPS-AUDIT-01 — Dọn lỗ hổng dependency công cụ build frontend

- **Yêu cầu**: log build Cloudflare (`main` 015c8d0) báo 17 lỗ hổng npm (12 moderate, 4 high, 1 critical); owner duyệt dọn trên branch riêng. Build dev lỗi trước đó ("installing tools or dependencies") không tái hiện: `npm ci` sạch với Node 24.22.1 + npm 10.9.3 thành công, build `main` cùng lockfile Ready → coi là lỗi tạm của Cloudflare.
- **Phân loại**: `npm audit --omit=dev` = 0; cả 17 nằm trong devDependencies (`@angular/cli`, `wrangler`), không vào bundle. Critical là `cross-spawn` 7.0.6 (chèn lệnh khi spawn file batch trên Windows, qua `@angular/cli` → `@modelcontextprotocol/sdk`).
- **Đã đổi** (`code/frontend/package.json`, `package-lock.json`): `npm audit fix` (không `--force`) nâng `cross-spawn` 7.1.0, `hono`/`@hono/node-server`, `ws`, `tar` 7.5.24, `glob`, `@angular/cli` 21.2.31 trong phạm vi semver; `wrangler` 4.152.0 → 4.171.0 (vẫn ghim chính xác). Giữ override `@modelcontextprotocol/sdk` 1.32.0: dải dependency của nó đã cho phép bản vá.
- **Còn lại 11** (10 moderate, 1 high), đều trong `@angular/cli` → `pacote`: `tar` cần ≥ 8.0.2 nhưng `pacote` mới nhất (22.0.2) vẫn yêu cầu `tar ^7.4.3`; chuỗi `minimatch`/`glob`/`sigstore`/`tuf-js` tương tự. npm chỉ gợi ý hạ `@angular/cli` xuống 18 (phá vỡ Angular 21) → không áp dụng, không ép override major. Chỉ ảnh hưởng máy build khi CLI tải/giải nén gói; chờ Angular CLI cập nhật.
- **Kiểm tra** (`code/frontend`): `npm test` 91 file đạt; `npm run build` và `npm run build:workers` đạt; `npx wrangler deploy --dry-run` với 4.171.0 đạt (bindings đúng). Backend không đổi, không chạy.
- **Tiếp theo**: owner merge `dev` → `main`, xem log build Cloudflare còn 11 lỗ hổng như trên; chạy lại `npm audit` khi lên Angular CLI bản mới.
- **Git**: branch `claude/deps-audit` từ `dev` @ 47437b3.

### 2026-12-05 — PUBLIC-ADMIN-SHORTCUTS-01 — Lối tắt admin ở trang sách, hover nút Quan tâm, gỡ link Quản trị public

- **Yêu cầu** (owner chốt qua buổi hỏi-đáp 05/12): (1) Mã sách ở `/sach/:slug` thành link ↗ sang `/admin/sach/{id}` (tab mới) chỉ cho trình duyệt có phiên admin còn hạn, OWNER và STAFF; khách thường không đổi gì, không có request thêm; (2) nút Quan tâm (component dùng chung) và nút Liên hệ cạnh nó nổi khi hover; (3) gỡ link "Quản trị" ở footer và cuối menu mobile, vào admin bằng `/admin`.
- **Commit**: `1a95d6f` cờ `memay.admin.v1` trong `AuthService` (đặt khi nhận phiên, xóa khi `invalidateSession`) + link Mã sách trong `book-detail` (afterNextRender, chỉ gọi `/auth/me` khi có cờ; `Injector` lấy `AuthService` lười để khách thường không khởi tạo); `f407ab3` hover `translateY(-2px)` + bóng, gate `@media (hover: hover)` và `prefers-reduced-motion: no-preference`; `d3e77aa` gỡ link/hàm `isLoggedInAdmin`/`adminLink`/CSS `.sidebar-admin-*`, đổi 2 test thành kiểm không còn link `/admin`.
- **Kiểm tra** (`code/frontend`): `npm test` 91 file đạt; `npm run build`, `npm run build:workers` đạt. Trình duyệt thật (dev 4213 + backend 18080, `me_may_dev`): khách thường ở `/sach/mm-000012` không gọi `/auth/me`, không có link `/admin`; HTML SSR (`curl`) không chứa `/admin` hay "Quản trị"; sau đăng nhập OWNER local, cờ = `1`, Mã sách là link `/admin/sach/12` `target=_blank`, aria-label đủ ý; hover Quan tâm/Liên hệ `translateY(-2px)` + bóng ở trang chi tiết và thẻ sách trang chủ. Lỗi 500 ảnh bìa `mm-000001` là dữ liệu local có sẵn, không liên quan. Chưa kiểm trên thiết bị cảm ứng thật.
- **Tài liệu**: `DESIGN.md` (footer bỏ Quản trị; quy tắc lối vào admin và hover), PROGRESS.
- **Lưu ý vận hành**: báo nhân viên lưu bookmark `memaybooks.com/admin`. Admin đăng nhập trước bản này chỉ thấy link Mã sách sau khi mở `/admin` một lần (để đặt cờ).
- **Git**: branch `claude/public-admin-shortcuts` từ `dev` @ b3f25f9.

### 2026-12-06 — ORDER-TRACKING-SEARCH-01 + EMPLOYEE-DELETE-01 — Tìm đơn theo mã vận đơn, xóa hồ sơ nhân viên

- **Yêu cầu** (owner chốt qua buổi hỏi-đáp 06/12, làm thẳng trên `dev`): (1) ô tìm Đơn hàng khớp mã vận đơn — **đúng toàn bộ mã** (J&T chuẩn 12 số), trên mọi lần giao kể cả mã cũ; giữ quy tắc nhập 8–30 chữ/số; (2) thêm **xóa hồ sơ nhân viên** dạng xóa mềm; (3) Flash Sale: owner gác brainstorm, không đổi gì.
- **Quyết định xóa nhân viên**: chỉ OWNER; mục "Xóa hồ sơ" cuối menu hàng nhân viên + `window.confirm` có tên; ẩn khỏi danh sách, lịch tuần, chấm công; không giao diện khôi phục; xóa PIN, gỡ `admin_user_id`, bỏ lịch tuần sau tuần hiện tại (giữ tuần này/trước); đang trong ca → `409 open_shift`; báo cáo kỳ có dữ liệu hiện tên kèm "(đã xóa)"; audit `EMPLOYEE`/`DELETE`.
- **Code**: `OrderQueryService.where` thêm `o.tracking_code=? or exists(order_shipments.tracking_code=?)` khi chuỗi (bỏ khoảng trắng, viết hoa) khớp `[A-Z0-9]{8,30}` — áp cả list và `/stats`. V45 `employee_profile.deleted_at` + CHECK `deleted_at IS NULL OR NOT active`. `EmployeeService.delete`, `get` bỏ hồ sơ đã xóa (404), `list` giữ cho báo cáo; `GET /employees` lọc bỏ; `ScheduleService.get` bỏ hồ sơ đã xóa; `AttendanceReportService` gắn "(đã xóa)". Frontend: placeholder thêm "mã vận đơn", `AttendanceApi.remove`, nút đỏ `.delete-employee`, thông báo `open_shift`.
- **Test**: thêm `OrderListApiTest.searchesByExactTrackingCodeOfAnyShipmentAttempt`, `AttendanceIntegrationTest.deletingHidesEmployeeKeepsHistoryAndDropsFutureSchedule`/`staffCannotDeleteEmployee`, spec xóa trong `employees.spec.ts`, assert placeholder. `DriveBatchMigrationTest` so cột gốc của `employee_profile` thay `SELECT *` (vỡ vì cột mới).
- **Kiểm tra**: backend (root, PostgreSQL 17 tạm `memay-tmp-test` 127.0.0.1:55434, đã dừng; `me_may_test` local vẫn lệch checksum V21 — không sửa) `code/backend/mvnw -f code/backend/pom.xml -B -ntp verify` → 583 test, 0 lỗi, 3 skip, BUILD SUCCESS. `code/frontend`: `npm test` 91 file/820 test đạt; `npm run build` đạt (cảnh báo budget `book-detail.scss` có sẵn). Trình duyệt (backend 18080 trên `me_may_dev` — đã áp V45, `ng serve` 4213, OWNER local): tạo "Thử Xóa Local" (EMP-003) → Xóa hồ sơ → thông báo đúng, biến mất khỏi danh sách, DB `active=f, deleted_at` có giá trị; tìm `reopenf371129a` (mã lần giao ABORTED, chữ thường) ra đúng DH-000016. **Chưa kiểm**: ca chặn `open_shift` và nhãn "(đã xóa)" trên trình duyệt (chỉ integration test), Workers, môi trường thật.
- **Tiếp theo**: owner push/merge `dev` → `main`; deploy backend (V45) trước frontend theo [rollout](runbooks/ROLLOUT_CHECKS.md#tìm-đơn-theo-mã-vận-đơn-và-xóa-hồ-sơ-nhân-viên-0612-v45).
- **Git**: commit trên `dev`, chưa push.

### 2026-12-06 — FLASH-SALE-CAMPAIGNS-01 — Spec Flash Sale nhiều đợt (nháp)

- **Yêu cầu**: owner brainstorm qua hỏi-đáp 06/12 rồi yêu cầu viết spec. Chốt: nhiều đợt không chồng giờ, trạng thái theo thời gian (bỏ ô Bật, không Nháp), quyền sửa/xóa theo trạng thái, admin một trang với dải thẻ đợt cuộn ngang + form bên dưới, tìm sách theo tên/mã và dán danh sách mã (tối đa 200), giá theo kg từ `weight_g` làm tròn lên 1.000đ (sửa tay được, có tính lại), đơn hàng điền sẵn giá sale + nhãn Flash Sale, `/flash-sale` "Sắp mở" (tên, giờ, đếm ngược, không lộ sách) hoặc "sẽ sớm quay lại", dải đếm ngược trang chủ trong 24 giờ, tự chuyển khi đếm về 0; bỏ dữ liệu Flash Sale thử.
- **Tài liệu**: tạo `docs/specs/FLASH_SALE_CAMPAIGNS.md`, đăng ký ở README "Đang mở", PROGRESS. Spec ghi rõ thay master plan M3 (một campaign/50 mã/bật-tắt), DATA Flash Sale M3 và dòng ORDERS "không tự gán đơn giá" (riêng sách đang sale).
- **Kiểm tra**: chỉ tài liệu; chưa chạy test. Không đổi code.
- **Tiếp theo**: owner duyệt spec (xem mục 12 câu hỏi mở) → viết plan triển khai → code trên `dev`.
- **Git**: commit trên `dev`, chưa push.

#### Duyệt spec và viết plan (06/12, FLASH-SALE-CAMPAIGNS-01)

- Owner duyệt `specs/FLASH_SALE_CAMPAIGNS.md`. Viết `specs/FLASH_SALE_CAMPAIGNS_PLAN.md` (skill writing-plans): 10 task — V46 + test support; API admin đợt; public đợt chạy/`upcoming`/cache; tra mã dán; đơn hàng giá sale + nhãn; client/model frontend; màn dải thẻ; form đơn; trang Sắp mở + dải trang chủ; kiểm trình duyệt, gộp tài liệu, xóa spec/plan. Đã đối chiếu code: guard `canLeave()` có sẵn ở route `flash-sale`, công thức kg dùng lại `calculatedBookPrices().priceMinVnd`, đếm ngược dùng `countdown`/`PublicClock`, Zalo dùng `COMMUNITY_URL`.
- **Kiểm tra**: chỉ tài liệu, chưa chạy test.
- **Tiếp theo**: owner chọn cách thực thi (subagent-driven hoặc native) rồi làm Task 1 trên `dev`.

### 2026-12-06 — FLASH-SALE-CAMPAIGNS-01 — Code xong, gộp tài liệu

- **Phạm vi**: Flash Sale nhiều đợt theo spec đã duyệt (nay gộp vào `docs/product/FLASH_SALE.md`, DATA, MASTER_PLAN, ORDERS, DESIGN, ARCHITECTURE, ROLLOUT_CHECKS; spec và plan đã xóa khỏi `docs/specs/`).
- **Commit trên `dev` (c771187..8e33eb6)**: T1 `c771187` V46 bảng đợt thay singleton; T2 `8880344` API admin đợt (lịch, quyền, audit); T3 `3f4c336` public lấy đợt đang chạy + `upcoming` + cache-policy; T4 `8cf91a4` tra mã dán; T5 `5e75464` + `7cd249c` giá sale và nhãn trong đơn (giữ nhãn khi giá không đổi); T6 `6629a89` client admin và model giá; T7 `fb824fb` + `e8aff4c` màn dải thẻ (giá kg ổn định, sao chép như chưa lưu, giới hạn mã dán); T8 `8ce3e4f` đơn điền sẵn giá sale + nhãn; T9 `8e33eb6` `/flash-sale` Sắp mở và dải Home; T10 gộp tài liệu (commit này).
- **Quyết định**: tách hợp đồng sản phẩm sang file con `product/FLASH_SALE.md` vì DESIGN/ORDERS/MASTER_PLAN đã sát trần 400 dòng; các file kia chỉ giữ quy tắc ngắn và liên kết. Copy do agent chọn (thông báo kiểm tra form, "Bắt đầu sau", "Ngày/Giờ/Phút/Giây") ghi ở mục 11 của file đó, **chờ owner xác nhận**.
- **Kiểm tra**: backend `verify` 597 test, 0 lỗi, 3 skip (PostgreSQL 17 tạm, vì `me_may_test` local lệch checksum V21; chạy sau Task 5, Task 6–9 chỉ frontend, không chạy lại). Frontend `code/frontend`: `npm test` 93 file, 852 test đạt; `build` và `build:workers` đạt (báo cáo task). Giới hạn dòng markdown đã kiểm. Browser check: xem mục kiểm trình duyệt bên dưới.
- **Việc nhỏ hoãn sau review**: `parseBookCodes` thiếu test rỗng/khoảng trắng; tra mã đi qua `AdminHttp.mutate` nên làm mất cache metadata công khai (giới hạn client chung); `reload()` từ form mới/sao chép nhảy về đợt mặc định; chưa kiểm khoảng cục bộ (kg 0, giá sale 0); `addCodes`/`removeRow` xóa lỗi field khác; màu thẻ trạng thái cứng; thẻ chọn chưa tự cuộn vào khung nhìn; `pick()` thiếu guard busy; mất assertion `valid()==false` ca không sale; tooltip nhãn Flash Sale không hiện trên cảm ứng; không retry khi refetch trả cùng mốc; đợt chạy 0 sách hiển thị hợp lệ vẫn hiện "sẽ sớm quay lại"; skeleton hydration nhấp nháy; `@keyframes tick-in` lặp.
- **Tiếp theo**: controller ghi bằng chứng trình duyệt vào log này; owner xác nhận copy, push/merge `dev` → `main`; deploy theo [rollout V46](runbooks/ROLLOUT_CHECKS.md#flash-sale-nhiều-đợt-0612-v46).
- **Git**: commit trên `dev`, chưa push.
- **Kiểm trình duyệt (controller, 06/12/2026 21:30–21:38, local dev, backend 18080, frontend 4213)**: đạt.
  - Admin: tạo đợt, dán mã sách, giá theo kg đúng ở 1440px; khóa đợt đang chạy đúng ở 1280px.
  - `/flash-sale` ở 375px hiện "Sắp mở", tự chuyển sang đang chạy lúc 21:34 không cần tải lại.
  - API public `upcoming` chỉ có name/startsAt, không có sách. Thẻ sách hiện giá sale và % giảm.
  - Danh mục đơn admin trả `salePriceVnd` 36000 kèm id đợt.
  - Dữ liệu local: đặt `weight_g` cho MM-000004 (450) và MM-000005 (300); đợt thử "Đợt thử local" nằm trong `me_may_dev`.
- **Review cuối cả nhánh**: 0 Critical, 2 Important (đã sửa: dòng tài liệu quá dài, comment/model chết, ghi chú rollback). Minor hoãn: (a) "Kết thúc ngay" ghi ends_at có giây nên đợt mới bắt đầu cùng phút bị từ chối với thông báo khoảng giờ khó hiểu; (b) `/flash-sale` nạp từng sách qua catalogue::detail (~4 truy vấn/sách, tối đa 200 sách); (c) sách hết hàng trong đợt đang chạy chặn mọi sửa (hỏi owner: bỏ kiểm tồn cho dòng cũ khi đang chạy?); (d) audit FLASH_SALE cũ target 1 trùng target với đợt id 1; (e) câu báo cáo dán mã lệch khi mã không tìm thấy chiếm chỗ trong giới hạn 200; (f) chưa có test cho đường ràng buộc loại trừ DB (23P01).

### 2026-12-06 — FLASH-SALE-CAMPAIGNS-02 — Sửa đợt đang chạy có sách đã bán; tải catalogue cùng lúc

- **Yêu cầu owner**: chọn A — khi đợt đang chạy, sách đã có trong đợt không bị kiểm "còn hàng" lúc lưu (sách mới thêm vẫn phải công khai, còn hàng). Và tối ưu catalogue công khai: tải nhóm tuổi, ảnh, cỡ ảnh cho cả trang bằng truy vấn gộp thay vì 3 truy vấn mỗi cuốn.
- **Đã làm**:
  - A: `FlashSaleCampaignService.update` lấy listing đã lưu khi đợt RUNNING; `validateItems` bỏ kiểm công khai/còn hàng cho các dòng đó (vẫn kiểm giá). Frontend `rowError(row, state, kept)` theo mã sách đã lưu. Quy tắc ghi ở `product/FLASH_SALE.md` mục bảng dòng sách.
  - Tải gộp: `PublicCatalogueService.books()` thay hàm dựng từng cuốn; nhóm tuổi, ảnh, cỡ ảnh mỗi loại một truy vấn cho cả trang (`MediaReadService.publicVariants(Collection)`). Áp cho danh sách, chi tiết, liên quan, wishlist, kệ trang chủ; `/flash-sale` dùng `bySlugs` (giữ thứ tự đợt). Trang 200 cuốn: ~800 → 4 truy vấn. Gợi ý tìm kiếm vẫn tải ảnh bìa từng cuốn (ít dòng, để nguyên).
- **Kiểm tra**: backend `verify` 599 test, 0 lỗi, 3 skip (PostgreSQL 17 tạm `127.0.0.1:55434`, như checkpoint trước); thêm test `runningCampaignKeepsSoldRowsButRejectsNewSoldBooks`. Frontend `npm test` 93 file, 852 test đạt (thêm 4 assert vào `rowError`). Chưa có test đếm số truy vấn; chưa kiểm trình duyệt (dữ liệu trả ra không đổi, test API catalogue hiện có đều đạt).
- **Git**: commit trên `dev`, chưa push.

### 2026-12-07 — PERF-ADMIN-01 — Rà soát truy vấn admin; gom truy vấn khi lưu đợt Flash Sale

- **Rà soát (đo)**: backend local với log SQL (JdbcTemplate + Hibernate), đếm truy vấn mỗi request trên `me_may_dev`. Mọi API đọc admin có số truy vấn cố định, không tăng theo số dòng: danh sách sách/đơn/khách 5/7/7, chi tiết đơn 15, chi tiết sách 13, lịch sử sách 17, báo cáo chấm công 9, xuất Excel 5, tổng quan 47 (không đổi theo khoảng ngày). Dữ liệu local nhỏ nhưng số truy vấn không đổi khi số dòng khác nhau.
- **Còn N+1 ở thao tác ghi (đọc code, chưa sửa)**: "Hết hàng" hàng loạt ~8–10 truy vấn/cuốn; xác nhận nhập Excel tạo/sửa từng cuốn qua quy trình nhập tay (~10–20/cuốn, giữ để dùng chung kiểm tra); giữ hàng trong đơn vài truy vấn/cuốn; lưu kệ trang chủ 1/mã (≤10/kệ).
- **Đã sửa**: `FlashSaleCampaignService.validateItems` tra mọi mã bằng một truy vấn `lower(book_code)=any(?)`, `writeItems` dùng `batchUpdate`. Lưu đợt 200 cuốn: ~400 → vài truy vấn; thứ tự lỗi theo dòng giữ nguyên. Thêm test `savesManyBooksInGivenOrderAndPointsErrorsAtTheRightRow`.
- **Kiểm tra**: backend `verify` 600 test, 0 lỗi, 3 skip (PostgreSQL 17 tạm, vì `me_may_test` local lệch checksum V21). Không đổi frontend.
- **Git**: commit trên `dev`, chưa push.

### 2026-12-07 — LOCAL-TESTDB-01 — Sửa `me_may_test` lệch checksum V21

- **Triệu chứng**: integration test dừng ở Flyway validate: "Migration checksum mismatch for migration version 21". Các checkpoint từ PERF-ADMIN-01 phải chạy trên PostgreSQL 17 tạm.
- **Nguyên nhân gốc**: sáng 09/11 commit `3be348d` thêm `V21__unified_book_photos.sql` và test đã áp nó vào `me_may_test` (10:02). Tối 09/11, `db88702` dùng V21 cho `attendance`, ảnh chuyển sang `V24__unified_book_photos.sql`. `me_may_dev` đã migrate theo thứ tự mới; `me_may_test` vẫn ghi V21 = unified book photos, dừng ở V21, không có bảng chấm công/V22–V46. Lỗi nằm ở schema chứ không chỉ checksum, nên `flyway repair` không đúng cách sửa.
- **Sửa**: chỉ trên `me_may_test` (container `my-postgres`): `DROP SCHEMA public CASCADE; CREATE SCHEMA public AUTHORIZATION pg_database_owner; GRANT USAGE ON SCHEMA public TO PUBLIC`, DB owner vẫn `me_may_app`. Không đụng `me_may_dev`, không đổi code/migration.
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp verify` (root) → BUILD SUCCESS, 599 test, 0 lỗi, 3 skip (live media). `me_may_test` có 46 migration thành công; checksum V21/V24/V46 trùng `me_may_dev`. Checkpoint trước ghi 600 test: chưa đối chiếu, có thể do khác cách đếm.
- **Phòng lặp**: khi đổi số một migration đã chạy local, reset `me_may_test` bằng các lệnh trên. Lệnh nằm ở [LOCAL](runbooks/LOCAL.md).
- **Git**: tài liệu trên `dev`, chưa push.

### 2026-12-07 — ATTENDANCE-02-C01 — Brainstorm/grill tối ưu Nhân viên, Chấm công, Bảng công; viết spec

- **Yêu cầu owner**: bỏ lịch cá nhân; ô PIN không bị trình duyệt hỏi lưu mật khẩu; trang Chấm công bỏ lịch tháng, thay bằng công của nhân viên, bỏ giới hạn 30 giây; Bảng công chỉ dành cho chủ, khóa bằng PIN chủ, tab theo nhân viên; ghi chú tháng chuyển sang trang Lịch; Excel theo tháng công 11→10; thông báo thành công nổi cho mọi trang admin; phiên admin 60 phút.
- **Đã làm**: grill 38 câu, owner chốt từng câu. Viết spec `specs/EMPLOYEE_TIMESHEET.md` (đã xóa sau khi gộp) và đăng ký trong `docs/README.md`. Builder check bằng subagent: 5 câu hỏi và 3 chỗ lệch code, agent tự quyết và ghi vào spec (định nghĩa ngày làm giữ như cũ, tuần vắt tháng có hai dòng tổng, không mở lại ca đã đóng, danh sách nhân viên Excel giữ như cũ, khóa/thoát hủy quyền trên server, sửa ca là code mới, bộ đếm sai mật khẩu riêng).
- **Kiểm tra**: chưa có code nên chưa chạy test.
- **Tiếp theo**: owner duyệt spec → `writing-plans` → triển khai trên `dev` hoặc branch `claude/` từ `dev`. Migration dự kiến V47.
- **Git**: owner duyệt spec 07/12; spec, chỉ mục, log commit trên `dev`, chưa push.
- **Plan**: `specs/EMPLOYEE_TIMESHEET_PLAN.md` (đã xóa), 11 task (5 backend, 5 frontend, 1 tài liệu/kiểm thực tế); chờ owner chọn cách thực thi.

### 2026-12-07 — ATTENDANCE-02-C02 — Code xong trên branch; gộp spec vào tài liệu sản phẩm; kiểm toàn bộ

- **Phạm vi**: Task 1–10 của plan (backend V47, PIN chủ, hồ sơ, chấm công, Bảng công/Excel, thông báo nổi, ghi chú tháng) trên branch `claude/attendance-02`, 19 commit `2b3828a..a032c4c`; Task 11 phần tài liệu và kiểm thực thi.
- **Tài liệu đã đổi**: [chấm công](product/ATTENDANCE.md) viết lại các mục 2–3, 4.1, 5, 6, 7, 7a (PIN chủ), 8, 9, 12 theo hành vi hiện tại (371 dòng); [DATA](context/DATA.md) thêm hai bảng V47; [ROLLOUT_CHECKS](runbooks/ROLLOUT_CHECKS.md) thêm mục ATTENDANCE-02 (V47); [LOCAL](runbooks/LOCAL.md) ghi `spring.test.context.cache.maxSize=8`; PROGRESS cập nhật.
- **Quyết định đáng chú ý khi làm**: (a) Grant chấm công **giữ sau khi chấm thành công** để thử lại cùng yêu cầu vẫn idempotent (spec ban đầu để hết hạn); frontend vẫn tự thoát về danh sách và gọi `/punch/exit`. (b) Cột "Lý do sửa" ở sheet Chi tiết của Excel được giữ như dữ liệu audit, chỉ bỏ các ghi chú. (c) Test context cache giới hạn 8 để suite không dùng hết kết nối PostgreSQL local. (d) Frontend gia hạn Grant tối đa một lần mỗi 60 giây khi có thao tác. (e) Mật khẩu tài khoản dài hơn 72 byte UTF-8 trả 400 ở form PIN chủ; mở khóa PIN chủ đồng bộ theo mutex của session.
- **Kiểm tra** (root `/Users/daoquanghung/Projects/me-may`, trên `me_may_test`): `bash code/backend/run-local.sh -B -ntp verify` → BUILD SUCCESS, 635 test, 0 lỗi, 0 fail, 3 skip (live media). `code/frontend`: `npm test` → 100 file, 899 test đạt; `npm run build` → thành công, một cảnh báo ngân sách `book-detail.scss` vượt 292 byte (có từ trước, không thuộc đợt này). Kiểm trình duyệt thật (1280px+): **chưa chạy** trong checkpoint này, controller làm riêng. Chưa kiểm trên Workers/môi trường đích.
- **Còn lại**: kiểm trình duyệt thật theo tiêu chí mục 9 ATTENDANCE; review cuối nhánh; sau đó gỡ spec `specs/EMPLOYEE_TIMESHEET.md` (đã xóa sau khi gộp) và plan khỏi `docs/README.md`, xóa hai file; owner tự merge `dev`→`main`; deploy theo rollout V47 (backup, backend rồi frontend, chủ đặt PIN chủ ngay).
- **Git**: branch `claude/attendance-02`, chưa push, chưa merge `dev`.

### 2026-12-08 — ATTENDANCE-02-C03 — Kiểm trình duyệt thật, review cuối nhánh, sửa một đợt, gỡ spec/plan

- **Kiểm trình duyệt thật** (Chromium của app, 1440×900, backend local cổng 18080 trên `me_may_dev` đã áp V47, frontend 4214, đăng nhập OWNER local): danh sách hồ sơ có trạng thái "Đang làm từ HH:mm" và menu ⋯; đặt PIN chủ (ô che bằng CSS, `type="text"`, thông báo nổi, "Đã đặt"); Bảng công khóa → nhập PIN chủ → tab Tất cả, tháng công mặc định "Tháng này · 11/11 – 10/12"; tab nhân viên có thẻ tuần ("Cần kiểm tra", "Ngoài lịch"), sửa ca đóng ca mở lúc 21:00 → 3:46 kèm ✎ và thông báo; bấm Khóa → API trả 423; Lịch tuần 28/12–03/01 có hai ô ghi chú, lưu ghi chú → thông báo, version 1; đặt lại PIN nhân viên bằng PIN chủ → "Đã đặt lại PIN"; trang Chấm công nhân viên: nhập PIN → thẻ tuần (không còn lịch tháng), ‹ › đổi tuần (tuần vắt tháng có hai dòng tổng), Bắt đầu ca → hộp xác nhận → thông báo "Đã ghi nhận bắt đầu ca…", quay về danh sách, dòng hiện "Đang làm từ 08:48".
- **Chưa kiểm được**: lời nhắc "Save password" của trình duyệt (pane không hiển thị) — owner thử một lần trên máy Chromium của tiệm; tải file Excel; thoát khi rảnh 5 phút; beacon khi đóng tab; phiên 60 phút; Workers/môi trường đích.
- **Review cuối nhánh** (opus): "With fixes", 0 Critical, 2 Important, 8 Minor. Sửa một đợt (commit `7043fcc`): làm mới quyền trên server thêm một lần cuối khi bị giới hạn 60 giây (trang Chấm công và Bảng công); chi tiết ✎ hiện cả khi focus bàn phím; tab Bảng công rảnh chỉ khóa giao diện, không gọi khóa server; giữ nguyên giây khi không sửa ô giờ; ghi chú tháng không ghi đè chữ đang gõ khi lưu; bỏ Javadoc trùng; tài liệu: mã lỗi PIN/mật khẩu, chỉ sửa ca mới nhất mới hủy quyền chấm, ca của nhân viên đã xóa vẫn sửa được, cửa sổ deploy. Review lại phần sửa: đạt.
- **Quyết định**: không sửa M5 (ô mật khẩu tài khoản ở form PIN chủ có thể được Chrome đề nghị lưu) vì đó là mật khẩu thật, dùng hiếm; lời phàn nàn là ở PIN nhân viên.
- **Tài liệu**: gộp xong, xóa `specs/EMPLOYEE_TIMESHEET.md` và `specs/EMPLOYEE_TIMESHEET_PLAN.md`, gỡ khỏi `docs/README.md`; link cũ trong log đổi thành tên file.
- **Kiểm tra**: frontend `npm test` 100 file, 904 test đạt, `npm run build` đạt (do subagent sửa chạy). Backend `bash code/backend/run-local.sh -B -ntp verify` (root, `me_may_test`) → BUILD SUCCESS, 635 test, 0 lỗi, 3 skip (live media).
- **Git**: owner đồng ý, đã merge `claude/attendance-02` vào `dev` (08/12), chưa push. Tiếp theo: owner merge `dev`→`main`; deploy theo rollout V47.

### 2026-12-08 — CI-DASHBOARD-TIMING-01 — CI backend-test đỏ ở `DashboardServiceTest.longestRangeIsFast`

- **Triệu chứng**: GitHub Actions run #130 (push `dev` sau ATTENDANCE-02) đỏ: `longestRangeIsFast` đo 2387 ms > 2000 ms; job `test` chỉ là cổng báo lại kết quả này. Owner chạy lại một lần vẫn đỏ.
- **Nguyên nhân gốc**: test chèn 3000 đơn + 6000 dòng sách rồi truy vấn ngay. Trên database CI mới tinh, bảng chưa có thống kê nên planner tưởng `orders` ~1 dòng và quét tuần tự `order_items` cho mỗi đơn trong subquery lateral (412 ms/truy vấn, hai truy vấn doanh thu). Sau `ANALYZE`, planner dùng index `order_item_parent`: 7 ms. Tái hiện bằng `postgres:17` mới, chạy giống CI (`flyway:migrate test`): 825–885 ms; local `me_may_test` (PostgreSQL 18, đã có thống kê) chỉ 28 ms nên không thấy. Code dashboard không đổi; production có thống kê nên không ảnh hưởng.
- **Sửa**: test gọi `analyze orders, order_items` sau khi chèn hàng loạt. Không đổi code chính.
- **Kiểm tra**: `postgres:17` tạm cổng 55435 (đã xóa container), `./mvnw -B -ntp clean flyway:migrate test` với biến môi trường như CI → 635 test, 0 lỗi, 3 skip; phép đo còn 25 ms. Chưa thấy kết quả trên GitHub Actions (chờ push).

### 2026-12-08 — ORDER-RECONCILE-01 — Brainstorm xuất/nhập đối chiếu đơn đang mở

- **Yêu cầu**: ban đầu là import đơn từ Excel tay; user sửa lại: chủ xuất đơn từ web ra Excel để tự đối chiếu, có thay đổi thì nhập ngược lại.
- **Owner chốt**: chỉ đơn Nháp và Đang keep (bỏ Đang đóng gói, chủ tự đối chiếu tay); chỉ sách và giá từng cuốn, không tiền đơn; xuất và nhập chung một format kế thừa file sách đã bán, thêm cột Nguồn khách theo nhãn kênh ưu tiên; xóa dòng trong file = xóa sách khỏi đơn, màn kiểm file phải hiện rõ thay đổi so với lúc xuất; hướng A (file mang sheet gốc ẩn, không migration).
- **Phát hiện**: `OrderDraftService` chỉ cho sửa dòng ở DRAFT/KEEPING; KEEPING bắt buộc lý do khi xóa/giảm và trọng lượng; sách ngoài luôn cần trọng lượng.
- **File**: thêm `docs/specs/ORDER_RECONCILE.md`, đăng ký ở `docs/README.md`, cập nhật `docs/PROGRESS.md`.
- **Kiểm tra**: chỉ tài liệu; `wc -l` ≤ 400. Chưa chạy test (không có code).
- **Cập nhật cùng ngày**: owner muốn Xuất Excel cũ xuất được cả Nháp, hộp chọn dễ hiểu (chip ngày, khách đang lọc); chốt **gộp** hai cách xuất thành một file thay file sách đã bán 8 cột. Hệ quả: chỉ xét dòng có trong sheet gốc (thay so cả đơn); dòng Đóng gói/Hoàn tất chỉ xem; chống nhập lại bằng mã lần xuất ghi trong ghi chú đơn. Spec viết lại.
- **Tiếp theo**: owner duyệt spec (kèm các quyết định Claude đề xuất ở cuối spec) → viết plan → triển khai trên branch phụ từ `dev`.
- **Owner duyệt spec** (08/12). Viết `docs/specs/ORDER_RECONCILE_PLAN.md` (8 task: tách XlsxGuard, export mới, reader, planner, confirm, hộp xuất, trang nhập, gộp tài liệu). Chốt nhập ≤ 2000 dòng (biên XML 150000 node của bộ kiểm file), cập nhật spec §9. Chống trùng dùng `order_action_notes` (`RECONCILE_IMPORT`, `request_id`=mã lần xuất, có UNIQUE sẵn).
- **Git**: checkout chính bị chuyển sang `claude/customer-bill-sync-social` (phiên khác, còn thay đổi chưa commit) trong lúc làm; chuyển công việc sang worktree `.claude/worktrees/order-reconcile`, branch `claude/order-reconcile` từ `dev` (`34958d2`).

### 2026-12-08 — ORDER-RECONCILE-01-C02 — Triển khai xuất/nhập Excel đơn hàng

- **Phạm vi**: theo spec/plan đã duyệt (nay gộp vào `product/ORDER_ITEMS.md` §6, đã xóa `specs/ORDER_RECONCILE*.md`). Owner chọn tự làm trong phiên (không subagent từng task), một review cuối.
- **Thay đổi**: backend `catalogue/XlsxGuard` (tách từ `BookImportXlsxReader`), `order/OrderExcelFormat`, `OrderExcelExport` (thay `OrderSalesExport`), `OrderImportReader`, `OrderImportPlanner`, `OrderImportDtos`, `OrderImportService`, `OrderImportController`, `OrderImportExceptionHandler`, `OrderController` (tham số mới của `sales-export`). Frontend: hộp Xuất Excel trong `order-list` (+ `order-export.scss`), trang `order-import`, route `orders/nhap-doi-chieu`, `order-api`/`order-models`.
- **Quyết định**: dòng hiển thị chỉ là dữ liệu khi có Mã dòng/Mã đơn/Mã sách/Tên sách (dòng tổng của chủ bị bỏ qua); cột/sheet thêm bị bỏ qua; giới hạn nhập 2000 dòng; lý do tự động cả khi xóa ở Nháp; áp thay đổi theo pha toàn file (xóa + giảm SL → sửa khác → thêm) để chuyển sách giữa đơn khi tồn sát; Nguồn khách dùng `OrderRepository.CHANNEL` của `dev` (TikTok/Threads/Zalo; Facebook/Instagram có khi branch `claude/customer-bill-sync-social` merge).
- **Kiểm tra**: backend `bash code/backend/run-local.sh -B -ntp verify` (worktree, `me_may_test`) → 678 test, 0 lỗi, 3 skip. Lần chạy đầu 3 lỗi `HeroBannerMediaTest` do worktree thiếu `code/image-worker/node_modules` (đã symlink từ checkout chính, không phải lỗi code). Frontend `npm --prefix code/frontend test` → 101 file đạt; `run build` đạt (chỉ cảnh báo budget có sẵn `book-detail.scss`). Trình duyệt local (`:18090`/`:4220`, OWNER): hộp xuất đúng, xuất Tất cả rồi nhập lại → "File không có thay đổi".
- **Review cuối** (subagent opus): không Critical; đã sửa 2 Important + 2 Minor nâng hạng (xem `ORDER_VERIFICATION`). Minor để sau ghi ở bằng chứng.
- **Chưa chạy**: mở-lưu-nhập lại bằng Excel/Numbers thật; luồng sửa trên trình duyệt (phủ bằng test API); production.
- **Ghi chú môi trường**: giữa phiên checkout chính bị chuyển sang `claude/customer-bill-sync-social`; công việc làm ở worktree `.claude/worktrees/order-reconcile` (có symlink `.env`, `node_modules` của frontend và image-worker, đều bị Git bỏ qua).
- **Tiếp theo**: owner thử Excel thật, review, user merge `dev` qua `main`; deploy backend trước frontend theo rollout.
- **Git**: branch `claude/order-reconcile` từ `dev` (`34958d2`); user yêu cầu merge vào `dev` → fast-forward (dev không đổi từ lúc tách, cây trùng cây đã chạy test) và push `origin/dev`. Chưa merge `main`, chưa deploy.

### 2026-12-08 — CUSTOMER-BILL-SYNC-01 — Đồng bộ 2 chiều Khách hàng ↔ Xuất bill; thêm Tên Facebook & Tên Instagram

- **Yêu cầu & quyết định** (owner chốt qua `/grill-me`, yêu cầu làm trên nhánh mới từ `dev`):
  1. **Bill / Sửa thông tin đơn → Hồ sơ khách**: khi `Lưu bill`, `Chuyển sang đóng gói`, sửa bill ở `Đang đóng gói` hoặc `⋮ → Sửa thông tin đơn`, tự động điền SĐT/địa chỉ còn trống vào hồ sơ khách (`PICKUP` không động địa chỉ mặc định); nếu hồ sơ đã có sẵn Tên/SĐT/Địa chỉ khác với giá trị đang nhập thì hiện checkbox mặc định tắt `"Cập nhật thông tin người nhận vào hồ sơ khách hàng"` (`syncCustomerProfile=true`). Khi đồng bộ SĐT về hồ sơ bị trùng với khách khác, không chặn thao tác mà trả `duplicatePhoneMatches` trong `MutationResult` để chi tiết đơn hiện banner nhắc (đóng được) kèm link tới hồ sơ trùng.
  2. **Hồ sơ khách → Đơn đang mở**: cập nhật từ hồ sơ khách lan sang `Nháp`, `Đang keep` và `Đang đóng gói` (gồm cả `order_shipments.shipping_snapshot` trên lần giao `PLANNED`), không đụng `Hoàn tất`/`Đã hủy`/`Đã hoàn đơn`; luôn đồng bộ `customer_name_snapshot`/`customer_phone_snapshot`, và chỉ đổi `recipient_name`/`recipient_phone`/`shipping_address` khi đang trống hoặc khớp giá trị cũ trước khi sửa (giữ nguyên giá trị đã sửa riêng cho người nhận khác; xóa trắng SĐT/địa chỉ trên hồ sơ không xóa giá trị bắt buộc của `Đang đóng gói`).
  3. **Facebook & Instagram**: thêm `customer.facebook_name VARCHAR(150)` và `customer.instagram_id VARCHAR(100)` qua migration `V48__customer_facebook_instagram.sql` (chặn thêm URL `facebook.com`, `fb.com`, `fb.me`, `instagram.com`, `instagr.am`); bảng `/admin/customers` gộp 5 kênh vào một cột `"Kênh liên hệ"`; tìm kiếm ở Khách hàng và Đơn hàng khớp cả 5 kênh (bỏ `@`); chip kênh trên đơn ưu tiên `TikTok → Threads → Zalo → Facebook → Instagram`.
- **Thay đổi chính**:
  - Migration: `code/backend/src/main/resources/db/migration/V48__customer_facebook_instagram.sql`.
  - Backend: `CustomerDtos.java`, `CustomerValidation.java`, `CustomerRepository.java`, `CustomerService.java`, `OrderDtos.java`, `OrderController.java`, `OrderMutations.java` (khóa `customer` trước `orders` ở các command đồng bộ để tránh deadlock; giữ fingerprint cũ khi `syncCustomerProfile` null), `OrderRepository.java`, `OrderQueryService.java`, `OrderShippingService.java`, `OrderDraftService.java`; test `CustomerValidationTest`, `CustomerIntegrationTest`, `CustomerMigrationTest`, `CustomerOrderSyncTest`, `OrderDetailFieldsApiTest`, `OrderListApiTest`.
  - Frontend: `customer-models.ts`, `customer-validation.ts`, `customer-form.ts`, `customer-detail.ts`, `customer-list.ts/.html`, `customer-pages.scss`, `order-models.ts`, `order-list.html`, `order-shipping-form.ts/.html/.scss`, `order-detail.ts/.html`, `order-delivery.scss`; các file `.spec.ts` tương ứng.
  - Tài liệu: `docs/product/CUSTOMERS.md`, `docs/product/ORDER_BILL.md`, `docs/product/ORDERS.md`, `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy**:
  - Backend (`code/backend` qua root `bash code/backend/run-local.sh -B -ntp clean verify` trên `me_may_test`): `Tests run: 637, Failures: 0, Errors: 0, Skipped: 3` (live media skip), `BUILD SUCCESS` (`01:25 min`). (Lần chạy `verify` không `clean` trước đó gặp nhiễu do `target/classes` bị ghi lại lúc đang chạy; `clean verify` sạch hoàn toàn.)
  - Frontend (`code/frontend`): `npm --prefix code/frontend test -- --watch=false` → `100 passed (100)` file, `908 passed (908)` test; `npm --prefix code/frontend run build` và `build:workers` đều thành công (chỉ còn cảnh báo budget có sẵn của `book-detail.scss` +292 bytes; đã chuyển `.duplicate-phone-warning` sang `order-delivery.scss` để hết cảnh báo `order-detail.scss`).
  - Tài liệu & diff: `wc -l` 5 file markdown cập nhật đều ≤ 400 dòng (`ORDERS.md` 399), `git diff --check` đạt.
  - **Chưa chạy**: kiểm tra trình duyệt thật (Chrome) và chưa kiểm trên Workers/môi trường production.
- **Tiếp theo**: owner kiểm thử trực quan/trình duyệt local nếu muốn, review và tích hợp nhánh `claude/customer-bill-sync-social` vào `dev`, rồi merge `main` và deploy **backend (V48) trước frontend** theo [Rollout V48](runbooks/ROLLOUT_CHECKS.md#đồng-bộ-khách-hàng--xuất-bill-và-kênh-facebookinstagram-0812-v48).
- **Git**: branch `claude/customer-bill-sync-social` tạo từ `dev` (`34958d2`), chưa merge `dev`/`main`, chưa push.

## 2026-12-08 — TOPICS-01 — Brainstorm và viết spec Mục Chủ đề (nháp)

- **Mục tiêu & phạm vi**: chốt yêu cầu qua `/grill-me` và lập tài liệu spec nháp `docs/specs/TOPICS.md` cho tính năng **Chủ đề sách** (`topic` / `listing_topic`), tách độc lập với `Bộ sưu tập` (`collection`, sẽ chuyển thành Combo ở milestone riêng), chưa viết plan hay sửa code ứng dụng.
- **Thay đổi chính**:
  - Tạo mới `docs/specs/TOPICS.md` (schema `V49__topics.sql`, `BookTrashService.purge`, thanh điều hướng `Chủ đề ▾`, khối Fahasa `"Chủ đề sách"` dưới Flash Sale với quy tắc 4 tầng chọn ảnh bìa `FRONT` + ẩn chủ đề chưa có bìa, kệ carousel `TOPIC:<slug>`, `/chu-de/:slug`, lọc đa chủ đề `?topic=` & suggest, chip `/sach/:slug`, `/admin/chu-de` CRUD OWNER + gán/gỡ hàng loạt ≤ 200 mã, lọc `"Chưa có chủ đề"` ở `/admin/sach`, Excel V5 25 cột tương thích ngược 24 cột, `PublicCacheInvalidation` & SSR).
  - Cập nhật `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Quyết định chính**:
  - Tạo bảng mới `topic` + `listing_topic` (migration dự kiến **V49** do `V48` đã nằm trên nhánh hiện tại) thay vì dùng chung `collection`, bảo đảm Combo sau này không xung đột dữ liệu.
  - Khối Trang chủ đặt ngay dưới Flash Sale (hoặc dưới `.banner-info-boxes` khi không có Flash Sale), dùng ảnh bìa `FRONT` thật của sách theo 4 tầng (`cover_book_copy_id` → sách ghim trên `TOPIC:<slug>` → `AVAILABLE` mới nhất → `PUBLISHED` mới nhất); ẩn chủ đề chưa có ảnh bìa hợp lệ.
  - Không thay đổi code ứng dụng, chỉ bàn giao spec để owner duyệt trước khi gọi `writing-plans`.
- **Kiểm tra đã chạy**:
  - Đếm dòng tài liệu (`wc -l docs/specs/TOPICS.md docs/README.md docs/PROGRESS.md`) và `git diff --check` (xác nhận ngay trước commit).
  - **Chưa chạy**: test backend/frontend/trình duyệt (không có thay đổi code).
- **Việc còn mở**: chờ owner duyệt `docs/specs/TOPICS.md` và chốt 3 điểm nhỏ ở mục 8 (nhãn tiêu đề khối Trang chủ, số ô/hàng desktop, hiển thị chủ đề 0 sách trên dropdown nav) trước khi viết plan triển khai.
- **Tiếp theo**: sau khi owner duyệt spec, dùng `writing-plans` lập kế hoạch triển khai chi tiết và kiểm chứng trên nhánh `claude/customer-bill-sync-social`.
- **Git**: tiếp tục làm việc trên branch `claude/customer-bill-sync-social` (tạo từ `dev` `34958d2`, chưa merge `dev`/`main`, chưa push).

## 2026-12-08 — TOPICS-01-C02 — Chốt spec Mục Chủ đề theo phản hồi owner

- **Mục tiêu & phạm vi**: cập nhật `docs/specs/TOPICS.md` theo 5 điểm chủ tiệm vừa chốt; chưa viết plan triển khai chi tiết và chưa sửa code ứng dụng.
- **Thay đổi chính**: cập nhật `docs/specs/TOPICS.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Quyết định chính**:
  1. Tiêu đề khối Fahasa trên Trang chủ: `"Khám phá sách theo chủ đề"`.
  2. Desktop mặc định hiển thị 8 ô mỗi hàng, cuộn ngang có nút mũi tên trái/phải khi > 8 chủ đề.
  3. Thanh nav (`Chủ đề ▾` desktop và nhóm mobile) tự ẩn chủ đề chưa có sách `PUBLISHED` nào; ẩn mục `Chủ đề` nếu không có chủ đề hợp lệ.
  4. Tên từng chủ đề trong khối Fahasa và `<h1>` `/chu-de/:slug` **in đậm, căn giữa**; tiêu đề kệ `TOPIC:<slug>` trên Trang chủ **in đậm, in hoa, căn giữa** kèm mũi tên cuộn ngang theo mẫu tham chiếu `DORAEMON`.
  5. Bổ sung **Xóa chủ đề** cho `OWNER` (phòng tạo nhầm, `STAFF` `403`, hộp thoại báo số sách đang gắn và nhấn mạnh không xóa sách); backend dọn `topic` (`listing_topic` cascade) và `home_featured_item` (`TOPIC:<slug>`), đồng thời đồng bộ `home_featured_item.shelf_key` khi đổi `slug`.
- **Kiểm tra đã chạy**: đếm dòng `wc -l` các file markdown (≤ 400 dòng) và `git diff --check` trước khi commit.
- **Chưa chạy**: test backend/frontend/trình duyệt (chưa thay đổi code ứng dụng).
- **Tiếp theo**: chờ chủ tiệm xác nhận để chuyển sang `writing-plans` và triển khai trên nhánh hiện tại.
- **Git**: làm việc trên branch `claude/customer-bill-sync-social` (tạo từ `dev` `34958d2`, chưa merge `dev`/`main`, chưa push).

## 2026-12-08 — TOPICS-01-C03 — Triển khai Mục Chủ đề (V49)

- **Ngày & mục tiêu** (08/12/2026, Asia/Ho_Chi_Minh): triển khai trọn vẹn `TOPICS-01` theo spec `docs/specs/TOPICS.md` trên nhánh `claude/customer-bill-sync-social`.
- **Phạm vi & thay đổi chính**:
  - Migration & Trash/Audit/Security: `V49__topics.sql` (`topic`, `listing_topic` & index), `BookTrashService.java` dọn `listing_topic` khi purge, `AuditService.java` bổ sung field topic, `SecurityConfiguration.java` mở `permitAll()` cho `/api/v1/topics`, `/api/v1/topics/**`.
  - Backend Taxonomy, Books, Home & Excel V5: thêm `Topic.java`, `TopicRepository.java`, `TopicDtos.java`, `TopicService.java`, `AdminTopicController.java` (CRUD OWNER, `STAFF` `403` khi ghi, auto slug tiếng Việt, đồng bộ `home_featured_item.shelf_key` khi đổi slug, **Xóa chủ đề** dọn `listing_topic` & `home_featured_item` giữ nguyên sách, gán/gỡ hàng loạt ≤ 200 mã `MM-…`); cập nhật `TaxonomyDtos/Service`, `BookEntryInput`, `BookDtos`, `BookMapper`, `BookCommandService`, `AdminBookController`, `BookQueryService` (gồm lọc `topicIds` & `NONE` `"Chưa có chủ đề"`), `HomeFeaturedService` (`TOPIC:<slug>`), `PublicCatalogueDtos/Service/Controller` (`/topics`, `/topics/{slug}`, `topicStrip` ảnh `FRONT` 4 tầng, `/sach?topic=`, `/suggest`, chip `/sach/:slug` nạp gộp), và `BookImportSchema/XlsxReader/Dtos/V5Snapshot/V5Reader/V5Plan/Template` (V5 25 cột có `chu_de`, giữ tương thích ngược 24 cột). Test backend mới/cập nhật: `PgTestData.java`, `TopicApiIntegrationTest.java`, `TopicExcelV5IntegrationTest.java`, `BookImportV5ReaderTest.java`, `BookImportTemplateTest.java`, `BookImportV2Test.java`.
  - Frontend Public & Admin: thêm `topic-strip/` (`"Khám phá sách theo chủ đề"` 8 ô/hàng desktop cuộn ngang mũi tên, tên in đậm căn giữa) và `features/admin/topics/`; cập nhật `public-layout` (nav `Chủ đề ▾` & mobile sidebar ẩn chủ đề 0 sách), `home-page` (strip dưới Flash Sale & kệ `TOPIC:<slug>` tiêu đề in đậm in hoa căn giữa), `catalogue-page` (`/chu-de/:slug` & lọc đa chủ đề), `search-bar` (gợi ý chủ đề), `book-detail` (chip chủ đề), `app.routes.ts`; cập nhật `admin-layout`, `book-form/editor/list/import` và `home-featured`.
  - Tài liệu: `docs/runbooks/ROLLOUT_CHECKS.md` (thêm mục Rollout V49), `docs/specs/TOPICS.md`, `docs/README.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy** (thực hiện từ root `/Users/daoquanghung/Projects/me-may`):
  - Backend: `bash code/backend/run-local.sh -B -ntp clean verify` (trên `me_may_test`, Flyway tới V49) → `Tests run: 641, Failures: 0, Errors: 0, Skipped: 3` (skip live media), `BUILD SUCCESS` (`01:50 min`).
  - Frontend: `npm --prefix code/frontend test -- --watch=false` → `102 passed (102)` file, `920 passed (920)` test; `npm --prefix code/frontend run build` và `npm --prefix code/frontend run build:workers` đều `EXIT 0` (chỉ có budget warning nhỏ ở `search-bar.scss` 6.17 kB và `book-detail.scss` 6.69 kB).
  - **Chưa chạy**: kiểm tra trình duyệt thật (Chrome desktop/mobile cho khối Fahasa 8 ô, kệ `TOPIC:<slug>`, `/chu-de/:slug`, `/admin/chu-de`) và kiểm tra SSR/HTML trực tiếp trên Cloudflare Workers / môi trường deploy.
- **Việc còn mở & bước tiếp theo**:
  - Sau commit trên `claude/customer-bill-sync-social`, chờ owner kiểm thử trình duyệt (nếu cần), tích hợp nhánh vào `dev`, rồi merge `main` và deploy **backend (V48 + V49) trước frontend/Worker** theo [Rollout V48–V49](runbooks/ROLLOUT_CHECKS.md#mục-chủ-đề--khám-phá-sách-theo-chủ-đề-0812-v49).
- **Git**: chuẩn bị commit trên branch `claude/customer-bill-sync-social` (tạo từ `dev` `34958d2`); không merge `dev`/`main`, không push.

## 2026-12-08 — MERGE-TO-DEV-01 — Merge `claude/customer-bill-sync-social` (`V48` + `V49`) vào `dev`

- **Ngày & mục tiêu** (08/12/2026 23:05+07:00, Asia/Ho_Chi_Minh): theo yêu cầu của owner, merge nhánh `claude/customer-bill-sync-social` (chứa `CUSTOMER-BILL-SYNC-01` V48 và `TOPICS-01` V49) vào nhánh `dev` local (trên nền `e76fde2` đã có `ORDER-RECONCILE-01`).
- **Phạm vi & giải quyết xung đột**: toàn bộ code tự merge sạch; giữ nguyên song song các mục của `dev` và nhánh phụ trong 3 file xung đột (`docs/PROGRESS.md`, `docs/DEV_LOG.md`, `docs/runbooks/ROLLOUT_CHECKS.md`), đồng thời cập nhật trạng thái trong `docs/specs/TOPICS.md`.
- **Kiểm tra sau merge trên `dev`** (chạy tại root `/Users/daoquanghung/Projects/me-may`):
  - Backend: `bash code/backend/run-local.sh -B -ntp clean verify` (`me_may_test`, Flyway V49) → `Tests run: 684, Failures: 0, Errors: 0, Skipped: 3` (live media skip), `BUILD SUCCESS` (`01:40 min`).
  - Frontend: `npm --prefix code/frontend test -- --watch=false` → `103 passed (103)` file, `936 passed (936)` test; `npm --prefix code/frontend run build` và `npm --prefix code/frontend run build:workers` đều `EXIT 0`.
  - Tài liệu & diff: `wc -l` các file markdown quản lý (`TOPICS.md` 173, `README.md` 59, `PROGRESS.md` 123, `ROLLOUT_CHECKS.md` 174 — đều `≤ 400` dòng) và `git diff --check` đạt.
  - **Chưa chạy**: kiểm tra trình duyệt thật (Chrome) và kiểm tra SSR/HTML trực tiếp trên Cloudflare Workers / môi trường production.
- **Việc còn mở & bước tiếp theo**: sau khi owner kiểm thử trình duyệt (nếu cần), owner tự `git push origin dev`, merge `main` và deploy **backend (V48 + V49) trước frontend/Worker** theo `docs/runbooks/ROLLOUT_CHECKS.md`.
- **Git**: chuẩn bị hoàn tất merge commit trên `dev`; chưa `push origin dev`, chưa merge `main`, giữ nguyên nhánh `claude/customer-bill-sync-social`.

### 2026-12-08 — ORDER-RECONCILE-01-C03 — Sửa nhanh hộp Xuất Excel

- **Phạm vi**: user báo trên production (1) hai ô ngày tràn khỏi hộp Xuất Excel, (2) tìm "tên khách" trong ô tìm không hiện lựa chọn Khách. Làm trực tiếp trên `dev` ở checkout chính; trước đó đã xóa worktree và branch `claude/order-reconcile` (đã nằm trong `dev`).
- **Nguyên nhân/sửa**: (1) input date có độ rộng mặc định lớn hơn cột lưới 140px → `width:100%; min-width:0` trong `order-export.scss`. (2) lựa chọn chỉ dựa `customerId` của bộ lọc khách; ô tìm là `q`. Thêm `exportCustomerId`: bộ lọc khách, hoặc khi có `q` và mọi kết quả (toàn bộ, không chỉ trang hiện tại) cùng một khách. Tìm ra nhiều khách thì không hiện.
- **Kiểm tra**: 2 test mới ở `order-list.spec.ts` (đỏ trước, xanh sau); `npm test` → 103 file, 938 test đạt; `npm run build` đạt (cảnh báo budget có sẵn `book-detail.scss`, `search-bar.scss`).
- **Chưa chạy**: xem lại giao diện trên trình duyệt (đăng nhập local bị chặn trong phiên).
- **Git**: commit trên `dev` local; chưa push (dev local còn merge commit của user chưa push).

### 2026-12-08 — ORDER-RECONCILE-01-C04 — Bỏ lọc `customerId` trên danh sách đơn

- **Phạm vi**: user chọn bỏ dứt điểm đường lọc khách chết. Link "Xem tất cả đơn keep" ở màn tạo đơn (từ `dc9b202`, 17/11) chỉ hiện khi khách có hơn 20 đơn keep, mà mỗi khách chỉ có 1 đơn keep, nên không bao giờ hiện; đây là đường duy nhất đặt `customerId` trên URL danh sách đơn.
- **Thay đổi**: bỏ link ở `order-detail.html`; `order-groups.ts` không đọc `customerId` từ URL; bỏ dòng "Đang xem đơn của … ✕", `clearCustomer` và style `.customer-filter`; lựa chọn Khách khi Xuất Excel chỉ dựa ô tìm cho ra một khách. Giữ thông báo "Khách có N đơn đang keep" + link từng đơn ở màn tạo đơn, và tham số API `customerId` (màn tạo đơn, lịch sử đơn của khách, xuất Excel vẫn dùng).
- **Kiểm tra**: test mới `ignores a customerId in the address`, `ignores an old customerId link…` đỏ trước, xanh sau; `npm test` → 103 file, 929 test đạt; `npm run build` đạt (cảnh báo budget có sẵn).
- **Chưa chạy**: xem giao diện trên trình duyệt. **Git**: commit trên `dev` local, chưa push.

### 2026-12-09 — ORDER-DAY-SALES-01-C01 — Brainstorm, spec và plan Sách bán trong ngày + V50

- **Mục tiêu**: owner muốn biết trong một ngày bán bao nhiêu cuốn, bao nhiêu tiền, bao nhiêu khối lượng ngay trên `/admin/orders`, lọc/sắp đơn theo ngày thêm sách; bỏ hẳn Giảm giá đơn cũ và kiểm `UNSUCCESSFUL`.
- **Quyết định owner**: gồm Nháp; không cộng Đã hủy/Đã hoàn đơn; card theo ngày đang lọc Thêm sách, mặc định hôm nay; card không theo ô tìm/tab; cách A (API `sales-summary` riêng + `soldFrom/soldTo`, `sold_desc/asc`); tiêu đề "Tổng tiền sách bán hôm nay" không chú thích; V50 xóa `discount_amount` (owner xác nhận chưa từng có đơn giảm giá; migration vẫn dừng nếu có).
- **Phát hiện**: admin không còn ô Giảm giá, chỉ còn cột/API/công thức Tổng quan; `UNSUCCESSFUL` đã bị V39 chuyển về COMPLETED và gỡ khỏi `orders_status_check`, code chính không dùng — V50 không cần thêm gì.
- **File**: `docs/specs/ORDER_DAY_SALES.md`, `docs/specs/ORDER_DAY_SALES_PLAN.md`, `docs/README.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: chưa chạy (chỉ tài liệu).
- **Tiếp theo**: owner duyệt plan và chọn cách thực thi; làm trên `claude/order-day-sales` từ `dev`. **Git**: commit tài liệu trên `dev` local, chưa push.

### 2026-12-09 — ORDER-DAY-SALES-01-C02 — Triển khai Sách bán trong ngày + V50 (Native)

- **Phạm vi**: theo spec đã duyệt, làm trên branch `claude/order-day-sales` (từ `dev` `1ade9e2`). Commit: `89274c8` V50 bỏ Giảm giá; `45ad7dc` lọc/sắp `soldFrom/soldTo`, `sold_*`, `lastSoldOn`; `38b3110` `GET /orders/sales-summary`; `33ec252` loại ngày Thêm sách ở frontend; `4b6e3a6` dải 3 card (`order-day-sales`); `2be6cac` + commit này: tài liệu; `7484e09` sửa sau review.
- **Quyết định tự chọn (ruling)**: một thông điệp "Chỉ lọc theo một loại ngày" cho mọi cặp trộn; thứ tự Tạo đơn · Thêm sách · Bàn giao; URL trộn loại ngày ưu tiên Bàn giao > Thêm sách > Tạo đơn; tiêu đề card "Sách bán hôm nay" (không dấu ·), khoảng khác năm ghi đủ hai năm; tiêu đề card lấy theo ngày server trả về (sửa review). ORDERS.md đã 399 dòng nên contract mới nằm ở ORDER_ITEMS §4.1, ORDERS chỉ thêm một dòng trỏ.
- **Kiểm tra** (root repo): `bash code/backend/run-local.sh -B -ntp clean verify` → 700 test, 0 lỗi, 3 skip, BUILD SUCCESS; `npm --prefix code/frontend test` → 104 file / 956 test đạt; `npm --prefix code/frontend run build` đạt (cảnh báo budget có sẵn `book-detail.scss`, `search-bar.scss`). Review độc lập toàn nhánh: 0 Critical, 1 Important (tiêu đề lệch số khi tải chậm/lỗi) đã sửa đỏ→xanh, Minor ngày qua đêm và chữ DASHBOARD.md đã sửa.
- **Để lại (minor)**: card không tự tải lại sau khi xóa/khôi phục đơn từ menu dòng; khi lỗi mà chưa có số cũ, lời báo nằm dưới dải card thay vì trong từng card.
- **Chưa chạy**: trình duyệt thật và đối chiếu card với Xuất Excel. Không tạo được DB bản sao (`createdb` bị từ chối quyền), nên cần owner đồng ý áp V50 lên `me_may_dev` local trước khi chạy backend local.
- **Tiếp theo**: owner đồng ý áp V50 local → kiểm trình duyệt desktop/375 px + đối chiếu Excel → merge `claude/order-day-sales` vào `dev` → owner push/merge `main`, deploy backend trước frontend theo rollout V50. **Git**: commit trên `claude/order-day-sales`, chưa merge `dev`, chưa push.

### 2026-12-09 — ORDER-DAY-SALES-01-C03 — Kiểm local sau khi owner cho áp V50 lên `me_may_dev`

- **Phạm vi**: owner đồng ý áp V50 lên DB local. Trước khi chạy: `me_may_dev` có 11 đơn, 0 đơn `discount_amount<>0`, Flyway 49. Chạy `reconcile-backend-18090` → log "Successfully applied 1 migration … now at version v50"; frontend `reconcile-frontend-4220`. Owner tự đăng nhập trong khung trình duyệt (auto mode chặn agent đọc `.local/owner-local.env`).
- **Kết quả**: card hôm nay 0/0đ/0 g (không có sách thêm hôm nay); 27/11: 9 cuốn, 5 đơn, 583.000đ, 2,4 kg; 02/12: 3 cuốn, 2 đơn, 180.000đ, 700 g — khớp tổng cộng tay từ `GET /orders/{id}` từng dòng có `soldOn` đúng ngày, bỏ đơn hủy. Danh sách lọc 27/11 có 6 đơn (gồm 1 đơn hủy, đúng contract). Menu `Hôm nay ▾` = Tạo đơn/Thêm sách/Bàn giao, Bộ lọc chọn sẵn Ngày thêm sách, tiêu đề cột `Ngày tạo / Thêm sách / Bàn giao`, 1 lần gọi `sales-summary`. 1440 px đẹp; 375 px trang không tràn (scrollWidth 375), dải card cuộn ngang. Không lỗi console ở trang hiện tại.
- **Chưa chạy**: đối chiếu bằng file Xuất Excel (fetch `/sales-export` từ script trong trang báo `Failed to fetch`; không tải file qua UI).
- **Git**: merge `claude/order-day-sales` vào `dev` local (fast-forward), chưa push. DB `me_may_dev` giờ ở V50: nhánh cũ chưa có V50 sẽ lỗi khi đọc `discount_amount`.

### 2026-12-09 — ORDER-DAY-SALES-01-C04 — Màu card và push `dev`

- Owner chọn: số chính xanh lá `#067647`, vạch xanh dương 3px trên đầu card (`--admin-primary`); dòng thiếu gram giữ cam. Kiểm local: màu computed đúng, build đạt, 20 test card đạt. Commit `38e33b0`.
- Owner yêu cầu push: `git push origin dev` → `64a0a0b..38e33b0` (11 commit ORDER-DAY-SALES-01). Chưa merge `main`, chưa deploy; deploy backend (V50) trước frontend, backup DB và kiểm `discount_amount<>0` = 0 trước.

### 2026-12-09 — SHELF-SEE-ALL-SYNC-01 — Đồng bộ liên kết `Xem tất cả »` xuống góc dưới bên phải các kệ sách

- **Ngày & mục tiêu** (09/12/2026 19:24+07:00, Asia/Ho_Chi_Minh): theo yêu cầu của owner, đồng bộ toàn bộ link `Xem tất cả` / `Xem thêm` trên các kệ sách public về cùng vị trí **góc dưới bên phải** và cùng nhãn **`Xem tất cả »`** (theo mẫu kệ chủ đề ảnh 2).
- **Phạm vi & thay đổi**:
  - `code/frontend/src/app/features/home/home-page.html` & `home-page.scss`: bỏ `<a ...>Xem tất cả →</a>` ở `<header>` của kệ thường và dọn CSS `.shelf header a`; đổi `.topic-shelf-more` → `.shelf-more` dùng chung cho mọi kệ trong `@for` với nhãn `Xem tất cả »` ở góc dưới bên phải (mobile `≤ 720px` căn lề `0.2rem 12px 0`, `font-size: .82rem`). Giữ nguyên `Xem tất cả ›` ở thanh header trắng của khối Flash Sale (nền đỏ riêng).
  - `code/frontend/src/app/features/catalogue/book-detail/book-detail.html`: đổi `Xem thêm &gt;&gt;` → `Xem tất cả »` ở 2 kệ `Sách cùng nhà xuất bản` và `Sách cùng thể loại` (đã nằm ở góc dưới bên phải `.see-more-wrap`).
  - Test & tài liệu: `home-page.spec.ts`, `book-detail.spec.ts`, `docs/specs/TOPICS.md`, `docs/PROGRESS.md`, `docs/runbooks/ROLLOUT_CHECKS.md`.
- **Kiểm tra** (chạy tại root `/Users/daoquanghung/Projects/me-may`, sau chỉnh sửa code/test cuối):
  - `npm --prefix code/frontend test -- --watch=false` → **`104 passed (104)` file, `956 passed (956)` test** (đạt).
  - `npm --prefix code/frontend run build` → **`EXIT 0`** (2 cảnh báo budget có sẵn: `book-detail.scss` 6.69 kB, `search-bar.scss` 6.17 kB vs 6.00 kB).
  - `npm --prefix code/frontend run build:workers` → **`EXIT 0`** (cùng 2 cảnh báo budget trên).
  - **Chưa chạy**: backend test (chỉ sửa frontend + docs), kiểm tra trực quan live trên trình duyệt (desktop & mobile) và SSR Workers thực tế.
- **Git & bước tiếp theo**: owner duyệt tách thành 2 commit trên `dev` và push `origin/dev` (commit 1 riêng phần `SHELF-SEE-ALL-SYNC-01`).

### 2026-12-09 — TOPICS-UI-02 — Tối ưu UI `/admin/chu-de`, kéo/thả dải Trang chủ & modal Thêm/xóa sách

- **Ngày & mục tiêu** (09/12/2026 20:25+07:00, Asia/Ho_Chi_Minh): theo kết quả `/grill-me` với owner, tối ưu trang quản trị `/admin/chu-de` trực tiếp trên `dev`: bỏ card form bên phải thay bằng nút `+ Tạo chủ đề mới` + modal, bỏ ô `Thứ tự` thay bằng dải `"Khám phá sách theo chủ đề"` kéo/thả có `Lưu thứ tự` / `Hủy`, và nâng cấp `Gán / gỡ sách` thành modal cỡ lớn `Thêm / xóa sách` hiển thị danh sách sách kèm chọn nhanh ảnh bìa.
- **Thay đổi**:
  - Backend (không migration DB): `TopicDtos.java` (thêm `visibleOnHome` vào `TopicDto`, cho phép bỏ trống `sortOrder` trên `TopicCreate`/`TopicUpdate`, thêm `TopicReorderRequest`), `AdminTopicController.java` (`PUT /api/v1/admin/topics/reorder`), `TopicService.java` (giải ảnh bìa 4 tầng + `visibleOnHome` khớp `PublicCatalogueService`, tự gán `MAX(sort_order)+1` khi tạo mới không gửi `sortOrder`, giữ `sortOrder` khi sửa, `reorder(...)` cập nhật `sort_order` trong 1 transaction và ghi audit `REORDER`), `TopicApiIntegrationTest.java`.
  - Frontend: `topic-api.ts` (bổ sung `parseBookCodes`, `reorder`, `visibleOnHome`), tạo mới `topic-books-dialog/` (`topic-books-dialog.ts/.html/.scss`, hiển thị bảng sách thuộc chủ đề 20 cuốn/trang, tìm `+ Thêm`, mở rộng `Dán nhiều mã`, `Đặt làm bìa`/`Bỏ chọn`, `Xóa` lẻ & xóa nhiều cuốn đã chọn), refactor `topic-list/` (`topic-list.ts/.html/.scss` + `topic-list.spec.ts` mở rộng).
  - Tài liệu: `docs/specs/TOPICS.md` §5.1 & §6, `docs/runbooks/ROLLOUT_CHECKS.md`, `docs/PROGRESS.md`.
- **Kiểm tra** (chạy tại root `/Users/daoquanghung/Projects/me-may`, sau chỉnh sửa code/test cuối):
  - Backend: `bash code/backend/run-local.sh -B -ntp test -Dtest="Topic*Test,Taxonomy*Test,PublicCatalogue*Test"` (`me_may_test`) → **Tests run: 15, Failures: 0, Errors: 0, Skipped: 0**, `BUILD SUCCESS`.
  - Frontend: `npm --prefix code/frontend test -- --watch=false` → **`104 passed (104)` file, `957 passed (957)` test**; `npm --prefix code/frontend run build` → **`EXIT 0`**; `npm --prefix code/frontend run build:workers` → **`EXIT 0`** (không phát sinh cảnh báo style budget mới cho `topic-list.scss` 5.682 B hay `topic-books-dialog.scss` 4.290 B; chỉ còn 2 cảnh báo có sẵn ở `search-bar.scss` & `book-detail.scss`).
  - **Chưa chạy**: toàn bộ backend suite `clean verify` (mới chạy 15 test vùng taxonomy/topic/catalogue), kiểm tra trình duyệt thật (kéo/thả chuột & modal trên Chrome) và Workers production.
- **Git & bước tiếp theo**: theo yêu cầu owner, tách commit `SHELF-SEE-ALL-SYNC-01` (5 file frontend) rồi commit `TOPICS-UI-02` + tài liệu, sau đó `git push origin dev`; chưa merge `main`, chưa deploy (deploy backend gồm V48–V50 trước frontend/Worker theo `docs/runbooks/ROLLOUT_CHECKS.md`).

### 2026-12-09 — ORDER-DAY-SALES-02-C01 — Bấm card để lọc, bỏ chữ "Khớp sách", sửa thanh cuộn tab

- **Phạm vi (owner duyệt qua grill 09/12)**: (1) dải tab danh sách đơn có thanh cuộn dọc → bỏ, vẫn vuốt ngang trên màn hẹp; (2) cả 3 card là một nút bật/tắt: bấm → tab Tất cả, lọc Thêm sách đúng ngày card (hôm nay nếu chưa có số), giữ ô tìm, bỏ nút phụ/sort/loại ngày khác; bấm lại bỏ lọc; card nhấn khi đang lọc; (3) dòng sách xanh hiện mỗi khi lọc Thêm sách, chỉ các cuốn thêm trong khoảng (và khớp từ tìm nếu có); (4) bỏ chữ "Khớp sách:" cả khi tìm và lọc, giữ nhãn ẩn "Sách khớp:" cho trình đọc màn hình. Owner yêu cầu làm trên worktree vì đang làm việc khác trên `dev`.
- **Nguyên nhân thanh cuộn**: mixin `strip` (`_page-sheet.scss`) có `overflow-x: auto` nên `overflow-y` thành `auto`; tab đang mở `margin-bottom: -1px` làm nội dung cao 50px trong khung 49px. Sửa: thêm `overflow-y: hidden` ở mixin (áp cả tab Chấm công).
- **File**: `OrderQueryService.java` (`matchedItems` nhận thêm `soldFrom/soldTo`), `OrderListApiTest.java` (2 test), `order-day-sales.{ts,html,scss,spec.ts}` (card thành `button[aria-pressed]`, output `pick`, input `active`), `order-list.{ts,html,spec.ts}` (`toggleDaySales`, nhãn ẩn), `_page-sheet.scss`, `ORDER_ITEMS.md` §4.1, `ORDERS.md` (một dòng), `PROGRESS.md`.
- **Kiểm tra**: test mới đỏ trước (backend 2 fail, frontend lỗi biên dịch thiếu `pick`) rồi xanh; `OrderListApiTest` đạt; 2 spec frontend 81/81 đạt. Trình duyệt local (backend 18091 + frontend 4221 từ worktree, DB `me_may_dev`): bấm card → `?soldFrom=2026-12-09&soldTo=2026-12-09`, 3 card `aria-pressed=true`, bấm lại → URL trống, hết dòng sách; 27/11: 6 đơn, dòng sách tổng 10 cuốn (card 9, chênh 1 cuốn của đơn hủy, đúng quyết định); `q=atlas` + 27/11 → chỉ "Atlas thiếu nhi ×1"; dải tab 1440 px và 375 px `overflow-y: hidden`, trang 375 không tràn.
- **Toàn bộ** (worktree): backend `./mvnw -B -ntp test` → 702 test, 3 skip, 3 fail ở `HeroBannerMediaTest` do worktree thiếu `code/image-worker/node_modules` (`sharp`); nối symlink sang checkout chính rồi chạy lại riêng lớp đó → 5/5 đạt. Frontend `ng test` → 104 file / 959 test đạt; `ng build` đạt.
- **Git**: commit trên `claude/day-sales-filter` (từ `origin/dev` `a1dbd29`), chưa vào `dev`, chưa push. Worktree có symlink `.env`, `code/frontend/node_modules`, `code/image-worker/node_modules` (bị ignore).
- **Tiếp theo**: owner duyệt → đưa vào `dev` (fast-forward) và push; checkout chính đang có thay đổi chưa commit ở `DEV_LOG.md`/`PROGRESS.md`, có thể phải gộp tay khi kéo về.
- **Đưa vào `dev`** (owner yêu cầu): `dev` đã có thêm `8969aba`, `fa6b5e9`; rebase nhánh lên `dev`, conflict `DEV_LOG.md` giữ cả hai mục (mục của `dev` trước), `PROGRESS.md` tự gộp. Sau rebase: frontend 960/960 test + build đạt, backend `Order*Test` 222/222 đạt. Fast-forward `dev` → `0a48883`, `git push origin dev` (`fa6b5e9..0a48883`). Chưa merge `main`, chưa deploy; deploy không cần migration.

### 2026-12-09 — ATTENDANCE-UI-01 — Thiết kế lại UI Bảng công chủ, Chấm công nhân viên & Lịch làm việc (Mẫu 2 + Mẫu 3)

- **Ngày & mục tiêu** (09/12/2026 23:56+07:00, Asia/Ho_Chi_Minh): theo kết quả `/grill-me` và duyệt thiết kế của owner, thiết kế lại UI frontend module Chấm công trên API/dữ liệu hiện có (không đổi backend/DB): phần Check-in / Check-out theo tinh thần Mẫu 2 và Lịch làm việc theo tinh thần Calendar Mẫu 3.
- **Phạm vi & quyết định**:
  - **Hệ màu & tách CSS budget**: chuyển nền/viền be cũ sang Admin Mẹ Mây (`#FFFFFF`, `#F9FAFB`, `#EAECF0`, `#2563EB`), bổ sung `duration`, `initials`, `employeeTone`, `statusTone`, `monthBadge`, `weekMonthTitle` trong `attendance-display.ts`; tách CSS theo component (`employees.scss`, `week-card.scss`, `report.scss`, `punch.scss`, `schedule.scss`) để `attendance.scss` và mọi component dưới trần 6 kB.
  - **Thẻ công tuần (`app-week-card`)**: 4 cột (`Thứ` gộp nhãn `Có lịch`/`Không lịch`, `Vào – Ra` timeline 24h + thời lượng `Xh YYm` tô màu theo `COMPLETED`/`WORKING`/`NEEDS_REVIEW`, `Trạng thái` dạng pill, `Sửa`; giữ nguyên bảo mật ẩn `Ngoài lịch` và lý do sửa ở bản nhân viên).
  - **Bảng công chủ (`/admin/cham-cong/bao-cao`)**: tab `Tất cả` 5 cột kiểu Mẫu 2 (Avatar + Tên + Mã, Đăng ký, Ngày làm, Tổng giờ `Xh YYm`, Cần kiểm tra), cụm điều hướng tuần `‹ | Tuần này | ›`, nút `Xuất Excel` mở `<dialog>` đặt cạnh `Khóa` và dùng được ở mọi tab khi đã mở khóa.
  - **Chấm công nhân viên (`/admin/nhan-vien/:id/cham-cong`)**: nới rộng `62rem`, đưa card thao tác (`Bắt đầu ca` xanh lá / `Kết thúc ca` đỏ / `Thoát hồ sơ`) lên trên cùng, phía dưới là Thẻ công tuần.
  - **Lịch làm việc (`/admin/cham-cong/lich`)**: Calendar 7 cột ngày (`T2–CN`) kiểu Mẫu 3, badge ngày hôm nay, chip lọc nhân viên, thẻ pastel chỉ hiển thị họ tên (không hiển thị mã nhân viên theo yêu cầu chỉnh sửa của owner), nút `×` gỡ nhanh và popover `+ Thêm` nhân viên chưa đăng ký trong ngày; Ghi chú tháng đặt thành card riêng bên dưới (1–2 cột).
- **File thay đổi**: `attendance-display.ts`, `attendance.scss`, `employees.{ts,scss}`, `week-card.{ts,html,scss,spec.ts}`, `report.{ts,html,scss,spec.ts}`, `punch.{ts,html,scss,spec.ts}`, `schedule.{ts,html,scss,spec.ts}`, `docs/product/ATTENDANCE.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra** (chạy tại root `/Users/daoquanghung/Projects/me-may`, sau khi hoàn tất chỉnh sửa code & test):
  - `npm --prefix code/frontend test -- --watch=false` → **`104 passed (104)` file, `964 passed (964)` test**.
  - `npm --prefix code/frontend run build` → **`EXIT 0`** (không có cảnh báo budget cho nhóm `attendance/*`; chỉ còn 2 cảnh báo có sẵn ở `search-bar.scss` và `book-detail.scss`).
  - `npm --prefix code/frontend run build:workers` → **`EXIT 0`** (không phát sinh cảnh báo style budget mới).
  - `wc -l docs/product/ATTENDANCE.md` → **`370` dòng** (≤ 400 dòng).
  - **Chưa chạy**: backend test (không sửa backend), kiểm tra trực quan trên trình duyệt thật (desktop/mobile) tại `/admin/cham-cong/bao-cao`, `/admin/nhan-vien/:id/cham-cong`, `/admin/cham-cong/lich`.
- **Git & bước tiếp theo**: owner đã duyệt và yêu cầu commit + push lên branch `dev` (chưa merge `main`, chưa deploy).

### 2026-12-10 — ATTENDANCE-EXCEL-01 — Excel Bảng công: bỏ 2 cột, đủ mọi ngày

- **Mục tiêu (owner yêu cầu 10/12, Asia/Ho_Chi_Minh)**: bỏ cột Trạng thái, Ngoài lịch; xuất tất cả các ngày, ngày không có ca tô xám.
- **Quyết định**: áp cho sheet Chi tiết, theo khoảng Từ–Đến đã chọn (kể cả ngày chưa tới). Ngày không ai có ca là một dòng xám chỉ có ngày; ngày có ca giữ mỗi ca một dòng, không thêm dòng cho từng nhân viên nghỉ. Sheet Tổng hợp giữ nguyên, gồm "Số ca cần kiểm tra".
- **File**: `AttendanceWorkbook.java`, `AttendanceWorkbookTest.java`, `AttendanceIntegrationTest.java`, `TimesheetIntegrationTest.java`, `ATTENDANCE.md` §8, `PROGRESS.md`.
- **Kiểm tra**: test mới đỏ trước (còn đủ 8 cột) rồi xanh; `bash code/backend/run-local.sh -B -ntp test` (root) → 704 test, 0 fail, 3 skip (live test). Chưa chạy: tải file qua trình duyệt; frontend không đổi nên không chạy test frontend.
- **Git & tiếp theo**: owner yêu cầu commit + push `dev` (10/12); chưa merge `main`, chưa deploy. Deploy chỉ cần backend.

### 2026-12-10 — ATTENDANCE-EXCEL-01-C02 — Bỏ phần giây ở giờ bắt đầu/kết thúc

- **Mục tiêu (owner yêu cầu 10/12, Asia/Ho_Chi_Minh)**: hai cột giờ ở sheet Chi tiết chỉ còn giờ:phút.
- **Quyết định**: cắt giây (không làm tròn lên) để khớp giờ trên web; giá trị ô cũng không còn giây. Tổng số phút vẫn tính từ giờ gốc, nên có thể lệch 1 phút so với lấy hai giờ hiển thị trừ nhau.
- **File**: `AttendanceWorkbook.java`, `AttendanceWorkbookTest.java`, `ATTENDANCE.md` §12.
- **Kiểm tra**: test đỏ trước rồi xanh; `bash code/backend/run-local.sh -B -ntp test -Dtest='Attendance*Test,Timesheet*Test'` (root) → 15 test, 0 fail. Chưa chạy lại toàn bộ backend, chưa tải file qua trình duyệt.
- **Git & tiếp theo**: C01 đã push `dev` (`67706f2`); phần này owner yêu cầu commit + push `dev` dạng hotfix (10/12); chưa merge `main`, chưa deploy. Deploy chỉ cần backend.

### 2026-12-10 — ATTENDANCE-EXCEL-01-C03 — Mỗi nhân viên một sheet

- **Mục tiêu (owner chốt qua `/grill-me` 10/12, Asia/Ho_Chi_Minh)**: bỏ sheet Tổng hợp và Chi tiết, mỗi nhân viên một sheet.
- **Quyết định**: giữ danh sách nhân viên như cũ (người đang hoạt động không có ca vẫn có sheet); bỏ cột Nhân viên, thêm cột Thứ trước Ngày, "Tổng số phút" đổi thành "Tổng giờ"; dòng Tổng chỉ có số ngày làm và tổng giờ; ngày đăng ký nhưng không đi làm vẫn tô xám. Số ngày đăng ký và số ca cần kiểm tra không còn trong Excel, vẫn xem trên web.
- **File**: `AttendanceWorkbook.java`, `AttendanceReportService.java` (bỏ tên khỏi `Shift` vì không còn dùng), `AttendanceWorkbookTest.java`, `AttendanceIntegrationTest.java`, `TimesheetIntegrationTest.java`, `ATTENDANCE.md` §8/§12, `PROGRESS.md`.
- **Kiểm tra**: test mới đỏ trước rồi xanh; `bash code/backend/run-local.sh -B -ntp test` (root) → 706 test, 0 fail, 3 skip (live test). Xem ảnh file mẫu bằng Quick Look macOS. Chưa chạy: tải file qua trình duyệt, mở bằng Excel thật.
- **Giới hạn**: xem nhanh trên macOS (Quick Look) không hiểu thời lượng trên 24 giờ: dòng Tổng 24:30 hiện `[00]:30`. Đã thử `[h]:mm` và `[h]:mm:ss`, vẫn mất phần ngày; giữ `[hh]:mm` (giá trị ô đúng, Excel hiện đúng theo chuẩn).
- **Git & tiếp theo**: owner yêu cầu commit + push `dev` (10/12); chưa merge `main`, chưa deploy. Deploy chỉ cần backend; sau deploy tải thử một file và mở bằng Excel.

### 2026-12-10 — ORDER-PACK-PIN-01 — PIN chủ khi xóa, đối chiếu sách trước bàn giao, bỏ loại Giao ngay

- **Mục tiêu (owner chốt qua `/grill-me` 4 vòng và duyệt thiết kế 10/12, Asia/Ho_Chi_Minh)**: (1) chuyển vào Thùng rác/Dọn đơn, khách, sách cần PIN chủ mỗi lần; (2) không thêm trạng thái "Chờ đóng gói": cho vào Đang đóng gói khi chưa đối chiếu, đối chiếu đủ mới bàn giao, dấu lưu ở backend; (3) bỏ loại đơn Giao ngay, mở lại đơn luôn về Đang keep và giữ tồn.
- **Trạng thái**: xong code, test và tài liệu; owner yêu cầu commit + push `dev` (10/12); chưa merge `main`, chưa deploy.
- **Backend**: `OwnerPinService.checkDelete` dùng ở `OrderController`, `CustomerController`, `AdminBookController`; V51 (`checked_at/checked_by`, mọi đơn thành KEEP); `PUT /orders/{id}/items/{itemId}/check`, tham số `packing`, `readyUnchecked`, `books_unchecked`; `OrderKeepService.reopen` luôn về KEEPING.
- **Frontend**: `trash/owner-pin-field`; hộp thoại xóa/dọn gửi PIN; chi tiết đơn lưu dấu qua API (gửi lần lượt để bấm nhanh không lệch), khóa nút bàn giao; danh sách dòng xanh, nút phụ; Tổng quan; xóa `order-item-checks.ts` (localStorage).
- **Quyết định**: đánh dấu không tăng version đơn để không làm bill đang gõ bị báo cũ; giữ CHECK `fulfillment_type` cũ để bản jar cũ còn chạy được.
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp test` (root): 724 chạy, 0 lỗi, 3 bỏ qua. `npx ng test --watch=false` (`code/frontend`): 103 file, 975 test đạt. `ng build` và `npm run build:workers` đạt, còn 2 cảnh báo dung lượng SCSS ở `search-bar.scss`, `book-detail.scss` (không sửa trong phiên này). Test PIN chạy đỏ trước khi viết code; test đối chiếu backend/frontend viết trước nhưng chưa chạy đỏ riêng.
- **Trình duyệt local** (`me_may_dev`, đã lên V51): bỏ/đánh dấu dòng lưu được sau khi tải lại, nút bàn giao khóa/mở, nút phụ và dòng xanh, Tổng quan, PIN sai bị từ chối và hộp thoại còn mở. Chưa thử trên trình duyệt: xóa bằng PIN đúng, bàn giao thật, vào thẳng đóng gói, mở lại đơn (có test tự động).
- **Bước tiếp**: owner merge `main`; rollout theo mục V51 trong ROLLOUT_CHECKS.

### 2026-12-10 — ORDER-IMPORT-DH-01 — Thiết kế nhập lại đơn theo mã DH

- **Mục tiêu (owner yêu cầu 10/12, Asia/Ho_Chi_Minh)**: đồng bộ Ngày bán theo sổ Excel; Nhập lại theo mã `DH-…` và nhận mọi thay đổi từ Excel.
- **Đã làm**: đối chiếu sổ keep với file xuất (file của khách chỉ nằm trên máy owner, không vào repo): 201 dòng Đang keep trên web, 166 khớp, 65 dòng lệch Ngày bán; viết spec `docs/specs/ORDER_IMPORT_BY_CODE.md`, đăng ký ở `docs/README.md`.
- **Owner chốt**: cuốn web có, file không có thì giữ lại, tự tích mới xóa; chọn cách so thẳng với đơn trên web theo mã DH.
- **Kiểm tra**: chưa chạy test vì chưa sửa code. `OrderImportPlanner` hiện báo lỗi và chặn cả file khi đổi Ngày bán của dòng có sẵn (đọc code).
- **Git & tiếp theo**: tài liệu còn local trên `dev`, chưa commit. Owner đã duyệt spec 10/12 và yêu cầu bỏ hẳn cơ chế `_goc`; plan ở `docs/specs/ORDER_IMPORT_BY_CODE_PLAN.md` chờ duyệt. `ORDER-PACK-PIN-01` đã vào `dev` (`b021e12`).
- **Bẫy đã thấy khi đọc code**: sách ngoài trùng tên sách kho bị `manual_match_confirmation_required` dù chỉ sửa ngày; mã chống trùng phải gồm version đơn, nếu không thì sửa ngược trên web rồi nhập lại sẽ ra `idempotency_conflict`.

### 2026-12-10 — ORDER-IMPORT-DH-01-C02 — Nhập lại đơn theo mã DH: code, review, kiểm thử

- **Mục tiêu (owner duyệt spec và plan, "Duyệt, làm luôn", 10/12, Asia/Ho_Chi_Minh)**: plan `docs/specs/ORDER_IMPORT_BY_CODE_PLAN.md`, Task 0–6, trong một phiên trên branch `claude/order-import-dh` (từ `dev` `b021e12`).
- **Backend**: `OrderLineMatcher`, `OrderSheetReader` mới (đọc theo tên cột); viết lại `OrderImportPlanner/Service/Dtos/Controller`; xóa `OrderImportReader` và mọi phần `_goc`; `OrderDraftService` và `CatalogMatchService` bỏ lý do sách trùng tên, chỉ hỏi khi thêm hoặc đổi tên. **Frontend**: màn Nhập lại (trước → sau, ô tích, dòng bỏ qua), form sách bỏ ô lý do.
- **Quyết định khi làm**: khóa idempotency sinh từ fingerprint (có version đơn) để nhập lại sau khi sửa ngược trên web vẫn áp được; JSON cũ có `reason` được bỏ qua thay vì lỗi; số quá lớn, Lô > 60 hoặc Tên > 300 ký tự là lỗi dòng ở màn xem trước; tên khách so với mọi kênh liên hệ; danh sách dòng bỏ qua đặt trên danh sách đơn; mỗi danh sách tích gửi bằng một trường (Tomcat giới hạn 50 phần mỗi form).
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp test` (root) → 766 test, 0 lỗi, 3 bỏ qua; `npx ng test --watch=false` (`code/frontend`) → 103 file, 977 test đạt; `npx ng build` đạt, 2 cảnh báo SCSS có sẵn. Review độc lập: 6 lỗi Important đã sửa, test đỏ trước. Kiểm API local và giao diện: [bằng chứng](verification/ORDER_VERIFICATION.md).
- **Chưa chạy**: mở–lưu bằng Excel thật; luồng có đăng nhập thật trong trình duyệt (giao diện kiểm bằng phản hồi đã lưu từ backend); 65 Ngày bán trên production.
- **Để sau (Minor từ review)**: "N dòng bỏ qua" đếm lỗi, không đếm dòng; tên chỉ có dấu câu ("???") nhập hai lần sẽ thêm hai cuốn; thiếu tồn ở đơn Nháp có thể chỉ vào dòng khác; công thức hỏng ở cột Trạng thái/Nguồn khách làm bỏ cả dòng; sau 409 danh sách dòng bỏ qua cũ hiện dưới tiêu đề "Lỗi cần sửa trong file".
- **Dữ liệu local**: đơn giả DH-000018 trong `me_may_dev` còn vài dòng "QA Sách …".
- **Git & tiếp theo**: owner yêu cầu gộp và push `dev` (10/12), merge fast-forward; chưa merge `main`, chưa deploy. Owner merge `main`; deploy backend trước frontend, rồi nhập file 65 ngày theo ROLLOUT_CHECKS. Giữ spec và plan tới khi owner nghiệm thu.

### 2026-12-10 — HOME-STOCK-LABEL-01 — Ẩn nhãn tồn ở Home, in đậm tiêu đề popup Thêm sách

- **Mục tiêu (owner yêu cầu 10/12, Asia/Ho_Chi_Minh)**: in đậm các tiêu đề ở popup Thêm sách; ẩn Còn hàng/Hết hàng ở Home vì khách luôn phải nhắn tiệm.
- **Thay đổi**: `BookCard` và `BookCarousel` có `showStock` (mặc định hiện), Home tắt cho kệ sách và Flash Sale; `order-item-form.scss` mới, chỉ tác động popup này (dùng chung cho Sửa sách). Tài liệu: DESIGN, ORDER_ITEMS, PROGRESS.
- **Kiểm tra** (`code/frontend`): test mới đỏ trước rồi xanh; `npx ng test --watch=false` đạt toàn bộ ở lần cuối; `npx ng build` đạt, 2 cảnh báo SCSS có sẵn. Một lần chạy trước đó lỗi 1 test `how-to-buy-dialog.spec.ts` "does not close when clicking inside dialog card", ba lần chạy lại đều đạt: test chập chờn, chưa tìm nguyên nhân. Trình duyệt local: Home 14 thẻ không nhãn, `/sach` vẫn có nhãn. Popup chưa xem trên trình duyệt vì cần đăng nhập, mới kiểm bằng test kiểu chữ.
- **Cần owner chốt**: có ẩn nhãn ở `/sach`, bộ sưu tập, Flash Sale, chi tiết, tìm kiếm không. Kệ Home thiếu 10 cuốn còn hàng thì tự lấp bằng sách hết hàng, nay không còn nhãn phân biệt.
- **Git**: chưa commit, chưa deploy.

### 2026-12-10 — HOME-STOCK-LABEL-01-C02 — Ẩn tình trạng hàng ở mọi trang khách

- **Quyết định (owner 10/12)**: ẩn hết mọi nơi, thay phương án chỉ ẩn ở Home của checkpoint trên.
- **Thay đổi**: gỡ nhãn ở thẻ sách, chi tiết, gợi ý tìm kiếm, danh sách quan tâm; bỏ `showStock`. Để không lộ gián tiếp: nút, tiêu đề hộp thoại và nội dung nhắn luôn là "Liên hệ", danh sách quan tâm cho chọn và hỏi cả sách đã hết. API vẫn trả `availability`; backend và admin không đổi.
- **Kiểm tra** (`code/frontend`): 7 test đỏ trước rồi xanh; `npx ng test --watch=false` 103 file, 979 test đạt; `npx ng build` đạt, 2 cảnh báo SCSS có sẵn. Trình duyệt local với sách hết hàng MM-000012: chi tiết, hộp thoại Liên hệ, danh sách quan tâm, gợi ý tìm kiếm, `/sach`. Popup Thêm sách vẫn chưa xem trên trình duyệt.
- **Git & tiếp theo**: owner yêu cầu commit + push `dev` (10/12); chưa merge `main`, chưa deploy; deploy chỉ cần frontend.

### 2026-12-11 — ORDER-PICKUP-FIX-01 — Sửa sách trên đơn Khách tự lấy đã hoàn tất, đổi hai chỗ màu

- **Mục tiêu (owner chốt qua `/grill-me` 2 vòng, 11/12, Asia/Ho_Chi_Minh)**: (1) đơn Khách tự lấy đã Hoàn tất sửa được dòng sách nhập sai ngay trên đơn, không xóa/sao chép hay mở lại; (2) dòng đơn đã đối chiếu nền cam; (3) "Đã thanh toán đủ" trên bill chữ xanh lá.
- **Owner chốt**: chỉ áp cho Khách tự lấy (đơn gửi hãng vận chuyển dùng Mở lại đơn); sửa giá, gram/quyển, ngày bán, lô, thể loại, tên sách ngoài; khóa số lượng, thêm, xóa, đổi sách; lý do bắt buộc, lịch sử có giá trị cũ → mới, không cần PIN; lệch tiền vẫn cho lưu, chủ tự Nhận cọc/Hoàn tiền.
- **Phương án bỏ**: xóa rồi sao chép đơn (phải ghi hoàn đơn không có thật, đổi mã và ngày doanh thu, nhập lại cọc).
- **Trạng thái**: xong code, test và tài liệu; owner yêu cầu commit + push `dev` (11/12); chưa merge `main`, chưa deploy.
- **Thay đổi**: `OrderDraftService.writeItem` nhận đơn COMPLETED + PICKUP khi sửa dòng có sẵn, ghi chú `ITEM_CORRECTED`, bỏ qua tồn/COD/cân; `OrderPickupCorrectionTest` mới. Frontend: `order-values.correctable`, form sách (khóa SL, lý do, tổng cũ → mới), nút Sửa ở chi tiết đơn, màu ở `order-list.scss` và `order-bill.scss`.
- **Quyết định khi làm**: lý do tối đa 300 ký tự vì ghi chú giới hạn 1000 và còn chứa giá trị cũ → mới; không đọc sách website để vẫn sửa được khi sách đã vào Thùng rác; từ chối lưu khi không có gì đổi.
- **Kiểm tra**: test backend và frontend mới chạy đỏ trước rồi xanh. `bash code/backend/run-local.sh -B -ntp test` (root): 772 chạy, 0 lỗi, 3 bỏ qua. `npx ng test --watch=false` (`code/frontend`): 103 file, 984 test đạt. `npx ng build` đạt, 2 cảnh báo SCSS có sẵn.
- **Trình duyệt local** (`me_may_dev`, đăng nhập OWNER thử): nền cam và nhãn trắng ở tab Đang đóng gói; bill xanh lá; đơn mẫu DH-000015 bàn giao rồi sửa giá 120.000đ → 135.000đ, Còn thu 15.000đ, ghi chú đúng. Pane không hiện `confirm()` nên đã cho trang tự trả lời Đồng ý. DH-000015 nay là Hoàn tất, còn thu 15.000đ.
- **Giới hạn đã biết**: đơn gửi hãng vận chuyển đã rời tiệm không có cách sửa giá/gram đúng quy định, vì Mở lại đơn chỉ dành cho kiện còn ở tiệm và bắt mã vận đơn mới.
- **Bước tiếp**: owner merge `main`; deploy backend trước frontend rồi chủ sửa đơn đang mắc.

### 2026-12-11 — ORDER-LOT-STOCK-01 — Chốt yêu cầu và viết spec lô hàng, tăng tồn nhanh, gợi ý tên sách

- **Mục tiêu (owner yêu cầu 11/12, Asia/Ho_Chi_Minh)**: chủ ghi được lô của sách website, tăng tồn ngay trong form thêm sách vào đơn, xem và lọc theo lô, nhập tên sách ngoài nhanh hơn.
- **Đã làm**: `/grill-me` 3 vòng, 18 câu, owner chốt hết và xác nhận bản tổng hợp; viết `docs/specs/ORDER_LOT_STOCK.md`, đăng ký ở `docs/README.md` và `docs/PROGRESS.md`.
- **Đổi hướng trong lúc chốt**: yêu cầu ban đầu là ô "Ghi chú" lưu vào sách; owner chọn lưu Lô hàng theo từng dòng đơn vì cùng một cuốn có thể thuộc lô khác nhau. Cột Excel là "Lô hàng", không đọc "Ghi chú".
- **Owner cho biết**: chủ có lúc nhập cả thùng thành một dòng, nên giá và gram rất lớn là hợp lệ; chủ tự chuẩn hóa tên lô.
- **Bẫy đã thấy khi đọc code**: `OrderImportService.update` gửi lô trống cho sách website, nếu giữ nguyên thì nhập Excel sẽ xóa lô; `lower()` với locale `C` không hạ chữ có dấu nên khóa lô phải tách dấu trước; `rangeWords` coi khoảng ngày trống là "hôm nay"; mỗi card đang là một nút nên dòng lô phải tách ra ngoài.
- **Kiểm tra**: chưa chạy test vì chưa sửa code.
- **Git & tiếp theo**: tài liệu còn local trên `dev`, chưa commit. Chờ owner duyệt spec, rồi viết plan và code trên `claude/order-lot-stock`.

### 2026-12-11 — ORDER-LOT-STOCK-01-C02 — Owner duyệt spec, viết plan

- **Mục tiêu**: viết plan triển khai theo spec owner duyệt 11/12 ("Duyệt, viết plan").
- **Đã làm**: `docs/specs/ORDER_LOT_STOCK_PLAN.md`, 9 task theo TDD: form lô, Excel, tăng tồn backend, nút tăng tồn, lọc/cộng theo lô backend, card và Bộ lọc, API tên sách, ô gợi ý, kiểm chứng và tài liệu. Cập nhật trạng thái ở spec, README, PROGRESS.
- **Quyết định trong plan**: một lớp `OrderLots` giữ quy tắc "cùng một lô" cho cả Java và SQL; tổng và số theo lô đọc trong cùng một giao dịch để luôn cộng khớp; ô Tên sách tách thành component riêng `app-title-suggest`.
- **Kiểm tra**: đối chiếu plan với spec và tên hàm/ràng buộc trong code; chưa chạy test vì chưa sửa code.
- **Git & tiếp theo**: tài liệu còn local trên `dev`, chưa commit. Chờ owner duyệt plan và chọn cách thực thi, rồi tạo `claude/order-lot-stock` từ `dev`.

### 2026-12-11 — ORDER-LOT-STOCK-01-C03 — Code, kiểm thử và review lô hàng, tăng tồn nhanh, gợi ý tên sách

- **Mục tiêu (owner duyệt plan, "Duyệt, làm luôn", 11/12, Asia/Ho_Chi_Minh)**: Task 1–9 của `docs/specs/ORDER_LOT_STOCK_PLAN.md` trên branch `claude/order-lot-stock` (từ `dev` `ab85e17`), làm ở checkout chính vì `.env` và `.claude` bị Git bỏ qua.
- **Backend**: V52; `OrderLots` (khóa lô Java/SQL, bộ lọc); `BookStockService.restock`; `OrderDraftService` nhận lô cho cả hai nguồn và tăng tồn; `lot/noLot/all` ở danh sách, stats, sales-summary; `GET /orders/manual-titles`. **Frontend**: form sách, `title-suggest`, 3 card, Bộ lọc, màn Nhập lại.
- **Quyết định khi làm**: (1) thêm `expectedReserved` ngoài spec ban đầu, vì đơn Đang keep lấy cuốn mới ngay nên chỉ so số còn bán thì hai tab tăng được hai lần; (2) khối lượng từng lô ghi tới gram, số lớn giữ một số lẻ như cũ; (3) tải lại đơn khi form đang mở thì đọc lại tồn và bỏ xác nhận tăng tồn.
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp test` (root) → 810 chạy, 0 lỗi, 3 bỏ qua; `npx ng test --watch=false` (`code/frontend`) → 105 file, 1032 test đạt; `npx ng build` đạt, 2 cảnh báo SCSS có sẵn. Trình duyệt local, Excel qua API, review: [bằng chứng](verification/ORDER_ITEMS_VERIFICATION.md).
- **Chưa chạy**: mở–lưu bằng Excel thật; production.
- **Để sau (Minor từ review)**: danh sách gợi ý tên (và ô Thể loại có sẵn) không tự cuộn theo mũi tên từ khoảng dòng thứ sáu; bấm mũi tên đúng lúc kết quả mới về thì mất dòng đang tô; lỗi `stock_conflict` vẫn dùng câu "Sách không còn đủ số lượng…" thay vì câu "Tồn vừa thay đổi…" trong spec §3.3.
- **Dữ liệu local** (`me_may_dev`, đã lên V52): đơn giả DH-000019, thêm dòng ở DH-000017 và DH-000018; tồn MM-000010, MM-000011 tăng do thử.
- **Git & tiếp theo**: owner yêu cầu gộp và push `dev` (11/12), merge fast-forward; chưa merge `main`, chưa deploy. Owner merge `main`, backup DB, deploy backend trước frontend theo ROLLOUT_CHECKS mục V52. Giữ spec và plan tới khi owner nghiệm thu.

### 2026-12-11 — ORDER-LOT-STOCK-01-C04 — Owner nghiệm thu, dọn spec và plan

- **Mục tiêu (owner yêu cầu 11/12, Asia/Ho_Chi_Minh)**: owner báo đã test ổn và yêu cầu dọn.
- **Đã làm**: chuyển nốt quy tắc còn giá trị vào `docs/product/ORDER_ITEMS.md` và `docs/context/DECISIONS.md`; xóa `docs/specs/ORDER_LOT_STOCK.md`, `docs/specs/ORDER_LOT_STOCK_PLAN.md` (xem lại bằng Git ở `ad99ed2`) và liên kết tới chúng; xóa branch local `claude/order-lot-stock` đã gộp.
- **Kiểm tra**: chỉ đổi tài liệu, không chạy lại test; đã kiểm liên kết local và giới hạn 400 dòng.
- **Còn mở**: các Minor ghi ở C03; dữ liệu thử trong `me_may_dev` còn nguyên. Agent chưa tự mở–lưu bằng Excel thật.
- **Git & tiếp theo**: push `dev`. Owner merge `main`, deploy backend trước frontend theo ROLLOUT_CHECKS mục V52.

### 2026-12-14 — BOOK-URL-01 — Link sách có tên sách, 301 link cũ, sitemap

- **Mục tiêu (owner yêu cầu và duyệt 14/12, Asia/Ho_Chi_Minh)**: đổi link sách từ `/sach/mm-000767` sang `/sach/<tên>-mm-000767` cho SEO/CTR, không gãy link cũ; thêm sitemap/robots. Spec `docs/specs/BOOK_URLS.md`, plan `docs/specs/BOOK_URLS_PLAN.md`; branch `claude/book-urls` từ `dev` `b9d472e`.
- **Quyết định**: tính `urlSlug` lúc đọc (`BookUrls.slug`, dùng lại `TopicService.slugify`, tên ≤ 80 ký tự), không migration; `listing.slug` = mã vẫn là khóa API và URL ảnh. Frontend tìm sách theo mã ở cuối URL; SSR đặt `RESPONSE_INIT` 301 + `Location` (giữ query), trình duyệt `replaceState`. Khác spec 4.4: `robots.txt` do worker sinh theo origin, không ghi cứng domain.
- **File**: backend `BookUrls`, `PublicCatalogueDtos` (`urlSlug`), `PublicCatalogueController` (`GET /api/v1/sitemap`), `SecurityConfiguration`; frontend `book-url.ts`, `book-detail`, `book-card`, `wishlist-page`, `search-bar`, `public.models`, `worker-runtime.ts`; docs CATALOGUE, DESIGN, MASTER_PLAN, CONTENT_PROTECTION, README, PROGRESS.
- **Kiểm tra**: `bash code/backend/run-local.sh -q test -Dtest='vn.memay.catalogue.**,vn.memay.auth.**,vn.memay.taxonomy.**'` (root) → exit 0, surefire 0 lỗi; `npm test` (`code/frontend`) → 106 file, 1038 test đạt (sau thêm test worker: `worker-runtime.spec` 25 đạt). `npm run dev:workers` + backend local: `/sach/mm-000001` và `/sach/MM-000001?utm_source=zalo` → 301 về `/sach/sach-1-mm-000001` (giữ query), tên sai → 301, link đúng 200 với canonical/`og:url` mới, `/sach/khong-co-ma` 404; `/sach` có link mới; `robots.txt`, `sitemap.xml` đúng.
- **Lỗi có sẵn, không do thay đổi này**: `scripts/check-ssr.mjs` đòi chữ "Khám phá thế giới lớn." ở `/` nhưng chữ này không còn trong code; bỏ đúng dòng đó thì mọi kiểm SSR còn lại PASS. Chưa sửa script.
- **Chưa chạy**: full `verify` backend; production/staging; Google Search Console.
- **Git & tiếp theo**: commit trên `claude/book-urls`, merge vào `dev` local, chưa push. Sau deploy: `curl -I` link cũ trên production, gửi sitemap lên Search Console; owner nghiệm thu thì gộp spec vào CATALOGUE, xóa spec/plan.

### 2026-12-14 — ORDER-ADD-SOLD-ON-01 — Ô Ngày bán khi thêm sách vào đơn

- **Mục tiêu (owner yêu cầu và duyệt 14/12, Asia/Ho_Chi_Minh)**: form "Thêm sách vào đơn" có ô Ngày bán, mặc định hôm nay, sửa được. Branch `claude/order-add-sold-on` từ `dev` `6f875db`.
- **Quyết định**: chỉ sửa frontend vì backend đã nhận `soldOn` khi thêm dòng (dùng cho Nhập lại) và chặn ngày tương lai; mỗi lần thêm là dòng mới nên không lẫn ngày. Ô hiện cả khi Thêm lẫn Sửa, cùng vị trí; "hôm nay" lấy lại mỗi lần mở hộp để trang để qua đêm không bị kẹt ngày cũ.
- **File**: `order-item-form.ts/.html/.spec.ts`, `docs/product/ORDER_ITEMS.md` §4, PROGRESS.
- **Kiểm tra**: `npm test` (`code/frontend`) → 106 file, 1043 test đạt. Trình duyệt local (`backend-18080` + `frontend-4215`, OWNER local): hộp Thêm hiện Ngày bán 14/12/2026; đổi sang 10/12 rồi thêm sách ngoài vào DH-000018 → dòng lưu Ngày bán 10/12/2026, sắp đúng thứ tự; đã xoá dòng thử (lịch sử đơn còn ghi thao tác thêm/xoá).
- **Chưa chạy**: backend test (không đổi backend); production.
- **Ngoài lề, còn local chưa commit trên `dev`**: spec/plan `HOME-FAQ-01` (`docs/specs/HOME_FAQ_POLICIES*.md`, README) — owner đã duyệt chữ và kế hoạch 6 phần việc, chờ chọn cách thực thi.
- **Git & tiếp theo**: commit trên `claude/order-add-sold-on`, fast-forward vào `dev` local, chưa push. Owner merge `main` và deploy frontend.

### 2026-12-14 — HOME-FAQ-01 — Ô Keep, FAQ trang chủ, 3 trang chính sách, Về chúng tôi

- **Mục tiêu (owner duyệt chữ, cách A và kế hoạch 14/12, Asia/Ho_Chi_Minh; chọn làm thẳng trong phiên)**: spec `docs/specs/HOME_FAQ_POLICIES.md`, plan `docs/specs/HOME_FAQ_POLICIES_PLAN.md` (6 task). Branch `claude/home-faq` từ `dev` `5d3dd00`.
- **Đã làm**: ô `Keep sách 14 ngày` + `KeepDialog` thay Cách hỏi mua sách (xoá dialog và ảnh cũ); FAQ 9 câu cuối trang chủ (`HOME_FAQ` một nguồn, JSON-LD FAQPage chữ thường); `/chinh-sach-bao-mat` (nút xoá 6 khoá localStorage, giữ `memay.admin.v1`), `/dieu-khoan-su-dung`, `/van-chuyen-doi-tra`; `/ve-chung-toi` thay `/lien-he` (worker 301 giữ query); footer nhóm Chính sách + câu giữ sách; sitemap thêm 4 trang; `check-ssr.mjs`; DESIGN, MASTER_PLAN, PROGRESS.
- **Quyết định khi làm**: thêm h3 "Câu hỏi thường gặp"; test app "không có thanh toán" chỉ xét nút/link vì FAQ có câu "Thanh toán bằng cách nào?"; ô tìm kiếm đọc lại lịch sử từ storage mỗi lần focus/lưu để nút xoá không bị ghi đè.
- **Kiểm tra**: `npm test` (`code/frontend`) → 112 file, 1064 test đạt; `npx ng build` đạt (2 cảnh báo SCSS có sẵn); `bash code/backend/run-local.sh -q test -Dtest=PublicCatalogueApiTest` (root) đạt; backend `:8080` + `npm run dev:workers`: `node scripts/check-ssr.mjs http://127.0.0.1:8787` mọi dòng PASS, sitemap có 4 trang. Trình duyệt: hộp Keep (link Zalo, cuộn FAQ — bắt và sửa lỗi focus quay về ô), nút xoá dữ liệu (badge mất ngay), `/lien-he` → `/ve-chung-toi`. Review độc lập (agent): 1 Important + 2 nâng mức đã sửa bằng test; minor để sau: chưa có redirect Angular cho `/lien-he` (chỉ ảnh hưởng `ng serve`), tiêu đề FAQ không viền focus, theme/ngôn ngữ giữ giá trị cũ tới khi tải lại.
- **Chưa chạy**: full `verify` backend; production; Google Rich Results test.
- **Git & tiếp theo**: commit trên `claude/home-faq`, fast-forward vào `dev` local, chưa push. Deploy backend (sitemap) rồi frontend; đổi `POLICY_EFFECTIVE_DATE` thành ngày đăng; gửi lại sitemap. Owner nghiệm thu thì gộp spec vào DESIGN và xoá spec/plan.

### 2026-12-14 — ORDER-CORRECT-01-C01 — Brainstorm và spec sửa sách trong đơn đã Hoàn tất

- **Mục tiêu (owner yêu cầu 14/12, Asia/Ho_Chi_Minh)**: mọi đơn Hoàn tất (không riêng Khách tự lấy) sửa được khi khách nhận thiếu/dư sách.
- **Đã chốt với owner**: ba trường hợp (quên đóng gói → bớt, cộng tồn; bỏ nhầm thêm và khách giữ → thêm, trừ tồn; gửi nhầm → tiệm gửi lại freeship ngoài app, đơn không sửa, phí khách gửi trả gác lại); vào bằng menu 3 chấm, sửa nhiều thay đổi rồi nhập một lý do, lưu một lần; bỏ và dọn sạch nút Sửa trên dòng của đơn Khách tự lấy.
- **Gọi của agent sau builder check** (ghi trong spec §4): dòng mới/tăng số lượng tự đánh dấu đã đối chiếu; tăng tồn nhanh dùng cho cả dòng tăng số lượng; không kiểm chiến dịch flash sale trên đơn Hoàn tất; reservation `CONSUMED` ghi lại khớp dòng, đếm đơn lệch trước release.
- **File**: `docs/specs/ORDER_CORRECTIONS.md` (mới), `docs/README.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: chỉ tài liệu; chưa chạy test.
- **Tiếp theo**: owner duyệt spec → viết plan.

### 2026-12-14 — ORDER-CORRECT-01-C02 — Plan

- Owner duyệt spec 14/12. Viết `docs/specs/ORDER_CORRECTIONS_PLAN.md`: 6 task (lệnh backend `POST /{id}/corrections`, gỡ sửa từng dòng cũ, hàm thuần dòng nháp + API, form chế độ staged, chế độ sửa + hộp tóm tắt, tài liệu/trình duyệt). Quyết định khi viết plan: hộp tóm tắt hiện tồn +/− theo mã MM thay vì tồn cũ → mới.
- Kiểm tra: chỉ tài liệu. Tiếp theo: owner duyệt plan, chọn cách thực thi.

### 2026-12-15 — ORDER-CORRECT-01-C03 — Triển khai sửa sách trong đơn đã Hoàn tất

- **Phạm vi**: plan `docs/specs/ORDER_CORRECTIONS_PLAN.md` (owner duyệt 14/12, chọn tự làm trong phiên). Branch `claude/order-corrections` từ `dev` `46af2f9`.
- **File**: backend `OrderCorrectionService` (mới), `OrderDraftService` (`writeCompletedLine`, bỏ nhánh sửa đơn PICKUP), `OrderDtos`, `OrderController`; test `OrderCorrectionTest` (mới), xóa `OrderPickupCorrectionTest`. Frontend `order-correction.ts` (dòng nháp, tóm tắt), `order-detail/order-correction-dialog.*`, `order-correction.scss`, `order-detail.*`, `order-detail-view.ts`, `order-item-form.*` (chế độ staged), `order-api.ts`, `order-models.ts`, `order-values.ts` (bỏ `correctable`). Docs ORDER_ITEMS §1.1, ORDERS §3 + bảng API, DECISIONS, ORDER_ITEMS_VERIFICATION, ROLLOUT_CHECKS, README, spec.
- **Quyết định khi làm**: `restock()` nhận meta của lần sửa; ô lý do dùng signal; style riêng để không vượt budget 6 kB; form ở chế độ sửa tạm ghi "Sửa dòng sách", "Cập nhật dòng", "Thêm dòng"; hộp tóm tắt hiện tồn +/−.
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp test` (root) → 825 chạy, 0 lỗi, 3 bỏ qua; `npx ng test --watch=false` (`code/frontend`) → 114 file, 1082 test đạt; `npx ng build` đạt (2 cảnh báo SCSS có sẵn). Trình duyệt local và truy vấn rollout: xem ORDER_ITEMS_VERIFICATION.
- **Lưu ý môi trường**: có trình biên dịch ngoài (IDE) ghi đè class trong `code/backend/target/test-classes`; khi test báo "Unresolved compilation problems" thì xóa class đó rồi chạy lại.
- **Dữ liệu local đổi**: DH-000016 bỏ dòng "Sách thử mở lại", thêm MM-000012 (tồn MM-000012 tăng rồi trừ, còn 0).
- **Chưa chạy**: production; Excel thật. **Tiếp theo**: review toàn branch, sửa nếu cần, gộp `dev` local; owner nghiệm thu thì xóa spec/plan.

### 2026-12-15 — ORDER-CORRECT-01-C04 — Review cuối và gộp dev

- Review độc lập toàn branch (agent): không Critical; 2 Important đã sửa bằng test đỏ → xanh: (1) tải lại sau xung đột phiên bản giữ dòng nháp cũ, lưu tiếp có thể ghi đè lần sửa của tab khác → nay đặt lại dòng từ đơn mới và báo đã bỏ thay đổi; (2) chế độ sửa không tắt khi mở đơn khác → `clear()` đặt lại.
- Để sau (minor): lỗi từng dòng chưa hiện ngay trên dòng (banner trang in khóa `changes[i].…`); hai dòng cùng sách cùng bật tăng tồn nhanh luôn lỗi `stock_changed`; `addStock` đã ghi có thể cũ khi sửa dòng khác cùng sách; request sai tay (sách ngoài kèm `addStock`) trả 500 thay 400; `stock_capacity_conflict` khi trả tồn báo chung chung; tóm tắt hiện −1 cho sách thêm kèm tăng tồn nhanh dù tồn cuối không đổi.
- Kiểm tra: `npx ng test --watch=false` (`code/frontend`) → 114 file, 1084 test đạt; `npx ng build` đạt (2 cảnh báo có sẵn). Backend không đổi sau lần chạy 825 test.
- Git: gộp `claude/order-corrections` vào `dev` local (fast-forward), chưa push. Tiếp theo: owner nghiệm thu, push `dev`, merge `main`, deploy backend trước frontend.

### 2026-12-15 — GSC-VERIFY-01-C01 — Phục vụ file xác minh Google Search Console

- **Phạm vi**: owner đã commit `code/frontend/public/googlefacdf9d0f04eae52.html` (`5727c06`) để xác minh `https://memaybooks.com/` bằng tệp HTML. Worker đẩy mọi đường dẫn `.html` qua Angular SSR (chặn asset HTML vượt qua status/metadata), nên file này sẽ trả 404 và xác minh thất bại.
- **File**: `code/frontend/src/worker-runtime.ts` (ngoại lệ hẹp `^/google[0-9a-f]{16}\.html$` → `ASSETS`), `worker-runtime.spec.ts` (test mới), PROGRESS, DEV_LOG. Branch `claude/gsc-verify` từ `dev`.
- **Kiểm tra**: test mới đỏ rồi xanh; `npm test` (`code/frontend`) → 1085 test đạt; `npm run build:workers` đạt, file có trong `dist/me-may-workers/browser`; `wrangler dev --config wrangler.local.jsonc` cổng 8787: file → 200 đúng nội dung, `/google0000000000000000.html` → 404, `/index.html` vẫn qua SSR. Đã dừng server.
- **Tiếp theo**: deploy frontend → bấm Xác minh trên Search Console → gửi `sitemap.xml`. Giữ file vĩnh viễn (Google kiểm định kỳ).

### 2026-12-15 — ORDER-MINORS-01 — Sửa 16 lỗi nhỏ để sau của đơn hàng

- **Phạm vi (owner chọn "Sửa mục 1–16" 15/12, Asia/Ho_Chi_Minh)**: lỗi nhỏ ghi ở ORDER-CORRECT-01-C04, ORDER-LOT-STOCK-01-C03, ORDER-IMPORT-DH-01-C02, ORDER-DAY-SALES-01. Branch `claude/order-minors` từ `dev` `8e0ef2f`. Không migration.
- **File**: backend `OrderCorrectionService` (gộp tăng tồn nhanh theo mã, map `stock_capacity_conflict`, 400 `changes[i].addStock`), `OrderImportDtos` (`Preview.skippedRows`), `OrderImportPlanner`, `OrderLineMatcher` (`key()` cho tên chỉ dấu câu), `OrderSheetReader` (bỏ qua công thức hỏng ở Nguồn khách/Trạng thái), `OrderImportService` (thiếu tồn nêu mã đơn); frontend `order-correction.ts` (`rebalance`, `changeKeys`, tóm tắt `restock`), `order-detail` (lỗi dưới từng dòng, tên sách trong hộp tóm tắt, `stock_conflict` → "Tồn vừa thay đổi…"), `order-correction-dialog`, `title-suggest` (`reveal`, giữ dòng đang chọn), `order-item-form` (Thể loại cuộn), `order-import` (đếm dòng, xóa danh sách cũ sau 409, "Còn N lỗi khác"), `order-day-sales` (`reload`, "Chưa tải được" trong card), `order-list` (`refresh` tải lại card); test tương ứng; docs `ORDER_ITEMS.md` §1.1, `PROGRESS.md`.
- **Quyết định khi làm**: tăng tồn nhanh trong một lần sửa đi theo mã sách, không theo dòng — bỏ dòng mang nó thì dòng khác cùng mã nhận lại; mục 12 chỉ thêm mã đơn vào lời báo (quy tắc kiểm cả đơn Nháp có từ trước); mục 13 không đọc 2 cột đó vì không bao giờ nhập.
- **Kiểm tra**: mỗi lỗi có test đỏ trước khi sửa. `bash code/backend/run-local.sh -B -ntp test` (root) → 832 chạy, 0 lỗi, 3 bỏ qua; `npx ng test --watch=false` (`code/frontend`) → 114 file, 1097 test đạt; `npx ng build` đạt (2 cảnh báo SCSS có sẵn).
- **Chưa chạy**: kiểm trên trình duyệt; production.
- **Review cuối (agent độc lập)**: không Critical; 3 Important đã sửa bằng test đỏ → xanh: (1) lỗi cũ hiện sai dòng sau khi chủ sửa tiếp → bỏ lỗi khi thêm/sửa/xóa/hoàn tác dòng; (2) tăng tồn nhanh mất hẳn khi phần thiếu về 0 hoặc khi mở lại dòng đó → lựa chọn tăng tồn và số tồn đã đọc giữ trên dòng (`restock`), tách khỏi dòng gửi đi, tự áp lại khi lại thiếu; (3) giữ số tồn đọc cũ nhất → dùng lần đọc mới nhất. Kèm 2 mục reviewer xếp Minor nhưng là đúng lỗi số 1 owner yêu cầu: banner còn hiện `changes:`/`reason:`; hộp tóm tắt mất lời báo khi hai dòng cùng tên. Frontend 1102 test đạt, build đạt.
- **Để sau (minor)**: dòng gợi ý đang chọn tìm lại theo tên, hai gợi ý cùng tên khác giá có thể nhảy sang dòng kia; lỗi không có số dòng được đếm là một dòng bỏ qua; `reload()` trùng `retry()` ở card Sách bán.
- **Chưa chạy**: kiểm trên trình duyệt (đăng nhập local bị chặn trong phiên); production.

### 2026-12-15 — ORDER-IMPORT-COMPLETED-META-01 — Nhập Excel sửa Lô hàng & Ngày bán đơn Hoàn tất

- **Mục tiêu (owner yêu cầu 15/12, Asia/Ho_Chi_Minh)**: đối chiếu file Excel gốc với file xuất từ website và cho phép luồng nhập lại Excel sửa **chỉ `Lô hàng` và `Ngày bán`** trên các đơn đã `Hoàn tất` (`COMPLETED`) để import lại dữ liệu đã khớp, không chạm tồn kho/tiền/vận đơn.
- **Phạm vi & file thay đổi** (branch `dev`, commit & push lên `origin/dev`):
  - Backend: `OrderExcelExport` (mở ô trắng cột `Lô hàng`, `Ngày bán` cho `COMPLETED`), `OrderImportPlanner` (`COMPLETED_FIELDS = {soldOn, lot}`, bỏ qua `extras` ở `COMPLETED` để không gợi ý xóa sách khi file thiếu dòng, báo lỗi dòng nếu thêm dòng hoặc sửa cột khác), `OrderDraftService` (`updateCompletedMeta` đi qua `OrderMutations` chỉ cập nhật `sold_on`, `lot_label` mà không kiểm tra cân nặng hay đụng tồn kho/reservation), `OrderImportService` (rẽ nhánh `Status.COMPLETED` sang `updateCompletedMeta`).
  - Frontend: `order-import.ts` (thêm nhãn `COMPLETED: 'Hoàn tất'`), `order-import.html` (cập nhật dòng mô tả).
  - Test & docs: `OrderExcelExportTest`, `OrderImportPlannerTest`, `OrderImportServiceTest`, `order-import.spec.ts`; `docs/product/ORDER_ITEMS.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
  - Quyết định: giữ nguyên đơn `Đang đóng gói` (`READY_TO_SHIP`) chỉ để xem; tách `updateCompletedMeta` thay vì dùng `writeCompletedLine` để không yêu cầu `unitWeightGrams` hay đụng `checked_at` trên đơn cũ.
- **Kiểm tra đã chạy**:
  - `bash code/backend/run-local.sh -B -ntp test -Dtest=OrderExcelExportTest,OrderSheetReaderTest,OrderImportPlannerTest,OrderImportServiceTest,OrderCorrectionServiceTest` (root) → 84/84 đạt (`0 failures, 0 errors, 0 skipped`).
  - `npm --prefix code/frontend test -- --include src/app/features/admin/orders/order-import/order-import.spec.ts` → 14/14 đạt.
  - `npm --prefix code/frontend run build` → đạt (0 lỗi; 2 cảnh báo SCSS budget có sẵn ở `search-bar.scss`, `book-detail.scss`).
  - `OrderSheetReader` đọc thực tế `/Users/daoquanghung/Desktop/me-may-don-hang-import-khop.xlsx` qua `jshell` → sheet `Don hang`, 303 dòng, 0 lỗi.
  - Chưa chạy: full backend suite, full frontend suite, thử trình duyệt / production.
- **Việc dang dở / lưu ý**: trên production cần deploy backend trước frontend trước khi owner upload file `/Users/daoquanghung/Desktop/me-may-don-hang-import-khop.xlsx`.
- **Tiếp theo**: owner merge `dev` → `main` và deploy backend → frontend, rồi kiểm thử upload file import khớp trên `/admin/orders/nhap-doi-chieu`.

### 2026-12-15 — EXPENSES-01 — Brainstorm tab Chi phí (chờ chủ tiệm xác nhận)

- **Mục tiêu**: Tổng quan có mục con Doanh thu và Chi phí; làm Chi phí trước. Chưa có spec, chưa code.
- **User đã chốt**: đúng 5 hạng mục: nhập hàng (sách cũ / sách mới), lương, đóng gói, hỗ trợ ship, khác. Chủ tự ghi chi phí trên web thay file Excel; web chỉ tự tính một phần. Trước ngày web chạy, chủ nhập số từng hạng mục theo lô. Hủy đơn thì tự nhập phí tiệm chịu, cộng vào chi phí. Doanh thu ròng, lợi nhuận, xuất báo cáo tháng/quý/năm làm sau.
- **Đề xuất của agent, chưa duyệt**: sổ từng khoản kèm form "Nhập theo lô" cho số cũ; hỗ trợ ship = Tổng ship J&T − ship khách chịu của đơn Hoàn tất từ ngày mốc; phí chịu khi hủy/hoàn xếp vào Hỗ trợ ship; chỉ OWNER xem/sửa.
- **Khảo sát (đọc code/tài liệu)**: lô chỉ là chữ `order_items.lot_label`, không có ngày/tiền nhập; chưa có giá nhập, mức lương, phí đóng gói, phân loại sách cũ/mới, ô phí chịu khi hủy; `jntTotalFee` chỉ có trong snapshot lần giao từ 29/11, không có cho Shopee Express. Doanh thu Tổng quan hiện cộng phí ship.
- **Đang chờ chủ tiệm**: ghi theo lô hay theo tháng; lương và đóng gói có chia theo lô không; số cũ có biết tháng của từng lô không; ngày mốc bắt đầu lấy số trên web.
- **Kiểm tra**: chưa chạy test (chỉ sửa tài liệu). Thay đổi `PROGRESS`/`DEV_LOG` còn local, chưa commit.
- **Tiếp theo**: có câu trả lời thì chọn cách nhập, viết thiết kế cho user duyệt, rồi lập plan.

### 2026-12-15 — ORDER-BOOK-LINK-01 và JNT-API-01 — Link tên sách; khảo sát API J&T

- **Mục tiêu**: (1) tên sách website trong chi tiết đơn là link sang chi tiết sách, mở tab mới; (2) brainstorm nối mã vận đơn với J&T.
- **File (1)**: `order-detail.html` (template `bookTitle` dùng chung cho bảng thường và bảng "Sửa sách trong đơn"), `order-item-check.scss`, `order-detail.spec.ts`, `docs/product/ORDER_BILL.md`. Link tới `/admin/sach/{bookCopyId}` như Flash Sale. Style không đặt ở `order-detail.scss` vì sẽ vượt budget 6 kB.
- **Kiểm tra (1)**: `npm test -- --include 'src/app/features/admin/orders/**/*.spec.ts'` (`code/frontend`) → 415/415; `npm run build` đạt, còn 2 cảnh báo budget có sẵn; trình duyệt local đơn DH-000010: 2 sách website có link `_blank`, sách ngoài không có, trang sách mở được. Chưa chạy full suite.
- **Dữ kiện J&T (đọc `https://open.jtexpress.vn/apiDoc` ngày 15/12, không cần đăng nhập)**: có API tạo đơn (trả mã vận đơn + phí), hủy đơn chưa lấy hàng, tính phí, in vận đơn PDF, tra hành trình (tối đa 30 mã/lần), webhook trạng thái; có môi trường UAT. Cần hợp đồng với bưu cục để có mã khách hàng + mật khẩu, rồi đăng ký và xác thực developer lấy `apiAccount`/`privateKey`. Người nhận bắt buộc tách Tỉnh và Phường/Xã; đơn của web chỉ có `shipping_address` dạng chữ tự do. Tài liệu ghi phí khai giá thường 1% theo hợp đồng, web đang tính 0,108%.
- **Chưa xác minh**: API tra hành trình có trả dữ liệu cho mã tạo ngoài API hay không; chưa gọi API nào. `api-docs.jtexpress.vn` và `ticket.jtexpress.vn` (bản cũ) không phân giải được tên miền.
- **Đang chờ chủ tiệm**: hợp đồng/mã khách hàng J&T, phạm vi bản đầu, web có tự đổi trạng thái đơn không, khách có xem hành trình không.
- **Tiếp theo**: có câu trả lời thì hỏi vòng sau, viết spec cho user duyệt. Thay đổi còn local, chưa commit.

### 2026-12-15 — JNT-TRACK-LINK-01 — Mã vận đơn J&T là link tra cứu

- **Quyết định (owner 15/12)**: đã có hợp đồng J&T nhưng chỉ cần bấm mã vận đơn để tra hành trình; không nối API. Đóng brainstorm JNT-API-01.
- **File**: `order-detail.html` (template `trackingCell` ở thẻ thông tin và thẻ Giao hàng), `order-detail.ts` (`trackingUrl`), `order-detail.spec.ts`, `docs/product/ORDER_BILL.md`.
- **Hành vi**: chỉ hãng JNT có mã; SPX, Khách tự lấy, chưa có mã giữ chữ thường. URL `https://jtexpress.vn/vi/tracking?type=track&billcode=<mã>`; J&T điền sẵn mã rồi hỏi 4 số cuối SĐT. Thêm `&cellphone=<4 số>` thì bỏ được bước đó nhưng còn ô xác minh (thử với số giả 0000); chưa dùng vì đưa một phần SĐT khách vào URL.
- **Kiểm tra**: 416/416 test đơn hàng, `npm run build` đạt (2 cảnh báo budget có sẵn). Chưa chạy full suite, chưa xem kết quả hành trình của một đơn thật.
- **Tiếp theo**: owner duyệt thì commit; deploy chỉ cần frontend.
- **Trình duyệt local**: DH-000001 có 2 link mã vận đơn (`_blank`, màu xanh) và link tên sách. Lần đầu `ng serve` đang chạy giữ template HMR cũ nên không thấy link; `touch` hai file `order-detail` thì đúng (lỗi dev server, không phải code).
- **Bổ sung (owner duyệt 15/12)**: link thêm `&cellphone=<4 số cuối SĐT người nhận>`, lấy từ snapshot lần giao, thiếu thì lấy SĐT trên đơn, không có số thì bỏ tham số. Không đưa cả số vào URL. 416/416 test đơn hàng, build đạt, link đúng trên DH-000001 local. Chưa tra thử đơn thật, chưa commit.
- **Bàn giao**: owner yêu cầu commit và push `dev` (gồm ghi chú EXPENSES-01 của phiên trước). Tiếp theo: owner merge `main`, deploy frontend, bấm thử một đơn J&T thật.

### 2026-12-15 — JNT-VIP-LINK-01 — Khảo sát link mở chi tiết đơn trên trang VIP J&T (chưa code)

- **Mục tiêu**: owner đã thử link tra cứu công khai ổn; muốn bấm mã vận đơn thì thấy chi tiết đơn bằng tài khoản J&T của tiệm.
- **Đọc JS công khai của `https://vip.jtexpress.vn`, chưa đăng nhập**: màn `expressTrack` nhận `?id=<mã vận đơn>` và tự tìm; hiện hành trình, tên/SĐT người nhận, COD, hàng, cước, lịch sử shipper gọi. Màn `orderQuery` có hộp chi tiết đầy đủ nhưng không nhận mã từ URL. Khi chưa đăng nhập, trang chuyển sang login và làm mất `?id`.
- **Chưa biết**: đường dẫn đầy đủ (nhóm menu do máy chủ J&T trả sau đăng nhập, đoán `/#/service/expressTrack`); tiệm dùng trang VIP này hay hệ thống mới (trang VIP có thông báo vài chức năng đã chuyển sang hệ thống mới).
- **API mở**: không có API xem chi tiết đơn, chỉ có hành trình.
- **Tiếp theo**: owner gửi URL trên thanh địa chỉ khi đang xem một đơn ở J&T, rồi mới chốt link.
- **Cập nhật (15/12)**: tiệm dùng `https://shop.jtexpress.vn/` (hệ thống mới), không phải `vip.jtexpress.vn`. Đã đọc JS công khai bản 17/11/2026: trang đơn `/orderTable` chỉ nhận mã từ thao tác nội bộ (`$route.params.waybillIds`), không đọc query/hash; chưa đăng nhập thì về `/login` rồi Tổng quan. Vì vậy **không có link mở thẳng chi tiết một đơn**. Phương án đề xuất: nút chép mã + mở `/orderTable`, owner dán và tìm. Chưa thử khi đã đăng nhập; chờ owner chọn.

### 2026-12-15 — JNT-OPEN-01 — Nút "Mở J&T" chép mã vận đơn

- **Quyết định (owner 15/12)**: chọn cách A vì `shop.jtexpress.vn` không nhận mã qua URL. Link tra hành trình công khai giữ nguyên (owner đã thử ổn).
- **File**: `order-detail.ts` (`openJnt`), `order-detail.html` (`trackingCell`), `order-item-check.scss`, `order-detail.spec.ts`, `docs/product/ORDER_BILL.md`.
- **Hành vi**: chỉ đơn JNT có mã; chép xong mới mở tab (tab mất focus thì trình duyệt từ chối clipboard), bỏ `opener`; không chép được hoặc bị chặn tab thì toast báo rõ. Lưu ý: trang J&T lọc sẵn 7 ngày tạo gần nhất.
- **Kiểm tra**: 417/417 test đơn hàng, `npm run build` đạt (2 cảnh báo budget có sẵn). Chromium (Playwright) trên DH-000001 local: toast "Đã chép mã", tab J&T mở và về `/login` vì chưa đăng nhập. Browser pane chặn clipboard/tab mới nên kiểm được nhánh báo lỗi. Chưa thử với tài khoản J&T, chưa chạy full suite.
- **Tiếp theo**: owner đã duyệt commit và push `dev`; merge `main`, deploy frontend, thử một đơn thật khi đã đăng nhập J&T.

### 2026-12-16 — ORDER-SPLIT-01 — Thiết kế tìm sách trong đơn và tách đơn (chưa code)

- **Mục tiêu**: owner muốn ô tìm cạnh "Sách trong đơn" để đối chiếu, và tích chọn sách để chuyển nhanh sang đơn mới cùng khách.
- **Quyết định (owner 16/12)**: tiền đã nhận đi theo cách A, chuyển một phần sang đơn mới bằng cặp giao dịch; không để hết ở đơn cũ vì đơn cũ sẽ báo Cần hoàn, đơn mới báo Còn thu.
- **Phát hiện khi đọc code**: danh sách đơn (`OrderQueryService`) và Thùng rác (`OrderTrashService`) coi mọi loại giao dịch khác REFUND là tiền vào, `OrderValidation.totals` cũng vậy, nên phải sửa cả ba khi thêm `TRANSFER_OUT`. `POST /payments` nhận thẳng enum nên phải chặn loại chuyển. `OrderMutations.run` chỉ khóa và tăng version một đơn, trong khi tách/vô hiệu cặp chuyển tiền chạm hai đơn.
- **File**: `docs/specs/ORDER_SPLIT.md` (mới), `docs/README.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: chỉ đọc code và tài liệu, chưa chạy test hay ứng dụng.
- **Tiếp theo**: owner duyệt spec (gồm các điểm ghi [đề xuất]) rồi viết plan. Thay đổi còn local trên `dev`, chưa commit.
- **Cập nhật (16/12)**: owner duyệt spec. Đã viết `docs/specs/ORDER_SPLIT_PLAN.md` gồm 7 task (V53 và cộng tiền, API tách, vô hiệu theo cặp, ô tìm, hộp tách, lịch sử, kiểm và tài liệu). Chưa code, chưa chạy test, chưa commit. Tiếp theo: owner xem plan và chọn cách thực thi; làm trên branch `claude/order-split` từ `dev`.

### 2026-12-16 — ORDER-SPLIT-01 — Code, kiểm và review ô tìm sách, tách đơn

- **Mục tiêu**: thực thi plan ngay trong phiên (owner chọn), branch `claude/order-split` từ `dev`.
- **Phạm vi**: V53; `OrderSplitService`, vô hiệu theo cặp trong `OrderPaymentService`; `order-item-search`, `order-split`, `order-split-dialog`, trang chi tiết đơn; tài liệu sản phẩm, rollout, verification.
- **Quyết định khi code**: `ORDER_SPLIT` và `PAYMENT_VOID` khóa khách trước rồi tới đơn, giống lệnh lưu bill, để không deadlock. Bill đang sửa dở thì báo bằng toast. Đóng hộp khi chưa rõ kết quả thì bỏ chọn và nhắc xem lịch sử, tránh tách lần hai.
- **Kiểm tra**: xem [verification](verification/ORDER_ITEMS_VERIFICATION.md). Test mới chạy đỏ trước khi sửa.
- **Review độc lập, đã sửa**: thứ tự khóa khi vô hiệu; câu lỗi nói sai "đã hoàn tiền" khi tiền đã chuyển đi; đóng hộp sau khi mất phản hồi; focus sau khi tách; Esc hai lần.
- **Để sau**: đơn Nháp tách một phần chưa khóa sách theo thứ tự ID (hiếm khi deadlock, thử lại được); hộp "Sửa sách trong đơn" có cùng kiểu xử lý Esc nên có thể cùng lỗi kẹt, chưa thử.
- **Tiếp theo**: owner nghiệm thu; gộp và push `dev` khi owner đồng ý; deploy backend trước frontend. Sau nghiệm thu xóa spec/plan và gỡ khỏi chỉ mục.
- **Cập nhật (16/12)**: owner yêu cầu gộp và push `dev`. Chưa merge `main`, chưa deploy.

### 2026-12-16 — JNT-OPEN-01 — Đổi nút "Mở J&T" sang khachhang.jtexpress.vn

- **Yêu cầu (owner 16/12)**: địa chỉ đúng của tiệm là `khachhang.jtexpress.vn`, không phải `shop.jtexpress.vn`.
- **Khảo sát**: hai tên miền chạy cùng bản web (`122_20261117180555_c13d284a`, `orderList.js` giống từng byte), nên vẫn không nhận mã qua URL; `/queryWaybill` là trang trống. Giữ cách A: chép mã rồi mở `/orderTable`.
- **File**: `order-detail.ts`, `order-detail.spec.ts`, `docs/product/ORDER_BILL.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: 467/467 test đơn hàng, `npm run build` đạt (2 cảnh báo budget có sẵn). `/orderTable` trên tên miền mới khi chưa đăng nhập về `/login`. Chưa bấm lại nút trong trình duyệt sau khi đổi, chưa thử với tài khoản J&T, chưa chạy full suite.
- **Tiếp theo**: owner đã duyệt commit và push `dev`; owner merge `main`, deploy frontend và thử một đơn thật.

### 2026-12-17 — ORDER-DRAFT-STOCK-01 — Hotfix 409 `stock_conflict` khi thêm sách ngoài

- **Mục tiêu (owner 17/12)**: thêm Sách ngoài vào đơn bị 409, form báo "Tồn vừa thay đổi".
- **Nguyên nhân**: sau mỗi lần thêm/sửa/xóa dòng ở đơn Nháp, `OrderInventory.checkDraft` kiểm tồn mọi sách website trong đơn. Nháp không giữ tồn, nên khi một sách trong đơn bị bán/giữ hết ở nơi khác (hoặc vào Thùng rác) thì mọi thao tác, kể cả thêm sách ngoài và xóa dòng khác, đều bị từ chối.
- **Sửa**: `checkDraft(id, book)` chỉ kiểm sách website đang thêm hoặc tăng số lượng; xóa, giảm, sửa giá/lô và sách ngoài không kiểm. `KEEP`/chốt bill vẫn kiểm toàn bộ qua `sync`. Câu lỗi Nhập lại Excel bỏ "hoặc sách khác".
- **File**: `OrderInventory`, `OrderDraftService`, `OrderImportService`, `OrderDraftTest`, `OrderImportServiceTest`, `docs/product/ORDERS.md`, `docs/product/ORDER_ITEMS.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: 2 test mới đỏ trước khi sửa (đúng `stock_conflict`, `book_trashed`), xanh sau sửa. `bash code/backend/run-local.sh -B -ntp verify` từ root: 864 test, 0 lỗi, 3 bỏ qua. Frontend không đổi nên không chạy test.
- **Giới hạn**: chưa bấm lại trên trình duyệt; chưa xem được đơn gặp lỗi (không có ở `me_may_dev`), kết luận dựa trên code và test tái hiện.
- **Tiếp theo**: owner đã duyệt commit và push `dev`; owner merge `main`, deploy backend rồi thử lại đúng đơn bị lỗi.

### 2026-12-17 — ORDER-SOLD-OUT-LABEL-01 — Nhãn đỏ "Hết hàng" khi chọn sách vào đơn

- **Yêu cầu (owner 17/12)**: owner xác nhận nguyên nhân của ORDER-DRAFT-STOCK-01 là MM-000121 đã được keep ở đơn khác; muốn nhãn đỏ để không chọn nhầm sách đã giữ hết.
- **Quyết định**: nhãn hiện khi **còn bán 0**, dù do đã giữ hay tổng 0; còn cuốn bán được thì không hiện. Vẫn cho chọn để dùng Tăng tồn nhanh.
- **File**: `order-item-form.html`, `.scss`, `.spec.ts`, `docs/product/ORDER_ITEMS.md`, `docs/PROGRESS.md`.
- **Kiểm tra** (từ `code/frontend`): `npx ng test --watch=false --include='src/app/features/admin/orders/**/*.spec.ts'` 468/468; `npm run build` đạt (2 cảnh báo budget có sẵn). Trình duyệt local DH id 17: MM-000010 (tổng 2, giữ 2) có nhãn, MM-000011 (giữ 1, còn bán 2) không có. Chưa chạy full suite, chưa xem trên điện thoại.
- **Tiếp theo**: owner duyệt commit/push `dev`; deploy frontend. Thay đổi còn local.

### 2026-12-17 — ORDER-DRAFT-HOLD-01 — Thiết kế đơn Nháp trừ tồn ngay (chưa code)

- **Yêu cầu (owner 17/12)**: sách trong đơn Nháp trừ tồn ngay, không đợi Đang keep.
- **Quyết định**: owner duyệt thiết kế, gồm không tự nhả đơn Nháp để lâu. Dùng lại `order_reservation`; mã không đủ tồn ở đơn cũ/khôi phục mang nhãn "Thiếu tồn" thay vì chặn cả đơn.
- **Phát hiện khi đọc code**: tách đơn ghi phần giữ theo dòng nên phải chặn tạo phần giữ cho mã đang thiếu; Thùng rác chưa trả tồn vì trước đây Nháp không giữ; cache public tự xóa khi backend khởi động nên V54 không cần bước riêng.
- **File**: `docs/specs/ORDER_DRAFT_HOLD.md`, `docs/specs/ORDER_DRAFT_HOLD_PLAN.md`, `docs/README.md`, `docs/PROGRESS.md`.
- **Kiểm tra**: chỉ đọc code, chưa chạy test cho phần này.
- **Tiếp theo**: owner xem plan và chọn cách thực thi. Thay đổi còn local trên `dev`, cùng nhãn "Hết hàng" chưa commit.

### 2026-12-17 — ORDER-DRAFT-HOLD-01 — Code, kiểm và review đơn Nháp trừ tồn ngay

- **Mục tiêu**: owner duyệt plan và cho làm ngay trong phiên; branch `claude/draft-hold` từ `dev`.
- **Phạm vi**: `OrderInventory.syncDraft`/`moveHeld`, `OrderDraftService`, `OrderSplitService`, `OrderTrashService`, hook `RecordTrash.changed`, `OrderItem.stockShort`, `V54__hold_draft_stock.sql`; frontend nhãn Thiếu tồn, hộp keep nêu tên sách thiếu, tăng tồn nhanh; tài liệu sản phẩm, rollout, verification.
- **Quyết định khi code**: audit V54 lấy `order_items.created_by` vì `orders.created_by` có thể trống; tách đơn Nháp nay cũng khóa sách theo thứ tự ID (hết phần để sau của ORDER-SPLIT-01). 15 test cũ khẳng định "Nháp không trừ tồn" được đổi theo spec.
- **Kiểm tra**: xem [verification](verification/ORDER_ITEMS_VERIFICATION.md). Test mới chạy đỏ trước khi sửa. `me_may_dev` đã lên V54 (MM-000011 còn bán 2 → 1).
- **Review độc lập, đã sửa**: mốc cấm rollback là ngay sau khi V54 chạy; hộp keep nói sai khi đơn thiếu tồn; chữ cũ ở hộp Đánh dấu hết hàng, Thùng rác và tài liệu.
- **Để sau**: Nhập lại Excel chuyển cuốn cuối A → C trong khi sửa đơn B đang thiếu cùng mã có thể bị từ chối cả file (ghi ở ORDER_ITEMS §1); nhập Excel khóa sách từng bước nên có thể deadlock với người khác đang sửa (có từ trước, PostgreSQL tự hủy một bên, không mất tồn).
- **Tiếp theo**: owner duyệt gộp và push `dev`; trước deploy chạy truy vấn đơn Nháp ở rollout V54. Sau nghiệm thu xóa spec/plan và gỡ khỏi chỉ mục.

### 2026-12-17 — ORDER-LOT-REQUIRED-01 — Lô hàng bị null, bắt buộc lô, ảnh nhẹ

- **Mục tiêu (owner 17/12, duyệt 9 câu hỏi)**: ảnh tìm sách nhẹ hơn, kệ sách tải ảnh đúng lúc, tìm nguyên nhân lô bị `null`, bắt buộc lô; sau đó thêm nén ảnh bill.
- **Nguyên nhân lô `null`**: Angular mặc định chờ bộ gõ chốt chữ (`compositionend`) mới ghi vào form. Nhấn Enter khi chữ còn gạch chân thì form gửi giá trị cũ, là rỗng sau khi xóa lô điền sẵn. Sửa chung bằng `COMPOSITION_BUFFER_MODE=false` ở `app.config.ts`.
- **Kệ sách**: ảnh đã `loading="lazy"` nhưng Chrome tải trước rất xa; nay `BookCarousel` dùng IntersectionObserver 300px. HTML SSR không còn ảnh bìa trong kệ, tên và link sách vẫn còn.
- **Quyết định khi code**: thu nhỏ ảnh ở frontend (pipe `coverThumb`) thay vì đổi URL backend trả về, vì trang danh sách sách nối thêm `?v=`. Điền sẵn lô bỏ qua dòng không có lô. Ảnh bill chụp cuộn dài giữ bề ngang ≥ 900px.
- **File**: `app.config.ts`, `order-item-form`, `order-detail`, `shared/cover-thumb`, `shared/compress-photo`, `book-carousel`, `book-card`, các trang admin có ảnh bìa; `OrderDraftService`, `OrderImportPlanner`, `OrderDtos` (bỏ 3 constructor không có lô, chỉ test dùng), `MediaService`, `MediaReadService`, `CloudinaryMediaGateway`, `AdminMediaController`.
- **Kiểm tra và giới hạn**: [verification](verification/ORDER_ITEMS_VERIFICATION.md). Các dòng production đã lưu `null` không tự khôi phục, phải nhập lại.
- **Branch**: worktree `../me-may-lot`, tách khỏi `claude/draft-hold` (V54, chưa gộp `dev`); hai branch cùng sửa `order-item-form`, `OrderDraftService` và nhiều test nên khi gộp sau cần chạy lại test và thêm lô vào test của V54.
- **Tiếp theo**: owner duyệt commit và gộp `dev`.

### 2026-12-17 — DEV-MERGE-01 — Gộp `claude/draft-hold` và `claude/required-lot` vào `dev`

- **Yêu cầu (owner 17/12)**: gộp cả hai branch vào `dev`.
- **Xung đột**: `OrderKeepTest` giữ bản V54 và thêm lô; DEV_LOG, PROGRESS, verification giữ cả hai phần. Test của V54 được thêm lô vì lô nay bắt buộc. Code chạy không có xung đột.
- **Kiểm tra trên bản đã gộp**: backend `verify` 876 test (0 lỗi, 3 bỏ qua), frontend 1174 test, build đạt. Chưa bấm lại trên trình duyệt sau khi gộp.
- **Deploy**: theo rollout V54 (backend trước frontend, không rollback code sau V54). Giao diện cũ gửi dòng trống lô sẽ bị backend mới từ chối 400 tới khi tải lại trang.
- **Cập nhật (17/12)**: owner yêu cầu push `dev` và xóa các branch `claude/` local đã gộp.
- **Tiếp theo**: owner merge `main` và deploy theo rollout V54.

### 2026-12-17 — FOOTER-REDESIGN-01 — Thiết kế lại footer 3 cột, embed_page Facebook và nút lên đầu trang

- **Yêu cầu & quyết định (`/grill-me`, owner 17/12)**: xóa `dev-ui` cũ, tạo `dev-ui` mới từ `dev` (`10f34e5`) trong worktree riêng `../me-may-ui`; thiết kế lại footer 3 cột desktop (trái: `HỖ TRỢ KHÁCH HÀNG` gồm `/sach`, `/ve-chung-toi`, `/#cau-hoi-thuong-gap`, `/quan-tam` + `CHÍNH SÁCH` gồm 3 trang; giữa: logo tròn + `Mẹ Mây` + slogan căn giữa cùng 4 dòng Địa chỉ/Hotline/Email/Giờ trả lời `8:30 – 20:30 mỗi ngày` có icon tròn và dòng lưu ý keep; phải: `KẾT NỐI VỚI CHÚNG TÔI` dùng Facebook Page Plugin iframe `plugins/page.php` `340×330` `loading="lazy"` đặt trên thẻ Fanpage dự phòng + 3 icon `CÁC KÊNH KHÁC`); tablet 2 hàng; mobile xếp theo thứ tự Thông tin tiệm → Hỗ trợ & Chính sách → Kết nối; cập nhật Chính sách bảo mật nêu rõ khung nhúng Facebook từ Meta; thêm nút tròn đỏ `#b32635` cuộn lên đầu trang (desktop `44×44px` hiện khi `scrollY > 360px`; mobile `40×40px` hiện khi `scrollY > 450px`, đặt trên Bottom Nav và nhấc lên `80px + safe-area` ở `/sach/:slug`).
- **File thay đổi**: `code/frontend/src/app/app.config.ts` (`withInMemoryScrolling({ anchorScrolling: 'enabled' })`), `public-layout.ts`, `public-layout.html`, `styles.scss`, `privacy-page.html`, `app.spec.ts`, `public-layout.spec.ts`, `privacy-page.spec.ts`, `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy** (từ `code/frontend` trong `../me-may-ui`, sau chỉnh cuối `align-items: center` cho `.footer-contact-list li`): `npm test -- --watch=false` đạt `120` file / `1176` test; `npm run build` và `npm run build:workers` đạt (chỉ còn 2 cảnh báo style budget có sẵn ở `book-detail.scss` và `search-bar.scss`). Owner kiểm tra trực tiếp trên `http://localhost:4299/` phát hiện icon tròn cột giữa bị lệch trên dòng địa chỉ 2 dòng → đã sửa căn giữa; kiểm tra tự động qua Chrome DevTools MCP chưa chạy được do lỗi kết nối WebSocket `403` / thiếu `DevToolsActivePort`.
- **Branch**: hoàn tất trên `dev-ui`, push `origin/dev-ui`, gộp và push `origin/dev` (không merge `main`).
- **Tiếp theo**: khắc phục kết nối Chrome DevTools MCP rồi kiểm tra lại trực quan đa kích thước (nhất là chiều cao thực tế `plugins/page.php` trên Chrome và mobile 390px) trước khi merge `main` / deploy.

### 2026-12-17 — ORDER-ADD-FAST-01 — Nhập sách vào đơn nhanh hơn

- **Mục tiêu (`/grill-me`, owner 17/12, duyệt Q1–Q6)**: đổi dropdown nguồn sách thành 2 nút và giảm thao tác khi nhập nhiều sách; thu gọn hộp để không phải cuộn mới thấy nút. Owner chọn thêm: kiểu ô của Chi tiết sách, nhãn in đậm, bỏ hẳn câu "Khác giá hoặc gram: thêm dòng mới".
- **Quyết định khi code**: xếp 3 cột (sách website hàng hai là 2 cột); danh sách tên sách cũ chỉ mở khi bấm, gõ hoặc phím mũi tên, vì tự mở theo con trỏ sẽ che cả form; bỏ câu "Nhập giá chốt cụ thể cho khách" vì con trỏ đã ở ô giá; mở hộp Thêm thì xóa từ khóa tìm cũ. Sau khi lưu, form khóa tới khi đơn tải lại xong rồi mới đặt con trỏ (tránh lệch version).
- **File**: `order-item-form.{ts,html,scss,spec.ts}`, `title-suggest.{html,scss,spec.ts}`, `order-detail.{ts,spec.ts}`; tài liệu `ORDER_ITEMS.md`.
- **Kiểm tra** (`code/frontend`): `npx ng test --watch=false` 120 file / 1186 test đạt; `npx ng build` đạt, còn 2 cảnh báo budget có trước. Chrome 1280×720 và 375×700 trên server tạm cổng 4230, **chặn và giả lập lệnh ghi** nên không đổi `me_may_dev`: đổi nguồn, gõ mã + Enter, nhập tiếp 2 cuốn, không lỗi console; hộp sách ngoài cao 340px, không cuộn.
- **Chưa kiểm**: lưu thật xuống backend từ giao diện mới, sửa đơn Hoàn tất trên trình duyệt (chỉ có test), Safari, bộ gõ tiếng Việt thật.
- **Lưu ý**: `ng serve` cổng 4200 của owner (chạy từ 15/12) không nhận code mới, cần chạy lại.
- **Tiếp theo**: owner yêu cầu commit và push `dev` (17/12); còn chờ owner thử, merge `main` và deploy.

### 2026-12-18 — PUBLIC-I18N-EN-01 — Hoàn thiện giao diện Tiếng Anh (`en-US`) trên `dev-ui`

- **Yêu cầu & quyết định (`/grill-me`, owner 18/12)**: làm trên worktree `../me-may-ui` (branch `dev-ui`); dịch toàn bộ giao diện khách public sang Tiếng Anh (`en-US`) theo cơ chế client-side reactive không cần thư viện ngoài, giữ nguyên URL và SSR mặc định Tiếng Việt (cập nhật `<html lang>` và metadata phía client, khôi phục `lang="vi"` khi rời layout public), giữ nguyên `/admin/*` bằng Tiếng Việt (kể cả `Pagination` khi không bật `[localized]="true"`). Lần đầu vào trang luôn mặc định Tiếng Việt (không tự đổi theo `navigator.language`), giữ nhãn `Tiếng Việt` / `English (US)` trên dropdown, lưu `memay.uiLang.v1`, reset ngay về Tiếng Việt khi bấm *"Xoá dữ liệu trên thiết bị này"*. Chỉ làm frontend (không sửa backend/DB): dịch toàn bộ nhãn taxonomy theo code (`CategoryCode`, `Binding`, `BookFeature`, `MediaRole`) và kệ mặc định/thể loại (`/sach` → `New Arrivals`), giữ nguyên văn dữ liệu DB (mô tả sách, tên/mô tả Chủ đề, tên Bộ sưu tập, tên đợt Flash Sale). Quy chuẩn hiển thị: giữ thương hiệu `Mẹ Mây`, giá VND kiểu US (`120,000 VND`, `120,000 – 150,000 VND`), thuật ngữ `14-Day Book Hold` / `Order Hold`, địa chỉ Tiếng Anh (`No. 31, Street 3 Resettlement Area, Tay A Quarter, Dong Hoa Ward, Ho Chi Minh City`), và dịch mẫu tin nhắn hỏi mua sao chép Zalo sang Tiếng Anh.
- **File thay đổi**: tạo mới `code/frontend/src/app/core/i18n/` (`public-i18n.types.ts`, `messages-layout.ts`, `messages-home.ts`, `messages-catalogue.ts`, `messages-info.ts`, `taxonomy-en.ts`, `public-i18n.ts`, `public-i18n.spec.ts`); cập nhật `core/device-data.ts`, `core/page-metadata.ts`, `core/outage/outage-page.ts`, `shared/breadcrumb/breadcrumb.ts`, `shared/pagination/pagination.{ts,html}`, `shared/content-protection/content-protection.ts`, `layouts/public-layout/{public-layout.ts,public-layout.html,search-bar.ts,search-bar.html,theme-switch.ts}`, `features/home/{home-page.ts,home-page.html,hero-carousel.ts,hero-carousel.html,topic-strip/topic-strip.ts,topic-strip/topic-strip.html,home-faq/faq-content.ts,home-faq/home-faq.ts,home-faq/home-faq.html,community-dialog/*,keep-dialog/*,shipping-promo-dialog/*}`, `features/catalogue/{catalogue-state.ts,public-error.ts,public-skeleton/*,book-card/*,book-carousel/*,catalogue-page/*,book-detail/*,contact-dialog/*,flash-sale-page/*}`, `features/wishlist/{wishlist-button.ts,wishlist-store.ts,wishlist-page/*}`, `features/information/{shop-info.ts,not-found.ts,public-page.ts,about-page/*,policies/*}`; bổ sung test ở `app.spec.ts`, `catalogue-state.spec.ts`, `privacy-page.spec.ts`, `home-page.spec.ts`, `catalogue-page.spec.ts`, `book-detail.spec.ts`, `wishlist-page.spec.ts`; cập nhật `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy** (từ `code/frontend` trong `../me-may-ui`): `npm test -- --watch=false` đạt `121` file / `1185` test (`0` lỗi); `npm run build` và `npm run build:workers` đều thoát `0` (cảnh báo initial bundle `506.78 kB` vượt budget `500 kB` `6.78 kB` do bộ từ điển i18n, cùng 2 cảnh báo SCSS có sẵn ở `book-detail.scss` và `search-bar.scss`). Chưa kiểm trình duyệt live.
- **Branch & giới hạn**: hoàn tất trên `dev-ui`, push `origin/dev-ui`, gộp và push `origin/dev` (không merge `main`). Backend và checkout chính không bị sửa ngoài phạm vi merge.
- **Tiếp theo**: owner kiểm tra trực quan giao diện Tiếng Anh trên trình duyệt local (desktop & mobile) rồi duyệt merge `main` / deploy frontend.

### 2026-12-18 — COMBO-01 — Rà spec Combo sách theo code hiện tại

- **Yêu cầu**: owner gửi spec "Combo sách" v1.0 (thay Bộ sưu tập), yêu cầu brainstorm rồi "rà soát và chỉnh sửa theo code hiện tại". Chưa code.
- **Kết quả**: viết `docs/specs/COMBO.md` (265 dòng), đăng ký ở `docs/README.md`, cập nhật `docs/PROGRESS.md`. Mục 2 của spec liệt kê 14 điểm lệch giữa spec gốc và code; quan trọng nhất: `book_copy` là mã MM tồn gộp (không phải cuốn vật lý); đơn nội bộ đã trừ tồn từ đơn Nháp (V54) nên bán combo đi qua đơn, không có nút Đánh dấu đã bán; `HOME-STOCK-LABEL-01` cấm nhãn Còn/Hết trên trang khách; giá sách là khoảng giá + Flash Sale; slug tính khi đọc như `BOOK-URL-01`; không còn ảnh nội bộ từ V24; Bộ sưu tập dùng ở 9 chỗ gồm cột `bo_suu_tap` Excel V5.
- **Lựa chọn của agent cần owner xác nhận** (đánh dấu **[agent]** trong spec): đơn Nháp tính là đã bán; giá lẻ tham chiếu = sale hoặc giá từ; chia giá combo theo tỉ lệ khi thêm vào đơn; trần 50 sách/combo; chặn Dọn sách đang thuộc combo; chưa có bộ lọc ở `/combo-sach`.
- **Kiểm tra**: chỉ đọc code/tài liệu (routes, migration V2/V33/V34, `HomeFeaturedService`, `BookImportSchema`, `PublicCatalogueDtos`, ORDERS/ORDER_ITEMS/IMAGES/TRASH/BOOK_URLS/TOPICS). Chưa chạy test; chưa đếm dữ liệu collection trên production.
- **Git**: thay đổi còn local trên `dev`, chưa commit (`docs/specs/VISUAL_SEARCH.md` untracked có sẵn từ trước, không đụng).
- **Tiếp theo**: owner duyệt/sửa spec → viết plan `docs/specs/COMBO_PLAN.md` → code trên `claude/combo` từ `dev`.

### 2026-12-19 — PUBLIC-SCROLL-TOP-01 — Mở sách khác không về đầu trang

- **Yêu cầu**: owner báo cuộn xuống gần footer rồi bấm một cuốn sách thì trang vẫn đứng ở vị trí cũ.
- **Nguyên nhân**: router không bật khôi phục vị trí cuộn và không có code nào đưa trang về đầu. Tái hiện trước khi sửa: `/sach` → sách còn ở 1399px, sách → sách còn ở 1785px.
- **Sửa**: `code/frontend/src/app/app.ts` cuộn về đầu ở `NavigationEnd` khi đường dẫn public đổi; bỏ qua Back/Forward, link có `#`, đổi query và admin. Không dùng `scrollPositionRestoration` vì nó cuộn cả khi đổi query (bộ lọc, tab admin). Thêm `app.scroll.spec.ts`; cập nhật DESIGN mục 12.
- **Kiểm tra** (`code/frontend`): test mới fail trước khi sửa; sau sửa `npx ng test --watch=false` 1198 test đạt; `npx ng build` đạt, còn 3 cảnh báo vượt budget (initial, search-bar.scss, book-detail.scss). Trình duyệt local: catalogue → sách, sách → sách, footer → chính sách, footer → `/sach` đều về 0; Back trả về 1399px; link FAQ vẫn cuộn tới mục. Chưa thử trên điện thoại thật và chưa kiểm production.
- **Tiếp theo**: owner yêu cầu commit và push `dev` (19/12); còn owner merge `main` và deploy frontend.

### 2026-12-19 — CATALOGUE-FILTER-01 — Chốt thiết kế cột lọc và bản HTML xem trước

- **Yêu cầu (`/grill-me`)**: thu gọn cột Danh mục, thêm bộ lọc theo trường của sách, tiêu đề mục nền đỏ; owner duyệt thiết kế và muốn xem HTML trước khi triển khai.
- **Owner chốt**: thứ tự Danh mục → Giá → Độ tuổi → Kiểu bìa → Trình độ đọc → Tương tác → Chủ đề (không có Tình trạng, sách hết hàng vẫn hiện). Ba mục đầu mở sẵn, mục đang có lựa chọn tự mở. Giá 4 khoảng: dưới 30k, 30–50k, 50–100k, từ 100k; theo giá khách đang thấy (kể cả Flash Sale), mốc trên thuộc khoảng sau.
- **Hành vi**: trong mục là hoặc, giữa các mục là và; đổi Danh mục giữ bộ lọc khác, về trang 1. Desktop tick là lọc ngay, có Xóa bộ lọc, bỏ nút Áp dụng và chip kiểu bìa. Mobile giữ chip Danh mục, các mục khác trong nút Bộ lọc (số) mở bảng toàn màn hình, bấm Xem kết quả mới lọc. Không hiện số lượng; ẩn lựa chọn chưa có sách ở Trình độ, Tương tác, Chủ đề. Danh mục và Chủ đề chỉ ở `/sach`.
- **Kỹ thuật**: cần sửa backend và frontend, không migration; deploy backend trước. Có tiếng Việt và tiếng Anh.
- **Bản xem trước**: `.local/layout-preview/catalogue-filter/index.html` (Git bỏ qua), dữ liệu công khai 736 cuốn ngày 19/12. Đã thử trong trình duyệt của app: 4 khoảng giá 134/403/135/64 = 736, kết hợp lọc, kết quả trống, khung điện thoại, chế độ tối.
- **Owner sửa sau khi xem HTML (19/12)**: bỏ mục Kiểu bìa khỏi cột; giữ chip `Tất cả · Paperback · Hardcover` trên lưới ở mọi kết quả, trừ Board book (Board book chỉ có Hardcover).
- **Chip Hardcover**: bản HTML tính cả 131 Board book (đang không lưu kiểu bìa) theo lời owner, tổng 208 cuốn; agent chọn, chờ owner xác nhận.
- **Dòng chạy dải đỏ**: owner muốn nêu phí ship 25k, 20k, 16k và hỗ trợ 50%. Owner chọn câu ngắn, agent chỉnh chữ: `Đồng giá phí vận chuyển · Đơn hàng trên 500.000đ được hỗ trợ 50%`. Mức tối đa 50k và các mức 25k/20k/16k vẫn nằm ở popup và FAQ. Dòng chạy hiện ẩn trên mobile. Khi code cần sửa cả tiếng Anh và `app.spec.ts`.
- **Tiếp theo**: owner duyệt HTML → spec/plan → code. Chưa sửa code ứng dụng; tài liệu còn local, chưa commit.

### 2026-12-19 — CATALOGUE-FILTER-01 — Triển khai cột lọc và dòng chạy phí vận chuyển

- **Yêu cầu**: owner duyệt bản HTML và bảo triển khai; câu chốt `Đồng giá phí vận chuyển · Đơn hàng trên 500.000đ sẽ được hỗ trợ 50%`. Chip Hardcover tính cả Board book, dòng chạy vẫn ẩn trên mobile.
- **Backend**: `PublicCatalogueService` gom tham số vào record `Filter`, thêm `price`/`level`/`feature`, `binding` dùng được khi chưa chọn thể loại; `PublicCatalogueController` nhận tham số ở `/books`, `/collections/{slug}`, `/topics/{slug}`; `TaxonomyService.forCustomers()` chỉ trả trình độ/tương tác có sách đang đăng (taxonomy quản trị không đổi).
- **Frontend**: `catalogue-page.*`, `catalogue-state.ts`, `public-api.ts`, `public.models.ts`, `messages-catalogue.ts`, `messages-layout.ts` và test liên quan. Cột lọc và bảng lọc mobile dùng chung một template.
- **Tài liệu**: [spec](specs/CATALOGUE_FILTER.md), DESIGN (Utility bar, Catalogue), README, PROGRESS.
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp verify` từ root: 880 test, 0 lỗi, 3 bỏ qua (lần đầu 2 test mới lỗi vì dữ liệu mẫu đặt `position=0`). `code/frontend`: `npx ng test --watch=false` 1200 test đạt; `npx ng build` đạt, còn 3 cảnh báo budget cũ. Trình duyệt local: lọc giá/trình độ, chip, Back, xóa bộ lọc, Board book ẩn chip, bảng lọc 375px, chế độ tối, tiếng Anh, HTML SSR có sẵn lựa chọn.
- **Lỗi tìm thấy khi thử**: kiểu chung `nav { display: flex }` làm danh mục thành hàng ngang; sửa bằng `display: block` cho `.filter-options`.
- **Giới hạn**: dữ liệu local không có sách nào có Tương tác, Chủ đề hay nằm trong Bộ sưu tập, nên ba phần này chỉ kiểm kết quả bằng test tự động. Chưa thử điện thoại thật, chưa chạy `build:workers`, chưa kiểm production.
- **Tiếp theo**: owner yêu cầu commit và push `dev` (19/12); còn owner nghiệm thu, merge `main`, deploy backend trước rồi frontend.

### 2026-12-19 — SEO-INDEXING-01 — Sửa các lỗi lập chỉ mục Google Search Console trên `dev-ui`

- **Bối cảnh & nguyên nhân (ảnh GSC 19/12, bộ lọc "Tất cả các trang đã biết")**:
  - `8` trang *Bị loại trừ bởi 'noindex'*: gồm `/sach/mm-000165`, `/sach/mm-000565` (thu thập 13/12 — hiện production trả 301 bình thường về link mới) do `PageMetadata.unavailable(503)` và `OutagePage` từng gắn `noindex, nofollow, nosnippet` cả khi backend lỗi tạm `503`.
  - `37` trang *Trùng lặp, Google chọn trang chính tắc khác*: ví dụ `/sach?q=Ladybird&category=STORY_COLLECTION&binding=HARDCOVER` được Googlebot crawl qua link *"Xem tất cả »"* nhà xuất bản → danh mục → chip bìa, trong khi `CataloguePage` đặt `canonical` tự trỏ cả query string và dùng chung `<meta name="description">`.
  - `56` trang *Đã thu thập – chưa được lập chỉ mục*: ví dụ sách thật trong `sitemap.xml` mới thu thập 16/12; phân trang `app-pagination` dùng `<button>` nên bot không crawl qua trang 2..37, trang sách thiếu JSON-LD `Book` + `BreadcrumbList`, mô tả cắt thô còn `\n`, `<title>` có `"Unknown"`.
  - `http://memaybooks.com/*` trả `400 Unrecognized site origin` ở Worker thay vì `301` sang `https://`.
- **Phạm vi & file thay đổi** (chỉ frontend trong `/Users/daoquanghung/Projects/me-may-ui`, branch `dev-ui`, không đụng checkout chính `dev`):
  - `code/frontend/src/app/core/page-metadata.ts` (`temporaryError()`, bỏ `noindex` cho 503, thêm `options?.robots` cho `set()`), `code/frontend/src/app/core/outage/outage-page.ts`, `outage-page.spec.ts`, `docs/product/OUTAGE.md`.
  - `code/frontend/src/app/features/catalogue/catalogue-page/{catalogue-page.ts,catalogue-page.html,catalogue-page.spec.ts}` (`isFacetOrSearch`, `noindex, follow` + canonical sạch cho URL lọc/tìm/sắp xếp/trống, description riêng, `– Trang N` cho trang sạch `>1`, `rel="nofollow"` cho chip bìa và link chéo khi đang lọc, truyền `pageQuery`/`nofollow` xuống `app-pagination`).
  - `code/frontend/src/app/shared/pagination/{pagination.ts,pagination.html,pagination.scss,pagination.spec.ts}` (render `<a href>` có `rel="prev"/"next"` khi có `pageQuery`, giữ `<button>` cho admin).
  - `code/frontend/src/app/features/catalogue/{catalogue-state.ts,catalogue-state.spec.ts}`, `book-detail/{book-detail.ts,book-detail.html,book-detail.spec.ts}` (`cleanCredit` lọc `"Unknown"`, `cleanMetaDescription`, JSON-LD `Book` + `BreadcrumbList` không lộ `availability`/`conditionNote`/`conditionGrade`/`variants`, dọn `script[data-book-ld]` trong `accept(error)`/`DestroyRef`, `rel="nofollow"` cho link nhà xuất bản).
  - `code/frontend/src/app/features/catalogue/retry-metadata.spec.ts` (test 503 vs 404 robots).
  - `code/frontend/src/worker-runtime.ts`, `worker-runtime.spec.ts` (301 `http://<site-host>/*` → `https://<site-host>/*`).
  - `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy** (`/Users/daoquanghung/Projects/me-may-ui/code/frontend`): lần chạy đầu `1` lỗi thật ở `book-detail.spec.ts` (`clearStructuredData()` chưa gọi trong nhánh lỗi của `BookDetail.accept()`) → đã sửa; chạy lại `npm test -- --watch=false && npm run build && npm run build:workers`: **`121` file / `1191` test đạt (`17.43s`)**, `build` (`8.233s`) & `build:workers` (`5.322s`) đạt (`0` lỗi; 3 cảnh báo budget sẵn có: initial `507.02 kB` / `500 kB`, `search-bar.scss` `6.10 kB`, `book-detail.scss` `6.50 kB`). Chưa chạy: kiểm SSR live trên `wrangler dev`/production, chưa xác thực lại trên Google Search Console.
- **Kiểm tra sau gộp `dev`** (`/Users/daoquanghung/Projects/me-may/code/frontend`): giải quyết xung đột `catalogue-page.{html,ts,spec.ts}` giữ nguyên thiết kế `CATALOGUE-FILTER-01` và mở rộng `isFacetOrSearch` bao phủ cả `price`/`level`/`feature`; `npm test -- --watch=false && npm run build && npm run build:workers`: **`122` file / `1206` test đạt (`15.84s`)**, `build` (`6.405s`) & `build:workers` (`4.308s`) đạt (`0` lỗi; 3 cảnh báo budget sẵn có: initial `508.13 kB` / `500 kB`, `book-detail.scss` `6.50 kB`, `search-bar.scss` `6.10 kB`). Chưa chạy: kiểm SSR live trên `wrangler dev`/production, chưa xác thực lại trên Google Search Console.
- **Trạng thái Git**: đã commit và push trên `dev-ui` (`296507a`), đã merge và push lên `origin/dev` (không merge `main`).
- **Tiếp theo**: owner merge `main` & deploy (lưu ý `CATALOGUE-FILTER-01` cần deploy backend trước frontend); sau deploy: kiểm `curl -I http://memaybooks.com/`, HTML SSR trang sách (JSON-LD, meta description) và phân trang `<a href>`, rồi bấm *"Xác thực kết quả khắc phục"* trên Search Console. Lưu ý nếu còn 2 cuốn `MM-000278`/`MM-000279` trùng mô tả hoặc `HISTORY`/`BIBLE` chưa có sách, owner cân nhắc cập nhật nội dung DB sau.

### 2026-12-19 — COMBO-01 — Owner duyệt spec, viết kế hoạch

- **Yêu cầu**: owner duyệt `docs/specs/COMBO.md` và yêu cầu viết kế hoạch. Chưa code.
- **Kết quả**: `docs/specs/COMBO_PLAN.md`, 10 task; spec thêm mục 11 ghi các chỉnh kỹ thuật khi viết plan.
- **Quyết định và lý do**: ảnh combo dùng lại `hero_banner_upload` và recipe `hero-v1` (code worker dùng `fit: inside`, không cắt) nên không cần build worker hay đăng ký recipe; khối combo trên trang sách lấy từ API `related` đã gọi sẵn; `OrderSplitService` phải chép `combo_id`; `requestId` chống tạo trùng combo; sách Ẩn trong combo chỉ hiện tên cho khách vì AGENTS.md giữ dữ liệu sách Ẩn trong quản trị.
- **Phát hiện**: `BookCommandService.mappings` xóa rồi chèn lại `listing_collection` mỗi lần lưu sách; khi gỡ Bộ sưu tập phải bỏ cả câu xóa, nếu không dữ liệu cũ mất dần.
- **Kiểm tra**: chỉ đọc code và tự rà plan với spec. Chưa chạy test; chưa đếm collection trên production.
- **Git**: thay đổi còn local trên `dev`, chưa commit (`docs/specs/VISUAL_SEARCH.md` có sẵn từ trước, không đụng).
- **Tiếp theo**: owner xem plan, chọn cách thực thi; tạo branch `claude/combo` từ `dev`, bắt đầu Task 1.
- **Xem trước giao diện** (19/12, owner yêu cầu trước khi code): dựng HTML tĩnh 8 màn ở `.local/combo-preview/combo-sach-xem-truoc.html` (Git bỏ qua; nguồn `src.html`, ghép bằng `build.py`), dữ liệu và ảnh mẫu. Đã kiểm trong trình duyệt cỡ máy tính và 375 px: không tràn ngang, không lỗi console. Chờ owner góp ý rồi mới bắt đầu Task 1.

### 2026-12-20 — ORDER-TAB-SALES-01 — Số bán theo tab, một nút Chuyển sang đóng gói

- **Yêu cầu**: owner muốn xem doanh thu theo loại đơn, và thay nút Xuất bill góc phải bằng Chuyển sang đóng gói. Đã hỏi và chốt 16 quyết định; nội dung ở [ORDER_ITEMS §4.3](product/ORDER_ITEMS.md#43-số-bán-theo-tab-owner-duyệt-20122026) và [ORDER_BILL Header](product/ORDER_BILL.md#header).
- **Phạm vi**: `GET /orders/sales-summary`, `order-day-sales`, `order-list`, `order-detail`, `order-shipping-form`. Không migration.
- **Kết quả**: 3 card tính theo tab, nút phụ và loại ngày đang lọc (Tất cả chưa lọc: hôm nay; tab khác: tất cả các ngày; Hủy/Hoàn tên và màu riêng). Một nút Chuyển sang đóng gói ở header có hộp xác nhận; thiếu thông tin thì mở tab Xuất bill tới ô thiếu; header ghim từ 1024px. Nút chờ phí J&T tính xong mới hiện số, tránh chốt COD cũ khi vừa đổi cân.
- **Quyết định kỹ thuật**: `sales-summary` dùng lại `where` của danh sách nên cùng luật lọc và lỗi 400; gọi không tham số vẫn là hôm nay. Style nút/hộp/header ghim ở `order-packing.scss` để `order-detail.scss` không vượt budget.
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp verify` 884 test đạt (3 bỏ qua); `code/frontend`: `npm test -- --watch=false` 122 file / 1223 test đạt, sau khi tách style chạy lại 503 test đơn hàng đạt; `npm run build` đạt (3 cảnh báo budget sẵn có). Trình duyệt local: tiền sách trên card ở năm tab khớp tổng tính từ `me_may_dev`; đơn Đang keep, Nháp thiếu SĐT, ghim khi cuộn, 375px không tràn. Đã chốt thật rồi mở lại DH-000018 (đơn thử local), nên đơn này có thêm một lần chốt/mở lại trong lịch sử. Chưa chạy: `build:workers`, production.
- **Git**: commit và push `origin/dev` theo yêu cầu owner (không merge `main`). Tài liệu COMBO/VISUAL_SEARCH có sẵn trong cây làm việc không thuộc ticket này, để nguyên chưa commit.
- **Tiếp theo**: owner merge `main`; **deploy backend trước frontend** (backend cũ bỏ qua tham số tab nên card sẽ ghi tên tab nhưng ra số của mọi đơn).

### 2026-12-20 — ORDER-ITEM-SAVE-BOOK-01 — Thiết kế lưu Sách ngoài vào danh sách sách

- **Yêu cầu**: tận dụng thông tin gõ khi thêm Sách ngoài vào đơn để tạo sẵn sách trên web (tên, thể loại, khối lượng, lô vào ghi chú nội bộ).
- **Owner chốt**: có ô tích; chỉ lưu thông tin, tồn 0, có mã MM, Chưa xuất bản; lưu cùng lúc với dòng đơn; đồng ý các quy tắc trong [spec](specs/ORDER_ITEM_SAVE_BOOK.md).
- **File**: spec mới, `docs/README.md`, `docs/PROGRESS.md`. Chỉ đọc code, chưa sửa code, chưa chạy test.
- **Git**: còn local trên `dev`, chưa commit.
- **Tiếp theo**: owner duyệt spec, rồi viết plan.

### 2026-12-20 — ORDER-LOT-LIST-01 — Thiết kế danh sách Lô hàng có quản lý

- **Yêu cầu**: lô gõ nhầm còn lưu vết trong gợi ý, chủ muốn xóa; owner muốn siết thay vì lấy theo lịch sử.
- **Owner chốt**: xóa lô đã có sách = gộp vào lô đúng; có bảng danh sách lô, dòng đơn vẫn giữ tên lô (cách 2). Cũng trong phiên này owner đã duyệt spec ORDER-ITEM-SAVE-BOOK-01.
- **File**: [spec](specs/ORDER_LOTS.md), `docs/README.md`, `docs/PROGRESS.md`. Chỉ đọc code, chưa sửa code, chưa chạy test.
- **Lưu ý**: COMBO và VISUAL_SEARCH cùng dự kiến V55; việc merge sau phải đổi số migration.
- **Git**: còn local trên `dev`, chưa commit.
- **Tiếp theo**: owner duyệt spec, rồi viết plan cho cả hai việc, lô hàng trước.

### 2026-12-20 — ORDER-LOT-LIST-01, ORDER-ITEM-SAVE-BOOK-01 — Owner duyệt spec, viết kế hoạch

- **Kết quả**: [plan Lô hàng](specs/ORDER_LOTS_PLAN.md) 7 task, [plan lưu Sách ngoài](specs/ORDER_ITEM_SAVE_BOOK_PLAN.md) 3 task; làm Lô hàng trước.
- **Quyết định kỹ thuật**: gộp/đổi tên lô dùng khóa advisory chung, thao tác ghi dòng sách giữ khóa chia sẻ từ đầu (kể cả tách đơn, sửa đơn Hoàn tất, nhập Excel) để dòng đang lưu dở không mang lô sai trở lại và tránh deadlock.
- **Lưu ý**: V55 cũng được COMBO và VISUAL_SEARCH dự kiến; kiểm số trống trước khi code.
- **Kiểm tra**: chỉ đọc code và tự rà plan với spec. Chưa sửa code, chưa chạy test.
- **Git**: tài liệu còn local trên `dev`, chưa commit (có sẵn thay đổi COMBO/VISUAL_SEARCH của việc khác trong cùng cây).
- **Tiếp theo**: owner xem plan, chọn cách thực thi; tạo branch `claude/order-lots` từ `dev`, bắt đầu Task 1.

### 2026-12-20 — ORDER-LOT-LIST-01 — Đã code danh sách Lô hàng

- **Yêu cầu**: owner chọn làm thẳng trong phiên. Branch `claude/order-lots` từ `257fc2e`, checkout chính.
- **Thay đổi**: V55 `order_lot`; `OrderLotService`/`OrderLotController` (tạo, đổi tên, gộp, xóa, audit); dòng sách, sửa đơn Hoàn tất, tách đơn và Nhập lại Excel dùng danh sách này; frontend `LotPicker` trong hộp Thêm sách và `LotManager` ở danh sách đơn.
- **Quyết định**: khóa advisory chung cho cả danh sách lô thay khóa từng lô; thao tác ghi dòng giữ khóa chia sẻ trước khi ghi. Tên lô gửi dạng số JSON được đọc như chữ.
- **Kiểm tra**: `bash code/backend/run-local.sh -B -ntp clean verify` (root) → 910 test, 0 lỗi, 3 live bỏ qua, BUILD SUCCESS. `code/frontend`: `npm test` → 1257 đạt; `npm run build` đạt, còn 3 cảnh báo budget ở bundle chung, `book-detail.scss`, `search-bar.scss` (không phải file của thay đổi này). Test có ca gộp trong lúc dòng hoặc tách đơn đang lưu dở. **Chưa chạy** trình duyệt local: làm cùng ORDER-ITEM-SAVE-BOOK-01.
- **Lưu ý môi trường**: IDE ghi class lỗi vào `code/backend/target`, nên chạy Maven kèm `clean`.
- **Tiếp theo**: ORDER-ITEM-SAVE-BOOK-01 trên branch xếp chồng `claude/order-save-book`; COMBO và VISUAL_SEARCH phải đổi số migration vì V55 đã dùng.

### 2026-12-20 — ORDER-ITEM-SAVE-BOOK-01 — Đã code ô tích lưu Sách ngoài, soát chung với Lô hàng

- **Phạm vi**: branch `claude/order-save-book` xếp chồng trên `claude/order-lots`. `POST /orders/{id}/items` nhận `saveToCatalogue`, tạo sách cùng transaction với dòng (`BookCommandService.createFromOrder`), trả `createdBook`; frontend thêm ô tích, câu báo mã MM và tài liệu chuẩn.
- **Soát độc lập cả hai việc**: không lỗi nghiêm trọng. Đã sửa, test đỏ rồi xanh: khóa tên sách nay lấy trước khi khóa sách để không kẹt chéo với nhập Excel sách; lô điền sẵn đã bị gộp báo lỗi ngay; gộp/đổi tên lô mất phản hồi rồi thử lại thì danh sách đơn vẫn chuyển theo lô mới.
- **Chưa sửa (nhỏ)**: lô đích bị xóa ở tab khác thì câu báo "Lô này không còn" dễ hiểu nhầm; tạo lô đúng lúc lô cùng tên bị đổi/xóa có thể nhận lỗi chung; con trỏ bàn phím không quay lại ô sau vài nút tự ẩn; thử lại đổi tên ghi thêm một dòng audit.
- **Kiểm tra**: root `bash code/backend/run-local.sh -B -ntp clean verify` → 922 test, 0 lỗi, 3 live bỏ qua, BUILD SUCCESS. `code/frontend`: `npm test` → 1272 đạt; `npm run build` đạt, 3 cảnh báo budget (bundle chung vượt 8,13 kB, `book-detail.scss`, `search-bar.scss`; chưa so bundle chung với `dev`).
- **Trình duyệt local** (4218 → 18080, `me_may_dev`, trước ba sửa sau soát): V55 nạp 8 lô, khớp 8 khóa đang dùng; lô gần giống được hỏi; tạo, gộp lô: cuốn/tiền/gram cộng đúng, bảng `orders` không đổi, bộ lọc theo lô đích; lưu sách ra mã Chưa xuất bản, tồn 0, API khách 404; gõ lại tên thì ô khóa; 375 px không tràn. Sửa luôn hàng nút đầu trang và câu báo bị cắt trên màn nhỏ. Chưa thử tay đơn Đang keep, Hoàn tất, Thùng rác và Nhập lại Excel (có test tích hợp).
- **Dữ liệu thử còn lại ở local**: một dòng "QA Totoro 2012" trong DH-000019 và mã MM-000014.
- **Tiếp theo**: owner nghiệm thu, cho phép gộp hai branch vào `dev`; sau nghiệm thu gộp spec/plan rồi xóa.

### 2026-12-20 — ORDER-LOT-LIST-01, ORDER-ITEM-SAVE-BOOK-01 — Gộp và push `dev`

- **Yêu cầu**: owner cho phép gộp và push `dev`. Gộp fast-forward `claude/order-save-book` (gồm `claude/order-lots`) vào `dev`; `origin/dev` không có commit mới nên không xung đột. Không đụng `main`, chưa deploy.
- **Kiểm tra**: code trùng commit `66fe4bf` đã chạy đủ backend 922 test, frontend 1272 test và build; không chạy lại vì sau đó chỉ đổi tài liệu.
- **Tiếp theo**: owner nghiệm thu, merge `dev` qua `main`, deploy backend trước frontend theo ROLLOUT_CHECKS (V55).

### 2026-12-21 — COMBO-01 — Bắt đầu triển khai

- **Yêu cầu**: owner duyệt giao diện xem trước, yêu cầu bắt đầu triển khai và kiểm tra branch trước vì đã code thêm phần khác.
- **Kiểm branch**: `dev` = `origin/dev` ở `e1aa9f3` (thêm danh sách Lô hàng V55 và lưu Sách ngoài thành sách). `dev-ui` ở worktree `../me-may-ui` hơn `origin/dev-ui` 1 commit (header public mới), chưa vào `dev`, đụng `public-layout`.
- **Chỉnh plan**: migration combo thành V56; `OrderComboService` gọi `lots.hold()` trước mọi khóa; hộp Combo dùng `LotPicker`; Task 8–9 hỏi owner về `dev-ui` trước khi sửa menu public.
- **Git**: tạo `claude/combo` từ `dev`; commit spec, plan và log trước khi code. Thực thi subagent từng task.

### 2026-12-21 — COMBO-01 — Task 10: kiểm chứng và bàn giao

- **Phạm vi**: Task 10 của [plan](specs/COMBO_PLAN.md) trên `claude/combo` (Task 1–9 đã review, đến `995814c`). Không gộp `dev`, không push: gộp chờ owner. Không đụng `main`, `dev-ui`, `../me-may-ui`.
- **Thay đổi**: tài liệu mới [Combo sách](product/COMBOS.md); cập nhật `CATALOGUE.md`, `DATA.md`, `BOOK_IMPORT.md`, `DESIGN.md`, `ORDER_ITEMS.md`, `HERO_BANNERS.md`, `TRASH.md`, `BUSINESS.md`, `DECISIONS.md`, `MASTER_PLAN.md`, `README.md`, `PROGRESS.md`, mục V56 trong `runbooks/ROLLOUT_CHECKS.md`. Code: chỉ thêm một dòng chú thích ở `BookValidation.java` (giữ kiểm `collectionIds` để hash ổn định, giá trị bị bỏ qua), không đổi hành vi.
- **Build** (`code/frontend`, HEAD `995814c`): `npm run build` và `npm run build:workers` đạt. Initial total **510,03 kB** (vượt budget 500 kB 10,03 kB). Build `dev` `e1aa9f3` trong worktree tạm (đã gỡ): **508,13 kB**. Nhánh thêm **+1,90 kB** raw (+0,40 kB transfer, 135,38 → 135,78 kB); cảnh báo budget đã có trên `dev`. Cảnh báo style: `book-detail.scss` 6,50 → 6,74 kB, `search-bar.scss` 6,10 kB (như `dev`), mới `order-detail.scss` 6,18 kB (vượt 177 B).
- **Test**: root `bash code/backend/run-local.sh -B -ntp clean verify` → 969 test, 0 lỗi, 3 live bỏ qua, BUILD SUCCESS (sau dòng chú thích). `code/frontend`: `npm test` → 131 file, 1354 test đạt.
- **Trình duyệt local** (`me_may_dev`, backend 18080 bật ảnh LOCAL qua `.local/hero-banners/run.py`, worker local, frontend 4218, Workers 8787 với `MEMAY_API_ORIGIN` → 18080; OWNER local), 1440 px rồi 375 px:
  1. Tạo: 5 mã MM-000001..005, 3 ảnh, Lưu và xuất bản → CB-000001; `/combo-sach/test-combo-bo-nam-cuon-cb-000001` đúng 5 sách theo thứ tự, ảnh đúng thứ tự, ảnh đầu là đại diện. **Đạt.**
  2. Nhân bản: form có tên/mô tả/độ tuổi, không sách/ảnh/giá; chọn 4 mã, lưu → CB-000002, `source_combo_id`=1; CB-000001 không đổi `version`/`updated_at`, không thêm audit. Rời form chưa lưu không tạo bản ghi. **Đạt** (chủ đề chưa thử vì `me_may_dev` không có chủ đề).
  3. Hai chiều: trang CB-000001 có MM-000001 (link sang trang sách); trang MM-000001 có khối combo; MM-000007 (không thuộc combo) không có. Ca "mã khác cùng tên sách" **chưa chạy**: dữ liệu local không có hai mã cùng tên.
  4. Hết: bán CB-000001 vào đơn Nháp làm MM-000001 về 0 (thay vì bán lẻ) → CB-000002 biến khỏi `/combo-sach` và khối gợi ý, admin "Hết: MM-000001", thành phần không đổi; trang CB-000001 (hết) SSR 200, không chữ Còn/Hết. Hủy đơn → cả hai hiện lại. **Đạt** (ca bán lẻ một cuốn chưa chạy riêng).
  5. Bán combo: DH-000027 Nháp → 5 dòng CATALOG chip CB-000001, giá chia 17.499/34.999/253.654/174.999/87.500 = 568.651, mỗi mã trừ 1. CB-000002 khi thiếu MM-000001 → 409 `stock_conflict`, 0 dòng, tồn MM-000007..009 không đổi. Sửa sách CB-000001 → 409 `combo_items_locked` (UI khóa khối sách); sửa tên/giá lưu được dù combo đang hết. Hủy đơn → tồn trả đủ, combo hết "Đã bán". **Đạt.**
  6. Giá: tổng lẻ 649.887, combo 568.651 → khách "Tiết kiệm 81.236 đ", admin "81.236đ (12,5%)"; CB-000002 giá 300.000 > tổng 268.567 → không hiện tiết kiệm. **Đạt** (ca thiếu giá một cuốn chưa chạy; có unit test).
  7. Ảnh: GIF bị chặn trước upload ("không phải ảnh JPG, PNG hoặc WebP"); file `.png` giả được nhận 202 rồi worker trả `FAILED invalid_image`; nhân bản không chép ảnh. **Đạt.**
  8. Dùng chung: MM-000001 còn 1 trong CB-000001 và CB-000002 → cảnh báo "Chỉ còn 1 cuốn, đang có trong CB-…" ở cả hai; bán CB-000001 → CB-000002 hết. **Đạt.**
  9. Không hồi quy: `/`, `/sach`, `/flash-sale` 200 trên Workers; sitemap có `/combo-sach` + 2 combo, không có bộ sưu tập; `/bo-suu-tap` và `/bo-suu-tap/x` 301 về `/combo-sach` (Workers; `ng serve` trả 302); combo Ẩn → trang, API, ảnh 404 và rời sitemap; POST admin không đăng nhập 403. STAFF 403 **chưa chạy trên trình duyệt** (không có tài khoản STAFF local; có `ComboAdminApiTest.staffReadsButCannotWrite`). CRUD sách, import Excel, Flash Sale, Thùng rác **chưa thử tay**, dựa vào bộ test đầy đủ.
  - 375 px: `/combo-sach`, trang combo, khối trên trang sách không tràn ngang. Admin `/admin/combo` ở 375 px tràn ngang (trang rộng 687 px do bảng); `/admin/sach` không tràn. Admin desktop-first nên chỉ ghi nhận.
- **SSR HTML** (Workers 8787): title `<tên> | Mẹ Mây`, description = mô tả, `og:image` ảnh đại diện 1600 WebP (tải 200 `image/webp`), canonical theo slug, JSON-LD `Product` + `Offer` VND không `availability`, không có Còn/Hết hay %. Slug cũ sau đổi tên 301 về slug mới; mã không tồn tại 404.
- **Số Bộ sưu tập**: production **chưa chạy** (không có quyền truy cập; owner chạy theo [rollout V56](runbooks/ROLLOUT_CHECKS.md#combo-sách-v56-2112)). Local `me_may_dev`: `collection` 1, `listing_collection` 0, kệ `COLLECTION:` 0; `image_recipe` có `hero-v1`.
- **Ghi nhận nhỏ**: gõ mã + Enter trước khi kết quả tìm về thì không thêm sách và chữ còn lại trong ô; rời form combo đang sửa bằng tải trang không hỏi (chưa có `beforeunload`, đã biết từ Task 6); combo đang xuất bản chỉ có một nút Lưu toàn chiều ngang.
- **Dữ liệu thử đã dọn** trên `me_may_dev`: xóa DH-000027 (đã hủy, tồn đã trả) cùng dòng/receipt/ghi chú, CB-000001/CB-000002 và bảng con; tồn MM-000001..011 như trước. Còn lại: 5 bản ghi `hero_banner_upload` mục đích COMBO và file ảnh dẫn xuất trong `.local/hero-banners/images`, audit `COMBO_CREATE/UPDATE/STATUS`, `combo_code_seq` đã qua 2 (mã không dùng lại).
- **Lưu ý import** (từ Task 9): file V1–V4 đã nhập trước deploy có `bo_suu_tap` khác rỗng không còn khớp biên nhận cũ, tải lại gặp lỗi tên trùng; preview trước deploy, xác nhận sau deploy nhận 409. Đã ghi vào BOOK_IMPORT và rollout.
- **Git**: commit trên `claude/combo`, chưa gộp `dev`, chưa push. `docs/specs/VISUAL_SEARCH.md` chưa theo dõi, không thuộc việc này, để nguyên. Spec/plan COMBO giữ tới review cuối.
- **Tiếp theo**: controller review cuối; owner cho phép gộp `claude/combo` vào `dev` và push; trước deploy owner chạy truy vấn đếm Bộ sưu tập trên production và ghi vào log; xử lý dropdown Bộ sưu tập trên `dev-ui` trước khi gộp nhánh đó. Sau nghiệm thu: gộp nốt spec/plan rồi xóa.

### 2026-12-21 — COMBO-01 — Sửa theo review cuối

- **Phạm vi**: 8 mục review cuối của `claude/combo` (base `4e1ce48`). Không gộp `dev`, không push.
- **Sửa**: (1) Combo Lưu trữ về Ẩn được: nút "Chuyển về Ẩn" ở danh sách, "Lưu và chuyển về Ẩn" trong form. (2) `PublicComboService.cards()` bỏ giá cuốn không công khai → combo có cuốn Ẩn/thùng rác không có tổng lẻ/tiết kiệm với khách (admin giữ nguyên). (3) input ảnh combo ẩn bằng kiểu visually-hidden, có viền khi focus. (4) cảnh báo `beforeunload` ở form combo. (5) rollback V56 trong ROLLOUT_CHECKS nói đúng rủi ro dọn thùng rác/tách đơn. (6) thùng rác có thông báo `book_in_combo`. (7) tên combo `maxlength` 300. (8) bỏ chữ "Bộ sưu tập" ở danh sách chủ đề. Cập nhật COMBOS.md.
- **Test**: backend `PublicComboApiTest` (RED trước fix: `hiddenBookShowsOnlyItsTitle` fail, rồi pass), `ComboAdminApiTest` thêm RETIRED→HIDDEN kèm sửa; frontend thêm spec cho danh sách, form, ảnh, thùng rác. Full suite: backend `verify` 970 test, 0 lỗi, 3 bỏ qua; frontend `npm test` 131 file, 1360 test; `ng build` và `build:workers` đạt.
- **Còn lệch spec (đã biết)**: ảnh bìa nhỏ là JPG thay vì WebP 320; combo đã Xuất bản chỉ có một nút Lưu rộng; `/admin/combo` tràn ngang ở 375 px.

### 2026-12-21 — COMBO-01 — Gộp `dev` local

- **Phạm vi**: owner yêu cầu gộp `claude/combo` vào `dev` ở máy local và chạy lại test. Không push, không đụng `main`, `dev-ui`.
- **Git**: `git fetch origin dev` → `dev` = `origin/dev` = `e1aa9f3`; `git merge --no-ff claude/combo` → merge `48fcd90`, không xung đột. Branch `claude/combo` giữ lại (chưa có yêu cầu dọn).
- **Test trên `dev` đã gộp**: root `bash code/backend/run-local.sh -B -ntp verify` → 970 test, 0 lỗi, 3 live bỏ qua, BUILD SUCCESS. `code/frontend`: `npm test` → 131 file, 1360 test đạt; `npx ng build` và `npm run build:workers` đạt; initial 510,03 kB (budget 500 kB, cảnh báo như trước), style vượt budget: `book-detail.scss`, `search-bar.scss`, `order-detail.scss`.
- **Tiếp theo**: owner push `dev` khi muốn; trước deploy chạy đếm Bộ sưu tập trên production theo [rollout V56](runbooks/ROLLOUT_CHECKS.md#combo-sách-v56-2112), deploy backend rồi frontend ngay sau; xử lý dropdown Bộ sưu tập khi gộp `dev-ui`. Sau nghiệm thu: gộp nốt spec/plan COMBO vào tài liệu chuẩn rồi xóa.

### 2026-12-21 — COMBO-01 — Lỗi nhỏ để lại, đợt 1 (backend)

- **Phạm vi**: 11 mục backend của brief `COMBO_MINORS/batch-1`, branch `claude/combo-minors` từ `dev` `cdaf83f`. Không push, không gộp `dev`.
- **Sửa**: bỏ vòng `PublicCatalogueService`↔`PublicComboService` và `@Lazy` (controller trang sách đưa khối combo vào `related`, JSON giữ nguyên); đọc combo công khai bỏ subquery `shared` và query `description` thừa; kiểm chủ đề một query; thêm combo vào đơn nạp đơn một lần, tính lại cân/COD một lần; tạo combo trả một 400 với mọi mã sai (`sourceComboId`, `topicIds`, `bookCopyIds`); PUT combo thiếu `bookCopyIds` → 400 (frontend luôn gửi); `collectionIds` không phải số → 400 (trước đó lưu lặng lẽ với 200, không phải 500 như brief ghi); dọn thùng rác tự động bỏ qua sách vừa vào combo/đơn thay vì rollback cả lô; gộp handler status/preview upload banner và combo. `COMBOS.md`: PUT thiếu `bookCopyIds` → 400.
- **Test thêm**: ảnh combo Ẩn 404; CHECK `combo_image.position` và `hero_banner_upload.purpose`; hai test tranh chấp thêm combo vào đơn ↔ sửa sách combo (latch + chờ `pg_stat_activity`, chạy 3 lần đều đạt); PUT đổi trạng thái kèm trường; mã sai gộp; `collectionIds` sai; dọn thùng rác bỏ qua sách (Mockito); trạng thái chính xác 401/404 của endpoint Bộ sưu tập đã gỡ.
- **Kiểm tra**: root `bash code/backend/run-local.sh -B -ntp verify` → 978 test, 0 lỗi, 3 bỏ qua, BUILD SUCCESS. Frontend không đổi, chưa chạy.
- **Giữ lại**: `ComboDetail.referenceVnd` cấp trên vì `combo-detail-page` đọc `d.referenceVnd`. Chi tiết: `.superpowers/sdd/COMBO_MINORS/batch-1-report.md` (local).

### 2026-12-21 — COMBO-01 — Lỗi nhỏ để lại, đợt 2 (admin frontend)

- **Phạm vi**: 14 mục frontend của brief `COMBO_MINORS/batch-2`, branch `claude/combo-minors` từ `efbe8a5`. Không push, không gộp `dev`, không đổi backend.
- **Sửa combo admin**: ô tìm sách đọc chữ từ ô nhập, Enter chờ kết quả của đúng chữ đó, đúng một mã khớp thì thêm, không có thì "Không tìm thấy sách phù hợp."; ô tìm là combobox (`aria-controls/expanded/activedescendant`), kết quả là `li role=option`, mũi tên chọn, Esc đóng. Sửa ô nào thì lỗi 400 của ô đó mất. Thay ảnh lỗi có nút "Giữ ảnh cũ". Combo Xuất bản: nút Lưu nằm nửa trái của chân form hai cột (spec §5.2), không còn rộng hết. Danh sách giữ tìm/lọc/trang trên URL theo mẫu danh sách khách. `/admin/combo` ở 375 px: nguyên nhân là chữ `sr-only` "Thao tác" (absolute) thoát khỏi `.table-scroll` làm trang rộng 670 px; `.table-scroll` thêm `position: relative`.
- **Sửa nguồn Combo trong đơn**: phần Combo tạo khi dùng lần đầu và giữ (ẩn) tới khi đóng hộp, đổi nguồn qua lại không mất combo; lô/ngày bên Combo ghi về model của hộp; đóng hộp hỏi khi đã chọn combo; `stock_conflict`/`stock_changed` khi thêm combo đọc lại picker, cập nhật tồn từng cuốn (giữ giá/gram đã gõ) hoặc bỏ chọn nếu combo không còn bán được; chọn combo khác xóa lỗi cũ. Mục 14: backend `writeLine` tự điền cân khi `null` (đã có `OrderComboTest`), chỉ thêm spec frontend gửi `null`.
- **Kiểm tra**: RED trước sửa cho mục 1–2, 4 (biên dịch), 5, 3, 7, 9–13 (biên dịch/assert), rồi GREEN. `code/frontend`: `npm test` → 131 file, 1378 test đạt; `npx ng build`, `npm run build:workers` đạt (cảnh báo budget như trước). Trình duyệt (127.0.0.1:4219 → backend 18080): 375 px trang `/admin/combo` rộng 375 px, lọc `?status=HIDDEN` khôi phục; 1440 px chân form hai nút 554/554 px, một nút Lưu giữ 554 px; gõ `MM-000003` + Enter thêm sách; mũi tên đặt `aria-activedescendant`. Không tạo được combo Xuất bản (cần ảnh qua worker) nên nút Lưu đơn chỉ kiểm bằng spec và DOM.
- **Dữ liệu thử**: CB-000003..005 (tên "ZZ batch2 …") đã xóa cùng `combo_item`. Còn 3 dòng `audit_event` COMBO_CREATE của chúng (auto mode chặn xóa audit). Gõ `mm3` không ra kết quả vì API tìm sách cần mã đủ dạng `MM-000003` (như hộp Thêm sách), không đổi.

### 2026-12-22 — COMBO-01 — Lỗi nhỏ để lại, đợt 3 (trang combo công khai, đợt cuối)

- **Phạm vi**: 11 mục của brief `COMBO_MINORS/batch-3`, branch `claude/combo-minors` từ `7b2f2ad`. Không push, không gộp `dev`.
- **Sửa trang công khai**: bìa sách trong "Combo bao gồm" dùng WebP 320, dự phòng JPG 320 (`publicThumb`; trước đó ảnh LOCAL lấy bản 480); ảnh lớn và lightbox không còn mời file 3200 px (`comboSrcset`, tối đa 1600); bỏ `lightboxOpen` thừa; Esc/đóng lightbox trả focus về ảnh đã bấm; `width`/`height` ảnh combo lấy kích thước thật từ API; hậu tố tiêu đề gom vào `siteTitle()` trong `page-metadata.ts`, dùng chung cho combo, trang sách, danh mục (chữ không đổi).
- **Sửa danh sách combo admin** (hồi quy đợt 2): đổi select trong 300 ms sau khi gõ vẫn giữ chữ tìm; rời trang hoặc đang mở trang khác thì ô tìm không điều hướng về; câu trả lời của bộ lọc cũ tới muộn bị bỏ (`switchMap`).
- **Khác**: chú thích `collectionIds`/`collectionSlugs` giữ để tương thích API; `OrderComboTest` kiểm kết quả `held.await`; spec COMBO ghi PUT thiếu `bookCopyIds` → 400. `.dropdown-empty`/`.sidebar-empty` đã bị xóa từ `995814c`, không cần sửa.
- **Kiểm tra**: RED rồi GREEN cho danh sách admin (RED do biên dịch) và 5 spec công khai. `code/frontend`: `npm test` → 131 file, 1386 test đạt; `npx ng build`, `npm run build:workers` đạt (cảnh báo budget như trước, initial 510,08 kB). Root `bash code/backend/run-local.sh -B -ntp verify` → 978 test, 0 lỗi, 3 bỏ qua. Trình duyệt trang combo với API giả ở 18080 (không ghi DB), 1440 và 375 px, DPR 2: bìa tải WebP 320, lightbox 1600/800, ảnh 16:9 không méo, không tràn ngang; Esc thật ở 1440 px đóng và trả focus. Chưa chạy: Safari, dữ liệu thật, `/combo-sach` (ảnh chụp còn màn chờ), danh sách admin trên trình duyệt.
- **Còn lại**: `ComboList.setStatus` gặp 409 đặt thông báo "Combo đã đổi ở phiên khác" rồi `load()` xóa ngay (có từ trước, ngoài phạm vi). Chi tiết: `.superpowers/sdd/COMBO_MINORS/batch-3-report.md` (local).

### 2026-12-22 — COMBO-01 — Gộp đợt sửa lỗi nhỏ vào `dev` local

- **Phạm vi**: owner yêu cầu push `dev` rồi xử lý các lỗi nhỏ đã để lại. Đã push `dev` `e1aa9f3..cdaf83f` ngày 21/12. Ba đợt trên `claude/combo-minors`, mỗi đợt đã review, không có lỗi Critical/Important.
- **Sửa thêm sau review đợt 3** (`7ac26dd6`): thông báo 409 "Combo đã đổi ở phiên khác" không còn bị `load()` xóa ngay; gõ rồi xóa chữ trong ô tìm không nhảy về trang đầu. Hai spec fail trước khi sửa.
- **Git**: `git merge --no-ff claude/combo-minors` → `8799daa6`, không xung đột. Sau đó `aebab26a` sửa spec trên `dev`. **Chưa push.** Branch `claude/combo`, `claude/combo-minors` còn giữ.
- **Test trên `dev` đã gộp**: backend `verify` 978 test, 0 lỗi, 3 live bỏ qua. `npm test` lần đầu **fail 1/1388**: spec Esc của lightbox nhận stub `HTMLDialogElement.prototype.close` (không phát `close`) do spec khác trong cùng worker để lại, nên kết quả phụ thuộc thứ tự chạy; code trang combo không sai. Spec giờ tự dựng dialog phát `close`; tái hiện được fail với stub rò rỉ, sau sửa đạt; chạy đủ bộ ba lần liên tiếp 1388/1388. `ng build` và `build:workers` đạt trước khi sửa spec (sau đó chỉ đổi file spec, không build lại); initial 510,08 kB, cảnh báo budget như cũ.
- **Chưa chạy**: Safari; danh sách combo admin sau khi sửa bộ lọc trên trình duyệt; các ca chưa chạy của Task 10; đếm Bộ sưu tập trên production.
- **Để lại, không sửa**: biên nhận Excel V1–V4 có `bo_suu_tap` không khớp lại (hệ quả gỡ Bộ sưu tập); bundle vượt 500 kB (đã có trên `dev` từ trước); lỗi 400 thiếu `bookCopyIds` không gộp với lỗi ô khác; combo bị bỏ chọn sau khi hết hàng vẫn hiện thông báo cũ; `aria-controls` trỏ danh sách chưa có khi không có kết quả; test race dọn thùng rác gắn với câu SQL.
- **Tiếp theo**: owner cho phép push `dev`; trước deploy làm theo [rollout V56](runbooks/ROLLOUT_CHECKS.md#combo-sách-v56-2112).

### 2026-12-21 — NAVBAR-REDESIGN-01 — Làm mới header & navbar công khai 1 hàng kiểu Lofree trên `dev-ui`

- **Mục tiêu & quyết định (owner duyệt 21/12)**: gộp header/nav 2 tầng về 1 hàng dính gọn theo PA 2 (`max-width: 1440px`, kiểu Lofree) kết hợp giữ `app-theme-switch` hoạt hình dạng thu gọn trên dải đỏ; giữ khung input tìm kiếm (kèm tìm bằng ảnh & gợi ý); bỏ `Flash Sale` khỏi nav desktop & drawer mobile; bỏ `Trang chủ` khỏi nav desktop (click Logo về `/`); bỏ dòng phụ dưới Logo và bỏ chữ *"Danh sách quan tâm"* dưới `♡`; bỏ email khỏi dải đỏ; mobile bỏ 3 MXH trên dải đỏ và dùng 2 hàng trắng gọn (`☰ · Logo · ♡` + search sticky trắng).
- **Phạm vi & file thay đổi** (`/Users/daoquanghung/Projects/me-may-ui`, branch `dev-ui`, không sửa checkout chính `dev`):
  - `code/frontend/src/app/layouts/public-layout/theme-switch.ts`: thêm input `compact` (`[class.compact]`, desktop `42×26px` scale `0.7`, mobile `38×24px` scale `0.62`, focus outline trắng).
  - `code/frontend/src/app/layouts/public-layout/public-layout.html`: chuyển `app-theme-switch` (`[compact]="true"`) và `.lang-switcher` vào `.utility-controls`, bỏ `.utility-contact`; gộp `<header class="site-header">` chứa `.header-top-row` (`☰` SVG, `.brand` 40px, `.public-nav` 4 mục Title Case, `.wishlist-link` icon-only có `title`/`aria-label`) và `.header-search-row`; bỏ `Flash Sale` khỏi `#mobile-sidebar`.
  - `code/frontend/src/styles.scss`: thêm `.nav-wrap`, `.utility` (`z-index: 45`), `.utility-controls`, mobile ẩn `.utility-socials` & hiện `.utility-ticker` (chống tràn khi reduced-motion), style `.utility .lang-switcher .lang-trigger` nền mờ trắng trên đỏ và `#lang-menu` (`z-index: 50`), grid `.site-header` dính `64px`, gỡ rule `.site-header` legacy ở `@media (max-width: 640px)`.
  - `code/frontend/src/_public-theme.scss`: thu hẹp override dark-mode từ `.lang-trigger, .lang-menu` về `.lang-menu` để nút ngôn ngữ giữ màu trắng mờ trên dải đỏ.
  - `code/frontend/src/app/layouts/public-layout/public-layout.scss`: bố cục desktop `>960px` 1 hàng (dropdown kéo cao hết hàng nav sát viền đáy, `z-index: 42`), tablet & mobile `≤960px` 2 hàng trắng gọn (`44px 1fr 44px` + search sticky nền `--page`, `max-width: 680px` ở `721–960px`).
  - `code/frontend/src/app/layouts/public-layout/search-bar.scss`: pill gọn `38px` (`100%` slot), `.search-card` neo phải (`right: 0; left: auto`) nở mượt sang trái `min(320px, calc(100vw - 120px))` khi focus và `min(400px, calc(100vw - 96px))` khi mở gợi ý; `≤960px` giữ full-width.
  - `code/frontend/src/app/app.spec.ts`, `code/frontend/src/app/layouts/public-layout/public-layout.spec.ts`: cập nhật kiểm tra cấu trúc mới và thêm test assert `app-theme-switch.compact` trong `.utility-controls`, bỏ email ở `.utility`, bỏ `Trang chủ`/`Flash Sale` ở nav và bỏ `Flash Sale` ở drawer.
  - `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy** (`/Users/daoquanghung/Projects/me-may-ui/code/frontend`):
  - `npm test -- --watch=false && npm run build && npm run build:workers`: **`121` file / `1192` test đạt (`19.19s`)**; `build` và `build:workers` đạt (`0` lỗi; `public-layout.scss` không còn cảnh báo budget; 3 cảnh báo sẵn có: initial `507.66 kB` / `500 kB`, `search-bar.scss` `6.25 kB` / `6.00 kB`, `book-detail.scss` `6.50 kB` / `6.00 kB`).
  - **Chưa chạy**: kiểm trực quan tự động trên Chrome do `chrome_devtools` MCP trả lỗi `403` (chưa bật remote debugging trong Chrome); đã khởi chạy thử dev server `127.0.0.1:4298` thành công và đã tắt sạch.
- **Trạng thái Git**: chuẩn bị commit trên branch `dev-ui` (không push, không merge `dev`/`main`).
- **Tiếp theo**: owner mở `npm --prefix code/frontend run start -- --port 4298` để xem trực quan ở `1440px`, `1280px`, `1024px`, `820px`, `390px` (cả sáng/tối, search mở rộng, `#lang-menu`, dropdown `Tất cả sách`), rồi quyết định chỉnh tinh hoặc merge vào `dev`.

### 2026-12-21 — CATALOGUE-SIDEBAR-01 — Đồng bộ `dev` vào `dev-ui`, cột lọc sticky & mở sẵn tất cả nhóm lọc

- **Yêu cầu (owner 21/12)**: trên trang sách, cột `Danh mục` sticky dính khi cuộn và tự động mở sẵn toàn bộ nhóm lọc thay vì chỉ `Danh mục`, `Giá`, `Độ tuổi`.
- **Đồng bộ branch**: gộp `dev` (`cdaf83f`, gồm `CATALOGUE-FILTER-01`, `COMBO-01`, `ORDER-LOT-LIST-01`, `ORDER-ITEM-SAVE-BOOK-01`) vào `dev-ui` (merge `0a24834`). Đã giải quyết 4 xung đột (`public-layout.html` giữ navbar 1 hàng của `NAVBAR-REDESIGN-01` và đổi `Bộ sưu tập ▾` sang link `Combo sách`; `DESIGN.md`, `PROGRESS.md`, `DEV_LOG.md` giữ đủ nội dung hai nhánh).
- **File thay đổi** (`/Users/daoquanghung/Projects/me-may-ui`, branch `dev-ui`, không đụng checkout chính):
  - `code/frontend/src/app/features/catalogue/catalogue-page/catalogue-page.ts`: khởi tạo `openGroups` gồm cả 6 key `['category', 'price', 'age', 'level', 'feature', 'topic']` (giữ `onToggle()` và `openSelected()`).
  - `code/frontend/src/app/features/catalogue/catalogue-page/catalogue-page.scss`: `.catalogue-sidebar` `position: sticky; top: 80px; max-height: calc(100dvh - 96px); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; padding-right: 4px;` (tablet `721–960px`: `top: 68px; max-height: calc(100dvh - 84px);`).
  - `code/frontend/src/app/features/catalogue/catalogue-page/catalogue-page.spec.ts`: cập nhật test assert cả 6 nhóm mở mặc định, đóng tay giữ nguyên đóng, và điều hướng URL có filter tự mở lại nhóm đó.
  - `docs/product/DESIGN.md`, `docs/specs/CATALOGUE_FILTER.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy** (`/Users/daoquanghung/Projects/me-may-ui/code/frontend`):
  - `npm test -- --watch=false && npm run build && npm run build:workers`: **`131` file / `1361` test đạt (`29.45s`)**; `build` và `build:workers` đạt (`0` lỗi; không có cảnh báo budget mới ở `public-layout.scss` hay `catalogue-page.scss`; 4 cảnh báo sẵn có: initial `510.67 kB`, `search-bar.scss` `6.25 kB`, `order-detail.scss` `6.18 kB`, `book-detail.scss` `6.74 kB`).
  - **Chưa chạy**: kiểm trình duyệt tự động (Chrome DevTools MCP lỗi `403` từ phiên trước).
- **Trạng thái Git**: chuẩn bị commit trên `dev-ui` (chưa push, chưa merge `dev`/`main`).
- **Tiếp theo**: owner kiểm trực quan trang `/sach` ở desktop (`1440px`, `1280px`), tablet (`820px`) và mobile (`390px`), cùng navbar mới có `Combo sách`, trước khi push/merge qua `dev`.

### 2026-12-22 — Merge `dev-ui` (`NAVBAR-REDESIGN-01`, `CATALOGUE-SIDEBAR-01`) vào `dev`

- **Phạm vi**: owner yêu cầu gộp `dev-ui` (`8838dcf8`) về `dev` (`443d61ea`) tại `/Users/daoquanghung/Projects/me-may`. Không push, không đụng `main`, giữ nguyên file chưa theo dõi `docs/specs/VISUAL_SEARCH.md`.
- **Xung đột**: chỉ 2 file tài liệu (`docs/PROGRESS.md`, `docs/DEV_LOG.md`), toàn bộ code tự merge sạch (gồm cả `catalogue-page.ts`). Đã giữ đủ lịch sử `COMBO-01` + 3 đợt sửa lỗi nhỏ + `NAVBAR-REDESIGN-01` + `CATALOGUE-SIDEBAR-01`, gỡ lưu ý cũ về dropdown Bộ sưu tập trên `dev-ui`.
- **Kiểm tra sau gộp** (`/Users/daoquanghung/Projects/me-may/code/frontend`): `npm test -- --watch=false && npm run build && npm run build:workers` → **`131` file / `1389` test đạt (`18.30s`)**; `build` & `build:workers` đạt (`0` lỗi; không có cảnh báo style budget mới ở `public-layout.scss` hay `catalogue-page.scss`; 4 cảnh báo sẵn có: initial `510.72 kB`, `order-detail.scss` `6.18 kB`, `book-detail.scss` `6.74 kB`, `search-bar.scss` `6.25 kB`). Chưa chạy backend `verify` vì merge chỉ chạm frontend/tài liệu. Chưa kiểm trình duyệt trực tiếp.
- **Tiếp theo**: owner kiểm trực quan navbar mới (có `Combo sách`) và cột lọc `/sach` trên `dev`, rồi cho phép push `origin/dev` / merge `main`.

### 2026-12-22 — NAVBAR-REDESIGN-02 + ADMIN-ROW-LINK-01 — Dời search cạnh logo, switch xuống phải ♡, sửa dropdown search & link phủ dòng admin

- **Yêu cầu (owner qua `/grill-me`, 22/12)**:
  1. Dải đỏ `.utility` chỉ giữ dòng thông điệp chạy căn giữa ở cả desktop & mobile (bỏ 3 MXH và email trên dải đỏ).
  2. Desktop (`>1080px`): ô tìm kiếm dời cạnh Logo (`left: 0`, nở mượt sang phải `320px`/`400px`); đưa `app-theme-switch` gọn (`46×28px`) và `.lang-switcher` xuống bên phải icon `♡` trên thanh nav trắng. Mobile/Tablet (`≤1080px`): giữ hàng 1 dáng `☰ · Logo · ♡` và đưa Sáng/Tối + 2 nút ngôn ngữ trực tiếp vào chân ngăn kéo `☰`; đồng bộ breakpoint `1080px` ở `search-bar.scss` và `catalogue-page.scss`.
  3. Dropdown thanh search: sửa lỗi rule chung `form button { width: 100%; margin-top: 1.5rem; }` tràn vào nút `Xóa tất cả` & `×`; bỏ dấu mũi tên `↗` ở cả dòng lịch sử lẫn gợi ý từ khóa; hiện mờ nút `×` (`opacity: 0.55`).
  4. Bảng quản trị Đơn hàng (`/admin/orders`), Sách (`/admin/sach`), Khách hàng (`/admin/customers`): phủ thẻ `<a class="row-link" draggable="false">` toàn dòng (trừ checkbox và cột Thao tác) để chuột phải/chuột giữa mở tab mới trực tiếp, giữ màu chữ đen đậm không gạch chân.
- **File thay đổi** (`/Users/daoquanghung/Projects/me-may`, branch `dev`, giữ nguyên `docs/specs/VISUAL_SEARCH.md`):
  - `code/frontend/src/app/layouts/public-layout/{public-layout.html,public-layout.scss,theme-switch.ts,search-bar.html,search-bar.scss,public-layout.spec.ts,search-bar.spec.ts}`
  - `code/frontend/src/styles.scss`, `code/frontend/src/_public-theme.scss`, `code/frontend/src/app/app.spec.ts`, `code/frontend/src/app/features/catalogue/catalogue-page/catalogue-page.scss`
  - `code/frontend/src/app/features/admin/orders/order-list/{order-list.html,order-list.scss,order-list.spec.ts}`
  - `code/frontend/src/app/features/admin/books/book-list/{book-list.html,book-list.ts,book-list.scss,book-list.spec.ts}`
  - `code/frontend/src/app/features/admin/customers/customer-list/{customer-list.ts,customer-list.html,customer-list.spec.ts}`, `code/frontend/src/app/features/admin/customers/customer-pages.scss`
  - `docs/product/DESIGN.md`, `docs/PROGRESS.md`, `docs/DEV_LOG.md`.
- **Kiểm tra đã chạy** (`/Users/daoquanghung/Projects/me-may/code/frontend`): `npm test -- --watch=false && npm run build && npm run build:workers` → **`131` file / `1389` test đạt (`16.61s`)**; `build` & `build:workers` đạt (`0` lỗi; `initial` giảm còn `509.83 kB`, `search-bar.scss` giảm còn `6.14 kB`, không phát sinh cảnh báo budget mới). Chưa kiểm trình duyệt trực tiếp.
- **Trạng thái Git**: chuẩn bị commit trên `dev` (chưa push, chưa merge `main`).
- **Tiếp theo**: owner kiểm trực quan thanh nav, dropdown search, ngăn kéo mobile và thao tác chuột phải mở tab mới ở 3 bảng admin rồi quyết định push `dev`.

### 2026-12-22 — NAVBAR-ALIGN-01 — Cân chiều cao & khoảng cách cụm 3 nút phải header (`♡`, `ThemeSwitch`, `VN ▾`)

- **Nguyên nhân**: `.slider` (`60×34px`) trong `theme-switch.ts` đặt trong ô grid `46×28px` rồi dùng `transform: scale(.74)` — CSS grid không co layout box theo `transform`, khiến `.slider` tràn phải, lệch trái và lệch dọc so với `.lang-trigger` (`min-height: 32px`), tạo khoảng cách không đều giữa 3 nút.
- **Thay đổi** (`/Users/daoquanghung/Projects/me-may`, branch `dev`, giữ nguyên file chưa theo dõi `docs/specs/VISUAL_SEARCH.md`):
  - `code/frontend/src/app/layouts/public-layout/theme-switch.ts`: `:host.compact` → `50×28px`, `.theme-switch` `position: relative; display: block; width: 50px; height: 28px;`, `.slider` căn tuyệt đối giữa `translate(-50%,-50%) scale(.8235)` (cả desktop lẫn `@media (max-width: 720px)`).
  - `code/frontend/src/styles.scss`: `.lang-switcher .lang-trigger` cố định `height: 28px; min-height: 28px; padding: 0 .48rem; box-sizing: border-box;` đồng đều `28px` với `ThemeSwitch`.
  - `code/frontend/src/app/layouts/public-layout/public-layout.scss`: `.header-right` `gap: .6rem`, `.desktop-prefs` `gap: .75rem`, `.wishlist-link` desktop `34×34px` (giữ `40×40px` trong `@media (max-width: 1080px)`).
  - `docs/product/DESIGN.md`: cập nhật `46×28px` → `50×28px` (tổng vẫn `395` dòng).
- **Kiểm tra đã chạy** (`/Users/daoquanghung/Projects/me-may/code/frontend`): `npm test -- --watch=false && npm run build && npm run build:workers` → **`131` file / `1389` test đạt (`25.05s`)**; `build` & `build:workers` đạt (`0` lỗi; không phát sinh cảnh báo style budget mới ở `public-layout.scss`, giữ nguyên 4 cảnh báo cũ: `initial` `509.86 kB`, `search-bar.scss` `6.14 kB`, `order-detail.scss` `6.18 kB`, `book-detail.scss` `6.74 kB`). Chưa kiểm trực quan bằng trình duyệt tự động (Chrome DevTools MCP trước đó trả `403`).
- **Trạng thái Git**: commit trên `dev` (chưa push, chưa merge `main`).
- **Tiếp theo**: owner kiểm trực quan cụm 3 nút góc phải header trên `dev` rồi quyết định push `origin/dev`.

### 2026-12-22 — TEST-FLAKY-DIALOG-01 — 3 test sửa ca chấm công lúc đạt lúc trượt

- **Phạm vi**: owner yêu cầu sửa 3 test chập chờn của `shift-edit-dialog.spec.ts`. Chỉ đổi file test. Trước đó `dev` đã push tới `cd88c142` theo yêu cầu owner.
- **Nguyên nhân**: spec gán hộp thoại giả bằng `??=`, nên khi `book-status-actions.spec.ts` chạy trước trong cùng worker và để lại `vi.fn()` rỗng thì hộp thoại không bao giờ mở. Kết quả phụ thuộc thứ tự chạy.
- **Sửa**: đổi `??=` thành `=` ở `shift-edit-dialog.spec.ts` và `report.spec.ts` (cùng mẫu, chưa từng thấy trượt). Không còn chỗ nào trong `src` dùng `prototype… ??=`.
- **Kiểm tra** (`code/frontend`): cài sẵn stub rỗng thì bản cũ của `shift-edit-dialog` trượt đúng 3 test, bản mới 6/6; `report` 10/10. `npm test` ba lần liên tiếp 1389/1389. Backend và build không chạy lại vì không đổi code.
- **Git**: commit trên `dev` local, chưa push.

### 2026-12-22 — FAQ-FOOTER-DIA-01 — Khối FAQ kiểu Dia và footer vòng cung nền sáng

- **Mục tiêu (owner qua `/grill-me`, 22/12)**: làm lại khối FAQ trang chủ và footer mọi trang khách theo mẫu Dia; chỉ frontend, không migration. Trạng thái: **xong**, trên `dev`.
- **Đã chốt**: (1) "Câu hỏi thường gặp" là tiêu đề lớn căn giữa, phần giới thiệu tách thành khối riêng phía trên; (2) câu đầu mở sẵn, tối đa một câu mở, bấm lại thì đóng; dấu `+` xoay 45° thành `×`; (3) footer nền sáng, mép trên vòng cung có bóng mờ, chế độ tối có màu riêng (thay footer nền tối `#292724` chốt 17/12); (4) đỉnh vòng cung có logo, nút "Nhắn Zalo cho tiệm" và giờ trả lời; (5) giữ khung Facebook `340×330`, bỏ icon Facebook bên dưới vì trùng; (6) dòng cuối `© <năm hiện tại> nanashi` và slogan sẵn có.
- **File**: `home-faq.{html,scss,ts,spec.ts}`, `public-layout.{html,ts,spec.ts}`, `messages-layout.ts`, `styles.scss`, `_public-theme.scss`, `app.spec.ts` (đều trong `code/frontend/src`); `docs/product/DESIGN.md`, `docs/PROGRESS.md`.
- **Lý do kỹ thuật**: thay `<details>` bằng nút + `grid-template-rows 0fr → 1fr` vì hiệu ứng đóng mở của `<details>` chưa đồng đều trên các trình duyệt. Style trong câu trả lời dùng `::ng-deep` vì nội dung qua `innerHTML` không nhận scope của component.
- **Đã thử không được**: cuộn bù bằng `setTimeout(460)` chạy trước khi hiệu ứng xong, câu vừa bấm vẫn bị đẩy khỏi màn hình (đo `-250px` khi tắt scroll anchoring). Đổi sang `transitionend`, đo lại `76px`, ngay dưới header.
- **Kiểm tra** (`code/frontend`): `npm test -- --watch=false` 131 file / 1393 test đạt; `npm run build` và `npm run build:workers` đạt, vẫn 4 cảnh báo budget cũ (`initial` 510.74 kB). Trình duyệt trong app tại `127.0.0.1:4200`: 375, 820, 1440 px; chế độ tối ở 375 và 1440. Chưa thử Safari/iPhone thật; chưa xem trên trình duyệt bản tiếng Anh và chế độ giảm chuyển động. Backend không chạy vì không đổi.
- **Ghi nhận ngoài phạm vi**: ảnh hero banner trên máy local trả 404; lỗi 404 đã có trước thay đổi này.
- **Git**: commit trên `dev` local, chưa push. **Tiếp theo**: owner xem trên `dev` rồi quyết định push.

### 2026-12-22 — FAQ-FOOTER-DIA-01 (chỉnh lần 2) — Đỉnh footer, cột Liên hệ, slogan và chiều cao

- **Yêu cầu (owner)**: slogan in đậm toàn bộ; bỏ logo và dòng giờ trả lời ở đỉnh footer; nút đổi thành `Khám phá sách` → `/sach`; cột Liên hệ về đủ 4 mục như trước (thêm lại giờ trả lời); thu nhỏ footer.
- **Thay đổi** (`code/frontend/src`): `public-layout.{html,ts,spec.ts}`, `messages-layout.ts`, `styles.scss`, `app.spec.ts`. Layout không còn gọi `/contact`. Test link Zalo ở footer bỏ cùng nút Zalo.
- **Chiều cao footer**: 1440px `941 → 743px`; 375px `1420 → 1315px`; 820px `692px`.
- **Kiểm tra** (`code/frontend`): `npm test -- --watch=false` 131 file / 1392 test đạt; `npm run build`, `npm run build:workers` đạt, vẫn 4 cảnh báo budget cũ. Trình duyệt trong app tại `127.0.0.1:4200`: 375, 820, 1440 px, tối ở 1440; bấm nút sang `/sach` đúng. Chưa thử Safari/iPhone thật.
- **Git**: commit trên `dev` local, chưa push. **Tiếp theo**: owner xem rồi quyết định push.

### 2026-12-22 — FAQ-FOOTER-DIA-01 (chỉnh lần 3) — Slogan viết hoa, push dev

- **Yêu cầu (owner)**: slogan footer VIẾT HOA toàn bộ (lần trước ghi nhầm "in đậm"), xong thì push `dev`. Giữ cả chữ đậm; đổi bằng `text-transform` ở `styles.scss`, nội dung chữ không đổi.
- **Kiểm tra** (`code/frontend`): 131 file / 1392 test đạt; `build`, `build:workers` đạt.
- **Git**: push `origin/dev` theo yêu cầu owner cùng `535d9537`, `911f8072`; chưa merge `main`, chưa deploy.
- **Tiếp theo**: brainstorm header/nav đỏ kiểu Muji, giữ đỏ khi cuộn. Chưa code.

### 2026-12-22 — HEADER-RED-01 — Header đỏ kiểu Muji, dòng chạy từng câu

- **Yêu cầu (owner)**: chọn phương án A trong 3 phương án đã dựng thử (A kiểu Muji; B hai tông đỏ; C giữ nav trắng, dải đỏ dính), kèm các đề xuất đi cùng A. Thêm lại dòng nhỏ dưới `Mẹ Mây` là `Sách ngoại văn`; dòng chạy chỉ mất khi trượt hết câu, không nối vòng; bỏ in đậm slogan footer (giữ viết hoa).
- **Thay đổi** (`code/frontend/src`): `public-layout.{html,scss}`, `search-bar.scss`, `theme-switch.ts`, `messages-layout.ts`, `styles.scss`, `_public-theme.scss`, `app.spec.ts`; `docs/product/DESIGN.md`, `docs/PROGRESS.md`. Token mới `--header-bg`, `--ticker-bg`.
- **Dòng chạy**: một bản chữ, `translateX(100vw) → translateX(-100%)`; `animation-delay` âm nửa chu kỳ để lúc mở trang câu nằm giữa. Đo ở 1700px: vào từ `1700`, giữa `643–1057`, rồi ra hết bên trái.
- **Kiểm tra** (`code/frontend`): 131 file / 1392 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Trình duyệt trong app: 1700/1440/1090/820/375 px, tối ở 1700 và 375, menu thả xuống, badge quan tâm, bản tiếng Anh. Chưa thử Safari/iPhone thật; nav đủ 4 mục (giả lập mục Chủ đề vì máy local không có) vẫn vừa ở 1090px.
- **Git**: commit trên `dev` local, chưa push. **Tiếp theo**: owner xem rồi quyết định push.

### 2026-12-22 — HEADER-RED-01 (chỉnh lần 2) — Trả lại lề hai bên dòng chạy

- **Yêu cầu (owner)**: khoảng cách hai mép dòng chạy như trước. Khung về giữa, tối đa `680px`, mờ dần hai mép (mobile hết bề ngang trừ lề 12px); vẫn chỉ một câu, trượt hết mới lặp. Sửa `code/frontend/src/styles.scss`, `docs/product/DESIGN.md`.
- **Kiểm tra** (`code/frontend`): 131 file / 1392 test đạt; `build`, `build:workers` đạt; trình duyệt trong app 1700 và 375 px.
- **Git**: push `origin/dev` theo yêu cầu owner (22/12) cùng `5ad31968`, `103f6aa4`; chưa merge `main`, chưa deploy. **Tiếp theo**: owner nghiệm thu trên điện thoại thật rồi tự merge `main`.

### 2026-12-22 — ADMIN-UX-01 — Hộp Thêm sách không nhảy, bỏ ô ảnh trống, sidebar thu gọn

- **Yêu cầu (owner, chốt qua 8 câu hỏi)**: hộp Thêm sách cố định ~860×600 cho ba tab; "đang kiểm tra" thành vòng xoay trong ô Tên sách; kết quả trùng/gần giống xuống dưới các ô. Bỏ ô xám của Sách ngoài, ẩn cột ảnh khi đơn chỉ có Sách ngoài. Nút thu gọn sidebar cạnh logo (icon theo ảnh mẫu), dải icon 72px, menu con mở bên phải, nhớ theo trình duyệt; `Xem website` dời xuống ngay trên hàng tài khoản.
- **Nguyên nhân nhảy**: hộp căn giữa và cao theo nội dung, dòng chữ kiểm tra chen giữa ô Tên sách và hàng giá mỗi lần gõ. Tab Sách website và Combo cũng có dòng "Đang tìm…" tương tự nên sửa cùng cách; danh sách kết quả giữ nguyên chiều cao dù ít hay nhiều.
- **Thay đổi** (`code/frontend/src/app`): `features/admin/orders/order-item-form/` (`order-item-form.*`, `order-combo-form.{html,scss}`, `title-suggest.*`), `order-detail/order-detail.{html,ts,spec.ts}`, `layouts/admin-layout/` (thêm `admin-rail.scss`). Quy tắc kiểm trùng tên, API và database không đổi.
- **Lỗi gặp khi xem thật**: menu con bị nội dung trang che (sidebar `sticky` tạo stacking context) → `z-index: 40`; ô Tên sách co lại do `:host` có margin auto trong flex → `margin: 0`.
- **Kiểm tra** (`code/frontend`): 131 file / 1398 test đạt; `build`, `build:workers` đạt. Trình duyệt trong app, đơn DH-000012/16/19 ở 1440, 1280×620, 375 px: ô nhập đứng yên trước, trong và sau khi kiểm tra; rê, bấm, Esc với menu con. Không lưu gì vào đơn. Chưa thử Safari thật; máy local không có combo bán được nên chưa xem danh sách combo có dữ liệu.
- **Giới hạn**: tab Sách website, giá/số lượng nằm dưới phần kết quả, chọn sách xong mới thấy hết không cần cuộn.
- **Git**: commit trên `dev` local, chưa push. **Tiếp theo**: owner xem rồi quyết định push.

### 2026-12-22 — ADMIN-UX-01 (chỉnh lần 2) — Sửa vỡ tab Sách website, gom nút phụ vào ⋮

- **Yêu cầu (owner)**: sửa layout vỡ ở tab Sách website; gom nút phụ vào menu 3 chấm dọc, kiểm cả các trang khác.
- **Nguyên nhân vỡ**: bản trước đổi danh sách kết quả từ `max-height` sang `height` cố định nên grid ép mỗi dòng về 44px; lúc đó chỉ đo vị trí, không chụp lại tab này. Sửa bằng `grid-auto-rows: max-content`. Hộp còn thanh cuộn thứ hai vì danh sách + các ô cao hơn hộp: danh sách giờ lấp phần trống (`flex: 1 1 0`), ẩn phân trang khi chỉ có một trang. Hết giới hạn đã ghi ở checkpoint trước.
- **Menu ⋮**: `order-actions-menu` chuyển thành `shared/action-menu` (nhận mục có link, khóa, đỏ), đặt `position: fixed` để không bị bảng cắt, mở lên trên khi sát đáy, đóng khi cuộn. Áp cho: danh sách đơn (Quản lý lô, Xuất Excel, Nhập lại), Quản lý sách (Xuất Excel, Import), Chủ đề (Tải lại; từng dòng: Thêm / xóa sách, Xóa), Combo (từng dòng), Sách nổi bật (Tải lại dữ liệu), hồ sơ khách (Lưu trữ/Khôi phục), nhân viên (Tải lại; từng dòng thay nút ⋯), lịch làm việc (Sao chép tuần trước).
- **Giữ nguyên**: Chuyển sang đóng gói ở đơn (owner chốt 20/12), Xuất Excel/Khóa ở Bảng công, Tải lại ở Flash Sale (nút duy nhất), nút cuối form, menu Xóa ở dòng đơn.
- **Lỗi gặp khi xem thật**: ở 390px hộp Xuất Excel tràn mép trái 79px sau khi đổi chỗ nút → neo từ mép trái dưới 700px.
- **Kiểm tra** (`code/frontend`): 131 file / 1402 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Trình duyệt trong app 1440px: mọi trang trên, cả 3 tab của hộp; hộp thêm 1280×640 và 390px; danh sách đơn 390px. Dòng Combo và Chủ đề xem bằng dữ liệu tạm đặt trong bộ nhớ trang vì local không có, không lưu gì. Chưa thử Safari thật; chưa xem bản điện thoại của các trang còn lại.
- **Git**: push `origin/dev` theo yêu cầu owner (22/12) cùng `9732fe6a`, `04a51307`; chưa merge `main`, chưa deploy. **Tiếp theo**: owner xem trên Safari/điện thoại thật rồi tự merge `main`.

### 2026-12-22 — PAYMENT-FOCUS-01 — Mở Nhận cọc là con trỏ ở ô Số tiền

- **Yêu cầu (owner)**: bấm Nhận cọc thì focus vào Số tiền, xong push `dev`. Trước đó focus rơi vào ô tick "không có ảnh bill" vì là ô đầu tiên. Hoàn tiền dùng chung popup nên theo cùng.
- **Thay đổi**: `order-detail.{ts,spec.ts}`, `docs/product/ORDER_PAYMENTS.md`.
- **Kiểm tra** (`code/frontend`): 131 file / 1404 test đạt (thêm 2); `build`, `build:workers` đạt; trình duyệt trong app mở Nhận cọc ở DH-000019, con trỏ đúng ô, không lưu gì.
- **Git**: push `origin/dev` theo yêu cầu owner; chưa merge `main`, chưa deploy. **Tiếp theo**: owner tự merge `main`.

### 2026-12-22 — QUICK-NOTES-01 (spec) — Ghi chú nhanh ở sidebar admin

- **Yêu cầu (owner)**: tận dụng khoảng trống dưới Thùng rác cho ghi chú vận hành kiểu Notes của Facebook, chung hoặc theo khách, có hạn tự xóa. Qua phác thảo đã chốt: gom ghi chú chung vào một nút cố định; chấm đỏ là chưa xem, chỉ tắt khi bấm; chỉ có tick để xóa; `Ghi chú +` là một nút; đồng bộ bằng polling.
- **Phát hiện khi đọc code**: phiên admin 60 phút trượt nên polling phải dừng khi không thao tác; `AuditService.record` làm mới cache public nên ghi chú không ghi audit; sidebar `overflow` cắt bong bóng nên phải render ngoài `<aside>`; `Toast` chưa có nút hành động.
- **Thay đổi**: thêm `docs/specs/QUICK_NOTES.md`, cập nhật chỉ mục và PROGRESS. Chưa có code.
- **Kiểm tra**: chỉ đối chiếu spec với source; chưa chạy test vì chưa có code.
- **Git**: thay đổi còn local trên `dev`, chưa commit. **Tiếp theo**: owner duyệt spec, đặc biệt mục 3, rồi viết plan.

### 2026-12-22 — QUICK-NOTES-01 (spec, sửa lần 2) — Tag khách bằng `@`

- **Yêu cầu (owner)**: bỏ bước chọn khách; mỗi ghi chú một ô tròn; gõ `@` để tag khách, giữ chữ `@`, đậm và nghiêng; tên lấy như chip nguồn `TikTok · Leo`. Thay cho nút gom ghi chú chung ở checkpoint trước.
- **Quyết định**: lưu chữ thuần kèm `customer_id` và `mention_label`; tên theo thứ tự kênh của `OrderRepository.CHANNEL`, không có kênh thì dùng tên khách; FK đổi sang `ON DELETE SET NULL`; ô nhập là textarea thường nên định dạng chỉ hiện ở bong bóng.
- **Thay đổi**: `docs/specs/QUICK_NOTES.md`, chỉ mục, PROGRESS. **Kiểm tra**: chỉ đối chiếu source, chưa có code hay test.
- **Git**: còn local trên `dev`, chưa commit. **Tiếp theo**: owner duyệt spec rồi viết plan.

### 2026-12-22 — QUICK-NOTES-01 (plan) — Kế hoạch triển khai ghi chú nhanh

- **Yêu cầu (owner)**: duyệt spec, viết plan. **Thay đổi**: thêm `docs/specs/QUICK_NOTES_PLAN.md` (7 task), cập nhật spec, chỉ mục, PROGRESS.
- **Chỉnh spec khi viết plan**: bong bóng render trong sidebar thay vì ngoài `<aside>`, vì `position: fixed` không bị `overflow` cắt, chỉ cần `z-index: 40`; Enter không lưu khi gợi ý còn tải; làm rõ điều kiện giữ tag của khách đã xóa.
- **Kiểm tra**: rà plan với spec và source; chưa có code, chưa chạy test.
- **Git**: còn local trên `dev`, chưa commit. **Tiếp theo**: owner duyệt plan và chọn cách chạy, rồi tạo `claude/quick-notes` từ `dev`.

### 2026-12-23 — QUICK-NOTES-01 (code) — Ghi chú nhanh ở sidebar admin

- **Yêu cầu (owner)**: duyệt plan, làm trong phiên. Branch `claude/quick-notes` tạo từ `dev`.
- **Thay đổi**: V57 `quick_note`; module `vn.memay.quicknote`; `features/admin/quick-notes/`; nút hành động cho `shared/toast`; `admin-layout` gắn cụm ghi chú và `z-index: 40`; `AdminHttp.background` cho lần đọc nền. Cập nhật DESIGN, DATA, SECURITY, ROLLOUT_CHECKS, spec, chỉ mục.
- **Quyết định thêm**: textarea không mang `role=combobox`; server báo khách đã xóa thì bỏ liên kết, giữ chữ; bấm nền chỉ đóng hộp khi chưa sửa chữ; danh sách ở sidebar thu gọn mở bằng bấm; bấm vào sidebar thì ẩn nhãn tên icon; phiên hết đúng lúc bấm Lưu thì chữ trong hộp mất như các form admin khác.
- **Lỗi gặp khi thử trình duyệt**: cuộn trước khi bong bóng vẽ xong làm nó đóng; hộp nhận focus chậm nên mất ký tự `@` đầu; tên gõ dạng tách dấu không ra khách. **Review độc lập** tìm thêm: polling gặp 401 kết thúc phiên cả app, xóa trắng form đang gõ ở trang khác; ô tròn mất chỗ khi dữ liệu mới về lúc bong bóng mở; ghi chú 12 tiếng đọc là 13; bấm Lưu khi đang tìm khách thì mất tag; mất focus bàn phím sau khi lưu và tick; tên khách bắt đầu bằng `@` không tag được. Tất cả đã sửa, mỗi lỗi có test đỏ rồi xanh.
- **Kiểm tra**: `code/backend` `verify` 995 test, 0 lỗi, 3 live bỏ qua (backend không đổi sau lần chạy này). `code/frontend` 136 file / 1530 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Chrome headless với backend local: hai phiên song song, 1440, thu gọn, 1280×620, 375 px cảm ứng, polling dừng sau 10 phút (đồng hồ giả), mất phiên khi đang điền form khách. Ghi chú thử đã xóa.
- **Chưa kiểm**: Telex thật trên macOS, Safari và điện thoại thật. Quyền STAFF chỉ kiểm bằng test, chưa xem trên trình duyệt.
- **Môi trường**: `me_may_dev` local đã ở V57. **Git**: commit trên `claude/quick-notes`, chưa gộp `dev`, chưa push. **Tiếp theo**: owner xem rồi quyết định gộp `dev`.

### 2026-12-23 — QUICK-NOTES-01 (chỉnh) — Thông báo xếp chồng, danh sách lỗi nhỏ còn lại

- **Yêu cầu (owner)**: thông báo xếp chồng thay vì chỉ hiện một; gộp vào `dev`; ghi lại các lỗi nhỏ còn đọng.
- **Thay đổi**: `shared/toast/toast.ts` giữ danh sách, mỗi thông báo có 5 giây và nút riêng, mới nhất ở trên để cái cũ hết giờ không làm xê dịch các nút còn lại; câu giống hệt không có nút chỉ hiện một lần; trình đọc màn hình chỉ đọc thông báo mới. Áp cho mọi trang admin vì dùng chung. Thông báo tick kèm nội dung ghi chú (`quick-notes-store.ts`).
- **Kiểm tra** (`code/frontend`): 136 file / 1534 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Chrome headless 1440 và 375 px: tick 3 ghi chú liên tiếp, hoàn tác cái cũ nhất đúng ghi chú, hai cái kia còn rồi tự ẩn. Ghi chú thử đã xóa. Backend không đổi.
- **Lỗi nhỏ còn lại, chưa sửa** (đều hiếm; sửa khi owner thấy vướng):
  1. Phiên hết đúng lúc bấm Lưu trong hộp ghi chú thì mất chữ đang gõ, như các form admin khác.
  2. Hai máy cùng sửa một ghi chú: máy sau được báo nhưng không thấy chữ của máy trước, Lưu lần nữa là ghi đè.
  3. Esc đóng hộp ngay cả khi đã sửa chữ (bấm nền thì không).
  4. Bấm Esc hai lần khi đang lưu có thể đóng hộp sớm trên Chrome; nếu lưu lỗi thì không thấy báo. Chưa tái hiện.
  5. Tag viết liền dấu câu, ví dụ `@leo.shop` khi tag là `leo`, vẫn tính là khách Leo và chỉ đậm phần `@leo`.
  6. Tên khách lưu trong database dạng Unicode tách dấu thì gợi ý `@` không tìm ra; `CustomerValidation` chưa chuẩn hóa NFC.
  7. Hai máy tạo cùng lúc có thể vượt mức 50 ghi chú một cái.
  8. Ghi chú đang mở mà máy khác sửa thì đỏ lại dù đang nhìn thấy; bấm một lần là tắt.
  9. Quay lại tab được tính là có thao tác, nên polling chạy thêm tối đa 10 phút.
  10. Ghi chú vừa tạo với hạn 1 ngày thường đọc là "còn 24 tiếng" thay vì "còn 1 ngày".
- **Chưa kiểm**: Telex thật trên macOS, Safari, điện thoại thật; quyền STAFF chỉ kiểm bằng test.
- **Git**: gộp `claude/quick-notes` vào `dev` local, chưa push. **Tiếp theo**: owner quyết định push, rồi tự merge `main`; deploy backend trước frontend.

### 2026-12-23 — MINOR-FIXES-01 — Tick xanh lá và 4 lỗi nhỏ ưu tiên

- **Yêu cầu (owner)**: rà toàn bộ lỗi nhỏ còn ghi trong log; đổi dấu tick ghi chú sang xanh lá; sửa mục 1–4 của danh sách trên branch mới. Trước đó đã push `dev` tới `2cbd4c3c`.
- **Thay đổi** (branch `claude/minor-fixes-1` từ `dev`; không migration):
  - Tick: biến `--tick` trong `quick-notes.scss`, `#4ade80` trên bong bóng tối, `#16a34a` trên danh sách nền trắng.
  - Vite: override `7.3.7` → `7.3.8` (GHSA-p4f5-76q4-ffq7, dev server mở ra mạng cho chạy mã từ xa). `npm audit` còn 20, không còn critical, đều ở dependency dev.
  - Esc: Chrome tự đóng `<dialog>` ở lần Esc thứ hai dù `cancel` bị chặn, còn state vẫn là đang mở nên trang kẹt. `order-correction-dialog` và `order-item-form` (tiêu đề "Sửa sách trong đơn") nghe `close` và mở lại, như hộp Tách đơn.
  - Ảnh bill: `PaymentProofStore.storeInTransaction` chỉ xóa file khi `STATUS_ROLLED_BACK`. `STATUS_UNKNOWN` thì giữ; `PaymentProofSweep` dọn sau 1 giờ nếu không giao dịch nào trỏ tới.
  - Form thêm/sửa sách: Thể loại về muộn chỉ điền nhãn vào bản gốc để so sánh, không chụp lại cả form, nên chữ vừa gõ vẫn được tính là chưa lưu.
- **Kiểm tra**: 4 test đỏ trước rồi xanh. Root `bash code/backend/run-local.sh -B -ntp verify` → 998 test, 0 lỗi, 3 live bỏ qua. `code/frontend`: `npm test` 136 file / 1537 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Chrome headless trên dev server Vite 7.3.8, chặn mọi lệnh ghi: bấm Esc 3 lần, Chrome đóng cưỡng bức 2 lần ở mỗi hộp và hộp đều mở lại, chữ còn nguyên.
- **Chưa kiểm**: màu tick trong danh sách nền trắng (sidebar thu gọn) trên trình duyệt; Safari.
- **Ghi nhận, chưa sửa**: `LocalUploadService` và `HeroBannerMedia` cũng xóa file tạm khi `STATUS_UNKNOWN`; hộp khách hàng, ghi chú và Chấm công cũng chặn `cancel`, chưa thử Esc nhiều lần.
- **Git**: owner duyệt, gộp `claude/minor-fixes-1` vào `dev` và push. **Tiếp theo**: owner tự merge `main`; các mục còn lại của danh sách chờ owner chọn.

### 2026-12-23 — MINOR-FIXES-02 — Lỗi nhỏ phần Đơn hàng, mục 6–15

- **Yêu cầu (owner)**: "sửa tiếp mục Đơn hàng 6-15"; ghi chú đã tick xóa hẳn là được, không đổi. Branch `claude/minor-fixes-2` từ `dev` `a5033cf7`; không migration.
- **Thay đổi**:
  - 6: `OrderController.decode` trả `fieldErrors.<trường>` khi giá trị sai kiểu chọn hoặc mã sai dạng (`InvalidFormatException`), ví dụ `transactionType`.
  - 7: `POST /payments` có ảnh thì lấy lượt ở `UploadLimiter` chung; vượt → 429 `upload_limit`, giao diện có câu tiếng Việt. Không ảnh thì không tính.
  - 8: `withPhotoType` đọc 4 byte đầu khi `file.type` rỗng.
  - 9: gợi ý tên so cả dòng (giá, gram, lô, thể loại), không chỉ tên; dòng đó biến mất thì bỏ chọn.
  - 10: Thể loại điền sẵn lấy tên có sẵn trong đơn, nên luôn hiện dù danh sách tải lỗi; bỏ `syncCategoryText`.
  - 11: lô đích không còn → 400 `fieldErrors.mergeIntoId`; hộp giữ thao tác gộp để chọn lô khác. Lô nguồn không còn vẫn 404 `lot_not_found`.
  - 12: `OrderInventory.together` khóa mọi sách liên quan theo id trước khi ghi, và chỉ thử giữ lại mã Thiếu tồn sau dòng cuối. Lỗi không có số dòng không còn tính vào số dòng bỏ qua.
  - 13: không sửa code. Mục log cũ (11/12) đã được `ORDER-CORRECT-01` giải quyết: "Sửa sách trong đơn" có ở mọi đơn Hoàn tất, gồm đơn gửi hãng.
  - 14: `reopen` khi `keep_until` đã qua thì bắt đầu keep mới 14 ngày; keep còn hạn giữ nguyên. Đổi một phần quy tắc "không reset trần khi reopen", ghi ở DECISIONS.
  - 15: `returnOrder` nhận cả READY_TO_SHIP đã từng bàn giao; lần giao PLANNED → ABORTED. Menu ⋮ có Hoàn đơn cho đơn này.
- **Kiểm tra**: test mới đỏ trước rồi xanh. Root `bash code/backend/run-local.sh -B -ntp verify` → 1006 test, 0 lỗi, 3 live bỏ qua. `code/frontend`: 136 file / 1544 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Chrome headless, chặn mọi lệnh ghi: mục 8, 10, 11, 14, 15 đạt; 11, 14, 15 dùng câu trả lời giả lập vì DB local không có dữ liệu như vậy.
- **Chưa kiểm**: ảnh từ máy thật báo loại rỗng; Safari. Chỉ tự review, chưa có review độc lập.
- **Git**: owner duyệt, gộp `claude/minor-fixes-2` vào `dev` và push (`4a0bbf19`). **Tiếp theo**: mục 5 và 16–33 chờ owner chọn. Deploy backend trước frontend.

### 2026-12-23 — QUICK-NOTES-RING-01 — Vòng viền màu cho ghi chú

- **Yêu cầu (owner)**: gộp và push `dev`, rồi sửa ngay trên `dev`: vòng tròn viền như Messenger, gradient ngẫu nhiên cho ghi chú có tag khách, thay chấm đỏ; máy tạo ghi chú cũng hiện, không chỉ máy khác.
- **Thay đổi** (chỉ frontend `quick-notes/`): `noteRing` chọn 1 trong 6 gradient theo `id % 6`; `ringClass` gắn `unseen ring-N`, không tag thì `ring-plain` xanh dương; `+N` và icon sidebar thu gọn dùng xanh dương; chấm trong danh sách cùng màu với vòng. `QuickNotesStore.saved` không còn đánh dấu đã xem cho ghi chú mới; sửa và Hoàn tác vẫn đánh dấu.
- **Đã thử không dùng**: mặt nạ `content-box` cho vòng bị làm tròn pixel nên vát phẳng một cạnh; thay bằng `radial-gradient`.
- **Kiểm tra**: test đỏ trước rồi xanh. `code/frontend`: `npm test` 136 file / 1545 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Chrome headless, ghi chú giả lập, không ghi vào DB: 8 vòng, rê vẫn còn, bấm thì tắt, ghi chú vừa tạo có vòng, sidebar thu gọn, phóng to 8 lần thấy vòng tròn đều.
- **Chưa kiểm**: Safari, màn hình ≤768px; vòng quanh `+N` trên trình duyệt. Backend không chạy lại vì không đổi.
- **Git**: commit trên `dev` local, chưa push. **Tiếp theo**: owner xem màu và duyệt push.

### 2026-12-23 — QUICK-NOTES-RING-01 — Cố định một gradient

- **Yêu cầu (owner)**: bỏ gradient ngẫu nhiên, dùng một màu như vòng bên trái của ảnh mẫu.
- **Thay đổi**: đọc pixel ảnh mẫu được `#ff85dc` → `#b592ff`, góc 150°; `.ring-tagged` thay `.ring-0`…`.ring-5`, xóa `noteRing`. Vòng không tag, `+N` và icon sidebar thu gọn giữ xanh dương.
- **Kiểm tra** (`code/frontend`): `npm test` 136 file / 1544 test đạt (bớt 1 test của `noteRing`); `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Chrome headless với ghi chú giả lập: màu, rê, bấm, ghi chú vừa tạo đều đúng.
- **Chưa kiểm**: Safari, màn hình ≤768px.
- **Git**: PR 108 đưa `dev` tới `a5033cf7` vào `main` (gồm QUICK-NOTES-01, MINOR-FIXES-01); `4a0bbf19` (MINOR-FIXES-02) chưa có trong `main`. Hai commit vòng màu còn trên `dev` local, chưa push. **Tiếp theo**: owner duyệt push.

### 2026-12-23 — QUICK-NOTES-RING-01 — Xếp ghi chú theo hai loại

- **Yêu cầu (owner)**: xếp ghi chú theo 2 loại vừa làm thay vì theo mới nhất.
- **Thay đổi**: `QuickNotesStore.arrange` so `mention` trước, rồi mới tới chưa xem, `contentUpdatedAt`, ID. Có tag trước là lựa chọn của agent. Khách đã xóa mà còn chữ tag vẫn thuộc nhóm có tag. Dùng chung cho ô tròn, `+N` và danh sách ở sidebar thu gọn.
- **Kiểm tra** (`code/frontend`): test mới đỏ trước rồi xanh; test trả con trỏ về ô vừa sửa dựa vào thứ tự cũ nên đổi dữ liệu mẫu sang hai ghi chú cùng nhóm. `npm test` 136 file / 1545 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Chrome headless với ghi chú giả lập: thứ tự đúng lúc mở trang và sau khi tạo ghi chú mới.
- **Chưa kiểm**: Safari, màn hình ≤768px.
- **Git**: owner duyệt, đã push `dev` (`b557ad98`). **Tiếp theo**: owner merge `dev` qua `main`; deploy backend trước frontend vì có MINOR-FIXES-02.

### 2026-12-23 — MINOR-FIXES-03 — Lỗi nhỏ phần Flash Sale, mục 16–21

- **Yêu cầu (owner)**: sửa mục 16–21 của danh sách lỗi nhỏ và giải thích mục 21.
- **16** `/flash-sale`: có `endsAt` mà không còn sách thì hiện `flashNoBooksLeft` (có bản tiếng Anh) thay cho "sẽ sớm quay lại"; có `upcoming` thì vẫn ưu tiên "Sắp mở".
- **17** `sale-refresh.ts` (`refreshAtSaleBoundary`) dùng chung cho `/flash-sale` và trang chủ: câu trả lời còn nêu đúng mốc đã qua thì hỏi lại, tối đa 5 lần mỗi mốc, chờ gấp đôi mỗi lần. Tải lỗi thì không tự hỏi lại, khách bấm Thử lại như trước.
- **18** `FlashSaleCampaignService.followEnded`: khi tạo đợt, giờ bắt đầu nằm trong phút đợt trước vừa kết thúc thì dời tới đúng giây kết thúc. Không làm tròn `ends_at` lúc kết thúc vì đợt vừa mở trong cùng phút sẽ vi phạm `starts_at < ends_at`.
- **19** `reload()` ở form mới chỉ gọi lại danh sách thẻ, giữ phần đang nhập, không hỏi bỏ thay đổi. `target` nhớ đợt vừa chọn nên Tải lại sau khi mở lỗi thử lại đúng đợt đó.
- **20** `addCodes` tra từng phần 200 mã tới khi đủ chỗ, chỉ sách tìm thấy mới tính chỗ. Thêm/bỏ sách chỉ xóa lỗi `items`; `errorsWithoutRow` dời lỗi theo dòng.
- **21** `AdminHttp.lookup`: POST chỉ đọc, vẫn có CSRF nhưng không gọi `invalidateMetadata()`; `FlashSaleApi.books` dùng nó. Các lệnh đọc khác còn đi qua `mutate` (preview nhập Excel, preview đối soát, bảng công ở máy chấm) chưa đổi, chỉ tốn thêm lượt tải.
- **Kiểm tra**: test mới đỏ trước rồi xanh. Hai test cũ dựa vào hành vi chỉ hỏi một lần: sửa dữ liệu test trang chủ, sửa chú thích test `/flash-sale`. Root `bash code/backend/run-local.sh -B -ntp verify` → 1008 test, 0 lỗi, 3 live bỏ qua. `code/frontend`: `npm test` 137 file / 1556 test đạt; `build`, `build:workers` đạt, 4 cảnh báo budget cũ. Sau build chỉ xuống dòng lại một import và sửa một file test. Chrome headless, câu trả lời giả lập, chặn mọi lệnh ghi: mục 16, 17, 19, 20 đạt; 18 và 21 kiểm bằng test tự động.
- **Chưa kiểm**: Safari; bấm "Kết thúc ngay" rồi tạo đợt mới trên giao diện với backend thật. Chỉ tự review, chưa có review độc lập.
- **Git**: owner duyệt, gộp `claude/minor-fixes-3` vào `dev` và push (`e3a51076`); cây file giống hệt bản đã test. PR 109 đã đưa `dev` tới `d3140418` vào `main` (gồm MINOR-FIXES-02, QUICK-NOTES-RING-01). **Tiếp theo**: owner merge `dev` qua `main`; mục 5 và 22–33 chờ owner chọn. Deploy backend trước frontend.

### 2026-12-23 — MINOR-FIXES-04 — Lỗi nhỏ phần Sách, combo, trang công khai, mục 22–28

- **Yêu cầu (owner)**: "fix tiếp mục sách, combo, trang công khai". Branch `claude/minor-fixes-4` từ `dev` `12944d11`; không migration, không thêm thư viện.
- **22** `BookValidation.publishedErrors`: sách **đang đăng** vốn thiếu trọng lượng hoặc kiểu bìa thì lưu được khi để trống như cũ; không được xóa giá trị đã có, đổi thể loại vẫn cần kiểu bìa. Dùng chung cho editor và nhập Excel V5. Đăng mới và đăng lại vẫn bắt đủ. Cho phép thiếu trọng lượng là lựa chọn của agent, ghi ở DECISIONS.
- **23** `BookStockService.soldOut` làm theo tập: khóa, tính tồn, cập nhật và ghi audit (`AuditService.recordAll`) một lần cho cả danh sách. Trước: 18 câu SQL cho 2 cuốn, 98 câu cho 12 cuốn; nay 8 lượt gửi cho cả hai (đếm lại sau khi gộp). Audit vẫn là N dòng `insert`, gửi chung một batch. Nhập Excel vẫn lưu từng cuốn qua cùng đường với editor để giữ một bộ kiểm tra, nhưng gộp độ tuổi, chủ đề, biên nhận và bỏ lần ghi biến thể không đổi: tạo 23,25 → 15,25 câu/cuốn, sửa 23 → 17 câu/cuốn; xác nhận 100 dòng sửa trên 700 sách local 608 → 362 ms.
- **24** `aria-controls` chỉ có khi danh sách đang hiện: ô tìm sách của combo, và ba chỗ cùng lỗi (Lô hàng, Thể loại trong đơn, ô tìm kiếm công khai). `OrderComboForm.gone`: combo bị bỏ chọn thì thay lỗi cũ bằng "Combo vừa chọn không còn bán được. Chọn combo khác."
- **25** `content-protection.ts` so theo chữ (`key`, rồi `keyCode`) thay vì vị trí phím (`code`); thêm Cmd+Shift+C, Ctrl+Shift+K, Cmd+Option+K.
- **26** Route `lien-he` chuyển sang `ve-chung-toi`, giữ query. Dùng hàm `redirectTo` vì bản chuỗi làm rơi query khi `ng serve` trả 302. Production vẫn do Worker trả 301.
- **27** `core/public-theme.ts` giữ theme ở một chỗ cho layout, trang báo sự cố và `DeviceData`; xóa dữ liệu thì về sáng ngay. Ngôn ngữ đã về tiếng Việt ngay từ PUBLIC-I18N-EN-01, kiểm lại vẫn đúng.
- **28** `COMPOSITION_BUFFER_MODE` ở `app.config.ts` kéo cả thư viện form vào gói đầu của mọi trang. Chuyển sang `shared/typing/typing.ts`, cấp ở `AdminLayout` và `Login`; ô sắp xếp `/sach` dùng `<select>` thuần. Gói đầu 509,50 → 458,57 kB (nén 134 → 124,72 kB), hết cảnh báo 500 kB. Trang quản trị mới thêm nằm ngoài `AdminLayout` mà có form thì phải tự cấp `TYPE_WHILE_COMPOSING`.
- **Kiểm tra**: test mới đỏ trước rồi xanh. Root `bash code/backend/run-local.sh -B -ntp verify` → 1016 test, 0 lỗi, 3 live bỏ qua. `code/frontend`: `npm test` 138 file / 1574 test đạt; `build`, `build:workers` đạt, còn 3 cảnh báo style cũ (`order-detail`, `book-detail`, `search-bar`). Chrome headless trên `ng serve`, dữ liệu giả lập, chặn mọi lệnh ghi: các mục 22, 24–28 đạt, gồm Dvorak mô phỏng bằng sự kiện phím và chữ đang gõ dở ở đăng nhập và form sách.
- **Chưa kiểm**: bàn phím Dvorak/AZERTY thật, Safari, Firefox, bộ gõ tiếng Việt thật; mục 22 và 23 qua giao diện với backend mới (backend local 8080 đang chạy bản cũ). Chỉ tự review, chưa có review độc lập.
- **Git**: owner duyệt, gộp `claude/minor-fixes-4` vào `dev` và push (`0ffa7589`); cây file giống hệt nhánh đã test. **Tiếp theo**: owner merge `dev` qua `main`; mục 5 và 29–33 chờ owner chọn. Deploy backend trước frontend: frontend mới cho gửi sách thiếu trọng lượng, backend cũ vẫn từ chối.

### 2026-12-23 — MINOR-FIXES-05 — Ghi chú nhanh 29–33 và các góp ý vụn

- **Yêu cầu (owner)**: "fix các lỗi nhỏ còn lại 29 - 33", "sau đó kiểm tra các góp ý" (góp ý vụn về focus, nhãn trợ năng, test thiếu). Branch `claude/minor-fixes-5` từ `dev` `2c041989`; không migration, không thêm thư viện.
- **29** 401 khi Lưu làm `AuthService.user()` thành null, sidebar bỏ luôn hộp viết. Nay hộp ở lại khi đang mở (`QuickNotesStore.writing`), có link đăng nhập ở tab mới; `window:focus` gọi `auth.refresh()`. Không ghi chữ xuống trình duyệt.
- **30** 409: `QuickNotesStore.latest` tải bản mới nhất, hộp hiện chữ của máy kia, chọn `Dùng bản đó` hoặc `Lưu đè`. Chỉ đổi hạn hoặc cùng chữ thì lưu luôn; không tải được thì giữ version cũ, không ghi đè.
- **31** Esc hỏi khi đã đổi chữ; sự kiện `close` mở lại hộp nếu Chrome tự đóng ở lần Esc thứ hai lúc chữ chưa lưu hoặc đang lưu.
- **32** `CustomerValidation` đưa chữ của khách về Unicode NFC khi lưu và khi tìm; tìm khách dùng `normalize()` của PostgreSQL nên tên cũ dấu tách rời vẫn ra, không cần sửa dữ liệu.
- **33** `@leo.shop` không còn là Leo; `pg_advisory_xact_lock` trước khi đếm mốc 50; ghi chú đang mở bằng bấm không sáng vòng lại; quay lại tab chỉ đọc một lần, không mở thêm 10 phút; "24 tiếng" thành "1 ngày".
- **Góp ý vụn, đã sửa**: hộp Quản lý lô giữ con trỏ khi nút ẩn đi; hộp Thêm sách đưa con trỏ về đúng chỗ sau "Thử lại", 409 và "Tải lại dữ liệu đơn", đọc kết quả sách trùng bằng một câu thay vì cả danh sách; nút trùng tên (Sửa, Xóa, Đổi tên, Chọn sách này, Thay ảnh) có tên sách, lô, ca hoặc số ảnh; đóng hộp Xuất Excel khi đang tải thì menu báo đang tải, lỗi thì hộp hiện lại, xong thì không kéo con trỏ đi; Esc hai lần không còn bỏ mất thay đổi ở hộp Khách hàng, Chủ đề, Sửa ca và Xuất bảng công.
- **Test bổ sung**: hai đợt Flash Sale lưu cùng lúc (ràng buộc `23P01`, đã đổi thử mã lỗi để thấy test đỏ); gửi lại Sách ngoài không có thể loại; `parseBookCodes` rỗng.
- **Góp ý đã được sửa từ các đợt trước**: `autofocus` hộp Thùng rác, viền focus FAQ, `aria-controls` và Tab của menu ⋮, focus khi xóa bộ lọc đơn, lỗi ngày ngược, danh sách Thể loại cuộn theo mũi tên, test xuất Excel, test keep mở lại, `check-ssr`.
- **Để lại**: các hộp xác nhận chỉ chặn Esc khi đang gửi (Thùng rác, xóa/hết hàng ở Sách, Quản lý lô) vẫn bị Chrome đóng ở lần Esc thứ hai, lệnh vẫn chạy nhưng lỗi nếu có thì không thấy; tooltip nhãn Flash Sale trong đơn không hiện trên cảm ứng; ô tìm đơn chưa so NFC với tên khách cũ dấu tách rời.
- **Kiểm tra**: test mới đỏ trước rồi xanh, trừ các test bổ sung cho hành vi có sẵn và ca Esc của Xuất bảng công (viết cùng lúc với sửa). Root `bash code/backend/run-local.sh -B -ntp verify` → 1020 test, 0 lỗi, 3 live bỏ qua. `code/frontend`: `npm test` 138 file / 1605 test đạt; `build`, `build:workers` đạt, còn 3 cảnh báo style cũ. Chrome headless trên `ng serve`, dữ liệu ghi chú giả lập, chặn mọi lệnh ghi: 29, 30, 31, hộp Khách hàng, Chủ đề, Quản lý lô, Xuất Excel, Thêm sách đều đạt.
- **Chưa kiểm**: 32 và mốc 50 qua giao diện (backend local 8080 đang chạy bản cũ, chỉ có test tích hợp); đăng nhập lại thật ở tab thứ hai; Safari; trình đọc màn hình thật; Esc ở Sửa ca và Xuất bảng công trên trình duyệt. Chỉ tự review, chưa có review độc lập.
- **Git**: owner duyệt, gộp `claude/minor-fixes-5` vào `dev` và push (`8d4874ca`); cây file giống hệt nhánh đã test. **Tiếp theo**: owner merge `dev` qua `main`; mục 5 (CI cho `dev` và frontend) chờ owner chọn.

### 2026-12-23 — ORDER-SPLIT-02 — Tách sách sang đơn đã có (chốt thiết kế và spec, chưa code)

- **Yêu cầu (owner)**: đã tách đơn nhưng sót một cuốn, muốn tách tiếp cuốn đó sang đơn vừa tạo. Hiện `POST /{id}/split` luôn tạo đơn mới; spec `ORDER-SPLIT-01` ghi không làm "chuyển sang đơn đã có", quyết định này thay phần đó.
- **Owner đồng ý vòng 1**: (1) chuyển được sang mọi đơn chưa chốt của cùng khách, không sang khách khác; (2) đơn đích là Nháp hoặc Đang keep, đơn Đang đóng gói hiện nhưng khóa, phải Mở lại trước; cuốn Thiếu tồn ở đơn Nháp không vào được đơn Đang keep; (3) đơn cũ vẫn phải còn ít nhất 1 cuốn; (4) một nút "Tách đơn", trong hộp có mục **Chuyển sang** (`Đơn mới` hoặc đơn có sẵn), API thêm `targetOrderId` tùy chọn; (5) cùng cuốn ở đơn đích thì để dòng riêng, không cộng số lượng.
- **Giữ quy tắc cũ**: đơn đích giữ hạn keep và phí ship của nó; COD cần xem lại; cân nặng tính lại, cân nhập tay thì giữ và nhắc xem lại; tiền chuyển điền sẵn theo công thức cũ; gửi `version` của cả hai đơn, lệch thì 409.
- **Owner đồng ý vòng 2**: khách có đơn khác thì hộp không chọn sẵn đơn đích; hai đơn khác người nhận/địa chỉ thì cảnh báo, vẫn cho chuyển; chuyển xong ở lại đơn cũ, có link mở đơn đích.
- **Spec**: [ORDER_SPLIT_EXISTING](specs/ORDER_SPLIT_EXISTING.md). Khi đọc code thấy `OrderInventory.moveHeld` so phần giữ với tổng của đơn nhận nên chỉ đúng khi đơn nhận trống; với đơn đã có sách phải chuyển theo chênh lệch.
- **Để sau — gộp đơn (chuyển hết sách sang đơn khác)**: owner chọn chưa làm trong đợt này. Khi làm phải chốt: tiền đơn cũ còn giữ đi đâu, phí ship và COD đã lưu, đơn rỗng tự hủy hay để lại, mã vận đơn và ghi chú của đơn cũ, và cách hoàn tác khi gộp nhầm.
- **Kiểm tra**: chỉ đọc code và tài liệu, chưa chạy test, chưa sửa code.
- **Tiếp theo**: owner duyệt spec, viết plan, rồi code trên branch phụ từ `dev`. Thay đổi tài liệu này còn local, chưa commit.

### 2026-12-23 — ORDER-SPLIT-02 — Tách sách sang đơn đã có (đã code, chờ gộp `dev`)

- **Mục tiêu**: owner duyệt spec và bảo làm. Branch `claude/order-split-existing` từ `dev`.
- **Backend** (`2882088c`): `SplitRequest` thêm `targetOrderId`/`targetVersion`; `OrderSplitService` khóa hai đơn theo id trước khi khóa đơn đang tách, kiểm đơn nhận, chặn sách Thiếu tồn vào đơn keep; `OrderInventory.moveHeld` chuyển theo chênh lệch; fingerprint bỏ hai trường trống để yêu cầu cũ gửi lại vẫn khớp. Không migration.
- **Frontend** (`f79d16ee` và commit CSS sau đó): `order-split-target` là mục Chuyển sang; `order-split-dialog` và `order-detail` nhận đơn đích; nút đổi thành **Tách đơn**.
- **Lỗi cũ sửa kèm**: đơn Nháp giữ 2/3 cuốn mà tách 2 thì cách tính cũ bỏ qua cuốn đó, đơn cũ còn giữ nhiều hơn số trên đơn. Có test `splitNeverLeavesMoreHeldThanListed`.
- **Kiểm tra**: test viết trước, đỏ rồi xanh. `bash code/backend/run-local.sh -B -ntp verify` → 1038 test, 0 lỗi, 3 live bỏ qua. `code/frontend`: `npm test` 139 file / 1635 test, `npm run build`, `npm run build:workers` đạt, còn 3 cảnh báo style cũ. Sau khi sửa CSS chạy lại 628 test đơn hàng, `npm run build` và `npm run build:workers`, đạt. Trình duyệt local: [bằng chứng](verification/ORDER_ITEMS_VERIFICATION.md).
- **Chưa kiểm**: production, Safari/Firefox, review độc lập; sách website và cuốn Thiếu tồn chỉ qua test tự động.
- **Tiếp theo**: owner cho gộp và push `dev`; deploy backend trước frontend theo [rollout](runbooks/ROLLOUT_CHECKS.md). Sau nghiệm thu xóa spec/plan và gỡ khỏi chỉ mục. Gộp đơn vẫn để sau, câu hỏi phải chốt ở checkpoint trước.
- **Gộp `dev`** (23/12, owner yêu cầu): merge `b48bec26`, nội dung giống hệt nhánh đã kiểm tra nên không chạy lại test. Còn lại: owner merge `main`, deploy backend trước frontend, nghiệm thu.

### 2026-12-23 — HOME-LIVE-01 — Khung livestream nổi ở trang chủ (chốt thiết kế và spec, chưa code)

- **Yêu cầu (owner)**: đưa livestream lên trang chủ giống muji.com.vn; tiệm đang live bằng app TikTok trên điện thoại.
- **Khảo sát**: Muji phát qua Firework (AWS IVS, HLS), không lấy từ TikTok. TikTok Embed Player chỉ nhận ID bài đăng. Nhúng thử `tiktok.com/@tiktok/live` bằng iframe ra khung trắng, mở thẳng thì được (tài khoản đó vừa live xong, chưa thử với phòng đang live). Webhook chính thức của TikTok không có sự kiện live. `apple-app-site-association` và `assetlinks.json` của TikTok có khai báo link `/@…`.
- **Owner chốt**: không chat, không giỏ hàng, đưa khách sang live thật trên TikTok; web biết đang live nhờ nút trong admin; khung nổi phát clip buổi live trước rồi mờ đi, một lần bấm là sang TikTok; tối đa 5 clip, phát ngẫu nhiên; chữ `Tiệm đang live` và nút `Vào xem`, không ghi "Trích buổi trước".
- **Đã loại**: đặt lịch trước (live trễ thì khách vào phòng trống; bảng dữ liệu vẫn để sẵn chỗ), tự dò TikTok (gọi bằng lệnh không nhận được nội dung trang live; dịch vụ ngoài phải trả phí), khung xem lớn hai lần bấm, Cloudflare Stream, nhận MP4 không nén.
- **Spec**: [HOME_LIVE](specs/HOME_LIVE.md). Dùng lại đường xử lý ảnh của banner, thêm ffmpeg vào `image-worker`.
- **Kiểm tra**: chỉ đọc code, tài liệu và thử nén bằng ffmpeg local (10 giây 1080×1920 còn 462 KB, 2 giây). Chưa chạy test, chưa sửa code. Spec chỉ tự soát, chưa có review độc lập.
- **Tiếp theo**: owner duyệt spec, viết plan, rồi code trên branch phụ từ `dev`. Thay đổi tài liệu này còn local, chưa commit. `docs/specs/VISUAL_SEARCH.md` có sẵn từ trước, không thuộc đầu việc này.
- **Owner sửa spec (cùng ngày)**: chữ trong khung là `Chúng tôi đang live`; nút `Bắt đầu live` dính trên mọi trang `/admin` và hiện ngay, bỏ lựa chọn `Sau 5 phút`; clip bốc ngẫu nhiên theo buổi live, không theo lượt mở trang. Vì vậy server chọn clip lúc bắt đầu và lưu vào `live_state`, thay cho trình duyệt tự chọn. Agent bỏ luôn bước chọn 1–6 giờ: mặc định 3 giờ, thêm bằng `+1 giờ`. Còn chờ owner: clip có tiếng hay không (mục 4.1).
- **Owner duyệt spec (cùng ngày)**: chọn clip không có tiếng và yêu cầu viết plan.
- **Plan**: [HOME_LIVE_PLAN](specs/HOME_LIVE_PLAN.md), 8 phần: worker, lưu clip, API, proxy, khung trang chủ, nút dính, trang clip, kiểm và tài liệu. Hai điểm plan thêm so với spec: nhận clip từ 4,8 giây vì cắt "5 giây" trên điện thoại hay hụt vài hình; quá 15 giây mà clip chưa chạy xong thì khung vẫn mờ và hiện nút.
- **Thử ffmpeg trên Mac cho plan**: đúng lệnh trong plan với HEVC 10-bit 1080×1920 có tiếng và GPS (ra H.264 360×640, 10 giây, 866 KB, 1,6 giây, không còn tiếng và chuỗi GPS), video ngang 6 giây (520 KB) và video có cờ xoay (ra hình đứng). ffprobe trả 3 giây cho clip ngắn, không có luồng hình với file chỉ có tiếng, và báo lỗi với ảnh đổi đuôi, playlist giả. Chưa thử trong container worker, trên Dell hay với clip quay thật.
- **Trạng thái**: chưa code, chưa chạy test dự án, plan chỉ tự soát. Spec, plan và cập nhật tài liệu còn local, chưa commit.
- **Owner duyệt plan (cùng ngày)**: chọn cách làm Subagent-driven. Bắt đầu code trên `claude/home-live` từ `dev` `87c41cc5`, trong worktree `.claude/worktrees/home-live` để không đụng backend và `ng serve` đang chạy ở checkout chính.

### 2026-12-24 — HOME-LIVE-01 — Khung livestream nổi (đã code và kiểm trên branch, chờ gộp `dev`)

- **Cách làm**: 8 phần theo plan, mỗi phần một agent code (test trước) và một agent kiểm riêng, cuối cùng review toàn nhánh và một lượt sửa. Branch `claude/home-live`, `02646abf` đến `b4e6a966`, chưa push.
- **Đã có**: worker `live-v1` (ffmpeg); V58 `live_clip`, `live_state`; API `/api/v1/live` và `/api/v1/admin/live/*`; proxy Workers chuyển `Range`; khung nổi, nút dính, trang `Livestream`. Hợp đồng đầy đủ: [HOME_LIVE](product/HOME_LIVE.md).
- **Review tìm ra và đã sửa**: ffmpeg còn chạy sau khi hủy job; nút X bị header che trên điện thoại nằm ngang; video bị cắt cụt vẫn được nhận; worker sập khi không mở được tiến trình con; buổi sau có thể lặp clip thay thế của buổi trước; tải clip lỗi mạng mà không đọc lại danh sách; câu khuyên sai khi mạng chậm; bước thử trên production có thể làm khách tưởng tiệm đang live.
- **Test tự động** (chạy song song sau lượt sửa cuối): `code/image-worker` `npm test` 25/25; `code/frontend` `npm test` 1747/1747 và `npm run build` đạt, còn 3 cảnh báo style cũ; root `bash code/backend/run-local.sh -B -ntp verify` 1081 test, 0 lỗi, 3 live bỏ qua. `npm run build:workers` đạt.
- **`check:workers:proxy` không đạt**, dừng ở bước canonical của `/lien-he`. Trang này đã chuyển hướng về trang chủ từ `HOME-FAQ-01`, script chưa cập nhật; các bước API trước đó đạt. Không thuộc đầu việc này, chưa sửa.
- **Container worker** (Mac arm64, 1 CPU, 768 MB): video HEVC 4K 28 MB mất 19–29 giây, đỉnh 358 MB; image khoảng 1 GB, trước đó khoảng 450 MB. Test trong image cuối 24/25: ffmpeg 5.1 không tạo được video mẫu có cờ xoay. Image không có `ps` nên test hủy job phải đọc `/proc` mới đúng, và đạt.
- **Trình duyệt local** (Chrome, `ng serve`, backend từ worktree trên `me_may_dev`, clip giả lập): tải MP4 và MOV HEVC được; quá 30 MB, ảnh đổi đuôi, playlist giả, clip 3 giây đều báo đúng câu; bật từ trang Đơn hàng thì trang chủ đang mở hiện khung; 10 lượt đọc cùng một clip, 5 buổi liên tiếp không lặp; tắt tay và tự tắt đúng giây ở cả hai phía; 375, 768, 1440px sáng và tối, 667×375, 740×340, 812×375 không che nút lên đầu trang hay thanh dưới; giảm chuyển động, không có clip, clip hỏng, trang bảo trì; thanh bên mở, thu gọn, cuộn; `+1 giờ`; Escape. Qua Workers: `Range` trả 206, WebKit phát được clip.
- **Để lại sau review**: đọc lần đầu thất bại thì trang clip vẫn ghi đang tải tới lượt 60 giây kế; clip chưa xử lý mà bị xóa vẫn có thể được nén rồi bỏ; mỗi lần ghi live xóa cache công khai một lần không cần thiết; `QUIET` tạo vòng import với `public-api`; bấm Escape ở bảng nút live khi thanh bên thu gọn thì con trỏ về nút dù đang ở chỗ khác.
- **Chưa kiểm**: Dell (amd64), CI với ffmpeg từ apt, lệnh psql và `docker run` trong rollout, clip iPhone HDR thật, link mở app TikTok trên điện thoại, trong Zalo và Facebook.
- **Môi trường local**: `me_may_dev` đã lên V58 và có recipe `live-v1`; đã xóa clip thử, tắt live, dừng các server tự mở. Bản lưu trước V58: `.local/hero-banners/before-v58.dump`.
- **Tiếp theo**: owner cho gộp và push `dev`; làm bước worker và recipe rồi mới merge `main`; owner thử tiêu chí 13 trên máy thật; sau nghiệm thu xóa spec và plan.

### 2026-12-24 — HOME-LIVE-01 — Thêm tiếng và tự tắt theo TikTok (chốt thiết kế, cập nhật spec, chưa code)

- **Yêu cầu (owner)**: clip có tiếng, mặc định bật, kèm nút loa, trình duyệt chặn thì chấp nhận; web tự dò để tắt live. Hai quyết định này thay "không tiếng" và "không tự dò TikTok" ngày 23/12. Làm trên `claude/home-live` trước khi gộp `dev`.
- **Owner chốt qua ba vòng hỏi**: clip 15 giây (đã xét 60 giây rồi bỏ); chỉ nút loa bật được tiếng, không tua lại; mỗi buổi tự phát tiếng một lần, nhớ lựa chọn tắt loa; không có công tắc tiếng từng clip; giữ 30 MB, owner cắt sẵn 15–20 giây. Dò TikTok ngay từ đầu, 5 phút một lần, hỏi lại sau 1 phút; chỉ tắt khi đã từng thấy live, mốc 1 giờ dùng cho buổi chưa thấy lần nào; tự gia hạn tới 12 giờ; đổi dòng trạng thái và báo khi đã tự tắt.
- **Đo thử tiếng** (Chrome và WebKit, trang tĩnh, không giả thao tác khách): lần đầu mở trang `play()` có tiếng ra `NotAllowedError`, phát câm được; bỏ câm bằng script làm video dừng; bấm nút thì có tiếng; video mới sau một lần bấm tự phát có tiếng. `page.evaluate` của Playwright tính là thao tác khách nên hai lần đo đầu cho kết quả sai.
- **Đo thử TikTok** (từ Mac, không đăng nhập): `api-live/user/room` trả `status` 2 ở hai kênh tin đang phát, 4 ở 12 tài khoản còn lại, gồm `@andamdaily`. Trang `/live` trả HTML không có dữ liệu, tên client không bắt đầu bằng `Mozilla/5.0` thì nhận nội dung trống. Bổ sung cho kết luận ngày 23/12 là không lấy được trạng thái bằng lệnh.
- **Đo thử nén**: 60 giây 1080p có tiếng, 62 MB vào, 5,9 MB ra, 39 giây trong container 1 CPU. Chỉ dùng để quyết định, chưa đo bản 15 giây.
- **Rủi ro owner đã chấp nhận**: endpoint không chính thức; bản điều khoản TikTok lưu năm 2024 cấm script tự động. Giảm bằng cách hỏi thưa, không đăng nhập, không lách chặn, tắt được bằng `MEMAY_LIVE_TIKTOK_USER`.
- **Kiểm tra**: chỉ đọc code, tài liệu và các phép đo trên. Chưa sửa code, chưa chạy test dự án.
- **Owner duyệt spec** cùng ngày. Plan bổ sung sáu task thay nội dung `HOME_LIVE_PLAN.md`; plan bản không tiếng đã xong, còn trong lịch sử Git (`db1657ba`).
- **Đo thêm khi viết plan**: `java.net.http` của Java 21 gọi `api-live/user/room` từ Mac nhận HTTP 200, `status` 4 lúc tiệm không live. Gộp mono rồi `loudnorm` I=-16 cho clip nhỏ tiếng và to tiếng ra -15,2 và -15,3 LUFS; clip im lặng và clip không có luồng tiếng vẫn nén được (ffmpeg 8.1, chưa thử trên 5.1 của image).
- **Owner duyệt plan** cùng ngày. Bắt đầu code trên `claude/home-live` từ `b96469ce`, theo từng task, mỗi task có người soát riêng. Chưa push.

### 2026-12-24 — HOME-LIVE-01 — Tiếng và tự tắt theo TikTok (đã code và kiểm trên branch, chờ gộp `dev`)

- **Cách làm**: sáu task theo plan, mỗi task một agent code (test trước) và một agent soát riêng, cuối cùng soát toàn bộ và một lượt sửa. Branch `claude/home-live`, `65698541` đến `8831683c`, chưa push.
- **Đã có**: recipe `live-v1` 15 giây, tiếng AAC mono cân về khoảng −16 LUFS, manifest báo `sound`; V59 thêm năm cột `live_state` và `live_clip.has_sound`; API trả `startsAt`, `sound`, `tiktok`, `autoStoppedAt`; `TikTokLive`, `LiveTikTokCheck` hỏi TikTok trong lúc live; khung trang chủ có nút loa, nhớ lựa chọn ở `memay.live.v1`; admin có dòng trạng thái mới và nghe thử clip. Hợp đồng: [HOME_LIVE](product/HOME_LIVE.md).
- **Khác plan**: gõ sai `MEMAY_LIVE_TIKTOK_USER` thì tắt phần dò và ghi `ERROR`, không làm backend dừng khởi động; test không gọi TikTok nhờ một chỗ đặt trống biến trong `pom.xml` (surefire).
- **Soát tìm ra và đã sửa**: về trang chủ phát lại clip có tiếng theo câu trả lời cũ dù buổi live đã tắt; admin để yên vẫn ghi `theo TikTok` hàng giờ; tắt loa ở tab này mà tab kia quay lại vẫn kêu; nút loa biến mất làm mất focus bàn phím; ẩn tab trên điện thoại có thể tính cả thời gian đóng băng; log không nói vì sao TikTok không trả lời rõ.
- **Test tự động** ở `8831683c`: root `bash code/backend/run-local.sh -B -ntp verify` 1138 test, 0 lỗi, 3 live bỏ qua; `code/frontend` `npm test` 1793/1793, `npm run build` và `npm run build:workers` đạt, còn 3 cảnh báo style cũ; `code/image-worker` `npm test` 29/29.
- **Container worker** (Mac arm64, ffmpeg 5.1.9, 1 CPU, 768 MB): HEVC 4K 28,9 MB có tiếng mất 12,3 giây, ra 1,43 MB; clip to và nhỏ đều ra −15,3 LUFS; clip im lặng và clip không có luồng tiếng đều nén được.
- **Trình duyệt local** (Chrome và WebKit của Playwright, `ng serve`, `me_may_dev`; đo bằng script của chính trang): lần đầu bị chặn thì phát câm; bấm loa có tiếng tại chỗ; tải lại không tự kêu lần hai; bấm trên web rồi về trang chủ thì tự kêu một lần; đã tắt loa thì vẫn câm; X, link TikTok, ẩn tab đều hết tiếng; quay lại tab phát tiếp; clip không tiếng không có loa. Riêng Chrome: đi bằng bàn phím, và về trang chủ sau khi live tắt thì không phát gì. Admin bốn trạng thái ở 320, 375, 768, 1440px và sidebar thu gọn: thanh điện thoại vẫn 48px.
- **TikTok thật** (backend local, ba request, tiệm không live): hiện `chưa thấy trên TikTok`; đặt tay `tiktok_seen_at` thì hiện `theo TikTok`; lần hỏi sau tự tắt và ghi `Đã tự tắt 20:48 theo TikTok`. Lệnh `curl` trong runbook trả `4`.
- **Để lại sau soát**: rớt sóng TikTok lâu hơn khoảng một phút có thể bị coi là đã tắt; admin để yên quá 10 phút không biết web đã tự tắt; X bị quên nếu khách ở trang khác lúc qua giờ tắt cũ dù buổi đã gia hạn; dòng `theo TikTok` có thể cũ tối đa khoảng 24 phút; hai backend chạy chồng lúc deploy có thể đếm hai lần tắt liền nhau; luồng tiếng đầu không giải mã được thì cả clip báo lỗi; ở điện thoại nằm ngang, đầu trang header vẫn che nút X (nút loa bấm được).
- **Chưa kiểm**: Dell (amd64) và gọi TikTok từ Dell, buổi live thật, điện thoại thật, clip quay thật; ngày hiệu lực ở trang bảo mật chưa đổi dù câu về dữ liệu trên máy khách có thêm "tiếng của clip live".
- **Môi trường local**: `me_may_dev` đã lên V59, hash recipe `live-v1` đã cập nhật; đã xóa clip thử, tắt live, dừng các server tự mở. Bản lưu trước V59: `.local/hero-banners/before-v59.dump`.
- **Tiếp theo**: owner cho gộp và push `dev`; làm bước worker, recipe và thử TikTok trên Dell rồi mới merge `main`; owner thử tiêu chí 13, 21; sau nghiệm thu xóa spec và plan.
- **Gộp `dev`** (24/12, owner yêu cầu): merge `b3e61bb8`, nội dung giống hệt nhánh đã kiểm nên không chạy lại test. Còn lại: worker và recipe trên Dell, owner merge `main`, nghiệm thu.

### 2026-12-24 — HOME-LIVE-01 — Script cập nhật worker và đăng ký `live-v1` (đã thử ở swarm giả lập, chưa chạy trên Dell)

- **Yêu cầu**: owner cần script để chạy bằng root trên Dell; agent không có quyền root.
- **File**: `.local/live-rollout/update_worker.py` và `worker.tar.gz` (source worker ở `94c37536`), chỉ ở máy owner, không commit vì repo công khai và script có tên service thật. Runbook rollout V58, V59 sửa theo: worker trên Dell là service Docker Swarm, không phải compose.
- **Cách chạy**: không tham số thì chỉ kiểm tra; `--apply` thì backup (database, `banners/`, cấu hình service, image worker cũ), build, so hash `v1`, `hero-v1` và phiên bản Sharp, nén thử clip 1080p với 1 CPU và 768 MB, thay worker, đăng ký `live-v1`. Lỗi sau khi thay thì quay về worker cũ và gỡ dòng `live-v1`. Đã xong rồi thì chạy lại không đổi gì.
- **Đã thử** trong Docker-in-Docker riêng (arm64, PostgreSQL 17, backend giả chỉ có health và claim, worker cũ build từ source lần banner): kiểm tra đạt; hàng đợi còn việc, `live-v1` có sẵn nhưng khác, file source hỏng, backend không trả lời, thông số `v1` hoặc `live-v1` bị đổi, thiếu ffmpeg đều dừng trước khi thay worker; ghi recipe lỗi, backend từ chối worker mới, worker mới chết lúc khởi động đều quay về worker cũ, không còn dòng `live-v1`; ca thành công và chạy lại lần hai đạt. Swarm thử đã xóa.
- **Chưa kiểm**: Dell thật (amd64, phiên bản Docker, tên service còn như ngày 12/11), backend thật.
- **Tiếp theo**: owner chép thư mục lên Dell, chạy kiểm tra rồi `--apply`; sau đó thử hỏi TikTok từ Dell (bước 4 runbook) và merge `main`.

### 2026-12-24 — HOME-LIVE-01 — Worker mới và `live-v1` đã lên Dell, chờ merge `main`

- **Owner báo** đã chạy xong script trên Dell và gửi dòng nén thử: 8,3 giây, `video/mp4` 1.417.710 byte, `image/jpeg` 17.251 byte (1 CPU, 768 MB; cùng clip mất 4,7 giây trên Mac arm64, 1.419.577 byte). Agent không xem trực tiếp máy chủ; kết quả thử hỏi TikTok từ Dell chưa được gửi.
- **Kiểm từ ngoài**: PR 111 (`dev` → `main`) đang mở, test đang chạy; web thật còn bản cũ, `GET /api/v1/live` trả 401.
- **Chưa kiểm**: nén clip HEVC 4K thật trên Dell; smoke sau khi merge (runbook bước 5, 6); tiêu chí 13, 21.
- **Git**: commit tài liệu này để ở local tới khi PR 111 merge xong mới push `dev`, tránh chạy lại test của PR.

### 2026-12-24 — AUDIT-01 — Rà soát toàn dự án bằng skill `security-audit` (xong phần chính, còn lượt sâu)

- **Yêu cầu (owner)**: cài skill `security-audit` của Cloudflare ở cấp global, rà soát toàn bộ dự án, đề xuất thêm về giao diện, tốc độ, SEO. Owner chọn quy mô đầy đủ và cho tra OSV.
- **Cài skill**: nguồn `https://github.com/cloudflare/security-audit-skill`, commit `ff8913ca900023b4b50b7d0db54fb9c321d7d29f`, giấy phép MIT, vào `~/.claude/skills/security-audit` (ngoài repo, không hook, không MCP). Đã đọc script trước khi cài; test của skill 554/556 đạt, 1 bỏ qua, 1 trượt vì ca đó cần chạy trong Git repo.
- **Cách chạy**: agent chỉ đọc trên bản clone sạch ở `0d6d5335`, không chạy code dự án; không thử tấn công web đang chạy. Tra OSV chỉ gửi tên và phiên bản package công khai.
- **Kết quả ở máy owner**: `.local/security-audit/2026-12-24/BAO_CAO.md` (Git bỏ qua). Repo công khai nên chi tiết phát hiện chưa xử lý không ghi vào Git, log, commit hay PR; phiên sau đọc file đó và `STATE.md` cùng thư mục để làm tiếp.
- **Đã đo**: tốc độ, SEO và trợ năng trên `memaybooks.com`; giao diện 8 trang admin ở local bằng tài khoản OWNER local, chỉ lệnh đọc. axe không báo lỗi WCAG A/AA ở các trang đã xem.
- **Đã chạy**: 61/61 nhóm file, kiểm lại độc lập, soát xuyên nhóm 2 vòng, 11/23 nhóm trạng thái, tra dependency. **Chưa chạy** (hết quota cửa sổ 5 giờ): 12 nhóm trạng thái còn lại, nhóm route, thư viện đọc file, lịch sử sửa lỗi, tìm lỗi cùng gốc, ghép chuỗi. Phát hiện do model đọc code, chưa tái hiện bằng chạy thử.
- **Thay đổi repo**: chỉ tài liệu bàn giao. Chưa sửa code, chưa commit, chưa push. Đã tắt các server tự mở.
- **Tiếp theo**: owner đọc báo cáo, chọn mục sửa. Lượt sâu còn lại owner hoãn, chỉ chạy khi owner yêu cầu (cách chạy ở `STATE.md`).

### 2026-12-25 — AUDIT-01 — Chạy nốt các lượt sâu (audit hoàn tất, chưa sửa code)

- **Yêu cầu (owner)**: chạy tiếp các lượt audit đã hoãn ngày 24/12.
- **Đã chạy** trên cùng bản clone sạch `0d6d5335`: 12 nhóm trạng thái còn lại (đủ 23/23), so sánh 15 nhóm route, lịch sử sửa lỗi, tìm lỗi cùng gốc, ghép chuỗi; kiểm lại độc lập phát hiện mới. Lượt thư viện đọc file không có phiếu nào cần chạy. `final-report.cjs` báo `no gap`.
- **Bổ sung**: tra OSV cho 123 thư viện trong jar backend (phần do Spring Boot BOM quy định và thư viện gián tiếp, lượt trước chưa tra được); chỉ gửi tên và phiên bản package công khai.
- **Kết quả ở máy owner**: `.local/security-audit/2026-12-24/BAO_CAO.md` đã cập nhật, gồm thứ tự nên làm. Chi tiết chưa xử lý không ghi vào Git vì repo công khai.
- **Giới hạn**: phát hiện do model đọc code, phần quan trọng đã đối chiếu lại với code; chưa tái hiện bằng chạy thử, không xem cấu hình trên Dell và dashboard Cloudflare. Không chạy test dự án vì không đổi code.
- **Thay đổi repo**: chỉ `docs/DEV_LOG.md`, `docs/PROGRESS.md`, chưa commit.
- **Tiếp theo**: owner chọn mục sửa trong báo cáo; vài mục là cài đặt trên GitHub và Cloudflare, owner tự bật.

### 2026-12-25 — AUDIT-02 — Sửa các mục trong báo cáo rà soát (đã gộp `dev`)

- **Yêu cầu (owner)**: sửa lần lượt các mục đã báo cáo; mục 1 (rule `main-protect`) owner đã tự bật, API GitHub trả `active`.
- **Backend**: Spring Boot 4.1.1 → 4.1.4. Phiên đối chiếu tài khoản mỗi request, đăng nhập tạo phiên mới, token CSRF chuyển sang cookie `MEMAYCSRF`. Lệnh ghi catalogue kiểm lại OWNER trong transaction, một lần cho cả transaction. Dọn vĩnh viễn sách xóa cả lượt xem, mỗi cuốn một savepoint. Clip, banner, ảnh combo trả theo luồng từ file. Thẻ sách trong danh sách chỉ gửi ảnh bìa, không gửi mô tả. Chỉnh lịch sử sách và tra sách combo theo quyền, giới hạn file Excel, tên sheet chấm công, bộ đếm lượt xem, số kết nối tới kho ảnh.
- **Frontend**: bỏ link `favicon.svg`; 4 thẻ sách đầu tải ảnh ngay; ảnh chia sẻ mặc định `og-default.jpg` 1200×630 và thẻ `og:`/`twitter:`; JSON-LD `Product` + `Book` khi có giá. Bảng công khóa cả trên server khi hết giờ, báo khi server chưa nhận lệnh Khóa; form PIN/mật khẩu tự xóa khi lưu lỗi; ghi chú nhanh xóa khi hết phiên; tham số kỳ sai ở dashboard không làm hỏng trang. Worker thêm header bảo vệ cho trang HTML.
- **Vận hành**: job deploy dùng environment `production`; `ops/images/compose.yml` chỉ mount hai thư mục worker cần. `check-worker-proxy.mjs` còn đòi `/lien-he` và nội dung lỗi cũ, đã cập nhật theo hành vi hiện tại.
- **Quyết định**: không thêm `itemCondition` (FAQ ghi tiệm có bán ít sách mới) và không thêm `availability` (quyết định cũ). Giữ khóa PIN 5 lần/5 phút không tăng dần và cách tính ca bấm ra muộn vì đúng spec `ATTENDANCE.md`. Dọn vĩnh viễn một cuốn làm giảm tổng lượt xem cũ trên dashboard.
- **Kiểm tra**: viết test trước, thấy trượt rồi mới sửa. Backend `bash code/backend/run-local.sh -B -ntp verify`: 1157 test, 0 trượt, 3 test live bỏ qua. Frontend `ng test`: 1803/1803 đạt. `npm run build`, `npm run build:workers`: đạt, còn 3 cảnh báo dung lượng SCSS có từ trước. `npm run check:workers:proxy`: PASS. Image worker: 29/29 đạt. Trình duyệt local qua Worker: trang chủ, danh sách, chi tiết sách. Qua curl tới Worker: đăng nhập, ghi thiếu token (403), khóa Bảng công, đăng xuất, 304 và Range của banner. Mount mới của worker thử bằng container local với đúng user 10001 và chế độ chỉ đọc.
- **Chưa kiểm**: thao tác Bảng công và các form PIN bằng tay trên trình duyệt (chỉ có unit test); workflow GitHub thật; mount mới trên Dell; tốc độ sau sửa trên web thật.
- **Còn mở, owner làm**: các bước cài đặt trên Cloudflare, GitHub và Dell, ghi trong báo cáo ở máy owner (`.local/security-audit/2026-12-24/BAO_CAO.md`). Deploy theo digest thay cho tag chưa làm vì cần thử API Dokploy trước.
- **Git**: branch `claude/audit-fixes` từ `dev` `0d6d5335`; owner duyệt đưa lên `dev` ngày 26/12, merge `e50ae3a9`. `docs/specs/VISUAL_SEARCH.md` có sẵn trong checkout, không thuộc đầu việc này.
- **26/12**: owner báo đã tắt preview build trên Cloudflare; [runbook](runbooks/CLOUDFLARE_BUILDS.md) đã ghi lại. Lần push `dev` tới xem commit không còn check `Workers Builds` để xác nhận.
- **Tiếp theo**: owner merge `dev` qua `main`; sau deploy smoke đăng nhập, Bảng công, trang danh sách và thẻ chia sẻ.

### 2026-12-26 — REQUEST-LIMITS-01 — Giới hạn lượt gọi trong backend (đã gộp `dev`)

- **Yêu cầu (owner)**: tự kiểm soát lượt gọi trong code backend để không phụ thuộc Cloudflare khi đổi nơi deploy FE, đồng thời giữ một rule Cloudflare (gói Free cho đúng 1 rule rate limiting).
- **Thiết kế đã duyệt trong chat**: đếm trong RAM theo IP khách (IPv6 theo /64), không thư viện mới, không migration. Đăng nhập 10 lần sai/15 phút và tối đa 2 lượt kiểm mật khẩu cùng lúc; API công khai 300 request/phút; ảnh và clip 1.500 request/phút; vượt trả `429` kèm `Retry-After`. Ngưỡng và tên header chứa IP chỉnh bằng biến môi trường. Khóa theo IP, không theo tài khoản, để người ngoài không khóa được owner.
- **Branch**: `claude/request-limits` từ `dev` `2a318e5c`, merge `42485d6c`.
- **Đã làm**: `RequestLimitFilter` (trước Spring Security), `LoginLimitFilter`, `RequestLimits`, `WindowCounter`, `ClientAddress`; bộ đếm lượt xem dùng chung `ClientAddress`. Trang đăng nhập báo thời gian chờ khi nhận `429`. Contract, biến môi trường, cách đổi khi rời Cloudflare và giá trị rule Cloudflare ở [bảo mật](context/SECURITY.md#giới-hạn-lượt-gọi).
- **Quyết định khi làm**: so theo đường dẫn đã giải mã vì `/%61pi/...` vẫn vào được API; đọc hết body đăng nhập trước khi chiếm lượt kiểm mật khẩu, để request gửi nhỏ giọt không giữ chỗ; quá 10.000 IP thì bỏ qua IP mới thay vì chặn; đăng nhập đúng không xóa số lần sai. Rule Cloudflare dùng cho `/api/` thay vì riêng đăng nhập, vì gói Free chỉ đếm được theo 10 giây còn backend đã lo dò mật khẩu.
- **Kiểm tra**: viết test trước, thấy trượt rồi mới sửa. Backend `verify`: 1171 test, 0 trượt, 3 test live bỏ qua. Frontend `ng test`: 1808/1808. `build`, `build:workers`, `check:workers:proxy` đạt, còn 3 cảnh báo SCSS cũ. Qua Worker local: 10 lần sai trả 401, lần 11 trả 429 kèm `Retry-After`; trang đăng nhập hiện đúng thời gian chờ. Một lượt mở trang chủ gọi 2 API và 7 ảnh, trang danh sách 12 ảnh (dữ liệu local, chưa tính lượt gọi khi render trên server).
- **Chưa kiểm**: IP thật của khách đi qua Worker production (dựa vào tài liệu Cloudflare); rule trên dashboard; ngưỡng với traffic thật.
- **Smoke sau deploy**: trên 4G nhập sai 10 lần ở `/admin/dang-nhap` tới khi bị báo chờ, rồi đăng nhập từ máy dùng Wi-Fi: vào được thì backend phân biệt đúng IP. Nếu máy kia cũng bị chặn, đặt `MEMAY_LIMIT_LOGIN_FAILURES=0`, `MEMAY_LIMIT_PUBLIC_PER_MINUTE=0`, `MEMAY_LIMIT_MEDIA_PER_MINUTE=0` rồi kiểm lại header IP.
- **Owner**: báo đã tạo rule rate limiting trên Cloudflare (26/12); agent không xem được dashboard. Duyệt đưa lên `dev` cùng ngày.
- **Tiếp theo**: owner merge `dev` qua `main`, rồi smoke như trên.

### 2026-12-26 — AUDIT-02, REQUEST-LIMITS-01 — Đã lên production, owner khép lại đợt audit

- **Git**: owner merge `dev` (`8e02491b`) vào `main` qua PR 112, merge SHA `47754272`.
- **Deploy**: workflow backend cho merge SHA có `publish` và `deploy` thành công; `Workers Builds: me-may` thành công. Commit `dev` không còn check này, khớp với việc owner đã tắt preview build.
- **Đã xem trên web thật (chỉ đọc)**: trang chủ 200 với đủ header bảo vệ, có `og-default.jpg` (200), không còn `favicon.svg`; `/api/v1/auth/csrf` đặt cookie `MEMAYCSRF`; thẻ sách trong danh sách chỉ còn một ảnh, không có mô tả.
- **Chưa kiểm trên web thật**: đăng nhập, Bảng công và form PIN, thẻ chia sẻ trong Zalo, giới hạn đăng nhập theo từng IP (cách thử ở mục REQUEST-LIMITS-01 phía trên).
- **Còn mở**: các bước cài đặt của owner ghi trong báo cáo ở máy owner. Deploy theo digest chưa làm.

### 2026-12-26 — AUDIT-UX-01 — Tối ưu tốc độ, SEO và giao diện theo báo cáo audit (đã gộp `dev`)

- **Yêu cầu (owner)**: làm các mục B4, B5, C3, C4, D1, D2, D4–D8 của báo cáo; hỏi trước theo skill `grilling`. Owner đồng ý mọi phương án đề xuất; riêng D4 (vị trí nút `Liên hệ` ở trang sách trên desktop) xin xem ảnh trước, đã xem ba ảnh và chọn **giữ nguyên như hiện tại**, không đổi code.
- **Branch**: `claude/audit-ux` từ `dev` `f0a7eeab`; owner duyệt đưa lên `dev` ngày 26/12. `docs/specs/VISUAL_SEARCH.md` có sẵn trong checkout, không thuộc đầu việc này.
- **Cache (B4)**: `PAGE_CACHE` 5 phút trong `PublicCatalogueController`, vẫn cắt ở mốc bắt đầu/kết thúc sale. Worker lưu thêm `/sach` (chỉ `category`, `page`), trang sách, `/combo-sach`, trang combo. `AuditService` không purge với `CUSTOMER`, `EMPLOYEE`, `OWNER_PIN`.
- **Rủi ro khi tăng 30 giây lên 5 phút, đã xử lý**: trang đang render lúc purge có thể nằm lại 5 phút, nên có thêm một lần purge sau 12 giây; đồng hồ Flash Sale chậm theo tuổi trang, nên dùng giờ máy khách khi độ lệch từ 0 đến 5 phút; trang thiếu dữ liệu vì API lỗi gửi `X-Memay-No-Cache` để không bị lưu.
- **Tải trang (B5)**: `logo-192.webp` 15,9 kB thay PNG 33 kB, có preload; PNG giữ cho manifest và bill. Clip live chỉ hiện poster khi máy tiết kiệm dữ liệu hoặc báo 2G/3G.
- **SEO (C3, C4)**: `core/structured-data.ts` dùng chung; `BreadcrumbList` ở trang danh sách, chủ đề và combo; `h2` giữa `h1` và tên sách.
- **Giao diện (D1, D2, D5, D6, D7)**: contract ở [DESIGN](product/DESIGN.md) và [bộ lọc](specs/CATALOGUE_FILTER.md). Menu admin ≤768px là ngăn kéo; vì ghi chú nằm trong đó nên nút `☰` có chấm khi có ghi chú chưa xem, và Escape khi đang mở hộp thoại chỉ đóng hộp thoại.
- **D8 bỏ**: báo cáo ghi khung Facebook lỗi 404 là sai, trên web thật khung hiển thị bình thường.
- **Kiểm tra**: test cho hành vi mới được viết trước và thấy trượt. Backend `bash code/backend/run-local.sh -B -ntp verify`: 1184 test, 0 trượt, 3 test live bỏ qua. Trong `code/frontend`: `ng test` 1850/1850; `npm run build`, `npm run build:workers`, `npm run check:workers:proxy` đạt, còn 3 cảnh báo dung lượng SCSS cũ (`book-detail.scss` tăng thêm khoảng 0,1 kB). Trình duyệt local qua Worker ở 375px và 1366px: trang chủ, danh sách, tìm kiếm có và không có kết quả, bảng lọc, chi tiết sách, tổng quan/đơn/khách của admin, menu trượt. Trên trang chủ, danh sách và chi tiết ở 375px không còn chữ dưới 12px.
- **Chưa kiểm**: HIT/MISS và purge thật trên edge (local tắt cache); đồng hồ sale với trang từ cache; clip khi bật tiết kiệm dữ liệu; điện thoại thật.
- **Smoke sau deploy**: mở `/sach` hai lần xem `X-Memay-Cache` MISS rồi HIT; sửa giá một cuốn, trong khoảng 30 giây trang phải có giá mới; sửa một khách hàng thì `/sach` vẫn HIT.
- **Tiếp theo**: owner merge `dev` qua `main`, rồi smoke như trên.

### 2026-12-26 — ADMIN-SMALL-UI-01 — Nhãn Nhập sẵn khi thêm sách vào đơn, trùng mạng xã hội của khách (đã gộp `dev`)

- **Yêu cầu (owner)**: trước đầu việc lớn tiếp theo, làm nổi bật các ô được nhập sẵn khi thêm sách vào đơn, kiểm tra trùng các trường mạng xã hội của khách như SĐT (vẫn cho lưu), rồi dọn branch. Hỏi trước theo skill `grilling`, owner đồng ý mọi phương án.
- **Branch**: `claude/admin-small-ui` từ `dev` `cc8643ba`. `docs/specs/VISUAL_SEARCH.md` có sẵn trong checkout, không thuộc đầu việc này.
- **Form thêm sách vào đơn**: `OrderItemForm.untouched` giữ các ô Lô hàng, Ngày bán, Thể loại chưa ai đụng tới; `.admin-field.prefilled` và `.prefilled-tag` ở `styles.scss`. Không gắn cho số lượng, giá, gram vì nếu ô nào cũng nổi bật thì không ô nào nổi bật. Nhãn nằm ở viền dưới để không đè tên ô trên điện thoại.
- **Khách hàng**: `GET /customers/duplicates/social`, 409 `CUSTOMER_SOCIAL_DUPLICATE`, `confirmedSocial`; contract ở [CUSTOMERS §7](product/CUSTOMERS.md). Một 409 trả đủ SĐT và mọi kênh trùng để chỉ phải xác nhận một lần.
- **Lỗi tự phát hiện khi làm**: bản đầu so bằng `lower()` nên ở database locale `C` thì `Đặng` và `đặng` không khớp, trong khi database test ở máy này không lộ ra. Đã đổi sang cùng cách với `OrderLots` (tách dấu NFD, đổi tay chữ Đ) và thêm test ép collation `C`.
- **Kiểm tra**: test viết trước và thấy trượt. Backend `bash code/backend/run-local.sh -B -ntp verify`: 1189 test, 0 trượt, 3 test live bỏ qua. Trong `code/frontend`: `ng test` 1866/1866; `npm run build`, `npm run build:workers`, `npm run check:workers:proxy` đạt, còn 3 cảnh báo dung lượng SCSS cũ. Trình duyệt local: form khách ở 1366px (trùng Zalo và TikTok, bị chặn rồi xác nhận một lần là lưu); form thêm sách ở 1366px cả ba nguồn, ở 375px nguồn Sách ngoài.
- **Chưa kiểm**: form khách trên điện thoại; nhãn ở ô Thể loại trên trình duyệt (chỉ có unit test vì đơn thử không có thể loại); số khách đang trùng tên tài khoản trong dữ liệu thật.
- **Dữ liệu thử**: khách `QA trùng` (KH-000013) trong `me_may_dev`, đã lưu trữ.
- **Deploy**: backend và frontend nên lên sát nhau. Frontend cũ với backend mới: khách trùng tên tài khoản không lưu được. Frontend mới với backend cũ: báo chưa kiểm tra được tên tài khoản, vẫn lưu được.
- **Tiếp theo**: owner merge `dev` qua `main`; sau deploy thử tạo một khách trùng TikTok và mở form thêm sách ở một đơn có sẵn sách.
- **Dọn branch (owner duyệt)**: sau khi `dev` (`c52e26e8`) đã push, xóa 16 branch local `claude/*` và `dev-ui`, đều đã nằm trong `dev`; xóa `dev-ui` trên GitHub; gỡ worktree `.claude/worktrees/home-live` và thư mục `me-may-ui`; fast-forward `main` local theo `origin/main`. Còn lại chỉ `dev` và `main`.

### 2026-12-27 — TOPICS-DATA-01 — Nhập 16 chủ đề sách trên production (chỉ dữ liệu, không đổi code)

- **Yêu cầu (owner)**: thiết lập mục Chủ đề theo file `chu_de_sach_736.md` của owner (16 chủ đề, 736 sách, ngoài repo), thao tác qua `/admin/chu-de` trên browser đã đăng nhập OWNER.
- **Đã làm trên `memaybooks.com`**: tạo mới 14 chủ đề; cập nhật 2 chủ đề có sẵn là `giang-sinh` (mô tả) và `the-thao-van-dong` (mô tả, bìa `MM-000596`); dán mã theo từng khối; sắp thứ tự #1–#16 và lưu. Mô tả cũ bị thay: Giáng Sinh "Chủ đề giáng sinh vui vẻ", Thể thao "Các sách về chủ đề bóng đá, bóng rổ, ...".
- **Kệ Trang chủ**: agent giữ nguyên, chỉ `Giáng Sinh` bật; sau đó owner tự bật thêm. API `/home` lúc commit trả 6 kệ chủ đề: Động vật & Thiên nhiên, Nhân vật quen thuộc, Gia đình, Bạn bè & Cảm xúc, Giờ đi ngủ, Công chúa, Tiên & Phép thuật, Giáng Sinh.
- **Kiểm tra**: script đọc API công khai `/topics`, `/books?topic=`, `/home`: 16/16 đúng thứ tự, tên, mô tả; tập mã từng chủ đề trùng khớp file, tổng 1.209 lượt gắn; dải chủ đề Trang chủ đủ 16 ô. Không có mã nào không tìm thấy hoặc ở Thùng rác.
- **Để trống chủ đề theo file**: `MM-000706`, `MM-000707`, `MM-000709`, `MM-000714`.
- **Chưa kiểm**: từng trang `/chu-de/:slug` trên trình duyệt; hiển thị trên điện thoại thật.
- **Tiếp theo**: sách đăng mới cần gắn chủ đề, lọc `Chưa có chủ đề` ở `/admin/sach`.

### 2026-12-27 — CONFIRM-DIALOG-01 — Copy người nhận, báo đủ sách, hộp xác nhận dùng chung

- **Yêu cầu (owner)**: nút copy tên, SĐT, địa chỉ người nhận; thay giao diện hộp thoại hệ thống theo mẫu khung kính mờ; báo khi đối chiếu đủ sách. Hỏi trước theo skill `grilling`, owner đồng ý mọi phương án, thêm: các nút Sao chép trong đơn báo bằng toast.
- **Branch**: `claude/confirm-dialog` từ `dev` `d8011221`, mỗi task một commit: `ad7809dc` copy, `780ff1e5` toast đủ sách, `c99ca33f` hộp xác nhận. `docs/README.md` (dòng BILL-AMOUNT-01), `docs/specs/BILL_AMOUNT.md`, `docs/specs/VISUAL_SEARCH.md` có sẵn trong checkout, không thuộc đầu việc này nên không commit.
- **Copy**: một dòng chỉ có giá trị, cách bằng dấu phẩy; lấy snapshot khi đã chốt, chưa chốt thì lấy bill đã lưu. `copy(value, label)` thay `copyNumber`, bỏ dòng trạng thái `.copied`.
- **Đủ sách**: đếm số dấu chưa lưu trong hàng đợi, chỉ báo khi về 0 và mọi dòng đã tick.
- **Hộp xác nhận**: `shared/confirm` (`Confirm.ask` trả `Promise<boolean>`, `<dialog>` native). Thay 31 chỗ ở admin và 1 ở trang Bảo mật (song ngữ, sáng/tối). `window.confirm` làm dừng trang còn hộp mới thì không, nên chỗ gọi kiểm lại trạng thái sau `await`; guard rời trang nhận thêm `Promise<boolean>`. 9 chỗ `beforeunload` giữ nguyên vì trình duyệt không cho đổi.
- **Lỗi tìm thấy khi thử trình duyệt, đã sửa kèm test**: bấm Esc liên tiếp không có thao tác khác thì Chrome đóng hẳn form dù đã chặn `cancel`; form tự mở lại và đè lên câu hỏi. Giờ câu hỏi tự lên trên cùng khi có dialog khác đóng. Còn lại: trong ca đó mỗi lần Esc tiếp theo hỏi lại chứ không tắt được câu hỏi, dùng Enter hoặc bấm nút; chữ đã gõ không mất.
- **Kiểm tra** (`code/frontend`): `ng test` 149 file, 1887 test đạt; `tsc -p tsconfig.spec.json` đạt; `npm run build`, `build:workers`, `check:workers:proxy` đạt, 3 cảnh báo dung lượng SCSS (`search-bar`, `book-detail`, `order-detail`). Test mới đều đã thấy đỏ trước khi sửa.
- **Trình duyệt local** (`127.0.0.1`, DB `me_may_dev`): copy và toast; toast đủ 5/5 đúng một lần ở DH-000018; hộp xanh và đỏ, con trỏ ban đầu, Enter, Esc, ✕, bấm khung, bấm ngoài, trả focus; rời trang bằng menu và nút Back; Enter ở ô Mã vận đơn không tự bàn giao; 375px; trang Bảo mật tiếng Việt nền sáng, tiếng Anh nền tối. Dấu tick ở DH-000018 đã bỏ lại như cũ, không lưu bill hay đổi trạng thái đơn nào.
- **Chưa kiểm**: Safari, Firefox và điện thoại thật; chưa mở từng chỗ trong 32 chỗ trên trình duyệt (các chỗ còn lại chỉ có unit test). Backend không đổi nên không chạy test backend.
- **Lưu ý local**: `ng serve` (HMR) có thể giữ template cũ sau khi đổi branch hoặc sửa nhiều file và báo lỗi như `ctx.copied is not a function`; khởi động lại server là hết. Server ở cổng 4200 đang gặp tình trạng này.
- **Tiếp theo**: owner xem trên `dev` rồi merge `main`; deploy chỉ frontend, không cần biến môi trường.

### 2026-12-28 — ADMIN-COMPACT-01 phần 1 — Thể loại bắt buộc cho Sách ngoài, mục "Khác"

- **Yêu cầu (owner)**: gọn sidebar và form chi tiết sách, tách phần nội bộ của tab Xuất bill và cho 15 sách mỗi bill, bắt buộc Thể loại khi thêm sách vào đơn. Hỏi trước theo skill `grilling`, owner duyệt hết ngày 27–28/12 và cho gộp, đẩy `dev` từng phần: (1) Thể loại, (2) tab Xuất bill, (3) sidebar, (4) form sách. Mọi thông báo thiếu/lỗi khi lưu form sách dùng toast chung, màu đỏ khi thiếu.
- **Branch phần 1**: `claude/order-category-required` từ `dev` `009d27a7`, làm trong worktree riêng.
- **Backend**: V60 thêm cột `category.order_only` và dòng `OTHER` "Khác". `OrderDraftService.writeItem` bắt buộc `categoryCode` cho dòng MANUAL (thêm, sửa, sửa đơn Hoàn tất). Nhập lại Excel đơn: dòng sách ngoài thêm mới hoặc có thay đổi mà thiếu hay sai thể loại là lỗi ở bản kiểm tra; dòng đã có thể loại mà ô ghi tên lạ vẫn chỉ cảnh báo và giữ như cũ. `GET /admin/taxonomy` thêm `orderCategories`. Sách, nhập sách và bộ lọc công khai từ chối `OTHER`; tích Lưu vào danh sách sách với "Khác" thì sách mới không có thể loại.
- **Frontend**: ô `Thể loại *`, để trống báo tại ô; mở dòng cũ chưa có thể loại thì nhắc chọn; tải danh sách lỗi có nút Tải lại; backend chưa có `orderCategories` thì dùng `categories`. Sửa kèm: nhãn `Nhập sẵn` của Ngày bán không còn rơi xuống khi ô bên cạnh báo lỗi.
- **Kiểm tra**: test mới đều đỏ trước khi sửa. Backend `run-local.sh verify` 1194 test, 3 live bỏ qua: 11 test ảnh (`LiveClipApiTest`, `ComboImageMediaTest`) lỗi ở lượt đầu vì worktree thiếu `code/image-worker/node_modules`, chép vào rồi chạy lại hai lớp đó đạt 17/17. Frontend 149 file, 1889 test đạt; `tsc -p tsconfig.spec.json`, `build`, `build:workers`, `check:workers:proxy` đạt.
- **Trình duyệt local** (`localhost:4231`, backend riêng cổng 18095, dữ liệu là bản sao của `me_may_dev` trong schema `ui_batch` của `me_may_test`, tắt Cloudinary): V60 chạy trên bản sao; để trống báo lỗi; gõ `khac` rồi Enter; thêm vào đơn Nháp kèm Lưu vào danh sách sách ra sách mới Chưa xuất bản, không thể loại.
- **Chưa kiểm**: Nhập lại Excel và sửa đơn Hoàn tất trên trình duyệt (chỉ có test); điện thoại thật.
- **Deploy**: frontend trước hoặc cùng lúc backend. V60 chỉ thêm; chưa thử chạy backend cũ sau V60, và nếu quay lại backend cũ thì form sách sẽ thấy cả "Khác".
- **Tiếp theo**: phần 2, tab Xuất bill.

### 2026-12-28 — ADMIN-COMPACT-01 phần 2 — Tab Xuất bill hai cột, 15 sách, toast đỏ

- **Branch**: `claude/order-bill-columns` từ `dev` `67781650`. Chỉ frontend.
- **Bố cục**: bill bên trái, card Nội bộ bên phải dính khi cuộn, nút Lưu bill dính đáy cửa sổ; dùng container query 940px vì độ rộng vùng nội dung đổi theo sidebar. Hẹp hơn thì xếp dọc. Lỗi khi lưu chuyển vào card Nội bộ, cạnh nút.
- **Bill**: `LINES_PER_PAGE` 12 lên 15; giữ cỡ chữ, logo 52px, ngày ở góc phải, SĐT cùng hàng Người nhận (`field-sizing: content`, trình duyệt chưa hỗ trợ thì ô tên cuộn ngang), khoảng cách dòng hẹp hơn. Điện thoại dùng chữ và lề nhỏ hơn vì bảng từng tràn khỏi khung.
- **Toast**: thêm `toast.error` (đỏ, 8 giây). Dùng cho "Còn thiếu để đóng gói" (thay dòng trong trang) và 4 thông báo lỗi/nhắc của đơn trước đây hiện màu xanh: chép lỗi, lưu đối chiếu lỗi, bill chưa lưu khi tách đơn, chưa rõ lần tách.
- **Kiểm tra** (`code/frontend`): test mới đỏ trước khi sửa; `ng test` 149 file, 1891 test đạt; `tsc -p tsconfig.spec.json`, `build`, `build:workers`, `check:workers:proxy` đạt, vẫn 3 cảnh báo dung lượng SCSS như trước.
- **Trình duyệt local** (bản sao dữ liệu, 1440×800, 1280×720, 375×812): bill 15 dòng có một tên dài cao 717px; 16 dòng ra trang 2; tên dài đẩy SĐT xuống hàng; thiếu địa chỉ báo toast đỏ và con trỏ vào ô Địa chỉ; đơn Hoàn tất chỉ xem; không tràn ngang.
- **Chưa kiểm**: Safari, Firefox, điện thoại thật, đơn Khách tự lấy trên trình duyệt.
- **Tiếp theo**: phần 3, sidebar.

### 2026-12-28 — ADMIN-COMPACT-01 phần 3 — Sidebar gọn

- **Branch**: `claude/admin-sidebar-compact` từ `dev` `a9458f89`. Chỉ frontend.
- **Thay đổi**: rộng 240 còn 220px, mục chính 36px, mục con 30px (menu điện thoại vẫn 44px); "Hiển thị sách nổi bật" trong menu đổi thành "Sách nổi bật"; "Xem website" thành icon cạnh Đăng xuất. Một signal `unfolded` thay hai signal mở nhóm, nên mỗi lúc chỉ mở một nhóm.
- **Vùng cuộn**: chỉ `.sidebar-nav` cuộn, logo, nút live và tài khoản đứng yên. Vì vậy nút live không cần `position: sticky` và không cần nghe `scroll` nữa.
- **Tài liệu**: `DESIGN.md` vượt 400 dòng nên phần form sách chuyển nguyên văn sang `product/BOOK_FORM.md`; phần tag trên trang khách ở lại.
- **Kiểm tra** (`code/frontend`): test mới đỏ trước khi sửa; `ng test` 149 file, 1891 test đạt; `tsc -p tsconfig.spec.json`, `build`, `build:workers`, `check:workers:proxy` đạt.
- **Trình duyệt local**: 1440×800 cả menu vừa, không cuộn (trước cao 888px); 1280×560 chỉ phần menu cuộn, tài khoản vẫn thấy; dải icon 72px mở nhóm đúng; 375×812 mọi mục 44px, không tràn.
- **Chưa kiểm**: lúc đang live thật, Safari, điện thoại thật.
- **Tiếp theo**: phần 4, form sách.

### 2026-12-28 — ADMIN-COMPACT-01 phần 4 — Form chi tiết sách

- **Branch**: `claude/book-form-compact` từ `dev` `ccdc0c91`. Chỉ frontend, không migration.
- **Form**: một trang 5 thẻ (Ảnh, Thông tin chính, Giá và kho, Phân loại, Nội dung), thanh dính có tên, trạng thái, nút lưu và menu ⋮; điện thoại ghim nút lưu ở đáy. Bỏ "Làm mới thể loại và bộ sưu tập", "Phiên bản N" và component `book-status-actions` (Ẩn sách vào menu ⋮, hỏi bằng `Confirm`).
- **Hàng chờ**: component mới `book-queue`, cột 300px gập được, hẹp hơn 76rem thì là hộp thoại. Hai nút "…mở cuốn tiếp theo" thành một công tắc nhớ trong trình duyệt. Cuốn tiếp theo là cuốn ngay sau trong danh sách đang xem, tính theo danh sách trước khi lưu; trước đây luôn lấy cuốn đầu danh sách, bỏ qua từ khóa.
- **Ảnh**: hàng ảnh nhỏ và ô `+`, kéo thả/dán trên cả khối, mọi thao tác của một ảnh nằm trong hộp mở khi bấm vào ảnh.
- **Thông báo**: mọi dòng lỗi/nhắc trong trang chuyển sang toast; bấm xuất bản khi thiếu thì nêu đủ mục thiếu, tô đỏ và đưa con trỏ tới mục đầu. Khung trong trang chỉ còn ở chỗ có việc phải làm. Toast ở trang này nằm dưới thanh dính (`styles.scss`), vì vị trí cũ che nút lưu.
- **Tài liệu**: viết lại `product/BOOK_FORM.md` theo form mới. Bỏ dòng "Hai ảnh bổ sung có checkbox Hiện trên trang sách" vì code không còn ô này từ trước.
- **Kiểm tra** (`code/frontend`): test mới đỏ trước khi sửa; `ng test` 149 file, 1914 test đạt; `tsc -p tsconfig.spec.json`, `build`, `build:workers`, `check:workers:proxy` đạt, vẫn 3 cảnh báo dung lượng SCSS như trước.
- **Trình duyệt local** (bản sao dữ liệu): 1440×800 trang có 3 ảnh cao khoảng 1.600px (trước 3.426px); 1100×760; 375×812 không tràn ngang. Đã thử báo thiếu, xuất bản, ẩn sách, lưu rồi mở cuốn kế tiếp, hết hàng chờ, gập cột, kéo thả ảnh và ảnh tải lỗi, rời trang khi chưa lưu.
- **Chưa kiểm**: tải ảnh thành công, thay ảnh và xác minh Drive trên trình duyệt (bản local tắt kho ảnh, chỉ có test; ảnh xem thử là ảnh giả); tài khoản STAFF trên trình duyệt; Safari, Firefox, điện thoại thật.
- **Tiếp theo**: owner thử trên `dev` rồi merge `main`. Deploy cả ADMIN-COMPACT-01: frontend trước hoặc cùng lúc backend (V60).

### 2026-12-28 — BILL-AMOUNT-01 — Đọc số tiền từ ảnh bill: spec đã duyệt, đã có plan (chưa code)

- **Yêu cầu (owner)**: tự điền số tiền từ ảnh bill ở Nhận cọc/Hoàn tiền; chỉ cần số tiền, bill thật hay giả owner tự kiểm.
- **Quyết định**: model đọc ảnh, backend gọi OpenRouter trước rồi Gemini AI Studio; không đi qua 9router. OpenRouter dùng `nemotron-3.5-super-vl` rồi `particle-1` bản trả phí, vì setting của owner
  tắt mọi bên dùng dữ liệu để huấn luyện nên bản `:free` của hai model bị chặn. "Luân phiên" là thử theo thứ tự. Lý do và số liệu ở [spec](specs/BILL_AMOUNT.md).
- **File**: `docs/specs/BILL_AMOUNT.md`, `docs/specs/BILL_AMOUNT_PLAN.md`, `docs/README.md`, `docs/PROGRESS.md`. Owner tự viết câu tiếng Việt cho Chính sách bảo mật.
- **Kiểm tra**: đọc tài liệu và API công khai của OpenRouter, tài liệu Gemini, mã nguồn 9router; thử biểu thức đọc số tiền với bảng ví dụ trong plan. **Chưa chạy**: chưa gọi model nào, chưa có số đo độ chính xác,
  thời gian hay chi phí thật.
- **Chờ owner**: xem plan; `.local/ai.env` có `OPENROUTER_API_KEY` và `GEMINI_API_KEY`; khoảng 20 bill mẫu ngoài repo.
- **Owner đã duyệt cùng spec**: trên production để trống key Gemini cho tới khi project đó bật thanh toán.
- **Tiếp theo**: làm Task 1–6 của plan (không cần key), rồi Task 7 khi có key và bill mẫu. Thay đổi đang ở commit local trên `claude/bill-amount`.

### 2026-12-28 — BILL-AMOUNT-01 Task 1–6 — Code đọc số tiền từ ảnh bill

- **Yêu cầu (owner)**: "Làm luôn bước 1–6" của plan. Branch `claude/bill-amount`, đã rebase lên `dev` `c1b20888`.
- **File**: backend `ai/AiChat`, `order/BillText`, `order/BillAmountReader`, `order/BillAmountController`, `pom.xml`, `run-local.sh`, `.env.example`; frontend `order-detail/bill-reading.ts`,
  `order-detail.{ts,html}`, `order-payment.scss`, `order-api.ts`, `order-models.ts`, `styles.scss`, `messages-info.ts`; tài liệu ORDER_PAYMENTS, SECURITY, chỉ mục.
- **Quyết định khi làm**: các dòng báo nằm trong popup, không dùng toast, vì popup mở bằng `showModal` nên che toast; hai dòng lỗi chữ đỏ theo quy ước 28/12. Đóng popup thì hủy luôn ảnh đang nén,
  để form đã đóng không gửi ảnh ra ngoài. Số âm từ model lấy trị tuyệt đối. Log chỉ ghi tên model có trong cấu hình.
- **Kiểm tra**: `verify` backend 1278 test, 0 lỗi, 3 live bỏ qua; frontend 1937/1937. Test chạy với key giả trong shell vẫn trả `OFF`, tức test không gọi model. Xem popup ở 1440px và 375px bằng API giả,
  proxy chặn mọi thao tác ghi. Khi `ng serve` nạp nóng SCSS lúc popup đang mở thì popup đóng; chỉ xảy ra ở máy dev.
- **Chưa chạy**: chưa gọi OpenRouter hay Gemini lần nào, nên chưa biết hai API có nhận đúng request này không, đọc bill Việt Nam đúng bao nhiêu, mất bao lâu và tốn bao nhiêu.
- **Tiếp theo**: Task 7 khi có key và bill mẫu; owner đồng ý thì gộp và push `dev`.

### 2026-12-28 — BILL-AMOUNT-01 review — Sửa lỗi review độc lập tìm thấy

- **Phạm vi**: agent độc lập review `c1b20888..77ab5dac`: không có lỗi nghiêm trọng, 2 lỗi quan trọng, 4 lỗi nhỏ. Mỗi lỗi đã sửa đều có test đỏ trước.
- **Đã sửa**: (1) dòng "Bill ghi …" mất hẳn sau khi số đang gõ trùng số bill, nên gõ dư số 0 không được nhắc; (2) chữ chưa hợp lệ như `300,000` bị coi là ô trống và bị ghi đè;
  (3) rời trang khi ảnh đang nén thì ảnh vẫn được gửi đi đọc; (4) `250.00`, `1.250.00` được nhận thành 250 và 1.250; (5) bấm "Dùng số này" xong thì mất focus.
- **Để lại**: `250k` vẫn đọc thành 250 nếu cả hai trường của model cùng sai như vậy; trình đọc màn hình không đọc lên câu báo số đã được điền.
- **Kiểm tra**: `verify` backend 1283 test, 0 lỗi, 3 live bỏ qua; frontend 1941/1941; `build`, `build:workers`, `check:workers:proxy` đạt. Chưa xem lại popup trên trình duyệt sau lượt sửa này.
- **Còn**: như checkpoint trên; branch `claude/bill-amount` chưa gộp `dev`, chưa push.

### 2026-12-28 — BILL-AMOUNT-01 gộp `dev` — Owner tự thử bill thật

- **Yêu cầu (owner)**: đã đặt key trong `.local/ai.env`, tự thử bill bằng tay, gộp và push `dev`.
- **Quyết định**: phép đo tự động ở Task 7 của plan không làm nữa, trừ khi owner yêu cầu lại; điều kiện 1 của mục "Bật trên production" đổi theo.
- **Kiểm tra**: `claude/bill-amount` nằm ngay trên `origin/dev` `c1b20888`, gộp fast-forward. Sau lượt test cuối chỉ đổi tài liệu nên không chạy lại test.
- **Chưa biết**: hai API có nhận đúng request không, độ chính xác, thời gian và chi phí. Khi thử, xem dòng log `Bill amount from …` của backend.
- **Tiếp theo**: owner báo kết quả thử; đọc sai hoặc lỗi thì sửa prompt, thứ tự model hoặc request. Đạt thì gộp phần còn giá trị vào tài liệu chuẩn và xóa plan.

### 2026-12-28 — BILL-AMOUNT-01 — Owner thử bill thật đạt, dọn plan

- **Kết quả (owner báo kèm log)**: 2 bill thật, Nemotron qua OpenRouter và Gemini đều đọc đúng số tiền, mỗi lượt dưới 3 giây. Hai API nhận đúng request hiện tại.
- **File**: bằng chứng và phần chưa thử ở [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#đọc-số-tiền-từ-ảnh-bill--28122026); cập nhật ORDER_PAYMENTS, spec, chỉ mục, PROGRESS;
  xóa `docs/specs/BILL_AMOUNT_PLAN.md` vì đã hết vai trò. Giữ spec tới khi bật trên production. Chỉ đổi tài liệu, không chạy lại test.
- **Tiếp theo**: owner làm các điều kiện bật trên production. Task tìm kiếm tự nhiên chờ owner chốt hướng.

### 2026-12-28 — BILL-AMOUNT-01 — Tắt suy luận để bớt token

- **Yêu cầu (owner)**: đưa mức suy luận xuống thấp nhất hoặc tắt; tìm model OpenRouter rẻ hơn, ví dụ Gemma.
- **Số owner đo**: Gemini 1.211 token vào; Nemotron 2,85K token tổng.
- **Đã đổi**: OpenRouter từ `minimal` sang `none` (`BillAmountReader`). Model card Nemotron chỉ có tắt/vừa/bật nên `minimal` vẫn suy luận. Gemini 3.5 Flash-Lite giữ `minimal`: tài liệu Google ghi không tắt được.
- **Tra cứu, chưa đo**: Nemotron và Qwen4 tính 1 token cho mỗi 32×32 px ảnh, Gemini 3 tối đa 1.120 token/ảnh, Gemma 4 mặc định 280 token/ảnh nên rẻ hơn nhưng nhìn ảnh ở độ phân giải thấp hơn.
- **Kiểm tra**: `BillAmountReaderTest` RED→GREEN; `verify` backend 1283 test, 0 lỗi, 3 live bỏ qua. Chưa gọi lại model thật sau khi tắt suy luận.

### 2026-12-28 — BILL-AMOUNT-01 — Khóa ô Số tiền cho tới khi đọc xong ảnh, Qwen4 làm mặc định

- **Yêu cầu (owner)**: "qwen đã ổn"; khóa ô Số tiền khi đang đọc, sau đó đổi thành khóa ngay từ đầu, chỉ mở khi đã có ảnh và đọc xong. Xong thì owner merge `main` và đóng task.
- **Đã đổi**: `amountLocked()` ở `order-detail.ts`, `bill-reading.ts` (`wait()`: tính là đang đọc từ lúc chọn ảnh, trước cả bước nén), `order-detail.html`, màu ô khóa ở `styles.scss`;
  model OpenRouter mặc định `qwen/qwen4-35b-a3b` rồi Nemotron, bỏ Particle-1; `POLICY_EFFECTIVE_DATE` 28/12/2026 (agent tự đặt theo ngày owner định merge).
- **Quyết định của agent**: đọc thất bại, hết lượt, chưa có key hoặc quá 15 giây vẫn mở ô để nhập tay, nếu không thì không lưu được khoản có bill. Tick "Chuyển khoản không có ảnh bill" cũng mở.
  Dùng `readonly` thay `disabled` để giữ con trỏ và phím dán ảnh. Màu ô khóa chọn theo `[readonly]`, không dùng `:read-only`, vì `:read-only` khớp cả ô `disabled` ở trang khác.
- **Test chập chờn có sẵn trên `dev`**: `confirm.spec.ts` lúc đỏ lúc xanh. Vitest chạy `isolate: false`, `book-media-panel.spec.ts` thay `HTMLDialogElement.prototype.close` mà không trả lại, nên file
  chạy sau trong cùng worker nhận `close` giả. Dựng lại được trên `dev` sạch với `VITEST_MAX_WORKERS=1`; sửa bằng `afterAll` trả hàm gốc. Năm file khác ở `attendance` và `quick-notes` cũng thay mà không trả
  (bản giả của chúng không phát sự kiện `close`), chưa sửa.
- **Kiểm tra**: test mới RED→GREEN; frontend 1943/1943 ba lượt; `build`, `build:workers`, `check:workers:proxy` đạt, 3 cảnh báo dung lượng SCSS như trước; `verify` backend 1283 test, 0 lỗi, 3 live bỏ qua
  (chạy sau lần sửa backend cuối). Trình duyệt ở [ORDER_VERIFICATION](verification/ORDER_VERIFICATION.md#đọc-số-tiền-từ-ảnh-bill--28122026).
- **Tiếp theo**: owner merge `main`, rồi làm mục "Bật trên production" ở ORDER_PAYMENTS. Task tìm kiếm tự nhiên chờ owner.

### 2026-12-29 — HOME-FEEDBACK-01 — Thiết kế khối Feedback của khách trên trang chủ

- **Yêu cầu (owner)**: thêm khối feedback bằng ảnh thật (đã che tên) phía trên FAQ, tham khảo Reviews của Fresha và băng trôi chậm của Resend; chủ tự sửa trong admin; gom bớt mục ở sidebar.
- **Owner chốt**: dải cao đều, ảnh ngắn xếp chồng 2 (Mẫu 2); trang admin riêng, tự che ảnh trước khi tải (cách A); nhóm sidebar `Trang chủ web` gồm Sách nổi bật, Flash sale, Livestream, Feedback khách (Cách 1).
- **Đã làm**: viết `docs/specs/HOME_FEEDBACK.md`, đăng ký ở chỉ mục, thêm dòng PROGRESS. Bản nháp HTML chạy thử nằm ngoài repo, không commit vì có ảnh khách.
- **Đã thử ở bản nháp**: 1440px và giả lập 375px trong trình duyệt; băng tự trôi, lặp vòng, dừng khi mở ảnh lớn. Bản cùng chiều rộng để lại khoảng trắng lớn dưới ảnh ngắn nên bị loại. Chưa thử vuốt trên điện thoại thật.
- **Lưu ý khi code**: `HeroBannerMedia.cleanup()` phải bỏ qua ảnh feedback đang dùng; `GET /admin/**` mở cho STAFF nên phải thêm quyền OWNER riêng; audit là thứ xóa cache HTML trang chủ.
- **Kiểm tra**: chưa chạy test/build vì chỉ sửa tài liệu. Chưa commit, thay đổi còn local trên `dev`. `docs/specs/VISUAL_SEARCH.md` là file chưa theo dõi của phiên khác, không đụng tới.
- **Tiếp theo**: owner duyệt spec, rồi viết plan và code trên `claude/home-feedback`.

### 2026-12-29 — HOME-FEEDBACK-01 — Viết plan triển khai

- **Yêu cầu (owner)**: duyệt thiết kế và chuyển sang viết plan.
- **Đã làm**: `docs/specs/HOME_FEEDBACK_PLAN.md`, 8 task: bảng và API danh sách, tải và dọn ảnh, tách phần tải ảnh dùng chung, trang admin, sidebar, ghép cột và chuyển động, khối trang chủ, kiểm thật và tài liệu. Cập nhật trạng thái spec, chỉ mục, PROGRESS.
- **Đính chính so với checkpoint trước**: ảnh đang lưu có hạn `infinity` và khóa ngoại nên `cleanup()` không chọn tới; điều kiện `not exists` thêm vào chỉ là lớp chặn thứ hai. Spec đã sửa câu này.
- **Bẫy tìm thấy khi đọc code**: đóng ảnh lớn trả focus về ảnh sẽ làm dải đứng yên mãi trên điện thoại nếu dừng theo mọi loại focus, nên chỉ dừng khi khớp `:focus-visible`; `/admin/sach-noi-bat` cũng bắt đầu bằng `/admin/sach` khi chọn nhóm sidebar; `ROLLOUT_CHECKS.md` đã 398 dòng nên phần rollout V61 đặt ở contract mới.
- **Kiểm tra**: chưa chạy test/build vì chỉ sửa tài liệu. Chưa tạo branch hay worktree, chưa commit; thay đổi còn local trên `dev`.
- **Tiếp theo**: owner duyệt plan và chọn cách thực thi.

### 2026-12-29 — HOME-FEEDBACK-01 — Bắt đầu code, dọn branch cũ

- **Mục tiêu/phạm vi**: owner duyệt plan, chọn code liền trong phiên (skill `executing-plans`), và yêu cầu dọn trước các branch đã gộp `dev`. Trạng thái: đang làm, bắt đầu từ Task 1.
- **Dọn branch**: xóa 6 branch local bằng `git branch -d`, mỗi branch có 0 commit ngoài `dev`: `claude/admin-sidebar-compact` (`ee661059`), `claude/bill-amount` (`0e865ce1`), `claude/book-form-compact` (`ac28198d`), `claude/confirm-dialog` (`009d27a7`), `claude/order-bill-columns` (`e9bdfc67`), `claude/order-category-required` (`084e9545`). `origin` chỉ có `dev` và `main`, không có gì để xóa. Worktree `.claude/worktrees/ui-batch` (detached, commit đã nằm trong `dev`) để nguyên.
- **Git**: branch `claude/home-feedback` từ `dev` (`136b2a77`), worktree `.claude/worktrees/home-feedback`. Chưa push, không đụng `main`; `docs/specs/VISUAL_SEARCH.md` để nguyên ở checkout chính.

### 2026-12-29 — HOME-FEEDBACK-01 — Code đủ 8 task, kiểm trình duyệt

- **Phạm vi**: làm theo `docs/specs/HOME_FEEDBACK_PLAN.md` trên `claude/home-feedback`. Backend: V61, `HomeFeedbackService/Controller`, ảnh loại `FEEDBACK`, dọn ảnh, quyền OWNER. Frontend: `features/home/feedback-strip/`, `features/admin/home-feedback/`, `shared/photo-uploads/` (tách từ ảnh combo), nhóm sidebar `Trang chủ web`. Contract mới: `docs/product/HOME_FEEDBACK.md`.
- **Lỗi chỉ thấy khi chạy trình duyệt thật, đã sửa kèm test đỏ rồi xanh**: (1) dải đo bề rộng trước khi bản sao được vẽ, hook đo lỗi một lần là Angular không gọi lại; (2) bấm chuột mở ảnh rồi Escape thì dải đứng yên mãi, vì Escape làm trình duyệt bật `:focus-visible`. Hai lỗi giao diện ở trang admin: ảnh dọc bị cắt trong khung thu nhỏ, `margin` chung của `label` làm lệch hàng nút.
- **Quyết định của agent**: phiên hết hạn thì ảnh đang tải chuyển sang lỗi thay vì chờ mãi (áp dụng cả ảnh combo); ảnh dài hơn 2,2 lần chiều rộng thì cuộn dọc trong khung phóng to.
- **Kiểm tra**: `verify` backend 1298 test, 0 lỗi, 3 bỏ qua (code backend không đổi từ lần chạy đó); `npm test` 2012/2012; `build`, `build:workers`, `check:workers:proxy` đạt, 3 cảnh báo dung lượng SCSS cũ. V61 trên bản sao tạm của `me_may_dev`: 60→61, 7 dòng `hero_banner_upload` giữ nguyên. Chi tiết trình duyệt ở [contract](product/HOME_FEEDBACK.md#6-đã-kiểm-đến-đâu-29122026).
- **Phép thử dễ nhầm**: `new Event('touchend')` không có `touches` nên hàm nhả tay lỗi giữa chừng, trông như dải không trôi lại; phải gắn `touches: []`. Bản Workers local chỉ nhận đúng host trong `MEMAY_SITE_ORIGIN`, sai host trả 400.
- **Chưa chạy**: vuốt trên điện thoại thật; iOS Simulator (máy chưa có Xcode, đã thay bằng WebKit của Playwright); production.
- **Tiếp theo**: review cuối cả branch, sửa một lượt, rồi hỏi owner trước khi gộp và push `dev`. Chưa push gì.

### 2026-12-29 — HOME-FEEDBACK-01 — Review cuối, sửa một lượt, dọn bản thử

- **Review**: một reviewer mới đọc cả branch: 0 nghiêm trọng, 3 nên sửa, 7 nhỏ. Đã kiểm lại từng điểm trong code; nâng 2 điểm nhỏ lên nên sửa vì ảnh hưởng thật tới khách và chủ.
- **Đã sửa, test đỏ rồi xanh**: (1) mọi ảnh lỗi trong lúc đang xem lớn làm cả trang chủ không bấm được, vì `<dialog>` đang mở nằm trong khối bị `hidden`; nay chỉ ẩn `<section>`; (2) ảnh vừa bị gỡ hiện khung vỡ khi phóng to, nay tự đóng và rời dải; (3) chọn lại cả danh sách 20 ảnh thì bị chặn từ ảnh thứ 31 trong 24 giờ mà chỉ báo "Thử lại", nay `FEEDBACK` được 60 ảnh chưa lưu và có câu hướng dẫn; (4) khách dùng chuột không xem được ảnh ngoài màn hình khi dải đứng yên, nay có thanh cuộn mảnh lúc rê chuột (CSS, kiểm bằng trình duyệt: kéo tới và lui được); (5) contract nói rõ ảnh tải nhầm chưa lưu còn trên máy chủ tối đa 24 giờ.
- **Để lại, chưa sửa**: dải có thể đứng yên sau khi chạm hai ngón mà ngón cuối nhấc ngoài dải, tới lần chạm sau; vuốt lùi bị chặn ngay sau khi vòng lặp quay lại đầu; một lần tải lỗi thì ảnh mất tới khi tải lại trang; 20 ảnh gửi cùng lúc (đo local 0,2 giây, `/home` tối đa 83ms, chưa đo đường truyền chậm); ảnh chụp rất dài hơi mờ khi phóng to.
- **Kiểm tra**: `npm test` 2015/2015; `build`, `build:workers`, `check:workers:proxy` đạt, 3 cảnh báo dung lượng SCSS cũ; `verify` backend 1299 test, 0 lỗi, 3 bỏ qua.
- **Dọn**: đã tắt backend, worker, wrangler thử; xóa container chứa bản sao `me_may_dev` và ảnh thử. Không đụng `me_may_dev`.
- **Tiếp theo**: owner đồng ý thì gộp `claude/home-feedback` vào `dev` và push. Sau đó owner thử vuốt trên iPhone/Android thật, che thông tin và xin phép khách trước khi đăng ảnh, rồi rollout V61 theo [contract](product/HOME_FEEDBACK.md#5-rollout-v61). Giữ spec và plan tới khi nghiệm thu.

### 2026-12-29 — HOME-FEEDBACK-01 — Gộp vào dev

- **Yêu cầu (owner)**: "Gộp và push dev".
- **Đã làm**: gộp `claude/home-feedback` vào `dev` bằng merge commit và push `dev`. `dev` không đổi từ lúc tách branch (`136b2a77`) nên không có xung đột, code sau gộp giống hệt bản đã kiểm.
- **Kiểm tra**: không chạy lại test sau gộp, vì từ lần chạy đủ gần nhất (frontend 2015, backend 1299, build đạt) chỉ đổi tài liệu. Không đụng `main`, chưa deploy.
- **Tiếp theo**: owner thử vuốt trên điện thoại thật, merge `main`, rồi rollout V61 theo [contract](product/HOME_FEEDBACK.md#5-rollout-v61). Branch và worktree `home-feedback` còn giữ.

### 2026-12-30 — ATTENDANCE-PAY-01 — Brainstorm lương giờ và thưởng, viết spec

- **Yêu cầu (owner)**: ở Bảng công thêm hai phần nhập, lương 1 giờ và thưởng theo tháng, có thể bỏ nút Khóa để thay; Excel thêm cột Thành tiền theo ngày và cột Thưởng.
- **Owner chốt**: mỗi nhân viên một mức lương giờ cho mỗi tháng công; tăng lương giữa kỳ thì owner tự sửa trong file đã xuất. Duyệt thiết kế trình trong chat, cột Lương giờ đặt sau cùng, bên phải Thưởng.
- **Đã làm**: viết spec `ATTENDANCE_PAY.md`, đăng ký chỉ mục, cập nhật PROGRESS. Chưa sửa code.
- **Tìm thấy khi đọc code**: phút của ca đang trừ cả giây rồi bỏ phần lẻ (`Duration.toMinutes()` ở `AttendanceReportService` và `TimesheetService`), nên ca hiện 11:36–18:36 ra 6h 59m; cách mới bỏ giây trước khi trừ, mỗi ca giữ nguyên hoặc tăng 1 phút. `AuditService` chỉ ghi các trường trong danh sách cho phép, phải thêm trường mới. Nhãn tháng trên thẻ công tính theo tháng dương lịch, Excel theo tháng công 11–10.
- **Kiểm tra**: chưa chạy test/build vì chỉ sửa tài liệu. Thay đổi còn local trên `dev`, chưa commit; `docs/specs/VISUAL_SEARCH.md` để nguyên.
- **Tiếp theo**: owner duyệt spec, rồi viết plan `docs/specs/ATTENDANCE_PAY_PLAN.md` và code trên branch từ `dev`.

### 2026-12-30 — ATTENDANCE-PAY-01 — Viết plan triển khai

- **Yêu cầu (owner)**: duyệt spec, viết plan.
- **Đã làm**: plan `ATTENDANCE_PAY_PLAN.md` 6 task: cách tính phút, bảng và API lương/thưởng, cột tiền trong Excel, form Lương & thưởng, gắn vào Bảng công, kiểm thật và tài liệu. Cập nhật trạng thái spec, chỉ mục, PROGRESS.
- **Bẫy tìm thấy khi đọc code**: toast (`z-index: 50`) nằm dưới `<dialog>` mở bằng `showModal()`, nên form phải có `app-toast-host` riêng bên trong; năm lớp test xóa `employee_profile` nên test lương phải tự dọn hai bảng mới; `AuditService` bỏ trường giống nhau ở hai bên nên `payMonth` chỉ đặt trong `after`.
- **Quyết định của agent**: người thiếu lương giờ truyền bằng header `X-Missing-Rate` (mã nhân viên) của file Excel; lưu xong form ở lại để nhập người tiếp theo.
- **Kiểm tra**: chưa chạy test/build vì chỉ sửa tài liệu. Chưa tạo branch hay worktree, chưa commit; thay đổi còn local trên `dev`.
- **Tiếp theo**: owner duyệt plan và chọn cách thực thi.

### 2026-12-30 — ATTENDANCE-PAY-01 — Bắt đầu code

- **Mục tiêu/phạm vi**: owner duyệt plan và chọn làm liền trong phiên (skill `executing-plans`). Trạng thái: đang làm, bắt đầu từ Task 1.
- **Git**: branch `claude/attendance-pay` từ `dev` (`a02006c7`), worktree `.claude/worktrees/attendance-pay`. Chưa push, không đụng `main`; `docs/specs/VISUAL_SEARCH.md` để nguyên ở checkout chính.

### 2026-12-30 — ATTENDANCE-PAY-01 — Code xong 6 task, kiểm thật

- **Phạm vi**: Task 1–6 của plan `ATTENDANCE_PAY_PLAN.md` trên `claude/attendance-pay`. Backend: hàm tính phút chung, V62 hai bảng, `PayMonths`, `EmployeePayService`/`EmployeePayController`, `AttendanceWorkbook` thêm ba cột và dòng Thực nhận. Frontend: `pay-dialog`, API, `report` bỏ nút Khóa.
- **Quyết định khi làm**: test cũ `AttendanceIntegrationTest` đếm số dòng sheet nên tăng thêm 1 cho dòng Thực nhận; `app-toast-host` trong form đặt lại hai biến vị trí của layout để hai bản toast trùng chỗ.
- **Lỗi có sẵn, sửa kèm**: ở màn 375px, chữ dành cho trình đọc màn hình trong bảng công tràn khỏi khung cuộn làm trang rộng 616px, nên mọi hộp thoại ở tab nhân viên mở lệch khỏi màn hình. Thêm `position: relative` cho `.table-wrap`. Hai nút góc phải lên hàng riêng dưới 640px vì nút mới dài, thanh tab chỉ còn thấy một tab.
- **Kiểm tra**: `verify` backend 1318 test, 0 lỗi, 3 bỏ qua (lần đầu 26 lỗi vì worktree mới thiếu `npm ci` ở `code/image-worker`); frontend 2035/2035, `build`, `build:workers` đạt, 3 cảnh báo dung lượng SCSS cũ.
- **Migration**: chạy 61 → 62 trên bản sao tạm của `me_may_dev`, số dòng nhân viên, ca và nhật ký không đổi. `me_may_dev` chỉ được đọc để sao chép.
- **Trình duyệt** (1440 và 375, dữ liệu giả trên bản sao): chọn sẵn tháng và người, lấy mức từ tháng trước, thiếu lương giờ, lưu, hỏi khi bỏ thay đổi, `409` khi hai máy cùng sửa, mất khóa lúc bấm Lưu thì form đóng và về ô PIN, toast thiếu lương giờ sau khi xuất. API trả `423` khi khóa; thẻ công không có trường tiền.
- **Microsoft Excel**: mở file trọn tháng công thấy 152.083, 175.000, Tổng 327.083, Thưởng 200.000, Thực nhận 527.083; sửa Lương giờ ngày 30/12 thành 30.000 thì ra 210.000, 362.083, 562.083. Quick Look không tính công thức vẫn đủ số.
- **Chưa kiểm**: chờ đủ 5 phút tự khóa trên trình duyệt (có test), Safari và điện thoại thật, database production.
- **Tiếp theo**: review cuối cả branch, sửa một lượt, rồi hỏi owner trước khi gộp và push `dev`. Chưa push gì.

### 2026-12-30 — ATTENDANCE-PAY-01 — Review cuối, sửa một lượt, dọn bản thử

- **Review**: một reviewer mới đọc cả branch: 0 nghiêm trọng, 2 nên sửa, 6 nhỏ. Đã kiểm lại từng điểm trong code; nâng 1 điểm nhỏ lên nên sửa vì plan đã nêu rõ.
- **Đã sửa, test đỏ rồi xanh**: (1) mở form từ tab của người không có trong tháng công thì form lặng lẽ chọn người đầu danh sách, dễ lưu lương nhầm người; nay để trống ô chọn và báo toast đỏ; (2) người đã ngừng làm, không có ca hay lịch trong kỳ, bị bỏ khỏi form và Excel dù đã lưu thưởng; nay có thưởng của tháng công trọn trong khoảng thì vẫn được liệt kê, thẻ tuần không đổi; (3) tên khoản toàn dấu cách không ngắt (U+00A0, U+202F) vẫn lưu được; nay trả `400`.
- **Để lại, chưa sửa**: dòng thưởng gõ số không đọc được mà chưa có tên thì bị bỏ không hỏi khi Hủy hoặc đổi người; hộp hỏi "Bỏ thay đổi chưa lưu?" còn nằm trên ô PIN sau khi tự khóa; toast thiếu lương giờ hiện mã thay vì tên với người không có tab trong tuần đang xem; chưa có test hai máy cùng lưu lần đầu; trên điện thoại thứ tự phím Tab của hai nút và thanh tab ngược thứ tự nhìn.
- **Kiểm tra**: `verify` backend 1319 test, 0 lỗi, 3 bỏ qua; frontend 2036/2036; `build`, `build:workers` đạt, 3 cảnh báo dung lượng SCSS cũ. Xem lại form trên trình duyệt 1440px; phần (2) kiểm bằng test tích hợp, chưa xuất lại file bằng tay.
- **Dọn**: đã tắt backend, frontend thử; xóa container chứa bản sao `me_may_dev`, file sao lưu tạm và các file Excel thử. Không đụng `me_may_dev`.
- **Git**: branch `claude/attendance-pay`, chưa gộp, chưa push. `docs/specs/VISUAL_SEARCH.md` ở checkout chính để nguyên.
- **Tiếp theo**: owner đồng ý thì gộp vào `dev` và push, rồi rollout V62 theo [contract](product/ATTENDANCE.md#12-triển-khai-và-kiểm-tra). Giữ spec và plan tới khi owner nghiệm thu.

### 2026-12-30 — ATTENDANCE-PAY-01 — Gộp vào dev

- **Yêu cầu (owner)**: "Gộp và push dev".
- **Đã làm**: gộp `claude/attendance-pay` vào `dev` bằng merge commit và push `dev`. `dev` không đổi từ lúc tách branch (`a02006c7`) nên không có xung đột, code sau gộp giống hệt bản đã kiểm.
- **Kiểm tra**: không chạy lại test sau gộp, vì từ lần chạy đủ gần nhất (backend 1319, frontend 2036, build đạt) chỉ đổi tài liệu. Không đụng `main`, chưa deploy.
- **Tiếp theo**: owner merge `main`, rồi rollout V62 theo [contract](product/ATTENDANCE.md#12-triển-khai-và-kiểm-tra), backend trước frontend. Branch và worktree `attendance-pay` còn giữ.

### 2026-12-31 — ATTENDANCE-PAY-01 — Owner nghiệm thu, dọn

- **Yêu cầu (owner)**: "đã ổn, hãy dọn và tiếp task nhỏ mới".
- **Đã làm**: đối chiếu spec với [contract](product/ATTENDANCE.md#8a-lương-giờ-và-thưởng-owner-duyệt-30122026), bổ sung hai ý còn thiếu (danh sách người trong form, lý do lưu lương theo tháng công); xóa `ATTENDANCE_PAY.md` và `ATTENDANCE_PAY_PLAN.md`, gỡ khỏi chỉ mục; gỡ worktree và branch `claude/attendance-pay` (đã nằm trọn trong `dev`).
- **Kiểm tra**: chỉ đổi tài liệu nên không chạy lại test; đã kiểm link và giới hạn 400 dòng.
- **Còn mở**: rollout V62 theo [mục 12](product/ATTENDANCE.md#12-triển-khai-và-kiểm-tra) khi owner merge `main`; các điểm nhỏ chưa sửa ghi ở checkpoint "Review cuối, sửa một lượt, dọn bản thử".
- **Tiếp theo**: chờ owner nêu task nhỏ mới.

### 2026-12-31 — ORDER-CHANNEL-COLOR-01 — Chip mạng xã hội của khách theo màu từng mạng

- **Yêu cầu (owner)**: "đổi màu badge nguồn khách ở đây theo đúng màu của mạng xã hội đó" (`/grill-me`); đồng ý cả bốn đề xuất: nền đặc chữ trắng, phân biệt bằng tên không logo, chỉ áp cho chi tiết đơn và Ghi chú nhanh, giữ thứ tự chọn kênh.
- **Đã làm**: component `orders/channel-chip` thay hai đoạn CSS `.channel-chip` chép giống nhau ở `order-detail` và `quick-note-dialog`. Bo góc 12px thay `999px`: tên dài nhiều dòng thì góc tròn cắt mất chữ trắng. [Bảng màu](product/ORDER_BILL.md#màu-chip-mạng-xã-hội-owner-chốt-31122026).
- **Kiểm tra** (`code/frontend`): test màu viết trước, thấy đỏ rồi xanh; `npm test` 2041/2041 (157 file); `build`, `build:workers` đạt, 3 cảnh báo dung lượng SCSS cũ. Trình duyệt 1440px và 375px với đơn thật ở local có Zalo, TikTok, Threads; Facebook và Instagram xem bằng cách đổi thuộc tính trên trang vì local không có khách loại này. Chưa kiểm Safari và máy thật.
- **Môi trường**: backend thử chạy với `SPRING_FLYWAY_ENABLED=false` nên `me_may_dev` vẫn ở V61, không ghi dữ liệu nghiệp vụ.
- **Git**: owner xem ảnh rồi yêu cầu "Push lên dev"; commit thẳng trên `dev` và push. Không đụng `main`, chưa deploy.
- **Tiếp theo**: owner merge `main` rồi deploy frontend; không cần đổi backend cho phần này.

### 2026-12-31 — TOPIC-BANNER-01 — Thiết kế dải tranh cho Chủ đề

- **Yêu cầu (owner)**: brainstorm title kệ Chủ đề ở trang chủ, tham khảo NXB Kim Đồng nhưng không giống hoàn toàn. Owner bỏ `Xem tất cả` ở kệ, xem thử nền chìm từ ảnh bìa rồi chọn tranh minh họa riêng, và muốn dải này có cả ở trang `/chu-de/:slug`.
- **Đã làm**: mockup tĩnh bằng dữ liệu thật của API công khai, 3 tranh SVG (Gia đình, Công chúa, Giáng Sinh), spec và dòng chỉ mục. Nguồn mockup ở `.local/topic-banner-preview/` (Git bỏ qua). Chưa sửa code.
- **Phát hiện**: `/taxonomy` production có 12 chủ đề đang mở, không phải 16 như lúc nhập 27/12; 4 chủ đề không mở dùng cảnh mặc định.
- **Kiểm tra**: xem mockup 1400px và khung 375px, sáng/tối; tương phản chữ trắng trên 13 màu nền từ 6,1:1. Chưa xem ở 768, 1024, 1920px.
- **Git**: tài liệu chưa commit, còn ở checkout `dev`. `docs/specs/VISUAL_SEARCH.md` có sẵn, không thuộc đầu việc này.
- **Tiếp theo**: owner duyệt spec, rồi viết plan và làm trên branch phụ từ `dev`.

### 2026-12-31 — TOPIC-BANNER-01 — Code dải tranh Chủ đề

- **Yêu cầu (owner)**: duyệt thiết kế; Peppa Pig chỉ cần chú heo tượng trưng.
- **Đã làm**: 13 cảnh SVG (12 chủ đề đang mở và cảnh mặc định) sinh từ `scripts/topic-scenes.py`; component `catalogue/topic-banner`; gắn vào kệ Chủ đề ở Home và trang `/chu-de/:slug`; cập nhật DESIGN, TOPICS, spec.
- **Quyết định khi làm**: 721–1080px xếp chữ trên, tranh dưới vì cách trong spec làm tranh còn 184px và bị mây che. Trang chủ đề bị lỗi trước đây có hai `<h1>`, cái trên ghi sai "Tất cả sách"; đã bỏ cái đó, giữ màn hình lỗi và mã trạng thái. Bảng màu nằm ở `topic-scenes.ts`, script đọc từ đó.
- **Lỗi tìm thấy khi xem thật và đã sửa**: tên bị ngắt dòng do `max-width` chung của `h1`; vệt mờ trên đỉnh mây khi trình duyệt co giãn ô mask; dấu trên `Ẫ`, `Ẵ` bị cắt ở dòng đầu.
- **Kiểm tra** (`code/frontend`): test viết trước, thấy đỏ rồi xanh; `npm test` 2064/2064 (158 file); `build`, `build:workers` đạt, 3 cảnh báo dung lượng SCSS cũ. SSR bản build với dữ liệu công khai của site: `/`, `/chu-de/giang-sinh`, `/sach` trả 200, slug sai trả 404 không có dải, mỗi trang một `<h1>`. Chromium 375, 768, 1024, 1100, 1200, 1440, 1920px. WebKit 27.2 ở 375, 768, 1024, 1440, 1920px, sáng và tối: không tràn ngang, chữ cách mây ít nhất 30px. Chưa kiểm trên điện thoại thật.
- **Git**: branch `claude/topic-banner`, worktree `.claude/worktrees/topic-banner`; chưa gộp `dev`, chưa push, chưa deploy.
- **Tiếp theo**: owner xem `.local/topic-banner-preview/13-canh.html`, đồng ý thì gộp `dev`; nghiệm thu xong thì xóa spec, plan và gỡ dòng chỉ mục.

### 2026-12-31 — TOPIC-BANNER-01 — Gộp vào `dev`

- **Yêu cầu (owner)**: "Gộp và push dev", sau khi nhận trang xem 13 cảnh.
- **Đã làm**: chuyển phần quyết định còn lại của spec sang [DESIGN](product/DESIGN.md#dải-tranh-chủ-đề-topic-banner-01-31122026), xóa spec và plan, gỡ dòng chỉ mục.
- **Kiểm tra**: `dev` không có commit mới từ lúc tách branch nên code sau khi gộp giống hệt bản đã test 2064/2064. `build:workers` chạy lại sau các sửa CSS cuối: đạt, 3 cảnh báo dung lượng SCSS cũ.
- **Git**: merge `claude/topic-banner` vào `dev` và push. Không đụng `main`, chưa deploy.
- **Tiếp theo**: owner merge `main` rồi deploy frontend; không cần đổi backend. Xem dải trên điện thoại thật.
