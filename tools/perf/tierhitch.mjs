// node tierhitch.mjs query [path=file,...]: longest frame after each pipe.setTier switch, Retina 1512x945
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { readFileSync } from 'fs';
const [, , query, ovr = ''] = process.argv;
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1512, height: 945 }, deviceScaleFactor: 2 });
for (const [k, f] of ovr ? ovr.split(',').map((x) => x.split('=')) : []) await p.route(new RegExp('/js/' + k.replace(/[./]/g, (x) => '\\' + x) + '(\\?.*)?$'), (rt) => rt.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(f, 'utf8') }));
await p.goto(`${process.env.BASE || "https://liminal-advent-calendar.projects.localhost/"}${query}`);
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await p.waitForTimeout(5000);
for (const to of ['medium', 'low', 'medium', 'high']) {
  const r = await p.evaluate((to) => new Promise((ok) => { const d = []; let last = performance.now(), n = 0; const f = (t) => { d.push(t - last); last = t; if (++n === 10) __advent.pipe.setTier(to); if (d.length < 60) requestAnimationFrame(f); else ok(d); }; requestAnimationFrame(f); }), to);
  console.log(to.padEnd(7), 'max after switch', Math.max(...r.slice(10)).toFixed(0), 'ms; before', Math.max(...r.slice(1, 10)).toFixed(0));
  await p.waitForTimeout(1500);
}
await b.close();
