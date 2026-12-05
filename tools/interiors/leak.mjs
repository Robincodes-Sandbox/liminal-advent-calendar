// Leak check for the beyond spaces. node tools/interiors/leak.mjs [out-prefix] [days]
// Opens days 1 to 3 and the given beyond doors (default 4,17), then views the calendar from the front,
// steep right, steep left and high. A second pass paints every portal mesh (userData.portal) pure
// magenta and counts magenta pixels inside each door's opening, within 3 px of its edge, and outside
// (leakcount.py). Outside and edge should be 0, give or take a stray colour match.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { writeFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const [, , out = '/tmp/lac-leak', daysArg = '4,17'] = process.argv;
const beyond = daysArg.split(',').map(Number);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 300)));
await p.goto('https://liminal-advent-calendar.projects.localhost/?reset&all&still&off=bloom,denoise,traa');
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
await p.waitForTimeout(1500);
for (const d of [...new Set([1, 2, 3, ...beyond])]) { await p.evaluate((d) => __advent.open(d), d); await p.waitForTimeout(400); }
await p.waitForTimeout(7000);
const views = [['front', 0, 0], ['right', 16, 5], ['left', -16, -5], ['high', 0, 14]];
const home = await p.evaluate(() => __advent.camHome.toArray());
const Q = {};
for (const paint of [false, true]) {
  if (paint) await p.evaluate(async (days) => {
    const T = await import('three/tsl');
    for (const n of days) __advent.doors.get(n).anchor.traverse((o) => {
      if (!o.userData.portal || o.material.userData.painted) return;
      o.material.colorNode = T.vec4(1, 0, 1, 1); o.material.mrtNode = null; o.material.needsUpdate = true; o.material.userData.painted = true;
    });
  }, beyond);
  for (const [name, dx, dy] of views) {
    await p.evaluate(([h, dx, dy]) => { __advent.camHome.set(h[0] + dx, h[1] + dy, h[2]); }, [home, dx, dy]);
    await p.waitForTimeout(2500);
    const file = `${out}-${name}${paint ? '-paint' : ''}.png`;
    await p.screenshot({ path: file });
    if (!paint) continue;
    Q[file] = await p.evaluate((days) => days.map((d) => {
      const A = __advent, door = A.doors.get(d), v = new A.camera.position.constructor();
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
        v.set(door.hole.x + sx * door.hole.w / 2, door.hole.y + sy * door.hole.h / 2, 0);
        door.anchor.parent.localToWorld(v); v.project(A.camera);
        return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
      });
    }), beyond);
  }
}
writeFileSync(`${out}-quads.json`, JSON.stringify(Q));
console.log('errors:', errs.length, errs.slice(0, 5).join('\n'));
await b.close();
process.stdout.write(execFileSync('python3', [fileURLToPath(new URL('leakcount.py', import.meta.url)), `${out}-quads.json`]));
