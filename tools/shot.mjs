// Screenshot and state sampler. node tools/shot.mjs "<query>" out.png [waitMs] [js-to-eval-after-load] [extra shots "ms:file,ms:file"]
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const [, , query = '', out = '/tmp/lac.png', wait = '4000', js = '', extra = ''] = process.argv;
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`${m.type()}: ${m.text()}`.slice(0, 400)); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(`${process.env.BASE || "https://liminal-advent-calendar.projects.localhost/"}${query}`, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 }).catch(() => errors.push('never ready'));
if (js) await page.evaluate(js).catch((e) => errors.push('eval: ' + e.message));
const t0 = Date.now();
for (const pair of extra.split(',').filter(Boolean)) {
  const [ms, file] = pair.split(':');
  await page.waitForTimeout(Math.max(0, +ms - (Date.now() - t0)));
  await page.screenshot({ path: file });
}
await page.waitForTimeout(Math.max(0, +wait - (Date.now() - t0)));
await page.screenshot({ path: out });
const info = await page.evaluate(() => window.__advent ? { backend: window.__advent.backend(), tier: window.__advent.tier(), frames: window.__advent.frames(), state: window.__advent.state() } : null).catch((e) => 'eval failed ' + e.message);
console.log(JSON.stringify(info));
console.log([...new Set(errors)].slice(0, 15).join('\n'));
await browser.close();
