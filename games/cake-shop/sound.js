// Pure offline WebAudio cute patisserie & adventure sound effects (zero external files)
(() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, type = 'triangle', gain = 0.14, delay = 0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  window.CakeSound = {
    get muted() { return muted; },
    setMuted(v) { muted = !!v; },
    toggle() { muted = !muted; return muted; },
    pop() { tone(523.25, 0.11, 'sine', 0.14); tone(659.25, 0.09, 'triangle', 0.1, 0.04); },
    ding() { tone(1046.5, 0.28, 'sine', 0.16); tone(1568, 0.35, 'triangle', 0.1, 0.05); },
    success() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'triangle', 0.14, i * 0.07));
    },
    error() { tone(240, 0.16, 'sawtooth', 0.08); tone(196, 0.22, 'triangle', 0.09, 0.1); },
    win() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.25, 'triangle', 0.15, i * 0.09));
    },
  };
})();

// Native Android TTS + Web Speech fallback for spoken pronunciation
window.IrisSpeak = (text, locale = 'zh-CN', rate = 0.88) => {
  const clean = String(text || '').trim();
  if (!clean) return;
  try {
    if (window.IrisGameBridge && typeof window.IrisGameBridge.speak === 'function') {
      window.IrisGameBridge.speak(clean, locale, rate);
      return;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = locale;
      u.rate = rate;
      window.speechSynthesis.speak(u);
    }
  } catch (_) {}
};
window.IrisStopSpeak = () => {
  try {
    if (window.IrisGameBridge && typeof window.IrisGameBridge.stopSpeak === 'function') {
      window.IrisGameBridge.stopSpeak();
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch (_) {}
};