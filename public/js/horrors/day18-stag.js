/* Day 18: the antlers, round 13: a stag's skull and its rack. Spec and sources: docs/entities/day18.md.
 *
 * A red deer's skull lies in the room on a neck of hide, a velvet stub on each pedicle, an eye in the end of
 * each stub. The neck pushes the skull out through the mouth of the door and the antlers grow from it in front
 * of the calendar's face, from the tip, in surges: beam, brow, bez, trez, a crown of three, and then forks a
 * stag does not have. What is still growing is in velvet; six tips never finish, stay clubbed, and hold an eye.
 * Three tines come down on the face. It gathers, then lowers its head at you, every eye open and on you. It
 * goes home the way it came: eyes shut, forks, tines and beams draw in tips first, the neck takes the skull back.
 *
 * Built on the entity system (D180; the 5 December mound is day18-kit.js, the alt):
 *  - one beat script for every move and cue (entities/beats.js);
 *  - the rack is posed in the skull's own space and carried by the skull's pose, so it is bolted to it;
 *  - beams, tines and forks are strands (entities/strands.js), each branch's shape integrated once a frame from
 *    its curvature, every row at its own late time so the light tips lead and the heavy roots follow;
 *  - growth per branch is a seeded run of three surges with a creep between, parents before children;
 *  - only what is still cartilage moves like a limb: the beams' last third and the four eyed tines run a written
 *    sequence of jobs (reach, curl, flap, hold, uncurl, sweep, withdraw, fetch) on their own clocks;
 *  - six eyes (eye.js makeEyes, D181), each turned by its own spring; shed velvet hangs in strips on springs (D183);
 *  - the rack is sized to own about 3.2 by 2.2 doors of the face and scaled to stay in view (D182, stage.fitView);
 *  - nothing stops dead (D122.18).
 * Kept out of itself by construction (tines leave the outer side of each beam) and by day 16's lift: a later
 * branch is raised toward the viewer over an earlier one it would cross. root.userData.chains is the measure.
 * No light at run time.
 * Static form: the skull low in the room, the two stubs, their two eyes open on you.
 * Woken: the skull lifts and turns to the pointer, the two eyes follow it and open wider.
 * Replay: from 0.2 s, out of the clicked form. */
import { uv, mix, color, smoothstep, sin, uniform, float } from 'three/tsl';
import { makeStrands } from '../entities/strands.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings } from '../entities/spring.js';
import { makeStage } from '../entities/stage.js';
import { makeEyes } from './eye.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const A_ROWS = 30, B_ROWS = 16, E_ROWS = 20, C_ROWS = 10, S_ROWS = 8, N_ROWS = 18;
const G_STATIC = 0.13;                // how much of each beam the static stub is
const SLAG = 0.14;                    // how late the heaviest point is behind the lightest (seconds)
const T_BIG = 3.25;                   // the big move: the head comes down
const PRESENT = 5.5;
const PED_R = 0.046;

