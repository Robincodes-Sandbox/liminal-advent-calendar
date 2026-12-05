// Record the live sound in headless Chrome and render the same calls offline to a WAV.
//   node tools/audio/tape.mjs bed    -> /tmp/sound/bed-60s.wav (60 s, ?elders=pulse so the light comes)
//   node tools/audio/tape.mjs doors  -> /tmp/sound/bed-doors-1-3.wav (doors 1, 2, 3 opened at 6, 24, 42 s)
// Also writes <name>.tape.json (every engine call with its frame) and <name>.log.json (door state per frame).
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';

const which = process.argv[2] || 'bed', SECONDS = 60, OUT = '/tmp/sound';
mkdirSync(OUT, { recursive: true });
const name = which === 'bed' ? 'bed-60s' : 'bed-doors-1-3';
const query = which === 'bed' ? '?sound=on&elders=pulse&soundlog' : '?sound=on&soundlog';

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
await page.goto(`https://liminal-advent-calendar.projects.localhost/${query}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__sound?.state().ctx === 'running', null, { timeout: 60000 });
const t0 = Date.now();
const wait = (s) => page.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
if (which === 'doors') for (const [day, at] of [[1, 6], [2, 24], [3, 42]]) { await wait(at); await page.evaluate((d) => window.__advent.open(d), day); }
await wait(SECONDS + 1.5);
const state = await page.evaluate(() => window.__sound.state());
const tape = await page.evaluate(() => window.__sound.tape());
const log = await page.evaluate(() => window.__sound.log());
writeFileSync(`${OUT}/${name}.tape.json`, JSON.stringify(tape));
writeFileSync(`${OUT}/${name}.log.json`, JSON.stringify(log));
const r = await page.evaluate(async (s) => {
  const { renderTape } = await import('/js/audio/render.js');
  const { bytes, clipped } = await renderTape(window.__sound.tape(), { seconds: s });
  let b = ''; for (let i = 0; i < bytes.length; i += 0x8000) b += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { b64: btoa(b), clipped };
}, SECONDS);
writeFileSync(`${OUT}/${name}.wav`, Buffer.from(r.b64, 'base64'));
console.log(JSON.stringify({ name, state, calls: tape.length, clippedSamples: r.clipped, errors: errors.slice(0, 10) }, null, 1));
console.log(`file://${OUT}/${name}.wav`);
await browser.close();
