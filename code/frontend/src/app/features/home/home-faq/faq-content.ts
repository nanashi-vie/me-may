import { UiLang } from '../../../core/i18n/public-i18n.types';

/** Approved copy (spec HOME-FAQ-01 §2). Change only with the owner's approval. */
export interface FaqItem {
  question: string;
  answerHtml: string;
}

export const FAQ_ANCHOR_ID = 'cau-hoi-thuong-gap';
export const HOME_FAQ_TITLE = 'Mua sách ngoại văn cũ tại Mẹ Mây';
export const HOME_FAQ_INTRO =
  'Mẹ Mây là tiệm sách ngoại văn cũ chọn lọc. Mỗi cuốn trên web là một cuốn có thật trong tiệm và được chụp ảnh thật. Bạn lưu sách yêu thích vào danh sách quan tâm, gửi cho tiệm qua Zalo để xem video tình trạng và chốt giá, rồi nhận sách tận nhà.';

export const HOME_FAQ: readonly FaqItem[] = [
  {
    question: 'Sách ở Mẹ Mây là sách mới hay sách cũ?',
    answerHtml:
      '<p>Phần lớn là sách cũ đã qua sử dụng, mỗi cuốn có tình trạng riêng; tiệm cũng có một số ít sách mới. Ảnh trên web là ảnh chụp chính cuốn đó; trước khi chốt, tiệm gửi video tình trạng thật để bạn xem kỹ.</p>',
  },
  {
    question: 'Giá trên web có phải giá cuối cùng không?',
    answerHtml:
      '<p>Giá trên web là mức tham khảo. Tiệm báo giá chốt từng cuốn khi bạn hỏi mua qua Zalo, kèm phí ship theo bảng ưu đãi vận chuyển.</p>',
  },
  {
    question: 'Làm sao để hỏi mua sách?',
    answerHtml:
      '<ul><li>Bấm biểu tượng trái tim để thêm sách vào <strong>Danh sách quan tâm</strong>.</li><li>Vào Danh sách quan tâm, chọn những cuốn muốn xem video tình trạng thật.</li><li>Bấm <strong>Chuẩn bị nội dung hỏi mua</strong>.</li><li>Bấm <strong>Sao chép nội dung</strong>, rồi <strong>Mở Zalo</strong>, dán và gửi cho hotline của tiệm.</li></ul>',
  },
  {
    question: 'Keep đơn là gì?',
    answerHtml:
      '<p>Keep là nhờ tiệm giữ sách sau khi đã cọc, để bạn gom thêm sách rồi gửi chung một lần. Tiệm giữ đến 14 ngày. Xem chi tiết ở ô <strong>Keep sách 14 ngày</strong> đầu trang.</p>',
  },
  {
    question: 'Phí vận chuyển tính thế nào?',
    answerHtml:
      '<table><thead><tr><th scope="col">Giá trị đơn</th><th scope="col">Phí ship</th></tr></thead><tbody><tr><td>Dưới 150.000đ</td><td>25.000đ</td></tr><tr><td>150.000đ – 300.000đ</td><td>20.000đ</td></tr><tr><td>300.000đ – 500.000đ</td><td>16.000đ</td></tr><tr><td>Trên 500.000đ</td><td>Hỗ trợ 50% phí ship, tối đa 50.000đ</td></tr></tbody></table><p>Áp dụng cho kiện dưới 3kg; mỗi kg vượt thêm tính 6.000đ.</p>',
  },
  {
    question: 'Bao lâu thì nhận được sách?',
    answerHtml:
      '<p>Thời gian giao dự kiến trung bình 1–2 ngày với khu vực miền Nam và 3–5 ngày với các tỉnh thành khác.</p>',
  },
  {
    question: 'Thanh toán bằng cách nào?',
    answerHtml:
      '<p>Đơn giao ngay sau khi chốt: bạn chọn thanh toán toàn bộ khi nhận hàng (COD) hoặc chuyển khoản trước. Đơn keep: cọc 100.000đ để giữ sách (đơn dưới 100.000đ thì cọc bằng tiền sách); số cọc được trừ thẳng vào tổng tiền đơn.</p>',
  },
  {
    question: 'Sách nhận về không đúng tình trạng thì sao?',
    answerHtml: '<p>Bạn liên hệ ngay với tiệm sau khi mở hàng để được giải quyết.</p>',
  },
  {
    question: 'Danh sách quan tâm có cần tài khoản không?',
    answerHtml:
      '<p>Không. Danh sách lưu ngay trên trình duyệt của bạn, không gửi lên máy chủ. Đổi máy, đổi trình duyệt hoặc xoá dữ liệu duyệt web thì danh sách sẽ mất.</p>',
  },
];

