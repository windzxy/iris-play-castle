// 英语自然拼读探险岛主控制器 + 水彩海岛帆船 Canvas + Flutter 离线桥接
(() => {
  const kernel = window.GAKernel(window.GAME_RULES);
  window.__GA__ = kernel.api;

  const params = new URLSearchParams(window.location.search);
  if (params.get('embedded') === '1') document.documentElement.dataset.embedded = '1';
  if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  let lang = params.get('lang') === 'en' ? 'en' : 'zh-CN';
  let uiState = 'ready';
  let selectedStartTier = Math.max(1, Math.min(3, Number(params.get('tier') || 1)));
  let selectedGrade = Math.max(1, Math.min(6, Number(params.get('grade') || 1)));
  let reportedEnd = false;
  let hostMutedBeforePause = false;

  let boatPos = 0.08;
  let lastTs = 0;
  const sparks = [];

  const $ = (id) => document.getElementById(id);
  const canvas = $('islandCanvas');
  const ctx = canvas.getContext('2d');
  const T = (zh, en) => (lang === 'en' ? en : zh);

  function spawnSparks(n = 28) {
    const colors = ['#7c3aed', '#0284c7', '#f59e0b', '#ec4899', '#10b981'];
    for (let i = 0; i < n; i++) {
      sparks.push({ x: canvas.width * 0.5, y: canvas.height * 0.45, vx: (Math.random() - 0.5) * 6, vy: -3 - Math.random() * 5, size: 5 + Math.random() * 5, color: colors[i % colors.length], life: 1 });
    }
  }

  function stepAction(id) {
    if (uiState !== 'playing') return;
    const prev = kernel.S.completed;
    const ok = kernel.api.step(id);
    if (!ok) return;
    const S = kernel.S;
    if (S.completed > prev) {
      window.IrisStopSpeak?.();
      window.PhonicsSound.sail();
      setTimeout(() => window.PhonicsSound.success(), 110);
      spawnSparks(32);
    } else if (S.lastFeedbackKind === 'bad') {
      window.PhonicsSound.error();
    } else {
      window.PhonicsSound.pop();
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
      if (st === 'won') { window.PhonicsSound.win(); spawnSparks(60); }
      if (!reportedEnd) {
        reportedEnd = true;
        const v = window.GAME_RULES.env.verify(kernel.S);
        try {
          window.IrisGameBridge?.reportResult(JSON.stringify({
            gameId: 'phonics-island', tier: kernel.S.tier, won: st === 'won',
            score: v.score, stars: v.metrics.stars, completed: v.metrics.completed,
          }));
        } catch (_) {}
      }
    }
  }

  function startRun(tier, grade) {
    window.IrisStopSpeak?.();
    selectedStartTier = tier || selectedStartTier;
    if (typeof grade === 'number') selectedGrade = grade;
    reportedEnd = false;
    kernel.api.reset(Math.floor(Date.now() % 99991) + 1);
    if (selectedGrade !== 1) kernel.api.step(`grade-${selectedGrade}`);
    if (selectedStartTier !== 1) kernel.api.step(`tier-${selectedStartTier}`);
    boatPos = 0.08;
    uiState = 'playing';
    document.documentElement.dataset.gaState = 'playing';
    window.PhonicsSound.sail();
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
    hostMutedBeforePause = window.PhonicsSound.muted;
    window.PhonicsSound.setMuted(true);
    if (uiState === 'playing') setPaused(true);
  };
  window.IrisHostResume = () => { window.PhonicsSound.setMuted(hostMutedBeforePause); renderAll(); };

  function renderModals() {
    $('readyModal').hidden = uiState !== 'ready';
    $('pauseModal').hidden = uiState !== 'paused';
    $('endModal').hidden = uiState !== 'ended';
    if (uiState === 'ended') {
      const S = kernel.S;
      const v = window.GAME_RULES.env.verify(S);
      const won = v.outcome === 'won';
      $('endStars').textContent = won ? '⭐'.repeat(Math.max(1, v.metrics.stars)) : '⛵';
      $('endTitle').textContent = won ? T('拼读海岛满载而归！', 'Phonics Voyage Complete!') : T('风帆能量耗尽啦', 'Sails Out of Wind');
      $('endCause').textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
      $('endTally').innerHTML = `
        <span class="stat-chip">🏝️ ${S.completed}/${S.targetIslands}</span>
        <span class="stat-chip">⭐ ${S.score}</span>
        <span class="stat-chip">🔥 ×${S.maxCombo}</span>
      `;
      $('btnNextTier').hidden = !(won && S.tier < 3);
      $('btnNextTier').textContent = T(`挑战 Lv.${S.tier + 1}`, `Try Lv.${S.tier + 1}`);
    }
  }

  let lastAutoSpokenKey = '';
  let autoSpeakTimer = null;

  function speakCurrentPhonics() {
    if (window.PhonicsSound.muted) return;
    const S = kernel.S;
    const q = S.question;
    if (!q) return;
    const txt = S.tier === 1
      ? q.word
      : S.tier === 2
        ? (q.options?.[q.answerIdx] || q.en || '')
        : (q.word || q.options?.[q.answerIdx] || '');
    if (txt) window.IrisSpeak?.(txt, 'en-US', 0.85);
  }

  function scheduleAutoSpeakPhonics(S, q) {
    const key = `${S.tier}|${S.completed}|${q.word || q.en || q.promptEn || ''}`;
    if (key === lastAutoSpokenKey) return;
    lastAutoSpokenKey = key;
    if (autoSpeakTimer) clearTimeout(autoSpeakTimer);
    if (uiState !== 'playing' || window.PhonicsSound.muted) return;
    autoSpeakTimer = setTimeout(() => {
      if (uiState === 'playing' && !window.PhonicsSound.muted) {
        speakCurrentPhonics();
      }
    }, 280);
  }

  function renderCard() {
    const S = kernel.S;
    const q = S.question;
    const box = $('islandCard');
    if (!q) return;
    scheduleAutoSpeakPhonics(S, q);
    if (S.tier === 1) {
      box.innerHTML = `
        <div class="banner-left">
          <div class="emoji-box">${q.emoji}</div>
          <div class="banner-meta">
            <strong>${q.zh} · ${q.topic || '课标词'}</strong>
            <small>${T(q.isLetterMode ? `按自然拼读顺序点出 ${q.chunks.length} 个字母` : `按音节拆解顺序拼出 ${q.chunks.length} 块词根音节`, `Build ${q.chunks.length} chunks in order`)}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读英文">🔊 听发音</button>
      `;
    } else if (S.tier === 2) {
      box.innerHTML = `
        <div class="banner-left">
          <div class="emoji-box">${q.emoji}</div>
          <div class="banner-meta">
            <strong>${T(q.zh, q.en)}</strong>
            <small>${T(`词族 / 组合灯塔：${q.family}`, `Phonics family: ${q.family}`)}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读英文">🔊 听发音</button>
      `;
    } else {
      box.innerHTML = `
        <div class="banner-left">
          <div class="emoji-box">${q.emoji}</div>
          <div class="banner-meta">
            <strong>${T(q.promptZh, q.promptEn)}</strong>
            <small>${T('选出最贴合生活情景的英文词汇', 'Pick the best vocabulary word')}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读英文">🔊 朗读</button>
      `;
    }
    $('btnSpeakQ')?.addEventListener('click', () => speakCurrentPhonics());
  }

  function renderWorkbench() {
    const S = kernel.S;
    const q = S.question;
    const wb = $('workbench');
    if (!q) return;
    if (S.tier === 1) {
      const slots = Array.from({ length: q.chunks.length }, (_, i) => S.builtLetters[i] || '');
      const full = S.builtLetters.length === q.chunks.length;
      const chunkStyle = q.isLetterMode ? '' : 'width:auto;min-width:68px;padding:0 12px;font-size:20px';
      const btnStyle = q.isLetterMode ? '' : 'font-size:18px;padding:6px 10px';
      const gridStyle = q.isLetterMode ? '' : 'grid-template-columns:repeat(3,minmax(0,1fr))';
      wb.innerHTML = `
        <div class="section-title"><span>🔤 ${T(q.isLetterMode ? '字母拼词甲板' : '音节拼词甲板', 'Word Deck')}</span><span>${S.builtLetters.length}/${q.chunks.length}</span></div>
        <div class="slot-row" style="flex-wrap:wrap">
          ${slots.map((c) => `<div class="letter-slot ${c ? 'filled' : ''}" style="${chunkStyle}">${c || '?'}</div>`).join('')}
        </div>
        <div class="section-title"><span>🧱 ${T(q.isLetterMode ? '选择字母积木' : '选择音节积木', 'Pick Blocks')}</span></div>
        <div class="letter-grid" style="${gridStyle}">
          ${q.letterPool.map((ch, i) => `
            <button type="button" class="letter-btn" style="${btnStyle}" data-act="pick-letter-${i}" ${S.usedIndices.includes(i) || full ? 'disabled' : ''}>${ch}</button>
          `).join('')}
        </div>
        <div class="action-row">
          <button type="button" class="secondary-btn" style="flex:0.65" data-act="clear-letters" ${S.builtLetters.length ? '' : 'disabled'}>↺ ${T('重拼', 'Clear')}</button>
          <button type="button" class="primary-btn" data-act="sail-check" ${full ? '' : 'disabled'}>⛵ ${T('扬帆核对', 'Sail & Check')}</button>
        </div>
      `;
    } else {
      wb.innerHTML = `
        <div class="section-title"><span>🧭 ${T(S.tier === 2 ? '选择匹配拼读规律的单词' : '选择正确情景单词', 'Choose the Exact Word')}</span></div>
        <div class="opt-list">
          ${q.options.map((w, idx) => `
            <button type="button" class="opt-btn" data-act="pick-opt-${idx}">
              <span>🏝️ ${T(`航线 ${idx + 1}`, `Route ${idx + 1}`)}</span>
              <span style="font-size:24px;color:var(--accent-dark)">${w}</span>
            </button>
          `).join('')}
        </div>
      `;
    }
    wb.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => stepAction(el.dataset.act)));
  }

  function renderAll() {
    const S = kernel.S;
    $('gameTitle').textContent = T('英语自然拼读探险岛', 'Phonics Adventure Island');
    $('btnSound').textContent = window.PhonicsSound.muted ? '🔇' : '🔊';
    $('statDone').textContent = `🏝️ ${S.completed}/${S.targetIslands}`;
    $('statScore').textContent = `⭐ ${S.score}`;
    $('statSails').textContent = `⛵ ${S.sails}`;
    const c = $('statCombo');
    c.hidden = S.combo < 2;
    c.textContent = `🔥 ×${S.combo}`;
    document.querySelectorAll('.tier-pill[data-tier]').forEach((el) => el.classList.toggle('active', S.tier === Number(el.dataset.tier)));
    const gSel = $('gradeSelect');
    if (gSel) gSel.value = String(S.grade);
    const fb = $('feedbackBar');
    fb.textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
    fb.className = `feedback-bar ${S.lastFeedbackKind || ''}`;
    renderCard();
    renderWorkbench();
    renderModals();
  }

  const islandBgImg = new Image();
  let islandBgReady = false;
  islandBgImg.onload = () => { islandBgReady = true; };
  islandBgImg.src = 'bg.webp';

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
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (islandBgReady) {
      drawCoverImg(islandBgImg, w, h);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#ddd6fe');
      sky.addColorStop(0.48, '#e0f2fe');
      sky.addColorStop(0.5, '#38bdf8');
      sky.addColorStop(1, '#0284c7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    }
    if (document.documentElement.dataset.theme === 'dark') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(0, 0, w, h);
    }

    // 6 Islands across the sea
    const targetBoat = 0.08 + (S.completed / Math.max(1, S.targetIslands)) * 0.84;
    boatPos += (targetBoat - boatPos) * Math.min(1, dt * 4);

    for (let i = 0; i < S.targetIslands; i++) {
      const ix = 54 + i * ((w - 108) / (S.targetIslands - 1));
      const iy = 186 + (i % 2 === 0 ? -16 : 16);
      // Island sand mound
      ctx.fillStyle = i < S.completed ? '#34d399' : i === S.completed ? '#fbbf24' : '#fde68a';
      ctx.beginPath();
      ctx.ellipse(ix, iy + 12, 34, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      // Flag
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ix, iy + 4); ctx.lineTo(ix, iy - 26);
      ctx.stroke();
      ctx.fillStyle = i < S.completed ? '#16a34a' : '#7c3aed';
      ctx.beginPath();
      ctx.moveTo(ix, iy - 26); ctx.lineTo(ix + 22, iy - 18); ctx.lineTo(ix, iy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), ix, iy + 16);
    }

    // Sailboat riding waves
    const bx = 36 + boatPos * (w - 72);
    const by = 248 + Math.sin(ts / 360) * 5;
    ctx.save();
    ctx.translate(bx, by);
    // Hull
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.lineTo(22, 18); ctx.lineTo(-24, 18);
    ctx.closePath();
    ctx.fill();
    // Mast & colorful sail
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -54);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(2, -52); ctx.lineTo(34, -10); ctx.lineTo(2, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath();
    ctx.moveTo(-2, -46); ctx.lineTo(-26, -12); ctx.lineTo(-2, -12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Gentle wave lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 3; row++) {
      ctx.beginPath();
      const wy = 232 + row * 28;
      for (let x = 0; x <= w; x += 28) {
        const y = wy + Math.sin(x * 0.04 + ts / 500 + row) * 4;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.life -= dt * 1.1;
      if (p.life <= 0) sparks.splice(i, 1);
      else { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size * 0.6); ctx.globalAlpha = 1; }
    }
    requestAnimationFrame(drawFrame);
  }

  document.querySelectorAll('#readyTierCards .tier-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedStartTier = Number(card.dataset.pickTier);
      document.querySelectorAll('#readyTierCards .tier-card').forEach((c) => c.classList.toggle('active', c === card));
      window.PhonicsSound.pop();
    });
  });
  document.querySelectorAll('#readyGradeBar [data-pick-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedGrade = Number(btn.dataset.pickGrade);
      document.querySelectorAll('#readyGradeBar [data-pick-grade]').forEach((b) => b.classList.toggle('active', b === btn));
      const gSel = $('gradeSelect');
      if (gSel) gSel.value = String(selectedGrade);
      window.PhonicsSound.pop();
    });
  });
  $('gradeSelect')?.addEventListener('change', (e) => {
    const g = Number(e.target.value);
    selectedGrade = g;
    document.querySelectorAll('#readyGradeBar [data-pick-grade]').forEach((b) => b.classList.toggle('active', Number(b.dataset.pickGrade) === g));
    if (uiState !== 'ready') startRun(kernel.S.tier, g);
  });
  document.querySelectorAll('.tier-pill[data-tier]').forEach((pill) => {
    pill.addEventListener('click', () => {
      const t = Number(pill.dataset.tier);
      if (uiState === 'ready') {
        selectedStartTier = t;
        document.querySelectorAll('#readyTierCards .tier-card').forEach((c) => c.classList.toggle('active', Number(c.dataset.pickTier) === t));
      } else startRun(t, selectedGrade);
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
    document.querySelectorAll('#readyGradeBar [data-pick-grade]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.pickGrade) === selectedGrade);
    });
    const gSel = $('gradeSelect');
    if (gSel) gSel.value = String(selectedGrade);
  }

  $('btnSound').addEventListener('click', () => {
    const nowMuted = window.PhonicsSound.toggle();
    if (nowMuted) window.IrisStopSpeak?.();
    renderAll();
  });
  $('btnLang').addEventListener('click', () => { lang = lang === 'zh-CN' ? 'en' : 'zh-CN'; document.documentElement.lang = lang; renderAll(); });

  kernel.api.reset(1);
  if (selectedGrade !== 1) kernel.api.step(`grade-${selectedGrade}`);
  if (selectedStartTier !== 1) kernel.api.step(`tier-${selectedStartTier}`);
  syncReadySelectionUi();
  document.documentElement.dataset.gaState = 'ready';
  renderAll();
  requestAnimationFrame(drawFrame);
})();
