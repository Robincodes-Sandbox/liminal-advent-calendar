// node ab.mjs rounds "label=query[|path=file,...]" ...: interleaved frame-time A/B in one browser
// env VW,VH,DSF viewport; FR frames per sample
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { readFileSync } from 'fs';
const [, , rounds = '3', ...cfgs] = process.argv;
const VW = +(process.env.VW || 1440), VH = +(process.env.VH || 900), DSF = +(process.env.DSF || 1), FR = +(process.env.FR || 300);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const res = {};
const conf = cfgs.map((c) => { const [label, rest] = c.split(/=(.*)/s); const [query, ovr, hide] = rest.split('|'); return { label, query, hide: hide ? hide.split(',') : [], ovr: ovr ? ovr.split(',').filter(Boolean).map((x) => x.split('=')) : [] }; });
for (let r = 0; r < +rounds; r++) for (const c of (r % 2 ? [...conf].reverse() : conf)) {
  const p = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF });
  for (const [k, f] of c.ovr) await p.route(new RegExp('/js/' + k.replace(/[./]/g, (x) => '\\' + x) + '(\\?.*)?$'), (rt) => rt.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(f, 'utf8') }));
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${process.env.BASE || "https://liminal-advent-calendar.projects.localhost/"}${c.query}`);
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
  if (c.hide.length) await p.evaluate((h) => __advent.scene.traverse((o) => { if (h.some((n) => o.name.startsWith(n))) o.visible = false; }), c.hide);
  await p.waitForTimeout(4000);
  const d = await p.evaluate((FR) => new Promise((ok) => { const d = []; let last = performance.now(); const f = (t) => { d.push(t - last); last = t; if (d.length < FR) requestAnimationFrame(f); else ok(d); }; requestAnimationFrame(f); }), FR);
  (res[c.label] ||= []).push(...d.slice(3));
  if (errs.length) console.log(c.label, 'errors', errs.slice(0, 2));
  await p.close();
}
for (const c of conf) { const v = res[c.label].sort((a, b) => a - b); const q = (x) => v[Math.floor(x * (v.length - 1))].toFixed(1); const mean = (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1); console.log(c.label.padEnd(14), 'mean', mean.padStart(5), 'p50', q(0.5).padStart(5), 'p95', q(0.95).padStart(5), 'p99', q(0.99).padStart(5), 'n', v.length); }
await b.close();
