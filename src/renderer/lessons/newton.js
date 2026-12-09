// Vật lý · Game 2: Lực và gia tốc (định luật II Newton, a = F / m).
// Hai làn trên/dưới, mỗi làn một xe tải mini. Học sinh kéo cảm biến lực thật (0–60 N, gửi qua
// cổng nối tiếp dạng {"type":"force","value":…}); máy ghi lực lớn nhất của mỗi lần kéo-thả.
//   Phần 1 · cùng khối lượng: xe trên kéo NHẸ (< 30 N), xe dưới kéo MẠNH (> 30 N).
//   Phần 2 · cùng lực: đặt vật nặng lên xe dưới, kéo một lần cho cả hai xe.
// Bấm "Chạy": xe chạy nhanh dần đều với a = F / m (cùng một tỉ lệ cho cả hai làn).
(() => {
  const TRUCK_MASS = 2;      // kg
  const WEIGHT_MASS = 2;     // kg (vật nặng ở phần 2)
  const LIMIT = 30;          // N: ranh giới kéo nhẹ / kéo mạnh
  const MAX_FORCE = 60;      // N: thang đo cảm biến
  const PULL_START = 3;      // N: bắt đầu tính là đang kéo
  const PULL_END = 2;        // N: dưới mức này coi như đã thả tay
  const PULL_HOLD_MS = 3500; // kéo giữ lâu quá thì tự lấy số đo
  const MIN_PULL = 5;        // N: kéo yếu hơn thì bỏ qua (chạm nhẹ, nhiễu)
  const FAST_RUN_S = 2.4;    // giây: xe nhanh hơn chạy hết đường trong khoảng này
  const MAX_RUN_S = 9;       // giây: dừng hoạt cảnh dù xe chậm chưa tới đích
  const Voice = window.Voice;
  const L = window.VoiceLines;

  const TRUCK_SVG = `<svg class="truck-art" viewBox="0 0 120 64" aria-hidden="true">
    <ellipse cx="59" cy="59" rx="54" ry="3" fill="#101820" opacity=".4"/>
    <path fill="#243039" d="M3 42h110v9H3z"/>
    <rect class="truck-box" x="3" y="7" width="66" height="37" rx="2"/>
    <path class="truck-ribs" d="M12 11v28m9-28v28m9-28v28m9-28v28m9-28v28m9-28v28"/>
    <path class="truck-box-highlight" fill="#ffffff38" d="M5 9h62v2H5z"/>
    <path class="truck-cab" d="M72 19h24l11 12 5 3v15H72z"/>
    <path class="truck-window" d="M77 23h17l9 10H77z"/>
    <path fill="none" stroke="#879196" stroke-width="1" d="M76 34v11h10m9-21v9m-16 4h5"/>
    <path fill="#fff0c5" d="M106 36h6v4h-6z"/>
    <path fill="#ad4c46" d="M3 39h4v5H3z"/>
    <rect fill="#8c9698" x="107" y="44" width="10" height="4" rx="1"/>
    <g transform="translate(21 49)"><g class="truck-wheel"><circle r="10"/><circle r="5"/><path d="M-3 0h6M0-3v6"/></g></g>
    <g transform="translate(95 49)"><g class="truck-wheel"><circle r="10"/><circle r="5"/><path d="M-3 0h6M0-3v6"/></g></g>
  </svg>`;

  function mount() {
    window.ui.lessonShell('Lực và gia tốc', 'Vật lý · Game 2 · a = F : m', `
      <div class="newton-layout">
        <div class="newton-parts" role="tablist">
          <button class="newton-part active" data-part="1">Phần 1 · Khác lực</button>
          <button class="newton-part" data-part="2">Phần 2 · Khác khối lượng</button>
        </div>
        <div class="newton-instruction" id="newton-instruction"><button class="icon-btn" id="newton-repeat" aria-label="Nghe lại">${window.ui.icon('volume')}</button><strong></strong></div>
        <section class="newton-lanes">
          ${[0, 1].map((lane) => `
          <div class="newton-lane" data-lane="${lane}">
            <div class="lane-info">
              <span class="lane-name">${lane === 0 ? 'XE Ở TRÊN' : 'XE Ở DƯỚI'}</span>
              <div class="lane-values"><span>F = <b data-f>?</b></span><span>m = <b data-m>${TRUCK_MASS} kg</b></span><span>a = F : m = <b data-a>?</b></span></div>
              <span class="lane-badge" data-badge></span>
            </div>
            <div class="lane-road">
              <div class="lane-truck" data-truck>${TRUCK_SVG}${lane === 1 ? `<span class="weight-brick truck-cargo" data-cargo hidden>${WEIGHT_MASS} kg</span>` : ''}</div>
              <span class="lane-finish" aria-hidden="true">🏁</span>
            </div>
          </div>`).join('')}
          <div class="weight-tray" id="weight-tray" hidden><div class="weight-brick weight-block" id="weight-block">${WEIGHT_MASS} kg</div><span>Kéo vật nặng<br>lên xe ở dưới</span></div>
        </section>
        <div class="newton-controls">
          <div class="force-gauge" id="force-gauge">
            <small>CẢM BIẾN LỰC</small>
            <div class="gauge-bar"><i id="gauge-fill"></i><span class="gauge-limit" style="left:${LIMIT / MAX_FORCE * 100}%"><em>${LIMIT} N</em></span></div>
            <strong id="gauge-value">0 N</strong>
          </div>
          <label class="sim-force" title="Không có cảm biến thì kéo thanh này để thử">Thử<input id="sim-force" type="range" min="0" max="${MAX_FORCE}" value="0" step="1" aria-label="Lực mô phỏng"></label>
          <button class="secondary" id="newton-reset">↺ Làm lại</button>
          <button class="primary newton-run" id="newton-run" disabled>Chạy ▶</button>
        </div>
        <div class="newton-result" id="newton-result" hidden><div class="newton-result-card"><span aria-hidden="true">💡</span><div><strong id="result-title"></strong><p id="result-text"></p></div><button class="primary" id="result-next"></button></div></div>
      </div>`);

    const state = {
      alive: true,
      part: 1,
      step: 'p1-light',
      lanes: [{ force: 0, mass: TRUCK_MASS }, { force: 0, mass: TRUCK_MASS }],
      weightOn: false,
      pull: { active: false, peak: 0, startedAt: 0 },
      liveForce: 0,
      instruction: null,
      frame: 0
    };
    const root = document.querySelector('.newton-layout');
    const lanes = [...root.querySelectorAll('.newton-lane')];
    const runButton = root.querySelector('#newton-run');
    const resultBox = root.querySelector('#newton-result');
    const tray = root.querySelector('#weight-tray');
    const cargo = root.querySelector('[data-cargo]');

    const format = (value, digits = 0) => value.toFixed(digits).replace('.', ',');
    const laneEl = (index) => lanes[index];

    // Câu hướng dẫn: hiện chữ + đọc. ids = mã câu đọc; chữ lấy từ câu đầu tiên.
    function instruct(ids, text) {
      const list = Array.isArray(ids) ? ids : [ids];
      state.instruction = list;
      root.querySelector('#newton-instruction strong').textContent = text || L.text(list[0]);
      return Voice.play(list);
    }

    function setLaneValues(index) {
      const lane = state.lanes[index];
      const el = laneEl(index);
      el.querySelector('[data-f]').textContent = lane.force ? `${format(lane.force)} N` : '?';
      el.querySelector('[data-m]').textContent = `${lane.mass} kg`;
      el.querySelector('[data-a]').textContent = lane.force ? `${format(lane.force / lane.mass, 1)} m/s²` : '?';
    }

    function setActiveLane(index) {
      lanes.forEach((el, i) => el.classList.toggle('active', i === index || index === 'both'));
    }

    function placeTruck(index, fraction) {
      const el = laneEl(index);
      const road = el.querySelector('.lane-road');
      const truck = el.querySelector('[data-truck]');
      const travel = road.clientWidth - truck.offsetWidth - 34;
      truck.style.transform = `translate3d(${Math.max(0, fraction) * travel}px,0,0)`;
    }

    function resetTrucks() {
      cancelAnimationFrame(state.frame);
      lanes.forEach((el, index) => {
        placeTruck(index, 0);
        el.classList.remove('running', 'fast', 'slow');
        el.querySelector('[data-badge]').textContent = '';
      });
    }

    function capturing() {
      return ['p1-light', 'p1-strong', 'p2-pull'].includes(state.step);
    }

    // ------------------------------------------------------------ đọc lực, nhận một lần kéo
    function onForce(value) {
      const force = Math.max(0, Math.min(MAX_FORCE, Number(value) || 0));
      state.liveForce = force;
      root.querySelector('#gauge-fill').style.width = `${force / MAX_FORCE * 100}%`;
      root.querySelector('#gauge-value').textContent = `${format(force)} N`;
      root.querySelector('#force-gauge').classList.toggle('strong', force > LIMIT);
      if (!capturing()) return;
      const pull = state.pull;
      if (!pull.active && force >= PULL_START) Object.assign(pull, { active: true, peak: force, startedAt: performance.now() });
      if (!pull.active) return;
      pull.peak = Math.max(pull.peak, force);
      if (force < PULL_END || performance.now() - pull.startedAt > PULL_HOLD_MS) {
        pull.active = false;
        if (pull.peak >= MIN_PULL) handlePull(pull.peak);
      }
    }

    async function handlePull(peak) {
      const force = Math.round(peak);
      const said = ['g2-luc-la', L.number(force), 'niuton'];
      if (state.step === 'p1-light') {
        if (force > LIMIT) { instruct([...said, 'g2-manh-qua'], `${force} N: mạnh quá! Kéo NHẸ thôi (dưới ${LIMIT} N).`); return; }
        state.lanes[0].force = force;
        setLaneValues(0);
        state.step = 'p1-strong';
        setActiveLane(1);
        instruct([...said, 'g2-tot', 'g2-p1-buoc-2'], L.text('g2-p1-buoc-2'));
      } else if (state.step === 'p1-strong') {
        if (force <= LIMIT) { instruct([...said, 'g2-yeu-qua'], `${force} N: chưa đủ mạnh! Kéo MẠNH hơn (trên ${LIMIT} N).`); return; }
        state.lanes[1].force = force;
        setLaneValues(1);
        readyToRun([...said, 'g2-tot', 'g2-bam-chay']);
      } else if (state.step === 'p2-pull') {
        state.lanes[0].force = force;
        state.lanes[1].force = force;
        setLaneValues(0);
        setLaneValues(1);
        readyToRun([...said, 'g2-bam-chay']);
      }
    }

    function readyToRun(voice) {
      state.step = 'ready';
      setActiveLane('both');
      runButton.disabled = false;
      runButton.classList.add('pulse');
      instruct(voice, 'Bấm nút “Chạy ▶” nào!');
    }

    // ------------------------------------------------------------ chạy hai xe
    function run() {
      if (state.step !== 'ready') return;
      state.step = 'running';
      runButton.disabled = true;
      runButton.classList.remove('pulse');
      Voice.stop();
      resetTrucks();
      const accel = state.lanes.map((lane) => lane.force / lane.mass);
      const fastest = Math.max(...accel);
      // Cùng một tỉ lệ cho hai làn: xe nhanh hơn tới đích sau FAST_RUN_S giây.
      const scale = 1 / (0.5 * fastest * FAST_RUN_S * FAST_RUN_S);
      const finishedAt = [null, null];
      lanes.forEach((el) => el.classList.add('running'));
      const started = performance.now();
      const step = (now) => {
        if (!state.alive) return;
        const t = (now - started) / 1000;
        accel.forEach((a, index) => {
          const fraction = Math.min(1, 0.5 * a * t * t * scale);
          placeTruck(index, fraction);
          if (fraction >= 1 && finishedAt[index] === null) {
            finishedAt[index] = t;
            laneEl(index).classList.remove('running');
          }
        });
        if ((finishedAt[0] !== null && finishedAt[1] !== null) || t > MAX_RUN_S) { showResult(accel); return; }
        state.frame = requestAnimationFrame(step);
      };
      state.frame = requestAnimationFrame(step);
    }

    function showResult(accel) {
      lanes.forEach((el) => el.classList.remove('running'));
      const fast = accel[0] > accel[1] ? 0 : 1;
      const equal = Math.abs(accel[0] - accel[1]) < 0.01;
      lanes.forEach((el, index) => {
        if (equal) return;
        el.classList.add(index === fast ? 'fast' : 'slow');
        el.querySelector('[data-badge]').textContent = index === fast ? '🐇 Nhanh hơn' : '🐢 Chậm hơn';
      });
      state.step = 'done';
      const part1 = state.part === 1;
      root.querySelector('#result-title').textContent = part1 ? L.text('g2-p1-ket-qua') : L.text('g2-p2-ket-qua');
      root.querySelector('#result-text').textContent = part1 ? L.text('g2-p1-ket-luan') : L.text('g2-p2-ket-luan');
      root.querySelector('#result-next').textContent = part1 ? 'Sang phần 2 ▶' : 'Làm lại phần 1';
      resultBox.hidden = false;
      instruct(part1 ? ['g2-p1-ket-qua', 'g2-p1-ket-luan'] : ['g2-p2-ket-qua', 'g2-p2-ket-luan'], part1 ? L.text('g2-p1-ket-luan') : L.text('g2-p2-ket-luan'));
    }

    // ------------------------------------------------------------ vật nặng (phần 2)
    function setWeight(on) {
      state.weightOn = on;
      state.lanes[1].mass = TRUCK_MASS + (on ? WEIGHT_MASS : 0);
      cargo.hidden = !on;
      laneEl(1).classList.toggle('loaded', on);
      tray.hidden = state.part !== 2 || on;
      setLaneValues(1);
    }

    function placeWeight() {
      if (state.step !== 'p2-weight') return;
      setWeight(true);
      state.step = 'p2-pull';
      setActiveLane('both');
      instruct(['g2-tot', 'g2-p2-buoc-2'], L.text('g2-p2-buoc-2'));
    }

    window.DragKit.attach(root.querySelector('#weight-block'), {
      onTap: placeWeight,
      onDrop(point) {
        if (window.DragKit.hit(laneEl(1).querySelector('[data-truck]'), point, 30)) { placeWeight(); return true; }
        instruct('g2-dat-vat-sai');
        return false;
      }
    });

    // ------------------------------------------------------------ bắt đầu từng phần
    function startPart(part) {
      state.part = part;
      root.classList.toggle('show-flatbeds', part === 2);
      root.querySelectorAll('.newton-part').forEach((button) => button.classList.toggle('active', Number(button.dataset.part) === part));
      resultBox.hidden = true;
      runButton.disabled = true;
      runButton.classList.remove('pulse');
      state.pull.active = false;
      state.lanes.forEach((lane) => { lane.force = 0; });
      setWeight(false);
      resetTrucks();
      setLaneValues(0);
      setLaneValues(1);
      if (part === 1) {
        state.step = 'p1-light';
        setActiveLane(0);
        instruct('g2-p1-buoc-1');
      } else {
        state.step = 'p2-weight';
        setActiveLane(1);
        tray.hidden = false;
        instruct('g2-p2-buoc-1');
      }
    }

    root.querySelectorAll('.newton-part').forEach((button) => button.addEventListener('click', () => startPart(Number(button.dataset.part))));
    root.querySelector('#newton-repeat').addEventListener('click', () => state.instruction && Voice.play(state.instruction));
    root.querySelector('#newton-reset').addEventListener('click', () => startPart(state.part));
    runButton.addEventListener('click', run);
    root.querySelector('#result-next').addEventListener('click', () => {
      if (state.part === 1) { startPart(2); Voice.play(['g2-sang-phan-2', 'g2-p2-buoc-1']); } else startPart(1);
    });
    // Thanh "Thử" (khi không có cảm biến): kéo thanh = kéo cảm biến, nhấc tay = thả cảm biến.
    const sim = root.querySelector('#sim-force');
    sim.addEventListener('input', () => onForce(sim.value));
    const releaseSim = () => { sim.value = 0; onForce(0); };
    sim.addEventListener('change', releaseSim);
    sim.addEventListener('pointerup', releaseSim);

    const unsubscribe = window.physicsBridge.onSensorData((data) => {
      if (state.alive && data?.type === 'force') onForce(data.value);
    });

    // Chưa đọc hướng dẫn bước 1 cho tới khi học sinh đóng hướng dẫn chung (app.js gọi start()).
    state.part = 1;
    state.step = 'p1-light';
    setActiveLane(0);
    root.querySelector('#newton-instruction strong').textContent = L.text('g2-p1-buoc-1');
    state.instruction = ['g2-p1-buoc-1'];
    requestAnimationFrame(() => resetTrucks());

    return {
      cleanup() {
        state.alive = false;
        cancelAnimationFrame(state.frame);
        if (typeof unsubscribe === 'function') unsubscribe();
        Voice.stop();
      },
      start() { if (state.alive) Voice.play(state.instruction); }
    };
  }

  window.NewtonLesson = { mount };
})();
