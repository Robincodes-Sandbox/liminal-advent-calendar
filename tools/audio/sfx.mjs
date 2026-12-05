// Generate recorded textures with ElevenLabs sound generation, several variants a cue, cache every raw response,
// and encode the picked variants for the page (Opus in WebM, MP3 for Safari). A variant whose raw file exists is
// never generated again, only re-encoded. Picks are the "ship" list in sfx.json (default: every variant).
//   source ~/.config/elevenlabs/env && node tools/audio/sfx.mjs [name ...]     generate missing, encode, manifest
//   node tools/audio/sfx.mjs --measure                                         metrics + spectrograms in /tmp/sound/cand/
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, unlinkSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = new URL('../../', import.meta.url).pathname;
const SPEC = root + 'tools/audio/sfx.json';
const MANIFEST = root + 'public/audio/manifest.json';
const RAW = root + 'tools/audio/raw/';
const OUT = root + 'public/audio/';
const spec = JSON.parse(readFileSync(SPEC, 'utf8'));
const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));

async function generate(e, i) {
  const raw = `${RAW}${e.name}-${i}.mp3`;
  if (existsSync(raw)) return;
  if (!process.env.ELEVENLABS_API_KEY) throw new Error('ELEVENLABS_API_KEY is not set (source ~/.config/elevenlabs/env)');
  const body = { text: e.text, duration_seconds: e.duration, prompt_influence: e.influence ?? 0.5, loop: !!e.loop, model_id: e.model || 'eleven_text_to_sound_v2' };
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST', headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) { console.error(e.name, i, res.status, (await res.text()).slice(0, 200)); return; }
  writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
  console.log('generated', e.name, i);
}

function filters(e) {
  // one-shots: trim leading silence, short fade-out, loudness-levelled; loops keep a fixed gain so the wrap has no seam
  return [`atrim=start=${e.start ?? 0}${e.end ? ':end=' + e.end : ''}`, 'asetpts=N/SR/TB',
    e.loop ? null : 'silenceremove=start_periods=1:start_threshold=-50dB',
    e.highpass ? `highpass=f=${e.highpass}` : null,
    // trailing silence off and a 10 ms fade at the end, both done on the reversed signal (an afade=t=out with st=0
    // after the second areverse silenced everything after the first millisecond in files with no leading silence)
    e.loop ? null : 'areverse,silenceremove=start_periods=1:start_threshold=-60dB,afade=t=in:st=0:d=0.01,areverse',
    e.loop ? 'volume=1' : 'loudnorm=I=-20:TP=-3:LRA=11', 'alimiter=limit=0.7:level=false'].filter(Boolean).join(',');
}

if (args.includes('--measure')) {
  const dir = '/tmp/sound/cand/';
  mkdirSync(dir, { recursive: true });
  for (const e of spec) {
    if (only.length && !only.includes(e.name)) continue;
    for (let i = 1; i <= (e.variants || 1); i++) {
      const raw = `${RAW}${e.name}-${i}.mp3`;
      if (!existsSync(raw)) continue;
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-ac', '1', '-ar', '44100', `${dir}${e.name}-${i}.wav`]);
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-lavfi', 'showspectrumpic=s=600x240:legend=0:scale=log:fscale=log', `${dir}${e.name}-${i}.png`]);
    }
  }
  console.log(execFileSync('python3', [root + 'tools/audio/measure.py', 'cand', dir], { encoding: 'utf8' }));
  process.exit(0);
}

const manifest = { note: 'Textures generated once with ElevenLabs sound generation (POST /v1/sound-generation, model eleven_text_to_sound_v2) by tools/audio/sfx.mjs. Raw responses are cached in tools/audio/raw/ and never regenerated; the shipped files are mono, loudness-levelled, Opus 40 kb/s in WebM and MP3 56 kb/s.', files: {} };
for (const e of spec) {
  for (let i = 1; i <= (e.variants || 1); i++) if (!only.length || only.includes(e.name)) await generate(e, i);
  const ship = e.ship || Array.from({ length: e.variants || 1 }, (_, k) => k + 1);
  const m = manifest.files[e.name] = { prompt: e.text, use: e.use, loop: !!e.loop, lazy: !!e.lazy,
    request: { duration_seconds: e.duration, prompt_influence: e.influence ?? 0.5, loop: !!e.loop, model_id: e.model || 'eleven_text_to_sound_v2' },
    generated: (e.variants || 1), pick: e.pick || 'all variants kept', variants: [] };
  for (let i = 1; i <= (e.variants || 1); i++) {
    const raw = `${RAW}${e.name}-${i}.mp3`;
    for (const ext of ['webm', 'mp3']) { const f = `${OUT}${e.name}-${i}.${ext}`; if (!ship.includes(i) && existsSync(f)) unlinkSync(f); }
    if (!existsSync(raw) || !ship.includes(i)) continue;
    for (const [ext, a] of [['webm', ['-c:a', 'libopus', '-b:a', e.lazy ? '16k' : e.loop ? '24k' : '40k']], ['mp3', ['-c:a', 'libmp3lame', '-b:a', e.lazy ? '40k' : e.loop ? '48k' : '56k']]]) {
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-ac', '1', '-ar', ext === 'webm' ? '48000' : '44100', '-af', filters(e), ...a, `${OUT}${e.name}-${i}.${ext}`]);
    }
    m.variants.push({ i, file: `${e.name}-${i}`, raw: `tools/audio/raw/${e.name}-${i}.mp3`,
      rawSha256: createHash('sha256').update(readFileSync(raw)).digest('hex'),
      bytes: { webm: statSync(`${OUT}${e.name}-${i}.webm`).size, mp3: statSync(`${OUT}${e.name}-${i}.mp3`).size } });
  }
}
// old single-file names from the first pass
for (const f of readdirSync(OUT)) if (/^[a-z-]+\.(webm|mp3)$/.test(f)) unlinkSync(OUT + f);
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
const tot = (ext) => Object.values(manifest.files).flatMap((f) => f.variants).reduce((s, v) => s + v.bytes[ext], 0);
console.log(`manifest written: ${Object.values(manifest.files).reduce((s, f) => s + f.variants.length, 0)} files, webm ${(tot('webm') / 1024).toFixed(0)} KB, mp3 ${(tot('mp3') / 1024).toFixed(0)} KB`);
