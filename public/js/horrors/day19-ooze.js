/* Day 19: the drip, as ooze (decision D193; day19-tar.js is its alt, day19-drip.js the 5 Dec module).
 * Robin, 14 Dec, of the tar: "19 isn't good. I like the idea but the execution is terrible. I don't think it
 * should lunge out, but the ooze should be dripping, pouring out, liike it's a corruption that spreads from
 * inside the room". So nothing comes at the viewer and nothing hangs in front of the door. It is a leak.
 *
 * Inside the tall white-tiled room a pool sits on the ceiling at the back and a film of it runs down the back
 * wall in fingers of unequal length, round a blister that has an eye in it (shut). It drips: two of the pool's
 * stalactites neck and let go, the threads snapping back in a hook. The film comes down the wall in surges with
 * stalls between (a viscous front runs and stalls unless it is fed, REFERENCE.md section 5), fills the corner,
 * crosses the floor, gathers at the sill and pours over it: one sheet from the wall to the face, thick at its
 * rim, rolled over the lip. Below the sill it clings to the face of the calendar and goes into fingers (a heavy
 * layer over a light one goes into spikes at a spacing, Rayleigh-Taylor), each on its own clock; two carry a
 * drop that necks and falls. From where it lies in the seam under the door four runs creep along the seams
 * and the frame: left under the next doors and down, up the seam beside the door and along the one between the
 * doors to its left, down the frame and up it. Each is a rounded front with a thin trail behind it, thinner the
 * further it has gone (volume kept), beads moving down it (Plateau-Rayleigh, about nine thread radii apart),
 * and drops that grow from the level stretches once the front has passed. The eye in the room opens on it.
 * Then it is drawn back the way it came, runs first, then the fingers, then the sheet over the sill and up the
 * wall. It never enters another door's opening, so the performance and the static form are the same whatever
 * else is open; over an open door below, a finger hangs from that door's lintel as a string.
 *
 * One beat script; the way home is in it, so the settle only fades the last of the life out. The static form is
 * the script at t = 0. No freeze anywhere (D122.19): the gather at the sill is a slowing. */
import { float, normalView, mix, color } from 'three/tsl';
import { makeEye } from './eye.js';
import { makeBeats } from '../entities/beats.js';
import { makeStrands } from '../entities/strands.js';
import { makeSurface } from '../entities/surface.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const COLS = 96;                    // the sheet's columns, wrapped: half of them are the face you see
const SEG = [26, 5, 10, 8, 44];     // its rows: down the wall, the corner, the floor, over the sill, down the face
const ROWS = SEG[0] + SEG[1] + SEG[2] + SEG[3] + SEG[4];
const NR = 36, NSPH = 8, NUP = 5, NTH = NR - NSPH - NUP;      // a drip: thread, the drop's drawn-out top, its round underside
const NRC = 72, CSPH = 8, CUP = 6, CT = NRC - CSPH - CUP;     // a run along a seam: trail, swell, rounded front
const RADIAL = 8;
const GRAV = 6.5;
const HOME = 8.5;                   // presentFor: the way home is in the script
const ZB = 0.127;                   // back of anything on the face: the calendar's boards, lips and rivets stand 0.096 proud
const ZC0 = 0.108;                  // the plane the runs lie on
const RC = 0.12, RHO = 0.07;        // the fillet in the wall-floor corner, the turn over the sill
const H_OUT = 0.1;                  // how far the sheet's edge comes below the sill; the rest is fingers
const L0 = 0.5;                     // its edge on the wall in the static form
const A_TOP = 0.2, A_IN = 0.39, CX_IN = 0.07;   // half-width under the pool and at the sill, and its middle in the room (clear of the folded boards)
const A_OUT = 0.54, CX_OUT = 0.0;   // and on the face
const T_W = 0.045, T_FL = 0.07, T_F = 0.034, T_ROLL = 0.05, T_RIM = 0.035, T_RIMF = 0.05;
// the sheet's fingers: where across it (-1..1), how wide, length on the wall, and the further length down the face.
// Below the sill the sheet is these and little else: separate streams with the face showing between them
const FG = [
  { xi: -0.8, sg: 0.1, l0: 0.22, l1: 0.9 }, { xi: -0.5, sg: 0.13, l0: 0.1, l1: 1.5 }, { xi: -0.2, sg: 0.1, l0: 0.3, l1: 0.55 },
  { xi: 0.12, sg: 0.16, l0: 0.14, l1: 1.15 }, { xi: 0.48, sg: 0.09, l0: 0.26, l1: 0.42 }, { xi: 0.8, sg: 0.11, l0: 0.12, l1: 1.25 },
];
// drips: 0 to 2 from the pool, 3 and 4 from fingers 1 and 5, 5 to 9 from the runs (run, arc along it)
const DR = [
  { x: -0.12, z: 0.5, l0: 0.3, l1: 0.5, rd: 0.07, thr: 0.03 },
  { x: 0.08, z: 0.56, l0: 0.14, l1: 0.3, rd: 0.05, thr: 0.024 },
  { x: 0.27, z: 0.48, l0: 0.2, l1: 0.55, rd: 0.06, thr: 0.026 },
  { f: 1, l0: 0.06, l1: 0.5, rd: 0.05, thr: 0.02 },
  { f: 5, l0: 0.06, l1: 0.42, rd: 0.045, thr: 0.018 },
  { run: 0, a: 0.49, l0: 0, l1: 0.5, rd: 0.045, thr: 0.014 },
  { run: 0, a: 0.76, l0: 0, l1: 0.26, rd: 0.034, thr: 0.012 },
  { run: 0, a: 1.06, l0: 0, l1: 0.4, rd: 0.04, thr: 0.013 },
  { run: 1, a: 1.84, l0: 0, l1: 0.44, rd: 0.044, thr: 0.014 },
  { run: 1, a: 2.2, l0: 0, l1: 0.28, rd: 0.034, thr: 0.012 },
];
const ND = DR.length;
// the runs: corners of each route over the face (door units; the seams are 0.154 wide, 1.154 apart)
const RUNS = [
  { pts: [[-0.3, -1.19], [-0.6, -1.19], [-0.78, -1.154], [-1.731, -1.154], [-1.731, -2.1]], rT: 0.032, rH: 0.055 },
  { pts: [[-0.2, -1.118], [-0.577, -1.118], [-0.577, 0], [-1.6, 0]], rT: 0.032, rH: 0.052 },
  { pts: [[0.3, -1.19], [0.8, -1.19], [0.8, -2.55]], rT: 0.032, rH: 0.055 },
  { pts: [[0.2, -1.118], [0.68, -1.118], [0.68, 0.55]], rT: 0.03, rH: 0.048 },
];
const NRUN = RUNS.length;
const T_A = 0.72, T_C = 1.25, T_Q5 = 5.0, T_Q1 = 5.45;   // when each of the four drops lets go

