// Deterministic GAKernel rules engine for 🔤 Phonics Adventure Island (英语自然拼读探险岛)
// Full PRC Compulsory Education K-9 1,637-Word Graded Vocabulary (G1-2 / G3-4 / G5-6 / G7 / G8 / G9)
// Lv.1 Phonics / Syllable Blending | Lv.2 Meaning & Phonics Match | Lv.3 Context & Topic Quest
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

  const FALLBACK_VOCAB = [
    ['cat', '小猫', '🐾', 1, '动物'], ['dog', '小狗', '🐾', 1, '动物'],
    ['sun', '太阳', '🌿', 1, '自然'], ['book', '书', '📚', 1, '学习'],
    ['apple', '苹果', '🍎', 1, '食物'], ['water', '水', '🍎', 1, '食物'],
    ['school', '学校', '🏫', 2, '校园'], ['garden', '花园', '🛋️', 2, '居家'],
    ['science', '科学', '🔬', 3, '学科'], ['planet', '行星', '🚀', 3, '科技'],
    ['adventure', '冒险', '🔭', 4, '探索'], ['environment', '环境', '♻️', 5, '环保'],
    ['innovation', '创新', '🚀', 6, '科技'], ['knowledge', '知识', '📚', 6, '学习'],
  ];

  // Smart phonics chunker: words <= 5 letters split into single letters;
  // longer K-9 words (6+ letters) split into 3-4 readable syllable/morpheme chunks!
  function splitPhonicsChunks(word) {
    if (word.length <= 5) return word.split('');
    const targetParts = word.length <= 8 ? 3 : 4;
    const chunks = [];
    let pos = 0;
    for (let p = 0; p < targetParts; p++) {
      const remParts = targetParts - p;
      const remChars = word.length - pos;
      let take = Math.ceil(remChars / remParts);
      // Try to end chunk near a vowel boundary when natural
      if (p < targetParts - 1 && take >= 2 && pos + take < word.length - 1) {
        const ch = word[pos + take - 1];
        const next = word[pos + take];
        if (!'aeiou'.includes(ch) && 'aeiou'.includes(next) && take > 2) {
          take -= 1;
        }
      }
      chunks.push(word.slice(pos, pos + take));
      pos += take;
    }
    return chunks.filter(Boolean);
  }

  const TOTAL_ISLANDS = 6;
  const GRADE_LABELS = {
    1: '1–2年级', 2: '3–4年级', 3: '5–6年级',
    4: '7年级初一', 5: '8年级初二', 6: '9年级中考',
  };

  function allVocab() {
    const raw = (typeof window !== 'undefined' && Array.isArray(window.GA_PACK?.vocab) && window.GA_PACK.vocab.length >= 6)
      ? window.GA_PACK.vocab
      : FALLBACK_VOCAB;
    return raw.map((r) => ({ word: r[0], zh: r[1], emoji: r[2], grade: r[3], topic: r[4] || '综合' }));
  }

  function vocabForGrade(grade) {
    const list = allVocab();
    const sub = list.filter((v) => v.grade === grade);
    return sub.length >= 6 ? sub : list;
  }

  function loadSeen(tier, grade) {
    try {
      if (typeof localStorage === 'undefined') return new Set();
      const raw = localStorage.getItem(`iris_ga_seen_phonics_t${tier}_g${grade}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) { return new Set(); }
  }

  function recordSeen(tier, grade, key, poolLen) {
    try {
      if (typeof localStorage === 'undefined' || !key) return;
      const seen = loadSeen(tier, grade);
      seen.add(key);
      if (seen.size >= Math.max(1, poolLen - TOTAL_ISLANDS)) seen.clear();
      localStorage.setItem(`iris_ga_seen_phonics_t${tier}_g${grade}`, JSON.stringify(Array.from(seen)));
    } catch (_) {}
  }

  function buildDeck(tier, grade, rand) {
    const pool = vocabForGrade(grade);
    const seen = loadSeen(tier, grade);

    if (tier === 1) {
      const fresh = pool.filter((x) => !seen.has(x.word));
      const older = pool.filter((x) => seen.has(x.word));
      const picked = shuffle(fresh, rand).concat(shuffle(older, rand)).slice(0, TOTAL_ISLANDS);
      return picked.map((item, idx) => {
        const chunks = splitPhonicsChunks(item.word);
        const isLetterMode = item.word.length <= 5;
        let decoys;
        if (isLetterMode) {
          decoys = shuffle(['a', 'e', 'i', 'o', 'u', 's', 't', 'n', 'r', 'p', 'm', 'l'].filter((c) => !chunks.includes(c)), rand).slice(0, 2);
        } else {
          const decoySyllables = ['tion', 'ing', 'ment', 'er', 'al', 're', 'con', 'pro', 'un', 'ly', 'able', 'pre']
            .filter((s) => !chunks.includes(s));
          decoys = shuffle(decoySyllables, rand).slice(0, 2);
        }
        const letterPool = shuffle([...chunks, ...decoys], rand);
        return {
          ...item, islandIdx: idx, key: item.word, poolLen: pool.length,
          chunks, isLetterMode, letterPool,
          phonetic: chunks.join(' · '),
        };
      });
    }

    if (tier === 2) {
      // Mix curated phonics rhyme cards for Grades 1-2, and full graded vocabulary discrimination for all grades!
      const curated = (grade <= 2 && typeof window !== 'undefined' && Array.isArray(window.GA_PACK?.lv2))
        ? shuffle(window.GA_PACK.lv2, rand).slice(0, 3).map((x) => {
          const correct = x.options[x.answerIdx];
          const opts = shuffle(x.options, rand);
          return { ...x, key: x.zh, poolLen: pool.length, options: opts, answerIdx: opts.indexOf(correct) };
        })
        : [];
      const need = TOTAL_ISLANDS - curated.length;
      const fresh = pool.filter((x) => !seen.has(x.word));
      const older = pool.filter((x) => seen.has(x.word));
      const picked = shuffle(fresh, rand).concat(shuffle(older, rand)).slice(0, need);
      const vocabQs = picked.map((item) => {
        const decoys = shuffle(pool.filter((o) => o.word !== item.word && o.zh !== item.zh), rand).slice(0, 2);
        const opts = shuffle([item.word, decoys[0].word, decoys[1].word], rand);
        return {
          family: `${GRADE_LABELS[grade]} · ${item.topic}`,
          emoji: item.emoji,
          zh: `选出表示「${item.zh}」的英语单词`,
          en: `Pick the English word for "${item.zh}"`,
          key: item.word, poolLen: pool.length,
          options: opts, answerIdx: opts.indexOf(item.word),
          tipZh: `${item.word} = ${item.zh}（${item.topic} · 拼读拆解：${splitPhonicsChunks(item.word).join('-')}）！`,
          tipEn: `${item.word} means "${item.zh}" (${item.topic})!`,
        };
      });
      return shuffle([...curated, ...vocabQs], rand).map((q, idx) => ({ ...q, islandIdx: idx }));
    }

    // Tier 3: Context & Chinese-English meaning quest calibrated to exact grade
    const curatedLv3 = (grade <= 2 && typeof window !== 'undefined' && Array.isArray(window.GA_PACK?.lv3))
      ? shuffle(window.GA_PACK.lv3, rand).slice(0, 3).map((x) => {
        const correct = x.options[x.answerIdx];
        const opts = shuffle(x.options, rand);
        return { ...x, key: x.promptZh, poolLen: pool.length, options: opts, answerIdx: opts.indexOf(correct) };
      })
      : [];
    const need3 = TOTAL_ISLANDS - curatedLv3.length;
    const fresh3 = pool.filter((x) => !seen.has(x.word));
    const older3 = pool.filter((x) => seen.has(x.word));
    const picked3 = shuffle(fresh3, rand).concat(shuffle(older3, rand)).slice(0, need3);
    const ctxQs = picked3.map((item) => {
      const decoys = shuffle(pool.filter((o) => o.zh !== item.zh && o.word !== item.word), rand).slice(0, 2);
      const opts = shuffle([item.zh, decoys[0].zh, decoys[1].zh], rand);
      return {
        word: item.word,
        themeZh: `${GRADE_LABELS[grade]} · ${item.topic}`,
        themeEn: `G${grade} · ${item.topic}`,
        emoji: item.emoji,
        promptZh: `单词「${item.word}」在「${item.topic}」主题中的准确中文含义是？`,
        promptEn: `Meaning of "${item.word}" (${item.topic}):`,
        key: item.word, poolLen: pool.length,
        options: opts, answerIdx: opts.indexOf(item.zh),
        tipZh: `${item.word} 意为「${item.zh}」，音节拆分：${splitPhonicsChunks(item.word).join(' · ')}！`,
        tipEn: `"${item.word}" means "${item.zh}"!`,
      };
    });
    return shuffle([...curatedLv3, ...ctxQs], rand).map((q, idx) => ({ ...q, islandIdx: idx }));
  }

  function freshState(tier, grade, seed, rand) {
    const cleanTier = clamp(Number(tier) || 1, 1, 3);
    const cleanGrade = clamp(Number(grade) || 1, 1, 6);
    const deck = buildDeck(cleanTier, cleanGrade, rand);
    return {
      seed: Number(seed) || 1,
      tier: cleanTier,
      grade: cleanGrade,
      turn: 0,
      completed: 0,
      targetIslands: deck.length,
      score: 0,
      sails: 100,
      combo: 0,
      maxCombo: 0,
      mistakes: 0,
      maxMistakes: 4,
      deck,
      question: deck[0],
      builtLetters: [],
      usedIndices: [],
      ok: true,
      lastEvent: 'init',
      lastFeedbackKind: 'info',
      lastFeedbackZh:
        cleanTier === 1
          ? `当前为【${GRADE_LABELS[cleanGrade]}】词库：按自然拼读顺序点选字母/音节木块拼词！`
          : cleanTier === 2
            ? `当前为【${GRADE_LABELS[cleanGrade]}】词库：选出准确匹配的英语单词扬帆航行！`
            : `当前为【${GRADE_LABELS[cleanGrade]}】词库：读懂语境与主题，快速辨义闯关！`,
      lastFeedbackEn: `Grade ${GRADE_LABELS[cleanGrade]} deck ready — start your English voyage!`,
    };
  }

  function status(S) {
    if (S.sails <= 0 || S.mistakes >= S.maxMistakes) return 'lost';
    if (S.completed >= S.targetIslands) return 'won';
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
      { id: 'grade-5', type: 'grade' },
      { id: 'grade-6', type: 'grade' },
    ];
    if (status(S) !== 'playing') return out;
    const q = S.question;
    if (S.tier === 1) {
      for (let i = 0; i < q.letterPool.length; i++) {
        if (!S.usedIndices.includes(i) && S.builtLetters.length < q.chunks.length) {
          out.push({ id: `pick-letter-${i}`, type: 'letter', val: i });
        }
      }
      if (S.builtLetters.length > 0) out.push({ id: 'clear-letters', type: 'clear' });
      if (S.builtLetters.length === q.chunks.length) out.push({ id: 'sail-check', type: 'check' });
    } else {
      for (let i = 0; i < q.options.length; i++) {
        out.push({ id: `pick-opt-${i}`, type: 'opt', val: i });
      }
    }
    return out;
  }

  function applyOutcome(S, ok, okZh, okEn, badZh, badEn) {
    if (ok) {
      S.combo += 1;
      if (S.combo > S.maxCombo) S.maxCombo = S.combo;
      S.score += 100 + Math.min(S.combo, 5) * 20;
      recordSeen(S.tier, S.grade, S.question.key, S.question.poolLen || 100);
      S.completed += 1;
      S.lastEvent = 'island-clear';
      S.lastFeedbackKind = 'good';
      S.lastFeedbackZh = okZh;
      S.lastFeedbackEn = okEn;
      if (S.completed < S.targetIslands) {
        S.question = S.deck[S.completed];
        S.builtLetters = [];
        S.usedIndices = [];
      }
    } else {
      S.ok = false;
      S.combo = 0;
      S.mistakes += 1;
      S.sails = Math.max(0, S.sails - 25);
      S.builtLetters = [];
      S.usedIndices = [];
      S.lastEvent = 'island-miss';
      S.lastFeedbackKind = 'bad';
      S.lastFeedbackZh = badZh;
      S.lastFeedbackEn = badEn;
    }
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
    const q = S.question;

    if (S.tier === 1) {
      if (a.type === 'letter') {
        S.builtLetters.push(q.letterPool[a.val]);
        S.usedIndices.push(a.val);
        S.lastFeedbackKind = 'info';
        S.lastFeedbackZh = `已拼出「${S.builtLetters.join(' - ')}」${S.builtLetters.length === q.chunks.length ? '，点击扬帆核对吧！' : ''}`;
        S.lastFeedbackEn = `Built "${S.builtLetters.join('-')}"`;
        return;
      }
      if (a.type === 'clear') {
        S.builtLetters = [];
        S.usedIndices = [];
        S.lastFeedbackKind = 'info';
        S.lastFeedbackZh = '已清空拼词槽，重新按自然拼读顺序点选！';
        S.lastFeedbackEn = 'Cleared slots — blend again!';
        return;
      }
      if (a.type === 'check') {
        const spelled = S.builtLetters.join('');
        const ok = spelled === q.word;
        applyOutcome(
          S,
          ok,
          `拼读太棒啦！${q.word}（${q.phonetic}）= 「${q.zh}」，扬帆驶向下一座岛！`,
          `Awesome! ${q.word} = ${q.zh}!`,
          `差点就对啦！「${q.zh}」应拼作 ${q.chunks.join(' - ')} → ${q.word}！`,
          `Almost! "${q.zh}" spells ${q.chunks.join('-')} = ${q.word}.`
        );
        return;
      }
    } else if (a.type === 'opt') {
      const ok = a.val === q.answerIdx;
      const ans = q.options[q.answerIdx];
      applyOutcome(
        S,
        ok,
        `答对啦「${ans}」！${q.tipZh}`,
        `Correct "${ans}"! ${q.tipEn}`,
        `再试试看！正确答案是「${ans}」：${q.tipZh}`,
        `Try again! Answer is "${ans}": ${q.tipEn}`
      );
    }
  }

  window.GAME_RULES = {
    init(seed, tools) { return freshState(1, 1, seed, tools.rand); },
    actions,
    apply,
    status,
    ruleEvents(S, a) {
      if (S.tier === 1 && a.type === 'check') return [S.builtLetters.join('') === S.question.word ? 'K1:follow' : 'K1:violate'];
      if (S.tier === 2 && a.type === 'opt') return [a.val === S.question.answerIdx ? 'K2:follow' : 'K2:violate'];
      if (S.tier === 3 && a.type === 'opt') return [a.val === S.question.answerIdx ? 'K3:follow' : 'K3:violate'];
      return [];
    },
    env: {
      observe(S) {
        return {
          tier: S.tier, grade: S.grade, completed: S.completed, targetIslands: S.targetIslands,
          score: S.score, sails: S.sails, combo: S.combo,
          question: clone(S.question),
          builtLetters: S.builtLetters.slice(),
          usedIndices: S.usedIndices.slice(),
        };
      },
      task({ difficulty }, random) {
        return { tier: clamp((difficulty || 0) + 1, 1, 3), offset: 1 + Math.floor(random() * 97) };
      },
      setup(S, task) {
        let w = (S.seed ^ Math.imul(task.spec.offset || 1, 2654435761)) >>> 0;
        const rand = () => { w = (Math.imul(w, 1664525) + 1013904223) >>> 0; return w / 4294967296; };
        Object.assign(S, freshState(task.spec.tier || 1, 1, S.seed, rand));
      },
      verify(S) {
        const outcome = status(S);
        const stars = outcome !== 'won' ? 0 : S.mistakes === 0 ? 3 : S.mistakes <= 2 ? 2 : 1;
        return { success: outcome === 'won', outcome, score: S.score, metrics: { tier: S.tier, grade: S.grade, completed: S.completed, score: S.score, sails: S.sails, stars } };
      },
    },
  };
})();
