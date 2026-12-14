/* Day 23, round 14: the seadevil's shape as plain numbers. No imports, so node can load it and check that
 * no part passes through another over the whole range the jaw and the teeth move in
 * (tools/d23-shape-check.mjs). docs/entities/day23.md has the anatomy and its sources.
 *
 * The frame: x to her left... (mirror symmetric, so only |x| matters), y up, z forward to the snout. The
 * origin is the middle of the jaw's hinge line, which runs along x. An angle "th" is an elevation about
 * that line: 0 straight ahead, positive up. The jaw opening by g turns everything on it from th to th - g.
 *
 * Head and body are one loft: a section at each z, top and bottom lines and a half width, with the skull's
 * ridges, the spine's knobs, the papillae and the skin's folds pushed out of it. In front of the hinge the
 * loft is cut by the palate's plane; the cut is the roof of the mouth.
 * The lower jaw is a shell about the hinge line (a U of bone with a pouch of skin under it), and the loose
 * skin of the throat is two more shells inside it, each turning a fraction of the gape: three surfaces
 * about one axis at separate radii, so they slide and cannot cross. Behind them the body's own throat is
 * kept inside the innermost one. */

export const DEG = Math.PI / 180;
export const ELEV = 53 * DEG;                 // the mouth's line when clenched
export const PAL = 54 * DEG;                  // the palate's plane
export const GAPE = 72 * DEG, AJAR = 14 * DEG, SHUT = 3 * DEG;
export const LJ = 0.235, WJ = 0.135;          // lower jaw: hinge to tip, half width at the hinge
export const LU = 0.212, WU = 0.113;          // upper lip, the same
export const Z0 = 0.128, Z1 = -0.505;         // the loft's ends
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const lerp = (a, b, f) => a + (b - a) * f;
const gauss = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const win = (z, a, b, e = 0.03) => sstep(a, a + e, z) * (1 - sstep(b - e, b, z));

/** A smooth curve through points (x, y): cubic Hermite, tangents by finite difference. */
function curve(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0]), n = P.length, m = [];
  for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; m.push((b[1] - a[1]) / (b[0] - a[0])); }
  return (x) => {
    if (x <= P[0][0]) return P[0][1];
    if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 1; while (P[i][0] < x) i++;
    const [x0, y0] = P[i - 1], [x1, y1] = P[i], h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i - 1] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i];
  };
}

/* ---- the loft ---- */
// the back's line: snout, forehead, the hump behind the skull, down to the tail stalk
export const top = curve([[0.128, 0.180], [0.075, 0.262], [0.02, 0.305], [-0.07, 0.325], [-0.19, 0.30], [-0.31, 0.235], [-0.41, 0.165], [-0.505, 0.120]]);
// how far below the section's widest line the palate cuts it: none at the snout, 0.6 of the way at the hinge
const cutK = (z) => -0.6 * (1 - sstep(0, 0.05, z));
const halfTall = (z) => (top(z) - z * Math.tan(PAL)) / (1 - cutK(z));
const B0 = top(0) - 2 * halfTall(0);
// the belly's line: the throat under the hinge (kept inside the gular shells), a notch, a slack hollow belly
export const bottom = curve([[0, B0], [-0.03, -0.098], [-0.058, -0.094], [-0.09, -0.063], [-0.112, -0.05], [-0.15, -0.086], [-0.21, -0.098], [-0.29, -0.068], [-0.38, 0.005], [-0.44, 0.055], [-0.505, 0.084]]);
const rimF = (xi) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(xi), 2.2)), 0.6);        // a jaw's U, seen from above
const rimInv = (f) => Math.pow(Math.max(0, 1 - Math.pow(clamp(f, 0, 1), 1 / 0.6)), 1 / 2.2);
/** Half the width of the upper lip where the palate crosses the section at z (z from 0 to the snout). */
export const lipHalf = (z) => WU * rimInv(z / Math.cos(PAL) / LU);
const wideBack = curve([[0, 1], [-0.08, 0.15], [-0.2, 0.135], [-0.32, 0.085], [-0.42, 0.04], [-0.505, 0.016]]);
const THROAT_R = 0.118, THROAT_W = 0.122;                        // the keel of the throat: inside gular2
const SE = 0.85;                                                // the section's squareness
const pear = (c) => 1 - 0.22 * Math.pow(Math.max(0, c), 1.5);   // narrower toward the back's keel
const W0 = WU / Math.pow(Math.sqrt(1 - 0.36), SE);              // the half width at the hinge
function section(z) {
  if (z > 0) {
    const k = cutK(z), hh = halfTall(z), yc = top(z) - hh;
    return { yc, hh, hw: lipHalf(z) / Math.pow(Math.sqrt(1 - k * k), SE) };
  }
  const t = top(z), b = bottom(z), w = wideBack(z);
  return { yc: (t + b) / 2, hh: (t - b) / 2, hw: z > -0.08 ? lerp(W0, 0.15, sstep(0, -0.08, z)) : w };
}
/** The floor a point of the loft may not go below: the palate in front of the hinge, the throat's wall just behind it. */
const floorAt = (z) => (z >= 0 ? z * Math.tan(PAL) : z > -0.03 ? z * 3.3 : -Infinity);

