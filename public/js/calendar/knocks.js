/* The click: what a door does the moment it is pressed, before its horror has loaded. Every door has
 * its own signature, built from one small set of moves on one clock, so all 24 feel like the same
 * place (Robin, 2026-12-04: "a unique 'click' animation or event for each individual door, immediate,
 * punchy", "something that can hide the fact there might be a short delay in opening it", "sharper
 * movements, jarring easing - though standardised so everything feels similarly themed").
 *
 * The rules every signature keeps:
 *  - It starts on the frame of the press: the first move reaches full size within HIT (0.05 s).
 *  - Later moves land on the beat, BEAT = 0.24 s: the answer, the second knock, the stepped flare.
 *  - Moves arrive at full speed and stop dead (lunge), hold still, then let go accelerating into a
 *    dead stop (strike): nothing eases in, nothing bounces.
 *  - Secondary motion (shivers, flickers, tremors) runs on held frames at 12 fps, as stop-motion.
 *  - While the horror is still loading, the opening move repeats every 3 beats at half strength, so
 *    the door is visibly being worked on from inside rather than stuck.
 *
 * A signature is a list of events, each `[beat, kind, params]`. The kinds are the moves below; the
 * director (doors.js) adds what they return to the boards, the lamp and the box each frame. Particles
 * (rust, dust, water, spores) come from one instanced mesh built at boot, so nothing compiles on a
 * click. */
import * as THREE from 'three/webgpu';
import { PALETTE } from '../horrors/kit.js';
import { frames, steps, ease, hash } from '../horrors/motion.js';

export const BEAT = 0.24;
/** Gain on each move's strength. The board and box moves play at twice their written amounts (Robin wanted
 *  the clicks punchy, 5 Dec); the lamp moves stay as written. The fold clamp in folding.js still applies. */
export const PUNCH = { give: 2, push: 2, jerk: 2, wave: 2, knock: 2, lift: 2, shiver: 2, tremble: 2, lurch: 2 };   // seconds: every later move in a signature lands on a beat
export const HIT = 0.05;    // seconds: every first move is at full size this soon after the press
const ECHO_FROM = 2 * BEAT, ECHO_EVERY = 3 * BEAT, ECHO_K = 0.5;

/** Out to 1 at full speed in `hit`, held for `hold`, then let go over `back`: accelerating, it stops dead
 *  at 0. With `held`, time is on 12 fps frames, so the move is cut rather than drawn. */
function pulse(t, hold, back, { hit = HIT, held = false } = {}) {
  if (t < 0) return 0;
  if (held) t = Math.ceil(t * 12 - 1e-6) / 12; // on 12 fps cuts, the first cut on the press frame
  if (t < hit) return ease.lunge(t / hit);
  t -= hit + hold;
  if (t <= 0) return 1;
  if (t >= back) return 0;
  return 1 - ease.strike(t / back);
}

/** Boards picked by a spec: 'all', 'odd', 'even', 'mid', 'last' (the free end), a number, a negative
 *  number counted from the free end, or a list of those. */
function pick(spec, n) {
  if (Array.isArray(spec)) return spec.flatMap((s) => pick(s, n));
  if (spec === 'all') return [...Array(n).keys()];
  if (spec === 'odd') return [...Array(n).keys()].filter((i) => i % 2 === 1);
  if (spec === 'even') return [...Array(n).keys()].filter((i) => i % 2 === 0);
  if (spec === 'mid') return [n >> 1];
  if (spec === 'last') return [n - 1];
  const i = spec < 0 ? n + spec : spec;
  return [Math.max(0, Math.min(n - 1, i))];
}

/** The order boards move in for a wave, as a delay index per board. */
function order(how, i, n, seed) {
  const m = (n - 1) / 2;
  switch (how) {
    case 'left': return i;
    case 'right': return n - 1 - i;
    case 'mid': return Math.round(Math.abs(i - m));
    case 'ends': return Math.round(m - Math.abs(i - m));
    case 'odd-even': return i % 2 === 1 ? 0 : 1;
    case 'scatter': return Math.floor(hash(i, seed) * n);
    default: return i;
  }
}

