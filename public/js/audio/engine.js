/**
 * The sound: a procedural bed (a low drone that breathes and never repeats) and the effects (door clicks,
 * horror cues, contact), on any BaseAudioContext. Every call takes an explicit time `at` in the context's
 * clock, so the live page (sound.js) and an offline replay of a recorded tape (render.js) run the same
 * code. Nothing here reads the scene: sound.js turns the scene into calls. docs/SOUND.md has the design.
 *
 * Levels: the bed sits near -27 LUFS, effects a few dB above it, through a limiter at -3 dBFS.
 */

import { chosen } from '../entities/decisions.js';
import { SCORES } from './score.js';
export const dB = (d) => 10 ** (d / 20);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** A small seeded generator (mulberry32): the same seed and calls give the same sound. */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- Buffers made here: noise and the room ---- */

function noise(ctx, seconds, brown, rand) {
  const sr = ctx.sampleRate, n = Math.round(seconds * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  let y = 0, peak = 0;
  for (let i = 0; i < n; i++) { const w = rand() * 2 - 1; y = brown ? 0.998 * y + w * 0.06 : w; d[i] = y; }
  // the wrap: take out the walk's drift so the loop point has no step
  const drift = d[n - 1] - d[0];
  for (let i = 0; i < n; i++) { d[i] -= (drift * i) / n; peak = Math.max(peak, Math.abs(d[i])); }
  for (let i = 0; i < n; i++) d[i] *= 0.9 / peak;
  return b;
}

/** A dark room: decaying noise that loses its top end as it dies, a little wider than the speakers. */
function room(ctx, seconds, decay, rand) {
  const sr = ctx.sampleRate, n = Math.round(seconds * sr), b = ctx.createBuffer(2, n, sr), pre = Math.round(0.018 * sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0, e = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, k = 0.55 + 0.42 * Math.min(1, t / seconds);
      lp += (1 - k) * ((rand() * 2 - 1) - lp);
      d[i] = lp * Math.exp(-t / decay);
      e += d[i] * d[i];
    }
    const g = 1 / Math.sqrt(e);
    for (let i = 0; i < n; i++) d[i] *= g;
  }
  return b;
}

/* ---- The engine ---- */

// The bed's stage levels in dB; makeEngine({ mix }) overrides them (tools/audio/tape.mjs uses it to solo a part).
export const MIX = { bed: -5, drone: -30, saw: -29, sea: -15, band: -14, hi: -44, layers: -11, music: -21, far: -6, fx: -4, motif: -27, score: -12 };

/* ---- What each horror is made of: which recordings its cues and the sonifier's hits play ----
 * A cue kind maps to one or more layers: [recording, level dB, rate low, rate high, options]. Options: slice
 * (start on one of the recording's hits), len and fadeOut (cut it short), lp (a low-pass ceiling). Bulk and
 * strength (docs/HORROR-CONTRACT.md, "Sound") still scale level and pitch on top. docs/SOUND.md has the reasons. */
const S = { slice: true };
export const MATERIALS = {
  // old wood and small hard things on it: the default
  wood: {
    tick: [['tick', -9, 0.8, 1.0, { lp: 3500 }]],
    snap: [['knock', -8, 1.0, 1.2, { lp: 2400 }], ['tick', -10, 0.7, 0.85, { lp: 3000 }]],
    thud: [['thud', -4, 0.85, 1.0, { lp: 1500 }]],
    wet: [['wet-click', -6, 0.85, 1.1, { ...S, len: 0.22 }]],
    creak: [['creak', -12, 0.8, 0.95, { ...S, len: 0.5, fadeOut: 0.2, lp: 2200 }]],
    scrape: 'scratch',
  },
  // tentacles and meat: slaps, suckers letting go, a wet drag
  flesh: {
    tick: [['sucker', -11, 0.9, 1.15, { ...S, len: 0.18, lp: 4500 }]],
    snap: [['flesh-slap', -7, 0.85, 1.05, { lp: 3500 }], ['sucker', -16, 0.8, 1.0, { ...S, len: 0.2 }]],
    thud: [['flesh-slap', -5, 0.6, 0.75, { lp: 1400 }], ['thud', -12, 0.8, 0.9, { lp: 900 }]],
    wet: [['sucker', -8, 0.85, 1.05, { ...S, len: 0.25 }]],
    creak: [['creak', -13, 0.7, 0.85, { ...S, len: 0.5, fadeOut: 0.2, lp: 1800 }]],
    scrape: 'slither',
  },
  // a heavy wet mass: bubbles for the small moves, squelches for the big ones
  ooze: {
    tick: [['bubble', -10, 0.7, 1.0, { ...S, len: 0.3, lp: 3000 }]],
    snap: [['squelch', -7, 0.8, 1.0, { len: 0.55, fadeOut: 0.2, lp: 3500 }]],
    thud: [['squelch', -5, 0.55, 0.7, { len: 0.8, fadeOut: 0.3, lp: 1000 }], ['thud', -12, 0.75, 0.85, { lp: 700 }]],
    wet: [['bubble', -8, 0.8, 1.1, { ...S, len: 0.35 }]],
    creak: [['squelch', -12, 0.45, 0.55, { len: 0.8, fadeOut: 0.4, lp: 700 }]],
    scrape: 'slither',
  },
  // green stalks and petals: stems flicking and squeaking, a soft fleshy stop
  stalk: {
    tick: [['stalk', -13, 1.0, 1.2, { ...S, len: 0.15, lp: 5000 }]],
    snap: [['stem-snap', -8, 0.85, 1.05, { ...S, len: 0.3, lp: 5000 }], ['stalk', -18, 0.9, 1.0, { ...S, len: 0.2 }]],
    thud: [['flesh-slap', -9, 0.65, 0.8, { lp: 1600 }], ['thud', -12, 0.85, 0.95, { lp: 1000 }]],
    wet: [['wet-click', -6, 0.85, 1.1, { ...S, len: 0.22 }]],
    creak: [['stalk', -10, 0.75, 0.95, { ...S, len: 0.6, fadeOut: 0.25 }]],
    scrape: 'scratch',
  },
  // day 3 under D129: the stalk sounds softer and duller, so its touch sits under the drum and bass pulse
  bouquet: {
    tick: [['stalk', -18, 0.9, 1.05, { ...S, len: 0.15, lp: 2600 }]],
    snap: [['stem-snap', -14, 0.75, 0.9, { ...S, len: 0.3, lp: 2400 }], ['stalk', -23, 0.8, 0.9, { ...S, len: 0.2, lp: 2400 }]],
    thud: [['flesh-slap', -15, 0.6, 0.7, { lp: 1000 }], ['thud', -16, 0.8, 0.9, { lp: 800 }]],
    wet: [['wet-click', -12, 0.75, 0.95, { ...S, len: 0.22, lp: 2600 }]],
    creak: [['stalk', -16, 0.7, 0.85, { ...S, len: 0.6, fadeOut: 0.25, lp: 2000 }]],
    scrape: 'scratch',
  },
  // hinged panels and lids: dry clacks, a small rusty hinge
  panel: {
    tick: [['panel-clack', -11, 1.05, 1.3, { ...S, len: 0.2, lp: 4500 }]],
    snap: [['panel-clack', -6, 0.75, 0.95, { ...S, len: 0.35, lp: 3500 }], ['knock', -15, 0.9, 1.1, { lp: 1800 }]],
    thud: [['knock', -6, 0.75, 0.9, { lp: 1800 }], ['thud', -10, 0.85, 0.95, { lp: 1200 }]],
    wet: [['wet-click', -7, 0.85, 1.1, { ...S, len: 0.22 }]],
    creak: [['hinge-creak', -18, 0.7, 0.85, { from: 'any', len: 0.45, fadeOut: 0.2, lp: 3000, hp: 200 }]],
    scrape: 'scratch',
  },
  // ridges of bone ratcheting, petals of meat round them
  bone: {
    tick: [['bone-click', -10, 0.8, 1.0, { ...S, len: 0.12, lp: 5000 }]],
    snap: [['bone-click', -6, 0.62, 0.78, { ...S, len: 0.2, lp: 4000 }], ['flesh-slap', -16, 0.8, 0.95, { lp: 2500 }]],
    thud: [['flesh-slap', -6, 0.58, 0.7, { lp: 1200 }], ['thud', -11, 0.8, 0.9, { lp: 900 }]],
    wet: [['wet-click', -6, 0.8, 1.0, { ...S, len: 0.22 }]],
    creak: [['creak', -12, 0.65, 0.8, { ...S, len: 0.5, fadeOut: 0.2, lp: 1800 }]],
    scrape: 'scratch',
  },
  // day 10's galleon under Decision D30: old timber cracking and groaning, the hull slamming down, water shedding
  wreck: {
    tick: [['tick', -10, 0.6, 0.8, { lp: 2500 }]],
    snap: [['knock', -7, 0.7, 0.9, { lp: 2000 }], ['creak', -14, 0.6, 0.75, { ...S, len: 0.35, lp: 1800 }]],
    thud: [['thud', -4, 0.7, 0.85, { lp: 1100 }], ['bubble', -12, 0.5, 0.65, { ...S, len: 0.5, lp: 1500 }]],
    // the bow coming down onto a wave: a heavy splash, water running off under it
    wet: [['hull-splash', -5, 0.8, 1.05, { lp: 4500 }], ['bubble', -15, 0.6, 0.85, { ...S, len: 0.4, lp: 2000 }]],
    creak: [['creak', -10, 0.55, 0.7, { ...S, len: 0.8, fadeOut: 0.3, lp: 1500 }]],
    scrape: 'scratch',
  },
  // iron: latches, rusty hinges, corroded plate
  metal: {
    tick: [['latch', -12, 1.0, 1.25, { lp: 3500 }]],
    snap: [['latch', -7, 0.7, 0.85, { lp: 3000 }], ['knock', -14, 0.85, 1.0, { lp: 1600 }]],
    thud: [['thud', -4, 0.75, 0.9, { lp: 1200 }]],
    wet: [['wet-click', -7, 0.85, 1.1, { ...S, len: 0.22 }]],
    creak: [['hinge-creak', -16, 0.6, 0.75, { from: 'any', len: 0.6, fadeOut: 0.25, lp: 2600, hp: 200 }]],
    scrape: 'rust-scrape',
  },
};

