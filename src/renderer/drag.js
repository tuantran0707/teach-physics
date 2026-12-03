// Kéo thả dùng chung (màn hình cảm ứng và chuột).
// DragKit.attach(element, { onTap, onDrop }):
//   - chạm rồi nhấc tay (không kéo) → onTap()
//   - kéo: một bản sao bám theo ngón tay; thả ra → onDrop({ x, y }) trả về true nếu đặt đúng chỗ.
//     Trả về false thì bản sao bay về chỗ cũ.
(() => {
  const MOVE_THRESHOLD = 8;

  function attach(element, { onTap, onDrop }) {
    element.style.touchAction = 'none';
    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (element.classList.contains('drag-disabled')) return;
      event.preventDefault();
      const startX = event.clientX;
      const startY = event.clientY;
      const pointerId = event.pointerId;
      let ghost = null;
      let rect = null;

      const move = (moveEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!ghost) {
          if (Math.hypot(dx, dy) < MOVE_THRESHOLD) return;
          rect = element.getBoundingClientRect();
          ghost = element.cloneNode(true);
          ghost.classList.add('drag-ghost');
          Object.assign(ghost.style, {
            position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`,
            width: `${rect.width}px`, height: `${rect.height}px`, margin: '0', zIndex: '100', pointerEvents: 'none'
          });
          document.body.appendChild(ghost);
          element.classList.add('drag-source');
        }
        ghost.style.transform = `translate3d(${dx}px,${dy}px,0) scale(1.12)`;
      };

      const up = (upEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (!ghost) {
          if (upEvent.type === 'pointerup') onTap?.();
          return;
        }
        const placed = upEvent.type === 'pointerup' && onDrop?.({ x: upEvent.clientX, y: upEvent.clientY });
        element.classList.remove('drag-source');
        if (placed) { ghost.remove(); return; }
        // Bay về chỗ cũ.
        ghost.style.transition = 'transform .28s ease';
        ghost.style.transform = 'translate3d(0,0,0)';
        setTimeout(() => ghost.remove(), 300);
      };

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }

  // Điểm (x, y) có nằm trong phần tử không (có thể nới rộng thêm `pad` px).
  function hit(element, point, pad = 0) {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    return point.x >= rect.left - pad && point.x <= rect.right + pad && point.y >= rect.top - pad && point.y <= rect.bottom + pad;
  }

  window.DragKit = { attach, hit };
})();
