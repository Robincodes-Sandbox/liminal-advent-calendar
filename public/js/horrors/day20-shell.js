/* The chipped shell shared by the two hatchlings. */
import { float, vec3, mix, smoothstep, attribute, positionGeometry, mx_noise_float } from 'three/tsl';
import { makeRig } from '../entities/rig.js';

const TAU = 2 * Math.PI;
const R = 0.2, H = 0.56, TH = 0.012, NC = 48;      // the egg: largest radius, height, shell thickness, columns
const CHIP_AT = [0, 7, 16, 23, 31, 40, 48];         // the girdle's six chips, by column

export function makeShell(kit, root, MAT) {
  const { THREE, PALETTE, lerp, blend, tint } = kit;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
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

  return { shellSkin, srig, bCup, bCap, CAP_C, chips, lowY, RIM_Y };
}
