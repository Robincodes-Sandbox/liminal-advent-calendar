// Record the calendar opening doors on a timeline, frame by frame, with its sound rendered offline
// from the same frames.
//   node tools/video/record.mjs OUT [--w 1920] [--h 1080] [--presses 1.5,5.4,9.3,13.2,17.1] [--days 1,2,3,4,5] [--seconds 27] [--warm 1]
// The page runs on a virtual clock (an init script): once recording starts, performance.now, the
// animation frame and the AudioContext's currentTime all advance exactly 1/60 s per captured frame,
// however long a frame takes to draw and capture. Math.random is seeded, so a run repeats.
// The Nth door in --days (default 1, 2, 3...) is opened at the Nth press time, by the director, as the page's own click does;
// each horror is built and compiled before recording starts, so the press-to-fold timing is the
// page's own (MIN_HOLD), not the load time.
// Writes OUT/frames/f00000.png..., OUT/frames.json (per frame: clock, sound frame, door states,
// camera), OUT/tape.json (every sound call, the page's tape) and OUT/audio-full.wav (the tape rendered
// offline from its own start; frames.json's startAt is frame 0 on that clock, which cut.mjs trims to).
// BASE=http://127.0.0.1:8862/ points it at another server (a worktree); the default is the live site.
// Close-ups: --close 5:2.6,6:3 puts the camera on a door from its press (or from frame 0 for the first one, or
//   the --aim day), the view that many door heights tall (a wide door counts by its width); a third field,
//   5:2.6:0.3:1, lifts the aim by that many door heights and a fourth moves it right by that many door widths. The page's own camera move is replaced, not the site's code.
// A shut door tapped: --rattle 11@1.0,1.75,2.5 plays the locked knock on that door at those times, and
//   --locked FILE.json replaces the knock's moves (knocks.js LOCKED) for this recording only.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const out = args[0];
if (!out) { console.error('usage: node tools/video/record.mjs OUT [--w W] [--h H] [--presses s,s,...] [--seconds S] [--warm S]'); process.exit(2); }
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const W = +opt('--w', 1920), H = +opt('--h', 1080), FPS = 60;
const presses = opt('--presses', '1.5,5.4,9.3,13.2,17.1').split(',').filter(Boolean).map(Number);
const seconds = +opt('--seconds', 27), warm = +opt('--warm', 1);
const BASE = process.env.BASE || 'https://liminal-advent-calendar.projects.localhost/';
const close = new Map(opt('--close', '').split(',').filter(Boolean).map((e) => { const [d, m, dy, dx] = e.split(':').map(Number); return [d, { day: d, m, dy: dy || 0, dx: dx || 0 }]; }));
const aim = +opt('--aim', 0);
const [rDay, rTimes] = opt('--rattle', '@').split('@');
const rattles = new Set(rTimes ? rTimes.split(',').map((x) => Math.round(+x * FPS)) : []);
const locked = opt('--locked', '') ? JSON.parse(fs.readFileSync(opt('--locked'), 'utf8')) : null;
const frameDir = path.join(out, 'frames');
fs.rmSync(frameDir, { recursive: true, force: true });
fs.mkdirSync(frameDir, { recursive: true });

