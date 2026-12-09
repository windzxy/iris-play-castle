// 古诗飞花令画卷主控制器 + 水墨山水落花画卷 Canvas + Flutter 离线桥接
(() => {
  const kernel = window.GAKernel(window.GAME_RULES);
  window.__GA__ = kernel.api;

  const params = new URLSearchParams(window.location.search);
  if (params.get('embedded') === '1') document.documentElement.dataset.embedded = '1';
  if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  let lang = params.get('lang') === 'en' ? 'en' : 'zh-CN';
  let uiState = 'ready';
  let selectedStartTier = Math.max(1, Math.min(3, Number(params.get('tier') || 1)));
  let selectedGrade = Math.max(0, Math.min(4, Number(params.get('grade') || 0)));
  let reportedEnd = false;
  let hostMutedBeforePause = false;

  let lastTs = 0;
  let sealFlash = 0;
  const petals = Array.from({ length: 18 }, (_, i) => ({ x: (i * 39) % 560, y: (i * 23) % 310, vx: -12 - (i % 5) * 4, vy: 14 + (i % 4) * 5, r: 4 + (i % 3) * 2, rot: i }));

  const $ = (id) => document.getElementById(id);
  const canvas = $('scrollCanvas');
  const ctx = canvas.getContext('2d');
  const T = (zh, en) => (lang === 'en' ? en : zh);

  function stepAction(id) {
    if (uiState !== 'playing') return;
    const prev = kernel.S.completed;
    const ok = kernel.api.step(id);
    if (!ok) return;
    const S = kernel.S;
    if (S.completed > prev) {
      window.IrisStopSpeak?.();
      sealFlash = 1.0;
      window.PoetrySound.success();
    } else if (S.lastFeedbackKind === 'bad') {
      window.PoetrySound.error();
    } else {
      window.PoetrySound.pop();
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
      if (st === 'won') window.PoetrySound.win();
      if (!reportedEnd) {
        reportedEnd = true;
        const v = window.GAME_RULES.env.verify(kernel.S);
        try {
          window.IrisGameBridge?.reportResult(JSON.stringify({
            gameId: 'poetry-scroll', tier: kernel.S.tier, won: st === 'won',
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
    if (selectedGrade !== 0) kernel.api.step(`grade-${selectedGrade}`);
    if (selectedStartTier !== 1) kernel.api.step(`tier-${selectedStartTier}`);
    sealFlash = 0;
    uiState = 'playing';
    document.documentElement.dataset.gaState = 'playing';
    window.PoetrySound.pop();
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
    hostMutedBeforePause = window.PoetrySound.muted;
    window.PoetrySound.setMuted(true);
    if (uiState === 'playing') setPaused(true);
  };
  window.IrisHostResume = () => { window.PoetrySound.setMuted(hostMutedBeforePause); renderAll(); };

  function renderModals() {
    $('readyModal').hidden = uiState !== 'ready';
    $('pauseModal').hidden = uiState !== 'paused';
    $('endModal').hidden = uiState !== 'ended';
    if (uiState === 'ended') {
      const S = kernel.S;
      const v = window.GAME_RULES.env.verify(S);
      const won = v.outcome === 'won';
      $('endStars').textContent = won ? '⭐'.repeat(Math.max(1, v.metrics.stars)) : '🌸';
      $('endTitle').textContent = won ? T('诗画长卷大功告成！', 'Poetry Scroll Complete!') : T('花瓣灵气用完啦', 'Out of Blossoms');
      $('endCause').textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
      $('endTally').innerHTML = `
        <span class="stat-chip">📜 ${S.completed}/${S.targetScrolls}</span>
        <span class="stat-chip">⭐ ${S.score}</span>
        <span class="stat-chip">🔥 ×${S.maxCombo}</span>
      `;
      $('btnNextTier').hidden = !(won && S.tier < 3);
      $('btnNextTier').textContent = T(`挑战 Lv.${S.tier + 1}`, `Try Lv.${S.tier + 1}`);
    }
  }

  function speakCurrentPoem() {
    if (window.PoetrySound.muted) return;
    const S = kernel.S;
    const q = S.question;
    if (!q) return;
    const txt = S.tier === 1
      ? `${q.poem}，${q.poet}。${q.up}`
      : S.tier === 2
        ? `飞花令，${q.flower}字令。${q.hintZh || ''}`
        : (q.promptZh || '');
    if (txt) window.IrisSpeak?.(txt, 'zh-CN', 0.84);
  }

  function renderScrollCard() {
    const S = kernel.S;
    const q = S.question;
    const box = $('scrollCard');
    if (!q) return;
    if (S.tier === 1) {
      box.innerHTML = `
        <div class="scroll-left">
          <div class="token-seal">${q.emoji}</div>
          <div class="scroll-meta">
            <strong>《${q.poem}》· ${q.poet}</strong>
            <small>${T('读上句、接下句，点亮水墨古诗长卷', 'Match the closing line of this classic poem')}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗诵诗句">🔊 朗诵</button>
      `;
    } else if (S.tier === 2) {
      box.innerHTML = `
        <div class="scroll-left">
          <div class="token-seal">${q.flower}</div>
          <div class="scroll-meta">
            <strong>🌸 飞花令：「${q.flower}」字令</strong>
            <small>${q.hintZh}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读题目">🔊 听令</button>
      `;
    } else {
      box.innerHTML = `
        <div class="scroll-left">
          <div class="token-seal">${q.emoji}</div>
          <div class="scroll-meta">
            <strong>${q.badgeZh} · 诗词雅集问答</strong>
            <small>${T('品读诗人、朝代、传统节日与千古典故', 'Poets, dynasties, festivals & lore')}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读题目">🔊 读题</button>
      `;
    }
    $('btnSpeakQ')?.addEventListener('click', () => speakCurrentPoem());
  }

  function renderWorkbench() {
    const S = kernel.S;
    const q = S.question;
    const wb = $('workbench');
    if (!q) return;
    if (S.tier === 3) {
      wb.innerHTML = `
        <div class="section-title"><span>🏮 ${T('诗词典故雅问', 'Literary Lore')}</span></div>
        <div class="prompt-box">${q.promptZh}</div>
        <div class="verse-list">
          ${q.options.map((opt, idx) => `<button type="button" class="verse-btn" data-act="pick-opt-${idx}"><span>${opt}</span><span>🌸</span></button>`).join('')}
        </div>
      `;
    } else {
      wb.innerHTML = `
        <div class="section-title"><span>✍️ ${S.tier === 1 ? T('请接出正确下句', 'Pick the Closing Line') : T(`选出含「${q.flower}」字的诗句`, `Pick Verse with "${q.flower}"`)}</span></div>
        <div class="verse-list">
          ${q.options.map((line, idx) => `<button type="button" class="verse-btn" data-act="pick-opt-${idx}"><span>${line}</span><span>📜</span></button>`).join('')}
        </div>
      `;
    }
    wb.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => stepAction(el.dataset.act)));
  }

  function renderAll() {
    const S = kernel.S;
    $('gameTitle').textContent = T('古诗飞花令画卷', 'Poetry Flying-Flower Scroll');
    $('btnSound').textContent = window.PoetrySound.muted ? '🔇' : '🔊';
    $('statDone').textContent = `📜 ${S.completed}/${S.targetScrolls}`;
    $('statScore').textContent = `⭐ ${S.score}`;
    $('statPetals').textContent = `🌸 ${S.petals}`;
    const c = $('statCombo');
    c.hidden = S.combo < 2;
    c.textContent = `🔥 ×${S.combo}`;
    document.querySelectorAll('.tier-pill[data-tier]').forEach((el) => el.classList.toggle('active', S.tier === Number(el.dataset.tier)));
    const gSel = $('gradeSelect');
    if (gSel) gSel.value = String(S.grade);
    const fb = $('feedbackBar');
    fb.textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
    fb.className = `feedback-bar ${S.lastFeedbackKind || ''}`;
    renderScrollCard();
    renderWorkbench();
    renderModals();
  }

  const scrollBgImg = new Image();
  let scrollBgReady = false;
  scrollBgImg.onload = () => { scrollBgReady = true; };
  scrollBgImg.src = 'bg.webp';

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
    const w = canvas.width, h = canvas.height;

    const isDark = document.documentElement.dataset.theme === 'dark';

    if (scrollBgReady) {
      drawCoverImg(scrollBgImg, w, h);
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#fff7ed');
      bg.addColorStop(0.65, '#fef3c7');
      bg.addColorStop(1, '#fde68a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }
    if (isDark) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(0, 0, w, h);
    }

    // Central scroll parchment
    ctx.fillStyle = isDark ? 'rgba(30, 41, 59, 0.92)' : 'rgba(255, 253, 248, 0.92)';
    ctx.strokeStyle = isDark ? '#f472b6' : '#be185d';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(46, 38, w - 92, 198, 16); ctx.fill(); ctx.stroke();

    if (q) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (S.tier === 1) {
        ctx.fillStyle = isDark ? '#f9a8d4' : '#9f1239';
        ctx.font = 'bold 15px serif';
        ctx.fillText(`《${q.poem}》 · ${q.poet}`, w / 2, 72);
        ctx.fillStyle = isDark ? '#e2e8f0' : '#3f1d24';
        ctx.font = '900 30px "Kaiti SC", "PingFang SC", serif';
        ctx.fillText(q.up, w / 2, 126);
        ctx.fillStyle = isDark ? '#f472b6' : '#be185d';
        ctx.font = 'bold 22px serif';
        ctx.fillText('________________ ？', w / 2, 184);
      } else if (S.tier === 2) {
        // Large crimson floral emblem with keyword
        ctx.fillStyle = '#be185d';
        ctx.beginPath(); ctx.arc(w / 2, 124, 52, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(w / 2, 124, 44, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '900 46px "Kaiti SC", serif';
        ctx.fillText(q.flower, w / 2, 127);
        ctx.fillStyle = isDark ? '#cbd5e1' : '#7f4b54';
        ctx.font = 'bold 16px serif';
        ctx.fillText('飞花令 · 请从选项区挑出含此字的诗句', w / 2, 206);
      } else {
        ctx.font = '46px sans-serif';
        ctx.fillText(q.emoji, w / 2, 108);
        ctx.fillStyle = isDark ? '#fbcfe8' : '#881337';
        ctx.font = '900 22px serif';
        ctx.fillText(q.badgeZh, w / 2, 164);
        ctx.fillStyle = isDark ? '#cbd5e1' : '#7f4b54';
        ctx.font = 'bold 14px serif';
        ctx.fillText('细读选项区雅问，选出诗坛正解', w / 2, 202);
      }
    }

    // Bottom 6 scroll seal indicators
    for (let i = 0; i < S.targetScrolls; i++) {
      const sx = 110 + i * 68;
      ctx.fillStyle = i < S.completed ? '#be185d' : (isDark ? 'rgba(244, 114, 182, 0.24)' : 'rgba(190, 24, 93, 0.16)');
      ctx.beginPath(); ctx.arc(sx, h - 32, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < S.completed ? '#fff' : (isDark ? '#f9a8d4' : '#9f1239');
      ctx.font = 'bold 12px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(i < S.completed ? '诗' : String(i + 1), sx, h - 31);
    }

    // Drifting cherry petals
    petals.forEach((p) => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 1.4;
      if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
      if (p.x < -10) p.x = w + 10;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
      ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    if (sealFlash > 0) {
      sealFlash = Math.max(0, sealFlash - dt * 0.9);
      ctx.save();
      ctx.globalAlpha = Math.min(1, sealFlash * 1.4);
      ctx.translate(w - 82, 70); ctx.rotate(-0.15);
      ctx.strokeStyle = '#be185d'; ctx.lineWidth = 3.5;
      ctx.strokeRect(-26, -26, 52, 52);
      ctx.fillStyle = '#be185d'; ctx.font = '900 22px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('妙句', 0, 1);
      ctx.restore();
    }

    requestAnimationFrame(drawFrame);
  }

  document.querySelectorAll('#readyTierCards .tier-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedStartTier = Number(card.dataset.pickTier);
      document.querySelectorAll('#readyTierCards .tier-card').forEach((c) => c.classList.toggle('active', c === card));
      window.PoetrySound.pop();
    });
  });
  document.querySelectorAll('#readyGradeBar [data-pick-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedGrade = Number(btn.dataset.pickGrade);
      document.querySelectorAll('#readyGradeBar [data-pick-grade]').forEach((b) => b.classList.toggle('active', b === btn));
      const gSel = $('gradeSelect');
      if (gSel) gSel.value = String(selectedGrade);
      window.PoetrySound.pop();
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
    const nowMuted = window.PoetrySound.toggle();
    if (nowMuted) window.IrisStopSpeak?.();
    renderAll();
  });
  $('btnLang').addEventListener('click', () => { lang = lang === 'zh-CN' ? 'en' : 'zh-CN'; document.documentElement.lang = lang; renderAll(); });

  kernel.api.reset(1);
  if (selectedGrade !== 0) kernel.api.step(`grade-${selectedGrade}`);
  if (selectedStartTier !== 1) kernel.api.step(`tier-${selectedStartTier}`);
  syncReadySelectionUi();
  document.documentElement.dataset.gaState = 'ready';
  renderAll();
  requestAnimationFrame(drawFrame);
})();
