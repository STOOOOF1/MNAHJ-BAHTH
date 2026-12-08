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
  S.ck = S.ck || {}; S.r = S.r || {}; S.mu = S.mu || {};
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
  addSec('map', 'الخريطة الكبرى', '', 'a');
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

  /* ---------- الخريطة الكبرى ---------- */
  var map = document.getElementById('map');
  if (map) {
    var mus = $$('.mu', map);
    var CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    var tools = el('div', { 'class': 'map-tools', role: 'toolbar', 'aria-label': 'أدوات الخريطة' },
      '<button type="button" class="pill rc-btn" aria-pressed="false">وضع الاسترجاع</button>' +
      '<button type="button" class="pill op-all">فتح الكل</button>' +
      '<button type="button" class="pill cl-all">طيّ الكل</button>');
    var mh = $('h2', map);
    map.insertBefore(tools, mh ? mh.nextSibling : map.firstChild);
    var hint = el('p', { 'class': 'map-hint', 'aria-live': 'polite' });
    map.insertBefore(hint, tools.nextSibling);

    function setMu(mu, i, closed) {
      mu.classList.toggle('closed', closed);
      $('.mu-t', mu).setAttribute('aria-expanded', closed ? 'false' : 'true');
      if (closed) S.mu[i] = 1; else delete S.mu[i];
    }
    mus.forEach(function (mu, i) {
      var h = $('h3', mu), ul = $('ul', mu);
      if (!h) return;
      var btn = el('button', { type: 'button', 'class': 'mu-t', 'aria-expanded': 'true' });
      while (h.firstChild) btn.appendChild(h.firstChild);
      btn.insertAdjacentHTML('beforeend', CHEV);
      h.appendChild(btn);
      if (ul) { ul.id = ul.id || 'mu-l' + i; btn.setAttribute('aria-controls', ul.id); }
      btn.addEventListener('click', function () { setMu(mu, i, !mu.classList.contains('closed')); save(); });
      setMu(mu, i, !!S.mu[i]);
    });
    $('.op-all', tools).addEventListener('click', function () { mus.forEach(function (m, i) { setMu(m, i, false); }); save(); });
    $('.cl-all', tools).addEventListener('click', function () { mus.forEach(function (m, i) { setMu(m, i, true); }); save(); });

    /* تجهيز الاسترجاع: لفّ ما بعد b (أو ما بعد النقطتين) في span.ans، مع إبقاء علامة الصفحة ظاهرة */
    var prepared = false, rcLis = [];
    function prepare() {
      if (prepared) return; prepared = true;
      $$('li', map).forEach(function (li) {
        var start = null, b = li.querySelector(':scope > b');
        if (b) start = b.nextSibling;
        else {
          for (var n = li.firstChild; n; n = n.nextSibling) {
            if (n.nodeType === 3) {
              var k = n.data.search(/[:：]/);
              if (k >= 0) { start = n.splitText(k + 1); break; }
            }
          }
        }
        if (!start) return;
        var nodes = [];
        for (var m = start; m; m = m.nextSibling) nodes.push(m);
        while (nodes.length) {
          var last = nodes[nodes.length - 1];
          if ((last.nodeType === 1 && last.classList.contains('pg')) || (last.nodeType === 3 && !last.data.trim())) nodes.pop();
          else break;
        }
        if (!nodes.length || !nodes.some(function (x) { return x.textContent.trim(); })) return;
        var span = el('span', { 'class': 'ans' });
        li.insertBefore(span, nodes[0]);
        nodes.forEach(function (x) { span.appendChild(x); });
        li.classList.add('rc');
        rcLis.push(li);
      });
    }
    var rcBtn = $('.rc-btn', tools);
    function setRecall(on) {
      if (on) prepare();
      map.classList.toggle('recall', on);
      rcBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      hint.textContent = on ? 'استرجع ما بعد النقطتين من ذاكرتك، ثم انقر السطر لتكشفه وتتحقّق.' : '';
      rcLis.forEach(function (li) {
        li.classList.remove('show');
        if (on) { li.setAttribute('tabindex', '0'); li.setAttribute('role', 'button'); li.setAttribute('aria-expanded', 'false'); }
        else { li.removeAttribute('tabindex'); li.removeAttribute('role'); li.removeAttribute('aria-expanded'); }
      });
      if (on) mus.forEach(function (m, i) { setMu(m, i, false); });
    }
    rcBtn.addEventListener('click', function () { setRecall(!map.classList.contains('recall')); });
    function revealFrom(ev) {
      if (!map.classList.contains('recall')) return;
      var li = ev.target.closest('li.rc');
      if (!li || !map.contains(li)) return;
      var s = li.classList.toggle('show');
      li.setAttribute('aria-expanded', s ? 'true' : 'false');
    }
    map.addEventListener('click', revealFrom);
    map.addEventListener('keydown', function (ev) {
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('li.rc')) { ev.preventDefault(); revealFrom(ev); }
    });
  }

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