// what stands out of the skin, as a push outward from the section's middle
function relief(z, phi) {
  const a = Math.abs(phi > Math.PI ? phi - 2 * Math.PI : phi);  // 0 on the back's midline, pi on the belly's
  let r = 0;
  // the keel along the hump, and on it the spine's knobs from behind the skull to the tail stalk
  const knob = z < -0.1 ? Math.pow(Math.cos(Math.PI * (z + 0.1) / 0.042), 2) : 0;
  r += 0.012 * gauss(a, 0, 0.17) * win(z, -0.47, 0.03) * (0.5 + 0.9 * knob * sstep(-0.1, -0.16, z));
  // a brow ridge each side and the ridge of the preopercle behind the jaw's angle
  r += 0.013 * gauss(a, 0.66, 0.13) * gauss(z, 0.04, 0.05);
  r += 0.009 * gauss(a, 1.95, 0.22) * gauss(z, -0.05, 0.03);
  // the lateral line: a row of papillae along the flank, and a ring of them under the eye
  r += 0.006 * gauss(a, 1.35 - 0.5 * (z + 0.1), 0.05) * Math.pow(Math.max(0, Math.cos(2 * Math.PI * z / 0.031)), 3) * win(z, -0.45, -0.05);
  r += 0.005 * gauss(Math.hypot((a - 1.0) * 0.16, z - 0.03), 0.034, 0.008) * Math.pow(Math.max(0, Math.cos(9 * Math.atan2(z - 0.03, (a - 1.0) * 0.16))), 2);
  // loose skin: upright wrinkles down the flank behind the head, long folds under the belly
  // (no two alike: two slanted trains of unequal pitch, and a slow swell that deepens some and lets others go)
  const f1 = Math.sin(2 * Math.PI * z / 0.067 + 3.1 * Math.cos(1.7 * a) + 1.3 * Math.sin(31 * z));
  const f2 = Math.sin(2 * Math.PI * z / 0.039 + 2.2 * Math.sin(2.3 * a + 1) - 4 * a);
  const fold = (0.62 * f1 + 0.38 * f2) * (0.5 + 0.5 * Math.sin(19 * z + 2.6 * a + 0.7));
  r += 0.0075 * (fold > 0 ? Math.pow(fold, 0.8) : -0.45 * Math.pow(-fold, 1.5)) * win(z, -0.4, -0.06) * sstep(0.75, 1.4, a) * (1 - sstep(2.5, 2.9, a));
  r += 0.005 * Math.pow(Math.cos(5.5 * a), 2) * sstep(2.2, 2.7, a) * win(z, -0.36, -0.12);
  return r;
}
export const RELIEF_MAX = 0.03;

