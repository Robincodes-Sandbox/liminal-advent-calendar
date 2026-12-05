// node tools/perf/shadow-ab.mjs [query]: a phone (390 x 844, DSF 3, touch, CPU throttled THROTTLE times, 4) with every
// door open; in one page, alternating 3 s blocks, the key light's shadow redrawn every frame (every),
// on main.js's cadence (as-is) and never (never). Prints loop CPU and render objects per frame for each block.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await p.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('liminal-advent:opened', JSON.stringify(Array.from({ length: 24 }, (_, i) => i + 1))); sessionStorage.setItem('seeded', '1'); } });
await p.route(/\/js\/main\.js(\?.*)?$/, async (r) => { const res = await r.fetch(); const body = (await res.text()).replace("window.__advent = {", "window.__advent = { renderer,"); r.fulfill({ status: 200, contentType: 'text/javascript', body }); });
await p.goto((process.env.BASE || 'https://liminal-advent-calendar.projects.localhost/') + (process.argv[2] || '?all&idlefps=0&tier=low'));
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await p.waitForTimeout(6000);
const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.THROTTLE || 4) });
const r = await p.evaluate(async () => {
  const A = __advent, R = A.renderer || A.pipe.renderer; const an = R._animation, loop = an._animationLoop;
  let objs = 0; const ro = R._renderObjectDirect.bind(R); R._renderObjectDirect = (...a) => { objs++; return ro(...a); };
  let cur = null; an._animationLoop = (t, x) => { objs = 0; const s = performance.now(); loop(t, x); if (cur) { cur.cpu.push(performance.now() - s); cur.objs.push(objs); } };
  const med = (a) => { const s = [...a].sort((m, n) => m - n); return +s[s.length >> 1].toFixed(1); };
  const out = [];
  const sh = A.lights.key.shadow; let val = false, mode = 'as-is';
  Object.defineProperty(sh, 'needsUpdate', { get: () => mode === 'every' ? true : mode === 'never' ? false : val, set: (v) => { val = v; }, configurable: true });
  const modes = { every: () => { mode = 'every'; }, 'as-is': () => { mode = 'as-is'; }, never: () => { mode = 'never'; } };
  for (let round = 0; round < 3; round++) for (const [name, set] of Object.entries(modes)) {
    set(); await new Promise((r) => setTimeout(r, 800)); cur = { cpu: [], objs: [] };
    await new Promise((r) => setTimeout(r, 3000));
    out.push([name, "cpu p50", med(cur.cpu), "mean", +(cur.cpu.reduce((a, b) => a + b, 0) / cur.cpu.length).toFixed(1), "objs mean", Math.round(cur.objs.reduce((a, b) => a + b, 0) / cur.objs.length)]); cur = null;
  }
  mode = 'as-is'; return out;
});
for (const x of r) console.log(x.join(' '));
await b.close();
