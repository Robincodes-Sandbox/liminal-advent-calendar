/* Day 19: the ooze (decision D193; Codex's day19-seep.js is its alt, day19-tar.js behind D199, day19-drip.js behind D190).
 * Robin, 14 Dec: "I don't think it should lunge out, but the ooze should be dripping, pouring out, liike it's a
 * corruption that spreads from inside the room". Nothing comes at the viewer and nothing is in front of the door's
 * own opening. It is a leak that gets out.
 *
 * The ceiling of the tall tiled room has a pool on it, lobed, steep at its rim, sagging where each stalactite
 * hangs; trickles run from it down the back wall. It drips: stalactites neck and let go, the threads snapping back
 * in a hook. It pours: two ropes come down from the pool, thinning with the fall, beads running down them, and
 * each lays itself in a turning coil where it lands (a viscous thread that lands buckles into a helix). The pool on
 * the floor rises and heaps against the sill, slower and slower, then rolls over it as one thick sheet. Below the
 * sill the sheet's edge goes into five fingers of unequal width and length (a heavy layer goes into spikes at a
 * spacing, Rayleigh-Taylor), each on its own clock in surges and stalls (a viscous front stalls unless it is fed);
 * a finger's head is wider and thicker than the trail behind it (volume kept; the ridge at a draining front).
 * Veins creep along the seams and down the frame, a rounded front and a thinner trail with beads on it
 * (Plateau-Rayleigh, about nine thread radii apart). Late, one bulge travels up the longest finger against the
 * flow, over the sill and into the room (D194). Then it drains: the ropes neck at the top and fall in, the heads
 * empty, and what is on the face is a thin matte film and a few hanging drips, eaten away as it settles.
 * Sources: docs/entities/day19.md and docs/REFERENCE.md section 5.
 *
 * One beat script. The static form is the script at t = 0: pool, stalactites, trickles, a low lip of pool behind
 * the sill, all inside the room. No freeze anywhere (D122.19): the gather at the sill is a slowing.
 * The wrapped sheet, the drip and the seam run are after the stopped redo of 14 Dec (branch r13-d19b). */
import { float, vec3, mix, color, attribute, normalView, reflectVector, positionLocal, mx_noise_float } from 'three/tsl';
import { makeBeats } from '../entities/beats.js';
import { makeStrands } from '../entities/strands.js';
import { makeSurface } from '../entities/surface.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const COLS = 176;                   // the sheet's columns, wrapped: half of them are the side you see
const SEG = [20, 10, 80];           // its rows: across the floor, over the sill, down the face
const R0 = SEG[0] + SEG[1], ROWS = R0 + SEG[2];
const NR = 36, NSPH = 8, NUP = 5, NTH = NR - NSPH - NUP;      // a drip: thread, the drop's drawn-out top, its round underside
const NRC = 72, CSPH = 8, CUP = 6, CT = NRC - CSPH - CUP;     // a vein: trail, swell, rounded front
const NRP = 76, NF = 34, NC = NRP - NF;                       // a rope: the fall, the coil
const PC = 56, PR = 16;             // the ceiling pool: round it, and out from its middle
const RADIAL = 8;
const GRAV = 6.5;
const HOME = 8.4;
const ZB = 0.03;                    // back of the sheet on the face
const ZC0 = 0.012;                  // the plane the veins lie on
const RHO = 0.07;                   // the turn over the sill
const H_OUT = 0.2;                  // how far the sheet's edge comes below the turn; the rest is fingers
const A_IN = 0.39, CX_IN = 0.07;    // the pool on the floor: half-width and middle (clear of the folded boards)
const A_OUT = 0.54, CX_OUT = 0.0;   // and the sheet on the face
// fingers: where across the sheet (-1..1), half-width, length below the sheet's edge, how thick the head stands
const FG = [
  { xi: -0.74, sg: 0.12, l1: 0.78, hd: 0.07 }, { xi: -0.36, sg: 0.17, l1: 1.75, hd: 0.105 }, { xi: 0.02, sg: 0.1, l1: 0.42, hd: 0.055 },
  { xi: 0.37, sg: 0.14, l1: 1.2, hd: 0.085 }, { xi: 0.77, sg: 0.11, l1: 0.6, hd: 0.065 },
];
const NFG = FG.length, BIG = 1;
// drips: 0 to 4 hang from the ceiling pool (0 and 1 where the ropes come down), 5 and 6 from fingers 3 and 4,
// 7 to 9 from the vein over door 1 (arc along it)
const DR = [
  { x: 0.17, z: 0.38, l0: 0.2, l1: 0.42, rd: 0.062, thr: 0.028 },
  { x: -0.1, z: 0.62, l0: 0.3, l1: 0, rd: 0.07, thr: 0.03 },
  { x: -0.2, z: 0.36, l0: 0.34, l1: 0.5, rd: 0.066, thr: 0.028 },
  { x: 0.33, z: 0.68, l0: 0.15, l1: 0.46, rd: 0.052, thr: 0.024 },
  { x: 0.02, z: 0.9, l0: 0.24, l1: 0.3, rd: 0.058, thr: 0.026 },
  { f: 3, l0: 0.05, l1: 0.46, rd: 0.05, thr: 0.02 },
  { f: 4, l0: 0.05, l1: 0.4, rd: 0.046, thr: 0.018 },
  { run: 0, a: 0.62, l0: 0, l1: 0.46, rd: 0.046, thr: 0.015 },
  { run: 0, a: 0.9, l0: 0, l1: 0.24, rd: 0.034, thr: 0.012 },
  { run: 0, a: 1.16, l0: 0, l1: 0.36, rd: 0.04, thr: 0.013 },
];
const ND = DR.length;
// ropes: which drip's root it comes down from, radius at the root and where it lands, the coil's radius and turns, its spin
const ROPE = [
  { d: 0, r0: 0.044, r1: 0.021, cR: 0.052, turns: 3.2, spin: 2.3 },
  { d: 1, r0: 0.058, r1: 0.027, cR: 0.066, turns: 3.4, spin: -1.8 },
];
// veins on the face: corners of each route (door units; the seams are 0.154 wide, 1.154 apart), trail and front radius
// wv is how far it wanders from its line. The second forks from the first and climbs the seam: a groove wicks it up.
const RUNS = [
  { pts: [[-0.47, -1.154], [-1.731, -1.154], [-1.731, -2.7]], rT: 0.03, rH: 0.05, wv: 0.014 },
  { pts: [[-0.577, -1.154], [-0.577, 0], [-1.6, 0]], rT: 0.019, rH: 0.03, wv: 0.02, fork: 0.1 },
  { pts: [[0.47, -1.19], [0.7, -1.19], [0.84, -1.42], [0.84, -3.75]], rT: 0.048, rH: 0.085, wv: 0.03, frame: true },
  { pts: [[0.6, -1.19], [0.6, -2.35]], rT: 0.028, rH: 0.05, wv: 0.012, frame: true, fork: 0.17 },
];
const NRUN = RUNS.length;
// trickles down the back wall from the pool's edge: where across, length at rest, further length
const TRK = [{ x: -0.16, l0: 0.34, l1: 0.5 }, { x: 0.04, l0: 0.62, l1: 0.42 }, { x: 0.22, l0: 0.2, l1: 0.3 }, { x: 0.36, l0: 0.44, l1: 0.62 }];
const NTRK = TRK.length;
const T2 = 0.62, T0 = 1.0, T3 = 1.55, T3B = 4.9, T6 = 5.8, T5 = 6.5;   // when each drop lets go

