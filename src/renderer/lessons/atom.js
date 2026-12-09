// Hóa học · Cấu tạo nguyên tử. Học sinh kéo proton (đỏ, +) và neutron (xám) vào hạt nhân ở giữa,
// electron (xanh, −) ra lớp vỏ. Xây lần lượt Hydrogen → Helium → Lithium.
(() => {
  const ELEMENTS = [
    { id: 'hidro', symbol: 'H', name: 'Hydrogen', proton: 1, neutron: 0, electron: 1 },
    { id: 'heli', symbol: 'He', name: 'Helium', proton: 2, neutron: 2, electron: 2 },
    { id: 'liti', symbol: 'Li', name: 'Lithium', proton: 3, neutron: 4, electron: 3 }
  ];
  const PARTICLES = {
    proton: { name: 'Proton', sign: '+', where: 'nucleus' },
    neutron: { name: 'Neutron', sign: '0', where: 'nucleus' },
    electron: { name: 'Electron', sign: '−', where: 'shell' }
  };
  // Vị trí hạt trong hạt nhân (đơn vị: đường kính một hạt), xếp sát nhau như tổ ong.
  const NUCLEUS_SLOTS = [[0, 0], [1, 0], [-1, 0], [0.5, 0.87], [-0.5, 0.87], [0.5, -0.87], [-0.5, -0.87]];
  const SHELL_CAPACITY = [2, 8];
  const Voice = window.Voice;

  function mount() {
    window.ui.lessonShell('Cấu tạo nguyên tử', 'Hóa học · Xây nguyên tử từ proton, neutron, electron', `
      <div class="atom-layout">
        <section class="atom-stage-wrap">
          <span class="atom-model-label">Sơ đồ lớp electron · Không theo tỉ lệ</span>
          <div class="atom-stage" id="atom-stage">
            <div class="atom-shell shell-2" data-shell="1"><div class="shell-spin" data-spin="1"></div></div>
            <div class="atom-shell shell-1" data-shell="0"><div class="shell-spin" data-spin="0"></div></div>
            <div class="atom-nucleus" id="atom-nucleus"><span class="zone-label">HẠT NHÂN</span></div>
            <span class="zone-label shell-label">LỚP VỎ</span>
          </div>
        </section>
        <aside class="atom-panel">
          <div class="atom-tabs" role="group" aria-label="Chọn nguyên tố">${ELEMENTS.map((element, index) => `<button class="atom-tab" data-element="${index}" aria-pressed="false">${element.name}</button>`).join('')}</div>
          <div class="atom-target">
            <div class="atom-symbol" aria-hidden="true"><sup id="atom-number"></sup><span id="atom-symbol"></span></div>
            <div><small>NGUYÊN TỐ</small><strong id="atom-name"></strong></div>
            <button class="icon-btn" id="atom-repeat" aria-label="Nghe lại">${window.ui.icon('volume')}</button>
          </div>
          <div class="atom-needs" id="atom-needs"></div>
          <div class="atom-sources">
            ${Object.entries(PARTICLES).map(([kind, particle]) => `
              <div class="atom-source">
                <div class="particle ${kind}" data-source="${kind}" role="button" aria-label="${particle.name}">${particle.sign}</div>
                <small>${particle.name}</small>
              </div>`).join('')}
          </div>
          <p class="atom-hint">Chạm để nghe · Kéo để xếp hạt</p>
          <div class="atom-actions"><button class="secondary" id="atom-reset">↺ Làm lại</button><button class="primary" id="atom-next" hidden>Nguyên tử tiếp ▶</button></div>
        </aside>
      </div>`);

    const root = document.querySelector('.atom-layout');
    const stage = root.querySelector('#atom-stage');
    const nucleus = root.querySelector('#atom-nucleus');
    const state = { alive: true, index: 0, counts: { proton: 0, neutron: 0, electron: 0 }, done: false };

    const element = () => ELEMENTS[state.index];

    function renderNeeds() {
      const target = element();
      root.querySelector('#atom-needs').innerHTML = Object.entries(PARTICLES).map(([kind, particle]) => {
        const need = target[kind];
        const have = state.counts[kind];
        return `<div class="atom-need ${have >= need ? 'ok' : ''}"><i class="particle mini ${kind}">${particle.sign}</i><span>${particle.name}</span><b>${have} / ${need}</b></div>`;
      }).join('');
    }

    function clearParticles() {
      stage.querySelectorAll('.placed-particle').forEach((node) => node.remove());
    }

    function loadElement(index) {
      state.index = index;
      state.counts = { proton: 0, neutron: 0, electron: 0 };
      state.done = false;
      clearParticles();
      const target = element();
      root.querySelector('#atom-number').textContent = target.proton;
      root.querySelector('#atom-symbol').textContent = target.symbol;
      root.querySelector('#atom-name').textContent = target.name;
      root.querySelectorAll('.atom-tab').forEach((tab) => tab.setAttribute('aria-pressed', String(Number(tab.dataset.element) === index)));
      stage.classList.toggle('two-shells', target.electron > SHELL_CAPACITY[0]);
      stage.classList.remove('complete');
      root.querySelector('#atom-next').hidden = true;
      renderNeeds();
    }

    // Vùng thả: tính theo khoảng cách tới tâm nguyên tử.
    function zoneAt(point) {
      const rect = stage.getBoundingClientRect();
      const size = Math.min(rect.width, rect.height);
      const distance = Math.hypot(point.x - (rect.left + rect.width / 2), point.y - (rect.top + rect.height / 2)) / size;
      const outer = stage.classList.contains('two-shells') ? 0.47 : 0.36;
      if (distance <= 0.2) return 'nucleus';
      if (distance <= outer + 0.04) return 'shell';
      return null;
    }

    function addParticle(kind) {
      const node = document.createElement('div');
      node.className = `particle ${kind} placed-particle`;
      node.textContent = PARTICLES[kind].sign;
      if (kind === 'electron') {
        const order = state.counts.electron - 1;
        const shell = order < SHELL_CAPACITY[0] ? 0 : 1;
        const slot = shell === 0 ? order : order - SHELL_CAPACITY[0];
        const angle = (shell === 0 ? 180 * slot : 90 + 45 * slot) * Math.PI / 180;
        node.style.left = `${50 + 50 * Math.cos(angle)}%`;
        node.style.top = `${50 + 50 * Math.sin(angle)}%`;
        stage.querySelector(`[data-spin="${shell}"]`).appendChild(node);
      } else {
        const order = state.counts.proton + state.counts.neutron - 1;
        const [dx, dy] = NUCLEUS_SLOTS[order % NUCLEUS_SLOTS.length];
        node.style.left = `${50 + dx * 30}%`;
        node.style.top = `${50 + dy * 30}%`;
        nucleus.appendChild(node);
      }
    }

    function flash(kind) {
      stage.classList.remove('flash-ok', 'flash-bad');
      void stage.offsetWidth;
      stage.classList.add(kind);
    }

    function drop(kind, point) {
      if (!state.alive || state.done) return false;
      const zone = zoneAt(point);
      if (!zone) return false;
      if (zone !== PARTICLES[kind].where) {
        flash('flash-bad');
        Voice.play(`hoa-sai-${kind}`);
        return false;
      }
      if (state.counts[kind] >= element()[kind]) {
        Voice.play('hoa-du-roi');
        return false;
      }
      state.counts[kind] += 1;
      addParticle(kind);
      renderNeeds();
      flash('flash-ok');
      const target = element();
      const complete = Object.keys(PARTICLES).every((name) => state.counts[name] >= target[name]);
      if (complete) {
        state.done = true;
        stage.classList.add('complete');
        const last = state.index === ELEMENTS.length - 1;
        root.querySelector('#atom-next').hidden = last;
        Voice.play([`hoa-xong-${target.id}`, 'hoa-ket-luan', ...(last ? ['hoa-xong-het'] : [])]);
      } else {
        Voice.play(zone === 'nucleus' ? 'hoa-dung-hat-nhan' : 'hoa-dung-vo');
      }
      return true;
    }

    root.querySelectorAll('[data-source]').forEach((source) => {
      const kind = source.dataset.source;
      window.DragKit.attach(source, {
        onTap: () => Voice.play(`hoa-ten-${kind}`),
        onDrop: (point) => drop(kind, point)
      });
    });
    const announce = () => Voice.play(`hoa-xay-${element().id}`);
    root.querySelectorAll('.atom-tab').forEach((tab) => tab.addEventListener('click', () => { loadElement(Number(tab.dataset.element)); announce(); }));
    root.querySelector('#atom-repeat').addEventListener('click', announce);
    root.querySelector('#atom-reset').addEventListener('click', () => { loadElement(state.index); announce(); });
    root.querySelector('#atom-next').addEventListener('click', () => { loadElement(Math.min(ELEMENTS.length - 1, state.index + 1)); announce(); });
    loadElement(0);

    return {
      cleanup() { state.alive = false; Voice.stop(); },
      start: announce
    };
  }

  window.AtomLesson = { mount };
})();
