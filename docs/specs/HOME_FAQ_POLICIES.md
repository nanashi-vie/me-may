# Nội dung ô Keep sách, FAQ trang chủ và trang chính sách (`HOME-FAQ-01`)

Trạng thái: **đã duyệt toàn bộ, cách A** (14/12/2026). Kế hoạch:
[HOME_FAQ_POLICIES_PLAN](HOME_FAQ_POLICIES_PLAN.md);
đã code trên `claude/home-faq`, giữ tới khi owner nghiệm thu.

Quy ước: `[CHỜ CHỦ: …]` là câu chưa được chủ tiệm xác nhận hoặc điền. Câu còn
đánh dấu lúc triển khai **không được đăng** (MASTER_PLAN: chính sách chỉ công bố
khi tiệm cung cấp nội dung).

Ngoài phạm vi (chủ chốt 14/12):
- Rà soát pháp lý cho web bán hàng (thông báo Bộ Công Thương, Nghị định 52/2013,
  85/2021, 13/2023): web hiện chỉ trưng bày, đặt mua qua Zalo. Xem lại khi web
  nhận đặt hàng hoặc thanh toán.
- Link "Giấy phép mã nguồn mở": để sau. File `3rdpartylicenses.txt` có sinh khi
  build nhưng nằm ngoài `dist/me-may-workers/browser`, nên Cloudflare chưa phục vụ.
- Bản đồ tiệm; cho chủ sửa chữ trong admin; dòng phiên bản.

## 1. Ô tiện ích "Keep sách 14 ngày" (thay "Cách hỏi mua sách")

Nội dung "Cách hỏi mua sách" chuyển xuống FAQ (câu 3). Ô thứ hai trên trang chủ
mở hộp thoại keep, cùng kiểu với ô "Ưu đãi vận chuyển".

- Chữ trên ô (chủ chốt phương án A): `KEEP SÁCH <br/> 14 NGÀY`.
- `aria-label`: "Cách keep đơn tại Mẹ Mây".
- Biểu tượng: túi/hộp có dấu giữ chỗ, thay biểu tượng tin nhắn hiện tại.

### Hộp thoại "Keep đơn tại Mẹ Mây"

Dòng mở đầu:
> Chưa muốn nhận ngay? Mẹ Mây giữ sách cho bạn, gom thêm sách từ các buổi live
> và đơn sau rồi gửi chung một lần cho đỡ phí ship.

Các bước (chỉ tiêu đề, không có dòng giải thích):

1. **Chốt sách với tiệm qua Zalo.**
2. **Cọc để giữ sách.**
3. **Giữ đến 14 ngày.**
4. **Báo chốt đơn khi muốn nhận.**

Không có dòng lưu ý về quá hạn hoặc huỷ keep.

Nút (thay nút "Đã hiểu"):

| Vị trí | Chữ | Hành động |
|---|---|---|
| Chính | **Nhắn Zalo để keep sách** | Mở Zalo hotline, cùng link hotline hiện có |
| Phụ | Xem câu hỏi thường gặp | Đóng hộp thoại, cuộn tới FAQ cuối trang |

## 2. FAQ cuối trang chủ

Vị trí: sau kệ sách cuối cùng, trước footer. Chữ nằm sẵn trong HTML do SSR trả
về; mỗi câu là một ô bấm mở/đóng, câu 1 mở sẵn. Dữ liệu có cấu trúc FAQPage chỉ
là phần phụ (Google đã thu hẹp kiểu kết quả xổ xuống).

### Đoạn giới thiệu

Tiêu đề: **Mua sách ngoại văn cũ tại Mẹ Mây**

> Mẹ Mây là tiệm sách ngoại văn cũ chọn lọc. Mỗi cuốn trên web là một
> cuốn có thật trong tiệm và được chụp ảnh thật. Bạn lưu sách yêu thích vào danh
> sách quan tâm, gửi cho tiệm qua Zalo để xem video tình trạng và chốt giá, rồi
> nhận sách tận nhà.

### Câu hỏi