export default {
  name: 'The ooze',
  presentFor: HOME,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const h2 = cavity.h / 2, w2 = cavity.w / 2, dd = cavity.d;
    const D122 = chosen('D122.19'), BULGE = chosen('D194'), FAR = chosen('D195');
    const REACH = FAR ? 1 : 0.45;
    const zIn = (f) => -Math.min(dd - 0.14, 0.12 + f * (dd - 0.26));     // a depth into the room, 0 at the front, 1 at the back
    /* The door's four boards fold in across the front of the room while the room is first seen, two Vs a quarter
     * of the door deep drawing away to the left. What is in the room at rest stays behind where they pass: the
     * second V's point runs on an ellipse, the last board's envelope is an astroid (a ladder sliding down a wall). */
    const sweep = (x) => {
      const X = clamp01((x + w2) / cavity.w);
      const D = X < 0.65 ? 0.25 * Math.sqrt(1 - (X / 0.75) ** 2) : Math.pow(1 - Math.pow(X, 2 / 3), 1.5);
      return -(D * cavity.w + 0.095);
    };

    /* ---- surfaces: tar. Near black with purple in it; glossy where it is thick and matte where it is a film (`wet`);
     * a rim towards slate; and what it reflects is a function on the material, not a lamp (day 17's helmet, D63):
     * a dim sky above, a soft window up and to the left, a sharp one inside it, a petrol green from below. ---- */
    const tarHex = kit.blend(kit.blend(PALETTE.ink, PALETTE.purple, 0.12), '#000000', 0.66);
    const stainHex = kit.blend(kit.blend(PALETTE.ink, PALETTE.purple, 0.22), '#000000', 0.25);
    const sheenHex = kit.blend(PALETTE.slate, PALETTE.purple, 0.42), oilHex = kit.blend(PALETTE.greenDark, PALETTE.blue, 0.4);
    const U = kit.uniforms;
    function tar({ wet = false, face = false, side } = {}) {
      const w = wet ? attribute('wet', 'float') : float(1);
      const m = kit.mat(tarHex, {
        rough: 0.14, side,
        // the rim goes to a purple slate, and through a petrol green on the way there (a film of oil on it)
        paint: (c) => {
          const f = float(1).sub(normalView.z.abs());
          const rim = mix(color(oilHex), color(sheenHex), f.smoothstep(0.5, 0.85));
          return mix(mix(color(stainHex), c, w), rim, f.pow(3.2).mul(0.42).mul(w.mul(0.75).add(0.25)));
        },
      });
      if (wet) m.roughnessNode = mix(float(0.66), float(0.13), w);
      const Rv = reflectVector, up = Rv.y;
      const lobe = (x, y, z, p) => Rv.dot(vec3(x, y, z).normalize()).max(0).pow(p);
      const env = vec3(0.2, 0.19, 0.3).mul(up.smoothstep(-0.1, 0.9).mul(0.7))
        .add(vec3(0.86, 0.84, 0.95).mul(lobe(-0.35, 0.5, 0.8, 7).mul(1.3).add(lobe(-0.25, 0.34, 0.9, 70).mul(14)).add(lobe(0.5, 0.2, 0.8, 30).mul(3))))
        .add(vec3(0.04, 0.14, 0.11).mul(up.negate().smoothstep(0.05, 0.7).mul(0.6)));
      const lum = env.dot(vec3(0.3, 0.55, 0.15));
      m.envNode = mix(env, vec3(lum), U.grey).mul(mix(float(1), float(0.5), U.grey)).mul(w.mul(0.92).add(0.08));
      if (face) {
        // what is out on the face is eaten away as it settles (the kit's dissolve); what is in the room stays
        const n = mx_noise_float(positionLocal.mul(13)).mul(0.5).add(0.5);
        m.maskNode = positionLocal.z.lessThan(-0.01).or(n.greaterThan(U.dissolve.mul(1.08)));
      }
      return m;
    }

    /* ---- meshes ---- */
    const sheet = makeSurface(kit, tar({ wet: true, face: true, side: 'double' }), { cols: COLS, rows: ROWS });
    const SC1 = COLS + 1;
    const wetA = new Float32Array(SC1 * (ROWS + 1)).fill(1);
    const wetAttr = new THREE.BufferAttribute(wetA, 1).setUsage(THREE.DynamicDrawUsage);
    sheet.mesh.geometry.setAttribute('wet', wetAttr);
    const pool = makeSurface(kit, tar({ side: 'double' }), { cols: PC, rows: PR });
    const ropes = makeStrands(kit, tar(), { count: ROPE.length, rows: NRP, radial: RADIAL });
    const runs = makeStrands(kit, tar({ face: true }), { count: NRUN + NTRK, rows: NRC, radial: RADIAL });
    const drips = makeStrands(kit, tar({ face: true }), { count: ND, rows: NR, radial: RADIAL });
    const NFALL = 6, NBEAD = 22;
    const falls = kit.instanced(new THREE.SphereGeometry(1, 14, 10), tar(), NFALL);
    const beads = kit.instanced(new THREE.SphereGeometry(1, 10, 6, 0, TAU, Math.PI / 2, Math.PI / 2), tar(), NBEAD);
    for (const m of [sheet.mesh, pool.mesh, ropes.mesh, runs.mesh, drips.mesh, falls, beads]) m.frustumCulled = false;
    root.add(pool.mesh, beads, sheet.mesh, ropes.mesh, runs.mesh, drips.mesh, falls);

    /* ---- the ceiling pool: where it is, its lobed edge, and the lumps its stalactites hang from ---- */
    const PZ0 = zIn(0.12), PZ1 = -dd + 0.012;
    const POOL = V(0.06, h2 - 0.004, (PZ0 + PZ1) / 2), PRX = 0.33, PRZ = (PZ0 - PZ1) / 2;
    const lobeR = (a) => 1 + 0.11 * Math.sin(3 * a + 0.7) + 0.075 * Math.sin(5 * a + 2.1) + 0.045 * Math.sin(8 * a);
    const ROOT = DR.slice(0, 5).map((D) => V(POOL.x + D.x - 0.06, h2 - 0.075, zIn(D.z)));
    // beads of it on the tiles round the pool (Codex's ceiling beads), each at a fixed place
    const BEAD = Array.from({ length: NBEAD }, (_, i) => {
      const a = TAU * (i / NBEAD) + 1.7 * M.hash(i, 3), far = 1.1 + 0.42 * M.hash(i, 7);
      return { x: Math.max(-0.3, Math.min(w2 - 0.05, POOL.x + PRX * far * lobeR(a) * Math.cos(a))),
        z: Math.max(PZ1 + 0.03, Math.min(-0.1, POOL.z + PRZ * far * lobeR(a) * Math.sin(a))), r: 0.011 + 0.02 * M.hash(i, 11) ** 2 };
    });
    for (const B of BEAD) B.z = Math.min(B.z, sweep(B.x) - B.r);

    /* ---- the sheet's path: across the floor, over the sill, down the face ---- */
    const YF = -h2 + 0.02, Z0 = -dd + 0.1, ZT = ZB;
    const SC = ZT - Z0, S4 = RHO * Math.PI / 2, SD = SC + S4;      // arc lengths where the floor and the turn end
    const SFACE = SD + 0.02, LMAX = SD + H_OUT;
    const L0 = -0.15 - Z0;              // its front at rest: behind the sill, inside the room
    const sp = { y: 0, z: 0, ny: 0, nz: 0, dep: 0 };
    function spine(s) {
      if (s <= SC) { sp.y = YF; sp.z = Z0 + s; sp.ny = 1; sp.nz = 0; sp.dep = 0; }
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
    // rows across the floor and over the sill sit at fixed places along the path; rows below that are shared out
    // along each column from the sill to its own front, close together at the front where the head is
    const rowS = new Float32Array(R0), rowU = new Float32Array(ROWS + 1);
    for (let i = 0; i < R0; i++) rowS[i] = i < SEG[0] ? (SC - 0.05) * (i / SEG[0]) : SC - 0.05 + (SFACE - SC + 0.05) * ((i - SEG[0]) / SEG[1]);
    for (let i = R0; i <= ROWS; i++) rowU[i] = 1 - Math.pow(1 - (i - R0) / (ROWS - R0), 1.7);
    // the columns: from the middle of the back, round the left edge, across the front, round the right edge
    const colXi = new Float32Array(SC1), colFront = new Uint8Array(SC1), colEdge = new Float32Array(SC1);
    const colK = new Int8Array(SC1), colW = new Float32Array(SC1), colXs = new Float32Array(SC1), colLobe = new Float32Array(SC1);
    const colE = Array.from({ length: NFG }, () => new Float32Array(SC1));
    for (let j = 0; j <= COLS; j++) {
      const q = (j / COLS) * 4;
      const th = (x) => { const a = x * Math.PI / 2; return 0.5 * Math.sin(a) + 0.5 * x; };
      let xi, front;
      if (q <= 1) { xi = -th(q); front = 0; } else if (q <= 3) { xi = th(q - 2); front = 1; } else { xi = th(4 - q); front = 0; }
      colXi[j] = xi; colFront[j] = front; colEdge[j] = Math.pow(Math.max(0, 1 - xi * xi), 0.4);
      colLobe[j] = 0.034 * Math.sin(5.1 * xi + 1) + 0.02 * Math.sin(9.3 * xi + 2.2);
      let best = 0, kb = 0;
      for (let k = 0; k < NFG; k++) { const e = Math.exp(-(((xi - FG[k].xi) / FG[k].sg) ** 10)); colE[k][j] = e; if (e > best) { best = e; kb = k; } }
      colK[j] = kb; colW[j] = clamp01(best * 3);
      colXs[j] = Math.sqrt(Math.max(0, 1 - ((xi - FG[kb].xi) / (1.1 * FG[kb].sg)) ** 2));     // round across the finger
    }
    // its front at rest, behind where the boards pass: further back on the left, where they fold to
    const colL = new Float32Array(SC1), colRest = new Float32Array(SC1);
    for (let j = 0; j <= COLS; j++) colRest[j] = Math.min(L0 + colLobe[j], sweep(CX_IN + A_IN * colXi[j]) - Z0);
    const fLen = new Float32Array(NFG), fTip = new Float32Array(NFG), fHead = new Float32Array(NFG);

    /* ---- the veins' routes: corners rounded, measured by arc; cut short of any door's opening and the panel's edge ---- */
    const routes = RUNS.map((R) => {
      const X = [], Y = [], A = [];
      let acc = 0;
      const push = (x, y) => { if (X.length) acc += Math.hypot(x - X[X.length - 1], y - Y[Y.length - 1]); X.push(x); Y.push(y); A.push(acc); };
      const P = R.pts, rc = 0.07;
      push(P[0][0], P[0][1]);
      for (let i = 1; i < P.length - 1; i++) {
        const [ax, ay] = P[i - 1], [bx, by] = P[i], [cx, cy] = P[i + 1];
        const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by), c = Math.min(rc, 0.45 * l1, 0.45 * l2);
        const p1x = bx - (bx - ax) / l1 * c, p1y = by - (by - ay) / l1 * c, p2x = bx + (cx - bx) / l2 * c, p2y = by + (cy - by) / l2 * c;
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
      for (let a = 0.2; a < acc; a += 0.02) {
        at(a, o);
        const m = R.rH + 0.012;
        let bad = Math.abs(o.x) < w2 + m - 0.02 && Math.abs(o.y) < h2 + 0.02;
        if (face && (o.x < face.x0 + 0.04 + m || o.x > face.x1 - 0.04 - m || o.y < face.y0 + 0.04 + m || o.y > face.y1 - 0.04 - m)) bad = true;
        for (const nb of near) if (Math.abs(o.x - nb.x) < nb.w / 2 + m - 0.02 && Math.abs(o.y - nb.y) < nb.h / 2 + m - 0.02) bad = true;
        if (bad) { len = Math.max(0, a - 0.1); break; }
      }
      if (R.frame && !FAR) len = 0;
      return { at, len, full: acc };
    });

    /* ---- the script ---- */
    const init = {
      pool: 0, tr: 0, lvl: 0, heap: 0, adv: 0, roll: 0, f0: 0, f1: 0, f2: 0, f3: 0, f4: 0, c0: 0, c1: 0, c2: 0, c3: 0,
      a0: 0, a2: 0, a3: 0, a4: 0, n0: 0, n2: 0, n3: 0, h0: 0, h2: 0, h3: 0, d0: 1, d1: 1, d2: 1, d3: 1,
      q5: 0, q6: 0, n5: 0, n6: 0, h5: 0, h6: 0, d5: 1, d6: 1,
      pA: 0, wA: 0, eA: 0, nA: 0, pB: 0, wB: 0, eB: 0, nB: 0,
      bg: 0, drain: 0,
    };
    // a ceiling drop lands on the floor this long after it lets go
    const land = (k) => Math.sqrt(2 * Math.max(0.2, cavity.h - 0.2 - DR[k].l0 - DR[k].l1) / GRAV);
    const letGo = (T, a, n, h, d, back, cue) => [
      { at: T, dur: 0.03, how: 'cut', set: { [n]: 0, [d]: 0.25 }, cue, cueAt: 0.03 },
      { at: T + 0.03, dur: 0.14, how: 'lunge', set: { [a]: back, [h]: 1 } },
      { at: T + 0.2, dur: 1.0, how: 'smooth', set: { [h]: 0 } },
    ];
    const script = makeBeats({
      init,
      beats: [
        // ---- it drips: the pool swells, three stalactites neck and let go, the trickles creep down the wall in surges
        { at: 0.04, dur: 0.45, how: 'lunge', set: { pool: 0.6 }, cue: ['wet', { strength: 0.45, bulk: 0.7 }] },
        { at: 0.7, dur: 0.5, how: 'lunge', set: { pool: 1 } },
        { at: 0.05, dur: T2 - 0.05, how: 'strike', set: { a2: 1 } },
        { at: 0.3, dur: T2 - 0.3, how: 'strike', set: { n2: 1 } },
        ...letGo(T2, 'a2', 'n2', 'h2', 'd2', -0.45, ['snap', { strength: 0.4, bulk: 0.2 }]),
        { at: T2 + 0.25, dur: 2.2, how: 'creep', set: { a2: 0.25, d2: 0.7 } },
        { at: T2 + land(2), cue: ['tick', { strength: 0.45, bulk: 0.2 }] },
        { at: 0.4, dur: T0 - 0.4, how: 'strike', set: { a0: 1 } },
        { at: 0.65, dur: T0 - 0.65, how: 'strike', set: { n0: 1 } },
        ...letGo(T0, 'a0', 'n0', 'h0', 'd0', -0.4, ['snap', { strength: 0.45, bulk: 0.2 }]),
        { at: T0 + land(0), cue: ['tick', { strength: 0.4, bulk: 0.2 }] },
        { at: 0.9, dur: T3 - 0.9, how: 'strike', set: { a3: 1 } },
        { at: 1.2, dur: T3 - 1.2, how: 'strike', set: { n3: 1 } },
        ...letGo(T3, 'a3', 'n3', 'h3', 'd3', -0.4, ['snap', { strength: 0.35, bulk: 0.2, minor: true }]),
        { at: T3 + 0.25, dur: 2.2, how: 'creep', set: { a3: 0.3, d3: 0.75 } },
        { at: T3 + land(3), cue: ['tick', { strength: 0.35, bulk: 0.2 }] },
        { at: 1.0, dur: 3.0, how: 'creep', set: { a4: 0.6 } },
        { at: 0.1, dur: 0.4, how: 'lunge', set: { tr: 0.25 } },
        { at: 0.5, dur: 0.4, how: 'creep', set: { tr: 0.3 } },
        { at: 0.9, dur: 0.5, how: 'lunge', set: { tr: 0.6 } },
        { at: 1.4, dur: 0.6, how: 'creep', set: { tr: 0.66 } },
        { at: 2.0, dur: 0.6, how: 'lunge', set: { tr: 0.9 } },
        { at: 2.6, dur: 1.6, how: 'creep', set: { tr: 1 } },
        // ---- it pours: a rope comes down where the first drop fell and coils where it lands; then a thicker one
        { at: 1.2, dur: 0.1, how: 'smooth', set: { d0: 0 } },
        { at: 1.25, dur: 0.38, how: 'strike', set: { pA: 1 }, cue: ['snap', { strength: 0.3, bulk: 0.3, minor: true }], cueAt: 0.2 },
        { at: 1.63, dur: 0.45, how: 'smooth', set: { wA: 1 }, cue: ['wet', { strength: 0.5, bulk: 0.45 }] },
        { at: 1.72, dur: 0.2, how: 'smooth', set: { d1: 0 } },
        { at: 1.85, dur: 0.34, how: 'strike', set: { pB: 1 }, cue: ['snap', { strength: 0.35, bulk: 0.4 }], cueAt: 0.18 },
        { at: 2.19, dur: 0.5, how: 'smooth', set: { wB: 1 }, cue: ['wet', { strength: 0.62, bulk: 0.6 }] },
        // ---- the pool on the floor rises, creeps to the sill and heaps there, slower and slower
        { at: 1.65, dur: 0.6, how: 'smooth', set: { lvl: 0.35 } },
        { at: 2.25, dur: 0.65, how: 'smooth', set: { lvl: 0.8 } },
        { at: 2.95, dur: 0.5, how: 'smooth', set: { lvl: 1 } },
        { at: 1.7, dur: 0.5, how: 'smooth', set: { adv: 0.3 } },
        { at: 2.2, dur: 0.72, how: 'creep', set: { adv: 0.4 }, cue: ['creak', { strength: 0.5, bulk: 0.85 }], cueAt: 0.25 },
        { at: 2.1, dur: 0.8, how: 'creep', set: { heap: 1 } },
        // ---- it goes over: the one big move, ending at once
        { at: 2.95, dur: 0.45, how: 'jhk', set: { adv: 0.93 }, cue: ['wet', { strength: 0.55, bulk: 0.8 }], cueAt: 0.12 },
        { at: 2.95, dur: 0.5, how: 'smooth', set: { roll: 1 } },
        { at: 3.0, dur: 0.6, how: 'smooth', set: { heap: 0.35 } },
        { at: 3.4, dur: 2.4, how: 'creep', set: { adv: 1 }, cue: ['thud', { strength: 0.9, bulk: 1 }] },
        // ---- down the face in fingers, each in surges with stalls between, a neighbour stalling while it runs
        { at: 3.4, dur: 0.6, how: 'smooth', set: { f2: 1 } },
        { at: 3.5, dur: 0.6, how: 'smooth', set: { f1: 0.22 } },
        { at: 4.1, dur: 0.4, how: 'creep', set: { f1: 0.25 } },
        { at: 4.5, dur: 0.6, how: 'smooth', set: { f1: 0.5 }, cue: ['creak', { strength: 0.3, bulk: 0.5, minor: true }] },
        { at: 5.1, dur: 0.3, how: 'creep', set: { f1: 0.53 } },
        { at: 5.4, dur: 0.6, how: 'smooth', set: { f1: 0.8 } },
        { at: 6.0, dur: 0.4, how: 'creep', set: { f1: 0.83 } },
        { at: 6.4, dur: 0.6, how: 'smooth', set: { f1: 1 } },
        { at: 3.45, dur: 0.45, how: 'smooth', set: { f3: 0.35 } },
        { at: 3.9, dur: 0.4, how: 'creep', set: { f3: 0.38 } },
        { at: 4.3, dur: 0.5, how: 'smooth', set: { f3: 0.72 } },
        { at: 4.8, dur: 0.4, how: 'creep', set: { f3: 0.75 } },
        { at: 5.2, dur: 0.5, how: 'strike', set: { f3: 1 } },
        { at: 3.6, dur: 0.6, how: 'smooth', set: { f0: 0.5 } },
        { at: 4.2, dur: 0.5, how: 'creep', set: { f0: 0.54 } },
        { at: 4.7, dur: 0.6, how: 'smooth', set: { f0: 1 } },
        { at: 3.55, dur: 0.45, how: 'smooth', set: { f4: 0.4 } },
        { at: 4.0, dur: 0.5, how: 'creep', set: { f4: 0.44 } },
        { at: 4.5, dur: 0.5, how: 'strike', set: { f4: 1 } },
        // two fingers carry a drop that necks and lets go; a stalactite in the room lets go again
        { at: 5.05, dur: T6 - 5.05, how: 'strike', set: { q6: 1 } },
        { at: 5.4, dur: T6 - 5.4, how: 'strike', set: { n6: 1 } },
        ...letGo(T6, 'q6', 'n6', 'h6', 'd6', 0.4, ['snap', { strength: 0.5, bulk: 0.2 }]),
        { at: 5.75, dur: T5 - 5.75, how: 'strike', set: { q5: 1 } },
        { at: 6.1, dur: T5 - 6.1, how: 'strike', set: { n5: 1 } },
        ...letGo(T5, 'q5', 'n5', 'h5', 'd5', 0.4, ['snap', { strength: 0.55, bulk: 0.25 }]),
        { at: 4.0, dur: T3B - 4.0, how: 'strike', set: { a3: 1 } },
        { at: 4.5, dur: T3B - 4.5, how: 'strike', set: { n3: 1 } },
        ...letGo(T3B, 'a3', 'n3', 'h3', 'd3', -0.4, ['snap', { strength: 0.3, bulk: 0.2, minor: true }]),
        { at: T3B + 0.25, dur: 1.8, how: 'creep', set: { a3: 0.2, d3: 0.7 } },
        { at: T3B + land(3), cue: ['tick', { strength: 0.3, bulk: 0.2, minor: true }] },
        // ---- along the seams and down the frame: four veins, each a run and a stall and a run
        { at: 3.45, dur: 0.45, how: 'lunge', set: { c0: 0.2 } },
        { at: 3.9, dur: 0.3, how: 'creep', set: { c0: 0.24 } },
        { at: 4.2, dur: 0.5, how: 'lunge', set: { c0: 0.55 }, cue: ['creak', { strength: 0.3, bulk: 0.4, minor: true }] },
        { at: 4.7, dur: 0.3, how: 'creep', set: { c0: 0.59 } },
        { at: 5.0, dur: 0.5, how: 'smooth', set: { c0: 0.88 } },
        { at: 5.5, dur: 0.9, how: 'creep', set: { c0: 1 } },
        { at: 3.7, dur: 0.45, how: 'lunge', set: { c1: 0.2 } },
        { at: 4.15, dur: 0.35, how: 'creep', set: { c1: 0.24 } },
        { at: 4.5, dur: 0.5, how: 'lunge', set: { c1: 0.55 } },
        { at: 5.0, dur: 0.3, how: 'creep', set: { c1: 0.59 } },
        { at: 5.3, dur: 0.6, how: 'smooth', set: { c1: 0.95 } },
        { at: 5.9, dur: 0.4, how: 'creep', set: { c1: 1 } },
        { at: 3.55, dur: 0.5, how: 'lunge', set: { c2: 0.2 } },
        { at: 4.05, dur: 0.45, how: 'creep', set: { c2: 0.23 } },
        { at: 4.5, dur: 0.5, how: 'lunge', set: { c2: 0.48 } },   // with the vein up the seam: one pulse through both
        { at: 5.0, dur: 0.3, how: 'creep', set: { c2: 0.51 } },
        { at: 5.3, dur: 0.6, how: 'smooth', set: { c2: 0.78 }, cue: ['creak', { strength: 0.3, bulk: 0.5, minor: true }] },
        { at: 5.9, dur: 0.4, how: 'creep', set: { c2: 0.81 } },
        { at: 6.3, dur: 0.7, how: 'smooth', set: { c2: 1 } },
        { at: 3.9, dur: 0.5, how: 'lunge', set: { c3: 0.3 } },
        { at: 4.4, dur: 0.3, how: 'creep', set: { c3: 0.33 } },
        { at: 4.7, dur: 0.5, how: 'lunge', set: { c3: 0.65 } },
        { at: 5.2, dur: 0.3, how: 'creep', set: { c3: 0.68 } },
        { at: 5.5, dur: 0.6, how: 'smooth', set: { c3: 1 } },
        // ---- the wrong thing, small and late: one bulge goes up the longest finger against the flow, and in
        ...(BULGE ? [{ at: 6.25, dur: 1.55, how: 'smooth', set: { bg: 1 } }] : []),
        // ---- it drains: the ropes neck at the top and fall in, the heads empty, the face keeps a film
        { at: 6.2, dur: 0.5, how: 'strike', set: { nA: 1 } },
        { at: 6.7, dur: 0.42, how: 'strike', set: { eA: 1 }, cue: ['snap', { strength: 0.4, bulk: 0.3 }], cueAt: 0.25 },
        { at: 7.12, dur: 0.7, how: 'smooth', set: { wA: 0 }, cue: ['wet', { strength: 0.35, bulk: 0.4, minor: true }] },
        { at: 6.75, dur: 0.1, how: 'lunge', set: { h0: 1 } },
        { at: 6.9, dur: 1.0, how: 'smooth', set: { h0: 0 } },
        { at: 6.75, dur: 0.9, how: 'smooth', set: { d0: 0.8, a0: -0.15 } },
        { at: 6.8, dur: 0.5, how: 'strike', set: { nB: 1 } },
        { at: 7.3, dur: 0.4, how: 'strike', set: { eB: 1 }, cue: ['snap', { strength: 0.5, bulk: 0.4 }], cueAt: 0.24 },
        { at: 7.7, dur: 0.65, how: 'smooth', set: { wB: 0 }, cue: ['wet', { strength: 0.4, bulk: 0.5, minor: true }] },
        { at: 7.35, dur: 0.9, how: 'smooth', set: { d1: 0.8 } },
        { at: 7.0, dur: 1.3, how: 'smooth', set: { drain: 1 }, cue: ['creak', { strength: 0.35, bulk: 0.8 }], cueAt: 0.3 },
        { at: 7.2, dur: 1.1, how: 'smooth', set: { lvl: 0.45 } },
      ],
    });
    // D122.19 alt: a dead stop at the sill, before it goes over
    const clock = D122 ? (t) => t : M.freeze([[2.86, 0.3, 0]]);

    /* ---- sound: at most 8 cues in any second, 6 for the minor ones ---- */
    const heard = [];
    let now = 0, prevT = -1;
    const NOSE = V();
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 6 : 8)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: name === 'tick' || name === 'snap' ? POOL : NOSE });
    }

    /* ---- state ---- */
    const follow = kit.follow({ hold: 0.4, cut: 0.6, rate: 0.9 });
    let woke = null, lastWoke = null, lastKey = '', probe = {};
    const mk = (n, rows) => Array.from({ length: n }, () => Array.from({ length: rows }, () => V()));
    const dP = mk(ND, NR), dR = Array.from({ length: ND }, () => new Float32Array(NR));
    const rP = mk(NRUN + NTRK, NRC), rR = Array.from({ length: NRUN + NTRK }, () => new Float32Array(NRC));
    const pP = mk(ROPE.length, NRP), pR = Array.from({ length: ROPE.length }, () => new Float32Array(NRP));
    const P0 = Array.from({ length: ND }, () => V());
    const rArc = Array.from({ length: NRUN + NTRK }, () => new Float32Array(NRC));
    const RK = new Float32Array(ND), ropeGone = new Float32Array(ND).fill(-1), runL = new Float32Array(NRUN + NTRK), ropeOn = new Float32Array(ROPE.length);
    const TIP = FG.map(() => V()), HEAD = Array.from({ length: NRUN + NTRK }, () => V()), LANDP = ROPE.map(() => V());
    const FALL = Array.from({ length: NFALL }, () => V()), fallR = new Float32Array(NFALL);
    const fallOf = [[2, T2], [0, T0], [3, T3], [3, T3B], [6, T6], [5, T5]];
    const v1 = V(), v2 = V(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = V(), o2 = { x: 0, y: 0 };
    const mound = new Float32Array(ROPE.length);
    let life = 0, bt = 0, dry = 1, lvl = 0, heap = 0, roll = 0, drain = 0, sB = -9, bAmp = 0, Lmid = L0, poolK = 0, poolH = 0.03;

    const sheetX = (xi, s, dep) => {
      const wf = sm(clamp01(dep / 0.14));
      // its sides are not ruled: the edge runs in and out as it comes down
      const wob = 1 + 0.06 * wf * Math.sin(6.1 * s + 2.2 * xi + 0.8) + 0.035 * wf * Math.sin(11.3 * s - 1.7 * xi);
      return lerp(CX_IN, CX_OUT, wf) + lerp(A_IN, A_OUT, wf) * wob * xi;
    };
    // how deep the pool on the floor lies at a place: its level, and a mound under each rope where the coil slumps in
    const floorT = (x, z) => {
      let T = 0.05 + 0.065 * lvl;
      for (let k = 0; k < ROPE.length; k++) if (mound[k] > 0) { const R = ROOT[ROPE[k].d]; T += mound[k] * Math.exp(-(((x - R.x) ** 2 + (z - R.z) ** 2) / 0.02)); }
      return T;
    };

    /* One drip: a thread from p0 down to a teardrop whose round middle is at height cy. The thread's rows are even;
     * the drop's top is drawn out over about 2.4 radii and its underside is a hemisphere, the last row its pole.
     * neck 0..1 closes the thread just above the drop; hook bends the lower thread aside (a thread that has just let
     * go); lx, lz lean the drop away from under its root. A drip of no length lies in its root with no radius. */
    function drip(k, p0, cy, R, thr, neck, hook, beads, lx, lz) {
      const P = dP[k], Rr = dR[k];
      const Ltot = p0.y - (cy - R);
      if (!(Ltot > 0.012) || !(R > 0.001)) {
        for (let i = 0; i < NR; i++) { P[i].copy(p0); Rr[i] = 0; }
        drips.set(k, P, Rr); RK[k] = 0;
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
          r = thr + 0.03 * Math.exp(-a / 0.05);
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
        const f = clamp01(a / Math.max(1e-4, Ltot - R)), f2 = f * f;
        P[i].set(p0.x + hx + lx * f2, p0.y - a + hy, p0.z + lz * f2);
        Rr[i] = r;
      }
      drips.set(k, P, Rr); RK[k] = R;
    }

    /* One rope from the ceiling. p brings its head down to where it lands; w is the coil it lays there, a helix
     * that turns; e lets its upper end go, and it falls in after itself; neck closes it under the ceiling first.
     * Rows are close together at the head, which is a drop until it lands. */
    function rope(k, p, w, e, neck) {
      const S = ROPE[k], P = pP[k], Rr = pR[k], rt = ROOT[S.d];
      const yTop = rt.y + 0.04, yLand = YF + floorT(rt.x, rt.z) - 0.01;
      const hC = S.turns * 2 * S.r1 * 0.82 * w, fall = yTop - yLand;
      const y0 = yTop - e * (fall - hC), y1 = Math.min(y0, yTop - p * (fall - hC));
      const Lf = y0 - y1;
      ropeGone[S.d] = e > 0 ? yTop - y0 : -1;
      LANDP[k].set(rt.x, yLand + hC, rt.z);
      ropeOn[k] = Lf > 0.03 ? 1 : 0;
      const ph0 = S.spin * TAU * bt, cR = S.cR * w, rb = 1.9 * S.r1 * (1 - sm(clamp01(w * 2.5)));
      const gap = 9.02 * S.r1, grown = sm(clamp01(Lf / 0.2));
      for (let i = 0; i < NF; i++) {
        const u = i / (NF - 1), a = Lf * (1 - (1 - u) * (1 - u)), y = y0 - a, db = Lf - a;
        let r = S.r1 + (S.r0 - S.r1) * Math.exp(-(yTop - y) / 0.32);
        if (e <= 0) r += 0.045 * Math.exp(-a / 0.05);                           // it flares into the pool it hangs from
        else r *= sm(clamp01(a / 0.07));                                        // its end, once it has let go
        if (neck > 0 && e <= 0) r *= 1 - 0.9 * neck * Math.exp(-(((a - 0.11) / 0.07) ** 2));
        const ph = ((a - bt * 0.85 - k * 0.3) / gap) % 1, d = (ph < 0 ? ph + 1 : ph) - 0.5;
        r *= 1 + 0.22 * Math.exp(-((d * 2.6) ** 2) * 4) * sm(clamp01(a / 0.3));  // beads running down it
        if (rb > 0.002) {     // the drop at its head
          const bulb = db < rb ? rb * Math.sqrt(Math.max(0, 1 - ((db - rb) / rb) ** 2)) : rb * Math.pow(0.5 + 0.5 * Math.cos(Math.PI * clamp01((db - rb) / (2.6 * rb))), 0.85);
          r = Math.max(r * sm(clamp01(db / (0.5 * rb) + (w > 0 ? 1 : 0))), bulb);
          if (i === NF - 1 && w <= 0) r = 0;
        }
        const join = sm(clamp01(1 - db / 0.2)) * (w > 0 ? 1 : 0);              // its foot swings out to where the coil is being laid
        const sway = 0.012 * life * Math.sin(Math.PI * u) * Math.sin(TAU * (bt / 2.3 + k * 0.4));
        P[i].set(rt.x + sway + cR * Math.cos(ph0) * join, y, rt.z + 0.6 * sway + cR * Math.sin(ph0) * join);
        Rr[i] = r * grown;
      }
      for (let m = 0; m < NC; m++) {
        const i = NF + m, v = (m + 1) / NC;
        if (!(w > 0.001) || !(Lf > 0.03 || w < 1)) { P[i].copy(P[NF - 1]); Rr[i] = 0; continue; }
        const ang = ph0 - TAU * S.turns * v, rad = cR * (1 + 0.28 * v);
        P[i].set(rt.x + rad * Math.cos(ang), yLand + hC * (1 - v), rt.z + rad * Math.sin(ang));
        Rr[i] = m === NC - 1 ? 0 : S.r1 * Math.min(1, w * 3) * (1 - 0.25 * v);
      }
      ropes.set(k, P, Rr);
    }

    // a point of vein k at arc a, with the small waver it has once it is clear of the sheet
    function runAt(k, a, out) {
      routes[k].at(a, o2);
      const w = RUNS[k].wv * sm(clamp01((a - 0.3) / 0.3));
      out.x = o2.x + w * (0.7 * Math.sin(7.3 * a + 1.9 * k) + 0.3 * Math.sin(17.1 * a + k)); out.y = o2.y + w * (0.7 * Math.sin(9.1 * a + 2.7 * k + 1) + 0.3 * Math.sin(15.3 * a + 2 * k));
      return out;
    }
    /* One vein out to arc L: a trail with beads moving down it, a swell, and a rounded front. k below NRUN lies on
     * the face along its route; the rest are the trickles on the back wall, straight down from the pool's edge. */
    function run(k, L) {
      const P = rP[k], Rr = rR[k], wall = k >= NRUN, S = wall ? null : RUNS[k], T = wall ? TRK[k - NRUN] : null;
      const full = wall ? T.l0 + T.l1 : routes[k].len;
      const zw = -dd + 0.006, yw = h2 - 0.03;
      runL[k] = L;
      if (!(L > 0.02)) {
        if (wall) v2.set(T.x, yw, 0); else runAt(k, 0, v2);
        for (let i = 0; i < NRC; i++) { P[i].set(v2.x, v2.y, wall ? zw + 0.01 : ZC0 + 0.03); Rr[i] = 0; }
        runs.set(k, P, Rr); HEAD[k].copy(P[0]);
        return;
      }
      const rT0 = wall ? 0.021 : S.rT, rH0 = wall ? 0.04 : S.rH;
      const rT = rT0 * (1 - 0.22 * clamp01(L / Math.max(0.5, full)));     // volume kept: thinner the further it has gone
      const rH = Math.min(lerp(0.6 * rH0, rH0, sm(clamp01((L - 0.3) / 0.3))), 0.45 * L) * (wall ? 1 : 1 - 0.45 * drain);
      const hu = Math.min(1.8 * rH, L - rH), Lt = Math.max(0, L - rH - hu);
      const gap = 9.02 * rT, bw = 2.4 * rT, thin = wall ? 1 : 1 - 0.4 * drain;
      for (let i = 0; i < NRC; i++) {
        let a, r;
        if (i < CT) {
          a = Lt * (i / (CT - 1));
          const ph = ((a - bt * 0.1 - k * 0.41) / gap) % 1, d = (ph < 0 ? ph + 1 : ph) - 0.5;
          r = rT * thin * (1 + 0.55 * Math.exp(-((d * gap / bw) ** 2) * 4) * sm(clamp01((a - 0.3) / 0.2))) * (1 + 0.14 * Math.sin(13.7 * a + 2.3 * k));
          if (!wall) r *= sm(clamp01(a / 0.1) * 0.75 + 0.25);        // it comes out of the sheet's side
          else r += 0.03 * Math.exp(-a / 0.06);                      // and a trickle out of the pool's edge
        } else if (i < CT + CUP) {
          const h = (i - CT + 1) / (CUP + 1);
          a = Lt + hu * h;
          r = rT * thin + (rH - rT * thin) * Math.pow(0.5 - 0.5 * Math.cos(Math.PI * h), 0.85);
        } else {
          const th = (Math.PI / 2) * ((i - CT - CUP) / (CSPH - 1));
          a = Lt + hu + rH * Math.sin(th);
          r = i === NRC - 1 ? 0 : rH * Math.cos(th);
        }
        if (wall) P[i].set(T.x + 0.012 * Math.sin(5.3 * a + 2.1 * k), yw - a, zw + r);
        else { r *= dry; runAt(k, a, v2); P[i].set(v2.x, v2.y, ZC0 + r); }
        Rr[i] = r; rArc[k][i] = a;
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
        if (fresh) { ropes.begin(); runs.begin(); drips.begin(); }
        life = Math.max(live, 0.6 * wl);
        bt = Wk && staticPose ? (s.t || 0) : ct;   // the alt's stop holds the breathing as well
        const cal = kit.calendar(), fold = kit.fold;
        lvl = g('lvl'); heap = g('heap'); roll = g('roll'); drain = g('drain');

        /* ---- the pool on the ceiling, and the beads round it ---- */
        poolK = g('pool');
        const breathe = life * Math.sin(TAU * (bt / 2.9 + 0.1));
        const grow = 0.84 + 0.16 * poolK + 0.02 * wl;
        poolH = 0.034 + 0.03 * poolK + 0.005 * breathe + 0.008 * wl;
        pool.write((i, j, u, v, o) => {
          const a = u * TAU - Math.PI / 2, rho = 1 - Math.pow(1 - v, 1.6), R = lobeR(a) * grow * rho;
          const x = Math.max(-0.32, Math.min(w2 - 0.03, POOL.x + PRX * R * Math.cos(a)));
          const z = Math.max(PZ1, Math.min(sweep(x) - 0.01, POOL.z + PRZ * R * Math.sin(a)));
          let sag = poolH * Math.cbrt(Math.max(0, 1 - rho * rho));                 // steep at its rim (Huppert's profile)
          const inside = 1 - rho ** 6;
          for (let k = 0; k < 5; k++) { const rt = ROOT[k]; sag += 0.04 * inside * Math.exp(-(((x - rt.x) ** 2 + (z - rt.z) ** 2) / 0.009)); }
          sag *= 1 + 0.1 * Math.sin(7 * x + 5 * z + 0.6 * bt * life);
          o.set(x, POOL.y - sag, z);
        });
        pool.done();
        for (let i = 0; i < NBEAD; i++) {
          const B = BEAD[i], r = B.r * (0.75 + 0.45 * poolK * M.hash(i, 5) + 0.05 * wl);
          beads.setMatrixAt(i, m4.compose(v1.set(B.x, h2 - 0.003, B.z), q1.identity(), sc.set(r, r * 0.8, r)));
        }
        beads.instanceMatrix.needsUpdate = true;

        /* ---- the ropes (before the sheet: the pool on the floor mounds where they coil) ---- */
        const wA = g('wA'), wB = g('wB');
        mound[0] = 0.085 * wA; mound[1] = 0.1 * wB;
        rope(0, g('pA'), wA, g('eA'), g('nA'));
        rope(1, g('pB'), wB, g('eB'), g('nB'));
        ropes.done();
        // where a rope is landing, the room is touched (this room has nothing that answers; the call is the contract's)
        if (presenting && kit.interior) for (let k = 0; k < 2; k++) if (ropeOn[k] && (k ? wB : wA) > 0.02) kit.interior.touch(LANDP[k], 0.4, 0.05);

        /* ---- the sheet ---- */
        const adv = g('adv');
        Lmid = L0 + adv * (LMAX - L0) + 0.03 * wl;
        const out = sm(clamp01((Lmid - SD) / 0.2));     // how far it is out over the sill: the fingers lengthen only then
        const away = sm(clamp01(adv / 0.2));            // and how far it has left the shape it rests in
        for (let k = 0; k < NFG; k++) {
          const F = FG[k];
          fLen[k] = F.l1 * REACH * g(`f${k}`) * out * (1 + 0.012 * life * Math.sin(TAU * (bt / (2.1 + 0.3 * k) + k * 0.23)));
          fTip[k] = Lmid + fLen[k];
          fHead[k] = F.hd * sm(clamp01(fLen[k] / 0.22)) * (1 - 0.82 * drain);
        }
        // the bulge: from under the longest finger's head, up it, over the sill and back across the floor
        const bg = g('bg');
        bAmp = BULGE ? 0.075 * Math.sin(Math.PI * clamp01(bg)) ** 0.5 * (bg > 0 && bg < 1 ? 1 : 0) : 0;
        sB = lerp(fTip[BIG] - 0.2, SC - 0.42, bg);
        for (let j = 0; j <= COLS; j++) {
          let f = 0;
          for (let k = 0; k < NFG; k++) f += fLen[k] * colE[k][j];
          colL[j] = lerp(colRest[j] + 0.02 * wl, Lmid + colLobe[j] * (1 - 0.5 * out) + f, away);
        }
        const hb = 0.03 * life * Math.sin(TAU * (bt / 2.7));
        sheet.write((i, j, u, v, o) => {
          const Lj = colL[j], xi = colXi[j];
          let sA;
          if (i < R0) sA = Math.min(rowS[i], Lj);
          else { const b = Math.min(Lj, SFACE); sA = b + (Lj - b) * rowU[i]; }
          const d = Lj - sA;
          spine(sA);
          const k = colK[j], dep = sp.dep, onFace = sm(clamp01((dep - 0.05) / 0.2));
          let x = sheetX(xi, sA, dep), T;
          if (dep <= 0) {
            // on the floor: its level, the mounds under the ropes, and the heap behind its front
            T = floorT(x, sp.z) + (0.035 + 0.075 * heap) * Math.exp(-(((d - 0.12) / 0.15) ** 2));
          } else {
            const film = 0.03 * (1 - 0.62 * drain);
            T = lerp(0.05 + 0.065 * lvl, film, sm(clamp01(dep / 0.3)));
            T += 0.055 * roll * (1 - 0.5 * drain) * Math.exp(-(((sA - SC - S4 * 0.6) / 0.13) ** 2));     // the roll over the sill
            T += 0.03 * (1 - 0.6 * drain) * (1 - colW[j]) * Math.exp(-(((d - 0.07) / 0.07) ** 2));        // the sheet's thick rim between fingers
            if (colW[j] > 0 && fLen[k] > 0.01) {
              // a finger: a head with a round front, wider and thicker than the trail it leaves (volume kept)
              const dk = fTip[k] - sA, F = FG[k], rh = F.sg * A_OUT;
              const below = sm(clamp01((sA - Lmid + 0.04) / 0.14));
              const head = Math.exp(-(((dk - 0.95 * rh) / (1.15 * rh)) ** 2));
              T += (0.012 + 0.2 * F.hd * (1 - 0.6 * drain)) * colXs[j] * colW[j] * below;      // the trail, a run down its middle
              T += fHead[k] * head * colXs[j] * colE[k][j];
              const cap = dk < rh ? Math.sqrt(clamp01(1 - (1 - dk / rh) ** 2)) : 1;
              const trail = 1 - 0.52 * sm(clamp01((dk - 1.5 * rh) / (2.4 * rh)));
              const wd = lerp(1, cap * trail, colW[j] * below);
              if (wd < 1) { const xa = sheetX(F.xi, sA, dep); x = xa + (x - xa) * wd; }
            }
          }
          if (bAmp > 0) T += bAmp * colE[BIG][j] * Math.exp(-(((sA - sB) / 0.085) ** 2));
          T *= 1 + 0.12 * Math.sin(5.2 * xi + 2.4 * sA + 1.3) * (1 - 0.6 * onFace) + hb * Math.sin(3.1 * sA + 2 * xi);
          T *= Math.sqrt(clamp01(d / 0.05)) * Math.sqrt(clamp01(sA / 0.1)) * colEdge[j];
          wetA[i * SC1 + j] = clamp01((T - 0.011) / 0.022);
          const off = colFront[j] ? T : -0.012 * colEdge[j];
          o.set(x, sp.y + sp.ny * off, sp.z + sp.nz * off);
        });
        sheet.done();
        wetAttr.needsUpdate = true;
        spine(Lmid); NOSE.set(sheetX(0, Lmid, sp.dep), sp.y, sp.z);
        for (let k = 0; k < NFG; k++) { spine(fTip[k]); TIP[k].set(sheetX(FG[k].xi, fTip[k], sp.dep), sp.y, sp.z); }
        // crossing the floor it laps against the foot of the folded boards, and they give
        if (presenting && fold && NOSE.z > fold.z0 - 0.05 && NOSE.z < 0.05 && adv > 0.02) kit.touch(v1.set(fold.x1, -h2 + 0.08, Math.min(NOSE.z, fold.z1)), 0.3);

        /* ---- the veins on the face and the trickles on the wall ---- */
        // (settling, they do not run back up: they thin where they lie, and the dissolve takes them)
        const outV = sm(clamp01((L0 + script.get('adv', ct) * (LMAX - L0) - SD) / 0.2));
        dry = staticPose ? 0 : Math.sqrt(live);
        for (let k = 0; k < NRUN; k++) run(k, staticPose ? 0 : routes[k].len * script.get(`c${k}`, ct) * outV);
        const tr = g('tr');
        for (let k = 0; k < NTRK; k++) run(NRUN + k, TRK[k].l0 + TRK[k].l1 * sm(clamp01(tr * 1.25 - 0.08 * k)) + 0.02 * wl);
        runs.done();

        /* ---- the drips ---- */
        const lean = Wk ? wl : 0, lyaw = Wk ? Wk.yaw : 0, lpit = Wk ? Wk.pitch : 0;
        for (let k = 0; k < ND; k++) {
          const D = DR[k];
          if (k < 5) {
            // from the ceiling pool: longer and thinner as it necks, shorter than at rest once it has let go
            const a = k === 1 ? 0 : g(`a${k}`), L = Math.max(0.07, D.l0 + D.l1 * a + (0.07 + 0.05 * M.hash(k, 9)) * wl);
            let R = D.rd * (k === 4 ? 1 : g(`d${k}`)) * (1 + 0.03 * life * Math.sin(TAU * (bt / 2.2 + k * 0.31)));
            // under a rope that has let go, it is what the rope's end leaves behind: no bigger than the gap
            if (ropeGone[k] >= 0) R *= sm(clamp01((ropeGone[k] - L - 0.05) / 0.2));
            // and what is nearly gone is short as well as thin: it draws up, it does not vanish at full length
            const Ls = L * sm(clamp01(R / (0.2 * D.rd)));
            P0[k].copy(ROOT[k]);
            drip(k, P0[k], P0[k].y - Ls + R, R, Math.max(0.01, D.thr * Math.sqrt(D.l0 / Math.max(D.l0, L))),
              k === 1 || k === 4 ? 0 : g(`n${k}`), k === 1 || k === 4 ? 0 : (k % 2 ? -1 : 1) * g(`h${k}`), 0.8,
              lean * Ls * 0.5 * Math.sin(lyaw), lean * Ls * (0.16 + 0.3 * Math.max(0, lpit)));
          } else if (k < 7) {
            // from a finger's head, once it is out on the face
            const q = g(`q${k}`) * out, tip = TIP[D.f];
            const L = D.l0 + D.l1 * q, R = D.rd * g(`d${k}`) * clamp01(q * 3);
            P0[k].set(tip.x, tip.y + 0.06, Math.max(tip.z + 0.03, ZB + R + 0.014));
            drip(k, P0[k], P0[k].y - L + R, R, q > 0.001 ? Math.max(0.008, D.thr * (1 - 0.4 * q)) : 0,
              g(`n${k}`), (k === 5 ? 1 : -1) * g(`h${k}`), 0.7 * clamp01(q * 2), 0, 0);
          } else {
            // from the level stretch of the vein over door 1, once its front has gone by
            const grown = sm(clamp01((runL[D.run] - D.a - 0.12) / 0.55));
            const L = D.l1 * grown * (1 + 0.03 * life * Math.sin(TAU * (bt / (1.9 + 0.2 * k) + k * 0.4))), R = D.rd * clamp01(grown * 2.5) * dry;
            runAt(D.run, D.a, v2);
            P0[k].set(v2.x, v2.y - 0.012, ZC0 + Math.max(RUNS[D.run].rT, R + 0.004));
            drip(k, P0[k], P0[k].y - L + R, R, grown > 0.001 ? D.thr * dry : 0, 0, 0, 0.7 * grown, 0, 0);
          }
        }
        drips.done();

        /* ---- what has let go: a drop under gravity, drawn out along its fall ---- */
        for (let i = 0; i < NFALL; i++) {
          const [k, tc] = fallOf[i], D = DR[k], age = ct - tc, inRoom = k < 5;
          let r = 0;
          if (age >= 0 && live > 0) {
            const y0 = P0[k].y - (D.l0 + D.l1) + D.rd;
            const y = y0 - 0.5 * GRAV * age * age;
            FALL[i].set(P0[k].x, y, P0[k].z);
            const bottom = inRoom ? YF + floorT(P0[k].x, P0[k].z) + 0.4 * D.rd : (cal ? cal.y0 : -5.2) - 0.6;
            r = y > bottom ? D.rd * live : 0;
            const vel = GRAV * age;
            sc.set(r * (1 - 0.12 * clamp01(vel / 4)), r * (1 + 0.5 * clamp01(vel / 4)), r * (1 - 0.12 * clamp01(vel / 4)));
          }
          if (r <= 0) { FALL[i].copy(POOL).y -= 0.03; sc.set(0, 0, 0); }
          fallR[i] = r;
          falls.setMatrixAt(i, m4.compose(FALL[i], q1.identity(), sc));
        }
        falls.instanceMatrix.needsUpdate = true;

        /* ---- sound ---- */
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        probe = { ct, adv, Lmid, out, nose: [NOSE.x, NOSE.y, NOSE.z], tips: TIP.map((p) => +p.y.toFixed(3)), runs: Array.from(runL), routes: routes.map((r) => [+r.len.toFixed(3), +r.full.toFixed(3)]), dd, h2 };
      },
      look(s) {
        v1.copy(s.pointer).sub(POOL);
        const yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(v1.x, Math.max(0.3, v1.z + 1))));
        const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(v1.y + 1, Math.max(0.3, v1.z + 1))));
        const a = follow.update(yaw, pitch, s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };

    /* ---- parts, for the motion lab and the checks ---- */
    const dAt = (k, i) => { const a = drips.at(k, i); return [a.p.x, a.p.y, a.p.z, Math.max(a.r, 0.004)]; };
    const rAt = (k, i) => { const a = runs.at(k, i); return [a.p.x, a.p.y, a.p.z, Math.max(a.r, 0.004)]; };
    const pAt = (k, i) => { const a = ropes.at(k, i); return [a.p.x, a.p.y, a.p.z, Math.max(a.r, 0.004)]; };
    const dLimb = (k) => () => [0, 6, 12, 18, NTH + NUP].map((i) => dAt(k, i));
    const names = ['vein left', 'vein up the seam', 'vein down the frame', 'vein beside it', 'trickle 0', 'trickle 1', 'trickle 2', 'trickle 3'];
    root.userData.parts = [
      { name: 'sheet', group: 'sheet', objects: [sheet.mesh], probe: () => [[NOSE.x, NOSE.y, NOSE.z, 0.06], ...TIP.map((p) => [p.x, p.y, p.z, 0.05])] },
      { name: 'ceiling pool', group: 'room', objects: [pool.mesh, beads], probe: () => [[POOL.x, POOL.y - poolH, POOL.z, 0.2]] },
      ...names.map((name, k) => ({ name, group: k < NRUN ? 'veins' : 'room', objects: [runs.mesh], probe: () => [0, 14, 28, 42, 56, CT + CUP].map((i) => rAt(k, i)) })),
      ...[0, 1].map((k) => ({ name: `rope ${k}`, group: 'ropes', objects: [ropes.mesh], probe: () => [0, 10, 20, NF - 1, NF + 12].map((i) => pAt(k, i)) })),
      ...[0, 1, 2, 3, 4].map((k) => ({ name: `stalactite ${k}`, group: 'room', objects: [drips.mesh], probe: dLimb(k) })),
      ...[5, 6].map((k) => ({ name: `finger drip ${k - 5}`, group: 'fingers', objects: [drips.mesh], probe: dLimb(k) })),
      ...[7, 8, 9].map((k) => ({ name: `seam drip ${k - 7}`, group: 'seams', objects: [drips.mesh], probe: dLimb(k) })),
    ];
    // the fingers' and the seams' drips are carried by what they hang from
    root.userData.wake = { groups: ['fingers', 'seams'], at: [[3.3, HOME]] };
    root.userData.probe = () => probe;

    // Veins, trickles, drips and the ropes' falls as capsules, for tools/chains.mjs. A drip is given from clear of
    // what it hangs from, and the vein that forks off another from clear of the one it leaves. A rope's coil is left out: its turns lie on each other, which is what a coil is.
    root.userData.chains = () => {
      const res = [];
      for (let k = 0; k < NRUN + NTRK; k++) {
        const pts = [];
        if (runL[k] > 0.02) for (let i = 0; i < NRC; i += 2) { const a = runs.at(k, i); if (k >= NRUN ? i >= 8 : !(RUNS[k].fork && rArc[k][i] < RUNS[k].fork)) pts.push([a.p.x, a.p.y, a.p.z, a.r]); }
        res.push({ name: names[k], pts });
      }
      for (let k = 0; k < ND; k++) {
        const pts = [], clear = k < 5 ? 0.1 : k < 7 ? 0.09 : 0.07;
        if (RK[k] > 0) for (let i = 0; i < NR; i++) { const a = drips.at(k, i); if (P0[k].y - a.p.y >= clear) pts.push([a.p.x, a.p.y, a.p.z, a.r]); }
        res.push({ name: `drip ${k}`, pts });
      }
      for (let k = 0; k < ROPE.length; k++) {
        const pts = [];
        if (ropeOn[k]) for (let i = 2; i < NF - 4; i += 2) { const a = ropes.at(k, i); if (ROOT[ROPE[k].d].y - a.p.y >= 0.12) pts.push([a.p.x, a.p.y, a.p.z, a.r]); }
        res.push({ name: `rope ${k}`, pts });
      }
      return res;
    };

    // Own parts that chains() does not cover: what falls against every drip but its own and against the ropes, and
    // the drips against the sheet away from what they hang from
    root.userData.selfCheck = () => {
      let pen = -1, info = '';
      const f3 = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      const hit = (a, ra, b, rb, what) => { const d = ra + rb - a.distanceTo(b); if (d > pen) { pen = d; info = `${what} (${f3(a)}) (${f3(b)})`; } };
      const L = Array.from({ length: ND }, (_, k) => Array.from({ length: NR }, (_, i) => { const a = drips.at(k, i); return [a.p.clone(), a.r]; }));
      for (let i = 0; i < NFALL; i++) {
        if (!(fallR[i] > 0)) continue;
        for (let k = 0; k < ND; k++) { if (k === fallOf[i][0]) continue; for (const [p, r] of L[k]) if (r) hit(FALL[i], fallR[i], p, r, `fall ${i} x drip ${k}`); }
        for (let k = 0; k < NRUN + NTRK; k++) if (runL[k] > 0.02) for (let j = 0; j < NRC; j += 2) { const a = runs.at(k, j); hit(FALL[i], fallR[i], a.p, a.r, `fall ${i} x vein ${k}`); }
        for (let k = 0; k < ROPE.length; k++) if (ropeOn[k] && ROPE[k].d !== fallOf[i][0]) for (let j = 0; j < NF; j += 2) { const a = ropes.at(k, j); hit(FALL[i], fallR[i], a.p, a.r, `fall ${i} x rope ${k}`); }
      }
      const pv = V();
      for (let i = R0; i <= ROWS; i += 2) for (let j = COLS / 4; j <= COLS * 0.75; j += 2) {
        sheet.at(i, j, pv);
        for (let k = 5; k < ND; k++) {
          if (k < 7 && Math.abs(colXi[j] - FG[DR[k].f].xi) <= 0.3) continue;
          for (let r = 8; r < NR; r += 3) if (L[k][r][1]) hit(L[k][r][0], L[k][r][1], pv, 0, `drip ${k} x sheet`);
        }
        for (let n = 4; n < NFALL; n++) if (fallR[n] > 0 && Math.abs(colXi[j] - FG[DR[fallOf[n][0]].f].xi) > 0.3) hit(FALL[n], fallR[n], pv, 0, `fall ${n} x sheet`);
      }
      return { pen, info };
    };

    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
