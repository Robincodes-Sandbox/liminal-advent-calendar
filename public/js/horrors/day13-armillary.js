/* Day 13: the armillary. Robin, 5 Dec: "really metallic ... biblical angel, that level of terror"; 6 Dec
 * (note 162956): "13, I think we rework 13. The concept's good", and of the whole calendar "I think there's
 * just too many eyeballs in all of this". So the wheels within wheels stay and the eyes go: four heavy
 * bronze bands, each hung in the next on a pair of pins at right angles to the last, a spoked steel rotor
 * spinning in the innermost, and two toothed steel razors folded flat against the bands. It stands in the
 * room on a turned stand, every band in one plane facing the door, like a target.
 *
 * When the door opens it rocks in its cup, the second band unlocks with a crack and the core looks round
 * the room while the frame turns about it (a gimbal: the outer bands may turn any way and the core keeps
 * its aim). It lifts off the stand, shoulders the folded boards, lunges out of the door and grows in three
 * cuts, the outer band first and the inner ones a beat behind. The razors flick upright and spin. Out of
 * the door the frame tips towards the viewer and turns, slow and even, and the second band tips the other
 * way while the core looks across the calendar and up at it; then the outer bands whirl about the core,
 * which holds its aim on them. At the height of the whirl everything locks flat in one cut, facing
 * the viewer, and the boss in the hub opens: it was an eye (decision D61: one eye where there were 113). It
 * holds dead still; then each band cracks larger in turn, from the eye outwards, and the frame begins to
 * turn again while it looms and the eye stays on them. The eye shuts, it shrinks, is snatched back through
 * the door and drops dead into its cup.
 * How it moves is two things only: slow, even turning (weight) and cuts of three frames or fewer (the
 * snaps). Nothing eases to a stop except the turns.
 * Motion: docs/MOTION.md. Spec: docs/entities/day13.md.
 * Static form: on its stand, the four bands concentric in one upright plane facing the door, razors
 * folded flat, rotor still, the eye shut.
 * Woken by the pointer: the second band tips, the core turns towards the pointer and the eye opens a slit.
 * Replay (HORROR-CONTRACT.md, "Replay"): from 0.12 s, where it has barely begun to rock.
 *
 * Built on the entity system: one beat script for every move and cue (entities/beats.js) on a clock that
 * freezes for the dead stop; one rig and one skin for the bands, pins, rotor, razors and stand
 * (entities/rig.js, rigid solids on flat bones); one spring for the core's aim (entities/spring.js); the
 * stage for where and how large it may be out of the door (entities/stage.js). The gimbal is solved, not
 * keyed: the two outer angles are scripted and the two inner ones are whatever points the core where it is
 * looking. Decisions: D60 (this or the old gimbal), D61 (one eye or none), D62 (size), D10 (the rotor and
 * the razors are exempt from the motion checks, still checked for clipping). No light at run time. */

import { makeEye } from './eye.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings } from '../entities/spring.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2, HALF_PI = Math.PI / 2;
// The bands, in wheel units: radius of the centre line, radial thickness, width along the axis. Their
// shells (inner corner to outer corner) do not overlap, so no band can meet another at any angle.
const BANDS = [
  { R: 0.43, th: 0.045, w: 0.07 },
  { R: 0.345, th: 0.04, w: 0.06 },
  { R: 0.27, th: 0.035, w: 0.055 },
  { R: 0.2, th: 0.03, w: 0.05 },
];
// The razors: which band carries each, radius, half-width, tooth height and count, how far it stands off
// the band's plane (clear of the pins). Each lives in the gap between its band and the next one in.
const RAZORS = [
  { host: 0, R: 0.385, w: 0.005, tooth: 0.012, teeth: 7, off: 0.02, rate: 3.0 },
  { host: 2, R: 0.234, w: 0.004, tooth: 0.01, teeth: 5, off: 0.02, rate: -2.6 },
];
const STUB = 0.4825;              // the spindle ends on the outer band reach this far from the centre
const RB = 0.49;                  // the whole wheel fits in a ball of this radius, in wheel units
const S0 = 0.62;                  // its size on the stand
const REST = [-0.02, -0.05, -0.6];
const LIFT = 0.07;                // how far it lifts off the cup before it moves
const EYE_R = 0.05, EYE_Z = 0.03;
const W0 = 1.0, WR = 2.2;         // revolutions a second: the outer band's whirl, the rotor
const SLOW = 0.35;                // the frame's slow turn before the whirl, as a share of the whirl's rate
const RIPPLE = 1 / 30;            // each band grows this long after the one outside it
// the script's times (seconds on the frozen clock)
const UNLOCK = 0.3, CREEP = 0.9, LUNGE = 1.35, G1 = 1.75, G2 = 2.05, G3 = 2.35, WHIRL = 4.2;
const STOP = 5.6, HOLD = 5.66, HOLD_T = 0.42, SHUT = 6.32, BACK = 6.52, DROP = 7.02;
const CUT = 0.05;                 // a cut: three frames, most of it in the first
const TIP = 0.5;                  // how far the whirl's axis leans towards the viewer, radians

