/* رحلة سالم — الأصوات: عصافير وطبيعة فقط، مولّدة بـ WebAudio (لا ملفات، ولا موسيقى، ولا ضوضاء).
   أنواع من العصافير (زقزقة، تغريد متتابع، صفير، هديل حمام)، وقطرات خرير قرب النهر والنافورة،
   ونغمات قصيرة هادئة عند الإجابة. */
(function () {
  const S = { ctx: null, on: false, muted: false, indoor: false, riverLevel: 0, fountainLevel: 0, _t: {} };
  const g = v => { const n = S.ctx.createGain(); n.gain.value = v; return n; };
  const panner = x => { const p = S.ctx.createStereoPanner ? S.ctx.createStereoPanner() : null; if (p) p.pan.value = x; return p; };
  function env(node, t, a, d, peak) { node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function out(vol, pan) { const o = g(vol); const p = panner(pan); if (p) { o.connect(p); p.connect(S.nature); } else o.connect(S.nature); return o; }
  const ready = () => S.ctx && S.on && !S.muted && S.ctx.state === 'running';

  S.init = function () {
    if (S.ctx) { if (S.ctx.state === 'suspended') S.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    S.ctx = new AC();
    S.master = g(S.muted ? 0 : 0.9); S.master.connect(S.ctx.destination);
    S.nature = g(1); S.nature.connect(S.master);
    S.ui = g(0.5); S.ui.connect(S.master);
    S.on = true;
    loop('b', () => S.bird(), () => S.indoor ? 6000 + Math.random() * 9000 : 1500 + Math.random() * 3200);
    loop('d', () => { if (!S.indoor && Math.random() < 0.6) S.dove(); }, () => 9000 + Math.random() * 12000);
    loop('w', () => { const l = Math.max(S.riverLevel, S.fountainLevel); if (l > 0.08 && !S.indoor) S.drop(S.fountainLevel > S.riverLevel ? 1.6 : 1, l); }, () => { const l = Math.max(S.riverLevel, S.fountainLevel); return 90 + Math.random() * (l > 0.4 ? 220 : 700); });
  };
  function loop(k, fn, delay) { const tick = () => { if (ready()) fn(); S._t[k] = setTimeout(tick, delay()); }; tick(); }

  // عصافير متنوعة
  S.bird = function () {
    const ctx = S.ctx, t0 = ctx.currentTime + 0.02, kind = Math.random();
    const o = out(S.indoor ? 0.012 : 0.045, Math.random() * 1.6 - 0.8);
    const note = (t, f1, f2, dur, vol) => { const osc = ctx.createOscillator(); osc.type = 'sine'; const e = g(0); osc.connect(e); e.connect(o);
      osc.frequency.setValueAtTime(f1, t); osc.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.8); env(e, t, 0.01, dur, vol || 0.9); osc.start(t); osc.stop(t + dur + 0.05); };
    if (kind < 0.35) { // زقزقة قصيرة
      const base = 2600 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) note(t0 + i * 0.12, base * (0.9 + Math.random() * 0.2), base * 1.3, 0.08);
    } else if (kind < 0.65) { // تغريد متتابع يهبط
      const base = 3800 + Math.random() * 1200, n = 6 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i++) note(t0 + i * 0.065, base - i * 120, base - i * 120 - 300, 0.05, 0.7);
    } else if (kind < 0.88) { // صفير بنغمتين
      const a = 1700 + Math.random() * 700, b = a * (1.2 + Math.random() * 0.3);
      note(t0, a, a * 1.05, 0.22, 0.8); note(t0 + 0.28, b, b * 0.95, 0.3, 0.8);
      if (Math.random() < 0.5) { note(t0 + 0.7, a, a * 1.05, 0.22, 0.7); note(t0 + 0.98, b, b * 0.95, 0.3, 0.7); }
    } else { // نقرات سريعة عالية
      const base = 5200 + Math.random() * 1500; for (let i = 0; i < 4; i++) note(t0 + i * 0.045, base, base * 0.85, 0.03, 0.5);
    }
  };
  // هديل الحمام
  S.dove = function () {
    const ctx = S.ctx, t0 = ctx.currentTime + 0.05, o = out(0.035, Math.random() * 1.2 - 0.6);
    [[0, 0.32], [0.5, 0.22], [0.8, 0.55]].forEach(([dt, dur], i) => { const osc = ctx.createOscillator(); osc.type = 'sine'; const e = g(0); osc.connect(e); e.connect(o);
      const f = 470 - i * 15, t = t0 + dt; osc.frequency.setValueAtTime(f * 0.92, t); osc.frequency.linearRampToValueAtTime(f, t + dur * 0.3); osc.frequency.linearRampToValueAtTime(f * 0.88, t + dur);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.8, t + 0.06); e.gain.linearRampToValueAtTime(0.0001, t + dur); osc.start(t); osc.stop(t + dur + 0.05); });
  };
  // قطرة ماء (خرير النهر والنافورة) — نغمة صاعدة قصيرة لا ضوضاء
  S.drop = function (pitch, lvl) {
    const ctx = S.ctx, t = ctx.currentTime + 0.01, osc = ctx.createOscillator(); osc.type = 'sine';
    const e = g(0); osc.connect(e); e.connect(out(1, Math.random() * 1.2 - 0.6));
    const f = (350 + Math.random() * 650) * pitch; osc.frequency.setValueAtTime(f, t); osc.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.05);
    env(e, t, 0.004, 0.06, 0.035 * lvl); osc.start(t); osc.stop(t + 0.09);
  };

  S.setRiver = v => { S.riverLevel = v; };
  S.setFountain = v => { S.fountainLevel = v; };
  S.setMarket = () => {};
  S.setIndoor = b => { S.indoor = b; if (S.ctx) S.nature.gain.setTargetAtTime(b ? 0.5 : 1, S.ctx.currentTime, 0.3); };
  S.setMuted = m => { S.muted = m; if (S.master) S.master.gain.setTargetAtTime(m ? 0 : 0.9, S.ctx.currentTime, 0.05); };
  S.step = surface => { if (surface === 'water' && ready()) { S.drop(0.8, 0.9); S.drop(1.1, 0.7); } };
  S.splash = () => S.step('water');

  // نغمات قصيرة هادئة للتفاعل
  function tone(freqs, gap, type, vol, dur) {
    if (!ready()) return; const t0 = S.ctx.currentTime + 0.01;
    freqs.forEach((f, i) => { const o = S.ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = f; const e = g(0); o.connect(e); e.connect(S.ui); const t = t0 + i * gap; env(e, t, 0.01, dur || 0.25, vol || 0.2); o.start(t); o.stop(t + (dur || 0.25) + 0.05); });
  }
  S.right = () => tone([660, 990], 0.09, 'sine', 0.18);
  S.wrong = () => tone([300, 240], 0.1, 'sine', 0.14, 0.3);
  S.click = () => tone([1200], 0, 'sine', 0.04, 0.05);
  S.unlock = () => tone([523, 659, 784, 1047], 0.11, 'sine', 0.14, 0.35);
  S.door = () => tone([220, 165], 0.08, 'sine', 0.16, 0.25);
  S.page = () => tone([1500], 0, 'sine', 0.025, 0.06);

  window.Sfx = S;
})();
