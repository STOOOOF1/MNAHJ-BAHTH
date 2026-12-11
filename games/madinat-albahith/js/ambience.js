/* الصوت الخلفي الهادئ لوضع المذاكرة والمدينة.
   الأصوات مولَّدة كلها في المتصفح بواجهة Web Audio (ضوضاء مرشَّحة للنسيم والجدول، وزقزقة مركَّبة للطيور)،
   فلا ملفات صوتية ولا رخص خارجية؛ انظر AUDIO_CREDITS.md.
   يبدأ بعد أول لمسة أو نقرة فقط (سياسة المتصفحات)، ويحفظ إعداداته في المفتاح mb-ambience-v1.
   يحتاج في الصفحة: <button id="sndBtn"> و<div class="sndpanel" id="sndPanel" hidden>. */
(function () {
  'use strict';
  var KEY = 'mb-ambience-v1';
  var KINDS = {
    forest: { name: 'غابة وطيور', icon: '🐦' },
    stream: { name: 'جدول ماء', icon: '💧' },
    breeze: { name: 'نسيم هادئ', icon: '🍃' }
  };
  var st = { on: true, vol: 0.5, kind: 'forest' };
  try { var sv = JSON.parse(localStorage.getItem(KEY)); if (sv && typeof sv === 'object') { if (typeof sv.on === 'boolean') st.on = sv.on; if (typeof sv.vol === 'number' && sv.vol >= 0 && sv.vol <= 1) st.vol = sv.vol; if (KINDS[sv.kind]) st.kind = sv.kind; } } catch (e) { }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } }

  var btn = document.getElementById('sndBtn'), panel = document.getElementById('sndPanel');
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!btn || !panel) return;
  if (!AC) { btn.hidden = true; return; }

  var ctx = null, master = null, bus = null, scene = null, noiseBuf = null, brownBuf = null, birdTimer = null, unlocked = false;

  /* ---------- مصادر الضوضاء (حلقة طويلة؛ الضوضاء العشوائية لا تُظهر موضع الالتحام) ---------- */
  function makeNoise(kind) {
    var sec = 9, n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = b.getChannelData(ch), b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
        else { /* ضوضاء وردية (طريقة Paul Kellet) */
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        }
      }
      /* تلاشٍ متقاطع: آخر ربع ثانية يذوب في أولها، والحلقة تعود إلى ٠٫٢٥ ث فلا نقرة عند الالتحام */
      var xf = Math.floor(ctx.sampleRate * 0.25);
      for (var k = 0; k < xf; k++) { var t = k / xf; d[n - xf + k] = d[n - xf + k] * (1 - t) + d[k] * t; }
    }
    return b;
  }
  function src(buf, out, rate) {
    var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    if (buf.duration > 1) { s.loopStart = 0.25; s.loopEnd = buf.duration; }
    s.playbackRate.value = rate || 1; s.connect(out); s.start(ctx.currentTime, Math.random() * 4); return s;
  }
  function lfo(freq, depth, param, type) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = freq; g.gain.value = depth;
    o.connect(g); g.connect(param); o.start(); return o;
  }
  function filt(type, f, q) { var x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; }
  function gain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }

  /* ---------- طبقات المشهد ---------- */
  function breeze(nodes, level) {
    var lp = filt('lowpass', 520, 0.6), g = gain(level), out = gain(1);
    src(noiseBuf, lp, 1); lp.connect(g); g.connect(out); out.connect(bus);
    nodes.push(lfo(0.045, 260, lp.frequency), lfo(0.07, level * 0.55, g.gain), lfo(0.013, level * 0.3, g.gain, 'triangle'));
    /* حفيف أوراق خفيف */
    var hp = filt('bandpass', 2600, 0.5), g2 = gain(level * 0.18);
    src(noiseBuf, hp, 0.93); hp.connect(g2); g2.connect(out); nodes.push(lfo(0.11, level * 0.16, g2.gain));
  }
  function stream(nodes, level) {
    var out = gain(1); out.connect(bus);
    var body = filt('lowpass', 380, 0.5), gb = gain(level * 0.9); src(brownBuf, body, 1); body.connect(gb); gb.connect(out);
    var mid = filt('bandpass', 1100, 0.6), gm = gain(level * 0.55); src(noiseBuf, mid, 1.07); mid.connect(gm); gm.connect(out);
    nodes.push(lfo(0.09, level * 0.12, gm.gain));
    /* خرير: مرشحات ضيقة تتحرك ترددها عشوائيًا */
    var bab = [];
    for (var i = 0; i < 4; i++) {
      var bp = filt('bandpass', 1400 + i * 700, 9), gg = gain(level * 0.5), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      src(noiseBuf, bp, 0.9 + i * 0.05); bp.connect(gg);
      if (pan) { pan.pan.value = (i % 2 ? 1 : -1) * 0.45; gg.connect(pan); pan.connect(out); } else gg.connect(out);
      bab.push({ f: bp.frequency, g: gg.gain, base: 1400 + i * 700, lv: level * 0.5 });
    }
    var tick = setInterval(function () {
      if (!ctx || ctx.state !== 'running') return;
      var t = ctx.currentTime;
      bab.forEach(function (b) {
        b.f.setTargetAtTime(b.base * (0.7 + Math.random() * 0.7), t, 0.05);
        b.g.setTargetAtTime(b.lv * (0.3 + Math.random() * 0.9), t, 0.06);
      });
    }, 110);
    nodes.push({ stop: function () { clearInterval(tick); } });
  }
  /* زقزقة مركَّبة: نغمات قصيرة بانزلاق ترددي ونبض اهتزاز، في موضع عشوائي من المشهد */
  function chirp(level) {
    if (!ctx || ctx.state !== 'running' || !scene) return;
    var t = ctx.currentTime + 0.05, pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null, out = gain(level * (0.35 + Math.random() * 0.65));
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; out.connect(pan); pan.connect(bus); } else out.connect(bus);
    var type = Math.random(), base = 2300 + Math.random() * 2200;
    function note(at, f0, f1, dur, vib) {
      var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur);
      if (vib) { var v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = vib; vg.gain.value = f0 * 0.04; v.connect(vg); vg.connect(o.frequency); v.start(at); v.stop(at + dur + 0.02); }
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5, at + Math.min(0.015, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + 0.02);
    }
    if (type < 0.45) { /* تغريدة متكررة */
      var k = 3 + Math.floor(Math.random() * 4), gap = 0.09 + Math.random() * 0.07;
      for (var i = 0; i < k; i++) note(t + i * gap, base * (1 + (i % 2) * 0.08), base * 1.35, 0.06 + Math.random() * 0.03);
    } else if (type < 0.75) { /* صفير منزلق من نغمتين */
      note(t, base * 0.7, base * 0.95, 0.22, 0); note(t + 0.28, base * 0.95, base * 0.62, 0.3, 0);
    } else { /* ترغلة سريعة */
      var m = 6 + Math.floor(Math.random() * 6);
      for (var j = 0; j < m; j++) note(t + j * 0.045, base * 1.1, base * 0.8, 0.04, 0);
      note(t + m * 0.045 + 0.05, base * 0.9, base * 1.2, 0.18, 28);
    }
    setTimeout(function () { try { out.disconnect(); if (pan) pan.disconnect(); } catch (e) { } }, 3000);
  }
  function birds(nodes, level, every) {
    var tick = setInterval(function () { if (Math.random() < 0.25 / every) chirp(level); }, 250);
    nodes.push({ stop: function () { clearInterval(tick); } });
  }

  function buildScene(kind) {
    var nodes = [];
    if (kind === 'forest') { breeze(nodes, 0.55); birds(nodes, 0.22, 2.2); }
    else if (kind === 'stream') { stream(nodes, 0.7); breeze(nodes, 0.18); birds(nodes, 0.16, 5); }
    else { breeze(nodes, 0.95); birds(nodes, 0.12, 14); }
    return nodes;
  }
  function stopScene() {
    if (!scene) return;
    var old = scene, oldBus = bus; scene = null;
    try { oldBus.gain.setTargetAtTime(0, ctx.currentTime, 0.25); } catch (e) { }
    setTimeout(function () {
      old.forEach(function (n) { try { n.stop(); } catch (e) { } });
      try { oldBus.disconnect(); } catch (e) { }
    }, 1500);
  }
  function startScene() {
    stopScene();
    bus = gain(0); bus.connect(master);
    scene = buildScene(st.kind);
    bus.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
  }
  function volTarget() { return st.on ? Math.pow(st.vol, 1.6) * 0.9 : 0; }

  function ensure() {
    if (ctx) return;
    ctx = new AC();
    noiseBuf = makeNoise('pink'); brownBuf = makeNoise('brown');
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master = ctx.createGain(); master.gain.value = 0; master.connect(comp); comp.connect(ctx.destination);
    startScene();
  }
  function apply() {
    if (!ctx) return;
    var t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volTarget(), t, 0.35);
    if (st.on && ctx.state !== 'running' && !document.hidden) ctx.resume();
    if (!st.on) setTimeout(function () { if (ctx && !st.on && ctx.state === 'running') ctx.suspend(); }, 1600);
  }
  function play() { ensure(); unlocked = true; apply(); render(); }

  /* أول لمسة أو نقرة أو ضغطة مفتاح في الصفحة */
  function firstGesture() {
    ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { window.removeEventListener(ev, firstGesture, true); });
    if (st.on) play();
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { window.addEventListener(ev, firstGesture, true); });
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (st.on) ctx.resume();
  });

  /* ---------- الواجهة ---------- */
  panel.innerHTML =
    '<div class="row"><button type="button" class="amb-toggle" id="ambToggle"></button></div>' +
    '<label class="amb-vol" for="ambVol"><span>مستوى الصوت</span><input type="range" id="ambVol" min="0" max="100" step="1"></label>' +
    '<div class="row amb-kinds" role="radiogroup" aria-label="نوع الصوت الخلفي">' +
    Object.keys(KINDS).map(function (k) { return '<button type="button" role="radio" class="amb-kind" data-k="' + k + '"><em>' + KINDS[k].icon + '</em>' + KINDS[k].name + '</button>'; }).join('') +
    '</div><small class="amb-note">أصوات طبيعة هادئة مولَّدة في المتصفح، تعمل دون إنترنت.</small>';
  var tg = panel.querySelector('#ambToggle'), vol = panel.querySelector('#ambVol');
  vol.value = Math.round(st.vol * 100);
  function playing() { return !!(ctx && st.on && ctx.state === 'running'); }
  function render() {
    btn.textContent = st.on ? '🔊' : '🔇';
    btn.setAttribute('aria-pressed', st.on ? 'true' : 'false');
    btn.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
    tg.textContent = st.on ? '⏸ أوقف الصوت الخلفي' : '▶ شغّل الصوت الخلفي';
    tg.classList.toggle('on', st.on);
    panel.querySelectorAll('.amb-kind').forEach(function (b) { var on = b.dataset.k === st.kind; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    panel.hidden = !panel.hidden;
    if (st.on && !ctx) play();
    render();
  });
  tg.addEventListener('click', function () { st.on = !st.on; save(); if (st.on) play(); else apply(); render(); });
  vol.addEventListener('input', function () {
    st.vol = Math.max(0, Math.min(1, vol.value / 100)); save();
    if (st.on && !ctx) play(); else apply();
  });
  ['keydown', 'keyup'].forEach(function (ev) { panel.addEventListener(ev, function (e) { e.stopPropagation(); }); });
  panel.querySelectorAll('.amb-kind').forEach(function (b) {
    b.addEventListener('click', function () {
      st.kind = b.dataset.k; save();
      if (!st.on) { st.on = true; save(); }
      if (!ctx) play(); else { startScene(); apply(); }
      render();
    });
  });
  document.addEventListener('pointerdown', function (e) { if (!panel.hidden && !panel.contains(e.target) && e.target !== btn) { panel.hidden = true; render(); } });
  btn.hidden = false;
  render();

  window.MBAmbience = {
    get state() { return { on: st.on, vol: st.vol, kind: st.kind }; },
    get ctx() { return ctx; },
    get playing() { return playing(); },
    get level() { return master ? master.gain.value : 0; }
  };
})();