1. **Sách ở Mẹ Mây là sách mới hay sách cũ?**
   Phần lớn là sách cũ đã qua sử dụng, mỗi cuốn có tình trạng riêng; tiệm cũng có
   một số ít sách mới. Ảnh trên web là ảnh chụp chính cuốn đó; trước khi chốt,
   tiệm gửi video tình trạng thật để bạn xem kỹ.

2. **Giá trên web có phải giá cuối cùng không?**
   Giá trên web là mức tham khảo. Tiệm báo giá chốt từng cuốn khi bạn hỏi mua qua
   Zalo, kèm phí ship theo bảng ưu đãi vận chuyển.

3. **Làm sao để hỏi mua sách?**
   - Bấm biểu tượng trái tim để thêm sách vào **Danh sách quan tâm**.
   - Vào Danh sách quan tâm, chọn những cuốn muốn xem video tình trạng thật.
   - Bấm **Chuẩn bị nội dung hỏi mua**.
   - Bấm **Sao chép nội dung**, rồi **Mở Zalo**, dán và gửi cho hotline của tiệm.

4. **Keep đơn là gì?**
   Keep là nhờ tiệm giữ sách sau khi đã cọc, để bạn gom thêm sách rồi gửi chung một
   lần. Tiệm giữ đến 14 ngày. Xem chi tiết ở ô **Keep sách 14 ngày** đầu trang.
   Không đăng chuyện gia hạn (chủ chốt 14/12).

5. **Phí vận chuyển tính thế nào?** (số liệu đang có trong ô Ưu đãi vận chuyển)

   | Giá trị đơn | Phí ship |
   |---|---|
   | Dưới 150.000đ | 25.000đ |
   | 150.000đ – 300.000đ | 20.000đ |
   | 300.000đ – 500.000đ | 16.000đ |
   | Trên 500.000đ | Hỗ trợ 50% phí ship, tối đa 50.000đ |

   Áp dụng cho kiện dưới 3kg; mỗi kg vượt thêm tính 6.000đ.

6. **Bao lâu thì nhận được sách?**
   Thời gian giao dự kiến trung bình 1–2 ngày với khu vực miền Nam và 3–5 ngày
   với các tỉnh thành khác.

7. **Thanh toán bằng cách nào?**
   Đơn giao ngay sau khi chốt: bạn chọn thanh toán toàn bộ khi nhận hàng (COD)
   hoặc chuyển khoản trước. Đơn keep: cọc 100.000đ để giữ sách (đơn dưới
   100.000đ thì cọc bằng tiền sách); số cọc được trừ thẳng vào tổng tiền đơn.

8. **Sách nhận về không đúng tình trạng thì sao?**
   Bạn liên hệ ngay với tiệm sau khi mở hàng để được giải quyết.

9. **Danh sách quan tâm có cần tài khoản không?**
   Không. Danh sách lưu ngay trên trình duyệt của bạn, không gửi lên máy chủ. Đổi
   máy, đổi trình duyệt hoặc xoá dữ liệu duyệt web thì danh sách sẽ mất.

## 3. Các trang chính sách

Ba trang, link ở footer (nhóm mới "Chính sách"); mỗi trang có title, description,
canonical riêng và có trong sitemap.

| Trang | Đường dẫn |
|---|---|
| Chính sách bảo mật | `/chinh-sach-bao-mat` |
| Điều khoản sử dụng | `/dieu-khoan-su-dung` |
| Vận chuyển, keep đơn và đổi trả | `/van-chuyen-doi-tra` |

Ngày hiệu lực ghi trên mỗi trang: ngày nội dung được đăng lên web chính thức.

### 3.1 Chính sách bảo mật

**Mẹ Mây thu thập gì khi bạn xem web**
- Web không yêu cầu đăng ký tài khoản để xem hay hỏi mua sách.
- Danh sách quan tâm, lịch sử tìm kiếm và lựa chọn hiển thị (ngôn ngữ, sáng/tối)
  chỉ lưu trên trình duyệt của bạn, tiệm không xem được.
- Web đếm số lượt truy cập theo ngày và số lượt xem từng cuốn sách để biết sách nào
  được quan tâm. Số đếm không gắn với tên, số điện thoại hay thiết bị của bạn.
