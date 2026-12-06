// Measures a horror's performance against the motion standards (docs/MOTION.md, "Standards").
//   node tools/motion/analyse.mjs data.json [--md report.md] [--json report.json]
// data.json is what the motion lab's sweep returns (tools/motion/run.mjs writes it): every part's probes
// ([x, y, z, radius] in horror units) on every frame at 60 fps. Distances are measured in pixels at the
// scene's framing (the door's camera, a 1280 x 800 window), so "still" means still on screen.
import fs from 'node:fs';

export const STILL = 0.02;   // px a part may move in a frame and still count as held
const H = 800, ASPECT = 1280 / 800;

/* ---- projection through the scene's camera ---- */
function projector(cam) {
  const P = cam.position, T = cam.target;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
  const f = norm(sub(T, P)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const k = (H / 2) / Math.tan((cam.fov * Math.PI) / 360);
  return (q) => { const d = sub(q, P), z = dot(d, f); return [(dot(d, r) / z) * k, (dot(d, u) / z) * k, z, k / z]; };
}

const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
function ranks(a) { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k) => { r[i] = k; }); return r; }
function spearman(a, b) {
  const ra = ranks(a), rb = ranks(b), ma = mean(ra), mb = mean(rb);
  let n = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { n += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; }
  return da && db ? n / Math.sqrt(da * db) : 0;
}
/** runs of true in a boolean list: [[start, length], ...] */
function runs(bits, from = 0, to = bits.length) {
  const out = [];
  let s = -1;
  for (let i = from; i < to; i++) {
    if (bits[i] && s < 0) s = i;
    if (!bits[i] && s >= 0) { out.push([s, i - s]); s = -1; }
  }
  if (s >= 0) out.push([s, to - s]);
  return out;
}
function segDist(a, b, c, d) {
  // 2D: shortest distance between segments ab and cd, and whether they cross
  const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const d1 = cr(c, d, a), d2 = cr(c, d, b), d3 = cr(a, b, c), d4 = cr(a, b, d);
  if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0))) return [0, true];
  const pd = (p, s0, s1) => {
    const vx = s1[0] - s0[0], vy = s1[1] - s0[1], l = vx * vx + vy * vy;
    const t = l ? Math.max(0, Math.min(1, ((p[0] - s0[0]) * vx + (p[1] - s0[1]) * vy) / l)) : 0;
    return Math.hypot(p[0] - s0[0] - t * vx, p[1] - s0[1] - t * vy);
  };
  return [Math.min(pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b)), false];
}

// Where two limbs (more than three probes each) are joined end to end, in root space: [end of A, end of B]
// as 0 (first probe) or 1 (last), or null. Joined is closer than their radii there, plus a hair.
function joint(P, Q) {
  if (P.length <= 3 || Q.length <= 3) return null;
  for (const ea of [0, P.length - 1]) for (const eb of [0, Q.length - 1]) {
    const p = P[ea], q = Q[eb];
    if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < p[3] + q[3] + 0.02) return [ea ? 1 : 0, eb ? 1 : 0];
  }
  return null;
}

// how many probes of limb P, counted from its joint end (je 0: its first probe), belong to the bunch at a
// joint with limb Q (joint end qe): at least half of P, then on for as long as each next probe is within
// 3 px, edge to edge, of Q no further out along Q than it is along P, up to three quarters of P
function bunched(P, je, Q, qe, pr, qr) {
  const n = P.length - 1, m = Q.length - 1, cap = (3 * n) >> 2;
  let h = n >> 1;
  for (; h < cap; h++) {
    const x = je === 0 ? h : n - h, reach = Math.min(m, Math.ceil(((h + 1) * m) / n));
    let gap = Infinity;
    for (let j = 0; j < reach; j++) {
      const y = qe === 0 ? j : m - j - 1;
      gap = Math.min(gap, segDist(P[x], P[x], Q[y], Q[y + 1])[0] - pr[x] * P[x][3] - qr[y] * Q[y][3]);
    }
    if (gap >= 3) break;
  }
  return h;
}

// whether a run of screen probes [x, y, depth, px per unit] from x0 to x1 is at least twice as long as it is wide
function span(L, x0, x1, radius) {
  let len = 0, w = 0;
  for (let x = x0; x < x1; x++) len += Math.hypot(L[x + 1][0] - L[x][0], L[x + 1][1] - L[x][1]);
  for (let x = x0; x <= x1; x++) w = Math.max(w, 2 * radius[x] * L[x][3]);
  return len >= 2 * w;
}

