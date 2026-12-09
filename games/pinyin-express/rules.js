// Deterministic GAKernel rules engine for 🚂 Pinyin Magic Express (拼音魔法列车)
// 3 progressive tiers:
//   Lv.1 声母韵母拼读出发 (Couple initial locomotive + final carriage)
//   Lv.2 四声调过山车轨道 (Pick the right Mandarin tone roller-coaster track)
//   Lv.3 易混辨音与整体认读扳道岔 (Switch railway track for z/zh, c/ch, s/sh, n/l, in/ing, whole-read)
(() => {
  'use strict';

  const clone = (v) => JSON.parse(JSON.stringify(v));
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function shuffleWithRng(list, rand) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  const LV1_POOL = [
    { hanzi: '猫', emoji: '🐱', wordZh: '小猫', wordEn: 'Cat', initial: 'm', final: 'āo', full: 'māo', initPool: ['m', 'b', 'p', 'f'], finalPool: ['āo', 'ōu', 'ān', 'ā'] },
    { hanzi: '马', emoji: '🐴', wordZh: '小马', wordEn: 'Horse', initial: 'm', final: 'ǎ', full: 'mǎ', initPool: ['m', 'n', 'l', 'd'], finalPool: ['ǎ', 'ǒ', 'ě', 'ǔ'] },
    { hanzi: '兔', emoji: '🐰', wordZh: '白兔', wordEn: 'Rabbit', initial: 't', final: 'ù', full: 'tù', initPool: ['t', 'd', 'n', 'l'], finalPool: ['ù', 'à', 'ò', 'ì'] },
    { hanzi: '狗', emoji: '🐶', wordZh: '小狗', wordEn: 'Puppy', initial: 'g', final: 'ǒu', full: 'gǒu', initPool: ['g', 'k', 'h', 'd'], finalPool: ['ǒu', 'ǎo', 'ǔ', 'ǎn'] },
    { hanzi: '虎', emoji: '🐯', wordZh: '老虎', wordEn: 'Tiger', initial: 'h', final: 'ǔ', full: 'hǔ', initPool: ['h', 'f', 'g', 'k'], finalPool: ['ǔ', 'ǎ', 'ǒ', 'ǐ'] },
    { hanzi: '猪', emoji: '🐷', wordZh: '小猪', wordEn: 'Piglet', initial: 'zh', final: 'ū', full: 'zhū', initPool: ['zh', 'ch', 'sh', 'z'], finalPool: ['ū', 'ā', 'ē', 'ōu'] },
    { hanzi: '桃', emoji: '🍑', wordZh: '甜桃', wordEn: 'Peach', initial: 't', final: 'áo', full: 'táo', initPool: ['t', 'p', 'd', 'b'], finalPool: ['áo', 'óu', 'án', 'á'] },
    { hanzi: '梨', emoji: '🍐', wordZh: '香梨', wordEn: 'Pear', initial: 'l', final: 'í', full: 'lí', initPool: ['l', 'n', 'm', 't'], finalPool: ['í', 'ú', 'á', 'é'] },
    { hanzi: '车', emoji: '🚂', wordZh: '火车', wordEn: 'Train', initial: 'ch', final: 'ē', full: 'chē', initPool: ['ch', 'zh', 'sh', 'c'], finalPool: ['ē', 'ā', 'ū', 'āo'] },
    { hanzi: '山', emoji: '⛰️', wordZh: '高山', wordEn: 'Mountain', initial: 'sh', final: 'ān', full: 'shān', initPool: ['sh', 's', 'zh', 'ch'], finalPool: ['ān', 'āng', 'ā', 'ēn'] },
    { hanzi: '海', emoji: '🌊', wordZh: '大海', wordEn: 'Ocean', initial: 'h', final: 'ǎi', full: 'hǎi', initPool: ['h', 'k', 'g', 'f'], finalPool: ['ǎi', 'ěi', 'ǎo', 'ǎn'] },
    { hanzi: '风', emoji: '🍃', wordZh: '春风', wordEn: 'Wind', initial: 'f', final: 'ēng', full: 'fēng', initPool: ['f', 'h', 'p', 'm'], finalPool: ['ēng', 'ēn', 'āng', 'ōu'] },
  ];

  const LV2_POOL = [
    { hanzi: '妈', emoji: '👩', phraseZh: '温暖的妈妈', phraseEn: 'Mom (1st tone)', base: 'ma', tone: 1, marks: ['mā', 'má', 'mǎ', 'mà'], tipZh: '一声高高平又平，像小火车开在平直高架桥！', tipEn: '1st tone is high and flat like a smooth sky-bridge.' },
    { hanzi: '马', emoji: '🐴', phraseZh: '奔跑的小马', phraseEn: 'Horse (3rd tone)', base: 'ma', tone: 3, marks: ['mā', 'má', 'mǎ', 'mà'], tipZh: '三声先降再上扬，像过山车滑进山谷又冲上去！', tipEn: '3rd tone dips down then climbs back up.' },
    { hanzi: '糖', emoji: '🍬', phraseZh: '甜甜水果糖', phraseEn: 'Candy (2nd tone)', base: 'tang', tone: 2, marks: ['tāng', 'táng', 'tǎng', 'tàng'], tipZh: '二声从低往上扬，像小火车努力爬上阳光坡！', tipEn: '2nd tone rises briskly uphill.' },
    { hanzi: '树', emoji: '🌳', phraseZh: '茂密的大树', phraseEn: 'Tree (4th tone)', base: 'shu', tone: 4, marks: ['shū', 'shú', 'shǔ', 'shù'], tipZh: '四声干脆往下滑，像坐滑梯「嗖」地冲下来！', tipEn: '4th tone drops sharply like a slide.' },
    { hanzi: '书', emoji: '📖', phraseZh: '绘本故事书', phraseEn: 'Book (1st tone)', base: 'shu', tone: 1, marks: ['shū', 'shú', 'shǔ', 'shù'], tipZh: '一声稳稳平平走，读出「shū」的明亮高音！', tipEn: '1st tone stays bright and level.' },
    { hanzi: '竹', emoji: '🎋', phraseZh: '熊猫爱翠竹', phraseEn: 'Bamboo (2nd tone)', base: 'zhu', tone: 2, marks: ['zhū', 'zhú', 'zhǔ', 'zhù'], tipZh: '二声往上扬起，像拔节长高的青翠竹子！', tipEn: '2nd tone climbs upward like growing bamboo.' },
    { hanzi: '雨', emoji: '🌧️', phraseZh: '滴答小春雨', phraseEn: 'Rain (3rd tone)', base: 'yu', tone: 3, marks: ['yū', 'yú', 'yǔ', 'yù'], tipZh: '三声拐个弯儿，声调温柔先低后扬！', tipEn: '3rd tone makes a gentle V-shaped dip.' },
    { hanzi: '画', emoji: '🎨', phraseZh: '水彩图画本', phraseEn: 'Painting (4th tone)', base: 'hua', tone: 4, marks: ['huā', 'huá', 'huǎ', 'huà'], tipZh: '四声有力向下落，清脆读出「huà」！', tipEn: '4th tone falls decisively.' },
    { hanzi: '茶', emoji: '🍵', phraseZh: '清香茉莉茶', phraseEn: 'Tea (2nd tone)', base: 'cha', tone: 2, marks: ['chā', 'chá', 'chǎ', 'chà'], tipZh: '二声向上扬，像热茶升起的袅袅清香！', tipEn: '2nd tone rises like fragrant steam.' },
    { hanzi: '鸟', emoji: '🐦', phraseZh: '歌唱的小鸟', phraseEn: 'Bird (3rd tone)', base: 'niao', tone: 3, marks: ['niāo', 'niáo', 'niǎo', 'niào'], tipZh: '三声先弯下再飞起，像小鸟展翅划过弧线！', tipEn: '3rd tone swoops down and soars up.' },
  ];

  const LV3_POOL = [
    { hanzi: '狮', emoji: '🦁', wordZh: '雄狮（平翘舌辨音）', wordEn: 'Lion (sh vs s)', categoryZh: '平翘舌', categoryEn: 'Retroflex', options: ['shī', 'sī', 'xī'], answerIdx: 0, tipZh: '「shī」是翘舌音且是整体认读音节，舌尖要轻轻翘起来！', tipEn: '"shī" uses retroflex sh and is a whole-read syllable.' },
    { hanzi: '草', emoji: '🌿', wordZh: '青草（平翘舌辨音）', wordEn: 'Grass (c vs ch)', categoryZh: '平翘舌', categoryEn: 'Flat sibilant', options: ['chǎo', 'cǎo', 'zǎo'], answerIdx: 1, tipZh: '「cǎo」是平舌音 c，舌尖平平抵住上齿背轻轻送气。', tipEn: '"cǎo" uses flat sibilant c, not retroflex ch.' },
    { hanzi: '牛', emoji: '🐮', wordZh: '牛奶（鼻音 n / 边音 l）', wordEn: 'Cow/Milk (n vs l)', categoryZh: '鼻边音', categoryEn: 'Nasal n vs l', options: ['liú', 'niú', 'miú'], answerIdx: 1, tipZh: '「niú」是鼻音 n，发音时气流从鼻腔轻轻出来！', tipEn: '"niú" starts with nasal n, distinct from lateral l.' },
    { hanzi: '蓝', emoji: '💙', wordZh: '蓝天（边音 l / 鼻音 n）', wordEn: 'Blue Sky (l vs n)', categoryZh: '鼻边音', categoryEn: 'Lateral l vs n', options: ['nán', 'lán', 'láng'], answerIdx: 1, tipZh: '「lán」是边音 l 加前鼻音 an，舌头两边通气最清亮！', tipEn: '"lán" starts with lateral l and ends with front nasal -an.' },
    { hanzi: '星', emoji: '⭐', wordZh: '星星（前后鼻音）', wordEn: 'Star (ing vs in)', categoryZh: '前后鼻音', categoryEn: 'Back nasal -ing', options: ['xīn', 'xīng', 'shīng'], answerIdx: 1, tipZh: '「xīng」是后鼻音 -ing，声音在口腔后部共鸣更响亮！', tipEn: '"xīng" ends with back nasal -ing, not -in.' },
    { hanzi: '森', emoji: '🌲', wordZh: '森林（平翘舌+前鼻音）', wordEn: 'Forest (s+en)', categoryZh: '前后鼻音', categoryEn: 'Front nasal -en', options: ['sēng', 'shēn', 'sēn'], answerIdx: 2, tipZh: '「sēn」既是平舌音 s 又是前鼻音 -en，别和「僧 sēng」搞混啦！', tipEn: '"sēn" combines flat s with front nasal -en.' },
    { hanzi: '月', emoji: '🌙', wordZh: '月亮（整体认读音节）', wordEn: 'Moon (Whole-read yue)', categoryZh: '整体认读', categoryEn: 'Whole-read', options: ['yuè', 'yüè', 'yè'], answerIdx: 0, tipZh: '「yuè」是 16 个整体认读音节之一，ü 见 y 要去掉两点直接直呼！', tipEn: '"yuè" is a whole-read syllable; ü drops its two dots after y.' },
    { hanzi: '云', emoji: '☁️', wordZh: '白云（整体认读音节）', wordEn: 'Cloud (Whole-read yun)', categoryZh: '整体认读', categoryEn: 'Whole-read', options: ['yún', 'yín', 'wún'], answerIdx: 0, tipZh: '「yún」也是整体认读音节，一口气读准，不拆成 y-un 拼读。', tipEn: '"yún" is read as a whole syllable without splitting.' },
    { hanzi: '蜂', emoji: '🐝', wordZh: '蜜蜂（前后鼻音）', wordEn: 'Bee (eng vs en)', categoryZh: '前后鼻音', categoryEn: 'Back nasal -eng', options: ['fēn', 'fēng', 'hēng'], answerIdx: 1, tipZh: '「fēng」是后鼻音 -eng，记住蜜蜂「嗡嗡 fēng」响亮共鸣！', tipEn: '"fēng" uses back nasal -eng.' },
    { hanzi: '桌', emoji: '🪑', wordZh: '书桌（平翘舌辨音）', wordEn: 'Desk (zh vs z)', categoryZh: '平翘舌', categoryEn: 'Retroflex zh', options: ['zuō', 'zhuō', 'chōu'], answerIdx: 1, tipZh: '「zhuō」是翘舌音 zh，和「捉迷藏」的「捉」同音！', tipEn: '"zhuō" starts with retroflex zh.' },
  ];

  const TOTAL_STATIONS = 6;

  function loadSeenIds(tier) {
    try {
      if (typeof localStorage === 'undefined') return new Set();
      const raw = localStorage.getItem(`iris_ga_seen_pinyin_t${tier}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }

  function recordSeenId(tier, key) {
    try {
      if (typeof localStorage === 'undefined' || !key) return;
      const seen = loadSeenIds(tier);
      seen.add(key);
      const pool = getPool(tier);
      if (seen.size >= Math.max(1, pool.length - TOTAL_STATIONS)) {
        seen.clear();
      }
      localStorage.setItem(`iris_ga_seen_pinyin_t${tier}`, JSON.stringify(Array.from(seen)));
    } catch (_) {}
  }

  function getPool(tier) {
    const pack = typeof window !== 'undefined' ? window.GA_PACK : null;
    if (tier === 1) return (pack && Array.isArray(pack.lv1) && pack.lv1.length >= 6) ? pack.lv1 : LV1_POOL;
    if (tier === 2) return (pack && Array.isArray(pack.lv2) && pack.lv2.length >= 6) ? pack.lv2 : LV2_POOL;
    return (pack && Array.isArray(pack.lv3) && pack.lv3.length >= 6) ? pack.lv3 : LV3_POOL;
  }

  function buildDeck(tier, rand) {
    const src = getPool(tier);
    const seen = loadSeenIds(tier);
    const fresh = src.filter((item) => !seen.has(`${item.hanzi}_${item.full || item.tone || item.answerIdx}`));
    const older = src.filter((item) => seen.has(`${item.hanzi}_${item.full || item.tone || item.answerIdx}`));
    const ordered = shuffleWithRng(fresh, rand).concat(shuffleWithRng(older, rand));
    const picked = ordered.slice(0, TOTAL_STATIONS);
    return picked.map((item, idx) => {
      if (tier === 1) {
        return {
          ...item,
          stationIdx: idx,
          initChoices: shuffleWithRng(item.initPool, rand),
          finalChoices: shuffleWithRng(item.finalPool, rand),
        };
      }
      return { ...item, stationIdx: idx };
    });
  }

  function freshTierState(tier, seed, rand) {
    const cleanTier = clamp(Number(tier) || 1, 1, 3);
    const deck = buildDeck(cleanTier, rand);
    return {
      seed: Number(seed) || 1,
      tier: cleanTier,
      turn: 0,
      completed: 0,
      targetStations: TOTAL_STATIONS,
      score: 0,
      energy: 100,
      combo: 0,
      maxCombo: 0,
      mistakes: 0,
      maxMistakes: 4,
      deck,
      question: deck[0],
      selectedInit: null,
      selectedFinal: null,
      selectedTone: null,
      ok: true,
      lastEvent: 'init',
      lastFeedbackKind: 'info',
      lastFeedbackZh:
        cleanTier === 1
          ? '选出正确的声母车头和韵母车厢，鸣笛发车吧！'
          : cleanTier === 2
            ? '听一听声调滑轨，为小火车铺上正确的四声过山车轨道！'
            : '列车驶近岔道口，快辨清声韵母扳动正确道岔！',
      lastFeedbackEn:
        cleanTier === 1
          ? 'Couple the matching initial engine and final carriage, then depart!'
          : cleanTier === 2
            ? 'Listen and lay the matching Mandarin 4-tone roller-coaster track!'
            : 'Switch the railway junction to the exact Pinyin spelling!',
    };
  }

  function status(S) {
    if (S.energy <= 0 || S.mistakes >= S.maxMistakes) return 'lost';
    if (S.completed >= S.targetStations) return 'won';
    return 'playing';
  }

  function actions(S) {
    const out = [
      { id: 'tier-1', type: 'tier' },
      { id: 'tier-2', type: 'tier' },
      { id: 'tier-3', type: 'tier' },
    ];
    if (status(S) !== 'playing') return out;
    const q = S.question;
    if (S.tier === 1) {
      for (let i = 0; i < q.initChoices.length; i++) {
        out.push({ id: `pick-init-${i}`, type: 'init', val: i });
      }
      for (let i = 0; i < q.finalChoices.length; i++) {
        out.push({ id: `pick-final-${i}`, type: 'final', val: i });
      }
      if (S.selectedInit !== null && S.selectedFinal !== null) {
        out.push({ id: 'depart', type: 'depart' });
      }
    } else if (S.tier === 2) {
      for (let t = 1; t <= 4; t++) {
        out.push({ id: `pick-tone-${t}`, type: 'tone', val: t });
      }
    } else {
      for (let i = 0; i < q.options.length; i++) {
        out.push({ id: `switch-${i}`, type: 'switch', val: i });
      }
    }
    return out;
  }

  function applyAnswer(S, correct, okZh, okEn, badZh, badEn) {
    if (correct) {
      S.combo += 1;
      if (S.combo > S.maxCombo) S.maxCombo = S.combo;
      S.score += 100 + Math.min(S.combo, 5) * 20;
      if (S.question) {
        recordSeenId(S.tier, `${S.question.hanzi}_${S.question.full || S.question.tone || S.question.answerIdx}`);
      }
      S.completed += 1;
      S.lastEvent = 'station-clear';
      S.lastFeedbackKind = 'good';
      S.lastFeedbackZh = okZh;
      S.lastFeedbackEn = okEn;
      if (S.completed < S.targetStations) {
        S.question = S.deck[S.completed];
        S.selectedInit = null;
        S.selectedFinal = null;
        S.selectedTone = null;
      }
    } else {
      S.ok = false;
      S.combo = 0;
      S.mistakes += 1;
      S.energy = Math.max(0, S.energy - 25);
      S.lastEvent = 'station-miss';
      S.lastFeedbackKind = 'bad';
      S.lastFeedbackZh = badZh;
      S.lastFeedbackEn = badEn;
    }
  }

  function apply(S, a, tools) {
    S.ok = true;
    S.lastEvent = a.id;

    if (a.type === 'tier') {
      const nextTier = Number(a.id.slice(-1));
      Object.assign(S, freshTierState(nextTier, S.seed, tools.rand));
      S.lastEvent = a.id;
      return;
    }

    S.turn += 1;
    const q = S.question;

    if (S.tier === 1) {
      if (a.type === 'init') {
        S.selectedInit = a.val;
        S.lastFeedbackKind = 'info';
        S.lastFeedbackZh = `已挂上声母车头「${q.initChoices[a.val]}」，再挑好韵母车厢就能鸣笛出发！`;
        S.lastFeedbackEn = `Coupled initial "${q.initChoices[a.val]}". Now pick the final carriage!`;
        return;
      }
      if (a.type === 'final') {
        S.selectedFinal = a.val;
        S.lastFeedbackKind = 'info';
        S.lastFeedbackZh = `已挂好韵母车厢「${q.finalChoices[a.val]}」，点击「鸣笛发车」驶向下一站！`;
        S.lastFeedbackEn = `Coupled final "${q.finalChoices[a.val]}". Tap Depart!`;
        return;
      }
      if (a.type === 'depart') {
        const chosenInit = q.initChoices[S.selectedInit];
        const chosenFinal = q.finalChoices[S.selectedFinal];
        const ok = chosenInit === q.initial && chosenFinal === q.final;
        applyAnswer(
          S,
          ok,
          `太棒啦！${q.initial} + ${q.final} → ${q.full}（${q.wordZh}），小火车欢快进站！`,
          `Awesome! ${q.initial} + ${q.final} = ${q.full} (${q.wordEn})!`,
          `再听听看！「${q.wordZh}」应拼成 ${q.initial} + ${q.final} → ${q.full} 哦！`,
          `Try again! "${q.wordEn}" spells ${q.initial} + ${q.final} = ${q.full}.`
        );
        return;
      }
    }

    if (S.tier === 2 && a.type === 'tone') {
      S.selectedTone = a.val;
      const ok = a.val === q.tone;
      applyAnswer(
        S,
        ok,
        `过山车完美飞跃！「${q.hanzi}」读作 ${q.marks[q.tone - 1]}——${q.tipZh}`,
        `Smooth ride! "${q.hanzi}" is ${q.marks[q.tone - 1]} — ${q.tipEn}`,
        `轨道坡度差一点点！「${q.phraseZh}」应该走第 ${q.tone} 声轨道（${q.marks[q.tone - 1]}）。`,
        `Almost! "${q.phraseEn}" rides tone ${q.tone} (${q.marks[q.tone - 1]}).`
      );
      return;
    }

    if (S.tier === 3 && a.type === 'switch') {
      const ok = a.val === q.answerIdx;
      applyAnswer(
        S,
        ok,
        `道岔扳对啦！「${q.hanzi}」读作 ${q.options[q.answerIdx]}。${q.tipZh}`,
        `Track switched! "${q.hanzi}" is ${q.options[q.answerIdx]}. ${q.tipEn}`,
        `差点走岔路！正确答案是「${q.options[q.answerIdx]}」：${q.tipZh}`,
        `Wrong track! Exact Pinyin is "${q.options[q.answerIdx]}": ${q.tipEn}`
      );
    }
  }

  window.GAME_RULES = {
    init(seed, tools) {
      return freshTierState(1, seed, tools.rand);
    },
    actions,
    apply,
    status,
    ruleEvents(S, a) {
      if (S.tier === 1 && a.type === 'depart') {
        const q = S.question;
        const ok = q && q.initChoices[S.selectedInit] === q.initial && q.finalChoices[S.selectedFinal] === q.final;
        return [ok ? 'K1:follow' : 'K1:violate'];
      }
      if (S.tier === 2 && a.type === 'tone') {
        return [a.val === S.question.tone ? 'K2:follow' : 'K2:violate'];
      }
      if (S.tier === 3 && a.type === 'switch') {
        return [a.val === S.question.answerIdx ? 'K3:follow' : 'K3:violate'];
      }
      return [];
    },
    env: {
      observe(S) {
        return {
          tier: S.tier,
          completed: S.completed,
          targetStations: S.targetStations,
          score: S.score,
          energy: S.energy,
          combo: S.combo,
          question: clone(S.question),
          selectedInit: S.selectedInit,
          selectedFinal: S.selectedFinal,
          selectedTone: S.selectedTone,
        };
      },
      task({ difficulty }, random) {
        return { tier: clamp((difficulty || 0) + 1, 1, 3), offset: 1 + Math.floor(random() * 97) };
      },
      setup(S, task) {
        let w = (S.seed ^ Math.imul(task.spec.offset || 1, 2654435761)) >>> 0;
        const rand = () => {
          w = (Math.imul(w, 1664525) + 1013904223) >>> 0;
          return w / 4294967296;
        };
        Object.assign(S, freshTierState(task.spec.tier || 1, S.seed, rand));
      },
      verify(S) {
        const outcome = status(S);
        const stars = outcome !== 'won' ? 0 : S.mistakes === 0 ? 3 : S.mistakes <= 2 ? 2 : 1;
        return {
          success: outcome === 'won',
          outcome,
          score: S.score,
          metrics: { tier: S.tier, completed: S.completed, score: S.score, energy: S.energy, stars },
        };
      },
    },
  };
})();
