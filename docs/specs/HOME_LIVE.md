# Khung livestream nổi ở trang chủ (`HOME-LIVE-01`)

Trạng thái: bản 23/12 (clip không tiếng, tự tắt theo giờ) **đã code xong** trên `claude/home-live`. Bản **24/12** thêm
**tiếng** (mục 4.1) và **tự tắt theo TikTok** (mục 5.3): **owner đã duyệt spec và plan** (24/12), đang code.
Nguồn quyết định: **[owner]** là owner chốt trong phiên; **[agent]** là lựa chọn của agent, owner có thể sửa.

## 1. Mục đích

Khách đang lướt web biết tiệm đang live và vào xem, chốt sách ngay trên TikTok. [owner]

Mẫu tham khảo là khung nổi của muji.com.vn. Muji phát video riêng qua dịch vụ Firework, không lấy từ TikTok.
TikTok chỉ cho nhúng video đã đăng, không cho nhúng live, nên web dùng clip ngắn của các buổi live trước làm phần
mở đầu rồi đưa khách sang phòng live thật.

**Coi là hỏng nếu:**
- khung hiện "Đang live" khi tiệm không live;
- khung che nút hoặc nội dung mà khách không tắt được;
- video làm trang chủ mở chậm hơn;
- clip tự phát tiếng lần thứ hai trong một buổi, hoặc phát tiếng khi khách đã tắt loa;
- web tự tắt khi tiệm vẫn đang live;
- clip còn thông tin vị trí quay.

## 2. Owner đã chốt

1. Tiệm live bằng app TikTok trên điện thoại. Web hướng khách vào thẳng phòng live trên TikTok.
2. Không có cột chat, cột sản phẩm hay giỏ hàng trên web.
3. Web biết tiệm đang live nhờ **bấm nút trong admin**, chưa có lịch đặt trước, web **không tự bật**. Nút `Bắt đầu live`
   **dính cứng trên mọi trang `/admin`**, chuyển trang vẫn còn. Bấm là khung hiện trên web ngay.
   Từ 24/12: web dò TikTok để **tự tắt và tự gia hạn** (mục 5.3).
4. Khung nổi chạy một đoạn clip, sau đó mờ đi và hiện chữ **`Chúng tôi đang live`** với nút **`Vào xem`**.
5. **Bấm một lần** vào khung là sang TikTok, bấm lúc clip đang chạy cũng vậy. Không có khung xem lớn.
6. Tối đa **5 clip**. **Mỗi buổi live dùng một clip ngẫu nhiên** cho mọi khách; mở lại trang hay chuyển trang không đổi
   clip. Owner tự chọn đoạn live trống.
7. Không ghi dòng "Trích buổi trước".
8. Clip **có tiếng**, dài **15 giây**, mặc định bật, kèm nút loa (24/12, thay quyết định không tiếng ngày 23/12; mục 4.1).

## 3. Agent đề xuất, owner đã duyệt

| Điểm | Đề xuất | Lý do |
|---|---|---|
| Độ dài phát | Phát hết clip một lần rồi mờ, tiếng tắt theo; server giữ 15 giây đầu [owner 24/12] | Không cần đồng hồ riêng; nền mờ chính là hình cuối của clip |
| Mốc tự tắt | 3 giờ sau khi bấm; nút `+1 giờ` cộng thêm, tối đa 12 giờ một buổi | Lưới đỡ khi không dò được TikTok (mục 5.3) |
| Clip của buổi sau | Khác clip buổi trước khi có từ 2 clip | Ngẫu nhiên thuần thì 5 clip vẫn trùng 1 trên 5 buổi |
| Nút X | Khung thu thành nút tròn `Live`; bấm nút tròn thì khung mở lại | Giống Muji, khách tắt được mà vẫn còn lối vào |
| Nhớ đã bấm X | Nhớ tới khi buổi live đó tắt hoặc khách tải lại trang, không ghi xuống trình duyệt | Không phải thêm mục vào trang chính sách và nút xóa dữ liệu |
| Chưa có clip | Vẫn bấm live được; khung hiện nền đỏ với logo, chữ và nút | Không chặn chủ tiệm vào giờ live |
| Quyền | Chỉ OWNER; STAFF không thấy nút dính và trang clip | Giống banner và Flash Sale |
| Tài khoản TikTok | `@andamdaily`, đặt thành một hằng số dùng chung với chân trang và trang Về chúng tôi | Đang là link TikTok duy nhất trên web |

