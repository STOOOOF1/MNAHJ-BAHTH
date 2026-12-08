// يطبع صفحة من sites/hqiba (بعد أن يقسمها Paged.js صفحات A4) إلى PDF
// الاستعمال: node build/print.js <out.pdf> [page.html]   (الافتراضي a4.html)
//   node build/print.js files/حقيبة-المراجعة.pdf
//   node build/print.js files/خرائط-فارغة-للاسترجاع.pdf blank.html
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../sites/hqiba');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
(async () => {
  const out = process.argv[2];
  const pageName = process.argv[3] || 'a4.html';
  if (!out) { console.error('usage: node build/print.js <out.pdf> [page.html]'); process.exit(2); }
  const srv = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  }).listen(0);
  const port = srv.address().port;
  const b = await chromium.launch();
  // كل وحدة تبدأ صفحة جديدة (a4-base.css)، فلا رؤوس يتيمة تحتاج معالجة
  const p = await b.newPage();
  p.on('pageerror', e => console.error('pageerror:', e.message));
  await p.goto(`http://localhost:${port}/${encodeURI(pageName)}`);
  await p.waitForSelector('.pagedjs_pages .pagedjs_page', { timeout: 60000 });
  let n = -1; // انتظر حتى يثبت عدد الصفحات
  for (;;) {
    await p.waitForTimeout(800);
    const m = await p.locator('.pagedjs_page').count();
    if (m === n) break;
    n = m;
  }
  await p.evaluate(() => document.fonts.ready);
  // خريطة الجذع: a4-map.js يرسم الوصلات بعد التقسيم ثم يضع data-mm="ok"
  await p.waitForFunction(() => !document.querySelector('.mmap') || document.documentElement.dataset.mm === 'ok', null, { timeout: 30000 });
  await p.pdf({ path: out, printBackground: true, preferCSSPageSize: true });
  console.log('pages:', n, 'pdf:', out);
  await b.close();
  srv.close();
})();
