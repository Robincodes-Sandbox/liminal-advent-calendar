/* Day 22, the fold beast, round 14 (decision D226; plan in docs/entities/day22.md).
 *
 * A long paper animal, water-stained, that has been lying folded on the floor of the room with its head
 * tucked along its flank and one leg tied to the iron ring. It turns its head off the stack, pays its neck
 * out over the sill, drags its hull after it, throws one wing open (the other is crushed and stuck), climbs,
 * and is caught by the cord. It hangs there on its beats, finds you through the slats of its head, and then
 * the ruff of shut pleats at its collar goes on unfolding, a pleat at a time, and lowers the head at you
 * well past where the cord stopped the rest of it (D227).
 *
 * All the paper is one mesh of flat triangles written on the CPU each frame: a keeled hull, a chevron
 * pleated neck and tail (stations along a spine, the zigzag taken from how far apart the stations really
 * are, so no panel ever changes length), two fans whose rays rise and fall by the exact angle a folded
 * sector needs, a head of two jaws with louvre slats over an eye.js eye each side, and two legs. The neck
 * and tail spines are XPBD particles pinned softly to a scripted pose, so the head and the tail keep their
 * own time. The cord is round 13's (a jointed rod: ring, coil, the door's lip, the ankle).
 *
 * Pure function of time: the scripted pose is `kin(t)`, the static form is the script at 0 with settle 1,
 * and the particles restart from the pose whenever time jumps. */
import { uv as uvNode, mix, vec3, smoothstep, float, fract, attribute, faceDirection, mx_noise_float, color } from 'three/tsl';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeStage } from '../entities/stage.js';
import { makeXPBD } from '../entities/xpbd.js';
import { makeEyes } from './eye.js';
import { chosen } from '../entities/decisions.js';

const PRESENT = 6.4, SETTLE = 1.6, T_TAUT = 2.6;
const GROW = 2.6;                                  // how much larger it is out in front than in the room (D221)
const NS = 33, NN = 12, PER = 3, RUFF = 15;        // neck: pleat intervals, particles, intervals per particle span, the ruff's intervals
const PW = 0.05, SHUT = 0.11, OPEN = 0.78;         // a pleat panel's length, and its pitch as a fraction of it shut and open
const TS = 18, TN = 7, TW = 0.045;                 // tail
const THIGH = 0.15, SHANK = 0.17, TOE = 0.085, LEG = THIGH + SHANK;
const ALPHA = 14.5 * Math.PI / 180, BMIN = 1.1 * Math.PI / 180;   // a fan sector's paper angle, and the least it ever shows
const CORD_N = 64, CORD_R = 0.013, COIL_R = 0.07, RC = 1.25;

