// Vật lý · Game 1: Khu vườn trên mây (quãng đường, độ dịch chuyển, vận tốc).
// Bản đồ 7 × 5 ô (mỗi ô 1 m). Hái đủ 2 loại quả (trả lời đúng câu hỏi) rồi tới Hội chợ.
// Mọi bước đều có loa đọc (câu đọc ở voice-lines.js, câu hỏi ở questions.js).
(() => {
  const COLS = 7;
  const ROWS = 5;
  const METERS_PER_CELL = 1;
  const FAIR = { x: 6, y: 0 };
  const STARTS = [{ x: 0, y: 4 }, { x: 0, y: 3 }];
  const DICE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const DIRECTIONS = {
    north: { key: 'north', name: 'Bắc', icon: '↑', dx: 0, dy: -1, voice: 'huong-bac' },
    east: { key: 'east', name: 'Đông', icon: '→', dx: 1, dy: 0, voice: 'huong-dong' },
    south: { key: 'south', name: 'Nam', icon: '↓', dx: 0, dy: 1, voice: 'huong-nam' },
    west: { key: 'west', name: 'Tây', icon: '←', dx: -1, dy: 0, voice: 'huong-tay' }
  };
  const FRUIT_TYPES = [
    { id: 'apple', name: 'quả táo', icon: '🍎', voice: 'g1-hai-tao' },
    { id: 'orange', name: 'quả cam', icon: '🍊', voice: 'g1-hai-cam' }
  ];
  const TREES_PER_FRUIT = 2;
  const REQUIRED_FRUIT_TYPES = FRUIT_TYPES.length;
  const HAZARD_TYPES = [
    { type: 'mud', name: 'Vũng bùn', voice: 'g1-bun' },
    { type: 'thorn', name: 'Bụi gai', voice: 'g1-gai', icon: '🌵' },
    { type: 'hole', name: 'Hố sâu', voice: 'g1-ho' }
  ];
  const DEFAULT_FRUITS = [
    { type: 'apple', x: 2, y: 2 }, { type: 'apple', x: 5, y: 3 },
    { type: 'orange', x: 3, y: 0 }, { type: 'orange', x: 1, y: 1 }
  ];
  const DEFAULT_HAZARDS = [{ type: 'mud', x: 3, y: 3 }, { type: 'thorn', x: 4, y: 1 }, { type: 'hole', x: 6, y: 2 }];
  const { QUESTIONS: PHYSICS_QUESTIONS, voiceClips } = window.PhysicsQuestions;
  const Voice = window.Voice;
  const L = window.VoiceLines;

  function withFruitInfo(fruit, index) {
    const info = FRUIT_TYPES.find((type) => type.id === fruit.type);
    return { ...fruit, ...info, type: info.id, instance: `${info.id}-${index}` };
  }
  function withHazardInfo(hazard) {
    return { ...HAZARD_TYPES.find((type) => type.type === hazard.type), ...hazard };
  }

  function mount() {
    window.ui.lessonShell('Khu vườn trên mây', 'Vật lý · Game 1 · Quãng đường và độ dịch chuyển', `
      <div class="garden-layout garden-small">
        <section class="garden-board-panel">
          <div class="garden-board-head">
            <div class="garden-turn" id="garden-turn"></div>
            <div class="fair-label">Đích · Hội chợ</div>
          </div>
          <div class="game-caption" id="game-caption" aria-live="polite"><span>🧭</span><strong>Bấm nút xúc xắc</strong></div>
          <div class="garden-grid" id="garden-grid"></div>
          <div class="garden-legend"><span>Hái đủ táo và cam để tới đích</span><span class="legend-hazard">⚠ Bùn · Gai · Hố: mất lượt</span></div>
        </section>
        <aside class="garden-sidebar">
          <div class="garden-player-card" id="garden-player-card">
            <img src="assets/garden/squirrel.svg" alt="Sóc Nâu">
            <div><small>ĐẾN LƯỢT</small><strong id="garden-player-name">Sóc Nâu</strong></div>
            <span class="turn-token" id="turn-token">1</span>
          </div>
          <label class="opponent-control">Chơi với
            <select id="opponent-mode"><option value="cpu">Robot</option><option value="human">Bạn</option></select>
          </label>
          <div class="fruit-basket"><div><small>GIỎ QUẢ · CẦN 2 LOẠI</small><strong id="fruit-basket"></strong></div></div>
          <div class="garden-dice-row">
            <div class="garden-dice" id="garden-dice">?</div>
            <div><small>SỐ BƯỚC</small><strong id="step-status">Chưa gieo</strong><span id="plan-status">Bấm xúc xắc</span></div>
          </div>
          <button class="primary wide" id="garden-roll">Gieo xúc xắc</button>
          <div class="direction-panel" id="direction-panel">
            <small>CHỌN ĐƯỜNG ĐI</small>
            <div class="direction-pad">
              <button data-direction="north" aria-label="Bắc">↑<small>BẮC</small></button>
              <button data-direction="west" aria-label="Tây">←<small>TÂY</small></button>
              <button class="center" id="undo-step" aria-label="Xóa bước">↶<small>XÓA</small></button>
              <button data-direction="east" aria-label="Đông">→<small>ĐÔNG</small></button>
              <button data-direction="south" aria-label="Nam">↓<small>NAM</small></button>
            </div>
            <button class="garden-go" id="execute-route" disabled>Đi ▶</button>
          </div>
        </aside>
      </div>`, `<button class="chip" id="shuffle-map">${window.ui.icon('shuffle')} Đổi bản đồ</button>`);

    const state = {
      players: [
        { id: 'soc', name: 'Sóc Nâu', image: 'assets/garden/squirrel.svg', color: '#ff9e42' },
        { id: 'robot', name: 'Robot', image: 'assets/garden/robot.svg', color: '#72c7ff' }
      ].map((player, index) => ({
        ...player, x: STARTS[index].x, y: STARTS[index].y, startX: STARTS[index].x, startY: STARTS[index].y,
        distance: 0, collected: new Set(), history: [{ ...STARTS[index] }]
      })),
      turn: 0,
      mode: 'cpu',
      phase: 'await-roll',
      roll: 0,
      plan: [],
      startedAt: Date.now(),
      alive: true,
      finished: false,
      timers: new Set(),
      pawns: [],
      audioContext: null,
      activeQuizResolve: null,
      questionDeck: [],
      lastQuestionId: null,
      fruits: [],
      hazards: []
    };
    const grid = document.querySelector('#garden-grid');
    grid.style.setProperty('--garden-cols', COLS);
    grid.style.setProperty('--garden-rows', ROWS);

    function wait(ms) {
      return new Promise((resolve) => {
        const timer = setTimeout(() => { state.timers.delete(timer); resolve(); }, ms);
        state.timers.add(timer);
      });
    }
    // Đọc và chờ đọc xong (tối đa maxMs, phòng khi thiếu file âm thanh).
    function say(ids, maxMs = 8000) {
      return Promise.race([Voice.play(ids), wait(maxMs)]);
    }
    function key(x, y) { return `${x},${y}`; }
    function cellAt(x, y) { return grid.querySelector(`[data-x="${x}"][data-y="${y}"]`); }
    function currentPlayer() { return state.players[state.turn]; }
    function isCpuTurn() { return state.mode === 'cpu' && state.turn === 1; }
    function fruitAt(x, y) { return state.fruits.find((fruit) => fruit.x === x && fruit.y === y); }
    function hazardAt(x, y) { return state.hazards.find((hazard) => hazard.x === x && hazard.y === y); }
    function inside(x, y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS; }
    function isStart(x, y) { return STARTS.some((start) => start.x === x && start.y === y); }
    function playerVoice(player, kind) {
      if (player.id === 'robot') return `g1-${kind}-robot`;
      return player.id === 'soc-2' ? `g1-${kind}-soc-2` : `g1-${kind}-soc`;
    }

    function shuffled(items) {
      const result = [...items];
      for (let index = result.length - 1; index > 0; index--) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
      }
      return result;
    }

    // Đường đi ngắn nhất (BFS) tránh chướng ngại; dùng cho Robot và để kiểm tra bản đồ.
    function distancesFrom(start, hazards) {
      const blocked = new Set(hazards.map((hazard) => key(hazard.x, hazard.y)));
      const distances = new Map([[key(start.x, start.y), 0]]);
      const queue = [start];
      while (queue.length) {
        const current = queue.shift();
        for (const direction of Object.values(DIRECTIONS)) {
          const x = current.x + direction.dx;
          const y = current.y + direction.dy;
          if (!inside(x, y) || blocked.has(key(x, y)) || distances.has(key(x, y))) continue;
          distances.set(key(x, y), distances.get(key(current.x, current.y)) + 1);
          queue.push({ x, y });
        }
      }
      return distances;
    }

    function layoutIsPlayable(fruits, hazards) {
      return STARTS.every((start) => {
        const distances = distancesFrom(start, hazards);
        const reachable = [FAIR, ...fruits].every((target) => distances.has(key(target.x, target.y)));
        const nearbyFruit = fruits.some((fruit) => distances.get(key(fruit.x, fruit.y)) <= 4);
        return reachable && nearbyFruit;
      });
    }

    function generateMapLayout() {
      const free = [];
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (!(x === FAIR.x && y === FAIR.y) && !isStart(x, y)) free.push({ x, y });
        }
      }
      const fruitCount = FRUIT_TYPES.length * TREES_PER_FRUIT;
      for (let attempt = 0; attempt < 100; attempt++) {
        const cells = shuffled(free);
        const fruits = cells.slice(0, fruitCount).map((cell, index) => withFruitInfo({ ...cell, type: FRUIT_TYPES[index % FRUIT_TYPES.length].id }, index));
        const hazards = cells.slice(fruitCount, fruitCount + HAZARD_TYPES.length).map((cell, index) => withHazardInfo({ ...cell, type: HAZARD_TYPES[index].type }));
        // Không đặt chướng ngại ngay cạnh Hang để lượt đầu không bị mất ngay.
        if (hazards.some((hazard) => STARTS.some((start) => Math.abs(start.x - hazard.x) + Math.abs(start.y - hazard.y) <= 1))) continue;
        if (!layoutIsPlayable(fruits, hazards)) continue;
        state.fruits = fruits;
        state.hazards = hazards;
        return;
      }
      state.fruits = DEFAULT_FRUITS.map(withFruitInfo);
      state.hazards = DEFAULT_HAZARDS.map(withHazardInfo);
    }

    function createMap() {
      grid.replaceChildren();
      state.pawns = [];
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const cell = document.createElement('div');
          cell.className = 'garden-cell';
          cell.dataset.x = x;
          cell.dataset.y = y;
          const fruit = fruitAt(x, y);
          const hazard = hazardAt(x, y);
          if (x === FAIR.x && y === FAIR.y) {
            cell.classList.add('fair-cell');
            cell.innerHTML = '<b class="fair-flag">ĐÍCH</b><span class="map-object fair-tent">🎪</span><small>HỘI CHỢ</small>';
          } else if (fruit) {
            cell.classList.add('fruit-cell');
            cell.dataset.fruit = fruit.instance;
            cell.dataset.fruitType = fruit.type;
            cell.setAttribute('aria-label', `Cây ${fruit.name}`);
            cell.innerHTML = `<span class="map-object fruit-object" aria-hidden="true">${fruit.icon}</span>`;
          } else if (hazard) {
            cell.classList.add('hazard-cell', hazard.type);
            cell.dataset.hazard = hazard.type;
            cell.setAttribute('aria-label', hazard.name);
            const art = hazard.type === 'mud'
              ? '<span class="map-object hazard-object mud-art"><i></i><i></i><i></i></span>'
              : hazard.type === 'hole'
                ? '<span class="map-object hazard-object hole-art"></span>'
                : `<span class="map-object hazard-object thorn-art">${hazard.icon}</span>`;
            cell.innerHTML = `<b class="hazard-warning">!</b>${art}<small>${hazard.name.toUpperCase()}</small>`;
          } else if (isStart(x, y)) {
            cell.classList.add('cave-cell');
            cell.innerHTML = '<span class="map-object">🪵</span><small>HANG SÓC</small>';
          } else {
            cell.innerHTML = '<span class="garden-flower">✦</span>';
          }
          grid.appendChild(cell);
        }
      }
      state.players.forEach((player, index) => {
        const pawn = document.createElement('div');
        pawn.className = `squirrel-pawn squirrel-${index + 1}${player.id === 'robot' ? ' robot-pawn' : ''}`;
        pawn.dataset.shortName = player.name.toUpperCase();
        pawn.innerHTML = `<img src="${player.image}" alt="${player.name}"><span>${index + 1}</span>`;
        state.pawns.push(pawn);
      });
    }

    function placePawns(animateIndex = -1) {
      state.players.forEach((player, index) => {
        const pawn = state.pawns[index];
        const cell = cellAt(player.x, player.y);
        if (cell && pawn.parentElement !== cell) {
          pawn.classList.remove('active');
          cell.appendChild(pawn);
        }
        pawn.classList.toggle('active', index === state.turn);
        if (index === animateIndex) {
          pawn.classList.remove('hopping');
          requestAnimationFrame(() => pawn.classList.add('hopping'));
        }
      });
    }

    function playClack(pitch = 140) {
      if (!state.audioContext) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        state.audioContext = new AudioContext();
      }
      const context = state.audioContext;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(pitch, context.currentTime);
      gain.gain.setValueAtTime(.08, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .055);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + .06);
    }

    function showCaption(message, tone = 'info') {
      const caption = document.querySelector('#game-caption');
      if (!caption) return;
      const icons = { info: '🧭', success: '✨', danger: '⚠️', review: '📍' };
      caption.className = `game-caption visible ${tone}`;
      caption.querySelector('span').textContent = icons[tone] || icons.info;
      caption.querySelector('strong').textContent = message;
    }

    async function showDicePopup(value, playerName) {
      const overlay = document.createElement('div');
      overlay.className = 'garden-roll-overlay';
      overlay.innerHTML = `<div class="garden-roll-popup"><small>${playerName.toUpperCase()} GIEO XÚC XẮC</small><strong>⚀</strong><span>…</span></div>`;
      document.querySelector('.lesson-page').appendChild(overlay);
      const face = overlay.querySelector('strong');
      for (let i = 0; i < 8; i++) {
        face.textContent = DICE[Math.floor(Math.random() * 6)];
        face.classList.toggle('tilt', i % 2 === 0);
        playClack(110 + Math.random() * 90);
        await wait(85 + i * 7);
        if (!state.alive) return;
      }
      face.textContent = DICE[value - 1];
      overlay.querySelector('small').textContent = 'ĐƯỢC';
      overlay.querySelector('span').textContent = `${value} bước`;
      overlay.querySelector('.garden-roll-popup').classList.add('done');
      playClack(230);
      await wait(700);
      overlay.classList.add('closing');
      await wait(160);
      overlay.remove();
    }

    // Chỉ ghi vào DOM khi giá trị thay đổi, tránh vẽ lại thừa (rất tốn CPU trên Raspberry Pi).
    function setText(selector, value) {
      const node = document.querySelector(selector);
      if (node && node.textContent !== String(value)) node.textContent = value;
    }
    function setHTML(selector, value) {
      const node = document.querySelector(selector);
      if (node && node.dataset.rendered !== value) {
        node.innerHTML = value;
        node.dataset.rendered = value;
      }
    }

    function updateUI() {
      const player = currentPlayer();
      setHTML('#garden-turn', `<i style="background:${player.color}"></i><span>Lượt của <strong>${player.name}</strong></span>`);
      setText('#garden-player-name', player.name);
      const avatar = document.querySelector('#garden-player-card img');
      if (avatar.getAttribute('src') !== player.image) avatar.setAttribute('src', player.image);
      avatar.alt = player.name;
      setText('#turn-token', state.turn + 1);
      document.querySelector('#garden-player-card').style.setProperty('--player-color', player.color);
      setHTML('#fruit-basket', FRUIT_TYPES.map((fruit) => {
        const collected = player.collected.has(fruit.id);
        return `<span class="${collected ? 'collected' : ''}" role="img" aria-label="${fruit.name}, ${collected ? 'đã hái' : 'chưa hái'}">${fruit.icon}</span>`;
      }).join(' '));
      document.querySelector('#garden-roll').disabled = state.phase !== 'await-roll' || isCpuTurn() || state.finished;
      const started = state.players.some((item) => item.distance > 0) || state.phase !== 'await-roll';
      document.querySelector('#opponent-mode').disabled = started;
      document.querySelector('#shuffle-map').disabled = started || state.turn !== 0;
      updatePlanningControls();
      placePawns();
    }

    // Đường vạch chạm Hội chợ thì dừng ở đó, không bắt phải chọn hết số bước.
    function planReachesFair() {
      const last = state.plan[state.plan.length - 1];
      return Boolean(last && last.toX === FAIR.x && last.toY === FAIR.y);
    }
    function planReady() {
      return state.plan.length > 0 && (state.plan.length === state.roll || planReachesFair());
    }

    function updatePlanningControls() {
      const planning = state.phase === 'planning' && !isCpuTurn();
      const remaining = planReachesFair() ? 0 : Math.max(0, state.roll - state.plan.length);
      document.querySelector('#garden-dice').textContent = state.roll ? DICE[state.roll - 1] : '?';
      setText('#step-status', state.roll ? `${state.roll} bước` : 'Chưa gieo');
      setText('#plan-status', planning
        ? (remaining ? `Chọn thêm ${remaining} bước` : 'Bấm “Đi”')
        : (state.phase === 'moving' || state.phase === 'cpu' ? 'Đang đi…' : 'Bấm xúc xắc'));
      document.querySelectorAll('[data-direction]').forEach((button) => { button.disabled = !planning || remaining === 0; });
      document.querySelector('#undo-step').disabled = !planning || state.plan.length === 0;
      const go = document.querySelector('#execute-route');
      go.disabled = !planning || !planReady();
      go.classList.toggle('ready', !go.disabled);
    }

    function clearRoute() {
      document.querySelectorAll('.route-arrows').forEach((node) => node.remove());
      document.querySelectorAll('.garden-cell.route-target').forEach((cell) => cell.classList.remove('route-target'));
    }

    function renderRoute() {
      clearRoute();
      for (const step of state.plan) {
        const source = cellAt(step.fromX, step.fromY);
        let arrows = source.querySelector('.route-arrows');
        if (!arrows) {
          arrows = document.createElement('span');
          arrows.className = 'route-arrows';
          source.appendChild(arrows);
        }
        arrows.textContent += step.direction.icon;
        cellAt(step.toX, step.toY)?.classList.add('route-target');
      }
      updatePlanningControls();
    }

    function addDirection(directionKey) {
      if (state.phase !== 'planning' || isCpuTurn() || state.plan.length >= state.roll) return;
      if (planReachesFair()) { Voice.play('g1-toi-hoi-cho'); return; }
      const direction = DIRECTIONS[directionKey];
      const player = currentPlayer();
      const previous = state.plan[state.plan.length - 1];
      const fromX = previous ? previous.toX : player.x;
      const fromY = previous ? previous.toY : player.y;
      const toX = fromX + direction.dx;
      const toY = fromY + direction.dy;
      if (!inside(toX, toY)) {
        showCaption('Không đi được, ra ngoài vườn rồi', 'danger');
        playClack(80);
        Voice.play('g1-ra-ngoai');
        return;
      }
      state.plan.push({ direction, fromX, fromY, toX, toY });
      renderRoute();
      if (planReachesFair()) { showCaption('Tới Hội chợ rồi · Bấm “Đi”', 'success'); Voice.play([direction.voice, 'g1-toi-hoi-cho']); }
      else if (planReady()) { showCaption('Xong đường đi · Bấm “Đi”', 'success'); Voice.play([direction.voice, 'g1-bam-di']); }
      else Voice.play(direction.voice);
    }

    function undoDirection() {
      if (state.phase !== 'planning' || !state.plan.length) return;
      state.plan.pop();
      renderRoute();
    }

    async function rollForCurrentPlayer() {
      if (state.phase !== 'await-roll' || state.finished || isCpuTurn()) return;
      state.phase = 'rolling';
      updateUI();
      Voice.stop();
      const value = Math.floor(Math.random() * 6) + 1;
      await showDicePopup(value, currentPlayer().name);
      if (!state.alive) return;
      state.roll = value;
      state.plan = [];
      state.phase = 'planning';
      updateUI();
      showCaption(`Được ${value} bước · Bấm mũi tên để chọn đường`, 'info');
      Voice.play(['g1-duoc', L.number(value), 'buoc', 'g1-chon-huong']);
    }

    // Bốc câu hỏi từ "bộ bài" đã xáo: hết cả bộ mới xáo lại, nên không bị lặp câu.
    function nextQuestion() {
      if (!state.questionDeck.length) {
        const deck = shuffled(PHYSICS_QUESTIONS);
        if (deck.length > 1 && deck[deck.length - 1].id === state.lastQuestionId) [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
        state.questionDeck = deck;
      }
      const question = state.questionDeck.pop();
      state.lastQuestionId = question.id;
      return question;
    }

    async function askPhysicsQuestion(player, fruit) {
      if (isCpuTurn()) {
        await wait(400);
        return state.alive;
      }
      const question = nextQuestion();
      const clips = voiceClips(question);
      const overlay = document.createElement('div');
      overlay.className = 'physics-quiz-overlay';
      overlay.innerHTML = `<div class="physics-quiz-card" role="dialog" aria-modal="true" aria-label="Câu hỏi để hái quả">
        <div class="quiz-header"><div class="quiz-fruit" aria-hidden="true">${fruit.icon}</div><div><small>TRẢ LỜI ĐÚNG ĐỂ HÁI QUẢ</small><strong>Hái ${fruit.name}</strong></div></div>
        <div class="quiz-question"><span>CÂU HỎI</span><button type="button" class="quiz-voice" data-voice aria-label="Nghe lại câu hỏi">🔊 Nghe</button><h2>${question.text}</h2></div>
        <div class="quiz-options">${question.answers.map((answer, index) => `<button class="quiz-option" data-answer="${index}"><b>${String.fromCharCode(65 + index)}</b><span>${answer}</span></button>`).join('')}</div>
        <div class="quiz-mic" data-state="paused"${window.VoiceAnswer?.supported ? '' : ' hidden'}><button type="button" class="quiz-mic-btn" data-mic aria-label="Bật hoặc tắt micro">🎤</button><span class="quiz-mic-text">Nghe xong, em có thể nói đáp án</span></div>
        <p class="quiz-feedback" aria-live="polite">Chạm vào đáp án đúng</p>
      </div>`;
      document.querySelector('.lesson-page').appendChild(overlay);
      let answered = false;
      let micOff = false; // học sinh tự tắt micro
      let readToken = 0;
      const micBox = overlay.querySelector('.quiz-mic');
      const micText = overlay.querySelector('.quiz-mic-text');
      const mic = window.VoiceAnswer?.attach(question, {
        speakerBusy: () => Voice.isPlaying(),
        onState(micState, text) {
          if (answered) return;
          micBox.dataset.state = micState;
          if (micState === 'heard') micText.textContent = `Đang nghe: “${text}”`;
          else if (micState === 'unclear') micText.textContent = `Chưa rõ “${text}” · em nói lại “Đáp án A / Bê / Xê” nhé`;
          else micText.textContent = text;
        },
        onChoice(index, text) {
          const button = overlay.querySelector(`.quiz-option[data-answer="${index}"]`);
          if (answered || !button) return;
          mic.pause(`Em đã chọn ${String.fromCharCode(65 + index)} (“${text}”)`);
          micBox.dataset.state = 'picked';
          button.classList.add('voice-pick');
          const timer = setTimeout(() => { state.timers.delete(timer); button.click(); }, 650);
          state.timers.add(timer);
        }
      });
      // Loa nằm gần micro nên chạy kiểu "bộ đàm": loa đọc thì micro tắt; đọc xong chờ thêm một
      // chút (đuôi âm thanh còn trong bộ đệm loa USB) rồi mới bật micro.
      const MIC_AFTER_SPEAKER_MS = 600;
      const readQuestion = async () => {
        const token = ++readToken;
        mic?.pause('Đang đọc câu hỏi…');
        await Voice.play({ id: question.id, text: clips[question.id] });
        await wait(MIC_AFTER_SPEAKER_MS);
        if (token !== readToken || answered || !state.alive || micOff) return;
        mic?.start();
      };
      overlay.querySelector('[data-voice]').addEventListener('click', readQuestion);
      overlay.querySelector('[data-mic]').addEventListener('click', async () => {
        if (!mic || answered) return;
        if (mic.listening) { micOff = true; mic.pause(); return; }
        micOff = false;
        const token = ++readToken;
        const wasPlaying = Voice.isPlaying();
        Voice.stop();
        if (wasPlaying) await wait(MIC_AFTER_SPEAKER_MS);
        if (token === readToken && !answered && state.alive) mic.start();
      });
      readQuestion();
      return new Promise((resolve) => {
        const finish = (correct) => {
          if (answered) return;
          answered = true;
          mic?.destroy();
          state.activeQuizResolve = null;
          overlay.classList.add('closing');
          setTimeout(() => overlay.remove(), 160);
          resolve(correct);
        };
        state.activeQuizResolve = () => finish(false);
        overlay.querySelectorAll('.quiz-option').forEach((button) => {
          button.addEventListener('click', async () => {
            if (answered || !state.alive || button.disabled) return;
            mic?.destroy();
            micBox.dataset.state = 'done';
            readToken += 1;
            const correct = Number(button.dataset.answer) === question.correct;
            overlay.querySelectorAll('.quiz-option').forEach((item) => {
              item.disabled = true;
              if (Number(item.dataset.answer) === question.correct) item.classList.add('correct');
            });
            button.classList.add(correct ? 'selected-correct' : 'wrong');
            const feedback = overlay.querySelector('.quiz-feedback');
            feedback.textContent = correct ? `Đúng rồi! ${question.explain}` : `Chưa đúng. ${question.explain}`;
            feedback.classList.add(correct ? 'success' : 'error');
            playClack(correct ? 320 : 75);
            // Đợi đọc xong lời giải thích để học sinh kịp nghe.
            const feedbackClip = `${question.id}-${correct ? 'dung' : 'sai'}`;
            await Promise.all([wait(900), say({ id: feedbackClip, text: clips[feedbackClip] }, 10000)]);
            if (!state.alive) return;
            finish(correct);
          });
        });
      });
    }

    async function moveOneStep(player, direction, stepNumber) {
      const nextX = player.x + direction.dx;
      const nextY = player.y + direction.dy;
      if (!inside(nextX, nextY)) return { stopped: true };
      if (nextX === FAIR.x && nextY === FAIR.y && player.collected.size < REQUIRED_FRUIT_TYPES) {
        showCaption('Cổng chưa mở · Cần hái đủ 2 loại quả', 'danger');
        await say('g1-cong-dong');
        return { stopped: true };
      }
      const targetCell = cellAt(nextX, nextY);
      targetCell?.classList.add('step-preview');
      showCaption(`${player.name} đi về hướng ${direction.name} · bước ${stepNumber}`, 'info');
      playClack(180);
      Voice.play(L.number(stepNumber));
      await wait(320);
      if (!state.alive) return { stopped: true };
      player.x = nextX;
      player.y = nextY;
      player.distance += METERS_PER_CELL;
      player.history.push({ x: nextX, y: nextY });
      updateUI();
      placePawns(state.turn);
      targetCell?.classList.remove('step-preview');
      targetCell?.classList.add('step-landed');
      await wait(620);
      targetCell?.classList.remove('step-landed');
      const fruit = fruitAt(player.x, player.y);
      if (fruit && !player.collected.has(fruit.type)) {
        const correct = await askPhysicsQuestion(player, fruit);
        if (!state.alive) return { stopped: true };
        if (correct) await collectFruit(player, fruit);
        else {
          showCaption('Chưa hái được · Thử cây khác nhé', 'danger');
          await say('g1-chua-hai');
        }
      }
      if (player.x === FAIR.x && player.y === FAIR.y && player.collected.size >= REQUIRED_FRUIT_TYPES) {
        await finishGame(player);
        return { stopped: true, won: true };
      }
      const hazard = hazardAt(player.x, player.y);
      if (hazard) {
        cellAt(player.x, player.y)?.classList.add('hazard-hit');
        showCaption(`${hazard.name} · Mất lượt!`, 'danger');
        await say(hazard.voice);
        cellAt(player.x, player.y)?.classList.remove('hazard-hit');
        return { stopped: true, hazard: true };
      }
      return { stopped: false };
    }

    async function collectFruit(player, fruit) {
      player.collected.add(fruit.type);
      cellAt(fruit.x, fruit.y)?.classList.add(`collected-by-${state.turn + 1}`, 'fruit-burst');
      updateUI();
      const done = player.collected.size === REQUIRED_FRUIT_TYPES;
      showCaption(done ? 'Đủ 2 loại quả · Đi tới Hội chợ nào!' : `${player.name} hái được ${fruit.name}!`, 'success');
      await say(done ? [fruit.voice, 'g1-du-qua'] : fruit.voice);
    }

    function gridPoint(position) {
      const gridRect = grid.getBoundingClientRect();
      const rect = cellAt(position.x, position.y).getBoundingClientRect();
      return { x: rect.left - gridRect.left + rect.width / 2, y: rect.top - gridRect.top + rect.height / 2 };
    }

    // Vẽ lại hành trình: đường xanh = quãng đường, mũi tên tím = độ dịch chuyển.
    async function drawJourneyReview(player) {
      grid.querySelector('.journey-svg')?.remove();
      const gridRect = grid.getBoundingClientRect();
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.classList.add('journey-svg');
      svg.setAttribute('viewBox', `0 0 ${gridRect.width} ${gridRect.height}`);
      svg.innerHTML = '<defs><marker id="journey-arrow-head" markerWidth="11" markerHeight="11" refX="8" refY="4" orient="auto"><path d="M0,0 L0,8 L9,4 z" fill="#d29cff"/></marker></defs><polyline class="journey-route" points=""/>';
      grid.appendChild(svg);
      const route = svg.querySelector('.journey-route');
      const points = [];
      const delay = Math.max(90, Math.min(220, Math.round(2600 / Math.max(1, player.history.length - 1))));
      showCaption('Xem lại đường Sóc đã đi', 'review');
      for (let index = 0; index < player.history.length; index++) {
        const point = gridPoint(player.history[index]);
        points.push(`${point.x},${point.y}`);
        route.setAttribute('points', points.join(' '));
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', point.x);
        dot.setAttribute('cy', point.y);
        dot.setAttribute('r', index === 0 || index === player.history.length - 1 ? '6' : '3');
        dot.classList.add(index === 0 ? 'journey-start' : index === player.history.length - 1 ? 'journey-end' : 'journey-dot');
        svg.appendChild(dot);
        if (index > 0) {
          await wait(delay);
          if (!state.alive) return false;
        }
      }
      const start = gridPoint(player.history[0]);
      const end = gridPoint(player.history[player.history.length - 1]);
      const vector = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      vector.classList.add('journey-displacement');
      vector.setAttribute('x1', start.x);
      vector.setAttribute('y1', start.y);
      vector.setAttribute('x2', end.x);
      vector.setAttribute('y2', end.y);
      vector.setAttribute('marker-end', 'url(#journey-arrow-head)');
      svg.appendChild(vector);
      showCaption('Đường xanh: quãng đường · Mũi tên tím: độ dịch chuyển', 'success');
      await say('g1-xem-lai');
      return state.alive;
    }

    async function executeHumanRoute() {
      if (state.phase !== 'planning' || !planReady() || isCpuTurn()) return;
      state.phase = 'moving';
      Voice.stop();
      updatePlanningControls();
      const player = currentPlayer();
      const steps = [...state.plan];
      clearRoute();
      await wait(300);
      for (let index = 0; index < steps.length; index++) {
        const result = await moveOneStep(player, steps[index].direction, index + 1);
        if (!state.alive || state.finished || result.stopped) break;
      }
      if (!state.finished) await endTurn();
    }

    function findPath(start, target) {
      const queue = [{ x: start.x, y: start.y, path: [] }];
      const visited = new Set([key(start.x, start.y)]);
      const blocked = new Set(state.hazards.map((hazard) => key(hazard.x, hazard.y)));
      while (queue.length) {
        const current = queue.shift();
        if (current.x === target.x && current.y === target.y) return current.path;
        for (const direction of Object.values(DIRECTIONS)) {
          const x = current.x + direction.dx;
          const y = current.y + direction.dy;
          if (!inside(x, y) || visited.has(key(x, y)) || blocked.has(key(x, y))) continue;
          visited.add(key(x, y));
          queue.push({ x, y, path: [...current.path, direction] });
        }
      }
      return [];
    }

    function chooseCpuTarget(player) {
      if (player.collected.size >= REQUIRED_FRUIT_TYPES) return FAIR;
      const candidates = state.fruits.filter((fruit) => !player.collected.has(fruit.type))
        .map((fruit) => ({ fruit, length: findPath(player, fruit).length }))
        .filter((entry) => entry.length > 0)
        .sort((a, b) => a.length - b.length);
      return candidates[0]?.fruit || FAIR;
    }

    async function runCpuTurn() {
      if (!state.alive || state.finished || !isCpuTurn()) return;
      state.phase = 'cpu';
      updateUI();
      await wait(400);
      const player = currentPlayer();
      const roll = Math.floor(Math.random() * 6) + 1;
      await showDicePopup(roll, player.name);
      if (!state.alive) return;
      state.roll = roll;
      updateUI();
      await say(['g1-robot-duoc', L.number(roll), 'buoc'], 4000);
      for (let step = 0; step < roll; step++) {
        const path = findPath(player, chooseCpuTarget(player));
        if (!path.length) break;
        const result = await moveOneStep(player, path[0], step + 1);
        if (!state.alive || state.finished || result.stopped) break;
      }
      if (!state.finished) await endTurn();
    }

    async function endTurn() {
      state.plan = [];
      state.roll = 0;
      clearRoute();
      await wait(350);
      if (!state.alive || state.finished) return;
      state.turn = state.turn ? 0 : 1;
      state.phase = 'await-roll';
      updateUI();
      const player = currentPlayer();
      showCaption(`Đến lượt ${player.name}`, 'success');
      if (isCpuTurn()) {
        await say(playerVoice(player, 'luot'), 3000);
        if (state.alive && !state.finished) runCpuTurn();
      } else {
        Voice.play([playerVoice(player, 'luot'), 'g1-gieo']);
      }
    }

    const decimal = (value, digits = 1) => value.toFixed(digits).replace('.', ',');

    async function finishGame(winner) {
      if (state.finished) return;
      state.finished = true;
      state.phase = 'reviewing';
      const elapsed = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
      const distance = winner.distance;
      const displacement = Math.hypot(winner.x - winner.startX, winner.y - winner.startY) * METERS_PER_CELL;
      const velocity = displacement / elapsed;
      updateUI();
      showCaption(`${winner.name} tới Hội chợ!`, 'success');
      await say(playerVoice(winner, 'thang'));
      if (!state.alive) return;
      if (!await drawJourneyReview(winner)) return;
      state.phase = 'finished';

      const overlay = document.createElement('div');
      overlay.className = 'result-overlay garden-result';
      overlay.innerHTML = `<div class="result-card garden-result-card simple-result">
        <div class="trophy">🏆</div><h2>${winner.name} thắng!</h2>
        <table class="result-table">
          <tr class="route"><th>Quãng đường <em>s</em></th><td>${distance} m</td><td><i class="route-swatch"></i>Đường Sóc đã đi</td></tr>
          <tr class="vector"><th>Độ dịch chuyển <em>d</em></th><td>${decimal(displacement)} m</td><td><i class="vector-swatch"></i>Từ Hang tới Hội chợ</td></tr>
          <tr><th>Vận tốc <em>v = d : t</em></th><td>${decimal(velocity, 2)} m/s</td><td>${decimal(displacement)} m : ${elapsed} giây</td></tr>
        </table>
        <div class="result-actions"><button class="secondary" data-listen>🔊 Nghe</button><button class="secondary" data-review>🗺️ Xem đường đi</button><button class="primary" data-replay>Chơi lại</button></div></div>`;
      document.querySelector('.lesson-page').appendChild(overlay);
      const readResult = () => Voice.play([
        'g1-kq-quang-duong', L.number(distance), 'met',
        'g1-kq-dich-chuyen', L.number(displacement), 'met',
        'g1-kq-van-toc'
      ]);
      readResult();
      const backButton = document.createElement('button');
      backButton.type = 'button';
      backButton.className = 'primary garden-back-result';
      backButton.textContent = '📊 Xem bảng kết quả';
      document.querySelector('.garden-board-panel').appendChild(backButton);
      overlay.querySelector('[data-listen]').addEventListener('click', readResult);
      overlay.querySelector('[data-review]').addEventListener('click', async () => {
        overlay.classList.add('review-hidden');
        backButton.classList.add('visible');
        if (state.replaying) return;
        state.replaying = true;
        await drawJourneyReview(winner);
        state.replaying = false;
      });
      backButton.addEventListener('click', () => {
        overlay.classList.remove('review-hidden');
        backButton.classList.remove('visible');
      });
      overlay.querySelector('[data-replay]').addEventListener('click', () => window.ui.openLesson('displacement'));
      updateUI();
    }

    function handleKey(event) {
      if (event.key === 'ArrowUp') addDirection('north');
      if (event.key === 'ArrowRight') addDirection('east');
      if (event.key === 'ArrowDown') addDirection('south');
      if (event.key === 'ArrowLeft') addDirection('west');
      if (event.key === 'Backspace') undoDirection();
      if (event.key === 'Enter') executeHumanRoute();
    }

    generateMapLayout();
    createMap();
    document.querySelector('#garden-roll').addEventListener('click', rollForCurrentPlayer);
    document.querySelectorAll('[data-direction]').forEach((button) => button.addEventListener('click', () => addDirection(button.dataset.direction)));
    document.querySelector('#undo-step').addEventListener('click', undoDirection);
    document.querySelector('#execute-route').addEventListener('click', executeHumanRoute);
    document.querySelector('#shuffle-map').addEventListener('click', () => {
      if (state.players.some((player) => player.distance > 0) || state.phase !== 'await-roll' || state.turn !== 0) return;
      generateMapLayout();
      createMap();
      state.startedAt = Date.now();
      showCaption('Đã đổi bản đồ', 'success');
      updateUI();
    });
    document.querySelector('#opponent-mode').addEventListener('change', (event) => {
      state.mode = event.target.value;
      const opponent = state.players[1];
      const cpu = state.mode === 'cpu';
      Object.assign(opponent, cpu
        ? { id: 'robot', name: 'Robot', image: 'assets/garden/robot.svg' }
        : { id: 'soc-2', name: 'Sóc Vàng', image: 'assets/garden/squirrel.svg' });
      const pawn = state.pawns[1];
      pawn.classList.toggle('robot-pawn', cpu);
      pawn.dataset.shortName = opponent.name.toUpperCase();
      const image = pawn.querySelector('img');
      image.src = opponent.image;
      image.alt = opponent.name;
      updateUI();
    });
    window.addEventListener('keydown', handleKey);
    updateUI();
    // Nạp sẵn bộ nhận giọng nói (Pi 3 mất vài giây) để tới câu hỏi đầu tiên là nói được ngay.
    window.VoiceAnswer?.warmup();

    function cleanup() {
      state.alive = false;
      state.activeQuizResolve?.();
      window.VoiceAnswer?.stopAll();
      Voice.stop();
      state.timers.forEach(clearTimeout);
      state.timers.clear();
      window.removeEventListener('keydown', handleKey);
      document.querySelector('.garden-roll-overlay')?.remove();
      document.querySelector('.physics-quiz-overlay')?.remove();
      state.audioContext?.close().catch(() => {});
    }
    return {
      cleanup,
      start() {
        if (!state.alive) return;
        showCaption('Bấm nút xúc xắc', 'info');
        Voice.play('g1-gieo');
      }
    };
  }

  window.DisplacementLesson = { mount };
})();
