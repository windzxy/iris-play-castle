// Deterministic GAKernel rules engine for 🧱 Hanzi Block Workshop (汉字积木工坊)
// 3 progressive tiers:
//   Lv.1 象形偏旁寻宝 (Snap semantic radical + base component into a compound Hanzi)
//   Lv.2 形声字魔方家族 (Distinguish phono-semantic family siblings by semantic radical)
//   Lv.3 活字印刷辨字与成语 (Pick exact homophone / look-alike / idiom block in sentence context)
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

  // Lv.1: Radical + Base -> Target Hanzi
  const LV1_POOL = [
    { target: '海', pinyin: 'hǎi', emoji: '🌊', base: '每', layout: 'lr', answer: '氵', radHintZh: '三点水（和水有关）', clueZh: '广阔的大海，每天涌动着无数水波！', clueEn: 'Vast ocean waves — needs the Water radical!', options: [{ rad: '氵', tagZh: '水', tagEn: 'Water' }, { rad: '火', tagZh: '火', tagEn: 'Fire' }, { rad: '木', tagZh: '木', tagEn: 'Wood' }, { rad: '山', tagZh: '山', tagEn: 'Hill' }], tipZh: '氵（三点水）+ 每 = 海，和水有关的字常常带三点水！', tipEn: 'Water (氵) + 每 forms 海 (ocean)!' },
    { target: '明', pinyin: 'míng', emoji: '✨', base: '月', layout: 'lr', answer: '日', radHintZh: '太阳', clueZh: '太阳和月亮同时照耀，世界一片光明！', clueEn: 'Sun + Moon shining together means Bright!', options: [{ rad: '日', tagZh: '太阳', tagEn: 'Sun' }, { rad: '口', tagZh: '嘴巴', tagEn: 'Mouth' }, { rad: '木', tagZh: '树木', tagEn: 'Tree' }, { rad: '氵', tagZh: '水流', tagEn: 'Water' }], tipZh: '日 + 月 = 明，这是经典的会意字！', tipEn: 'Sun (日) + Moon (月) = 明 (bright)!' },
    { target: '休', pinyin: 'xiū', emoji: '🌳', base: '木', layout: 'lr', answer: '亻', radHintZh: '单人旁', clueZh: '一个人靠在大树旁边乘凉休息！', clueEn: 'A person leaning by a tree to Rest!', options: [{ rad: '亻', tagZh: '人', tagEn: 'Person' }, { rad: '氵', tagZh: '水', tagEn: 'Water' }, { rad: '火', tagZh: '火', tagEn: 'Fire' }, { rad: '口', tagZh: '口', tagEn: 'Mouth' }], tipZh: '亻（人）+ 木（树）= 休，人在树下休息真惬意！', tipEn: 'Person (亻) + Tree (木) = 休 (rest)!' },
    { target: '林', pinyin: 'lín', emoji: '🌲', base: '木', layout: 'lr', answer: '木', radHintZh: '木字旁', clueZh: '两棵大树肩并肩站在一起，变成小树林！', clueEn: 'Two trees standing side by side make a Woods!', options: [{ rad: '木', tagZh: '树', tagEn: 'Tree' }, { rad: '火', tagZh: '火', tagEn: 'Fire' }, { rad: '土', tagZh: '土', tagEn: 'Earth' }, { rad: '日', tagZh: '日', tagEn: 'Sun' }], tipZh: '双木成「林」，三木成「森」！', tipEn: 'Two trees (木+木) build 林 (woods)!' },
    { target: '好', pinyin: 'hǎo', emoji: '💛', base: '子', layout: 'lr', answer: '女', radHintZh: '女字旁', clueZh: '妈妈温柔抱着小宝宝，象征美好与幸福！', clueEn: 'Mother holding child symbolizes Good!', options: [{ rad: '女', tagZh: '妈妈', tagEn: 'Woman' }, { rad: '氵', tagZh: '水流', tagEn: 'Water' }, { rad: '木', tagZh: '树木', tagEn: 'Wood' }, { rad: '石', tagZh: '石头', tagEn: 'Stone' }], tipZh: '女 + 子 = 好，古人觉得母子平安最美好！', tipEn: 'Woman (女) + Child (子) = 好 (good)!' },
    { target: '秋', pinyin: 'qiū', emoji: '🌾', base: '火', layout: 'lr', answer: '禾', radHintZh: '禾木旁（庄稼）', clueZh: '金黄庄稼成熟得像温暖阳光火焰，就是秋天！', clueEn: 'Golden grain ripening like fire marks Autumn!', options: [{ rad: '禾', tagZh: '庄稼', tagEn: 'Grain' }, { rad: '氵', tagZh: '水流', tagEn: 'Water' }, { rad: '讠', tagZh: '说话', tagEn: 'Speech' }, { rad: '亻', tagZh: '人物', tagEn: 'Person' }], tipZh: '禾（谷物）+ 火（成熟金黄）= 秋！', tipEn: 'Grain (禾) + Fire (火) = 秋 (autumn)!' },
    { target: '泪', pinyin: 'lèi', emoji: '💧', base: '目', layout: 'lr', answer: '氵', radHintZh: '三点水', clueZh: '从眼睛（目）里轻轻落下的水滴！', clueEn: 'Water drops falling from an Eye (目) = Tear!', options: [{ rad: '氵', tagZh: '水滴', tagEn: 'Water' }, { rad: '木', tagZh: '树木', tagEn: 'Tree' }, { rad: '火', tagZh: '火焰', tagEn: 'Fire' }, { rad: '土', tagZh: '泥土', tagEn: 'Soil' }], tipZh: '氵（水）+ 目（眼睛）= 泪，是不是一眼就记住啦？', tipEn: 'Water (氵) + Eye (目) = 泪 (tear)!' },
    { target: '话', pinyin: 'huà', emoji: '💬', base: '舌', layout: 'lr', answer: '讠', radHintZh: '言字旁（语言）', clueZh: '动一动舌头，说出礼貌动听的话语！', clueEn: 'Speech + Tongue makes Spoken Words!', options: [{ rad: '讠', tagZh: '语言', tagEn: 'Speech' }, { rad: '氵', tagZh: '水流', tagEn: 'Water' }, { rad: '木', tagZh: '木头', tagEn: 'Wood' }, { rad: '扌', tagZh: '小手', tagEn: 'Hand' }], tipZh: '讠（言字旁）+ 舌 = 话，和说话有关的字常带讠！', tipEn: 'Speech (讠) + Tongue (舌) = 话 (words)!' },
    { target: '鲜', pinyin: 'xiān', emoji: '🐟', base: '羊', layout: 'lr', answer: '鱼', radHintZh: '鱼字旁', clueZh: '肥美的鱼和嫩嫩的羊炖在一起，味道最鲜！', clueEn: 'Fish + Lamb together taste Fresh & Delicious!', options: [{ rad: '鱼', tagZh: '鱼儿', tagEn: 'Fish' }, { rad: '木', tagZh: '树木', tagEn: 'Tree' }, { rad: '日', tagZh: '太阳', tagEn: 'Sun' }, { rad: '火', tagZh: '火焰', tagEn: 'Fire' }], tipZh: '鱼 + 羊 = 鲜，古人造字真有生活智慧！', tipEn: 'Fish (鱼) + Lamb (羊) = 鲜 (fresh)!' },
    { target: '江', pinyin: 'jiāng', emoji: '🏞️', base: '工', layout: 'lr', answer: '氵', radHintZh: '三点水', clueZh: '滚滚向东流的大江大河，比如长江！', clueEn: 'A mighty flowing River like the Yangtze!', options: [{ rad: '氵', tagZh: '水流', tagEn: 'Water' }, { rad: '火', tagZh: '火焰', tagEn: 'Fire' }, { rad: '口', tagZh: '嘴巴', tagEn: 'Mouth' }, { rad: '女', tagZh: '女性', tagEn: 'Woman' }], tipZh: '氵（水）+ 工 = 江，江河湖海都有三点水！', tipEn: 'Water (氵) + 工 = 江 (river)!' },
  ];

  // Lv.2: Phono-semantic family cube (声旁家族形旁表意)
  const LV2_POOL = [
    { stem: '青', familyZh: '「青」字魔方家族', familyEn: '"青" Phonetic Family', target: '晴', pinyin: 'qíng', emoji: '☀️', clueZh: '太阳高高挂，万里无云的晴天！', clueEn: 'Sunny sky with bright Sun!', answer: '日', options: [{ rad: '日', meaningZh: '太阳', meaningEn: 'Sun' }, { rad: '氵', meaningZh: '水流', meaningEn: 'Water' }, { rad: '讠', meaningZh: '说话', meaningEn: 'Speech' }, { rad: '忄', meaningZh: '心情', meaningEn: 'Heart' }], tipZh: '日（太阳）+ 青 = 晴（晴朗）；形旁表意、声旁表音！', tipEn: 'Sun (日) + 青 = 晴 (sunny)!' },
    { stem: '青', familyZh: '「青」字魔方家族', familyEn: '"青" Phonetic Family', target: '清', pinyin: 'qīng', emoji: '🏞️', clueZh: '小溪流水清澈见底！', clueEn: 'Crystal-clear running Water!', answer: '氵', options: [{ rad: '氵', meaningZh: '水流', meaningEn: 'Water' }, { rad: '日', meaningZh: '太阳', meaningEn: 'Sun' }, { rad: '虫', meaningZh: '昆虫', meaningEn: 'Insect' }, { rad: '忄', meaningZh: '心情', meaningEn: 'Heart' }], tipZh: '氵（水）+ 青 = 清（清澈），水清才带三点水！', tipEn: 'Water (氵) + 青 = 清 (clear)!' },
    { stem: '青', familyZh: '「青」字魔方家族', familyEn: '"青" Phonetic Family', target: '请', pinyin: 'qǐng', emoji: '🙏', clueZh: '说话要有礼貌：「请进、请坐！」', clueEn: 'Polite Speech: "Please come in!"', answer: '讠', options: [{ rad: '讠', meaningZh: '语言', meaningEn: 'Speech' }, { rad: '日', meaningZh: '太阳', meaningEn: 'Sun' }, { rad: '氵', meaningZh: '水流', meaningEn: 'Water' }, { rad: '目', meaningZh: '眼睛', meaningEn: 'Eye' }], tipZh: '讠（言字旁）+ 青 = 请，礼貌邀请要用语言！', tipEn: 'Speech (讠) + 青 = 请 (please/invite)!' },
    { stem: '包', familyZh: '「包」字魔方家族', familyEn: '"包" Phonetic Family', target: '跑', pinyin: 'pǎo', emoji: '🏃', clueZh: '在操场上迈开双脚飞快奔跑！', clueEn: 'Running fast with your Feet!', answer: '⻊', options: [{ rad: '⻊', meaningZh: '双脚', meaningEn: 'Foot' }, { rad: '扌', meaningZh: '小手', meaningEn: 'Hand' }, { rad: '氵', meaningZh: '水流', meaningEn: 'Water' }, { rad: '饣', meaningZh: '食物', meaningEn: 'Food' }], tipZh: '⻊（足字旁）+ 包 = 跑，跑跳都离不开双脚！', tipEn: 'Foot (⻊) + 包 = 跑 (run)!' },
    { stem: '包', familyZh: '「包」字魔方家族', familyEn: '"包" Phonetic Family', target: '抱', pinyin: 'bào', emoji: '🤗', clueZh: '伸出双手给家人一个大大的拥抱！', clueEn: 'Warm Hug with both Hands!', answer: '扌', options: [{ rad: '扌', meaningZh: '双手', meaningEn: 'Hand' }, { rad: '⻊', meaningZh: '双脚', meaningEn: 'Foot' }, { rad: '氵', meaningZh: '水流', meaningEn: 'Water' }, { rad: '火', meaningZh: '火焰', meaningEn: 'Fire' }], tipZh: '扌（提手旁）+ 包 = 抱，拥抱要伸出双手！', tipEn: 'Hand (扌) + 包 = 抱 (hug)!' },
    { stem: '包', familyZh: '「包」字魔方家族', familyEn: '"包" Phonetic Family', target: '饱', pinyin: 'bǎo', emoji: '🍚', clueZh: '香喷喷的饭菜吃得肚皮圆滚滚，真饱！', clueEn: 'Full belly after delicious Food!', answer: '饣', options: [{ rad: '饣', meaningZh: '食物', meaningEn: 'Food' }, { rad: '扌', meaningZh: '双手', meaningEn: 'Hand' }, { rad: '氵', meaningZh: '水流', meaningEn: 'Water' }, { rad: '⻊', meaningZh: '双脚', meaningEn: 'Foot' }], tipZh: '饣（食字旁）+ 包 = 饱，吃饱饭和食物有关！', tipEn: 'Food (饣) + 包 = 饱 (full)!' },
    { stem: '马', familyZh: '「马」字魔方家族', familyEn: '"马" Phonetic Family', target: '蚂', pinyin: 'mǎ', emoji: '🐜', clueZh: '勤劳搬运食物的小小蚂蚁！', clueEn: 'A tiny hard-working Ant (Insect)!', answer: '虫', options: [{ rad: '虫', meaningZh: '昆虫', meaningEn: 'Insect' }, { rad: '女', meaningZh: '妈妈', meaningEn: 'Woman' }, { rad: '口', meaningZh: '嘴巴', meaningEn: 'Mouth' }, { rad: '木', meaningZh: '树木', meaningEn: 'Tree' }], tipZh: '虫（虫字旁）+ 马 = 蚂（蚂蚁），小昆虫常带虫字旁！', tipEn: 'Insect (虫) + 马 = 蚂 (ant)!' },
    { stem: '羊', familyZh: '「羊」字魔方家族', familyEn: '"羊" Phonetic Family', target: '洋', pinyin: 'yáng', emoji: '🐋', clueZh: '比大海还要辽阔的太平洋！', clueEn: 'The vast Pacific Ocean!', answer: '氵', options: [{ rad: '氵', meaningZh: '水流', meaningEn: 'Water' }, { rad: '木', meaningZh: '树木', meaningEn: 'Tree' }, { rad: '日', meaningZh: '太阳', meaningEn: 'Sun' }, { rad: '火', meaningZh: '火焰', meaningEn: 'Fire' }], tipZh: '氵（水）+ 羊 = 洋（海洋），形旁表水、声旁读 yáng！', tipEn: 'Water (氵) + 羊 = 洋 (ocean)!' },
    { stem: '方', familyZh: '「方」字魔方家族', familyEn: '"方" Phonetic Family', target: '访', pinyin: 'fǎng', emoji: '🏡', clueZh: '登门拜访好朋友，聊聊天问声好！', clueEn: 'Visit a friend and chat warmly!', answer: '讠', options: [{ rad: '讠', meaningZh: '语言', meaningEn: 'Speech' }, { rad: '户', meaningZh: '门户', meaningEn: 'Door' }, { rad: '氵', meaningZh: '水流', meaningEn: 'Water' }, { rad: '木', meaningZh: '树木', meaningEn: 'Tree' }], tipZh: '讠（言字旁）+ 方 = 访（拜访、访问）！', tipEn: 'Speech (讠) + 方 = 访 (visit)!' },
  ];

  // Lv.3: Movable-type homophones & idioms in sentence context
  const LV3_POOL = [
    {
      badgeZh: '同音字辨析', badgeEn: 'Homophone', emoji: '🎡',
      before: '明天我们', after: '一起去公园玩吧！',
      enSentence: 'Let us play in the park AGAIN tomorrow!',
      options: ['再', '在', '载'], answerIdx: 0,
      tipZh: '「再」表示又一次（再见、再来）；「在」表示地点或正在！',
      tipEn: '"再" means again; "在" means at/in.',
    },
    {
      badgeZh: '同音字辨析', badgeEn: 'Homophone', emoji: '✏️',
      before: '放学回家先认真写', after: '业。',
      enSentence: 'Finish your homework carefully after school.',
      options: ['做', '作', '坐'], answerIdx: 1,
      tipZh: '「作业、作文、作品」用单人旁的「作」；「做事、做饭」用「做」！',
      tipEn: 'Homework is 作业 (作), while to make/do is 做.',
    },
    {
      badgeZh: '形近字火眼金睛', badgeEn: 'Look-alike', emoji: '🎒',
      before: '自', after: '的书包要自己整理好！',
      enSentence: 'Pack your OWN schoolbag neatly!',
      options: ['已', '己', '巳'], answerIdx: 1,
      tipZh: '口诀记牢：张口「己（自己）」，半口「已（已经）」，封口「巳」！',
      tipEn: '自己 (self) uses open-top 己, not half-closed 已.',
    },
    {
      badgeZh: '成语活字印刷', badgeEn: 'Idiom', emoji: '🐉',
      before: '添上这一笔，真是画龙点', after: '！',
      enSentence: 'That final stroke is the finishing touch (dots the dragon\'s eye)!',
      options: ['晴', '睛', '清'], answerIdx: 1,
      tipZh: '「睛」是目字旁表示眼睛，画龙点睛点的是龙的眼睛，不是晴天哦！',
      tipEn: '睛 has the Eye radical (目): dotting the dragon\'s eye!',
    },
    {
      badgeZh: '同音字辨析', badgeEn: 'Homophone', emoji: '☂️',
      before: '乌云来了，出门记得', after: '上小雨伞。',
      enSentence: 'Dark clouds! Remember to BRING an umbrella.',
      options: ['戴', '带', '代'], answerIdx: 1,
      tipZh: '「带」是随身携带（带伞、带书）；「戴」是穿戴在头颈手上（戴帽子）！',
      tipEn: '带 means carry/bring; 戴 means wear on head/neck/hands.',
    },
    {
      badgeZh: '形声字语境', badgeEn: 'Context', emoji: '😊',
      before: '周末去草原放风筝，心', after: '真愉快！',
      enSentence: 'Flying kites on the meadow puts us in a great MOOD!',
      options: ['晴', '情', '请'], answerIdx: 1,
      tipZh: '心情和内心感受有关，所以是竖心旁（忄）的「情」！',
      tipEn: 'Mood (心情) uses the Heart radical 忄 in 情.',
    },
    {
      badgeZh: '成语活字印刷', badgeEn: 'Idiom', emoji: '🐸',
      before: '多读好书看世界，不做井底之', after: '。',
      enSentence: 'Read widely — don\'t be a FROG at the bottom of a well.',
      options: ['娃', '蛙', '洼'], answerIdx: 1,
      tipZh: '青蛙是小动物带虫字旁「蛙」；洋娃娃带女字旁「娃」！',
      tipEn: 'Frog is 蛙 (insect/critter radical 虫), not doll 娃.',
    },
    {
      badgeZh: '同音字辨析', badgeEn: 'Homophone', emoji: '🌕',
      before: '中秋的月亮像一个又大又', after: '的玉盘。',
      enSentence: 'The Mid-Autumn moon looks big and ROUND like a jade plate.',
      options: ['园', '圆', '元'], answerIdx: 1,
      tipZh: '形状圆滚滚用「圆」（圆形）；花草游乐场所用「园」（公园、校园）！',
      tipEn: '圆 means round; 园 means park/garden.',
    },
    {
      badgeZh: '成语活字印刷', badgeEn: 'Idiom', emoji: '🐰',
      before: '要勤劳努力，不能守株待', after: '。',
      enSentence: 'Work hard — don\'t just wait by a tree stump for a RABBIT.',
      options: ['免', '兔', '象'], answerIdx: 1,
      tipZh: '「兔」字右下角有一点，就像小兔子毛茸茸的短尾巴！',
      tipEn: '兔 (rabbit) has the little dot tail, unlike 免!',
    },
  ];

  const TOTAL_PUZZLES = 6;

  function getPool(tier) {
    const pack = typeof window !== 'undefined' ? window.GA_PACK : null;
    if (tier === 1) return (pack && Array.isArray(pack.lv1) && pack.lv1.length >= 6) ? pack.lv1 : LV1_POOL;
    if (tier === 2) return (pack && Array.isArray(pack.lv2) && pack.lv2.length >= 6) ? pack.lv2 : LV2_POOL;
    return (pack && Array.isArray(pack.lv3) && pack.lv3.length >= 6) ? pack.lv3 : LV3_POOL;
  }

  function loadSeenIds(tier) {
    try {
      if (typeof localStorage === 'undefined') return new Set();
      const raw = localStorage.getItem(`iris_ga_seen_hanzi_t${tier}`);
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
      if (seen.size >= Math.max(1, pool.length - TOTAL_PUZZLES)) {
        seen.clear();
      }
      localStorage.setItem(`iris_ga_seen_hanzi_t${tier}`, JSON.stringify(Array.from(seen)));
    } catch (_) {}
  }

  function itemKey(item) {
    return item.target || `${item.before}_${item.answerIdx}`;
  }

  function buildDeck(tier, rand) {
    const src = getPool(tier);
    const seen = loadSeenIds(tier);
    const fresh = src.filter((item) => !seen.has(itemKey(item)));
    const older = src.filter((item) => seen.has(itemKey(item)));
    const ordered = shuffleWithRng(fresh, rand).concat(shuffleWithRng(older, rand));
    const picked = ordered.slice(0, TOTAL_PUZZLES);
    return picked.map((item, idx) => {
      if (tier === 1 || tier === 2) {
        const shuffledOpts = shuffleWithRng(item.options, rand);
        const answerIdx = shuffledOpts.findIndex((o) => o.rad === item.answer);
        return { ...item, puzzleIdx: idx, options: shuffledOpts, answerIdx };
      }
      return { ...item, puzzleIdx: idx };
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
      targetPuzzles: TOTAL_PUZZLES,
      score: 0,
      ink: 100,
      combo: 0,
      maxCombo: 0,
      mistakes: 0,
      maxMistakes: 4,
      deck,
      question: deck[0],
      lastStampedChar: null,
      ok: true,
      lastEvent: 'init',
      lastFeedbackKind: 'info',
      lastFeedbackZh:
        cleanTier === 1
          ? '读一读线索，挑选正确的偏旁木块拼出新汉字！'
          : cleanTier === 2
            ? '记住「形旁表意、声旁表音」，为魔方家族选对偏旁！'
            : '化身小小活字印刷师，把唯一正确的汉字木块嵌入句子空位！',
      lastFeedbackEn:
        cleanTier === 1
          ? 'Read the clue and snap the matching radical block to craft the character!'
          : cleanTier === 2
            ? 'Use semantic radicals to distinguish phonetic family siblings!'
            : 'Place the exact movable-type character block into the sentence!',
    };
  }

  function status(S) {
    if (S.ink <= 0 || S.mistakes >= S.maxMistakes) return 'lost';
    if (S.completed >= S.targetPuzzles) return 'won';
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
    for (let i = 0; i < q.options.length; i++) {
      out.push({ id: `pick-opt-${i}`, type: 'opt', val: i });
    }
    return out;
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
    if (a.type === 'opt') {
      const q = S.question;
      const ok = a.val === q.answerIdx;
      if (ok) {
        S.combo += 1;
        if (S.combo > S.maxCombo) S.maxCombo = S.combo;
        S.score += 100 + Math.min(S.combo, 5) * 20;
        recordSeenId(S.tier, itemKey(q));
        S.completed += 1;
        S.lastStampedChar = S.tier === 3 ? q.options[q.answerIdx] : q.target;
        S.lastEvent = 'stamp-ok';
        S.lastFeedbackKind = 'good';
        S.lastFeedbackZh = `印章盖成！${q.tipZh}`;
        S.lastFeedbackEn = `Stamped! ${q.tipEn}`;
        if (S.completed < S.targetPuzzles) {
          S.question = S.deck[S.completed];
        }
      } else {
        S.ok = false;
        S.combo = 0;
        S.mistakes += 1;
        S.ink = Math.max(0, S.ink - 25);
        S.lastEvent = 'stamp-miss';
        S.lastFeedbackKind = 'bad';
        S.lastFeedbackZh = `木块不太合拍哦，再想想含义！提示：${q.tipZh}`;
        S.lastFeedbackEn = `Not quite — hint: ${q.tipEn}`;
      }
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
      if (a.type === 'opt') {
        const k = S.tier === 1 ? 'K1' : S.tier === 2 ? 'K2' : 'K3';
        return [a.val === S.question.answerIdx ? `${k}:follow` : `${k}:violate`];
      }
      return [];
    },
    env: {
      observe(S) {
        return {
          tier: S.tier,
          completed: S.completed,
          targetPuzzles: S.targetPuzzles,
          score: S.score,
          ink: S.ink,
          combo: S.combo,
          question: clone(S.question),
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
          metrics: { tier: S.tier, completed: S.completed, score: S.score, ink: S.ink, stars },
        };
      },
    },
  };
})();
