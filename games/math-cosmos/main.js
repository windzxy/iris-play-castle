// 乘法与数感太空站主控制器 + 十格阵/九九星球矩阵/火箭轨道 Canvas + Flutter 离线桥接
(() => {
  const kernel = window.GAKernel(window.GAME_RULES);
  window.__GA__ = kernel.api;

  const params = new URLSearchParams(window.location.search);
  if (params.get('embedded') === '1') document.documentElement.dataset.embedded = '1';
  if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  let lang = params.get('lang') === 'en' ? 'en' : 'zh-CN';
  let uiState = 'ready';
  let selectedStartTier = Math.max(1, Math.min(3, Number(params.get('tier') || 1)));
  let selectedGrade = Math.max(1, Math.min(4, Number(params.get('grade') || 1)));
  let reportedEnd = false;
  let hostMutedBeforePause = false;

  let lastTs = 0;
  let warpFlash = 0;
  const sparks = [];
  const starsBg = Array.from({ length: 42 }, (_, i) => ({ x: (i * 73) % 560, y: (i * 47) % 310, r: 1 + (i % 3) * 0.6, p: i }));

  const $ = (id) => document.getElementById(id);
  const canvas = $('spaceCanvas');
  const ctx = canvas.getContext('2d');
  const T = (zh, en) => (lang === 'en' ? en : zh);

  function spawnSparks(n = 28) {
    const colors = ['#14b8a6', '#f59e0b', '#38bdf8', '#a855f7', '#fb7185'];
    for (let i = 0; i < n; i++) {
      sparks.push({ x: canvas.width * 0.5, y: canvas.height * 0.5, vx: (Math.random() - 0.5) * 7, vy: -2.5 - Math.random() * 5, size: 5 + Math.random() * 5, color: colors[i % colors.length], life: 1 });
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
      warpFlash = 1.0;
      window.CosmosSound.boost();
      setTimeout(() => window.CosmosSound.success(), 120);
      spawnSparks(32);
    } else if (S.lastFeedbackKind === 'bad') {
      window.CosmosSound.error();
    } else {
      window.CosmosSound.pop();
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
      if (st === 'won') { window.CosmosSound.win(); spawnSparks(60); }
      if (!reportedEnd) {
        reportedEnd = true;
        const v = window.GAME_RULES.env.verify(kernel.S);
        try {
          window.IrisGameBridge?.reportResult(JSON.stringify({
            gameId: 'math-cosmos', tier: kernel.S.tier, won: st === 'won',
            score: v.score, stars: v.metrics.stars, completed: v.metrics.completed,
          }));
        } catch (_) {}
      }
    }
  }

  function startRun(tier, grade) {
    window.IrisStopSpeak?.();
    if (grade != null) selectedGrade = grade;
    if (tier != null) {
      selectedStartTier = tier;
      if (grade == null && selectedGrade >= 3) selectedGrade = tier === 1 ? 1 : 2;
    }
    reportedEnd = false;
    kernel.api.reset(Math.floor(Date.now() % 99991) + 1);
    if (selectedGrade >= 3) {
      kernel.api.step(`grade-${selectedGrade}`);
    } else if (selectedStartTier !== 1) {
      kernel.api.step(`tier-${selectedStartTier}`);
    }
    warpFlash = 0.6;
    uiState = 'playing';
    document.documentElement.dataset.gaState = 'playing';
    window.CosmosSound.boost();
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
    hostMutedBeforePause = window.CosmosSound.muted;
    window.CosmosSound.setMuted(true);
    if (uiState === 'playing') setPaused(true);
  };
  window.IrisHostResume = () => { window.CosmosSound.setMuted(hostMutedBeforePause); renderAll(); };

  function renderModals() {
    $('readyModal').hidden = uiState !== 'ready';
    $('pauseModal').hidden = uiState !== 'paused';
    $('endModal').hidden = uiState !== 'ended';
    if (uiState === 'ended') {
      const S = kernel.S;
      const v = window.GAME_RULES.env.verify(S);
      const won = v.outcome === 'won';
      $('endStars').textContent = won ? '⭐'.repeat(Math.max(1, v.metrics.stars)) : '🚀';
      $('endTitle').textContent = won ? T('星际数学任务圆满达成！', 'Cosmos Mission Complete!') : T('飞船能量耗尽啦', 'Out of Fuel');
      $('endCause').textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
      $('endTally').innerHTML = `
        <span class="stat-chip">🪐 ${S.completed}/${S.targetMissions}</span>
        <span class="stat-chip">⭐ ${S.score}</span>
        <span class="stat-chip">🔥 ×${S.maxCombo}</span>
      `;
      $('btnNextTier').hidden = !(won && (S.tier < 3 || S.grade < 4));
      $('btnNextTier').textContent = S.grade === 3 ? T('挑战 7–9年级初中', 'Try Grades 7–9') : S.tier === 3 && S.grade < 3 ? T('挑战 5–6年级高阶', 'Try Grades 5–6') : T(`挑战 Lv.${S.tier + 1}`, `Try Lv.${S.tier + 1}`);
    }
  }

  function speakCurrentMath() {
    if (window.CosmosSound.muted) return;
    const S = kernel.S;
    const q = S.question;
    if (!q) return;
    let txt = '';
    if (q.isWordMode) {
      txt = q.zh || '';
    } else if (S.tier === 1) {
      txt = `${q.a}${q.op === '-' ? '减' : '加'}${q.b}等于几？`;
    } else {
      txt = q.missing === 'b'
        ? `${q.a}乘以几等于${q.product}？`
        : `${q.a}乘以${q.b}等于几？`;
    }
    if (txt) window.IrisSpeak?.(txt, 'zh-CN', 0.86);
  }

  function renderMissionCard() {
    const S = kernel.S;
    const q = S.question;
    const box = $('missionCard');
    if (!q) return;
    if (q.isWordMode) {
      const gradeTag = S.grade === 4 ? '7–9年级初中' : S.grade === 3 ? '5–6年级高阶' : `任务 ${S.completed + 1}/6`;
      box.innerHTML = `
        <div>
          <div class="eq-box" style="font-size:19px">${q.emoji} ${T(q.tagZh, q.tagEn)}</div>
          <div class="mission-sub">${T('审清条件、巧算推理，选出精确答案！', 'Think step-by-step and pick the exact answer!')}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
          <span class="pill-tag">${T(gradeTag, `Stage ${S.completed + 1}/6`)}</span>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读题目">🔊 读题</button>
        </div>
      `;
    } else if (S.tier === 1) {
      box.innerHTML = `
        <div>
          <div class="eq-box">${q.a} ${q.op === '-' ? '−' : '+'} ${q.b} = ?</div>
          <div class="mission-sub">${T('观察下方十格燃料舱，用凑十法 / 破十法秒算！', 'Use the Make-Ten fuel frames below!')}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
          <span class="pill-tag">${T(q.op === '+' ? '凑十加法' : '破十减法', q.op === '+' ? 'Make-Ten' : 'Take-Ten')}</span>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读题目">🔊 读题</button>
        </div>
      `;
    } else {
      const eq = q.missing === 'b' ? `${q.a} × ( ? ) = ${q.product}` : `${q.a} × ${q.b} = ?`;
      box.innerHTML = `
        <div>
          <div class="eq-box">${eq}</div>
          <div class="mission-sub">${T(`${q.a} 行 × ${q.missing === 'b' ? '?' : q.b} 列彩色星球方阵`, `${q.a} rows × ${q.missing === 'b' ? '?' : q.b} cols planet array`)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
          <span class="pill-tag">${T(q.missing === 'b' ? '逆向乘数' : '乘法口诀', q.missing === 'b' ? 'Find Factor' : 'Times Table')}</span>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读题目">🔊 读题</button>
        </div>
      `;
    }
    $('btnSpeakQ')?.addEventListener('click', () => speakCurrentMath());
  }

  function renderWorkbench() {
    const S = kernel.S;
    const q = S.question;
    const wb = $('workbench');
    if (!q) return;
    if (q.isWordMode) {
      wb.innerHTML = `
        <div class="section-title"><span>🛰️ ${T('太空站计算任务单', 'Space Station Mission')}</span></div>
        <div class="word-card">${T(q.zh, q.en)}</div>
        <div class="num-grid three">
          ${q.options.map((v, idx) => `<button type="button" class="num-btn" style="min-height:62px;font-size:22px" data-act="pick-opt-${idx}">${v}</button>`).join('')}
        </div>
      `;
    } else {
      wb.innerHTML = `
        <div class="section-title"><span>⚡ ${T('选择精确能量数值点火', 'Select Exact Value to Boost')}</span></div>
        <div class="num-grid">
          ${q.options.map((v, idx) => `<button type="button" class="num-btn" data-act="pick-opt-${idx}">${v}</button>`).join('')}
        </div>
      `;
    }
    wb.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => stepAction(el.dataset.act)));
  }

  function renderAll() {
    const S = kernel.S;
    $('gameTitle').textContent = T('乘法与数感太空站', 'Math Cosmos Station');
    $('btnSound').textContent = window.CosmosSound.muted ? '🔇' : '🔊';
    $('statDone').textContent = `🪐 ${S.completed}/${S.targetMissions}`;
    $('statScore').textContent = `⭐ ${S.score}`;
    $('statFuel').textContent = `⚡ ${S.fuel}`;
    const c = $('statCombo');
    c.hidden = S.combo < 2;
    c.textContent = `🔥 ×${S.combo}`;
    document.querySelectorAll('.tier-pill[data-tier]').forEach((el) => el.classList.toggle('active', S.grade < 3 && S.tier === Number(el.dataset.tier)));
    const gs = $('gradeSelect');
    if (gs) gs.value = String(S.grade || 1);
    const fb = $('feedbackBar');
    fb.textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
    fb.className = `feedback-bar ${S.lastFeedbackKind || ''}`;
    renderMissionCard();
    renderWorkbench();
    renderModals();
  }

  function drawTenFrame(ox, oy, count, fillColor, crossCount = 0) {
    const cw = 42, ch = 42, gap = 6;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const col = i % 5, row = Math.floor(i / 5);
      const x = ox + col * (cw + gap), y = oy + row * (ch + gap);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
      ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 8); ctx.fill(); ctx.stroke();
      if (i < count) {
        ctx.fillStyle = fillColor;
        ctx.beginPath(); ctx.arc(x + cw / 2, y + ch / 2, 13, 0, Math.PI * 2); ctx.fill();
        if (i >= count - crossCount) {
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x + 10, y + 10); ctx.lineTo(x + cw - 10, y + ch - 10);
          ctx.moveTo(x + cw - 10, y + 10); ctx.lineTo(x + 10, y + ch - 10); ctx.stroke();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)'; ctx.lineWidth = 2;
        }
      }
    }
  }

  const spaceBgImg = new Image();
  let spaceBgReady = false;
  spaceBgImg.onload = () => { spaceBgReady = true; };
  spaceBgImg.src = 'bg.webp';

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

    if (spaceBgReady) {
      drawCoverImg(spaceBgImg, w, h);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fillRect(0, 0, w, h);
    } else {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#134e4a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    starsBg.forEach((st) => {
      const tw = 0.45 + 0.55 * Math.sin(ts / 600 + st.p);
      ctx.fillStyle = `rgba(255,255,255,${tw.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
    });

    if (q) {
      if (!q.isWordMode && S.tier === 1) {
        ctx.fillStyle = '#99f6e4';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        if (q.op === '+') {
          ctx.fillText(`燃料舱 A (${q.a})`, 148, 48);
          ctx.fillText(`燃料舱 B (${q.b})`, 412, 48);
          drawTenFrame(30, 62, Math.min(10, q.a), '#fbbf24');
          drawTenFrame(294, 62, Math.min(10, q.b), '#38bdf8');
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 16px sans-serif';
          ctx.fillText(`💡 把 B 舱的 ${10 - q.a} 颗放进 A 舱就能先凑满 10！`, w / 2, 204);
        } else {
          ctx.fillText(`第一组 10 颗（减去 ${q.b} 颗）`, 148, 48);
          ctx.fillText(`余下个位 (${q.a - 10} 颗)`, 412, 48);
          drawTenFrame(30, 62, 10, '#fbbf24', Math.min(10, q.b));
          drawTenFrame(294, 62, Math.max(0, q.a - 10), '#38bdf8');
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 16px sans-serif';
          ctx.fillText(`💡 破十法：先从左边 10 颗里划去 ${q.b} 颗，再合上右边！`, w / 2, 204);
        }
      } else if (!q.isWordMode && S.tier === 2) {
        // Draw visual a x b colorful planet array!
        const rows = q.a, cols = q.b;
        const maxW = w - 90, maxH = h - 96;
        const cell = Math.min(34, Math.floor(maxW / cols), Math.floor(maxH / rows));
        const ox = (w - cols * cell) / 2;
        const oy = 32 + (maxH - rows * cell) / 2;
        const rowColors = ['#38bdf8', '#fbbf24', '#34d399', '#f472b6', '#a78bfa', '#fb923c', '#2dd4bf', '#f87171', '#facc15'];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cx = ox + c * cell + cell / 2;
            const cy = oy + r * cell + cell / 2;
            ctx.fillStyle = rowColors[r % rowColors.length];
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(5, cell * 0.36), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${rows} 行，每行 ${q.missing === 'b' ? '?' : cols} 颗能量星球`, w / 2, h - 46);
      } else {
        // Rocket orbital path across 6 planets
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(54, 150);
        ctx.quadraticCurveTo(w / 2, 70, w - 54, 150);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < S.targetMissions; i++) {
          const u = i / (S.targetMissions - 1);
          const px = 54 + u * (w - 108);
          const py = 150 - Math.sin(u * Math.PI) * 40;
          ctx.fillStyle = i < S.completed ? '#34d399' : i === S.completed ? '#fbbf24' : '#475569';
          ctx.beginPath(); ctx.arc(px, py, 18, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(i + 1), px, py);
        }
        const ru = S.completed / Math.max(1, S.targetMissions - 1);
        const rx = 54 + Math.min(1, ru) * (w - 108);
        const ry = 150 - Math.sin(Math.min(1, ru) * Math.PI) * 40 - 30 + Math.sin(ts / 300) * 5;
        ctx.font = '34px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🚀', rx, ry);
      }
    }

    // Bottom mission progress pills
    for (let i = 0; i < S.targetMissions; i++) {
      const px = 110 + i * 68;
      ctx.fillStyle = i < S.completed ? '#14b8a6' : i === S.completed ? '#fbbf24' : 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.roundRect(px - 22, h - 22, 44, 10, 5); ctx.fill();
    }

    if (warpFlash > 0) {
      warpFlash = Math.max(0, warpFlash - dt * 2.2);
      ctx.fillStyle = `rgba(56, 189, 248, ${(warpFlash * 0.25).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.life -= dt * 1.1;
      if (p.life <= 0) sparks.splice(i, 1);
      else { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size * 0.6); ctx.globalAlpha = 1; }
    }
    requestAnimationFrame(drawFrame);
  }

  function syncMathReadyCards() {
    const lv3Card = document.querySelector('#readyTierCards .tier-card[data-pick-tier="3"]');
    if (!lv3Card) return;
    const badge = lv3Card.querySelector('.tier-badge');
    const title = lv3Card.querySelector('strong');
    const desc = lv3Card.querySelector('small');
    if (selectedGrade === 4) {
      if (badge) badge.textContent = '⭐⭐⭐ 7–9年级初中 · 18 题';
      if (title) title.textContent = '初中代数、方程与勾股函数挑战';
      if (desc) desc.textContent = '涵盖有理数、一元一次方程、勾股定理、平方根与一次函数综合推理';
    } else if (selectedGrade === 3) {
      if (badge) badge.textContent = '⭐⭐⭐ 5–6年级高阶 · 20 题';
      if (title) title.textContent = '小数分数、百分数与简易方程';
      if (desc) desc.textContent = '覆盖小数乘除、分数通分、圆周长面积、百分数与简易方程求解';
    } else {
      if (badge) badge.textContent = '⭐⭐⭐ Lv.3 精进 · 32 题';
      if (title) title.textContent = '太空补给巧算与两步应用题';
      if (desc) desc.textContent = '凑整巧算、平均分除法、几何周长、时间推算与倍数推理综合大挑战';
    }
  }

  function syncReadySelectionUi() {
    document.querySelectorAll('#readyTierCards [data-pick-tier]').forEach((c) => {
      c.classList.toggle('active', Number(c.dataset.pickTier) === selectedStartTier);
    });
    document.querySelectorAll('#readyGradeBar [data-pick-grade]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.pickGrade) === selectedGrade);
    });
    const gs = $('gradeSelect');
    if (gs) gs.value = String(selectedGrade);
  }

  document.querySelectorAll('#readyGradeBar [data-pick-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedGrade = Number(btn.dataset.pickGrade);
      selectedStartTier = selectedGrade === 1 ? 1 : selectedGrade === 2 ? 2 : 3;
      syncReadySelectionUi();
      syncMathReadyCards();
      window.CosmosSound.pop();
    });
  });
  document.querySelectorAll('#readyTierCards .tier-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedStartTier = Number(card.dataset.pickTier);
      if (selectedStartTier === 3) {
        selectedGrade = selectedGrade >= 3 ? selectedGrade : 2;
      } else {
        selectedGrade = selectedStartTier === 1 ? 1 : 2;
      }
      syncReadySelectionUi();
      syncMathReadyCards();
      window.CosmosSound.pop();
    });
  });
  document.querySelectorAll('.tier-pill[data-tier]').forEach((pill) => {
    pill.addEventListener('click', () => {
      const t = Number(pill.dataset.tier);
      const g = t === 3 && selectedGrade >= 3 ? selectedGrade : (t === 1 ? 1 : 2);
      if (uiState === 'ready') {
        selectedStartTier = t;
        selectedGrade = g;
        syncReadySelectionUi();
        syncMathReadyCards();
      } else startRun(t, t === 1 ? 1 : 2);
    });
  });
  $('gradeSelect')?.addEventListener('change', (e) => {
    const g = Number(e.target.value);
    const t = g === 1 ? 1 : g === 2 ? 2 : 3;
    if (uiState === 'ready') {
      selectedGrade = g;
      selectedStartTier = t;
      syncReadySelectionUi();
      syncMathReadyCards();
    } else startRun(t, g);
  });
  $('btnStart').addEventListener('click', () => startRun(selectedStartTier, selectedGrade));
  $('btnPause').addEventListener('click', () => setPaused(uiState !== 'paused'));
  $('btnResume').addEventListener('click', () => setPaused(false));
  $('btnResetPause').addEventListener('click', () => startRun(kernel.S.tier, kernel.S.grade));
  $('btnRestart').addEventListener('click', () => startRun(kernel.S.tier, kernel.S.grade));
  $('btnNextTier').addEventListener('click', () => {
    const S = kernel.S;
    if (S.tier < 3) {
      const nextTier = S.tier + 1;
      startRun(nextTier, nextTier === 1 ? 1 : 2);
    } else if (S.grade < 4) {
      startRun(3, Math.max(3, S.grade + 1));
    }
  });
  $('btnSound').addEventListener('click', () => {
    const nowMuted = window.CosmosSound.toggle();
    if (nowMuted) window.IrisStopSpeak?.();
    renderAll();
  });
  $('btnLang').addEventListener('click', () => { lang = lang === 'zh-CN' ? 'en' : 'zh-CN'; document.documentElement.lang = lang; renderAll(); });

  kernel.api.reset(1);
  if (selectedGrade >= 3) {
    selectedStartTier = 3;
    kernel.api.step(`grade-${selectedGrade}`);
  } else {
    if (selectedGrade !== 1) kernel.api.step(`grade-${selectedGrade}`);
    if (selectedStartTier !== kernel.S.tier) kernel.api.step(`tier-${selectedStartTier}`);
  }
  syncReadySelectionUi();
  syncMathReadyCards();
  document.documentElement.dataset.gaState = 'ready';
  renderAll();
  requestAnimationFrame(drawFrame);
})();
