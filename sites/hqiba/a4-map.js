/* حقيبة المراجعة · A4 · «خريطة الجذع» (a4.html#map وblank.html)
   ١) قبل تقسيم Paged.js (PagedConfig.before): توزيع فروع كل وحدة من .pool على جانبي الجذع
      بالقياس الفعلي (الأقصر أولًا مع حفظ الترتيب)، على عرض صفحة الخريطة نفسه (١٩٠mm)
   ٢) بعد التقسيم (PagedConfig.after): رسم الوصلات SVG داخل كل .tree في الصفحات الناتجة،
      فتُحسب المواضع من الصفحة النهائية لا من المستند قبل التقسيم.
   مع ?raw (بلا Paged.js) يعمل الاثنان معًا بعد تحميل الخطوط. */
(function () {
  'use strict';
  var MM = 96 / 25.4, NS = 'http://www.w3.org/2000/svg';
  var PAGE_W = '190mm'; // 210mm − هامشا @page mapp (10mm + 10mm) في a4-base.css
  var MAX_H = 270 * MM; // ارتفاع محتوى صفحة mapp (٢٩٧ − ١١ − ١٢ = ٢٧٤mm) مع هامش أمان
  var COL = { ne: '#bf5f17', df: '#2d7a4d', ls: '#2b5c9a' };

  function fonts() {
    if (!document.fonts) return Promise.resolve();
    var w = ['400', '500', '700', '800'];
    return Promise.all(w.map(function (x) { return document.fonts.load(x + ' 12px Tajawal', 'عa١'); }))
      .catch(function () {}).then(function () { return document.fonts.ready; });
  }

  function distribute(root) {
    var trees = root.querySelectorAll(root.classList && root.classList.contains('unit') ? '.tree' : '.mmap .tree');
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i], R = t.querySelector('.col.r'), L = t.querySelector('.col.l'), pool = t.querySelector('.pool');
      if (!pool) continue;
      while (pool.firstElementChild) {
        (R.offsetHeight <= L.offsetHeight + 2 * MM ? R : L).appendChild(pool.firstElementChild);
      }
    }
  }

  function wires(root) {
    var trees = root.querySelectorAll('.mmap .tree');
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i], svg = t.querySelector('svg.wires'), sp = t.querySelector('.spine');
      if (!svg || !sp) continue;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var tb = t.getBoundingClientRect(), spb = sp.getBoundingClientRect();
      var cx = spb.left + spb.width / 2 - tb.left, maxY = 0, d = '';
      var brs = t.querySelectorAll('.col .br');
      for (var j = 0; j < brs.length; j++) {
        var br = brs[j], b = br.getBoundingClientRect(), h = br.querySelector('.bh').getBoundingClientRect();
        var y = h.top + h.height / 2 - tb.top, right = br.parentNode.classList.contains('r');
        var x = (right ? b.left : b.right) - tb.left, y0 = Math.max(0, y - 4 * MM);
        d += 'M' + cx + ',' + y0 + ' C' + cx + ',' + y + ' ' + (cx + x) / 2 + ',' + y + ' ' + x + ',' + y + ' ';
        maxY = Math.max(maxY, y0);
        var c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 1.6);
        c.setAttribute('fill', COL[br.classList.contains('ne') ? 'ne' : br.classList.contains('df') ? 'df' : 'ls']);
        svg.appendChild(c);
      }
      if (!brs.length) continue;
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M' + cx + ',-2 L' + cx + ',' + maxY + ' ' + d);
      p.setAttribute('fill', 'none'); p.setAttribute('stroke', COL.ls); p.setAttribute('stroke-width', '1');
      svg.insertBefore(p, svg.firstChild);
    }
  }

  // قبل التقسيم: القياس على عرض الصفحة الفعلي ثم إعادة العرض كما كان
  function before() {
    return fonts().then(function () {
      var maps = document.querySelectorAll('.mmap'), keep = [];
      for (var i = 0; i < maps.length; i++) {
        keep.push(maps[i].getAttribute('style'));
        maps[i].style.width = PAGE_W; maps[i].style.maxWidth = 'none';
      }
      distribute(document);
      // وحدة أطول من صفحة: تُضيَّق مسافاتها ثم يعاد توزيعها
      var units = document.querySelectorAll('.mmap .unit');
      for (var u = 0; u < units.length; u++) {
        if (units[u].getBoundingClientRect().height <= MAX_H) continue;
        units[u].classList.add('tight');
        var t = units[u].querySelector('.tree'), pool = t.querySelector('.pool'), cards = t.querySelectorAll('.col .br');
        for (var c = 0; c < cards.length; c++) pool.appendChild(cards[c]);
        distribute(units[u]);
      }
      for (var k = 0; k < maps.length; k++) {
        if (keep[k] == null) maps[k].removeAttribute('style'); else maps[k].setAttribute('style', keep[k]);
      }
    });
  }

  function after() {
    var host = document.querySelector('.pagedjs_pages') || document;
    distribute(host); // احتياط: لا يبقى فرع في .pool
    wires(host);
    document.documentElement.setAttribute('data-mm', 'ok');
  }

  window.MMap = { before: before, after: after, distribute: distribute, wires: wires };

  // ?raw: لا Paged.js
  document.addEventListener('DOMContentLoaded', function () {
    if (window.Paged) return;
    fonts().then(function () { distribute(document); after(); });
    window.addEventListener('resize', function () { wires(document); });
  });
})();
