/* Day 10's spirits (D118, D119): seven small green ghosts that live on the galleon's deck. Hovered, they are
 * seen there, bobbing (D119). As she comes out they leave the deck one by one, over her port rail and down her
 * side, and circle under her keel, each on its own orbit, until she turns for home; then they climb back to
 * the deck the way they came and fade as she goes back in (D118).
 *
 * Plain numbers only, no three.js, so a tool can check the paths without a browser. Everything is in the
 * ship's own frame (bow +z, up +y, waterline y 0, before her scale K), so the hull, the masts and the stays
 * are where the hull table says they are, whatever she is doing: the galleon carries these points through
 * her matrix and the growth in front of the calendar, as it does the rigging.
 *
 * A spirit's head is a pure function of the clock: the deck spot (a bob and a drift), the route off the
 * deck (an arc about her long axis, from above the deck round her port side to below the keel, wide enough
 * to clear the topsides), the orbit (an ellipse under the keel, eased on and off, a whole number of laps so
 * it comes back to where it joined), and the same route back. Its tail is springs (the galleon, spring.js).
 */
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, k) => a + (b - a) * k;
const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

// Each spirit: its deck spot (station u, x: port is negative), the order it leaves in, its orbit (half-widths
// across and along, centre z, height), laps, and a phase for its bob. The spots are where the rail is free to
// cross: aft of the fore shrouds' panel and forward of the main backstay's foot on the forecastle, between the
// main shrouds and the fore backstay in the waist, between the mizzen shrouds and the main backstay aft; and
// on the port side, which is above the water at rest (the starboard side lies down towards the raked sea).
export const SPIRITS = [
  { u: 0.800, x: -0.060, order: 0, ax: 0.27, az: 0.38, zc: 0.36, yo: -0.215, laps: 1, ph: 0.3, hx: -0.025 },
  { u: 0.505, x: -0.075, order: 1, ax: 0.16, az: 0.25, zc: 0.33, yo: -0.245, laps: 2, ph: 2.1 },
  { u: 0.545, x: -0.055, order: 2, ax: 0.25, az: 0.36, zc: 0.37, yo: -0.275, laps: 1, ph: 4.0 },
  { u: 0.585, x: -0.065, order: 3, ax: 0.18, az: 0.27, zc: 0.31, yo: -0.305, laps: 2, ph: 1.2 },
  { u: 0.255, x: -0.070, order: 4, ax: 0.28, az: 0.40, zc: 0.35, yo: -0.335, laps: 1, ph: 5.3 },
  { u: 0.215, x: -0.020, order: 5, ax: 0.15, az: 0.24, zc: 0.34, yo: -0.36, laps: 2, ph: 3.3, hx: -0.02 },
  { u: 0.185, x: -0.075, order: 6, ax: 0.23, az: 0.33, zc: 0.32, yo: -0.39, laps: 1, ph: 0.9 },
];
export const HEAD = 0.014;      // a head's radius, ship units
export const HOVER = 0.06;      // the head's height over the deck
export const LIFT = 0.05;       // how much higher they float while she rises out of the far water
// D119: hovered at rest they are seen on her deck behind the glass, a long way off: bigger than out front (the
// body DECK.size times, its glow halo times its head), brighter (glow), higher over the rail (rise, ship units),
// bobbing more (bob) and with the tail hanging longer (droop). Spirits 1 and 6 also stand a little further out to
// port while they are there (hx), off the fore yard and the mizzen's stay
export const DECK = { size: 2.0, halo: 2.4, glow: 1.6, rise: 0.04, bob: 1.6, droop: 1.5 };

/**
 * hull: { sheer(u), Z0, LEN }; HX: how much later the ship goes home (D121: 1.5 s).
 * Returns { N, head(i, ct, out), deck(i, t, out, up, hover), show(i, ct), times }.
 */
