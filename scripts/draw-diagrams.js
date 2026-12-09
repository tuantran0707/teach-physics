// Vẽ lại các sơ đồ khối và lưu đồ trong docs/so-do/ (PNG nền trắng, nét đen, mũi tên vuông góc).
//   npm run diagrams
// Mỗi hình khai báo bằng tọa độ (đơn vị px, ảnh xuất ra gấp đôi cho nét). Sửa giải thuật thì sửa
// hình tương ứng ở cuối file rồi chạy lại lệnh trên.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const OUT = path.join(__dirname, '..', 'docs', 'so-do');
const FONT = "'Segoe UI', 'Noto Sans', 'DejaVu Sans', Arial, sans-serif";
const INK = '#1f2933';
const SKEW = 22;   // độ nghiêng hình bình hành
const LINE_H = 20; // khoảng cách dòng chữ

// ------------------------------------------------------------------ khối
const lineCount = (text) => String(text).split('\n').length;
const T = (id, x, y, text, w = 190) => ({ id, type: 'terminal', x, y, w, h: 46, text, bold: true });
const P = (id, x, y, text, w = 240, h) => ({ id, type: 'process', x, y, w, h: h || (lineCount(text) > 1 ? 64 : 50), text });
const IO = (id, x, y, text, w = 250, h) => ({ id, type: 'io', x, y, w, h: h || (lineCount(text) > 1 ? 64 : 50), text });
const SUB = (id, x, y, text, w = 250, h) => ({ id, type: 'sub', x, y, w, h: h || (lineCount(text) > 1 ? 64 : 50), text });
const D = (id, x, y, text, w = 240, h) => ({ id, type: 'decision', x, y, w, h: h || (lineCount(text) > 1 ? 96 : 80), text });
const C = (id, x, y, text) => ({ id, type: 'connector', x, y, w: 38, h: 38, text });
const B = (id, x, y, text, w = 220, h = 60, title = false) => ({ id, type: 'block', x, y, w, h, text, titleBold: title });
const G = (x1, y1, x2, y2, title) => ({ type: 'group', x1, y1, x2, y2, title });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function textSvg(node) {
  const lines = String(node.text).split('\n');
  const top = node.y - ((lines.length - 1) * LINE_H) / 2;
  return lines.map((line, i) => {
    const bold = node.bold || (node.titleBold && i === 0);
    return `<text x="${node.x}" y="${top + i * LINE_H}" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="${bold ? 700 : 400}">${esc(line)}</text>`;
  }).join('');
}

function shapeSvg(n) {
  const l = n.x - n.w / 2, r = n.x + n.w / 2, t = n.y - n.h / 2, b = n.y + n.h / 2;
  const stroke = `fill="#fff" stroke="${INK}" stroke-width="1.6"`;
  switch (n.type) {
    case 'terminal': return `<rect x="${l}" y="${t}" width="${n.w}" height="${n.h}" rx="${n.h / 2}" ${stroke}/>`;
    case 'process': case 'block': return `<rect x="${l}" y="${t}" width="${n.w}" height="${n.h}" ${stroke}/>`;
    case 'sub': return `<rect x="${l}" y="${t}" width="${n.w}" height="${n.h}" ${stroke}/><path d="M${l + 12} ${t}V${b}M${r - 12} ${t}V${b}" stroke="${INK}" stroke-width="1.6"/>`;
    case 'io': return `<path d="M${l + SKEW} ${t}H${r}L${r - SKEW} ${b}H${l}Z" ${stroke}/>`;
    case 'decision': return `<path d="M${n.x} ${t}L${r} ${n.y}L${n.x} ${b}L${l} ${n.y}Z" ${stroke}/>`;
    case 'connector': return `<circle cx="${n.x}" cy="${n.y}" r="${n.w / 2}" ${stroke}/>`;
    default: throw new Error(n.type);
  }
}

// Điểm nối trên cạnh khối: "id.side" hoặc "id.side+20" (dời dọc theo cạnh), hoặc tọa độ [x, y].
function anchor(nodes, spec) {
  if (Array.isArray(spec)) return { p: spec, side: null };
  const [, id, side, off] = spec.match(/^([\w-]+)\.(top|bottom|left|right)([+-]\d+)?$/);
  const n = nodes[id];
  if (!n) throw new Error(`không có khối ${id}`);
  const d = Number(off || 0);
  const inset = n.type === 'io' ? SKEW / 2 : 0;
  const p = {
    top: [n.x + d, n.y - n.h / 2], bottom: [n.x + d, n.y + n.h / 2],
    left: [n.x - n.w / 2 + inset, n.y + d], right: [n.x + n.w / 2 - inset, n.y + d]
  }[side];
  return { p, side };
}