**Ngoài phạm vi:** đặt lịch live, thông báo cho khách, đếm số khách bấm sang TikTok, phát live thật trên web, cắt video
trong admin, khung nổi ở trang khác ngoài trang chủ. Bảng dữ liệu đã có giờ bắt đầu và kết thúc nên thêm lịch sau này
không phải đổi bảng.

## 4. Giao diện khách

```
 đang phát             hết clip              sau khi bấm X
 ┌───────────────┐     ┌───────────────┐
 │● Đang live   ✕│     │● Đang live   ✕│
 │               │     │░░░░░░░░░░░░░░░│
 │   clip 9:16   │     │   Chúng tôi   │
 │   15 giây     │ ──► │   đang live   │         ╭────╮
 │               │     │  ( Vào xem )  │         │Live│
 │             🔊│     │░░░░░░░░░░░░░░░│         ╰────╯
 └───────────────┘     └───────────────┘
```

- **Vị trí:** góc dưới phải, chỉ ở `/`. Desktop (`>720px`) 180×320px, cách phải 24px, cách đáy 28px. Mobile (`≤720px`)
  120×213px, cách phải 12px, nằm trên thanh điều hướng đáy (cộng `safe-area-inset-bottom`). Bo góc 12px.
- **Nút tròn:** 56px, nền `--action`, chữ `Live` trắng, cùng góc với khung.
- **Nút lên đầu trang** hiện đang ở đúng góc này. Khi có khung hoặc nút tròn, nó dời sang bên trái để hai thứ không chồng nhau.
- **Cả khung là một link** `https://www.tiktok.com/@andamdaily/live`, mở tab mới, `rel="noopener noreferrer"`. TikTok khai
  báo dạng link này cho app iOS và Android nên máy có app thường mở thẳng app.
- **Nút X** nằm ngoài link, vùng chạm 44×44px, có nền tối để đọc được trên clip sáng.
- **Clip:** có tiếng (mục 4.1), `playsinline`, không có thanh điều khiển. Chỉ tải sau khi trang chủ đã tải xong. Phát hết thì
  dừng ở hình cuối, mờ nền trong 0,5 giây rồi hiện chữ và nút. Sau 20 giây mà chưa hết (mạng yếu) thì cũng mờ.
- **Tab bị ẩn** thì clip tạm dừng, quay lại thì chạy tiếp; thời gian ẩn không tính vào mốc 20 giây.
- **Vào thẳng trạng thái mờ, không phát clip** khi: khách bật giảm chuyển động, trình duyệt chặn cả phát câm (ví dụ iPhone
  ở chế độ tiết kiệm pin), clip lỗi, hoặc chưa có clip nào. Nền lúc đó là ảnh đầu clip, không có thì nền đỏ và logo.
- **Clip của buổi:** server bốc ngẫu nhiên một lần lúc bấm `Bắt đầu live` và lưu lại. Mọi khách, mọi lần mở trang trong
  buổi đó thấy cùng một clip. Khung hiện lại thì clip đó phát lại từ đầu.
- **Tiếng Anh:** `Live now` · `We're live on TikTok` · `Watch live` · `Turn sound on` · `Turn sound off`.
- **Trợ năng:** tên link `Chúng tôi đang live, vào xem trên TikTok`; clip và ảnh nền ẩn với trình đọc màn hình; khung không tự
  lấy focus; Tab tới được link, X, nút loa và nút tròn. Bấm X thì focus sang nút tròn, bấm nút tròn thì focus về link.

**Cập nhật trạng thái.** Sau khi trang tải xong, trình duyệt gọi `GET /api/v1/live`, rồi gọi lại mỗi 60 giây khi tab đang
hiện; quay lại tab thì gọi ngay. Chuyển sang đang live thì khung hiện nhẹ trong 0,2 giây. Hết live thì khung và nút tròn
biến mất. Gọi lỗi thì giữ trạng thái đang có, nhưng vẫn tự ẩn khi qua `endsAt` theo `PublicClock`. Lần gọi đầu lỗi thì
không hiện gì và không báo lỗi cho khách.

### 4.1 Tiếng (owner chốt 24/12)

Đo ngày 24/12 trên Chrome và WebKit: mở thẳng trang chủ thì `play()` có tiếng bị từ chối (`NotAllowedError`), phát câm thì
được; khách đã bấm gì đó trên web rồi mới về trang chủ thì phát có tiếng được; tự bỏ câm khi khách chưa bấm gì làm clip dừng.

