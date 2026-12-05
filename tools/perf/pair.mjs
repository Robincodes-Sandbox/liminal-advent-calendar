// node pair.mjs query "label::js-for-A::js-for-B" ...: in-page paired toggling: alternates A/B every block, cancels drift
// env VW,VH,DSF, CYC cycles, BL frames per block, OVR "path=file,..."
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { readFileSync } from 'fs';
const [, , query, ...tests] = process.argv;
const VW = +(process.env.VW || 1512), VH = +(process.env.VH || 945), DSF = +(process.env.DSF || 2), CYC = +(process.env.CYC || 12), BL = +(process.env.BL || 40);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF });
for (const [k, f] of (process.env.OVR || '').split(',').filter(Boolean).map((x) => x.split('='))) await p.route(new RegExp('/js/' + k.replace(/[./]/g, (x) => '\\' + x) + '(\\?.*)?$'), (rt) => rt.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(f, 'utf8') }));
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${process.env.BASE || "https://liminal-advent-calendar.projects.localhost/"}${query}`);
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await p.waitForTimeout(4000);
await p.evaluate(() => { window.__hide = (pre, v) => __advent.scene.traverse((o) => { if (pre.split(',').some((n) => o.name.startsWith(n))) o.visible = v; }); });
for (const t of tests) {
  const [label, A, B] = t.split('::');
  const r = await p.evaluate(async ({ A, B, CYC, BL }) => {
    const fA = new Function(A), fB = new Function(B);
    const block = () => new Promise((ok) => { const d = []; let n = 0, last = 0; const f = (ts) => { if (n++ >= 8) d.push(ts - last); last = ts; if (d.length < BL) requestAnimationFrame(f); else ok(d); }; requestAnimationFrame(f); });
    const a = [], bb = [];
    for (let i = 0; i < CYC; i++) { const ord = i % 2 ? [[fB, bb], [fA, a]] : [[fA, a], [fB, bb]]; for (const [fn, arr] of ord) { fn(); arr.push(...await block()); } }
    fA();
    const st = (v) => { const s = [...v].sort((x, y) => x - y); return { mean: v.reduce((x, y) => x + y, 0) / v.length, p50: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)] }; };
    return { a: st(a), b: st(bb) };
  }, { A, B, CYC, BL });
  const f = (x) => `mean ${x.mean.toFixed(1)} p50 ${x.p50.toFixed(1)} p95 ${x.p95.toFixed(1)}`;
  console.log(label.padEnd(12), 'A', f(r.a), '| B', f(r.b), '| B-A mean', (r.b.mean - r.a.mean).toFixed(1));
}
if (errs.length) console.log('errors', errs.slice(0, 3));
await b.close();