export function analyse(data) {
  const proj = projector(data.camera), N = data.frames, fps = data.fps;
  const present = [], settle = [];
  data.meta.forEach((m, i) => { if (i > 0 && m[1] === 'present') present.push(i); if (m[1] === 'settle') settle.push(i); });
  const P0 = present[0], P1 = present.at(-1) + 1;
  // screen positions per part, frame, probe: [x, y, depth, px per unit]
  const scr = data.probes.map((frames) => frames.map((f) => f.map((q) => proj(q))));
  const groups = data.groups || data.parts;
  // a wake the entity declares (root.userData.wake = { groups, at: [[t0, t1], ...] } in seconds of the
  // performance): limbs that hang from a body and are carried by its lurches. While the body lurches and they
  // settle after it they move as its wake, not as themselves, so counterpoint (S15) and neighbour variety
  // (V2, V3) are taken over the rest of the performance for parts in those groups; every other check counts
  // every frame. A decision per entity, so the report says how much was declared
  const wake = data.wake && data.wake.at && data.wake.at.length ? data.wake : null;
  const wakeGroups = new Set(wake ? wake.groups : []);
  const inWake = (k, i) => !!wake && wakeGroups.has(groups[k]) && !!data.meta[i] && wake.at.some(([a, b]) => data.meta[i][0] >= a && data.meta[i][0] < b);
  const wakeNote = wake ? ` (wake of ${wake.groups.join(', ')} declared: ${wake.at.reduce((s, [a, b]) => s + b - a, 0).toFixed(2)} s)` : '';
  // a contact the entity declares (root.userData.contact = { groups, band }): limbs of one organ that keep
  // out of each other by pushing (entities/chains.js). Two of them pressed together move each other, so where
  // neighbours of a declared group do the same thing at once while their skins are within `band` of each other
  // (over the label's half second), the push did it, not two choices: that V2 sample is not scored. A decision
  // per entity, so the report says how many samples it took out
  const contact = data.contact && data.contact.groups && data.contact.groups.length ? data.contact : null;
  const contactGroups = new Set(contact ? contact.groups : []);
  const parts = data.parts.map((name, k) => {
    const probes = data.probes[k][0].length;
    const disp = Array.from({ length: probes }, () => new Float64Array(N));
    for (let i = 1; i < N; i++) for (let j = 0; j < probes; j++) {
      const a = scr[k][i][j], b = scr[k][i - 1][j];
      disp[j][i] = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    // a part whose probes all have no thickness on a frame is not there (an eye not yet open, a drip
    // not yet welled up): it neither holds nor moves, and appearing is not a step
    const hidden = Uint8Array.from({ length: N }, (_, i) => data.probes[k][i].every((q) => q[3] < 0.004) ? 1 : 0);
    for (let i = 1; i < N; i++) if (hidden[i] || hidden[i - 1]) for (let j = 0; j < probes; j++) disp[j][i] = 0;
    const m = new Float64Array(N);
    for (let i = 1; i < N; i++) for (let j = 0; j < probes; j++) m[i] = Math.max(m[i], disp[j][i]);
    // the thickness of each probe where the part is thickest (a part that grows in is measured grown)
    const radius = data.probes[k].reduce((best, f) => (f.reduce((s, q) => s + q[3], 0) > best.reduce((s, x) => s + x, 0) ? f.map((q) => q[3]) : best), data.probes[k][0].map((q) => q[3]));
    return { name, k, probes, disp, m, hidden, radius };
  });
  const held = (p, i) => p.m[i] < STILL;
  // A point "holds" on a frame when it is still, or barely drifts against the steps either side of it:
  // a tip on twos riding a slowly heaving body holds on the in-between frames even though it is never
  // exactly still. Under a quarter of its mean speed over the 9 frames round it.
  const relHeld = (d) => {
    const out = new Uint8Array(N);
    for (let i = 1; i < N; i++) {
      let s = 0, n = 0;
      for (let k = Math.max(1, i - 4); k <= Math.min(N - 1, i + 4); k++) { s += d[k]; n++; }
      out[i] = d[i] < Math.max(STILL, 0.25 * (s / n)) ? 1 : 0;
    }
    return out;
  };
  for (const p of parts) p.rel = p.disp.map(relHeld);

  /* the dead stop: every part still on the same frame */
  const still = Array.from({ length: N }, (_, i) => i > 0 && parts.every((p) => held(p, i)));
  const stills = runs(still, P0, P1);
  const deadStops = stills.filter((r) => r[1] >= 6);
  const dead = new Set();
  const theDead = deadStops.length ? deadStops.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
  if (theDead) for (let i = theDead[0]; i < theDead[0] + theDead[1]; i++) dead.add(i);
  const otherStills = stills.filter((r) => r !== theDead);

  /* lulls: the whole creature barely moving, smoothed over 6 frames, against its own median */
  const E = Array.from({ length: N }, (_, i) => parts.reduce((s, p) => s + p.m[i], 0));
  const Es = E.map((_, i) => mean(E.slice(Math.max(0, i - 3), i + 3)));
  const Emed = median(present.map((i) => E[i]));
  const lulls = runs(Es.map((e, i) => e < 0.1 * Emed && !dead.has(i)), P0, P1).filter((r) => r[1] >= 12);

  /* per part: holds, onsets, snaps */
  for (const p of parts) {
    const hb = Array.from({ length: N }, (_, i) => i > 0 && held(p, i) && !dead.has(i) && !p.hidden[i]);
    p.holds = runs(hb, P0, P1).map((r) => r[1]);
    const shown = present.filter((i) => !p.hidden[i]);
    p.heldShare = shown.filter((i) => held(p, i)).length / Math.max(1, shown.length);
    p.longest = Math.max(0, ...p.holds);
    const tipRel = p.rel[p.probes - 1];
    p.onsets = present.filter((i) => !tipRel[i] && tipRel[i - 1]);
    const moving = present.filter((i) => !held(p, i)).map((i) => p.m[i]);
    p.medMove = median(moving);
    const thr = Math.max(8, 6 * p.medMove);
    const hits = present.filter((i) => p.m[i] > thr);
    p.snaps = hits.filter((i, n) => n === 0 || i - hits[n - 1] > 3);
    p.cls = p.heldShare < 0.1 ? 'smooth' : p.heldShare > 0.8 ? 'still' : p.heldShare >= 0.3 ? 'stepped' : 'mixed';
  }

  /* probe layers and mass: every probe of every limb (parts with more than 3 probes), root point excluded */
  // the one dead stop is allowed for, with the 0.15 s either side where the body comes to rest in it and
  // starts again, so it does not count against a point's smoothness
  const near = (i) => theDead && i >= theDead[0] - 9 && i < theDead[0] + theDead[1] + 9;
  const live = present.filter((i) => !near(i));
  const probeRows = [];
  for (const p of parts) {
    for (let j = 0; j < p.probes; j++) {
      if (p.probes > 3 && j === 0) continue;
      const mine = live.filter((i) => !p.hidden[i]), d = p.disp[j], R = p.rel[j];
      const h = mine.filter((i) => R[i]).length / Math.max(1, mine.length);
      const ons = present.filter((i) => !R[i] && R[i - 1]).length / (present.length / fps);
      // roughness: how much the velocity changes frame to frame against how fast it goes
      let acc = 0, sp = 0;
      for (const i of present) {
        if (i < 2) continue;
        const a = scr[p.k][i][j], b = scr[p.k][i - 1][j], c = scr[p.k][i - 2][j];
        acc += Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]); sp += d[i];
      }
      const steps = present.filter((i) => !R[i]).map((i) => d[i]);
      probeRows.push({ part: p.name, j, r: p.radius[j], limb: p.probes > 3, held: h, onsets: ons, rough: sp ? acc / sp : 0,
        cv: steps.length > 3 ? Math.sqrt(mean(steps.map((x) => (x - mean(steps)) ** 2))) / mean(steps) : 0,
        cls: h < 0.1 ? 'smooth' : h > 0.8 ? 'still' : h >= 0.3 ? 'stepped' : 'mixed' });
    }
  }
  const limbRows = probeRows.filter((r) => r.limb);
  const rhoOnsets = spearman(limbRows.map((r) => r.r), limbRows.map((r) => r.onsets));
  const rhoRough = spearman(limbRows.map((r) => r.r), limbRows.map((r) => r.rough));
  // a probe relative to the part's root, in the root's own frame where the part gives one (data.rootFrames: a finger
  // on its palm), so the palm turning is not read as every finger doing the same thing
  const relRoot = (p, i, j) => {
    const f = data.probes[p.k][i], q = data.rootFrames && data.rootFrames[p.k] && data.rootFrames[p.k][i];
    const v = [f[j][0] - f[0][0], f[j][1] - f[0][1], f[j][2] - f[0][2]];
    if (!q) return v;
    // rotate by the conjugate of q: v' = v + 2w(u x v) + 2u x (u x v), u = -q.xyz
    const ux = -q[0], uy = -q[1], uz = -q[2], w = q[3];
    const cx = uy * v[2] - uz * v[1], cy = uz * v[0] - ux * v[2], cz = ux * v[1] - uy * v[0];
    return [v[0] + 2 * (w * cx + uy * cz - uz * cy), v[1] + 2 * (w * cy + uz * cx - ux * cz), v[2] + 2 * (w * cz + ux * cy - uy * cx)];
  };
  // lag: the thick end follows the tip (speed envelopes, cross-correlated)
  // the velocity of a thick point (the third from the root) against the tip's, both smoothed over 9 frames,
  // cross-correlated as vectors: the shift that lines them up best is how late the thick end is
  // a part that gives its root's frame (a finger on its palm) is judged on its own bending: each probe's velocity
  // relative to its root, turned into the root's frame and scaled to pixels at the root's distance, so the palm
  // turning (which every finger rides rigidly) is not read as the finger having no follow-through
  const lags = parts.filter((p) => p.probes > 3).map((p) => {
    const rf = data.rootFrames && data.rootFrames[p.k];
    const vel = (j) => present.map((i) => {
      let x = 0, y = 0, z = 0, n = 0;
      for (let k = Math.max(1, i - 4); k <= Math.min(N - 1, i + 4); k++) {
        if (rf) { const a = relRoot(p, k, j), b = relRoot(p, k - 1, j), s = scr[p.k][k][0][3]; x += (a[0] - b[0]) * s; y += (a[1] - b[1]) * s; z += (a[2] - b[2]) * s; }
        else { x += scr[p.k][k][j][0] - scr[p.k][k - 1][j][0]; y += scr[p.k][k][j][1] - scr[p.k][k - 1][j][1]; }
        n++;
      }
      return [x / n, y / n, z / n];
    });
    const dot3 = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const tip = vel(p.probes - 1), thick = vel(Math.min(2, p.probes - 1));
    let best = 0, bestC = -Infinity;
    for (let L = -12; L <= 12; L++) {
      let c = 0;
      for (let i = 0; i < tip.length; i++) { const k = i + L; if (k >= 0 && k < thick.length) c += dot3(tip[i], thick[k]); }
      if (c > bestC) { bestC = c; best = L; }
    }
    // the same, a second at a time: a limb passes when most of its moving seconds show a travelling lag,
    // either way (tip first for a yank, base first for a reach); 0 or 1 frame is the limb moving rigidly
    let win = 0, trav = 0;
    for (let a = 0; a + 60 <= tip.length; a += 30) {
      let e1 = 0, e2 = 0;
      for (let i = a; i < a + 60; i++) { e1 += dot3(tip[i], tip[i]); e2 += dot3(thick[i], thick[i]); }
      if (e1 / 60 < 0.04 || e2 / 60 < 0.01) continue;
      let wb = 0, wc = -Infinity;
      for (let L = -8; L <= 8; L++) {
        let c = 0, n1 = 0, n2 = 0;
        for (let i = a; i < a + 60; i++) { const k = i + L; if (k < 0 || k >= thick.length) continue; c += dot3(tip[i], thick[k]); n1 += dot3(tip[i], tip[i]); n2 += dot3(thick[k], thick[k]); }
        c /= Math.sqrt(n1 * n2) || 1;
        if (c > wc) { wc = c; wb = L; }
      }
      win++;
      if (Math.abs(wb) >= 2 && Math.abs(wb) < 8) trav++;
    }
    return { part: p.name, lag: best, travelling: win ? +(trav / win).toFixed(2) : 0 };
  });

  /* stagger: parts starting a step on the same frame */
  const onsetSets = parts.map((p) => new Set(p.onsets));
  const steppers = parts.filter((p) => p.onsets.length >= 3);
  let jac = [], sync = 0;
  for (let a = 0; a < steppers.length; a++) for (let b = a + 1; b < steppers.length; b++) {
    const A = onsetSets[steppers[a].k], B = onsetSets[steppers[b].k];
    let both = 0; for (const x of A) if (B.has(x)) both++;
    jac.push(both / (A.size + B.size - both || 1));
  }
  for (const i of present) { const n = steppers.filter((p) => onsetSets[p.k].has(i)).length; if (steppers.length >= 3 && n > 0.6 * steppers.length) sync++; }

  /* depth and counterpoint: parts that overlap on screen, which is in front, who accents when */
  const accent = parts.map((p) => present.map((i) => p.m[i] > Math.max(0.5, 1.5 * p.medMove)));
  const pairStats = new Map();
  let crossFrames = 0, tangentFrames = 0;
  const crossPairs = {};   // which limbs cross, and in how many frames
  for (const i of present) {
    const lines = parts.map((p) => scr[p.k][i]);
    let crossed = false, tangent = false;
    for (let a = 0; a < parts.length; a++) for (let b = a + 1; b < parts.length; b++) {
      if (groups[a] === groups[b]) continue;   // one organ (an eye and its lids) is not a pair
      if (parts[a].hidden[i] || parts[b].hidden[i]) continue;
      const A = lines[a], B = lines[b];
      let [xa, xb] = [A.length > 3 ? 1 : 0, Math.max(1, A.length - 1)], [ya, yb] = [B.length > 3 ? 1 : 0, Math.max(1, B.length - 1)];
      // two limbs that grow from one point (a bouquet's stalks, a stem and the stalks on its end) meet
      // there by construction: the half of each next to the joint is not scored against the other
      const J = joint(data.probes[parts[a].k][i], data.probes[parts[b].k][i]);
      if (J) {
        // (and a bouquet's stalks leave the joint bunched: past the half, the stretch of each that still runs
        // within kissing distance of the other, unbroken from the joint, is part of the bunch too, up to three
        // quarters of the limb; two limbs that part and come back together are scored where they meet again)
        const ha = bunched(A, J[0], B, J[1], parts[a].radius, parts[b].radius), hb = bunched(B, J[1], A, J[0], parts[b].radius, parts[a].radius);
        if (J[0] === 0) xa = Math.max(xa, ha); else xb = Math.min(xb, A.length - 1 - ha);
        if (J[1] === 0) ya = Math.max(ya, hb); else yb = Math.min(yb, B.length - 1 - hb);
      }
      let dMin = Infinity, cross = false, rr = 0, za = 0, zb = 0;
      for (let x = xa; x < xb; x++) for (let y = ya; y < yb; y++) {
        const a0 = A[x], a1 = A.length > 1 ? A[x + 1] : A[x], b0 = B[y], b1 = B.length > 1 ? B[y + 1] : B[y];
        const [dd, c] = segDist(a0, a1, b0, b1);
        const r = parts[a].radius[x] * a0[3] + parts[b].radius[y] * b0[3];
        if (dd - r < dMin - rr) { dMin = dd; rr = r; za = (a0[2] + a1[2]) / 2; zb = (b0[2] + b1[2]) / 2; }
        if (c && A.length > 3 && B.length > 3) cross = true;
      }
      const overlap = dMin < rr;
      // a limb seen end on (its scored length on screen under twice its width) reads as a disc: it has no
      // edge to cross or kiss along, so it is not scored for either
      const edged = A.length > 3 && B.length > 3 && span(A, xa, xb, parts[a].radius) && span(B, ya, yb, parts[b].radius);
      if (cross && edged) { crossed = true; const ck = `${parts[a].name} x ${parts[b].name}`; (crossPairs[ck] ||= []).push(i); }
      else if (edged && dMin >= rr && dMin < rr + 3) tangent = true;   // edges kissing: within 3 px
      if (overlap && !inWake(a, i) && !inWake(b, i)) {
        const [front, back] = za < zb ? [a, b] : [b, a];
        const key = `${front}>${back}`;
        const s = pairStats.get(key) || { front, back, frames: 0, one: 0, either: 0, both: 0, at: new Set() };
        s.frames++; s.at.add(i - present[0]);
        const ix = i - present[0], fa = accent[front][ix], ba = accent[back][ix];
        if (fa || ba) s.either++;
        if (fa !== ba) s.one++;
        if (fa && ba) s.both++;
        pairStats.set(key, s);
      }
    }
    if (crossed) crossFrames++;
    if (tangent) tangentFrames++;
  }
  const pairs = [...pairStats.values()].filter((s) => s.frames >= 12 && s.either >= 4);
  const cpOne = pairs.reduce((s, p) => s + p.one, 0), cpEither = pairs.reduce((s, p) => s + p.either, 0);
  // front leads: in each overlapping pair, while they overlap, does the front part's accent come first more often than not?
  let leads = 0, leadPairs = 0;
  for (const s of pairs) {
    const F = accent[s.front], B = accent[s.back];
    let fFirst = 0, bFirst = 0;
    for (let i = 1; i < F.length; i++) {
      if (!s.at.has(i)) continue;
      if (F[i] && !F[i - 1]) { for (let k = 1; k <= 8; k++) { if (B[i + k] && !B[i + k - 1]) { fFirst++; break; } } }
      if (B[i] && !B[i - 1]) { for (let k = 1; k <= 8; k++) { if (F[i + k] && !F[i + k - 1]) { bFirst++; break; } } }
    }
    s.fFirst = fFirst; s.bFirst = bFirst;
    // one or two exchanges is a coincidence, not an order: a pair counts with three or more
    if (fFirst + bFirst >= 3) { leadPairs++; if (fFirst >= bFirst) leads++; }
  }

  /* contact and sound */
  const touchFrames = data.touches.filter((t, i) => t.length && data.meta[i][1] !== 'static').length;
  const touchMax = Math.max(0, ...data.touches.flat().map((t) => t[3]));
  const interiorFrames = data.interior.filter((n) => n > 0).length;
  // scrape is called every frame a part drags (the contract), so it is not counted as a cue here
  const cueFrames = data.cues.map((c) => c.filter((x) => x[0] !== 'scrape').length);
  const cueTotal = cueFrames.reduce((a, b) => a + b, 0);
  let busiest = 0;
  for (let i = 0; i < N; i++) busiest = Math.max(busiest, cueFrames.slice(i, i + fps).reduce((a, b) => a + b, 0));
  const allSnaps = parts.flatMap((p) => p.snaps.map((i) => ({ part: p.name, i })));
  const snapEvents = [...new Set(allSnaps.map((s) => s.i))].sort((a, b) => a - b).filter((i, n, a) => n === 0 || i - a[n - 1] > 3);
  const cuedSnaps = snapEvents.filter((i) => cueFrames.slice(Math.max(0, i - 2), i + 3).some((n) => n > 0)).length;

  /* settle: the withdrawal's own stills */
  const settleStill = runs(still, settle[0] ?? N, (settle.at(-1) ?? N - 2) + 1);

  /* smoothness (round 3): a well-made stop-motion is smooth in intent, each frame a chosen pose on an
     arc. Measured at the 30 fps an animator poses to, so on twos counts as smooth when the poses lie on
     an arc. Frames within 3 of a snap, and the dead stop, are left out: they are the accents. */
  const accentNear = new Set();
  for (const p of parts) for (const s0 of p.snaps) for (let k = -3; k <= 3; k++) accentNear.add(s0 + k);
  const quiet = live.filter((i) => !accentNear.has(i) && i - 2 >= P0 && i + 2 < P1);
  const roughs = [], flips = [];
  for (const p of parts) for (let j = 0; j < p.probes; j++) {
    if (p.probes > 3 && j === 0) continue;
    let acc = 0, sp = 0, mv = 0, fl = 0;
    for (const i of quiet) {
      if (p.hidden[i - 2] || p.hidden[i + 2]) continue;
      const a = scr[p.k][i - 2][j], b = scr[p.k][i][j], c = scr[p.k][i + 2][j];
      const ux = b[0] - a[0], uy = b[1] - a[1], wx = c[0] - b[0], wy = c[1] - b[1];
      const v = (Math.hypot(ux, uy) + Math.hypot(wx, wy)) / 2;
      acc += Math.hypot(wx - ux, wy - uy); sp += Math.max(v, 0.5);
      if (v > 0.5) { mv++; if (ux * wx + uy * wy < 0) fl++; }
    }
    roughs.push(acc / Math.max(1e-9, sp)); flips.push(mv ? fl / mv : 0);
  }

  /* variety (round 3): what each limb is doing, read from its shape in its own frame, every 6 frames
     over a 0.2 s window: reach or withdraw (the tip's distance from the root), curl or uncurl (bend,
     1 - chord over length), sweep (the tip travelling across the chord), flap (the tip's sideways
     motion reversing 3+ times in half a second), or rest. */
  const limbs = parts.filter((p) => p.probes > 3);
  const shape = (p, i) => {
    const f = data.probes[p.k][i]; let arc = 0;
    for (let j = 1; j < f.length; j++) arc += Math.hypot(f[j][0] - f[j - 1][0], f[j][1] - f[j - 1][1], f[j][2] - f[j - 1][2]);
    const r = f[0], t = f.at(-1), c = Math.hypot(t[0] - r[0], t[1] - r[1], t[2] - r[2]);
    return { arc: Math.max(arc, 1e-6), c, k: 1 - c / Math.max(arc, 1e-6), tip: t, root: r };
  };
  const W = 12, ACT = ['reach', 'withdraw', 'curl', 'uncurl', 'sweep', 'flap'];
  const label = (p, i) => {
    if (i - W < P0 || i >= P1 || p.hidden[i] || p.hidden[i - W]) return null;
    const A = shape(p, i - W), B = shape(p, i);
    const dc = (B.c - A.c) / B.arc, dk = B.k - A.k;
    const ra = relRoot(p, i - W, p.probes - 1), ch = relRoot(p, i, p.probes - 1), cl = Math.hypot(...ch) || 1;
    const dx = [ch[0] - ra[0], ch[1] - ra[1], ch[2] - ra[2]];
    const along = (dx[0] * ch[0] + dx[1] * ch[1] + dx[2] * ch[2]) / cl, across = Math.sqrt(Math.max(0, dx[0] ** 2 + dx[1] ** 2 + dx[2] ** 2 - along * along)) / B.arc;
    // flap: the tip's sideways velocity reverses 3+ times over 30 frames
    let rev = 0, prev = 0;
    for (let k = Math.max(P0 + 1, i - 30); k <= i; k++) {
      let d0, d1;
      if (data.rootFrames && data.rootFrames[p.k]) { const r1 = relRoot(p, k, p.probes - 1), r0 = relRoot(p, k - 1, p.probes - 1); d0 = r1[0] - r0[0]; d1 = r1[1] - r0[1]; }
      else { const s0 = shape(p, k - 1), s1 = shape(p, k); d0 = s1.tip[0] - s0.tip[0]; d1 = s1.tip[1] - s0.tip[1]; }
      const v = d0 * -ch[1] / cl + d1 * ch[0] / cl;
      if (Math.abs(v) > 2e-4) { const sg = Math.sign(v); if (prev && sg !== prev) rev++; prev = sg; }
    }
    const cand = [[dc, 'reach'], [-dc, 'withdraw'], [2 * dk, 'curl'], [-2 * dk, 'uncurl'], [across, 'sweep']];
    const [mag, name] = cand.reduce((a, b) => (b[0] > a[0] ? b : a));
    if (rev >= 3) return 'flap';
    // in the root's frame (z its back, the side a limb curls away from) a sweep towards the palm and one away
    // from it are two different things: a finger closing about its knuckle and a finger opening
    if (name === 'sweep' && data.rootFrames && data.rootFrames[p.k] && mag > 0.02) return dx[2] < 0 ? 'sweep' : 'sweepback';
    return mag > 0.02 ? name : 'rest';
  };
  const samples = present.filter((i) => (i - P0) % 6 === 0);
  const acts = limbs.map((p) => samples.map((i) => label(p, i)));
  const perSecond = [];
  for (let s0 = 0; s0 < samples.length; s0 += 10) {
    const set = new Set();
    for (const a of acts) for (const x of a.slice(s0, s0 + 10)) if (x && x !== 'rest') set.add(x);
    perSecond.push(set.size);
  }
  const allActs = new Set(acts.flat().filter((x) => x && x !== 'rest'));
  // neighbours: each limb and the limb whose tip sits nearest it on screen on average
  const tipAt = (p, i) => scr[p.k][i][p.probes - 1];
  const nb = limbs.map((p, a) => {
    let best = -1, bd = Infinity;
    limbs.forEach((q, b) => { if (b === a) return; let d = 0, n = 0; for (const i of samples) { if (p.hidden[i] || q.hidden[i]) continue; const u = tipAt(p, i), v = tipAt(q, i); d += Math.hypot(u[0] - v[0], u[1] - v[1]); n++; } if (n && d / n < bd) { bd = d / n; best = b; } });
    return best;
  });
  // (3D: the least gap between two parts' skins, probes as [x, y, z, r], segment to segment: Ericson,
  // Real-Time Collision Detection, 5.1.9)
  const skinGap = (p0, p1, q0, q1) => {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = q1[0] - q0[0], vy = q1[1] - q0[1], vz = q1[2] - q0[2];
    const rx = p0[0] - q0[0], ry = p0[1] - q0[1], rz = p0[2] - q0[2];
    const a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz, f = vx * rx + vy * ry + vz * rz;
    let s = 0, t = 0;
    if (a <= 1e-14 && e > 1e-14) t = Math.min(1, Math.max(0, f / e));
    else if (a > 1e-14) {
      const c = ux * rx + uy * ry + uz * rz;
      if (e <= 1e-14) s = Math.min(1, Math.max(0, -c / a));
      else {
        const b = ux * vx + uy * vy + uz * vz, den = a * e - b * b;
        s = den > 1e-14 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
      }
    }
    return Math.hypot(rx + ux * s - vx * t, ry + uy * s - vy * t, rz + uz * s - vz * t) - (p0[3] + (p1[3] - p0[3]) * s) - (q0[3] + (q1[3] - q0[3]) * t);
  };
  // (two limbs of a declared contact group pressed together at some frame of the half second up to i0)
  const pressed = (ka, kb, i0) => {
    if (!contact || groups[ka] !== groups[kb] || !contactGroups.has(groups[ka])) return false;
    for (let i = Math.max(P0, i0 - 30); i <= i0; i += 2) {
      const A = data.probes[ka][i], B = data.probes[kb][i];
      if (!A || !B) continue;
      for (let x = 1; x < A.length - 1; x++) for (let y = 1; y < B.length - 1; y++) if (skinGap(A[x], A[x + 1], B[y], B[y + 1]) < contact.band) return true;
    }
    return false;
  };
  let pushed = 0;
  let same = 0, both = 0, corrS = 0, corrN = 0;
  limbs.forEach((p, a) => {
    const b = nb[a]; if (b < 0) return;
    acts[a].forEach((x, n) => { const i0 = samples[n]; if ([i0, i0 - W].some((i) => inWake(p.k, i) || inWake(limbs[b].k, i))) return; const y = acts[b][n]; if (x && y && x !== 'rest' && y !== 'rest') { if (x === y && pressed(p.k, limbs[b].k, i0)) { pushed++; return; } both++; if (x === y) same++; } });
    // tip velocities in the root frame, relative to each limb's own root
    let dot = 0, na = 0, nbb = 0;
    for (const i of live) {
      if (i < 1 || inWake(p.k, i) || inWake(limbs[b].k, i)) continue;
      const q = limbs[b], p1 = relRoot(p, i, p.probes - 1), p0 = relRoot(p, i - 1, p.probes - 1), q1 = relRoot(q, i, q.probes - 1), q0 = relRoot(q, i - 1, q.probes - 1);
      const u = [0, 1, 2].map((c) => p1[c] - p0[c]), v = [0, 1, 2].map((c) => q1[c] - q0[c]);
      dot += u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; na += u[0] ** 2 + u[1] ** 2 + u[2] ** 2; nbb += v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
    }
    if (na && nbb) { corrS += dot / Math.sqrt(na * nbb); corrN++; }
  });
  const kRange = limbs.map((p) => { const ks = present.filter((i) => !p.hidden[i]).map((i) => shape(p, i).k); return ks.length ? Math.max(...ks) - Math.min(...ks) : 0; });
  const enough = limbs.length >= 3;

  const layer = (c) => probeRows.filter((r) => r.cls === c).length / probeRows.length;
  const holdsAll = parts.flatMap((p) => p.holds);
  const stepped = probeRows.filter((r) => r.cls === 'stepped');
  const S = [];
  const add = (id, name, target, value, pass, note = '') => S.push({ id, name, target, value, pass: !!pass, note });
  const f2 = (x) => (Number.isFinite(x) ? +x.toFixed(2) : x);
  const fr = (n) => `${n} fr (${(n / fps).toFixed(2)} s)`;

  const heldAll = mean(probeRows.map((r) => r.held));
  add('S1', 'Held share: frames a point holds (holds are accents, not texture)', 'at most 20% over every point', `${(heldAll * 100).toFixed(0)}%`, heldAll <= 0.2);
  add('S2', 'Layers: smooth probes (hold under 10% of frames)', 'at least 50%', `${(layer('smooth') * 100).toFixed(0)}%`, layer('smooth') >= 0.5);
  add('S4', 'Layers: probes held most of the time', 'at most 10% held over 80% of frames', `${(layer('still') * 100).toFixed(0)}%`, layer('still') <= 0.1);
  add('S5', 'Dead stops (everything still 6+ frames)', 'at most 1, lasting 12 to 36 frames', deadStops.length ? deadStops.map((r) => fr(r[1])).join(', ') : 'none',
    deadStops.length <= 1 && (!theDead || (theDead[1] >= 12 && theDead[1] <= 36)));
  add('S6', 'Other moments with everything still', 'none longer than 3 frames', otherStills.length ? `longest ${fr(Math.max(...otherStills.map((r) => r[1])))}, ${otherStills.length} in all` : 'none',
    otherStills.every((r) => r[1] <= 3));
  add('S7', 'Lulls (whole creature under 10% of its median motion, 0.2 s+)', 'none outside the dead stop', lulls.length ? lulls.map((r) => `${fr(r[1])} at ${(r[0] / fps).toFixed(2)} s`).join(', ') : 'none', lulls.length === 0);
  add('S8', 'Longest hold of any part, dead stop aside', 'at most 10 frames', fr(Math.max(0, ...parts.map((p) => p.longest))), Math.max(0, ...parts.map((p) => p.longest)) <= 10);
  add('S12', 'Mass: a travelling lag between tip and thick end, either way', 'lag of 2+ frames either way, over the run or in half the moving seconds, on at least 5 of 7 limbs',
    lags.map((l) => `${l.lag}/${Math.round(l.travelling * 100)}%`).join(' '), lags.filter((l) => Math.abs(l.lag) >= 2 || l.travelling >= 0.5).length >= Math.min(5, lags.length));
  add('S14', 'Stagger: frames where most parts step together', 'at most 3', `${sync}`, sync <= 3);
  add('S15', 'Counterpoint: overlapping parts accent one at a time', 'at least 75% of accent frames', cpEither ? `${((cpOne / cpEither) * 100).toFixed(0)}% over ${pairs.length} pairs${wakeNote}` : 'no overlaps', !cpEither || cpOne / cpEither >= 0.75);
  add('S16', 'Front leads', 'the front part accents first in at least half the overlapping pairs', leadPairs ? `${leads} of ${leadPairs}` : 'n/a', !leadPairs || leads / leadPairs >= 0.5);
  add('S17', 'Silhouette: limbs crossing on screen', 'at most 2% of frames', `${((crossFrames / present.length) * 100).toFixed(1)}%`, crossFrames / present.length <= 0.02);
  add('S18', 'Silhouette: limbs kissing edge to edge (within 3 px)', 'at most 8% of frames', `${((tangentFrames / present.length) * 100).toFixed(1)}%`, tangentFrames / present.length <= 0.08);
  add('S19', 'Snaps (a part jumps 6x its usual step and 8 px+)', '3 to 10', `${snapEvents.length}`, snapEvents.length >= 3 && snapEvents.length <= 10);
  add('J1', 'Smooth: roughness of every point at 30 fps (change in step over step), accents aside', 'median at most 0.35', f2(median(roughs)), median(roughs) <= 0.35);
  add('J2', 'Smooth: the roughest points', '90th percentile at most 0.7', f2(pct(roughs, 0.9)), pct(roughs, 0.9) <= 0.7);
  add('J3', 'Jitter: a moving point reversing direction from one 30 fps step to the next', 'median at most 5% of its moving frames', `${(median(flips) * 100).toFixed(1)}%`, median(flips) <= 0.05);
  add('V1', 'Variety: kinds of action across the limbs in each second', 'mean at least 3, and 5 of 6 kinds over the performance', enough ? `${f2(mean(perSecond))} a second, ${allActs.size} kinds (${[...allActs].join(', ')})` : 'n/a (under 3 limbs)', !enough || (mean(perSecond) >= 3 && allActs.size >= 5));
  add('V2', 'Variety: neighbouring limbs doing the same thing at once', 'at most 35% of the time both act', enough ? `${both ? ((same / both) * 100).toFixed(0) : 0}%${wakeNote}${contact ? ` (contact of ${contact.groups.join(', ')} declared: ${pushed} samples pushed)` : ''}` : 'n/a', !enough || !both || same / both <= 0.35);
  add('V3', 'Variety: neighbouring limbs moving alike (tip velocity correlation)', 'mean at most 0.2', enough ? f2(corrN ? corrS / corrN : 0) + wakeNote : 'n/a', !enough || (corrN ? corrS / corrN : 0) <= 0.2);
  add('V4', 'Curl: bend range down a limb (1 - chord over length)', 'at least 0.25 on half the limbs', enough ? kRange.map(f2).join(' ') : 'n/a', !enough || kRange.filter((k) => k >= 0.25).length >= limbs.length / 2);
  add('S21', 'Contact: the boards and the room are touched', 'touch frames and interior frames above 0', `${touchFrames} board, ${interiorFrames} room, peak ${f2(touchMax)}`, touchFrames > 0 && interiorFrames > 0);
  add('S22', 'Sound: snaps are cued', 'the horror cues, and at least 80% of snaps are cued', cueTotal ? `${cuedSnaps} of ${snapEvents.length}` : 'no cues', cueTotal > 0 && (!snapEvents.length || cuedSnaps / snapEvents.length >= 0.8));
  add('S23', 'Sound: not too busy', 'at most 8 cues in any second', `${busiest}`, busiest <= 8);
  add('S24', 'Settle: everything still 6+ frames before the end', 'none (info)', settleStill.filter((r) => r[1] >= 6).map((r) => fr(r[1])).join(', ') || 'none', true, 'info');

  /* growth (round 3): a part named or grouped 'mass' is measured by its volume, the sum of its probes'
     radii cubed, from the first present frame to the frame it first reaches 95% of its peak. A mass that
     grows in seeded surges with stalls between passes; a straight or eased ramp fails. */
  const massK = data.parts.map((n, k) => k).filter((k) => data.parts[k] === 'mass' || groups[k] === 'mass');
  let growth = null;
  if (massK.length) {
    const V = present.map((i) => massK.reduce((a, k) => a + data.probes[k][i].reduce((b, q) => b + q[3] ** 3, 0), 0));
    const peak = Math.max(...V), v0 = V[0];
    let end = V.findIndex((v) => v >= v0 + 0.95 * (peak - v0)); if (end < 12) end = V.length - 1;
    const G = V.slice(0, end + 1), n = G.length, span = (peak - v0) || 1;
    // straight-ramp fit
    const xm = (n - 1) / 2, ym = mean(G);
    let sxy = 0, sxx = 0; G.forEach((y, x) => { sxy += (x - xm) * (y - ym); sxx += (x - xm) ** 2; });
    const slope = sxy / (sxx || 1); let ssr = 0, sst = 0;
    G.forEach((y, x) => { ssr += (y - (ym + slope * (x - xm))) ** 2; sst += (y - ym) ** 2; });
    const r2 = sst ? 1 - ssr / sst : 1;
    // rate over 5 frames, against the mean rate over the growth
    const rate = G.map((_, x) => { const a = Math.max(0, x - 2), b = Math.min(n - 1, x + 2); return (G[b] - G[a]) / ((b - a) || 1); });
    const meanRate = span / n;
    const runs = []; let cur = null;
    rate.forEach((r, x) => {
      const kind = r > 1.5 * meanRate ? 'surge' : r < 0.35 * meanRate ? 'stall' : 'mid';
      if (cur && cur.kind === kind) { cur.len++; cur.gain += G[x] - (G[x - 1] ?? G[x]); } else { cur = { kind, at: x, len: 1, gain: 0 }; runs.push(cur); }
    });
    const surges = runs.filter((r) => r.kind === 'surge' && r.len >= 4);
    const stalls = runs.filter((r) => r.kind === 'stall' && r.len >= 6 && r.at > (surges[0]?.at ?? n) && r.at < (surges.at(-1)?.at ?? 0));
    const sizes = surges.map((r) => r.gain).filter((g) => g > 0);
    const spread = sizes.length >= 2 ? Math.max(...sizes) / Math.min(...sizes) : 1;
    const inSurge = surges.reduce((a, r) => a + r.gain, 0) / span;
    growth = { frames: n, r2: +r2.toFixed(3), surges: surges.map((r) => ({ at: +((r.at + present[0]) / fps).toFixed(2), frames: r.len, share: +(r.gain / span).toFixed(2) })),
      stalls: stalls.map((r) => ({ at: +((r.at + present[0]) / fps).toFixed(2), frames: r.len })), spread: +spread.toFixed(2), inSurge: +inSurge.toFixed(2),
      volume: V.filter((_, x) => x % 6 === 0).map((v) => +(v / (peak || 1)).toFixed(3)) };
    add('G1', 'Growth: the mass grows in surges with stalls between, not a ramp', '3+ surges of different sizes (largest 1.5x the smallest), 2+ stalls of 0.1 s between them, 60% of the growth in surges, R² against a straight ramp under 0.98',
      `${surges.length} surges, ${stalls.length} stalls, sizes x${f2(spread)}, ${Math.round(inSurge * 100)}% in surges, R² ${f2(r2)}`,
      surges.length >= 3 && stalls.length >= 2 && spread >= 1.5 && inSurge >= 0.6 && r2 < 0.98);
  }

  return {
    day: data.day, name: data.name, frames: N, standards: S, passed: S.filter((s) => s.pass).length, total: S.length,
    pairs: pairs.map((q) => ({ front: parts[q.front].name, back: parts[q.back].name, frames: q.frames, one: q.one, either: q.either, both: q.both, frontFirst: q.fFirst, backFirst: q.bFirst, at: [...q.at].map((i) => i + present[0]).join(',') })),
    snapList: parts.flatMap((p) => p.snaps.map((i) => [i, p.name, +p.m[i].toFixed(1), +p.medMove.toFixed(2)])).sort((x, y) => x[0] - y[0]),
    parts: parts.map((p) => ({ name: p.name, cls: p.cls, held: +(p.heldShare * 100).toFixed(0), longest: p.longest, onsetsPerS: +(p.onsets.length / (present.length / fps)).toFixed(1), snaps: p.snaps.length, medMovePx: +p.medMove.toFixed(2) })),
    lags, deadStop: theDead ? { at: +(theDead[0] / fps).toFixed(2), frames: theDead[1] } : null,
    crossPairs, growth,
    actions: limbs.map((p, a) => ({ part: p.name, neighbour: nb[a] >= 0 ? limbs[nb[a]].name : null, acts: acts[a].map((x) => x ?? '-').join(' ') })),
    snaps: snapEvents.map((i) => +(i / fps).toFixed(3)), cues: cueTotal, layers: { smooth: layer('smooth'), stepped: layer('stepped'), mixed: layer('mixed'), still: layer('still') },
    probes: probeRows.map((r) => ({ part: r.part, j: r.j, r: +r.r.toFixed(4), cls: r.cls, held: +r.held.toFixed(2), onsets: +r.onsets.toFixed(1), rough: +r.rough.toFixed(2) })),
  };
}

