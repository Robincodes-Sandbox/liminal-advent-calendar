/* Day 15: the nest, round 13 (decision D153; round 12's is day15-nest.js, the 5 Dec module day15-net.js).
 * Robin set no note on day 15 itself; the bar is days 1 to 13 at the calendar's framing (docs/entities/day15.md).
 *
 * An egg sac built in layers, after an orb weaver's (a lining the eggs lie on, a darker cover outside it, the
 * whole "a ball with an upturned neck") and a weaver bird's nest (begun as a ring, the wall woven over and
 * under): a cover of two families of twelve strands, blue one way and bone the other, each passing over then
 * under the other family at every crossing; a pale faceted lining inside the back half, which the eggs sit on;
 * a rim ring and a neck collar of two plies twisted; a two-ply rope from the neck to the iron ring in the attic
 * floor. Seven eggs sit on the lining, each in a collar of thread, each a waxy shell with a slit eye set in it
 * (D152) that turns in its collar as an eye turns in a socket. An eighth collar near the rim holds an empty
 * split shell, and one thread runs from it over the rim and hangs down (D155).
 *
 * When the door opens it crawls forward on its rope, dashes for the door until the rope comes taut, leaves
 * through the mouth and travels out over the face of the calendar, growing as it clears it (D154), turns half
 * out like a pot, throws four guy lines (three onto the calendar's face, each sticking with an attachment disc,
 * a fan of short threads; one to its own folded boards), and then the stuck lines haul: the bowl is pulled
 * fully open and to its full size, the rim drawn out to a point where each loaded line leaves it. The eggs
 * turn round to look at you, the last one late. Then it lets go, closes and is drawn home.
 *
 * Built on the entity system: one beat script (entities/beats.js), no freezes (D122.15); the wall's seven
 * sections, collar to rim, each a set of springs (entities/spring.js), its area kept as it opens; the rope an
 * XPBD chain (entities/xpbd.js) paid out through the ring; the guy lines a spring per row; the eggs a spring
 * each for the turn and three for where they look; strands (entities/strands.js) for every thread; the lining a
 * CPU surface (entities/surface.js); the eyes eye.js (makeEyes); the stage (entities/stage.js) for where and
 * how large it hangs. No light at run time: the amber is emissive.
 * Static form: the closed sac low at the back of the attic, rope slack to the ring, six eyes looking out
 * through the mouth and one turned away, the empty shell inside the rim with its thread hanging short.
 * Woken: six eyes follow the pointer, each on its own spring, and the sac swells and leans. Replay: from 0.
 * Motion: docs/MOTION.md. Spec and sources: docs/entities/day15.md. */

import { makeEyes } from './eye.js';
import { makeBeats } from '../entities/beats.js';
import { makeSprings, followLeader } from '../entities/spring.js';
import { makeXPBD } from '../entities/xpbd.js';
import { makeStrands } from '../entities/strands.js';
import { makeSurface } from '../entities/surface.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const NS = 7;                                   // wall sections, collar (0) to rim (6)
const NA = 12, NB = 12, ROWS = 64, RADIAL = 5;    // cover strands
const FR = 96;                                  // rows of each ply of the ring, the collar and the rope
const NR = 28;                                  // rope particles
const GUYS = 4, GR = 18, FAN = 5, FANR = 5;     // guy lines, their rows; threads of an attachment disc
const EGGS = 7, LATE = 4;
const T_A = 0.013, T_B = 0.012, T_RING = 0.0125, T_COL = 0.0105, T_ROPE = 0.0085, T_GUY = 0.0105, T_DRIP = 0.006;
const LIFT = 0.013;                             // the cover's under strand, above the shell
const GAP = (T_A + T_B) * 1.2;                  // an over strand above an under one
const COVER = LIFT + GAP + T_B;                 // how far the cover reaches outside the shell
const INSET = 0.004;                            // the lining, inside the shell
// the shell: a spherical cap of radius R and opening angle a from the back pole; its area is kept as it opens
const R_S = 0.24, A_S = 2.45, R_OPEN = 0.42;
const AREA = R_S * R_S * (1 - Math.cos(A_S));   // area / 2 pi
const F0 = (1 - Math.cos(0.44)) / (1 - Math.cos(A_S));   // the collar's share of it
const F_CUSH = 0.5, F_EGG = 0.33, F_HUSK = 0.8, HUSK_AZ = -1.31;   // shares of the area: the lining's edge, the egg ring, the empty shell
const TWIST = 1.25 * Math.PI;
const RING_TW = 11, COL_TW = 6;                 // turns of the plies round the ring and the collar
const S_EGG = 0.08;
const P_S = 0.52;                               // the static sac's mouth tilted up towards the door
const DROP = 6.3;                               // presentFor: the way home is in the script
const TILT_Y = 0.42, TILT_P = -0.22;                // once out it hangs three-quarter on, so its wall and its inside both show
const SBIG = 3.4;                               // D154: its size out over the calendar, against its size in the room

