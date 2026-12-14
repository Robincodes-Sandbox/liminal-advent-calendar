/* Day 20, the hatchling (Decision D200). docs/entities/day20.md has the list and the script.
 *
 * A speckled egg, blunt end up, is drawn out of its door and grows. Something knocks from inside; six
 * chips of the girdle pop out one after another and fall, the cap is struck off and tumbles away, and
 * a long green thing comes up out of the cup: a hooked beak with an egg tooth, five amber eyes (one of
 * them looking somewhere else), and four wings that come out as stubs and are pumped open, uncurling,
 * each on its own clock. It hangs beating out of time, lunges once at the viewer, lets its wings down
 * and goes home. Static: the cup lying tilted on the floor of the room, the thing sunk in it with its
 * eyes over the rim and one part-grown wing poking up through the mouth.
 *
 * Nothing passes through itself, by construction: every rib of a wing lies in the wing's plane and
 * bends only out of it, ribs are rooted at spaced points along the arm with fan angles that grow
 * towards the shoulder (so their in-plane lines diverge), the four wings keep separate sectors, and
 * wings and size are both held down until the body is up out of the cup and out of the door.
 *
 * Two skinned rigs (entities/rig.js): the shell (cup, cap and chips, a rigid piece each) and the flesh
 * (body rod, head and jaw solids, arm and rib rods, a blade of membrane between each two ribs). Eyes
 * from eye.js makeEyes. Four draws. No light at run time. */

import { float, vec3, mix, smoothstep, attribute, positionGeometry, mx_noise_float } from 'three/tsl';
import { makeEyes } from './eye.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const R = 0.2, H = 0.56, TH = 0.012, NC = 48;      // the egg: largest radius, height, shell thickness, columns
const S0 = 0.9;                                     // its size in the room
const INX = 0.14, INZ = -0.62, TILT0 = -0.25;       // where the cup lies, and how far it leans
const RBW = 0.95, BALL_Y = 0.3;                     // the ball the stage keeps in view: the opened wings, centred at the shoulders
const BASE_Y = -0.2;                                // where the body is rooted in the cup
const CHIP_AT = [0, 7, 16, 23, 31, 40, 48];         // the girdle's six chips, by column
const T_OUT = 0.1, T_CAP = 2.35, T_LUNGE = 5.9, T_END = 8.2;
const T_CHIP = [1.55, 1.78, 1.95, 2.07, 2.16, 2.23];
const KNOCKS = [[0.04, 0.16], [1.0, -0.12], [1.35, 0.14], [1.55, -0.1], [1.78, 0.11], [1.95, -0.1], [2.07, 0.1], [2.16, -0.1], [2.23, 0.11]];   // time, how far it is rocked
const NA = 6, NR = 4, NB = 5;                       // segments in an arm, a rib, a membrane panel
// (le, ce: how it opens. Under 1 it runs out to its length first and uncurls late; over 1 it uncurls first)
// the wings: side, shoulder (along the body), arm elevation and length, ribs [knot on the arm, length], fan step, beat
const WINGS = [
  { name: 'wing upper left', sx: -1, at: 0.74, el: 58, len: 0.85, ribs: [[3, 0.74], [2, 0.62], [1, 0.5]], step: 16, per: 1.31, ph: 0.1, amp: 0.36, le: 1.8, ce: 2.4, ch: 'p0' },
  { name: 'wing upper right', sx: 1, at: 0.74, el: 58, len: 0.85, ribs: [[3, 0.74], [2, 0.62], [1, 0.5]], step: 16, per: 1.57, ph: 0.55, amp: 0.1, sweep: 0.14, le: 0.6, ce: 0.55, ch: 'p1' },
  { name: 'wing lower left', sx: -1, at: 0.6, el: -14, len: 0.6, ribs: [[3, 0.5], [2, 0.4]], step: 14, per: 1.13, ph: 0.8, amp: 0.08, curlP: 0.9, le: 0.6, ce: 0.55, ch: 'p2' },
  { name: 'wing lower right', sx: 1, at: 0.6, el: -14, len: 0.6, ribs: [[3, 0.5], [2, 0.4]], step: 14, per: 1.76, ph: 0.3, amp: 0.1, reach: 0.28, le: 1.8, ce: 2.4, ch: 'p3' },
];
// the eyes, in the head's frame: direction from its centre, radius; the last looks somewhere else
const EYES = [[-0.8, 0.12, 0.58, 0.03], [0.8, 0.12, 0.58, 0.03], [0, 0.8, 0.6, 0.022], [-0.62, 0.72, 0.1, 0.017], [0.6, 0.74, 0.15, 0.02]];
// what every channel is in the static form
const ST = { fly: 0, grow: 0, face: 0, rise: 0, lids: 0.55, p0: 0, p1: 0.2, p2: 0, p3: 0, beat: 0, lunge: 0, gape: 0, tilt: 0 };

