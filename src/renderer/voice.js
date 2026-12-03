// Loa dùng chung cho mọi bài: phát file giọng AI thu sẵn assets/voice/<mã>.mp3.
//   Voice.play('g1-gieo')                         một câu
//   Voice.play(['g1-duoc', 'so-3', 'buoc'])       ghép nhiều câu: "Em được / ba / bước."
//   Voice.play([{ id: 'mat-troi-moc', text: '…' }]) kèm chữ dự phòng
// Câu mới luôn ngắt câu đang đọc. play() trả về Promise, xong khi đọc hết (hoặc bị ngắt).
// Thiếu file mp3 thì thử giọng tiếng Việt của hệ điều hành (laptop); Pi không có nên im lặng.
(() => {
  let audio = null;
  let token = 0;
  let finishCurrent = null;
  const listeners = new Set();

  function pickVoice() {
    const voices = window.speechSynthesis?.getVoices() || [];
    const vietnamese = voices.filter((voice) => /^vi/i.test(voice.lang));
    return vietnamese.find((voice) => /natural|neural|online|google/i.test(voice.name)) || vietnamese[0] || null;
  }

  function speakText(text) {
    return new Promise((resolve) => {
      const synth = window.speechSynthesis;
      const voice = pickVoice();
      if (!synth || !voice || !text) { resolve(); return; }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'vi-VN';
      utterance.rate = 0.9;
      utterance.voice = voice;
      utterance.onend = resolve;
      utterance.onerror = resolve;
      synth.speak(utterance);
    });
  }

  function playClip(id, fallbackText) {
    return new Promise((resolve) => {
      const clip = new Audio(`assets/voice/${id}.mp3`);
      audio = clip;
      let settled = false;
      const done = () => { if (settled) return; settled = true; finishCurrent = null; resolve(); };
      finishCurrent = done;
      clip.addEventListener('ended', done, { once: true });
      clip.addEventListener('error', () => {
        if (audio !== clip) { done(); return; }
        audio = null;
        speakText(fallbackText || window.VoiceLines?.say(id)).then(done);
      }, { once: true });
      clip.play().catch(() => {});
    });
  }

  function notify() {
    listeners.forEach((listener) => listener(isPlaying()));
  }

  function stop() {
    token += 1;
    window.speechSynthesis?.cancel();
    if (audio) { audio.pause(); audio = null; }
    finishCurrent?.();
    notify();
  }

  async function play(items) {
    stop();
    const mine = token;
    const list = (Array.isArray(items) ? items : [items]).filter(Boolean);
    notify();
    for (const item of list) {
      if (mine !== token) return;
      const id = typeof item === 'string' ? item : item.id;
      await playClip(id, typeof item === 'string' ? '' : item.text);
    }
    if (mine === token) { audio = null; notify(); }
  }

  // Loa đang phát? (micro không được nghe lúc này vì loa nằm gần micro)
  function isPlaying() {
    return Boolean((audio && !audio.paused && !audio.ended) || window.speechSynthesis?.speaking);
  }

  // Nghe khi loa bắt đầu/ngừng đọc (để bật/tắt hiệu ứng nút loa).
  function onChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  window.speechSynthesis?.getVoices();
  window.Voice = { play, stop, isPlaying, onChange };
})();
