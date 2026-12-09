// 拼音魔法列车主交互控制器 + 水彩风小火车/四声调过山车/铁道道岔 Canvas + Flutter 离线桥接
(() => {
  const kernel = window.GAKernel(window.GAME_RULES);
  window.__GA__ = kernel.api;

  const params = new URLSearchParams(window.location.search);
  if (params.get('embedded') === '1') document.documentElement.dataset.embedded = '1';
  if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  let lang = params.get('lang') === 'en' ? 'en' : 'zh-CN';
  let uiState = 'ready';
  let selectedStartTier = Math.max(1, Math.min(3, Number(params.get('tier') || 1)));
  let reportedEnd = false;
  let hostMutedBeforePause = false;

  // Animation state
  let trainProgress = 0.24;
  let trainBoost = 0;
  let activeToneCurve = 1;
  let lastTs = 0;
  const puffs = [];
  const confetti = [];

  const $ = (id) => document.getElementById(id);
  const canvas = $('railCanvas');
  const ctx = canvas.getContext('2d');
  const T = (zh, en) => (lang === 'en' ? en : zh);

  function spawnConfetti(n = 28) {
    const colors = ['#0284c7', '#f59e0b', '#16a34a', '#ec4899', '#8b5cf6', '#ef4444'];
    for (let i = 0; i < n; i++) {
      confetti.push({
        x: canvas.width * (0.25 + Math.random() * 0.5),
        y: canvas.height * 0.42,
        vx: (Math.random() - 0.5) * 6,
        vy: -3 - Math.random() * 5,
        size: 5 + Math.random() * 6,
        color: colors[i % colors.length],
        life: 1,
      });
    }
  }

  function stepAction(id) {
    if (uiState !== 'playing') return;
    const prevDone = kernel.S.completed;
    const ok = kernel.api.step(id);
    if (!ok) return;
    const S = kernel.S;
    if (S.completed > prevDone) {
      window.IrisStopSpeak?.();
      trainBoost = 1.0;
      window.PinyinSound.whistle();
      setTimeout(() => window.PinyinSound.success(), 120);
      spawnConfetti(34);
    } else if (S.lastFeedbackKind === 'bad') {
      window.PinyinSound.error();
    } else {
      window.PinyinSound.pop();
    }
    if (S.tier === 2 && S.selectedTone) {
      activeToneCurve = S.selectedTone;
    }
    checkEnd();
    renderAll();
  }

  function checkEnd() {
    const st = kernel.api.status();
    if (st !== 'playing' && uiState === 'playing') {
      window.IrisStopSpeak?.();
      uiState = 'ended';
      document.documentElement.dataset.gaState = 'ended';
      if (st === 'won') {
        window.PinyinSound.win();
        spawnConfetti(60);
      }
      if (!reportedEnd) {
        reportedEnd = true;
        const v = window.GAME_RULES.env.verify(kernel.S);
        try {
          window.IrisGameBridge?.reportResult(JSON.stringify({
            gameId: 'pinyin-express',
            tier: kernel.S.tier,
            won: st === 'won',
            score: v.score,
            stars: v.metrics.stars,
            completed: v.metrics.completed,
          }));
        } catch (_) {}
      }
    }
  }

  function startRun(tier) {
    window.IrisStopSpeak?.();
    selectedStartTier = tier || selectedStartTier;
    reportedEnd = false;
    const seed = Math.floor(Date.now() % 99991) + 1;
    kernel.api.reset(seed);
    if (selectedStartTier !== 1) kernel.api.step(`tier-${selectedStartTier}`);
    trainProgress = 0.22;
    trainBoost = 0.4;
    activeToneCurve = kernel.S.question?.tone || 1;
    uiState = 'playing';
    document.documentElement.dataset.gaState = 'playing';
    window.PinyinSound.whistle();
    renderAll();
  }

  function setPaused(flag) {
    if (uiState !== 'playing' && uiState !== 'paused') return;
    if (flag) window.IrisStopSpeak?.();
    uiState = flag ? 'paused' : 'playing';
    document.documentElement.dataset.gaState = uiState;
    renderModals();
  }

  window.IrisHostPause = () => {
    window.IrisStopSpeak?.();
    hostMutedBeforePause = window.PinyinSound.muted;
    window.PinyinSound.setMuted(true);
    if (uiState === 'playing') setPaused(true);
  };
  window.IrisHostResume = () => {
    window.PinyinSound.setMuted(hostMutedBeforePause);
    renderAll();
  };

  function renderModals() {
    $('readyModal').hidden = uiState !== 'ready';
    $('pauseModal').hidden = uiState !== 'paused';
    $('endModal').hidden = uiState !== 'ended';
    if (uiState === 'ended') {
      const S = kernel.S;
      const v = window.GAME_RULES.env.verify(S);
      const won = v.outcome === 'won';
      $('endStars').textContent = won ? '⭐'.repeat(Math.max(1, v.metrics.stars)) : '🚂';
      $('endTitle').textContent = won
        ? T('拼音魔法列车顺利到站！', 'All Pinyin Stations Cleared!')
        : T('蒸汽能量不足啦', 'Out of Steam Energy');
      $('endCause').textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
      $('endTally').innerHTML = `
        <span class="stat-chip">🚉 ${S.completed}/${S.targetStations}</span>
        <span class="stat-chip">⭐ ${S.score}</span>
        <span class="stat-chip">🔥 ${T('最高连对', 'Max Combo')} ×${S.maxCombo}</span>
      `;
      $('btnNextTier').hidden = !(won && S.tier < 3);
      $('btnNextTier').textContent = T(`挑战 Lv.${S.tier + 1}`, `Try Lv.${S.tier + 1}`);
    }
  }

  let lastAutoSpokenKey = '';
  let autoSpeakTimer = null;

  function speakCurrentPinyin() {
    if (window.PinyinSound.muted) return;
    const q = kernel.S.question;
    if (!q) return;
    const spoken = (q.wordZh || q.phraseZh || q.hanzi || '').replace(/（.*?）/g, '');
    if (spoken) window.IrisSpeak?.(`${q.hanzi}，${spoken}`, 'zh-CN', 0.85);
  }

  function scheduleAutoSpeakPinyin(S, q) {
    const key = `${S.tier}|${S.completed}|${q.hanzi || ''}|${q.wordZh || ''}`;
    if (key === lastAutoSpokenKey) return;
    lastAutoSpokenKey = key;
    if (autoSpeakTimer) clearTimeout(autoSpeakTimer);
    if (uiState !== 'playing' || window.PinyinSound.muted) return;
    autoSpeakTimer = setTimeout(() => {
      if (uiState === 'playing' && !window.PinyinSound.muted) {
        speakCurrentPinyin();
      }
    }, 280);
  }

  function renderStationCard() {
    const S = kernel.S;
    const q = S.question;
    const box = $('stationCard');
    if (!q) return;
    scheduleAutoSpeakPinyin(S, q);
    if (S.tier === 1) {
      box.innerHTML = `
        <div class="station-char">
          <div class="big-hanzi">${q.hanzi}</div>
          <div class="station-meta">
            <strong>${q.emoji} ${T(q.wordZh, q.wordEn)}</strong>
            <small>${T('找出声母车头 + 韵母车厢，拼出这个字的拼音', 'Couple the Initial + Final for this word')}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读汉字">🔊 读一读</button>
      `;
    } else if (S.tier === 2) {
      box.innerHTML = `
        <div class="station-char">
          <div class="big-hanzi">${q.hanzi}</div>
          <div class="station-meta">
            <strong>${q.emoji} ${T(q.phraseZh, q.phraseEn)}</strong>
            <small>${T(`无调拼音：${q.base} — 请选对 1/2/3/4 声调过山车轨道`, `Base: ${q.base} — Pick tone 1/2/3/4 track`)}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读声调">🔊 听读音</button>
      `;
    } else {
      box.innerHTML = `
        <div class="station-char">
          <div class="big-hanzi">${q.hanzi}</div>
          <div class="station-meta">
            <strong>${q.emoji} ${T(q.wordZh, q.wordEn)}</strong>
            <small>${T('列车驶近岔道口，选出唯一准确的拼音轨道！', 'Switch the junction to the exact Pinyin track!')}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读辨音">🔊 听读音</button>
      `;
    }
    $('btnSpeakQ')?.addEventListener('click', () => speakCurrentPinyin());
  }

  function renderWorkbench() {
    const S = kernel.S;
    const q = S.question;
    const wb = $('workbench');
    if (!q) return;

    if (S.tier === 1) {
      const selI = S.selectedInit !== null ? q.initChoices[S.selectedInit] : '?';
      const selF = S.selectedFinal !== null ? q.finalChoices[S.selectedFinal] : '?';
      const readyDepart = S.selectedInit !== null && S.selectedFinal !== null;
      wb.innerHTML = `
        <div class="section-title">
          <span>① ${T('选择声母车头', '1. Pick Initial Engine')}</span>
          <span style="color:var(--accent)">${selI} + ${selF}</span>
        </div>
        <div class="choice-grid">
          ${q.initChoices.map((ch, i) => `
            <button type="button" class="tile-btn ${S.selectedInit === i ? 'selected' : ''}" data-act="pick-init-${i}">
              <span>${ch}</span>
              <small>${T('声母车头', 'Initial')}</small>
            </button>
          `).join('')}
        </div>
        <div class="section-title" style="margin-top:6px">
          <span>② ${T('选择韵母车厢', '2. Pick Final Carriage')}</span>
        </div>
        <div class="choice-grid">
          ${q.finalChoices.map((ch, i) => `
            <button type="button" class="tile-btn ${S.selectedFinal === i ? 'selected' : ''}" data-act="pick-final-${i}">
              <span>${ch}</span>
              <small>${T('韵母车厢', 'Final')}</small>
            </button>
          `).join('')}
        </div>
        <div style="margin-top:auto;padding-top:8px">
          <button type="button" class="primary-btn" data-act="depart" ${readyDepart ? '' : 'disabled'}>
            🚂 ${T(`鸣笛发车（${selI} + ${selF}）`, `Depart (${selI} + ${selF})`)}
          </button>
        </div>
      `;
    } else if (S.tier === 2) {
      const labels = [
        { t: 1, nameZh: '一声 · 高平桥', nameEn: '1st · High Flat', shape: '━━━━' },
        { t: 2, nameZh: '二声 · 阳光爬坡', nameEn: '2nd · Rising Hill', shape: '╱╱╱' },
        { t: 3, nameZh: '三声 · 山谷拐弯', nameEn: '3rd · Dip & Climb', shape: '╲╱' },
        { t: 4, nameZh: '四声 · 畅快滑梯', nameEn: '4th · Fast Slide', shape: '╲╲╲' },
      ];
      wb.innerHTML = `
        <div class="section-title">
          <span>🎢 ${T('铺设四声调过山车轨道', 'Lay the 4-Tone Roller-Coaster Track')}</span>
          <small style="color:var(--muted)">${T('点喇叭可试听旋律', 'Tap speaker to hear pitch')}</small>
        </div>
        <div class="choice-grid single-col">
          ${labels.map((it, i) => `
            <div class="tone-card" data-act="pick-tone-${it.t}">
              <div class="tone-mark">${q.marks[i]}</div>
              <div class="tone-desc" style="flex:1">
                <strong>${T(it.nameZh, it.nameEn)}</strong>
                <small>${it.shape}</small>
              </div>
              <button type="button" class="listen-pill" data-listen-tone="${it.t}">🔊 ${T('试听', 'Hear')}</button>
            </div>
          `).join('')}
        </div>
      `;
      wb.querySelectorAll('[data-listen-tone]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const t = Number(btn.dataset.listenTone);
          activeToneCurve = t;
          window.PinyinSound.toneContour(t);
        });
      });
    } else {
      wb.innerHTML = `
        <div class="section-title">
          <span>🔀 ${T('选择正确拼音道岔（三条轨道）', 'Switch to the Exact Pinyin Track')}</span>
        </div>
        <div class="choice-grid single-col">
          ${q.options.map((opt, idx) => `
            <button type="button" class="tile-btn" style="flex-direction:row;justify-content:space-between;padding:14px 18px;min-height:66px" data-act="switch-${idx}">
              <span>🛤️ ${T(`轨道 ${idx + 1}`, `Track ${idx + 1}`)}</span>
              <span style="font-size:26px;color:var(--accent-dark)">${opt}</span>
            </button>
          `).join('')}
        </div>
        <p style="font-size:12.5px;color:var(--muted);margin:8px 2px 0;line-height:1.5">
          💡 ${T('小贴士：注意区分平舌 z/c/s 与翘舌 zh/ch/sh、鼻音 n 与边音 l、前鼻音 -n 与后鼻音 -ng，还有不用拆分的整体认读音节！', 'Tip: Watch flat vs retroflex, n vs l, -n vs -ng, and whole-read syllables!')}
        </p>
      `;
    }

    wb.querySelectorAll('[data-act]').forEach((el) => {
      el.addEventListener('click', () => stepAction(el.dataset.act));
    });
  }

  function renderAll() {
    const S = kernel.S;
    $('gameTitle').textContent = T('拼音魔法列车', 'Pinyin Magic Express');
    $('readyTitle').textContent = T('拼音魔法列车', 'Pinyin Magic Express');
    $('readyGoal').textContent = T(
      '开动水彩蒸汽小火车，边闯关边掌握声母韵母拼读、四声调旋律与平翘舌前后鼻音！',
      'Ride the watercolor steam train to master Mandarin initials, finals, 4-tone curves, and tricky sound contrasts!'
    );
    $('btnStart').textContent = T('鸣笛发车', 'All Aboard!');
    $('btnSound').textContent = window.PinyinSound.muted ? '🔇' : '🔊';
    $('statStations').textContent = `🚉 ${S.completed}/${S.targetStations}`;
    $('statScore').textContent = `⭐ ${S.score}`;
    $('statEnergy').textContent = `💨 ${S.energy}`;
    const comboEl = $('statCombo');
    comboEl.hidden = S.combo < 2;
    comboEl.textContent = `🔥 ×${S.combo}`;

    document.querySelectorAll('.tier-pill').forEach((el) => {
      const t = Number(el.dataset.tier);
      el.classList.toggle('active', S.tier === t);
      el.textContent = t === 1
        ? T('Lv.1 声韵拼读', 'Lv.1 Blend')
        : t === 2 ? T('Lv.2 四声过山车', 'Lv.2 Tones') : T('Lv.3 辨音扳道岔', 'Lv.3 Switch');
    });

    const fb = $('feedbackBar');
    fb.textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
    fb.className = `feedback-bar ${S.lastFeedbackKind || ''}`;

    renderStationCard();
    renderWorkbench();
    renderModals();
  }

  // ==================== Watercolor Railway & Tone Coaster Canvas ====================
  function toneYAt(tone, u, baseY) {
    // u in [0, 1] -> Chao 5-level pitch contour
    if (tone === 1) return baseY - 76;
    if (tone === 2) return baseY - 22 - u * 62;
    if (tone === 3) {
      if (u < 0.45) return baseY - 40 + (u / 0.45) * 32;
      return baseY - 8 - ((u - 0.45) / 0.55) * 60;
    }
    return baseY - 82 + u * 72;
  }

  function drawTrain(x, y, initLabel, finalLabel, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Carriage (Final)
    if (finalLabel) {
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-116, -42, 74, 42, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(-108, -34, 58, 24);
      ctx.fillStyle = '#1e3a5f';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(finalLabel, -79, -22);
      // Coupler
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-42, -16);
      ctx.lineTo(-28, -16);
      ctx.stroke();
      // Carriage wheels
      [-98, -60].forEach((wx) => {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(wx, 2, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(wx, 2, 4, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Locomotive (Initial)
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-28, -48, 86, 48, 12);
    ctx.fill();
    ctx.stroke();
    // Chimney
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(32, -66, 16, 20);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(28, -70, 24, 6);
    // Cab roof
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.roundRect(-32, -58, 44, 14, 6);
    ctx.fill();
    // Window / Label
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(-18, -38, 60, 28, 7);
    ctx.fill();
    ctx.fillStyle = '#0c4a6e';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initLabel || '🚂', 12, -24);
    // Wheels
    [-12, 18, 44].forEach((wx) => {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(wx, 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(wx, 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  const railBgImg = new Image();
  let railBgReady = false;
  railBgImg.onload = () => { railBgReady = true; };
  railBgImg.src = 'bg.webp';

  function drawCoverImg(img, w, h) {
    const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
    const cr = w / Math.max(1, h);
    let dw = w, dh = h, dx = 0, dy = 0;
    if (cr > ir) { dh = w / ir; dy = (h - dh) / 2; } else { dw = h * ir; dx = (w - dw) / 2; }
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawFrame(ts) {
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const S = kernel.S;
    const q = S.question;
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    if (railBgReady) {
      drawCoverImg(railBgImg, w, h);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#bae6fd');
      sky.addColorStop(0.58, '#e0f2fe');
      sky.addColorStop(0.59, '#a7f3d0');
      sky.addColorStop(1, '#6ee7b7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    }
    if (document.documentElement.dataset.theme === 'dark') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(0, 0, w, h);
    }

    // Update train motion
    if (uiState === 'playing') {
      const speed = 0.09 + trainBoost * 0.65;
      trainProgress = (trainProgress + dt * speed) % 1.0;
      trainBoost = Math.max(0, trainBoost - dt * 1.4);
      if (Math.random() < 0.25) {
        puffs.push({
          x: 60 + trainProgress * (w - 120) + 34,
          y: S.tier === 2 ? toneYAt(activeToneCurve, trainProgress, 248) - 60 : 184,
          r: 6 + Math.random() * 6,
          life: 1,
        });
      }
    }

    // Track rendering per tier
    if (S.tier === 2) {
      // Four-tone roller-coaster rail
      const baseY = 250;
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const px = 44 + u * (w - 88);
        const py = toneYAt(activeToneCurve, u, baseY);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Support pillars
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.35)';
      ctx.lineWidth = 4;
      for (let i = 1; i < 6; i++) {
        const u = i / 6;
        const px = 44 + u * (w - 88);
        const py = toneYAt(activeToneCurve, u, baseY);
        ctx.beginPath();
        ctx.moveTo(px, py + 4);
        ctx.lineTo(px, h - 18);
        ctx.stroke();
      }

      const tx = 44 + trainProgress * (w - 88);
      const ty = toneYAt(activeToneCurve, trainProgress, baseY) - 10;
      const u2 = Math.min(1, trainProgress + 0.02);
      const ang = Math.atan2(toneYAt(activeToneCurve, u2, baseY) - toneYAt(activeToneCurve, trainProgress, baseY), (u2 - trainProgress) * (w - 88));
      drawTrain(tx, ty, q ? q.marks[activeToneCurve - 1] : 'mā', null, ang);
    } else if (S.tier === 3) {
      // 3 diverging switch tracks
      const ys = [176, 224, 272];
      ys.forEach((ty, idx) => {
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(20, 224);
        ctx.lineTo(175, 224);
        ctx.quadraticCurveTo(245, 224, 290, ty);
        ctx.lineTo(w - 26, ty);
        ctx.stroke();

        // Signpost badge
        if (q && q.options[idx]) {
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(w - 118, ty - 18, 92, 34, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0c4a6e';
          ctx.font = 'bold 19px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(q.options[idx], w - 72, ty - 1);
        }
      });
      drawTrain(115 + Math.sin(ts / 450) * 14, 214, q ? q.hanzi : '狮', '🔀', 0);
    } else {
      // Straight scenic railway with station milestones
      ctx.fillStyle = '#78350f';
      for (let x = 16; x < w - 16; x += 26) {
        ctx.fillRect(x, 248, 12, 14);
      }
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(12, 246); ctx.lineTo(w - 12, 246);
      ctx.moveTo(12, 258); ctx.lineTo(w - 12, 258);
      ctx.stroke();

      // Station flags
      for (let i = 0; i < S.targetStations; i++) {
        const sx = 68 + i * ((w - 136) / (S.targetStations - 1));
        ctx.fillStyle = i < S.completed ? '#16a34a' : i === S.completed ? '#f59e0b' : '#cbd5e1';
        ctx.beginPath();
        ctx.arc(sx, 286, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), sx, 286);
      }

      const initLabel = q && S.selectedInit !== null ? q.initChoices[S.selectedInit] : '?';
      const finalLabel = q && S.selectedFinal !== null ? q.finalChoices[S.selectedFinal] : '?';
      const tx = 180 + trainProgress * (w - 280);
      drawTrain(tx, 236, initLabel, finalLabel, 0);
    }

    // Steam puffs
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.y -= 28 * dt;
      p.x -= 12 * dt;
      p.r += 10 * dt;
      p.life -= dt * 1.1;
      if (p.life <= 0) {
        puffs.splice(i, 1);
      } else {
        ctx.fillStyle = `rgba(255,255,255,${(p.life * 0.72).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const p = confetti[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.22;
      p.life -= dt * 1.05;
      if (p.life <= 0) confetti.splice(i, 1);
      else {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
        ctx.globalAlpha = 1;
      }
    }

    requestAnimationFrame(drawFrame);
  }

  document.querySelectorAll('#readyTierCards .tier-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedStartTier = Number(card.dataset.pickTier);
      document.querySelectorAll('#readyTierCards .tier-card').forEach((c) => c.classList.toggle('active', c === card));
      window.PinyinSound.pop();
    });
  });

  document.querySelectorAll('.tier-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const t = Number(pill.dataset.tier);
      if (uiState === 'ready') {
        selectedStartTier = t;
        document.querySelectorAll('#readyTierCards .tier-card').forEach((c) => c.classList.toggle('active', Number(c.dataset.pickTier) === t));
      } else {
        startRun(t);
      }
    });
  });

  $('btnStart').addEventListener('click', () => startRun(selectedStartTier));
  $('btnPause').addEventListener('click', () => setPaused(uiState !== 'paused'));
  $('btnResume').addEventListener('click', () => setPaused(false));
  $('btnResetPause').addEventListener('click', () => startRun(kernel.S.tier));
  $('btnRestart').addEventListener('click', () => startRun(kernel.S.tier));
  $('btnNextTier').addEventListener('click', () => startRun(Math.min(3, kernel.S.tier + 1)));
  function syncReadySelectionUi() {
    document.querySelectorAll('#readyTierCards [data-pick-tier]').forEach((c) => {
      c.classList.toggle('active', Number(c.dataset.pickTier) === selectedStartTier);
    });
  }

  $('btnSound').addEventListener('click', () => {
    const nowMuted = window.PinyinSound.toggle();
    if (nowMuted) window.IrisStopSpeak?.();
    renderAll();
  });
  $('btnLang').addEventListener('click', () => {
    lang = lang === 'zh-CN' ? 'en' : 'zh-CN';
    document.documentElement.lang = lang;
    renderAll();
  });

  kernel.api.reset(1);
  if (selectedStartTier !== 1) kernel.api.step(`tier-${selectedStartTier}`);
  syncReadySelectionUi();
  document.documentElement.dataset.gaState = 'ready';
  renderAll();
  requestAnimationFrame(drawFrame);
})();