export default {
  name: 'The egg',
  presentFor: T_END,
  // a replay picks up with the thing already out of its shell
  replayFrom: 3.2,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, blend, tint } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const Qn = () => new THREE.Quaternion();
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
    const wave = (t, per, ph) => Math.sin(TAU * (t / per + ph));
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;
    const D122 = chosen('D122.20');   // nothing holds still
    const D201 = chosen('D201');      // grows to twice its room size
    const D202 = chosen('D202');      // the lunge
    const D203 = chosen('D203');      // five eyes
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);

    /* ---- the egg's surface ---- */
    const prof = (v) => { const ph = Math.PI * v; return [R * Math.sin(ph) * (1 - 0.14 * Math.cos(ph)), -Math.cos(ph) * (H / 2)]; };
    const eggP = (th, v, inset, out) => {
      const [r, y] = prof(v), k = 1 - inset / R, ky = 1 - inset / (H / 2);
      return out.set(r * k * Math.cos(th), y * ky, r * k * Math.sin(th));
    };
    /** the lowest point of the egg, in egg units, when its axis leans by `a` */
    const lowY = (a) => {
      let m = 0;
      const c = Math.cos(a), s = Math.sin(Math.abs(a));
      for (let i = 0; i <= 24; i++) { const [r, y] = prof(i / 24); m = Math.min(m, y * c - r * s); }
      return m;
    };
    const rnd = kit.rng(2020);
    const crackV = [], capV = [], liner = [];
    for (let j = 0; j < NC; j++) {
      crackV.push(0.6 + (j % 2 ? 1 : -1) * rnd.range(0.006, 0.022) + 0.012 * Math.sin(j * 0.52));
      capV.push(0.7 + (j % 2 ? -1 : 1) * rnd.range(0.006, 0.02) + 0.01 * Math.sin(j * 0.37 + 1));
      liner.push(rnd.range(0.008, 0.03));
    }
    const thOf = (j) => (j / NC) * TAU;
    const RIM_Y = prof(0.6)[1] + 0.045;      // the top of the rim and its lining, egg units
    const MOUTH_R = prof(0.6)[0] - TH - 0.004;

    /** One piece of shell between two lines over columns j0..j1: outer face, inner face, rims. */
    function shellPiece(j0, j1, lo, hi, { rows, lowRim = false, highRim = false, sides = false, proud = null, centre }) {
      const P = [], N = [], I = [], U = [];
      const nc = j1 - j0, wrap = nc === NC;
      const p = V(), a = V(), b = V(), c = V(), n = V();
      function grid(nr, ncol, fn, flip, und, seam) {
        const base = P.length / 3, w = ncol + 1;
        for (let i = 0; i <= nr; i++) for (let k = 0; k <= ncol; k++) { fn(i, k, p); P.push(p.x, p.y, p.z); N.push(0, 0, 0); U.push(und); }
        const tri = (i0, i1, i2) => {
          a.fromArray(P, i0 * 3); b.fromArray(P, i1 * 3); c.fromArray(P, i2 * 3);
          n.subVectors(b, a).cross(c.sub(a));
          for (const i of [i0, i1, i2]) { N[i * 3] += n.x; N[i * 3 + 1] += n.y; N[i * 3 + 2] += n.z; }
          I.push(i0, i1, i2);
        };
        for (let i = 0; i < nr; i++) for (let k = 0; k < ncol; k++) {
          const A = base + i * w + k, B = A + 1, C = A + w, D = C + 1;
          if (flip) { tri(A, B, C); tri(B, D, C); } else { tri(A, C, B); tri(B, C, D); }
        }
        if (seam) for (let i = 0; i <= nr; i++) {
          const A = (base + i * w) * 3, B = (base + i * w + ncol) * 3;
          for (let q = 0; q < 3; q++) { const s = N[A + q] + N[B + q]; N[A + q] = s; N[B + q] = s; }
        }
      }
      const L = (j) => (lo ? lo[(j0 + j) % NC] : 0), Hh = (j) => (hi ? hi[(j0 + j) % NC] : 1);
      const inset = proud ? TH + 0.002 : TH;
      grid(rows, nc, (i, k, o) => eggP(thOf(j0 + k), lerp(L(k), Hh(k), i / rows), 0, o), false, 0, wrap);
      grid(rows, nc, (i, k, o) => eggP(thOf(j0 + k), lerp(L(k), Hh(k) + (proud ? proud[(j0 + k) % NC] : 0), i / rows), inset, o), true, 1, wrap);
      if (lowRim) grid(1, nc, (i, k, o) => eggP(thOf(j0 + k), L(k), i ? TH : 0, o), true, 0.6, wrap);
      if (highRim) grid(1, nc, (i, k, o) => eggP(thOf(j0 + k), Hh(k), i ? inset : 0, o), false, 0.6, wrap);
      if (sides) {
        grid(rows, 1, (i, k, o) => eggP(thOf(j0), lerp(L(0), Hh(0), i / rows), k ? TH : 0, o), true, 0.6, false);
        grid(rows, 1, (i, k, o) => eggP(thOf(j1), lerp(L(nc), Hh(nc), i / rows), k ? TH : 0, o), false, 0.6, false);
      }
      for (let i = 0; i < P.length; i += 3) {
        const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
        N[i] /= l; N[i + 1] /= l; N[i + 2] /= l;
        P[i] -= centre.x; P[i + 1] -= centre.y; P[i + 2] -= centre.z;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setIndex(I);
      let q = 0;
      return { g, under: () => U[q++] };
    }

    /* ---- materials ---- */
    const shellHex = blend(PALETTE.bone, PALETTE.amber, 0.14);
    const shellMat = MAT.make('bone', shellHex, { under: tint(PALETTE.bone, 0.35), side: 'double',
      paint: (base) => {
        const und = attribute('under', 'float');
        const big = smoothstep(0.3, 0.42, mx_noise_float(positionGeometry.mul(46)));
        const fine = smoothstep(0.42, 0.5, mx_noise_float(positionGeometry.mul(120).add(7)));
        const cloud = mx_noise_float(positionGeometry.mul(9)).mul(0.5).add(0.5);
        const spot = big.mul(0.8).add(fine.mul(0.5)).clamp(0, 1).mul(float(1).sub(und.mul(4).clamp(0, 1)));
        return mix(base.mul(mix(float(0.9), float(1.06), cloud)), vec3(...new THREE.Color(blend(PALETTE.ink, PALETTE.redDark, 0.45)).toArray()), spot.mul(0.82));
      } });
    const fleshHex = blend(PALETTE.greenDark, PALETTE.ink, 0.22), hornHex = blend(PALETTE.amber, PALETTE.bone, 0.4);
    const flesh = MAT.make('wet', fleshHex, { under: hornHex, side: 'double',
      paint: (base) => {
        const mott = mx_noise_float(positionGeometry.mul(vec3(60, 22, 60))).mul(0.5).add(0.5);
        return base.mul(mix(float(0.72), float(1.14), smoothstep(0.3, 0.7, mott)));
      } });

    /* ---- the shell: cup, cap, six chips ---- */
    const srig = makeRig(kit);
    const O0 = V();
    const bCup = srig.bone('cup', null, [0, 0, 0]);
    { const s = shellPiece(0, NC, null, crackV, { rows: 12, highRim: true, proud: liner, centre: O0 }); srig.solid(bCup, s.g, { under: s.under }); }
    const CAP_C = V(0, prof(0.85)[1], 0);
    const bCap = srig.bone('cap', null, CAP_C.toArray());
    { const s = shellPiece(0, NC, capV, null, { rows: 7, lowRim: true, centre: CAP_C }); srig.solid(bCap, s.g, { under: s.under }); }
    const chips = [];
    for (let i = 0; i < 6; i++) {
      const j0 = CHIP_AT[i], j1 = CHIP_AT[i + 1], c = eggP(thOf((j0 + j1) / 2), 0.65, TH / 2, V());
      const b = srig.bone(`chip${i}`, null, c.toArray());
      const s = shellPiece(j0, j1, crackV, capV, { rows: 2, lowRim: true, highRim: true, sides: true, centre: c });
      srig.solid(b, s.g, { under: s.under });
      const out = V(c.x, 0, c.z).normalize();
      chips.push({ b, c, out, axis: V(rnd.range(-1, 1), rnd.range(-0.4, 0.4), rnd.range(-1, 1)).normalize(), spin: rnd.range(6, 11), kick: rnd.range(0.8, 1.3), up: rnd.range(0.2, 1.0) });
    }
    const shellSkin = srig.build(shellMat);
    root.add(shellSkin);

    /* ---- the flesh: body, head, jaw, wings ---- */
    const rig = makeRig(kit);
    const bodyR = (u) => {
      const K = [[0, 0.06], [0.2, 0.085], [0.45, 0.07], [0.7, 0.052], [1, 0.036]];
      for (let i = 0; i < K.length - 1; i++) if (u <= K[i + 1][0]) { const f = sm((u - K[i][0]) / (K[i + 1][0] - K[i][0])); return lerp(K[i][1], K[i + 1][1], f); }
      return 0.036;
    };
    const bodyRod = rig.rod(8, { radius: bodyR, rings: 3, cap: 'round' });
    const bodyPts = Array.from({ length: 6 }, () => V());

    /** a surface turned about z from a profile [z, r], squashed in y by sy(z) and bent down by hook(z) */
    function latheZ(profile, seg, sy, hook) {
      const P = [], I = [];
      for (let i = 0; i < profile.length; i++) for (let k = 0; k < seg; k++) {
        const [z, r] = profile[i], a = (k / seg) * TAU;
        P.push(r * Math.cos(a), r * Math.sin(a) * sy(z) + hook(z), z);
      }
      for (let i = 0; i < profile.length - 1; i++) for (let k = 0; k < seg; k++) {
        const a = i * seg + k, b = i * seg + ((k + 1) % seg), c = a + seg, d = b + seg;
        I.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    }
    const bHead = rig.bone('head', null, [0, 0, 0]);
    const beakHook = (z) => (z > 0.07 ? -2.5 * (z - 0.07) ** 2 : 0);
    const beakSy = (z) => lerp(0.92, 0.7, clamp01((z - 0.04) / 0.05));
    rig.solid(bHead, latheZ([[-0.085, 0], [-0.08, 0.028], [-0.062, 0.054], [-0.035, 0.073], [0, 0.08], [0.035, 0.07], [0.062, 0.05], [0.085, 0.037], [0.11, 0.028], [0.14, 0.016], [0.16, 0.007], [0.17, 0]], 18, beakSy, beakHook),
      { under: (p) => clamp01((p.z - 0.07) / 0.03) });
    {
      // the egg tooth: a small point on top of the beak near its tip
      const g = new THREE.ConeGeometry(0.007, 0.02, 5);
      g.translate(0, 0.016 * 0.7 + beakHook(0.14) + 0.008, 0.14);
      rig.solid(bHead, g, { under: () => 1 });
    }
    const JAW = V(0, -0.036, 0.05);
    const bJaw = rig.bone('jaw', null, [0, 0, 0]);
    rig.solid(bJaw, latheZ([[-0.012, 0], [0, 0.02], [0.02, 0.026], [0.05, 0.018], [0.075, 0.008], [0.088, 0]], 12, () => 0.42, () => 0), { under: (p) => clamp01((p.z - 0.005) / 0.02) });

    const wings = WINGS.map((w, wi) => {
      const arm = rig.rod(NA, { radius: (u) => lerp(0.017, 0.006, u), rings: 2, side: 6 });
      const armPts = Array.from({ length: NA + 1 }, () => V());
      const ribs = w.ribs.map(([knot, len], i) => ({ knot, len, idx: i + 1, rod: rig.rod(NR, { radius: (u) => lerp(0.0095, 0.004, u), rings: 2, side: 5 }), pts: Array.from({ length: NR + 1 }, () => V()) }));
      // a panel of membrane between each rib and the one before it (the arm first)
      const panels = ribs.map((rb, i) => {
        const prev = i === 0 ? null : ribs[i - 1];
        const xs = [];
        for (let k = rb.knot; k <= (prev ? prev.knot : NA); k++) xs.push(armPts[k]);
        if (prev) for (let k = 1; k <= NR; k++) xs.push(prev.pts[k]);
        return { blade: rig.blade(NB, { length: 1, width: () => 0.1, rows: 10, across: 3, under: (u, v) => 0.1 + 0.22 * u * u + 0.1 * Math.abs(2 * v - 1) }), xs, ys: rb.pts,
          st: Array.from({ length: NB + 1 }, () => V()), ac: Array.from({ length: NB + 1 }, () => V()), half: new Float32Array(NB + 1) };
      });
      return { ...w, wi, upper: w.el > 0, arm, armPts, ribs, panels, O: V(), ex: V(), pump: 0 };
    });
    const skin = rig.build(flesh);
    root.add(skin);

    const eyes = makeEyes(kit, 5, { pupil: 'slit', seed: 20, palette: { skin: fleshHex, sclera: blend(PALETTE.amber, PALETTE.bone, 0.55) } });
    root.add(eyes.group);
    const eyeQ = EYES.map(([x, y, z]) => {
      const d = V(x, y, z).normalize(), ex = V().crossVectors(Y, d).normalize(), ey = V().crossVectors(d, ex);
      return { d, q: Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, d)), reach: 1 / Math.sqrt((d.x / 0.08) ** 2 + (d.y / 0.074) ** 2 + (d.z / 0.085) ** 2) };
    });

    /* ---- the script ---- */
    const lungeBeats = D202 ? [
      { at: T_LUNGE, dur: 0.12, how: 'strike', set: { lunge: 1, gape: 1 }, cue: ['snap', { strength: 0.9, bulk: 0.8 }], cueAt: 0.1 },
      
      { at: T_LUNGE + 0.12, dur: 0.64, how: 'smooth', set: { lunge: 0 } },
      { at: T_LUNGE + 0.3, dur: 0.5, how: 'smooth', set: { gape: 0 } },
    ] : [];
    const script = makeBeats({
      init: { fly: 0, grow: 0, face: 0, rise: -1, lids: 0, p0: 0, p1: 0, p2: 0, p3: 0, beat: 0, lunge: 0, gape: 0, tilt: 0 },
      beats: [
        { at: KNOCKS[0][0], cue: ['thud', { strength: 0.5, bulk: 0.5 }] },
        // drawn out of the door, then it grows
        { at: T_OUT, dur: 1.45, how: 'smooth', set: { fly: 1 }, cue: ['creak', { strength: 0.5, bulk: 0.7 }], cueAt: 0.1 },
        { at: 0.7, cue: ['scrape', { strength: 0.4, bulk: 0.6 }] },
        { at: 0.8, dur: 1.0, how: 'smooth', set: { grow: 1 } },
        { at: 0.9, dur: 1.0, how: 'smooth', set: { face: 1 } },
        { at: KNOCKS[1][0], cue: ['thud', { strength: 0.6, bulk: 0.6 }] },
        { at: KNOCKS[2][0], cue: ['thud', { strength: 0.7, bulk: 0.7 }] },
        // the girdle goes, chip by chip
        ...T_CHIP.map((at, i) => ({ at, cue: [i ? 'tick' : 'crumble', { strength: 0.4 + 0.06 * i, bulk: 0.3, minor: i > 0 }] })),
        // the cap is struck off and the head comes up
        { at: T_CAP - 0.03, dur: 0.22, how: 'strike', set: { rise: 0.35 }, cue: ['snap', { strength: 0.9, bulk: 0.7 }], cueAt: 0.2 },
        { at: T_CAP + 0.21, dur: 0.8, how: 'smooth', set: { rise: 1 } },
        { at: T_CAP + 0.28, cue: ['creak', { strength: 0.5, bulk: 0.5 }] },
        { at: 2.5, dur: 0.3, how: 'smooth', set: { lids: 1 }, cue: ['wet', { strength: 0.4, bulk: 0.4 }], cueAt: 0.1 },
        // the wings are pumped open, each on its own clock
        { at: 2.9, dur: 1.0, how: 'smooth', set: { p0: 0.8 }, cue: ['creak', { strength: 0.4, bulk: 0.5, minor: true }], cueAt: 0.3 },
        { at: 3.9, dur: 0.07, how: 'snap', set: { p0: 1 }, cue: ['snap', { strength: 0.5, bulk: 0.4 }], cueAt: 0.04 },
        { at: 3.05, dur: 1.2, how: 'smooth', set: { p1: 0.8 } },
        { at: 4.25, dur: 0.07, how: 'snap', set: { p1: 1 }, cue: ['snap', { strength: 0.55, bulk: 0.4 }], cueAt: 0.04 },
        { at: 3.45, dur: 0.85, how: 'smooth', set: { p3: 1 }, cue: ['creak', { strength: 0.35, bulk: 0.4, minor: true }], cueAt: 0.4 },
        { at: 3.75, dur: 0.8, how: 'smooth', set: { p2: 1 } },
        { at: 3.5, dur: 0.8, how: 'smooth', set: { beat: 1 } },
        { at: 4.7, dur: 0.12, how: 'smooth', set: { tilt: 1 }, cue: ['tick', { strength: 0.4, bulk: 0.3 }], cueAt: 0.04 },
        ...(D122 ? [] : [{ at: 5.5, hold: 0.35 }]),
        ...lungeBeats,
        // it lets its wings down, sinks and goes home
        { at: 6.25, dur: 0.35, how: 'smooth', set: { tilt: 0 } },
        { at: 6.3, dur: 0.6, how: 'smooth', set: { beat: 0 } },
        { at: 6.3, dur: 0.55, how: 'smooth', set: { p3: 0 }, cue: ['wet', { strength: 0.4, bulk: 0.5 }], cueAt: 0.2 },
        { at: 6.55, dur: 0.55, how: 'smooth', set: { p2: 0 } },
        { at: 6.42, dur: 0.7, how: 'smooth', set: { p0: 0 } },
        { at: 6.7, dur: 0.7, how: 'smooth', set: { p1: ST.p1 } },
        { at: 7.0, dur: 0.7, how: 'smooth', set: { rise: 0, grow: 0 }, cue: ['wet', { strength: 0.35, bulk: 0.4, minor: true }], cueAt: 0.3 },
        { at: 7.0, dur: 0.6, how: 'smooth', set: { lids: ST.lids } },
        { at: 7.0, dur: 0.9, how: 'smooth', set: { face: 0 } },
        { at: 7.3, dur: 0.8, how: 'smooth', set: { fly: 0 }, cue: ['scrape', { strength: 0.4, bulk: 0.6 }], cueAt: 0.45 },
        { at: 8.07, cue: ['thud', { strength: 0.45, bulk: 0.6 }] },
      ],
    });
    const clock = script.holds.length ? M.freeze(script.holds.map(([at, f]) => [at, f, 0])) : (t) => t;

    /* ---- state ---- */
    const IN = V(INX, 0, INZ), OUT = V(0, 0, 2), HOUT = V(0, 0, 2), toCam = V();
    const qa = Qn(), qb = Qn(), qHead = Qn(), qS = Qn(), qi = Qn();
    const B = { P: V(INX, 0, INZ), q: Qn(), S: S0, hang: 0 };
    let SF = S0, K = 1, rep = false, prevT = -1, now = 0;
    const v1 = V(), v2 = V(), v3 = V(), up = V(), fwd = V(), dirv = V(), headC = V(), neck = V(), capP = V();
    const g0 = (ch, ct) => lerp(script.get(ch, ct), ST[ch], K);

    /** where the egg is and how it is turned: a pure function of time (and K) */
    function place(tt, press) {
      const ct = clock(tt), bt = D122 ? tt : ct;
      const fly = g0('fly', ct);
      // the knocks rock it; on the floor it rocks on its own
      let rock = 0;
      for (const [at, a] of KNOCKS) { const d = ct - at; if (d > 0) rock += a * Math.exp(-3.2 * d) * Math.sin(19 * d) * (1 - K); }
      const pre = 1 - sm(clamp01(ct / T_OUT));
      const inRoom = (1 - sm(clamp01(fly / 0.12)));
      const lean = TILT0 * inRoom + 0.05 * (1 - K) * Math.sin(TAU * ct / 0.9);
      const tilt = lean + rock;
      IN.y = floorY - lowY(tilt) * S0 + 0.006;
      stage.route(fly, IN, HOUT, B.P);
      const hang = sm(clamp01((B.P.z - 0.3) / 0.8));
      B.hang = hang;
      B.S = lerp(S0, SF, g0('grow', ct) * hang);
      // over the sill, and by the folded boards close enough to brush them
      B.P.y += 0.09 * sm(clamp01(fly / 0.12)) * (1 - hang);
      if (fly > 0 && fly < 1) { const dz = (B.P.z + 0.1) / 0.3; B.P.x -= 0.4 * Math.exp(-dz * dz) * Math.min(1, 14 * fly, 14 * (1 - fly)); }
      // it never hangs dead still (D122.20)
      B.P.x += 0.05 * hang * wave(bt, 5.3, 0.1); B.P.y += 0.06 * hang * wave(bt, 4.1, 0.4); B.P.z += 0.03 * hang * wave(bt, 6.1, 0.2);
      toCam.subVectors(stage.cam.pos, B.P).normalize();
      // the lunge carries the whole thing at the viewer
      const lun = g0('lunge', ct);
      if (lun > 0) B.P.addScaledVector(toCam, 0.4 * B.S * lun * hang);
      if (B.P.z < 0.6 && fly > 0) kit.keepOut(B.P, 0.21 * B.S, press);
      const yaw = g0('face', ct) * hang * Math.atan2(toCam.x, toCam.z) + 0.12 * hang * wave(bt, 7.3, 0);
      const pitch = 0.6 * rock + 0.04 * hang * wave(bt, 4.7, 0.3) + 0.12 * lun * hang;
      B.q.setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(Z, tilt + 0.05 * hang * wave(bt, 5.9, 0.6))).multiply(qa.setFromAxisAngle(X, pitch));
      return ct;
    }
    /** a point of the egg's frame in the door's */
    const toDoor = (x, y, z, out) => out.set(x, y, z).multiplyScalar(B.S).applyQuaternion(B.q).add(B.P);

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: B.P });
    }

    const follow = kit.follow({ hold: 0.4, cut: 0.8, rate: 1.1 });
    let woke = null, lastWoke = null;
    const CP = [[0, -0.2, 0], [0.17, -0.05, 0], [-0.17, -0.05, 0]];
    // the collar: the stretch of the arm its ribs leave from, where their skins meet as a branch's does
    const collarOf = (w) => { const a = w.armPts[1], b = w.armPts[4]; return [a.x, a.y, a.z, b.x, b.y, b.z, 0.05 * B.S + 0.08 * a.distanceTo(b) * 2]; };
    const rodPts = (rod, pts, shown = 1) => pts.map((p, c) => [p.x, p.y, p.z, shown * rod.frameAt(c / (pts.length - 1)).r]);
    // (for the motion lab: what is still shut inside the shell is not seen, and the wings hang from the body, so
    // they are measured in its frame)
    let inShell = 0;
    const bodyFrame = () => [B.q.x, B.q.y, B.q.z, B.q.w];
    root.userData.parts = [
      { name: 'shell', objects: [shellSkin], probe: () => CP.map((p) => { toDoor(p[0], p[1], p[2], v1); return [v1.x, v1.y, v1.z, 0.02 * B.S]; }) },
      // (the body is a trunk, three probes: the wings leave its side and are not scored for running beside it)
      { name: 'body', group: 'thing', objects: [skin], probe: () => [0, 3, 5].map((c) => { const p = bodyPts[c]; return [p.x, p.y, p.z, (inShell ? 0 : 1) * bodyR(c / 5) * B.S]; }) },
      { name: 'head', group: 'thing', objects: [skin, eyes.group], probe: () => [[headC.x, headC.y, headC.z, (inShell ? 0 : 1) * 0.08 * B.S]] },
      ...wings.map((w) => ({ name: w.name, group: w.name, objects: [skin], frame: bodyFrame, probe: () => rodPts(w.arm, w.armPts, w.pump > 0.03 ? 1 : 0) })),
    ];
    root.userData.chains = () => wings.flatMap((w) => [
      { name: `${w.name} arm`, collar: collarOf(w), pts: rodPts(w.arm, w.armPts) },
      ...w.ribs.map((rb) => ({ name: `${w.name} rib ${rb.idx}`, collar: collarOf(w), pts: rodPts(rb.rod, rb.pts) })),
    ]);
    let probe = {};
    root.userData.probe = () => probe;

    const hide = (b) => { b.position.copy(B.P); b.scale.setScalar(1e-4); };
    /** a loose piece under gravity and drag, `d` seconds after it let go: offset in door units */
    const fall = (d, vx, vy, vz, out) => {
      const k = 1.2, e = (1 - Math.exp(-k * d)) / k, vt = 5.8;
      return out.set(vx * e, vy * e - vt * (d - e), vz * e);
    };

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        K = staticPose ? 1 : Math.max(sm(clamp01(s.settle || 0)), fs);
        const live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
        const t = staticPose ? 0 : s.t, wt = s.t || 0;
        const sounding = !staticPose && !woke && fs < 0.5 && (s.settle || 0) < 1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        if (!staticPose) { if (fs > 0) rep = true; else if (t < 1) rep = false; }
        now = t;
        if (t < prevT) prevT = -1;
        stage.view();

        // ---- where it may hang and how large (D201)
        const SBIG = D201 ? 2.0 : 1.3;
        stage.toward(stage.cam.pos.length() - (RBW * SBIG + 0.3), OUT);
        stage.safe(OUT, RBW * SBIG, OUT);
        SF = Math.max(S0, Math.min(SBIG, stage.maxScale(OUT, RBW)) * stage.fitView(OUT, RBW));
        HOUT.set(OUT.x, OUT.y - BALL_Y * SF, OUT.z);

        // ---- the egg
        const ct = place(t, presenting ? 0.7 : 0);
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const bt = D122 ? t : ct;
        const g = (ch) => g0(ch, ct);
        const S = B.S, hang = B.hang;
        up.copy(Y).applyQuaternion(B.q); fwd.copy(Z).applyQuaternion(B.q);
        bCup.position.copy(B.P); bCup.quaternion.copy(B.q); bCup.scale.setScalar(S);

        // ---- the loose shell: on the egg until its time, then falling; gone from the static form and a replay
        const loose = !staticPose && !rep && K < 1;
        for (let i = 0; i < 6; i++) {
          const c = chips[i], d = ct - T_CHIP[i];
          if (!loose || d > 2.2) { hide(c.b); continue; }
          toDoor(c.c.x, c.c.y, c.c.z, c.b.position); c.b.quaternion.copy(B.q); c.b.scale.setScalar(S);
          if (d > 0) {
            v1.copy(c.out).applyQuaternion(B.q);
            c.b.position.add(fall(d, v1.x * 1.5 * c.kick, c.up, v1.z * 1.5 * c.kick + 0.5, v2));
            c.b.quaternion.premultiply(qa.setFromAxisAngle(c.axis, c.spin * d));
          }
        }
        {
          const d = ct - T_CAP;
          if (!loose || d > 2.2) hide(bCap);
          else {
            toDoor(CAP_C.x, CAP_C.y, CAP_C.z, bCap.position); bCap.quaternion.copy(B.q); bCap.scale.setScalar(S);
            if (d > 0) {
              bCap.position.add(fall(d, -2.4, 3.2, 2.4, v2));
              bCap.quaternion.premultiply(qa.setFromAxisAngle(v1.set(0.5, 0, 0.85).normalize(), 6.5 * d));
            }
          }
          capP.copy(bCap.position);
        }

        // ---- the body: rooted in the cup, stretching as it rises; straight up through the mouth, free above it
        const riseAt = (d) => Math.min(g0('rise', d ? clock(t - d) : ct), 0.3 + 0.7 * hang) + (Wk ? 0.3 * wl : 0);
        const rise = riseAt(0);
        const lun = g('lunge') * hang;
        const neckOf = (r) => (r < 0 ? 0.12 + 0.12 * r : 0.12 + 0.49 * r);
        const life = Math.max(live, wl), lt = Wk ? wt : bt;
        let len = 0;
        for (let k = 0; k < 6; k++) {
          // (the rise and the lunge arrive late up the neck)
          const u = k / 5, y = lerp(BASE_Y, neckOf(riseAt(0.14 * u)), u), lunU = g0('lunge', clock(t - 0.1 * u)) * hang;
          const free = clamp01((y - RIM_Y - 0.03) / 0.35), f2 = free * free;
          const arch = 0.05 * Math.max(0, rise) * Math.sin(Math.PI * u) * clamp01((y - RIM_Y) / 0.2);
          const lu = lt - 0.3 * u;
          const swx = 0.045 * life * wave(lu, 3.1, 0.2) + (Wk ? 0.05 * Wk.yaw * wl : 0), swz = 0.03 * life * wave(lu, 3.9, 0.6);
          toDoor(swx * f2, y, swz * f2 - arch + (0.05 * Math.max(0, rise) + 0.3 * lunU) * f2 * u, bodyPts[k]);
          if (k) len += bodyPts[k].distanceTo(bodyPts[k - 1]);
        }
        const stretch = Math.max(0.6, Math.min(2.4, len / (0.45 * S)));
        const breath = 1 + 0.03 * life * wave(lt, 2.7, 0);
        bodyRod.set(bodyPts, { girth: (u) => (S * (u < 0.6 ? breath : 1)) / Math.sqrt(stretch) });
        neck.copy(bodyPts[5]);

        // ---- the head: on the viewer, tipped over by the script, turned to the pointer when woken
        const tip = g('tilt');
        const hy = 0.18 * life * wave(lt, 4.3, 0.1) + (Wk ? 0.7 * Wk.yaw * wl : 0);
        const hp = 0.1 - 0.25 * Math.max(0, rise) * hang + 0.08 * life * wave(lt, 3.3, 0.5) - 0.3 * lun - (Wk ? 0.5 * Wk.pitch * wl : 0);
        qHead.copy(B.q).multiply(qa.setFromAxisAngle(Y, hy)).multiply(qa.setFromAxisAngle(X, hp)).multiply(qa.setFromAxisAngle(Z, 0.5 * tip));
        headC.copy(neck).addScaledVector(v1.set(0, 0.05, 0.01).applyQuaternion(qHead), S);
        bHead.position.copy(headC); bHead.quaternion.copy(qHead); bHead.scale.setScalar(S);
        bJaw.position.copy(JAW).multiplyScalar(S).applyQuaternion(qHead).add(headC);
        bJaw.quaternion.copy(qHead).multiply(qa.setFromAxisAngle(X, 0.03 + 0.75 * g('gape') + 0.05 * life * Math.max(0, wave(lt, 2.7, 0.3))));
        bJaw.scale.setScalar(S);

        // ---- the wings
        for (const w of wings) {
          // how far it is pumped: held down until the shoulders are clear of the cup and the egg of the door
          let pu = g(w.ch);
          if (w.upper) pu = Math.min(pu, 0.2 + 0.8 * Math.min(hang, sm(clamp01((rise - 0.35) / 0.4))));
          else pu *= Math.min(hang, sm(clamp01((rise - 0.7) / 0.3)));
          w.pump = pu;
          const fr = bodyRod.frameAt(w.at);
          w.ex.copy(X).applyQuaternion(B.q).multiplyScalar(w.sx);
          w.O.copy(fr.p).addScaledVector(w.ex, 0.03 * S);
          // (a wing that runs out long before it uncurls is hooked by less than a quarter turn, so its tip never comes back on its ribs)
          const curl = (w.le < 1 ? 1.5 : 3.1) * Math.pow(1 - pu, w.ce), open = sm(clamp01(pu * 1.25));
          const wk = Wk && w.wi === 1 ? 0.07 * wl * wave(wt, 3.4, 0) : 0;
          // the out-of-plane angle at `delay` seconds down the wing: the beat arrives late, the lunge later
          const theta = (delay, uc) => {
            const ctl = clock(t - delay), btl = D122 ? t - delay : ctl;
            const beat = g0('beat', ctl) * pu;
            return 0.1 * open + beat * w.amp * (wave(btl, w.per, w.ph) + 0.35 * wave(btl, w.per * 0.61, w.ph + 0.3) * uc)
              + (w.curlP ? w.curlP * beat * (0.5 + 0.5 * wave(btl, w.per * 1.1, w.ph)) * uc * uc : 0)
              + (D202 ? 0.85 * g0('lunge', clock(t - delay - 0.03 * w.wi)) * pu : 0) + curl * uc * uc + wk * uc;
          };
          const run = (pts, n, L, el, th) => {
            dirv.copy(w.ex).multiplyScalar(Math.cos(el)).addScaledVector(up, Math.sin(el));
            for (let k = 0; k < n; k++) {
              const a = th((k + 0.5) / n);
              pts[k + 1].copy(pts[k]).addScaledVector(dirv, (Math.cos(a) * L) / n).addScaledVector(fwd, (Math.sin(a) * L) / n);
            }
          };
          const beat0 = g('beat') * pu;
          const el = w.el * DEG + (w.sweep ? w.sweep * beat0 * wave(bt, w.per * 1.3, w.ph) : 0);
          const reach = 1 - (w.reach ? w.reach * beat0 * (0.5 + 0.5 * wave(bt, w.per * 0.9, w.ph)) : 0);
          const La = w.len * (0.08 + 0.92 * Math.pow(pu, w.le)) * S * reach;
          w.armPts[0].copy(w.O);
          run(w.armPts, NA, La, el, (u) => theta(0.32 * u, u));
          w.arm.set(w.armPts, { girth: () => S * (0.45 + 0.55 * pu) });
          for (const rb of w.ribs) {
            const uk = rb.knot / NA, own = sm(clamp01(pu * 1.25 - 0.08 * rb.idx));
            const fan = rb.idx * lerp(9, w.step, own) * DEG * (w.upper ? 1 : 1);
            rb.pts[0].copy(w.armPts[rb.knot]);
            run(rb.pts, NR, rb.len * (0.04 + 0.96 * Math.pow(pu, 1.6 * w.le)) * S * reach, el - fan, (u) => theta(0.32 * uk + 0.05 * rb.idx + 0.3 * u, uk + (1 - uk) * u));
            rb.rod.set(rb.pts, { girth: () => S * (0.45 + 0.55 * pu) });
          }
          for (const p of w.panels) {
            const nx = p.xs.length - 1;
            for (let k = 0; k <= NB; k++) {
              const fx = 0.9 * (k / NB) * nx, ix = Math.min(nx - 1, Math.floor(fx)), fy = 0.9 * (k / NB) * NR, iy = Math.min(NR - 1, Math.floor(fy));
              v1.copy(p.xs[ix]).lerp(p.xs[ix + 1], fx - ix);
              v2.copy(p.ys[iy]).lerp(p.ys[iy + 1], fy - iy);
              p.st[k].addVectors(v1, v2).multiplyScalar(0.5);
              p.ac[k].subVectors(v2, v1);
              p.half[k] = p.ac[k].length() / 2;
              if (p.half[k] > 1e-6) p.ac[k].divideScalar(p.half[k] * 2);
            }
            p.ac[0].copy(p.ac[1]);
            p.blade.set(p.st, p.ac, (k) => Math.max(0.002, (k === 0 ? 0.3 * p.half[1] : 0.5 * (p.half[k] + p.half[k + 1])) / 0.1));
          }
        }
        inShell = loose && ct < T_CAP ? 1 : 0;
        rig.update();
        srig.update();

        // ---- the eyes: on the viewer, one of them somewhere else; the gaze eases to straight ahead as it settles
        const lids = Math.min(1, g('lids') + 0.4 * wl), aimW = Math.max(live, wl);
        for (let i = 0; i < 5; i++) {
          const e = eyes.at(i), E = EYES[i], Q = eyeQ[i];
          if (i > 1 && !D203) { e.hide(); continue; }
          v1.copy(Q.d).multiplyScalar((Q.reach - 0.5 * E[3]) * S).applyQuaternion(qHead).add(headC);
          qS.copy(qHead).multiply(Q.q);
          e.place(v1, qS, E[3] * S);
          e.setLids(lids * (i === 4 ? 0.8 : 1));
          e.setPupil(0.35 + 0.4 * g('lunge') + 0.3 * wl);
          if (i === 4) { e.setGaze(0.45 + 0.25 * aimW * wave(lt, 5.1, 0.3), 0.25 + 0.15 * aimW * wave(lt, 3.7, 0.1)); continue; }
          if (Wk) v2.set(Wk.yaw * 2, Wk.pitch * 2, 1.5).add(headC); else v2.copy(stage.cam.pos);
          v2.sub(v1).applyQuaternion(qi.copy(qS).invert());
          const yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(v2.x, v2.z))), pitch = Math.max(-0.55, Math.min(0.55, Math.atan2(v2.y, Math.hypot(v2.x, v2.z))));
          e.setGaze(yaw * aimW + 0.01 * aimW * M.fixate(lt, 20 + i), pitch * aimW + 0.008 * aimW * M.fixate(lt, 31 + i));
        }

        // ---- contact with the room and sound
        if (presenting && kit.interior) {
          for (const [at] of KNOCKS) if (ct >= at && ct < at + 0.08 && B.P.z < 0) kit.interior.touch(B.P, 0.8, 0.25 * S);
          const fly = g('fly');
          if (fly > 0 && fly < 1 && B.P.z < -0.05) kit.interior.touch(B.P, 0.5, 0.25 * S);
          if (ct >= 8.05 && ct < 8.15) kit.interior.touch(B.P, 0.8, 0.25 * S);
        }
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        probe = { ct, SF, S, K, rise, p: [B.P.x, B.P.y, B.P.z], out: [OUT.x, OUT.y, OUT.z], hang, pump: wings.map((w) => w.pump), cap: [capP.x, capP.y, capP.z] };
      },
      look(s) {
        const a = follow.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
