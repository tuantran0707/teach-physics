// Tạo file giọng đọc AI tiếng Việt (src/renderer/assets/voice/*.mp3) cho:
//   - câu hỏi Bài 1 (src/renderer/lessons/questions.js)
//   - mọi câu đọc khác của các bài (src/renderer/voice-lines.js)
// Dùng edge-tts (giọng neural của Microsoft) — cần Python và mạng LÚC TẠO; app chạy offline.
//   py -3 -m pip install --user edge-tts      (chỉ cần một lần)
//   npm run voice                              (tạo file còn thiếu)
//   npm run voice -- --force                   (tạo lại tất cả)
// Giọng mặc định là Nam Minh. Đặt VOICE và RATE để chọn giọng hoặc tốc độ khác.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { QUESTIONS, voiceClips } = require('../src/renderer/lessons/questions.js');
const VoiceLines = require('../src/renderer/voice-lines.js');

const OUT_DIR = path.join(__dirname, '..', 'src', 'renderer', 'assets', 'voice');
const VOICE = process.env.VOICE || 'vi-VN-NamMinhNeural';
const RATE = process.env.RATE || '-6%';
const force = process.argv.includes('--force');
const python = process.platform === 'win32' ? ['py', ['-3']] : ['python3', []];

fs.mkdirSync(OUT_DIR, { recursive: true });
const workDir = fs.mkdtempSync(path.join(OUT_DIR, '.voice-'));
const clips = Object.assign(
  {},
  ...QUESTIONS.map(voiceClips),
  Object.fromEntries(Object.keys(VoiceLines.LINES).map((id) => [id, VoiceLines.say(id)]))
);
const expected = new Set(Object.keys(clips).map((id) => `${id}.mp3`));
let made = 0;
const failed = [];
for (const [id, text] of Object.entries(clips)) {
  const file = path.join(OUT_DIR, `${id}.mp3`);
  if (!force && fs.existsSync(file) && fs.statSync(file).size > 1000) continue;
  // Truyền chữ qua file UTF-8 để tránh lỗi mã hóa/dấu ngoặc của tham số dòng lệnh.
  const textFile = path.join(workDir, `${id}.txt`);
  const partial = path.join(workDir, `${id}.mp3`);
  fs.writeFileSync(textFile, text, 'utf8');
  try {
    // Dịch vụ thỉnh thoảng trả lỗi "No audio received" ngẫu nhiên → thử lại tối đa 8 lần.
    for (let attempt = 1; ; attempt++) {
      try {
        execFileSync(python[0], [...python[1], '-m', 'edge_tts', '--voice', VOICE, `--rate=${RATE}`, '--file', textFile, '--write-media', partial], { stdio: 'pipe', timeout: 30000 });
        if ((fs.statSync(partial, { throwIfNoEntry: false })?.size ?? 0) <= 1000) throw new Error('Tệp âm thanh rỗng');
        fs.renameSync(partial, file);
        break;
      } catch (error) {
        if (attempt >= 8) {
          throw new Error(`Không tạo được ${id}.mp3: ${String(error.stderr || error.message).trim().split('\n').pop()}`);
        }
      }
      fs.rmSync(partial, { force: true });
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000 * attempt);
    }
  } catch (error) {
    console.log(`✗ ${error.message}`);
    failed.push(id);
    continue;
  } finally {
    fs.rmSync(textFile, { force: true });
    fs.rmSync(partial, { force: true });
  }
  console.log(`✓ ${id}.mp3  ←  ${text}`);
  made++;
}
fs.rmdirSync(workDir);
const stale = fs.readdirSync(OUT_DIR).filter((name) => name.endsWith('.mp3') && !expected.has(name));
stale.forEach((name) => console.log(`! File không còn dùng (có thể xóa): ${name}`));
if (failed.length) {
  console.log(`Chưa tạo được ${failed.length} file (dịch vụ từ chối) — chạy lại: npm run voice`);
  process.exitCode = 1;
}
console.log(`Xong: tạo ${made} file, tổng ${expected.size} file giọng đọc (${VOICE}).`);