/* ---- The moves. Each adds into fx; t is seconds since the move's beat, k its strength. ----
 * fx: a[] extra fold per board (rad, inward), bz[] board z (outward +), y[] board lift, sx[]/sy[] the
 * painted face sliding on its board, z the whole door pushed in (negative), lamp (added to the lamp),
 * tint (a colour) with tintK, lurch {x, y, z, rz} for the whole box. */
const MOVES = {
  // the boards slam in a crack: all of them, or some
  give(fx, t, k, { amt = 0.1, boards = 'all', hold = 0.12, back = 0.3, held = false }) {
    const v = amt * k * pulse(t, hold, back, { held });
    for (const i of pick(boards, fx.n)) fx.a[i] += v;
  },
  // the whole door pushed back into the box, as if leant on from outside
  push(fx, t, k, { depth = 0.03, hold = 0.15, back = 0.35 }) {
    fx.z -= depth * k * pulse(t, hold, back);
  },
  // one board snaps out of sequence, in held frames
  jerk(fx, t, k, { board = 'mid', amt = 0.22, hold = 0.1, back = 0.25 }) {
    const v = amt * k * pulse(t, hold, back, { held: true });
    for (const i of pick(board, fx.n)) { fx.a[i] += v; fx.bz[i] -= v * 0.04; }
  },
  // the boards go one after another, `gap` seconds apart, in an order
  wave(fx, t, k, { from = 'right', amt = 0.14, gap = 0.06, hold = 0.06, back = 0.22, seed = 1 }) {
    // boards fold in pairs (folding.js), so each board is also pressed in on its own, in the same order
    for (let i = 0; i < fx.n; i++) {
      const v = amt * k * pulse(t - order(from, i, fx.n, seed) * gap, hold, back, { held: true });
      fx.a[i] += v; fx.bz[i] -= v * 0.05;
    }
  },
  // a knock from inside: the board thumps outward a few millimetres, its paint shivers
  knock(fx, t, k, { board = 'mid', amt = 0.008, hold = 0.02 }) {
    const v = amt * k * pulse(t, hold, 0.08, { hit: 0.03 });
    for (const i of pick(board, fx.n)) fx.bz[i] += v;
    fx.lurch.z += v * 0.6; // the box jolts towards you with it
    MOVES.shiver(fx, t, k * 0.6, { amp: 0.006, dur: 0.16, boards: board });
  },
  // the latch springs: a board jumps up and drops back in cuts
  lift(fx, t, k, { board = 'last', amt = 0.025, hold = 0.12, back = 0.18 }) {
    const v = amt * k * pulse(t, hold, back, { held: true, hit: 0.04 });
    for (const i of pick(board, fx.n)) fx.y[i] += v;
  },
  // the painted face slides on its boards, jittering on held frames
  shiver(fx, t, k, { amp = 0.006, dur = 0.3, boards = 'all', seed = 3 }) {
    if (t < 0 || t > dur) return;
    const f = frames(t, 24), fall = 1 - t / dur;
    for (const i of pick(boards, fx.n)) {
      fx.sx[i] += amp * k * fall * (hash(f * 24, i + seed) * 2 - 1);
      fx.sy[i] += amp * k * fall * 0.6 * (hash(f * 24, i + seed + 7) * 2 - 1);
    }
  },
  // every board twitches on its own, small, on held frames
  tremble(fx, t, k, { amt = 0.04, dur = 0.5, fps = 12, seed = 5 }) {
    if (t < 0 || t > dur) return;
    const f = frames(t, fps), fall = 1 - steps(t / dur, 4);
    for (let i = 0; i < fx.n; i++) fx.a[i] += amt * k * fall * hash(f * fps, i + seed);
  },
  // the lamp inside flares, in a colour, and comes down in cuts
  flare(fx, t, k, { amt = 0.8, colour = PALETTE.amber, hold = 0.08, back = 0.36, cuts = 3 }) {
    if (t < 0) return;
    const v = pulse(t, hold, back, { hit: 0.03 });
    const s = t < 0.03 + hold ? v : steps(v, cuts);
    fx.lamp += amt * k * s;
    if (s * k > fx.tintK) { fx.tintK = Math.min(1, s * k * 1.4); fx.tint = colour; }
  },
  // the lamp stutters on and off on held frames
  flicker(fx, t, k, { amt = 0.6, colour = PALETTE.amber, dur = 0.5, seed = 2 }) {
    if (t < 0 || t > dur) return;
    const on = hash(frames(t, 12) * 12, seed) > 0.45 ? 1 : 0;
    fx.lamp += amt * k * on;
    if (on && k > fx.tintK) { fx.tintK = k; fx.tint = colour; }
  },
  // the whole box lurches as if something heavy shifted inside it, then is set back down
  lurch(fx, t, k, { x = 0, y = 0, z = 0, rz = 0, hold = 0.14, back = 0.4 }) {
    const v = k * pulse(t, hold, back);
    fx.lurch.x += x * v; fx.lurch.y += y * v; fx.lurch.z += z * v; fx.lurch.rz += rz * v;
  },
  // particles: handled once, when the move's beat is crossed (see emits)
  emit() {},
};

