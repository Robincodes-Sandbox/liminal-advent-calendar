/* The lighthouse far out on the horizon, and its light: where the lamp is, which way the beams
 * point, and the three places the light shows. The lamp turns slowly; two beams, opposite, dip a
 * few degrees so they come down out of the cloud as they swing towards the viewer.
 *
 * beamAir: the beams as lit air, worked out per pixel in closed form from the view ray and the
 * scene depth (no raymarch): the nearest approach of the ray to each beam axis decides how much of
 * the beam the ray passes through, a soft core inside a fainter sheath.
 * beamOnCloud: the soft lit wedge where a beam runs along the underside of the cloud.
 * facing: how squarely a beam points at a world position, 0..1, for the glare and the rim light. */
import * as THREE from 'three/webgpu';
import {
  uniform, Fn, vec3, vec4, float, max, min, abs, smoothstep, exp, cos, sin, atan, length, normalize, dot, clamp,
  fwidth, getViewPosition, uv,
} from 'three/tsl';

export const SEA_Y = -7.5;
export const CLOUD_Y = 68;
// The island's top, where the tower stands, and the lamp: out past the right edge of the calendar,
// about 475 units off, far enough that the haze takes half of it.
export const ISLAND = new THREE.Vector3(139, SEA_Y + 9, -428);
export const TOWER_H = 48.75;       // island top to the middle of the lantern
export const LAMP = new THREE.Vector3(ISLAND.x, ISLAND.y + TOWER_H, ISLAND.z);
export const PERIOD = 26;           // seconds per turn: slow
const DIP = 0.05;                   // radians, about three degrees down

export const lampU = uniform(LAMP.clone());
export const beamAz = uniform(0);   // radians about +y; 0 points at -z
export const lampTime = uniform(0);

const crisp = (edge, x) => { const w = fwidth(x).mul(0.75).max(1e-5); return smoothstep(float(edge).sub(w), float(edge).add(w), x); };

/** Unit direction of beam i (0 or 1). */
export const beamDir = (i) => {
  const a = beamAz.add(i * Math.PI);
  return normalize(vec3(sin(a), -DIP, cos(a).negate()));
};

/** How squarely the nearer beam points at world point p: 1 dead on, falling to 0 by ~25 degrees. */
export const facing = Fn(([p]) => {
  const to = normalize(p.sub(lampU).mul(vec3(1, 0, 1)));
  const f0 = dot(to, normalize(beamDir(0).mul(vec3(1, 0, 1))));
  const f1 = dot(to, normalize(beamDir(1).mul(vec3(1, 0, 1))));
  return smoothstep(0.9, 1.0, max(f0, f1));
});

/** In-scattered beam light along a view ray from o, unit direction v, to distance tMax. */
export const beamAir = Fn(([o, v, tMax]) => {
  const total = float(0).toVar();
  for (const i of [0, 1]) {
    const b = beamDir(i);
    const w0 = o.sub(lampU);
    const bb = dot(v, b), d = dot(v, w0), e = dot(b, w0);
    const den = max(float(1).sub(bb.mul(bb)), 1e-4);
    const t = bb.mul(e).sub(d).div(den);
    const s = e.sub(bb.mul(d)).div(den);
    const sc = max(s, 1);
    const gap = length(w0.add(v.mul(t)).sub(b.mul(s)));
    const r = sc.mul(0.045).add(2.2);                   // the beam widens as it goes
    const q = gap.div(r);
    const q2 = q.mul(q);
    const shape = exp(q2.mul(-9)).mul(0.6).add(exp(q2.mul(-2.2)).mul(0.4));
    // path length through the beam grows as the ray runs along it; capped at the glare
    const along = min(float(1).div(max(den.sqrt(), 0.05)), 14);
    const vis = smoothstep(0, 4, t).mul(float(1).sub(smoothstep(tMax.sub(2), tMax, t)));
    const fall = exp(sc.mul(-0.0028)).mul(smoothstep(0, 30, s));
    // the part inside the cloud is hidden: it fades as the beam rises into the cloud base
    const y = o.y.add(v.y.mul(t));
    const below = float(1).sub(smoothstep(CLOUD_Y - 6, CLOUD_Y, y));
    total.addAssign(shape.mul(along).mul(vis).mul(fall).mul(below).mul(s.greaterThan(0).select(1, 0)));
  }
  return total;
});

/** Lit wedge on the cloud underside at world point p: 0..1 in two flat tones. */
export const beamOnCloud = Fn(([p]) => {
  const rel = p.sub(lampU).mul(vec3(1, 0, 1));
  const dist = length(rel).max(1e-3);
  const dir = rel.div(dist);
  const lit = float(0).toVar();
  for (const i of [0, 1]) {
    const b = normalize(beamDir(i).mul(vec3(1, 0, 1)));
    const c = dot(dir, b);
    const halfW = float(3).add(dist.mul(0.05)).div(dist);   // angular half width, from the beam radius
    const off = float(1).sub(c).mul(2).sqrt();              // chord, ~ angle
    const x = off.div(halfW);
    const core = exp(x.mul(x).mul(-6));
    const sheath = exp(x.mul(x).mul(-1.5));
    const reach = exp(dist.mul(-0.0035));
    lit.assign(max(lit, core.mul(0.6).add(sheath.mul(0.4)).mul(reach).mul(c.greaterThan(0).select(1, 0))));
  }
  return lit;
});

/** Glow round the lamp by angular distance from it, for the sky and anything hazed: a tight
 * bright core in a wide dim bloom of wet air, swelling as a beam comes round. */
export const lampHalo = Fn(([o, v]) => {
  const to = normalize(lampU.sub(o));
  const a = float(1).sub(dot(v, to)).mul(2).max(0).sqrt();  // angle, radians
  const pulse = facing(o).mul(1.1).add(0.3);
  return exp(a.mul(-260)).mul(0.6).add(exp(a.mul(-45)).mul(0.14)).add(exp(a.mul(-12)).mul(0.04)).mul(pulse);
});

export function updateLighthouse(t) {
  lampTime.value = t;
  beamAz.value = (t / PERIOD) * Math.PI * 2 + 2.2;
}

/** CPU twin of facing(), for the rim light. */
export function facingAt(p) {
  let best = -1;
  for (const i of [0, 1]) {
    const a = beamAz.value + i * Math.PI;
    const bx = Math.sin(a), bz = -Math.cos(a);
    const dx = p.x - LAMP.x, dz = p.z - LAMP.z, l = Math.hypot(dx, dz);
    best = Math.max(best, (dx * bx + dz * bz) / l);
  }
  const x = Math.min(1, Math.max(0, (best - 0.9) / 0.1));
  return x * x * (3 - 2 * x);
}