function route(a, b, via) {
  if (via) return [a.p, ...via, b.p];
  const [ax, ay] = a.p, [bx, by] = b.p;
  if (ax === bx || ay === by) return [a.p, b.p];
  const vertical = (s) => s === 'top' || s === 'bottom';
  if (vertical(a.side) && !vertical(b.side)) return [a.p, [ax, by], b.p];
  if (!vertical(a.side) && vertical(b.side)) return [a.p, [bx, ay], b.p];
  if (vertical(a.side)) { const m = (ay + by) / 2; return [a.p, [ax, m], [bx, m], b.p]; }
  const m = (ax + bx) / 2; return [a.p, [m, ay], [m, by], b.p];
}

function labelSvg(points, label) {
  if (!label) return '';
  const opt = typeof label === 'string' ? { text: label } : label;
  const branch = opt.text === 'Đ' || opt.text === 'S';
  if (branch && !opt.at) {
    // Nhãn Đ/S đặt sát điểm ra khỏi hình thoi.
    const [[x1, y1], [x2, y2]] = points;
    const x = x1 === x2 ? x1 + 13 : x1 + Math.sign(x2 - x1) * 20;
    const y = x1 === x2 ? y1 + Math.sign(y2 - y1) * 17 : y1 - 11;
    return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700">${opt.text}</text>`;
  }
  // Nhãn đường truyền: giữa đoạn dài nhất, có nền trắng (đoạn dọc) hoặc nằm trên/dưới (đoạn ngang).
  let best = 0, len = -1;
  for (let i = 0; i < points.length - 1; i += 1) {
    const l = Math.abs(points[i + 1][0] - points[i][0]) + Math.abs(points[i + 1][1] - points[i][1]);
    if (l > len) { len = l; best = i; }
  }
  const [[x1, y1], [x2, y2]] = [points[best], points[best + 1]];
  let x = (x1 + x2) / 2 + (opt.dx || 0), y = (y1 + y2) / 2 + (opt.dy || 0);
  const lines = opt.text.split('\n');
  const horizontal = y1 === y2;
  if (horizontal && opt.side !== 'over') y += opt.side === 'below' ? 14 + (lines.length - 1) * 9 : -14 - (lines.length - 1) * 9;
  const width = Math.max(...lines.map((s) => s.length)) * 8.6 + 12;
  const height = lines.length * LINE_H + 4;
  const bg = !horizontal || opt.side === 'over' ? `<rect x="${x - width / 2}" y="${y - height / 2}" width="${width}" height="${height}" fill="#fff"/>` : '';
  const top = y - ((lines.length - 1) * LINE_H) / 2;
  return bg + lines.map((s, i) => `<text x="${x}" y="${top + i * LINE_H}" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700">${esc(s)}</text>`).join('');
}

