// Pure offline WebAudio train whistle & Mandarin 4-tone pitch-contour synthesizer (zero external files)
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

  // Synthesize Chao 5-level tone pitch glides so kids can HEAR the 4 Mandarin tones offline!
  function playToneContour(tone) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    const dur = 0.36;
    if (tone === 1) {
      // 55 high flat
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.linearRampToValueAtTime(520, now + dur);
    } else if (tone === 2) {
      // 35 rising
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + dur);
    } else if (tone === 3) {
      // 214 dipping then rising
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + dur * 0.48);
      osc.frequency.exponentialRampToValueAtTime(430, now + dur);
    } else {
      // 51 sharp falling
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.exponentialRampToValueAtTime(230, now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.15, now + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  window.PinyinSound = {
    get muted() { return muted; },
    setMuted(v) { muted = !!v; },
    toggle() { muted = !muted; return muted; },
    pop() { note(587.33, 0.09, 'sine', 0.13); note(783.99, 0.08, 'triangle', 0.09, 0.035); },
    whistle() {
      note(523.25, 0.22, 'triangle', 0.13, 0);
      note(659.25, 0.22, 'sine', 0.11, 0);
      note(523.25, 0.30, 'triangle', 0.13, 0.26);
      note(659.25, 0.30, 'sine', 0.11, 0.26);
    },
    toneContour(t) { playToneContour(t); },
    success() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, 0.17, 'triangle', 0.13, i * 0.065));
    },
    error() { note(250, 0.15, 'sawtooth', 0.075); note(200, 0.21, 'triangle', 0.085, 0.09); },
    win() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => note(f, 0.24, 'triangle', 0.14, i * 0.085));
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