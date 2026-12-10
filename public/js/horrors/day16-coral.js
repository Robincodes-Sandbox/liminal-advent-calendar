/* Day 16: the coral, rebuilt on the entity system (round 12). Spec: docs/entities/day16.md.
 *
 * A stump of red coral on the dry pool floor grows branch by branch, leans out of the door at you covered in
 * far too many polyps, and they all turn to face you; one of them, low on the trunk, has an eye, and it is
 * the last to turn. Two runners shoot out along the floor: one hooks the folded boards and tugs them, one
 * climbs the dry pipe in the corner.
 *
 * Built from the list, not patched (the 5 Dec module is day16-kit.js, decision D160):
 *  - one beat script for every move and cue (entities/beats.js);
 *  - five main branches in a fan on the trunk, each a strand (entities/strands.js) whose shape is integrated
 *    from its curvature, as day 3's stalks: a coil rolling in from the tip, the tip flapping, an elbow, a
 *    sweep round, a lift, its length. Each runs a written sequence of jobs (reach, curl, flap, hold, uncurl,
 *    sweep, withdraw, fetch) on its own clock, neighbours round the fan dealt five apart in the order so two
 *    neighbours never do the same thing at once;
 *  - every point of the tree is posed at its own late time by its thickness, so the thin tips lead and the
 *    heavy foot follows (mass: MOTION.md);
 *  - each polyp's turn is a critically damped spring (entities/spring.js), stiffer the smaller it is;
 *  - one eye (eye.js) in the watcher's mouth (D161), on the room, then on you, or on the pointer;
 *  - out of the door the fan swells to about 1.6 times its size in front of the calendar, inside the view
 *    (D162, entities/stage.js fitView), and shrinks back before it goes home;
 *  - nothing stops dead or steps (D122.16): the lean brakes on a lunge ease on its thud and the jobs carry on
 *    through it; growth and the settle are one ease each.
 * Everything is kept off the calendar's solids (kit.keepOutChain, after kit.clear) and off the folded boards.
 * No light at run time.
 * Static form: a short stump with five stubs, its polyps shut but the watcher, whose eye is open and on you.
 * Woken: the watcher's eye follows the pointer and opens wider; the stubs lean a little towards it.
 * Replay: from 0.25 s, easing out of the clicked form. */