/* ---- The 24 signatures. ---- */
const A = PALETTE.amber, R = PALETTE.red, G = PALETTE.green, B = PALETTE.blue, P = PALETTE.purple, BONE = PALETTE.bone;
const COLD = '#CFE0F4';

export const SIGNATURES = {
  // the knot: something inside takes hold of the boards and pulls them in, and does not let go at once
  1: [[0, 'give', { amt: 0.16, hold: 0.5, back: 0.2 }], [0, 'push', { depth: 0.025, hold: 0.5 }], [0, 'lurch', { z: -0.02, hold: 0.3 }],
    [0, 'emit', { kind: 'dust', seam: 'right', count: 14 }], [1, 'jerk', { board: 'last', amt: 0.18, hold: 0.25 }], [1, 'flare', { amt: 0.7, colour: A }]],
  // the bubbling mass: the box sags twice, as if something heavy settled into it; green seeps from the sill
  2: [[0, 'lurch', { y: -0.03, rz: 0.004, hold: 0.1, back: 0.3 }], [0, 'give', { amt: 0.08, boards: 'even', hold: 0.2 }],
    [0, 'emit', { kind: 'drip', seam: 'sill', count: 10, colour: PALETTE.greenDark }],
    [1, 'lurch', { y: -0.022, rz: -0.003, hold: 0.1, back: 0.3 }], [1, 'flare', { amt: 0.5, colour: G }], [2, 'emit', { kind: 'drip', seam: 'joints', count: 8, colour: PALETTE.greenDark }]],
  // the bouquet: a stalk pushes one board out of order, then another, with the lamp flaring red
  3: [[0, 'jerk', { board: 1, amt: 0.3, hold: 0.18 }], [0, 'flare', { amt: 0.9, colour: R }], [0, 'emit', { kind: 'paint', seam: 'joints', count: 10 }],
    [1, 'jerk', { board: 'last', amt: 0.24, hold: 0.12 }], [2, 'shiver', { amp: 0.004, dur: 0.24 }]],
  // the fold: the boards fold the wrong way round, right to left, then snap back
  4: [[0, 'wave', { from: 'right', amt: 0.2, gap: 0.05, hold: 0.18, back: 0.12 }], [0, 'flare', { amt: 0.5, colour: B, cuts: 4 }],
    [2, 'wave', { from: 'left', amt: 0.1, gap: 0.04, hold: 0.04, back: 0.12 }], [2, 'emit', { kind: 'dust', seam: 'joints', count: 10 }]],
  // the maw-flower: a gulp, the boards sucked in hard and dust drawn into the seams
  5: [[0, 'give', { amt: 0.2, hold: 0.32, back: 0.14 }], [0, 'push', { depth: 0.035, hold: 0.3, back: 0.2 }],
    [0, 'emit', { kind: 'suck', seam: 'all', count: 22 }], [0, 'flare', { amt: 0.6, colour: A, hold: 0.25 }], [2, 'lurch', { z: 0.012, hold: 0.04, back: 0.2 }]],
  // knock from inside, answered from the other end two beats later
  6: [[0, 'knock', { board: 'last', amt: 0.01 }], [0, 'emit', { kind: 'dust', seam: 'right', count: 10 }], [0, 'give', { amt: 0.05, hold: 0.1 }],
    [2, 'knock', { board: 0, amt: 0.012 }], [2, 'emit', { kind: 'dust', seam: 'top', count: 8 }], [2, 'flare', { amt: 0.4, colour: A }]],
  // the latch springs: the free board jumps on its pins and rust showers from the top seam
  7: [[0, 'lift', { board: 'last', amt: 0.03, hold: 0.16 }], [0, 'jerk', { board: 'last', amt: 0.16, hold: 0.16 }],
    [0, 'emit', { kind: 'rust', seam: 'top', count: 18 }], [1, 'shiver', { amp: 0.005, dur: 0.2 }], [1, 'flare', { amt: 0.5, colour: A }]],
  // the long one: something long slides along behind the boards, left to right, and the box shifts with it
  8: [[0, 'wave', { from: 'left', amt: 0.16, gap: 0.045, hold: 0.04, back: 0.16 }], [0, 'lurch', { x: 0.03, hold: 0.2, back: 0.45 }],
    [0, 'emit', { kind: 'dust', seam: 'sill', count: 14 }], [2, 'wave', { from: 'left', amt: 0.08, gap: 0.04, hold: 0.02, back: 0.12 }], [2, 'flare', { amt: 0.4, colour: A }]],
  // the bell: two cold pulses of light, the boards drawn in on each, nothing else moves
  9: [[0, 'flare', { amt: 1.0, colour: COLD, hold: 0.04, back: 0.18 }], [0, 'give', { amt: 0.09, hold: 0.06, back: 0.16 }],
    [2, 'flare', { amt: 1.0, colour: COLD, hold: 0.04, back: 0.18 }], [2, 'give', { amt: 0.12, hold: 0.06, back: 0.16 }]],
  // the tide: a surge leans the box, and water weeps from every seam and runs down the face
  10: [[0, 'push', { depth: 0.03, hold: 0.25 }], [0, 'lurch', { rz: -0.008, y: -0.01, hold: 0.25, back: 0.5 }], [0, 'give', { amt: 0.1, hold: 0.25 }],
    [0, 'emit', { kind: 'drip', seam: 'joints', count: 12 }], [1, 'emit', { kind: 'drip', seam: 'sill', count: 12 }], [2, 'flare', { amt: 0.4, colour: B }]],
  // the shell: the boards go round twice, faster the second time, the paint shivering
  11: [[0, 'wave', { from: 'left', amt: 0.15, gap: 0.06, hold: 0.03, back: 0.1 }], [0, 'flare', { amt: 0.6, colour: R }],
    [1.5, 'wave', { from: 'left', amt: 0.12, gap: 0.03, hold: 0.02, back: 0.1 }], [1.5, 'shiver', { amp: 0.005, dur: 0.3 }]],
  // the bloom: pale spores puff from the seams one seam after another, the lamp gone green
  12: [[0, 'give', { amt: 0.07, hold: 0.2 }], [0, 'emit', { kind: 'spore', seam: 'joints', count: 14 }], [0, 'flare', { amt: 0.5, colour: G }],
    [1, 'emit', { kind: 'spore', seam: 'top', count: 12 }], [2, 'emit', { kind: 'spore', seam: 'right', count: 12 }]],
  // the numeral's paint shivers hard and stops dead; then one board drops a crack
  13: [[0, 'shiver', { amp: 0.012, dur: 0.36 }], [0, 'give', { amt: 0.05, hold: 0.3 }], [0, 'emit', { kind: 'paint', seam: 'joints', count: 8 }],
    [2, 'lift', { board: 'mid', amt: -0.02, hold: 0.3 }], [2, 'flare', { amt: 0.4, colour: A }]],
  // the neck: the box is lifted from inside, at the top, and held up; dust from the top seam
  14: [[0, 'lurch', { y: 0.03, rz: 0.004, hold: 0.36, back: 0.18 }], [0, 'give', { amt: 0.1, hold: 0.36 }], [0, 'emit', { kind: 'dust', seam: 'top', count: 16 }],
    [2, 'emit', { kind: 'rust', seam: 'top', count: 10 }], [2, 'flare', { amt: 0.5, colour: G }]],
  // the nest: threads tug at every board on held frames; the lamp flickers like the eggs
  15: [[0, 'tremble', { amt: 0.08, dur: 0.6 }], [0, 'flicker', { amt: 0.6, colour: A, dur: 0.7 }], [0, 'emit', { kind: 'fibre', seam: 'joints', count: 10 }],
    [1, 'give', { amt: 0.06, hold: 0.2 }]],
  // the coral: boards jerk in branching order, the middle first and outwards
  16: [[0, 'wave', { from: 'mid', amt: 0.2, gap: 0.08, hold: 0.1, back: 0.14 }], [0, 'flare', { amt: 0.6, colour: R }], [1, 'emit', { kind: 'rust', seam: 'joints', count: 12 }],
    [2, 'jerk', { board: 'last', amt: 0.12 }]],
  // the hole: everything is drawn in, dust streams into the seams and the lamp shows only a hot rim
  17: [[0, 'give', { amt: 0.18, hold: 0.4, back: 0.12 }], [0, 'push', { depth: 0.03, hold: 0.4 }], [0, 'lurch', { z: -0.015, hold: 0.4, back: 0.2 }],
    [0, 'emit', { kind: 'suck', seam: 'all', count: 26 }], [1, 'flicker', { amt: 0.5, colour: A, dur: 0.4 }]],
  // the antlers: two boards snap in short steps, one after the other, with a clack of bone dust
  18: [[0, 'jerk', { board: 0, amt: 0.22, hold: 0.08 }], [0, 'lift', { board: 0, amt: 0.012, hold: 0.06 }], [0, 'emit', { kind: 'dust', seam: 'joints', count: 10, colour: BONE }],
    [1, 'jerk', { board: 'last', amt: 0.22, hold: 0.08 }], [1, 'lift', { board: 'last', amt: 0.012, hold: 0.06 }], [1, 'flare', { amt: 0.5, colour: COLD }]],
  // something heavy shifts: the box tips and drops, rust showers from every seam
  19: [[0, 'lurch', { rz: 0.012, y: -0.025, hold: 0.3, back: 0.4 }], [0, 'give', { amt: 0.08, hold: 0.3 }], [0, 'emit', { kind: 'rust', seam: 'all', count: 24 }],
    [2, 'flare', { amt: 0.4, colour: A }]],
  // the egg: knock, knock, and a third that slams the boards in, with an amber flash
  20: [[0, 'knock', { board: 'mid', amt: 0.01 }], [1, 'knock', { board: 'mid', amt: 0.01 }],
    [2, 'give', { amt: 0.18, hold: 0.2 }], [2, 'flare', { amt: 1.0, colour: A, hold: 0.03 }], [2, 'emit', { kind: 'paint', seam: 'joints', count: 14 }], [0, 'emit', { kind: 'dust', seam: 'joints', count: 6 }]],
  // the choir: from the middle outwards in rings, the lamp stepping up red, then amber
  21: [[0, 'wave', { from: 'mid', amt: 0.14, gap: 0.1, hold: 0.12, back: 0.18 }], [0, 'flare', { amt: 0.4, colour: R, cuts: 3 }],
    [1, 'flare', { amt: 0.6, colour: R }], [2, 'flare', { amt: 0.9, colour: A }]],
  // the fold beast: the boards fold in the wrong order, odd ones first, crisp as paper; pale chips fall
  22: [[0, 'wave', { from: 'scatter', amt: 0.18, gap: 0.1, hold: 0.12, back: 0.1 }], [0, 'emit', { kind: 'paint', seam: 'joints', count: 10, colour: BONE }],
    [2, 'shiver', { amp: 0.006, dur: 0.2 }], [2, 'flare', { amt: 0.4, colour: A }]],
  // the lamp comes up the wrong colour, cold, then steps down to warm; the boards shudder once
  23: [[0, 'flare', { amt: 1.0, colour: COLD, hold: 0.3, back: 0.2, cuts: 4 }], [0, 'give', { amt: 0.06, hold: 0.06 }],
    [2, 'tremble', { amt: 0.06, dur: 0.25 }], [2, 'flare', { amt: 0.5, colour: A }]],
  // Christmas Eve: everything at once; the box drops, the boards slam, the latch springs, rust from every seam
  24: [[0, 'lurch', { y: -0.03, z: -0.02, rz: 0.006, hold: 0.2, back: 0.4 }], [0, 'give', { amt: 0.18, hold: 0.3 }], [0, 'push', { depth: 0.03, hold: 0.3 }],
    [0, 'emit', { kind: 'rust', seam: 'all', count: 30 }], [1, 'lift', { board: 'last', amt: 0.03 }], [1, 'flare', { amt: 1.0, colour: R }],
    [2, 'flare', { amt: 0.9, colour: A }], [2, 'wave', { from: 'right', amt: 0.1, gap: 0.04 }]],
};

