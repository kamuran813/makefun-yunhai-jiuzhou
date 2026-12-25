// 云海九州 · 音效：WebAudio 现场合成，无外部音频文件，离线可玩。
(function (root) {
  "use strict";
  var ctx = null, enabled = true, master = null;

  function initAudio() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }

  // 单个音：频率滑音 + 包络，type 决定音色。
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || !enabled) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.18, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  // 噪声爆发：攻击挥砍、受击、开箱的质感靠它。
  function noise(dur, vol, filterFreq) {
    if (!ctx || !enabled) return;
    var n = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = filterFreq || 1200;
    var g = ctx.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
  }

  var SFX = {
    swing:  function () { noise(0.12, 0.16, 2400); tone(620, 0.1, "triangle", 0.06, 240); },
    hit:    function () { noise(0.09, 0.22, 900); tone(180, 0.12, "square", 0.1, 90); },
    hurt:   function () { tone(300, 0.18, "sawtooth", 0.14, 140); },
    skill:  function () { tone(220, 0.45, "sawtooth", 0.12, 880); noise(0.4, 0.14, 1600); },
    dash:   function () { noise(0.16, 0.12, 3000); },
    orb:    function () { [880, 1174, 1568].forEach(function (f, i) { tone(f, 0.32, "sine", 0.16, null, i * 0.09); }); },
    coin:   function () { tone(1568, 0.1, "square", 0.07); tone(2093, 0.16, "square", 0.07, null, 0.07); },
    chest:  function () { noise(0.2, 0.18, 500); [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.3, "triangle", 0.15, null, 0.08 + i * 0.1); }); },
    talk:   function () { tone(740, 0.09, "sine", 0.1, 880); },
    quest:  function () { [659, 880, 1108].forEach(function (f, i) { tone(f, 0.35, "triangle", 0.16, null, i * 0.12); }); },
    level:  function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.4, "triangle", 0.17, null, i * 0.1); }); },
    eat:    function () { tone(420, 0.14, "sine", 0.16, 640); tone(640, 0.18, "sine", 0.14, 880, 0.12); },
    boat:   function () { noise(0.5, 0.1, 700); tone(330, 0.4, "sine", 0.1, 262); },
    boss:   function () { tone(98, 0.8, "sawtooth", 0.2, 73); tone(147, 0.8, "sawtooth", 0.14, 110, 0.1); },
    win:    function () { [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach(function (f, i) { tone(f, 0.5, "triangle", 0.18, null, i * 0.16); }); },
    death:  function () { tone(440, 0.9, "triangle", 0.16, 110); }
  };

  function sfx(name) { if (SFX[name]) SFX[name](); }
  function toggleSound() { enabled = !enabled; return enabled; }
  function soundOn() { return enabled; }

  root.YunhaiAudio = { init: initAudio, sfx: sfx, toggle: toggleSound, on: soundOn };
})(typeof window !== "undefined" ? window : globalThis);
