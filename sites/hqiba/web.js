/* حقيبة المراجعة · تحسينات النسخة المتجاوبة (بلا مكتبات، تعمل من file:// أيضًا) */
(function () {
  'use strict';
  var KEY = 'mnahj-hqiba-v1';
  var root = document.documentElement;
  var doc = document.querySelector('main.doc');
  if (!doc) return;

  /* ---------- الحالة المحفوظة ---------- */
  var S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  if (typeof S !== 'object' || S === null) S = {};
  S.ck = S.ck || {}; S.r = S.r || {};
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* تخزين غير متاح */ }
  }
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function txt(e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function activate(node, fn) {
    node.addEventListener('click', fn);
    node.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn(ev); }
    });
  }

  /* ---------- الوضع الليلي ---------- */
  if (S.theme === 'dark' || S.theme === 'light') root.setAttribute('data-theme', S.theme);
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function isDark() { return S.theme ? S.theme === 'dark' : !!(mq && mq.matches); }
  root.classList.add('js');

  /* ---------- الأقسام ---------- */
  function shortT(s) { return s.split(' · ')[0].trim(); }
  var secs = [];
  function addSec(id, title, num, grp) {
    var s = document.getElementById(id);
    if (s) secs.push({ id: id, el: s, t: title, n: num || '', g: grp });
  }
  addSec('steps', 'الخطة', '', 'a');
  addSec('sched', 'الجدول', '', 'a');
  addSec('bigs', 'الأفكار الكبرى', '', 'a');
  addSec('map', 'الخريطة الذهنية', '', 'a');
  for (var u = 1; u <= 10; u++) {
    var us = document.getElementById('u' + u);
    if (us) addSec('u' + u, txt($('.ch-h h1', us)) || ('الوحدة ' + u), txt($('.ch-h .no', us)) || String(u), 'u');
  }
  addSec('method', shortT(txt($('h1', document.getElementById('method') || doc))) || 'المنهجية', '', 'z');
  addSec('hawlia', shortT(txt($('h1', document.getElementById('hawlia') || doc))) || 'الحولية', '', 'z');

  /* ---------- الشريط العلوي ---------- */
  var ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  var ICON_MOON = '<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  var ICON_SUN = '<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var examHref = location.protocol === 'file:' ? '../exam/index.html' : '../exam/';
  var tb = el('header', { 'class': 'tb', role: 'banner' },
    '<button class="tb-btn tb-menu" type="button" aria-controls="toc" aria-expanded="false" aria-label="الفهرس">' + ICON_MENU + '</button>' +
    '<a class="tb-title" href="#steps"><b>حقيبة مناهج البحث</b><small class="tb-cur">الخطة</small></a>' +
    '<nav class="tb-links" aria-label="روابط"><a href="a4.html" title="نسخة A4 للطباعة"><span class="lg">نسخة </span>A4<span class="lg"> للطباعة</span></a>' +
    '<a class="exam" href="' + examHref + '">الاختبار</a></nav>' +
    '<button class="tb-btn tb-theme" type="button" aria-label="الوضع الليلي">' + ICON_MOON + ICON_SUN + '</button>' +
    '<div class="tb-prog" aria-hidden="true"><i></i></div>');
  document.body.insertBefore(tb, document.body.firstChild);
  var themeBtn = $('.tb-theme', tb), menuBtn = $('.tb-menu', tb), progBar = $('.tb-prog i', tb), curLbl = $('.tb-cur', tb);
  function syncTheme() {
    var d = isDark();
    themeBtn.setAttribute('aria-pressed', d ? 'true' : 'false');
    themeBtn.setAttribute('aria-label', d ? 'الوضع النهاري' : 'الوضع الليلي');
    themeBtn.title = d ? 'الوضع النهاري' : 'الوضع الليلي';
  }
  themeBtn.addEventListener('click', function () {
    S.theme = isDark() ? 'light' : 'dark';
    root.setAttribute('data-theme', S.theme);
    syncTheme(); save();
  });
  if (mq) {
    var onMq = function () { if (!S.theme) syncTheme(); };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  }
  syncTheme();

  /* ---------- الفهرس ---------- */
  var toc = el('nav', { 'class': 'toc', id: 'toc', 'aria-label': 'الفهرس' });
  var groups = { a: 'ابدأ هنا', u: 'الوحدات العشر', z: 'للاختبار' };
  var tocLinks = {}, curGrp = null, ol = null, html = '';
  toc.appendChild(el('div', { 'class': 'tsum' }, 'جولات الوحدات: <b class="tsum-n">0</b> من 30<div class="bar"><i></i></div>'));
  secs.forEach(function (s) {
    if (s.g !== curGrp) {
      curGrp = s.g;
      toc.appendChild(el('h2', null, groups[s.g]));
      ol = el('ol'); toc.appendChild(ol);
    }
    var li = el('li');
    var a = el('a', { href: '#' + s.id });
    a.innerHTML = (s.n ? '<span class="tn">' + s.n + '</span>' : '') + '<span class="tt"></span>' +
      (s.g === 'u' ? '<span class="td" aria-hidden="true"><i></i><i></i><i></i></span>' : '');
    $('.tt', a).textContent = s.t;
    li.appendChild(a); ol.appendChild(li);
    tocLinks[s.id] = a;
  });
  var scrim = el('div', { 'class': 'scrim', 'aria-hidden': 'true' });
  document.body.insertBefore(scrim, doc);
  document.body.insertBefore(toc, scrim);

  var desk = window.matchMedia('(min-width: 1024px)');
  function setToc(open) {
    document.body.classList.toggle('toc-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var on = $('a.on', toc) || $('a', toc);
      if (on) { on.scrollIntoView({ block: 'center' }); on.focus({ preventScroll: true }); }
    }
  }
  menuBtn.addEventListener('click', function () { setToc(!document.body.classList.contains('toc-open')); });
  scrim.addEventListener('click', function () { setToc(false); });
  toc.addEventListener('click', function (ev) {
    if (ev.target.closest('a') && !desk.matches) setToc(false);
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && document.body.classList.contains('toc-open')) { setToc(false); menuBtn.focus(); }
  });

  /* القسم الحالي */
  var visible = {}, current = null;
  function pickCurrent() {
    var line = window.innerHeight * 0.3, best = null;
    for (var i = 0; i < secs.length; i++) {
      var s = secs[i];
      if (!visible[s.id]) continue;
      if (!best) best = s;
      if (s.el.getBoundingClientRect().top <= line) best = s;
    }
    if (best && best !== current) {
      if (current) tocLinks[current.id].classList.remove('on'), tocLinks[current.id].removeAttribute('aria-current');
      current = best;
      tocLinks[best.id].classList.add('on');
      tocLinks[best.id].setAttribute('aria-current', 'true');
      curLbl.textContent = (best.n ? 'الوحدة ' + best.n + ' · ' : '') + best.t;
      if (desk.matches) {
        var a = tocLinks[best.id], tr = toc.getBoundingClientRect(), ar = a.getBoundingClientRect();
        if (ar.top < tr.top + 40 || ar.bottom > tr.bottom - 20) toc.scrollTop += ar.top - tr.top - tr.height / 3;
      }
    }
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      pickCurrent();
    }, { rootMargin: '-60px 0px -45% 0px' });
    secs.forEach(function (s) { io.observe(s.el); });
  }

  /* شريط تقدّم القراءة */
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var max = root.scrollHeight - window.innerHeight;
      progBar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')';
      pickCurrent();
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  /* ---------- مربعات ☐ ---------- */
  var stCks = $$('#steps span.ck'), scCks = $$('#sched td.ck');
  var psum = el('div', { 'class': 'psum', 'aria-live': 'polite' }, '<span class="psum-t"></span><div class="bar"><i></i></div>');
  var firstH = $('#steps .steps-h');
  if (firstH) firstH.parentNode.insertBefore(psum, firstH.nextSibling);
  function updSum() {
    var a = stCks.filter(function (c) { return c.classList.contains('on'); }).length;
    var b = scCks.filter(function (c) { return c.classList.contains('on'); }).length;
    $('.psum-t', psum).innerHTML = 'المحطات <b>' + a + '/' + stCks.length + '</b> · خطوات الجدول <b>' + b + '/' + scCks.length + '</b>';
    var tot = stCks.length + scCks.length;
    $('.bar i', psum).style.width = (tot ? (a + b) / tot * 100 : 0) + '%';
  }
  function setupCk(c, key, label, host) {
    c.setAttribute('role', 'checkbox');
    c.setAttribute('tabindex', '0');
    c.setAttribute('aria-label', label);
    function paint() {
      var on = !!S.ck[key];
      c.classList.toggle('on', on);
      c.setAttribute('aria-checked', on ? 'true' : 'false');
      if (host) host.classList.toggle('done', on);
    }
    activate(c, function () { S.ck[key] = !S.ck[key]; if (!S.ck[key]) delete S.ck[key]; paint(); updSum(); save(); });
    paint();
  }
  stCks.forEach(function (c, i) {
    var li = c.closest('li');
    setupCk(c, 'st' + i, 'أنجزت المحطة: ' + txt($('.st-t', li)), li);
  });
  var lastDay = null;
  scCks.forEach(function (c, i) {
    var tr = c.closest('tr'), tds = tr.children;
    setupCk(c, 'sc' + i, 'أنجزت: ' + txt(tds[tds.length - 2]), tr);
    var r = txt($('td.r', tr));
    tr.classList.add(r === '①' ? 'r1' : r === '②' ? 'r2' : r === '③' ? 'r3' : 'rx');
    var day = txt(tds[0]);
    if (lastDay !== null && day !== lastDay) tr.classList.add('newday');
    if (day === lastDay) tds[0].classList.add('rep');
    lastDay = day;
  });
  updSum();

  /* ---------- الجداول: غلاف تمرير أفقي ---------- */
  $$('table', doc).forEach(function (t) {
    if (t.parentNode.classList.contains('tw')) return;
    var w = el('div', { 'class': 'tw' });
    t.parentNode.insertBefore(w, t); w.appendChild(t);
    var row = t.rows[0];
    if (row && row.cells.length >= 4 && !t.classList.contains('sched')) t.classList.add('wide');
  });

  /* ---------- الأفكار الكبرى: رابط الوحدة ---------- */
  $$('#bigs .bi').forEach(function (b, i) {
    var id = 'u' + (i + 1);
    if (!document.getElementById(id)) return;
    var a = el('a', { 'class': 'go', href: '#' + id }, 'اقرأ الوحدة ←');
    var box = b.querySelector(':scope > div') || b;
    box.appendChild(a);
  });

  /* ---------- الخريطة الذهنية التفاعلية (#map) ----------
     المصدر: <script type="text/x-map" data-u="N"> بنص build/map/uN.md الخام (يضعه hqiba.py).
     ثلاثة أوضاع: تصفّح · استرجاع (كشف العناصر وعدّها، والنقرة الثانية ✗ للسبت) · ارسمها من ذاكرتك (الفروع نفسها مخفية).
     الحالة في S.mm تحت المفتاح نفسه. */
  var map = document.getElementById('map');
  if (map) (function () {
    var AR = '٠١٢٣٤٥٦٧٨٩';
    function ar(s) { return String(s).replace(/[0-9]/g, function (d) { return AR[d]; }); }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    var M = S.mm = (S.mm && typeof S.mm === 'object') ? S.mm : {};
    M.st = M.st || {}; M.cl = M.cl || {}; M.nm = M.nm || {};
    delete S.mu; // حالة الطيّ في الخريطة القديمة

    /* المحلّل: نص uN.md ← شجرة */
    var PG = /\s*\((ص[^)]*)\)\s*$/;
    function parse(md) {
      var u = { num: '', title: '', pages: '', idea: '', br: [] };
      md.split('\n').forEach(function (raw) {
        var l = raw.trim(), m, pg = '';
        if (!l) return;
        if (l.indexOf('## ') === 0) {
          l = l.slice(3); m = l.match(PG); if (m) { u.pages = m[1]; l = l.replace(PG, ''); }
          m = l.match(/^(\d+)\s*·\s*(.*)$/); u.num = m ? m[1] : ''; u.title = m ? m[2] : l;
        } else if (l[0] === '>') {
          u.idea = l.replace(/^>\s*/, '').replace(/^الفكرة:\s*/, '');
        } else if (l[0] === '≠' || l.indexOf('- ') === 0) {
          var ne = l[0] === '≠'; l = l.replace(/^(≠|-)\s*/, '');
          m = l.match(PG); if (m) { pg = m[1]; l = l.replace(PG, ''); }
          var i = l.indexOf(':'), head = i < 0 ? l : l.slice(0, i).trim(), body = i < 0 ? '' : l.slice(i + 1).trim(), n = 0;
          m = head.match(/^(.*?)\s*\((\d+)\)$/); if (m) { head = m[1]; n = +m[2]; }
          u.br.push({ k: ne ? 'ne' : (/^تعريف/.test(head) ? 'def' : 'list'), name: ne ? head.split(/\s*\/\s*/).join(' ≠ ') : head, n: n, pg: pg,
            items: ne ? [body] : splitItems(body) });
        }
      });
      return u;
    }
    // العناصر مفصولة بـ « · » خارج الأقواس فقط
    function splitItems(s) {
      var out = [], buf = '', depth = 0;
      for (var i = 0; i < s.length; i++) {
        var ch = s[i]; depth += (ch === '(') - (ch === ')');
        if (ch === '·' && depth <= 0) { out.push(buf); buf = ''; } else buf += ch;
      }
      out.push(buf);
      return out.map(function (x) { return x.trim(); }).filter(Boolean);
    }
    var UNITS = $$('script[type="text/x-map"]', map).map(function (s) { var u = parse(s.textContent); u.id = s.getAttribute('data-u'); return u; });
    if (!UNITS.length) return;

    var CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    var bar = el('div', { 'class': 'mm-bar' },
      '<div class="mm-units" role="group" aria-label="الوحدة">' + UNITS.map(function (u) {
        return '<button type="button" data-u="' + u.id + '" aria-label="الوحدة ' + ar(u.num) + ': ' + esc(u.title) + '" title="' + esc(u.title) + '">' + ar(u.num) + '</button>';
      }).join('') + '</div>' +
      '<div class="mm-row"><div class="mm-seg" role="group" aria-label="الوضع">' +
      '<button type="button" data-m="view">تصفّح</button><button type="button" data-m="recall">استرجاع</button>' +
      '<button type="button" data-m="hard">ارسمها من ذاكرتك</button></div>' +
      '<span class="mm-acts"><button type="button" class="mm-pill" data-act="open">فتح الكل</button>' +
      '<button type="button" class="mm-pill" data-act="close">طيّ الكل</button>' +
      '<button type="button" class="mm-pill" data-act="reset" hidden>إعادة</button></span></div>');
    var score = el('div', { 'class': 'mm-score', 'aria-live': 'polite', hidden: '' },
      '<span class="mm-su"></span><span><b class="ok"></b> / <span class="all"></span></span>' +
      '<span class="meter" aria-hidden="true"><i class="k"></i><i class="x"></i></span><span class="no"></span>');
    var hint = el('p', { 'class': 'mm-hint' });
    var mm = el('div', { 'class': 'mm' });
    var lead = $('.mm-lead', map) || $('h2', map);
    map.insertBefore(bar, lead.nextSibling);
    map.insertBefore(score, bar.nextSibling);
    map.insertBefore(hint, score.nextSibling);
    map.insertBefore(mm, hint.nextSibling);
    var unitsEl = $('.mm-units', bar), modesEl = $('.mm-seg', bar), resetBtn = $('[data-act=reset]', bar);
    var cur, mode = (M.mode === 'recall' || M.mode === 'hard') ? M.mode : 'view';

    function render(u) {
      cur = u; M.u = u.id;
      var st = M.st[u.id] = M.st[u.id] || {}, total = 0, idx = 0;
      var brs = u.br.map(function (b, bi) {
        var bid = u.id + '-' + bi, closed = !!M.cl[bid];
        if (b.k !== 'ne') idx++;
        var chips = b.items.map(function (t, ii) {
          var id = bid + '-' + ii, s = st[id]; total++;
          return '<button type="button" class="chip' + (s ? ' on ' + (s === 2 ? 'x' : 'k') : '') + '" data-id="' + id + '">' +
            '<span class="t">' + esc(t) + '</span><span class="q">؟ ' + ar(ii + 1) + '</span></button>';
        }).join('');
        var dots = b.items.map(function (t, ii) { var s = st[bid + '-' + ii]; return '<i class="' + (s === 1 ? 'k' : s === 2 ? 'x' : '') + '"></i>'; }).join('');
        return '<section class="br ' + b.k + (closed ? ' closed' : '') + (M.nm[bid] ? ' named' : '') + '" data-b="' + bid + '">' +
          '<button type="button" class="br-h" aria-expanded="' + !closed + '" aria-controls="mmb-' + bid + '">' +
          '<span class="nm' + (M.nm[bid] ? ' on' : '') + '" data-i="' + ar(idx) + '"><span class="t">' + (b.k === 'ne' ? 'لا تخلط: ' : '') + esc(b.name) + '</span></span>' +
          (b.n ? '<span class="n" title="عدد العناصر">' + ar(b.n) + '</span>' : '') +
          (b.pg ? '<span class="pg">' + esc(ar(b.pg)) + '</span>' : '') + CHEV + '</button>' +
          '<div class="dots" aria-hidden="true">' + dots + '</div>' +
          '<div class="br-b" id="mmb-' + bid + '">' + chips + '</div></section>';
      });
      var half = Math.ceil(brs.length / 2);
      mm.innerHTML = '<svg class="wires" aria-hidden="true"></svg>' +
        '<div class="root"><div class="no">' + ar(u.num) + '</div><h3>' + esc(u.title) + '</h3><div class="pg">' + esc(ar(u.pages)) + '</div>' +
        '<p class="idea"><b>الفكرة: </b>' + esc(u.idea) + '</p><div class="stat">' + ar(u.br.length) + ' فرعًا · ' + ar(total) + ' عنصرًا · ' +
        '<a href="#u' + u.id + '">اقرأ الوحدة</a></div></div>' +
        '<div class="col a">' + brs.slice(0, half).join('') + '</div><div class="col b">' + brs.slice(half).join('') + '</div>';
      $$('button', unitsEl).forEach(function (b) {
        var on = b.getAttribute('data-u') === u.id;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on && unitsEl.scrollWidth > unitsEl.clientWidth) {
          var r = b.getBoundingClientRect(), pr = unitsEl.getBoundingClientRect();
          if (r.left < pr.left || r.right > pr.right) unitsEl.scrollLeft += r.left - pr.left - pr.width / 2 + r.width / 2;
        }
      });
      $('.mm-su', score).textContent = 'الوحدة ' + ar(u.num);
      updScore(); save(); wires();
    }

    /* الوصلات: تُحسب من مواضع البطاقات فتتبع الطيّ وتغيّر المقاس */
    function wires() {
      var svg = $('.wires', mm); if (!svg || !mm.offsetParent) return;
      var R = mm.getBoundingClientRect(), r = $('.root', mm).getBoundingClientRect();
      var wide = getComputedStyle(mm).display === 'grid', out = '';
      $$('.br', mm).forEach(function (br) {
        var h = $('.br-h', br).getBoundingClientRect(), k = br.classList[1];
        var y2 = h.top + h.height / 2 - R.top, p;
        if (wide) {
          var inA = br.parentNode.classList.contains('a'); // العمود a على اليمين في RTL
          var x1 = (inA ? r.right : r.left) - R.left, x2 = (inA ? h.left : h.right) - R.left, y1 = r.top + r.height / 2 - R.top, mx = (x1 + x2) / 2;
          p = 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2;
        } else {
          var bx = br.getBoundingClientRect().right - R.left, tx = bx + 13, y0 = r.bottom - R.top;
          p = 'M' + tx + ',' + y0 + ' L' + tx + ',' + (y2 - 10) + ' Q' + tx + ',' + y2 + ' ' + (tx - 10) + ',' + y2 + ' L' + bx + ',' + y2;
        }
        out += '<path class="w-' + k + '" d="' + p + '"/>';
      });
      svg.innerHTML = out;
    }
    var wt = 0;
    function wiresSoon() { if (!wt) wt = requestAnimationFrame(function () { wt = 0; wires(); }); }
    if (window.ResizeObserver) new ResizeObserver(wiresSoon).observe(mm);
    window.addEventListener('resize', wiresSoon, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(wires);

    function updScore() {
      var st = M.st[cur.id] || {}, all = $$('.chip', mm).length, k = 0, x = 0;
      for (var id in st) { if (st[id] === 1) k++; else if (st[id] === 2) x++; }
      $('.ok', score).textContent = ar(k); $('.all', score).textContent = ar(all);
      $('.no', score).textContent = x ? ('✗ ' + ar(x) + ' للسبت') : '';
      $('.meter .k', score).style.width = (all ? k / all * 100 : 0) + '%';
      $('.meter .x', score).style.width = (all ? x / all * 100 : 0) + '%';
    }
    function toggle(br, closed) {
      br.classList.toggle('closed', closed);
      $('.br-h', br).setAttribute('aria-expanded', closed ? 'false' : 'true');
      if (closed) M.cl[br.getAttribute('data-b')] = 1; else delete M.cl[br.getAttribute('data-b')];
    }
    var HINT = {
      view: 'انقر اسم الفرع لطيّه أو فتحه. الأزرق قوائم بعددها، والأخضر تعريفات، والبرتقالي «لا تخلط».',
      recall: 'قل العنصر قبل كشفه ثم انقر «؟» (يُحسب تذكّرته). نسيته؟ انقره مرة ثانية فيصير ✗ للسبت.',
      hard: 'يوم السبت: الفروع نفسها مخفية. تذكّر اسم كل فرع وعدد عناصره، ثم انقر «؟ فرع» لتكشفه، ثم العناصر.'
    };
    function setMode(m) {
      mode = M.mode = m;
      mm.classList.toggle('recall', m !== 'view'); mm.classList.toggle('hard', m === 'hard');
      $$('button', modesEl).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-m') === m ? 'true' : 'false'); });
      score.hidden = resetBtn.hidden = m === 'view';
      hint.textContent = HINT[m];
      if (m !== 'view') $$('.br.closed', mm).forEach(function (b) { toggle(b, false); });
      save(); wires();
    }

    mm.addEventListener('click', function (ev) {
      var chip = ev.target.closest('.chip'), h = ev.target.closest('.br-h');
      if (chip && mode !== 'view') {
        var st = M.st[cur.id], id = chip.getAttribute('data-id'), v = st[id] === 1 ? 2 : 1; // مخفي ← تذكّرته ← نسيته ← تذكّرته …
        st[id] = v; chip.classList.add('on'); chip.classList.toggle('k', v === 1); chip.classList.toggle('x', v === 2);
        var br = chip.closest('.br'), i = $$('.chip', br).indexOf(chip);
        $$('.dots i', br)[i].className = v === 1 ? 'k' : 'x';
        updScore(); save(); return;
      }
      if (h) {
        var b = h.closest('.br'), nm = $('.nm', h);
        if (mode === 'hard' && !b.classList.contains('ne') && !nm.classList.contains('on')) {
          nm.classList.add('on'); b.classList.add('named'); M.nm[b.getAttribute('data-b')] = 1; save(); wires(); return;
        }
        toggle(b, !b.classList.contains('closed')); save(); wires();
      }
    });
    bar.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-u')) {
        var u = UNITS.filter(function (x) { return x.id === b.getAttribute('data-u'); })[0];
        render(u); setMode(mode);
        if (mm.getBoundingClientRect().top < 0) bar.scrollIntoView({ block: 'start' });
      } else if (b.hasAttribute('data-m')) setMode(b.getAttribute('data-m'));
      else {
        var act = b.getAttribute('data-act');
        if (act === 'open' || act === 'close') { $$('.br', mm).forEach(function (x) { toggle(x, act === 'close'); }); save(); wires(); }
        else if (act === 'reset') {
          M.st[cur.id] = {}; cur.br.forEach(function (x, i) { delete M.nm[cur.id + '-' + i]; });
          render(cur); setMode(mode);
        }
      }
    });

    render(UNITS.filter(function (u) { return u.id === String(M.u); })[0] || UNITS[0]);
    setMode(mode);
  })();

  /* ---------- جولات الوحدات ①②③ ---------- */
  var tsumN = $('.tsum-n', toc), tsumBar = $('.tsum .bar i', toc);
  var allRounds = [];
  function updRounds() {
    var n = 0;
    secs.forEach(function (s) {
      if (s.g !== 'u') return;
      var r = S.r[s.id] || [];
      $$('.td i', tocLinks[s.id]).forEach(function (d, j) { d.classList.toggle('on', !!r[j]); if (r[j]) n++; });
    });
    tsumN.textContent = n;
    var total = allRounds.length || 30;
    tsumN.parentNode.childNodes[2].textContent = ' من ' + total;
    tsumBar.style.width = (n / total * 100) + '%';
  }
  var LBL = ['① التصوّر', '② الاستيعاب', '③ الدقة'];
  $$('.chap').forEach(function (ch) {
    var id = ch.id;
    $$('.ch-h .boxes i', ch).forEach(function (b, j) {
      allRounds.push(b);
      b.setAttribute('role', 'checkbox'); b.setAttribute('tabindex', '0');
      b.setAttribute('aria-label', 'الجولة ' + (LBL[j] || (j + 1)));
      function paint() {
        var on = !!(S.r[id] && S.r[id][j]);
        b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
      }
      activate(b, function () {
        var r = S.r[id] || (S.r[id] = [0, 0, 0]);
        r[j] = r[j] ? 0 : 1;
        if (!r[0] && !r[1] && !r[2]) delete S.r[id];
        paint(); updRounds(); save();
      });
      paint();
    });
  });
  updRounds();

  /* ---------- السابق / التالي ---------- */
  secs.forEach(function (s, i) {
    if (s.g !== 'u') return;
    var p = secs[i - 1], n = secs[i + 1];
    var nav = el('nav', { 'class': 'pn', 'aria-label': 'التنقل بين الفصول' });
    function lnk(t, cls, lab) {
      var a = el('a', { href: '#' + t.id, 'class': cls });
      a.innerHTML = '<small>' + lab + '</small><span></span>';
      $('span', a).textContent = (t.n ? t.n + ' · ' : '') + t.t;
      return a;
    }
    if (p) nav.appendChild(lnk(p, 'pv', '→ السابق'));
    if (n) nav.appendChild(lnk(n, 'nx', 'التالي ←'));
    s.el.appendChild(nav);
  });

  /* بدء */
  onScroll();
  if (location.hash) {
    var t = document.getElementById(location.hash.slice(1));
    if (t) requestAnimationFrame(function () { t.scrollIntoView(); });
  }
})();
