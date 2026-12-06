/* Particles and constraints solved by XPBD. docs/ENTITY-SYSTEM.md, "Physics".
 *
 * XPBD (Macklin, Muller and Chentanez 2016, "XPBD: Position-Based Simulation of Compliant Constrained
 * Dynamics") gives each constraint a compliance alpha (inverse stiffness) and a multiplier lambda, so the
 * stiffness no longer depends on the time step or the iteration count, which plain PBD's did:
 *   dLambda = (-C - alphaT lambda) / (sum_i w_i |grad_i C|^2 + alphaT),  alphaT = alpha / h^2,
 *   dx_i = w_i grad_i C dLambda.
 * "Small Steps in Physics Simulation" (Macklin, Storey, Lu, Terdiman, Chentanez, Jeschke, Muller 2019)
 * showed that many substeps with one iteration each beat few steps with many iterations, for the same
 * cost; that is the loop here, on a fixed 1/120 s step (1/240 with `sub: 2`).
 *
 * Constraints: distance (a rod, a rope, a cloth edge; its rest length can change as the thing grows),
 * bend (a distance across a joint, which resists folding), volume (a tetrahedron keeps its volume, for
 * flesh that should bulge rather than shrink), pin (a particle pulled to a kinematic target with its own
 * compliance; inverse mass 0 makes it fixed). After each substep `collide(i, v)` may move particle i out of
 * a solid (kit.keepOut).
 *
 * Determinism, as for the springs: a fixed step from the sim's own clock, and a restart from the
 * kinematic pose `pose(tt, X)` `warm` seconds back when t goes backward or jumps.
 *
 *   const sim = makeXPBD(12, { step: 1 / 120 });
 *   for (let i = 0; i < 11; i++) sim.distance(i, i + 1, 0.1, 0);
 *   sim.w[0] = 0;  sim.w[11] = 0;               // the two ends are pinned (kinematic)
 *   sim.advance(t, (tt, X) => { ...write the kinematic pose of every particle into X at time tt... },
 *               (tt) => { ...move pinned ends, set rest lengths... }, (i, v) => kit.keepOut(v, rad));
 *   sim.x  // Float64Array of 3n positions
 */
