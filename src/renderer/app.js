(() => {
  const app = document.querySelector('#app');
  const toast = document.querySelector('#toast');
  let currentCleanup = null;
  let activeGuide = null;
  let sensorConnection = null;
  let lastSensorError = '';

  // Bài học theo môn. Hướng dẫn chỉ ghi mã câu đọc (voice-lines.js): chữ hiện ra và giọng đọc là một.
  const SUBJECTS = [
    { id: 'vat-ly', name: 'Vật lý', icon: '🔭', color: 'cyan', lessons: ['displacement', 'newton'] },
    { id: 'toan', name: 'Toán học', icon: '🔢', color: 'orange', lessons: ['sets'] },
    { id: 'hoa', name: 'Hóa học', icon: '⚗️', color: 'green', lessons: ['atom'] }
  ];
  const LESSONS = {
    displacement: {
      title: 'Khu vườn trên mây', subtitle: 'Quãng đường, độ dịch chuyển', icon: '🐿️',
      guide: { title: 'Khu vườn trên mây', intro: 'g1-gioi-thieu', steps: ['g1-hd-1', 'g1-hd-2', 'g1-hd-3', 'g1-hd-4'], takeaway: 'g1-ghi-nho' },
      mount: () => window.DisplacementLesson.mount()
    },
    newton: {
      title: 'Lực và gia tốc', subtitle: 'Kéo xe tải · a = F / m', icon: '🚚',
      guide: { title: 'Lực và gia tốc', intro: 'g2-gioi-thieu', steps: ['g2-hd-1', 'g2-hd-2', 'g2-hd-3'] },
      mount: () => window.NewtonLesson.mount()
    },
    sets: {
      title: 'Tập hợp', subtitle: 'Kéo hình vào đúng nhóm', icon: '🌼',
      guide: { title: 'Tập hợp', intro: 'toan-gioi-thieu', steps: ['toan-hd-1', 'toan-hd-2', 'toan-hd-3'] },
      mount: () => window.SetsLesson.mount()
    },
    atom: {
      title: 'Cấu tạo nguyên tử', subtitle: 'Xây nguyên tử', icon: '⚛️',
      guide: { title: 'Cấu tạo nguyên tử', intro: 'hoa-gioi-thieu', steps: ['hoa-hd-1', 'hoa-hd-2', 'hoa-hd-3'] },
      mount: () => window.AtomLesson.mount()
    }
  };
  const line = (id) => window.VoiceLines.text(id);
  let lessonStart = null; // việc bài học làm khi học sinh đóng hướng dẫn lần đầu (ví dụ đọc bước 1)

  window.ui = {
    showToast(message, type = 'info') {
      toast.textContent = message;
      toast.className = `toast show ${type}`;
      clearTimeout(window.ui.toastTimer);
      window.ui.toastTimer = setTimeout(() => toast.className = 'toast', 2600);
    },
    goHome: renderHome,
    lessonShell(title, subtitle, content, actions = '') {
      app.innerHTML = `
        <main class="lesson-page">
          <header class="topbar">
            <button class="icon-btn" data-home aria-label="Về trang chủ">←</button>
            <div class="topbar-title"><strong>${title}</strong><span>${subtitle}</span></div>
            <div class="topbar-actions">${actions}<button class="chip" data-guide>ⓘ Hướng dẫn</button></div>
          </header>
          <section class="lesson-content">${content}</section>
        </main>`;
      app.querySelector('[data-home]').addEventListener('click', renderHome);
      app.querySelector('[data-guide]').addEventListener('click', showGuide);
    }
  };

  function showGuide() {
    if (!activeGuide) return;
    document.querySelector('.guide-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.className = 'guide-overlay';
    overlay.innerHTML = `
      <section class="guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <div class="guide-heading"><div><span class="guide-kicker">HƯỚNG DẪN</span><h2 id="guide-title">${activeGuide.title}</h2></div><button class="icon-btn" data-guide-voice aria-label="Nghe lại">🔊</button></div>
        <p class="guide-intro">${line(activeGuide.intro)}</p>
        <ol class="guide-steps">${activeGuide.steps.map((step) => `<li data-step="${step}">${line(step)}</li>`).join('')}</ol>
        ${activeGuide.takeaway ? `<div class="guide-takeaway"><strong>Ghi nhớ</strong><p>${line(activeGuide.takeaway)}</p></div>` : ''}
        <button class="primary wide guide-start" data-guide-close>Bắt đầu ▶</button>
      </section>`;
    document.body.appendChild(overlay);
    // Đọc lần lượt, tô sáng bước đang đọc.
    let reading = 0;
    const read = async () => {
      const mine = ++reading;
      for (const id of [activeGuide.intro, ...activeGuide.steps]) {
        overlay.querySelectorAll('[data-step]').forEach((item) => item.classList.toggle('reading', item.dataset.step === id));
        await window.Voice.play(id);
        if (mine !== reading || !overlay.isConnected) return;
      }
      overlay.querySelectorAll('[data-step]').forEach((item) => item.classList.remove('reading'));
    };
    const close = () => {
      reading += 1;
      window.Voice.stop();
      overlay.remove();
      const start = lessonStart;
      lessonStart = null;
      start?.();
    };
    overlay.querySelector('[data-guide-voice]').addEventListener('click', read);
    overlay.querySelectorAll('[data-guide-close]').forEach((button) => button.addEventListener('click', close));
    overlay.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
    overlay.querySelector('[data-guide-close]').focus();
    read();
  }

  function cleanup() {
    document.querySelector('.guide-overlay')?.remove();
    lessonStart = null;
    window.Voice.stop();
    if (typeof currentCleanup === 'function') currentCleanup();
    currentCleanup = null;
  }

  function renderHome() {
    cleanup();
    activeGuide = null;
    app.innerHTML = `
      <main class="home">
        <header class="hero">
          <div>
            <p class="eyebrow">PHÒNG HỌC TƯƠNG TÁC</p>
            <h1>Chạm để <span>học</span></h1>
          </div>
          <button class="connection-pill" id="connection-button"><i></i><span>Cảm biến lực: chưa nối</span> ⚙</button>
        </header>
        <section class="subject-grid">
          ${SUBJECTS.map((subject) => `
            <div class="subject-column ${subject.color}">
              <h2 class="subject-title"><span>${subject.icon}</span>${subject.name}</h2>
              ${subject.lessons.map((id, index) => {
                const lesson = LESSONS[id];
                const no = subject.lessons.length > 1 ? `<span class="lesson-no">GAME ${index + 1}</span>` : '';
                return `<button class="lesson-card ${subject.color}" data-lesson="${id}">${no}
                  <span class="lesson-icon">${lesson.icon}</span>
                  <span class="lesson-copy"><strong>${lesson.title}</strong><small>${lesson.subtitle}</small></span>
                </button>`;
              }).join('')}
            </div>`).join('')}
        </section>
      </main>`;

    app.querySelectorAll('[data-lesson]').forEach((button) => button.addEventListener('click', () => openLesson(button.dataset.lesson)));
    const connectionButton = app.querySelector('#connection-button');
    if (sensorConnection?.connected) {
      connectionButton.querySelector('span').textContent = 'Cảm biến lực: đã nối';
      connectionButton.classList.add('connected');
    } else if (sensorConnection?.retrying) {
      connectionButton.querySelector('span').textContent = 'Cảm biến lực: đang chờ';
    }
    connectionButton.addEventListener('click', renderConnectionDialog);
    window.Voice.play('home-chao');
  }

  // Bài học trả về hàm dọn dẹp, hoặc { cleanup, start }: start() chạy khi học sinh bấm
  // "Bắt đầu" ở hướng dẫn (để lời đọc của bài không chồng lên lời đọc hướng dẫn).
  function mountLesson(mount) {
    const result = mount();
    if (typeof result === 'function') return result;
    lessonStart = result?.start || null;
    return result?.cleanup || null;
  }

  function openLesson(id) {
    cleanup();
    const lesson = LESSONS[id];
    if (!lesson) return;
    activeGuide = lesson.guide;
    if (id === 'displacement') {
      currentCleanup = renderGardenSongIntro();
      return;
    }
    currentCleanup = mountLesson(lesson.mount);
    showGuide();
  }

  function renderGardenSongIntro() {
    const lyrics = [
      'Khỉ Vàng thích chạy vòng quanh,',
      '<em>(Vòng quanh! Vòng quanh!)</em>',
      'Đi qua đi lại, đường uốn quanh co.',
      'Đếm hết bước chân, dài bao nhiêu mét?',
      'Đó là <strong>QUÃNG ĐƯỜNG</strong>, Khỉ Vàng đi qua!',
      '<em>(Đi nhanh! Đi chậm!)</em>',
      'Chạy nhanh như gió, hay đi thật chậm,',
      'Nhanh chậm thế nào, gọi là <strong>TỐC ĐỘ</strong>!',
      'Voi Lam không thích vòng quanh,',
      '<em>(Đi thẳng! Đi thẳng!)</em>',
      'Nhìn từ điểm <strong>ĐẦU</strong>, nhìn tới điểm <strong>CUỐI</strong>.',
      'Vẽ một mũi tên, lao thẳng một mạch,',
      'Đó là <strong>DỊCH CHUYỂN</strong>, từ Đầu đến Cuối thôi!',
      '<em>(Đi thẳng! Tới đích!)</em>',
      'Cứ hướng mũi tên, Voi Lam bước tới,',
      'Đi thẳng nhanh vèo, <strong>VẬN TỐC</strong> về đích thôi!'
    ];
    const audioSource = 'assets/garden/song.wav';

    app.innerHTML = `
      <main class="song-intro-page">
        <header class="song-intro-topbar">
          <button class="icon-btn" id="song-intro-home" aria-label="Về trang chủ">←</button>
          <div class="song-intro-title"><small>TRƯỚC KHI BẮT ĐẦU</small><strong>Khu Vườn Trên Mây</strong></div>
          <span class="song-intro-edition">BÀI 01 · HÁT VÀ KHÁM PHÁ</span>
        </header>
        <section class="song-intro-content">
          <div class="song-visual-column">
            <div class="song-scene" aria-label="Hoạt cảnh Khỉ Vàng chạy quanh vườn và Voi Lam đi thẳng tới hội chợ">
              <div class="song-scene-sun"></div><div class="song-cloud song-cloud-one"></div><div class="song-cloud song-cloud-two"></div>
              <div class="song-hill song-hill-back"></div><div class="song-hill song-hill-front"></div>
              <div class="song-winding-path"></div><div class="song-straight-path"></div>
              <div class="song-fair"><span>🎪</span><small>HỘI CHỢ</small></div>
              <span class="song-fruit song-fruit-one">🍎</span><span class="song-fruit song-fruit-two">🍊</span><span class="song-fruit song-fruit-three">🍇</span>
              <img class="song-character song-monkey" src="assets/garden/song-monkey.svg" alt="Khỉ Vàng">
              <img class="song-character song-elephant" src="assets/garden/song-elephant.svg" alt="Voi Lam">
              <div class="song-scene-caption"><small>MỘT BÀI HÁT · BỐN KHÁI NIỆM</small><strong>Quãng đường · Tốc độ · Dịch chuyển · Vận tốc</strong></div>
            </div>
            <div class="song-player">
              <span class="song-note" aria-hidden="true">♫</span>
              <div class="song-track-info"><strong>Khỉ Vàng và Voi Lam</strong><span id="song-playback-status">Đang chuẩn bị phát</span></div>
              <input id="song-seek" type="range" min="0" max="1000" value="0" aria-label="Tua bài hát">
              <button class="icon-btn" id="song-play-toggle" aria-label="Tạm dừng bài hát" title="Tạm dừng bài hát">Ⅱ</button>
            </div>
            <audio id="garden-song" src="${audioSource}" preload="auto"></audio>
          </div>
          <aside class="song-lyrics-panel">
            <div class="song-lyrics-heading"><div><span>LỜI BÀI HÁT</span><h1>Khỉ Vàng<br>và Voi Lam</h1></div><span class="song-lyrics-mark">♪</span></div>
            <div class="song-lyrics" id="song-lyrics" aria-live="polite">${lyrics.map((line, index) => `<p data-lyric="${index}">${line}</p>`).join('')}</div>
            <button class="primary song-start-button" id="song-start-game">Vào trò chơi <span>→</span></button>
          </aside>
        </section>
      </main>`;

    const audio = app.querySelector('#garden-song');
    const playbackStatus = app.querySelector('#song-playback-status');
    const playToggle = app.querySelector('#song-play-toggle');
    const seek = app.querySelector('#song-seek');
    const lyricLines = [...app.querySelectorAll('[data-lyric]')];
    let activeLyric = -1;

    function updatePlayback() {
      const playing = !audio.paused;
      playToggle.textContent = playing ? 'Ⅱ' : '▶';
      playToggle.setAttribute('aria-label', playing ? 'Tạm dừng bài hát' : 'Phát bài hát');
      playToggle.title = playing ? 'Tạm dừng bài hát' : 'Phát bài hát';
      playbackStatus.textContent = playing ? 'Đang phát' : 'Đã tạm dừng';
    }

    function updateLyrics() {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const nextLyric = Math.min(lyrics.length - 1, Math.floor(audio.currentTime / audio.duration * lyrics.length));
      seek.value = String(Math.round(audio.currentTime / audio.duration * 1000));
      if (nextLyric === activeLyric) return;
      lyricLines[activeLyric]?.classList.remove('active');
      activeLyric = nextLyric;
      lyricLines[activeLyric]?.classList.add('active');
      lyricLines[activeLyric]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    const stopIntro = () => {
      audio.pause();
      audio.currentTime = 0;
      audio.removeEventListener('play', updatePlayback);
      audio.removeEventListener('pause', updatePlayback);
      audio.removeEventListener('timeupdate', updateLyrics);
      audio.removeEventListener('loadedmetadata', updateLyrics);
    };

    audio.volume = 0.75;
    audio.addEventListener('play', updatePlayback);
    audio.addEventListener('pause', updatePlayback);
    audio.addEventListener('timeupdate', updateLyrics);
    audio.addEventListener('loadedmetadata', updateLyrics);
    audio.play().catch(() => { playbackStatus.textContent = 'Nhấn nút phát để nghe bài hát'; });
    playToggle.addEventListener('click', () => {
      if (audio.paused) audio.play().catch(() => { playbackStatus.textContent = 'Không phát được tệp nhạc'; });
      else audio.pause();
    });
    seek.addEventListener('input', () => {
      if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) / 1000 * audio.duration;
    });
    app.querySelector('#song-intro-home').addEventListener('click', renderHome);
    app.querySelector('#song-start-game').addEventListener('click', () => {
      stopIntro();
      currentCleanup = mountLesson(LESSONS.displacement.mount);
      showGuide();
    });

    return stopIntro;
  }

  async function renderConnectionDialog() {
    const ports = await window.physicsBridge.listSerialPorts();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal">
      <div class="modal-head"><div><h2>Kết nối cảm biến</h2><p>USB Serial · JSON mỗi dòng · 115200 baud</p></div><button class="icon-btn" data-close>×</button></div>
      <label>Cổng thiết bị<select id="serial-port">
        <option value="">Chế độ mô phỏng</option>
        ${ports.map((port) => `<option value="${port.path}">${port.friendlyName || port.path} — ${port.path}</option>`).join('')}
      </select></label>
      <div class="code-hint"><code>{"type":"force","value":24.5}</code></div>
      <button class="primary wide" data-connect>${ports.length ? 'Kết nối' : 'Không tìm thấy thiết bị — tiếp tục mô phỏng'}</button>
    </div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelector('[data-close]').addEventListener('click', close);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    overlay.querySelector('[data-connect]').addEventListener('click', async () => {
      const path = overlay.querySelector('#serial-port').value;
      if (!path) { close(); return; }
      const result = await window.physicsBridge.connectSerial({ path, baudRate: 115200 });
      if (result.ok) {
        document.querySelector('#connection-button span').textContent = 'Cảm biến lực: đã nối';
        document.querySelector('#connection-button').classList.add('connected');
        window.ui.showToast('Đã kết nối cảm biến', 'success');
        close();
      } else window.ui.showToast(result.error, 'error');
    });
  }

  window.physicsBridge.onSensorError((message) => window.ui.showToast(`Lỗi cảm biến: ${message}`, 'error'));
  window.physicsBridge.onSensorWarning((message) => console.warn(message));
  window.physicsBridge.onSensorConnection((status) => {
    sensorConnection = status;
    const button = document.querySelector('#connection-button');
    if (status?.connected) {
      lastSensorError = '';
      if (button) {
        button.querySelector('span').textContent = 'Cảm biến lực: đã nối';
        button.classList.add('connected');
      }
      window.ui.showToast('Đã nối cảm biến lực', 'success');
      return;
    }
    if (button) {
      button.querySelector('span').textContent = 'Cảm biến lực: đang chờ';
      button.classList.remove('connected');
    }
    if (status?.error && status.error !== lastSensorError) {
      lastSensorError = status.error;
      window.ui.showToast(`Chưa mở được ${status.path}: ${status.error}`, 'error');
    }
  });
  renderHome();
})();