- Địa chỉ IP chỉ được dùng tạm thời để chặn truy cập bất thường, không được lưu
  cùng số đếm.
- Web không dùng cookie quảng cáo và không gắn công cụ theo dõi của bên thứ ba.
  Hệ thống máy chủ và mạng phân phối (Cloudflare) xử lý kết nối kỹ thuật theo
  chính sách của họ. (Chủ xác nhận 14/12. Khi gắn analytics/pixel phải sửa
  mục này trước khi bật.)

**Khi bạn đặt mua**
- Để giữ sách và giao hàng, tiệm lưu tên, số điện thoại, địa chỉ nhận hàng, các
  đơn đã mua, khoản cọc/thanh toán và ảnh xác nhận chuyển khoản.
- Thông tin người nhận được chuyển cho đơn vị vận chuyển (J&T hoặc SPX) chỉ để
  giao hàng.
- Trao đổi qua Zalo tuân theo chính sách của Zalo.
- Thông tin chỉ nhân viên tiệm có tài khoản quản trị mới xem được.
- Thông tin được lưu trong thời gian bạn còn giao dịch với tiệm và 1 năm sau đơn
  cuối để đối soát.

**Quyền của bạn**
- Bạn có thể yêu cầu xem, sửa hoặc xoá thông tin của mình bằng cách nhắn Zalo
  hotline hoặc gửi email về support@memaybooks.com.
- Nút **Xoá dữ liệu trên thiết bị này**: xoá danh sách quan tâm, lịch sử tìm kiếm
  và các lựa chọn đã lưu trên trình duyệt này.

### 3.2 Điều khoản sử dụng

- Thông tin, ảnh và giá trên web để bạn tham khảo; tình trạng, giá chốt và việc
  còn hàng được tiệm xác nhận khi trao đổi qua Zalo.
- Tiệm chỉ nhận cọc sau khi xác nhận qua Zalo rằng sách còn. Đã cọc là cuốn sách
  đó được chốt cho bạn; sách đã hết thì tiệm báo lại và không nhận cọc.
- Đơn hàng được tính là chốt khi tiệm xác nhận và nhận cọc hoặc thanh toán.
- Ảnh và nội dung mô tả sách trên web thuộc Mẹ Mây; vui lòng không sao chép để
  bán lại.
- Tiệm có thể cập nhật điều khoản; bản mới có hiệu lực từ ngày đăng.
- Địa chỉ tiệm: Số 31 Khu Tái Định Cư Đường số 3, Khu phố Tây A, Phường Đông Hòa,
  Thành phố Hồ Chí Minh. (Bản đồ gắn sau, ngoài phạm vi lần này.)

### 3.3 Vận chuyển, keep đơn và đổi trả

- Bảng phí ship: như FAQ câu 5.
- Thời gian giao: như FAQ câu 6.
- Thanh toán và cọc keep: như FAQ câu 7.
- Keep đơn: như mục 1.
- Sách không đúng tình trạng: như FAQ câu 8.
- Kiểm hàng khi nhận: bạn được mở kiện kiểm hàng khi nhận.
- Đổi trả: liên hệ với tiệm để trao đổi.
- Đơn bị hoàn về: liên hệ với tiệm để trao đổi.

### 3.4 Trang "Về chúng tôi" (thay hẳn trang Liên hệ)

Chủ chốt 14/12: đường dẫn `/ve-chung-toi`; `/lien-he` chuyển 301 sang đây; menu và
footer đổi "Liên hệ" thành "Về chúng tôi"; bỏ dòng "Website không giữ sách và
không tự gửi tin nhắn"; chưa có bản đồ.

- Đường dẫn trên trang: Trang chủ / Về chúng tôi.
- Tab và Google: `Về chúng tôi | Mẹ Mây`; mô tả: "Mẹ Mây – tiệm sách ngoại văn đã
  qua sử dụng cho bé. Ảnh thật từng cuốn, video tình trạng trước khi chốt, nhắn
  Zalo 8:30–20:30 mỗi ngày."
- Dòng nhỏ: **Tiệm sách Mẹ Mây** · Tiêu đề lớn: **Về Mẹ Mây**