export default {
  name: 'The nest',
  presentFor: DROP,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const D122 = chosen('D122.15'), D151 = chosen('D151'), D152 = chosen('D152');
    const D154 = chosen('D154'), D155 = chosen('D155');
    const stage = makeStage(kit);

    /* ---- meshes ---- */
    const blue = makeStrands(kit, kit.mat(PALETTE.blue, { rough: 0.62 }), { count: NA, rows: ROWS, radial: RADIAL });
    const bone = makeStrands(kit, kit.mat(PALETTE.bone, { rough: 0.7 }), { count: NB + 1, rows: ROWS, radial: RADIAL });   // the last is the hatched egg's thread
    const ply = makeStrands(kit, kit.mat(PALETTE.slate, { rough: 0.55 }), { count: 6, rows: FR, radial: 5 });   // ring, collar, rope: two plies each
    const guys = makeStrands(kit, kit.mat(kit.tint(PALETTE.bone, 0.15), { rough: 0.8, transient: true }), { count: GUYS, rows: GR, radial: 5 });
    const fans = makeStrands(kit, kit.mat(kit.tint(PALETTE.bone, 0.15), { rough: 0.8, transient: true }), { count: 3 * FAN, rows: FANR, radial: 4 });
    const cush = makeSurface(kit, kit.mat(kit.blend(PALETTE.bone, PALETTE.amber, 0.22), { rough: 0.95, flat: true, side: 'double' }), { cols: 56, rows: 12 });
    const eggGeo = new THREE.SphereGeometry(1, 22, 16); eggGeo.scale(0.8, 0.8, 1.05);
    const eggs = kit.instanced(eggGeo, kit.mat(kit.blend(PALETTE.amber, PALETTE.bone, 0.28), { rough: 0.4, emissive: 0.3, glow: PALETTE.amber }), EGGS);
    const cupGeo = new THREE.TorusGeometry(0.52, 0.17, 7, 18);
    const cups = kit.instanced(cupGeo, kit.mat(PALETTE.slate, { rough: 0.6 }), EGGS + 1);
    const huskGeo = new THREE.SphereGeometry(1, 16, 9, 0, TAU, 0, Math.PI * 0.56); huskGeo.rotateX(-Math.PI / 2); huskGeo.scale(0.8, 0.8, 1.05);
    const husk = kit.instanced(huskGeo, kit.mat(kit.blend(PALETTE.amber, PALETTE.bone, 0.6), { rough: 0.6, side: 'double' }), 1);
    const knotGeo = new THREE.SphereGeometry(1, 10, 7);
    const knots = kit.instanced(knotGeo, kit.mat(kit.tint(PALETTE.bone, 0.15), { rough: 0.8, transient: true }), 3);
    root.add(cush.mesh, blue.mesh, bone.mesh, ply.mesh, guys.mesh, fans.mesh, eggs, cups, husk, knots);
    // D152: an eye.js slit eye set in each egg; alt, the 5 Dec ink slit
    const eyes = D152 ? makeEyes(kit, EGGS, { pupil: 'slit', seed: 1515, lidOpen: 0.92, palette: { skin: kit.blend(PALETTE.amber, PALETTE.redDark, 0.4), iris: kit.tint(PALETTE.blue, 0.25), inner: kit.tint(PALETTE.blue, 0.6) } }) : null;
    const slits = D152 ? null : kit.instanced(new THREE.SphereGeometry(1, 14, 8), kit.mat(PALETTE.ink, { rough: 0.3 }), EGGS);
    if (eyes) { eyes.group.traverse((o) => { o.frustumCulled = false; }); root.add(eyes.group); }
    if (slits) root.add(slits);

    /* ---- where things are ---- */
    const RING_AT = V(-0.225, -0.49, -1.066), JARS_AT = V(-0.24, 0.28, -1.2);
    const PS = V(0.06, -0.29, -1.009);           // the static sac's back pole
    const MOUTH = V(0.0, -0.01, 0.2);            // where the pole arrives in the doorway
    const NEAR = V(0.02, 0.03, 0.4);             // round 12's place for it, 0.4 in front of its own door (D154 alt)
    const OUTC = V(), OUTPOLE = V();             // where its middle hangs once out, and its back pole then
    // where on the wall each line leaves: three on the rim, the last on the collar towards the boards
    const GUY_AZ = [0.72 * Math.PI, -0.08 * Math.PI, 1.3 * Math.PI, Math.PI];
    // D154: the calendar's face anchors, from where it hangs; alt: round 12's, close round its own door
    const FAR = [[-2.1, 0.75], [2.3, 0.25], [-1.9, -1.7]];
    const CLOSE = [V(-w2 - 0.46, h2 + 0.14, 0), V(w2 + 0.5, -0.14, 0), V(-w2 - 0.4, -h2 - 0.34, 0)];
    const PULL = V(-0.8, 0.1, -0.6).normalize(); // the boards line's tug on the sac

    /* ---- the script ---- */
    const OPEN_HOW = D122 ? 'smooth' : 'snap', HOME_HOW = D122 ? 'smooth' : 'snap';
    const GA = [3.0, 3.14, 3.28, 3.42], GL = [5.2, 5.28, 5.36, 5.36];
    const script = makeBeats({
      init: { go: 0, out: 0, open: 0, grow: 0, haul: 0, face: 0, slack: 0.3, g0: 0, g1: 0, g2: 0, g3: 0, tug: 0, turn: 0, late: 0, hk: 1, sway: 0 },
      beats: [
        // the crawl: forward on its rope, slow and even, the rope dragging behind
        { at: 0.04, dur: 1.65, how: 'creep', set: { go: 0.62, slack: 0.12 }, cue: ['creak', { strength: 0.3, bulk: 0.5 }] },
        { at: 0.04, dur: 0.5, how: 'smooth', set: { sway: 1 } },
        { at: 0.9, cue: ['scrape', { strength: 0.2, bulk: 0.35, minor: true }] },
        { at: 1.4, cue: ['scrape', { strength: 0.3, bulk: 0.35, minor: true }] },
        { at: 0.3, dur: 1.75, how: 'smooth', set: { face: 1 } },
        // the dash: the mouth lunges for the door, the rope comes taut a frame later
        { at: 1.69, dur: 0.36, how: 'strike', set: { go: 1 }, cue: ['snap', { strength: 0.45, bulk: 0.3 }] },
        { at: 1.71, dur: 0.06, how: 'lunge', set: { slack: 0 } },
        { at: 1.69, dur: 0.3, how: 'smooth', set: { sway: 0 } },
        { at: 2.05, cue: ['thud', { strength: 0.8, bulk: 0.85 }] },
        { at: 2.14, cue: ['thud', { strength: 0.45, bulk: 0.7 }] },
        // out through the mouth and over the calendar, closed, growing as it clears the face (D154)
        { at: 2.12, dur: 0.8, how: 'smooth', set: { out: 1 }, cue: ['scrape', { strength: 0.3, bulk: 0.4 }], cueAt: 0.1 },
        { at: 2.12, dur: 0.8, how: 'smooth', set: { grow: 0.55 } },
        // turned half out, like a pot (area kept)
        { at: 2.6, dur: 0.45, how: OPEN_HOW, set: { open: 0.55 }, cue: ['creak', { strength: 0.3, bulk: 0.45 }] },
        // the guy lines: thrown, and they stick
        ...GA.flatMap((at, i) => [
          { at, dur: 0.05, how: 'strike', set: { [`g${i}`]: 1 }, cue: ['snap', { strength: 0.4, bulk: 0.15 }], cueAt: 0.065 },
        ]),
        // the haul: the stuck lines shorten, and the bowl is pulled fully open and to its full size
        { at: 3.5, dur: 0.3, how: 'smooth', set: { haul: 1 }, cue: ['creak', { strength: 0.45, bulk: 0.6 }] },
        { at: 3.5, dur: 0.3, how: OPEN_HOW, set: { open: 1 } },
        { at: 3.5, dur: 0.3, how: 'smooth', set: { grow: 1 } },
        { at: 3.78, cue: ['thud', { strength: 0.6, bulk: 0.7 }] },
        // the boards line tugs the boards in slow eased pulls
        ...[3.9, 4.35, 4.8].flatMap((at) => [
          { at, dur: 0.18, how: 'smooth', set: { tug: 1 }, cue: ['tick', { strength: 0.22, bulk: 0.3, minor: true }], cueAt: 0.04 },
          { at: at + 0.18, dur: 0.22, how: 'smooth', set: { tug: 0 } },
        ]),
        // six eggs turn at once in their collars to look out, each landing on its own spring; the last one later
        { at: 3.95, dur: 0.04, how: 'strike', set: { turn: 1 }, cue: ['wet', { strength: 0.55, bulk: 0.25 }], cueAt: 0.05 },
        { at: 4.7, dur: 0.04, how: 'strike', set: { late: 1 }, cue: ['tick', { strength: 0.3, bulk: 0.06 }], cueAt: 0.08 },
        // the lines let go, one after another, and spring back to the sac
        ...GL.map((at, i) => ({ at, dur: 0.035, how: 'strike', set: { [`g${i}`]: 0 }, cue: ['snap', { strength: 0.4 - 0.05 * i, bulk: 0.2 }], cueAt: 0.045 })),
        // the last egg turns away again, the sac closes and is drawn home on its rope, slowing as it lands
        { at: 5.3, dur: 0.45, how: HOME_HOW, set: { open: 0 }, cue: ['creak', { strength: 0.3, bulk: 0.55 }], cueAt: 0.05 },
        { at: 5.3, dur: 0.3, how: 'smooth', set: { haul: 0 } },
        { at: 5.42, dur: 0.3, how: 'smooth', set: { late: 0 } },
        { at: 5.36, dur: 0.68, how: 'smooth', set: { out: 0 }, cue: ['scrape', { strength: 0.25, bulk: 0.35 }] },
        { at: 5.36, dur: 0.6, how: 'smooth', set: { grow: 0 } },
        { at: 5.6, dur: 0.4, how: 'smooth', set: { face: 0 } },
        { at: 5.88, dur: 0.4, how: HOME_HOW, set: { go: 0 }, cue: ['scrape', { strength: 0.2, bulk: 0.35, minor: true }], cueAt: 0.1 },
        { at: 5.95, dur: 0.33, how: 'smooth', set: { slack: 0.3 } },
        { at: 5.95, dur: 0.33, how: 'smooth', set: { hk: 0 } },
      ],
    });
    // D122.15 alt: the dead stop on arrival, 0.34 s of the whole clock held
    const clock = D122 ? (t) => t : M.freeze([[2.05, 0.34, 0]]);

    /* ---- the wall: seven sections, each [pole x, y, z, open, grow, yaw, pitch] on springs, the rim stiffest ---- */
    const NC = 7;
    const OM = Array.from({ length: NS * NC }, (_, i) => lerp(22, 36, (Math.floor(i / NC) / (NS - 1)) ** 2));   // the collar heavy, the rim quick; close enough that the rim never overtakes the eggs on the way home
    const body = makeSprings(NS * NC, { omega: OM });
    const sec = Array.from({ length: NS }, () => ({ pole: V(), c: V(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), d: V(0, 0, 1), R: R_S, a: A_S, g: 1 }));
    const Z = V(0, 0, 1), UP = V(0, 1, 0), XA = V(1, 0, 0), ORIGIN = V();
    let camYaw = 0, camPitch = 0.06, Gout = 1;
    // how much of its growth a section may have at z: none until its back pole is in front of the face
    const grown = (z) => sm(clamp01((z - 0.06) / 0.22));
    const goalPole = (tt, out) => {
      const go = script.get('go', tt), o = script.get('out', tt), tug = script.get('tug', tt);
      if (o > 0) stage.route(o, MOUTH, OUTPOLE, out); else out.lerpVectors(PS, MOUTH, go);
      return out.addScaledVector(PULL, 0.03 * tug * lerp(1, Gout, o));
    };
    const gp = V();
    const bodyGoal = (tt, g) => {
      const ct = clock(tt);
      goalPole(ct, gp);
      const face = script.get('face', ct), open = script.get('open', ct), o3 = D154 ? script.get('out', ct) : 0;
      const G = 1 + (Gout - 1) * script.get('grow', ct) * grown(gp.z);
      for (let k = 0; k < NS; k++) {
        const b = k * NC;
        g[b] = gp.x; g[b + 1] = gp.y; g[b + 2] = gp.z; g[b + 3] = open; g[b + 4] = G;
        g[b + 5] = camYaw * face + TILT_Y * o3; g[b + 6] = lerp(P_S, camPitch, face) + TILT_P * o3;
      }
    };

    /* ---- eggs: a spring each for the turn, three each for where they look (performance), two each when woken ---- */
    const TURN_OM = [40, 30, 22, 17, 45, 26, 34];
    const turnS = makeSprings(EGGS, { omega: TURN_OM });
    const aimS = makeSprings(EGGS * 3, { omega: Array.from({ length: EGGS * 3 }, (_, i) => [9, 7, 12, 6, 10, 8, 13][Math.floor(i / 3)]) });
    const hovS = makeSprings(EGGS * 2, { omega: Array.from({ length: EGGS * 2 }, (_, i) => [8, 5.5, 11, 4.5, 9, 6.5, 12.5][i >> 1]) });
    const camL = V(0.4, 0.5, 7), ptr = V();
    const eggAz = (i) => (i === 0 ? 0 : ((i - 1) / 6) * TAU + 0.26);
    const AWAY_J = Array.from({ length: EGGS }, (_, i) => V(0.3 * (M.hash(i, 3) - 0.5), -0.35 + 0.2 * M.hash(i, 5), 0));
    const LOOK_STATIC = V(0, 0.25, 1).normalize();
    const E = Array.from({ length: EGGS }, () => ({ p: V(), s: S_EGG, q: new THREE.Quaternion(), turn: 0, front: V() }));

    /* ---- the rope: an XPBD chain from the ring (0) to the collar (NR - 1), its length paid out through the ring ---- */
    const rope = makeXPBD(NR, { step: 1 / 120, sub: 2, damping: 0.04, gravity: [0, -3, 0] });
    const links = Array.from({ length: NR - 1 }, (_, i) => rope.distance(i, i + 1, 0.05, 0));
    rope.w[0] = 0; rope.w[NR - 1] = 0;
    const ringP = V(), anc = V(), ancPrev = V(), ropeP = Array.from({ length: NR }, () => V());
    let ancT = -1, ancPrevT = -1;
    const ancAt = (tt, out) => {
      if (ancPrevT < 0 || ancT <= ancPrevT || tt >= ancT) return out.copy(anc);
      return out.lerpVectors(ancPrev, anc, clamp01((tt - ancPrevT) / (ancT - ancPrevT)));
    };
    const sagCurve = (A, B, slack, i, out) => {
      const u = i / (NR - 1), d = A.distanceTo(B);
      out.lerpVectors(A, B, u); out.y -= d * 0.61 * Math.sqrt(Math.max(0, slack)) * 4 * u * (1 - u);
      return out;
    };
    const ta = V(), tb = V(), vc = V();
    const ropePose = (tt, X) => {
      ancAt(tt, ta);
      const sl = script.get('slack', clock(tt));
      for (let i = 0; i < NR; i++) { sagCurve(ringP, ta, sl, i, tb); X[3 * i] = tb.x; X[3 * i + 1] = tb.y; X[3 * i + 2] = tb.z; }
    };
    let ropeLen = 0.05;
    const setRest = (L) => { ropeLen = L; for (const c of links) c.rest = L; };
    const ropeRest = (tt) => { ancAt(tt, ta); setRest(ringP.distanceTo(ta) * (1 + 0.9 * script.get('slack', clock(tt))) / (NR - 1)); };
    const ropeHit = (i, p) => { vc.set(p.x, p.y, p.z); offNet(vc, 2 * T_ROPE); kit.keepOut(vc, 2 * T_ROPE + 0.004); p.x = vc.x; p.y = vc.y; p.z = vc.z; };
    const ropeRad = (i) => 2 * T_ROPE + 0.004;

    /* ---- guy lines: a spring per row on how far out it is, the tip stiffest ---- */
    const GOM = Array.from({ length: GUYS * GR }, (_, i) => lerp(34, 80, (i % GR) / (GR - 1)));
    const guyS = makeSprings(GUYS * GR, { omega: GOM });
    const guyGoal = (tt, gg) => { const c = clock(tt); for (let i = 0; i < GUYS; i++) { const e = script.get(`g${i}`, c); for (let j = 0; j < GR; j++) gg[i * GR + j] = e; } };
    const GP = Array.from({ length: GUYS }, () => Array.from({ length: GR }, () => V()));
    const GRad = Array.from({ length: GUYS }, () => new Float32Array(GR));
    const H = Array.from({ length: GUYS }, () => V()), A = Array.from({ length: GUYS }, () => V());
    const ext = new Float32Array(GUYS), load = new Float32Array(GUYS);
    const fanP = Array.from({ length: FANR }, () => V()), fanR = new Float32Array(FANR);
    // the hatched egg's thread trails behind the rim on two slow springs
    const dripS = makeSprings(2, { omega: 5 });
    let dripX = 0, dripZ = 0;
    const dripGoal = (tt, g) => { g[0] = dripX; g[1] = dripZ; };

    /* ---- scratch ---- */
    const v1 = V(), v2 = V(), v3 = V(), sA = V(), sB = V(), nrm = V(), sc = V(), er = V(), e2 = V(), cP = V(), tn = V();
    const eulTmp = new THREE.Euler();
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    const m4 = new THREE.Matrix4();
    const lookQ = (dir, out) => out.setFromRotationMatrix(m4.lookAt(dir, ORIGIN, UP));
    const threadPts = Array.from({ length: ROWS }, () => V()), threadRad = new Float32Array(ROWS);
    const plyP = [0, 1].map(() => Array.from({ length: FR }, () => V())), plyR = new Float32Array(FR);
    const threads = [];
    for (let f = 0; f < 2; f++) for (let i = 0; i < (f ? NB : NA); i++) threads.push({ f, c: i, b0: (i / (f ? NB : NA)) * TAU + f * Math.PI / NB, dir: f ? -1 : 1, T: f ? T_B : T_A });

    // a point on section S's shell: polar angle al from the back pole, azimuth az, at radius rad
    const onShell = (S, al, az, rad, out) => {
      const s = Math.sin(al);
      return out.set(s * Math.cos(az) * rad, s * Math.sin(az) * rad, -Math.cos(al) * rad).applyQuaternion(S.q).add(S.c);
    };
    const alF = (S, f) => Math.acos(Math.max(-1, Math.min(1, 1 - f * (1 - Math.cos(S.a)))));
    // a loaded guy line draws the wall out to a point where it leaves the rim
    const bump = (u, az) => {
      let b = 0;
      for (let i = 0; i < 3; i++) if (load[i] > 0) b += load[i] * Math.exp((Math.cos(az - GUY_AZ[i]) - 1) / 0.07);
      const u2 = u * u;
      return 0.15 * u2 * u2 * b;
    };
    // a point of the wall at share f of its area from the back pole (F0 the collar, 1 the rim), az round it, dr
    // out from the shell in the sac's own scale; wallG is the scale there
    let wallG = 1;
    function wallPt(f, az, dr, out) {
      if (f <= F0) { const L = sec[0]; wallG = L.g; return onShell(L, alF(L, f), az, L.R + dr * L.g, out); }
      const u = (f - F0) / (1 - F0), x = u * (NS - 1), i0 = Math.min(NS - 2, Math.floor(x)), fr = x - i0, L0 = sec[i0], L1 = sec[i0 + 1];
      const k = 1 + bump(u, az);
      onShell(L0, alF(L0, f), az, (L0.R + dr * L0.g) * k, sA);
      onShell(L1, alF(L1, f), az, (L1.R + dr * L1.g) * k, sB);
      wallG = lerp(L0.g, L1.g, fr);
      return out.lerpVectors(sA, sB, fr);
    }
    // keep a line's point off the sac's shells
    function offNet(p, r) {
      for (let n = 0; n < 3; n++) {
        const L = sec[n === 0 ? 0 : n === 1 ? 3 : NS - 1];
        v3.copy(p).sub(L.c);
        const d = v3.length(), out = L.R + COVER * L.g + r + 0.004;
        if (d >= out || d < 1e-6) continue;
        v3.applyQuaternion(L.qi);
        const al = Math.acos(Math.max(-1, Math.min(1, -v3.z / d)));
        if (al > L.a + 0.3) continue;
        p.sub(L.c).multiplyScalar(out / d).add(L.c);
      }
      return p;
    }
    // an anchor on the face keeps off its own opening and any open neighbour's
    function offHoles(p, m) {
      const push = (x, y, hw, hh) => {
        const dx = Math.abs(p.x - x) - hw - m, dy = Math.abs(p.y - y) - hh - m;
        if (dx >= 0 || dy >= 0) return;
        if (dx > dy) p.x = x + Math.sign(p.x - x || 1) * (hw + m); else p.y = y + Math.sign(p.y - y || 1) * (hh + m);
      };
      push(0, 0, w2, h2);
      const ns = kit.neighbours();
      for (let i = 0; i < ns.length; i++) if (ns[i].open) push(ns[i].x, ns[i].y, ns[i].w / 2, ns[i].h / 2);
      return p;
    }
    // two plies twisted round a closed ring on section S at polar angle al (the rim ring, the neck collar)
    let air = false;
    function plyRing(S, al, T, turns, c0, loaded) {
      for (let j = 0; j < FR; j++) {
        const az = (j / (FR - 1)) * TAU;
        onShell(S, al, az, (S.R + (LIFT + GAP / 2) * S.g) * (loaded ? 1 + bump(1, az) : 1), cP);
        er.subVectors(cP, S.c).normalize();
        e2.copy(S.d).addScaledVector(er, -S.d.dot(er)).normalize();
        const ph = turns * az, r = T * S.g;
        for (let p = 0; p < 2; p++) {
          const a = ph + p * Math.PI;
          plyP[p][j].copy(cP).addScaledVector(er, Math.cos(a) * r).addScaledVector(e2, Math.sin(a) * r);
          if (!air) kit.keepOut(plyP[p][j], r);
        }
        plyR[j] = r;
      }
      ply.set(c0, plyP[0], plyR); ply.set(c0 + 1, plyP[1], plyR);
    }
    const cushWrite = (i, j, uu, vv, out) => {
      const az = uu * TAU, fe = F_CUSH + 0.035 * Math.sin(5 * az + 0.6) + 0.02 * Math.sin(9 * az + 2.1);
      // pleated: fourteen folds run from the middle to the edge, deeper towards it
      wallPt(Math.max(1e-4, vv * fe), az, -INSET + 0.009 * vv * (0.5 + 0.5 * Math.sin(14 * az)), out);
      if (!air) kit.keepOut(out, 0.003);
    };

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    let now = 0, prevT = -1;
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: name === 'snap' || name === 'tick' ? H[0] : sec[NS - 1].c });
    }

    /* ---- state ---- */
    const follow = kit.follow({ hold: 0.4, cut: 0.75, rate: 1.0 });
    let woke = null, lastWoke = null, lastKey = '';
    let probe = {};
    const huskP = V();

    const pt = (p, r) => [p.x, p.y, p.z, r];
    const sAt = (st, c, i) => { const a = st.at(c, i); return pt(a.p, a.r); };
    root.userData.parts = [
      { name: 'blue strand', group: 'net', objects: [blue.mesh], probe: () => [0, 12, 25, 38, 50, 63].map((i) => sAt(blue, 0, i)) },
      { name: 'bone strand', group: 'net', objects: [bone.mesh], probe: () => [0, 12, 25, 38, 50, 63].map((i) => sAt(bone, 2, i)) },
      { name: 'rim ring', group: 'net', objects: [ply.mesh], probe: () => [sAt(ply, 0, 24)] },
      { name: 'lining', group: 'net', objects: [cush.mesh], probe: () => [pt(cush.at(5, 9, v1), 0.01)] },
      { name: 'rope', group: 'net', objects: [], probe: () => [24, 48, 72].map((i) => sAt(ply, 4, i)) },
      ...Array.from({ length: GUYS }, (_, i) => ({ name: `guy line ${i + 1}`, group: 'net', objects: i ? [] : [guys.mesh, fans.mesh, knots], probe: () => [sAt(guys, i, 6), sAt(guys, i, 12)] })),
      { name: 'middle egg', group: 'eggs', objects: [eggs, cups, ...(eyes ? [eyes.group] : [slits])], probe: () => [pt(E[0].front, E[0].s * 0.3)] },
      { name: 'ring eggs', group: 'eggs', objects: [], probe: () => [1, 3, 5].map((i) => pt(E[i].front, E[i].s * 0.3)) },
      { name: 'late egg', group: 'eggs', objects: [], probe: () => [pt(E[LATE].front, E[LATE].s * 0.3)] },
      { name: 'empty shell', group: 'net', objects: [husk], probe: () => [pt(huskP, S_EGG * 0.5)] },
    ];
    // the eggs ride the sac: while it crawls, dashes, travels, is hauled open and is drawn home they move as its wake (MOTION.md)
    root.userData.wake = { groups: ['eggs'], at: [[0.04, 3.8], [5.2, 6.3]] };
    root.userData.probe = () => probe;

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const K = staticPose ? 1 : Math.max(sm(clamp01(s.settle || 0)), fs), live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { ...lastWoke, wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
        const t = staticPose ? 0 : s.t, ct = clock(t);
        const sounding = !staticPose && !woke && fs < 0.5 && (s.settle || 0) < 1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        const g = (ch) => script.get(ch, ct);
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const key = `${s.phase}|${t}|${woke ? woke.wake : -1}|${s.t}`;
        const fresh = key !== lastKey; lastKey = key;
        if (fresh) { blue.begin(); bone.begin(); ply.begin(); guys.begin(); fans.begin(); }
        stage.view();
        const room = presenting ? kit.interior : null;
        const ringProp = kit.interior?.prop?.('ring') ?? null, jarsProp = kit.interior?.prop?.('jars') ?? null;
        ringP.copy(ringProp ? ringProp.p : RING_AT);
        kit.keepOut(ringP, 2 * T_ROPE + 0.004);

        // ---- where it hangs once out, how large, and which way it faces (D151, D154)
        if (D151 && D154) {
          stage.toward(stage.cam.pos.length() - (R_OPEN * SBIG + 0.3), OUTC);
          const F = kit.face();
          if (F) {   // over the face of the calendar: pulled towards its middle
            v1.set((F.x0 + F.x1) / 2 - OUTC.x, (F.y0 + F.y1) / 2 - OUTC.y, 0);
            const l = v1.length();
            if (l > 1e-3) OUTC.addScaledVector(v1, Math.min(0.9, l) / l);
          }
          stage.safe(OUTC, R_OPEN * SBIG, OUTC);
          const G0 = Math.min(SBIG, stage.maxScale(OUTC, R_OPEN));
          Gout = G0 * stage.fitView(OUTC, R_OPEN * G0);
        } else if (D151) {
          OUTC.copy(NEAR).add(v2.set(0, 0, R_OPEN));
          const G0 = Math.min(1.5, stage.maxScale(OUTC, R_OPEN));
          Gout = G0 * stage.fitView(OUTC, R_OPEN * G0);
        } else { OUTC.copy(MOUTH).add(v2.set(0, 0, R_OPEN)); Gout = 1; }
        v2.subVectors(stage.cam.pos, OUTC).normalize();
        camYaw = Math.atan2(v2.x, v2.z); camPitch = Math.asin(Math.max(-1, Math.min(1, v2.y)));
        if (D151 && D154) {
          const y = camYaw + TILT_Y, pp = camPitch + TILT_P;
          OUTPOLE.copy(OUTC).addScaledVector(v2.set(Math.sin(y) * Math.cos(pp), Math.sin(pp), Math.cos(y) * Math.cos(pp)), -R_OPEN * Gout);
        }
        else OUTPOLE.copy(D151 ? NEAR : MOUTH);

        // ---- the guy lines' springs first: a stuck line loads the rim
        if (!staticPose) guyS.advance(t, guyGoal);
        const tug = g('tug'), haul = g('haul');
        for (let i = 0; i < GUYS; i++) {
          ext[i] = staticPose ? 0 : guyS.x[i * GR + GR - 1] * live;
          load[i] = clamp01((ext[i] - 0.9) * 10) * (i < 3 ? 0.25 + 0.75 * haul : tug);
        }

        // ---- the wall: springs on the script's clock, blended to the static form (and the woken lean) by K
        if (!staticPose) body.advance(t, bodyGoal);
        const hk = g('hk') * live;
        const sway = g('sway');
        const bt = Wk && staticPose ? (s.t || 0) : t;
        const breath = Math.max(hk, 0.5 * wl);
        air = !staticPose;
        for (let k = 0; k < NS; k++) {
          const S = sec[k], b = k * NC, x = body.x;
          const yawW = Wk ? 0.18 * Wk.yaw * wl : 0, pitW = Wk ? 0.14 * Wk.pitch * wl : 0;
          const ph = 0.16 * k;
          let px = PS.x, py = PS.y, pz = PS.z, open = 0, G = 1, yaw = yawW, pitch = P_S + pitW;
          if (!staticPose) {
            px = lerp(x[b], px, K); py = lerp(x[b + 1], py, K); pz = lerp(x[b + 2], pz, K);
            open = lerp(x[b + 3], 0, K); G = lerp(x[b + 4], 1, K); yaw = lerp(x[b + 5], yaw, K); pitch = lerp(x[b + 6], pitch, K);
            // never wider than the opening while its back is level with the face, whatever its spring says
            G = Math.max(0.6, Math.min(G, 1.4 + (SBIG - 1.4) * grown(pz)));
          }
          // breathing, a circle so it never stands still, rippling from the collar to the rim; and the crawl's sway
          const w = TAU * (bt / 2.3 - ph * 0.06);   // the ripple reaches the rim about 0.14 s after the collar
          const hang = G * grown(pz);
          px += 0.012 * G * breath * Math.sin(w) + 0.02 * sway * live * Math.sin(TAU * (t / 0.62 - ph * 0.15)) + 0.022 * hang * hk * Math.sin(TAU * (t / 3.7 - ph * 0.03));
          py += 0.012 * G * breath * Math.cos(w);
          yaw += 0.05 * breath * Math.sin(TAU * (bt / 3.1 + 0.2 - ph * 0.045)) + 0.1 * hk * grown(pz) * Math.sin(TAU * (t / 4.3 - ph * 0.03));
          pitch += 0.04 * breath * Math.sin(TAU * (bt / 2.7 + 0.5 - ph * 0.05));
          S.pole.set(px, py, pz);
          const Rn = lerp(R_S, R_OPEN, open);
          S.a = Math.acos(Math.max(-1, Math.min(1, 1 - AREA / (Rn * Rn))));
          S.g = G;
          S.R = Rn * G * (1 + 0.06 * wl + 0.025 * breath * Math.sin(TAU * (bt / 1.9 - ph * 0.075)));
          S.d.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
          S.q.setFromUnitVectors(Z, S.d); S.qi.copy(S.q).invert();
          S.c.copy(S.pole).addScaledVector(S.d, S.R);
          // out in front, its wall stays clear of the face: the frame's lips and the neighbours' boards stand a little proud of it
          if (pz > 0.06) {
            const Rr = (S.R + COVER * G) * (k >= NS - 2 ? 1.16 : 1);
            const zmin = S.c.z - Rr * Math.cos(Math.max(0, Math.acos(Math.max(-1, Math.min(1, S.d.z))) - S.a));
            const need = 0.09 * grown(pz);
            if (zmin < need) { S.c.z += need - zmin; S.pole.z += need - zmin; }
          }
          // the sac keeps off the walls and the boards as a whole, section by section; its rim brushes the boards on the way out
          const reach = S.R + COVER * G + 0.006;
          if (!kit.clear(S.c, reach * 1.3 + 0.08)) {
            air = false;
            v1.copy(S.c); kit.keepOut(v1, reach, presenting && k === NS - 1 && pz < 0.45 ? 0.35 : 0);
            S.c.copy(v1); S.pole.copy(S.c).addScaledVector(S.d, -S.R);
          }
        }
        const RIM = sec[NS - 1], BACK = sec[0];

        // ---- the cover: two families laid on the shells, each over then under the other at every crossing
        for (const th of threads) {
          const N = th.f ? NB : NA;
          for (let j = 0; j < ROWS; j++) {
            const u = j / (ROWS - 1);
            const c = Math.cos(Math.PI * (u * N * TWIST / Math.PI - 0.5));
            wallPt(F0 + (1 - F0) * u, th.b0 + th.dir * TWIST * u, LIFT + GAP * (th.f ? 1 - c : 1 + c) / 2, threadPts[j]);
            const r = th.T * wallG * (1 - 0.25 * u) * Math.min(1, 0.3 + u * 12, 0.25 + (1 - u) * 14);
            if (!air) kit.keepOut(threadPts[j], r);
            threadRad[j] = r;
          }
          (th.f ? bone : blue).set(th.c, threadPts, threadRad);
        }

        // ---- the lining, pole to its ragged edge
        cush.write(cushWrite); cush.done();

        // ---- the rim ring and the neck collar, two plies each
        const dH = (2 * T_RING + T_A + 0.006) * RIM.g / RIM.R, dC = (2 * T_COL + T_A + 0.006) * BACK.g / BACK.R;
        const alR = alF(RIM, 1) + dH, alC = alF(BACK, F0) - dC;
        plyRing(RIM, alR, T_RING, RING_TW, 0, true);
        plyRing(BACK, alC, T_COL, COL_TW, 2, false);

        // ---- the rope: XPBD from the ring to the bottom of the collar; at rest the sag curve
        onShell(BACK, alC, -Math.PI / 2, BACK.R + (LIFT + GAP / 2) * BACK.g, v1);
        if (!staticPose && fresh) { ancPrev.copy(anc); ancPrevT = ancT; anc.copy(v1); ancT = t; }
        const slackNow = g('slack');
        if (!staticPose) rope.advance(t, ropePose, ropeRest, ropeHit);
        for (let i = 0; i < NR; i++) {
          sagCurve(ringP, v1, staticPose ? 0.3 : lerp(slackNow, 0.3, K), i, ropeP[i]);
          if (!staticPose && K < 1) { v2.set(rope.x[3 * i], rope.x[3 * i + 1], rope.x[3 * i + 2]); ropeP[i].lerp(v2, live); }
          if (!staticPose && i > 0 && i < NR - 2) offNet(ropeP[i], 2 * T_ROPE);
          if (i === 0) ropeP[i].copy(ringP);
          if (i === NR - 1) ropeP[i].copy(v1);
        }
        kit.keepOutChain(ropeP, ropeRad, NR, { from: 1 });
        {
          // drawn collar first, two plies twisted; it is the sac's own thickness once it is out of the door
          let ph = 0;
          const ds = ropeLen * (NR - 1) / (FR - 1);
          for (let j = 0; j < FR; j++) {
            const f = (1 - j / (FR - 1)) * (NR - 1), i0 = Math.min(NR - 2, Math.floor(f));
            cP.lerpVectors(ropeP[i0], ropeP[i0 + 1], f - i0);
            tn.subVectors(ropeP[i0 + 1], ropeP[i0]);
            if (tn.lengthSq() < 1e-10) tn.set(0, 0, 1);
            tn.normalize();
            er.crossVectors(tn, Math.abs(tn.y) > 0.9 ? XA : UP).normalize();
            e2.crossVectors(tn, er);
            const sz = 1 + (BACK.g - 1) * sm(clamp01((cP.z - 0.15) / 0.9));
            const r = T_ROPE * sz * Math.min(1, 0.6 + (j / (FR - 1)) * 20);
            ph += TAU * ds / Math.max(0.11 * sz, 7 * ds);
            for (let p = 0; p < 2; p++) {
              const a = ph + p * Math.PI;
              plyP[p][j].copy(cP).addScaledVector(er, Math.cos(a) * r).addScaledVector(e2, Math.sin(a) * r);
            }
            plyR[j] = r;
          }
          ply.set(4, plyP[0], plyR); ply.set(5, plyP[1], plyR);
        }

        // ---- guy lines: thrown from the sac, the tip leading; three stuck to the face, the last round the edge to the boards
        const F = kit.face();
        for (let i = 0; i < GUYS; i++) {
          const gR = RIM.g, rG = T_GUY * (i < 3 ? gR : BACK.g);
          if (i < 3) {
            onShell(RIM, alR, GUY_AZ[i], (RIM.R + (LIFT + GAP / 2) * gR) * (1 + bump(1, GUY_AZ[i])), H[i]);
            if (D151 && D154) {
              A[i].set(OUTC.x + FAR[i][0], OUTC.y + FAR[i][1], 0);
              if (F) { A[i].x = Math.max(F.x0 + 0.2, Math.min(F.x1 - 0.2, A[i].x)); A[i].y = Math.max(F.y0 + 0.2, Math.min(F.y1 - 0.2, A[i].y)); }
              offHoles(A[i], 0.1);
            } else A[i].copy(CLOSE[i]);
            A[i].z = rG + 0.002;
          } else {
            onShell(BACK, alC, GUY_AZ[i], BACK.R + (LIFT + GAP / 2) * BACK.g, H[i]);
            const f = kit.fold;
            if (f) A[i].set(f.x1 - 0.004, 0.16, Math.max(f.z0 + 0.03, Math.min(f.z1 - 0.004, -0.05)));
            else A[i].set(-w2 + 0.1, 0.16, -0.15);
            const press = presenting && ext[i] > 0.95 ? 0.3 + 0.4 * Math.max(tug, haul * (1 - clamp01((ct - 3.74) / 0.3))) : 0;
            kit.keepOut(A[i], T_GUY, press);
          }
          const tip = ext[i];
          nrm.copy(A[i]).sub(H[i]).cross(Z); if (nrm.lengthSq() < 1e-8) nrm.set(0, 1, 0); nrm.normalize();
          const hum = 0.008 * hk * Math.sin(TAU * (t / 0.41 + i * 0.3));
          const len = H[i].distanceTo(A[i]);
          const lax = i < 3 ? 1 - haul : 0;      // stuck but not yet hauled: it hangs a little
          for (let j = 0; j < GR; j++) {
            const u = j / (GR - 1), e = staticPose ? 0 : Math.max(0, guyS.x[i * GR + j]) * live;
            const p = GP[i][j].lerpVectors(H[i], A[i], u * e);
            // a thrown line droops where it has not yet caught up with its tip, sags until it is hauled, and hums when taut
            p.y -= len * Math.sin(Math.PI * u) * (0.05 * Math.max(0, tip - e) + 0.045 * lax * tip);
            p.addScaledVector(nrm, hum * Math.sin(Math.PI * u) * tip);
            if (j > 0) offNet(p, rG);
            GRad[i][j] = rG * (1.4 - 0.5 * u) * clamp01(tip * 25);
          }
          followLeader(GP[i], (len / (GR - 1)) * 1.15 + 1e-4);
          kit.keepOutChain(GP[i], (j) => GRad[i][j] + 0.006, GR, { from: 1 });
          guys.set(i, GP[i], GRad[i]);
          if (i < 3) {
            // the attachment disc: a knot and a fan of short threads splayed on the face
            const on = clamp01((tip - 0.96) * 40);
            knots.setMatrixAt(i, m4.compose(v2.set(A[i].x, A[i].y, 0.95 * rG * on + 0.003), qa.identity(), sc.set(1.7 * rG * on, 1.7 * rG * on, 0.9 * rG * on)));
            for (let k = 0; k < FAN; k++) {
              const th = i * 1.3 + (k / FAN) * TAU + 0.7 * (M.hash(i * 7 + k, 11) - 0.5);
              const ln = (0.055 + 0.04 * M.hash(i * 7 + k, 13)) * gR * on;
              for (let r = 0; r < FANR; r++) {
                const w = r / (FANR - 1), rr = rG * 0.55 * (1 - 0.5 * w) * on;
                fanP[r].set(A[i].x + Math.cos(th) * ln * w, A[i].y + Math.sin(th) * ln * w, lerp(A[i].z, rr + 0.003, Math.min(1, w * 2.5)));
                fanR[r] = rr;
              }
              fans.set(i * FAN + k, fanP, fanR);
            }
          }
        }
        knots.instanceMatrix.needsUpdate = true;

        // ---- eggs: seated on the lining, each in its collar; turned away, then round in the collar to look out
        const EL = sec[2];
        const target = s.pointerNow && !staticPose ? ptr.set(s.pointerNow.x * 1.8, s.pointerNow.y * 1.8, 1.8 + Math.max(0, EL.c.z)) : null;
        camL.copy(stage.cam.pos);
        if (!staticPose) {
          turnS.advance(t, (tt, gg) => { const c = clock(tt), tu = script.get('turn', c), la = script.get('late', c); for (let i = 0; i < EGGS; i++) gg[i] = i === LATE ? la : tu; });
          aimS.advance(t, (tt, gg) => { const tg = target || camL; for (let i = 0; i < EGGS; i++) { gg[3 * i] = tg.x; gg[3 * i + 1] = tg.y; gg[3 * i + 2] = tg.z; } });
        }
        const alE = alF(EL, F_EGG);
        for (let i = 0; i < EGGS; i++) {
          const e = E[i];
          e.s = S_EGG * EL.g;
          const al = i === 0 ? 0 : alE, az = eggAz(i);
          onShell(EL, al, az, EL.R - INSET * EL.g - 1.05 * e.s, e.p);
          if (!air) kit.keepOut(e.p, e.s * 1.1);
          // its collar, on the lining under it
          onShell(EL, al, az, EL.R - INSET * EL.g - 0.24 * e.s, v1);
          v2.subVectors(EL.c, v1).normalize();
          cups.setMatrixAt(i, m4.compose(v1, lookQ(v2, qa), sc.setScalar(e.s)));
          // turned away: into the wall behind it
          v1.subVectors(e.p, EL.c).normalize().add(v2.copy(AWAY_J[i]).applyQuaternion(EL.q)).normalize();
          lookQ(v1, qa);
          // looking: at the viewer, or the pointer, through its own spring
          if (!staticPose) v2.set(aimS.x[3 * i], aimS.x[3 * i + 1], aimS.x[3 * i + 2]).sub(e.p).normalize();
          else v2.copy(camL).sub(e.p).normalize();
          v2.x += 0.03 * hk * Math.sin(TAU * (t / 1.3 + i * 0.37)); v2.y += 0.03 * hk * Math.cos(TAU * (t / 1.7 + i * 0.21));
          lookQ(v2.normalize(), qb);
          const tu = staticPose ? 0 : clamp01(turnS.x[i]);
          e.q.slerpQuaternions(qa, qb, tu);
          // the static form: six look out (towards the door, or the pointer when woken), the late one is turned away
          if (i === LATE) qb.copy(qa);
          else {
            v2.copy(LOOK_STATIC);
            if (Wk && Wk.eg) v2.applyEuler(eulTmp.set(-Wk.eg[2 * i + 1] * wl * 0.8, Wk.eg[2 * i] * wl * 0.9, 0));
            lookQ(v2, qb);
          }
          e.q.slerp(qb, K);
          e.turn = i === LATE ? lerp(tu, 0, K) : lerp(tu, 1, K);
          eggs.setMatrixAt(i, m4.compose(e.p, e.q, sc.setScalar(e.s)));
          e.front.set(0, 0, 1.08 * e.s).applyQuaternion(e.q).add(e.p);
          if (eyes) {
            const h = eyes.at(i);
            v1.set(0, 0, 0.36 * e.s).applyQuaternion(e.q).add(e.p);
            h.place(v1, e.q, 0.72 * e.s);
            h.setGaze(0.12 * hk * Math.sin(TAU * (t / 1.1 + i * 0.29)), 0.08 * hk * Math.sin(TAU * (t / 1.5 + i * 0.41)));
            h.setLids(lerp(0.3, 1, e.turn) * (0.8 + 0.2 * wl));
            h.setPupil(lerp(0.5, 0.75, wl));
          } else {
            v1.set(0, 0, 1.0 * e.s).applyQuaternion(e.q).add(e.p);
            slits.setMatrixAt(i, m4.compose(v1, e.q, sc.set(0.38 * e.s, 0.075 * e.s, 0.1 * e.s)));
          }
        }
        eggs.instanceMatrix.needsUpdate = true;
        if (slits) slits.instanceMatrix.needsUpdate = true;

        // ---- D155: the empty shell in an eighth collar near the rim, and its thread over the rim and down
        {
          wallPt(F_HUSK, HUSK_AZ, -INSET, v1);
          const gH = wallG, hs = S_EGG * 0.95 * gH;
          const LH = sec[NS - 2];
          v2.subVectors(LH.c, v1).normalize();
          lookQ(v2, qa);
          if (D155) {
            cups.setMatrixAt(EGGS, m4.compose(v3.copy(v1).addScaledVector(v2, 0.24 * hs), qa, sc.setScalar(hs)));
            huskP.copy(v1).addScaledVector(v2, 1.0 * hs);
            husk.setMatrixAt(0, m4.compose(huskP, qa, sc.setScalar(hs)));
          } else {
            huskP.copy(v1);
            cups.setMatrixAt(EGGS, m4.compose(v1, qa, sc.setScalar(0)));
            husk.setMatrixAt(0, m4.compose(v1, qa, sc.setScalar(0)));
          }
          cups.instanceMatrix.needsUpdate = true; husk.instanceMatrix.needsUpdate = true;
          // the thread: up the inside of the wall, over the ring, and hanging
          const rD = D155 ? T_DRIP * RIM.g : 0;
          const hangK = staticPose ? 0 : grown(RIM.pole.z) * live;
          const Lh = lerp(0.2, 0.6 * RIM.g + 0.3, hangK);
          onShell(RIM, alR, HUSK_AZ, (RIM.R + (LIFT + GAP / 2) * RIM.g) * (1 + bump(1, HUSK_AZ)), cP);
          er.subVectors(cP, RIM.c).normalize();
          e2.copy(RIM.d).addScaledVector(er, -RIM.d.dot(er)).normalize();
          dripX = cP.x; dripZ = cP.z;
          if (!staticPose) dripS.advance(t, dripGoal);
          const lagX = staticPose ? 0 : (dripS.x[0] - cP.x) * live, lagZ = staticPose ? 0 : (dripS.x[1] - cP.z) * live;
          const over = 2 * T_RING * RIM.g + rD + 0.003;
          for (let j = 0; j < ROWS; j++) {
            const p = threadPts[j];
            if (j < 10) wallPt(lerp(F_HUSK, 1, j / 10), HUSK_AZ, -INSET - 0.006 - T_DRIP, p);
            else if (j < 16) { const a = ((j - 10) / 5) * Math.PI; p.copy(cP).addScaledVector(er, -Math.cos(a) * over).addScaledVector(e2, Math.sin(a) * over); }
            else {
              const w = (j - 15) / (ROWS - 16);
              p.copy(cP).addScaledVector(er, over);
              p.y -= Lh * w;
              p.x += lagX * w * w + 0.02 * RIM.g * breath * w * Math.sin(TAU * (bt / 1.9 - w * 0.4));
              p.z += lagZ * w * w;
              offNet(p, rD);
            }
            if (!air) kit.keepOut(p, rD + 0.002);
            threadRad[j] = rD * (j > ROWS - 5 ? (ROWS - j) / 5 : 1);
          }
          if (!air) kit.keepOutChain(threadPts, rD + 0.002, ROWS, { from: 16 });
          bone.set(NB, threadPts, threadRad);
        }

        blue.done(); bone.done(); ply.done(); guys.done(); fans.done();

        // ---- contact: the rope hauls on its ring while taut; the jars rattle as the eggs turn
        if (room) {
          if (ct > 1.72 && slackNow < 0.04) room.touch(ringP, 0.5 + 0.4 * (1 - slackNow / 0.04), 0.03);
          if (ct >= 3.95 && ct < 4.1) room.touch(jarsProp ? jarsProp.p : JARS_AT, 0.6, 0);
          if (ct >= 4.7 && ct < 4.8) room.touch(jarsProp ? jarsProp.p : JARS_AT, 0.3, 0);
        }
        // ---- sound: the script's cues
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        probe = { ct, G: RIM.g, Gout, out: g('out'), open: g('open'), haul, slack: slackNow, ropeLen, air, rim: [RIM.c.x, RIM.c.y, RIM.c.z], back: [BACK.c.x, BACK.c.y, BACK.c.z], outc: [OUTC.x, OUTC.y, OUTC.z], ext: [...ext] };
      },
      look(s) {
        v1.copy(s.pointer).sub(sec[2].c);
        const yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(v1.x, Math.max(0.05, v1.z))));
        const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(v1.y, Math.hypot(v1.x, Math.max(0.05, v1.z)))));
        const a = follow.update(yaw, pitch, s);
        hovS.advance(s.t || 0, (tt, gg) => { for (let i = 0; i < EGGS; i++) { gg[2 * i] = i === LATE ? 0 : a.yaw; gg[2 * i + 1] = i === LATE ? 0 : a.pitch; } });
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch, eg: Float64Array.from(hovS.x) };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };

    // Own parts: strand against strand, eggs against everything, rope and lines against the cover
    root.userData.selfCheck = () => {
      let pen = -1, info = '';
      const f3 = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      const hit = (a, ra, b, rb, what) => { const d = ra + rb - a.distanceTo(b); if (d > pen) { pen = d; info = `${what} (${f3(a)}) (${f3(b)})`; } };
      const list = (st, c, n) => Array.from({ length: n }, (_, i) => { const a = st.at(c, i); return [a.p.clone(), a.r]; });
      const TA = Array.from({ length: NA }, (_, c) => list(blue, c, ROWS)), TB = Array.from({ length: NB }, (_, c) => list(bone, c, ROWS));
      for (const a of TA) for (const b of TB) for (let i = 0; i < ROWS; i += 2) for (let j = 0; j < ROWS; j += 2) if (a[i][1] && b[j][1]) hit(a[i][0], a[i][1], b[j][0], b[j][1], 'blue x bone');
      const lines = [...Array.from({ length: 6 }, (_, c) => list(ply, c, FR)), ...Array.from({ length: GUYS }, (_, c) => list(guys, c, GR))];
      for (let i = 0; i < EGGS; i++) {
        const e = E[i];
        for (let j = i + 1; j < EGGS; j++) hit(e.p, e.s * 0.82, E[j].p, E[j].s * 0.82, 'egg x egg');
        for (const L of [...TA, ...TB, ...lines]) for (const [p, r] of L) if (r) hit(e.p, e.s * 1.1, p, r, 'egg x line');
      }
      for (const L of lines.slice(4)) for (let j = 6; j < L.length; j++) {
        if (!L[j][1]) continue;
        for (const T of [...TA, ...TB]) for (let i = 0; i < ROWS; i += 2) if (T[i][1]) hit(L[j][0], L[j][1], T[i][0], T[i][1], 'line x strand');
      }
      return { pen, info };
    };

    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
