// 云海九州 · 开放世界主引擎：移动、战斗、任务、乘船、昼夜、小地图与路线。
(function () {
  "use strict";
  var W = window.YunhaiWorld, A = window.YunhaiAudio;
  var canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
  var mini = document.getElementById("mini"), mctx = mini.getContext("2d");
  var $ = function (id) { return document.getElementById(id); };

  // ---------- 素材 ----------
  var ASSET_NAMES = ["map", "hero", "chief", "atao", "farmer", "fisher", "gate", "guard",
    "swordsman", "merchant", "orb", "spear", "mirror", "key", "peach", "elixir", "coins",
    "scroll", "lantern", "shield", "wheel", "chest", "palace", "inn", "cherry", "bamboo",
    "barn", "lotus"];
  var IMG = {}, loaded = 0;
  ASSET_NAMES.forEach(function (name) {
    var im = new Image();
    im.onload = function () { loaded++; };
    im.src = "assets/" + name + (name === "map" ? ".jpg" : ".webp");
    IMG[name] = im;
  });

  // ---------- 状态 ----------
  var S = {
    started: false, paused: false, won: false, time: 0,
    dayT: 0.32, // 0..1 一天，0.25 清晨 0.5 正午 0.75 黄昏
    stage: 0, flags: {}, orbs: 0, coins: 30, kills: 0,
    bag: { spear: 1, wheel: 1, peach: 2, elixir: 1 },
    regionId: null, talk: null, nearestOrb: null
  };
  var P = {
    x: 1180, y: 1240, vx: 0, vy: 0, face: 1, aim: 0,
    hp: 120, maxHp: 120, mp: 60, maxMp: 60, xp: 0, level: 1, atk: 16,
    atkCd: 0, skillCd: 0, dashCd: 0, dashT: 0, hurtCd: 0, swingT: 0, walkT: 0,
    onBoat: false
  };
  var boat = { x: W.BOAT.x, y: W.BOAT.y };
  var orbs = W.ORBS.map(function (o) { return { x: o[0], y: o[1], got: false }; });
  var chests = W.CHESTS.map(function (c) { return { x: c.x, y: c.y, loot: c.loot, got: false }; });
  var pickups = W.PICKUPS.map(function (p) { return { x: p[0], y: p[1], kind: p[2], got: false }; });
  var npcs = W.NPCS.map(function (n) {
    return { img: n.img, x: n.x, y: n.y, name: n.name, flag: n.flag, gift: n.gift, lines: n.lines, bob: Math.random() * 6 };
  });
  function makeGuard(x, y, tier, isBoss) {
    var st = isBoss ? W.bossStats(P.level) : W.guardStats(tier, P.level);
    return { x: x, y: y, hx: x, hy: y, tier: tier, boss: !!isBoss,
      hp: st.hp, maxHp: st.hp, dmg: st.dmg, speed: st.speed, xp: st.xp, coins: st.coins,
      face: 1, atkCd: 0, wanderT: Math.random() * 3, tx: x, ty: y, flash: 0, dead: false, respawnT: 0 };
  }
  var guards = W.GUARDS.map(function (g) { return makeGuard(g[0], g[1], g[2], false); });
  var boss = makeGuard(W.BOSS.x, W.BOSS.y, 5, true);
  guards.push(boss);
  var particles = [], floaters = [];
  var cam = { x: P.x, y: P.y, zoom: 1 };
  var keys = {}, mouse = { x: 0, y: 0, down: false };
  var joy = { active: false, dx: 0, dy: 0 };

  // ---------- 工具 ----------
  function toast(text) {
    var el = $("toast"); el.textContent = text; el.style.opacity = 1;
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.style.opacity = 0; }, 2600);
  }
  function banner(title, sub) {
    var b = $("banner");
    b.querySelector("h1").textContent = title;
    b.querySelector("p").textContent = sub || "";
    b.style.opacity = 1;
    clearTimeout(banner._t); banner._t = setTimeout(function () { b.style.opacity = 0; }, 2800);
  }
  function burst(x, y, color, n, spd) {
    for (var i = 0; i < (n || 22); i++) {
      var a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * (spd || 190);
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: 0.55 + Math.random() * 0.5, t: 0, color: color, r: 2.5 + Math.random() * 4 });
    }
  }
  function floater(x, y, text, color) {
    floaters.push({ x: x, y: y, text: text, color: color || "#ffe2a0", t: 0 });
  }
  function addItem(id, n) { S.bag[id] = (S.bag[id] || 0) + (n || 1); }

  // ---------- HUD / 任务 ----------
  function refreshHUD() {
    $("lv").textContent = "Lv." + P.level + (P.onBoat ? " · 乘船中" : "");
    $("hpFill").style.width = Math.max(0, P.hp / P.maxHp * 100) + "%";
    $("hpText").textContent = "血 " + Math.ceil(P.hp) + "/" + P.maxHp;
    $("mpFill").style.width = Math.max(0, P.mp / P.maxMp * 100) + "%";
    $("mpText").textContent = "蓝 " + Math.floor(P.mp) + "/" + P.maxMp;
    var need = W.xpForLevel(P.level);
    $("xpFill").style.width = Math.min(100, P.xp / need * 100) + "%";
    $("xpText").textContent = "经验 " + P.xp + "/" + need;
    $("orbN").textContent = S.orbs + "/12";
    $("coinN").textContent = S.coins;
    $("killN").textContent = S.kills;
  }
  function questState() {
    var near = null, nd = Infinity;
    orbs.forEach(function (o) {
      if (o.got) return;
      var d = W.dist(P.x, P.y, o.x, o.y);
      if (d < nd) { nd = d; near = [o.x, o.y]; }
    });
    S.nearestOrb = near;
    return { flags: S.flags, orbs: S.orbs, nearestOrb: near };
  }
  function refreshQuest() {
    var st = W.STAGES[Math.min(S.stage, W.STAGES.length - 1)];
    $("questTitle").textContent = "主线 " + (S.stage + 1) + "/9 · " + st.t;
    $("questText").textContent = st.d;
    var tgt = st.target(questState());
    $("questHint").textContent = tgt
      ? "金色虚线为路线 · 距目标 " + Math.round(W.dist(P.x, P.y, tgt[0], tgt[1])) + " 步"
      : "";
    $("chain").innerHTML = W.STAGES.map(function (s, i) {
      var cls = i < S.stage ? "done" : (i === S.stage ? "cur" : "");
      var mark = i < S.stage ? "✓ " : (i === S.stage ? "▶ " : "· ");
      return '<div class="' + cls + '">' + mark + s.t + "</div>";
    }).join("");
  }
  function checkStage() {
    var advanced = false;
    while (S.stage < W.STAGES.length && W.STAGES[S.stage].check(questState())) {
      S.stage++; advanced = true;
    }
    if (advanced && S.stage < W.STAGES.length) {
      A.sfx("quest");
      toast("任务推进：" + W.STAGES[S.stage].t);
    }
    if (S.stage >= W.STAGES.length && !S.won) winGame();
    refreshQuest(); refreshHUD();
  }
  function gainXP(n) {
    P.xp += n;
    while (P.xp >= W.xpForLevel(P.level)) {
      P.xp -= W.xpForLevel(P.level);
      P.level++;
      var g = W.levelGrowth();
      P.maxHp += g.hp; P.maxMp += g.mp; P.atk += g.atk;
      P.hp = P.maxHp; P.mp = P.maxMp;
      A.sfx("level"); burst(P.x, P.y - 60, "#ffd23e", 42, 260);
      toast("升级！Lv." + P.level + " 攻击+" + g.atk);
    }
    refreshHUD();
  }

  // ---------- 对话 / 背包 ----------
  function startTalk(npc) {
    S.talk = { npc: npc, idx: 0 };
    $("talkImg").src = "assets/" + npc.img + ".webp";
    $("talkName").textContent = npc.name;
    $("talkText").textContent = npc.lines[0];
    $("talk").style.display = "block";
    A.sfx("talk");
  }
  function advanceTalk() {
    if (!S.talk) return false;
    var t = S.talk; t.idx++;
    if (t.idx < t.npc.lines.length) {
      $("talkText").textContent = t.npc.lines[t.idx];
      A.sfx("talk");
      return true;
    }
    $("talk").style.display = "none";
    var first = !S.flags[t.npc.flag];
    S.flags[t.npc.flag] = true;
    if (first && t.npc.gift) {
      if (t.npc.gift === "orb") { S.orbs = Math.min(12, S.orbs + 1); toast("获得灵珠！(" + S.orbs + "/12)"); A.sfx("orb"); }
      else if (t.npc.gift === "coins") { S.coins += 80; toast("获得铜钱 80"); A.sfx("coin"); }
      else { addItem(t.npc.gift); toast("获得 " + W.ITEMS[t.npc.gift].name); A.sfx("quest"); }
      burst(P.x, P.y - 70, "#ffe2a0", 30, 220);
    }
    S.talk = null;
    checkStage();
    return true;
  }
  function renderBag() {
    var ids = Object.keys(S.bag).filter(function (id) { return S.bag[id] > 0; });
    $("slots").innerHTML = ids.map(function (id) {
      var it = W.ITEMS[id] || { name: id, desc: "" };
      return '<div class="slot"><img src="assets/' + id + '.webp" alt="">' +
        "<b>" + it.name + " ×" + S.bag[id] + "</b><span>" + it.desc + "</span>" +
        (it.usable ? '<br><button data-use="' + id + '">使用</button>' : "") + "</div>";
    }).join("") || "<p>背包是空的，去开宝箱吧。</p>";
    Array.prototype.forEach.call($("slots").querySelectorAll("[data-use]"), function (btn) {
      btn.onclick = function () { useItem(btn.getAttribute("data-use")); renderBag(); };
    });
  }
  function toggleBag(force) {
    var el = $("bag");
    var show = typeof force === "boolean" ? force : el.style.display !== "block";
    if (show) renderBag();
    el.style.display = show ? "block" : "none";
  }
  function useItem(id) {
    if (!S.bag[id]) return;
    if (id === "peach") { P.hp = Math.min(P.maxHp, P.hp + 45); floater(P.x, P.y - 110, "+45 血", "#8fe6a8"); }
    else if (id === "elixir") { P.mp = Math.min(P.maxMp, P.mp + 40); floater(P.x, P.y - 110, "+40 蓝", "#7df0ff"); }
    else if (id === "coins") { S.coins += 60; floater(P.x, P.y - 110, "+60 铜钱", "#ffd23e"); }
    else return;
    S.bag[id]--; A.sfx("eat"); refreshHUD();
  }

  // ---------- 战斗 ----------
  function damageGuard(g, dmg, kx, ky) {
    if (g.dead) return;
    g.hp -= dmg; g.flash = 0.15;
    g.x += kx || 0; g.y += ky || 0;
    floater(g.x, g.y - 120, "-" + dmg, "#ffb04e");
    burst(g.x, g.y - 60, "#ff8a5a", 12, 180);
    A.sfx("hit");
    if (g.hp <= 0) {
      g.dead = true; g.respawnT = g.boss ? Infinity : 45;
      S.kills++; S.coins += g.coins;
      burst(g.x, g.y - 60, g.boss ? "#ffd23e" : "#c9a7ff", g.boss ? 80 : 34, 300);
      floater(g.x, g.y - 150, (g.boss ? "守将已败！" : "斩妖") + " +" + g.xp + "经验", "#ffe2a0");
      gainXP(g.xp);
      if (g.boss) { S.flags.bossDown = true; toast("玉宫守将已败，登上玉宫！"); }
      checkStage();
    }
    refreshHUD();
  }
  function attack() {
    if (P.atkCd > 0 || P.onBoat || S.talk) return;
    P.atkCd = 0.34; P.swingT = 0.22;
    A.sfx("swing");
    var range = 138;
    guards.forEach(function (g) {
      if (g.dead) return;
      var d = W.dist(P.x, P.y, g.x, g.y);
      if (d > range) return;
      var ang = Math.atan2(g.y - P.y, g.x - P.x);
      var diff = Math.abs(((ang - P.aim + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff < 1.25 || d < 62) {
        damageGuard(g, P.atk + Math.floor(Math.random() * 7),
          Math.cos(ang) * 26, Math.sin(ang) * 18);
      }
    });
  }
  function skill() {
    if (P.skillCd > 0 || P.onBoat || S.talk) return;
    if (P.mp < 25) { toast("蓝不够，喝灵液（R）"); return; }
    P.mp -= 25; P.skillCd = 1.6;
    A.sfx("skill");
    burst(P.x, P.y - 40, "#ff9a3e", 56, 340);
    burst(P.x, P.y - 40, "#ffd23e", 36, 240);
    guards.forEach(function (g) {
      if (g.dead) return;
      var d = W.dist(P.x, P.y, g.x, g.y);
      if (d < 205) {
        var ang = Math.atan2(g.y - P.y, g.x - P.x);
        damageGuard(g, Math.round(P.atk * 1.7), Math.cos(ang) * 54, Math.sin(ang) * 38);
      }
    });
    refreshHUD();
  }
  function hurtPlayer(raw) {
    if (P.hurtCd > 0 || P.dashT > 0 || S.won) return;
    var dmg = W.damageTaken(raw, S.bag);
    P.hp -= dmg; P.hurtCd = 0.55;
    floater(P.x, P.y - 125, "-" + dmg, "#ff7a6a");
    burst(P.x, P.y - 60, "#ff5a4e", 14, 190);
    A.sfx("hurt");
    if (P.hp <= 0) {
      A.sfx("death");
      toast("你倒下了……村民把你救回了红瓦村庄");
      P.hp = P.maxHp; P.mp = P.maxMp; P.onBoat = false;
      P.x = 1180; P.y = 1240; S.coins = Math.max(0, S.coins - 20);
      banner("红瓦村庄", "休整再战 · 铜钱 -20");
    }
    refreshHUD();
  }

  // ---------- 交互 ----------
  function nearestInteract() {
    var best = null, bd = 120;
    npcs.forEach(function (n) {
      var d = W.dist(P.x, P.y, n.x, n.y);
      if (d < bd) { bd = d; best = { kind: "npc", npc: n, label: "E 与" + n.name + "对话" }; }
    });
    chests.forEach(function (c) {
      if (c.got) return;
      var d = W.dist(P.x, P.y, c.x, c.y);
      if (d < bd) { bd = d; best = { kind: "chest", chest: c, label: "E 开宝箱" }; }
    });
    var boatD = P.onBoat ? 0 : W.dist(P.x, P.y, boat.x, boat.y);
    if (P.onBoat) best = { kind: "boat", label: "E 下船" };
    else if (boatD < 130 && boatD < bd) best = { kind: "boat", label: "E 上船渡海" };
    return best;
  }
  function interact() {
    if (advanceTalk()) return;
    var it = nearestInteract();
    if (!it) return;
    if (it.kind === "npc") startTalk(it.npc);
    else if (it.kind === "boat") {
      P.onBoat = !P.onBoat;
      if (P.onBoat) { P.x = boat.x; P.y = boat.y; toast("乘船中：WASD 划船，速度更快，不能攻击"); }
      else { boat.x = P.x; boat.y = P.y; toast("已下船"); }
      A.sfx("boat"); refreshHUD();
    } else if (it.kind === "chest") {
      var c = it.chest; c.got = true;
      addItem(c.loot); S.coins += 40;
      A.sfx("chest"); burst(c.x, c.y - 50, "#ffd23e", 44, 260);
      toast("宝箱：获得 " + W.ITEMS[c.loot].name + " + 铜钱40");
      gainXP(24); checkStage();
    }
  }

  // ---------- 输入 ----------
  window.addEventListener("keydown", function (e) {
    var k = e.key.toLowerCase();
    keys[k] = true;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) >= 0) e.preventDefault();
    if (!S.started) return;
    if (k === "e") interact();
    else if (k === "j") attack();
    else if (k === "k") skill();
    else if (k === "b") toggleBag();
    else if (k === "q") useItem("peach");
    else if (k === "r") useItem("elixir");
    else if (k === "m") toggleSoundUI();
    else if (k === "n") toggleDay();
    else if (k === "p") { S.paused = !S.paused; toast(S.paused ? "已暂停" : "继续"); }
    else if (k === " " && P.dashCd <= 0 && !P.onBoat) {
      P.dashCd = 1.1; P.dashT = 0.24; A.sfx("dash");
      burst(P.x, P.y - 30, "#9be7ff", 18, 170);
    }
  });
  window.addEventListener("keyup", function (e) { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener("mousemove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener("mousedown", function (e) {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.down = true;
    if (S.started && !S.talk) attack();
    else if (S.talk) advanceTalk();
  });
  window.addEventListener("mouseup", function () { mouse.down = false; });
  canvas.addEventListener("wheel", function (e) {
    cam.zoom = W.clamp(cam.zoom * (e.deltaY < 0 ? 1.09 : 0.92), 0.62, 1.5);
  }, { passive: true });

  // 触屏摇杆 + 按钮
  var joyEl = $("joy"), stick = $("stick");
  function joyMove(e) {
    var r = joyEl.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = e.clientX - cx, dy = e.clientY - cy;
    var d = Math.hypot(dx, dy), max = 42;
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    stick.style.transform = "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px))";
    joy.dx = dx / max; joy.dy = dy / max; joy.active = true;
  }
  joyEl.addEventListener("pointerdown", function (e) { joyEl.setPointerCapture(e.pointerId); joyMove(e); });
  joyEl.addEventListener("pointermove", function (e) { if (joy.active) joyMove(e); });
  function joyEnd() { joy.active = false; joy.dx = 0; joy.dy = 0; stick.style.transform = "translate(-50%,-50%)"; }
  joyEl.addEventListener("pointerup", joyEnd);
  joyEl.addEventListener("pointercancel", joyEnd);
  $("tAtk").onclick = attack;
  $("tSkill").onclick = skill;
  $("tTalk").onclick = interact;
  $("talk").onclick = advanceTalk;
  $("bagBtn").onclick = function () { toggleBag(); };
  $("bagClose").onclick = function () { toggleBag(false); };
  $("helpBtn").onclick = function () { $("help").style.display = "block"; };
  $("helpClose").onclick = function () { $("help").style.display = "none"; };
  function toggleSoundUI() {
    var on = A.toggle();
    $("soundBtn").textContent = on ? "🔊 音效开" : "🔇 音效关";
  }
  $("soundBtn").onclick = toggleSoundUI;
  function toggleDay() {
    // 在白天与夜晚之间跳：0.38 上午 / 0.92 深夜
    S.dayT = (S.dayT > 0.68 && S.dayT < 1) || S.dayT < 0.18 ? 0.38 : 0.92;
    toast(isNight() ? "夜幕降临，妖卫更凶" : "天亮了");
  }
  $("dayBtn").onclick = toggleDay;
  function isNight() { return S.dayT > 0.78 || S.dayT < 0.2; }
  function darkness() {
    // 正午 0，深夜 0.52，黄昏/清晨渐变
    var t = S.dayT;
    if (t > 0.3 && t < 0.68) return 0;
    if (t >= 0.68 && t < 0.82) return (t - 0.68) / 0.14 * 0.52;
    if (t >= 0.82 || t < 0.14) return 0.52;
    return (0.3 - t) / 0.16 * 0.52;
  }

  function winGame() {
    S.won = true;
    A.sfx("win");
    burst(P.x, P.y - 90, "#ffd23e", 90, 360);
    $("winText").textContent = "十二灵珠归位，云海玉宫重光。等级 Lv." + P.level +
      " · 斩妖 " + S.kills + " · 铜钱 " + S.coins + "。九州任你继续探索！";
    $("win").style.display = "grid";
  }
  $("again").onclick = function () { location.reload(); };
  $("play").onclick = function () {
    A.init();
    S.started = true;
    $("start").style.display = "none";
    banner("红瓦村庄", "先找村长陈伯");
    refreshQuest(); refreshHUD();
  };

  // ---------- 更新 ----------
  function update(dt) {
    S.time += dt;
    S.dayT = (S.dayT + dt / 240) % 1; // 一天 4 分钟
    var hour = Math.floor(S.dayT * 24);
    $("clock").textContent = (isNight() ? "🌙 夜晚 " : "☀ 白天 ") +
      String(hour).padStart(2, "0") + ":00";
    P.atkCd -= dt; P.skillCd -= dt; P.dashCd -= dt; P.dashT -= dt; P.hurtCd -= dt; P.swingT -= dt;
    P.mp = Math.min(P.maxMp, P.mp + dt * 2.2);
    if (S.talk || S.paused) return;

    // 移动：键盘 / 摇杆，Shift 疾跑，船更快，闪避爆发
    var mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    var my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    if (joy.active) { mx += joy.dx; my += joy.dy; }
    var len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; len = 1; }
    var speed = P.onBoat ? 430 : (keys.shift ? 360 : 252);
    if (P.dashT > 0) speed = 780;
    P.vx = mx * speed; P.vy = my * speed;
    P.x = W.clamp(P.x + P.vx * dt, 60, W.WORLD.w - 60);
    P.y = W.clamp(P.y + P.vy * dt, 90, W.WORLD.h - 50);
    if (len > 0.1) {
      P.walkT += dt * (P.onBoat ? 4 : 10);
      if (mx !== 0) P.face = mx > 0 ? 1 : -1;
      if (P.onBoat) {
        boat.x = P.x; boat.y = P.y;
        // 船尾水花：划船时溅起白色浪花，渡海有速度感
        if (Math.random() < 0.55) {
          particles.push({ x: P.x - mx * 70 + (Math.random() - 0.5) * 40,
            y: P.y + 18 - my * 30, vx: -mx * 90, vy: -30 - Math.random() * 50,
            life: 0.6, t: 0, color: "#dff6ff", r: 3 + Math.random() * 4 });
        }
      }
    }
    // 守将警戒：进入玉宫守将范围时警告一次，难度提示不偷袭
    if (!boss.dead && !S.flags.bossWarned && W.dist(P.x, P.y, boss.x, boss.y) < 520) {
      S.flags.bossWarned = true;
      A.sfx("boss");
      banner("玉宫守将", "集齐灵珠再来 · K 风火轮 · 空格闪避");
    }
    // 瞄准：鼠标方向优先，无鼠标移动时用移动方向
    var rect = canvas.getBoundingClientRect();
    var wx = cam.x + (mouse.x - rect.width / 2) / viewScale();
    var wy = cam.y + (mouse.y - rect.height / 2) / viewScale();
    if (mouse.x || mouse.y) P.aim = Math.atan2(wy - P.y, wx - P.x);
    else if (len > 0.1) P.aim = Math.atan2(my, mx);
    if (mouse.down && P.atkCd <= 0) attack();

    // 区域横幅
    var region = W.regionAt(P.x, P.y);
    if (region && region.id !== S.regionId) {
      S.regionId = region.id;
      if (S.started) banner(region.name, region.sub);
    }

    // 灵珠 / 补给拾取
    orbs.forEach(function (o) {
      if (!o.got && W.dist(P.x, P.y, o.x, o.y) < 58) {
        o.got = true; S.orbs++;
        A.sfx("orb"); burst(o.x, o.y - 40, "#7df0ff", 40, 260);
        toast("获得灵珠！(" + S.orbs + "/12)");
        gainXP(30); checkStage();
      }
    });
    pickups.forEach(function (p) {
      if (!p.got && W.dist(P.x, P.y, p.x, p.y) < 52) {
        p.got = true;
        if (p.kind === "coins") { S.coins += 35; toast("铜钱 +35"); A.sfx("coin"); }
        else { addItem(p.kind); toast("拾取 " + W.ITEMS[p.kind].name); A.sfx("talk"); }
        refreshHUD();
      }
    });

    // 妖卫 AI：巡逻、追击、攻击，夜里更凶；普通妖卫会重生，守将不会
    // 截图模式冻结妖卫，画面定格在摆好的构图上
    if (!S.shot) guards.forEach(function (g) {
      if (g.dead) {
        if (g.respawnT !== Infinity) {
          g.respawnT -= dt;
          if (g.respawnT <= 0) {
            var fresh = makeGuard(g.hx, g.hy, g.tier, false);
            g.hp = fresh.hp; g.maxHp = fresh.maxHp; g.x = g.hx; g.y = g.hy; g.dead = false;
          }
        }
        return;
      }
      g.flash -= dt; g.atkCd -= dt;
      var d = W.dist(P.x, P.y, g.x, g.y);
      var aggro = g.boss ? 460 : 340;
      var tx, ty, sp = g.speed * (isNight() ? 1.18 : 1);
      if (d < aggro && !P.onBoat) { tx = P.x; ty = P.y; }
      else if (d < aggro && P.onBoat) { tx = g.hx; ty = g.hy; } // 船上妖卫够不着
      else {
        g.wanderT -= dt;
        if (g.wanderT <= 0) {
          g.wanderT = 2 + Math.random() * 2.5;
          g.tx = g.hx + (Math.random() - 0.5) * 320;
          g.ty = g.hy + (Math.random() - 0.5) * 320;
        }
        tx = g.tx; ty = g.ty; sp *= 0.45;
      }
      var gd = W.dist(g.x, g.y, tx, ty);
      if (gd > (d < aggro && !P.onBoat ? 74 : 12)) {
        g.x += (tx - g.x) / gd * sp * dt;
        g.y += (ty - g.y) / gd * sp * dt;
        g.face = tx >= g.x ? 1 : -1;
      }
      if (d < 86 && g.atkCd <= 0 && !P.onBoat) {
        g.atkCd = g.boss ? 0.9 : 1.15;
        hurtPlayer(g.dmg + Math.floor(Math.random() * 5));
      }
    });

    // 粒子与飘字
    particles = particles.filter(function (p) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
      return p.t < p.life;
    });
    floaters = floaters.filter(function (f) { f.t += dt; f.y -= 46 * dt; return f.t < 1.15; });

    cam.x += (P.x - cam.x) * Math.min(1, dt * 5);
    cam.y += (P.y - cam.y) * Math.min(1, dt * 5);
    if (Math.floor(S.time * 2) !== update._lastHalf) {
      update._lastHalf = Math.floor(S.time * 2);
      refreshQuest(); refreshHUD();
    }
  }

  // ---------- 绘制 ----------
  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + "px"; canvas.style.height = innerHeight + "px";
    canvas._dpr = dpr;
  }
  window.addEventListener("resize", resize); resize();
  function viewScale() {
    // 世界 920 单位高铺满屏幕，再乘滚轮缩放
    return (innerHeight / 920) * cam.zoom;
  }
  function drawSprite(img, x, y, h, face, flash) {
    if (!img || !img.complete || !img.naturalWidth) return;
    var w = h * img.naturalWidth / img.naturalHeight;
    ctx.save();
    ctx.translate(x, y);
    if (face < 0) ctx.scale(-1, 1);
    if (flash > 0) ctx.filter = "brightness(2.2) saturate(0.4)";
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }
  function shadow(x, y, rx) {
    ctx.save();
    ctx.fillStyle = "rgba(10,40,30,0.32)";
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function label(x, y, text, color, size) {
    ctx.save();
    ctx.font = "800 " + (size || 25) + "px 'Microsoft YaHei',sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(6,30,36,0.85)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color || "#fff3cf";
    ctx.fillText(text, x, y);
    ctx.restore();
  }
  function draw() {
    var dpr = canvas._dpr || 1, scale = viewScale() * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#6fae7d"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale,
      canvas.width / 2 - cam.x * scale, canvas.height / 2 - cam.y * scale);
    var viewW = canvas.width / scale, viewH = canvas.height / scale;
    var vx = cam.x - viewW / 2 - 80, vy = cam.y - viewH / 2 - 80;
    // 地图底图
    if (IMG.map.complete && IMG.map.naturalWidth) {
      ctx.drawImage(IMG.map, 0, 0, W.WORLD.w, W.WORLD.h);
    }
    // 任务路线：金色虚线 + 终点光柱
    var stage = W.STAGES[Math.min(S.stage, W.STAGES.length - 1)];
    var tgt = S.started ? stage.target(questState()) : null;
    if (tgt) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,210,62,0.95)"; ctx.lineWidth = 7;
      ctx.setLineDash([26, 20]); ctx.lineDashOffset = -S.time * 90;
      ctx.beginPath(); ctx.moveTo(P.x, P.y - 20); ctx.lineTo(tgt[0], tgt[1] - 20); ctx.stroke();
      ctx.setLineDash([]);
      var pulse = 34 + Math.sin(S.time * 4) * 8;
      ctx.strokeStyle = "rgba(255,226,160,0.95)"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(tgt[0], tgt[1] - 20, pulse, 0, Math.PI * 2); ctx.stroke();
      var grad = ctx.createLinearGradient(0, tgt[1] - 340, 0, tgt[1]);
      grad.addColorStop(0, "rgba(255,226,160,0)"); grad.addColorStop(1, "rgba(255,226,160,0.4)");
      ctx.fillStyle = grad;
      ctx.fillRect(tgt[0] - 17, tgt[1] - 340, 34, 340);
      ctx.restore();
    }
    // 灵珠光晕与本体
    orbs.forEach(function (o) {
      if (o.got || o.x < vx || o.y < vy || o.x > vx + viewW + 160 || o.y > vy + viewH + 160) return;
      var bobY = Math.sin(S.time * 2.6 + o.x) * 9;
      var g = ctx.createRadialGradient(o.x, o.y - 52 + bobY, 4, o.x, o.y - 52 + bobY, 74);
      g.addColorStop(0, "rgba(160,240,255,0.85)"); g.addColorStop(1, "rgba(160,240,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(o.x, o.y - 52 + bobY, 74, 0, Math.PI * 2); ctx.fill();
      drawSprite(IMG.orb, o.x, o.y + bobY, 86, 1, 0);
      label(o.x, o.y + 34, "灵珠", "#bdf3ff", 24);
    });
    pickups.forEach(function (p) {
      if (p.got) return;
      var bobY = Math.sin(S.time * 3 + p.x) * 6;
      shadow(p.x, p.y + 4, 30);
      drawSprite(IMG[p.kind], p.x, p.y + bobY, 66, 1, 0);
    });
    chests.forEach(function (c) {
      shadow(c.x, c.y + 6, 52);
      drawSprite(IMG.chest, c.x, c.y, 96, 1, 0);
      if (!c.got) label(c.x, c.y + 38, "宝箱", "#ffe2a0", 24);
    });
    // 小船（木船造型 + 风帆，码头地标）
    (function drawBoat() {
      ctx.save(); ctx.translate(boat.x, boat.y);
      ctx.fillStyle = "rgba(8,60,80,0.35)";
      ctx.beginPath(); ctx.ellipse(0, 16, 96, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8a5a2e";
      ctx.beginPath();
      ctx.moveTo(-92, -6); ctx.lineTo(92, -6); ctx.lineTo(58, 30); ctx.lineTo(-58, 30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a8743c"; ctx.fillRect(-92, -16, 184, 14);
      ctx.strokeStyle = "#6e4520"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, -128); ctx.stroke();
      ctx.fillStyle = "#fff6df";
      ctx.beginPath(); ctx.moveTo(4, -126); ctx.lineTo(66, -34); ctx.lineTo(4, -34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e04a3a";
      ctx.beginPath(); ctx.moveTo(0, -128); ctx.lineTo(40, -116); ctx.lineTo(0, -104); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (!P.onBoat) label(boat.x, boat.y + 62, "渡海小船", "#d8f4ff", 24);
    })();

    // 按 y 排序的立绘层：地标、村民、妖卫、主角
    var layer = [];
    W.LANDMARKS.forEach(function (l) {
      layer.push({ y: l.y + l.w * 0.32, f: function () {
        shadow(l.x, l.y + l.w * 0.32, l.w * 0.42);
        var im = IMG[l.img];
        if (im.complete && im.naturalWidth) {
          var h = l.w * im.naturalHeight / im.naturalWidth;
          // 地标图圆角裁切 + 金边，像立在世界里的明信片，不露方边
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(l.x - l.w / 2, l.y + l.w * 0.32 - h, l.w, h, 42);
          ctx.clip();
          ctx.drawImage(im, l.x - l.w / 2, l.y + l.w * 0.32 - h, l.w, h);
          ctx.restore();
          ctx.save();
          ctx.strokeStyle = "rgba(255,214,130,0.65)"; ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(l.x - l.w / 2, l.y + l.w * 0.32 - h, l.w, h, 42);
          ctx.stroke();
          ctx.restore();
        }
        label(l.x, l.y + l.w * 0.32 + 36, l.name, "#fff3cf", 27);
      } });
    });
    npcs.forEach(function (n) {
      layer.push({ y: n.y, f: function () {
        shadow(n.x, n.y + 4, 42);
        var bobY = Math.sin(S.time * 2 + n.bob) * 4;
        drawSprite(IMG[n.img], n.x, n.y + bobY, 168, P.x >= n.x ? 1 : -1, 0);
        label(n.x, n.y + 36, n.name, "#d8f4ff", 24);
        if (!S.flags[n.flag]) label(n.x, n.y - 186 + bobY, "！", "#ffd23e", 44);
      } });
    });
    guards.forEach(function (g) {
      if (g.dead) return;
      layer.push({ y: g.y, f: function () {
        shadow(g.x, g.y + 5, g.boss ? 74 : 48);
        var h = g.boss ? 268 : 178;
        drawSprite(IMG[g.boss ? "swordsman" : "guard"], g.x, g.y, h, g.face, g.flash);
        label(g.x, g.y + 38, g.boss ? "玉宫守将" : "妖卫 Lv." + g.tier,
          g.boss ? "#ffb04e" : "#ffc9c2", g.boss ? 28 : 22);
        // 血条
        var bw = g.boss ? 150 : 92;
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillRect(g.x - bw / 2, g.y - h - 26, bw, 11);
        ctx.fillStyle = g.boss ? "#ff9a3e" : "#ff5a4e";
        ctx.fillRect(g.x - bw / 2 + 1, g.y - h - 25, (bw - 2) * Math.max(0, g.hp / g.maxHp), 9);
      } });
    });
    layer.push({ y: P.y, f: function () {
      if (!P.onBoat) shadow(P.x, P.y + 5, 46);
      var bobY = Math.abs(Math.sin(P.walkT)) * -7;
      var blink = P.hurtCd > 0.25 && Math.floor(S.time * 16) % 2 === 0;
      if (!blink) drawSprite(IMG.hero, P.x, P.y + bobY, 182, P.face, 0);
      // 挥枪弧光
      if (P.swingT > 0) {
        ctx.save();
        ctx.translate(P.x, P.y - 78); ctx.rotate(P.aim);
        ctx.strokeStyle = "rgba(255,190,90,0.95)"; ctx.lineWidth = 13; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, 112, -0.9, 0.9); ctx.stroke();
        ctx.strokeStyle = "rgba(255,240,200,0.9)"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, 126, -0.7, 0.7); ctx.stroke();
        ctx.restore();
      }
      label(P.x, P.y + 40, "哪吒", "#ffe2a0", 25);
    } });
    layer.sort(function (a, b) { return a.y - b.y; });
    layer.forEach(function (item) { item.f(); });

    // 粒子 / 飘字
    particles.forEach(function (p) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    floaters.forEach(function (f) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
      label(f.x, f.y, f.text, f.color, 28);
      ctx.restore();
    });

    // 昼夜罩层 + 引路灯光晕
    var dark = darkness();
    if (dark > 0.01) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "rgba(8,16,52," + dark + ")";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      var px = canvas.width / 2 + (P.x - cam.x) * scale;
      var py = canvas.height / 2 + (P.y - cam.y) * scale;
      var r = (S.bag.lantern ? 430 : 300) * dpr;
      var glow = ctx.createRadialGradient(px, py, 30, px, py, r);
      glow.addColorStop(0, "rgba(255,214,130,0.34)");
      glow.addColorStop(1, "rgba(255,214,130,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
    // 交互提示
    if (S.started && !S.talk) {
      var it = nearestInteract();
      if (it) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.font = "800 " + 19 * dpr + "px 'Microsoft YaHei',sans-serif";
        ctx.textAlign = "center";
        var tw = ctx.measureText(it.label).width + 36 * dpr;
        ctx.fillStyle = "rgba(8,38,48,0.88)";
        ctx.beginPath();
        ctx.roundRect(canvas.width / 2 - tw / 2, canvas.height - 92 * dpr, tw, 42 * dpr, 14 * dpr);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,214,130,0.9)"; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
        ctx.fillStyle = "#ffe2a0";
        ctx.fillText(it.label, canvas.width / 2, canvas.height - 64 * dpr);
      }
    }
    drawMini(tgt);
  }
  function drawMini(tgt) {
    var mw = mini.width, mh = mini.height, k = mw / W.WORLD.w;
    mctx.clearRect(0, 0, mw, mh);
    if (IMG.map.complete && IMG.map.naturalWidth) mctx.drawImage(IMG.map, 0, 0, mw, mh);
    // 区域名
    mctx.font = "700 10px 'Microsoft YaHei',sans-serif"; mctx.textAlign = "center";
    W.REGIONS.forEach(function (r) {
      mctx.lineWidth = 3; mctx.strokeStyle = "rgba(6,30,36,0.8)";
      mctx.strokeText(r.name, r.x * k, r.y * k);
      mctx.fillStyle = "#fff3cf"; mctx.fillText(r.name, r.x * k, r.y * k);
    });
    // 路线
    if (tgt) {
      mctx.strokeStyle = "rgba(255,210,62,0.95)"; mctx.lineWidth = 2.4;
      mctx.setLineDash([5, 4]); mctx.lineDashOffset = -S.time * 22;
      mctx.beginPath(); mctx.moveTo(P.x * k, P.y * k); mctx.lineTo(tgt[0] * k, tgt[1] * k); mctx.stroke();
      mctx.setLineDash([]);
      mctx.fillStyle = "#ffd23e";
      mctx.beginPath(); mctx.arc(tgt[0] * k, tgt[1] * k, 5.5, 0, Math.PI * 2); mctx.fill();
    }
    orbs.forEach(function (o) {
      if (o.got) return;
      mctx.fillStyle = "#7df0ff";
      mctx.beginPath(); mctx.arc(o.x * k, o.y * k, 3.6, 0, Math.PI * 2); mctx.fill();
    });
    npcs.forEach(function (n) {
      mctx.fillStyle = S.flags[n.flag] ? "#bfe9ff" : "#ffd23e";
      mctx.beginPath(); mctx.arc(n.x * k, n.y * k, 3.4, 0, Math.PI * 2); mctx.fill();
    });
    // 玩家箭头
    mctx.save();
    mctx.translate(P.x * k, P.y * k); mctx.rotate(P.aim);
    mctx.fillStyle = "#ff5a4e"; mctx.strokeStyle = "#fff"; mctx.lineWidth = 1.6;
    mctx.beginPath(); mctx.moveTo(9, 0); mctx.lineTo(-6, -5.5); mctx.lineTo(-6, 5.5); mctx.closePath();
    mctx.fill(); mctx.stroke();
    mctx.restore();
  }

  // ---------- 截图模式：?shot=start|play|end 真实渲染指定场景 ----------
  function applyShotMode() {
    var q = new URLSearchParams(location.search);
    var shot = q.get("shot");
    if (!shot) return;
    S.shot = true; P.hurtCd = 9999;
    if (shot === "start") {
      cam.x = 1280; cam.y = 1080; cam.zoom = 0.82;
      P.x = 1180; P.y = 1240;
    } else if (shot === "play") {
      S.started = true; $("start").style.display = "none";
      S.flags.chief = true; S.stage = 1; S.orbs = 2; S.coins = 126; S.kills = 3;
      P.level = 3; P.hp = 132; P.maxHp = 156; P.mp = 58; P.maxMp = 76; P.xp = 40;
      P.x = 1120; P.y = 1340; P.aim = -0.45; cam.x = P.x; cam.y = P.y - 40; cam.zoom = 0.92;
      banner("红瓦村庄", "九州人间 · 村长陈伯");
      burst(P.x + 150, P.y - 90, "#ffd23e", 26, 220);
    } else if (shot === "end") {
      S.started = true; $("start").style.display = "none";
      S.flags = { chief: 1, atao: 1, farmer: 1, fisher: 1, merchant: 1, gatekeeper: 1 };
      S.stage = 8; S.orbs = 12; S.coins = 486; S.kills = 14;
      orbs.forEach(function (o) { o.got = true; });
      P.level = 7; P.hp = 168; P.maxHp = 228; P.mp = 82; P.maxMp = 108; P.xp = 90;
      P.x = 660; P.y = 660; P.aim = -2.2; cam.x = 660; cam.y = 540; cam.zoom = 0.9;
      banner("云海玉宫", "九州之巅 · 灵珠归位之地");
      burst(P.x, P.y - 100, "#7df0ff", 40, 280);
    }
    refreshQuest(); refreshHUD();
  }

  // ---------- 主循环 ----------
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.started && !S.paused) update(dt);
    else { S.time += dt; cam.x += (P.x - cam.x) * dt; cam.y += (P.y - cam.y) * dt; }
    draw();
    requestAnimationFrame(frame);
  }
  applyShotMode();
  refreshQuest(); refreshHUD();
  requestAnimationFrame(frame);
})();