/* The horrors' own voices (Robin, 5 Dec: "make things shriek and scream and gurgle"): punctuation on a horror's
 * sharpest moves, never a constant chatter. On a cue of a listed kind at `min` strength or more, one recording from
 * `say` ([name, dB, rateLo, rateHi]) plays, then that horror is quiet for `rest` seconds. */
export const VOICES = {
  flesh: { on: ['snap', 'thud', 'wet'], min: 0.45, rest: [5, 10], say: [['gurgle', -9, 0.7, 0.9], ['shriek', -15, 0.55, 0.7]] },
  ooze: { on: ['wet', 'thud', 'snap', 'creak'], min: 0.3, rest: [2.5, 6], say: [['gurgle', -7, 0.6, 0.85], ['gurgle', -9, 0.85, 1]] },
  // eyes popping out on their stalks, and now and then a thin keen
  stalk: { on: ['snap', 'wet', 'tick'], min: 0.35, rest: [1.2, 3], say: [['eye-pop', -7, 0.85, 1.15], ['eye-pop', -8, 0.7, 0.9], ['shriek', -17, 0.9, 1.05]] },
  panel: { on: ['snap', 'creak'], min: 0.35, rest: [5, 10], say: [['chitter', -11, 0.7, 0.9], ['shriek', -15, 0.75, 0.9]] },
  bone: { on: ['thud', 'snap'], min: 0.45, rest: [6, 12], say: [['wail', -9, 0.55, 0.72], ['gurgle', -12, 0.55, 0.7]] },
  // the galleon (D30): its crew, far off in the water, crying out as they go under (Robin, 6 Dec: "light screaming and
  // drowning sounds"), quiet under the timber, never more than one at a time
  wreck: { on: ['snap', 'thud', 'creak'], min: 0.3, rest: [2.5, 5], say: [['drown', -15, 0.92, 1.04], ['drown', -19, 0.78, 0.9]] },
  metal: { on: ['snap', 'thud'], min: 0.5, rest: [7, 14], say: [['shriek', -14, 0.45, 0.6], ['wail', -13, 0.75, 0.9]] },
};
// Days 1 to 5 were chosen from the horror files and the lab; the rest by their line in docs/HORRORS.md.
export const DAY_MATERIAL = {
  1: 'flesh', 2: 'ooze', 3: chosen('D129') ? 'bouquet' : 'stalk', 4: 'panel', 5: 'bone', 6: 'panel', 7: 'bone', 8: 'flesh', 9: 'ooze', 10: chosen('D30') ? 'wreck' : 'ooze',
  11: 'bone', 12: 'stalk', 13: 'metal', 14: 'flesh', 15: 'stalk', 16: 'bone', 17: 'metal', 18: 'bone', 19: 'ooze', 20: 'bone',
  21: 'metal', 22: 'panel', 23: 'flesh', 24: 'flesh',
};

/* ---- A motif while a door is open: an instrument per entity, far back, never a tune ----
 * Each is one or more recorded loops (public/audio/motif-*, loaded only when their door opens) played as drift
 * loops at a fixed transposition (rate), so days that share an instrument sit in different keys. */
export const MOTIFS = {
  1: [['motif-strings', 0, 1]],                                // the eye: a detuned cello sliding, F# on F
  2: [['motif-organ', 0, 0.94]],                               // the mass: a reed organ wheezing a cluster
  3: [['motif-glass', 0, 1]],                                  // the bouquet: bowed glass, B and F together
  4: [['motif-piano', 0, 0.89]],                               // the present: a prepared piano struck now and then
  5: [['motif-metal', 0, 0.84]],                               // the maw: bowed metal
  6: [['motif-musicbox', -2, 0.5]], 7: [['motif-piano', 0, 0.75]], 8: [['motif-strings', 0, 0.84]], 9: [['motif-glass', 0, 0.89]],
  10: chosen('D30') ? [['motif-reeds', 0, 1], ['motif-drowning', -6, 1]] : [['motif-reeds', 0, 1]],   // D30: far cries over the reeds 11: [['motif-metal', 0, 0.94]], 12: [['motif-organ', 0, 0.84]], 13: [['motif-metal', 0, 0.75]],
  14: [['motif-strings', 0, 0.75]], 15: [['motif-musicbox', -2, 0.42]], 16: [['motif-glass', 0, 0.79]], 17: [['motif-reeds', 0, 0.84]],
  18: [['motif-piano', 0, 1]], 19: [['motif-organ', 0, 0.79]], 20: [['motif-musicbox', -2, 0.56]], 21: [['motif-reeds', 0, 0.94]],
  22: [['motif-piano', 0, 0.84]], 23: [['motif-glass', 0, 0.94]], 24: [['motif-strings', 0, 0.89], ['motif-reeds', -4, 0.84]],
};
export const motifNames = (day) => [...new Set((MOTIFS[day] || []).map((l) => l[0]))];


