// Join spans of one recording (tools/video/record.mjs) into a new recording folder, hard cuts between them,
// so cut.mjs and check.py run on the result as they do on a straight recording.
//   node tools/video/montage.mjs REC OUT_REC --spans 3.0:2.6,8.4:2.4,...   (start:length in seconds, on REC's clock)
// Frames are hard-linked in order; frames.json keeps each kept frame's sample, renumbered. The sound is the same spans
// of REC's audio-full.wav, sample-aligned to their frames, each with an 8 ms fade at both ends so a cut never clicks,
// written as OUT_REC/audio-full.wav with startAt 0. Then: node tools/video/cut.mjs OUT_REC OUT.mp4 --len <total>.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const [rec, out] = args;
const i = args.indexOf('--spans');
if (!rec || !out || i < 0) { console.error('usage: node tools/video/montage.mjs REC OUT_REC --spans start:len,...'); process.exit(2); }
const meta = JSON.parse(fs.readFileSync(path.join(rec, 'frames.json'), 'utf8'));
const fps = meta.fps;
const spans = args[i + 1].split(',').map((s) => s.split(':').map(Number)).map(([from, len]) => ({ first: Math.round(from * fps), count: Math.round(len * fps) }));

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'frames'), { recursive: true });
const frames = [];
for (const { first, count } of spans) {
  for (let k = first; k < first + count; k++) {
    const n = frames.length, name = (x) => `f${String(x).padStart(5, '0')}.png`;
    fs.linkSync(path.join(rec, 'frames', name(k)), path.join(out, 'frames', name(n)));
    frames.push({ ...meta.frames[k], i: n, src: k });
  }
}

const tmp = fs.mkdtempSync('/tmp/montage-');
const parts = spans.map(({ first, count }, k) => {
  const f = path.join(tmp, `p${k}.wav`), len = count / fps;
  execFileSync('ffmpeg', ['-hide_banner', '-y', '-ss', (meta.startAt + first / fps).toFixed(6), '-t', len.toFixed(6), '-i', path.join(rec, 'audio-full.wav'),
    '-af', `afade=t=in:st=0:d=0.008,afade=t=out:st=${(len - 0.008).toFixed(6)}:d=0.008`, '-c:a', 'pcm_f32le', f], { stdio: 'ignore' });
  return f;
});
fs.writeFileSync(path.join(tmp, 'list.txt'), parts.map((p) => `file '${p}'`).join('\n'));
execFileSync('ffmpeg', ['-hide_banner', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c:a', 'pcm_f32le', path.join(out, 'audio-full.wav')], { stdio: 'ignore' });
fs.rmSync(tmp, { recursive: true, force: true });

fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify({ ...meta, startAt: 0, montage: { from: rec, spans }, frames }));
console.log(JSON.stringify({ out, frames: frames.length, seconds: +(frames.length / fps).toFixed(3), spans: spans.length }));