export default {
  name: 'The fold beast',
  presentFor: PRESENT,
  replayFrom: 0,
  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, blend } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const ss = (a, b, x) => sm(clamp01((x - a) / (b - a)));
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const Q = () => new THREE.Quaternion();
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const D122 = chosen('D122.22'), D221 = chosen('D221'), D222 = chosen('D222'), D223 = chosen('D223'), D224 = chosen('D224'),
      D225 = chosen('D225'), D227 = chosen('D227'), D228 = chosen('D228');
    const stage = makeStage(kit), MAT = makeMaterials(kit);
    const frozen = D122 ? null : M.freeze([[T_TAUT, 0.3, 0]]);
    const PFc = frozen ? frozen(PRESENT) : PRESENT;
    const SIZE = GROW * (D221 ? 1 : 0.6);

    // ------------------------------------------------------------------ the paper: points, triangles, parts
    const PARTS = ['hull', 'neck', 'head', 'jaw', 'slats', 'tail', 'wing right', 'wing left', 'leg tied', 'leg free'];
    const PX = [], UVS = [], WETS = [], TRI = [], PARTOF = [], SEG = [];
    let seg = 0;
    const pnt = (u, v, wet = 0) => { PX.push(V()); UVS.push(u, v); WETS.push(wet); return PX.length - 1; };
    const tri = (part, a, b, c) => { TRI.push(a, b, c); PARTOF.push(part); SEG.push(seg); };
    const e1 = V(), e2 = V(), e3 = V();
    /** A triangle wound so its front faces away from `centre`, judged on rest positions A, B, C. */
    const triOut = (part, a, b, c, A, B, C, centre, flip = false) => {
      e1.subVectors(B, A); e2.subVectors(C, A); e1.cross(e2);
      e3.copy(A).add(B).add(C).multiplyScalar(1 / 3).sub(centre);
      if ((e1.dot(e3) > 0) !== flip) tri(part, a, b, c); else tri(part, a, c, b);
    };
    /** A rigid folded shell: points [x, y, z, wet] in its own frame, faces by index, fronts outward. */
    function shell(part, centre, pts, faces, flip = [], uvAt = [0, 0]) {
      const loc = pts.map((p) => V(p[0], p[1], p[2]));
      const idx = pts.map((p) => pnt(uvAt[0] + p[0] + p[1] * 0.35, uvAt[1] + p[2] - p[1] * 0.35, p[3] || 0));
      faces.forEach((f, fi) => triOut(part, idx[f[0]], idx[f[1]], idx[f[2]], loc[f[0]], loc[f[1]], loc[f[2]], centre, flip.includes(fi)));
      // each face's plane, normal away from the centre: for a convex shell, the largest n.x - d is how far out a point is
      const planes = faces.map((f) => {
        const n = V().subVectors(loc[f[1]], loc[f[0]]).cross(V().subVectors(loc[f[2]], loc[f[0]])).normalize();
        let d = n.dot(loc[f[0]]);
        if (n.dot(centre) - d > 0) { n.multiplyScalar(-1); d = -d; }
        return { n, d };
      });
      return { idx, loc, planes, place(P, q, S) { for (let k = 0; k < idx.length; k++) PX[idx[k]].copy(loc[k]).multiplyScalar(S).applyQuaternion(q).add(P); } };
    }

    // the hull: a keeled wedge, deck ridge above, keel below, widest at the shoulders
    const HK = 1.25;      // the hull's size beside the neck, head and wings
    const SHOULDER = [V(0.16, 0.03, 0.1).multiplyScalar(HK), V(-0.16, 0.03, 0.1).multiplyScalar(HK)];
    const HIP = [V(0.105, 0.006, -0.12).multiplyScalar(HK), V(-0.105, 0.006, -0.12).multiplyScalar(HK)];      // on the flank, just under the chine
    const COLLAR = V(0, 0.03, 0.25).multiplyScalar(HK), STERN = V(0, 0.035, -0.27).multiplyScalar(HK);
    const hull = shell(0, V(0, -0.02, 0), [
      [0, 0.02, 0.275, 0.2], [0, 0.035, -0.275, 0.45], [0, 0.105, 0.06, 0.3], [0, 0.075, -0.12, 0.36], [0, -0.155, 0.07, 0.56], [0, -0.095, -0.15, 0.62],
      [0.16, 0.03, 0.1, 0.22], [0.125, 0.036, -0.12, 0.3], [-0.16, 0.03, 0.1, 0.74], [-0.125, 0.036, -0.12, 0.7],
    ].map((q) => [q[0] * HK, q[1] * HK, q[2] * HK, q[3]]), [[0, 2, 6], [6, 2, 7], [7, 2, 3], [7, 3, 1], [0, 8, 2], [8, 2, 9], [9, 2, 3], [9, 1, 3],
      [0, 6, 4], [6, 7, 4], [7, 5, 4], [7, 1, 5], [0, 4, 8], [8, 4, 9], [9, 4, 5], [9, 5, 1]], [], [0.1, 0.2]);

    /** A chevron pleated strip: n intervals, three points a station (left edge, ridge, right edge). */
    function strip(part, n, pw, halfW, wetAt, uv0, under = false) {
      const L = [], R = [], Rd = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n, w = halfW(u), we = wetAt(u, i);
        L.push(pnt(uv0[0] - w, uv0[1] + i * pw, we)); Rd.push(pnt(uv0[0], uv0[1] + i * pw, we)); R.push(pnt(uv0[0] + w, uv0[1] + i * pw, we));
      }
      const t2 = (a, b, c) => (under ? tri(part, a, c, b) : tri(part, a, b, c));
      for (let i = 0; i < n; i++) {
        seg = i;
        t2(L[i], Rd[i + 1], Rd[i]); t2(L[i], L[i + 1], Rd[i + 1]);
        t2(Rd[i], R[i + 1], R[i]); t2(Rd[i], Rd[i + 1], R[i + 1]);
      }
      seg = 0;
      return { n, pw, L, R, Rd, c: Array.from({ length: n + 1 }, () => V()), tEnd: V(), nEnd: V() };
    }
    /** A bellows: n intervals of a four-sided tube whose rings go wide and narrow in turn (top, right, keel, left). */
    function tube(part, n, pw, wetAt, uv0) {
      const ring = [], rest = [], cen = V();
      for (let i = 0; i <= n; i++) {
        const we = wetAt(i / n, i), row = [], rr = [];
        for (let k = 0; k < 4; k++) {
          row.push(pnt(uv0[0] + k * 0.11, uv0[1] + i * pw, we + (k === 2 ? 0.2 : k === 3 ? 0.1 : 0)));
          const th = k * Math.PI / 2, r = i % 2 ? 0.5 : 1;
          rr.push(V(Math.sin(th) * r, Math.cos(th) * r, i * 0.4));
        }
        ring.push(row); rest.push(rr);
      }
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4; cen.set(0, 0, (i + 0.5) * 0.4); seg = i;
        triOut(part, ring[i][k], ring[i][k2], ring[i + 1][k2], rest[i][k], rest[i][k2], rest[i + 1][k2], cen);
        triOut(part, ring[i][k], ring[i + 1][k2], ring[i + 1][k], rest[i][k], rest[i + 1][k2], rest[i + 1][k], cen);
      }
      seg = 0;
      return { n, pw, ring, c: Array.from({ length: n + 1 }, () => V()), tEnd: V(), nEnd: V() };
    }
    const neckW = (u) => lerp(0.078, 0.06, u), neckH = (u) => lerp(0.058, 0.044, u);
    const neck = tube(1, NS, PW, (u, i) => 0.24 + 0.3 * M.hash(i, 3) * (i < RUFF ? 1.5 : 0.7), [0.62, 0.1]);
    const tailW = (u) => lerp(0.05, 0.105, u * u), tailH = (u) => 0.01 + 0.012 * u;
    const tail = strip(5, TS, TW, tailW, (u) => 0.42 + 0.5 * u, [1.1, 0.05], true);

    // the head: a long tent with a palate under it, open at the back as a hood, a window each side for the slats
    const HEAD_C = V(0, 0.04, 0.12), HL = 0.34, HS = 1.3;      // HS: the head is larger than the body it is on
    const skullPts = [[0, 0.105, -0.02, 0.2], [0, 0.12, 0.13, 0.15], [0, -0.005, HL, 0.35],
      [0.088, 0.062, -0.02, 0.2], [0.082, 0.066, 0.15, 0.2], [0.1, -0.022, -0.02, 0.4], [0.09, -0.022, 0.15, 0.42],
      [-0.088, 0.062, -0.02, 0.5], [-0.082, 0.066, 0.15, 0.55], [-0.1, -0.022, -0.02, 0.66], [-0.09, -0.022, 0.15, 0.62]];
    const skullFaces = [[0, 1, 4], [0, 4, 3], [0, 8, 1], [0, 7, 8], [1, 2, 4], [4, 2, 6], [1, 8, 2], [8, 10, 2], [9, 5, 6], [9, 6, 10], [10, 6, 2]];
    const skullFlip = [8, 9, 10];
    const NTU = 6, NTL = 5;
    if (D225) for (const sd of [1, -1]) {      // a row of teeth crimped along each edge of the upper jaw
      const o = skullPts.length;
      for (let k = 0; k <= NTU; k++) { const u = k / NTU; skullPts.push([sd * lerp(0.09, 0, u), lerp(-0.022, -0.005, u), lerp(0.15, HL, u), 0.4]); }
      for (let k = 0; k < NTU; k++) {
        const u = (k + 0.5) / NTU;
        skullPts.push([sd * (lerp(0.09, 0, u) + 0.004), lerp(-0.022, -0.005, u) - 0.026 * (0.6 + 0.4 * M.hash(k, sd)), lerp(0.15, HL, u), 0.4]);
        skullFaces.push([o + k, o + k + 1, o + NTU + 1 + k]);
      }
    }
    const skull = shell(2, HEAD_C, skullPts, skullFaces, skullFlip, [1.6, 0.1]);
    const JAW_AT = V(0, -0.03, 0);
    const jawPts = [[0.08, 0, 0, 0.5], [0.07, 0, 0.16, 0.5], [0, 0, 0.31, 0.45], [0, -0.045, 0.03, 0.6], [0, -0.036, 0.16, 0.6], [-0.08, 0, 0, 0.6], [-0.07, 0, 0.16, 0.6]];
    const jawFaces = [[0, 1, 4], [0, 4, 3], [1, 2, 4], [5, 4, 6], [5, 3, 4], [6, 4, 2], [5, 0, 3]];
    if (D225) for (const sd of [1, -1]) {
      const o = jawPts.length;
      for (let k = 0; k <= NTL; k++) { const u = k / NTL; jawPts.push([sd * lerp(0.07, 0, u), 0, lerp(0.16, 0.31, u), 0.5]); }
      for (let k = 0; k < NTL; k++) {
        const u = (k + 0.5) / NTL;
        jawPts.push([sd * (lerp(0.07, 0, u) - 0.003), 0.014 * (0.6 + 0.4 * M.hash(k, sd + 5)), lerp(0.16, 0.31, u), 0.5]);
        jawFaces.push([o + k, o + k + 1, o + NTL + 1 + k]);
      }
    }
    const jawS = shell(3, V(0, -0.012, 0.13), jawPts, jawFaces, [], [1.6, 0.6]);
    const HEADSH = [skull, jawS];
    // the slats: three louvres a side, hinged at their rear edges so they open toward whoever the head is turned on;
    // the front one is always the widest open
    const SLAT_W = 0.17 / 3, SLAT_L = 0.064;
    const slats = [];
    for (const sd of [1, -1]) for (let k = 0; k < 3; k++) {
      const z = 0.15 - (k + 1) * SLAT_W, u = (z + 0.02) / 0.17;
      const hT = V(sd * lerp(0.088, 0.082, u), lerp(0.062, 0.066, u), z), hB = V(sd * lerp(0.1, 0.09, u), -0.022, z);
      const back = V(-sd * 0.047, 0, 1).normalize(), outN = V(sd, 0.15, -0.05).normalize();      // `back`: along the cheek, from the hinge to the free edge
      const wet = sd > 0 ? 0.25 : 0.6;
      const ix = [pnt(2.2 + k * 0.08, 0.1, wet), pnt(2.2 + k * 0.08, 0.19, wet), pnt(2.27 + k * 0.08, 0.1, wet), pnt(2.27 + k * 0.08, 0.19, wet)];
      const fT = hT.clone().addScaledVector(back, SLAT_L), fB = hB.clone().addScaledVector(back, SLAT_L);
      const cen = V(0, 0.02, z + 0.03);
      triOut(4, ix[0], ix[1], ix[2], hT, hB, fT, cen); triOut(4, ix[1], ix[3], ix[2], hB, fB, fT, cen);
      slats.push({ sd, k, hT, hB, back, outN, ix });
    }

    // the wings: fans of rays from the shoulder; the left one crushed, wet, torn, two of its sectors never parting
    const NB = 3;
    function fan(part, sd, lens, wetAt, stuck = [], torn = []) {
      const n = lens.length - 1, ix = [];
      for (let k = 0; k <= n; k++) {
        ix.push([]);
        for (let j = 0; j <= NB; j++) {
          const r = lens[k] * (0.06 + 0.94 * j / NB);
          ix[k].push(pnt(2.6 + sd * 0.7 + r * Math.cos(k * ALPHA), 0.7 + r * Math.sin(k * ALPHA), wetAt(k / n, j / NB)));
        }
      }
      for (let k = 0; k < n; k++) for (let j = 0; j < NB; j++) {
        const a = ix[k][j], b = ix[k + 1][j], c = ix[k + 1][j + 1], d = ix[k][j + 1];
        const gone = j === NB - 1 && torn.includes(k);
        if (sd < 0) { tri(part, a, b, c); if (!gone) tri(part, a, c, d); } else { tri(part, a, c, b); if (!gone) tri(part, a, d, c); }
      }
      return { part, sd, n, lens, ix, stuck, beta: new Float64Array(n), tips: Array.from({ length: n + 1 }, (_, k) => PX[ix[k][NB]]) };
    }
    const wings = [
      fan(6, 1, [0.36, 0.4, 0.5, 0.52, 0.62, 0.58, 0.64, 0.52, 0.48].map((v, k) => v * (k % 2 ? 0.93 : 1)), (u, r) => 0.16 + 0.26 * r * (1 - u)),
      fan(7, -1, [0.31, 0.39, 0.52, 0.55, 0.6, 0.48, 0.39], (u, r) => 0.92 - 0.5 * u * r, [2, 3], [1, 4]),
    ];

    // the legs: two folded struts and three toes each; index 0 is the tied one (the right)
    function leg(part, sd) {
      const wet = sd > 0 ? 0.3 : 0.7, u0 = 3.4 + (sd > 0 ? 0 : 0.3);
      const ix = { H: pnt(u0, 0.1, wet), K: pnt(u0, 0.25, wet), A: pnt(u0, 0.42, wet), t: [pnt(u0 - 0.02, 0.17, wet), pnt(u0 + 0.02, 0.17, wet)], s: [pnt(u0 - 0.02, 0.33, wet), pnt(u0 + 0.02, 0.33, wet)], toe: [] };
      tri(part, ix.H, ix.t[0], ix.K); tri(part, ix.H, ix.K, ix.t[1]);
      tri(part, ix.K, ix.s[0], ix.A); tri(part, ix.K, ix.A, ix.s[1]);
      for (let k = 0; k < 3; k++) { const a = pnt(u0 - 0.03 + 0.03 * k, 0.5, wet), b = pnt(u0 - 0.02 + 0.03 * k, 0.5, wet); ix.toe.push([a, b]); tri(part, ix.A, a, b); }
      return { part, sd, ix, hip: V(), knee: V(), ankle: V() };
    }
    const legs = [leg(8, 1), leg(9, -1)];

    // ------------------------------------------------------------------ the mesh and its paint
    const NT = TRI.length / 3;
    const pos = new Float32Array(NT * 9), nor = new Float32Array(NT * 9), uvA = new Float32Array(NT * 6), wetA = new Float32Array(NT * 3);
    for (let i = 0; i < NT * 3; i++) { const p = TRI[i]; uvA[i * 2] = UVS[p * 2]; uvA[i * 2 + 1] = UVS[p * 2 + 1]; wetA[i] = WETS[p]; }
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pos, 3), norAttr = new THREE.BufferAttribute(nor, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage); norAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr); geo.setAttribute('normal', norAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(uvA, 2)); geo.setAttribute('wet', new THREE.BufferAttribute(wetA, 1));
    geo.boundingSphere = new THREE.Sphere(V(0, 0, 0), 12);
    const dry = blend(PALETTE.paper, PALETTE.bone, 0.6);
    const reverse = D224 ? blend(PALETTE.blue, PALETTE.ink, 0.38) : blend(PALETTE.redDark, PALETTE.ink, 0.3);
    const wetHex = blend(blend(PALETTE.bone, PALETTE.amber, 0.2), PALETTE.slate, 0.34), tideHex = blend(PALETTE.amber, PALETTE.slate, 0.6);
    const paperMat = MAT.make('petal', dry, {
      rough: 0.93, rim: 0.12, flat: true, side: 'double',
      paint(base) {
        const u = uvNode(), wet = attribute('wet', 'float');
        const n = mx_noise_float(vec3(u.x.mul(7), u.y.mul(7), 2.3)).mul(0.2).add(mx_noise_float(vec3(u.x.mul(23), u.y.mul(23), 7.1)).mul(0.06));
        const m = wet.add(n);
        const stain = smoothstep(0.5, 0.512, m);
        const tide = smoothstep(0.462, 0.5, m).mul(float(1).sub(stain));
        const tide2 = smoothstep(0.66, 0.686, m).mul(float(1).sub(smoothstep(0.686, 0.7, m))).mul(0.45);
        let front = mix(base, color(wetHex), stain.mul(0.9));
        front = mix(front, color(tideHex), tide.mul(0.7).add(tide2));
        if (D228) {      // a ledger sheet: faint ruling, and one dull margin line, both lost where the stain is
          const dryK = float(1).sub(stain.mul(0.7));
          const rule = smoothstep(0.9, 0.96, fract(u.y.mul(24))).mul(dryK).mul(0.34);
          front = mix(front, color(blend(PALETTE.blue, PALETTE.paper, 0.4)), rule);
          const mg = smoothstep(0.03, 0.033, fract(u.x.mul(2.2))).mul(float(1).sub(smoothstep(0.04, 0.043, fract(u.x.mul(2.2))))).mul(dryK).mul(0.5);
          front = mix(front, color(blend(PALETTE.red, PALETTE.paper, 0.25)), mg);
        }
        return mix(color(reverse), front, faceDirection.mul(0.5).add(0.5));
      },
    });
    const paper = kit.mesh(geo, paperMat);
    paper.frustumCulled = false;
    root.add(paper);

    // ------------------------------------------------------------------ the cord, the eyes
    const cordRig = D223 ? makeRig(kit, { radial: 6 }) : null;
    const cord = cordRig ? cordRig.rod(CORD_N, { radius: () => CORD_R, rings: 1, side: 6, cap: 'round', jointed: true }) : null;
    const cordMesh = cordRig ? cordRig.build(MAT.make('skin', blend(PALETTE.redDark, PALETTE.ink, 0.3), { rough: 0.95, rim: 0.2 })) : null;
    if (cordMesh) root.add(cordMesh);
    const cordPts = Array.from({ length: CORD_N + 1 }, () => V());
    const eyes = D222 ? makeEyes(kit, 2, { pupil: 'slit', seed: 22, lidOpen: 0.8, palette: { skin: dry, sclera: PALETTE.ink, wet: reverse, deep: PALETTE.ink } }) : null;
    if (eyes) root.add(eyes.group);
    const EYE_AT = [V(0.046, 0.024, 0.065), V(-0.046, 0.024, 0.065)], EYE_R = 0.044;
    const EYE_Q = [Q().setFromAxisAngle(V(0, 1, 0), 1.32), Q().setFromAxisAngle(V(0, 1, 0), -1.32)];

    // ------------------------------------------------------------------ where things are in the room
    const ringP = V(), RING_AT = V(0.082, -0.498, -0.595);
    { const pr = kit.interior && kit.interior.prop ? kit.interior.prop('ring') : null; ringP.copy(pr ? pr.p : RING_AT); }
    const coilC = V(0.31, -h2, -0.6), E0 = V(coilC.x, -h2 + CORD_R, coilC.z + COIL_R), E = V();
    const P0 = V(-0.02, -h2 + 0.2, -0.82), MOUTH = V(0.07, -0.15, 0.2);
    const YAW0 = -1.42, ROLL0 = 0.12, PAY0 = 0.3, NPITCH0 = 2.8;
    const DIR_A = V(-0.45, 0.5, 0.74).normalize(), DIR_H = V(-0.34, 0.56, 0.76).normalize();
    const HANG = V(-0.1, 0.9, 1.2);

    // ------------------------------------------------------------------ the beat script
    const INIT = { out: 0, slide: 0, grow: 0, yaw: YAW0, pitch: 0, roll: ROLL0, pay: PAY0, ruff: 0, nYaw: 0, nPitch: NPITCH0, nS: 0, look: 0, slat: 0, jaw: 0,
      wopen: 0, bopen: 0, flap: 0, bob: 0, pull: 0, limp: 0, tail: 0, legs: 0, buckle: 0.35, sag: 0 };
    const beats = [];
    const B = (at, dur, how, set, cue = null, cueAt = undefined) => beats.push({ at, dur, how, set, ...(cue ? { cue, ...(cueAt === undefined ? {} : { cueAt }) } : {}) });
    const C = (at, name, where, strength, bulk, minor = false) => beats.push({ at, cue: [name, { at: where, strength, bulk, minor }] });
    // the head comes off the stack and round to the door as the hull turns under it
    B(0.02, 0.24, 'strike', { nPitch: 2.2 }, ['tick', { at: 'head', strength: 0.45, bulk: 0.2, minor: true }], 0.02);
    B(0.27, 0.4, 'smooth', { nPitch: 1.5 }); B(0.68, 0.45, 'smooth', { nPitch: 0.3 });
    B(0.2, 0.45, 'smooth', { nYaw: 0.9 }); B(0.8, 0.7, 'smooth', { nYaw: -0.15 });
    B(0.06, 0.7, 'smooth', { yaw: -0.22 });
    B(0.12, 0.9, 'creep', { pay: 0.82 });
    B(1.14, 0.5, 'smooth', { nPitch: -0.1 });
    B(0.2, 0.6, 'smooth', { roll: 0 });
    for (const [k, a] of [0.3, 0.46, 0.62, 0.8].entries()) C(a, 'tick', 'head', 0.3 + 0.04 * k, 0.15, true);
    // the hull is dragged to the mouth and out; it grows as it clears the sill
    B(0.9, 0.8, 'jhk', { out: 0.42 }, ['scrape', { at: 'body', strength: 0.45, bulk: 0.35 }], 0.3);
    C(0.95, 'thud', 'body', 0.3, 0.3, true); C(1.45, 'creak', 'wingL', 0.4, 0.45);
    B(1.75, 0.6, 'smooth', { legs: 1 });
    B(1.66, 0.9, 'smooth', { grow: 1 });
    B(1.05, 0.6, 'smooth', { pitch: 0.18 });
    // the good wing lets go at once; the crushed one half opens and sticks
    B(1.92, 0.16, 'lunge', { wopen: 1 }, ['snap', { at: 'wingR', strength: 0.75, bulk: 0.5 }], 0.03);
    B(1.98, 0.5, 'creep', { bopen: 0.5 }); C(2.04, 'tick', 'wingL', 0.35, 0.2, true); C(2.2, 'creak', 'wingL', 0.45, 0.4); C(2.4, 'tick', 'wingL', 0.4, 0.2, true);
    // the climb, banked, and the cord
    B(1.72, 0.87, 'creep', { out: 1 });
    B(1.7, 0.6, 'smooth', { pitch: 0.55 }); B(1.7, 0.7, 'smooth', { roll: -0.34 }); B(1.7, 0.8, 'smooth', { yaw: -0.5 });
    B(1.72, 0.7, 'smooth', { nPitch: -0.3 });
    B(2.34, 0.25, 'strike', { pull: 1 });
    B(T_TAUT, 0.12, 'lunge', { pitch: -0.5 }, ['thud', { at: 'ring', strength: 1, bulk: 0.6 }], 0.0);
    C(T_TAUT + 0.03, 'snap', 'body', 1, 0.6);
    B(T_TAUT, 0.1, 'lunge', { limp: 0.55 });
    B(T_TAUT + 0.06, 0.6, 'smooth', { tail: 1 });      // the tail is a shut stub until the jerk throws it out
    B(T_TAUT, 0.14, 'lunge', { nPitch: -0.9 }); B(T_TAUT, 0.14, 'lunge', { nS: 0.5 }); B(T_TAUT + 0.16, 0.7, 'smooth', { nPitch: -0.55 });
    B(T_TAUT + 0.16, 0.7, 'smooth', { nYaw: -1.3 }); B(3.5, 0.75, 'smooth', { nYaw: -1.9 }); B(4.3, 1.3, 'smooth', { nYaw: -2.4 });
    B(T_TAUT, 0.12, 'lunge', { buckle: 1, bopen: 0.5 });
    B(T_TAUT, 0.12, 'lunge', { roll: 0.22 });
    B(T_TAUT + 0.14, 0.7, 'smooth', { pitch: 1.05 }); B(T_TAUT + 0.14, 0.9, 'smooth', { roll: 0 });
    // it slides down the cord's arc on heavy beats, and finds you
    B(2.72, 1.55, 'smooth', { slide: 1 });
    B(2.75, 1.4, 'smooth', { yaw: 0.12 });
    B(3.3, 0.6, 'smooth', { slat: 1 }, ['tick', { at: 'head', strength: 0.4, bulk: 0.15, minor: true }], 0.1);
    C(3.52, 'tick', 'head', 0.4, 0.15, true); C(3.7, 'tick', 'head', 0.45, 0.15, true);
    B(3.45, 0.65, 'smooth', { look: 1 });
    B(3.6, 0.6, 'smooth', { limp: 0.45 });
    B(3.5, 0.75, 'smooth', { nPitch: -0.75 });
    // the ruff pays out and the head comes down at you
    if (D227) {
      B(4.3, 1.55, 'creep', { ruff: 1 });
      for (let k = 0; k < 9; k++) C(4.36 + 0.17 * k, 'tick', 'head', 0.3 + 0.035 * k, 0.15 + 0.02 * k, true);
    }
    B(4.3, 1.3, 'smooth', { nPitch: D227 ? -1.0 : -0.85 });
    B(3.0, 1.2, 'smooth', { nS: 0.3 });
    B(4.4, 1.1, 'smooth', { pitch: 0.88 });
    B(5.05, 0.45, 'jhk', { jaw: 1 }, ['creak', { at: 'head', strength: 0.5, bulk: 0.35 }], 0.2);
    // the beats: a flap is +1 up, -1 down; a bob lifts it on the cord and lets it sink back
    const fl = (at, dur, v, how, cue = null) => B(at, dur, how, { flap: v }, cue, cue ? dur - 0.03 : undefined);
    fl(1.75, 0.2, 0.9, 'lunge'); fl(1.97, 0.15, -0.8, 'strike', ['creak', { at: 'wingR', strength: 0.4, bulk: 0.5 }]); fl(2.13, 0.2, 0.9, 'smooth');
    fl(2.35, 0.15, -0.9, 'strike'); fl(2.51, 0.08, 0.1, 'smooth'); fl(T_TAUT + 0.02, 0.12, 1, 'lunge'); fl(2.78, 0.34, 0.5, 'smooth');
    for (const [k, a] of [3.15, 3.85, 4.7].entries()) {
      fl(a, 0.17, -1, 'strike', ['snap', { at: k % 2 ? 'wingL' : 'wingR', strength: 0.7, bulk: 0.5 }]); fl(a + 0.18, 0.5, 0.72 - 0.06 * k, 'smooth');
      B(a + 0.04, 0.16, 'lunge', { bob: 1 }); B(a + 0.21, 0.46, 'smooth', { bob: 0 });
      B(a, 0.16, 'strike', { bopen: 0.86 }); B(a + 0.17, 0.4, 'smooth', { bopen: 0.62 });
    }
    // the last lurch: it drops on the cord and is caught again
    B(5.4, 0.14, 'strike', { sag: 1 }); B(5.55, 0.07, 'lunge', { sag: 0 }, ['thud', { at: 'ring', strength: 0.75, bulk: 0.5 }], 0.02);
    C(5.6, 'snap', 'body', 0.6, 0.5);
    fl(5.4, 0.14, 0.95, 'smooth'); fl(5.55, 0.14, -0.7, 'strike'); fl(5.7, 0.6, 0.4, 'smooth');
    B(5.56, 0.12, 'lunge', { pitch: 0.6 }); B(5.7, 0.5, 'smooth', { pitch: 0.92 });
    const script = makeBeats({ init: INIT, beats });
    const YAW_A = script.get('yaw', T_TAUT), PITCH_A = script.get('pitch', T_TAUT), ROLL_A = script.get('roll', T_TAUT);

    // ------------------------------------------------------------------ sound
    const heard = [];
    let now = 0;
    const cueAt = { body: V(), head: V(), tail: V(), wingL: V(), wingR: V(), ring: V() };
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      kit.cue(name, { p: cueAt[o.at] || cueAt.body, strength: o.strength, bulk: o.bulk });
    }

    // ------------------------------------------------------------------ the scripted pose, a pure function of time
    const eul = new THREE.Euler(), qA = Q();
    const newK = () => ({ P: V(), q: Q(), S: 1, k: 0, fwd: V(), up: V(), right: V(), collar: V(), stern: V(), nlen: new Float64Array(NN - 1), tlen: new Float64Array(TN - 1),
      nL: 0, tL: 0, nYaw: 0, nPitch: 0, nS: 0, look: 0, slat: 0, jaw: 0, wopen: 0, bopen: 0, pull: 0, limp: 0, tail: 0, legs: 0, buckle: 0, flapK: 1, ts: 0, taut: 0, wl: 0 });
    const K = newK(), KS = newK();
    let gMax = 1, kS = 0, tS = 0;
    const g = (name, a = 0, b = 1) => { const v = script.get(name, tS); return kS > 0 ? lerp(v, INIT[name], ss(a, b, kS)) : v; };
    const r1 = V(), r2 = V(), r3 = V(), r4 = V();
    /** The hull's centre along the way out: floor to the door's mouth, then a curve to where the cord will stop it. */
    function route(u, out) {
      if (u <= 0.42) return out.lerpVectors(P0, MOUTH, sm(u / 0.42));
      qA.setFromEuler(eul.set(-PITCH_A, YAW_A, -ROLL_A, 'YXZ'));
      r1.copy(HIP[0]).multiplyScalar(gMax).applyQuaternion(qA);
      r2.copy(E0).addScaledVector(DIR_A, RC + LEG * gMax).sub(r1);        // the centre at the arrest
      r3.copy(MOUTH).add(r4.set(0.05, 0.12, 0.62));
      const f = (u - 0.42) / 0.58, a = (1 - f) * (1 - f), b = 2 * f * (1 - f), c = f * f;
      return out.set(a * MOUTH.x + b * r3.x + c * r2.x, a * MOUTH.y + b * r3.y + c * r2.y, a * MOUTH.z + b * r3.z + c * r2.z);
    }
    const dA = V(), kp = V(), kx = V();
    function kin(tt, o, Wk) {
      kS = tt <= PFc ? 0 : clamp01((tt - PFc) / SETTLE); tS = Math.min(tt, PFc);
      const k = kS, ts = tS;
      o.k = k; o.ts = ts;
      // hovered, the wake comes as look()'s own slow clock (below), eased once here
      const wk = Wk ? clamp01(Wk.wake) : 0;
      const wl = !Wk ? 0 : Wk.hover ? sm(wk) : sm(clamp01(wk / 0.7)), wt = Wk ? Wk.t || 0 : 0;
      o.wl = wl;
      const yaw = g('yaw', 0.64, 0.98) + 0.05 * wl * Math.sin(wt * 0.7), pitch = g('pitch', 0.05, 0.55), roll = g('roll', 0.55, 1);
      o.q.setFromEuler(eul.set(-pitch, yaw, -roll, 'YXZ'));
      o.fwd.set(0, 0, 1).applyQuaternion(o.q); o.up.set(0, 1, 0).applyQuaternion(o.q); o.right.set(1, 0, 0).applyQuaternion(o.q);
      const S = 1 + (gMax - 1) * g('grow', 0.02, 0.36);
      o.S = S;
      // where the hull is
      const out = script.get('out', ts);
      if (ts < T_TAUT) route(out, o.P);
      else {
        const sl = script.get('slide', ts), bob = script.get('bob', ts), sag = script.get('sag', ts);
        const sway = ts - T_TAUT;
        dA.lerpVectors(DIR_A, DIR_H, sl);
        dA.x += 0.035 * Math.sin(sway * 1.3) * sl; dA.y += 0.07 * bob - 0.02 * sl * (1 - bob) + 0.012 * Math.sin(sway * 2.1 + 1); dA.normalize();
        o.P.copy(E0).addScaledVector(dA, RC + LEG * S - 0.3 * sag);
        o.P.sub(kp.copy(HIP[0]).multiplyScalar(S).applyQuaternion(o.q));
      }
      if (k > 0) { route(1 - ss(0.08, 0.72, k), kx); o.P.lerp(kx, ss(0, 0.3, k)); }
      o.collar.copy(COLLAR).multiplyScalar(S).applyQuaternion(o.q).add(o.P);
      o.stern.copy(STERN).multiplyScalar(S).applyQuaternion(o.q).add(o.P);
      // the neck: which pleats are open, how it bends
      const pay = clamp01(g('pay', 0.1, 0.6) + 0.1 * wl * (0.6 + 0.4 * Math.sin(wt * 1.3))), ruff = g('ruff', 0.04, 0.45);
      let L = 0;
      for (let j = 0; j < NN - 1; j++) {
        let s = 0;
        for (let i = j * PER; i < j * PER + PER; i++) {
          const x = i < RUFF ? ruff * (RUFF + 2) - (RUFF - 1 - i) : pay * (NS - RUFF + 3) - (NS - 1 - i);
          s += PW * S * (SHUT + (OPEN - SHUT) * sm(clamp01(x / 3)));
        }
        o.nlen[j] = s; L += s;
      }
      o.nL = L;
      o.nYaw = g('nYaw', 0.08, 0.55) + (Wk ? 0.54 * wl + Wk.yaw * wl * 0.22 : 0);
      o.nPitch = g('nPitch', 0.28, 0.7) * (1 - 0.14 * wl) + (Wk ? Wk.pitch * wl * 0.3 : 0);
      o.nS = g('nS', 0.1, 0.6) + wl;
      o.look = Math.max(g('look', 0, 0.3), 0.85 * wl); o.slat = Math.max(g('slat', 0.1, 0.5), 0.8 * wl); o.jaw = g('jaw', 0, 0.25);
      o.wopen = g('wopen', 0, 0.28); o.bopen = g('bopen', 0, 0.26); o.flapK = 1 - ss(0, 0.3, k);
      o.pull = g('pull', 0, 0.3); o.limp = g('limp', 0, 0.4); o.tail = g('tail', 0.02, 0.36); o.legs = g('legs', 0.08, 0.38); o.buckle = g('buckle', 0.5, 1);
      const tf = SHUT + (0.72 - SHUT) * o.tail;
      for (let j = 0; j < TN - 1; j++) o.tlen[j] = TW * S * tf * (TS / (TN - 1));
      o.tL = TW * S * tf * TS;
      return o;
    }
    const cT = V(), cN = V(), cB = V(), cP = V();
    /** A chain of particles from a point, bending evenly along its length: yaw to the right, pitch up, and an S. */
    function chainPose(X, off, n, start, dir, nrm, lens, L, yawT, pitchT, sT) {
      cT.copy(dir); cN.copy(nrm); cP.copy(start);
      X[off * 3] = cP.x; X[off * 3 + 1] = cP.y; X[off * 3 + 2] = cP.z;
      let s = 0;
      for (let j = 1; j < n; j++) {
        const l = lens[j - 1], fr = l / L, mid = (s + l / 2) / L;
        const ay = yawT * fr, ap = pitchT * fr + sT * fr * 2 * (mid < 0.5 ? 1 : -1);
        cB.crossVectors(cN, cT);
        cT.multiplyScalar(Math.cos(ay)).addScaledVector(cB, Math.sin(ay)).normalize();
        const cs = Math.cos(ap), sn = Math.sin(ap), tx = cT.x, ty = cT.y, tz = cT.z;
        cT.set(tx * cs + cN.x * sn, ty * cs + cN.y * sn, tz * cs + cN.z * sn);
        cN.set(cN.x * cs - tx * sn, cN.y * cs - ty * sn, cN.z * cs - tz * sn).normalize();
        cP.addScaledVector(cT, l); s += l;
        const a = (off + j) * 3;
        X[a] = cP.x; X[a + 1] = cP.y; X[a + 2] = cP.z;
      }
    }
    const pd = V(), pn = V();
    function writePose(o, X) {
      pd.set(0, Math.sin(0.3), Math.cos(0.3)).applyQuaternion(o.q); pn.set(0, Math.cos(0.3), -Math.sin(0.3)).applyQuaternion(o.q);
      chainPose(X, 0, NN, o.collar, pd, pn, o.nlen, o.nL, o.nYaw, o.nPitch, o.nS);
      pd.set(0, -0.12, -1).normalize().applyQuaternion(o.q); pn.set(0, 1, -0.12).normalize().applyQuaternion(o.q);
      chainPose(X, NN, TN, o.stern, pd, pn, o.tlen, o.tL, 0, -0.25 * o.tail, 0);
    }

    // ------------------------------------------------------------------ the particles: neck 0..11, tail 12..18
    const NP = NN + TN;
    const sim = makeXPBD(NP, { step: 1 / 120, damping: 0.014, gravity: [0, -2.6, 0] });
    sim.w[0] = 0; sim.w[1] = 0; sim.w[NN] = 0; sim.w[NN - 1] = 0.45;
    const dN = [], bN = [], pN = [], dT = [], bT = [], pT = [];
    for (let j = 0; j < NN - 1; j++) dN.push(sim.distance(j, j + 1, 0.05, 0));
    for (let j = 0; j < NN - 2; j++) bN.push(sim.bend(j, j + 2, 0.1, 6e-5));
    const bN4 = [], bT3 = [];
    for (let j = 0; j < NN - 4; j++) bN4.push(sim.bend(j, j + 4, 0.2, 5e-5));      // across four: no hairpins
    for (let j = 2; j < NN; j++) pN.push(sim.pin(j, 1e-6));
    for (let j = 0; j < TN - 1; j++) dT.push(sim.distance(NN + j, NN + j + 1, 0.05, 0));
    for (let j = 0; j < TN - 2; j++) bT.push(sim.bend(NN + j, NN + j + 2, 0.1, 1.5e-4));
    for (let j = 0; j < TN - 3; j++) bT3.push(sim.bend(NN + j, NN + j + 3, 0.15, 5e-5));
    for (let j = 1; j < TN; j++) pT.push(sim.pin(NN + j, 1e-6));
    const dist3 = (X, a, b) => Math.hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2]);
    const pose = (tt, X) => { kin(tt, KS, null); writePose(KS, X); };
    const drive = () => {
      const T = sim.target;
      for (let j = 0; j < NN - 1; j++) dN[j].rest = KS.nlen[j];
      for (let j = 0; j < NN - 2; j++) bN[j].rest = dist3(T, j, j + 2);
      for (let j = 0; j < NN - 4; j++) bN4[j].rest = dist3(T, j, j + 4);
      for (let j = 2; j < NN; j++) {
        const u = (j - 1) / (NN - 2), op = clamp01((KS.nlen[j - 1] / (PER * PW * KS.S) - SHUT) / (OPEN - SHUT));
        pN[j - 2].alpha = 2e-6 + KS.limp * 0.001 * u * u * (0.04 + 0.96 * op * op) * (1 - 0.6 * KS.look * (j === NN - 1 ? 1 : 0));
      }
      for (let j = 0; j < TN - 1; j++) dT[j].rest = KS.tlen[j];
      for (let j = 0; j < TN - 2; j++) bT[j].rest = dist3(T, NN + j, NN + j + 2);
      for (let j = 0; j < TN - 3; j++) bT3[j].rest = dist3(T, NN + j, NN + j + 3);
      for (let j = 1; j < TN; j++) { const u = j / (TN - 1); pT[j - 1].alpha = 2e-6 + KS.tail * 0.002 * u * u; }
    };
    // Neither chain may fold back onto itself, and the tail stays astern of the hull (the wings are forward of it).
    const cq = new THREE.Quaternion(), cl = V();
    const collide = (i, v) => {
      const X = sim.x, S = KS.S, neckP = i < NN, a0 = neckP ? 0 : NN, a1 = neckP ? NN : NP, lens = neckP ? KS.nlen : KS.tlen;
      const dmin = (neckP ? 0.125 : 0.085) * S;
      for (let j = a0; j < a1; j++) {
        if (j === i) continue;
        let arc = 0;
        for (let m = Math.min(i, j) - a0; m < Math.max(i, j) - a0; m++) arc += lens[m];
        if (arc < dmin * 1.6) continue;
        const dx = v.x - X[j * 3], dy = v.y - X[j * 3 + 1], dz = v.z - X[j * 3 + 2], d = Math.hypot(dx, dy, dz);
        if (d >= dmin || d < 1e-9) continue;
        const k = (dmin - d) / d * (sim.w[j] === 0 ? 1 : 0.5);
        v.x += dx * k; v.y += dy * k; v.z += dz * k;
      }
      if (!neckP && i > NN) {
        cq.copy(KS.q).conjugate();
        cl.set(v.x - KS.P.x, v.y - KS.P.y, v.z - KS.P.z).applyQuaternion(cq);
        const lim = (STERN.z - 0.012 * Math.min(4, i - NN)) * S;
        if (cl.z > lim) { cl.z = lim; cl.applyQuaternion(KS.q); v.x = cl.x + KS.P.x; v.y = cl.y + KS.P.y; v.z = cl.z + KS.P.z; }
      }
      // the tail is kept off the room and the panel by its own half width; once the stern is well out it stays out
      // in front, and it keeps off the tied leg
      const r = (neckP ? 0.05 : 0.03 + Math.max(0, tailW((i - NN) / (TN - 1)) * 0.9 - 0.01) * KS.tail) * S;
      if (!neckP) {
        const lg = legs[0], ax = lg.ankle.x - lg.hip.x, ay = lg.ankle.y - lg.hip.y, az = lg.ankle.z - lg.hip.z, ll = ax * ax + ay * ay + az * az;
        if (i > NN + 1 && ll > 1e-8) {
          const u = clamp01(((v.x - lg.hip.x) * ax + (v.y - lg.hip.y) * ay + (v.z - lg.hip.z) * az) / ll);
          const dx = v.x - lg.hip.x - ax * u, dy = v.y - lg.hip.y - ay * u, dz = v.z - lg.hip.z - az * u, d = Math.hypot(dx, dy, dz), need = r * 0.7 + 0.03 * S;
          if (d < need && d > 1e-9) { const k = (need - d) / d; v.x += dx * k; v.y += dy * k; v.z += dz * k; }
        }
      }
      kit.keepOut(v, r, 0);
    };
    const tailR = (i) => (0.03 + Math.max(0, tailW(i / (TN - 1)) * 0.9 - 0.01) * K.tail) * K.S;
    const tA = V(), tB = V(), tE = V(), CJ = Math.cos(0.32), SJ = Math.sin(0.32), CR = Math.cos(0.75), SR = Math.sin(0.75), CL = Math.cos(0.95), SL = Math.sin(0.95), tX = V(), TK = new Float64Array(TN).fill(1), TB = new Float64Array(TN).fill(1);
    const tailWd = (u) => { const f = clamp01(u) * (TN - 1), i = Math.min(TN - 2, Math.floor(f)); return tailW(u) * lerp(TK[i], TK[i + 1], f - i); };
    const XK = new Float64Array(NP * 3);
    const DN = Array.from({ length: NN }, () => V()), DT = Array.from({ length: TN }, () => V());

    // ------------------------------------------------------------------ drawing the parts
    const sT = V(), sN = V(), sB = V(), sA = V();
    const NPM = Math.max(NN, TN), chU = Array.from({ length: NPM }, () => V()), tnU = Array.from({ length: NPM }, () => V()), chL = new Float64Array(NPM);
    const stT = Array.from({ length: Math.max(NS, TS) + 1 }, () => V());
    /** Stations along the particles: a Hermite curve whose tangents are as long as their own segment, so a short
     *  (shut) segment beside a long (open) one cannot loop back on itself the way a uniform spline does. */
    function stations(c, n, pts, np, per) {
      for (let j = 0; j < np - 1; j++) { chU[j].subVectors(pts[j + 1], pts[j]); chL[j] = chU[j].length(); chU[j].multiplyScalar(1 / Math.max(1e-9, chL[j])); }
      for (let j = 0; j < np; j++) {
        if (j === 0) tnU[0].copy(chU[0]); else if (j === np - 1) tnU[j].copy(chU[np - 2]);
        else { tnU[j].addVectors(chU[j - 1], chU[j]); if (tnU[j].lengthSq() < 1e-8) tnU[j].copy(chU[j]); else tnU[j].normalize(); }
      }
      for (let i = 0; i <= n; i++) {
        const u = i / per, j = Math.min(np - 2, Math.floor(u + 1e-9)), f = u - j, l = chL[j];
        const f2 = f * f, f3 = f2 * f, h00 = 2 * f3 - 3 * f2 + 1, h10 = (f3 - 2 * f2 + f) * l, h01 = 3 * f2 - 2 * f3, h11 = (f3 - f2) * l;
        const b = pts[j], d = pts[j + 1], t0 = tnU[j], t1 = tnU[j + 1];
        c[i].set(h00 * b.x + h10 * t0.x + h01 * d.x + h11 * t1.x, h00 * b.y + h10 * t0.y + h01 * d.y + h11 * t1.y, h00 * b.z + h10 * t0.z + h01 * d.z + h11 * t1.z);
      }
      for (let i = 0; i <= n; i++) stT[i].subVectors(c[Math.min(n, i + 1)], c[Math.max(0, i - 1)]).normalize();
    }
    const KMAX = 0.62;      // no point of a ring sits further in than this much of the bend's radius
    /** How far a ring may reach along `dir` at station i before it would cross the next ring on the inside of a bend. */
    function reach(i, n, c, dir, r) {
      const a = Math.max(0, i - 1), b = Math.min(n, i + 1), ds = c[b].distanceTo(c[a]);
      if (ds < 1e-9) return r;
      const k = ((stT[b].x - stT[a].x) * dir.x + (stT[b].y - stT[a].y) * dir.y + (stT[b].z - stT[a].z) * dir.z) / ds * Math.sign(r);
      // the curvature vector points to the centre of the bend: a positive k is the inside
      return k * Math.abs(r) > KMAX ? Math.sign(r) * KMAX / k : r;
    }
    /** A pleated strip along a spine of particles: its zigzag is whatever the stations' real spacing leaves of a panel. */
    function drawStrip(st, pts, np, per, up0, S, halfW, ridgeH) {
      const n = st.n, c = st.c, pw = st.pw * S;
      stations(c, n, pts, np, per);
      sN.copy(up0);
      for (let i = 0; i <= n; i++) {
        sT.copy(stT[i]);
        sN.addScaledVector(sT, -sT.dot(sN)).normalize();
        sB.crossVectors(sN, sT);
        const d0 = c[i].distanceTo(c[Math.max(0, i - 1)]), d1 = c[Math.min(n, i + 1)].distanceTo(c[i]);
        const a0 = Math.sqrt(Math.max(0, pw * pw - d0 * d0)), a1 = Math.sqrt(Math.max(0, pw * pw - d1 * d1));
        const amp = (i === 0 ? a1 : i === n ? a0 : 0.5 * (a0 + a1)) * 0.5 * (i % 2 ? -1 : 1);
        const u = i / n, w = halfW(u) * S, h = ridgeH(u) * S;
        const top = reach(i, n, c, sN, amp + h * 0.6), low = reach(i, n, c, sN, amp - h * 0.4);
        PX[st.Rd[i]].copy(c[i]).addScaledVector(sN, top);
        PX[st.L[i]].copy(c[i]).addScaledVector(sB, reach(i, n, c, sB, -w)).addScaledVector(sN, low);
        PX[st.R[i]].copy(c[i]).addScaledVector(sB, reach(i, n, c, sB, w)).addScaledVector(sN, low);
      }
      st.tEnd.copy(sT); st.nEnd.copy(sN);
    }
    /** A bellows along a spine: each ring is wider or narrower than the last by what the spacing leaves of a panel. */
    function drawTube(st, pts, np, per, up0, S, halfW, halfH) {
      const n = st.n, c = st.c, pw = st.pw * S;
      stations(c, n, pts, np, per);
      sN.copy(up0);
      for (let i = 0; i <= n; i++) {
        sT.copy(stT[i]);
        sN.addScaledVector(sT, -sT.dot(sN)).normalize();
        sB.crossVectors(sN, sT);
        const d0 = c[i].distanceTo(c[Math.max(0, i - 1)]), d1 = c[Math.min(n, i + 1)].distanceTo(c[i]);
        const a0 = Math.sqrt(Math.max(0, pw * pw - d0 * d0)), a1 = Math.sqrt(Math.max(0, pw * pw - d1 * d1));
        const amp = (i === 0 ? a1 : i === n ? a0 : 0.5 * (a0 + a1)) * 0.5 * (i % 2 ? -1 : 1);
        const u = i / n, w = halfW(u) * S + amp, h = halfH(u) * S + amp, row = st.ring[i];
        PX[row[0]].copy(c[i]).addScaledVector(sN, reach(i, n, c, sN, h));
        PX[row[1]].copy(c[i]).addScaledVector(sB, reach(i, n, c, sB, w));
        PX[row[2]].copy(c[i]).addScaledVector(sN, reach(i, n, c, sN, -h * 1.15));
        PX[row[3]].copy(c[i]).addScaledVector(sB, reach(i, n, c, sB, -w));
      }
      st.tEnd.copy(sT); st.nEnd.copy(sN);
    }
    const fO = V(), fU = V(), fD = V(), fS = V(), fG = V(0, -1, 0);
    const eps = (beta) => Math.acos(Math.min(1, Math.sqrt((1 + Math.cos(ALPHA)) / (1 + Math.cos(Math.min(ALPHA, beta))))));
    /** A fan: every sector keeps its paper angle, so a ray's rise is set by how far its sectors are open. */
    function drawFan(wg, o, open, flapAt, ct) {
      const { sd, n, lens, ix } = wg, S = o.S;
      fS.copy(SHOULDER[sd > 0 ? 0 : 1]).multiplyScalar(S).applyQuaternion(o.q).add(o.P);
      for (let s = 0; s < n; s++) {
        const os = wg.stuck.includes(s) ? 0 : sm(clamp01(open * 1.45 - 0.45 * (n - 1 - s) / (n - 1)));
        wg.beta[s] = lerp(BMIN, ALPHA * 0.965, os);
      }
      let az = lerp(0.1, 0.24, ss(0, 0.3, open)), lmax = 0;
      const e0 = 0.08 * (1 - open), zmin = lerp(-cavity.d, FACE_M, ss(0, 0.2, open));
      // Once the shoulder is out, a ray that would lie in the panel or the door's frame is bent off it, as little as
      // clears it: shut, the fan is one bundle and is steered back through the opening; open, it stays out in front.
      const guard = fS.z > FACE_M + 0.03;
      if (open < 0.1) fT.set(0.07, -0.1, Math.min(-0.3, fS.z - 0.7 * S)).sub(fS).normalize(); else fT.copy(fZ);
      for (let k = 0; k <= n; k++) {
        if (k > 0) az += wg.beta[k - 1];
        const be = k === 0 ? wg.beta[0] : k === n ? wg.beta[n - 1] : 0.5 * (wg.beta[k - 1] + wg.beta[k]);
        const el = eps(be) * (k % 2 ? -1 : 1) + e0;
        fAz[k] = az; fEl[k] = el; fLam[k] = 0;
        fanRay(wg, o, k, az, el, open, flapAt, ct, 0);
        if (!guard || !rayBlocked(wg, k, zmin)) continue;
        fanRay(wg, o, k, az, el, open, flapAt, ct, 1);
        if (rayBlocked(wg, k, zmin)) { fanRay(wg, o, k, az, el, open, flapAt, ct, 0); continue; }
        let lo = 0, hi = 1;
        for (let it = 0; it < 7; it++) { const m = 0.5 * (lo + hi); fanRay(wg, o, k, az, el, open, flapAt, ct, m); if (rayBlocked(wg, k, zmin)) lo = m; else hi = m; }
        fLam[k] = hi; lmax = Math.max(lmax, hi);
        fanRay(wg, o, k, az, el, open, flapAt, ct, hi);
      }
      if (lmax > 0) {
        const own = ss(0.1, 0.3, open);
        for (let k = 0; k <= n; k++) { const l = lerp(lmax, fLam[k], own); if (l !== fLam[k]) fanRay(wg, o, k, fAz[k], fEl[k], open, flapAt, ct, l); }
      }
    }
    const fT = V(), fAz = new Float64Array(12), fEl = new Float64Array(12), fLam = new Float64Array(12);
    const FACE_M = 0.05, fZ = V(0, 0, 1), fM = V();
    /** In something solid or nearer it than r: the panel, a wall, the back, the boards. The room is open only behind the opening, as far back as zmin. */
    function blocked(p, r, zmin) {
      if (p.z >= FACE_M) return false;
      if (p.z < zmin || Math.abs(p.x) > w2 - r || Math.abs(p.y) > h2 - r || p.z < -cavity.d + r) return true;
      const f = kit.fold;
      return !!f && f.x1 - f.x0 > 1e-4 && p.x < f.x1 + r && p.x > f.x0 - r && p.z < f.z1 + r && p.z > f.z0 - r;
    }
    function rayBlocked(wg, k, zmin) {
      const row = wg.ix[k];
      for (let j = 1; j <= NB; j++) {
        const p = PX[row[j]];
        if (blocked(p, 0.008, zmin) || blocked(fM.addVectors(p, PX[row[j - 1]]).multiplyScalar(0.5), 0.008, zmin)) return true;
      }
      return false;
    }
    /** One ray of a fan, bent by lam toward the way out of the calendar. */
    function fanRay(wg, o, k, az, el, open, flapAt, ct, lam) {
      const { sd, n, lens, ix } = wg, S = o.S, fold = (1 - open) * -1.22, lag = 0.012 * (n - k);
      for (let j = 0; j <= NB; j++) {
        const r = lens[k] * (0.06 + 0.94 * j / NB) * S;
        const ph = fold + (open > 0.02 ? (0.2 + 0.62 * flapAt(ct - lag - 0.03 * j) * (0.55 + 0.45 * j / NB)) * open : 0);
        fO.copy(o.right).multiplyScalar(sd * Math.cos(ph)).addScaledVector(o.up, Math.sin(ph));
        fU.copy(o.up).multiplyScalar(Math.cos(ph)).addScaledVector(o.right, -sd * Math.sin(ph));
        fD.copy(o.fwd).multiplyScalar(-Math.cos(az) * Math.cos(el)).addScaledVector(fO, Math.sin(az) * Math.cos(el)).addScaledVector(fU, Math.sin(el));
        const p = PX[ix[k][j]], hang = sd < 0 && j >= 2 && k >= 3 && o.buckle > 0;      // the crushed wing's far corner hangs from its crease
        if (hang) fD.multiplyScalar(1 - o.buckle * 0.75 * (k - 2) / (n - 2)).addScaledVector(fG, o.buckle * 0.75 * (k - 2) / (n - 2)).normalize();
        if (lam > 0) { fD.multiplyScalar(1 - lam).addScaledVector(fT, lam); if (fD.lengthSq() < 1e-6) fD.copy(fT); fD.normalize(); }
        if (hang) p.copy(PX[ix[k][j - 1]]).addScaledVector(fD, lens[k] * (0.94 / NB) * S); else p.copy(fS).addScaledVector(fD, r);
      }
    }
    const lD = V(), lP = V(), lS = V(), lT = V(), lM = V();
    function drawLeg(lg, S, pole, toeDown) {
      const { ix, hip, ankle, knee } = lg;
      lD.subVectors(ankle, hip);
      let d = lD.length();
      const mx = LEG * S * 0.9995;
      if (d > mx) { ankle.copy(hip).addScaledVector(lD, mx / d); d = mx; lD.subVectors(ankle, hip); }
      lD.multiplyScalar(1 / Math.max(1e-6, d));
      const a = (THIGH * THIGH * S * S - SHANK * SHANK * S * S + d * d) / (2 * d), h = Math.sqrt(Math.max(0, THIGH * THIGH * S * S - a * a));
      lP.copy(pole).addScaledVector(lD, -pole.dot(lD)).normalize();
      knee.copy(hip).addScaledVector(lD, a).addScaledVector(lP, h);
      lS.crossVectors(lD, lP).normalize();
      PX[ix.H].copy(hip); PX[ix.K].copy(knee); PX[ix.A].copy(ankle);
      for (const [sg, a0, b0] of [[ix.t, hip, knee], [ix.s, knee, ankle]]) {
        lM.lerpVectors(a0, b0, 0.36).addScaledVector(lP, -0.02 * S);
        PX[sg[0]].copy(lM).addScaledVector(lS, -0.034 * S); PX[sg[1]].copy(lM).addScaledVector(lS, 0.034 * S);
      }
      lT.subVectors(ankle, knee).normalize().lerp(fG, toeDown).normalize();
      for (let k = 0; k < 3; k++) {
        const an = (k - 1) * 0.55;
        lM.copy(lT).multiplyScalar(Math.cos(an)).addScaledVector(lS, Math.sin(an)).addScaledVector(lP, 0.25).normalize();
        PX[ix.toe[k][0]].copy(ankle).addScaledVector(lM, TOE * S).addScaledVector(lP, 0.012 * S);
        PX[ix.toe[k][1]].copy(ankle).addScaledVector(lM, TOE * S * 0.9).addScaledVector(lS, 0.024 * S).addScaledVector(lP, -0.006 * S);
      }
    }
    const hx = V(), hq = Q();
    /** Move a point out of the hull if it is in it, or nearer its surface than `margin` (in the hull's own units). */
    function hullOut(p, margin) {
      hx.copy(p).sub(K.P).applyQuaternion(hq.copy(K.q).conjugate()).multiplyScalar(1 / K.S);
      let best = -1e9, bi = 0;
      for (let f = 0; f < hull.planes.length; f++) { const pl = hull.planes[f], v = pl.n.dot(hx) - pl.d; if (v > best) { best = v; bi = f; } }
      if (best >= margin) return;
      p.addScaledVector(hx.copy(hull.planes[bi].n).applyQuaternion(K.q), (margin - best) * K.S);
    }
    const fa = V(), fb = V(), fc = V();
    function flush(near) {
      if (near) for (let i = 0; i < PX.length; i++) {
        const p = kit.keepOut(PX[i], 0.004, 0);
        if (p.z >= 0 && p.z < FACE_M) {      // over the panel: clear of the closed doors' boards, which stand proud of it
          const e = Math.max(Math.abs(p.x) - w2, Math.abs(p.y) - h2);
          if (e > 0) p.z = Math.max(p.z, FACE_M * ss(0, 0.05, e));
        }
      }
      for (let t = 0; t < NT; t++) {
        const a = PX[TRI[t * 3]], b = PX[TRI[t * 3 + 1]], c = PX[TRI[t * 3 + 2]], o = t * 9;
        pos[o] = a.x; pos[o + 1] = a.y; pos[o + 2] = a.z; pos[o + 3] = b.x; pos[o + 4] = b.y; pos[o + 5] = b.z; pos[o + 6] = c.x; pos[o + 7] = c.y; pos[o + 8] = c.z;
        fa.subVectors(b, a); fb.subVectors(c, a); fc.crossVectors(fa, fb).normalize();
        nor[o] = nor[o + 3] = nor[o + 6] = fc.x; nor[o + 1] = nor[o + 4] = nor[o + 7] = fc.y; nor[o + 2] = nor[o + 5] = nor[o + 8] = fc.z;
      }
      posAttr.needsUpdate = true; norAttr.needsUpdate = true;
    }
    /** Where a cord from a (in the room) to b crosses the door's mouth, kept off its lip and the boards. */
    function lip(a, b, out) {
      const u = b.z > a.z + 1e-4 ? clamp01((0.02 - a.z) / (b.z - a.z)) : 1;
      out.lerpVectors(a, b, u);
      const f = kit.fold, xl = Math.max(-w2 + 0.08, f && f.x1 - f.x0 > 1e-4 ? f.x1 + 0.06 : -w2);
      out.x = Math.max(xl, Math.min(w2 - 0.08, out.x)); out.y = Math.max(-h2 + 0.05, Math.min(h2 - 0.08, out.y));
      return out;
    }

    // ------------------------------------------------------------------ state
    const follow = kit.follow({ hold: 0.45, cut: 0.75, rate: 1.1 });
    let woke = null, lastWoke = null, prevT = -1, prevSettle = -1, probe = {};
    const flapAt = (t) => script.get('flap', Math.min(t, PFc)) * K.flapK;
    const hF = V(), hU = V(), hR = V(), aim = V(), camL = V(), PH = V(), qH = Q(), qJ = Q(), qE = Q(), m4 = new THREE.Matrix4(), v1 = V(), v2 = V(), v3 = V(), pole = V();
    const Mp = V(), A = V(), toE = V(), headTip = V();
    const LC = RC + 0.004;
    const AXX = V(1, 0, 0);

    const MAXTURN = 1.0;      // the head never turns further than this from the neck it is on
    function headFrame(Wk, S) {
      hF.copy(neck.tEnd); hU.copy(neck.nEnd);
      PH.copy(DN[NN - 1]);
      if (K.look > 0) {
        if (Wk) aim.set(Wk.yaw * 0.7, 0.12 + Wk.pitch * 0.5, 1).normalize();
        else { root.worldToLocal(camL.copy(stage.cam.pos)); aim.subVectors(camL, PH).normalize(); }
        v1.crossVectors(v2.set(0, 1, 0), aim).normalize();                       // the aim's own right
        aim.multiplyScalar(Math.cos(1.05)).addScaledVector(v1, -Math.sin(1.05));   // turned so the right cheek faces the aim
        // woken, the aim can be nearly opposite the neck's end, where a straight mix swings the whole turn in two frames: turn at an even rate
        const th = Wk ? Math.acos(Math.max(-1, Math.min(1, hF.dot(aim)))) : 0, s0 = Math.sin(th);
        if (s0 > 1e-3) hF.multiplyScalar(Math.sin((1 - K.look) * th) / s0).addScaledVector(aim, Math.sin(K.look * th) / s0).normalize();
        else hF.lerp(aim, K.look).normalize();
        hU.lerp(v2.set(0, 1, 0), K.look * 0.8);
        const c = Math.max(-1, Math.min(1, hF.dot(neck.tEnd))), ang = Math.acos(c);
        const mt = MAXTURN + 0.5 * K.wl;
        if (ang > mt) {
          const f = mt / ang, sn = Math.sin(ang);
          hF.multiplyScalar(Math.sin(f * ang) / sn).addScaledVector(neck.tEnd, Math.sin((1 - f) * ang) / sn).normalize();
        }
      }
      const over = ss(0.45, -0.35, hU.y);      // the neck's own up has turned over: the head rights itself on it
      if (over > 0) { v2.set(0, 1, 0).addScaledVector(hF, -hF.y); if (v2.lengthSq() > 0.02) hU.lerp(v2.normalize(), over); }
      hU.addScaledVector(hF, -hU.dot(hF)).normalize();
      hR.crossVectors(hU, hF);
      qH.setFromRotationMatrix(m4.makeBasis(hR, hU, hF));
      const SH = S * HS;
      skull.place(PH, qH, SH);
      const live = K.k > 0 ? 1 - K.k : 1;
      const jawA = 0.11 + 0.62 * K.jaw + (K.jaw > 0.5 && live > 0 && !K.still ? 0.05 * Math.sin(K.ct * 9.5) * live : 0) + 0.06 * K.wl;
      qJ.copy(qH).multiply(qE.setFromAxisAngle(AXX, jawA));
      jawS.place(v1.copy(JAW_AT).multiplyScalar(SH).applyQuaternion(qH).add(PH), qJ, SH);
    }
    const ho = V(), hp = V();
    /** If the head or jaw is in the hull, or nearer than `margin`, the move that takes it out is left in v1. */
    function headOff(margin) {
      hq.copy(K.q).conjugate(); ho.set(0, 0, 0);
      const iS = 1 / K.S, pl = hull.planes;
      let moved = false;
      for (let it = 0; it < 3; it++) {
        let need = 0, nf = 0;
        for (const sh of HEADSH) for (let k = 0; k < sh.idx.length; k++) {
          hp.copy(PX[sh.idx[k]]).sub(K.P).applyQuaternion(hq).multiplyScalar(iS).add(ho);
          let best = -1e9, bi = 0;
          for (let f = 0; f < pl.length; f++) { const v = pl[f].n.dot(hp) - pl[f].d; if (v > best) { best = v; bi = f; } }
          if (margin - best > need) { need = margin - best; nf = bi; }
        }
        if (need <= 1e-6) break;
        ho.addScaledVector(pl[nf].n, need); moved = true;
      }
      if (moved) v1.copy(ho).multiplyScalar(K.S).applyQuaternion(K.q);
      return moved;
    }

    function update(s) {
      const staticPose = s.phase === 'static';
      const fs = staticPose ? 0 : (s.fromStatic || 0);
      const settle = staticPose ? 1 : (s.settle || 0);
      if (staticPose && !woke) lastWoke = null;
      const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs, t: lastWoke.t } : null);
      const t = staticPose ? PRESENT + SETTLE : s.t;
      const ct = staticPose ? PFc + SETTLE : (frozen ? frozen(t) : t);
      const perform = !staticPose && !woke;
      now = t;
      if (!staticPose) {
        stage.view();
        gMax = Math.max(1, Math.min(SIZE, stage.maxScale(HANG, 0.7)) * stage.fitView(HANG, 0.7 * SIZE));
      }
      kin(ct, K, Wk);
      K.ct = ct; K.still = staticPose;
      const S = K.S, live = staticPose ? 0 : 1 - K.k;
      writePose(K, XK);
      const kinK = staticPose || woke ? 1 : Math.max(fs, ss(0.5, 0.92, settle));
      if (perform && kinK < 1) { sim.advance(ct, pose, drive, collide); kin(ct, K, Wk); }
      for (let i = 0; i < NP; i++) {
        const p = i < NN ? DN[i] : DT[i - NN];
        p.set(XK[i * 3], XK[i * 3 + 1], XK[i * 3 + 2]);
        if (kinK < 1) p.lerp(v1.set(sim.x[i * 3], sim.x[i * 3 + 1], sim.x[i * 3 + 2]), 1 - kinK);
      }

      // the tail cannot double back on itself: it is paper, so no joint bends far and its root stays astern, the rest of it carried round
      for (let i = 1; i < TN; i++) {
        let cr = CR, sr = SR;
        if (i > 1) tA.subVectors(DT[i - 1], DT[i - 2]);
        else {
          // astern, and turned off the tied leg's line where the leg is drawn across it
          tA.copy(K.fwd).negate();
          const lg = legs[0]; tE.subVectors(lg.ankle, lg.hip);
          if (K.pull > 0 && tE.lengthSq() > 1e-8) {
            tE.normalize(); const c0 = tA.dot(tE);
            if (c0 > CL) {
              tB.copy(tA).addScaledVector(tE, -c0); if (tB.lengthSq() < 1e-8) tB.copy(K.up).addScaledVector(tE, -K.up.dot(tE)); tB.normalize();
              tX.copy(tE).multiplyScalar(CL).addScaledVector(tB, SL); tA.lerp(tX, K.pull).normalize();
            }
            const cone = Math.min(0.75, Math.max(0.3, Math.acos(Math.max(-1, Math.min(1, tA.dot(tE)))) - 0.5));
            cr = Math.cos(cone); sr = Math.sin(cone);
          }
        }
        tB.subVectors(DT[i], DT[i - 1]);
        const l1 = tA.length(), l2 = tB.length();
        if (l1 < 1e-6 || l2 < 1e-6) continue;
        tA.multiplyScalar(1 / l1); tB.multiplyScalar(1 / l2);
        const c = tA.dot(tB), C40 = i > 1 ? CJ : cr, S40 = i > 1 ? SJ : sr;
        if (c >= C40) continue;
        tE.copy(tB).addScaledVector(tA, -c); if (tE.lengthSq() < 1e-8) tE.crossVectors(tA, K.up); tE.normalize();
        tB.copy(DT[i - 1]).addScaledVector(tA, C40 * l2).addScaledVector(tE, S40 * l2).sub(DT[i]);
        for (let j = i; j < TN; j++) DT[j].add(tB);
      }
      if (K.stern.z > 0.4) for (let i = 1; i < TN; i++) DT[i].z = Math.max(DT[i].z, tailR(i));
      kit.keepOutChain(DT, tailR, TN, { from: 1 });

      // ---- hull, strips, wings
      hull.place(K.P, K.q, S);
      drawTube(neck, DN, NN, PER, K.up, S, neckW, neckH);
      drawFan(wings[0], K, K.wopen, flapAt, ct);
      drawFan(wings[1], K, K.bopen, flapAt, ct - 0.05);

      // ---- the head: on the neck's end, turned to hold you in one eye; it is kept off the hull
      headFrame(Wk, S);
      if (headOff(0.016)) {
        const n1 = NN - 1;
        DN[n1].add(v1); DN[n1 - 1].addScaledVector(v1, 0.6); DN[n1 - 2].addScaledVector(v1, 0.25);
        drawTube(neck, DN, NN, PER, K.up, S, neckW, neckH);
        headFrame(Wk, S);
      }
      const SH = S * HS;
      for (const sl of slats) {
        const th = 0.07 + 1.12 * sm(clamp01(K.slat * 1.5 - 0.25 * sl.k)) + (K.slat > 0.6 && live > 0 ? 0.05 * Math.sin(ct * 3.1 + sl.k * 1.7 + sl.sd) : 0);
        v3.copy(sl.back).multiplyScalar(Math.cos(th)).addScaledVector(sl.outN, Math.sin(th)).multiplyScalar(SLAT_L);
        PX[sl.ix[0]].copy(sl.hT).multiplyScalar(SH).applyQuaternion(qH).add(PH);
        PX[sl.ix[1]].copy(sl.hB).multiplyScalar(SH).applyQuaternion(qH).add(PH);
        PX[sl.ix[2]].copy(sl.hT).add(v3).multiplyScalar(SH).applyQuaternion(qH).add(PH);
        PX[sl.ix[3]].copy(sl.hB).add(v3).multiplyScalar(SH).applyQuaternion(qH).add(PH);
      }
      headTip.set(0, 0, HL).multiplyScalar(SH).applyQuaternion(qH).add(PH);
      if (eyes) for (let n = 0; n < 2; n++) {
        const e = eyes.at(n);
        e.place(v1.copy(EYE_AT[n]).multiplyScalar(SH).applyQuaternion(qH).add(PH), qE.copy(qH).multiply(EYE_Q[n]), EYE_R * SH);
        e.setLids(lerp(0.12, 1, clamp01(K.slat * 1.4)));
        if (Wk) e.setGaze((n ? 1 : -1) * 0.5 * K.wl + Wk.yaw * 0.3, Wk.pitch * 0.4);
        else if (K.look > 0.05 && !staticPose) e.aim(root.localToWorld(v2.copy(camL)), ct, { micro: 0.6 * live });
        else e.setGaze(0, 0);
        e.setPupil(0.35 + 0.4 * K.look);
      }

      // ---- the legs: folded under, then trailing; the tied one is the cord's when it comes taut
      for (let n = 0; n < 2; n++) {
        const lg = legs[n];
        lg.hip.copy(HIP[n]).multiplyScalar(S).applyQuaternion(K.q).add(K.P);
        const tr = K.legs, sw = live * 0.03 * Math.sin(ct * 2.3 + n * 2);
        v1.set(lg.sd * lerp(0.01, 0.02, tr), lerp(-0.07, -0.2, tr), lerp(-0.02, -0.16 + sw, tr)).multiplyScalar(S).applyQuaternion(K.q);
        if (tr > 0) v1.y -= 0.06 * S * tr;
        lg.ankle.copy(lg.hip).add(v1);
        if (n === 0 && K.pull > 0) {
          toE.subVectors(E0, lg.hip).normalize();
          lg.ankle.lerp(v2.copy(lg.hip).addScaledVector(toE, LEG * S * 0.9995), K.pull);
        }
        kit.keepOut(lg.ankle, 0.014 * S, 0);
        pole.copy(K.fwd).multiplyScalar(0.85).addScaledVector(K.up, -0.35).addScaledVector(K.right, lg.sd * 0.3);
        drawLeg(lg, S, pole, n === 0 ? 0.15 * (1 - K.pull) + 0.1 : 0.45 * tr);
        const ix = lg.ix;
        hullOut(PX[ix.K], 0.012); hullOut(PX[ix.A], 0.012);
        for (let k = 0; k < 2; k++) { hullOut(PX[ix.t[k]], 0.012); hullOut(PX[ix.s[k]], 0.012); }
        for (let k = 0; k < 3; k++) { hullOut(PX[ix.toe[k][0]], 0.012); hullOut(PX[ix.toe[k][1]], 0.012); }
        lg.knee.copy(PX[ix.K]); lg.ankle.copy(PX[ix.A]);
      }

      // ---- the tail, drawn once the legs are placed: its pleats shut where there is no room for them, against the
      // panel and the door's frame and beside the tied leg
      for (let i = 0; i < TN; i++) {
        const p = DT[i], full = tailW(i / (TN - 1)) * S, lg = legs[0]; let a = full;
        if (i > 0) for (let h = 0; h < 2; h++) {
          const a0 = h ? lg.ankle : lg.hip;
          tA.subVectors(lg.knee, a0); const ll = tA.lengthSq(); if (ll < 1e-8) continue;
          tB.subVectors(p, a0); const u = clamp01(tB.dot(tA) / ll);
          a = Math.min(a, tB.addScaledVector(tA, -u).length() - 0.045 * S);
        }
        if (p.z > -0.05 && p.z < full + 0.03 && (Math.abs(p.x) > w2 - full - 0.02 || Math.abs(p.y) > h2 - full - 0.02)) a = Math.min(a, p.z - 0.03);
        TK[i] = Math.max(0.1, Math.min(1, a / full));
      }
      // and on the inside of a bend: a pleated strip cannot turn in its own plane at full width
      for (let i = 0; i < TN; i++) {
        TB[i] = 1;
        if (i === 0 || i === TN - 1) continue;
        tA.subVectors(DT[i], DT[i - 1]); tB.subVectors(DT[i + 1], DT[i]);
        const l = tA.length() * tB.length(); if (l < 1e-10) continue;
        TB[i] = 1 - 0.85 * ss(0.1, 0.3, Math.acos(Math.max(-1, Math.min(1, tA.dot(tB) / l))));
      }
      for (let i = 0; i < TN; i++) TK[i] = Math.max(0.1, TK[i] * Math.min(TB[i], lerp(1, TB[Math.max(0, i - 1)], 0.6), lerp(1, TB[Math.min(TN - 1, i + 1)], 0.6)));
      drawStrip(tail, DT, TN, TS / (TN - 1), K.up, S, tailWd, tailH);

      // ---- keep the paper out of the room's solids, write the mesh
      flush(staticPose || !kit.clear(K.P, 1.5 * S + K.nL));
      A.copy(PX[legs[0].ix.A]);

      // ---- contact: the crushed wing on the boards on the way out and back, the walls
      if (perform && s.dt > 0 && (ct < 2.3 || settle > 0.3)) {
        const wg = wings[1];
        for (let k = 1; k <= wg.n; k += 2) { v1.copy(wg.tips[k]); kit.keepOut(v1, 0.03 * S, 0.5); }
        v1.copy(PX[hull.idx[8]]); kit.keepOut(v1, 0.03 * S, 0.5);
      }

      // ---- the cord: ring, coil, the door's lip, the ankle
      if (cord) {
        E.copy(E0);
        lip(E, A, Mp);
        const span = E.distanceTo(Mp) + Mp.distanceTo(A), l1 = E.distanceTo(Mp);
        const slack = Math.max(0, LC - span), allow = Math.min(slack, 0.02 + 0.05 * span);
        const coil = slack - allow, turns = coil / (2 * Math.PI * COIL_R);
        E.y = -h2 + CORD_R + turns * 2.3 * CORD_R;
        const droop = Math.sqrt(3 * span * allow / 8) * 0.8;
        const total = coil + span, tautK = slack < 0.02 ? 1 : 0;
        const quiver = 0.012 * S * tautK * live * Math.sin(24 * ct);
        for (let k = 0; k <= CORD_N; k++) {
          const sA2 = (k / CORD_N) * total, p = cordPts[k];
          if (k === 0) { p.copy(ringP); continue; }
          if (sA2 < coil) {
            const th = (coil - sA2) / COIL_R;
            p.set(coilC.x + Math.sin(th) * COIL_R, -h2 + CORD_R + (sA2 / (2 * Math.PI * COIL_R)) * 2.3 * CORD_R, coilC.z + Math.cos(th) * COIL_R);
          } else {
            const d = sA2 - coil, u = span > 1e-6 ? d / span : 0;
            if (d < l1) p.lerpVectors(E, Mp, l1 > 1e-6 ? d / l1 : 0); else p.lerpVectors(Mp, A, (d - l1) / Math.max(1e-6, span - l1));
            p.y -= droop * 4 * u * (1 - u);
            p.x += quiver * Math.sin(Math.PI * u);
            if (k < CORD_N) kit.keepOut(p, CORD_R * 1.5, 0);
          }
        }
        kit.keepOutChain(cordPts, CORD_R * 1.5, CORD_N, { from: Math.min(CORD_N - 1, Math.max(1, Math.ceil(coil / total * CORD_N))) });
        cord.set(cordPts);
        cordRig.update(0);
        K.taut = tautK;
        // the ring answers the cord: jerked up as it comes taut, rattled while the beast strains
        if (perform && kit.interior && tautK && K.pull > 0.9 && s.dt > 0 && settle <= 0) kit.interior.touch(ringP, ct < T_TAUT + 0.15 ? 1 : 0.4, 0.02);
      }

      // ---- sound
      cueAt.body.copy(K.P); cueAt.head.copy(PH); cueAt.tail.copy(DT[TN - 1]); cueAt.ring.copy(ringP);
      cueAt.wingL.copy(wings[1].tips[4]); cueAt.wingR.copy(wings[0].tips[5]);
      if (perform && fs < 0.5) {
        if (prevT >= 0 && settle <= 0) script.cues(frozen ? frozen(prevT) : prevT, ct, say);
        const xK = (a) => prevSettle >= 0 && prevSettle < a && settle >= a;
        if (xK(0.04)) say('creak', { at: 'wingR', strength: 0.35, bulk: 0.4 });
        if (xK(0.2)) say('tick', { at: 'wingL', strength: 0.4, bulk: 0.2 });
        if (xK(0.4)) say('tick', { at: 'head', strength: 0.4, bulk: 0.25 });
        if (xK(0.62)) say('scrape', { at: 'body', strength: 0.3, bulk: 0.3 });
        if (xK(0.8)) say('tick', { at: 'head', strength: 0.35, bulk: 0.2 });
        if (xK(0.95)) say('thud', { at: 'body', strength: 0.3, bulk: 0.3 });
      }
      if (perform) { prevT = t; prevSettle = settle; }
      probe = { ct, S, gMax, k: K.k, kinK, nL: K.nL, px: K.P.x, py: K.P.y, pz: K.P.z, hx: headTip.x, hy: headTip.y, hz: headTip.z, taut: K.taut };
    }

    // ------------------------------------------------------------------ what the checks read
    const pt = (p, r) => [p.x, p.y, p.z, r];
    const part = (name, probeFn) => ({ name, group: 'beast', objects: [paper], probe: probeFn, frame: () => K.q.toArray() });
    root.userData.parts = [
      part('body', () => [pt(K.P, 0.12 * K.S), pt(K.collar, 0.05 * K.S), pt(K.stern, 0.04 * K.S)]),
      part('neck', () => [2, 5, 8, 11].map((i) => pt(DN[i], 0.05 * K.S))),
      part('head', () => [pt(PH, 0.1 * K.S), pt(headTip, 0.02 * K.S)]),
      part('tail', () => [2, 4, 6].map((i) => pt(DT[i], 0.04 * K.S))),
      part('wing right', () => [1, 4, 7].map((k) => pt(wings[0].tips[k], 0.02 * K.S))),
      part('wing left', () => [1, 3, 5].map((k) => pt(wings[1].tips[k], 0.02 * K.S))),
      part('leg tied', () => [pt(legs[0].knee, 0.02 * K.S), pt(legs[0].ankle, 0.02 * K.S)]),
      part('leg free', () => [pt(legs[1].knee, 0.02 * K.S), pt(legs[1].ankle, 0.02 * K.S)]),
      ...(cord ? [{ name: 'cord', group: 'beast', objects: [cordMesh], probe: () => [8, 24, 40, 52, 62].map((k) => pt(cordPts[k], CORD_R)) }] : []),
      ...(eyes ? [0, 1].flatMap((n) => eyes.at(n).parts(root, `eye ${n + 1}`).map((p) => ({ ...p, group: 'beast' }))) : []),
    ];
    root.userData.chains = () => {
      const S = K.S, collar = [K.P.x, K.P.y, K.P.z, 0.26 * S];
      return [
        { name: 'neck', pts: DN.map((p, i) => pt(p, neckW(i / (NN - 1)) * 0.6 * S)).concat([pt(headTip, 0.02 * S)]) },
        { name: 'tail', pts: DT.map((p) => pt(p, 0.02 * S)) },
        { name: 'leg tied', pts: [pt(legs[0].hip, 0.016 * S), pt(legs[0].knee, 0.016 * S), pt(legs[0].ankle, 0.016 * S)] },
        { name: 'leg free', pts: [pt(legs[1].hip, 0.016 * S), pt(legs[1].knee, 0.016 * S), pt(legs[1].ankle, 0.016 * S)] },
        { name: 'wing right lead', pts: wings[0].ix[wings[0].n].map((i) => pt(PX[i], 0.008 * S)) },
        { name: 'wing left lead', pts: wings[1].ix[wings[1].n].map((i) => pt(PX[i], 0.008 * S)) },
      ].map((c) => ({ ...c, collar })).concat(cord ? [{ name: 'cord', from: 0, pts: [34, 40, 46, 52, 57, 61].map((i) => pt(cordPts[i], CORD_R)) }] : []);
    };
    root.userData.probe = () => probe;
    /** The paper as the checks need it: triangle positions, the part each belongs to, and where parts are joined. */
    root.userData.paper = () => ({ pos, part: PARTOF, seg: SEG, names: PARTS, S: K.S,
      joints: [['hull', 'neck', pt(K.collar, 0.11 * K.S)], ['hull', 'tail', pt(K.stern, 0.09 * K.S)], ['neck', 'head', pt(PH, 0.17 * K.S)], ['neck', 'jaw', pt(PH, 0.17 * K.S)], ['neck', 'slats', pt(PH, 0.17 * K.S)], ['head', 'jaw', null],
        ['head', 'slats', null], ['hull', 'wing right', pt(v1.copy(SHOULDER[0]).multiplyScalar(K.S).applyQuaternion(K.q).add(K.P), 0.06 * K.S)],
        ['hull', 'wing left', pt(v1.copy(SHOULDER[1]).multiplyScalar(K.S).applyQuaternion(K.q).add(K.P), 0.06 * K.S)],
        ['hull', 'leg tied', pt(legs[0].hip, 0.07 * K.S)], ['hull', 'leg free', pt(legs[1].hip, 0.07 * K.S)]],
      eyes: eyes ? [0, 1].map((n) => pt(v1.copy(EYE_AT[n]).multiplyScalar(K.S * HS).applyQuaternion(qH).add(PH), EYE_R * K.S * HS)) : [] });

    const TURN_IN = 1.1;
    let hov = 0;
    const self = {
      root,
      update,
      look(s) {
        const a = follow.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        // The head comes right round to the pointer, further than the door's 0.35 s wake can carry it without the eyes
        // jumping (wake.mjs: 0.2 in one frame). So the turn keeps its own clock: the door's wake with its in-out cubic
        // undone, rising no faster than TURN_IN allows and falling with the door.
        const w = clamp01(s.wake), lin = w < 0.5 ? Math.cbrt(w / 4) : 1 - Math.cbrt((1 - w) / 4);
        hov = Math.min(lin, hov + (s.dt || 0) / TURN_IN);
        woke = { wake: hov, yaw: a.yaw, pitch: a.pitch, t: s.t, hover: true };
        try { update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
