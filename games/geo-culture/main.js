// 神州人文大冒险主交互控制器 + 水彩风中国山河互动地图 + Flutter 离线桥接
(() => {
  const kernel = window.GAKernel(window.GAME_RULES);
  window.__GA__ = kernel.api;

  const CAT = window.GEO_CATALOG;
  const params = new URLSearchParams(window.location.search);
  if (params.get('embedded') === '1') document.documentElement.dataset.embedded = '1';
  if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  let lang = params.get('lang') === 'en' ? 'en' : 'zh-CN';
  let uiState = 'ready';
  let selectedStartTier = Math.max(1, Math.min(3, Number(params.get('tier') || 1)));
  let reportedEnd = false;
  let lastTs = 0;
  const sparks = [];

  const $ = (id) => document.getElementById(id);
  const canvas = $('mapCanvas');
  const ctx = canvas.getContext('2d');
  const T = (zh, en) => (lang === 'en' ? en : zh);

  function spawnSparks(nx, ny, count = 26) {
    const colors = ['#D97706', '#C85A32', '#2D6A4F', '#2B6CB0', '#F4A261'];
    for (let i = 0; i < count; i++) {
      sparks.push({
        x: nx * canvas.width,
        y: ny * canvas.height,
        vx: (Math.random() - 0.5) * 5.2,
        vy: -2.2 - Math.random() * 4.4,
        size: 4 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 1.0,
      });
    }
  }

  function stepAction(id) {
    if (uiState !== 'playing') return;
    const prevS = kernel.api.state();
    const ok = kernel.api.step(id);
    if (!ok) return;
    const S = kernel.S;
    if (S.lastEvent === 'case-solved' || S.lastEvent === 'city-built') {
      window.IrisStopSpeak?.();
      window.GeoSound.success();
      spawnSparks(0.55, 0.52, 34);
    } else if (S.lastEvent === 'trade-sell') {
      window.GeoSound.coin();
      const city = CAT.cityById(S.caravan.cityId);
      spawnSparks(city.mx, city.my, 18);
    } else if (!S.ok || S.lastFeedbackKind === 'bad') {
      window.GeoSound.error();
    } else {
      window.GeoSound.click();
    }
    if (prevS.tier === 3 && S.caravan.cityId !== prevS.caravan.cityId && S.ok) {
      window.IrisStopSpeak?.();
      const dest = CAT.cityById(S.caravan.cityId);
      spawnSparks(dest.mx, dest.my, 16);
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
        window.GeoSound.win();
        spawnSparks(0.5, 0.45, 56);
      }
      if (!reportedEnd) {
        reportedEnd = true;
        const v = window.GAME_RULES.env.verify(kernel.S);
        try {
          window.IrisGameBridge?.reportResult(JSON.stringify({
            gameId: 'geo-culture',
            tier: kernel.S.tier,
            won: st === 'won',
            score: v.score,
            stars: v.metrics.stars,
          }));
        } catch (_) {}
      }
    }
  }

  function startRun(tier) {
    window.IrisStopSpeak?.();
    selectedStartTier = tier || selectedStartTier;
    reportedEnd = false;
    kernel.api.reset(Math.floor(Date.now() % 99991) + 1);
    if (selectedStartTier !== 1) kernel.api.step(`tier-${selectedStartTier}`);
    uiState = 'playing';
    document.documentElement.dataset.gaState = 'playing';
    window.GeoSound.click();
    renderAll();
  }

  function setPaused(flag) {
    if (uiState !== 'playing' && uiState !== 'paused') return;
    if (flag) window.IrisStopSpeak?.();
    uiState = flag ? 'paused' : 'playing';
    document.documentElement.dataset.gaState = uiState;
    renderModals();
  }

  let hostMutedBeforePause = false;
  window.IrisHostPause = () => {
    window.IrisStopSpeak?.();
    hostMutedBeforePause = window.GeoSound.muted;
    window.GeoSound.setMuted(true);
    if (uiState === 'playing') setPaused(true);
  };
  window.IrisHostResume = () => {
    window.GeoSound.setMuted(hostMutedBeforePause);
    renderAll();
  };

  function renderModals() {
    $('readyModal').hidden = uiState !== 'ready';
    $('pauseModal').hidden = uiState !== 'paused';
    $('endModal').hidden = uiState !== 'ended';
    if (uiState === 'ended') {
      const S = kernel.S;
      const st = kernel.api.status();
      const v = window.GAME_RULES.env.verify(S);
      $('endStars').textContent = st === 'won' ? '⭐'.repeat(Math.max(1, v.metrics.stars)) : '🧭';
      $('endTitle').textContent = st === 'won'
        ? T(`Lv.${S.tier} 神州探险圆满通关！`, `Lv.${S.tier} Expedition Cleared!`)
        : T('本轮探险未达标，再试一次吧！', 'Expedition fell short—try again!');
      $('endCause').textContent = st === 'won'
        ? T('你用真正的地理与人文规律化解了所有挑战！', 'You mastered real geography & cultural rules!')
        : T('留意气候线索与丝路补水行情，下次一定满星通关！', 'Watch the climate clues and desert water supply next run!');
      $('endTally').innerHTML = S.tier === 3
        ? `
          <div class="tally-box"><span>${T('商队银两', 'Gold')}</span>¥${S.caravan.gold}</div>
          <div class="tally-box"><span>${T('目标银两', 'Target')}</span>¥${S.caravan.targetGold}</div>
          <div class="tally-box"><span>${T('到访名城', 'Cities')}</span>${S.caravan.visited.length}/5</div>
        `
        : `
          <div class="tally-box"><span>${T('当前进度', 'Progress')}</span>${S.tier === 1 ? `${S.solvedCases}/${S.targetCases}` : `${S.builtRegions}/${S.targetRegions}`}</div>
          <div class="tally-box"><span>${T('探险积分', 'Score')}</span>${S.score}</div>
          <div class="tally-box"><span>${T('失误次数', 'Mistakes')}</span>${S.mistakes}</div>
        `;
      const nextBtn = $('btnNextTier');
      nextBtn.hidden = !(st === 'won' && S.tier < 3);
      nextBtn.textContent = T(`挑战 Lv.${S.tier + 1}`, `Play Lv.${S.tier + 1}`);
      $('btnRestart').textContent = T('再来一局', 'Play Again');
    }
  }

  function speakCurrentGeo() {
    if (window.GeoSound.muted) return;
    const S = kernel.S;
    let txt = '';
    if (S.tier === 1) {
      const cur = CAT.HERITAGE_CASES[S.caseIndex % CAT.HERITAGE_CASES.length];
      const activeClue = cur.cluesZh[Math.min(S.revealedClues, cur.cluesZh.length) - 1] || '';
      txt = `待寻宝物：${cur.artifactZh}。${activeClue}`;
    } else if (S.tier === 2) {
      const reg = CAT.PLANNER_REGIONS[S.regionIndex % CAT.PLANNER_REGIONS.length];
      txt = `规划区域：${reg.zh}。气候地貌：${reg.climateZh}`;
    } else {
      const city = CAT.cityById(S.caravan.cityId);
      txt = `当前驻地：${city.zh}。${city.terrainZh}。${city.tipZh}`;
    }
    if (txt) window.IrisSpeak?.(txt, 'zh-CN', 0.86);
  }

  function renderHudAndBanner() {
    const S = kernel.S;
    if (S.tier === 1) {
      $('hudStats').innerHTML = `
        <span class="stat-chip">🔍 ${S.solvedCases}/${S.targetCases}</span>
        <span class="stat-chip">🏅 ${S.score}</span>
        <span class="stat-chip">❤️ ${S.maxMistakes - S.mistakes}</span>
      `;
      const cur = CAT.HERITAGE_CASES[S.caseIndex % CAT.HERITAGE_CASES.length];
      $('missionBanner').innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div style="min-width:0">
            <div class="banner-title">${cur.emoji} ${T(`待寻宝物：${cur.artifactZh}`, `Artifact: ${cur.artifactEn}`)}</div>
            <div class="banner-sub">${T('根据地理气候与人文线索，在神州地图上找出它的真正故乡！', 'Use climate & heritage clues to find its hometown on the map!')}</div>
          </div>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读线索">🔊 朗读</button>
        </div>
      `;
      $('mapHint').textContent = T('👆 可直接点击地图上的城市指认故乡', '👆 Tap a city pin on the map to guess');
    } else if (S.tier === 2) {
      $('hudStats').innerHTML = `
        <span class="stat-chip">🏛️ ${S.builtRegions}/${S.targetRegions}</span>
        <span class="stat-chip">🏅 ${S.score}</span>
        <span class="stat-chip">❤️ ${S.maxMistakes - S.mistakes}</span>
      `;
      const reg = CAT.PLANNER_REGIONS[S.regionIndex % CAT.PLANNER_REGIONS.length];
      $('missionBanner').innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div style="min-width:0">
            <div class="banner-title">${reg.emoji} ${T(`规划区域：${reg.zh}`, `Region: ${reg.en}`)}</div>
            <div class="banner-sub">${T(`气候地貌：${reg.climateZh}`, `Climate: ${reg.climateEn}`)}</div>
          </div>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读任务">🔊 朗读</button>
        </div>
      `;
      $('mapHint').textContent = T('🗺️ 地图已标出当前规划地貌坐标', '🗺️ Active planning region highlighted');
    } else {
      const c = S.caravan;
      const city = CAT.cityById(c.cityId);
      const cargo = CAT.totalCargo(c.inv);
      $('hudStats').innerHTML = `
        <span class="stat-chip">💰 ¥${c.gold}/¥${c.targetGold}</span>
        <span class="stat-chip">💧 ${c.water}/${c.maxWater}</span>
        <span class="stat-chip">📦 ${cargo}/${c.maxCargo}</span>
        <span class="stat-chip">⏳ ${c.daysLeft}${T('天', 'd')}</span>
      `;
      $('missionBanner').innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div style="min-width:0">
            <div class="banner-title">${city.emoji} ${T(`当前驻地：${city.zh}`, `Current: ${city.en}`)}</div>
            <div class="banner-sub">${T(`${city.terrainZh} · ${city.tipZh}`, `${city.terrainEn} · ${city.tipEn}`)}</div>
          </div>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读行情">🔊 朗读</button>
        </div>
      `;
      $('mapHint').textContent = T('🐪 可点击地图相连名城直接出发', '🐪 Tap a connected Silk Road city to travel');
    }
    $('btnSpeakQ')?.addEventListener('click', () => speakCurrentGeo());
  }

  function renderPanel() {
    const S = kernel.S;
    const panel = $('actionPanel');

    if (S.tier === 1) {
      const cur = CAT.HERITAGE_CASES[S.caseIndex % CAT.HERITAGE_CASES.length];
      const clues = lang === 'en' ? cur.cluesEn : cur.cluesZh;
      panel.innerHTML = `
        <div class="sec-block">
          <div class="sec-title">
            <span>📜 ${T('地理人文线索（越少翻开得分越高）', 'Geography & Heritage Clues')}</span>
            <span>${S.revealedClues}/3</span>
          </div>
          ${clues.map((text, idx) => idx < S.revealedClues
            ? `<div class="clue-card">${text}</div>`
            : `<button type="button" class="clue-card locked" style="width:100%" data-act="clue-${idx}">🔓 ${T(`点击翻开第 ${idx + 1} 条线索`, `Reveal Clue #${idx + 1}`)}</button>`
          ).join('')}
        </div>
        <div class="sec-block">
          <div class="sec-title"><span>📍 ${T('指认非遗故乡', 'Identify Hometown')}</span></div>
          <div class="btn-grid">
            ${CAT.CITIES.map((c) => `
              <button type="button" class="item-btn" data-act="guess-${c.id}">
                <span>${c.emoji} ${T(c.shortZh, c.en)}</span>
                <small>${T(c.regionZh, c.en)}</small>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (S.tier === 2) {
      panel.innerHTML = `
        <div class="sec-block">
          <div class="sec-title"><span>1️⃣ ${T('选择特色民居', '1. Vernacular Housing')}</span></div>
          <div class="btn-grid">
            ${CAT.PLAN_HOUSES.map((h) => `
              <button type="button" class="item-btn ${S.pickHouse === h.id ? 'selected' : ''}" data-act="house-${h.id}">
                <span>${h.emoji} ${T(h.zh, h.en)}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="sec-block">
          <div class="sec-title"><span>2️⃣ ${T('选择水利与防灾设施', '2. Water & Disaster Infra')}</span></div>
          <div class="btn-grid">
            ${CAT.PLAN_INFRA.map((f) => `
              <button type="button" class="item-btn ${S.pickInfra === f.id ? 'selected' : ''}" data-act="infra-${f.id}">
                <span>${f.emoji} ${T(f.zh, f.en)}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="sec-block">
          <div class="sec-title"><span>3️⃣ ${T('选择特色人文产业', '3. Local Industry')}</span></div>
          <div class="btn-grid">
            ${CAT.PLAN_ECO.map((e) => `
              <button type="button" class="item-btn ${S.pickEco === e.id ? 'selected' : ''}" data-act="eco-${e.id}">
                <span>${e.emoji} ${T(e.zh, e.en)}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="action-row">
          <button type="button" class="primary-btn" data-act="build-city">🏛️ ${T('动工验收古城规划', 'Build & Evaluate City')}</button>
        </div>
      `;
    } else {
      const c = S.caravan;
      const city = CAT.cityById(c.cityId);
      const used = CAT.totalCargo(c.inv);
      panel.innerHTML = `
        <div class="sec-block">
          <div class="sec-title">
            <span>🏪 ${T(`${city.zh}特产市集`, `${city.en} Market`)}</span>
            <button type="button" class="mini-btn buy" data-act="buy-water" ${c.water >= c.maxWater || c.gold < 10 ? 'disabled' : ''}>💧 +2${T('水', 'W')} (¥10)</button>
          </div>
          ${CAT.GOODS.map((g) => {
            const p = city.prices[g.id];
            const own = c.inv[g.id] || 0;
            const tag = p <= 26 ? T('产区低价', 'Cheap') : p >= 58 ? T('紧俏高价', 'High!') : '';
            return `
              <div class="trade-row">
                <div>
                  <strong>${g.emoji} ${T(g.zh, g.en)} · ¥${p}</strong>
                  <div style="font-size:11.5px;color:var(--muted)">${T(`持有 ${own} 箱`, `Held: ${own}`)} ${tag ? `· <b>${tag}</b>` : ''}</div>
                </div>
                <button type="button" class="mini-btn buy" data-act="buy-${g.id}" ${used >= c.maxCargo || c.gold < p ? 'disabled' : ''}>${T('买入', 'Buy')}</button>
                <button type="button" class="mini-btn sell" data-act="sell-${g.id}" ${own <= 0 ? 'disabled' : ''}>${T('卖出', 'Sell')}</button>
              </div>
            `;
          }).join('')}
        </div>
        <div class="sec-block">
          <div class="sec-title"><span>🐪 ${T('沿丝路前往下一座名城（耗 1 天）', 'Travel Along Silk Road (1 day)')}</span></div>
          <div class="btn-grid">
            ${city.neighbors.map((nid) => {
              const dest = CAT.cityById(nid);
              const wCost = Math.max(city.waterCost, dest.waterCost);
              return `
                <button type="button" class="item-btn" data-act="travel-${dest.id}">
                  <span>${dest.emoji} ${T(dest.zh, dest.en)}</span>
                  <small>${T(`耗水 ${wCost} 份`, `Water -${wCost}`)}</small>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    panel.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => stepAction(btn.dataset.act));
    });
  }

  function renderAll() {
    const S = kernel.S;
    $('gameTitle').textContent = T('神州人文大冒险', 'China Geo-Culture Adventure');
    $('readyTitle').textContent = T('神州人文大冒险', 'China Geo-Culture Adventure');
    $('readyGoal').textContent = T(
      '三种地理人文玩法逐级进阶：在玩中学懂中华非遗、一方水土民居气候与丝绸之路特产贸易！',
      'Three geography & culture modes: Heritage Detective, Climate City Planner, and Silk Road Caravan!'
    );
    $('btnStart').textContent = T('开启神州之旅', 'Start Expedition');
    $('btnSound').textContent = window.GeoSound.muted ? '🔇' : '🔊';

    document.querySelectorAll('.tier-pill').forEach((el) => {
      const t = Number(el.dataset.tier);
      el.classList.toggle('active', S.tier === t);
      el.textContent = t === 1
        ? T('Lv.1 非遗侦探', 'Lv.1 Detective')
        : t === 2 ? T('Lv.2 古城规划', 'Lv.2 Planner') : T('Lv.3 丝路商队', 'Lv.3 Caravan');
    });

    const fb = $('feedbackBar');
    fb.textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
    fb.className = `feedback-bar ${S.lastFeedbackKind || ''}`;

    renderHudAndBanner();
    renderPanel();
    renderModals();
  }

  // ==================== Real Open-Source China Relief Map Canvas Renderer ====================
  // 使用真实开源自然地球地形+34省界底图（china_map_real.webp），严禁手绘假线条轮廓
  const realMapImg = new Image();
  let realMapReady = false;
  realMapImg.onload = () => { realMapReady = true; };
  realMapImg.src = 'china_map_real.webp';

  function getMapRect() {
    const W = canvas.width;
    const H = canvas.height;
    const imgRatio = (realMapReady && realMapImg.naturalWidth > 0)
      ? (realMapImg.naturalWidth / realMapImg.naturalHeight)
      : (1408 / 1004);
    const canvasRatio = W / H;
    let mapW = W, mapH = H, mapX = 0, mapY = 0;
    if (canvasRatio > imgRatio) {
      mapH = H;
      mapW = H * imgRatio;
      mapX = (W - mapW) / 2;
    } else {
      mapW = W;
      mapH = W / imgRatio;
      mapY = (H - mapH) / 2;
    }
    return { mapX, mapY, mapW, mapH };
  }

  function mapToPx(mx, my) {
    const r = getMapRect();
    return { x: r.mapX + mx * r.mapW, y: r.mapY + my * r.mapH };
  }

  function drawChinaMapBase() {
    const W = canvas.width;
    const H = canvas.height;
    const seaGrad = ctx.createLinearGradient(0, 0, W, H);
    seaGrad.addColorStop(0, '#D9ECF7');
    seaGrad.addColorStop(1, '#BEDFF2');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, W, H);

    const r = getMapRect();
    if (realMapReady) {
      ctx.drawImage(realMapImg, r.mapX, r.mapY, r.mapW, r.mapH);
      // Soft antique warm-parchment glaze so game pins pop clearly while preserving real terrain & province borders
      ctx.fillStyle = 'rgba(255, 250, 240, 0.08)';
      ctx.fillRect(r.mapX, r.mapY, r.mapW, r.mapH);
    }
    if (document.documentElement.dataset.theme === 'dark') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle compass rose & attribution badge
    ctx.fillStyle = 'rgba(255, 253, 248, 0.86)';
    ctx.strokeStyle = 'rgba(110, 82, 58, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(W - 48, 10, 38, 44, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4A342E';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', W - 29, 24);
    ctx.font = '15px sans-serif';
    ctx.fillText('🧭', W - 29, 44);
  }

  function drawPin(x, y, label, emoji, highlight, pulse) {
    if (highlight) {
      ctx.strokeStyle = 'rgba(200, 90, 50, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 20 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = highlight ? '#C85A32' : '#FFFDF8';
    ctx.strokeStyle = highlight ? '#FFFDF8' : '#5C3D2E';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, x, y + 1);

    // Legible crisp pill badge under pin so text is razor-clear over real relief terrain
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 11.5px sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = highlight ? 'rgba(200, 90, 50, 0.92)' : 'rgba(255, 253, 248, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x - tw / 2 - 6, y + 18, tw + 12, 17, 7);
    ctx.fill();
    ctx.fillStyle = highlight ? '#FFFFFF' : '#2E1F18';
    ctx.fillText(label, x, y + 30);
  }

  function drawFrame(ts) {
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const pulse = (Math.sin(ts / 340) + 1) * 0.5;
    const S = kernel.S;

    drawChinaMapBase();

    if (S.tier === 1) {
      CAT.CITIES.forEach((c) => {
        const pt = mapToPx(c.mx, c.my);
        drawPin(pt.x, pt.y, T(c.shortZh, c.en), c.emoji, false, pulse);
      });
    } else if (S.tier === 2) {
      const activeIdx = S.regionIndex % CAT.PLANNER_REGIONS.length;
      CAT.PLANNER_REGIONS.forEach((r, idx) => {
        const active = idx === activeIdx;
        const pt = mapToPx(r.mx, r.my);
        drawPin(pt.x, pt.y, T(r.zh.slice(0, 4), r.en.split(' ')[0]), r.emoji, active, pulse);
      });
      const h = S.pickHouse !== null ? CAT.PLAN_HOUSES[S.pickHouse].emoji : '⬜';
      const f = S.pickInfra !== null ? CAT.PLAN_INFRA[S.pickInfra].emoji : '⬜';
      const e = S.pickEco !== null ? CAT.PLAN_ECO[S.pickEco].emoji : '⬜';
      ctx.fillStyle = 'rgba(255,253,248,0.94)';
      ctx.strokeStyle = 'rgba(110,82,58,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(12, 12, 178, 36, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3E2F28';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${T('蓝图', 'Plan')}: ${h} ${f} ${e}`, 22, 35);
    } else {
      const drawn = new Set();
      CAT.SILK_CITIES.forEach((a) => {
        a.neighbors.forEach((nid) => {
          const key = [a.id, nid].sort().join('-');
          if (drawn.has(key)) return;
          drawn.add(key);
          const b = CAT.cityById(nid);
          const pa = mapToPx(a.mx, a.my);
          const pb = mapToPx(b.mx, b.my);
          const isDesert = a.waterCost > 1 || b.waterCost > 1;
          ctx.strokeStyle = isDesert ? '#D97706' : '#1E6F50';
          ctx.lineWidth = isDesert ? 3.5 : 2.8;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
          ctx.setLineDash([]);
        });
      });
      CAT.SILK_CITIES.forEach((c) => {
        const isHere = c.id === S.caravan.cityId;
        const pt = mapToPx(c.mx, c.my);
        drawPin(pt.x, pt.y, T(c.zh.split('（')[0], c.en.split(' ')[0]), isHere ? '🐪' : c.emoji, isHere, pulse);
      });
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.life -= dt * 1.1;
      if (p.life <= 0) sparks.splice(i, 1);
      else {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    requestAnimationFrame(drawFrame);
  }

  // Click directly on calibrated real-map city pins!
  canvas.addEventListener('click', (ev) => {
    if (uiState !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    const S = kernel.S;
    const hitRadius = Math.max(36, 28 * (canvas.width / Math.max(1, rect.width)));
    if (S.tier === 1) {
      let best = null;
      let bestD = hitRadius;
      CAT.CITIES.forEach((c) => {
        const pt = mapToPx(c.mx, c.my);
        const d = Math.hypot(pt.x - cx, pt.y - cy);
        if (d < bestD) { bestD = d; best = c; }
      });
      if (best) stepAction(`guess-${best.id}`);
    } else if (S.tier === 3) {
      const cur = CAT.cityById(S.caravan.cityId);
      let best = null;
      let bestD = hitRadius;
      cur.neighbors.forEach((nid) => {
        const c = CAT.cityById(nid);
        const pt = mapToPx(c.mx, c.my);
        const d = Math.hypot(pt.x - cx, pt.y - cy);
        if (d < bestD) { bestD = d; best = c; }
      });
      if (best) stepAction(`travel-${best.id}`);
    }
  });

  // Wire controls
  document.querySelectorAll('#readyTierCards .tier-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedStartTier = Number(card.dataset.pickTier);
      document.querySelectorAll('#readyTierCards .tier-card').forEach((c) => c.classList.toggle('active', c === card));
      window.GeoSound.click();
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
    const nowMuted = window.GeoSound.toggle();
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
