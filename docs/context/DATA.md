# Mẹ Mây — schema nhập liệu và pilot dữ liệu

## Hai tập dữ liệu khác nhau

[synthetic-books.csv](../fixtures/synthetic-books.csv) có **12 bản ghi hoàn toàn giả lập** để review schema/trạng thái. Tên, giá, tuổi, tình trạng và ISBN (nếu có) chỉ phục vụ test; không phải hàng đang bán hoặc dữ liệu OCR. Tất cả `dataset_kind=SYNTHETIC`, `verified=false`, `front_image_ref` rỗng: **không đủ điều kiện xuất bản thật**, kể cả cột publication được đặt PUBLISHED để mô phỏng UX.

Pilot M0 thật cần 10–20 cuốn do chủ chọn. Chưa có dữ liệu thật trong workspace được xác nhận cho mục đích này. Không dùng bìa Kim Đồng, ảnh AI hoặc ảnh cuốn khác để thay bằng chứng của cuốn vật lý.

Fixture CSV và wireframe M0 được giữ làm bằng chứng thiết kế trước đây, **chưa chuyển sang baseline trước M2**: các cột `format`, `age_min/age_max`, trạng thái HELD hoặc nhiều loại ảnh cũ không phải contract nhập liệu hiện hành. Không đưa fixture này thẳng vào production. MVP nhập thủ công; importer CSV/XLSX được duyệt31/10, contract hiện hành ở mục import bên dưới.

## Field nhập liệu hiện hành sau M5

| Field | Nơi thuộc về | Yêu cầu và kiểm tra |
|---|---|---|
| book_code | BookCopy | Website tự sinh mã tăng dần, duy nhất và bất biến sau khi tạo; dùng để dán nhãn/trao đổi với tiệm. Không lấy từ tên sách, ISBN hoặc mã khách; fixture có prefix DEMO để không nhầm mã vận hành |
| title | BookCopy | Bắt buộc khi publish; giữ tên sách nguồn |
| category_id | Listing | Đúng một thể loại: Board book / Picture book / Bách khoa toàn thư & khoa học / Lịch sử / Chapter / Tuyển tập truyện / Tập đọc / Nấu ăn - thủ công - activity book / Kinh Thánh; bắt buộc khi publish |
| binding | BookCopy | Mọi thể loại ngoài Board book dùng Paperback hoặc Hardcover khi xuất bản; “Tất cả” chỉ là bộ lọc, không lưu vào sách |
| language | BookCopy | Form tạo mới điền sẵn “Tiếng Anh”, có thể sửa/xóa; mở sách cũ giữ nguyên ngôn ngữ đã lưu |
| isbn | BookCopy | Tùy chọn; trùng giữa các cuốn là hợp lệ; xác minh khi dùng dữ liệu thật |
| author, publisher | BookCopy | Tùy chọn; không suy đoán |
| condition_grade | BookCopy | Chỉ giữ legacy trong DB/admin, không còn field form hoặc public; thiếu field khi sửa không tự xóa |
| condition_note | BookCopy | Ghi chú nội bộ optional≤4000 ký tự, admin DTO internalNote; null/blank vẫn publish, chỉ OWNER/STAFF đọc |
| unit_price_per_kg_vnd | BookCopy | Đơn giá/kg optional, nguyên1..999999999999; không suy ngược từ giá cũ, không public |
| availability | BookCopy | AVAILABLE khi tổng tồn >0, SOLD khi tổng tồn 0; OWNER cập nhật tồn, không có Đang giữ |
| variants | BookVariant | Ít nhất một dòng: UUID ổn định, tên tối đa100 ký tự, stock nguyên0..999999, thứ tự; không xóa dòng đã lưu |
| slug | Listing | Duy nhất, ổn định; chứa code khi cần tránh trùng tên |
| price_min_vnd, price_max_vnd | Listing | Hai đầu khoảng giá nguyên VND 1..999999999999, min≤max (cho bằng nhau), không suy từ ảnh; hiển thị “Giá sẽ thay đổi dựa vào tình trạng sách cụ thể.” |
| weight_g | BookCopy | Gram nguyên dương, tối đa 9007199254740991; bắt buộc khi xuất bản; mọi ARCHIVED được thiếu. Sách cũ null không tự ẩn, vẫn sửa được khi để null; public bỏ trường chưa biết |
| description | Listing | Nội dung giới thiệu theo dữ liệu có; không tự gán chứng chỉ/reading level |
| publication_status | Listing | PUBLISHED / ARCHIVED; độc lập availability |
| age_groups | Mapping listing | Chọn nhiều nhóm trong 0–3 / 4–6 / 7–9 / 10+; để trống nếu chưa xác định, không tự suy từ mức đọc |
| reading_level | Listing | Một trong Pre A1 / A1 / A2 / B1 / B2 / C1 / C2 hoặc chưa xác định; nhãn Cambridge theo bảng bên dưới |
| reading_video_url | Listing | Link ngoài tới video đọc sách, tùy chọn; không upload video hoặc lưu bản sách trong MVP |
| collection | Mapping (đã gỡ) | Bộ sưu tập cũ; từ COMBO-01 dữ liệu giữ trong DB nhưng không đọc/ghi. `collectionIds` trong API sách vẫn nhận, kiểm trùng/>100 (400) để giữ hash, rồi bỏ qua |
| ảnh tối đa8vai trò | BookMedia | FRONT/BACK bắt buộc khi xuất bản; SPINE và INSIDE_1..INSIDE_5 tùy chọn; bìa trước là thumbnail; fixture không có ảnh |
| media type/order/alt | BookMedia | Tám vai trò theo thứ tự FRONT/BACK/SPINE/INSIDE_1..INSIDE_5, mỗi vai trò tối đa một ảnh ACTIVE; metadata từng ảnh, không gom URL thành chuỗi. Ghi chú riêng nằm trong condition_note; ảnh/video/tình trạng bản cụ thể xác nhận qua Zalo |
| source_ref | BookMedia | Tùy chọn, tham chiếu nguồn ảnh nội bộ không chứa dữ liệu khách; không public mặc định |
| version/timestamps/actor | Server/audit | Server quản lý khi triển khai, không tin giá trị client tự gửi làm audit |