/** A locked door (a day still to come): two hard knocks against the catch, the second snatched back
 *  quicker, and a little dust from the seam. The same for every door. */
export const LOCKED = [
  [0, 'give', { amt: 0.09, hold: 0.03, back: 0.06 }], [0, 'lurch', { z: -0.006, hold: 0.02, back: 0.12 }], [0, 'emit', { kind: 'dust', seam: 'right', count: 6 }],
  [0.6, 'give', { amt: 0.06, hold: 0.02, back: 0.05 }], [0.6, 'shiver', { amp: 0.003, dur: 0.12 }],
];

/** The length of a signature in seconds, its last move included. */
export function lengthOf(events) {
  let end = 0;
  for (const [beat] of events) end = Math.max(end, beat * BEAT + 0.8);
  return end;
}

/** A zeroed effects record for a door of n boards. */
export function makeFx(n) {
  return { n, a: new Float32Array(n), bz: new Float32Array(n), y: new Float32Array(n), sx: new Float32Array(n), sy: new Float32Array(n),
    z: 0, lamp: 0, tint: null, tintK: 0, lurch: { x: 0, y: 0, z: 0, rz: 0 } };
}
export function clearFx(fx) {
  fx.a.fill(0); fx.bz.fill(0); fx.y.fill(0); fx.sx.fill(0); fx.sy.fill(0);
  fx.z = 0; fx.lamp = 0; fx.tint = null; fx.tintK = 0; fx.lurch.x = fx.lurch.y = fx.lurch.z = fx.lurch.rz = 0;
}

