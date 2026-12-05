/**
 * The recorded textures (public/audio/, made by tools/audio/sfx.mjs): fetched after the sound starts,
 * most-needed first, decoded into `bank` as { name: [{ buffer, slices }] }. The engine plays a sound
 * once it is in the bank and synthesises one until then. Opus in WebM where the browser takes it, MP3
 * otherwise (Safari).
 */

const ORDER = ['knock', 'thud', 'tick', 'press', 'creak', 'latch', 'wet-click', 'rust-scrape', 'scratch', 'grit', 'drip',
  'hull-groan', 'thunder', 'sub-rumble', 'sea-hull', 'drone-hold'];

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

export async function loadBank(ctx, bank, { base = new URL('../../audio/', import.meta.url).href, parallel = 3 } = {}) {
  const manifest = await (await fetch(base + 'manifest.json')).json();
  const a = typeof Audio === 'function' ? new Audio() : null;
  let ext = a && a.canPlayType('audio/webm; codecs="opus"') ? 'webm' : 'mp3';
  const jobs = [];
  for (const name of [...ORDER, ...Object.keys(manifest.files).filter((n) => !ORDER.includes(n))]) {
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