export const HOME_FAQ_TITLE_EN = 'Buying Pre-loved Foreign Books at Mẹ Mây';
export const HOME_FAQ_INTRO_EN =
  'Mẹ Mây is a curated pre-loved foreign bookstore. Every listing on our website is an actual copy in stock with real photos. Save your favorite books to your Wishlist, message us on Zalo to see a condition video and confirm final pricing, and receive your books at home.';

export const HOME_FAQ_EN: readonly FaqItem[] = [
  {
    question: 'Are books at Mẹ Mây brand new or pre-loved?',
    answerHtml:
      '<p>Most of our books are pre-loved, each with its own condition; we also carry a small selection of brand-new titles. Photos on the site show the exact copy in stock, and before confirming your order, we send a real-time condition video so you can inspect it carefully.</p>',
  },
  {
    question: 'Is the website price the final price?',
    answerHtml:
      '<p>Website prices are reference estimates. We quote the exact price for each copy when you enquire on Zalo, along with shipping based on our shipping offer tiers.</p>',
  },
  {
    question: 'How do I enquire or order books?',
    answerHtml:
      '<ul><li>Tap the heart icon to add books to your <strong>Wishlist</strong>.</li><li>Open your Wishlist and select the titles you want a condition video for.</li><li>Click <strong>Prepare Enquiry</strong>.</li><li>Click <strong>Copy message</strong>, then <strong>Open Zalo</strong>, paste, and send it to our hotline.</li></ul>',
  },
  {
    question: 'What is an Order Hold (14-Day Book Hold)?',
    answerHtml:
      '<p>An Order Hold lets us reserve your books after a deposit so you can combine picks from livestreams or later orders into one shipment. We hold books for up to 14 days. See the <strong>14-Day Book Hold</strong> box at the top of the page for details.</p>',
  },
  {
    question: 'How is shipping calculated?',
    answerHtml:
      '<table><thead><tr><th scope="col">Order value</th><th scope="col">Shipping fee</th></tr></thead><tbody><tr><td>Under 150,000 VND</td><td>25,000 VND</td></tr><tr><td>150,000 – 300,000 VND</td><td>20,000 VND</td></tr><tr><td>300,000 – 500,000 VND</td><td>16,000 VND</td></tr><tr><td>Over 500,000 VND</td><td>50% off shipping, up to 50,000 VND</td></tr></tbody></table><p>Applies to parcels under 3 kg; each additional kg is 6,000 VND.</p>',
  },
  {
    question: 'How long does delivery take?',
    answerHtml:
      '<p>Estimated delivery is 1–2 days within Southern Vietnam and 3–5 days for other provinces.</p>',
  },
  {
    question: 'What payment methods are accepted?',
    answerHtml:
      '<p>For immediate shipping: choose Cash on Delivery (COD) or bank transfer in advance. For held orders: place a 100,000 VND deposit to reserve your books (or the full book total if under 100,000 VND); the deposit is deducted from your final order total.</p>',
  },
  {
    question: 'What if a book arrives not matching its stated condition?',
    answerHtml: '<p>Please contact us right away after opening your parcel so we can resolve it promptly.</p>',
  },
  {
    question: 'Do I need an account for the Wishlist?',
    answerHtml:
      '<p>No. Your wishlist is stored locally in your browser and is never sent to a server. Switching devices, changing browsers, or clearing browser data will remove the saved list.</p>',
  },
];

export function homeFaqContent(lang: UiLang) {
  return lang === 'en-US'
    ? { title: HOME_FAQ_TITLE_EN, intro: HOME_FAQ_INTRO_EN, items: HOME_FAQ_EN }
    : { title: HOME_FAQ_TITLE, intro: HOME_FAQ_INTRO, items: HOME_FAQ };
}

/** Plain text of an answer for FAQPage JSON-LD (Google accepts few HTML tags there; no tables). */
export function faqPlainText(html: string): string {
  return html
    .replace(/<thead>.*?<\/thead>/gs, '')
    .replace(/<\/td>\s*<td>/g, ': ')
    .replace(/<\/tr>/g, '; ')
    .replace(/<\/(li|p)>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/;\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
