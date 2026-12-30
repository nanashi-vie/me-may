# Knowledge base Mẹ Mây

Bắt đầu bằng [tổng quan dự án](context/PROJECT.md), [việc đang mở](PROGRESS.md)
và checkpoint cuối [nhật ký](DEV_LOG.md). Từ repo root, dùng
`tail -40 docs/DEV_LOG.md` để đọc bàn giao gần nhất. [AGENTS.md](../AGENTS.md)
quy định cách xác minh, ghi log và bàn giao qua dev.

## Đọc theo đầu việc

| Khi cần | Nguồn chính |
|---|---|
| Hiểu cách bán qua Page, livestream, website; tồn hoặc combo | [Nghiệp vụ tiệm](context/BUSINESS.md) |
| Sửa combo sách: `/admin/combo`, nhân bản, ảnh combo, nguồn Combo trong đơn, `/combo-sach`, khối combo trên trang sách; Bộ sưu tập đã gỡ | [Combo sách](product/COMBOS.md), [rollout V56](runbooks/ROLLOUT_CHECKS.md#combo-sách-v56-2112) |
| Hiểu phạm vi đã duyệt, lý do chọn và roadmap | [Quyết định](context/DECISIONS.md), [master plan và DoD](context/MASTER_PLAN.md), [tiến độ](PROGRESS.md) |
| Tìm module, luồng SSR, cache, PostgreSQL, schema | [Kiến trúc](context/ARCHITECTURE.md), [dữ liệu](context/DATA.md) |
| Phân biệt cấu hình repo và tình trạng máy chủ, kiểm quyền hoặc truy cập | [Hạ tầng](context/INFRASTRUCTURE.md), [bảo mật](context/SECURITY.md) |
| Chạy backend/frontend, auth hoặc test trên máy mới | [Chạy local](runbooks/LOCAL.md) |
| Sửa giao diện public/admin, wishlist, CTA, phân trang, banner | [Thiết kế](product/DESIGN.md), [phân trang](product/PAGINATION.md), [banner](product/HERO_BANNERS.md) |
| Sửa khung live ở trang chủ, nút `Bắt đầu live`, trang `/admin/livestream`, nén clip, tự tắt theo TikTok | [Khung livestream](product/HOME_LIVE.md), [rollout V58, V59](runbooks/ROLLOUT_CHECKS.md#khung-livestream-ở-trang-chủ-v58-v59) |
| Sửa dải feedback của khách ở trang chủ, trang `/admin/feedback`, gỡ ảnh khi khách yêu cầu | [Feedback của khách](product/HOME_FEEDBACK.md), [rollout V61](product/HOME_FEEDBACK.md#5-rollout-v61) |
| Nhập, sửa, xuất bản, rà sách thiếu, lọc thùng | [Form sách](product/BOOK_FORM.md), [Catalogue](product/CATALOGUE.md), [import CSV/XLSX](product/BOOK_IMPORT.md), [rollout nhập sách](runbooks/BOOK_ENTRY_ROLLOUT.md) |
| Sửa đánh dấu hết hàng, tải ảnh từ `/admin/sach` | [Thao tác danh sách](product/CATALOGUE_ACTIONS.md) |
| Sửa thông báo khi máy chủ không phản hồi (530), màn "Tiệm tạm nghỉ", banner admin | [Máy chủ không phản hồi](product/OUTAGE.md) |
| Xóa, khôi phục, dọn sách/khách/đơn; Thùng rác chung | [Thùng rác](product/TRASH.md) |
| Kiểm tra tạo thùng → lưu → mở lại → lọc trên candidate | [Nơi lưu trữ](product/CATALOGUE.md#nơi-lưu-trữ-sách), [smoke V20](runbooks/ROLLOUT_CHECKS.md#nơi-lưu-trữ-v20) |
| Chặn tải ảnh, copy mô tả, phím DevTools trang sách public | [Chống lấy nội dung](product/CONTENT_PROTECTION.md) |
| Điều tra cảnh báo nguồn ảnh, upload máy/Drive và phục hồi | [Quy tắc xuất bản](product/IMAGES.md#10-xác-minh-nguồn-và-chống-ghi-đè), [vận hành ảnh](runbooks/IMAGE_OPERATIONS.md), [bằng chứng](verification/IMAGE_VERIFICATION.md) |
| Sửa hồ sơ khách, đơn keep, giao nhận, tiền và bill | [Khách hàng](product/CUSTOMERS.md), [đơn nội bộ](product/ORDERS.md) |
| Sửa Nhận cọc/Hoàn tiền, ảnh bill chuyển khoản, COD | [Nhận tiền và ảnh bill](product/ORDER_PAYMENTS.md) |
| Sửa trang chi tiết đơn, tab Xuất bill, cân kiện gợi ý, bill gửi khách | [Chi tiết đơn và bill](product/ORDER_BILL.md) |
| Sửa Flash Sale: đợt, giá theo kg, `/flash-sale` Sắp mở, dải Home, giá sale trong đơn | [Flash Sale nhiều đợt](product/FLASH_SALE.md), [dữ liệu](context/DATA.md#flash-sale-m3-và-đợt-v46-06122026), [rollout V46](runbooks/ROLLOUT_CHECKS.md#flash-sale-nhiều-đợt-0612-v46) |
| Sửa tab, số đếm, bộ lọc (Hôm nay/Hôm qua), tìm kiếm danh sách đơn | [Tab danh sách](product/ORDERS.md#41-tab-danh-sách-owner-chốt-2511-sửa-26112026) |
| Sửa Xuất Excel đơn hàng, nhập lại theo mã DH (Nhập lại) | [Xuất và nhập Excel đơn](product/ORDER_ITEMS.md#6-xuất-excel-đơn-hàng-và-nhập-lại-theo-mã-dh-owner-duyệt-0812-thay-phần-nhập-10122026), [rollout](runbooks/ROLLOUT_CHECKS.md#xuất-excel-và-nhập-lại-đơn-theo-mã-dh-1012-không-migration) |
| Sửa chọn khách, thêm sách, ngày bán/lô hàng, gợi ý/cảnh báo sách trùng trong đơn | [Sách trong đơn và chọn khách](product/ORDER_ITEMS.md) |
| Sửa dashboard Tổng quan `/admin`: doanh thu, khách, đơn, biểu đồ, top sách, số đếm truy cập/xem | [Dashboard](product/DASHBOARD.md), [bằng chứng](verification/DASHBOARD_VERIFICATION.md), [rollout V44](runbooks/ROLLOUT_CHECKS.md#dashboard-tổng-quan-và-số-đếm-0312-v44) |
| Chuẩn bị rollout V37–V40 | [Kiểm tra trước và sau rollout](runbooks/ROLLOUT_CHECKS.md#đơn-nội-bộ-và-bill-v37), [V39](runbooks/ROLLOUT_CHECKS.md#ảnh-bill-hoàn-đơn-một-bước-và-danh-sách-đơn-v39), [V40](runbooks/ROLLOUT_CHECKS.md#hãng-vận-chuyển-và-mã-vận-đơn-v40), [bằng chứng đơn](verification/ORDER_VERIFICATION.md), [gate](PROGRESS.md) |
| Kiểm quyền chấm công, lịch, ca và xuất Excel | [Hồ sơ, quyền và PIN](product/ATTENDANCE.md), [bảo mật](context/SECURITY.md) |
| Deploy, backup/restore, rollback, điều tra Cloudflare bỏ lỡ merge | [Runbook triển khai](runbooks/DEPLOYMENT.md), [trigger Builds](runbooks/CLOUDFLARE_BUILDS.md), [phục hồi ảnh](runbooks/IMAGE_OPERATIONS.md) |

## Bằng chứng theo phạm vi

| Cần biết đã kiểm đến đâu | Biên bản |
|---|---|
| Nền tảng M1–M5, pilot, SEO và Lighthouse | [Nền tảng](verification/VERIFICATION.md) |
| Giá, tồn kho, ghi chú nội bộ và nhập sách | [Nhập sách](verification/BOOK_ENTRY_VERIFICATION.md), [import](verification/BOOK_IMPORT_VERIFICATION.md), [hiệu năng publish](verification/BOOK_PUBLISH_PERFORMANCE_VERIFICATION.md) |
| Ảnh, worker, migration, phục hồi | [Hệ ảnh](verification/IMAGE_VERIFICATION.md) |
| Sao chép hỏi mua và switch sáng/tối | [Clipboard](verification/CONTACT_VERIFICATION.md), [theme](verification/THEME_VERIFICATION.md) |
| Khách, đơn hàng và bill | [Khách hàng](verification/CUSTOMER_VERIFICATION.md), [đơn](verification/ORDER_VERIFICATION.md), [sách trong đơn, card Sách bán, nhập Excel](verification/ORDER_ITEMS_VERIFICATION.md) |
| Dashboard Tổng quan và số đếm truy cập | [Dashboard](verification/DASHBOARD_VERIFICATION.md) |

## Duy trì tài liệu

Đăng ký spec/plan đang thực thi dưới `docs/specs/` tại chỉ mục này:
- [Spec Lương giờ và thưởng trong Bảng công (`ATTENDANCE-PAY-01`, đã gộp `dev`, chờ triển khai và owner nghiệm thu)](specs/ATTENDANCE_PAY.md), [plan](specs/ATTENDANCE_PAY_PLAN.md) — form Lương & thưởng thay nút Khóa, cột Thành tiền/Thưởng/Lương giờ trong Excel, cách tính phút theo giờ:phút hiển thị, V62.
- [Spec Feedback của khách trên trang chủ (`HOME-FEEDBACK-01`, đã gộp `dev`, chờ triển khai và owner nghiệm thu)](specs/HOME_FEEDBACK.md), [plan](specs/HOME_FEEDBACK_PLAN.md) — dải ảnh trôi chậm trên FAQ, trang admin `Feedback khách`, nhóm sidebar `Trang chủ web`, V61
- [Spec Đọc số tiền từ ảnh bill (`BILL-AMOUNT-01`, owner duyệt 28/12/2026, đã code, chờ bật trên production)](specs/BILL_AMOUNT.md) — model đọc bill (OpenRouter, dự phòng Gemini AI Studio) và điền sẵn ô Số tiền khi Nhận cọc/Hoàn tiền, chủ xem lại rồi lưu; setting dữ liệu và điều kiện đọc bill của khách.
- [Spec Khung livestream nổi ở trang chủ (`HOME-LIVE-01`, đã gộp `dev`, chờ triển khai và owner nghiệm thu)](specs/HOME_LIVE.md), [plan](specs/HOME_LIVE_PLAN.md) — nút `Bắt đầu live` dính trên mọi trang admin, khung góc phải phát một clip ngẫu nhiên theo buổi (tối đa 5 clip) có tiếng rồi mờ đi, bấm sang phòng live TikTok; web tự tắt theo TikTok (V58, V59).
- [Spec Ghi chú nhanh ở sidebar admin (`QUICK-NOTES-01`, đã code, chờ nghiệm thu)](specs/QUICK_NOTES.md), [plan](specs/QUICK_NOTES_PLAN.md) — ghi chú dưới Thùng rác, tag khách bằng `@`, chấm đỏ chưa xem, tự xóa theo hạn, polling 60 giây (V57).
- [Spec Cột lọc trang sách (`CATALOGUE-FILTER-01`, đã triển khai — chờ nghiệm thu)](specs/CATALOGUE_FILTER.md) — tham số URL, quy tắc lọc giá/trình độ/tương tác/kiểu bìa, giao diện desktop và mobile, thứ tự deploy
- [Spec Danh sách Lô hàng có quản lý (`ORDER-LOT-LIST-01`, đã code, chờ nghiệm thu)](specs/ORDER_LOTS.md), [plan](specs/ORDER_LOTS_PLAN.md) — chỉ chọn lô có sẵn, tạo lô mới có chủ ý, đổi tên, xóa bằng cách gộp vào lô đúng
- [Spec Lưu Sách ngoài vào danh sách sách (`ORDER-ITEM-SAVE-BOOK-01`, đã code, chờ nghiệm thu)](specs/ORDER_ITEM_SAVE_BOOK.md), [plan](specs/ORDER_ITEM_SAVE_BOOK_PLAN.md) — ô tích khi thêm Sách ngoài vào đơn, tạo luôn mã MM Chưa xuất bản, tồn 0
- [Spec Combo sách thay Bộ sưu tập (`COMBO-01`, đã code trên `claude/combo`, chờ review cuối và owner cho gộp `dev`)](specs/COMBO.md), [plan](specs/COMBO_PLAN.md) — contract đã gộp vào [Combo sách](product/COMBOS.md); giữ spec/plan tới khi review cuối xong.
- [Spec Đơn Nháp trừ tồn ngay (`ORDER-DRAFT-HOLD-01`, đã code, chờ nghiệm thu)](specs/ORDER_DRAFT_HOLD.md), [plan](specs/ORDER_DRAFT_HOLD_PLAN.md) — sách website vào đơn Nháp trừ tồn ngay, nhãn Thiếu tồn, V54 cho đơn Nháp có sẵn.
- [Spec Tìm sách trong đơn và tách đơn (`ORDER-SPLIT-01`, đã code, chờ nghiệm thu)](specs/ORDER_SPLIT.md), [plan](specs/ORDER_SPLIT_PLAN.md) — ô tìm trong bảng Sách trong đơn; tích chọn sách ở đơn Nháp/Đang keep để tách sang đơn mới cùng khách, chuyển kèm tiền đã nhận.
- [Spec Tách sách sang đơn đã có (`ORDER-SPLIT-02`, đã code, chờ nghiệm thu)](specs/ORDER_SPLIT_EXISTING.md), [plan](specs/ORDER_SPLIT_EXISTING_PLAN.md) — hộp Tách đơn có mục Chuyển sang: đơn mới hoặc đơn Nháp/Đang keep của cùng khách; gộp đơn để sau.
- [Spec Sửa sách trong đơn đã Hoàn tất (`ORDER-CORRECT-01`, đã code, chờ nghiệm thu)](specs/ORDER_CORRECTIONS.md), [plan](specs/ORDER_CORRECTIONS_PLAN.md) — mục 3 chấm "Sửa sách trong đơn" cho mọi đơn Hoàn tất: thêm/bớt/sửa nhiều dòng, một lý do, lưu một lần, tồn website tính lại; bỏ nút Sửa trên dòng đơn Khách tự lấy.
- [Spec Sách bán trong ngày ở Đơn hàng (`ORDER-DAY-SALES-01`, đã triển khai — chờ kiểm trình duyệt và nghiệm thu; contract đã gộp vào [ORDER_ITEMS §4.1](product/ORDER_ITEMS.md#41-sách-bán-trong-ngày-và-lọc-theo-ngày-thêm-sách-owner-duyệt-09122026))](specs/ORDER_DAY_SALES.md) — dải 3 card Sách bán/Tiền sách/Khối lượng theo Ngày bán trên `/admin/orders`, lọc và sắp đơn theo ngày thêm sách.
- [Spec Mục Chủ đề (`TOPICS-01`, đã triển khai — chờ nghiệm thu)](specs/TOPICS.md) — thêm danh mục `"Khám phá sách theo chủ đề"` (`V49`), khối Fahasa 8 ô desktop cuộn ngang có mũi tên trên Trang chủ, nav ẩn chủ đề rỗng, xóa chủ đề cho OWNER, lọc/SEO và `/admin/chu-de`.
- [Spec Nhập lại đơn theo mã DH (`ORDER-IMPORT-DH-01`, đã code, giữ tới khi owner nghiệm thu)](specs/ORDER_IMPORT_BY_CODE.md), [plan](specs/ORDER_IMPORT_BY_CODE_PLAN.md) — "Nhập lại" so file Excel thẳng với đơn trên web theo mã `DH-…`, nhận sửa Ngày bán và các cột khác, giữ cuốn web có mà file không có.
- [Spec Link sách có tên sách (`BOOK-URL-01`, đã duyệt, đang làm)](specs/BOOK_URLS.md), [plan](specs/BOOK_URLS_PLAN.md): `/sach/<tên>-mm-…`, link cũ 301, `sitemap.xml`, `robots.txt`.
- [Spec ô Keep, FAQ trang chủ và trang chính sách (`HOME-FAQ-01`, đã duyệt)](specs/HOME_FAQ_POLICIES.md), [plan](specs/HOME_FAQ_POLICIES_PLAN.md).

Hiện các contract đã bàn giao nằm trong `product/`; việc kiểm chứng còn mở
nằm tại [PROGRESS](PROGRESS.md). Khi kết thúc một plan, chuyển quyết định,
tiêu chí còn mở và bằng chứng về đúng nguồn. Git lưu phiên bản trước.

Tài liệu Markdown dự án tối đa 400 dòng, ngoại lệ là nhật ký nối tiếp.
Wireframe và fixture M0 trong `assets/` và `fixtures/` là mẫu tham khảo.
Hình trong `assets/order-management/` minh họa thiết kế quản lý đơn.