- **Tự phát:** thử phát có tiếng trước. Bị từ chối thì phát câm ngay. Lần chạm đầu ở chỗ khác trên trang **không** tự bật tiếng.
- **Nút loa:** góc dưới bên phải khung, vùng chạm 44×44px, nằm ngoài link, nền tối như nút X. Tên `Bật tiếng` / `Tắt tiếng`.
  Bấm thì tiếng bật hoặc tắt ngay tại đoạn đang phát, **không tua lại**. Hết clip thì ẩn nút.
- **Mỗi buổi live chỉ tự phát tiếng một lần** trên một trình duyệt; các lần sau clip phát câm, khách vẫn bấm loa được. Tính là
  đã phát khi tiếng thật sự phát ra, nên lần bị trình duyệt chặn thì chưa tính.
- **Khách tắt loa** thì các buổi sau cũng phát câm, tới khi khách tự bật lại.
- Hai điều trên lưu ở `localStorage`, khóa `memay.live.v1`: `sound` (`off` hoặc không có) và `heard` (`startsAt` của buổi đã
  nghe). Không ghi được thì coi như chưa có. Thêm khóa vào `DEVICE_DATA_KEYS` để nút xóa dữ liệu xóa được, và câu ở trang chính
  sách thành `lựa chọn hiển thị (ngôn ngữ, sáng/tối, tiếng của clip live)`, có cả bản tiếng Anh.
- **Khách bấm sang TikTok hoặc bấm X** thì tiếng tắt hẳn cho lần phát đó, để không chồng tiếng với phòng live.
- **Clip không có luồng tiếng** thì không hiện nút loa. Vì vậy API trả thêm `sound` cho mỗi clip.
- Không có công tắc tiếng cho từng clip. Trang `Livestream` phát thử **có tiếng** và nhắc nghe trước, vì tiếng có thể lọt tên,
  số điện thoại của khách hoặc giá cũ. Nhạc nền của TikTok có thể không được phép phát ở nơi khác, nên chọn đoạn không có nhạc.

## 5. Giao diện quản trị

Có hai phần: **nút dính** nằm trong khung admin (`admin-layout`) nên có ở mọi trang, và trang `/admin/livestream` để quản lý
clip, mục `Livestream` trong sidebar ngay dưới `Đơn hàng`.

```
 Nút dính, chưa live             Nút dính, đang live
 ┌──────────────────────┐        ┌──────────────────────────────────┐
 │   ◉ Bắt đầu live     │        │ ● Đang live · theo TikTok        │
 └──────────────────────┘        │ [ Kết thúc ]  [ +1 giờ ]         │
                                 └──────────────────────────────────┘
 Trang /admin/livestream
 Clip trong khung nổi (3/5)      Mở phòng live ↗       [ + Thêm clip ]
 ┌──────┐ ┌──────┐ ┌──────────┐
 │  ▶   │ │  ▶   │ │Đang xử lý│     Video dọc, từ 5 giây, tối đa 30 MB. Web dùng
 └──────┘ └──────┘ └──────────┘     15 giây đầu, có tiếng. Nghe thử trước khi dùng.
   Xóa      Xóa       Xóa
```

### 5.1 Nút dính và trạng thái live

- **Desktop (`>768px`):** trong sidebar, ngay dưới logo, không cuộn theo menu. Sidebar thu gọn thì còn nút tròn có tên khi rê
  chuột; đang live thì nút đỏ, bấm mở bảng nhỏ bên cạnh có `Kết thúc` và `+1 giờ`.
- **Điện thoại (`≤768px`):** thanh cao khoảng 48px dính mép trên màn hình, nằm trước sidebar trong khung admin, vì sidebar ở
  cỡ này cuộn đi cùng trang. Mép dưới đã có thanh dính của form sửa sách và combo. Thông báo nổi (toast) lùi xuống dưới thanh này.
- Trang đăng nhập admin và trang khách không có nút này.
- Bấm `Bắt đầu live`: trạng thái đổi ngay tại nút, không hỏi thêm. `Kết thúc` cũng không hỏi xác nhận; bấm nhầm thì bấm nút
  ngược lại. Trong lúc chờ server thì khóa nút; lỗi thì giữ trạng thái cũ và báo lỗi.