/** A point of the loft: z along the body, phi round the section from the back's midline (0) down her left
 *  side to the belly (pi) and up the right. out = [x, y, z, kind] (kind 0 hide, 0.5 the mouth's lining). */
export function bodyAt(z, phi, out = [0, 0, 0, 0]) {
  const { yc, hh, hw } = section(z), c = Math.cos(phi), s = Math.sin(phi);
  let x = hw * Math.sign(s) * Math.pow(Math.abs(s), SE) * pear(c), y = hh * c;
  const l = Math.hypot(x, y) || 1, r = relief(z, phi) * sstep(Z1, Z1 + 0.03, z) * (1 - sstep(Z0 - 0.04, Z0, z));
  x += (x / l) * r; y += (y / l) * r; y += yc;
  let kind = 0;
  const fl = floorAt(z);
  if (y < fl) {
    // the roof of the mouth, dished up into the head between the lips
    const lh = z > 0 ? lipHalf(z) : W0 * 0.82, e = clamp(1 - (x / Math.max(1e-4, lh)) ** 2, 0, 1);
    y = fl + 0.03 * e * (z > 0 ? Math.sin(Math.PI * clamp(z / 0.125, 0, 1)) : 0) ; kind = 0.5;
  }
  if (y < 0 && z < 0) {
    // the throat, where the gular shells cover it, is drawn in to a keel that fits inside the innermost
    const rho = Math.hypot(y, z), th = Math.atan2(y, z), lim = THROAT_W * rimInv(rho / THROAT_R);
    const k = sstep(-153 * DEG, -146 * DEG, th);
    if (Math.abs(x) > lim) x = Math.sign(x) * lerp(Math.abs(x), lim, k);
  }
  out[0] = x; out[1] = y; out[2] = z; out[3] = kind;
  return out;
}
/** Is a point inside the loft, grown by `margin`? The relief at the point's own place round the section is
 *  added to the section's reach both ways, so it errs outward by a little where the relief is steep. */
export function insideBody(x, y, z, margin = 0) {
  if (z > Z0 + margin || z < Z1 - margin) return false;
  const zc = clamp(z, Z1 + 1e-4, Z0 - 1e-4), { yc, hh, hw } = section(zc);
  if (y < floorAt(zc) - margin) return false;
  const c0 = clamp((y - yc) / hh, -1, 1), phi = Math.acos(c0);
  const r = relief(zc, phi) * sstep(Z1, Z1 + 0.03, zc) * (1 - sstep(Z0 - 0.04, Z0, zc)) + margin;
  const c = (y - yc) / (hh + r);
  if (Math.abs(c) >= 1) return false;
  return Math.abs(x) < hw * Math.pow(Math.sqrt(1 - c * c), SE) * pear(c) + r;
}
/** The loft's stations: close together over the snout and the throat's wall, even behind. */
export function stations() {
  const zs = [];
  for (let i = 0; i < 24; i++) zs.push(0.125 * (1 - i / 24));
  for (let i = 0; i <= 5; i++) zs.push(-0.006 * i);
  for (let i = 1; i <= 62; i++) zs.push(lerp(-0.03, -0.5, i / 62));
  return zs;
}
/** The loft as arrays: positions, kinds and triangles, with a point closing each end. */
export function bodyGeo(around = 64) {
  const zs = stations(), pos = [], kind = [], idx = [], p = [0, 0, 0, 0];
  for (const z of zs) for (let j = 0; j <= around; j++) { bodyAt(z, (j / around) * 2 * Math.PI, p); pos.push(p[0], p[1], p[2]); kind.push(p[3]); }
  const w = around + 1;
  for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < around; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const tip = pos.length / 3; pos.push(0, (top(Z0) + Z0 * Math.tan(PAL)) / 2, Z0); kind.push(0);
  for (let j = 0; j < around; j++) idx.push(tip, j + 1, j);
  const end = pos.length / 3; pos.push(0, (top(Z1) + bottom(Z1)) / 2, Z1); kind.push(0);
  const last = (zs.length - 1) * w;
  for (let j = 0; j < around; j++) idx.push(end, last + j, last + j + 1);
  return { pos, kind, idx };
}
/** A point on the skin and the way out of it there (by differences): for whatever is planted on her. */
export function plant(z, phi) {
  const p = bodyAt(z, phi), a = bodyAt(z + 0.004, phi), b = bodyAt(z, phi + 0.02);
  const u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(n[0], n[1], n[2]) || 1, { yc } = section(z);
  let sg = (n[0] * p[0] + n[1] * (p[1] - yc)) < 0 ? -1 : 1;
  return { p: [p[0], p[1], p[2]], n: [sg * n[0] / l, sg * n[1] / l, sg * n[2] / l] };
}