Giới thiệu:
> Mẹ Mây là tiệm sách ngoại văn đã qua sử dụng cho bé. Tiệm chọn từng cuốn, chụp
> ảnh thật và ghi tình trạng riêng để bố mẹ dễ chọn sách cho con. Ngoài website,
> tiệm bán sách qua các buổi livestream và chia sẻ ưu đãi trong cộng đồng Zalo
> của tiệm.

**Điều Mẹ Mây cam kết** (3 ý, mỗi ý một tiêu đề đậm + một câu):
- **Ảnh thật từng cuốn.** Ảnh trên web chụp chính cuốn sách bạn sẽ nhận.
- **Video tình trạng trước khi chốt.** Tiệm quay video cuốn bạn hỏi để bạn xem kỹ
  rồi mới quyết định.
- **Đã cọc là sách của bạn.** Tiệm chỉ nhận cọc khi sách còn, và giữ sách riêng cho
  bạn đến 14 ngày.

**Nhắn tiệm nhé.**
> Tiệm tư vấn sách ngoại văn phù hợp và xác nhận tình trạng từng cuốn khi bạn hỏi
> mua.

- Nút **Nhắn Zalo cho tiệm** (link hotline Zalo).
- Hotline: 0966 075 005 · 0703 260 005 (bấm để gọi).
- Email: support@memaybooks.com
- Tiệm trả lời Zalo và hotline từ 8:30 đến 20:30 mỗi ngày.
- Link: **Tham gia cộng đồng Zalo để nhận thông tin ưu đãi ↗**

**Địa chỉ tiệm**
> Số 31 Khu Tái Định Cư Đường số 3, Khu phố Tây A, Phường Đông Hòa, Thành phố Hồ
> Chí Minh.
> Bạn nhắn tiệm trước khi ghé để tiệm chuẩn bị sách bạn muốn xem.

**Theo dõi Mẹ Mây**: Facebook, Threads, TikTok (cùng link đang có ở đầu trang).

**Chính sách**: Chính sách bảo mật · Điều khoản sử dụng · Vận chuyển, keep đơn và
đổi trả.

## 4. Triển khai (cách A: chữ viết thẳng trong code frontend)

### Cách đã cân nhắc

| Cách | Đánh đổi | Kết quả |
|---|---|---|
| **A. Chữ trong template/hằng TypeScript** | Ít việc, SSR có sẵn chữ, không thêm thư viện; đổi chữ phải deploy | **Chủ chọn 14/12** |
| B. File Markdown, render thành trang | Sửa chữ dễ hơn chút; thêm thư viện, vẫn phải deploy | Bỏ |
| C. Chủ sửa chữ trong admin | Không cần dev; thêm bảng, API, màn sửa, quyền, lịch sử | Bỏ, quá lớn so với tần suất đổi |

### Ô và hộp thoại Keep (frontend `features/home/`)

- Xoá `how-to-buy-dialog/` (component, spec, style) và mọi chỗ dùng trên trang chủ.
  Xoá `public/images/how-to-buy-contact.jpg` nếu không còn nơi nào dùng.
- Thêm `keep-dialog/` theo đúng khuôn `shipping-promo-dialog` (thẻ `<dialog>`,
  `open(trigger)`, trả focus về ô khi đóng, đóng khi bấm nền, nút X).
- Nút chính là link `<a>` tới Zalo hotline: `hotlineUrl` từ `PublicApi.contact()`,
  thiếu thì `SHOP_ZALO_URL`; mở tab mới, `rel="noopener noreferrer"`.
- Nút phụ đóng hộp thoại rồi cuộn tới khối FAQ (`id="cau-hoi-thuong-gap"`) và đặt
  focus vào tiêu đề khối.

### FAQ trang chủ

- Nội dung ở một hằng duy nhất `features/home/home-faq/faq-content.ts`:
  `HOME_FAQ: readonly { question: string; answerHtml: string }[]`, chữ đúng mục 2.
  Câu 3 là danh sách, câu 5 là bảng, viết bằng HTML trong `answerHtml`.
- Component `home-faq/` hiển thị đoạn giới thiệu (`h2`) và mỗi câu là
  `<details><summary>`; câu 1 có `open`. Đặt ở cuối trang chủ, hiện cả khi kệ sách
  trống hoặc API lỗi.
