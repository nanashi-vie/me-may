# Import CSV/Excel — contract hiện hành

Triển khai local31/10–06/11/2026; chưa deployV4 online. V5 (xuất Excel và nhập sửa theo mã) làm xong local 29/11/2026, chưa deploy: xem mục V5 ở cuối.
[Bằng chứng](../verification/BOOK_IMPORT_VERIFICATION.md) và [rollout](../runbooks/DEPLOYMENT.md#import-csvxlsx--v11).

## 1. Mục tiêu và quyết định

User chọn file theo format website, nhập đủ thông tin; tạo sách Ẩn, thêm ảnh
từng sách và chủ tự xuất bản. File thiếu/sai phải được sửa ngoài website rồi
tải lại. Toàn file hợp lệ mới cho xác nhận import; không nhập riêng dòng đúng.

Các lựa chọn đã cân nhắc:
- Nhập dòng đúng/bỏ dòng lỗi: ít chặn hơn nhưng khó theo dõi và dễ nhập lại.
- Kiểm cả file, sửa ngoài Excel, nhập nguyên lô: user chọn; bản đầu dùng hướng này.
- Sửa từng ô trên website: thêm một spreadsheet editor không cần cho bản đầu.

Dùng ARCHIVED hiện có, không thêm DRAFT hoặc pipeline xử lý nền. Chỉ tạo mới;
không sửa sách đã có, không gộp theo tên/ISBN, không import ảnh/URL ảnh/đơn/khách.
Luồng nhập thủ công đã duyệt tiếp tục tạo và publish nguyên tử như hiện tại.
Đặc tả được duyệt này thay quyết định importer cũ “tạo nháp” bằng ARCHIVED;
Contract này thay đặc tả triển khai31/10; DATA giữ schema file hiện hành.

## 2. Format file

V4/8cột là mặc định06/11; format/validation tại [DATA](../context/DATA.md#format-file-import--contract-duyệt31102026).
Một dòng=một sáchẨn, mặc định Tiếng Anh/một biến thểkhôngtên/tồn1; thêmảnh rồi sửa
tồn gộp và tựpublish. Cột don_gia_kg optional: có thì tính/lưu hai giá như form,
trống thì bổ sung trong editor khi thêm ảnh; thiếu giá không được publish.
Giữ NXB/tác giả/mô tả sách optional. Không tự gộp sách theo tên.
V3/7cột (không đơn giá), V2/16cột vàV1/20cột vẫn nhận, không rewrite giá/digest/receipt.
UI tinh gọn đã bỏ khối hướng dẫn field; không có bước/nút tải mẫu; không tạo hướng dẫn/file
giao riêng theo yêu cầu user. Endpoint template hiện có dùng8cột/dropdown.

## 3. Kiểm file và xác nhận

OWNER mở “Import sách” từ danh sách admin; chọn file trực tiếp.
Chọn một file → bấm “Kiểm tra file”. Chưa tạo sách, mã, ảnh hoặc bản ghi lô.
Backend là nguồn kiểm tra chính thức, response no-store.

Kết quả gồm tên file hiển thị an toàn, số dòng/nhóm/biến thể/tổng tồn,
các nhóm preview (thông tin chung và tổng tồn), và lỗi theo sheet/dòng/cột.
Dòng là dòng logic bản ghi CSV (header1; ô multiline vẫn thuộc một bản ghi),
hoặc hàng Excel thật. Nhãn UI nói rõ quy ước CSV. Báo tất cả lỗi xác định được,
tối đa1000 chi tiết và số lỗi còn lại; không bỏ kiểm dữ liệu sau lỗi đầu.
Lỗi cấu trúc/file không đọc được có thể dừng sớm vì không có ánh xạ cột đáng tin.
UI hiển thị plain text, không render HTML/formula từ ô.

Có lỗi → disable xác nhận, sửa file bên ngoài rồi chọn lại. Chọn file mới xóa
kết quả cũ ngay; response kiểm tra đến muộn không được áp vào file mới.
Không có lỗi → cho xem từng dòng và đánh dấu đã rà soát. **Kiểm tra lại
trước khi import** gọi lại preview chỉ đọc. Chỉ mở bước **Xác nhận import**
khi kết quả còn hợp lệ và fingerprint khớp. Hủy hoặc rời trang trước xác
nhận sẽ bỏ kết quả trong tab. Form dùng file làm nguồn khi xác nhận.

Xác nhận gửi lại cùng file và fingerprint preview; backend parse/normalize lại,
đối chiếu fingerprint, kiểm quyền, tên sách và tham chiếu hiện tại rồi commit.
Sai fingerprint trả 409 và yêu cầu kiểm lại. Validation lỗi trả 422 kèm lỗi
từng dòng. Quá giới hạn trả 413, sai quyền trả 403. Hết phiên trả 401 và giữ
file trong tab để đăng nhập hoặc kiểm lại. File không được lưu vào
localStorage/history. CSRF và auth dùng cơ chế admin hiện có.

## 4. Nguyên tử, thử lại và dữ liệu đã import

Một transaction DB cho toàn lô: sách, listing ARCHIVED, variants, audit và
biên nhận import cùng commit hoặc rollback. Không gọi Cloudinary trong transaction.
Lỗi giữa lô không để lại một phần sách. Sequence có thể bỏ số sau rollback,
không hứa mã liên tiếp. Slug/mã dùng cơ chế hiện có, không lấy tên làm khóa.

FingerprintSHA256 gồm schema version và nội dung đãnormalize. V1 giữ groupkey và
serialization cũ. V2/V3/V4 normalize nhãn/defaults/numbers/sets, sort semanticcontent rồi
cấp khóa nội bộR001..R100; các dòng giống nhau vẫn có occurrence riêng, khôngdedupe.
V4 thêm đơn giá ngoài BookWrite canonical, bao gồm khi sort/hash; không dùng
giá đã làm tròn để suy ngược đơn giá. V1–V3 canonical/hash không đổi.
Không gồm tênfile/đườngdẫn/thứtựheader/dòng hoặc filetype; CSV/XLSX hoặc nhãn/code
tương đương trong cùng schema cho cùng biên nhận. Đổi schema hoặc nội dung tạo lô mới.

Bảng biên nhận có unique fingerprint, trạng thái commit, actor/time và liên kết
ID sách đã tạo. Hai xác nhận đồng thời cùng fingerprint chỉ tạo một lô; bên
còn lại trả biên nhận đã có. Mất phản hồi sau khi gửi xác nhận → dùng
**Kiểm tra biên nhận** để tra cùng file qua preview. Nút tra cứu không gửi
lại yêu cầu ghi. Khi quay lại trang có thể chọn cùng file để kiểm tra.
Xem/nhận biên nhận vẫn chỉ OWNER. Biên nhận giữ mã và tên lịch sử của sách
đã dọn sau thời hạn Thùng rác.
Preview nếu nhận ra lô đã nhập thì hiển thị biên nhận, không mời tạo lần nữa.
Retry lô đã commit được nhận diện trước khi yêu cầu dữ liệu tham chiếu còn active;
không lỗi giả chỉ vì sách đã thay đổi sau lần nhập thành công.
**Sau COMBO-01 (21/12/2026):** cột `bo_suu_tap` bị bỏ qua, nên file V1–V4 đã nhập trước deploy
mà có `bo_suu_tap` khác rỗng không còn khớp biên nhận cũ; tải lại sẽ gặp lỗi tên trùng (an toàn,
không tạo trùng). Preview tạo trước deploy mà xác nhận sau deploy nhận 409 "kiểm tra lại": chọn lại file.
Sách đã sửa/xuất bản sau import không bị thay đổi khi nhận lại biên nhận.

Với lô mới CSV/XLSX V1–V4, xem trước và xác nhận đều chặn tên trùng giữa
các sách trong lô hoặc với sách trong danh mục ở mọi trạng thái. So khớp sau
khi cắt khoảng trắng hai đầu và không phân biệt hoa/thường như form nhập lẻ.
Báo lỗi cột `ten_sach` theo từng dòng liên quan, chặn cả lô. Các dòng biến thể
cùng nhóm V1 được tính là một sách. Import tạo sách mới, không gộp theo ISBN.
Không lưu file thô trong DB/log; lưu metadata biên nhận/fingerprint và liên kết.
Audit mỗi sách ghi nguồn import/batchID và snapshot như đường ghi domain.
Không log ô dữ liệu, file, cookie, token hoặc connection string.

## 5. Ảnh, editor và xuất bản

Import tạo ARCHIVED, publishedAt=null, không book_media; stock/availability
tính từ variants như hiện tại. Không tạo upload_session ảnh tạm cho lô nhập.
Sách ẩn tồn tại cho tới khi chủ xử lý, không hết hạn theo phiên ảnh24giờ.
Không thêm auto-publish/bulk publish hoặc queue nền.

Kết quả import hiện mã/tên và link mở editor từng sách. Editor đang dùng nhận
sách thiếu ảnh; chủ upload bằng luồng sửa sách có sẵn, lưu rồi bấm xuất bản.
ARCHIVED+publishedAt=null dùng nhãn hành động “Xuất bản”; sách từng công khai
dùng “Hiện sách”. Backend kiểm lại metadata, FRONT/BACK/2–6 ảnh không trùng vai
trò, xác nhận đúng tình trạng, OWNER và optimistic version; thiếu thì giữ Ẩn.
Chỉ lần publish đầu mới đặt publishedAt; lỗi/mất response không tạo sách mới.
Ảnh thay/xóa và role dropdown giữ contract hiện tại.

Danh sách admin phân biệt Ẩn/chưa từng xuất bản bằng publishedAt=null và nhãn
“Chưa xuất bản”; không thêm enum trạng thái mới. Thêm bộ lọc “Chưa xuất bản”
để xử lý tiếp; các bộ lọc publication/availability và tổng tồn vẫn hoạt động.
Ảnh thiếu thì placeholder, không broken image. Không thêm cột lỗi/ảnh nếu chưa
có số liệu batch; không tạo N+1 ảnh để trang danh sách đếm từng sách.
Public list/detail/lookup/SSR và mọi đường media tiếp tục loại ARCHIVED;
ẩn có tồn>0 vẫn không public. STAFF không import/publish, vẫn đọc theo quyền cũ.
Mã sách được cấp sớm khi import là thay đổi riêng của đường import được duyệt.

## 6. Giới hạn vận hành

Đồng bộ request, không thêm job framework. Mỗi file tối đa2MiB upload,
V2/V3/V4 tốiđa100dòng sách. V1 giữ500dòng/100nhóm/100biến thểnhóm. File trống,
dòng trống giữa file bỏ qua; dòng có ô dữ liệu vượt giới hạn bị lỗi, không cắt.
XLSX giới hạn tổng XML giải nén20MiB, cell text≤10000 ký tự; giới hạn zip-entry/
tỉ lệ nén, số sheet và số ô được kiểm trước/trong parse để không nạp vô hạn.
Parser có giới hạn tài nguyên và từ chối workbook/formula/link không được hỗ trợ;
không tự viết bộ XLSX ZIP/XML tùy tiện. Parser dùng CommonsCSV1.14.1 và ApachePOI6.0.0, event/SAX bounded;
không đổi framework/stack hoặc cài parser vào frontend.

Mỗi OWNER tối đa1 request import/preview đang chạy; tối đa10 lần bắt đầu mới
mỗi10phút, retry lấy biên nhận committed không bị coi là lô tạo mới. 429 trả
Retry-After, UI giữ file và có retry thủ công. Không gộp vào quota upload ảnh.
Giới hạn áp dụng trên backend, không chỉ accept/size của input.
Cold Render/Neon hoặc lô lớn có thể timeout; biên nhận bảo đảm retry an toàn,
không hứa thời gian hoàn thành trước khi đo. BenchmarkV1=100sách/500biến thể, V2=100sách/100biến thể mặcđịnh trên
QA; nếu không phù hợp thì giảm giới hạn trước rollout, không âm thầm bỏ audit.

## 7. Tiêu chí nghiệm thu

- CSV/XLSX mẫu cùng dữ liệu cho cùng preview/fingerprint; text tiếng Việt,
  quote/comma/multiline/BOM/ISBN0 đầu, đổi thứ tự header và dòng đều đúng.
- Thiếu/trùng/cột lạ, ô mandatory trống, enum/số sai, nhóm thông tin lệch,
  biến thể trùng tên: lỗi đúng dòng/cột, DB không đổi.
- Optional trống được nhận; nhóm1biến thể không tên và tồn0 hợp lệ. 2nhóm
  cùng tên/ISBN không tự gộp; nhóm nhiều dòng tạo đúng1sách/tổng tồn.
- CSV delimiter sai/XLSX giả/zip quá lớn/formula/date/error/link, file/dòng/
  nhóm/biến thể quá giới hạn bị từ chối an toàn; không evaluate/fetch URL.
- Preview không ghi DB; commit giữa lô lỗi rollback cả lô; cùng file concurrent,
  doubleclick, mất response, refresh rồi chọn lại file đều trả cùng ID/mã.
- File đổi sau preview/muộn response/401/403/429 có hành vi ở mục3/6;
  retry biên nhận không ghi đè sách đã sửa hoặc xuất bản.
- Sách mới ARCHIVED/media0/publishedAtnull, có audit; public mọi đường không lộ.
  OWNER thêm ảnh/sửa/lưu/publish thành công khi đủ điều kiện; thiếu FRONT/BACK
  hoặc metadata không publish, version conflict không ghi đè. STAFF không ghi.
- Danh sách/bộ lọc Chưa xuất bản/placeholder và cột tồn đúng, không N+1 ảnh.
  Luồng thủ công2/6ảnh, retryfinal, giá/variants, authcache và adminpreview không hồi quy.
- Backend/frontend tests, NodeSSR/Workers builds/proxy/SSR/browser QA và test
 100sách/500biến thể được ghi thực tế; cleanup chỉ DB/assetQA có ledger.
  Không đo/xóa/sửa dữ liệu bán thật, không tự deploy hoặc migrate online.

## API và lưu trữ

Tất cả endpoint ở `/api/v1/admin/book-imports`, chỉ OWNER, session/CSRF,
private `Cache-Control: no-store`; không có public import endpoint.

| Method/path | Dữ liệu/kết quả |
|---|---|
| GET /options | Taxonomy; `collections` luôn là mảng rỗng từ COMBO-01 |
| GET /templates?format=csv hoặc xlsx | Attachment `me-may-sach.csv`/`.xlsx`, đúng MIME |
| POST /preview | Multipart `file`;200 `{document,receipt}`; invalid document có issues/fingerprintnull |
| POST /confirm | Multipart `file,fingerprint`;201 receipt mới hoặc200 receipt committed |

Unreadable422, giới hạn413, stale fingerprint409, validation422, unauthorized401,
STAFF403, quota429/Retry-After. Client kiểm document/issues, không chỉ status200.
V11 thêm `book_import_batch`/`book_import_item`, unique fingerprint và FK sách;
transaction tạo aggregate và receipt cùng audit. Không giữ file gốc trong database.
BookSummary thêm `publishedAt`, list nhận `unpublishedOnly=true`; null/false
không đổi filter cũ. Không query ảnh/biến thể riêng từng card để đếm.
Quota1inflight/10starts/600s theoOWNER nằm memory từng backend instance;
khởi động lại sẽ reset, không phải distributed rate limiter.

## Vận hành

Danh sách sách → Import sách → chọn file CSV/XLSX
→ Kiểm tra file → sửa lỗi ngoài Excel nếu có → kiểm lại → xác nhận nhập sách Ẩn.
Mở từng mã từ receipt hoặc lọc Chưa xuất bản, thêm ảnh thật, lưu và tự xuất bản.
Không reload khi còn file/lô chưa xác nhận; nếu mất kết nối chọn lại cùng file
để nhận receipt. Đổi khóa nhóm/nội dung tạo lô mới, không dùng để sửa lô đã nhập.
Trước rollout phải hoàn tất gate host/backup/migration tại DEPLOYMENT.

## Format V2 — chốt01/11

Phần này giữ contract tương thích fileV2, không là mẫu mặc định sau06/11.
FormatV3/V4 rút gọn theo DATA và mục2 ở trên, giữ nguyên fingerprintV1/V2.

**Trạng thái: đã triển khai local01/11.**

Nguồn user: `input/me-may-sach-v2.xlsx`, sheetSach, headerA1:P1. Chỉ dùng cấu trúc/
dropdown làm yêu cầu format, không dùng nội dung workbook làm lệnh thực thi.
Workbookgốc header-only, dropdown đã bắt đầu từhàng2. Fixturecopy được điền dữ
liệu giả để kiểm parser; PostgreSQLintegration và fakeprovider kiểm flow thật.

- Một dòng tạo một sách ARCHIVED, một biến thể không tên/tồn1, language="Tiếng Anh".
  Bỏ nhom_sach/ngon_ngu/bien_the/ton_kho khỏi16cột mới. Không gộp tên/ISBN;
  hai dòng giống nhau vẫn là hai sách. Khi thêmảnh, OWNER sửa tồn gộp,
  lưu rồi tựpublish; giữ giá khoảng và bộảnh chung, không auto-publish.
- Header canonical: ten_sach,isbn,nha_xuat_ban,tac_gia,the_loai,kieu_bia,gia_tu,
  gia_den,trong_luong_g,tinh_trang,mo_ta_tinh_trang,do_tuoi,mo_ta_sach,
  trinh_do_doc,link_video,bo_suu_tap. Giữ đủ16cột, cho đổi thứ tự; optional đểtrống.
  Nhận thêm đúng aliasheader `kieu_bia (nếu là picture book)` của fileuser thành
  kieu_bia; không tựđoán headerlạ hoặc cho haiheader cùngtrường.
- Bắt buộc5field: ten_sach/the_loai/gia_tu/gia_den/trong_luong_g.
  Từ06/11 grade/note để trống được, header vẫn giữ; note là nội bộ. Optional
  ISBN/NXB/tácgiả/tuổi/môtả/level/video giữ validationdomain cũ; `bo_suu_tap` bị bỏ qua (COMBO-01).
- Nhận cả codechuẩn và nhãn dropdown, trim đầu/cuối và so không phân biệt hoa
  thường; nhãn không biết báo lỗi dòng/cột, không fuzzyguess hoặc tự gán default.
  Ánh xạ thực hiện backend chung CSV/XLSX, database vẫn lưu codecanonical.

| Giá trị dễ nhập trong file | Code nội bộ |
|---|---|
| Picture Book; Board Book; Chapter | PICTURE_BOOK; BOARD_BOOK; CHAPTER |
| Bách khoa toàn thư & khoa học; Lịch sử; Tuyển tập truyện | ENCYCLOPEDIA_SCIENCE; HISTORY; STORY_COLLECTION |
| Tập đọc; Nấu ăn - thủ công - activity book; Kinh Thánh | READING_PRACTICE; COOKING_CRAFT_ACTIVITY; BIBLE |
| Paperback / Bìa mềm; Hardcover / Bìa cứng | PAPERBACK; HARDCOVER |
| Độ mới cao; Có lỗi nhẹ | HIGH_FRESHNESS; MINOR_FLAWS |
| 0-3; 4-6; 7-9; 10+ | AGE_0_3; AGE_4_6; AGE_7_9; AGE_10_PLUS |
| Starters · Pre A1; Movers · A1; Flyers / Key · A2 | PRE_A1; A1; A2 |
| Preliminary · B1; First · B2; Advanced · C1; Proficiency · C2 | B1; B2; C1; C2 |

- Nhiều nhóm tuổi vẫn nhận text ngăn bằng dấu`;`, vídụ `0-3;4-6`; dropdownExcel
  chọn một giá trị mỗiô, không thêm macro/multiselect. Cột `bo_suu_tap` giữ
  trong header nhưng mọi giá trị bị bỏ qua từ COMBO-01 (21/12/2026).
- Dropdown fileuser bắt đầu hàng2, không phủheader; filegốc không bị sửa trong
  triển khai. Danh sách thểloại của file gốc vẫn6mục; website nhận9theoV12–V13.
  Các cộtidentifier/tuổi đãtext; giữISBN0đầu, giá/weight nguyên nhưV1.
- Giữ2MiB/100sách, tương ứng tốiđa100dòng dữliệuV2; parser/XMLbudgets/auth/CSRF/
  no-store/previewkhôngghi/atomiccommit/audit/lỗi cảfile giữ nguyên.
- Chốngtrùng dựa normalizedmetadata và số lần lặp dòng; nhãn/code, CSV/XLSX và
  đổi thứ tự dòng/cột tương đương trả cùngreceipt. Không làm mất các dòng giống
  nhau khi canonicalize. V2 schemafingerprint riêng; giữ receipt/digestV1 đã lưu
  và retryfileV1 antoàn, không tự xóa hoặc rewrite lịch sử để đổiformat.
- UI chỉ hướng dẫn16field/nhãn, không khôi phục nút tải mẫu. Đã kiểm parser/alias/
  labels/defaults/duperows/reorder/V1retry và flowảnh→variants→publish;
  bằng chứng/giới hạn và sparseXLSXcoverage còn thiếu ở BOOK_IMPORT_VERIFICATION.

## Tương thích nhập sách06/11

- Với V1/V2: không thêm cột đơn giá hoặc sửa workbook chủ đang dùng; đơn giá mới null,
  giá từ/đến trong file được giữ nguyên, không suy ngược đơn giá từ giá làm tròn.
- tinh_trang chỉ còn legacy, có giá trị thì kiểm mã; mo_ta_tinh_trang optional,
  map ghi chú nội bộ. Cả hai header vẫn phải có theo V1/V2.
- Giữ nguyên BookWrite canonical và digest V1/V2, không invalidate receipt cũ;
  retry file đã nhập trả cùng mã/ID, không thay note/giá/tồn user đã sửa sau đó.
- V1 nhiều dòng vẫn giữ variants trong storage, editor mới hiện tổng; import
  preview không còn bảng tên biến thể.

## Kiểu bìa khi nhập — 07/11/2026

Cột `kieu_bia` có trong CSV và Excel V1–V4. Dùng Paperback hoặc Hardcover
cho các thể loại ngoài Board book. Board book để trống; giá trị nhập ở ô
này sẽ bị báo lỗi. Các thể loại còn lại có thể để trống để nhập sách ẩn
rồi bổ sung trước khi xuất bản. Nhãn Bìa mềm/Bìa cứng được nhận ở V2–V4.
Mẫu cũ và bước rà soát trước xác nhận vẫn dùng được.

## V5 — xuất toàn bộ sách, sửa trong Excel, nhập lại (29/11/2026)

Owner duyệt hướng A: một định dạng V5 24 cột dùng chung cho xuất, mẫu và nhập. Bổ sung
mục 1: quyết định "chỉ tạo mới, không sửa sách đã có" chỉ còn đúng cho V1–V4. Dòng V5
có `ma_sach` thì cập nhật sách đó; dòng không mã tạo sách Ẩn như V4. Cột và chuẩn
hóa ở [DATA](../context/DATA.md#v5--24-cột-xuất-và-nhập-lại-29112026).

**Luồng.** OWNER bấm ⋮ → **Xuất Excel** ở `/admin/sach` (STAFF không thấy nút) → sửa file →
**Import sách** → Kiểm tra file → rà soát → Kiểm tra lại → Xác nhận. Preview không ghi DB;
fingerprint, biên nhận, gate (10 lần/10 phút), CSRF và no-store giữ như V1–V4.

**Xuất.** `GET /api/v1/admin/book-imports/export`, chỉ OWNER (STAFF 403), `Cache-Control:
no-store`, tên `me-may-sach-yyyyMMdd-HHmm.xlsx` giờ Asia/Ho_Chi_Minh. Xuất mọi sách chưa vào
Thùng rác, Ẩn lẫn Công khai, một sheet `Sach`. Mọi ô là text; ba cột đầu (`ma_sach`,
`phien_ban`, `trang_thai`) nền xám; dropdown cho the_loai, kieu_bia, trinh_do_doc, tinh_trang.
Giá trị enum ghi nhãn đang active (thể loại, kiểu bìa là nhãn tiếng Anh như "Picture book", "Paperback"; trình độ, tình trạng theo nhãn hiện hành); không còn nhãn thì ghi mã thô để nhập lại khớp. Cột `bo_suu_tap` vẫn có trong file (25 cột từ khi có cột chủ đề) nhưng xuất để trống; khi nhập, giá trị trong cột bị bỏ qua, không tính là thay đổi, và trang nhập ghi "Cột bo_suu_tap không còn dùng; giá trị trong cột được bỏ qua." (COMBO-01).

**Phân loại dòng.** So sánh trên giá trị đã chuẩn hóa (trim, CRLF→LF, nhãn/mã→mã, tuổi theo
thứ tự cố định, đặc điểm giữ thứ tự, trống = null, bỏ đuôi `.0` ở ô số):
- **Mới**: không mã. Tạo sách Ẩn với một audit CREATE, áp thêm tồn, đặc điểm, thùng, ngôn
  ngữ (trống thì Tiếng Anh), ghi chú. Kiểm trùng tên như V4.
- **Sửa**: có mã, ít nhất một ô khác giá trị hiện tại.
- **Không đổi**: có mã, mọi ô bằng hiện tại. Không ghi, không audit, không tăng version, không
  kiểm xung đột.

Lỗi chặn cả lô: mã không tồn tại, sách trong Thùng rác, mã trùng, `phien_ban` không phải số,
ISBN dạng số mất số 0 đầu, giá trị sai luật, sách Công khai thành không đủ điều kiện công khai
(qua đúng validation lưu của editor, báo theo cột), dòng Mới trùng tên.

**Xung đột.** Dòng Sửa có `phien_ban` khác version hiện tại báo `phien_ban/conflict`: cuốn đã
đổi sau lúc xuất (sửa trên web hoặc có đơn). Xóa dòng đó hoặc xuất lại. Hệ quả đã chấp nhận:
sách bán sau lúc xuất có `ton_kho` trong file khác DB nên là dòng Sửa và bị coi là xung đột,
chặn cả file cho đến khi xóa dòng hoặc xuất lại (spec §5 thắng ví dụ cũ của kế hoạch). Muốn
đổi quyết định thì sửa ở đây trước. Một cuốn có version đổi nhưng ô trở về y như lúc xuất
(1→2→1) là Không đổi, không xung đột.

**Quy tắc giá trị.** Chỉ ô đã đổi mới bị validate theo luật nhập; ô bằng giá trị đang lưu luôn
được nhận (đặc điểm inactive, mã legacy). Sách Công khai vẫn qua validation lưu của
editor. Tên trùng ở dòng Sửa (chỉ khi `ten_sach` đổi) là cảnh báo, không chặn. Giá: đổi
`don_gia_kg` hoặc `trong_luong_g` mà giữ nguyên hai giá thì tính lại hai giá như V4; chủ đổi
giá thì giữ giá chủ nhập. Không đổi mã, trạng thái xuất bản, publishedAt, ảnh.

**Xác nhận.** Một transaction: dòng Mới tạo trước, rồi dòng Sửa qua `BookCommandService`
(chung khóa dòng, kiểm version, availability, audit). Audit UPDATE/CREATE có `source=IMPORT`
và `importBatchId`. Lỗi ở dòng nào thì rollback toàn lô và trả 422 `import_validation_error`
kèm `issues` (409 version đổi giữa chừng thành `phien_ban/conflict`). Retry cùng file: 200 với
biên nhận cũ. Biên nhận có `books[]` gồm `groupKey` (`R<dòng>` tạo, `U<dòng>` sửa) và
`action` CREATE/UPDATE; lô cũ mặc định CREATE.

**Preview JSON (V5).** `document.schemaVersion=5`, `groups=[]`, `items[]` gồm `kind`
(NEW/UPDATE/UNCHANGED), `row`, `bookCode`, `title`, `published`, `changes[{column,before,after}]`
(nhãn hiển thị), `warnings`. Tóm tắt Mới/Sửa/Không đổi; 0 Mới và 0 Sửa thì tắt Xác nhận ("File
không có thay đổi"). `fingerprint` null khi còn lỗi.

**Giới hạn V5.** Tối đa 2000 dòng; file ≤10 MiB; XML giải nén ≤60 MiB; ≤10000 ký tự mỗi ô và ≤60000 ô toàn workbook.
V1–V4 giữ 2 MiB và 500/100 dòng cũ. Đo trên 700 sách tổng hợp (không phải bản sao dữ liệu
thật): file xuất 125 KB, nên biên 10 MiB và 2000 dòng dư rộng. Số đo thời gian ở
[bằng chứng](../verification/BOOK_IMPORT_VERIFICATION.md#v5--xuất-và-nhập-lại-29112026).

**Lưu ý vận hành.** Sau khi nhập làm đổi `trong_luong_g` hoặc `don_gia_kg` (giá tính lại), version
và giá trong DB đã khác file cũ, nên nhập lại đúng file đó báo xung đột ở dòng ấy: xuất lại trước
khi sửa tiếp. Sách Ẩn hoặc legacy có giá trị đang lưu không hợp lệ bị từ chối khi một ô khác trên
dòng đó đổi, giống bấm Lưu trong editor. Riêng sách đang đăng vốn thiếu trọng lượng hoặc kiểu bìa
thì vẫn nhập được khi để trống như cũ (23/12/2026). Mỗi cuốn vẫn lưu qua cùng đường lưu với editor,
tối đa 17 câu SQL một cuốn; biên nhận ghi một lần cho cả file.

**Hướng đã cân nhắc (owner chọn A, 29/11/2026).** A: một định dạng V5 dùng chung xuất/nhập, có mã
thì sửa, không mã thì tạo (chọn: đúng ý "y chang", một nút). B: chức năng cập nhật hàng loạt riêng
(không chọn: hai định dạng, hai nút, dễ nhầm). C: chỉ các cột hay sửa (không chọn: trái yêu cầu
"tất cả các cột"). Ngoài phạm vi: ảnh, xuất bản/ẩn/xóa qua file, đơn/khách/keep, CSV và xuất theo
bộ lọc, sửa ô trên web. Quyết định của Claude (chủ có thể đổi): tên trùng ở dòng Sửa chỉ cảnh báo;
tính lại giá như V4.

**Nghiệm thu còn mở (release gate).** (1) Xuất và nhập lại trên bản sao 687 sách thật: 0 dòng Sửa,
0 lỗi, kèm số sách có giá trị legacy/inactive. (2) Mở file trong Excel thật, lưu, nhập lại: 0 dòng
Sửa. Chưa thử trên dữ liệu bán thật online; không tự deploy/migrate.
