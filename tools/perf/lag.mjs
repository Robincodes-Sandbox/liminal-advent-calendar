// node lag.mjs reps "label=query[|path=file,...]" ...: torch response on screen: frames for the lit patch to follow a pointer jump
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { readFileSync } from 'fs';
const [, , reps = '2', ...cfgs] = process.argv;
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const conf = cfgs.map((c) => { const [label, rest] = c.split(/=(.*)/s); const [query, ovr] = rest.split('|'); return { label, query, ovr: ovr ? ovr.split(',').map((x) => x.split('=')) : [] }; });
const out = {};
for (let r = 0; r < +reps; r++) for (const c of conf) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  for (const [k, f] of c.ovr) await p.route(new RegExp('/js/' + k.replace(/[./]/g, (x) => '\\' + x) + '(\\?.*)?$'), (rt) => rt.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(f, 'utf8') }));
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${process.env.BASE || "https://liminal-advent-calendar.projects.localhost/"}${c.query}`);
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
  await p.evaluate(() => { window.__lighthouse?.at(4.5); window.__elders?.freeze?.(0); });
  const A = [560, 470], B = [880, 470];
  for (const dir of [[A, B], [B, A]]) {
    await p.mouse.move(...dir[0]); await p.waitForTimeout(2500);
    await p.evaluate(([P, Q]) => {
      const cv = document.querySelector('canvas#scene'); const k = cv.width / innerWidth;
      const c2 = document.createElement('canvas'); c2.width = 64; c2.height = 32; const g = c2.getContext('2d', { willReadFrequently: true });
      const lum = (x0) => { const d = g.getImageData(x0, 0, 32, 32).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return s / (d.length / 4); };
      const pipe = __advent.pipe, orig = pipe.render.bind(pipe); window.__rec = [];
      pipe.render = () => { orig(); g.drawImage(cv, (P[0] - 24) * k, (P[1] - 24) * k, 48 * k, 48 * k, 0, 0, 32, 32); g.drawImage(cv, (Q[0] - 24) * k, (Q[1] - 24) * k, 48 * k, 48 * k, 32, 0, 32, 32); __rec.push([performance.now(), lum(0), lum(32)]); if (__rec.length > 200) pipe.render = orig; };
    }, dir);
    await p.waitForTimeout(400);
    const t0 = await p.evaluate(() => performance.now());
    await p.mouse.move(...dir[1]);
    await p.waitForTimeout(3200);
    const m = await p.evaluate((t0) => {
      const R = __rec; const pre = R.filter((x) => x[0] < t0), post = R.filter((x) => x[0] >= t0);
      const avg = (a, i) => a.reduce((s, x) => s + x[i], 0) / a.length;
      const res = {};
      for (const [name, i] of [['leave', 1], ['arrive', 2]]) {
        const v0 = avg(pre.slice(-8), i), v1 = avg(post.slice(-15), i), span = v1 - v0;
        const f50 = post.findIndex((x) => (x[i] - v0) / span >= 0.5), f90 = post.findIndex((x) => (x[i] - v0) / span >= 0.9);
        res[name] = { from: +v0.toFixed(1), to: +v1.toFixed(1), f50, f90, ms90: f90 >= 0 ? Math.round(post[f90][0] - t0) : null };
      }
      res.frameMs = +((post.at(-1)[0] - post[0][0]) / (post.length - 1)).toFixed(1);
      return res;
    }, t0);
    (out[c.label] ||= []).push(m);
  }
  if (errs.length) console.log(c.label, errs.slice(0, 2));
  await p.close();
}
for (const [k, v] of Object.entries(out)) {
  const f = (n, key) => v.map((x) => x[n][key]).join(',');
  console.log(k.padEnd(10), 'arrive f50', f('arrive', 'f50'), 'f90', f('arrive', 'f90'), 'ms90', f('arrive', 'ms90'), '| leave f50', f('leave', 'f50'), 'f90', f('leave', 'f90'), 'ms90', f('leave', 'ms90'), '| frameMs', v.map((x) => x.frameMs).join(','), '| span', v.map((x) => `${x.arrive.from}->${x.arrive.to}`).join(' '));
}
await b.close();
