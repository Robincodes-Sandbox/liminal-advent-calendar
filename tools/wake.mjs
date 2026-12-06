// The woken state, measured in the real page with the real mouse: is the horror's response to the pointer smooth?
//   node tools/wake.mjs DAY [--url BASE] [--query Q] [--mode desk|webgl] [--out FILE.json]
// Opens DAY, lets it settle, then drives the mouse over the opening: in, a slow sweep, a hold, small jitters,
// a fast flick, out. Every animation frame it records the wake level, the wake clock, the pointer in door space
// and each part's first probe point (root.userData.parts). Reports, per part: the largest single-frame step, the
// largest step against the median step (a jump), and sign flips of velocity per second while the pointer is still
// (a tremor). Exit code 1 when a part jumps (step > 8x its 90th-centile step and > 0.02 units) or trembles.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const args = process.argv.slice(2), day = +args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const base = opt('--url', 'https://liminal-advent-calendar.projects.localhost/'), mode = opt('--mode', 'desk');
const query = ['reset', 'all', mode === 'webgl' ? 'webgl' : '', opt('--query', '')].filter(Boolean).join('&');
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${base}?${query}`, { waitUntil: 'load' });
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await p.evaluate((d) => window.__advent.open(d), day);
await p.waitForFunction((d) => window.__advent.state().find((x) => x.day === d)?.phase === 'static', day, { timeout: 90000 });
await p.waitForTimeout(1500);
const at = (dx = 0, dy = 0) => p.evaluate(([d, dx, dy]) => {
  const A = window.__advent, D = A.doors.get(d), cal = A.lights.lamp.parent;
  const v = cal.localToWorld(new A.lights.lamp.position.constructor(D.hole.x + dx, D.hole.y + dy, 0)).project(A.camera);
  return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
}, [day, dx, dy]);
await p.evaluate((d) => {
  const A = window.__advent, r = A.director.runtimeFor(d), parts = r.horror.root.userData.parts || [];
  const W = (window.__wake = { rows: [], names: parts.map((x) => x.name), mark: '' });
  const tick = () => {
    const row = { n: performance.now(), k: r.wake, t: r.wakeT, px: r.pointer.x, py: r.pointer.y, m: W.mark, pts: parts.map((x) => { try { const q = x.probe()[0]; return [q[0], q[1], q[2]]; } catch (e) { return null; } }) };
    W.rows.push(row); requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, day);
const mark = (m) => p.evaluate((m) => { window.__wake.mark = m; }, m);
const c = await at(), l = await at(-0.3, 0.1), rr = await at(0.3, -0.1);
await p.mouse.move(20, 20); await p.waitForTimeout(500);
await mark('in'); await p.mouse.move(c.x, c.y, { steps: 20 }); await p.waitForTimeout(1800);
await mark('sweep');
for (let i = 0; i <= 60; i++) { const k = i / 60; await p.mouse.move(l.x + (rr.x - l.x) * k, l.y + (rr.y - l.y) * k); await p.waitForTimeout(33); }
await mark('hold'); await p.waitForTimeout(2500);
await mark('jitter');
for (let i = 0; i < 40; i++) { await p.mouse.move(rr.x + (i % 2 ? 3 : -3), rr.y + (i % 3 ? 2 : -2)); await p.waitForTimeout(50); }
await mark('flick'); await p.mouse.move(l.x, l.y, { steps: 3 }); await p.waitForTimeout(1500);
await mark('hold2'); await p.waitForTimeout(1500);
await mark('out'); await p.mouse.move(20, 20, { steps: 8 }); await p.waitForTimeout(2500);
const W = await p.evaluate(() => window.__wake);
await b.close();
const rows = W.rows, out = { day, mode, frames: rows.length, parts: [], fails: [], errors: errs };
const dts = rows.slice(1).map((r, i) => r.n - rows[i].n).sort((a, b) => a - b);
out.frameMs = { median: +dts[dts.length >> 1].toFixed(1), p95: +dts[Math.floor(dts.length * 0.95)].toFixed(1), max: +dts[dts.length - 1].toFixed(1) };
const wk = rows.map((r) => r.k); out.wakeMax = Math.max(...wk);
let drops = 0; for (let i = 1; i < rows.length; i++) if (rows[i].t < rows[i - 1].t - 1e-6 && rows[i].m !== 'out') drops++;
out.wakeClockRestarts = drops;
W.names.forEach((name, j) => {
  const steps = [], marks = [];
  for (let i = 1; i < rows.length; i++) { const a = rows[i - 1].pts[j], q = rows[i].pts[j]; if (!a || !q) continue; const dtn = Math.max(1, (rows[i].n - rows[i - 1].n) / 16.7); steps.push(Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]) / dtn); marks.push(rows[i].m + '@' + ((rows[i].n - rows[0].n) / 1000).toFixed(2)); }
  if (!steps.length) return;
  const s = [...steps].sort((a, b) => a - b), p90 = s[Math.floor(s.length * 0.9)], mx = s[s.length - 1], iMax = steps.indexOf(mx);
  // tremor: while the pointer holds still, how often the x velocity changes sign with any size to it
  let flips = 0, held = 0, prev = 0;
  for (let i = 1; i < rows.length; i++) { if (!/^hold/.test(rows[i].m)) continue; const a = rows[i - 1].pts[j], q = rows[i].pts[j]; if (!a || !q) continue; held++; const v = q[0] - a[0]; if (Math.abs(v) > 2e-4) { if (prev && Math.sign(v) !== prev) flips++; prev = Math.sign(v); } }
  const part = { name, maxStep: +mx.toFixed(4), p90: +p90.toFixed(4), at: marks[iMax], flipsPerSec: +(flips / Math.max(1, held / 60)).toFixed(1) };
  out.parts.push(part);
  if (mx > 0.02 && mx > 8 * Math.max(p90, 1e-4)) out.fails.push(`${name} jumps ${part.maxStep} in one frame at ${part.at} (p90 ${part.p90})`);
  if (part.flipsPerSec > 6) out.fails.push(`${name} trembles while the pointer is still (${part.flipsPerSec} reversals a second)`);
});
if (drops) out.fails.push(`the wake clock restarted ${drops} times while the pointer was on the door`);
if (opt('--out', '')) fs.writeFileSync(opt('--out', ''), JSON.stringify({ ...out, rows, names: W.names }));
console.log(JSON.stringify(out, null, 1));
process.exit(out.fails.length ? 1 : 0);
