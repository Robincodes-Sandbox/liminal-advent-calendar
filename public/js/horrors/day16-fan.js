/* Day 16: the coral, round 13: a staghorn sea fan. Spec and sources: docs/entities/day16.md.
 *
 * A red stump on the dry pool floor. Its trunk grows out through the mouth of the door in surges and forks, in
 * front of the calendar's face, into a flat fan of thick branches, secondaries and twigs that spreads over the
 * neighbouring doors: growth is the route out, and a part exists only where it has grown. Every branch carries
 * rows of corallite cups and shut polyps. Three tips come down on the face and hold it; the fan clenches on them,
 * flares off the face at the viewer and blooms, every crown of eight tentacles opening in a wave from the hub
 * to the tips; then they all turn to face you, and the one with an eye, back in the room, turns last. It goes
 * home the way it came: crowns shut, twigs, secondaries and arms draw in tips first, the trunk backs into the room.
 *
 * Built on the entity system (D163; round 12's small tree is day16-coral.js, the alt):
 *  - one beat script for every move and cue (entities/beats.js);
 *  - the trunk, three arms, twelve secondaries, three stubs and the twigs are strands (entities/strands.js), each
 *    branch's shape integrated once a frame from its curvature in the fan and out of it, every row at its own late
 *    time so the thin tips lead and the thick forks follow;
 *  - growth per branch is a seeded run of three surges with a creep between, parents before children;
 *  - arms and secondaries each run round 12's written sequence of jobs (reach, curl, flap, hold, uncurl, sweep,
 *    withdraw, fetch) on their own clocks, neighbours dealt apart;
 *  - corallite cups and polyp crowns are two instanced meshes (D165); each crown turns on its own critically
 *    damped spring (entities/spring.js); one eye (eye.js, D161);
 *  - the fan is sized to own about 2.9 by 2.3 doors of the face, aimed at the middle of the calendar and scaled
 *    to stay in view (D164, entities/stage.js fitView);
 *  - nothing stops dead (D122.16).
 * Kept off the calendar's solids by kit.keepOutChain wherever a row is behind or level with the face.
 * No light at run time.
 * Static form: the stump (the trunk's first part and three stubs), crowns shut, the watcher's eye open on you.
 * Woken: the eye follows the pointer and opens wider, the stubs lean to it and their crowns part.
 * Replay: from 0.25 s, out of the clicked form. */
import { uv, mix, color, smoothstep } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeStrands } from '../entities/strands.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings } from '../entities/spring.js';
import { makeStage } from '../entities/stage.js';
import { makeEye } from './eye.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const A_ROWS = 28, B_ROWS = 16, C_ROWS = 9, RUN_ROWS = 24;
const G_STATIC = 0.44;                // how much of the trunk the static stump shows
const R_TRUNK = 0.088;
const SLAG = 0.13;                    // how late the thickest point is behind the thinnest (seconds)
const T_RUN = 0.011;
const T_FLARE = 2.85;                 // the big move
const PRESENT = 5.4;
const EYE_R = 0.034, W_SIZE = 2.3;
const P_RAD = 0.04;                   // an open crown's radius on an arm at full size
const SIZE = 1.5;                     // the fan's scale on the branches' written lengths (D164)
const EXT0 = 0.86;                    // the fan's length before the flare, of its full length

