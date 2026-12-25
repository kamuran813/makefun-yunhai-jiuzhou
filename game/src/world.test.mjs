// 云海九州世界数据测试：node game/src/world.test.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const W = require("./world.js");

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log("ok -", name); }
  else { fail++; console.log("FAIL -", name); }
}

ok(W.ORBS.length === 12, "十二灵珠齐全");
ok(W.REGIONS.length === 8, "八大区域");
ok(W.NPCS.length === 6, "六位村民");
ok(W.STAGES.length === 9, "九段主线任务");
ok(W.CHESTS.length === 6, "六个宝箱");
ok(W.GUARDS.length >= 12, "妖卫巡逻点充足");

const inWorld = (x, y) => x >= 0 && x <= W.WORLD.w && y >= 0 && y <= W.WORLD.h;
ok(W.ORBS.every(([x, y]) => inWorld(x, y)), "灵珠都在世界内");
ok(W.NPCS.every((n) => inWorld(n.x, n.y) && n.lines.length >= 3), "村民位置与对话完整");
ok(W.CHESTS.every((c) => W.ITEMS[c.loot]), "宝箱道具都在道具表里");
ok(W.NPCS.every((n) => n.gift === "orb" || n.gift === "coins" || W.ITEMS[n.gift]), "村民礼物合法");

// 每个区域至少有一颗灵珠或一位村民，玩家必须走遍地图
for (const r of W.REGIONS) {
  const hasOrb = W.ORBS.some(([x, y]) => W.dist(x, y, r.x, r.y) <= r.r + 260);
  const hasNpc = W.NPCS.some((n) => W.dist(n.x, n.y, r.x, r.y) <= r.r + 260);
  ok(hasOrb || hasNpc, `区域「${r.name}」有探索目标`);
}

ok(W.regionAt(470, 330)?.id === "palace", "玉宫区域判定");
ok(W.regionAt(1300, 1040)?.id === "village", "村庄区域判定");
ok(W.regionAt(10, 2540) === null, "世界角落无区域");

const g1 = W.guardStats(1, 1), g3 = W.guardStats(3, 5), boss = W.bossStats(5);
ok(g3.hp > g1.hp && g3.dmg > g1.dmg, "高阶妖卫更强");
ok(boss.hp > g3.hp * 3, "守将血量远超普通妖卫");
ok(W.xpForLevel(2) > W.xpForLevel(1), "升级经验递增");
ok(W.damageTaken(100, {}) === 100, "无防具全额伤害");
ok(W.damageTaken(100, { shield: 1 }) === 75, "龙鳞盾减伤25%");
ok(W.damageTaken(100, { shield: 1, mirror: 1 }) === 60, "盾镜叠加封顶40%");
ok(W.damageTaken(1, { shield: 1, mirror: 1 }) === 1, "伤害至少1点");

// 任务链可通关：模拟状态逐步满足
const s = { flags: {}, orbs: 0, nearestOrb: [0, 0] };
ok(!W.STAGES[0].check(s), "开局任务未完成");
s.flags.chief = 1; ok(W.STAGES[0].check(s), "拜访村长可完成");
s.flags.atao = 1; s.orbs = 4;
ok(W.STAGES[1].check(s) && W.STAGES[2].check(s), "樱林与初集灵珠可完成");
s.flags.farmer = 1; s.flags.fisher = 1; s.flags.merchant = 1; s.orbs = 12;
ok(W.STAGES[6].check(s), "集齐灵珠可完成");
s.flags.gatekeeper = 1; s.flags.bossDown = 1;
ok(W.STAGES[8].check(s), "登顶玉宫可通关");
ok(W.STAGES.every((st) => Array.isArray(st.target(s))), "每段任务都有路线终点");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
