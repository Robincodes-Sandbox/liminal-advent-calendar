/* Swimmers: the two ways a long body follows its head. docs/ENTITY-SYSTEM.md, "Swimmers".
 *
 * wave(): a fish's body wave. A carangiform swimmer (most fish) bends in a wave that runs from head to
 * tail and grows towards the tail: lateral offset h(x, t) = A(x) sin(k x - w t), with an amplitude envelope
 * A(x) that is small at the head and largest at the tail, about quadratic (Lighthill, "Note on the swimming
 * of slender fish", J. Fluid Mech. 9, 1960; Videler, "Fish Swimming", 1993, ch. 7: A(x) = c0 + c1 x + c2 x^2,
 * tail-beat amplitude about a tenth of the body length, body wavelength about one body length). Tu and
 * Terzopoulos animate their "Artificial Fishes" (SIGGRAPH 1994) the same way. The head's own small yaw
 * comes out of the same envelope's c0.
 *
 *   wave(points, { head, fwd, side, len, amp: (x) => .., k, phase })
 * puts points[0] at the head and points[n-1] at the tail, `len` apart along -fwd, offset along `side`.
 * The points are spaced so the body keeps its length however hard it bends (each is placed one segment
 * from the one before, along the curve's local direction), so a hard wriggle never stretches the fish.
 *
 * along(points, curve, s, spacing): follow-the-leader, for an eel or a snake. The head is at arc length s on
 * a path (a three.js Curve, read by arc length with getPointAt); every point lies `spacing` further back
 * along the same path, so a body that only ever lies on its own track reads as sliding, not swinging (the
 * "follow the leader" rule of procedural snakes and ropes). It is a pure function of s, so replays, held
 * frames and the static pose all come out the same; points behind the path's start carry straight on.
 */

export function wave(points, { head, fwd, side, len, amp, k = 2 * Math.PI, phase = 0 }) {
  const n = points.length, seg = len / (n - 1);
  points[0].copy(head).addScaledVector(side, amp(0) * Math.sin(-phase));
  let px = 0, py = amp(0) * Math.sin(-phase);   // the body in its own plane: x back along the body, y to the side
  for (let i = 1; i < n; i++) {
    const x = i / (n - 1);
    // the curve's height at x, then step one segment along the curve's own direction from the last point
    const y = amp(x) * Math.sin(k * x - phase);
    const dx = x * len - px, dy = y - py, l = Math.hypot(dx, dy) || 1;
    px += (dx / l) * seg; py += (dy / l) * seg;
    points[i].copy(head).addScaledVector(fwd, -px).addScaledVector(side, py);
  }
  return points;
}

export function along(points, curve, s, spacing, tmp) {
  const L = curve.getLength();
  for (let i = 0; i < points.length; i++) {
    const d = s - i * spacing;
    if (d >= 0) { curve.getPointAt(Math.min(1, d / L), points[i]); continue; }
    // behind the start: straight on along the start's tangent
    curve.getPointAt(0, points[i]); curve.getTangentAt(0, tmp);
    points[i].addScaledVector(tmp, d);
  }
  return points;
}