export default {
  name: 'The drip',
  presentFor: HOME,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const h2 = cavity.h / 2, dd = cavity.d;
    const D122 = chosen('D122.19');

    /* ---- surfaces: tar black, a sharp specular, and a rim towards slate so its edge reads against the dark ---- */
    const tarHex = kit.blend(kit.blend(PALETTE.ink, PALETTE.purple, 0.1), '#000000', 0.45);
    const sheen = kit.blend(PALETTE.slate, PALETTE.purple, 0.3);
    const tar = (o = {}) => kit.mat(tarHex, {
      rough: 0.16, ...o,
      paint: (c) => mix(c, color(sheen), float(1).sub(normalView.z.abs()).pow(2.4).mul(0.6)),
    });

    /* ---- meshes ---- */
    const sheet = makeSurface(kit, tar({ side: 'double' }), { cols: COLS, rows: ROWS });
    const runs = makeStrands(kit, tar(), { count: NRUN, rows: NRC, radial: RADIAL });
    const drips = makeStrands(kit, tar(), { count: ND, rows: NR, radial: RADIAL });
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
    const POOL = V(0.05, h2 - 0.004, -dd + 0.42);
    pool.position.copy(POOL);
    // the blister on the back wall: a dome, with the eye set in its front
    const ZW = -dd + 0.02, BR = 0.2, ER = 0.1, EYE_R = 0.105;
    const bossGeo = new THREE.SphereGeometry(1, 26, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
    const boss = kit.mesh(bossGeo, tar());
    const BOSS = V(CX_IN, h2 - 0.52, ZW);
    boss.position.copy(BOSS);
    const FD = V(-0.3, -0.35, 1).normalize();   // the eye is set looking out and down, towards the middle of the calendar
    const YAW0 = Math.atan2(FD.x, FD.z), PITCH0 = Math.asin(FD.y);
    const eye = makeEye(kit, { radius: ER, pupil: 'slit', seed: 19, lidOpen: 0.8, shine: 0.5,
      palette: { skin: tarHex, wet: kit.blend(tarHex, PALETTE.redDark, 0.35), iris: PALETTE.amber, inner: kit.tint(PALETTE.amber, 0.45) } });
    const eyeP = V(BOSS.x, BOSS.y, ZW + 0.125);
    eye.group.position.copy(eyeP);
    eye.group.quaternion.setFromUnitVectors(V(0, 0, 1), FD);
    eye.group.scale.setScalar(EYE_R / ER);
    eye.group.traverse((o) => { o.frustumCulled = false; });
    const falls = kit.instanced(new THREE.SphereGeometry(1, 14, 10), tar(), 4);
    for (const m of [sheet.mesh, runs.mesh, drips.mesh, falls]) m.frustumCulled = false;
    root.add(pool, boss, sheet.mesh, runs.mesh, drips.mesh, falls, eye.group);

    /* ---- the sheet's path: down the back wall, round the corner, along the floor, over the sill, down the face ---- */
    const YC = h2 - 0.03, YF = -h2 + 0.02, ZT = ZB;
    const S1 = YC - YF - RC, S2 = RC * Math.PI / 2, S3 = ZT - ZW - RC, S4 = RHO * Math.PI / 2;
    const SA = S1, SB = SA + S2, SC = SB + S3, SD = SC + S4;      // arc lengths where each stretch ends
    const LMAX = SD + H_OUT, FMAX = 1.65;
    const sp = { y: 0, z: 0, ny: 0, nz: 0, dep: 0 };
    function spine(s) {
      if (s <= SA) { sp.y = YC - s; sp.z = ZW; sp.ny = 0; sp.nz = 1; sp.dep = 0; }
      else if (s <= SB) {
        const a = (s - SA) / RC, c = Math.cos(a), sn = Math.sin(a);
        sp.y = YF + RC - RC * sn; sp.z = ZW + RC - RC * c; sp.ny = sn; sp.nz = c; sp.dep = 0;
      } else if (s <= SC) { sp.y = YF; sp.z = ZW + RC + (s - SB); sp.ny = 1; sp.nz = 0; sp.dep = 0; }
      else if (s <= SD) {
        const a = (s - SC) / RHO, c = Math.cos(a), sn = Math.sin(a);
        sp.y = YF - RHO + RHO * c; sp.z = ZT + RHO * sn; sp.ny = c; sp.nz = sn; sp.dep = RHO * (1 - c);
      } else {
        // below the turn it comes back in against the face and clings
        const d = s - SD;
        sp.y = YF - RHO - d; sp.z = ZT + RHO * (1 - 0.85 * sm(clamp01(d / 0.25))); sp.ny = 0; sp.nz = 1; sp.dep = RHO + d;
      }
      return sp;
    }
    // the rows sit at fixed places along the path (close together where it turns and where it is seen closest);
    // rows past a column's front all lie on the front
    const rowS = new Float32Array(ROWS + 1);
    {
      const ends = [0, SA, SB, SC - 0.05, SD + 0.02, LMAX + FMAX];
      let r = 0;
      for (let g = 0; g < 5; g++) for (let i = 0; i < SEG[g]; i++) rowS[r++] = ends[g] + (ends[g + 1] - ends[g]) * (i / SEG[g]);
      rowS[ROWS] = LMAX + FMAX;
    }
    // the columns: from the middle of the back, round the left edge, across the face, round the right edge
    const colXi = new Float32Array(COLS + 1), colFront = new Uint8Array(COLS + 1), colEdge = new Float32Array(COLS + 1);
    for (let j = 0; j <= COLS; j++) {
      const q = (j / COLS) * 4;
      const th = (x) => { const a = x * Math.PI / 2; return 0.5 * Math.sin(a) + 0.5 * x; };
      let xi, front;
      if (q <= 1) { xi = -th(q); front = 0; } else if (q <= 3) { xi = th(q - 2); front = 1; } else { xi = th(4 - q); front = 0; }
      colXi[j] = xi; colFront[j] = front; colEdge[j] = Math.pow(Math.max(0, 1 - xi * xi), 0.4);
    }
    const colL = new Float32Array(COLS + 1), colF = new Float32Array(COLS + 1);
    const FRONT = COLS / 2;

    /* ---- the runs' routes: corners rounded, measured by arc; cut short of any door's opening and the panel's edge ---- */
    const routes = RUNS.map((R) => {
      const X = [], Y = [], A = [];
      let acc = 0;
      const push = (x, y) => { if (X.length) acc += Math.hypot(x - X[X.length - 1], y - Y[Y.length - 1]); X.push(x); Y.push(y); A.push(acc); };
      const P = R.pts, rc = 0.07;
      push(P[0][0], P[0][1]);
      for (let i = 1; i < P.length - 1; i++) {
        const [ax, ay] = P[i - 1], [bx, by] = P[i], [cx, cy] = P[i + 1];
        const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by);
        const p1x = bx - (bx - ax) / l1 * rc, p1y = by - (by - ay) / l1 * rc, p2x = bx + (cx - bx) / l2 * rc, p2y = by + (cy - by) / l2 * rc;
        push(p1x, p1y);
        for (let q = 1; q <= 8; q++) { const u = q / 8, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u; push(w0 * p1x + w1 * bx + w2 * p2x, w0 * p1y + w1 * by + w2 * p2y); }
      }
      push(P[P.length - 1][0], P[P.length - 1][1]);
      const n = X.length;
      const at = (a, out) => {
        let i = 1;
        while (i < n - 1 && A[i] < a) i++;
        const u = clamp01((a - A[i - 1]) / Math.max(1e-6, A[i] - A[i - 1]));
        out.x = X[i - 1] + (X[i] - X[i - 1]) * u; out.y = Y[i - 1] + (Y[i] - Y[i - 1]) * u;
        return out;
      };
      // where it must stop: a door's opening (it keeps to the panel between them) or the panel's edge
      let len = acc;
      const face = kit.face(), near = kit.neighbours(), o = { x: 0, y: 0 };
      for (let a = 0.3; a < acc; a += 0.02) {
        at(a, o);
        const m = 0.035;
        let bad = Math.abs(o.x) < cavity.w / 2 + m && Math.abs(o.y) < h2 + m;
        if (face && (o.x < face.x0 + 0.12 || o.x > face.x1 - 0.12 || o.y < face.y0 + 0.12 || o.y > face.y1 - 0.12)) bad = true;
        for (const nb of near) if (Math.abs(o.x - nb.x) < nb.w / 2 + m && Math.abs(o.y - nb.y) < nb.h / 2 + m) bad = true;
        if (bad) { len = Math.max(0, a - 0.1); break; }
      }
      return { at, len, full: acc };
    });

    /* ---- the script ---- */
    const init = {
      pool: 0, adv: 0, roll: 0, f0: 0, f1: 0, f2: 0, f3: 0, f4: 0, f5: 0, c0: 0, c1: 0, c2: 0, c3: 0,
      a0: 0, a1: 0, a2: 0, n0: 0, n2: 0, h0: 0, h2: 0, d0: 1, d2: 1,
      q3: 0, q4: 0, n3: 0, n4: 0, h3: 0, h4: 0, d3: 1, d4: 1,
      lid: 0, gp: -0.5,
    };
    // a pool's drop lands on the floor this long after it lets go
    const landA = Math.sqrt(2 * Math.max(0.2, cavity.h - 0.09 - DR[0].l0 - DR[0].l1 - 0.14) / GRAV);
    const landC = Math.sqrt(2 * Math.max(0.2, cavity.h - 0.09 - DR[2].l0 - DR[2].l1 - 0.14) / GRAV);
    const letGo = (T, a, n, h, d, back, cue) => [
      { at: T, dur: 0.03, how: 'cut', set: { [n]: 0, [d]: 0.25 }, cue, cueAt: 0.03 },
      { at: T + 0.03, dur: 0.14, how: 'lunge', set: { [a]: back, [h]: 1 } },
      { at: T + 0.2, dur: 1.0, how: 'smooth', set: { [h]: 0 } },
    ];
    const script = makeBeats({
      init,
      beats: [
        // ---- it drips: the pool swells, two of its stalactites neck and let go, the film creeps down the wall in surges
        { at: 0.04, dur: 0.45, how: 'lunge', set: { pool: 0.6 }, cue: ['wet', { strength: 0.45, bulk: 0.7 }] },
        { at: 0.7, dur: 0.5, how: 'lunge', set: { pool: 1 } },
        { at: 0.05, dur: T_A - 0.05, how: 'strike', set: { a0: 1 } },
        { at: 0.3, dur: T_A - 0.3, how: 'strike', set: { n0: 1 } },
        ...letGo(T_A, 'a0', 'n0', 'h0', 'd0', -0.45, ['snap', { strength: 0.4, bulk: 0.2 }]),
        { at: T_A + 0.25, dur: 2.2, how: 'creep', set: { a0: 0.25, d0: 0.7 } },
        { at: T_A + landA, cue: ['tick', { strength: 0.45, bulk: 0.2 }] },
        { at: 0.5, dur: T_C - 0.5, how: 'strike', set: { a2: 1 } },
        { at: 0.85, dur: T_C - 0.85, how: 'strike', set: { n2: 1 } },
        ...letGo(T_C, 'a2', 'n2', 'h2', 'd2', -0.4, ['snap', { strength: 0.45, bulk: 0.2 }]),
        { at: T_C + 0.25, dur: 2.2, how: 'creep', set: { a2: 0.2, d2: 0.7 } },
        { at: T_C + landC, cue: ['tick', { strength: 0.4, bulk: 0.2, minor: true }] },
        { at: 1.0, dur: 3.0, how: 'creep', set: { a1: 0.6 } },
        { at: 0.06, dur: 0.44, how: 'lunge', set: { adv: 0.12 } },
        { at: 0.5, dur: 0.25, how: 'creep', set: { adv: 0.15 } },
        { at: 0.75, dur: 0.5, how: 'lunge', set: { adv: 0.36 }, cue: ['creak', { strength: 0.3, bulk: 0.6, minor: true }] },
        { at: 1.25, dur: 0.2, how: 'creep', set: { adv: 0.38 } },
        // ---- into the corner and across the floor
        { at: 1.45, dur: 0.45, how: 'smooth', set: { adv: 0.5 } },
        { at: 1.9, dur: 0.5, how: 'smooth', set: { adv: 0.8 }, cue: ['wet', { strength: 0.3, bulk: 0.6, minor: true }] },
        // ---- it gathers at the sill, slower and slower, and pours over: the one big move, ending at once
        { at: 2.4, dur: 0.55, how: 'creep', set: { adv: 0.855 }, cue: ['creak', { strength: 0.5, bulk: 0.85 }] },
        { at: 2.95, dur: 0.45, how: 'jhk', set: { adv: 0.965 }, cue: ['wet', { strength: 0.55, bulk: 0.8 }], cueAt: 0.12 },
        { at: 2.95, dur: 0.5, how: 'smooth', set: { roll: 1 } },
        { at: 3.4, dur: 2.4, how: 'creep', set: { adv: 1 }, cue: ['thud', { strength: 0.9, bulk: 1 }] },
        // ---- down the face in fingers, each in surges with stalls between, a neighbour stalling while it runs
        { at: 3.3, dur: 0.6, how: 'smooth', set: { f2: 1 } },
        { at: 3.35, dur: 0.4, how: 'smooth', set: { f1: 0.3 } },
        { at: 4.0, dur: 0.4, how: 'smooth', set: { f1: 0.62 } },
        { at: 4.65, dur: 0.45, how: 'strike', set: { f1: 1 } },
        { at: 3.5, dur: 0.4, how: 'smooth', set: { f3: 0.4 } },
        { at: 4.2, dur: 0.4, how: 'smooth', set: { f3: 0.75 } },
        { at: 4.9, dur: 0.4, how: 'smooth', set: { f3: 1 } },
        { at: 3.6, dur: 0.6, how: 'smooth', set: { f0: 0.55 } },
        { at: 4.5, dur: 0.5, how: 'smooth', set: { f0: 1 } },
        { at: 3.45, dur: 0.55, how: 'smooth', set: { f4: 1 } },
        { at: 3.4, dur: 0.4, how: 'smooth', set: { f5: 0.35 } },
        { at: 4.1, dur: 0.4, how: 'smooth', set: { f5: 0.7 } },
        { at: 4.8, dur: 0.4, how: 'strike', set: { f5: 1 } },
        // two fingers carry a drop that necks and lets go
        { at: 4.2, dur: T_Q5 - 4.2, how: 'strike', set: { q4: 1 } },
        { at: 4.6, dur: T_Q5 - 4.6, how: 'strike', set: { n4: 1 } },
        ...letGo(T_Q5, 'q4', 'n4', 'h4', 'd4', 0.4, ['snap', { strength: 0.5, bulk: 0.2 }]),
        { at: 4.45, dur: T_Q1 - 4.45, how: 'strike', set: { q3: 1 } },
        { at: 5.05, dur: T_Q1 - 5.05, how: 'strike', set: { n3: 1 } },
        ...letGo(T_Q1, 'q3', 'n3', 'h3', 'd3', 0.4, ['snap', { strength: 0.55, bulk: 0.25 }]),
        // ---- along the seams: four runs, each a run and a stall and a run
        { at: 3.45, dur: 0.45, how: 'lunge', set: { c0: 0.22 } },
        { at: 3.9, dur: 0.3, how: 'creep', set: { c0: 0.26 } },
        { at: 4.2, dur: 0.5, how: 'lunge', set: { c0: 0.6 }, cue: ['creak', { strength: 0.3, bulk: 0.4, minor: true }] },
        { at: 4.7, dur: 0.3, how: 'creep', set: { c0: 0.64 } },
        { at: 5.0, dur: 0.5, how: 'smooth', set: { c0: 0.9 } },
        { at: 5.5, dur: 0.55, how: 'creep', set: { c0: 1 } },
        { at: 3.7, dur: 0.45, how: 'lunge', set: { c1: 0.2 } },
        { at: 4.15, dur: 0.35, how: 'creep', set: { c1: 0.24 } },
        { at: 4.5, dur: 0.5, how: 'lunge', set: { c1: 0.55 } },
        { at: 5.0, dur: 0.3, how: 'creep', set: { c1: 0.59 } },
        { at: 5.3, dur: 0.6, how: 'smooth', set: { c1: 0.95 }, cue: ['creak', { strength: 0.3, bulk: 0.4, minor: true }] },
        { at: 5.9, dur: 0.25, how: 'creep', set: { c1: 1 } },
        { at: 3.55, dur: 0.45, how: 'lunge', set: { c2: 0.3 } },
        { at: 4.0, dur: 0.3, how: 'creep', set: { c2: 0.34 } },
        { at: 4.3, dur: 0.5, how: 'lunge', set: { c2: 0.7 } },
        { at: 4.8, dur: 0.3, how: 'creep', set: { c2: 0.73 } },
        { at: 5.1, dur: 0.5, how: 'smooth', set: { c2: 1 } },
        { at: 3.9, dur: 0.5, how: 'lunge', set: { c3: 0.3 } },
        { at: 4.4, dur: 0.2, how: 'creep', set: { c3: 0.33 } },
        { at: 4.6, dur: 0.5, how: 'lunge', set: { c3: 0.65 } },
        { at: 5.1, dur: 0.3, how: 'creep', set: { c3: 0.68 } },
        { at: 5.4, dur: 0.55, how: 'smooth', set: { c3: 1 } },
        // ---- the eye in the room opens on it: down at what has got out, then at you
        { at: 4.55, dur: 0.18, how: 'strike', set: { lid: 0.55 }, cue: ['wet', { strength: 0.5, bulk: 0.25 }], cueAt: 0.02 },
        { at: 4.95, dur: 0.1, how: 'strike', set: { lid: 1 } },
        { at: 4.9, dur: 0.07, how: 'smooth', set: { gp: 0 } },
        // ---- home: the runs first, then the fingers, then the sheet over the sill, across the floor and up the wall
        { at: 6.1, dur: 0.9, how: 'smooth', set: { c0: 0 }, cue: ['wet', { strength: 0.4, bulk: 0.6 }] },
        { at: 6.2, dur: 0.85, how: 'smooth', set: { c1: 0 } },
        { at: 6.15, dur: 0.8, how: 'smooth', set: { c2: 0 } },
        { at: 6.2, dur: 0.8, how: 'smooth', set: { c3: 0 } },
        { at: 6.2, dur: 0.4, how: 'smooth', set: { q3: 0, q4: 0 } },
        { at: 6.3, dur: 0.7, how: 'smooth', set: { f0: 0 } },
        { at: 6.2, dur: 0.85, how: 'smooth', set: { f1: 0 } },
        { at: 6.5, dur: 0.5, how: 'smooth', set: { f2: 0 } },
        { at: 6.25, dur: 0.75, how: 'smooth', set: { f3: 0 } },
        { at: 6.45, dur: 0.55, how: 'smooth', set: { f4: 0 } },
        { at: 6.3, dur: 0.75, how: 'smooth', set: { f5: 0 } },
        { at: 6.65, dur: 0.3, how: 'smooth', set: { d3: 1, d4: 1 } },
        { at: 6.9, dur: 1.45, how: 'smooth', set: { adv: 0 }, cue: ['creak', { strength: 0.35, bulk: 0.8 }], cueAt: 0.3 },
        { at: 7.0, dur: 0.5, how: 'smooth', set: { roll: 0 } },
        { at: 7.0, dur: 0.25, how: 'smooth', set: { lid: 0 }, cue: ['wet', { strength: 0.3, bulk: 0.2, minor: true }], cueAt: 0.08 },
        { at: 7.05, dur: 0.2, how: 'smooth', set: { gp: -0.5 } },
        { at: 7.2, dur: 0.8, how: 'smooth', set: { a0: 0, d0: 1 } },
        { at: 7.1, dur: 0.8, how: 'smooth', set: { a1: 0 } },
        { at: 7.3, dur: 0.8, how: 'smooth', set: { a2: 0, d2: 1 } },
        { at: 7.6, dur: 0.8, how: 'smooth', set: { pool: 0 } },
      ],
    });
    // D122.19 alt: a dead stop at the sill, before it pours
    const clock = D122 ? (t) => t : M.freeze([[2.86, 0.3, 0]]);

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    let now = 0, prevT = -1;
    const NOSE = V();
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: name === 'tick' || name === 'snap' ? POOL : NOSE });
    }

    /* ---- state ---- */
    const follow = kit.follow({ hold: 0.4, cut: 0.75, rate: 1.0 });
    let woke = null, lastWoke = null, lastKey = '', probe = {};
    const dP = Array.from({ length: ND }, () => Array.from({ length: NR }, () => V()));
    const dR = Array.from({ length: ND }, () => new Float32Array(NR));
    const rP = Array.from({ length: NRUN }, () => Array.from({ length: NRC }, () => V()));
    const rR = Array.from({ length: NRUN }, () => new Float32Array(NRC));
    const P0 = Array.from({ length: ND }, () => V()), CK = Array.from({ length: ND }, () => V());
    const RK = new Float32Array(ND), LK = new Float32Array(ND), runL = new Float32Array(NRUN);
    const TIP = FG.map(() => V()), HEAD = RUNS.map(() => V());
    const FALL = [V(), V(), V(), V()], fallR = new Float32Array(4);
    const fallOf = [[0, T_A], [2, T_C], [3, T_Q1], [4, T_Q5]];
    const v1 = V(), v2 = V(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = V(), o2 = { x: 0, y: 0 };
    let life = 0, bt = 0, wideK = 1;

    const sheetX = (xi, s) => {
      const wf = sm(clamp01(sp.dep / 0.14));
      // its sides are not ruled: the edge runs in and out as it comes down
      const wk = 0.5 + 0.5 * wf, wob = 1 + 0.07 * wk * Math.sin(6.1 * s + 2.2 * xi + 0.8) + 0.04 * wk * Math.sin(11.3 * s - 1.7 * xi);
      // on the wall it is a stream that widens as it comes down, the white tiles either side of it
      const aIn = lerp(A_TOP, A_IN, sm(clamp01(s / SC)));
      return lerp(CX_IN, CX_OUT, wf) + lerp(aIn, A_OUT, wf) * wob * xi;
    };

    /* One drip: a thread from p0 down to a teardrop whose round middle is at (p0.x, cy, cz). The thread's rows are
     * even; the drop's top is drawn out over about 2.4 radii and its underside is a hemisphere, the last row its
     * pole. neck 0..1 closes the thread just above the drop; hook bends the lower thread aside (a thread that has
     * just let go). A drip of no length lies in its root with no radius. */
    function drip(k, p0, cy, cz, R, thr, neck, hook, beads) {
      const P = dP[k], Rr = dR[k];
      const Ltot = p0.y - (cy - R);
      if (!(Ltot > 0.012) || !(R > 0.001)) {
        for (let i = 0; i < NR; i++) { P[i].copy(p0); Rr[i] = 0; }
        drips.set(k, P, Rr); CK[k].copy(p0); RK[k] = 0; LK[k] = 0;
        return;
      }
      const hu = Math.max(0, Math.min(2.4 * R, Ltot - R - 0.02)), Lt = Math.max(0, Ltot - R - hu);
      const a0 = Math.max(0.35 * Ltot, Ltot - 0.36), turn = hook * 1.5 * Math.PI;
      let hx = 0, hy = 0, aPrev = 0;
      const bw = Math.max(0.04, 2.2 * thr), gap = 9.02 * thr;   // a bead's length, and the spacing of the fastest growing mode
      for (let i = 0; i < NR; i++) {
        let a, r;
        if (i < NTH) {
          a = Lt * (i / (NTH - 1));
          r = thr + 0.025 * Math.exp(-a / 0.06);
          if (beads > 0 && Lt > 0.2) {
            const ph = ((a - bt * 0.14 - k * 0.37) / gap) % 1, d = (ph < 0 ? ph + 1 : ph) - 0.5;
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
        if (hook !== 0 && a > a0) { const ph = turn * ((a - a0) / (Ltot - a0)); hx += Math.sin(ph) * (a - aPrev); hy += (1 - Math.cos(ph)) * (a - aPrev); }
        aPrev = a;
        const f = clamp01(a / Math.max(1e-4, Ltot - R));
        P[i].set(p0.x + hx, p0.y - a + hy, p0.z + (cz - p0.z) * f * f);
        Rr[i] = r;
      }
      drips.set(k, P, Rr);
      CK[k].set(p0.x, cy, cz); RK[k] = R; LK[k] = Ltot;
    }

    // a point of run k at arc a, with the small waver it has once it is clear of its neighbour in the seam
    function runAt(k, a, out) {
      routes[k].at(a, o2);
      const w = 0.009 * sm(clamp01((a - 0.55) / 0.3));
      out.x = o2.x + w * Math.sin(7.3 * a + 1.9 * k); out.y = o2.y + w * Math.sin(9.1 * a + 2.7 * k + 1);
      return out;
    }
    /* One run along a seam, out to arc L: a thin trail with beads moving down it, a swell, and a rounded front
     * that lies down onto the face at its tip. The front is slight while it shares the seam under the door. */
    function run(k, L) {
      const P = rP[k], Rr = rR[k], S = RUNS[k], full = routes[k].len;
      runL[k] = L;
      if (!(L > 0.02)) {
        runAt(k, 0, v2);
        for (let i = 0; i < NRC; i++) { P[i].set(v2.x, v2.y, ZC0 + 0.03); Rr[i] = 0; }
        runs.set(k, P, Rr); HEAD[k].copy(P[0]);
        return;
      }
      const rT = S.rT * (1 - 0.22 * clamp01(L / Math.max(0.5, full)));     // volume kept: thinner the further it has gone
      const rH = Math.min(lerp(0.034, S.rH, sm(clamp01((L - 0.5) / 0.3))), 0.45 * L);
      const hu = Math.min(1.8 * rH, L - rH), Lt = Math.max(0, L - rH - hu);
      const gap = 9.02 * rT, bw = 2.4 * rT;
      for (let i = 0; i < NRC; i++) {
        let a, r;
        if (i < CT) {
          a = Lt * (i / (CT - 1));
          const ph = ((a - bt * 0.1 - k * 0.41) / gap) % 1, d = (ph < 0 ? ph + 1 : ph) - 0.5;
          r = rT * (1 + 0.38 * Math.exp(-((d * gap / bw) ** 2) * 4) * sm(clamp01((a - 0.5) / 0.2)));
        } else if (i < CT + CUP) {
          const h = (i - CT + 1) / (CUP + 1);
          a = Lt + hu * h;
          r = rT + (rH - rT) * Math.pow(0.5 - 0.5 * Math.cos(Math.PI * h), 0.85);
        } else {
          const th = (Math.PI / 2) * ((i - CT - CUP) / (CSPH - 1));
          a = Lt + hu + rH * Math.sin(th);
          r = i === NRC - 1 ? 0 : rH * Math.cos(th);
        }
        runAt(k, a, v2);
        P[i].set(v2.x, v2.y, ZC0 + r);
        Rr[i] = r;
      }
      runs.set(k, P, Rr);
      HEAD[k].copy(P[CT + CUP]);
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
        if (fresh) { runs.begin(); drips.begin(); }
        life = Math.max(live, 0.6 * wl);
        bt = Wk && staticPose ? (s.t || 0) : ct;   // the alt's stop holds the breathing as well
        const cal = kit.calendar(), fold = kit.fold;

        /* ---- the pool and the blister ---- */
        const poolK = g('pool');
        const breathe = life * Math.sin(TAU * (bt / 2.9 + 0.1));
        pool.scale.set(0.32 * (1 + 0.05 * poolK + 0.015 * breathe), 0.15 * (1 + 0.5 * poolK - 0.12 * breathe + 0.1 * wl), 0.3 * (1 + 0.04 * poolK));
        const bs = BR * (1 + 0.03 * life * Math.sin(TAU * (bt / 3.7 + 0.4)) + 0.03 * wl);
        boss.scale.set(bs, bs, BR * (1 + 0.05 * poolK + 0.04 * wl));

        /* ---- the sheet ---- */
        const adv = g('adv'), roll = g('roll');
        const Lmid = L0 + adv * (LMAX - L0) + 0.05 * wl;
        const out = sm(clamp01((Lmid - SD) / 0.2));     // how far it is out over the sill: the fingers lengthen only then
        for (let k = 0; k < FG.length; k++) {
          const F = FG[k];
          F.len = (F.l0 + F.l1 * g(`f${k}`) * out) * (1 + 0.035 * life * Math.sin(TAU * (bt / (2.1 + 0.3 * k) + k * 0.23))) + 0.02 * wl;
        }
        for (let j = 0; j <= COLS; j++) {
          let f = 0, fa = 0;      // each finger blunt: parallel sides and a round end
          for (let k = 0; k < FG.length; k++) { const e = Math.exp(-(((colXi[j] - FG[k].xi) / FG[k].sg) ** 4)); f += FG[k].len * e; fa = Math.max(fa, e); }
          colL[j] = Lmid + f; colF[j] = fa;
        }
        sheet.write((i, j, u, v, o) => {
          const Lj = colL[j], sA = Math.min(rowS[i], Lj), d = Lj - sA, xi = colXi[j];
          spine(sA);
          let T = sA < SA ? T_W : sA < SC ? lerp(T_W, T_FL, sm(clamp01((sA - SA) / S2))) : lerp(T_FL, T_F, sm(clamp01(sp.dep / 0.3)));
          T += 0.05 * Math.exp(-(((sA - SA - S2 * 0.5) / 0.16) ** 2));                     // it lies deeper in the corner
          T += T_ROLL * roll * Math.exp(-(((sA - SC - S4 * 0.6) / 0.13) ** 2));           // the roll over the sill
          T += (T_RIM + T_RIMF * colF[j]) * Math.exp(-(((d - 0.08) / 0.085) ** 2));      // the thick rim, thicker in a finger
          T += 0.03 * colF[j] * sm(clamp01((sp.dep - 0.1) / 0.4));                        // a run down the film into each finger
          T *= 1 + 0.16 * Math.sin(5.2 * xi + 2.4 * sA - 0.5 * bt * life + 1.3);
          T *= 1 + 0.035 * life * Math.sin(TAU * (bt / 2.7 - sA * 0.35));
          T *= Math.sqrt(clamp01(d / 0.06)) * Math.sqrt(clamp01(sA / 0.1)) * colEdge[j];
          const off = colFront[j] ? T : -0.012 * colEdge[j];
          o.set(sheetX(xi, sA), sp.y + sp.ny * off, sp.z + sp.nz * off);
        });
        sheet.done();
        spine(Lmid); NOSE.set(sheetX(0, Lmid), sp.y, sp.z);
        for (let k = 0; k < FG.length; k++) { const sT = Lmid + FG[k].len; spine(sT); TIP[k].set(sheetX(FG[k].xi, sT), sp.y, sp.z); }
        // crossing the floor it laps against the foot of the folded boards, and they give
        if (presenting && fold && NOSE.y < -h2 + 0.05 && NOSE.z > fold.z0 - 0.05 && NOSE.z < 0.05) kit.touch(v1.set(fold.x1, -h2 + 0.08, Math.min(NOSE.z, fold.z1)), 0.3);

        /* ---- the runs along the seams ---- */
        for (let k = 0; k < NRUN; k++) run(k, routes[k].len * g(`c${k}`) * out);
        runs.done();

        /* ---- the drips ---- */
        for (let k = 0; k < ND; k++) {
          const D = DR[k];
          if (k < 3) {
            // from the pool: longer and thinner as it necks, shorter than at rest once it has let go
            const a = g(`a${k}`), L = Math.max(0.07, D.l0 + D.l1 * a + 0.05 * wl);
            const R = D.rd * (k === 1 ? 1 : g(`d${k}`)) * (1 + 0.03 * life * Math.sin(TAU * (bt / 2.2 + k * 0.31)));
            P0[k].set(POOL.x + D.x, h2 - 0.09, -dd + D.z);
            drip(k, P0[k], P0[k].y - L + R, P0[k].z, R, Math.max(0.01, D.thr * Math.sqrt(D.l0 / Math.max(D.l0, L))),
              k === 1 ? 0 : g(`n${k}`), k === 1 ? 0 : (k === 0 ? 1 : -1) * g(`h${k}`), 0.8);
          } else if (k < 5) {
            // from a finger's tip, once it is out on the face
            const q = g(`q${k}`) * out, tip = TIP[D.f];
            const L = D.l0 + D.l1 * q, R = D.rd * g(`d${k}`) * clamp01(q * 3);
            P0[k].set(tip.x, tip.y + 0.05, tip.z + 0.04);
            drip(k, P0[k], P0[k].y - L + R, Math.max(P0[k].z, ZB + R + 0.012), R, q > 0.001 ? Math.max(0.008, D.thr * (1 - 0.4 * q)) : 0,
              g(`n${k}`), (k === 3 ? 1 : -1) * g(`h${k}`), 0.7 * clamp01(q * 2));
          } else {
            // from a level stretch of a run, once its front has gone by
            const grown = sm(clamp01((runL[D.run] - D.a - 0.12) / 0.55));
            const L = D.l1 * grown * (1 + 0.03 * life * Math.sin(TAU * (bt / (1.9 + 0.2 * k) + k * 0.4))), R = D.rd * clamp01(grown * 2.5);
            runAt(D.run, D.a, v2);
            P0[k].set(v2.x, v2.y - 0.012, ZC0 + RUNS[D.run].rT);
            drip(k, P0[k], P0[k].y - L + R, ZC0 + R + 0.004, R, grown > 0.001 ? D.thr : 0, 0, 0, 0.7 * grown);
          }
        }
        drips.done();

        /* ---- what has let go: a drop under gravity, drawn out along its fall ---- */
        for (let i = 0; i < 4; i++) {
          const [k, tc] = fallOf[i], D = DR[k], age = ct - tc, inRoom = k < 3;
          let r = 0;
          if (age >= 0 && live > 0) {
            const y0 = P0[k].y - (D.l0 + D.l1) + D.rd;
            const y = y0 - 0.5 * GRAV * age * age;
            FALL[i].set(P0[k].x, y, inRoom ? P0[k].z : Math.max(P0[k].z, ZB + D.rd + 0.012));
            const bottom = inRoom ? -h2 + 0.14 + D.rd : (cal ? cal.y0 : -5.2) - 0.6;
            r = y > bottom ? D.rd * live : 0;
            const vel = GRAV * age;
            sc.set(r * (1 - 0.12 * clamp01(vel / 4)), r * (1 + 0.5 * clamp01(vel / 4)), r * (1 - 0.12 * clamp01(vel / 4)));
          }
          if (r <= 0) { FALL[i].copy(POOL).y -= 0.06; sc.set(0, 0, 0); }
          fallR[i] = r;
          falls.setMatrixAt(i, m4.compose(FALL[i], q1.identity(), sc));
        }
        falls.instanceMatrix.needsUpdate = true;

        /* ---- the eye in the blister ---- */
        const lid = g('lid');
        let gy = 0, gp = g('gp') * (lid > 0 ? 1 : 0);
        if (s.pointerNow && lid > 0.4 && !staticPose) {
          gy += 0.6 * Math.max(-0.6, Math.min(0.6, Math.atan2(s.pointerNow.x - eyeP.x, -eyeP.z) - YAW0)) * live;
          gp += 0.6 * Math.max(-0.5, Math.min(0.5, Math.atan2(s.pointerNow.y - eyeP.y, -eyeP.z) - PITCH0)) * live;
        }
        const fx = M.fixate ? 0.012 * life * Math.sin(TAU * bt / 0.9) : 0;
        eye.setGaze(gy * live + (Wk ? Wk.yaw * wl : 0) + fx, gp * live + (Wk ? Wk.pitch * wl : 0));
        eye.setLids(Math.min(1, lid * live + 0.42 * wl));
        eye.setPupil(lerp(0.34, 0.12, clamp01((ct - 4.9) / 0.12)) * live + 0.26 * (1 - live));
        if (eye.setMembrane) eye.setMembrane(lid > 0.02 && live > 0.5 ? clamp01(1 - (ct - 4.6) / 0.2) : 0);

        /* ---- sound ---- */
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        probe = { ct, adv, Lmid, nose: [NOSE.x, NOSE.y, NOSE.z], runs: Array.from(runL), routes: routes.map((r) => [r.len, r.full]) };
      },
      look(s) {
        v1.copy(s.pointer).sub(eyeP);
        const yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(v1.x, Math.max(0.05, v1.z)) - YAW0));
        const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(v1.y, Math.hypot(v1.x, Math.max(0.05, v1.z))) - PITCH0));
        const a = follow.update(yaw, pitch, s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };

    /* ---- parts, for the motion lab and the checks ---- */
    const dAt = (k, i) => { const a = drips.at(k, i); return [a.p.x, a.p.y, a.p.z, Math.max(a.r, 0.004)]; };
    const rAt = (k, i) => { const a = runs.at(k, i); return [a.p.x, a.p.y, a.p.z, Math.max(a.r, 0.004)]; };
    const dLimb = (k) => () => [0, 6, 12, 18, NTH + NUP].map((i) => dAt(k, i));
    const names = ['run left', 'run up the seam', 'run down the frame', 'run up the frame'];
    root.userData.parts = [
      { name: 'sheet', group: 'sheet', objects: [sheet.mesh, pool, boss], probe: () => [[NOSE.x, NOSE.y, NOSE.z, 0.06], ...TIP.map((p) => [p.x, p.y, p.z, 0.05])] },
      ...names.map((name, k) => ({ name, group: 'runs', objects: [runs.mesh], probe: () => [0, 14, 28, 42, 56, CT + CUP].map((i) => rAt(k, i)) })),
      ...[0, 1, 2].map((k) => ({ name: `pool drip ${k}`, group: 'room', objects: [drips.mesh], probe: dLimb(k) })),
      ...[3, 4].map((k) => ({ name: `finger drip ${k - 3}`, group: 'fingers', objects: [drips.mesh], probe: dLimb(k) })),
      ...[5, 6, 7, 8, 9].map((k) => ({ name: `seam drip ${k - 5}`, group: 'seams', objects: [drips.mesh], probe: dLimb(k) })),
      ...eye.parts(root),
    ];
    // the fingers' and the seams' drips are carried by what they hang from
    root.userData.wake = { groups: ['fingers', 'seams'], at: [[3.3, HOME]] };
    root.userData.probe = () => probe;

    // Runs and drips as capsules, for tools/chains.mjs. A drip is given from clear of what it hangs from.
    root.userData.chains = () => {
      const out = [];
      for (let k = 0; k < NRUN; k++) {
        const pts = [];
        if (runL[k] > 0.02) for (let i = 0; i < NRC; i += 2) { const a = runs.at(k, i); pts.push([a.p.x, a.p.y, a.p.z, a.r]); }
        out.push({ name: names[k], pts });
      }
      for (let k = 0; k < ND; k++) {
        const pts = [], clear = k < 3 ? 0.1 : k < 5 ? 0.09 : 0.07;
        if (RK[k] > 0) for (let i = 0; i < NR; i++) { const a = drips.at(k, i); if (P0[k].y - a.p.y >= clear) pts.push([a.p.x, a.p.y, a.p.z, a.r]); }
        out.push({ name: `drip ${k}`, pts });
      }
      return out;
    };

    // Own parts that chains() does not cover: what falls against every drip but its own, the pool's drips against
    // the blister, the eye against the film's face, drips against the sheet away from their own finger
    root.userData.selfCheck = () => {
      let pen = -1, info = '';
      const f3 = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      const hit = (a, ra, b, rb, what) => { const d = ra + rb - a.distanceTo(b); if (d > pen) { pen = d; info = `${what} (${f3(a)}) (${f3(b)})`; } };
      const L = Array.from({ length: ND }, (_, k) => Array.from({ length: NR }, (_, i) => { const a = drips.at(k, i); return [a.p.clone(), a.r]; }));
      for (let i = 0; i < 4; i++) {
        if (!(fallR[i] > 0)) continue;
        for (let k = 0; k < ND; k++) { if (k === fallOf[i][0]) continue; for (const [p, r] of L[k]) if (r) hit(FALL[i], fallR[i], p, r, `fall ${i} x drip ${k}`); }
        for (let k = 0; k < NRUN; k++) if (runL[k] > 0.02) for (let j = 0; j < NRC; j += 2) { const a = runs.at(k, j); hit(FALL[i], fallR[i], a.p, a.r, `fall ${i} x run ${k}`); }
        if (fallOf[i][0] < 3) hit(FALL[i], fallR[i], BOSS, BR * 1.1, `fall ${i} x blister`);
      }
      for (let k = 0; k < 3; k++) for (const [p, r] of L[k]) if (r) { hit(p, r, BOSS, BR * 1.1, `pool drip ${k} x blister`); hit(p, r, eyeP, EYE_R, `pool drip ${k} x eye`); }
      const pv = V();
      for (let i = 0; i <= ROWS; i += 2) for (let j = FRONT / 2; j <= FRONT * 1.5; j += 2) {
        sheet.at(i, j, pv);
        for (let k = 0; k < ND; k++) {
          if (k < 3 && pv.z > -dd + 0.3) continue;      // the pool's drips hang clear of the wall; the floor under them takes what falls
          if ((k === 3 || k === 4) && Math.abs(colXi[j] - FG[DR[k].f].xi) <= 0.3) continue;
          for (let r = 8; r < NR; r += 3) if (L[k][r][1]) hit(L[k][r][0], L[k][r][1], pv, 0, `drip ${k} x sheet`);
        }
        for (let n = 0; n < 4; n++) if (fallR[n] > 0 && fallOf[n][0] >= 3 && Math.abs(colXi[j] - FG[DR[fallOf[n][0]].f].xi) > 0.3) hit(FALL[n], fallR[n], pv, 0, `fall ${n} x sheet`);
      }
      return { pen, info };
    };

    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
