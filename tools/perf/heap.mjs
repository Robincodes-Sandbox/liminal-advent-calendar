// node heap.mjs query: CDP sampling heap profile over the frame loop, top allocators and KB per frame
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1512, height: 945 }, deviceScaleFactor: 2 });
await p.goto(`${process.env.BASE || "https://liminal-advent-calendar.projects.localhost/"}${process.argv[2]}`);
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await p.waitForTimeout(5000);
const c = await p.context().newCDPSession(p);
await c.send('HeapProfiler.enable');
await c.send('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
const f0 = await p.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(); const f = () => (++n < 300 ? requestAnimationFrame(f) : ok(n)); requestAnimationFrame(f); }));
const { profile } = await c.send('HeapProfiler.stopSampling');
const agg = new Map(); let total = 0;
const walk = (n, stack) => { const self = n.selfSize; total += self; const fr = n.callFrame; const key = `${fr.functionName || '(anon)'} ${fr.url.split('/').slice(-2).join('/')}:${fr.lineNumber + 1}`; const parent = stack.slice(-3).join(' < '); if (self) { const k = key + '   <- ' + parent; agg.set(k, (agg.get(k) || 0) + self); } for (const ch of n.children) walk(ch, [...stack, `${fr.functionName || 'anon'}:${fr.lineNumber + 1}`]); };
walk(profile.head, []);
console.log('KB per frame', (total / 1024 / f0).toFixed(1));
for (const [k, v] of [...agg].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log((v / 1024 / f0).toFixed(1).padStart(6), k.slice(0, 200));
await b.close();
