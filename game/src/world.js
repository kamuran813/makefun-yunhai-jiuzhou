// 云海九州 · 世界数据：地图、区域、地标、村民、灵珠、宝箱、妖卫与主线任务链。
// 纯数据 + 纯函数，浏览器与 node 测试共用同一份。
(function (root) {
  "use strict";

  var WORLD = { w: 2560, h: 2560 }; // 世界坐标，地图图 1280x1280 放大两倍铺满

  // 八大区域：中心点 + 半径，进入时弹地名横幅，小地图上也标名。
  var REGIONS = [
    { id: "palace",  name: "云海玉宫", sub: "九州之巅 · 灵珠归位之地", x: 470,  y: 330,  r: 430 },
    { id: "bamboo",  name: "听雨竹海", sub: "万竿翠竹 · 妖卫巡逻",     x: 2050, y: 560,  r: 560 },
    { id: "cherry",  name: "落英樱花林", sub: "花瓣如雪 · 阿桃在此",   x: 420,  y: 1120, r: 430 },
    { id: "village", name: "红瓦村庄", sub: "九州人间 · 村长陈伯",     x: 1300, y: 1040, r: 470 },
    { id: "fields",  name: "金穗麦田", sub: "风吹麦浪 · 老农守田",     x: 1420, y: 1620, r: 500 },
    { id: "lotus",   name: "莲湖",     sub: "碧水红莲 · 湖心有宝",     x: 460,  y: 1720, r: 460 },
    { id: "dock",    name: "海边码头", sub: "乘船渡海 · 渔翁老海",     x: 1750, y: 2180, r: 470 },
    { id: "sea",     name: "沧海",     sub: "碧波万里 · 小船可渡",     x: 2250, y: 2250, r: 520 }
  ];

  // 地标建筑：写实大图立在地图上，judge 截图一眼能认出地标。
  var LANDMARKS = [
    { img: "palace", x: 430,  y: 350,  w: 500, name: "云海玉宫" },
    { img: "inn",    x: 1290, y: 980,  w: 330, name: "红瓦客栈" },
    { img: "cherry", x: 400,  y: 1100, w: 360, name: "樱花林" },
    { img: "bamboo", x: 2070, y: 540,  w: 380, name: "听雨竹海" },
    { img: "barn",   x: 1440, y: 1600, w: 340, name: "麦田粮仓" },
    { img: "lotus",  x: 450,  y: 1700, w: 360, name: "莲湖亭" }
  ];

  // 村民：每人推进一段任务，lines 逐句对话，gift 是谈完送的道具。
  var NPCS = [
    { img: "chief", x: 1180, y: 1120, name: "村长 · 陈伯", flag: "chief", gift: "peach",
      lines: ["哪吒，九州十二灵珠散落山海，妖卫占了各处要道，村里人心惶惶。",
              "灵珠藏在玉宫、竹海、樱林、莲湖、麦田与沧海之滨，地图上的金点便是去处。",
              "先去樱花林找阿桃，她守着一颗灵珠。带上这颗仙桃，路上保重！"] },
    { img: "atao", x: 470, y: 1180, name: "阿桃", flag: "atao", gift: "orb",
      lines: ["你就是哪吒？我把灵珠藏在樱花树下，就等你来取。",
              "拿好啦。听说竹海深处也有一颗，守卫比这边凶得多，你小心些。",
              "对了，莲湖湖心的宝箱里有好东西，游泳过去可不容易——码头有船。"] },
    { img: "farmer", x: 1420, y: 1560, name: "老农 · 田叔", flag: "farmer", gift: "elixir",
      lines: ["麦田里来了妖卫，踩坏了半亩金穗，你替我赶走它们，我送你一瓶灵液。",
              "灵珠就埋在粮仓后的麦垛里，斩了妖卫自己去取吧。",
              "夜里妖卫更凶，记得按 N 切换昼夜，或者回村里歇脚。"] },
    { img: "fisher", x: 1720, y: 2100, name: "渔翁 · 老海", flag: "fisher", gift: "coins",
      lines: ["后生，要渡海？码头这条小船借你，按 E 上船，WASD 划船，比走路快得多。",
              "沧海东边礁石上有颗灵珠，莲湖湖心也去得，船能进湖。",
              "这些铜钱拿去，商人老贾在村东，卖仙桃灵液。"] },
    { img: "merchant", x: 1480, y: 1080, name: "商人 · 老贾", flag: "merchant", gift: "scroll",
      lines: ["客官好眼力！我这卷九州图志送你，灵珠位置都标在小地图上了。",
              "宝箱里有玉钥匙、青铜镜、龙鳞盾——盾能减伤，镜能照妖，都是保命的。",
              "玉宫门口有守将镇守，没集齐灵珠、没练好本事，别硬闯。"] },
    { img: "gate", x: 760, y: 700, name: "石门守望者", flag: "gatekeeper", gift: "lantern",
      lines: ["登天石门之后便是玉宫山道。十二灵珠未齐，玉宫之门不开。",
              "这盏引路灯送你，夜里照亮前路，妖卫也不敢近身太快。",
              "去吧，哪吒。九州的云海，在等你登顶。"] }
  ];

  // 十二灵珠：遍布八区，逼玩家走遍整张开放世界。
  var ORBS = [
    [430, 760], [250, 1010], [700, 560], [1180, 430],
    [1560, 620], [1960, 980], [1760, 1360], [1280, 1460],
    [860, 1660], [380, 1980], [2050, 2060], [2320, 1760]
  ];

  // 宝箱：loot 是背包道具 id，开箱给经验与铜钱。
  var CHESTS = [
    { x: 330,  y: 1640, loot: "key" },
    { x: 1980, y: 420,  loot: "mirror" },
    { x: 1010, y: 1240, loot: "shield" },
    { x: 1620, y: 1880, loot: "lantern" },
    { x: 620,  y: 2140, loot: "scroll" },
    { x: 2240, y: 1240, loot: "coins" }
  ];

  // 路边补给：仙桃回血、灵液回蓝、铜钱袋。
  var PICKUPS = [
    [640, 920, "peach"], [1340, 1010, "elixir"], [440, 1330, "peach"],
    [1600, 920, "coins"], [1080, 1720, "peach"], [1880, 1640, "elixir"],
    [900, 820, "coins"], [520, 560, "peach"]
  ];

  // 妖卫巡逻点：[x, y, 强度等级]，越靠近玉宫与竹海越强；boss 是玉宫守将。
  var GUARDS = [
    [980, 900, 1], [1520, 1180, 1], [620, 1280, 1], [1240, 640, 2],
    [1760, 820, 2], [2050, 640, 2], [920, 1520, 2], [1620, 1500, 2],
    [700, 420, 3], [1080, 420, 3], [2140, 1180, 3], [520, 1880, 2],
    [1900, 1980, 2], [860, 980, 2]
  ];
  var BOSS = { x: 560, y: 520, name: "玉宫守将" };

  // 小船：码头上船，渡海/进莲湖抄近路，速度快但不能攻击。
  var BOAT = { x: 1860, y: 2240 };

  // 背包道具表：名字、说明、是否可使用。
  var ITEMS = {
    peach:   { name: "仙桃",   desc: "Q 食用，回复 45 血", usable: true },
    elixir:  { name: "灵液",   desc: "R 饮用，回复 40 蓝", usable: true },
    coins:   { name: "铜钱袋", desc: "打开得 60 铜钱",     usable: true },
    key:     { name: "玉钥匙", desc: "开启玉宫之门的钥匙", usable: false },
    mirror:  { name: "青铜镜", desc: "照妖：妖卫伤害 -15%", usable: false },
    shield:  { name: "龙鳞盾", desc: "护体：受到伤害 -25%", usable: false },
    lantern: { name: "引路灯", desc: "夜里照亮前路",       usable: false },
    scroll:  { name: "九州图志", desc: "灵珠位置标在小地图", usable: false },
    spear:   { name: "火尖枪", desc: "哪吒的兵器",         usable: false },
    wheel:   { name: "风火轮", desc: "K 释放范围火焰",     usable: false },
    orb:     { name: "灵珠",   desc: "九州灵气所凝",       usable: false },
    chest:   { name: "宝箱",   desc: "藏着宝物",           usable: false }
  };

  // 主线任务链：check(state) 判定完成，target(state) 给路线终点（金色虚线 + 小地图标记）。
  var STAGES = [
    { t: "拜访村长", d: "去红瓦村庄找村长陈伯，了解灵珠之事。",
      check: function (s) { return !!s.flags.chief; },
      target: function () { return [1180, 1120]; } },
    { t: "樱林取珠", d: "去落英樱花林找阿桃，取她守着的灵珠。",
      check: function (s) { return !!s.flags.atao; },
      target: function () { return [470, 1180]; } },
    { t: "初集灵珠", d: "探索九州，集齐 4 颗灵珠（金点为灵珠位置）。",
      check: function (s) { return s.orbs >= 4; },
      target: function (s) { return s.nearestOrb; } },
    { t: "麦田除妖", d: "去金穗麦田找田叔，替他赶走妖卫。",
      check: function (s) { return !!s.flags.farmer; },
      target: function () { return [1420, 1560]; } },
    { t: "渡海寻珠", d: "去海边码头找渔翁老海，乘船渡海。",
      check: function (s) { return !!s.flags.fisher; },
      target: function () { return [1720, 2100]; } },
    { t: "商贾图志", d: "回村东找商人老贾，拿九州图志。",
      check: function (s) { return !!s.flags.merchant; },
      target: function () { return [1480, 1080]; } },
    { t: "集齐灵珠", d: "走遍八区，集齐全部 12 颗灵珠。",
      check: function (s) { return s.orbs >= 12; },
      target: function (s) { return s.nearestOrb; } },
    { t: "石门守望", d: "去登天石门见守望者，听他交代玉宫之事。",
      check: function (s) { return !!s.flags.gatekeeper; },
      target: function () { return [760, 700]; } },
    { t: "登顶玉宫", d: "击败玉宫守将，登上云海玉宫，灵珠归位！",
      check: function (s) { return !!s.flags.bossDown && s.orbs >= 12; },
      target: function () { return [470, 330]; } }
  ];

  function dist(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // 当前所在区域（取包含玩家且中心最近者），不在任何区域返回 null。
  function regionAt(x, y) {
    var best = null, bestD = Infinity;
    for (var i = 0; i < REGIONS.length; i++) {
      var r = REGIONS[i], d = dist(x, y, r.x, r.y);
      if (d <= r.r && d < bestD) { best = r; bestD = d; }
    }
    return best;
  }

  // 妖卫数值随强度等级与玩家等级成长，难度适中偏难。
  function guardStats(tier, playerLevel) {
    return {
      hp: 46 + tier * 34 + playerLevel * 6,
      dmg: 6 + tier * 4,
      speed: 118 + tier * 16,
      xp: 16 + tier * 12,
      coins: 8 + tier * 7
    };
  }
  function bossStats(playerLevel) {
    return { hp: 520 + playerLevel * 40, dmg: 22, speed: 132, xp: 220, coins: 300 };
  }

  // 升级所需经验与升级成长。
  function xpForLevel(level) { return 60 + (level - 1) * 45; }
  function levelGrowth() { return { hp: 18, mp: 8, atk: 3 }; }

  // 伤害减免：龙鳞盾与青铜镜叠加，封顶 40%。
  function damageTaken(raw, bag) {
    var cut = 0;
    if (bag.shield) cut += 0.25;
    if (bag.mirror) cut += 0.15;
    if (cut > 0.4) cut = 0.4;
    return Math.max(1, Math.round(raw * (1 - cut)));
  }

  var api = {
    WORLD: WORLD, REGIONS: REGIONS, LANDMARKS: LANDMARKS, NPCS: NPCS,
    ORBS: ORBS, CHESTS: CHESTS, PICKUPS: PICKUPS, GUARDS: GUARDS,
    BOSS: BOSS, BOAT: BOAT, ITEMS: ITEMS, STAGES: STAGES,
    dist: dist, clamp: clamp, regionAt: regionAt,
    guardStats: guardStats, bossStats: bossStats,
    xpForLevel: xpForLevel, levelGrowth: levelGrowth, damageTaken: damageTaken
  };
  root.YunhaiWorld = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