- Trạng thái suy ra từ giờ database: **đang live** khi `starts_at ≤ now < ends_at`, còn lại là chưa live.
- Bấm hai lần hoặc hai máy cùng bấm `Bắt đầu live`: lần sau nhận lại buổi đang chạy, không đổi giờ tắt và không bốc lại clip.
- Khung hiện ngay nên thứ tự bấm quan trọng: vào live trên TikTok trước rồi bấm nút ở máy khác thì khách không vào phòng
  trống. Nếu chỉ có một điện thoại, rời app TikTok có thể làm live tạm dừng (chưa thử trên máy của tiệm).
- Nút đọc trạng thái khi mở admin, rồi đọc lại mỗi 60 giây khi tab đang hiện và có thao tác trong 10 phút gần nhất, theo cùng
  quy tắc với Ghi chú nhanh để không giữ phiên đăng nhập mãi. Qua giờ tự tắt thì nút tự về `Bắt đầu live`. Dòng trạng thái và dòng báo
  đã tự tắt: mục 5.3.

**Chọn clip của buổi.** Lúc bắt đầu, bốc ngẫu nhiên trong các clip đã xử lý xong, trừ clip buổi trước nếu còn clip khác. Nếu
buổi đang chạy không có clip, hoặc clip của buổi bị xóa, thì dùng clip đã xử lý xong được thêm sớm nhất. Không còn clip nào
thì khung nền đỏ.

### 5.2 Clip

- Chọn một file mỗi lần. Tải xong thì clip vào danh sách ngay, không có nút Lưu. Chỉ clip đã xử lý xong mới tới trang khách.
- Đang tải hiện phần trăm; đang xử lý thì hỏi lại trạng thái mỗi 2 giây; lỗi ghi rõ lý do và để lại nút Xóa.
- Bấm vào clip để xem và nghe thử đúng bản khách sẽ thấy. Đủ 5 clip (kể cả clip lỗi) thì khóa nút Thêm và ghi `Xóa bớt để thêm clip mới`.
- Xóa có hỏi xác nhận, xóa hẳn, không vào Thùng rác.

| Lỗi | Câu hiện cho owner |
|---|---|
| Quá 30 MB | `Video nặng quá 30 MB. Cắt ngắn hoặc xuất ở 720p rồi thử lại.` |
| Không phải MP4/MOV, hoặc file hỏng | `Không đọc được video này. Chọn file MP4 hoặc MOV khác.` |
| Dưới 5 giây | `Video ngắn quá. Chọn đoạn từ 5 giây trở lên.` |
| Máy chủ chưa đăng ký cách xử lý clip | `Máy chủ chưa sẵn sàng nhận video. Cần cập nhật máy xử lý ảnh trước.` |

### 5.3 Tự tắt theo TikTok (owner chốt 24/12)

Backend hỏi TikTok xem `@andamdaily` có đang live không, **chỉ trong lúc web đang bật live**. Khách và trình duyệt của admin
không gọi TikTok.

**Hỏi:** ngay khi bắt đầu buổi, rồi mỗi **5 phút**. Kết quả chỉ có ba loại:

| TikTok trả lời | Hiểu là |
|---|---|
| `data.liveRoom.status` = `2` | Đang live |
| `data.liveRoom.status` = `4` | Đã tắt |
| Lỗi mạng, quá giờ, bị chặn, nội dung trống, giá trị khác | **Không biết**; không làm gì, không tính vào chuỗi "đã tắt" |

**Làm gì với kết quả:**

| Tình huống | Hành vi |
|---|---|
| Buổi này **đã từng thấy** live, rồi thấy tắt | Hỏi lại sau 1 phút; hai lần liền đều tắt thì kết thúc buổi |
| **Chưa từng thấy** live, chưa đủ 1 giờ từ lúc bấm | Không tắt (owner bấm nút trước khi lên sóng) |
| Chưa từng thấy live, đã qua 1 giờ, hai lần gần nhất đều trả lời tắt | Kết thúc buổi, trừ khi owner đã bấm `+1 giờ` |
| Thấy đang live và còn dưới 15 phút tới giờ tự tắt | Tự thêm 1 giờ, tối đa 12 giờ một buổi |
| Không biết | Giữ nguyên; mốc 3 giờ và nút `+1 giờ` chạy như cũ |

Tắt live trên TikTok thì khung biến mất chậm nhất khoảng 7 phút sau: 5 phút tới lượt hỏi, 1 phút hỏi lại, 1 phút trang chủ đọc lại.

**Dòng trạng thái ở nút dính:**

