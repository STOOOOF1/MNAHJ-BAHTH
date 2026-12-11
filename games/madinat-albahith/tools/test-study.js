/* فحص وضع المذاكرة بعرض ٤٠٠px. التشغيل: من جذر المستودع
   python3 -m http.server 8765 &  ثم  node games/madinat-albahith/tools/test-study.js */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/games/madinat-albahith/';
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto(BASE);
  await page.waitForSelector('#nowBtn');
  ok(await page.locator('.district').count() === 6, 'ستة أحياء في الرئيسية');
  // كل الأحياء وكل الأجزاء تفتح
  for (let d = 1; d <= 6; d++) {
    await page.goto(BASE + '#/d/' + d); await page.waitForSelector('.part');
    const n = await page.locator('.part').count();
    for (let k = 0; k < n; k++) {
      await page.goto(BASE + '#/d/' + d); await page.waitForSelector('.part');
      await page.locator('.part').nth(k).click(); await page.waitForSelector('#stage .card');
      await page.click('.steps button[data-k=read]'); await page.waitForSelector('.lesson');
    }
    ok(n > 0, 'الحي ' + d + ': ' + n + ' أجزاء تفتح ويُعرض محتواها');
  }
  // مسار جزء كامل
  await page.goto(BASE + '#/p/1-1/pre');
  for (let i = 0; i < 6; i++) {
    const opt = page.locator('#qhost .opt').first();
    if (await opt.count()) { await opt.click(); await page.click('#qhost .btn.primary.block'); continue; }
    const rev = page.locator('#qhost .body .btn.primary');
    if (await rev.count()) { await rev.first().click(); await page.click('#qhost .btn.primary.block'); continue; }
    break;
  }
  await page.waitForSelector('.done-hero');
  ok(await page.evaluate(() => window.__study.S.pt['1-1'].pre === true), 'الاختبار القبلي يكتمل دون تسجيل أخطاء');
  ok(await page.evaluate(() => Object.keys(window.__study.S.it).length === 0), 'القبلي لا يُسجّل في سجل الأخطاء');
  // أسئلة الجزء: أخطئ عمدًا في الأول ليعود
  await page.goto(BASE + '#/p/1-1/quiz');
  let guard = 0, wrongDone = false;
  while (guard++ < 40 && !(await page.locator('.done-hero').count())) {
    const opts = page.locator('#qhost .opt');
    if (await opts.count()) {
      const right = await page.evaluate(() => { const q = document.querySelector('#qhost .q').textContent; const it = Object.values(window.__study.ITEMS).find(x => x.q === q); return it.o[it.a]; });
      const texts = await opts.allTextContents();
      let idx = texts.indexOf(right);
      if (!wrongDone) { idx = (idx + 1) % texts.length; wrongDone = true; }
      await opts.nth(idx).click();
    } else {
      await page.locator('#qhost .body .btn.primary').first().click();
      await page.click('[data-r="1"]');
    }
    await page.click('#qhost .btn.primary.block');
  }
  ok(await page.locator('.done-hero').count() === 1, 'أسئلة الجزء تنتهي بعد إعادة الخاطئ');
  const st = await page.evaluate(() => { const S = window.__study.S; return { pend: Object.keys(S.it).filter(i => S.it[i].f === 0).length, done: S.pt['1-1'].done }; });
  ok(st.pend === 1 && st.done, 'السؤال الخاطئ في سجل الأخطاء ولم يثبت (' + st.pend + ')');
  // التصدير
  await page.goto(BASE + '#/p/1-1/end');
  await page.fill('textarea', '').catch(() => { });
  await page.click('#cpAll');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok(clip.startsWith('أنت مصحح لمقرر مناهج البحث الاقتصادي') && clip.includes('[1] السؤال:') && clip.includes('[2] السؤال:') && clip.includes('نص المذكرة (ص') && clip.includes('عناصر الإجابة المطلوبة') && clip.includes('#نتيجة صح='), 'برومبت التصحيح الكامل صحيح');
  await page.click('#cpVoice');
  const v = await page.evaluate(() => navigator.clipboard.readText());
  ok(v.includes('زبدة الجزء') && v.includes('أخطائي السابقة في هذا الجزء') && v.includes('نص المذكرة'), 'برومبت المذاكرة الصوتية يتضمن النص والأخطاء');
  // لصق النتيجة
  await page.fill('.result input', '#نتيجة صح=١ خطأ=٢');
  await page.click('.result .btn.spring');
  const r = await page.evaluate(() => { const S = window.__study.S; return [S.it['1-1:r'] && S.it['1-1:r'].f, S.it['1-1:w'] && S.it['1-1:w'].f]; });
  ok(r[0] === 1 && r[1] === 0, 'لصق سطر النتيجة يحدّث الحالة');
  await page.goto(BASE + '#/errors'); await page.waitForSelector('.errrow');
  ok(await page.locator('.errrow').count() === 2, 'سجل الأخطاء يعرض سؤالين');
  await page.click('#mv');
  ok((await page.evaluate(() => navigator.clipboard.readText())).includes('مراجعة الصباح'), 'نسخ مراجعة الصباح');
  // جولة الآن
  await page.goto(BASE + '#/round/now'); await page.waitForSelector('#qhost .card');
  ok(await page.locator('#qhost .card').count() === 1, 'جولة الآن تعرض المعلّق');
  // رابط التقدم في متصفح جديد
  await page.goto(BASE);
  await page.waitForTimeout(300);
  await page.click('#linkBtn');
  await page.waitForTimeout(300);
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const n1 = await page.evaluate(() => Object.keys(window.__study.S.it).length);
  ok(link.includes('?p='), 'رابط التقدم: ' + link.length + ' حرفًا');
  const ctx2 = await browser.newContext({ viewport: { width: 400, height: 860 } });
  const p2 = await ctx2.newPage(); p2.on('pageerror', e => errs.push(String(e)));
  await p2.goto(link); await p2.waitForSelector('#nowBtn');
  const r2 = await p2.evaluate(() => { const S = window.__study.S; return { n: Object.keys(S.it).length, done: S.pt['1-1'] && S.pt['1-1'].done, url: location.search }; });
  ok(r2.n === n1 && r2.done && !r2.url, 'الرابط يستعيد التقدم في متصفح بلا تخزين (' + r2.n + ')');
  // الاختبار الشامل
  await page.goto(BASE + '#/exam'); await page.click('#sz button[data-n="12"]'); await page.click('#startEx');
  await page.waitForSelector('#qhost .card');
  ok(true, 'الاختبار الشامل يبدأ');
  // الاختبار الشامل يتضمن حالات مخلوطة، ويُنهى بالمؤقت مع القسم المقالي وبرومبت التصحيح
  await page.goto(BASE + '#/');
  const ex = await page.evaluate(() => { const its = window.__study.ITEMS; const mixed = Object.keys(its).filter(i => its[i].mixed); return { n: mixed.length, bad: mixed.filter(i => { const it = its[i]; return !it.q || !Array.isArray(it.o) || it.o.length < 3 || !Number.isInteger(it.pg) || it.pg < 1 || it.pg > 99 || !it.why || !it.topic || !it.ch || new Set(it.o).size !== it.o.length; }).length, open: window.__study.OPEN.length }; });
  ok(ex.n >= 60 && ex.bad === 0, 'بنك الحالات المخلوطة: ' + ex.n + ' حالة سليمة البنية (أخطاء البنية ' + ex.bad + ')');
  ok(ex.open === 116, 'ترقيم الأسئلة المفتوحة ثابت (' + ex.open + ')');
  for (const size of ['12', '24', '36']) {
    await page.goto(BASE + '#/'); await page.goto(BASE + '#/exam'); await page.click('#sz button[data-n="' + size + '"]'); await page.click('#startEx');
    await page.waitForSelector('#qhost .card');
    const nMixedTag = await page.evaluate(() => document.querySelectorAll('#qhost .tag.mixed').length);
    // نجيب كل الأسئلة ونعدّ الحالات المخلوطة التي ظهرت
    let seenMixed = 0, guard2 = 0;
    while (guard2++ < 60 && await page.locator('#qhost .card').count()) {
      if (await page.locator('#qhost .tag.mixed').count()) seenMixed++;
      const o = page.locator('#qhost .opt');
      if (await o.count()) await o.first().click();
      else { await page.locator('#qhost .body .btn.primary').first().click(); await page.click('[data-r="1"]'); }
      await page.click('#qhost .btn.primary.block');
    }
    const after = await page.evaluate(() => ({ opens: document.querySelectorAll('#opens .card').length, hero: !!document.querySelector('.done-hero') }));
    ok(seenMixed >= 2 && after.hero && after.opens >= 2, 'الاختبار ' + size + ': ' + seenMixed + ' حالات مخلوطة، و' + after.opens + ' أسئلة مقالية بعد القسم الآلي');
    if (size === '12') {
      await page.click('#cpEx');
      const exClip = await page.evaluate(() => navigator.clipboard.readText());
      ok(exClip.includes('عناصر الإجابة المطلوبة') && exClip.includes('#نتيجة صح='), 'تصدير مقالي الاختبار ببرومبت التصحيح');
    }
  }
  // رابط «الاختبار الشامل» في صفحة النتيجة يعيد إلى إعداد الاختبار رغم أن العنوان لم يتغير
  await page.click('.crumbs a[href="#/exam"]');
  ok(await page.locator('#startEx').count() === 1, 'رابط الصفحة الحالية يعيد عرضها');
  // المؤقت الاختياري
  await page.goto(BASE + '#/'); await page.goto(BASE + '#/exam'); await page.click('#sz button[data-n="12"]'); await page.click('#tm button[data-m="20"]'); await page.click('#startEx');
  await page.waitForSelector('#tmr');
  ok(/⏱/.test(await page.textContent('#tmr')), 'المؤقت الاختياري يظهر');
  // صفحة الحالات المخلوطة: تُحمَّل وتُجاب، والخاطئ يدخل سجل الأخطاء
  await page.goto(BASE + '#/mixed'); await page.waitForSelector('#qhost .card');
  ok(await page.locator('#qhost .tag.mixed').count() === 1, 'صفحة الحالات المخلوطة تعرض حالة');
  const firstMixed = await page.evaluate(() => { const q = document.querySelector('#qhost .q').textContent; return Object.keys(window.__study.ITEMS).find(i => window.__study.ITEMS[i].q === q); });
  const w0 = await page.evaluate(id => (window.__study.S.it[id] || { w: 0 }).w, firstMixed);
  let mg = 0, wrongMixed = false;
  while (mg++ < 40 && !(await page.locator('.done-hero').count())) {
    const opts = page.locator('#qhost .opt');
    const right = await page.evaluate(() => { const q = document.querySelector('#qhost .q').textContent; const it = Object.values(window.__study.ITEMS).find(x => x.q === q); return it.o[it.a]; });
    const texts = await opts.allTextContents();
    let idx = texts.indexOf(right);
    if (!wrongMixed) { idx = (idx + 1) % texts.length; wrongMixed = true; }
    await opts.nth(idx).click();
    if (mg === 1) ok(await page.locator('#qhost .fb.no .small').count() >= 1, 'تعليل الحالة من المذكرة يظهر بعد الإجابة');
    await page.click('#qhost .btn.primary.block');
  }
  ok(await page.locator('.done-hero').count() === 1, 'جولة الحالات المخلوطة تنتهي بعد إعادة الخاطئ');
  const mrec = await page.evaluate(id => window.__study.S.it[id], firstMixed);
  ok(mrec && mrec.w === w0 + 1 && mrec.f === 0 && mrec.l === 'mixed', 'الحالة الخاطئة مسجلة: زاد خطؤها واحدًا ولم تثبت (' + firstMixed + ')');
  await page.goto(BASE + '#/errors'); await page.waitForSelector('.errrow');
  const errHas = await page.evaluate(id => [...document.querySelectorAll('.errrow .q')].some(e => e.textContent === window.__study.ITEMS[id].q), firstMixed);
  ok(errHas, 'الحالة المخلوطة الخاطئة تظهر في سجل الأخطاء');
  await page.goto(BASE + '#/round/now'); await page.waitForSelector('#qhost .card');
  ok(await page.evaluate(() => window.__study.ITEMS && document.querySelectorAll('#qhost .card').length === 1), 'جولة الآن تعمل مع الحالات المخلوطة');
  // رابط الحي وحالاته
  await page.goto(BASE + '#/d/5'); await page.waitForSelector('.mixed-link');
  await page.click('.mixed-link'); await page.waitForSelector('#qhost .card');
  const dOk = await page.evaluate(() => { const q = document.querySelector('#qhost .q').textContent; const it = Object.values(window.__study.ITEMS).find(x => x.q === q); return it.mixed && it.ch === 5; });
  ok(dOk, 'حالات مخلوطة من هذا الحي تعرض حالات الحي');
  // برومبت المذاكرة الصوتية يتضمن حالة تطبيقية لجزء العينات
  await page.goto(BASE + '#/p/5-11/end'); await page.click('#cpVoice');
  ok((await page.evaluate(() => navigator.clipboard.readText())).includes('حالات تطبيقية من المذكرة لهذا الجزء'), 'برومبت المذاكرة الصوتية يتضمن حالات تطبيقية من البنك');
  // المدينة
  await page.goto(BASE + 'city.html'); await page.waitForTimeout(1500);
  // مكتبة three.js تأتي من cdnjs، وقد تحجبها شبكة بيئة الفحص؛ فلا تُعدّ أخطاؤها هنا
  if (process.env.NO_CDN) for (let i = errs.length - 1; i >= 0; i--) if (/ERR_TUNNEL|THREE is not defined/.test(errs[i])) errs.splice(i, 1);
  ok(errs.length === 0, 'لا أخطاء في الكونسول' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await page.goto(BASE); await page.screenshot({ path: process.env.SHOT || '/tmp/study-home.png', fullPage: true });
  await browser.close();
  console.log(fails ? 'فشل ' + fails : 'كل الفحوص نجحت'); process.exit(fails ? 1 : 0);
})();