/**
 * Add a playing signature's effects at time t (seconds since the press) into fx. `waitUntil` is when the
 * door stops waiting for its horror (Infinity while it still is): before then the opening moves echo
 * every 3 beats. `k` scales the whole thing (a replay plays it at 0.6).
 */
export function play(events, t, fx, { k = 1, waitUntil = 0 } = {}) {
  for (const [beat, kind, prm] of events) MOVES[kind](fx, t - beat * BEAT, k * (PUNCH[kind] ?? 1), prm);
  if (waitUntil > ECHO_FROM) {
    // the echoes already begun keep going; none starts once the door is on its way
    for (let c = 0; ; c++) {
      const at = ECHO_FROM + c * ECHO_EVERY;
      if (at > t || at >= waitUntil) break;
      if (t - at > lengthOf(events)) continue;
      for (const [beat, kind, prm] of events) if (beat === 0) MOVES[kind](fx, t - at, k * ECHO_K * (PUNCH[kind] ?? 1), prm);
    }
  }
}

/** The particle bursts whose moment falls in (t0, t1]: calls out(kind, seam, count, colour) for each. */
export function emits(events, t0, t1, out, { k = 1, waitUntil = 0 } = {}) {
  const fire = (at, prm, kk) => { if (at > t0 && at <= t1) out(prm.kind, prm.seam, Math.max(1, Math.round(prm.count * kk)), prm.colour || null); };
  for (const [beat, kind, prm] of events) if (kind === 'emit') fire(beat * BEAT, prm, k);
  if (waitUntil > ECHO_FROM) {
    for (let c = 0; ; c++) {
      const at = ECHO_FROM + c * ECHO_EVERY;
      if (at > t1 || at >= waitUntil) break;
      for (const [beat, kind, prm] of events) if (kind === 'emit' && beat === 0) fire(at, prm, k * ECHO_K);
    }
  }
}

