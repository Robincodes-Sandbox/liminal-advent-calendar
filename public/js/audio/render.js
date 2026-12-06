/**
 * Render a recorded tape (sound.js) offline: the same engine, the same calls at the same times, into
 * an OfflineAudioContext, out as a 16-bit WAV. Used by tools/audio/tape.mjs for the measurements in
 * docs/SOUND.md. Every texture is loaded before the render starts, so a tape made before they had
 * loaded on the page renders with them (the page synthesised those few sounds instead).
 */
import { makeEngine } from './engine.js';
import { loadBank } from './assets.js';

export async function renderTape(tape, { seconds, from = 0, sampleRate = 48000, seed = 7, only = null, mix = {} } = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const bank = await loadBank(ctx, {}, { lazy: true });
  const eng = makeEngine(ctx, { seed, bank, mix });
  let started = false;
  for (const [name, at, , ...args] of tape) {
    const t = at - from;
    if (t > seconds) break;
    if (name === 'start') { if (!started) eng.start(Math.max(0, t), args[0]); started = true; continue; }
    if (t < 0 || (only && !only.includes(name))) continue;
    eng[name](t, ...args);
  }
  const buf = await ctx.startRendering();
  return { ...wav(buf), notes: eng.notes };
}

function wav(buf) {
  const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, data = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); data.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true); data.setUint32(24, sr, true);
  data.setUint32(28, sr * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true); str(36, 'data'); data.setUint32(40, n * ch * 2, true);
  const chans = [...Array(ch).keys()].map((c) => buf.getChannelData(c));
  let o = 44, clipped = 0;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    let x = chans[c][i];
    if (Math.abs(x) >= 1) clipped++;
    x = Math.max(-1, Math.min(1, x));
    data.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true); o += 2;
  }
  return { bytes: new Uint8Array(data.buffer), clipped };
}
