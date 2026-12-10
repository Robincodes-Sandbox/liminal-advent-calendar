// node tools/perf/load.mjs [fresh|back] [seconds] : a phone's first load, measured from navigation.
// fresh: nothing opened before. back: a returning visitor with OPENED (default 1-9) saved.
// Reports when main.js is ready (the loader fades out from then), frame times and long tasks after it in one-second bins, and when each
// saved door is first seen open (a door that pops open after the loader is the bug this checks for).
// env CPU=4 slows the CPU that many times (a phone), BASE, VW, VH, DSF (phone viewport by default), Q (extra query, e.g. "&webgl"), OPENED ("1,2,3").
// Run under the Chrome lock: lockf -k /tmp/liminal-chrome.lock nice -n 15 node tools/perf/load.mjs back
import { readFileSync } from 'fs';
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const [, , state = 'fresh', secs = '15'] = process.argv;
const BASE = process.env.BASE || 'https://liminal-advent-calendar.projects.localhost/';
const opened = (process.env.OPENED || '1,2,3,4,5,6,7,8,9').split(',').map(Number);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 390), height: +(process.env.VH || 844) }, deviceScaleFactor: +(process.env.DSF || 3), isMobile: true, hasTouch: true });
const p = await ctx.newPage();
await p.addInitScript((days) => {
  localStorage.setItem('liminal-advent:opened', JSON.stringify(days));
  window.__lt = []; window.__ft = []; window.__seen = {};
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  let last = 0;
  const f = (t) => {
    if (document.body?.classList.contains('ready')) {
      if (last) __ft.push([t, t - last]);
      last = t;
      const s = window.__advent?.state?.();
      if (s) for (const d of s.doors || s) if (d.phase !== 'closed' && d.door > 0.97 && !(d.day in __seen)) __seen[d.day] = t;
    }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}, state === 'back' ? opened : []);
if (process.env.CPU) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
// ROUTE="calendar/doors.js=/tmp/doors.js,..." serves a local copy in place of a module, to compare a change
for (const [k, f] of (process.env.ROUTE || '').split(',').filter(Boolean).map((x) => x.split('='))) await p.route(new RegExp('/js/' + k.replace(/[./]/g, (x) => '\\' + x) + '(\\?.*)?$'), (rt) => rt.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(f, 'utf8') }));
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(BASE + '?nosound' + (process.env.Q || ''));
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 180000 });
const ready = await p.evaluate(() => performance.now());
await p.waitForTimeout(+secs * 1000);
const r = await p.evaluate(() => ({ lt: __lt, ft: __ft, seen: __seen, backend: __advent.backend(), tier: __advent.tier(), prep: window.__prep || [] }));
console.log(`${state}  backend ${r.backend} tier ${r.tier}  main.js ready at ${(ready / 1000).toFixed(2)} s (the loader fades from about 0.5 s later)`);
console.log('long tasks before it:', r.lt.filter((x) => x[0] < ready).length, 'summing', Math.round(r.lt.filter((x) => x[0] < ready).reduce((s, x) => s + x[1], 0)), 'ms');
const n = Math.ceil(+secs);
for (let i = 0; i < n; i++) {
  const a = ready + i * 1000, z = a + 1000;
  const fr = r.ft.filter((x) => x[0] >= a && x[0] < z).map((x) => x[1]);
  const lt = r.lt.filter((x) => x[0] >= a && x[0] < z);
  const worst = fr.length ? Math.max(...fr) : 0;
  console.log(`  +${String(i).padStart(2)} s  frames ${String(fr.length).padStart(3)}  worst ${worst.toFixed(0).padStart(4)} ms  over 50: ${fr.filter((x) => x > 50).length}  long tasks ${lt.map((x) => Math.round(x[1])).join(',')}`);
}
const seen = Object.entries(r.seen).map(([d, t]) => `${d}@${((t - ready) / 1000).toFixed(2)}`);
console.log('doors first seen open (s after main.js ready):', seen.join(' ') || 'none');
if (r.prep.length) console.log('door builds (ms main thread, compile wall):', r.prep.map((x) => `${x.day}: interior ${x.interior} build ${x.build} compile ${x.compile}`).join(' | '));
if (errs.length) console.log('errors', errs.slice(0, 3));
await b.close();
