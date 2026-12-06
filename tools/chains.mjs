// Chain clearance: do door N's limbs (stalks, tentacles, fingers) ever pass into each other?
//   node tools/chains.mjs N [--url http://127.0.0.1:8747/] [--dt 0.0167] [--verbose]
//   (--verbose prints every frame closer than 4 mm, and every frame from CH_FROM to CH_TO when both are set)
// Opens door N in a headless browser and steps the director by hand, as tools/clip.mjs does, through the
// whole performance and settle, a pointer sweep that wakes the static form (doors.js wakeAt) and a replay
// (doors.js replay, the click on an open door), to the static form again. After every step it reads the
// horror's `root.userData.chains()` (docs/ENTITY-SYSTEM.md, "Chains against each other") and measures, for every pair of
// chains, the least clearance between their capsules: the distance between two segments' axes less the
// two radii there, and the same for each chain's head (a sphere at its tip) against the other chain. A
// contact inside the chains' `collar` (where they leave one body together: the two skins meet inside it and
// one of the two axes is in it there) is left out, and the parts of those two segments outside the collar
// are measured instead, by the same rule; a head's contact never is.
// A negative clearance is one limb inside another. Prints the least clearance per phase, the pair and the
// frame, and exits 1 if any falls below zero.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';

const args = process.argv.slice(2);
const day = +args[0];
if (!(day >= 1 && day <= 24)) { console.error('usage: node tools/chains.mjs N [--url base] [--dt s] [--verbose]'); process.exit(2); }
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const verbose = args.includes('--verbose');
const dt = +opt('--dt', 1 / 60);
const base = opt('--url', 'https://liminal-advent-calendar.projects.localhost/');

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.goto(`${base}?reset&all&still${process.env.MOTION_QUERY ? '&' + process.env.MOTION_QUERY : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });

const out = await page.evaluate(async ({ day, dt }) => {
  const A = window.__advent, dir = A.director;
  const step = dir.update;
  dir.update = () => {}; dir.gaze = () => null;
  await dir.open(day);
  const r = dir.runtimeFor(day), cav = r.kit.cavity;
  const ud = r.horror.root.userData;
  if (typeof ud.chains !== 'function') return { none: true };

  // closest points between segments p0-p1 and q0-q1 (Ericson, Real-Time Collision Detection, 5.1.9)
  function segSeg(p0, p1, q0, q1) {
    const d1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], d2 = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]];
    const rr = [p0[0] - q0[0], p0[1] - q0[1], p0[2] - q0[2]];
    const a = d1[0] * d1[0] + d1[1] * d1[1] + d1[2] * d1[2], e = d2[0] * d2[0] + d2[1] * d2[1] + d2[2] * d2[2];
    const f = d2[0] * rr[0] + d2[1] * rr[1] + d2[2] * rr[2];
    let s = 0, t = 0;
    if (a <= 1e-12 && e <= 1e-12) { s = t = 0; }
    else if (a <= 1e-12) { s = 0; t = Math.min(1, Math.max(0, f / e)); }
    else {
      const c = d1[0] * rr[0] + d1[1] * rr[1] + d1[2] * rr[2];
      if (e <= 1e-12) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
      else {
        const b = d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2], den = a * e - b * b;
        s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
      }
    }
    const x = rr[0] + d1[0] * s - d2[0] * t, y = rr[1] + d1[1] * s - d2[1] * t, z = rr[2] + d1[2] * s - d2[2] * t;
    return [Math.hypot(x, y, z), s, t];
  }
  function ptSeg(p, q0, q1) {
    const d = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    let t = L > 1e-12 ? ((p[0] - q0[0]) * d[0] + (p[1] - q0[1]) * d[1] + (p[2] - q0[2]) * d[2]) / L : 0;
    t = Math.min(1, Math.max(0, t));
    return [Math.hypot(p[0] - q0[0] - d[0] * t, p[1] - q0[1] - d[1] * t, p[2] - q0[2] - d[2] * t), t];
  }
  const lerp3 = (p, q, s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, p[2] + (q[2] - p[2]) * s];
  // a chain's `collar`: where it leaves a body together with others (a bud, a palm); a contact
  // with both points inside it is the body's business, not a clash
  // ([x, y, z, r] a sphere, [x, y, z, x2, y2, z2, r] a capsule)
  const inside = (c, p) => {
    const k = c.collar; if (!k) return false;
    const a = k.slice(0, 3), b = k.length > 4 ? k.slice(3, 6) : a, r = k[k.length - 1];
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
    const u = L > 1e-12 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1] + (p[2] - a[2]) * e[2]) / L)) : 0;
    return Math.hypot(p[0] - a[0] - e[0] * u, p[1] - a[1] - e[1] * u, p[2] - a[2] - e[2] * u) < r;
  };
  // the part of a segment outside its chain's collar, [lo, hi] along it, or null
  const clipOut = (c, p0, p1) => {
    const o0 = !inside(c, p0), o1 = !inside(c, p1);
    if (o0 === o1) return o0 ? [0, 1] : null;
    let lo = 0, hi = 1;
    for (let k = 0; k < 16; k++) { const mid = (lo + hi) / 2; if (!inside(c, lerp3(p0, p1, mid)) === o1) hi = mid; else lo = mid; }
    return o1 ? [hi, 1] : [0, lo];
  };
  // a contact is the body's when the two skins meet inside the collar (on the line between the axes' nearest
  // points, each radius from its own axis) and one of the two axes is inside it there too
  const meetsInside = (a, b, A0, A1, B0, B1, s, t) => {
    const P = lerp3(A0, A1, s), Q = lerp3(B0, B1, t), ra = A0[3] + (A1[3] - A0[3]) * s, rb = B0[3] + (B1[3] - B0[3]) * t;
    const f = ra + rb > 0 ? ra / (ra + rb) : 0.5, M = lerp3(P, Q, f);
    return inside(a, M) && inside(b, M) && (inside(a, P) || inside(b, Q));
  };
  function measure() {
    const C = ud.chains().filter((c) => c.pts.length > 1);
    let best = { gap: Infinity };
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j];
      for (let x = a.from || 0; x < a.pts.length - 1; x++) for (let y = b.from || 0; y < b.pts.length - 1; y++) {
        const A0 = a.pts[x], A1 = a.pts[x + 1], B0 = b.pts[y], B1 = b.pts[y + 1];
        let [d, s, t] = segSeg(A0, A1, B0, B1);
        // (the body's: the parts of the two segments outside the collar are measured instead, and left out in
        // turn if that contact is the body's too)
        if (meetsInside(a, b, A0, A1, B0, B1, s, t)) {
          const ra = clipOut(a, A0, A1), rb = clipOut(b, B0, B1);
          d = Infinity;
          if (ra) { const [e, u, v] = segSeg(lerp3(A0, A1, ra[0]), lerp3(A0, A1, ra[1]), B0, B1), uu = ra[0] + (ra[1] - ra[0]) * u; if (e < d && !meetsInside(a, b, A0, A1, B0, B1, uu, v)) [d, s, t] = [e, uu, v]; }
          if (rb) { const [e, u, v] = segSeg(A0, A1, lerp3(B0, B1, rb[0]), lerp3(B0, B1, rb[1])), vv = rb[0] + (rb[1] - rb[0]) * v; if (e < d && !meetsInside(a, b, A0, A1, B0, B1, u, vv)) [d, s, t] = [e, u, vv]; }
          if (d === Infinity) continue;
        }
        const g = d - (A0[3] + (A1[3] - A0[3]) * s) - (B0[3] + (B1[3] - B0[3]) * t);
        if (g < best.gap) best = { gap: g, a: a.name, b: b.name, at: `seg ${x}/${y}` };
      }
      for (const [h, o, ho] of [[a, b, 'head'], [b, a, 'head']]) {
        if (!h.head || !(h.head[3] > 0)) continue;
        for (let y = o.from || 0; y < o.pts.length - 1; y++) {
          const [d, t] = ptSeg(h.head, o.pts[y], o.pts[y + 1]);
          const g = d - h.head[3] - (o.pts[y][3] + (o.pts[y + 1][3] - o.pts[y][3]) * t);
          if (g < best.gap) best = { gap: g, a: h.name + ' ' + ho, b: o.name, at: `seg ${y}` };
        }
        if (o.head && o.head[3] > 0 && h === a) {
          const g = Math.hypot(h.head[0] - o.head[0], h.head[1] - o.head[1], h.head[2] - o.head[2]) - h.head[3] - o.head[3];
          if (g < best.gap) best = { gap: g, a: a.name + ' head', b: b.name + ' head', at: '' };
        }
      }
    }
    return best;
  }
  const frames = [];
  let n = 0;
  const record = (tag) => {
    const s = dir.state().find((x) => x.day === day);
    frames.push({ n, tag, t: s.t, ...measure() });
  };
  while (!r.frozen && n < 4000) { step(dt); n++; record(r.t < 0 ? 'fold' : r.phase); }
  const P = new A.camera.position.constructor();
  const path = [[-0.45, 0.1], [-0.3, 0.42], [0.2, 0.45], [0.45, 0], [0.3, -0.45], [-0.2, -0.4], [0, 0]];
  const T = 6.0;
  for (let k = 0; k * dt < T; k++) {
    const f = (k * dt / T) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), u = f - i;
    P.set((path[i][0] + (path[i + 1][0] - path[i][0]) * u) * cav.w, (path[i][1] + (path[i + 1][1] - path[i][1]) * u) * cav.h, 0);
    dir.wakeAt(day, P);
    step(dt); n++; record('awake');
  }
  // the replay is clicked while the form is still woken, as it is under a real pointer
  dir.replay(day);
  dir.wakeAt(day, null);
  let m = 0;
  while ((!r.frozen || m < 2) && m < 4000) { step(dt); n++; m++; record('replay ' + (r.t < 0 ? 'fold' : r.phase)); }
  return { frames };
}, { day, dt });

if (out.none) { console.log(`day ${day}: the horror exposes no root.userData.chains()`); await browser.close(); process.exit(2); }
const phase = (tag) => tag.replace(/^replay /, 'replay:').split(' ')[0];
const worst = new Map();
let under = 0;
for (const f of out.frames) {
  const k = phase(f.tag);
  if (!worst.has(k) || f.gap < worst.get(k).gap) worst.set(k, f);
  if (f.gap < 0) under++;
  if (verbose && (f.gap < 0.004 || (process.env.CH_FROM && f.n >= +process.env.CH_FROM && f.n <= +process.env.CH_TO))) console.log(`frame ${String(f.n).padStart(4)} ${f.tag.padEnd(16)} t=${f.t.toFixed(3).padStart(7)} clearance ${(f.gap * 1000).toFixed(2).padStart(7)} mm  ${f.a} / ${f.b} ${f.at}`);
}
console.log(`day ${day}: ${out.frames.length} frames, least clearance between chains (horror units x1000):`);
for (const [k, f] of worst) console.log(`  ${k.padEnd(16)} ${(f.gap * 1000).toFixed(2).padStart(7)}  frame ${f.n} t=${f.t.toFixed(3)}  ${f.a} / ${f.b} ${f.at}`);
const all = Math.min(...out.frames.map((f) => f.gap));
console.log(`  overall ${(all * 1000).toFixed(2)}; ${under} frame(s) with chains inside each other`);
if (errors.length) console.log(errors.join('\n'));
await browser.close();
process.exit(under ? 1 : 0);