export default {
  name: 'The antlers',
  presentFor: PRESENT,
  replayFrom: 0.2,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, blend } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const ss = (a, b, x) => sm((x - a) / (b - a));
    const r = kit.rng(1818);
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const D122 = chosen('D122.18'), D181 = chosen('D181'), D182 = chosen('D182'), D183 = chosen('D183');
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const Y = V(0, 1, 0), Z = V(0, 0, 1);
    const SIZE = D182 ? 1.4 : 0.7;
    const SKULL_OUT = D182 ? 2.0 : 1.2;   // the skull is larger out in front than it is in its room

    // D122.18 alt: the clock stops dead at 2.72 s for 0.32 s (the old spec), growth and the settle go in held steps
    const frozen = D122 ? null : M.freeze([[2.72, 0.32, 0]]);
    const stepped = (x, n) => (D122 ? x : 0.8 * M.steps(clamp01(x), n) + 0.2 * clamp01(x));

    // the stack of folded boards can swallow a point behind it; every point near it is shoved right, continuously
    const clearStack = (v, rr) => {
      const f = kit.fold;
      if (!f || f.x1 - f.x0 < 1e-4) return v;
      const xr = f.x1 + rr;
      if (v.x >= xr) return v;
      const e = Math.max(f.z0 - rr - v.z, v.z - (f.z1 + rr));
      if (e >= 0.08) return v;
      v.x += (xr - v.x) * (1 - Math.max(0, e) / 0.08);
      return v;
    };
    // drawn toward the opening over the last stretch in front of the face, so keepOut never moves a point at once
    const funnel = (v, rr) => {
      const k = ss(0.1, -0.02, v.z);
      if (k <= 0) return v;
      const fx = Math.max(0, w2 - rr), fy = Math.max(0, h2 - rr);
      v.x += (Math.max(-fx, Math.min(fx, v.x)) - v.x) * k;
      v.y += (Math.max(-fy, Math.min(fy, v.y)) - v.y) * k;
      return v;
    };

    // ---- the script: one list for every move and cue
    const script = makeBeats({
      init: { out: 0, pitch: 0, drop: 0, rise: 0, cl: 0, hold0: 0, hold1: 0, hold2: 0, open: 0, turn: 0, lid: 0.72, room: 1, wall: 0 },
      beats: [
        // the skull lifts off its rest, the neck arches against the wall behind it
        { at: 0.03, dur: 0.3, how: 'smooth', set: { rise: 1 }, cue: ['creak', { at: 'neck', strength: 0.4, bulk: 0.9 }] },
        { at: 0.05, dur: 0.25, how: 'smooth', set: { wall: 1 } },
        { at: 0.4, dur: 0.5, how: 'smooth', set: { wall: 0 } },
        // the neck pushes it out of the door in two surges
        { at: 0.2, dur: 0.36, how: 'smooth', set: { out: 0.45 }, cue: ['creak', { at: 'neck', strength: 0.3, bulk: 0.8, minor: true }] },
        { at: 0.56, dur: 0.4, how: 'lunge', set: { out: 1 }, cue: ['thud', { at: 'skull', strength: 0.55, bulk: 0.8 }], cueAt: 0.06 },
        { at: 0.6, dur: 0.4, how: 'smooth', set: { rise: 0.3 } },
        // the beams start (their surges are their own); what the rack says while it grows
        { at: 0.86, set: {}, cue: ['creak', { at: 'beamL', strength: 0.35, bulk: 0.7 }] },
        { at: 1.25, set: {}, cue: ['tick', { at: 'beamR', strength: 0.3, bulk: 0.3, minor: true }] },
        { at: 1.5, set: {}, cue: ['creak', { at: 'beamR', strength: 0.3, bulk: 0.7, minor: true }] },
        { at: 1.72, set: {}, cue: ['tick', { at: 'beamL', strength: 0.3, bulk: 0.25, minor: true }] },
        { at: 1.0, dur: 0.5, how: 'smooth', set: { room: 0 } },
        // three tines come down on the face
        { at: 2.03, dur: 0.12, how: 'strike', set: { hold0: 1 }, cue: ['snap', { at: 'grip0', strength: 0.5, bulk: 0.3 }], cueAt: 0.11 },
        { at: 2.21, dur: 0.12, how: 'strike', set: { hold1: 1 }, cue: ['snap', { at: 'grip1', strength: 0.5, bulk: 0.3 }], cueAt: 0.11 },
        { at: 2.4, dur: 0.12, how: 'strike', set: { hold2: 1 }, cue: ['snap', { at: 'grip2', strength: 0.55, bulk: 0.3 }], cueAt: 0.11 },
        // the other eyes open as their clubs finish
        { at: 2.12, dur: 0.5, how: 'smooth', set: { open: 1 }, cue: ['wet', { at: 'eye', strength: 0.35, bulk: 0.08 }] },
        { at: 2.52, set: {}, cue: ['wet', { at: 'eye2', strength: 0.3, bulk: 0.08, minor: true }] },
        // the gather: the skull lifts and tips back, the soft tips clench, the lids narrow; nothing stops
        { at: 2.68, dur: 0.52, how: 'jhk', set: { cl: 1, rise: 1, pitch: -0.07, lid: 0.4 }, cue: ['creak', { at: 'skull', strength: 0.45, bulk: 0.8 }] },
        // the big move: the head comes down at you, on its thud; the grips let go as it lands
        { at: T_BIG, dur: 0.16, how: 'lunge', set: { pitch: 0.36, drop: 1, cl: -0.45, rise: 0, lid: 1, turn: 1 }, cue: ['thud', { at: 'skull', strength: 0.9, bulk: 0.9 }], cueAt: 0.02 },
        { at: T_BIG - 0.02, dur: 0.1, how: 'lunge', set: { hold0: 0, hold1: 0, hold2: 0 } },
        { at: T_BIG + 0.03, set: {}, cue: ['snap', { at: 'grip1', strength: 0.5, bulk: 0.3 }] },
        { at: T_BIG + 0.1, set: {}, cue: ['tick', { at: 'beamL', strength: 0.4, bulk: 0.3 }] },
        { at: T_BIG + 0.17, set: {}, cue: ['tick', { at: 'beamR', strength: 0.35, bulk: 0.3, minor: true }] },
        { at: 3.43, dur: 0.6, how: 'smooth', set: { cl: 0, pitch: 0.29, drop: 0.8 } },
        { at: 3.55, set: {}, cue: ['wet', { at: 'eye', strength: 0.3, bulk: 0.08, minor: true }] },
        { at: 3.7, dur: 0.6, how: 'smooth', set: { lid: 0.84 } },
        // it stays down and comes at you a little more, twice
        { at: 4.15, dur: 0.14, how: 'lunge', set: { pitch: 0.35, drop: 1 }, cue: ['creak', { at: 'skull', strength: 0.35, bulk: 0.8 }] },
        { at: 4.35, dur: 0.5, how: 'smooth', set: { pitch: 0.27, drop: 0.75 } },
        { at: 4.4, dur: 0.3, how: 'smooth', set: { lid: 0.95 } },
        { at: 4.9, dur: 0.14, how: 'lunge', set: { pitch: 0.34, drop: 0.95 }, cue: ['creak', { at: 'skull', strength: 0.3, bulk: 0.8, minor: true }] },
        { at: 5.08, dur: 0.4, how: 'smooth', set: { pitch: 0.29, drop: 0.8 } },
      ],
    });
    const g = (ch, t) => script.get(ch, t);
    const HOLD = ['hold0', 'hold1', 'hold2'];

    // ---- the jobs (round 12's repertoire, day 3's before it), for what is still cartilage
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
      o[0] = A[0]; o[1] = A[1]; o[2] = A[2]; o[3] = A[3]; o[4] = A[4]; o[5] = A[5];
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
      o[2] = Math.max(0, o[2]); o[4] = Math.max(0, o[4]); o[5] = Math.max(0, o[5]);
      return o;
    }

    // ---- the skull: where it rests, the way out, and where it hangs in front of the door
    const REST_P = V(0.07, -0.1, -0.72), MID_P = V(0.04, 0.07, -0.26), OUT_P = V(0, 0.06, 0.34);
    const REST_PITCH = -0.5;
    const NECK_BASE = V(0.07, -h2 + 0.1, -cavity.d + 0.2), WALL = V(0.07, -0.2, -cavity.d + 0.02);
    const PED = [V(-0.056, 0.03, 0.04), V(0.056, 0.03, 0.04)];     // the pedicles, in the skull's space
    const OCC = V(0, 0.085, -0.035);

    // ---- every branch as a record. Angles are from straight up the skull, positive to the antler's own outer side.
    const BR = [];
    const SLOTS = [0, 3, 6, 1, 4, 7, 2, 5];
    let nSoft = 0;
    function addB(o) {
      const k = BR.length;
      const b = { par: -1, fu: 1, a: 0, p0: 0, len: 0.5, r0: 0.03, r1: 0.008, order: 2, turn: 0, grip: -1, eye: -1, eR: 0, soft: 0, softFrom: 1,
        sd: 1, jc: 0, t0: 0, dur: 1, sz: [0, 0, 0], st: [0, 0, 0], sw: [0, 0, 0], from: 0, x0: 0, x1: 0, y0: 0, y1: 0, rm: 0, sweepTo: 1,
        q: 0, D: 0.7 * r.range(0.9, 1.12), tk: -r.range(0, 0.25) - 0.3, amp: r.range(0.85, 1.1), fF: r.range(0.75, 1.0),
        ph: r.range(0, TAU), ph2: r.range(0, TAU), ph3: r.range(0, TAU), wa: r.range(0.12, 0.2), wf: r.range(0.4, 0.7), wob: r.range(-0.12, 0.12),
        A: [1, 0, 0, 0, 0, 0], A2: [1, 0, 0, 0, 0, 0], g: 0, G: 0, Lf: 0, K: 0, live: 1, gr: 0, held: 0, ...o, i: k };
      if (b.soft > 0) b.q = SLOTS[nSoft++ % 8];
      const a = r.range(0.25, 0.5), c = r.range(0.2, 0.4);
      b.sz = [a, 1 - a - c, c];
      b.st = [0, r.range(0.28, 0.34), r.range(0.56, 0.64)];
      b.sw = [r.range(0.3, 0.4), r.range(0.3, 0.38), r.range(0.32, 0.4)];
      BR.push(b);
      return k;
    }
    const EYE_R = D181 ? [0.108, 0.094, 0.084] : [0.06, 0.05, 0.045];
    const BEAMS = [], EYED = [], HARD = [], FORKS = [];
    let nB = 0, nE = 0, nC = 0;
    for (const sd of [-1, 1]) {
      const k = sd < 0 ? 0 : 1;
      const beam = addB({ sd, a: 0.98, len: 1.86 * r.range(0.97, 1.03), r0: 0.082, r1: 0.05, order: 1, set: 'A', si: k, rows: A_ROWS, p0: 0.03, turn: -0.8,
        t0: 0.82 + 0.1 * k, dur: 1.7, soft: 0.6, softFrom: 0.5, jc: 2.3, eye: 0, eR: EYE_R[0] });
      BEAMS.push(beam);
      // brow: the first tine, low, out and forward; it guards the stag's own eye, and here it has one
      const brow = addB({ sd, par: beam, fu: 0.075, a: 1.0, len: 0.62, r0: 0.05, r1: 0.03, set: 'E', si: nE++, rows: E_ROWS, p0: 0.3, turn: -0.75,
        dur: 0.6, soft: 1, softFrom: 0.15, jc: 3.9, eye: 0, eR: EYE_R[1], sweepTo: 1 });
      EYED.push(brow);
      const bez = addB({ sd, par: beam, fu: 0.2, a: 0.9, len: 0.42, r0: 0.046, r1: 0.01, set: 'B', si: nB++, rows: B_ROWS, p0: 0.14, turn: -0.5, dur: 0.5, grip: k });
      const trez = addB({ sd, par: beam, fu: 0.47, a: 0.95, len: 0.62, r0: 0.05, r1: 0.011, set: 'B', si: nB++, rows: B_ROWS, p0: 0.1, turn: -0.45, dur: 0.6, grip: k ? 2 : -1 });
      // the crown: one out, one in, and the beam's own tip between them
      const cr1 = addB({ sd, par: beam, fu: 0.79, a: 0.85, len: 0.5, r0: 0.046, r1: 0.027, set: 'E', si: nE++, rows: E_ROWS, p0: 0.16, turn: -0.35,
        dur: 0.5, soft: 1, softFrom: 0.12, jc: 3.8, eye: 0, eR: EYE_R[2], sweepTo: 1 });
      EYED.push(cr1);
      const cr2 = addB({ sd, par: beam, fu: 0.9, a: -0.75, len: 0.36, r0: 0.04, r1: 0.01, set: 'B', si: nB++, rows: B_ROWS, p0: 0.1, turn: 0.3, dur: 0.4 });
      // and two on the inner side, where a stag has none
      const in1 = addB({ sd, par: beam, fu: 0.36, a: -0.8, len: 0.3, r0: 0.04, r1: 0.009, set: 'B', si: nB++, rows: B_ROWS, p0: 0.22, turn: 0.4, dur: 0.4 });
      const in2 = addB({ sd, par: beam, fu: 0.63, a: -0.7, len: 0.4, r0: 0.042, r1: 0.009, set: 'B', si: nB++, rows: B_ROWS, p0: 0.18, turn: 0.35, dur: 0.45 });
      HARD.push(bez, trez, cr2, in1, in2);
      // the forks a stag does not have, each off its tine's outer side (none on a tine with an eye: its club
      // swings through where its own fork would be)
      for (const [par, fu, a, len] of [[trez, 0.52, 0.8, 0.3], [cr2, 0.5, -0.75, 0.17], [in2, 0.5, -0.7, 0.2], [bez, 0.55, 0.8, 0.18]]) {
        FORKS.push(addB({ sd, par, fu, a, len: len * r.range(0.92, 1.08), r0: 0.028, r1: 0.007, order: 3, set: 'C', si: nC++, rows: C_ROWS, p0: 0.12, turn: -0.3 * Math.sign(a), dur: 0.36,
          eye: D181 ? -1 : 0, eR: EYE_R[2] * 0.85 }));
      }
      if (!D181) for (const k2 of [bez, trez, cr2, in2]) { BR[k2].eye = 0; BR[k2].eR = EYE_R[2]; }
    }
    const NB = BR.length;
    // eyes: one a branch that has one
    const EYES = BR.filter((b) => b.eye >= 0);
    EYES.forEach((b, n) => { b.eye = n; });

    // growth: three surges, each starting at speed and braking, a slow creep under them so a tip never stands still
    const eo = (x) => { x = Math.pow(clamp01(x), 1.7); return 1 - (1 - x) ** 3; };
    function surge(b, x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let v = 0.3 * x;
      for (let k = 0; k < 3; k++) v += 0.7 * b.sz[k] * eo((x - b.st[k]) / b.sw[k]);
      return stepped(Math.min(1, v), 5);
    }
    const growAt = (b, t) => surge(b, (t - b.t0) / b.dur);
    const fracAt = (b, t) => (b.order === 1 ? G_STATIC + (1 - G_STATIC) * growAt(b, t) : growAt(b, t));
    // when each child starts: as its parent's tip passes its fork; the grips are out by 1.93 s, everything by 2.5
    for (const b of BR) {
      if (b.par < 0) continue;
      const p = BR[b.par];
      let t = p.t0;
      while (t < 2.5 && fracAt(p, t) < b.fu + 0.04) t += 0.01;
      b.t0 = t + r.range(0, 0.06);
      const end = b.grip >= 0 ? 2.0 : b.order === 3 ? 2.65 : 2.5;
      if (b.t0 + b.dur > end) { b.t0 = Math.min(b.t0, end - 0.3); b.dur = end - b.t0; }
    }

    // ---- materials. Velvet is dark skin over what is still growing; bone behind it, guttered low on the beams.
    const VELVET = blend(PALETTE.redDark, PALETTE.ink, 0.5), HIDE = blend(PALETTE.blue, PALETTE.ink, 0.25);
    const uHard = uniform(0);        // how far the hard tines have cleaned: their velvet line runs off the tip
    const antlerMat = (from, gutters, hard) => MAT.make('bone', PALETTE.bone, { print: 'dots', printScale: 30, rim: 0.2,
      paint: (base) => {
        let c = base;
        if (gutters) c = mix(c, color(blend(PALETTE.bone, PALETTE.slate, 0.5)), smoothstep(0.55, 0.95, sin(uv().x.mul(TAU * 7))).mul(smoothstep(0.7, 0.3, uv().y)).mul(0.55));
        if (!D183) return c;
        const edge = uv().y.add(sin(uv().x.mul(TAU * 3)).mul(0.045));
        const line = hard ? float(from).add(uHard.mul(1.2 - from)) : float(from);
        return mix(c, color(VELVET), smoothstep(line.sub(0.05), line.add(0.05), edge));
      } });
    const setA = makeStrands(kit, antlerMat(0.66, true, false), { count: 2, rows: A_ROWS, radial: 12 });
    const setB = makeStrands(kit, antlerMat(0.3, false, true), { count: nB, rows: B_ROWS, radial: 8 });
    const setE = makeStrands(kit, antlerMat(0.42, false, false), { count: nE, rows: E_ROWS, radial: 10 });
    const setC = makeStrands(kit, antlerMat(0.25, false, true), { count: nC, rows: C_ROWS, radial: 6 });
    const neck = makeStrands(kit, MAT.make('skin', HIDE, { rim: 0.4 }), { count: 1, rows: N_ROWS, radial: 12 });
    root.add(setA.mesh, setB.mesh, setE.mesh, setC.mesh, neck.mesh);
    const SETS = { A: setA, B: setB, E: setE, C: setC };
    for (const b of BR) {
      b.P = Array.from({ length: b.rows }, () => V()); b.W = Array.from({ length: b.rows }, () => V());
      b.R = new Float32Array(b.rows); b.TH = new Float32Array(b.rows); b.PH = new Float32Array(b.rows); b.tipRest = V();
    }
    const ptsN = Array.from({ length: N_ROWS }, () => V()), radN = new Float32Array(N_ROWS);

    // the skull: lofted rings from the poll to the nose, the orbits and the nasal opening sunk and dark
    const skullGeo = (() => {
      const KEYS = [[0.125, 0.012, 0.012, 0.012], [0.105, 0.058, 0.04, 0.05], [0.05, 0.088, 0.066, 0.07], [0.0, 0.097, 0.07, 0.07], [-0.06, 0.116, 0.058, 0.062],
        [-0.12, 0.094, 0.054, 0.05], [-0.2, 0.064, 0.05, 0.04], [-0.3, 0.047, 0.042, 0.03], [-0.375, 0.042, 0.03, 0.026], [-0.405, 0.012, 0.01, 0.01]];
      const NR = 40, NS = 28, pos = [], und = [], idx = [];
      const at = (y, n) => { let k = 0; while (k < KEYS.length - 2 && y < KEYS[k + 1][0]) k++; const a = KEYS[k], b = KEYS[k + 1]; return lerp(a[n], b[n], sm((a[0] - y) / (a[0] - b[0]))); };
      for (let i = 0; i < NR; i++) {
        const y = lerp(KEYS[0][0], KEYS[KEYS.length - 1][0], i / (NR - 1));
        const a = at(y, 1), zf = at(y, 2), zb = at(y, 3);
        for (let j = 0; j < NS; j++) {
          const an = (j / NS) * TAU, c = Math.cos(an), s = Math.sin(an);
          let x = a * Math.sign(c) * Math.abs(c) ** 0.85, z = (s >= 0 ? zf : zb) * Math.sign(s) * Math.abs(s) ** 0.85, u = 0;
          // the pedicles' bosses on the frontal bone
          for (const p of PED) { const d = Math.hypot(x - p.x, y - p.y); if (s > 0) z += 0.014 * Math.exp(-((d / 0.04) ** 2)); }
          // the orbits: sunk, dark, a raised rim round each
          const sx = Math.sign(x) || 1, d = Math.hypot(x - sx * 0.1, y + 0.066, z - 0.018);
          if (d < 0.05) { const k = 1 - (d / 0.05) ** 2; x -= sx * 0.04 * k; z -= 0.012 * k; u = Math.max(u, sm(clamp01((0.046 - d) / 0.014))); }
          else if (d < 0.072) { const k = Math.sin(((d - 0.05) / 0.022) * Math.PI); x += sx * 0.009 * k; z += 0.006 * k; }
          // the nasal opening
          if (s > 0 && y < -0.265 && y > -0.39) { const k = sm(clamp01((0.026 - Math.abs(x)) / 0.01)) * sm(clamp01((y + 0.39) / 0.02)) * sm(clamp01((-0.265 - y) / 0.03)); z -= 0.02 * k; u = Math.max(u, k); }
          pos.push(x, y, z); und.push(u);
        }
      }
      for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NS; j++) {
        const a = i * NS + j, b = i * NS + ((j + 1) % NS), c = a + NS, d = b + NS;
        idx.push(a, b, c, b, d, c);
      }
      const top = pos.length / 3; pos.push(0, KEYS[0][0] + 0.006, 0); und.push(0);
      const bot = pos.length / 3; pos.push(0, KEYS[KEYS.length - 1][0] - 0.006, 0); und.push(0);
      for (let j = 0; j < NS; j++) { idx.push(top, (j + 1) % NS, j); idx.push(bot, (NR - 1) * NS + j, (NR - 1) * NS + ((j + 1) % NS)); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('under', new THREE.Float32BufferAttribute(und, 1));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    })();
    const skull = kit.mesh(skullGeo, MAT.make('bone', PALETTE.bone, { under: PALETTE.ink, rim: 0.25 }));
    root.add(skull);
    // the burrs: a rough ring of bone at the foot of each beam
    const burrGeo = (() => {
      const geo = new THREE.TorusGeometry(1, 0.34, 7, 18);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), an = Math.atan2(y, x), k = 1 + 0.13 * Math.sin(9 * an) + 0.07 * Math.sin(5 * an + 1.3);
        p.setXYZ(i, x * k, y * k, p.getZ(i) * (0.8 + 0.25 * Math.sin(7 * an + 0.6)));
      }
      geo.computeVertexNormals();
      return geo;
    })();
    const burrs = kit.instanced(burrGeo, MAT.make('bone', blend(PALETTE.bone, PALETTE.grey, 0.35), { rim: 0.2 }), 2);
    root.add(burrs);

    // the eyes, and the shed velvet
    const eyes = makeEyes(kit, EYES.length, { pupil: 'slit', seed: 18, palette: { skin: VELVET } });
    root.add(eyes.group);
    const EH = EYES.map((b, n) => eyes.at(n));
    const eyeSp = makeSprings(EYES.length * 3 + 4, { omega: [...EYES.flatMap(() => [10, 10, 10]), 16, 16, 16, 9] });
    const lidSp = makeSprings(EYES.length, { omega: EYES.map((b, n) => 26 - 2 * (n % 4)) });
    const EDLY = EYES.map((b, n) => (b.order === 1 ? 0 : 0.03 + 0.012 * n));
    const STRIPS = [];
    // POTENTIAL: strips of shed velvet hung from the cleaned bone. Built and switched off: a strip hangs across
    // the tines under it and went through them (tools/chains.mjs, 11 December), and the rack reads without them.
    const SHED_STRIPS = false;
    if (D183 && SHED_STRIPS) {
      const add = (host, u, len) => STRIPS.push({ host: BR[host], u, len, ph: r.range(0, TAU), a: V(), tip: V(), show: 0, i: STRIPS.length, from: 1, x0: 0, x1: 0, y0: 0, y1: 0, rm: 0,
        rows: S_ROWS, W: Array.from({ length: S_ROWS }, () => V()), R: new Float32Array(S_ROWS) });
      for (let k = 0; k < 2; k++) {
        const o = k * (NB / 2);
        add(BEAMS[k], 0.33, r.range(0.26, 0.36)); add(BEAMS[k], 0.56, r.range(0.2, 0.28));
        add(o + 2, 0.6, r.range(0.14, 0.2)); add(o + 3, 0.42, r.range(0.2, 0.3)); add(o + 5, 0.55, r.range(0.12, 0.18));
      }
    }
    const NSTR = STRIPS.length;
    const strips = NSTR ? makeStrands(kit, MAT.make('wet', VELVET, { rim: 0.3 }), { count: NSTR, rows: S_ROWS, radial: 5 }) : null;
    if (strips) root.add(strips.mesh);
    const stripSp = NSTR ? makeSprings(NSTR * 3, { omega: 8 }) : null;
    const GRIPS = [0, 1, 2].map((k) => BR.find((b) => b.grip === k));
    const anchors = [V(), V(), V()], anchorsR = [V(), V(), V()];

    // ---- sound: the script's cues, at most 7 a second (5 for the minor ones)
    const heard = [];
    let now = 0;
    const cueAt = { tine: V(), neck: V(), skull: V(), beamL: V(), beamR: V(), eye: V(), eye2: V(), grip0: anchors[0], grip1: anchors[1], grip2: anchors[2] };
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      kit.cue(name, { p: cueAt[o.at] || OUT_P, strength: o.strength, bulk: o.bulk });
    }

    // ---- state
    const follow = kit.follow({ hold: 0.45, cut: 0.75, rate: 1.1 });
    let woke = null, lastWoke = null, prevT = -1, prevSettle = -1;
    const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), qS = new THREE.Quaternion(), qL = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = V(), v = V(), w = V(), T = V(), U = V(), Rt = V();
    const Sp = V(), SpL = V(), cam = V(), tgt = V(), fanC = V(), P1 = V(), P2 = V(), P3 = V(), eul = new THREE.Euler();
    let probe = {}, born = null;
    let AX = 0, S = 1, Sg = 1, skS = 1, REST = false, restKey = '', oNow = 0;
    const KAP = [0, 0];
    const SpK = [V(), V(), V()], qK = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];   // the skull at a quarter, a half and three quarters of LAGT ago
    const LAGS = [1, 1, 1];   // one delay for a given distance along the rack, or a tine would leave its beam
    const LAGT = 0.2;                     // the tips are carried by where the skull was this long ago

    // the skull's pose at time tau: into `pos` and `quat`. kh is how far home it is; Wk the woken static form.
    function skullAt(tau, kh, wk, pos, quat) {
      const o = clamp01(stepped(g('out', tau), 4)) * (1 - kh), live = 1 - kh;
      const a = (1 - o) * (1 - o), b = 2 * o * (1 - o), c = o * o;
      pos.set(REST_P.x * a + MID_P.x * b + OUT_P.x * c, REST_P.y * a + MID_P.y * b + OUT_P.y * c, REST_P.z * a + MID_P.z * b + OUT_P.z * c);
      const inF = ss(0.15, 0.85, o);
      const br = Math.sin(TAU * 0.42 * tau), hv = M.heave(tau, 181, 2.3) - 0.5, hv2 = M.heave(tau, 183, 2.9) - 0.5;
      const rise = g('rise', tau) * live, drop = g('drop', tau) * live;
      pos.y += 0.06 * rise * (1 - 0.4 * inF) - 0.075 * drop + live * (0.007 * br + 0.012 * hv);
      pos.z += 0.26 * drop + 0.012 * live * hv2;
      pos.x += 0.012 * live * hv2;
      let pitch = lerp(REST_PITCH + 0.22 * rise, g('pitch', tau), inF) + live * (0.02 * br + 0.03 * hv);
      let yaw = live * (0.06 * hv2 + 0.03 * Math.sin(TAU * 0.31 * tau + 1));
      let roll = -0.6 * AX * inF + live * 0.04 * hv;
      // out of the room the head is never still: the rack is a weight, and the neck swings it slowly
      const sw = live * inF;
      yaw += sw * (0.17 * Math.sin(TAU * 0.45 * tau + 0.4) + 0.05 * Math.sin(TAU * 0.93 * tau + 2));
      roll += sw * 0.1 * Math.sin(TAU * 0.37 * tau + 1.7);
      pitch += sw * 0.05 * Math.sin(TAU * 0.57 * tau + 0.9);
      if (wk > 0) { pos.y += 0.07 * wk; pitch += 0.2 * wk - 0.25 * wkPitch; yaw += 0.55 * wkYaw; roll += -0.12 * wkYaw; }
      quat.setFromEuler(eul.set(pitch, yaw, roll, 'YXZ'));
      return o;
    }
    let wkYaw = 0, wkPitch = 0;

    // curvature of branch b at sN (0 its fork, 1 its full tip), at its own time tau: in the rack's plane, out of it
    function curvature(b, sN, tau, A) {
      const L = Math.max(0.05, b.Lf), live = REST ? 0 : b.live;
      let kf = (b.turn * (0.6 + 0.8 * sN) + b.wob * Math.cos(Math.PI * sN + b.ph)) / L;
      let kp = 0;
      if (live > 0) {
        if (b.soft > 0) {
          const wS = ss(b.softFrom, Math.min(1, b.softFrom + 0.5), sN) * b.soft;
          const front = 1 - 0.7 * Math.min(1, Math.abs(A[1]));
          kp += Math.max(0, A[1]) * (b.jc / L) * wS * ss(front - 0.3, 1, sN + 0.3);
          kf -= Math.min(0, A[1]) * (b.jc / L) * wS;
          kp += A[4] * (1.7 / L) * wS * Math.sin(TAU * (b.fF * tau - 0.8 * sN) + b.ph);
          kp += A[5] * (0.7 / (0.13 * L)) * Math.exp(-(((sN - 0.55) / 0.075) ** 2)) * b.soft;
          kf += live * b.wa * (1.0 / L) * wS * Math.sin(TAU * (1.1 * sN - b.wf * tau) + b.ph3);
          kp += live * b.wa * (0.9 / L) * wS * Math.sin(TAU * (0.9 * sN - 0.8 * b.wf * tau) + b.ph2);
          // the gather shuts every soft tip like a fist; the head coming down throws them open
          const cl = g('cl', tau) * live;
          kp += cl * (2.3 / L) * wS;
        } else {
          // bone gives a very little
          kp += live * 0.05 * (1 / L) * sN * Math.sin(TAU * (0.5 * sN - 0.6 * b.wf * tau) + b.ph2);
        }
        // a growing tip searches from side to side
        if (b.gr > 0.01 && b.g > 0.02) kf += b.gr * (0.8 / L) * ss(Math.max(0, b.g - 0.3), b.g, sN) * Math.sin(TAU * (0.8 * tau + 0.6 * sN) + b.ph2);
      }
      KAP[0] = kf * b.sd; KAP[1] = kp;
    }

    // the angles of branch b where a child forks at fraction fu of its full length; point into `out`
    let fTH = 0, fPH = 0;
    function forkOn(b, fu, out) {
      const f = Math.min(1, (fu * b.Lf) / Math.max(b.G, 1e-5)) * (b.rows - 1), i0 = Math.min(b.rows - 2, Math.floor(f)), fr = f - i0;
      out.lerpVectors(b.P[i0], b.P[i0 + 1], fr);
      fTH = lerp(b.TH[i0], b.TH[i0 + 1], fr); fPH = lerp(b.PH[i0], b.PH[i0 + 1], fr);
    }

    function poseBranch(b, ct) {
      const P = b.P, R = b.R, n = b.rows - 1, par = b.par >= 0 ? BR[b.par] : null;
      const live = REST ? 0 : b.live;
      const gq = REST ? 1 : growAt(b, ct);
      b.gr = REST ? 0 : clamp01(8 * gq * (1 - gq)) * live;
      b.g = b.order === 1 ? lerp(G_STATIC + (1 - G_STATIC) * gq, G_STATIC, REST ? 0 : b.K) : gq * (1 - (REST ? 0 : b.K));
      const lagW = b.order === 1 ? 1 : b.order === 2 ? 0.6 : 0.3;
      const act = REST || b.soft <= 0 ? 0 : ss(b.t0 + 0.5 * b.dur, b.t0 + b.dur + 0.35, ct) * live * b.amp;
      if (act > 0) {
        actsAt(b, ct, b.A); actsAt(b, ct - SLAG * lagW, b.A2);
        for (let k = 0; k < 6; k++) { b.A[k] = lerp(NEUTRAL[k], b.A[k], act); b.A2[k] = lerp(NEUTRAL[k], b.A2[k], act); }
      } else for (let k = 0; k < 6; k++) { b.A[k] = NEUTRAL[k]; b.A2[k] = NEUTRAL[k]; }
      // it never finishes: after the head is down the forks and the hard points go on creeping longer
      const creep = REST || b.order === 1 || b.soft > 0 ? 1 : 1 + 0.14 * ss(T_BIG + 0.2, PRESENT + 0.4, ct) * live;
      b.Lf = b.len * Sg * (b.order === 1 ? 1 : lerp(1, b.A[0], b.soft)) * creep;
      let th, ph;
      if (!par) {
        P[0].copy(PED[b.sd < 0 ? 0 : 1]).multiplyScalar(skS);
        const cl = REST ? 0 : g('cl', ct) * live;
        th = b.sd * b.a * (1 - 0.1 * Math.max(0, cl) - 0.12 * Math.min(0, cl));
        ph = b.p0;
      } else {
        forkOn(par, b.fu, P[0]);
        th = fTH + b.sd * (b.a + (REST ? 0 : live * b.A[2] * 0.3 * b.sweepTo * b.soft));
        ph = fPH * 0.85 + b.p0 + (REST ? 0 : 0.3 * b.A[3] * live * b.soft);
        b.g = Math.min(b.g, clamp01((par.G - b.fu * par.Lf) / (0.05 * par.Lf + 1e-5)));
      }
      const G = b.G = b.g * b.Lf, ds = G / n;
      const eR = b.eye >= 0 ? b.eR * Sg * (b.order === 1 ? 1 : ss(0.02, 0.3, b.g)) : 0, club = 3 * eR;
      b.eRn = eR;
      b.u0 = par ? Math.min(0.8, par.u0 + b.fu * par.du) : 0; b.du = b.order === 1 ? 0.6 : b.order === 2 ? 0.5 : 0.2;
      b.TH[0] = th; b.PH[0] = ph;
      for (let i = 1; i <= n; i++) {
        const s = (i - 0.5) * ds, sN = s / Math.max(1e-4, b.Lf), k2 = 1 - sN;
        const tau = ct - SLAG * lagW * k2;
        for (let k = 0; k < 6; k++) K0[k] = lerp(b.A[k], b.A2[k], k2);
        curvature(b, sN, tau, K0);
        // an eyed tip hooks round to face out of the rack, over its club
        if (eR > 1e-5 && G - s < club) KAP[1] += 0.85 / Math.max(club, 1e-4);
        th += KAP[0] * ds * 0.5; ph += KAP[1] * ds * 0.5;
        const cp = Math.cos(ph);
        P[i].set(P[i - 1].x + Math.sin(th) * cp * ds, P[i - 1].y + Math.cos(th) * cp * ds, P[i - 1].z + Math.sin(ph) * ds);
        th += KAP[0] * ds * 0.5; ph += KAP[1] * ds * 0.5;
        b.TH[i] = th; b.PH[i] = ph;
      }
      for (let i = 0; i <= n; i++) {
        const s = i * ds;
        let rr = lerp(b.r0, b.r1, Math.pow(clamp01(s / Math.max(1e-4, b.Lf)), 0.8)) * Sg;
        if (b.order === 1) rr = lerp(PED_R * skS, rr, ss(0.03 * skS, 0.1 * skS, s));   // the pedicle is the skull's own
        if (G <= 1e-4) R[i] = 0;
        else if (eR > 1e-5) R[i] = lerp(rr, 0.94 * eR, Math.pow(1 - ss(0.25 * eR, 2.6 * eR, G - s), 1.4));
        else R[i] = rr * Math.sqrt(clamp01((G - s) / (1.1 * rr) + 0.02));
      }
    }

    // ---- branches kept out of each other (day 16's lift). The rack is close to flat in the skull's space, so
    // where two branches cross in it the later one in the list is lifted over the earlier, toward the viewer, by
    // just what the two radii and a gap need. A branch's first rows, inside the skin of what it forks from, are
    // left alone. `key` is the space: 'P' the skull's, 'W' the door's (the strips, which hang in the door's).
    function bounds(b, key) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, rm = 0;
      const A = b[key];
      for (let i = 0; i < b.rows; i++) { const p = A[i]; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; if (b.R[i] > rm) rm = b.R[i]; }
      const o = key === 'P' ? b.bP || (b.bP = [0, 0, 0, 0]) : b.bW || (b.bW = [0, 0, 0, 0]);
      o[0] = x0; o[1] = x1; o[2] = y0; o[3] = y1; b.rm = rm;
    }
    function collarOf(b) {
      const par = b.par >= 0 ? BR[b.par] : null;
      const rp = par ? lerp(par.r0, par.r1, Math.pow(b.fu, 0.8)) * Sg : 0.08 * skS;
      const c = 1.9 * (rp + b.R[0]), ds = b.G / (b.rows - 1);
      b.from = ds > 1e-6 ? Math.min(b.rows - 1, Math.ceil(c / ds)) : b.rows - 1;
    }
    function apart(b, key, upTo, mg0) {
      const n = b.rows, BP = b[key], bk = key === 'P' ? 'bP' : 'bW', bb = b[bk];
      for (let pass = 0; pass < 2; pass++) for (let m = 0; m < upTo; m++) {
        const a = BR[m];
        if (a === b.host && key === 'W' && false) continue;
        if (a.G < 1e-4 || !a[bk]) continue;
        const ab = a[bk], kin = b.par === a.i, mg = kin ? 0.03 : mg0, RM = a.rm + b.rm + mg;
        if (bb[0] > ab[1] + 1.4 * RM || bb[1] < ab[0] - 1.4 * RM || bb[2] > ab[3] + 1.4 * RM || bb[3] < ab[2] - 1.4 * RM) continue;
        const j0 = kin ? 0 : Math.max(0, a.from - 1), AP = a[key], AR = a.R;
        for (let i = b.from; i < n; i++) {
          const p = BP[i], px = p.x, py = p.y, rb = b.R[i];
          if (px > ab[1] + 1.4 * RM || px < ab[0] - 1.4 * RM || py > ab[3] + 1.4 * RM || py < ab[2] - 1.4 * RM) continue;
          let z = p.z;
          for (let j = j0; j < a.rows - 1; j++) {
            const q0 = AP[j], q1 = AP[j + 1], ex = q1.x - q0.x, ey = q1.y - q0.y, L = ex * ex + ey * ey;
            let t = L > 1e-12 ? ((px - q0.x) * ex + (py - q0.y) * ey) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
            const dx = px - q0.x - ex * t, dy = py - q0.y - ey * t, RR = AR[j] + (AR[j + 1] - AR[j]) * t + rb + mg, d2 = dx * dx + dy * dy;
            // the lift fades in from 1.4 radii out with no corner, and is never less than the sphere needs
            if (d2 >= (kin ? 1 : 1.96) * RR * RR) continue;
            const fl = 1 - d2 / (1.96 * RR * RR), h = kin ? Math.sqrt(RR * RR - d2) : 1.35 * RR * fl * fl, za = Math.max(q0.z, q1.z);   // (a hooked club stands on end: clear its higher end)
            if (z < za + h) z = za + h;
          }
          p.z = z;
        }
      }
    }

    // a grip's anchor: under its tip at rest, on the face, clear of this door's opening and of any open neighbour's
    function anchorFor(k) {
      const b = GRIPS[k], a = anchors[k], pr = 0.03 * S, f = kit.face ? kit.face() : null;
      // the rest tip is in the skull's space; where that is with the skull hung out in front, head level
      q.setFromEuler(eul.set(0, 0, -0.6 * AX, 'YXZ'));
      a.copy(b.tipRest).applyQuaternion(q).add(OUT_P); a.z = pr * 0.5;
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

    // ---- the lab's view of it
    const pt = (p, rr) => [p.x, p.y, p.z, rr];
    const six = (rows) => [0, 1, 2, 3, 4, 5].map((k) => Math.round((k / 5) * (rows - 1)));
    const qF = () => [qS.x, qS.y, qS.z, qS.w];   // every antler rides the skull: its shape is read in the skull's frame
    const limb = (b, name, objects) => ({ name, group: 'stag', objects, frame: qF, probe: () => six(b.rows).map((i) => pt(b.W[i], b.R[i])) });
    const three = (b, name, objects = []) => ({ name, group: 'stag', objects, probe: () => [0.4, 0.7, 1].map((u) => { const i = Math.round(u * (b.rows - 1)); return pt(b.W[i], Math.max(b.R[i], 0.004)); }) });
    const skP = [V(), V(), V()];
    root.userData.parts = [
      { name: 'skull', group: 'stag', objects: [skull, burrs], probe: () => [pt(skP[0], 0.07 * skS), pt(skP[1], 0.1 * skS), pt(skP[2], 0.04 * skS)] },
      { name: 'neck', group: 'stag', objects: [neck.mesh], probe: () => [3, 9, 15].map((i) => pt(ptsN[i], radN[i])) },
      limb(BR[BEAMS[0]], 'beam left', [setA.mesh]), limb(BR[BEAMS[1]], 'beam right', []),
      limb(BR[EYED[0]], 'brow tine left', [setE.mesh]), limb(BR[EYED[2]], 'brow tine right', []),
      limb(BR[EYED[1]], 'crown tine left', []), limb(BR[EYED[3]], 'crown tine right', []),
      three(BR[HARD[0]], 'bez tine left', [setB.mesh]), three(BR[HARD[5]], 'bez tine right'),
      three(BR[HARD[1]], 'trez tine left'), three(BR[HARD[6]], 'trez tine right'),
      three(BR[FORKS[0]], 'fork left', [setC.mesh]), three(BR[FORKS[4]], 'fork right'),
      ...(NSTR ? [{ name: 'velvet strips', group: 'stag', objects: [strips.mesh], probe: () => [0, 3, 6].map((k) => pt(STRIPS[k].W[3], 0.008)) }] : []),
      ...EH.slice(0, 6).flatMap((e, n) => e.parts(root, `eye ${n + 1}`).map((p) => ({ ...p, group: 'stag' }))),
    ];
    // for tools/chains.mjs: the skull, every grown branch and every strip as capsules, each from the end of its collar
    root.userData.chains = () => [
      { name: 'skull', pts: [pt(skP[0], 0.06 * skS), pt(skP[1], 0.095 * skS), pt(skP[2], 0.035 * skS)] },
      ...BR.filter((b) => b.G > 1e-4).map((b) => ({ name: `${b.order === 1 ? 'beam' : b.order === 2 ? 'tine' : 'fork'} ${b.i}`, from: b.from,
        pts: b.W.map((p, i) => [p.x, p.y, p.z, b.R[i]]) })),
      ...STRIPS.filter((s) => s.show > 0.02).map((s) => ({ name: `strip ${s.i}`, from: 1, pts: s.W.map((p, i) => [p.x, p.y, p.z, s.R[i]]) })),
    ];
    root.userData.probe = () => probe;

    function update(s) {
      const staticPose = s.phase === 'static';
      const fs = staticPose ? 0 : (s.fromStatic || 0);
      const settle = staticPose ? 1 : (s.settle || 0);
      if (staticPose && !woke) lastWoke = null;
      const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
      const wl = Wk ? sm(clamp01(Wk.wake / 0.7)) : 0;
      wkYaw = Wk ? Wk.yaw * wl : 0; wkPitch = Wk ? Wk.pitch * wl : 0;
      const t = staticPose ? 0 : s.t;
      const ct = frozen ? frozen(t) : t;
      const perform = !staticPose && !woke;
      now = t;
      if (t < prevT) { prevT = -1; prevSettle = -1; }
      // going home is growth reversed, tips first: eyes shut, forks, tines, beams to their stubs, then the skull
      const kSet = (a, b) => (staticPose ? 1 : Math.max(stepped(sm(clamp01((settle - a) / (b - a))), 6), fs));
      const KS = [0, kSet(0.3, 0.72), kSet(0.16, 0.56), kSet(0.04, 0.4)];
      const Kt = kSet(0.6, 1), liveT = 1 - Kt;
      const Kshut = staticPose ? 1 : Math.max(sm(clamp01(settle / 0.18)), fs);
      const Khold = staticPose ? 1 : Math.max(sm(clamp01(settle / 0.12)), fs);

      // ---- where the rack goes and how large: leaned toward the middle of the calendar, wholly in view (D182)
      stage.view();
      cam.copy(stage.cam.pos);
      const cal = kit.calendar ? kit.calendar() : null;
      AX = cal ? Math.max(-0.45, Math.min(0.45, Math.atan2((cal.x0 + cal.x1) / 2, Math.max(0.5, (cal.y0 + cal.y1) / 2 + 1)) * 0.8)) : 0;
      fanC.set(OUT_P.x + Math.sin(0.6 * AX) * 0.8 * SIZE, OUT_P.y + Math.cos(0.6 * AX) * 0.8 * SIZE, 0.3);
      const S1 = SIZE * stage.fitView(fanC, 1.75 * SIZE);
      fanC.set(OUT_P.x + Math.sin(0.6 * AX) * 0.8 * S1, OUT_P.y + Math.cos(0.6 * AX) * 0.8 * S1, 0.3);
      S = Math.max(0.3, Math.min(S1, SIZE * stage.fitView(fanC, 1.75 * SIZE)));
      // the rack at rest, full grown: where the grips' tips come down
      const key = `${AX.toFixed(3)}:${S.toFixed(3)}`;
      if (key !== restKey) {
        restKey = key; REST = true; Sg = S; skS = SKULL_OUT * Math.min(1, S / SIZE);
        for (let k = 0; k < NB; k++) poseBranch(BR[k], 0);
        for (const b of BR) b.tipRest.copy(b.P[b.rows - 1]);
        REST = false;
      }
      for (let k = 0; k < 3; k++) anchorFor(k);

      // ---- the skull, now and a moment ago (the neck's thick end follows late)
      const wk = Wk ? wl : 0;
      oNow = skullAt(ct, Kt, wk, Sp, qS);
      skullAt(ct - LAGT, Kt, wk, SpL, qL);
      for (let k = 0; k < 3; k++) skullAt(ct - LAGT * (k + 1) / 4, Kt, wk, SpK[k], qK[k]);
      Sg = lerp(1, S, ss(0.55, 1, oNow));
      skS = lerp(1, SKULL_OUT * Math.min(1, S / SIZE), ss(0.55, 1, oNow));
      // on its way through the mouth the skull leans on the folded boards and they give (and again going home)
      {
        const f = kit.fold, rS = 0.1 * skS;
        if (!staticPose && f && f.x1 - f.x0 > 1e-4) {
          const pass = ss(f.z0 - 3 * rS, f.z0 - rS, Sp.z) * (1 - ss(f.z1 + rS, f.z1 + 3 * rS, Sp.z));
          const want = Math.max(-(w2 - rS), f.x1 + rS - 0.04);
          if (Sp.x > want) Sp.x += Math.max(-0.08, want - Sp.x) * pass;
          v.copy(Sp); kit.keepOut(v, rS, perform ? 0.7 : 0);
          for (let k = 0; k < 3; k++) SpK[k].add(v).sub(Sp);
          SpL.add(v).sub(Sp); Sp.copy(v);
        }
      }
      skull.position.copy(Sp); skull.quaternion.copy(qS); skull.scale.setScalar(skS);
      qi.copy(qS).invert();
      skP[0].set(0, 0.07 * skS, 0).applyQuaternion(qS).add(Sp); skP[1].set(0, -0.06 * skS, 0).applyQuaternion(qS).add(Sp); skP[2].set(0, -0.36 * skS, 0).applyQuaternion(qS).add(Sp);
      // a held point does not sit still: it scrapes a little way along the board while it holds
      for (let k = 0; k < 3; k++) {
        const sc2 = staticPose ? 0 : clamp01((ct - 2.03) / 1.2) * 0.07 * S;
        v.copy(anchors[k]); v.x += sc2 * (k === 0 ? -1 : 1) + 0.006 * Math.sin(TAU * 1.3 * ct + k); v.y -= 0.6 * sc2 + 0.006 * Math.sin(TAU * 0.9 * ct + 2 * k);
        anchorsR[k].copy(v).sub(Sp).applyQuaternion(qi);
      }

      // ---- the neck: from the hide heaped on the floor to the occiput, thinning as it stretches
      {
        P3.copy(OCC).multiplyScalar(skS).applyQuaternion(qS).add(Sp);
        P2.set(0, 0.16, -0.2).add(OCC).multiplyScalar(skS).applyQuaternion(qL).add(SpL);
        const wall = perform ? g('wall', ct) : 0;
        P1.set(NECK_BASE.x + (staticPose ? 0 : 0.05 * liveT * Math.sin(TAU * 0.36 * ct + 0.7)), NECK_BASE.y + 0.3 + 0.1 * (perform ? g('rise', ct) : 0) * liveT + 0.05 * wk, NECK_BASE.z + 0.06 - 0.1 * wall);
        const L = NECK_BASE.distanceTo(P1) + P1.distanceTo(P2) + P2.distanceTo(P3), thin = Math.sqrt(Math.min(1, 0.95 / Math.max(0.5, L)));
        const br = staticPose ? 0 : 0.006 * Math.sin(TAU * 0.42 * ct - 0.8) * liveT;
        for (let i = 0; i < N_ROWS; i++) {
          const u = i / (N_ROWS - 1), a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
          ptsN[i].set(0, 0, 0).addScaledVector(NECK_BASE, a).addScaledVector(P1, b).addScaledVector(P2, c).addScaledVector(P3, d);
          radN[i] = (lerp(0.1, 0.07, u) * (0.5 + 0.5 * thin) + 0.09 * Math.exp(-((u / 0.22) ** 2)) + br * Math.sin(Math.PI * u)) * (1 - 0.25 * ss(0.85, 1, u)) * lerp(1, skS, u * u);
        }
        for (let i = 1; i < N_ROWS - 2; i++) if (ptsN[i].z < radN[i] + 0.1) funnel(clearStack(ptsN[i], radN[i]), radN[i]);
        kit.keepOutChain(ptsN, (i) => radN[i], N_ROWS - 2, { from: 0, press: perform ? 0.3 : 0 });
        neck.begin(); neck.set(0, ptsN, radN); neck.done();
        if (perform && kit.interior && wall > 0.05) kit.interior.touch(WALL, 0.8 * wall, 0.05);
      }

      // ---- every branch, parents first, in the skull's space; then carried out into the door's
      setA.begin(); setB.begin(); setE.begin(); setC.begin();
      const lowAll = oNow < 0.97;
      born = null;
      for (let k = 0; k < NB; k++) {
        const b = BR[k];
        b.K = KS[b.order];
        b.live = b.order === 1 ? 1 - KS[1] * 0.85 : 1 - b.K;
        poseBranch(b, ct);
        const P = b.P, W = b.W, R = b.R, n = b.rows;
        // a grip: its tip is drawn down to its anchor on the face and held there
        let h = 0;
        if (b.grip >= 0 && b.G > 1e-4) {
          h = g(HOLD[b.grip], ct) * (1 - Khold) * ss(0.9, 1, b.g);
          if (h > 1e-4) {
            v.copy(anchorsR[b.grip]).sub(P[n - 1]).multiplyScalar(h);
            for (let i = 1; i < n; i++) P[i].addScaledVector(v, Math.pow(i / (n - 1), 1.8));
          }
        }
        b.held = h;
        if (b.order === 2 && perform && settle <= 0 && prevT >= 0 && b.gWas < 0.04 && b.g >= 0.04) born = b;
        b.gWas = b.g;
        if (b.G > 1e-4) { collarOf(b); bounds(b, 'P'); apart(b, 'P', k, 0.03 * Sg); }
        if (h > 1e-4) {
          v.copy(anchorsR[b.grip]).sub(P[n - 1]).multiplyScalar(h);
          for (let i = 1; i < n; i++) P[i].addScaledVector(v, Math.pow(i / (n - 1), 6));
        }
        if (b.G > 1e-4) bounds(b, 'P');
        // carried by the skull: the root now, the light end by where the skull was a moment ago, so a turn of the
        // head travels up the rack and the points whip after it. A tine held on the face is not thrown.
        for (let i = 0; i < n; i++) {
          const wl2 = Math.pow(Math.min(0.9, b.u0 + b.du * b.g * (i / (n - 1))), 1.2) * (1 - h);
          // (each row at its own delay: the skull's pose is kept at five times and a row sits between two of them)
          const dl = Math.min(3.999, 4 * wl2 * LAGS[b.i % 3]), k0 = Math.floor(dl), fr = dl - k0;
          W[i].copy(P[i]).applyQuaternion(k0 === 0 ? qS : qK[k0 - 1]).add(k0 === 0 ? Sp : SpK[k0 - 1]);
          if (fr > 1e-4) W[i].lerp(v.copy(P[i]).applyQuaternion(k0 === 3 ? qL : qK[k0]).add(k0 === 3 ? SpL : SpK[k0]), fr);
        }
        if (b.G > 1e-4) {
          // a row past the opening's edge stays in front of the face
          for (let i = 0; i < n; i++) {
            const pi = W[i], m = R[i] + 0.006;
            if (pi.z < m && (Math.abs(pi.x) > w2 + R[i] || Math.abs(pi.y) > h2 + R[i])) pi.z = m;
          }
          // while the skull is in the room or the mouth, the stubs are kept off the walls, the lip and the boards
          // and whatever the late carry and the face have moved is lifted clear again, in the door's space
          bounds(b, 'W'); apart(b, 'W', k, 0.02 * Sg);
          if (lowAll && b.order === 1) {
            // (the stack is cleared at a little under each row's size, so what is left presses on the boards)
            for (let i = 2; i < n; i++) funnel(clearStack(W[i], Math.max(R[i], 0.004) * 0.6), Math.max(R[i], 0.004));
            kit.keepOutChain(W, (i) => Math.max(R[i], 0.004), n, { from: 2, press: perform ? 0.6 : 0 });
          }
        }
        SETS[b.set].set(b.si, W, R);
      }
      setA.done(); setB.done(); setE.done(); setC.done();
      uHard.value = staticPose ? 0 : ss(2.3, 3.0, ct) * (1 - KS[2]);

      // ---- the grips press the boards under them
      for (let k = 0; k < 3; k++) {
        const b = GRIPS[k];
        if (!perform || b.held < 0.9) continue;
        const cl = Math.max(0, g('cl', ct));
        v.copy(anchors[k]); v.z = 0.012 * S * (1 - 0.6 * cl);
        kit.keepOut(v, 0.03 * S, 0.3 + 0.5 * cl);
      }

      // ---- the burrs
      for (let k = 0; k < 2; k++) {
        const b = BR[BEAMS[k]], ds = b.G / (b.rows - 1), f = Math.min(b.rows - 2, (0.05 * skS) / Math.max(ds, 1e-5)), i0 = Math.floor(f);
        v.lerpVectors(b.W[i0], b.W[i0 + 1], f - i0);
        T.subVectors(b.W[i0 + 1], b.W[i0]); if (T.lengthSq() < 1e-12) T.copy(Y); T.normalize();
        q.setFromUnitVectors(Z, T);
        burrs.setMatrixAt(k, m4.compose(v, q, sc.set(0.06 * skS, 0.06 * skS, 0.032 * skS)));
      }
      burrs.instanceMatrix.needsUpdate = true;

      // ---- the shed velvet: strips hung from the cleaned bone, swinging behind what carries them
      if (strips) {
        const shed = staticPose ? 0 : 1 - KS[3];
        for (const st of STRIPS) {
          const b = st.host, f = Math.min(1, (st.u * b.Lf) / Math.max(b.G, 1e-5)) * (b.rows - 1), i0 = Math.min(b.rows - 2, Math.floor(f)), fr = f - i0;
          st.show = b.G > 1e-4 ? clamp01((b.g - st.u) / 0.08) * ss(b.t0 + b.dur * 0.7, b.t0 + b.dur + 0.5, ct) * shed : 0;
          st.a.lerpVectors(b.W[i0], b.W[i0 + 1], fr);
          const th = lerp(b.TH[i0], b.TH[i0 + 1], fr), rh = lerp(b.R[i0], b.R[i0 + 1], fr);
          st.a.y -= (rh * 0.96) / Math.max(0.5, Math.abs(Math.sin(th)));
        }
        if (!staticPose) stripSp.advance(ct, (tt, G) => { for (const st of STRIPS) { const L = st.len * Sg * st.show;
          G[st.i * 3] = st.a.x + 0.16 * L * Math.sin(TAU * 0.5 * tt + st.ph); G[st.i * 3 + 1] = st.a.y - L; G[st.i * 3 + 2] = st.a.z + 0.1 * L * Math.sin(TAU * 0.37 * tt + 2 * st.ph); } });
        strips.begin();
        for (const st of STRIPS) {
          const L = st.len * Sg * st.show, W = st.W, R = st.R;
          st.tip.set(stripSp.x[st.i * 3], stripSp.x[st.i * 3 + 1], stripSp.x[st.i * 3 + 2]).sub(st.a);
          // never longer than it is, never swung above where it hangs from
          if (st.tip.y > -0.3 * L) st.tip.y = -0.3 * L;
          const l = st.tip.length(); if (l > L && l > 1e-6) st.tip.multiplyScalar(L / l);
          for (let i = 0; i < S_ROWS; i++) {
            const u = i / (S_ROWS - 1);
            W[i].copy(st.a).addScaledVector(st.tip, u); W[i].y -= 0.25 * (L - Math.min(l, L)) * 4 * u * (1 - u);
            R[i] = L > 0.01 ? 0.017 * Sg * (1 - 0.55 * u) * Math.min(1, st.show * 3) : 0;
            if (W[i].z < R[i] + 0.006) W[i].z = R[i] + 0.006;
          }
          if (L > 0.01) { bounds(st, 'W'); for (const b of BR) if (b.G > 1e-4) bounds(b, 'W'); }
        }
        // (the branches' boxes are now in the door's space) lift each strip over whatever it hangs across
        for (const st of STRIPS) { if (st.len * Sg * st.show > 0.01) { bounds(st, 'W'); apart(st, 'W', NB, 0.006); } strips.set(st.i, st.W, st.R); }
        strips.done();
      }

      // ---- the eyes. Until the head comes down each looks where it likes; then all of them, at once, at you.
      const pn = perform ? s.pointerNow : null;
      const NE = EYES.length, ix = NE * 3;
      if (!staticPose) {
        eyeSp.advance(ct, (tt, G) => {
          for (let n = 0; n < NE; n++) {
            const j = Math.floor((tt + 0.17 * n) / (0.7 + 0.08 * (n % 3)));
            G[n * 3] = (M.hash(j, 40 + n) - 0.5) * 3.2; G[n * 3 + 1] = (M.hash(j, 60 + n) - 0.3) * 1.8; G[n * 3 + 2] = 0.6 + 2.4 * M.hash(j, 80 + n);
          }
          G[ix] = pn ? pn.x : 0; G[ix + 1] = pn ? pn.y : 0; G[ix + 2] = pn ? Math.max(pn.z, 0) + 0.3 : 1; G[ix + 3] = pn && tt > T_BIG && settle < 0.5 ? 1 : 0;
        });
        lidSp.advance(ct, (tt, G) => {
          for (let n = 0; n < NE; n++) {
            const first = EYES[n].order === 1;
            G[n] = (first ? 1 : clamp01(g('open', tt - EDLY[n] * 6))) * g('lid', tt - EDLY[n]);
          }
        });
      }
      const pw = staticPose ? 0 : clamp01(eyeSp.x[ix + 3]);
      tgt.copy(cam);
      if (pw > 1e-3) tgt.lerp(v.set(eyeSp.x[ix], eyeSp.x[ix + 1], eyeSp.x[ix + 2] + 0.9), pw);
      for (let n = 0; n < NE; n++) {
        const b = EYES[n], e = EH[n], W = b.W, nn = b.rows - 1, eR = b.eRn || 0;
        const shut = b.G <= 1e-4 || eR < 0.004;
        T.subVectors(W[nn], W[nn - 1]); if (T.lengthSq() < 1e-12) T.copy(Z); T.normalize();
        // the socket faces along its club, turned part of the way to the viewer
        w.subVectors(cam, W[nn]).normalize();
        U.copy(T).addScaledVector(w, 0.8).normalize();
        Rt.crossVectors(Y, U); if (Rt.lengthSq() < 1e-8) Rt.set(1, 0, 0); Rt.normalize();
        v.crossVectors(U, Rt);
        q.setFromRotationMatrix(m4.makeBasis(Rt, v, U));
        v.copy(W[nn]).addScaledVector(T, -0.3 * eR);
        e.place(v, q, Math.max(eR, 1e-4));
        if (shut) { e.hide(); continue; }   // hidden, and already where it will open
        let lid, turn;
        if (staticPose || !perform) {
          lid = b.order === 1 ? 0.72 + 0.23 * wl : 0; turn = 1;
          // (the woken gaze fades with the wake, so letting go is not a jump back to the viewer)
          if (Wk) w.set(Math.sin(Wk.yaw * 0.4), Math.sin(Wk.pitch * 0.4), 1).multiplyScalar(2).add(v).lerp(cam, 1 - clamp01(wl)); else w.copy(cam);
        } else {
          lid = lerp(clamp01(lidSp.x[n]), b.order === 1 ? 0.72 : 0, Kshut);
          turn = Math.max(clamp01(g('turn', ct - EDLY[n])), b.order === 1 ? Kt : 0);
          w.set(eyeSp.x[n * 3], eyeSp.x[n * 3 + 1], eyeSp.x[n * 3 + 2]).add(OUT_P).lerp(tgt, turn);
          if (b.order === 1) w.lerp(v.set(0.3 * Math.sin(1.3 * ct + n), -0.1, 0.2), g('room', ct) * (1 - turn));
        }
        e.setLids(lid);
        e.setPupil(perform ? lerp(0.5, 0.22, clamp01(g('turn', ct))) : 0.35);
        e.aim(root.localToWorld(w), staticPose ? 0 : ct, { micro: staticPose ? 0 : liveT });
      }

      // ---- sound
      cueAt.neck.copy(ptsN[6]); cueAt.skull.copy(Sp);
      cueAt.beamL.copy(BR[BEAMS[0]].W[A_ROWS - 1]); cueAt.beamR.copy(BR[BEAMS[1]].W[A_ROWS - 1]);
      cueAt.eye.copy(BR[EYED[0]].W[E_ROWS - 1]); cueAt.eye2.copy(BR[EYED[3]].W[E_ROWS - 1]);
      if (perform && fs < 0.5) {
        // a tine breaking out of the beam cracks
        if (born) { cueAt.tine.copy(born.W[0]); say('tick', { at: 'tine', strength: 0.4, bulk: 0.25, minor: true }); }
        if (prevT >= 0 && settle <= 0) script.cues(frozen ? frozen(prevT) : prevT, ct, say);
        const xK = (a) => prevSettle >= 0 && prevSettle < a && settle >= a;
        if (xK(0.02)) say('wet', { at: 'eye', strength: 0.3, bulk: 0.08 });
        if (xK(0.3)) say('creak', { at: 'beamL', strength: 0.35, bulk: 0.7 });
        if (xK(0.62)) say('creak', { at: 'neck', strength: 0.35, bulk: 0.9 });
        if (xK(0.95)) say('thud', { at: 'skull', strength: 0.3, bulk: 0.8 });
      }
      if (perform) { prevT = t; prevSettle = settle; }
      probe = { ct, AX, S, Sg, o: oNow, Kt, g: BEAMS.map((k) => +BR[k].g.toFixed(3)), held: GRIPS.map((b) => +(b.held || 0).toFixed(2)) };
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
