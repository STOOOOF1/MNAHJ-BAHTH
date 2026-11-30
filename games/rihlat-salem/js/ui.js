/* رحلة سالم — طبقة التعلّم (DOM): الحالة والحوار والدروس والاختبارات والتحديات والخريطة والمراجعة والتقرير والشهادة ووضع المعلم.
   تعمل وحدها حتى لو فشل WebGL. */
(function () {
  const C = window.CONTENT, CH = C.chapters;
  const $ = (s, r) => (r || document).querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const AR = '٠١٢٣٤٥٦٧٨٩';
  const ar = n => String(n).replace(/\d/g, d => AR[d]);
  const pg = p => 'ص ' + ar(p);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const today = () => new Date().toISOString().slice(0, 10);
  const sfx = k => { try { window.Sfx && window.Sfx[k] && window.Sfx[k](); } catch (e) {} };

  /* ───────── الحالة والحفظ ───────── */
  const KEY = 'rihlat-salem-v1';
  const fresh = () => ({ name: '', xp: 0, unlocked: 0, ch: {}, box: {}, started: Date.now(), fs: 1, muted: false, music: true, teacher: false, certDate: null, quizLog: {} });
  let st = fresh(), memOnly = false;
  try { const raw = localStorage.getItem(KEY); if (raw) st = Object.assign(fresh(), JSON.parse(raw)); } catch (e) { memOnly = true; }
  const save = () => { if (memOnly) return; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { memOnly = true; } };
  const cs = id => (st.ch[id] = st.ch[id] || { intro: false, les: {}, mission: false, best: 0, passed: false, time: 0, wrong: {} });
  const chIndex = id => CH.findIndex(c => c.id === id);
  const lessonById = id => { for (const c of CH) { const i = c.lessons.findIndex(l => l.id === id); if (i >= 0) return { c, l: c.lessons[i], i }; } return null; };
  const isOpen = c => st.teacher || chIndex(c.id) <= st.unlocked;

  /* ───────── الرتب والخبرة ───────── */
  const RANK_XP = [0, 300, 800, 1500, 2300, 3200];
  const rankOf = xp => { let r = 0; RANK_XP.forEach((v, i) => { if (xp >= v) r = i; }); return r; };
  let streak = 0;
  function addXP(n, why) {
    const before = rankOf(st.xp); st.xp += n; save(); updateHUD();
    toast('+' + ar(n) + ' خبرة' + (why ? ' · ' + why : ''));
    const after = rankOf(st.xp);
    if (after > before) { sfx('unlock'); toast('رتبة جديدة: ' + C.ranks[after], 'gold', 3200); }
  }

  /* ───────── تنبيهات ───────── */
  function toast(t, kind, ms) {
    const box = $('#toasts'); if (!box) return; const d = el('div', 'toast ' + (kind || ''), t); box.appendChild(d);
    setTimeout(() => d.classList.add('out'), (ms || 2000)); setTimeout(() => d.remove(), (ms || 2000) + 500);
  }

  /* ───────── الهدف الحالي ───────── */
  function current() { for (let i = 0; i < CH.length; i++) if (!cs(CH[i].id).passed) return i; return -1; }
  let inside = null; // معرّف الفصل إن كان اللاعب داخل قاعة
  function objective() {
    const i = current();
    if (i < 0) return { done: true, text: 'أتممتَ الرحلة! افتح شهادتك من زر 🎓', place: null };
    const c = CH[i], s = cs(c.id);
    if (inside === c.id) {
      const n = c.lessons.filter(l => s.les[l.id]).length;
      if (n < c.lessons.length) return { text: 'اقرأ دروس السبورة (' + ar(n) + '/' + ar(c.lessons.length) + ') ثم كلّم ' + C.chars[c.teacher].name.split(' —')[0], place: c.place, ch: c, inHall: true };
      if (!s.mission) return { text: 'كلّم ' + C.chars[c.teacher].name.split(' —')[0] + ': التحدي العملي «' + c.mission.title + '»', place: c.place, ch: c, inHall: true };
      return { text: 'كلّم ' + C.chars[c.teacher].name.split(' —')[0] + ' لاختبار الفصل (النجاح ٨٠٪)', place: c.place, ch: c, inHall: true };
    }
    if (inside) return { text: 'اخرج من القاعة وتوجّه إلى ' + c.placeName, place: c.place, ch: c };
    if (!s.intro) return { text: 'الفصل ' + ar(c.num) + ': توجّه إلى ' + c.placeName, place: c.place, ch: c };
    return { text: 'ادخل ' + c.hall.split(' — ')[0] + ' في ' + c.placeName, place: c.place, ch: c, door: true };
  }

  /* ───────── HUD ───────── */
  function updateHUD() {
    const o = objective(); const t = $('#objText'); if (t) t.textContent = o.text;
    const r = rankOf(st.xp); $('#rank') && ($('#rank').textContent = C.ranks[r]);
    $('#xp') && ($('#xp').textContent = ar(st.xp));
    const next = RANK_XP[r + 1]; const bar = $('#xpbar i'); if (bar) bar.style.width = next ? Math.min(100, (st.xp - RANK_XP[r]) / (next - RANK_XP[r]) * 100) + '%' : '100%';
    const passed = CH.filter(c => cs(c.id).passed).length; $('#prog') && ($('#prog').textContent = ar(passed) + '/' + ar(CH.length));
    const due = dueReview().length; const rb = $('#btnReview'); if (rb) { rb.dataset.badge = due ? ar(due) : ''; }
    $('#btnCert') && ($('#btnCert').hidden = current() >= 0 && !st.teacher);
  }

  /* ───────── الحوار ───────── */
  let dialogBusy = false;
  function runDialog(lines, done) {
    const box = $('#dialog'); dialogBusy = true; box.hidden = false; let i = 0;
    const who = $('#dlgWho'), txt = $('#dlgText'), opts = $('#dlgOpts'), next = $('#dlgNext');
    const show = () => {
      if (i >= lines.length) { box.hidden = true; dialogBusy = false; updateHUD(); done && done(); return; }
      const L = lines[i]; opts.innerHTML = ''; next.hidden = false;
      if (L.w === 'choice') {
        who.textContent = 'قرار سالم'; who.style.color = '#0f766e'; txt.innerHTML = L.q; next.hidden = true;
        shuffle(L.options.map((t, k) => ({ t, k }))).forEach(o => {
          const b = el('button', 'opt', o.t); b.onclick = () => {
            [...opts.children].forEach(x => x.disabled = true);
            const ok = o.k === L.answer; sfx(ok ? 'right' : 'wrong'); b.classList.add(ok ? 'ok' : 'no');
            if (!ok) [...opts.children].find(x => x.dataset.k == L.answer).classList.add('ok');
            const fb = el('div', 'fb ' + (ok ? 'ok' : 'no'), (ok ? '✔ ' + L.ok : '✘ ' + L.no) + ' <small class="pg">' + pg(L.page) + '</small>');
            opts.appendChild(fb); if (ok) addXP(10, 'قرار صائب');
            next.hidden = false; next.focus();
          }; b.dataset.k = o.k; opts.appendChild(b);
        });
        setTimeout(() => opts.firstChild && opts.firstChild.focus(), 30);
      } else {
        const ch = C.chars[L.w] || C.chars.n; who.textContent = ch.name; who.style.color = ch.color; txt.innerHTML = L.t;
        setTimeout(() => next.focus(), 30);
      }
      sfx('page');
    };
    next.onclick = () => { i++; show(); };
    show();
  }

  /* ───────── اللوحة (نافذة) ───────── */
  let panelStack = [];
  function openPanel(title, build, opts) {
    const p = $('#panel'); p.hidden = false; $('#panelTitle').innerHTML = title;
    const body = $('#panelBody'); body.innerHTML = ''; body.scrollTop = 0; build(body);
    $('#panelBack').hidden = !(opts && opts.back); $('#panelBack').onclick = opts && opts.back;
    p.classList.toggle('wide', !!(opts && opts.wide));
    setTimeout(() => { const f = (opts && opts.wide) ? null : body.querySelector('button,input,select'); (f || $('#panelClose')).focus({ preventScroll: true }); body.scrollTop = 0; }, 40);
  }
  function closePanel() { $('#panel').hidden = true; updateHUD(); sfx('click'); if (onPanelClose) { const f = onPanelClose; onPanelClose = null; f(); } }
  let onPanelClose = null;
  const busy = () => dialogBusy || !$('#panel').hidden || !$('#start').hidden;

  /* ───────── عرض الكتل ───────── */
  function renderBlocks(blocks, box) {
    blocks.forEach(b => {
      if (b.type === 'p') box.appendChild(el('p', '', b.text));
      else if (b.type === 'rule') box.appendChild(el('div', 'rule', '<span class="lbl">' + b.label + '</span>' + b.text));
      else if (b.type === 'note') box.appendChild(el('div', 'note', '<span class="lbl">' + (b.added ? 'إضافة توضيحية' : 'تنبيه') + '</span>' + b.text));
      else if (b.type === 'example') box.appendChild(el('div', 'example', '<span class="lbl">مثال</span>' + b.text));
      else if (b.type === 'list') {
        if (b.title) box.appendChild(el('h4', '', b.title));
        const l = el(b.ordered ? 'ol' : 'ul'); b.items.forEach(it => l.appendChild(el('li', '', it))); box.appendChild(l);
      } else if (b.type === 'table') {
        const w = el('div', 'tblw'); const t = el('table');
        t.appendChild(el('thead', '', '<tr>' + b.head.map(h => '<th>' + h + '</th>').join('') + '</tr>'));
        const tb = el('tbody'); b.rows.forEach(r => tb.appendChild(el('tr', '', r.map(c => '<td>' + c + '</td>').join('')))); t.appendChild(tb); w.appendChild(t); box.appendChild(w);
      }
    });
  }

  /* ───────── سؤال واحد ───────── */
  function renderQ(box, q, cb, opt) {
    const wrap = el('div', 'q'); wrap.appendChild(el('div', 'qt', q.q)); const os = el('div', 'opts'); wrap.appendChild(os);
    const order = shuffle(q.options.map((t, k) => ({ t, k })));
    order.forEach((o, n) => {
      const b = el('button', 'opt', '<b>' + 'أبجد'[n] + '</b> ' + o.t); b.dataset.k = o.k;
      b.onclick = () => {
        [...os.children].forEach(x => x.disabled = true); const ok = o.k === q.answer; sfx(ok ? 'right' : 'wrong');
        b.classList.add(ok ? 'ok' : 'no'); if (!ok) os.querySelector('[data-k="' + q.answer + '"]').classList.add('ok');
        let h = ok ? '✔ صحيح. ' : '✘ ' + ((q.why && q.why[o.k]) ? '<b>لماذا لا؟</b> ' + q.why[o.k] + '<br>' : '');
        h += q.explain + (q.page ? ' <small class="pg">' + pg(q.page) + '</small>' : '');
        const fb = el('div', 'fb ' + (ok ? 'ok' : 'no'), h); wrap.appendChild(fb);
        if (!ok && opt && opt.lesson) { const r = el('button', 'link', '↩ ارجع إلى الدرس: ' + opt.lesson.l.title); r.onclick = () => openLesson(opt.lesson.c, opt.lesson.i, opt.backTo); fb.appendChild(r); }
        cb && cb(ok, wrap);
      };
      os.appendChild(b);
    });
    box.appendChild(wrap); return wrap;
  }

  /* ───────── الدروس ───────── */
  function openLessonList(c, back) {
    openPanel('📚 ' + c.hall, body => {
      body.appendChild(el('p', 'sub', c.subtitle + ' — المذكرة ' + pg(c.pages[0]) + '–' + ar(c.pages[1])));
      const s = cs(c.id); const ul = el('div', 'lessonlist');
      c.lessons.forEach((l, i) => {
        const v = s.les[l.id]; const b = el('button', 'lessonbtn' + (v ? ' done' : ''), '<span class="n">' + ar(i + 1) + '</span><span class="t">' + l.title + '</span><span class="m">' + (v === 2 ? '✔✔' : v ? '✔' : pg(l.page)) + '</span>');
        b.onclick = () => openLesson(c, i, () => openLessonList(c, back)); ul.appendChild(b);
      });
      body.appendChild(ul);
      const n = c.lessons.filter(l => s.les[l.id]).length;
      body.appendChild(el('p', 'hint', n < c.lessons.length ? 'اقرأ الدروس بالترتيب؛ ✔ قرأته، ✔✔ أجبت سؤاله السريع صحيحًا.' : 'أحسنت! أنهيت دروس القاعة. كلّم المعلم للتحدي العملي والاختبار.'));
    }, { back });
  }
  function openLesson(c, i, back) {
    const l = c.lessons[i], s = cs(c.id);
    if (!s.les[l.id]) { s.les[l.id] = 1; save(); }
    sfx('page');
    openPanel('<small>الفصل ' + ar(c.num) + ' · الدرس ' + ar(i + 1) + '/' + ar(c.lessons.length) + '</small> ' + l.title + ' <span class="pg">' + pg(l.page) + '</span>', body => {
      const art = el('article', 'lesson'); renderBlocks(l.blocks, art); body.appendChild(art);
      if (l.widget && WIDGETS[l.widget]) { const w = el('section', 'widget'); WIDGETS[l.widget](w); body.appendChild(w); }
      body.appendChild(el('h4', 'quickh', '⚡ سؤال سريع'));
      renderQ(body, Object.assign({ page: l.page }, l.quick), ok => {
        if (ok) { if (s.les[l.id] !== 2) { s.les[l.id] = 2; addXP(10, 'سؤال سريع'); } }
        else { s.wrong[l.id] = (s.wrong[l.id] || 0) + 1; addBox('q:' + l.id); }
        save(); updateHUD();
      });
      const nav = el('div', 'nav');
      if (i > 0) { const p = el('button', 'btn ghost', '→ السابق'); p.onclick = () => openLesson(c, i - 1, back); nav.appendChild(p); }
      if (i < c.lessons.length - 1) { const n = el('button', 'btn', 'الدرس التالي ←'); n.onclick = () => openLesson(c, i + 1, back); nav.appendChild(n); }
      else { const n = el('button', 'btn', 'إلى قائمة الدروس'); n.onclick = () => openLessonList(c); nav.appendChild(n); }
      body.appendChild(nav);
      updateHUD();
    }, { back, wide: true });
  }

  /* ───────── اختبار الفصل ───────── */
  function openQuiz(c, back) {
    if (!isOpen(c)) { toast('اجتز الفصل السابق أولًا 🔒'); return; }
    const qs = shuffle(c.quiz); let k = 0, right = 0; streak = 0; const t0 = Date.now();
    const s = cs(c.id);
    const step = body => {
      body.innerHTML = '';
      const prog = el('div', 'qprog'); qs.forEach((_, j) => prog.appendChild(el('i', j < k ? 'past' : j === k ? 'now' : ''))); body.appendChild(prog);
      if (k >= qs.length) return result(body);
      const q = qs[k]; const L = lessonById(q.lesson);
      body.appendChild(el('p', 'sub', 'السؤال ' + ar(k + 1) + ' من ' + ar(qs.length) + (streak >= 2 ? ' · 🔥 سلسلة ' + ar(streak) : '')));
      renderQ(body, q, ok => {
        if (ok) { right++; streak++; addXP(streak >= 3 ? 30 : 15, streak >= 3 ? 'سلسلة ×٢' : ''); }
        else { streak = 0; s.wrong[q.lesson] = (s.wrong[q.lesson] || 0) + 1; addBox('z:' + c.id + ':' + c.quiz.indexOf(q)); save(); }
        const n = el('button', 'btn', k < qs.length - 1 ? 'التالي ←' : 'النتيجة ←'); n.onclick = () => { k++; step(body); };
        body.appendChild(el('div', 'nav')).appendChild(n); setTimeout(() => n.focus(), 30);
      }, { lesson: L, backTo: () => openQuiz(c, back) });
    };
    const result = body => {
      const pct = Math.round(right / qs.length * 100); const pass = pct >= 80;
      s.best = Math.max(s.best, pct); (st.quizLog[c.id] = st.quizLog[c.id] || []).push(pct); save();
      body.appendChild(el('div', 'result ' + (pass ? 'ok' : 'no'), '<div class="big">' + ar(pct) + '٪</div>' + (pass ? 'اجتزت الفصل بنجاح!' : 'تحتاج ٨٠٪ لفتح الفصل التالي. راجع الدروس التي أخطأت فيها ثم أعد المحاولة (الخيارات تُخلط في كل مرة).')));
      const nav = el('div', 'nav');
      if (!pass) { const r = el('button', 'btn', 'أعد الاختبار'); r.onclick = () => openQuiz(c, back); nav.appendChild(r); const l = el('button', 'btn ghost', 'الدروس'); l.onclick = () => openLessonList(c); nav.appendChild(l); }
      else { const d = el('button', 'btn', 'تابع القصة ←'); d.onclick = () => { closePanel(); passChapter(c); }; nav.appendChild(d); }
      body.appendChild(nav);
      if (pass) sfx('unlock');
    };
    openPanel('📝 اختبار الفصل ' + ar(c.num) + ': ' + c.title, body => step(body), { back, wide: true });
  }
  function passChapter(c) {
    const s = cs(c.id); const first = !s.passed; s.passed = true;
    const i = chIndex(c.id); if (i + 1 > st.unlocked) st.unlocked = Math.min(CH.length - 1, i + 1);
    save(); if (first) addXP(50, 'اجتياز الفصل');
    runDialog(c.outro, () => {
      updateHUD();
      if (current() < 0) { if (!st.certDate) { st.certDate = today(); save(); } openCert(); }
      else toast('فُتح الفصل ' + ar(CH[current()].num) + ': ' + CH[current()].title, 'gold', 3000);
      API.onProgress && API.onProgress();
    });
  }

  /* ───────── التحديات (المهمات) ───────── */
  function openMission(c, back) {
    const m = c.mission; const s = cs(c.id);
    const done = () => { if (!s.mission) { s.mission = true; save(); addXP(40, 'تحدٍّ عملي'); sfx('unlock'); } updateHUD();
      const box = $('#panelBody'); const n = el('div', 'nav'); const b = el('button', 'btn', 'إلى اختبار الفصل ←'); b.onclick = () => openQuiz(c, back); n.appendChild(b); box.appendChild(n); };
    openPanel('🎯 التحدي العملي: ' + m.title + ' <span class="pg">' + pg(m.page) + (m.pageTo ? '–' + ar(m.pageTo) : '') + '</span>', body => {
      body.appendChild(el('p', 'sub', m.hint)); (MISSIONS[m.type] || (() => {}))(body, m, done, c);
    }, { back, wide: true });
  }

  const MISSIONS = {
    sequence(body, m, done) { orderGame(body, m.items, done, m.note); },
    refs(body, m, done) { orderGame(body, m.items, done, m.note, true); },
    sort(body, m, done) {
      const bins = el('div', 'bins'); const binEls = {};
      m.bins.forEach(([id, label]) => { const b = el('div', 'bin', '<h5>' + label + '</h5><div class="in"></div>'); binEls[id] = b.querySelector('.in'); bins.appendChild(b); });
      const pool = el('div', 'pool'); let left = m.cards.length;
      shuffle(m.cards).forEach(card => {
        const d = el('div', 'card', '<span>' + card.t + '</span>'); const bb = el('div', 'cardbtns');
        m.bins.forEach(([id, label]) => { const b = el('button', 'mini', label); b.onclick = () => {
          if (id === card.b) { sfx('right'); d.remove(); binEls[id].appendChild(el('div', 'chip', card.t)); left--; if (!left) { body.appendChild(el('div', 'fb ok', '✔ رتّبت كل البطاقات!')); done(); } }
          else { sfx('wrong'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); b.disabled = true; }
        }; bb.appendChild(b); });
        d.appendChild(bb); pool.appendChild(d);
      });
      body.appendChild(pool); body.appendChild(bins);
    },
    experiment(body, m, done) { WIDGETS['w-experiment'](body, done); },
    alpha(body, m, done) { WIDGETS['w-alpha'](body, done); },
    sampling(body, m, done) { WIDGETS['w-sampling'](body, done); },
    stats(body, m, done) { WIDGETS['w-stats'](body, done); }
  };
  function orderGame(body, correct, done, note, ltrLast) {
    let cur = shuffle(correct); if (cur.join() === correct.join()) cur = cur.slice().reverse();
    const list = el('ol', 'order'); body.appendChild(list);
    const draw = () => {
      list.innerHTML = '';
      cur.forEach((t, i) => {
        const li = el('li', '', '<span class="t"' + (/^[A-Za-z]/.test(t) ? ' dir="ltr"' : '') + '>' + t + '</span>');
        const up = el('button', 'mini', '▲'); up.setAttribute('aria-label', 'أعلى'); up.disabled = i === 0; up.onclick = () => { [cur[i - 1], cur[i]] = [cur[i], cur[i - 1]]; sfx('click'); draw(); list.children[i - 1].querySelector('button').focus(); };
        const dn = el('button', 'mini', '▼'); dn.setAttribute('aria-label', 'أسفل'); dn.disabled = i === cur.length - 1; dn.onclick = () => { [cur[i + 1], cur[i]] = [cur[i], cur[i + 1]]; sfx('click'); draw(); list.children[i + 1].querySelectorAll('button')[1].focus(); };
        li.appendChild(up); li.appendChild(dn); list.appendChild(li);
      });
    };
    draw();
    const chk = el('button', 'btn', 'تحقّق من الترتيب'); const fb = el('div', 'fb'); fb.hidden = true;
    chk.onclick = () => {
      const okN = cur.filter((t, i) => t === correct[i]).length;
      [...list.children].forEach((li, i) => li.className = cur[i] === correct[i] ? 'good' : 'bad');
      fb.hidden = false;
      if (okN === correct.length) { sfx('right'); fb.className = 'fb ok'; fb.innerHTML = '✔ ترتيب صحيح!' + (note ? '<br>' + note : ''); chk.disabled = true; done(); }
      else { sfx('wrong'); fb.className = 'fb no'; fb.innerHTML = 'في موضعه الصحيح: ' + ar(okN) + ' من ' + ar(correct.length) + '. حرّك العناصر الحمراء وأعد المحاولة.'; }
    };
    body.appendChild(el('div', 'nav')).appendChild(chk); body.appendChild(fb);
  }

  /* ───────── المحاكيات داخل الدروس ───────── */
  const WIDGETS = {
    'w-method'(w) {
      w.appendChild(el('h4', '', '🧭 مرشد اختيار المنهج (من أسئلة ص ٢٠)'));
      const qs = [['زمن المشكلة', [['الماضي', 'h'], ['الحاضر', 'd'], ['المستقبل/أثر تغيير', 'e']]], ['الهدف', [['الوصف', 'd'], ['التفسير ومعرفة الأسباب ثم التنبؤ', 'e']]]];
      const pick = {}; const out = el('div', 'fb');
      qs.forEach(([lbl, os], qi) => { const r = el('div', 'seg', '<span>' + lbl + ':</span>'); os.forEach(([t, v]) => { const b = el('button', 'mini', t); b.onclick = () => { pick[qi] = v; [...r.querySelectorAll('button')].forEach(x => x.classList.toggle('on', x === b)); upd(); }; r.appendChild(b); }); w.appendChild(r); });
      w.appendChild(out);
      const upd = () => { const a = pick[0], b = pick[1]; if (!a) return; let m = a === 'h' ? 'التاريخي: يحلل الماضي عبر السجلات والوثائق.' : (a === 'e' || b === 'e') ? 'التجريبي أو شبه التجريبي: إدخال المتغير وضبط غيره لمعرفة الأسباب والتنبؤ.' : 'الوصفي: دراسة الظاهرة المعاصرة كما هي.'; out.className = 'fb ok'; out.innerHTML = 'المنهج الأنسب: <b>' + m + '</b> <small>(ويجوز الجمع بين أكثر من منهج)</small>'; };
    },
    'w-mixed'(w) {
      w.appendChild(el('h4', '', '🧪 مختبر التصميم المختلط'));
      const seqs = [['كيفي ← كمي', 'الاستكشافي'], ['كيفي + كمي معًا ← دمج', 'المثلث (المتزامن)'], ['كمي ← كيفي', 'التفسيري']]; const out = el('div', 'fb');
      const r = el('div', 'seg'); seqs.forEach(([t, n]) => { const b = el('button', 'mini', t); b.onclick = () => { [...r.children].forEach(x => x.classList.toggle('on', x === b)); out.className = 'fb ok'; out.innerHTML = 'هذا التصميم <b>' + n + '</b>.'; sfx('click'); }; r.appendChild(b); });
      w.appendChild(r); w.appendChild(out);
    },
    'w-vars'(w) {
      w.appendChild(el('h4', '', '🔀 مستقل أم تابع؟'));
      const items = [['أثر <u>الدخل</u> على الاستثمار', 'i'], ['أثر التضخم على <u>الادخار</u>', 'd'], ['أثر رفع الحد الأدنى للأجور على <u>البطالة</u>', 'd'], ['أثر <u>المستوى التعليمي</u> على قرار الاستثمار', 'i']];
      items.forEach(([t, a]) => { const r = el('div', 'seg', '<span>' + t + '</span>'); [['مستقل', 'i'], ['تابع', 'd']].forEach(([l, v]) => { const b = el('button', 'mini', l); b.onclick = () => { const ok = v === a; sfx(ok ? 'right' : 'wrong'); b.classList.add(ok ? 'on' : 'bad'); }; r.appendChild(b); }); w.appendChild(r); });
      w.appendChild(el('p', 'hint', 'المتغير المسطّر: حدّد نوعه. (أمثلة من ص ٣٦ و٣٨ و٢٧)'));
    },
    'w-experiment'(w, done) {
      w.appendChild(el('h4', '', '🏙️ مختبر المدن: أثر رفع الحد الأدنى للأجور على البطالة'));
      w.appendChild(el('p', 'hint', 'الأرقام توضيحية للتدريب (إضافة)، وتصميم التجربة من مثال المذكرة ص ٢٧–٢٨.'));
      const cfg = { a: 'raise', b: 'same', ctrl: false };
      const row = (lbl, key, opts) => { const r = el('div', 'seg', '<span>' + lbl + '</span>'); opts.forEach(([t, v]) => { const b = el('button', 'mini' + (cfg[key] === v ? ' on' : ''), t); b.onclick = () => { cfg[key] = v; [...r.querySelectorAll('button')].forEach(x => x.classList.toggle('on', x === b)); sfx('click'); }; r.appendChild(b); }); w.appendChild(r); };
      row('مدن المجموعة أ:', 'a', [['ترفع الأجور', 'raise'], ['تبقى كما هي', 'same']]);
      row('مدن المجموعة ب:', 'b', [['ترفع الأجور', 'raise'], ['تبقى كما هي', 'same']]);
      row('ضبط العوامل الأخرى (حجم المدن، الموسم، الصناعات):', 'ctrl', [['مضبوطة', true], ['غير مضبوطة', false]]);
      const cv = el('canvas', 'chart'); cv.width = 560; cv.height = 200; w.appendChild(cv); const out = el('div', 'fb'); out.hidden = true;
      const run = el('button', 'btn', '▶ شغّل التجربة (قبل وبعد)'); w.appendChild(el('div', 'nav')).appendChild(run); w.appendChild(out);
      let solved = false;
      run.onclick = () => {
        const base = 6.0; const eff = 1.6; const noise = cfg.ctrl ? 0.1 : 1.8;
        const A = base + (cfg.a === 'raise' ? eff : 0) + (cfg.ctrl ? 0 : 1.1); const B = base + (cfg.b === 'raise' ? eff : 0) - (cfg.ctrl ? 0 : 0.7);
        drawBars(cv, [['أ قبل', base], ['أ بعد', A + Math.random() * noise * 0.2], ['ب قبل', base], ['ب بعد', B + Math.random() * noise * 0.2]]);
        out.hidden = false; let msg, ok = false;
        if (cfg.a === cfg.b) msg = '✘ المجموعتان عوملتا بالطريقة نفسها؛ <b>لا توجد مجموعة ضابطة</b> تكون أساس الحكم، فلا يمكن معرفة أثر المتغير التجريبي.';
        else if (!cfg.ctrl) msg = '✘ ظهر فرق، لكن العوامل الأخرى غير مضبوطة؛ فلا نستطيع عزو الفرق إلى الأجور وحدها (قانون المتغير الواحد).';
        else { ok = true; msg = '✔ تصميم سليم: مجموعة <b>تجريبية</b> ترفع الأجور، ومجموعة <b>ضابطة</b> تبقى كما هي، والعوامل مضبوطة. ارتفعت البطالة في التجريبية مقارنة بالضابطة؛ فيمكن القول بعلاقة سببية بين زيادة الحد الأدنى للأجور وزيادة البطالة (ص ٢٨).'; }
        out.className = 'fb ' + (ok ? 'ok' : 'no'); out.innerHTML = msg; sfx(ok ? 'right' : 'wrong');
        if (ok && !solved) { solved = true; done && done(); }
      };
    },
    'w-alpha'(w, done) {
      w.appendChild(el('h4', '', '⚖️ ميزان ألفا كرونباخ والدراسة الاستطلاعية'));
      const a = el('input'); a.type = 'range'; a.min = 40; a.max = 95; a.value = 55; a.setAttribute('aria-label', 'قيمة ألفا');
      const n = el('input'); n.type = 'range'; n.min = 10; n.max = 200; n.value = 20; n.setAttribute('aria-label', 'حجم العينة الاستطلاعية');
      const la = el('div', 'meter'), ln = el('div', 'meter');
      w.appendChild(el('label', 'lbl2', 'ألفا كرونباخ')); w.appendChild(a); w.appendChild(la); w.appendChild(el('label', 'lbl2', 'حجم العينة الاستطلاعية (Pilot)')); w.appendChild(n); w.appendChild(ln);
      const out = el('div', 'fb'); const go = el('button', 'btn', 'اعتمد الأداة'); w.appendChild(el('div', 'nav')).appendChild(go); w.appendChild(out); let solved = false;
      const cls = v => v < 0.6 ? ['ضعيف', 'bad'] : v < 0.7 ? ['مقبول', 'mid'] : v < 0.8 ? ['جيد', 'good'] : ['ممتاز', 'best'];
      const upd = () => { const v = a.value / 100; const c = cls(v); la.innerHTML = '<b>' + ar(v.toFixed(2)).replace('.', '٫') + '</b> → <span class="tag ' + c[1] + '">' + c[0] + '</span>'; const k = +n.value; ln.innerHTML = '<b>' + ar(k) + '</b> مستجيبًا → ' + (k >= 30 && k <= 150 ? '<span class="tag good">ضمن المدى (٣٠–١٥٠)</span>' : '<span class="tag bad">خارج المدى (٣٠–١٥٠)</span>'); };
      a.oninput = n.oninput = upd; upd();
      go.onclick = () => { const v = a.value / 100, k = +n.value; out.hidden = false;
        if (v >= 0.8 && k >= 30 && k <= 150) { out.className = 'fb ok'; out.innerHTML = '✔ ثبات ممتاز وعينة استطلاعية ضمن المدى. تذكّر: الثبات وحده لا يكفي للصدق، فقد مرّت الأداة قبله بالصدق الظاهري (٢–٤ محكمين) (ص ٦٤–٦٨).'; sfx('right'); if (!solved && done) { solved = true; done(); } }
        else { out.className = 'fb no'; out.innerHTML = '✘ ' + (v < 0.8 ? 'اطمح إلى ألفا ٠٫٨٠ فأكثر (ممتاز). ' : '') + (k < 30 || k > 150 ? 'العينة الاستطلاعية بين ٣٠ و١٥٠ مستجيبًا.' : ''); sfx('wrong'); } };
    },
    'w-sampling'(w, done) {
      w.appendChild(el('h4', '', '🏪 حي المتاجر: ٤٠ متجرًا في ٤ أحياء'));
      const cv = el('canvas', 'chart'); cv.width = 560; cv.height = 250; w.appendChild(cv);
      const shops = []; const cols = ['#0ea5e9', '#f59e0b', '#10b981', '#e11d48'];
      for (let d = 0; d < 4; d++) for (let k = 0; k < 10; k++) shops.push({ d, k, x: 30 + (d % 2) * 270 + (k % 5) * 50, y: 30 + Math.floor(d / 2) * 115 + Math.floor(k / 5) * 50, idx: d * 10 + k + 1 });
      const tried = new Set(); const out = el('div', 'fb'); out.hidden = true;
      const draw = sel => { const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
        shops.forEach(s => { x.fillStyle = sel && sel.has(s.idx) ? cols[s.d] : '#e5e7eb'; x.strokeStyle = cols[s.d]; x.lineWidth = 2; x.fillRect(s.x, s.y, 36, 36); x.strokeRect(s.x, s.y, 36, 36); x.fillStyle = sel && sel.has(s.idx) ? '#fff' : '#334155'; x.font = '13px sans-serif'; x.textAlign = 'center'; x.fillText(s.idx, s.x + 18, s.y + 23); });
        x.fillStyle = '#334155'; x.fillText('⇦ البوابة', 520, 245); };
      draw();
      const methods = [
        ['عشوائية بسيطة', true, () => new Set(shuffle(shops).slice(0, 8).map(s => s.idx)), 'قرعة على كل المتاجر: لكل متجر احتمال معروف.'],
        ['منتظمة (كل ٥)', true, () => { const st0 = 1 + Math.floor(Math.random() * 5); return new Set(shops.filter(s => (s.idx - st0) % 5 === 0).map(s => s.idx)); }, 'بداية عشوائية ثم مسافة ثابتة: ٥، ١٠، ١٥…'],
        ['طبقية (٢ من كل حي)', true, () => new Set([0, 1, 2, 3].flatMap(d => shuffle(shops.filter(s => s.d === d)).slice(0, 2).map(s => s.idx))), 'الأحياء طبقات، ونسحب عشوائيًا من كل طبقة.'],
        ['عنقودية (حي كامل)', true, () => { const d = Math.floor(Math.random() * 4); return new Set(shops.filter(s => s.d === d).map(s => s.idx)); }, 'نختار مجموعة كاملة لا أفرادًا؛ تلائم المجتمع المتفرق جغرافيًا.'],
        ['ميسرة (الأقرب للبوابة)', false, () => new Set(shops.slice().sort((a, b) => (b.x + b.y) - (a.x + a.y)).slice(0, 8).map(s => s.idx)), 'من يقابله الباحث فقط: سهلة لكنها متحيزة ولا تمثل المجتمع.'],
        ['حصصية (اختيار الباحث)', false, () => new Set([0, 1, 2, 3].flatMap(d => shops.filter(s => s.d === d).slice(0, 2).map(s => s.idx))), 'حصة من كل حي لكن الباحث يختار بنفسه لا عشوائيًا.']
      ];
      const r = el('div', 'seg wrap'); methods.forEach(([t, prob, f, ex]) => { const b = el('button', 'mini', t); b.onclick = () => { draw(f()); tried.add(t); [...r.children].forEach(x => x.classList.toggle('on', x === b)); out.hidden = false; out.className = 'fb ' + (prob ? 'ok' : 'no'); out.innerHTML = '<b>' + (prob ? 'احتمالية' : 'غير احتمالية') + '</b>: ' + ex; sfx('click'); chkDone(); }; r.appendChild(b); });
      w.appendChild(r); w.appendChild(out);
      const fin = el('div'); w.appendChild(fin); let asked = false;
      const chkDone = () => { if (!done || asked || tried.size < 4) return; asked = true; fin.appendChild(el('h4', '', 'سؤال الختام'));
        renderQ(fin, { q: 'مجتمع المتاجر متفرق على مدن عدة، ولا تملك قائمة بالأفراد بل بالأحياء. أي الطرق الاحتمالية أنسب؟', options: ['العنقودية', 'العشوائية البسيطة', 'كرة الثلج'], answer: 0, explain: 'العنقودية تختار المجموعات لا الأفراد وتلائم المجتمع المتفرق جغرافيًا.', page: 76, why: [null, 'تحتاج إطارًا دقيقًا بكل الأفراد ومجتمعًا صغيرًا متجانسًا.', 'غير احتمالية.'] }, ok => { if (ok) done(); else { asked = false; setTimeout(() => { fin.innerHTML = ''; chkDone(); }, 1800); } }); };
    },
    'w-size'(w) {
      w.appendChild(el('h4', '', '🧮 حاسبة حجم العينة بقواعد الخبرة (ص ٨٠–٨١)'));
      const f = el('div', 'grid2');
      f.innerHTML = '<label>نوع البحث<select id="szT"><option value="s">مسحي</option><option value="c">ارتباطي</option><option value="r">انحدار متعدد</option><option value="t">عينة طبقية</option></select></label><label>حجم المجتمع / عدد المتغيرات / عدد الفئات<input id="szN" type="number" min="1" value="2000"></label><label class="chk"><input id="szX" type="checkbox" checked> زيادة ٤٠٪ لتفادي نقص الاستجابة</label>';
      w.appendChild(f); const out = el('div', 'fb ok'); w.appendChild(out);
      const upd = () => { const t = $('#szT', f).value, n = Math.max(1, +$('#szN', f).value || 1); let base, why;
        if (t === 's') { base = Math.ceil(n * 0.05); why = '٥٪ من مجتمع حجمه ' + ar(n); } else if (t === 'c') { base = 30 * n; why = '٣٠ فردًا × ' + ar(n) + ' متغيرات'; } else if (t === 'r') { base = 10 * n; why = '١٠ أضعاف × ' + ar(n) + ' متغيرات'; } else { base = 30 * n; why = '٣٠ مفردة × ' + ar(n) + ' فئات'; }
        const tot = $('#szX', f).checked ? Math.ceil(base * 1.4) : base; out.innerHTML = 'الحد الأدنى: <b>' + ar(base) + '</b> (' + why + ')' + ($('#szX', f).checked ? ' ← وزِّع <b>' + ar(tot) + '</b> استبانة' : ''); };
      f.oninput = upd; f.onchange = upd; upd();
    },
    'w-stats'(w, done) {
      w.appendChild(el('h4', '', '📊 ميزان المتوسطات: مبيعات أسبوعية (بالآلاف)'));
      let data = [12, 15, 15, 18, 20, 22, 25]; const out = el('div', 'statgrid'); const cv = el('canvas', 'chart'); cv.width = 560; cv.height = 150;
      const btn = el('button', 'btn ghost', '➕ أضف متجرًا ضخمًا (١٥٠)'); let added = false;
      w.appendChild(cv); w.appendChild(out); w.appendChild(el('div', 'nav')).appendChild(btn);
      const calc = () => { const s = data.slice().sort((a, b) => a - b), n = s.length; const mean = s.reduce((a, b) => a + b, 0) / n; const med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
        const cnt = {}; s.forEach(v => cnt[v] = (cnt[v] || 0) + 1); const mode = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; const range = s[n - 1] - s[0]; const vr = s.reduce((a, v) => a + (v - mean) ** 2, 0) / n; const sd = Math.sqrt(vr);
        const f = v => ar((Math.round(v * 10) / 10).toString()).replace('.', '٫');
        out.innerHTML = [['الوسط الحسابي', f(mean)], ['الوسيط', f(med)], ['المنوال', f(mode)], ['المدى', f(range)], ['التباين', f(vr)], ['الانحراف المعياري', f(sd)], ['معامل الاختلاف', f(sd / mean * 100) + '٪']].map(([k, v]) => '<div><small>' + k + '</small><b>' + v + '</b></div>').join('');
        drawBars(cv, data.map((v, i) => [ar(i + 1), v]), true); };
      calc();
      let fin = el('div'); w.appendChild(fin);
      btn.onclick = () => { if (!added) { data.push(150); added = true; btn.textContent = '➖ احذف المتجر الضخم'; } else { data.pop(); added = false; btn.textContent = '➕ أضف متجرًا ضخمًا (١٥٠)'; } sfx('click'); calc();
        if (added && done && !fin.dataset.q) { fin.dataset.q = 1; renderQ(fin, { q: 'بعد إضافة المتجر الضخم، أي المقاييس بقي تقريبًا كما هو؟', options: ['الوسيط', 'الوسط الحسابي', 'المدى'], answer: 0, explain: 'الوسيط لا يتأثر بالقيم الشاذة، والوسط والمدى يتأثران بها.', page: 90, why: [null, 'قفز من نحو ١٨ إلى أكثر من ٣٤.', 'قفز من ١٣ إلى ١٣٨.'] }, ok => { if (ok) done(); else { delete fin.dataset.q; } }); } };
    },
    'w-corr'(w) {
      w.appendChild(el('h4', '', '📈 معامل الارتباط من −١ إلى +١'));
      const r = el('input'); r.type = 'range'; r.min = -100; r.max = 100; r.value = -70; r.setAttribute('aria-label', 'معامل الارتباط');
      const cv = el('canvas', 'chart'); cv.width = 320; cv.height = 220; const out = el('div', 'fb ok'); w.appendChild(r); w.appendChild(cv); w.appendChild(out);
      const pts = Array.from({ length: 60 }, () => [Math.random() * 2 - 1, (Math.random() + Math.random() + Math.random() - 1.5)]);
      const upd = () => { const v = r.value / 100; const x = cv.getContext('2d'); x.clearRect(0, 0, 320, 220); x.strokeStyle = '#cbd5e1'; x.strokeRect(10, 10, 300, 200);
        pts.forEach(([a, e]) => { const y = v * a + Math.sqrt(Math.max(0, 1 - v * v)) * e * 0.6; x.fillStyle = v < 0 ? '#e11d48' : '#0d9488'; x.beginPath(); x.arc(160 + a * 140, 110 - y * 85, 3.5, 0, 7); x.fill(); });
        const s = Math.abs(v); out.innerHTML = 'r = <b dir="ltr">' + v.toFixed(2) + '</b> → علاقة ' + (v === 0 ? 'منعدمة' : v < 0 ? 'عكسية' : 'طردية') + ' ' + (s > 0.7 ? 'قوية' : s > 0.3 ? 'متوسطة' : 'ضعيفة') + '. <br>ومهما بلغت القيمة: <b>الارتباط لا يعني السببية</b>، فقد يوجد متغير ثالث (ص ٩١).'; };
      r.oninput = upd; upd();
    },
    'w-quote'(w) {
      w.appendChild(el('h4', '', '✂️ فاحص الاقتباس النصي (حدّ ٤٠ كلمة، ص ٩٤)'));
      const ta = el('textarea'); ta.rows = 4; ta.value = 'البحث العلمي عملية منظمة لجمع البيانات والمعلومات وتحليلها للوصول إلى إجابات أو حلول للأسئلة أو المشكلات التي تواجه الأفراد والمجتمعات'; ta.setAttribute('aria-label', 'النص المقتبس');
      const out = el('div', 'fb ok'); w.appendChild(ta); w.appendChild(out);
      const upd = () => { const n = ta.value.trim().split(/\s+/).filter(Boolean).length; out.innerHTML = 'عدد الكلمات: <b>' + ar(n) + '</b> ← ' + (n <= 40 ? 'اقتباس قصير: ضعه <b>بين علامات تنصيص</b>.' : 'اقتباس كبير: <b>بلا تنصيص</b>، بخط أصغر وتضييق المسافة بين السطور ومسافة بيضاء على الجانبين.') + ' والمحذوف: (...)'; };
      ta.oninput = upd; upd();
    }
  };
  function drawBars(cv, rows, small) {
    const x = cv.getContext('2d'); const W = cv.width, H = cv.height; x.clearRect(0, 0, W, H); const max = Math.max(...rows.map(r => r[1])) * 1.15;
    const bw = (W - 40) / rows.length; x.font = (small ? 11 : 13) + 'px sans-serif'; x.textAlign = 'center';
    rows.forEach(([l, v], i) => { const h = (H - 40) * v / max; const X = W - 20 - (i + 1) * bw + bw * 0.15; x.fillStyle = i % 2 && !small ? '#f59e0b' : '#0d9488'; x.fillRect(X, H - 22 - h, bw * 0.7, h); x.fillStyle = '#334155'; x.fillText(l, X + bw * 0.35, H - 6); x.fillText(ar((Math.round(v * 10) / 10).toString()).replace('.', '٫'), X + bw * 0.35, H - 26 - h); });
  }

  /* ───────── المعلم داخل القاعة ───────── */
  function teacherMenu(c) {
    const s = cs(c.id); const t = C.chars[c.teacher];
    openPanel('🗣️ ' + t.name, body => {
      const n = c.lessons.filter(l => s.les[l.id]).length;
      body.appendChild(el('p', 'sub', n < c.lessons.length ? 'قرأت ' + ar(n) + ' من ' + ar(c.lessons.length) + ' دروس. يمكنك التحدي والاختبار الآن إن كنت واثقًا، والأفضل أن تقرأ أولًا.' : 'أحسنت القراءة! جرّب التحدي العملي ثم الاختبار.'));
      const g = el('div', 'menu');
      const add = (ic, t2, sub, fn, dis) => { const b = el('button', 'menubtn', '<span class="ic">' + ic + '</span><span><b>' + t2 + '</b><small>' + sub + '</small></span>'); b.disabled = !!dis; b.onclick = fn; g.appendChild(b); };
      add('📚', 'دروس السبورة', ar(n) + '/' + ar(c.lessons.length), () => openLessonList(c, () => teacherMenu(c)));
      add('🎯', 'التحدي العملي: ' + c.mission.title, s.mission ? 'أنجزته ✔' : '+٤٠ خبرة', () => openMission(c, () => teacherMenu(c)));
      add('📝', 'اختبار الفصل', s.passed ? 'أفضل نتيجة ' + ar(s.best) + '٪ ✔' : (s.best ? 'أفضل نتيجة ' + ar(s.best) + '٪' : 'النجاح ٨٠٪'), () => openQuiz(c, () => teacherMenu(c)), !isOpen(c));
      add('💬', 'أعد سماع القصة', 'مشهد بداية الفصل', () => { closePanel(); runDialog(c.intro); });
      body.appendChild(g);
    });
  }

  /* ───────── خريطة المنهج ───────── */
  function openMap() {
    openPanel('🗺️ خريطة المنهج', body => {
      body.appendChild(el('p', 'sub', 'كل الدروس متاحة للقراءة دائمًا؛ والاختبارات تُفتح بالتتابع. «انتقل» يأخذك إلى المحطة مباشرة.'));
      CH.forEach((c, i) => {
        const s = cs(c.id); const open = isOpen(c); const n = c.lessons.filter(l => s.les[l.id]).length;
        const card = el('div', 'mapcard' + (s.passed ? ' passed' : '') + (open ? '' : ' locked') + (i === current() ? ' cur' : ''));
        card.innerHTML = '<div class="mh"><span class="num">' + ar(c.num) + '</span><div><b>' + c.title + '</b><small>' + c.subtitle + ' · ' + pg(c.pages[0]) + '–' + ar(c.pages[1]) + '</small></div><span class="st">' + (s.passed ? '✔ ' + ar(s.best) + '٪' : open ? '' : '🔒') + '</span></div><div class="mbar"><i style="width:' + (n / c.lessons.length * 100) + '%"></i></div>';
        const acts = el('div', 'macts');
        const b1 = el('button', 'mini', '📚 الدروس ' + ar(n) + '/' + ar(c.lessons.length)); b1.onclick = () => openLessonList(c, openMap); acts.appendChild(b1);
        const b2 = el('button', 'mini', '🎯 التحدي' + (s.mission ? ' ✔' : '')); b2.onclick = () => openMission(c, openMap); acts.appendChild(b2);
        const b3 = el('button', 'mini', '📝 الاختبار'); b3.disabled = !open; b3.onclick = () => openQuiz(c, openMap); acts.appendChild(b3);
        if (API.teleport) { const b4 = el('button', 'mini', '🚶 انتقل'); b4.onclick = () => { closePanel(); API.teleport(c.place); }; acts.appendChild(b4); }
        card.appendChild(acts); body.appendChild(card);
      });
      body.appendChild(el('h4', '', 'الخلاصة الكبرى'));
      const ul = el('ul', 'summary'); C.summary.forEach(t => ul.appendChild(el('li', '', t))); body.appendChild(ul);
    }, { wide: true });
  }

  /* ───────── المراجعة الذكية (لايتنر ٣ صناديق) ───────── */
  function addBox(key) { st.box[key] = { b: 1, last: '' }; save(); }
  function qFromKey(key) {
    const p = key.split(':');
    if (p[0] === 'q') { const L = lessonById(p[1]); return L && { q: Object.assign({ page: L.l.page }, L.l.quick), L }; }
    const c = CH.find(x => x.id === p[1]); const q = c && c.quiz[+p[2]]; return q && { q, L: lessonById(q.lesson) };
  }
  function dueReview() { const t = today(); return Object.keys(st.box).filter(k => st.box[k].b === 1 || st.box[k].last !== t); }
  function openReview() {
    const keys = shuffle(dueReview()); let i = 0;
    openPanel('🔁 مراجعة الأخطاء', body => {
      const step = () => {
        body.innerHTML = '';
        if (!keys.length) { body.appendChild(el('p', 'sub', 'لا أخطاء تنتظر المراجعة الآن. كل سؤال تخطئ فيه يدخل هنا حتى تجيبه صحيحًا مرتين في يومين مختلفين.')); return; }
        if (i >= keys.length) { body.appendChild(el('div', 'result ok', 'انتهت جلسة اليوم!')); updateHUD(); return; }
        const k = keys[i], item = qFromKey(k); if (!item) { delete st.box[k]; i++; return step(); }
        body.appendChild(el('p', 'sub', 'السؤال ' + ar(i + 1) + ' من ' + ar(keys.length) + ' · صندوق ' + ar(st.box[k].b) + '/٣'));
        renderQ(body, item.q, ok => {
          const bx = st.box[k]; const t = today();
          if (ok) { if (bx.last !== t) { bx.b++; bx.last = t; } if (bx.b >= 3) { delete st.box[k]; toast('أتقنتَ هذا السؤال ✔'); } addXP(5); }
          else { bx.b = 1; bx.last = ''; }
          save(); const n = el('button', 'btn', 'التالي ←'); n.onclick = () => { i++; step(); }; body.appendChild(el('div', 'nav')).appendChild(n);
        }, { lesson: item.L, backTo: openReview });
      }; step();
    });
  }

  /* ───────── التقرير والشهادة ───────── */
  function stats() {
    let tot = 0, cnt = 0; const rows = CH.map(c => { const s = cs(c.id); if (s.passed) { tot += s.best; cnt++; } return [c, s]; });
    const weak = []; CH.forEach(c => { const s = cs(c.id); Object.keys(s.wrong).forEach(id => { const L = lessonById(id); if (L) weak.push([s.wrong[id], L.l.title, L.l.page]); }); });
    weak.sort((a, b) => b[0] - a[0]);
    return { rows, avg: cnt ? Math.round(tot / cnt) : 0, weak: weak.slice(0, 3), mins: Math.round(CH.reduce((a, c) => a + cs(c.id).time, 0) / 60) };
  }
  function code(name, score, date) { let h = 2166136261; for (const ch of name + '|' + score + '|' + date + '|rihla') { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36).toUpperCase().slice(0, 6).padStart(6, '0'); }
  function reportText() {
    const S = stats(); return 'تقرير «رحلة سالم» — مناهج البحث الاقتصادي\nالطالب: ' + (st.name || '—') + '\nالفصول المجتازة: ' + S.rows.filter(r => r[1].passed).length + '/' + CH.length + ' · متوسط الاختبارات: ' + S.avg + '٪ · الوقت: ' + S.mins + ' دقيقة\n' +
      S.rows.map(([c, s]) => '• ف' + c.num + ' ' + c.title + ': ' + (s.passed ? s.best + '٪' : (s.best ? s.best + '٪ (لم يجتز)' : '—')) + ' · ' + Math.round(s.time / 60) + 'د').join('\n') +
      (S.weak.length ? '\nأضعف الدروس: ' + S.weak.map(w => w[1] + ' (ص' + w[2] + ')').join('، ') : '');
  }
  function openReport() {
    const S = stats();
    openPanel('📋 تقرير الطالب', body => {
      body.appendChild(el('p', 'sub', 'الاسم: <b>' + (st.name || '—') + '</b> · الوقت الكلي: ' + ar(S.mins) + ' دقيقة · متوسط الاختبارات: ' + ar(S.avg) + '٪'));
      const t = el('div', 'tblw'); t.innerHTML = '<table><thead><tr><th>الفصل</th><th>الدروس</th><th>التحدي</th><th>أفضل اختبار</th><th>الوقت</th></tr></thead><tbody>' + S.rows.map(([c, s]) => '<tr><td>' + ar(c.num) + '. ' + c.title + '</td><td>' + ar(c.lessons.filter(l => s.les[l.id]).length) + '/' + ar(c.lessons.length) + '</td><td>' + (s.mission ? '✔' : '—') + '</td><td>' + (s.best ? ar(s.best) + '٪' + (s.passed ? ' ✔' : '') : '—') + '</td><td>' + ar(Math.round(s.time / 60)) + 'د</td></tr>').join('') + '</tbody></table>';
      body.appendChild(t);
      body.appendChild(el('h4', '', 'أضعف ثلاثة دروس (بحسب الأخطاء)'));
      body.appendChild(S.weak.length ? (() => { const u = el('ol'); S.weak.forEach(w => u.appendChild(el('li', '', w[1] + ' — ' + pg(w[2]) + ' (' + ar(w[0]) + ' أخطاء)'))); return u; })() : el('p', '', 'لا أخطاء مسجلة بعد.'));
      const n = el('div', 'nav'); const cp = el('button', 'btn', '📋 انسخ التقرير نصًا'); cp.onclick = () => copy(reportText()); n.appendChild(cp);
      const pr = el('button', 'btn ghost', '🖨️ اطبع'); pr.onclick = () => window.print(); n.appendChild(pr); body.appendChild(n);
    }, { wide: true });
  }
  function copy(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('نُسخ التقرير ✔')).catch(() => { const ta = el('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('نُسخ التقرير ✔'); } catch (e) {} ta.remove(); }); }
  function openCert() {
    const S = stats(); const date = st.certDate || today(); const cd = code(st.name || 'باحث', S.avg, date); const all = current() < 0;
    openPanel('🎓 شهادة إتمام', body => {
      const c = el('div', 'cert');
      c.innerHTML = '<div class="seal">🎓</div><h2>شهادة إتمام رحلة البحث العلمي</h2><p>يُشهد بأن</p><div class="nm">' + (st.name || 'الباحث') + '</div><p>' + (all ? 'أتمّ' : 'يسير في') + ' «رحلة سالم» في مقرر <b>مناهج البحث الاقتصادي</b><br>(مذكرة د. عبد السلام أحمد سومر — ٩٩ صفحة) عبر أحد عشر فصلًا</p><div class="row"><span>متوسط الاختبارات<b>' + ar(S.avg) + '٪</b></span><span>الرتبة<b>' + C.ranks[rankOf(st.xp)] + '</b></span><span>التاريخ<b>' + ar(date) + '</b></span></div><div class="code">رمز التحقق: <b dir="ltr">' + cd + '</b></div><small>لعبة تعليمية أُعدّت بالذكاء الاصطناعي، والمرجع المعتمد هو المذكرة.</small>';
      body.appendChild(c);
      const n = el('div', 'nav'); const pr = el('button', 'btn', '🖨️ اطبع الشهادة'); pr.onclick = () => window.print(); n.appendChild(pr);
      const rp = el('button', 'btn ghost', '📋 التقرير'); rp.onclick = openReport; n.appendChild(rp); body.appendChild(n);
    }, { wide: true });
  }

  /* ───────── وضع المعلم ───────── */
  function openTeacher() {
    if (!st.teacher) {
      const p = prompt('رمز وضع المعلم:'); if (p !== '0000') { toast('رمز غير صحيح'); return; }
      st.teacher = true; save(); toast('وضع المعلم مفعّل: كل الفصول مفتوحة', 'gold');
    }
    openPanel('👩‍🏫 وضع المعلم', body => {
      body.appendChild(el('p', 'sub', 'كل الفصول مفتوحة. مفتاح الإجابات أدناه، والتحقق من رمز الشهادة. (الرمز الافتراضي ٠٠٠٠)'));
      const v = el('div', 'grid2'); v.innerHTML = '<label>اسم الطالب<input id="vN"></label><label>متوسط الاختبارات (رقم)<input id="vS" type="number"></label><label>التاريخ (YYYY-MM-DD)<input id="vD" dir="ltr"></label><label>الرمز<input id="vC" dir="ltr"></label>';
      const vb = el('button', 'btn', 'تحقّق من الشهادة'); const vo = el('div', 'fb'); vb.onclick = () => { const ok = code($('#vN', v).value.trim(), +$('#vS', v).value, $('#vD', v).value.trim()) === $('#vC', v).value.trim().toUpperCase(); vo.className = 'fb ' + (ok ? 'ok' : 'no'); vo.textContent = ok ? 'الرمز صحيح ✔' : 'الرمز لا يطابق ✘'; };
      body.appendChild(v); body.appendChild(el('div', 'nav')).appendChild(vb); body.appendChild(vo);
      body.appendChild(el('h4', '', 'مفتاح الإجابات'));
      CH.forEach(c => { const d = el('details'); d.appendChild(el('summary', '', 'الفصل ' + ar(c.num) + ': ' + c.title)); const ol = el('ol');
        c.lessons.forEach(l => ol.appendChild(el('li', '', '<small>[سريع · ' + l.title + ']</small> ' + l.quick.q + ' ← <b>' + l.quick.options[l.quick.answer] + '</b>')));
        c.quiz.forEach(q => ol.appendChild(el('li', '', q.q + ' ← <b>' + q.options[q.answer] + '</b> <small>' + pg(q.page) + '</small>'))); d.appendChild(ol); body.appendChild(d); });
      const off = el('button', 'btn ghost', 'إيقاف وضع المعلم'); off.onclick = () => { st.teacher = false; save(); closePanel(); toast('أُوقف وضع المعلم'); }; body.appendChild(el('div', 'nav')).appendChild(off);
    }, { wide: true });
    updateHUD();
  }

  /* ───────── التفاعل من العالم ───────── */
  const API = {};
  function interact(kind, placeKey) {
    const c = CH.find(x => x.place === placeKey); if (!c) return;
    const s = cs(c.id);
    if (kind === 'station') {
      if (!isOpen(c)) { toast('🔒 ' + c.placeName + ': اجتز الفصل ' + ar(c.num - 1) + ' أولًا. (الدروس متاحة من خريطة المنهج)'); return; }
      runDialog(c.intro, () => { if (!s.intro) { s.intro = true; save(); addXP(10, 'بداية فصل'); } updateHUD(); });
    } else if (kind === 'door') {
      if (!isOpen(c)) { toast('🔒 القاعة مقفلة حتى تجتاز الفصل السابق'); return; }
      const enter = () => { inside = c.id; sfx('door'); API.enterHall && API.enterHall(c); updateHUD(); toast('دخلت ' + c.hall, '', 2200); };
      if (!s.intro) runDialog(c.intro, () => { s.intro = true; save(); enter(); }); else enter();
    } else if (kind === 'board') openLessonList(c);
    else if (kind === 'teacher') teacherMenu(c);
    else if (kind === 'desk') openMission(c);
    else if (kind === 'exit') { inside = null; sfx('door'); API.exitHall && API.exitHall(c); updateHUD(); }
  }
  function tick(dt) { const i = inside ? chIndex(inside) : current(); if (i >= 0 && !busy()) { cs(CH[i].id).time += dt; if (Math.random() < 0.01) save(); } }

  /* ───────── البدء والإعدادات ───────── */
  function applyFS() { document.documentElement.style.setProperty('--fs', st.fs); }
  function init() {
    applyFS();
    $('#nameIn').value = st.name || '';
    const hasSave = Object.keys(st.ch).length > 0; $('#btnStart').textContent = hasSave ? 'تابع الرحلة ←' : 'ابدأ الرحلة ←';
    $('#btnStart').onclick = () => {
      st.name = $('#nameIn').value.trim(); save(); $('#start').hidden = true;
      try { window.Sfx.init(); window.Sfx.setMuted(st.muted); window.Sfx.setMusic(st.music); } catch (e) {}
      updateHUD(); API.onStart && API.onStart();
      if (!hasSave) runDialog([{ w: 'n', t: 'مرحبًا بك في الحرم الجامعي! ستعيش رحلة «سالم» من فكرة متسرعة إلى رسالة علمية، وتمرّ على المذكرة كاملة في أحد عشر فصلًا.' }, { w: 'n', t: 'اتبع السهم الذهبي والعمود المضيء. تحرّك بالأسهم أو WASD (وعلى الجوال بالعصا)، واسحب الشاشة لتدوير الكاميرا، واضغط E أو زر ✋ للتفاعل. وخريطة المنهج 🗺️ تفتح لك أي درس في أي وقت.' }]);
    };
    $('#panelClose').onclick = closePanel;
    $('#btnMap').onclick = openMap; $('#btnReview').onclick = openReview; $('#btnReport').onclick = openReport; $('#btnCert').onclick = openCert;
    const mu = $('#btnMute'); const setMu = () => { mu.textContent = st.muted ? '🔇' : '🔊'; mu.setAttribute('aria-pressed', st.muted); };
    mu.onclick = () => { st.muted = !st.muted; save(); setMu(); try { window.Sfx.init(); window.Sfx.setMuted(st.muted); } catch (e) {} }; setMu();
    const mz = $('#btnMusic'); const setMz = () => { mz.classList.toggle('off', !st.music); mz.setAttribute('aria-pressed', st.music); };
    mz.onclick = () => { st.music = !st.music; save(); setMz(); try { window.Sfx.setMusic(st.music); } catch (e) {} }; setMz();
    $('#btnFsUp').onclick = () => { st.fs = Math.min(1.4, +(st.fs + 0.1).toFixed(1)); applyFS(); save(); };
    $('#btnFsDn').onclick = () => { st.fs = Math.max(0.85, +(st.fs - 0.1).toFixed(1)); applyFS(); save(); };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (!$('#panel').hidden) closePanel(); }
      if ((e.key === 'Enter' || e.key === ' ') && !$('#dialog').hidden && document.activeElement === document.body) { const n = $('#dlgNext'); if (!n.hidden) { e.preventDefault(); n.click(); } }
      if (busy()) return;
      if (e.key === 'm' || e.key === 'M') openMap();
    });
    if (location.hash === '#teacher') setTimeout(openTeacher, 300);
    window.addEventListener('hashchange', () => { if (location.hash === '#teacher') openTeacher(); });
    if (memOnly) toast('الحفظ غير متاح في هذا المتصفح؛ سيُحفظ تقدمك مؤقتًا فقط.', '', 4000);
    updateHUD();
  }

  window.UI = { init, interact, objective, isBusy: busy, tick, api: API, updateHUD, openMap, toast, runDialog, state: () => st, chapters: CH, isOpen, ar, current };
  document.addEventListener('DOMContentLoaded', init);
})();