export function markdown(a) {
  const L = [`# Day ${a.day}: ${a.name}, ${a.passed} of ${a.total} standards pass`, '', '| | Standard | Target | Measured | Pass |', '|---|---|---|---|---|'];
  for (const s of a.standards) L.push(`| ${s.id} | ${s.name} | ${s.target} | ${s.value} | ${s.note === 'info' ? 'info' : s.pass ? 'pass' : '**fail**'} |`);
  L.push('', '| Part | Layer | Held | Longest hold | Step onsets a second | Snaps | Median move px |', '|---|---|---|---|---|---|---|');
  for (const p of a.parts) L.push(`| ${p.name} | ${p.cls} | ${p.held}% | ${p.longest} fr | ${p.onsetsPerS} | ${p.snaps} | ${p.medMovePx} |`);
  L.push('', `Snaps at ${a.snaps.join(', ') || 'none'} s. Dead stop: ${a.deadStop ? `${a.deadStop.frames} frames at ${a.deadStop.at} s` : 'none'}. Sound cues: ${a.cues}.`);
  return L.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
  const a = analyse(JSON.parse(fs.readFileSync(args[0], 'utf8')));
  const md = markdown(a);
  if (opt('--md')) fs.writeFileSync(opt('--md'), md);
  if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(a, null, 1));
  console.log(md);
}
