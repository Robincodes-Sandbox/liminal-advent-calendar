// Record the live sound in headless Chrome and render the same calls offline to a WAV.
//   node tools/audio/tape.mjs bed     -> /tmp/sound/bed-60s.wav (60 s, ?elders=pulse so the light comes)
//   node tools/audio/tape.mjs bed300  -> /tmp/sound/bed-300s.wav (300 s, no forced lightning: far rumbles and roars)
//   node tools/audio/tape.mjs doors   -> /tmp/sound/bed-doors-1-5.wav (doors 1 to 5 opened at 6, 40, 74, 108, 142 s)
// Also writes <name>.tape.json (every engine call with its frame) and <name>.log.json (door state per frame).
// BASE=http://127.0.0.1:8743/ points it at another server (a worktree); the default is the live site.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';

const which = process.argv[2] || 'bed', OUT = '/tmp/sound';
const BASE = process.env.BASE || 'https://liminal-advent-calendar.projects.localhost/';
const RUNS = {
  bed: { name: 'bed-60s', query: '?sound=on&elders=pulse&soundlog', seconds: 60, doors: [] },
  bed300: { name: 'bed-300s', query: '?sound=on&soundlog', seconds: 300, doors: [] },
  doors: { name: 'bed-doors-1-5', query: '?sound=on&soundlog', seconds: 176, doors: [[1, 6], [2, 40], [3, 74], [4, 108], [5, 142]] },
};
const run = RUNS[which];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
await page.goto(`${BASE}${run.query}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__sound?.state().ctx === 'running', null, { timeout: 60000 });
const t0 = Date.now();
const wait = (s) => page.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
for (const [day, at] of run.doors) { await wait(at); await page.evaluate((d) => window.__advent.open(d), day); }
await wait(run.seconds + 1.5);
const state = await page.evaluate(() => window.__sound.state());
const tape = await page.evaluate(() => window.__sound.tape());
const log = await page.evaluate(() => window.__sound.log());
writeFileSync(`${OUT}/${run.name}.tape.json`, JSON.stringify(tape));
writeFileSync(`${OUT}/${run.name}.log.json`, JSON.stringify(log));
const r = await page.evaluate(async (s) => {
  const { renderTape } = await import('/js/audio/render.js');
  const { bytes, clipped } = await renderTape(window.__sound.tape(), { seconds: s });
  let b = ''; for (let i = 0; i < bytes.length; i += 0x8000) b += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { b64: btoa(b), clipped };
}, run.seconds);
writeFileSync(`${OUT}/${run.name}.wav`, Buffer.from(r.b64, 'base64'));
console.log(JSON.stringify({ name: run.name, state, calls: tape.length, clippedSamples: r.clipped, errors: errors.slice(0, 10) }, null, 1));
console.log(`file://${OUT}/${run.name}.wav`);
await browser.close();
