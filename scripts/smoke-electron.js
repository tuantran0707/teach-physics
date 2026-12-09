// Kiểm thử nhanh giao diện: mở từng bài, bấm/kéo như học sinh, kiểm tra kết quả.
//   npm run smoke                      (in kết quả JSON)
//   SMOKE_SHOTS=<thư mục> npm run smoke (lưu thêm ảnh chụp màn hình từng bài)
// Cảm biến lực và micro được giả lập (không cần phần cứng).
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

app.disableHardwareAcceleration();
ipcMain.handle('serial:list', async () => []);
ipcMain.handle('serial:connect', async () => ({ ok: true }));
ipcMain.handle('serial:disconnect', async () => ({ ok: true }));
ipcMain.handle('stt:start', async () => ({ running: false, ready: false, error: { code: 'smoke', message: 'Không có micro khi kiểm thử' } }));
ipcMain.handle('stt:listen', async () => ({ ok: false }));
ipcMain.handle('stt:stop', async () => ({ ok: true }));

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const shotsDir = process.env.SMOKE_SHOTS;

// Hàm chạy trong trang: đợi điều kiện, kéo thả bằng sự kiện con trỏ.
const HELPERS = `
  window.__waitFor = async (check, timeout = 8000) => {
    const started = Date.now();
    while (Date.now() - started < timeout) { if (check()) return true; await new Promise(r => setTimeout(r, 80)); }
    return false;
  };
  window.__center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  window.__drag = (source, to) => {
    const from = __center(source);
    const opts = (p) => ({ bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y, button: 0 });
    source.dispatchEvent(new PointerEvent('pointerdown', opts(from)));
    window.dispatchEvent(new PointerEvent('pointermove', opts({ x: from.x + 20, y: from.y + 20 })));
    window.dispatchEvent(new PointerEvent('pointermove', opts(to)));
    window.dispatchEvent(new PointerEvent('pointerup', opts(to)));
  };
  window.__closeGuide = () => document.querySelector('.guide-overlay [data-guide-close]')?.click();
  window.__overflow = () => ({ x: document.documentElement.scrollWidth > innerWidth, y: document.documentElement.scrollHeight > innerHeight });
  true;
`;

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: Number(process.env.SMOKE_WIDTH) || 1024, height: Number(process.env.SMOKE_HEIGHT) || 600, show: false, resizable: false,
    webPreferences: { preload: path.join(__dirname, '..', 'src', 'preload.js'), contextIsolation: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  window.webContents.setAudioMuted(true);
  const errors = [];
  window.webContents.on('console-message', (_event, level, message) => { if (level >= 3) errors.push(message); });
  await window.loadFile(path.join(__dirname, '..', 'src', 'renderer', 'index.html'));
  const run = (code) => window.webContents.executeJavaScript(code, true);
  await run(HELPERS);
  const shot = async (name) => {
    if (!shotsDir) return;
    fs.mkdirSync(shotsDir, { recursive: true });
    // Cửa sổ ẩn chỉ vẽ lại khi được yêu cầu: ép vẽ rồi đợi, nếu không ảnh sẽ chậm một bước.
    window.webContents.invalidate();
    await wait(350);
    await window.webContents.capturePage();
    await wait(150);
    fs.writeFileSync(path.join(shotsDir, `${name}.png`), (await window.webContents.capturePage()).toPNG());
  };
  const results = {};
  const showSubject = (subject) => run(`document.querySelector('[data-subject="${subject}"]').click()`);
  const openLesson = (lesson) => run(`document.querySelector('[data-lesson="${lesson}"]').click()`);
  const goHome = async (subject) => {
    await run(`document.querySelector('[data-lesson-back]').click()`);
    if (await run(`document.querySelector('.subject-page')?.dataset.course`) !== subject) {
      throw new Error(`Nút quay lại không mở danh sách bài học của môn ${subject}`);
    }
    await run(`document.querySelector('[data-catalog-back]').click()`);
  };

  // ---------------------------------------------------------------- trang chủ
  results.home = await run(`({
    subjects: [...document.querySelectorAll('.subject-title')].map(e => e.textContent.trim()),
    visibleLessons: document.querySelectorAll('[data-lesson]').length,
    sensorStatus: Boolean(document.querySelector('#connection-button')),
    cardWidths: [...document.querySelectorAll('[data-subject]')].map(e => Math.round(e.getBoundingClientRect().width)),
    overflow: __overflow()
  })`);
  if (results.home.subjects.join('|') !== 'Vật lý|Hóa học|Toán học' || results.home.visibleLessons || !results.home.sensorStatus ||
      Math.max(...results.home.cardWidths) - Math.min(...results.home.cardWidths) > 1 ||
      results.home.overflow.x || results.home.overflow.y) {
    throw new Error(`Bố cục chọn môn không hợp lệ: ${JSON.stringify(results.home)}`);
  }
  await shot('0-trang-chu');
  results.courses = {};
  for (const [subject, lessons] of Object.entries({ physics: ['displacement', 'newton'], chemistry: ['atom'], math: ['sets'] })) {
    await showSubject(subject);
    results.courses[subject] = await run(`({
      lessons: [...document.querySelectorAll('[data-lesson]')].map(e => e.dataset.lesson),
      sensorStatus: Boolean(document.querySelector('#connection-button')),
      overflow: __overflow()
    })`);
    const course = results.courses[subject];
    if (course.lessons.join('|') !== lessons.join('|') || course.sensorStatus !== (subject === 'physics') || course.overflow.x || course.overflow.y) {
      throw new Error(`Danh sách bài học không hợp lệ: ${JSON.stringify(course)}`);
    }
    if (subject === 'physics') await shot('0a-vat-ly');
    window.webContents.send('sensor:error', 'Mô phỏng cảm biến chưa nối');
    const sensorToast = await run(`Boolean(document.querySelector('#toast.show[data-sensor-toast]'))`);
    if (sensorToast !== (subject === 'physics')) throw new Error(`Thông báo cảm biến hiển thị sai trong môn ${subject}`);
    await run(`document.querySelector('[data-catalog-back]').click()`);
  }

  // ---------------------------------------------------------------- Game 1
  await showSubject('physics');
  await openLesson('displacement');
  await run(`document.querySelector('#song-intro-back').click()`);
  if (await run(`document.querySelector('.subject-page')?.dataset.course`) !== 'physics') {
    throw new Error('Nút quay lại ở màn hình bài hát không mở danh sách bài Vật lý');
  }
  await openLesson('displacement');
  await wait(200);
  await run(`document.querySelector('#garden-song').pause(); document.querySelector('#song-start-game').click()`);
  await run(`__waitFor(() => !!document.querySelector('.guide-overlay'), 4000)`);
  await shot('1-game1-huong-dan');
  results.game1 = await run(`(async () => {
    const guideSteps = document.querySelectorAll('.guide-steps li').length;
    __closeGuide();
    await new Promise(r => setTimeout(r, 150));
    const hazards = new Set([...document.querySelectorAll('.hazard-cell')].map(c => c.dataset.x + ',' + c.dataset.y));
    hazards.add('6,0');
    const fruits = new Set([...document.querySelectorAll('.fruit-cell')].map(c => c.dataset.x + ',' + c.dataset.y));
    const dirs = [{ k: 'north', dx: 0, dy: -1 }, { k: 'east', dx: 1, dy: 0 }, { k: 'south', dx: 0, dy: 1 }, { k: 'west', dx: -1, dy: 0 }];
    const queue = [{ x: 0, y: 4, path: [] }]; const seen = new Set(['0,4']); let route = null;
    while (queue.length) {
      const cur = queue.shift();
      if (cur.path.length && fruits.has(cur.x + ',' + cur.y)) { route = cur; break; }
      if (cur.path.length >= 6) continue;
      for (const d of dirs) { const x = cur.x + d.dx, y = cur.y + d.dy, k = x + ',' + y;
        if (x < 0 || x >= 7 || y < 0 || y >= 5 || hazards.has(k) || seen.has(k)) continue; seen.add(k); queue.push({ x, y, path: [...cur.path, d.k] }); }
    }
    if (!route) return { error: 'không có quả trong 6 bước' };
    const realRandom = Math.random; const values = [(route.path.length - .5) / 6];
    Math.random = () => values.length ? values.shift() : realRandom();
    document.querySelector('#garden-roll').click();
    await __waitFor(() => document.querySelector('#step-status').textContent.includes('bước') && !document.querySelector('.garden-roll-overlay'), 4000);
    route.path.forEach(d => document.querySelector('[data-direction="' + d + '"]').click());
    const goReady = !document.querySelector('#execute-route').disabled;
    document.querySelector('#execute-route').click();
    const quizShown = await __waitFor(() => !!document.querySelector('.physics-quiz-overlay'), 9000);
    return { guideSteps, cells: document.querySelectorAll('.garden-cell').length, fruitCells: fruits.size, hazardCells: hazards.size - 1,
      basket: document.querySelectorAll('#fruit-basket span').length, steps: route.path.length, goReady, quizShown, fruit: route.x + ',' + route.y };
  })()`);
  await wait(300);
  await shot('2-game1-cau-hoi');
  results.game1.answer = await run(`(async () => {
    const q = window.PhysicsQuestions.QUESTIONS.find(q => document.querySelector('.physics-quiz-card h2').textContent === q.text);
    document.querySelector('.quiz-option[data-answer="' + q.correct + '"]').click();
    const closed = await __waitFor(() => !document.querySelector('.physics-quiz-overlay'), 15000);
    await new Promise(r => setTimeout(r, 400));
    return { closed, collected: document.querySelectorAll('.fruit-cell[class*="collected-by-1"]').length, overflow: __overflow() };
  })()`);
  await shot('3-game1-ban-do');
  await goHome('physics');

  // ---------------------------------------------------------------- Game 2
  await showSubject('physics');
  await openLesson('newton');
  await wait(200);
  await run(`__closeGuide()`);
  results.game2 = await run(`(async () => {
    const sim = document.querySelector('#sim-force');
    const pull = async (value) => {
      sim.value = value; sim.dispatchEvent(new Event('input'));
      await new Promise(r => setTimeout(r, 120));
      sim.value = 0; sim.dispatchEvent(new Event('change'));
      await new Promise(r => setTimeout(r, 120));
    };
    const laneF = (i) => document.querySelectorAll('[data-f]')[i].textContent;
    await pull(45);                       // kéo nhẹ mà quá mạnh → không nhận
    const rejectedStrong = laneF(0);
    await pull(18);
    const top = laneF(0);
    await pull(22);                       // kéo mạnh mà yếu → không nhận
    const rejectedWeak = laneF(1);
    await pull(44);
    const bottom = laneF(1);
    const runEnabled = !document.querySelector('#newton-run').disabled;
    document.querySelector('#newton-run').click();
    const finished = await __waitFor(() => !document.querySelector('#newton-result').hidden, 12000);
    const badges = [...document.querySelectorAll('[data-badge]')].map(e => e.textContent);
    return { rejectedStrong, top, rejectedWeak, bottom, runEnabled, finished, badges, conclusion: document.querySelector('#result-text').textContent, overflow: __overflow() };
  })()`);
  await shot('4-game2-phan-1');
  await run(`document.querySelector('#result-next').click()`);
  await shot('4a-game2-vat-nang');
  results.game2.part2 = await run(`(async () => {
    const truck = document.querySelectorAll('[data-truck]')[1];
    const brick = document.querySelector('#weight-block');
    const brickWidth = brick.getBoundingClientRect().width;
    __drag(brick, __center(truck));
    await new Promise(r => setTimeout(r, 400));
    const mass = document.querySelectorAll('[data-m]')[1].textContent;
    const cargo = truck.querySelector('[data-cargo]');
    const cargoWidth = cargo.getBoundingClientRect().width;
    const truckWidth = truck.getBoundingClientRect().width;
    const cargoLabel = cargo.textContent.trim();
    const roadBounds = truck.closest('.lane-road').getBoundingClientRect();
    const truckBounds = truck.getBoundingClientRect();
    const truckVisible = truckBounds.top >= roadBounds.top && truckBounds.bottom <= roadBounds.bottom &&
      roadBounds.bottom <= truck.closest('.newton-lane').getBoundingClientRect().bottom;
    const sim = document.querySelector('#sim-force');
    sim.value = 30; sim.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 120));
    sim.value = 0; sim.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 120));
    const forces = [...document.querySelectorAll('[data-f]')].map(e => e.textContent);
    document.querySelector('#newton-run').click();
    const finished = await __waitFor(() => !document.querySelector('#newton-result').hidden, 12000);
    return { mass, brickWidth, cargoWidth, truckWidth, cargoLabel, truckVisible, forces, finished, badges: [...document.querySelectorAll('[data-badge]')].map(e => e.textContent), conclusion: document.querySelector('#result-text').textContent };
  })()`);
  const part2 = results.game2.part2;
  if (part2.mass !== '4 kg' || part2.cargoLabel !== '2 kg' || part2.brickWidth !== part2.cargoWidth || !part2.truckVisible ||
      part2.cargoWidth < part2.truckWidth * .4 || part2.cargoWidth > part2.truckWidth * .6) {
    throw new Error(`Xe chở vật nặng hiển thị sai: ${JSON.stringify(part2)}`);
  }
  await shot('5-game2-phan-2');
  await goHome('physics');

  // ---------------------------------------------------------------- Toán · Tập hợp
  await showSubject('math');
  await openLesson('sets');
  await wait(200);
  await run(`__closeGuide()`);
  await shot('6-toan-bat-dau');
  results.sets = await run(`(async () => {
    const circle = (g) => document.querySelector('.set-circle[data-group="' + g + '"]');
    const rose = document.querySelector('[data-item="hoa-hong"]');
    __drag(rose, __center(circle('qua')));                 // kéo sai
    await new Promise(r => setTimeout(r, 400));
    const wrongStayed = rose.parentElement.id === 'sets-pool';
    const groupOf = { hoa: ['hoa-hong', 'hoa-huong-duong', 'hoa-cuc'], qua: ['qua-tao', 'qua-chuoi', 'qua-dua-hau'], 'con-vat': ['con-cho', 'con-meo', 'con-ca'], 'do-vat': ['cai-ghe', 'dong-ho', 'but-chi'] };
    for (const [g, items] of Object.entries(groupOf)) for (const id of items) {
      __drag(document.querySelector('[data-item="' + id + '"]'), __center(circle(g)));
      await new Promise(r => setTimeout(r, 60));
    }
    const done = await __waitFor(() => !document.querySelector('#sets-done').hidden, 3000);
    return { wrongStayed, counts: [...document.querySelectorAll('[data-count]')].map(e => e.textContent), done, overflow: __overflow() };
  })()`);
  await shot('7-toan-xong');
  await goHome('math');

  // ---------------------------------------------------------------- Hóa · Nguyên tử
  await showSubject('chemistry');
  await openLesson('atom');
  await wait(200);
  await run(`__closeGuide()`);
  results.atom = await run(`(async () => {
    const stage = document.querySelector('#atom-stage');
    const r = stage.getBoundingClientRect(); const c = __center(stage); const size = Math.min(r.width, r.height);
    const shell = { x: c.x + size * 0.32, y: c.y };
    const src = (k) => document.querySelector('[data-source="' + k + '"]');
    const needs = () => [...document.querySelectorAll('.atom-need b')].map(e => e.textContent);
    __drag(src('electron'), c);                            // electron vào hạt nhân → sai
    await new Promise(r => setTimeout(r, 100));
    const afterWrong = needs();
    __drag(src('proton'), c); await new Promise(r => setTimeout(r, 60));
    __drag(src('electron'), shell); await new Promise(r => setTimeout(r, 60));
    const hydrogenDone = !document.querySelector('#atom-next').hidden;
    document.querySelector('#atom-next').click();
    await new Promise(r => setTimeout(r, 100));
    document.querySelector('[data-element="2"]').click();  // Liti: 2 lớp vỏ
    await new Promise(r => setTimeout(r, 100));
    for (let i = 0; i < 3; i++) { __drag(src('proton'), c); await new Promise(r => setTimeout(r, 40)); }
    for (let i = 0; i < 4; i++) { __drag(src('neutron'), c); await new Promise(r => setTimeout(r, 40)); }
    const r2 = stage.getBoundingClientRect(); const size2 = Math.min(r2.width, r2.height);
    for (let i = 0; i < 3; i++) { __drag(src('electron'), { x: c.x, y: c.y - size2 * 0.43 }); await new Promise(r => setTimeout(r, 40)); }
    return { afterWrong, hydrogenDone, lithium: needs(), complete: stage.classList.contains('complete'), electronsOuter: document.querySelectorAll('[data-spin="1"] .placed-particle').length, overflow: __overflow() };
  })()`);
  await shot('8-hoa-liti');
  await goHome('chemistry');

  console.log(JSON.stringify({ results, errors }, null, 2));
  window.close();
  app.quit();
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
