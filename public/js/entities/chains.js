/* Chains that keep out of each other: stalks, tentacles, fingers, tails. docs/ENTITY-SYSTEM.md, "Chains against each other".
 *
 * A chain is a run of points with a radius at each, drawn as a tube: between two points it is a capsule
 * (a segment swept by a sphere whose radius runs from one end's to the other's). Two chains touch where the
 * distance between two of their segments' axes falls below the two radii there. Each frame the caller poses
 * its chains as the script wants them, then `solve(t)` moves them, in place, until no capsule of one is
 * inside a capsule of another (plus `margin`).
 *
 * How a chain gives way: it bends, it does not dent. Where two chains press together, each is pushed
 * aside by a displacement spread along the whole of it: nothing at the root, rising smoothly to the full
 * amount at the point of contact, and easing off to `tip` of it at the far end (a swell), so the chain
 * curves round the one in its way instead of kinking at the contact. Who gives way is set by `give(c)`,
 * how free the chain is at control point c (0 rooted, 1 free): a chain touched near its root barely moves
 * and one touched near its tip swings aside, so where two paths meet the freer one bends round the other.
 *
 * Passing through: closest points alone cannot tell which side of each other two crossing axes belong
 * on, so a fast pair would be pushed out on the far side, through each other. The solver remembers, for
 * every pair of segments that came near, which side of the other each was on last frame, and keeps them
 * there: a chain driven through another is held on its own side and wraps round it, and slides off the
 * other's end when the script carries it past. The memory is the only state. When t goes backward or jumps
 * more than `gap` seconds (a seek, a replay) it is cleared, so a frame-by-frame play-through (the scene,
 * the motion lab, the clip checker) depends only on t.
 *
 * Contacts inside `collar` (a sphere {c, r}, or a capsule {c, c2, r} when the body is drawn out: where the
 * chains leave one body together, a bud or a palm) are left alone; they are resolved in full from its edge
 * out, easing in over the `ramp` inside it.
 *
 *   const ch = makeChains({ margin: 0.004, collar: { c: budCentre, r: 0.09 } });
 *   const a = ch.add({ pts, radius: (c) => r[c], give: (c) => c / (pts.length - 1) });
 *   const s = ch.add({ pts: stemPts, radius: stemR, give: () => 0 });   // give 0: an obstacle only
 *   ...each frame, after posing pts:  a.on = visible;  ch.solve(t, (chain, c, p) => kit.keepOut(p, ...));
 *
 * Pinned against a solid (`slide`, off by default): solids win over chains, so a chain pressed onto a wall
 * by one that will not give (a finger tapping down on a finger grown across the face) is pushed into the
 * wall, put back by `collide`, and ends inside the other. With `slide` on, a point that `collide` moved
 * remembers which way the solid pushed it, for the rest of that solve, and a push into that solid is turned
 * along it instead: the part of the push into the wall is dropped, and where nearly all of it was (a pinch
 * head-on) the point rolls out sideways, square to both the wall's push and the other segment, on the side
 * it is already on. The pinned chain squeezes out from under and curves round the other, as a cord under a
 * fingertip does (position-based contact with friction-free sliding: Müller et al., "Position Based
 * Dynamics", 2007, section 3.5; Macklin et al., "Unified Particle Physics", 2014, section 6).
 */
