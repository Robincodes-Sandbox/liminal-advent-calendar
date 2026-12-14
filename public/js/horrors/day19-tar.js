/* Day 19: the drip, round 13 (decision D190; the 5 Dec kit.js module is day19-drip.js, moved and not edited).
 * Robin set no note on day 19 itself; the bar is days 1 to 13 at the calendar's framing (docs/entities/day19.md).
 *
 * Tar on the ceiling of a tall white-tiled room. A pool, and a tongue of it that creeps forward along the
 * ceiling in surges with stalls between (a viscous front runs and stalls, REFERENCE.md section 5), rolls out
 * under the lintel and slumps down the front of the calendar as a curtain: a roll at the lintel, a film below
 * it, a thicker rim along the lower edge drawn into fingers of unequal length (a heavy layer over a light one
 * goes into spikes at a spacing, Rayleigh-Taylor). A strand hangs from each finger: a thread with beads running
 * down it (Plateau-Rayleigh, about nine thread radii apart) and a teardrop on the end, thinner the longer it is
 * (volume kept). Two neck and let go: the drop falls, the thread snaps back in a hook and straightens. In the
 * room one strand reaches the tiled floor and lays itself down in a coil (liquid rope coiling); on the way out
 * the left strand's drop sticks to the folded boards and is pulled off them.
 *
 * The thickest strand comes down the middle with the big drop, which swells in front of the door below. An eye
 * (eye.js, lids in the tar's own colour) opens in it and a tear necks from under it and falls (D192); it finds
 * the viewer, glances down, and plunges, caught at the bottom on a thread drawn to almost nothing, the jolt
 * running up into the curtain. Then the thread thickens as it shortens and the tar is drawn back up under the
 * lintel and along the ceiling, the nose last. No freeze anywhere (D122.19): the gather is a slowing.
 *
 * D191 alt keeps all of it in the room. One beat script; the way home is in it, so the settle only fades the
 * last of the life out. The static form is the script at t = 0 with the springs at rest. */
import { float, normalView, mix, color } from 'three/tsl';
import { makeEye } from './eye.js';
import { makeBeats } from '../entities/beats.js';
import { makeSprings } from '../entities/spring.js';
import { makeStrands } from '../entities/strands.js';
import { makeSurface } from '../entities/surface.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const NR = 56, RADIAL = 8;          // rows of a strand, sides of its ring
const NSPH = 10, NUP = 6;           // rows of a drop's round underside, and of its drawn-out top
const NTH = NR - NSPH - NUP;        // rows of the thread
const NCOIL = 30;                   // the floor strand's last rows, laid in a coil once it lands
const COLS = 72, ROWS = 44;         // the curtain's grid, wrapped: half its columns are the face you see
const NS = 8;                       // strands: 0 the long one, 1 to 5 the curtain's, 6 the floor's, 7 the tear
const GRAV = 6.5;                   // as the 5 Dec module
const HOME = 7.2;                   // presentFor: the way home is in the script
const R_STAT = 0.13, R_BIG = 0.46;  // the big drop: in the static form, and swollen out in front
const L_STAT = 0.85;                // the stalactite: from its finger to the drop's middle
const ER = 0.1;                     // the eye is built at this radius and scaled to the drop
const Z_HANG = 0.15;                // the curtain's back, in front of the face: lips and closed boards stand 0.096 proud
const Z_STR = 0.24;                 // the curtain strands' drops hang this far out
const RHO = 0.1;                    // the turn under the lintel
const T_C = 0.11, T_F = 0.05, T_ROLL = 0.06, T_RIM = 0.035, T_RIMF = 0.055;   // thickness: on the ceiling, the film, the roll, the rim, a finger's rim
const A_IN = 0.39, CX_IN = 0.07;    // half-width and middle while it is in the room and the mouth (clear of the board strip)
const A_OUT = 1.05, CX_OUT = -0.42; // and once hung out in front
const H_OUT = 1.35;                 // how far the curtain's edge hangs below the lintel, fingers aside
// each strand: where across the curtain (-1..1), its finger's length, its own length in the static form and at
// full, the thread's radius at its static length, its drop, and how it sways
const ST = [
  { xi: -0.12, fk: 0.55, l0: L_STAT, l1: 0, thr: 0.05, rd: R_STAT, amp: 0.03, per: 3.3, ph: 0.1, kick: 0 },
  { xi: -0.88, fk: 0.36, l0: 0.2, l1: 1.95, thr: 0.03, rd: 0.085, amp: 0.05, per: 2.6, ph: 0.55, kick: -0.1 },
  { xi: -0.55, fk: 0.2, l0: 0.11, l1: 0.78, thr: 0.028, rd: 0.075, amp: 0.035, per: 1.9, ph: 0.3, kick: 0.07 },
  { xi: 0.27, fk: 0.42, l0: 0.24, l1: 0.36, thr: 0.04, rd: 0.1, amp: 0.012, per: 3.9, ph: 0.8, kick: 0.03 },
  { xi: 0.66, fk: 0.15, l0: 0.09, l1: 1.05, thr: 0.024, rd: 0.06, amp: 0.045, per: 2.2, ph: 0.05, kick: -0.08 },
  { xi: 0.92, fk: 0.3, l0: 0.16, l1: 1.5, thr: 0.03, rd: 0.08, amp: 0.05, per: 2.9, ph: 0.7, kick: 0.1 },
  { xi: 0, fk: 0, l0: 0.14, l1: 0, thr: 0.02, rd: 0.036, amp: 0.012, per: 2.4, ph: 0.4, kick: 0 },
  { xi: 0, fk: 0, l0: 0, l1: 0.5, thr: 0.012, rd: 0.05, amp: 0.01, per: 1.7, ph: 0.9, kick: 0 },
];
const SIG = 0.13;                   // a finger's half-width across the curtain