export function makeEngine(ctx, { seed = 7, bank = {}, mix = {} } = {}) {
  const M = { ...MIX, ...mix };
  // mix.stem 'fx' or 'score' renders one part alone for the checks (tools/audio/motifs.mjs): the effects with the
  // shared room, or the timed motifs with their own rooms
  if (M.stem && M.stem !== 'bed') for (const k of ['bed', 'far', 'hi']) M[k] = -200;
  if (M.stem === 'bed') { M.fx = -200; M.score = -200; M.motif = -200; }
  if (M.stem === 'score') M.fx = -200;
  if (M.stem === 'fx') { M.score = -200; M.motif = -200; }
  const rand = rng(seed);
  // D90 the timed motifs, D94 a cut entity's sound out in 0.2 s, D93 the heavy doors; cur: the day bus a cue plays into
  const SCORE = chosen('D90'), CUTS = chosen('D94'), HEAVY = chosen('D93');
  let cur = null;
  const pickR = (a, b) => a + rand() * (b - a);

  // master: bed and effects into a limiter, then the on/off gain
  const master = ctx.createGain(); master.gain.value = 0;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.12;
  const sum = ctx.createGain(); sum.gain.value = 1;
  // the compressor's 1 ms attack lets a sharp hit through, so a soft clip after it holds peaks under -3.3 dBFS:
  // straight below -6 dBFS, a tanh knee above, oversampled so the true peak holds as well
  const ceil = ctx.createWaveShaper(); ceil.oversample = '4x';
  { const n = 4097, c = dB(-3.3), t = dB(-6), curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a <= t ? a : t + (c - t) * Math.tanh((a - t) / (c - t))); }
    ceil.curve = curve; }
  sum.connect(limiter).connect(ceil).connect(master).connect(ctx.destination);
  const meter = ctx.createAnalyser(); meter.fftSize = 2048; master.connect(meter);

  const verb = ctx.createConvolver(); verb.normalize = false; verb.buffer = room(ctx, 3.4, 0.75, rand);
  const verbOut = ctx.createGain(); verbOut.gain.value = M.stem === 'score' || M.stem === 'bed' ? 0 : dB(-9);
  verb.connect(verbOut).connect(sum);

  // far things (thunder, rumbles, roars) belong to the bed: their own bus, at the bed's level, outside its low-pass
  const farBus = ctx.createGain(); farBus.gain.value = dB(M.far) * dB(M.bed); farBus.connect(sum);
  const bed = makeBed();
  const fxBus = ctx.createGain(); fxBus.gain.value = dB(M.fx); fxBus.connect(sum);
  // the motif: dark, a little room on it, its own level
  const motifIn = ctx.createGain(); motifIn.gain.value = dB(M.motif);
  const motifLp = ctx.createBiquadFilter(); motifLp.type = 'lowpass'; motifLp.frequency.value = 2600; motifLp.Q.value = 0.4;
  const motifHp = ctx.createBiquadFilter(); motifHp.type = 'highpass'; motifHp.frequency.value = 90; motifHp.Q.value = 0.5;
  motifIn.connect(motifHp).connect(motifLp).connect(sum);
  const motifSend = ctx.createGain(); motifSend.gain.value = 0.35; motifLp.connect(motifSend).connect(verb);
  // the timed motifs (D90, score.js): each day's notes through its own bus (busFor), with its own small room, so
  // that a cut stops the notes and their echo together
  const scoreIn = ctx.createGain(); scoreIn.gain.value = dB(M.score);
  const scoreHp = ctx.createBiquadFilter(); scoreHp.type = 'highpass'; scoreHp.frequency.value = 55; scoreHp.Q.value = 0.5;
  scoreIn.connect(scoreHp).connect(sum);

  function makeBed() {
    const out = ctx.createGain(); out.gain.value = 0;              // the bed's fade and breathing
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 520; tone.Q.value = 0.4;
    const trim = ctx.createGain(); trim.gain.value = dB(M.bed);
    // nothing under 28 Hz: brown noise piles its energy there, no speaker plays it, and it eats the headroom
    const floor = ctx.createBiquadFilter(); floor.type = 'highpass'; floor.frequency.value = 28; floor.Q.value = 0.6;
    out.connect(floor).connect(tone).connect(trim).connect(sum);
    const lfos = [];
    // An LFO on a gain: value = base + depth * sin, period in seconds (all periods share no common factor)
    const lfo = (param, period, depth, shape = null) => {
      const o = ctx.createOscillator(); o.frequency.value = 1 / period;
      const g = ctx.createGain(); g.gain.value = depth;
      if (shape) { const w = ctx.createWaveShaper(); w.curve = shape; o.connect(w).connect(g); } else o.connect(g);
      g.connect(param); lfos.push(o); return g;
    };
    // only the top of the sine: silent most of the time, then a slow swell
    const swell = new Float32Array(257).map((_, i) => { const x = i / 128 - 1; return x < 0.35 ? 0 : ((x - 0.35) / 0.65) ** 2; });
    const voice = (type, f, level, to, { period = 0, depth = 0, detune = 0 } = {}) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune;
      const g = ctx.createGain(); g.gain.value = level;
      o.connect(g).connect(to); lfos.push(o);
      if (period) lfo(g.gain, period, level * depth);
      return { o, g };
    };

    // the low drone: E1 against itself a third of a hertz sharp (a 3 s beat), a fifth, a rub at the octave
    const low = ctx.createGain(); low.gain.value = dB(M.drone); low.connect(out);
    voice('sine', 41.2, 1, low, { period: 23.7, depth: 0.25 });
    voice('sine', 41.53, dB(-3), low, { period: 37.1, depth: 0.5 });
    voice('sine', 61.74, dB(-14), low, { period: 51.3, depth: 0.7 });
    voice('triangle', 82.41, dB(-20), low, { period: 29.9, depth: 0.6 });
    voice('sine', 87.31, dB(-26), low, { period: 71.9, depth: 0.9 });
    // the fundamental's harmonics, so the drone still reads on a laptop's speakers (docs/SOUND.md, Lustmord)
    const sawG = ctx.createGain(); sawG.gain.value = dB(M.saw); sawG.connect(out);
    const sawLp = ctx.createBiquadFilter(); sawLp.type = 'lowpass'; sawLp.frequency.value = 190; sawLp.Q.value = 1.6; sawLp.connect(sawG);
    const saw = voice('sawtooth', 41.2, 1, sawLp, { period: 43.3, depth: 0.5, detune: -4 });
    lfo(sawLp.frequency, 33.7, 50);

    // the sea under it: brown noise, low-passed, its speed wandering so the loop never lines up
    const rumble = (secs, f, type, level, period, q = 0.5) => {
      const s = ctx.createBufferSource(); s.buffer = noise(ctx, secs, true, rand); s.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
      const g = ctx.createGain(); g.gain.value = level;
      s.connect(flt).connect(g).connect(out); lfos.push(s);
      lfo(g.gain, period, level * 0.6);
      lfo(s.playbackRate, period * 0.731, 0.06);
      return { s, flt, g };
    };
    const sea = rumble(17.3, 105, 'lowpass', dB(M.sea), 51.3);
    rumble(23.9, 240, 'bandpass', dB(M.band), 71.9, 0.8);

    // thin high partials (a tritone and a ninth), each surfacing rarely, outside the bed's low-pass
    const hiOut = ctx.createGain(); hiOut.gain.value = 0; hiOut.connect(sum); hiOut.connect(verb);
    const hi = ctx.createGain(); hi.gain.value = dB(M.hi) * dB(M.bed); hi.connect(hiOut);
    const partials = [[1318.5, 61.7, 0.1], [1864.7, 83.3, 0.43], [2489.0, 47.9, 0.71], [1174.7, 97.1, 0.29]].map(([f, period, phase]) => {
      const o = ctx.createOscillator(); o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(g).connect(hi);
      const l = ctx.createOscillator(); l.frequency.value = 1 / period;
      const w = ctx.createWaveShaper(); w.curve = swell;
      const lg = ctx.createGain(); lg.gain.value = 1;
      const d = ctx.createDelay(period); d.delayTime.value = phase * period;  // a different point in each swell
      l.connect(d).connect(w).connect(lg).connect(g.gain);
      lfos.push(o, l);
      lfo(o.detune, period * 0.137, 4);
      return o;
    });
    // air: a narrow band of noise near 2.3 kHz, far down
    const air = ctx.createBufferSource(); air.buffer = noise(ctx, 13.1, false, rand); air.loop = true;
    const airF = ctx.createBiquadFilter(); airF.type = 'bandpass'; airF.frequency.value = 2300; airF.Q.value = 9;
    const airG = ctx.createGain(); airG.gain.value = dB(-8);
    air.connect(airF).connect(airG).connect(hi); lfos.push(air);
    lfo(airG.gain, 39.1, dB(-8) * 0.9);
    lfo(airF.frequency, 57.7, 400);

    // recorded layers, when loaded: the hold's air and the sea through the hull, drifting
    const layers = ctx.createBiquadFilter(); layers.type = 'lowpass'; layers.frequency.value = 420; layers.Q.value = 0.3;
    const layersG = ctx.createGain(); layersG.gain.value = dB(M.layers);
    layers.connect(layersG).connect(out);
    const loops = [drift(['sea-hull'], layers, dB(-2), [8, 14]), drift(['drone-hold'], layers, dB(0), [10, 18])];

    // drone music in E, the drone's key: a slow cello and organ pad, kept in tune (rates within 9 cents)
    const music = ctx.createBiquadFilter(); music.type = 'lowpass'; music.frequency.value = 1100; music.Q.value = 0.3;
    const musicG = ctx.createGain(); musicG.gain.value = 0;
    const musicL = ctx.createGain(); musicL.gain.value = dB(M.music);
    music.connect(musicL).connect(musicG).connect(trim);
    loops.push(drift(['drone-music'], music, 1, [12, 20], 6, [0.995, 1.005]));

    return { out, hiOut, musicG, tone, lfos, partials, saw, sea, layers, loops };
  }

  /** Long crossfades between random points of a loop at slightly different speeds: never the same twice. */
  function drift(names, to, level, len, fade = 4, rates = [0.93, 1.02], norm = 0) {
    let next = -1;
    const curveIn = new Float32Array(64).map((_, i) => Math.sin((i / 63) * Math.PI / 2) * level);
    const curveOut = new Float32Array(64).map((_, i) => Math.cos((i / 63) * Math.PI / 2) * level);
    return {
      schedule(at) {
        const bufs = names.flatMap((n) => bank[n] || []);
        if (!bufs.length) return;
        if (next < at) next = at;
        while (next < at + 6) {
          const b = bufs[Math.floor(rand() * bufs.length)], dur = pickR(len[0], len[1]);
          const s = ctx.createBufferSource(); s.buffer = b.buffer; s.loop = true; s.playbackRate.value = pickR(rates[0], rates[1]);
          const g = ctx.createGain(); g.gain.value = 0;
          g.gain.setValueCurveAtTime(curveIn, next, fade);
          g.gain.setValueCurveAtTime(curveOut, next + fade + dur, fade);
          let src = s;
          if (norm) { const n = ctx.createGain(); n.gain.value = normGain(b, norm); s.connect(n); src = n; }
          src.connect(g).connect(to);
          s.start(next, rand() * b.buffer.duration);
          s.stop(next + 2 * fade + dur + 0.05);
          next += dur + fade;
        }
      },
    };
  }

  /** A gain that brings a loop to an RMS of `target` (linear), its peak kept under 0.9. Worked out once per buffer. */
  function normGain(b, target) {
    if (b.norm === undefined) {
      const d = b.buffer.getChannelData(0);
      let e = 0, pk = 0;
      for (let i = 0; i < d.length; i += 4) { e += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); }
      b.rms = Math.sqrt(e / Math.ceil(d.length / 4)) || 1e-4; b.peak = pk || 1e-4; b.norm = 1;
    }
    return Math.min(target / b.rms, 0.9 / b.peak);
  }

  /* ---- Scene: lightning, the beam, an open door ---- */
  const walk = { at: -1, tone: 520, level: 0 };
  let fadeAt = -1, lit = false, started = false;

  function start(at, fade = 4) {
    if (!started) { for (const o of bed.lfos) o.start(at); started = true; }
    master.gain.cancelScheduledValues(at);
    // the first start opens at once: the bed fades in on its own and the door's first knock is on this frame
    if (fadeAt < 0) master.gain.setValueAtTime(1, at);
    else { master.gain.setValueAtTime(master.gain.value, at); master.gain.linearRampToValueAtTime(1, at + 0.08); }
    if (fadeAt < 0) {
      for (const g of [bed.out.gain, bed.hiOut.gain, bed.musicG.gain]) { g.setValueAtTime(0, at); g.linearRampToValueAtTime(1, at + fade); }
      fadeAt = at + fade;
    }
  }
  function stop(at, fade = 0.6) {
    master.gain.cancelScheduledValues(at);
    master.gain.setValueAtTime(master.gain.value, at);
    master.gain.linearRampToValueAtTime(0, at + fade);
  }

  /** Ten times a second. L: the light in the cloud (0..1), G: the lantern glaring at the viewer (0..1),
   *  open: a door open with its horror live (0..1), az: pan of the light in the cloud (-1..1). */
  function scene(at, { L = 0, G = 0, open = 0, az = 0 } = {}) {
    for (const l of bed.loops) l.schedule(at);
    for (const d of motifNow.drifts) d.schedule(at);
    // a random walk under everything, a new step every few seconds
    if (at >= walk.at) {
      walk.tone = clamp(walk.tone + pickR(-90, 90), 360, 700);
      walk.level = clamp(walk.level + pickR(-1.5, 1.5), -3, 2);
      walk.at = at + pickR(2.5, 6);
    }
    if (at < fadeAt) return; // the fade-in owns the gain until it is done
    const tone = walk.tone * (1 + 1.4 * L) * (1 + 0.3 * G) * (1 - 0.45 * open);
    bed.tone.frequency.setTargetAtTime(tone, at, 1.2);
    bed.out.gain.setTargetAtTime(dB(walk.level + 4 * L - 5 * open), at, open > 0 ? 1.0 : 2.5);
    bed.hiOut.gain.setTargetAtTime(dB(walk.level + 2 * G - 6 * open), at, 2);
    bed.musicG.gain.setTargetAtTime(dB(walk.level + 2 * L - 4 * open), at, 2.5);
    bed.sea.flt.frequency.setTargetAtTime(105 + 90 * L + 40 * G, at, 1.5);
    bed.layers.frequency.setTargetAtTime(420 + 500 * G + 300 * L, at, 1.5);
    for (const p of bed.partials) p.detune.setTargetAtTime(14 * G - 20 * open, at, 2);
    // the light in the cloud swells, and its thunder comes a while after
    if (!lit && L > 0.3) { lit = true; thunder(at + pickR(1.4, 3.2), L, az); far.roarAt = Math.max(far.roarAt, at + 12); }
    if (lit && L < 0.08) lit = false;
    // far off, with no light to warn of it: a rumble now and then, and more rarely something huge calling
    if (far.rumbleAt < 0) { far.rumbleAt = at + pickR(18, 35); far.roarAt = at + pickR(40, 75); }
    if (at >= far.rumbleAt) { rumble(at); far.rumbleAt = at + pickR(35, 80); far.roarAt = Math.max(far.roarAt, at + 8); }
    if (at >= far.roarAt) { roar(at); far.roarAt = at + pickR(75, 160); far.rumbleAt = Math.max(far.rumbleAt, at + 10); }
  }

  const far = { rumbleAt: -1, roarAt: -1 };
  function rumble(at) {
    const opt = { gain: dB(-12) * pickR(0.6, 1), pan: pickR(-0.7, 0.7), rate: pickR(0.6, 0.8), lp: pickR(150, 220), send: 0, fadeIn: 1.5, bus: farBus };
    if (rand() < 0.5 || !play('far-rumble', at, opt)) play('thunder', at, { ...opt, gain: opt.gain * dB(-4) });
  }
  /** A giant thing miles away: a roar slowed and low-passed to its chest, softened by distance, one echo off the sea. */
  function roar(at) {
    const bufs = bank.roar; if (!bufs) return;
    const pick = Math.floor(rand() * bufs.length), pan = pickR(-0.8, 0.8), rate = pickR(0.5, 0.68), k = pickR(0.7, 1);
    play('roar', at, { pick, gain: dB(-10) * k, pan, rate, lp: pickR(170, 260), fadeIn: 1.2, send: 0.08, bus: farBus });
    play('roar', at + pickR(0.9, 1.6), { pick, gain: dB(-22) * k, pan: -pan * 0.5, rate, lp: 140, fadeIn: 1.5, send: 0.15, bus: farBus });
    play('sub-rumble', at + 0.3, { gain: dB(-18) * k, pan: pan * 0.3, rate: pickR(0.7, 0.85), lp: 110, send: 0, fadeIn: 1, bus: farBus });
  }

  /* ---- The motif while a door is open (MOTIFS above): faded in when its door opens, out when it settles ---- */
  let motifNow = { day: 0, g: null, drifts: [] };
  function motif(at, day) {
    if (day === motifNow.day) return;
    if (motifNow.g) { motifNow.g.gain.cancelScheduledValues(at); motifNow.g.gain.setValueAtTime(motifNow.g.gain.value, at); motifNow.g.gain.setTargetAtTime(0, at, 1.6); }
    motifNow = { day, g: null, drifts: [] };
    if (!day || !MOTIFS[day]) return;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.setTargetAtTime(1, at + 0.6, 1.4); g.connect(motifIn);
    motifNow.g = g;
    motifNow.drifts = MOTIFS[day].map(([name, lv, r]) => drift([name], g, dB(lv), [9, 16], 3, [r * 0.997, r * 1.003], 0.1));
    for (const d of motifNow.drifts) d.schedule(at);
  }

  function thunder(at, k, pan) {
    // a sub swell under the roll, arriving a little first: felt more than heard
    play('sub-rumble', at - 0.4, { gain: dB(-12) * (0.5 + 0.5 * k), pan: pan * 0.3, lp: 140, send: 0, rate: pickR(0.85, 1), bus: farBus });
    if (!play('thunder', at, { gain: dB(-7) * (0.5 + 0.5 * k), pan: pan * 0.6, lp: 320, send: 0, bus: farBus })) {
      // no recording yet: a slow swell of filtered noise
      const s = ctx.createBufferSource(); s.buffer = noise(ctx, 6, true, rand);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 70;
      const g = ctx.createGain(); g.gain.value = 0;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(dB(-4) * k, at + 1.6); g.gain.setTargetAtTime(0, at + 2, 1.2);
      s.connect(f).connect(g).connect(farBus); s.start(at); s.stop(at + 6);
    }
  }

  /* ---- Effects ---- */
  // voices sounding, by end time (onended never fires before an offline render starts)
  let ends = [];
  const cap = 28;
  const last = {};

  /** Play a variant of a recorded sound. Returns false when it is not loaded (the caller synthesises). */
  function play(name, at, { gain = 1, pan = 0, rate = 1, rateTo = 0, lp = 0, hp = 0, send = 0.15, from = null, len = 0, fadeOut = 0.05, fadeIn = 0, pick = -1, bus = null } = {}) {
    const bufs = bank[name];
    if (!bufs || !bufs.length) return false;
    ends = ends.filter((e) => e > at);
    if (ends.length >= cap) return true;
    // a different variant from last time
    let i = Math.floor(rand() * bufs.length);
    if (bufs.length > 1 && i === last[name]) i = (i + 1) % bufs.length;
    if (pick >= 0) i = pick % bufs.length;
    last[name] = i;
    const b = bufs[i];
    let off = 0;
    if (from === 'slice' && b.slices.length) off = b.slices[Math.floor(rand() * b.slices.length)];
    else if (from === 'any') off = rand() * Math.max(0, b.buffer.duration - (len || 0.5) * rate);
    else if (typeof from === 'number') off = Math.min(from, Math.max(0, b.buffer.duration - 0.1));
    const s = ctx.createBufferSource(); s.buffer = b.buffer; s.playbackRate.value = rate;
    let node = s;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
    if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; node.connect(f); node = f; }
    const g = ctx.createGain(); g.gain.value = gain; node.connect(g);
    const dur = len || (b.buffer.duration - off) / rate;
    if (rateTo) { s.playbackRate.setValueAtTime(rate, at); s.playbackRate.linearRampToValueAtTime(rateTo, at + dur); }
    if (fadeIn) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + fadeIn); }
    if (len) { g.gain.setValueAtTime(gain, at + Math.max(fadeIn, len - fadeOut)); g.gain.linearRampToValueAtTime(0, at + len); }
    if (bus) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p).connect(bus); if (send > 0) { const v = ctx.createGain(); v.gain.value = send; p.connect(v).connect(verb); } }
    else out(g, pan, send);
    s.start(at, off); s.stop(at + dur + 0.02);
    ends.push(at + dur);
    s.g = g;   // for release()
    return s;
  }

  function out(node, pan, send) {
    const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
    // inside a cue (D94): through the day's bus, which carries the echo send itself
    if (cur) { node.connect(p).connect(cur); return; }
    node.connect(p).connect(fxBus);
    if (send > 0) { const g = ctx.createGain(); g.gain.value = send; p.connect(g).connect(verb); }
  }

  // synthesised one-shots: the fallbacks, and the sounds that are better made than recorded
  function thud(at, k, pan, f = 58, decay = 0.32) {
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * 1.7, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.07);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(k, at + 0.004); g.gain.setTargetAtTime(0, at + 0.01, decay / 3);
    o.connect(g); out(g, pan, 0.1); o.start(at); o.stop(at + decay * 2 + 0.05);
    const n = ctx.createBufferSource(); n.buffer = clickNoise;
    const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 900;
    const ng = ctx.createGain(); ng.gain.value = k * 0.35;
    n.connect(nf).connect(ng); out(ng, pan, 0.05); n.start(at);
  }
  function tick(at, k, pan, f = 1800, ring = 0.03) {
    const n = ctx.createBufferSource(); n.buffer = clickNoise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6;
    const g = ctx.createGain(); g.gain.value = k;
    n.connect(bp).connect(g); out(g, pan, 0.2); n.start(at);
    // a low knock under it, so even a tick has weight
    const o = ctx.createOscillator(); o.frequency.value = 140;
    const og = ctx.createGain(); og.gain.setValueAtTime(k * 0.5, at); og.gain.setTargetAtTime(0, at + 0.004, ring);
    o.connect(og); out(og, pan, 0); o.start(at); o.stop(at + ring * 6);
  }
  function hum(at, k, pan, dur) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(k, at + 0.03); g.gain.setTargetAtTime(0, at + dur * 0.4, dur / 3);
    for (const [f, l] of [[50, 1], [100, 0.5], [150, 0.25]]) { const o = ctx.createOscillator(); o.frequency.value = f; const og = ctx.createGain(); og.gain.value = l; o.connect(og).connect(g); o.start(at); o.stop(at + dur * 2); }
    out(g, pan, 0.1);
  }
  function hush(at, k, pan, { from = 300, to = 900, dur = 0.5, q = 2 } = {}) {
    const n = ctx.createBufferSource(); n.buffer = puffNoise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(from, at); bp.frequency.exponentialRampToValueAtTime(to, at + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(k, at + dur * 0.6); g.gain.linearRampToValueAtTime(0, at + dur);
    n.connect(bp).connect(g); out(g, pan, 0.25); n.start(at); n.stop(at + dur + 0.05);
  }
  const clickNoise = (() => { const sr = ctx.sampleRate, n = Math.round(0.012 * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (rand() * 2 - 1) * Math.exp(-i / (0.0025 * sr)); return b; })();
  const puffNoise = noise(ctx, 1.5, false, rand);

  /** A rattle on held frames: ticks at fps for dur, falling away. */
  function rattle(at, k, pan, dur, fps, f) {
    const n = Math.max(1, Math.round(dur * fps));
    for (let i = 0; i < n; i++) {
      if (rand() < 0.3) continue;
      const kk = k * (1 - i / n) * pickR(0.5, 1);
      if (!play('tick', at + i / fps, { gain: kk, pan, rate: pickR(0.7, 1.1), lp: 3000 })) tick(at + i / fps, kk * 0.6, pan, f * pickR(0.8, 1.2));
    }
  }

  /** A door move from its signature (calendar/knocks.js), at its onset. k: its strength, n: boards. */
  function move(at, kind, prm = {}, k = 1, pan = 0, n = 6, delays = null) {
    const amt = (d) => k * clamp((prm.amt ?? d) / d, 0.4, 2.2);
    switch (kind) {
      case 'give': {
        const s = amt(0.1);
        if (!play('knock', at, { gain: dB(-4) * Math.min(1.4, s), pan, rate: pickR(0.85, 1), lp: 2200 })) thud(at, dB(-6) * s, pan, 70);
        thud(at, dB(-14) * s, pan, 48, 0.4);
        break;
      }
      case 'push': {
        const s = k * clamp((prm.depth ?? 0.03) / 0.03, 0.4, 2);
        thud(at, dB(-8) * s, pan, 38, 0.6);
        play('thud', at, { gain: dB(-8) * s, pan, rate: 0.8, lp: 600 });
        break;
      }
      case 'jerk': {
        const s = amt(0.22);
        if (!play('tick', at, { gain: dB(-6) * s, pan, rate: 0.75, lp: 2500 })) tick(at, dB(-10) * s, pan, 1100);
        play('creak', at + 0.01, { gain: dB(-14) * s, pan, from: 'slice', len: 0.35, rate: 0.9, lp: 1800 });
        break;
      }
      case 'wave': {
        const s = amt(0.14), gap = prm.gap ?? 0.06;
        for (let i = 0; i < n; i++) {
          const d = delays ? delays[i] : i;
          const p = pan + ((i / Math.max(1, n - 1)) - 0.5) * 0.35;
          // on 12 fps cuts, like the boards
          const t = at + Math.ceil(d * gap * 12 - 1e-6) / 12;
          if (!play('knock', t, { gain: dB(-15) * s, pan: p, rate: pickR(1.1, 1.35), lp: 1800 })) tick(t, dB(-14) * s, p, 900);
        }
        break;
      }
      case 'knock': {
        const s = amt(0.008);
        if (!play('knock', at, { gain: dB(-2) * Math.min(1.5, s), pan, rate: pickR(0.9, 1.05) })) thud(at, dB(-4) * s, pan, 80, 0.2);
        break;
      }
      case 'lift': {
        const s = amt(0.025);
        if (!play('latch', at, { gain: dB(-10) * s, pan, rate: pickR(0.8, 0.95), lp: 4000 })) tick(at, dB(-10) * s, pan, 2600);
        break;
      }
      case 'shiver': rattle(at, dB(-24) * k, pan, prm.dur ?? 0.3, 24, 2400); break;
      case 'tremble': rattle(at, dB(-18) * k * clamp((prm.amt ?? 0.04) / 0.04, 0.5, 2), pan, prm.dur ?? 0.5, prm.fps ?? 12, 1400); break;
      case 'flare': hum(at, dB(-26) * k * clamp(prm.amt ?? 0.8, 0.2, 1.5), pan, (prm.hold ?? 0.08) + (prm.back ?? 0.36) + 0.3); break;
      case 'flicker': rattle(at, dB(-30) * k, pan, prm.dur ?? 0.5, 12, 3500); break;
      case 'lurch': {
        const m = Math.abs(prm.x || 0) + Math.abs(prm.y || 0) + Math.abs(prm.z || 0) + Math.abs(prm.rz || 0) * 4;
        const s = k * clamp(m / 0.025, 0.4, 1.4);
        if (!play('thud', at, { gain: dB(-7) * s, pan, rate: pickR(0.75, 0.9) })) thud(at, dB(-4) * s, pan, 45, 0.5);
        play('hull-groan', at + 0.05, { gain: dB(-16) * s, pan, rate: pickR(0.8, 1), lp: 500, len: 1.6, fadeOut: 0.8, from: pickR(0, 2) });
        break;
      }
      case 'emit': emit(at, prm, k, pan); break;
    }
  }

  function emit(at, prm, k, pan) {
    const s = k * clamp((prm.count ?? 10) / 12, 0.3, 1.6);
    switch (prm.kind) {
      case 'rust': case 'paint': play('grit', at + 0.03, { gain: dB(-18) * s, pan, rate: pickR(0.8, 1), len: 0.7, fadeOut: 0.3 }); break;
      case 'drip': play('drip', at + pickR(0.1, 0.3), { gain: dB(-16) * s, pan, rate: pickR(0.8, 0.95), from: 'slice', len: 0.6, fadeOut: 0.2 }); break;
      case 'dust': case 'spore': hush(at, dB(-28) * s, pan, { from: 500, to: 260, dur: 0.6, q: 1 }); break;
      case 'suck': hush(at, dB(-22) * s, pan, { from: 280, to: 1100, dur: 0.7, q: 3 }); break;
      case 'fibre': tick(at, dB(-28) * s, pan, 3200, 0.06); break;
    }
  }

  /* ---- Horror cues (docs/HORROR-CONTRACT.md, "Sound") ---- */
  const scrapes = new Map();
  /** Play a material's layers for one cue. False when none of its recordings is loaded yet. */
  function layers(at, list, g, rate, lp, pan) {
    let any = false;
    for (const [name, d, r0, r1, o = {}] of list) {
      any = play(name, at, { gain: g(d), pan, rate: rate * pickR(r0, r1), lp: Math.min(lp, o.lp || 20000), hp: o.hp || 0,
        from: o.slice ? 'slice' : o.from || null, len: o.len || 0, fadeOut: o.fadeOut || 0.05 }) || any;
    }
    return any;
  }
  const voiceAt = new Map();
  function voice(at, v, name, s, pan, lp, day) {
    if (!v || !v.on.includes(name) || s < v.min || at < (voiceAt.get(day) ?? -1)) return;
    const [n, d, r0, r1] = v.say[Math.floor(rand() * v.say.length)];
    if (!play(n, at + pickR(0, 0.04), { gain: dB(d) * clamp(0.55 + 0.5 * s, 0, 1.1), pan, rate: pickR(r0, r1), lp: Math.max(lp, 1800), send: 0.14, fadeOut: 0.15 })) return;
    voiceAt.set(day, at + pickR(v.rest[0], v.rest[1]));
  }
  function cue(at, name, o = {}) {
    const d = o.day || Math.floor((o.key || 0) / 100);
    // the entity's own sounds go through its day's bus, so a cut (D94) stops what is still ringing
    const B = CUTS && d ? busFor(d) : null;
    if (B?.cut && at > B.cutAt + 0.25) { lift(B.fx, at); B.cut = false; } // a sound after the cut: it has woken
    cur = B ? B.fx : null;
    try { cue0(at, name, o); } finally { cur = null; }
    const P = SCORE && perf.get(d);
    if (P && P.score?.cue && !B?.cut && !P.hushed) { P.pan = o.pan || 0; P.score.cue(P, name, clamp(o.strength ?? 0.5, 0, 1.5), Math.max(at, ctx.currentTime), kit); }
  }
  function cue0(at, name, { strength = 0.5, bulk = 0.3, pan = 0, depth = 0, key = 0, day = 0 } = {}) {
    const s = clamp(strength, 0, 1.5), big = clamp(bulk);
    const rate = 1.15 - 0.45 * big, lp = 5000 * (1 - 0.7 * clamp(depth)) + 300;
    const g = (d) => dB(d) * s * (0.6 + 0.6 * big);
    const d = day || Math.floor(key / 100), fam = DAY_MATERIAL[d], mat = MATERIALS[fam] || MATERIALS.wood;
    voice(at, VOICES[fam], name, s, pan, lp, d);
    // the horror's own material; the synthesised clicks below only stand in until the recordings have loaded
    if (name !== 'scrape' && name !== 'crumble' && mat[name] && layers(at, mat[name], g, rate, lp, pan)) {
      // a heavy move also moves air: a little sub under the big ones
      if ((name === 'thud' || name === 'snap') && big > 0.5) thud(at, g(-20), pan, 50 - 15 * big, 0.3);
      return;
    }
    switch (name) {
      case 'rumble':                               // door 24: the whole calendar shaken
        play('sub-rumble', at, { gain: g(-5), pan: pan * 0.3, rate: pickR(0.8, 0.95), lp: 160, send: 0.05, len: 2.6, fadeIn: 0.08, fadeOut: 1.1 });
        play('hull-groan', at + 0.05, { gain: g(-11), pan, rate: pickR(0.6, 0.75), lp: 700, len: 2.4, fadeOut: 1, from: pickR(0, 2) });
        break;
      case 'tick': if (!play('tick', at, { gain: g(-8), pan, rate: rate * pickR(0.9, 1.1), lp })) tick(at, g(-12), pan, 1600 / rate); break;
      case 'snap':
        if (!play('tick', at, { gain: g(-4), pan, rate: rate * 0.8, lp })) tick(at, g(-8), pan, 1000);
        thud(at, g(-14), pan, 70 - 25 * big, 0.2);
        break;
      case 'thud': if (!play('thud', at, { gain: g(-4), pan, rate, lp: Math.min(lp, 1500) })) thud(at, g(-6), pan, 70 - 30 * big, 0.25 + 0.3 * big); break;
      case 'wet': play('wet-click', at, { gain: g(-6), pan, rate: rate * pickR(0.85, 1.1), from: 'slice', len: 0.22, lp }); break;
      case 'creak': play('creak', at, { gain: g(-12), pan, rate: rate * 0.85, from: 'slice', len: 0.5, fadeOut: 0.2, lp: 2200 }); break;
      case 'crumble': play('grit', at, { gain: g(-8), pan, rate: rate * pickR(0.75, 0.95), len: 1.1, fadeOut: 0.4, lp: Math.min(lp, 3200) }); break;
      case 'scrape': {
        // a held voice: started on the first call, kept while the calls keep coming, let go 0.12 s after the last
        let v = scrapes.get(key);
        if (!v || v.until < at) {
          const bufs = bank[mat.scrape] || bank['rust-scrape'] || bank['scratch'];
          if (!bufs) break;
          const b = bufs[Math.floor(rand() * bufs.length)];
          const src = ctx.createBufferSource(); src.buffer = b.buffer; src.loop = true; src.playbackRate.value = rate;
          const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(lp, 2600);
          const gn = ctx.createGain(); gn.gain.value = 0;
          src.connect(f).connect(gn); out(gn, pan, 0.15);
          src.start(at, rand() * b.buffer.duration);
          v = { src, gn, until: at, day: Math.floor(key / 100) }; scrapes.set(key, v);
        }
        v.gn.gain.setTargetAtTime(g(-14), at, 0.03);
        v.until = at + 0.12;
        v.gn.gain.setTargetAtTime(0, v.until, 0.05);
        v.src.stop(v.until + 0.4);
        break;
      }
    }
  }

  /* ---- Contact: a press on the boards (doors.js touch) ---- */
  const contacts = new Map();
  function contact(at, day, pressure, pan) {
    let c = contacts.get(day);
    if (!c) contacts.set(day, (c = { p: 0, peak: 0, creakAt: -9, pressAt: -9, lastAt: -9 }));
    if (at - c.lastAt > 0.1) { c.p = 0; c.peak = 0; } // doors.js stops calling once the boards are still
    c.lastAt = at;
    if (pressure > 0.12 && c.p < 0.05 && at - c.pressAt > 0.25) {
      play('press', at, { gain: dB(-10) * clamp(pressure * 1.5, 0.3, 1.2), pan, rate: pickR(0.8, 1), lp: 2000 });
      c.pressAt = at; c.peak = pressure;
    }
    // a board bending further under a growing weight creaks, rarely
    if (pressure > c.peak + 0.25 && at - c.creakAt > 1.4) {
      play('creak', at, { gain: dB(-20) * clamp(pressure, 0.3, 1), pan, rate: pickR(0.7, 0.85), from: 'slice', len: 0.6, fadeOut: 0.3, lp: 1600 });
      c.creakAt = at; c.peak = pressure;
    }
    if (pressure < 0.05) c.peak = 0;
    c.p = pressure;
  }

  /** A heavy wooden door straining on rusted hinges, synthesised per door (Robin, 2026-12-05: "sounds a bit like
   *  a creaky sort of spring ... proper, heavy, wooden ... really rusty hinges ... cracking and creaking under the
   *  strain ... vary per door"). The recorded hinge, played with a rising rate, was a thin whine gliding up from
   *  about 1.1 to 1.8 kHz: the spring. This is the mechanism instead. A hinge pin that sticks and slips gives a
   *  train of small impacts; each one rings the door's own wood (four body modes, 95 Hz to 1.6 kHz, drawn per
   *  door) so the creak is low and woody. The pulse rate is the creak's pitch: a few slips a second while the
   *  wood takes the shove (each one heard as its own groan), then a wandering 18 to 80 a second as the door
   *  swings, with catches where it stops and lurches. Where the rust bites the slips run fast (150 to 260 a
   *  second) through the iron's ring: a short rough squeal, never a clean tone. Fibres crack on the jolt.
   *  Every number comes from a seed on the day, so each door strains its own way. About 1 ms to make, cached. */
  const creaks = new Map();
  function creakBuffer(day) {
    if (creaks.has(day)) return creaks.get(day);
    const sr = ctx.sampleRate, T = 1.32, n = Math.ceil(T * sr), buf = ctx.createBuffer(1, n, sr), y = buf.getChannelData(0);
    const r = rng(day * 104729 + 71), dr = (a, b) => a + r() * (b - a);
    const x = new Float32Array(n);                 // the excitation: wood and iron impacts
    const iron = new Float32Array(n);              // the part of it that rings the hinge, not the boards
    // the swing's pulse rate: from a slow grind to a faster groan, wandering, never a clean glide
    const f0 = dr(16, 26), f1 = dr(48, 82), wander = dr(0.18, 0.35);
    const catches = Array.from({ length: 1 + Math.floor(r() * 3) }, () => [dr(0.4, 1.05), dr(0.04, 0.09)]);
    const squeals = Array.from({ length: 1 + Math.floor(r() * 2.5) }, () => { const a = dr(0.36, 1.0); return [a, a + dr(0.07, 0.22), dr(150, 260)]; });
    let t = 0.0, w = 0, slow = 0;
    // the shove: fibres crack, two to five of them, and the first slips are slow and heavy
    const cracks = 2 + Math.floor(r() * 4);
    for (let c = 0; c < cracks; c++) {
      const at = Math.floor(dr(0.0, 0.2) * sr), a = dr(0.5, 1), len = Math.floor(dr(0.003, 0.012) * sr);
      for (let i = 0; i < len && at + i < n; i++) { const e = a * Math.exp(-i / (len / 3)) * (r() * 2 - 1); x[at + i] += e * 0.5; iron[at + i] += e * 0.25; }
    }
    while (t < 1.2) {
      let f, a, sq = 0;
      if (t < 0.3) { f = dr(5, 11); a = dr(0.55, 1); }                       // the jolt and the hold: single groans
      else {
        const u = (t - 0.3) / 0.9;                                                // the swing speeds up
        slow += (r() - 0.5) * 0.3; slow *= 0.9;                                    // a slow random wander in the rate
        f = (f0 + (f1 - f0) * u * u) * (1 + wander * slow) * (1 + (r() - 0.5) * 0.35);
        a = (0.35 + 0.65 * Math.min(1, u * 1.6)) * (0.6 + 0.4 * r());
        for (const [s0, s1, fs] of squeals) if (t > s0 && t < s1) { sq = Math.sin(Math.PI * (t - s0) / (s1 - s0)); f = f + (fs - f) * sq * (0.85 + 0.3 * r()); }
        for (const [c0, cl] of catches) if (t > c0 && t < c0 + cl) { t = c0 + cl; a *= 1.6; break; }   // stuck, then a lurch
      }
      const i = Math.floor(t * sr);
      if (i < n) { x[i] += a * (1 - 0.6 * sq); iron[i] += a * (0.15 + 0.85 * sq); if (i + 1 < n) { x[i + 1] -= a * 0.4; } }
      w++;
      t += 1 / Math.max(3, f);
    }
    // the wood: body modes [Hz, Q, gain] drawn per door; the iron: one ringing mode and its octave-ish partner
    const wood = [[dr(95, 150), 7, 0.35], [dr(220, 340), 9, 0.8], [dr(480, 760), 11, 1], [dr(1100, 1600), 14, 0.6]];
    const fe = dr(850, 1250), metal = [[fe, 28, 1.3], [fe * dr(2.3, 2.7), 34, 0.6]];
    const ring = (src, [f, q, g]) => {
      const rr = Math.exp(-Math.PI * (f / q) / sr), c = 2 * rr * Math.cos(2 * Math.PI * f / sr), b0 = (1 - rr * rr) * g;
      let y1 = 0, y2 = 0;
      for (let i = 0; i < n; i++) { const v = b0 * src[i] + c * y1 - rr * rr * y2; y2 = y1; y1 = v; y[i] += v; }
    };
    for (const m of wood) ring(x, m);
    for (const m of metal) ring(iron, m);
    // a little of the raw impacts for grit, then the fade at the dead stop
    let peak = 0;
    for (let i = 0; i < n; i++) { y[i] += x[i] * 0.08; const tt = i / sr; if (tt > 1.18) y[i] *= Math.max(0, 1 - (tt - 1.18) / 0.12); peak = Math.max(peak, Math.abs(y[i])); }
    if (peak > 0) for (let i = 0; i < n; i++) y[i] *= 0.9 / peak;
    creaks.set(day, buf);
    return buf;
  }

  /** The boards fold open (doors.js foldCurve: a jolt to a third by 0.14 s, caught until 0.3 s, then faster and
   *  faster into a dead stop at 1.2 s). The wood takes the shove (the strain recording, and the synthesised creak's
   *  cracks and slow groans), the hinges grind and catch as the swing speeds up, and the boards hit the side with a
   *  deep thud and a rattle. The recorded hinge only adds a little grit on the jolt, slowed, never as a glide. */
  function fold(at, pan, k = 1, day = 0) {
    const r = rng(day * 7919 + 13), dr = (a, b) => a + r() * (b - a);
    const hinge = Math.floor(r() * 4), rate = dr(0.6, 0.75) * pickR(0.97, 1.03), from = dr(0.1, 1.2);
    const STOP = 1.18; // FOLD_TIME, less the frame between the fold starting and this call
    if (HEAVY) return heavy(at, pan, k, day, r, dr, STOP);
    play('door-strain', at, { pick: Math.floor(r() * 2), gain: dB(-11) * k, pan, rate: dr(0.7, 0.85) * pickR(0.95, 1.05), lp: 2400, send: 0.1 });
    play('hinge-creak', at + 0.01, { pick: hinge, gain: dB(-24) * k, pan, rate, from, len: 0.24, fadeIn: 0.02, fadeOut: 0.1, lp: 2400, hp: 160, send: 0.12 });
    const s = ctx.createBufferSource(); s.buffer = creakBuffer(day); s.playbackRate.value = pickR(0.97, 1.03);
    const g = ctx.createGain(); g.gain.value = dB(-6) * k; s.connect(g); out(g, pan, 0.16);
    s.start(at); s.stop(at + 1.4);
    play('door-thud', at + STOP, { gain: dB(-4) * k, pan, rate: dr(0.75, 0.9) * pickR(0.97, 1.03), lp: 2200, send: 0.18 });
    thud(at + STOP, dB(-16) * k, pan, 44, 0.45);
    // the stack settling a moment later: a short groan of the wood
    play('creak', at + STOP + dr(0.25, 0.45), { gain: dB(-24) * k, pan, rate: dr(0.55, 0.7), from: 'slice', len: 0.5, fadeOut: 0.3, lp: 1400 });
  }

  /* ---- The timed motifs (D90, score.js) and the cut (D94) ---- */
  const buses = new Map(), perf = new Map();
  const notes = []; // every note scheduled, for the checks (tools/audio/motifs.py): day, name, at, fadeIn, stopped
  let roomBuf = null;
  const srand = rng(seed * 31 + 5);
  function lift(g, at, tc = 0.02) { g.gain.cancelAndHoldAtTime(at); g.gain.setTargetAtTime(1, at, tc); }
  function drop(g, at, tc) { g.gain.cancelAndHoldAtTime(at); g.gain.setTargetAtTime(0, at, tc); }
  /** A day's bus: fx (its own sounds: dry to the effects, a send to the shared room) and mo (its motif notes: dry,
   *  and through a small room of its own after which the tail gain sits, so a cut silences the echo too). */
  function busFor(day) {
    let B = buses.get(day);
    if (B) return B;
    const fx = ctx.createGain(), mo = ctx.createGain(), tail = ctx.createGain();
    fx.connect(fxBus);
    const fs = ctx.createGain(); fs.gain.value = 0.15; fx.connect(fs).connect(verb);
    mo.connect(scoreIn);
    roomBuf ||= room(ctx, 2.2, 0.6, rng(seed + 11));
    const conv = ctx.createConvolver(); conv.normalize = false; conv.buffer = roomBuf;
    const ms = ctx.createGain(); ms.gain.value = 0.22; mo.connect(ms).connect(conv).connect(tail).connect(scoreIn);
    B = { day, fx, mo, tail, dirty: null, cut: false, cutAt: -9 };
    buses.set(day, B);
    return B;
  }
  /** One note of a day's motif (score.js has the options). */
  function note(P, name, at, { pick = -1, rate = 1, rateTo = 0, level = 0, len = 0, fadeIn = 0, fadeOut = 0.08, lp = 0, hp = 0, fx = false, dirty = false, group = null, from = null } = {}) {
    const bufs = bank[name];
    if (!bufs || !bufs.length) return null;
    const i = pick >= 0 ? pick % bufs.length : Math.floor(srand() * bufs.length);
    let bus = fx ? P.bus.fx : P.bus.mo;
    if (dirty) {
      if (!P.bus.dirty) {
        // a soft distortion and a dull top for the choir: tanh at four times the drive, levelled back
        const sh = ctx.createWaveShaper(), n = 1025, c = new Float32Array(n);
        for (let j = 0; j < n; j++) { const x = (j / (n - 1)) * 2 - 1; c[j] = Math.tanh(4 * x) / Math.tanh(4); }
        sh.curve = c; sh.oversample = '2x';
        const pre = ctx.createGain(); pre.gain.value = 2.5;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
        const post = ctx.createGain(); post.gain.value = 0.35;
        pre.connect(sh).connect(f).connect(post).connect(P.bus.mo);
        P.bus.dirty = pre;
      }
      bus = P.bus.dirty;
    }
    const s = play(name, Math.max(at, ctx.currentTime), { pick: i, gain: normGain(bufs[i], 0.1) * dB(level + (P.score.gain || 0)), rate, rateTo, len, fadeIn, fadeOut, lp, hp, pan: P.pan * 0.8, bus, send: 0, from });
    if (s && s !== true) {
      const log = { day: P.day, name, at: Math.max(at, ctx.currentTime), fadeIn, from };
      if (notes.length < 5000) notes.push(log);
      P.notes.push({ s, at, group, log });
    }
    return s;
  }
  /** Stop the notes of a group (or all) that have not started by at. */
  function cancel(P, group, at) {
    P.notes = P.notes.filter((n) => {
      if (n.at < at - 4) return false;
      if ((group === null || n.group === group) && n.at > at + 0.005) { n.s.stop(at); n.log.stopped = at; return false; }
      return true;
    });
  }
  /** (D116) Let the notes of a group (or all) go from at: those sounding fade to nothing over d, those not started are
   *  dropped. */
  function release(P, group, at, d = 0.2) {
    P.notes = P.notes.filter((n) => {
      if (group !== null && n.group !== group) return true;
      if (n.at > at + 0.005) { n.s.stop(at); n.log.stopped = at; return false; }
      const g = n.s.g?.gain;
      if (g) {
        if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(at); else { g.cancelScheduledValues(at); g.setValueAtTime(g.value, at); }
        g.linearRampToValueAtTime(0, at + d);
      }
      n.s.stop(at + d + 0.02); n.log.stopped = at + d;
      return false;
    });
  }
  /** (D129) A synthesised note for a score, through the day's motif bus like k.note: kind 'kick' (a soft felt beater:
   *  a sine falling from f to f1 with its second harmonic, a little filtered noise on the strike) or 'bass' (two saws
   *  10 cents apart through a lowpass that closes from lp * 2.5 to lp, a quiet sine under them and one an octave up,
   *  so a laptop hears the harmonics of a low note), at f Hz, gliding to fTo over the note. level in dB as for k.note
   *  (0 is an RMS about 0.1 while it sounds). */
  function tone(P, at, { kind = 'bass', f = 61.74, f1 = 0, fTo = 0, len = 0.3, level = 0, lp = 400, fadeIn = 0.006, fadeOut = 0.08, group = null } = {}) {
    at = Math.max(at, ctx.currentTime);
    ends = ends.filter((e) => e > at);
    if (ends.length >= cap) return null;
    const amp = 0.14 * dB(level + (P.score.gain || 0)), srcs = [];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(amp, at + fadeIn);
    if (kind === 'kick') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f1 || f / 2.4, at + 0.09);
      o.connect(g); srcs.push(o);
      // its second harmonic, which is what a laptop speaker plays of it
      const o2 = ctx.createOscillator(), g2 = ctx.createGain(); g2.gain.value = 0.6;
      o2.frequency.setValueAtTime(2 * f, at); o2.frequency.exponentialRampToValueAtTime(2 * (f1 || f / 2.4), at + 0.09);
      o2.connect(g2).connect(g); srcs.push(o2);
      const n = ctx.createBufferSource(); n.buffer = clickNoise;
      const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 700;
      const ng = ctx.createGain(); ng.gain.value = 0.5;
      n.connect(nf).connect(ng).connect(g); srcs.push(n);
      g.gain.setTargetAtTime(0, at + fadeIn + 0.015, len / 4);
    } else {
      const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.Q.value = 0.8;
      lpf.frequency.setValueAtTime(lp * 2.5, at); lpf.frequency.setTargetAtTime(lp, at + 0.01, 0.07);
      const sg = ctx.createGain(); sg.gain.value = 0.5;
      sg.connect(lpf).connect(g);
      // [type, cents, multiple of f, level straight to the output or null for through the lowpass]
      for (const [type, det, m, lv] of [['sawtooth', -5, 1, null], ['sawtooth', 5, 1, null], ['sine', 0, 1, 0.25], ['sine', 0, 2, 0.35]]) {
        const o = ctx.createOscillator(); o.type = type; o.detune.value = det;
        o.frequency.setValueAtTime(f * m, at);
        if (fTo) { o.frequency.setValueAtTime(f * m, at + len * 0.25); o.frequency.exponentialRampToValueAtTime(fTo * m, at + len * 0.85); }
        if (lv) { const og = ctx.createGain(); og.gain.value = lv; o.connect(og).connect(g); } else o.connect(sg);
        srcs.push(o);
      }
      // a pluck falling to just over half, then let go: the value where the fall is met, so the let-go has no step
      const T = Math.max(fadeIn, len - fadeOut);
      g.gain.setTargetAtTime(amp * 0.55, at + fadeIn, len / 3);
      g.gain.setValueAtTime(amp * (0.55 + 0.45 * Math.exp(-(T - fadeIn) / (len / 3))), at + T); g.gain.linearRampToValueAtTime(0, at + len);
    }
    const p = ctx.createStereoPanner(); p.pan.value = clamp(P.pan * 0.4, -1, 1);
    g.connect(p).connect(P.bus.mo);
    for (const s of srcs) { s.start(at); s.stop(at + len + 0.05); }
    ends.push(at + len);
    const s = { g, stop: (t) => { for (const x of srcs) x.stop(Math.max(t, at)); } };
    const log = { day: P.day, name: 'synth-' + kind, at, fadeIn, from: null };
    if (notes.length < 5000) notes.push(log);
    P.notes.push({ s, at, group, log });
    return s;
  }
  const kit = { note, tone, cancel, release, r: (n) => 2 ** (n / 12) };

  /** A performing entity, ten times a second and on every change of phase (sound.js): its clock t, its phase,
   *  presentFor. Keeps the audio time of t = 0, starts the day's score at 0 and closes it when it settles. A clock
   *  that goes back is a replay: the score starts again. */
  function perform(at, day, t, phase, presentFor) {
    const B = busFor(day);
    if (B.cut || B.hushed) { lift(B.fx, at); lift(B.mo, at); lift(B.tail, at); B.cut = false; B.hushed = false; }
    if (!SCORE) return;
    let P = perf.get(day);
    if (!P || t < P.t - 0.3) {
      if (P) cancel(P, null, at);
      P = { day, t, off: at - t, phase, presentFor, started: false, ended: false, hushed: false, notes: [], n: 0, c: 0, last: {}, pan: P?.pan ?? 0, bus: B, score: SCORES[day] };
      perf.set(day, P);
    }
    P.t = t; P.off = at - t; P.presentFor = presentFor; P.hushed = false;
    if (!P.score) return;
    if (!P.started && t >= 0 && phase === 'present') { P.started = true; P.score.start?.(P, Math.max(at - t, ctx.currentTime), kit); }
    if (!P.ended && phase === 'settle') { P.ended = true; P.score.end?.(P, Math.max(at - (t - presentFor), ctx.currentTime), kit); }
    P.phase = phase;
  }
  /** The entity stops: cut by another door (fast: everything of the day's out in 0.2 s, D94), or settled by
   *  itself (the motif lets its notes ring and fades). */
  function hush(at, day, fast) {
    const B = buses.get(day), P = perf.get(day);
    if (P) P.hushed = true;
    if (fast && CUTS) {
      if (B) { drop(B.fx, at, 0.03); drop(B.mo, at, 0.03); drop(B.tail, at, 0.03); B.cut = true; B.cutAt = at; }
      if (P) { for (const n of P.notes) { const e = n.at <= at ? at + 0.2 : at; n.s.stop(e); n.log.stopped = e; } P.notes = []; }
      for (const v of scrapes.values()) if (v.day === day) v.src.stop(at + 0.2);
      if (motifNow.day === day && motifNow.g) { drop(motifNow.g, at, 0.03); motifNow = { day: 0, g: null, drifts: [] }; }
    } else if (B && SCORE) { drop(B.mo, at + 0.5, 0.8); drop(B.tail, at + 0.5, 0.8); B.hushed = true; }
  }

  /** D93: a heavier door. The bolt drawn on the jolt, a long low groan under the swing (the recorded oak door
   *  slowed, over the synthesised stick-slip creak, which still follows the fold's jolt and catch), the door
   *  slamming into its stop with a sub under it, and the groan of the boards settling after. */
  function heavy(at, pan, k, day, r, dr, STOP) {
    play('door-unbolt', at, { pick: Math.floor(r() * 2), gain: dB(-9) * k, pan, rate: dr(0.8, 0.92), lp: 3200, send: 0.08 });
    play('door-strain', at + 0.02, { pick: Math.floor(r() * 2), gain: dB(-14) * k, pan, rate: dr(0.65, 0.75), lp: 2000, send: 0.1 });
    play('door-groan', at + 0.1, { pick: Math.floor(r() * 2), gain: dB(-8) * k, pan, rate: dr(0.72, 0.8), len: STOP - 0.1, fadeIn: 0.05, fadeOut: 0.12, lp: 2200, send: 0.14 });
    const s = ctx.createBufferSource(); s.buffer = creakBuffer(day); s.playbackRate.value = pickR(0.97, 1.03);
    const lo = ctx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 1100;
    const g = ctx.createGain(); g.gain.value = dB(-8) * k; s.connect(lo).connect(g); out(g, pan, 0.16);
    s.start(at); s.stop(at + 1.4);
    play('door-slam', at + STOP - 0.01, { pick: Math.floor(r() * 2), gain: dB(-4) * k, pan, rate: dr(0.8, 0.9), lp: 3000, send: 0.22 });
    play('door-thud', at + STOP, { gain: dB(-8) * k, pan, rate: dr(0.7, 0.8), lp: 1600, send: 0.18 });
    thud(at + STOP, dB(-9) * k, pan, 38, 0.7);
    play('door-groan', at + STOP + dr(0.3, 0.45), { pick: Math.floor(r() * 2), gain: dB(-17) * k, pan, rate: dr(0.55, 0.62), from: 0.35, len: 0.8, fadeIn: 0.06, fadeOut: 0.4, lp: 1400, send: 0.2 });
  }

  return { ctx, start, stop, scene, move, cue, contact, fold, motif, perform, hush, notes, master, meter, limiter, bank };
}
