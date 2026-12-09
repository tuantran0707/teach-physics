// Tất cả câu máy đọc trong ứng dụng (trừ câu hỏi Bài 1, nằm ở lessons/questions.js).
// Mỗi câu có một mã (tên file assets/voice/<mã>.mp3) và chữ để tạo giọng đọc.
// Sửa hoặc thêm câu ở đây rồi chạy: npm run voice   (tạo file còn thiếu; cần mạng lúc tạo)
//
// Câu viết ngắn, từ dễ hiểu (dành cho học sinh chậm phát triển trí tuệ).
// - text: chữ hiện trên màn hình (nếu có hiện).
// - say:  cách đọc, khi chữ hiển thị có từ mượn hoặc kí hiệu mà giọng AI đọc sai.
//
// Câu có số được ghép từ nhiều file: ['g1-duoc', 'so-3', 'buoc'] → "Em được / ba / bước."
(() => {
  const LINES = {
    // ---------------------------------------------------------------- chung
    'home-chao': 'Xin chào! Em hãy chạm vào một bài học nhé.',
    'chung-dung': 'Đúng rồi!',
    'chung-sai': 'Chưa đúng.',
    'chung-thu-lai': 'Em thử lại nhé.',
    'chung-gioi-qua': 'Giỏi quá!',
    met: 'mét.',
    buoc: 'bước.',
    niuton: { text: 'N', say: 'niu tơn.' },
    kilogam: { text: 'kg', say: 'ki lô gam.' },

    // ---------------------------------------------------------------- Vật lý · Game 1: Khu vườn trên mây
    'g1-gioi-thieu': 'Giúp Sóc Nâu hái quả và đi tới Hội chợ.',
    'g1-hd-1': 'Bấm nút xúc xắc để biết số bước.',
    'g1-hd-2': 'Bấm mũi tên để chọn đường. Rồi bấm nút Đi.',
    'g1-hd-3': 'Gặp cây có quả, em trả lời câu hỏi để hái quả.',
    'g1-hd-4': 'Hái đủ hai loại quả, rồi đi tới Hội chợ.',
    'g1-ghi-nho': 'Quãng đường là đường Sóc đã đi. Độ dịch chuyển là đoạn thẳng từ Hang tới Hội chợ.',
    'g1-gieo': 'Em bấm nút xúc xắc nhé.',
    'g1-duoc': 'Em được',
    'g1-robot-duoc': 'Robot được',
    'g1-chon-huong': 'Em bấm mũi tên để chọn đường.',
    'g1-bam-di': 'Bấm nút Đi nhé.',
    'g1-ra-ngoai': 'Không đi được. Ra ngoài vườn rồi.',
    'g1-toi-hoi-cho': 'Tới Hội chợ rồi. Bấm nút Đi nhé.',
    'huong-bac': 'Bắc.',
    'huong-nam': 'Nam.',
    'huong-dong': 'Đông.',
    'huong-tay': 'Tây.',
    'g1-cong-dong': 'Cổng chưa mở. Em cần hái đủ hai loại quả.',
    'g1-hai-tao': 'Hái được quả táo!',
    'g1-hai-cam': 'Hái được quả cam!',
    'g1-du-qua': 'Đủ hai loại quả rồi! Đi tới Hội chợ nào.',
    'g1-chua-hai': 'Chưa hái được. Em thử cây khác nhé.',
    'g1-bun': 'Ôi! Vũng bùn. Mất lượt.',
    'g1-gai': 'Ôi! Bụi gai. Mất lượt.',
    'g1-ho': 'Ôi! Hố sâu. Mất lượt.',
    'g1-luot-soc': 'Đến lượt Sóc Nâu.',
    'g1-luot-soc-2': 'Đến lượt Sóc Vàng.',
    'g1-luot-robot': 'Đến lượt Robot.',
    'g1-thang-soc': 'Sóc Nâu thắng rồi! Giỏi quá!',
    'g1-thang-soc-2': 'Sóc Vàng thắng rồi! Giỏi quá!',
    'g1-thang-robot': 'Robot thắng rồi. Lần sau cố lên nhé!',
    'g1-kq-quang-duong': 'Quãng đường là',
    'g1-kq-dich-chuyen': 'Độ dịch chuyển là khoảng',
    'g1-kq-van-toc': 'Vận tốc bằng độ dịch chuyển chia cho thời gian.',
    'g1-xem-lai': 'Đường màu xanh là quãng đường. Mũi tên tím là độ dịch chuyển.',

    // ---------------------------------------------------------------- Vật lý · Game 2: Lực và gia tốc (a = F/m)
    'g2-gioi-thieu': 'Kéo cảm biến lực để xe tải chạy. Xem xe nào chạy nhanh hơn.',
    'g2-hd-1': 'Phần một: kéo nhẹ cho xe ở trên, kéo mạnh cho xe ở dưới.',
    'g2-hd-2': 'Phần hai: đặt vật nặng lên xe ở dưới, rồi kéo một lần cho cả hai xe.',
    'g2-hd-3': 'Bấm nút Chạy. Xem xe nào nhanh hơn.',
    'g2-p1-buoc-1': { text: 'Xe ở trên: kéo NHẸ cảm biến (dưới 30 N), rồi thả tay.', say: 'Xe ở trên. Em kéo nhẹ cảm biến, dưới ba mươi niu tơn, rồi thả tay.' },
    'g2-p1-buoc-2': { text: 'Xe ở dưới: kéo MẠNH cảm biến (trên 30 N), rồi thả tay.', say: 'Xe ở dưới. Em kéo mạnh cảm biến, trên ba mươi niu tơn, rồi thả tay.' },
    'g2-manh-qua': 'Mạnh quá rồi. Em kéo nhẹ thôi nhé.',
    'g2-yeu-qua': 'Chưa đủ mạnh. Em kéo mạnh hơn nhé.',
    'g2-luc-la': 'Lực kéo là',
    'g2-tot': 'Tốt lắm!',
    'g2-bam-chay': 'Bấm nút Chạy nào!',
    'g2-p1-ket-qua': 'Xe ở dưới chạy nhanh hơn, vì lực kéo lớn hơn.',
    'g2-p1-ket-luan': 'Cùng khối lượng. Lực lớn thì gia tốc lớn. Lực bé thì gia tốc bé.',
    'g2-p2-buoc-1': 'Em kéo vật nặng, đặt lên xe ở dưới.',
    'g2-p2-buoc-2': 'Em kéo cảm biến một lần, rồi thả tay. Hai xe có cùng lực kéo.',
    'g2-dat-vat-sai': 'Đặt vật nặng lên xe ở dưới nhé.',
    'g2-p2-ket-qua': 'Xe ở trên chạy nhanh hơn, vì xe ở trên nhẹ hơn.',
    'g2-p2-ket-luan': 'Cùng lực kéo. Xe nhẹ thì gia tốc lớn. Xe nặng thì gia tốc bé.',
    'g2-sang-phan-2': 'Bây giờ sang phần hai nhé.',

    // ---------------------------------------------------------------- Toán · Tập hợp
    'toan-gioi-thieu': 'Mỗi hình thuộc một tập hợp. Em hãy kéo vào đúng vòng tròn nhé.',
    'toan-hd-1': 'Chạm vào hình để nghe tên.',
    'toan-hd-2': 'Kéo hình vào đúng vòng tròn: hoa, quả, con vật, đồ vật.',
    'toan-hd-3': 'Xếp hết các hình là xong bài.',
    'toan-tap-hop-hoa': 'Tập hợp hoa.',
    'toan-tap-hop-qua': 'Tập hợp quả.',
    'toan-tap-hop-con-vat': 'Tập hợp con vật.',
    'toan-tap-hop-do-vat': 'Tập hợp đồ vật.',
    'toan-thuoc-hoa': 'thuộc tập hợp hoa.',
    'toan-thuoc-qua': 'thuộc tập hợp quả.',
    'toan-thuoc-con-vat': 'thuộc tập hợp con vật.',
    'toan-thuoc-do-vat': 'thuộc tập hợp đồ vật.',
    'toan-xong': 'Giỏi quá! Em đã xếp xong bốn tập hợp.',
    'toan-ten-hoa-hong': 'Hoa hồng.',
    'toan-ten-hoa-huong-duong': 'Hoa hướng dương.',
    'toan-ten-hoa-cuc': 'Hoa cúc.',
    'toan-ten-qua-tao': 'Quả táo.',
    'toan-ten-qua-chuoi': 'Quả chuối.',
    'toan-ten-qua-dua-hau': 'Quả dưa hấu.',
    'toan-ten-con-cho': 'Con chó.',
    'toan-ten-con-meo': 'Con mèo.',
    'toan-ten-con-ca': 'Con cá.',
    'toan-ten-cai-ghe': 'Cái ghế.',
    'toan-ten-dong-ho': 'Đồng hồ.',
    'toan-ten-but-chi': 'Bút chì.',

    // ---------------------------------------------------------------- Hóa học · Cấu tạo nguyên tử
    'hoa-gioi-thieu': 'Nguyên tử có hạt nhân ở giữa và lớp vỏ ở ngoài. Em hãy xây nguyên tử nhé.',
    'hoa-hd-1': { text: 'Proton (đỏ) và neutron (xám): kéo vào hạt nhân ở giữa.', say: 'Prô tôn màu đỏ và nơ trôn màu xám, kéo vào hạt nhân ở giữa.' },
    'hoa-hd-2': { text: 'Electron (xanh): kéo ra lớp vỏ bên ngoài.', say: 'E lếch trôn màu xanh, kéo ra lớp vỏ bên ngoài.' },
    'hoa-hd-3': 'Kéo đủ số hạt là xây xong nguyên tử.',
    'hoa-ten-proton': { text: 'Proton mang điện dương.', say: 'Prô tôn. Mang điện dương.' },
    'hoa-ten-neutron': { text: 'Neutron không mang điện.', say: 'Nơ trôn. Không mang điện.' },
    'hoa-ten-electron': { text: 'Electron mang điện âm.', say: 'E lếch trôn. Mang điện âm.' },
    'hoa-dung-hat-nhan': 'Đúng rồi! Ở trong hạt nhân.',
    'hoa-dung-vo': 'Đúng rồi! Ở lớp vỏ.',
    'hoa-sai-proton': { text: 'Chưa đúng. Proton ở trong hạt nhân, ở giữa.', say: 'Chưa đúng. Prô tôn ở trong hạt nhân, ở giữa.' },
    'hoa-sai-neutron': { text: 'Chưa đúng. Neutron ở trong hạt nhân, ở giữa.', say: 'Chưa đúng. Nơ trôn ở trong hạt nhân, ở giữa.' },
    'hoa-sai-electron': { text: 'Chưa đúng. Electron ở lớp vỏ, bên ngoài.', say: 'Chưa đúng. E lếch trôn ở lớp vỏ, bên ngoài.' },
    'hoa-du-roi': 'Đủ hạt này rồi. Không cần thêm nữa.',
    'hoa-xay-hidro': { text: 'Xây nguyên tử Hydrogen: 1 proton, 1 electron.', say: 'Hãy xây nguyên tử Hai đrờ jần: một prô tôn, một e lếch trôn.' },
    'hoa-xay-heli': { text: 'Xây nguyên tử Helium: 2 proton, 2 neutron, 2 electron.', say: 'Hãy xây nguyên tử Hi li ầm: hai prô tôn, hai nơ trôn, hai e lếch trôn.' },
    'hoa-xay-liti': { text: 'Xây nguyên tử Lithium: 3 proton, 4 neutron, 3 electron.', say: 'Hãy xây nguyên tử Li thi ầm: ba prô tôn, bốn nơ trôn, ba e lếch trôn.' },
    'hoa-xong-hidro': { text: 'Giỏi quá! Em đã xây xong nguyên tử Hydrogen.', say: 'Giỏi quá! Em đã xây xong nguyên tử Hai đrờ jần.' },
    'hoa-xong-heli': { text: 'Em đã xây xong nguyên tử Helium. Giỏi quá!', say: 'Em đã xây xong nguyên tử Helium. Giỏi quá!' },
    'hoa-xong-liti': { text: 'Giỏi quá! Em đã xây xong nguyên tử Lithium.', say: 'Giỏi quá! Em đã xây xong nguyên tử Li thi ầm.' },
    'hoa-ket-luan': { text: 'Số proton bằng số electron, nên nguyên tử không mang điện.', say: 'Số prô tôn bằng số e lếch trôn, nên nguyên tử không mang điện.' },
    'hoa-xong-het': 'Em đã xây xong cả ba nguyên tử. Giỏi lắm!'
  };

  // Số đếm 0–60 (đọc số bước, số mét, số niu tơn).
  const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  function numberWords(n) {
    if (n < 10) return DIGITS[n];
    const tens = Math.floor(n / 10);
    const unit = n % 10;
    const head = tens === 1 ? 'mười' : `${DIGITS[tens]} mươi`;
    if (!unit) return head;
    if (unit === 5) return `${head} lăm`;
    if (unit === 1 && tens > 1) return `${head} mốt`;
    if (unit === 4 && tens > 1) return `${head} tư`;
    return `${head} ${DIGITS[unit]}`;
  }
  const MAX_NUMBER = 60;
  for (let n = 0; n <= MAX_NUMBER; n++) LINES[`so-${n}`] = numberWords(n);

  function text(id) {
    const line = LINES[id];
    return typeof line === 'string' ? line : line?.text || '';
  }
  function say(id) {
    const line = LINES[id];
    return typeof line === 'string' ? line : line?.say || line?.text || '';
  }
  // Mã file số, giới hạn trong khoảng đã thu sẵn.
  function number(n) {
    return `so-${Math.max(0, Math.min(MAX_NUMBER, Math.round(Number(n) || 0)))}`;
  }

  const api = { LINES, text, say, number, MAX_NUMBER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.VoiceLines = api;
})();
