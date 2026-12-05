// Cut a recording (tools/video/record.mjs) into a shareable MP4: frames from..from+len, the offline
// sound under them sample-aligned to frame 0, fades at both ends, loudness to a target.
//   node tools/video/cut.mjs REC OUT.mp4 [--from 0] [--len 25] [--fade-in 0.6] [--fade-out 1.0] [--lufs -16] [--tp -1.5]
// Sound: REC/audio-full.wav from the recording's startAt + from, a light compressor (it keeps the door
// thuds 7-9 dB over the bed; a heavier one flattened them to 4-6), gain, then a
// peak limiter run at 192 kHz (so it catches inter-sample peaks), measured with ebur128 and the gain
// corrected until the integrated level is within 0.2 LU of the target. Writes OUT.wav beside the MP4.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const [rec, outMp4] = args;
if (!rec || !outMp4) { console.error('usage: node tools/video/cut.mjs REC OUT.mp4 [--from s] [--len s] [--fade-in s] [--fade-out s] [--lufs L] [--tp dB]'); process.exit(2); }
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : +args[i + 1]; };
const from = opt('--from', 0), len = opt('--len', 25), fin = opt('--fade-in', 0.6), fout = opt('--fade-out', 1.0);
const target = opt('--lufs', -16), tpMax = opt('--tp', -1.5);
const meta = JSON.parse(fs.readFileSync(path.join(rec, 'frames.json'), 'utf8'));
const fps = meta.fps, first = Math.round(from * fps), count = Math.round(len * fps);
const tmp = fs.mkdtempSync('/tmp/video-cut-');
const ff = (a) => execFileSync('ffmpeg', ['-hide_banner', '-y', ...a], { stdio: ['ignore', 'pipe', 'pipe'] });

function measure(wav) {
  const r = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i '${wav}' -af ebur128=peak=true -f null - 2>&1`]).toString();
  const sum = r.slice(r.lastIndexOf('Summary:'));
  const num = (re) => +(sum.match(re) || [])[1];
  return { I: num(/I:\s+(-?[\d.]+) LUFS/), LRA: num(/LRA:\s+(-?[\d.]+) LU/), TP: num(/Peak:\s+(-?[\d.]+) dBFS/) };
}

// 1. the sound for exactly these frames
const raw = path.join(tmp, 'raw.wav');
ff(['-ss', (meta.startAt + from).toFixed(6), '-t', len.toFixed(6), '-i', path.join(rec, 'audio-full.wav'), '-c:a', 'pcm_f32le', raw]);
const before = measure(raw);

// 2. loudness: compressor, gain, limiter at 4x the rate, back to 48 kHz; correct the gain and repeat
const lim = Math.pow(10, (tpMax - 0.2) / 20);
let gain = target - before.I + 2, after = null;
const mixed = path.join(tmp, 'mixed.wav');
for (let k = 0; k < 5; k++) {
  ff(['-i', raw, '-af', [
    'acompressor=threshold=-22dB:ratio=1.8:attack=15:release=300:knee=8',
    `volume=${gain.toFixed(2)}dB`,
    'aresample=192000',
    `alimiter=limit=${lim.toFixed(4)}:attack=0.5:release=60:level=false:asc=1`,
    'aresample=48000',
    `afade=t=in:st=0:d=${fin}`, `afade=t=out:st=${(len - fout).toFixed(3)}:d=${fout}`,
  ].join(','), '-c:a', 'pcm_f32le', mixed]);
  after = measure(mixed);
  if (Math.abs(after.I - target) <= 0.2 && after.TP <= tpMax + 0.3) break;
  gain += target - after.I;
}
const outWav = outMp4.replace(/\.mp4$/, '.wav');
ff(['-i', mixed, '-c:a', 'pcm_s16le', outWav]);

// 3. the picture, with the sound
const vf = `fade=t=in:st=0:d=${fin},fade=t=out:st=${(len - fout).toFixed(3)}:d=${fout},format=yuv420p`;
ff(['-framerate', String(fps), '-start_number', String(first), '-i', path.join(rec, 'frames', 'f%05d.png'), '-i', mixed,
  '-frames:v', String(count), '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-tune', 'film',
  '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', outMp4]);
const final = measure(outMp4);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify({ out: outMp4, frames: count, from, len, gainDb: +gain.toFixed(2), source: before, mixed: after, mp4: final }, null, 1));
console.log(`file://${path.resolve(outMp4)}`);
