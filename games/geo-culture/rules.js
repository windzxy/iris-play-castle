// 神州人文大冒险（China Geo-Culture Adventure）纯函数确定性规则引擎
// 完整支持三档递进地理人文玩法：
// Lv.1 中华非遗小侦探 | Lv.2 一方水土古城规划师 | Lv.3 神州丝路商队大冒险
(() => {
  // 坐标与真实开源中国地形图（china_map_real.webp）34 省经纬度投影严格对齐
  const CITIES = [
    { id: 'suzhou', zh: '苏州 · 江南水乡', shortZh: '苏州', en: 'Suzhou', mx: 0.758, my: 0.665, regionZh: '华东江南', emoji: '🧵' },
    { id: 'dunhuang', zh: '敦煌 · 河西绿洲', shortZh: '敦煌', en: 'Dunhuang', mx: 0.372, my: 0.452, regionZh: '西北丝路', emoji: '🐪' },
    { id: 'jingdezhen', zh: '景德镇 · 千年瓷都', shortZh: '景德镇', en: 'Jingdezhen', mx: 0.706, my: 0.728, regionZh: '华东赣北', emoji: '🏺' },
    { id: 'chengdu', zh: '成都 · 天府之国', shortZh: '成都', en: 'Chengdu', mx: 0.498, my: 0.684, regionZh: '西南盆地', emoji: '🐼' },
    { id: 'guangzhou', zh: '广州 · 岭南花城', shortZh: '广州', en: 'Guangzhou', mx: 0.647, my: 0.860, regionZh: '华南岭南', emoji: '🦁' },
    { id: 'yanan', zh: '延安 · 黄土高坡', shortZh: '延安', en: 'Yanan', mx: 0.580, my: 0.525, regionZh: '西北陕北', emoji: '🥁' },
  ];

  // Lv.1 中华非遗小侦探 6 桩失落非遗案件（每案 3 条真实地理人文线索）
  const HERITAGE_CASES = [
    {
      id: 'case_suxiu',
      cityId: 'suzhou',
      artifactZh: '双面苏绣团扇',
      artifactEn: 'Double-Sided Suzhou Embroidery Fan',
      emoji: '🧵',
      cluesZh: [
        '🌧️ 气候地貌：梅雨季细雨绵绵，小桥流水纵横交错，太湖水汽温润。',
        '🏡 民居风貌：粉墙黛瓦的古典园林与临水茶馆，乌篷小船缓缓划过。',
        '🍜 人文工艺：盛产优质桑蚕丝，绣娘能把一根丝线劈成几十缕细丝！',
      ],
      cluesEn: [
        '🌧️ Climate: Humid plum-rain canals beside Lake Taihu.',
        '🏡 Architecture: White walls, black-tiled classical gardens and stone bridges.',
        '🍜 Craft: Famous silk hub where artisans split a single silk thread dozens of times.',
      ],
      factZh: '江南温润多雨适合植桑养蚕，苏州因此成为「中国四大名绣」之首苏绣的故乡！',
      factEn: 'Warm humid Jiangnan favors mulberry silk farming, making Suzhou home to Su Embroidery!',
    },
    {
      id: 'case_dunhuang',
      cityId: 'dunhuang',
      artifactZh: '九色鹿飞天壁画卷',
      artifactEn: 'Dunhuang Flying Apsaras Mural',
      emoji: '🎨',
      cluesZh: [
        '🏜️ 气候地貌：地处河西走廊西端，干旱少雨、戈壁沙漠环抱清泉绿洲。',
        '⛰️ 景观奇观：鸣沙山旁藏着一弯千年不干的月牙泉，崖壁开凿数百石窟。',
        '🐪 历史人文：古代丝绸之路咽喉重镇，骆驼商队在此歇脚祈福。',
      ],
      cluesEn: [
        '🏜️ Climate: Arid desert oasis at the western end of the Hexi Corridor.',
        '⛰️ Landmark: Singing Sand Dunes, Crescent Lake, and carved cliffside grottoes.',
        '🐪 History: Vital Silk Road caravan hub where merchants prayed for safe passage.',
      ],
      factZh: '敦煌气候极其干燥，意外帮助莫高窟千年前的矿物质彩绘壁画奇迹般保存至今！',
      factEn: 'Dunhuang’s dry desert climate helped preserve Mogao’s thousand-year-old mineral murals!',
    },
    {
      id: 'case_porcelain',
      cityId: 'jingdezhen',
      artifactZh: '青花瓷玉壶春瓶',
      artifactEn: 'Blue-and-White Porcelain Vase',
      emoji: '🏺',
      cluesZh: [
        '⛰️ 气候地貌：江南丘陵群山环绕、溪流清澈，盛产洁白细腻的高岭土。',
        '🔥 工艺传统：古时「陶阳十三里，烟火十万家」，整座小城窑火千年不熄。',
        '⛵ 丝路名片：英文「China」的由来之一，白如玉、明如镜、声如磬！',
      ],
      cluesEn: [
        '⛰️ Geology: Green hills rich in pure white kaolin clay and clear streams.',
        '🔥 Craft: Kiln fires burned for a thousand years along its riverbanks.',
        '⛵ Legacy: White as jade and resonant as chimes—exported worldwide as fine china.',
      ],
      factZh: '景德镇因天然高岭土与丰富松柴水运优势，成为享誉世界的千年「瓷都」！',
      factEn: 'Rich kaolin clay, pine fuel, and river transport made Jingdezhen the Porcelain Capital!',
    },
    {
      id: 'case_shujin',
      cityId: 'chengdu',
      artifactZh: '大熊猫蜀锦挂屏',
      artifactEn: 'Sichuan Brocade Panda Screen',
      emoji: '🐼',
      cluesZh: [
        '🏞️ 气候地貌：群山环抱的肥沃盆地，都江堰两千多年润泽千里沃野。',
        '🎋 自然生灵：高山箭竹林里住着圆滚滚的国宝大熊猫。',
        '🌶️ 美食民俗：街头茶馆盖碗茶飘香，川剧变脸与麻辣鲜香闻名全国。',
      ],
      cluesEn: [
        '🏞️ Geography: Fertile mountain-ringed basin irrigated by ancient Dujiangyan.',
        '🎋 Wildlife: Bamboo highlands home to adorable giant pandas.',
        '🌶️ Culture: Covered-bowl teahouses, Sichuan opera face-changing, and spicy cuisine.',
      ],
      factZh: '成都平原得都江堰水利之赐称「天府之国」，蜀锦更是中国最早的织锦名品之一！',
      factEn: 'Irrigated by Dujiangyan, Chengdu’s Land of Abundance birthed famed Shu Brocade!',
    },
    {
      id: 'case_lion',
      cityId: 'guangzhou',
      artifactZh: '岭南彩扎醒狮头',
      artifactEn: 'Lingnan Awakened Lion Head',
      emoji: '🦁',
      cluesZh: [
        '🌴 气候地貌：珠江入海口，四季温暖花开不断，夏季多雷阵雨和台风。',
        '🏛️ 建筑特色：老街建有二楼伸出、一楼遮阳避雨的连排「骑楼」。',
        '🥟 饮食民俗：清晨「一盅两件」叹早茶，节庆锣鼓喧天舞醒狮！',
      ],
      cluesEn: [
        '🌴 Climate: Warm Pearl River Delta blooming year-round with tropical summer rain.',
        '🏛️ Architecture: Continuous Qilou arcades shading pedestrians from sun and rain.',
        '🥟 Culture: Morning dim sum tea houses and festive lion dances.',
      ],
      factZh: '广州因温暖多雨演化出遮阳挡雨的骑楼街，醒狮更是岭南广府文化的热血象征！',
      factEn: 'Guangzhou’s hot rainy climate shaped Qilou arcades, and Lion Dance symbolizes Lingnan spirit!',
    },
    {
      id: 'case_drum',
      cityId: 'yanan',
      artifactZh: '陕北红绸安塞腰鼓',
      artifactEn: 'Ansai Waist Drum',
      emoji: '🥁',
      cluesZh: [
        '🏜️ 气候地貌：沟壑纵横的黄土高原，土层深厚直立、冬季寒冷干燥。',
        '🏔️ 特色民居：依山崖开挖冬暖夏凉的拱形「窑洞」，贴满喜庆窗花。',
        '🎵 民俗风情：高亢嘹亮的信天游回荡山谷，百人齐打腰鼓气势如虹！',
      ],
      cluesEn: [
        '🏜️ Terrain: Deep ravines of the Loess Plateau with cold dry winters.',
        '🏔️ Homes: Arched Yaodong cave dwellings warm in winter and cool in summer.',
        '🎵 Folklore: Echoing folk songs and thunderous waist drum dances.',
      ],
      factZh: '黄土高原土质垂直不易坍塌且少木材，先民巧挖窑洞，并孕育出豪迈的安塞腰鼓！',
      factEn: 'Vertical loess soil inspired warm Yaodong cave homes and spirited Ansai waist drums!',
    },
  ];

  // Lv.2 一方水土古城规划师（4 个典型地理单元 × 3 项适配决策）
  const PLANNER_REGIONS = [
    {
      id: 'jiangnan',
      zh: '江南水乡古城',
      en: 'Jiangnan Water Town',
      emoji: '🛶',
      mx: 0.758,
      my: 0.665,
      climateZh: '亚热带季风气候 · 年降雨丰沛、河网密布',
      climateEn: 'Subtropical monsoon · Abundant rain & dense canals',
      best: { house: 0, infra: 0, eco: 0 },
    },
    {
      id: 'oasis',
      zh: '西北绿洲驿城',
      en: 'Northwest Oasis Town',
      emoji: '🏜️',
      mx: 0.372,
      my: 0.452,
      climateZh: '温带大陆干旱气候 · 蒸发强烈、昼夜温差大',
      climateEn: 'Arid desert climate · High evaporation & huge day/night swings',
      best: { house: 1, infra: 1, eco: 1 },
    },
    {
      id: 'lingnan',
      zh: '岭南滨海商埠',
      en: 'Lingnan Coastal Port',
      emoji: '🌴',
      mx: 0.647,
      my: 0.860,
      climateZh: '南亚热带湿热气候 · 烈日暴雨频发、临近海洋',
      climateEn: 'Hot humid coastal climate · Strong sun, heavy rain & sea trade',
      best: { house: 2, infra: 2, eco: 2 },
    },
    {
      id: 'loess',
      zh: '黄土高原古寨',
      en: 'Loess Plateau Village',
      emoji: '🏔️',
      mx: 0.580,
      my: 0.525,
      climateZh: '半干旱高原气候 · 黄土深厚直立、冬寒少林木、易水土流失',
      climateEn: 'Semi-arid Loess Plateau · Deep soil, cold winters, erosion risk',
      best: { house: 3, infra: 3, eco: 3 },
    },
  ];

  const PLAN_HOUSES = [
    { id: 0, zh: '粉墙黛瓦斜坡屋', en: 'Pitched-Roof Water House', emoji: '🏘️', traitZh: '大坡度屋顶利于快速排雨水' },
    { id: 1, zh: '厚墙平顶晾房', en: 'Thick-Wall Flat Adobe', emoji: '🧱', traitZh: '隔热保温且屋顶可晒干瓜果' },
    { id: 2, zh: '连廊避雨骑楼', en: 'Shaded Qilou Arcade', emoji: '🏛️', traitZh: '二楼探出长廊，晴遮烈日雨挡风' },
    { id: 3, zh: '拱形黄土窑洞', en: 'Loess Yaodong Cave', emoji: '⛰️', traitZh: '就地取材省木料，冬暖夏凉' },
  ];

  const PLAN_INFRA = [
    { id: 0, zh: '石拱桥与河埠头', en: 'Stone Bridges & Docks', emoji: '🌉', traitZh: '联通纵横河道方便乌篷船行' },
    { id: 1, zh: '地下暗渠坎儿井', en: 'Karez Underground Canal', emoji: '💧', traitZh: '引天山雪水地下流，避免烈日蒸发' },
    { id: 2, zh: '防风林与排涝闸', en: 'Windbreaks & Storm Sluice', emoji: '🌊', traitZh: '抵御台风暴雨、保护海港街区' },
    { id: 3, zh: '水平梯田与淤地坝', en: 'Terraces & Silt Dams', emoji: '🌾', traitZh: '拦蓄雨水保住黄土不流失' },
  ];

  const PLAN_ECO = [
    { id: 0, zh: '桑蚕丝绸茶市', en: 'Silk & Tea Market', emoji: '🍵', traitZh: '依托温润水土兴旺丝茶贸易' },
    { id: 1, zh: '丝路瓜果驼队栈', en: 'Sweet Melon & Camel Inn', emoji: '🍇', traitZh: '大温差种出超甜葡萄哈密瓜' },
    { id: 2, zh: '远洋瓷器通商港', en: 'Maritime Porcelain Port', emoji: '⛵', traitZh: '借海上丝绸之路联通四海' },
    { id: 3, zh: '杂粮剪纸非遗坊', en: 'Millet & Paper-Cut Guild', emoji: '✂️', traitZh: '耐旱谷子丰收，民俗非遗远扬' },
  ];

  // 自动合并热更新扩展内容包（packs.js），持续丰富中华非遗与地域规划题库
  if (typeof window !== 'undefined' && window.GA_PACK) {
    if (Array.isArray(window.GA_PACK.extraHeritageCases)) {
      HERITAGE_CASES.push(...window.GA_PACK.extraHeritageCases);
    }
    if (Array.isArray(window.GA_PACK.extraPlannerRegions)) {
      PLANNER_REGIONS.push(...window.GA_PACK.extraPlannerRegions);
    }
  }

  // Lv.3 神州丝路商队大冒险（5 座真实丝路名城 + 地理补水消耗 + 稀缺差价）
  const SILK_CITIES = [
    {
      id: 'changan',
      zh: '长安（西安）',
      en: 'Changan (Xi\'an)',
      mx: 0.577,
      my: 0.575,
      emoji: '🏯',
      terrainZh: '关中平原起点 · 丝路大本营',
      terrainEn: 'Guanzhong Plain · Silk Road Hub',
      waterCost: 1,
      neighbors: ['lanzhou', 'chengdu', 'hangzhou'],
      prices: { silk: 38, tea: 34, porcelain: 22, jade: 64 },
      tipZh: '长安官窑青瓷丰富（低价 ¥22），西域美玉在此紧俏高价（¥64）！',
      tipEn: 'Porcelain is cheap (¥22); Western Jade fetches top gold (¥64)!',
    },
    {
      id: 'lanzhou',
      zh: '兰州（金城）',
      en: 'Lanzhou',
      mx: 0.492,
      my: 0.534,
      emoji: '🌉',
      terrainZh: '黄河渡口 · 进入河西走廊前最后补水站',
      terrainEn: 'Yellow River Crossing · Last oasis before desert',
      waterCost: 1,
      neighbors: ['changan', 'dunhuang', 'chengdu'],
      prices: { silk: 48, tea: 44, porcelain: 36, jade: 42 },
      tipZh: '往西去敦煌要穿越戈壁（耗 2 份水源），记得先在黄河渡口补满水！',
      tipEn: 'Going west to Dunhuang costs 2 water—stock up at the Yellow River!',
    },
    {
      id: 'dunhuang',
      zh: '敦煌（沙洲）',
      en: 'Dunhuang',
      mx: 0.372,
      my: 0.452,
      emoji: '🐪',
      terrainZh: '河西戈壁绿洲 · 进出需耗 2 份水源',
      terrainEn: 'Hexi Desert Oasis · Costs 2 water to cross',
      waterCost: 2,
      neighbors: ['lanzhou'],
      prices: { silk: 72, tea: 66, porcelain: 58, jade: 24 },
      tipZh: '敦煌盛产西域玉石（低价 ¥24），中原丝绸（¥72）和茶叶（¥66）暴涨抢手！',
      tipEn: 'Jade is cheap (¥24); Silk (¥72) & Tea (¥66) sell for huge profit!',
    },
    {
      id: 'chengdu',
      zh: '成都（锦官城）',
      en: 'Chengdu',
      mx: 0.498,
      my: 0.684,
      emoji: '🐼',
      terrainZh: '四川盆地 · 蜀锦川茶丰饶之乡',
      terrainEn: 'Sichuan Basin · Abundant Tea & Brocade',
      waterCost: 1,
      neighbors: ['changan', 'lanzhou', 'hangzhou'],
      prices: { silk: 32, tea: 20, porcelain: 42, jade: 56 },
      tipZh: '天府川茶价廉物美（¥20），运去敦煌（¥66）单件净赚 ¥46！',
      tipEn: 'Sichuan Tea is super cheap (¥20)—sell it in Dunhuang for ¥66!',
    },
    {
      id: 'hangzhou',
      zh: '杭州（临安）',
      en: 'Hangzhou',
      mx: 0.758,
      my: 0.692,
      emoji: '🛶',
      terrainZh: '江南鱼米之乡 · 丝绸之府',
      terrainEn: 'Jiangnan Silk Capital · Lush canals',
      waterCost: 1,
      neighbors: ['changan', 'chengdu'],
      prices: { silk: 22, tea: 26, porcelain: 34, jade: 68 },
      tipZh: '江南丝绸源头超便宜（¥22），西域美玉在此能卖出天价（¥68）！',
      tipEn: 'Origin of fine Silk (¥22); Western Jade sells for ¥68 here!',
    },
  ];

  const GOODS = [
    { id: 'silk', zh: '江南丝绸', en: 'Silk', emoji: '🧣' },
    { id: 'tea', zh: '高山名茶', en: 'Tea', emoji: '🍵' },
    { id: 'porcelain', zh: '青花瓷器', en: 'Porcelain', emoji: '🏺' },
    { id: 'jade', zh: '西域美玉', en: 'Jade', emoji: '💎' },
  ];

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function cityById(id) {
    return SILK_CITIES.find((c) => c.id === id) || SILK_CITIES[0];
  }

  function totalCargo(inv) {
    return GOODS.reduce((sum, g) => sum + (inv[g.id] || 0), 0);
  }

  function freshTierState(tier, seed) {
    const sNum = Number(seed) || 1;
    const startCase = sNum > 1 ? sNum % HERITAGE_CASES.length : 0;
    const startRegion = sNum > 1 ? sNum % PLANNER_REGIONS.length : 0;
    return {
      tier,
      score: 0,
      mistakes: 0,
      maxMistakes: 4,
      // Lv.1 Detective
      caseIndex: startCase,
      solvedCases: 0,
      targetCases: 5,
      revealedClues: 1,
      // Lv.2 City Planner
      regionIndex: startRegion,
      builtRegions: 0,
      targetRegions: 4,
      pickHouse: null,
      pickInfra: null,
      pickEco: null,
      // Lv.3 Silk Road Caravan
      caravan: {
        cityId: 'changan',
        gold: 200,
        targetGold: 420,
        water: 5,
        maxWater: 6,
        daysLeft: 8,
        maxCargo: 6,
        inv: { silk: 0, tea: 0, porcelain: 0, jade: 0 },
        visited: ['changan'],
      },
      lastFeedbackZh: tier === 1
        ? '🔍 欢迎加入中华非遗侦探团！阅读线索，在地图上指认宝物的真正故乡吧！'
        : tier === 2
          ? '🏗️ 一方水土养一方人！请根据当地气候地貌修建最适配的民居、水利与集市。'
          : '🐪 丝路商队从长安启程！低买高卖特产、穿越戈壁备足水源，8 天内赚满 ¥420！',
      lastFeedbackEn: tier === 1
        ? '🔍 Read the clues and identify each heritage treasure’s hometown on the China map!'
        : tier === 2
          ? '🏗️ Match vernacular housing, waterworks, and industry to each region’s real climate!'
          : '🐪 Buy local specialties cheap, pack water for the desert, and reach ¥420 in 8 days!',
      lastFeedbackKind: 'info',
      lastEvent: 'init',
      ok: true,
    };
  }

  function status(S) {
    if (S.tier === 1) {
      if (S.mistakes >= S.maxMistakes) return 'lost';
      return S.solvedCases >= S.targetCases ? 'won' : 'playing';
    }
    if (S.tier === 2) {
      if (S.mistakes >= S.maxMistakes) return 'lost';
      return S.builtRegions >= S.targetRegions ? 'won' : 'playing';
    }
    const c = S.caravan;
    if (c.gold >= c.targetGold) return 'won';
    if (c.daysLeft <= 0) return c.gold >= c.targetGold ? 'won' : 'lost';
    return 'playing';
  }

  function actions(S) {
    const out = [
      { id: 'tier-1', type: 'tier' },
      { id: 'tier-2', type: 'tier' },
      { id: 'tier-3', type: 'tier' },
    ];
    if (S.tier === 1) {
      for (let i = 0; i < 3; i++) {
        if (i >= S.revealedClues) out.push({ id: `clue-${i}`, type: 'clue', val: i });
      }
      if (S.revealedClues === 1) out.push({ id: 'clue-0', type: 'clue', val: 0 });
      CITIES.forEach((c) => out.push({ id: `guess-${c.id}`, type: 'guess', val: c.id }));
    } else if (S.tier === 2) {
      for (let i = 0; i < 4; i++) {
        out.push({ id: `house-${i}`, type: 'house', val: i });
        out.push({ id: `infra-${i}`, type: 'infra', val: i });
        out.push({ id: `eco-${i}`, type: 'eco', val: i });
      }
      out.push({ id: 'build-city', type: 'build' });
    } else {
      const c = S.caravan;
      const city = cityById(c.cityId);
      const used = totalCargo(c.inv);
      GOODS.forEach((g) => {
        if (used < c.maxCargo && c.gold >= city.prices[g.id]) {
          out.push({ id: `buy-${g.id}`, type: 'buy', val: g.id });
        }
        if (c.inv[g.id] > 0) {
          out.push({ id: `sell-${g.id}`, type: 'sell', val: g.id });
        }
      });
      if (c.water < c.maxWater && c.gold >= 10) {
        out.push({ id: 'buy-water', type: 'water' });
      }
      city.neighbors.forEach((nid) => {
        out.push({ id: `travel-${nid}`, type: 'travel', val: nid });
      });
    }
    return out;
  }

  function apply(S, a) {
    S.ok = true;
    S.lastEvent = a.id;

    if (a.id === 'tier-1' || a.id === 'tier-2' || a.id === 'tier-3') {
      const nextTier = Number(a.id.slice(-1));
      Object.assign(S, freshTierState(nextTier, S.seed));
      S.lastEvent = a.id;
      return;
    }

    if (S.tier === 1) {
      const cur = HERITAGE_CASES[S.caseIndex % HERITAGE_CASES.length];
      if (a.type === 'clue') {
        S.revealedClues = Math.min(3, Math.max(S.revealedClues, a.val + 1));
        S.lastFeedbackZh = `已展开第 ${S.revealedClues} 条线索，仔细观察地理与气候特征哦！`;
        S.lastFeedbackEn = `Revealed clue #${S.revealedClues}. Look closely at the climate & craft hints!`;
        S.lastFeedbackKind = 'info';
      } else if (a.type === 'guess') {
        if (a.val === cur.cityId) {
          const bonus = S.revealedClues === 1 ? 120 : S.revealedClues === 2 ? 100 : 85;
          S.score += bonus;
          S.solvedCases += 1;
          S.caseIndex += 1;
          S.revealedClues = 1;
          S.lastFeedbackZh = `🎉 破案成功（+${bonus} 分）！${cur.factZh}`;
          S.lastFeedbackEn = `🎉 Case solved (+${bonus})! ${cur.factEn}`;
          S.lastFeedbackKind = 'good';
          S.lastEvent = 'case-solved';
        } else {
          S.ok = false;
          S.mistakes += 1;
          const wrongCity = CITIES.find((c) => c.id === a.val);
          const pick = wrongCity ? wrongCity.shortZh : a.val;
          S.lastFeedbackZh = S.revealedClues >= 3
            ? `不是「${pick}」哦，再仔细对比三条气候与风物线索，看看哪座城市最吻合！`
            : `不是「${pick}」哦，试着再翻开一条地理线索吧！`;
          S.lastFeedbackEn = S.revealedClues >= 3
            ? `Not ${wrongCity ? wrongCity.en : a.val}. Compare all 3 climate & culture clues to find the best match!`
            : `Not ${wrongCity ? wrongCity.en : a.val}. Reveal another geography clue!`;
          S.lastFeedbackKind = 'bad';
          S.lastEvent = 'case-wrong';
        }
      }
      return;
    }

    if (S.tier === 2) {
      const reg = PLANNER_REGIONS[S.regionIndex % PLANNER_REGIONS.length];
      if (a.type === 'house') {
        S.pickHouse = a.val;
        S.lastFeedbackZh = `已选民居「${PLAN_HOUSES[a.val].zh}」：${PLAN_HOUSES[a.val].traitZh}`;
        S.lastFeedbackEn = `Picked housing: ${PLAN_HOUSES[a.val].en}`;
        S.lastFeedbackKind = 'info';
      } else if (a.type === 'infra') {
        S.pickInfra = a.val;
        S.lastFeedbackZh = `已选水利防灾「${PLAN_INFRA[a.val].zh}」：${PLAN_INFRA[a.val].traitZh}`;
        S.lastFeedbackEn = `Picked waterworks: ${PLAN_INFRA[a.val].en}`;
        S.lastFeedbackKind = 'info';
      } else if (a.type === 'eco') {
        S.pickEco = a.val;
        S.lastFeedbackZh = `已选特色产业「${PLAN_ECO[a.val].zh}」：${PLAN_ECO[a.val].traitZh}`;
        S.lastFeedbackEn = `Picked economy: ${PLAN_ECO[a.val].en}`;
        S.lastFeedbackKind = 'info';
      } else if (a.id === 'build-city') {
        if (S.pickHouse === null || S.pickInfra === null || S.pickEco === null) {
          S.ok = false;
          S.lastFeedbackZh = '请先配齐民居、水利防灾与特色产业三项方案再动工！';
          S.lastFeedbackEn = 'Select housing, waterworks, and economy before building!';
          S.lastFeedbackKind = 'bad';
          return;
        }
        const hOk = S.pickHouse === reg.best.house;
        const iOk = S.pickInfra === reg.best.infra;
        const eOk = S.pickEco === reg.best.eco;
        const pts = (hOk ? 34 : 10) + (iOk ? 33 : 10) + (eOk ? 33 : 10);
        if (pts >= 67) {
          S.score += pts;
          S.builtRegions += 1;
          S.regionIndex += 1;
          S.pickHouse = null;
          S.pickInfra = null;
          S.pickEco = null;
          S.lastFeedbackZh = `🏆 「${reg.zh}」规划验收 ${pts}/100 分！因地制宜、天人合一！`;
          S.lastFeedbackEn = `🏆 ${reg.en} built (${pts}/100)! Adapted to local climate!`;
          S.lastFeedbackKind = 'good';
          S.lastEvent = 'city-built';
        } else {
          S.ok = false;
          S.mistakes += 1;
          const issues = [];
          if (!hOk) issues.push(`民居不耐当地气候（建议：${PLAN_HOUSES[reg.best.house].zh}）`);
          if (!iOk) issues.push(`水利防灾未对症（建议：${PLAN_INFRA[reg.best.infra].zh}）`);
          if (!eOk) issues.push(`产业水土不服（建议：${PLAN_ECO[reg.best.eco].zh}）`);
          S.lastFeedbackZh = `规划仅 ${pts} 分（需 ≥67 分）！${issues[0]}`;
          S.lastFeedbackEn = `Score ${pts}/100 (need 67+). Adapt buildings to ${reg.climateEn}!`;
          S.lastFeedbackKind = 'bad';
          S.lastEvent = 'city-failed';
        }
      }
      return;
    }

    // Tier 3: Silk Road Caravan
    const c = S.caravan;
    const city = cityById(c.cityId);
    if (a.type === 'buy') {
      const p = city.prices[a.val];
      if (c.gold >= p && totalCargo(c.inv) < c.maxCargo) {
        c.gold -= p;
        c.inv[a.val] += 1;
        const g = GOODS.find((x) => x.id === a.val);
        S.lastFeedbackZh = `在${city.zh}以 ¥${p} 购入 1 箱${g.zh}，运去稀缺城市卖个好价钱！`;
        S.lastFeedbackEn = `Bought 1 ${g.en} for ¥${p} in ${city.en}.`;
        S.lastFeedbackKind = 'info';
      }
    } else if (a.type === 'sell') {
      const p = city.prices[a.val];
      if (c.inv[a.val] > 0) {
        c.inv[a.val] -= 1;
        c.gold += p;
        S.score = c.gold;
        const g = GOODS.find((x) => x.id === a.val);
        S.lastFeedbackZh = `💰 在${city.zh}以 ¥${p} 售出 1 箱${g.zh}！当前商队银两 ¥${c.gold}`;
        S.lastFeedbackEn = `💰 Sold 1 ${g.en} for ¥${p}! Gold: ¥${c.gold}`;
        S.lastFeedbackKind = 'good';
        S.lastEvent = 'trade-sell';
      }
    } else if (a.id === 'buy-water') {
      if (c.gold >= 10 && c.water < c.maxWater) {
        c.gold -= 10;
        c.water = Math.min(c.maxWater, c.water + 2);
        S.lastFeedbackZh = `💧 花费 ¥10 补给 2 份清水，当前水源 ${c.water}/${c.maxWater}。`;
        S.lastFeedbackEn = `💧 Bought +2 water for ¥10 (${c.water}/${c.maxWater}).`;
        S.lastFeedbackKind = 'info';
      }
    } else if (a.type === 'travel') {
      const dest = cityById(a.val);
      const cost = Math.max(city.waterCost, dest.waterCost);
      c.daysLeft -= 1;
      c.cityId = dest.id;
      if (!c.visited.includes(dest.id)) c.visited.push(dest.id);
      if (c.water >= cost) {
        c.water -= cost;
        S.lastFeedbackZh = `🐪 抵达「${dest.zh}」（消耗 ${cost} 份水源）！${dest.tipZh}`;
        S.lastFeedbackEn = `🐪 Arrived at ${dest.en} (-${cost} water). ${dest.tipEn}`;
        S.lastFeedbackKind = 'info';
        S.lastEvent = 'caravan-move';
      } else {
        S.ok = false;
        c.water = 0;
        c.gold = Math.max(0, c.gold - 35);
        S.lastFeedbackZh = `🌪️ 穿越戈壁水源不足（需 ${cost} 份）！遭遇风沙紧急雇向导花费 ¥35。`;
        S.lastFeedbackEn = `🌪️ Desert sandstorm with low water! Emergency guide cost ¥35.`;
        S.lastFeedbackKind = 'bad';
        S.lastEvent = 'caravan-storm';
      }
      S.score = c.gold;
    }
  }

  window.GEO_CATALOG = {
    CITIES, HERITAGE_CASES, PLANNER_REGIONS, PLAN_HOUSES, PLAN_INFRA, PLAN_ECO, SILK_CITIES, GOODS, cityById, totalCargo,
  };

  window.GAME_RULES = {
    init(seed) {
      return freshTierState(1, seed);
    },
    status,
    actions,
    apply,
    progress(S) {
      if (S.tier === 1) return clamp(S.solvedCases / S.targetCases, 0, 1);
      if (S.tier === 2) return clamp(S.builtRegions / S.targetRegions, 0, 1);
      return clamp((S.caravan.gold - 200) / (S.caravan.targetGold - 200), 0, 1);
    },
    phase(S) {
      return `geo_tier_${S.tier}`;
    },
    tags(S, a) {
      if (S.tier === 1 && a.type === 'guess') {
        const cur = HERITAGE_CASES[S.caseIndex % HERITAGE_CASES.length];
        return [a.val === cur.cityId ? 'K1:follow' : 'K1:violate'];
      }
      if (S.tier === 2 && a.id === 'build-city') {
        const reg = PLANNER_REGIONS[S.regionIndex % PLANNER_REGIONS.length];
        const ok = S.pickHouse === reg.best.house && S.pickInfra === reg.best.infra && S.pickEco === reg.best.eco;
        return [ok ? 'K2:follow' : 'K2:violate'];
      }
      if (S.tier === 3 && a.type === 'travel') {
        const dest = cityById(a.val);
        const cur = cityById(S.caravan.cityId);
        return [S.caravan.water >= Math.max(cur.waterCost, dest.waterCost) ? 'K3:follow' : 'K3:violate'];
      }
      return [];
    },
    env: {
      observe(S) {
        return {
          tier: S.tier,
          score: S.score,
          solvedCases: S.solvedCases,
          targetCases: S.targetCases,
          currentCase: S.tier === 1 ? clone(HERITAGE_CASES[S.caseIndex % HERITAGE_CASES.length]) : null,
          builtRegions: S.builtRegions,
          targetRegions: S.targetRegions,
          currentRegion: S.tier === 2 ? clone(PLANNER_REGIONS[S.regionIndex % PLANNER_REGIONS.length]) : null,
          picks: { house: S.pickHouse, infra: S.pickInfra, eco: S.pickEco },
          caravan: clone(S.caravan),
        };
      },
      task({ difficulty }) {
        return { tier: clamp((difficulty || 0) + 1, 1, 3) };
      },
      setup(S, task) {
        Object.assign(S, freshTierState(task.spec.tier || 1, S.seed));
      },
      verify(S) {
        const outcome = status(S);
        let stars = 0;
        if (outcome === 'won') {
          if (S.tier === 3) stars = S.caravan.gold >= 520 ? 3 : S.caravan.gold >= 460 ? 2 : 1;
          else stars = S.mistakes === 0 ? 3 : S.mistakes === 1 ? 2 : 1;
        }
        return {
          success: outcome === 'won',
          outcome,
          score: S.tier === 3 ? S.caravan.gold : S.score,
          metrics: { tier: S.tier, score: S.tier === 3 ? S.caravan.gold : S.score, mistakes: S.mistakes, stars },
        };
      },
    },
  };
})();
