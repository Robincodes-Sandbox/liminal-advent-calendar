// Record the live sound with doors opened on a plan, render it offline whole and as stems, for the motif checks.
//   node tools/audio/motifs.mjs --url http://127.0.0.1:8791/ --plan "1@2,2@18,3@34" --seconds 50 --name run
//   --plan "6@2,7@4.5"  opens 7 while 6 performs: the fast freeze
//   --query "decide=D90:alt"  any extra query
// Writes /tmp/sound/<name>.tape.json, .log.json (door day, fx.m, door, t, phase, frozen, cut per frame),
// .notes.json (every motif note the render scheduled), <name>.wav
// (the mix), <name>-motif.wav (the timed motifs alone), <name>-fx.wav (the effects alone) and <name>-bed.wav, then prints what
// tools/audio/motifs.py measures from them.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('--url', 'https://liminal-advent-calendar.projects.localhost/');
const name = arg('--name', 'motifs'), seconds = +arg('--seconds', 40), extra = arg('--query', '');
const plan = arg('--plan', '1@2').split(',').map((p) => p.split('@').map(Number));
const OUT = '/tmp/sound';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`${BASE}?reset&all&sound=on&soundlog${extra ? '&' + extra : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__sound?.state().ctx === 'running', null, { timeout: 90000 });
// the textures first, so the page plays what the render plays
await page.waitForFunction(() => Object.keys(window.__sound.state().loaded).length > 30, null, { timeout: 60000 }).catch(() => {});
const t0 = Date.now();
const wait = (s) => page.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
for (const [day, at] of plan) { await wait(at); await page.evaluate((d) => window.__advent.open(d), day); }
await wait(seconds + 1.5);
const tape = await page.evaluate(() => window.__sound.tape());
const log = await page.evaluate(() => window.__sound.log());
writeFileSync(`${OUT}/${name}.tape.json`, JSON.stringify(tape));
writeFileSync(`${OUT}/${name}.log.json`, JSON.stringify(log));
const render = (mix) => page.evaluate(async ({ s, mix }) => {
  const { renderTape } = await import('/js/audio/render.js');
  const { bytes, clipped, notes } = await renderTape(window.__sound.tape(), { seconds: s, mix });
  let b = ''; for (let i = 0; i < bytes.length; i += 0x8000) b += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { b64: btoa(b), clipped, notes };
}, { s: seconds, mix });
const clipped = {};
for (const [suffix, mix] of [['', {}], ['-motif', { stem: 'score' }], ['-fx', { stem: 'fx' }], ['-bed', { stem: 'bed' }]]) {
  const r = await render(mix);
  writeFileSync(`${OUT}/${name}${suffix}.wav`, Buffer.from(r.b64, 'base64'));
  clipped[suffix || 'mix'] = r.clipped;
  if (!suffix && r.notes) writeFileSync(`${OUT}/${name}.notes.json`, JSON.stringify(r.notes));
}
await browser.close();
console.log(JSON.stringify({ name, calls: tape.length, clipped, errors: errors.slice(0, 10) }));
console.log(`file://${OUT}/${name}.wav`);
try { console.log(execFileSync('python3', [new URL('motifs.py', import.meta.url).pathname, `${OUT}/${name}`], { encoding: 'utf8' })); }
catch (e) { console.log('motifs.py:', String(e.stdout || e).slice(0, 2000)); }