export function makeXPBD(n, { step = 1 / 120, sub = 1, warm = 0.6, gap = 0.25, damping = 0.02, gravity = [0, 0, 0] } = {}) {
  const x = new Float64Array(3 * n), p = new Float64Array(3 * n), v = new Float64Array(3 * n), w = new Float64Array(n).fill(1);
  const target = new Float64Array(3 * n);        // pin targets (for w = 0, the particle is put there)
  const D = [], B = [], T = [], PIN = [];
  let clock = -Infinity;
  const h = step / sub;

  const distance = (i, j, rest, alpha = 0) => { D.push({ i, j, rest, alpha }); return D[D.length - 1]; };
  const bend = (i, j, rest, alpha = 1e-4) => { B.push({ i, j, rest, alpha }); return B[B.length - 1]; };
  const pin = (i, alpha = 0) => { PIN.push({ i, alpha }); return PIN[PIN.length - 1]; };
  /** rest: the volume to keep; left out, it is the volume in the kinematic pose at the first restart. */
  function volume(a, b, c, d, alpha = 0, rest = null) {
    const t = { a, b, c, d, alpha, rest };
    T.push(t); return t;
  }
  function vol({ a, b, c, d }) {
    const ax = x[3 * b] - x[3 * a], ay = x[3 * b + 1] - x[3 * a + 1], az = x[3 * b + 2] - x[3 * a + 2];
    const bx = x[3 * c] - x[3 * a], by = x[3 * c + 1] - x[3 * a + 1], bz = x[3 * c + 2] - x[3 * a + 2];
    const cx = x[3 * d] - x[3 * a], cy = x[3 * d + 1] - x[3 * a + 1], cz = x[3 * d + 2] - x[3 * a + 2];
    return (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }

  function solveDist(c, aT) {
    const i = 3 * c.i, j = 3 * c.j, wi = w[c.i], wj = w[c.j], ws = wi + wj;
    if (ws === 0) return;
    const dx = x[i] - x[j], dy = x[i + 1] - x[j + 1], dz = x[i + 2] - x[j + 2], len = Math.hypot(dx, dy, dz);
    if (len < 1e-9) return;
    const C = len - c.rest, a = c.alpha / aT, dl = -C / (ws + a), sx = dx / len * dl, sy = dy / len * dl, sz = dz / len * dl;
    x[i] += wi * sx; x[i + 1] += wi * sy; x[i + 2] += wi * sz;
    x[j] -= wj * sx; x[j + 1] -= wj * sy; x[j + 2] -= wj * sz;
  }
  const G = new Float64Array(12);
  function solveVol(t, aT) {
    const I = [t.a, t.b, t.c, t.d];
    // grad_a = (x_d - x_b) x (x_c - x_b) etc. (Muller, "Ten Minute Physics" tetrahedral volume)
    const order = [[1, 3, 2], [0, 2, 3], [0, 3, 1], [0, 1, 2]];
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      const [o0, o1, o2] = order[k], A = 3 * I[o0], Bi = 3 * I[o1], Ci = 3 * I[o2];
      const ux = x[Bi] - x[A], uy = x[Bi + 1] - x[A + 1], uz = x[Bi + 2] - x[A + 2];
      const vx = x[Ci] - x[A], vy = x[Ci + 1] - x[A + 1], vz = x[Ci + 2] - x[A + 2];
      G[3 * k] = (uy * vz - uz * vy) / 6; G[3 * k + 1] = (uz * vx - ux * vz) / 6; G[3 * k + 2] = (ux * vy - uy * vx) / 6;
      sum += w[I[k]] * (G[3 * k] ** 2 + G[3 * k + 1] ** 2 + G[3 * k + 2] ** 2);
    }
    if (sum === 0) return;
    const C = vol(t) - t.rest, dl = -C / (sum + t.alpha / aT);
    for (let k = 0; k < 4; k++) { const q = 3 * I[k], s = w[I[k]] * dl; x[q] += G[3 * k] * s; x[q + 1] += G[3 * k + 1] * s; x[q + 2] += G[3 * k + 2] * s; }
  }

  const tmp = { x: 0, y: 0, z: 0 };
  function substep(collide) {
    const aT = h * h;
    for (let i = 0; i < n; i++) {
      const q = 3 * i;
      p[q] = x[q]; p[q + 1] = x[q + 1]; p[q + 2] = x[q + 2];
      if (w[i] === 0) { x[q] = target[q]; x[q + 1] = target[q + 1]; x[q + 2] = target[q + 2]; continue; }
      v[q] += gravity[0] * h; v[q + 1] += gravity[1] * h; v[q + 2] += gravity[2] * h;
      x[q] += v[q] * h; x[q + 1] += v[q + 1] * h; x[q + 2] += v[q + 2] * h;
    }
    for (const c of PIN) {
      const q = 3 * c.i; if (w[c.i] === 0) continue;
      const k = 1 / (1 + c.alpha / (w[c.i] * aT));
      x[q] += (target[q] - x[q]) * k; x[q + 1] += (target[q + 1] - x[q + 1]) * k; x[q + 2] += (target[q + 2] - x[q + 2]) * k;
    }
    for (const c of D) solveDist(c, aT);
    for (const c of B) solveDist(c, aT);
    for (const t of T) solveVol(t, aT);
    if (collide) for (let i = 0; i < n; i++) {
      if (w[i] === 0) continue;
      const q = 3 * i; tmp.x = x[q]; tmp.y = x[q + 1]; tmp.z = x[q + 2];
      collide(i, tmp);
      x[q] = tmp.x; x[q + 1] = tmp.y; x[q + 2] = tmp.z;
    }
    const keep = 1 - damping;
    for (let q = 0; q < 3 * n; q++) v[q] = (x[q] - p[q]) / h * keep;
  }

  /** Run to time t. pose(tt, X): the kinematic pose, written into X (used to restart, and for pins with
   *  w = 0, whose targets are read from it every step); drive(tt): set rest lengths, compliance, pin
   *  targets that are not the pose; collide(i, v): move v out of solids. */
  function advance(t, pose, drive = null, collide = null) {
    if (t < clock - 1e-9 || t - clock > gap) {
      clock = t - warm;
      pose(clock, x); v.fill(0);
      if (drive) drive(clock);
      target.set(x);
      for (const t of T) if (t.rest === null) t.rest = vol(t);
    }
    while (clock + step <= t + 1e-9) {
      clock += step;
      pose(clock, target);
      if (drive) drive(clock);
      for (let s = 0; s < sub; s++) substep(collide);
    }
    return x;
  }
  return { n, x, v, w, target, distance, bend, volume, pin, advance, get clock() { return clock; } };
}