export function makeChains({ margin = 0.003, iterations = 4, tip = 0.35, collar = null, ramp = 0.03, gap = 0.25, band = 0.02, carry = 0.08, maxBow = 0.03, slide = false } = {}) {
  const chains = [];
  const mem = new Map();          // pair -> Float32Array: per segment pair the side (nx, ny, nz) and a flag
  let clock = -Infinity, lastStep = 1 / 60;

  /** A chain through `pts` (Vector3s the caller poses each frame; the solver moves them in place).
   *  `head` {radius(), ahead(), back = 3}: a sphere carried at the tip (an eye, a fingertip pad), its centre
   *  `ahead()` beyond the last point along the line from the point `back` before it. It is placed from the
   *  points, so it keeps out of the others with the chain and is never moved on its own; `chain.hp` is where
   *  it ended up, for the caller to hang its mesh on. `curved` (default): the chain is drawn as a Catmull-Rom
 *  curve through its points (rig.rod), which bows out of each chord, so the bow is kept clear as well.
 *  `from`: the segments before it never collide (a chain rooted on another, a finger grown from a fingertip,
 *  leaves its root inside its parent and its siblings by construction; tools/chains.mjs reads the same).
 *  With `slide` on: `firm(c)` (0 to 1) is how hard a chain that will not give presses at c, so a chain it pins
 *  head-on against a solid takes that share of the push and rides up over it; `root`, the chain this one grows
 *  from: it is never pinched by its root, and goes where the solver has moved its root's tip, all of it alike. */
  function add({ pts, radius, give = (c) => c / Math.max(1, pts.length - 1), tip: tp = tip, head = null, curved = true, from = 0, firm = null, root = null } = {}) {
    const m = pts.length, hp = head ? pts[m - 1].clone() : null, P = head ? [...pts, hp] : pts, n = P.length;
    const ch = { pts: P, m, radius, give, tip: tp, head, hp, on: true, n, from, r: new Float64Array(n), g: new Float64Array(n),
      curved, sag: new Float64Array(n), pose: new Float64Array(3 * m), off: new Float64Array(3 * m), off0: new Float64Array(3 * m),
      box: new Float64Array(6), seg: new Float64Array(4 * n), id: chains.length, wall: slide ? new Float64Array(3 * n) : null, firm, root, fol: { x: 0, y: 0, z: 0 } };
    chains.push(ch);
    return ch;
  }
  function placeHead(ch) {
    if (!ch.head) return;
    const P = ch.pts, b = P[ch.m - 1], a = P[Math.max(0, ch.m - 1 - (ch.head.back ?? 3))];
    let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-6) { dx = ch.hp.x - b.x; dy = ch.hp.y - b.y; dz = ch.hp.z - b.z; }
    const k = ch.head.ahead() / (Math.hypot(dx, dy, dz) || 1);
    if (!(Math.hypot(dx, dy, dz) > 0)) { ch.hp.copy(b); return; }
    ch.hp.set(b.x + dx * k, b.y + dy * k, b.z + dz * k);
  }

  // closest points between segments p0-p1 and q0-q1 (Ericson, Real-Time Collision Detection, 5.1.9)
  const S = { d: 0, s: 0, t: 0, x: 0, y: 0, z: 0 };
  function segSeg(p0, p1, q0, q1) {
    const ux = p1.x - p0.x, uy = p1.y - p0.y, uz = p1.z - p0.z, vx = q1.x - q0.x, vy = q1.y - q0.y, vz = q1.z - q0.z;
    const rx = p0.x - q0.x, ry = p0.y - q0.y, rz = p0.z - q0.z;
    const a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz, f = vx * rx + vy * ry + vz * rz;
    let s = 0, t = 0;
    if (a <= 1e-14 && e <= 1e-14) { s = t = 0; }
    else if (a <= 1e-14) { t = Math.min(1, Math.max(0, f / e)); }
    else {
      const c = ux * rx + uy * ry + uz * rz;
      if (e <= 1e-14) s = Math.min(1, Math.max(0, -c / a));
      else {
        const b = ux * vx + uy * vy + uz * vz, den = a * e - b * b;
        s = den > 1e-14 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
      }
    }
    S.x = rx + ux * s - vx * t; S.y = ry + uy * s - vy * t; S.z = rz + uz * s - vz * t;
    S.d = Math.hypot(S.x, S.y, S.z); S.s = s; S.t = t;
    // where the axes cross, the direction square to both
    if (S.d < 1e-9) { S.x = uy * vz - uz * vy; S.y = uz * vx - ux * vz; S.z = ux * vy - uy * vx; const l = Math.hypot(S.x, S.y, S.z) || 1; S.x /= l; S.y /= l; S.z /= l; S.d = 0; }
    else { S.x /= S.d; S.y /= S.d; S.z /= S.d; }
    return S;
  }

  // the swell: how much of a push at `at` (a control point, fractional) point q takes
  const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  // (a push at the very tip, a head's, moves the tip's whole run alike, with no easing-off beyond it to turn
  // the tip's line, and with it the head, back the other way)
  const swell = (ch, at, q) => {
    const L = ch.m - 1, a = Math.min(Math.max(at, 0.5), L), f = 1 - smooth(L - 1, L, a);
    return smooth(0, a, q) * (1 - (1 - ch.tip) * f * smooth(Math.min(a, L - 0.5), L, q));
  };
  // (scaled so the contact point, between two control points, moves by exactly `amt`)
  // (a push on the head is a push at the tip: the head follows it)
  function bend(ch, at, nx, ny, nz, amt) {
    at = Math.min(at, ch.m - 1);
    const x = Math.min(ch.m - 2, Math.floor(at)), f = at - x;
    amt /= Math.max(0.25, (1 - f) * swell(ch, at, x) + f * swell(ch, at, x + 1));
    for (let q = 1; q < ch.m; q++) { const w = swell(ch, at, q) * amt; if (w === 0) continue; const p = ch.pts[q]; p.x += nx * w; p.y += ny * w; p.z += nz * w; }
  }

  // (slide: the way a solid pushed segment x of ch at s, from its two ends, the more pushed end's; or null)
  const W = { x: 0, y: 0, z: 0 };
  function wallAt(ch, x, s) {
    if (!ch.wall) return null;
    const w = ch.wall, o0 = 3 * Math.min(x, ch.m - 1), o1 = 3 * Math.min(x + 1, ch.m - 1);
    const k0 = (1 - s) * Math.hypot(w[o0], w[o0 + 1], w[o0 + 2]), k1 = s * Math.hypot(w[o1], w[o1 + 1], w[o1 + 2]);
    if (k0 <= 0 && k1 <= 0) return null;
    const o = k1 > k0 ? o1 : o0, l = Math.hypot(w[o], w[o + 1], w[o + 2]);
    W.x = w[o] / l; W.y = w[o + 1] / l; W.z = w[o + 2] / l;
    return W;
  }
  // (a push d on a point held by the wall w: into the wall, it runs along it; nearly all into it, it rolls
  // out square to the wall and to the other segment u, on the side `away` (self less other) points)
  const D = { x: 0, y: 0, z: 0 };
  function along(dx, dy, dz, w, ux, uy, uz, ax, ay, az) {
    D.x = dx; D.y = dy; D.z = dz;
    const into = dx * w.x + dy * w.y + dz * w.z;
    if (into >= 0) return D;
    D.x -= into * w.x; D.y -= into * w.y; D.z -= into * w.z;
    let l = Math.hypot(D.x, D.y, D.z);
    if (l < 0.3) {
      let sx = w.y * uz - w.z * uy, sy = w.z * ux - w.x * uz, sz = w.x * uy - w.y * ux;
      const sl = Math.hypot(sx, sy, sz);
      if (sl < 1e-9) return D;
      const sg = sx * ax + sy * ay + sz * az < 0 ? -1 : 1;
      D.x = sg * sx; D.y = sg * sy; D.z = sg * sz; l = sl;
    }
    D.x /= l; D.y /= l; D.z /= l;
    return D;
  }

  // a head is a sphere at its point, not a taper from the tip: its segment is the head point alone, at the
  // head's radius throughout
  const isHead = (ch, x) => ch.head && x === ch.m - 1;
  const from = (ch, x) => (isHead(ch, x) ? ch.hp : ch.pts[x]);
  const radAt = (ch, x, s) => (isHead(ch, x) ? ch.r[ch.m] : ch.r[x] + (ch.r[x + 1] - ch.r[x]) * s);

  // How far the drawn curve can bow out of segment x. On a uniform Catmull-Rom the curve less the chord is
  // h10(u) (m1 - d) + h11(u) (m2 - d), d the chord and m the end tangents, and m1 - d, m2 - d are half the
  // second differences at the two ends; |h10|, |h11| peak at 4/27, so the bow is at most 2/27 of the two
  // second differences together. (Centripetal, as rig.rod draws, stays inside it on these even spacings.)
  const D2 = (P, i, m) => (i <= 0 || i >= m - 1 ? 0 : Math.hypot(P[i - 1].x - 2 * P[i].x + P[i + 1].x, P[i - 1].y - 2 * P[i].y + P[i + 1].y, P[i - 1].z - 2 * P[i].z + P[i + 1].z));
  // (taken once a solve, from the pose, and capped: a bow that grew with the solver's own pushes would feed them)
  function bows(ch) {
    if (!ch.curved) return;
    for (let x = 0; x < ch.m - 1; x++) ch.sag[x] = Math.min(maxBow, (2 / 27) * (D2(ch.pts, x, ch.m) + D2(ch.pts, x + 1, ch.m)));
  }

  // (and each segment's bounding sphere, centre and radius, for the quick test between two segments)
  function bounds(ch) {
    const q = ch.seg;
    for (let x = 0; x < ch.n - 1; x++) {
      const A0 = from(ch, x), A1 = ch.pts[x + 1], o = 4 * x;
      q[o] = (A0.x + A1.x) / 2; q[o + 1] = (A0.y + A1.y) / 2; q[o + 2] = (A0.z + A1.z) / 2;
      q[o + 3] = Math.hypot(A1.x - A0.x, A1.y - A0.y, A1.z - A0.z) / 2 + Math.max(ch.r[x], ch.r[x + 1]) + ch.sag[x];
    }
    const b = ch.box; b[0] = b[1] = b[2] = Infinity; b[3] = b[4] = b[5] = -Infinity;
    for (let c = 0; c < ch.n; c++) {
      const p = ch.pts[c], r = ch.r[c] + Math.max(ch.sag[c], c ? ch.sag[c - 1] : 0);
      if (p.x - r < b[0]) b[0] = p.x - r; if (p.y - r < b[1]) b[1] = p.y - r; if (p.z - r < b[2]) b[2] = p.z - r;
      if (p.x + r > b[3]) b[3] = p.x + r; if (p.y + r > b[4]) b[4] = p.y + r; if (p.z + r > b[5]) b[5] = p.z + r;
    }
  }
  const overlap = (a, b, pad) => a.box[0] - pad <= b.box[3] && b.box[0] - pad <= a.box[3] && a.box[1] - pad <= b.box[4] && b.box[1] - pad <= a.box[4] && a.box[2] - pad <= b.box[5] && b.box[2] - pad <= a.box[5];
  const inCollar = (p) => {
    if (!collar) return 1;
    const a = collar.c, b = collar.c2 || a, ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, L = ex * ex + ey * ey + ez * ez;
    const u = L > 1e-12 ? Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.y - a.y) * ey + (p.z - a.z) * ez) / L)) : 0;
    return smooth(collar.r - ramp, collar.r, Math.hypot(p.x - a.x - ex * u, p.y - a.y - ey * u, p.z - a.z - ez * u));
  };
  // the part of segment p0-p1 outside the collar, as [lo, hi] along it, or null (a limb runs out of the
  // collar once, so the edge is found by halving between an end inside and an end outside)
  const outside = (p) => {
    const a = collar.c, b = collar.c2 || a, ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, L = ex * ex + ey * ey + ez * ez;
    const u = L > 1e-12 ? Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.y - a.y) * ey + (p.z - a.z) * ez) / L)) : 0;
    return Math.hypot(p.x - a.x - ex * u, p.y - a.y - ey * u, p.z - a.z - ez * u) >= collar.r;
  };
  const cq = { x: 0, y: 0, z: 0 };
  const lerpTo = (o, p0, p1, s) => { o.x = p0.x + (p1.x - p0.x) * s; o.y = p0.y + (p1.y - p0.y) * s; o.z = p0.z + (p1.z - p0.z) * s; return o; };
  const clipOut = (p0, p1, out) => {
    const o0 = outside(p0), o1 = outside(p1);
    if (o0 === o1) return o0 ? (out[0] = 0, out[1] = 1, out) : null;
    let lo = 0, hi = 1;
    for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (outside(lerpTo(cq, p0, p1, mid)) === o1) hi = mid; else lo = mid; }
    if (o1) { out[0] = hi; out[1] = 1; } else { out[0] = 0; out[1] = lo; }
    return out;
  };
  // (for measuring: a contact is the body's when the two skins meet inside the collar, on the line between
  // the axes' nearest points each radius from its own axis, and one of the two axes is inside it there)
  const cm = { x: 0, y: 0, z: 0 }, cp = { x: 0, y: 0, z: 0 }, cr = [0, 1], ca0 = { x: 0, y: 0, z: 0 }, ca1 = { x: 0, y: 0, z: 0 };
  function bodys(a, x, b, y, A0, A1, B0, B1, s, t) {
    if (isHead(a, x) || isHead(b, y)) return false;
    const ra = radAt(a, x, s) + a.sag[x], rb = radAt(b, y, t) + b.sag[y], f = ra + rb > 0 ? ra / (ra + rb) : 0.5;
    lerpTo(cp, A0, A1, s); lerpTo(cq, B0, B1, t); lerpTo(cm, cp, cq, f);
    return !outside(cm) && (!outside(cp) || !outside(cq));
  }
  const key = (a, b) => a.id * 4096 + b.id;
  function sides(a, b) {
    const k = key(a, b);
    let m = mem.get(k);
    if (!m || m.length !== a.n * b.n * 4) { m = new Float32Array(a.n * b.n * 4); mem.set(k, m); }
    return m;
  }

  /** Push every pair of chains apart, in place. `collide(chain, c, p)` (optional) runs on each moved point
   *  after each pass, to keep it out of solids (kit.keepOut); solids win over chains where both can't. */
  function solve(t, collide = null) {
    // (a call at the same t is the same frame posed again: it starts from the same carry, so it lands where
    // the first did; any other t that isn't a short step on is a fresh start)
    const again = t === clock;
    const fresh = !again && (t < clock || t - clock > gap);
    if (fresh) mem.clear();
    // where each chain was pushed to last frame carries on, fading over `carry` seconds, so a pose that
    // drives one chain deep into another starts from where the two were kept apart, not from inside
    const step = again ? lastStep : fresh ? 1 / 60 : t - clock;
    const keep = fresh || !(carry > 0) ? 0 : Math.exp(-step / carry);
    // (`iterations` is per sixtieth of a second: a longer frame moves the poses further, so it gets more)
    const its = Math.ceil(iterations * Math.min(3, Math.max(1, step * 60 - 0.01)));
    clock = t; lastStep = step;
    const on = chains.filter((ch) => ch.on);
    // (a pose held exactly as it was, a dead stop, holds where it was put: re-solving a still pose from a
    // fading carry can rock two pressed limbs between two answers, frame on frame)
    // (so does the same frame posed again; the first of a fresh start is always solved)
    let held = !fresh && on.length > 0;
    for (const ch of chains) { if (ch.on !== ch.was) held = false; ch.was = ch.on; }
    for (const ch of on) {
      if (!held) break;
      for (let c = 0, o = 0; c < ch.m; c++, o += 3) {
        const p = ch.pts[c];
        if (p.x !== ch.pose[o] || p.y !== ch.pose[o + 1] || p.z !== ch.pose[o + 2]) { held = false; break; }
      }
    }
    if (held) {
      for (const ch of on) {
        const f = ch.fol;
        for (let c = 0, o = 0; c < ch.m; c++, o += 3) { const p = ch.pts[c]; p.x += ch.off[o] + f.x; p.y += ch.off[o + 1] + f.y; p.z += ch.off[o + 2] + f.z; }
        placeHead(ch);
      }
      return;
    }
    for (const ch of chains) {
      if (!ch.on) { ch.off.fill(0); ch.off0.fill(0); } else if (again) ch.off.set(ch.off0); else ch.off0.set(ch.off);
    }
    for (const ch of on) for (let c = 0, o = 0; c < ch.m; c++, o += 3) {
      const p = ch.pts[c];
      ch.pose[o] = p.x; ch.pose[o + 1] = p.y; ch.pose[o + 2] = p.z;
      if (keep > 0) { p.x += ch.off[o] * keep; p.y += ch.off[o + 1] * keep; p.z += ch.off[o + 2] * keep; }
    }
    for (const ch of on) bows(ch);
    for (const ch of on) { if (ch.wall) ch.wall.fill(0); ch.fol.x = ch.fol.y = ch.fol.z = 0; }
    for (const ch of on) {
      for (let c = 0; c < ch.m; c++) { ch.r[c] = ch.radius(c); ch.g[c] = ch.give(c); }
      if (ch.head) { ch.r[ch.m] = ch.head.radius(); ch.g[ch.m] = ch.g[ch.m - 1]; }
    }
    const pa = { x: 0, y: 0, z: 0 }, pb = { x: 0, y: 0, z: 0 };
    // (and past that, up to three times as many, while any contact is still deeper than half the margin; a
    // pass that pushes nothing has converged, and one more, the last, only records the sides)
    let deep = 0, calm = false;
    for (let it = 0, cap = 3 * its; it < cap; it++) {
      const last = calm || it === cap - 1;
      deep = 0;
      for (const ch of on) { placeHead(ch); bounds(ch); }
      for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
        let a = on[i], b = on[j];
        if (a.id > b.id) { const x = a; a = b; b = x; }
        if (!overlap(a, b, margin + band)) { if (last) mem.delete(key(a, b)); continue; }
        const m = sides(a, b);
        for (let x = a.from; x < a.n - 1; x++) for (let y = b.from; y < b.n - 1; y++) {
          const A0 = from(a, x), A1 = a.pts[x + 1], B0 = from(b, y), B1 = b.pts[y + 1];
          // (a quick test on the two segments' bounding spheres before the exact one)
          const qa = 4 * x, qb = 4 * y, mx = a.seg[qa] - b.seg[qb], my = a.seg[qa + 1] - b.seg[qb + 1], mz = a.seg[qa + 2] - b.seg[qb + 2];
          const need = a.seg[qa + 3] + b.seg[qb + 3] + margin + band;
          if (mx * mx + my * my + mz * mz > need * need) { if (last) m[4 * (x * b.n + y) + 3] = 0; continue; }
          segSeg(A0, A1, B0, B1);
          // (nearest points both in the collar leave the body's business there, but the rest of the two
          // segments, outside it, can still be in each other: that part is measured instead)
          const s = S.s, tt = S.t, o = 4 * (x * b.n + y);
          const rr = radAt(a, x, s) + a.sag[x] + radAt(b, y, tt) + b.sag[y] + margin;
          let nx = S.x, ny = S.y, nz = S.z, sep = S.d;
          // the side this pair was on last frame: kept when the axes have crossed over since, while the two
          // still overlap (apart, the side they are on is the side they are on: they got there round an end)
          // (a pair meeting for the first time takes the side of a neighbouring pair that already met, so a
          // chain arriving deep in another is pushed out the way the rest of it went, not split across both)
          let ref = m[o + 3] > 0 ? o : -1;
          if (ref < 0 && S.d < rr) {
            for (let dx = -1; dx <= 1 && ref < 0; dx++) for (let dy = -1; dy <= 1 && ref < 0; dy++) {
              const xx = x + dx, yy = y + dy;
              if ((dx || dy) && xx >= 0 && yy >= 0 && xx < a.n - 1 && yy < b.n - 1 && m[4 * (xx * b.n + yy) + 3] > 0) ref = 4 * (xx * b.n + yy);
            }
          }
          if (ref >= 0 && S.d < rr) {
            const c = nx * m[ref] + ny * m[ref + 1] + nz * m[ref + 2];
            if (S.d === 0 || c < 0.2) { nx = m[ref]; ny = m[ref + 1]; nz = m[ref + 2]; sep = S.d * c; }
          }
          if (last || m[o + 3] === 0) {
            if (sep < rr + band) { m[o] = nx; m[o + 1] = ny; m[o + 2] = nz; m[o + 3] = 1; } else m[o + 3] = 0;
          }
          if (sep >= rr) continue;
          pa.x = A0.x + (A1.x - A0.x) * s; pa.y = A0.y + (A1.y - A0.y) * s; pa.z = A0.z + (A1.z - A0.z) * s;
          pb.x = B0.x + (B1.x - B0.x) * tt; pb.y = B0.y + (B1.y - B0.y) * tt; pb.z = B0.z + (B1.z - B0.z) * tt;
          // (a contact is the body's only when both points are inside the collar, and never a head's)
          const w = isHead(a, x) || isHead(b, y) ? 1 : Math.max(inCollar(pa), inCollar(pb));
          if (w <= 0) continue;
          const ga = a.g[x] + (a.g[x + 1] - a.g[x]) * s, gb = b.g[y] + (b.g[y + 1] - b.g[y]) * tt, gs = ga + gb;
          if (gs <= 1e-6) continue;
          const C = (rr - sep) * w;
          if (C > deep) deep = C;
          // (the swell moves the contact point by exactly its amount, so splitting C by give closes the gap)
          if (slide) {
            const ux = B1.x - B0.x, uy = B1.y - B0.y, uz = B1.z - B0.z, vx = A1.x - A0.x, vy = A1.y - A0.y, vz = A1.z - A0.z;
            const ax = pa.x - pb.x, ay = pa.y - pb.y, az = pa.z - pb.z;
            // (pinched head-on against the wall by a `firm` chain, not its own `root`: that chain rides up on it
            // by its share, as a finger landing on a cord lying on the table does)
            let fa = ga, fb = gb;
            const wa = ga > 0 ? wallAt(a, x, s) : null, wax = wa && wa.x, way = wa && wa.y, waz = wa && wa.z;
            if (wa && b.firm && a.root !== b && nx * wax + ny * way + nz * waz < -0.5) { fb = Math.max(gb, b.firm(y + tt)); fa = 0.25 * ga; }
            const wb = gb > 0 ? wallAt(b, y, tt) : null;
            if (wb && a.firm && b.root !== a && -(nx * wb.x + ny * wb.y + nz * wb.z) < -0.5) { fa = Math.max(ga, a.firm(x + s)); fb = 0.25 * gb; }
            const fs = fa + fb;
            if (wb) { const d = along(-nx, -ny, -nz, wb, vx, vy, vz, -ax, -ay, -az); bend(b, y + tt, d.x, d.y, d.z, C * fb / fs); }
            else if (fb > 0) bend(b, y + tt, -nx, -ny, -nz, C * fb / fs);
            if (wa) { W.x = wax; W.y = way; W.z = waz; const d = along(nx, ny, nz, W, ux, uy, uz, ax, ay, az); bend(a, x + s, d.x, d.y, d.z, C * fa / fs); }
            else if (fa > 0) bend(a, x + s, nx, ny, nz, C * fa / fs);
            continue;
          }
          if (ga > 0) bend(a, x + s, nx, ny, nz, C * ga / gs);
          if (gb > 0) bend(b, y + tt, -nx, -ny, -nz, C * gb / gs);
        }
      }
      // (a chain rooted on another's tip goes where the solver has moved that tip, all of it alike)
      for (const ch of on) {
        const R = ch.root;
        if (!R || !R.on) continue;
        const k = R.m - 1, o = 3 * k, q = R.pts[k];
        const dx = q.x - R.pose[o] - ch.fol.x, dy = q.y - R.pose[o + 1] - ch.fol.y, dz = q.z - R.pose[o + 2] - ch.fol.z;
        if (dx === 0 && dy === 0 && dz === 0) continue;
        for (let c = 0; c < ch.m; c++) { const p = ch.pts[c]; p.x += dx; p.y += dy; p.z += dz; }
        ch.fol.x += dx; ch.fol.y += dy; ch.fol.z += dz;
      }
      if (collide) for (const ch of on) if (ch.g[ch.m - 1] > 0) for (let c = 1; c < ch.m; c++) {
        const p = ch.pts[c];
        if (!ch.wall) { collide(ch, c, p); continue; }
        const x0 = p.x, y0 = p.y, z0 = p.z;
        collide(ch, c, p);
        const dx = p.x - x0, dy = p.y - y0, dz = p.z - z0;
        if (dx * dx + dy * dy + dz * dz > 1e-14) { const o = 3 * c; ch.wall[o] = dx; ch.wall[o + 1] = dy; ch.wall[o + 2] = dz; }
      }
      if (last) break;
      calm = deep === 0 || (it + 1 >= its && deep <= margin / 2);
    }
    for (const ch of on) {
      placeHead(ch);
      for (let c = 0, o = 0; c < ch.m; c++, o += 3) { const p = ch.pts[c]; ch.off[o] = p.x - ch.pose[o] - ch.fol.x; ch.off[o + 1] = p.y - ch.pose[o + 1] - ch.fol.y; ch.off[o + 2] = p.z - ch.pose[o + 2] - ch.fol.z; }
    }
  }
  /** The least clearance between any two chains that are on (axis distance less both radii, outside the
   *  collar), with the pair: for checking a pose, tools/chains.mjs measures the drawn skin the same way. */
  function clearance() {
    let best = { gap: Infinity, a: -1, b: -1, x: -1, y: -1 };
    const on = chains.filter((ch) => ch.on), pa = { x: 0, y: 0, z: 0 }, pb = { x: 0, y: 0, z: 0 };
    for (const ch of on) {
      for (let c = 0; c < ch.m; c++) ch.r[c] = ch.radius(c);
      if (ch.head) { ch.r[ch.m] = ch.head.radius(); placeHead(ch); }
      bows(ch);
    }
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j];
      for (let x = a.from; x < a.n - 1; x++) for (let y = b.from; y < b.n - 1; y++) {
        const A0 = from(a, x), A1 = a.pts[x + 1], B0 = from(b, y), B1 = b.pts[y + 1];
        segSeg(A0, A1, B0, B1);
        // (a contact that is the body's: the parts of the two segments outside the collar instead, by the same rule)
        if (collar && bodys(a, x, b, y, A0, A1, B0, B1, S.s, S.t)) {
          let d = Infinity, ss = 0, ts = 0;
          if (clipOut(A0, A1, cr)) {
            const lo = cr[0], hi = cr[1];
            segSeg(lerpTo(ca0, A0, A1, lo), lerpTo(ca1, A0, A1, hi), B0, B1);
            const u = lo + (hi - lo) * S.s, v = S.t, e = S.d;
            if (e < d && !bodys(a, x, b, y, A0, A1, B0, B1, u, v)) { d = e; ss = u; ts = v; }
          }
          if (clipOut(B0, B1, cr)) {
            const lo = cr[0], hi = cr[1];
            segSeg(A0, A1, lerpTo(ca0, B0, B1, lo), lerpTo(ca1, B0, B1, hi));
            const u = S.s, v = lo + (hi - lo) * S.t, e = S.d;
            if (e < d && !bodys(a, x, b, y, A0, A1, B0, B1, u, v)) { d = e; ss = u; ts = v; }
          }
          if (d === Infinity) continue;
          S.d = d; S.s = ss; S.t = ts;
        }
        const s = S.s, tt = S.t, g = S.d - radAt(a, x, s) - a.sag[x] - radAt(b, y, tt) - b.sag[y];
        if (g >= best.gap) continue;
        best = { gap: g, a: a.id, b: b.id, x, y };
      }
    }
    return best;
  }
  /** Put the heads back on their tips, after something else (kit.keepOut) has moved the points. */
  const heads = () => { for (const ch of chains) if (ch.on) placeHead(ch); };
  return { add, solve, heads, clearance, chains, reset: () => { mem.clear(); clock = -Infinity; for (const ch of chains) { ch.off.fill(0); ch.off0.fill(0); } } };
}