/** For sound (audio/sound.js): every move whose moment falls in (t0, t1], echoes included, as
 *  out(kind, prm, k, delays). k leaves out PUNCH; delays is a wave's order per board, in gaps. */
export function onsets(events, t0, t1, n, out, { k = 1, waitUntil = 0 } = {}) {
  const fire = (at, kind, prm, kk) => {
    if (at > t0 && at <= t1) out(kind, prm, kk, kind === 'wave' ? Array.from({ length: n }, (_, i) => order(prm.from || 'right', i, n, prm.seed ?? 1)) : null);
  };
  for (const [beat, kind, prm] of events) fire(beat * BEAT, kind, prm, k);
  if (waitUntil > ECHO_FROM) {
    for (let c = 0; ; c++) {
      const at = ECHO_FROM + c * ECHO_EVERY;
      if (at > t1 || at >= waitUntil) break;
      for (const [beat, kind, prm] of events) if (beat === 0) fire(at, kind, prm, k * ECHO_K);
    }
  }
}

/* ---- Particles: rust flakes, dust, paint chips, water, spores, fibres. ---- */
const RUST = ['#6E321C', '#8E4424', '#A2582E', '#4E2618'];
const DUST = ['#CFC6B4', '#B8B0A0', '#E2DACA'];
const SEA = ['#22404A', '#2C5560', '#1A3038'];
const SPORE = ['#D8E6C8', '#BFD6B0', '#EFE8DA'];
const KINDS = {
  rust:  { size: [0.02, 0.04], flat: 0.15, out: [0.05, 0.25], up: [-0.05, 0.2], side: 0.15, g: -3.2, drag: 0.6, life: [1.0, 1.5], spin: 14, colours: RUST },
  paint: { size: [0.02, 0.035], flat: 0.12, out: [0.08, 0.3], up: [0, 0.25], side: 0.18, g: -3.0, drag: 0.6, life: [0.9, 1.4], spin: 16, colours: null },
  dust:  { size: [0.012, 0.024], grow: 1.8, flat: 1, out: [0.15, 0.5], up: [0, 0.18], side: 0.25, g: 0.06, drag: 3.5, life: [0.6, 1.0], spin: 3, colours: DUST },
  spore: { size: [0.01, 0.02], grow: 1.3, flat: 1, out: [0.1, 0.3], up: [0.1, 0.35], side: 0.2, g: 0.15, drag: 1.4, life: [1.1, 1.6], spin: 2, colours: SPORE },
  fibre: { size: [0.04, 0.07], thin: 0.06, out: [0.05, 0.2], up: [-0.05, 0.1], side: 0.15, g: -0.3, drag: 1.5, life: [0.9, 1.3], spin: 4, colours: SPORE },
  drip:  { size: [0.018, 0.03], drip: true, life: [0.9, 1.4], colours: SEA },
  suck:  { size: [0.012, 0.022], suck: true, life: [0.28, 0.42], colours: DUST },
};
const MAX = 320;