/* ---- the shells about the hinge ---- */
const TH_BACK = -70 * DEG;
/** The lower jaw's outer radius at x = 0: t 0 at the rim, 1 at its back edge. A thick lip of bone at the
 *  rim, a chin that swells under it, then drawn in toward the throat. */
const jawR = (t) => lerp(LJ * (1 + 0.05 * Math.sin(Math.PI * Math.pow(t, 0.8))), 0.17, sstep(0.35, 1, t)) + 0.005 * (1 - sstep(0, 0.07, t));
const jawThick = (t) => lerp(0.012, 0.004, t);
export const SHELLS = {
  // name: the bone's share of the gape, elevation range when clenched (front, back), half width, radii
  jaw: { share: 1, th0: ELEV, th1: TH_BACK, W: WJ, outer: jawR, inner: (t) => jawR(t) - jawThick(t) - 0.005 * (1 - sstep(0, 0.07, t)) },
  gular1: { share: 2 / 3, th0: -58 * DEG, th1: -96 * DEG, W: 0.130, outer: () => 0.150, inner: () => 0.147 },
  gular2: { share: 1 / 3, th0: -88 * DEG, th1: -118 * DEG, W: 0.125, outer: () => 0.130, inner: () => 0.127 },
};
/** A point of a shell: lam from -pi/2 to pi/2 across it (pole to pole along the hinge), t 0 to 1 front to
 *  back, `which` 'outer' or 'inner'. The outer face of the jaw is fluted: pleats of skin under the bone. */
export function shellAt(name, lam, t, which = 'outer', out = [0, 0, 0]) {
  const sh = SHELLS[name], xi = Math.sin(lam), th = lerp(sh.th0, sh.th1, t);
  let R = sh[which](t);
  if (which === 'outer') R *= 1 + (name === 'jaw' ? 0.022 : 0.012) * Math.pow(Math.cos(lam * 8), 2) * Math.sin(Math.PI * sstep(name === 'jaw' ? 0.12 : 0, 1, t)) * Math.cos(lam);
  const rho = R * rimF(xi);
  out[0] = sh.W * xi; out[1] = rho * Math.sin(th); out[2] = rho * Math.cos(th);
  return out;
}
/** The least a shell's inner face stands from the hinge line at x and (clenched) elevation th; null outside it. */
function shellInner(name, x, th) {
  const sh = SHELLS[name];
  if (Math.abs(x) >= sh.W || th > sh.th0 || th < sh.th1) return null;
  return sh.inner((sh.th0 - th) / (sh.th0 - sh.th1)) * rimF(x / sh.W);
}
function shellOuter(name, x, th) {
  const sh = SHELLS[name];
  if (Math.abs(x) >= sh.W || th > sh.th0 || th < sh.th1) return null;
  return sh.outer((sh.th0 - th) / (sh.th0 - sh.th1)) * 1.022 * rimF(x / sh.W);
}