export default {
  name: 'The drip',
  presentFor: HOME,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const D122 = chosen('D122.19'), OUT = chosen('D191'), TEAR = chosen('D192');
    const stage = makeStage(kit);

    /* ---- surfaces: tar black, a sharp specular, and a rim towards slate so its edge reads against the dark ---- */
    const tarHex = kit.blend(kit.blend(PALETTE.ink, PALETTE.purple, 0.1), '#000000', 0.45);
    const sheen = kit.blend(PALETTE.slate, PALETTE.purple, 0.3);
    const tar = (o = {}) => kit.mat(tarHex, {
      rough: 0.16, ...o,
      paint: (c) => mix(c, color(sheen), float(1).sub(normalView.z.abs()).pow(2.4).mul(0.6)),
    });

    /* ---- meshes ---- */
    const sheet = makeSurface(kit, tar({ side: 'double' }), { cols: COLS, rows: ROWS });
    const strands = makeStrands(kit, tar(), { count: NS, rows: NR, radial: RADIAL });
    const poolGeo = new THREE.SphereGeometry(1, 30, 9, 0, TAU, Math.PI / 2, Math.PI / 2);
    {   // lumps, so its edge on the ceiling is not an ellipse
      const p = poolGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
        const k = 1 + 0.1 * Math.sin(3 * a + 0.7) + 0.07 * Math.sin(5 * a + 2.1) + 0.04 * Math.sin(8 * a);
        p.setXYZ(i, x * k, p.getY(i) * (1 + 0.25 * Math.sin(4 * a + 1.3) * Math.hypot(x, z)), z * k);
      }
      poolGeo.computeVertexNormals();
    }
    const pool = kit.mesh(poolGeo, tar());
    const POOL = V(0.03, h2 - 0.004, -0.9);
    pool.position.copy(POOL);
    const fallGeo = new THREE.SphereGeometry(1, 14, 10);
    const falls = kit.instanced(fallGeo, tar(), 3);
    falls.frustumCulled = false;
    sheet.mesh.frustumCulled = false; strands.mesh.frustumCulled = false;
    const eye = makeEye(kit, { radius: ER, pupil: 'slit', seed: 19, lidOpen: 0.8, shine: 0.5,
      palette: { skin: tarHex, wet: kit.blend(tarHex, PALETTE.redDark, 0.35), iris: PALETTE.amber, inner: kit.tint(PALETTE.amber, 0.45) } });
    eye.group.traverse((o) => { o.frustumCulled = false; });
    root.add(pool, sheet.mesh, strands.mesh, falls, eye.group);

    /* ---- the curtain's path: along the ceiling from under the pool, a quarter turn under the lintel, straight down ---- */
    const ZA = -1.05, YC = h2 - 0.02;
    const ZT = Z_HANG - RHO, S1 = ZT - ZA, STN = RHO * Math.PI / 2;
    const L0 = 0.39, LMAX = S1 + STN + H_OUT;            // the nose's arc length: static, and hung right out
    const sp = { y: 0, z: 0, ny: 0, nz: 0, dep: 0 };
    function spine(s) {
      if (s <= S1) { sp.y = YC; sp.z = ZA + s; sp.ny = -1; sp.nz = 0; sp.dep = 0; }
      else if (s <= S1 + STN) {
        const a = (s - S1) / RHO, c = Math.cos(a), sn = Math.sin(a);
        sp.y = YC - RHO * (1 - c); sp.z = ZT + RHO * sn; sp.ny = -c; sp.nz = sn; sp.dep = RHO * (1 - c);
      } else { const d = s - S1 - STN; sp.y = YC - RHO - d; sp.z = Z_HANG; sp.ny = 0; sp.nz = 1; sp.dep = RHO + d; }
      return sp;
    }
    // the columns: from the middle of the back, round the left edge, across the face, round the right edge
    const colXi = new Float32Array(COLS + 1), colFront = new Uint8Array(COLS + 1), colEdge = new Float32Array(COLS + 1);
    for (let j = 0; j <= COLS; j++) {
      const q = (j / COLS) * 4;
      const th = (x) => { const a = x * Math.PI / 2; return 0.5 * Math.sin(a) + 0.5 * x; };   // -1..1, a little denser at the edges
      let xi, front;
      if (q <= 1) { xi = -th(q); front = 0; } else if (q <= 3) { xi = th(q - 2); front = 1; } else { xi = th(4 - q); front = 0; }
      colXi[j] = xi; colFront[j] = front; colEdge[j] = Math.pow(Math.max(0, 1 - xi * xi), 0.4);
    }
    const colL = new Float32Array(COLS + 1), colF = new Float32Array(COLS + 1);

    /* ---- the script ---- */
    const init = {
      pool: 0, adv: 0, wide: 0, hang: 0, m: 0, sw: 0, lid: 0, gy: 0.45, gp: -0.4, pl: 0, jolt: 0, calm: 0,
      l1: 0, l2: 0, l3: 0, l4: 0, l5: 0, c1: 0, c4: 0, n2: 0, d2: 0.35, c2: 0, n5: 0, d5: 0.35, c5: 0,
      fl: 0, coil: 0, stick: 0, tear: 0, nt: 0,
    };
    const T_C2 = 2.95, T_C5 = 3.5, T_TEAR = 3.95, T_LAND = 0.86, T_PL = 4.6, T_CATCH = 4.82;
    const script = makeBeats({
      init,
      beats: [
        // ---- seep: the pool swells, the tongue creeps to the lintel in surges with stalls between
        { at: 0.04, dur: 0.45, how: 'lunge', set: { pool: 0.6 }, cue: ['wet', { strength: 0.45, bulk: 0.7 }] },
        { at: 0.7, dur: 0.5, how: 'lunge', set: { pool: 1 }, cue: ['wet', { strength: 0.3, bulk: 0.6, minor: true }] },
        // the door going shudders it
        { at: 0.02, dur: 0.09, how: 'lunge', set: { jolt: 1 } },
        { at: 0.06, dur: 0.24, how: 'creep', set: { adv: 0.015 } },
        { at: 0.12, dur: 0.45, how: 'smooth', set: { jolt: 0 } },
        { at: 0.3, dur: 0.3, how: 'lunge', set: { adv: 0.06 } },
        { at: 0.6, dur: 0.16, how: 'creep', set: { adv: 0.075 } },
        { at: 0.76, dur: 0.4, how: 'lunge', set: { adv: 0.27 }, cue: ['creak', { strength: 0.3, bulk: 0.6 }] },
        { at: 1.16, dur: 0.2, how: 'creep', set: { adv: 0.3 } },
        // the floor strand necks, slowly then faster, lands and lays its coil
        { at: 0.05, dur: T_LAND - 0.05, how: 'strike', set: { fl: 1 } },
        { at: T_LAND, dur: 1.5, how: 'creep', set: { coil: 1 }, cue: ['tick', { strength: 0.5, bulk: 0.15 }], cueAt: 0 },
        { at: T_LAND + 1.5, dur: 2.8, how: 'creep', set: { coil: 1.3 } },
        // the left strand's drop is carried past the folded boards, sticks to them, and is pulled off
        { at: 0.92, dur: 0.1, how: 'smooth', set: { stick: 1 }, cue: ['scrape', { strength: 0.35, bulk: 0.3 }], cueAt: 0.08 },
        { at: 1.28, dur: 0.07, how: 'strike', set: { stick: 0 }, cue: ['tick', { strength: 0.4, bulk: 0.2, minor: true }], cueAt: 0.06 },
        // ---- slump: over the lintel and down the front in two surges, widening; fingers, then strands one after another
        { at: 1.36, dur: 0.46, how: 'smooth', set: { adv: 0.62 }, cue: ['creak', { strength: 0.5, bulk: 0.85 }] },
        { at: 1.82, dur: 0.24, how: 'creep', set: { adv: 0.66 } },
        { at: 2.06, dur: 0.55, how: 'lunge', set: { adv: 0.92 }, cue: ['wet', { strength: 0.5, bulk: 0.8 }], cueAt: 0.04 },
        { at: 2.61, dur: 1.9, how: 'creep', set: { adv: 1 } },
        { at: 1.4, dur: 1.2, how: 'smooth', set: { wide: 1 } },
        { at: 1.5, dur: 1.5, how: 'creep', set: { hang: 1 } },
        // each strand comes down in surges with stalls between, a neighbour stalling while it runs
        { at: 1.55, dur: 0.6, how: 'smooth', set: { l3: 1 } },
        { at: 1.7, dur: 0.4, how: 'smooth', set: { l1: 0.3 } },
        { at: 2.35, dur: 0.4, how: 'smooth', set: { l1: 0.65 } },
        { at: 3.0, dur: 0.45, how: 'smooth', set: { l1: 1 } },
        { at: 1.4, dur: 0.6, how: 'creep', set: { l2: 0.06 } },
        { at: 2.0, dur: 0.35, how: 'smooth', set: { l2: 0.5 } },
        { at: 2.65, dur: 0.3, how: 'strike', set: { l2: 1 } },
        { at: 2.05, dur: 0.35, how: 'smooth', set: { l4: 0.3 } },
        { at: 2.75, dur: 0.3, how: 'smooth', set: { l4: 0.65 } },
        { at: 3.45, dur: 0.4, how: 'smooth', set: { l4: 1 } },
        { at: 1.9, dur: 0.35, how: 'smooth', set: { l5: 0.35 } },
        { at: 2.55, dur: 0.35, how: 'smooth', set: { l5: 0.72 } },
        { at: 3.1, dur: 0.4, how: 'strike', set: { l5: 1 } },
        // two let go: the neck goes slowly then at once, the thread snaps back in a hook and straightens
        { at: 2.5, dur: T_C2 - 2.5, how: 'strike', set: { n2: 1 } },
        { at: T_C2, dur: 0.03, how: 'cut', set: { n2: 0, d2: 0.2 }, cue: ['snap', { strength: 0.5, bulk: 0.2 }], cueAt: 0.03 },
        { at: T_C2 + 0.03, dur: 0.14, how: 'lunge', set: { l2: 0.42, c2: 1 } },
        { at: T_C2 + 0.2, dur: 1.2, how: 'smooth', set: { c2: 0, d2: 0.55 } },
        { at: T_C2 + 0.3, dur: 2.3, how: 'creep', set: { l2: 0.62 } },
        { at: 3.05, dur: T_C5 - 3.05, how: 'strike', set: { n5: 1 } },
        { at: T_C5, dur: 0.03, how: 'cut', set: { n5: 0, d5: 0.2 }, cue: ['snap', { strength: 0.55, bulk: 0.25 }], cueAt: 0.03 },
        { at: T_C5 + 0.03, dur: 0.16, how: 'lunge', set: { l5: 0.5, c5: 1 } },
        { at: T_C5 + 0.22, dur: 1.2, how: 'smooth', set: { c5: 0, d5: 0.5 } },
        // ---- the long strand comes down the middle, the drop swelling in two surges
        { at: 2.2, dur: 1.25, how: 'smooth', set: { m: 1 } },
        { at: 3.45, dur: 1.15, how: 'creep', set: { m: 1.05 } },   // it never hangs still: the thread goes on giving
        { at: 2.7, dur: 0.45, how: 'lunge', set: { sw: 0.55 } },
        { at: 3.2, dur: 0.55, how: 'lunge', set: { sw: 1 }, cue: ['wet', { strength: 0.4, bulk: 0.9, minor: true }] },
        // ---- the eye: it opens under its film and weeps, finds you, glances down
        { at: 3.6, dur: 0.18, how: 'strike', set: { lid: 0.5 }, cue: ['wet', { strength: 0.6, bulk: 0.25 }], cueAt: 0.02 },
        { at: 3.62, dur: T_TEAR - 3.62, how: 'jhk', set: { tear: 1 } },
        { at: 3.7, dur: T_TEAR - 3.7, how: 'strike', set: { nt: 1 } },
        { at: T_TEAR, dur: 0.03, how: 'cut', set: { nt: 0, tear: 0.08 }, cue: ['tick', { strength: 0.45, bulk: 0.1 }], cueAt: 0.03 },
        { at: T_TEAR + 0.05, dur: 0.4, how: 'smooth', set: { tear: 0 } },
        { at: 3.86, dur: 0.07, how: 'smooth', set: { gy: 0, gp: 0 } },
        { at: 3.98, dur: 0.1, how: 'strike', set: { lid: 1 } },
        { at: 4.26, dur: 0.06, how: 'smooth', set: { gy: -0.06, gp: -0.5 } },
        { at: 4.44, dur: 0.06, how: 'smooth', set: { gy: 0, gp: 0 } },
        { at: 3.9, dur: 0.6, how: 'smooth', set: { calm: 1 } },
        // ---- the plunge: all the way, caught at once; the jolt runs up the thread into the curtain
        { at: T_PL, dur: T_CATCH - T_PL, how: 'strike', set: { pl: 1, calm: 0 }, cue: ['snap', { strength: 0.8, bulk: 0.5 }], cueAt: 0.1 },
        { at: T_CATCH, dur: 0.05, how: 'lunge', set: { jolt: 1 }, cue: ['thud', { strength: 0.9, bulk: 1 }] },
        { at: T_CATCH + 0.05, dur: 0.55, how: 'smooth', set: { jolt: 0 } },
        { at: T_CATCH, dur: 0.55, how: 'lunge', set: { pl: 1.05 } },
        { at: 5.0, cue: ['creak', { strength: 0.4, bulk: 0.8 }] },
        { at: 6.1, cue: ['creak', { strength: 0.3, bulk: 0.6, minor: true }] },   // the thread hauling at its fastest
        // ---- home: the thread thickens as it shortens, the strands draw up, the curtain goes back under the lintel
        { at: 5.4, dur: 1.15, how: 'smooth', set: { pl: 0 }, cue: ['wet', { strength: 0.4, bulk: 0.8 }] },
        { at: 5.55, dur: 1.1, how: 'smooth', set: { m: 0 } },
        { at: 5.5, dur: 1.0, how: 'smooth', set: { sw: 0 } },
        { at: 5.95, dur: 0.25, how: 'smooth', set: { lid: 0 }, cue: ['wet', { strength: 0.3, bulk: 0.2, minor: true }], cueAt: 0.08 },
        { at: 5.98, dur: 0.2, how: 'smooth', set: { gy: 0.45, gp: -0.4 } },
        // the longest strand curls as it is drawn up
        { at: 5.35, dur: 0.95, how: 'smooth', set: { l1: 0 } },
        { at: 5.3, dur: 0.5, how: 'smooth', set: { c1: 1 } },
        { at: 5.85, dur: 0.5, how: 'smooth', set: { c1: 0 } },
        { at: 5.5, dur: 0.7, how: 'smooth', set: { l5: 0, d5: 0.35 } },
        { at: 5.65, dur: 0.6, how: 'smooth', set: { l2: 0, d2: 0.35 } },
        { at: 5.45, dur: 0.8, how: 'smooth', set: { l4: 0 } },
        { at: 5.42, dur: 0.45, how: 'smooth', set: { c4: 1 } },
        { at: 5.87, dur: 0.45, how: 'smooth', set: { c4: 0 } },
        { at: 5.9, dur: 0.6, how: 'smooth', set: { l3: 0 } },
        { at: 5.6, dur: 1.1, how: 'smooth', set: { hang: 0 } },
        { at: 5.8, dur: 1.0, how: 'smooth', set: { wide: 0 } },
        { at: 5.75, dur: 1.4, how: 'smooth', set: { adv: 0 }, cue: ['creak', { strength: 0.3, bulk: 0.7, minor: true }], cueAt: 0.6 },
        { at: 5.3, dur: 0.7, how: 'smooth', set: { coil: 0 } },
        { at: 6.0, dur: 1.1, how: 'smooth', set: { fl: 0 } },
        { at: 6.3, dur: 0.88, how: 'smooth', set: { pool: 0 } },
      ],
    });
    // D122.19 alt: the 5 Dec dead stop, just before the eye opens
    const clock = D122 ? (t) => t : M.freeze([[3.52, 0.32, 0]]);

    /* ---- weight: two springs a strand (its middle answers before its tip), one for the curtain ---- */
    const sway = makeSprings(2 * NS + 1, { omega: [...Array.from({ length: NS }, () => [8.5, 4.2]).flat(), 3.6] });
    const swayGoal = (tt, g) => {
      const c = clock(tt), calm = 1 - 0.65 * script.get('calm', c);
      for (let k = 0; k < NS; k++) {
        const S = ST[k];
        const a = S.amp * calm * (Math.sin(TAU * (tt / S.per + S.ph)) + 0.4 * Math.sin(TAU * (tt / (S.per * 0.37) + 2 * S.ph)));
        const kick = S.kick * script.get('jolt', c - 0.06 - 0.25 * Math.abs(S.xi - ST[0].xi));
        g[2 * k] = g[2 * k + 1] = a + kick;
      }
      g[2 * NS] = 0.03 * calm * Math.sin(TAU * (tt / 3.9 + 0.2)) + 0.012 * script.get('jolt', c - 0.1);
    };

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    let now = 0, prevT = -1;
    const DC = V(0, 0, -0.5), NOSE = V();
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: name === 'creak' || name === 'scrape' ? NOSE : DC });
    }

    /* ---- state ---- */
    const follow = kit.follow({ hold: 0.4, cut: 0.75, rate: 1.0 });
    let woke = null, lastWoke = null, lastKey = '', probe = {};
    const pts = Array.from({ length: NS }, () => Array.from({ length: NR }, () => V()));
    const rad = Array.from({ length: NS }, () => new Float32Array(NR));
    const P0 = Array.from({ length: NS }, () => V()), CK = Array.from({ length: NS }, () => V());
    const RK = new Float32Array(NS), LK = new Float32Array(NS), SD = new Float32Array(NS), PD = Array.from({ length: NS }, () => V());
    const LAG = 0.12;
    const HANG = V(), LOW = V(), v1 = V(), v2 = V(), toCam = V(0, 0, 1), eyeP = V();
    const FALL = [V(), V(), V()], fallR = new Float32Array(3);
    const Z = V(0, 0, 1), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = V();
    let coiled = false, Rbig = R_BIG, life = 0, bt = 0, sheetSway = 0, wideNow = 0, rollOn = 0;

    // where the curtain's middle line is across it, at arc s (after spine(s))
    const sheetX = (xi, s) => {
      const wf = wideNow * sm(clamp01((s - S1 - STN * 0.5) / 0.4));
      // its sides are not ruled: the edge runs in and out as it comes down
      const wob = 1 + 0.07 * wf * Math.sin(6.1 * s + 2.2 * xi + 0.8) + 0.04 * wf * Math.sin(11.3 * s - 1.7 * xi);
      return lerp(CX_IN, CX_OUT, wf) + lerp(A_IN, A_OUT, wf) * wob * xi + sheetSway * Math.pow(clamp01(sp.dep / H_OUT), 1.5);
    };

    /* One strand: a thread from p0 down to a teardrop whose round middle is at c. The thread's rows are even;
     * the drop's top is drawn out over about 2.4 radii and its underside is a hemisphere, the last row its pole.
     * neck 0..1 closes the thread just above the drop; hook bends the lower thread aside (a thread that has just
     * let go); f0 and f1 are the strand's sway at its middle and at its tip. */
    function strand(k, p0, c, R, thr, { neck = 0, hook = 0, f0 = 0, f1 = 0, beads = 1, flare = 0.03 } = {}) {
      const P = pts[k], Rr = rad[k];
      const Ltot = Math.max(1e-4, p0.y - (c.y - R));
      const hu = Math.max(0, Math.min(2.4 * R, Ltot - R - 0.02)), Lt = Math.max(0, Ltot - R - hu);
      const spanXZ = Math.max(1e-4, Ltot - R);
      const a0 = Math.max(0.35 * Ltot, Ltot - 0.36), turn = hook * 1.5 * Math.PI;
      let hx = 0, hy = 0, aPrev = 0;
      const bw = Math.max(0.05, 2.2 * thr), gap = 9.02 * thr;   // a bead's length, and the spacing of the fastest growing mode
      for (let i = 0; i < NR; i++) {
        let a, r;
        if (i < NTH) {
          a = Lt * (i / (NTH - 1));
          r = thr + flare * Math.exp(-a / 0.07);
          if (beads > 0 && Lt > 0.2) {
            // beads run down the thread, rising out of the root and sinking into the drop
            const run = bt * 0.16 + k * 0.37;
            const ph = ((a - run) / gap) % 1, d = (ph < 0 ? ph + 1 : ph) - 0.5;
            r += beads * 0.75 * thr * Math.exp(-((d * gap / bw) ** 2) * 4) * Math.sin(Math.PI * clamp01(a / Lt)) ** 0.6;
          }
          if (neck > 0) r *= 1 - neck * Math.exp(-(((Lt - a) / Math.max(0.05, 0.9 * R)) ** 2));
        } else if (i < NTH + NUP) {
          const h = (i - NTH + 1) / (NUP + 1);
          a = Lt + hu * h;
          const top = thr * (1 - neck);
          r = top + (R - top) * Math.pow(0.5 - 0.5 * Math.cos(Math.PI * h), 0.85);
        } else {
          const th = (Math.PI / 2) * ((i - NTH - NUP) / (NSPH - 1));
          a = Lt + hu + R * Math.sin(th);
          r = i === NR - 1 ? 0 : R * Math.cos(th);
        }
        const f = clamp01(a / spanXZ), f2 = f * f, fs = Math.pow(f, 1.5);
        const off = (f0 * (1 - f) + f1 * f) * fs;
        // a thread that has let go curls: its lower end turns through up to three quarters of a circle, length kept
        if (hook !== 0 && a > a0) { const ph = turn * ((a - a0) / (Ltot - a0)); hx += Math.sin(ph) * (a - aPrev); hy += (1 - Math.cos(ph)) * (a - aPrev); }
        aPrev = a;
        P[i].set(p0.x + (c.x - p0.x) * f2 + off + hx, p0.y - a + hy, p0.z + (c.z - p0.z) * f2 + 0.25 * Math.abs(off));
        Rr[i] = r;
      }
      strands.set(k, P, Rr);
    }

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fsx = staticPose ? 0 : (s.fromStatic || 0);
        const K = staticPose ? 1 : Math.max(sm(clamp01(s.settle || 0)), fsx), live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fsx > 0 && lastWoke && s.fromWake > 0 ? { ...lastWoke, wake: s.fromWake * fsx, yaw: lastWoke.yaw * fsx, pitch: lastWoke.pitch * fsx } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
        const t = staticPose ? 0 : s.t, ct = clock(t);
        const sounding = !staticPose && !woke && fsx < 0.5 && (s.settle || 0) < 1;
        const presenting = s.phase === 'present' && !woke && fsx === 0;
        const g = (ch) => lerp(script.get(ch, ct), init[ch], K);
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const key = `${s.phase}|${t}|${woke ? woke.wake : -1}|${s.t}`;
        const fresh = key !== lastKey; lastKey = key;
        if (fresh) strands.begin();
        stage.view();
        life = Math.max(live, 0.6 * wl);
        bt = Wk && staticPose ? (s.t || 0) : ct;   // the alt's stop holds the breathing and the springs as well
        if (!staticPose) sway.advance(ct, swayGoal);
        const sw = (i) => (staticPose ? 0 : sway.x[i] * live);
        const face = kit.face(), cal = kit.calendar(), fold = kit.fold;

        /* ---- the pool ---- */
        const poolK = g('pool');
        const breathe = life * Math.sin(TAU * (bt / 2.9 + 0.1));
        pool.scale.set(0.34 * (1 + 0.05 * poolK + 0.015 * breathe), 0.15 * (1 + 0.5 * poolK - 0.12 * breathe), 0.31 * (1 + 0.04 * poolK));

        /* ---- the curtain ---- */
        const adv = OUT ? g('adv') : 0.08 * g('adv'), hang = g('hang'), jolt = g('jolt');
        wideNow = OUT ? g('wide') : 0;
        sheetSway = sw(2 * NS);
        const Lmid = L0 + adv * (LMAX - L0);
        rollOn = sm(clamp01((Lmid - S1) / 0.3));
        const fingerK = (OUT ? 0.3 + 0.7 * hang : 0.3 + 0.25 * hang);
        const fingerLen = (k) => ST[k].fk * fingerK * (1 + 0.035 * life * Math.sin(TAU * (bt / (2.1 + 0.3 * k) + k * 0.23))) + (k === 0 ? 0.05 : 0.03 + 0.004 * k) * jolt;
        for (let j = 0; j <= COLS; j++) {
          let f = 0, fa = 0;
          for (let k = 0; k < 6; k++) { const e = Math.exp(-(((colXi[j] - ST[k].xi) / SIG) ** 2)); f += fingerLen(k) * e; fa = Math.max(fa, e); }
          colL[j] = Lmid + f; colF[j] = fa;
        }
        sheet.write((i, j, u, v, out) => {
          const Lj = colL[j], sA = v * Lj, d = Lj - sA, xi = colXi[j];
          spine(sA);
          let T = lerp(T_C, T_F, sm(clamp01(sp.dep / 0.45)));
          T += T_ROLL * rollOn * Math.exp(-(((sA - S1 - STN * 0.5) / 0.2) ** 2));
          T += (T_RIM + T_RIMF * colF[j]) * Math.exp(-(((d - 0.08) / 0.085) ** 2));
          T += 0.03 * colF[j] * sm(clamp01((sp.dep - 0.15) / 0.5));   // runs down the film, one into each finger
          T *= 1 + 0.16 * Math.sin(5.2 * xi + 2.4 * sA - 0.5 * bt * life + 1.3);
          T *= 1 + 0.035 * life * Math.sin(TAU * (bt / 2.7 - sA * 0.35));
          T *= Math.sqrt(clamp01(d / 0.06)) * Math.sqrt(clamp01(sA / 0.1)) * colEdge[j];
          const off = colFront[j] ? T : -0.012 * colEdge[j];
          out.set(sheetX(xi, sA), sp.y + sp.ny * off, sp.z + sp.nz * off);
        });
        sheet.done();
        spine(Lmid); NOSE.set(sheetX(0, Lmid), sp.y, sp.z);

        /* ---- where each strand leaves its finger, and where it left it a moment ago: the drop on the end
         * answers late, so a move of the curtain runs down the thread ---- */
        for (let k = 0; k < 6; k++) {
          const sR = Lmid + fingerLen(k) - 0.06;
          spine(sR);
          P0[k].set(sheetX(ST[k].xi, sR), sp.y + sp.ny * 0.035, sp.z + sp.nz * 0.035);
        }
        {
          const gd = (ch) => lerp(script.get(ch, ct - LAG), init[ch], K);
          const advD = OUT ? gd('adv') : 0.08 * gd('adv'), LmidD = L0 + advD * (LMAX - L0), fkD = OUT ? 0.3 + 0.7 * gd('hang') : 0.3 + 0.25 * gd('hang');
          const wN = wideNow; wideNow = OUT ? gd('wide') : 0;
          for (let k = 0; k < 6; k++) {
            const sR = LmidD + ST[k].fk * fkD - 0.06;
            spine(sR);
            PD[k].set(sheetX(ST[k].xi, sR), sp.y + sp.ny * 0.035, sp.z + sp.nz * 0.035);
            SD[k] = sR;
          }
          wideNow = wN;
        }

        /* ---- the long strand and the big drop ---- */
        const m = g('m'), swell = g('sw'), pl = g('pl');
        if (OUT) {
          HANG.set(lerp(CX_IN, CX_OUT, 1) + A_OUT * ST[0].xi, -2.2, Z_HANG + R_BIG + 0.3);
          stage.safe(HANG, R_BIG, HANG);
          Rbig = R_BIG * Math.min(1, stage.maxScale(HANG, R_BIG));
          Rbig *= stage.fitView(HANG, Rbig);
          HANG.z = Math.max(HANG.z, Z_HANG + Rbig + 0.3);
          LOW.set(HANG.x, (face ? face.y0 : -5) + Rbig + 0.35, HANG.z);
          stage.safe(LOW, Rbig, LOW);
          LOW.z = Math.max(LOW.z, Z_HANG + Rbig + 0.3);
          if (LOW.y > HANG.y - 0.6) LOW.y = HANG.y - 0.6;
        } else {
          Rbig = 0.2;
          HANG.set(P0[0].x, -h2 + 0.62, P0[0].z);
          LOW.set(P0[0].x, -h2 + Rbig + 0.012, P0[0].z);
        }
        const R0 = lerp(R_STAT, Rbig, swell) * (1 + 0.05 * wl + 0.012 * life * Math.sin(TAU * (bt / 2.3)));
        const mz = sm(clamp01(m));
        DC.set(lerp(PD[0].x, HANG.x, mz), lerp(PD[0].y - L_STAT, HANG.y, m), lerp(PD[0].z, HANG.z, mz));
        if (pl > 0) { DC.x = lerp(DC.x, LOW.x, Math.min(1, pl)); DC.y += (LOW.y - HANG.y) * pl; DC.z = lerp(DC.z, LOW.z, Math.min(1, pl)); }
        // the woken stalactite sags and leans towards the pointer
        if (Wk) { DC.y -= 0.05 * wl; DC.x += 0.06 * Wk.yaw * wl; }
        DC.y -= 0.07 * jolt * (1 - clamp01(m));   // a shudder stretches the stalactite
        DC.x += sw(1) * (0.5 + 1.5 * m); DC.y += 0.012 * life * Math.sin(TAU * (bt / 3.1 + 0.3));
        if (!staticPose && DC.z - R0 < 0.12) kit.keepOut(DC, R0 + 0.004);
        const Lmain = P0[0].y - DC.y;
        // volume kept: the thread thins as the square root of its stretch, and to almost nothing in the plunge
        const thr0 = Math.max(0.011, ST[0].thr * Math.sqrt(L_STAT / Math.max(L_STAT, Lmain)) * (1 - 0.45 * clamp01(pl)));
        CK[0].copy(DC); RK[0] = R0; LK[0] = Lmain;
        strand(0, P0[0], DC, R0, thr0, { f0: sw(0) * (0.5 + m), f1: 0, flare: 0.03, beads: 0.8 });

        /* ---- the curtain's strands ---- */
        const stick = g('stick');
        for (let k = 1; k < 6; k++) {
          const S = ST[k], lk = g(`l${k}`);
          const l1 = OUT ? S.l1 : Math.min(S.l1 * 0.45, 0.9);
          const L = lerp(S.l0, l1, lk) * (1 + 0.02 * life * Math.sin(TAU * (bt / (1.7 + 0.2 * k) + k * 0.4)));
          const dsz = k === 2 ? g('d2') : k === 5 ? g('d5') : lerp(0.35, 1, clamp01(lk * 1.4));
          const R = S.rd * (OUT ? 1 : 0.7) * dsz * (1 + 0.03 * life * Math.sin(TAU * (bt / 2.2 + k * 0.31)));
          const thr = Math.max(0.008, S.thr * Math.sqrt(S.l0 / Math.max(S.l0, L)) * (0.75 + 0.25 * dsz));
          // its drop is carried out to hang clear of the lips and the boards below, over the whole run up to the lintel and round it
          const out = sm(clamp01((SD[k] - (S1 - 0.22)) / (0.22 + STN)));
          // the drop answers late, but a surge of the curtain never swallows its thread: it keeps half its length
          const c = CK[k].set(PD[k].x + sw(2 * k + 1) * (0.3 + 0.7 * lk), P0[k].y + (PD[k].y < P0[k].y ? PD[k].y - P0[k].y : 0.5 * L * Math.tanh((PD[k].y - P0[k].y) / (0.5 * L))) - L + R, lerp(PD[k].z, Math.max(PD[k].z, Z_STR), out));
          if (k === 1 && stick > 0 && fold) {
            // carried past the folded boards, the drop sticks to their face and the thread is drawn out behind it
            c.x = lerp(c.x, fold.x1 + R + 0.004, stick);
            c.z = lerp(c.z, Math.min(c.z, (fold.z0 + fold.z1) / 2 - 0.04), stick);
            if (presenting) { kit.keepOut(c, R, 0.7); kit.touch(c, 0.55 * stick); }
          }
          RK[k] = R; LK[k] = L;
          strand(k, P0[k], c, R, thr, {
            neck: k === 2 ? g('n2') : k === 5 ? g('n5') : 0, hook: k === 2 ? g('c2') : k === 5 ? g('c5') : k === 1 ? -0.8 * g('c1') : k === 4 ? 0.75 * g('c4') : 0,
            f0: sw(2 * k) * (0.3 + 0.7 * lk), f1: 0, beads: 0.9 * clamp01(lk * 2),
          });
        }

        /* ---- the floor strand: down to the tiles, then a coil laid from the bottom up ---- */
        {
          const k = 6, S = ST[k], fl = g('fl'), coil = g('coil');
          const p0 = P0[k].set(POOL.x + 0.22, POOL.y - 0.05, POOL.z - 0.22);
          const floor = -h2 + 0.006, reach = p0.y - floor;
          coiled = coil > 0.002 && fl > 0.999;
          if (coiled) {
            const P = pts[k], Rr = rad[k], thr = 0.017, rc = 0.058, pitch = 0.042, turns = 2.3 * coil, nT = NR - NCOIL;
            const top = floor + thr + pitch * turns;
            for (let i = 0; i < NR; i++) {
              if (i < nT) {
                const f = i / (nT - 1), e = Math.pow(f, 6);
                P[i].set(p0.x + rc * e * Math.cos(turns * TAU) + sw(2 * k) * Math.sin(Math.PI * f), p0.y - (p0.y - top) * f, p0.z + rc * e * Math.sin(turns * TAU));
                Rr[i] = thr + 0.03 * Math.exp(-(f * (p0.y - top)) / 0.07);
              } else {
                const f = (i - nT + 1) / NCOIL, a = turns * TAU * (1 - f);
                P[i].set(p0.x + rc * Math.cos(a), top - pitch * turns * f, p0.z + rc * Math.sin(a));
                Rr[i] = i === NR - 1 ? 0 : thr;
              }
            }
            strands.set(k, P, Rr);
            CK[k].set(p0.x, floor + thr, p0.z); RK[k] = rc + thr; LK[k] = reach;
            if (presenting && kit.interior && coil < 0.12) kit.interior.touch(CK[k], 0.5, 0.05);
          } else {
            // its drop flattens into the tiles as it lands, and is drawn out of them as it leaves
            const L = lerp(S.l0, reach, fl), R = Math.min(S.rd, L * 0.4) * (0.3 + 0.7 * sm(clamp01((1 - fl) / 0.15)));
            const c = CK[k].set(p0.x + sw(2 * k + 1), p0.y - L + R, p0.z);
            RK[k] = R; LK[k] = L;
            strand(k, p0, c, R, Math.max(0.012, S.thr * Math.sqrt(S.l0 / Math.max(S.l0, L))), { f0: sw(2 * k), beads: 0.6 * fl });
          }
        }

        /* ---- the tear (D192): from under the big drop ---- */
        {
          const k = 7, S = ST[k], tr = TEAR ? g('tear') : 0, sK = R0 / R_BIG;
          const p0 = P0[k].set(DC.x, DC.y - R0 * 0.9, DC.z);
          const L = S.l1 * sK * tr, R = S.rd * sK * clamp01(tr * 3);
          const c = CK[k].set(p0.x, p0.y - L + R - 0.02 * sK, p0.z);
          RK[k] = R; LK[k] = L;
          strand(k, p0, c, R, tr > 0.001 ? Math.max(0.006, S.thr * sK * 1.6 * (1 - 0.5 * tr)) : 0, { neck: TEAR ? g('nt') : 0, beads: 0, flare: tr > 0.001 ? 0.03 * sK : 0 });
        }
        strands.done();

        /* ---- what has let go: a drop under gravity, drawn out along its fall ---- */
        const fallOf = [[2, T_C2], [5, T_C5], [7, T_TEAR]];
        for (let i = 0; i < 3; i++) {
          const [k, tc] = fallOf[i], S = ST[k], age = ct - tc;
          const bottom = OUT ? (cal ? cal.y0 : -5.2) - 0.6 : -h2 + 0.05;
          let r = 0;
          if (age >= 0 && live > 0 && (k !== 7 || TEAR)) {
            const sK = k === 7 ? Rbig / R_BIG : (OUT ? 1 : 0.7);
            const l1 = k === 7 ? S.l1 * sK : OUT ? S.l1 : Math.min(S.l1 * 0.45, 0.9);
            const y0 = P0[k].y - l1 + S.rd * sK;
            const x0 = k === 7 ? HANG.x : P0[k].x, z0 = k === 7 ? HANG.z : Math.max(P0[k].z, Z_STR);
            const y = (k === 7 ? HANG.y - Rbig * 0.9 - l1 + S.rd * sK : y0) - 0.5 * GRAV * age * age;
            FALL[i].set(x0, y, z0);
            r = y > bottom ? S.rd * sK * live : 0;
            const vel = GRAV * age;
            sc.set(r * (1 - 0.12 * clamp01(vel / 4)), r * (1 + 0.5 * clamp01(vel / 4)), r * (1 - 0.12 * clamp01(vel / 4)));
          }
          if (r <= 0) { FALL[i].copy(POOL).y -= 0.06; sc.set(0, 0, 0); }
          fallR[i] = r;
          falls.setMatrixAt(i, m4.compose(FALL[i], q1.identity(), sc));
        }
        falls.instanceMatrix.needsUpdate = true;

        /* ---- the eye: set in the front of the drop, facing whoever is looking while it is out or woken ---- */
        v1.subVectors(stage.cam.pos, DC).normalize();
        // at rest it faces straight out, so the static form does not depend on where the camera is
        const fc = 0.6 * Math.max(live, wl);
        toCam.set(v1.x * fc, v1.y * fc, Math.max(0.5, v1.z)).normalize();
        const eR = 0.66 * R0;
        eyeP.copy(DC).addScaledVector(toCam, 0.42 * R0);
        eye.group.position.copy(eyeP);
        eye.group.quaternion.setFromUnitVectors(Z, toCam);
        eye.group.scale.setScalar(eR / ER);
        const lid = g('lid');
        let gy = g('gy') * (lid > 0 ? 1 : 0), gp = g('gp') * (lid > 0 ? 1 : 0);
        if (s.pointerNow && lid > 0.4 && !staticPose) {
          gy += 0.5 * Math.max(-0.5, Math.min(0.5, (s.pointerNow.x - DC.x) * 0.4)) * live;
          gp += 0.5 * Math.max(-0.4, Math.min(0.4, (s.pointerNow.y - DC.y) * 0.4)) * live;
        }
        const fx = M.fixate ? 0.012 * life * Math.sin(TAU * bt / 0.9) : 0;
        eye.setGaze(gy * live + (Wk ? Wk.yaw * wl : 0) + fx, gp * live + (Wk ? Wk.pitch * wl : 0));
        eye.setLids(Math.min(1, lid * live + 0.42 * wl));
        eye.setPupil(lerp(0.34, 0.1, clamp01((ct - 3.86) / 0.12)) * live + 0.26 * (1 - live));
        if (eye.setMembrane) eye.setMembrane(lid > 0.02 && live > 0.5 ? clamp01(1 - (ct - 3.66) / 0.2) : 0);

        /* ---- contact and sound ---- */
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        probe = { ct, adv, Lmid, Rbig, R: R0, dc: [DC.x, DC.y, DC.z], hang: [HANG.x, HANG.y, HANG.z], low: [LOW.x, LOW.y, LOW.z], nose: [NOSE.x, NOSE.y, NOSE.z] };
      },
      look(s) {
        v1.copy(s.pointer).sub(eyeP);
        const yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(v1.x, Math.max(0.05, v1.z))));
        const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(v1.y, Math.hypot(v1.x, Math.max(0.05, v1.z)))));
        const a = follow.update(yaw, pitch, s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };

    /* ---- parts, for the motion lab and the checks ---- */
    const sAt = (k, i) => { const a = strands.at(k, i); return [a.p.x, a.p.y, a.p.z, Math.max(a.r, 0.004)]; };
    const limb = (k) => () => [0, 9, 18, 27, 36, NTH + NUP].map((i) => sAt(k, i));
    const shAt = (i, j) => { sheet.at(i, j, v2); return [v2.x, v2.y, v2.z, 0.05]; };
    const FRONT = COLS / 2;
    root.userData.parts = [
      { name: 'curtain', group: 'curtain', objects: [sheet.mesh, pool], probe: () => [shAt(ROWS, FRONT), shAt(ROWS - 6, FRONT - 14), shAt(ROWS - 6, FRONT + 14)] },
      { name: 'long strand', group: 'long', objects: [strands.mesh], probe: limb(0) },
      { name: 'big drop', group: 'long', objects: [strands.mesh], probe: () => [[DC.x, DC.y, DC.z, RK[0]]] },
      ...[1, 2, 3, 4, 5].map((k) => ({ name: `strand ${k}`, group: 'strands', objects: [strands.mesh], probe: limb(k) })),
      { name: 'floor strand', group: 'room', objects: [strands.mesh], probe: () => [0, 6, 12, 18, 24, 28, 32, 36, 40, 44, 48, 52].map((i) => sAt(6, coiled && i < NTH ? Math.round((i / (NTH - 1)) * (NR - NCOIL - 1)) : i)) },
      ...eye.parts(root),
    ];
    // the strands hang from the curtain and are carried by it as it slumps over the lintel and is drawn home
    root.userData.wake = { groups: ['strands'], at: [[1.3, 2.1], [5.3, HOME]] };
    root.userData.probe = () => probe;

    // Own parts: strand against strand, the big drop and what falls against everything, strands against the curtain
    root.userData.selfCheck = () => {
      let pen = -1, info = '';
      const f3 = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      const hit = (a, ra, b, rb, what) => { const d = ra + rb - a.distanceTo(b); if (d > pen) { pen = d; info = `${what} (${f3(a)}) (${f3(b)})`; } };
      const list = (k) => Array.from({ length: NR }, (_, i) => { const a = strands.at(k, i); return [a.p.clone(), a.r]; });
      const L = Array.from({ length: NS }, (_, k) => list(k));
      // strands against each other; the tear hangs from the big drop, so those two are joined
      for (let a = 0; a < NS; a++) for (let b = a + 1; b < NS; b++) {
        if (a === 0 && b === 7) continue;
        for (let i = 2; i < NR; i++) { if (!L[a][i][1]) continue; for (let j = 2; j < NR; j++) if (L[b][j][1]) hit(L[a][i][0], L[a][i][1], L[b][j][0], L[b][j][1], `strand ${a} x strand ${b}`); }
      }
      // what falls, against every strand but the one it left once it is clear of it
      const own = [2, 5, 7];
      for (let i = 0; i < 3; i++) {
        if (!(fallR[i] > 0)) continue;
        for (let k = 0; k < NS; k++) { if (k === own[i] || (own[i] === 7 && k === 0 && FALL[i].y > DC.y - RK[0] - fallR[i])) continue; for (const [p, r] of L[k]) if (r) hit(FALL[i], fallR[i], p, r, `fall ${i} x strand ${k}`); }
      }
      // every strand's lower rows and the big drop against the curtain's face (a strand's own finger aside: it grows from it)
      const pv = V();
      for (let i = 0; i <= ROWS; i += 2) for (let j = FRONT / 2; j <= FRONT * 1.5; j += 2) {
        sheet.at(i, j, pv);
        hit(DC, RK[0], pv, 0, 'big drop x curtain');
        for (let k = 0; k < NS; k++) if (k > 5 || Math.abs(colXi[j] - ST[k].xi) > 0.3) for (let r = 16; r < NR; r += 3) if (L[k][r][1]) hit(L[k][r][0], L[k][r][1], pv, 0, `strand ${k} x curtain`);
      }
      return { pen, info };
    };

    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
