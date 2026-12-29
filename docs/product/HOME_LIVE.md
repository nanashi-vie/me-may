# Khung livestream nổi ở trang chủ (`HOME-LIVE-01`)

Contract theo code (24/12/2026, V58 và V59), chưa triển khai production, chờ owner nghiệm thu.
Lý do chọn và tiêu chí nghiệm thu còn ở [spec](../specs/HOME_LIVE.md) tới khi nghiệm thu xong.
Chỗ nào spec khác file này thì file này là bản đúng với code.

Tiệm live bằng app TikTok. Owner bấm `Bắt đầu live` trong admin, trang chủ hiện khung nổi phát một clip
ngắn có tiếng rồi mời khách sang phòng live. Trong lúc web đang bật live, backend hỏi TikTok để tự tắt và
tự gia hạn. Web không tự bật, không có lịch đặt trước, không có chat hay giỏ hàng.

## Khung ở trang khách

- Chỉ ở `/`, góc dưới phải, chỉ khi đang live.
- Khung `180×320px`, cách phải 24px, cách đáy 28px.
- Khung nhỏ `120×213px` khi viewport rộng tối đa 720px **hoặc cao tối đa 490px** (để header không che nút X).
  Rộng tối đa 720px thì cách phải 12px và nằm trên thanh đáy.
- Cả khung là một link `https://www.tiktok.com/@andamdaily/live` (`SHOP_TIKTOK_LIVE_URL`), mở tab mới.
  Bấm lúc clip đang chạy cũng sang TikTok. Không có khung xem lớn.
- Nhãn `Đang live`. Clip phát hết một lần, dừng ở hình cuối, mờ đi và hiện `Chúng tôi đang live`, `Vào xem`.
- Clip chưa chạy hết sau **20 giây** nhìn thấy (mạng yếu) thì dừng và hiện lời mời.
- Ẩn tab thì clip dừng ngay trong sự kiện, quay lại thì chạy tiếp. Thời gian ẩn không tính vào 20 giây.
- Không phát clip, hiện lời mời ngay: khách bật giảm chuyển động, trình duyệt chặn cả phát câm, clip lỗi, chưa có clip.
  Nền là ảnh đầu clip. Chưa có clip thì nền đỏ và logo.
- Nút X (vùng chạm 44px) thu khung thành nút tròn `Live` 56px. Bấm nút tròn thì khung mở lại, clip phát từ đầu.
  Nhớ lựa chọn khi chuyển trang. Quên khi sang buổi khác hoặc tải lại trang. Không ghi xuống trình duyệt.
- Có khung hoặc nút tròn thì nút lên đầu trang dời sang trái (`.back-to-top.beside-live`).
- Tiếng Anh: `Live now`, `We're live on TikTok`, `Watch live`.
- Trợ năng: link tên `Chúng tôi đang live, vào xem trên TikTok`; nút `Thu nhỏ khung live`, `Mở lại khung live`,
  `Bật tiếng`, `Tắt tiếng`. Clip và ảnh ẩn với trình đọc màn hình. Khung không tự lấy focus. Thu và mở thì focus
  đi theo nút. Nút loa biến mất lúc đang có focus thì focus về link của khung.

**Tiếng.** Trình duyệt chỉ cho video tự kêu sau khi khách đã bấm trên web, nên:

- Khung thử phát có tiếng trước. Bị chặn thì phát câm ngay, nút loa ở trạng thái tắt.
- Chỉ nút loa (44px, góc dưới phải) bật được tiếng. Bật hay tắt đều tại chỗ, không tua lại. Bấm chỗ khác trên trang
  không làm tiếng bật.