function render(fig) {
  const nodes = Object.fromEntries(fig.nodes.filter((n) => n.id).map((n) => [n.id, n]));
  const groups = fig.nodes.filter((n) => n.type === 'group').map((g) => `
    <rect x="${g.x1}" y="${g.y1}" width="${g.x2 - g.x1}" height="${g.y2 - g.y1}" fill="#f3f5f8" stroke="#6b7785" stroke-width="1.4" stroke-dasharray="7 5"/>
    <text x="${g.x1 + 14}" y="${g.y1 + 20}" font-size="15" font-weight="700" dominant-baseline="central">${esc(g.title)}</text>`).join('');
  const edges = fig.edges.map(([from, to, opt = {}]) => {
    const points = route(anchor(nodes, from), anchor(nodes, to), opt.via);
    const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
    const end = opt.arrow === false ? '' : ' marker-end="url(#arrow)"';
    const start = opt.both ? ' marker-start="url(#arrow-back)"' : '';
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.6"${end}${start}/>` + labelSvg(points, opt.label);
  }).join('');
  const shapes = fig.nodes.filter((n) => n.id).map((n) => shapeSvg(n) + textSvg(n)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${fig.w}" height="${fig.h}" viewBox="0 0 ${fig.w} ${fig.h}" font-family="${FONT}" fill="${INK}">
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9Z" fill="${INK}"/></marker>
      <marker id="arrow-back" viewBox="0 0 10 10" refX="0" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M10 1L0 5L10 9Z" fill="${INK}"/></marker>
    </defs>
    <rect width="100%" height="100%" fill="#fff"/>${groups}${edges}${shapes}</svg>`;
}

// ------------------------------------------------------------------ các hình
const FIGURES = [];

// Hình 1. Sơ đồ khối tổng quát
FIGURES.push({
  file: 'hinh-1-so-do-khoi-tong-quat.png', w: 1000, h: 500,
  nodes: [
    G(25, 18, 505, 150, 'KHỐI ĐO LỰC'),
    B('fsr', 145, 95, 'Cảm biến lực\nFSR402', 200, 60),
    B('esp', 385, 95, 'Vi điều khiển\nESP32 (1)', 200, 60),
    B('pi', 385, 265, 'KHỐI XỬ LÝ TRUNG TÂM\nRaspberry Pi 3B', 250, 60, true),
    B('psu', 120, 265, 'KHỐI NGUỒN\nAdapter 5 V – 2,5 A', 200, 60, true),
    B('disp', 820, 265, 'KHỐI HIỂN THỊ\nMàn hình cảm ứng 7 inch', 250, 60, true),
    B('spk', 820, 390, 'KHỐI ÂM THANH\nLoa', 220, 60, true),
    B('mic', 385, 445, 'KHỐI THU ÂM\nMicro USB', 220, 60, true)
  ],
  edges: [
    ['fsr.right', 'esp.left'],
    ['esp.bottom', 'pi.top', { label: 'UART qua USB' }],
    ['psu.right', 'pi.left'],
    ['pi.right-12', 'disp.left-12', { label: 'HDMI' }],
    ['disp.left+12', 'pi.right+12', { label: { text: 'USB (cảm ứng)', side: 'below' } }],
    ['pi.bottom+90', 'spk.left', { label: 'Âm thanh' }],
    ['mic.top', 'pi.bottom', { label: 'USB (giọng nói)' }]
  ]
});

// Hình 2. Sơ đồ khối phần mềm
FIGURES.push({
  file: 'hinh-2-so-do-khoi-phan-mem.png', w: 1080, h: 860,
  nodes: [
    B('esp', 850, 48, 'Cảm biến lực\nESP32 (1)', 220, 56),
    B('mic', 250, 48, 'Micro USB', 200, 44),
    B('stt', 520, 132, 'speech/stt_server.py\nVosk · arecord', 270, 56, true),
    G(40, 188, 1040, 380, 'TIẾN TRÌNH CHÍNH · main.js'),
    B('ser', 850, 255, 'Đọc và phân tích\ncổng nối tiếp', 230, 56),
    B('sttm', 520, 255, 'Quản lý tiến trình\nnhận giọng nói', 250, 56),
    B('win', 190, 255, 'Cửa sổ · chế độ nhẹ', 230, 48),
    B('ipc', 520, 345, 'Điều phối sự kiện cảm biến, giọng nói\nvà lệnh IPC', 390, 52),
    B('pre', 520, 455, 'LỚP TRUNG GIAN · preload.js\nwindow.physicsBridge', 340, 56, true),
    G(40, 530, 1040, 840, 'GIAO DIỆN'),
    B('app', 520, 600, 'app.js\nTrang chủ · chọn bài · hướng dẫn', 320, 56, true),
    B('l1', 160, 710, 'Game 1\ndisplacement.js', 200, 56, true),
    B('l2', 400, 710, 'Game 2\nnewton.js', 200, 56, true),
    B('l3', 640, 710, 'Tập hợp\nsets.js', 200, 56, true),
    B('l4', 880, 710, 'Nguyên tử\natom.js', 200, 56, true),
    B('kit', 520, 805, 'Dùng chung: voice.js · voice-lines.js · drag.js · voice-answer.js', 840, 40)
  ],
  edges: [
    ['esp.bottom', 'ser.top', { label: 'USB' }],
    ['mic.bottom', 'stt.top'],
    ['stt.bottom', 'sttm.top', { both: true, label: { text: 'JSON từng dòng', dy: -14 } }],
    ['ser.bottom', 'ipc.right'],
    ['sttm.bottom', 'ipc.top'],
    ['win.right', 'ipc.left', { both: true, label: 'IPC' }],
    ['ipc.bottom', 'pre.top', { both: true, label: 'IPC' }],
    ['pre.bottom', 'app.top', { both: true }],
    ['app.bottom', 'l1.top'], ['app.bottom', 'l2.top'], ['app.bottom', 'l3.top'], ['app.bottom', 'l4.top'],
    ['l1.bottom', 'kit.top-360'], ['l2.bottom', 'kit.top-120'], ['l3.bottom', 'kit.top+120'], ['l4.bottom', 'kit.top+360']
  ]
});

// Hình 3. Lưu đồ một lượt chơi Game 1
{
  const MX = 400, LX = 140, RX = 700;
  FIGURES.push({
    file: 'hinh-3-luu-do-game-1.png', w: 900, h: 1665,
    nodes: [
      T('start', MX, 40, 'BẮT ĐẦU'),
      P('init', MX, 125, 'Sinh bản đồ hợp lệ 7 × 5\nkhởi tạo ván chơi'),
      IO('roll', MX, 215, 'Gieo xúc xắc: n bước'), C('a1', RX, 215, 'A'),
      D('turn', MX, 315, 'Lượt của Robot?', 220),
      P('bfs', LX, 420, 'Tìm đường ngắn nhất\n(BFS)', 210),
      IO('pick', RX, 420, 'Học sinh bấm mũi tên\nchọn hướng đi', 240),
      D('enough', RX, 530, 'Đủ n bước hoặc\ntới Hội chợ?', 240),
      C('b1', MX, 530, 'B'),
      D('gate', MX, 705, 'Ô tiếp theo là Hội chợ\nmà chưa đủ 2 loại quả?', 320, 100), C('c1', RX, 705, 'C'),
      P('step', MX, 825, 'Đi 1 ô\ns = s + 1 m'),
      D('fruit', MX, 925, 'Ô có quả chưa hái?', 250, 84),
      IO('ask', RX, 925, 'Đọc câu hỏi; học sinh\nchạm hoặc nói đáp án', 270),
      D('right', RX, 1030, 'Trả lời đúng?', 200),
      P('basket', RX, 1120, 'Bỏ quả vào giỏ', 210),
      D('win', MX, 1205, 'Tới Hội chợ và\nđủ 2 loại quả?', 240),
      IO('result', LX, 1205, 'Hiện bảng kết quả\ns, d, v', 220), T('end', LX, 1300, 'KẾT THÚC'),
      D('hazard', MX, 1325, 'Gặp bùn, gai, hố?', 240), C('c2', RX, 1325, 'C'),
      D('more', MX, 1435, 'Còn bước đi?', 200), C('b2', 210, 1435, 'B'),
      P('next', MX, 1535, 'Chuyển lượt'), C('c3', RX, 1535, 'C'),
      C('a2', MX, 1620, 'A')
    ],
    edges: [
      ['start.bottom', 'init.top'], ['init.bottom', 'roll.top'], ['a1.left', 'roll.right'], ['roll.bottom', 'turn.top'],
      ['turn.left', 'bfs.top', { label: 'Đ' }], ['turn.right', 'pick.top', { label: 'S' }],
      ['pick.bottom', 'enough.top'],
      ['enough.right', 'pick.right', { label: 'S', via: [[RX + 160, 530], [RX + 160, 420]] }],
      ['bfs.bottom', [MX, 625], { arrow: false, via: [[LX, 625]] }],
      ['enough.bottom', [MX, 625], { arrow: false, label: 'Đ', via: [[RX, 625]] }],
      ['b1.bottom', 'gate.top'],
      ['gate.right', 'c1.left', { label: 'Đ' }], ['gate.bottom', 'step.top', { label: 'S' }],
      ['step.bottom', 'fruit.top'],
      ['fruit.right', 'ask.left', { label: 'Đ' }], ['fruit.bottom', 'win.top', { label: 'S' }],
      ['ask.bottom', 'right.top'],
      ['right.left', [MX, 1030], { label: 'S' }], ['right.bottom', 'basket.top', { label: 'Đ' }],
      ['basket.bottom', 'win.right'],
      ['win.left', 'result.right', { label: 'Đ' }], ['result.bottom', 'end.top'],
      ['win.bottom', 'hazard.top', { label: 'S' }],
      ['hazard.right', 'c2.left', { label: 'Đ' }], ['hazard.bottom', 'more.top', { label: 'S' }],
      ['more.left', 'b2.right', { label: 'Đ' }], ['more.bottom', 'next.top', { label: 'S' }],
      ['c3.left', 'next.right'], ['next.bottom', 'a2.top']
    ]
  });
}

// Hình 4. Lưu đồ trả lời câu hỏi bằng giọng nói
{
  const MX = 360, RX = 660;
  FIGURES.push({
    file: 'hinh-4-luu-do-tra-loi-bang-giong-noi.png', w: 860, h: 1170,
    nodes: [
      T('start', MX, 40, 'BẮT ĐẦU'),
      IO('show', MX, 125, 'Hiện câu hỏi và đáp án'),
      P('speak', MX, 215, 'Tắt micro\nloa đọc câu hỏi, đáp án', 260),
      P('wait', MX, 305, 'Loa đọc xong: chờ 0,6 s', 260),
      P('on', MX, 395, 'Bật micro\nbỏ 0,3 s âm thanh đầu', 260),
      IO('listen', MX, 495, 'Nghe câu nói (Vosk), chỉ chọn\ntrong các cụm từ của câu hỏi', 300),
      D('busy', MX, 600, 'Loa đang phát?', 220),
      P('drop', RX, 600, 'Bỏ kết quả', 180),
      D('conf', MX, 710, 'Độ tin cậy ≥ 0,6?', 240, 84),
      D('match', MX, 825, 'Khớp đúng một\nđáp án?', 220),
      IO('unclear', RX, 825, 'Hiện “chưa rõ”\nmời nói lại', 220),
      P('choose', MX, 935, 'Chọn đáp án đó\n(như khi chạm)'),
      IO('answer', MX, 1030, 'Tắt micro, loa đọc\n“Chính xác” / “Chưa đúng”', 280),
      T('end', MX, 1120, 'KẾT THÚC')
    ],
    edges: [
      ['start.bottom', 'show.top'], ['show.bottom', 'speak.top'], ['speak.bottom', 'wait.top'], ['wait.bottom', 'on.top'],
      ['on.bottom', 'listen.top'], ['listen.bottom', 'busy.top'],
      ['busy.right', 'drop.left', { label: 'Đ' }], ['drop.top', 'listen.right'],
      ['busy.bottom', 'conf.top', { label: 'S' }],
      ['conf.right', 'unclear.top', { label: 'S' }], ['conf.bottom', 'match.top', { label: 'Đ' }],
      ['match.right', 'unclear.left', { label: 'S' }],
      ['unclear.right', 'listen.right', { via: [[RX + 160, 825], [RX + 160, 495]] }],
      ['match.bottom', 'choose.top', { label: 'Đ' }], ['choose.bottom', 'answer.top'], ['answer.bottom', 'end.top']
    ]
  });
}

// Hình 5. Lưu đồ đo lực trên ESP32 (1)
{
  const MX = 300, RX = 610;
  FIGURES.push({
    file: 'hinh-5-luu-do-do-luc-esp32.png', w: 760, h: 1085,
    nodes: [
      T('start', MX, 40, 'BẮT ĐẦU'),
      P('init', MX, 130, 'Khởi tạo ADC 12 bit\nUART 115200 baud', 280),
      P('wait', MX, 225, 'Chờ chu kỳ 200 ms', 280), C('a1', RX - 40, 225, 'A'),
      IO('read', MX, 320, 'Đọc ADC (0–4095) 16 lần\nlấy giá trị trung bình', 290),
      P('conv', MX, 420, 'ADC ≤ 20: 0 N; ADC ≥ 4090: 60 N\nỞ giữa: F = (ADC − 20) / (4090 − 20) × 60', 390, 72),
      P('ema', MX, 515, 'F₁ = F₁ + 0,3 × (F − F₁)', 280),
      D('zero', MX, 620, 'F = 0 và F₁ < 3 N?', 290, 84), P('z', RX, 620, 'F₁ = 0', 180),
      D('dead', MX, 745, '|F₁ − F₂| ≥ 3 N?', 250, 84),
      P('round', MX, 855, 'F₂ = F₁\nlàm tròn 0,5 N', 280),
      IO('send', MX, 950, 'Gửi UART: value:F₂ N', 290),
      C('a2', MX, 1040, 'A')
    ],
    edges: [
      ['start.bottom', 'init.top'], ['init.bottom', 'wait.top'], ['a1.left', 'wait.right'], ['wait.bottom', 'read.top'],
      ['read.bottom', 'conv.top'], ['conv.bottom', 'ema.top'], ['ema.bottom', 'zero.top'],
      ['zero.right', 'z.left', { label: 'Đ' }], ['zero.bottom', 'dead.top', { label: 'S' }],
      ['z.bottom', 'dead.right'],
      ['dead.left', 'send.left', { label: 'S', via: [[50, 745], [50, 950]] }], ['dead.bottom', 'round.top', { label: 'Đ' }],
      ['round.bottom', 'send.top'], ['send.bottom', 'a2.top']
    ]
  });
}

// Hình 6. Lưu đồ Game 2: Lực và gia tốc (bên phải là chương trình con "Đo một lần kéo")
{
  const MX = 300, RX = 610, SX = 960;
  FIGURES.push({
    file: 'hinh-6-luu-do-game-2.png', w: 1160, h: 1400,
    nodes: [
      T('start', MX, 40, 'BẮT ĐẦU'),
      IO('p1', MX, 125, 'Loa: kéo NHẸ cho xe trên\n(≤ 30 N)', 280),
      SUB('m1', MX, 225, 'Đo một lần kéo → Fmax', 260),
      D('c1', MX, 330, 'Fmax ≤ 30 N?', 220), IO('w1', RX, 330, 'Loa: Mạnh quá!\nKéo nhẹ thôi', 220),
      P('f1', MX, 425, 'F xe trên = Fmax', 260),
      IO('p2', MX, 515, 'Loa: kéo MẠNH cho xe dưới\n(trên 30 N)', 290),
      SUB('m2', MX, 610, 'Đo một lần kéo → Fmax', 260),
      D('c2', MX, 715, 'Fmax > 30 N?', 220), IO('w2', RX, 715, 'Loa: Chưa đủ mạnh!\nKéo mạnh hơn', 230),
      P('f2', MX, 810, 'F xe dưới = Fmax', 260),
      IO('run', MX, 905, 'Học sinh bấm Chạy', 250),
      P('acc', MX, 1000, 'a = F : m cho từng xe\nhai xe chạy nhanh dần đều', 270),
      IO('show', MX, 1100, 'Hiện NHANH / CHẬM\nloa đọc kết luận', 260),
      D('done', MX, 1205, 'Vừa xong\nphần 1?', 220), P('restart', MX, 1320, 'Bấm “Làm lại phần 1”', 250),
      IO('weight', RX, 1205, 'Đặt vật nặng lên xe dưới\nm = 2 + 2 = 4 kg', 270),
      SUB('m3', RX, 1100, 'Đo một lần kéo → Fmax', 260),
      P('f3', RX, 905, 'F hai xe = Fmax', 230),

      T('s0', SX, 40, 'ĐO MỘT LẦN KÉO', 220),
      IO('s1', SX, 125, 'Nhận lực F', 200),
      D('s2', SX, 225, 'F ≥ 3 N?', 180, 76),
      P('s3', SX, 320, 'Fmax = F', 220),
      IO('s4', SX, 410, 'Nhận lực F', 200),
      P('s5', SX, 500, 'Fmax = số lớn hơn\ncủa Fmax và F', 230),
      D('s6', SX, 610, 'F < 2 N hoặc\nđã kéo quá 3,5 s?', 260, 100),
      D('s7', SX, 730, 'Fmax ≥ 5 N?', 200, 76),
      T('s8', SX, 820, 'TRẢ VỀ Fmax', 200)
    ],
    edges: [
      ['start.bottom', 'p1.top'], ['p1.bottom', 'm1.top'], ['m1.bottom', 'c1.top'],
      ['c1.right', 'w1.left', { label: 'S' }], ['w1.top', 'm1.right'],
      ['c1.bottom', 'f1.top', { label: 'Đ' }], ['f1.bottom', 'p2.top'], ['p2.bottom', 'm2.top'], ['m2.bottom', 'c2.top'],
      ['c2.right', 'w2.left', { label: 'S' }], ['w2.top', 'm2.right'],
      ['c2.bottom', 'f2.top', { label: 'Đ' }], ['f2.bottom', 'run.top'], ['run.bottom', 'acc.top'], ['acc.bottom', 'show.top'],
      ['show.bottom', 'done.top'],
      ['done.right', 'weight.left', { label: 'Đ' }], ['weight.top', 'm3.bottom'], ['m3.top', 'f3.bottom'], ['f3.left', 'run.right'],
      ['done.bottom', 'restart.top', { label: 'S' }],
      ['restart.left', 'p1.left', { via: [[50, 1320], [50, 125]] }],

      ['s0.bottom', 's1.top'], ['s1.bottom', 's2.top'],
      ['s2.right', 's1.right', { label: 'S', via: [[SX + 150, 225], [SX + 150, 125]] }],
      ['s2.bottom', 's3.top', { label: 'Đ' }], ['s3.bottom', 's4.top'], ['s4.bottom', 's5.top'], ['s5.bottom', 's6.top'],
      ['s6.right', 's4.right', { label: 'S', via: [[SX + 165, 610], [SX + 165, 410]] }],
      ['s6.bottom', 's7.top', { label: 'Đ' }],
      ['s7.left', 's1.left', { label: 'S', via: [[SX - 160, 730], [SX - 160, 125]] }],
      ['s7.bottom', 's8.top', { label: 'Đ' }]
    ]
  });
}

// Hình 7. Lưu đồ bài Tập hợp
{
  const MX = 360, RX = 660, AX = 830, LX = 110;
  FIGURES.push({
    file: 'hinh-7-luu-do-tap-hop.png', w: 880, h: 1210,
    nodes: [
      T('start', MX, 40, 'BẮT ĐẦU'),
      P('mix', MX, 125, 'Xếp 12 hình lộn xộn\ntrong vòng tròn lớn'),
      IO('guide', MX, 220, 'Loa đọc hướng dẫn'),
      IO('act', MX, 315, 'Học sinh chạm\nhoặc kéo một hình', 240), C('a1', LX, 315, 'A'),
      D('tap', MX, 425, 'Chỉ chạm,\nkhông kéo?', 220, 90),
      IO('name', RX, 425, 'Loa đọc tên hình', 220), C('a2', AX, 425, 'A'),
      D('inside', MX, 540, 'Thả vào một\nvòng tập hợp?', 230, 90),
      P('back', RX, 540, 'Hình bay về chỗ cũ', 220), C('a3', AX, 540, 'A'),
      D('correct', MX, 660, 'Đúng tập hợp\ncủa hình?', 230, 90),
      IO('wrong', RX, 660, 'Loa: Chưa đúng. X thuộc\ntập hợp Y. Thử lại nhé.', 270),
      P('place', MX, 770, 'Đặt hình vào vòng\nđếm thêm 1'),
      IO('good', MX, 865, 'Loa: Đúng rồi!\nX thuộc tập hợp Y', 240),
      D('all', MX, 970, 'Đã xếp đủ\n12 hình?', 210, 90), C('a4', LX, 970, 'A'),
      IO('show', MX, 1075, 'Hiện Hoa = { … }, Quả = { … }…\nloa khen', 320),
      T('end', MX, 1165, 'KẾT THÚC')
    ],
    edges: [
      ['start.bottom', 'mix.top'], ['mix.bottom', 'guide.top'], ['guide.bottom', 'act.top'], ['a1.right', 'act.left'],
      ['act.bottom', 'tap.top'],
      ['tap.right', 'name.left', { label: 'Đ' }], ['name.right', 'a2.left'],
      ['tap.bottom', 'inside.top', { label: 'S' }],
      ['inside.right', 'back.left', { label: 'S' }], ['back.right', 'a3.left'],
      ['inside.bottom', 'correct.top', { label: 'Đ' }],
      ['correct.right', 'wrong.left', { label: 'S' }], ['wrong.top', 'back.bottom'],
      ['correct.bottom', 'place.top', { label: 'Đ' }], ['place.bottom', 'good.top'], ['good.bottom', 'all.top'],
      ['all.left', 'a4.right', { label: 'S' }], ['all.bottom', 'show.top', { label: 'Đ' }], ['show.bottom', 'end.top']
    ]
  });
}

// Hình 8. Lưu đồ bài Cấu tạo nguyên tử
{
  const MX = 380, RX = 700, AX = 880, LX = 110;
  FIGURES.push({
    file: 'hinh-8-luu-do-nguyen-tu.png', w: 930, h: 1230,
    nodes: [
      T('start', MX, 40, 'BẮT ĐẦU'),
      P('pick', MX, 125, 'Chọn nguyên tử:\nHiđro, Heli hoặc Liti'), C('b1', RX, 125, 'B'),
      IO('say', MX, 220, 'Loa đọc số proton,\nneutron, electron cần có', 260),
      IO('drag', MX, 320, 'Học sinh kéo một hạt\nvào mô hình', 250), C('a1', LX, 320, 'A'),
      P('zone', MX, 420, 'Tìm vùng thả theo khoảng cách\ntới tâm: hạt nhân hay lớp vỏ', 300),
      D('ok', MX, 535, 'Đúng vùng\ncủa hạt?', 200, 90),
      IO('wrong', RX, 535, 'Loa: Chưa đúng. Hạt này\nở hạt nhân / lớp vỏ', 260), C('a2', AX, 535, 'A'),
      D('full', MX, 650, 'Đã đủ loại\nhạt này?', 200, 90),
      IO('fullmsg', RX, 650, 'Loa: Đủ hạt này rồi', 230), C('a3', AX, 650, 'A'),
      P('add', MX, 760, 'Gắn hạt vào mô hình\nđếm thêm 1'),
      D('done', MX, 865, 'Đủ cả ba\nloại hạt?', 200, 90),
      IO('yes', RX, 865, 'Loa: Đúng rồi!', 200), C('a4', AX, 865, 'A'),
      IO('praise', MX, 975, 'Loa khen, đọc kết luận:\nsố proton = số electron', 280),
      D('next', MX, 1085, 'Còn nguyên tử\nchưa xây?', 210, 90), C('b2', RX, 1085, 'B'),
      T('end', MX, 1185, 'KẾT THÚC')
    ],
    edges: [
      ['start.bottom', 'pick.top'], ['b1.left', 'pick.right'], ['pick.bottom', 'say.top'], ['say.bottom', 'drag.top'],
      ['a1.right', 'drag.left'], ['drag.bottom', 'zone.top'], ['zone.bottom', 'ok.top'],
      ['ok.right', 'wrong.left', { label: 'S' }], ['wrong.right', 'a2.left'], ['ok.bottom', 'full.top', { label: 'Đ' }],
      ['full.right', 'fullmsg.left', { label: 'Đ' }], ['fullmsg.right', 'a3.left'], ['full.bottom', 'add.top', { label: 'S' }],
      ['add.bottom', 'done.top'],
      ['done.right', 'yes.left', { label: 'S' }], ['yes.right', 'a4.left'], ['done.bottom', 'praise.top', { label: 'Đ' }],
      ['praise.bottom', 'next.top'],
      ['next.right', 'b2.left', { label: 'Đ' }], ['next.bottom', 'end.top', { label: 'S' }]
    ]
  });
}

// Hình 9. Lưu đồ khởi động và kết nối cảm biến
{
  const MX = 260, RX = 570;
  FIGURES.push({
    file: 'hinh-9-luu-do-khoi-dong-he-thong.png', w: 760, h: 1090,
    nodes: [
      T('start', MX, 40, 'BẮT ĐẦU'),
      P('os', MX, 125, 'Khởi động Raspberry Pi OS', 270),
      P('login', MX, 210, 'Tự động đăng nhập', 270),
      P('run', MX, 295, 'Tự chạy ứng dụng Electron', 290),
      D('isPi', MX, 395, 'Đang chạy trên\nRaspberry Pi?', 240),
      P('lite', RX, 395, 'Bật chế độ\nđồ họa rút gọn', 220),
      IO('home', MX, 495, 'Hiện trang chủ và bài học\n(thanh trượt “Thử” vẫn dùng được)', 340, 68),
      P('open', MX, 610, 'Thử kết nối cảm biến lực\n/dev/ttyUSB0 · 115200 baud', 330, 64),
      D('ok', MX, 720, 'Kết nối thành công?', 250),
      P('wait', RX, 720, 'Chờ 3 giây\nrồi thử lại', 210, 58),
      IO('recv', MX, 825, 'Đọc lực liên tục; nếu mất kết nối\nthử lại sau 3 giây', 330, 64),
      D('running', MX, 930, 'Ứng dụng\ncòn mở?', 220, 84),
      T('end', MX, 1035, 'ỨNG DỤNG ĐÓNG')
    ],
    edges: [
      ['start.bottom', 'os.top'], ['os.bottom', 'login.top'], ['login.bottom', 'run.top'], ['run.bottom', 'isPi.top'],
      ['isPi.right', 'lite.left', { label: 'Đ' }], ['isPi.bottom', 'home.top', { label: 'S' }], ['lite.bottom', 'home.right'],
      ['home.bottom', 'open.top'], ['open.bottom', 'ok.top'],
      ['ok.right', 'wait.left', { label: 'S' }], ['wait.top', 'open.right'],
      ['ok.bottom', 'recv.top', { label: 'Đ' }],
      ['recv.bottom', 'running.top'],
      ['running.left', 'recv.left', { label: 'Đ', via: [[50, 930], [50, 825]] }],
      ['running.bottom', 'end.top', { label: 'S' }]
    ]
  });
}

// ------------------------------------------------------------------ xuất PNG
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 400, height: 300 });
  await win.loadURL('data:text/html,<meta charset="utf-8"><body></body>');
  const only = process.argv.slice(2).filter((a) => /^hinh-/.test(a));
  for (const fig of FIGURES) {
    if (only.length && !only.some((name) => fig.file.startsWith(name))) continue;
    const svg = render(fig);
    const dataUrl = await win.webContents.executeJavaScript(`new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = ${fig.w * 2}; c.height = ${fig.h * 2};
        const g = c.getContext('2d'); g.scale(2, 2); g.drawImage(img, 0, 0); resolve(c.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('SVG lỗi'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(${JSON.stringify(svg)});
    })`);
    fs.writeFileSync(path.join(OUT, fig.file), Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log('✓', fig.file);
  }
  app.quit();
}).catch((error) => { console.error(error); app.exit(1); });