/* ---- the teeth ---- */
const RIM_LOW = LJ - 0.004;                   // where the lower teeth stand on the jaw's lip
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// (place across the jaw as a share of its half width, length): uneven, the longest beside the middle
const LOWER = [[0.09, 0.045], [0.25, 0.105], [0.40, 0.068], [0.53, 0.11], [0.65, 0.05], [0.74, 0.074], [0.82, 0.036], [0.89, 0.028]];
const UPPER = [[0.1, 0.034], [0.24, 0.06], [0.38, 0.04], [0.5, 0.055], [0.62, 0.03], [0.72, 0.045], [0.81, 0.025], [0.89, 0.03], [0.95, 0.018]];
/** Every tooth: { lower, p (its root, in the jaw's frame when clenched or the body's), a (its axis), w (the
 *  way it leans and folds: into the mouth), len, r }. */
export function teeth() {
  const out = [];
  const one = (lower, xi, len, sd, i) => {
    // the two sides are not a mirror: lengths and places differ a little
    const jit = Math.sin(12.9898 * (i + 1) * (sd > 0 ? 1.7 : 1) + (lower ? 0 : 4.1));
    xi = clamp(xi + 0.018 * jit, 0.05, 0.96); len *= 1 + 0.16 * jit * (sd > 0 ? 1 : -0.7);
    const E = lower ? ELEV : PAL, L = lower ? RIM_LOW : LU * 0.985, W = lower ? WJ : WU, x = sd * W * xi;
    const rho = L * rimF(xi), p = [x, rho * Math.sin(E), rho * Math.cos(E)];
    // along the rim, and from the rim toward the middle of the mouth, in the mouth's plane
    const d = 1e-3, r2 = L * rimF(xi + d * sd * Math.sign(x || 1)), T = norm([sd * W * d * Math.sign(x || 1) * sd, (r2 - rho) * Math.sin(E), (r2 - rho) * Math.cos(E)]);
    const nm = lower ? [0, Math.cos(E), -Math.sin(E)] : [0, -Math.cos(E), Math.sin(E)];
    let inw = cross(nm, T); if (inw[0] * x > 0 || (Math.abs(x) < 1e-6 && inw[2] > 0)) inw = inw.map((v) => -v);
    // the axis: out of the mouth's plane, tilted (lower: forward, to clear the snout; upper: back, into the
    // mouth), and the lower ones a little outward
    const psi = lower ? E + Math.PI / 2 - 23 * DEG * (1 - 0.5 * xi) : E - Math.PI / 2 - 25 * DEG;
    let a = [lower ? sd * (0.1 + 0.3 * xi) : -sd * 0.1 * xi, Math.sin(psi), Math.cos(psi)]; a = norm(a);
    const k = dot(inw, a); const w = norm([inw[0] - k * a[0], inw[1] - k * a[1], inw[2] - k * a[2]]);
    out.push({ lower, sd, xi, p, a, w, len, r: 0.003 + 0.048 * len, curl: lower ? 0.1 : CURL });
  };
  for (const sd of [-1, 1]) { LOWER.forEach(([xi, len], i) => one(true, xi, len, sd, i)); UPPER.forEach(([xi, len], i) => one(false, xi, len, sd, i)); }
  return out;
}
export const CURL = 0.2;                       // how far a tooth's tip bends inward, as a share of its length
/** A point a share u along a tooth folded inward by f (radians), in the tooth's parent frame. */
export function toothAt(t, u, f, out = [0, 0, 0]) {
  const cf = Math.cos(f), sf = Math.sin(f), s = u * t.len, b = t.curl * t.len * u * u;
  for (let k = 0; k < 3; k++) out[k] = t.p[k] + (t.a[k] * cf + t.w[k] * sf) * s + (t.w[k] * cf - t.a[k] * sf) * b;
  return out;
}
/** How far the lower teeth may fold at gape g without touching the snout: none until the jaw has dropped. */
export const lowerFold = (g) => sstep(22 * DEG, 40 * DEG, g);

