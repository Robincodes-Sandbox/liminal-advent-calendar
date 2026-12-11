/* Day 23, the anglerfish's head as numbers (no imports, so tools can check it under node).
 *
 * The head is a body of revolution about the jaw's hinge, the x axis through its middle: a point on a shell
 * is  x = A sin(lam),  (y, z) = rho(alpha) R cos(lam) (sin(TILT - alpha), cos(TILT - alpha)),  with alpha
 * measured round the hinge from the mouth's cleft (alpha 0, TILT above straight ahead), on through straight
 * ahead (alpha = TILT), down, back and over the top to the cleft again at 360. The lower jaw is the shell
 * from 0 to 92; opening it by theta is turning it about x, which only adds theta to its alpha, so it slides
 * inside the skull's pouch and can never cut it. Teeth stand on the two rims. */

export const R = 0.2;            // the shells' radius round the hinge
export const A = 0.17;           // half the head's width along the hinge
export const TILT = (35 * Math.PI) / 180;
export const GAPE = 72;          // degrees the jaw opens at its widest
const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export const jawOuter = (a) => 1.05 - 0.05 * sm(a / 90);
export const jawInner = (a) => 0.93 * jawOuter(a);
/** the skull's outside, alpha 88 to 360: the pouch the jaw slides into, the back, the hump, the upper lip */
export const skullOuter = (a) => (1.09 - 0.09 * sm((a - 150) / 60)) * (1 - 0.08 * sm((a - 295) / 65)) + 0.06 * Math.exp(-(((a - 282) / 20) ** 2));
export const skullInner = () => 0.84;
export const LOWER_RHO = 1.02, UPPER_RHO = 0.86;

/** a point on a shell, alpha in degrees */
export function at(alpha, lam, rho, out = [0, 0, 0]) {
  const a = TILT - (alpha * Math.PI) / 180, k = rho * R * Math.cos(lam);
  out[0] = A * Math.sin(lam); out[1] = k * Math.sin(a); out[2] = k * Math.cos(a);
  return out;
}

/** The teeth. lower: on the jaw's rim, pointing back over the upper lip, outside it. upper: on the skull's
 *  rim, pointing down into the jaw. lam: where along the rim; len; lean: radians inward of the rim's tangent. */
export function teeth() {
  const lower = [], upper = [];
  const NL = 15, NU = 13;
  for (let i = 0; i < NL; i++) {
    const f = i / (NL - 1) * 2 - 1, lam = f * 1.18, c = Math.cos(lam);
    // long fangs at the front, every other one shorter, shorter still towards the corners
    const len = (i % 2 ? 0.052 : 0.086) * (0.35 + 0.65 * c) * (1 - 0.12 * Math.abs(Math.sin(i * 2.3)));
    lower.push({ lam, len, lean: 0.14, r: 0.0085 * (0.6 + 0.4 * c) * (i % 2 ? 0.8 : 1) });
  }
  for (let i = 0; i < NU; i++) {
    const f = i / (NU - 1) * 2 - 1, lam = f * 1.1, c = Math.cos(lam);
    const len = (i % 2 ? 0.058 : 0.036) * (0.4 + 0.6 * c) * (1 - 0.1 * Math.abs(Math.sin(i * 1.7)));
    upper.push({ lam, len, lean: 0.25, r: 0.0075 * (0.6 + 0.4 * c) });
  }
  return { lower, upper };
}

/** Where a tooth's tip is, in the plane square to the hinge, as (alpha degrees, rho) in the frame of the
 *  part it stands on, folded inward by `fold` radians. */
export function tip(tooth, lowerJaw, fold = 0) {
  const base = lowerJaw ? LOWER_RHO : UPPER_RHO, k = Math.cos(tooth.lam);
  const l = tooth.len / (R * k), e = tooth.lean + fold, s = lowerJaw ? -1 : 1;
  const rad = base - l * Math.sin(e), tan = s * l * Math.cos(e);
  return { alpha: (Math.atan2(tan, rad) * 180) / Math.PI, rho: Math.hypot(rad, tan) };
}

/** The least room between any tooth (its tip and its middle) and the shell it must miss, over the jaw's
 *  whole travel, in units of the head's radius there. Lower teeth must stay outside the skull's upper lip;
 *  upper teeth inside the jaw's lining. Negative is a tooth through a shell. */
export function clearance() {
  const T = teeth();
  let low = Infinity, up = Infinity;
  for (let th = 0; th <= GAPE; th += 2) {
    for (const t of T.lower) for (const f of [0.5, 1]) {
      const p = tip({ ...t, len: t.len * f }, true);
      const a = ((p.alpha + th) % 360 + 360) % 360;       // in the skull's frame
      if (a >= 88) low = Math.min(low, p.rho - skullOuter(a) - t.r / (R * Math.cos(t.lam)) * (1 - f));
    }
    for (const t of T.upper) for (const f of [0.5, 1]) {
      const p = tip({ ...t, len: t.len * f }, false);
      const a = p.alpha - th;                              // in the jaw's frame
      if (a >= 0 && a <= 92) up = Math.min(up, jawInner(a) - p.rho);
    }
  }
  return { lower: low, upper: up };
}
