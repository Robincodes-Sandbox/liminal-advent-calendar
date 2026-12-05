// node idle.mjs [state] [seconds]: what the page costs in real time while nothing is happening.
// States: all (every door open and at rest, ?all), first (a first visit, nothing opened), and either
// with "+mouse" (the pointer rests on the page, so the torch is lit) or "+hover" (the pointer rests
// on an open door, which wakes its horror). Samples main-thread busy time (CDP TaskDuration), the
// renderer and GPU processes' CPU time, frames drawn and rAF callbacks, over `seconds` of wall time.
// GPU=1 also turns on timestamp queries and sums GPU time per second (this adds a little CPU).
// env BASE (site), VW, VH, DSF (viewport), Q (extra query, e.g. "&tier=high"), SETTLE (s before sampling).
import { execSync } from 'child_process';
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const [, , stateArg = 'all', secs = '20'] = process.argv;
const [state, pose] = stateArg.split('+');
const BASE = process.env.BASE || 'https://liminal-advent-calendar.projects.localhost/';
const GPU = !!process.env.GPU;
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 1512), height: +(process.env.VH || 945) }, deviceScaleFactor: +(process.env.DSF || 2) });
const p = await ctx.newPage();
if (state === 'all') await p.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('liminal-advent:opened', JSON.stringify(Array.from({ length: 24 }, (_, i) => i + 1))); sessionStorage.setItem('seeded', '1'); } });
await p.route(/\/js\/main\.js(\?.*)?$/, async (r) => {
  const res = await r.fetch(); let body = await res.text();
  if (GPU) body = body.replace('antialias: false,', 'antialias: false, trackTimestamp: true,');
  body = body.replace('window.__advent = {', 'window.__advent = { renderer,');
  r.fulfill({ status: 200, contentType: 'text/javascript', body });
});
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
const q = (state === 'all' ? '?all' : '?reset') + (process.env.Q || '');
await p.goto(BASE + q);
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
if (pose === 'mouse') await p.mouse.move(120, 120);
if (pose === 'hover') {
  // the middle of an open door's opening
  const xy = await p.evaluate(() => {
    const A = __advent, v = new A.camera.position.constructor();
    A.doors.get(+(new URLSearchParams(location.search).get('hoverday') || 9)).anchor.getWorldPosition(v);
    v.project(A.camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  });
  await p.mouse.move(xy[0] - 30, xy[1] - 30); await p.mouse.move(xy[0], xy[1], { steps: 5 });
}
await p.waitForTimeout(+(process.env.SETTLE || 10) * 1000);
const cdp = await ctx.newCDPSession(p);
const bcdp = await b.newBrowserCDPSession();
await cdp.send('Performance.enable');
// CPU seconds per process type; macOS reports 0 for the GPU process over CDP, so ps reads it
const cpuOf = (pid) => { const t = execSync(`ps -o cputime= -p ${pid}`).toString().trim().split(':').map(Number); return t.reduce((a, x) => a * 60 + x, 0); };
const procs = async () => { const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo'); const o = {}; for (const x of processInfo) o[x.type] = (o[x.type] || 0) + (x.cpuTime || cpuOf(x.id)); return o; };
const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
await p.evaluate((GPU) => {
  const A = window.__I = { renders: 0, rafs: 0, gpu: 0, gpuN: 0, cpu: [], dt: [] };
  const pipe = __advent.pipe, render = pipe.render.bind(pipe), R = __advent.renderer;
  let last = 0;
  pipe.render = () => { const s = performance.now(); if (last) A.dt.push(s - last); last = s; A.renders++; render();
    if (GPU) R.resolveTimestampsAsync('render').then((v) => { if (v) { A.gpu += v; A.gpuN++; } }); };
  const an = R._animation, loop = an._animationLoop;
  an._animationLoop = (t, x) => { const s = performance.now(); A.rafs++; loop(t, x); A.cpu.push(performance.now() - s); };
}, GPU);
const m0 = await metric(), p0 = await procs(), w0 = Date.now();
await p.waitForTimeout(+secs * 1000);
const m1 = await metric(), p1 = await procs(), wall = (Date.now() - w0) / 1000;
const r = await p.evaluate(() => {
  const A = window.__I, qq = (a, x) => { const s = [...a].sort((m, n) => m - n); return +(s[Math.floor(x * (s.length - 1))] || 0).toFixed(2); };
  const drew = A.cpu.filter((x) => x > 0.3);
  return { renders: A.renders, rafs: A.rafs, gpuMsPerFrame: A.gpuN ? +(A.gpu / A.gpuN).toFixed(2) : null, gpuMsTotal: A.gpu,
    interval: { p50: qq(A.dt, 0.5), p95: qq(A.dt, 0.95) }, loopCpu: { p50: qq(drew, 0.5), p95: qq(drew, 0.95) },
    draws: __advent.renderer.info.render.drawCalls, tier: __advent.tier(), idle: __advent.idle?.() ?? null };
});
const out = {
  state: stateArg, q, wall: +wall.toFixed(1),
  mainBusyPct: +(100 * (m1.TaskDuration - m0.TaskDuration) / wall).toFixed(1),
  scriptPct: +(100 * (m1.ScriptDuration - m0.ScriptDuration) / wall).toFixed(1),
  rendererProcPct: +(100 * ((p1.renderer || 0) - (p0.renderer || 0)) / wall).toFixed(1),
  gpuProcPct: +(100 * ((p1.GPU || 0) - (p0.GPU || 0)) / wall).toFixed(1),
  fps: +(r.renders / wall).toFixed(1), rafPerSec: +(r.rafs / wall).toFixed(1),
  frameInterval: r.interval, loopCpuWhenDrawing: r.loopCpu, gpuMsPerFrame: r.gpuMsPerFrame,
  gpuBusyPct: r.gpuMsPerFrame === null ? null : +(100 * r.gpuMsTotal / 1000 / wall).toFixed(1),
  draws: r.draws, tier: r.tier, idle: r.idle,
};
console.log(JSON.stringify(out));
if (errs.length) console.log('errors', errs.slice(0, 5));
await b.close();