| Tình huống | Dòng hiện ra |
|---|---|
| Câu trả lời rõ gần nhất là đang live, hoặc đang chờ hỏi lại | `Đang live · theo TikTok` |
| Chưa thấy live lần nào trong buổi | `Đang live · chưa thấy trên TikTok` |
| Chưa hỏi lần nào, hơn 12 phút không có câu trả lời rõ, hoặc đã tắt tính năng dò | `Đang live · tự tắt 23:02` |

Web tự tắt theo TikTok thì dưới nút `Bắt đầu live` hiện `Đã tự tắt 21:40 theo TikTok`, tới khi bật buổi mới hoặc sau 1 giờ.
Sidebar thu gọn thì dòng này nằm trong chữ hiện khi rê chuột. Hết giờ theo mốc hay bấm `Kết thúc` thì không hiện. Tắt nhầm thì
bấm `Bắt đầu live` lại, thành buổi mới.

**Nguồn và rủi ro** [owner chấp nhận 24/12]:

- `GET https://www.tiktok.com/api-live/user/room/?aid=1988&uniqueId=andamdaily&sourceType=54`, trả JSON, không cần đăng nhập. Thử
  ngày 24/12 từ máy của owner với 14 tài khoản: hai kênh tin đang phát (hơn 800 người xem) trả `2`, các tài khoản còn lại trả `4`.
- Endpoint này **không có tài liệu chính thức**, có thể đổi hoặc bị chặn bất cứ lúc nào. Bản điều khoản TikTok lưu năm 2024 cấm dùng
  script tự động thu thập thông tin và cho họ quyền khóa tài khoản; chưa đọc được bản hiện hành.
- Vì vậy: không dùng tài khoản hay cookie của tiệm, tự xưng tên `Mozilla/5.0 (compatible; LiveStatusCheck/1.0)` (thử tên không có
  phần đầu này thì TikTok trả nội dung trống), không giải CAPTCHA, không đổi IP. TikTok trả 403 hoặc 429 thì thôi hỏi tới hết buổi.
- Bật bằng biến môi trường `MEMAY_LIVE_TIKTOK_USER`: để trống (mặc định, dùng cho local và test) thì không gọi TikTok; production
  đặt `andamdaily`.
- **Chưa thử:** gọi từ máy Dell, và lúc chính tiệm đang live (cả khi tạm dừng live hoặc rớt mạng).

## 6. Cách xử lý video

### 6.1 Các hướng đã xét

| Hướng | Được | Mất | |
|---|---|---|---|
| **1. Dùng lại đường xử lý ảnh trên Dell, thêm ffmpeg vào `image-worker`** | Không thêm dịch vụ hay phí tháng; có sẵn hàng đợi, thử lại, dọn file; ffmpeg chạy tách khỏi backend | Phải build và ghim lại image worker | **Chọn** [agent] |
| 2. Cloudflare Stream | Nén và phát sẵn | Tối thiểu 5 USD/tháng, thêm token và một nơi chứa dữ liệu; quá mức cho 5 clip 15 giây | Không |
| 3. Nhận sẵn MP4 nhẹ, không nén trên server | Ít code nhất | Owner phải xuất đúng định dạng mỗi lần; video HEVC của iPhone không chạy trên nhiều trình duyệt | Không |

Hướng 1 đi theo cách `COMBO-01` đã làm với ảnh combo: chung bảng `hero_banner_upload`, thêm giá trị `purpose='LIVE'`.

### 6.2 Recipe `live-v1` trong worker

- Đầu vào tối đa 30 MB, chỉ nhận MP4/MOV. Ép bộ đọc `-f mov` và chỉ cho giao thức `file`, để file giả dạng playlist không
  khiến ffmpeg đọc file khác hoặc gọi mạng.
- `ffprobe` kiểm có luồng hình và dài từ 5 giây. Sai thì trả `invalid_video` hoặc `video_too_short`, không thử lại.
- Đầu ra `640.mp4`: **15 giây đầu**, 360×640 (video ngang thì cắt giữa), H.264 `yuv420p`, 30 hình/giây, khoảng 700 kbit/s,
  `faststart`, **bỏ toàn bộ metadata**. **Tiếng:** luồng tiếng đầu tiên nếu có, AAC một kênh 64 kbit/s, 48 kHz, cân âm lượng về
  khoảng -16 LUFS để các clip to đều nhau. Đầu ra `640.jpg`: hình đầu tiên.
