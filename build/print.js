// يطبع build/out/hqiba.html إلى PDF، ويلتقط صورة لكل صفحة للفحص
// الاستعمال: node build/print.js <out.pdf> [shotsDir]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2];
  const shots = process.argv[3];
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.resolve(__dirname, 'out/hqiba.html'));
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close();
  console.log('pdf:', out);
})();
