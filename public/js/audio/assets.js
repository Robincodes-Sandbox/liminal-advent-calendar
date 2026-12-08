/**
 * The recorded textures (public/audio/, made by tools/audio/sfx.mjs): fetched after the sound starts,
 * most-needed first, decoded into `bank` as { name: [{ buffer, slices }] }. The engine plays a sound
 * once it is in the bank and synthesises one until then. Opus in WebM where the browser takes it, MP3
 * otherwise (Safari).
 */

const ORDER = ['knock', 'door-strain', 'hinge-creak', 'door-thud', 'door-unbolt', 'door-groan', 'door-slam', 'thud', 'tick', 'press', 'creak', 'latch', 'wet-click',
  'sucker', 'flesh-slap', 'bubble', 'squelch', 'stalk', 'stem-snap', 'panel-clack', 'bone-click', 'slither', 'gurgle', 'eye-pop', 'shriek', 'wail', 'chitter', 'drown', 'rust-scrape', 'scratch',
  'grit', 'drip', 'hull-groan', 'thunder', 'sub-rumble', 'sea-hull', 'drone-hold', 'drone-music', 'far-rumble', 'roar'];

/** Where the separate hits start in a buffer of several (a wet click, a creak's stick-slips), in seconds. */
function slicesOf(buf) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, w = Math.round(0.005 * sr);
  const env = [];
  let max = 0;
  for (let i = 0; i + w <= d.length; i += w) { let e = 0; for (let j = i; j < i + w; j++) e = Math.max(e, Math.abs(d[j])); env.push(e); max = Math.max(max, e); }
  const out = [];
  let low = true, lastAt = -1;
  for (let i = 0; i < env.length; i++) {
    if (low && env[i] > max * 0.3 && (i * w) / sr - lastAt > 0.08) { out.push(Math.max(0, (i * w) / sr - 0.004)); lastAt = (i * w) / sr; low = false; }
    if (env[i] < max * 0.12) low = true;
  }
  return out.length ? out : [0];
}

const BASE = new URL(import.meta.url.includes('/audio/') ? '../../audio/' : '../audio/', import.meta.url).href;
let manifestP = null;
const asked = new Set();

/** Everything but the lazy sounds (the motifs), or with lazy: true everything (the offline renders). */
export async function loadBank(ctx, bank, { base = BASE, parallel = 3, lazy = false, names = null } = {}) {
  const manifest = await (manifestP ||= fetch(base + 'manifest.json').then((r) => r.json()));
  const a = typeof Audio === 'function' ? new Audio() : null;
  let ext = a && a.canPlayType('audio/webm; codecs="opus"') ? 'webm' : 'mp3';
  const jobs = [];
  const all = names || [...ORDER, ...Object.keys(manifest.files).filter((n) => !ORDER.includes(n))];
  for (const name of all) {
    if (!names && manifest.files[name]?.lazy && !lazy) continue;
    if (asked.has(name) && ctx instanceof AudioContext) continue;
    if (ctx instanceof AudioContext) asked.add(name);
    for (const v of manifest.files[name]?.variants || []) jobs.push([name, v.file]);
  }
  const one = async ([name, file]) => {
    let buffer;
    try { buffer = await ctx.decodeAudioData(await (await fetch(`${base}${file}.${ext}`)).arrayBuffer()); }
    catch (e) {
      if (ext === 'mp3') { console.warn('sound: could not load', file, e); return; }
      ext = 'mp3'; // the browser said it could play Opus in WebM and then could not: MP3 from here on
      return one([name, file]);
    }
    (bank[name] ||= []).push({ buffer, slices: slicesOf(buffer), file });
  };
  for (let i = 0; i < jobs.length; i += parallel) await Promise.all(jobs.slice(i, i + parallel).map(one));
  return bank;
}

/** A lazy sound, the first time it is wanted (a motif when its door opens). */
export function loadSome(ctx, bank, names) {
  return loadBank(ctx, bank, { names: names.filter((n) => !bank[n]), parallel: 2 });
}