- Cùng component chèn một `<script type="application/ld+json">` FAQPage vào `head`
  khi SSR, lấy từ `HOME_FAQ`; gỡ khi rời trang chủ để không lọt sang trang khác.

### Ba trang chính sách (`features/information/policies/`)

- Ba component nhỏ, mỗi trang một template chữ đúng mục 3; dùng chung một file
  style, có `Breadcrumb` như trang Liên hệ, gọi `PageMetadata.set(title,
  description, path)`.
- Trang Vận chuyển hiển thị lại câu 5–8 từ `HOME_FAQ` (không chép chữ hai nơi),
  cộng đoạn keep đúng mục 1 và ba dòng kiểm hàng/đổi trả/hoàn về.
- Ngày hiệu lực là một hằng `POLICY_EFFECTIVE_DATE`, điền ngày deploy production
  trong commit phát hành.
- Thêm 3 route public trước route `**`.
- Nút xoá dữ liệu (trang bảo mật): xoá các khoá `memay.wishlist.v1`,
  `memay.searchHistory.v1`, `memay.metrics.visit.v1`, `memay.metrics.views.v1`,
  `memay.uiLang.v1`, `memay.theme.v1`, `memay.live.v1` (tiếng của clip live); **không** xoá `memay.admin.v1` (cờ của nhân
  viên, không phải dữ liệu khách). Danh sách quan tâm và số đếm trên header cập
  nhật ngay; hiện dòng xác nhận "Đã xoá dữ liệu trên thiết bị này". Hỏi lại một
  lần trước khi xoá.

### Footer, sitemap và kiểm tra

- Footer thêm nhóm "Chính sách" với 3 link.
- Dòng footer "Website không giữ sách." đổi thành "Tiệm giữ sách sau khi xác nhận
  và nhận cọc qua Zalo." để không mâu thuẫn với ô Keep. (Đề xuất của mình, chờ
  chủ duyệt cùng phần 4.)
- Backend `GET /api/v1/sitemap` thêm 3 đường dẫn chính sách (cập nhật test).
- `scripts/check-ssr.mjs`: trang chủ có chữ "Câu hỏi thường gặp" và JSON-LD
  FAQPage; 3 trang chính sách trả 200, đúng canonical.
- Test đơn vị: hộp thoại keep (mở, link Zalo, nút phụ cuộn tới FAQ), FAQ (đủ 9
  câu, câu 1 mở, JSON-LD đúng số câu), nút xoá dữ liệu (đúng khoá, giữ cờ admin),
  route và metadata ba trang.

### Trang Về chúng tôi

- Thay `features/information/contact-page/` bằng `features/information/about-page/`
  (`AboutPage`); route `ve-chung-toi`; xoá route `lien-he`.
- `/lien-he` (giữ query) trả 301 tới `/ve-chung-toi` ở `worker-runtime.ts`, trước
  Angular, cùng chỗ với `robots.txt`.
- Nút Zalo dùng `hotlineUrl`, thiếu thì `SHOP_ZALO_URL`; link cộng đồng dùng
  `groupUrl`, thiếu thì `COMMUNITY_URL` (không còn dòng "đang được cập nhật").
- Địa chỉ là một hằng dùng chung với trang Điều khoản.
- Menu desktop, menu mobile, footer: link `/ve-chung-toi`, chữ "Về chúng tôi";
  `isActive` đổi khoá `contact` thành `about`.
- Sitemap thêm `/ve-chung-toi`; `check-ssr.mjs` thay dòng `/lien-he` bằng
  `/ve-chung-toi` (heading "Về Mẹ Mây") và kiểm `/lien-he` trả 301.

### Ghi chú

- FAQ câu 7 khớp quy tắc cọc nội bộ min(100.000đ, tiền sách)
  ([ORDERS](../product/ORDERS.md) mục 8).
- Không tự thêm cam kết ngoài chữ trong file này.
- Xong việc: gộp quyết định vào `docs/product/DESIGN.md`, ghi bằng chứng vào
  DEV_LOG/PROGRESS, rồi xoá spec/plan này.