export function makeSpiritPaths({ sheer, Z0, LEN, HX = 0 }) {
  const N = SPIRITS.length;
  const T = SPIRITS.map((s) => {
    const tL = 2.6 + 0.1 * s.order, dD = 0.8, tE = tL + dD;
    const tR = 4.6 + HX + 0.06 * s.order, dA = 0.8;
    const S = Math.max(0.6, tR - tE), ramp = Math.min(0.55, 0.45 * S);
    const w = (TAU * s.laps) / (S - ramp);
    return { tL, dD, tE, tR, dA, S, ramp, w, z: Z0 + LEN * s.u, y: sheer(s.u) - 0.004 + HOVER };
  });
  // the deck spot: a slow bob and a drift of a few millimetres, so a spirit that is seen is never still; hovered
  // (D119, hover the door's wake 0 to 1, or -1 for not), risen and out to port with the wake, and bobbing more
  function deck(i, t, out, up = 0, hover = -1) {
    const s = SPIRITS[i], k = T[i], h = hover < 0 ? 0 : hover, bob = hover < 0 ? 1 : DECK.bob;
    out.x = s.x + (s.hx || 0) * h + 0.004 * Math.sin(1.3 * t + s.ph);
    out.y = k.y + up + DECK.rise * h + 0.007 * bob * Math.sin(TAU * 0.8 * t + 1.7 * s.ph);
    out.z = k.z + 0.005 * Math.sin(0.9 * t + 2.3 * s.ph);
    return out;
  }
  // the orbit at angle th (-pi/2: on her port side, at the centre's z, where the route joins it)
  function orbit(i, th, out) {
    const s = SPIRITS[i];
    out.x = s.ax * Math.sin(th);
    out.y = s.yo + 0.02 * Math.sin(2 * th + s.ph);
    out.z = s.zc + s.az * Math.cos(th);
    return out;
  }
  // the angle travelled x seconds after joining: eased on over `ramp`, steady, eased off over the last `ramp`,
  // and exactly laps * 2 pi at S (the integral of the speed profile smooth-in times smooth-out)
  const rampIn = (x, r) => (x <= 0 ? 0 : x < r ? (x * x * x) / (r * r) - (x * x * x * x) / (2 * r * r * r) : x - r / 2);
  function angle(i, x) {
    const k = T[i];
    if (x <= k.S - k.ramp) return k.w * rampIn(x, k.ramp);
    return k.w * (k.S - 1.5 * k.ramp + k.ramp / 2 - rampIn(k.S - x, k.ramp));
  }
  // the route between a deck point D and the orbit's join E, e from 0 (deck) to 1 (join): an arc about the long
  // axis at the waterline, the angle from straight up round to the port side and under, the radius bulging out
  // past the topsides; z keeps to the deck's station until she is over the side, then runs to the join's
  const YA = 0;
  function route(Dp, Ep, e, out) {
    const a0 = Math.atan2(-Dp.x, Dp.y - YA), r0 = Math.hypot(Dp.x, Dp.y - YA);
    const a1 = Math.atan2(-Ep.x, Ep.y - YA), r1 = Math.hypot(Ep.x, Ep.y - YA);
    const a = lerp(a0, a1, e), r = lerp(r0, r1, e) + 0.12 * Math.sin(Math.PI * e);
    out.x = -r * Math.sin(a);
    out.y = YA + r * Math.cos(a);
    out.z = lerp(Dp.z, Ep.z, sm(0.3, 1, e));
    return out;
  }
  const Dq = { x: 0, y: 0, z: 0 }, Eq = { x: 0, y: 0, z: 0 };
  // the head at the performance's clock ct; phase: 0 on deck, 1 leaving, 2 circling, 3 returning, 4 home
  // While she rises out of the far water (the sea is raked up towards the back wall) they lift higher off her
  // deck, so none of them is under it; by the time she is out they are back at their height
  const lift = (ct) => LIFT * sm(0, 0.5, ct) * (1 - sm(1.9, 2.6, ct));
  function head(i, ct, out) {
    const k = T[i];
    deck(i, ct, Dq, lift(ct));
    if (ct <= k.tL) { out.x = Dq.x; out.y = Dq.y; out.z = Dq.z; out.phase = 0; return out; }
    orbit(i, -Math.PI / 2, Eq);
    if (ct < k.tE) { route(Dq, Eq, sm(0, 1, (ct - k.tL) / k.dD), out); out.phase = 1; return out; }
    if (ct < k.tE + k.S) { orbit(i, -Math.PI / 2 + angle(i, ct - k.tE), out); out.phase = 2; return out; }
    const x = (ct - k.tE - k.S) / k.dA;
    if (x < 1) { route(Dq, Eq, 1 - sm(0, 1, x), out); out.phase = 3; return out; }
    out.x = Dq.x; out.y = Dq.y; out.z = Dq.z; out.phase = 4;
    return out;
  }
  // how much of a spirit is there through the performance: it grows in on deck at the start, and shrinks away
  // on deck as she goes home (the replay from a wake starts from what the wake showed: the galleon's max)
  const show = (i, ct) => sm(0.05 + 0.04 * SPIRITS[i].order, 0.5 + 0.04 * SPIRITS[i].order, ct) * (1 - sm(5.85 + HX, 6.85 + HX, ct));
  // D120, their noises, timed off the paths: [{ ct, i, name, s }] in time order. The four one-lap spirits (the
  // first, third, fifth and last to leave) each moan as they go over the side, whistle as they sweep round the
  // near end of their orbit, under her bow (th = 0), and moan round the far end, under her waist (th = pi); the
  // three two-lap ones circle quietly and moan as they climb back aboard. (A whistle from every spirit on every
  // lap put eleven cues, the ship's own among them, into one second, where the motion standard allows eight; this
  // way the busiest second has eight.) The angle only grows, so the time it reaches a mark is found by halving
  const reach = (i, a) => {
    let lo = 0, hi = T[i].S;
    for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (angle(i, m) < a) lo = m; else hi = m; }
    return T[i].tE + (lo + hi) / 2;
  };
  const cues = [];
  for (let i = 0; i < N; i++) {
    const s = SPIRITS[i], k = T[i];
    if (s.laps === 1) {
      cues.push({ ct: k.tL + 0.15, i, name: 'moan', s: 0.85 - 0.05 * s.order });
      cues.push({ ct: reach(i, Math.PI / 2), i, name: 'whistle', s: 0.6 + 0.1 * (i % 3) });
      cues.push({ ct: reach(i, 1.5 * Math.PI), i, name: 'moan', s: 0.55 });
    } else cues.push({ ct: k.tE + k.S + 0.1, i, name: 'moan', s: 0.5 });
  }
  cues.sort((a, b) => a.ct - b.ct);
  return { N, head, deck, show, times: T, cues };
}