- Worker báo lại video có luồng tiếng hay không.
- Mỗi khách tải khoảng 1,4 MB (tính từ bitrate). Nén 10 giây 4K HEVC trong container 1 CPU mất 19–29 giây, nên 15 giây ước chừng
  45 giây, còn xa giới hạn 150 giây của worker. Cả hai số cần đo lại khi code; chưa đo trên Dell.
- Giữ tên `live-v1` vì recipe này chưa đăng ký ở production. Database local đã đăng ký bản cũ nên phải đăng ký lại ở local.
- Video HDR quay bằng iPhone có thể bị nhạt màu sau khi nén; đợt này không chỉnh màu. Clip tải từ TikTok không gặp chuyện này
  nếu buổi live là SDR (cần xem lại bằng clip thật).
- Cài ffmpeg bằng `apt-get` trong Dockerfile. Gói `ffmpeg-static` không dùng được vì `npm ci --ignore-scripts` bỏ bước tải binary.
- Giữ giới hạn hiện có của worker: 1 CPU, 768 MB, một job một lúc, 180 giây, hệ thống file chỉ đọc.

### 6.3 Chỗ trong backend phải sửa kèm

- `image_variant.mime` chỉ cho JPEG/WebP; `LocalImageStore` suy đuôi file từ mime và kiểm chữ ký JPEG/WebP; giới hạn vào
  10 MB; `validateBannerVariants` đòi đúng 6 biến thể `hero-v1`. Mỗi chỗ cần nhận thêm MP4 **chỉ cho** `live-v1`.
- `HeroBannerMedia.cleanup()` xóa file hết hạn không còn ai dùng: phải tính cả clip live đang dùng.
- Endpoint đọc banner và ảnh combo không được trả clip live, và ngược lại.
- `SecurityConfiguration`: STAFF mặc định đọc được mọi `GET /admin/**`, nên phải thêm `/admin/live` và `/admin/live/**` vào
  nhóm chỉ OWNER; thêm `/live` và `/live/**` vào nhóm công khai chỉ đọc.
- Cũng ở đó, bộ ghi header ép `no-store` cho mọi API trừ banner và ảnh combo với mã 200/304. Clip công khai phải nằm trong
  ngoại lệ này và tính cả mã 206.

Phần thêm ngày 24/12:

- Scheduler của Spring mặc định chỉ có một luồng, đang dùng chung với job làm mới cache mỗi giây. Lệnh gọi TikTok phải chạy ở
  luồng khác, chờ tối đa 10 giây, chỉ đọc tối đa 256 KB và không theo chuyển hướng.
- Không gọi TikTok trong transaction. Có kết quả mới khóa dòng `live_state`, và bỏ kết quả nếu buổi đã đổi (`starts_at` khác) hoặc
  đã tắt trong lúc chờ.
- `audit_event.actor_id` bắt buộc có người, nên tự tắt và tự gia hạn không ghi audit: lưu `auto_stopped_at` và ghi log ứng dụng.

### 6.4 Tải lên và phát lại

- Tải lên gửi **thẳng nội dung file làm body**, không dùng multipart. Giới hạn multipart 10 MB là cấu hình chung cho mọi
  màn tải ảnh, nên giữ nguyên.
- Worker Cloudflare đợi backend tối đa 70 giây kể cả thời gian tải lên; 30 MB cần mạng khoảng 5 Mbit/s trở lên. Quá giờ
  thì báo lỗi kết nối; thử lại cùng `requestKey` không tạo clip thứ hai.
- Safari chỉ phát video khi server trả được từng đoạn (`Range`, mã 206). Backend trả `Resource` để Spring xử lý `Range`; proxy
  ở `worker-runtime.ts` phải chuyển thêm header `range`, `if-range` và cho 206 đi qua ở đường dẫn clip.
- Clip có `Cache-Control: public, max-age=86400, immutable` như banner, vì mỗi clip có ID riêng.

## 7. Dữ liệu và API

Migration `V59__live_sound_tiktok.sql`, chỉ thêm cột (V58 giữ nguyên vì database local đã chạy):

- `live_state`: `tiktok_seen_at` (lần gần nhất thấy đang live trong buổi), `tiktok_checked_at` (lần gần nhất có câu trả lời rõ),
  `tiktok_off_count` (số lần liền trả lời đã tắt), `extended` (owner đã bấm `+1 giờ`), `auto_stopped_at`. Bắt đầu buổi mới thì
  xóa cả năm. Lưu ở database để backend khởi động lại giữa buổi không quên đã thấy live.