Các cột `dataset_kind`, `verified` chỉ để quản trị fixture/pilot, không mặc định thêm vào schema production. File CSV là mẫu trao đổi M0, không phải thiết kế importer hay migration database.

## Quy tắc hiển thị và mức đọc

Tiêu đề detail ghép `Tên | NXB | Tác giả | Độ tuổi` từ các trường riêng; thiếu phần nào bỏ phần đó và dấu phân cách thừa, không sửa tên sách nguồn. Mã vẫn hiển thị riêng.

| Mức | Nhãn hiển thị |
|---|---|
| Pre A1 | Starters · Pre A1 |
| A1 | Movers · A1 |
| A2 | Flyers / Key · A2 |
| B1 | Preliminary · B1 |
| B2 | First · B2 |
| C1 | Advanced · C1 |
| C2 | Proficiency · C2 |

Mức đọc do chủ chọn thủ công; không suy từ tuổi/thể loại. “Chưa xác định” không chặn xuất bản và ẩn trường public. Khi có mức, detail kèm “Mức gợi ý do tiệm tổng hợp, không phải chứng nhận Cambridge cho cuốn sách.” Không gán nhãn này như chứng nhận cho sách; Flyers/Key cùng A2. Không dùng mức đọc làm bộ lọc MVP.

## Ca dữ liệu cần review

- Hai cuốn cùng tên, cùng ISBN nhưng khác code/giá/lỗi.
- Cuốn còn hàng/hết hàng; published/lưu trữ độc lập. Không nhập trạng thái HELD từ fixture cũ vào baseline MVP.
- Thiếu ISBN/author/publisher; không chặn tạo sách khi đủ trường bắt buộc.
- Tên dài, thiếu NXB/tác giả không tạo dấu phân cách thừa; dữ liệu tiếng Việt/Anh; tuổi chưa xác định hoặc gán nhiều nhóm.
- Mỗi cuốn đúng một thể loại. Khi xuất bản, mọi thể loại ngoài Board book cần Paperback hoặc Hardcover. “Tất cả” là lựa chọn bộ lọc.
- Mức đọc chưa xác định vẫn publish được khi đủ các điều kiện khác; không yêu cầu căn cứ, không suy mức đọc từ tuổi/thể loại.
- Thiếu FRONT/BACK, trọng lượng, lỗi chưa xác minh hoặc khoảng giá rỗng: không cho publish thật; không bắt có mức đọc/link video.
- Cuốn đang ở wishlist rồi bị sold hoặc ẩn.

## Import ngay sau MVP

CSV/XLSX mẫu website đã triển khai local: đủ metadata, kiểm cả file trước khi
tạo nguyên lô sách mới ARCHIVED; thêm ảnh rồi OWNER tự publish. Không thêm DRAFT,
không cập nhật/gộp theo tên/ISBN, không import ảnh. Receipt bảo đảm retry cùng
nội dung không nhân sách. Quy trình và tiêu chí ở [BOOK_IMPORT](../product/BOOK_IMPORT.md),
bằng chứng và gate online ở [BOOK_IMPORT_VERIFICATION](../verification/BOOK_IMPORT_VERIFICATION.md).

## Format file import — contract duyệt31/10/2026

### V4/8cột — đơn giá optional06/11/2026

Format mặc định cho CSV/XLSX; nhận diện riêng schema4. Đúng8header bên dưới,
được đổi thứ tự; thiếu/trùng/cột lạ bị chặn. Có thể bỏ don_gia_kg để dùng
V3/7cột cũ; các header khác vẫn cần đủ. Giữ alias kiểu bìa nhưV2.

