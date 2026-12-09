// Toán · Tập hợp. Một vòng tròn lớn chứa lẫn hoa, quả, con vật, đồ vật; học sinh kéo từng
// hình vào đúng vòng tròn tập hợp. Đúng hay sai đều có loa đọc và hướng dẫn.
(() => {
  const GROUPS = [
    { id: 'hoa', name: 'Hoa', icon: '🌸', voice: 'toan-tap-hop-hoa', belong: 'toan-thuoc-hoa' },
    { id: 'qua', name: 'Quả', icon: '🧺', voice: 'toan-tap-hop-qua', belong: 'toan-thuoc-qua' },
    { id: 'con-vat', name: 'Con vật', icon: '🐾', voice: 'toan-tap-hop-con-vat', belong: 'toan-thuoc-con-vat' },
    { id: 'do-vat', name: 'Đồ vật', icon: '📦', voice: 'toan-tap-hop-do-vat', belong: 'toan-thuoc-do-vat' }
  ];
  const ITEMS = [
    { id: 'hoa-hong', group: 'hoa', icon: '🌹', name: 'Hoa hồng' },
    { id: 'hoa-huong-duong', group: 'hoa', icon: '🌻', name: 'Hoa hướng dương' },
    { id: 'hoa-cuc', group: 'hoa', icon: '🌼', name: 'Hoa cúc' },
    { id: 'qua-tao', group: 'qua', icon: '🍎', name: 'Quả táo' },
    { id: 'qua-chuoi', group: 'qua', icon: '🍌', name: 'Quả chuối' },
    { id: 'qua-dua-hau', group: 'qua', icon: '🍉', name: 'Quả dưa hấu' },
    { id: 'con-cho', group: 'con-vat', icon: '🐶', name: 'Con chó' },
    { id: 'con-meo', group: 'con-vat', icon: '🐱', name: 'Con mèo' },
    { id: 'con-ca', group: 'con-vat', icon: '🐟', name: 'Con cá' },
    { id: 'cai-ghe', group: 'do-vat', icon: '🪑', name: 'Cái ghế' },
    { id: 'dong-ho', group: 'do-vat', icon: '⏰', name: 'Đồng hồ' },
    { id: 'but-chi', group: 'do-vat', icon: '✏️', name: 'Bút chì' }
  ];
  const Voice = window.Voice;

  function shuffled(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function mount() {
    window.ui.lessonShell('Tập hợp', 'Toán học · Kéo hình vào đúng tập hợp', `
      <div class="sets-layout">
        <section class="sets-pool-wrap">
          <div class="sets-pool" id="sets-pool"></div>
          <p class="sets-hint">Chạm để nghe tên · Kéo vào đúng vòng tròn</p>
        </section>
        <section class="sets-groups">
          ${GROUPS.map((group) => `
            <div class="set-circle" data-group="${group.id}">
              <button class="set-label" data-say="${group.voice}"><span aria-hidden="true">${group.icon}</span> Tập hợp <b>${group.name.toLowerCase()}</b></button>
              <div class="set-items" data-items></div>
              <span class="set-count" data-count>0 / 3</span>
            </div>`).join('')}
        </section>
        <div class="sets-done" id="sets-done" hidden>
          <div class="sets-done-card">
            <h2>Đã xếp đúng 12 hình</h2>
            <ul class="sets-notation">${GROUPS.map((group) => `<li><b>${group.name}</b><span>= {</span>${ITEMS.filter((item) => item.group === group.id).map((item) => `<span class="set-notation-icon" role="img" aria-label="${item.name}">${item.icon}</span>`).join('<span>,</span>')}<span>}</span></li>`).join('')}</ul>
            <button class="primary" id="sets-again">Chơi lại</button>
          </div>
        </div>
      </div>`, `<button class="chip" id="sets-shuffle">${window.ui.icon('shuffle')} Xếp lại</button>`);

    const root = document.querySelector('.sets-layout');
    const pool = root.querySelector('#sets-pool');
    let alive = true;
    let placed = 0;

    function sayItem(item) { Voice.play(`toan-ten-${item.id}`); }

    function render() {
      placed = 0;
      root.querySelector('#sets-done').hidden = true;
      root.querySelectorAll('[data-items]').forEach((box) => box.replaceChildren());
      root.querySelectorAll('[data-count]').forEach((count) => { count.textContent = '0 / 3'; });
      root.querySelectorAll('.set-circle').forEach((circle) => circle.classList.remove('full', 'flash-ok', 'flash-bad'));
      pool.replaceChildren();
      shuffled(ITEMS).forEach((item) => {
        const token = document.createElement('button');
        token.type = 'button';
        token.className = 'set-token';
        token.dataset.item = item.id;
        token.setAttribute('aria-label', item.name);
        token.innerHTML = `<span class="set-token-icon" aria-hidden="true">${item.icon}</span><small>${item.name}</small>`;
        pool.appendChild(token);
        // Hình đã xếp vào tập hợp thì không kéo nữa, chạm vào chỉ đọc tên.
        token.addEventListener('click', () => { if (token.classList.contains('placed')) sayItem(item); });
        window.DragKit.attach(token, {
          onTap: () => sayItem(item),
          onDrop: (point) => drop(item, token, point)
        });
      });
    }

    function flash(circle, kind) {
      circle.classList.remove('flash-ok', 'flash-bad');
      void circle.offsetWidth;
      circle.classList.add(kind);
    }

    function drop(item, token, point) {
      if (!alive) return false;
      const circle = [...root.querySelectorAll('.set-circle')].find((element) => window.DragKit.hit(element, point, 10));
      if (!circle) return false; // thả ra ngoài: bay về, không báo sai
      const group = GROUPS.find((entry) => entry.id === circle.dataset.group);
      const right = GROUPS.find((entry) => entry.id === item.group);
      if (group.id !== item.group) {
        flash(circle, 'flash-bad');
        Voice.play(['chung-sai', `toan-ten-${item.id}`, right.belong, 'chung-thu-lai']);
        return false;
      }
      token.classList.add('drag-disabled', 'placed');
      circle.querySelector('[data-items]').appendChild(token);
      const count = circle.querySelectorAll('.set-token').length;
      circle.querySelector('[data-count]').textContent = `${count} / 3`;
      circle.classList.toggle('full', count === 3);
      flash(circle, 'flash-ok');
      placed += 1;
      if (placed === ITEMS.length) {
        Voice.play(['chung-dung', `toan-ten-${item.id}`, right.belong, 'toan-xong']);
        setTimeout(() => { if (alive) root.querySelector('#sets-done').hidden = false; }, 900);
      } else {
        Voice.play(['chung-dung', `toan-ten-${item.id}`, right.belong]);
      }
      return true;
    }

    // Bấm nhãn tập hợp để nghe tên tập hợp.
    root.querySelectorAll('[data-say]').forEach((button) => button.addEventListener('click', () => Voice.play(button.dataset.say)));
    root.querySelector('#sets-again').addEventListener('click', render);
    document.querySelector('#sets-shuffle').addEventListener('click', render);
    render();

    return {
      cleanup() { alive = false; Voice.stop(); },
      start() {}
    };
  }

  window.SetsLesson = { mount };
})();
