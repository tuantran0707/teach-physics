// Trả lời câu hỏi bằng giọng nói (Bài 01). Micro USB trên Pi → speech/stt_server.py (Vosk,
// offline) → main.js → đây. Mỗi câu hỏi chỉ cho Vosk nghe một danh sách cụm từ ngắn (ngữ pháp):
// "a", "bê", "xê", "đáp án a", "câu bê"… và nội dung từng đáp án ("hướng đông", "năm mét"…),
// nên nhận đúng hơn nhiều so với nghe tự do và Pi 3 vẫn chạy kịp.
(() => {
  const bridge = window.physicsBridge;
  const supported = Boolean(bridge?.startSpeech);
  // Ngưỡng tin cậy: thấp hơn thì coi như nghe chưa rõ (thường là tiếng ồn, tiếng loa vọng lại).
  const MIN_CONFIDENCE = 0.6;

  const LETTER_WORDS = [
    ['a'],
    ['bê', 'bờ', 'bế'],
    ['xê', 'xe', 'cờ'],
    ['đê', 'dê']
  ];
  // Chỉ nói "a" thì quá ngắn, Vosk hay bỏ qua; "đáp án a", "câu a" nhận tốt hơn nhiều.
  const LETTER_PREFIXES = ['', 'đáp án ', 'câu ', 'chọn ', 'chọn câu ', 'đáp án câu ', 'em chọn '];
  // Đáp án là một chữ cái kí hiệu (d, s, v, t): các cách học sinh hay đọc.
  const SYMBOL_WORDS = {
    d: ['đê', 'dê', 'chữ đê'],
    s: ['ét xì', 'xì', 'sờ'], // "ét" không có trong từ điển của mô hình Vosk
    v: ['vê', 'chữ vê', 'vờ'],
    t: ['tê', 'chữ tê', 'tờ']
  };
  const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

  function numberWords(value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n > 99) return value;
    if (n < 10) return DIGITS[n];
    const tens = Math.floor(n / 10);
    const unit = n % 10;
    const head = tens === 1 ? 'mười' : `${DIGITS[tens]} mươi`;
    if (!unit) return head;
    if (unit === 5) return `${head} lăm`;
    if (unit === 1 && tens > 1) return `${head} mốt`;
    return `${head} ${DIGITS[unit]}`;
  }

  function normalize(text) {
    return String(text || '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/\d+/g, (digits) => ` ${numberWords(digits)} `)
      .replace(/[^\p{L}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Các cụm từ chấp nhận cho từng đáp án.
  function buildChoices(question) {
    return question.answers.map((answer, index) => {
      const letters = LETTER_WORDS[index] || [];
      const letterPhrases = letters.flatMap((word) => LETTER_PREFIXES.map((prefix) => `${prefix}${word}`));
      const raw = answer.trim().toLowerCase();
      // Có cách đọc riêng (sayAnswers) thì chỉ dùng cách đọc, vì chữ hiển thị chứa kí hiệu (m/s, v = s / t).
      const content = new Set([normalize(question.sayAnswers?.[index] || answer)]);
      if (SYMBOL_WORDS[raw]) SYMBOL_WORDS[raw].forEach((phrase) => content.add(phrase));
      [...content].forEach((phrase) => {
        if (phrase.startsWith('hướng ')) content.add(phrase.slice(6));
        if (phrase.startsWith('chữ ')) content.add(phrase.slice(4));
      });
      content.delete('');
      return { index, letters, letterPhrases, content: [...content] };
    });
  }

  // Từ chỉ có ở một đáp án (bỏ "hướng", "mét"… vì đáp án nào cũng có) để phân biệt.
  function distinctiveWords(choices) {
    const count = new Map();
    const perChoice = choices.map((choice) => new Set(choice.content.flatMap((phrase) => phrase.split(' '))));
    perChoice.forEach((words) => words.forEach((word) => count.set(word, (count.get(word) || 0) + 1)));
    return perChoice.map((words) => [...words].filter((word) => count.get(word) === 1));
  }

  function grammarFor(choices) {
    const distinct = distinctiveWords(choices);
    const phrases = choices.flatMap((choice, i) => [...choice.letterPhrases, ...choice.content, ...distinct[i]]);
    return [...new Set(phrases)];
  }

  // Trả về chỉ số đáp án, hoặc -1 nếu không chắc.
  function matchAnswer(text, choices) {
    const said = normalize(text);
    if (!said) return -1;
    const words = said.split(' ');
    const exact = choices.filter((choice) => choice.content.includes(said) || choice.letterPhrases.includes(said));
    if (exact.length === 1) return exact[0].index;
    // Có nói tên chữ cái (A/B/C) ở cuối câu, ví dụ "em chọn đáp án bê".
    const lastWord = words[words.length - 1];
    const byLetter = choices.filter((choice) => choice.letters.includes(lastWord));
    if (byLetter.length === 1) return byLetter[0].index;
    // Không thì đếm từ phân biệt nghe được.
    const distinct = distinctiveWords(choices);
    const scores = distinct.map((list) => list.filter((word) => words.includes(word)).length);
    const best = Math.max(...scores);
    if (best <= 0 || scores.filter((score) => score === best).length > 1) return -1;
    return scores.indexOf(best);
  }

  // ------------------------------------------------------------ điều khiển micro
  let session = 0;
  let current = null; // listener của câu hỏi đang mở
  let engine = { ready: false, error: null };
  let unsubscribe = null;
  let readyWaiters = [];

  function settleReady(result) {
    readyWaiters.forEach((resolve) => resolve(result));
    readyWaiters = [];
  }

  function onEvent(message) {
    if (message.type === 'ready') {
      engine = { ready: true, error: null };
      settleReady(true);
    } else if ((message.type === 'error' && !message.session) || message.type === 'exit') {
      engine = { ready: false, error: message.message || 'Bộ nhận giọng nói đã dừng' };
      settleReady(false);
    }
    if (message.session && message.session !== session) return;
    current?.handle(message);
  }

  // Bật bộ nhận giọng nói (nạp mô hình mất vài giây trên Pi 3) — gọi sớm khi vào bài.
  async function warmup() {
    if (!supported) return false;
    if (!unsubscribe) unsubscribe = bridge.onSpeechEvent(onEvent);
    if (engine.ready) return true;
    const status = await bridge.startSpeech();
    if (status.ready) { engine = { ready: true, error: null }; return true; }
    if (status.error) { engine = { ready: false, error: status.error.message }; return false; }
    return new Promise((resolve) => {
      readyWaiters.push(resolve);
      setTimeout(() => resolve(engine.ready), 30000);
    });
  }

  // handlers.onState(state, text): 'loading' | 'listening' | 'heard' | 'unclear' | 'paused' | 'unavailable'
  // handlers.onChoice(index, text): nghe được một đáp án rõ ràng.
  function attach(question, handlers) {
    current?.destroy();
    const choices = buildChoices(question);
    const grammar = grammarFor(choices);
    let wantListening = false;
    let destroyed = false;

    const listener = {
      choices,
      async start() {
        if (destroyed) return;
        wantListening = true;
        if (!supported) { handlers.onState('unavailable', 'Chạm vào đáp án để trả lời'); return; }
        if (!engine.ready) {
          handlers.onState('loading', 'Đang chuẩn bị micro…');
          const ok = await warmup();
          if (destroyed || !wantListening) return;
          if (!ok) { handlers.onState('unavailable', engine.error || 'Micro chưa sẵn sàng'); return; }
        }
        session += 1;
        const result = await bridge.listenSpeech({ session, grammar });
        if (!result.ok) handlers.onState('unavailable', 'Micro chưa sẵn sàng');
      },
      pause(text = 'Micro đang tắt · chạm 🎤 để nói') {
        wantListening = false;
        session += 1; // bỏ qua kết quả trễ của lần nghe trước
        if (supported && engine.ready) bridge.stopSpeech();
        if (!destroyed) handlers.onState('paused', text);
      },
      get listening() { return wantListening; },
      handle(message) {
        if (destroyed || !wantListening) return;
        // Lớp chặn cuối: loa đang phát thì bỏ mọi thứ micro nghe được.
        if (handlers.speakerBusy?.() && (message.type === 'partial' || message.type === 'final')) return;
        if (message.type === 'listening') handlers.onState('listening', 'Em hãy nói “Đáp án A / Bê / Xê” hoặc đọc đáp án');
        else if (message.type === 'partial') handlers.onState('heard', message.text);
        else if (message.type === 'final') {
          const index = message.conf >= MIN_CONFIDENCE ? matchAnswer(message.text, choices) : -1;
          if (index >= 0) handlers.onChoice(index, message.text);
          else handlers.onState('unclear', message.text);
        } else if (message.type === 'error') handlers.onState('unavailable', message.message || 'Lỗi micro');
        else if (message.type === 'exit') { wantListening = false; handlers.onState('unavailable', 'Bộ nhận giọng nói đã dừng · chạm 🎤 để bật lại'); }
      },
      destroy() {
        if (destroyed) return;
        if (wantListening) { session += 1; if (supported && engine.ready) bridge.stopSpeech(); }
        wantListening = false;
        destroyed = true;
        if (current === listener) current = null;
      }
    };
    current = listener;
    return listener;
  }

  function stopAll() {
    current?.destroy();
  }

  window.VoiceAnswer = { supported, warmup, attach, stopAll, buildChoices, grammarFor, matchAnswer, normalize };
})();
