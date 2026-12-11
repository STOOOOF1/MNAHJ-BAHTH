/* فحص المرحلة الثالثة بعرض ٤٠٠px: الصوت الخلفي في الصفحتين، والمدينة بهويتها الفاتحة.
   التشغيل من جذر المستودع:
     python3 -m http.server 8766 &
     node games/madinat-albahith/tools/test-phase3.js
   المتغيرات: BASE (عنوان اللعبة)، SHOTS (مجلد اللقطات، الافتراضي /tmp)،
   NO_CDN=1 يتسامح مع أخطاء تحميل three.js إن حُجبت (المكتبة الآن محلية في vendor/ فلا حاجة له عادةً). */
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:8766/games/madinat-albahith/';
const SHOTS = process.env.SHOTS || '/tmp';
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(String(e)));
  const tolerate = () => { if (process.env.NO_CDN) for (let i = errs.length - 1; i >= 0; i--) if (/ERR_TUNNEL|THREE is not defined|cdnjs/.test(errs[i])) errs.splice(i, 1); };

  for (const [name, url] of [['index', BASE], ['city', BASE + 'city.html']]) {
    errs.length = 0;
    await page.goto(url);
    await page.evaluate(() => localStorage.removeItem('mb-ambience-v1'));
    await page.reload();
    await page.waitForSelector('#sndBtn', { state: 'visible' });
    ok(await page.isVisible('#sndBtn'), name + ': زر الصوت ظاهر');
    ok(await page.evaluate(() => !window.MBAmbience.ctx), name + ': لا صوت قبل أول تفاعل');
    await page.click('#sndBtn');
    await sleep(400);
    ok(await page.isVisible('#sndPanel'), name + ': اللوحة تُفتح');
    const s1 = await page.evaluate(() => ({ st: window.MBAmbience.ctx && window.MBAmbience.ctx.state, playing: window.MBAmbience.playing }));
    ok(s1.st === 'running' && s1.playing, name + ': الصوت الخلفي يبدأ بعد النقرة (' + s1.st + ')');
    await sleep(900);
    ok(await page.evaluate(() => window.MBAmbience.level > 0.05), name + ': مستوى الصوت مرتفع عن الصفر');
    ok((await page.textContent('#sndBtn')).includes('🔊'), name + ': أيقونة التشغيل');
    // الكتم
    await page.click('#ambToggle');
    await sleep(2200);
    const s2 = await page.evaluate(() => ({ on: window.MBAmbience.state.on, st: window.MBAmbience.ctx.state, playing: window.MBAmbience.playing }));
    ok(!s2.on && !s2.playing && s2.st === 'suspended', name + ': الكتم يوقف الصوت (' + s2.st + ')');
    ok((await page.textContent('#sndBtn')).includes('🔇'), name + ': أيقونة الكتم');
    // اختيار نوع آخر يشغّل من جديد، ثم مستوى الصوت
    await page.click('.amb-kind[data-k="stream"]');
    await sleep(500);
    ok(await page.evaluate(() => window.MBAmbience.playing && window.MBAmbience.state.kind === 'stream'), name + ': اختيار «جدول ماء» يشغّله');
    await page.$eval('#ambVol', el => { el.value = '23'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    if (name === 'index') await page.screenshot({ path: path.join(SHOTS, 'phase3-index-sound.png') });
    // الثبات بعد إعادة التحميل
    await page.reload();
    await page.waitForSelector('#sndBtn', { state: 'visible' });
    const s3 = await page.evaluate(() => ({ st: JSON.parse(localStorage.getItem('mb-ambience-v1')), ctx: !!window.MBAmbience.ctx }));
    ok(s3.st && s3.st.kind === 'stream' && Math.abs(s3.st.vol - 0.23) < 0.001 && s3.st.on === true, name + ': النوع ومستوى الصوت محفوظان (' + JSON.stringify(s3.st) + ')');
    ok(!s3.ctx, name + ': بعد إعادة التحميل لا يبدأ قبل التفاعل');
    await page.click('#sndBtn'); await sleep(300);
    ok(await page.evaluate(() => +document.getElementById('ambVol').value === 23 && document.querySelector('.amb-kind.on').dataset.k === 'stream'), name + ': اللوحة تعرض الإعدادات المحفوظة');
    // كتم محفوظ: لا يبدأ عند النقر
    await page.click('#ambToggle'); await sleep(200);
    await page.reload(); await page.waitForSelector('#sndBtn', { state: 'visible' });
    await page.mouse.click(200, 500); await sleep(300);
    ok(await page.evaluate(() => !window.MBAmbience.playing && window.MBAmbience.state.on === false), name + ': حالة الكتم محفوظة ولا يبدأ الصوت');
    await page.evaluate(() => localStorage.removeItem('mb-ambience-v1'));
    if (name === 'city') {
      await page.reload();
      await page.waitForSelector('#btnStart', { state: 'visible', timeout: 20000 }).catch(() => { });
      await sleep(600);
      await page.screenshot({ path: path.join(SHOTS, 'phase3-city-start.png') });
      const fonts = await page.evaluate(() => [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => /Lalezar|IBM Plex/.test(r.cssText)); } catch (e) { return true; } }) || !!document.querySelector('link[href*="fonts.googleapis"]'));
      ok(!fonts, 'city: لا خطوط خارجية (تجوال فقط)');
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      ok(bg === 'rgb(223, 243, 255)', 'city: خلفية سماوية فاتحة (' + bg + ')');
      if (await page.isVisible('#btnStart')) {
        await page.click('#btnStart'); await sleep(1500);
        await page.screenshot({ path: path.join(SHOTS, 'phase3-city-world.png') });
        ok(await page.isVisible('#hud'), 'city: العالم يبدأ وتظهر الواجهة');
        await page.keyboard.press('KeyM'); await sleep(400);
        if (await page.isVisible('#modal')) { await page.screenshot({ path: path.join(SHOTS, 'phase3-city-map.png') }); await page.click('#xclose'); }
      } else ok(!!process.env.NO_CDN, 'city: زر البدء ظاهر (three.js محمّلة)');
    } else {
      await page.goto(BASE); await page.waitForSelector('#nowBtn').catch(() => { });
      await page.screenshot({ path: path.join(SHOTS, 'phase3-index.png') });
    }
    tolerate();
    ok(errs.length === 0, name + ': لا أخطاء في الكونسول' + (errs.length ? ': ' + errs.join(' | ') : ''));
  }
  await browser.close();
  console.log(fails ? 'فشل ' + fails : 'كل الفحوص نجحت'); process.exit(fails ? 1 : 0);
})();
