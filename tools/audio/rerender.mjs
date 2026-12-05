// Re-render saved tapes offline with different stage levels, without recording again.
//   node tools/audio/rerender.mjs '[{"tape":"bed-60s","out":"solo-drone","mix":{"saw":-120}}]'
// Each job reads /tmp/sound/<tape>.tape.json and writes /tmp/sound/<out>.wav. Optional: seconds, from, only (call names).
// BASE=http://127.0.0.1:8743/ renders with another server's engine (a worktree).
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
import { readFileSync, writeFileSync } from 'node:fs';

const jobs = JSON.parse(process.argv[2]);
const BASE = process.env.BASE || 'https://liminal-advent-calendar.projects.localhost/';
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.goto(`${BASE}js/audio/render.js`);
for (const j of jobs) {
  const tape = JSON.parse(readFileSync(`/tmp/sound/${j.tape}.tape.json`, 'utf8'));
  const r = await page.evaluate(async ({ tape, j }) => {
    const { renderTape } = await import('/js/audio/render.js');
    const { bytes, clipped } = await renderTape(tape, { seconds: j.seconds ?? 60, from: j.from ?? 0, mix: j.mix ?? {}, only: j.only ?? null });
    let b = ''; for (let i = 0; i < bytes.length; i += 0x8000) b += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { b64: btoa(b), clipped };
  }, { tape, j });
  writeFileSync(`/tmp/sound/${j.out}.wav`, Buffer.from(r.b64, 'base64'));
  console.log(`${j.out}: clipped ${r.clipped}  file:///tmp/sound/${j.out}.wav`);
}
await browser.close();
