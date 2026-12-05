// Frame crops of open doors. node tools/interiors/crops.mjs DAYS OUT-PREFIX [waitMs] [dx:dy]
// Opens the doors, waits, optionally swings the camera's home by dx, dy (an angled view), then writes
// OUT-full.png and OUT-dN.png (each door's opening and a margin) and lists console errors and warnings.
// NOHORROR=1 in the environment hides the horrors. sheet.py lays several runs out as one sheet.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const [, , daysArg, out, waitArg = '6000', yawArg = ''] = process.argv;
const days = daysArg.split(',').map(Number);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 300)));
await p.goto('https://liminal-advent-calendar.projects.localhost/?reset&all&still');
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
await p.waitForTimeout(1500);
for (const d of days) { await p.evaluate((d) => __advent.open(d), d); await p.waitForTimeout(400); }
await p.waitForTimeout(+waitArg);
if (yawArg) {
  const [dx, dy] = yawArg.split(':').map(Number);
  await p.evaluate(([dx, dy]) => { const h = __advent.camHome; h.set(h.x + dx, h.y + dy, h.z); }, [dx, dy]);
  await p.waitForTimeout(9000);
}
// NOHORROR=1 hides the horrors, to judge the interiors alone
if (process.env.NOHORROR) await p.evaluate((days) => { for (const d of days) __advent.doors.get(d).anchor.children.forEach((c) => { if (!c.userData.interior && !c.children.some((k) => k.userData.portal)) c.visible = false; }); }, days);
await p.screenshot({ path: `${out}-full.png` });
const rects = await p.evaluate((days) => days.map((d) => {
  const A = __advent, door = A.doors.get(d), v = new A.camera.position.constructor();
  const pts = [[-1, -1], [1, 1], [-1, 1], [1, -1]].map(([sx, sy]) => {
    v.set(door.hole.x + sx * door.hole.w * 0.75, door.hole.y + sy * door.hole.h * 0.75, 0);
    door.anchor.parent.localToWorld(v); v.project(A.camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  });
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  return { d, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}), days);
for (const r of rects) await p.screenshot({ path: `${out}-d${r.d}.png`, clip: { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.min(r.w, 1440 - r.x), height: Math.min(r.h, 900 - r.y) } });
console.log(JSON.stringify(await p.evaluate(() => __advent.state().filter((s) => s.phase !== 'closed').map((s) => [s.day, s.phase, s.name]))));
console.log('errors/warnings:', errs.length, [...new Set(errs)].slice(0, 20).join('\n'));
await b.close();