- Mỗi buổi tự phát có tiếng **một lần** trên một trình duyệt, tính khi tiếng phát thật. Về trang chủ lần nữa thì câm.
- Đã tắt loa thì các buổi sau cũng câm, tới khi khách bật lại. Hai tab dùng chung lựa chọn này.
- Bấm sang TikTok, bấm X hoặc ẩn tab thì hết tiếng; việc đó không tính là khách tắt loa.
- Hết clip hoặc clip không có tiếng thì không có nút loa.
- Nhớ trong `localStorage` khóa `memay.live.v1`: `{"sound":"off","heard":"<startsAt>"}`. Nút xóa dữ liệu ở trang bảo mật
  xóa khóa này. Bị chặn hoặc hỏng thì coi như chưa chọn gì.

**Tiết kiệm dữ liệu (26/12).** Máy bật tiết kiệm dữ liệu hoặc báo mạng 2G/3G thì khung chỉ hiện poster, không tải clip, giống
khi bật giảm chuyển động. Trình duyệt không cho biết (Safari, Firefox) thì vẫn phát.

**Đọc trạng thái.** HTML SSR và `GET /home` không chứa trạng thái live. Sau sự kiện `load`, trình duyệt gọi
`GET /api/v1/live`, gọi lại mỗi 60 giây khi tab đang hiện, và gọi ngay khi quay lại tab. Lỗi thì giữ câu trả
lời cũ và không báo khách (không chuyển sang trang mất kết nối). Qua `endsAt` theo giờ server thì khung tự ẩn.
Về lại trang chủ mà câu trả lời cũ đã quá 60 giây thì khung chờ lượt đọc mới xong mới hiện.

## Nút trong admin

Chỉ OWNER. Có trên mọi trang admin, không có ở trang đăng nhập.

| Màn hình | Vị trí |
|---|---|
| Rộng hơn 768px | Trong sidebar, dưới logo, không cuộn theo menu |
| Sidebar thu gọn | Nút tròn; đang live thì nút đỏ, bấm mở bảng nhỏ bên cạnh |
| Tối đa 768px | Trong thanh dính mép trên, cạnh `☰` và logo; thông báo nổi lùi xuống dưới thanh |

