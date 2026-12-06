// The landing gate for one door, in the real page: does it present, settle, wake, replay and open with the rest,
// with nothing in the console, and what does it look like at every beat?
//   node tools/gate.mjs DAY [--mode desk|portrait|webgl] [--out DIR] [--url BASE] [--query "decide=D3:alt"] [--step 0.6] [--no-openall]
// Writes DIR/dayNN/MODE-tSS.S.jpg (a frame every --step seconds of the horror's own clock until it is static),
// MODE-hover.jpg, MODE-replay.jpg, MODE-openall.jpg, sheets of nine frames (MODE-sheet-N.jpg) and MODE.json.
// Prints one line of JSON. Exit code 1 when anything fails. DIR defaults to tools/gate-out (not committed).
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const day = +args[0];
if (!(day >= 1 && day <= 24)) { console.error('usage: node tools/gate.mjs DAY [--mode desk|portrait|webgl] [--out DIR] [--url BASE] [--query Q] [--step S]'); process.exit(2); }
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const mode = opt('--mode', 'desk'), step = +opt('--step', 0.6), q = opt('--query', '');
const base = opt('--url', 'https://liminal-advent-calendar.projects.localhost/');
const dir = `${opt('--out', 'tools/gate-out')}/day${String(day).padStart(2, '0')}`;
fs.mkdirSync(dir, { recursive: true });
for (const f of fs.readdirSync(dir)) if (f.startsWith(mode + '-') || f === mode + '.json') fs.rmSync(`${dir}/${f}`);
const [W, H] = mode === 'portrait' ? [520, 900] : [1400, 900];
const query = ['reset', 'all', mode === 'portrait' ? 'portrait' : '', mode === 'webgl' ? 'webgl' : '', q].filter(Boolean).join('&');

const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const errs = [];
const page = async () => {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/CopyExternalImageToTexture/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 240)); });
  await p.goto(`${base}?${query}`, { waitUntil: 'load' });
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
  await p.waitForTimeout(800);
  return p;
};
const shot = (p, name) => p.screenshot({ path: `${dir}/${mode}-${name}.jpg`, type: 'jpeg', quality: 70 });
const st = (p) => p.evaluate((d) => window.__advent.state().find((r) => r.day === d) || null, day);
const at = (p) => p.evaluate((d) => {
  const A = window.__advent, D = A.doors.get(d), cal = A.lights.lamp.parent;
  const v = cal.localToWorld(new A.lights.lamp.position.constructor(D.hole.x, D.hole.y, 0)).project(A.camera);
  return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
}, day);
const out = { day, mode, fails: [] };
const fail = (s) => out.fails.push(s);