/* ---- the check ---- */
const turn = (p, g, out = [0, 0, 0]) => { const c = Math.cos(g), s = Math.sin(g); out[0] = p[0]; out[1] = p[1] * c - p[2] * s; out[2] = p[1] * s + p[2] * c; return out; };
function segDist(p1, q1, p2, q2) {             // closest distance between two segments, and where
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]], d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]], r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b;
  let s = den > 1e-12 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  return { d: Math.hypot(r[0] + d1[0] * s - d2[0] * t, r[1] + d1[1] * s - d2[1] * t, r[2] + d1[2] * s - d2[2] * t), s, t };
}
/** Run every part against every other over the gapes and folds the performance uses. Returns the least
 *  clearance found for each pairing (negative: one passes through the other) and how many samples failed. */
export function check({ gapes = 36, folds = [0, 0.3, 0.6, 0.9], upperFoldMax = 0.75, lowerFoldMax = 0.6 } = {}) {
  const T = teeth(), res = { lowerVsBody: Infinity, upperVsRoof: Infinity, upperVsJaw: Infinity, toothVsTooth: Infinity, bodyVsShells: Infinity, shellVsShell: Infinity, fails: 0, worst: [], at: {} };
  const seen = {};
  const note = (key, v, what) => {
    if (v < res[key]) { res[key] = v; res.at[key] = what; }
    if (v < 0) { res.fails++; const k = key + what.replace(/ u [\d.]+$/, ''); if (!seen[k] && res.worst.length < 40) { seen[k] = 1; res.worst.push(`${key} ${v.toFixed(4)} ${what}`); } }
  };
  const body = bodyGeo(48), a = [0, 0, 0], b = [0, 0, 0], q = [0, 0, 0];
  const N = 6;
  for (let gi = 0; gi <= gapes; gi++) {
    const g = lerp(SHUT, GAPE, gi / gapes);
    for (const fk of folds) {
      const fl = fk * lowerFoldMax * lowerFold(g), fu = fk * upperFoldMax;
      const pts = T.map((t) => { const P = []; for (let i = 0; i <= N; i++) { toothAt(t, i / N, t.lower ? fl : fu, a); P.push(t.lower ? turn(a, g, [0, 0, 0]) : a.slice()); } return P; });
      T.forEach((t, ti) => {
        for (let i = 1; i <= N; i++) {
          const u = i / N, r = t.r * (1 - 0.9 * u), p = pts[ti][i];
          if (t.lower) {
            // a lower tooth and the head: step the margin up until it is inside, to get a clearance
            let cl = 0.03; for (const m of [-0.02, -0.012, -0.008, -0.004, -0.002, 0, 0.002, 0.004, 0.008, 0.015, 0.03]) if (insideBody(p[0], p[1], p[2], m + r)) { cl = m - 0.002; break; }
            note('lowerVsBody', cl, `gape ${(g / DEG).toFixed(0)} fold ${fk} tooth x ${t.p[0].toFixed(3)} u ${u.toFixed(2)}`);
          } else {
            // an upper tooth and the lower jaw: in the jaw's frame it must be above the rim or inside the inner face
            turn(p, -g, q);
            const th = Math.atan2(q[1], q[2]), rho = Math.hypot(q[1], q[2]), inn = shellInner('jaw', q[0], th);
            if (inn !== null) note('upperVsJaw', inn - rho - r, `gape ${(g / DEG).toFixed(0)} fold ${fk} tooth x ${t.p[0].toFixed(3)} u ${u.toFixed(2)}`);
            else if (th <= ELEV && th >= TH_BACK) note('upperVsJaw', -0.01, `outside the jaw's width: gape ${(g / DEG).toFixed(0)} tooth x ${t.p[0].toFixed(3)}`);
            // and folded back it must stay under the roof of the mouth
            if (i >= 2) { let cl = 0.02; for (const m of [-0.008, -0.004, -0.002, 0, 0.002, 0.004, 0.008, 0.02]) if (insideBody(p[0], p[1], p[2], m + r)) { cl = m - 0.002; break; } note('upperVsRoof', cl, `fold ${fk} tooth x ${t.p[0].toFixed(3)} u ${u.toFixed(2)}`); }
          }
        }
      });
      // tooth against tooth: every lower against every upper, and neighbours in a row
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
        if (T[i].lower === T[j].lower && (T[i].sd !== T[j].sd || Math.abs(T[i].xi - T[j].xi) > 0.3)) continue;
        for (let s1 = 0; s1 < N; s1 += 2) for (let s2 = 0; s2 < N; s2 += 2) {
          const A0 = pts[i][s1], A1 = pts[i][Math.min(N, s1 + 2)], B0 = pts[j][s2], B1 = pts[j][Math.min(N, s2 + 2)];
          const sd = segDist(A0, A1, B0, B1), ua = (s1 + 2 * sd.s) / N, ub = (s2 + 2 * sd.t) / N;
          note('toothVsTooth', sd.d - T[i].r * (1 - 0.9 * ua) - T[j].r * (1 - 0.9 * ub), `gape ${(g / DEG).toFixed(0)} fold ${fk} x ${T[i].p[0].toFixed(3)} ${T[i].lower ? 'lower' : 'upper'} and ${T[j].p[0].toFixed(3)} ${T[j].lower ? 'lower' : 'upper'}`);
        }
      }
    }
    // the body's skin and each shell: wherever a shell covers a point of the body, the point is inside it
    for (let v = 0; v < body.pos.length; v += 3) {
      const x = body.pos[v], y = body.pos[v + 1], z = body.pos[v + 2], rho = Math.hypot(y, z), th = Math.atan2(y, z);
      for (const name in SHELLS) {
        const inn = shellInner(name, x, th + g * SHELLS[name].share);
        if (inn !== null) note('bodyVsShells', inn - rho, `gape ${(g / DEG).toFixed(0)} ${name} body at ${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}`);
      }
    }
    // shell inside shell: where two cover the same place, the inner one's outer face is inside the outer one's inner face
    const order = ['jaw', 'gular1', 'gular2'];
    for (let i = 0; i < 2; i++) for (let j = i + 1; j < 3; j++) for (let xi = -0.98; xi <= 0.981; xi += 0.07) for (let td = -150; td <= 60; td += 2) {
      const x = SHELLS[order[j]].W * xi, th = td * DEG;
      const o = shellOuter(order[j], x, th + g * SHELLS[order[j]].share), inn = shellInner(order[i], x, th + g * SHELLS[order[i]].share);
      if (o !== null && inn !== null) note('shellVsShell', inn - o, `gape ${(g / DEG).toFixed(0)} ${order[i]} over ${order[j]} at x ${x.toFixed(3)} th ${td}`);
    }
  }
  return res;
}