| Header | Bắt buộc giá trị | Quy tắc |
|---|---|---|
| ten_sach | Có | Text trim≤300 |
| nha_xuat_ban | Không | Text≤200 |
| tac_gia | Không | Text≤200 |
| the_loai | Có | Nhãn/code của9thể loại hiện hành |
| kieu_bia | Tùy chọn khi import | Paperback/Hardcover; Board book để trống |
| trong_luong_g | Có | Gram nguyên1..9007199254740991 |
| mo_ta_sach | Không | Mô tả sách public≤10000, giữ xuống dòng; khác ghi chú nội bộ |
| don_gia_kg | Không | NguyênVND/kg1..999999999999, không dấu nhóm; trống được |

Mỗi dòng tạo một sáchẨn, Tiếng Anh/tồn1. Có don_gia_kg thì tính hai giá bằng
BigInteger theo công thức form bên dưới, lưu đơn giá cùng giá; ví dụ80000/450g
→36000/42000. Giá tính vượt giới hạn thì lỗi đúng cột đơn giá, chặn cảfile.
Trống hoặc dùngV3 thì hai giá/đơn giá null, bổ sung khi thêm ảnh; không giá giả.
Không gộp tên; chủ tự tăng tồn. Form vẫn sửa đơn giá/hai giá được; load/upload
không tính lại. Thiếu giá/ảnh không xuất bản, sáchẨn không lộ public.
V3/V4 giữ2MiB/100dòng, luật cell/CSV/XLSX và textlength nhưV2. Digest4 gồm cả
đơn giá khi hai giá làm tròn trùng; digestV1–V3 giữ nguyên. Retry cùng file trả
receipt cũ, không ghi đè sửa tay. Đổi schema7→8cột hoặc đổi đơn giá là lô mới,
không cập nhật sách đã nhập. Không tạo hướng dẫn/workbook giao riêng;
endpoint template hiện có dùngV4. Nhập số như80000, không80000đ/80.000/80,000.

### V5 — 24 cột, xuất và nhập lại (29/11/2026)