// The virtual clock. Free until enter(), then it moves only when step() is called.
const clockScript = () => {
  const realNow = performance.now.bind(performance), nativeRAF = window.requestAnimationFrame.bind(window), nativeCAF = window.cancelAnimationFrame.bind(window);
  let stepped = false, vt = 0, lastTs = 0, id = 1e6;
  const q = new Map();
  performance.now = () => (stepped ? vt : realNow());
  window.requestAnimationFrame = (cb) => {
    if (stepped) { q.set(++id, cb); return id; }
    // a frame asked for before the switch but drawn after it waits for the first step
    return nativeRAF((ts) => { if (stepped) q.set(++id, cb); else { lastTs = ts; cb(ts); } });
  };
  window.cancelAnimationFrame = (n) => { if (!q.delete(n)) nativeCAF(n); };
  // The page's AudioContext reads the virtual clock and never actually plays: it is held suspended at
  // its own time 0, so everything the engine schedules is in its future and nothing is clamped. Only
  // the tape matters here; it is rendered offline afterwards.
  const NativeAC = window.AudioContext;
  window.AudioContext = class extends NativeAC {
    constructor(o) { super(o); NativeAC.prototype.suspend.call(this); }
    get currentTime() { return performance.now() / 1000; }
    get state() { return 'running'; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
  };
  // seeded Math.random (mulberry32), so the lightning and anything else random repeats
  let s = 0x5eed1e55;
  Math.random = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__vclock = {
    enter() { vt = Math.max(lastTs, realNow() - 50); stepped = true; },
    step(ms) { vt += ms; const cbs = [...q.values()]; q.clear(); for (const cb of cbs) cb(vt); return cbs.length; },
    get stepped() { return stepped; },
  };
};

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.addInitScript(clockScript);
await page.goto(`${BASE}?reset&sound=on&soundlog&tier=high&idlefps=0&hdr=off`, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
await page.waitForFunction(() => window.__sound?.state().ctx === 'running', null, { timeout: 60000 });
// only the picture: no title, count, buttons or loader
await page.addStyleTag({ content: 'header,#count,#sound,#state,#doors,#live,#loader,#nogpu{display:none!important}' });
const backend = await page.evaluate(() => window.__advent.backend());
console.log('backend', backend);

// build and compile every horror that will open, before the clock is taken over
const days = opt('--days', '') ? opt('--days').split(',').map(Number) : presses.length ? presses.map((_, i) => i + 1) : [];
if (days.length !== presses.length) { console.error('--days and --presses need the same count'); process.exit(2); }
await page.evaluate(async (days) => {
  const d = window.__advent.director;
  for (const day of days) { d.prefetch(day, true); await d.runtimeFor(day).prepP; }
}, days);
if (locked) await page.evaluate(async (ev) => { const k = await import('/js/calendar/knocks.js'); k.LOCKED.length = 0; k.LOCKED.push(...ev); }, locked);
if (rDay) await page.evaluate(async (day) => { const d = window.__advent.director; d.prefetch(day, true); await d.runtimeFor(day).prepP; }, +rDay);
if (close.size || aim) {
  // the close-up camera: the page sets its camera and then calls camera.lookAt once a frame; that call is taken over
  await page.evaluate(() => {
    const A = window.__advent, cam = A.camera, orig = cam.lookAt.bind(cam), P = cam.position.clone();
    cam.lookAt = (...a) => {
      const c = window.__close;
      if (!c) return orig(...a);
      const d = A.doors.get(c.day);
      d.anchor.getWorldPosition(P);
      const span = Math.max(d.hole.h, d.hole.w * 0.6) * c.m;
      P.y += c.dy * d.hole.h;
      P.x += (c.dx || 0) * d.hole.w;
      cam.position.set(P.x, P.y, P.z + span / 2 / Math.tan((26 * Math.PI) / 360));
      orig(P);
    };
  });
  const first = close.get(aim) || close.get(days[0]) || (aim ? { day: aim, m: 3, dy: 0 } : null);
  if (first) await page.evaluate((c) => { window.__close = c; }, first);
}
// let the loader's fade, the sound's fade-in and any preloading finish
await page.waitForTimeout(6000);
await page.evaluate(() => window.__vclock.enter());
await page.waitForTimeout(200);

const step = () => page.evaluate((ms) => window.__vclock.step(ms), 1000 / FPS);
const sample = () => page.evaluate(() => {
  const A = window.__advent, c = A.camera.position;
  return {
    vt: performance.now(), sf: window.__sound.state().frame,
    cam: [c.x, c.y, c.z].map((x) => +x.toFixed(4)),
    doors: A.state().filter((s) => s.phase !== 'closed').map((s) => ({ day: s.day, phase: s.phase, t: +s.t.toFixed(4), door: +s.door.toFixed(4), frozen: s.frozen })),
  };
});
// warm-up: the clock settles into its steps before anything is kept
for (let i = 0; i < Math.round(warm * FPS); i++) await step();

const total = Math.round(seconds * FPS), pressFrames = new Map(presses.map((s, i) => [Math.round(s * FPS), days[i]]));
const frames = [];
const t0 = Date.now();
for (let i = 0; i < total; i++) {
  const day = pressFrames.get(i);
  if (day) {
    // as the page's click does, then let the (already resolved) mount run before the frame
    const ok = await page.evaluate(async (day) => { const p = window.__advent.director.open(day); await new Promise((r) => setTimeout(r, 0)); return p; }, day);
    if (!ok) console.warn(`door ${day} did not open`);
    if (close.has(day)) await page.evaluate((c) => { window.__close = c; }, close.get(day));
  }
  if (rattles.has(i)) await page.evaluate((day) => window.__advent.director.rattle(day), +rDay);
  const before = await page.evaluate(() => window.__sound.state().frame);
  await step();
  const s = await sample();
  s.i = i; s.sfStep = before;
  if (day) s.press = day;
  if (rattles.has(i)) s.rattle = +rDay;
  frames.push(s);
  await page.screenshot({ path: path.join(frameDir, `f${String(i).padStart(5, '0')}.png`), type: 'png' });
  if (i % 120 === 0) console.log(`frame ${i}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

// the sound: map frame 0 to the tape's clock through the sound log (frame -> time from the tape's start)
const tape = await page.evaluate(() => window.__sound.tape());
const log = await page.evaluate(() => window.__sound.log());
const byFrame = new Map(log.map((e) => [e.frame, e.at]));
const offsets = frames.filter((f) => byFrame.has(f.sfStep)).map((f) => f.vt / 1000 - byFrame.get(f.sfStep));
const tapeZero = offsets.reduce((a, b) => a + b, 0) / offsets.length;   // the page clock (s) at the tape's 0
const spread = Math.max(...offsets) - Math.min(...offsets);
const startAt = frames[0].vt / 1000 - tapeZero;                       // frame 0 on the tape's clock
fs.writeFileSync(path.join(out, 'tape.json'), JSON.stringify(tape));
fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify({ fps: FPS, w: W, h: H, presses, days, backend, startAt, tapeZero, spread, frames }));
await page.close();

const ap = await browser.newPage();
await ap.goto(`${BASE}js/audio/render.js`);
const tail = 1;
const r = await ap.evaluate(async ({ tape, seconds }) => {
  const { renderTape } = await import('/js/audio/render.js');
  const { bytes, clipped } = await renderTape(tape, { seconds });
  let b = ''; for (let i = 0; i < bytes.length; i += 0x8000) b += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { b64: btoa(b), clipped };
}, { tape, seconds: startAt + seconds + tail });
fs.writeFileSync(path.join(out, 'audio-full.wav'), Buffer.from(r.b64, 'base64'));
await browser.close();
console.log(JSON.stringify({ frames: frames.length, startAt: +startAt.toFixed(4), offsetSpread: +spread.toFixed(4), calls: tape.length, clipped: r.clipped, errors: [...new Set(errors)].slice(0, 10) }, null, 1));
