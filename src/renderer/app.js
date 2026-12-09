(() => {
  const app = document.querySelector('#app');
  const toast = document.querySelector('#toast');
  let currentCleanup = null;
  let activeGuide = null;
  let activeSubject = null;
  let sensorConnection = null;
  let lastSensorError = '';

  // Bài học theo môn. Hướng dẫn chỉ ghi mã câu đọc (voice-lines.js): chữ hiện ra và giọng đọc là một.
  const SUBJECTS = [
    { id: 'physics', name: 'Vật lý', icon: 'pendulum', lessons: ['displacement', 'newton'] },
    { id: 'chemistry', name: 'Hóa học', icon: 'flask', lessons: ['atom'] },
    { id: 'math', name: 'Toán học', icon: 'pi', lessons: ['sets'] }
  ];
  const LESSONS = {
    displacement: {
      title: 'Khu vườn trên mây', subtitle: 'Quãng đường, tốc độ, độ dịch chuyển và vận tốc', photo: 'squirrel',
      guide: { title: 'Khu vườn trên mây', intro: 'g1-gioi-thieu', steps: ['g1-hd-1', 'g1-hd-2', 'g1-hd-3', 'g1-hd-4'], takeaway: 'g1-ghi-nho' },
      mount: () => window.DisplacementLesson.mount()
    },
    newton: {
      title: 'Lực và gia tốc', subtitle: 'Kéo xe tải · a = F / m', photo: 'truck',
      guide: { title: 'Lực và gia tốc', intro: 'g2-gioi-thieu', steps: ['g2-hd-1', 'g2-hd-2', 'g2-hd-3'] },
      mount: () => window.NewtonLesson.mount()
    },
    sets: {
      title: 'Tập hợp', subtitle: 'Kéo hình vào đúng nhóm', photo: 'sets',
      guide: { title: 'Tập hợp', intro: 'toan-gioi-thieu', steps: ['toan-hd-1', 'toan-hd-2', 'toan-hd-3'] },
      mount: () => window.SetsLesson.mount()
    },
    atom: {
      title: 'Cấu tạo nguyên tử', subtitle: 'Xếp proton, neutron và electron', photo: 'lab',
      guide: { title: 'Cấu tạo nguyên tử', intro: 'hoa-gioi-thieu', steps: ['hoa-hd-1', 'hoa-hd-2', 'hoa-hd-3'] },
      mount: () => window.AtomLesson.mount()
    }
  };
  const line = (id) => window.VoiceLines.text(id);
  const iconPaths = {
    book: 'M12 7c-3-2-6-2-9-1v12c3-1 6-1 9 1 3-2 6-2 9-1V6c-3-1-6-1-9 1v12',
    back: 'm12 5-7 7 7 7M5 12h14',
    right: 'M4 12h15m-6-6 6 6-6 6',
    info: 'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z',
    volume: 'M11 5 6 9H3v6h3l5 4ZM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
    pendulum: 'M4 3h16m-8 0L7 14m-3 5a12 12 0 0 0 16-3M10 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    flask: 'M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M7 15h10M10 18h.01m4-5h.01',
    pi: 'M4 9c0-2 1.5-3 3.5-3H21M9 6c0 6-1 10-3 13m9-13v10c0 2 1 3 2.5 3S20 18 20 16.5',
    shuffle: 'M3 6h3c5 0 5 12 10 12h5m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-4m4-4c1-2 2-4 4-4h3m-3-3 3 3-3 3'
  };
  const icon = (name) => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[name]}"/></svg>`;
  let lessonStart = null; // việc bài học làm khi học sinh đóng hướng dẫn lần đầu (ví dụ đọc bước 1)

  window.ui = {
    icon,
    showToast(message, type = 'info') {
      delete toast.dataset.sensorToast;
      toast.hidden = false;
      toast.textContent = message;
      toast.className = `toast show ${type}`;
      clearTimeout(window.ui.toastTimer);
      window.ui.toastTimer = setTimeout(() => toast.className = 'toast', 2600);
    },
    openLesson,
    lessonShell(title, subtitle, content, actions = '') {
      app.innerHTML = `
        <main class="lesson-page">
          <header class="topbar">
            <button class="icon-btn" data-lesson-back aria-label="Về danh sách bài học">${icon('back')}</button>
            <div class="topbar-title"><strong>${title}</strong><span>${subtitle}</span></div>
            <div class="topbar-actions">${actions}<button class="chip" data-guide>${icon('info')} Hướng dẫn</button></div>
          </header>
          <section class="lesson-content">${content}</section>
        </main>`;
      app.querySelector('[data-lesson-back]').addEventListener('click', returnToSubject);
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
        <div class="guide-heading"><div><span class="guide-kicker">HƯỚNG DẪN</span><h2 id="guide-title">${activeGuide.title}</h2></div><button class="icon-btn" data-guide-voice aria-label="Nghe lại">${icon('volume')}</button></div>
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
    renderCatalog();
    window.Voice.play('home-chao');
  }

  function returnToSubject() {
    renderCatalog(activeSubject, true);
  }

  function renderCatalog(subject = null, moveFocus = false) {
    cleanup();
    activeGuide = null;
    activeSubject = subject;
    if (!showsSensorStatus() && toast.hasAttribute('data-sensor-toast')) {
      toast.hidden = true;
      toast.classList.remove('show');
    }
    app.innerHTML = `
      <main class="home${subject ? ' subject-page' : ''}"${subject ? ` data-course="${subject.id}"` : ''}>
        <header class="hero">
          ${subject
            ? `<button class="catalog-back" data-catalog-back>${icon('back')} Các môn học</button>`
            : `<span class="home-mark" aria-hidden="true">${icon('book')}</span>`}
          ${showsSensorStatus() ? '<button class="connection-pill" id="connection-button"><i aria-hidden="true"></i><span></span></button>' : ''}
        </header>
        <div class="home-catalog">
          <div class="catalog-heading">
            <h1 class="home-heading" tabindex="-1">${subject ? subject.name : 'Phòng học tương tác'}</h1>
            <p>${subject ? 'Chọn bài học' : 'Chọn môn học'}</p>
          </div>
          ${subject ? `
            <div class="subject-lessons">
              ${subject.lessons.map((id) => {
                const lesson = LESSONS[id];
                return `<button class="lesson-card" data-lesson="${id}">
                  <img src="assets/photos/${lesson.photo}.jpg" alt="" draggable="false">
                  <span class="lesson-copy"><strong>${lesson.title}</strong><small>${lesson.subtitle}</small></span>
                  <span class="lesson-open" aria-hidden="true">Mở bài ${icon('right')}</span>
                </button>`;
              }).join('')}
            </div>` : `
            <div class="subject-grid">
              ${SUBJECTS.map((entry) => `
                <button class="subject-card" data-subject="${entry.id}">
                  <span class="subject-symbol">${icon(entry.icon)}</span>
                  <strong class="subject-title">${entry.name}</strong>
                  <span class="subject-count">${entry.lessons.length} bài học</span>
                  <span class="subject-open">${icon('right')}</span>
                </button>`).join('')}
            </div>`}
        </div>
      </main>`;

    app.querySelectorAll('[data-subject]').forEach((button, index) => {
      button.addEventListener('click', () => renderCatalog(SUBJECTS[index], true));
    });
    app.querySelector('[data-catalog-back]')?.addEventListener('click', () => {
      renderCatalog();
      app.querySelector(`[data-subject="${subject.id}"]`).focus();
    });
    app.querySelectorAll('[data-lesson]').forEach((button) => button.addEventListener('click', () => openLesson(button.dataset.lesson)));
    updateSensorStatus();
    app.querySelector('#connection-button')?.addEventListener('click', renderConnectionDialog);
    if (moveFocus) app.querySelector('.home-heading').focus();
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
    // Mốc bắt đầu từng câu, tính bằng giây theo bản thu assets/garden/song.wav.
    const lyrics = [
      { start: 7.7, text: 'Khỉ Vàng thích chạy vòng quanh,' },
      { start: 9.8, text: '<em>(Vòng quanh! Vòng quanh!)</em>' },
      { start: 11.5, text: 'Đi qua đi lại, đường uốn quanh co.' },
      { start: 15.2, text: 'Đếm hết bước chân, dài bao nhiêu mét?' },
      { start: 19.0, text: 'Đó là <strong>QUÃNG ĐƯỜNG</strong>, Khỉ Vàng đi qua!' },
      { start: 21.8, text: '<em>(Đi nhanh! Đi chậm!)</em>' },
      { start: 22.7, text: 'Chạy nhanh như gió, hay đi thật chậm,' },
      { start: 26.4, text: 'Nhanh chậm thế nào, gọi là <strong>TỐC ĐỘ</strong>!' },
      { start: 30.2, text: 'Voi Lam không thích vòng quanh,' },
      { start: 32.1, text: '<em>(Đi thẳng! Đi thẳng!)</em>' },
      { start: 33.9, text: 'Nhìn từ điểm <strong>ĐẦU</strong>, nhìn tới điểm <strong>CUỐI</strong>.' },
      { start: 37.7, text: 'Vẽ một mũi tên, lao thẳng một mạch,' },
      { start: 41.4, text: 'Đó là <strong>DỊCH CHUYỂN</strong>, từ Đầu đến Cuối thôi!' },
      { start: 44.3, text: '<em>(Đi thẳng! Tới đích!)</em>' },
      { start: 45.2, text: 'Cứ hướng mũi tên, Voi Lam bước tới,' },
      { start: 48.9, end: 52.3, text: 'Đi thẳng nhanh vèo, <strong>VẬN TỐC</strong> về đích thôi!' }
    ];
    const audioSource = 'assets/garden/song.wav';

    app.innerHTML = `
      <main class="song-intro-page">
        <header class="song-intro-topbar">
          <button class="icon-btn" id="song-intro-back" aria-label="Về danh sách bài học">${icon('back')}</button>
          <div class="song-intro-title"><small>TRƯỚC KHI BẮT ĐẦU</small><strong>Khu Vườn Trên Mây</strong></div>
        </header>
        <section class="song-intro-content">
          <div class="song-visual-column">
            <div class="song-scene" aria-label="Hoạt cảnh Khỉ Vàng chạy quanh vườn và Voi Lam đi thẳng tới hội chợ">
              <div class="song-winding-path"></div><div class="song-straight-path"></div>
              <div class="song-fair"><small>HỘI CHỢ</small></div>
              <img class="song-character song-monkey" src="assets/garden/song-monkey.svg" alt="Khỉ Vàng">
              <img class="song-character song-elephant" src="assets/garden/song-elephant.svg" alt="Voi Lam">
              <div class="song-scene-caption"><strong>Quãng đường · Tốc độ · Dịch chuyển · Vận tốc</strong></div>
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
            <div class="song-lyrics" id="song-lyrics">${lyrics.map(({ text }, index) => `<p data-lyric="${index}">${text}</p>`).join('')}</div>
            <button class="primary song-start-button" id="song-start-game">Vào trò chơi <span>→</span></button>
          </aside>
        </section>
      </main>`;

    const audio = app.querySelector('#garden-song');
    const playbackStatus = app.querySelector('#song-playback-status');
    const playToggle = app.querySelector('#song-play-toggle');
    const seek = app.querySelector('#song-seek');
    const lyricsPanel = app.querySelector('#song-lyrics');
    const lyricLines = [...app.querySelectorAll('[data-lyric]')];
    const lyricTrack = audio.addTextTrack('metadata', 'Lời bài hát', 'vi');
    lyrics.forEach((lyric, index) => {
      const cue = new VTTCue(lyric.start, lyric.end ?? lyrics[index + 1].start, '');
      cue.id = String(index);
      lyricTrack.addCue(cue);
    });
    lyricTrack.mode = 'hidden';
    let activeLyric = null;

    function updatePlayback() {
      const playing = !audio.paused;
      playToggle.textContent = playing ? 'Ⅱ' : '▶';
      playToggle.setAttribute('aria-label', playing ? 'Tạm dừng bài hát' : 'Phát bài hát');
      playToggle.title = playing ? 'Tạm dừng bài hát' : 'Phát bài hát';
      playbackStatus.textContent = playing ? 'Đang phát' : audio.ended ? 'Đã phát xong' : 'Đã tạm dừng';
    }

    function updateProgress() {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      seek.value = String(Math.round(audio.currentTime / audio.duration * 1000));
    }

    function updateLyrics() {
      const cue = lyricTrack.activeCues[0];
      const nextLyric = cue ? lyricLines[Number(cue.id)] : null;
      if (nextLyric === activeLyric) return;
      activeLyric?.classList.remove('active');
      activeLyric?.removeAttribute('aria-current');
      activeLyric = nextLyric;
      activeLyric?.classList.add('active');
      activeLyric?.setAttribute('aria-current', 'true');
      activeLyric?.scrollIntoView({ block: 'nearest' });
      if (!activeLyric && audio.currentTime < lyrics[0].start) lyricsPanel.scrollTop = 0;
    }

    const stopIntro = () => {
      audio.pause();
      audio.currentTime = 0;
      audio.removeEventListener('play', updatePlayback);
      audio.removeEventListener('pause', updatePlayback);
      audio.removeEventListener('ended', updatePlayback);
      audio.removeEventListener('timeupdate', updateProgress);
      audio.removeEventListener('loadedmetadata', updateProgress);
      lyricTrack.removeEventListener('cuechange', updateLyrics);
    };

    audio.volume = 0.75;
    audio.addEventListener('play', updatePlayback);
    audio.addEventListener('pause', updatePlayback);
    audio.addEventListener('ended', updatePlayback);
    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('loadedmetadata', updateProgress);
    lyricTrack.addEventListener('cuechange', updateLyrics);
    audio.play().catch(() => { playbackStatus.textContent = 'Nhấn nút phát để nghe bài hát'; });
    playToggle.addEventListener('click', () => {
      if (audio.paused) audio.play().catch(() => { playbackStatus.textContent = 'Không phát được tệp nhạc'; });
      else audio.pause();
    });
    seek.addEventListener('input', () => {
      if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) / 1000 * audio.duration;
    });
    app.querySelector('#song-intro-back').addEventListener('click', returnToSubject);
    app.querySelector('#song-start-game').addEventListener('click', () => {
      stopIntro();
      currentCleanup = mountLesson(LESSONS.displacement.mount);
      showGuide();
    });

    return stopIntro;
  }

  function showsSensorStatus() {
    return !activeSubject || activeSubject.id === 'physics';
  }

  function updateSensorStatus() {
    const button = app.querySelector('#connection-button');
    if (!button) return;
    const connected = Boolean(sensorConnection?.connected);
    button.classList.toggle('connected', connected);
    button.querySelector('span').textContent = connected ? 'Cảm biến lực: đã nối'
      : sensorConnection?.retrying ? 'Cảm biến lực: đang chờ' : 'Cảm biến lực: chưa nối';
  }

  function showSensorToast(message, type) {
    if (!showsSensorStatus()) return;
    window.ui.showToast(message, type);
    toast.dataset.sensorToast = '';
  }

  async function renderConnectionDialog(event) {
    const trigger = event.currentTarget;
    const ports = await window.physicsBridge.listSerialPorts();
    if (!trigger.isConnected || document.querySelector('.modal-overlay')) return;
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
        sensorConnection = { connected: true, path };
        updateSensorStatus();
        showSensorToast('Đã kết nối cảm biến', 'success');
        close();
      } else showSensorToast(result.error, 'error');
    });
  }

  window.physicsBridge.onSensorError((message) => showSensorToast(`Lỗi cảm biến: ${message}`, 'error'));
  window.physicsBridge.onSensorWarning((message) => console.warn(message));
  window.physicsBridge.onSensorConnection((status) => {
    sensorConnection = status;
    updateSensorStatus();
    if (status?.connected) {
      lastSensorError = '';
      showSensorToast('Đã nối cảm biến lực', 'success');
      return;
    }
    if (showsSensorStatus() && status?.error && status.error !== lastSensorError) {
      lastSensorError = status.error;
      showSensorToast(`Chưa mở được ${status.path}: ${status.error}`, 'error');
    }
  });
  renderHome();
})();
