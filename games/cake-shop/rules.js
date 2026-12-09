// 甜甜魔法蛋糕屋（Sweet Magic Cake Shop）纯函数确定性规则引擎
// 完整支持三档递进难度：
// Lv.1 轻松烘焙点单 | Lv.2 创意多层工坊 | Lv.3 甜点配比与经营大师（分数配比 + 烤箱火候 + 收银找零）
(() => {
  const BASES = [
    { id: 0, zh: '香草海绵胚', en: 'Vanilla Sponge', color: '#F6D59B', crust: '#D9A760', emoji: '🍰' },
    { id: 1, zh: '醇香可可胚', en: 'Cocoa Sponge', color: '#7D4E38', crust: '#573323', emoji: '🍫' },
    { id: 2, zh: '宇治抹茶胚', en: 'Matcha Sponge', color: '#8BBF78', crust: '#639453', emoji: '🍵' },
  ];

  const CREAMS = [
    { id: 0, zh: '云朵鲜奶油', en: 'Cloud Cream', color: '#FFFDF7', drip: '#F6E8D5', emoji: '🤍' },
    { id: 1, zh: '粉嫩草莓霜', en: 'Berry Frosting', color: '#F9A8B8', drip: '#F27993', emoji: '🩷' },
    { id: 2, zh: '阳光芒果霜', en: 'Mango Glaze', color: '#FCD06B', drip: '#F0A830', emoji: '💛' },
  ];

  const TOPPINGS = [
    { id: 0, zh: '鲜甜草莓', en: 'Fresh Berry', emoji: '🍓', color: '#E63946' },
    { id: 1, zh: '爆浆蓝莓', en: 'Blueberries', emoji: '🫐', color: '#4361EE' },
    { id: 2, zh: '红润樱桃', en: 'Sweet Cherry', emoji: '🍒', color: '#D62828' },
    { id: 3, zh: '魔法糖星', en: 'Sugar Stars', emoji: '⭐', color: '#F4A261' },
  ];

  const STUDIO_LAYERS = [
    { id: 0, zh: '奶白云朵层', en: 'Cream Cloud', color: '#FFF6E5', drip: '#F3DEC0', tag: 'cream' },
    { id: 1, zh: '粉莓甜心层', en: 'Rose Berry', color: '#F9B4C4', drip: '#EB7D97', tag: 'pink' },
    { id: 2, zh: '青柠抹茶层', en: 'Mint Matcha', color: '#A3D9A5', drip: '#6BB870', tag: 'mint' },
    { id: 3, zh: '星河湛蓝层', en: 'Starry Blue', color: '#8ECAE6', drip: '#4EA8DE', tag: 'blue' },
    { id: 4, zh: '香芋紫韵层', en: 'Taro Velvet', color: '#CDB4DB', drip: '#A882C4', tag: 'purple' },
    { id: 5, zh: '蜂蜜金芒层', en: 'Honey Gold', color: '#FFD166', drip: '#F4A261', tag: 'gold' },
  ];

  const STUDIO_DECOS = [
    { id: 0, zh: '星月王冠', en: 'Star Crown', emoji: '👑', tag: 'crown' },
    { id: 1, zh: '梦幻彩虹', en: 'Rainbow Arc', emoji: '🌈', tag: 'rainbow' },
    { id: 2, zh: '生日蜡烛', en: 'Birthday Candle', emoji: '🕯️', tag: 'candle' },
    { id: 3, zh: '森林莓果', en: 'Forest Berries', emoji: '🍓', tag: 'berry' },
    { id: 4, zh: '闪烁星辰', en: 'Twinkle Stars', emoji: '✨', tag: 'star' },
  ];

  const STUDIO_THEMES = [
    {
      id: 'starry',
      zh: '梦幻星空派对',
      en: 'Starry Night Party',
      emoji: '🌙',
      tiers: 3,
      preferredTags: ['blue', 'purple', 'gold'],
      preferredDecos: ['star', 'crown'],
      hintZh: '需要 3 层，主色选星河蓝/香芋紫/金芒，顶饰选星辰或王冠',
      hintEn: '3 tiers in starry blue/purple/gold with stars or crown',
      customerZh: '小宇航员乐乐',
      customerEn: 'Astro Leo',
      avatar: '🧑‍🚀',
    },
    {
      id: 'berry',
      zh: '草莓森林生日',
      en: 'Berry Forest Birthday',
      emoji: '🍓',
      tiers: 2,
      preferredTags: ['pink', 'cream', 'mint'],
      preferredDecos: ['berry', 'candle'],
      hintZh: '需要 2 层，主色选粉莓/奶白/青柠，顶饰选莓果或蜡烛',
      hintEn: '2 tiers in pink/cream/mint with berries or candle',
      customerZh: '小兔朵朵',
      customerEn: 'Bunny Mia',
      avatar: '🐰',
    },
    {
      id: 'tea',
      zh: '春日抹茶茶会',
      en: 'Spring Matcha Tea',
      emoji: '🍵',
      tiers: 2,
      preferredTags: ['mint', 'cream', 'gold'],
      preferredDecos: ['berry', 'rainbow'],
      hintZh: '需要 2 层，主色选青柠抹茶/奶白/金芒，顶饰选莓果或彩虹',
      hintEn: '2 tiers in mint/cream/gold with berries or rainbow',
      customerZh: '小猫米茶',
      customerEn: 'Cat Mochi',
      avatar: '🐱',
    },
    {
      id: 'royal',
      zh: '黄金城堡庆典',
      en: 'Golden Castle Gala',
      emoji: '🏰',
      tiers: 3,
      preferredTags: ['gold', 'pink', 'cream'],
      preferredDecos: ['crown', 'rainbow'],
      hintZh: '需要 3 层，主色选蜂蜜金芒/粉莓/奶白，顶饰选王冠或彩虹',
      hintEn: '3 tiers in gold/pink/cream with crown or rainbow',
      customerZh: '小熊团长',
      customerEn: 'Bear Captain',
      avatar: '🐻',
    },
  ];

  const MASTER_RECIPES = [
    {
      id: 'strawberry_chiffon',
      zh: '草莓戚风蛋糕',
      en: 'Strawberry Chiffon',
      emoji: '🍓',
      totalParts: 4,
      flour: 2,
      milk: 1,
      flavor: 1,
      flourFrac: '1/2',
      milkFrac: '1/4',
      flavorFrac: '1/4',
      flavorZh: '草莓酱',
      flavorEn: 'Berry Jam',
      price: 18,
      paid: 20,
      customerZh: '烘焙美食家阿狸',
      customerEn: 'Critic Fox',
      avatar: '🦊',
    },
    {
      id: 'cocoa_mousse',
      zh: '黑巧布朗尼蛋糕',
      en: 'Cocoa Brownie Cake',
      emoji: '🍫',
      totalParts: 6,
      flour: 3,
      milk: 2,
      flavor: 1,
      flourFrac: '1/2',
      milkFrac: '1/3',
      flavorFrac: '1/6',
      flavorZh: '可可粉',
      flavorEn: 'Cocoa',
      price: 26,
      paid: 50,
      customerZh: '音乐老师小鹿',
      customerEn: 'Maestro Deer',
      avatar: '🦌',
    },
    {
      id: 'matcha_cloud',
      zh: '宇治抹茶云朵卷',
      en: 'Matcha Cloud Roll',
      emoji: '🍵',
      totalParts: 8,
      flour: 4,
      milk: 2,
      flavor: 2,
      flourFrac: '1/2',
      milkFrac: '1/4',
      flavorFrac: '1/4',
      flavorZh: '抹茶粉',
      flavorEn: 'Matcha',
      price: 32,
      paid: 50,
      customerZh: '图书管理员猫头鹰',
      customerEn: 'Librarian Owl',
      avatar: '🦉',
    },
    {
      id: 'mango_tart',
      zh: '金芒太阳慕斯',
      en: 'Sunny Mango Mousse',
      emoji: '🥭',
      totalParts: 6,
      flour: 2,
      milk: 2,
      flavor: 2,
      flourFrac: '1/3',
      milkFrac: '1/3',
      flavorFrac: '1/3',
      flavorZh: '芒果泥',
      flavorEn: 'Mango Puree',
      price: 23,
      paid: 50,
      customerZh: '探险家小熊猫',
      customerEn: 'Explorer Panda',
      avatar: '🐼',
    },
    {
      id: 'honey_sponge',
      zh: '蜂蜜柠檬海绵糕',
      en: 'Honey Lemon Cake',
      emoji: '🍋',
      totalParts: 5,
      flour: 3,
      milk: 1,
      flavor: 1,
      flourFrac: '3/5',
      milkFrac: '1/5',
      flavorFrac: '1/5',
      flavorZh: '柠檬蜜',
      flavorEn: 'Lemon Honey',
      price: 15,
      paid: 20,
      customerZh: '园艺师小刺猬',
      customerEn: 'Gardener Hedgehog',
      avatar: '🦔',
    },
  ];

  const LV1_CUSTOMERS = [
    { zh: '小兔团团', en: 'Bunny Tuan', avatar: '🐰' },
    { zh: '小猫橘橘', en: 'Cat Tangerine', avatar: '🐱' },
    { zh: '小熊圆圆', en: 'Bear Round', avatar: '🐻' },
    { zh: '小熊猫波波', en: 'Panda Bobo', avatar: '🐼' },
    { zh: '小狐狸糖糖', en: 'Fox Candy', avatar: '🦊' },
    { zh: '小企鹅冰冰', en: 'Penguin Ice', avatar: '🐧' },
  ];

  // 自动合并热更新扩展包（packs.js），持续丰富每档关卡内容且不影响默认内置兜底
  if (typeof window !== 'undefined' && window.GA_PACK) {
    if (Array.isArray(window.GA_PACK.extraCustomers)) LV1_CUSTOMERS.push(...window.GA_PACK.extraCustomers);
    if (Array.isArray(window.GA_PACK.extraThemes)) STUDIO_THEMES.push(...window.GA_PACK.extraThemes);
    if (Array.isArray(window.GA_PACK.extraRecipes)) MASTER_RECIPES.push(...window.GA_PACK.extraRecipes);
  }

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function makeLv1Order(idx, rand) {
    const cust = LV1_CUSTOMERS[(idx + Math.floor(rand() * LV1_CUSTOMERS.length)) % LV1_CUSTOMERS.length];
    return {
      kind: 'lv1',
      base: Math.floor(rand() * BASES.length),
      cream: Math.floor(rand() * CREAMS.length),
      topping: Math.floor(rand() * TOPPINGS.length),
      customerZh: cust.zh,
      customerEn: cust.en,
      avatar: cust.avatar,
      reward: 20,
    };
  }

  function makeLv2Order(idx, rand) {
    const start = rand ? Math.floor(rand() * STUDIO_THEMES.length) : 0;
    const t = STUDIO_THEMES[(idx + start) % STUDIO_THEMES.length];
    return { kind: 'lv2', ...clone(t), reward: 30 };
  }

  function makeLv3Order(idx, rand) {
    const start = rand ? Math.floor(rand() * MASTER_RECIPES.length) : 0;
    const r = MASTER_RECIPES[(idx + start) % MASTER_RECIPES.length];
    const exactChange = r.paid - r.price;
    const decoys = [exactChange + 2, Math.max(1, exactChange - 3)];
    const opts = [exactChange, decoys[0], decoys[1]];
    // Deterministic Fisher-Yates shuffle
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = opts[i];
      opts[i] = opts[j];
      opts[j] = tmp;
    }
    return {
      kind: 'lv3',
      ...clone(r),
      exactChange,
      changeOptions: opts,
    };
  }

  function buildOrderForTier(tier, idx, rand) {
    if (tier === 1) return makeLv1Order(idx, rand);
    if (tier === 2) return makeLv2Order(idx, rand);
    return makeLv3Order(idx, rand);
  }

  function targetForTier(tier) {
    return tier === 1 ? 5 : 4;
  }

  function freshTierState(tier, seed, rand) {
    return {
      tier,
      targetOrders: targetForTier(tier),
      completed: 0,
      perfectCount: 0,
      combo: 0,
      maxCombo: 0,
      revenue: 0,
      reputation: 100,
      mistakes: 0,
      maxMistakes: 4,
      orderIndex: 0,
      order: buildOrderForTier(tier, 0, rand),
      // Lv.1 tray
      trayBase: null,
      trayCream: null,
      trayTopping: null,
      // Lv.2 studio stack
      studioLayers: [],
      studioDeco: null,
      lastHarmonyScore: null,
      // Lv.3 master workbench
      masterStage: 'mix', // 'mix' | 'bake' | 'cash'
      mixFlour: 0,
      mixMilk: 0,
      mixFlavor: 0,
      mixScore: 100,
      ovenHeat: 0,
      ovenScore: 100,
      ovenStatus: 'idle', // 'idle' | 'baking' | 'under' | 'perfect' | 'burnt'
      lastFeedbackZh: '欢迎光临甜甜魔法蛋糕屋！请查看顾客点单开始制作。',
      lastFeedbackEn: 'Welcome to Sweet Magic Cake Shop! Check the ticket to begin.',
      lastFeedbackKind: 'info',
      lastEvent: 'init',
      ok: true,
    };
  }

  function evaluateLv2(order, layers, decoId) {
    let score = 0;
    const tierMatch = layers.length === order.tiers;
    if (tierMatch) score += 40;
    else if (layers.length > 0) score += 15;

    let colorHits = 0;
    layers.forEach((lid) => {
      const layer = STUDIO_LAYERS[lid];
      if (layer && order.preferredTags.includes(layer.tag)) colorHits++;
    });
    const colorRatio = layers.length > 0 ? colorHits / layers.length : 0;
    score += Math.round(35 * colorRatio);

    const deco = decoId !== null ? STUDIO_DECOS[decoId] : null;
    const decoMatch = deco && order.preferredDecos.includes(deco.tag);
    if (decoMatch) score += 25;
    else if (deco) score += 8;

    return { score, tierMatch, colorHits, decoMatch };
  }

  function resetWorkstation(S) {
    S.trayBase = null;
    S.trayCream = null;
    S.trayTopping = null;
    S.studioLayers = [];
    S.studioDeco = null;
    S.masterStage = 'mix';
    S.mixFlour = 0;
    S.mixMilk = 0;
    S.mixFlavor = 0;
    S.mixScore = 100;
    S.ovenHeat = 0;
    S.ovenScore = 100;
    S.ovenStatus = 'idle';
  }

  function advanceOrder(S, tools) {
    S.orderIndex += 1;
    resetWorkstation(S);
    if (S.completed < S.targetOrders) {
      S.order = buildOrderForTier(S.tier, S.orderIndex, tools.rand);
    }
  }

  function status(S) {
    if (S.reputation <= 0 || S.mistakes >= S.maxMistakes) return 'lost';
    if (S.completed >= S.targetOrders) return 'won';
    return 'playing';
  }

  function actions(S) {
    const out = [
      { id: 'tier-1', type: 'tier' },
      { id: 'tier-2', type: 'tier' },
      { id: 'tier-3', type: 'tier' },
    ];
    if (S.tier === 1) {
      for (let i = 0; i < BASES.length; i++) out.push({ id: `pick-base-${i}`, type: 'base', val: i });
      for (let i = 0; i < CREAMS.length; i++) out.push({ id: `pick-cream-${i}`, type: 'cream', val: i });
      for (let i = 0; i < TOPPINGS.length; i++) out.push({ id: `pick-top-${i}`, type: 'top', val: i });
      out.push({ id: 'clear-tray', type: 'clear' });
      out.push({ id: 'serve', type: 'serve' });
    } else if (S.tier === 2) {
      if (S.studioLayers.length < 3) {
        for (let i = 0; i < STUDIO_LAYERS.length; i++) {
          out.push({ id: `add-layer-${i}`, type: 'layer', val: i });
        }
      }
      if (S.studioLayers.length > 0) out.push({ id: 'undo-layer', type: 'undo-layer' });
      for (let i = 0; i < STUDIO_DECOS.length; i++) {
        out.push({ id: `pick-deco-${i}`, type: 'deco', val: i });
      }
      out.push({ id: 'serve', type: 'serve' });
    } else {
      if (S.masterStage === 'mix') {
        const used = S.mixFlour + S.mixMilk + S.mixFlavor;
        if (used < S.order.totalParts + 2) {
          out.push({ id: 'add-flour', type: 'mix' });
          out.push({ id: 'add-milk', type: 'mix' });
          out.push({ id: 'add-flavor', type: 'mix' });
        }
        out.push({ id: 'reset-mix', type: 'mix' });
        if (used > 0) out.push({ id: 'start-bake', type: 'bake' });
      } else if (S.masterStage === 'bake') {
        out.push({ id: 'heat-tick', type: 'bake' });
        out.push({ id: 'pull-oven', type: 'bake' });
        // Also allow browser UI to report exact live heat (0..100) cleanly
        for (let bucket = 10; bucket <= 100; bucket += 10) {
          out.push({ id: `pull-oven-${bucket}`, type: 'bake', val: bucket });
        }
      } else if (S.masterStage === 'cash') {
        for (let i = 0; i < S.order.changeOptions.length; i++) {
          out.push({ id: `change-${i}`, type: 'cash', val: i });
        }
      }
    }
    return out;
  }

  function apply(S, a, tools) {
    S.ok = true;
    S.lastEvent = a.id;

    if (a.id === 'tier-1' || a.id === 'tier-2' || a.id === 'tier-3') {
      const nextTier = Number(a.id.slice(-1));
      Object.assign(S, freshTierState(nextTier, S.seed, tools.rand));
      S.lastEvent = a.id;
      return;
    }

    if (S.tier === 1) {
      if (a.type === 'base') {
        S.trayBase = a.val;
        S.lastFeedbackZh = `选好「${BASES[a.val].zh}」，接下来涂上美味奶油吧！`;
        S.lastFeedbackEn = `Selected ${BASES[a.val].en}. Add frosting next!`;
        S.lastFeedbackKind = 'info';
      } else if (a.type === 'cream') {
        S.trayCream = a.val;
        S.lastFeedbackZh = `抹上「${CREAMS[a.val].zh}」，再点缀顶饰就能出餐啦！`;
        S.lastFeedbackEn = `Added ${CREAMS[a.val].en}. Pick a topping!`;
        S.lastFeedbackKind = 'info';
      } else if (a.type === 'top') {
        S.trayTopping = a.val;
        S.lastFeedbackZh = `放上「${TOPPINGS[a.val].zh}」，快按出餐铃吧！`;
        S.lastFeedbackEn = `Topped with ${TOPPINGS[a.val].en}. Ring to serve!`;
        S.lastFeedbackKind = 'info';
      } else if (a.id === 'clear-tray') {
        resetWorkstation(S);
        S.lastFeedbackZh = '已清空托盘，重新搭配吧！';
        S.lastFeedbackEn = 'Tray cleared!';
        S.lastFeedbackKind = 'info';
      } else if (a.id === 'serve') {
        const match =
          S.trayBase === S.order.base &&
          S.trayCream === S.order.cream &&
          S.trayTopping === S.order.topping;
        if (match) {
          S.completed += 1;
          S.perfectCount += 1;
          S.combo += 1;
          if (S.combo > S.maxCombo) S.maxCombo = S.combo;
          const earned = S.order.reward + (S.combo >= 2 ? 5 * (S.combo - 1) : 0);
          S.revenue += earned;
          S.reputation = clamp(S.reputation + 5, 0, 100);
          S.lastFeedbackZh = `完美出餐！${S.order.customerZh}超级开心，赚得 ¥${earned}（连击 ×${S.combo}）！`;
          S.lastFeedbackEn = `Perfect! ${S.order.customerEn} loved it (+¥${earned}, x${S.combo} combo)!`;
          S.lastFeedbackKind = 'good';
          S.lastEvent = 'serve-perfect';
          advanceOrder(S, tools);
        } else {
          S.ok = false;
          S.combo = 0;
          S.mistakes += 1;
          S.reputation = clamp(S.reputation - 20, 0, 100);
          S.lastFeedbackZh = `配料和客单不太一样哦！需要：${BASES[S.order.base].zh} + ${CREAMS[S.order.cream].zh} + ${TOPPINGS[S.order.topping].zh}`;
          S.lastFeedbackEn = `Order mismatch! Needs ${BASES[S.order.base].en} + ${CREAMS[S.order.cream].en} + ${TOPPINGS[S.order.topping].en}.`;
          S.lastFeedbackKind = 'bad';
          S.lastEvent = 'serve-wrong';
        }
      }
      return;
    }

    if (S.tier === 2) {
      if (a.type === 'layer') {
        if (S.studioLayers.length < 3) {
          S.studioLayers.push(a.val);
          S.lastFeedbackZh = `叠上第 ${S.studioLayers.length} 层「${STUDIO_LAYERS[a.val].zh}」！`;
          S.lastFeedbackEn = `Stacked layer ${S.studioLayers.length}: ${STUDIO_LAYERS[a.val].en}!`;
          S.lastFeedbackKind = 'info';
        }
      } else if (a.id === 'undo-layer') {
        S.studioLayers.pop();
        S.lastFeedbackZh = '已撤回最上面一层，继续创意搭配！';
        S.lastFeedbackEn = 'Removed top tier.';
        S.lastFeedbackKind = 'info';
      } else if (a.type === 'deco') {
        S.studioDeco = a.val;
        S.lastFeedbackZh = `放上主题配饰「${STUDIO_DECOS[a.val].zh}」，可以提交评星啦！`;
        S.lastFeedbackEn = `Placed topper: ${STUDIO_DECOS[a.val].en}. Ready to present!`;
        S.lastFeedbackKind = 'info';
      } else if (a.id === 'serve') {
        const res = evaluateLv2(S.order, S.studioLayers, S.studioDeco);
        S.lastHarmonyScore = res.score;
        if (res.score >= 80) {
          S.completed += 1;
          if (res.score === 100) S.perfectCount += 1;
          S.combo += 1;
          if (S.combo > S.maxCombo) S.maxCombo = S.combo;
          const earned = S.order.reward + Math.round((res.score - 80) * 0.5);
          S.revenue += earned;
          S.reputation = clamp(S.reputation + 6, 0, 100);
          S.lastFeedbackZh = `美学评分 ${res.score} 分！${S.order.customerZh}惊叹不已，入账 ¥${earned}！`;
          S.lastFeedbackEn = `Harmony ${res.score}/100! ${S.order.customerEn} is thrilled (+¥${earned})!`;
          S.lastFeedbackKind = 'good';
          S.lastEvent = 'serve-perfect';
          advanceOrder(S, tools);
        } else {
          S.ok = false;
          S.combo = 0;
          S.mistakes += 1;
          S.reputation = clamp(S.reputation - 18, 0, 100);
          S.lastFeedbackZh = `美学评分 ${res.score} 分（需 ≥80 分）。提示：${S.order.hintZh}`;
          S.lastFeedbackEn = `Harmony ${res.score}/100 (need 80+). Tip: ${S.order.hintEn}`;
          S.lastFeedbackKind = 'bad';
          S.lastEvent = 'serve-wrong';
        }
      }
      return;
    }

    // Tier 3: Fraction Ratio + Oven Heat + Cash Change
    if (S.masterStage === 'mix') {
      if (a.id === 'add-flour') S.mixFlour += 1;
      else if (a.id === 'add-milk') S.mixMilk += 1;
      else if (a.id === 'add-flavor') S.mixFlavor += 1;
      else if (a.id === 'reset-mix') {
        S.mixFlour = 0;
        S.mixMilk = 0;
        S.mixFlavor = 0;
      } else if (a.id === 'start-bake') {
        const diff =
          Math.abs(S.mixFlour - S.order.flour) +
          Math.abs(S.mixMilk - S.order.milk) +
          Math.abs(S.mixFlavor - S.order.flavor);
        S.mixScore = clamp(100 - diff * 25, 25, 100);
        S.masterStage = 'bake';
        S.ovenHeat = 18;
        S.ovenStatus = 'baking';
        if (diff === 0) {
          S.lastFeedbackZh = `配比满分！${S.order.flour}/${S.order.totalParts} 面粉 + ${S.order.milk}/${S.order.totalParts} 牛奶 + ${S.order.flavor}/${S.order.totalParts} ${S.order.flavorZh}，看准金黄火候区出炉！`;
          S.lastFeedbackEn = `Exact ratio! Pull from the oven inside the 62%-84% golden zone!`;
          S.lastFeedbackKind = 'good';
        } else {
          S.ok = false;
          S.reputation = clamp(S.reputation - 10, 0, 100);
          S.lastFeedbackZh = `面糊配比偏差 ${diff} 份（正确：面粉 ${S.order.flour}、牛奶 ${S.order.milk}、${S.order.flavorZh} ${S.order.flavor}），已入炉烘烤！`;
          S.lastFeedbackEn = `Ratio off by ${diff} (need ${S.order.flour}/${S.order.milk}/${S.order.flavor}). Baking now!`;
          S.lastFeedbackKind = 'bad';
        }
        return;
      }
      const total = S.mixFlour + S.mixMilk + S.mixFlavor;
      S.lastFeedbackZh = `当前已投 ${total}/${S.order.totalParts} 份（面粉 ${S.mixFlour} · 牛奶 ${S.mixMilk} · ${S.order.flavorZh} ${S.mixFlavor}）`;
      S.lastFeedbackEn = `Added ${total}/${S.order.totalParts} parts (Flour ${S.mixFlour}, Milk ${S.mixMilk}, Flavor ${S.mixFlavor})`;
      S.lastFeedbackKind = 'info';
      return;
    }

    if (S.masterStage === 'bake') {
      if (a.id === 'heat-tick') {
        S.ovenHeat = clamp(S.ovenHeat + 18, 0, 100);
        S.lastFeedbackZh = `烤箱升温中：当前火候 ${S.ovenHeat}%（金黄完美区 62%–84%）`;
        S.lastFeedbackEn = `Oven heating: ${S.ovenHeat}% (Golden zone 62%-84%)`;
        S.lastFeedbackKind = 'info';
        return;
      }
      const heat = a.val !== undefined ? a.val : S.ovenHeat;
      S.ovenHeat = heat;
      if (heat >= 62 && heat <= 84) {
        S.ovenScore = 100;
        S.ovenStatus = 'perfect';
        S.lastFeedbackZh = `叮！${heat}% 金黄酥香完美出炉（美拉德反应最佳窗口）！请前往收银台找零。`;
        S.lastFeedbackEn = `Ding! Golden bake at ${heat}%! Proceed to cash register.`;
        S.lastFeedbackKind = 'good';
      } else if (heat < 62) {
        S.ok = false;
        S.ovenScore = 60;
        S.ovenStatus = 'under';
        S.reputation = clamp(S.reputation - 10, 0, 100);
        S.lastFeedbackZh = `火候 ${heat}% 略微欠烤（需 62%–84%），内部偏湿，请先结账下一单把握好时机！`;
        S.lastFeedbackEn = `Underbaked at ${heat}% (target 62%-84%). Proceed to register.`;
        S.lastFeedbackKind = 'bad';
      } else {
        S.ok = false;
        S.ovenScore = 50;
        S.ovenStatus = 'burnt';
        S.reputation = clamp(S.reputation - 15, 0, 100);
        S.lastFeedbackZh = `火候 ${heat}% 烤焦啦（焦糖化过度）！请先给顾客折扣结账。`;
        S.lastFeedbackEn = `Overbaked at ${heat}%! Proceed to discounted checkout.`;
        S.lastFeedbackKind = 'bad';
      }
      S.masterStage = 'cash';
      return;
    }

    if (S.masterStage === 'cash' && a.type === 'cash') {
      const picked = S.order.changeOptions[a.val];
      const exact = S.order.exactChange;
      const quality = Math.round((S.mixScore + S.ovenScore) / 2);
      if (picked === exact) {
        const earned = Math.round(S.order.price * (quality / 100)) + (quality === 100 ? 8 : 0);
        S.completed += 1;
        if (quality === 100) S.perfectCount += 1;
        S.combo += 1;
        if (S.combo > S.maxCombo) S.maxCombo = S.combo;
        S.revenue += earned;
        S.reputation = clamp(S.reputation + (quality >= 90 ? 6 : 2), 0, 100);
        S.lastFeedbackZh = `找零 ¥${exact} 准确无误！品质 ${quality} 分，收银入账 ¥${earned}！`;
        S.lastFeedbackEn = `Exact change ¥${exact}! Quality ${quality}, earned ¥${earned}!`;
        S.lastFeedbackKind = 'good';
        S.lastEvent = 'serve-perfect';
        advanceOrder(S, tools);
      } else {
        S.ok = false;
        S.combo = 0;
        S.mistakes += 1;
        S.reputation = clamp(S.reputation - 22, 0, 100);
        S.lastFeedbackZh = `找零算错啦！实付 ¥${S.order.paid} − 售价 ¥${S.order.price} = 应找 ¥${exact}，再算一次！`;
        S.lastFeedbackEn = `Wrong change! ¥${S.order.paid} - ¥${S.order.price} = ¥${exact}. Try again!`;
        S.lastFeedbackKind = 'bad';
        S.lastEvent = 'serve-wrong';
      }
    }
  }

  window.CAKE_CATALOG = { BASES, CREAMS, TOPPINGS, STUDIO_LAYERS, STUDIO_DECOS, STUDIO_THEMES, MASTER_RECIPES, evaluateLv2 };

  window.GAME_RULES = {
    init(seed, tools) {
      return freshTierState(1, seed, tools.rand);
    },
    status,
    actions,
    apply,
    progress(S) {
      return clamp(S.completed / Math.max(1, S.targetOrders), 0, 1);
    },
    phase(S) {
      return `tier${S.tier}_${S.masterStage}`;
    },
    tags(S, a) {
      if (S.tier === 1 && a.id === 'serve') {
        const match = S.trayBase === S.order.base && S.trayCream === S.order.cream && S.trayTopping === S.order.topping;
        return [match ? 'K1:follow' : 'K1:violate'];
      }
      if (S.tier === 2 && a.id === 'serve') {
        const res = evaluateLv2(S.order, S.studioLayers, S.studioDeco);
        return [res.score >= 80 ? 'K2:follow' : 'K2:violate'];
      }
      if (S.tier === 3 && a.type === 'cash') {
        return [S.order.changeOptions[a.val] === S.order.exactChange ? 'K3:follow' : 'K3:violate'];
      }
      return [];
    },
    env: {
      observe(S) {
        return {
          tier: S.tier,
          completed: S.completed,
          targetOrders: S.targetOrders,
          revenue: S.revenue,
          reputation: S.reputation,
          combo: S.combo,
          order: clone(S.order),
          tray: { base: S.trayBase, cream: S.trayCream, topping: S.trayTopping },
          studio: { layers: clone(S.studioLayers), deco: S.studioDeco },
          master: { stage: S.masterStage, flour: S.mixFlour, milk: S.mixMilk, flavor: S.mixFlavor, ovenHeat: S.ovenHeat },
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
        const stars = outcome !== 'won' ? 0 : S.reputation >= 90 && S.mistakes === 0 ? 3 : S.reputation >= 70 ? 2 : 1;
        return {
          success: outcome === 'won',
          outcome,
          score: S.revenue,
          metrics: { tier: S.tier, completed: S.completed, revenue: S.revenue, reputation: S.reputation, stars },
        };
      },
    },
  };
})();