- Chưa live: `Bắt đầu live`. Đang live: dòng trạng thái, `Kết thúc`, `+1 giờ`.
- Dòng trạng thái theo TikTok: [bảng ở dưới](#tự-tắt-và-tự-gia-hạn-theo-tiktok). Vừa tự tắt thì hiện `Đã tự tắt HH:mm theo TikTok`, chữ
  xám, tối đa 1 giờ hoặc tới buổi mới; sidebar thu gọn thì nằm trong chữ hiện khi rê chuột.
- Không hỏi xác nhận. Đang chờ server thì khóa nút. Lỗi thì giữ trạng thái cũ và báo
  `Chưa bật được. Thử lại.`, `Chưa tắt được. Thử lại.` hoặc `Chưa thêm giờ được. Thử lại.`
- Trình đọc màn hình nghe thêm câu ẩn `Chưa live`, để biết khi buổi live đã tắt.
- Đọc trạng thái khi mở admin, rồi mỗi 60 giây khi tab đang hiện và có thao tác trong 10 phút gần nhất
  (cùng quy tắc `shared/admin-polling` với Ghi chú nhanh).

## Trang clip `/admin/livestream`

Mục `Livestream` trong sidebar, nhóm `Trang chủ web` (từ 29/12). Có link `Mở phòng live` và nút `+ Thêm clip`.

- Mỗi lần một file MP4/MOV, tối đa 30 MB, từ 5 giây. Tải xong là vào danh sách, không có nút Lưu.
- Tối đa **5 clip**, tính cả clip lỗi. Đủ 5 thì khóa nút và ghi `Xóa bớt để thêm clip mới`.
- Đang tải hiện phần trăm. Đang xử lý thì hỏi lại mỗi 2 giây, tối đa 3 phút. Một lần tải chờ tối đa 180 giây.
- Clip xong có video xem thử đúng bản khách thấy, có tiếng. Clip không có tiếng thì ghi `Không có tiếng`.
- Xóa có hỏi xác nhận, xóa hẳn, không vào Thùng rác.

| Lỗi | Câu hiện ra |
|---|---|
| Quá 30 MB | `Video nặng quá 30 MB. Cắt ngắn hoặc xuất ở 720p rồi thử lại.` |
| Không đọc được | `Không đọc được video này. Chọn file MP4 hoặc MOV khác.` |
| Ngắn quá | `Video ngắn quá. Chọn đoạn từ 5 giây trở lên.` |
| Máy chủ chưa đăng ký recipe hoặc LOCAL tắt | `Máy chủ chưa sẵn sàng nhận video. Cần cập nhật máy xử lý ảnh trước.` |
| Mất mạng, quá giờ, máy chủ lỗi | `Chưa tải được clip. Thử lại; nếu vẫn lỗi, cắt ngắn video hoặc dùng mạng khác.` |

Sau lỗi ở dòng cuối, trang đọc lại danh sách ngay, vì clip có thể đã tới nơi.

## Quy tắc buổi live và clip

- Đang live khi `starts_at ≤ now < ends_at`. Mọi giờ lấy từ database, đọc sau khi khóa dòng `live_state`.
- `Bắt đầu live`: tự tắt sau 3 giờ. `+1 giờ` cộng một giờ, tối đa 12 giờ tính từ `starts_at`.
- Đang live mà bấm bắt đầu lần nữa: nhận lại buổi đang chạy, không đổi giờ, không bốc lại clip.
- Lúc bắt đầu, bốc ngẫu nhiên một clip đã xử lý xong, tránh clip khách thấy ở buổi trước (kể cả clip
  thay thế ở dòng dưới) nếu còn clip khác. Mọi khách thấy cùng một clip trong buổi.
- Buổi không có clip, hoặc clip của buổi bị xóa: dùng clip đã xử lý xong được thêm sớm nhất. Hết clip thì nền đỏ.

## Tự tắt và tự gia hạn theo TikTok

Chỉ chạy khi `MEMAY_LIVE_TIKTOK_USER` có tên tài khoản (không có `@`) và web đang bật live. Để trống là tắt hẳn: không có
request nào, buổi live chạy theo mốc 3 giờ và `+1 giờ`. Gõ sai dạng tên thì cũng tắt, kèm một dòng `ERROR` trong log lúc khởi động.

- Backend gọi `https://www.tiktok.com/api-live/user/room/` (endpoint **không chính thức**), không cookie, không đăng nhập, không theo
  chuyển hướng, tối đa 10 giây và 256 KB. Khách và trình duyệt admin không gọi TikTok.
- Đọc `data.liveRoom.status`: `2` là đang live, `4` là đã tắt. Mọi thứ khác là **không biết**, không dùng để tắt.
- Hỏi ngay khi bắt đầu buổi, rồi mỗi 5 phút. Lần đầu trả lời "đã tắt" thì hỏi lại sau 1 phút. 403/429 thì thôi hỏi hết buổi
  (nhớ trong RAM, backend khởi động lại thì hỏi thêm một lần).

| Tình huống | Hành vi |
|---|---|
| Đã từng thấy live, rồi hai lần liền đều tắt | Kết thúc buổi |
| Chưa từng thấy live | Không tắt trong 1 giờ đầu. Sau đó hai lần liền đều tắt thì kết thúc, trừ khi owner đã bấm `+1 giờ` |
| Đang live, còn dưới 15 phút | Tự thêm 1 giờ, tối đa 12 giờ tính từ `starts_at` |
| Không biết | Không đổi gì |

| Dòng trạng thái | Khi nào |
|---|---|
| `Đang live · theo TikTok` | Đã thấy live trong buổi, câu trả lời rõ gần nhất chưa quá 12 phút |
| `Đang live · chưa thấy trên TikTok` | Chưa thấy live lần nào trong buổi |
| `Đang live · tự tắt HH:mm` | Chưa có câu trả lời rõ, đã quá 12 phút, hoặc tính năng dò đang tắt |

- Tắt live trên TikTok thì khung mất chậm nhất khoảng 7 phút sau. Tắt nhầm thì bấm `Bắt đầu live` lại, thành buổi mới.
- Tự tắt và tự gia hạn ghi log ứng dụng, không ghi audit (`audit_event` bắt buộc có người làm). Câu trả lời không rõ có một
  dòng `WARN` kèm lý do (mã HTTP hoặc loại lỗi), không ghi nội dung TikTok trả về.
- Không giữ khóa hay transaction trong lúc chờ TikTok. Câu trả lời về muộn, khi buổi đã đổi hoặc đã tắt, thì bỏ qua.

## API và dữ liệu

| Method, path (`/api/v1`) | Quyền | Hành vi |
|---|---|---|
| GET `/live` | Khách | `{live, serverNow, startsAt, endsAt, clip:{src, poster, sound}}`, `no-store`. Chưa live: `startsAt`, `endsAt`, `clip` là `null` |
| GET `/live/clips/{id}/video`, `/poster` | Khách | Clip còn trong danh sách và đã xử lý xong, kể cả khi không live; còn lại 404 |
| GET `/admin/live` | OWNER | `{live, serverNow, startsAt, endsAt, canExtend, clipId, clips[], tiktok, autoStoppedAt}`; mọi lệnh ghi trả cùng dạng |
| POST `/admin/live/start` | OWNER | Không body |
| POST `/admin/live/extend` | OWNER | 409 `live_not_running` hoặc `live_hours_limit` |
| POST `/admin/live/stop` | OWNER | Không live thì coi như xong |
| POST `/admin/live/clips?requestKey=` | OWNER | Body là file (không multipart); 202 |
| GET `/admin/live/clips/{id}/video`, `/poster` | OWNER | Xem thử, `no-store` |
| DELETE `/admin/live/clips/{id}` | OWNER | Gỡ ngay; file được dọn ở lượt dọn sau; 404 `live_clip_not_found` |

- `startsAt` là tên của buổi: gia hạn không đổi, bật lại là giá trị mới. `tiktok` là `LIVE`, `NOT_SEEN` hoặc `UNKNOWN`.
- Clip trong `clips[]` có `status` `PROCESSING`, `READY` hoặc `FAILED`, `sound`, kèm `errorCode`.
- Lỗi tải lên: 409 `live_clip_limit`, `request_key_reused`; 413 `live_clip_too_large`; 422 `invalid_image_input`;
  429 `upload_limit`; 503 `live_recipe_unavailable`, `local_media_unavailable`.
  Lỗi xử lý: `invalid_video`, `video_too_short` (không thử lại).
- Gửi lại cùng `requestKey` và cùng file thì không tạo clip thứ hai. Clip đó đã bị xóa thì trả `request_key_reused`,
  trang clip tự gửi lại một lần với key mới.
- Body được nhận xong mới mở transaction, nên đang tải clip vẫn bấm `Bắt đầu live` được.
- Clip công khai `Cache-Control: public, max-age=86400, immutable`, có ETag và `Range` (206) cho Safari.
  Proxy Workers chỉ chuyển `range`, `if-range` cho đường dẫn clip.
- Audit `LIVE`, `target_id=1`: `START`, `EXTEND`, `STOP`, `CLIP_ADD`, `CLIP_DELETE`.
- Bảng: [dữ liệu V58, V59](../context/DATA.md#khung-livestream--v58-v59).

## Recipe `live-v1` trong image worker

- Cùng hàng đợi và worker với ảnh banner. File nằm trong `root/banners/`, `purpose='LIVE'`.
- Đầu vào tối đa 30 MB. `ffprobe`/`ffmpeg` ép `-f mov -protocol_whitelist file`.
- Nhận từ **4,8 giây** (đoạn cắt "5 giây" trên điện thoại hay hụt vài hình). Câu trên màn hình vẫn ghi 5 giây.
- Nén xong mà `640.mp4` ngắn hơn **4 giây** thì báo `invalid_video`: file bị cắt cụt lúc xuất hoặc tải lên vẫn khai đủ
  độ dài và vẫn nén được. Số này nằm trong `video.mjs`, không nằm trong recipe, nên hash `live-v1` không đổi.
- Ra `640.mp4`: tối đa 15 giây đầu, `360×640` (cắt giữa), 30 hình/giây, H.264 `yuv420p`, khoảng 700 kbit/s,
  `faststart`, bỏ metadata. Video có cờ xoay ra đúng chiều. `640.jpg` là hình đầu.
- Tiếng: luồng tiếng đầu tiên, AAC mono 48 kHz 64 kbit/s, đưa về khoảng −16 LUFS để các clip to đều nhau. Clip không có luồng
  tiếng vẫn nhận. Worker dò lại file ra và ghi `sound` vào manifest; worker cũ không ghi thì backend coi là không có tiếng.
- Một job một lúc, giới hạn container 1 CPU, 768 MB. Hủy job thì ffmpeg cũng bị giết theo.
- Đăng ký recipe và rollout: [mục V58, V59](../runbooks/ROLLOUT_CHECKS.md#khung-livestream-ở-trang-chủ-v58-v59).

## Giới hạn đã biết

- Video HDR (iPhone quay HLG) không được tone-map: ra 8-bit, vẫn gắn nhãn màu HDR, có thể nhạt màu. Chưa thử clip thật.
- Proxy Workers chờ backend tối đa 70 giây, nên tải 30 MB cần mạng lên khoảng 5 Mbit/s.
- Rời trang clip thì lần tải đang dở bị hủy, không hỏi trước. Không có nút hủy riêng.
- Chưa thử trên điện thoại thật việc link mở app TikTok hay mở web (trình duyệt, Zalo, Facebook).
- Tắt rồi bật lại trong vòng một nhịp 60 giây: khách đã bấm X vẫn thấy nút tròn.
- Mở lại một tab đã ẩn: clip chạy tiếp trước khi lượt đọc mới về, nên có thể kêu thêm chưa tới một giây khi live vừa tắt.
- TikTok đổi hoặc chặn endpoint thì web về chạy theo mốc giờ, chỉ thấy qua dòng trạng thái và log.
- Rớt sóng TikTok lâu hơn khoảng một phút thì có thể bị coi là đã tắt. Web không tự bật lại.
- Màn hình admin để yên quá 10 phút thì thôi đọc lại, nên vẫn có thể ghi `Đang live · tự tắt HH:mm` sau khi web đã tự tắt,
  tới khi có người chạm vào.
- Bấm chuột giữa vào khung thì clip không tắt tiếng (tab TikTok mở phía sau).
- Màn hình rất thấp (dưới khoảng 420px): ở đầu trang header che nút X, cuộn khoảng 80px là bấm được.
- `serve:ssr` không chuyển `Range`; kiểm Safari ở local bằng `npm run dev:workers`.
- Ngoài phạm vi: đặt lịch live, thông báo cho khách, đếm lượt sang TikTok, cắt video trong admin.

## Code ở đâu

| Phần | Đường dẫn (dưới `code/`) |
|---|---|
| Migration | `backend/src/main/resources/db/migration/V58__home_live.sql`, `V59__live_sound_tiktok.sql` |
| Buổi live, danh sách clip, HTTP | `backend/src/main/java/vn/memay/live/` |
| Hỏi TikTok, nhịp hỏi | `backend/src/main/java/vn/memay/live/TikTokLive.java`, `LiveTikTokCheck.java` |
| Nhận, kiểm, đọc, dọn file clip | `backend/src/main/java/vn/memay/media/` (`HeroBannerMedia`, `LocalImageStore`, `ImageJobService`) |
| Quyền và header cache | `backend/src/main/java/vn/memay/auth/SecurityConfiguration.java` |
| Nén clip | `image-worker/src/video.mjs`, `recipes.mjs` |
| `Range` qua Workers | `frontend/src/worker-runtime.ts` |
| Khung trang chủ, tiếng | `frontend/src/app/features/home/live-frame/` |
| Nút dính và trang clip | `frontend/src/app/features/admin/live/`, `layouts/admin-layout/` |