- `live_clip.has_sound`, mặc định `false`, ghi khi xử lý xong.

Migration `V58__home_live.sql`, chỉ thêm và nới ràng buộc:

- `live_state`: một dòng `id=1`, `starts_at`, `ends_at` (cùng trống hoặc cùng có, `starts_at ≤ ends_at`), `clip_id` (clip của
  buổi, trỏ `live_clip`, xóa clip thì về trống), `updated_at`. `Kết thúc` đặt `ends_at=now` và giữ `clip_id` để buổi sau tránh trùng.
- `live_clip`: `media_id` khóa chính trỏ `hero_banner_upload`, `created_at`. Mốc 5 clip kiểm trong service khi đang khóa dòng `live_state`.
- Nới `hero_banner_upload.purpose` thêm `LIVE`, `image_variant.mime` thêm `video/mp4`.

| Method, path (`/api/v1`) | Quyền | Hành vi |
|---|---|---|
| GET `/live` | Khách | `{live, serverNow, startsAt, endsAt, clip:{src, poster, sound}}`; `clip` là `null` khi không có; chưa live thì `live:false`, `startsAt`, `endsAt`, `clip` là `null`; `no-store` |
| GET `/live/clips/{id}/video`, `/poster` | Khách | Chỉ clip còn trong danh sách và đã xử lý xong; ngoài ra 404 |
| GET `/admin/live` | OWNER | Trạng thái, giờ, `serverNow`, clip của buổi, danh sách clip kèm trạng thái, mã lỗi và `sound`; `tiktok`: `LIVE`, `NOT_SEEN` hoặc `UNKNOWN`; `autoStoppedAt` (`null` khi đang live hoặc đã quá 1 giờ) |
| POST `/admin/live/start` | OWNER | Không có body; bắt đầu ngay, tắt sau 3 giờ, bốc clip. Đang live thì trả buổi hiện tại |
| POST `/admin/live/extend`, `/stop` | OWNER | Thêm 1 giờ; tắt ngay. Không live hoặc quá 12 giờ thì `extend` trả 409; không live thì `stop` coi như xong |
| POST `/admin/live/clips?requestKey=` | OWNER | Body là file; 202; đủ 5 clip thì 409 |
| GET `/admin/live/clips/{id}/video`, `/poster` | OWNER | Xem thử, `no-store` |
| DELETE `/admin/live/clips/{id}` | OWNER | Gỡ khỏi danh sách ngay; file được dọn ở lượt dọn sau |

- Mọi thao tác ghi có audit `LIVE`, `target_id=1`: `START`, `EXTEND`, `STOP`, `CLIP_ADD`, `CLIP_DELETE`.
- `startsAt` cho trình duyệt biết đã sang buổi mới, kể cả khi tắt rồi bật lại giữa hai lần hỏi: quên lựa chọn X và cho phát tiếng lại.
- Trạng thái live **không** nằm trong HTML dựng sẵn hay `GET /home`, nên cache 30 giây của trang chủ không ảnh hưởng.

## 8. Tiêu chí nghiệm thu

1. Nút `Bắt đầu live` thấy được trên mọi trang admin, kể cả sau khi chuyển trang và cuộn xuống cuối, ở 375, 768 và 1440px,
   sidebar mở và thu gọn; không che thanh lưu, tiêu đề dính hay thông báo có sẵn.
2. Bấm `Bắt đầu live`: trang chủ mở mới thấy khung ngay; trang đang mở sẵn thấy trong 60 giây. `Kết thúc` cũng vậy. Qua giờ
   tự tắt thì khung hết hiện dù không ai bấm.
3. Khung phát clip, mờ đi, hiện `Chúng tôi đang live` và `Vào xem`. Bấm lúc nào cũng mở đúng phòng live, một lần bấm.
4. Trong một buổi, tải lại trang, chuyển trang và mở bằng máy khác đều thấy cùng một clip. Buổi sau ra clip khác. Xóa clip
   đang dùng thì chuyển sang clip còn lại; không có clip nào vẫn hiện khung nền đỏ.