/* Clearance from the ship: a lower bound of the distance from a point (ship frame) to her body. The hull as
 * the box of each station (half-breadth, keel, sheer, which holds the hull: the tumblehome only takes the
 * topsides in), the stem's rake and the ends; the masts, yards, bowsprit and stays as capsules; the shroud
 * panels as triangles. The simulated lines and rags are not in it: they move, and are thin. */
export function makeClearance({ half, keel, sheer, Z0, LEN, capsules = [], tris = [] }) {
  const GAP = 0.022, WIN = 0.06, ZS = 0.008;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function seg(p, a, b) {
    const ab = sub(b, a), ap = sub(p, a), t = clamp01(dot(ap, ab) / (dot(ab, ab) || 1));
    return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t);
  }
  // closest point on a triangle (Ericson, Real-Time Collision Detection, 5.1.5)
  function tri(p, a, b, c) {
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
    const d1 = dot(ab, ap), d2 = dot(ac, ap);
    if (d1 <= 0 && d2 <= 0) return Math.hypot(...ap);
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
    if (d3 >= 0 && d4 <= d3) return Math.hypot(...bp);
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) return seg(p, a, b);
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
    if (d6 >= 0 && d5 <= d6) return Math.hypot(...cp);
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) return seg(p, a, c);
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return seg(p, b, c);
    const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
    const q = [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  }
  return function clear(x, y, z) {
    // the hull's box: the station's half-breadth (past u 0.9 the rake carries the bow forward of the table, so
    // 0.2 there), keel and sheer (the deck lies 4 mm under the sheer, and nothing on it but the masts, the
    // stays and the lantern, which are capsules), with the ends; GAP on the sides and ends is what stands
    // proud of the table there (the gunport frames and their lids, about 0.02)
    // (as slabs: the hull between two stations ZS apart, over the WIN either side of the point, each slab held
    // in the box of its two end stations, and the distance to that box taken in all three axes; any of the hull
    // nearer than WIN lies in one of them and the rest is further than WIN, so the least is a true lower bound,
    // and the steps in the sheer at the quarterdeck and the poop are counted from either side)
    const za = Math.max(z - WIN, Z0 - 0.03), zb = Math.min(z + WIN, Z0 + LEN + 0.12);
    let d = WIN;
    if (za < zb) {
      const n = Math.max(1, Math.ceil((zb - za) / ZS)), h = (zb - za) / n;
      let u0 = clamp01((za - Z0) / LEN), b0 = u0 > 0.9 ? 0.2 : half(u0), k0 = keel(u0), s0 = sheer(u0);
      for (let j = 1; j <= n; j++) {
        const z1 = za + h * j, u1 = clamp01((z1 - Z0) / LEN), b1 = u1 > 0.9 ? 0.2 : half(u1), k1 = keel(u1), s1 = sheer(u1);
        const ex = Math.abs(x) - Math.max(b0, b1) - GAP, ey = Math.max(Math.min(k0, k1) - GAP - y, y - Math.max(s0, s1) - 0.004);
        const ez = Math.max(z1 - h - z, z - z1);
        const dj = ex > 0 || ey > 0 || ez > 0 ? Math.hypot(Math.max(0, ex), Math.max(0, ey), Math.max(0, ez)) : Math.max(ex, ey, ez);
        if (dj < d) d = dj;
        b0 = b1; k0 = k1; s0 = s1;
      }
    }
    const p = [x, y, z];
    for (const c of capsules) d = Math.min(d, seg(p, c.a, c.b) - c.r);
    for (const t of tris) d = Math.min(d, tri(p, t[0], t[1], t[2]));
    return d;
  };
}
