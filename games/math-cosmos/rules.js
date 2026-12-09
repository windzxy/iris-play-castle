// Deterministic GAKernel rules engine for 🚀 Math Cosmos Space Station (乘法与数感太空站)
(() => {
  'use strict';

  const clone = (v) => JSON.parse(JSON.stringify(v));
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function shuffle(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  const FALLBACK_LV1 = [
    { a: 9, op: '+', b: 4, ans: 13, hintZh: '凑十法：9 + 1 = 10，再加 3 = 13！', hintEn: '9+1=10, +3 = 13!' },
    { a: 8, op: '+', b: 5, ans: 13, hintZh: '凑十法：8 + 2 = 10，再加 3 = 13！', hintEn: '8+2=10, +3 = 13!' },
    { a: 7, op: '+', b: 6, ans: 13, hintZh: '凑十法：7 + 3 = 10，再加 3 = 13！', hintEn: '7+3=10, +3 = 13!' },
    { a: 14, op: '-', b: 6, ans: 8, hintZh: '破十法：10 − 6 = 4，再加 4 = 8！', hintEn: '10-6=4, +4 = 8!' },
    { a: 15, op: '-', b: 8, ans: 7, hintZh: '破十法：10 − 8 = 2，再加 5 = 7！', hintEn: '10-8=2, +5 = 7!' },
    { a: 16, op: '-', b: 7, ans: 9, hintZh: '破十法：10 − 7 = 3，再加 6 = 9！', hintEn: '10-7=3, +6 = 9!' },
  ];
  const FALLBACK_LV2 = [
    { a: 3, b: 4, missing: 'p', chantZh: '三四十二' },
    { a: 4, b: 6, missing: 'p', chantZh: '四六二十四' },
    { a: 5, b: 7, missing: 'p', chantZh: '五七三十五' },
    { a: 6, b: 8, missing: 'p', chantZh: '六八四十八' },
    { a: 7, b: 8, missing: 'p', chantZh: '七八五十六' },
    { a: 8, b: 9, missing: 'b', chantZh: '八九七十二' },
  ];
  const FALLBACK_LV3 = [
    { tagZh: '凑整巧算', tagEn: 'Friendly 10s', emoji: '⚡', zh: '17 + 25 + 13 = ?', en: '17 + 25 + 13 = ?', ans: 55, decoys: [50, 65], tipZh: '先凑 17 + 13 = 30，再加 25 = 55！', tipEn: '17+13=30, +25 = 55!' },
    { tagZh: '平均分除法', tagEn: 'Division', emoji: '🛸', zh: '24 颗星石平均装进 4 艘飞船，每艘几颗？', en: '24 gems across 4 ships:', ans: 6, decoys: [5, 8], tipZh: '四六二十四，24 ÷ 4 = 6！', tipEn: '24 ÷ 4 = 6!' },
    { tagZh: '两步应用', tagEn: 'Two-Step', emoji: '🚀', zh: '4 盒每盒 6 块燃料，再加 5 块，共几块？', en: '4×6 + 5 = ?', ans: 29, decoys: [24, 34], tipZh: '6 × 4 = 24，再加 5 = 29！', tipEn: '6×4 + 5 = 29!' },
    { tagZh: '几何周长', tagEn: 'Geometry', emoji: '🔷', zh: '正方形太空舱边长 9 米，周长几米？', en: 'Square side 9m perimeter:', ans: 36, decoys: [18, 27], tipZh: '9 × 4 = 36 米！', tipEn: '9 × 4 = 36m!' },
    { tagZh: '巧算', tagEn: 'Smart Mul', emoji: '⚡', zh: '25 × 4 = ?', en: '25 × 4 = ?', ans: 100, decoys: [80, 120], tipZh: '25 × 4 = 100！', tipEn: '25 × 4 = 100!' },
    { tagZh: '规律推理', tagEn: 'Pattern', emoji: '🔢', zh: '6, 12, 18, 24, （ ）？', en: '6, 12, 18, 24, __?', ans: 30, decoys: [28, 32], tipZh: '每次加 6，24 + 6 = 30！', tipEn: '24 + 6 = 30!' },
  ];

  const TOTAL_MISSIONS = 6;

  function getPool(tier, grade) {
    const pack = typeof window !== 'undefined' ? window.GA_PACK : null;
    if (grade === 3 && pack && Array.isArray(pack.g56) && pack.g56.length >= 6) return pack.g56;
    if (grade === 4 && pack && Array.isArray(pack.g79) && pack.g79.length >= 6) return pack.g79;
    if (tier === 1) return (pack && Array.isArray(pack.lv1) && pack.lv1.length >= 6) ? pack.lv1 : FALLBACK_LV1;
    if (tier === 2) return (pack && Array.isArray(pack.lv2) && pack.lv2.length >= 6) ? pack.lv2 : FALLBACK_LV2;
    return (pack && Array.isArray(pack.lv3) && pack.lv3.length >= 6) ? pack.lv3 : FALLBACK_LV3;
  }

  function loadSeen(tier, grade) {
    try {
      if (typeof localStorage === 'undefined') return new Set();
      const raw = localStorage.getItem(`iris_ga_seen_cosmos_t${tier}_g${grade}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) { return new Set(); }
  }

  function recordSeen(tier, grade, key) {
    try {
      if (typeof localStorage === 'undefined' || !key) return;
      const seen = loadSeen(tier, grade);
      seen.add(key);
      if (seen.size >= Math.max(1, getPool(tier, grade).length - TOTAL_MISSIONS)) seen.clear();
      localStorage.setItem(`iris_ga_seen_cosmos_t${tier}_g${grade}`, JSON.stringify(Array.from(seen)));
    } catch (_) {}
  }

  function keyOf(it) {
    return it.zh || `${it.a}_${it.op || 'x'}_${it.b}_${it.missing || ''}`;
  }

  function makeNumericOptions(ans, stepBias, rand) {
    const set = new Set([ans]);
    const deltas = [stepBias, -stepBias, 1, -1, 2, -2, stepBias * 2, 3, -3];
    for (const d of deltas) {
      if (set.size >= 4) break;
      const cand = ans + d;
      if (cand > 0) set.add(cand);
    }
    return shuffle(Array.from(set), rand);
  }

  function buildDeck(tier, grade, rand) {
    const src = getPool(tier, grade);
    const seen = loadSeen(tier, grade);
    const fresh = src.filter((x) => !seen.has(keyOf(x)));
    const older = src.filter((x) => seen.has(keyOf(x)));
    const picked = shuffle(fresh, rand).concat(shuffle(older, rand)).slice(0, TOTAL_MISSIONS);

    return picked.map((item, idx) => {
      if (grade >= 3) {
        const rawOpts = [item.ans, ...(item.decoys || [item.ans + 4, item.ans - 4])];
        const uniq = Array.from(new Set(rawOpts));
        while (uniq.length < 3) uniq.push(item.ans + uniq.length * 3);
        const opts = shuffle(uniq.slice(0, 3), rand);
        return { ...item, idx, isWordMode: true, options: opts, answerIdx: opts.indexOf(item.ans) };
      }
      if (tier === 1) {
        const opts = makeNumericOptions(item.ans, 2, rand);
        return { ...item, idx, options: opts, answerIdx: opts.indexOf(item.ans) };
      }
      if (tier === 2) {
        const prod = item.a * item.b;
        const ans = item.missing === 'b' ? item.b : prod;
        const step = item.missing === 'b' ? 1 : item.a;
        const opts = makeNumericOptions(ans, step, rand);
        return { ...item, idx, product: prod, ans, options: opts, answerIdx: opts.indexOf(ans) };
      }
      const rawOpts = [item.ans, ...(item.decoys || [item.ans + 4, Math.max(1, item.ans - 4)])];
      const uniq = Array.from(new Set(rawOpts));
      while (uniq.length < 3) uniq.push(item.ans + uniq.length * 3);
      const opts = shuffle(uniq.slice(0, 3), rand);
      return { ...item, idx, isWordMode: true, options: opts, answerIdx: opts.indexOf(item.ans) };
    });
  }

  function freshTierState(tier, seed, rand, grade = 1) {
    const cleanTier = clamp(Number(tier) || 1, 1, 3);
    const cleanGrade = clamp(Number(grade) || 1, 1, 4);
    const deck = buildDeck(cleanTier, cleanGrade, rand);
    return {
      seed: Number(seed) || 1,
      tier: cleanTier,
      grade: cleanGrade,
      turn: 0,
      completed: 0,
      targetMissions: TOTAL_MISSIONS,
      score: 0,
      fuel: 100,
      combo: 0,
      maxCombo: 0,
      mistakes: 0,
      maxMistakes: 4,
      deck,
      question: deck[0],
      ok: true,
      lastEvent: 'init',
      lastFeedbackKind: 'info',
      lastFeedbackZh:
        cleanGrade === 4
          ? '7–9年级初中数学星舰启航！破解有理数、方程、勾股定理与函数任务！'
          : cleanGrade === 3
            ? '5–6年级高阶数感启航！挑战小数分数、百分数与简易方程！'
            : cleanTier === 1
              ? '观察十格燃料舱，用凑十法或破十法装满精确星能！'
              : cleanTier === 2
                ? '数一数彩色星球方阵，念出九九乘法口诀启动跃迁！'
                : '开动脑筋巧算并破解太空站趣味应用题！',
      lastFeedbackEn:
        cleanGrade === 4
          ? 'Grades 7–9 Junior High Math Mission: algebra, geometry & functions!'
          : cleanGrade === 3
            ? 'Grades 5–6 Math Mission: decimals, fractions, ratios & equations!'
            : cleanTier === 1
              ? 'Use Make-Ten frames to compute exact fuel pods!'
              : cleanTier === 2
                ? 'Read the glowing planet array and solve the multiplication!'
                : 'Apply smart mental math to clear the space mission!',
    };
  }

  function status(S) {
    if (S.fuel <= 0 || S.mistakes >= S.maxMistakes) return 'lost';
    if (S.completed >= S.targetMissions) return 'won';
    return 'playing';
  }

  function actions(S) {
    const out = [
      { id: 'tier-1', type: 'tier' },
      { id: 'tier-2', type: 'tier' },
      { id: 'tier-3', type: 'tier' },
      { id: 'grade-1', type: 'grade' },
      { id: 'grade-2', type: 'grade' },
      { id: 'grade-3', type: 'grade' },
      { id: 'grade-4', type: 'grade' },
    ];
    if (status(S) !== 'playing') return out;
    for (let i = 0; i < S.question.options.length; i++) {
      out.push({ id: `pick-opt-${i}`, type: 'opt', val: i });
    }
    return out;
  }

  function apply(S, a, tools) {
    S.ok = true;
    S.lastEvent = a.id;
    if (a.type === 'tier') {
      const t = Number(a.id.slice(-1));
      const g = t === 1 ? 1 : 2;
      Object.assign(S, freshTierState(t, S.seed, tools.rand, g));
      S.lastEvent = a.id;
      return;
    }
    if (a.type === 'grade') {
      const g = Number(a.id.slice(-1));
      const autoTier = g === 1 ? 1 : g === 2 ? 2 : 3;
      Object.assign(S, freshTierState(autoTier, S.seed, tools.rand, g));
      S.lastEvent = a.id;
      return;
    }
    S.turn += 1;
    if (a.type === 'opt') {
      const q = S.question;
      const ok = a.val === q.answerIdx;
      const explainZh = q.isWordMode
        ? q.tipZh
        : S.tier === 1
          ? q.hintZh
          : `口诀「${q.chantZh}」：${q.a} × ${q.b} = ${q.product}！`;
      const explainEn = q.isWordMode
        ? q.tipEn
        : S.tier === 1
          ? q.hintEn
          : `${q.a} × ${q.b} = ${q.product}!`;

      if (ok) {
        S.combo += 1;
        if (S.combo > S.maxCombo) S.maxCombo = S.combo;
        S.score += 100 + Math.min(S.combo, 5) * 20;
        recordSeen(S.tier, S.grade, keyOf(q));
        S.completed += 1;
        S.lastEvent = 'warp-ok';
        S.lastFeedbackKind = 'good';
        S.lastFeedbackZh = `引擎加速成功！${explainZh}`;
        S.lastFeedbackEn = `Thrusters engaged! ${explainEn}`;
        if (S.completed < S.targetMissions) S.question = S.deck[S.completed];
      } else {
        S.ok = false;
        S.combo = 0;
        S.mistakes += 1;
        S.fuel = Math.max(0, S.fuel - 25);
        S.lastEvent = 'warp-miss';
        S.lastFeedbackKind = 'bad';
        S.lastFeedbackZh = `再算一遍哦！提示：${explainZh}`;
        S.lastFeedbackEn = `Check again! Hint: ${explainEn}`;
      }
    }
  }

  window.GAME_RULES = {
    init(seed, tools) { return freshTierState(1, seed, tools.rand); },
    actions,
    apply,
    status,
    ruleEvents(S, a) {
      if (a.type === 'opt') {
        const k = S.tier === 1 ? 'K1' : S.tier === 2 ? 'K2' : 'K3';
        return [a.val === S.question.answerIdx ? `${k}:follow` : `${k}:violate`];
      }
      return [];
    },
    env: {
      observe(S) {
        return {
          tier: S.tier, completed: S.completed, targetMissions: S.targetMissions,
          score: S.score, fuel: S.fuel, combo: S.combo, question: clone(S.question),
        };
      },
      task({ difficulty }, random) {
        return { tier: clamp((difficulty || 0) + 1, 1, 3), offset: 1 + Math.floor(random() * 97) };
      },
      setup(S, task) {
        let w = (S.seed ^ Math.imul(task.spec.offset || 1, 2654435761)) >>> 0;
        const rand = () => { w = (Math.imul(w, 1664525) + 1013904223) >>> 0; return w / 4294967296; };
        Object.assign(S, freshTierState(task.spec.tier || 1, S.seed, rand));
      },
      verify(S) {
        const outcome = status(S);
        const stars = outcome !== 'won' ? 0 : S.mistakes === 0 ? 3 : S.mistakes <= 2 ? 2 : 1;
        return { success: outcome === 'won', outcome, score: S.score, metrics: { tier: S.tier, completed: S.completed, score: S.score, fuel: S.fuel, stars } };
      },
    },
  };
})();
