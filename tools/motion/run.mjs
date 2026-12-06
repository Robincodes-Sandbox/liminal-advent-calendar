// One iteration of a horror's motion, recorded and measured (docs/MOTION.md, "The motion lab"):
//   node tools/motion/run.mjs DAY NAME [--no-video] [--no-scene]
// Writes tools/motion/out/dayNN/NAME/:
//   data.json            every part's probes on every frame (the lab's sweep, 60 fps, fixed clock)
//   report.md, .json     the standards, pass or fail, and the numbers (analyse.mjs)
//   lab-1x.mp4, lab-0.5x.mp4      the horror on its own, at real time and half speed
//   scene-1x.mp4, scene-0.5x.mp4  the same door opened in the calendar, stepped a frame at a time
//   sheet.png            a frame sheet of the lab view
// and rebuilds tools/motion/out/dayNN/index.html, every iteration side by side.
// out/ is not committed: it is the before and after record on this machine.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { analyse, markdown } from './analyse.mjs';

const args = process.argv.slice(2);
const day = +args[0], name = args[1];
if (!(day >= 1 && day <= 24) || !name) { console.error('usage: node tools/motion/run.mjs DAY NAME [--no-video] [--no-scene]'); process.exit(2); }
const video = !args.includes('--no-video'), sceneToo = video && !args.includes('--no-scene');
const base = process.env.MOTION_BASE || 'https://liminal-advent-calendar.projects.localhost/';   // MOTION_BASE: another server, e.g. a worktree
const extra = process.env.MOTION_QUERY ? `&${process.env.MOTION_QUERY}` : '';   // MOTION_QUERY: more URL parameters, e.g. decide=D11:alt
const here = path.dirname(new URL(import.meta.url).pathname);
const dayDir = path.join(here, 'out', `day${String(day).padStart(2, '0')}`), dir = path.join(dayDir, name);
fs.mkdirSync(dir, { recursive: true });
const tmp = fs.mkdtempSync('/tmp/motion-frames-');

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const errors = [];
const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); }); };

/* ---- the lab: data, and the isolated video ---- */
const lab = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
watch(lab);
await lab.goto(`${base}lab/motion.html?day=${day}${extra}`, { waitUntil: 'load' });
await lab.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
const data = await lab.evaluate(() => window.__lab.data);
fs.writeFileSync(path.join(dir, 'data.json'), JSON.stringify(data));
const report = analyse(data);
fs.writeFileSync(path.join(dir, 'report.md'), markdown(report));
fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 1));
console.log(markdown(report));

