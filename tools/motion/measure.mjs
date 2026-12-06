// Measures what the motion lab needs from the real scene, per day, and writes public/lab/days.json:
//   node tools/motion/measure.mjs 1 2 3
// For each day: the cavity (horror units), presentFor, the folded door's box over the horror's clock
// (kit.fold, so keepOut and the hinge-side contact match the scene), and the camera as the opened
// door is seen, in the door's horror units (so the lab's fixed camera has the scene's angle), and the
// calendar's outer box in the same units (kit.calendar, for an entity that rises past its edges).
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const days = process.argv.slice(2).map(Number).filter((d) => d >= 1 && d <= 24);
const base = process.env.MOTION_BASE || 'https://liminal-advent-calendar.projects.localhost/';
const file = path.join(path.dirname(new URL(import.meta.url).pathname), '../../public/lab/days.json');
const store = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
for (const day of days) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${base}?reset&all&still`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  // the camera: let the real loop open the door and frame it
  await page.evaluate((day) => window.__advent.open(day), day);
  await page.waitForTimeout(3500);
  const cam = await page.evaluate((day) => {
    const A = window.__advent, d = A.doors.get(day), c = A.camera;
    const P = c.position.clone(), F = c.position.clone().add(c.getWorldDirection(c.position.clone()).multiplyScalar(5));
    d.anchor.worldToLocal(P); d.anchor.worldToLocal(F);
    const r = (v) => [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)];
    return { position: r(P), target: r(F), fov: c.fov };
  }, day);
  await page.close();
  // the fold: step the director by hand from the first frame, as tools/clip.mjs does
  const page2 = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page2.goto(`${base}?reset&all&still`, { waitUntil: 'load' });
  await page2.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  const run = await page2.evaluate(async (day) => {
    const A = window.__advent, dir = A.director;
    const step = dir.update; dir.update = () => {}; dir.gaze = () => null;
    await dir.open(day);
    const r = dir.runtimeFor(day);
    const fold = [];
    let n = 0;
    while (!r.frozen && n < 4000) {
      step(1 / 60); n++;
      if (r.t >= 0) fold.push([+r.t.toFixed(4), ...['x0', 'x1', 'z0', 'z1'].map((k) => +r.foldBox[k].toFixed(4))]);
    }
    const c = r.kit.calendar ? r.kit.calendar() : null;
    return { cavity: r.kit.cavity, presentFor: r.presentFor, name: r.module.name, fold, calendar: c && Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +v.toFixed(4)])) };
  }, day);
  await page2.close();
  // keep the fold only where it changes, plus the last
  const fold = run.fold.filter((f, i, a) => i === 0 || i === a.length - 1 || f.slice(1).some((v, k) => v !== a[i - 1][k + 1]));
  store[day] = { name: run.name, presentFor: run.presentFor, cavity: run.cavity, camera: cam, calendar: run.calendar, fold };
  console.log(`day ${day}: ${run.name}, presentFor ${run.presentFor}, fold keys ${fold.length}, camera ${JSON.stringify(cam)}`);
}
await browser.close();
fs.writeFileSync(file, JSON.stringify(store, null, 1) + '\n');
console.log('wrote', file);
