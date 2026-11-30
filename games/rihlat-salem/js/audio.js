/* رحلة سالم — الأصوات: كلها مولّدة بـ WebAudio (لا ملفات صوتية).
   طبيعة: ريح، حفيف، طيور، نهر بخرير وفقاعات، نافورة، سوق، خطوات؛ وموسيقى خفيفة اختيارية. */
(function () {
  const S = {
    ctx: null, on: false, muted: false, music: true,
    nature: null, river: null, fountain: null, market: null, room: null, musicBus: null, ui: null,
    indoor: false, _t: {}, riverLevel: 0, fountainLevel: 0, marketLevel: 0
  };

  function noiseBuffer(ctx, seconds, type) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      else if (type === 'pink') { b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2 + w * 0.05) * 0.55; }
      else d[i] = w;
    }
    return b;
  }
  function loopNoise(buf) { const s = S.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }
  function g(v) { const n = S.ctx.createGain(); n.gain.value = v; return n; }

  S.init = function () {
    if (S.ctx) { if (S.ctx.state === 'suspended') S.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = S.ctx = new AC();
    S.master = g(S.muted ? 0 : 0.9); S.master.connect(ctx.destination);
    // مسار الطبيعة يمر عبر مرشّح يُخفض حين الدخول إلى القاعات
    S.natureFilter = ctx.createBiquadFilter(); S.natureFilter.type = 'lowpass'; S.natureFilter.frequency.value = 16000;
    S.natureGain = g(1); S.natureFilter.connect(S.natureGain); S.natureGain.connect(S.master);
    S.ui = g(0.55); S.ui.connect(S.master);
    S.musicBus = g(S.music ? 0.05 : 0); S.musicBus.connect(S.master);

    const pink = noiseBuffer(ctx, 4, 'pink'), brown = noiseBuffer(ctx, 4, 'brown'), white = noiseBuffer(ctx, 2, 'white');
    S._white = white;
    // ريح
    { const src = loopNoise(pink); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = g(260); lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      const wg = g(0.07); const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.11; const l2 = g(0.035); lfo2.connect(l2); l2.connect(wg.gain); lfo2.start();
      src.connect(f); f.connect(wg); wg.connect(S.natureFilter); }
    // نهر: طبقتان + فقاعات
    { S.river = g(0); S.river.connect(S.natureFilter);
      const a = loopNoise(white); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; a.connect(bp); bp.connect(lp); const ga = g(0.32); lp.connect(ga); ga.connect(S.river);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.3; const lg = g(300); lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
      const b = loopNoise(brown); const gb = g(0.5); b.connect(gb); gb.connect(S.river); }
    // نافورة
    { S.fountain = g(0); S.fountain.connect(S.natureFilter);
      const a = loopNoise(white); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800; const ga = g(0.18); a.connect(hp); hp.connect(ga); ga.connect(S.fountain); }
    // همهمة السوق
    { S.market = g(0); S.market.connect(S.natureFilter);
      const a = loopNoise(pink); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 1.4;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 2.7; const lg = g(120); lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
      const ga = g(0.55); a.connect(bp); bp.connect(ga); ga.connect(S.market); }
    // نغمة الغرفة
    { S.room = g(0); S.room.connect(S.master); const a = loopNoise(brown); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; const ga = g(0.25); a.connect(lp); lp.connect(ga); ga.connect(S.room); }
    S.on = true;
    S._scheduleBirds(); S._scheduleRustle(); S._scheduleBubbles(); S._scheduleMusic();
  };

  function env(node, t, a, d, peak) { node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function panner(x) { const p = S.ctx.createStereoPanner ? S.ctx.createStereoPanner() : null; if (p) p.pan.value = x; return p; }

  S._scheduleBirds = function () {
    const tick = () => {
      if (!S.ctx) return;
      if (!S.muted && S.ctx.state === 'running') S.bird();
      S._t.b = setTimeout(tick, 1400 + Math.random() * (S.indoor ? 7000 : 3600));
    }; tick();
  };
  S.bird = function () {
    const ctx = S.ctx, t0 = ctx.currentTime + 0.02;
    const kind = Math.random(); const notes = 2 + Math.floor(Math.random() * 5);
    const base = 2200 + Math.random() * 2200; const p = panner(Math.random() * 1.6 - 0.8);
    const out = g(S.indoor ? 0.012 : 0.05); if (p) { out.connect(p); p.connect(S.natureFilter); } else out.connect(S.natureFilter);
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator(); o.type = 'sine'; const e = g(0); o.connect(e); e.connect(out);
      const t = t0 + i * (kind < 0.5 ? 0.11 : 0.16);
      const f1 = base * (0.85 + Math.random() * 0.3), f2 = f1 * (kind < 0.5 ? 1.35 : 0.72);
      o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + 0.08);
      env(e, t, 0.012, 0.09, 0.9); o.start(t); o.stop(t + 0.14);
    }
  };
  S._scheduleRustle = function () {
    const tick = () => {
      if (!S.ctx) return;
      if (!S.muted && !S.indoor) {
        const ctx = S.ctx, t = ctx.currentTime; const src = ctx.createBufferSource(); src.buffer = S._white;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3500 + Math.random() * 2500; f.Q.value = 0.8;
        const e = g(0); src.connect(f); f.connect(e); e.connect(S.natureFilter);
        e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.03, t + 0.6); e.gain.linearRampToValueAtTime(0.0001, t + 1.8);
        src.start(t, Math.random()); src.stop(t + 1.9);
      }
      S._t.r = setTimeout(tick, 2500 + Math.random() * 5000);
    }; tick();
  };
  S._scheduleBubbles = function () {
    const tick = () => {
      if (!S.ctx) return;
      const lvl = S.riverLevel;
      if (!S.muted && lvl > 0.08 && !S.indoor) {
        const ctx = S.ctx, t = ctx.currentTime + 0.01; const o = ctx.createOscillator(); o.type = 'sine';
        const e = g(0); const p = panner(Math.random() * 1.2 - 0.6); o.connect(e); if (p) { e.connect(p); p.connect(S.natureFilter); } else e.connect(S.natureFilter);
        const f = 280 + Math.random() * 700; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.06);
        env(e, t, 0.005, 0.07, 0.05 * lvl); o.start(t); o.stop(t + 0.1);
      }
      S._t.u = setTimeout(tick, 60 + Math.random() * (lvl > 0.3 ? 160 : 600));
    }; tick();
  };
  // موسيقى هادئة: نقرات تشبه العود على سلّم خماسي
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
  S._scheduleMusic = function () {
    let step = 0; const root = 196; // G3
    const tick = () => {
      if (!S.ctx) return;
      if (S.music && !S.muted && S.ctx.state === 'running') {
        const ctx = S.ctx, t = ctx.currentTime + 0.02;
        if (Math.random() < 0.72) {
          const deg = SCALE[(step * 3 + Math.floor(Math.random() * 3)) % SCALE.length];
          S.pluck(root * Math.pow(2, deg / 12) * (Math.random() < 0.2 ? 2 : 1), t, S.musicBus, 0.7);
          if (step % 8 === 0) S.pluck(root / 2, t, S.musicBus, 0.5);
        }
        step++;
      }
      S._t.m = setTimeout(tick, 520 + (Math.random() < 0.15 ? 520 : 0));
    }; tick();
  };
  S.pluck = function (freq, t, bus, vol) {
    const ctx = S.ctx; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.01;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.6);
    const e = g(0); const e2 = g(0.25); o.connect(f); o2.connect(e2); e2.connect(f); f.connect(e); e.connect(bus || S.ui);
    env(e, t, 0.004, 1.1, vol || 0.6); o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2);
  };

  S.setRiver = function (v) { S.riverLevel = v; if (S.river) S.river.gain.setTargetAtTime(S.indoor ? 0 : v * 0.55, S.ctx.currentTime, 0.25); };
  S.setFountain = function (v) { if (S.fountain) S.fountain.gain.setTargetAtTime(S.indoor ? 0 : v * 0.5, S.ctx.currentTime, 0.25); };
  S.setMarket = function (v) { if (S.market) S.market.gain.setTargetAtTime(S.indoor ? 0 : v * 0.16, S.ctx.currentTime, 0.3); };
  S.setIndoor = function (b) {
    S.indoor = b; if (!S.ctx) return; const t = S.ctx.currentTime;
    S.natureFilter.frequency.setTargetAtTime(b ? 700 : 16000, t, 0.3);
    S.natureGain.gain.setTargetAtTime(b ? 0.35 : 1, t, 0.3);
    S.room.gain.setTargetAtTime(b ? 0.6 : 0, t, 0.4);
  };
  S.setMuted = function (m) { S.muted = m; if (S.master) S.master.gain.setTargetAtTime(m ? 0 : 0.9, S.ctx.currentTime, 0.05); };
  S.setMusic = function (m) { S.music = m; if (S.musicBus) S.musicBus.gain.setTargetAtTime(m ? 0.05 : 0, S.ctx.currentTime, 0.2); };

  // خطوات (على العشب/الحجر/الماء)
  S.step = function (surface) {
    if (!S.on || S.muted) return; const ctx = S.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = S._white; const f = ctx.createBiquadFilter();
    const e = g(0); src.connect(f); f.connect(e); e.connect(S.master);
    if (surface === 'water') { f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.7; env(e, t, 0.01, 0.22, 0.16); }
    else if (surface === 'stone') { f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 2; env(e, t, 0.003, 0.05, 0.07); }
    else { f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 400; f.Q.value = 1.2; env(e, t, 0.005, 0.08, 0.06); }
    src.start(t, Math.random()); src.stop(t + 0.3);
  };
  function tone(freqs, gap, type, vol, dur) {
    if (!S.on || S.muted) return; const ctx = S.ctx; const t0 = ctx.currentTime + 0.01;
    freqs.forEach((f, i) => { const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = f; const e = g(0); o.connect(e); e.connect(S.ui);
      const t = t0 + i * gap; env(e, t, 0.01, dur || 0.25, vol || 0.25); o.start(t); o.stop(t + (dur || 0.25) + 0.05); });
  }
  S.right = () => tone([660, 990], 0.09, 'sine', 0.22);
  S.wrong = () => tone([240, 190], 0.1, 'triangle', 0.18, 0.3);
  S.click = () => tone([1200], 0, 'sine', 0.06, 0.05);
  S.unlock = () => { if (!S.on || S.muted) return; [392, 494, 587, 784].forEach((f, i) => S.pluck(f, S.ctx.currentTime + 0.02 + i * 0.12, S.ui, 0.5)); };
  S.door = () => { if (!S.on || S.muted) return; const ctx = S.ctx, t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.25); const e = g(0); o.connect(e); e.connect(S.ui); env(e, t, 0.005, 0.3, 0.4); o.start(t); o.stop(t + 0.4); };
  S.page = () => { if (!S.on || S.muted) return; const ctx = S.ctx, t = ctx.currentTime; const src = ctx.createBufferSource(); src.buffer = S._white; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000; const e = g(0); src.connect(f); f.connect(e); e.connect(S.ui); env(e, t, 0.01, 0.12, 0.08); src.start(t); src.stop(t + 0.2); };
  S.splash = () => { if (!S.on || S.muted) return; S.step('water'); };

  window.Sfx = S;
})();