/* ---- where things are planted (z, phi), read by the module ---- */
export const AT = {
  stalk: [0.062, 0],                          // the illicium's groove, on the snout's midline
  eye: [0.03, 1.0],
  sphenotic: [-0.012, 0.52],
  preopercle: [-0.05, 1.95],
  pectoral: [-0.165, 2.02],
  gill: [-0.2, 2.05],
  male: [-0.255, Math.PI],
  tail: -0.455,                               // where the tail stalk's rod leaves the loft
  dorsal: [-0.215, -0.425, 17],                // from, to, how many rays
  anal: [-0.3, -0.43, 15],
};
/** Ellipsoids that hold the body and the jaw, for pushing the rays out: [cx, cy, cz, rx, ry, rz]. */
export const HULLS = [[0, 0.115, -0.15, 0.175, 0.235, 0.3], [0, 0.14, -0.38, 0.09, 0.11, 0.16], [0, 0.02, 0.06, 0.15, 0.2, 0.2]];
// an ellipsoid [cx, cy, cz, rx, ry, rz] that holds the front of the jaw through its whole swing and every tooth
// at every gape and fold: what hangs in front of the mouth (the lure, its filaments, the stalk) stays outside it
export const MOUTH = [0, 0.04, 0.08, 0.17, 0.25, 0.27];