/** One instanced mesh for every door's particles, in the calendar's frame. Built and drawn from boot
 *  (every instance at zero scale) so its pipeline exists before the first click. */
export function makeDust(calendar, doors) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.name = 'click-dust';
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), c = new THREE.Color();
  for (let i = 0; i < MAX; i++) { mesh.setMatrixAt(i, zero); mesh.setColorAt(i, c.set(DUST[0])); }
  calendar.add(mesh);

  const P = Array.from({ length: MAX }, () => ({ life: 0, age: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, kind: null, rot: new THREE.Euler(), spin: new THREE.Vector3(), fall: 0, floorY: 0 }));
  let next = 0, live = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  let seed = 1;
  const rnd = () => hash(seed++, 17);
  const range = ([a, b]) => a + (b - a) * rnd();

  /** Where on a door's seams a particle starts, in calendar space. */
  function seamPoint(d, seam, out) {
    const o = d.hole, n = d.door.n, p = o.w / n;
    let s = seam;
    if (s === 'all') s = ['right', 'top', 'sill', 'joints'][Math.floor(rnd() * 4)];
    if (s === 'right') out.set(o.x + o.w / 2, o.y + (rnd() - 0.5) * o.h * 0.9, 0.006);
    else if (s === 'top') out.set(o.x + (rnd() - 0.5) * o.w * 0.9, o.y + o.h / 2, 0.006);
    else if (s === 'sill') out.set(o.x + (rnd() - 0.5) * o.w * 0.9, o.y - o.h / 2, 0.006);
    else out.set(o.x - o.w / 2 + (1 + Math.floor(rnd() * (n - 1))) * p, o.y + (rnd() - 0.5) * o.h * 0.9, 0.006);
    return out;
  }

  function emit(day, kind, seam, count, colour) {
    const d = doors.get(day), K = KINDS[kind];
    if (!d || !K) return;
    for (let j = 0; j < count; j++) {
      const idx = next, a = P[idx]; next = (next + 1) % MAX;
      seamPoint(d, seam, a.p);
      a.kind = K; a.age = 0; a.life = range(K.life); a.s = range(K.size);
      a.floorY = d.hole.y - d.hole.h / 2 - 0.03;
      a.rot.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3);
      a.spin.set((rnd() - 0.5) * (K.spin || 0), (rnd() - 0.5) * (K.spin || 0), (rnd() - 0.5) * (K.spin || 0));
      if (K.suck) {
        // starts out in front of the seam and is drawn into it
        a.v.set(-(rnd() - 0.5) * 0.3, -(rnd() - 0.5) * 0.2, -range([0.25, 0.55]));
        a.p.addScaledVector(a.v, -a.life);
      } else if (K.drip) {
        a.v.set(0, -range([0.08, 0.16]), 0); a.fall = 0;
      } else {
        a.v.set((rnd() - 0.5) * 2 * K.side, range(K.up), range(K.out));
      }
      const cols = colour ? [colour] : K.colours || [d.hex];
      mesh.setColorAt(idx, c.set(cols[Math.floor(rnd() * cols.length)]));
    }
    mesh.instanceColor.needsUpdate = true;
    live = MAX;
  }

  function update(dt) {
    if (!live) return;
    let any = 0;
    for (let i = 0; i < MAX; i++) {
      const a = P[i];
      if (a.age >= a.life) { if (a.kind) { mesh.setMatrixAt(i, zero); a.kind = null; any++; } continue; }
      a.age += dt; any++;
      const K = a.kind, f = a.age / a.life;
      if (K.drip) {
        // runs down the face, then drops off the sill
        if (a.p.y > a.floorY && a.fall === 0) { a.p.y += a.v.y * dt; a.v.y -= dt * 0.25; }
        else { a.fall += dt; a.v.y -= 3.2 * dt; a.p.y += a.v.y * dt; a.p.z += 0.12 * dt; }
      } else if (K.suck) {
        a.p.addScaledVector(a.v, dt);
      } else {
        a.v.y += K.g * dt;
        a.v.multiplyScalar(Math.exp(-K.drag * dt));
        a.p.addScaledVector(a.v, dt);
        a.rot.x += a.spin.x * dt; a.rot.y += a.spin.y * dt; a.rot.z += a.spin.z * dt;
      }
      // sizes: flakes keep theirs and vanish at the end in two cuts; dust grows and thins
      const end = f < 0.75 ? 1 : 1 - steps((f - 0.75) / 0.25, 2);
      let s = a.s * end;
      if (K.grow) s *= 1 + (K.grow - 1) * f;
      if (K.suck) s = a.s * (1 - steps(f, 3) * 0.6);
      if (K.drip) sc.set(s * 0.35, s, s * 0.35);
      else if (K.thin) sc.set(s * K.thin, s, s * K.thin);
      else sc.set(s, s, s * (K.flat ?? 1));
      q.setFromEuler(a.rot);
      m4.compose(a.p, q, sc);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (!any) live = 0;
  }

  return { mesh, emit, update, live: () => live };
}