import { makeStrands } from '../entities/strands.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings } from '../entities/spring.js';
import { makeStage } from '../entities/stage.js';
import { makeEye } from './eye.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const ROWS = 24, TW_ROWS = 10, RUN_ROWS = 24;
const LT = 0.28;                      // the trunk's full length (tree units: 1 at its own size)
const R_TRUNK = 0.058, R_TIP = 0.0055;
const G_TRUNK = 0.6, G_STUB = 0.22;   // how much of the trunk and of each main branch the static stump shows
const SLAG = 0.15;                    // how late the thickest point is behind the thinnest (seconds)
const TH_STATIC = 0.06, TH_MAX = 0.95;
const T_RUN = 0.011, P_LEN = 0.04, P_RAD = 0.011;
const STOP = 2.05;                    // the lean brakes into its stop here
const PRESENT = 5.0;
const EYE_R = 0.02, W_SIZE = 2.3;     // the watcher's eye, and how much larger than the others its polyp is
// the five main branches round the fan, left to right: where each forks off the trunk (fraction of its
// length), its angle in the fan from straight up, length, radius at the fork, the order they grow in
const MAINS = [
  { fu: 0.8, a: -0.62, len: 0.44, r0: 0.028, grow: 1 },
  { fu: 0.92, a: -0.3, len: 0.52, r0: 0.031, grow: 3 },
  { fu: 1.0, a: 0.02, len: 0.58, r0: 0.033, grow: 0 },
  { fu: 0.9, a: 0.33, len: 0.5, r0: 0.031, grow: 4 },
  { fu: 0.78, a: 0.6, len: 0.44, r0: 0.028, grow: 2 },
];
const TWIG_U = [0.34, 0.54, 0.74];    // where the twigs fork off each main branch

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
    const D122 = chosen('D122.16'), D161 = chosen('D161'), D162 = chosen('D162');
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

    // D122.16 alt: the 5 Dec freezes on this module: the clock stops dead at the end of the lean for 0.45 s,
    // growth and the settle go in held steps
    const frozen = D122 ? null : M.freeze([[STOP, 0.45, 0]]);
    const stepped = (x, n) => (D122 ? sm(x) : 0.8 * M.steps(clamp01(x), n) + 0.2 * clamp01(x));

    // The stack sinks when pressed and can swallow a branch behind it; every point near it is shoved right,
    // continuously, before keepOut, so two neighbouring rows never leave it by different faces (as 5 Dec).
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

    // keepOut clamps a point behind the face into the opening in one step, so a tip that slips behind the face
    // outside the jamb would jump; drawn toward the opening over the last 0.3 in front of the face, nothing does
    const funnel = (v, rr) => {
      const k = ss(0.28, -0.02, v.z);
      if (k <= 0) return v;
      const fx = Math.max(0, w2 - rr), fy = Math.max(0, h2 - rr);
      v.x += (Math.max(-fx, Math.min(fx, v.x)) - v.x) * k;
      v.y += (Math.max(-fy, Math.min(fy, v.y)) - v.y) * k;
      return v;
    };

    // ---- the script: one list for every move and cue
    const BASE = V(0.04, -h2, -0.7);
    const PIPE_PIN = V(w2 - 0.05, -0.12, -cavity.d + 0.05 + 0.03 + T_RUN + 0.004);
    const JARS_AT = V(-0.3, -0.15, -cavity.d + 0.09);
    const script = makeBeats({
      init: { trunk: 0, lean: 0, size: 0, run0: 0, run1: 0, open: 0, turn: 0, room: 0, roomAt: [-0.3, -0.15, -1.1], tug: 0, lid: 0.72 },
      beats: [
        { at: 0.05, dur: 0.22, how: 'smooth', set: { room: 1 } },
        { at: 0.25, dur: 0.6, how: 'smooth', set: { trunk: 1 }, cue: ['creak', { at: 'mid', strength: 0.25, bulk: 0.8 }] },
        { at: 0.62, dur: 0.3, how: 'smooth', set: { roomAt: [0.1, -0.45, -0.4] } },
        { at: 0.8, dur: 0.22, how: 'lunge', set: { run1: 1 }, cue: ['tick', { at: 'foot', strength: 0.3, bulk: 0.15 }] },
        { at: 0.99, set: {}, cue: ['snap', { at: 'pipe', strength: 0.45, bulk: 0.15 }] },
        { at: 1.1, dur: 0.3, how: 'smooth', set: { roomAt: [0.4, -0.12, -1.1] } },
        { at: 1.15, dur: 0.22, how: 'lunge', set: { run0: 1 }, cue: ['tick', { at: 'foot', strength: 0.3, bulk: 0.15 }] },
        { at: 1.34, set: {}, cue: ['snap', { at: 'boards', strength: 0.45, bulk: 0.15 }] },
        // the lean: jo-ha-kyu out of the door, then a hard brake into the stop on its thud; the heavy foot a beat after
        { at: 1.4, dur: 0.53, how: 'jhk', set: { lean: 0.82 }, cue: ['creak', { at: 'mid', strength: 0.2, bulk: 0.6, minor: true }] },
        { at: 1.92, set: {}, cue: ['creak', { at: 'mid', strength: 0.45, bulk: 0.7 }] },
        { at: 1.93, dur: 0.12, how: 'lunge', set: { lean: 1 }, cue: ['thud', { at: 'tip', strength: 0.8, bulk: 0.6 }], cueAt: 0.1 },
        { at: 1.5, dur: 0.45, how: 'smooth', set: { size: 1 } },
        { at: 2.1, dur: 0.14, how: 'smooth', set: { open: 1 }, cue: ['wet', { at: 'mid', strength: 0.4, bulk: 0.1 }] },
        { at: 2.17, set: {}, cue: ['thud', { at: 'foot', strength: 0.55, bulk: 0.9 }] },
        { at: 2.2, dur: 0.3, how: 'smooth', set: { roomAt: [-0.36, -0.22, -0.2] } },
        { at: 2.62, dur: 0.07, how: 'strike', set: { turn: 1 }, cue: ['snap', { at: 'top', strength: 0.6, bulk: 0.2 }] },
        { at: 2.85, dur: 0.3, how: 'smooth', set: { roomAt: [0.4, -0.12, -1.1] } },
        { at: 2.9, dur: 0.07, how: 'strike', set: { tug: 1 }, cue: ['creak', { at: 'boards', strength: 0.3, bulk: 0.2 }] },
        { at: 2.97, dur: 0.45, how: 'smooth', set: { tug: 0 } },
        { at: 3.3, dur: 0.14, how: 'smooth', set: { room: 0, lid: 1 }, cue: ['wet', { at: 'eye', strength: 0.35, bulk: 0.05 }] },
        { at: 3.6, dur: 0.5, how: 'smooth', set: { lid: 0.8 } },
        { at: 3.75, dur: 0.07, how: 'strike', set: { tug: 1 }, cue: ['creak', { at: 'boards', strength: 0.3, bulk: 0.2 }] },
        { at: 3.82, dur: 0.45, how: 'smooth', set: { tug: 0 } },
        { at: 4.12, dur: 0.45, how: 'smooth', set: { size: 0 } },
      ],
    });
    const g = (ch, t) => script.get(ch, t);

    // ---- the jobs (day 3's repertoire, ENTITY-SYSTEM.md "Variety")
    //            ext   curl  sweep lift  flap fetch
    const ACTS = {
      reach: [1.16, 0.05, 0, 0.25, 0, 0], withdraw: [0.76, 0.6, 0, -0.1, 0, 0], curl: [0.95, 1.0, 0, 0.1, 0, 0],
      uncurl: [1.05, -0.35, 0, 0.15, 0, 0], flap: [1.0, 0.15, 0, 0.2, 1, 0], sweep: [1.0, 0.3, 1, 0.05, 0, 0],
      fetch: [0.92, 0.05, 0, 0.12, 0, 1], hold: [0.98, 0.12, 0, 0, 0, 0],
    };
    const NEUTRAL = [1, 0, 0, 0, 0, 0];
    const ORDER = ['reach', 'curl', 'flap', 'hold', 'uncurl', 'sweep', 'withdraw', 'fetch'];
    // key j of the branch in slot q: neighbours (q, q + 1) are 5 apart in the order; a sweep goes the way its slot says
    const keyOf = (q, j, o) => {
      const A = ACTS[ORDER[(((3 * j + 5 * q) % 8) + 8) % 8]];
      o[0] = A[0]; o[1] = A[1]; o[2] = A[2] * (((q + j) & 1) ? 0.35 : -0.35); o[3] = A[3]; o[4] = A[4]; o[5] = A[5];
      return o;
    };
    const K0 = [0, 0, 0, 0, 0, 0], K1 = [0, 0, 0, 0, 0, 0], K2 = [0, 0, 0, 0, 0, 0], K3 = [0, 0, 0, 0, 0, 0];
    function actsAt(m, tau, o) {
      const x = (tau - m.tk) / m.D, j = Math.floor(x), f = x - j, q = m.q;
      keyOf(q, j - 1, K0); keyOf(q, j, K1); keyOf(q, j + 1, K2); keyOf(q, j + 2, K3);
      for (let n = 0; n < 6; n++) {
        const a = K0[n], b = K1[n], c = K2[n], dd = K3[n];
        o[n] = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - dd) * f * f + (3 * b - a - 3 * c + dd) * f * f * f);
      }
      o[4] = Math.max(0, o[4]); o[5] = Math.max(0, o[5]);
      return o;
    }

    // each branch swells, shrinks and settles on its own clock, neighbours apart (a tree-wide swell moves
    // every tip outward together, and the lab reads that as the branches moving alike)
    const SWELL = [0, 0.3, 0.1, 0.4, 0.2], SETTLE = [0, 3, 1, 4, 2];
    // the jobs: one key length for the five, each a little off the beat; dealt three slots apart round the fan,
    // so a branch and the next are always on unlike jobs (reach beside fetch, curl beside reach, and so on)
    const SLOT = [0, 3, 6, 1, 4], JOB_D = 0.68, JOB_OFF = [0, 0.11, 0.05, 0.16, 0.08];
    const mains = MAINS.map((d, q) => ({ ...d, q: SLOT[q], side: q < 2 ? -1 : 1, t0g: 0.3 + 0.2 * d.grow, sd: SWELL[q], so: SETTLE[q], Sk: 1, Km: 0,
      D: JOB_D, tk: -JOB_OFF[q] * JOB_D - 0.3, amp: r.range(0.88, 1.1), fF: r.range(3.2, 4.0), ph: r.range(0, TAU),
      wa: r.range(0.18, 0.3), wf: r.range(0.55, 0.95), ph2: r.range(0, TAU), ph3: r.range(0, TAU), sS: r.range(-0.5, 0.5),
      A: [1, 0, 0, 0, 0, 0], g: 0, gq: 0, L: 0, Lf: 0 }));
    const twigs = [];
    mains.forEach((m, k) => TWIG_U.forEach((fu, j) => twigs.push({ m: k, fu, side: (j + k) % 2 ? 1 : -1, ang: r.range(0.6, 0.9),
      len: r.range(0.1, 0.16), c0: r.range(-1.5, 1.5), ph: r.range(0, TAU), g: 0 })));

    // ---- meshes: the coral (trunk and five branches), the twigs, the runners; the polyps (two draws); the eye
    // one material each: a strands object writes its own position node into the material it is given
    const coralMat = () => MAT.make('bone', PALETTE.red, { print: 'dots', printScale: 26, rim: 0.15 });
    const coral = makeStrands(kit, coralMat(), { count: 1 + mains.length, rows: ROWS, radial: 8 });
    const twigMesh = makeStrands(kit, coralMat(), { count: twigs.length, rows: TW_ROWS, radial: 5 });
    const runners = makeStrands(kit, MAT.make('bone', PALETTE.redDark, { rim: 0.1 }), { count: 2, rows: RUN_ROWS, radial: 6 });
    root.add(coral.mesh, twigMesh.mesh, runners.mesh);
    const ptsC = Array.from({ length: 1 + mains.length }, () => Array.from({ length: ROWS }, () => V()));
    const radC = Array.from({ length: 1 + mains.length }, () => new Float32Array(ROWS));
    const ptsT = twigs.map(() => Array.from({ length: TW_ROWS }, () => V())), radT = twigs.map(() => new Float32Array(TW_ROWS));
    const ptsR = [0, 1].map(() => Array.from({ length: RUN_ROWS }, () => V())), radR = [0, 1].map(() => new Float32Array(RUN_ROWS));

    // polyps: on the trunk, along every branch and twig; the watcher low on the trunk, facing the door
    const polyps = [];
    const addP = (host, c, u, o = {}) => polyps.push({ host, c, u, az: r.range(0, TAU), s: r.range(0.85, 1.1), wave: 0, dly: r.range(0, 0.06),
      seed: 500 + polyps.length * 3, p: V(), d: V(), m: V(), out: V(), show: 0, ...o });
    for (const u of [0.38, 0.62, 0.74, 0.86]) addP('c', 0, u);
    const WATCH = polyps.length;
    addP('c', 0, 0.5, { az: null, s: W_SIZE, dly: 0 });
    mains.forEach((m, k) => [0.24, 0.36, 0.47, 0.57, 0.66, 0.75, 0.84, 0.92, 0.985].forEach((u) => addP('c', 1 + k, u, { s: r.range(0.8, 1.05) * (u > 0.8 ? 0.85 : 1) })));
    twigs.forEach((tw, k) => [0.5, 0.78, 0.99].forEach((u) => addP('t', k, u, { s: r.range(0.65, 0.85) })));
    // the wave of opening runs up the tree: by height on the trunk, then by how far out on the branch
    for (const po of polyps) po.wave = po.host === 'c' && po.c === 0 ? 0.08 * po.u : po.host === 'c' ? 0.12 + 0.28 * po.u : 0.18 + 0.25 * twigs[po.c].fu + 0.05 * po.u;
    const NP = polyps.length;
    const tubeGeo = new THREE.CylinderGeometry(1, 1.15, 1, 9, 1, true); tubeGeo.translate(0, 0.5, 0);
    const tubes = kit.instanced(tubeGeo, MAT.make('bone', null, { side: 'double' }), NP);
    const mouths = kit.instanced(new THREE.SphereGeometry(1, 12, 8), kit.mat(PALETTE.ink, { rough: 0.35 }), NP);
    root.add(tubes, mouths);
    // each polyp's turn to you on its own critically damped spring: the small ones quick, the big ones slower
    const turnSp = makeSprings(NP, { omega: polyps.map((po) => 70 / (0.6 + po.s)) });
    const eye = D161 ? makeEye(kit, { radius: EYE_R, pupil: 'slit', seed: 16, membrane: false, palette: { skin: PALETTE.bone } }) : null;
    if (eye) root.add(eye.group);
    // where the eye looks, with weight: x, y, z of its target and how much the pointer has it
    const eyeSp = makeSprings(4, { omega: [16, 16, 16, 9] });

    // ---- the tree's pose: lean, turn and size at time tau, each point on its own late time
    const TP = { q: new THREE.Quaternion(), S: 1 };
    const eul = new THREE.Euler();
    let SBIG = 1, wakeLean = 0, wakeYaw = 0;
    function treeAt(tau, live, out) {
      const hv = (0.4 + 0.6 * ss(0, 0.6, tau)) * live;
      const ln = g('lean', tau), hs = ss(STOP - 0.1, STOP + 0.4, tau);
      const th = lerp(TH_STATIC + wakeLean, TH_STATIC + (TH_MAX - TH_STATIC) * ln + 0.05 * hs * (M.heave(tau, 21, 2.6) - 0.5), live);
      const yaw = lerp(wakeYaw, -0.06 * ln + 0.14 * hs * (M.heave(tau, 22, 3.1) - 0.5), live) + 0.03 * hv * (M.heave(tau, 24, 1.7) - 0.5);
      const roll = 0.06 * hs * live * (M.heave(tau, 23, 2.2) - 0.5);
      out.q.setFromEuler(eul.set(th, yaw, roll, 'YXZ'));
      out.S = 1 + (SBIG - 1) * 0.3 * g('size', tau) * live;
      return out;
    }
    // how late each point is: by thickness, the trunk's foot latest, every branch tip on time
    const wTrunk = (u) => lerp(1.3, 0.62, u);
    const gTrunkAt = (tau, Kt) => lerp(G_TRUNK + (1 - G_TRUNK) * stepped(g('trunk', tau), 4), G_TRUNK, Kt);
    // a point of the trunk at full fraction u, tree space at its own size; tangent into tan
    function trunkPoint(u, tau, live, out, tan) {
      const s = u * LT, hv = (0.4 + 0.6 * ss(0, 0.5, tau)) * live;
      const bx = hv * (0.5 * (M.heave(tau, 31, 2.3) - 0.5) + 0.25 * wakeYaw), bz = hv * 0.4 * (M.heave(tau, 32, 2.9) - 0.5);
      const k = s / LT;
      out.set(bx * s * k, s, bz * s * k);
      if (tan) tan.set(2 * bx * k, 1, 2 * bz * k).normalize();
      return out;
    }
    // a main branch's state at tau: growth, jobs, length
    const NEU = NEUTRAL;
    function mainState(m, tau, Km) {
      const live = 1 - Km;
      const gq = stepped((tau - m.t0g) / 0.55, 5);
      m.gq = gq;
      m.g = lerp(G_STUB + (1 - G_STUB) * gq, G_STUB, Km);
      const A = actsAt(m, tau, m.A);
      // the stubs stir from the first frame; the full jobs come in as the branch unrolls
      const act = Math.max(0.4 * ss(0, 0.2, tau), ss(0.5, 1, gq)) * live * m.amp;
      for (let n = 0; n < 6; n++) A[n] = lerp(NEU[n], A[n], act);
      // still unrolling: the tip is coiled and uncoils as it comes
      A[1] = lerp(0.9 * lerp(0.4, 1, live), A[1], ss(0.3, 1, gq));
      m.Lf = m.len * A[0]; m.L = m.Lf * m.g;
      m.live = live;
    }
    // curvature of main m at sN (0 its fork, 1 its full tip) and time tau: in the fan, out of it
    const KAP = [0, 0];
    function curvature(m, sN, tau) {
      const A = m.A, OUT = Math.max(0.05, m.Lf), live = m.live;
      const front = 1 - 0.75 * Math.min(1, Math.abs(A[1]));
      let kf = A[1] * (9 / OUT) * ss(front, 1, sN) * m.side;
      kf += A[4] * (5 / OUT) * ss(0.35, 1, sN) * Math.sin(TAU * (m.fF * tau - 0.8 * sN) + m.ph);
      kf -= A[5] * (2 / (0.115 * OUT)) * Math.exp(-(((sN - 0.42) / 0.065) ** 2)) * m.side;
      kf += (m.sS / OUT) * Math.cos(Math.PI * sN);
      kf += live * m.wa * (1.1 / OUT) * (0.3 + sN) * Math.sin(TAU * (1.2 * sN - m.wf * tau) + m.ph3);
      let kp = live * m.wa * (0.8 / OUT) * (0.3 + sN) * Math.sin(TAU * (1.0 * sN - 0.8 * m.wf * tau) + m.ph2);
      const tq = 0.6 * Math.sin(TAU * 1.1 * tau + m.ph3) + 0.4 * Math.sin(TAU * 1.7 * tau + m.ph2);
      kp += live * (1.4 / OUT) * tq * ss(0.78, 1, sN);
      KAP[0] = kf; KAP[1] = kp;
    }
    const dv = V(), fork = V(), ftan = V();
    // a point of main m at fraction ud of its drawn length, tree space, posed at tau (state set by mainState);
    // the direction there into tan and the in-fan normal into nrm
    function mainPoint(m, ud, tau, KT, out, tan, nrm, sF = 1, sB = 1) {
      trunkPoint(Math.min(m.fu, gTrunkAt(tau, KT)), tau, 1 - KT, fork, ftan);
      fork.multiplyScalar(sF);
      const A = m.A, live = m.live;
      const sEnd = ud * m.L, n = Math.max(1, Math.ceil(ud * (ROWS - 1) * 2)), ds = sEnd / n;
      let ph = m.a + live * A[2] * m.side, ps = 0.4 * A[3] * live + 0.3 * A[2];
      out.copy(fork);
      for (let i = 0; i < n; i++) {
        const sN = ((i + 0.5) * ds + m.Lf - m.L) / Math.max(1e-4, m.Lf);
        curvature(m, sN, tau);
        ph += KAP[0] * ds * 0.5; ps += KAP[1] * ds * 0.5;
        const cp = Math.cos(ps);
        dv.set(Math.sin(ph) * cp, Math.cos(ph) * cp, -Math.sin(ps));
        out.addScaledVector(dv, ds * sB);
        ph += KAP[0] * ds * 0.5; ps += KAP[1] * ds * 0.5;
      }
      if (tan) { const cp = Math.cos(ps); tan.set(Math.sin(ph) * cp, Math.cos(ph) * cp, -Math.sin(ps)); }
      if (nrm) nrm.set(Math.cos(ph), -Math.sin(ph), 0);
      return out;
    }
    const mainRad = (m, s) => {
      const r0 = lerp(m.r0, R_TIP, Math.pow(clamp01(s / m.len), 0.8)) / Math.sqrt(Math.max(0.7, m.A[0]));
      return r0 * Math.sqrt(clamp01((m.L - s) / (1.1 * r0) + 0.02));
    };
    // tree space to the room: about the foot, leaned and scaled
    const toRoom = (p, pose) => p.multiplyScalar(pose.S).applyQuaternion(pose.q).add(BASE);
    const toRoomU = (p, pose) => p.applyQuaternion(pose.q).add(BASE);
    // a branch's own size at tau: the tree's swell, on the branch's own clock
    const branchS = (m, tau, live) => 1 + (SBIG - 1) * g('size', tau - m.sd) * live;

    // ---- sound: the script's cues, at most 7 a second (5 for the minor ones)
    const heard = [];
    let now = 0;
    const cueAt = { foot: V(), mid: V(), top: V(), tip: V(), pipe: PIPE_PIN, boards: V(), eye: V() };
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      kit.cue(name, { p: cueAt[o.at] || BASE, strength: o.strength, bulk: o.bulk });
    }

    // ---- state
    const follow = kit.follow({ hold: 0.45, cut: 0.75, rate: 1.1 });
    let woke = null, lastWoke = null, prevT = -1, prevSettle = -1;
    const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = V(), v = V(), w = V(), T = V(), N = V(), B = V(), nrm = V();
    const P0 = V(), P1 = V(), P2 = V(), A3 = V(), cam = V(), aimP = V(), eyeT = V(), roomAt = [0, 0, 0], tmpPose = { q: new THREE.Quaternion(), S: 1 };
    const qNow = new THREE.Quaternion();
    let probe = {};

    // ---- the lab's view of it
    const pt = (p, rr) => [p.x, p.y, p.z, rr];
    const MP = [0, 5, 10, 15, 19, 23];
    const pp = (n) => { const po = polyps[n]; return pt(po.m, P_RAD * po.s * po.show * (po.S || 1)); };
    const lowP = [0, 1, 2], highP = polyps.map((po, n) => (po.host === 'c' && po.c > 0 && po.u > 0.98 ? n : -1)).filter((n) => n >= 0).slice(1, 4);
    root.userData.parts = [
      { name: 'trunk', group: 'coral', objects: [coral.mesh], probe: () => [8, 15, 23].map((i) => pt(ptsC[0][i], radC[0][i])) },
      ...mains.map((m, k) => ({ name: `branch ${k + 1}`, group: 'coral', objects: [],
        frame: () => [qNow.x, qNow.y, qNow.z, qNow.w],
        probe: () => MP.map((i) => pt(ptsC[1 + k][i], radC[1 + k][i])) })),
      { name: 'twigs', group: 'coral', objects: [twigMesh.mesh], probe: () => [1, 7, 13].map((k) => pt(ptsT[k][TW_ROWS - 1], radT[k][TW_ROWS - 1])) },
      ...['runner to the boards', 'runner to the pipe'].map((name, i) => ({ name, group: 'coral', objects: i ? [] : [runners.mesh],
        probe: () => [8, 15, 22].map((j) => pt(ptsR[i][j], radR[i][j])) })),
      { name: 'polyps on the trunk', group: 'coral', objects: [tubes, mouths], probe: () => lowP.map(pp) },
      { name: 'polyps at the tips', group: 'coral', objects: [], probe: () => highP.map(pp) },
      ...(eye ? eye.parts(root, 'eye').map((p) => ({ ...p, group: 'coral' })) : [{ name: 'watcher', group: 'coral', objects: [], probe: () => [pp(WATCH)] }]),
    ];
    root.userData.probe = () => probe;

    function update(s) {
      const staticPose = s.phase === 'static';
      const fs = staticPose ? 0 : (s.fromStatic || 0);
      const settle = staticPose ? 1 : (s.settle || 0);
      if (staticPose && !woke) lastWoke = null;
      const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
      const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
      wakeLean = Wk ? 0.1 * Wk.pitch * wl - 0.03 * wl : 0; wakeYaw = Wk ? 0.18 * Wk.yaw * wl : 0;
      const t = staticPose ? 0 : s.t;
      const ct = frozen ? frozen(t) : t;
      const perform = !staticPose && !woke;
      now = t;
      if (t < prevT) { prevT = -1; prevSettle = -1; }
      // the settle, tips first: twigs and runners, then the branches, then the trunk; a replay starts from the static end
      const kSet = (a, b) => Math.max(stepped((settle - a) / (b - a), 6), fs);
      const Ktw = staticPose ? 1 : kSet(0, 0.55), Kt = staticPose ? 1 : kSet(0.25, 1);
      const Kshut = staticPose ? 1 : Math.max(sm(clamp01(settle / 0.25)), fs), Krun = staticPose ? 1 : Math.max(sm(clamp01(settle / 0.3)), fs);
      stage.view();
      cam.copy(stage.cam.pos);
      // D162: how large the fan may grow in front of the calendar, and still be wholly in view
      SBIG = D162 ? Math.max(1, 1.62 * stage.fitView(v.set(0.05, 0.05, 0.15), 0.55 * 1.62)) : 1.25;

      coral.begin(); twigMesh.begin(); runners.begin();
      treeAt(ct, 1 - Kt, TP); qNow.copy(TP.q);

      // ---- the trunk, each row at its own late time
      const gT = gTrunkAt(ct, Kt);
      for (let i = 0; i < ROWS; i++) {
        const u = (i / (ROWS - 1)) * gT, tau = ct - SLAG * wTrunk(u);
        const pose = treeAt(tau, 1 - Kt, tmpPose);
        const gTi = gTrunkAt(tau, Kt), ui = (i / (ROWS - 1)) * gTi;
        const p = toRoom(trunkPoint(ui, tau, 1 - Kt, ptsC[0][i]), pose);
        const s0 = ui * LT, rr = lerp(R_TRUNK, R_TRUNK * 0.62, ui) * (1 + 0.35 * (1 - Math.min(1, s0 / 0.035)));
        radC[0][i] = rr * Math.sqrt(clamp01((gTi * LT - s0) / (1.1 * rr) + 0.02)) * pose.S;
        if (i === 0) p.copy(BASE);
      }
      // ---- the main branches: shape from curvature, each point at its own late time
      for (let k = 0; k < mains.length; k++) {
        const m = mains[k], P = ptsC[1 + k], R = radC[1 + k], wf = wTrunk(m.fu);
        m.Km = staticPose ? 1 : kSet(0.06 + 0.07 * m.so, 0.55 + 0.07 * m.so);
        for (let c = 0; c < ROWS; c++) {
          const u = c / (ROWS - 1), tau = ct - SLAG * wf * Math.pow(1 - u, 1.1);
          mainState(m, tau, m.Km);
          const pose = treeAt(tau, 1 - Kt, tmpPose), sB = branchS(m, tau, 1 - Kt);
          toRoomU(mainPoint(m, u, tau, Kt, P[c], null, null, pose.S, sB), pose);
          R[c] = mainRad(m, u * m.L) * sB;
        }
        mainState(m, ct, m.Km);   // leave the branch's state at now, for its twigs and polyps
        m.Sk = branchS(m, ct, 1 - Kt);
      }
      // ---- off the calendar and the folded boards, every strand (each point by its own radius)
      for (let c = 0; c <= mains.length; c++) {
        const P = ptsC[c], R = radC[c];
        v.addVectors(P[0], P[ROWS - 1]).multiplyScalar(0.5);
        // the trunk's foot is rooted in the floor: kept out only from the first row clear of it
        let from = 1;
        if (c === 0) while (from < ROWS - 1 && P[from].y < -h2 + R[from] * 1.05) from++;
        if (!kit.clear(v, P[0].distanceTo(P[ROWS - 1]) * 0.5 + 0.12)) {
          for (let i = from; i < ROWS; i++) funnel(clearStack(P[i], Math.max(R[i], 0.004)), Math.max(R[i], 0.004));
          kit.keepOutChain(P, (i) => Math.max(R[i], 0.004), ROWS, { from });
        }
        coral.set(c, P, R);
      }
      // ---- the twigs: forked off the branch as drawn now, their own curl, flap after their branch's
      for (let k = 0; k < twigs.length; k++) {
        const tw = twigs[k], m = mains[tw.m], P = ptsT[k], R = radT[k];
        const gt = (1 - Ktw) * stepped((m.g - tw.fu) / 0.22, 3);
        tw.g = gt;
        const ud = Math.min(1, tw.fu / Math.max(m.g, 1e-4));
        mainPoint(m, ud, ct, Kt, fork, T, nrm);
        T.applyQuaternion(TP.q); nrm.applyQuaternion(TP.q);
        // the fork itself is on the branch as drawn (after it was kept off the calendar)
        const Pm = ptsC[1 + tw.m], fi = ud * (ROWS - 1), i0 = Math.min(ROWS - 2, Math.floor(fi));
        fork.lerpVectors(Pm[i0], Pm[i0 + 1], fi - i0);
        const L = tw.len * gt * m.Sk, n = TW_ROWS - 1, ds = L / n, A = m.A;
        let be = tw.side * tw.ang;
        P[0].copy(fork);
        for (let i = 1; i < TW_ROWS; i++) {
          const u = (i - 0.5) / n;
          const kap = (tw.c0 + m.side * 4 * A[1] + 3 * A[4] * Math.sin(TAU * (m.fF * ct - 1.2 * u) + tw.ph - 0.6)) * ss(0.15, 1, u) / Math.max(0.05, tw.len);
          be += kap * ds;
          dv.copy(T).multiplyScalar(Math.cos(be)).addScaledVector(nrm, Math.sin(be));
          P[i].copy(P[i - 1]).addScaledVector(dv, ds);
        }
        const rf = mainRad(m, tw.fu * m.Lf) * 0.55 * m.Sk;
        for (let i = 0; i < TW_ROWS; i++) { const u = i / n; R[i] = gt > 0.01 ? lerp(rf, 0.0028 * m.Sk, u) * Math.sqrt(clamp01((1 - u) * L / (1.1 * rf) + 0.04)) : 0; }
      }
      for (let k = 0; k < twigs.length; k++) {
        const P = ptsT[k], R = radT[k];
        if (twigs[k].g > 0.01) {
          for (let i = 1; i < TW_ROWS; i++) funnel(clearStack(P[i], Math.max(R[i], 0.003)), Math.max(R[i], 0.003));
          kit.keepOutChain(P, (i) => Math.max(R[i], 0.003), TW_ROWS, { from: 0 });
        }
        twigMesh.set(k, P, R);
      }

      // ---- runners: shot out along the floor from the foot, tip first; one hooks the boards and tugs, one grips the pipe
      const foot = ptsC[0][1];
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
        P0.set(foot.x + (A3.x > foot.x ? 1 : -1) * 0.05, -h2 + T_RUN, foot.z + (A3.z > foot.z ? 0.04 : -0.04));
        P1.set(lerp(P0.x, A3.x, 0.5), -h2 + T_RUN, lerp(P0.z, A3.z, 0.5));
        P2.set(A3.x, -h2 + T_RUN, A3.z);
        w.subVectors(A3, P0).setY(0); w.set(-w.z, 0, w.x).normalize();
        for (let j = 0; j < RUN_ROWS; j++) {
          const u = (ext * j) / (RUN_ROWS - 1), a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
          const p = P[j].set(0, 0, 0).addScaledVector(P0, a).addScaledVector(P1, b).addScaledVector(P2, c).addScaledVector(A3, d);
          // a ripple runs along it as it crawls; a tug is a bow running down it from the hook
          const jn = j / (RUN_ROWS - 1), env = Math.sin(Math.PI * jn) * ext * (1 - Kt);
          p.addScaledVector(w, 0.012 * env * Math.sin(TAU * (1.6 * jn - ct / 0.55)));
          if (i === 0 && perform) p.y += 0.03 * Math.sin(Math.PI * jn) * g('tug', ct - 0.1 * (1 - jn)) * ext;
          kit.keepOut(p, T_RUN);
          R[j] = ext > 0.002 ? T_RUN * (1 - 0.4 * jn) : 0;
        }
        runners.set(i, P, R);
        if (perform && i === 1 && ext > 0.98 && kit.interior) kit.interior.touch(PIPE_PIN, 0.35 + 0.3 * Math.sin(TAU * 0.7 * ct) ** 2, 0.03);
      }
      coral.done(); twigMesh.done(); runners.done();

      // ---- polyps: grown in with their branch, open in a wave up the tree, then all but the watcher turn to you
      if (!staticPose) turnSp.advance(ct, (tt, G) => { for (let n = 0; n < NP; n++) G[n] = n === WATCH ? 1 - 0.75 * g('room', tt) : g('turn', tt - polyps[n].dly); });
      const opened = (n) => (n === WATCH ? 1 : clamp01(g('open', ct - polyps[n].wave)) * (1 - Kshut));
      for (let n = 0; n < NP; n++) {
        const po = polyps[n];
        let P, R, rows, gh;
        if (po.host === 'c') { P = ptsC[po.c]; R = radC[po.c]; rows = ROWS; gh = po.c === 0 ? gT : mains[po.c - 1].g; }
        else { P = ptsT[po.c]; R = radT[po.c]; rows = TW_ROWS; gh = twigs[po.c].g; }
        po.show = gh > 0.01 ? clamp01((gh - po.u) / 0.05) : 0;
        const f = Math.min(1, po.u / Math.max(gh, 1e-4)) * (rows - 1), i0 = Math.min(rows - 2, Math.floor(f)), fr = f - i0;
        po.p.lerpVectors(P[i0], P[i0 + 1], fr);
        T.subVectors(P[i0 + 1], P[i0]); if (T.lengthSq() < 1e-12) T.copy(Y); T.normalize();
        if (po.az === null) {       // the watcher faces the door, square off its trunk
          po.out.copy(Z).addScaledVector(T, -Z.dot(T)).normalize();
        } else {
          // round its branch from the tree's own out-of-fan axis, so no flip as the branch turns
          N.copy(Z).applyQuaternion(TP.q).addScaledVector(T, -N.copy(Z).applyQuaternion(TP.q).dot(T));
          if (N.lengthSq() < 1e-8) N.copy(X).applyQuaternion(TP.q);
          N.normalize(); B.crossVectors(T, N);
          po.out.copy(N).multiplyScalar(Math.cos(po.az)).addScaledVector(B, Math.sin(po.az));
        }
        const rr = lerp(R[i0], R[i0 + 1], fr);
        po.p.addScaledVector(po.out, rr * 0.7);
        if (perform) po.p.addScaledVector(po.out, 0.006 * (1 - Kt) * (M.heave(ct, po.seed + 2, 0.7 + 0.05 * (n % 7)) - 0.5));
        // where it looks: out from its branch, then at you (never back into its branch)
        const Kh = po.host === 'c' ? (po.c === 0 ? Kt : mains[po.c - 1].Km) : Ktw;
        const turn = staticPose ? (n === WATCH ? 1 : 0) : clamp01(turnSp.x[n]) * (n === WATCH ? 1 : 1 - Kh);
        w.copy(cam).sub(po.p).normalize();
        const dn = w.dot(po.out); if (dn < 0.2) w.addScaledVector(po.out, 0.2 - dn).normalize();
        po.d.copy(po.out).lerp(w, n === WATCH ? lerp(turn, 1, Kt) : turn).normalize();
        const open = opened(n);
        const S = po.host === 'c' ? (po.c === 0 ? TP.S : mains[po.c - 1].Sk) : mains[twigs[po.c].m].Sk;
        po.S = S;
        const pr0 = P_RAD * po.s * po.show * S;
        let len = P_LEN * po.s * po.show * S * (n === WATCH ? 0.8 : lerp(1, 1.3, open));
        if (pr0 > 1e-5) {
          const pr = pr0 * 1.2;
          kit.keepOut(funnel(clearStack(po.p, pr), pr), pr);
          w.copy(po.p).addScaledVector(po.d, len + pr0); kit.keepOut(funnel(clearStack(w, pr * 1.3), pr * 1.3), pr * 1.3);
          w.sub(po.p); const dl = w.length();
          if (dl > 1e-6) { len = Math.max(0, dl - pr0); po.d.copy(w).divideScalar(dl); }
        }
        q.setFromUnitVectors(Y, po.d);
        po.m.copy(po.p).addScaledVector(po.d, len * 0.98);
        tubes.setMatrixAt(n, m4.compose(po.p, q, sc.set(pr0, Math.max(len, 1e-5), pr0)));
        const mo = n === WATCH && eye ? 0 : (0.35 + 0.55 * open) * pr0;
        mouths.setMatrixAt(n, m4.compose(po.m, q, sc.set(Math.max(mo, 1e-6), Math.max(mo * 0.4, 1e-6), Math.max(mo, 1e-6))));
      }
      tubes.instanceMatrix.needsUpdate = true; mouths.instanceMatrix.needsUpdate = true;

      // ---- the eye in the watcher's mouth: round the room, then on you; on the pointer when there is one
      const wp = polyps[WATCH];
      cueAt.eye.copy(wp.m);
      if (eye) {
        q.setFromUnitVectors(Z, wp.d);
        eye.group.position.copy(wp.m).addScaledVector(wp.d, -0.35 * EYE_R * TP.S);
        eye.group.quaternion.copy(q); eye.group.scale.setScalar(TP.S);
        eye.group.updateMatrixWorld(true);
        if (staticPose || !perform) {
          if (Wk) eyeT.set(Math.sin(Wk.yaw * 1.2), Math.sin(Wk.pitch * 1.2), 1).multiplyScalar(2).add(eye.group.position);
          else eyeT.copy(cam);
          eye.setLids(0.72 + 0.23 * wl);
        } else {
          script.get('roomAt', ct, roomAt);
          const rm = g('room', ct) * (1 - Kt);
          aimP.copy(cam).lerp(v.set(roomAt[0], roomAt[1], roomAt[2]), rm);
          const pn = s.pointerNow;
          const want = pn && ct > 2.3 && settle < 0.5 ? 1 : 0;
          eyeSp.advance(ct, (tt, G) => { G[0] = pn ? pn.x : 0; G[1] = pn ? pn.y : 0; G[2] = pn ? Math.max(pn.z, 0) + 0.3 : 1; G[3] = want; });
          const pw = clamp01(eyeSp.x[3]);
          if (pw > 1e-3) aimP.lerp(v.set(eyeSp.x[0], eyeSp.x[1], eyeSp.x[2]), pw);
          eyeT.copy(aimP);
          eye.setLids(lerp(g('lid', ct), 0.72, Kt));
        }
        eye.setPupil(0.35);
        eye.aim(root.localToWorld(v.copy(eyeT)), staticPose ? 0 : ct, { micro: staticPose ? 0 : 1 - Kt });
      }

      // ---- contact in the room: the jars on the back wall rattle at the stop
      if (perform && kit.interior && ct >= STOP && ct < STOP + 0.3) kit.interior.touch(JARS_AT, 0.7 * (1 - (ct - STOP) / 0.3), 0);
      // ---- sound
      cueAt.foot.copy(BASE); cueAt.mid.copy(ptsC[0][12]); cueAt.top.copy(ptsC[0][ROWS - 1]); cueAt.tip.copy(ptsC[3][ROWS - 1]);
      if (perform && fs < 0.5) {
        if (prevT >= 0 && settle <= 0) script.cues(frozen ? frozen(prevT) : prevT, ct, say);
        const xK = (a) => prevSettle >= 0 && prevSettle < a && settle >= a;
        if (xK(0.02)) say('snap', { at: 'foot', strength: 0.4, bulk: 0.2 });
        if (xK(0.07)) say('wet', { at: 'mid', strength: 0.3, bulk: 0.1 });
      }
      // a branch tip whipping round in a sweep or a flap is heard as a soft wet swish as it passes the speed
      // (as day 1's arms), at most one a branch every quarter second, inside the 7 a second
      for (let k = 0; k < mains.length; k++) {
        const m = mains[k], tip = ptsC[1 + k][ROWS - 1];
        const fast = perform && prevT >= 0 && t - prevT > 0 && t - prevT < 0.05 && settle <= 0 && m.tipPrev && tip.distanceTo(m.tipPrev) > 0.07 * (t - prevT) * 60;
        if (fast && !m.fast && ct - (m.swished ?? -9) > 0.25) { cueAt.tip.copy(tip); say('wet', { at: 'tip', strength: 0.18, bulk: 0.25 }); m.swished = ct; }
        m.fast = fast;
        (m.tipPrev ||= V()).copy(tip);
      }
      if (perform) { prevT = t; prevSettle = settle; }
      probe = { ct, lean: g('lean', ct), S: TP.S, SBIG, gT, g: mains.map((m) => +m.g.toFixed(3)), Sk: mains.map((m) => +m.Sk.toFixed(3)), Kt };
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
