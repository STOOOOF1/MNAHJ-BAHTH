/* وضع المذاكرة في «مدينة الباحث»: لوحة مباشرة (الأحياء ← الأجزاء ← الأسئلة) مبنية على أبحاث علم التعلّم:
   اختبار قبلي، عرض مختصر، استرجاع حر، أسئلة تُصحَّح آليًا مع إعادة التعلّم المتعاقبة، سؤال «لماذا؟»،
   وثلاث جولات (الآن، آخر الليل، الصباح)، وسجل أخطاء، وتصدير للتصحيح الخارجي، ورابط تقدّم. */
(function () {
  'use strict';
  const C = window.COURSE, BANK = window.STUDY_BANK, NOTES = window.NOTES_PAGES || {};
  const MIXED = window.MIXED_CASES || [];
  const $ = (s, r) => (r || document).querySelector(s);
  const app = $('#app');
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const toLat = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = h => String(h).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'];
  const COLORS = ['#4aa8e0', '#5cc46a', '#1fb5a8', '#ff7a6b', '#f6b93b', '#8f7ae6'];
  const ROUNDS = { now: 'الآن', night: 'آخر الليل', morning: 'الصباح' };
  const RLABEL = { now: 'جولة الآن', night: 'جولة آخر الليل', morning: 'جولة الصباح', part: 'مذاكرة الجزء', exam: 'الاختبار الشامل', mixed: 'الحالات المخلوطة', paste: 'تصحيح خارجي', manual: 'تصحيح يدوي' };
  const pgTxt = (a, b) => 'ص' + AR(a) + (b && b !== a ? '–' + AR(b) : '');
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ================= بناء الفهرس: الأجزاء والأسئلة ================= */
  const PARTS = [], PART = {}, ITEMS = {}, OPEN = [];
  C.chapters.forEach((ch, ci) => {
    ch.lessons.forEach((l, li) => {
      const b = BANK.parts[l.id];
      const p = { id: l.id, ch: ch.id, ci, li, title: l.title, html: l.html, pg: b.pg, mcq: [], short: [], open: [] };
      PARTS.push(p); PART[l.id] = p;
      if (l.q) addItem({ id: l.id + ':L', part: l.id, type: 'mcq', q: l.q.q, o: l.q.o, a: l.q.a || 0, pg: b.pg[0], pg2: b.pg[1] });
      (b.m || []).forEach((m, i) => addItem({ id: l.id + ':m' + i, part: l.id, type: 'mcq', q: m[0], o: m[1], a: 0, pg: m[2] }));
      (b.s || []).forEach((s, i) => addItem({ id: l.id + ':s' + i, part: l.id, type: 'short', q: s[0], ans: s[1], pg: s[2] }));
      addItem({ id: l.id + ':r', part: l.id, type: 'open', kind: 'recall', q: 'استرجاع حر: اكتب كل ما تتذكره عن «' + l.title + '» دون النظر في المحتوى.', els: b.r, pg: b.pg[0], pg2: b.pg[1] });
      addItem({ id: l.id + ':w', part: l.id, type: 'open', kind: 'why', q: b.w[0], els: b.w[1], pg: b.w[2] });
    });
    (ch.quiz || []).forEach((q, i) => {
      const pid = BANK.quizMap[ch.id][i];
      addItem({ id: 'q' + ch.id + '-' + i, part: pid, type: 'mcq', q: q.q, o: q.o, a: q.a || 0, pg: BANK.quizPg[ch.id][i] });
    });
  });
  function addItem(it) {
    ITEMS[it.id] = it;
    if (it.part && PART[it.part]) {
      const p = PART[it.part];
      if (it.type === 'mcq') p.mcq.push(it.id); else if (it.type === 'short') p.short.push(it.id); else p.open.push(it.id);
    }
    if (it.type === 'open') { it.no = OPEN.length + 1; OPEN.push(it.id); }
  }
  /* الحي الذي تقع فيه صفحة: أول جزء يشمل الصفحة (الأجزاء المتجاورة تشترك أحيانًا في صفحة الحد) */
  const chOfPage = pg => { const p = PARTS.find(p => pg >= p.pg[0] && pg <= p.pg[1]); return p ? p.ch : null; };
  MIXED.forEach((m, i) => addItem({ id: 'x' + i, part: null, type: 'mcq', mixed: true, q: m.q, o: m.o, a: 0, pg: m.pg, why: m.why, topic: m.topic, ch: chOfPage(m.pg) }));
  const MIXED_IDS = MIXED.map((m, i) => 'x' + i);
  const CH = id => C.chapters.find(c => c.id === id);

  /* ================= الحالة والحفظ ================= */
  const KEY = 'mb-study-v1';
  let S = blank();
  function blank() { return { v: 1, it: {}, pt: {}, ans: {}, cur: null, snd: { on: 0, vol: .5, amb: 'birds' } }; }
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) S = Object.assign(blank(), s); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const rec = id => S.it[id] || (S.it[id] = { w: 0, c: 0, f: null, l: '', t: 0 });
  /* تسجيل نتيجة: first = أول محاولة في هذه الجولة/الجلسة */
  function mark(id, ok, ctx, first) {
    const r = rec(id);
    if (ok) r.c++; else r.w++;
    if (first) r.f = ok ? 1 : 0;
    r.l = ctx; r.t = Date.now();
    save();
  }
  const mastered = id => S.it[id] && S.it[id].f === 1;
  const pendingIds = () => Object.keys(S.it).filter(id => ITEMS[id] && S.it[id].f === 0);
  const pstate = id => S.pt[id] || (S.pt[id] = {});

  /* ================= أدوات عامة ================= */
  let toastT;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2600); }
  async function copy(text, what) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { }
    if (!ok) { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;top:-1000px;opacity:0'; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (e) { } ta.remove(); }
    window.__lastCopied = text;
    toast(ok ? '✓ نُسخ ' + (what || 'النص') + '؛ الصقه حيث تريد' : 'تعذّر النسخ التلقائي؛ انسخ النص يدويًا');
    if (!ok) showCopyFallback(text);
  }
  function showCopyFallback(text) {
    const d = document.createElement('div'); d.className = 'card'; d.innerHTML = '<h3>انسخ النص يدويًا</h3><textarea readonly></textarea><div class="btns" style="margin-top:8px"><button class="btn">إغلاق</button></div>';
    d.querySelector('textarea').value = text; d.querySelector('button').onclick = () => d.remove(); app.prepend(d); d.querySelector('textarea').select();
  }
  const notesText = (a, b) => { let t = []; for (let p = a; p <= (b || a); p++) if (NOTES[p]) t.push('[ص ' + p + ']\n' + NOTES[p]); return t.join('\n\n'); };

  /* ================= البرومبتات ================= */
  function gradePrompt(ids) {
    const head = 'أنت مصحح لمقرر مناهج البحث الاقتصادي. صحّح بالاعتماد على «نص المذكرة» المرفق فقط، ولا تضف معلومات من خارجه.\nلكل سؤال:\n';
    const body = ids.map(id => {
      const it = ITEMS[id], a = (S.ans[id] || '').trim();
      const a1 = it.pg, a2 = it.pg2 || it.pg;
      return '[' + it.no + '] السؤال: ' + it.q + '\nنص المذكرة (' + (a2 !== a1 ? 'ص ' + a1 + '–' + a2 : 'ص ' + a1) + '):\n' + notesText(a1, a2) + '\nعناصر الإجابة المطلوبة: ' + it.els.map((e, i) => AR(i + 1) + ') ' + e).join(' ') + '\nإجابتي: ' + (a || '(لم أكتب إجابة)');
    }).join('\n\n———\n\n');
    return head + '\n' + body + '\n\n———\nالمطلوب لكل سؤال: الدرجة من ١٠، والعناصر التي ذكرتُها، والعناصر الناقصة، والأخطاء أو الخلط، وصياغة نموذجية مختصرة.\nوفي النهاية أعطني سطرًا واحدًا بهذه الصيغة بالضبط لألصقه في اللعبة (اعتبر الإجابة صحيحة إذا كانت درجتها ٧ من ١٠ فأكثر، واستعمل أرقام الأسئلة التي بين القوسين المربعين):\n#نتيجة صح=' + ids.slice(0, 2).map(i => ITEMS[i].no).join(',') + ' خطأ=' + ids.slice(2, 4).map(i => ITEMS[i].no).join(',') + '\n(هذا مثال للصيغة فقط؛ ضع الأرقام بحسب تصحيحك، وإن لم يوجد خطأ فاكتب: خطأ=)';
  }
  function errorsOfPart(pid) {
    return Object.keys(S.it).filter(id => ITEMS[id] && ITEMS[id].part === pid && S.it[id].w > 0);
  }
  function itemAnswerText(it) {
    if (it.type === 'mcq') return it.o[it.a];
    if (it.type === 'short') return it.ans;
    return it.els.join('؛ ');
  }
  function voicePrompt(pid) {
    const p = PART[pid], errs = errorsOfPart(pid);
    const cases = MIXED_IDS.filter(id => ITEMS[id].pg >= p.pg[0] && ITEMS[id].pg <= p.pg[1]).slice(0, 3);
    return 'أريد أن تكون معلمي الصوتي في جزء «' + p.title + '» من مقرر مناهج البحث الاقتصادي (ماجستير الاقتصاد الإسلامي). اعتمد على «نص المذكرة» المرفق أدناه وحده، ولا تخرج عنه ولا تضف معلومات من خارجه.\n\n' +
      'قواعد الجلسة:\n١) لا يزيد كلامك في كل مرة عن دقيقة، ثم اسألني وانتظر جوابي.\n٢) ابدأ بسؤال قبلي واحد أخمّن جوابه قبل أي شرح، ثم أخبرني بالصواب باختصار.\n٣) اطلب مني استرجاعًا حرًّا: «قل كل ما تتذكره عن هذا الجزء».\n٤) صحّح الفجوات فقط: ما نقص من كلامي أو خالف النص، ولا تعِد ما أصبت فيه.\n٥) اسألني سؤال «لماذا؟» أو «كيف؟» يربط بين أفكار الجزء.\n٦) أعطني حالة تطبيقية اقتصادية من أمثلة المذكرة نفسها واسألني عنها.\n٧) اختم بـ«زبدة الجزء» في ٣–٥ نقاط، ثم بقائمة بما أخطأتُ فيه خلال الجلسة.\n٨) تكلم بالعربية الفصحى المبسطة.\n\n' +
      (errs.length ? 'أخطائي السابقة في هذا الجزء (ركّز عليها واسألني عنها مرة أخرى):\n' + errs.map((id, i) => AR(i + 1) + ') ' + strip(ITEMS[id].q) + ' — الصواب: ' + strip(itemAnswerText(ITEMS[id])) + ' (ص ' + ITEMS[id].pg + ')').join('\n') + '\n\n' : '') +
      (cases.length ? 'حالات تطبيقية من المذكرة لهذا الجزء (استعمل منها في القاعدة ٦، واذكر الخيارات المتشابهة دون الصواب حتى أجيب):\n' + cases.map((id, i) => AR(i + 1) + ') ' + ITEMS[id].q + ' — الخيارات: ' + ITEMS[id].o.join('، ') + ' — الصواب: ' + ITEMS[id].o[0] + ' (ص ' + ITEMS[id].pg + ')').join('\n') + '\n\n' : '') +
      'نص المذكرة (' + pgTxt(p.pg[0], p.pg[1]) + '):\n' + notesText(p.pg[0], p.pg[1]) + '\n\nابدأ الآن بالسؤال القبلي.';
  }
  function reviewPrompt(mode) {
    const ids = Object.keys(S.it).filter(id => ITEMS[id] && S.it[id].w > 0).sort((a, b) => (S.it[a].f - S.it[b].f) || (S.it[b].w - S.it[a].w));
    if (!ids.length) return '';
    const pages = [...new Set(ids.map(id => ITEMS[id].pg))].sort((a, b) => a - b);
    const intro = mode === 'voice'
      ? 'كن معلمي الصوتي لمراجعة الصباح في مقرر مناهج البحث الاقتصادي. راجع معي أخطائي فقط (القائمة أدناه) بالاعتماد على مقاطع المذكرة المرفقة وحدها. لا يزيد كلامك في كل مرة عن دقيقة. لكل خطأ: اسألني السؤال أولًا وانتظر جوابي، ثم صحّح الفجوة فقط، ثم اسألني «لماذا؟» عنه. ابدأ بالأكثر تكرارًا. واختم بقائمة ما ما زلتُ أخطئ فيه.'
      : 'أنت مصحح ومراجع لمقرر مناهج البحث الاقتصادي. أريد مراجعة صباحية مكتوبة لأخطائي فقط (القائمة أدناه) بالاعتماد على مقاطع المذكرة المرفقة وحدها. اسألني الأسئلة واحدًا واحدًا كتابةً، وانتظر إجابتي، ثم صحّح الفجوات فقط مع ذكر الصفحة. وفي النهاية أعطني قائمة ما ما زلتُ أخطئ فيه.';
    return intro + '\n\nأخطائي (السؤال — الصواب — عدد مرات الخطأ):\n' + ids.map((id, i) => {
      const it = ITEMS[id], r = S.it[id];
      return AR(i + 1) + ') ' + strip(it.q) + ' — الصواب: ' + strip(itemAnswerText(it)) + ' — أخطأتُ ' + AR(r.w) + ' مرة' + (r.f === 1 ? ' (ثبت أخيرًا)' : '') + ' (ص ' + it.pg + ')';
    }).join('\n') + '\n\nمقاطع المذكرة:\n' + pages.map(pg => '[ص ' + pg + ']\n' + (NOTES[pg] || '')).join('\n\n');
  }
  /* قراءة سطر النتيجة */
  function applyResult(text, ctx) {
    const m = toLat(text).match(/#?\s*نتيجة\s*صح\s*=\s*([\d,،\s]*)\s*خطأ\s*=\s*([\d,،\s]*)/);
    if (!m) return null;
    const nums = s => (s.match(/\d+/g) || []).map(Number).filter(n => n >= 1 && n <= OPEN.length);
    const ok = nums(m[1]), no = nums(m[2]);
    ok.forEach(n => mark(OPEN[n - 1], true, ctx || 'paste', true));
    no.forEach(n => mark(OPEN[n - 1], false, ctx || 'paste', true));
    return { ok, no };
  }
  function pasteBox(onDone) {
    const box = document.createElement('div'); box.className = 'result';
    box.innerHTML = '<label class="small"><b>الصق النتيجة</b> (السطر الذي يبدأ بـ «#نتيجة»):</label><input type="text" placeholder="#نتيجة صح=1,4 خطأ=2,3" dir="rtl"><div class="btns" style="margin-top:8px"><button class="btn spring">حدّث حالتي</button></div><div class="fb info" hidden></div>';
    box.querySelector('button').onclick = () => {
      const r = applyResult(box.querySelector('input').value);
      const fb = box.querySelector('.fb'); fb.hidden = false;
      if (!r) { fb.className = 'fb no'; fb.textContent = 'لم أجد سطرًا بالصيغة: #نتيجة صح=… خطأ=…'; return; }
      fb.className = 'fb ok'; fb.textContent = '✓ حُدّثت حالة ' + AR(r.ok.length + r.no.length) + ' سؤال: صح ' + AR(r.ok.length) + '، خطأ ' + AR(r.no.length) + (r.no.length ? '. الأسئلة الخاطئة دخلت سجل الأخطاء والجولات.' : '.');
      onDone && onDone(r);
    };
    return box;
  }

  /* ================= رابط التقدم ================= */
  function packState() {
    const it = {};
    for (const id in S.it) { const r = S.it[id]; it[id] = [r.w, r.c, r.f === null ? 2 : r.f, r.l, Math.round((r.t || 0) / 60000)]; }
    const pt = {};
    for (const id in S.pt) { const p = S.pt[id]; pt[id] = (p.pre ? 1 : 0) | (p.read ? 2 : 0) | (p.recall ? 4 : 0) | (p.done ? 8 : 0) | (p.why ? 16 : 0); }
    return { v: 1, it, pt, cur: S.cur };
  }
  function unpackState(o) {
    const s = blank(); s.snd = S.snd; s.ans = S.ans;
    for (const id in o.it || {}) { const a = o.it[id]; s.it[id] = { w: a[0], c: a[1], f: a[2] === 2 ? null : a[2], l: a[3] || '', t: (a[4] || 0) * 60000 }; }
    for (const id in o.pt || {}) { const b = o.pt[id]; s.pt[id] = { pre: !!(b & 1), read: !!(b & 2), recall: !!(b & 4), done: !!(b & 8), why: !!(b & 16) }; }
    s.cur = o.cur || null; return s;
  }
  const b64u = bytes => { let s = ''; bytes.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = str => { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
  async function encodeState() {
    const json = new TextEncoder().encode(JSON.stringify(packState()));
    if (window.CompressionStream) {
      try { const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return 'z' + b64u(new Uint8Array(buf)); } catch (e) { }
    }
    return 'j' + b64u(json);
  }
  async function decodeState(code) {
    const bytes = unb64u(code.slice(1));
    let json;
    if (code[0] === 'z') json = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    else json = new TextDecoder().decode(bytes);
    return unpackState(JSON.parse(json));
  }
  async function progressLink() {
    const code = await encodeState();
    const u = new URL(location.href); u.hash = ''; u.search = '?p=' + code;
    return u.toString();
  }

  /* ================= التنقل ================= */
  let view = null; /* حالة الشاشة الجارية (جلسة أسئلة) */
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  window.addEventListener('hashchange', route);
  /* رابط إلى الصفحة الحالية نفسها (مثل «الاختبار الشامل» من صفحة نتيجته) لا يطلق hashchange؛ فنعيد العرض يدويًا */
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); } });
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [a, b, c] = h.split('/');
    window.scrollTo(0, 0);
    if (!a) return home();
    if (a === 'd') return district(+b);
    if (a === 'p') return part(b, c || null);
    if (a === 'round') return round(b);
    if (a === 'errors') return errorsPage();
    if (a === 'exam') return examPage();
    if (a === 'mixed') return mixedPage(b ? +b : null);
    if (a === 'about') return aboutPage();
    home();
  }

  /* ================= «ما عليّ الآن» ================= */
  function nextAction() {
    const pend = pendingIds().length;
    if (pend >= 10) return { h: '#/round/now', t: 'جولة «الآن»: ثبّت ' + AR(pend) + ' سؤالًا أخطأتها', s: 'تراكمت أخطاء؛ إعادة تعلّمها الآن أنفع من جزء جديد' };
    const cur = S.cur && PART[S.cur] && !pstate(S.cur).done ? S.cur : null;
    const nxt = cur || (PARTS.find(p => !pstate(p.id).done) || {}).id;
    if (nxt) { const p = PART[nxt]; return { h: '#/p/' + nxt, t: (cur ? 'أكمل: ' : 'ابدأ: ') + p.title, s: 'الحي ' + ORD[p.ci] + ' · ' + pgTxt(p.pg[0], p.pg[1]) }; }
    if (pend) return { h: '#/round/now', t: 'جولة تثبيت: ' + AR(pend) + ' سؤالًا لم يثبت', s: 'أنهيت كل الأجزاء' };
    return { h: '#/exam', t: 'الاختبار الشامل', s: 'أنهيت الأجزاء وثبتت أخطاؤك' };
  }
  function partProgress(pid) { const s = pstate(pid); return s.done ? 1 : ((s.pre ? 1 : 0) + (s.read ? 1 : 0) + (s.recall ? 1 : 0)) / 5; }
  function roundCount(r) { return roundQueue(r).length; }

  /* ================= الرئيسية ================= */
  function home() {
    view = null;
    const nx = nextAction();
    const doneParts = PARTS.filter(p => pstate(p.id).done).length;
    const pend = pendingIds().length, errTotal = Object.keys(S.it).filter(id => ITEMS[id] && S.it[id].w > 0).length;
    app.innerHTML =
      '<section class="card now tint-sky"><h1>ما عليّ الآن؟</h1>' +
      '<a class="btn primary big" href="' + nx.h + '" id="nowBtn">▶ ' + esc(nx.t) + '</a><small>' + esc(nx.s) + '</small>' +
      '<div class="stats" style="justify-content:center;margin-top:10px"><span class="pill ok">أجزاء منجزة ' + AR(doneParts) + '/' + AR(PARTS.length) + '</span><span class="pill no">لم يثبت ' + AR(pend) + '</span><span class="pill gold">سجل الأخطاء ' + AR(errTotal) + '</span></div></section>' +
      '<section class="card"><h2>الجولات الثلاث</h2><p class="small muted">كل جولة تعرض ما لم يثبت بعد، ولا يُعدّ السؤال منجزًا حتى تجيبه صحيحًا؛ وما تخطئه يعود في آخر الجولة نفسها.</p><div class="grid3">' +
      Object.keys(ROUNDS).map(r => '<a class="round r-' + r + '" href="#/round/' + r + '" style="text-decoration:none;color:inherit"><em>' + { now: '⚡', night: '🌙', morning: '☀️' }[r] + '</em><span>' + ROUNDS[r] + '</span><small>' + AR(roundCount(r)) + ' سؤالًا</small></a>').join('') + '</div></section>' +
      '<section><h2 style="margin:6px 4px 10px">الأحياء الستة</h2>' +
      C.chapters.map((ch, i) => {
        const ps = ch.lessons.map(l => l.id), d = ps.filter(id => pstate(id).done).length;
        const pr = ps.reduce((s, id) => s + partProgress(id), 0) / ps.length;
        return '<a class="district" href="#/d/' + ch.id + '" style="--c:' + COLORS[i] + '"><span class="num">' + AR(ch.id) + '</span><span><b>' + esc(ch.name) + '</b><small>' + AR(d) + ' من ' + AR(ps.length) + ' أجزاء</small><div class="bar"><i style="width:' + Math.round(pr * 100) + '%"></i></div></span><span class="chev">‹</span></a>';
      }).join('') + '</section>' +
      '<section class="card"><h2>أدوات المراجعة</h2><div class="grid2">' +
      '<a class="btn" href="#/errors">📕 سجل الأخطاء</a><a class="btn" href="#/exam">📝 الاختبار الشامل</a>' +
      '<a class="btn" href="#/mixed">🔀 حالات مخلوطة</a><a class="btn" href="city.html">🏙️ المدينة ثلاثية الأبعاد</a>' +
      '</div><div class="btns" style="margin-top:10px"><button class="btn gold" id="linkBtn">🔗 انسخ رابط تقدمي</button></div><p class="small muted" style="margin:8px 0 0">احفظ الرابط: يعيد تقدمك وسجل أخطائك ولو فتحته في متصفح آخر.</p></section>' +
      '<div class="footer-links"><a href="#/about">عن طريقة المذاكرة</a> · <a href="../../">بوابة المقرر</a></div>';
    /* يُحسب الرابط مسبقًا ليُنسخ في لحظة اللمس نفسها (تشترط بعض المتصفحات ذلك) */
    let link = null; progressLink().then(l => link = l);
    $('#linkBtn').onclick = async () => copy(link || await progressLink(), 'رابط تقدمك');
  }

  /* ================= الحي ================= */
  function district(cid) {
    view = null;
    const ch = CH(cid); if (!ch) return home();
    const i = C.chapters.indexOf(ch);
    app.innerHTML = '<div class="crumbs"><a href="#/">الرئيسية</a> ‹ الحي ' + ORD[i] + '</div>' +
      '<section class="card" style="border-top:6px solid ' + COLORS[i] + '"><h1>' + esc(ch.name) + '</h1><p class="small muted" style="margin:0">' + esc(ch.intro || '') + '</p>' +
      (mixedOf(cid).length ? '<a class="btn mixed-link" href="#/mixed/' + cid + '">🔀 حالات مخلوطة من هذا الحي (' + AR(mixedOf(cid).length) + ')</a>' : '') + '</section>' +
      ch.lessons.map((l, k) => {
        const s = pstate(l.id), b = BANK.parts[l.id];
        const cls = s.done ? 'done' : (s.pre || s.read || s.recall) ? 'started' : '';
        const e = errorsOfPart(l.id).filter(id => S.it[id].f === 0).length;
        return '<a class="part ' + cls + '" href="#/p/' + l.id + '"><span class="st">' + (s.done ? '✓' : AR(k + 1)) + '</span><span><b>' + esc(l.title) + '</b><small>' + pgTxt(b.pg[0], b.pg[1]) + ' · ' + AR(PART[l.id].mcq.length + PART[l.id].short.length + 2) + ' سؤالًا' + (e ? ' · <span style="color:var(--coral-deep)">لم يثبت ' + AR(e) + '</span>' : '') + '</small></span><span class="chev">‹</span></a>';
      }).join('');
  }

  /* ================= الجزء ================= */
  const STEPS = [['pre', '١ قبلي'], ['read', '٢ العرض'], ['recall', '٣ استرجاع'], ['quiz', '٤ أسئلة'], ['why', '٥ لماذا؟'], ['end', '٦ ختام']];
  function part(pid, step) {
    const p = PART[pid]; if (!p) return home();
    S.cur = pid; save();
    const s = pstate(pid);
    if (!step) step = !s.pre ? 'pre' : !s.read ? 'read' : !s.recall ? 'recall' : !s.done ? 'quiz' : !s.why ? 'why' : 'end';
    const ch = CH(p.ch);
    app.innerHTML = '<div class="crumbs"><a href="#/">الرئيسية</a> ‹ <a href="#/d/' + ch.id + '">الحي ' + ORD[p.ci] + '</a></div>' +
      '<h1>' + esc(p.title) + ' <span class="pg">' + pgTxt(p.pg[0], p.pg[1]) + '</span></h1>' +
      '<nav class="steps">' + STEPS.map(([k, t]) => '<button data-k="' + k + '" class="' + (k === step ? 'on ' : '') + ((k === 'quiz' ? s.done : k === 'end' ? false : s[k]) ? 'ok' : '') + '">' + t + '</button>').join('') + '</nav><div id="stage"></div>';
    app.querySelectorAll('.steps button').forEach(b => b.onclick = () => go('#/p/' + pid + '/' + b.dataset.k));
    const st = $('#stage');
    ({ pre: stepPre, read: stepRead, recall: stepRecall, quiz: stepQuiz, why: stepWhy, end: stepEnd })[step](p, st);
  }
  const nextStep = (p, k) => go('#/p/' + p.id + '/' + k);

  function stepPre(p, st) {
    const ids = p.mcq.slice(0, 2).concat(p.short.slice(0, 1));
    st.innerHTML = '<div class="card tint-gold"><h2>اختبار قبلي: خمّن</h2><p class="small" style="margin:0">قبل أن تقرأ: خمّن الإجابة ولو لم تعرفها. لا عقوبة هنا ولا يُسجَّل خطأ؛ التخمين ثم معرفة الصواب يهيّئ ذهنك لما ستقرؤه.</p></div><div id="qhost"></div>';
    runQueue($('#qhost'), ids, { ctx: 'pre', record: false, relearn: false, tag: 'pre', onDone: () => { pstate(p.id).pre = true; save(); doneCard($('#qhost'), 'انتهى الاختبار القبلي', 'الآن اقرأ العرض المختصر للجزء.', 'إلى العرض ←', () => nextStep(p, 'read')); } });
  }
  function stepRead(p, st) {
    st.innerHTML = '<article class="card lesson">' + p.html + '</article><div class="btns"><button class="btn primary block" id="readDone">قرأت، أخفِ المحتوى وابدأ الاسترجاع ←</button></div>';
    $('#readDone').onclick = () => { pstate(p.id).read = true; save(); nextStep(p, 'recall'); };
  }
  function openCard(host, id, opts) {
    const it = ITEMS[id];
    const r = S.it[id];
    const div = document.createElement('div'); div.className = 'card';
    div.innerHTML = '<div class="qmeta"><span class="tag">' + (it.kind === 'recall' ? 'استرجاع حر' : 'لماذا؟ / كيف؟') + ' · رقم ' + AR(it.no) + '</span><span class="pg">' + pgTxt(it.pg, it.pg2) + '</span></div>' +
      '<div class="q">' + esc(it.q) + '</div>' +
      (it.kind === 'recall' ? '<div class="hidebox small">المحتوى مخفي الآن. اكتب كل ما تتذكره: التعريفات، والأقسام وأعدادها، والأمثلة.</div>' : '') +
      '<textarea placeholder="اكتب إجابتك هنا…"></textarea>' +
      '<div class="copyrow"><button class="btn primary" data-a="copy">📋 انسخ برومبت التصحيح</button><button class="btn ghost" data-a="model">اكشف عناصر الإجابة</button></div>' +
      '<div class="model" hidden><b>عناصر الإجابة من المذكرة:</b><ol>' + it.els.map(e => '<li>' + esc(e) + '</li>').join('') + '</ol></div>' +
      '<div class="small muted" style="margin-top:8px">صحّحت بنفسك أو عند المصحح الخارجي؟ سجّل النتيجة:</div><div class="btns" style="margin-top:6px"><button class="btn spring" data-a="ok">✓ صح</button><button class="btn coral" data-a="no">✗ خطأ</button></div>' +
      '<div class="small muted st" style="margin-top:6px">' + (r ? 'الحالة: ' + (r.f === 1 ? 'صح ✓' : r.f === 0 ? 'خطأ ✗' : '—') : '') + '</div>';
    const ta = div.querySelector('textarea'); ta.value = S.ans[id] || '';
    ta.addEventListener('input', () => { S.ans[id] = ta.value; save(); });
    div.querySelector('[data-a=copy]').onclick = () => copy(gradePrompt([id]), 'برومبت التصحيح');
    div.querySelector('[data-a=model]').onclick = () => div.querySelector('.model').hidden = false;
    const setRes = ok => { mark(id, ok, opts && opts.ctx || 'manual', true); div.querySelector('.st').textContent = 'الحالة: ' + (ok ? 'صح ✓' : 'خطأ ✗ (دخل سجل الأخطاء)'); opts && opts.onMark && opts.onMark(ok); };
    div.querySelector('[data-a=ok]').onclick = () => setRes(true);
    div.querySelector('[data-a=no]').onclick = () => setRes(false);
    host.appendChild(div);
    return div;
  }
  function stepRecall(p, st) {
    st.innerHTML = '<div id="oh"></div><div class="btns"><button class="btn primary block" id="go4">انتهيت، إلى الأسئلة ←</button></div>';
    openCard($('#oh'), p.id + ':r', { ctx: 'part' });
    $('#go4').onclick = () => { pstate(p.id).recall = true; save(); nextStep(p, 'quiz'); };
  }
  function stepQuiz(p, st) {
    const ids = p.mcq.concat(p.short);
    st.innerHTML = '<div class="card tint-sky small" style="padding:12px 14px">' + AR(ids.length) + ' أسئلة تُصحَّح فورًا. ما تخطئه يعود في آخر القائمة حتى تجيبه صحيحًا.</div><div id="qhost"></div>';
    runQueue($('#qhost'), shuffle(ids), { ctx: 'part', record: true, relearn: true, onDone: (stats) => { pstate(p.id).done = true; save(); doneCard($('#qhost'), 'أتممت أسئلة الجزء', 'أصبت من أول مرة ' + AR(stats.first) + ' من ' + AR(stats.n) + '. بقي سؤال «لماذا؟».', 'إلى سؤال لماذا؟ ←', () => nextStep(p, 'why')); } });
  }
  function stepWhy(p, st) {
    st.innerHTML = '<div id="oh"></div><div class="btns"><button class="btn primary block" id="go6">إلى الختام ←</button></div>';
    openCard($('#oh'), p.id + ':w', { ctx: 'part' });
    $('#go6').onclick = () => { pstate(p.id).why = true; save(); nextStep(p, 'end'); };
  }
  function stepEnd(p, st) {
    const opens = p.open;
    const idx = PARTS.indexOf(p), nxt = PARTS[idx + 1];
    st.innerHTML = '<div class="card tint-gold"><h2>ختام الجزء</h2><p class="small">انسخ إجاباتك المفتوحة (الاسترجاع الحر وسؤال لماذا؟) في برومبت واحد، والصقه في المساعد الذي تصحح عنده (جمناي أو غيره)، ثم الصق سطر النتيجة هنا.</p>' +
      '<div class="copyrow"><button class="btn primary" id="cpAll">📋 انسخ الاختبار كاملًا للتصحيح</button><button class="btn" id="cpVoice">🎙️ انسخ برومبت المذاكرة الصوتية</button></div><div id="paste"></div></div>' +
      '<div class="btns">' + (nxt ? '<a class="btn spring" href="#/p/' + nxt.id + '">الجزء التالي: ' + esc(nxt.title) + ' ←</a>' : '') + '<a class="btn" href="#/">الرئيسية</a></div>';
    $('#cpAll').onclick = () => copy(gradePrompt(opens), 'الاختبار كاملًا');
    $('#cpVoice').onclick = () => copy(voicePrompt(p.id), 'برومبت المذاكرة الصوتية');
    $('#paste').appendChild(pasteBox());
  }

  /* ================= محرك الأسئلة: إعادة التعلّم المتعاقبة ================= */
  function runQueue(host, ids, o) {
    const q = ids.slice(), tried = {}, firstOk = {};
    let n = ids.length, k = 0;
    const sess = { o };
    view = sess;
    function next() {
      if (view !== sess) return;
      host.innerHTML = '';
      if (!q.length) { const first = ids.filter(i => firstOk[i]).length; return o.onDone && o.onDone({ n, first }); }
      const id = q.shift(), it = ITEMS[id], retry = !!tried[id];
      const solved = n - q.length - 1;
      const div = document.createElement('div'); div.className = 'card';
      const prog = '<div class="progress"><span>' + AR(Math.min(solved + 1, n)) + '/' + AR(n) + '</span><div class="bar"><i style="width:' + Math.round(solved / n * 100) + '%"></i></div>' + (o.timerEl ? '' : '') + '</div>';
      const tag = o.tag === 'pre' ? '<span class="tag pre">تخمين قبلي</span>' : retry ? '<span class="tag retry">إعادة: أخطأته قبل قليل</span>' : '<span class="tag' + (it.mixed ? ' mixed' : '') + '">' + (it.type === 'short' ? 'تعريف / فرق' : it.mixed ? 'حالة مخلوطة · ' + esc(it.topic || '') : 'اختيار من متعدد') + '</span>';
      div.innerHTML = prog + '<div class="qmeta">' + tag + '<span class="pg">ص' + AR(it.pg) + '</span></div><div class="q">' + esc(it.q) + '</div><div class="body"></div>';
      host.appendChild(div);
      const body = div.querySelector('.body');
      const finish = ok => {
        const first = !tried[id]; tried[id] = 1;
        if (first && ok) firstOk[id] = 1;
        if (o.record) mark(id, ok, o.ctx, first);
        if (!ok && o.relearn) q.push(id);
        if (o.onAnswer) o.onAnswer(id, ok, first);
      };
      const nextBtn = (label) => { const b = document.createElement('button'); b.className = 'btn primary block'; b.style.marginTop = '12px'; b.textContent = label || 'التالي ←'; b.onclick = next; body.appendChild(b); b.focus({ preventScroll: true }); };
      if (it.type === 'mcq') {
        const order = shuffle(it.o.map((t, i) => i));
        body.innerHTML = '<div class="opts">' + order.map(i => '<button class="opt" data-i="' + i + '">' + esc(it.o[i]) + '</button>').join('') + '</div>';
        body.querySelectorAll('.opt').forEach(b => b.onclick = () => {
          const i = +b.dataset.i, ok = i === it.a;
          body.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (+x.dataset.i === it.a) x.classList.add('right'); });
          if (!ok) b.classList.add('wrong');
          const fb = document.createElement('div'); fb.className = 'fb ' + (o.tag === 'pre' ? 'info' : ok ? 'ok' : 'no');
          fb.innerHTML = (o.tag === 'pre' ? (ok ? 'تخمين موفق. ' : 'الصواب: ') : ok ? '✓ صحيح. ' : '✗ الصواب: ') + '<b>' + esc(it.o[it.a]) + '</b>' + (it.why ? '<div class="small" style="margin-top:4px">' + esc(it.why) + '</div>' : '') + ' <span class="pg">ص' + AR(it.pg) + '</span>' + (!ok && o.relearn ? '<div class="small" style="margin-top:4px">سيعود هذا السؤال في آخر القائمة.</div>' : '');
          body.appendChild(fb);
          finish(ok); nextBtn();
        });
      } else {
        body.innerHTML = '<textarea placeholder="اكتب إجابتك (اختياري) ثم اكشف…" style="min-height:90px"></textarea><div class="btns" style="margin-top:10px"><button class="btn primary">اكشف الإجابة</button></div>';
        body.querySelector('button').onclick = () => {
          body.querySelector('.btns').remove();
          const ans = it.type === 'short' ? '<p style="margin:0">' + esc(it.ans) + '</p>' : '<ol>' + it.els.map(e => '<li>' + esc(e) + '</li>').join('') + '</ol>';
          body.insertAdjacentHTML('beforeend', '<div class="model"><b>الإجابة من المذكرة</b> <span class="pg">ص' + AR(it.pg) + '</span>' + ans + '</div>' +
            (o.tag === 'pre' ? '' : '<div class="small muted">قارن إجابتك بصدق:</div><div class="btns" style="margin-top:6px"><button class="btn spring" data-r="1">✓ أصبت</button><button class="btn coral" data-r="0">✗ أخطأت</button></div>'));
          if (o.tag === 'pre') { finish(true); nextBtn(); return; }
          body.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { body.querySelectorAll('[data-r]').forEach(x => x.disabled = true); const ok = b.dataset.r === '1'; finish(ok); if (!ok && o.relearn) body.insertAdjacentHTML('beforeend', '<div class="fb no small">سيعود في آخر القائمة.</div>'); nextBtn(); });
        };
      }
    }
    next();
    return sess;
  }
  function doneCard(host, title, sub, label, fn) {
    host.innerHTML = '<div class="card done-hero"><div class="big">🌱</div><h2>' + esc(title) + '</h2><p>' + esc(sub) + '</p><button class="btn primary block">' + esc(label) + '</button></div>';
    host.querySelector('button').onclick = fn;
  }

  /* ================= الجولات ================= */
  /* كل جولة تعرض ما لم يثبت بعد: كل سؤال آخرُ محاولة أولى له خاطئة. الأسئلة المفتوحة تُعرض بكشف الإجابة والتقييم الذاتي. */
  function roundQueue(r) {
    return pendingIds().filter(id => ITEMS[id]);
  }
  function round(r) {
    if (!ROUNDS[r]) return home();
    const ids = shuffle(roundQueue(r));
    app.innerHTML = '<div class="crumbs"><a href="#/">الرئيسية</a> ‹ الجولات</div><h1>' + { now: '⚡', night: '🌙', morning: '☀️' }[r] + ' جولة ' + ROUNDS[r] + '</h1><div id="qhost"></div>';
    const host = $('#qhost');
    if (!ids.length) { host.innerHTML = '<div class="card done-hero"><div class="big">✨</div><h2>لا شيء معلّق</h2><p>كل ما أخطأته ثبت. تابع الجزء التالي أو جرّب الحالات المخلوطة.</p><a class="btn primary block" href="' + nextAction().h + '">ما عليّ الآن ←</a></div>'; return; }
    host.insertAdjacentHTML('beforebegin', '<div class="card tint-sky small" style="padding:12px 14px">' + AR(ids.length) + ' سؤالًا لم يثبت. أجب عن كل سؤال حتى تصيبه؛ ما تخطئه يعود في آخر الجولة.</div>');
    runQueue(host, ids, { ctx: r, record: true, relearn: true, onDone: st => doneCard(host, 'انتهت جولة ' + ROUNDS[r], 'ثبت من أول محاولة ' + AR(st.first) + ' من ' + AR(st.n) + '. ما أخطأته أولًا يعود في الجولة التالية.', 'الرئيسية', () => go('#/')) });
  }

  /* ================= سجل الأخطاء ================= */
  function errorsPage() {
    view = null;
    const ids = Object.keys(S.it).filter(id => ITEMS[id] && S.it[id].w > 0).sort((a, b) => (S.it[a].f - S.it[b].f) || (S.it[b].w - S.it[a].w) || (S.it[b].t - S.it[a].t));
    const pend = ids.filter(id => S.it[id].f === 0).length;
    app.innerHTML = '<div class="crumbs"><a href="#/">الرئيسية</a> ‹ سجل الأخطاء</div><h1>📕 سجل الأخطاء</h1>' +
      '<div class="card tint-coral"><div class="stats"><span class="pill no">لم يثبت ' + AR(pend) + '</span><span class="pill ok">ثبت بعد الخطأ ' + AR(ids.length - pend) + '</span></div>' +
      '<div class="copyrow"><button class="btn primary" id="mv">🎙️ انسخ مراجعة الصباح (صوتية)</button><button class="btn" id="mw">✍️ انسخ مراجعة الصباح (كتابية)</button></div>' +
      (pend ? '<div class="btns" style="margin-top:10px"><a class="btn coral" href="#/round/now">ثبّتها الآن في جولة</a></div>' : '') + '</div>' +
      '<div class="card">' + (ids.length ? ids.map(id => {
        const it = ITEMS[id], r = S.it[id], p = it.part ? PART[it.part] : null;
        return '<div class="errrow"><div class="q">' + esc(it.q) + '</div><div class="small"><b>الصواب:</b> ' + esc(strip(itemAnswerText(it))) + '</div><div class="stats"><span class="pill no">أخطأت ' + AR(r.w) + '×</span><span class="pill">آخر جولة: ' + (RLABEL[r.l] || r.l || '—') + '</span>' + (r.f === 1 ? '<span class="pill ok">ثبت ✓</span>' : '<span class="pill gold">لم يثبت</span>') + '<span class="pg">ص' + AR(it.pg) + '</span>' + (p ? '<a class="pill" href="#/p/' + p.id + '/read">' + esc(p.title) + '</a>' : it.mixed ? '<span class="pill">🔀 ' + esc(it.topic || 'حالة مخلوطة') + '</span>' : '') + '</div></div>';
      }).join('') : '<p class="muted" style="margin:0">لا أخطاء مسجلة بعد. كل سؤال تخطئه يظهر هنا مع عدد مرات الخطأ وآخر جولة.</p>') + '</div>';
    $('#mv').onclick = () => { const t = reviewPrompt('voice'); t ? copy(t, 'مراجعة الصباح') : toast('لا أخطاء بعد'); };
    $('#mw').onclick = () => { const t = reviewPrompt('write'); t ? copy(t, 'مراجعة الصباح') : toast('لا أخطاء بعد'); };
  }

  /* ================= الاختبار الشامل ================= */
  let examTimer = null;
  function examPage() {
    view = null; clearInterval(examTimer);
    app.innerHTML = '<div class="crumbs"><a href="#/">الرئيسية</a> ‹ الاختبار الشامل</div><h1>📝 الاختبار الشامل</h1>' +
      '<div class="card"><p class="small">يُسحب من الأحياء الستة بالصيغ الثلاث: اختيار من متعدد (ومنه حالات مخلوطة تطبيقية)، وتعريف أو فرق، ومقالي تطبيقي. يُصحَّح الاختيار والتعريف فورًا، ويُصدَّر المقالي ببرومبت التصحيح.</p>' +
      '<label class="small"><b>الحجم</b></label><div class="grid3" id="sz"><button class="btn" data-n="12">قصير ١٢</button><button class="btn primary" data-n="24">متوسط ٢٤</button><button class="btn" data-n="36">طويل ٣٦</button></div>' +
      '<label class="small" style="display:block;margin-top:10px"><b>المؤقت (اختياري)</b></label><div class="grid3" id="tm"><button class="btn primary" data-m="0">بلا مؤقت</button><button class="btn" data-m="20">٢٠ دقيقة</button><button class="btn" data-m="45">٤٥ دقيقة</button></div>' +
      '<div class="btns" style="margin-top:14px"><button class="btn spring big block" id="startEx">ابدأ الاختبار</button></div></div>';
    let n = 24, mins = 0;
    const pick = (sel, attr, fn) => app.querySelectorAll(sel + ' button').forEach(b => b.onclick = () => { app.querySelectorAll(sel + ' button').forEach(x => x.classList.remove('primary')); b.classList.add('primary'); fn(+b.dataset[attr]); });
    pick('#sz', 'n', v => n = v); pick('#tm', 'm', v => mins = v);
    $('#startEx').onclick = () => runExam(n, mins);
  }
  function runExam(n, mins) {
    /* توزيع متوازن على الأحياء: نحو سدس مقالي، وربع تعريف، والباقي اختيار؛ وثلث الاختيار حالات مخلوطة (تداخل) تُقدَّم منها ما لم يثبت */
    const nO = Math.max(2, Math.round(n / 6)), nS = Math.max(2, Math.round(n / 4)), nM = n - nO - nS;
    const nX = Math.min(MIXED_IDS.length, Math.round(nM / 3));
    const byCh = f => C.chapters.map(ch => shuffle(Object.values(ITEMS).filter(it => it.part && PART[it.part].ch === ch.id && f(it)).map(it => it.id)));
    const take = (lists, k) => { const out = []; let i = 0; while (out.length < k && lists.some(l => l.length)) { const l = lists[i++ % lists.length]; if (l.length) out.push(l.shift()); } return out; };
    const mx = shuffle(MIXED_IDS.filter(id => !mastered(id))).concat(shuffle(MIXED_IDS.filter(id => mastered(id)))).slice(0, nX);
    const mcq = take(byCh(it => it.type === 'mcq'), nM - mx.length).concat(mx), sh = take(byCh(it => it.type === 'short'), nS), op = take(byCh(it => it.type === 'open' && it.kind === 'why'), nO);
    const auto = shuffle(mcq.concat(sh));
    const res = {};
    app.innerHTML = '<div class="crumbs"><a href="#/exam">الاختبار الشامل</a></div><div class="card tint-sky" style="padding:10px 14px;display:flex;justify-content:space-between;align-items:center"><b>القسم الأول: ' + AR(auto.length) + ' سؤالًا آليًا</b>' + (mins ? '<span class="timer" id="tmr"></span>' : '') + '</div><div id="qhost"></div>';
    if (mins) {
      const end = Date.now() + mins * 60000;
      const tick = () => { const left = Math.max(0, end - Date.now()), el = $('#tmr'); if (!el) return clearInterval(examTimer); el.textContent = '⏱ ' + AR(Math.floor(left / 60000)) + ':' + AR(String(Math.floor(left / 1000) % 60).padStart(2, '0')); if (!left) { clearInterval(examTimer); toast('انتهى الوقت'); finishAuto(); } };
      examTimer = setInterval(tick, 1000); tick();
    }
    let finished = false;
    const sess = runQueue($('#qhost'), auto, { ctx: 'exam', record: true, relearn: false, onAnswer: (id, ok) => res[id] = ok, onDone: () => finishAuto() });
    function finishAuto() {
      if (finished) return; finished = true; if (view === sess) view = null;
      const right = auto.filter(id => res[id]).length, answered = Object.keys(res).length, mxRight = mx.filter(id => res[id]).length;
      app.innerHTML = '<div class="crumbs"><a href="#/exam">الاختبار الشامل</a></div><div class="card done-hero"><h2>نتيجة القسم الآلي</h2><div class="big">' + AR(right) + ' / ' + AR(auto.length) + '</div><p class="small muted">أجبت عن ' + AR(answered) + '' + (mx.length ? '، والحالات المخلوطة منها ' + AR(mxRight) + ' / ' + AR(mx.length) : '') + '. الأخطاء دخلت سجل الأخطاء والجولات.</p></div>' +
        '<h2>القسم الثاني: ' + AR(op.length) + ' أسئلة مقالية تطبيقية</h2><div id="opens"></div>' +
        '<div class="card tint-gold"><div class="copyrow"><button class="btn primary" id="cpEx">📋 انسخ الاختبار كاملًا للتصحيح</button></div><div id="paste"></div></div><div class="btns"><a class="btn" href="#/errors">سجل الأخطاء</a><a class="btn" href="#/">الرئيسية</a></div>';
      clearInterval(examTimer);
      op.forEach(id => openCard($('#opens'), id, { ctx: 'exam' }));
      $('#cpEx').onclick = () => copy(gradePrompt(op), 'الاختبار للتصحيح');
      $('#paste').appendChild(pasteBox(() => { }));
    }
  }

  /* ================= الحالات المخلوطة ================= */
  const mixedOf = cid => MIXED_IDS.filter(id => ITEMS[id].ch === cid);
  function mixedPage(cid) {
    const ch = cid ? CH(cid) : null;
    const ids = ch ? mixedOf(cid) : MIXED_IDS;
    const title = ch ? 'حالات مخلوطة من الحي ' + ORD[C.chapters.indexOf(ch)] : 'حالات مخلوطة';
    app.innerHTML = '<div class="crumbs"><a href="#/">الرئيسية</a> ‹ ' + (ch ? '<a href="#/d/' + cid + '">الحي ' + ORD[C.chapters.indexOf(ch)] + '</a> ‹ ' : '') + 'الحالات المخلوطة</div><h1>🔀 ' + title + '</h1><div class="card tint-sky small" style="padding:12px 14px">حالات تطبيقية تخلط المفاهيم المتشابهة من أحياء مختلفة، فتتدرب على التمييز بينها لا على تذكر الدرس فقط. ' + (ch ? 'هذه حالات صوابها في صفحات هذا الحي، وخياراتها من أحياء أخرى أحيانًا. ' : '') + 'ما تخطئه يعود في آخر الجولة ويدخل سجل الأخطاء.<div class="stats" style="margin-top:8px"><span class="pill">في البنك ' + AR(ids.length) + '</span><span class="pill ok">ثبت ' + AR(ids.filter(mastered).length) + '</span></div></div><div id="qhost"></div>';
    if (!ids.length) { view = null; $('#qhost').innerHTML = '<div class="card">لا حالات مخلوطة هنا بعد.</div>'; return; }
    /* جولة من ١٢ حالة: ما لم يثبت أولًا، ثم ما لم يُجرَّب، ثم الثابت إن لم يبق غيره */
    const pend = shuffle(ids.filter(id => S.it[id] && S.it[id].f === 0)), fresh = shuffle(ids.filter(id => !S.it[id] || S.it[id].f === null));
    let list = pend.concat(fresh).slice(0, 12);
    if (!list.length) list = shuffle(ids).slice(0, 12);
    runQueue($('#qhost'), list, { ctx: 'mixed', record: true, relearn: true, onDone: st => doneCard($('#qhost'), 'انتهت جولة الحالات', 'أصبت من أول مرة ' + AR(st.first) + ' من ' + AR(st.n) + '.', 'جولة أخرى', () => mixedPage(cid)) });
  }

  function aboutPage() {
    view = null;
    app.innerHTML = '<div class="crumbs"><a href="#/">الرئيسية</a> ‹ طريقة المذاكرة</div><div class="card lesson"><h2>كيف يعمل وضع المذاكرة؟</h2>' +
      '<h4>داخل كل جزء</h4><ol><li><b>اختبار قبلي</b>: تخمّن قبل القراءة بلا عقوبة، فتنتبه لما ستقرؤه.</li><li><b>عرض مختصر</b> من المذكرة مع أرقام الصفحات.</li><li><b>استرجاع حر</b>: تكتب كل ما تتذكره والمحتوى مخفي، ثم تُصدّره للتصحيح.</li><li><b>أسئلة تُصحَّح آليًا</b> (اختيار، وتعريف أو فرق بكشف الإجابة وزرّي أصبت/أخطأت)، وما تخطئه يعود في آخر القائمة حتى تصيبه.</li><li><b>سؤال لماذا؟/كيف؟</b> يُصدَّر للتصحيح.</li></ol>' +
      '<h4>الجولات</h4><p>«الآن» و«آخر الليل» و«الصباح»: كل جولة تعرض الأسئلة التي لم تثبت بعد، أي التي كانت آخر محاولة أولى لها خاطئة. السؤال يثبت حين تصيبه من أول محاولة في جولة لاحقة.</p>' +
      '<h4>التصحيح الخارجي</h4><p>لكل سؤال مفتوح رقم ثابت. انسخ البرومبت، والصقه في المساعد الذي تصحح عنده (جمناي أو غيره)، ثم الصق السطر «#نتيجة صح=… خطأ=…» في أي حقل «الصق النتيجة»، أو استعمل زرّي صح/خطأ.</p>' +
      '<h4>الحفظ</h4><p>يُحفظ كل شيء في هذا المتصفح، وزر «انسخ رابط تقدمي» يضع تقدمك وسجل أخطائك في رابط تفتحه من أي متصفح.</p></div>';
  }

  /* ================= الإقلاع ================= */
  async function boot() {
    const params = new URLSearchParams(location.search);
    const code = params.get('p');
    if (code) {
      try {
        const ns = await decodeState(code);
        S = ns; save();
        toast('✓ استُعيد تقدمك من الرابط');
      } catch (e) { toast('تعذّرت قراءة رابط التقدم'); }
      history.replaceState(null, '', location.pathname + location.hash);
    }
    route();
    window.dispatchEvent(new CustomEvent('study-ready', { detail: { S, save } }));
  }
  window.__study = { ITEMS, OPEN, PARTS, get S() { return S; }, applyResult, gradePrompt, voicePrompt, reviewPrompt, progressLink, encodeState, decodeState };
  boot();
})();
