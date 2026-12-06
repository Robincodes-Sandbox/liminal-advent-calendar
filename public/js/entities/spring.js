/* Secondary motion: critically damped springs on a fixed step. docs/ENTITY-SYSTEM.md, "Springs".
 *
 * A critically damped spring follows its goal as fast as it can without ever passing it, so it adds
 * lag (MOTION.md's mass: the heavy end arrives late) and never adds overshoot or wobble, which the
 * motion language forbids on the creature. Each step is the exact solution over the step, not an
 * Euler estimate, so it is stable at any stiffness:
 *   e = x - g;  x' = g + (e + (v + w e) h) exp(-w h);  v' = (v - w (v + w e) h) exp(-w h)
 *
 * Determinism: the springs run on a fixed 1/120 s step from their own clock. Played forward a frame at a
 * time (the scene, the motion lab's sweep, the clip checker) the result depends only on t. When t goes
 * backward or jumps more than `gap` seconds (a seek, a replay), the springs restart at the goal `warm`
 * seconds earlier and run up to t, so a seek lands where playing would have, to within exp(-w warm).
 *
 *   const sp = makeSprings(6, { omega: [14, 14, 9, 9, 6, 6] });
 *   sp.advance(t, (tt, g) => { g[0] = ...; ... });   // the goal at time tt, written into g
 *   sp.x[0] ...                                     // the lagged values
 *   sp.g[0] ...                                     // the goal at the last step
 */
export function makeSprings(n, { omega = 10, step = 1 / 120, warm = 0.6, gap = 0.25 } = {}) {
  const W = new Float64Array(n);
  for (let i = 0; i < n; i++) W[i] = Array.isArray(omega) ? omega[i] : omega;
  const x = new Float64Array(n), v = new Float64Array(n), g = new Float64Array(n);
  let clock = -Infinity;
  function stepTo(goal, h) {
    goal(clock, g);
    for (let i = 0; i < n; i++) {
      const w = W[i], e = x[i] - g[i], a = v[i] + w * e, k = Math.exp(-w * h);
      x[i] = g[i] + (e + a * h) * k;
      v[i] = (v[i] - w * a * h) * k;
    }
  }
  function advance(t, goal) {
    if (t < clock - 1e-9 || t - clock > gap) {
      clock = t - warm;
      goal(clock, g);
      for (let i = 0; i < n; i++) { x[i] = g[i]; v[i] = 0; }
    }
    while (clock + step <= t + 1e-9) { clock += step; stepTo(goal, step); }
    return x;
  }
  /** Put every spring on its goal at rest (the static form, a hard cut). */
  function rest(t, goal) {
    clock = t; goal(t, g);
    for (let i = 0; i < n; i++) { x[i] = g[i]; v[i] = 0; }
    return x;
  }
  return { x, v, g, advance, rest, get clock() { return clock; } };
}

/* A chain of points each on its own spring (a frond's rows) does not know it is a chain: when the goal moves
 * fast, the slow tip lags and the links between rows stretch without limit. followLeader shortens every
 * link longer than its limit, from the root out, moving each point straight back towards the one before it:
 * the follow-the-leader projection of Müller, Kim and Chentanez, "Fast Simulation of Inextensible Hair and
 * Fur" (VRIPHYS 2012). Links only ever shorten; a chain may still bunch. Points before `from`
 * are pinned. P: Vector3s, moved in place. max(i): the longest link i-1..i may be (a number or a function). */
export function followLeader(P, max, n = P.length, from = 1) {
  const lim = typeof max === 'function' ? max : () => max;
  for (let i = Math.max(1, from); i < n; i++) {
    const a = P[i - 1], b = P[i], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz), m = lim(i);
    if (d > m && d > 1e-12) { const k = m / d; b.set(a.x + dx * k, a.y + dy * k, a.z + dz * k); }
  }
  return P;
}