5. X thu thành nút tròn, nút tròn mở lại khung; sang trang khác rồi về vẫn nhớ, tải lại trang thì khung hiện lại.
6. Khung, nút tròn, nút lên đầu trang và thanh đáy không chồng nhau ở 375, 768 và 1440px, sáng và tối.
7. Giảm chuyển động, trình duyệt chặn cả phát câm và clip hỏng đều vào thẳng trạng thái mờ, vẫn bấm được.
8. Tải lên video HEVC `.mov` từ iPhone và MP4 từ TikTok đều phát được trên Chrome và Safari. Bản trên web dài tối đa 15 giây, có tiếng, không có vị trí GPS.
9. File quá 30 MB, file ảnh đổi đuôi, playlist giả dạng MP4 và video 3 giây đều bị từ chối với đúng câu ở mục 5.2.
10. Lượt dọn file không xóa clip đang dùng, và có xóa clip đã gỡ. Banner và ảnh combo chạy như cũ.
11. STAFF và khách gọi API quản trị nhận 403/401. Clip đã gỡ trả 404.
12. HTML trang chủ không đổi khi bật live; video không được tải trước khi trang tải xong.
13. **Trên máy thật:** iPhone và Android có app TikTok, mở web từ trình duyệt và từ trong Zalo, Facebook. Ghi lại link mở app hay mở web.
14. Mở thẳng trang chủ, trình duyệt chặn tiếng: clip phát câm, loa ở trạng thái tắt; bấm loa thì có tiếng ngay tại đoạn đang phát.
    Bấm chỗ khác trên trang không làm tiếng bật.
15. Đã bấm trên web rồi về trang chủ: tiếng tự phát một lần. Về trang chủ lần nữa trong cùng buổi: phát câm. Tắt loa: buổi sau vẫn câm.
    Nút xóa dữ liệu ở trang chính sách xóa cả hai lựa chọn này.
16. Bấm loa không mở TikTok; bấm X, bấm sang TikTok hoặc ẩn tab thì không còn tiếng. Hết clip thì loa ẩn. Clip không có tiếng thì không
    có loa. Nút loa và nút X bấm được, không chồng `Vào xem` ở khung 120×213px.
17. Với TikTok giả lập: thấy live rồi tắt hai lần liền thì buổi kết thúc; chỉ một lần tắt, lỗi mạng, 403, nội dung trống hay giá trị lạ
    thì không tắt. Chưa thấy live thì chỉ tắt sau 1 giờ, và không tắt nếu đã bấm `+1 giờ`.
18. Đang live trên TikTok qua mốc 3 giờ: tự gia hạn, dừng ở 12 giờ. Kết quả trả về muộn không tắt buổi mới vừa bật.
19. Ba dòng trạng thái và dòng `Đã tự tắt … theo TikTok` hiện đúng ở sidebar mở, sidebar thu gọn và điện thoại 375px.
20. `MEMAY_LIVE_TIKTOK_USER` trống thì backend không gọi TikTok và chạy như bản 23/12. Lệnh gọi treo không làm chậm job khác.
21. **Trên production:** một buổi live thật của tiệm: thấy `theo TikTok`, tắt live trên điện thoại thì khung biến mất trong khoảng 7 phút.

## 9. Thứ tự triển khai

1. Build và ghim image worker mới (có ffmpeg và `live-v1`), cập nhật compose trên Dell, đăng ký recipe `live-v1` theo
   [runbook ảnh](../runbooks/IMAGE_OPERATIONS.md). Làm xong **trước khi merge `main`**. Worker mới vẫn xử lý ảnh như cũ.
   Chưa đăng ký thì tải clip trả 503, các phần khác chạy bình thường.
2. Từ container backend trên Dell, gọi thử endpoint TikTok ở mục 5.3 một lần. Trả được `status` thì đặt
   `MEMAY_LIVE_TIKTOK_USER=andamdaily` trong Dokploy; không được thì để trống, web vẫn chạy theo mốc giờ.
3. Merge `main`: backend (V58, V59) và frontend cùng lên, không chọn được thứ tự. Frontend lên trước cũng không sao: chưa có khung.

Quay lui frontend thì khung biến mất, không cần đụng dữ liệu. Khi hoàn tất, chuyển contract vào `docs/product/`, cập nhật
[thiết kế](../product/DESIGN.md) và [nghiệp vụ](../context/BUSINESS.md), rồi xóa spec này.

## 10. Để người code quyết định

Tên component và cách chia file; cách báo cho nút lên đầu trang biết khung đang hiện; cách chia service giữa
`HeroBannerMedia` và phần live, miễn là không nhân đôi luồng tải lên; kiểu hiệu ứng khi khung hiện ra; cách worker báo video có
tiếng; cách chạy lệnh gọi TikTok ngoài luồng scheduler; cách ghi nhớ đã bị 403/429 trong buổi.
