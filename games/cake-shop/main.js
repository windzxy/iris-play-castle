// 甜甜魔法蛋糕屋主交互控制器 + 水彩风 Canvas 动态蛋糕/烤箱渲染 + Flutter 离线桥接
(() => {
  const kernel = window.GAKernel(window.GAME_RULES);
  window.__GA__ = kernel.api;

  const CAT = window.CAKE_CATALOG;
  const params = new URLSearchParams(window.location.search);
  if (params.get('embedded') === '1') document.documentElement.dataset.embedded = '1';
  if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  let lang = params.get('lang') === 'en' ? 'en' : 'zh-CN';
  let uiState = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
  let selectedStartTier = Math.max(1, Math.min(3, Number(params.get('tier') || 1)));
  let reportedEnd = false;

  // Live Lv.3 oven oscillator
  let liveOvenHeat = 15;
  let liveOvenDir = 1;
  let lastFrameTs = 0;
  const particles = [];

  const $ = (id) => document.getElementById(id);
  const canvas = $('cakeCanvas');
  const ctx = canvas.getContext('2d');

  const T = (zh, en) => (lang === 'en' ? en : zh);

  function spawnConfetti(count = 28) {
    const colors = ['#E76F51', '#F4A261', '#2A9D8F', '#E9C46A', '#F9A8B8', '#8ECAE6'];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: canvas.width * (0.25 + Math.random() * 0.5),
        y: canvas.height * 0.45,
        vx: (Math.random() - 0.5) * 6,
        vy: -3 - Math.random() * 5,
        size: 5 + Math.random() * 6,
        color: colors[i % colors.length],
        life: 1.0,
      });
    }
  }

  function stepAction(id) {
    if (uiState !== 'playing') return;
    const prevCompleted = kernel.S.completed;
    const prevStage = kernel.S.masterStage;
    const ok = kernel.api.step(id);
    if (!ok) return;
    const S = kernel.S;
    if (S.completed > prevCompleted || S.masterStage !== prevStage) {
      window.IrisStopSpeak?.();
    }
    if (S.lastEvent === 'serve-perfect' || S.completed > prevCompleted) {
      window.CakeSound.success();
      spawnConfetti(32);
    } else if (!S.ok || S.lastFeedbackKind === 'bad') {
      window.CakeSound.error();
    } else if (id.startsWith('pull-oven') || id === 'start-bake') {
      window.CakeSound.ding();
    } else {
      window.CakeSound.pop();
    }
    if (S.tier === 3 && S.masterStage === 'bake' && id === 'start-bake') {
      liveOvenHeat = 15;
      liveOvenDir = 1;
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
        window.CakeSound.win();
        spawnConfetti(60);
      }
      if (!reportedEnd) {
        reportedEnd = true;
        const v = window.GAME_RULES.env.verify(kernel.S);
        try {
          window.IrisGameBridge?.reportResult(JSON.stringify({
            gameId: 'cake-shop',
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
    if (selectedStartTier !== 1) {
      kernel.api.step(`tier-${selectedStartTier}`);
    }
    liveOvenHeat = 15;
    liveOvenDir = 1;
    uiState = 'playing';
    document.documentElement.dataset.gaState = 'playing';
    window.CakeSound.pop();
    renderAll();
  }

  function setPaused(flag) {
    if (uiState !== 'playing' && uiState !== 'paused') return;
    if (flag) window.IrisStopSpeak?.();
    uiState = flag ? 'paused' : 'playing';
    document.documentElement.dataset.gaState = uiState;
    renderModals();
  }

  // Expose host pause/resume for Android ScreenTimeGuard
  let hostMutedBeforePause = false;
  window.IrisHostPause = () => {
    window.IrisStopSpeak?.();
    hostMutedBeforePause = window.CakeSound.muted;
    window.CakeSound.setMuted(true);
    if (uiState === 'playing') setPaused(true);
  };
  window.IrisHostResume = () => {
    window.CakeSound.setMuted(hostMutedBeforePause);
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
      $('endStars').textContent = st === 'won' ? '⭐'.repeat(Math.max(1, v.metrics.stars)) : '💪';
      $('endTitle').textContent = st === 'won'
        ? T(`Lv.${S.tier} 营业圆满达标！`, `Lv.${S.tier} Shift Cleared!`)
        : T('口碑不足，再接再厉！', 'Reputation low, try again!');
      $('endCause').textContent = st === 'won'
        ? T(`共完成 ${S.completed} 单，营业额 ¥${S.revenue}，最高连击 ×${S.maxCombo}！`, `Completed ${S.completed} orders, earned ¥${S.revenue}!`)
        : T('别灰心！核对好客单要求与配比就能拿满三星哦！', 'Check each ticket carefully and try again!');
      $('endTally').innerHTML = `
        <div class="tally-box"><span>${T('完成订单', 'Orders')}</span>${S.completed}/${S.targetOrders}</div>
        <div class="tally-box"><span>${T('营业额', 'Revenue')}</span>¥${S.revenue}</div>
        <div class="tally-box"><span>${T('店铺口碑', 'Reputation')}</span>${S.reputation}</div>
      `;
      const nextBtn = $('btnNextTier');
      nextBtn.hidden = !(st === 'won' && S.tier < 3);
      nextBtn.textContent = T(`挑战 Lv.${S.tier + 1}`, `Play Lv.${S.tier + 1}`);
      $('btnRestart').textContent = T('再来一局', 'Play Again');
    }
  }

  function speakCurrentOrder() {
    if (window.CakeSound.muted) return;
    const S = kernel.S;
    const o = S.order;
    if (!o) return;
    let txt = '';
    if (S.tier === 1) {
      const b = CAT.BASES[o.base];
      const c = CAT.CREAMS[o.cream];
      const t = CAT.TOPPINGS[o.topping];
      txt = `${o.customerZh}点单：${b.zh}，抹${c.zh}，放${t.zh}`;
    } else if (S.tier === 2) {
      txt = `${o.customerZh}想要${o.tiers}层${o.zh}。${o.hintZh}`;
    } else if (S.masterStage === 'cash') {
      txt = `收银找零：顾客实付${o.paid}元，蛋糕售价${o.price}元，应找多少元？`;
    } else {
      txt = `${o.zh}，总量${o.totalParts}份，面粉占${o.flourFrac}，牛奶占${o.milkFrac}，${o.flavorZh}占${o.flavorFrac}`;
    }
    if (txt) window.IrisSpeak?.(txt, 'zh-CN', 0.86);
  }

  function renderTicket() {
    const S = kernel.S;
    const o = S.order;
    if (!o) return;
    const cust = T(o.customerZh, o.customerEn);
    if (S.tier === 1) {
      const b = CAT.BASES[o.base];
      const c = CAT.CREAMS[o.cream];
      const t = CAT.TOPPINGS[o.topping];
      $('ticketCard').innerHTML = `
        <div class="ticket-top">
          <span class="ticket-avatar">${o.avatar}</span>
          <span style="flex:1;min-width:0">${cust} · ${T('点单', 'Order')} #${S.completed + 1}</span>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读订单">🔊 读单</button>
        </div>
        <div class="ticket-reqs">
          <span class="req-pill ${S.trayBase === o.base ? 'done' : ''}">1. ${b.emoji} ${T(b.zh, b.en)}</span>
          <span class="req-pill ${S.trayCream === o.cream ? 'done' : ''}">2. ${c.emoji} ${T(c.zh, c.en)}</span>
          <span class="req-pill ${S.trayTopping === o.topping ? 'done' : ''}">3. ${t.emoji} ${T(t.zh, t.en)}</span>
        </div>
      `;
      $('harmonyBadge').hidden = true;
    } else if (S.tier === 2) {
      const liveEval = CAT.evaluateLv2(o, S.studioLayers, S.studioDeco);
      $('ticketCard').innerHTML = `
        <div class="ticket-top">
          <span class="ticket-avatar">${o.avatar}</span>
          <span style="flex:1;min-width:0">${cust}：${o.emoji} ${T(o.zh, o.en)}</span>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读订单">🔊 读单</button>
        </div>
        <div class="ticket-reqs">
          <span class="req-pill ${S.studioLayers.length === o.tiers ? 'done' : ''}">🎂 ${T(`需 ${o.tiers} 层`, `${o.tiers} Tiers`)} (${S.studioLayers.length}/${o.tiers})</span>
          <span class="req-pill">${T(o.hintZh, o.hintEn)}</span>
        </div>
      `;
      const badge = $('harmonyBadge');
      badge.hidden = false;
      badge.textContent = T(`✨ 主题和谐度 ${liveEval.score}/100`, `✨ Harmony ${liveEval.score}/100`);
    } else {
      const stageLabels = {
        mix: T('步骤 1/3：分数配料', 'Step 1/3: Fraction Mix'),
        bake: T('步骤 2/3：金黄火候', 'Step 2/3: Golden Bake'),
        cash: T('步骤 3/3：收银找零', 'Step 3/3: Cash Change'),
      };
      $('ticketCard').innerHTML = `
        <div class="ticket-top">
          <span class="ticket-avatar">${o.avatar}</span>
          <span style="flex:1;min-width:0">${cust}：${o.emoji} ${T(o.zh, o.en)}（¥${o.price}）</span>
          <button type="button" class="speak-btn" id="btnSpeakQ" title="朗读配方">🔊 读单</button>
        </div>
        <div class="ticket-reqs">
          <span class="req-pill done">${stageLabels[S.masterStage]}</span>
          <span class="req-pill">${T(`总量 ${o.totalParts} 份：面粉 ${o.flourFrac} · 牛奶 ${o.milkFrac} · ${o.flavorZh} ${o.flavorFrac}`, `${o.totalParts} parts: Flour ${o.flourFrac}, Milk ${o.milkFrac}, ${o.flavorEn} ${o.flavorFrac}`)}</span>
        </div>
      `;
      $('harmonyBadge').hidden = true;
    }
    $('btnSpeakQ')?.addEventListener('click', () => speakCurrentOrder());
  }

  function renderWorkbench() {
    const S = kernel.S;
    const wb = $('workbench');
    if (S.tier === 1) {
      wb.innerHTML = `
        <div class="bench-section">
          <div class="bench-title"><span>1️⃣ ${T('选择蛋糕胚', '1. Sponge Base')}</span></div>
          <div class="btn-grid">
            ${CAT.BASES.map((b) => `
              <button type="button" class="item-btn ${S.trayBase === b.id ? 'selected' : ''}" data-act="pick-base-${b.id}">
                <span>${b.emoji} ${T(b.zh, b.en)}</span>
                <span class="swatch" style="background:${b.color}"></span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="bench-section">
          <div class="bench-title"><span>2️⃣ ${T('抹上美味奶油', '2. Cream Frosting')}</span></div>
          <div class="btn-grid">
            ${CAT.CREAMS.map((c) => `
              <button type="button" class="item-btn ${S.trayCream === c.id ? 'selected' : ''}" data-act="pick-cream-${c.id}">
                <span>${c.emoji} ${T(c.zh, c.en)}</span>
                <span class="swatch" style="background:${c.color}"></span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="bench-section">
          <div class="bench-title"><span>3️⃣ ${T('放上顶部水果/装饰', '3. Fruit Topping')}</span></div>
          <div class="btn-grid">
            ${CAT.TOPPINGS.map((t) => `
              <button type="button" class="item-btn ${S.trayTopping === t.id ? 'selected' : ''}" data-act="pick-top-${t.id}">
                <span>${t.emoji} ${T(t.zh, t.en)}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="action-row">
          <button type="button" class="secondary-btn" data-act="clear-tray">${T('清空重做', 'Clear')}</button>
          <button type="button" class="primary-btn" data-act="serve">🔔 ${T('叮！出餐上桌', 'Ding! Serve Cake')}</button>
        </div>
      `;
    } else if (S.tier === 2) {
      wb.innerHTML = `
        <div class="bench-section">
          <div class="bench-title">
            <span>🎂 ${T('叠加主题色蛋糕层（最多 3 层）', 'Stack Cake Tiers (up to 3)')}</span>
            <span>${S.studioLayers.length}/3</span>
          </div>
          <div class="btn-grid">
            ${CAT.STUDIO_LAYERS.map((l) => `
              <button type="button" class="item-btn" data-act="add-layer-${l.id}" ${S.studioLayers.length >= 3 ? 'disabled' : ''}>
                <span>${T(l.zh, l.en)}</span>
                <span class="swatch" style="background:${l.color}"></span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="bench-section">
          <div class="bench-title"><span>✨ ${T('挑选顶部主题配饰', 'Choose Theme Topper')}</span></div>
          <div class="btn-grid">
            ${CAT.STUDIO_DECOS.map((d) => `
              <button type="button" class="item-btn ${S.studioDeco === d.id ? 'selected' : ''}" data-act="pick-deco-${d.id}">
                <span>${d.emoji} ${T(d.zh, d.en)}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="action-row">
          <button type="button" class="secondary-btn" data-act="undo-layer" ${S.studioLayers.length === 0 ? 'disabled' : ''}>↩ ${T('撤回一层', 'Undo Tier')}</button>
          <button type="button" class="primary-btn" data-act="serve">🏆 ${T('提交作品评星', 'Present Cake')}</button>
        </div>
      `;
    } else {
      const o = S.order;
      if (S.masterStage === 'mix') {
        const used = S.mixFlour + S.mixMilk + S.mixFlavor;
        wb.innerHTML = `
          <div class="bench-section">
            <div class="bench-title">
              <span>⚖️ ${T(`按分数配料（总计 ${o.totalParts} 份）`, `Fraction Mixing (${o.totalParts} parts total)`)}</span>
              <span>${used}/${o.totalParts}</span>
            </div>
            <div class="ratio-box">
              <div class="ratio-col">
                <div>🌾 ${T('面粉', 'Flour')}</div>
                <small>${T('目标', 'Need')} <b>${o.flourFrac}</b></small>
                <div class="ratio-num">${S.mixFlour}</div>
                <button type="button" class="item-btn" style="width:100%;min-height:42px;margin-top:6px" data-act="add-flour">+1 ${T('份', 'pt')}</button>
              </div>
              <div class="ratio-col">
                <div>🥛 ${T('牛奶', 'Milk')}</div>
                <small>${T('目标', 'Need')} <b>${o.milkFrac}</b></small>
                <div class="ratio-num">${S.mixMilk}</div>
                <button type="button" class="item-btn" style="width:100%;min-height:42px;margin-top:6px" data-act="add-milk">+1 ${T('份', 'pt')}</button>
              </div>
              <div class="ratio-col">
                <div>${o.emoji} ${T(o.flavorZh, o.flavorEn)}</div>
                <small>${T('目标', 'Need')} <b>${o.flavorFrac}</b></small>
                <div class="ratio-num">${S.mixFlavor}</div>
                <button type="button" class="item-btn" style="width:100%;min-height:42px;margin-top:6px" data-act="add-flavor">+1 ${T('份', 'pt')}</button>
              </div>
            </div>
          </div>
          <div class="action-row">
            <button type="button" class="secondary-btn" data-act="reset-mix">${T('倒掉重配', 'Reset')}</button>
            <button type="button" class="primary-btn" data-act="start-bake" ${used === 0 ? 'disabled' : ''}>🔥 ${T('搅拌入炉烘烤', 'Mix & Bake')}</button>
          </div>
        `;
      } else if (S.masterStage === 'bake') {
        wb.innerHTML = `
          <div class="bench-section">
            <div class="bench-title"><span>🔥 ${T('实时烤温控制 · 指针进入绿色金黄区（62%–84%）立即出炉！', 'Live Oven Heat · Pull inside green 62%-84% golden zone!')}</span></div>
            <div class="oven-meter">
              <div class="oven-needle" id="ovenNeedle" style="left:${liveOvenHeat}%"></div>
            </div>
            <p style="font-size:13px;color:var(--muted);margin:6px 0 0;line-height:1.5">
              ${T('💡 小知识：温度太低蛋糕塌陷湿黏，进入 62%–84% 美拉德反应区香气最诱人，超过 84% 就会焦糊变苦哦！', '💡 Tip: Too low = underbaked, 62%-84% = golden Maillard crust, over 84% = burnt!')}
            </p>
          </div>
          <div class="action-row">
            <button type="button" class="primary-btn" id="btnPullLiveOven">🧤 ${T('趁现在完美出炉！', 'Pull Cake Now!')}</button>
          </div>
        `;
        $('btnPullLiveOven')?.addEventListener('click', () => {
          const snapped = Math.max(10, Math.min(100, Math.round(liveOvenHeat / 10) * 10));
          stepAction(`pull-oven-${snapped}`);
        });
      } else {
        wb.innerHTML = `
          <div class="cash-card">
            <div>🧾 ${T('收银台 · 核对找零', 'Cash Register · Exact Change')}</div>
            <div class="cash-math">${T(`顾客实付 ¥${o.paid} − 蛋糕售价 ¥${o.price} = ?`, `Paid ¥${o.paid} − Price ¥${o.price} = ?`)}</div>
            <small style="color:var(--muted)">${T('请选出正确应找零钱完成结账', 'Pick the exact change to finish checkout')}</small>
          </div>
          <div class="btn-grid">
            ${o.changeOptions.map((val, idx) => `
              <button type="button" class="item-btn" style="font-size:18px;min-height:60px" data-act="change-${idx}">
                💵 ¥${val}
              </button>
            `).join('')}
          </div>
        `;
      }
    }

    wb.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => stepAction(btn.dataset.act));
    });
  }

  function renderAll() {
    const S = kernel.S;
    $('gameTitle').textContent = T('甜甜魔法蛋糕屋', 'Sweet Magic Cake Shop');
    $('readyTitle').textContent = T('甜甜魔法蛋糕屋', 'Sweet Magic Cake Shop');
    $('readyGoal').textContent = T(
      '三种趣味玩法按难度逐级解锁，边经营蛋糕店边学配色、分数配比与收银心算！',
      'Three progressive bakery modes: order matching, multi-tier color design, and fraction ratio + oven + cash math!'
    );
    $('btnStart').textContent = T('开始营业', 'Open Bakery');
    $('btnPause').title = T('暂停', 'Pause');
    $('btnSound').textContent = window.CakeSound.muted ? '🔇' : '🔊';
    $('statOrders').textContent = `📦 ${S.completed}/${S.targetOrders}`;
    $('statRevenue').textContent = `💰 ¥${S.revenue}`;
    $('statRep').textContent = `❤️ ${S.reputation}`;
    const comboEl = $('statCombo');
    comboEl.hidden = S.combo < 2;
    comboEl.textContent = `🔥 ×${S.combo}`;

    document.querySelectorAll('.tier-pill').forEach((el) => {
      const t = Number(el.dataset.tier);
      el.classList.toggle('active', S.tier === t);
      el.textContent = t === 1
        ? T('Lv.1 轻松点单', 'Lv.1 Easy')
        : t === 2 ? T('Lv.2 多层工坊', 'Lv.2 Studio') : T('Lv.3 配比大师', 'Lv.3 Master');
    });

    const fb = $('feedbackBar');
    fb.textContent = T(S.lastFeedbackZh, S.lastFeedbackEn);
    fb.className = `feedback-bar ${S.lastFeedbackKind || ''}`;

    renderTicket();
    renderWorkbench();
    renderModals();
  }

  // ==================== Watercolor Cake & Oven Canvas Renderer ====================
  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawCakeStand(cx, baseY) {
    // Soft table shadow
    ctx.fillStyle = 'rgba(138, 92, 68, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 46, 140, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    // Porcelain pedestal
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = '#C9A890';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 26, baseY + 6);
    ctx.lineTo(cx + 26, baseY + 6);
    ctx.lineTo(cx + 46, baseY + 44);
    ctx.lineTo(cx - 46, baseY + 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Plate
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 4, 152, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function drawTierLayer(cx, yBottom, w, h, bodyColor, dripColor) {
    const x = cx - w / 2;
    const y = yBottom - h;
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = 'rgba(74, 52, 46, 0.25)';
    ctx.lineWidth = 2;
    drawRoundedRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();

    // Wavy watercolor frosting drip
    if (dripColor) {
      ctx.fillStyle = dripColor;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 12);
      ctx.quadraticCurveTo(x + 2, y, x + 16, y);
      ctx.lineTo(x + w - 16, y);
      ctx.quadraticCurveTo(x + w - 2, y, x + w - 2, y + 12);
      const bumps = Math.max(4, Math.round(w / 32));
      const step = (w - 4) / bumps;
      for (let i = bumps - 1; i >= 0; i--) {
        const bx = x + 2 + i * step;
        const depth = i % 2 === 0 ? 22 : 14;
        ctx.quadraticCurveTo(bx + step * 0.5, y + depth + 8, bx, y + 12);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  const cakeBgImg = new Image();
  let cakeBgReady = false;
  cakeBgImg.onload = () => { cakeBgReady = true; };
  cakeBgImg.src = 'bg.webp';

  function drawCoverImg(img, w, h) {
    const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
    const cr = w / Math.max(1, h);
    let dw = w, dh = h, dx = 0, dy = 0;
    if (cr > ir) { dh = w / ir; dy = (h - dh) / 2; } else { dw = h * ir; dx = (w - dw) / 2; }
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawFrame(ts) {
    const dt = lastFrameTs ? Math.min(0.05, (ts - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = ts;
    const S = kernel.S;

    // Advance live oven gauge only while playing in Lv.3 bake stage
    if (uiState === 'playing' && S.tier === 3 && S.masterStage === 'bake') {
      liveOvenHeat += liveOvenDir * dt * 44;
      if (liveOvenHeat >= 98) { liveOvenHeat = 98; liveOvenDir = -1; }
      if (liveOvenHeat <= 6) { liveOvenHeat = 6; liveOvenDir = 1; }
      const needle = $('ovenNeedle');
      if (needle) needle.style.left = `${liveOvenHeat}%`;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (cakeBgReady) {
      drawCoverImg(cakeBgImg, canvas.width, canvas.height);
    } else {
      // Fallback gradient while image decodes
      const stripeW = 40;
      for (let x = 0; x < canvas.width; x += stripeW) {
        ctx.fillStyle = (x / stripeW) % 2 === 0 ? 'rgba(231, 111, 81, 0.14)' : 'rgba(255, 248, 240, 0.45)';
        ctx.fillRect(x, 0, stripeW, 30);
      }
      ctx.fillStyle = '#F5DCC4';
      ctx.fillRect(0, 290, canvas.width, 70);
    }
    if (document.documentElement.dataset.theme === 'dark') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const cx = canvas.width / 2;
    const baseY = 278;

    if (S.tier === 1) {
      drawCakeStand(cx, baseY);
      if (S.trayBase !== null) {
        const b = CAT.BASES[S.trayBase];
        const c = S.trayCream !== null ? CAT.CREAMS[S.trayCream] : null;
        drawTierLayer(cx, baseY - 2, 220, 88, b.color, c ? c.color : null);
        if (c) {
          ctx.fillStyle = c.drip;
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.arc(cx + i * 28, baseY - 90, 9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (S.trayTopping !== null) {
          const top = CAT.TOPPINGS[S.trayTopping];
          ctx.font = '34px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(top.emoji, cx - 48, baseY - 98);
          ctx.fillText(top.emoji, cx, baseY - 108);
          ctx.fillText(top.emoji, cx + 48, baseY - 98);
        }
      } else {
        ctx.fillStyle = '#9C7B6E';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(T('👇 在右侧选一块蛋糕胚开始吧！', '👇 Pick a sponge base to begin!'), cx, baseY - 46);
      }
    } else if (S.tier === 2) {
      drawCakeStand(cx, baseY);
      let y = baseY - 2;
      const widths = [230, 178, 128];
      const heights = [66, 58, 52];
      S.studioLayers.forEach((lid, idx) => {
        const l = CAT.STUDIO_LAYERS[lid];
        drawTierLayer(cx, y, widths[idx], heights[idx], l.color, l.drip);
        y -= heights[idx] - 2;
      });
      if (S.studioLayers.length === 0) {
        ctx.fillStyle = '#9C7B6E';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(T('🎨 按顾客主题拼搭 2–3 层梦想蛋糕', '🎨 Stack 2–3 colorful theme tiers'), cx, baseY - 50);
      } else if (S.studioDeco !== null) {
        const deco = CAT.STUDIO_DECOS[S.studioDeco];
        const bob = Math.sin(ts / 320) * 4;
        ctx.font = '46px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(deco.emoji, cx, y - 10 + bob);
      }
    } else {
      // Lv.3 visual scene
      if (S.masterStage === 'mix') {
        // Big ceramic mixing bowl
        ctx.fillStyle = '#FFFDF9';
        ctx.strokeStyle = '#B08968';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, 200, 96, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Fill progress inside bowl
        const total = Math.max(1, S.order.totalParts);
        const fillH = Math.min(1, (S.mixFlour + S.mixMilk + S.mixFlavor) / total) * 78;
        if (fillH > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, 200, 90, 0, Math.PI);
          ctx.clip();
          ctx.fillStyle = '#F6D59B';
          ctx.fillRect(cx - 96, 290 - fillH, 192, fillH);
          ctx.restore();
        }
        ctx.fillStyle = '#4A342E';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🥣 ${S.mixFlour + S.mixMilk + S.mixFlavor} / ${S.order.totalParts} ${T('份面糊', 'parts')}`, cx, 168);
      } else if (S.masterStage === 'bake') {
        // Cozy vintage oven
        ctx.fillStyle = '#E07A5F';
        ctx.strokeStyle = '#6D3B2A';
        ctx.lineWidth = 3;
        drawRoundedRect(cx - 140, 74, 280, 214, 20);
        ctx.fill();
        ctx.stroke();
        // Oven window glow shifts with live heat
        const glow = liveOvenHeat < 62 ? '#FEF3C7' : liveOvenHeat <= 84 ? '#F59E0B' : '#991B1B';
        ctx.fillStyle = glow;
        drawRoundedRect(cx - 104, 118, 208, 128, 14);
        ctx.fill();
        ctx.stroke();
        // Cake rising inside oven
        const rise = 46 + (liveOvenHeat / 100) * 34;
        const bakeColor = liveOvenHeat < 62 ? '#FCE7B2' : liveOvenHeat <= 84 ? '#E09F3E' : '#4A2C2A';
        drawTierLayer(cx, 238, 130, rise, bakeColor, null);
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🔥 ${Math.round(liveOvenHeat)}%`, cx, 102);
      } else {
        drawCakeStand(cx, baseY);
        const crust = S.ovenStatus === 'burnt' ? '#5C3A21' : S.ovenStatus === 'under' ? '#FCE7B2' : '#E9B44C';
        drawTierLayer(cx, baseY - 2, 200, 86, crust, '#FFFDF7');
        ctx.font = '44px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(S.order.emoji, cx, baseY - 96);
      }
    }

    // Confetti particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.22;
      p.life -= dt * 1.1;
      if (p.life <= 0) {
        particles.splice(i, 1);
      } else {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
        ctx.globalAlpha = 1;
      }
    }

    requestAnimationFrame(drawFrame);
  }

  // Wire controls
  document.querySelectorAll('#readyTierCards .tier-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedStartTier = Number(card.dataset.pickTier);
      document.querySelectorAll('#readyTierCards .tier-card').forEach((c) => c.classList.toggle('active', c === card));
      window.CakeSound.pop();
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
    const nowMuted = window.CakeSound.toggle();
    if (nowMuted) window.IrisStopSpeak?.();
    renderAll();
  });
  $('btnLang').addEventListener('click', () => {
    lang = lang === 'zh-CN' ? 'en' : 'zh-CN';
    document.documentElement.lang = lang;
    renderAll();
  });

  // Boot initial state cleanly on ready screen
  kernel.api.reset(1);
  if (selectedStartTier !== 1) kernel.api.step(`tier-${selectedStartTier}`);
  syncReadySelectionUi();
  document.documentElement.dataset.gaState = 'ready';
  renderAll();
  requestAnimationFrame(drawFrame);
})();
