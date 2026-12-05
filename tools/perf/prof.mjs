// node prof.mjs [query] [seconds]: frame time, GPU per pass, draw calls, long tasks, heap churn, CPU self-time
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { readFileSync, existsSync } from 'fs';
const [, , query = '?reset&all&still', secs = '8'] = process.argv;
const OVR = process.env.OVR ? JSON.parse(process.env.OVR) : {}; // { "render/pipeline.js": "/tmp/x.js" }
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
// PHONE=1: a phone in portrait (390 x 844 at DSF 3, touch, coarse pointer) with the CPU throttled THROTTLE times (4)
const PHONE = !!process.env.PHONE;
const p = PHONE
  ? await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  : await b.newPage({ viewport: { width: +(process.env.VW || 1440), height: +(process.env.VH || 900) }, deviceScaleFactor: +(process.env.DSF || 1) });
if (PHONE) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +(process.env.THROTTLE || 4) });
// OPEN=all: every door already opened (localStorage), as a returning visitor with ?all sees it
if (process.env.OPEN === 'all') await p.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('liminal-advent:opened', JSON.stringify(Array.from({ length: 24 }, (_, i) => i + 1))); sessionStorage.setItem('seeded', '1'); } });
await p.route(/\/js\/main\.js(\?.*)?$/, async (r) => {
  const res = await r.fetch(); let body = await res.text();
  body = body.replace('antialias: false,', 'antialias: false, trackTimestamp: true,');
  body = body.replace("window.__advent = {", "window.__advent = { renderer,");
  r.fulfill({ status: 200, contentType: 'text/javascript', body });
});
for (const [k, f] of Object.entries(OVR)) await p.route(new RegExp('/js/' + k.replace(/[./]/g, (c) => '\\' + c) + '(\\?.*)?$'), (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(f, 'utf8') }));
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
await p.goto(`${process.env.BASE || "https://liminal-advent-calendar.projects.localhost/"}${query}`);
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await p.waitForTimeout(6000);
const cdp = await p.context().newCDPSession(p);
await p.evaluate((secs) => {
  const R = __advent.renderer; const A = window.__P = { dt: [], cpu: [], gpu: [], pass: {}, calls: [], tris: [], frameCalls: [], long: [], heap: [] };
  const labels = new Map();
  const ins = R.inspector; const br = ins.beginRender.bind(ins);
  ins.beginRender = (uid, scene, camera, rt) => { labels.set(uid.replace(/:f\d+$/, ''), (rt?.texture?.name || rt?.name || (rt ? 'rt' + (rt.texture?.isDepthTexture ? 'D' : '') + rt.width + 'x' + rt.height : 'canvas')) + (camera?.isOrthographicCamera ? '/ortho' : camera?.isPerspectiveCamera ? '/persp' : '')); return br(uid, scene, camera, rt); };
  const an = R._animation; const loop = an._animationLoop;
  an._animationLoop = (t, x) => { const s = performance.now(); loop(t, x); A.cpu.push(performance.now() - s);
    A.calls.push(R.info.render.drawCalls); A.tris.push(R.info.render.triangles); A.frameCalls.push(R.info.render.frameCalls);
    const pool = R.backend.timestampQueryPool?.render;
    R.resolveTimestampsAsync('render').then((v) => { if (v) A.gpu.push(v); if (pool?.timestamps) for (const [u, d] of pool.timestamps) { const k = labels.get(u.replace(/:f\d+$/, '')) || u.replace(/:f\d+$/, ''); (A.pass[k] ||= []).push(d); } });
  };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) A.long.push(Math.round(e.duration)); }).observe({ type: 'longtask' });
  let last = performance.now(); const t0 = last;
  (function f(now) { A.dt.push(now - last); last = now; if (performance.memory) A.heap.push(performance.memory.usedJSHeapSize); if (now - t0 < secs * 1000) requestAnimationFrame(f); else A.done = true; })(t0);
}, +secs);
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
await p.waitForFunction(() => window.__P.done, null, { timeout: 120000, polling: 500 });
const { profile } = await cdp.send('Profiler.stop');
await p.waitForTimeout(300);
const r = await p.evaluate(() => {
  const A = window.__P; const q = (a, x) => { const s = [...a].sort((m, n) => m - n); return +(s[Math.floor(x * (s.length - 1))] || 0).toFixed(2); };
  const st = (a) => ({ n: a.length, p50: q(a, 0.5), p95: q(a, 0.95), p99: q(a, 0.99), max: q(a, 1) });
  const dt = A.dt.slice(2);
  let alloc = 0; for (let i = 1; i < A.heap.length; i++) { const d = A.heap[i] - A.heap[i - 1]; if (d > 0) alloc += d; }
  const passes = Object.fromEntries(Object.entries(A.pass).map(([k, v]) => [k, q(v, 0.5)]).sort((a, b) => b[1] - a[1]));
  return { tier: __advent.tier(), tierLog: __advent.tierLog(), frame: st(dt), over25: dt.filter((x) => x > 25).length, over50: dt.filter((x) => x > 50).length,
    loopCpu: st(A.cpu), gpu: st(A.gpu), drawCalls: q(A.calls, 0.5), tris: q(A.tris, 0.5), renderCallsPerFrame: q(A.frameCalls, 0.5), passes, passCount: Object.keys(passes).length,
    longTasks: A.long, heapAllocKBperFrame: +(alloc / 1024 / dt.length).toFixed(1), pixelRatio: __advent.renderer.getPixelRatio(), dpr: devicePixelRatio,
    progs: __advent.renderer.info.memory?.programs, textures: __advent.renderer.info.memory?.textures, geometries: __advent.renderer.info.memory?.geometries };
});
// CPU self time per function
const byId = new Map(profile.nodes.map((n) => [n.id, n])); const self = new Map(); const dts = profile.timeDeltas; let total = 0;
profile.samples.forEach((id, i) => { const n = byId.get(id); const cf = n.callFrame; const k = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber + 1}`; const d = dts[i] / 1000; total += d; self.set(k, (self.get(k) || 0) + d); });
const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${(100 * v / total).toFixed(1).padStart(5)}% ${k}`);
console.log(JSON.stringify(r, null, 1)); console.log('CPU self time top (of', total.toFixed(0), 'ms):\n' + top.join('\n')); if (errs.length) console.log('errors', errs.slice(0, 5));
await b.close();