// 1. the presentation: a frame every `step` seconds of the horror's clock, and the longest frames on the way
let p = await page();
out.backend = await p.evaluate(() => window.__advent.backend());
await p.evaluate(() => {
  const g = (window.__gate = { last: performance.now(), long: [] });
  const tick = () => {
    const n = performance.now(), d = n - g.last; g.last = n;
    if (d > 120) { const r = window.__advent.state().find((x) => x.phase !== 'closed'); g.long.push(`${Math.round(d)}ms ${r ? r.phase + '@' + (+r.t).toFixed(1) : 'before'}`); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await p.evaluate((d) => window.__advent.open(d), day);
const frames = [];
for (let i = 0; i < 60; i++) {
  const s = 0.3 + i * step;
  const ok = await p.waitForFunction(([d, s]) => { const r = window.__advent.state().find((x) => x.day === d); return r && (r.phase === 'static' || (r.t >= s && r.ready)); }, [day, s], { timeout: 60000, polling: 16 }).then(() => true, () => false);
  if (!ok) { fail(`stuck before t=${s.toFixed(1)}: ${JSON.stringify(await st(p))}`); break; }
  const x = await st(p);
  if (x.phase === 'static') break;
  const name = `t${s.toFixed(1).padStart(4, '0')}`;
  await shot(p, name); frames.push(name);
}
await p.waitForFunction((d) => window.__advent.state().find((x) => x.day === d)?.phase === 'static', day, { timeout: 60000 }).catch(() => fail('never reached static'));
await p.waitForTimeout(1500);
await shot(p, 'static'); frames.push('static');
out.presented = frames.length - 1;
out.after = await st(p);
out.longFrames = await p.evaluate(() => window.__gate.long.splice(0));
if (!out.after || out.after.phase !== 'static' || !out.after.ready) fail('not static and ready after presenting');

// 2. hover: the real mouse over the open door after a spell away, then away again
const c = await at(p);
await p.mouse.move(20, 20); await p.waitForTimeout(600);
await p.mouse.move(c.x, c.y, { steps: 12 });
const wakes = [];
for (let i = 0; i < 12; i++) { await p.waitForTimeout(150); wakes.push((await st(p)).wake); }
await shot(p, 'hover'); frames.push('hover');
out.wake = Math.max(...wakes.map(Number).filter((n) => n === n), 0);
if (!(out.wake > 0.2)) fail(`hover does not wake it (max ${out.wake})`);
await p.mouse.move(20, 20);
await p.waitForFunction((d) => !(+window.__advent.state().find((x) => x.day === d)?.wake > 0.01), day, { timeout: 30000 }).catch(() => fail('does not fall asleep after the pointer leaves'));

// 3. replay: click the open door, and it presents again and settles again
await p.mouse.click(c.x, c.y);
await p.waitForTimeout(1500);
const r1 = await st(p);
await shot(p, 'replay'); frames.push('replay');
out.replay = r1.phase;
if (r1.phase === 'static') fail('a click on the open door does not replay it');
await p.waitForFunction((d) => window.__advent.state().find((x) => x.day === d)?.phase === 'static', day, { timeout: 60000 }).catch(() => fail('replay never reached static'));
out.longFrames.push(...await p.evaluate(() => window.__gate.long.splice(0)));
await p.close();

// 4. Open all in a fresh page (--no-openall skips it: the sweep does it once for all the days)
if (!args.includes('--no-openall')) {
p = await page();
await p.click('#openall');
await p.waitForFunction(() => { const s = window.__advent.state(); return s.length >= 23 && s.every((r) => r.phase === 'static' || r.phase === 'closed'); }, null, { timeout: 120000 }).catch(() => fail('Open all never settled'));
await p.waitForTimeout(1500);
await shot(p, 'openall');
const mine = await st(p);
if (!mine || mine.phase !== 'static' || !mine.ready) fail(`after Open all: ${JSON.stringify(mine)}`);
out.openall = await p.evaluate(() => window.__advent.state().filter((r) => r.phase !== 'static' || !r.ready).map((r) => `${r.day}:${r.phase}${r.ready ? '' : '!'}`));
out.frameTimes = await p.evaluate(() => window.__advent.frames());
await p.close();
}
await b.close();

out.errors = [...new Set(errs)];
if (out.errors.length) fail(`${out.errors.length} console errors or warnings`);
// long frames are reported, not failed: a loaded machine makes them, so read them against the other days

// sheets of nine frames, for looking at
const tile = mode === 'portrait' ? ['-tile', '6x', '-geometry', '347x600+2+2'] : ['-tile', '3x', '-geometry', '700x450+2+2'];
const per = mode === 'portrait' ? 12 : 9;
try {
  for (let i = 0; i * per < frames.length; i++) {
    execFileSync('montage', [...frames.slice(i * per, i * per + per).map((n) => `${dir}/${mode}-${n}.jpg`), ...tile, '-background', '#111', '-font', '/System/Library/Fonts/Helvetica.ttc', '-quality', '78', `${dir}/${mode}-sheet-${i + 1}.jpg`]);
  }
  out.sheets = Math.ceil(frames.length / per);
} catch (e) { out.sheets = 0; }
fs.writeFileSync(`${dir}/${mode}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
process.exit(out.fails.length ? 1 : 0);