export default {
  name: 'The armillary',
  presentFor: DROP + HOLD_T + 0.03,
  replayFrom: 0.12,

  build(kit) {
    const { THREE, clamp01, lerp, cavity } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const wave = (t, per, ph) => Math.sin(TAU * (t / per + ph));
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;
    const D61 = chosen('D61'), D62 = chosen('D62'), D10 = chosen('D10');
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    // burnished bronze, engraved (the print darkens a groove round each band's rim and a ring of degree
    // marks on its faces); `under` marks the steel: 1 on the razors and the rotor, part way on the pins
    const metal = MAT.make('metal', '#B08A4E', { rough: 0.28, print: 'grid', printScale: 1, under: '#C9CED6' });

    /* ---- geometry: everything is a rigid solid on its own bone ---- */
    const plain = (g) => {                 // no print: every uv in the middle of a cell
      const n = g.attributes.position.count, uv = new Float32Array(n * 2).fill(0.5);
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      return g;
    };
    /** A band: a ring of rectangular section with its corners cut, hard-edged (each face has its own
     *  normals). `ticks` degree marks round each flat face and one groove round the outer face. */
    function band(R, th, w, { seg = 96, ticks = 0, z0 = 0 } = {}) {
      const c = Math.min(th, w) * 0.22, a = R - th / 2, b = R + th / 2, h = w / 2;
      const prof = [[b, -h + c], [b, h - c], [b - c, h], [a + c, h], [a, h - c], [a, -h + c], [a + c, -h], [b - c, -h]];
      const pos = [], nor = [], uv = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const th2 = (i / seg) * TAU, cs = Math.cos(th2), sn = Math.sin(th2);
        for (let k = 0; k < 8; k++) {
          const p = prof[k], q = prof[(k + 1) % 8];
          let nr = q[1] - p[1], nz = -(q[0] - p[0]);
          const l = Math.hypot(nr, nz); nr /= l; nz /= l;
          for (let e = 0; e < 2; e++) {
            const pt = e ? q : p;
            pos.push(pt[0] * cs, pt[0] * sn, pt[1] + z0); nor.push(nr * cs, nr * sn, nz);
            if (ticks && (k === 2 || k === 6)) uv.push((i / seg) * ticks, 0.5);
            else if (ticks && k === 0) uv.push(0.5, e ? 0.25 : -0.25);
            else uv.push(0.5, 0.5);
          }
        }
      }
      const va = V(0, 0, 0), vb = V(0, 0, 0), vc = V(0, 0, 0), fn = V(0, 0, 0);
      const at = (i, o) => o.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      for (let i = 0; i < seg; i++) for (let k = 0; k < 8; k++) {
        const A = i * 16 + 2 * k, B = A + 1, C = A + 16, D = B + 16;
        for (const tri of [[A, C, B], [B, C, D]]) {
          at(tri[0], va); at(tri[1], vb); at(tri[2], vc);
          fn.subVectors(vb, va).cross(vc.sub(va));
          const out = fn.x * nor[tri[0] * 3] + fn.y * nor[tri[0] * 3 + 1] + fn.z * nor[tri[0] * 3 + 2];
          if (out >= 0) idx.push(tri[0], tri[1], tri[2]); else idx.push(tri[0], tri[2], tri[1]);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g;
    }
    /** A razor: a thin double-edged annulus, the outer edge running out into hooked teeth; flat-faced. */
    function razor(b, seg = 200) {
      const pos = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * TAU, f = ((i / seg) * b.teeth) % 1;
        const rTip = b.R + b.w + b.tooth * f ** 1.6, rIn = b.R - b.w, rMid = b.R - 0.2 * b.w, sp = 0.0022;
        const c = Math.cos(th), s = Math.sin(th);
        pos.push(rIn * c, rIn * s, 0, rMid * c, rMid * s, sp, rTip * c, rTip * s, 0, rMid * c, rMid * s, -sp);
        if (i < seg) for (let k = 0; k < 4; k++) {
          const a = i * 4 + k, b2 = i * 4 + ((k + 1) % 4), c2 = a + 4, d2 = b2 + 4;
          idx.push(a, c2, b2, b2, c2, d2);
        }
      }
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g = g.toNonIndexed(); g.computeVertexNormals();
      return plain(g);
    }
    /** A cylinder from radius a to b out along the x or y axis, on the + or - side. */
    function along(axis, sg, a, b, r0, r1 = r0, sides = 10) {
      const g = plain(new THREE.CylinderGeometry(r1, r0, b - a, sides));
      g.translate(0, (a + b) / 2, 0);
      if (sg < 0) g.rotateZ(Math.PI);
      if (axis === 'x') g.rotateZ(-HALF_PI);
      return g;
    }
    /** The pair of pins a band hangs the next one in on, with a collar in the gap and a boss outside. */
    function pins(axis, inner, outer) {
      const out = [];
      for (const sg of [1, -1]) {
        out.push(along(axis, sg, inner.R, outer.R + outer.th / 2 + 0.002, 0.011));
        out.push(along(axis, sg, inner.R + inner.th / 2 + 0.003, outer.R - outer.th / 2 - 0.003, 0.015, 0.015, 8));
        out.push(along(axis, sg, outer.R + outer.th / 2, outer.R + outer.th / 2 + 0.008, 0.021, 0.016, 8));
      }
      return out;
    }

    const rig = makeRig(kit);
    const bone = {};
    for (const n of ['r0', 'r1', 'r2', 'r3', 'rotor', 'rzA', 'rzB', 'stand']) bone[n] = rig.bone(n, null);
    const steel = { under: () => 1 }, pale = { under: () => 0.55 };
    // the outer band: studs round its rim, a spindle end top and bottom (the bottom one sits in the cup)
    rig.solid(bone.r0, band(BANDS[0].R, BANDS[0].th, BANDS[0].w, { ticks: 36 }));
    for (let k = 0; k < 12; k++) {
      const g = plain(new THREE.CylinderGeometry(0.007, 0.013, 0.014, 4));
      g.translate(0, BANDS[0].R + BANDS[0].th / 2 + 0.007, 0); g.rotateZ(((15 + 30 * k) * Math.PI) / 180 - HALF_PI);
      rig.solid(bone.r0, g);
    }
    for (const sg of [1, -1]) rig.solid(bone.r0, along('y', sg, BANDS[0].R + BANDS[0].th / 2 - 0.002, STUB, 0.017, 0.011, 8));
    for (const g of pins('x', BANDS[1], BANDS[0])) rig.solid(bone.r0, g, pale);
    rig.solid(bone.r1, band(BANDS[1].R, BANDS[1].th, BANDS[1].w, { ticks: 24 }));
    for (const g of pins('y', BANDS[2], BANDS[1])) rig.solid(bone.r1, g, pale);
    rig.solid(bone.r2, band(BANDS[2].R, BANDS[2].th, BANDS[2].w, { ticks: 24 }));
    for (const g of pins('x', BANDS[3], BANDS[2])) rig.solid(bone.r2, g, pale);
    // the core: the inner band, a bar across it behind the rotor, the axle's housing and the socket
    rig.solid(bone.r3, band(BANDS[3].R, BANDS[3].th, BANDS[3].w, { ticks: 12 }));
    { const g = plain(new THREE.BoxGeometry(0.03, 2 * (BANDS[3].R - BANDS[3].th / 2 + 0.004), 0.014)); g.translate(0, 0, -0.032); rig.solid(bone.r3, g); }
    { const g = plain(new THREE.CylinderGeometry(0.058, 0.058, 0.051, 16)); g.rotateX(HALF_PI); g.translate(0, 0, -0.0135); rig.solid(bone.r3, g); }
    rig.solid(bone.r3, band(0.062, 0.01, 0.016, { seg: 32, z0: 0.016 }), pale);
    if (!D61) { const g = plain(new THREE.SphereGeometry(EYE_R, 20, 12)); g.scale(1, 1, 0.55); g.translate(0, 0, 0.014); rig.solid(bone.r3, g); }
    // the rotor: a rim, six spokes and a hub ring that turns round the housing
    rig.solid(bone.rotor, band(0.15, 0.02, 0.03, { seg: 64 }), steel);
    rig.solid(bone.rotor, band(0.078, 0.016, 0.03, { seg: 32 }), steel);
    for (let k = 0; k < 6; k++) {
      const g = plain(new THREE.BoxGeometry(0.058, 0.014, 0.012)); g.translate(0.113, 0, 0); g.rotateZ((k * Math.PI) / 3);
      rig.solid(bone.rotor, g, steel);
    }
    rig.solid(bone.rzA, razor(RAZORS[0]), steel);
    rig.solid(bone.rzB, razor(RAZORS[1]), steel);
    // the stand, in door units, where it stays: a foot, a stem and a shallow cup
    const CUP = V(REST[0], REST[1] - STUB * S0, REST[2]);
    {
      const H = CUP.y - (floorY + 0.002) + 0.012;
      const pr = [[0, 0], [0.11, 0], [0.11, 0.012], [0.085, 0.022], [0.032, 0.036], [0.018, 0.052], [0.018, H - 0.05], [0.03, H - 0.036],
        [0.05, H - 0.018], [0.056, H], [0.046, H], [0.03, H - 0.01], [0, H - 0.014]].map(([r, y]) => new THREE.Vector2(r, y));
      const g = plain(new THREE.LatheGeometry(pr, 24)); g.translate(CUP.x, floorY + 0.002, CUP.z);
      rig.solid(bone.stand, g);
    }
    const skin = rig.build(metal);
    root.add(skin);

    // the eye in the hub (decision D61). Shut, its lids are dark bronze and it reads as a boss
    const eye = D61 ? makeEye(kit, { radius: EYE_R, pupil: 'round', seed: 13, membrane: false, palette: { skin: '#6E5A3A' } }) : null;
    if (eye) { eye.group.matrixAutoUpdate = false; root.add(eye.group); }

    /* ---- the script: every move and every cue, on a clock that freezes for the dead stop ---- */
    const look = (at, yaw, pitch) => ({ at, dur: 0.02, how: 'cut', set: { yaw, pitch } });
    const tick = (at, k = 0.3) => ({ at, cue: ['tick', { strength: k, bulk: 0.15, minor: true }] });
    const script = makeBeats({
      init: { rock: 0, lift: 0, fly: 0, shove: 0, face: 0, grow: 0, shrink: 0, turn: 0, a1: 0, yaw: 0, pitch: 0, w0: 0, wr: 0, wz: 0,
        foldA: 0, foldB: 0, lock: 0, eye: 0, dil: 0, jolt: 0, near: 0, b0: 0, b1: 0, tip: 0 },
      beats: [
        // in the cup: it starts to rock, the core looks round, the second band unlocks, the rotor spins up
        { at: 0, dur: 0.25, how: 'lunge', set: { rock: 1 } },
        look(0.02, -0.5, 0.12),
        { at: UNLOCK, dur: CUT, how: 'lunge', set: { a1: 0.5 }, cue: ['creak', { strength: 0.5, bulk: 0.5 }] },
        { at: 0.36, dur: 0.5, how: 'jhk', set: { turn: 0.5 } },
        { at: 0.4, dur: 0.7, how: 'strike', set: { wr: 1 } },
        tick(0.46, 0.25), tick(0.62, 0.3), tick(0.74, 0.35),
        { at: 0.55, dur: 0.4, how: 'smooth', set: { lift: 1, rock: 0 } },
        look(0.62, 0.35, -0.05),
        // to the door, shouldering the folded boards, and out
        { at: CREEP, dur: LUNGE - CREEP, how: 'creep', set: { fly: 0.2 } },
        { at: 0.95, dur: 0.2, how: 'smooth', set: { shove: 1 }, cue: ['creak', { strength: 0.4, bulk: 0.4, minor: true }], cueAt: 0.1 },
        { at: 1.15, dur: 0.2, how: 'smooth', set: { shove: 0 } },
        { at: LUNGE, dur: 0.4, how: 'lunge', set: { fly: 1 }, cue: ['thud', { strength: 0.6, bulk: 0.6 }] },
        { at: LUNGE, dur: 0.4, how: 'smooth', set: { face: 1 } },
        look(1.4, 0, 0),
        // out of the door the frame tips towards the viewer and begins to turn, slow and even, and does not
        // stop turning until the lock
        { at: G1, dur: 0.6, how: 'smooth', set: { w0: SLOW, tip: 1 }, cue: ['creak', { strength: 0.5, bulk: 0.8, minor: true }], cueAt: 0.3 },
        // it grows in three cuts (each band a beat behind the one outside it) and the razors flick upright
        { at: G1, dur: CUT, how: 'lunge', set: { grow: 1 }, cue: ['snap', { strength: 0.45, bulk: 0.5 }] },
        { at: G2, dur: CUT, how: 'lunge', set: { grow: 2 }, cue: ['snap', { strength: 0.55, bulk: 0.65 }] },
        { at: G3, dur: CUT, how: 'lunge', set: { grow: 3 }, cue: ['snap', { strength: 0.7, bulk: 0.8 }] },
        { at: 2.2, dur: 0.09, how: 'snap', set: { foldA: 1 }, cue: ['snap', { strength: 0.4, bulk: 0.2, minor: true }], cueAt: 0.03 },
        { at: 2.22, dur: 0.7, how: 'strike', set: { wz: 1 } },
        { at: 2.52, dur: 0.09, how: 'snap', set: { foldB: 1 }, cue: ['snap', { strength: 0.35, bulk: 0.15, minor: true }], cueAt: 0.03 },
        // the second band tips the other way while the core looks across the calendar and up at it
        look(2.62, -0.55, 0.2),
        { at: 3.0, dur: 0.7, how: 'smooth', set: { a1: -0.5 }, cue: ['creak', { strength: 0.45, bulk: 0.6 }], cueAt: 0.25 },
        look(3.15, -0.15, 0.42),
        look(3.8, 0, 0),
        // the outer bands whirl about the core
        { at: WHIRL, dur: 0.25, how: 'strike', set: { w0: 1 }, cue: ['creak', { strength: 0.7, bulk: 0.9 }], cueAt: 0.1 },
        { at: WHIRL + 0.05, dur: 0.5, how: 'smooth', set: { a1: 0.3 } },
        // everything locks flat in one cut, facing the viewer; the eye opens; dead still
        { at: STOP, dur: 0.01, how: 'cut', set: { w0: 0, wr: 0, wz: 0 } },
        { at: STOP, dur: CUT, how: 'lunge', set: { lock: 1, eye: 1, foldA: 0, foldB: 0, tip: 0 }, cue: ['snap', { strength: 0.9, bulk: 0.9 }] },
        { at: HOLD, hold: HOLD_T },
        // each band cracks larger in turn, from the eye outwards; the frame begins to turn again and it looms
        // while the eye stays on the viewer
        { at: HOLD, dur: CUT, how: 'lunge', set: { jolt: 1 }, cue: ['snap', { strength: 0.75, bulk: 0.8 }], cueAt: 0.01 },   // after the hold, not before it
        { at: HOLD, dur: 0.07, how: 'snap', set: { dil: 1 } },
        { at: HOLD, dur: 0.65, how: 'smooth', set: { near: 1 }, cue: ['creak', { strength: 0.35, bulk: 0.6, minor: true }], cueAt: 0.3 },
        { at: HOLD, dur: 0.7, how: 'smooth', set: { b0: 0.12 } },
        { at: HOLD, dur: 0.5, how: 'smooth', set: { b1: 1 } },
        { at: HOLD + 0.08, dur: 0.02, how: 'cut', set: { a1: 0 } },
        // the eye shuts, it shrinks (the inner bands first), and it is snatched back through the door
        { at: SHUT, dur: 0.06, how: 'snap', set: { eye: 0, dil: 0 }, cue: ['tick', { strength: 0.5, bulk: 0.3, minor: true }], cueAt: 0.02 },
        { at: SHUT + 0.08, dur: CUT, how: 'lunge', set: { shrink: 0.5 }, cue: ['snap', { strength: 0.5, bulk: 0.6 }] },
        { at: SHUT + 0.3, dur: CUT, how: 'lunge', set: { shrink: 1 }, cue: ['snap', { strength: 0.45, bulk: 0.45 }] },
        { at: SHUT + 0.1, dur: 0.6, how: 'smooth', set: { b0: 0, b1: 0 } },
        { at: BACK, dur: DROP - BACK, how: 'strike', set: { fly: 0, near: 0 } },
        { at: BACK, dur: 0.45, how: 'smooth', set: { face: 0, lock: 0 } },
        { at: BACK + 0.3, dur: 0.02, how: 'cut', set: { jolt: 0 } },
        // it drops into the cup at the end of the same move and is dead still
        { at: DROP - 0.14, dur: 0.14, how: 'strike', set: { lift: 0 }, cue: ['thud', { strength: 0.8, bulk: 0.8 }], cueAt: 0.14 },
      ],
    });
    const clock = M.freeze(script.holds.map(([at, f]) => [at, f, 0]));
    // the spinning parts' angles are the integrals of their scripted rates, tabled once: pure in time
    const DT = 1 / 240, NT = Math.ceil((DROP + 3) / DT) + 2;
    const integral = (ch) => { const a = new Float64Array(NT); for (let i = 1; i < NT; i++) a[i] = a[i - 1] + 0.5 * (script.get(ch, (i - 1) * DT) + script.get(ch, i * DT)) * DT; return a; };
    const tab = (a, t) => { const f = Math.max(0, Math.min(NT - 1.001, t / DT)), i = Math.floor(f); return a[i] + (a[i + 1] - a[i]) * (f - i); };
    const I0 = integral('w0'), IR = integral('wr'), IZ = integral('wz');
    const TURN_END = 0.5;
    // each lands on a whole number of its own symmetry when it stops, so the stop is flat and the rest is the static form
    const whole = (raw, unit) => (Math.round(raw / unit) * unit) / (raw || 1);
    const K0 = (Math.round((W0 * I0[NT - 1] * TAU + HALF_PI * TURN_END) / TAU) * TAU - HALF_PI * TURN_END) / I0[NT - 1];
    const KR = WR * TAU * whole(WR * TAU * IR[NT - 1], TAU / 6);
    const KZ = RAZORS.map((b) => b.rate * TAU * whole(Math.abs(b.rate) * TAU * IZ[NT - 1], TAU / b.teeth));
    // where the core looks, on one spring
    const aim = makeSprings(2, { omega: 7 });

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    let now = 0, prevT = -1;
    const P = V(...REST);
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: P });
    }

    /* ---- state ---- */
    const follow = kit.follow({ hold: 0.35, cut: 0.8, rate: 1.3 });
    let woke = null, lastWoke = null;
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
    const IN = V(0, 0, 0), OUT = V(0, 0, 2), toCam = V(0, 0, 1), base = V(0, 0, 1), right = V(1, 0, 0), up = V(0, 1, 0), d = V(0, 0, 1), dl = V(0, 0, 1);
    const v1 = V(0, 0, 0), v2 = V(0, 0, 0), one = V(1, 1, 1), camW = V(0, 0, 0);
    const Qn = () => new THREE.Quaternion();
    const qB = Qn(), qCam = Qn(), qI = Qn(), qa = Qn(), qRock = Qn(), qInv = Qn();
    const Q = [Qn(), Qn(), Qn(), Qn()], qRot = Qn(), qRz = [Qn(), Qn()], pRz = [V(0, 0, 0), V(0, 0, 0)];
    const sc = [S0, S0, S0, S0];
    const Mm = new THREE.Matrix4();
    let lastA2 = 0;
    // probes: three points round each band's rim (the last one is the one the checks read steps from)
    const PA = [[0.5, 2.6, 4.7], [1.2, 3.3, 5.4], [0.2, 2.3, 4.4], [1.0, 3.1, 5.2]];
    const rim = (q, s, R, a, rr) => { v1.set(R * Math.cos(a), R * Math.sin(a), 0).applyQuaternion(q).multiplyScalar(s).add(P); return [v1.x, v1.y, v1.z, rr]; };
    const NAMES = ['outer band', 'second band', 'third band', 'core'];
    const spinners = [
      { name: 'rotor', objects: [skin], probe: () => [0.4, 2.5, 4.6].map((a) => rim(qRot, sc[3], 0.15, a, 0.01 * sc[3])) },
      ...RAZORS.map((b, i) => ({ name: i ? 'inner razor' : 'outer razor', objects: [skin],
        probe: () => [0.9, 3.0, 5.1].map((a) => { v1.set(b.R * Math.cos(a), b.R * Math.sin(a), 0).applyQuaternion(qRz[i]).multiplyScalar(sc[b.host]).add(pRz[i]); return [v1.x, v1.y, v1.z, b.w * sc[b.host]]; }) })),
    ];
    root.userData.parts = [
      ...BANDS.map((b, k) => ({ name: NAMES[k], group: 'wheel', objects: k === 3 && eye ? [skin, eye.group] : [skin],
        probe: () => PA[k].map((a) => rim(Q[k], sc[k], b.R, a, 0.5 * b.th * sc[k])) })),
      ...(D10 ? [] : spinners),
    ];
    root.userData.exempt = D10 ? [{ name: 'rotor and razors', why: 'Decision D10: the rotor and the two razors spin as rigid parts, several turns a second; the motion checks read a fast even spin as roughness, so they measure the four bands and leave these out',
      checked: 'tools/clip.mjs tests every vertex of them against the calendar; ?decide=D10:alt measures them with the rest' }] : [];
    let probe = {};
    root.userData.probe = () => probe;

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const K = staticPose ? 1 : Math.max(sm(clamp01(s.settle || 0)), fs), live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
        const t = staticPose ? 0 : s.t, ct = clock(t);
        const sounding = !staticPose && !woke && fs < 0.5 && (s.settle || 0) < 1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const g = (ch, at = ct) => script.get(ch, at);
        stage.view();

        // ---- where it may float and how large: on the line from the door to the viewer, in front of the
        // face by its own size, and no larger than the stage allows (D62: measured in the lab the outer
        // band is 1.36 door widths in radius out of the door and 1.70 after the jolt; the alternative is
        // 1.09 and 1.37)
        const SBIG = D62 ? 4.2 : 3.18;
        stage.toward(stage.cam.pos.length() - (RB * SBIG + 0.3), OUT);
        stage.safe(OUT, RB * SBIG, OUT);
        const SF = Math.min(SBIG, stage.maxScale(OUT, RB)) * stage.fitView(OUT, RB);
        const L = g('lock'), face = g('face');

        // ---- where it is: in the cup, lifted, along the stage's route through the door, floating
        const fly = g('fly');
        IN.set(REST[0], REST[1] + LIFT * g('lift'), REST[2]);
        stage.route(fly, IN, OUT, P);
        const hang = sm(clamp01((P.z - 0.3) / 0.8));
        toCam.subVectors(stage.cam.pos, P).normalize();
        P.addScaledVector(toCam, 0.5 * g('near'));
        P.x += 0.06 * hang * wave(ct, 3.1, 0.1) - 0.14 * g('shove'); P.y += 0.05 * hang * wave(ct, 2.3, 0.4); P.z += 0.04 * hang * wave(ct, 2.7, 0.2);
        // it keeps off the walls and shoulders the folded boards as a whole
        if (P.z < 0.45 && (fly > 0 || g('shove') > 0)) kit.keepOut(P, RB * S0, presenting ? 0.7 : 0);

        // ---- size: each band grows a beat after the one outside it; after the stop each cracks larger a
        // beat after the one inside it, and they shrink in the same order
        for (let k = 0; k < 4; k++) {
          const gk = g('grow', ct - k * RIPPLE) / 3, sk = g('shrink', ct - (3 - k) * RIPPLE);
          sc[k] = lerp(lerp(S0, SF * (0.8 + 0.2 * g('jolt', ct - (3 - k) * RIPPLE)), gk), S0, sk);
        }

        // ---- the rock in the cup as it wakes
        const rk = g('rock') * live;
        const rz = 0.15 * rk * Math.sin(TAU * 1.2 * ct), rx = 0.09 * rk * Math.sin(TAU * 1.2 * ct + 1.1);
        qRock.setFromAxisAngle(Z, rz).multiply(qa.setFromAxisAngle(X, rx));
        if (rz !== 0 || rx !== 0) P.sub(CUP).applyQuaternion(qRock).add(CUP);
        const rocking = Math.abs(rz) + Math.abs(rx);

        // ---- how the frame is turned: upright in the room; out in front it leans towards the viewer and
        // precesses slowly; at the lock it faces them exactly
        qCam.setFromUnitVectors(Z, toCam);
        qB.copy(qI).slerp(qCam, face * lerp(0.55, 1, L));
        const free = hang * (1 - L);
        qB.multiply(qa.setFromAxisAngle(X, 0.1 * free * wave(ct, 2.9, 0))).multiply(qa.setFromAxisAngle(Z, 0.08 * free * wave(ct, 3.7, 0.3)));
        qB.multiply(qa.setFromAxisAngle(X, TIP * g('tip')));
        qB.premultiply(qRock);

        // ---- where the core looks: out of the door, then at the viewer, turned aside by the script's
        // glances through one spring; at the lock, straight at the viewer
        let yaw = 0, pitch = 0;
        if (!staticPose) { aim.advance(ct, (tt, goal) => { goal[0] = script.get('yaw', tt); goal[1] = script.get('pitch', tt); }); yaw = aim.x[0] * live; pitch = aim.x[1] * live; }
        if (Wk) { yaw += 0.6 * Wk.yaw * wl; pitch += 0.45 * Wk.pitch * wl; }
        base.copy(Z).lerp(toCam, face).normalize();
        right.crossVectors(Y, base).normalize(); up.crossVectors(base, right);
        d.copy(base).addScaledVector(right, Math.tan(yaw)).addScaledVector(up, Math.tan(pitch)).normalize();
        d.lerp(toCam, L).normalize();

        // ---- the gimbal: the two outer angles are scripted, the two inner ones are solved for the aim
        const b0 = g('b0');
        const a0 = ct < HOLD ? HALF_PI * g('turn') + K0 * tab(I0, ct) : TAU * b0;
        const a1 = g('a1') * (1 - L) * live + 0.35 * g('b1') + 0.3 * wl;
        Q[0].copy(qB).multiply(qa.setFromAxisAngle(Y, a0));
        Q[1].copy(Q[0]).multiply(qa.setFromAxisAngle(X, a1));
        dl.copy(d).applyQuaternion(qInv.copy(Q[1]).invert());
        const a3 = -Math.asin(Math.max(-1, Math.min(1, dl.y)));
        const a2 = dl.x * dl.x + dl.z * dl.z > 1e-8 ? Math.atan2(dl.x, dl.z) : lastA2;
        lastA2 = a2;
        Q[2].copy(Q[1]).multiply(qa.setFromAxisAngle(Y, a2));
        Q[3].copy(Q[2]).multiply(qa.setFromAxisAngle(X, a3));
        qRot.copy(Q[3]).multiply(qa.setFromAxisAngle(Z, KR * tab(IR, ct) + 0.9 * (Wk ? Wk.wake : 0)));
        const foldA = g('foldA'), foldB = g('foldB');
        for (let i = 0; i < 2; i++) {
          const b = RAZORS[i];
          qRz[i].copy(Q[b.host]).multiply(qa.setFromAxisAngle(Y, HALF_PI * (i ? foldB : foldA)));
          pRz[i].set(0, 0, b.off * sc[b.host]).applyQuaternion(qRz[i]).add(P);
          qRz[i].multiply(qa.setFromAxisAngle(Z, KZ[i] * tab(IZ, ct)));
        }

        // ---- the bones
        const put = (b, p, q, k) => { b.position.copy(p); b.quaternion.copy(q); b.scale.setScalar(k); };
        put(bone.r0, P, Q[0], sc[0]); put(bone.r1, P, Q[1], sc[1]); put(bone.r2, P, Q[2], sc[2]); put(bone.r3, P, Q[3], sc[3]);
        put(bone.rotor, P, qRot, sc[3]);
        put(bone.rzA, pRz[0], qRz[0], sc[0]); put(bone.rzB, pRz[1], qRz[1], sc[2]);
        rig.update();

        // ---- the eye: shut until the lock, then on the viewer
        if (eye) {
          const open = Math.max(g('eye'), Wk ? 0.6 * Wk.wake : 0);
          v1.set(0, 0, EYE_Z * sc[3]).applyQuaternion(Q[3]).add(P);
          eye.group.matrix.compose(v1, Q[3], v2.setScalar(sc[3]));
          eye.group.matrixWorldNeedsUpdate = true; eye.group.updateMatrixWorld(true);
          eye.setLids(0.85 * open);
          eye.setPupil(lerp(0.25, 0.8, g('dil')));
          if (Wk && !g('eye')) eye.aim(root.localToWorld(camW.set(Wk.yaw * 2, Wk.pitch * 2, 1.5)), s.t || 0, { micro: 1 });
          else eye.aim(root.localToWorld(camW.copy(stage.cam.pos)), ct, { micro: ct > HOLD + 0.07 ? 1 : 0 });
        }

        // ---- contact with the room: the cup while it rocks, whatever it passes on its way through
        if (presenting && kit.interior) {
          if (rocking > 0.004) kit.interior.touch(CUP, Math.min(1, 6 * rocking), 0.12);
          if (fly > 0 && P.z < -0.05) kit.interior.touch(P, 0.6, RB * S0);
          if (ct >= DROP && ct < DROP + 0.1) kit.interior.touch(CUP, 1, 0.14);
        }

        // ---- sound: the script's cues, and a held grind while the outer bands whirl
        if (sounding && pct >= 0) {
          script.cues(pct, ct, say);
          const whirl = g('w0');
          if (whirl > SLOW + 0.05) kit.cue('scrape', { p: P, strength: 0.12 + 0.22 * whirl, bulk: 0.5 });
        }
        if (!staticPose && !woke) prevT = t;
        probe = { ct, fly, SF, sc0: sc[0], out: [OUT.x, OUT.y, OUT.z], p: [P.x, P.y, P.z], a0, a1, a2, a3 };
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
