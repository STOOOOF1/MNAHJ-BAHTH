// يطبع sites/hqiba/a4.html (بعد أن يقسمها Paged.js صفحات A4) إلى PDF
// الاستعمال: node build/print.js <out.pdf>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../sites/hqiba');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
(async () => {
  const out = process.argv[2];
  const srv = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  }).listen(0);
  const port = srv.address().port;
  const b = await chromium.launch();
  const BREAKS = path.join(ROOT, 'breaks.css');
  fs.writeFileSync(BREAKS, '/* يكتبه build/print.js: وحدات يبقى رأسها يتيمًا في آخر الصفحة فتبدأ صفحة جديدة */\n');
  const ids = [];
  let p, n;
  for (let pass = 0; pass < 4; pass++) {
    p = await b.newPage();
    p.on('pageerror', e => console.error('pageerror:', e.message));
    await p.goto(`http://localhost:${port}/a4.html`);
    await p.waitForSelector('.pagedjs_pages .pagedjs_page', { timeout: 60000 });
    n = -1; // انتظر حتى يثبت عدد الصفحات
    for (;;) {
      await p.waitForTimeout(800);
      const m = await p.locator('.pagedjs_page').count();
      if (m === n) break;
      n = m;
    }
    // رأس فصل في آخر صفحة بلا متن بعده
    const orphans = await p.evaluate(() => [...document.querySelectorAll('.pagedjs_page')].flatMap(pg => {
      const ch = [...pg.querySelectorAll('.chap')].pop();
      return ch && !ch.querySelector('.body') && ch.querySelector('.ch-wrap') ? [ch.id] : [];
    }));
    if (!orphans.length) break;
    ids.push(...orphans);
    console.log('orphan headers:', orphans.join(' '));
    fs.writeFileSync(BREAKS, fs.readFileSync(BREAKS, 'utf8') + orphans.map(i => `#${i}{break-before:page}`).join('\n') + '\n');
    await p.close();
  }
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: out, printBackground: true, preferCSSPageSize: true });
  console.log('pages:', n, 'pdf:', out);
  await b.close();
  srv.close();
})();