Nhận diện schema 5 khi đủ 24 header, được đổi thứ tự. Sheet `Sach`; xuất, mẫu và nhập dùng
chung. Luồng, xung đột và giới hạn ở [BOOK_IMPORT](../product/BOOK_IMPORT.md#v5--xuất-toàn-bộ-sách-sửa-trong-excel-nhập-lại-29112026).

| Header | Vai trò | Chuẩn hóa khi so sánh |
|---|---|---|
| ma_sach | Khóa MM-\d{6,}; trống = sách mới | trim |
| phien_ban | Khóa, version lúc xuất; số nguyên ≥0 | bỏ `.0` |
| trang_thai | Chỉ xem (Ẩn/Công khai/Chưa xuất bản), bỏ qua khi nhập | không so |
| ten_sach, isbn, nha_xuat_ban, tac_gia, ngon_ngu | Sửa được | trim; ngon_ngu mới trống = Tiếng Anh |
| the_loai, kieu_bia, trinh_do_doc, tinh_trang | Nhãn hoặc mã (không phân biệt hoa/thường) | → mã; nhãn legacy V2–V4 vẫn nhận |
| dac_diem | `;` nhãn/mã đặc điểm, giữ thứ tự, tối đa 3 | → mã; mã inactive đang lưu được giữ |
| do_tuoi | `;` nhãn/mã nhóm tuổi | → mã, sắp theo thứ tự tuổi |
| bo_suu_tap | Giữ cột, xuất để trống | Nhập bỏ qua giá trị (COMBO-01), không tính là thay đổi |
| link_video, mo_ta_sach, ghi_chu_noi_bo | Sửa được | CRLF→LF; mô tả/ghi chú giữ xuống dòng |
| trong_luong_g, don_gia_kg, gia_tu, gia_den, ton_kho, thung | Số nguyên | bỏ `.0`; ton_kho là tổng tồn gộp |

Ô số Excel ở cột text (ISBN) mất số 0 đầu bị báo `isbn/numeric_cell`. Không có cột ảnh,
trạng thái xuất bản hay xóa. V1–V4 giữ nguyên; digest V5 là SHA-256 của `[5, các dòng]` theo
mã, không gồm số dòng.

**Migration V42** (`book_import_item.action`): thêm cột `action VARCHAR(10) NOT NULL DEFAULT
'CREATE' CHECK (action IN ('CREATE','UPDATE'))`. Biên nhận cũ mặc định CREATE; dòng sửa của
V5 ghi UPDATE. Không đổi bảng khác. Rollback code không đảo V42 (cột thừa vô hại).

### Tương thích V2/16cột

V2/16cột vẫn nhận nguyên contract01/11, cùng schema cho CSV UTF-8 (BOM tùy chọn) và
XLSX sheet `Sach`/headerhàng1. Không nhận xls/xlsm, công thức/macro/date/boolean/
error/merge/external links. Sheet `HuongDan` chỉ hướng dẫn, không là dữ liệu.
Header trim, cho đổi thứ tự; đúng16cột, không thiếu/trùng/cộtlạ. Alias đúng
`kieu_bia (nếu là picture book)` được nhận thành `kieu_bia`, không nhận cả hai cùngfile.
Optional trống không có nghĩa được thiếu cột. Website không có nút tải mẫu.

Mỗi dòng là một sách riêng, không ghép theo tên/ISBN. Tự điền ngôn ngữ **Tiếng Anh**,
một biến thể không tên/tồn1. OWNER thêm ảnh, sửa ngôn ngữ/tồn gộp trong
editor rồi tự xuất bản. Hai dòng giống nhau vẫn tạo hai sách trong cùng lô.

| Cột | Bắt buộc có giá trị | Quy tắc |
|---|---|---|
| ten_sach | Có | Text trim, tối đa300 |
| isbn | Không | Text tối đa32, giữ số0đầu; không là khóa duy nhất |
| nha_xuat_ban | Không | Text tối đa200 |
| tac_gia | Không | Text tối đa200 |
| the_loai | Có | Nhãn dễ đọc hoặc code chuẩn của9thểloại hiện hành |
| kieu_bia | Có điều kiện | Paperback/Hardcover hoặc Bìa mềm/Bìa cứng; Board book để trống |
| gia_tu | Có | NguyênVND1..999999999999 |
| gia_den | Có | Cùng giới hạn, không nhỏ hơn gia_tu |
| trong_luong_g | Có | Gram nguyên1..9007199254740991 |
| tinh_trang | Không | Độ mới cao/HIGH_FRESHNESS hoặc Có lỗi nhẹ/MINOR_FLAWS |
| mo_ta_tinh_trang | Không | Text tối đa4000, giữ làm ghi chú nội bộ; vẫn giữ header cũ |
| do_tuoi | Không | 0-3/4-6/7-9/10+ hoặc code; nhận cả dấu– từtaxonomy, nhiều mục ngăn`;`, khôngtrùng |
| mo_ta_sach | Không | Text tối đa10000 |
| trinh_do_doc | Không | Nhãn website hoặc PRE_A1/A1/A2/B1/B2/C1/C2; trống là chưa xác định |
| link_video | Không | AbsoluteHTTPS plain text theo editor, không fetch URL |
| bo_suu_tap | Không | Bỏ qua giá trị từ COMBO-01 (trước đó: slug active, ngăn `;`, tối đa 100) |

Nhãn/code V2 bỏ khoảngtrắng đầu/cuối, không phân biệt hoa thường; chỉ ánh xạ
alias biết trước, không đoán gần đúng. [Bảng nhãn](../product/BOOK_IMPORT.md#format-v2--chốt0111).
Giá CSV là chữ số ASCII không dấu nhóm/âm/phân số/exponent. XLSX cho textchữsố
hoặc numericnguyên chính xác; ISBN phải text. Giữ Unicode/xuống dòng trong text.
CSV dấu phẩy/quote kép/escape kép; bản ghi multiline vẫn một dònglogic, header1.
V2 tốiđa2MiB/100dòng sách; blankrows bỏ qua, dữ liệu ngoài header không bị lờ đi.

### Tương thích V1/20cột

V1 giữ16field trên và thêm nhom_sach/ngon_ngu/bien_the/ton_kho; phải đủ20header.
Nhãn/mã V1 theo quy tắc cũ (code chuẩn), ngon_ngu và ton_kho bắt buộc, không áp
mặc địnhV2. nhom_sach là ASCII1–50 chữ/số/`_-`, phân biệt hoa thường; mỗi dòng
một biến thể, cùng nhóm phải lặp đầy đủ thông tin chung, tên riêng khi nhiều dòng.
Tồn nguyên0..999999; tên biến thể≤100. Tốiđa500rows/100groups/100variantsnhóm.
Không đổi semanticdigest/receiptV1; retry file cũ vẫn trả mã cũ, không cập nhật sách.
Không coi đổi nội dung hoặc đổi schemaV1/V2/V3 là yêu cầu update lô cũ.

## Quy trình pilot thật và đầu ra cần ghi

Ảnh bảng vận hành do người dùng cung cấp cho thấy phần đang mở có ngày bán, khách, thể loại, tên sách, giá bán và trọng lượng; người dùng xác nhận tiệm hiện chưa quản lý bằng mã. Chỉ dùng làm tham khảo workflow, không chép dữ liệu khách hoặc dùng các dòng bán hàng làm pilot catalogue. Giá bán lịch sử không tự trở thành giá tham khảo hiện tại; nhãn thể loại trong bảng cần chủ xác nhận trước khi đối chiếu taxonomy web. MVP không nhập ngày bán/khách; trọng lượng gram là field M5, không suy từ bảng cũ hoặc tạo module quản lý đơn từ ảnh này.

1. Chủ chọn 10–20 cuốn và xác nhận giá tham khảo; website tự sinh mã khi tạo cuốn, tiệm dùng mã đó để nhận diện đúng vật thể.
2. Chuẩn bị 2–8 ảnh, đúng thứ tự bìa/lưng/gáy/nội dung 1–5, bắt buộc bìa/lưng; ghi chú nội bộ tùy chọn, tồn gộp dùng chung ảnh, tiệm xác nhận ảnh/video đúng bản khi khách hỏi; tách dữ liệu khách trên sticker nếu có trước khi đưa lên web.
3. Điền mẫu field, để trống dữ liệu chưa biết; ghi riêng các ảnh và thứ tự cần có.
4. Một người kiểm tra lại mã/giá/ảnh/tình trạng với cuốn thật.
5. Ghi thời gian nhập mỗi cuốn, field khó hiểu và thiếu sót ảnh; không đặt mục tiêu tốc độ khi chưa đo.
6. Sửa schema/taxonomy và brief UI theo phát hiện; ghi quyết định vào DEV_LOG trước khi tạo technical spec.

M0 đã được duyệt về phạm vi/UX; pilot thật vẫn chưa đạt cho tới khi các bước trên có bằng chứng. Bộ demo không phải ground truth nghiên cứu AI hoặc dữ liệu thương mại được phép xuất bản.

## Flash Sale M3 và đợt (V46, 06/12/2026)

Khoảng giá tham khảo trên listing được giữ làm giá gốc; sale là một số nguyên thấp hơn giá từ, không hiển thị % giảm công khai. OWNER quản lý thủ công, audit `FLASH_SALE` và optimistic version; không import hoặc ghi số đã bán. Quy tắc nghiệp vụ ở [Flash Sale nhiều đợt](../product/FLASH_SALE.md).

V46 xóa `flash_sale`, `flash_sale_item` (dữ liệu thử) và thêm:

```
flash_sale_campaign(id BIGINT identity PK, name VARCHAR(100) NOT NULL,
  starts_at/ends_at TIMESTAMPTZ NOT NULL CHECK(starts_at<ends_at),
  price_per_kg_vnd BIGINT NULL CHECK(1..999999999999),
  version BIGINT NOT NULL DEFAULT 0, created_at, created_by → admin_user, updated_at,
  EXCLUDE USING gist (tstzrange(starts_at, ends_at, '[)') WITH &&))
flash_sale_campaign_item(campaign_id → campaign ON DELETE CASCADE, listing_id → listing,
  sale_price_vnd BIGINT NOT NULL CHECK(1..999999999999),
  price_overridden BOOLEAN NOT NULL DEFAULT false, position INT NOT NULL,
  PRIMARY KEY(campaign_id, listing_id))
order_items + flash_sale_campaign_id BIGINT NULL → flash_sale_campaign
```

- Trạng thái suy ra từ giờ database lúc đọc, không có cột trạng thái. EXCLUDE trên kiểu range có sẵn của PostgreSQL (không cần extension) chặn đợt chồng giờ; service vẫn kiểm trước để trả lỗi tiếng Việt. Đợt kết thúc đúng lúc đợt sau bắt đầu là hợp lệ.
- Đợt có dòng đơn tham chiếu không xóa được (chỉ đợt sắp diễn ra mới xóa, nên thực tế không có). Purge sách khỏi thùng rác xóa dòng sách đó ở mọi đợt; sách đã nằm trong dòng đơn thì purge vốn đã bị chặn.
- `price_overridden` = dòng đã sửa tay giá (để tính lại theo kg). Server chỉ lưu và kiểm giá cuối cùng cùng cờ này; không tự tính lại theo kg. `flash_sale_campaign_id` trên dòng đơn chỉ ghi khi lúc lưu sách đang trong đợt chạy và đơn giá bằng giá sale.

Public tính giá theo giờ database từ đợt đang chạy: chỉ PUBLISHED, AVAILABLE và giá sale thấp hơn giá từ. Hết hạn/sold/ẩn/giá không còn hợp lệ thì không trả nhãn giảm giá. Giá gốc lấy giá tham khảo hiện tại, không phải snapshot.

## Tồn gộp và tương thích biến thể — quyết định06/11/2026

- Chọn UI tồn gộp/giữ storage thay vì giữ UI biến thể không hợp cách bán qua
  tin nhắn, hoặc xóa schema ngay làm tăng rủi ro mất dữ liệu/rollback.
- Mã MM/URL là một mục sách, chủ tự tăng/giảm tồn; không tự gộp tên/ISBN.
- Form mới một ô tồn mặc định1; public không chọn biến thể. Tổng0→SOLD,
  >0→AVAILABLE; liên hệ/wishlist không trừ hoặc giữ kho. Publication độc lập.
- Giữ bảng book_variant, UUID/tên/thứ tự cũ; metadata không đổi phân bổ.
  Giảm tổng trừ từ dòng cuối, tăng lấp từ đầu; không thêm/xóa dòng khi sửa.
- Mỗi dòng≤999999; create tổng≤999999, edit tổng≤số dòng hiện có×999999
  (chặn trên9007199254740991). Giữ được tổng legacy lớn hơn giới hạn một dòng.
- Grade legacy giữ trong DB/admin; condition_note đổi thành internalNote optional.
  Mô tả cũ được giữ nguyên, không copy/xóa; API public/preview chỉ trả null.

## Nhập giá theo kg và sửa tay —06/11/2026

- Gọi U là đơn giá VND/kg, W là gram. B=U×W/1000 chưa làm tròn.
  Giá từ=ceil(B/1000)×1000; giá đến=ceil(B×1,15/1000)×1000.
  U80000/W450→36000..42000; U81000/W450→37000..42000.
- BigInt tính chính xác; không clamp hoặc lưu giá vượt1..999999999999.
- Đổi U/W do user tính lại cả hai giá; mở sách/upload không tính lại.
  U/W trống hoặc sai giữ giá đang có, hiển thị validation nếu dữ liệu sai.
- Giá sửa tay làm tròn lên nghìn khi blur/submit; sửa giá từ tính lại giá đến
  theo115%, sửa giá đến giữ giá từ. Không suy ngược U từ giá cuối.
- Đơn giá optional, sách cũ/import null giữ giá cũ; server lưu cặp giá cuối,
  không tính đè ngoại lệ đã sửa. Ghi chú/tồn/ảnh thay đổi không làm đổi giá.

## Thể loại bổ sung01/11 và04/11

V12 append2category (01/11), V13 append `BIBLE` (04/11), giữ6categorycũ/ID/slug/thứtự và dữ liệu sách. Không tự phân
loại lại sách hoặc suy mức đọc từ thểloại. Tập đọc, nhómactivity và Kinh Thánh không có binding;
mọi thể loại ngoài Board book dùng Paperback/Hardcover khi xuất bản.

| Code | Nhãn | Slug | sort_order |
|---|---|---|---:|
| READING_PRACTICE | Tập đọc | tap-doc |6|
| COOKING_CRAFT_ACTIVITY | Nấu ăn - thủ công - activity book | nau-an-thu-cong-activity-book |7|
| BIBLE | Kinh Thánh | kinh-thanh |8|

Taxonomy public/admin/form/filter và importer cùng dùng9thểloại sau migration.
FileExcel gốc user giữ nguyên; danh sách dropdown trong file đó vẫn do chủ chỉnh,
website/API đã nhận các nhãn/code mới. Không tự sửa workbook khi đổi taxonomyDB.

V60 (27/12) thêm `OTHER` "Khác" (`khac`, 9) với `order_only = true`: chỉ cho dòng Sách ngoài trong đơn, không phải thể loại của sách. [Contract](../product/ORDER_ITEMS.md).

## Đặc điểm sách và8ảnh —06/11/2026

- book_feature/code và listing_feature/position là danh mục mở rộng được, không
  dùng label làm khóa;0–3code/sách không trùng, thứ tự lưu ổn định. Schema/seed
  và API ở [CATALOGUE](../product/CATALOGUE.md#12-lưu8ảnh-và-đặc-điểm-sách-06112026).
- Sách cũ không tự có tag. Không suy từ tên/category; sách có cơ chế hỏng cần
  mô tả trung thực, tag không phải cam kết mọi bản đang hoạt động hoàn hảo.
- Tối đa tám ảnh ACTIVE, hiển thị cùng sách khi xuất bản.
  TạoARCHIVED cần tên hoặc ảnh, weight/price/category thiếu được; các giá trị đã
  nhập vẫn phải hợp lệ. ImportXLSX giữ riêng metadata/weight/schema/receipt cũ.

## Ghim sách nổi bật trên Trang chủ (`V16`) — 07/11/2026

- Bảng `home_featured_config(id PK CHECK id=1, version BIGINT DEFAULT 0)` quản lý optimistic locking cho cấu hình kệ sách nổi bật.
- Bảng `home_featured_item(shelf_key VARCHAR(160), position INT CHECK 0..9, listing_id FK listing ON DELETE CASCADE, PK(shelf_key, position), UNIQUE(shelf_key, listing_id))` lưu danh sách tối đa 10 cuốn ghim ưu tiên cho từng kệ (`NEWEST`, `CATEGORY:BOARD_BOOK`, `CATEGORY:PICTURE_BOOK`, `COLLECTION:<slug>`).

`deleted_at` của `book_copy`, `customer`, `orders` (V38) xác định [Thùng rác](../product/TRASH.md) và hạn 7 ngày.
Sau khi dọn, snapshot mã/ID/tên trên receipt và audit tiếp tục tra được.
Ảnh chờ dọn có thể có `book_copy_id` rỗng và không được ở trạng thái ACTIVE.

## Hồ sơ khách hàng —12/11/2026

Schema V32, field/giới hạn/chuẩn hóa/index/actor/version và AC tại
[CUSTOMERS](../product/CUSTOMERS.md#3-dữ-liệu). Hồ sơ độc lập user_account và sách;
không UNIQUE SĐT/username, không gộp hoặc liên kết tài khoản tự động.
Mã KH sinh từ identity an toàn đồng thời, không MAX+1; dữ liệu cá nhân chỉ admin.


## Đơn nội bộ — duyệt17/11/2026

Contract field/business/validation: [ORDERS](../product/ORDERS.md#12-schema-hiện-hành).
V34–V36 additive: orders, order_items, order_reservation, order_payments,
order_shipments, order_returns, order_mutation_receipt, order_action_notes.
CATALOG dùng book_copy/listing FK khớp nhau; MANUAL không tạo catalogue.
Receipt khóa theo actor/operation/requestId; private notes giữ lý do/snapshot
xóa sách riêng audit. BIGINT ID JSON string; tiền/gram kiểm miền số nguyên an toàn.
V43 thêm `order_items.category_id` (FK `category`, nullable, CHECK chỉ MANUAL);
CATALOG luôn NULL, dòng MANUAL cũ giữ NULL. Contract: [ORDER_ITEMS §5](../product/ORDER_ITEMS.md#5-thể-loại-sách-ngoài-owner-duyệt-01122026).
V50 (09/12/2026) xóa `orders.discount_amount` (giảm giá đơn chưa từng dùng); migration dừng nếu còn đơn
`discount_amount<>0`. Tổng đơn = tiền sách + phí ship. Không migration cho ngày bán: `order_items_sold_on_idx` (V41).
V51 (10/12/2026) thêm `order_items.checked_at/checked_by` (dấu đối chiếu, nullable), đánh dấu sẵn mọi dòng của đơn
Đang đóng gói/Hoàn tất, và đổi mọi `orders.fulfillment_type` thành KEEP (mặc định KEEP; CHECK cũ giữ nguyên).
V52 (11/12/2026) bỏ CHECK `order_items_lot_manual_check`: `lot_label` dùng cho cả dòng CATALOG; không đổi dữ liệu cũ.
V55 (20/12/2026) thêm `order_lot(id, name, key UNIQUE, created_at, created_by)`, nạp từ các `lot_label` đang có; không sửa `order_items`.
Customer.orderCount là read aggregate OWNER, không lưu cột counter; STAFF null.
Bằng chứng transaction/concurrency/privacy: [ORDER_VERIFICATION](../verification/ORDER_VERIFICATION.md).

## Số đếm dashboard — V44 (03/12/2026)

V44 additive: `site_visit_daily(day, visits)` và `book_view_daily(day, book_copy_id, views)`
(khóa chính theo ngày/sách, FK `book_copy`), chỉ lưu số đếm theo ngày, không IP, user agent
hay mã thiết bị. Thêm index một phần `order_completed_revenue` trên `orders(completed_at)`
cho đơn COMPLETED chưa xóa. Rollback không ảnh hưởng dữ liệu cũ. Contract:
[DASHBOARD](../product/DASHBOARD.md#6-backend).

## Chấm công — PIN chủ và ghi chú tháng (V47, 07/12/2026)

V47 thêm hai bảng, chuyển ghi chú cũ vào bảng mới và giữ `attendance_report_note`, `attendance_period_note` nguyên vẹn (không đọc nữa):

```
owner_pin_credential(admin_user_id PK → admin_user, pin_hash NULL (BCrypt, null = chưa đặt),
  failures, blocked_until, password_failures, password_blocked_until,
  revision BIGINT (tăng khi đổi PIN), updated_at)
attendance_month_note(month DATE PK (ngày 01), note_text TEXT, version BIGINT, updated_at, updated_by)
```

Ghi chú tháng tối đa 2000 ký tự cho dữ liệu mới; bản ghép từ dữ liệu cũ có thể dài hơn. Contract: [ATTENDANCE](../product/ATTENDANCE.md#7-cấu-trúc-dữ-liệu).

## Combo sách — V56 (21/12/2026)

- `combo` (mã `CB-000001` từ `combo_code_seq`, tên, mô tả, `price_vnd` 1..999999999999 hoặc NULL khi Ẩn,
  `status` HIDDEN/PUBLISHED/RETIRED, `source_combo_id`, `request_id` unique theo người tạo, `published_at`,
  `version`), `combo_item` (mã MM, mỗi mã 1 cuốn, `position`), `combo_image` (0..7 → `hero_banner_upload`),
  `combo_topic`, `combo_age_group`. Cột mới `hero_banner_upload.purpose` (BANNER/COMBO) và
  `order_items.combo_id` (chỉ dòng CATALOG).
- Không lưu số cuốn, giá lẻ tham chiếu, còn/hết hay slug. V56 chỉ thêm; bảng `collection*` giữ nguyên.
  Quy tắc đầy đủ ở [Combo sách](../product/COMBOS.md).

## Ghi chú nhanh — V57 (22/12/2026)

- `quick_note`: chữ thuần tối đa 200 ký tự, `customer_id` (`ON DELETE SET NULL`), `mention_label` là tên trong tag, `expires_at`,
  `done_at`, `content_updated_at` (nguồn của vòng chưa xem, chỉ đổi khi sửa chữ hoặc tag), `version`.
- Dữ liệu ngắn hạn: hết hạn là ẩn ngay ở truy vấn, job 10 phút xóa hẳn dòng hết hạn hoặc đã tick quá 10 phút. Không vào Thùng rác.
- Không ghi `audit_event`, vì `AuditService.record` làm mới cache trang khách. Trạng thái đã xem chỉ nằm ở trình duyệt
  (`memay.admin-quick-notes.v1`). [Contract](../specs/QUICK_NOTES.md).

## Tham chiếu vị trí lưu trữ

V20 thêm danh mục số thùng duy nhất và khóa ngoại tùy chọn trên BookCopy.
Một mã sách ở một thùng, kể cả khi tồn lớn hơn một. Sách cũ và sách mới qua
import giữ vị trí trống. Payload sửa thiếu field giữ nguyên, null xóa vị trí.
Thay đổi dùng cùng transaction, version và audit với sách. Giá trị khác null
tham gia fingerprint để phân biệt retry đổi thùng và giữ receipt cũ hợp lệ.
Xem [hành vi form và quyền](../product/CATALOGUE.md#nơi-lưu-trữ-sách).

## Khung livestream — V58, V59

- `live_state`: đúng một dòng `id=1`: `starts_at`, `ends_at` (cùng trống hoặc cùng có), `clip_id` (clip bốc cho
  buổi, `ON DELETE SET NULL`), `updated_at`. Đang live hay không suy ra từ giờ database, không có cột trạng thái.
- `live_clip`: `media_id` (khóa chính, FK `hero_banner_upload`), `created_at`. Tối đa 5 dòng, service kiểm khi đang
  khóa `live_state`.
- Clip dùng chung `hero_banner_upload` và hàng đợi ảnh: `purpose='LIVE'`, recipe `live-v1`, `published_at` đặt ngay,
  `expires_at='infinity'` tới khi gỡ. `image_variant.mime` thêm `video/mp4`; mỗi clip có hai biến thể tên `640`
  (MP4 và JPEG). [Contract](../product/HOME_LIVE.md).
- V59 (24/12, chỉ thêm cột) — `live_state`: `tiktok_seen_at` (lần gần nhất thấy live), `tiktok_checked_at` (câu trả lời rõ gần
  nhất), `tiktok_off_count` (số lần liền trả lời đã tắt), `extended` (owner đã bấm `+1 giờ`), `auto_stopped_at` (lúc web tự
  tắt). Bắt đầu buổi mới thì cả năm về giá trị ban đầu. `live_clip.has_sound`: worker báo, mặc định `false`.

## Feedback của khách — V61

- `home_feedback_config(id = 1, version)`: khóa lạc quan của cả danh sách, cùng kiểu `hero_banner_config`.
- `home_feedback_item`: `position` 0–19 (khóa chính), `media_id` (duy nhất, FK `hero_banner_upload`), `alt` tối đa 300 ký tự và không rỗng,
  `visible`. Ảnh ẩn vẫn nằm trong bảng. `hero_banner_upload.purpose` thêm `FEEDBACK`.
- Ảnh trong danh sách có `expires_at='infinity'`, kể cả ảnh ẩn; gỡ thì hết hạn ngay và lần dọn mỗi giờ xóa file. V61 chỉ thêm.
  [Contract](../product/HOME_FEEDBACK.md).

## Lương giờ và thưởng — V62

- `employee_month_pay(employee_id, pay_month, hourly_rate_vnd, version, updated_at, updated_by)`: khóa (`employee_id`, `pay_month`), `pay_month` là ngày 01
  của tháng chứa ngày chốt 10. Tháng chưa có dòng thì đọc mức của tháng gần nhất trước đó.
- `employee_month_bonus(employee_id, pay_month, position, label, amount_vnd)`: `position` 0–19, khóa ngoại tới bảng trên. V62 chỉ thêm.
  [Contract](../product/ATTENDANCE.md#8a-lương-giờ-và-thưởng-owner-duyệt-30122026).
