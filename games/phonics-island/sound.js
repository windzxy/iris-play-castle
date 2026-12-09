// Pure offline WebAudio sailboat chime & phonics cheer synth
(() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function note(freq, dur, type = 'triangle', gain = 0.14, delay = 0) {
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

  window.PhonicsSound = {
    get muted() { return muted; },
    setMuted(v) { muted = !!v; },
    toggle() { muted = !muted; return muted; },
    pop() { note(659.25, 0.09, 'sine', 0.13); note(880, 0.08, 'triangle', 0.09, 0.035); },
    sail() { note(392, 0.16, 'triangle', 0.13); note(523.25, 0.22, 'sine', 0.12, 0.08); },
    success() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, 0.18, 'triangle', 0.13, i * 0.065)); },
    error() { note(240, 0.15, 'sawtooth', 0.075); note(195, 0.22, 'triangle', 0.085, 0.09); },
    win() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => note(f, 0.25, 'triangle', 0.14, i * 0.085)); },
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