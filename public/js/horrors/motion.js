/* The house motion language: how every horror, and the doors, move. Researched in docs/MOTION.md.
 *
 * The idea in one line: stillness and sudden, wrong motion working against each other. Things
 * creep at an even, inanimate speed with no ease in; they hold dead still; then they change speed
 * and direction at once with no wind-up, and stop without slowing down. Parts of one creature keep
 * different time (one smooth, one on held frames), limbs lead from the tip, and nothing springs or
 * settles the way physics would.
 *
 * Every function here is a pure function of time and a seed: no state, no allocation, the same
 * answer for the same t. Horrors pose from s.t, so a replay, a reload or tools/clip.mjs stepping a
 * frame at a time all see the same motion. Values are plain numbers; use one call per channel. */

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, k) => a + (b - a) * k;

/** A seeded hash of two numbers to [0, 1). */
export function hash(a, b = 0) {
  const s = Math.sin(a * 127.1 + b * 311.7 + 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/* ---- Timing ------------------------------------------------------------------------------ */

/** Time held on a lower frame rate: 12 is "on twos" at 24 fps, 8 is "on threes". The part keeps
 *  its pose for a whole frame, then jumps: stop-motion judder. Use it on some parts of a creature
 *  and not others, so its parts keep different time. */
export const frames = (t, fps = 12) => Math.floor(t * fps + 1e-6) / fps;

/** A 0 to 1 progress cut into n held steps: the value jumps in n equal cuts, never between. */
export const steps = (x, n = 3) => Math.min(1, Math.floor(clamp01(x) * n + 1e-6) / n);

/** A snap: 0 before `at`, 1 after `at + dur`, crossed in n held steps (a few frames, no ease
 *  either side). The default is three steps in 0.08 s, which reads as one hard cut. */
export const snap = (t, at, dur = 0.08, n = 3) => steps((t - at) / dur, n);

/* ---- Eases: progress 0..1 to 0..1 ----------------------------------------------------------- */

export const ease = {
  /** Even speed from the first frame to the last: no wind-up, no slowing. Reads as inanimate,
   *  a thing being drawn along rather than moving itself. The default for reaching and withdrawing. */
  creep: (x) => clamp01(x),
  /** Accelerates the whole way and stops dead at full speed: no slow-out where the eye expects one. */
  strike: (x) => { x = clamp01(x); return x * x * x; },
  /** Jo-ha-kyu (Noh): begins slowly and evenly, breaks into speed, ends swiftly. The first 55% covers
   *  only 15% of the distance at an even crawl, then it accelerates into a dead stop. */
  jhk: (x) => {
    x = clamp01(x);
    if (x < 0.55) return 0.15 * (x / 0.55);
    const k = (x - 0.55) / 0.45;
    return 0.15 + 0.85 * k * k * k;
  },
  /** Full speed from the first frame, then a hard brake into the pose: no anticipation, a short
   *  heavy stop. For a part that lunges and is caught. */
  lunge: (x) => { x = clamp01(x); return 1 - Math.pow(1 - x, 4); },
  /** The rare natural move (smoothstep). Use it for at most one part per creature, so the rest look
   *  wrong against it. */
  smooth: (x) => { x = clamp01(x); return x * x * (3 - 2 * x); },
  /** Held at the start value until the end, then a cut. */
  cut: (x) => (x >= 1 ? 1 : 0),
  /** Three held steps across the interval. */
  step3: (x) => steps(x, 3),
  /** Six held steps across the interval: a slow stop-motion move. */
  step6: (x) => steps(x, 6),
};

/**
 * A keyed pose track: pose to pose with holds between. Build it once with keys
 * `[time, value, how]`; `how` names the ease used to arrive at that key from the one before
 * (default 'creep'), or 'snap' for a three-step cut lasting the whole interval. Before the first key
 * it holds the first value; after the last, the last. Returns `at(t)`.
 *
 *   const reach = track([[0, 0], [0.4, 0, 'cut'], [2.0, 1, 'creep'], [2.7, 1], [2.78, 1.3, 'snap']]);
 *   reach(t)
 *
 * Holds are a key repeating the previous value. A pose that is "suddenly somewhere else" is a short
 * interval (2 to 5 frames) with 'snap'.
 */
export function track(keys) {
  const n = keys.length, T = new Float64Array(n), V = new Float64Array(n), E = [];
  for (let i = 0; i < n; i++) {
    const [t, v, how = 'creep'] = keys[i];
    T[i] = t; V[i] = v;
    if (how !== 'snap' && !ease[how]) throw new Error(`motion.track: no ease called "${how}"`);
    E.push(how === 'snap' ? ease.step3 : ease[how]);
  }
  const at = (t) => {
    if (t <= T[0]) return V[0];
    for (let i = 1; i < n; i++) {
      if (t < T[i]) return lerp(V[i - 1], V[i], E[i]((t - T[i - 1]) / (T[i] - T[i - 1])));
    }
    return V[n - 1];
  };
  at.end = T[n - 1];
  return at;
}

/**
 * A clock that stops. `holds` is a list of `[at, for, jump]`: at `at` seconds the clock freezes for
 * `for` seconds, then jumps forward by `jump` seconds of motion in one snap (0.07 s, three frames)
 * and runs on. Drive all of a creature's continuous motion (sway, drift, crawl) from the warped clock
 * and the whole thing holds dead still together, then is suddenly elsewhere. Holds in time order.
 */
export function freeze(holds) {
  return (t) => {
    let shift = 0;
    for (const [at, dur, jump = 0] of holds) {
      if (t < at) break;
      if (t < at + dur) return at - shift;
      shift += dur - jump * snap(t, at + dur, 0.07);
    }
    return t - shift;
  };
}

/* ---- Limbs and parts ------------------------------------------------------------------------ */

/**
 * The delay for a part `u` along a limb (0 root, 1 tip), in seconds, to subtract from t:
 *  'tip'   the tip moves first and the root follows (the reverse of drag): a limb that is led, not
 *          lifted, as if pulled from outside;
 *  'root'  natural drag, root first (use sparingly, as the contrast);
 *  'scatter' a seeded order that is neither: segments start in an order that has nothing to do
 *          with where they are.
 * `spread` is the total delay from first to last part.
 */
export function lead(u, spread = 0.3, order = 'tip', seed = 0) {
  if (order === 'tip') return (1 - u) * spread;
  if (order === 'root') return u * spread;
  return hash(Math.round(u * 64), seed + 9) * spread;
}

/**
 * A yank: a part pulled by something else, at moments of its own choosing (Mama's limbs on
 * monofilament, docs/MOTION.md). Time is cut into windows of `every` seconds; in a window, with
 * probability `chance`, there is one yank at a seeded moment. A yank jumps to a seeded size in `hit`
 * seconds (two or three frames), holds for `hold`, then creeps back evenly over `back` seconds, with no
 * overshoot. Returns -1 to 1 (a signed size; scale it yourself). Start no yanks before `from`.
 */
export function yank(t, seed = 0, { every = 1.4, chance = 0.7, hit = 0.05, hold = 0.35, back = 0.9, from = 0 } = {}) {
  let v = 0;
  const w = Math.floor(t / every);
  for (let k = w - 2; k <= w; k++) {
    if (k < 0 || hash(k, seed) > chance) continue;
    const at = k * every + hash(k, seed + 1) * every * 0.8;
    if (at < from) continue;
    const dt = t - at;
    if (dt < 0) continue;
    const size = (hash(k, seed + 2) < 0.5 ? -1 : 1) * (0.45 + 0.55 * hash(k, seed + 3));
    let k1;
    if (dt < hit) k1 = steps(dt / hit, 2);
    else if (dt < hit + hold) k1 = 1;
    else k1 = 1 - clamp01((dt - hit - hold) / back);
    if (Math.abs(size * k1) > Math.abs(v)) v = size * k1;
  }
  return v;
}

/**
 * Where an eye, a head or a tip is aimed, as a value from -1 to 1 that holds dead still, then
 * jumps to a new seeded value in `hit` seconds: the way eyes really move (saccades), which makes a
 * smooth glide look mechanical by comparison. A new target every `every` seconds, give or take
 * `jitter` of that. Use two seeds for yaw and pitch.
 */
export function glance(t, seed = 0, { every = 1.1, jitter = 0.5, hit = 0.04 } = {}) {
  const k = Math.floor(t / every);
  const due = (i) => i * every + (hash(i, seed + 5) - 0.5) * jitter * every;
  const i = t >= due(k + 1) ? k + 1 : t < due(k) ? k - 1 : k;
  const prev = hash(i - 1, seed) * 2 - 1, next = hash(i, seed) * 2 - 1;
  return lerp(prev, next, steps((t - due(i)) / hit, 2));
}

/**
 * Breathing that is not quite breathing: draws in slowly and evenly, holds full, lets go in one quick
 * drop, holds empty. Each part gets its own period from its seed (within 20% of `period`), so no two
 * parts breathe together. Returns 0 (empty) to 1 (full).
 */
export function breath(t, seed = 0, period = 2.6) {
  const P = period * (0.8 + 0.4 * hash(seed, 3));
  const x = ((t / P + hash(seed, 4)) % 1 + 1) % 1;
  if (x < 0.55) return x / 0.55;           // in, even
  if (x < 0.72) return 1;                   // held
  if (x < 0.8) return 1 - steps((x - 0.72) / 0.08, 2);   // out, in two cuts
  return 0;                                  // held empty
}

/**
 * Stillness, then a decision: 0 until `at`, then the chosen ease to 1 over `dur`. The default is a
 * strike (no wind-up, accelerating into a dead stop). Use it for one move that ends a long hold.
 */
export const decide = (t, at, dur = 0.25, how = 'strike') => ease[how]((t - at) / dur);

/**
 * Catch on contact: a part travelling `s` (distance along its path, any units) that meets something
 * at `at` stops there for `hold` (measured in path distance the motion would have covered), then slips
 * past in a snap. Feed it the free path distance; it returns the caught one. Pair with kit.touch at
 * the contact while it is held.
 */
export function caught(s, at, hold) {
  if (s <= at) return s;
  if (s <= at + hold) return at;
  return s - hold * (1 - steps((s - at - hold) / (hold * 0.25 + 1e-6), 3));
}

/* ---- Stop-motion in CG: mass, grids, boil, fixation (docs/MOTION.md, "Stop-motion in CG") ---------- */

/** Time on a pose grid at 60 fps: held for `n` frames, then the next pose. `phase` shifts the grid by
 *  whole frames so two parts on the same n do not step together. n = 1 is smooth (ones). */
export const onGrid = (t, n = 2, phase = 0, fps = 60) =>
  (n <= 1 ? t : (Math.floor((t * fps - phase) / n + 1e-6) * n + phase) / fps);

/** Which pose a part on a grid is showing: an integer that changes once per pose. Seed boil with it. */
export const poseIndex = (t, n = 2, phase = 0, fps = 60) => Math.floor((t * fps - phase) / Math.max(1, n) + 1e-6);

/**
 * Mass along a limb. `w` is how thick the point is, 1 at the thickest (the root) to 0 at the thinnest
 * (the tip). Returns how to time that point:
 *  lag     seconds to subtract from t: the thick end is late, the tip leads;
 *  smooth  0..1, how much of its pose comes from smooth time (1 at the root, 0 out along the limb);
 *  twitch  0..1, how much small, quick, stepped correction it takes (most at the tip).
 * Pose the point at smooth time and at grid time and mix by `smooth`; add twitch on top.
 */
export function mass(w, { lag = 0.1, from = 0.55, to = 0.9 } = {}) {
  const k = clamp01((w - from) / (to - from));
  return { lag: lag * w, smooth: k * k * (3 - 2 * k), twitch: (1 - w) * (1 - w) };
}

/** Boil: the small pose-to-pose wobble of a hand-moved puppet, -1..1, a new value on each pose of the
 *  grid and held between. Scale it to a few thousandths of a unit; keep it off smooth parts. */
export const boil = (t, seed = 0, n = 2, phase = 0) => hash(poseIndex(t, n, phase), seed) * 2 - 1;

/** A smooth, slow heave from 0 to 1 and back, for the body's weight and breath on the smooth layer.
 *  Its own period per seed, within 20% of `period`. */
export function heave(t, seed = 0, period = 2.4) {
  const P = period * (0.8 + 0.4 * hash(seed, 7));
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / P + hash(seed, 8)));
}

/**
 * A staring eye that is alive: slow drift on the smooth layer plus microsaccades, tiny jumps of a frame
 * at seeded moments, about two a second. -1..1; scale it to a few hundredths of a radian, and use the
 * big `glance` only where the eye means to look somewhere else. Two seeds for yaw and pitch.
 */
export function fixate(t, seed = 0, { every = 0.5 } = {}) {
  const drift = 0.5 * Math.sin(t * 1.3 + hash(seed, 9) * 6.28) + 0.3 * Math.sin(t * 2.9 + hash(seed, 10) * 6.28);
  return 0.6 * drift + 0.5 * glance(t, seed + 31, { every, jitter: 0.7, hit: 1 / 60 });
}