export default {
  name: 'The coral',
  presentFor: PRESENT,
  replayFrom: 0.25,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const ss = (a, b, x) => sm((x - a) / (b - a));
    const r = kit.rng(1616);
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const D122 = chosen('D122.16'), D161 = chosen('D161'), D164 = chosen('D164'), D165 = chosen('D165');
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

    // D122.16 alt: the clock stops dead after the flare for 0.45 s, growth and the settle go in held steps
    const frozen = D122 ? null : M.freeze([[T_FLARE + 0.2, 0.45, 0]]);
    const stepped = (x, n) => (D122 ? x : 0.8 * M.steps(clamp01(x), n) + 0.2 * clamp01(x));

    // The stack sinks when pressed and can swallow a branch behind it; every point near it is shoved right,
    // continuously, before keepOut, so two neighbouring rows never leave it by different faces (round 12).
    const CLEAR_M = 0.08;
    const clearStack = (v, rr) => {
      const f = kit.fold;
      if (!f || f.x1 - f.x0 < 1e-4) return v;
      const xr = f.x1 + rr;
      if (v.x >= xr) return v;
      const e = Math.max(f.z0 - rr - v.z, v.z - (f.z1 + rr));
      if (e >= CLEAR_M) return v;
      v.x += (xr - v.x) * (1 - Math.max(0, e) / CLEAR_M);
      return v;
    };
    // keepOut clamps a point behind the face into the opening in one step; drawn toward the opening over the
    // last stretch in front of the face, nothing jumps (round 12). Only for parts rooted in the room.
    const funnel = (v, rr) => {
      const k = ss(0.1, -0.02, v.z);
      if (k <= 0) return v;
      const fx = Math.max(0, w2 - rr), fy = Math.max(0, h2 - rr);
      v.x += (Math.max(-fx, Math.min(fx, v.x)) - v.x) * k;
      v.y += (Math.max(-fy, Math.min(fy, v.y)) - v.y) * k;
      return v;
    };

    // ---- the script: one list for every move and cue
    const BASE = V(0.13, -h2 + 0.004, -0.8);
    const PIPE_PIN = V(w2 - 0.05, -0.12, -cavity.d + 0.05 + 0.03 + T_RUN + 0.004);
    const JARS_AT = V(-0.3, -0.15, -cavity.d + 0.09);
    const script = makeBeats({
      init: { trunk: 0, hold0: 0, hold1: 0, hold2: 0, cl: 0, ln: 0, ext: EXT0, run0: 0, run1: 0, open: 0, turn: 0, room: 0,
        roomAt: [-0.3, -0.15, -1.1], tug: 0, lid: 0.72 },
      beats: [
        { at: 0.04, dur: 0.2, how: 'smooth', set: { room: 1 } },
        // the trunk comes out of the door in three surges
        { at: 0.15, dur: 0.27, how: 'lunge', set: { trunk: 0.36 }, cue: ['creak', { at: 'mid', strength: 0.3, bulk: 0.8 }] },
        { at: 0.42, dur: 0.28, how: 'lunge', set: { trunk: 0.74 }, cue: ['creak', { at: 'mid', strength: 0.22, bulk: 0.7, minor: true }] },
        { at: 0.7, dur: 0.3, how: 'lunge', set: { trunk: 1 }, cue: ['tick', { at: 'hub', strength: 0.35, bulk: 0.3 }] },
        { at: 0.5, dur: 0.22, how: 'lunge', set: { run1: 1 }, cue: ['tick', { at: 'foot', strength: 0.3, bulk: 0.15 }] },
        { at: 0.6, dur: 0.3, how: 'smooth', set: { roomAt: [0.1, -0.45, -0.4] } },
        { at: 0.69, set: {}, cue: ['snap', { at: 'pipe', strength: 0.45, bulk: 0.15 }] },
        { at: 0.85, dur: 0.22, how: 'lunge', set: { run0: 1 }, cue: ['tick', { at: 'foot', strength: 0.3, bulk: 0.15 }] },
        { at: 1.04, set: {}, cue: ['snap', { at: 'boards', strength: 0.45, bulk: 0.15 }] },
        { at: 1.1, dur: 0.3, how: 'smooth', set: { roomAt: [0.4, -0.12, -1.1] } },
        { at: 1.3, set: {}, cue: ['tick', { at: 'hub', strength: 0.25, bulk: 0.2, minor: true }] },
        { at: 1.62, set: {}, cue: ['tick', { at: 'tip', strength: 0.25, bulk: 0.2, minor: true }] },
        // the three grips come down on the face
        { at: 2.0, dur: 0.13, how: 'strike', set: { hold0: 1 }, cue: ['snap', { at: 'grip0', strength: 0.5, bulk: 0.25 }], cueAt: 0.12 },
        { at: 2.16, dur: 0.13, how: 'strike', set: { hold1: 1 }, cue: ['snap', { at: 'grip1', strength: 0.5, bulk: 0.25 }], cueAt: 0.12 },
        { at: 2.33, dur: 0.13, how: 'strike', set: { hold2: 1 }, cue: ['snap', { at: 'grip2', strength: 0.55, bulk: 0.25 }], cueAt: 0.12 },
        { at: 2.2, dur: 0.3, how: 'smooth', set: { roomAt: [-0.36, -0.22, -0.2] } },
        // the clench (anticipation), then the big move: the flare off the face, on its thud
        { at: 2.5, dur: 0.34, how: 'jhk', set: { cl: 1 }, cue: ['creak', { at: 'hub', strength: 0.45, bulk: 0.7 }] },
        { at: 2.56, dur: 0.07, how: 'strike', set: { tug: 1 }, cue: ['creak', { at: 'boards', strength: 0.3, bulk: 0.2, minor: true }] },
        { at: 2.63, dur: 0.4, how: 'smooth', set: { tug: 0 } },
        { at: T_FLARE, dur: 0.15, how: 'lunge', set: { cl: -0.4, ln: 1, ext: 1.04 }, cue: ['thud', { at: 'hub', strength: 0.85, bulk: 0.8 }], cueAt: 0.1 },
        // the middle grip lets go as the fan comes off the face; the two outer ones keep hold to the end
        { at: T_FLARE - 0.02, dur: 0.1, how: 'lunge', set: { hold2: 0 } },
        { at: 3.0, dur: 0.5, how: 'smooth', set: { cl: 0, ln: 0.8, ext: 1 } },
        { at: 3.0, dur: 0.14, how: 'smooth', set: { open: 1 }, cue: ['wet', { at: 'hub', strength: 0.4, bulk: 0.1 }] },
        { at: 3.07, set: {}, cue: ['thud', { at: 'foot', strength: 0.45, bulk: 0.9 }] },
        { at: 3.3, set: {}, cue: ['wet', { at: 'tip', strength: 0.3, bulk: 0.1, minor: true }] },
        { at: 3.2, dur: 0.3, how: 'smooth', set: { roomAt: [0.4, -0.12, -1.1] } },
        { at: 3.75, dur: 0.07, how: 'strike', set: { turn: 1 }, cue: ['snap', { at: 'hub', strength: 0.6, bulk: 0.2 }] },
        { at: 4.1, dur: 0.14, how: 'smooth', set: { room: 0, lid: 1 }, cue: ['wet', { at: 'eye', strength: 0.35, bulk: 0.05 }] },
        { at: 4.3, dur: 0.07, how: 'strike', set: { tug: 1 }, cue: ['creak', { at: 'boards', strength: 0.3, bulk: 0.2 }] },
        { at: 4.37, dur: 0.45, how: 'smooth', set: { tug: 0 } },
        { at: 4.4, dur: 0.5, how: 'smooth', set: { lid: 0.8 } },
      ],
    });
    const g = (ch, t) => script.get(ch, t);
    const HOLD = ['hold0', 'hold1', 'hold2'];

    // ---- the jobs (round 12's repertoire, day 3's before it)
    //            ext   curl  sweep lift  flap fetch
    const ACTS = {
      reach: [1.07, 0.05, 0, 0.25, 0, 0], withdraw: [0.9, 0.6, 0, -0.1, 0, 0], curl: [0.97, 1.0, 0, 0.1, 0, 0],
      uncurl: [1.03, -0.35, 0, 0.15, 0, 0], flap: [1.0, 0.15, 0, 0.2, 1, 0], sweep: [1.0, 0.3, 1, 0.05, 0, 0],
      fetch: [0.96, 0.05, 0, 0.12, 0, 1], hold: [0.99, 0.12, 0, 0, 0, 0],
    };
    const NEUTRAL = [1, 0, 0, 0, 0, 0];
    const ORDER = ['reach', 'curl', 'flap', 'hold', 'uncurl', 'sweep', 'withdraw', 'fetch'];
    const keyOf = (q, j, o) => {
      const A = ACTS[ORDER[(((3 * j + 5 * q) % 8) + 8) % 8]];
      o[0] = A[0]; o[1] = A[1]; o[2] = A[2] * (((q + j) & 1) ? 0.3 : -0.3); o[3] = A[3]; o[4] = A[4]; o[5] = A[5];
      return o;
    };
    const K0 = [0, 0, 0, 0, 0, 0], K1 = [0, 0, 0, 0, 0, 0], K2 = [0, 0, 0, 0, 0, 0], K3 = [0, 0, 0, 0, 0, 0];
    function actsAt(b, tau, o) {
      const x = (tau - b.tk) / b.D, j = Math.floor(x), f = x - j, q = b.q;
      keyOf(q, j - 1, K0); keyOf(q, j, K1); keyOf(q, j + 1, K2); keyOf(q, j + 2, K3);
      for (let n = 0; n < 6; n++) {
        const a = K0[n], bb = K1[n], c = K2[n], dd = K3[n];
        o[n] = 0.5 * (2 * bb + (c - a) * f + (2 * a - 5 * bb + 4 * c - dd) * f * f + (3 * bb - a - 3 * c + dd) * f * f * f);
      }
      o[4] = Math.max(0, o[4]); o[5] = Math.max(0, o[5]);
      return o;
    }

    // ---- the skeleton: the trunk's curve through the door, then every branch as a record
    const TC = [BASE.clone(), V(0.13, -0.2, -0.8), V(0.13, 0.0, -0.46), V(0.08, 0.05, -0.06), V(0.05, 0.08, 0.3)];
    const cr = (a, b, c, d, f) => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
    function trunkCurve(u, out) {
      const x = clamp01(u) * (TC.length - 1), i = Math.min(TC.length - 2, Math.floor(x)), f = x - i;
      const a = TC[Math.max(0, i - 1)], b = TC[i], c = TC[i + 1], d = TC[Math.min(TC.length - 1, i + 2)];
      return out.set(cr(a.x, b.x, c.x, d.x, f), cr(a.y, b.y, c.y, d.y, f), cr(a.z, b.z, c.z, d.z, f));
    }
    let LT = 0;
    { const a = V(), b = V(); trunkCurve(0, a); for (let i = 1; i <= 40; i++) { trunkCurve(i / 40, b); LT += a.distanceTo(b); a.copy(b); } }

    const BR = [];
    const SLOTS = [0, 3, 6, 1, 4, 7, 2, 5];
    function addB(o) {
      const k = BR.length;
      const b = { par: -1, fu: 1, a: 0, abs: false, p0: 0, len: 0.5, r0: 0.03, r1: 0.012, order: 2, stub: false, grip: -1, inward: 0,
        side: o.a < 0 ? -1 : 1, jc: 0, rest0: 0, restP: 0, t0: 0, dur: 1, dist: 0,
        sz: [0, 0, 0], st: [0, 0, 0], sw: [0, 0, 0], from: 0, x0: 0, x1: 0, y0: 0, y1: 0, rm: 0,
        q: SLOTS[k % 8], D: 0.68 * r.range(0.92, 1.1), tk: -r.range(0, 0.2) - 0.3, amp: r.range(0.85, 1.1), fF: r.range(2.6, 3.6),
        ph: r.range(0, TAU), ph2: r.range(0, TAU), ph3: r.range(0, TAU), wa: r.range(0.16, 0.28), wf: r.range(0.5, 0.9), wob: r.range(-0.35, 0.35),
        A: [1, 0, 0, 0, 0, 0], A2: [1, 0, 0, 0, 0, 0], g: 0, G: 0, Lf: 0, K: 0, live: 1, Sb: 1, gr: 0, ...o, i: k };
      // three surges of unlike sizes, a creep between
      const a = r.range(0.25, 0.5), c = r.range(0.2, 0.4);
      b.sz = [a, 1 - a - c, c];
      b.st = [0, r.range(0.3, 0.38), r.range(0.62, 0.72)];
      b.sw = [r.range(0.2, 0.28), r.range(0.2, 0.26), r.range(0.22, 0.28)];
      b.rest0 = b.abs ? 0 : -0.55 * b.a;
      BR.push(b);
      return k;
    }
    // the trunk is strand 0 of set A and is not a record; arms are records 0..2
    const ARMS = [
      { a: -0.95, len: 1.25, r0: 0.048, r1: 0.017, t0: 0.98 },
      { a: 0.04, len: 1.5, r0: 0.055, r1: 0.018, t0: 0.88 },
      { a: 0.9, len: 1.2, r0: 0.048, r1: 0.017, t0: 1.05 },
    ].map((o, k) => addB({ ...o, order: 1, set: 'A', si: 1 + k, rows: A_ROWS, p0: -0.13, restP: 0.1, jc: 2.6, dur: 1.05, inward: k === 0 ? 1 : k === 2 ? -1 : 0, rest0: 0 }));
    // secondaries: three an arm, alternate sides; on the side arms the first and last are on the outside of the fan
    const SEC = [];
    const SEC_FU = [[0.22, 0.5, 0.7], [0.22, 0.45, 0.66], [0.22, 0.5, 0.7]];
    const SEC_SIDE = [[-1, 1, -1], [1, -1, 1], [1, -1, 1]];
    const SEC_LEN = [[0.72, 0.4, 0.42], [0.66, 0.58, 0.42], [0.7, 0.4, 0.42]];
    ARMS.forEach((pa, k) => SEC_FU[k].forEach((fu, j) => {
      const side = SEC_SIDE[k][j], inner = k !== 1 && j === 1;
      SEC.push(addB({ par: pa, fu, a: side * r.range(0.75, 0.95), len: SEC_LEN[k][j] * r.range(0.92, 1.08), r0: 0.031, r1: 0.013, order: 2, set: 'B', si: SEC.length,
        rows: B_ROWS, p0: inner ? 0.14 : k === 1 ? 0.05 : 0.08, jc: 3.2, dur: 0.62, inward: k === 0 ? 1 : k === 2 ? -1 : -side,
        grip: (k === 0 && j === 0) ? 0 : (k === 2 && j === 0) ? 1 : (k === 1 && j === 1) ? 2 : -1 }));
    }));
    // stubs: three short branches low on the trunk, in the room; their angles are their own (from straight up, and out of the wall)
    const STUBS = [
      { fu: 0.15, a: -0.95, p0: 0.5, len: 0.2 }, { fu: 0.27, a: 0.85, p0: 0.35, len: 0.24 }, { fu: 0.37, a: -0.25, p0: 0.75, len: 0.17 },
    ].map((o, k) => addB({ ...o, abs: true, stub: true, order: 2, set: 'B', si: SEC.length + k, rows: B_ROWS, r0: 0.034, r1: 0.015, jc: 1.6, t0: -9, dur: 1 }));
    // twigs: two on every secondary, two near the end of every arm, one on every stub
    const TWIGS = [];
    const twig = (par, fu, side, len) => TWIGS.push(addB({ par, fu, a: side * r.range(0.7, 0.95), len, r0: 0.018, r1: 0.011, order: 3, set: 'C', si: TWIGS.length, rows: C_ROWS,
      p0: r.range(0.06, 0.18), jc: 3, dur: 0.38 }));
    SEC.forEach((k, n) => { const s0 = n % 2 ? 1 : -1; twig(k, 0.45, s0, r.range(0.17, 0.26)); twig(k, 0.75, -s0, r.range(0.14, 0.2)); });
    ARMS.forEach((k, n) => { const s0 = n % 2 ? 1 : -1; twig(k, 0.8, s0, r.range(0.2, 0.28)); twig(k, 0.91, -s0, r.range(0.15, 0.2)); });
    STUBS.forEach((k, n) => { const s0 = n % 2 ? 1 : -1; twig(k, 0.55, s0, r.range(0.08, 0.11)); BR[BR.length - 1].stub = true; BR[BR.length - 1].t0 = -9; });
    const NB = BR.length;

    // growth: three surges, each starting at speed and braking, a slow creep under them so a tip never stands still
    const eo = (x) => { x = clamp01(x); return 1 - (1 - x) ** 3; };
    function surge(b, x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let v = 0.1 * x;
      for (let k = 0; k < 3; k++) v += 0.9 * b.sz[k] * eo((x - b.st[k]) / b.sw[k]);
      return stepped(Math.min(1, v), 5);
    }
    const growAt = (b, t) => (b.stub ? 1 : surge(b, (t - b.t0) / b.dur));
    // when each child starts: as its parent's tip passes its fork; everything is out by 2.5 s, the grips by 2.0
    for (const b of BR) {
      if (b.stub || b.par < 0) continue;
      const p = BR[b.par];
      let t = p.t0;
      while (t < 2.3 && growAt(p, t) < b.fu + 0.04) t += 0.01;
      b.t0 = t + r.range(0, 0.06);
      const end = b.grip >= 0 ? 1.98 : b.order === 3 ? 2.5 : 2.3;
      if (b.t0 + b.dur > end) { b.t0 = Math.min(b.t0, end - 0.3); b.dur = end - b.t0; }
      b.dist = p.dist + b.fu * p.len;
    }

    // ---- meshes
    // one material each: a strands object writes its own position node into the material it is given
    const coralMat = (dark) => MAT.make('bone', dark ? PALETTE.redDark : PALETTE.red, { print: 'dots', printScale: 26, rim: 0.15,
      paint: (base) => mix(base, color(PALETTE.bone), smoothstep(0.84, 1.0, uv().y).mul(0.8)) });
    const setA = makeStrands(kit, coralMat(), { count: 4, rows: A_ROWS, radial: 10 });
    const setB = makeStrands(kit, coralMat(), { count: SEC.length + STUBS.length, rows: B_ROWS, radial: 8 });
    const setC = makeStrands(kit, coralMat(), { count: TWIGS.length, rows: C_ROWS, radial: 6 });
    const runners = makeStrands(kit, MAT.make('bone', PALETTE.redDark, { rim: 0.1 }), { count: 2, rows: RUN_ROWS, radial: 6 });
    root.add(setA.mesh, setB.mesh, setC.mesh, runners.mesh);
    const SETS = { A: setA, B: setB, C: setC };
    const ptsT = Array.from({ length: A_ROWS }, () => V()), radT = new Float32Array(A_ROWS);
    for (const b of BR) { b.P = Array.from({ length: b.rows }, () => V()); b.R = new Float32Array(b.rows); b.TH = new Float32Array(b.rows); b.PH = new Float32Array(b.rows); b.tipRest = V(); }
    const ptsR = [0, 1].map(() => Array.from({ length: RUN_ROWS }, () => V())), radR = [0, 1].map(() => new Float32Array(RUN_ROWS));

    // geometry by hand: triangles wound to face a given way out, with the `under` mark for the dark parts
    function shape(build) {
      const pos = [], und = [];
      const a = V(), b = V(), c = V(), n = V();
      const tri = (p, q, s, hint, u = 0) => {
        n.subVectors(q, p).cross(a.subVectors(s, p));
        const [q2, s2] = n.dot(hint) < 0 ? [s, q] : [q, s];
        pos.push(p.x, p.y, p.z, q2.x, q2.y, q2.z, s2.x, s2.y, s2.z); und.push(u, u, u);
      };
      const ring = (rad, y, sides, tw = 0) => Array.from({ length: sides }, (_, j) => V(Math.cos((j + tw) / sides * TAU) * rad, y, Math.sin((j + tw) / sides * TAU) * rad));
      // a band between two rings; `out` 1 faces away from the axis, -1 toward it
      const band = (r0, r1, out, u = 0) => {
        const sides = r0.length;
        for (let j = 0; j < sides; j++) {
          const j1 = (j + 1) % sides;
          b.addVectors(r0[j], r0[j1]).setY(0).normalize().multiplyScalar(out); b.y = 0.15;
          tri(r0[j], r0[j1], r1[j], b, u); tri(r1[j], r0[j1], r1[j1], b, u);
        }
      };
      const cap = (r0, y, up, u = 0) => { c.set(0, y, 0); b.set(0, up, 0); for (let j = 0; j < r0.length; j++) tri(c, r0[j], r0[(j + 1) % r0.length], b, u); };
      build({ tri, ring, band, cap, V });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('under', new THREE.Float32BufferAttribute(und, 1));
      // shared vertices (a third of the count, for the frame and for tools/clip.mjs, which tests every vertex)
      const merged = mergeVertices(geo, 1e-5);
      merged.computeVertexNormals();
      return merged;
    }
    // a corallite: a cup with a thick rim, leaning walls and a dark calyx (unit: radius 1 at the foot, 1 tall)
    const cupGeo = shape(({ ring, band, cap }) => {
      const s = 6, a = ring(1.0, -0.15, s), c = ring(0.74, 1.0, s), d = ring(0.52, 0.94, s), e = ring(0.4, 0.5, s);
      band(a, c, 1); band(c, d, 1); band(d, e, -1, 1); cap(e, 0.5, 1, 1);
    });
    // a polyp: column, oral disc, dark mouth, eight tentacles (unit: tentacle tips at radius 1, open)
    const polypGeo = D165 ? shape(({ tri, ring, band, cap, V: v3 }) => {
      const s = 8, a = ring(0.3, 0, s), b = ring(0.4, 0.5, s);
      band(a, b, 1); cap(b, 0.5, 1); cap(ring(0.17, 0.53, 6), 0.5, 1, 1);
      const path = [[0.34, 0.47, 0.1], [0.6, 0.7, 0.085], [0.84, 0.82, 0.06], [1.0, 0.76, 0]];
      const hint = v3(), cen = v3();
      for (let k = 0; k < 8; k++) {
        const an = (k + 0.5) / 8 * TAU, ex = Math.cos(an), ez = Math.sin(an);
        const rings = path.map(([rho, y, rad], i) => {
          const nx = i < path.length - 1 ? path[i + 1][0] - rho : rho - path[i - 1][0], ny = i < path.length - 1 ? path[i + 1][1] - y : y - path[i - 1][1];
          const l = Math.hypot(nx, ny), ux = -ny / l, uy = nx / l;      // normal to the path, in the tentacle's plane
          return [0, 1, 2].map((j) => { const al = j / 3 * TAU + 0.5; const cn = Math.cos(al) * rad, sn = Math.sin(al) * rad;
            return v3(ex * (rho + ux * cn) - ez * sn, y + uy * cn, ez * (rho + ux * cn) + ex * sn); });
        });
        for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < 3; j++) {
          const j1 = (j + 1) % 3, p = rings[i][j], q = rings[i][j1], p1 = rings[i + 1][j], q1 = rings[i + 1][j1];
          cen.set(ex * path[i][0], path[i][1], ez * path[i][0]);
          hint.addVectors(p, q).multiplyScalar(0.5).sub(cen);
          tri(p, q, p1, hint);
          if (i < path.length - 2) tri(p1, q, q1, hint);
        }
      }
    }) : shape(({ ring, band, cap }) => { const a = ring(0.42, 0, 9), b = ring(0.48, 0.85, 9); band(a, b, 1); cap(ring(0.4, 0.8, 9), 0.8, 1, 1); });
    const padGeo = new THREE.SphereGeometry(1, 12, 8);

    // ---- sites: where the cups and the polyps sit. host -1 is the trunk; u is the fraction of the host's full length
    const sites = [];
    const addS = (host, u, o = {}) => sites.push({ host, u, az: r.range(0.45, Math.PI - 0.45), size: 1, polyp: -1, wave: 0, p: V(), d: V(), out: V(), show: 0, ...o });
    const polyps = [];
    const addP = (host, u, size, o = {}) => { addS(host, u, { size, polyp: polyps.length, ...o }); const s = sites[sites.length - 1];
      polyps.push({ site: s, s: size, dly: r.range(0, 0.07), seed: 500 + polyps.length * 3, m: V(), dd: V(), open: 0 }); return s; };
    // the trunk: polyps up the stump and out to the hub, the watcher among them facing the door
    for (const u of [0.12, 0.22, 0.41, 0.52, 0.62, 0.72, 0.82, 0.92]) addP(-1, u, 0.95, { az: u < 0.45 ? r.range(1.0, 2.1) : r.range(0.3, Math.PI - 0.3) });
    const WATCH = polyps.length;
    addP(-1, 0.31, W_SIZE, { az: Math.PI / 2, watcher: true });
    for (let u = 0.06; u < 0.98; u += 0.035) addS(-1, u, { size: 0.9, az: r.range(0.2, Math.PI - 0.2) });
    for (const b of BR) {
      const sz = b.order === 1 ? 1 : b.order === 2 ? 0.82 : 0.66;
      const stepP = (b.order === 1 ? 0.085 : b.order === 2 ? 0.075 : 0.07) / b.len;
      let flip = r() < 0.5 ? 1 : -1;
      for (let u = (b.order === 1 ? 0.1 : 0.22); u < 0.93; u += stepP * r.range(0.85, 1.15)) { flip = -flip; addP(b.i, u, sz * r.range(0.85, 1.1), { az: Math.PI / 2 + flip * r.range(0.35, 1.0) }); }
      addP(b.i, 0.995, sz * 1.15, { az: Math.PI / 2, axial: true });
      if (D165) for (let u = 0.07; u < 0.95; u += (0.036 / b.len) * r.range(0.8, 1.2)) addS(b.i, u, { size: r.range(0.75, 1.1), az: r.range(0.15, Math.PI - 0.15) });
    }
    for (const s of sites) {
      const b = s.host < 0 ? null : BR[s.host];
      s.wave = !b || b.stub ? 0 : Math.min(0.55, 0.2 * (b.dist + s.u * b.len));
      s.room = !b || b.stub;
    }
    const NP = polyps.length, NS = sites.length;
    const crownMat = MAT.make('bone', PALETTE.bone, { under: PALETTE.ink, side: 'double', rim: 0.2 });
    const crowns = kit.instanced(polypGeo, crownMat, NP);
    const cups = D165 ? kit.instanced(cupGeo, MAT.make('bone', PALETTE.redDark, { under: PALETTE.ink, side: 'double', rim: 0.12 }), NS) : null;
    const pads = kit.instanced(padGeo, MAT.make('bone', PALETTE.redDark, { rim: 0.15 }), 3);
    root.add(crowns, pads); if (cups) root.add(cups);
    const turnSp = makeSprings(NP, { omega: polyps.map((po) => 60 / (0.6 + po.s)) });
    const eye = D161 ? makeEye(kit, { radius: EYE_R, pupil: 'slit', seed: 16, membrane: false, palette: { skin: PALETTE.bone } }) : null;
    if (eye) root.add(eye.group);
    const eyeSp = makeSprings(4, { omega: [16, 16, 16, 9] });
    const GRIPS = [0, 1, 2].map((k) => BR.find((b) => b.grip === k));
    const anchors = [V(), V(), V()];

    // ---- sound: the script's cues, at most 7 a second (5 for the minor ones)
    const heard = [];
    let now = 0;
    const cueAt = { foot: V(), mid: V(), hub: V(), tip: V(), pipe: PIPE_PIN, boards: V(), eye: V(), grip0: anchors[0], grip1: anchors[1], grip2: anchors[2] };
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      kit.cue(name, { p: cueAt[o.at] || BASE, strength: o.strength, bulk: o.bulk });
    }

    // ---- state
    const follow = kit.follow({ hold: 0.45, cut: 0.75, rate: 1.1 });
    let woke = null, lastWoke = null, prevT = -1, prevSettle = -1;
    const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = V(), v = V(), w = V(), T = V(), N = V(), B = V(), dv = V();
    const P0 = V(), P1 = V(), P2 = V(), A3 = V(), cam = V(), aimP = V(), eyeT = V(), roomAt = [0, 0, 0], fanC = V(), tgt = V();
    let probe = {};
    let AX = 0, S = 1, wakeLean = 0, wakeYaw = 0, REST = false, restKey = '';
    let gT = G_STATIC, Kt = 1, liveT = 0;
    const KAP = [0, 0];

    // curvature of branch b at sN (0 its fork, 1 its full tip), at its own time tau: in the fan, out of it
    function curvature(b, sN, tau, A) {
      const L = Math.max(0.05, b.Lf), live = REST ? 0 : b.live;
      const wr = ss(0.02, 0.12, sN) * (1 - ss(0.38, 0.52, sN)) * 2.5;
      let kf = (b.rest0 * wr + b.wob * Math.cos(Math.PI * sN + b.ph)) / L;
      let kp = (b.restP * 1.0) / L;
      if (live <= 0) { KAP[0] = kf; KAP[1] = kp; return; }
      const front = 1 - 0.75 * Math.min(1, Math.abs(A[1]));
      kf += A[1] * (b.jc / L) * ss(front, 1, sN) * b.side;
      kf += A[4] * (2.2 / L) * ss(0.35, 1, sN) * Math.sin(TAU * (b.fF * tau - 0.8 * sN) + b.ph);
      kf -= A[5] * (0.8 / (0.115 * L)) * Math.exp(-(((sN - 0.42) / 0.065) ** 2)) * b.side;
      kf += live * b.wa * (1.0 / L) * (0.3 + sN) * Math.sin(TAU * (1.2 * sN - b.wf * tau) + b.ph3);
      kp += live * b.wa * (0.7 / L) * (0.3 + sN) * Math.sin(TAU * (1.0 * sN - 0.8 * b.wf * tau) + b.ph2);
      if (!b.stub) {
        // the clench curls every branch in toward the middle of the fan and down on the face; the flare throws it open
        const cl = g('cl', tau) * live, ln = g('ln', tau) * live;
        kf += cl * b.inward * (1.3 / L) * ss(0.2, 1, sN);
        kp += (-Math.max(0, cl) * 0.9 + ln * 0.45 - Math.min(0, cl) * 0.5) / L * ss(0.15, 1, sN);
        // a growing tip searches from side to side
        if (b.gr > 0.01 && b.g > 0.02) kf += b.gr * (2.6 / L) * ss(Math.max(0, b.g - 0.35), b.g, sN) * Math.sin(TAU * (1.9 * tau + 0.6 * sN) + b.ph2);
      }
      KAP[0] = kf; KAP[1] = kp;
    }

    // the angles of branch b where a child forks at fraction fu of its full length; point into `out`
    let fTH = 0, fPH = 0;
    function forkOn(b, fu, out) {
      const f = Math.min(1, (fu * b.Lf) / Math.max(b.G, 1e-5)) * (b.rows - 1), i0 = Math.min(b.rows - 2, Math.floor(f)), fr = f - i0;
      out.lerpVectors(b.P[i0], b.P[i0 + 1], fr);
      fTH = lerp(b.TH[i0], b.TH[i0 + 1], fr); fPH = lerp(b.PH[i0], b.PH[i0 + 1], fr);
    }
    const trunkAt = (u, out) => { const f = Math.min(1, u / Math.max(gT, 1e-5)) * (A_ROWS - 1), i0 = Math.min(A_ROWS - 2, Math.floor(f)); return out.lerpVectors(ptsT[i0], ptsT[i0 + 1], f - i0); };

    function poseBranch(b, ct) {
      const P = b.P, R = b.R, n = b.rows - 1, par = b.par >= 0 ? BR[b.par] : null;
      const live = REST ? 0 : b.live;
      // growth, and the jobs at now and at the thick end's late time
      let gq = REST ? 1 : growAt(b, ct);
      b.gr = REST || b.stub ? 0 : clamp01(8 * gq * (1 - gq)) * live;
      b.g = gq * (1 - (REST ? 0 : b.K));
      const lagW = b.order === 1 ? 1 : b.order === 2 ? 0.6 : 0.3;
      const act = REST ? 0 : Math.max(b.stub ? 0.5 * ss(0, 0.2, ct) : 0, ss(T_FLARE, T_FLARE + 0.5, ct) * (b.order === 3 ? 0 : 1)) * live * b.amp;
      actsAt(b, ct, b.A); actsAt(b, ct - SLAG * lagW, b.A2);
      for (let k = 0; k < 6; k++) { b.A[k] = lerp(NEUTRAL[k], b.A[k], act); b.A2[k] = lerp(NEUTRAL[k], b.A2[k], act); }
      if (par && b.order === 3) { b.A[1] = 0.6 * par.A[1]; b.A[4] = 1.2 * par.A[4]; b.A2[1] = 0.6 * par.A2[1]; b.A2[4] = 1.2 * par.A2[4]; }
      const ext = b.stub || REST ? 1 : lerp(1, g('ext', ct), live);
      b.Sb = b.stub ? 1 : S;
      b.Lf = b.len * b.Sb * ext * b.A[0];
      // the fork
      let th, ph;
      if (!par) {
        if (b.stub) { trunkAt(b.fu, P[0]); th = b.a + 0.3 * wakeYaw; ph = b.p0 + wakeLean; }
        else {
          P[0].copy(ptsT[A_ROWS - 1]);
          const sp = REST ? 1 : 1 - 0.12 * Math.max(0, g('cl', ct)) * live - 0.25 * Math.min(0, g('cl', ct)) * live;
          th = AX + b.a * sp + (REST ? 0 : live * b.A[2] * 0.5);
          ph = b.p0 + (REST ? 0 : 0.32 * g('ln', ct) * live + 0.3 * b.A[3] * live);
          if (gT < 0.999) b.g = 0;
        }
      } else {
        forkOn(par, b.fu, P[0]);
        th = fTH + b.a + (REST ? 0 : live * b.A[2] * b.side * 0.6); ph = fPH * 0.85 + b.p0 + (REST ? 0 : 0.2 * b.A[3] * live);
        b.g = Math.min(b.g, clamp01((par.G - b.fu * par.Lf) / (0.05 * par.Lf + 1e-5)));
      }
      const G = b.G = b.g * b.Lf, ds = G / n;
      b.TH[0] = th; b.PH[0] = ph;
      for (let i = 1; i <= n; i++) {
        const sN = ((i - 0.5) * ds) / Math.max(1e-4, b.Lf), k2 = 1 - sN;
        const tau = ct - SLAG * lagW * k2;
        for (let k = 0; k < 6; k++) K0[k] = lerp(b.A[k], b.A2[k], k2);
        curvature(b, sN, tau, K0);
        th += KAP[0] * ds * 0.5; ph += KAP[1] * ds * 0.5;
        const cp = Math.cos(ph);
        P[i].set(P[i - 1].x + Math.sin(th) * cp * ds, P[i - 1].y + Math.cos(th) * cp * ds, P[i - 1].z + Math.sin(ph) * ds);
        th += KAP[0] * ds * 0.5; ph += KAP[1] * ds * 0.5;
        b.TH[i] = th; b.PH[i] = ph;
      }
      for (let i = 0; i <= n; i++) {
        const s = i * ds, rr = lerp(b.r0, b.r1, Math.pow(clamp01(s / Math.max(1e-4, b.Lf)), 0.8)) * b.Sb;
        R[i] = G > 1e-4 ? rr * Math.sqrt(clamp01((G - s) / (1.1 * rr) + 0.02)) : 0;
      }
    }

    // ---- branches kept out of each other. The fan is close to flat, so where two branches cross in it the later
    // one in the list (a child after its parent, a twig after a secondary) is lifted over the earlier, toward
    // the viewer, by just what the two radii and a gap for the crowns need: it arches over, it does not dent.
    // A branch's first rows, inside the skin of what it forks from (its collar), are left alone.
    function bounds(b) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, rm = 0;
      for (let i = 0; i < b.rows; i++) { const p = b.P[i]; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; if (b.R[i] > rm) rm = b.R[i]; }
      b.x0 = x0; b.x1 = x1; b.y0 = y0; b.y1 = y1; b.rm = rm;
    }
    function collarOf(b) {
      const par = b.par >= 0 ? BR[b.par] : null;
      const rp = par ? lerp(par.r0, par.r1, Math.pow(b.fu, 0.8)) * par.Sb : R_TRUNK * 0.85;
      const c = 1.9 * (rp + b.R[0]), ds = b.G / (b.rows - 1);
      b.from = ds > 1e-6 ? Math.min(b.rows - 1, Math.ceil(c / ds)) : b.rows - 1;
    }
    function apart(b) {
      const n = b.rows;
      for (let pass = 0; pass < 2; pass++) for (let m = 0; m < b.i; m++) {
        const a = BR[m];
        if (a.stub || a.G < 1e-4) continue;
        const kin = b.par === a.i, mg = kin ? 0.014 : 0.045 * S, RM = a.rm + b.rm + mg;
        if (b.x0 > a.x1 + RM || b.x1 < a.x0 - RM || b.y0 > a.y1 + RM || b.y1 < a.y0 - RM) continue;
        const j0 = kin ? 0 : Math.max(0, a.from - 1), AP = a.P, AR = a.R;
        for (let i = b.from; i < n; i++) {
          const p = b.P[i], px = p.x, py = p.y, rb = b.R[i];
          if (px > a.x1 + RM || px < a.x0 - RM || py > a.y1 + RM || py < a.y0 - RM) continue;
          let z = p.z;
          for (let j = j0; j < a.rows - 1; j++) {
            const q0 = AP[j], q1 = AP[j + 1], ex = q1.x - q0.x, ey = q1.y - q0.y, L = ex * ex + ey * ey;
            let t = L > 1e-12 ? ((px - q0.x) * ex + (py - q0.y) * ey) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
            const dx = px - q0.x - ex * t, dy = py - q0.y - ey * t, RR = AR[j] + (AR[j + 1] - AR[j]) * t + rb + mg, d2 = dx * dx + dy * dy;
            if (d2 >= RR * RR) continue;
            const h = Math.sqrt(RR * RR - d2), za = q0.z + (q1.z - q0.z) * t;
            if (z < za + h) z = za + h;
          }
          p.z = z;
        }
      }
    }

    // a grip's anchor: under its tip at rest, on the face, clear of this door's opening and of any open neighbour's
    function anchorFor(k) {
      const b = GRIPS[k], a = anchors[k], pr = 0.05 * S, f = kit.face ? kit.face() : null;
      a.copy(b.tipRest); a.z = pr * 0.5;
      if (f) { a.x = Math.max(f.x0 + 0.1, Math.min(f.x1 - 0.1, a.x)); a.y = Math.max(f.y0 + 0.1, Math.min(f.y1 - 0.1, a.y)); }
      const off = (cx, cy, hw, hh) => {
        const ex = Math.abs(a.x - cx) - hw, ey = Math.abs(a.y - cy) - hh;
        if (ex >= 0 || ey >= 0) return;
        if (ex > ey) a.x = cx + Math.sign(a.x - cx || 1) * hw; else a.y = cy + Math.sign(a.y - cy || 1) * hh;
      };
      off(0, 0, w2 + 0.08, h2 + 0.08);
      const ns = kit.neighbours ? kit.neighbours() : [];
      for (const nb of ns) if (nb.open) off(nb.x, nb.y, nb.w / 2 + 0.08, nb.h / 2 + 0.08);
    }

    function poseAll(ct) {
      for (let k = 0; k < NB; k++) poseBranch(BR[k], ct);
    }

    // ---- the lab's view of it
    const pt = (p, rr) => [p.x, p.y, p.z, rr];
    const MP = [0, 5, 11, 17, 22, 27], MPB = [0, 3, 6, 9, 12, 15];
    const pp = (n) => { const po = polyps[n]; return pt(po.m, P_RAD * po.s * po.site.show * 0.5); };
    const qNow = new THREE.Quaternion();
    const lowP = [0, 1, WATCH + 1 < NP ? 2 : 0], tipP = ARMS.map((k) => polyps.findIndex((po) => po.site.host === k && po.site.axial));
    root.userData.parts = [
      { name: 'trunk', group: 'coral', objects: [setA.mesh], probe: () => [8, 17, 27].map((i) => pt(ptsT[i], radT[i])) },
      ...ARMS.map((k, n) => ({ name: `arm ${n + 1}`, group: 'coral', objects: [],
        frame: () => { const b = BR[k]; qNow.setFromEuler(eul.set(b.PH[14], 0, -b.TH[14], 'ZXY')); return [qNow.x, qNow.y, qNow.z, qNow.w]; },
        probe: () => MP.map((i) => pt(BR[k].P[i], BR[k].R[i])) })),
      ...[SEC[0], SEC[4], SEC[6]].map((k, n) => ({ name: `branch ${n + 1}`, group: 'coral', objects: n ? [] : [setB.mesh],
        probe: () => MPB.map((i) => pt(BR[k].P[i], BR[k].R[i])) })),
      { name: 'stubs', group: 'coral', objects: [], probe: () => STUBS.map((k) => pt(BR[k].P[B_ROWS - 1], BR[k].R[B_ROWS - 2])) },
      { name: 'twigs', group: 'coral', objects: [setC.mesh], probe: () => [1, 9, 17].map((k) => pt(BR[TWIGS[k]].P[C_ROWS - 1], BR[TWIGS[k]].R[C_ROWS - 2])) },
      ...['runner to the boards', 'runner to the pipe'].map((name, i) => ({ name, group: 'coral', objects: i ? [] : [runners.mesh],
        probe: () => [8, 15, 22].map((j) => pt(ptsR[i][j], radR[i][j])) })),
      { name: 'polyps on the stump', group: 'coral', objects: cups ? [crowns, cups] : [crowns], probe: () => lowP.map(pp) },
      { name: 'polyps at the tips', group: 'coral', objects: [pads], probe: () => tipP.map(pp) },
      ...(eye ? eye.parts(root, 'eye').map((p) => ({ ...p, group: 'coral' })) : [{ name: 'watcher', group: 'coral', objects: [], probe: () => [pp(WATCH)] }]),
    ];
    const eul = new THREE.Euler();
    // for tools/chains.mjs: the trunk and every grown branch as capsules, each from the end of its collar
    root.userData.chains = () => [
      { name: 'trunk', pts: ptsT.map((p, i) => [p.x, p.y, p.z, radT[i]]) },
      ...BR.filter((b) => !b.stub && b.G > 1e-4).map((b) => ({ name: `${b.order === 1 ? 'arm' : b.order === 2 ? 'secondary' : 'twig'} ${b.i}`, from: b.from,
        pts: b.P.map((p, i) => [p.x, p.y, p.z, b.R[i]]) })),
    ];
    root.userData.probe = () => probe;

    function update(s) {
      const staticPose = s.phase === 'static';
      const fs = staticPose ? 0 : (s.fromStatic || 0);
      const settle = staticPose ? 1 : (s.settle || 0);
      if (staticPose && !woke) lastWoke = null;
      const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
      const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
      wakeLean = Wk ? 0.25 * Wk.pitch * wl + 0.12 * wl : 0; wakeYaw = Wk ? 0.6 * Wk.yaw * wl : 0;
      const t = staticPose ? 0 : s.t;
      const ct = frozen ? frozen(t) : t;
      const perform = !staticPose && !woke;
      now = t;
      if (t < prevT) { prevT = -1; prevSettle = -1; }
      // going home is growth reversed, tips first: crowns shut, twigs, secondaries, arms, and last the trunk
      const kSet = (a, b) => (staticPose ? 1 : Math.max(stepped(sm(clamp01((settle - a) / (b - a))), 6), fs));
      const KS = [0, kSet(0.34, 0.8), kSet(0.18, 0.6), kSet(0.05, 0.42)];
      Kt = kSet(0.78, 1); liveT = 1 - Kt;
      const Kshut = staticPose ? 1 : Math.max(sm(clamp01(settle / 0.2)), fs), Krun = staticPose ? 1 : Math.max(ss(0.5, 0.85, settle), fs);
      const Khold = staticPose ? 1 : Math.max(sm(clamp01(settle / 0.14)), fs);

      // ---- where the fan goes and how large: toward the middle of the calendar, wholly in view (D164)
      stage.view();
      cam.copy(stage.cam.pos);
      const cal = kit.calendar ? kit.calendar() : null;
      AX = cal ? Math.max(-0.5, Math.min(0.5, Math.atan2((cal.x0 + cal.x1) / 2, Math.max(0.5, (cal.y0 + cal.y1) / 2)) * 0.8)) : 0;
      const want = D164 ? SIZE : 0.6 * SIZE;
      fanC.set(TC[4].x + Math.sin(AX) * 0.6 * want, TC[4].y + Math.cos(AX) * 0.6 * want, 0.3);
      const S1 = want * stage.fitView(fanC, 1.1 * want);
      fanC.set(TC[4].x + Math.sin(AX) * 0.6 * S1, TC[4].y + Math.cos(AX) * 0.6 * S1, 0.3);
      S = Math.max(0.3, Math.min(S1, want * stage.fitView(fanC, 1.1 * want)));
      // the fan at rest, full grown: where the grips' tips come down
      const key = `${AX.toFixed(3)}:${S.toFixed(3)}`;
      if (key !== restKey) {
        restKey = key; REST = true;
        const keepG = gT; gT = 1;
        for (let i = 0; i < A_ROWS; i++) trunkCurve(i / (A_ROWS - 1), ptsT[i]);
        poseAll(0);
        for (const b of BR) b.tipRest.copy(b.P[b.rows - 1]);
        REST = false; gT = keepG;
      }
      for (let k = 0; k < 3; k++) anchorFor(k);

      setA.begin(); setB.begin(); setC.begin(); runners.begin();

      // ---- the trunk: its curve through the door, grown as far as the script says, swaying, heaved by the flare
      gT = lerp(G_STATIC + (1 - G_STATIC) * stepped(g('trunk', ct), 4), G_STATIC, Kt);
      for (let i = 0; i < A_ROWS; i++) {
        const u = (i / (A_ROWS - 1)) * gT, tau = ct - SLAG * 1.3 * (1 - u);
        const p = trunkCurve(u, ptsT[i]);
        const hv = (0.4 + 0.6 * ss(0, 0.5, tau)) * liveT, k = u * u;
        p.x += k * (hv * 0.07 * (M.heave(tau, 31, 2.3) - 0.5) + 0.06 * wakeYaw);
        p.y += k * hv * 0.04 * (M.heave(tau, 33, 2.7) - 0.5);
        p.z += k * (hv * 0.05 * (M.heave(tau, 32, 2.9) - 0.5) + liveT * (0.12 * g('ln', tau) - 0.07 * Math.max(0, g('cl', tau))) + 0.05 * wakeLean);
        const s0 = u * LT, rr = lerp(R_TRUNK, R_TRUNK * 0.85, u) * (1 + 0.8 * Math.exp(-s0 / 0.045));
        radT[i] = rr * Math.sqrt(clamp01((gT * LT - s0) / (1.1 * rr) + 0.02));
      }
      ptsT[0].copy(BASE);
      {
        let from = 1;
        while (from < A_ROWS - 1 && ptsT[from].y < -h2 + radT[from] * 1.05) from++;
        for (let i = from; i < A_ROWS; i++) if (ptsT[i].z < radT[i] + 0.1) funnel(clearStack(ptsT[i], radT[i]), radT[i]);
        kit.keepOutChain(ptsT, (i) => Math.max(radT[i], 0.004), A_ROWS, { from });
      }
      setA.set(0, ptsT, radT);

      // ---- every branch, parents first
      for (let k = 0; k < NB; k++) {
        const b = BR[k];
        b.K = b.stub ? 0 : KS[b.order];
        b.live = b.stub ? liveT : 1 - b.K;
        poseBranch(b, ct);
        const P = b.P, R = b.R, n = b.rows;
        // a grip: its tip is drawn down to its anchor on the face and held there while the rest of it moves
        let h = 0;
        if (b.grip >= 0 && b.G > 1e-4) {
          h = g(HOLD[b.grip], ct) * (1 - Khold);
          if (h > 1e-4) {
            v.copy(anchors[b.grip]).sub(P[n - 1]).multiplyScalar(h);
            for (let i = 1; i < n; i++) P[i].addScaledVector(v, Math.pow(i / (n - 1), 1.6));
          }
          b.held = h;
        }
        if (!b.stub && b.G > 1e-4) { collarOf(b); bounds(b); apart(b); }
        // (lifted over a branch that crosses it, its last rows still come down on the anchor)
        if (h > 1e-4) {
          v.copy(anchors[b.grip]).sub(P[n - 1]).multiplyScalar(h);
          for (let i = 1; i < n; i++) P[i].addScaledVector(v, Math.pow(i / (n - 1), 5));
        }
        if (b.G > 1e-4) {
          let low = false;
          // a row past the opening's edge lies on the face; it is never funnelled back to the mouth (that pulled
          // an arm's tip to the opening's corner for one frame at the flare)
          if (!b.stub) for (let i = 0; i < n; i++) {
            const pi = P[i], m = R[i] + 0.006;
            if (pi.z < m && (Math.abs(pi.x) > w2 + R[i] || Math.abs(pi.y) > h2 + R[i])) pi.z = m;
          }
          for (let i = 0; i < n; i++) if (P[i].z < R[i] + 0.004) { low = true; break; }
          if (low || b.stub) {
            if (b.stub) for (let i = 1; i < n; i++) funnel(clearStack(P[i], Math.max(R[i], 0.004)), Math.max(R[i], 0.004));
            kit.keepOutChain(P, (i) => Math.max(R[i], 0.004), n, { from: b.stub ? 1 : 0 });
          }
        }
        if (!b.stub && b.G > 1e-4) bounds(b);
        SETS[b.set].set(b.si, P, R);
      }

      // ---- the pads at the grips' tips: round in the air, pressed flat on the face
      for (let k = 0; k < 3; k++) {
        const b = GRIPS[k], tip = b.P[b.rows - 1], h = b.held || 0, pr = 0.05 * S * clamp01(b.g * 3 - 2);
        const flat = lerp(0.9, 0.42, ss(0.6, 1, h)), wide = lerp(0.8, 1.25, ss(0.6, 1, h));
        v.copy(tip); if (v.z < pr * flat) v.z = pr * flat;
        if (perform && h > 0.9) kit.keepOut(v, pr * flat, 0.3);
        pads.setMatrixAt(k, m4.compose(v, q.identity(), sc.set(Math.max(pr * wide, 1e-6), Math.max(pr * wide, 1e-6), Math.max(pr * flat, 1e-6))));
      }
      pads.instanceMatrix.needsUpdate = true;

      // ---- runners: shot out along the floor from the foot, tip first; one hooks the boards and tugs, one grips the pipe
      const foot = ptsT[1];
      const tug = perform ? g('tug', ct) : 0;
      for (let i = 0; i < 2; i++) {
        const P = ptsR[i], R = radR[i];
        const ext = g(i ? 'run1' : 'run0', ct) * (1 - Krun);
        if (i === 0) {
          const f = kit.fold;
          if (f) A3.set(f.x1 + T_RUN, -0.22, Math.max(f.z0 + 0.03, Math.min(f.z1 - 0.01, -0.2)));
          else A3.set(-w2 + 0.12, -0.22, -0.2);
          A3.x -= 0.025 * tug;
          const press = perform && ext > 0.98 ? (0.35 + 0.4 * tug) * (1 - Krun) : 0;
          kit.keepOut(A3, T_RUN, press);
          cueAt.boards.copy(A3);
        } else A3.copy(PIPE_PIN);
        P0.set(foot.x + (A3.x > foot.x ? 1 : -1) * 0.07, -h2 + T_RUN, foot.z + (A3.z > foot.z ? 0.05 : -0.05));
        P1.set(lerp(P0.x, A3.x, 0.5), -h2 + T_RUN, lerp(P0.z, A3.z, 0.5));
        P2.set(A3.x, -h2 + T_RUN, A3.z);
        w.subVectors(A3, P0).setY(0); w.set(-w.z, 0, w.x).normalize();
        for (let j = 0; j < RUN_ROWS; j++) {
          const u = (ext * j) / (RUN_ROWS - 1), a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
          const p = P[j].set(0, 0, 0).addScaledVector(P0, a).addScaledVector(P1, b).addScaledVector(P2, c).addScaledVector(A3, d);
          const jn = j / (RUN_ROWS - 1), env = Math.sin(Math.PI * jn) * ext * liveT;
          p.addScaledVector(w, 0.012 * env * Math.sin(TAU * (1.6 * jn - ct / 0.55)));
          if (i === 0 && perform) p.y += 0.03 * Math.sin(Math.PI * jn) * g('tug', ct - 0.1 * (1 - jn)) * ext;
          kit.keepOut(p, T_RUN);
          R[j] = ext > 0.002 ? T_RUN * (1 - 0.4 * jn) : 0;
        }
        runners.set(i, P, R);
        if (perform && i === 1 && ext > 0.98 && kit.interior) kit.interior.touch(PIPE_PIN, 0.35 + 0.3 * Math.sin(TAU * 0.7 * ct) ** 2, 0.03);
      }
      setA.done(); setB.done(); setC.done(); runners.done();

      // ---- where the crowns look once they have turned: the pointer when there is one, or you
      const pn = perform ? s.pointerNow : null;
      if (!staticPose) eyeSp.advance(ct, (tt, G) => { G[0] = pn ? pn.x : 0; G[1] = pn ? pn.y : 0; G[2] = pn ? Math.max(pn.z, 0) + 0.3 : 1; G[3] = pn && ct > T_FLARE && settle < 0.5 ? 1 : 0; });
      const pw = staticPose ? 0 : clamp01(eyeSp.x[3]);
      tgt.copy(cam);
      if (pw > 1e-3) tgt.lerp(v.set(eyeSp.x[0], eyeSp.x[1], eyeSp.x[2] + 0.9), pw);

      // ---- cups and polyps: budded in behind the growing tip; crowns open in a wave from the hub, then turn
      if (!staticPose) turnSp.advance(ct, (tt, G) => { for (let n = 0; n < NP; n++) G[n] = n === WATCH ? 1 - 0.75 * g('room', tt) : g('turn', tt - polyps[n].dly); });
      for (let n = 0; n < NS; n++) {
        const st = sites[n], b = st.host < 0 ? null : BR[st.host];
        const P = b ? b.P : ptsT, R = b ? b.R : radT, rows = b ? b.rows : A_ROWS, gh = b ? b.g : gT, Sb = b ? b.Sb : 1;
        const show = st.show = gh > 0.01 ? clamp01((gh - st.u) / 0.035) * (st.axial ? clamp01(gh * 4) : 1) : 0;
        const po = st.polyp >= 0 ? polyps[st.polyp] : null;
        if (show <= 0) {
          st.p.copy(P[rows - 1]);
          if (cups) cups.setMatrixAt(n, m4.compose(st.p, q.identity(), sc.set(1e-6, 1e-6, 1e-6)));
          if (po) { po.m.copy(st.p); crowns.setMatrixAt(st.polyp, m4.compose(st.p, q.identity(), sc.set(1e-6, 1e-6, 1e-6))); }
          continue;
        }
        const f = Math.min(1, st.u / Math.max(gh, 1e-4)) * (rows - 1), i0 = Math.min(rows - 2, Math.floor(f)), fr = f - i0;
        st.p.lerpVectors(P[i0], P[i0 + 1], fr);
        T.subVectors(P[i0 + 1], P[i0]); if (T.lengthSq() < 1e-12) T.copy(Y); T.normalize();
        // the side of the branch that faces out of the door, and across it
        if (b && !b.stub) { N.copy(Z).addScaledVector(T, -Z.dot(T)); if (N.lengthSq() < 1e-6) N.copy(Y); N.normalize(); B.crossVectors(N, T); }
        else { B.copy(X).addScaledVector(T, -X.dot(T)).normalize(); N.crossVectors(B, T); }
        if (st.axial) st.out.copy(T);
        else st.out.copy(N).multiplyScalar(Math.sin(st.az)).addScaledVector(B, Math.cos(st.az));
        const rr = lerp(R[i0], R[i0 + 1], fr);
        const base = po ? P_RAD * po.s * Sb : Math.min(0.02 * Sb, 0.5 * rr + 0.004) * st.size;
        const cr0 = (po ? 0.52 * base : base) * show;        // the cup's radius
        st.p.addScaledVector(st.out, st.axial ? -cr0 * 0.6 : rr * 0.8);
        // a cup leans toward its branch's tip
        st.d.copy(st.out); if (!st.axial) st.d.addScaledVector(T, 0.55).normalize();
        if (cups) { q.setFromUnitVectors(Y, st.d); cups.setMatrixAt(n, m4.compose(st.p, q, sc.set(cr0, cr0 * (po ? 1.0 : 0.8), cr0))); }
        if (!po) continue;
        const np = st.polyp;
        // open: the watcher always; the stump's crowns part when woken; the rest on the bloom's wave
        let open = st.watcher ? 1 : clamp01(g('open', ct - st.wave - po.dly)) * (1 - Kshut);
        if (st.room && !st.watcher) open = Math.max(open, 0.5 * wl);
        open *= 1 + 0.06 * (perform ? Math.sin(TAU * (0.9 * ct + (po.seed % 17) / 17)) : 0);
        po.open = open;
        const Kh = b ? (b.stub ? Kt : b.K) : Kt;
        const turn = staticPose ? (st.watcher ? 1 : 0) : clamp01(turnSp.x[np]) * (st.watcher ? 1 : 1 - Kh);
        w.copy(st.watcher ? cam : tgt).sub(st.p).normalize();
        const dn = w.dot(st.out); if (dn < 0.15) w.addScaledVector(st.out, 0.15 - dn).normalize();
        po.dd.copy(st.d).lerp(w, st.watcher ? lerp(turn, 1, Kt) : 0.85 * turn).normalize();
        const sr = base * show * (0.3 + 0.7 * open), sy = base * show * (1.45 - 0.6 * open);
        v.copy(st.p).addScaledVector(st.d, cr0 * lerp(-0.1, 0.75, open));
        if (st.room && sr > 1e-5) { kit.keepOut(funnel(clearStack(v, sr * 0.8), sr * 0.8), sr * 0.8); }
        else if (v.z < sr + 0.012) v.z = sr + 0.012;       // a crown on the fan never dips into the face
        q.setFromUnitVectors(Y, po.dd);
        po.m.copy(v).addScaledVector(po.dd, 0.5 * sy);
        crowns.setMatrixAt(np, m4.compose(v, q, sc.set(Math.max(sr, 1e-6), Math.max(sy, 1e-6), Math.max(sr, 1e-6))));
      }
      crowns.instanceMatrix.needsUpdate = true; if (cups) cups.instanceMatrix.needsUpdate = true;

      // ---- the eye in the watcher's mouth: round the room, then on you; on the pointer when there is one
      const wp = polyps[WATCH];
      cueAt.eye.copy(wp.m);
      if (eye) {
        q.setFromUnitVectors(Z, wp.dd);
        eye.group.position.copy(wp.m).addScaledVector(wp.dd, -0.2 * EYE_R);
        eye.group.quaternion.copy(q);
        eye.group.updateMatrixWorld(true);
        if (staticPose || !perform) {
          if (Wk) eyeT.set(Math.sin(Wk.yaw * 1.2), Math.sin(Wk.pitch * 1.2), 1).multiplyScalar(2).add(eye.group.position);
          else eyeT.copy(cam);
          eye.setLids(0.72 + 0.23 * wl);
        } else {
          script.get('roomAt', ct, roomAt);
          const rm = g('room', ct) * (1 - Kt);
          aimP.copy(cam).lerp(v.set(roomAt[0], roomAt[1], roomAt[2]), rm);
          if (pw > 1e-3) aimP.lerp(v.set(eyeSp.x[0], eyeSp.x[1], eyeSp.x[2]), pw);
          eyeT.copy(aimP);
          eye.setLids(lerp(g('lid', ct), 0.72, Kt));
        }
        eye.setPupil(0.35);
        eye.aim(root.localToWorld(v.copy(eyeT)), staticPose ? 0 : ct, { micro: staticPose ? 0 : 1 - Kt });
      }

      // ---- contact in the room: the jars on the back wall rattle at the flare's thud
      if (perform && kit.interior && ct >= T_FLARE + 0.1 && ct < T_FLARE + 0.4) kit.interior.touch(JARS_AT, 0.7 * (1 - (ct - T_FLARE - 0.1) / 0.3), 0);
      // ---- sound
      const lead = BR[ARMS[1]];
      cueAt.foot.copy(BASE); cueAt.mid.copy(ptsT[12]); cueAt.hub.copy(ptsT[A_ROWS - 1]); cueAt.tip.copy(lead.P[A_ROWS - 1]);
      if (perform && fs < 0.5) {
        if (prevT >= 0 && settle <= 0) script.cues(frozen ? frozen(prevT) : prevT, ct, say);
        const xK = (a) => prevSettle >= 0 && prevSettle < a && settle >= a;
        if (xK(0.02)) say('wet', { at: 'hub', strength: 0.3, bulk: 0.1 });
        if (xK(0.14)) say('snap', { at: 'grip2', strength: 0.4, bulk: 0.2 });
        if (xK(0.8)) say('creak', { at: 'mid', strength: 0.35, bulk: 0.7 });
      }
      // an arm's tip whipping round is heard as a soft wet swish, at most one an arm every quarter second
      for (let n = 0; n < ARMS.length; n++) {
        const b = BR[ARMS[n]], tip = b.P[A_ROWS - 1];
        const fast = perform && prevT >= 0 && t - prevT > 0 && t - prevT < 0.05 && settle <= 0 && b.tipPrev && ct > T_FLARE + 0.3 && tip.distanceTo(b.tipPrev) > 0.07 * (t - prevT) * 60;
        if (fast && !b.fast && ct - (b.swished ?? -9) > 0.25) { cueAt.tip.copy(tip); say('wet', { at: 'tip', strength: 0.18, bulk: 0.25 }); b.swished = ct; }
        b.fast = fast;
        (b.tipPrev ||= V()).copy(tip);
      }
      if (perform) { prevT = t; prevSettle = settle; }
      probe = { ct, AX, S, gT, Kt, g: ARMS.map((k) => +BR[k].g.toFixed(3)), held: GRIPS.map((b) => +(b.held || 0).toFixed(2)) };
    }

    const self = {
      root,
      update,
      look(s) {
        const a = follow.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
