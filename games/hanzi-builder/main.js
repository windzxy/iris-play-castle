// 汉字积木工坊主交互控制器 + 木刻活字排字盘 & 朱红印章 Canvas 动效 + Flutter 离线桥接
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

  // Stamp animation
  let stampFlash = 0;
  let stampChar = '';
  let lastTs = 0;
  const sparks = [];

  const $ = (id) => document.getElementById(id);
  const canvas = $('woodCanvas');
  const ctx = canvas.getContext('2d');
  const T = (zh, en) => (lang === 'en' ? en : zh);

  function spawnSparks(n = 30) {
    const colors = ['#b91c1c', '#d97706', '#2d6a4f', '#f59e0b', '#dc2626'];
    for (let i = 0; i < n; i++) {
      sparks.push({
        x: canvas.width * 0.5,
        y: canvas.height * 0.5,
        vx: (Math.random() - 0.5) * 7,
        vy: -2.5 - Math.random() * 5,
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
      stampFlash = 1.0;
      stampChar = S.lastStampedChar || '好';
      window.HanziSound.stamp();
      setTimeout(() => window.HanziSound.success(), 110);
      spawnSparks(34);
    } else if (S.lastFeedbackKind === 'bad') {
      window.HanziSound.error();
    } else {
      window.HanziSound.clack();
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
        window.HanziSound.win();
        spawnSparks(60);
      }
      if (!reportedEnd) {
        reportedEnd = true;
        const v = window.GAME_RULES.env.verify(kernel.S);
        try {
          window.IrisGameBridge?.reportResult(JSON.stringify({
            gameId: 'hanzi-builder',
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
    stampFlash = 0;
    stampChar = '';
    uiState = 'playing';
    document.documentElement.dataset.gaState = 'playing';
    window.HanziSound.clack();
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
    hostMutedBeforePause = window.HanziSound.muted;
    window.HanziSound.setMuted(true);
    if (uiState === 'playing') setPaused(true);
  };
  window.IrisHostResume = () => {
    window.HanziSound.setMuted(hostMutedBeforePause);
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
      $('endStars').textContent = won ? '⭐'.repeat(Math.max(1, v.metrics.stars)) : '🧱';
      $('endTitle').textContent = won
        ? T('汉字木盘大功告成！', 'Woodblock Masterpiece Complete!')
        : T('朱红印泥用完啦', 'Out of Vermilion Ink');
      $('endCause').textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
      $('endTally').innerHTML = `
        <span class="stat-chip">💮 ${S.completed}/${S.targetPuzzles}</span>
        <span class="stat-chip">⭐ ${S.score}</span>
        <span class="stat-chip">🔥 ${T('最高连对', 'Max Combo')} ×${S.maxCombo}</span>
      `;
      $('btnNextTier').hidden = !(won && S.tier < 3);
      $('btnNextTier').textContent = T(`挑战 Lv.${S.tier + 1}`, `Try Lv.${S.tier + 1}`);
    }
  }

  function speakCurrentHanzi() {
    if (window.HanziSound.muted) return;
    const S = kernel.S;
    const q = S.question;
    if (!q) return;
    const txt = S.tier === 3
      ? `${q.before || ''}，空位，${q.after || ''}`
      : `${q.clueZh || ''}`;
    if (txt) window.IrisSpeak?.(txt, 'zh-CN', 0.86);
  }

  function renderClueCard() {
    const S = kernel.S;
    const q = S.question;
    const box = $('clueCard');
    if (!q) return;
    if (S.tier === 1) {
      box.innerHTML = `
        <div class="clue-left">
          <div class="clue-emoji">${q.emoji}</div>
          <div class="clue-meta">
            <strong>${T(q.clueZh, q.clueEn)}</strong>
            <small>${T(`拼音提示：${q.pinyin}（给「${q.base}」配对正确偏旁）`, `Pinyin: ${q.pinyin} (pair with base "${q.base}")`)}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读线索">🔊 读一读</button>
      `;
    } else if (S.tier === 2) {
      box.innerHTML = `
        <div class="clue-left">
          <div class="clue-emoji">${q.emoji}</div>
          <div class="clue-meta">
            <strong>${T(q.clueZh, q.clueEn)}</strong>
            <small>${T(`${q.familyZh} · 读音 ${q.pinyin}`, `${q.familyEn} · ${q.pinyin}`)}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读线索">🔊 读一读</button>
      `;
    } else {
      box.innerHTML = `
        <div class="clue-left">
          <div class="clue-emoji">${q.emoji}</div>
          <div class="clue-meta">
            <strong>${T('请挑出唯一准确的活字木块嵌入空位', 'Pick the exact movable-type block for the blank')}</strong>
            <small>${T('注意形旁含义与词语搭配', q.enSentence)}</small>
          </div>
        </div>
        <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读句子">🔊 读一读</button>
      `;
    }
    $('btnSpeakQ')?.addEventListener('click', () => speakCurrentHanzi());
  }

  function renderWorkbench() {
    const S = kernel.S;
    const q = S.question;
    const wb = $('workbench');
    if (!q) return;

    if (S.tier === 1) {
      wb.innerHTML = `
        <div class="section-title">
          <span>🧱 ${T(`选择偏旁木块 + 「${q.base}」`, `Snap Radical + "${q.base}"`)}</span>
          <small style="color:var(--muted)">${T('点木块立即合字盖印', 'Tap a woodblock to stamp')}</small>
        </div>
        <div class="block-grid">
          ${q.options.map((opt, idx) => `
            <button type="button" class="wood-block" data-act="pick-opt-${idx}">
              <span class="wood-glyph">${opt.rad}</span>
              <span class="wood-tag">${T(opt.tagZh, opt.tagEn)}</span>
            </button>
          `).join('')}
        </div>
      `;
    } else if (S.tier === 2) {
      wb.innerHTML = `
        <div class="section-title">
          <span>🎲 ${T(`为声旁「${q.stem}」挑选形旁表意块`, `Pick Semantic Radical for "${q.stem}"`)}</span>
        </div>
        <div class="block-grid">
          ${q.options.map((opt, idx) => `
            <button type="button" class="wood-block" data-act="pick-opt-${idx}">
              <span class="wood-glyph">${opt.rad}</span>
              <span class="wood-tag">${T(`表「${opt.meaningZh}」`, opt.meaningEn)}</span>
            </button>
          `).join('')}
        </div>
        <p style="font-size:12.5px;color:var(--muted);margin:10px 2px 0;line-height:1.5">
          💡 ${T('汉字小秘诀：形声字通常「一边表声音（声旁），一边表意思（形旁）」！', 'Secret of Chinese: Semantic side gives meaning, phonetic side hints sound!')}
        </p>
      `;
    } else {
      wb.innerHTML = `
        <div class="section-title">
          <span>🖨️ ${T('活字印刷排字盘', 'Movable-Type Printing Tray')}</span>
        </div>
        <div class="sentence-box">
          ${q.before}<span class="blank-slot">？</span>${q.after}
        </div>
        <div class="block-grid three-col">
          ${q.options.map((ch, idx) => `
            <button type="button" class="wood-block" data-act="pick-opt-${idx}">
              <span class="wood-glyph">${ch}</span>
              <span class="wood-tag">${T(`活字 ${idx + 1}`, `Block ${idx + 1}`)}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    wb.querySelectorAll('[data-act]').forEach((el) => {
      el.addEventListener('click', () => stepAction(el.dataset.act));
    });
  }

  function renderAll() {
    const S = kernel.S;
    $('gameTitle').textContent = T('汉字积木工坊', 'Hanzi Block Workshop');
    $('readyTitle').textContent = T('汉字积木工坊', 'Hanzi Block Workshop');
    $('readyGoal').textContent = T(
      '走进古风活字木块工坊，亲手拼出象形偏旁、破解形声字魔方家族、巧辨同音字与成语！',
      'Craft Chinese characters with wooden radical blocks, phonetic families, and movable-type idioms!'
    );
    $('btnStart').textContent = T('开雕拼字', 'Start Crafting');
    $('btnSound').textContent = window.HanziSound.muted ? '🔇' : '🔊';
    $('statDone').textContent = `💮 ${S.completed}/${S.targetPuzzles}`;
    $('statScore').textContent = `⭐ ${S.score}`;
    $('statInk').textContent = `🖋️ ${S.ink}`;
    const comboEl = $('statCombo');
    comboEl.hidden = S.combo < 2;
    comboEl.textContent = `🔥 ×${S.combo}`;

    document.querySelectorAll('.tier-pill').forEach((el) => {
      const t = Number(el.dataset.tier);
      el.classList.toggle('active', S.tier === t);
      el.textContent = t === 1
        ? T('Lv.1 偏旁拼字', 'Lv.1 Radicals')
        : t === 2 ? T('Lv.2 形声家族', 'Lv.2 Families') : T('Lv.3 活字辨析', 'Lv.3 Context');
    });

    const fb = $('feedbackBar');
    fb.textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
    fb.className = `feedback-bar ${S.lastFeedbackKind || ''}`;

    renderClueCard();
    renderWorkbench();
    renderModals();
  }

  // ==================== Woodblock & Rice-Paper Seal Canvas Renderer ====================
  function drawMiGrid(cx, cy, size, glyph, accentColor = '#b91c1c') {
    const x = cx - size / 2;
    const y = cy - size / 2;
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 16);
    ctx.fill();
    ctx.stroke();

    // Dashed Mi-zi-ge guide lines
    ctx.save();
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(cx, y + 6); ctx.lineTo(cx, y + size - 6);
    ctx.moveTo(x + 6, cy); ctx.lineTo(x + size - 6, cy);
    ctx.moveTo(x + 8, y + 8); ctx.lineTo(x + size - 8, y + size - 8);
    ctx.moveTo(x + size - 8, y + 8); ctx.lineTo(x + 8, y + size - 8);
    ctx.stroke();
    ctx.restore();

    if (glyph) {
      ctx.fillStyle = '#3c2a21';
      ctx.font = `900 ${Math.round(size * 0.58)}px "Kaiti SC", "PingFang SC", "Microsoft YaHei", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, cx, cy + 3);
    }
  }

  function drawWoodBlock(cx, cy, size, label, isBlank) {
    const x = cx - size / 2;
    const y = cy - size / 2;
    ctx.fillStyle = isBlank ? 'rgba(254, 226, 226, 0.85)' : '#fde68a';
    ctx.strokeStyle = isBlank ? '#b91c1c' : '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 16);
    ctx.fill();
    if (isBlank) ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = isBlank ? '#b91c1c' : '#3c2a21';
    ctx.font = `900 ${Math.round(size * 0.52)}px "PingFang SC", "Microsoft YaHei", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 2);
  }

  const woodBgImg = new Image();
  let woodBgReady = false;
  woodBgImg.onload = () => { woodBgReady = true; };
  woodBgImg.src = 'bg.webp';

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

    if (woodBgReady) {
      drawCoverImg(woodBgImg, w, h);
    } else {
      ctx.fillStyle = '#fdf6e7';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.2)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
    }
    if (document.documentElement.dataset.theme === 'dark') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(0, 0, w, h);
    }

    // Stamp collection shelf at bottom
    for (let i = 0; i < S.targetPuzzles; i++) {
      const sx = 120 + i * 80;
      const sy = h - 38;
      ctx.fillStyle = i < S.completed ? '#b91c1c' : 'rgba(146, 64, 14, 0.14)';
      ctx.beginPath();
      ctx.roundRect(sx - 18, sy - 18, 36, 36, 8);
      ctx.fill();
      ctx.fillStyle = i < S.completed ? '#fff' : '#8b5e3c';
      ctx.font = 'bold 16px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i < S.completed ? '印' : String(i + 1), sx, sy + 1);
    }

    if (q) {
      if (S.tier === 1 || S.tier === 2) {
        const rightGlyph = S.tier === 1 ? q.base : q.stem;
        const bob = Math.sin(ts / 420) * 4;
        drawWoodBlock(115, 134 + bob, 94, '？', true);
        // Plus sign
        ctx.fillStyle = '#b45309';
        ctx.font = '900 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', 195, 134);
        drawWoodBlock(275, 134, 94, rightGlyph, false);
        // Equals arrow
        ctx.fillStyle = '#b45309';
        ctx.fillText('=', 356, 134);
        drawMiGrid(454, 134, 118, stampFlash > 0.15 ? stampChar : '？', '#b91c1c');
      } else {
        // Movable-type tray preview
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(42, 56, w - 84, 166, 20);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.roundRect(54, 68, w - 108, 142, 14);
        ctx.fill();

        const beforeChars = Array.from(q.before).slice(-3);
        const afterChars = Array.from(q.after).slice(0, 3);
        const cells = [...beforeChars, '？', ...afterChars];
        const cellW = Math.min(62, (w - 140) / cells.length - 6);
        const startX = w / 2 - ((cells.length - 1) * (cellW + 8)) / 2;
        cells.forEach((ch, idx) => {
          const isBlank = ch === '？';
          drawWoodBlock(startX + idx * (cellW + 8), 139, cellW, isBlank && stampFlash > 0.15 ? stampChar : ch, isBlank);
        });
      }
    }

    // Vermilion seal stamp celebratory overlay
    if (stampFlash > 0) {
      stampFlash = Math.max(0, stampFlash - dt * 0.85);
      ctx.save();
      ctx.globalAlpha = Math.min(1, stampFlash * 1.4);
      ctx.translate(w - 76, 62);
      ctx.rotate(-0.18);
      ctx.strokeStyle = '#b91c1c';
      ctx.fillStyle = 'rgba(185, 28, 28, 0.12)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-34, -34, 68, 68, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b91c1c';
      ctx.font = '900 32px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stampChar || '印', 0, 2);
      ctx.restore();
    }

    // Sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.22;
      p.life -= dt * 1.05;
      if (p.life <= 0) sparks.splice(i, 1);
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
      window.HanziSound.clack();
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
    const nowMuted = window.HanziSound.toggle();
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
