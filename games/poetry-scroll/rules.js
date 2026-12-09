// Deterministic GAKernel rules engine for 🌸 Poetry Flying-Flower Scroll (古诗飞花令画卷)
// Full PRC Compulsory Education K-9 115 Required Classical Poems + Grade Band Selector (G1-2 / G3-4 / G5-6 / G7-9 / All)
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

  const FALLBACK_POEMS = [
    [1, '静夜思', '李白', '唐', '🌙', '举头望明月', '低头思故乡', '抬眼望明月，低头思故乡。'],
    [1, '春晓', '孟浩然', '唐', '🌸', '春眠不觉晓', '处处闻啼鸟', '春日好睡，醒来处处闻啼鸟。'],
    [1, '咏鹅', '骆宾王', '唐', '🦢', '白毛浮绿水', '红掌拨清波', '白毛绿水红掌，色彩鲜明。'],
    [1, '登鹳雀楼', '王之涣', '唐', '🏯', '欲穷千里目', '更上一层楼', '站得更高看得更远！'],
    [2, '悯农（其二）', '李绅', '唐', '🌾', '谁知盘中餐', '粒粒皆辛苦', '珍惜每一粒粮食！'],
    [3, '小池', '杨万里', '宋', '🪷', '小荷才露尖尖角', '早有蜻蜓立上头', '嫩荷与小蜻蜓充满初夏生机。'],
    [4, '望岳', '杜甫', '唐', '🏔️', '会当凌绝顶', '一览众山小', '勇攀高峰俯瞰天下的雄心。'],
  ];

  const FLOWER_TOKENS = [
    { ch: '春', emoji: '🌱' }, { ch: '花', emoji: '🌸' }, { ch: '月', emoji: '🌙' },
    { ch: '风', emoji: '🍃' }, { ch: '山', emoji: '⛰️' }, { ch: '水', emoji: '🌊' },
    { ch: '雪', emoji: '❄️' }, { ch: '日', emoji: '☀️' }, { ch: '江', emoji: '🛶' },
    { ch: '云', emoji: '☁️' }, { ch: '夜', emoji: '🌌' }, { ch: '鸟', emoji: '🐦' },
  ];

  const TOTAL_SCROLLS = 6;

  function allPoems() {
    const p = typeof window !== 'undefined' ? window.GA_PACK?.poems : null;
    const raw = (Array.isArray(p) && p.length >= 6) ? p : FALLBACK_POEMS;
    return raw.map((r) => ({
      grade: r[0], poem: r[1], poet: r[2], dynasty: r[3],
      emoji: r[4], up: r[5], down: r[6], explainZh: r[7],
    }));
  }

  function allLore() {
    const l = typeof window !== 'undefined' ? window.GA_PACK?.lore : null;
    if (!Array.isArray(l)) return [];
    return l.map((r) => ({
      grade: r[0], badgeZh: r[1], emoji: r[2], promptZh: r[3],
      options: r[4], answerIdx: 0, tipZh: r[5],
    }));
  }

  function poemsForGrade(grade) {
    const list = allPoems();
    if (!grade) return list;
    const sub = list.filter((x) => x.grade === grade);
    return sub.length >= 6 ? sub : list;
  }

  function loadSeen(tier, grade) {
    try {
      if (typeof localStorage === 'undefined') return new Set();
      const raw = localStorage.getItem(`iris_ga_seen_poetry_t${tier}_g${grade}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) { return new Set(); }
  }

  function recordSeen(tier, grade, key, poolSize) {
    try {
      if (typeof localStorage === 'undefined' || !key) return;
      const seen = loadSeen(tier, grade);
      seen.add(key);
      if (seen.size >= Math.max(1, poolSize - TOTAL_SCROLLS)) seen.clear();
      localStorage.setItem(`iris_ga_seen_poetry_t${tier}_g${grade}`, JSON.stringify(Array.from(seen)));
    } catch (_) {}
  }

  function buildLv1Deck(grade, rand) {
    const pool = poemsForGrade(grade);
    const seen = loadSeen(1, grade);
    const fresh = pool.filter((x) => !seen.has(x.poem));
    const older = pool.filter((x) => seen.has(x.poem));
    const picked = shuffle(fresh, rand).concat(shuffle(older, rand)).slice(0, TOTAL_SCROLLS);
    return picked.map((item, idx) => {
      const others = shuffle(pool.filter((o) => o.down !== item.down && o.poem !== item.poem), rand);
      const d1 = others[0]?.down || '低头思故乡';
      const d2 = others[1]?.down || '处处闻啼鸟';
      const opts = shuffle([item.down, d1, d2], rand);
      return {
        ...item, idx, key: item.poem, poolSize: pool.length,
        options: opts, answerIdx: opts.indexOf(item.down),
      };
    });
  }

  function buildLv2Deck(grade, rand) {
    const pool = poemsForGrade(grade);
    const allLines = pool.flatMap((p) => [
      { line: p.up, poem: p.poem, poet: p.poet, dynasty: p.dynasty },
      { line: p.down, poem: p.poem, poet: p.poet, dynasty: p.dynasty },
    ]);
    const candidates = [];
    for (const tok of FLOWER_TOKENS) {
      const hits = allLines.filter((x) => x.line.includes(tok.ch));
      const misses = allLines.filter((x) => !x.line.includes(tok.ch));
      if (hits.length > 0 && misses.length >= 2) {
        for (const h of hits) {
          candidates.push({ tok, hit: h });
        }
      }
    }
    const seen = loadSeen(2, grade);
    const fresh = candidates.filter((c) => !seen.has(`${c.tok.ch}_${c.hit.line}`));
    const older = candidates.filter((c) => seen.has(`${c.tok.ch}_${c.hit.line}`));
    const ordered = shuffle(fresh, rand).concat(shuffle(older, rand));

    // Prefer diverse flower tokens within one 6-question run
    const chosen = [];
    const usedTok = new Set();
    for (const c of ordered) {
      if (chosen.length >= TOTAL_SCROLLS) break;
      if (!usedTok.has(c.tok.ch)) {
        usedTok.add(c.tok.ch);
        chosen.push(c);
      }
    }
    for (const c of ordered) {
      if (chosen.length >= TOTAL_SCROLLS) break;
      if (!chosen.includes(c)) chosen.push(c);
    }

    return chosen.map((c, idx) => {
      const misses = shuffle(allLines.filter((x) => !x.line.includes(c.tok.ch) && x.line !== c.hit.line), rand);
      const opts = shuffle([c.hit.line, misses[0].line, misses[1].line], rand);
      return {
        idx, key: `${c.tok.ch}_${c.hit.line}`, poolSize: candidates.length,
        flower: c.tok.ch, emoji: c.tok.emoji,
        hintZh: `飞花令「${c.tok.ch}」字令：选出含有「${c.tok.ch}」字的经典诗句！`,
        options: opts, answerIdx: opts.indexOf(c.hit.line),
        tipZh: `「${c.hit.line}」出自${c.hit.dynasty}代${c.hit.poet}《${c.hit.poem}》！`,
      };
    });
  }

  function buildLv3Deck(grade, rand) {
    const lore = allLore().filter((x) => !grade || x.grade === grade);
    const pool = poemsForGrade(grade);
    // Also synthesize rich poet/dynasty attribution cards from the full 115-poem corpus!
    const poetDynPairs = Array.from(new Set(allPoems().map((p) => `${p.dynasty} · ${p.poet}`)));
    const dynamicCards = shuffle(pool, rand).slice(0, 12).map((p) => {
      const correct = `${p.dynasty} · ${p.poet}`;
      const decoys = shuffle(poetDynPairs.filter((x) => x !== correct), rand).slice(0, 2);
      return {
        grade: p.grade, badgeZh: '诗人朝代', emoji: p.emoji,
        promptZh: `名句「${p.up}，${p.down}」出自《${p.poem}》，作者与朝代是？`,
        options: [correct, ...decoys], answerIdx: 0,
        tipZh: `《${p.poem}》为${p.dynasty}代${p.poet}名作：${p.explainZh}`,
      };
    });
    const combined = [...lore, ...dynamicCards];
    const seen = loadSeen(3, grade);
    const fresh = combined.filter((x) => !seen.has(x.promptZh));
    const older = combined.filter((x) => seen.has(x.promptZh));
    const picked = shuffle(fresh, rand).concat(shuffle(older, rand)).slice(0, TOTAL_SCROLLS);
    return picked.map((item, idx) => {
      const correct = item.options[item.answerIdx];
      const opts = shuffle(item.options, rand);
      return { ...item, idx, key: item.promptZh, poolSize: combined.length, options: opts, answerIdx: opts.indexOf(correct) };
    });
  }

  function buildDeck(tier, grade, rand) {
    if (tier === 1) return buildLv1Deck(grade, rand);
    if (tier === 2) return buildLv2Deck(grade, rand);
    return buildLv3Deck(grade, rand);
  }

  function freshState(tier, grade, seed, rand) {
    const cleanTier = clamp(Number(tier) || 1, 1, 3);
    const cleanGrade = clamp(Number(grade) || 0, 0, 4);
    const deck = buildDeck(cleanTier, cleanGrade, rand);
    return {
      seed: Number(seed) || 1,
      tier: cleanTier,
      grade: cleanGrade,
      turn: 0,
      completed: 0,
      targetScrolls: deck.length,
      score: 0,
      petals: 100,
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
        cleanTier === 1
          ? '品读义务教育经典古诗上句，接出千古传诵的下句！'
          : cleanTier === 2
            ? '飞花令擂台开启！从 115 首义务教育名诗中甄选含令牌字诗句！'
            : '走近先秦至清代名家诗人、传统节令与经典典故！',
      lastFeedbackEn:
        cleanTier === 1
          ? 'Match the classic closing line from the K-9 required poetry anthology!'
          : cleanTier === 2
            ? 'Pick the authentic verse containing the Flying-Flower keyword!'
            : 'Connect classic poets, dynasties, seasons, and lore!',
    };
  }

  function status(S) {
    if (S.petals <= 0 || S.mistakes >= S.maxMistakes) return 'lost';
    if (S.completed >= S.targetScrolls) return 'won';
    return 'playing';
  }

  function actions(S) {
    const out = [
      { id: 'tier-1', type: 'tier' },
      { id: 'tier-2', type: 'tier' },
      { id: 'tier-3', type: 'tier' },
      { id: 'grade-0', type: 'grade' },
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
      Object.assign(S, freshState(Number(a.id.slice(-1)), S.grade, S.seed, tools.rand));
      S.lastEvent = a.id;
      return;
    }
    if (a.type === 'grade') {
      Object.assign(S, freshState(S.tier, Number(a.id.slice(-1)), S.seed, tools.rand));
      S.lastEvent = a.id;
      return;
    }
    S.turn += 1;
    if (a.type === 'opt') {
      const q = S.question;
      const ok = a.val === q.answerIdx;
      const explain = S.tier === 1
        ? `《${q.poem}》（${q.dynasty}·${q.poet}）：${q.up}，${q.down}。${q.explainZh}`
        : q.tipZh;
      if (ok) {
        S.combo += 1;
        if (S.combo > S.maxCombo) S.maxCombo = S.combo;
        S.score += 100 + Math.min(S.combo, 5) * 20;
        recordSeen(S.tier, S.grade, q.key, q.poolSize || 25);
        S.completed += 1;
        S.lastEvent = 'petal-ok';
        S.lastFeedbackKind = 'good';
        S.lastFeedbackZh = `妙句成章！${explain}`;
        S.lastFeedbackEn = `Poetic perfection! ${explain}`;
        if (S.completed < S.targetScrolls) S.question = S.deck[S.completed];
      } else {
        S.ok = false;
        S.combo = 0;
        S.mistakes += 1;
        S.petals = Math.max(0, S.petals - 25);
        S.lastEvent = 'petal-miss';
        S.lastFeedbackKind = 'bad';
        S.lastFeedbackZh = `再品一品哦！正确答案是「${q.options[q.answerIdx]}」：${explain}`;
        S.lastFeedbackEn = `Try again! Answer: "${q.options[q.answerIdx]}"`;
      }
    }
  }

  window.GAME_RULES = {
    init(seed, tools) { return freshState(1, 0, seed, tools.rand); },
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
          tier: S.tier, grade: S.grade, completed: S.completed, targetScrolls: S.targetScrolls,
          score: S.score, petals: S.petals, combo: S.combo, question: clone(S.question),
        };
      },
      task({ difficulty }, random) {
        return { tier: clamp((difficulty || 0) + 1, 1, 3), offset: 1 + Math.floor(random() * 97) };
      },
      setup(S, task) {
        let w = (S.seed ^ Math.imul(task.spec.offset || 1, 2654435761)) >>> 0;
        const rand = () => { w = (Math.imul(w, 1664525) + 1013904223) >>> 0; return w / 4294967296; };
        Object.assign(S, freshState(task.spec.tier || 1, 0, S.seed, rand));
      },
      verify(S) {
        const outcome = status(S);
        const stars = outcome !== 'won' ? 0 : S.mistakes === 0 ? 3 : S.mistakes <= 2 ? 2 : 1;
        return { success: outcome === 'won', outcome, score: S.score, metrics: { tier: S.tier, grade: S.grade, completed: S.completed, score: S.score, petals: S.petals, stars } };
      },
    },
  };
})();