const encode = (pattern, fps, out) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', pattern, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', out]);
if (video) {
  const labDir = path.join(tmp, 'lab'); fs.mkdirSync(labDir);
  for (let i = 0; i < data.frames; i++) {
    const url = await lab.evaluate((i) => { window.__lab.show(i, { onion: 0 }); return window.__lab.png(); }, i);
    fs.writeFileSync(path.join(labDir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  encode(path.join(labDir, 'f%04d.png'), 60, path.join(dir, 'lab-1x.mp4'));
  encode(path.join(labDir, 'f%04d.png'), 30, path.join(dir, 'lab-0.5x.mp4'));
  // the sheet: 16 frames across the performance, labelled with their time
  const picks = Array.from({ length: 16 }, (_, k) => Math.round((k / 15) * (data.frames - 1)));
  // magick exits 1 on a missing label font and still writes the sheet
  try { execFileSync('magick', ['montage', ...picks.flatMap((i) => ['-label', `${(i / 60).toFixed(2)} s`, path.join(labDir, `f${String(i).padStart(4, '0')}.png`)]),
    '-tile', '8x2', '-geometry', '260x260+4+4', '-pointsize', '14', path.join(dir, 'sheet.png')], { stdio: 'ignore' }); } catch (e) { if (!fs.existsSync(path.join(dir, 'sheet.png'))) throw e; }
}
await lab.close();

/* ---- the scene: the real calendar, the director stepped one frame per capture ---- */
if (sceneToo) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  watch(page);
  await page.goto(`${base}?reset&all&still${extra}`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  await page.evaluate(async (day) => {
    const A = window.__advent, d = A.director, step = d.update;
    window.__step = 0;
    d.update = () => { if (window.__step > 0) { window.__step--; step(1 / 60); } else step(0); };
    await d.open(day);
  }, day);
  const frame = () => page.evaluate(() => new Promise((res) => { window.__step = 1; requestAnimationFrame(() => requestAnimationFrame(res)); }));
  // run the door's held beat and fold until the horror is 0.3 s from its first frame
  let st = await page.evaluate((day) => window.__advent.state().find((r) => r.day === day), day);
  while (st.t < -0.3) { await frame(); st = await page.evaluate((day) => window.__advent.state().find((r) => r.day === day), day); }
  await page.waitForTimeout(1800);   // the camera finishes leaning in (it runs on the wall clock)
  const crop = await page.evaluate((day) => {
    const A = window.__advent, d = A.doors.get(day), c = A.camera, V = c.position.constructor;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]]) {
      const v = new V(x, y, 0); d.anchor.localToWorld(v); v.project(c);
      const px = (v.x + 1) / 2 * innerWidth, py = (1 - v.y) / 2 * innerHeight;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const s = Math.max(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const x = Math.max(0, Math.round(cx - s / 2)), y = Math.max(0, Math.round(cy - s / 2));
    return { x, y, width: Math.min(innerWidth - x, Math.round(s)), height: Math.min(innerHeight - y, Math.round(s)) };
  }, day);
  const sceneDir = path.join(tmp, 'scene'); fs.mkdirSync(sceneDir);
  let n = 0;
  for (; n < 1000; n++) {
    await page.screenshot({ path: path.join(sceneDir, `f${String(n).padStart(4, '0')}.png`), clip: crop });
    st = await page.evaluate((day) => window.__advent.state().find((r) => r.day === day), day);
    if (st.frozen) break;
    await frame();
  }
  encode(path.join(sceneDir, 'f%04d.png'), 60, path.join(dir, 'scene-1x.mp4'));
  encode(path.join(sceneDir, 'f%04d.png'), 30, path.join(dir, 'scene-0.5x.mp4'));
  await page.close();
}
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
if (errors.length) console.log('page errors:', errors.slice(0, 8));

/* ---- the comparison page for this day ---- */
const iters = fs.readdirSync(dayDir).filter((f) => fs.existsSync(path.join(dayDir, f, 'report.json'))).sort();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const cells = iters.map((it) => {
  const r = JSON.parse(fs.readFileSync(path.join(dayDir, it, 'report.json'), 'utf8'));
  const vid = (f) => (fs.existsSync(path.join(dayDir, it, f)) ? `<video src="${it}/${f}" controls loop muted playsinline></video>` : '');
  return `<section><h2>${esc(it)}: ${r.passed} of ${r.total} pass</h2>
<h3>On its own, real time</h3>${vid('lab-1x.mp4')}<h3>On its own, half speed</h3>${vid('lab-0.5x.mp4')}
<h3>In the scene, real time</h3>${vid('scene-1x.mp4')}<h3>In the scene, half speed</h3>${vid('scene-0.5x.mp4')}
${fs.existsSync(path.join(dayDir, it, 'sheet.png')) ? `<h3>Frame sheet</h3><img src="${it}/sheet.png" alt="">` : ''}
<h3>Standards</h3><pre>${esc(fs.readFileSync(path.join(dayDir, it, 'report.md'), 'utf8'))}</pre></section>`;
});
fs.writeFileSync(path.join(dayDir, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Day ${day} motion, every iteration</title>
<style>body{font:14px/1.4 system-ui;margin:16px;background:#ecebe7}main{display:flex;gap:16px;overflow-x:auto}section{flex:0 0 520px}video,img{width:100%;background:#000}pre{white-space:pre-wrap;font-size:11px}h2{font-size:16px}h3{font-size:13px;margin:10px 0 4px}</style>
<h1>Day ${day} motion, every iteration side by side</h1><main>${cells.join('\n')}</main>`);
console.log(`file://${dir}/`);
console.log(`file://${path.join(dayDir, 'index.html')}`);
